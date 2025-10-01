#!/usr/bin/env python3
from pymongo import MongoClient
import gridfs
import os

client = MongoClient("mongodb://localhost:27017")
db = client["signatureai"]
fs = gridfs.GridFS(db)

output_dir = "downloaded_files"
os.makedirs(output_dir, exist_ok=True)

count = 0
for file in fs.find():  # iterate all files in GridFS
    # make filename unique by prefixing with the file _id
    safe_name = f"{file._id}_{file.filename}"
    path = os.path.join(output_dir, safe_name)
    with open(path, "wb") as f:
        f.write(file.read())
    print("Downloaded:", path)
    count += 1

if count == 0:
    print("No files found in GridFS.")
else:
    print(f"Total downloaded: {count}")
