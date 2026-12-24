"""Packs what export.py leaves in the work folder for the browser.

    python assets/blender/archive/light.py <work folder> <public/archive>

world.bin becomes world.bin.gz. Each light-<hour>.npy becomes a picture that stores the cube root of light / 16.
What is brighter still, close to a lamp, is brought down whole, so an orange lamp never turns yellow.
"""
import gzip, sys
from pathlib import Path
import numpy as np
from PIL import Image

work, out = map(Path, sys.argv[1:3])
(out / "world.bin.gz").write_bytes(gzip.compress((work / "world.bin").read_bytes(), 9, mtime=0))
for hour in ("before", "after"):
    f = work / f"light-{hour}.npy"
    if not f.exists(): continue
    e = np.maximum(np.load(f) / 16, 0); e = np.cbrt(e / np.maximum(e.max(-1, keepdims=True), 1)); Image.fromarray((e * 255 + .5).astype(np.uint8)).save(out / f"light-{hour}.webp", quality=93, method=6)
for f in sorted(out.iterdir()): print(f.name, f.stat().st_size)
