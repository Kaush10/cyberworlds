"""Realm 1, The Glass Meridian: the tide ray, a 38 m creature that slept under the harbour.

Part manta, part instrument. A dark lacquered hide with a pale belly, a spine of worn alabaster
plates, rows of alabaster keys laid along each wing with bronze inlay between them, thin glow
lines that brighten as it wakes, scrolled cephalic lobes, a long banded tail ending in a brass
finial, and a tiny ruined shrine riding on its back, overgrown with moss.

Head at +Y, centre of the body at the origin. The engine skins it with bones it builds itself
from vertex positions, so this file exports a static mesh in the gliding rest pose.
"""

import math
import random
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import cwlib as cw  # noqa: E402

TAU = math.tau
cw.reset(seed=38)

HALF = 19.0  # half span
TAIL = 38.0  # tail tip, metres behind the centre

parts = []


def keep(*objs):
    parts.extend(o for o in objs if o)
    return objs[0] if len(objs) == 1 else objs


# ---------------------------------------------------------------- the body as a function


def pchip(pairs):
    """Monotone cubic through (x, y) pairs."""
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


# Planform: leading and trailing edge Y against span fraction s = |x| / HALF.
LE = pchip([(0, 7.4), (0.1, 7.5), (0.2, 7.1), (0.35, 5.9), (0.5, 4.2), (0.65, 2.0), (0.8, -0.7), (0.9, -2.8), (1.0, -5.6)])
TE = pchip([(0, -9.8), (0.07, -9.3), (0.16, -7.5), (0.3, -5.3), (0.45, -3.8), (0.6, -2.9), (0.75, -2.6), (0.88, -3.3), (1.0, -5.6)])


def thickness(s):
    return 0.12 + 2.3 * math.exp(-((s / 0.2) ** 2)) + 0.5 * (1 - s) ** 2


def droop(s):
    return -1.0 * s * s + 2.2 * max(0.0, s - 0.78) ** 2


def f_top(c):
    return c**0.45 * (1 - c) ** 0.9 / 0.4234


def f_bot(c):
    return c**0.35 * (1 - c) ** 1.2 / 0.3867


def crown(x, y):
    """The head dome and the low ridge of the spine."""
    head = 0.55 * math.exp(-((x / 2.4) ** 2) - ((y - 4.0) / 2.8) ** 2)
    ridge = 0.3 * math.exp(-((x / 1.1) ** 2)) * max(0.0, 1 - ((y + 1.5) / 8.0) ** 4)
    return head + ridge


def chord(s, y):
    le, te = LE(s), TE(s)
    return min(max((le - y) / max(le - te, 1e-4), 0.0), 1.0)


def y_at(s, c):
    return LE(s) + (TE(s) - LE(s)) * c


def top_z(x, y):
    s = min(abs(x) / HALF, 1.0)
    return droop(s) + 0.64 * thickness(s) * f_top(chord(s, y)) + crown(x, y)


def bot_z(x, y):
    s = min(abs(x) / HALF, 1.0)
    return droop(s) - 0.36 * thickness(s) * f_bot(chord(s, y))


def hide():
    """One closed skin over the planform: lacquer above, a pale belly below."""
    n, m = 46, 28
    stations = [-(1 - i / n) for i in range(n)] + [i / n for i in range(n + 1)]
    cs = [(1 - math.cos(math.pi * j / (m - 1))) / 2 for j in range(m)]
    verts, below = [], []
    for s_signed in stations:
        s = abs(s_signed)
        x = s_signed * HALF
        loop = []
        for j in reversed(range(m)):
            y = y_at(s, cs[j])
            loop.append(((x, y, top_z(x, y)), False))
        for j in range(1, m - 1):
            y = y_at(s, cs[j])
            loop.append(((x, y, bot_z(x, y)), True))
        verts += [p for p, _ in loop]
        below += [b for _, b in loop]
    ring = 2 * m - 2
    faces = cw.grid_faces(len(stations), ring, wrap_cols=True)
    obj = cw.mesh(verts, faces, "lacquer", "hide")
    obj.data.materials.append(bpy.data.materials["alabaster"])
    flags = {i: b for i, b in enumerate(below)}
    for poly in obj.data.polygons:
        poly.material_index = 1 if any(flags[v] for v in poly.vertices) else 0
    cw.weld(obj, 1e-3)
    return obj


# ---------------------------------------------------------------- things laid on the skin


def chord_strip(side, s0, s1, c0, c1, lift, depth, mat, segs=12, round_ends=0.35, swell=0.06, name="strip"):
    """A slab following the wing between two chord lines, from span s0 to s1, on the upper skin."""
    rows = []
    for i in range(segs + 1):
        t = i / segs
        s = s0 + (s1 - s0) * t
        k = min(1.0, math.sin(math.pi * t) ** round_ends + 0.15) if round_ends else 1.0
        cm, hw = (c0 + c1) / 2, (c1 - c0) / 2 * k
        row = []
        for cc, up in ((cm - hw, lift), (cm, lift + swell), (cm + hw, lift)):
            x, y = side * s * HALF, y_at(s, cc)
            row.append((x, y, top_z(x, y) + up))
        for cc in (cm + hw, cm - hw):
            x, y = side * s * HALF, y_at(s, cc)
            row.append((x, y, top_z(x, y) - depth))
        rows.append(row)
    faces = cw.grid_faces(segs + 1, 5, wrap_cols=True)
    faces += [tuple(reversed(range(5))), tuple(segs * 5 + i for i in range(5))]
    return keep(cw.mesh([v for r in rows for v in r], faces, mat, name))


def ribbon(points, width, lift, depth, mat, surface=top_z, step=0.45, swell=0.03, name="ribbon"):
    """A flat band laid along a planform polyline, hugging the skin. Negative lift lays it under the belly."""
    dense = [points[0]]
    for a, b in zip(points, points[1:]):
        count = max(1, int(math.dist(a, b) / step))
        dense += [(a[0] + (b[0] - a[0]) * k / count, a[1] + (b[1] - a[1]) * k / count) for k in range(1, count + 1)]
    sign = 1 if lift >= 0 else -1
    rows = []
    for i, (x, y) in enumerate(dense):
        ax, ay = dense[max(i - 1, 0)]
        bx, by = dense[min(i + 1, len(dense) - 1)]
        tx, ty = bx - ax, by - ay
        ln = math.hypot(tx, ty) or 1.0
        nx, ny = -ty / ln * width / 2, tx / ln * width / 2
        row = []
        for px, py, up in ((x - nx, y - ny, lift), (x, y, lift + sign * swell), (x + nx, y + ny, lift)):
            row.append((px, py, surface(px, py) + up))
        for px, py in ((x + nx, y + ny), (x - nx, y - ny)):
            row.append((px, py, surface(px, py) - sign * depth))
        rows.append(row)
    faces = cw.grid_faces(len(rows), 5, wrap_cols=True)
    faces += [tuple(reversed(range(5))), tuple((len(rows) - 1) * 5 + i for i in range(5))]
    return keep(cw.mesh([v for r in rows for v in r], faces, mat, name))


def plate(cx, cy, w, l, turn, mat="alabaster", dome=0.16, lift=0.06, sides=18, rings=3, chip=0.08, name="plate"):
    """A rounded, worn tile pressed into the back: a superellipse with a low dome and chipped rim."""
    co, si = math.cos(turn), math.sin(turn)
    rim = []
    for a in range(sides):
        ang = TAU * a / sides
        ca, sa = math.cos(ang), math.sin(ang)
        r = 1 - random.uniform(0, chip) * (random.random() < 0.45)
        rim.append((r * w / 2 * math.copysign(abs(ca) ** 0.5, ca), r * l / 2 * math.copysign(abs(sa) ** 0.5, sa)))

    def world(u, v):
        return cx + u * co - v * si, cy + u * si + v * co

    tilt = (random.uniform(-0.05, 0.05), random.uniform(-0.05, 0.05))
    verts = []
    x, y = world(0, 0)
    verts.append((x, y, top_z(x, y) + lift + dome))
    for k in range(1, rings + 1):
        f = k / rings
        for u, v in rim:
            x, y = world(u * f, v * f)
            verts.append((x, y, top_z(x, y) + lift + dome * (1 - f * f) + tilt[0] * u + tilt[1] * v))
    base = len(verts)
    for u, v in rim:
        x, y = world(u, v)
        verts.append((x, y, top_z(x, y) - 0.14))
    faces = [(0, 1 + a, 1 + (a + 1) % sides) for a in range(sides)]
    for k in range(rings - 1):
        o, p = 1 + k * sides, 1 + (k + 1) * sides
        faces += [(o + a, p + a, p + (a + 1) % sides, o + (a + 1) % sides) for a in range(sides)]
    outer = 1 + (rings - 1) * sides
    faces += [(outer + a, base + a, base + (a + 1) % sides, outer + (a + 1) % sides) for a in range(sides)]
    faces.append(tuple(reversed(range(base, base + sides))))
    return keep(cw.mesh(verts, faces, mat, name))


# ---------------------------------------------------------------- the creature


def spine():
    """A row of worn alabaster scutes down the back, a few on the shoulders, framed by bronze and two glow lines."""
    for y, w, l in ((5.4, 1.9, 1.5), (3.7, 2.1, 1.5), (2.1, 2.1, 1.4), (-4.4, 1.9, 1.3), (-5.9, 1.6, 1.2), (-7.3, 1.2, 1.0)):
        plate(random.uniform(-0.06, 0.06), y, w, l, random.uniform(-0.05, 0.05), dome=0.1, lift=0.03)
    for side in (1, -1):
        for y, w, l in ((4.4, 1.2, 0.9), (2.9, 1.3, 1.0), (-3.6, 1.1, 0.9)):
            plate(side * random.uniform(2.3, 2.5), y, w, l, side * 0.25 + random.uniform(-0.08, 0.08), dome=0.07, lift=0.02, chip=0.12)
        ribbon([(side * 1.45, 6.4), (side * 1.6, 2.0), (side * 1.5, -4.0), (side * 0.9, -8.4)], 0.08, 0.035, 0.06, "bronze")
        ribbon([(side * 1.15, 6.8), (side * 1.25, 2.2), (side * 1.15, -4.4), (side * 0.55, -8.9)], 0.05, 0.05, 0.05, "glow", swell=0.01)


def along_chord(side, c, s0, s1, count=24):
    return [(side * (s0 + (s1 - s0) * k / count) * HALF, y_at(s0 + (s1 - s0) * k / count, c)) for k in range(count + 1)]


def strings(side):
    """Fine strings run the length of each wing like a harp's, two of them glowing, over an alabaster bridge."""
    for k, c in enumerate((0.2, 0.32, 0.44, 0.56, 0.68)):
        glow = k in (1, 3)
        reach = 0.86 - abs(c - 0.44) * 0.5
        ribbon(along_chord(side, c, 0.14, reach), 0.05 if glow else 0.07, 0.04 if glow else 0.03, 0.05, "glow" if glow else "bronze", swell=0.01)
    chord_strip(side, 0.075, 0.085, 0.12, 0.76, 0.1, 0.2, "alabaster", segs=4, round_ends=0, swell=0.08, name="nut")
    bridge = [(side * (0.33 + 0.012 * math.sin(math.pi * t)) * HALF, y_at(0.33, 0.14 + 0.62 * t)) for t in np.linspace(0, 1, 10)]
    ribbon(bridge, 0.32, 0.1, 0.12, "alabaster", swell=0.1)
    # The long glow line under the leading edge.
    ribbon(along_chord(side, 0.07, 0.12, 0.9, 32), 0.06, 0.025, 0.05, "glow", swell=0.01)
    for s in (0.68, 0.74):
        ribbon([(side * s * HALF, y_at(s, 0.04)), (side * (s + 0.012) * HALF, y_at(s, 0.5)), (side * s * HALF, y_at(s, 0.94))], 0.1, 0.03, 0.05, "bronze")


def lobe(side):
    """A cephalic fin rolled into a scroll, banded in bronze near the curl."""
    path = [(2.15, 6.6, 0.15), (2.4, 8.0, 0.0), (2.55, 9.4, -0.2), (2.5, 10.5, -0.55), (2.25, 11.2, -1.0), (1.9, 11.35, -1.45), (1.6, 11.0, -1.75), (1.55, 10.5, -1.75)]
    path = [(side * x, y, z) for x, y, z in path]
    sec = [(0.62 * math.cos(a), 0.22 * math.sin(a)) for a in np.linspace(0, TAU, 12, endpoint=False)]
    obj = cw.sweep(sec, path, "lacquer", up=(side, 0, 1), scale=lambda t: max(0.35, 1 - 0.6 * t), name="lobe")
    keep(obj)
    for t, pos in ((0.45, path[3]), (0.6, path[4])):
        b = cw.ring(0.5 * (1 - 0.6 * t) + 0.04, cw.circle(0.06, 6), "bronze", segments=14, name="band")
        cw.place(b, at=pos, rot=(80, 0, side * (-10 - 40 * t)), scale=(1, 0.42, 1))
        keep(b)


def eye(side):
    x, y = side * 3.05, 6.3
    z = top_z(x, y) - 0.05
    tilt = (0, side * 62, 0)
    keep(cw.place(cw.ring(0.34, cw.circle(0.07, 6), "bronze", segments=16, name="eye_ring"), at=(x, y, z), rot=tilt))
    keep(cw.place(cw.lathe([(0, 0.12), (0.18, 0.09), (0.28, 0.0), (0.0, -0.05)], "glow", segments=12, name="eye"), at=(x, y, z), rot=tilt))


def belly():
    """Mouth slit and gill slits on the pale underside."""
    ribbon([(-1.9, 7.25), (0.0, 7.35), (1.9, 7.25)], 0.16, -0.02, 0.06, "lacquer", surface=bot_z)
    for side in (1, -1):
        for k in range(5):
            y = 3.6 - k * 0.75
            ribbon([(side * 1.35, y), (side * 2.0, y - 0.2), (side * 2.5, y - 0.5)], 0.11, -0.02, 0.05, "lacquer", surface=bot_z)


def tail():
    """A long whip: hide, bronze bands, a small dorsal fin at its root and a brass finial at the tip."""
    count = 44
    path = []
    for i in range(count + 1):
        t = i / count
        y = -8.6 - (TAIL - 8.6) * t
        path.append((0.0, y, 0.15 - 0.9 * t * t + 0.25 * math.sin(t * 2.6)))
    radius = lambda t: 0.06 + 0.78 * (1 - t) ** 1.6  # noqa: E731
    keep(cw.sweep(cw.circle(1.0, 10, squash=0.8), path, "lacquer", scale=lambda t: radius(t), name="tail"))
    for k in range(9):
        t = 0.1 + k * 0.09
        i = int(t * count)
        x, y, z = path[i]
        r = radius(t) + 0.035
        keep(cw.place(cw.ring(r, cw.circle(0.05 + 0.04 * (1 - t), 5), "bronze", segments=12, name="band"), at=(x, y, z), rot=(90, 0, 0), scale=(1, 1, 0.8)))
    fin = cw.prism([(0, 0), (1.6, 0), (0.9, 0.95), (0.35, 1.05)], 0.16, "lacquer", name="fin")
    cw.place(fin, at=(0.08, -9.0, 0.45), rot=(0, 0, 90))
    keep(fin)
    x, y, z = path[-1]
    finial = cw.lathe([(0, 0.0), (0.12, 0.05), (0.16, 0.25), (0.1, 0.45), (0.13, 0.6), (0.05, 0.85), (0, 0.9)], "bronze", segments=10, name="finial")
    keep(cw.place(finial, at=(x, y + 0.05, z), rot=(90, 0, 0)))
    keep(cw.place(cw.lathe([(0, 0), (0.07, 0.03), (0.07, 0.12), (0, 0.16)], "glow", segments=8, name="spark"), at=(x, y - 0.32, z), rot=(90, 0, 0)))


def moss_lump(x, y, size, surface_z=None):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1.0)
    sx, sy, sz = size * random.uniform(0.7, 1.3), size * random.uniform(0.7, 1.3), size * random.uniform(0.25, 0.45)
    for v in bm.verts:
        n = 1 + random.uniform(-0.18, 0.18)
        v.co.x *= sx * n
        v.co.y *= sy * n
        v.co.z = v.co.z * sz * n
    data = bpy.data.meshes.new("moss")
    bm.to_mesh(data)
    bm.free()
    data.materials.append(bpy.data.materials["verdigris"])
    obj = bpy.data.objects.new("moss", data)
    bpy.context.scene.collection.objects.link(obj)
    z = top_z(x, y) if surface_z is None else surface_z
    return keep(cw.place(obj, at=(x, y, z + sz * 0.15), rot=(0, 0, random.uniform(0, 360))))


SHRINE_Y = -1.9


def shrine():
    """A tiny ruined shrine on the back: platform, steps, four columns of which two still stand, a fallen lintel."""
    z0 = top_z(0, SHRINE_Y) + 0.05
    top = z0 + 0.5
    keep(cw.box((3.5, 3.3, 0.9), "alabaster_dark", at=(0, SHRINE_Y, z0 + 0.5 - 0.45), bevel_width=0.08, name="platform"))
    keep(cw.box((1.5, 0.6, 0.3), "alabaster_dark", at=(0, SHRINE_Y + 1.85, z0 + 0.05), bevel_width=0.05, name="step"))
    heights = {(-1, 1): 2.35, (1, 1): 2.35, (-1, -1): 1.15, (1, -1): 0.55}
    for (sx, sy), h in heights.items():
        x, y = sx * 1.25, SHRINE_Y + sy * 1.15
        col = cw.fluted_column(0.17, h, "alabaster", flutes=8, depth=0.12, rows=3, per_flute=3)
        cw.place(col, at=(x, y, top))
        keep(col)
        keep(cw.box((0.48, 0.48, 0.14), "alabaster", at=(x, y, top + 0.07), bevel_width=0.03, name="base"))
        if h > 2:
            keep(cw.box((0.46, 0.46, 0.16), "alabaster", at=(x, y, top + h + 0.08), bevel_width=0.03, name="capital"))
        else:
            moss_lump(x, y, 0.22, surface_z=top + h)
    keep(cw.box((3.1, 0.42, 0.34), "alabaster", at=(0, SHRINE_Y + 1.15, top + 2.35 + 0.33), bevel_width=0.04, name="lintel"))
    fallen = cw.box((1.7, 0.4, 0.34), "alabaster", at=(0, 0, 0), bevel_width=0.04, name="fallen")
    keep(cw.place(fallen, at=(0.45, SHRINE_Y - 0.6, top + 0.2), rot=(8, -14, 28)))
    keep(cw.box((0.62, 0.5, 0.62), "alabaster", at=(0, SHRINE_Y - 0.15, top + 0.31), bevel_width=0.05, name="altar"))
    keep(cw.place(cw.lathe([(0, 0), (0.12, 0.04), (0.18, 0.18), (0.12, 0.32), (0, 0.36)], "glow", segments=10, name="lamp"), at=(0, SHRINE_Y - 0.15, top + 0.62)))
    bell = cw.lathe([(0, 0.0), (0.2, 0.02), (0.18, 0.12), (0.12, 0.3), (0.06, 0.36), (0.02, 0.5), (0, 0.5)], "bronze", segments=12, name="bell")
    keep(cw.place(bell, at=(0, SHRINE_Y + 1.15, top + 1.62)))
    # Moss along the platform's foot, on the scutes around it and creeping down the back.
    for k in range(16):
        a = TAU * k / 16 + random.uniform(-0.15, 0.15)
        moss_lump(2.0 * math.cos(a) * random.uniform(0.95, 1.2), SHRINE_Y + 1.9 * math.sin(a) * random.uniform(0.95, 1.2), random.uniform(0.25, 0.5))
    for _ in range(14):
        x, y = random.uniform(-3.2, 3.2), random.uniform(-6.5, 2.6)
        if abs(x) < 2.0 and abs(y - SHRINE_Y) < 2.0:
            continue
        moss_lump(x, y, random.uniform(0.18, 0.4))
    for side in (1, -1):
        for _ in range(4):
            s, c = random.uniform(0.25, 0.5), random.uniform(0.3, 0.7)
            moss_lump(side * s * HALF, y_at(s, c), random.uniform(0.15, 0.3))


def mottle(obj):
    """Darkens the occlusion channel into dapples on the back and spots on the belly."""
    data = obj.data
    colour = np.empty(len(data.vertices) * 4, dtype=np.float32)
    attr = data.color_attributes["shade"]
    attr.data.foreach_get("color", colour)
    colour = colour.reshape(-1, 4)
    co = np.empty(len(data.vertices) * 3, dtype=np.float32)
    data.vertices.foreach_get("co", co)
    co = co.reshape(-1, 3)
    x, y, z = co[:, 0], co[:, 1], co[:, 2]
    dapple = 0.5 + 0.25 * np.sin(x * 1.7 + np.sin(y * 0.9) * 2) * np.sin(y * 1.3 + np.cos(x * 0.6) * 2) + 0.25 * np.sin(x * 4.1 - y * 3.3)
    under = z < np.array([bot_z(a, b) + 0.02 for a, b in zip(x, y)])
    spots = np.clip((np.sin(x * 1.1 + 1.1) * np.sin(y * 1.4 - 0.4) * np.sin((x - y) * 0.7 + 2.0) - 0.55) * 2.5, 0, 1)
    rim = np.clip((np.abs(x) / HALF - 0.45) * 1.6, 0, 1)
    colour[:, 0] *= np.where(under, (1 - 0.35 * spots) * (1 - 0.45 * rim), 0.84 + 0.16 * dapple)
    attr.data.foreach_set("color", colour.ravel())
    data.update()


def main():
    body = keep(hide())
    spine()
    for side in (1, -1):
        strings(side)
        lobe(side)
        eye(side)
    belly()
    tail()
    shrine()
    cw.finish(parts, smooth_angle=40, ao_distance=3.0, ao_samples=40)
    mottle(body)
    cw.join(parts, "tide_ray")
    cw.export("r1-tide-ray")


main()
