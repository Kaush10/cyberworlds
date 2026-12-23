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


def build_plinth():
    parts = []
    oct_turn = (0, 0, 22.5)
    tiers = [
        # material, radius, z0, z1
        ("basalt", 8.7, -6.0, 0.45),
        ("basalt", 7.3, 0.45, 1.45),
        ("basalt", 5.9, 1.45, 2.45),
    ]
    for mat, r, z0, z1 in tiers:
        c = r * 0.035
        body = cw.lathe([(0, z0), (r, z0), (r, z1 - c - 0.12), (r - c, z1 - 0.12), (r - c, z1 - 0.1), (0, z1 - 0.1)], mat, 8, closed=False, name="tier")
        cw.place(body, rot=oct_turn)
        cap = cw.lathe([(0, z1 - 0.14), (r + 0.12, z1 - 0.14), (r + 0.16, z1 - 0.06), (r + 0.08, z1), (0, z1)], "alabaster", 8, name="cap")
        cw.place(cap, rot=oct_turn)
        parts += [body, cap]
    drum = [(0, 2.4), (4.5, 2.4), (4.5, 2.62), (4.32, 2.7), (4.25, 2.8), (4.25, 3.85), (4.4, 3.92), (4.4, 4.05), (0, 4.05)]
    parts.append(cw.lathe(drum, "alabaster", 64, name="drum"))
    for z in (2.68, 3.98):
        parts.append(cw.ring(4.38, cw.circle(0.07, 5), "brass", 40, name="drum_collar"))
        cw.place(parts[-1], at=(0, 0, z))
    for z in (3.05, 3.3, 3.55):
        parts.append(cw.ring(4.25, [(-0.02, -0.025), (0.035, -0.025), (0.035, 0.025), (-0.02, 0.025)], "glow", 40, name="staff_line"))
        cw.place(parts[-1], at=(0, 0, z))
    # stairs climbing the tiers at the four quarters
    for k in range(4):
        steps = []
        for i in range(8):
            z_top = 0.45 + 0.25 * (i + 1)
            depth = 7.3 - i * 0.175 - (0.0 if i < 4 else 0.0)
            run = 7.9 - 0.36 * i
            steps.append(cw.box((2.6, 0.5, z_top - 0.2), "alabaster_dark", at=(0, run, (z_top + 0.2) / 2)))
        for s in steps:
            cw.place(s, rot=(0, 0, 90 * k))
        parts += steps
        cheek = cw.box((0.35, 3.2, 2.2), "basalt", at=(1.48, 7.0, 1.3), bevel_width=0.04, segments=1)
        cheek2 = cw.box((0.35, 3.2, 2.2), "basalt", at=(-1.48, 7.0, 1.3), bevel_width=0.04, segments=1)
        for s in (cheek, cheek2):
            cw.place(s, rot=(0, 0, 90 * k))
        parts += [cheek, cheek2]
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


def petal(profile, z0, z1, half, thick, rows=30, cols=9, keel=0.09, name="petal"):
    """One petal centred on +X: alabaster outside, basalt inside, carved keel and edges."""
    outer, inner = [], []
    for i in range(rows + 1):
        q = i / rows
        z = z0 + (z1 - z0) * (1 - (1 - q) ** 1.25)
        r = profile(z)
        th = thick * (1 - 0.7 * q**2) + 0.04
        env = math.sin(PI * min(q / 0.08, 1) * 0.5) * (1 - q**3)
        for j in range(cols + 1):
            p = -1 + 2 * j / cols
            phi = half * p
            bulge = 1 + 0.025 * (1 - p * p) + keel * env * math.exp(-((p / 0.16) ** 2)) / max(r, 0.4)
            edge = 1 - 0.045 * abs(p) ** 6
            ro = r * bulge * edge
            ri = max(r - th, 0.0) * (1 - 0.02 * abs(p) ** 6)
            outer.append(V((ro * math.cos(phi), ro * math.sin(phi), z)))
            inner.append(V((ri * math.cos(phi), ri * math.sin(phi), z - th * 0.15)))
    cols1 = cols + 1
    faces = cw.grid_faces(rows + 1, cols1)
    off = len(outer)
    faces_in = [tuple(off + i for i in reversed(f)) for f in faces]
    ring = list(range(cols1)) + [i * cols1 + cols for i in range(1, rows + 1)]
    ring += [rows * cols1 + j for j in range(cols - 1, -1, -1)] + [i * cols1 for i in range(rows - 1, 0, -1)]
    rim = [(ring[k], ring[(k + 1) % len(ring)], off + ring[(k + 1) % len(ring)], off + ring[k]) for k in range(len(ring))]
    obj = cw.mesh(outer + inner, faces + faces_in + rim, "alabaster", name)
    n_out, n_in = len(faces), len(faces_in)
    set_materials(obj, ["alabaster", "basalt", "alabaster_dark"], lambda poly: 0)
    # classify after normals are recalculated: outward-facing = alabaster
    for poly in obj.data.polygons:
        c = poly.center
        radial = V((c.x, c.y, 0))
        facing = poly.normal.dot(radial.normalized()) if radial.length > 1e-6 else poly.normal.z
        poly.material_index = 0 if facing > 0.35 else (1 if facing < -0.35 else 2)
    cw.weld(obj, 1e-5)
    return obj


def surface_line(profile, z0, z1, phi, offset, count, inward=False):
    pts, nrm = [], []
    for i in range(count):
        z = z0 + (z1 - z0) * i / (count - 1)
        r = profile(z) + offset
        dz = 0.01
        dr = (profile(z + dz) - profile(z - dz)) / (2 * dz)
        n = V((math.cos(phi), math.sin(phi), -dr)).normalized()
        pts.append(V((r * math.cos(phi), r * math.sin(phi), z)))
        nrm.append(-n if inward else n)
    return pts, nrm


def build_petal(outer_whorl):
    if outer_whorl:
        profile, z0, z1, half, thick, hinge_r = OUTER, HINGE_Z, OUTER_TOP, math.radians(29.2), 0.34, 2.45
    else:
        profile, z0, z1, half, thick, hinge_r = INNER, HINGE_Z + 0.1, INNER_TOP, math.radians(28.8), 0.24, 1.98
    parts = [petal(profile, z0, z1, half, thick, rows=18 if outer_whorl else 14, cols=6, keel=0.09 if outer_whorl else 0.06)]
    top = z1 - (2.2 if outer_whorl else 1.6)
    # brass edge beads on the outer face and a glow keel line
    for p in (-0.93, 0.93):
        pts, nrm = surface_line(profile, z0 + 0.25, top, half * p, 0.0, 10)
        parts.append(strip(pts, nrm, inlay_section(0.09, 0.07, 0.06), "brass", "edge"))
    if outer_whorl:
        pts, nrm = surface_line(lambda z: profile(z) * (1 + 0.09 / max(profile(z), 0.4)) if z < top else profile(z), z0 + 0.6, top - 0.6, 0.0, 0.0, 10)
        parts.append(strip(pts, nrm, inlay_section(0.07, 0.05, 0.05), "glow", "keel_glow"))
    # glowing veins inside, revealed when the bud opens
    th = thick
    for p, reach in ((0.0, 0.9), (-0.5, 0.72), (0.5, 0.72)):
        zt = z0 + (z1 - z0) * reach * 0.86
        pts, nrm = surface_line(lambda z: max(profile(z) - th * (1 - 0.7 * ((z - z0) / (z1 - z0)) ** 2) - 0.04, 0.05), z0 + 0.5, zt, half * p, 0.0, 9, inward=True)
        parts.append(strip(pts, nrm, inlay_section(0.07, 0.05, 0.05), "glow", "vein"))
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
    parts = [cw.ring(radius, ring_profile(), mat, 72, name="ring_body")]
    parts.append(cw.ring(radius + 0.135, cw.circle(0.04, 4), "glow", 64, name="ring_glow"))
    parts.append(cw.ring(radius + 0.18, cw.circle(0.03, 4), "brass" if mat != "brass" else "bronze", 64, name="ring_bead"))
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
        gem = cw.crystal(0.1, 0.26, sides=6, waist=0.3, jitter=0.0, name="gem")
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
    core = cw.mesh(verts, faces, "crystal", "core_gem")
    halo = cw.ring(1.34, cw.circle(0.06, 6), "brass", 32, name="halo")
    cw.place(halo, at=(0, 0, -0.88))
    shards = []
    for k in range(5):
        a = math.tau * k / 5 + 0.3
        s = cw.crystal(0.26, 1.1 + 0.15 * (k % 2), sides=5, waist=0.35, jitter=0.0, name="shard")
        cw.place(s, at=(1.2 * math.cos(a), 1.2 * math.sin(a), -1.1), rot=(math.degrees(math.sin(a)) * -0.5 - 20 * math.sin(a), 20 * math.cos(a), 0))
        shards.append(s)
    return [core, halo] + shards


# ---------------------------------------------------------------- assemble


def rest_height(radius, tilt_deg, half_h=0.25):
    floor = DISH_Z + 0.02 + 0.02 * (radius - 2)
    return floor + half_h + radius * math.sin(math.radians(abs(tilt_deg))) + 0.03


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

    awake = {"a": (34, 58, 20), "b": (72, 0, 38), "c": (16, 10, 0)}
    rest = {"a": (2.5, -4.0, 0), "b": (-3.5, 2.0, 0), "c": (1.5, 3.0, 0)}
    for key in "abc":
        mounts[key].location = (0, 0, CORE_AWAKE)
        mounts[key].rotation_euler = [math.radians(v) for v in awake[key]]
    for obj, whorl, angle in petals:
        obj.rotation_euler = (0, math.radians(60 if whorl else 36), math.radians(angle))
    bpy.context.view_layer.update()

    meshes = [body, core] + [p[0] for p in petals] + list(rings.values())
    cw.finish(meshes, max_edge=3.0, ao_distance=4.0, ao_samples=48)

    cw.socket("core", (0, 0, CORE_AWAKE))

    poses = {}
    for obj, whorl, angle in petals:
        full = 60 if whorl else 36
        start, end = (0.24, 0.8) if whorl else (0.3, 0.86)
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
        (0.44, {"location": (0, 0, CORE_REST + 0.2), "rotation_euler": (0, 0, 10)}),
        (0.9, {"location": (0, 0, CORE_AWAKE + 0.25), "rotation_euler": (0, 0, 80)}),
        (1.0, {"location": (0, 0, CORE_AWAKE), "rotation_euler": (0, 0, 90)}),
    ]
    stack = {"a": 29.4, "b": 28.6, "c": 27.8}
    lift = {"a": (0.14, 0.42), "b": (0.09, 0.37), "c": (0.04, 0.32)}
    for key in "abc":
        radius = RING_SPECS[key][0]
        offset = {"a": (0.1, -0.06), "b": (-0.12, 0.05), "c": (0.06, 0.14)}[key]
        z_rest = rest_height(radius, max(abs(v) for v in rest[key]))
        t_lift, t_top = lift[key]
        poses[mounts[key]] = [
            (0.0, {"location": (offset[0], offset[1], z_rest), "rotation_euler": rest[key]}),
            (t_lift, {"location": (offset[0] * 0.5, offset[1] * 0.5, z_rest + 0.35), "rotation_euler": (0, 0, 0)}),
            (t_top, {"location": (0, 0, stack[key]), "rotation_euler": (0, 0, 0)}),
            (0.56, {"location": (0, 0, stack[key] - 0.3), "rotation_euler": tuple(v * 0.15 for v in awake[key])}),
            (0.92, {"location": (0, 0, CORE_AWAKE + 0.1), "rotation_euler": tuple(v * 1.03 for v in awake[key])}),
            (1.0, {"location": (0, 0, CORE_AWAKE), "rotation_euler": awake[key]}),
        ]
    cw.clip("awaken", poses, seconds=1.0)

    for yaw in (0, 45):
        for r, z0, z1 in ((8.7, -6.0, 0.45), (7.3, 0.45, 1.45), (5.9, 1.45, 2.45), (4.3, 2.45, 4.05)):
            side = 2 * r * math.cos(PI / 8)
            cw.collide_box((0, 0, (z0 + z1) / 2), (side, side, z1 - z0), yaw=yaw)
        cw.collide_box((0, 0, DISH_Z), (12.0, 12.0, 0.8), yaw=yaw)
    cw.collide_capsule((0, 0, STEM_Z0 + 2.0), (0, 0, HINGE_Z - 2.0), 2.0)
    cw.export("resonance-relay")


main()
