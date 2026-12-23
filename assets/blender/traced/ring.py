"""World I: the ring standing in the sea. Builds one module and the foot, lays lightmap UVs, exports.

blender --background --factory-startup --python-exit-code 1 --python assets/blender/traced/ring.py

The ring is 120 copies of one 3-degree module. For the bake every copy is real geometry whose lightmap UVs sit in
its own tile of one atlas, so each copy gets its own traced light; the engine draws the module once, instanced,
and offsets each copy into its tile. The foot, where the band runs along the sea as a buttressed wall, is unique
and bakes into its own, finer lightmap.

Writes public/traced/module.glb, public/traced/feet.glb, public/traced/ring.json and tmp/traced/set.blend.
Blender (x, y, z) is engine (x, z, -y). The ring stands in the Blender XZ plane, facing -Y.
"""

import json
import math
import sys
from pathlib import Path

import bpy
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import kit  # noqa: E402
import light  # noqa: E402
from kit import T, box, cyl, emit  # noqa: E402

ROOT = HERE.parents[2]
OUT = ROOT / "public" / "traced"
WORK = ROOT / "tmp" / "traced"
OUT.mkdir(parents=True, exist_ok=True)
WORK.mkdir(parents=True, exist_ok=True)

R = 1500.0  # centreline radius
CZ = 1530.0  # centre height: the band's foot runs some 40 m into the sea
STEP = math.radians(3.0)
COUNT = 120
FOOT = range(84, 97)  # the modules either side of the lowest, where the band is a wall standing in the sea
OZ = [0.0]  # height of the ring centre for what is being built: 0 for the instanced template, CZ for the foot

# Cross-section of the band (r from the ring centre, y across the ring), counter-clockwise.
PROFILE = [
    (1440, -70), (1450, -80), (1480, -80), (1480, -76), (1520, -76), (1520, -80), (1550, -80), (1560, -70),
    (1560, -15), (1568, -15), (1568, 15), (1560, 15), (1560, 70), (1550, 80), (1520, 80), (1520, 76),
    (1480, 76), (1480, 80), (1450, 80), (1440, 70), (1440, 20), (1446, 20), (1446, -20), (1440, -20),
]


def ring_xyz(r, y, a):
    return (r * math.cos(a), y, OZ[0] + r * math.sin(a))


def sweep_profile(g, mat, prof, a0, a1, n, grow=0.0, caps=False):
    """Sweeps a closed (r, y) profile round the ring axis from angle a0 to a1, centred on the origin."""
    cr = sum(p[0] for p in prof) / len(prof)
    prof = [(cr + (r - cr) * (1 + grow / 60.0), y * (1 + grow / 80.0)) for r, y in prof]
    m = len(prof)
    v, f = [], []
    for k in range(n + 1):
        a = a0 + (a1 - a0) * k / n
        v += [ring_xyz(r, y, a) for r, y in prof]
    for k in range(n):
        for i in range(m):
            i1 = (i + 1) % m
            f.append((k * m + i, k * m + i1, (k + 1) * m + i1, (k + 1) * m + i))
    # one global orientation check against the outer face (largest r)
    V = np.array(v)
    i_out = max(range(m), key=lambda i: prof[i][0] + prof[(i + 1) % m][0])
    q = f[i_out]
    p = V[list(q)]
    nrm = np.cross(p[1] - p[0], p[2] - p[0])
    mid = p.mean(0) - np.array((0, 0, OZ[0]))
    if np.dot(nrm, mid * np.array((1, 0, 1))) < 0:
        f = [tuple(reversed(x)) for x in f]
    if caps:
        for k, sgn in ((0, -1), (n, 1)):
            a = a0 if k == 0 else a1
            c = len(v)
            v.append(ring_xyz(cr, 0.0, a))
            fan = [(c, k * m + i, k * m + (i + 1) % m) for i in range(m)]
            tangent = np.array((-math.sin(a), 0, math.cos(a))) * sgn
            P = np.array(v)
            t0 = fan[0]
            nn = np.cross(P[t0[1]] - P[t0[0]], P[t0[2]] - P[t0[0]])
            if np.dot(nn, tangent) < 0:
                fan = [tuple(reversed(x)) for x in fan]
            f += fan
    emit(g, mat, v, f)


def on_ring(a, r, y):
    """A frame on the ring: origin at (r, y, a), x along the tangent, y across the ring, z outward."""
    o = np.array(ring_xyz(r, y, a))
    tx = np.array((-math.sin(a), 0, math.cos(a)))
    tz = np.array((math.cos(a), 0, math.sin(a)))
    M = np.eye(4)
    M[:3, 0], M[:3, 1], M[:3, 2], M[:3, 3] = tx, (0, 1, 0), tz, o
    return M


def side_frame(a, r, y, sgn):
    """A frame on a side face: x along the tangent, y outward from the face (sgn = +1 back, -1 front), z radial."""
    o = np.array(ring_xyz(r, y, a))
    tx = np.array((-math.sin(a), 0, math.cos(a)))
    tz = np.array((math.cos(a), 0, math.sin(a)))
    M = np.eye(4)
    M[:3, 0], M[:3, 1], M[:3, 2], M[:3, 3] = tx * sgn, (0, sgn, 0), tz, o
    return M


def frame(a, y, cols):
    """A frame at the ring axis offset y across, with columns picked from radial, out (across, signed) and tangent,
    flipped on the tangent if need be so the frame stays right-handed and faces keep their winding."""
    radial = np.array((math.cos(a), 0, math.sin(a)))
    tangent = np.array((-math.sin(a), 0, math.cos(a)))
    out = np.array((0, 1.0 if y >= 0 else -1.0, 0))
    pick = {"radial": radial, "out": out, "tangent": tangent}
    M = np.eye(4)
    for k, name in enumerate(cols):
        M[:3, k] = pick[name]
    if np.linalg.det(M[:3, :3]) < 0:
        k = cols.index("tangent")
        M[:3, k] *= -1
    M[:3, 3] = (0, y, OZ[0])
    return M


def buttress(g, a, sgn, D):
    """A buttress on a side face: thick where the band meets the sea, sweeping in to the inner edge, a drum at the
    knee. In (out, radius) it is a quarter ellipse; it is extruded along the tangent. Only the foot has them: they
    grow out of the face as the band comes down into the sea, so there is no edge where they start."""
    r_out, r_in = 1568.0, 1446.0
    poly = [(0.0, r_out)] + [(D * math.cos(t), r_out - (r_out - r_in) * math.sin(t)) for t in np.linspace(0, math.pi / 2, 9)]
    M = frame(a, sgn * 80.0, ("out", "tangent", "radial"))
    kit.prism_xz(g, "concrete", poly, -5.0, 5.0, M)
    # the drum: its round face looks along the wall
    st = (r_out - 1494.0) / (r_out - r_in)
    xo = D * math.sqrt(1 - st * st) - 6.0
    Md = frame(a, sgn * 80.0, ("radial", "out", "tangent"))
    Md[:3, 3] += Md[:3, 0] * 1494.0 + Md[:3, 1] * xo
    k = min(1.0, D / 42.0)
    cyl(g, "concrete", 10.0 * k, 10.0 * k, 16.0, 20, Md @ T(0, 0, -8.0))
    cyl(g, "metal", 5.5 * k, 5.5 * k, 18.0, 16, Md @ T(0, 0, -9.0))


def module(g="module", ac=0.0, D=0.0):
    h = STEP / 2
    sweep_profile(g, "concrete", PROFILE, ac - h, ac + h, 4)
    # the joint: a proud rib with a buttress each side, and the knot of hatches gathered round it (calm between)
    rib = 6.0 / R
    sweep_profile(g, "concrete", PROFILE, ac - h, ac - h + rib, 1, grow=3.0, caps=True)
    for sgn in (-1, 1):
        if D > 1.0:
            buttress(g, ac - h + rib * 0.5, sgn, D)
        # hatches: the people's 4 m door, seen from far as specks along the groove
        for da in (0.35, 0.62):
            Mh = side_frame(ac - h + STEP * da, 1500, sgn * 76, sgn)
            box(g, "concrete", -2.2, 0, -2.8, 2.2, 0.6, 2.8, Mh)
            box(g, "metal", -1.5, 0.6, -2.0, 1.5, 0.75, 2.0, Mh)
        # a pipe run along the groove floor
        for rr in (1488.0, 1512.0):
            for k in range(4):
                a0 = ac - h + STEP * k / 4
                a1 = ac - h + STEP * (k + 1) / 4
                p0 = np.array(ring_xyz(rr, sgn * 74.5, a0))
                p1 = np.array(ring_xyz(rr, sgn * 74.5, a1))
                d = p1 - p0
                cyl(g, "metal", 1.2, 1.2, float(np.linalg.norm(d)), 8, pipe_frame(p0, d), top=False, bottom=False)
    # rim crown: plinths on the spine where the lamps stand
    for k in range(6):
        Mk = on_ring(ac - h + STEP * (k + 0.5) / 6, 1568, 0)
        box(g, "metal", -1.2, -1.2, 0, 1.2, 1.2, 2.5, Mk)


def pipe_frame(p0, d):
    """Frame whose local +z runs along d from p0."""
    z = d / np.linalg.norm(d)
    x = np.cross((0, 1, 0), z)
    if np.linalg.norm(x) < 1e-6:
        x = np.array((1, 0, 0))
    x = x / np.linalg.norm(x)
    y = np.cross(z, x)
    M = np.eye(4)
    M[:3, 0], M[:3, 1], M[:3, 2], M[:3, 3] = x, y, z, p0
    return M


def on_face(x, z):
    """True where the band's side face covers the point (x, z)."""
    r = math.hypot(x, z - CZ)
    return 1452.0 < r < 1548.0


def foot():
    """The foot: the lowest modules of the band, standing in the sea as a buttressed wall. Hatches 4 m tall open at
    the waterline between the buttresses on the near face: the measure, and the doors of the people who stayed."""
    g = "feet"
    OZ[0] = CZ
    for i in FOOT:
        # the buttresses grow as the band comes down into the sea
        module(g, i * STEP, 42.0 * max(0.0, 1.0 - abs(i - 90) / 6.5))
    OZ[0] = 0.0
    y = -80.0
    for n, i in enumerate(FOOT):
        a = i * STEP
        xc = R * math.cos(a)
        for k, dx in enumerate((-16.0, -2.0, 12.0)):
            x = xc + dx
            if not on_face(x, 1.0) or not on_face(x, 7.5):
                continue
            lit = (n * 3 + k) % 4 == 1
            box(g, "concrete", x - 2.4, y - 0.6, 0.8, x + 2.4, y, 6.6)
            box(g, "glow" if lit else "metal", x - 1.5, y - 0.75, 1.2, x + 1.5, y - 0.6, 5.2)
            box(g, "concrete", x - 4.0, y - 6.0, -0.5, x + 4.0, y, 0.9)
            for px in (x - 3.8, x + 3.8):
                box(g, "metal", px - 0.06, y - 5.9, 0.9, px + 0.06, y - 5.8, 2.0)
            box(g, "metal", x - 3.8, y - 5.92, 1.95, x + 3.8, y - 5.78, 2.05)
            if lit:
                box(g, "glow", x - 0.3, y - 1.1, 7.0, x + 0.3, y, 7.4)
                kit.mark("lamp", x, y - 1.2, 7.2)
        # a few windows up the wall: the thin inhabitation
        for k in range(3):
            x = xc - 20 + (n * 17 + k * 23) % 40
            z = 18.0 + (n * 29 + k * 41) % 60
            if on_face(x, z) and on_face(x, z + 3):
                lit = (n + k) % 3 != 0
                box(g, "glow" if lit else "metal", x - 0.7, y - 0.3, z, x + 0.7, y, z + 2.6)
    kit.mark("foot", 0.0, 0.0, 0.0)


def present_modules():
    return [(i, i * STEP) for i in range(COUNT) if i not in FOOT]


def lightmap_uvs(ob, margin=0.003):
    bpy.ops.object.select_all(action="DESELECT")
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(40), island_margin=0.0, area_weight=0.0, correct_aspect=True,
                             scale_to_bounds=False)
    bpy.ops.uv.pack_islands(rotate=True, margin=margin, shape_method="CONCAVE", margin_method="FRACTION")
    bpy.ops.object.mode_set(mode="OBJECT")


def tiled_ring(mod, instances, grid, inset):
    """Real geometry for every module copy, each with its lightmap UVs moved into its own tile."""
    me = mod.data
    nv = len(me.vertices)
    co = np.empty(nv * 3, dtype=np.float64)
    me.vertices.foreach_get("co", co)
    co = co.reshape(-1, 3)
    loops = np.empty(len(me.loops), dtype=np.int32)
    me.loops.foreach_get("vertex_index", loops)
    starts = np.empty(len(me.polygons), dtype=np.int32)
    me.polygons.foreach_get("loop_start", starts)
    totals = np.empty(len(me.polygons), dtype=np.int32)
    me.polygons.foreach_get("loop_total", totals)
    mats = np.empty(len(me.polygons), dtype=np.int32)
    me.polygons.foreach_get("material_index", mats)
    uv = np.empty(len(me.loops) * 2, dtype=np.float64)
    me.uv_layers.active.data.foreach_get("uv", uv)
    uv = uv.reshape(-1, 2)
    V, L, S, Tt, Mi, UV = [], [], [], [], [], []
    for n, (i, a, tile) in enumerate(instances):
        c, s = math.cos(a), math.sin(a)
        rot = np.array([[c, 0, -s], [0, 1, 0], [s, 0, c]])
        V.append(co @ rot.T + np.array((0, 0, CZ)))
        L.append(loops + n * nv)
        S.append(starts + n * len(me.loops))
        Tt.append(totals)
        Mi.append(mats)
        UV.append((uv * (1 - 2 * inset) + inset + np.array(tile)) / grid)
    V = np.concatenate(V)
    out = bpy.data.meshes.new("ring")
    out.vertices.add(len(V))
    out.vertices.foreach_set("co", V.ravel().astype(np.float32))
    Lc = np.concatenate(L)
    out.loops.add(len(Lc))
    out.loops.foreach_set("vertex_index", Lc)
    Sc = np.concatenate(S)
    out.polygons.add(len(Sc))
    out.polygons.foreach_set("loop_start", Sc)
    out.polygons.foreach_set("loop_total", np.concatenate(Tt))
    out.polygons.foreach_set("material_index", np.concatenate(Mi))
    for m in me.materials:
        out.materials.append(m)
    layer = out.uv_layers.new(name="lm")
    layer.data.foreach_set("uv", np.concatenate(UV).ravel().astype(np.float32))
    out.update()
    out.validate()
    ob = bpy.data.objects.new("ring", out)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def export(objs, path):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(path), export_format="GLB", use_selection=True, export_attributes=False,
                              export_normals=True, export_materials="EXPORT", export_yup=True)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    kit.make_materials()
    module()
    foot()
    objs = kit.build_objects()
    mod, feet = objs["module"], objs["feet"]
    for o in (mod, feet):
        o.data.attributes.remove(o.data.attributes["_tint"])
        o.data.attributes.remove(o.data.attributes["_anim"])
    lightmap_uvs(mod, margin=0.01)
    lightmap_uvs(feet, margin=0.002)
    present = present_modules()
    grid = math.ceil(math.sqrt(len(present)))
    instances = [(i, a, (n % grid, n // grid)) for n, (i, a) in enumerate(present)]
    ring = tiled_ring(mod, instances, grid, inset=0.004)
    # the sea, for the bake only: dark, so the ring's underside gets the little light water gives back
    me = bpy.data.meshes.new("sea")
    me.from_pydata([(-9000, -9000, 0), (9000, -9000, 0), (9000, 9000, 0), (-9000, 9000, 0)], [], [(0, 1, 2, 3)])
    me.materials.append(bpy.data.materials["sea"])
    sea = bpy.data.objects.new("sea", me)
    bpy.context.scene.collection.objects.link(sea)
    mod.hide_render = True  # the module itself is the template; the bake sees the ring
    bpy.ops.wm.save_as_mainfile(filepath=str(WORK / "set.blend"))
    export([mod], OUT / "module.glb")
    export([feet], OUT / "feet.glb")
    info = {
        "R": R, "cz": CZ, "step": STEP, "grid": grid, "inset": 0.004,
        "instances": [{"i": i, "a": a, "tile": list(t)} for i, a, t in instances],
        "lampsPerModule": 6, "lampR": 1570.5,
        # one lamp for every year left: most dark, one short arc lit
        "litArc": [math.radians(118.0), math.radians(127.5)],
        "sun": list(light.SUN),
        "markers": kit.MARKERS,
    }
    (OUT / "ring.json").write_text(json.dumps(info))
    print("modules", len(present), "grid", grid, "module faces", len(mod.data.polygons), "feet faces", len(feet.data.polygons))


main()
