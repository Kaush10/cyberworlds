"""Resonance Relay: an ancient harmonic totem woken by sound.

A stepped octagonal plinth stands in the water, a fluted stem carries a cradle of
three nested rings, and a lotus bud of two petal whorls seals a crystal core.
`awaken` lifts the rings clear over the bud, blooms the petals, raises the core and
settles the rings into nested gimbal orbits around it.
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import bpy  # noqa: E402
import cwlib as cw  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

PI = math.pi
V = Vector


# ---------------------------------------------------------------- helpers


def pchip(pairs):
    """Monotone cubic through (x, y) pairs, clamped at the ends."""
    xs, ys = [p[0] for p in pairs], [p[1] for p in pairs]
    n = len(xs)
    h = [xs[i + 1] - xs[i] for i in range(n - 1)]
    d = [(ys[i + 1] - ys[i]) / h[i] for i in range(n - 1)]
    m = [d[0]] + [0.0] * (n - 2) + [d[-1]]
    for k in range(1, n - 1):
        if d[k - 1] * d[k] > 0:
            w1, w2 = 2 * h[k] + h[k - 1], h[k] + 2 * h[k - 1]
            m[k] = (w1 + w2) / (w1 / d[k - 1] + w2 / d[k])

    def f(x):
        x = min(max(x, xs[0]), xs[-1])
        k = 0
        while k < n - 2 and x > xs[k + 1]:
            k += 1
        t = (x - xs[k]) / h[k]
        t2, t3 = t * t, t * t * t
        return (2 * t3 - 3 * t2 + 1) * ys[k] + (t3 - 2 * t2 + t) * h[k] * m[k] + (-2 * t3 + 3 * t2) * ys[k + 1] + (t3 - t2) * h[k] * m[k + 1]

    return f


def smooth(t):
    t = min(max(t, 0.0), 1.0)
    return t * t * (3 - 2 * t)


def spline(ctrl, n):
    pts = [V(p) for p in ctrl]
    pts = [pts[0] * 2 - pts[1]] + pts + [pts[-1] * 2 - pts[-2]]
    dense = []
    for i in range(1, len(pts) - 2):
        p0, p1, p2, p3 = pts[i - 1], pts[i], pts[i + 1], pts[i + 2]
        for k in range(16):
            t = k / 16
            dense.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t**3))
    dense.append(pts[-2])
    acc = [0.0]
    for a, b in zip(dense, dense[1:]):
        acc.append(acc[-1] + (b - a).length)
    out, j = [], 0
    for i in range(n):
        target = acc[-1] * i / (n - 1)
        while j < len(acc) - 2 and acc[j + 1] < target:
            j += 1
        span = acc[j + 1] - acc[j] or 1.0
        out.append(dense[j].lerp(dense[j + 1], (target - acc[j]) / span))
    return out


def strip(points, normals, section, mat, name="strip"):
    """Sweep a closed (side, normal) section along points with an explicit normal per point."""
    count, n = len(points), len(section)
    verts = []
    for i, (p, nrm) in enumerate(zip(points, normals)):
        tangent = (points[min(i + 1, count - 1)] - points[max(i - 1, 0)]).normalized()
        side = nrm.cross(tangent).normalized()
        up = tangent.cross(side).normalized()
        verts += [p + side * x + up * y for x, y in section]
    faces = cw.grid_faces(count, n, wrap_cols=True)
    faces += [tuple(reversed(range(n))), tuple((count - 1) * n + i for i in range(n))]
    obj = cw.mesh(verts, faces, mat, name)
    cw.weld(obj)
    return obj


def inlay_section(width, proud, sink=0.04):
    w = width / 2
    return [(-w, -sink), (w, -sink), (w * 0.8, proud), (-w * 0.8, proud)]


def tube(points, radius, mat, sides=8, up=(0, 0, 1), name="tube"):
    scale = radius if callable(radius) else (lambda t: radius)
    return cw.sweep(cw.circle(1.0, sides), points, mat, up=up, scale=scale, name=name)


def orient(obj, at, normal, roll=0.0):
    rot = V(normal).normalized().to_track_quat("Z", "Y").to_matrix().to_4x4()
    obj.data.transform(Matrix.Translation(V(at)) @ rot @ Matrix.Rotation(roll, 4, "Z"))
    return obj


def set_materials(obj, mats, pick):
    """Add material slots and assign each polygon by pick(polygon) -> slot index."""
    for name in mats[1:]:
        obj.data.materials.append(bpy.data.materials[name])
    for poly in obj.data.polygons:
        poly.material_index = pick(poly)


# ---------------------------------------------------------------- plinth and stem

STEM_Z0, STEM_Z1 = 4.0, 10.1
DISH_Z = 11.0
HINGE_Z = 12.5
# octagonal terrace: apothem of each tier and the height of its paving
TIERS = [(8.04, 0.45), (6.74, 1.45), (5.45, 2.45)]
TIDE = (-0.38, 0.22)
STAIR_W, STAIR_RISE, STAIR_RUN, STAIR_STEPS = 2.6, 0.204, 0.3, 12
STAIR_OUT = 8.94
STAIR_IN = STAIR_OUT - STAIR_RUN * STAIR_STEPS
RAIL_X, RAIL_W = 1.52, 0.42


def octagon(apothem):
    """Corner radius of a regular octagon whose faces sit `apothem` from the centre."""
    return apothem / math.cos(PI / 8)


def side(apothem):
    return 2 * apothem * math.tan(PI / 8)


def stair_line(r):
    return STAIR_RISE * (STAIR_OUT - r) / STAIR_RUN


def build_tiers():
    """Three worn tiers of one stone: tide-stained foot, darker risers, pale paving behind a kerb."""
    parts = []
    turn = (0, 0, 22.5)
    for i, (apothem, top) in enumerate(TIERS):
        r = octagon(apothem)
        bottom = -6.0 if i == 0 else TIERS[i - 1][1] - 0.2
        rows = [(0, bottom), (r, bottom)]
        if i == 0:
            rows += [(r, TIDE[0]), (r, TIDE[1])]
        inner = octagon(TIERS[i + 1][0]) if i + 1 < len(TIERS) else 4.5 / math.cos(PI / 8)
        rows += [(r, top - 0.05), (r - 0.04, top), (r - 0.5, top), (inner + 0.25, top), (inner - 0.3, top), (0, top)]
        body = cw.lathe(rows, "alabaster_dark", 8, name="tier")
        cw.place(body, rot=turn)

        def pick(poly, i=i, top=top):
            c = poly.center
            if poly.normal.z > 0.9:
                return 1
            if i == 0 and c.z < TIDE[0]:
                return 3
            if i == 0 and c.z < TIDE[1]:
                return 2
            return 0

        set_materials(body, ["alabaster_dark", "alabaster", "verdigris", "basalt"], pick)
        parts.append(body)
        parts += build_kerb(apothem, top)
    return parts


def build_kerb(apothem, top):
    """A raised coping along every face of a tier, broken on the four axes where the stairs pass."""
    parts = []
    length = side(apothem) + 0.3
    gap = STAIR_W / 2 + RAIL_W + 0.25
    for k in range(8):
        pieces = [(0.0, length)] if k % 2 else [(sign * (gap + length / 2) / 2, length / 2 - gap) for sign in (-1, 1)]
        for centre, size in pieces:
            kerb = cw.box((size, 0.34, 0.16), "alabaster", at=(centre, apothem - 0.12, top + 0.06), taper=0.86)
            cw.place(kerb, rot=(0, 0, 45 * k))
            parts.append(kerb)
    return parts


def build_stairs():
    """Four flights rising from the water to the top tier between sloping balustrades."""
    parts = []
    for k in range(4):
        flight = []
        for i in range(STAIR_STEPS):
            outer = STAIR_OUT - STAIR_RUN * i
            depth = outer - STAIR_IN + 0.3
            z_top = STAIR_RISE * (i + 1)
            step = cw.box((STAIR_W, depth, z_top + 1.0), "alabaster", at=(0, outer - depth / 2, (z_top - 1.0) / 2))
            flight.append(step)
        tide = cw.box((STAIR_W + 2 * RAIL_W + 0.06, 0.06, TIDE[1] - TIDE[0]), "verdigris", at=(0, STAIR_OUT + 0.17, sum(TIDE) / 2))
        flight.append(tide)
        for side_x in (-RAIL_X, RAIL_X):
            flight += build_balustrade(side_x)
        for obj in flight:
            cw.place(obj, rot=(0, 0, 90 * k))
        parts += flight
    return parts


def build_balustrade(x):
    """A sloping wall with a pale coping, a newel at the water and a newel on the landing."""
    foot, head = STAIR_OUT + 0.15, STAIR_IN + 0.1
    low, high = 0.62, stair_line(head) + 0.5
    outline = [(foot, -1.0), (foot, low), (foot - 0.5, low), (head + 0.45, high), (head, high), (head, -1.0)]
    wall = cw.prism(outline, RAIL_W, "alabaster_dark", name="balustrade")
    cw.place(wall, at=(x, 0, 0), rot=(0, 0, 90))
    cope = [(foot + 0.05, low), (foot + 0.05, low + 0.13), (foot - 0.5, low + 0.13), (head + 0.45, high + 0.13), (head - 0.05, high + 0.13), (head - 0.05, high), (head + 0.45, high), (foot - 0.5, low)]
    cap = cw.prism(cope, RAIL_W + 0.08, "alabaster", name="coping")
    cw.place(cap, at=(x, 0, 0), rot=(0, 0, 90))
    finial = cw.lathe([(0, 0), (0.16, 0), (0.17, 0.05), (0.12, 0.1), (0.13, 0.2), (0.07, 0.28), (0, 0.3)], "bronze", 10, name="finial")
    cw.place(finial, at=(x, foot - 0.22, low + 0.13))
    return [wall, cap, finial]


def glyph(kind, at, normal, scale=1.0):
    """A shallow relief sign of the resonance script, carved on a riser."""
    pieces = []
    if kind == 0:
        pieces.append(cw.ring(0.2 * scale, [(-0.03, -0.02), (0.03, -0.02), (0.03, 0.02), (-0.03, 0.02)], "alabaster", 12, name="glyph"))
        pieces.append(cw.box((0.05 * scale, 0.62 * scale, 0.04), "alabaster", name="glyph"))
    elif kind == 1:
        for r in (0.12, 0.24):
            pieces.append(cw.ring(r * scale, [(-0.025, -0.02), (0.025, -0.02), (0.025, 0.02), (-0.025, 0.02)], "alabaster", 8, arc=(0.0, PI), name="glyph"))
        pieces.append(cw.box((0.07 * scale, 0.07 * scale, 0.04), "alabaster", at=(0, -0.14 * scale, 0), name="glyph"))
    else:
        for dx, dy in ((-0.16, -0.1), (0.16, -0.1), (0, 0.16)):
            pieces.append(cw.box((0.08 * scale, 0.08 * scale, 0.04), "alabaster", at=(dx * scale, dy * scale, 0), name="glyph"))
        pieces.append(cw.box((0.5 * scale, 0.045 * scale, 0.04), "alabaster", at=(0, -0.26 * scale, 0), name="glyph"))
    for piece in pieces:
        orient(piece, at, normal)
    return pieces


def build_glyphs():
    parts = []
    for tier, (apothem, top) in enumerate(TIERS[1:], start=1):
        z = top - 0.5
        half = side(apothem) / 2
        for k in range(8):
            a = math.radians(45 * k)
            out, along = V((-math.sin(a), math.cos(a), 0)), V((math.cos(a), math.sin(a), 0))
            if k % 2:
                offsets = (-half * 0.55, 0.0, half * 0.55)
            elif tier == 1:
                offsets = (-(half + STAIR_W / 2 + RAIL_W) / 2 - 0.1, (half + STAIR_W / 2 + RAIL_W) / 2 + 0.1)
            else:
                continue
            for j, u in enumerate(offsets):
                at = out * (apothem + 0.005) + along * u + V((0, 0, z))
                parts += glyph((k + j + tier) % 3, at, out, 0.9)
    return parts


def build_ruin():
    """Fallen paving: tiles lying askew on the terrace and in the shallows, with the gaps they left."""
    parts = []
    tiles = [
        # x, y, z, pitch, roll, yaw (deg)
        (3.6, 7.25, 0.45, 0, 4, 23),
        (-7.3, 2.9, 0.45, 3, 0, -12),
        (-2.6, -7.35, 0.45, 0, -3, 51),
        (2.4, -6.0, 1.45, 0, 2, -31),
        (6.2, -5.9, 0.04, -14, 6, 38),
        (-8.5, -3.0, -0.02, 22, -9, 17),
    ]
    for x, y, z, pitch, roll, yaw in tiles:
        tile = cw.box((0.62, 0.62, 0.1), "alabaster", bevel_width=0.02, segments=1)
        cw.place(tile, at=(x, y, z + 0.05), rot=(pitch, roll, yaw))
        parts.append(tile)
    for x, y, z in ((3.1, 7.4, 0.45), (-7.0, 3.8, 0.45), (3.4, -5.8, 1.45), (-3.3, -7.0, 0.45)):
        parts.append(cw.box((0.6, 0.6, 0.03), "basalt", at=(x, y, z + 0.004)))
    return parts


def build_plinth():
    parts = build_tiers() + build_stairs() + build_glyphs() + build_ruin()
    drum = [(0, 2.4), (4.5, 2.4), (4.5, 2.62), (4.32, 2.7), (4.25, 2.8), (4.25, 3.85), (4.4, 3.92), (4.4, 4.05), (0, 4.05)]
    parts.append(cw.lathe(drum, "alabaster", 64, name="drum"))
    for z in (2.68, 3.98):
        parts.append(cw.ring(4.38, cw.circle(0.07, 5), "brass", 40, name="drum_collar"))
        cw.place(parts[-1], at=(0, 0, z))
    for z in (3.05, 3.3, 3.55):
        parts.append(cw.ring(4.25, [(-0.02, -0.025), (0.035, -0.025), (0.035, 0.025), (-0.02, 0.025)], "glow", 40, name="staff_line"))
        cw.place(parts[-1], at=(0, 0, z))
    return parts


def build_stem():
    parts = []
    flutes = 16
    col = cw.fluted_column(1.95, STEM_Z1 - STEM_Z0, "alabaster", flutes=flutes, depth=0.07, entasis=0.16, rows=10, per_flute=4)
    cw.place(col, at=(0, 0, STEM_Z0))
    parts.append(col)
    base = cw.lathe([(0, STEM_Z0 - 0.05), (2.55, STEM_Z0 - 0.05), (2.55, STEM_Z0 + 0.15), (2.3, STEM_Z0 + 0.32), (2.12, STEM_Z0 + 0.46), (2.02, STEM_Z0 + 0.6), (0, STEM_Z0 + 0.6)], "alabaster", 48, name="torus_base")
    parts.append(base)
    for z, r in ((STEM_Z0 + 0.62, 2.02), (STEM_Z1 - 0.35, 1.68)):
        parts.append(cw.ring(r, cw.circle(0.09, 5), "brass", 40, name="stem_collar"))
        cw.place(parts[-1], at=(0, 0, z))
    for k in range(4):
        a = PI / flutes * (2 * (k * 4) + 1)
        pts = []
        for i in range(14):
            t = 0.12 + 0.76 * i / 13
            rad = 1.95 * (1 - 0.16 * t**1.6) * (1 - 0.07) + 0.025
            pts.append(V((rad * math.cos(a), rad * math.sin(a), STEM_Z0 + t * (STEM_Z1 - STEM_Z0))))
        parts.append(tube(pts, 0.045, "glow", 6, up=(math.cos(a), math.sin(a), 0), name="flute_glow"))
    # the ring cradle: a shallow moulded dish around the waist
    dish = [(1.6, STEM_Z1 - 0.3), (2.4, STEM_Z1 - 0.15), (4.0, STEM_Z1 + 0.25), (5.4, DISH_Z - 0.25), (5.95, DISH_Z - 0.12), (6.05, DISH_Z + 0.12), (5.95, DISH_Z + 0.32), (5.75, DISH_Z + 0.36), (5.65, DISH_Z + 0.2), (5.4, DISH_Z + 0.12), (1.75, DISH_Z - 0.02), (1.6, DISH_Z + 0.2)]
    parts.append(cw.lathe(dish, "alabaster", 56, closed=True, name="dish"))
    parts.append(cw.ring(6.02, cw.circle(0.08, 5), "brass", 48, name="dish_rim"))
    cw.place(parts[-1], at=(0, 0, DISH_Z + 0.02))
    for k in range(8):
        a = math.tau * (k + 0.5) / 8
        console = spline([(1.72, 0, STEM_Z1 - 1.8), (2.05, 0, STEM_Z1 - 0.8), (3.4, 0, STEM_Z1 + 0.15), (5.1, 0, DISH_Z - 0.3)], 10)
        obj = cw.sweep([(-0.16, -0.05), (0.16, -0.05), (0.12, 0.25), (-0.12, 0.25)], console, "basalt", up=(0, 1, 0), scale=lambda t: (1.0, 1.4 - 0.8 * t), name="console")
        cw.place(obj, rot=(0, 0, math.degrees(a)))
        parts.append(obj)
    # calyx and its bronze sepals
    calyx = [(0, DISH_Z - 0.05), (1.7, DISH_Z - 0.05), (1.75, DISH_Z + 0.4), (2.0, DISH_Z + 0.95), (2.5, HINGE_Z - 0.15), (2.8, HINGE_Z - 0.05), (2.8, HINGE_Z + 0.04), (0, HINGE_Z + 0.04)]
    parts.append(cw.lathe(calyx, "alabaster", 64, name="calyx"))
    parts.append(cw.ring(2.78, cw.circle(0.1, 6), "brass", 48, name="calyx_collar"))
    cw.place(parts[-1], at=(0, 0, HINGE_Z - 0.06))
    parts.append(cw.ring(2.0, cw.circle(0.045, 5), "glow", 48, name="calyx_glow"))
    cw.place(parts[-1], at=(0, 0, DISH_Z + 0.95))
    for k in range(12):
        a = math.tau * k / 12 + math.tau / 24
        leaf = spline([(1.75, 0, DISH_Z + 0.25), (2.4, 0, DISH_Z + 0.75), (3.0, 0, HINGE_Z + 0.1), (3.2, 0, HINGE_Z + 0.7)], 10)
        obj = cw.sweep(cw.circle(1.0, 6, 0.3), leaf, "bronze", up=(1, 0, 0), scale=lambda t: (0.32 * math.sin(PI * (0.15 + 0.85 * t)) ** 0.7 + 0.02, 0.1 * (1 - t) + 0.02), name="sepal")
        cw.place(obj, rot=(0, 0, math.degrees(a)))
        parts.append(obj)
    return parts


# ---------------------------------------------------------------- petals

OUTER = pchip([(HINGE_Z, 2.45), (14.0, 2.8), (15.8, 2.95), (18.0, 2.72), (20.0, 2.2), (22.0, 1.55), (24.0, 0.85), (25.6, 0.3), (26.6, 0.0)])
INNER = pchip([(HINGE_Z + 0.1, 1.98), (14.0, 2.3), (15.8, 2.42), (17.8, 2.15), (19.5, 1.6), (20.8, 0.85), (21.7, 0.0)])
OUTER_TOP, INNER_TOP = 26.6, 21.7


def petal_q(z, z0, z1):
    """Inverse of the row spacing used by `petal`: 0 at the hinge, 1 at the tip."""
    return 1 - max(0.0, 1 - (z - z0) / (z1 - z0)) ** 0.8


def curl(q, amount):
    return amount * smooth((q - 0.66) / 0.34) ** 2


def thickness(q, p, thick):
    """Full at the keel, thin at the edges and the tip."""
    return (thick * (1 - 0.7 * q**2) + 0.04) * (1 - 0.78 * abs(p) ** 2.2)


def petal(profile, z0, z1, half, thick, flare, rows=30, cols=9, keel=0.09, name="petal"):
    """One petal centred on +X: alabaster outside, basalt inside, carved keel, thin edges, flared tip."""
    outer, inner = [], []
    for i in range(rows + 1):
        q = i / rows
        z = z0 + (z1 - z0) * (1 - (1 - q) ** 1.25)
        r = profile(z)
        out = curl(q, flare)
        env = math.sin(PI * min(q / 0.08, 1) * 0.5) * (1 - q**3)
        for j in range(cols + 1):
            p = -1 + 2 * j / cols
            phi = half * p
            bulge = 1 + 0.025 * (1 - p * p) + keel * env * math.exp(-((p / 0.16) ** 2)) / max(r, 0.4)
            ro = r * bulge * (1 - 0.045 * abs(p) ** 6) + out * (1 - 0.25 * p * p)
            ri = max(r - thickness(q, p, thick), 0.0) * (1 - 0.02 * abs(p) ** 6) + out * (1 - 0.25 * p * p)
            zo = z - 0.35 * out
            outer.append(V((ro * math.cos(phi), ro * math.sin(phi), zo)))
            inner.append(V((ri * math.cos(phi), ri * math.sin(phi), zo - thickness(q, p, thick) * 0.15)))
    cols1 = cols + 1
    faces = cw.grid_faces(rows + 1, cols1)
    off = len(outer)
    faces_in = [tuple(off + i for i in reversed(f)) for f in faces]
    ring = list(range(cols1)) + [i * cols1 + cols for i in range(1, rows + 1)]
    ring += [rows * cols1 + j for j in range(cols - 1, -1, -1)] + [i * cols1 for i in range(rows - 1, 0, -1)]
    rim = [(ring[k], ring[(k + 1) % len(ring)], off + ring[(k + 1) % len(ring)], off + ring[k]) for k in range(len(ring))]
    obj = cw.mesh(outer + inner, faces + faces_in + rim, "alabaster", name)
    set_materials(obj, ["alabaster", "basalt", "alabaster_dark"], lambda poly: 0)
    # classify after normals are recalculated: outward-facing = alabaster
    for poly in obj.data.polygons:
        c = poly.center
        radial = V((c.x, c.y, 0))
        facing = poly.normal.dot(radial.normalized()) if radial.length > 1e-6 else poly.normal.z
        poly.material_index = 0 if facing > 0.35 else (1 if facing < -0.35 else 2)
    cw.weld(obj, 1e-5)
    return obj


def surface_line(radius, z0, z1, phi, count, inward=False):
    """Points along a petal surface at angle phi, from `radius(z) -> (r, z_shift)`, with normals."""
    pts, nrm = [], []
    for i in range(count):
        z = z0 + (z1 - z0) * i / (count - 1)
        r, dz_shift = radius(z)
        e = 0.01
        dr = (radius(z + e)[0] - radius(z - e)[0]) / (2 * e)
        n = V((math.cos(phi), math.sin(phi), -dr)).normalized()
        pts.append(V((r * math.cos(phi), r * math.sin(phi), z + dz_shift)))
        nrm.append(-n if inward else n)
    return pts, nrm


def build_petal(outer_whorl):
    if outer_whorl:
        profile, z0, z1, half, thick, hinge_r, flare = OUTER, HINGE_Z, OUTER_TOP, math.radians(29.2), 0.34, 2.45, 0.42
    else:
        profile, z0, z1, half, thick, hinge_r, flare = INNER, HINGE_Z + 0.1, INNER_TOP, math.radians(28.8), 0.24, 1.98, 0.3
    parts = [petal(profile, z0, z1, half, thick, flare, rows=17 if outer_whorl else 14, cols=8, keel=0.09 if outer_whorl else 0.06)]

    def outside(p):
        def radius(z):
            q = petal_q(z, z0, z1)
            out = curl(q, flare) * (1 - 0.25 * p * p)
            return profile(z) + out, -0.35 * out

        return radius

    def inside(p):
        def radius(z):
            q = petal_q(z, z0, z1)
            out = curl(q, flare) * (1 - 0.25 * p * p)
            return max(profile(z) - thickness(q, p, thick) - 0.01, 0.05) + out, -0.35 * out - thickness(q, p, thick) * 0.15

        return radius

    top = z1 - (2.0 if outer_whorl else 1.5)
    # slim brass beads along the outer edges and a glow keel line
    for p in (-0.9, 0.9):
        pts, nrm = surface_line(outside(p), z0 + 0.25, top, half * p, 12)
        parts.append(strip(pts, nrm, inlay_section(0.06, 0.04, 0.05), "brass", "edge"))
    if outer_whorl:
        keel_r = lambda z: (profile(z) * (1 + 0.09 / max(profile(z), 0.4)), 0.0)
        pts, nrm = surface_line(keel_r, z0 + 0.6, top - 0.8, 0.0, 10)
        parts.append(strip(pts, nrm, inlay_section(0.06, 0.045, 0.05), "glow", "keel_glow"))
    # fine glowing veins inside, revealed when the bud opens
    for p, reach in ((0.0, 0.9), (-0.36, 0.8), (0.36, 0.8), (-0.7, 0.62), (0.7, 0.62)):
        zt = z0 + (z1 - z0) * reach * 0.88
        pts, nrm = surface_line(inside(p), z0 + 0.45, zt, half * p, 9, inward=True)
        parts.append(strip(pts, nrm, inlay_section(0.034, 0.028, 0.03), "glow", "vein"))
    # bronze hinge knuckle at the base
    knuckle = cw.lathe([(0, -0.5), (0.16, -0.5), (0.2, -0.42), (0.2, 0.42), (0.16, 0.5), (0, 0.5)], "bronze", 12, name="knuckle")
    cw.place(knuckle, at=(hinge_r + 0.05, 0, z0 + 0.12), rot=(90, 0, 0))
    parts.append(knuckle)
    return parts, V((hinge_r, 0, z0))


# ---------------------------------------------------------------- rings and core

RING_SPECS = {
    # name: radius, body material, gem angles (deg), tick arc (start, end) deg, spin rad/s
    "a": (3.6, "brass", (23, 151, 262), (40, 220), 0.55),
    "b": (4.4, "bronze", (71, 188, 305), (200, 380), -0.38),
    "c": (5.2, "alabaster", (12, 117, 236), (-60, 150), 0.22),
}


def ring_profile(w=0.36, h=0.5):
    a, b = w / 2, h / 2
    return [(-a, -b + 0.05), (-a + 0.05, -b), (a - 0.06, -b), (a, -b + 0.06), (a, -0.12), (a - 0.05, -0.09), (a - 0.05, 0.09), (a, 0.12), (a, b - 0.06), (a - 0.06, b), (-a + 0.05, b), (-a, b - 0.05), (-a - 0.03, 0.1), (-a - 0.03, -0.1)]


def build_ring(key):
    radius, mat, gems, (t0, t1), _ = RING_SPECS[key]
    parts = [cw.ring(radius, ring_profile(), mat, 60, name="ring_body")]
    parts.append(cw.ring(radius + 0.135, cw.circle(0.04, 4), "glow", 48, name="ring_glow"))
    parts.append(cw.ring(radius + 0.18, cw.circle(0.03, 4), "brass" if mat != "brass" else "bronze", 48, name="ring_bead"))
    cw.place(parts[-1], at=(0, 0, 0.2))
    # graduated limb on the upper face over part of the circle
    for i, deg in enumerate(range(t0, t1, 5)):
        big = i % 6 == 0
        mid = i % 3 == 0
        length = 0.26 if big else (0.18 if mid else 0.11)
        tick = cw.box((length, 0.035 if big else 0.025, 0.05), "brass" if mat != "brass" else "glow", at=(radius + 0.16 - length / 2, 0, 0.27), name="tick")
        cw.place(tick, rot=(0, 0, deg))
        parts.append(tick)
    # gem settings on the outer face
    for deg in gems:
        bezel = cw.lathe([(0, 0), (0.17, 0), (0.17, 0.06), (0.12, 0.1), (0, 0.1)], "bronze", 12, name="bezel")
        gem = cw.crystal(0.1, 0.26, "crystal_heart", sides=6, waist=0.3, jitter=0.0, name="gem")
        cw.place(gem, at=(0, 0, 0.02))
        for g in (bezel, gem):
            cw.place(g, at=(radius + 0.17, 0, 0), rot=(0, 90, deg))
        parts += [bezel, gem]
    # a notch: a dark slot through the upper bead at one place only
    notch = cw.box((0.42, 0.12, 0.08), "basalt", at=(radius, 0, 0.23), name="notch")
    cw.place(notch, rot=(0, 0, (t0 + t1) / 2 + 97))
    parts.append(notch)
    return parts


CORE_REST, CORE_AWAKE = 16.3, 24.6


def build_core():
    sides, h, r = 8, 4.0, 1.25
    verts = [(0, 0, -h / 2)]
    for z, k, twist in ((-h * 0.22, 1.0, 0.0), (h * 0.2, 0.92, 0.5)):
        for i in range(sides):
            a = math.tau * (i + twist) / sides
            verts.append((r * k * math.cos(a), r * k * math.sin(a), z))
    verts.append((0, 0, h / 2))
    top = len(verts) - 1
    faces = []
    for i in range(sides):
        j = (i + 1) % sides
        faces += [(0, 1 + j, 1 + i), (1 + i, 1 + j, 1 + sides + i), (1 + j, 1 + sides + j, 1 + sides + i), (1 + sides + i, 1 + sides + j, top)]
    core = cw.mesh(verts, faces, "crystal_heart", "core_gem")
    halo = cw.ring(1.34, cw.circle(0.06, 6), "brass", 32, name="halo")
    cw.place(halo, at=(0, 0, -0.88))
    shards = []
    for k in range(5):
        a = math.tau * k / 5 + 0.3
        s = cw.crystal(0.26, 1.1 + 0.15 * (k % 2), "crystal_heart", sides=5, waist=0.35, jitter=0.0, name="shard")
        cw.place(s, at=(1.2 * math.cos(a), 1.2 * math.sin(a), -1.1), rot=(math.degrees(math.sin(a)) * -0.5 - 20 * math.sin(a), 20 * math.cos(a), 0))
        shards.append(s)
    return [core, halo] + shards


# ---------------------------------------------------------------- assemble


def rest_height(radius, tilt_deg, half_h=0.25):
    floor = DISH_Z + 0.02 + 0.02 * (radius - 2)
    return floor + half_h + radius * math.sin(math.radians(abs(tilt_deg))) + 0.1


# The rings stay concentric, so nested they can never touch. They level, rise clear of the
# closed bud and park above it; only then does the bud bloom and the core climb; last, they
# settle around the core into their gimbal orbits.
RISE = {"a": (0.1, 0.38), "b": (0.08, 0.36), "c": (0.06, 0.34)}
STACK = {"a": 29.4, "b": 28.6, "c": 27.8}
AWAKE = {"a": (34, 58, 20), "b": (72, 0, 38), "c": (16, 10, 0)}
REST = {"a": (2.5, -4.0, 0), "b": (-3.5, 2.0, 0), "c": (1.5, 3.0, 0)}
BLOOM = {True: (0.4, 0.78, 60), False: (0.46, 0.84, 36)}


def main():
    cw.reset(seed=5)
    body_parts = build_plinth() + build_stem()
    body = cw.join(body_parts, "relay")

    petals = []
    for whorl, count, offset in ((True, 6, 0.0), (False, 6, 30.0)):
        for k in range(count):
            parts, hinge = build_petal(whorl)
            name = f"petal_{'outer' if whorl else 'inner'}_{k}"
            obj = cw.join(parts, name, origin=hinge)
            angle = offset + 60 * k
            obj.rotation_euler = (0, 0, math.radians(angle))
            obj.location = Matrix.Rotation(math.radians(angle), 3, "Z") @ hinge
            petals.append((obj, whorl, angle))

    core = cw.join(build_core(), "core", origin=(0, 0, 0))
    core.location = (0, 0, CORE_AWAKE)

    mounts, rings = {}, {}
    for key in "abc":
        ring = cw.join(build_ring(key), f"spin_ring_{key}", origin=(0, 0, 0))
        cw.spin(ring, RING_SPECS[key][4])
        mount = bpy.data.objects.new(f"ring_{key}_mount", None)
        bpy.context.scene.collection.objects.link(mount)
        ring.parent = mount
        mounts[key], rings[key] = mount, ring

    for key in "abc":
        mounts[key].location = (0, 0, CORE_AWAKE)
        mounts[key].rotation_euler = [math.radians(v) for v in AWAKE[key]]
    for obj, whorl, angle in petals:
        obj.rotation_euler = (0, math.radians(BLOOM[whorl][2]), math.radians(angle))
    bpy.context.view_layer.update()

    meshes = [body, core] + [p[0] for p in petals] + list(rings.values())
    cw.finish(meshes, max_edge=3.0, ao_distance=4.0, ao_samples=48)

    cw.socket("core", (0, 0, CORE_AWAKE))

    poses = {}
    for obj, whorl, angle in petals:
        start, end, full = BLOOM[whorl]
        mid = start + (end - start) * 0.45
        poses[obj] = [
            (0.0, {"rotation_euler": (0, 0, angle)}),
            (start, {"rotation_euler": (0, 0, angle)}),
            (mid, {"rotation_euler": (0, full * 0.42, angle)}),
            (end, {"rotation_euler": (0, full * 1.04, angle)}),
            (1.0, {"rotation_euler": (0, full, angle)}),
        ]
    poses[core] = [
        (0.0, {"location": (0, 0, CORE_REST), "rotation_euler": (0, 0, 0)}),
        (0.48, {"location": (0, 0, CORE_REST + 0.2), "rotation_euler": (0, 0, 10)}),
        (0.9, {"location": (0, 0, CORE_AWAKE + 0.25), "rotation_euler": (0, 0, 80)}),
        (1.0, {"location": (0, 0, CORE_AWAKE), "rotation_euler": (0, 0, 90)}),
    ]
    for key in "abc":
        z_rest = rest_height(RING_SPECS[key][0], max(abs(v) for v in REST[key]))
        t_lift, t_top = RISE[key]
        poses[mounts[key]] = [
            (0.0, {"location": (0, 0, z_rest), "rotation_euler": REST[key]}),
            (t_lift, {"location": (0, 0, z_rest + 0.3), "rotation_euler": (0, 0, 0)}),
            (t_top, {"location": (0, 0, STACK[key]), "rotation_euler": (0, 0, 0)}),
            (0.8, {"location": (0, 0, STACK[key]), "rotation_euler": (0, 0, 0)}),
            (0.94, {"location": (0, 0, CORE_AWAKE + 0.1), "rotation_euler": tuple(v * 1.03 for v in AWAKE[key])}),
            (1.0, {"location": (0, 0, CORE_AWAKE), "rotation_euler": AWAKE[key]}),
        ]
    cw.clip("awaken", poses, seconds=1.0)

    for yaw in (0, 45):
        for i, (apothem, top) in enumerate(TIERS):
            bottom = -6.0 if i == 0 else TIERS[i - 1][1]
            cw.collide_box((0, 0, (bottom + top) / 2), (2 * apothem, 2 * apothem, top - bottom), yaw=yaw)
        cw.collide_box((0, 0, 3.225), (8.6, 8.6, 1.65), yaw=yaw)
        cw.collide_box((0, 0, DISH_Z), (12.0, 12.0, 0.8), yaw=yaw)
    for k in range(4):
        reach = (STAIR_OUT + 0.15 - TIERS[0][0]) / 2
        centre = Matrix.Rotation(math.radians(90 * k), 3, "Z") @ V((0, TIERS[0][0] + reach, -0.2))
        cw.collide_box(centre, (STAIR_W + 2 * RAIL_W + 0.4, 2 * reach, 1.9), yaw=90 * k)
    cw.collide_capsule((0, 0, STEM_Z0 + 2.0), (0, 0, HINGE_Z - 2.0), 2.0)
    # the parts that rise and bloom ride their own nodes: each petal in slices up its length, the crystal, the rings
    for obj, whorl, angle in petals:
        cw.collide_slices(obj, 4, mover=obj.name)
    cw.collide_capsule((0, 0, -1.7), (0, 0, 1.7), 1.45, mover=core.name)
    for key, ring in rings.items():
        cw.collide_ring((0, 0, 0), (0, 0, 1), RING_SPECS[key][0], 0.4, mover=ring.name)
    cw.export("resonance-relay")


main()
