"""World VI's two skies from one cloud photograph: the forge's pall, lit only toward the hidden sun, and the day after.

    python assets/blender/helios/sky.py <kloofendal_overcast_puresky_2k.hdr>

Only the pattern of the clouds is used; the colours are the world's own. Stored as scripts/bake-sky.py stores a sky,
with the sun's azimuth (north) in the middle column. Prints each sky's mean, which is the light it gives.
"""
import math
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parents[3] / "public" / "sky"
W, BELOW, TURN = 4096, 2.0, math.radians(40)
SKIES = {                                                                   # dark, bright, contrast of the cloud, how tight the bright end lies about the sun
    "w6-pall": ((.035, .038, .044), (.30, .32, .35), 2.2, 3),
    "w6-day": ((.17, .25, .37), (.42, .48, .55), 1.6, 3),
}
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", sys.argv[1], "-f", "rawvideo", "-pix_fmt", "gbrpf32le", "-"], capture_output=True, check=True).stdout
w = int(round(math.sqrt(len(raw) / 12 * 2)))
g, b, r = np.frombuffer(raw, np.float32).reshape(3, w // 2, w)
lum = r * .2126 + g * .7152 + b * .0722
rows = round(W * (90 + BELOW) / 360)
el = np.radians(90 - (np.arange(rows) + .5) / rows * (90 + BELOW))[:, None]
az = ((np.arange(W) + .5) / W - .5)[None] * math.tau                        # clockwise from north, seen from above
x, y, z = np.cos(el) * np.sin(az), np.cos(el) * np.cos(az), np.sin(el) * np.ones_like(az)
tx, ty = x * math.cos(TURN) - y * math.sin(TURN), x * math.sin(TURN) + y * math.cos(TURN)
u = (np.arctan2(ty, -tx) / math.tau + .5) % 1 * w - .5
v = (.5 - np.arctan2(z, np.hypot(tx, ty)) / math.pi) * (w // 2) - .5
i, j = np.floor(u).astype(int), np.clip(np.floor(v).astype(int), 0, w // 2 - 2)
fu, fv = u - i, np.clip(v - j, 0, 1)
at = lambda q, k: lum[k, q % w]
cloud = (at(i, j) * (1 - fu) + at(i + 1, j) * fu) * (1 - fv) + (at(i, j + 1) * (1 - fu) + at(i + 1, j + 1) * fu) * fv
toward = np.maximum(y * math.cos(math.radians(22)) + z * math.sin(math.radians(22)), 0)
for name, (dark, bright, contrast, tight) in SKIES.items():
    k = (toward ** tight)[..., None]
    c = (np.array(dark) * (1 - k) + np.array(bright) * k) * (cloud ** contrast)[..., None]
    e = (c / (c + 1)) ** (1 / 2.2)
    Image.fromarray(np.clip(e * 255 + .5, 0, 255).astype(np.uint8)).save(OUT / f"{name}.jpg", quality=88, optimize=True, subsampling=2)
    up = np.maximum(np.sin(el), 0) * np.cos(el)
    print(name, "mean", (c * up[..., None]).sum((0, 1)) / (up.sum() * W), "max", c.max().round(2))
