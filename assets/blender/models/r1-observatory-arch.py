"""Realm 1, The Glass Meridian: the observatory arch, title image and journey start.

A ribbed, coffered arch ring spans X between two unequal battered pylons: the west one
carries a domed observatory with a telescope and mural quadrants, the east one a stepped,
buttressed terrace tower whose top has fallen. A bronze orrery hangs under the crown; a
round landing terrace sits on the crown at z = 214. Traffic runs along Y.
"""

import math
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import cwlib as cw  # noqa: E402

import bpy  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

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

static = []
masses = set()  # carved stone that wants a denser finish so occlusion does not smear


def keep(*objs):
    static.extend(o for o in objs if o)


def mass(*objs):
    masses.update(o.name for o in objs)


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


def arch_loft(section, th0, th1, steps, mat, name):
    rings = []
    for i in range(steps + 1):
        th = th0 + (th1 - th0) * i / steps
        rings.append([tuple(at(th, n, y)) for n, y in section(th)])
    return cw.loft(rings, mat, name=name)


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


def battered(x_in, out0, out1, hy0, hy1, z0, z1, profile, mat, chamfer=0.8, name="pylon"):
    """East-side mass with a plumb inner face at x_in and outer/front faces leaning in as they rise.

    `profile` is [(outset, z)]; out/hy interpolate between z0 and z1.
    """
    rings = []
    for off, z in profile:
        f = min(1.0, max(0.0, (z - z0) / (z1 - z0)))
        xo, hy = out0 + (out1 - out0) * f, hy0 + (hy1 - hy0) * f
        rings.append((x_in - off, xo + off, -hy - off, hy + off, z))
    return slab_stack(rings, mat, chamfer, name)


def courses(z0, z1, bands, cornice=True, base=True):
    prof = [(0.8, z0), (0.8, z0 + 2.0), (0.0, z0 + 2.7)] if base else [(0.0, z0)]
    for zc in bands:
        prof += [(0.0, zc - 1.0), (0.5, zc - 0.6), (0.5, zc + 0.6), (0.0, zc + 1.0)]
    if cornice:
        prof += [(0.0, z1 - 6.0), (0.15, z1 - 4.6), (0.5, z1 - 3.6), (1.0, z1 - 2.9), (1.7, z1 - 2.4), (2.4, z1 - 2.1),
                 (2.4, z1 - 1.2), (1.0, z1 - 1.0), (1.0, z1)]
    else:
        prof += [(0.0, z1)]
    return prof


def arch_outline(width, height, segs=10):
    r = width / 2
    pts = [(r, 0.0), (r, height - r)]
    pts += [(r * math.cos(math.pi * i / segs), height - r + r * math.sin(math.pi * i / segs)) for i in range(1, segs)]
    return pts + [(-r, height - r), (-r, 0.0)]


def rect_outline(width, height):
    return [(width / 2, 0.0), (width / 2, height), (-width / 2, height), (-width / 2, 0.0)]


def hole(outline, depth, at, face, inward, tilt=0.0, lead=1.0):
    """Cutter for an opening whose outline stands on `at`, recessed `depth` into a wall.

    `face` is 'x' or 'y' (the wall normal axis), `inward` the sign pointing into the wall,
    `tilt` the wall's batter in degrees (the wall leans back into itself as it rises).
    """
    local_in = inward if face == "y" else -inward
    obj = cw.prism(outline, depth + lead, "alabaster", name="cut")
    cw.place(obj, at=(0, local_in * (depth - lead) / 2, 0))
    cw.place(obj, rot=(-local_in * tilt, 0, 0))
    if face == "x":
        cw.place(obj, rot=(0, 0, 90))
    return cw.place(obj, at=at)


def frame(outline_outer, outline_inner, proud, at, face, outward):
    obj = cw.prism(outline_outer + outline_inner[::-1], proud + 0.6, "alabaster", name="frame")
    local_out = outward if face == "y" else -outward
    cw.place(obj, at=(0, local_out * (proud / 2 - 0.3), 0))
    if face == "x":
        cw.place(obj, rot=(0, 0, 90))
    return cw.place(obj, at=at)


def carve(target, cutters):
    cutters = [c for c in cutters if c]
    if not cutters:
        return target
    coll = bpy.data.collections.new("cutters")
    bpy.context.scene.collection.children.link(coll)
    for c in cutters:
        for owner in list(c.users_collection):
            owner.objects.unlink(c)
        coll.objects.link(c)
    cw._apply(target, "BOOLEAN", operation="DIFFERENCE", solver="EXACT", operand_type="COLLECTION", collection=coll)
    cw.delete(*cutters)
    bpy.data.collections.remove(coll)
    return target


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


def chunk(size, at, rot, mat="alabaster"):
    return cw.place(cw.box(size, mat, bevel_width=min(size) * 0.08, segments=1), at=at, rot=rot)


# ---------------------------------------------------------------- arch ring


def ring_section(th):
    t = thick(th)
    half = [
        (SOFFIT, -19.0), (0.5, -19.0), (0.0, -19.5), (0.0, -22.1), (0.5, -22.6),
        (1.0, -23.2), (1.9, -23.45), (2.7, -23.15), (3.1, -22.6), (8.8, -22.6),
        (9.0, -23.0), (9.8, -23.35), (10.8, -23.6), (11.2, -24.0),
        (t - 2.6, -24.0), (t - 2.3, -24.5), (t - 1.4, -24.9), (t - 0.5, -25.1), (t, -24.6),
    ]
    return half + [(n, -y) for n, y in reversed(half)]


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
    body = arch_loft(ring_section, -0.036, math.pi + 0.036, 144, "alabaster", "ring")
    bite = cw.place(cw.box((9, 7, 6), "alabaster", bevel_width=0.6, segments=1), at=at(0.62, thick(0.62) - 0.8, -24.5), rot=(18, 30, 12))
    carve(body, [bite])
    keep(body)

    for y in (-9.5, 0.0, 9.5):
        sec = [(2.9, y - 0.9), (0.75, y - 0.9), (0.35, y - 0.5), (0.35, y + 0.5), (0.75, y + 0.9), (2.9, y + 0.9)]
        keep(arch_loft(lambda th, s=sec: s, -0.02, math.pi + 0.02, 120, "alabaster", "rib"))
    keep(arch_loft(lambda th: [(0.45, -0.32), (0.0, -0.32), (0.0, 0.32), (0.45, 0.32)], 0.0, math.pi, 120, "glow", "spine"))

    s_a, count = s_of(0.03), 36
    step = (ARC - 2 * s_a) / count
    rib_sec = [(-0.9, 2.9), (-0.9, 0.0), (-0.55, -0.4), (0.55, -0.4), (0.9, 0.0), (0.9, 2.9)]
    for k in range(count + 1):
        rib = cw.loft([[(s, y, n) for s, n in rib_sec] for y in (-22.0, 22.0)], "alabaster", name="xrib")
        keep(to_arch(rib, th_of(s_a + k * step)))
    bands = [(-19.0, -10.4), (-8.6, -0.9), (0.9, 8.6), (10.4, 19.0)]
    hs = step / 2 - 0.9
    for k in range(count):
        th = th_of(s_a + (k + 0.5) * step)
        for y0, y1 in bands:
            keep(to_arch(coffer_frame(-hs - 0.3, hs + 0.3, y0 - 0.3, y1 + 0.3, 1.15, 1.5, 2.9), th))
            boss = cw.lathe([(0, 1.6), (1.0, 1.75), (1.4, 2.2), (1.4, 2.95), (0, 2.95)], "bronze", segments=6, name="boss")
            keep(to_arch(cw.place(boss, at=(0, (y0 + y1) / 2, 0)), th))

    for side in (-1, 1):
        face = []
        # astrolabe limb: a glowing zero circle with graduations every 2.5 degrees
        face.append(arch_loft(lambda th: [(3.3, -22.5), (3.3, -22.95), (3.75, -22.95), (3.75, -22.5)], -0.02, math.pi + 0.02, 120, "glow", "zero"))
        for i in range(73):
            th = math.radians(2.5 * i)
            if arc_point(th).z < 64:
                continue
            major, mid = i % 6 == 0, i % 2 == 0
            n0, w = (4.0, 0.42) if major else (5.4, 0.28) if mid else (6.6, 0.2)
            face.append(lbox(-w, w, -23.05, -22.5, n0, 8.6, "brass", th, "tick"))
        # bronze voussoir straps on the hour lines
        for k in range(1, 12):
            th = math.radians(15 * k)
            if k == 6 or arc_point(th).z < 70:
                continue
            face.append(lwedge(1.1, 1.6, -24.75, -23.9, 11.3, thick(th) - 2.45, "bronze", th, "strap"))
            face.append(lwedge(1.5, 1.6, -25.6, -24.4, thick(th) - 1.6, thick(th) + 0.35, "bronze", th, "clasp"))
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
    ped = slab_stack([(-22 - o, 22 + o, -25.6 - o, 25.6 + o, z) for o, z in
                      ((0.7, 195.0), (0.7, 196.4), (0.0, 197.0), (0.0, 203.0), (0.5, 203.4), (1.0, 204.0), (1.0, 205.0), (0.0, 205.4))],
                     "alabaster", 0.6, "pedestal")
    prof = [(0, 204.8), (18.4, 204.8), (18.4, 206.4), (17.6, 207.0), (16.6, 207.6), (15.6, 208.2),
            (15.6, 210.6), (16.2, 211.0), (16.8, 211.7), (17.5, 212.3), (17.5, 213.1), (16.6, 213.6), (16.0, TERRACE_Z),
            (12.6, TERRACE_Z), (12.6, 213.4), (11.4, 213.4), (11.4, TERRACE_Z), (0, TERRACE_Z)]
    drum = cw.lathe(prof, "alabaster", segments=72, name="drum")
    for target in (ped, drum):
        carve(target, [cw.place(cw.prism(arch_outline(11.0, 8.6), 60, "alabaster", name="cut"), at=(0, 0, 199.0), rot=(0, 0, 90))])
    keep(ped, drum)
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
        keep(arch_loft(sec, th_s - 0.01, math.pi - th_s + 0.01, 90, "alabaster", "parapet"))
        for x in (land.x - 2.0, -land.x + 2.0):
            keep(cw.box((1.6, 1.6, 3.2), "alabaster", at=(x, side * 6.3, z_land + 1.0), bevel_width=0.15, segments=1))
    return th_s, z_land, land


def build_bridge(z_d, land_x, broken):
    """Flying bridge from the haunch landing (east side) to the tower door."""
    z_sp = z_d - 15.0
    table = [extrados(0.15 + 1.2 * i / 400) for i in range(401)]
    x_r = next(p.x for p in table if p.z >= z_sp)
    x_a, x_b = land_x - 1.0, TOWER_IN + 1.5
    crown_z = z_d - 2.8
    c, f = (TOWER_IN - x_r) / 2, crown_z - z_sp
    R = (c * c + f * f) / (2 * f)
    cx, cz = (TOWER_IN + x_r) / 2, crown_z - R
    a0, a1 = math.atan2(z_sp - cz, x_r - cx), math.atan2(z_sp - cz, TOWER_IN - cx)
    arc = [(cx + R * math.cos(a0 + (a1 - a0) * i / 16), cz + R * math.sin(a0 + (a1 - a0) * i / 16)) for i in range(17)]
    outline = [(x_b, z_d), (x_a, z_d), (x_a, z_d - 5.0), (x_r - 5.0, z_sp - 2.0)] + arc + [(x_b, z_sp - 1.0)]
    parts = [cw.prism(outline, 8.8, "alabaster", name="bridge")]
    parts.append(cw.box((x_b - x_a, 9.8, 0.8), "alabaster", at=((x_a + x_b) / 2, 0, z_d - 0.95)))
    for s in (-1, 1):
        parts.append(cw.box((x_b - x_a, 0.6, 1.3), "alabaster", at=((x_a + x_b) / 2, s * 4.0, z_d + 0.6)))
        parts.append(cw.box((x_b - x_a, 0.9, 0.3), "alabaster", at=((x_a + x_b) / 2, s * 4.0, z_d + 1.35)))
    if broken:
        jag = [(88.0, z_sp - 30), (95.0, z_sp - 30), (96.5, z_d - 9), (94.0, z_d - 6), (97.0, z_d - 3.5), (95.5, z_d), (97.5, z_d + 4),
               (89.5, z_d + 4), (91.5, z_d + 1), (88.5, z_d - 2.5), (90.0, z_d - 6.5), (87.0, z_d - 11)]
        for p in parts:
            carve(p, [cw.prism(jag, 20, "alabaster", name="cut")])
    return parts


# ---------------------------------------------------------------- footings and pylons


def build_footing():
    x0, x1 = 85.0, 162.0
    parts = [
        slab_stack([(x0 - 11, x1 + 12, -44, 44, -14.0), (x0 - 11, x1 + 12, -44, 44, -5.0)], "basalt", 1.0, "foot"),
        slab_stack([(x0 - 6.5, x1 + 8, -39, 39, -5.5), (x0 - 6.5, x1 + 8, -39, 39, 1.2)], "basalt", 1.0, "foot"),
        slab_stack([(x0 - 3.5, x1 + 4.5, -35.0, 35.0, 0.8), (x0 - 3.5, x1 + 4.5, -35.0, 35.0, 5.4),
                    (x0 - 3.9, x1 + 4.9, -35.4, 35.4, 5.4), (x0 - 3.9, x1 + 4.9, -35.4, 35.4, FOOT_TOP)], "basalt", 0.6, "foot"),
    ]
    for s in (-1, 1):  # ghats: long flights into the water on both faces
        for k in range(8):
            top = FOOT_TOP - (k + 1) * 0.55
            y_out = 35.4 + (k + 1) * 0.45
            parts.append(cw.box((x1 + 4.5 - (x0 - 3.5), y_out - 34.6, top - 0.6), "basalt",
                                at=((x0 - 3.5 + x1 + 4.5) / 2, s * (34.6 + y_out) / 2, (top + 0.6) / 2)))
    for s in (-1, 1):  # quay stairs on the channel side, flanking the door
        for k in range(9):
            top = FOOT_TOP - (k + 1) * 0.5
            parts.append(cw.box((2.5, 0.52, top - 0.6), "basalt", at=(x0 - 4.65, s * (6.5 + k * 0.5 + 0.25), (top + 0.6) / 2)))
    return parts


PYLON = dict(x_in=85.0, out0=163.0, out1=158.0, hy0=31.5, hy1=28.5, z0=6.0, z1=62.0)
PY_TILT_Y = math.degrees(math.atan((31.5 - 28.5) / 56.0))
PY_TILT_X = math.degrees(math.atan((163.0 - 158.0) / 56.0))


def pylon_face(z):
    f = (z - PYLON["z0"]) / (PYLON["z1"] - PYLON["z0"])
    return PYLON["out0"] + (PYLON["out1"] - PYLON["out0"]) * f, PYLON["hy0"] + (PYLON["hy1"] - PYLON["hy0"]) * f


def build_pylon():
    """East pier base: a battered pylon on a carved basalt plinth."""
    p = PYLON
    plinth = battered(p["x_in"], p["out0"], p["out1"], p["hy0"], p["hy1"], p["z0"], p["z1"],
                      [(1.5, 5.0), (1.5, 9.6), (1.0, 10.0), (1.0, 12.2), (0.5, 12.6), (0.5, 14.0)], "basalt", 0.9, "plinth")
    prof = [(0.0, 13.6), (0.0, 32.4), (0.55, 32.8), (0.55, 34.0), (0.0, 34.4), (0.0, 52.0), (0.2, 54.0), (0.6, 55.6), (1.2, 56.9),
            (2.0, 57.9), (3.0, 58.5), (3.0, 60.4), (1.2, 61.0), (1.2, 62.0)]
    body = battered(p["x_in"], p["out0"], p["out1"], p["hy0"], p["hy1"], p["z0"], p["z1"], prof, "alabaster", 0.9, "pylon")
    cx = 121.0

    def cuts():
        out = [hole(arch_outline(6.0, 10.5), 4.0, (p["x_in"], 0, FOOT_TOP + 0.2), "x", 1, lead=2.6)]
        for s in (-1, 1):
            face = pylon_face(14.6)[1]
            out.append(hole(arch_outline(15.0, 39.0), 1.6, (cx, s * face, 14.6), "y", -s, PY_TILT_Y))
            out.append(hole(arch_outline(11.0, 35.0), 4.6, (cx, s * face, 14.6), "y", -s, PY_TILT_Y))
            out.append(hole(arch_outline(4.6, 8.5), 7.5, (cx, s * pylon_face(6.2)[1], 6.2), "y", -s, PY_TILT_Y, lead=2.6))
            for u in (cx - 25.0, cx + 25.0):
                out.append(hole(rect_outline(0.9, 3.6), 2.5, (u, s * pylon_face(47.0)[1], 47.0), "y", -s, PY_TILT_Y))
        for v in (-4.5, 4.5):
            out.append(hole(rect_outline(0.9, 3.6), 2.5, (p["x_in"], v, 24.0), "x", 1))
        out.append(hole(arch_outline(9.0, 26.0), 2.4, (pylon_face(18.0)[0], 0, 18.0), "x", -1, PY_TILT_X))
        return out

    carve(plinth, cuts())
    carve(body, cuts())
    mass(plinth, body)
    parts = [plinth, body]
    for s in (-1, 1):
        face = pylon_face(33.0)[1]
        for k in range(5):
            parts.append(cw.box((0.5, 0.6, 9.0), "bronze", at=(cx - 4 + 2 * k, s * (face - 3.4), 39.0)))
        parts.append(cw.box((9.6, 0.6, 0.5), "bronze", at=(cx, s * (face - 3.4), 34.6)))
        parts.append(cw.box((4.0, 0.6, 0.3), "glow", at=(cx, s * (pylon_face(6.2)[1] - 3.0), FOOT_TOP + 0.2)))
    parts.append(cw.box((0.6, 4.8, 0.3), "glow", at=(p["x_in"] + 2.0, 0, FOOT_TOP + 0.2)))
    return parts


# ---------------------------------------------------------------- west: observatory tower (built east, mirrored)

OBS = dict(x_in=TOWER_IN, out0=158.0, out1=154.0, hy0=25.5, hy1=23.0, z0=61.5, z1=TOWER_TOP - 6.0)


def obs_face(z):
    f = min(1.0, max(0.0, (z - OBS["z0"]) / (OBS["z1"] - OBS["z0"])))
    return OBS["out0"] + (OBS["out1"] - OBS["out0"]) * f, OBS["hy0"] + (OBS["hy1"] - OBS["hy0"]) * f


def build_observatory(z_d):
    o = OBS
    top = TOWER_TOP
    tilt_y = math.degrees(math.atan((o["hy0"] - o["hy1"]) / (o["z1"] - o["z0"])))
    tilt_x = math.degrees(math.atan((o["out0"] - o["out1"]) / (o["z1"] - o["z0"])))
    body = battered(o["x_in"], o["out0"], o["out1"], o["hy0"], o["hy1"], o["z0"], o["z1"], courses(61.5, top, (100.0, 140.0)), "alabaster", 0.8, "tower")
    cuts = [hole(arch_outline(4.6, 8.0), 5.0, (TOWER_IN, 0, z_d), "x", 1)]
    for s in (-1, 1):
        for k, z in enumerate((70.0, 80.0, 90.0, 110.0, 120.0, 130.0)):
            cuts.append(hole(rect_outline(0.9, 3.8), 2.5, (TOWER_IN + 7.0 + 2.2 * (k % 3), s * obs_face(z)[1], z), "y", -s, tilt_y))
        cuts.append(hole(arch_outline(2.6, 12.0), 2.5, (146.0, s * obs_face(150.0)[1], 150.0), "y", -s, tilt_y))
    cuts.append(hole(arch_outline(13.0, 64.0), 3.0, (obs_face(104.0)[0], 0, 104.0), "x", -1, tilt_x))
    cuts.append(hole(arch_outline(3.0, 14.0), 6.0, (obs_face(112.0)[0] - 3.0, 0, 112.0), "x", -1, tilt_x))
    for v in (-9.0, 9.0):
        cuts.append(hole(rect_outline(0.9, 3.8), 2.5, (TOWER_IN, v, z_d + 2.0), "x", 1))
    carve(body, cuts)
    mass(body)
    parts = [body, frame(arch_outline(6.2, 8.8), arch_outline(4.6, 8.0), 0.6, (TOWER_IN, 0, z_d), "x", -1)]
    for s in (-1, 1):
        # pilasters framing each face, leaning with the batter
        for edge in ("in", "out"):
            rings = []
            for off, z in ((0.5, 64.0), (0.5, 65.4), (0.0, 66.0), (0.0, 182.6), (0.7, 183.2), (0.7, 184.6), (0.0, 185.0)):
                fx, fy = obs_face(z)
                x0, x1 = (TOWER_IN - 1.2, TOWER_IN + 4.8) if edge == "in" else (fx - 4.8, fx + 1.2)
                y0, y1 = fy - 1.0, fy + 1.2
                rings.append((x0 - off, x1 + off, y0, y1 + off, z))
            pil = slab_stack(rings, "alabaster", 0.4, "pilaster")
            if s < 0:
                cw.place(pil, scale=(1, -1, 1))
            parts.append(pil)
        # the meridian line: a graduated bronze strip running down the face
        um = (TOWER_IN + obs_face(100.0)[0]) / 2 + 6.0
        strip = []
        for z in (66.0, 138.0):
            fy = obs_face(z)[1]
            strip.append([(um - 1.3, fy - 0.3, z), (um + 1.3, fy - 0.3, z), (um + 1.3, fy + 0.5, z), (um - 1.3, fy + 0.5, z)])
        st = cw.loft(strip, "bronze", name="meridian")
        gl = cw.loft([[(um - 0.25, fy, z), (um + 0.25, fy, z), (um + 0.25, fy + 0.85, z), (um - 0.25, fy + 0.85, z)]
                      for z, fy in ((66.5, obs_face(66.5)[1]), (137.5, obs_face(137.5)[1]))], "glow", name="meridian")
        marks = []
        for k in range(36):
            z = 67.0 + 2.0 * k
            w = 2.4 if k % 5 == 0 else 1.2
            fy = obs_face(z)[1]
            marks.append(cw.box((w, 0.5, 0.3), "brass", at=(um + (1.3 + w / 2 - 0.2), fy + 0.6, z)))
        for part in [st, gl] + marks:
            if s < 0:
                cw.place(part, scale=(1, -1, 1))
            parts.append(part)
    face_x = obs_face(top)[0]
    hy = obs_face(top)[1]
    cx = (TOWER_IN + face_x) / 2
    for s in (-1, 1):
        parts.append(cw.box((face_x - TOWER_IN + 2.0, 1.0, 1.5), "alabaster", at=(cx, s * (hy + 0.5), top + 0.75)))
    for x in (TOWER_IN - 0.5, face_x + 0.5):
        parts.append(cw.box((1.0, 2 * hy + 2.0, 1.5), "alabaster", at=(x, 0, top + 0.75)))
    c = Vector((cx, 0.0, 0.0))
    drum = cw.lathe([(0, top - 0.5), (18.6, top - 0.5), (18.6, top + 1.0), (17.6, top + 1.6), (17.6, top + 11.2),
                     (18.3, top + 11.6), (18.9, top + 12.4), (18.9, top + 13.2), (18.0, top + 13.6), (0, top + 13.6)],
                    "alabaster", segments=64, name="drum")
    wins = [cw.place(cw.box((4.0, 1.2, 5.0), "alabaster", at=(18.0, 0, top + 4.0)), rot=(0, 0, 30 * i + 15)) for i in range(12)]
    carve(drum, wins)
    parts.append(cw.place(drum, at=c))
    for i in range(12):
        p = cw.box((0.9, 1.5, 9.4), "alabaster", at=(17.9, 0, top + 6.3))
        parts.append(cw.place(cw.place(p, rot=(0, 0, 30 * i)), at=c))
    base, R = top + 13.4, 17.6
    angles = list(range(0, 91, 6))
    outer = [(R * math.cos(math.radians(a)), base + R * 0.98 * math.sin(math.radians(a))) for a in angles]
    inner = [(r - 0.9 * math.cos(math.radians(a)), z - 0.9 * math.sin(math.radians(a))) for (r, z), a in zip(outer, angles)]
    prof = [(0, base + R * 0.98 - 0.9)] + inner[::-1][1:] + [(R - 0.9, base - 0.3), (R, base - 0.3)] + outer[:-1] + [(0, base + R * 0.98)]
    dome = cw.lathe(prof, "verdigris", segments=64, closed=True, name="dome")
    carve(dome, [cw.box((30.0, 6.4, 30.0), "alabaster", at=(-12.0, 0, base + 16.0))])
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
    rr = math.sqrt(R * R - 3.5 * 3.5)
    for s in (-1, 1):
        rail = cw.sweep([(0.1, -0.3), (-0.6, -0.3), (-0.6, 0.3), (0.1, 0.3)],
                        [(-rr * math.cos(math.radians(e)), s * 3.5, base + rr * 0.98 * math.sin(math.radians(e))) for e in range(0, 96, 6)],
                        "bronze", up=(0, 1, 0), name="rail")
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
    # mural quadrants on both faces
    for s in (-1, 1):
        wall = obs_face(160.0)[1]
        q = quadrant(Vector((TOWER_IN + 6.0, 0.0, 178.0)), 34.0, bracket=2.4)
        for part in q:
            cw.place(part, at=(0, -(wall + 2.0), 0))
            if s > 0:
                cw.place(part, scale=(1, -1, 1))
        parts += q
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


def build_terrace_tower(z_d):
    x_in = TOWER_IN
    tiers = [(158.0, 25.5, 61.5, 116.0, (90.0,)), (150.0, 21.5, 115.5, 156.0, (136.0,)), (143.0, 17.5, 155.5, 198.0, (176.0,))]
    parts = []
    for idx, (x1, ty, z0, z1, bands) in enumerate(tiers):
        body = slab_stack([(x_in - o, x1 + o, -ty - o, ty + o, z) for o, z in courses(z0, z1, bands)], "alabaster", 0.8, "tier")
        cuts = []
        for v in (-6.0, 0.0, 6.0):
            cuts.append(hole(rect_outline(0.9, 3.8), 2.5, (x1, v, z1 - 14.0), "x", -1))
        if idx == 0:
            for v in (-3.0, 3.0):
                for z in (72.0, 82.0, 98.0):
                    cuts.append(hole(rect_outline(0.9, 3.8), 2.5, (x_in, v, z), "x", 1))
            for s in (-1, 1):
                for u in (128.0, 134.0, 140.0, 146.0):
                    cuts.append(hole(rect_outline(0.9, 3.8), 2.5, (u, s * ty, 100.0), "y", -s))
        if idx == 2:
            cuts.append(hole(arch_outline(4.6, 8.0), 5.0, (x_in, 0, z_d), "x", 1))
        if idx > 0:
            for s in (-1, 1):
                cuts.append(hole(arch_outline(3.6, 6.4), 4.0, (x_in + 5.0, s * ty, z0 + 0.5 + (z1 - z0) * 0.5), "y", -s))
            for v in (-3.0, 3.0):
                cuts.append(hole(rect_outline(0.9, 3.8), 2.5, (x_in, v, z0 + 12.0), "x", 1))
        carve(body, cuts)
        mass(body)
        parts.append(body)
        if idx == 2:
            parts.append(frame(arch_outline(6.2, 8.8), arch_outline(4.6, 8.0), 0.6, (x_in, 0, z_d), "x", -1))
    # external stairs climbing each upper tier's faces to a door
    for idx in (1, 2):
        x1, ty, z0, z1, _ = tiers[idx]
        ledge = tiers[idx - 1][1] - ty
        z_door = z0 + 0.5 + (z1 - z0) * 0.5
        n = int((z_door - z0 - 0.5) / 0.55)
        run = (x1 - 2.0) - (x_in + 8.0)
        tread = run / n
        for s in (-1, 1):
            for k in range(n):
                top = z0 + 0.5 + (k + 1) * (z_door - z0 - 0.5) / n
                xa = x1 - 2.0 - (k + 1) * tread
                parts.append(cw.box((tread + 0.02, ledge - 0.7, 2.2), "alabaster",
                                    at=(xa + tread / 2, s * (ty + (ledge - 0.7) / 2 - 0.3), top - 1.1)))
            rise = (z_door - z0 - 0.5) / run
            x_lo, x_hi = x_in + 8.0, x1 - 2.0
            band = [(x_hi + 0.3, z0 + 0.5), (x_hi + 0.3, z0 + 1.7), (x_lo, z_door + 1.2), (x_lo, z_door + 0.2)]
            parts.append(cw.place(cw.prism(band, 0.6, "alabaster", name="rail"), at=(0, s * (ty + ledge - 1.15), 0)))
            for k in range(0, n, 6):
                xx = x_hi - k * tread
                zz = z0 + 0.5 + k * tread * rise
                parts.append(cw.box((0.5, 0.5, 1.3), "alabaster", at=(xx, s * (ty + ledge - 1.15), zz + 0.6)))
            parts.append(cw.box((7.0, ledge - 0.4, 0.8), "alabaster", at=(x_in + 4.2, s * (ty + (ledge - 0.4) / 2 - 0.2), z_door - 0.4)))

    def buttress(x_face, z0, z1, reach, yc, width):
        pts = [(x_face - 0.6, z0), (x_face + reach, z0), (x_face + reach, z0 + 3.0), (x_face + reach * 0.45, z0 + (z1 - z0) * 0.55),
               (x_face + reach * 0.45, z0 + (z1 - z0) * 0.62), (x_face + 1.6, z1 - 1.0), (x_face + 1.6, z1), (x_face - 0.6, z1)]
        return cw.place(cw.prism(pts, width, "alabaster", name="buttress"), at=(0, yc, 0))

    for yc in (-14.0, 14.0):
        parts.append(buttress(158.0, 61.0, 108.0, 7.0, yc, 4.0))
    for yc in (-11.0, 11.0):
        parts.append(buttress(150.0, 115.6, 150.0, 6.6, yc, 3.6))
    parts.append(buttress(143.0, 155.6, 192.0, 6.4, 0.0, 3.6))
    for yc in (-22.0, -10.0, 10.0, 22.0):
        parts.append(buttress(158.0, 1.0, 55.0, 11.0, yc, 4.5))
    # the broken crown: a hollow fourth tier sheared off
    zb = 197.5
    jag = [(114.0, zb), (136.5, zb), (136.5, zb + 17.5), (134.0, zb + 23.0), (131.5, zb + 30.0), (129.5, zb + 28.5), (127.0, zb + 37.0),
           (124.0, zb + 38.5), (121.5, zb + 45.5), (119.0, zb + 43.5), (116.5, zb + 47.5), (114.0, zb + 43.0)]
    t4 = cw.prism(jag, 27.0, "alabaster", name="tier4")
    cuts = [cw.box((17.0, 22.0, 80.0), "alabaster", at=(125.25, 0, zb + 42.5))]
    cuts.append(cw.place(cw.box((14.0, 12.0, 12.0), "alabaster"), at=(134.0, -13.0, zb + 24.5), rot=(20, 35, 10)))
    cuts.append(cw.place(cw.box((10.0, 10.0, 10.0), "alabaster"), at=(116.0, 13.0, zb + 38.5), rot=(-15, 25, 40)))
    for s in (-1, 1):
        for u in (119.0, 125.0, 131.0):
            cuts.append(hole(arch_outline(1.6, 7.0), 5.0, (u, s * 13.5, zb + 7.0), "y", -s))
    for v in (-6.0, 0.0, 6.0):
        cuts.append(hole(arch_outline(1.6, 7.0), 5.0, (136.5, v, zb + 7.0), "x", -1))
    carve(t4, cuts)
    mass(t4)
    parts.append(t4)
    parts.append(slab_stack([(114.0 - o, 136.5 + o, -13.5 - o, 13.5 + o, z) for o, z in ((0.0, zb - 0.5), (0.9, zb + 0.1), (0.9, zb + 1.5), (0.0, zb + 2.1))],
                            "alabaster", 0.5, "t4base"))
    parts.append(cw.prism([(116.0, zb + 20.5), (131.0, zb + 20.5), (128.0, zb + 22.1), (116.0, zb + 22.1)], 22.6, "alabaster", name="floor"))
    rng = random.Random(5)
    for k in range(9):
        s = rng.uniform(2.4, 4.6)
        x = rng.uniform(138.0, 141.5) if k % 2 else rng.uniform(117.0, 140.0)
        yy = rng.choice((-1, 1)) * rng.uniform(14.2, 16.6) if k % 2 == 0 else rng.uniform(-15, 15)
        parts.append(chunk((s, s * rng.uniform(0.6, 1.0), s * rng.uniform(0.5, 0.9)), (x, yy, zb + 0.5 + s * 0.3),
                           (rng.uniform(-25, 25), rng.uniform(-25, 25), rng.uniform(0, 90))))
    return parts


def build_debris():
    rng = random.Random(9)
    parts = []
    for (x, z, s) in ((109.0, 113.0, 4.6), (110.6, 119.0, 3.8), (107.6, 107.5, 3.2)):
        parts.append(chunk((s, s * 1.3, s * 0.9), (x, rng.uniform(-3, 3), z), (rng.uniform(-30, 30), rng.uniform(-30, 30), rng.uniform(0, 90))))
    for k in range(8):
        side = 1 if k % 2 == 0 else -1
        s = rng.uniform(2.5, 5.0)
        parts.append(chunk((s * 1.4, s, s * 0.8), (side * rng.uniform(82.0, 162.0), rng.choice((-1, 1)) * rng.uniform(38.5, 40.0), 1.2 + s * 0.12),
                           (rng.uniform(-24, 24), rng.uniform(-24, 24), rng.uniform(0, 90))))
    return parts


# ---------------------------------------------------------------- orrery


def ring_sec(w, h, c=0.3):
    w, h = w / 2, h / 2
    return [(-w, -h + c), (-w + c, -h), (w - c, -h), (w, -h + c), (w, h - c), (w - c, h), (-w + c, h), (-w, h - c)]


def orrery_ring(radius, w, h, ticks, segments):
    parts = [cw.ring(radius, ring_sec(w, h), "bronze", segments=segments, name="oring"),
             cw.ring(radius - w / 2 - 0.25, ring_sec(0.7, h * 0.6, 0.15), "brass", segments=segments, name="oring")]
    for side in (-1, 1):
        parts.append(cw.ring(radius + w * 0.15, [(-0.22, side * (h / 2 - 0.1)), (0.22, side * (h / 2 - 0.1)),
                                                 (0.22, side * (h / 2 + 0.3)), (-0.22, side * (h / 2 + 0.3))], "glow", segments=segments))
    for i in range(ticks):
        long = i % 6 == 0
        t = cw.box((1.4 if long else 0.8, 0.22, h + 0.5), "brass", at=(radius + w / 2 + (0.6 if long else 0.3), 0, 0))
        parts.append(cw.place(t, rot=(0, 0, 360 * i / ticks)))
    return parts


def build_orrery():
    c = Vector((0, 0, ORRERY_Z))
    a = orrery_ring(34.0, 2.8, 1.8, 72, 128)
    for p in a:
        cw.place(p, rot=(90, 0, 0))
    for zc in (34.0, -34.0):
        hub = cw.lathe([(0, -2.4), (1.6, -2.4), (2.4, -1.4), (2.4, 1.4), (1.6, 2.4), (0, 2.4)], "bronze", segments=16)
        a.append(cw.place(hub, at=(0, 0, zc)))
    a.append(cw.lathe([(0, -37.0), (0.8, -36.4), (1.5, -35.2), (1.2, -34.0), (0, -34.0)], "brass", segments=12))
    node_a = cw.join(a, "spin_orrery_a")
    node_a.location = c
    cw.spin(node_a, 0.03)

    b = orrery_ring(25.0, 2.0, 1.4, 48, 96)
    b.append(sphere(3.2, "ceramic", at=(25.0, 0, 0)))
    b.append(cw.place(cw.ring(5.0, ring_sec(1.4, 0.3, 0.1), "brass", segments=32), at=(25.0, 0, 0), rot=(18, 0, 0)))
    b.append(sphere(1.6, "bronze", at=(25.0 * math.cos(3.6), 25.0 * math.sin(3.6), 0), segments=14, rings=7))
    node_b = cw.join(b, "spin_orrery_b")
    node_b.location = c
    node_b.rotation_euler = (math.radians(23.4), 0, 0)
    cw.spin(node_b, 0.055)

    cc = orrery_ring(16.0, 1.5, 1.1, 36, 72)
    cc.append(sphere(2.1, "verdigris", at=(16.0, 0, 0), segments=16, rings=8))
    cc.append(sphere(0.9, "brass", at=(16.0 * math.cos(2.0), 16.0 * math.sin(2.0), 0), segments=10, rings=5))
    node_c = cw.join(cc, "spin_orrery_c")
    node_c.location = c
    node_c.rotation_euler = (math.radians(-38), math.radians(24), 0)
    cw.spin(node_c, -0.09)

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
    return [node_a, node_b, node_c]


# ---------------------------------------------------------------- colliders


def colliders(z_d, land_x):
    chain = 6
    for side in (-11.5, 11.5):
        for k in range(chain):
            t0, t1 = math.pi * k / chain, math.pi * (k + 1) / chain
            r = max(thick(t0), thick(t1)) / 2 + 1.5
            cw.collide_capsule(tuple(at(t0, thick(t0) / 2, side)), tuple(at(t1, thick(t1) / 2, side)), round(r, 2))
    cw.collide_box((0, 0, 205.0), (36.0, 36.0, 18.0))
    for sx in (-1, 1):
        cw.collide_box((sx * 124.0, 0, -4.0), (91.0, 78.0, 20.0))
        cw.collide_box((sx * 124.0, 0, 34.0), (82.0, 66.0, 56.0))
    tx = -(158.0 + TOWER_IN) / 2
    cw.collide_box((tx, 0, (61.5 + TOWER_TOP) / 2), (158.0 - TOWER_IN + 3.0, 2 * 25.5 + 3.0, TOWER_TOP - 61.5))
    cw.collide_capsule((tx, 0, TOWER_TOP + 8.0), (tx, 0, TOWER_TOP + 14.0), 19.0)
    for x1, ty, z0, z1 in ((158.0, 25.5, 61.5, 116.0), (150.0, 21.5, 116.0, 156.0), (143.0, 17.5, 156.0, 199.0), (136.5, 13.5, 199.0, 243.0)):
        cw.collide_box(((x1 + TOWER_IN) / 2 + 1.0, 0, (z0 + z1) / 2), (x1 - TOWER_IN + 4.0, 2 * ty + 3.0, z1 - z0))
    cw.collide_capsule((-land_x, 0, z_d - 2.0), (-TOWER_IN, 0, z_d - 2.0), 4.6)


# ---------------------------------------------------------------- assemble

build_ring()
build_crown()
th_s, z_d, land = build_walkway()
keep(*mirrored(build_bridge(z_d, land.x, broken=False)))
keep(*build_bridge(z_d, land.x, broken=True))
for p in build_footing() + build_pylon():
    keep(p, cw.mirror_x(p))
keep(*mirrored(build_observatory(z_d)))
keep(*build_terrace_tower(z_d))
keep(*build_debris())
spinners = build_orrery()

# mirror copies get new names, so match on the base name
dense = [o for o in static if o.name.split(".")[0] in {m.split(".")[0] for m in masses}]
rest = [o for o in static if o not in dense]
stone = cw.join(dense, "stone")
arch = cw.join(rest, "observatory_arch")
cw.socket("relay", (0, 0, TERRACE_Z))
colliders(z_d, land.x)
cw.finish([stone], max_edge=5.0, ao_distance=32.0, ao_samples=40, floor=None)
cw.finish([arch, *spinners], max_edge=8.0, ao_distance=32.0, ao_samples=40, floor=None)
arch = cw.join([arch, stone], "observatory_arch")
print(f"ARCH landing z={z_d:.2f} landing x={land.x:.2f} theta_s={math.degrees(th_s):.1f}")
cw.export("r1-observatory-arch")
