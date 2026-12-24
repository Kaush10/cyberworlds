"""The light on World III's cloud floor, traced once an hour over the height field that field.py left.

    blender --background --factory-startup --python-exit-code 1 --python cloudlight.py -- <work folder> <sky folder> hour=sunset|dusk [mesh=1536] [size=2048] [spp=96] [open=0]

A cloud this thick is as good as a bright matte body: the sun, the whole sky and four bounces between the heaps. The city
over it, if <work>/city.npy lies there (triangles, design axes), hides its share of the sky. open=1 cuts the ending's hole.
Writes <work>/cloud-<hour>.npy: radiance of a white surface, rows north to south.
"""
import math, sys, time
from pathlib import Path
import bpy
import numpy as np

SPAN, MIDDLE = 49152.0, (0.0, -4000.0)
HOURS = {"sunset": ("belfast_sunset_puresky.hdr", .672, 62, 4.5, 7, (1, .52, .25), .9), "dusk": ("qwantani_dusk_2_puresky.hdr", .6067, 62, 1.5, .35, (1, .5, .4), .16)}
argv = sys.argv[sys.argv.index("--") + 1:]; WORK, SKY = map(Path, argv[:2]); OPT = dict(a.split("=", 1) for a in argv[2:]); T0 = time.time()
N, SIZE = int(OPT.get("mesh", 1536)), int(OPT.get("size", 2048)); hour = OPT.get("hour", "sunset"); file, u, az, el, power, colour, k = HOURS[hour]; TAU = math.tau
bpy.ops.wm.read_factory_settings(use_empty=True); scene = bpy.context.scene; bpy.ops.preferences.addon_enable(module="cycles")
H = np.load(WORK / "height.npy"); R = len(H); q = (np.arange(N) + .5) / N * R - .5; i = np.clip(q.astype(int), 0, R - 2); f = (q - i).astype(np.float32)
A = H[i] * (1 - f)[:, None] + H[i + 1] * f[:, None]; Z = A[:, i] * (1 - f) + A[:, i + 1] * f; X = MIDDLE[0] + ((np.arange(N) + .5) / N - .5) * SPAN; Y = MIDDLE[1] - ((np.arange(N) + .5) / N - .5) * SPAN
V = np.stack(np.broadcast_arrays(X[None], Y[:, None], Z), -1).astype(np.float32).reshape(-1, 3); j = (np.arange(N - 1)[:, None] * N + np.arange(N - 1)).ravel(); Q = np.stack([j, j + N, j + N + 1, j + 1], -1).astype(np.int32)
def mesh(name, V, F):
    k_ = F.shape[1]; me = bpy.data.meshes.new(name); me.vertices.add(len(V)); me.vertices.foreach_set("co", V.astype(np.float32).ravel()); me.loops.add(F.size); me.loops.foreach_set("vertex_index", F.astype(np.int32).ravel()); me.polygons.add(len(F)); me.polygons.foreach_set("loop_start", np.arange(0, F.size, k_, dtype=np.int32)); me.update(); ob = bpy.data.objects.new(name, me); scene.collection.objects.link(ob); return ob
def matte(name, c): m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree.nodes; n.clear(); d = n.new("ShaderNodeBsdfDiffuse"); d.inputs[0].default_value = (*c, 1); m.node_tree.links.new(d.outputs[0], n.new("ShaderNodeOutputMaterial").inputs[0]); return m
ob = mesh("cloud", V, Q); ob.data.polygons.foreach_set("use_smooth", np.ones(len(Q), bool)); uv = np.stack(np.broadcast_arrays(((np.arange(N) + .5) / N)[None], (1 - (np.arange(N) + .5) / N)[:, None]), -1).reshape(-1, 2); ob.data.uv_layers.new(name="uv").data.foreach_set("uv", uv[Q.ravel()].astype(np.float32).ravel()); m = matte("cloud", (.93, .93, .93)); ob.data.materials.append(m)
if (WORK / "city.npy").exists() and OPT.get("city") != "0": T = np.load(WORK / "city.npy"); c = mesh("city", T.reshape(-1, 3), np.arange(len(T) * 3).reshape(-1, 3)); c.data.materials.append(matte("city", (.5, .46, .4)))
w = bpy.data.worlds.new("w"); scene.world = w; w.use_nodes = True; n = w.node_tree.nodes; n.clear(); L = w.node_tree.links.new; co = n.new("ShaderNodeTexCoord"); mp = n.new("ShaderNodeMapping"); mp.inputs["Rotation"].default_value = (0, 0, math.pi - TAU * u - math.radians(az)); L(co.outputs["Generated"], mp.inputs[0]); en = n.new("ShaderNodeTexEnvironment"); en.image = bpy.data.images.load(str(SKY / file)); L(mp.outputs[0], en.inputs[0]); mn = n.new("ShaderNodeVectorMath"); mn.operation = "MINIMUM"; mn.inputs[1].default_value = (4, 4, 4); L(en.outputs[0], mn.inputs[0]); bg = n.new("ShaderNodeBackground"); bg.inputs[1].default_value = k; L(mn.outputs[0], bg.inputs[0]); L(bg.outputs[0], n.new("ShaderNodeOutputWorld").inputs[0])
from mathutils import Vector
a, e = math.radians(az), math.radians(el); l = bpy.data.lights.new("sun", "SUN"); l.energy = power; l.color = colour; l.angle = math.radians(3); s = bpy.data.objects.new("sun", l); scene.collection.objects.link(s); s.rotation_euler = Vector((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e))).to_track_quat("Z", "Y").to_euler()
im = bpy.data.images.new("light", SIZE, SIZE, float_buffer=True, alpha=False); im.colorspace_settings.name = "Non-Color"; t = m.node_tree.nodes.new("ShaderNodeTexImage"); t.image = im; m.node_tree.nodes.active = t
p = bpy.context.preferences.addons["cycles"].preferences; p.compute_device_type = "HIP"; p.get_devices()
for d in p.devices: d.use = d.name == "AMD Radeon RX 9070 XT"
scene.render.engine = "CYCLES"; c = scene.cycles; c.device = "GPU"; c.samples = int(OPT.get("spp", 96)); c.use_denoising = False; c.use_adaptive_sampling = False; c.max_bounces = 5; c.diffuse_bounces = 4; c.sample_clamp_indirect = 6
bpy.context.view_layer.objects.active = ob; ob.select_set(True); print("built %.0f s" % (time.time() - T0), flush=True)
bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, margin=2, use_clear=True); px = np.empty(SIZE * SIZE * 4, np.float32); im.pixels.foreach_get(px); px = np.nan_to_num(px.reshape(SIZE, SIZE, 4)[::-1, :, :3])
np.save(WORK / f"cloud-{hour}.npy", px.astype(np.float16)); print("DONE", px.mean((0, 1)), np.percentile(px, (1, 50, 99)), "%.0f s" % (time.time() - T0), flush=True)
