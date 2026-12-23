"""Realm 1, The Glass Meridian: the wayfinder bridge.

A curved viaduct on tall alabaster piers and pointed arches, its deck 62 m above the water. The middle span is
gone: two torn ends face each other across a 70 m gap centred on the origin, showing bronze ribs and hanging
reinforcement. A slim beacon tower with a bronze armillary crown (`spin_beacon`) stands over the +X terminal
pier; a gate pavilion closes the -X end.

Plan: the chord runs along X and the deck bows gently toward -Y at the middle (+Y at the ends).
"""

import math
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import cwlib as cw  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

TAU = cw.TAU
UP = Vector((0, 0, 1))
PLAN_R = 1100.0  # plan radius of the deck centreline
PIERS = (68.0, 136.0)  # pier stations on each side; the terminal pier stands at END
END = 204.0
TIP = 210.0  # outer face of the terminal abutment
TEAR = 35.0  # deck torn back to |x| = TEAR
SPRING, CROWN = 12.0, 46.0  # pointed arch springing and crown heights
HALF_OPEN = 29.0  # half the clear span between pier faces
PIER_HALF = 5.0  # pier half-length along the bridge
ARCH_D = ((CROWN - SPRING) ** 2 - HALF_OPEN**2) / (2 * HALF_OPEN)  # each arc's centre sits this far past the middle
ARCH_R = HALF_OPEN + ARCH_D
RING_DEPTH = 3.2  # archivolt depth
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


def arch_z(u, offset=0.0):
    r = ARCH_R + offset
    return SPRING + math.sqrt(max(0.0, r * r - (abs(u) + ARCH_D) ** 2))


# ---------------------------------------------------------------- piers


def plan_prism(poly, z0, z1, mat, name, shrink=1.0, rows=()):
    """Extrude a plan polygon [(u, v)] from z0 to z1; `shrink` scales the top face. `rows` adds rings of vertices at
    those heights, placed clear of the bands that clasp the shaft so the baked shading has clean rows to live on."""
    n = len(poly)
    levels = [z0] + sorted(z for z in rows if z0 < z < z1) + [z1]
    verts = []
    for z in levels:
        k = 1.0 + (shrink - 1.0) * (z - z0) / (z1 - z0)
        verts += [(u * k, v * k, z) for u, v in poly]
    top = (len(levels) - 1) * n
    faces = [tuple(reversed(range(n))), tuple(range(top, top + n))]
    faces += cw.grid_faces(len(levels), n, wrap_cols=True)
    obj = cw.mesh(verts, faces, mat, name)
    cw.weld(obj)
    return obj


def cutwater_plan(hu, hv, nose):
    """A pier plan: rectangle with pointed cutwaters on +-v."""
    return [(hu, -hv), (hu, hv), (0.0, hv + nose), (-hu, hv), (-hu, -hv), (0.0, -hv - nose)]


def pointed_outline(half, base, spring, rise):
    """Outline (u, z) of a pointed opening or panel: jambs from `base` to `spring` under a two-centred head."""
    r = half * rise
    reach = math.acos((r - half) / r)
    arc = [(half - r + r * math.cos(reach * i / 6), spring + r * math.sin(reach * i / 6)) for i in range(7)]
    return [(half, base)] + arc + [(-u, z) for u, z in reversed(arc[:-1])] + [(-half, base)]


def pier(parts, acc, x, terminal=False):
    """Stepped footing, cutwater shaft to the springing, buttresses climbing both faces to refuges at deck level,
    a water door with its landing and steps, slit windows and string courses."""
    hu = 9.0 if terminal else PIER_HALF
    local = []
    local.append(plan_prism(cutwater_plan(hu + 3.5, 12.5, 5.0), SEABED - 1.0, -7.0, "basalt", "footing"))
    local.append(plan_prism(cutwater_plan(hu + 1.8, 10.5, 4.5), -7.0, -0.6, "alabaster_dark", "footing2", shrink=0.98))
    local.append(plan_prism(cutwater_plan(hu, 9.0, 4.0), -0.8, SPRING + 0.2, "alabaster", "pier", rows=(1.7, 4.5, 7.5, SPRING - 0.9)))
    # impost band at the springing
    local.append(plan_prism(cutwater_plan(hu + 0.6, 9.6, 4.2), SPRING - 0.6, SPRING + 0.6, "alabaster_dark", "impost"))
    # tide course: a bronze band at the waterline
    local.append(plan_prism(cutwater_plan(hu + 0.35, 9.35, 4.1), -0.4, 1.4, "bronze", "tideband"))
    if terminal:
        local.append(plan_prism(cutwater_plan(hu, 9.0, 4.0), SPRING, GALLERY_TOP, "alabaster", "terminal",
                                rows=(SPRING + 0.9, 16.5, 21.7, 23.4, 27.0, 31.7, 33.4, 38.0, 44.0, 49.8, 51.5, 55.0)))
        for zz in (STRING_Z - 0.5, 32.0, 22.0):
            local.append(plan_prism(cutwater_plan(hu + 0.6, 9.6, 4.2), zz, zz + 1.1, "alabaster_dark", "tband"))
        # the end face: a tall blind arch with a dark panel, glowing slits and an oculus over a great water door
        def face_prism(outline, mat, u0, u1):
            obj = cw.prism(outline, u1 - u0, mat, name="endface")
            return cw.place(obj, at=((u0 + u1) / 2, 0, 0), rot=(0, 0, 90))

        local.append(face_prism(pointed_outline(5.6, 14.0, 40.0, 1.25), "alabaster_dark", hu - 0.5, hu + 0.3))
        local.append(face_prism(pointed_outline(4.4, 15.0, 40.0, 1.25), "basalt", hu - 0.5, hu + 0.85))
        for zz in (19.0, 26.0, 33.0):
            acc.box("glow", to_world((hu + 0.95, 0, zz), x), (0.4, 0.8, 4.6), yaw=heading(x))
            acc.box("bronze", to_world((hu + 1.15, 0, zz - 2.6), x), (0.8, 2.0, 0.45), yaw=heading(x))
        for obj, depth in ((cw.ring(2.1, [(0.4, -0.35), (0.4, 0.35), (-0.4, 0.35), (-0.4, -0.35)], "bronze", segments=20, name="endroundel"), hu + 1.2),
                           (cw.lathe([(0, -0.15), (1.8, -0.15), (1.8, 0.15), (0, 0.15)], "glow", segments=20, name="endoculus"), hu + 1.05)):
            cw.place(obj, rot=(0, 90, 0))
            local.append(cw.place(obj, at=(depth, 0, 42.0)))
        local.append(face_prism(pointed_outline(3.2, 0.9, 8.5, 1.3), "alabaster_dark", hu - 0.5, hu + 0.6))
        local.append(face_prism(pointed_outline(2.3, 1.2, 8.0, 1.3), "bronze", hu - 0.5, hu + 0.9))
        acc.box("alabaster_dark", to_world((hu + 2.2, 0, 0.9), x), (3.2, 8.0, 0.6), yaw=heading(x))
        for k in range(5):
            acc.box("alabaster_dark", to_world((hu + 4.2 + 0.6 * k, 0, 0.6 - 0.3 * k), x), (0.7, 5.0, 0.3), yaw=heading(x))
    for s in (-1, 1):
        # buttress: a tapering fin on the cutwater rising to the deck (the terminal's own shaft stands in for it)
        def depth(z):
            return 5.4 + (4.0 - 5.4) * (z - SPRING + 1.0) / (31.0 - SPRING) if z <= 30.0 else 4.0 + (2.2 - 4.0) * (z - 30.0) / (GALLERY_TOP - 30.2)

        def sec(z, d):
            return [(-3.2, s * 6.0, z), (3.2, s * 6.0, z), (3.2, s * (WALL + d), z), (-3.2, s * (WALL + d), z)]

        if not terminal:
            local.append(cw.loft([sec(z, depth(z)) for z in (SPRING - 1.0, 16.0, 22.0, 29.2, 30.8, 36.0, 43.0, 49.8, 51.4, GALLERY_TOP - 0.2)],
                                 "alabaster", name="buttress"))
            for zz, d in ((30.0, 4.3), (STRING_Z, 2.9)):
                local.append(cw.box((7.2, 1.2, 1.0), "alabaster_dark", at=(0, s * (WALL + d - 0.3), zz), bevel_width=0.2, segments=1))
            # slit windows climbing the buttress face
            for zz in (19.0, 24.5, 36.0, 41.5):
                d = depth(zz)
                acc.box("glow", to_world((0, s * (WALL + d + 0.05), zz), x), (0.7, 0.6, 3.6), yaw=heading(x))
                acc.box("bronze", to_world((0, s * (WALL + d + 0.15), zz + 2.2), x), (1.6, 0.8, 0.5), yaw=heading(x))
        # refuge: a rounded balcony at deck level
        ref = cw.lathe([(0, 58.0), (3.4, 58.0), (4.2, 59.6), (4.4, 61.4), (4.0, 61.6), (4.0, 62.5), (0, 62.5)], "alabaster",
                       segments=16, arc=(0.0, math.pi), closed=True, name="refuge")
        cw.place(ref, at=(0, s * 8.0, 0), rot=(0, 0, 0 if s > 0 else 180))
        local.append(ref)
        for k in range(9):
            a = math.pi * k / 8
            acc.box("alabaster", to_world((3.6 * math.cos(a), s * (8.0 + 3.6 * math.sin(a)), 63.0), x), (0.4, 0.4, 1.0), skip_bottom=True)
        rail = [to_world((3.6 * math.cos(math.pi * k / 10), s * (8.0 + 3.6 * math.sin(math.pi * k / 10)), 63.6), x) for k in range(11)]
        acc.tube("alabaster_dark", rail, 0.25, sides=4)
        # water door with a landing and steps down to the tide
        for side_u in (-1, 1):
            if terminal and side_u > 0:
                continue
            face_u = side_u * hu
            acc.box("alabaster_dark", to_world((face_u + side_u * 0.35, s * 4.5, 3.6), x), (0.7, 3.8, 5.6), yaw=heading(x))
            acc.box("bronze", to_world((face_u + side_u * 0.6, s * 4.5, 3.2), x), (0.5, 2.4, 3.8), yaw=heading(x))
            acc.box("alabaster_dark", to_world((face_u + side_u * 1.6, s * 4.5, 0.9), x), (3.2, 6.0, 0.6), yaw=heading(x))
            for k in range(4):
                acc.box("alabaster_dark", to_world((face_u + side_u * (3.6 + 0.6 * k), s * 4.5, 0.6 - 0.3 * k), x), (0.7, 3.0, 0.3), yaw=heading(x))
    for p in local:
        put(p, x)
    parts += local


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
    hood_sec = [(RING_DEPTH - 0.4, -0.6), (RING_DEPTH + 1.0, -0.6), (RING_DEPTH + 1.0, 0.6), (RING_DEPTH - 0.4, 0.6)]
    rib_sec = [(-0.5, -0.45), (0.1, -0.45), (0.1, 0.45), (-0.5, 0.45)]
    for side in ((-1, 1) if broken_from is None else (1,)):
        pts = arch_half(0.0, side, n=22)
        if broken_from is not None:
            pts = [p for p in pts if p[0] >= broken_from]
        flip = (lambda sec: [(-x, y) for x, y in sec]) if side > 0 else (lambda sec: sec)
        local.append(cw.sweep(flip(ring_sec), [Vector((u, 0, z)) for u, z in pts], "alabaster", up=(0, 1, 0), name="archivolt"))
        for v in (-1, 1):
            local.append(cw.sweep(flip(hood_sec), [Vector((u, v * (WALL + 0.4), z)) for u, z in pts], "alabaster_dark", up=(0, 1, 0), name="hood"))
            # soffit ribs under the barrel
            local.append(cw.sweep(flip(rib_sec), [Vector((u, v * 3.4, z)) for u, z in pts], "alabaster_dark", up=(0, 1, 0), name="soffitrib"))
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


def roundel(parts, acc, x):
    """Bronze-ringed glowing oculi in the spandrel wedges either side of each buttress, with a cusped alabaster
    frame and a sill."""
    for s in (-1, 1):
        for du in (-8.3, 8.3):
            objs = (cw.ring(3.5, [(0.5, -0.3), (0.5, 0.3), (-0.5, 0.3), (-0.5, -0.3)], "alabaster_dark", segments=24, name="roundelframe"),
                    cw.ring(2.9, [(0.45, -0.4), (0.45, 0.4), (-0.45, 0.4), (-0.45, -0.4)], "bronze", segments=24, name="roundel"),
                    cw.lathe([(0, -0.15), (2.5, -0.15), (2.5, 0.15), (0, 0.15)], "glow", segments=24, name="oculus"))
            for obj, depth in zip(objs, (WALL + 0.1, WALL + 0.45, WALL + 0.12)):
                cw.place(obj, rot=(90, 0, 0))
                cw.place(obj, at=(du, s * depth, 40.5))
                parts.append(put(obj, x))
            for k in range(4):
                a = TAU * k / 4 + TAU / 8
                acc.box("brass", to_world((du + 2.9 * math.cos(a), s * (WALL + 0.95), 40.5 + 2.9 * math.sin(a)), x), (0.7, 0.4, 0.7), yaw=heading(x))


# ---------------------------------------------------------------- deck


DECK_SEC = [(-6.6, 58.3), (6.6, 58.3), (6.9, 58.9), (7.6, 59.2), (8.1, 59.8), (8.3, 60.6), (8.3, 61.5), (8.0, 61.7), (8.0, 62.0),
            (0.7, 62.0), (0.7, 61.6), (-0.7, 61.6), (-0.7, 62.0),
            (-8.0, 62.0), (-8.0, 61.7), (-8.3, 61.5), (-8.3, 60.6), (-8.1, 59.8), (-7.6, 59.2), (-6.9, 58.9)]
# the meridian: a glowing line inlaid flush down the middle of the walk between two bronze strips
MERIDIAN = (("bronze", 0.35, 0.7), ("glow", -0.35, 0.35), ("bronze", -0.7, -0.35))
BALUSTER = [(0.2, 62.6), (0.13, 62.75), (0.21, 63.0), (0.1, 63.3), (0.17, 63.5)]
LAMP = [(0.26, 64.2), (0.2, 64.5), (0.14, 66.6), (0.24, 66.9), (0.24, 67.1)]
LAMP_STEP = 17.0


def curve_path(x0, x1, z=0.0, v=0.0, step=3.5):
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
    acc.turned("bronze", to_world((0, v, 0), x), LAMP, sides=8)
    acc.box("glow", to_world((0, v, 67.75), x), (0.8, 0.8, 1.3), yaw=heading(x) + math.pi / 4)
    acc.turned("bronze", to_world((0, v, 0), x), [(0.75, 68.4), (0.62, 68.75), (0.12, 69.4), (0.05, 70.3)], sides=8, caps=True)


def balustrade(acc, a, b, v, lamps=True):
    """Curb-borne turned balusters between lamp pedestals along the curve from station a to b."""
    n = int(abs(b - a) / 1.3)
    lamp_at = [k * LAMP_STEP + LAMP_STEP / 2 for k in range(-20, 20)]
    lamp_at = [x for x in lamp_at if min(a, b) + 2 < x < max(a, b) - 2] if lamps else []
    for x in lamp_at:
        lamp(acc, x, v)
    for i in range(n + 1):
        x = a + (b - a) * i / n
        if any(abs(x - lx) < 1.1 for lx in lamp_at):
            continue
        acc.turned("alabaster", to_world((0, v, 0), x), BALUSTER, sides=6)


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


def drooped(obj, pitch, roll=0.0):
    """Hinge a piece modelled pointing along -u from its root about the root's lower edge."""
    return cw.place(obj, rot=(roll, -pitch, 0))


def torn_end(parts, rng):
    """The torn end, modelled for +X (the caller mirrors the -X side): slab strips snapped at
    different lengths with some pieces hanging from their cracks, a broken balustrade, the bronze grillage that
    carried the slab with its ribs drooping where they lost support, hanging rods and a sagging cable, and fallen
    masonry and voussoirs in the shallows."""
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
            drooped(piece, rng.uniform(14, 48), rng.uniform(-8, 8))
            local.append(put(cw.place(piece, at=(0, vm + rng.uniform(-0.3, 0.3), 62.0)), x_end))
        if abs(vm) > 5:
            s = 1 if vm > 0 else -1
            xm = (x_end + DECK_START) / 2
            a.box("alabaster_dark", to_world((0, s * 7.5, 62.2), xm), (DECK_START - x_end, 1.0, 0.8), yaw=heading(xm))
            rail_end = x_end + rng.uniform(0.8, 3.0)
            xr = (rail_end + DECK_START) / 2
            a.box("alabaster", to_world((0, s * 7.5, 63.67), xr), (DECK_START - rail_end, 1.1, 0.35), yaw=heading(xr))
            x = DECK_START - 1.3
            while x > rail_end:
                a.turned("alabaster", to_world((0, s * 7.5, 0), x), BALUSTER, sides=6)
                x -= 1.3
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
        tips.append(path[-1])
        if i == snapped:
            length = rng.uniform(7.0, 10.0)
            hang = cw.sweep(IBEAM, [Vector((-length * f, 0, 0)) for f in (0.0, 0.5, 1.0)], "bronze", name="snappedrib")
            drooped(hang, rng.uniform(55, 75), rng.uniform(-10, 10))
            local.append(put(cw.place(hang, at=(0, v, RIB_Z)), reach))
    cross = [to_world((0, v, RIB_Z - 1.9), TEAR + 4.5) for v in (-6.6, 0.0, 6.6)]
    local.append(cw.sweep(IBEAM, cross, "bronze", name="crossrib"))
    p0 = to_world((0, -6.6, RIB_Z - 1.9), TEAR + 0.8)
    p1 = to_world((-2.5, rng.uniform(1.0, 5.0), RIB_Z - rng.uniform(7.0, 10.0)), TEAR + 0.8)
    local.append(cw.sweep(IBEAM, [p0.lerp(p1, f) for f in (0.0, 0.5, 1.0)], "bronze", name="hangingcross"))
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
    # fallen masonry and two voussoirs of the lost arch in the shallows
    for k in range(9):
        x = rng.uniform(TEAR - 6.0, TEAR + 14.0)
        v = rng.uniform(-16.0, 16.0)
        sz = rng.uniform(3.0, 8.0)
        blk = cw.box((sz, sz * rng.uniform(0.6, 1.0), sz * rng.uniform(0.5, 0.8)), "alabaster", bevel_width=0.2 * sz, segments=1)
        cw.place(blk, rot=(rng.uniform(-35, 35), rng.uniform(-35, 35), rng.uniform(0, 360)))
        local.append(put(cw.place(blk, at=(0, v, rng.uniform(-6.0, 1.5))), x))
    for k in range(2):
        arc = [Vector((ARCH_R * math.cos(t), 0, ARCH_R * math.sin(t) - ARCH_R)) for t in (math.pi / 2 + 0.08, math.pi / 2, math.pi / 2 - 0.08)]
        vou = cw.sweep(RING_SEC, arc, "alabaster", up=(0, 1, 0), name="voussoir")
        cw.place(vou, rot=(rng.uniform(-70, 70), rng.uniform(-30, 30), rng.uniform(0, 360)))
        local.append(put(cw.place(vou, at=(0, rng.uniform(-13.0, 13.0), rng.uniform(-3.0, -0.5))), rng.uniform(TEAR - 4.0, TEAR + 12.0)))
    local += a.build("torn")
    parts += local


# ---------------------------------------------------------------- tower and gate


def gate(parts, x, height=10.0):
    """Two piers flanking the walkway joined by a pointed head: the base of the tower or of the gate pavilion."""
    local = []
    for s in (-1, 1):
        local.append(cw.box((8.0, 4.4, height), "alabaster", at=(0, s * 6.8, DECK_Z + height / 2)))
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


def collide_local(x, u, v, z0, z1, half_u, half_v, sign=1):
    """A box in the station frame at x (mirrored by `sign`), spanning z0..z1."""
    xs = sign * x
    c = to_world((sign * u, v, (z0 + z1) / 2), xs)
    cw.collide_box(tuple(c), (2 * half_u, 2 * half_v, z1 - z0), yaw=math.degrees(heading(xs)))


def colliders():
    """28 boxes: per side, a box per pier below the arch crowns, the terminal abutment, the gate piers, the spandrel
    and deck per span with its top at the walk, and a straight box per balustrade run (widened by the curve's
    sagitta, offset toward the centre of curvature). The arch openings stay clear."""
    sag = 68.0**2 / (8 * PLAN_R)
    for sign in (1, -1):
        for x in PIERS:
            collide_local(x, 0.0, 0.0, SEABED, CROWN, 7.5, 12.8, sign)
        collide_local(END, 1.5, 0.0, SEABED, DECK_Z, 10.5, 13.0, sign)
        gate_top = DECK_Z + (11.0 if sign > 0 else 9.0) + 3.9
        for s in (-1, 1):
            collide_local(END, 0.0, s * 6.8, DECK_Z, gate_top, 4.4, 2.5, sign)
        runs = ((DECK_START, PIERS[0]), (PIERS[0], PIERS[1]), (PIERS[1], END - 9.0))
        for i, (a, b) in enumerate(runs):
            z0 = 52.0 if i == 0 else CROWN
            a0 = TEAR + 1.0 if i == 0 else a
            collide_local((a0 + b) / 2, 0.0, 0.0, z0, DECK_Z, (b - a0) / 2, 8.3, sign)
            for s in (-1, 1):
                collide_local((a + b) / 2, 0.0, s * 7.5 + sag / 2, DECK_Z, 63.85, (b - a) / 2, 0.55 + sag / 2, sign)


# ---------------------------------------------------------------- assembly


cw.reset(seed=31)
rng_r = random.Random(31)
rng_l = random.Random(77)

regular = []
acc = Acc()
for x in PIERS:
    pier(regular, acc, x)
    roundel(regular, acc, x)
pier(regular, acc, END, terminal=True)
span(regular, PIERS[0], PIERS[1])
span(regular, PIERS[1], END)
deck(regular, acc, DECK_START, TIP)
regular += acc.build("detail")
mirrored = [cw.copy(o, scale=(-1, 1, 1)) for o in regular]


def broken_half(rng):
    """The surviving half of the lost middle span plus the torn end, modelled on the +X side."""
    parts = []
    x_break = 46.0 + rng.uniform(-1.5, 1.5)
    span(parts, 0.0, PIERS[0], broken_from=x_break - PIERS[0] / 2, rng=rng)
    torn_end(parts, rng)
    return parts, x_break


broken_r, break_r = broken_half(rng_r)
broken_l, break_l = broken_half(rng_l)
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
bridge = cw.join(regular + mirrored + broken_r + broken_l + unique, "wayfinder_bridge")
cw.finish([bridge], max_edge=8.0, ao_distance=24.0, floor=None)
beacon.hide_render = False
beacon.location = crown_at
cw.spin(beacon, 0.25)
cw.socket("beacon", tuple(crown_at))
colliders()
cw.collide_capsule(tuple(to_world((0.0, 0.0, 80.0), END)), tuple(crown_at - Vector((0, 0, 1.3))), 8.8)
print(f"INFO tower crown z={crown_z:.1f} at {tuple(round(c, 1) for c in crown_at)}; arch breaks at x={break_r:.1f}, {-break_l:.1f}")
cw.export("r1-wayfinder-bridge")
