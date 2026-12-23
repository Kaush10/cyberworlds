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
    edges = list({e for f in faces for e in f.edges if all(inside(v.co) for v in e.verts)})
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


def build_pilgrim():
    rows = [
        # z, centre y, rx, ry, fold, squareness
        (0.04, 0.00, 0.31, 0.33, 0.06, 2.0),
        (0.22, 0.00, 0.30, 0.30, 0.05, 2.1),
        (0.40, -0.02, 0.265, 0.22, 0.032, 2.3),
        (0.54, -0.03, 0.235, 0.165, 0.016, 2.7),
        (0.62, -0.03, 0.215, 0.14, 0.006, 3.2),
        (0.68, -0.03, 0.17, 0.125, 0.0, 2.6),
        (0.73, -0.025, 0.128, 0.122, 0.0, 2.1),
        (0.80, -0.02, 0.132, 0.142, 0.0, 2.0),
        (0.89, -0.025, 0.13, 0.148, 0.0, 2.0),
        (0.96, -0.035, 0.115, 0.135, 0.0, 2.0),
        (1.01, -0.05, 0.088, 0.105, 0.0, 2.0),
        (1.045, -0.065, 0.05, 0.062, 0.0, 2.0),
        (1.058, -0.075, 0.008, 0.01, 0.0, 2.0),
    ]
    n = 40
    sections = []
    for z, cy, rx, ry, fold, p in rows:
        ring = []
        for i in range(n):
            a = math.tau * i / n
            c, s = math.cos(a), math.sin(a)
            k = 1 + fold * math.cos(9 * a + 0.6) * (0.6 + 0.4 * abs(s))
            x = rx * k * math.copysign(abs(c) ** (2 / p), c)
            y = ry * k * math.copysign(abs(s) ** (2 / p), s)
            ring.append(V((x, YP + cy + y, z)))
        sections.append(ring)
    body = cw.loft(sections, "cloth", name="cloak")
    tail_path = spline([(0, YP - 0.11, 1.015), (0, YP - 0.19, 0.975), (0, YP - 0.215, 0.88), (0, YP - 0.2, 0.76), (0, YP - 0.185, 0.66)], 18)
    tail = cw.sweep(cw.circle(1.0, 10, 0.45), tail_path, "cloth", up=(1, 0, 0), scale=lambda t: (0.055 * (1 - 0.75 * t), 0.055 * (1 - 0.6 * t)), name="liripipe")
    face = ellipsoid((0.078, 0.06, 0.09), "basalt", at=(0, YP + 0.078, 0.875), segments=16, rings=8)
    rim_pts = [V((0.088 * math.cos(a), YP + 0.118 - 0.035 * math.sin(a) ** 2, 0.876 + 0.104 * math.sin(a))) for a in (math.tau * i / 36 for i in range(36))]
    rim = cw.sweep(cw.circle(0.014, 6), rim_pts, "brass", up=(0, 1, 0), closed_path=True, name="hood_rim")
    collar = cw.ring(0.13, cw.circle(0.016, 6), "brass", 36, name="collar")
    cw.place(collar, at=(0, YP - 0.025, 0.73), scale=(1, 0.95, 1))
    hem = cw.ring(0.2, cw.circle(0.012, 6), "brass", 40, name="mantle_band")
    cw.place(hem, at=(0, YP - 0.03, 0.62), scale=(1.08, 0.72, 1))
    parts = [body, tail, face, rim, collar, hem]
    for side in (1, -1):
        arm = spline([(side * 0.19, YP - 0.01, 0.6), (side * 0.235, YP + 0.12, 0.44), (side * 0.13, YP + 0.30, 0.45)], 12)
        parts.append(tube(arm, lambda t: 0.055 + 0.03 * t**2, "cloth", 10, up=(0, 0, 1), name="sleeve"))
    helm = spline([(-0.15, YP + 0.36, 0.43), (0, YP + 0.40, 0.46), (0.15, YP + 0.36, 0.43)], 10)
    parts.append(tube(helm, 0.016, "brass", 8, name="helm"))
    post = [V((0, YP + 0.40, 0.46)), V((0, YP + 0.48, 0.25)), V((0, YP + 0.50, 0.05))]
    parts.append(tube(post, 0.02, "bronze", 8, up=(1, 0, 0), name="helm_post"))
    return parts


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
    gem = cw.crystal(0.055, 0.24, sides=6, waist=0.3, jitter=0.0, name="stern_gem")
    cw.place(gem, at=(0, Y0 - 0.03, sz), rot=(90, 0, 0))
    parts += [collar, gem]
    nose = Y0 + LENGTH
    needle = cw.lathe([(0.0, -0.06), (0.035, -0.06), (0.04, 0.0), (0.026, 0.05), (0.012, 0.2), (0.0, 0.34)], "brass", 12, name="needle")
    cw.place(needle, at=(0, nose - 0.04, ZC(1.0)), rot=(-90, 0, 0))
    parts.append(needle)
    return parts


# ---------------------------------------------------------------- wings

PIVOT = V((-0.70, 0.12, 0.50))
S_BREAK_IN, S_BREAK_OUT, S_TIP = 2.56, 2.72, 5.3
HINGE_H = 0.075
LE = pchip([(0, 0.62), (0.8, 0.76), (1.8, 0.84), (2.6, 0.83), (3.4, 0.74), (4.2, 0.56), (4.8, 0.32), (5.15, 0.08), (5.3, -0.06)])
TE = pchip([(0, 0.0), (1.2, -0.03), (2.6, -0.05), (3.6, -0.06), (4.4, -0.07), (5.0, -0.08), (5.3, -0.06)])


def wpt(s, c, z=0.0):
    return V((PIVOT.x - s, PIVOT.y + c, PIVOT.z + z))


def build_panel(s0, s1, t0, t1, na=7, nb=7, scallop=0.12, billow=0.016, thick=0.006):
    """Membrane between two ribs: spar edge from s0 to s1, trailing edge from t0 to t1."""
    top, bot = [], []
    for ia in range(na + 1):
        a = ia / na
        for ib in range(nb + 1):
            b = ib / nb
            sl = s0 + (s1 - s0) * b
            st = t0 + (t1 - t0) * b
            le = V((sl, LE(sl)))
            te = V((st, TE(st) + scallop * math.sin(PI * b)))
            p = le.lerp(te, a)
            z = billow * math.sin(PI * b) * math.sin(PI * min(a / 0.95, 1))
            top.append(wpt(p.x, p.y, z + thick))
            bot.append(wpt(p.x, p.y, z - thick))
    cols = nb + 1
    faces = cw.grid_faces(na + 1, cols)
    off = len(top)
    faces += [tuple(off + i for i in reversed(f)) for f in faces]
    ring = list(range(cols)) + [ia * cols + nb for ia in range(1, na + 1)]
    ring += [na * cols + ib for ib in range(nb - 1, -1, -1)] + [ia * cols for ia in range(na - 1, 0, -1)]
    for i in range(len(ring)):
        a, b = ring[i], ring[(i + 1) % len(ring)]
        faces.append((a, b, off + b, off + a))
    obj = cw.mesh(top + bot, faces, "foil", "membrane")
    cw.weld(obj, 1e-5)
    return obj


def rib(s_le, s_te, radius=0.018, extra=0.07, sides=6, mat="brass"):
    a = wpt(s_le, LE(s_le))
    b = wpt(s_te, TE(s_te))
    end = b + (b - a).normalized() * extra
    mid = a.lerp(b, 0.5) + V((0, 0, 0.01))
    return tube(spline([a, mid, end], 12), lambda t: radius * (1 - 0.6 * t**1.5), mat, sides, name="rib")


def spar(s0, s1, r0, r1, count=32):
    pts = [wpt(s, LE(s)) for s in (s0 + (s1 - s0) * i / (count - 1) for i in range(count))]
    return tube(pts, lambda t: r0 + (r1 - r0) * t, "ceramic", 10, name="spar")


def collar_at(s, r):
    return tube([wpt(x, LE(x)) for x in (s - 0.03, s, s + 0.03)], r, "bronze", 12, name="spar_collar")


def build_wing():
    """Left wing in the spread pose. Returns (inner parts, tip parts, tip pivot, tip socket point)."""
    inner_ribs = [(0.04, 0.04), (0.66, 0.74), (1.30, 1.42), (1.94, 2.06), (S_BREAK_IN, S_BREAK_IN)]
    tip_ribs = [(S_BREAK_OUT, S_BREAK_OUT), (3.32, 3.46), (3.9, 4.08), (4.44, 4.66)]
    inner, tip = [], []
    for ribs, out in ((inner_ribs, inner), (tip_ribs, tip)):
        for i, (s, t) in enumerate(ribs):
            out.append(rib(s, t, 0.022 if i == 0 else 0.018))
        for (s0, t0), (s1, t1) in zip(ribs, ribs[1:]):
            out.append(build_panel(s0, s1, t0, t1, scallop=0.09))
            out.append(rib((s0 + s1) / 2, (t0 + t1) / 2 + 0.01, 0.008, -0.035, 5))
    s_last, t_last = tip_ribs[-1]
    tip.append(build_panel(s_last, 5.27, t_last, 5.27, na=7, nb=8, scallop=0.04))
    tip.append(rib(4.84, 5.0, 0.008, -0.03, 6))
    # spanwise vein at 55 % chord
    for ribs, out, s_end in ((inner_ribs, inner, S_BREAK_IN), (tip_ribs, tip, 4.95)):
        pts = []
        for k in range(24):
            s = ribs[0][0] + (s_end - ribs[0][0]) * k / 23
            pts.append(wpt(s + 0.04 * s / 5.3, LE(s) * 0.45 + TE(s) * 0.55, 0.004))
        out.append(tube(pts, 0.0075, "brass", 6, name="vein"))
    inner.append(spar(-0.02, S_BREAK_IN + 0.02, 0.054, 0.038))
    tip.append(spar(S_BREAK_OUT - 0.02, S_TIP, 0.036, 0.008, 40))
    for s, _ in inner_ribs[1:]:
        inner.append(collar_at(s, 0.054 - 0.016 * s / S_BREAK_IN + 0.011))
    for s, _ in tip_ribs[:-1]:
        tip.append(collar_at(s, 0.036 - 0.028 * (s - S_BREAK_OUT) / (S_TIP - S_BREAK_OUT) + 0.01))
    for s, _ in inner_ribs[1:-1] + tip_ribs[1:]:
        r = 0.052 if s < S_BREAK_IN else 0.032 - 0.02 * (s - S_BREAK_OUT) / 2.5
        (inner if s < S_BREAK_IN else tip).append(stud(wpt(s, LE(s), r * 0.92), (0, 0, 1), 0.014))
    # pterostigma: a luminous cell behind the spar near the tip
    cells = []
    for i in range(11):
        q = i / 10
        s = 4.06 + 0.6 * q
        env = math.sin(PI * q) ** 0.6
        c = LE(s) - 0.03 - 0.085 * env
        wd = 0.06 * env + 0.004
        cells.append([wpt(s, c + wd, 0.0), wpt(s, c, 0.022 * env + 0.008), wpt(s, c - wd, 0.0), wpt(s, c, -0.022 * env - 0.008)])
    tip.append(cw.loft(cells, "crystal", name="pterostigma"))
    # root: knuckle at the hinge and a bronze root bar along the hull side
    inner.append(ellipsoid((0.085, 0.085, 0.085), "brass", at=PIVOT, segments=16, rings=8))
    inner.append(tube(spline([PIVOT, wpt(0.02, LE(0.02) * 0.5, 0.01), wpt(0.0, LE(0.0))], 10), 0.036, "bronze", 10, name="root_bar"))
    glow = cw.ring(0.086, cw.circle(0.013, 6), "glow", 24, name="knuckle_glow")
    cw.place(glow, at=PIVOT)
    inner.append(glow)
    # break hinge: a pin along the chord, raised above the membrane, carried by both halves
    s_h = (S_BREAK_IN + S_BREAK_OUT) / 2
    pin = [wpt(s_h, TE(s_h) - 0.03, HINGE_H), wpt(s_h, LE(s_h) + 0.03, HINGE_H)]
    inner.append(tube(pin, 0.015, "brass", 10, up=(1, 0, 0), name="pin"))
    for c in (0.08, 0.4, 0.72):
        inner.append(tube([wpt(S_BREAK_IN, c, 0.0), wpt(s_h - 0.015, c + 0.02, HINGE_H)], 0.011, "brass", 6, up=(0, 1, 0), name="strut"))
        tip.append(tube([wpt(S_BREAK_OUT, c + 0.16, 0.0), wpt(s_h + 0.015, c + 0.16, HINGE_H)], 0.011, "brass", 6, up=(0, 1, 0), name="strut"))
        tip.append(tube([wpt(s_h, c + 0.1, HINGE_H), wpt(s_h, c + 0.22, HINGE_H)], 0.022, "bronze", 10, up=(1, 0, 0), name="barrel"))
    return inner, tip, wpt(s_h, TE(s_h) - 0.03, HINGE_H), wpt(5.29, -0.06)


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

WING_KEYS = [(0.0, (48, 0, 92)), (0.14, (55, 0, 84)), (0.36, (76, 1, 30)), (0.46, (74, 2, 10)), (0.58, (62, 3, 0)), (0.70, (40, 4, -2)), (0.82, (14, 5, -3)), (0.92, (0, 7, -3)), (1.0, (0, 6, -3))]
TIP_KEYS = [(0.0, (0, 178, 0)), (0.3, (0, 175, 0)), (0.46, (0, 150, 0)), (0.58, (0, 100, 0)), (0.70, (0, 52, 2)), (0.82, (0, 16, 4)), (0.92, (0, 4, 6)), (1.0, (0, 9, 6))]
VANE_KEYS = [(0.0, -6), (0.55, -4), (0.85, 34), (1.0, 30)]


def main():
    cw.reset(seed=11)
    hull = build_hull()
    rim = build_cockpit(hull)
    hull_parts = [hull] + rim + build_dressing() + build_crook()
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
