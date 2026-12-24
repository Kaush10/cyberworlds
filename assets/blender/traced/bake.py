"""Path-traces the light falling on one bake group of the set into its lightmap, on the GPU.

blender --background --factory-startup --python-exit-code 1 --python assets/blender/traced/bake.py -- feet 4096 128 [lean]
With a lean, in degrees, the ring and all that rides it is set to it first and the map is named lm-<group>-<lean>.
Writes tmp/traced/lm-<group>.npy (float32 RGB irradiance, alpha = coverage), read by lightmaps.py.
"""

import math
import sys
import time
from pathlib import Path

import bpy
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import light  # noqa: E402

ROOT = HERE.parents[2]
WORK = ROOT / "tmp" / "traced"

argv = sys.argv[sys.argv.index("--") + 1:]
group, size, samples = argv[0], int(argv[1]), int(argv[2])
lean = argv[3] if len(argv) > 3 else None
name = f"{group}-{lean}" if lean else group

bpy.ops.wm.open_mainfile(filepath=str(WORK / "set.blend"))
scene = bpy.context.scene
light.setup(scene, samples)
if lean:
    for rider in ("ring", "crown", "lens"):
        bpy.data.objects[rider].rotation_euler.x = -math.radians(float(lean))

img = bpy.data.images.new(f"lm_{group}", size, size, alpha=True, float_buffer=True)
for mat in bpy.data.materials:
    nt = mat.node_tree
    node = nt.nodes.new("ShaderNodeTexImage")
    node.image = img
    node.select = True
    nt.nodes.active = node

for ob in scene.objects:
    ob.select_set(False)
target = bpy.data.objects[group]
target.select_set(True)
bpy.context.view_layer.objects.active = target
scene.render.bake.margin = 6
scene.render.bake.margin_type = "EXTEND"
t0 = time.time()
bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, use_clear=True, margin=6)
print(f"bake {name} {size}px {samples}spp: {time.time() - t0:.1f}s")
px = np.empty(size * size * 4, dtype=np.float32)
img.pixels.foreach_get(px)
np.save(WORK / f"lm-{name}.npy", px.reshape(size, size, 4))
