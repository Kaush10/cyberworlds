"""Kit of parts for the traced megastructure.

Every part is emitted straight into a bake group as raw vertices and faces, so a whole quarter of
houses becomes a handful of meshes. Blender (x, y, z) is engine (x, z, -y); z = 0 is the waterline.

Per vertex the set carries two attributes besides position:
  _tint  colour multiplied into the material's base colour (hue shifts between parts)
  _anim  x = sway weight in the shared gust, y = bob phase for moored craft (0 = fixed), z = spare
"""

import math
import random

import bmesh
import bpy
import numpy as np
from mathutils import noise, Vector

TAU = math.tau

# name: (base colour, roughness, emission strength). Colours are linear. Plain matter first: no textures.
MATS = {
    "concrete": ((0.50, 0.48, 0.44), 0.9, 0),  # bone-white ceramic plate of the rim
    "stone": ((0.46, 0.45, 0.41), 0.9, 0),  # pale salt stone of the feet and the basin lip
    "metal": ((0.05, 0.05, 0.055), 0.6, 0),  # blackened frames, shoes, joints
    "glass": ((0.03, 0.04, 0.05), 0.1, 0),
    "glow": ((1.0, 0.62, 0.25), 0.5, 5),  # amber: small lamps, a soft wide pool rather than a hot spot
    "sea": ((0.012, 0.018, 0.02), 0.2, 0),  # the basin, 1,100 m deep
    "shallows": ((0.10, 0.12, 0.10), 0.3, 0),  # 2 to 6 m of clear water over pale stone
    "old": ((0.20, 0.19, 0.17), 0.9, 0),  # the saddles' stone: older than the rim, black with weed and wet
    "hollow": ((0.07, 0.07, 0.065), 0.9, 0),  # the soot-dark back walls between the harbour's ribs
}
MAT_NAMES = list(MATS)
MAT_INDEX = {n: i for i, n in enumerate(MAT_NAMES)}


class Acc:
    def __init__(self):
        self.v, self.f, self.m, self.tint, self.anim, self.n = [], [], [], [], [], 0


GROUPS: dict[str, Acc] = {}
MARKERS: dict[str, list] = {}


def mark(kind, *values):
    MARKERS.setdefault(kind, []).append([round(float(x), 3) for x in values])


def T(x=0.0, y=0.0, z=0.0, rz=0.0, rx=0.0, ry=0.0, s=1.0):
    cz, sz, cx, sx, cy, sy = math.cos(rz), math.sin(rz), math.cos(rx), math.sin(rx), math.cos(ry), math.sin(ry)
    Rz = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    Rx = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
    Ry = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    M = np.eye(4)
    M[:3, :3] = Rz @ Ry @ Rx * s
    M[:3, 3] = (x, y, z)
    return M


def emit(group, mat, verts, faces, M=None, tint=(1, 1, 1), anim=(0, 0, 0)):
    verts = np.asarray(verts, dtype=np.float64).reshape(-1, 3)
    if M is not None:
        verts = verts @ M[:3, :3].T + M[:3, 3]
    a = GROUPS.setdefault(group, Acc())
    off = a.n
    a.v.append(verts)
    a.n += len(verts)
    mi = MAT_INDEX[mat]
    a.f.extend(tuple(int(i) + off for i in f) for f in faces)
    a.m.extend([mi] * len(faces))
    tint = np.asarray(tint, dtype=np.float64)
    a.tint.append(np.tile(tint, (len(verts), 1)))
    anim = np.asarray(anim, dtype=np.float64)
    if anim.ndim == 1:
        anim = np.tile(anim, (len(verts), 1))
    a.anim.append(anim)


# ---------------------------------------------------------------- primitives


def box_vf(x0, y0, z0, x1, y1, z1):
    v = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]
    f = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    return v, f


def box(g, mat, x0, y0, z0, x1, y1, z1, M=None, **kw):
    v, f = box_vf(min(x0, x1), min(y0, y1), min(z0, z1), max(x0, x1), max(y0, y1), max(z0, z1))
    emit(g, mat, v, f, M, **kw)


def cyl_vf(r0, r1, h, n, top=True, bottom=True, z0=0.0):
    v, f = [], []
    for k in range(n):
        a = TAU * k / n
        v.append((r0 * math.cos(a), r0 * math.sin(a), z0))
    for k in range(n):
        a = TAU * k / n
        v.append((r1 * math.cos(a), r1 * math.sin(a), z0 + h))
    for k in range(n):
        k1 = (k + 1) % n
        f.append((k, k1, n + k1, n + k))
    if top and r1 > 1e-6:
        v.append((0, 0, z0 + h))
        c = len(v) - 1
        f += [(c, n + k, n + (k + 1) % n) for k in range(n)]
    if bottom and r0 > 1e-6:
        v.append((0, 0, z0))
        c = len(v) - 1
        f += [(c, (k + 1) % n, k) for k in range(n)]
    return v, f


def cyl(g, mat, r0, r1, h, n, M, top=True, bottom=True, **kw):
    v, f = cyl_vf(r0, r1, h, n, top, bottom)
    emit(g, mat, v, f, M, **kw)


def dome_vf(r, n, m, hs=1.0, onion=0.0):
    v, f = [], []
    for j in range(m):
        t = (math.pi / 2) * j / m
        rr = r * math.cos(t) * (1 + onion * math.sin(2 * t))
        z = r * hs * math.sin(t)
        for k in range(n):
            a = TAU * k / n
            v.append((rr * math.cos(a), rr * math.sin(a), z))
    v.append((0, 0, r * hs))
    top = len(v) - 1
    for j in range(m - 1):
        for k in range(n):
            k1 = (k + 1) % n
            f.append((j * n + k, j * n + k1, (j + 1) * n + k1, (j + 1) * n + k))
    f += [((m - 1) * n + k, (m - 1) * n + (k + 1) % n, top) for k in range(n)]
    return v, f


_ICO = {}


def ico_vf(sub):
    if sub not in _ICO:
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1.0)
        v = [tuple(x.co) for x in bm.verts]
        f = [tuple(x.index for x in face.verts) for face in bm.faces]
        bm.free()
        _ICO[sub] = (np.array(v), f)
    return _ICO[sub]


def blob(g, mat, cx, cy, cz, rx, ry, rz, sub=3, rough=0.35, seed=0.0, tint=(1, 1, 1), sway=0.0, flat_bottom=0.35):
    v, f = ico_vf(sub)
    out = []
    for p in v:
        q = Vector(p)
        n1 = noise.noise(q * 1.7 + Vector((seed, seed * 1.3, seed * 0.7)))
        n2 = noise.noise(q * 4.1 + Vector((seed * 2.1, 0, seed)))
        d = 1 + rough * (0.75 * n1 + 0.35 * n2)
        z = p[2]
        if z < -flat_bottom:
            z = -flat_bottom + (z + flat_bottom) * 0.35
        out.append((cx + p[0] * rx * d, cy + p[1] * ry * d, cz + z * rz * d))
    out = np.array(out)
    w = np.clip((out[:, 2] - cz + rz) / (2 * rz), 0, 1) * sway
    anim = np.stack([w, np.zeros_like(w), np.zeros_like(w)], 1)
    emit(g, mat, out, f, None, tint=tint, anim=anim)


def oriented(verts, faces, ref):
    """Flips faces whose normal disagrees with ref(centre) -> desired outward direction."""
    V = np.asarray(verts, dtype=np.float64)
    out = []
    for f in faces:
        p = V[list(f)]
        n = np.cross(p[1] - p[0], p[2] - p[0])
        if len(f) == 4:
            n = n + np.cross(p[2] - p[0], p[3] - p[0])
        c = p.mean(0)
        out.append(tuple(f) if np.dot(n, ref(c)) >= 0 else tuple(reversed(f)))
    return out


def sweep_ring(g, mat, R, wr, t, a0, a1, n, M, tint=(1, 1, 1), anim=(0, 0, 0)):
    """Rectangular-section ring sector in the local XZ plane, centred on the origin."""
    v, f = [], []
    prof = [(-wr / 2, -t / 2), (wr / 2, -t / 2), (wr / 2, t / 2), (-wr / 2, t / 2)]
    for k in range(n + 1):
        a = a0 + (a1 - a0) * k / n
        u = np.array((math.cos(a), 0, math.sin(a)))
        for dr, dy in prof:
            p = u * (R + dr) + np.array((0, dy, 0))
            v.append(p)
    for k in range(n):
        for i in range(4):
            i1 = (i + 1) % 4
            f.append((k * 4 + i, k * 4 + i1, (k + 1) * 4 + i1, (k + 1) * 4 + i))
    closed = abs(a1 - a0) >= TAU - 1e-6
    if not closed:
        f.append((0, 1, 2, 3))
        e = n * 4
        f.append((e, e + 1, e + 2, e + 3))

    def ref(c):
        r = math.hypot(c[0], c[2])
        if r < 1e-6:
            return np.array((0, 1, 0))
        core = np.array((c[0] / r * R, 0, c[2] / r * R))
        d = c - core
        if np.linalg.norm(d) < 1e-3:
            ang = math.atan2(c[2], c[0])
            return -np.array((-math.sin(ang), 0, math.cos(ang))) if abs(ang - a0) < abs(ang - a1) else np.array((-math.sin(ang), 0, math.cos(ang)))
        return d

    f = oriented(v, f, ref)
    if not closed:
        # end caps: point along the sweep direction away from the body
        V = np.array(v)
        caps = f[-2:]
        f = f[:-2]
        for cap, a, sgn in ((caps[0], a0, -1), (caps[1], a1, 1)):
            tangent = np.array((-math.sin(a), 0, math.cos(a))) * sgn
            p = V[list(cap)]
            nn = np.cross(p[1] - p[0], p[2] - p[0])
            f.append(tuple(cap) if np.dot(nn, tangent) >= 0 else tuple(reversed(cap)))
    emit(g, mat, v, f, M, tint=tint, anim=anim)


def prism_xz(g, mat, poly, y0, y1, M, tint=(1, 1, 1)):
    """Extrudes a convex polygon given in local XZ along Y."""
    n = len(poly)
    v = [(x, y0, z) for x, z in poly] + [(x, y1, z) for x, z in poly]
    f = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))]
    f += [(k, (k + 1) % n, n + (k + 1) % n, n + k) for k in range(n)]
    c = np.mean(np.array(v), 0)
    f = oriented(v, f, lambda q: q - c)
    emit(g, mat, v, f, M, tint=tint)


def arch_wall(g, mat, span, rise, spring, top, y0, y1, M, n=14, tint=(1, 1, 1), pier=0.0):
    """A wall slab from local x = -span/2 - pier to span/2 + pier, z 0..top, with a round arch cut from below."""
    hw = span / 2
    pts = []
    for k in range(n + 1):
        th = math.pi * k / n
        pts.append((hw * math.cos(th), spring + rise * math.sin(th)))
    v, f = [], []
    for y, sgn in ((y0, -1), (y1, 1)):
        base = len(v)
        for x, z in pts:
            v.append((x, y, z))
            v.append((x, y, top))
        for k in range(n):
            a, b = base + 2 * k, base + 2 * (k + 1)
            f.append((a, b, b + 1, a + 1))
    # intrados
    base = len(v)
    for x, z in pts:
        v.append((x, y0, z))
        v.append((x, y1, z))
    for k in range(n):
        a, b = base + 2 * k, base + 2 * (k + 1)
        f.append((a, b, b + 1, a + 1))
    # top
    base = len(v)
    v += [(-hw - pier, y0, top), (hw + pier, y0, top), (hw + pier, y1, top), (-hw - pier, y1, top)]
    f.append((base, base + 1, base + 2, base + 3))

    def ref(c):
        if abs(c[1] - y0) < 1e-4:
            return np.array((0, -1, 0))
        if abs(c[1] - y1) < 1e-4:
            return np.array((0, 1, 0))
        if abs(c[2] - top) < 1e-4:
            return np.array((0, 0, 1))
        return np.array((-c[0], 0, spring - c[2]))

    f = oriented(v, f, ref)
    emit(g, mat, v, f, M, tint=tint)
    if pier > 0:
        box(g, mat, -hw - pier, y0, 0, -hw, y1, top, M, tint=tint)
        box(g, mat, hw, y0, 0, hw + pier, y1, top, M, tint=tint)
        box(g, mat, -hw - pier, y0, 0, -hw, y1, spring, M, tint=tint)


def quad_grid(g, mat, corner, ex, ey, nx, ny, M=None, tint=(1, 1, 1), anim_fn=None, sag_fn=None):
    """A subdivided quad from corner along ex, ey. anim_fn(u, v) -> (sway, bob, spare)."""
    corner, ex, ey = (np.asarray(a, dtype=np.float64) for a in (corner, ex, ey))
    v, an = [], []
    for j in range(ny + 1):
        for i in range(nx + 1):
            u, w = i / nx, j / ny
            p = corner + ex * u + ey * w
            if sag_fn:
                p = p + sag_fn(u, w)
            v.append(p)
            an.append(anim_fn(u, w) if anim_fn else (0, 0, 0))
    f = []
    for j in range(ny):
        for i in range(nx):
            a = j * (nx + 1) + i
            f.append((a, a + 1, a + nx + 2, a + nx + 1))
    emit(g, mat, v, f, M, tint=tint, anim=np.array(an, dtype=np.float64))


def double_sided(g, mat, corner, ex, ey, nx, ny, M=None, tint=(1, 1, 1), anim_fn=None, sag_fn=None, gap=0.02):
    n = np.cross(np.asarray(ex, float), np.asarray(ey, float))
    n = n / (np.linalg.norm(n) + 1e-9) * gap
    quad_grid(g, mat, np.asarray(corner, float) + n, ex, ey, nx, ny, M, tint, anim_fn, sag_fn)
    quad_grid(g, mat, np.asarray(corner, float) - n + np.asarray(ey, float), ex, -np.asarray(ey, float), nx, ny, M, tint,
              (lambda u, w: anim_fn(u, 1 - w)) if anim_fn else None, (lambda u, w: sag_fn(u, 1 - w)) if sag_fn else None)


def rng_tint(rng, base, spread):
    return tuple(max(0.0, b * (1 + rng.uniform(-spread, spread))) for b in base)


# ---------------------------------------------------------------- materials and objects


def make_materials():
    for name, (base, rough, emit_strength) in MATS.items():
        mat = bpy.data.materials.new(name)
        mat.use_nodes = True
        nt = mat.node_tree
        bsdf = nt.nodes["Principled BSDF"]
        bsdf.inputs["Base Color"].default_value = (*base, 1)
        bsdf.inputs["Roughness"].default_value = rough
        bsdf.inputs["Metallic"].default_value = 0.0
        if emit_strength:
            bsdf.inputs["Emission Color"].default_value = (*base, 1)
            bsdf.inputs["Emission Strength"].default_value = emit_strength


def build_objects():
    objs = {}
    for gname, a in GROUPS.items():
        V = np.concatenate(a.v).astype(np.float32)
        me = bpy.data.meshes.new(gname)
        me.from_pydata(V.tolist(), [], a.f)
        for n in MAT_NAMES:
            me.materials.append(bpy.data.materials[n])
        me.polygons.foreach_set("material_index", np.array(a.m, dtype=np.int32))
        tint = np.concatenate(a.tint).astype(np.float32)
        anim = np.concatenate(a.anim).astype(np.float32)
        at = me.attributes.new("_tint", "FLOAT_VECTOR", "POINT")
        at.data.foreach_set("vector", tint.ravel())
        an = me.attributes.new("_anim", "FLOAT_VECTOR", "POINT")
        an.data.foreach_set("vector", anim.ravel())
        me.update()
        ob = bpy.data.objects.new(gname, me)
        bpy.context.scene.collection.objects.link(ob)
        objs[gname] = ob
        print(f"group {gname}: {len(V)} verts, {len(a.f)} faces")
    return objs
