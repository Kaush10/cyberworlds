"""Resamples the bay's sky, exactly as the stills and the bake see it, into an equirectangular map for the engine.

blender --background --factory-startup --python-exit-code 1 --python assets/blender/harbour/sky.py -- 2048
Writes tmp/harbour/sky.npy in the engine's layout (column u = 0.5 + atan2(north, east) / tau, row 0 at the zenith),
read by pack.py. Cycles looks up an environment at u = 0.5 - azimuth / tau, v = 0.5 + elevation / pi; stage.sky turns
the photograph about the vertical by `turn` before that lookup, and clamps and tints it after.
"""

import math
import sys

import bpy
import numpy as np

sys.path.insert(0, str(__import__("pathlib").Path(__file__).resolve().parent))
import bay  # noqa: E402
import stage  # noqa: E402

W = int(sys.argv[sys.argv.index("--") + 1:][0])
h = W // 2
im = bpy.data.images.load(str(bay.SKY))
IW, IH = im.size
px = np.empty(IW * IH * 4, np.float32)
im.pixels.foreach_get(px)
src = px.reshape(IH, IW, 4)[..., :3]  # row 0 at the bottom
turn = stage.sky_turn(src)

az = (np.arange(W) + .5) / W * math.tau - math.pi
el = math.pi / 2 - (np.arange(h) + .5) / h * math.pi
u = (0.5 - (az + turn) / math.tau) % 1.0
v = 0.5 + el / math.pi
x = u * IW - .5
y = np.clip(v * IH - .5, 0, IH - 1)
x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int)
fx, fy = (x - x0)[None, :, None], (y - y0)[:, None, None]
x0, x1 = x0 % IW, (x0 + 1) % IW
y1 = np.minimum(y0 + 1, IH - 1)
top = src[y0][:, x0] * (1 - fx) + src[y0][:, x1] * fx
bot = src[y1][:, x0] * (1 - fx) + src[y1][:, x1] * fx
out = np.minimum(top * (1 - fy) + bot * fy, stage.SKY_CLAMP) * np.array(stage.SKY_TINT, np.float32) * stage.SKY_STRENGTH
np.save(bay.ROOT / "tmp" / "harbour" / "sky.npy", out.astype(np.float32))
r, c = np.unravel_index(np.argmax(out.sum(2)), out.shape[:2])
sun = stage.SUN
print("sun lamp at u", round(.5 + math.atan2(sun.y, sun.x) / math.tau, 4), "| brightest sky at u", round((c + .5) / W, 4), "elevation", round(math.degrees(el[r]), 2))
