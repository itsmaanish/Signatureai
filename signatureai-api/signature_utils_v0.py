import os
import json
import faiss
import logging
import numpy as np
from PIL import Image
import tensorflow as tf
from six import BytesIO
from scipy.spatial.distance import cosine
from skimage.filters import threshold_otsu

logger = logging.getLogger(__name__)


class Cleaner:
    def __init__(self, model_type="unet", batch_size=64):
        self.model_type = model_type
        self.batch_size = batch_size

    def load(self, model_path: str):
        self.model = tf.keras.models.load_model(
            model_path, custom_objects={"PSNR": None, "SSIM": None})

    def clean(self, image_np):
        return self.model.predict(image_np, batch_size=self.batch_size)


class BaseExtractor:
    def __init__(self, model_type="metric", batch_size=64):
        self.model_type = model_type
        self.batch_size = batch_size

    def load(self, model_path: str):
        self.model = tf.keras.models.load_model(model_path)

    def extract(self, image_np):
        return self.model.predict(image_np, batch_size=self.batch_size)


class MetricExtractor(BaseExtractor):
    def __init__(self, model_type="metric", batch_size=64):
        BaseExtractor.__init__(self,
                               model_type=model_type, batch_size=64)


class FaissIndex():
    def __init__(self, dim, index_type="flatip", index_dir=None):
        """Methods to manage a FAISS index

        Args:
            dim (int): dimension of FAISS index
            index_type (str, optional): FAISS index type. Defaults to "flatip". Supported options are [flatip, flatl2]
            index_dir (str, optional): default directory to load index from. Defaults to None.
        """
        self.index_type = index_type
        self.id_map = {}

        if (index_dir):
            self.load(index_dir)
        else:
            if (index_type == "flatip"):
                # self.index = faiss.IndexFlatL2(dim)
                self.index = faiss.IndexIDMap(faiss.IndexFlatIP(dim))
            if (index_type == "flatl2"):
                self.index = faiss.IndexFlatL2(dim)

    def load_json_file(self, file_path):
        with open(file_path, 'r') as f:
            data = json.load(f)
            return data

    def save_json_file(self, file_path, data):
        with open(file_path, 'w') as f:
            json.dump(data, f)

    def add(self, values, id_strings=None):
        """Add vectors to an existing index. Also updates id_map dictionary
         which maps index of each vector to a string of interest.

        Args:
            values (np.array): np.array with shape corresponding with the dimensions for the index (, d) where d is index dimension
            id_strings (list, optional): list of strings that are added to the id_map. Defaults to None.
        """
        if self.index_type == "flatl2":
            self.index.add(values)
        elif self.index_type == "flatip":
            id_keys = range(self.index.ntotal,
                            self.index.ntotal + len(id_strings))
            self.index.add_with_ids(values, np.array(id_keys))
            self.update_id_map(id_keys, id_strings)

    def update_id_map(self, id_keys, id_strings):
        """Internal method to update id_map.

        Args:
            id_keys ([int]): FAISS id
            id_strings ([str]): strings of interest
        """
        new_id_map = dict(zip(id_keys, id_strings))
        self.id_map = {**self.id_map, **new_id_map}

    def decode_ids(self, ids):
        """Recover strings of interest given a list of ids

        Args:
            ids ([str]): list of ids

        Returns:
            [str]: list of strings that correspond to ids
        """
        id_strings = [self.id_map[str(id)] for id in ids]
        return id_strings

    def search(self, query, k):
        """Query FAISS inde

        Args:
            query (np.array): np.array of query terms
            k (int): number of similar items to return per query term.

        Returns:
            tuple (np.array, np.array) : (np.array or similarity distances and FAISS ids)
        """
        distances, idx = self.index.search(query, k)
        return distances, idx

    def load(self, load_dir="faiss"):
        """Load FAISS index from disc

        Args:
            load_dir (str, optional): directory containing FAISS index. Defaults to "faiss".
        """
        self.index = faiss.read_index(os.path.join(load_dir, "faiss.index"))
        self.id_map = self.load_json_file(
            os.path.join(load_dir, "faiss.map"))

    def save(self, save_dir="faiss"):
        """Save FAISS index to disc
        Args:
            save_dir (str, optional): Directory to save FAISS index. Defaults to "faiss".
        """
        os.makedirs(save_dir, exist_ok=True)
        faiss.write_index(self.index, os.path.join(save_dir, "faiss.index"))
        self.save_json_file(os.path.join(save_dir,  "faiss.map"), self.id_map)


class Matcher:
    def __init__(self, index_dim=256):
        self.index = FaissIndex(index_dim)

    def cosine_distance(self, vector_1, vector_2):
        return cosine(vector_1.flatten(), vector_2.flatten())

    def verify(self, vector_1, vector_2, threshold=0.18) -> bool:
        distance = self.cosine_distance(
            vector_1.flatten(), vector_2.flatten())
        return distance < threshold

    def load_index(self, model_path: str):
        self.index.load()


def invert_img(img):
    return np.invert(img)

def resize_img(image_np, img_size=(224, 224)):
    image_np = Image.fromarray(image_np)
    return np.array(image_np.resize(img_size, Image.BILINEAR))

def threshold_image(img_arr):
    thresh = threshold_otsu(img_arr)
    return np.where(img_arr > thresh, 255, 0)

def resnet_preprocess(image_np, resize_input=True, threshold_input=True, invert_input=False, resnet=True):
    if invert_input:
        image_np = invert_img(image_np)
    if resize_input:
        image_np = resize_img(image_np)
    if threshold_input:
        image_np = threshold_image(image_np)
    if resnet:
        image_np = tf.keras.applications.resnet.preprocess_input(image_np)
    return image_np

def img_to_np_array(img_path: str, invert_image=False) -> None:
    img = tf.io.gfile.GFile(img_path, "rb").read()
    image = Image.open(BytesIO(img)).convert('RGB')
    img_np = tf.keras.preprocessing.image.img_to_array(image).astype(np.uint8)
    # np.array(image.getdata()).reshape(
    #     (im_height, im_width, 3)).astype(np.uint8)
    if invert_image:
        img_np = invert_img(img_np)

    return img_np