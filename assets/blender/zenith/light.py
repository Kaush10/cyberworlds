"""The light on World III's city, traced once an hour and kept at the corners of its shapes.

    blender --background --factory-startup --python-exit-code 1 --python light.py -- <work folder> <sky folder> hour=sunset|dusk [spp=192]

Everything held by the crown stands in its own place under the sun, the sky and the bright floor of cloud, so no two towns
are lit alike. Writes <work>/light-<hour>.npz: arms, bone<i> for each town as shapes.json lists them, wall<i> on a grid of
every sixth storey and eighth corner, bare, and jaws. With far=1 it lights the four
other cities instead, thin: far-<hour>.npz. Radiance of a white surface, in the design's own strength.
"""
import json, math, sys, time
from pathlib import Path
import bpy
import numpy as np
from mathutils import Vector

HOURS = {"sunset": ("belfast_sunset_puresky.hdr", .672, 62, 4.5, 7, (1, .52, .25), .9, .5), "dusk": ("qwantani_dusk_2_puresky.hdr", .6067, 62, 1.5, .35, (1, .5, .4), .16, .16)}
argv = sys.argv[sys.argv.index("--") + 1:]; WORK, SKY = map(Path, argv[:2]); OPT = dict(a.split("=", 1) for a in argv[2:]); T0 = time.time(); TAU = math.tau
hour = OPT.get("hour", "sunset"); file, u, az, el, power, colour, k, glow = HOURS[hour]; S = np.load(WORK / "shapes.npz"); INFO = json.loads((WORK / "shapes.json").read_text())
bpy.ops.wm.read_factory_settings(use_empty=True); scene = bpy.context.scene; bpy.ops.preferences.addon_enable(module="cycles")
move = lambda V, m: (np.pad(V, ((0, 0), (0, 1)), constant_values=1) @ np.array(m).reshape(4, 4).T)[:, :3]
parts, n = [], 0
def add(name, V, T, mat): global n; parts.append((name, n, len(V), V, T + n, np.full(len(T), mat))); n += len(V)
def body(k, step=(6, 8)):
    W = S[f"{k}/wall"][::step[0], ::step[1], :3]; w = W.shape[1]; i, j = np.meshgrid(np.arange(len(W) - 1), np.arange(w - 1), indexing="ij"); q = (i * w + j).ravel(); return W.reshape(-1, 3), np.concatenate([np.stack([q, q + w + 1, q + 1], -1), np.stack([q, q + w, q + w + 1], -1)])
def near():
    add("arms", S["arms/bone0/v"], S["arms/bone0/t"], 0)
    for i, (kind, m) in enumerate(INFO["held"]): q = "G" if kind == "D" else kind; add(f"bone{i}", move(S[f"{q}/bone0/v"], m), S[f"{q}/bone0/t"], 0); V, T = body(q); add(f"wall{i}", move(V, m), T, 2 if kind == "D" else 1)
    add("bare", S["props/bare/bone/v"], S["props/bare/bone/t"], 0)
    for i, (_, m) in enumerate(INFO["empty"]): add(f"jaw{i}", move(S["jaw/v"], m), S["jaw/t"], 3)
def far():
    """The four other cities, each whole and thin, in its own place."""
    for c, city in enumerate(INFO["cities"]):
        B, R, n0 = [(S["arms/bone2/v"], S["arms/bone2/t"])], [], 0
        for kind, m in INFO["held"]: q = "G" if kind == "D" else kind; B.append((move(S[f"{q}/bone2/v"], m), S[f"{q}/bone2/t"])); V, T = body(q, (12, 8)); R.append((move(V, m), T))
        for name, P in (("bone", B), ("wall", R)): at = np.cumsum([0] + [len(v) for v, _ in P]); add(f"{name}{c}", move(np.concatenate([v for v, _ in P]), city), np.concatenate([t + a for (_, t), a in zip(P, at)]), int(name == "wall"))
far() if OPT.get("far") else near()
V = np.concatenate([p[3] for p in parts]).astype(np.float32); T = np.concatenate([p[4] for p in parts]).astype(np.int32); M = np.concatenate([p[5] for p in parts])
def mesh(name, V, F): k_ = F.shape[1]; me = bpy.data.meshes.new(name); me.vertices.add(len(V)); me.vertices.foreach_set("co", V.astype(np.float32).ravel()); me.loops.add(F.size); me.loops.foreach_set("vertex_index", F.astype(np.int32).ravel()); me.polygons.add(len(F)); me.polygons.foreach_set("loop_start", np.arange(0, F.size, k_, dtype=np.int32)); me.update(); ob = bpy.data.objects.new(name, me); scene.collection.objects.link(ob); return ob
def matter(name, c, e=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; N = m.node_tree.nodes; N.clear(); L = m.node_tree.links.new; d = N.new("ShaderNodeBsdfDiffuse"); d.inputs[0].default_value = (*c, 1); o = N.new("ShaderNodeOutputMaterial"); s = d
    if e: x = N.new("ShaderNodeEmission"); x.inputs[0].default_value = (*e, 1); s = N.new("ShaderNodeAddShader"); L(d.outputs[0], s.inputs[0]); L(x.outputs[0], s.inputs[1]); m.cycles.emission_sampling = "NONE"
    L(s.outputs[0], o.inputs[0]); return m
ob = mesh("city", V, T); me = ob.data
for m in (matter("bone", (.68, .63, .55)), matter("rooms", (.09, .09, .06), (glow, glow * .5, glow * .2)), matter("dark", (.08, .08, .06)), matter("iron", (.05, .05, .05))): me.materials.append(m)
me.polygons.foreach_set("material_index", M.astype(np.int32)); me.polygons.foreach_set("use_smooth", np.ones(len(T), bool)); a = me.color_attributes.new("light", "FLOAT_COLOR", "POINT"); me.color_attributes.active_color = a
# The floor gives back most of what falls on it: this is where the light under the towns comes from.
H = np.load(WORK / "height.npy")[::16, ::16]; N_ = len(H); s = 49152 / N_; X, Y = np.meshgrid((np.arange(N_) + .5) * s - 24576, -4000 + 24576 - (np.arange(N_) + .5) * s); j = (np.arange(N_ - 1)[:, None] * N_ + np.arange(N_ - 1)).ravel(); mesh("cloud", np.stack([X, Y, H], -1).reshape(-1, 3), np.stack([j, j + N_, j + N_ + 1, j + 1], -1)).data.materials.append(matter("cloud", (.9, .9, .9)))
w = bpy.data.worlds.new("w"); scene.world = w; w.use_nodes = True; N = w.node_tree.nodes; N.clear(); L = w.node_tree.links.new; co = N.new("ShaderNodeTexCoord"); mp = N.new("ShaderNodeMapping"); mp.inputs["Rotation"].default_value = (0, 0, math.pi - TAU * u - math.radians(az)); L(co.outputs["Generated"], mp.inputs[0]); en = N.new("ShaderNodeTexEnvironment"); en.image = bpy.data.images.load(str(SKY / file)); L(mp.outputs[0], en.inputs[0]); mn = N.new("ShaderNodeVectorMath"); mn.operation = "MINIMUM"; mn.inputs[1].default_value = (4, 4, 4); L(en.outputs[0], mn.inputs[0]); bg = N.new("ShaderNodeBackground"); bg.inputs[1].default_value = k; L(mn.outputs[0], bg.inputs[0]); L(bg.outputs[0], N.new("ShaderNodeOutputWorld").inputs[0])
az_, el_ = math.radians(az), math.radians(el); l = bpy.data.lights.new("sun", "SUN"); l.energy = power; l.color = colour; l.angle = math.radians(1); so = bpy.data.objects.new("sun", l); scene.collection.objects.link(so); so.rotation_euler = Vector((math.cos(az_) * math.cos(el_), math.sin(az_) * math.cos(el_), math.sin(el_))).to_track_quat("Z", "Y").to_euler()
p = bpy.context.preferences.addons["cycles"].preferences; p.compute_device_type = "HIP"; p.get_devices()
for d in p.devices: d.use = d.name == "AMD Radeon RX 9070 XT"
scene.render.engine = "CYCLES"; c = scene.cycles; c.device = "GPU"; c.samples = int(OPT.get("spp", 192)); c.use_denoising = False; c.use_adaptive_sampling = False; c.max_bounces = 5; c.diffuse_bounces = 4; c.sample_clamp_indirect = 6; scene.render.bake.target = "VERTEX_COLORS"
bpy.context.view_layer.objects.active = ob; ob.select_set(True); print("info: corners", len(V), "triangles", len(T), "%.0f s" % (time.time() - T0), flush=True)
bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, target="VERTEX_COLORS", use_clear=True); px = np.empty(len(V) * 4, np.float32); a.data.foreach_get("color", px); E = np.nan_to_num(px.reshape(-1, 4)[:, :3])
# One corner is one place, and some lie inside a joint: each takes most of its light from its neighbours.
e = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]]); cnt = np.maximum(np.bincount(e[:, 0], minlength=len(V)), 1)[:, None]
for _ in range(2): E = .4 * E + .6 * np.stack([np.bincount(e[:, 0], E[e[:, 1], q], len(V)) for q in range(3)], -1) / cnt
np.savez(WORK / f"{'far' if OPT.get('far') else 'light'}-{hour}.npz", **{name: E[i:i + c_].astype(np.float16) for name, i, c_, *_ in parts}); print("info: DONE mean", E.mean(0), "pct", np.percentile(E, (1, 50, 99)), "%.0f s" % (time.time() - T0), flush=True)
