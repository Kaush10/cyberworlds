"""Turns a place's traced map into a shippable one, and packs its mesh, into public/places/.

python assets/blender/places/pack.py crown 2048 [quality]
The light each point gives back is denoised inside its charts, grown past their edges, and stored as sqrt(L / range) in
8 bits (WebP). `range` is the brightness only one point in 3,000 passes; it goes into places.json.
"""

import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
WORK, OUT = ROOT / "tmp" / "places", ROOT / "public" / "places"


def blur(a, sigma):
    r = int(sigma * 2.5 + 0.5)
    x = np.arange(-r, r + 1)
    k = np.exp(-(x * x) / (2 * sigma * sigma)).astype(np.float32)
    for axis in (0, 1):
        a = sum(w * np.roll(a, i, axis=axis) for i, w in zip(x, k / k.sum()))
    return a


def main():
    name, size = sys.argv[1], int(sys.argv[2])
    quality = int(sys.argv[3]) if len(sys.argv) > 3 else 82
    OUT.mkdir(parents=True, exist_ok=True)
    px = np.flipud(np.load(WORK / f"{name}.npy"))
    rgb, m = np.maximum(px[..., :3], 0), (px[..., 3:] > 0.5).astype(np.float32)
    top = float(np.quantile(rgb.max(-1)[m[..., 0] > 0], 0.9997))
    for _ in range(4):  # grow past the chart edges so filtering never pulls in black
        w = blur(m, 1.0)
        rgb, m = np.where(m > 0, rgb, blur(rgb * m, 1.0) / np.maximum(w, 1e-4) * (w > 0.05)), np.maximum(m, (w > 0.05).astype(np.float32))
    img = Image.fromarray((np.sqrt(np.clip(rgb / top, 0, 1)) * 255 + 0.5).astype(np.uint8))
    if img.width != size:
        img = img.resize((size, size), Image.LANCZOS)
    img.save(OUT / f"{name}.webp", quality=quality, method=6)
    info = OUT / "places.json"
    all_ = json.loads(info.read_text()) if info.exists() else {}
    all_[name] = {"range": round(top, 4)}
    info.write_text(json.dumps(all_, indent=1) + "\n")
    subprocess.run(["npx", "gltfpack", "-i", str(WORK / f"{name}.glb"), "-o", str(OUT / f"{name}.glb"), "-cc", "-kn", "-km", "-kv", "-vtf", "-vp", "16", "-vn", "10"], check=True, shell=True)
    print(name, "range", round(top, 3), {f.name: f.stat().st_size for f in OUT.iterdir()})


main()
