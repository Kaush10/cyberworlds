"""The photographed sky for the engine, turned as the bake turns it, so the sky seen is the sky that lit the stone.

blender --background --factory-startup --python-exit-code 1 --python assets/blender/traced/sky.py
    resamples tmp/traced/sky.hdr into world directions: tmp/traced/sky.npy
python assets/blender/traced/sky.py
    stores it as public/traced/sky.webp

Columns run with the azimuth about the vertical, atan2(north, east) / tau from 0 to 1. Rows run with the sine of the
elevation, from SIN0 below the horizon at the bottom to the zenith at the top, which spends the pixels near the horizon
where the clouds lie thin and far. Radiance is stored as L / (L + 1) per channel, linear, in 8 bits.
"""

import math
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[3]
WORK = ROOT / "tmp" / "traced"
OUT = ROOT / "public" / "traced"
W, H = 4096, 1024
SIN0 = -0.06
CLAMP = 24.0
TINT = (1.08, 0.97, 0.9)


def resample():
    import bpy

    sys.path.insert(0, str(Path(__file__).resolve().parent))
    import light

    im = bpy.data.images.load(str(light.SKY))
    iw, ih = im.size
    px = np.empty(iw * ih * 4, np.float32)
    im.pixels.foreach_get(px)
    img = px.reshape(ih, iw, 4)[:, :, :3]  # rows bottom to top
    lum = img[ih // 2 :].sum(2)
    _r, c = np.unravel_index(np.argmax(lum), lum.shape)
    a_im = math.pi - math.tau * (c + 0.5) / iw
    turn = a_im - math.atan2(light.SUN.y, light.SUN.x)  # as light.photographed_sky turns it
    phi = (np.arange(W) + 0.5) / W * math.tau
    s = SIN0 + (np.arange(H) + 0.5) / H * (1 - SIN0)  # bottom row first
    elev = np.arcsin(np.clip(s, -1, 1))
    phi_img = phi[None, :] + turn
    u = ((math.pi - phi_img) / math.tau) % 1.0
    v = elev[:, None] / math.pi + 0.5
    x, y = np.broadcast_arrays(u * iw - 0.5, v * ih - 0.5)
    x0 = np.floor(x).astype(int)
    y0 = np.clip(np.floor(y).astype(int), 0, ih - 2)
    fx, fy = (x - x0)[..., None], np.clip(y - y0, 0, 1)[..., None]
    x0 %= iw
    x1 = (x0 + 1) % iw
    out = (img[y0, x0] * (1 - fx) + img[y0, x1] * fx) * (1 - fy) + (img[y0 + 1, x0] * (1 - fx) + img[y0 + 1, x1] * fx) * fy
    out = np.minimum(out, CLAMP) * np.array(TINT, np.float32)
    np.save(WORK / "sky.npy", out[::-1].astype(np.float16))  # top row first, as images run
    lum = out.mean(2)
    print("SKY", iw, ih, "turn", round(math.degrees(turn), 2), "p50/p99/max", np.percentile(lum, [50, 99]).round(3), lum.max())


def encode():
    from PIL import Image

    rad = np.load(WORK / "sky.npy").astype(np.float32)
    enc = rad / (rad + 1.0)
    img = Image.fromarray((enc * 255 + np.random.uniform(0, 1, enc.shape)).clip(0, 255).astype(np.uint8), "RGB")
    img.save(OUT / "sky.webp", quality=88, method=6)
    print("sky.webp", (OUT / "sky.webp").stat().st_size)


if __name__ == "__main__":
    try:
        import bpy  # noqa: F401
    except ImportError:
        encode()
    else:
        resample()
