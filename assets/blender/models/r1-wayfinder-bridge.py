"""Realm 1, The Glass Meridian: the wayfinder bridge.

A curved viaduct on tall alabaster piers and pointed arches, its deck 62 m above the water. The middle span is
gone: two torn ends face each other across a 70 m gap centred on the origin, bristling with bronze ribs and
reinforcement, a scaffold hanging under each; the west end keeps a crane still holding the keystone of the lost
arch, the east end a lantern still burning. Each end of the bridge stands on a sea gate of the lost harbour: a
battered bastion with a tiny door at the top of a long stair out of the sea. A slim beacon tower with a bronze
armillary crown (`spin_beacon`) stands over the +X sea gate; a gate pavilion closes the -X end.

Plan: the chord runs along X and the deck bows gently toward -Y at the middle (+Y at the ends).
"""

import math
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import cwlib as cw  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Euler, Matrix, Vector  # noqa: E402

TAU = cw.TAU
UP = Vector((0, 0, 1))
PLAN_R = 1100.0  # plan radius of the deck centreline
PIERS = (68.0, 136.0)  # pier stations on each side; the terminal pier stands at END
END = 204.0
TEAR = 35.0  # deck torn back to |x| = TEAR
SPRING, CROWN = 12.0, 46.0  # pointed arch springing and crown heights
HALF_OPEN = 29.0  # half the clear span between pier faces
PIER_HALF = 5.0  # pier half-length along the bridge
ARCH_D = ((CROWN - SPRING) ** 2 - HALF_OPEN**2) / (2 * HALF_OPEN)  # each arc's centre sits this far past the middle
ARCH_R = HALF_OPEN + ARCH_D
RING_DEPTH = 3.2  # archivolt depth
RIB_V = (-4.7, -1.6, 1.6, 4.7)  # soffit ribs under each arch
WALL = 7.0  # spandrel half-thickness
GALLERY = 6.5  # gallery wall half-thickness
STRING_Z = 50.6
GALLERY_TOP = 58.6
DECK_Z = 62.0
SEABED = -14.0


# ---------------------------------------------------------------- plan


def plan_y(x):
    return PLAN_R - math.sqrt(PLAN_R * PLAN_R - x * x)


def heading(x):
    return math.asin(x / PLAN_R)


def station(x):
    return Vector((x, plan_y(x), 0.0)), heading(x)


def put(obj, x):
    """Place an object modelled in a station-local frame (u along the bridge, v across) at station x."""
    origin, ang = station(x)
    return cw.place(obj, at=tuple(origin), rot=(0, 0, math.degrees(ang)))


def span_put(obj, x1, x2):
    """Place an object modelled about a span middle, u along the chord from station x1 to x2."""
    a, b = station(x1)[0], station(x2)[0]
    d = b - a
    return cw.place(obj, at=tuple((a + b) / 2), rot=(0, 0, math.degrees(math.atan2(d.y, d.x))))


def to_world(p, x):
    origin, ang = station(x)
    return origin + Matrix.Rotation(ang, 3, "Z") @ Vector(p)


# ---------------------------------------------------------------- helpers


class Acc:
    """Collects many small solids into one mesh per material."""

    def __init__(self):
        self.parts = {}

    def add(self, mat, verts, faces):
        vs, fs = self.parts.setdefault(mat, ([], []))
        base = len(vs)
        vs.extend(Vector(v) for v in verts)
        fs.extend(tuple(i + base for i in f) for f in faces)

    def box(self, mat, centre, size, yaw=0.0, skip_bottom=False, taper=1.0, frame=None):
        hx, hy, hz = (s / 2 for s in size)
        rot = Matrix.Rotation(yaw, 3, "Z")
        c = Vector(centre)
        verts = []
        for sz in (-1, 1):
            k = taper if sz > 0 else 1.0
            for sy in (-1, 1):
                for sx in (-1, 1):
                    verts.append(c + rot @ Vector((sx * hx * k, sy * hy * k, sz * hz)))
        faces = [(0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5), (4, 5, 7, 6)]
        if not skip_bottom:
            faces.append((0, 2, 3, 1))
        self.add(mat, verts, faces)

    def tube(self, mat, path, radius, sides=6):
        verts = []
        for i, p in enumerate(path):
            t = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
            ref = UP if abs(t.dot(UP)) < 0.9 else Vector((1, 0, 0))
            n = (ref - t * ref.dot(t)).normalized()
            b = t.cross(n)
            verts += [p + (n * math.cos(TAU * k / sides) + b * math.sin(TAU * k / sides)) * radius for k in range(sides)]
        faces = cw.grid_faces(len(path), sides, wrap_cols=True)
        faces += [tuple(reversed(range(sides))), tuple((len(path) - 1) * sides + k for k in range(sides))]
        self.add(mat, verts, faces)

    def turned(self, mat, centre, profile, sides=6, caps=False):
        """A lathed solid from (radius, height) rows, stood at `centre`."""
        c = Vector(centre)
        verts = [c + Vector((r * math.cos(TAU * k / sides), r * math.sin(TAU * k / sides), z)) for r, z in profile for k in range(sides)]
        faces = cw.grid_faces(len(profile), sides, wrap_cols=True)
        if caps:
            faces += [tuple(reversed(range(sides))), tuple((len(profile) - 1) * sides + k for k in range(sides))]
        self.add(mat, verts, faces)

    def build(self, name):
        return [cw.mesh(vs, fs, mat, f"{name}_{mat}") for mat, (vs, fs) in self.parts.items()]


def full_loop(half):
    return half + [(x, -z) for x, z in reversed(half[1:-1])]


def arch_half(offset, side, n=14):
    """Points (u, z) of one half of the pointed arch at radial `offset` beyond the intrados, springer to crown.
    side = +1 for the right half (its arc is centred left of the middle), -1 for the left half."""
    r = ARCH_R + offset
    crown = math.acos(min(1.0, ARCH_D / r))
    return [(side * (r * math.cos(crown * i / n) - ARCH_D), SPRING + r * math.sin(crown * i / n)) for i in range(n + 1)]


# ---------------------------------------------------------------- walls


def subdivide(poly, counts):
    """Split edge i of a closed plan polygon into counts[i] equal pieces."""
    out = []
    for i, (p, n) in enumerate(zip(poly, counts)):
        q = poly[(i + 1) % len(poly)]
        out += [(p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n) for k in range(n)]
    return out


def offset_poly(poly, d):
    """Offset a convex counter-clockwise plan polygon outward by d, mitring every corner."""
    out = []
    for i, p in enumerate(poly):
        a, b = poly[i - 1], poly[(i + 1) % len(poly)]
        n1 = Vector((p[1] - a[1], a[0] - p[0])).normalized()
        n2 = Vector((b[1] - p[1], p[0] - b[0])).normalized()
        m = (n1 + n2) * (d / (1.0 + n1.dot(n2)))
        out.append((p[0] + m.x, p[1] + m.y))
    return out


def plan_loft(levels, mat, name):
    """Skin plan polygons of equal length given as [(poly, z)], capped."""
    return cw.loft([[(u, v, z) for u, v in poly] for poly, z in levels], mat, name=name)


def course(poly, z, h, proud, mat, name="course"):
    """A thin band standing `proud` of a plan polygon from z to z + h: a stone course line round a shaft."""
    outer = offset_poly(poly, proud)
    n = len(poly)
    rings = [[(u, v, z) for u, v in outer], [(u, v, z + h) for u, v in outer], [(u, v, z + h) for u, v in poly], [(u, v, z) for u, v in poly]]
    obj = cw.mesh([p for r in rings for p in r], cw.grid_faces(4, n, wrap_rows=True, wrap_cols=True), mat, name)
    return obj


class Face:
    """A wall face in a station frame: its origin (u, v) and the plan angle `turn` of its outward normal. Pieces for it
    are modelled with x out of the wall, y along it and z up."""

    def __init__(self, u, v, turn=0.0):
        self.o, self.turn = Vector((u, v, 0.0)), turn
        self.n = Vector((math.cos(turn), math.sin(turn), 0.0))
        self.t = Vector((-math.sin(turn), math.cos(turn), 0.0))

    def at(self, d, a, z):
        return self.o + self.n * d + self.t * a + Vector((0, 0, z))

    def put(self, obj, a=0.0, d=0.0):
        cw.place(obj, at=(d, a, 0.0))
        return cw.place(obj, at=tuple(self.o), rot=(0, 0, math.degrees(self.turn)))


def surround(outer, inner, depth, mat, name="surround"):
    """A moulded surround standing `depth` proud of its wall: the band between two closed (y, z) outlines of equal
    length, with its outer side and its reveal. All quads, so the baked shading has no long fans to smear along."""
    rings = [[(depth, a, z) for a, z in outer], [(depth, a, z) for a, z in inner], [(0.0, a, z) for a, z in inner], [(0.0, a, z) for a, z in outer]]
    return cw.mesh([p for r in rings for p in r], cw.grid_faces(4, len(outer), wrap_rows=True, wrap_cols=True), mat, name)


def grid_slab(u0, u1, cols, rows, mat, name):
    """A closed slab from u0 to u1 whose front face is gridded on (v, z) columns and rows."""
    nc, nr = len(cols), len(rows)
    verts = [(u, a, z) for u in (u1, u0) for z in rows for a in cols]

    def idx(s, r, c):
        return s * nr * nc + r * nc + c

    faces = [(idx(0, r, c), idx(0, r, c + 1), idx(0, r + 1, c + 1), idx(0, r + 1, c)) for r in range(nr - 1) for c in range(nc - 1)]
    rim = [(0, c) for c in range(nc - 1)] + [(r, nc - 1) for r in range(nr - 1)] + [(nr - 1, c) for c in range(nc - 1, 0, -1)] + [(r, 0) for r in range(nr - 1, 0, -1)]
    for i, (r, c) in enumerate(rim):
        r2, c2 = rim[(i + 1) % len(rim)]
        faces.append((idx(0, r, c), idx(0, r2, c2), idx(1, r2, c2), idx(1, r, c)))
    faces.append(tuple(idx(1, r, c) for r, c in reversed(rim)))
    return cw.mesh(verts, faces, mat, name)


def panel(outline, d0, d1, mat, name="panel"):
    """A flat slab of a (y, z) outline between depths d0 and d1 off its wall."""
    obj = cw.prism(outline, d1 - d0, mat, name=name)
    cw.place(obj, rot=(0, 0, 90))
    return cw.place(obj, at=((d0 + d1) / 2, 0, 0))


def corbel(acc, face, a, top, proud, width, height, mat="alabaster_dark"):
    """A tapering corbel under a ledge: its top face `proud` of the wall, its foot a third of that."""
    pts = []
    for z, d, w in ((top - height, proud * 0.3, width * 0.4), (top, proud, width / 2)):
        for sy in (-1, 1):
            for sx in (0, 1):
                pts.append(face.at(sx * d - 0.2, a + sy * w, z))
    acc.add(mat, pts, [(0, 1, 5, 4), (2, 6, 7, 3), (1, 3, 7, 5), (4, 5, 7, 6), (0, 2, 3, 1)])


def link_chain(acc, path, size, mat="bronze"):
    """Interlocking oval links of length `size` laid along a polyline, each turned a quarter from the last."""
    pts = [Vector(p) for p in path]
    lengths = [(b - a).length for a, b in zip(pts, pts[1:])]
    total, step = sum(lengths), size * 0.78
    s, k = 0.0, 0
    while s + size <= total + 1e-6:
        centre, ahead = _along(pts, lengths, s + size / 2), _along(pts, lengths, s + size)
        t = (ahead - _along(pts, lengths, s)).normalized()
        ref = Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((1, 0, 0))
        n = (ref - t * ref.dot(t)).normalized()
        n = n if k % 2 == 0 else t.cross(n)
        b = t.cross(n)
        bar, sides, ring = size * 0.11, 4, []
        for i in range(10):
            ang = TAU * i / 10
            c = centre + t * (math.cos(ang) * size * 0.39) + n * (math.sin(ang) * size * 0.22)
            radial = (t * math.cos(ang) * 0.56 + n * math.sin(ang)).normalized()
            ring += [c + (radial * math.cos(TAU * j / sides) + b * math.sin(TAU * j / sides)) * bar for j in range(sides)]
        acc.add(mat, ring, cw.grid_faces(10, sides, wrap_rows=True, wrap_cols=True))
        s += step
        k += 1


def _along(pts, lengths, s):
    for a, b, l in zip(pts, pts[1:], lengths):
        if s <= l or b is pts[-1]:
            return a.lerp(b, min(1.0, s / l))
        s -= l
    return pts[-1]


def mooring_ring(acc, face, a, z, radius=0.55):
    """A bronze ring hanging from a boss on a wall face."""
    acc.add("bronze", *_frame(face, 0.0, 0.35, a, 0.32, z + radius - 0.1, z + radius + 0.45))
    pts, sides = [], 3
    for i in range(10):
        ang = TAU * i / 10
        c = face.at(0.42, a + math.cos(ang) * radius, z + math.sin(ang) * radius)
        radial = face.t * math.cos(ang) + Vector((0, 0, math.sin(ang)))
        pts += [c + (radial * math.cos(TAU * j / sides) + face.n * math.sin(TAU * j / sides)) * 0.12 for j in range(sides)]
    acc.add("bronze", pts, cw.grid_faces(10, sides, wrap_rows=True, wrap_cols=True))


def _frame(face, d0, d1, a, half, z0, z1):
    """Verts and faces of a box on a wall face: depths d0..d1, centred on a, from z0 to z1 (back face left off)."""
    pts = [face.at(d, a + sy * half, z) for z in (z0, z1) for sy in (-1, 1) for d in (d0, d1)]
    return pts, [(0, 1, 5, 4), (2, 6, 7, 3), (1, 3, 7, 5), (4, 5, 7, 6), (0, 2, 3, 1)]


def face_box(acc, mat, face, d0, d1, a, half, z0, z1):
    acc.add(mat, *_frame(face, d0, d1, a, half, z0, z1))


def stair(face, a0, z0, steps, d0, d1, direction=-1, mat="alabaster_dark", rise=0.24, tread=0.42, foot=-1.6):
    """A narrow flight on a wall face, one stepped solid: from (a0, z0) it runs along the wall in `direction`, one
    step down per tread, to its foot."""
    outline = [(a0, z0)]
    for k in range(steps):
        z = z0 - (k + 1) * rise
        outline += [(a0 + direction * k * tread, z), (a0 + direction * (k + 1) * tread, z)]
    outline += [(a0 + direction * steps * tread, foot), (a0, foot)]
    return face.put(panel(outline, d0, d1, mat, "stair"))


# ---------------------------------------------------------------- piers

TIDE = 2.2  # the stained band of the old tides reaches this high
PIER_SPLIT = (6, 3, 3, 6, 3, 3)


def cutwater_plan(hu, hv, nose):
    """A pier plan: rectangle with pointed cutwaters on +-v."""
    return [(hu, -hv), (hu, hv), (0.0, hv + nose), (-hu, hv), (-hu, -hv), (0.0, -hv - nose)]


def plan_prism(poly, z0, z1, mat, name, shrink=1.0, rows=()):
    """Extrude a plan polygon [(u, v)] from z0 to z1; `shrink` scales the top face. `rows` adds rings of vertices at
    those heights so the baked shading has clean rows to live on."""
    levels = [z0] + sorted(z for z in rows if z0 < z < z1) + [z1]
    return plan_loft([([(u * (1.0 + (shrink - 1.0) * (z - z0) / (z1 - z0)), v * (1.0 + (shrink - 1.0) * (z - z0) / (z1 - z0))) for u, v in poly], z)
                      for z in levels], mat, name)


def pointed_outline(half, base, spring, rise):
    """Outline (u, z) of a pointed opening or panel: jambs from `base` to `spring` under a two-centred head."""
    r = half * rise
    reach = math.acos((r - half) / r)
    arc = [(half - r + r * math.cos(reach * i / 6), spring + r * math.sin(reach * i / 6)) for i in range(7)]
    return [(half, base)] + arc + [(-u, z) for u, z in reversed(arc[:-1])] + [(-half, base)]


def water_door(parts, acc, face, a, z, landing=2.6):
    """A small pointed door in a moulded surround with a landing before it: human-sized against the pier."""
    parts.append(face.put(surround(pointed_outline(1.45, z, z + 2.3, 1.25), pointed_outline(0.95, z + 0.12, z + 2.1, 1.25), 0.55, "alabaster_dark", "doorframe"), a))
    parts.append(face.put(panel(pointed_outline(0.98, z + 0.1, z + 2.1, 1.25), 0.0, 0.12, "bronze", "door"), a))
    face_box(acc, "alabaster_dark", face, -0.2, landing, a, 1.7, z - 0.45, z)


def pier(parts, x):
    """Stepped footing; a pointed starling breaking the tide under a sloped cap; a coursed shaft with quoins to the
    springing; buttresses climbing both faces to refuges carried on corbels at deck level; on each arch face a small
    water door with a narrow quay stair down the starling, and bronze mooring rings."""
    hu = PIER_HALF
    local, here = [], Acc()
    starling = subdivide(cutwater_plan(hu + 1.6, 9.0, 8.0), PIER_SPLIT)
    shaft = subdivide(cutwater_plan(hu, 9.0, 4.0), PIER_SPLIT)
    local.append(plan_prism(cutwater_plan(hu + 3.5, 12.5, 8.0), SEABED - 1.0, -7.0, "basalt", "footing"))
    local.append(plan_prism(cutwater_plan(hu + 2.6, 10.5, 8.6), -7.0, -1.4, "alabaster_dark", "footing2", shrink=0.98))
    local.append(plan_loft([(starling, z) for z in (-1.6, TIDE, TIDE + 0.4, 3.0)], "alabaster", "starling"))
    local.append(plan_loft([(starling, 3.0), (offset_poly(starling, 0.25), 3.0), (offset_poly(shaft, 0.15), 4.4), (shaft, 4.45)], "alabaster_dark", "starlingcap"))
    local.append(plan_loft([(shaft, z) for z in (4.3, 6.4, 8.8, SPRING - 0.9, SPRING + 0.2)], "alabaster", "pier"))
    for z in (5.8, 7.0, 8.2, 9.4, 10.6):
        local.append(course(cutwater_plan(hu, 9.0, 4.0), z, 0.12, 0.05, "alabaster_dark"))
    # quoins: long and short blocks alternating up the corners of both arch faces
    for su in (-1, 1):
        face = Face(su * hu, 0.0, 0.0 if su > 0 else math.pi)
        for sv in (-1, 1):
            for k, z in enumerate((4.5, 5.85, 7.05, 8.25, 9.45, 10.65)):
                long_ = (k % 2 == 0) == (sv > 0)
                half = 0.85 if long_ else 0.5
                face_box(here, "alabaster", face, -0.1, 0.14, sv * su * (9.0 - half), half, z, z + 1.08)
    local.append(plan_prism(cutwater_plan(hu + 0.6, 9.6, 4.2), SPRING - 0.6, SPRING + 0.6, "alabaster_dark", "impost"))
    # a water door on each arch face, its quay stair running down the starling's flank into the sea
    for su in (-1, 1):
        face = Face(su * hu, 0.0, 0.0 if su > 0 else math.pi)
        a = 3.4
        water_door(local, here, face, a, 4.45)
        local.append(stair(face, a - 1.7, 4.45, 22, 1.6, 2.6))
        sface = Face(su * (hu + 1.6), 0.0, face.turn)
        mooring_ring(here, sface, 6.9, 1.5)
        mooring_ring(here, sface, -8.1, 1.3, radius=0.45)
    for s in (-1, 1):
        # buttress: a tapering fin on the cutwater rising to the deck
        def depth(z):
            return 5.4 + (4.0 - 5.4) * (z - SPRING + 1.0) / (31.0 - SPRING) if z <= 30.0 else 4.0 + (2.2 - 4.0) * (z - 30.0) / (GALLERY_TOP - 30.2)

        def sec(z, d):
            return [(-3.2, s * 6.0, z), (3.2, s * 6.0, z), (3.2, s * (WALL + d), z), (-3.2, s * (WALL + d), z)]

        local.append(cw.loft([sec(z, depth(z)) for z in (SPRING - 1.0, 16.0, 22.0, 29.2, 30.8, 36.0, 43.0, 49.8, 51.4, GALLERY_TOP - 0.2)],
                             "alabaster", name="buttress"))
        for zz, d in ((30.0, 4.3), (STRING_Z, 2.9)):
            local.append(cw.box((7.2, 1.2, 1.0), "alabaster_dark", at=(0, s * (WALL + d - 0.3), zz), bevel_width=0.2, segments=1))
        for zz in (19.0, 24.5, 36.0, 41.5):
            d = depth(zz)
            here.box("glow", (0, s * (WALL + d + 0.05), zz), (0.7, 0.6, 3.6))
            here.box("bronze", (0, s * (WALL + d + 0.15), zz + 2.2), (1.6, 0.8, 0.5))
        # refuge: a rounded balcony at deck level, carried on stepped corbels
        ref = cw.lathe([(0, 58.0), (3.4, 58.0), (4.2, 59.6), (4.4, 61.4), (4.0, 61.6), (4.0, 62.5), (0, 62.5)], "alabaster",
                       segments=16, arc=(0.0, math.pi), closed=True, name="refuge")
        cw.place(ref, at=(0, s * 8.0, 0), rot=(0, 0, 0 if s > 0 else 180))
        local.append(ref)
        bface = Face(0.0, s * (WALL + 2.2), math.pi / 2 * s)
        for a in (-2.3, 0.0, 2.3):
            corbel(here, bface, a, 58.05, 3.2, 1.0, 2.2)
            corbel(here, bface, a, 55.9, 1.6, 0.7, 1.4)
        for k in range(9):
            a = math.pi * k / 8
            here.box("alabaster", (3.6 * math.cos(a), s * (8.0 + 3.6 * math.sin(a)), 63.0), (0.4, 0.4, 1.0), skip_bottom=True)
        here.tube("alabaster_dark", [Vector((3.6 * math.cos(math.pi * k / 10), s * (8.0 + 3.6 * math.sin(math.pi * k / 10)), 63.6)) for k in range(11)], 0.25, sides=4)
    local += here.build("pierdetail")
    for p in local:
        put(p, x)
    parts += local


# ---------------------------------------------------------------- the sea gates

T_IN = -9.0  # inner face of the terminal bastion, toward the arches
FRONT = 13.8  # face of the gate's frontispiece
FRONT_HALF = 7.2
FRONT_TOP = 47.0
DOOR_Z = 4.8  # threshold of the sea door
BUTTRESS_V = FRONT_HALF + 1.7
COURSE_H = (DECK_Z - 44.0) / 11
BASTION_SPLIT = (8, 4, 4, 6, 4, 4)


def batter(z):
    return max(0.0, min(1.0, 1.0 - z / DECK_Z)) ** 1.2


def bastion_corners(z):
    b = batter(z)
    uo, hv, nose = 9.6 + 3.6 * b, 9.6 + 2.6 * b, 4.0 + 1.6 * b
    um = (uo + T_IN) / 2
    return [(uo, -hv), (uo, hv), (um, hv + nose), (T_IN, hv), (T_IN, -hv), (um, -hv - nose)]


def chopped(poly, corner, cut_a, cut_b, notch=(0.5, 0.5)):
    """Bite a corner out of a plan polygon: from cut_a back along the edge before it, in to a notch, out to cut_b
    along the edge after it."""
    p, a, b = Vector(poly[corner]), Vector(poly[corner - 1]), Vector(poly[(corner + 1) % len(poly)])
    da, db = (a - p).normalized(), (b - p).normalized()
    bite = [p + da * cut_a, p + da * (cut_a * notch[0]) + db * (cut_b * notch[1]), p + db * cut_b]
    return poly[:corner] + [tuple(q) for q in bite] + poly[corner + 1:]


def buttress_depth(z):
    """How far a gate buttress stands in front of the frontispiece: deep at the sea, stepping back at each set-off."""
    prof = ((-1.0, 5.8), (13.4, 5.1), (15.2, 3.5), (27.4, 3.0), (29.2, 1.8), (39.0, 1.4), (43.0, 0.2), (45.0, -0.6))
    for (za, da), (zb, db) in zip(prof, prof[1:]):
        if z <= zb:
            return da + (db - da) * (z - za) / (zb - za)
    return prof[-1][1]


def figure_outline(facing):
    """Side view (y, z) of a hooded figure walking in procession, 3.4 m tall, facing +y (or -y)."""
    pts = [(-0.55, 0.0), (0.62, 0.0), (0.5, 1.1), (0.58, 2.2), (0.86, 2.55), (0.86, 2.75), (0.42, 2.8), (0.4, 3.1), (0.24, 3.34),
           (-0.08, 3.42), (-0.4, 3.12), (-0.48, 2.5), (-0.62, 1.3)]
    return [(facing * y, z) for y, z in pts] if facing > 0 else [(-y, z) for y, z in reversed(pts)]


def statue(height):
    """A hooded warden for a niche, its hands folded, turned to face +x."""
    k = height / 5.6
    obj = cw.lathe([(0.0, 0.0), (0.95 * k, 0.0), (0.9 * k, 1.4 * k), (0.72 * k, 3.1 * k), (0.86 * k, 3.7 * k), (0.84 * k, 4.2 * k),
                    (0.5 * k, 4.45 * k), (0.56 * k, 4.9 * k), (0.4 * k, 5.4 * k), (0.0, 5.6 * k)], "alabaster", segments=10, name="statue")
    return cw.place(obj, scale=(0.62, 1.0, 1.0))


def densify(poly, step):
    """Edge piece counts that keep every edge of a closed plan polygon shorter than `step`."""
    return [max(1, math.ceil(math.dist(p, poly[(i + 1) % len(poly)]) / step)) for i, p in enumerate(poly)]


def sea_gate(rng, broken):
    """The terminal pier as the sea gate of a lost harbour, modelled for the +X end in its station frame (u outward).

    A battered bastion with pointed cutwaters rises to a terrace at deck level, its top courses broken away at the
    `broken` corner (+1 or -1 on v). A vertical frontispiece between two deeply set-off buttresses carries, from the
    sea up: a long narrow stair climbing out of the water to a tiny door in a deep three-order portal, a carved basalt
    procession, three niches with hooded wardens, a balcony on corbels with its own small door, a blind arcade and a
    corbelled cap. A tide gauge is cut into the buttress on the broken side."""
    parts, acc = [], Acc()
    front = Face(FRONT, 0.0)
    rows = (-1.4, TIDE, TIDE + 0.4, 3.0, 7.0, 12.0, 17.0, 22.0, 27.0, 32.0, 37.0, 41.0, 44.0)
    parts.append(plan_loft([(subdivide(bastion_corners(z), BASTION_SPLIT), z) for z in rows], "alabaster", "bastion"))
    # stepped, worn footing just under the tide
    parts.append(plan_prism(offset_poly(bastion_corners(-8.0), 2.4), SEABED - 1.0, -4.0, "basalt", "gatefooting"))
    worn = subdivide(offset_poly(bastion_corners(-1.0), 1.3), BASTION_SPLIT)
    lip = [(u + rng.uniform(-0.25, 0.25), v + rng.uniform(-0.25, 0.25)) for u, v in worn]
    parts.append(plan_loft([(worn, -4.0), (lip, -0.9), (offset_poly(lip, -0.3), -0.5)], "alabaster_dark", "gateplinth"))
    # the upper courses, each a chamfered slab; at the broken corner each is bitten back further than the one below
    corner = 1 if broken > 0 else 0
    cut_a = cut_b = 0.0
    for k in range(11):
        z0 = 44.0 + k * COURSE_H
        z1 = z0 + COURSE_H
        bite = max(0.0, k - 1.5)
        if bite:
            cut_a = 1.2 + 0.78 * bite + rng.uniform(-0.6, 0.6)
            cut_b = 1.0 + 0.62 * bite + rng.uniform(-0.6, 0.6)
            notch = (rng.uniform(0.3, 0.75), rng.uniform(0.3, 0.75))
        lo, hi = (chopped(bastion_corners(z), corner, cut_a, cut_b, notch) if bite else bastion_corners(z) for z in (z0, z1))
        GATE_COURSES[broken].append((z0, z1, (cut_a, cut_b, notch) if bite else None))
        n = densify(lo, 5.5)
        lo, hi = subdivide(lo, n), subdivide(hi, n)
        parts.append(plan_loft([(offset_poly(lo, -0.14), z0), (lo, z0 + 0.14), (hi, z1 - 0.14), (offset_poly(hi, -0.14), z1)], "alabaster", "upcourse"))
        if bite:
            # loosened blocks along the break, so its edge is ragged rather than cut
            ring = chopped(bastion_corners((z0 + z1) / 2), corner, cut_a, cut_b, notch)
            for p0, p1 in ((ring[corner], ring[corner + 1]), (ring[corner + 1], ring[corner + 2])):
                p0, p1 = Vector(p0), Vector(p1)
                t = (p1 - p0).normalized()
                at = p0.lerp(p1, rng.uniform(0.25, 0.75)) + Vector((t.y, -t.x)) * rng.uniform(0.0, 0.5)
                size = (rng.uniform(1.4, 2.3), rng.uniform(1.0, 1.4), COURSE_H * 0.9)
                blk = cw.box(size, "alabaster")
                yaw = math.degrees(math.atan2(t.y, t.x)) + rng.uniform(-12, 12)
                parts.append(cw.place(blk, at=(at.x, at.y, (z0 + z1) / 2), rot=(rng.uniform(-3, 3), rng.uniform(-3, 3), yaw)))
    # terrace: corbel table, cornice and parapet round the outer faces, missing where the corner fell
    top = bastion_corners(DECK_Z)
    for i, j in ((0, 1), (1, 2), (2, 3), (4, 5), (5, 0)):
        p, q = Vector(top[i]), Vector(top[j])
        t = (q - p).normalized()

        def trim(end, other):
            if end == corner:
                return (cut_a if other == corner - 1 or (corner == 0 and other == 5) else cut_b) + 0.4
            return 0.4 if end in (3, 4) else -0.6

        tp, tq = trim(i, j), trim(j, i)
        length = (q - p).length - tp - tq
        if length < 1.0:
            continue
        mid = p + t * (tp + length / 2)
        face = Face(mid.x, mid.y, math.atan2(-t.x, t.y))
        GATE_PARAPETS[broken].append((face.at(0.85, 0.0, 0.0), math.atan2(t.y, t.x), length))
        face_box(acc, "alabaster_dark", face, -0.4, 1.3, 0.0, length / 2, DECK_Z - 1.5, DECK_Z)
        face_box(acc, "alabaster", face, 0.4, 1.2, 0.0, length / 2, DECK_Z, DECK_Z + 1.25)
        face_box(acc, "alabaster_dark", face, 0.3, 1.3, 0.0, length / 2 + 0.05, DECK_Z + 1.25, DECK_Z + 1.55)
        for k in range(int(length / 2.2)):
            corbel(acc, face, -length / 2 + 1.1 + 2.2 * k, DECK_Z - 1.5, 1.3, 0.8, 1.9)
    # frontispiece, gridded so its baked shading has clean rows and columns
    cols = [FRONT_HALF * (2 * k / 8 - 1) for k in range(9)]
    fz = [-1.4, 0.0, TIDE, TIDE + 0.4, 3.0, 4.6, 8.0, 11.0, 14.6, 17.6, 21.2, 24.4, 28.0, 31.2, 34.0, 37.4, 40.8, 44.0, FRONT_TOP]
    parts.append(grid_slab(9.0, FRONT, cols, fz, "alabaster", "frontis"))
    # its corbelled cap, weathered back into the bastion
    for k in range(9):
        corbel(acc, front, -FRONT_HALF + 0.8 + k * (2 * FRONT_HALF - 1.6) / 8, FRONT_TOP - 0.1, 1.0, 0.7, 1.4)
    cap_top = bastion_corners(FRONT_TOP + 2.4)[0][0]
    parts.append(cw.prism([(FRONT + 0.8, FRONT_TOP - 0.2), (FRONT + 0.8, FRONT_TOP + 0.5), (cap_top, FRONT_TOP + 2.4), (9.0, FRONT_TOP + 2.4),
                           (9.0, FRONT_TOP - 0.2)], 2 * FRONT_HALF + 1.0, "alabaster_dark", name="frontcap"))
    # buttresses with strong set-offs, each set-off under a drip course; the gauge on the broken side
    for s in (-1, 1):
        secs = []
        for z in (-1.4, 0.0, TIDE, TIDE + 0.4, 3.0, 7.0, 13.4, 15.2, 21.0, 27.4, 29.2, 34.0, 39.0, 43.0, 45.0):
            back_u = bastion_corners(z)[0][0] - 1.0
            d, w = buttress_depth(z), 1.75 - 0.4 * max(0.0, z) / 45.0
            vc = s * BUTTRESS_V
            secs.append([(back_u, vc - w, z), (FRONT + d, vc - w, z), (FRONT + d, vc + w, z), (back_u, vc + w, z)])
        parts.append(cw.loft(secs, "alabaster", name="gatebuttress"))
        for z in (13.4, 27.4, 39.0):
            face_box(acc, "alabaster_dark", Face(FRONT + buttress_depth(z), s * BUTTRESS_V), -0.3, 0.35, 0.0, 1.95 - 0.4 * z / 45.0, z - 0.7, z)
        if s == broken:
            gauge(acc, s * BUTTRESS_V)
    # the water stair: out of the sea, up a narrow flight between cheek walls, to a landing before the door
    land = FRONT + 3.6
    face_box(acc, "alabaster_dark", front, -0.5, 3.6, 0.0, 2.6, SEABED, DOOR_Z)
    steps = 46
    parts.append(stair(Face(land, 0.0, -math.pi / 2), 0.0, DOOR_Z, steps, -1.2, 1.2, direction=1, foot=SEABED))
    end, low = land + steps * 0.42, DOOR_Z - steps * 0.24
    for s in (-1, 1):
        cheek = cw.prism([(land - 0.2, DOOR_Z + 1.0), (end, low + 1.0), (end, SEABED), (land - 0.2, SEABED)], 0.7, "alabaster", name="cheek")
        parts.append(cw.place(cheek, at=(0, s * 1.55, 0)))
        coping = cw.prism([(land - 0.3, DOOR_Z + 1.0), (end, low + 1.0), (end, low + 1.3), (land - 0.3, DOOR_Z + 1.3)], 0.9, "alabaster_dark", name="coping")
        parts.append(cw.place(coping, at=(0, s * 1.55, 0)))
        acc.box("alabaster_dark", (land - 0.1, s * 1.55, DOOR_Z + 1.6), (1.1, 1.1, 1.3))
        acc.box("bronze", (land - 0.1, s * 1.55, DOOR_Z + 2.4), (0.7, 0.7, 0.3), taper=0.4)
    # the door: tiny in a deep three-order portal
    orders = ((3.1, DOOR_Z, 4.8, 1.5), (2.45, DOOR_Z + 0.12, 4.0, 1.0), (1.8, DOOR_Z + 0.2, 3.2, 0.55), (1.08, DOOR_Z + 0.26, 2.5, 0.0))
    for k, ((h0, b0, s0, d0), (h1, b1, s1, _)) in enumerate(zip(orders, orders[1:])):
        parts.append(front.put(surround(pointed_outline(h0, b0, DOOR_Z + s0, 1.25), pointed_outline(h1, b1, DOOR_Z + s1, 1.25), d0,
                                        "alabaster_dark" if k % 2 else "alabaster", "portal")))
    for side in (-1, 1):
        leaf = [(0.0, DOOR_Z + 0.26), (side * 1.06, DOOR_Z + 0.26), (side * 1.06, DOOR_Z + 2.5), (side * 0.72, DOOR_Z + 3.45), (0.0, DOOR_Z + 3.82)]
        parts.append(front.put(panel(leaf, -0.05, 0.16, "bronze", "door")))
    # the carved procession: hooded figures walking toward the door from both sides, between plain fillets
    z0, z1 = 15.2, 20.0
    face_box(acc, "alabaster_dark", front, -0.2, 0.75, 0.0, FRONT_HALF, z0 - 0.6, z0)
    face_box(acc, "alabaster_dark", front, -0.2, 0.75, 0.0, FRONT_HALF, z1, z1 + 0.6)
    face_box(acc, "basalt", front, -0.2, 0.35, 0.0, FRONT_HALF, z0, z1)
    for side in (-1, 1):
        for k in range(4):
            a = side * (1.6 + k * 1.5)
            parts.append(front.put(cw.place(panel(figure_outline(-side), 0.3, 0.6, "alabaster_dark", "figure"), at=(0, 0, z0 + 0.6)), a))
            face_box(acc, "basalt", front, 0.3, 0.55, a + side * 0.78, 0.1, z0 + 0.2, z1 - 0.2)
    face_box(acc, "bronze", front, 0.3, 0.7, 0.0, 0.35, z0 + 0.2, z1 - 0.2)
    for k in range(5):
        face_box(acc, "bronze", front, 0.3, 0.85, 0.0, 0.62 - 0.08 * k, z0 + 0.5 + 0.85 * k, z0 + 0.8 + 0.85 * k)
    # three deep niches with hooded wardens
    for a in (-4.75, 0.0, 4.75):
        parts.append(front.put(surround(pointed_outline(1.95, 21.4, 26.4, 1.3), pointed_outline(1.4, 21.75, 26.2, 1.3), 1.7, "alabaster", "niche"), a))
        parts.append(front.put(panel(pointed_outline(1.42, 21.6, 26.2, 1.3), 0.0, 0.08, "alabaster_dark", "nicheback"), a))
        face_box(acc, "alabaster_dark", front, -0.1, 2.0, a, 2.15, 20.8, 21.4)
        parts.append(front.put(cw.place(statue(5.4), at=(0.85, 0, 21.75)), a))
    # the balcony and its small door
    for a in (-2.4, 2.4):
        corbel(acc, front, a, 31.4, 2.9, 0.9, 1.4)
        corbel(acc, front, a, 30.0, 1.7, 0.7, 1.2)
    face_box(acc, "alabaster_dark", front, -0.3, 3.0, 0.0, 3.6, 31.4, 32.0)
    for a, half, d0, d1 in ((0.0, 3.6, 2.55, 3.0), (-3.35, 0.25, 0.0, 2.55), (3.35, 0.25, 0.0, 2.55)):
        face_box(acc, "alabaster", front, d0, d1, a, half, 32.0, 33.1)
        face_box(acc, "alabaster_dark", front, d0 - 0.06, d1 + 0.06, a, half + 0.06, 33.1, 33.35)
    parts.append(front.put(surround(pointed_outline(1.05, 32.0, 33.9, 1.25), pointed_outline(0.7, 32.05, 33.75, 1.25), 0.4, "alabaster_dark", "balconyframe")))
    parts.append(front.put(panel(pointed_outline(0.72, 32.0, 33.75, 1.25), -0.05, 0.1, "bronze", "balconydoor")))
    # blind arcade under the cap
    for a in (-5.6, -2.8, 0.0, 2.8, 5.6):
        parts.append(front.put(surround(pointed_outline(1.2, 36.4, 42.9, 1.3), pointed_outline(0.85, 36.7, 42.8, 1.3), 0.75, "alabaster", "arcade"), a))
        face_box(acc, "alabaster_dark", front, -0.2, 0.9, a, 1.32, 35.8, 36.4)
    # a water door on the inner face too, on the plinth
    water_door(parts, acc, Face(T_IN, 0.0, math.pi), -3.0, 0.4, landing=1.2)
    # a crack climbing the frontispiece from the sea
    a, z = rng.uniform(-5.6, -4.2) * broken, -1.0
    while z < 14.0:
        dz = rng.uniform(0.9, 1.8)
        da = max(-6.8, min(6.8, a + rng.uniform(-0.8, 0.6) * broken)) - a
        w = rng.uniform(0.05, 0.1)
        pts = [front.at(d, a + da * f + sa * w, z + dz * f) for d in (-0.05, 0.03) for f in (0, 1) for sa in (-1, 1)]
        acc.add("basalt", [pts[i] for i in (0, 4, 1, 5, 2, 6, 3, 7)], [(0, 1, 5, 4), (2, 6, 7, 3), (1, 3, 7, 5), (4, 5, 7, 6), (0, 2, 3, 1)])
        a, z = a + da, z + dz
    # quoins up the bastion's outer corners (where they survive)
    for sv in (-1, 1):
        for k in range(26 if sv != broken else 20):
            z = 3.2 + k * 1.5
            c = bastion_corners(z + 0.7)
            half = 1.1 if k % 2 else 0.6
            face_box(acc, "alabaster", Face(c[0][0], 0.0), -0.1, 0.15, sv * (c[1][1] - half), half, z, z + 1.38)
    # fallen blocks at the foot of the broken corner, half drowned
    c = bastion_corners(0.0)[corner]
    for k in range(5):
        s = rng.uniform(1.4, 3.0)
        blk = cw.box((s * 1.5, s, s * 0.8), "alabaster", bevel_width=0.15 * s, segments=1)
        turn = (rng.uniform(-25, 25), rng.uniform(-25, 25), rng.uniform(0, 180))
        cw.place(blk, rot=turn)
        parts.append(cw.place(blk, at=(c[0] + rng.uniform(0.5, 5.0), c[1] + broken * rng.uniform(0.5, 5.0), rng.uniform(-1.6, 0.2))))
        record_rubble([blk], turn, END, east=broken < 0, placed=False)
    parts += acc.build("gate")
    return parts


def gauge(acc, v):
    """A tide gauge cut into the front of a buttress: a dark channel ticked every half metre, numbered every five."""
    def face_at(z):
        return Face(FRONT + buttress_depth(z), v)

    z0, z1 = -3.0, 12.6
    for k in range(8):
        za, zb = z0 + k * (z1 - z0) / 8, z0 + (k + 1) * (z1 - z0) / 8
        face_box(acc, "basalt", face_at((za + zb) / 2), -0.1, 0.04, -0.6, 0.4, za, zb)
    for k in range(int((z1 - z0) / 0.5) + 1):
        z = z0 + k * 0.5
        metres = round(z) == z
        major = metres and int(round(z)) % 5 == 0
        reach = 1.25 if major else (0.75 if metres else 0.4)
        face_box(acc, "bronze", face_at(z), 0.0, 0.13, -0.6 + reach / 2, reach / 2 + 0.4, z - 0.06, z + 0.06)
        if major:
            for m in range(int(round(z)) // 5 + 1):
                face_box(acc, "brass", face_at(z), 0.0, 0.17, 0.95, 0.12, z + 0.16 + 0.32 * m, z + 0.36 + 0.32 * m)


# ---------------------------------------------------------------- spans


def pointed_head(uc, half, pitch_half, base, top, rise):
    """Outline (u, z) of a bay-wide block from `base` to `top` with a pointed opening of half-width `half` below."""
    r = half * rise
    reach = math.acos((r - half) / r)
    arc = [(uc + half - r + r * math.cos(reach * i / 5), base + r * math.sin(reach * i / 5)) for i in range(6)]
    left = [(2 * uc - u, z) for u, z in reversed(arc[:-1])]
    return [(uc - pitch_half, base), (uc - pitch_half, top), (uc + pitch_half, top), (uc + pitch_half, base)] + arc + left


# archivolt section (radial offset, across): a narrower inner order under a full-width outer order
RING_SEC = [(0.0, -5.8), (0.4, -6.2), (1.4, -6.2), (1.4, -6.8), (1.9, -WALL - 0.5), (RING_DEPTH, -WALL - 0.5),
            (RING_DEPTH, WALL + 0.5), (1.9, WALL + 0.5), (1.4, 6.8), (1.4, 6.2), (0.4, 6.2), (0.0, 5.8)]
HOOD_SEC = [(RING_DEPTH - 0.4, -0.6), (RING_DEPTH + 1.0, -0.6), (RING_DEPTH + 1.0, 0.6), (RING_DEPTH - 0.4, 0.6)]
RIB_SEC = [(-0.8, -0.4), (0.1, -0.4), (0.1, 0.4), (-0.8, 0.4)]  # a soffit rib, radial offset by across
COURSES = (33.0, 36.4, 44.4, 47.6)


FACE_EDGE = 34.0 - 3.3  # the spandrel face meets the buttress here
# horizontal vertex rows of the spandrel face: clear of the course bands and the string course, never through an oculus
LIFTS = (SPRING, 16.0, 20.0, 24.0, 28.0, 30.5, 32.7, 33.3, 36.1, 36.7, 44.1, 44.7, 47.3, 47.9, 50.0, STRING_Z)


def clip_band(poly, z0, z1):
    """Clip a polygon [(u, z)] whose every horizontal section is one interval to the band z0 <= z <= z1."""
    def clip(pts, keep, cut):
        out = []
        for i, p in enumerate(pts):
            q = pts[i - 1]
            if keep(p):
                if not keep(q):
                    out.append(cut(q, p))
                out.append(p)
            elif keep(q):
                out.append(cut(q, p))
        return out

    def at(z):
        return lambda q, p: (q[0] + (p[0] - q[0]) * (z - q[1]) / (p[1] - q[1]), z)

    pts = clip(poly, lambda p: p[1] >= z0 - 1e-9, at(z0))
    pts = clip(pts, lambda p: p[1] <= z1 + 1e-9, at(z1)) if pts else []
    out = []
    for p in pts:
        if not out or abs(p[0] - out[-1][0]) > 1e-4 or abs(p[1] - out[-1][1]) > 1e-4:
            out.append(p)
    if len(out) > 1 and abs(out[0][0] - out[-1][0]) < 1e-4 and abs(out[0][1] - out[-1][1]) < 1e-4:
        out.pop()
    return out


def lifted_prism(poly, depth, mat, name):
    """Extrude an outline [(u, z)] (each horizontal section one interval) along Y like cw.prism, but with its two
    broad faces split into horizontal bands at LIFTS, as one closed mesh with no internal faces."""
    lifts = [z for z in LIFTS if min(p[1] for p in poly) < z < max(p[1] for p in poly)]
    ring = []
    for i, p in enumerate(poly):
        q = poly[(i + 1) % len(poly)]
        ring.append(p)
        cuts = [z for z in lifts if min(p[1], q[1]) < z < max(p[1], q[1])]
        cuts.sort(reverse=q[1] < p[1])
        ring += [(p[0] + (q[0] - p[0]) * (z - p[1]) / (q[1] - p[1]), z) for z in cuts]
    d = depth / 2
    verts, faces = [], []
    for y in (-d, d):
        base = len(verts)
        verts += [(u, y, z) for u, z in ring]
    n = len(ring)
    faces += [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    bounds = [min(p[1] for p in poly)] + lifts + [max(p[1] for p in poly)]
    for z0, z1 in zip(bounds, bounds[1:]):
        band = clip_band(ring, z0, z1)
        if len(band) < 3:
            continue
        for y, flip in ((-d, False), (d, True)):
            base = len(verts)
            verts += [(u, y, z) for u, z in band]
            idx = tuple(range(base, base + len(band)))
            faces.append(tuple(reversed(idx)) if flip else idx)
    obj = cw.mesh(verts, faces, mat, name)
    cw.weld(obj)
    return obj


def interp_u(line, z):
    """u on a polyline [(u, z)] whose z falls monotonically, at height z."""
    for (ua, za), (ub, zb) in zip(line, line[1:]):
        if zb <= z <= za:
            return ua + (ub - ua) * (za - z) / max(1e-6, za - zb)
    return line[0][0]


def span(parts, x1, x2, broken_from=None, rng=None):
    """Pointed archivolt with hood moulds and keystone, spandrel, string course and pierced gallery between two pier
    stations, modelled about the span middle. With `broken_from` (local u), everything at u < broken_from is gone."""
    local = []
    ring_sec = RING_SEC
    sp = Acc()
    for side in ((-1, 1) if broken_from is None else (1,)):
        pts = arch_half(0.0, side, n=22)
        if broken_from is not None:
            pts = [p for p in pts if p[0] >= broken_from]
        flip = (lambda sec: [(-x, y) for x, y in sec]) if side > 0 else (lambda sec: sec)
        local.append(cw.sweep(flip(ring_sec), [Vector((u, 0, z)) for u, z in pts], "alabaster", up=(0, 1, 0), name="archivolt"))
        coarse = pts[::2] if len(pts) % 2 else pts[::2] + pts[-1:]
        for v in (-1, 1):
            local.append(cw.sweep(flip(HOOD_SEC), [Vector((u, v * (WALL + 0.4), z)) for u, z in coarse], "alabaster_dark", up=(0, 1, 0), name="hood"))
        for v in RIB_V:
            local.append(cw.sweep(flip(RIB_SEC), [Vector((u, v, z)) for u, z in coarse], "alabaster_dark", up=(0, 1, 0), name="soffitrib"))
    if broken_from is None:
        local.append(cw.box((2.4, 2 * WALL + 1.8, 4.2), "bronze", at=(0, 0, CROWN + 1.4), bevel_width=0.3, segments=1, taper=1.3))
    # The spandrel is a hidden core plus a face shell. The shell starts just outside the hood moulds and the
    # buttresses, so none of its face vertices lies inside another solid where the baked occlusion would go black.
    core_arch = arch_half(2.4, 1, n=14)
    face_r = ARCH_R + RING_DEPTH + 1.1
    face_arch = [(FACE_EDGE, SPRING + math.sqrt(face_r**2 - (FACE_EDGE + ARCH_D) ** 2))]
    face_arch += [p for p in arch_half(RING_DEPTH + 1.1, 1, n=16) if p[0] < FACE_EDGE - 0.3]
    if broken_from is None:
        core = [(34.0, SPRING), (34.0, STRING_Z), (-34.0, STRING_Z), (-34.0, SPRING)]
        core += [(-u, z) for u, z in core_arch] + core_arch[::-1][1:]
        face = [(FACE_EDGE, STRING_Z), (0.0, STRING_Z)] + face_arch[::-1]
        faces = [face, [(-u, z) for u, z in reversed(face)]]
    else:
        kept = [p for p in face_arch if p[0] >= broken_from + 3.5]
        top_u = broken_from - 2.0
        end = kept[-1]
        jag = [(top_u + f * (end[0] - top_u) + (rng.uniform(-1.3, 1.3) if 0 < i < 5 else 0.0), STRING_Z - f * (STRING_Z - end[1]))
               for i, f in enumerate(k / 5 for k in range(6))]
        faces = [[(FACE_EDGE, kept[0][1]), (FACE_EDGE, STRING_Z)] + jag + kept[::-1][1:-1]]
        core = [(34.0, SPRING), (34.0, STRING_Z)] + [(u + 0.5, z) for u, z in jag] + [p for p in core_arch if p[0] > end[0] + 0.5][::-1]
    local.append(cw.prism(core, 2 * WALL - 1.2, "alabaster", name="spandrelcore"))
    for outline in faces:
        local.append(lifted_prism(outline, 2 * WALL, "alabaster", "spandrel"))
    # course lines on both faces of the spandrel, from the hood mould out to the pier
    jag_line = None if broken_from is None else jag
    for z in COURSES:
        reach = math.sqrt(max(0.0, (ARCH_R + RING_DEPTH + 1.1) ** 2 - (z - SPRING) ** 2)) - ARCH_D
        for side in ((-1, 1) if broken_from is None else (1,)):
            u0 = max(reach, 0.0)
            if jag_line is not None:
                if z > jag_line[-1][1]:
                    u0 = max(u0, interp_u(jag_line, z) + 0.9)
            if 34.0 - u0 < 1.5:
                continue
            for v in (-1, 1):
                local.append(cw.box((34.0 - u0, 0.6, 0.4), "alabaster_dark", at=(side * (34.0 + u0) / 2, v * (WALL + 0.05), z)))
    # a corbel table under the string course, and heavy bronze chains slung in swags across the spandrels
    for v in (-1, 1):
        face_v = Face(0.0, v * WALL, v * math.pi / 2)
        for u in [s * (8.0 + 3.3 * k) for s in (-1, 1) for k in range(7)]:
            if broken_from is None or u > broken_from + 1.5:
                corbel(sp, face_v, -v * u, STRING_Z - 0.3, 1.0, 0.75, 1.3)
        if broken_from is None:
            for s in (-1, 1):
                swag = [Vector((s * (30.0 - 17.5 * f), v * (WALL + 0.45), 49.0 - 2.6 * math.sin(math.pi * f))) for f in [k / 8 for k in range(9)]]
                sp.tube("bronze", swag, 0.24, sides=4)
                for end in (swag[0], swag[-1]):
                    sp.box("bronze", end + Vector((0, -v * 0.2, 0.35)), (0.7, 0.5, 0.9))
    local += sp.build("spandrel")
    lo = -34.0 if broken_from is None else broken_from - 1.5
    local.append(cw.box((34.0 - lo, 2 * WALL + 1.2, 1.0), "alabaster_dark", at=((34.0 + lo) / 2, 0, STRING_Z + 0.2), bevel_width=0.25, segments=1))
    bays = 9
    pitch = 68.0 / bays
    open_half = 2.35
    for k in range(bays):
        uc = -34.0 + pitch * (k + 0.5)
        if broken_from is not None and uc - pitch / 2 < broken_from - 1.5:
            continue
        local.append(cw.prism(pointed_head(uc, open_half, pitch / 2, 55.0, GALLERY_TOP, 1.3), 2 * GALLERY, "alabaster", name="galleryhead"))
    for k in range(bays + 1):
        uc = -34.0 + pitch * k
        if broken_from is not None and uc < broken_from:
            continue
        local.append(cw.box((pitch - 2 * open_half, 2 * GALLERY, 55.0 - STRING_Z - 0.7), "alabaster", at=(uc, 0, (55.0 + STRING_Z + 0.7) / 2)))
    for p in local:
        span_put(p, x1, x2)
    parts += local
    return None if broken_from is None else (jag, (pts[0][0], pts[0][1]))


def roundel(parts, x):
    """Bronze-ringed glowing oculi in the spandrel wedges either side of each buttress, with a cusped alabaster
    frame and a sill."""
    for s in (-1, 1):
        for du in (-8.3, 8.3):
            objs = (cw.ring(3.5, [(0.5, -0.3), (0.5, 0.3), (-0.5, 0.3), (-0.5, -0.3)], "alabaster_dark", segments=16, name="roundelframe"),
                    cw.ring(2.9, [(0.45, -0.4), (0.45, 0.4), (-0.45, 0.4), (-0.45, -0.4)], "bronze", segments=16, name="roundel"),
                    cw.lathe([(0, -0.15), (2.5, -0.15), (2.5, 0.15), (0, 0.15)], "glow", segments=16, name="oculus"))
            for obj, depth in zip(objs, (WALL + 0.1, WALL + 0.45, WALL + 0.12)):
                cw.place(obj, rot=(90, 0, 0))
                cw.place(obj, at=(du, s * depth, 40.5))
                parts.append(put(obj, x))


# ---------------------------------------------------------------- deck


DECK_SEC = [(-6.6, 58.3), (6.6, 58.3), (6.9, 58.9), (7.6, 59.2), (8.1, 59.8), (8.3, 60.6), (8.3, 61.5), (8.0, 61.7), (8.0, 62.0),
            (0.7, 62.0), (0.7, 61.6), (-0.7, 61.6), (-0.7, 62.0),
            (-8.0, 62.0), (-8.0, 61.7), (-8.3, 61.5), (-8.3, 60.6), (-8.1, 59.8), (-7.6, 59.2), (-6.9, 58.9)]
# the meridian: a glowing line inlaid flush down the middle of the walk between two bronze strips
MERIDIAN = (("bronze", 0.35, 0.7), ("glow", -0.35, 0.35), ("bronze", -0.7, -0.35))
BALUSTER = [(0.19, 62.6), (0.13, 63.5)]
LAMP = [(0.26, 64.2), (0.2, 64.5), (0.14, 66.6), (0.24, 66.9), (0.24, 67.1)]
LAMP_STEP = 17.0


def curve_path(x0, x1, z=0.0, v=0.0, step=5.0):
    n = max(2, int(abs(x1 - x0) / step) + 1)
    pts = []
    for i in range(n + 1):
        x = x0 + (x1 - x0) * i / n
        o, ang = station(x)
        pts.append(o + Matrix.Rotation(ang, 3, "Z") @ Vector((0, v, z)))
    return pts


def lamp(acc, x, v):
    """A lamp standard on a pedestal in the balustrade: moulded plinth, turned bronze post, glowing lantern, cap."""
    acc.box("alabaster_dark", to_world((0, v, 63.35), x), (1.3, 1.3, 1.5), yaw=heading(x))
    acc.box("alabaster", to_world((0, v, 64.25), x), (1.5, 1.5, 0.3), yaw=heading(x))
    acc.turned("bronze", to_world((0, v, 0), x), LAMP, sides=10)
    acc.box("glow", to_world((0, v, 67.75), x), (0.8, 0.8, 1.3), yaw=heading(x) + math.pi / 4)
    acc.turned("bronze", to_world((0, v, 0), x), [(0.75, 68.4), (0.62, 68.75), (0.12, 69.4), (0.05, 70.3)], sides=10, caps=True)


def lamp_stations(a, b):
    return [x for x in (k * LAMP_STEP + LAMP_STEP / 2 for k in range(-20, 20)) if min(a, b) + 2 < x < max(a, b) - 2]


def balustrade(acc, a, b, v, lamps=True):
    """Curb-borne turned balusters between lamp pedestals along the curve from station a to b."""
    n = int(abs(b - a) / 1.6)
    lamp_at = lamp_stations(a, b) if lamps else []
    for x in lamp_at:
        lamp(acc, x, v)
    for i in range(n + 1):
        x = a + (b - a) * i / n
        if any(abs(x - lx) < 1.1 for lx in lamp_at):
            continue
        acc.turned("alabaster", to_world((0, v, 0), x), BALUSTER, sides=3)


def deck(parts, acc, x0, x1, lamps=True):
    """The deck slab with its cornice and inlaid meridian, curbs, turned balustrades, handrails and lamp standards."""
    path = curve_path(x0, x1)
    parts.append(cw.sweep(DECK_SEC, path, "alabaster", name="deck"))
    for mat, lo, hi in MERIDIAN:
        parts.append(cw.sweep([(lo, 61.6), (hi, 61.6), (hi, 62.0), (lo, 62.0)], path, mat, name="meridian"))
    for s in (-1, 1):
        cp = curve_path(x0, x1, v=s * 7.5)
        parts.append(cw.sweep([(0.5, 61.8), (0.5, 62.6), (-0.5, 62.6), (-0.5, 61.8)], cp, "alabaster_dark", name="curb"))
        parts.append(cw.sweep([(0.42, 63.5), (0.55, 63.62), (0.55, 63.85), (-0.55, 63.85), (-0.55, 63.62), (-0.42, 63.5)], cp, "alabaster", name="rail"))
        balustrade(acc, x0, x1, s * 7.5, lamps)


def pavilion(parts, x, s):
    """A small domed kiosk on a refuge: four slender piers, a moulded entablature and a bronze dome."""
    local = []
    cx, cy = 0.0, s * 10.0
    for du, dv in ((-1.9, -1.9), (1.9, -1.9), (1.9, 1.9), (-1.9, 1.9)):
        local.append(cw.box((0.7, 0.7, 4.6), "alabaster", at=(cx + du, cy + dv, 64.8)))
    local.append(cw.box((5.2, 5.2, 1.0), "alabaster_dark", at=(cx, cy, 67.6), bevel_width=0.2, segments=1))
    dome = cw.lathe([(2.4, 68.0), (2.5, 68.6), (2.2, 69.8), (1.5, 70.8), (0.6, 71.4), (0.35, 72.6), (0.0, 73.4)], "bronze", segments=16)
    dome.data.transform(Matrix.Translation((cx, cy, 0)))
    local.append(dome)
    local.append(cw.box((4.4, 4.4, 0.5), "alabaster_dark", at=(cx, cy, 62.75)))
    for p in local:
        put(p, x)
    parts += local


# ---------------------------------------------------------------- torn ends


IBEAM = [(-0.6, -1.0), (0.6, -1.0), (0.6, -0.75), (0.18, -0.75), (0.18, 0.75), (0.6, 0.75), (0.6, 1.0), (-0.6, 1.0),
         (-0.6, 0.75), (-0.18, 0.75), (-0.18, -0.75), (-0.6, -0.75)]
DECK_START = TEAR + 7.0  # the intact deck sweep stops here; broken slab strips reach on toward the gap
RIB_Z = 57.3
SCAFFOLD = (39.4, 43.8)  # stations of the scaffold's two frames under each torn end
SCAFFOLD_FOOT = {True: 37.0, False: 31.0}  # lowest platform level, east and west
CRANE = (47.5, -3.4)  # station and offset of the crane's mast on the west end
CRANE_TIP = (26.9, -3.4, 74.6)
KEYSTONE_Z = 55.2


def drooped(obj, pitch, roll=0.0):
    """Hinge a piece modelled pointing along -u from its root about the root's lower edge."""
    return cw.place(obj, rot=(roll, -pitch, 0))


def span_world(p, x1, x2):
    """A point modelled about a span middle (as `span_put` places it) in the bridge frame."""
    a, b = station(x1)[0], station(x2)[0]
    d = b - a
    return (a + b) / 2 + Matrix.Rotation(math.atan2(d.y, d.x), 3, "Z") @ Vector(p)


def rods(a, rng, jag, arch_end):
    """Bronze reinforcement torn out of the masonry: bent rods bristling from the broken spandrel and archivolt."""
    starts = []
    for k in range(16):
        i = rng.randrange(len(jag) - 1)
        f = rng.random()
        u = jag[i][0] + (jag[i + 1][0] - jag[i][0]) * f
        z = jag[i][1] + (jag[i + 1][1] - jag[i][1]) * f
        starts.append((u + 0.4, rng.uniform(-WALL + 0.8, WALL - 0.8), z))
    u0, z0 = arch_end
    for k in range(7):
        starts.append((u0 + 0.3, rng.uniform(-5.8, 5.8), z0 + rng.uniform(0.3, 2.8)))
    for u, v, z in starts:
        length = rng.uniform(1.6, 4.8)
        bend = rng.uniform(0.15, 0.6)
        side = rng.uniform(-0.4, 0.4)
        path = [span_world((u - length * f, v + side * length * f * f, z - bend * length * f * f), 0.0, PIERS[0]) for f in (0.0, 0.5, 1.0)]
        a.tube("bronze", path, rng.uniform(0.07, 0.13), sides=4)


def strut(a, p, q, radius, mat="verdigris"):
    """A straight bar stopping just short of the joints at both ends, so its own vertices stay out of the members it
    meets and keep their baked light."""
    p, q = Vector(p), Vector(q)
    a.tube(mat, [p.lerp(q, 0.25 / (q - p).length), q.lerp(p, 0.25 / (q - p).length)], radius, sides=4)


def scaffold(a, rng, east):
    """A bronze scaffold left hanging under the torn deck: two frames of poles, ledgers and braces, sagging plank
    platforms, a ladder and a rope swinging free below."""
    foot = SCAFFOLD_FOOT[east]
    levels = [z for z in (54.0, 49.4, 44.8, 40.2, 35.6, 31.0) if z >= foot - 0.1]
    vs = (-6.4, -2.2, 2.2, 6.4)

    def at(x, v, z):
        return to_world((0, v, z), x)

    mat = "verdigris"
    for x in SCAFFOLD:
        for v in vs:
            a.tube(mat, [at(x, v, RIB_Z - 0.6), at(x, v, levels[-1] - rng.uniform(0.6, 2.6))], 0.16, sides=4)
    for z in levels:
        for v in vs:
            a.tube(mat, [at(SCAFFOLD[0] - 0.4, v, z), at(SCAFFOLD[1] + 0.4, v, z)], 0.12, sides=4)
        for x in SCAFFOLD:
            a.tube(mat, [at(x, vs[0] - 0.4, z), at(x, vs[-1] + 0.4, z)], 0.12, sides=4)
    for i, (za, zb) in enumerate(zip(levels, levels[1:])):
        for j in range(3):
            v0, v1 = (vs[j], vs[j + 1]) if (i + j) % 2 else (vs[j + 1], vs[j])
            strut(a, at(SCAFFOLD[0], v0, za), at(SCAFFOLD[0], v1, zb), 0.1)
        strut(a, at(SCAFFOLD[0], vs[0], za), at(SCAFFOLD[1], vs[0], zb), 0.1)
    for z in levels[1::2]:
        missing = rng.randrange(6)
        for k in range(6):
            if k == missing:
                continue
            v = -6.6 + 2.64 * (k + 0.5)
            xm = (SCAFFOLD[0] + SCAFFOLD[1]) / 2
            a.box("alabaster_dark", at(xm, v, z + 0.24), (SCAFFOLD[1] - SCAFFOLD[0] + 1.2, 2.4, 0.22), yaw=heading(xm))
        lv = rng.choice((-4.3, 0.0, 4.3))
        for s in (-1, 1):
            a.tube(mat, [at(SCAFFOLD[1] - 0.5, lv + s * 0.35, z), at(SCAFFOLD[1] - 0.5, lv + s * 0.35, z - 4.6)], 0.06, sides=4)
        for r in range(1, 12):
            a.tube(mat, [at(SCAFFOLD[1] - 0.5, lv - 0.35, z - 0.4 * r), at(SCAFFOLD[1] - 0.5, lv + 0.35, z - 0.4 * r)], 0.05, sides=4)
    hang = at(SCAFFOLD[0], vs[-1], levels[-1])
    swing = Vector((rng.uniform(-1.5, -0.5), 0.6, 0))
    a.tube("alabaster_dark", [hang + swing * (f * f) - Vector((0, 0, 9.0 * f)) for f in (0.0, 0.25, 0.5, 0.75, 1.0)], 0.07, sides=4)


def crane(parts, a):
    """A lattice jib crane frozen on the west deck, still holding the keystone of the middle arch out over the gap."""
    xm, vm = CRANE
    base, top = DECK_Z + 1.0, DECK_Z + 16.0
    origin = to_world((0, 0, 0), xm)

    def at(dx, v, z):
        return origin + Matrix.Rotation(heading(xm), 3, "Z") @ Vector((dx, v, z))

    def bar(p, q, r=0.14, mat="verdigris"):
        strut(a, p, q, r, mat)

    a.turned("bronze", at(0, vm, 0), [(2.4, DECK_Z), (2.4, DECK_Z + 0.5), (1.8, DECK_Z + 0.8), (1.6, base)], sides=10, caps=True)

    def post(z, sx, sv):
        w = 1.0 - 0.35 * (z - base) / (top - base)
        return at(sx * w, vm + sv * w, z)

    corners = ((-1, -1), (1, -1), (1, 1), (-1, 1))
    for sx, sv in corners:
        bar(post(base, sx, sv), post(top, sx, sv), 0.2)
    bays = [base + (top - base) * k / 6 for k in range(7)]
    for k, z in enumerate(bays):
        for (sx, sv), (tx, tv) in zip(corners, corners[1:] + corners[:1]):
            bar(post(z, sx, sv), post(z, tx, tv), 0.11)
            if k < 6:
                bar(post(z, sx, sv), post(bays[k + 1], tx, tv), 0.08)
    # back stays to the deck, and a counterweighted back jib
    for s in (-1, 1):
        bar(at(0, vm, top), at(9.5, vm + s * 2.8, DECK_Z + 0.6), 0.18)
        record_chain([at(0, vm, top), at(9.5, vm + s * 2.8, DECK_Z + 0.6)], 0.4, False)
    tail = at(7.0, vm, DECK_Z + 12.0)
    bar(at(0.7, vm, DECK_Z + 11.0), tail, 0.25)
    bar(at(0, vm, top), tail, 0.1, "bronze")
    a.box("bronze", tail - Vector((0, 0, 2.2)), (3.0, 2.6, 3.6), yaw=heading(xm))
    record_chain([at(0.7, vm, DECK_Z + 11.0), tail - Vector((0, 0, 1.4))], 1.6, False)
    # the jib: a tapering triangular lattice rising toward the gap
    root = Vector((-0.9, vm, DECK_Z + 7.5))
    tip = Vector(CRANE_TIP) - Vector((xm, 0, 0))
    n = 8

    def chord(f, dv, dz):
        p = root.lerp(tip, f)
        k = 1.0 - 0.6 * f
        return at(p.x, p.y + dv * k, p.z + dz * k)

    lows = [(chord(k / n, -0.75, 0.0), chord(k / n, 0.75, 0.0), chord(k / n, 0.0, 1.3)) for k in range(n + 1)]
    for c in range(3):
        a.tube("verdigris", [row[c] for row in lows], 0.15, sides=4)
    for k in range(n):
        for c in range(3):
            bar(lows[k][c], lows[k + 1][(c + 1) % 3], 0.07)
    for row in lows[::2]:
        bar(row[0], row[1], 0.07)
    bar(at(0, vm, top), lows[n][2], 0.1, "bronze")
    bar(at(0, vm, top), lows[n // 2][2], 0.1, "bronze")
    record_chain([at(0, vm, top), lows[n][2]], 0.4, False)
    record_chain([at(0, vm, top), lows[n // 2][2]], 0.4, False)
    # the hoist: a chain from the tip to a spreader, four short chains to the slings round the stones it still holds
    hook = at(tip.x, tip.y, KEYSTONE_Z + 6.6)
    link_chain(a, [lows[n][0].lerp(lows[n][1], 0.5), hook], 1.1)
    a.box("bronze", hook, (1.0, 9.0, 0.5), yaw=heading(xm))
    record_chain([lows[n][0].lerp(lows[n][1], 0.5), hook], 0.8, False)
    record_chain([hook - Vector((0, 0, 1.6)) + Matrix.Rotation(heading(xm), 3, "Z") @ Vector((0, s * 3.4, 0)) for s in (-1, 1)], 1.9, False)
    stones, sling = hung_voussoirs()
    for s in (-1, 1):
        for end in (sling[0], sling[-1]):
            a.tube("bronze", [at(tip.x, tip.y + s * 4.2, KEYSTONE_Z + 6.4), at(tip.x + end.x, tip.y + s * SLING_V, KEYSTONE_Z + end.z)], 0.12, sides=4)
    for piece in stones:
        cw.place(piece, rot=(2.0, -3.0, 4.0))
        parts.append(cw.place(piece, at=tuple(at(tip.x, tip.y, KEYSTONE_Z)), rot=(0, 0, math.degrees(heading(xm)))))
    record_rubble(stones, (2.0, -3.0, 4.0), xm, False)


SLING_V = 4.8
VOUSSOIR = [(-1.0, 0.0), (1.0, 0.0), (1.5, 3.6), (-1.5, 3.6)]  # a wedge whose sides meet 7.2 m below its soffit
# each voussoir is laid in three blocks across the ring, the joints broken from one to the next
BLOCKS = (((-WALL - 0.5, -2.5), (-2.4, 2.4), (2.5, WALL + 0.5)), ((-WALL - 0.5, -4.6), (-4.5, 1.1), (1.2, WALL + 0.5)))


def hung_voussoirs():
    """The keystone and its two neighbours of the lost middle arch, fanned as they sat in the ring and slung in two
    bronze straps, one neighbour slipping in the sling. Returns the pieces, modelled about the keystone's soffit, and
    the sling's path."""
    centre = Vector((0.0, 0.0, -7.2))
    fan = 2 * math.atan(1.0 / 7.2) + math.radians(1.2)
    rings = []
    stones = []
    for turn, drop in ((fan, 0.0), (0.0, 0.0), (-fan - math.radians(3.5), 0.35)):
        rot = Matrix.Rotation(turn, 3, "Y")
        pts = [centre + rot @ (Vector((u, 0.0, z)) - centre) - Vector((0, 0, drop)) for u, z in VOUSSOIR]
        for v0, v1 in BLOCKS[len(rings) % 2]:
            stones.append(cw.place(cw.prism([(p.x, p.z) for p in pts], v1 - v0, "alabaster", bevel_width=0.1), at=(0, (v0 + v1) / 2, 0)))
        rings.append(pts)

    def out(p):
        return p + (p - centre).normalized() * 0.2

    sling = [rings[2][3], out(rings[2][0]), out(Vector((0, 0, -0.3))), out(rings[0][1]), rings[0][2]]
    for s in (-1, 1):
        stones.append(cw.sweep(cw.circle(0.16, 4), [p + Vector((0, s * SLING_V, 0)) for p in sling], "bronze", up=(0, 1, 0)))
        stones.append(cw.box((0.5, 0.4, 1.4), "bronze", at=(0, s * (WALL + 0.6), 1.8)))
    return stones, sling


def lantern(a, x_tip, v):
    """A lantern still burning on the east end: a bronze gallows at the edge of the torn deck, its lamp hung over the gap."""
    x_post = x_tip + 1.5

    def at(x, z, dv=0.0):
        return to_world((0, v + dv, z), x)

    a.box("alabaster_dark", at(x_post, DECK_Z + 0.4), (1.2, 1.2, 0.8), yaw=heading(x_post))
    a.tube("bronze", [at(x_post, DECK_Z + 0.6), at(x_post, DECK_Z + 7.2)], 0.2, sides=6)
    arm_end = x_tip - 3.0
    a.tube("bronze", [at(x_post + 0.3, DECK_Z + 6.8), at(arm_end, DECK_Z + 6.8)], 0.14, sides=6)
    a.tube("bronze", [at(x_post, DECK_Z + 4.6), at(x_post - 2.4, DECK_Z + 6.8)], 0.1, sides=4)
    link_chain(a, [at(arm_end, DECK_Z + 6.7), at(arm_end, DECK_Z + 4.6)], 0.5)
    c = at(arm_end, DECK_Z + 3.4)
    a.box("glow", c, (0.9, 0.9, 1.4), yaw=heading(arm_end))
    for s in (-1, 1):
        for t in (-1, 1):
            p = c + Matrix.Rotation(heading(arm_end), 3, "Z") @ Vector((s * 0.6, t * 0.6, 0))
            a.tube("bronze", [p - Vector((0, 0, 0.9)), p + Vector((0, 0, 0.9))], 0.07, sides=4)
    a.box("bronze", c - Vector((0, 0, 0.95)), (1.4, 1.4, 0.2), yaw=heading(arm_end))
    a.box("bronze", c + Vector((0, 0, 1.25)), (1.6, 1.6, 0.7), yaw=heading(arm_end), taper=0.25)
    record_chain([at(x_post, DECK_Z + 0.2), at(x_post, DECK_Z + 6.8), at(arm_end, DECK_Z + 6.8)], 0.6, True)
    record_chain([c - Vector((0, 0, 0.9)), c + Vector((0, 0, 1.2))], 1.0, True)


# ---------------------------------------------------------------- the lost span, fallen

VOUSSOIR_ARC = 2.7 / ARCH_R  # each voussoir's share of the ring, measured on the soffit


def ring_arc(t0, t1, radial, across, mat, name):
    """A length of the archivolt between angles t0 > t1 about the soffit centre, cut to `across` (v0, v1) of the
    section `radial`, modelled with the crown's soffit at the origin."""
    centre = Vector((0.0, 0.0, -ARCH_R))
    section = clip_band(radial, *across)
    path = [centre + Vector((math.cos(t), 0.0, math.sin(t))) * ARCH_R for t in (t0, (t0 + t1) / 2, t1)]
    return cw.sweep(section, path, mat, up=(0, 1, 0), name=name)


def arch_fragment(count, blocks, broken):
    """`count` voussoirs of the lost archivolt still jointed, each laid in the bridge's three blocks across the ring
    with its soffit ribs and hood moulds; `blocks` picks which of the three survive, and the blocks named in `broken`
    (voussoir, block) are gone, leaving the end stepped where the ring tore along its joints."""
    joint = 0.1 / ARCH_R
    pieces = []
    for i in range(count):
        t0 = math.pi / 2 + count * VOUSSOIR_ARC / 2 - i * VOUSSOIR_ARC - joint
        t1 = t0 - VOUSSOIR_ARC + 2 * joint
        for j in blocks:
            if (i, j) in broken:
                continue
            v0, v1 = BLOCKS[i % 2][j]
            pieces.append(cw.bevel(ring_arc(t0, t1, RING_SEC, (v0, v1), "alabaster", "fallenvoussoir"), 0.09, 1))
            for v in RIB_V:
                if v0 + 0.5 < v < v1 - 0.5:
                    pieces.append(ring_arc(t0, t1, [(r, a + v) for r, a in RIB_SEC], (v0, v1), "alabaster_dark", "fallenrib"))
            for v in (-WALL - 0.4, WALL + 0.4):
                if v0 < v < v1:
                    pieces.append(ring_arc(t0, t1, [(r, a + v) for r, a in HOOD_SEC], (v0 - 1, v1 + 1), "alabaster_dark", "fallenhood"))
    return pieces


def string_course(length):
    """A length of the string course with three corbels of its table still bedded under one edge."""
    pieces = [cw.box((length, 2.6, 1.0), "alabaster_dark", at=(0, 0, 0), bevel_width=0.25, segments=1, name="fallencourse")]
    for k in range(3):
        u = (k - 1) * 3.3
        pieces.append(cw.box((0.75, 1.0, 1.3), "alabaster_dark", at=(u, -0.8, -1.15), taper=1.25, name="fallencorbel"))
    return pieces


def lancet_head(depth):
    """A slice of one gallery bay's pointed head, broken off along its bedding joints, that fell upright."""
    pitch = 68.0 / 9
    return [cw.prism(pointed_head(0.0, 2.35, pitch / 2, 0.0, GALLERY_TOP - 55.0, 1.3), depth, "alabaster", bevel_width=0.1, name="fallenlancet")]


def pier_drum(courses, slips):
    """A gallery pier still jointed in its courses, each slipped a little on the one below as it fell."""
    side = 68.0 / 9 - 2 * 2.35
    rise = (55.0 - STRING_Z - 0.7) / courses
    return [cw.place(cw.box((side, side * 1.6, rise - 0.08), "alabaster", at=(du, 0, (k + 0.5) * rise), bevel_width=0.12, segments=1,
                            name="fallendrum"), rot=(0, 0, turn))
            for k, (du, turn) in zip(range(courses), slips)]


def tie(points, radius=0.11):
    """A bronze tie torn from its cramps and bent where the masonry let it go."""
    return [cw.sweep(cw.circle(radius, 5), [Vector(p) for p in points], "bronze", name="fallentie")]


def lay(local, pieces, x, v, z, turn, east):
    """Turn the pieces about their own origin, set them down at station x, offset v across and height z, and keep the
    box that holds their masonry for the colliders."""
    for p in pieces:
        cw.place(p, rot=turn)
        cw.place(p, at=(0, v, z))
        put(p, x)
    local += pieces
    record_rubble([p for p in pieces if not p.name.startswith("fallentie")], turn, x, east)


# Where each end's pieces lie, in its +X modelling frame (station, offset across, height, turn in degrees). The crown
# stood over the islet's shore, so most of it came down on the beach; the water along the shore, where skiffs run in
# to the relay, stays clear, and only a gallery head thrown wide stands out in the shallows.
PILES = {
    False: {"arch": (8.0, 20.0, 0.3, (-62, 0, 248)), "course": (-5.0, 24.0, 0.9, (10, -16, 160)), "drum": (-14.0, 19.0, 0.7, (0, 84, 120)),
            "third": (1.0, 28.0, -0.6, (0, 76, 290)), "lancet": (18.0, 23.0, 0.1, (-16, 0, -90))},
    True: {"arch": (37.0, 10.0, 0.6, (62, 0, 195)), "course": (48.0, 14.5, 1.2, (-10, -16, 62)), "drum": (28.0, 17.5, 0.9, (0, 84, 160)),
           "third": (21.0, 24.0, -0.6, (0, 76, 155)), "lancet": (50.0, 4.0, 0.1, (16, 0, 10))},
}


def fallen_span(local, east):
    """The crown of the lost arch and the spandrel above it came down almost straight, so they lie under the torn
    end in the order they fell: four voussoirs of the archivolt still jointed, rolled on their side with the broken
    end turned to the relay and a bronze tie sprung from it; the string course that slid off them, its corbels still
    bedded; the third block of the ring, which split away and stands on its end in the sand; a pier of the arcade
    toppled on the beach; and a gallery head thrown wider, standing in the shallows with its lancet open."""
    pile = PILES[east]
    root = Vector((2.75, -6.0, 1.4))
    arch = arch_fragment(4, (0, 1), {(3, 0)}) + tie([root, root + Vector((1.5, -0.4, 1.0)), root + Vector((2.3, 0.8, 2.6))])
    pieces = {"arch": arch, "course": string_course(9.5), "third": arch_fragment(1, (2,), set()), "lancet": lancet_head(2.4),
              "drum": pier_drum(3, ((0.0, 0.0), (0.25, 4.0), (-0.2, -3.0)))}
    for name, objs in pieces.items():
        lay(local, objs, *pile[name], east)


def torn_end(parts, rng, east, jag, arch_end):
    """The torn end, modelled for +X (the caller mirrors the west side): slab strips snapped at different lengths
    with some pieces hanging from their cracks, a broken balustrade, the bronze grillage that carried the slab with its
    ribs drooping where they lost support, hanging rods and a sagging cable, reinforcement bristling from the broken
    masonry, a scaffold left hanging under the deck, and the lost span lying in pieces below. The west end keeps
    the crane that still holds the lost keystone; the east end keeps a lantern burning."""
    local = []
    a = Acc()
    strips = [(-8.3, -4.0, 59.2), (-4.0, -0.7, 58.3), (0.7, 4.0, 58.3), (4.0, 8.3, 59.2)]
    ends = {}
    for v0, v1, bottom in strips:
        x_end = TEAR + rng.uniform(-0.5, 4.5)
        ends[(v0, v1)] = x_end
        vm, w, t = (v0 + v1) / 2, v1 - v0, 62.0 - bottom
        xm = (x_end + DECK_START) / 2
        a.box("alabaster", to_world((0, vm, (62.0 + bottom) / 2), xm), (DECK_START - x_end, w, t), yaw=heading(xm))
        if rng.random() < 0.7:
            # a plate of the paving still hanging from its crack
            length = rng.uniform(2.6, 5.5)
            piece = cw.box((length, w * rng.uniform(0.6, 0.95), 1.1), "alabaster", at=(-length / 2, 0, -0.55), bevel_width=0.2, segments=1)
            pitch, roll = rng.uniform(14, 48), rng.uniform(-8, 8)
            drooped(piece, pitch, roll)
            local.append(put(cw.place(piece, at=(0, vm + rng.uniform(-0.3, 0.3), 62.0)), x_end))
            record_rubble([piece], (roll, -pitch, 0.0), x_end, east)
        if abs(vm) > 5:
            s = 1 if vm > 0 else -1
            xm = (x_end + DECK_START) / 2
            a.box("alabaster_dark", to_world((0, s * 7.5, 62.2), xm), (DECK_START - x_end, 1.0, 0.8), yaw=heading(xm))
            rail_end = x_end + rng.uniform(0.8, 3.0)
            xr = (rail_end + DECK_START) / 2
            a.box("alabaster", to_world((0, s * 7.5, 63.67), xr), (DECK_START - rail_end, 1.1, 0.35), yaw=heading(xr))
            x = DECK_START - 1.6
            while x > rail_end:
                a.turned("alabaster", to_world((0, s * 7.5, 0), x), BALUSTER, sides=3)
                x -= 1.6
    # the meridian line runs out in a curl of bronze
    x_m = TEAR + rng.uniform(1.0, 4.0)
    xm = (x_m + DECK_START) / 2
    a.box("alabaster", to_world((0, 0, 59.95), xm), (DECK_START - x_m, 1.4, 3.3), yaw=heading(xm))
    a.box("glow", to_world((0, 0, 61.8), xm + 0.4), (DECK_START - x_m - 0.8, 0.7, 0.4), yaw=heading(xm))
    for v in (-0.525, 0.525):
        a.box("bronze", to_world((0, v, 61.8), xm), (DECK_START - x_m, 0.35, 0.4), yaw=heading(xm))
    tongue = cw.box((3.2, 0.35, 0.4), "bronze", at=(-1.6, 0, 0.2))
    drooped(tongue, rng.uniform(25, 55), rng.uniform(-15, 15))
    local.append(put(cw.place(tongue, at=(0, 0.525 * rng.choice((-1, 1)), 61.6)), x_m))
    # the bronze grillage: four longitudinal ribs and a cross rib, bared beyond the slab and drooping
    tips = []
    snapped = rng.randrange(4)
    for i, v in enumerate((-5.6, -2.0, 2.0, 5.6)):
        reach = TEAR - rng.uniform(1.0, 5.0)
        if i == snapped:
            reach = TEAR + 1.5
        droop = rng.uniform(0.8, 6.0) if i != snapped else 0.6
        path = []
        for k in range(10):
            f = k / 9
            x = 47.0 + (reach - 47.0) * f
            fall = droop * max(0.0, (f - 0.6) / 0.4) ** 2
            path.append(to_world((0, v, RIB_Z - fall), x))
        local.append(cw.sweep(IBEAM, path, "bronze", name="rib"))
        record_chain(path[::3], 1.1, east)
        tips.append(path[-1])
        if i == snapped:
            length = rng.uniform(7.0, 10.0)
            hang = cw.sweep(IBEAM, [Vector((-length * f, 0, 0)) for f in (0.0, 0.5, 1.0)], "bronze", name="snappedrib")
            pitch, roll = rng.uniform(55, 75), rng.uniform(-10, 10)
            drooped(hang, pitch, roll)
            local.append(put(cw.place(hang, at=(0, v, RIB_Z)), reach))
            record_rubble([hang], (roll, -pitch, 0.0), reach, east)
    cross = [to_world((0, v, RIB_Z - 1.9), TEAR + 4.5) for v in (-6.6, 0.0, 6.6)]
    local.append(cw.sweep(IBEAM, cross, "bronze", name="crossrib"))
    record_chain(cross, 1.1, east)
    p0 = to_world((0, -6.6, RIB_Z - 1.9), TEAR + 0.8)
    p1 = to_world((-2.5, rng.uniform(1.0, 5.0), RIB_Z - rng.uniform(7.0, 10.0)), TEAR + 0.8)
    local.append(cw.sweep(IBEAM, [p0.lerp(p1, f) for f in (0.0, 0.5, 1.0)], "bronze", name="hangingcross"))
    record_chain([p0, p1], 1.1, east)
    # a cable sagging between the outer rib tips, and rods hanging from the ribs and the slab edge
    ca, cb = tips[0], tips[3]
    sag = rng.uniform(4.0, 7.0)
    a.tube("bronze", [ca.lerp(cb, k / 12) - Vector((0, 0, sag * 4 * (k / 12) * (1 - k / 12))) for k in range(13)], 0.22, sides=5)
    for k in range(6):
        v = -6.0 + 12.0 * k / 5 + rng.uniform(-0.5, 0.5)
        length = rng.uniform(4.0, 13.0)
        x0 = TEAR + rng.uniform(0.5, 3.0)
        swing = rng.uniform(-1.2, 1.2)
        path = [to_world((swing * (d / length) ** 2, v + swing * 0.3 * (d / length), 58.0 - d), x0) for d in [length * i / 6 for i in range(7)]]
        a.tube("bronze", path, rng.uniform(0.16, 0.3), sides=5)
    rods(a, rng, jag, arch_end)
    scaffold(a, rng, east)
    if east:
        lantern(a, ends[(4.0, 8.3)], 6.1)
    else:
        crane(local, a)
    fallen_span(local, east)
    local += a.build("torn")
    parts += local


# ---------------------------------------------------------------- tower and gate


def gate(parts, x, height=10.0):
    """Two piers flanking the walkway joined by a pointed head: the base of the tower or of the gate pavilion."""
    local = []
    for s in (-1, 1):
        # vertex rows just clear of the base moulding and the head, which both bury the pier's own ends
        pier_plan = subdivide([(4.0, s * 6.8 - 2.2), (4.0, s * 6.8 + 2.2), (-4.0, s * 6.8 + 2.2), (-4.0, s * 6.8 - 2.2)], (2, 3, 2, 3))
        local.append(plan_prism(pier_plan, DECK_Z, DECK_Z + height, "alabaster", "gatepier", rows=(DECK_Z + 1.1, DECK_Z + height / 2, DECK_Z + height - 3.1)))
        local.append(cw.box((8.8, 5.0, 1.0), "alabaster_dark", at=(0, s * 6.8, DECK_Z + 0.5), bevel_width=0.2, segments=1))
    head = cw.prism(pointed_head(0.0, 4.6, 9.0, DECK_Z + height - 3.0, DECK_Z + height + 3.0, 1.3), 8.0, "alabaster", name="gatehead")
    local.append(cw.place(head, rot=(0, 0, 90)))
    local.append(cw.box((9.0, 18.4, 1.0), "alabaster_dark", at=(0, 0, DECK_Z + height + 3.4), bevel_width=0.25, segments=1))
    for p in local:
        put(p, x)
    parts += local
    return DECK_Z + height + 3.0


def oct_section(z, half):
    c = half * 0.28
    return [Vector(p) for p in ((half, -half + c, z), (half, half - c, z), (half - c, half, z), (-half + c, half, z),
                                (-half, half - c, z), (-half, -half + c, z), (-half + c, -half, z), (half - c, -half, z))]


def tower(parts, acc, x):
    """A slim beacon tower over the terminal pier: chamfered shaft with corner fins and glowing slits, a corbelled
    gallery, an open lantern and a spire that carries the armillary crown. Returns the crown height."""
    local = []
    z0 = gate(parts, x, height=11.0)
    z1 = 98.0
    profile = [(z0 - 0.5, 8.0), (z0 + 6.0, 7.2), (z1, 5.2)]

    def half_at(z):
        for (za, ha), (zb, hb) in zip(profile, profile[1:]):
            if z <= zb:
                return ha + (hb - ha) * max(0.0, (z - za) / (zb - za))
        return profile[-1][1]

    # vertex rows kept just clear of the base moulding, the bands and the corbels so the baked shading stays clean
    rows = [z0 - 0.5] + [z0 + dz for dz in (0.9, 3.5, 6.0, 7.2, 8.8, 11.0, 13.2, 15.2, 16.8, 19.0)] + [z1 - 2.0, z1]
    local.append(cw.loft([oct_section(z, half_at(z)) for z in rows], "alabaster", name="shaft"))
    local.append(cw.loft([oct_section(z0 - 1.5, 9.0), oct_section(z0 + 0.6, 9.0)], "alabaster_dark", name="shaftbase"))
    for zz in (z0 + 8.0, z0 + 16.0):
        h = half_at(zz) + 0.5
        local.append(cw.loft([oct_section(zz - 0.5, h), oct_section(zz + 0.5, h)], "alabaster_dark", name="shaftband"))
    for k in range(4):
        a = k * math.pi / 2 + math.pi / 4
        rad = Vector((math.cos(a), math.sin(a), 0))
        tang = Vector((-math.sin(a), math.cos(a), 0))
        rows = []
        for z, depth, w in ((z0, 3.0, 0.7), (z0 + 12.0, 2.4, 0.6), (z1 - 3.0, 0.9, 0.5)):
            base = rad * half_at(z) * 1.08
            rows.append([base - tang * w + Vector((0, 0, z)), base + tang * w + Vector((0, 0, z)),
                         base + rad * depth + tang * w + Vector((0, 0, z)), base + rad * depth - tang * w + Vector((0, 0, z))])
        local.append(cw.loft(rows, "alabaster", name="fin"))
        # tall glowing slits on the faces between the fins
        fa = k * math.pi / 2
        n = Vector((math.cos(fa), math.sin(fa), 0))
        for zz, h in ((z0 + 4.5, 6.0), (z0 + 12.0, 6.0), (z0 + 18.5, 4.0)):
            size = (0.5, 1.3, h) if k % 2 == 0 else (1.3, 0.5, h)
            acc.box("glow", to_world(tuple(n * (half_at(zz) + 0.1) + Vector((0, 0, zz))), x), size, yaw=heading(x))
            acc.box("bronze", to_world(tuple(n * (half_at(zz + h / 2) + 0.2) + Vector((0, 0, zz + h / 2 + 0.4))), x),
                    (0.9, 2.2, 0.5) if k % 2 == 0 else (2.2, 0.9, 0.5), yaw=heading(x))
    # corbelled gallery
    g = z1
    local.append(cw.loft([oct_section(g - 0.2, 5.4), oct_section(g + 1.2, 7.6), oct_section(g + 2.0, 7.6)], "alabaster_dark", name="gallery"))
    for k in range(16):
        a = TAU * k / 16
        acc.box("alabaster_dark", to_world((math.cos(a) * 5.7, math.sin(a) * 5.7, g - 0.8), x), (1.1, 1.1, 1.8), yaw=a + heading(x), taper=1.3)
    for k in range(24):
        a = TAU * k / 24
        acc.box("alabaster", to_world((math.cos(a) * 6.9, math.sin(a) * 6.9, g + 2.5), x), (0.35, 0.35, 1.0), skip_bottom=True)
    local.append(cw.place(cw.ring(6.9, [(0.3, -0.18), (0.3, 0.18), (-0.3, 0.18), (-0.3, -0.18)], "alabaster", segments=24, name="galrail"), at=(0, 0, g + 3.15)))
    # open lantern
    l0, l1 = g + 2.0, g + 8.0
    for k in range(8):
        a = TAU * k / 8 + TAU / 16
        local.append(cw.place(cw.lathe([(0.55, l0), (0.42, l0 + 0.8), (0.38, l1 - 0.8), (0.6, l1)], "alabaster", segments=8), at=(math.cos(a) * 4.4, math.sin(a) * 4.4, 0)))
    local.append(cw.lathe([(0, l0), (2.4, l0), (2.4, l0 + 0.4), (1.6, l0 + 1.2), (0, l0 + 1.2)], "bronze", segments=12))
    core = cw.crystal(2.0, l1 - l0 - 2.0, sides=8, jitter=0.0, name="lanterncore")
    local.append(cw.place(core, at=(0, 0, l0 + 1.1)))
    local.append(cw.lathe([(0, l1), (5.6, l1), (5.6, l1 + 0.8), (4.4, l1 + 1.6), (2.6, l1 + 3.0), (1.2, l1 + 4.0), (0.9, l1 + 5.0), (0, l1 + 5.0)], "bronze", segments=24))
    crown_z = l1 + 11.5
    local.append(cw.lathe([(1.0, l1 + 4.8), (0.7, crown_z - 3.0), (0.55, crown_z + 4.0), (0.25, crown_z + 6.5), (0, crown_z + 7.5)], "brass", segments=10))
    local.append(cw.place(cw.crystal(1.5, 4.4, sides=6, jitter=0.0, name="crownjewel"), at=(0, 0, crown_z - 2.2)))
    for p in local:
        put(p, x)
    parts += local
    return crown_z


def gate_pavilion(parts, x):
    """The -X terminal: a gate with a small dome and finial over the walkway."""
    top = gate(parts, x, height=9.0)
    local = [cw.box((9.0, 9.0, 3.0), "alabaster", at=(0, 0, top + 2.4), bevel_width=0.3, segments=1),
             cw.lathe([(4.2, top + 3.8), (4.3, top + 4.6), (3.8, top + 6.4), (2.6, top + 8.0), (1.0, top + 9.0), (0.5, top + 11.0), (0, top + 12.0)], "bronze", segments=20)]
    for p in local:
        put(p, x)
    parts += local


def armillary():
    """The bronze armillary crown, modelled about its own centre: an equator ring with ticks, two inclined meridians
    and a tropic. Turning about local Z it stays clear of the spire, the jewel and the lantern roof."""
    parts = []
    eq = cw.ring(7.6, full_loop([(0.6, 0.0), (0.6, 0.35), (0.35, 0.6), (-0.35, 0.6), (-0.6, 0.35), (-0.6, 0.0)]), "bronze", segments=48, name="eq")
    parts.append(eq)
    band = lambda w, t: [(w, -t), (w, t), (-w, t), (-w, -t)]
    for tilt, yaw, rad in ((64, 0, 6.6), (-64, 90, 5.8)):
        parts.append(cw.place(cw.ring(rad, band(0.4, 0.35), "brass", segments=40, name="meridian"), rot=(tilt, 0, yaw)))
    parts.append(cw.place(cw.ring(4.6, band(0.35, 0.3), "bronze", segments=32, name="tropic"), rot=(23, 0, 45)))
    acc = Acc()
    for k in range(36):
        a = TAU * k / 36
        acc.box("brass", (math.cos(a) * 8.3, math.sin(a) * 8.3, 0), (0.8 if k % 3 == 0 else 0.45, 0.25, 0.5), yaw=a)
    for k in range(4):
        a = TAU * k / 4 + 0.4
        acc.box("glow", (math.cos(a) * 7.6, math.sin(a) * 7.6, 0.75), (0.9, 0.9, 0.5), yaw=a)
    parts += acc.build("armillary")
    return parts


# ---------------------------------------------------------------- colliders

# Filled while the model is built: each sea gate's upper courses and parapet runs (keyed by its broken corner), where
# each lost arch breaks off (keyed by east), and the fallen masonry: (centre, size, turn, east) before the west mirror.
GATE_COURSES = {-1: [], 1: []}
GATE_PARAPETS = {-1: [], 1: []}
BREAKS = {}
RUBBLE = []
CHAINS = []


def record_chain(points, radius, east):
    """Keep capsules from point to point along a bronze member (bridge frame, before the west mirror)."""
    CHAINS.extend((Vector(a), Vector(b), radius, east) for a, b in zip(points, points[1:]))


def record_rubble(objs, turn, x, east, placed=True):
    """Keep the box, turned as the pieces are, that holds fallen pieces; `placed` once they stand at station x."""
    rot = Matrix.Rotation(heading(x), 3, "Z") @ Euler([math.radians(a) for a in turn]).to_matrix()
    frame = rot if placed else Matrix.Rotation(-heading(x), 3, "Z") @ rot
    local = frame.transposed()
    pts = [local @ v.co for obj in objs for v in obj.data.vertices]
    lo = Vector([min(p[i] for p in pts) for i in range(3)])
    hi = Vector([max(p[i] for p in pts) for i in range(3)])
    centre = frame @ ((lo + hi) / 2)
    RUBBLE.append((centre if placed else to_world(centre, x), hi - lo, rot, east))


def collide_local(x, u, v, z0, z1, half_u, half_v, sign=1, turn=0.0):
    """A box in the station frame at x (mirrored by `sign`), spanning z0..z1, turned `turn` radians in that frame."""
    xs = sign * x
    c = to_world((sign * u, v, (z0 + z1) / 2), xs)
    cw.collide_box(tuple(c), (2 * half_u, 2 * half_v, z1 - z0), yaw=math.degrees(heading(xs) + sign * turn))


def collide_turned(centre, size, rot, sign):
    """A box at a bridge-frame centre, turned by `rot`, mirrored by `sign`."""
    if sign < 0:
        rot = Matrix.Diagonal((-1.0, 1.0, 1.0)) @ rot
    cw.collide_box(tuple(collide_point(centre, sign)), size, rotation=rot)


def collide_point(p, sign):
    return Vector((sign * p.x, p.y, p.z))


def collide_plan(poly, x, z0, z1, sign, strips):
    """A plan polygon [(u, v)] in the station frame at x, from z0 to z1, as `strips` boxes across u, each as wide in v
    as the polygon is at the strip's middle."""
    u0, u1 = min(p[0] for p in poly), max(p[0] for p in poly)
    w = (u1 - u0) / strips
    for k in range(strips):
        um = u0 + w * (k + 0.5)
        vs = [va + (vb - va) * (um - ua) / (ub - ua) for (ua, va), (ub, vb) in zip(poly, poly[1:] + poly[:1])
              if ua != ub and min(ua, ub) <= um <= max(ua, ub)]
        collide_local(x, um, (min(vs) + max(vs)) / 2, z0, z1, w / 2, (max(vs) - min(vs)) / 2, sign)


def collide_pier(x, sign):
    """Starling and shaft by their cutwater plans, the buttress fins in two set-backs and the refuges at the deck."""
    collide_plan(cutwater_plan(PIER_HALF + 1.6, 9.0, 8.0), x, SEABED, 4.45, sign, 6)
    collide_plan(cutwater_plan(PIER_HALF, 9.0, 4.0), x, 4.45, SPRING + 0.6, sign, 4)
    for s in (-1, 1):
        for z0, z1, d in ((SPRING - 1.0, 30.0, 4.7), (30.0, GALLERY_TOP, 3.1)):
            collide_local(x, 0.0, s * (6.0 + WALL + d) / 2, z0, z1, 3.2, (WALL + d - 6.0) / 2, sign)
        collide_local(x, 0.0, s * 10.2, 58.0, 63.9, 3.6, 2.2, sign)


def half_open(z):
    """Half-width of an arch opening at height z, from the span middle; nothing above the crown."""
    return max(0.0, math.sqrt(max(0.0, ARCH_R**2 - (z - SPRING) ** 2)) - ARCH_D)


def span_bands(top, cuts=()):
    """Heights splitting springing..`top` into bands short enough that an edge set at the middle of the opening's
    width over the band stays within 0.9 m of the intrados; split also at `cuts`."""
    zs = [SPRING]
    while zs[-1] < CROWN - 1e-6:
        z0 = z1 = zs[-1]
        while z1 < CROWN - 1e-6:
            z = min(z1 + 0.1, CROWN)
            um = (half_open(z0) + half_open(z)) / 2
            if max(abs(math.hypot(um + ARCH_D, h - SPRING) - ARCH_R) for h in (z0, z)) > 0.9 and z1 > z0:
                break
            z1 = z
        zs.append(z1)
    zs = sorted(set(zs + [z for z in cuts if SPRING < z < top] + [top]))
    return list(zip(zs, zs[1:]))


def collide_span(x1, x2, sign, broken=None):
    """An arch ring and its spandrel as horizontal bands, each from just over the opening to the pier centreline: up to
    the crown, or for a lost arch up to the string course, following its torn edge."""
    a, b = station(sign * x1)[0], station(sign * x2)[0]
    yaw = math.degrees(math.atan2(b.y - a.y, b.x - a.x))
    half = (x2 - x1) / 2

    def box(u0, u1, z0, z1):
        c = span_world(((u0 + u1) / 2, 0.0, (z0 + z1) / 2), sign * x1, sign * x2)
        cw.collide_box(tuple(c), (u1 - u0, 2 * WALL + 1.0, z1 - z0), yaw=yaw)

    if broken is None:
        for z0, z1 in span_bands(CROWN):
            u = (half_open(z0) + half_open(z1)) / 2
            box(u, half, z0, z1)
            box(-half, -u, z0, z1)
        c = span_world((0.0, 0.0, CROWN + 1.4), sign * x1, sign * x2)
        cw.collide_box(tuple(c), (2.8, 18.2, 4.2), yaw=yaw)
        return
    cut, jag = broken
    end_z = jag[-1][1]
    for z0, z1 in span_bands(STRING_Z, [end_z + k * (STRING_Z - end_z) / 3 for k in range(3)]):
        zm = (z0 + z1) / 2
        box(max((half_open(z0) + half_open(z1)) / 2, cut if zm < end_z else interp_u(jag, zm)), half, z0, z1)


def collide_sea_gate(sign, broken):
    """The battered bastion in bands by its plan, its upper courses as they broke, the parapet runs, the frontispiece
    with its cap, portal, niches and balcony, the buttresses by their set-offs, the water stair and the gate over the
    walkway, its head kept clear up to where the pointed opening narrows below a hull."""
    for z0, z1 in ((SEABED, 12.0), (12.0, 26.0), (26.0, 44.0)):
        collide_plan(bastion_corners((max(z0, 0.0) + z1) / 2), END, z0, z1, sign, 6)
    corner = 1 if broken > 0 else 0
    courses = GATE_COURSES[broken]
    for pair in (courses[k:k + 2] for k in range(0, len(courses), 2)):
        z0, z1 = pair[0][0], pair[-1][1]
        poly = bastion_corners((z0 + z1) / 2)
        bites = [c[2] for c in pair if c[2]]
        if bites:
            cut_a, cut_b = (sum(b[i] for b in bites) / len(bites) for i in range(2))
            notch = tuple(sum(b[2][i] for b in bites) / len(bites) for i in range(2))
            poly = chopped(poly, corner, cut_a, cut_b, notch)
        collide_plan(poly, END, z0, z1, sign, 6)
    for c, turn, length in GATE_PARAPETS[broken]:
        collide_local(END, c.x, c.y, DECK_Z - 1.5, DECK_Z + 1.55, length / 2, 0.45, sign, turn)
    for u0, u1, half, z0, z1 in ((9.0, FRONT, FRONT_HALF, SEABED, FRONT_TOP - 0.2), (9.0, FRONT + 0.8, FRONT_HALF + 0.5, FRONT_TOP - 0.2, 48.0),
                                 (9.0, 12.0, FRONT_HALF + 0.5, 48.0, FRONT_TOP + 2.4), (FRONT, FRONT + 1.5, 3.1, DOOR_Z, DOOR_Z + 7.5),
                                 (FRONT, FRONT + 2.0, 6.9, 20.8, 28.9), (FRONT, FRONT + 3.0, 3.85, 30.6, 33.4), (FRONT - 0.5, FRONT + 3.6, 2.6, SEABED, DOOR_Z)):
        collide_local(END, (u0 + u1) / 2, 0.0, z0, z1, (u1 - u0) / 2, half, sign)
    for s in (-1, 1):
        for z0, z1, d in ((SEABED, 14.3, 5.45), (14.3, 28.3, 3.25), (28.3, 41.0, 1.4), (41.0, 45.0, -0.2)):
            w = 1.75 - 0.4 * max(0.0, z0 + z1) / 90.0
            collide_local(END, (9.0 + FRONT + d) / 2, s * BUTTRESS_V, z0, z1, (FRONT + d - 9.0) / 2, w, sign)
    # the water stair, a slab under its treads and cheeks from the landing down into the sea
    land, slope = FRONT + 3.6, math.atan2(0.24, 0.42)
    top = Vector((land - 0.2, 0.0, DOOR_Z + 1.3))
    run = Vector((math.cos(slope), 0.0, -math.sin(slope))) * ((DOOR_Z + 3.3) / math.sin(slope))
    tilt = Matrix.Rotation(slope, 3, "Y")
    centre = top + run / 2 - tilt @ Vector((0.0, 0.0, 1.5))
    collide_turned(to_world(centre, END), (run.length, 3.8, 3.0), Matrix.Rotation(heading(END), 3, "Z") @ tilt, sign)
    height = 11.0 if sign > 0 else 9.0
    top_z = DECK_Z + height + 3.9
    for s in (-1, 1):
        collide_local(END, 0.0, s * 6.8, DECK_Z, top_z, 4.4, 2.5, sign)
    collide_local(END, 0.0, 0.0, DECK_Z + height + 1.5, top_z, 4.5, 4.3, sign)


def collide_kiosk(x, s):
    """A domed kiosk on a refuge: its piers are too close for a hull to pass between, so one box and the dome."""
    collide_local(x, 0.0, s * 10.0, 62.5, 68.1, 2.6, 2.6)
    cw.collide_cone(tuple(to_world((0, s * 10.0, 68.1), x)), tuple(to_world((0, s * 10.0, 72.8), x)), 2.5, 0.35)


def collide_tower(crown_z):
    """The beacon tower: chamfered shaft and its four fins, corbelled gallery, open lantern, roof, spire and jewel, and
    the armillary: its equator ring is round, so the spin moves nothing; its tilted rings ride the spin."""
    def at(u, v, z):
        return tuple(to_world((u, v, z), END))

    z0, z1 = DECK_Z + 14.0, 98.0
    cw.collide_drum(at(0, 0, z0 - 0.45), (0, 0, 1), 9.8, 1.05)
    cw.collide_drum(at(0, 0, z0 + 3.55), (0, 0, 1), 8.7, 2.95)
    cw.collide_cone(at(0, 0, z0 + 8.0), at(0, 0, z1), 7.85, 5.8)
    for k in range(4):
        a = k * math.pi / 2 + math.pi / 4
        c, s = math.cos(a), math.sin(a)
        cw.collide_cone(at(c * 10.1, s * 10.1, z0), at(c * 6.5, s * 6.5, z1 - 3.0), 1.5, 0.5)
    cw.collide_drum(at(0, 0, z1 + 1.6), (0, 0, 1), 8.5, 1.8)
    cw.collide_drum(at(0, 0, z1 + 5.4), (0, 0, 1), 5.0, 3.4)
    for z, r in ((z1 + 8.7, 5.4), (z1 + 10.0, 3.9), (z1 + 11.2, 2.4), (z1 + 12.4, 1.1)):
        cw.collide_drum(at(0, 0, z), (0, 0, 1), r, 0.7)
    cw.collide_cone(at(0, 0, z1 + 12.8), at(0, 0, crown_z + 7.0), 1.0, 0.2)
    cw.collide_capsule(at(0, 0, crown_z - 1.5), at(0, 0, crown_z + 1.5), 1.5)
    cw.collide_ring(at(0, 0, crown_z), (0, 0, 1), 7.7, 0.9)
    for tilt, yaw, radius, r in ((64, 0, 6.6, 0.55), (-64, 90, 5.8, 0.55), (23, 45, 4.6, 0.45)):
        axis = Matrix.Rotation(math.radians(yaw), 3, "Z") @ Matrix.Rotation(math.radians(tilt), 3, "X") @ Vector((0, 0, 1))
        cw.collide_ring((0, 0, 0), tuple(axis), radius, r, mover="spin_beacon")


def gate_pavilion_colliders():
    """The -X terminal's pavilion over its gate: the block and the dome in two courses."""
    top = DECK_Z + 12.0

    def at(z):
        return tuple(to_world((0, 0, z), -END))

    collide_local(-END, 0.0, 0.0, top + 0.9, top + 3.9, 4.5, 4.5)
    cw.collide_cone(at(top + 3.8), at(top + 8.0), 4.3, 2.6)
    cw.collide_cone(at(top + 8.0), at(top + 11.5), 2.6, 0.3)


def colliders(crown_z):
    """Every structure from the shapes that built it: piers and sea gates by their plans, each arch's ring and spandrel
    in bands that follow the intrados, the deck as a wall and a slab per run, balustrades, lamps and kiosks, the tower,
    the fallen masonry, the scaffold under each torn end and the west crane with the keystone it holds. Every opening a
    skiff fits through stays clear."""
    sag = 68.0**2 / (8 * PLAN_R)
    for sign, east in ((1, True), (-1, False)):
        cut = BREAKS[east][0]
        for x in PIERS:
            collide_pier(x, sign)
        collide_span(PIERS[0], PIERS[1], sign)
        collide_span(PIERS[1], END, sign)
        collide_span(0.0, PIERS[0], sign, BREAKS[east])
        collide_sea_gate(sign, -1 if east else 1)
        for a, b, wall_from, wall_z in ((TEAR + 1.0, PIERS[0], PIERS[0] / 2 + cut - 1.5, STRING_Z), (PIERS[0], PIERS[1], PIERS[0], CROWN),
                                        (PIERS[1], END - 9.0, PIERS[1], CROWN)):
            for z0, z1, half in ((wall_z, STRING_Z + 0.6, WALL + 0.6), (STRING_Z + 0.6, 58.3, GALLERY + 0.1)):
                collide_local((wall_from + b) / 2, 0.0, 0.0, z0, z1, (b - wall_from) / 2, half, sign)
            collide_local((a + b) / 2, 0.0, 0.0, 58.3, DECK_Z, (b - a) / 2, 8.3, sign)
        for a, b in ((DECK_START, PIERS[0]), (PIERS[0], PIERS[1]), (PIERS[1], END - 9.0)):
            for s in (-1, 1):
                collide_local((a + b) / 2, 0.0, s * 7.5 + sag / 2, DECK_Z, 63.85, (b - a) / 2, 0.55 + sag / 2, sign)
        for x in lamp_stations(DECK_START, END - 9.0):
            for s in (-1, 1):
                cw.collide_capsule(*(tuple(collide_point(to_world((0, s * 7.5, z), x), sign)) for z in (63.6, 69.6)), 0.8)
        low = min(z for z in (54.0, 49.4, 44.8, 40.2, 35.6, 31.0) if z >= SCAFFOLD_FOOT[east] - 0.1)
        collide_local(sum(SCAFFOLD) / 2, 0.0, 0.0, low - 2.6, RIB_Z - 0.6, (SCAFFOLD[1] - SCAFFOLD[0]) / 2 + 0.6, 6.9, sign)
    for centre, size, rot, east in RUBBLE:
        collide_turned(centre, size, rot, 1 if east else -1)
    for x, s in ((PIERS[1], 1), (-PIERS[1], -1), (-PIERS[0], 1)):
        collide_kiosk(x, s)
    gate_pavilion_colliders()
    collide_tower(crown_z)
    xm, vm = CRANE
    mast = to_world((0, vm, DECK_Z), xm)
    tip = Vector(CRANE_TIP)
    tip = to_world((tip.x - xm, tip.y, tip.z), xm)
    for a, b, r in ((mast, mast + Vector((0, 0, 16.0)), 1.6), (to_world((-0.9, vm, DECK_Z + 7.5), xm), tip, 1.3)):
        cw.collide_capsule(tuple(collide_point(a, -1)), tuple(collide_point(b, -1)), r)
    for a, b, r, east in CHAINS:
        sign = 1 if east else -1
        cw.collide_capsule(tuple(collide_point(a, sign)), tuple(collide_point(b, sign)), r)


def stain_tide(obj):
    """Darken the baked shading below the old tide line, where the sea has stained the stone, and most of all in the
    band of weed the water keeps wet."""
    attr = obj.data.color_attributes["shade"]
    colour = np.empty(len(obj.data.vertices) * 4, dtype=np.float32)
    attr.data.foreach_get("color", colour)
    z = np.empty(len(obj.data.vertices) * 3, dtype=np.float32)
    obj.data.vertices.foreach_get("co", z)
    colour[0::4] *= 0.6 + 0.4 * np.clip((z[2::3] - TIDE) / 0.4, 0.0, 1.0)
    colour[0::4] *= 1.0 - 0.3 * np.clip(1.0 - np.abs(z[2::3] - 0.25) / 0.55, 0.0, 1.0)
    attr.data.foreach_set("color", colour)


# ---------------------------------------------------------------- assembly


cw.reset(seed=31)
regular = []
acc = Acc()
for x in PIERS:
    pier(regular, x)
    roundel(regular, x)
span(regular, PIERS[0], PIERS[1])
span(regular, PIERS[1], END)
deck(regular, acc, DECK_START, END - 9.0)
regular += acc.build("detail")
mirrored = [cw.copy(o, scale=(-1, 1, 1)) for o in regular]
gates = [put(p, END) for p in sea_gate(random.Random(5), broken=-1)]
gates += [cw.place(put(p, END), scale=(-1, 1, 1)) for p in sea_gate(random.Random(9), broken=1)]


def broken_half(rng, east):
    """The surviving half of the lost middle span plus the torn end, modelled on the +X side."""
    parts = []
    x_break = 46.0 + rng.uniform(-1.5, 1.5)
    jag, arch_end = span(parts, 0.0, PIERS[0], broken_from=x_break - PIERS[0] / 2, rng=rng)
    BREAKS[east] = (x_break - PIERS[0] / 2, jag)
    torn_end(parts, rng, east, jag, arch_end)
    return parts, x_break


broken_r, break_r = broken_half(random.Random(31), east=True)
broken_l, break_l = broken_half(random.Random(77), east=False)
for o in broken_l:
    cw.place(o, scale=(-1, 1, 1))

unique = []
acc = Acc()
crown_z = tower(unique, acc, END)
gate_pavilion(unique, -END)
pavilion(unique, PIERS[1], 1)
pavilion(unique, -PIERS[1], -1)
pavilion(unique, -PIERS[0], 1)
unique += acc.build("towerdetail")

# join before finishing: one bake over one mesh per node is far quicker than over hundreds of parts
crown_at = to_world((0.0, 0.0, crown_z), END)
beacon = cw.join(armillary(), "spin_beacon")
cw.finish([beacon], max_edge=4.0, ao_distance=4.0, floor=None)
beacon.hide_render = True
bridge = cw.join(regular + mirrored + gates + broken_r + broken_l + unique, "wayfinder_bridge")
cw.finish([bridge], max_edge=16.0, ao_distance=9.0, floor=None)
stain_tide(bridge)
beacon.hide_render = False
beacon.location = crown_at
cw.spin(beacon, 0.25)
cw.socket("beacon", tuple(crown_at))
colliders(crown_z)
print(f"INFO tower crown z={crown_z:.1f} at {tuple(round(c, 1) for c in crown_at)}; arch breaks at x={break_r:.1f}, {-break_l:.1f}")
cw.export("r1-wayfinder-bridge")
