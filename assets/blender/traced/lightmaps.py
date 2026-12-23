"""Turns baked irradiance into shippable lightmaps.

python assets/blender/traced/lightmaps.py <group> [group ...]
Each is denoised inside its charts, dilated past their edges, stored as sqrt(E / RANGE) in 8 bits (WebP).
"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
WORK = ROOT / "tmp" / "traced"
OUT = ROOT / "public" / "traced"
RANGE = 2.0


def blur(a, sigma):
    r = int(sigma * 2.5 + 0.5)
    x = np.arange(-r, r + 1)
    k = np.exp(-(x * x) / (2 * sigma * sigma))
    k = (k / k.sum()).astype(np.float32)
    out = a
    for axis in (0, 1):
        acc = np.zeros_like(out)
        for i, w in zip(x, k):
            acc += w * np.roll(out, i, axis=axis)
        out = acc
    return out


def lightmap(group):
    px = np.load(WORK / f"lm-{group}.npy")
    px = np.flipud(px)
    rgb, cover = px[..., :3], (px[..., 3] > 0.5).astype(np.float32)
    # Denoise: a mask-normalised blur, which never pulls in empty texels, then dilation past the chart edges.
    m = cover[..., None]
    smooth = blur(rgb * m, 1.1) / np.maximum(blur(m, 1.1), 1e-4)
    rgb = np.where(m > 0, smooth, 0)
    filled = m.copy()
    for _ in range(4):
        grow = blur(rgb * filled, 1.0) / np.maximum(blur(filled, 1.0), 1e-4)
        newm = (blur(filled, 1.0) > 0.05).astype(np.float32)
        rgb = np.where(filled > 0, rgb, grow * newm)
        filled = np.maximum(filled, newm)
    enc = np.sqrt(np.clip(rgb / RANGE, 0, 1))
    img = Image.fromarray((enc * 255 + np.random.uniform(0, 1, enc.shape)).clip(0, 255).astype(np.uint8), "RGB")
    img.save(OUT / f"lm-{group}.webp", quality=90, method=5)
    lit = rgb[cover > 0]
    print(group, "irradiance p50/p95/p99.5:", np.percentile(lit.mean(1), [50, 95, 99.5]).round(3))


if __name__ == "__main__":
    for g in sys.argv[1:]:
        lightmap(g)
