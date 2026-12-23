"""Realm 1, The Glass Meridian: islet dressing the engine instances.

Every node is one mesh with its pivot on the ground at the origin: two wind-swept coastal
trees, a shrub, three wave-worn sea rocks, the columns of a drowned colonnade (crowned, snapped, leaning, worn to a
stump and fallen), two ruins of the same order left high on the islets, and the strand: driftwood,
a drift of pebbles and shells, a tuft of marram.
"""

import math
import os
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import cwlib as cw  # noqa: E402

import bmesh  # noqa: E402
import bpy  # noqa: E402
from mathutils import Euler, Matrix, Vector  # noqa: E402

TAU = math.tau
cw.reset(seed=17)


def pad(center, radius, height, seed, tiers=2, lobes=8, droop=0.4, squash=(1.0, 1.0), lean=(0.0, 0.0), name="pad"):
    """A pad of foliage in layered tiers, each smaller and higher than the last. A tier is a low dome closed by a
    hollow underside, its rim scalloped into rounded leaf lobes of uneven size that hang below the notches between
    them, so the outline is ragged and leafy from every side with nothing cut out of a texture."""
    r = random.Random(seed)
    turn = r.uniform(0, TAU)
    parts = []
    for k in range(tiers):
        rk = radius * (1.0 - 0.32 * k) * r.uniform(0.92, 1.05)
        hk = height * (0.62 if k < tiers - 1 else 0.8)
        z0 = height * 0.34 * k
        off = Vector((r.uniform(-0.15, 0.15) * radius, r.uniform(-0.15, 0.15) * radius, 0)) if k else Vector()
        n = lobes if k == 0 else max(5, lobes - 3)
        widths = [r.uniform(0.65, 1.35) for _ in range(n)]
        total = sum(widths)
        rim, a = [], turn
        for w in widths:
            span = TAU * w / total
            size, sag = r.uniform(0.85, 1.25), r.uniform(0.6, 1.15)
            for t, bulge in ((0.0, 0.0), (0.34, 1.0), (0.66, 1.0)):
                reach = rk * (0.72 + 0.28 * bulge * size)
                b = a + span * t
                rim.append((reach * math.cos(b), reach * math.sin(b), hk * (0.1 - (0.1 + 0.5 * droop * sag) * bulge)))
            a += span
        inner = [(rk * 0.42 * math.cos(turn + TAU * (i + 0.5) / n), rk * 0.42 * math.sin(turn + TAU * (i + 0.5) / n),
                  hk * r.uniform(0.7, 0.84)) for i in range(n)]
        # The underside has a rim of its own, so the dome above and the hollow below each shade as one surface.
        verts = rim + inner + [(0.0, 0.0, hk), (0.0, 0.0, hk * 0.1)] + rim
        m = len(rim)
        apex, under, below = m + n, m + n + 1, m + n + 2
        # Zip the rim to the inner ring, always advancing whichever lags behind in angle.
        ang = lambda v: (math.atan2(v[1], v[0]) - turn) % TAU
        faces, i, j = [], 0, 0
        while i < m or j < n:
            ri, rn = i % m, (i + 1) % m
            ji, jn = m + j % n, m + (j + 1) % n
            next_rim = ang(rim[rn]) if i + 1 < m else TAU
            next_inner = ang(inner[(j + 1) % n]) if j + 1 < n else TAU + 1
            if i < m and (j >= n or next_rim <= next_inner):
                faces.append((ji, ri, rn))
                i += 1
            else:
                faces.append((ji, ri, jn))
                j += 1
        faces += [(apex, m + i, m + (i + 1) % n) for i in range(n)]
        faces += [(under, below + (q + 1) % m, below + q) for q in range(m)]
        placed = []
        for x, y, z in verts:
            x, y = x * squash[0], y * squash[1]
            zz = z + z0
            placed.append(Vector((x + lean[0] * zz, y + lean[1] * zz, zz)) + off + Vector(center))
        parts.append(cw.mesh(placed, faces, "verdigris", name, recalc=False))
    return parts


def limb(path, r0, r1, sides=6, mat="alabaster_dark", flare=0.0, name="limb"):
    """A tapering bough. `flare` swells the first fifth of it, as a trunk spreads into its roots."""
    sec = cw.circle(1.0, sides)
    return cw.sweep(sec, path, mat, up=(0.31, 0.95, 0.12), scale=lambda t: (r0 + (r1 - r0) * t ** 0.8) * (1 + flare * math.exp(-t * 14)), name=name)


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
    limbs.append(limb(bezier(tuple(base), tuple(bend), tuple(bend.lerp(end, 0.5) + Vector((0, 0, 0.1 * length))), tuple(end), 5),
                      radius, radius * 0.45, 6 if radius > 0.2 else 4))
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
    separate flat pads of foliage, with sky and branches showing between them."""
    r = random.Random(5)
    top = Vector((3.4, 0.3, 10.2))
    parts = [limb(bezier((0, 0, -0.6), (0.2, 0, 4.0), (1.2, 0.2, 7.3), tuple(top), 8), 0.6, 0.24, 8, flare=0.7)]
    tips = []
    for k, az in enumerate((0.15, 1.35, 2.5, 3.6, 4.9)):
        el = 0.5 + 0.12 * math.cos(az)
        grow(r, top, heading(az, el), 3.6 + 1.2 * math.cos(az), 0.26, 1, 0.9, 0.32, 0.12, parts, tips)
    for i, (p, d, length) in enumerate(tips):
        size = 1.6 + 0.6 * r.random()
        lift = Vector((0, 0, 0.3 + 0.8 * r.random()))
        parts += pad(p + lift, size, size * 0.62, seed=100 + i, lobes=8, droop=0.5, squash=(1.12, 0.95), lean=(0.08, 0.0))
        if i % 2 == 0:
            out = Vector((d.x, d.y, 0)).normalized() * size * 0.95
            parts += pad(p + lift + out + Vector((0, 0, 0.2)), size * 0.58, size * 0.38, seed=150 + i, tiers=1, lobes=6, droop=0.55)
    # a crown pad over the fork, and one off to leeward, with sky still showing between the pads
    parts += pad(top + Vector((0.8, 0.2, 3.0)), 2.5, 1.2, seed=90, lobes=10, droop=0.45, squash=(1.05, 0.92))
    parts += pad(top + Vector((2.6, -1.6, 2.0)), 1.5, 0.75, seed=91, lobes=8, droop=0.5)
    return parts


def tree_b():
    """Coastal cypress: a flame of rounded leafy clumps in three loose tiers swept leeward, the spine and its
    short boughs showing in the gaps."""
    r = random.Random(11)
    parts = [limb(bezier((0, 0, -0.5), (0.1, 0, 2.0), (0.35, 0, 3.8), (0.7, 0, 5.2), 6), 0.42, 0.22, 7, flare=0.6)]
    spine = bezier((0.7, 0, 5.2), (1.0, 0, 8.2), (1.8, 0.2, 11.2), (3.0, 0.5, 14.4), 7)
    parts.append(limb(spine, 0.22, 0.05, 5))
    clumps = [(0.10, 1.9, 0.6), (0.2, 1.7, 3.0), (0.3, 1.8, 5.0), (0.47, 1.55, 1.7), (0.56, 1.45, 4.1), (0.62, 1.2, 0.2),
              (0.76, 1.1, 2.6), (0.84, 0.95, 4.8), (0.95, 0.7, 1.0)]
    for i, (t, size, az) in enumerate(clumps):
        k = t * (len(spine) - 1)
        a, b = spine[int(k)], spine[min(int(k) + 1, len(spine) - 1)]
        p = Vector(a).lerp(Vector(b), k - int(k))
        out = heading(az, 0.0) * size * 0.75 + Vector((0.35 * size, 0, 0))
        c = p + out + Vector((0, 0, 0.5 * size))
        parts.append(limb([tuple(p), tuple(p.lerp(c, 0.5) + Vector((0, 0, 0.2))), tuple(c)], 0.12 * size / 1.9 + 0.04, 0.03, 4))
        parts += pad(c - Vector((0, 0, 0.5 * size)), size * 1.1, size * 1.3, seed=200 + i, tiers=1, lobes=8 if size > 1.3 else 7,
                     droop=0.3, lean=(0.14, 0.0))
    parts += pad(Vector(spine[-1]) + Vector((0.3, 0, -0.3)), 0.6, 1.0, seed=230, tiers=1, lobes=7, droop=0.3)
    return parts


def shrub():
    """A low wind-shorn bush: a few leafy pads leaning together, their lowest leaves brushing the ground."""
    parts = []
    for i, (c, rad, h) in enumerate((((0, 0, 0.05), 1.55, 1.3), ((1.3, 0.6, 0.0), 1.05, 0.95), ((-1.0, 0.8, 0.0), 1.0, 0.85),
                                     ((0.3, -1.1, 0.0), 0.95, 0.8))):
        parts += pad(Vector(c), rad, h, seed=300 + i, lobes=7 if i else 9, droop=0.35, squash=(1.0, 0.9), lean=(0.12, 0.0))
    return parts


def thrift():
    """Sea-thrift: a cushion of fine leaves on the sand with pink drumstick heads nodding on wiry stalks."""
    r = random.Random(57)
    parts = pad(Vector((0, 0, -0.04)), 0.26, 0.16, seed=58, tiers=1, lobes=5, droop=0.4)
    for k in range(4):
        az, lean, tall = r.uniform(0, TAU), r.uniform(0.04, 0.16), r.uniform(0.24, 0.4)
        base = Vector((math.cos(az) * 0.08, math.sin(az) * 0.08, 0.06))
        tip = base + Vector((math.cos(az) * lean, math.sin(az) * lean, tall))
        side = Vector((-math.sin(az), math.cos(az), 0)) * 0.008
        parts.append(cw.mesh([base - side, base + side, tip + side, tip - side], [(0, 1, 2, 3), (3, 2, 1, 0)], "verdigris", "stalk", recalc=False))
        k = r.uniform(0.034, 0.048)
        head = [tip + Vector(d) * k for d in ((1, 0, 0), (-0.5, 0.87, 0), (-0.5, -0.87, 0), (0, 0, 1.1), (0, 0, -0.9))]
        faces = [(3, 0, 1), (3, 1, 2), (3, 2, 0), (4, 1, 0), (4, 2, 1), (4, 0, 2)]
        parts.append(cw.mesh(head, faces, "cloth", "head"))
    return parts


# ---------------------------------------------------------------- rocks


def rock(size, height, seed, sides=6, chips=10, name="rock"):
    """A block of the realm's basalt broken from a column: a rough prism of `sides` faces with a top cut on a slant,
    knocked about by chips taken off its edges, every face left flat so raking light finds the facets."""
    r = random.Random(seed)
    turn = r.uniform(0, TAU)
    slope = (r.uniform(-0.3, 0.3), r.uniform(-0.3, 0.3))
    pts = []
    for i in range(sides):
        a = turn + TAU * (i + r.uniform(-0.2, 0.2)) / sides
        x, y = size[0] * math.cos(a) * r.uniform(0.82, 1.0), size[1] * math.sin(a) * r.uniform(0.82, 1.0)
        pts.append((x, y, -0.6))
        top = height * r.uniform(0.86, 1.0) + slope[0] * x + slope[1] * y
        pts.append((x * 0.88, y * 0.88, top))
    bm = bmesh.new()
    for p in pts:
        bm.verts.new(p)
    bmesh.ops.convex_hull(bm, input=bm.verts)
    for _ in range(chips):
        # Each chip is a plane through a point a little inside the hull, cutting off the corner beyond it.
        n = Vector((r.uniform(-1, 1), r.uniform(-1, 1), r.uniform(-0.2, 1.0))).normalized()
        far = max(v.co.dot(n) for v in bm.verts)
        cut = far - r.uniform(0.08, 0.2) * min(size[0], size[1], height)
        geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
        bmesh.ops.bisect_plane(bm, geom=geom, plane_co=n * cut, plane_no=n, clear_outer=True)
        bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary])
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    verts = [tuple(v.co) for v in bm.verts]
    faces = [tuple(v.index for v in f.verts) for f in bm.faces]
    bm.free()
    obj = cw.mesh(verts, faces, "basalt", name)
    cw.weld(obj)
    return [obj]


def boulders(seed, count, spread, size, height):
    """A heap of broken column blocks, the tallest in the middle, leaning on each other."""
    r = random.Random(seed)
    parts = []
    for k in range(count):
        a, d = r.uniform(0, TAU), spread * math.sqrt(r.random()) if k else 0.0
        h = height * (1.0 - 0.45 * d / max(spread, 1e-3)) * r.uniform(0.7, 1.0)
        block = rock((size * r.uniform(0.6, 1.0), size * r.uniform(0.5, 0.8)), h, seed * 31 + k, sides=r.choice((5, 6, 6, 7)), chips=7)
        parts += [cw.place(o, at=(d * math.cos(a), d * math.sin(a), 0), rot=(r.uniform(-12, 12), r.uniform(-12, 12), r.uniform(0, 360)))
                  for o in block]
    return parts


def columns(seed, count=11, spread=4.4, h0=1.6, h1=6.5):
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
        cw.bevel(col, 0.16, 1)
        cw.place(col, at=(-p[0], -p[1], 0))
        cw.place(col, at=(p[0], p[1], 0), rot=(r.uniform(-5, 5), r.uniform(-5, 5) + 4.0, 0))
        parts.append(col)
    return parts


# ---------------------------------------------------------------- the drowned colonnade
#
# Each column stands where the realm sets it, sunk so the still sea meets it at its own waterline W (in the node's
# units, above the foot of its plinth). Up to W + TIDE the sea has stained it, darkest at the water and furred with
# weed below it; above, the flutes sharpen as they climb out of its reach, and rain has run down them from the top.
# Each W puts that tide line inside a drum, clear of its joints.

FLUTES = 12
SEG = 2 * FLUTES  # an arris and a flute bottom for every flute, as on the thermal spire
TIDE = 0.85
CHAMFER = 0.08
INSET = 0.05
PLINTH = 0.45


def stone(name, base, rough):
    """A slot of the colonnade's own. The engine tints each part by its material's colour, so this is the stone."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*base, 1)
    bsdf.inputs["Roughness"].default_value = rough
    return name


# Alabaster gone to old ivory in the weather, a shade down from the dressed stone of the islets so it holds in the mist.
WORN = stone("alabaster_worn", (0.66, 0.615, 0.54), 0.72)
WEED = stone("tide_stain", (0.33, 0.34, 0.26), 0.5)


def tagged(obj, arris=None, grime=0.0):
    """Carries two numbers per vertex through the join and the bake: `arris` is 1 on an arris, -1 in a flute bottom
    and 0 off the shaft; `grime` is how much darker than its occlusion the stone has weathered there. Either may be
    one number for the whole part."""
    count = len(obj.data.vertices)
    for name, values in (("arris", arris or 0.0), ("grime", grime)):
        obj.data.attributes.new(name, "FLOAT", "POINT").data.foreach_set("value", values if isinstance(values, list) else [values] * count)
    return obj


def flute_depth(z, W):
    """Crisp high up, worn nearly smooth where the sea works the stone."""
    t = min(max((z - W + 0.5) / 3.5, 0.0), 1.0)
    return 0.15 * (0.2 + 0.8 * t * t * (3 - 2 * t))


def rain(seed, phase):
    """Where rain has run down a column: a few flutes stained dark from the top, each run its own strength and
    length, the arrises between them clean. Returns the stain at an angle and a depth below the top."""
    r = random.Random(seed)
    runs = [(phase + TAU * (2 * k + 1) / SEG, r.uniform(0.6, 1.0), r.uniform(2.5, 6.5)) for k in r.sample(range(FLUTES), 7)]
    width = TAU / SEG * 1.6

    def stain(a, below):
        out = 0.0
        for at, strength, length in runs:
            off = abs((a - at + math.pi) % TAU - math.pi)
            out += strength * max(0.0, 1 - off / width) * max(0.0, 1 - below / length)
        return out
    return stain


class Shaft:
    """Stacked drums on a plinth. Each drum is a tube of courses, its foot chamfered in so every joint shows, and
    tucked down inside the open top of the drum below so no light shows through the joint."""

    def __init__(self, W, seed, top, radius=1.05, lean=0.0, plinth=True, base=PLINTH, taper=0.0):
        """`top`: the height the rain runs down from, the break or the capital. `taper`: how much of its radius the
        shaft loses per unit of height above `base`."""
        self.W, self.radius, self.lean, self.top = W, radius, math.radians(lean), top
        self.base, self.taper = base, taper
        self.r = random.Random(seed)
        self.phase = self.r.uniform(0, TAU)
        self.runs = rain(seed + 1, self.phase)
        self.parts = [tagged(cw.box((2.7, 2.7, 0.9), WEED), grime=0.3)] if plinth else []
        self.wave = [self.r.uniform(0, TAU) for _ in range(3)]
        self.z = base

    def width(self, z):
        return self.radius * (1 - self.taper * (z - self.base))

    def level(self, z, x):
        """Height in the node of a point at x that sits at height z once the column has leaned."""
        return (z + x * math.sin(self.lean)) / math.cos(self.lean)

    def grime(self, a, z):
        """Rain runs down the flutes from the top; the sea stains the stone darkest at the waterline."""
        sea = min(max((self.W + TIDE - z) / TIDE, 0.0), 1.0)
        if sea > 0:
            return 0.05 + 0.6 * sea ** 0.8 + 0.1 * self.r.random()
        return min(0.9, self.runs(a, max(self.top - z, 0.0)) + 0.04)

    def tideline(self, a):
        """The top of the stain: a level line, softly waved where the swell has reached higher."""
        p = self.wave
        return self.W + TIDE + 0.12 * math.sin(2 * a + p[0]) + 0.07 * math.sin(5 * a + p[1]) + 0.035 * math.sin(11 * a + p[2])

    def ring(self, z, kind, centre, turn, rough=0.0):
        """One course. `z` is a height or a function of the angle; `kind` is inset, course, level or top. A level
        course stays level in the world when the column leans."""
        cx, cy = centre
        verts, arris, grime = [], [], []
        for i in range(SEG):
            a = self.phase + turn + TAU * i / SEG
            zi = z(a) if callable(z) else z
            if kind == "level":
                zi = self.level(zi, cx + self.radius * math.cos(a))
            rad = self.width(zi) * (1 - INSET if kind == "inset" else 1.0) * (1 + rough * self.r.uniform(-1, 1))
            if i % 2:
                rad *= 1 - flute_depth(zi, self.W)
            verts.append((cx + rad * math.cos(a), cy + rad * math.sin(a), zi))
            arris.append(0.0 if kind == "inset" else (1.0 if i % 2 == 0 else -1.0))
            grime.append(min(0.8, self.grime(a, zi) + (0.35 if kind == "inset" else 0.0)))
        return verts, arris, grime

    def drum(self, height, slip=(0.0, 0.0), turn=0.0, top=None, ledge=False):
        """Lays the next drum. `top` shapes its upper course as a function of angle; `ledge` closes the top of the
        drum below where this one has slipped off it."""
        z0, z1 = self.z, self.z + height
        wt = self.W + TIDE
        worn = 0.012 if z0 < wt else 0.004
        rings = [self.ring(z0 - CHAMFER, "inset", slip, turn, worn), self.ring(z0 + CHAMFER, "course", slip, turn, worn)]
        # A course along the tide line, where the stain ends.
        split = None
        if z0 + CHAMFER + 0.2 < wt < z1 - 0.25:
            split = len(rings)
            rings.append(self.ring(self.tideline, "level", slip, turn, worn))
        rings.append(self.ring(top or z1, "top", slip, turn, worn * 0.5))
        if split is None:
            split = len(rings) - 1 if z1 <= wt else 0
        if split > 0:
            self.parts.append(self.skin(rings[: split + 1], WEED))
        if split < len(rings) - 1:
            self.parts.append(self.skin(rings[split:], WORN))
        if ledge:
            self.parts.append(tagged(cw.mesh(self.last, [tuple(range(SEG))], WORN, "ledge", recalc=False), grime=0.15))
            self.parts.append(tagged(cw.mesh(rings[0][0], [tuple(reversed(range(SEG)))], WORN, "foot", recalc=False), grime=0.5))
        self.last, self.z = rings[-1][0], z1
        return rings[-1]

    def skin(self, rings, mat):
        verts = [v for ring in rings for v in ring[0]]
        mesh = cw.mesh(verts, cw.grid_faces(len(rings), SEG, wrap_cols=True), mat, "drum", recalc=False)
        return tagged(mesh, [f for ring in rings for f in ring[1]], [g for ring in rings for g in ring[2]])

    def snap(self, height, slope, facing, spall, spall_at, slip=(0.0, 0.0), turn=0.0, ledge=False):
        """The last drum, snapped off: a jagged rim on a slant, a flake gone from one side, and a shell-like
        conchoidal break across the top that dips where the flake came away."""
        zt = self.z + height
        jag = [self.r.uniform(-0.035, 0.035) for _ in range(SEG)]
        p = [self.r.uniform(0, TAU) for _ in range(2)]
        notch = lambda a: spall * max(0.0, math.cos(a - spall_at)) ** 5
        rough = lambda a: 0.09 * math.sin(3 * a + p[0]) + 0.05 * math.sin(7 * a + p[1])
        rim = lambda a: zt + slope * math.cos(a - facing) - notch(a) + rough(a) + jag[round((a - self.phase - turn) / TAU * SEG) % SEG]
        verts = self.drum(height, slip, turn, top=rim, ledge=ledge)[0]
        cx, cy = slip
        mid = []
        for j in range(FLUTES):
            a = self.phase + turn + TAU * j / FLUTES
            k = 0.55 * self.width(zt) * self.r.uniform(0.85, 1.1)
            z = zt + 0.5 * slope * math.cos(a - facing) - 0.55 * notch(a) - 0.12 * math.cos(2 * (a - facing)) + 0.5 * rough(a)
            mid.append((cx + k * math.cos(a), cy + k * math.sin(a), z))
        centre = (cx + 0.08, cy - 0.05, zt - 0.14)
        faces = []
        for j in range(FLUTES):
            o, m, n = 2 * j, SEG + j, SEG + (j + 1) % FLUTES
            faces += [(o, o + 1, m), (o + 1, (o + 2) % SEG, n), (o + 1, n, m), (m, n, SEG + FLUTES)]
        cap = cw.mesh(list(verts) + mid + [centre], faces, WORN, "break", recalc=False)
        self.parts.append(tagged(cap, grime=0.06))
        return self

    def done(self):
        if self.lean:
            for p in self.parts:
                cw.place(p, rot=(0, math.degrees(self.lean), 0))
        return self.parts


def capital(z0, radius, phase, band=True):
    """The order's capital, from the thermal spire: a bronze band at the neck, a cup of twelve petals flaring out of
    the shaft with its flutes running on as the creases between them, and a round disc laid across the cup."""
    parts = []
    if band:
        neck = cw.lathe([(radius * 0.97, z0 - 0.4), (radius * 1.05, z0 - 0.35), (radius * 1.05, z0), (radius * 0.97, z0 + 0.05)],
                        "bronze", segments=16, name="band")
        parts.append(tagged(neck, grime=0.5))
    height, rings = 0.95 * radius, []
    for t in (0.0, 0.4, 0.75, 1.0):
        ring = []
        for i in range(SEG):
            a = phase + TAU * i / SEG
            lobe = 1.0 if i % 2 == 0 else -1.0
            r = radius * (0.97 + 0.55 * t ** 2.2) * (1 + 0.05 * lobe * t * t)
            ring.append((r * math.cos(a), r * math.sin(a), z0 + height * t - (0.05 * height * t ** 4 if lobe < 0 else 0.0)))
        rings.append(ring)
    cup = cw.mesh([v for ring in rings for v in ring], cw.grid_faces(len(rings), SEG, wrap_cols=True), WORN, "cup", recalc=False)
    zl, rd = z0 + height - 0.02, radius * 1.56
    disc = cw.lathe([(0, zl), (rd, zl), (rd, zl + 0.3 * radius), (0, zl + 0.3 * radius)], "bronze", segments=SEG, name="disc")
    # Bronze left out in the weather goes to verdigris, all but where it is worn bright.
    return parts + [tagged(cup), tagged(disc, grime=0.35)]


def column_capital():
    """A whole column still carrying its capital: three drums true on one another, the flutes running unbroken."""
    s = Shaft(W=1.5, seed=21, top=PLINTH + 6.9 + 1.0)
    for h in (2.4, 2.3, 2.2):
        s.drum(h)
    return s.done() + capital(s.z, s.radius, s.phase)


def column():
    """A column snapped low, its top drum shaken off true: slid aside and turned, so its flutes no longer meet."""
    s = Shaft(W=2.6, seed=9, top=PLINTH + 6.6)
    s.drum(2.4)
    s.drum(2.3, turn=0.06)
    return s.snap(1.9, 0.4, 0.8, 0.7, 2.6, slip=(0.16, -0.1), turn=0.21, ledge=True).done()


def column_tall():
    """The tallest wreck: four drums, the last broken high with a great flake gone from its seaward side."""
    s = Shaft(W=1.5, seed=33, top=PLINTH + 8.6)
    for h in (2.4, 2.3, 2.2):
        s.drum(h)
    return s.snap(1.7, 0.25, 4.0, 1.1, 0.9).done()


def column_leaning():
    """A column whose footing gave: the whole shaft leans off plumb, snapped steeply across its third drum."""
    s = Shaft(W=2.5, seed=47, top=PLINTH + 6.1, lean=11.0)
    s.drum(2.4)
    s.drum(2.2, turn=-0.04)
    return s.snap(1.5, 0.55, 3.4, 0.5, 5.6).done()


def column_stump():
    """All the sea has left of a column: drums furred with weed and a worn, broken crown awash at high water."""
    s = Shaft(W=3.9, seed=58, top=PLINTH + 5.7)
    s.drum(2.4)
    s.drum(2.3)
    return s.snap(1.0, 0.3, 1.9, 0.45, 4.4).done()


def lying_drum(length, radius, seed, at, yaw, roll, r):
    """A drum that fell and rolled: only its courses, cut crisp to the foot, the underside dark where it lay in the
    silt or the turf and the top bleached by the sun."""
    s = Shaft(W=-9.0, seed=seed, top=0.0, radius=radius, plinth=False)
    rings = [s.ring(z - length / 2, "course", (0.0, 0.0), 0.0, 0.01) for z in (0.0, length)]
    faces = cw.grid_faces(2, SEG, wrap_cols=True) + [tuple(reversed(range(SEG))), tuple(range(SEG, 2 * SEG))]
    piece = cw.mesh(rings[0][0] + rings[1][0], faces, WORN, "drum", recalc=False)
    cw.place(piece, rot=(0, 0, roll))
    cw.place(piece, at=at, rot=(0, 90, yaw))
    grime = [0.15 + 0.4 * min(max(at[2] + 0.08 - v.co.z, 0.0), 1.0) + 0.1 * r.random() for v in piece.data.vertices]
    return tagged(piece, rings[0][1] + rings[1][1], grime)


def column_fallen():
    """A column that came down whole: its drums lying in a line where they rolled apart, the capital beyond them."""
    r = random.Random(71)
    parts = [lying_drum(length, 1.0, 80 + k, (x, y, 0.62), yaw, roll, r)
             for k, (length, x, y, yaw, roll) in enumerate(((2.3, 0.0, 0.0, 6, 0), (2.1, 2.55, 0.35, 14, 40), (1.8, 4.9, 0.4, -9, 75)))]
    # Its bronze band burst when it struck and lies lost in the silt.
    for p in capital(0.0, 1.0, 0.0, band=False):
        parts.append(cw.place(p, at=(7.4, 1.0, 1.2), rot=(0, 160, 18)))
    return parts


# ---------------------------------------------------------------- ruins on the islets
#
# The same order left high on dry land, where no tide has reached it: rain has run down from every break, lichen has
# gathered on the beds and in the joints, soil has splashed up the feet, and the turf creeps over the lowest step.


def slab(size, at, seed, rot=(0.0, 0.0, 0.0), wear=0.1, chips=2):
    """A dressed block left out for ages: its top arrises worn round, a few deep chips knocked from them, and its
    bed open beneath, where it sits on the course below or in the ground."""
    r = random.Random(seed)
    hx, hy, hz = (v / 2 for v in size)
    per = 3
    rim = []
    for side, ((x0, y0), (x1, y1)) in enumerate((((-hx, -hy), (hx, -hy)), ((hx, -hy), (hx, hy)), ((hx, hy), (-hx, hy)), ((-hx, hy), (-hx, -hy)))):
        for k in range(per):
            f = k / per
            rim.append((x0 + (x1 - x0) * f, y0 + (y1 - y0) * f))
    n = len(rim)
    bite = [wear * r.uniform(0.7, 1.3) for _ in range(n)]
    for i in r.sample(range(n), chips):
        bite[i] = wear * r.uniform(2.5, 4.0)
        bite[(i + 1) % n] = max(bite[(i + 1) % n], wear * 1.8)
    verts, grime = [], []
    for z, inset, g in ((-hz, False, 0.35), (hz, False, 0.0), (hz, True, 0.0)):
        for (x, y), b in zip(rim, bite):
            sx, sy = (1 if x > 0 else -1), (1 if y > 0 else -1)
            ix = b * sx if abs(abs(x) - hx) < 1e-6 else 0.0
            iy = b * sy if abs(abs(y) - hy) < 1e-6 else 0.0
            if inset:
                verts.append((x - ix, y - iy, z + r.uniform(-0.03, 0.01)))
            else:
                verts.append((x, y, z - (b if z > 0 else 0.0)))
            # Lichen in blotches on the bed and in the chips; damp soil splashed up the foot.
            grime.append(g + 0.3 * r.random() ** 3 + (0.15 if b > wear * 2 else 0.0))
    faces = cw.grid_faces(3, n, wrap_cols=True) + [tuple(range(2 * n, 3 * n))]
    obj = cw.mesh(verts, faces, WORN, "slab", recalc=False)
    return tagged(cw.place(obj, at=at, rot=rot), grime=grime)


def ruin_a():
    """A column of the order snapped on its heaved stylobate: two drums that came off it lie where they rolled, and
    its capital beyond them, tipped on its side in the grass."""
    r = random.Random(5)
    parts = []
    # Two steps of slabs, the lower one heaved by roots and frost so its beds no longer run true.
    for k, (x, y) in enumerate(((-1.42, -1.42), (1.42, -1.42), (1.42, 1.42), (-1.42, 1.42))):
        lift = 0.16 if k == 1 else r.uniform(-0.05, 0.05)
        tilt = (5.0, -3.0) if k == 1 else (r.uniform(-1.5, 1.5), r.uniform(-1.5, 1.5))
        parts.append(slab((2.8, 2.8, 2.2), (x, y, 0.0 + lift), 10 + k, rot=(*tilt, r.uniform(-1.5, 1.5)), wear=0.12, chips=3))
    for k, x in enumerate((-1.1, 1.1)):
        parts.append(slab((2.16, 4.3, 0.8), (x, 0.03 * k, 1.5), 20 + k, rot=(r.uniform(-1, 1), r.uniform(-1, 1), 1.5 * k - 0.5), wear=0.09))
    s = Shaft(W=-9.0, seed=7, top=1.9 + 5.7, radius=1.45, plinth=False, base=1.9, taper=0.014)
    s.drum(2.2)
    s.drum(2.1, turn=0.05)
    parts += s.snap(1.4, 0.5, math.pi + 0.3, 0.55, 2.2, slip=(0.12, 0.08), turn=0.17, ledge=True).parts
    parts.append(lying_drum(2.1, 1.4, 90, (5.3, 1.3, 1.25), 28, 15, r))
    parts.append(lying_drum(1.9, 1.38, 91, (8.0, -1.0, 1.1), 64, 50, r))
    # The capital tore from the shaft at its neck, rolled, and settled on the rim of its disc.
    rim = 0.97 * 1.35
    ring = [(rim * math.cos(0.4 + TAU * i / SEG), rim * math.sin(0.4 + TAU * i / SEG), 0.0) for i in range(SEG)]
    neck = cw.mesh(ring + [(0.1, -0.05, 0.14)], [((i + 1) % SEG, i, SEG) for i in range(SEG)], WORN, "neck", recalc=False)
    for p in capital(0.0, 1.35, 0.4, band=False) + [tagged(neck, grime=0.05)]:
        parts.append(cw.place(p, at=(-4.9, 3.6, 2.4), rot=(0, 112, 30)))
    return parts


# An archivolt of two orders: a narrow soffit, and outside it a broader band stepping out across the face.
ARCH_R, ARCH_D, ARCH_C = 3.3, 2.2, Vector((1.0, 0.0, 1.3))
ARCH_SEC = [(0.0, -0.95), (1.0, -0.95), (1.15, -1.2), (ARCH_D, -1.2), (ARCH_D, 1.2), (1.15, 1.2), (1.0, 0.95), (0.0, 0.95)]
VOUSSOIRS = 11


def voussoir(a0, a1, seed, ragged=False):
    """One wedge of the arch between angles a0 and a1, its joint arrises chamfered so every joint reads as a dark
    line. A `ragged` stone broke across its head: its far end is a torn, shell-like face."""
    r = random.Random(seed)
    span = 0.08 / (ARCH_R + ARCH_D / 2)
    nc = ARCH_D / 2

    def section(a, inset=False, jag=0.0):
        out = []
        for n, y in ARCH_SEC:
            if inset:
                n, y = nc + (n - nc) * (1 - 0.14 / ARCH_D), y * (1 - 0.12 / 2.4)
            aa = a + (r.uniform(-jag, jag) if jag else 0.0)
            out.append(ARCH_C + Vector((math.cos(aa), 0.0, math.sin(aa))) * (ARCH_R + n) + Vector((0.0, y, 0.0)))
        return out
    rings = [section(a0, True), section(a0 + span)]
    if ragged:
        rings += [section((a0 + a1) / 2), section(a1, jag=0.14)]
    else:
        rings += [section(a1 - span), section(a1, True)]
    m = len(ARCH_SEC)
    verts = [tuple(v) for ring in rings for v in ring]
    faces = cw.grid_faces(len(rings), m, wrap_cols=True) + [tuple(reversed(range(m)))]
    last = (len(rings) - 1) * m
    if ragged:
        verts.append(tuple(ARCH_C + Vector((math.cos(a1 - 0.06), 0.0, math.sin(a1 - 0.06))) * (ARCH_R + nc)))
        faces += [(last + i, last + (i + 1) % m, len(verts) - 1) for i in range(m)]
    else:
        faces.append(tuple(last + i for i in range(m)))
    obj = cw.mesh(verts, faces, WORN, "voussoir")
    # Rain runs off the extrados and down the faces; lichen spots it; the torn head is fresh and pale.
    grime = [0.06 + 0.22 * r.random() ** 3 + 0.12 * max(0.0, (v.co - ARCH_C).length - ARCH_R - ARCH_D + 0.6) for v in obj.data.vertices]
    if ragged:
        grime[-1] = 0.0
    return tagged(obj, grime=grime)


def ruin_b():
    """An arch of the order springing from its pier, its voussoirs climbing past the crown before it broke off, the
    stones of its head lying where they fell. A bronze boss on the springer has gone to verdigris."""
    parts = [slab((3.0, 2.8, 1.4), (5.4, 0.0, -0.45), 30, rot=(1.0, -1.5, 2.0), wear=0.1),
             slab((3.2, 2.9, 0.75), (5.35, 0.02, 0.6), 31, rot=(0.0, 1.0, -1.0), wear=0.08),
             slab((3.7, 3.3, 0.35), (5.4, 0.0, 1.12), 32, wear=0.06, chips=3)]
    step = math.pi / VOUSSOIRS
    for k in range(6):
        parts.append(voussoir(k * step, (k + 1) * step, 40 + k))
    parts.append(voussoir(6 * step, 6.7 * step, 46, ragged=True))
    for k, (x, y, z, rot) in enumerate(((-3.6, 2.4, 0.9, (90, 8, 24)), (-0.4, -3.1, 0.7, (82, -38, 112)))):
        v = voussoir(-step / 2, step / 2, 50 + k)
        cw.place(v, at=-(ARCH_C + Vector((ARCH_R + ARCH_D / 2, 0.0, 0.0))))
        parts.append(cw.place(v, at=(x, y, z), rot=rot))
    a = 0.6 * step
    boss = cw.lathe([(0, 0), (0.42, 0), (0.42, 0.08), (0.3, 0.14), (0.12, 0.24), (0, 0.24)], "bronze", segments=12, name="boss")
    cw.place(boss, rot=(90, 0, 0))
    centre = ARCH_C + Vector((math.cos(a), 0.0, math.sin(a))) * (ARCH_R + 1.68) + Vector((0.0, -1.2, 0.0))
    parts.append(tagged(cw.place(boss, at=centre), grime=0.55))
    return parts


def weather(obj, crisp=1.2):
    """Darkens the baked occlusion by the grime laid down with the stone, and turns the shaft's normals so each
    flute shades as a hollow between sharp arrises: smooth across a flute bottom, broken and turned hard at an arris."""
    me = obj.data
    arris = [d.value for d in me.attributes["arris"].data]
    grime = [d.value for d in me.attributes["grime"].data]
    shade = me.color_attributes["shade"]
    for i, d in enumerate(shade.data):
        r, g, b, a = d.color
        d.color = (r * (1.0 - grime[i]), g, b, a)
    corner = [c.vector.copy() for c in me.corner_normals]
    shaft = [p for p in me.polygons if all(arris[v] for v in p.vertices)]
    around = {}
    for p in shaft:
        for v in p.vertices:
            around[v] = around.get(v, Vector()) + p.normal
    for e in me.edges:
        if arris[e.vertices[0]] > 0 and arris[e.vertices[1]] > 0:
            e.use_edge_sharp = True
    for p in shaft:
        for li in p.loop_indices:
            v = me.loops[li].vertex_index
            mean = around[v].normalized()
            corner[li] = mean if arris[v] < 0 else (p.normal + crisp * (p.normal - mean)).normalized()
    me.normals_split_custom_set(corner)
    for name in ("arris", "grime"):
        me.attributes.remove(me.attributes[name])


def driftwood():
    """A bleached, wave-worn branch lying in the sand: a stub of root at one end and two snapped limbs."""
    mat = "alabaster_dark"
    parts = [limb(bezier((-2.6, 0, 0.12), (-1.0, 0.3, 0.3), (0.8, -0.2, 0.22), (2.5, 0.25, 0.1), 7), 0.2, 0.07, 6, mat=mat)]
    parts.append(limb(bezier((0.3, 0.0, 0.24), (0.7, 0.5, 0.45), (1.0, 0.9, 0.5), (1.2, 1.4, 0.42), 4), 0.07, 0.025, 4, mat=mat))
    parts.append(limb(bezier((-1.2, 0.2, 0.28), (-1.4, -0.4, 0.5), (-1.5, -0.8, 0.6), (-1.5, -1.2, 0.62), 4), 0.06, 0.02, 4, mat=mat))
    for k, az in enumerate((2.4, 3.3, 4.1)):
        d = heading(az, -0.15)
        root = Vector((-2.6, 0, 0.12))
        parts.append(limb([tuple(root), tuple(root + d * 0.5), tuple(root + d * 0.95 + Vector((0, 0, -0.1)))], 0.09, 0.02, 4, mat=mat))
    return parts


def pebble(radius, squash, seed, mat="basalt"):
    r = random.Random(seed)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=radius)
    # Tumbled before it is flattened, so the outline seen from above is an irregular round, not the sphere's pentagon.
    turn = Euler((r.uniform(0, TAU), r.uniform(0, TAU), 0)).to_matrix()
    stretch = r.uniform(1.0, 1.35)
    for v in bm.verts:
        v.co = turn @ v.co
        v.co.x *= stretch
        v.co.z *= squash
    verts = [tuple(v.co) for v in bm.verts]
    faces = [tuple(v.index for v in f.verts) for f in bm.faces]
    bm.free()
    return cw.mesh(verts, faces, mat, "pebble")


def strand():
    """What the tide leaves on the strandline: sea-smoothed pebbles and pale cockle shells in a loose drift."""
    r = random.Random(41)
    parts = []
    for k in range(4):
        p = pebble(r.uniform(0.06, 0.13), r.uniform(0.45, 0.7), 60 + k, "basalt" if k % 2 else "alabaster_dark")
        parts.append(cw.place(p, at=(r.uniform(-0.9, 0.9), r.uniform(-0.5, 0.5), 0.02), rot=(0, 0, r.uniform(0, 360))))
    for k in range(4):
        shell = cw.lathe([(0, 0.0), (0.09, 0.0), (0.075, 0.03), (0.0, 0.045)], "ceramic", segments=7)
        parts.append(cw.place(shell, at=(r.uniform(-1.0, 1.0), r.uniform(-0.6, 0.6), 0.0), rot=(r.uniform(-20, 20), r.uniform(-20, 20), r.uniform(0, 360))))
    return parts


def marram():
    """A tuft of marram grass: stiff narrow blades from one root, arching out and leaning with the wind. Two-sided."""
    r = random.Random(31)
    verts, faces = [], []
    for k in range(13):
        az = r.uniform(0, TAU)
        lean, tall, w = r.uniform(0.2, 0.65), r.uniform(0.55, 1.0), r.uniform(0.022, 0.036)
        d = Vector((math.cos(az), math.sin(az), 0.0))
        side = Vector((-d.y, d.x, 0.0))
        base = d * 0.07 + Vector((0, 0, -0.08))
        mid = base + d * lean * tall * 0.3 + Vector((0, 0, tall * 0.55))
        tip = base + d * lean * tall + Vector((0, 0, tall))
        for face_side in (1, -1):
            i = len(verts)
            verts += [base - side * w, base + side * w, mid - side * w * 0.6, mid + side * w * 0.6, tip]
            quad, top = (i, i + 1, i + 3, i + 2), (i + 2, i + 3, i + 4)
            faces += [quad, top] if face_side > 0 else [tuple(reversed(quad)), tuple(reversed(top))]
    return [cw.mesh(verts, faces, "verdigris", "blades", recalc=False)]


# ---------------------------------------------------------------- finds: one small thing left on each islet


def find_gear():
    """A tooth of some great bronze wheel, standing half sunk in the sand where it fell, its rim worn bright."""
    R, rim, teeth = 1.9, 0.34, 5
    span = math.radians(80)
    outline, w = [], span / teeth
    for k in range(teeth):
        # Each tooth: a gap of bare rim, then flanks narrowing to a flat tip.
        for f, lift in ((0.0, 0.0), (0.22, 0.0), (0.36, 0.26), (0.64, 0.26), (0.78, 0.0)):
            t = -span / 2 + w * (k + f)
            outline.append(((R + lift) * math.sin(t), (R + lift) * math.cos(t)))
    outline.append((R * math.sin(span / 2), R * math.cos(span / 2)))
    for i in range(6):
        t = span / 2 - span * i / 5
        outline.append(((R - rim) * math.sin(t), (R - rim) * math.cos(t)))
    wheel = cw.prism(outline, 0.32, "bronze", bevel_width=0.03, name="gear")
    spoke = cw.box((0.22, 0.24, 0.9), "bronze", at=(0.0, 0.0, R - rim - 0.42), bevel_width=0.03, segments=1)
    parts = [wheel, spoke]
    for o in parts:
        cw.place(o, at=(0, 0, -1.45), rot=(0, 14, 0))
    return parts


def find_lens():
    """A lens from a fallen instrument in its brass ring, propped where it came down against a block of basalt."""
    ring = cw.ring(0.55, cw.circle(0.07, 8, 1.4), "brass", segments=28, name="ring")
    glass = cw.lathe([(0, -0.035), (0.5, -0.012), (0.5, 0.012), (0, 0.035)], "lacquer", segments=24, name="glass")
    lens = [ring, glass]
    for o in lens:
        cw.place(o, at=(0, 0, 0.0), rot=(62, 0, 0))
        cw.place(o, at=(0, 0.15, 0.42))
    block = rock((0.5, 0.36), 0.55, 77, sides=5, chips=4)
    for o in block:
        cw.place(o, at=(0, -0.45, 0.25))
    return lens + block


def find_bell():
    """A bronze bell on a weathered post at the water's edge, as if it once called boats in out of the mist."""
    post = cw.box((0.2, 0.2, 2.5), "alabaster_dark", at=(0, 0, 0.85), bevel_width=0.03, segments=1, taper=0.8)
    arm = cw.box((1.0, 0.16, 0.16), "alabaster_dark", at=(0.38, 0, 1.98), bevel_width=0.025, segments=1)
    brace = cw.box((0.5, 0.1, 0.1), "alabaster_dark", at=(0.16, 0, 1.76), bevel_width=0.02, segments=1)
    cw.place(brace, rot=(0, -40, 0))
    cw.place(brace, at=(0.0, 0, 0.0))
    bell = cw.lathe([(0, 0.34), (0.08, 0.33), (0.13, 0.27), (0.15, 0.12), (0.2, 0.03), (0.23, 0.0), (0.21, -0.01), (0, 0.06)],
                    "bronze", segments=16, closed=True, name="bell")
    cw.place(bell, at=(0.74, 0, 1.52))
    hanger = cw.box((0.04, 0.04, 0.12), "bronze", at=(0.74, 0, 1.9))
    stones = [cw.place(pebble(0.26, 0.6, 81 + k), at=(0.22 * math.cos(k * 2.1), 0.22 * math.sin(k * 2.1), 0.02)) for k in range(3)]
    parts = [post, arm, brace, bell, hanger] + stones
    for o in parts:
        cw.place(o, rot=(3, -4, 0))
    return parts


def find_shrine():
    """A wayside shrine no taller than a child: a niche of alabaster under a pitched cap, a ceramic bowl inside,
    and in the bowl a wick that the waking realm lights."""
    parts = [cw.box((0.95, 0.66, 0.24), "alabaster", at=(0, 0, 0.06), bevel_width=0.03, segments=1),
             cw.box((0.8, 0.12, 0.72), "alabaster", at=(0, 0.22, 0.54), bevel_width=0.02, segments=1)]
    for x in (-0.33, 0.33):
        parts.append(cw.place(cw.lathe([(0.0, 0.0), (0.065, 0.0), (0.05, 0.08), (0.045, 0.6), (0.065, 0.66), (0.0, 0.66)], "alabaster",
                                       segments=10, name="pillar"), at=(x, -0.18, 0.18)))
    roof = cw.prism([(-0.6, 0.0), (0.6, 0.0), (0.0, 0.36)], 0.78, "alabaster", bevel_width=0.02, name="roof")
    parts.append(cw.place(roof, at=(0, 0.02, 0.86)))
    parts.append(cw.place(cw.lathe([(0, 0), (0.07, 0.0), (0.06, 0.12), (0.0, 0.2)], "bronze", segments=8, name="finial"), at=(0, 0.02, 1.2)))
    parts.append(cw.place(cw.lathe([(0.0, 0.0), (0.06, 0.0), (0.13, 0.07), (0.12, 0.08), (0.05, 0.03), (0.0, 0.03)], "ceramic", segments=12,
                                   name="bowl"), at=(0, -0.04, 0.18)))
    parts.append(cw.place(cw.lathe([(0.0, 0.0), (0.04, 0.03), (0.032, 0.09), (0.0, 0.17)], "glow", segments=6, name="wick"), at=(0, -0.04, 0.24)))
    return parts


def islands(me, faces):
    """Vertex index sets of each connected island among `faces` (polygon indices)."""
    wanted = set(faces)
    neighbours = {}
    for f in faces:
        vs = me.polygons[f].vertices
        for v in vs:
            neighbours.setdefault(v, set()).update(vs)
    seen, out = set(), []
    for start in neighbours:
        if start in seen:
            continue
        stack, island = [start], []
        seen.add(start)
        while stack:
            v = stack.pop()
            island.append(v)
            for w in neighbours[v]:
                if w not in seen:
                    seen.add(w)
                    stack.append(w)
        out.append(island)
    return out if wanted else []


def soften(obj, amount=1.0):
    """Shades each tier of foliage as one soft dome: normals bend toward an ellipsoid round the tier, lit on top,
    turned out at the rim and down beneath. The tier's leaf points are marked in the shade alpha, 0 at the
    middle to 1 at the tips, for the engine's rim light and flutter."""
    me = obj.data
    leaf = {i for i, m in enumerate(me.materials) if m.name.startswith("verdigris")}
    shade = me.color_attributes["shade"]
    normals = [v.normal.copy() for v in me.vertices]
    for island in islands(me, [p.index for p in me.polygons if p.material_index in leaf]):
        co = [me.vertices[i].co for i in island]
        lo = Vector((min(c.x for c in co), min(c.y for c in co), min(c.z for c in co)))
        hi = Vector((max(c.x for c in co), max(c.y for c in co), max(c.z for c in co)))
        centre = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z + 0.4 * (hi.z - lo.z)))
        half = Vector((max((hi.x - lo.x) / 2, 1e-3), max((hi.y - lo.y) / 2, 1e-3), max(0.6 * (hi.z - lo.z), 1e-3)))
        reach = max(math.hypot(c.x - centre.x, c.y - centre.y) for c in co) or 1.0
        # Occlusion is evened out across a tier, so its leaf points and notches do not streak it with creases,
        # while a tier deep in the crown stays darker than one out in the open.
        mean = sum(shade.data[i].color[0] for i in island) / len(island)
        side = 1.0 if sum(normals[i].z for i in island) >= 0 else -1.0
        for i, c in zip(island, co):
            d = c - centre
            # The normal of a full, soft dome over the same spot, so leaf points and notches shade alike and a whole
            # tier reads as one lit mass, turning away only gently toward its rim.
            ex, ey = d.x / half.x, d.y / half.y
            rho = min(math.hypot(ex, ey), 1.0) * 0.6
            dome = Vector((ex * 0.6, ey * 0.6, side * math.sqrt(1.0 - rho * rho)))
            if dome.length > 1e-6:
                normals[i] = normals[i].lerp((dome.normalized() + Vector((0, 0, 0.3))).normalized(), amount).normalized()
            t = min(max((math.hypot(d.x, d.y) / reach - 0.7) / 0.25, 0.0), 1.0)
            r, g, b, _ = shade.data[i].color
            shade.data[i].color = (mean + (r - mean) * 0.3, g, b, t * t * (3 - 2 * t))
    me.normals_split_custom_set_from_vertices(normals)


def round_off(obj):
    """Sea-smoothed: each pebble and shell shades as the ellipsoid round it, so a low-poly stone reads worn round."""
    me = obj.data
    me.shade_smooth()
    normals = [v.normal.copy() for v in me.vertices]
    for island in islands(me, [p.index for p in me.polygons]):
        co = [me.vertices[i].co for i in island]
        lo = Vector((min(c.x for c in co), min(c.y for c in co), min(c.z for c in co)))
        hi = Vector((max(c.x for c in co), max(c.y for c in co), max(c.z for c in co)))
        centre = (lo + hi) / 2
        half = Vector((max((hi.x - lo.x) / 2, 1e-3), max((hi.y - lo.y) / 2, 1e-3), max((hi.z - lo.z) / 2, 1e-3)))
        for i, c in zip(island, co):
            d = c - centre
            n = Vector((d.x / half.x ** 2, d.y / half.y ** 2, d.z / half.z ** 2))
            if n.length > 1e-6:
                normals[i] = n.normalized()
    me.normals_split_custom_set_from_vertices(normals)


def mark(obj, slot):
    """Sets the shade alpha to 1 on faces of `slot` and 0 elsewhere: on a grass, which parts are flower heads."""
    me = obj.data
    shade = me.color_attributes["shade"]
    heads = {v for p in me.polygons if me.materials[p.material_index].name.startswith(slot) for v in p.vertices}
    for i in range(len(me.vertices)):
        r, g, b, _ = shade.data[i].color
        shade.data[i].color = (r, g, b, 1.0 if i in heads else 0.0)


# ---------------------------------------------------------------- assemble

BUILDERS = [("tree_a", tree_a), ("tree_b", tree_b), ("shrub", shrub), ("rock_a", lambda: boulders(1, 4, 3.4, 4.2, 9.0)),
            ("rock_b", lambda: columns(4) + rock((3.6, 2.4), 3.0, 8)), ("rock_c", lambda: rock((2.2, 1.8), 3.2, 3, sides=5)),
            ("ruin_a", ruin_a), ("ruin_b", ruin_b), ("column", column), ("column_capital", column_capital), ("column_tall", column_tall),
            ("column_leaning", column_leaning), ("column_stump", column_stump), ("column_fallen", column_fallen),
            ("driftwood", driftwood), ("strand", strand), ("find_gear", find_gear), ("find_lens", find_lens), ("find_bell", find_bell),
            ("find_shrine", find_shrine), ("thrift", thrift), ("marram", marram)]

nodes = []
for i, (name, build) in enumerate(BUILDERS):
    node = cw.join(build(), name)
    nodes.append(node)

# bake each piece standing alone on its own patch of ground, then bring it home
for i, node in enumerate(nodes):
    node.location = (i * 60.0, 0, 0)
growing = {"tree_a", "tree_b", "shrub", "thrift", "marram"}
# Basalt is welded whole, so the engine can coarsen it with distance; it draws its facets flat from the screen.
stones = {"rock_a", "rock_b", "rock_c"}
plants = [n for n in nodes if n.name in growing]
cw.finish(plants, max_edge=3.0, smooth_angle=80, ao_distance=4.0, ao_samples=40, floor=0.0)
cw.finish([n for n in nodes if n.name in stones], max_edge=3.0, smooth_angle=180, ao_distance=4.0, ao_samples=40, floor=0.0)
cw.finish([n for n in nodes if n.name not in growing | stones], max_edge=3.0, ao_distance=4.0, ao_samples=40, floor=0.0)
for node in nodes:
    if node.name == "strand":
        round_off(node)
    elif node.name.startswith(("column", "ruin")):
        weather(node)
for plant in plants:
    if plant.name in ("thrift", "marram"):
        mark(plant, "cloth")
    else:
        soften(plant)
layout = os.environ.get("CW_LAYOUT")
for i, node in enumerate(nodes):
    node.location = ((i % 5) * 24.0 - 48.0, (i // 5) * 26.0 - 26.0, 0) if layout else (0, 0, 0)
cw.export("r1-islet-flora-layout" if layout else "r1-islet-flora")
