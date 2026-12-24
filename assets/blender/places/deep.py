"""The wall of the pit under the harbour: one rib's root, the hollow beside it, and the hall that leads to it under the
quay, 62 m of wall that the engine repeats along the harbour. The light that falls on it is traced into one map, with its
neighbours standing beside it; what it is made of is drawn by the engine, and each face says here which stone it is.

blender --background --factory-startup --python-exit-code 1 --python assets/blender/places/deep.py -- 2048 256
Writes tmp/places/deep.glb and deep.npy, read by pack.py. x runs along the wall from the root's middle, y north, z up
from the sea.
"""

import math
import random
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Vector

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "harbour"))
import look  # noqa: E402

WORK = look.ROOT / "tmp" / "places"
WORK.mkdir(parents=True, exist_ok=True)
size, samples = (int(a) for a in sys.argv[sys.argv.index("--") + 1:])
STEP = 62.0          # from rib to rib
HALF = 11.5          # half a root's breadth
ROOF, LIP = -10.0, -12.0
BACK = 175.0         # how far north the hall runs, to the quay's edge
r_ = random.Random(7)

scene = bpy.context.scene
for o in list(scene.objects):
    bpy.data.objects.remove(o)
groups = {}


def emit(name, verts, faces):
    V, F = groups.setdefault(name, ([], []))
    k = len(V)
    V += [tuple(v) for v in verts]
    F += [tuple(k + i for i in f) for f in faces]


def box(name, x0, x1, y0, y1, z0, z1, skip=()):
    v = [Vector((x, y, z)) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
    faces = {"-x": (0, 1, 3, 2), "+x": (4, 6, 7, 5), "-y": (0, 4, 5, 1), "+y": (2, 3, 7, 6), "-z": (0, 2, 6, 4), "+z": (1, 5, 7, 3)}
    emit(name, v, [f for k, f in faces.items() if k not in skip])


def face(z):
    """How far the wall has fallen back, at a height: in courses 58 m deep, each out over the one under it."""
    return LIP - 0.025 * -z - (6 if int(-z / 58) % 2 else 0)


def floor(y):
    """The hall's floor: level under the quay, then down to the lip."""
    t = min(max((60 - y) / (60 - LIP), 0), 1)
    return -26 - 38 * t * t * (3 - 2 * t)


def build():
    x0, x1 = 0.0, STEP
    # the wall of the hollow, below the hall's mouth and above it
    xs = np.linspace(x0, x1, 5)
    zs = [floor(LIP), -72, -86.5, -101] + [z for k in range(2, 19) for z in (-58 * k + 0.4, -58 * k - 0.4, -58 * k - 29)]
    zs = sorted({z for z in zs if z > -1100} | {-1100}, reverse=True)
    m, jit = len(zs), {}
    V = [(x, face(z) + (r_.uniform(-1.2, 1.2) if 0 < i < 4 else 0), z) for i, x in enumerate(xs) for z in zs]
    emit("cliff", V, [(i * m + k, i * m + k + 1, (i + 1) * m + k + 1, (i + 1) * m + k) for i in range(len(xs) - 1) for k in range(m - 1)])
    box("wall", HALF, STEP - HALF, LIP, LIP + 7, ROOF, 0, ("+y",))
    # the hall: floor, roof, and its two walls, which are the footings of the ribs
    ys = np.concatenate([np.linspace(LIP, 60, 13), [120, 260]])
    emit("cliff", [(x, y, floor(y)) for y in ys for x in (HALF, STEP - HALF)], [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(ys) - 1)])
    emit("cliff", [(HALF, LIP + 7, ROOF), (STEP - HALF, LIP + 7, ROOF), (STEP - HALF, BACK, ROOF), (HALF, BACK, ROOF)], [(3, 2, 1, 0)])
    emit("wall", [(HALF, BACK, ROOF), (STEP - HALF, BACK, ROOF), (STEP - HALF, BACK, 0), (HALF, BACK, 0)], [(3, 2, 1, 0)])
    ys = np.linspace(LIP, BACK, 16)
    for x, turn in ((HALF, 1), (STEP - HALF, -1)):
        V = [(x, y, z) for y in ys for z in (0.0, ROOF, floor(y) - 1)]
        F = [(3 * i + k, 3 * i + k + 1, 3 * i + k + 4, 3 * i + k + 3) for i in range(len(ys) - 1) for k in range(2)]
        emit("wall", V, F if turn > 0 else [f[::-1] for f in F])
    for a, b in ((0, HALF), (STEP - HALF, STEP)):
        emit("wall", [(a, BACK, 0), (b, BACK, 0), (b, BACK, -28), (a, BACK, -28)], [(0, 1, 2, 3)])
    # frames down the hall, every 23 m, that the way in is counted by
    for y in np.arange(4, BACK, 23.0):
        for a, b, s in ((HALF, HALF + 1.7, "-x"), (STEP - HALF - 1.7, STEP - HALF, "+x")):
            box("wall", a, b, y, y + 3.2, floor(y) - 1, ROOF, (s, "-z", "+z"))
        box("wall", HALF + 1.7, STEP - HALF - 1.7, y, y + 3.2, ROOF - 1.7, ROOF, ("+z", "-x", "+x"))
    # the root: the pale C of the rib gone down into the dark. It falls back, stands, then leans out over the deep
    D, n = 560.0, 30
    rings = []
    for j in range(n + 1):
        t = j / n
        z = 6 - D * t
        out = 26 + 52 * math.sin(math.pi * min(t * 1.25, 1)) ** 2 * (1 - t) + 95 * max(0, t - 0.35) ** 1.5
        w = HALF - 5.5 * t
        rings.append([Vector((-w, -out, z)), Vector((w, -out, z)), Vector((w * 0.8, 6 - 30 * t - out * t, z)), Vector((-w * 0.8, 6 - 30 * t - out * t, z))])
    emit("root", [v for q in rings for v in q], [(4 * j + 4 + k, 4 * j + 4 + (k + 1) % 4, 4 * j + (k + 1) % 4, 4 * j + k) for j in range(n) for k in (0, 1, 3)] + [(4 * n, 4 * n + 1, 4 * n + 2, 4 * n + 3)])
    for t in np.arange(0.08, 0.97, 0.075):
        q = rings[int(t * n)]
        box("root", q[0].x - 0.8, q[1].x + 0.8, q[0].y - 1.4, q[0].y + 5, q[0].z - 0.9, q[0].z + 0.9)
    # what the lines hang from, just under the sea, and the rails along the wall
    for y in (-58.0, -92.0):
        box("iron", 6, 56, y - 1, y + 1, -8.6, -7.4)
        box("iron", 30.2, 31.8, y, LIP, -9.2, -8.6, ("+y",))
    box("iron", 24, 46, -34, -32.6, -8.6, -7.6)
    for z in np.arange(-116, -560, -116.0):
        box("iron", 6, STEP - 6, face(z) - 4, face(z) - 1.6, z - 1.2, z + 1.2)


build()
look.light.gpu(scene, samples)
scene.cycles.max_bounces = 5
# how pale each is, for the light it throws on; stone.ts and deep.ts draw it so. The number goes with the face, as its red
STONE = {"iron": (0.0, (0.07, 0.065, 0.055)), "cliff": (0.33, (0.125, 0.125, 0.11)), "wall": (0.66, (0.18, 0.178, 0.158)), "root": (1.0, (0.21, 0.205, 0.182))}
for name, (V, F) in groups.items():
    me = bpy.data.meshes.new(name)
    me.from_pydata(V, [], F)
    mat = bpy.data.materials.new(name)
    kind, colour = STONE[name]
    look.plain(mat, colour, 0.7)
    me.materials.append(mat)
    me.attributes.new("Color", "BYTE_COLOR", "CORNER").data.foreach_set("color_srgb", [kind, kind, kind, 1.0] * len(me.loops))
    o = bpy.data.objects.new(name, me)
    scene.collection.objects.link(o)
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
bpy.ops.object.join()
target = bpy.context.view_layer.objects.active
target.name = "wall"
target.data.uv_layers.new(name="lm")
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.0, area_weight=0.0, scale_to_bounds=False)
bpy.ops.uv.average_islands_scale()
bpy.ops.object.mode_set(mode="OBJECT")
# what lies deeper than anyone looks closely gets half the texels along each side
uv = target.data.uv_layers["lm"].data
for f in target.data.polygons:
    if f.center.z < -330:
        c = sum((uv[i].uv for i in f.loop_indices), Vector((0, 0))) / len(f.loop_indices)
        for i in f.loop_indices:
            uv[i].uv = c + (uv[i].uv - c) * 0.5
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method="FRACTION", margin=3.0 / size)
bpy.ops.object.mode_set(mode="OBJECT")

for k in (-4, -3, -2, -1, 1, 2, 3, 4):
    o = bpy.data.objects.new("beside", target.data)
    o.location = (k * STEP, 0, 0)
    scene.collection.objects.link(o)


def add(kind, energy, colour):
    d = bpy.data.lights.new(kind, kind)
    d.energy, d.color = energy, colour
    o = bpy.data.objects.new(kind, d)
    o.rotation_mode = "QUATERNION"
    scene.collection.objects.link(o)
    return o, d


# the light comes down the slope of the ring, and from the whole bright sea over the pit
o, d = add("SUN", 1.4, (0.35, 0.95, 0.8))
d.angle = math.radians(14)
o.rotation_quaternion = Vector((-0.51, 0.53, 0.67)).to_track_quat("Z", "Y")
o, d = add("AREA", 1.6e7, (0.30, 0.95, 0.78))
d.shape, d.size, d.size_y = "RECTANGLE", 1900, 420
o.location = (0, -420, -3)
o.rotation_quaternion = Vector((0, 0.55, -0.8)).to_track_quat("-Z", "Y")
# and a little from the shallows north of the quay, in at the hall's far end
o, d = add("AREA", 0.9e5, (0.36, 0.95, 0.80))
d.shape, d.size, d.size_y = "RECTANGLE", 700, 90
o.location = (0, BACK + 60, -2)
o.rotation_quaternion = Vector((0, -0.5, -0.8)).to_track_quat("-Z", "Y")
w = bpy.data.worlds.new("deep")
scene.world = w
w.use_nodes = True
g = look.G(w.node_tree)
dz = g.xyz(g.n("ShaderNodeTexCoord").outputs["Generated"]).outputs[2]
g.put(g.n("ShaderNodeOutputWorld").inputs["Surface"], g.n("ShaderNodeBackground", g.ramp(g.range(dz, -1, 1), [(0, (0.005, 0.032, 0.030)), (0.45, (0.006, 0.040, 0.036)), (0.62, (0.009, 0.055, 0.050)), (1, (0.07, 0.34, 0.29))]), 1.0))

img = bpy.data.images.new("lm", size, size, alpha=True, float_buffer=True)
for mat in target.data.materials:
    node = mat.node_tree.nodes.new("ShaderNodeTexImage")
    node.image = img
    mat.node_tree.nodes.active = node
for o in scene.objects:
    o.select_set(o is target)
bpy.context.view_layer.objects.active = target
scene.render.bake.margin = 4
scene.render.bake.margin_type = "EXTEND"
bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, use_clear=True)
px = np.empty(size * size * 4, dtype=np.float32)
img.pixels.foreach_get(px)
np.save(WORK / "deep.npy", px.reshape(size, size, 4))
for i in range(len(target.data.materials)):
    target.data.materials[i] = None
bpy.ops.export_scene.gltf(filepath=str(WORK / "deep.glb"), use_selection=True, export_yup=True, export_materials="NONE", export_apply=True, export_vertex_color="ACTIVE")
print("wall", len(target.data.polygons), "faces")
