"""World I, the Glass Meridian: the ring, its two feet and the basin. Builds the modules, lays lightmap UVs, exports.

blender --background --factory-startup --python-exit-code 1 --python assets/blender/traced/ring.py

Numbers are the plan's (out of the design pages, in metres). The ring is 90 copies of one 4-degree rim segment.
For the bake every copy above the sea is real geometry whose lightmap UVs sit in its own tile of one atlas, so
each copy gets its own traced light; the engine draws the segment once, instanced, and offsets each copy into its
tile. The feet, the basin lip, the arches near the feet and the governor house are unique and bake into their own,
finer lightmap. The lens, its mullions and shoes, and the lamps are drawn live by the engine.

Writes public/traced/module.glb, public/traced/feet.glb, public/traced/ring.json and tmp/traced/set.blend.
Blender (x, y, z) is engine (x, z, -y): x east, y north, z up. The ring stands in the XZ plane, tilted 4 degrees
back (its crown 140 m north) about an east-west axle through both bearings at sea level.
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

R_OUT, R_IN, HALF = 1500.0, 1410.0, 60.0  # rim: outer diameter 3,000, 90 deep, 120 front to back
CZ = 500.0  # centre: crown +2,000, lowest point -1,000, the lower third under water
STEP = math.radians(4.0)
COUNT = 90
TILT = math.radians(-4.0)  # about x: the crown leans north
FOOT_X, FOOT_W, FOOT_D, FOOT_H = 1430.0, 320.0, 260.0, 110.0
BASIN_X, BASIN_Y = 1270.0, 350.0  # half the basin, 2,540 x 700, round-ended
LIP_W, LIP_H = 12.0, 4.0
OZ = [0.0]  # height of the ring centre for what is being built: 0 for the instanced template

# Section of the rim (r from the ring centre, y across, north +), counter-clockwise: calm faces, a stepped shoe
# ledge on the inner face, the lamp-band groove on the north face.
PROFILE = [
    (1410, -20), (1410, 20), (1422, 20), (1422, 40), (1434, 40), (1434, 60),
    (1477, 60), (1477, 58.5), (1480, 58.5), (1480, 60), (1496, 60), (1500, 56),
    (1500, -56), (1496, -60), (1434, -60), (1434, -40), (1422, -40), (1422, -20),
]
CLADDING = [(1499.6, -55.5), (1500.5, -55.5), (1500.5, 55.5), (1499.6, 55.5)]


def tilt_matrix():
    c, s = math.cos(TILT), math.sin(TILT)
    M = np.eye(4)
    M[1, 1], M[1, 2], M[2, 1], M[2, 2] = c, -s, s, c
    return M


def ring_xyz(r, y, a):
    return (r * math.cos(a), y, OZ[0] + r * math.sin(a))


def sweep_profile(g, mat, prof, a0, a1, n, grow=0.0, caps=False):
    """Sweeps a closed (r, y) profile round the ring axis from angle a0 to a1, centred on the origin."""
    cr = sum(p[0] for p in prof) / len(prof)
    prof = [(cr + (r - cr) * (1 + grow / 45.0), y * (1 + grow / 60.0)) for r, y in prof]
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


def module():
    """One rim segment: broad calm plates, a thin seam at the joint, black collector cladding outside."""
    g = "module"
    h = STEP / 2
    sweep_profile(g, "concrete", PROFILE, -h, h, 4)
    sweep_profile(g, "metal", CLADDING, -h, h, 4)
    sweep_profile(g, "metal", PROFILE, -h, -h + 0.8 / R_OUT, 1, grow=0.3, caps=True)


def arch(g, a, M0):
    """A great arch near a foot: a relief arcade bay standing 8 m proud of the rim's north face. Its legs stand on
    the inner edge and it rises 60 m outward, stopping short of the lamp band. A round boss at its crown."""
    radial = np.array((math.cos(a), 0, math.sin(a)))
    tangent = np.array((-math.sin(a), 0, math.cos(a)))
    base = np.array((0, 0, CZ)) + radial * R_IN
    centre = base + radial * 35.0
    pts = []  # (outer, inner) outline pairs along the arch, legs included
    for k in range(4):
        t = 35.0 * k / 3
        pts.append((base - tangent * 25.0 + radial * t, base - tangent * 13.0 + radial * t))
    n = 14
    for k in range(1, n):
        phi = math.pi * k / n
        pts.append((centre - tangent * 25.0 * math.cos(phi) + radial * 25.0 * math.sin(phi),
                    centre - tangent * 13.0 * math.cos(phi) + radial * 13.0 * math.sin(phi)))
    for k in range(3, -1, -1):
        t = 35.0 * k / 3
        pts.append((base + tangent * 25.0 + radial * t, base + tangent * 13.0 + radial * t))
    y0, y1 = HALF - 1.0, HALF + 8.0
    v, f = [], []
    for o, i in pts:
        for p in (o, i):
            v.append((p[0], y0, p[2]))
            v.append((p[0], y1, p[2]))
    for k in range(len(pts) - 1):
        b0, b1 = 4 * k, 4 * (k + 1)
        # per station: (outer,y0), (outer,y1), (inner,y0), (inner,y1)
        f += [(b0 + 0, b0 + 1, b1 + 1, b1 + 0), (b0 + 2, b1 + 2, b1 + 3, b0 + 3),
              (b0 + 1, b0 + 3, b1 + 3, b1 + 1), (b0 + 0, b1 + 0, b1 + 2, b0 + 2)]
    for b0 in (0, 4 * (len(pts) - 1)):
        f.append((b0 + 0, b0 + 2, b0 + 3, b0 + 1))
    mids = [(o + i) / 2 for o, i in pts]

    def outward(q):
        m = min(mids, key=lambda c: (c[0] - q[0]) ** 2 + (c[2] - q[2]) ** 2)
        d = q - m
        d[1] = q[1] - (y0 + y1) / 2
        return d

    f = kit.oriented(v, f, outward)
    emit(g, "concrete", v, f, M0)
    Mb = np.eye(4)
    Mb[:3, 0], Mb[:3, 1], Mb[:3, 2] = radial, tangent, (0, 1, 0)
    if np.linalg.det(Mb[:3, :3]) < 0:
        Mb[:3, 1] *= -1
    Mb[:3, 3] = centre + radial * 19.0
    cyl(g, "concrete", 7.0, 7.0, 12.0, 24, M0 @ Mb @ T(0, 0, y0))
    cyl(g, "metal", 3.5, 3.5, 12.6, 16, M0 @ Mb @ T(0, 0, y0))


def foot(sx):
    """A foot: a block of pale salt stone where the ring meets the sea, holding a bearing drum on its inner face, a
    bull gear and a pinion house on its outer face, ledges and oval doors on its north face. The east foot is lived
    in: lamps by the doors, the observing ledge with its twelve seats. The west foot is dark."""
    g = "feet"
    lived = sx > 0
    xc = sx * FOOT_X
    x0, x1 = xc - FOOT_W / 2, xc + FOOT_W / 2
    yn = FOOT_D / 2
    box(g, "stone", x0, -yn, -6, x1, yn, FOOT_H)
    box(g, "stone", x0 - 2, -yn - 2, FOOT_H, x1 + 2, yn + 2, FOOT_H + 3)  # the cope
    # bearing drum on the inner face, its axis the axle, half under the sea
    inner = xc - sx * FOOT_W / 2
    Md = np.eye(4)
    Md[:3, 0], Md[:3, 1], Md[:3, 2] = (0, 1, 0), (0, 0, 1), (sx * -1.0, 0, 0)
    if np.linalg.det(Md[:3, :3]) < 0:
        Md[:3, 1] *= -1
    Md[:3, 3] = (inner, 0, 0)
    cyl(g, "metal", 90.0, 90.0, 16.0, 64, Md)
    cyl(g, "stone", 60.0, 60.0, 20.0, 48, Md)
    # bull gear on the outer face, and the pinion house that turns it
    outer = xc + sx * FOOT_W / 2
    Mg = Md.copy()
    Mg[:3, 2] *= -1
    Mg[:3, 1] *= -1
    Mg[:3, 3] = (outer, 0, 10)
    cyl(g, "metal", 110.0, 110.0, 14.0, 72, Mg)
    for k in range(60):
        a = math.tau * k / 60
        Mt = Mg @ T(112.5 * math.cos(a), 112.5 * math.sin(a), 0, rz=a)
        box(g, "metal", -2.5, -2.2, 0.0, 2.5, 2.2, 14.0, Mt)
    box(g, "stone", outer, -40, FOOT_H - 4, outer + sx * 30, 0, FOOT_H + 26)
    box(g, "metal", outer + sx * 30, -21, FOOT_H + 10, outer + sx * 30.4, -19, FOOT_H + 12)
    # five ledges on the north face, ramped at the ends, with oval doors above them
    for k, z in enumerate((14.0, 34.0, 54.0, 74.0, 94.0)):
        lx0, lx1 = x0 + 14 + (k % 2) * 30, x1 - 14 - ((k + 1) % 2) * 30
        box(g, "stone", lx0, yn, z - 6, lx1, yn + 12, z)
        for j in range(8):
            dx = lx0 + 18 + j * (lx1 - lx0 - 36) / 7
            Mo = T(dx, yn + 0.05, z + 1.4, rx=math.pi / 2) @ np.diag((1.8, 1.0, 1.0, 1.0))
            cyl(g, "metal", 1.0, 1.0, 0.3, 20, Mo)
            if lived and (j * 3 + k) % 4 != 0:
                box(g, "glow", dx - 0.3, yn, z + 2.9, dx + 0.3, yn + 0.5, z + 3.5)
                kit.mark("lamp", dx, yn + 0.6, z + 3.2)
    if lived:
        # the observing ledge, 2 m above the sea, and its twelve seats facing up into the lens
        box(g, "stone", xc - 90, yn, -2, xc + 90, yn + 22, 2)
        for j in range(12):
            sx_ = xc - 80 + j * 14.5
            box(g, "stone", sx_ - 1.3, yn + 8, 2, sx_ + 1.3, yn + 14, 2.8)
            Ms = T(sx_, yn + 9, 2.6, rx=-0.9)
            box(g, "stone", -1.3, 0, 0, 1.3, 0.8, 3.4, Ms)
        kit.mark("ledge", xc, yn + 11, 2.0)
    kit.mark("foot", xc, 0.0, 0.0)


def basin_lip():
    """The cut stone edge of the basin, 12 wide and 4 above the sea: black water inside, pale shallows outside."""
    g = "feet"
    cx = BASIN_X - BASIN_Y
    box(g, "stone", -cx, BASIN_Y, -6, cx, BASIN_Y + LIP_W, LIP_H)
    box(g, "stone", -cx, -BASIN_Y - LIP_W, -6, cx, -BASIN_Y, LIP_H)
    n = 16
    for sx in (-1, 1):
        for k in range(n):
            a0 = -math.pi / 2 + math.pi * k / n
            a = a0 + math.pi / (2 * n)
            r = BASIN_Y + LIP_W / 2
            seg = 2 * (BASIN_Y + LIP_W) * math.sin(math.pi / (2 * n)) + 0.6
            M = T(sx * (cx + r * math.cos(a)), r * math.sin(a), 0, rz=sx * a if sx > 0 else math.pi - a)
            box(g, "stone", -LIP_W / 2, -seg / 2, -6, LIP_W / 2, seg / 2, LIP_H, M)


def crown():
    """The governor house straddling the crown, and its dark crown lamp on the south face."""
    g = "feet"
    M = tilt_matrix()
    top = CZ + R_OUT
    box(g, "concrete", -45, -30, top - 4, 45, 30, top + 40, M)
    box(g, "metal", -47, -32, top + 40, 47, 32, top + 42, M)
    Ml = M @ T(0, -30.2, top + 22, rx=math.pi / 2)
    cyl(g, "metal", 6.0, 6.0, 0.6, 32, Ml)


def present_modules():
    """Segments with any part above the sea; the rest hang unseen in the black basin."""
    out = []
    for i in range(COUNT):
        a = i * STEP
        top = CZ + R_OUT * max(math.sin(a - STEP / 2), math.sin(a + STEP / 2), math.sin(a) if abs(math.cos(a)) < 1 else -1)
        if top > -40:
            out.append((i, a))
    return out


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
    M0 = tilt_matrix()
    for sx in (-1, 1):
        a_water = math.asin((FOOT_H - CZ) / R_IN)
        for k in range(12):
            a = a_water + math.radians(1.4 + 2.9 * k)
            arch("feet", a if sx > 0 else math.pi - a, M0)
    foot(1)
    foot(-1)
    basin_lip()
    crown()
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
    ring.rotation_euler.x = TILT
    # the sea, for the bake only: pale shallows give a little light back to the north faces; the basin gives none
    me = bpy.data.meshes.new("sea")
    me.from_pydata([(-12000, -12000, 0), (12000, -12000, 0), (12000, 12000, 0), (-12000, 12000, 0)], [], [(0, 1, 2, 3)])
    me.materials.append(bpy.data.materials["shallows"])
    sea = bpy.data.objects.new("sea", me)
    bpy.context.scene.collection.objects.link(sea)
    cx = BASIN_X - BASIN_Y
    pts = [(cx + BASIN_Y * math.cos(t), BASIN_Y * math.sin(t), 0.05) for t in np.linspace(-math.pi / 2, math.pi / 2, 24)]
    pts += [(-cx + BASIN_Y * math.cos(t), BASIN_Y * math.sin(t), 0.05) for t in np.linspace(math.pi / 2, 3 * math.pi / 2, 24)]
    me = bpy.data.meshes.new("basin")
    me.from_pydata(pts, [], [tuple(range(len(pts)))])
    me.materials.append(bpy.data.materials["sea"])
    basin = bpy.data.objects.new("basin", me)
    bpy.context.scene.collection.objects.link(basin)
    mod.hide_render = True  # the module itself is the template; the bake sees the ring
    bpy.ops.wm.save_as_mainfile(filepath=str(WORK / "set.blend"))
    export([mod], OUT / "module.glb")
    export([feet], OUT / "feet.glb")
    info = {
        "R": R_OUT, "rIn": R_IN, "half": HALF, "cz": CZ, "step": STEP, "tilt": TILT, "grid": grid, "inset": 0.004,
        "instances": [{"i": i, "a": a, "tile": list(t)} for i, a, t in instances],
        "foot": {"x": FOOT_X, "w": FOOT_W, "d": FOOT_D, "h": FOOT_H},
        "basin": {"x": BASIN_X, "y": BASIN_Y},
        "sun": list(light.SUN),
        "markers": kit.MARKERS,
    }
    (OUT / "ring.json").write_text(json.dumps(info))
    print("modules", len(present), "grid", grid, "module faces", len(mod.data.polygons), "feet faces", len(feet.data.polygons))


main()
