"""Writes the stills' view transform (AgX, High Contrast look) as a 3D table for the engine's last pass.

blender --background --factory-startup --python-exit-code 1 --python assets/blender/harbour/view.py
Each axis holds N steps of log2(L) from LO to HI; the table is N slices of N x N laid side by side, sRGB display
values, 16 bits. The engine encodes a linear colour the same way and looks it up.
"""

from pathlib import Path

import bpy
import numpy as np

N, LO, HI = 33, -12.0, 5.0
OUT = Path(__file__).resolve().parents[3] / "public" / "harbour" / "view.png"

scene = bpy.context.scene
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - High Contrast"
scene.view_settings.exposure = 0.0
scene.view_settings.gamma = 1.0
scene.display_settings.display_device = "sRGB"
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_depth = "16"
scene.render.image_settings.color_mode = "RGB"

step = 2.0 ** (LO + (HI - LO) * np.arange(N) / (N - 1))
px = np.zeros((N, N * N, 4), np.float32)  # rows: g; columns: b * N + r
for k in range(N):
    px[:, k * N:(k + 1) * N, 0] = step[None, :]
    px[:, k * N:(k + 1) * N, 1] = step[:, None]
    px[:, k * N:(k + 1) * N, 2] = step[k]
px[..., 3] = 1.0
img = bpy.data.images.new("grid", N * N, N, float_buffer=True)
img.colorspace_settings.name = "Linear Rec.709"
img.pixels.foreach_set(np.flipud(px).reshape(-1))  # Blender stores rows bottom up
img.save_render(str(OUT), scene=scene)
print("wrote", OUT)
