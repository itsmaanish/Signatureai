import os
import numpy as np
import cv2

from signature_utils import Cleaner
from signature_utils import MetricExtractor
from signature_utils import Matcher
from signature_utils import resnet_preprocess, img_to_np_array, robust_signature_preprocess


class SignatureVerifier:
    """
    Signature verification pipeline without detection.
    Use this when input images are already cropped signatures.
    """

    def __init__(self, extractor_model_path, cleaner_model_path=None, use_gpu=False):
        # Control device
        if not use_gpu:
            os.environ["CUDA_VISIBLE_DEVICES"] = "-1"

        # Load extractor
        self.extractor = MetricExtractor()
        self.extractor.load(extractor_model_path)

        # Load cleaner optionally
        self.cleaner = None
        if cleaner_model_path:
            self.cleaner = Cleaner()
            self.cleaner.load(cleaner_model_path)

        self.matcher = Matcher()

    def _load_image(self, img_path, invert=False):
        return img_to_np_array(img_path, invert_image=invert)

    def preprocess_signatures(self, signatures, size=(224, 224)):
        """
        Robust preprocessing for noisy scans:
        - Adaptive thresholding, line removal, crop to foreground
        - Pad to square and resize
        - Normalize to [0,1]
        """
        preprocessed = []
        for sig in signatures:
            sig_proc = robust_signature_preprocess(sig, output_size=size)
            sig_proc = sig_proc.astype(np.float32) * (1.0 / 255.0)
            preprocessed.append(sig_proc)
        return np.array(preprocessed)

    def clean_signatures(self, signatures, passes=1):
        """
        Run cleaner on preprocessed signatures for specified number of passes
        """
        if self.cleaner is None:
            raise RuntimeError("Cleaner model not initialized.")
        out = signatures
        for _ in range(passes):
            out = self.cleaner.clean(out)
        return out

    def extract_features(self, signatures, normalize=True):
        """
        Extract embeddings for comparison
        """
        feats = self.extractor.extract(signatures)
        if normalize:
            from numpy.linalg import norm
            feats = feats / (np.expand_dims(norm(feats, axis=1) + 1e-10, axis=1))
        return feats

    def compare_signatures(self, feats, idx1, idx2, threshold=0.5):
        """
        Compare two signatures by index
        Returns distance and boolean match
        """
        f1, f2 = feats[idx1], feats[idx2]
        dist = self.matcher.cosine_distance(f1, f2)
        match = self.matcher.verify(f1, f2, threshold=threshold)
        return dist, match

    def run_inference(self, img_paths, need_cleaning=True, cleaning_passes=1):
        """
        Full inference pipeline for already cropped signature images

        img_paths: list of file paths to signature images
        need_cleaning: whether to run cleaner
        cleaning_passes: number of cleaner passes
        """
        if not img_paths:
            raise ValueError("No image paths provided.")

        # Step 1: Load images
        signatures = [self._load_image(p) for p in img_paths]

        # Step 2: Preprocess
        sigs = self.preprocess_signatures(signatures)

        # Step 3: Optional cleaning
        if need_cleaning and self.cleaner:
            sigs = self.clean_signatures(sigs, passes=cleaning_passes)

        # Step 4: Extract features
        feats = self.extract_features(sigs)

        return feats, sigs

if __name__ == "__main__":
    # Example usage for direct signature images
    verifier = SignatureVerifier(
        extractor_model_path="models/extractor/metric",
        cleaner_model_path="models/cleaner/small",
        use_gpu=False
    )

    # Input: already cropped signature images
    feats, sigs = verifier.run_inference(
        img_paths=["/home/suraj/accure/demo/signature_matching/my_sign/sign.jpg", "/home/suraj/accure/demo/signature_matching/my_sign/sign-cropped.jpg"],
        need_cleaning=True,
        cleaning_passes=2
    )

    print("Extracted features shape:", feats.shape)

    if feats.shape[0] >= 2:
        dist, match = verifier.compare_signatures(feats, 0, 1, threshold=0.5)
        print(f"Distance: {dist:.4f}, Match: {match}")

"""

| Cosine Distance | Confidence             | 
| --------------- | ---------------------- | 
| 0.0 – 0.2       | High                   |
| 0.2 – 0.35      | Medium                 | 
| 0.35 – 0.5      | Low                    | 
| >0.5            | high                   |

Status: Genuine/Forge
Remove threshold bar
Display Confidence based on above table

"""




