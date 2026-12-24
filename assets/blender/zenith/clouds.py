"""Packs the cloud floor for the browser: its heights in grey, and the light on it as the cube root of its share of a ceiling.

    python assets/blender/zenith/clouds.py <work folder> <public/zenith>
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image

work, out = map(Path, sys.argv[1:3]); LOW, HIGH = -700, 1600
h = np.load(work / "height.npy"); Image.fromarray((np.clip((h - LOW) / (HIGH - LOW), 0, 1) * 255 + .5).astype(np.uint8)).convert("RGB").save(out / "tops.webp", quality=92, method=6)
for hour, top in (("sunset", 4), ("dusk", .8)):
    f = work / f"cloud-{hour}.npy"
    if not f.exists(): continue
    e = np.load(f).astype(np.float32)
    # Light seeps some tens of metres through a cloud, so no fold is as black as a matte one.
    k = np.exp(-.5 * (np.arange(-4, 5) / 1.6) ** 2); k /= k.sum(); soft = np.apply_along_axis(lambda v: np.convolve(v, k, "same"), 0, e); soft = np.apply_along_axis(lambda v: np.convolve(v, k, "same"), 1, soft); e = .45 * e + .55 * soft
    e = np.maximum(e / top, 0); e = np.cbrt(e / np.maximum(e.max(-1, keepdims=True), 1)); Image.fromarray((e * 255 + .5).astype(np.uint8)).save(out / f"cloud-{hour}.webp", quality=88, method=6)
for f in sorted(out.iterdir()): print(f.name, f.stat().st_size)
