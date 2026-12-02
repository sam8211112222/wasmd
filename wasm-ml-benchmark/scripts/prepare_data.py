#!/usr/bin/env python3
"""Download the public datasets and pre-process a fixed sample into Float32 binaries.

Both runtimes (native and WASM) read exactly the same pre-processed tensors, so the
benchmark measures runtime + model inference only, never image decoding.

Outputs (per dataset directory):
  inputs.bin   raw little-endian float32, shape [N, C, H, W] (NCHW), N = 100
  labels.json  ground-truth class index per sample (model output index space)
  meta.json    shape, selected sample ids, pre-processing parameters, SHA-256

Usage:
  .venv/bin/python scripts/prepare_data.py [--samples 100] [--seed 42] [--only mnist|imagenette]
"""
from __future__ import annotations

import argparse
import hashlib
import io
import json
import random
import sys
import tarfile
import urllib.request
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
DATASETS = ROOT / "datasets"
RAW = DATASETS / "_raw"

MNIST_URL = "https://storage.googleapis.com/tensorflow/tf-keras-datasets/mnist.npz"
IMAGENETTE_URL = "https://s3.amazonaws.com/fast-ai-imageclas/imagenette2-320.tgz"

# Imagenette WordNet ids -> ImageNet-1k class indices (the output index space of
# MobileNetV2 / ResNet50).
IMAGENETTE_CLASSES = {
    "n01440764": 0,    # tench
    "n02102040": 217,  # English springer
    "n02979186": 482,  # cassette player
    "n03000684": 491,  # chain saw
    "n03028079": 497,  # church
    "n03394916": 566,  # French horn
    "n03417042": 569,  # garbage truck
    "n03425413": 571,  # gas pump
    "n03445777": 574,  # golf ball
    "n03888257": 701,  # parachute
}

IMAGENET_MEAN = np.array([0.485, 0.456, 0.406], dtype=np.float32)
IMAGENET_STD = np.array([0.229, 0.224, 0.225], dtype=np.float32)


def download(url: str, dest: Path) -> Path:
    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.exists() and dest.stat().st_size > 0:
        print(f"skip   {dest.relative_to(ROOT)} (already present)")
        return dest
    print(f"fetch  {url}")
    tmp = dest.with_suffix(dest.suffix + ".part")
    with urllib.request.urlopen(url) as resp, open(tmp, "wb") as out:
        while chunk := resp.read(1 << 20):
            out.write(chunk)
    tmp.rename(dest)
    return dest


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        while chunk := f.read(1 << 20):
            h.update(chunk)
    return h.hexdigest()


def write_dataset(name: str, inputs: np.ndarray, labels: list[int], meta: dict) -> None:
    out_dir = DATASETS / name
    out_dir.mkdir(parents=True, exist_ok=True)
    inputs = np.ascontiguousarray(inputs, dtype="<f4")
    (out_dir / "inputs.bin").write_bytes(inputs.tobytes())
    (out_dir / "labels.json").write_text(json.dumps(labels))
    meta = {
        "dataset": name,
        "dtype": "float32",
        "layout": "NCHW",
        "shape": list(inputs.shape),
        "inputs_sha256": sha256(out_dir / "inputs.bin"),
        **meta,
    }
    (out_dir / "meta.json").write_text(json.dumps(meta, indent=2))
    print(f"wrote  datasets/{name}/inputs.bin  shape={list(inputs.shape)}")


def prepare_mnist(samples: int, seed: int, scale: float) -> None:
    path = download(MNIST_URL, RAW / "mnist" / "mnist.npz")
    with np.load(path, allow_pickle=False) as data:
        x_test, y_test = data["x_test"], data["y_test"]
    indices = sorted(random.Random(seed).sample(range(len(x_test)), samples))
    # mnist-8 expects [1, 1, 28, 28] float32 grayscale.
    inputs = x_test[indices].astype(np.float32) / scale
    inputs = inputs.reshape(samples, 1, 28, 28)
    write_dataset(
        "mnist",
        inputs,
        [int(y_test[i]) for i in indices],
        {
            "source": MNIST_URL,
            "split": "test",
            "seed": seed,
            "indices": indices,
            "preprocessing": {"divide_by": scale},
        },
    )


def preprocess_imagenet(raw: bytes, resize: int = 256, crop: int = 224) -> np.ndarray:
    """Resize shorter side to `resize`, center-crop `crop`, scale to [0,1], normalize, HWC->CHW."""
    img = Image.open(io.BytesIO(raw)).convert("RGB")
    w, h = img.size
    ratio = resize / min(w, h)
    img = img.resize((max(resize, round(w * ratio)), max(resize, round(h * ratio))), Image.BILINEAR)
    w, h = img.size
    left, top = (w - crop) // 2, (h - crop) // 2
    img = img.crop((left, top, left + crop, top + crop))
    arr = np.asarray(img, dtype=np.float32) / 255.0
    arr = (arr - IMAGENET_MEAN) / IMAGENET_STD
    return arr.transpose(2, 0, 1)


def prepare_imagenette(samples: int, seed: int, name: str = "imagenette", resize: int = 256, crop: int = 224) -> None:
    path = download(IMAGENETTE_URL, RAW / "imagenette" / "imagenette2-320.tgz")
    # Images are read straight out of the archive; nothing is extracted to disk.
    with tarfile.open(path, "r:gz") as tar:
        members = {
            m.name: m
            for m in tar.getmembers()
            if m.isfile() and "/val/" in m.name and m.name.lower().endswith(".jpeg")
        }
        names = sorted(members)
        chosen = sorted(random.Random(seed).sample(names, samples))
        tensors, labels = [], []
        for member_name in chosen:
            wnid = member_name.split("/val/")[1].split("/")[0]
            labels.append(IMAGENETTE_CLASSES[wnid])
            tensors.append(preprocess_imagenet(tar.extractfile(members[member_name]).read(), resize, crop))
    write_dataset(
        name,
        np.stack(tensors),
        labels,
        {
            "source": IMAGENETTE_URL,
            "split": "val",
            "seed": seed,
            "files": chosen,
            "preprocessing": {
                "resize_shorter_side": resize,
                "center_crop": crop,
                "divide_by": 255,
                "mean": IMAGENET_MEAN.tolist(),
                "std": IMAGENET_STD.tolist(),
            },
        },
    )


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawTextHelpFormatter)
    parser.add_argument("--samples", type=int, default=100)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--only", choices=["mnist", "imagenette"])
    parser.add_argument("--mnist-divide-by", type=float, default=255.0,
                        help="divisor applied to raw 0..255 MNIST pixels")
    args = parser.parse_args()

    if args.only in (None, "mnist"):
        prepare_mnist(args.samples, args.seed, args.mnist_divide_by)
    if args.only in (None, "imagenette"):
        prepare_imagenette(args.samples, args.seed)
        # Same images at 106 px for tinynet_e (crop ratio 0.875, as for the 224 px set).
        prepare_imagenette(args.samples, args.seed, name="imagenette106", resize=121, crop=106)
    return 0


if __name__ == "__main__":
    sys.exit(main())
