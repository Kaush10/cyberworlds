"""World III's cloud floor as a height field: the design's own noise, sliced at many heights and read from above.

    blender --background --factory-startup --python-exit-code 1 --python field.py -- <work folder> [res=2048]

Writes <work>/height.npy, metres, rows north to south, columns west to east, over SPAN metres round MIDDLE (design axes).
"""
import sys, time
from pathlib import Path
import bpy
import numpy as np

SPAN, MIDDLE = 49152.0, (0.0, -4000.0)
argv = sys.argv[sys.argv.index("--") + 1:]
WORK = Path(argv[0]); OPT = dict(a.split("=", 1) for a in argv[1:]); RES = int(OPT.get("res", 2048)); T0 = time.time()
WORK.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True); scene = bpy.context.scene; bpy.ops.preferences.addon_enable(module="cycles")
s = SPAN / 2; me = bpy.data.meshes.new("p"); me.from_pydata([(MIDDLE[0] + a * s, MIDDLE[1] + b * s, 0) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [], [(0, 1, 2, 3)])
ob = bpy.data.objects.new("p", me); scene.collection.objects.link(ob); m = bpy.data.materials.new("h"); m.use_nodes = True; me.materials.append(m); nt = m.node_tree; nt.nodes.clear(); new = nt.nodes.new
z = new("ShaderNodeValue"); g = new("ShaderNodeSeparateXYZ"); nt.links.new(new("ShaderNodeNewGeometry").outputs["Position"], g.inputs[0]); at = new("ShaderNodeCombineXYZ"); nt.links.new(g.outputs[0], at.inputs[0]); nt.links.new(g.outputs[1], at.inputs[1]); nt.links.new(z.outputs[0], at.inputs[2])
def op(kind, a, b):
    n = new("ShaderNodeMath"); n.operation = kind
    for i, v in enumerate((a, b)):
        if isinstance(v, (int, float)): n.inputs[i].default_value = v
        else: nt.links.new(v, n.inputs[i])
    return n.outputs[0]
def noise(scale, detail, rough):
    n = new("ShaderNodeTexNoise"); nt.links.new(at.outputs[0], n.inputs["Vector"]); n.inputs["Scale"].default_value = scale; n.inputs["Detail"].default_value = detail; n.inputs["Roughness"].default_value = rough; return n.outputs[0]
# The three lines of the design's clouds(): cover, heaps and a slow swell, and never a hole by accident.
big, det = noise(1 / 6500, 2, .5), noise(1 / 1250, 6, .6)
h = op("ADD", op("ADD", op("MULTIPLY", op("SUBTRACT", big, .52), 3200), op("MULTIPLY", op("SUBTRACT", det, .5), 2300)), op("MULTIPLY", op("SUBTRACT", noise(1 / 16000, 1, .55), .5), 2600))
h = op("MAXIMUM", h, op("ADD", -420, op("MULTIPLY", op("SUBTRACT", det, .5), 900)))
e = new("ShaderNodeEmission"); nt.links.new(h, e.inputs[0]); nt.links.new(e.outputs[0], new("ShaderNodeOutputMaterial").inputs[0])
cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); scene.collection.objects.link(cam); scene.camera = cam; cam.data.type = "ORTHO"; cam.data.ortho_scale = SPAN; cam.location = (*MIDDLE, 100); cam.data.clip_end = 1000
p = bpy.context.preferences.addons["cycles"].preferences; p.compute_device_type = "HIP"; p.get_devices()
for d in p.devices: d.use = d.name == "AMD Radeon RX 9070 XT"
r = scene.render; r.engine = "CYCLES"; c = scene.cycles; c.device = "GPU"; c.samples = 1; c.use_denoising = False; c.use_adaptive_sampling = False; c.pixel_filter_type = "BOX"; c.filter_width = .01; r.use_persistent_data = True
r.resolution_x = r.resolution_y = RES; r.image_settings.file_format = "OPEN_EXR"; r.image_settings.color_depth = "32"; r.image_settings.color_mode = "RGB"; r.filepath = str(WORK / "slice.exr")
def slice_(v):
    z.outputs[0].default_value = v; bpy.ops.render.render(write_still=True); im = bpy.data.images.load(r.filepath, check_existing=False); a = np.empty(RES * RES * 4, np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im); return a.reshape(RES, RES, 4)[::-1, :, 0].copy()
# From the top down: the first height at which the noise stands above the slice is the surface seen from above.
levels = np.arange(2800, -1100, -100.0); H = np.full((RES, RES), np.nan, np.float32); above = None
for v in levels:
    f = slice_(float(v)) - v
    if above is not None:
        new_ = np.isnan(H) & (f >= 0); t = above[0] / np.minimum(above[0] - f, -1e-3); H[new_] = (above[1] + (v - above[1]) * t)[new_]
    else: H[f >= 0] = v
    above = (f, v)
print("holes", int(np.isnan(H).sum()), "range", np.nanmin(H), np.nanmax(H), "pct", np.nanpercentile(H, (1, 10, 50, 90, 99)))
np.save(WORK / "height.npy", np.nan_to_num(H, nan=-1000).astype(np.float32)); print("DONE %.0f s" % (time.time() - T0), flush=True)
