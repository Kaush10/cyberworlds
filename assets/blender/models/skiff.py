"""Solar-Foil Pilgrim Skiff: the player's craft.

Nose at +Y, origin at hull centre on the waterline. Built in the unfurled pose
(every node at identity rotation), baked, then the `unfurl` clip folds it to t = 0.
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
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
        return (
            (2 * t3 - 3 * t2 + 1) * ys[k]
            + (t3 - 2 * t2 + t) * h[k] * m[k]
            + (-2 * t3 + 3 * t2) * ys[k + 1]
            + (t3 - t2) * h[k] * m[k + 1]
        )

    return f


def bump(x, a, b, skew=1.0):
    if x <= a or x >= b:
        return 0.0
    q = ((x - a) / (b - a)) ** skew
    return math.sin(PI * q) ** 2


def smooth(t):
    t = min(max(t, 0.0), 1.0)
    return t * t * (3 - 2 * t)


def spline(ctrl, n):
    """Catmull-Rom through control points, resampled to n points evenly by arc length."""
    pts = [V(p) for p in ctrl]
    pts = [pts[0] * 2 - pts[1]] + pts + [pts[-1] * 2 - pts[-2]]
    dense = []
    for i in range(1, len(pts) - 2):
        p0, p1, p2, p3 = pts[i - 1], pts[i], pts[i + 1], pts[i + 2]
        for k in range(24):
            t = k / 24
            dense.append(
                0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t**3)
            )
    dense.append(pts[-2])
    return resample(dense, n)


def resample(points, n):
    acc = [0.0]
    for a, b in zip(points, points[1:]):
        acc.append(acc[-1] + (b - a).length)
    out, j = [], 0
    for i in range(n):
        target = acc[-1] * i / (n - 1)
        while j < len(acc) - 2 and acc[j + 1] < target:
            j += 1
        span = acc[j + 1] - acc[j] or 1.0
        out.append(points[j].lerp(points[j + 1], (target - acc[j]) / span))
    return out


def strip(points, normals, section, mat, name="strip", scale=None):
    """Sweep a closed (side, normal) section along points with an explicit normal per point."""
    count, n = len(points), len(section)
    verts = []
    for i, (p, nrm) in enumerate(zip(points, normals)):
        ahead, behind = points[min(i + 1, count - 1)], points[max(i - 1, 0)]
        tangent = (ahead - behind).normalized()
        side = nrm.cross(tangent).normalized()
        up = tangent.cross(side).normalized()
        k = scale(i / (count - 1)) if scale else 1.0
        verts += [p + side * (x * k) + up * y for x, y in section]
    faces = cw.grid_faces(count, n, wrap_cols=True)
    faces += [tuple(reversed(range(n))), tuple((count - 1) * n + i for i in range(n))]
    obj = cw.mesh(verts, faces, mat, name)
    cw.weld(obj)
    return obj


def tube(points, radius, mat, sides=10, up=(0, 0, 1), name="tube"):
    scale = radius if callable(radius) else (lambda t: radius)
    return cw.sweep(cw.circle(1.0, sides), points, mat, up=up, scale=scale, name=name)


def orient(obj, at, normal, roll=0.0):
    rot = V(normal).normalized().to_track_quat("Z", "Y").to_matrix().to_4x4()
    obj.data.transform(Matrix.Translation(V(at)) @ rot @ Matrix.Rotation(roll, 4, "Z"))
    return obj


def ellipsoid(radii, mat, at=(0, 0, 0), segments=20, rings=12, name="ellipsoid"):
    profile = [(math.sin(PI * i / rings), math.cos(PI * i / rings)) for i in range(rings + 1)]
    obj = cw.lathe(profile, mat, segments, name=name)
    return cw.place(obj, at=at, scale=tuple(radii))


def stud(at, normal, radius, mat="glow", height=None):
    h = height or radius * 0.7
    profile = [(0, -h * 0.6), (radius, -h * 0.6), (radius, 0), (radius * 0.82, h * 0.55), (radius * 0.45, h * 0.9), (0, h)]
    return orient(cw.lathe(profile, mat, 8, name="stud"), at, normal)


def carve(target, cutter):
    """Boolean-subtract `cutter`; new faces keep the cutter's material."""
    cw._apply(target, "BOOLEAN", operation="DIFFERENCE", solver="EXACT", object=cutter, material_mode="TRANSFER")
    cw.delete(cutter)
    return target


def refine(obj, inside, max_len=0.06, rounds=3):
    """Even out a boolean seam: triangulate, beautify and split long edges near it."""
    import bmesh

    bm = bmesh.new()
    bm.from_mesh(obj.data)
    faces = [f for f in bm.faces if inside(f.calc_center_median())]
    bmesh.ops.triangulate(bm, faces=faces)
    for _ in range(rounds):
        edges = [e for e in bm.edges if e.calc_length() > max_len and all(inside(v.co) for v in e.verts)]
        if not edges:
            break
        bmesh.ops.subdivide_edges(bm, edges=edges, cuts=1, use_grid_fill=True)
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
    faces = [f for f in bm.faces if inside(f.calc_center_median())]
    # In the order they are met: a set would order edges by address, and give a different hull every build.
    edges = list(dict.fromkeys(e for f in faces for e in f.edges if all(inside(v.co) for v in e.verts)))
    bmesh.ops.beautify_fill(bm, faces=faces, edges=edges)
    bm.to_mesh(obj.data)
    bm.free()


def bead_section(width, height, n=10, sink=0.4):
    """Rounded bead, flat underside sunk `sink` of its height below the path."""
    pts = []
    for i in range(n + 1):
        a = PI * i / n
        pts.append((-math.cos(a) * width / 2, height * (1 - sink) * math.sin(a) ** 0.8))
    pts += [(width / 2 * 0.9, -height * sink), (-width / 2 * 0.9, -height * sink)]
    return pts


def ribbon_section(width, height, sink=0.5):
    w, h = width / 2, height
    return [(-w, -h * sink), (w, -h * sink), (w, h * (1 - sink) * 0.45), (w * 0.55, h * (1 - sink)), (-w * 0.55, h * (1 - sink)), (-w, h * (1 - sink) * 0.45)]


# ---------------------------------------------------------------- hull surface

Y0, LENGTH = -3.70, 7.25
W = pchip([(0, 0.07), (0.06, 0.20), (0.18, 0.48), (0.32, 0.70), (0.45, 0.79), (0.58, 0.74), (0.72, 0.56), (0.85, 0.32), (0.94, 0.13), (1.0, 0.012)])
ZC = pchip([(0, 0.42), (0.07, 0.28), (0.2, 0.16), (0.35, 0.125), (0.5, 0.12), (0.8, 0.16), (1.0, 0.30)])
HU = pchip([(0, 0.05), (0.07, 0.14), (0.2, 0.22), (0.45, 0.32), (0.7, 0.25), (0.9, 0.11), (1.0, 0.012)])
HB = pchip([(0, 0.04), (0.07, 0.12), (0.25, 0.27), (0.45, 0.33), (0.7, 0.25), (0.9, 0.11), (1.0, 0.012)])
PU, PB = 2.6, 1.8


def to_u(y):
    return (y - Y0) / LENGTH


def ridge(y, x):
    aft = 0.07 * bump(y, -3.35, -1.30, 1.6) * math.exp(-((x / 0.16) ** 2))
    cowl = 0.05 * bump(y, 0.1, 1.5, 0.6) * math.exp(-((x / 0.38) ** 2))
    fore = 0.025 * bump(y, 1.5, 3.3) * math.exp(-((x / 0.09) ** 2))
    return aft + cowl + fore


def hull_point(u, t):
    """t in [0, 2): 0 = starboard chine, 0.5 = deck centre, 1 = port chine, 1.5 = keel."""
    y = Y0 + LENGTH * u
    w, zc = W(u), ZC(u)
    c, s = math.cos(PI * t), math.sin(PI * t)
    x = w * c
    if s >= 0:
        z = zc + HU(u) * max(0.0, 1 - abs(c) ** PU) ** (1 / PU) + ridge(y, x)
    else:
        z = zc - HB(u) * max(0.0, 1 - abs(c) ** PB) ** (1 / PB)
    return V((x, y, z))


def deck_z(x, y):
    u = to_u(y)
    c = min(1.0, abs(x) / W(u))
    return ZC(u) + HU(u) * (1 - c**PU) ** (1 / PU) + ridge(y, x)


def deck_normal(x, y):
    e = 1e-3
    dx = V((2 * e, 0, deck_z(x + e, y) - deck_z(x - e, y)))
    dy = V((0, 2 * e, deck_z(x, y + e) - deck_z(x, y - e)))
    return dx.cross(dy).normalized()


def hull_frame(u, t):
    e = 1e-4
    p = hull_point(u, t)
    du = hull_point(min(u + e, 1), t) - hull_point(max(u - e, 0), t)
    dt = hull_point(u, t + e) - hull_point(u, t - e)
    n = du.cross(dt).normalized()
    if n.dot(p - V((0, p.y, ZC(u)))) < 0:
        n = -n
    return p, n


def hull_line(u0, u1, t_of_u, count=40):
    us = [u0 + (u1 - u0) * i / (count - 1) for i in range(count)]
    frames = [hull_frame(u, t_of_u(u)) for u in us]
    return [f[0] for f in frames], [f[1] for f in frames]


T_SAMPLES = [0.5 + 0.5 * math.copysign(abs(-1 + 2 * k / 28) ** 1.3, -1 + 2 * k / 28) for k in range(28)]
T_SAMPLES += [1 + k / 20 for k in range(20)]


def build_hull():
    stations = 64
    sections = []
    for j in range(stations):
        u = 0.5 - 0.5 * math.cos(PI * j / (stations - 1))
        sections.append([hull_point(u, t) for t in T_SAMPLES])
    hull = cw.loft(sections, "ceramic", name="hull")
    hull.data.materials.append(bpy_mat("lacquer"))
    for poly in hull.data.polygons:
        c = poly.center
        u = to_u(c.y)
        if c.z < ZC(u) or abs(c.x) > 0.982 * W(u):
            poly.material_index = 1
    return hull


def bpy_mat(name):
    import bpy

    return bpy.data.materials[name]


# ---------------------------------------------------------------- cockpit

YC = -0.50


def cockpit_outline(k=1.0, n=72):
    pts = []
    for i in range(n):
        a = math.tau * i / n
        s, c = math.sin(a), math.cos(a)
        y = YC + k * (1.05 if s > 0 else 0.85) * s
        x = k * 0.40 * c * (1 - 0.45 * max(s, 0) ** 1.5)
        pts.append((x, y))
    return pts


def build_cockpit(hull):
    lo = [V((x, y, 0.04)) for x, y in cockpit_outline(0.93)]
    hi = [V((x, y, 1.0)) for x, y in cockpit_outline(1.09)]
    carve(hull, cw.loft([lo, hi], "lacquer", name="cutter"))
    refine(hull, lambda co: co.z > 0.2 and abs(co.x) < 0.62 and -1.6 < co.y < 0.8, 0.07)
    rim = [V((x, y, deck_z(x, y))) for x, y in cockpit_outline(1.0, 50)]
    coaming = cw.sweep(bead_section(0.075, 0.075, 6), rim, "brass", closed_path=True, name="coaming")
    outer = [V((x, y, deck_z(x, y))) for x, y in cockpit_outline(1.085, 46)]
    bead = cw.sweep(bead_section(0.022, 0.03, 4), outer, "brass", closed_path=True, name="bead")
    return [coaming, bead]


def enamel(y0, y1, half_width, lift=0.014, na=20, nb=6):
    """A lacquer cell inlaid on the deck between y0 and y1, bordered in brass."""
    top, bot = [], []
    for ia in range(na + 1):
        a = ia / na
        y = y0 + (y1 - y0) * a
        hw = half_width(a)
        for ib in range(nb + 1):
            x = hw * (-1 + 2 * ib / nb)
            z = deck_z(x, y)
            top.append(V((x, y, z + lift)))
            bot.append(V((x, y, z - 0.012)))
    cols = nb + 1
    faces = cw.grid_faces(na + 1, cols)
    off = len(top)
    faces += [tuple(off + i for i in reversed(f)) for f in faces]
    ring = list(range(cols)) + [ia * cols + nb for ia in range(1, na + 1)]
    ring += [na * cols + ib for ib in range(nb - 1, -1, -1)] + [ia * cols for ia in range(na - 1, 0, -1)]
    for i in range(len(ring)):
        a, b = ring[i], ring[(i + 1) % len(ring)]
        faces.append((a, b, off + b, off + a))
    cell = cw.mesh(top + bot, faces, "lacquer", "enamel")
    cw.weld(cell, 1e-5)
    outline = []
    for ia in range(na + 1):
        a = ia / na
        y = y0 + (y1 - y0) * a
        outline.append((half_width(a), y))
    loop = outline[::2] + [(-x, y) for x, y in reversed(outline[1:-1:2])]
    path = [V((x, y, deck_z(x, y) + lift * 0.6)) for x, y in loop]
    border = cw.sweep(bead_section(0.026, 0.034, 4), path, "brass", closed_path=True, name="border")
    return [cell, border]


# ---------------------------------------------------------------- pilgrim

YP = -0.62
# z, centre y, half width, half depth, squareness: the seated figure from hem to hood peak
FIGURE = [
    (0.04, 0.03, 0.35, 0.37, 2.0),
    (0.09, 0.015, 0.325, 0.335, 2.0),
    (0.16, 0.005, 0.305, 0.31, 2.05),
    (0.26, -0.005, 0.29, 0.275, 2.15),
    (0.40, -0.02, 0.265, 0.22, 2.3),
    (0.54, -0.03, 0.235, 0.165, 2.7),
    (0.62, -0.03, 0.215, 0.14, 3.2),
    (0.68, -0.03, 0.17, 0.125, 2.6),
    (0.73, -0.025, 0.128, 0.122, 2.1),
    (0.80, -0.02, 0.134, 0.146, 2.0),
    (0.89, -0.025, 0.132, 0.152, 2.0),
    (0.96, -0.035, 0.117, 0.139, 2.0),
    (1.01, -0.05, 0.09, 0.108, 2.0),
    (1.045, -0.068, 0.052, 0.064, 2.0),
    (1.062, -0.08, 0.008, 0.01, 2.0),
]
FIG = [pchip([(row[0], row[k]) for row in FIGURE]) for k in range(1, 5)]
ROBE_TOP, HOOD_BASE = 0.66, 0.74


def back_of(a):
    return max(0.0, -math.sin(a))


def robe_folds(a, z):
    """Radial gain of the robe at angle a (0 = right, -pi/2 = back) and height z."""
    if z < ROBE_TOP:
        depth = 0.034 * (1 - z / ROBE_TOP) ** 0.8 + 0.007
        phase = 9 * a + 0.6 + 3.2 * z + 0.5 * math.sin(3 * a)
        ridge = (0.5 + 0.5 * math.cos(phase)) ** 2.5 * 2 - 0.45
        hem = 0.035 * smooth((0.11 - z) / 0.07) * math.cos(11 * a + 1.3)
        return 1 + depth * ridge * (0.35 + 0.65 * back_of(a)) + hem
    if z > HOOD_BASE:
        q = smooth((z - HOOD_BASE) / 0.05) * smooth((1.05 - z) / 0.12)
        crease = (0.5 + 0.5 * math.cos(7 * a + 1.6 + 5 * (z - HOOD_BASE))) ** 3 * 2 - 0.5
        return 1 + 0.065 * q * crease * (0.3 + 0.7 * back_of(a))
    return 1.0


def figure_point(a, z, grow=0.0, folds=True):
    cy, rx, ry, p = (f(z) for f in FIG)
    k = robe_folds(a, z) if folds else 1.0
    c, s = math.cos(a), math.sin(a)
    x = (rx * k + grow) * math.copysign(abs(c) ** (2 / p), c)
    y = (ry * k + grow) * math.copysign(abs(s) ** (2 / p), s)
    return V((x, YP + cy + y, z))


def capelet_hem(a):
    return 0.47 - 0.085 * back_of(a) ** 1.5 + 0.012 * math.cos(6 * a)


def capelet_point(a, v, inner=False):
    """The shoulder cape: hugs the neck at v = 0 and flares into deep folds at its hem, v = 1."""
    z = 0.7 + (capelet_hem(a) - 0.7) * v
    phase = 8 * a + 0.4 + 0.25 * math.sin(2 * a)
    fold = (0.004 + 0.03 * v**1.3) * ((0.5 + 0.5 * math.cos(phase)) ** 2.2 * 2 - 0.55)
    grow = 0.03 * v**0.8 + fold - (0.008 if inner else 0.0) - 0.004
    return figure_point(a, z, grow, folds=False)


def build_pilgrim():
    n = 54
    angles = [math.tau * i / n for i in range(n)]
    heights = [0.04, 0.06, 0.09, 0.13, 0.18, 0.25, 0.32, 0.40, 0.47, 0.54, 0.59, 0.63, 0.68, 0.73, 0.78, 0.84, 0.89, 0.93, 0.97, 1.01, 1.04, 1.062]
    body = cw.loft([[figure_point(a, z) for a in angles] for z in heights], "cloth", name="robe")
    rows = [[capelet_point(a, v / 5) for a in angles] for v in range(6)]
    rows += [[capelet_point(a, v / 5, inner=True) for a in angles] for v in range(5, -1, -1)]
    capelet = cw.loft(rows, "cloth", cap=False, name="capelet")
    piping = cw.sweep(cw.circle(0.009, 5), [capelet_point(a, 1.0) for a in angles[::2]], "brass", closed_path=True, name="piping")
    tail_path = spline([(0, YP - 0.12, 1.02), (0, YP - 0.2, 0.98), (0, YP - 0.226, 0.88), (0, YP - 0.214, 0.78), (0, YP - 0.2, 0.69)], 18)
    tail = cw.sweep(cw.circle(1.0, 10, 0.45), tail_path, "cloth", up=(1, 0, 0), scale=lambda t: (0.058 * (1 - 0.7 * t), 0.05 * (1 - 0.55 * t)), name="liripipe")
    tassel = ellipsoid((0.022, 0.022, 0.04), "brass", at=(0, YP - 0.2, 0.675), segments=10, rings=6)
    face = ellipsoid((0.08, 0.06, 0.092), "basalt", at=(0, YP + 0.08, 0.875), segments=16, rings=8)
    rim_pts = [V((0.09 * math.cos(a), YP + 0.122 - 0.035 * math.sin(a) ** 2, 0.876 + 0.106 * math.sin(a))) for a in (math.tau * i / 36 for i in range(36))]
    rim = cw.sweep(cw.circle(0.014, 6), rim_pts, "brass", up=(0, 1, 0), closed_path=True, name="hood_rim")
    neck = [figure_point(a, 0.722 - 0.012 * back_of(a), 0.012) for a in angles]
    roll = cw.sweep(cw.circle(0.034, 6, 0.8), neck[::2], "cloth", closed_path=True, name="cowl")
    collar = cw.ring(0.128, cw.circle(0.012, 6), "brass", 36, name="collar")
    cw.place(collar, at=(0, YP - 0.025, 0.752), scale=(1, 0.95, 1))
    parts = [body, capelet, piping, tail, tassel, face, rim, roll, collar]
    parts += build_satchel()
    for side in (1, -1):
        arm = spline([(side * 0.2, YP - 0.02, 0.61), (side * 0.262, YP + 0.07, 0.5), (side * 0.282, YP + 0.16, 0.44)], 12)
        parts.append(tube(arm, lambda t: 0.052 + 0.022 * t**1.5, "cloth", 10, name="sleeve"))
        cuff = cw.ring(0.07, cw.circle(0.008, 5), "brass", 16, name="cuff")
        orient(cuff, (side * 0.282, YP + 0.163, 0.438), (side * 0.15, 1, -0.45))
        parts.append(cuff)
        parts.append(ellipsoid((0.036, 0.05, 0.034), "alabaster_dark", at=(side * 0.29, YP + 0.205, 0.43), segments=10, rings=6))
    yoke = spline([(-0.31, YP + 0.2, 0.425), (-0.2, YP + 0.33, 0.445), (0, YP + 0.39, 0.46), (0.2, YP + 0.33, 0.445), (0.31, YP + 0.2, 0.425)], 18)
    parts.append(tube(yoke, 0.014, "brass", 8, name="yoke"))
    for side in (1, -1):
        parts.append(ellipsoid((0.02, 0.02, 0.02), "bronze", at=(side * 0.318, YP + 0.188, 0.424), segments=8, rings=5))
    post = [V((0, YP + 0.39, 0.46)), V((0, YP + 0.47, 0.26)), V((0, YP + 0.5, 0.05))]
    parts.append(tube(post, 0.02, "bronze", 8, up=(1, 0, 0), name="helm_post"))
    return parts


def surface_frame(a, z, lift):
    """A point standing `lift` off the robe or capelet at (a, z), with its outward normal and tangent."""
    over = smooth((z - capelet_hem(a) + 0.03) / 0.05)
    p = figure_point(a, z, lift + over * 0.036, folds=False)
    e = 1e-3
    da = figure_point(a + e, z, lift + over * 0.036, folds=False) - figure_point(a - e, z, lift + over * 0.036, folds=False)
    dz = figure_point(a, z + e, lift, folds=False) - figure_point(a, z - e, lift, folds=False)
    return p, da.cross(dz).normalized(), da.normalized()


def build_satchel():
    """A shoulder strap from the right shoulder across the back to a satchel on the left hip."""
    pts, nrm = [], []
    for i in range(22):
        t = i / 21
        a = -0.06 * PI - 0.8 * PI * t
        z = 0.705 - 0.43 * t + 0.05 * math.sin(PI * t)
        p, n, _ = surface_frame(a, z, 0.016)
        pts.append(p)
        nrm.append(n)
    strap = strip(pts, nrm, ribbon_section(0.05, 0.014, 0.3), "lacquer", "strap")
    p, n, tangent = surface_frame(-0.84 * PI, 0.25, 0.05)
    if n.cross(tangent).z < 0:
        tangent = -tangent
    frame = Matrix((tangent, n.cross(tangent), n)).transposed().to_4x4()
    bag = cw.box((0.22, 0.17, 0.075), "lacquer", bevel_width=0.022, segments=2)
    flap = cw.box((0.232, 0.1, 0.016), "lacquer", at=(0, 0.045, 0.043), bevel_width=0.006, segments=1)
    clasp = cw.box((0.034, 0.042, 0.016), "brass", at=(0, 0.0, 0.05), bevel_width=0.005, segments=1)
    for obj in (bag, flap, clasp):
        obj.data.transform(Matrix.Translation(p) @ frame)
    ring_at, ring_n, _ = surface_frame(-0.45 * PI, 0.53, 0.032)
    buckle = orient(cw.ring(0.028, cw.circle(0.007, 5), "brass", 14, name="buckle"), ring_at, ring_n)
    return [strap, bag, flap, clasp, buckle]


# ---------------------------------------------------------------- crook and lantern

TIP = V((0, 3.46, 1.97))
CROOK_Y = 1.98


def build_crook():
    base_z = deck_z(0, CROOK_Y)
    path = spline(
        [(0, CROOK_Y, base_z - 0.1), (0, CROOK_Y - 0.03, 0.8), (0, CROOK_Y + 0.02, 1.45), (0, CROOK_Y + 0.2, 1.98), (0, 2.56, 2.31), (0, 2.98, 2.37), (0, 3.32, 2.22), (0, 3.46, 2.0)], 42
    )
    staff = tube(path, lambda t: 0.05 - 0.026 * t, "bronze", 10, up=(1, 0, 0), name="staff")
    socket_profile = [(0.0, base_z - 0.05), (0.15, base_z - 0.05), (0.14, base_z + 0.02), (0.085, base_z + 0.08), (0.066, base_z + 0.22), (0.08, base_z + 0.26), (0.0, base_z + 0.28)]
    foot = cw.lathe(socket_profile, "brass", 24, name="foot")
    cw.place(foot, at=(0, CROOK_Y, 0))
    parts = [staff, foot]
    for t in (0.24, 0.5, 0.965):
        i = int(t * (len(path) - 1))
        parts.append(tube(path[max(i - 1, 0) : i + 2], 0.05 - 0.026 * t + 0.014, "brass", 12, up=(1, 0, 0), name="collar"))
    for t in (0.58, 0.68, 0.78, 0.87):
        i = int(t * (len(path) - 1))
        p, q = path[i], path[i + 1]
        tangent = (q - p).normalized()
        outward = p - V((0, 2.74, 1.92))
        outward = (outward - tangent * outward.dot(tangent)).normalized()
        leaf = [p, p + outward * 0.07 + tangent * 0.02, p + outward * 0.11 - tangent * 0.03, p + outward * 0.085 - tangent * 0.075]
        parts.append(tube(spline(leaf, 9), lambda t: 0.018 * (1 - 0.8 * t), "brass", 6, up=(1, 0, 0), name="crocket"))
    parts.append(ellipsoid((0.032, 0.032, 0.042), "brass", at=TIP, segments=12, rings=8))
    return parts


def build_lantern():
    top = TIP + V((0, 0, -0.045))
    ring = cw.ring(0.028, cw.circle(0.008, 6), "brass", 16, name="link")
    cw.place(ring, at=top, rot=(0, 90, 0))
    rod = tube([top + V((0, 0, -0.02)), top + V((0, 0, -0.12))], 0.01, "brass", 6, up=(1, 0, 0), name="rod")
    cz = top.z - 0.12
    cap_profile = [(0.0, cz), (0.025, cz), (0.03, cz - 0.03), (0.075, cz - 0.07), (0.098, cz - 0.085), (0.092, cz - 0.1), (0.0, cz - 0.1)]
    cap = cw.lathe(cap_profile, "bronze", 24, name="cap")
    cw.place(cap, at=(0, top.y, 0))
    gem = cw.crystal(0.088, 0.34, sides=6, waist=0.5, jitter=0.0, name="gem")
    cw.place(gem, at=(0, top.y, cz - 0.08), rot=(180, 0, 0))
    gem_centre = V((0, top.y, cz - 0.08 - 0.17))
    parts = [ring, rod, cap, gem]
    for i in range(6):
        a = math.tau * (i + 0.5) / 6
        d = V((math.cos(a), math.sin(a), 0))
        cage = [V((0, top.y, cz - 0.095)) + d * 0.088, gem_centre + d * 0.104 + V((0, 0, 0.06)), gem_centre + d * 0.088 - V((0, 0, 0.1)), V((0, top.y, cz - 0.44)) + d * 0.012]
        parts.append(tube(spline(cage, 12), 0.0075, "brass", 6, name="cage"))
    drop = cw.lathe([(0.0, 0.0), (0.02, -0.01), (0.026, -0.04), (0.012, -0.075), (0.0, -0.1)], "brass", 12, name="drop")
    cw.place(drop, at=(0, top.y, cz - 0.435))
    parts.append(drop)
    return parts, gem_centre


# ---------------------------------------------------------------- hull dressing


def build_dressing():
    parts = []
    # chine rub rail at the enamel line
    for side in (0.0, 1.0):
        pts, nrm = hull_line(0.03, 0.975, lambda u: 0.06 if side == 0 else 0.94, 46)
        parts.append(strip(pts, nrm, ribbon_section(0.034, 0.04, 0.45), "brass", "chine", scale=lambda t: 0.5 + 0.5 * math.sin(PI * t) ** 0.4))
    # gunwale pinstripe
    for side in (0, 1):
        tt = 0.14 if side == 0 else 0.86
        pts, nrm = hull_line(0.04, 0.96, lambda u: tt, 30)
        parts.append(strip(pts, nrm, ribbon_section(0.024, 0.03), "brass", "stripe", scale=lambda t: 0.4 + 0.6 * math.sin(PI * t) ** 0.5))
    # lateral lines on the enamel flanks
    for side in (1.14, 1.86):
        pts, nrm = hull_line(0.07, 0.93, lambda u: side + (-0.1 if side < 1.5 else 0.1) * smooth((u - 0.5) / 0.45), 30)
        parts.append(strip(pts, nrm, ribbon_section(0.02, 0.03), "brass", "lateral", scale=lambda t: 0.3 + 0.7 * math.sin(PI * t) ** 0.6))
    # foredeck spine from the crook to the needle, and the stern spine
    for u0, u1 in ((to_u(CROOK_Y + 0.14), 0.985), (0.025, to_u(-3.22))):
        pts, nrm = hull_line(u0, u1, lambda u: 0.5, 24)
        parts.append(strip(pts, nrm, ribbon_section(0.03, 0.03), "brass", "spine"))
    # enamel cells on the foredeck and the aft spine
    parts += enamel(0.80, 1.80, lambda a: 0.15 * math.sin(PI * a) ** 0.7 + 0.004)
    parts += enamel(-3.18, -1.50, lambda a: 0.125 * math.sin(PI * a**0.8) ** 0.6 + 0.004)
    for i, y in enumerate((-1.78, -2.08, -2.38, -2.68, -2.96)):
        z = deck_z(0, y) + 0.014
        parts.append(stud((0, y, z), deck_normal(0, y), 0.03 - 0.003 * i))
    for y in (1.06, 1.3, 1.54):
        z = deck_z(0, y) + 0.014
        parts.append(stud((0, y, z), deck_normal(0, y), 0.022))
    # keel channel and crystal keel
    pts, nrm = hull_line(0.06, 0.9, lambda u: 1.5, 48)
    parts.append(strip(pts, nrm, ribbon_section(0.08, 0.05), "bronze", "keel_channel", scale=lambda t: 0.4 + 0.6 * math.sin(PI * t) ** 0.4))
    sections = []
    y0, y1 = -2.55, 1.6
    for i in range(30):
        q = i / 29
        y = y0 + (y1 - y0) * q
        zb = ZC(to_u(y)) - HB(to_u(y))
        env = math.sin(PI * q) ** 0.5
        depth = 0.11 * env * (0.75 + 0.25 * math.cos(3 * PI * q) ** 2) + 0.006
        wd = 0.02 * env + 0.003
        sections.append([V((0, y, zb + 0.03)), V((wd, y, zb - depth * 0.2)), V((wd * 0.5, y, zb - depth * 0.72)), V((0, y, zb - depth)), V((-wd * 0.5, y, zb - depth * 0.72)), V((-wd, y, zb - depth * 0.2))])
    parts.append(cw.loft(sections, "crystal", name="keel_blade"))
    # wing shoulder fairings
    for side in (1, -1):
        parts.append(ellipsoid((0.10, 0.42, 0.13), "bronze", at=(side * 0.69, 0.02, 0.37), segments=16, rings=10))
        band = cw.ring(1.0, cw.circle(0.07, 6), "brass", 20, name="pod_band")
        cw.place(band, at=(side * 0.69, 0.16, 0.37), rot=(90, 0, 0), scale=(0.1, 0.132, 0.35))
        parts.append(band)
    # stern jewel and bow needle
    sz = ZC(0.0)
    collar = cw.lathe([(0.0, 0.03), (0.1, 0.03), (0.11, 0.0), (0.095, -0.05), (0.06, -0.08), (0.0, -0.08)], "bronze", 20, name="stern_collar")
    cw.place(collar, at=(0, Y0 + 0.03, sz), rot=(90, 0, 0))
    parts.append(collar)
    nose = Y0 + LENGTH
    needle = cw.lathe([(0.0, -0.06), (0.035, -0.06), (0.04, 0.0), (0.026, 0.05), (0.012, 0.2), (0.0, 0.34)], "brass", 12, name="needle")
    cw.place(needle, at=(0, nose - 0.04, ZC(1.0)), rot=(-90, 0, 0))
    parts.append(needle)
    return parts


# ---------------------------------------------------------------- stern and belongings

RING_AT = V((0, -3.86, 0.80))


def build_stern():
    """A swan-neck stern post carrying a brass rosette with the keel crystal at its heart."""
    base = V((0, -3.2, deck_z(0, -3.2) - 0.02))
    neck = spline([base, (0, -3.5, ZC(to_u(-3.5)) + 0.09), (0, -3.74, 0.5), (0, -3.86, 0.6), RING_AT - V((0, 0, 0.13))], 24)
    parts = [tube(neck, lambda t: 0.05 - 0.022 * t, "ceramic", 10, up=(1, 0, 0), name="stern_post")]
    for t in (0.42, 0.97):
        i = int(t * (len(neck) - 1))
        parts.append(tube(neck[i - 1 : i + 2], 0.05 - 0.022 * t + 0.012, "brass", 12, up=(1, 0, 0), name="stern_collar"))
    rosette = cw.ring(0.125, cw.circle(0.016, 6), "brass", 32, name="rosette")
    inner = cw.ring(0.082, cw.circle(0.008, 5), "bronze", 28, name="rosette_inner")
    for ring in (rosette, inner):
        cw.place(ring, at=RING_AT, rot=(90, 0, 0))
    parts += [rosette, inner]
    for k in range(8):
        a = math.tau * (k + 0.5) / 8
        d = V((math.cos(a), 0, math.sin(a)))
        parts.append(tube([RING_AT + d * 0.05, RING_AT + d * 0.118], 0.006, "brass", 5, up=(0, 1, 0), name="spoke"))
    gem = cw.crystal(0.05, 0.13, sides=6, waist=0.5, jitter=0.0, name="stern_gem")
    cw.place(gem, at=RING_AT + V((0, 0.065, 0)), rot=(90, 0, 0))
    parts.append(gem)
    for k in range(4):
        a = math.tau * k / 4 + PI / 4
        parts.append(stud(RING_AT + V((math.cos(a) * 0.125, -0.012, math.sin(a) * 0.125)), (0, -1, 0), 0.012))
    drop = cw.lathe([(0.0, 0.0), (0.016, -0.01), (0.02, -0.035), (0.01, -0.06), (0.0, -0.075)], "brass", 10, name="drop")
    cw.place(drop, at=RING_AT - V((0, 0, 0.142)))
    parts.append(drop)
    return parts


def build_seams():
    """Thin bronze seams between the ceramic deck plates aft of the cockpit."""
    parts = []
    for y in (-1.95, -2.28, -2.6, -2.9):
        u = to_u(y)
        x0 = 0.125 * math.sin(PI * ((y + 3.18) / 1.68) ** 0.8) ** 0.6 + 0.03
        x1 = 0.93 * W(u)
        for side in (1, -1):
            pts = [V((side * (x0 + (x1 - x0) * i / 7), y, deck_z(x0 + (x1 - x0) * i / 7, y) + 0.002)) for i in range(8)]
            parts.append(tube(pts, 0.007, "bronze", 5, up=(0, 1, 0), name="seam"))
    return parts


def build_belongings():
    """A traveller's things lashed to the aft deck: a bedroll, a flask, a coil of cord."""
    parts = []
    y = -1.66
    z = deck_z(0, y) + 0.085
    roll = cw.lathe([(0, -0.29), (0.07, -0.3), (0.088, -0.285), (0.092, -0.25), (0.092, 0.25), (0.088, 0.285), (0.07, 0.3), (0, 0.29)], "alabaster_dark", 16, name="bedroll")
    cw.place(roll, at=(0, y, z), rot=(0, 90, 0))
    parts.append(roll)
    for k in range(3):
        r = 0.025 + 0.022 * k
        spiral = cw.ring(r, cw.circle(0.0045, 4), "alabaster", 12, name="roll_end")
        for side in (1, -1):
            parts.append(cw.place(cw.copy(spiral), at=(side * (0.297 - 0.004 * k), y, z), rot=(0, 90, 0)))
        cw.delete(spiral)
    for x in (-0.17, 0.17):
        band = cw.ring(0.095, cw.circle(0.011, 5), "lacquer", 18, name="tie")
        cw.place(band, at=(x, y, z), rot=(0, 90, 0))
        parts.append(band)
        cord = spline([(x, y, z - 0.07), (x * 1.3, y - 0.12, deck_z(x * 1.3, y - 0.12) + 0.02), (x * 1.6, y - 0.2, deck_z(x * 1.6, y - 0.2) + 0.008)], 8)
        parts.append(tube(cord, 0.006, "lacquer", 5, name="cord"))
        parts.append(stud((x * 1.6, y - 0.2, deck_z(x * 1.6, y - 0.2) + 0.006), deck_normal(x * 1.6, y - 0.2), 0.016, "brass"))
    fy = -2.12
    fx = 0.31
    flask = cw.lathe([(0, 0), (0.05, 0.004), (0.068, 0.05), (0.062, 0.1), (0.032, 0.14), (0.022, 0.17), (0.026, 0.19), (0.016, 0.2), (0, 0.2)], "verdigris", 14, name="flask")
    cw.place(flask, at=(fx, fy, deck_z(fx, fy) - 0.01), rot=(-8, 6, 0))
    parts.append(flask)
    coil_y, coil_x = -2.5, -0.3
    pts = []
    for i in range(48):
        t = i / 47
        a = t * 2.6 * math.tau
        r = 0.075 + 0.008 * math.sin(3 * a)
        pts.append(V((coil_x + r * math.cos(a), coil_y + r * math.sin(a) * 0.9, deck_z(coil_x, coil_y) + 0.01 + 0.012 * t)))
    parts.append(tube(pts, 0.0085, "alabaster_dark", 5, name="coil"))
    return parts


# ---------------------------------------------------------------- wings
#
# Each wing is a cambered quilt of thin foil cells stitched by brass ribs and veins.
# A piano hinge across the chord joins the inner wing to the tip: both leaves rise to
# its barrel, so the open wing is one sweep and the tip folds flat over the inner.

PIVOT = V((-0.70, 0.12, 0.50))
S_HINGE, S_TIP = 2.64, 5.28
HINGE_H, BARREL = 0.08, 0.026
LEAF_H = HINGE_H - BARREL
LE = pchip([(0, 0.62), (0.8, 0.76), (1.8, 0.84), (2.6, 0.84), (3.4, 0.76), (4.1, 0.6), (4.7, 0.36), (5.1, 0.13), (5.3, -0.02)])
TE = pchip([(0, 0.0), (1.2, -0.03), (2.6, -0.05), (3.6, -0.06), (4.4, -0.07), (5.3, -0.06)])
INNER_RIBS = [(0.0, 0.0), (0.38, 0.44), (0.76, 0.86), (1.14, 1.28), (1.52, 1.68), (1.9, 2.06), (2.27, 2.38), (S_HINGE - BARREL, S_HINGE - BARREL)]
TIP_RIBS = [(S_HINGE + BARREL, S_HINGE + BARREL), (3.0, 3.1), (3.36, 3.5), (3.72, 3.9), (4.08, 4.28), (4.46, 4.64), (4.84, 5.0), (S_TIP, S_TIP)]
CELL_SPLITS = (0.0, 0.34, 0.67, 1.0)


def wpt(s, c, z=0.0):
    return V((PIVOT.x - s, PIVOT.y + c, PIVOT.z + z))


def lift(s):
    """Both leaves rise to meet the underside of the hinge barrel, so folded they lie a barrel apart."""
    return LEAF_H * smooth(1 - abs(s - S_HINGE) / 0.3)


def upsweep(s):
    return 0.06 * smooth((s - 3.5) / 1.8) ** 2


def camber(s, a):
    fade = (1 - lift(s) / LEAF_H) ** 1.5
    depth = (0.075 - 0.04 * min(s / S_TIP, 1.0)) * fade
    q = min(max(a, 0.0), 1.0) ** 0.7
    return depth * 4 * q * (1 - q)


def surface(s, c, a, z=0.0):
    """A point on the wing's mid-surface: `a` runs 0 at the leading edge to 1 at the trailing edge."""
    return wpt(s, c, lift(s) + upsweep(s) + camber(s, a) + z)


def along_rib(rib, a):
    s_le, s_te = rib
    return s_le + (s_te - s_le) * a, LE(s_le) * (1 - a) + TE(s_te) * a


def slab(grid, rows, cols, thick, mat, name):
    """A thin closed sheet from a rows x cols grid of mid-surface points."""
    up = V((0, 0, thick / 2))
    top, bot = [p + up for p in grid], [p - up for p in grid]
    faces = cw.grid_faces(rows, cols)
    off = len(top)
    faces += [tuple(off + i for i in reversed(f)) for f in faces]
    ring = list(range(cols)) + [r * cols + cols - 1 for r in range(1, rows)]
    ring += [(rows - 1) * cols + c for c in range(cols - 2, -1, -1)] + [r * cols for r in range(rows - 2, 0, -1)]
    for i in range(len(ring)):
        a, b = ring[i], ring[(i + 1) % len(ring)]
        faces.append((a, b, off + b, off + a))
    obj = cw.mesh(top + bot, faces, "foil", name)
    cw.weld(obj, 1e-6)
    return obj


def foil_cell(r0, r1, a0, a1, scallop, na=3, nb=3):
    grid = []
    for ia in range(na + 1):
        q = ia / na
        a = a0 + (a1 - a0) * q
        for ib in range(nb + 1):
            b = ib / nb
            s0, c0 = along_rib(r0, a)
            s1, c1 = along_rib(r1, a)
            s, c = s0 + (s1 - s0) * b, c0 + (c1 - c0) * b
            if a1 >= 1.0:
                c += scallop * math.sin(PI * b) * q**2
            puff = 0.006 * math.sin(PI * q) * math.sin(PI * b) + 0.008 * math.sin(PI * b) * math.sin(PI * a)
            grid.append(surface(s, c, a, puff))
    return slab(grid, na + 1, nb + 1, 0.007, "foil", "cell")


def vein(points, width, height, mat="brass"):
    section = [(math.cos(math.tau * i / 6) * width, math.sin(math.tau * i / 6) * height) for i in range(6)]
    return cw.sweep(section, points, mat, up=(0, 0, 1), name="vein")


def rib_line(rib, extra, count=12):
    pts = []
    for i in range(count):
        a = -0.02 + (1.0 + extra + 0.02) * i / (count - 1)
        s, c = along_rib(rib, a)
        pts.append(surface(s, c, min(a, 1.0)))
    return pts


def span_line(ribs, a, per_bay=4):
    pts = []
    for r0, r1 in zip(ribs, ribs[1:]):
        for k in range(per_bay):
            b = k / per_bay
            s0, c0 = along_rib(r0, a)
            s1, c1 = along_rib(r1, a)
            pts.append(surface(s0 + (s1 - s0) * b, c0 + (c1 - c0) * b, a, 0.008 * math.sin(PI * b) * math.sin(PI * a)))
    s, c = along_rib(ribs[-1], a)
    pts.append(surface(s, c, a))
    return pts


def quilt(ribs, scallop):
    """Cells, ribs and spanwise veins between consecutive ribs."""
    parts = []
    for r0, r1 in zip(ribs, ribs[1:]):
        for a0, a1 in zip(CELL_SPLITS, CELL_SPLITS[1:]):
            parts.append(foil_cell(r0, r1, a0, a1, scallop if r1[0] - r0[0] > 0.2 else 0.0))
    for rib in ribs:
        if rib[0] >= S_TIP:
            continue
        hinge_side = abs(rib[0] - S_HINGE) < 0.05
        parts.append(vein(rib_line(rib, 0.0 if hinge_side else 0.06), 0.0085, 0.0065))
    for a in CELL_SPLITS[1:-1]:
        parts.append(vein(span_line(ribs, a), 0.0075, 0.005))
    return parts


def spar(s0, s1, r0, r1, count):
    pts = [wpt(s, LE(s), lift(s) + upsweep(s)) for s in (s0 + (s1 - s0) * i / (count - 1) for i in range(count))]
    return tube(pts, lambda t: r0 + (r1 - r0) * t, "ceramic", 10, name="spar")


def build_hinge():
    """Piano hinge along the chord at S_HINGE. Knuckles alternate between the two halves."""
    c0, c1 = TE(S_HINGE) - 0.04, LE(S_HINGE) + 0.01
    inner = [tube([wpt(S_HINGE, c0, HINGE_H), wpt(S_HINGE, c1, HINGE_H)], 0.011, "brass", 8, up=(1, 0, 0), name="pin")]
    tip = []
    knuckles = 6
    for k in range(knuckles):
        a, b = c0 + (c1 - c0) * k / knuckles, c0 + (c1 - c0) * (k + 1) / knuckles
        barrel = cw.lathe([(0, 0), (BARREL - 0.005, 0), (BARREL, 0.006), (BARREL, b - a - 0.016), (BARREL - 0.005, b - a - 0.01), (0, b - a - 0.01)], "bronze" if k % 2 else "brass", 10, name="knuckle")
        cw.place(barrel, at=wpt(S_HINGE, a + 0.005, HINGE_H), rot=(-90, 0, 0))
        (inner if k % 2 == 0 else tip).append(barrel)
    inner.append(ellipsoid((0.05, 0.05, 0.05), "brass", at=wpt(S_HINGE, LE(S_HINGE) + 0.035, HINGE_H), segments=14, rings=8))
    inner.append(ellipsoid((0.03, 0.03, 0.03), "brass", at=wpt(S_HINGE, c0 - 0.012, HINGE_H), segments=10, rings=6))
    return inner, tip


def covert(s_root, angle, length, half):
    """A short rounded vane tucked under the trailing edge, splayed aft and outboard."""
    heading = math.radians(angle)
    axis, side = V((math.sin(heading), -math.cos(heading))), V((math.cos(heading), math.sin(heading)))
    root = V((s_root, TE(s_root) + 0.1))
    nu, nv = 8, 3
    grid = []
    for iu in range(nu + 1):
        u = iu / nu
        env = math.sqrt(max(0.0, 1 - u**3)) * (0.8 + 0.2 * math.sin(PI * min(u / 0.4, 1) * 0.5))
        for iv in range(nv + 1):
            w = half * env * (2 * iv / nv - 1)
            p = root + axis * length * u + side * w
            grid.append(surface(p.x, p.y, 1.0, -0.006 + 0.004 * (1 - (2 * iv / nv - 1) ** 2)))
    return slab(grid, nu + 1, nv + 1, 0.005, "foil", "covert")


COVERTS = [
    # root span position, splay outboard of straight aft (deg), length, half width
    (3.55, 16, 0.21, 0.066),
    (3.85, 22, 0.22, 0.068),
    (4.15, 28, 0.22, 0.068),
    (4.43, 35, 0.21, 0.066),
    (4.7, 43, 0.2, 0.062),
    (4.95, 52, 0.18, 0.054),
]


def build_wing():
    """Left wing in the spread pose. Returns (inner parts, tip parts, tip pivot, tip socket point)."""
    inner = quilt(INNER_RIBS, 0.075)
    tip = quilt(TIP_RIBS, 0.0)
    tip += [covert(*spec) for spec in COVERTS]
    hinge_inner, hinge_tip = build_hinge()
    inner += hinge_inner
    tip += hinge_tip
    inner.append(spar(-0.02, S_HINGE - 0.1, 0.052, 0.04, 30))
    tip.append(spar(S_HINGE + 0.1, S_TIP + 0.02, 0.034, 0.007, 44))
    for s, _ in INNER_RIBS[1:-1]:
        inner.append(collar_at(s, 0.052 - 0.012 * s / S_HINGE + 0.006))
    for s, _ in TIP_RIBS[1:-1]:
        tip.append(collar_at(s, 0.034 - 0.027 * (s - S_HINGE) / (S_TIP - S_HINGE) + 0.005))
    for s, _ in INNER_RIBS[1:-1] + TIP_RIBS[1:-1]:
        r = 0.05 if s < S_HINGE else 0.032 - 0.02 * (s - S_HINGE) / 2.6
        (inner if s < S_HINGE else tip).append(stud(wpt(s, LE(s), lift(s) + upsweep(s) + r * 0.9), (0, 0, 1), 0.013))
    # pterostigma: a luminous lens in the last tip bay, behind the spar
    cells = []
    for i in range(11):
        q = i / 10
        s = 3.76 + 0.3 * q
        env = math.sin(PI * q) ** 0.6
        c = LE(s) - 0.05 - 0.07 * env
        wd = 0.05 * env + 0.004
        a = (LE(s) - c) / max(LE(s) - TE(s), 0.1)
        base = surface(s, c, a) - wpt(s, c)
        cells.append([wpt(s, c + wd, base.z), wpt(s, c, base.z + 0.016 * env + 0.006), wpt(s, c - wd, base.z), wpt(s, c, base.z - 0.016 * env - 0.006)])
    tip.append(cw.loft(cells, "crystal", name="pterostigma"))
    # root: knuckle on the pivot and a bronze root bar along the hull side
    inner.append(ellipsoid((0.085, 0.085, 0.085), "brass", at=PIVOT, segments=16, rings=8))
    inner.append(tube(spline([PIVOT, wpt(0.02, LE(0.02) * 0.5, 0.01), wpt(0.0, LE(0.0))], 10), 0.036, "bronze", 10, name="root_bar"))
    glow = cw.ring(0.086, cw.circle(0.013, 6), "glow", 24, name="knuckle_glow")
    cw.place(glow, at=PIVOT)
    inner.append(glow)
    tip_pivot = wpt(S_HINGE, TE(S_HINGE) - 0.03, HINGE_H)
    return inner, tip, tip_pivot, wpt(S_TIP + 0.02, LE(S_TIP + 0.02), upsweep(S_TIP))


def collar_at(s, r):
    pts = [wpt(x, LE(x), lift(x) + upsweep(x)) for x in (s - 0.015, s, s + 0.015)]
    return tube(pts, r, "bronze", 12, name="spar_collar")


# ---------------------------------------------------------------- vanes

VANE_Y = -3.26


def vane_pivot():
    return V((-0.10, VANE_Y, ZC(to_u(VANE_Y))))


def build_vane():
    pv = vane_pivot()
    sections = []
    for j in range(14):
        v = j / 13
        x = pv.x - 0.95 * v
        le = VANE_Y + 0.22 - 0.92 * v**1.7
        te = VANE_Y - 0.30 - 0.40 * v**0.75
        chord = le - te
        th = 0.055 * (1 - v) + 0.008
        loop = []
        for i in range(14):
            a = math.tau * i / 14
            c = 0.5 - 0.5 * math.cos(a)
            loop.append(V((x, te + chord * c, pv.z + th * 0.8 * math.sin(a) * (1 - c) ** 0.3 * c**0.5)))
        sections.append(loop)
    blade = cw.loft(sections, "ceramic", name="vane")
    le_pts = [V((pv.x - 0.95 * v, VANE_Y + 0.22 - 0.92 * v**1.7 + 0.004, pv.z)) for v in (j / 24 for j in range(25))]
    edge = tube(le_pts, lambda t: 0.018 * (1 - 0.7 * t), "brass", 8, name="vane_edge")
    vein = [V((pv.x - 0.9 * v, VANE_Y - 0.04 - 0.62 * v**1.2, pv.z + 0.022 * (1 - v) + 0.004)) for v in (j / 16 for j in range(17))]
    line = tube(vein, lambda t: 0.007 * (1 - 0.5 * t), "glow", 6, name="vane_glow")
    knuckle = ellipsoid((0.05, 0.11, 0.05), "brass", at=pv + V((0, -0.04, 0)), segments=12, rings=8)
    return [blade, edge, line, knuckle]


# ---------------------------------------------------------------- assemble

# Folded, each wing lies back along the gunwale like a resting swan's: span aft and
# converging on the stern, chord sloping gently outboard, tip folded over it. Open,
# the wing keeps a few degrees of incidence so its upper face shows from behind.
WING_KEYS = [(0.0, (-12, 4, 100)), (0.12, (-8, 4, 95)), (0.3, (16, 5, 62)), (0.45, (30, 5, 32)), (0.58, (28, 5, 9)), (0.7, (18, 5, 0)), (0.82, (9, 5, -3)), (0.92, (5, 7, -3)), (1.0, (5, 6, -3))]
TIP_KEYS = [(0.0, (0, 178, 0)), (0.3, (0, 176, 0)), (0.46, (0, 150, 0)), (0.58, (0, 100, 0)), (0.7, (0, 52, 2)), (0.82, (0, 16, 4)), (0.92, (0, 4, 6)), (1.0, (0, 9, 6))]
VANE_KEYS = [(0.0, -6), (0.55, -4), (0.85, 34), (1.0, 30)]


def clean_foil(obj):
    """Foil is translucent film: replace baked occlusion with a calm per-cell tone."""
    import numpy as np

    data = obj.data
    foil = {i for i, m in enumerate(data.materials) if m.name.split(".")[0] == "foil"}
    verts = {v for p in data.polygons if p.material_index in foil for v in p.vertices}
    attr = data.color_attributes["shade"]
    colour = np.empty(len(data.vertices) * 4, dtype=np.float32)
    attr.data.foreach_get("color", colour)
    colour = colour.reshape(-1, 4)
    for v in verts:
        colour[v, 0] = 0.74 + 0.26 * colour[v, 2]
    attr.data.foreach_set("color", colour.ravel())
    data.update()


def main():
    cw.reset(seed=11)
    hull = build_hull()
    rim = build_cockpit(hull)
    hull_parts = [hull] + rim + build_dressing() + build_stern() + build_seams() + build_belongings() + build_crook()
    hull = cw.join(hull_parts, "hull")

    pilgrim = cw.join(build_pilgrim(), "pilgrim", origin=(0, YP, 0.04))
    lantern_parts, gem_centre = build_lantern()
    lantern = cw.join(lantern_parts, "lantern", origin=TIP)

    inner_l, tip_l, tip_pivot, tip_socket = build_wing()
    inner_r = [cw.mirror_x(o) for o in inner_l]
    tip_r = [cw.mirror_x(o) for o in tip_l]
    mirror = V((-1, 1, 1))
    wing_l = cw.join(inner_l, "wing_L", origin=PIVOT)
    wing_r = cw.join(inner_r, "wing_R", origin=PIVOT * mirror)
    wingtip_l = cw.join(tip_l, "wingtip_L", origin=tip_pivot, parent=wing_l)
    wingtip_r = cw.join(tip_r, "wingtip_R", origin=tip_pivot * mirror, parent=wing_r)

    vane_parts = build_vane()
    vane_r_parts = [cw.mirror_x(o) for o in vane_parts]
    vane_l = cw.join(vane_parts, "vane_L", origin=vane_pivot())
    vane_r = cw.join(vane_r_parts, "vane_R", origin=vane_pivot() * mirror)

    meshes = [hull, pilgrim, lantern, wing_l, wing_r, wingtip_l, wingtip_r, vane_l, vane_r]
    cw.finish(meshes, max_edge=0.3, ao_distance=0.9, ao_samples=64)
    for wing in (wing_l, wing_r, wingtip_l, wingtip_r):
        clean_foil(wing)

    cw.socket("lantern", gem_centre, parent=lantern)
    cw.socket("scarf", (0, YP - 0.16, 0.74), parent=pilgrim)
    wake_u = next(u / 400 for u in range(400) if ZC(u / 400) - HB(u / 400) < 0)
    for side, name in ((1, "R"), (-1, "L")):
        cw.socket(f"wake_{name}", (side * W(wake_u) * 0.75, Y0 + LENGTH * wake_u, 0.0))
    cw.socket("tip_L", tip_socket, parent=wingtip_l)
    cw.socket("tip_R", tip_socket * mirror, parent=wingtip_r)

    def flip(r):
        return (r[0], -r[1], -r[2])

    poses = {
        wing_l: [(t, {"rotation_euler": r}) for t, r in WING_KEYS],
        wing_r: [(t, {"rotation_euler": flip(r)}) for t, r in WING_KEYS],
        wingtip_l: [(t, {"rotation_euler": r}) for t, r in TIP_KEYS],
        wingtip_r: [(t, {"rotation_euler": flip(r)}) for t, r in TIP_KEYS],
        vane_l: [(t, {"rotation_euler": (0, a, 0)}) for t, a in VANE_KEYS],
        vane_r: [(t, {"rotation_euler": (0, -a, 0)}) for t, a in VANE_KEYS],
    }
    cw.clip("unfurl", poses, seconds=2.0)
    cw.export("skiff")


main()
