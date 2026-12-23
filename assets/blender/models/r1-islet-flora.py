"""Realm 1, The Glass Meridian: islet dressing the engine instances.

Every node is one mesh with its pivot on the ground at the origin: two wind-swept coastal
trees, a shrub, three wave-worn sea rocks and two alabaster ruin fragments.
"""

import math
import os
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import cwlib as cw  # noqa: E402

import bmesh  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

TAU = math.tau
cw.reset(seed=17)
rng = random.Random(17)


def _sphere_faces(nu, nv):
    faces = [(0, 1 + (i + 1) % nu, 1 + i) for i in range(nu)]
    for j in range(nv - 2):
        a, b = 1 + j * nu, 1 + (j + 1) * nu
        for i in range(nu):
            i2 = (i + 1) % nu
            if j % 2 == 0:
                faces += [(a + i, a + i2, b + i), (a + i2, b + i2, b + i)]
            else:
                faces += [(a + i, a + i2, b + i2), (a + i, b + i2, b + i)]
    top, last = 1 + (nv - 1) * nu, 1 + (nv - 2) * nu
    faces += [(last + i, last + (i + 1) % nu, top) for i in range(nu)]
    return faces


def puff(center, radii, seed, lumps=8, nu=18, nv=10, flat=0.42, lean=(0.0, 0.0), name="clump"):
    """A sculpted foliage clump: a cloud of rounded lobes over a flat, shadowed underside."""
    r = random.Random(seed)
    lobes = []
    for _ in range(lumps):
        az, el = r.uniform(0, TAU), r.uniform(-0.05, 1.3)
        lobes.append((Vector((math.cos(el) * math.cos(az), math.cos(el) * math.sin(az), math.sin(el))), r.uniform(0.2, 0.42)))
    rx, ry, rz = radii

    def point(n):
        k = 1.0
        for d, a in lobes:
            t = max(0.0, (n.dot(d) - 0.66) / 0.34)
            k += a * t * t * (3 - 2 * t)
        x, y, z = n.x * k, n.y * k, n.z * k
        if z < 0:
            z *= flat
            x, y = x * (1 + 0.12 * z), y * (1 + 0.12 * z)
        return (rx * x, ry * y, rz * z)

    verts = [point(Vector((0, 0, -1)))]
    for j in range(1, nv):
        v = math.pi * j / nv
        for i in range(nu):
            u = TAU * i / nu + (0.5 * TAU / nu if j % 2 else 0.0)
            verts.append(point(Vector((math.sin(v) * math.cos(u), math.sin(v) * math.sin(u), -math.cos(v)))))
    verts.append(point(Vector((0, 0, 1))))
    obj = cw.mesh(verts, _sphere_faces(nu, nv), "verdigris", name)
    shear = Matrix(((1, 0, lean[0], 0), (0, 1, lean[1], 0), (0, 0, 1, 0), (0, 0, 0, 1)))
    obj.data.transform(Matrix.Translation(center) @ shear)
    return obj


def limb(path, r0, r1, sides=6, mat="alabaster_dark", name="limb"):
    sec = cw.circle(1.0, sides)
    return cw.sweep(sec, path, mat, up=(0.31, 0.95, 0.12), scale=lambda t: r0 + (r1 - r0) * t, name=name)


def bezier(p0, p1, p2, p3, n=7):
    pts = []
    for i in range(n):
        t = i / (n - 1)
        a, b, c, d = (1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3
        pts.append(tuple(a * p0[k] + b * p1[k] + c * p2[k] + d * p3[k] for k in range(3)))
    return pts


def heading(az, el):
    return Vector((math.cos(el) * math.cos(az), math.cos(el) * math.sin(az), math.sin(el)))


def grow(r, base, direction, length, radius, depth, spread, rise, wind, limbs, tips):
    """One bough and, below `depth`, its children. The bough bows up at the end and leans leeward."""
    d = Vector(direction).normalized()
    end = Vector(base) + d * length + Vector((wind * length, 0, 0))
    bend = Vector(base) + d * length * 0.45 + Vector((0, 0, -0.12 * length * (1 - abs(d.z))))
    limbs.append(limb(bezier(tuple(base), tuple(bend), tuple(bend.lerp(end, 0.5) + Vector((0, 0, 0.1 * length))), tuple(end), 6),
                      radius, radius * 0.6, 6 if radius > 0.2 else 5))
    if depth == 0:
        tips.append((end, d, length))
        return
    count = 2 if depth == 1 else 3
    az0 = math.atan2(d.y, d.x)
    for k in range(count):
        az = az0 + (k - (count - 1) / 2) * spread + r.uniform(-0.25, 0.25)
        el = rise + r.uniform(-0.12, 0.12)
        grow(r, end, heading(az, el), length * r.uniform(0.6, 0.75), radius * 0.62, depth - 1, spread * 0.85, rise * 0.8, wind, limbs, tips)


# ---------------------------------------------------------------- trees


def tree_a():
    """Umbrella pine bent by the sea wind: a leaning trunk that opens into boughs carrying
    separate flat-bottomed pads of foliage, with sky and branches showing between them."""
    r = random.Random(5)
    top = Vector((3.4, 0.3, 10.2))
    parts = [limb(bezier((0, 0, -0.6), (0.2, 0, 4.0), (1.2, 0.2, 7.3), tuple(top), 9), 0.66, 0.36, 8)]
    tips = []
    for k, az in enumerate((0.15, 1.35, 2.5, 3.6, 4.9)):
        el = 0.5 + 0.12 * math.cos(az)
        grow(r, top, heading(az, el), 3.6 + 1.2 * math.cos(az), 0.34, 1, 0.9, 0.32, 0.12, parts, tips)
    for i, (p, d, length) in enumerate(tips):
        size = 1.8 + 0.6 * r.random()
        lift = Vector((0, 0, 0.5 + 0.9 * r.random()))
        parts.append(puff(p + lift, (size * 1.15, size, size * 0.6), seed=100 + i, flat=0.3, lean=(0.06, 0.0)))
        out = Vector((d.x, d.y, 0)).normalized() * size * 0.9
        parts.append(puff(p + lift + out + Vector((0, 0, 0.35)), (size * 0.6, size * 0.55, size * 0.4), seed=150 + i, lumps=6,
                          nu=14, nv=8, flat=0.3))
    # a crown pad over the fork and a few inner pads to keep the silhouette full, not solid
    parts.append(puff(top + Vector((0.8, 0.2, 3.6)), (2.8, 2.5, 1.3), seed=90, lumps=9, nu=20, nv=10, flat=0.3))
    parts.append(puff(top + Vector((2.6, -1.6, 2.4)), (1.8, 1.6, 0.9), seed=91, lumps=6, nu=14, nv=8, flat=0.32))
    return parts


def tree_b():
    """Coastal cypress: a flame of clumps in three loose tiers swept leeward, the spine and its
    short boughs showing in the gaps."""
    r = random.Random(11)
    parts = [limb(bezier((0, 0, -0.5), (0.1, 0, 2.0), (0.35, 0, 3.8), (0.7, 0, 5.2), 6), 0.44, 0.28, 7)]
    spine = bezier((0.7, 0, 5.2), (1.0, 0, 8.2), (1.8, 0.2, 11.2), (3.0, 0.5, 14.4), 9)
    parts.append(limb(spine, 0.28, 0.08, 6))
    clumps = [(0.10, 1.9, 0.6), (0.2, 1.7, 3.0), (0.3, 1.8, 5.0), (0.47, 1.55, 1.7), (0.56, 1.45, 4.1), (0.62, 1.2, 0.2),
              (0.76, 1.1, 2.6), (0.84, 0.95, 4.8), (0.95, 0.7, 1.0)]
    for i, (t, size, az) in enumerate(clumps):
        k = t * (len(spine) - 1)
        a, b = spine[int(k)], spine[min(int(k) + 1, len(spine) - 1)]
        p = Vector(a).lerp(Vector(b), k - int(k))
        out = heading(az, 0.0) * size * 0.75 + Vector((0.35 * size, 0, 0))
        c = p + out + Vector((0, 0, 0.5 * size))
        parts.append(limb([tuple(p), tuple(p.lerp(c, 0.5) + Vector((0, 0, 0.2))), tuple(c)], 0.14 * size / 1.9 + 0.05, 0.05, 5))
        parts.append(puff(c, (size * 1.05, size * 0.95, size * 1.15), seed=200 + i, lumps=7, nu=16, nv=9, flat=0.5, lean=(0.12, 0.0)))
    parts.append(puff(Vector(spine[-1]) + Vector((0.3, 0, 0.4)), (0.55, 0.5, 0.95), seed=230, lumps=3, nu=10, nv=6, flat=0.6))
    return parts


def shrub():
    parts = []
    for i, (c, rad) in enumerate((((0, 0, 0.55), (1.6, 1.5, 1.15)), ((1.3, 0.6, 0.4), (1.1, 1.0, 0.85)),
                                   ((-1.0, 0.8, 0.35), (1.0, 0.9, 0.75)), ((0.3, -1.1, 0.3), (1.0, 0.9, 0.7)))):
        parts.append(puff(Vector(c), rad, seed=300 + i, lumps=6, nu=14, nv=8, flat=0.3))
    return parts


# ---------------------------------------------------------------- rocks


def rock(size, height, seed, notch=1.0, points=26, name="rock"):
    """Faceted sea rock: a jittered convex hull, cut by a wave notch near the waterline."""
    r = random.Random(seed)
    bm = bmesh.new()
    for _ in range(points):
        u, v = r.uniform(0, TAU), math.acos(r.uniform(-1, 1))
        k = r.uniform(0.75, 1.0)
        bm.verts.new((size[0] * math.sin(v) * math.cos(u) * k, size[1] * math.sin(v) * math.sin(u) * k, height * (math.cos(v) * 0.5 + 0.5) * k))
    bmesh.ops.convex_hull(bm, input=bm.verts)
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=2, use_grid_fill=True)
    for _ in range(2):  # relax the hull so its edges read worn and rounded, its faces still broad
        bmesh.ops.smooth_vert(bm, verts=bm.verts[:], factor=0.4, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    for v in bm.verts:
        z = v.co.z
        bite = 1.0 - 0.16 * notch * math.exp(-((z - 1.1) / 0.9) ** 2)
        wobble = 1.0 + r.uniform(-0.05, 0.05)
        v.co.x *= bite * wobble
        v.co.y *= bite * wobble
        v.co.z = max(z * (1.0 + r.uniform(-0.04, 0.04)), -0.6) - 0.6
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    verts = [tuple(v.co) for v in bm.verts]
    faces = [tuple(v.index for v in f.verts) for f in bm.faces]
    bm.free()
    obj = cw.mesh(verts, faces, "basalt", name)
    cw.weld(obj)
    return [obj]


def columns(seed, count=15, spread=4.4, h0=1.6, h1=6.5):
    """Basalt columns, hexagonal, their tops cut on a slant by the waves."""
    r = random.Random(seed)
    parts = []
    placed = []
    for k in range(count):
        for _ in range(40):
            p = (r.uniform(-spread, spread), r.uniform(-spread * 0.7, spread * 0.7))
            if all(math.hypot(p[0] - q[0], p[1] - q[1]) > 1.55 for q in placed):
                break
        placed.append(p)
        rad = r.uniform(0.75, 0.95)
        h = h0 + (h1 - h0) * math.exp(-(p[0] ** 2 + p[1] ** 2) / (spread * spread)) + r.uniform(-0.5, 0.5)
        sl = r.uniform(-0.35, 0.35)
        ring = [(rad * math.cos(TAU * i / 6 + 0.3), rad * math.sin(TAU * i / 6 + 0.3)) for i in range(6)]
        verts = [(p[0] + x, p[1] + y, -0.8) for x, y in ring] + [(p[0] + x, p[1] + y, h + sl * x - 0.1 * y) for x, y in ring]
        faces = [(5, 4, 3, 2, 1, 0), (6, 7, 8, 9, 10, 11)] + [(i, (i + 1) % 6, 6 + (i + 1) % 6, 6 + i) for i in range(6)]
        col = cw.mesh(verts, faces, "basalt", "column")
        cw.bevel(col, 0.16, 2)
        cw.place(col, at=(-p[0], -p[1], 0))
        cw.place(col, at=(p[0], p[1], 0), rot=(r.uniform(-5, 5), r.uniform(-5, 5) + 4.0, 0))
        parts.append(col)
    return parts


# ---------------------------------------------------------------- ruins


def broken_top(obj, z, tilt, seed):
    r = random.Random(seed)
    pts = [(-6, z - 40)] + [(-6 + 12 * i / 7, z + r.uniform(-0.7, 0.7) + (i - 3.5) * tilt) for i in range(8)] + [(6, z - 40)]
    pts = [(-6, z + 40), (6, z + 40)] + [(6, pts[-2][1])] + pts[-2:0:-1]
    cutter = cw.prism([(x, zz) for x, zz in pts], 12.0, "alabaster", name="cut")
    cw.place(cutter, rot=(0, 0, r.uniform(0, 180)))
    cw._apply(obj, "BOOLEAN", operation="DIFFERENCE", solver="EXACT", object=cutter)
    cw.delete(cutter)
    return obj


def drum(radius, height):
    return cw.fluted_column(radius, height, "alabaster", flutes=12, depth=0.1, entasis=0.0, rows=1, per_flute=4, name="drum")


def ruin_a():
    """A broken column on its stylobate with fallen drums and a capital in the grass."""
    parts = [cw.box((5.2, 5.2, 1.2), "alabaster", at=(0, 0, -0.2), bevel_width=0.12, segments=1),
             cw.box((4.2, 4.2, 0.8), "alabaster", at=(0, 0, 0.75), bevel_width=0.1, segments=1)]
    shaft = cw.fluted_column(1.6, 9.0, "alabaster", flutes=12, depth=0.1, entasis=0.08, rows=4, per_flute=4, name="shaft")
    cw.place(shaft, at=(0, 0, 1.15))
    broken_top(shaft, 7.4, 0.35, 3)
    parts.append(shaft)
    parts.append(cw.lathe([(0, 1.0), (1.95, 1.0), (1.95, 1.3), (1.75, 1.5), (0, 1.5)], "alabaster", segments=24))
    d1 = drum(1.55, 2.4)
    cw.place(d1, at=(0, 0, -1.2))
    parts.append(cw.place(d1, at=(5.2, 1.6, 1.25), rot=(90, 0, 28)))
    d2 = drum(1.5, 2.2)
    cw.place(d2, at=(0, 0, -1.1))
    parts.append(cw.place(d2, at=(7.6, -1.4, 0.9), rot=(84, 8, 62)))
    cap = cw.lathe([(0, 0), (1.4, 0), (1.5, 0.3), (2.2, 0.9), (2.4, 1.2), (0, 1.2)], "alabaster", segments=20)
    abacus = cw.box((5.0, 5.0, 0.7), "alabaster", at=(0, 0, 1.55), bevel_width=0.08, segments=1)
    for p in (cap, abacus):
        parts.append(cw.place(p, at=(-4.8, 3.6, -0.5), rot=(18, -12, 30)))
    parts.append(cw.place(cw.box((2.4, 1.6, 1.0), "alabaster", bevel_width=0.15, segments=1), at=(-3.0, -3.4, 0.25), rot=(4, 10, 22)))
    return parts


def ruin_b():
    """A moulded arch fragment half sunk in the ground, broken off at its head."""
    sec = [(0.0, -1.2), (0.6, -1.2), (0.9, -0.9), (1.4, -0.9), (1.6, -1.25), (2.6, -1.25), (2.6, 1.25), (1.6, 1.25), (1.4, 0.9),
           (0.9, 0.9), (0.6, 1.2), (0.0, 1.2)]
    radius, centre = 4.6, Vector((0.0, 0.0, -0.6))
    a0, a1, steps = math.radians(-12), math.radians(118), 18
    rings = []
    for i in range(steps + 1):
        a = a0 + (a1 - a0) * i / steps
        d = Vector((math.cos(a), 0, math.sin(a)))
        rings.append([tuple(centre + d * (radius + n) + Vector((0, y, 0))) for n, y in sec])
    arch = cw.loft(rings, "alabaster", name="arch")
    cutter = cw.prism([(-6, 6.8), (-1.6, 6.2), (-2.4, 5.4), (-1.0, 4.6), (-1.8, 3.4), (-6, 3.0)], 6.0, "alabaster", name="cut")
    cw._apply(arch, "BOOLEAN", operation="DIFFERENCE", solver="EXACT", object=cutter)
    cw.delete(cutter)
    parts = [arch]
    parts.append(cw.box((3.6, 3.2, 1.6), "alabaster", at=(5.9, 0, 0.1), bevel_width=0.15, segments=1))
    boss = cw.place(cw.lathe([(0, 0), (0.7, 0), (0.7, 0.35), (0, 0.35)], "bronze", segments=16), rot=(90, 0, 0))
    a = math.radians(60)
    parts.append(cw.place(boss, at=centre + Vector((math.cos(a), -1.15 / (radius + 1.3), math.sin(a))) * (radius + 1.3)))
    for k, (x, y, rz) in enumerate(((-3.8, 2.6, 14), (-5.2, -1.8, 52), (2.2, 3.4, 80))):
        v = cw.prism([(-0.8, 0), (0.8, 0), (1.1, 1.9), (-1.1, 1.9)], 2.4, "alabaster", name="voussoir")
        cw.place(v, at=(0, 0, -0.95))
        parts.append(cw.place(v, at=(x, y, 0.5), rot=(rng.uniform(-30, 30), 90 if k % 2 else 15, rz)))
    return parts


# ---------------------------------------------------------------- assemble

BUILDERS = [("tree_a", tree_a), ("tree_b", tree_b), ("shrub", shrub), ("rock_a", lambda: rock((7.0, 4.6), 9.5, 1, 1.2, points=40)),
            ("rock_b", lambda: columns(4) + rock((3.6, 2.4), 3.0, 8, 0.6)), ("rock_c", lambda: rock((2.2, 1.8), 3.6, 3, 0.7)),
            ("ruin_a", ruin_a), ("ruin_b", ruin_b)]

nodes = []
for i, (name, build) in enumerate(BUILDERS):
    node = cw.join(build(), name)
    nodes.append(node)

# bake each piece standing alone on its own patch of ground, then bring it home
for i, node in enumerate(nodes):
    node.location = (i * 60.0, 0, 0)
plants = nodes[:3]
cw.finish(plants, max_edge=3.0, smooth_angle=80, ao_distance=4.0, ao_samples=40, floor=0.0)
cw.finish(nodes[3:], max_edge=3.0, ao_distance=4.0, ao_samples=40, floor=0.0)
layout = os.environ.get("CW_LAYOUT")
for i, node in enumerate(nodes):
    node.location = ((i % 4) * 24.0 - 36.0, (i // 4) * 26.0 - 13.0, 0) if layout else (0, 0, 0)
cw.export("r1-islet-flora-layout" if layout else "r1-islet-flora")
