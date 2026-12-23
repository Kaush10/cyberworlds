"""Realm 1, The Glass Meridian: three tide obelisks.

Twisted basalt instruments that measured the tide and the sun. A stepped plinth stands on the seabed, the
shaft is pinched where the tide has worn it, four alabaster inlays spiral up its grooved arrises, a bronze
gauge climbs one face with a float riding at the waterline, glowing slits run up the opposite face, and the
head carries a bronze-lined sighting eye under a pyramidion crowned by a brass sighting ring.

Every node is modelled at the origin with its pivot at the waterline centre.
"""

import math
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import cwlib as cw  # noqa: E402
from mathutils import Vector  # noqa: E402

TAU = cw.TAU
SEABED = -14.0
PLINTH_TOP = -5.0
HULL_REACH = 6.5  # how high a hull riding the swell touches stone
CROWN_SPIKE = 6.8  # how far the broken crown's spikes can rise above the break
UP = Vector((0, 0, 1))
PER_FACE = 4


class Acc:
    """Collects many small solids into one mesh per material."""

    def __init__(self):
        self.parts = {}

    def add(self, mat, verts, faces):
        vs, fs = self.parts.setdefault(mat, ([], []))
        base = len(vs)
        vs.extend(verts)
        fs.extend(tuple(i + base for i in f) for f in faces)

    def frame_box(self, mat, centre, u, v, w, hu, hv, hw):
        c = Vector(centre)
        verts = [c + u * (su * hu) + v * (sv * hv) + w * (sw * hw) for sw in (-1, 1) for sv in (-1, 1) for su in (-1, 1)]
        faces = [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)]
        self.add(mat, verts, faces)

    def tube(self, mat, path, outward, radius, sides=6):
        """A rounded bar along `path`; `outward[i]` orients the section so it does not roll."""
        verts = []
        for i, p in enumerate(path):
            ahead, behind = path[min(i + 1, len(path) - 1)], path[max(i - 1, 0)]
            t = (ahead - behind).normalized()
            n = (outward[i] - t * outward[i].dot(t)).normalized()
            b = t.cross(n)
            verts += [p + (n * math.cos(TAU * k / sides) + b * math.sin(TAU * k / sides)) * radius for k in range(sides)]
        faces = cw.grid_faces(len(path), sides, wrap_cols=True)
        faces += [tuple(reversed(range(sides))), tuple((len(path) - 1) * sides + k for k in range(sides))]
        self.add(mat, verts, faces)

    def build(self, name):
        return [cw.mesh(vs, fs, mat, f"{name}_{mat}") for mat, (vs, fs) in self.parts.items()]


def loft_rows(sections, mat, name, cap_bottom=True, cap_top=True):
    n = len(sections[0])
    verts = [v for s in sections for v in s]
    faces = cw.grid_faces(len(sections), n, wrap_cols=True)
    if cap_bottom:
        faces.append(tuple(reversed(range(n))))
    if cap_top:
        faces.append(tuple((len(sections) - 1) * n + i for i in range(n)))
    obj = cw.mesh(verts, faces, mat, name)
    cw.weld(obj)
    return obj


def spaced(z0, z1, step):
    n = max(2, int(math.ceil((z1 - z0) / step)) + 1)
    return [z0 + (z1 - z0) * i / (n - 1) for i in range(n)]


AX, AY = 0.8, 1.25  # lozenge section: broad faces face local +-X, so the twist reads from every side
BULGE = 0.07


class Obelisk:
    def __init__(self, height, base, twist, broken, seed):
        # `height` is the overall top: the sighting ring's crest, or the highest spike of a broken crown
        ring_rise = 0.622 * base + 0.18  # the sighting ring stands this far above self.h (see pyramidion)
        self.h, self.w0, self.turn, self.broken = height - (0.0 if broken else ring_rise), base, math.radians(twist), broken
        self.rng = random.Random(seed)
        self.cap_h = 0.0 if broken else 3.2 * base
        self.neck = height - CROWN_SPIKE if broken else self.h - self.cap_h
        self.noise = [self.rng.uniform(-1, 1) for _ in range(80 * 4 * PER_FACE)]

    def hw(self, z):
        """Half-width of the shaft: flared foot, tide-worn waist, entasis, necking."""
        t = min(1.0, max(0.0, (z - PLINTH_TOP) / (self.neck - PLINTH_TOP)))
        width = self.w0 * (1 - 0.46 * t + 0.08 * math.sin(math.pi * t**0.8))
        foot = 0.22 * math.exp(-(((z - PLINTH_TOP) / 2.0) ** 2))
        waist = 0.27 * math.exp(-(((z - 0.8) / 2.9) ** 2))
        return width * (1 + foot - waist)

    def twist(self, z):
        t = max(0.0, (z - PLINTH_TOP) / (self.h - PLINTH_TOP))
        return self.turn * (0.75 * t + 0.25 * t * t)

    def local(self, hw):
        x, y, g, b = hw * AX, hw * AY, 0.2 * hw, BULGE * hw
        q = 0.92 * g
        return [
            (x, -y + g), (x + b, 0), (x, y - g), (x - q, y - q),
            (x - g, y), (0, y + b * 0.6), (-x + g, y), (-x + q, y - q),
            (-x, y - g), (-x - b, 0), (-x, -y + g), (-x + q, -y + q),
            (-x + g, -y), (0, -y - b * 0.6), (x - g, -y), (x - q, -y + q),
        ]

    def section(self, z, grow=0.0, row=0, erode=0.0, hw=None):
        hw = self.hw(z) if hw is None else hw
        rot = self.twist(z)
        cr, sr = math.cos(rot), math.sin(rot)
        out = []
        for i, (x, y) in enumerate(self.local(hw)):
            d = math.hypot(x, y)
            k = (d + grow) / d * (1 + erode * self.noise[(row * 16 + i) % len(self.noise)])
            out.append(Vector(((x * cr - y * sr) * k, (x * sr + y * cr) * k, z)))
        return out

    def face(self, z, face, grow=0.0):
        """Middle of a face (0 = +X broad, 1 = +Y narrow, ...), its outward normal and horizontal tangent."""
        a = self.twist(z) + face * TAU / 4
        n = Vector((math.cos(a), math.sin(a), 0))
        t = Vector((-math.sin(a), math.cos(a), 0))
        hw = self.hw(z)
        dist = (hw * AX if face % 2 == 0 else hw * AY) + BULGE * hw * (1.0 if face % 2 == 0 else 0.6)
        return n * (dist + grow) + Vector((0, 0, z)), n, t

    def groove(self, z, corner, inset=0.0):
        hw = self.hw(z)
        x, y, rot = self.local(hw)[4 * corner + 3] + (self.twist(z),)
        p = Vector((x * math.cos(rot) - y * math.sin(rot), x * math.sin(rot) + y * math.cos(rot), 0))
        d = p.normalized()
        return p - d * inset + Vector((0, 0, z)), d


def plinth(ob, parts):
    """Three chamfered basalt steps with an alabaster course, and a few fallen blocks around them."""
    w = ob.w0
    for i, (z0, z1, half) in enumerate([(SEABED - 1.0, -10.4, 2.1 * w), (-10.4, -7.6, 1.78 * w), (-7.6, PLINTH_TOP + 0.4, 1.5 * w)]):
        b = cw.box((2 * half, 2 * half, z1 - z0), "basalt", at=(0, 0, (z0 + z1) / 2), bevel_width=0.12 * w, segments=1, taper=0.965)
        parts.append(cw.place(b, rot=(0, 0, 4.0 * i)))
    course = cw.box((3.3 * w, 3.3 * w, 1.0), "alabaster_dark", at=(0, 0, -10.2), bevel_width=0.2, segments=1)
    parts.append(cw.place(course, rot=(0, 0, 2.0)))
    for k in range(6):
        a = ob.rng.uniform(0, TAU)
        r = ob.rng.uniform(2.4, 3.1) * w
        s = ob.rng.uniform(0.45, 0.85) * w
        rock = cw.box((s, s * 0.75, s * 0.55), "basalt", bevel_width=0.2 * s, segments=1)
        parts.append(cw.place(rock, at=(r * math.cos(a), r * math.sin(a), SEABED + 0.2 * s), rot=(ob.rng.uniform(-25, 25), ob.rng.uniform(-25, 25), math.degrees(a))))


def shaft(ob, parts):
    top = ob.neck + (0.0 if ob.broken else 0.3)
    zs = spaced(PLINTH_TOP - 0.6, -4.0, 0.7)[:-1] + spaced(-4.0, 5.0, 0.6)[:-1] + spaced(5.0, top, 2.6)
    sections = []
    for row, z in enumerate(zs):
        erode = 0.045 * math.exp(-(((z - 0.4) / 2.8) ** 2)) + (0.025 if z < -3.0 else 0.0)
        sections.append(ob.section(z, row=row, erode=erode))
    if not ob.broken:
        body = loft_rows(sections, "basalt", "shaft")
        parts.append(body)
        return body
    last = sections[-1]
    n = len(last)
    tip = []
    for i, v in enumerate(last):
        lift = ob.rng.uniform(0.2, 2.6) + (CROWN_SPIKE - 2.6) * max(0.0, math.cos(i * TAU / n - 0.9)) ** 2
        tip.append(Vector((v.x * 0.93, v.y * 0.93, v.z + lift)))
    sections.append(tip)
    body = loft_rows(sections, "basalt", "shaft", cap_top=False)
    centre = sum(tip, Vector()) / n
    centre.z = min(v.z for v in tip) + 0.9
    crown = cw.mesh(tip + [centre], [(i, (i + 1) % n, n) for i in range(n)], "basalt", "crown")
    parts += [body, crown]
    return body


def inlays(ob, parts):
    """Alabaster bars spiralling up the four grooved arrises."""
    acc = Acc()
    z0, z1 = 5.5, ob.neck - (1.5 if ob.broken else 0.6)
    zs = spaced(z0, z1, 2.4)
    r = 0.1 * ob.w0
    for c in range(4):
        pts = [ob.groove(z, c, inset=-0.2 * r) for z in zs]
        acc.tube("alabaster", [p for p, _ in pts], [d for _, d in pts], r, sides=6)
    parts += acc.build("inlay")


def bands(ob, parts, heights):
    """Paired thin alabaster bands."""
    for z0 in heights:
        for dz in (0.0, 1.5):
            z = z0 + dz
            rows = [(z - 0.32, 0.22), (z - 0.18, 0.36), (z + 0.18, 0.36), (z + 0.32, 0.22)]
            parts.append(loft_rows([ob.section(zz, grow=g) for zz, g in rows], "alabaster", "band"))


def collar(ob, parts, z0, z1, mat, proud, name="collar"):
    rows = [(z0, proud * 0.45), (z0 + 0.3, proud), (z1 - 0.3, proud), (z1, proud * 0.45)]
    parts.append(loft_rows([ob.section(z, grow=g) for z, g in rows], mat, name))


def pyramidion(ob, parts):
    z = ob.neck - 0.2
    collar(ob, parts, z - 1.6, z + 0.45, "alabaster", proud=0.5)
    base = ob.section(z, grow=0.3)
    mid = [Vector((v.x * 0.56, v.y * 0.56, z + ob.cap_h * 0.42)) for v in base]
    apex = Vector((0, 0, ob.h - 1.1 * ob.w0))
    n = len(base)
    faces = cw.grid_faces(2, n, wrap_cols=True) + [(n + i, n + (i + 1) % n, 2 * n) for i in range(n)]
    faces.append(tuple(reversed(range(n))))
    parts.append(cw.mesh(base + mid + [apex], faces, "bronze", "pyramidion"))
    # the sighting ring: a brass annulus standing on the apex, square to the eye
    a = math.degrees(ob.twist(z))
    rad = 0.85 * ob.w0
    w, d = 0.09 * ob.w0 + 0.18, 0.07 * ob.w0 + 0.12
    sec = [(w, -d * 0.6), (w, d * 0.6), (w * 0.6, d), (-w * 0.6, d), (-w, d * 0.6), (-w, -d * 0.6), (-w * 0.6, -d), (w * 0.6, -d)]
    ring = cw.ring(rad, sec, "brass", segments=40)
    cw.place(ring, rot=(0, 90, 0))
    cw.place(ring, at=(0, 0, apex.z + rad * 0.92), rot=(0, 0, a))
    boss = cw.lathe([(0, -0.1), (0.55, 0.0), (0.42, 0.6), (0.0, 0.75)], "brass", segments=12)
    cw.place(boss, at=(0, 0, apex.z - 0.25), scale=ob.w0 / 4)
    parts += [ring, boss]


def eye(ob, body, parts, z):
    """A bronze-lined sighting eye through the broad faces, ringed by graduated dials, with a reticle."""
    a = ob.twist(z)
    turn = math.degrees(a)
    hw = ob.hw(z)
    r = hw * AY * 0.42
    half = hw * (AX + BULGE)
    cutter = cw.lathe([(0, -half - 2), (r, -half - 2), (r, half + 2), (0, half + 2)], "basalt", segments=24, name="eyecut")
    cw.place(cutter, rot=(0, 90, 0))
    cw.place(cutter, at=(0, 0, z), rot=(0, 0, turn))
    cw.cut(body, cutter)
    prof = [
        (r - 0.3, -half - 0.5), (r + 0.55, -half - 0.5), (r + 0.55, -half + 0.2), (r + 0.06, -half + 0.45),
        (r + 0.06, half - 0.45), (r + 0.55, half - 0.2), (r + 0.55, half + 0.5), (r - 0.3, half + 0.5),
    ]
    parts.append(cw.place(cw.place(cw.lathe(prof, "bronze", segments=28, closed=True, name="liner"), rot=(0, 90, 0)), at=(0, 0, z), rot=(0, 0, turn)))
    acc = Acc()
    n_dir = Vector((math.cos(a), math.sin(a), 0))
    t_dir = Vector((-math.sin(a), math.cos(a), 0))
    for side in (-1, 1):
        c = Vector((0, 0, z)) + n_dir * side * (half + 0.15)
        dial = cw.ring(r + 1.0, [(-0.34, -0.3), (0.34, -0.3), (0.34, 0.3), (-0.34, 0.3)], "alabaster", segments=36)
        cw.place(dial, rot=(0, 90, 0))
        parts.append(cw.place(dial, at=tuple(c), rot=(0, 0, turn)))
        for k in range(24):
            ang = TAU * k / 24
            radial = t_dir * math.cos(ang) + UP * math.sin(ang)
            tang = t_dir * -math.sin(ang) + UP * math.cos(ang)
            long = k % 6 == 0
            acc.frame_box("brass", c + n_dir * side * 0.36 + radial * (r + 1.0 + (0.3 if long else 0.0)), radial, n_dir, tang, 0.7 if long else 0.26, 0.12, 0.08)
    for v in (t_dir, UP):
        acc.frame_box("brass", Vector((0, 0, z)), v, n_dir, v.cross(n_dir), r, 0.1, 0.1)
    parts += acc.build("dial")
    ret = cw.ring(r * 0.5, [(-0.1, -0.1), (0.1, -0.1), (0.1, 0.1), (-0.1, 0.1)], "brass", segments=20)
    cw.place(ret, rot=(0, 90, 0))
    parts.append(cw.place(ret, at=(0, 0, z), rot=(0, 0, turn)))


def gauge(ob, parts, z0, z1, face=1):
    """A bronze tide scale ticked every metre, numbered by brass studs every ten, following the twist."""
    acc = Acc()
    zs = spaced(z0, z1, 1.0)
    w, proud = 0.2 * ob.w0 + 0.35, 0.6
    verts, faces = [], []
    for z in zs:
        p, n, t = ob.face(z, face)
        verts += [p + t * (sx * w) + n * sy for sx, sy in ((-1, -0.5), (1, -0.5), (1, proud), (-1, proud))]
    m = len(zs)
    for i in range(m - 1):
        a, b = 4 * i, 4 * i + 4
        faces += [(a + k, a + (k + 1) % 4, b + (k + 1) % 4, b + k) for k in range(4)]
    faces += [(3, 2, 1, 0), (4 * m - 4, 4 * m - 3, 4 * m - 2, 4 * m - 1)]
    acc.add("bronze", verts, faces)
    for i, z in enumerate(zs[1:-1], start=1):
        p, n, t = ob.face(z, face)
        if i % 5 == 0:
            acc.frame_box("brass", p + n * (proud + 0.14), t, n, UP, w + 0.35, 0.16, 0.14)
        else:
            acc.frame_box("brass", p + t * (-w * 0.45) + n * (proud + 0.12), t, n, UP, w * 0.55, 0.12, 0.08)
        if i % 10 == 0:
            tab = p + t * (w + 1.0) + n * 0.25
            acc.frame_box("alabaster", tab, t, n, UP, 0.75, 0.32, 1.1)
            for k in range(min(i // 10, 4)):
                acc.frame_box("brass", tab + n * 0.38 + UP * (0.65 - 0.43 * k), t, n, UP, 0.22, 0.14, 0.14)
    # the float: a verdigris cursor riding the scale at the waterline, with a brass index
    p, n, t = ob.face(0.9, face)
    acc.frame_box("verdigris", p + n * (proud + 0.3), t, n, UP, w + 0.55, 0.45, 0.8)
    acc.frame_box("brass", p + n * (proud + 0.85) + t * (w + 0.5), t, n, UP, 0.6, 0.16, 0.13)
    parts += acc.build("gauge")


def slits(ob, body, parts, z0, z1, face=2, height=3.2, gap=1.6):
    """Narrow glowing slits sunk in a column up the opposite face, each with a bronze sill and lintel."""
    cutters, acc = [], Acc()
    z = z0
    while z + height <= z1:
        zc = z + height / 2
        p, n, t = ob.face(zc, face)
        w = 0.07 * ob.w0 + 0.12
        c = Acc()
        c.frame_box("basalt", p, t, n, UP, w, 1.2, height / 2)
        cutters += c.build("cutter")
        acc.frame_box("glow", p - n * 0.55, t, n, UP, w + 0.15, 0.4, height / 2 + 0.15)
        for s in (1, -1):
            acc.frame_box("bronze", p + n * 0.2 + UP * s * (height / 2 + 0.22), t, n, UP, w + 0.4, 0.4, 0.22)
        z += height + gap
    cw.cut(body, *cutters)
    parts += acc.build("slits")


def fallen_head(ob, parts):
    """The lost head of the broken obelisk, lying on the seabed beside the plinth."""
    hw = ob.hw(ob.neck) * 1.1
    zs = [-2.2 * hw, -hw, hw, 1.6 * hw]
    secs = [[Vector((v.x, v.y, v.z)) for v in ob.section(0, hw=hw * (0.9 if i in (0, 3) else 1.0))] for i in range(4)]
    for s, z in zip(secs, zs):
        for v in s:
            v.z = z
    block = loft_rows(secs, "basalt", "fallen")
    cw.place(block, rot=(84, 8, 0))
    cw.place(block, at=(ob.w0 * 3.4, -ob.w0 * 1.6, SEABED + hw * 0.7), rot=(0, 0, 32))
    band = loft_rows([ob.section(z, hw=hw, grow=g) for z, g in ((-0.4, 0.2), (-0.2, 0.42), (0.2, 0.42), (0.4, 0.2))], "alabaster", "fallenband")
    cw.place(band, rot=(84, 8, 0))
    cw.place(band, at=(ob.w0 * 3.4, -ob.w0 * 1.6, SEABED + hw * 0.7), rot=(0, 0, 32))
    parts += [block, band]


def worn_plinth(ob, parts):
    """The plinth's top course where it breaks the water: a block worn round at its arrises, its top eroded, a mat of
    weed at the tide line and two loose blocks left on the ledge. It keeps within the obelisk's solid."""
    n, rot = 16, ob.twist(0.0)

    def ring(z, k, erode, lift=0.0):
        pts = []
        for i in range(n):
            a = TAU * (i + 0.5) / n
            c, s = math.cos(a), math.sin(a)
            r = k * (1 + ob.rng.uniform(-erode, erode)) / (abs(c) ** 4 + abs(s) ** 4) ** 0.25
            x, y = r * c * 1.0 * ob.w0, r * s * 1.3 * ob.w0
            pts.append(Vector((x * math.cos(rot) - y * math.sin(rot), x * math.sin(rot) + y * math.cos(rot), z + ob.rng.uniform(-lift, lift))))
        return pts

    rows = [ring(PLINTH_TOP + 0.3, 1.04, 0.0), ring(-0.6, 1.0, 0.02), ring(0.25, 0.98, 0.05), ring(0.6, 0.9, 0.07, lift=0.18)]
    parts.append(loft_rows(rows, "basalt", "wornplinth"))
    fringe = [v * 1.01 + Vector((0, 0, 0.12 - v.z * 1.01 + ob.rng.uniform(-0.12, 0.12))) for v in rows[2]]
    size = [ob.rng.uniform(0.5, 1.3) for _ in fringe]
    parts.append(cw.sweep(cw.circle(0.22, 4, squash=1.8), fringe, "verdigris", scale=lambda f: size[round(f * (n - 1))], closed_path=True, name="weed"))
    for side in (-1, 1):
        p, nrm, t = ob.face(0.0, 1 + side)
        s = ob.rng.uniform(0.55, 0.75) * ob.w0
        block = cw.box((s, s * 0.7, s * 0.5), "alabaster_dark", bevel_width=0.12 * s, segments=1)
        cw.place(block, rot=(ob.rng.uniform(-12, 12), ob.rng.uniform(-12, 12), math.degrees(math.atan2(nrm.y, nrm.x)) + ob.rng.uniform(-30, 30)))
        spot = p + nrm * (0.25 * ob.w0) + t * ob.rng.uniform(-0.4, 0.4) * ob.w0
        parts.append(cw.place(block, at=(spot.x, spot.y, 0.55 + s * 0.22)))


GLYPHS = (  # bars of an inscription glyph in a unit cell: (u0, v0, u1, v1)
    ((0.5, 0.0, 0.5, 1.0),),
    ((0.0, 1.0, 1.0, 1.0), (0.5, 0.0, 0.5, 1.0)),
    ((0.15, 0.0, 0.15, 1.0), (0.15, 0.0, 1.0, 0.0)),
    ((0.2, 0.0, 0.2, 1.0), (0.8, 0.0, 0.8, 1.0)),
    ((0.0, 0.0, 1.0, 0.0), (0.0, 1.0, 1.0, 1.0)),
    ((0.0, 0.5, 1.0, 0.5), (0.5, 0.0, 0.5, 1.0)),
)


def inscription(ob, parts, z0, rows, face=2):
    """Rows of glyphs inlaid in alabaster on a broad face between two bronze rules, an account of tides and suns."""
    acc = Acc()
    pitch, cell, bar = 1.25, 0.95, 0.09
    for r in range(rows):
        z = z0 + r * pitch
        p, n, t = ob.face(z + 0.4, face)
        cols = min(5, int(2 * ob.hw(z) * AY * 0.72 / cell))
        for c in range(cols):
            u0 = (c - cols / 2) * cell + 0.12
            for a, b, e, f in GLYPHS[ob.rng.randrange(len(GLYPHS))]:
                lo = p + t * (u0 + a * 0.7) + UP * (b * 0.8 - 0.4)
                hi = p + t * (u0 + e * 0.7) + UP * (f * 0.8 - 0.4)
                axis = (hi - lo).normalized() if (hi - lo).length > 1e-6 else UP
                acc.frame_box("alabaster", (lo + hi) / 2 - n * 0.06, axis, n, axis.cross(n), (hi - lo).length / 2 + bar, 0.2, bar)
    for z in (z0 - 0.75, z0 + rows * pitch - 0.05):
        p, n, t = ob.face(z, face)
        acc.frame_box("bronze", p, t, n, UP, 2 * ob.hw(z) * AY * 0.4, 0.22, 0.16)
    parts += acc.build("glyphs")


def build(name, height, base, twist, broken, seed, band_heights, slit_range):
    ob = Obelisk(height, base, twist, broken, seed)
    parts = []
    plinth(ob, parts)
    body = shaft(ob, parts)
    slits(ob, body, parts, *slit_range)
    inlays(ob, parts)
    bands(ob, parts, band_heights)
    collar(ob, parts, -0.9, 0.9, "verdigris", proud=0.42)
    gauge(ob, parts, -4.5, min(height * 0.6, ob.neck - 3.0), face=0)
    if broken:
        fallen_head(ob, parts)
    else:
        z_eye = ob.neck - 0.9 * ob.w0
        eye(ob, body, parts, z_eye)
        bands(ob, parts, [z_eye - 0.55 * ob.w0 - 2.6])
        pyramidion(ob, parts)
    inscription(ob, parts, 3.0, min(6, int((min(band_heights) - 4.0) / 1.25)))
    worn_plinth(ob, parts)
    return parts, ob


def colliders(ob, name):
    """The node's stone in its own space: the plinth steps as laid, the worn top course, the shaft in slices square
    to its twist and as wide as its section there, collars and bands, the pyramidion in two courses and the sighting
    ring, whose eye a skiff can thread; a broken shaft ends in its crown of spikes."""
    w = ob.w0
    for i, (z0, z1, half) in enumerate([(SEABED - 1.0, -10.4, 2.1 * w), (-10.4, -7.6, 1.78 * w), (-7.6, PLINTH_TOP + 0.4, 1.5 * w)]):
        cw.collide_box((0, 0, (z0 + z1) / 2), (2 * half, 2 * half, z1 - z0), yaw=4.0 * i, node=name)
    cw.collide_box((0, 0, 0.0), (2.1 * w, 2.7 * w, 1.6), yaw=math.degrees(ob.twist(0.0)), node=name)
    top = ob.neck + (CROWN_SPIKE * 0.5 if ob.broken else 0.0)
    zs = spaced(PLINTH_TOP + 0.4, 6.0, 1.6)[:-1] + spaced(6.0, top, 6.0)
    courses = []  # (z0, z1, width, depth, yaw) from the foot up
    for z0, z1 in zip(zs, zs[1:]):
        samples = [z0 + (z1 - z0) * k / 6 for k in range(7)]
        hw = sum(ob.hw(min(z, ob.neck)) for z in samples) / len(samples)
        grow = max([0.42 for z in samples if -0.9 <= z <= 0.9], default=0.0)
        courses.append((z0, z1, 2 * hw * (AX + BULGE) + 2 * grow, 2 * hw * (AY + 0.6 * BULGE) + 2 * grow, math.degrees(ob.twist((z0 + z1) / 2))))
    z = ob.neck - 0.2
    apex = ob.h - 1.1 * w
    if not ob.broken:
        for z0, z1, k in ((z - 1.6, z + ob.cap_h * 0.42, 0.78), (z + ob.cap_h * 0.42, apex, 0.3)):
            hw = ob.hw(ob.neck) * k
            courses.append((z0, z1, 2 * hw * (AX + BULGE) + 0.6, 2 * hw * (AY + 0.6 * BULGE) + 0.6, math.degrees(ob.twist(z))))
    # Within a floating hull's reach each course holds the turned corners of the course above, so no face there looks
    # down at the water and a hull meets only walls and tops, never an overhang to be pressed under. Higher up the
    # courses stand as laid.
    for i in reversed(range(len(courses) - 1)):
        if courses[i + 1][0] > HULL_REACH:
            continue
        z0, z1, sx, sy, yaw = courses[i]
        ux, uy, turn = courses[i + 1][2], courses[i + 1][3], math.radians(courses[i + 1][4] - yaw)
        c, s = abs(math.cos(turn)), abs(math.sin(turn))
        courses[i] = (z0, z1, max(sx, ux * c + uy * s), max(sy, ux * s + uy * c), yaw)
    for z0, z1, sx, sy, yaw in courses:
        cw.collide_box((0, 0, (z0 + z1) / 2), (sx, sy, z1 - z0), yaw=yaw, node=name)
    if ob.broken:
        return
    rad = 0.85 * w
    a = ob.twist(z)
    cw.collide_ring((0, 0, apex + rad * 0.92), (math.cos(a), math.sin(a), 0), rad, math.hypot(0.09 * w + 0.18, 0.07 * w + 0.12), node=name)


cw.reset(seed=11)
SPECS = [
    ("obelisk_a", 78.0, 5.4, 84.0, False, 3, [14.0], (24.0, 52.0)),
    ("obelisk_b", 56.0, 4.3, -70.0, False, 5, [11.0], (18.0, 36.0)),
    ("obelisk_c", 40.0, 3.6, 52.0, True, 9, [10.0, 24.0], (14.0, 32.0)),
]
nodes = []
for spec in SPECS:
    parts, ob = build(*spec)
    node = cw.join(parts, spec[0])
    colliders(ob, spec[0])
    cw.finish([node], max_edge=8.0, ao_distance=14.0, floor=None)
    node.hide_render = True  # all three share the origin: keep each out of the others' occlusion bake
    nodes.append(node)
    tris = sum(len(p.vertices) - 2 for p in node.data.polygons)
    print(f"NODE {spec[0]} tris={tris} w0={ob.w0} waist_hw={ob.hw(0.5):.2f} neck={ob.neck:.1f} hw_top={ob.hw(ob.neck):.2f}")
for node in nodes:
    node.hide_render = False
cw.export("r1-tide-obelisks")
