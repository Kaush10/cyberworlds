"""The governor's house: its room as one mesh, with its stone and its light traced into one map, and the wheel apart.

blender --background --factory-startup --python-exit-code 1 --python assets/blender/places/crown.py -- 2048 256
  atlas size, samples.
Writes tmp/places/crown.glb and crown.npy (float32 rgb: the light each point gives back, alpha = coverage), read by
pack.py. The room is modelled upright, x along the rim, z out from the ring's middle, -y the way the lens looks, and
leaned 50 degrees only while it is lit, because the rain has run down it that way for as long as anyone knows. The low
sun is left out: it moves over the room as the ring stands up, so the engine draws it.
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

LEAN = math.radians(50)
X, N, H = 45.0, 30.0, 40.0          # half length along the rim, half width along the lens's axis, height
SLIT, SLIT_LOW, SLIT_TOP = 2.2, 3.6, 37.6
WHEEL_N, WHEEL_H, WHEEL_R = 6.0, 13.0, 25.0
RIBS = (-37.5, -22.5, -7.5, 7.5, 22.5, 37.5)
SEAT = (0.0, -5.0, 13.0)

scene = bpy.context.scene
for o in list(scene.objects):
    bpy.data.objects.remove(o)
groups = {}


def p(x, n, h):
    """A point of the room: along the rim, the way the lens looks, out from the ring's middle."""
    return Vector((x, -n, h))


def emit(name, verts, faces):
    V, F = groups.setdefault(name, ([], []))
    k = len(V)
    V += [tuple(v) for v in verts]
    F += [tuple(k + i for i in f) for f in faces]


def quad(name, a, b, c, d, seen_from):
    """A flat wall, wound to face the point it is seen from."""
    nrm = (b - a).cross(c - a)
    emit(name, (a, b, c, d) if nrm.dot(seen_from - a) > 0 else (d, c, b, a), [(0, 1, 2, 3)])


def buried(pts, slack=0.02):
    """A face that lies in the room's own skin, or outside it, which nobody can see."""
    return any(all(t(v) for v in pts) for t in (
        lambda v: abs(v.x) > X - slack and v.x > 0, lambda v: abs(v.x) > X - slack and v.x < 0,
        lambda v: v.y > N - slack, lambda v: v.y < -N + slack and not (abs(v.x) < SLIT + 1.2), lambda v: v.z < slack, lambda v: v.z > H - slack))


def block(name, c, sx, sn, sh, rot=None):
    """A box by its middle and its sizes along the rim, the lens's axis and outward."""
    R = rot or Matrix.Identity(3)
    v = [c + R @ Vector((x * sx / 2, y * sn / 2, z * sh / 2)) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]
    faces = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    emit(name, v, [f for f in faces if not buried([v[i] for i in f])])


def bar(name, a, b, w, d):
    z = (b - a).normalized()
    x = Vector((1, 0, 0))
    block(name, (a + b) / 2, w, d, (b - a).length, Matrix((x, z.cross(x), z)).transposed())


def loft(name, rings, closed=False):
    n = len(rings[0])
    faces = [(i * n + j, i * n + (j + 1) % n, ((i + 1) % len(rings)) * n + (j + 1) % n, ((i + 1) % len(rings)) * n + j)
             for i in range(len(rings) if closed else len(rings) - 1) for j in range(n)]
    emit(name, [v for r in rings for v in r], faces if closed else faces + [tuple(range(n - 1, -1, -1)), tuple(range((len(rings) - 1) * n, len(rings) * n))])


def tube(name, pts, radii, n=24):
    z = (pts[-1] - pts[0]).normalized()
    x = Vector((1, 0, 0))
    y = z.cross(x).normalized()
    loft(name, [[c + (x * math.cos(t) + y * math.sin(t)) * r for t in (math.tau * k / n for k in range(n))] for c, r in zip(pts, radii)])


def hoop(name, c, r0, r1, w, n=96):
    loft(name, [[c + Vector((r * math.cos(t), o, r * math.sin(t))) for r, o in ((r0, -w / 2), (r1, -w / 2), (r1, w / 2), (r0, w / 2))]
                for t in (math.tau * k / n for k in range(n))], True)


def build():
    mid = p(0, 0, H / 2)
    # the floor, with the slot the wheel turns in, and the slot's own walls going down
    a, b, w = WHEEL_N - 3, WHEEL_N + 3, 27.0
    for x0, x1, n0, n1 in ((-X, X, -N, a), (-X, X, b, N), (-X, -w, a, b), (w, X, a, b)):
        quad("floor", p(x0, n0, 0), p(x1, n0, 0), p(x1, n1, 0), p(x0, n1, 0), mid)
    pit = p(0, WHEEL_N, -2)
    for q in ((p(-w, a, 0), p(w, a, 0), p(w, a, -9), p(-w, a, -9)), (p(-w, b, 0), p(w, b, 0), p(w, b, -9), p(-w, b, -9)),
              (p(-w, a, 0), p(-w, b, 0), p(-w, b, -9), p(-w, a, -9)), (p(w, a, 0), p(w, b, 0), p(w, b, -9), p(w, a, -9))):
        quad("room", *q, pit)
    # walls and roof
    quad("room", p(-X, -N, 0), p(X, -N, 0), p(X, -N, H), p(-X, -N, H), mid)
    quad("room", p(-X, -N, H), p(X, -N, H), p(X, N, H), p(-X, N, H), mid)
    for s in (-1, 1):
        quad("room", p(s * X, -N, 0), p(s * X, N, 0), p(s * X, N, H), p(s * X, -N, H), mid)
        quad("room", p(s * SLIT, N, 0), p(s * X, N, 0), p(s * X, N, H), p(s * SLIT, N, H), mid)
        quad("iron", p(s * SLIT, N, SLIT_LOW), p(s * SLIT, N + 2, SLIT_LOW), p(s * SLIT, N + 2, SLIT_TOP), p(s * SLIT, N, SLIT_TOP), p(0, N, 20))
        block("iron", p(s * (SLIT + 0.5), N - 0.6, 20.6), 1.0, 1.2, SLIT_TOP - SLIT_LOW + 1)
    for h0, h1 in ((0, SLIT_LOW), (SLIT_TOP, H)):
        quad("room", p(-SLIT, N, h0), p(SLIT, N, h0), p(SLIT, N, h1), p(-SLIT, N, h1), mid)
    for h in (SLIT_LOW, SLIT_TOP):
        quad("iron", p(-SLIT, N, h), p(SLIT, N, h), p(SLIT, N + 2, h), p(-SLIT, N + 2, h), p(0, N, 20))
    # six ribs, the bay's own curve in small
    for x in RIBS:
        for s in (-1, 1):
            block("room", p(x, s * (N - 1.2), H / 2), 2.4, 2.4, H)
            if s > 0 or abs(x + 25) > 10:  # clear of the hatch
                bar("room", p(x, s * (N - 1), H - 9), p(x, s * (N - 10), H - 1.5), 2.2, 2.2)
        block("room", p(x, 0, H - 1.2), 2.4, 2 * N, 2.4)
    # the hatch's plate, and the collar of the way in
    block("iron", p(-29, -22.6, H - 0.2), 12.6, 12.6, 0.4)
    # the wheel's two bearings
    for s in (-1, 1):
        block("iron", p(s * 28.4, WHEEL_N, 8), 4.4, 6, 16)
    # the seat: a slanted bowl for a body that does not bend, held on one stalk
    ln, rings = math.radians(24), []
    for wd, ht, z in ((0.3, 0.6, -0.55), (0.72, 0.9, -0.2), (1.0, 1.08, 0.28), (0.9, 1.0, 0.32), (0.6, 0.8, 0.02)):
        ring = []
        for i in range(40):
            t = math.tau * i / 40
            u = 3.0 * ht * math.cos(t)
            v = 1.15 * wd * math.copysign(abs(math.sin(t)) ** 1.15, math.sin(t))
            ring.append(p(SEAT[0] + v, SEAT[1] + u * math.cos(ln) - z * math.sin(ln), SEAT[2] + u * math.sin(ln) + z * math.cos(ln)))
        rings.append(ring)
    loft("smooth", rings)
    path = [p(0, -5, 12.6), p(0, -5.3, 10), p(0, -6, 7), p(0, -7, 3.5), p(0, -8, 0)]
    tube("smooth-iron", path, [0.7, 0.86, 1.05, 1.28, 1.6], 28)
    tube("smooth-iron", [p(3.5, -0.5, 5.2), p(3.5, -1.5, 0)], [0.42, 0.55], 20)
    # the plumb's mark: three rings let into the floor
    for r in (1.2, 3.0, 5.0):
        prof = ((r, 0.0), (r + 0.28, 0.0), (r + 0.28, 0.1), (r, 0.1))
        loft("iron", [[p(-10 + a * math.cos(t), -4 + a * math.sin(t), z) for a, z in prof] for t in (math.tau * k / 64 for k in range(64))], True)
    # where every loose thing slid, years ago: eight dark tracks down the floor, none of them between the pool and the seat
    r_ = random.Random(11)
    for x in (-39, -31, -20, -13, 14, 22.5, 31, 38):
        w, top = r_.uniform(0.12, 0.62), r_.uniform(-8, 1.5) if abs(x) < 28 else r_.uniform(4, 27)
        quad("track", p(x - w, -N, 0.025), p(x + w, -N, 0.025), p(x + w * 0.8, top, 0.025), p(x - w * 0.8, top + 1, 0.025), mid)
    # the little that slid down to the pool, out to its two ends: nothing lies between the pool and the seat
    r_ = random.Random(4)
    for i in range(10):
        s = r_.uniform(0.4, 1.4)
        x = (1 if i % 2 else -1) * r_.uniform(24, 41)
        R = Matrix.Rotation(r_.uniform(0, 3), 3, "Z") @ Matrix.Rotation(r_.uniform(-0.3, 0.3), 3, "X")
        block("room" if i % 3 else "iron", p(x, -N + r_.uniform(9, 16), s * 0.22), s * r_.uniform(1.2, 2.4), s, s * 0.5, R)
    # the wheel, about its own middle: a hoop with a pale inner edge, teeth, and six shoes, each a small copy of a pane's
    o = Vector((0, 0, 0))
    hoop("wheel", o, WHEEL_R - 2.6, WHEEL_R, 2.6)
    hoop("wheel-pale", o, WHEEL_R - 3.4, WHEEL_R - 2.6, 1.6)
    for i in range(48):
        t = math.tau * i / 48
        block("wheel", Vector(((WHEEL_R + 0.45) * math.cos(t), 0, (WHEEL_R + 0.45) * math.sin(t))), 1.3, 2.2, 1.0, Matrix.Rotation(-t, 3, "Y"))
    for i in range(6):
        t = math.tau * (i + 0.5) / 6
        block("wheel", Vector(((WHEEL_R - 3.3) * math.cos(t), 0, (WHEEL_R - 3.3) * math.sin(t))), 2.6, 3.4, 3.4, Matrix.Rotation(-t, 3, "Y"))
    # the plumb's bob, hung from its line's end
    down = [i / 22 for i in range(23)]
    tube("bob", [p(0, 0, 1.6 - 4.5 * t) for t in down], [0.03 + 1.03 * math.sin(math.pi * t ** 0.72) ** 0.8 for t in down], 40)


def iron(mat):
    """The ring's own metal seen close: grey plate, blotched, with rust only in streaks. Dull, so that it has a light to bake."""
    mat.use_nodes = True
    g = look.G(mat.node_tree)
    P = g.n("ShaderNodeNewGeometry").outputs["Position"]
    big = g.range(g.noise(P, 0.09, 4), 0.35, 0.7)
    run = g.range(g.noise(g.n("ShaderNodeMapping", P, None, None, (1, 1, 0.06)).outputs[0], 1.4, 5), 0.55, 0.8)
    col = g.mix(big, (0.13, 0.13, 0.125), (0.25, 0.245, 0.23))
    look.principled(g, g.mix(g.math("MULTIPLY", run, 0.4), col, (0.075, 0.05, 0.035)), 0.6)


def lights(lean):
    def add(kind, name, at, energy, colour):
        d = bpy.data.lights.new(name, kind)
        d.energy, d.color = energy, colour
        o = bpy.data.objects.new(name, d)
        scene.collection.objects.link(o)
        return o, d

    o, d = add("AREA", "slit", None, 26000, (0.55, 0.68, 1.0))
    d.shape, d.size, d.size_y = "RECTANGLE", 4.2, 34
    # it shines inward, against the way the lens looks
    o.matrix_world = lean @ Matrix.Translation(p(0, N - 1.4, 21)) @ Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0))).to_4x4()
    for (x, n, h), e, c, s in (((0, 5, 2.5), 5200, (0.22, 1.0, 0.72), 14), ((-30, 10, 30), 2600, (0.55, 0.72, 0.95), 22), ((30, 12, 32), 2600, (0.55, 0.72, 0.95), 22),
                               ((22, -22, 24), 2400, (0.60, 0.74, 0.90), 22), ((-20, 16, 12), 1500, (0.35, 0.85, 0.72), 18)):
        o, d = add("POINT", "fill", None, e * 1.7, c)
        d.shadow_soft_size = s / 4
        o.matrix_world = lean @ Matrix.Translation(p(x, n, h))


build()
look.light.gpu(scene, samples)
scene.cycles.max_bounces = 6
stone = {"room": ((0.27, 0.26, 0.235), (0.6, 0.58, 0.53), (7, 4)), "floor": ((0.2, 0.19, 0.17), (0.44, 0.42, 0.38), (6, 6)), "smooth": ((0.3, 0.28, 0.24), (0.6, 0.57, 0.5), (9, 9))}
objects = {}
for name, (V, F) in groups.items():
    me = bpy.data.meshes.new(name)
    me.from_pydata(V, [], F)
    mat = bpy.data.materials.new(name)
    if name == "track":
        look.plain(mat, (0.07, 0.062, 0.05), 0.9)
    elif name in stone:
        lo, hi, plate = stone[name]
        look.weathered_stone(mat, lo, hi, plate=plate, seam=False)
    else:
        iron(mat)
    me.materials.append(mat)
    if "smooth" in name or name == "bob":
        for f in me.polygons:
            f.use_smooth = True
        me.set_sharp_from_angle(angle=math.radians(40))
    objects[name] = bpy.data.objects.new(name, me)
    scene.collection.objects.link(objects[name])

live = [n for n in objects if n.startswith("wheel") or n == "bob"]
for n, o in objects.items():
    o.select_set(n not in live)
target = objects["room"]
bpy.context.view_layer.objects.active = target
bpy.ops.object.join()
uv = target.data.uv_layers.new(name="lm")
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.0, area_weight=0.0, scale_to_bounds=False)
bpy.ops.uv.average_islands_scale()
bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method="FRACTION", margin=3.0 / size)
bpy.ops.object.mode_set(mode="OBJECT")

# leaned as it was found, high over the sea (the stone's stains know the sea's height), with the wheel in its place
lean = Matrix.Translation((0, 2000 * math.sin(LEAN), 2000 * math.cos(LEAN))) @ Matrix.Rotation(-LEAN, 4, "X")
target.matrix_world = lean
for n in live:
    objects[n].matrix_world = lean @ Matrix.Translation(p(0, WHEEL_N, WHEEL_H) if n != "bob" else p(0, 0, -500))
lights(lean)
scene.world = bpy.data.worlds.new("dark")
scene.world.color = (0, 0, 0)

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
bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT", "COLOR"}, use_clear=True)
px = np.empty(size * size * 4, dtype=np.float32)
img.pixels.foreach_get(px)
np.save(WORK / "crown.npy", px.reshape(size, size, 4))

target.name = "room"
for o in list(scene.objects):
    if o.type == "LIGHT":
        bpy.data.objects.remove(o)
        continue
    o.matrix_world = Matrix.Identity(4)
    o.select_set(True)
    for i, m in enumerate(o.data.materials):
        o.data.materials[i] = None
bpy.ops.export_scene.gltf(filepath=str(WORK / "crown.glb"), use_selection=True, export_yup=True, export_materials="NONE", export_apply=True)
print("room", len(target.data.polygons), "faces", {n: len(objects[n].data.polygons) for n in live})
