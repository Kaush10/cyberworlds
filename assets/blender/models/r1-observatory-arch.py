"""Realm 1, The Glass Meridian: the observatory arch, title image and journey start.

A ribbed, coffered arch ring spans X between two piers. Each pier is a flared, pilastered pylon with
round stair turrets at its outer corners and a robed keeper standing in a niche on either face,
looking up at the sky. The west pier carries a domed observatory with a telescope, a meridian gauge
and mural quadrants; the east one a stepped, buttressed terrace tower whose top storey time has
broken open. A bronze orrery hangs under the crown; a round landing terrace sits on the crown at
z = 214. Traffic runs along Y.
"""

import math
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import cwlib as cw  # noqa: E402
import masonry as ms  # noqa: E402
from masonry import Mass, block, gallery, opening, window  # noqa: E402

from mathutils import Euler, Matrix, Vector  # noqa: E402

TAU = math.tau
cw.reset(seed=41)

HALF_SPAN = 85.0  # clear opening 170 m between the pier faces
SPRING = 60.0  # springing line
RISE = 118.0  # crown underside at z = 178
SOFFIT = 2.6  # coffer recess behind the rib faces
TERRACE_Z = 214.0
TOWER_IN = 113.0  # inner face of both towers
FOOT_TOP = 6.0
ORRERY_Z = 128.0
TOWER_TOP = 196.0

grids = []  # stone skinned at its own density: no further subdivision
static = []  # everything else
masses = []  # (mass, side) for the colliders: side -1 where the built mass was mirrored west
spans = []  # (side, x from, x to, soffit, y from, y to, deck) of each flying bridge
statues = []  # (x, y, facing) of each keeper at the east pier foot, mirrored west
fallen = []  # (size, at, rot) of each fallen block


def keep(*objs):
    static.extend(o for o in objs if o)


def grid(*objs):
    grids.extend(o for o in objs if o)


def mirrored(parts):
    """Mirror parts built on the east side to the west, deleting the originals."""
    out = [cw.mirror_x(p) for p in parts]
    cw.delete(*parts)
    return out


# ---------------------------------------------------------------- arch frame


def thick(th):
    return 22.0 + 10.0 * math.cos(th) ** 2


def arc_point(th):
    return Vector((HALF_SPAN * math.cos(th), 0.0, SPRING + RISE * math.sin(th)))


def arc_normal(th):
    return Vector((RISE * math.cos(th), 0.0, HALF_SPAN * math.sin(th))).normalized()


def arc_tangent(th):
    """Unit tangent toward decreasing theta, so (tangent, Y, normal) is right-handed."""
    return Vector((HALF_SPAN * math.sin(th), 0.0, -RISE * math.cos(th))).normalized()


def at(th, n=0.0, y=0.0, s=0.0):
    return arc_point(th) + arc_normal(th) * n + arc_tangent(th) * s + Vector((0.0, y, 0.0))


def extrados(th):
    return at(th, thick(th))


def to_arch(obj, th):
    p, t, n = arc_point(th), arc_tangent(th), arc_normal(th)
    obj.data.transform(Matrix(((t.x, 0, n.x, p.x), (t.y, 1, n.y, p.y), (t.z, 0, n.z, p.z), (0, 0, 0, 1))))
    return obj


_TABLE = [(0.0, 0.0)]
for _i in range(1, 6001):
    _th = math.pi * _i / 6000
    _TABLE.append((_th, _TABLE[-1][1] + (arc_point(_th) - arc_point(math.pi * (_i - 1) / 6000)).length))
ARC = _TABLE[-1][1]


def th_of(s):
    lo, hi = 0, len(_TABLE) - 1
    while hi - lo > 1:
        mid = (lo + hi) // 2
        lo, hi = (mid, hi) if _TABLE[mid][1] < s else (lo, mid)
    (t0, s0), (t1, s1) = _TABLE[lo], _TABLE[hi]
    return t0 + (t1 - t0) * (s - s0) / max(s1 - s0, 1e-9)


def s_of(th):
    return next(s for t, s in _TABLE if t >= th - 1e-9)


S_A, COFFERS = s_of(0.03), 36
STEP = (ARC - 2 * S_A) / COFFERS


def arch_loft(section, thetas, mat, name):
    rings = [[tuple(at(th, n, y)) for n, y in section(th)] for th in thetas]
    return cw.loft(rings, mat, name=name)


def even(th0, th1, count):
    return [th0 + (th1 - th0) * i / count for i in range(count + 1)]


def lbox(s0, s1, y0, y1, n0, n1, mat, th, name="lbox"):
    obj = cw.box((s1 - s0, y1 - y0, n1 - n0), mat, at=((s0 + s1) / 2, (y0 + y1) / 2, (n0 + n1) / 2), name=name)
    return to_arch(obj, th)


def lwedge(a, b, y0, y1, n0, n1, mat, th, name="wedge"):
    """Radial strap in the arch frame, half-width `a` at n0 widening to `b` at n1."""
    verts = [(-a, y0, n0), (a, y0, n0), (a, y1, n0), (-a, y1, n0), (-b, y0, n1), (b, y0, n1), (b, y1, n1), (-b, y1, n1)]
    faces = [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    return to_arch(cw.mesh(verts, faces, mat, name), th)


# ---------------------------------------------------------------- generic helpers


def slab_stack(rings, mat, chamfer=0.7, name="stack"):
    """Loft chamfered rectangles [(x0, x1, y0, y1, z)], bottom to top, capped."""
    loops = []
    for x0, x1, y0, y1, z in rings:
        c = min(chamfer, (x1 - x0) / 4, (y1 - y0) / 4)
        loops.append([(x0 + c, y0, z), (x1 - c, y0, z), (x1, y0 + c, z), (x1, y1 - c, z),
                      (x1 - c, y1, z), (x0 + c, y1, z), (x0, y1 - c, z), (x0, y0 + c, z)])
    return cw.loft(loops, mat, name=name)


def grid_plane(x0, x1, y0, y1, z, cell, mat):
    xs, ys = ms.steps(x0, x1, cell), ms.steps(y0, y1, cell)
    verts = [(x, y, z) for y in ys for x in xs]
    n = len(xs)
    faces = [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(len(ys) - 1) for i in range(n - 1)]
    return cw.mesh(verts, faces, mat, "deck", recalc=False)


def sphere(radius, mat, at=(0, 0, 0), segments=20, rings=10, name="sphere"):
    prof = [(radius * math.sin(math.pi * i / rings), -radius * math.cos(math.pi * i / rings)) for i in range(rings + 1)]
    return cw.place(cw.lathe(prof, mat, segments=segments, name=name), at=at)


def rod(a, b, radius, mat, sides=8, name="rod"):
    a, b = Vector(a), Vector(b)
    length = (b - a).length
    obj = cw.lathe([(0, 0), (radius, 0), (radius, length), (0, length)], mat, segments=sides, name=name)
    rot = Vector((0, 0, 1)).rotation_difference((b - a).normalized()).to_matrix().to_4x4()
    obj.data.transform(Matrix.Translation(a) @ rot)
    return obj


def ashlar(size, at, rot, mat="alabaster"):
    """A fallen dressed block, its arrises softened by weather."""
    fallen.append((size, at, rot))
    return cw.place(cw.box(size, mat, bevel_width=min(size) * 0.12, segments=1), at=at, rot=rot)


def lantern(top, drop, scale=1.0):
    """A bronze lantern hanging `drop` metres on a chain from a point."""
    top = Vector(top)
    body = top - Vector((0, 0, drop))
    k = scale
    parts = [rod(top, body + Vector((0, 0, 0.9 * k)), 0.09 * k, "bronze", sides=4)]
    parts.append(cw.place(cw.lathe([(0, 0.9), (0.2, 0.9), (0.75, 0.45), (0.8, 0.32), (0, 0.32)], "bronze", segments=6, name="hood"), at=body, scale=k))
    parts.append(cw.place(cw.lathe([(0, -0.85), (0.5, -0.85), (0.5, 0.32), (0, 0.32)], "glow", segments=6, name="flame"), at=body, scale=k))
    parts.append(cw.place(cw.lathe([(0, -1.5), (0.12, -1.35), (0.68, -0.95), (0.62, -0.85), (0, -0.85)], "bronze", segments=6, name="base"), at=body, scale=k))
    for i in range(3):
        a = TAU * (i + 0.5) / 3
        bar = cw.box((0.12, 0.12, 1.25), "bronze", at=(0.58 * math.cos(a), 0.58 * math.sin(a), -0.27))
        parts.append(cw.place(bar, at=body, scale=k))
    return parts


def bracket(wall, out, mat="bronze"):
    """A scrolled bronze arm leaving a wall point horizontally toward `out`."""
    wall, out = Vector(wall), Vector(out)
    d = (out - wall)
    pts = [wall + d * t + Vector((0, 0, 0.9 * math.sin(math.pi * t) - 1.4 * (1 - t) ** 2)) for t in (0.0, 0.2, 0.45, 0.7, 0.9, 1.0)]
    side = d.normalized().cross(Vector((0, 0, 1)))
    return cw.sweep([(-0.12, -0.14), (0.12, -0.14), (0.12, 0.14), (-0.12, 0.14)], pts, mat, up=tuple(side), name="bracket")


# ---------------------------------------------------------------- arch ring


def ring_section(th):
    t = thick(th)
    band = [11.2 + (t - 2.6 - 11.2) * k / 4 for k in (1, 2, 3)]
    half = [
        (SOFFIT, -19.0), (0.5, -19.0), (0.0, -19.5), (0.0, -22.1), (0.5, -22.6),
        (1.0, -23.2), (1.9, -23.45), (2.7, -23.15), (3.1, -22.6), (8.8, -22.6),
        (9.0, -23.0), (9.8, -23.35), (10.8, -23.6), (11.2, -24.0), *((n, -24.0) for n in band),
        (t - 2.6, -24.0), (t - 2.3, -24.5), (t - 1.4, -24.9), (t - 0.5, -25.1), (t, -24.6),
    ]
    top = [(t, y) for y in (-19.0, -7.2, -5.6, 0.0, 5.6, 7.2, 19.0)]
    soffit = [(SOFFIT, y) for y in (14.7, 9.5, 4.75, 0.0, -4.75, -9.5, -14.7)]
    return half + top + [(n, -y) for n, y in reversed(half)] + soffit


def coffer_frame(s0, s1, y0, y1, width, n0, n1):
    outer = [(s0, y0), (s1, y0), (s1, y1), (s0, y1)]
    inner = [(s0 + width, y0 + width), (s1 - width, y0 + width), (s1 - width, y1 - width), (s0 + width, y1 - width)]
    verts = [(s, y, n0) for s, y in outer] + [(s, y, n0) for s, y in inner]
    verts += [(s, y, n1) for s, y in outer] + [(s, y, n1) for s, y in inner]
    faces = []
    for i in range(4):
        j = (i + 1) % 4
        faces += [(i, j, 4 + j, 4 + i), (8 + i, 12 + i, 12 + j, 8 + j), (i, 8 + i, 8 + j, j), (4 + i, 4 + j, 12 + j, 12 + i)]
    return cw.mesh(verts, faces, "alabaster", "coffer")


def build_ring():
    thetas = [-0.036, 0.0] + [th_of(S_A + k * STEP / 4) for k in range(4 * COFFERS + 1)] + [math.pi, math.pi + 0.036]
    grid(arch_loft(ring_section, thetas, "alabaster", "ring"))

    for y in (-9.5, 0.0, 9.5):
        sec = [(2.9, y - 0.9), (0.75, y - 0.9), (0.35, y - 0.5), (0.35, y + 0.5), (0.75, y + 0.9), (2.9, y + 0.9)]
        keep(arch_loft(lambda th, s=sec: s, even(-0.02, math.pi + 0.02, 120), "alabaster", "rib"))
    keep(arch_loft(lambda th: [(0.45, -0.32), (0.0, -0.32), (0.0, 0.32), (0.45, 0.32)], even(0.0, math.pi, 120), "glow", "spine"))

    rib_sec = [(-0.9, 2.9), (-0.9, 0.0), (-0.55, -0.4), (0.55, -0.4), (0.9, 0.0), (0.9, 2.9)]
    for k in range(COFFERS + 1):
        rib = cw.loft([[(s, y, n) for s, n in rib_sec] for y in (-22.0, 22.0)], "alabaster", name="xrib")
        keep(to_arch(rib, th_of(S_A + k * STEP)))
    bands = [(-19.0, -10.4), (-8.6, -0.9), (0.9, 8.6), (10.4, 19.0)]
    hs = STEP / 2 - 0.9
    for k in range(COFFERS):
        th = th_of(S_A + (k + 0.5) * STEP)
        for y0, y1 in bands:
            keep(to_arch(coffer_frame(-hs - 0.3, hs + 0.3, y0 - 0.3, y1 + 0.3, 1.15, 1.5, 2.9), th))
            boss = cw.lathe([(0, 1.6), (1.0, 1.75), (1.4, 2.2), (1.4, 2.95), (0, 2.95)], "bronze", segments=6, name="boss")
            keep(to_arch(cw.place(boss, at=(0, (y0 + y1) / 2, 0)), th))

    for side in (-1, 1):
        face = []
        # astrolabe limb: a glowing zero circle with graduations every 2.5 degrees
        face.append(arch_loft(lambda th: [(3.3, -22.5), (3.3, -22.95), (3.75, -22.95), (3.75, -22.5)], even(-0.02, math.pi + 0.02, 120), "glow", "zero"))
        for i in range(73):
            th = math.radians(2.5 * i)
            if arc_point(th).z < 64:
                continue
            major, mid = i % 6 == 0, i % 2 == 0
            n0, w = (4.0, 0.42) if major else (5.4, 0.28) if mid else (6.6, 0.2)
            face.append(lbox(-w, w, -23.05, -22.5, n0, 8.6, "brass", th, "tick"))
        # bronze straps inlaid on the hour lines, moulded, with raised brass fillets
        for k in range(1, 12):
            th = math.radians(15 * k)
            if k == 6 or arc_point(th).z < 70:
                continue
            n0, n1 = 11.6, thick(th) - 2.7
            face.append(lbox(-0.48, 0.48, -24.2, -23.9, n0, n1, "bronze", th, "strap"))
            face.append(lbox(-0.07, 0.07, -24.32, -23.9, n0 + 0.4, n1 - 0.4, "brass", th, "bead"))
            for s in (-1, 1):
                face.append(lbox(s * 0.48 - 0.11, s * 0.48 + 0.11, -24.34, -23.9, n0 - 0.2, n1 + 0.2, "brass", th, "fillet"))
            for n in (n0 - 0.2, n1 + 0.2):
                face.append(to_arch(cw.place(cw.lathe([(0, 0), (0.62, 0), (0.62, 0.22), (0.3, 0.42), (0, 0.42)], "brass", segments=8),
                                             at=(0, -23.95, n), rot=(90, 0, 0)), th))
            face.append(lwedge(0.55, 0.62, -25.35, -24.5, thick(th) - 1.5, thick(th) + 0.3, "brass", th, "clasp"))
        t = thick(math.pi / 2)
        key = [(-3.4, -1.6), (3.4, -1.6), (3.9, -0.6), (5.2, t - 1.0), (5.8, t + 0.4), (5.8, t + 1.8),
               (-5.8, t + 1.8), (-5.8, t + 0.4), (-5.2, t - 1.0), (-3.9, -0.6)]
        k1 = cw.place(cw.prism(key, 5.2, "alabaster", name="key"), at=(0, -23.6, 0))
        k2 = cw.place(cw.prism([(x * 0.72, n * 0.86 + 1.0) for x, n in key], 1.6, "alabaster_dark", name="key"), at=(0, -26.0, 0))
        disc = cw.place(cw.lathe([(0, 0), (2.5, 0), (2.7, 0.4), (2.7, 1.0), (0, 1.0)], "bronze", segments=24), rot=(90, 0, 0))
        disc = cw.place(disc, at=(0, -26.2, 11.5))
        halo = cw.place(cw.ring(3.35, cw.circle(0.32, 6), "glow", segments=32), rot=(90, 0, 0))
        halo = cw.place(halo, at=(0, -27.1, 11.5))
        for part in (k1, k2, disc, halo):
            face.append(to_arch(part, math.pi / 2))
        for part in face:
            if side > 0:
                cw.place(part, scale=(1, -1, 1))
            keep(part)


# ---------------------------------------------------------------- crown


def build_crown():
    ped = Mass(-22.0, (22.0, 22.0), (25.6, 25.6), (195.0, 205.4),
               [(0.7, 195.0), (0.7, 196.4), (0.0, 197.0), (0.0, 203.0), (0.5, 203.4), (1.0, 204.0), (1.0, 205.4)],
               corners={k: ("chamfer", 0.6) for k in ms.PAIR}, cell=4.0, name="pedestal")
    for face in ("e", "w"):
        grid(*opening(ped, face, -5.5, 5.5, 198.9, 205.4, 22.0, through=True, name="tunnel"))
    grid(ped.build())
    masses.append((ped, 1))
    prof = [(0, 205.4), (18.4, 205.4), (18.4, 206.4), (17.6, 207.0), (16.6, 207.6), (15.6, 208.2),
            (15.6, 210.6), (16.2, 211.0), (16.8, 211.7), (17.5, 212.3), (17.5, 213.1), (16.6, 213.6), (16.0, TERRACE_Z),
            (12.6, TERRACE_Z), (12.6, 213.4), (11.4, 213.4), (11.4, TERRACE_Z), (0, TERRACE_Z)]
    keep(cw.lathe(prof, "alabaster", segments=72, name="drum"))
    keep(cw.ring(12.0, [(-0.4, 213.3), (0.4, 213.3), (0.4, 213.75), (-0.4, 213.75)], "glow", segments=72, name="terrace_glow"))
    for s in (-1, 1):  # bronze plaques on the pedestal faces
        keep(cw.box((26.0, 0.8, 2.4), "bronze", at=(0, s * 25.9, 200.8)))
        keep(cw.box((22.0, 0.5, 0.5), "glow", at=(0, s * 26.35, 200.8)))


def build_walkway():
    """Stairs along the extrados from a landing on each haunch to the crown tunnel."""
    th_s = 0.4
    while th_s < math.pi / 2:
        a, b = extrados(th_s), extrados(th_s + 0.01)
        if math.degrees(math.atan2(b.z - a.z, a.x - b.x)) < 37.0:
            break
        th_s += 0.005
    table = [extrados(th_s + (math.pi / 2 - th_s) * i / 600) for i in range(601)]

    def x_at(z):
        for p, q in zip(table, table[1:]):
            if p.z <= z <= q.z:
                return p.x + (q.x - p.x) * (z - p.z) / max(q.z - p.z, 1e-9)
        return 0.0

    land = extrados(th_s)
    z_land = land.z + 0.6
    parts = [cw.box((10.0, 14.6, 5.0), "alabaster", at=(land.x + 0.5, 0, z_land - 2.5), bevel_width=0.3, segments=1)]
    h, z = 0.5, z_land
    crown = extrados(math.pi / 2).z
    while z + h < crown + 0.45:
        front, back = x_at(z), x_at(z + h)
        if back < 21.0:
            back = 21.0
        parts.append(cw.box((front - back + 0.02, 10.4, h + 1.2), "alabaster", at=((front + back) / 2, 0, z + h - (h + 1.2) / 2)))
        z += h
        if back <= 21.0:
            break
    parts.append(cw.box((44.0, 10.4, 1.2), "alabaster", at=(0, 0, z - 0.6)))
    for p in parts:
        keep(p, cw.mirror_x(p) if p is not parts[-1] else None)
    for side in (-1, 1):
        sec = lambda th, s=side: [(thick(th) - 0.8, s * 5.9), (thick(th) + 1.5, s * 5.9), (thick(th) + 1.5, s * 5.75),
                                  (thick(th) + 1.95, s * 5.75), (thick(th) + 1.95, s * 6.85), (thick(th) + 1.5, s * 6.85),
                                  (thick(th) + 1.5, s * 6.7), (thick(th) - 0.8, s * 6.7)]
        keep(arch_loft(sec, even(th_s - 0.01, math.pi - th_s + 0.01, 90), "alabaster", "parapet"))
        for x in (land.x - 2.0, -land.x + 2.0):
            keep(cw.box((1.6, 1.6, 3.2), "alabaster", at=(x, side * 6.3, z_land + 1.0), bevel_width=0.15, segments=1))
    for x in (land.x - 2.0, -land.x + 2.0):  # a lamp over each landing
        for side in (-1, 1):
            keep(*lantern((x, side * 6.3, z_land + 6.4), 1.2, 0.8))
            keep(rod((x, side * 6.3, z_land + 2.6), (x, side * 6.3, z_land + 6.5), 0.18, "bronze", sides=6))
    return th_s, z_land, land


def build_bridge(z_d, land_x, broken, side):
    """Flying bridge from the haunch landing (east side) to the tower door."""
    z_sp = z_d - 15.0
    table = [extrados(0.15 + 1.2 * i / 400) for i in range(401)]
    x_r = next(p.x for p in table if p.z >= z_sp)
    x_a, x_b = land_x - 1.0, TOWER_IN + 1.5
    crown_z = z_d - 2.8
    c, f = (TOWER_IN - x_r) / 2, crown_z - z_sp
    R = (c * c + f * f) / (2 * f)
    cx, cz = (TOWER_IN + x_r) / 2, crown_z - R

    def soffit(x):
        if x <= x_r:
            return z_d - 5.0 + (x - x_a) / (x_r - x_a) * (z_sp - z_d + 3.0)
        if x >= TOWER_IN:
            return z_sp - 1.0
        return cz + math.sqrt(max(R * R - (x - cx) ** 2, 0.0))

    parts = []
    halves = ((-4.4, 0.0, 93.0), (0.0, 4.4, 95.5)) if broken else ((-4.4, 4.4, x_a),)
    for y0, y1, x_end in halves:
        cols = ms.steps(max(x_a, x_end), x_b, 2.5)
        parts.append(ms.comb_slab(cols, soffit, lambda x: z_d, y0, y1, 3, "alabaster", "bridge"))
        spans.append((side, max(x_a, x_end), x_b, soffit, y0, y1, z_d))
    x0 = 95.5 if broken else x_a
    parts.append(cw.box((x_b - x0, 9.8, 0.8), "alabaster", at=((x0 + x_b) / 2, 0, z_d - 0.95)))
    for s in (-1, 1):
        parts.append(cw.box((x_b - x0, 0.6, 1.3), "alabaster", at=((x0 + x_b) / 2, s * 4.0, z_d + 0.6)))
        parts.append(cw.box((x_b - x0, 0.9, 0.3), "alabaster", at=((x0 + x_b) / 2, s * 4.0, z_d + 1.35)))
    if broken:  # the fallen span's last voussoirs, still wedged under the break
        parts.append(ashlar((2.4, 3.6, 1.6), (94.0, -2.0, z_d - 1.6), (8, -14, 20)))
        parts.append(ashlar((1.8, 2.6, 1.4), (92.0, 2.4, soffit(92.0) - 0.6), (-22, 10, 5)))
    return parts


# ---------------------------------------------------------------- footings


def build_footing():
    """Basalt platforms stepping down to the water: ghats on both faces, quay stairs at the water door."""
    x0, x1, hy = 81.5, 172.5, 41.0
    parts = [
        slab_stack([(74.0, 180.0, -48.0, 48.0, -14.0), (74.0, 180.0, -48.0, 48.0, -5.0)], "basalt", 1.0, "foot"),
        slab_stack([(78.5, 176.0, -44.6, 44.6, -5.5), (78.5, 176.0, -44.6, 44.6, 1.2)], "basalt", 1.0, "foot"),
    ]
    top = Mass(x0, (x1, x1), (hy, hy), (0.8, FOOT_TOP), [(0.0, 0.8), (0.0, 5.3), (0.45, 5.45), (0.45, FOOT_TOP)],
               corners={k: ("chamfer", 0.05) for k in ms.PAIR}, cell=4.0, mat="basalt", name="foot")
    grids.append(top.build(cap=False))
    grids.append(grid_plane(x0 - 0.45, x1 + 0.45, -hy - 0.45, hy + 0.45, FOOT_TOP, 4.0, "basalt"))
    for s in (-1, 1):  # ghats: long flights into the water on both faces
        for k in range(8):
            z = FOOT_TOP - (k + 1) * 0.55
            y_out = hy + 0.45 + (k + 1) * 0.45
            parts.append(cw.box((x1 - x0, y_out - hy + 0.4, z - 0.6), "basalt", at=((x0 + x1) / 2, s * (hy - 0.4 + y_out) / 2, (z + 0.6) / 2)))
    for s in (-1, 1):  # quay stairs on the channel side, flanking the water door
        for k in range(9):
            z = FOOT_TOP - (k + 1) * 0.5
            parts.append(cw.box((2.5, 0.52, z - 0.6), "basalt", at=(x0 - 1.15, s * (6.5 + k * 0.5 + 0.25), (z + 0.6) / 2)))
    for s in (-1, 1):  # mooring: bronze bollards on the quay, rings on the faces
        for y in (13.5, 19.0, 30.0):
            parts.append(cw.place(cw.lathe([(0, 0), (0.55, 0), (0.42, 0.3), (0.36, 0.9), (0.5, 1.05), (0.5, 1.25), (0, 1.3)], "bronze", segments=8),
                                  at=(x0 + 1.2, s * y, FOOT_TOP)))
        for x in (95.0, 108.0, 140.0, 153.0):
            parts += mooring_ring((x, s * (hy + 0.45), 3.9), (0, s, 0))
        for y in (16.0, 24.0, 34.0):
            parts += mooring_ring((x0, s * y, 3.6), (-1, 0, 0))
    return parts


def mooring_ring(at, out):
    at, out = Vector(at), Vector(out)
    yaw = math.degrees(math.atan2(out.y, out.x))
    boss = cw.place(cw.lathe([(0, 0), (0.32, 0), (0.32, 0.2), (0.18, 0.32), (0, 0.32)], "bronze", segments=8), rot=(0, 90, yaw))
    ring = cw.place(cw.ring(0.62, cw.circle(0.08, 6), "bronze", segments=16), rot=(0, 90, yaw))
    return [cw.place(boss, at=at), cw.place(ring, at=at + out * 0.36 - Vector((0, 0, 0.6)))]


# ---------------------------------------------------------------- keepers


def keeper():
    """A robed keeper 14 m tall on a drum pedestal, facing -Y, hooded head tipped back to the sky.

    The face is worn smooth: a brow, a nose and a chin are all that the weather has left.
    """
    parts = [cw.lathe([(0, 0), (3.0, 0), (3.0, 0.35), (2.7, 0.6), (2.7, 1.45), (2.95, 1.65), (2.95, 1.95), (0, 1.95)],
                      "alabaster", segments=24, name="pedestal")]
    z0 = 1.95
    sections = [(0.0, 2.3, 1.7, 0.12, 1.0), (0.45, 2.26, 1.66, 0.1, 1.0), (1.5, 2.12, 1.52, 0.06, 0.9), (3.1, 1.94, 1.34, 0.05, 0.75),
                (4.7, 1.78, 1.17, 0.08, 0.6), (6.2, 1.63, 1.05, 0.14, 0.45), (7.5, 1.63, 1.06, 0.22, 0.35), (8.7, 1.75, 1.12, 0.3, 0.28),
                (9.7, 1.86, 1.1, 0.38, 0.2), (10.4, 1.86, 1.0, 0.45, 0.12), (10.95, 1.45, 0.86, 0.5, 0.05), (11.35, 0.7, 0.62, 0.55, 0.0),
                (11.7, 0.5, 0.5, 0.6, 0.0)]
    n = 36
    rings = []
    for h, a, b, yc, fold in sections:
        loop = []
        for i in range(n):
            th = TAU * i / n
            pleat = 1 + fold * 0.07 * math.cos(11 * th + 0.7 * math.sin(3 * th + h)) * (0.6 + 0.4 * math.sin(th) ** 2)
            loop.append((a * pleat * math.cos(th), yc + b * pleat * math.sin(th), z0 + h))
        rings.append(loop)
    parts.append(cw.loft(rings, "alabaster", name="robe"))
    # mantle falling from the shoulders behind, open at the front
    mantle = []
    for h, a, b, yc in ((10.9, 2.05, 1.12, 0.55), (10.2, 2.15, 1.25, 0.52), (8.6, 2.05, 1.3, 0.45), (6.6, 1.95, 1.28, 0.32),
                        (4.6, 2.1, 1.42, 0.24), (3.2, 2.22, 1.55, 0.22)):
        outer, inner = [], []
        for i in range(17):
            th = math.radians(-20 + 220 * i / 16)
            pleat = 1 + 0.05 * math.cos(9 * th + h)
            outer.append((a * pleat * math.cos(th), yc + b * pleat * math.sin(th), z0 + h))
            inner.append((a * 0.93 * math.cos(th), yc + b * 0.9 * math.sin(th), z0 + h))
        mantle.append(outer + inner[::-1])
    parts.append(cw.loft(mantle, "alabaster", name="mantle"))
    neck = Vector((0, 0.62, z0 + 11.6))
    tilt = Matrix.Rotation(math.radians(-40), 4, "X")

    def head_space(obj):
        obj.data.transform(Matrix.Translation(neck) @ tilt)
        return obj

    head = cw.lathe([(0.0, -0.05), (0.5, 0.05), (0.7, 0.4), (0.78, 0.9), (0.74, 1.35), (0.6, 1.75), (0.32, 2.02), (0.0, 2.1)],
                    "alabaster", segments=20, name="head")
    for v in head.data.vertices:
        front = max(0.0, -v.co.y / 0.8)
        nose = math.exp(-((v.co.z - 1.05) / 0.32) ** 2 - (v.co.x / 0.14) ** 2) * 0.22
        brow = math.exp(-((v.co.z - 1.42) / 0.12) ** 2 - (v.co.x / 0.5) ** 2) * 0.08
        chin = math.exp(-((v.co.z - 0.38) / 0.16) ** 2 - (v.co.x / 0.3) ** 2) * 0.07
        v.co.y = v.co.y * 0.92 - front ** 3 * (nose + brow + chin)
    parts.append(head_space(head))
    hood = []
    for hz, r in ((-0.15, 1.42), (0.5, 1.3), (1.2, 1.16), (1.8, 1.0), (2.25, 0.72), (2.5, 0.3)):
        outer, inner = [], []
        open_half = math.radians(68 if hz < 2.0 else 40)
        for i in range(15):
            th = -math.pi / 2 + open_half + (TAU - 2 * open_half) * i / 14
            outer.append((r * math.cos(th), r * 0.95 * math.sin(th) + 0.1, hz))
            inner.append((r * 0.84 * math.cos(th), r * 0.8 * math.sin(th) + 0.1, hz))
        hood.append(outer + inner[::-1])
    parts.append(head_space(cw.loft(hood, "alabaster", name="hood")))
    disc_at = Vector((0, -1.75, z0 + 9.0))
    for s in (-1, 1):
        path = [(s * 1.75, 0.45, z0 + 10.4), (s * 2.02, 0.35, z0 + 9.2), (s * 2.0, 0.05, z0 + 8.0), (s * 1.5, -0.8, z0 + 8.2),
                (s * 0.85, -1.45, z0 + 8.7)]
        parts.append(cw.sweep(cw.circle(1.0, 10), path, "alabaster", up=(0, 0, 1), scale=lambda t: 0.56 + 0.34 * t ** 1.5, name="sleeve"))
        parts.append(sphere(0.36, "alabaster", at=(s * 0.48, -1.62, z0 + 8.95), segments=8, rings=5, name="hand"))
    disc = cw.lathe([(0, -0.08), (1.1, -0.08), (1.18, 0.0), (1.1, 0.08), (0, 0.08)], "brass", segments=24, name="astrolabe")
    rete = cw.ring(0.75, [(-0.08, -0.12), (0.08, -0.12), (0.08, 0.12), (-0.08, 0.12)], "bronze", segments=24)
    for p in (disc, rete):
        cw.place(p, rot=(-55, 0, 0))
        parts.append(cw.place(p, at=disc_at))
    return cw.join(parts, "keeper")


# ---------------------------------------------------------------- piers


def courses_profile(z0, z1, bands, foot=1.6, crown=2.6):
    prof = [(foot, z0), (foot, z0 + 1.6), (foot - 0.4, z0 + 2.0), (foot - 0.4, z0 + 3.0), (0.4, z0 + 3.5), (0.0, z0 + 4.1)]
    for zc in bands:
        prof += [(0.0, zc - 1.0), (0.25, zc - 0.8), (0.7, zc - 0.4), (0.7, zc + 0.6), (0.0, zc + 1.0)]
    prof += [(0.0, z1 - 11.0), (0.3, z1 - 10.8), (0.3, z1 - 10.0), (0.0, z1 - 9.8),
             (0.0, z1 - 6.6), (0.3, z1 - 6.2), (0.8, z1 - 5.5), (1.5, z1 - 4.7), (crown - 0.3, z1 - 4.0), (crown, z1 - 3.6),
             (crown, z1 - 2.4), (1.4, z1 - 2.0), (1.4, z1)]
    return prof


PY_UPPER = (40.0, 46.0)  # the lower storeys stay blind and calm


def build_pylon(keeper_mesh):
    """East pier base: a flared, pilastered pylon with stair turrets, keepers, gallery and water door."""
    p = Mass(86.0, (164.0, 158.5), (33.0, 28.5), (FOOT_TOP, 62.0), courses_profile(FOOT_TOP, 62.0, (33.4,), foot=1.8, crown=2.8),
             flare=1.8, cell=6.0, name="pylon",
             corners={"se": ("round", 5.4, 4.4, 14), "ne": ("round", 5.4, 4.4, 14), "nw": ("chamfer", 1.0), "sw": ("chamfer", 1.0)})
    parts = []
    for face in ("s", "n"):
        for u, w, proj, fl in ((91.5, 4.0, (2.4, 1.1), 0), (112.5, 4.0, (3.0, 1.4), 2), (135.5, 4.0, (3.0, 1.4), 2), (148.0, 3.6, (2.4, 1.1), 0)):
            p.rib(face, u, w, proj, fl)
        parts += opening(p, face, 118.5, 129.5, FOOT_TOP, 31.0, 5.0, surround=(1.1, 0.7), key=True, name="niche")
        parts += gallery(p, face, 115.2, 132.8, 38.0, 2.4)
        parts += opening(p, face, 122.0, 126.0, 38.0, 44.6, 2.5, back="basalt", surround=(0.5, 0.35), key=True, name="door")
        for u in (118.2, 129.8):
            parts += window(p, face, u, 39.2)
        medal = cw.place(cw.lathe([(0, 0), (1.7, 0), (1.85, 0.2), (1.85, 0.45), (0, 0.45)], "brass", segments=24), rot=(90, 0, 0))
        if face == "n":
            cw.place(medal, scale=(1, -1, 1))
        parts.append(cw.place(medal, at=p.at(face, 124.0, 48.6, 0.1)))
        for u in (99.0, 105.0, 141.8):
            for z in PY_UPPER:
                parts += window(p, face, u, z)
        for u in (119.2, 128.8):
            parts += lantern(p.at(face, u, 37.45, -1.6), 2.6)
    for u in (-10.0, 10.0):
        p.rib("e", u, 4.0, (2.4, 1.1), 2)
    parts += opening(p, "e", -3.6, 3.6, 13.0, 31.0, 3.0, back="basalt", surround=(0.9, 0.6), sill=True, key=True, name="bay")
    for u in (-2.4, -1.2, 0.0, 1.2, 2.4):
        parts.append(block(p, "e", u - 0.1, u + 0.1, 13.0, 27.4 + math.sqrt(max(3.6 ** 2 - u * u, 0)) - 0.2, 0.9, 1.15, "bronze", "grille"))
    for u in (-17.5, 17.5, -2.2, 2.2):
        for z in PY_UPPER:
            parts += window(p, "e", u, z)
    for u in (-12.5, 12.5):
        p.rib("w", u, 4.0, (1.0, 0.8), 0)
    parts += opening(p, "w", -3.0, 3.0, FOOT_TOP, 16.5, 4.0, back="basalt", surround=(0.8, 0.5), key=True, name="water_door")
    for u in (-5.0, 5.0, -21.0, 21.0):
        for z in PY_UPPER:
            parts += window(p, "w", u, z)
    for u in (-5.6, 5.6):
        wall = p.at("w", u, 15.6, 0.0)
        parts.append(bracket(wall, wall + Vector((-2.6, 0, 0))))
        parts += lantern(wall + Vector((-2.4, 0, -0.55)), 1.3, 0.9)
    grid(p.build())
    masses.extend([(p, 1), (p, -1)])
    for key in ("se", "ne"):
        parts += turret(p, key)
    for face, sy in (("s", 1), ("n", -1)):
        statue = cw.copy(keeper_mesh)
        base = p.at(face, 124.0, FOOT_TOP, 2.6)
        if face == "n":
            cw.place(statue, scale=(1, -1, 1))
        parts.append(cw.place(statue, at=(base.x, base.y, FOOT_TOP)))
        statues.append((base.x, base.y, sy))
    return parts


def turret(p, key):
    """The free top of a round stair turret above the pylon cornice: slit-lit drum, arcaded lantern, ribbed cap."""
    c = p.corner(key, p.z1)
    z = p.z1
    parts = [cw.lathe([(0, z - 0.2), (4.4, z - 0.2), (4.0, z + 0.4), (3.9, z + 0.4), (3.9, z + 8.0), (4.3, z + 8.4), (4.6, z + 9.0),
                       (4.6, z + 9.6), (3.6, z + 9.8), (0, z + 9.8)], "alabaster", segments=28, name="turret")]
    for i in range(4):
        a = TAU * (i + 0.5) / 4 + 0.3
        zz = z + 2.2 + 1.3 * i
        unit = [cw.box((0.4, 0.75, 1.9), "basalt", at=(3.85, 0, zz))]
        for dy in (-0.5, 0.5):
            unit.append(cw.box((0.45, 0.25, 2.4), "alabaster", at=(4.0, dy, zz)))
        for dz in (-1.1, 1.1):
            unit.append(cw.box((0.5, 1.4, 0.3), "alabaster", at=(4.0, 0, zz + dz)))
        for part in unit:
            parts.append(cw.place(part, rot=(0, 0, math.degrees(a))))
    parts.append(cw.lathe([(0, z + 9.7), (2.5, z + 9.7), (2.5, z + 13.6), (0, z + 13.6)], "basalt", segments=12, name="lantern_core"))
    parts.append(cw.lathe([(0, z + 10.6), (1.6, z + 10.6), (1.6, z + 12.6), (0, z + 12.6)], "glow", segments=8, name="lantern_light"))
    for i in range(6):
        a = TAU * i / 6
        col = cw.lathe([(0, 0), (0.42, 0), (0.32, 0.3), (0.3, 3.4), (0.42, 3.7), (0, 3.7)], "alabaster", segments=6, name="colonnette")
        parts.append(cw.place(col, at=(3.3 * math.cos(a), 3.3 * math.sin(a), z + 9.8)))
    dome = [(0, z + 13.5), (4.1, z + 13.5), (4.1, z + 14.1), (3.7, z + 14.4)]
    dome += [(3.7 * math.cos(math.radians(e)), z + 14.4 + 3.4 * math.sin(math.radians(e))) for e in range(15, 91, 15)]
    parts.append(cw.lathe(dome, "verdigris", segments=24, name="cupola"))
    for i in range(8):
        a = math.degrees(TAU * i / 8)
        rib = cw.sweep([(0.1, -0.16), (-0.25, -0.16), (-0.25, 0.16), (0.1, 0.16)],
                       [(3.75 * math.cos(math.radians(e)), 0, z + 14.4 + 3.45 * math.sin(math.radians(e))) for e in range(0, 81, 16)],
                       "bronze", up=(0, 1, 0), name="cupola_rib")
        parts.append(cw.place(rib, rot=(0, 0, a)))
    parts.append(cw.lathe([(0, z + 17.6), (0.5, z + 17.7), (0.25, z + 18.6), (0.5, z + 19.0), (0.18, z + 19.6), (0, z + 21.0)], "brass", segments=8, name="finial"))
    return [cw.place(part, at=(c.x, c.y, 0)) for part in parts]


# ---------------------------------------------------------------- west: observatory tower (built east, mirrored)

OBS_LEVELS = (70.0, 78.0, 86.0, 94.0, 106.0, 114.0, 122.0, 130.0)
OBS_PROFILE = [(1.6, 61.5), (1.6, 63.2), (1.2, 63.6), (1.2, 64.6), (0.9, 65.2), (0.9, 99.0), (0.0, 100.3), (0.5, 100.7), (0.5, 101.7),
               (0.0, 102.0), (0.0, 139.0), (0.5, 139.3), (0.5, 140.4), (0.0, 140.7), (-0.5, 141.3), (-0.5, 183.6), (-0.2, 183.9),
               (-0.2, 185.0), (-0.5, 185.3), (-0.5, 187.6), (0.0, 188.1), (0.7, 188.8), (1.5, 189.6), (2.2, 190.2), (2.2, 191.6),
               (0.8, 192.0), (0.8, TOWER_TOP)]


def build_observatory(z_d):
    o = Mass(TOWER_IN, (158.0, 153.5), (25.5, 22.5), (61.5, TOWER_TOP), OBS_PROFILE, flare=1.25, cell=6.0, name="tower",
             corners={k: ("round", 2.6, 2.0, 10) for k in ms.PAIR})
    um = 140.5
    parts = []
    for face in ("s", "n"):
        o.rib(face, 125.5, 3.4, (1.6, 0.9), 2)
        o.line(face, um - 2.5, um - 1.4, um + 1.4, um + 2.5)
        for z in OBS_LEVELS:
            parts += window(o, face, 119.6, z, width=1.1, height=2.3)
        for z in OBS_LEVELS[4:]:
            parts += window(o, face, 147.8, z, width=1.1, height=2.3)
        # the meridian gauge: a bronze strip between stone fillets, graduated in brass
        parts.append(block(o, face, um - 2.5, um - 1.5, 66.0, 138.0, 0.1, -0.7, "alabaster", "fillet"))
        parts.append(block(o, face, um + 1.5, um + 2.5, 66.0, 138.0, 0.1, -0.7, "alabaster", "fillet"))
        parts.append(block(o, face, um - 1.5, um + 1.5, 66.0, 138.0, 0.1, -0.3, "bronze", "meridian"))
        parts.append(block(o, face, um - 0.22, um + 0.22, 66.4, 137.6, 0.0, -0.42, "glow", "meridian"))
        for k in range(36):
            z = 67.0 + 2.0 * k
            w = 1.1 if k % 5 == 0 else 0.6
            parts.append(block(o, face, um + 0.3, um + 0.3 + w, z - 0.14, z + 0.14, 0.0, -0.4, "brass", "mark"))
        q = quadrant(Vector((TOWER_IN + 6.0, 0.0, 178.0)), 34.0, bracket=2.4)
        wall = o.yh(160.0) - 0.5
        for part in q:
            cw.place(part, at=(0, -(wall + 2.0), 0))
            if face == "n":
                cw.place(part, scale=(1, -1, 1))
        parts += q
    for u in (-10.0, 10.0):
        o.rib("e", u, 3.0, (1.4, 0.8), 2)
    parts += opening(o, "e", -6.5, 6.5, 104.0, 168.0, 3.2, back="alabaster_dark", surround=(1.0, 0.6), key=True, name="lancet")
    for u in (-3.6, 0.0, 3.6):
        for z in (110.0, 118.0, 126.0, 134.0, 146.0, 154.0):
            parts.append(block(o, "e", u - 0.55, u + 0.55, z, z + 2.2, 3.15, 2.95, "basalt", "lamp_window"))
            parts.append(block(o, "e", u - 0.75, u + 0.75, z - 0.3, z, 3.15, 2.75, "alabaster", "sill"))
    for u in (-16.0, 16.0):
        for z in OBS_LEVELS[:3] + OBS_LEVELS[4:7]:
            parts += window(o, "e", u, z, width=1.1, height=2.3)
    for u in (-8.0, 8.0):
        o.rib("w", u, 2.6, (1.0, 0.6), 0)
    parts += opening(o, "w", -2.4, 2.4, z_d, z_d + 8.2, 5.0, back="basalt", surround=(0.8, 0.6), key=True, name="door")
    for u in (-15.0, 15.0):
        for z in (106.0, 114.0, 122.0, 130.0):
            parts += window(o, "w", u, z, width=1.1, height=2.3)
    grid(o.build())
    masses.append((o, -1))
    parts += walkway_ring(o, 141.3, 2.4)
    for key in ms.PAIR:  # the corner columns rise through the cornice into little domed pavilions
        c = o.corner(key, TOWER_TOP)
        parts += chhatri(Vector((c.x, c.y, TOWER_TOP)), 2.4)
    face_x = o.xo(TOWER_TOP)
    cx = (TOWER_IN + face_x) / 2
    parts += observatory_top(cx, TOWER_TOP)
    return parts


def chhatri(base, r):
    """A small open pavilion: drum, ring of colonnettes, ribbed dome and finial."""
    z = base.z
    parts = [cw.lathe([(0, z), (r + 0.3, z), (r + 0.3, z + 0.5), (r, z + 0.8), (r, z + 1.4), (0, z + 1.4)], "alabaster", segments=12, name="chhatri")]
    for i in range(6):
        a = TAU * (i + 0.5) / 6
        col = cw.lathe([(0, 0), (0.3, 0), (0.22, 0.2), (0.2, 2.6), (0.3, 2.9), (0, 2.9)], "alabaster", segments=5, name="colonnette")
        parts.append(cw.place(col, at=(r * 0.78 * math.cos(a), r * 0.78 * math.sin(a), z + 1.4)))
    parts.append(cw.lathe([(0, z + 1.6), (r * 0.5, z + 1.6), (r * 0.5, z + 4.0), (0, z + 4.0)], "glow", segments=6, name="chhatri_light"))
    dome = [(0, z + 4.2), (r + 0.5, z + 4.2), (r + 0.5, z + 4.7), (r * 0.95, z + 4.9)]
    dome += [(r * 0.95 * math.cos(math.radians(e)), z + 4.9 + r * 1.05 * math.sin(math.radians(e))) for e in (20, 40, 60, 80, 90)]
    parts.append(cw.lathe(dome, "verdigris", segments=12, name="chhatri_dome"))
    parts.append(cw.lathe([(0, z + 4.8 + r * 1.05), (0.22, z + 4.9 + r * 1.05), (0.1, z + 6.6 + r), (0, z + 7.4 + r)], "brass", segments=6, name="finial"))
    return [cw.place(p, at=(base.x, base.y, 0)) for p in parts]


def walkway_ring(m, z, out):
    """A railed catwalk all round a mass at height z, a thin line that gives the tower its size."""
    inner, outer = m.ring(z, -0.3), m.ring(z, out)
    loops = []
    for dz, src in ((-0.45, inner), (-0.45, outer), (0.0, outer), (0.0, inner)):
        loops.append([(p.x, p.y, z + dz) for p in src])
    n = len(inner)
    verts = [v for loop in loops for v in loop]
    faces = [(r * n + i, r * n + (i + 1) % n, ((r + 1) % 4) * n + (i + 1) % n, ((r + 1) % 4) * n + i) for r in range(4) for i in range(n)]
    parts = [cw.mesh(verts, faces, "alabaster", "catwalk")]
    rail = m.ring(z, out - 0.15)
    path = rail + rail[:1]
    rail_loop = [(p.x, p.y, z + 1.1) for p in rail]
    parts.append(cw.sweep([(-0.08, -0.06), (0.08, -0.06), (0.08, 0.06), (-0.08, 0.06)], rail_loop, "bronze", closed_path=True, name="handrail"))
    walked = 0.0
    for a, b in zip(path, path[1:]):
        seg = (b - a).length
        while walked < seg:
            pt = a + (b - a) * (walked / seg)
            parts.append(cw.box((0.12, 0.12, 1.1), "bronze", at=(pt.x, pt.y, z + 0.55)))
            walked += 2.4
        walked -= seg
    return parts


def observatory_top(cx, top):
    parts = []
    c = Vector((cx, 0.0, 0.0))
    drum = cw.lathe([(0, top - 0.5), (18.6, top - 0.5), (18.6, top + 1.0), (17.6, top + 1.6), (16.4, top + 1.6), (16.4, top + 11.2),
                     (17.6, top + 11.2), (18.3, top + 11.6), (18.9, top + 12.4), (18.9, top + 13.2), (18.0, top + 13.6), (0, top + 13.6)],
                    "alabaster", segments=48, name="drum")
    parts.append(cw.place(drum, at=c))
    for i in range(12):
        pier = cw.box((1.6, 2.2, 9.6), "alabaster", at=(17.4, 0, top + 6.4), bevel_width=0.12, segments=1)
        parts.append(cw.place(cw.place(pier, rot=(0, 0, 30 * i)), at=c))
        pane = cw.box((0.3, 3.4, 5.6), "basalt", at=(16.5, 0, top + 6.0))
        sill = cw.box((1.1, 4.0, 0.4), "alabaster", at=(16.8, 0, top + 3.0))
        for part in (pane, sill):
            parts.append(cw.place(cw.place(part, rot=(0, 0, 30 * i + 15)), at=c))
    base, R = top + 13.4, 17.6
    angles = list(range(0, 91, 6))
    outer = [(R * math.cos(math.radians(a)), base + R * 0.98 * math.sin(math.radians(a))) for a in angles]
    inner = [(r - 0.9 * math.cos(math.radians(a)), z - 0.9 * math.sin(math.radians(a))) for (r, z), a in zip(outer, angles)]
    prof = [(0, base + R * 0.98 - 0.9)] + inner[::-1][1:] + [(R - 0.9, base - 0.3), (R, base - 0.3)] + outer[:-1] + [(0, base + R * 0.98)]
    slit = math.radians(11.0)
    dome = cw.lathe(prof, "verdigris", segments=44, arc=(math.pi + slit, 3 * math.pi - slit), closed=True, name="dome")
    parts.append(cw.place(dome, at=c))
    for i in range(12):
        a = 30 * i + 15
        if abs(a - 180) < 20:
            continue
        rib = cw.sweep([(0.1, -0.35), (-0.5, -0.35), (-0.5, 0.35), (0.1, 0.35)],
                       [(R * math.cos(math.radians(e)), 0, base + R * 0.98 * math.sin(math.radians(e))) for e in range(0, 85, 6)],
                       "bronze", up=(0, 1, 0), name="domerib")
        parts.append(cw.place(cw.place(rib, rot=(0, 0, a)), at=c))
    parts.append(cw.place(cw.ring(R + 0.1, [(-0.2, -0.4), (0.6, -0.4), (0.6, 1.0), (-0.2, 1.0)], "bronze", segments=64), at=(cx, 0, base)))
    for s in (-1, 1):
        rr = R - 0.3
        a0 = math.pi + s * slit
        rail = cw.sweep([(0.1, -0.3), (-0.6, -0.3), (-0.6, 0.3), (0.1, 0.3)],
                        [(rr * math.cos(math.radians(e)) * math.cos(a0), rr * math.cos(math.radians(e)) * math.sin(a0),
                          base + rr * 0.98 * math.sin(math.radians(e))) for e in range(0, 91, 6)],
                        "bronze", up=(-math.sin(a0), math.cos(a0), 0), name="rail")
        parts.append(cw.place(rail, at=c))
    # telescope looking up over the arch (toward -X here, +X once mirrored to the west)
    pivot = (cx, 0, base + 2.0)
    tube = cw.lathe([(0, -10), (2.0, -10), (2.3, -9), (2.3, -6.5), (1.9, -6), (1.9, 9.5), (2.4, 10), (2.4, 12), (2.0, 12.5),
                     (2.0, 24.5), (2.7, 25), (2.7, 30.5), (2.3, 30.5), (2.3, 29.5), (0, 29.5)], "bronze", segments=20, name="tube")
    for zc in (2.0, 17.0, 21.0):
        ring = cw.place(cw.ring(2.0, [(0, -0.4), (0.5, -0.4), (0.5, 0.4), (0, 0.4)], "brass", segments=20), at=(0, 0, zc))
        parts.append(cw.place(cw.place(ring, rot=(0, -38, 0)), at=pivot))
    parts.append(cw.place(cw.place(tube, rot=(0, -38, 0)), at=pivot))
    parts.append(cw.place(cw.lathe([(0, 0), (3.2, 0), (2.4, 1.0), (1.8, 2.2), (0, 2.2)], "bronze", segments=12), at=(cx, 0, top + 13.4)))
    parts.append(cw.place(cw.box((1.6, 7.0, 2.4), "bronze"), at=pivot))
    return parts


def quadrant(c, R, bracket):
    """Mural quadrant in the XZ plane around pivot `c`; limb sweeps from below to outward (+X)."""
    parts = []
    angles = [math.radians(-90 + 90 * i / 48) for i in range(49)]

    def arc_band(r0, r1, y0, y1, mat):
        rings = []
        for a in angles:
            ca, sa = math.cos(a), math.sin(a)
            rings.append([(c.x + r * ca, y, c.z + r * sa) for r, y in ((r0, y0), (r1, y0), (r1, y1), (r0, y1))])
        return cw.loft(rings, mat, name="limb")

    parts.append(arc_band(R - 1.2, R + 1.2, -0.7, 0.7, "bronze"))
    parts.append(arc_band(R - 2.2, R - 1.0, -1.1, -0.5, "brass"))
    parts.append(arc_band(R * 0.52 - 0.6, R * 0.52 + 0.6, -0.5, 0.5, "bronze"))
    for i in range(0, 91, 2):
        a = math.radians(-90 + i)
        long = i % 10 == 0
        r0 = R - 2.0 - (1.6 if long else 0.7)
        p = Vector((c.x + (r0 + R - 2.0) / 2 * math.cos(a), -1.3, c.z + (r0 + R - 2.0) / 2 * math.sin(a)))
        t = cw.box((R - 2.0 - r0, 0.5, 0.36 if long else 0.22), "brass")
        parts.append(cw.place(cw.place(t, rot=(0, -math.degrees(a), 0)), at=p))
    for deg, w in ((0, 1.6), (-90, 1.6), (-45, 1.0), (-22.5, 0.7), (-67.5, 0.7)):
        a = math.radians(deg)
        parts.append(rod(c, c + Vector((math.cos(a), 0, math.sin(a))) * R, w * 0.6, "bronze", sides=6))
    a = math.radians(-56)
    end = c + Vector((math.cos(a), 0, math.sin(a))) * (R + 2.5)
    parts.append(rod(c + Vector((0, -1.6, 0)), end + Vector((0, -1.6, 0)), 0.45, "brass", sides=6))
    parts.append(cw.place(cw.box((2.4, 0.4, 2.4), "brass"), at=end + Vector((0, -1.6, 0)), rot=(0, 56, 0)))
    hub = cw.lathe([(0, -2.2), (2.2, -2.2), (2.6, -1.4), (2.6, 1.6), (1.6, 2.4), (0, 2.4)], "bronze", segments=16)
    parts.append(cw.place(hub, at=c, rot=(90, 0, 0)))
    for pt in (c, c + Vector((R, 0, 0)), c + Vector((0, 0, -R)), c + Vector((R * 0.707, 0, -R * 0.707))):
        parts.append(cw.box((1.4, bracket + 1.4, 1.4), "bronze", at=pt + Vector((0, bracket / 2 + 0.7, 0))))
    return parts


# ---------------------------------------------------------------- east: stepped terrace tower

TIERS = [  # x_out foot/top, half width foot/top, z0, z1, band, windows
    ((158.0, 156.6), (25.5, 24.3), 61.5, 116.0, 88.0),
    ((150.0, 148.8), (21.5, 20.6), 115.5, 156.0, 128.0),
    ((143.0, 142.0), (17.5, 16.6), 155.5, 198.0, 170.0),
]


def build_terrace_tower(z_d):
    parts = []
    tiers = []
    for idx, (out, hy, z0, z1, band) in enumerate(TIERS):
        m = Mass(TOWER_IN, out, hy, (z0, z1), courses_profile(z0, z1, (band,), foot=0.8, crown=2.3), cell=6.0, name="tier",
                 corners={"se": ("round", 2.4, 2.2, 10), "ne": ("round", 2.4, 2.2, 10), "nw": ("chamfer", 0.8), "sw": ("chamfer", 0.8)})
        tiers.append(m)
        x1 = out[1]
        for face in ("s", "n"):
            if idx == 0:
                for u in (124.0, 145.0):
                    m.rib(face, u, 3.2, (1.6, 1.0), 0)
                for u in (117.5, 134.5, 150.5):
                    for z in (72.0, 94.0, 100.0):
                        parts += window(m, face, u, z)
            else:
                z_door = z0 + 0.5 + (z1 - z0) * 0.5
                parts += opening(m, face, 116.2, 119.8, z_door, z_door + 6.4, 3.0, back="basalt", surround=(0.6, 0.4), key=True, name="door")
                for u in ms.steps(126.0, x1 - 6.0, 6.0):
                    parts += window(m, face, u, z_door + 1.0)
                    parts += window(m, face, u, z1 - 14.5)
        e_windows = {0: (-6.0, 0.0, 6.0), 1: (-5.0, 0.0, 5.0), 2: (-6.0, 6.0)}[idx]
        for u in e_windows:
            for z in ((z1 - 16.0,) if idx else (z1 - 16.0, z1 - 24.0)):
                parts += window(m, "e", u, z)
        for u in {0: (-16.6, -11.4, 11.4, 16.6), 1: (-12.8, -9.2, 9.2, 12.8), 2: (-1.8, 1.8)}[idx]:
            m.line("e", u)
        w_windows = {0: [(-3.0, 72.0), (3.0, 72.0), (-3.0, 82.0), (3.0, 82.0), (-3.0, 98.0), (3.0, 98.0)],
                     1: [(-3.0, 120.0), (3.0, 120.0), (-3.0, 140.0), (3.0, 140.0)], 2: [(-8.0, 160.0), (8.0, 160.0), (-8.0, 184.0), (8.0, 184.0)]}[idx]
        for u, z in w_windows:
            parts += window(m, "w", u, z)
        if idx == 2:
            parts += opening(m, "w", -2.4, 2.4, z_d, z_d + 8.2, 5.0, back="basalt", surround=(0.8, 0.6), key=True, name="door")
        grid(m.build())
        masses.append((m, 1))
    # external stairs climbing each upper tier's faces to its door
    for idx in (1, 2):
        out, hy, z0, z1, _ = TIERS[idx]
        x1, ty = out[1], hy[0]
        ledge = TIERS[idx - 1][1][1] - ty
        z_door = z0 + 0.5 + (z1 - z0) * 0.5
        n = int((z_door - z0 - 0.5) / 0.55)
        run = (x1 - 2.0) - (TOWER_IN + 8.0)
        tread = run / n
        for s in (-1, 1):
            for k in range(n):
                top = z0 + 0.5 + (k + 1) * (z_door - z0 - 0.5) / n
                xa = x1 - 2.0 - (k + 1) * tread
                parts.append(cw.box((tread + 0.02, ledge - 0.9, 2.2), "alabaster", at=(xa + tread / 2, s * (ty + (ledge - 0.9) / 2 - 0.2), top - 1.1)))
            rise = (z_door - z0 - 0.5) / run
            x_lo, x_hi = TOWER_IN + 8.0, x1 - 2.0
            band = [(x_hi + 0.3, z0 + 0.5), (x_hi + 0.3, z0 + 1.7), (x_lo, z_door + 1.2), (x_lo, z_door + 0.2)]
            parts.append(cw.place(cw.prism(band, 0.6, "alabaster", name="rail"), at=(0, s * (ty + ledge - 1.25), 0)))
            for k in range(0, n, 5):
                xx = x_hi - k * tread
                zz = z0 + 0.5 + k * tread * rise
                parts.append(cw.box((0.5, 0.5, 1.3), "alabaster", at=(xx, s * (ty + ledge - 1.25), zz + 0.6)))
            parts.append(cw.box((7.0, ledge - 0.5, 0.8), "alabaster", at=(TOWER_IN + 4.2, s * (ty + (ledge - 0.5) / 2 - 0.1), z_door - 0.4)))
            parts += lantern((TOWER_IN + 7.4, s * (ty + 0.4), z_door + 7.8), 1.6, 0.8)
            parts.append(bracket((TOWER_IN + 7.4, s * ty, z_door + 8.6), (TOWER_IN + 7.4, s * (ty + 2.2), z_door + 8.6)))

    def buttress(x_face, z0, z1, reach, yc, width):
        """A stepped buttress: a sloped weathering, a set-back, a second slope up to the cornice."""
        h, knee = z1 - z0, x_face + reach * 0.45
        cols = sorted(set(ms.steps(x_face - 0.6, x_face + 1.6, 3.0) + ms.steps(x_face + 1.6, knee, 3.0) + ms.steps(knee + 0.05, x_face + reach, 3.0)))
        return ms.comb_slab(cols, lambda x: z0, lambda x: buttress_top(x, x_face, z0, z1, reach), yc - width / 2, yc + width / 2,
                            max(4, round(h / 6)), "alabaster", "buttress")

    for x_face, z0, z1, reach, ycs, width in BUTTRESSES:
        for yc in ycs:
            parts.append(buttress(x_face, z0, z1, reach, yc, width))
    parts += broken_storey()
    return parts


# the terrace tower's buttresses: (face x, foot, head, reach, centres across, width)
BUTTRESSES = ((157.2, 61.0, 108.0, 7.0, (-14.0, 14.0), 4.0), (149.4, 115.6, 150.0, 6.6, (-11.0, 11.0), 3.6), (142.5, 155.6, 192.0, 6.4, (0.0,), 3.6))


def buttress_top(x, x_face, z0, z1, reach):
    """A buttress's top at x: level to the cornice, a sloped weathering to the set-back, a second slope to the foot."""
    h, knee = z1 - z0, x_face + reach * 0.45
    if x <= x_face + 1.6:
        return z1
    if x < knee:
        return z1 - 1.0 + (x - x_face - 1.6) / (knee - x_face - 1.6) * (z0 + 0.62 * h - z1 + 1.0)
    return z0 + 0.55 * h + (x - knee) / (reach * 0.55) * (3.0 - 0.55 * h)


ZB = 197.5


def vault_ribs(x0, x1, y0, y1, th):
    """The broken storey's vault ribs springing from the north-east corner, broken a third of the way across:
    each rib's direction across the room and the points along its centre line."""
    xi = x1 - th
    corner = Vector((xi, y1 - th, ZB + 17.0))
    ribs = []
    for target in (Vector((x0 + th, y0 + th, 0)), Vector((x0 + th, y1 - th, 0)), Vector((xi, y0 + th, 0))):
        d = Vector((target.x - corner.x, target.y - corner.y, 0))
        span = d.length
        ribs.append((d, [corner + d * (0.5 - 0.5 * math.cos(a)) + Vector((0, 0, span * 0.3 * math.sin(a))) for a in [math.pi * i / 16 for i in range(7)]]))
    return ribs


def springers(x0, x1, y0, y1, th):
    """Centres of the springer stubs at the broken storey's other corners."""
    return [(x + (0.6 if x < 120 else -0.6), y + (0.6 if y < 0 else -0.6)) for x, y in ((x0 + th, y1 - th), (x1 - th, y0 + th))]


def broken_storey():
    """The fourth storey, broken by time along its block courses: the east and north walls still stand
    to full height around the inner stair, the south wall has cracked through and leans, the west is gone.
    """
    rng = random.Random(5)

    def courses(*counts):
        return [ZB + 1.25 * c for c in counts]

    x0, x1, y0, y1, th = 114.0, 136.5, -13.5, 13.5, 2.2
    # heights in 1.25 m courses; the north-east corner pier still stands its full height
    east = courses(8, 8, 9, 9, 10, 11, 11, 10, 12, 13, 14, 15, 15, 17, 34, 35, 36)
    north = courses(37, 36, 35, 22, 21, 21, 19, 17, 15, 13, 11, 9, 7, 6)
    west = courses(5, 5, 4, 4, 3, 3, 2, 2, 2, 3, 3, 2, 2, 3, 4, 4, 5)
    south_a = courses(5, 5, 4, 4, 5, 6, 6)
    south_b = courses(9, 10, 11, 11, 12, 12, 10)
    gaps_e = [(k, ZB + 5.0, ZB + 11.25) for k in (4, 8, 12)] + [(15, ZB + 25.0, ZB + 31.25)]
    gaps_n = [(k, ZB + 5.0, ZB + 11.25) for k in (2, 6)] + [(1, ZB + 25.0, ZB + 31.25)]
    parts = [
        ms.ruin_wall((x1, y0), (x1, y1), th, ZB, east, gaps=gaps_e, name="ruin_e"),
        ms.ruin_wall((x1, y1), (x0, y1), th, ZB, north, gaps=gaps_n, name="ruin_n"),
        ms.ruin_wall((x0, y1), (x0, y0), th, ZB, west, name="ruin_w"),
        ms.ruin_wall((x0, y0), (x0 + 7 * 1.6, y0), th, ZB, south_a, name="ruin_s"),
    ]
    split = x0 + 7 * 1.6 + 0.4
    lean = ms.ruin_wall((split, y0), (x1, y0), th, ZB, south_b, gaps=[(3, ZB + 5.0, ZB + 10.0)], name="ruin_s")
    lean.data.transform(Matrix.Translation((0, y0, ZB)) @ Matrix.Rotation(math.radians(2.6), 4, "X") @ Matrix.Translation((0, -y0, -ZB)))
    parts.append(lean)
    parts.append(slab_stack([(x0 - o, x1 + o, y0 - o, y1 + o, z) for o, z in ((0.0, ZB - 0.5), (0.9, ZB + 0.1), (0.9, ZB + 1.5), (0.0, ZB + 2.1))],
                            "alabaster", 0.5, "t4base"))
    # the inner stair, treads cantilevered from the standing walls, ending where the wall ends
    xi, yi = x1 - th, y0 + th
    z = ZB + 1.0
    for k in range(22):
        y = yi + 0.5 + k * 1.0
        parts.append(cw.box((2.6, 0.95, 0.4), "alabaster", at=(xi - 1.3, y, z)))
        z += 0.55
    for k in range(18):
        x = xi - 1.5 - k * 1.0
        block_k = int((x1 - x) / 1.6)
        if north[min(block_k, len(north) - 1)] < z + 3.0:
            break
        parts.append(cw.box((0.95, 2.6, 0.4), "alabaster", at=(x, y1 - th - 1.3, z)))
        z += 0.55
    # floor of the upper room, broken back to the east wall
    parts.append(cw.box((5.6, 20.0, 0.9), "alabaster", at=(xi - 2.8, 0.6, ZB + 20.6)))
    parts.append(cw.place(cw.box((3.4, 6.0, 0.9), "alabaster"), at=(xi - 6.8, 7.4, ZB + 20.6), rot=(0, 4, 0)))
    for d, pts in vault_ribs(x0, x1, y0, y1, th):
        side = d.normalized().cross(Vector((0, 0, 1)))
        parts.append(cw.sweep([(-0.55, -0.7), (0.55, -0.7), (0.55, 0.7), (-0.55, 0.7)], pts, "alabaster", up=tuple(side), name="vault"))
    for x, y in springers(x0, x1, y0, y1, th):
        parts.append(cw.place(cw.box((1.6, 1.6, 2.4), "alabaster", bevel_width=0.1, segments=1), at=(x, y, ZB + 21.6)))
    # what fell: dressed blocks on the roof below and on the terrace edge
    for k in range(12):
        s = rng.uniform(1.4, 2.4)
        if k % 3 == 0:  # east ledge of the roof below
            x, y, z = rng.uniform(138.2, 141.0), rng.uniform(-12.0, 12.0), ZB + 0.5
        elif k % 3 == 1:  # side ledges
            x, y, z = rng.uniform(117.0, 140.0), rng.choice((-1, 1)) * rng.uniform(14.8, 15.8), ZB + 0.5
        else:  # inside the broken room
            x, y, z = rng.uniform(117.5, 131.0), rng.uniform(-10.0, 8.0), ZB + 2.1
        parts.append(ashlar((s * 1.8, s, s * 0.85), (x, y, z + s * 0.4), (rng.uniform(-12, 12), rng.uniform(-12, 12), rng.uniform(0, 90))))
    return parts


CORNICE_PIECE = ((174.0, 8.0, 1.0), (6, -18, 72))  # where the fallen cornice length lies, and how it is turned
DRUM_PIECES = (((177.0, -4.0, 0.9), (88, 0, 20)), ((169.5, 39.0, FOOT_TOP + 1.4), (90, 4, -35)))


def build_debris():
    """Masonry that fell to the east footing: dressed blocks, a cornice length and two column drums."""
    rng = random.Random(9)
    parts = []
    for x, y, z, s in ((166.0, -39.5, FOOT_TOP, 2.4), (170.0, -36.0, FOOT_TOP, 2.0), (158.0, 40.6, FOOT_TOP, 2.2), (174.5, 30.0, 1.2, 2.6),
                       (171.0, -18.0, FOOT_TOP, 1.8)):
        parts.append(ashlar((s * 1.9, s, s * 0.9), (x, y, z + s * 0.4), (rng.uniform(-14, 14), rng.uniform(-14, 14), rng.uniform(0, 90))))
    cornice = [(0, 0), (3.0, 0), (3.0, 0.6), (2.4, 1.1), (1.8, 1.6), (1.2, 2.2), (0, 2.2)]
    piece = cw.prism(cornice, 7.0, "alabaster", bevel_width=0.08, name="cornice_piece")
    parts.append(cw.place(piece, at=CORNICE_PIECE[0], rot=CORNICE_PIECE[1]))
    for at, rot in DRUM_PIECES:
        drum = cw.fluted_column(1.6, 2.6, "alabaster", flutes=14, depth=0.08, entasis=0.0, rows=1, per_flute=4, name="drum_piece")
        cw.place(drum, at=(0, 0, -1.3))
        parts.append(cw.place(drum, at=at, rot=rot))
    return parts


# ---------------------------------------------------------------- orrery


def ring_sec(w, h, c=0.3):
    w, h = w / 2, h / 2
    return [(-w, -h + c), (-w + c, -h), (w - c, -h), (w, -h + c), (w, h - c), (w - c, h), (-w + c, h), (-w, h - c)]


def orrery_ring(radius, w, h, ticks, segments):
    parts = [cw.ring(radius, ring_sec(w, h), "bronze", segments=segments, name="oring"),
             cw.ring(radius - w / 2 - 0.25, [(-0.35, -h * 0.3), (0.35, -h * 0.3), (0.35, h * 0.3), (-0.35, h * 0.3)], "brass", segments=segments, name="oring")]
    for side in (-1, 1):
        parts.append(cw.ring(radius + w * 0.15, [(-0.22, side * (h / 2 - 0.1)), (0.22, side * (h / 2 - 0.1)),
                                                 (0.22, side * (h / 2 + 0.3)), (-0.22, side * (h / 2 + 0.3))], "glow", segments=segments))
    for i in range(ticks):
        long = i % 6 == 0
        t = cw.box((1.4 if long else 0.8, 0.22, h + 0.5), "brass", at=(radius + w / 2 + (0.6 if long else 0.3), 0, 0))
        parts.append(cw.place(t, rot=(0, 0, 360 * i / ticks)))
    return parts


def engraved(radius, h, segments):
    """Fine brass lines inlaid on both faces of a ring."""
    return [cw.ring(radius, [(-0.12, s * h / 2 - 0.06), (0.12, s * h / 2 - 0.06), (0.12, s * h / 2 + 0.08), (-0.12, s * h / 2 + 0.08)],
                    "brass", segments=segments, name="engraving") for s in (-1, 1)]


def counterweight(radius, angle, size):
    """An arm and a lens-shaped weight balancing a planet across its ring."""
    tip = Vector((radius * math.cos(angle), radius * math.sin(angle), 0))
    hub = tip * ((radius - size * 2.6) / radius)
    bob = cw.lathe([(0, -size * 0.45), (size * 0.8, -size * 0.3), (size, 0), (size * 0.8, size * 0.3), (0, size * 0.45)], "bronze", segments=12)
    return [rod(tip, hub, size * 0.16, "bronze", sides=6), cw.place(bob, at=hub)]


def build_orrery():
    c = Vector((0, 0, ORRERY_Z))
    a = orrery_ring(34.0, 2.8, 1.8, 72, 112) + engraved(33.2, 1.8, 96)
    for p in a:
        cw.place(p, rot=(90, 0, 0))
    for zc in (34.0, -34.0):
        hub = cw.lathe([(0, -2.4), (1.6, -2.4), (2.4, -1.4), (2.4, 1.4), (1.6, 2.4), (0, 2.4)], "bronze", segments=16)
        a.append(cw.place(hub, at=(0, 0, zc)))
    a.append(cw.lathe([(0, -37.0), (0.8, -36.4), (1.5, -35.2), (1.2, -34.0), (0, -34.0)], "brass", segments=12))
    node_a = cw.join(a, "spin_orrery_a")
    node_a.location = c
    cw.spin(node_a, 0.03)

    b = orrery_ring(25.0, 2.0, 1.4, 48, 96) + engraved(24.6, 1.4, 72)
    b.append(sphere(3.2, "ceramic", at=(25.0, 0, 0)))
    b.append(cw.place(cw.ring(5.0, ring_sec(1.4, 0.3, 0.1), "brass", segments=32), at=(25.0, 0, 0), rot=(18, 0, 0)))
    b.append(cw.place(cw.ring(6.2, ring_sec(0.5, 0.2, 0.05), "brass", segments=32), at=(25.0, 0, 0), rot=(18, 0, 0)))
    b.append(sphere(0.8, "brass", at=(25.0 + 6.2 * math.cos(1.0), 6.2 * math.sin(1.0) * math.cos(math.radians(18)), 6.2 * math.sin(1.0) * math.sin(math.radians(18))), segments=10, rings=5))
    b.append(sphere(1.6, "bronze", at=(25.0 * math.cos(3.6), 25.0 * math.sin(3.6), 0), segments=14, rings=7))
    b += counterweight(25.0, math.pi, 1.6)
    node_b = cw.join(b, "spin_orrery_b")
    node_b.location = c
    node_b.rotation_euler = (math.radians(23.4), 0, 0)
    cw.spin(node_b, 0.055)

    cc = orrery_ring(16.0, 1.5, 1.1, 36, 72)
    cc.append(sphere(2.1, "verdigris", at=(16.0, 0, 0), segments=16, rings=8))
    cc.append(sphere(0.9, "brass", at=(16.0 * math.cos(2.0), 16.0 * math.sin(2.0), 0), segments=10, rings=5))
    cc += counterweight(16.0, math.pi + 0.4, 1.1)
    node_c = cw.join(cc, "spin_orrery_c")
    node_c.location = c
    node_c.rotation_euler = (math.radians(-38), math.radians(24), 0)
    cw.spin(node_c, -0.09)

    d = [cw.ring(10.5, ring_sec(0.9, 0.7, 0.15), "bronze", segments=48, name="oring")] + engraved(10.5, 0.7, 40)
    d.append(sphere(1.25, "ceramic", at=(10.5, 0, 0), segments=12, rings=6))
    d.append(cw.place(cw.ring(2.3, ring_sec(0.35, 0.15, 0.05), "brass", segments=20), at=(10.5, 0, 0), rot=(0, 30, 0)))
    d += counterweight(10.5, math.pi, 0.8)
    node_d = cw.join(d, "spin_orrery_d")
    node_d.location = c
    node_d.rotation_euler = (math.radians(12), math.radians(-52), 0)
    cw.spin(node_d, 0.14)

    keep(sphere(6.5, "brass", at=c, segments=28, rings=14))
    keep(cw.place(cw.ring(6.4, [(0, -0.6), (0.5, -0.6), (0.5, 0.6), (0, 0.6)], "glow", segments=48), at=c))
    for k in range(8):
        ray = cw.place(cw.lathe([(0, 0), (0.7, 0), (0, 3.4)], "brass", segments=6), at=(0, 0, 6.2))
        keep(cw.place(cw.place(ray, rot=(0, 90, 45 * k + 22.5)), at=c))
    keep(rod((0, 0, ORRERY_Z + 6.0), (0, 0, 176.0), 0.8, "bronze", sides=10))
    for zc, r in ((ORRERY_Z + 36.6, 1.6), (166.5, 1.9), (171.0, 1.4)):
        keep(cw.lathe([(0, zc - 0.8), (r, zc - 0.6), (r, zc + 0.6), (0, zc + 0.8)], "bronze", segments=12))
    keep(cw.lathe([(0, 174.4), (4.5, 174.6), (8.5, 175.3), (11.2, 176.2), (12.2, 177.4), (12.2, 181.0), (0, 181.0)], "bronze", segments=40))
    for k in range(3):
        ang = TAU * k / 3 + 0.5
        keep(rod((9.0 * math.cos(ang), 9.0 * math.sin(ang), 175.2), (0, 0, 166.5), 0.35, "bronze", sides=6))
    return [node_a, node_b, node_c, node_d]


# ---------------------------------------------------------------- colliders


def collide_planet(at, radius, mover):
    cw.collide_capsule(tuple(at), tuple(at), radius, mover=mover)


def collide_orrery():
    """Each ring in its own turning frame with its planet and counterweight; the sun, its rays and the plumb fixed."""
    cw.collide_ring((0, 0, 0), (0, 1, 0), 34.6, 1.8, mover="spin_orrery_a")
    for z in (34.0, -34.0):
        collide_planet((0, 0, z), 2.5, "spin_orrery_a")
    cw.collide_cone((0, 0, -35.0), (0, 0, -36.4), 1.5, 0.6, mover="spin_orrery_a")
    for key, radius, w, planet, moon, weight in (("b", 25.0, 2.0, 3.2, (3.6, 1.6), 1.6), ("c", 16.0, 1.5, 2.1, (2.0, 0.9), 1.1),
                                                 ("d", 10.5, 0.9, 1.25, None, 0.8)):
        mover = f"spin_orrery_{key}"
        cw.collide_ring((0, 0, 0), (0, 0, 1), radius + 0.3, w * 0.65, mover=mover)
        collide_planet((radius, 0, 0), planet + 0.1, mover)
        if moon:
            collide_planet((radius * math.cos(moon[0]), radius * math.sin(moon[0]), 0), moon[1] + 0.1, mover)
        turn = math.pi + (0.4 if key == "c" else 0.0)
        collide_planet(((radius - weight * 2.6) * math.cos(turn), (radius - weight * 2.6) * math.sin(turn), 0), weight, mover)
    tilt = math.radians(18)
    cw.collide_ring((25.0, 0, 0), (0, -math.sin(tilt), math.cos(tilt)), 5.6, 0.85, mover="spin_orrery_b")
    c = Vector((0, 0, ORRERY_Z))
    collide_planet(c, 6.6, None)
    for k in range(8):
        ray = Vector((math.cos(math.radians(45 * k + 22.5)), math.sin(math.radians(45 * k + 22.5)), 0))
        cw.collide_capsule(tuple(c + ray * 6.6), tuple(c + ray * 9.0), 0.6)
    cw.collide_capsule(tuple(c + Vector((0, 0, 6.0))), (0, 0, 176.0), 0.9)
    cw.collide_ring((0, 0, 178.4), (0, 0, 1), 8.6, 3.6)
    cw.collide_ring((0, 0, 177.0), (0, 0, 1), 2.6, 2.6)
    for k in range(3):
        ang = TAU * k / 3 + 0.5
        cw.collide_capsule((9.0 * math.cos(ang), 9.0 * math.sin(ang), 175.2), (0, 0, 166.5), 0.5)


def collide_box_in(turn, local_lo, local_hi):
    """A box spanning local_lo to local_hi in the frame `turn`."""
    lo, hi = Vector(local_lo), Vector(local_hi)
    cw.collide_box(tuple(turn @ ((lo + hi) / 2)), tuple(hi - lo), rotation=turn)


def collide_ring(th_s):
    """The arch ring in steps along its curve, each a box in the ring's own frame from soffit to extrados, with the
    walkway and its parapets standing on the extrados over the stretch it climbs."""
    steps = 24
    th0, th1 = -0.036, math.pi + 0.036
    for k in range(steps):
        ta, tb = th0 + (th1 - th0) * k / steps, th0 + (th1 - th0) * (k + 1) / steps
        tm = (ta + tb) / 2
        turn = Matrix((arc_tangent(tm), (0, 1, 0), arc_normal(tm))).transposed()
        # the faces step out from the soffit to the extrados lip
        layers = [((lambda th: (0.0, 11.2)), 23.5), ((lambda th: (11.2, thick(th) + 0.3)), 24.6)]
        if th_s - 0.05 < tm < math.pi - th_s + 0.05:
            layers.append(((lambda th: (thick(th) - 0.5, thick(th) + 2.0)), 6.9))
        for n_of, half in layers:
            local = [turn.transposed() @ at(th, n) for th in (ta, tm, tb) for n in n_of(th)]
            lo = Vector([min(q[i] for q in local) for i in range(3)])
            hi = Vector([max(q[i] for q in local) for i in range(3)])
            lo.y, hi.y = -half, half
            collide_box_in(turn, lo, hi)
    # the keystone and its bronze disc proud of each face at the crown
    crown = Matrix((arc_tangent(math.pi / 2), (0, 1, 0), arc_normal(math.pi / 2))).transposed()
    t = thick(math.pi / 2)
    for sy in (-1, 1):
        lo, hi = Vector((-5.8, 23.5, -1.6)), Vector((5.8, 26.9, t + 1.8))
        if sy < 0:
            lo.y, hi.y = -hi.y, -lo.y
        collide_box_in(crown, crown.transposed() @ arc_point(math.pi / 2) + lo, crown.transposed() @ arc_point(math.pi / 2) + hi)


def collide_quadrant(c, R, y, side):
    """A mural quadrant hung off a tower face: its limb and inner arc in short lengths, its spokes, the brass index
    arm standing proud of it and the hub."""
    out = math.copysign(1.0, y)

    def put(p, proud=0.0):
        return (side * p.x, y + out * proud, p.z)

    def spoke(deg, r):
        return c + Vector((math.cos(math.radians(deg)), 0, math.sin(math.radians(deg)))) * r

    for r, thick in ((R, 1.6), (R * 0.52, 0.8)):
        for k in range(6):
            cw.collide_capsule(put(spoke(-90 + 15 * k, r)), put(spoke(-75 + 15 * k, r)), thick)
    for deg in (0, -90, -45, -22.5, -67.5):
        cw.collide_capsule(put(c), put(spoke(deg, R)), 1.0)
    cw.collide_capsule(put(c, 1.6), put(spoke(-56, R + 2.5), 1.6), 1.0)
    cw.collide_capsule(put(c, -2.2), put(c, 2.4), 2.6)


def collide_fallen(lo, hi, at, rot):
    """A box from `lo` to `hi` in a piece's own space, set down at `at` and turned by `rot` as cw.place turns it."""
    turn = Euler([math.radians(a) for a in rot]).to_matrix()
    lo, hi = Vector(lo), Vector(hi)
    cw.collide_box(tuple(Vector(at) + turn @ ((lo + hi) / 2)), tuple(hi - lo), rotation=turn)


def collide_debris():
    for size, at, rot in fallen:
        collide_fallen([-k / 2 for k in size], [k / 2 for k in size], at, rot)
    at, rot = CORNICE_PIECE
    collide_fallen((0, -3.5, 0), (3.0, 3.5, 1.1), at, rot)
    collide_fallen((0, -3.5, 1.1), (1.8, 3.5, 2.2), at, rot)
    for at, rot in DRUM_PIECES:
        axis = Euler([math.radians(a) for a in rot]).to_matrix() @ Vector((0, 0, 1))
        cw.collide_drum(at, tuple(axis), 1.6, 1.3)


def collide_footing(sx):
    """The basalt platforms under one pier, with their ghats and quay stairs stepping down to the water in pairs."""
    x0, x1, hy = 81.5, 172.5, 41.0
    cw.collide_box((sx * 127.25, 0, -6.4), (97.5, 89.2, 15.2))
    cw.collide_box((sx * (x0 + x1) / 2, 0, (0.8 + FOOT_TOP) / 2), (x1 - x0 + 0.9, 2 * hy + 0.9, FOOT_TOP - 0.8))
    for s in (-1, 1):
        for k in range(0, 8, 2):
            top, y_out = FOOT_TOP - (k + 1) * 0.55, hy + 0.45 + (k + 2) * 0.45
            cw.collide_box((sx * (x0 + x1) / 2, s * (hy + y_out) / 2, (top + 1.2) / 2), (x1 - x0, y_out - hy, top - 1.2))
        for k in range(0, 9, 3):
            top, y_in = FOOT_TOP - (k + 1) * 0.5, 6.5 + k * 0.5
            cw.collide_box((sx * (x0 - 1.15), s * (y_in + 0.75), (top + 1.2) / 2), (2.5, 1.5, top - 1.2))


def collide_ruin(p0, p1, thickness, z0, tops, group=3, step=2.5):
    """A broken wall in lengths of up to a few blocks whose tops stay within `step` of each other, each as high as
    its tallest block."""
    p0, p1 = Vector((p0[0], p0[1], 0)), Vector((p1[0], p1[1], 0))
    along = (p1 - p0) / len(tops)
    inward = Vector((-along.y, along.x, 0)).normalized() * thickness
    yaw = math.degrees(math.atan2(along.y, along.x))
    k = 0
    while k < len(tops):
        n = 1
        while n < group and k + n < len(tops) and abs(tops[k + n] - tops[k]) <= step:
            n += 1
        mid = p0 + along * (k + n / 2) + inward / 2
        top = max(tops[k:k + n])
        cw.collide_box((mid.x, mid.y, (z0 + top) / 2), (along.length * n, thickness, top - z0), yaw=yaw)
        k += n


def collide_keeper(x, y, facing):
    """A keeper on its pedestal at the pier foot: the drum, the robe and mantle as a round cone, the hood."""
    cw.collide_drum((x, y, FOOT_TOP + 0.98), (0, 0, 1), 3.0, 0.98)
    back = Vector((0, facing * 0.35, 0))
    cw.collide_cone(tuple(Vector((x, y, FOOT_TOP + 4.2)) + back), tuple(Vector((x, y, FOOT_TOP + 11.6)) + back), 2.3, 1.9)
    cw.collide_capsule((x, y + facing * 0.55, FOOT_TOP + 12.6), (x, y + facing * 0.55, FOOT_TOP + 13.2), 0.9)


def colliders(z_d, land, th_s):
    collide_orrery()
    collide_ring(th_s)
    for x, y, facing in statues:
        for sx in (-1, 1):
            collide_keeper(sx * x, y, facing)
    collide_debris()
    for m, side in masses:
        m.collide(side, open_to=("lancet", "water_door"))
    cw.collide_drum((0, 0, (205.4 + TERRACE_Z) / 2), (0, 0, 1), 18.4, (TERRACE_Z - 205.4) / 2)
    for sx in (-1, 1):
        collide_footing(sx)
        cw.collide_box((sx * (land.x + 0.5), 0, land.z + 0.6 - 2.5), (10.0, 14.6, 5.0))
        for sy in (-1, 1):  # the stair turrets on the pier corners
            cw.collide_cone((sx * 158.5, sy * 28.5, 64.0), (sx * 158.5, sy * 28.5, 78.0), 4.6, 3.0)
    # the observatory, west: drum, dome, telescope, corner pavilions, catwalk and quadrants
    o = next(m for m, _ in masses if m.name == "tower")
    cx = -(TOWER_IN + o.xo(TOWER_TOP)) / 2
    cw.collide_drum((cx, 0, TOWER_TOP + 6.55), (0, 0, 1), 18.9, 7.05)
    cw.collide_capsule((cx, 0, TOWER_TOP + 13.4), (cx, 0, TOWER_TOP + 13.4), 17.6)
    pivot = Vector((cx, 0, TOWER_TOP + 15.4))
    aim = Vector((math.sin(math.radians(38)), 0, math.cos(math.radians(38))))
    cw.collide_capsule(tuple(pivot - aim * 9.0), tuple(pivot + aim * 29.0), 2.6)
    for key in ms.PAIR:
        c = o.corner(key, TOWER_TOP)
        cw.collide_capsule((-c.x, c.y, TOWER_TOP + 1.0), (-c.x, c.y, TOWER_TOP + 5.0), 2.9)
    reach = o.outset(141.3) + 2.5
    cw.collide_box((-(TOWER_IN + o.xo(141.3)) / 2, 0, 141.3), (o.xo(141.3) - TOWER_IN + 2 * reach, 2 * (o.yh(141.3) + reach), 1.8))
    for sy in (-1, 1):
        collide_quadrant(Vector((TOWER_IN + 6.0, 0.0, 178.0)), 34.0, sy * (o.yh(160.0) + 1.5), -1)
    # the terrace tower, east: buttresses, ledge stairs and the broken top storey
    for x_face, z0, z1, reach, ycs, width in BUTTRESSES:
        # in columns, each as tall as the buttress is on average across it, so both weathering slopes are followed
        cols = sorted(set(ms.steps(x_face - 0.6, x_face + 1.6, 3.0) + ms.steps(x_face + 1.6, x_face + reach * 0.45, 1.3)
                          + ms.steps(x_face + reach * 0.45, x_face + reach, 1.3)))
        for a, b in zip(cols, cols[1:]):
            top = sum(buttress_top(a + (b - a) * (i + 0.5) / 6, x_face, z0, z1, reach) for i in range(6)) / 6
            for yc in ycs:
                cw.collide_box(((a + b) / 2, yc, (z0 + top) / 2), (b - a, width, top - z0))
    for idx in (1, 2):
        out, hy, z0, z1, _ = TIERS[idx]
        ledge = TIERS[idx - 1][1][1] - hy[0]
        z_door = z0 + 0.5 + (z1 - z0) * 0.5
        low, high = Vector((out[1] - 2.0, 0, z0 + 0.5)), Vector((TOWER_IN + 8.0, 0, z_door))
        slope = high - low
        turn = Matrix.Rotation(math.atan2(slope.z, -slope.x), 3, "Y")
        for s in (-1, 1):
            mid = (low + high) / 2 + Vector((0, s * (hy[0] + ledge / 2 - 0.4), 0))
            cw.collide_box(tuple(mid), (slope.length + 1.0, ledge - 0.4, 3.4), rotation=turn)
    x0, x1, y0, y1, th = 114.0, 136.5, -13.5, 13.5, 2.2

    def course(*counts):
        return [ZB + 1.25 * c for c in counts]

    cw.collide_box(((x0 + x1) / 2, 0, ZB + 0.8), (x1 - x0 + 1.8, y1 - y0 + 1.8, 2.6))
    collide_ruin((x1, y0), (x1, y1), th, ZB, course(8, 8, 9, 9, 10, 11, 11, 10, 12, 13, 14, 15, 15, 17, 34, 35, 36))
    collide_ruin((x1, y1), (x0, y1), th, ZB, course(37, 36, 35, 22, 21, 21, 19, 17, 15, 13, 11, 9, 7, 6))
    collide_ruin((x0, y1), (x0, y0), th, ZB, course(5, 5, 4, 4, 3, 3, 2, 2, 2, 3, 3, 2, 2, 3, 4, 4, 5))
    collide_ruin((x0, y0), (x0 + 7 * 1.6, y0), th, ZB, course(5, 5, 4, 4, 5, 6, 6))
    collide_ruin((x0 + 7 * 1.6 + 0.4, y0), (x1, y0), th, ZB, course(9, 10, 11, 11, 12, 12, 10))
    cw.collide_box((x1 - th - 2.8, 0.6, ZB + 20.6), (5.6, 20.0, 0.9))
    for _, pts in vault_ribs(x0, x1, y0, y1, th):
        for a, b in zip(pts, pts[1:]):
            cw.collide_capsule(tuple(a), tuple(b), 0.8)
    for x, y in springers(x0, x1, y0, y1, th):
        cw.collide_box((x, y, ZB + 21.6), (1.6, 1.6, 2.4))
    # flying bridges from the haunch landings to the tower doors, in lengths that follow the arched soffit
    for side, xa, xb, soffit, y0, y1, deck in spans:
        cuts = ms.steps(xa, xb, 3.0)
        for a, b in zip(cuts, cuts[1:]):
            low = sum(soffit(a + (b - a) * (i + 0.5) / 4) for i in range(4)) / 4
            cw.collide_box((side * (a + b) / 2, (y0 + y1) / 2, (low + deck + 1.5) / 2), (b - a, y1 - y0 + 0.4, deck + 1.5 - low))


# ---------------------------------------------------------------- assemble

build_ring()
build_crown()
th_s, z_d, land = build_walkway()
keep(*mirrored(build_bridge(z_d, land.x, broken=False, side=-1)))
keep(*build_bridge(z_d, land.x, broken=True, side=1))
statue = keeper()
mark = len(grids)
east_pier = build_footing() + build_pylon(statue)
cw.delete(statue)
grids.extend([cw.mirror_x(g) for g in grids[mark:]])
for p in east_pier:
    keep(p, cw.mirror_x(p))
mark = len(grids)
west = build_observatory(z_d)
tower = grids[mark:]
del grids[mark:]
grids.extend(mirrored(tower))
keep(*mirrored(west))
keep(*build_terrace_tower(z_d))
keep(*build_debris())
spinners = build_orrery()

stone = cw.join(grids, "stone")
trims = [o for o in static if o.name.startswith("trim")]
rest = [o for o in static if not o.name.startswith("trim")]
trim = cw.join(trims, "trim")
arch = cw.join(rest, "observatory_arch")
cw.socket("relay", (0, 0, TERRACE_Z))
colliders(z_d, land, th_s)
cw.finish([stone], max_edge=None, ao_distance=20.0, ao_samples=40, unseen=[trim])
cw.finish([arch, trim, *spinners], max_edge=14.0, ao_distance=20.0, ao_samples=40)
arch = cw.join([arch, trim, stone], "observatory_arch")
print(f"ARCH landing z={z_d:.2f} landing x={land.x:.2f} theta_s={math.degrees(th_s):.1f}")
cw.export("r1-observatory-arch")
