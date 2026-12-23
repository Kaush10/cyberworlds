"""Realm 1, The Glass Meridian: the tide ray, a 38 m creature that slept under the harbour, and its calf.

Part manta, part instrument, and very old. A soft slate hide dappled paler toward the face, thick
with muscle at the shoulders and thinning to rippled margins, a pale belly, a brow crusted with
barnacles over a deep glossy eye, a spine of worn alabaster plates, harp strings laid along each
wing with thin glow lines that brighten as it wakes, scrolled cephalic lobes, a banded tail ending
in a brass finial, and a tide-worn shrine riding on its back with lanterns people set there long ago.

Head at +Y, centre of the body at the origin. The engine skins it with bones it builds itself
from vertex positions, so this file exports static meshes in the gliding rest pose. The calf is
modelled at full size; the engine scales it down.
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
TAIL = 26.0  # tail tip, metres behind the centre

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
_TE = pchip([(0, -9.8), (0.07, -9.3), (0.16, -7.5), (0.3, -5.3), (0.45, -3.8), (0.6, -2.9), (0.75, -2.6), (0.88, -3.3), (1.0, -5.6)])


def TE(s):
    """The trailing edge, worn into soft scallops toward the tips."""
    return _TE(s) + 0.28 * math.sin(s * TAU * 3.5 + 0.6) * min(1.0, max(0.0, (s - 0.25) / 0.3)) * (1 - s) * 2.2


def thickness(s):
    """Deep through the body, the slow muscle carried well out into the wings, thinning to soft margins."""
    return 0.16 + 2.3 * math.exp(-((s / 0.27) ** 2)) + 1.15 * (1 - s) ** 2.4


def droop(s):
    return -1.0 * s * s + 2.2 * max(0.0, s - 0.78) ** 2


def f_top(c):
    return c**0.45 * (1 - c) ** 0.9 / 0.4234


def f_bot(c):
    return c**0.35 * (1 - c) ** 1.2 / 0.3867


BROW_X, BROW_Y = 2.85, 6.5


def crown(x, y):
    """The head dome, the heavy brow over each eye, the low ridge of the spine and the muscle of the shoulders."""
    head = 0.8 * math.exp(-((x / 2.6) ** 2) - ((y - 4.2) / 3.0) ** 2)
    brow = 0.5 * math.exp(-(((abs(x) - BROW_X) / 0.9) ** 2) - ((y - BROW_Y - 0.25) / 0.8) ** 2)
    ridge = 0.3 * math.exp(-((x / 1.1) ** 2)) * max(0.0, 1 - ((y + 1.5) / 8.0) ** 4)
    s = min(abs(x) / HALF, 1.0)
    shoulder = 0.42 * math.exp(-(((s - 0.27) / 0.13) ** 2)) * math.exp(-((chord(s, y) - 0.32) / 0.28) ** 2)
    return head + brow + ridge + shoulder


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


def hide(n=46, m=28):
    """One closed skin over the planform: lacquer above, a pale belly below."""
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
    """Fine strings inlaid along each wing like a harp's, half sunk in the hide; two of them glow as it wakes."""
    for k, c in enumerate((0.24, 0.38, 0.52)):
        glow = k == 1
        reach = 0.8 - abs(c - 0.38) * 0.6
        ribbon(along_chord(side, c, 0.16, reach), 0.045 if glow else 0.05, 0.02, 0.05, "glow" if glow else "bronze", swell=0.008)
    # The long glow line under the leading edge.
    ribbon(along_chord(side, 0.07, 0.12, 0.9, 32), 0.06, 0.02, 0.05, "glow", swell=0.01)


def lobe(side, crusted=True):
    """A cephalic fin rolled into a scroll, banded in bronze near the curl."""
    path = [(2.15, 6.6, 0.15), (2.4, 8.0, 0.0), (2.55, 9.4, -0.2), (2.5, 10.5, -0.55), (2.25, 11.2, -1.0), (1.9, 11.35, -1.45), (1.6, 11.0, -1.75), (1.55, 10.5, -1.75)]
    path = [(side * x, y, z) for x, y, z in path]
    sec = [(0.62 * math.cos(a), 0.22 * math.sin(a)) for a in np.linspace(0, TAU, 12, endpoint=False)]
    obj = cw.sweep(sec, path, "lacquer", up=(side, 0, 1), scale=lambda t: max(0.35, 1 - 0.6 * t), name="lobe")
    keep(obj)
    for k in range(7 if crusted else 0):
        t = random.uniform(0.0, 0.35)
        i = int(t * (len(path) - 1))
        px, py, pz = path[i]
        barnacle(px + side * random.uniform(-0.3, 0.3), py, random.uniform(0.05, 0.12), surface=lambda a, b, pz=pz: pz + 0.15)
    for t, pos in ((0.45, path[3]), (0.6, path[4])):
        b = cw.ring(0.5 * (1 - 0.6 * t) + 0.04, cw.circle(0.06, 6), "bronze", segments=14, name="band")
        cw.place(b, at=pos, rot=(80, 0, side * (-10 - 40 * t)), scale=(1, 0.42, 1))
        keep(b)
    return obj


def eye(side, quiet=()):
    """A deep, glossy eye set under the brow: it holds the sky like still water. A faint amber ring wakes in it."""
    x, y = side * (BROW_X + 0.35), BROW_Y - 0.15
    z = top_z(x, y) - 0.12
    tilt = (8, side * 58, 0)
    ball = cw.lathe([(0, 0.26), (0.22, 0.22), (0.38, 0.11), (0.45, 0.0), (0.0, -0.1)], "lacquer", segments=18, name="eye")
    keep(cw.place(ball, at=(x, y, z), rot=tilt))
    quiet.append(ball)
    keep(cw.place(cw.ring(0.3, cw.circle(0.035, 5), "glow", segments=18, name="iris"), at=(x, y, z + 0.0), rot=tilt, scale=(1, 1, 1)))
    lid = cw.ring(0.47, [(0.1 * math.cos(a), 0.16 * math.sin(a)) for a in np.linspace(0, TAU, 7, endpoint=False)], "lacquer", segments=20, arc=(0.35, math.pi - 0.35), name="lid")
    keep(cw.place(lid, at=(x, y, z + 0.05), rot=tilt))


def belly(quiet):
    """Mouth slit and gill slits on the pale underside."""
    quiet.append(ribbon([(-1.9, 7.25), (0.0, 7.35), (1.9, 7.25)], 0.16, -0.02, 0.06, "lacquer", surface=bot_z))
    for side in (1, -1):
        for k in range(5):
            y = 3.6 - k * 0.75
            quiet.append(ribbon([(side * 1.35, y), (side * 2.0, y - 0.2), (side * 2.5, y - 0.5)], 0.11, -0.02, 0.05, "lacquer", surface=bot_z))


def barnacle(x, y, size, surface=top_z, mat="alabaster_dark"):
    """A small worn cone with an open crown, pressed into the skin."""
    r = size
    profile = [(0.0, -0.05), (r, -0.05), (r * 0.8, r * 0.55), (r * 0.42, r * 0.7), (r * 0.3, r * 0.35)]
    obj = cw.lathe(profile, mat, segments=5, name="barnacle")
    return keep(cw.place(obj, at=(x, y, surface(x, y)), rot=(random.uniform(-12, 12), random.uniform(-12, 12), random.uniform(0, 60))))


def barnacles():
    """Crusted along the brow and the front of the head, scattered back over the shoulders and on the lobes' roots."""
    for side in (1, -1):
        for k in range(26):
            a = random.uniform(-0.3, math.pi + 0.3)
            d = random.uniform(0.5, 1.15)
            x = side * (BROW_X + 0.35 + 0.9 * d * math.cos(a) * 1.1)
            y = BROW_Y - 0.15 + 0.75 * d * math.sin(a) + 0.15
            barnacle(x, y, random.uniform(0.07, 0.2), mat="alabaster" if k % 3 else "alabaster_dark")
        for _ in range(16):
            s = random.uniform(0.05, 0.3)
            x = side * s * HALF
            y = y_at(s, random.uniform(0.0, 0.12) ** 1.5)
            barnacle(x, y, random.uniform(0.06, 0.16))
        for _ in range(10):
            x, y = side * random.uniform(0.8, 5.5), random.uniform(-1.0, 4.5)
            barnacle(x, y, random.uniform(0.05, 0.12), mat="alabaster")


def tail():
    """A whip of hide with bronze bands, a small dorsal fin at its root and a brass finial at the tip."""
    count = 32
    path = []
    for i in range(count + 1):
        t = i / count
        y = -8.6 - (TAIL - 8.6) * t
        path.append((0.0, y, 0.15 - 0.9 * t * t + 0.25 * math.sin(t * 2.6)))
    radius = lambda t: 0.06 + 0.78 * (1 - t) ** 1.6  # noqa: E731
    whip = keep(cw.sweep(cw.circle(1.0, 10, squash=0.8), path, "lacquer", scale=lambda t: radius(t), name="tail"))
    for k in range(7):
        t = 0.12 + k * 0.11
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
    return [whip, fin]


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
    keep(cw.box((3.5, 3.3, 0.9), "alabaster_dark", at=(0, SHRINE_Y, z0 + 0.5 - 0.45), bevel_width=0.22, segments=3, name="platform"))
    keep(cw.box((1.5, 0.6, 0.3), "alabaster_dark", at=(0, SHRINE_Y + 1.85, z0 + 0.05), bevel_width=0.12, segments=2, name="step"))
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
    keep(cw.box((3.1, 0.42, 0.34), "alabaster", at=(0, SHRINE_Y + 1.15, top + 2.35 + 0.33), bevel_width=0.1, segments=2, name="lintel"))
    # Two lanterns hang from the lintel on short chains.
    for sx in (-0.75, 0.75):
        hanging_lantern(sx, SHRINE_Y + 1.15, top + 2.35 + 0.16, 0.7)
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


def lantern_box(x, y, z, size=1.0, mat="bronze"):
    """A small lantern: a domed cap, a cage of four posts round a glowing core, a footed base."""
    core = cw.lathe([(0, 0), (0.1 * size, 0.02 * size), (0.13 * size, 0.16 * size), (0.1 * size, 0.3 * size), (0, 0.32 * size)], "glow", segments=8, name="lantern_core")
    keep(cw.place(core, at=(x, y, z + 0.06 * size)))
    keep(cw.place(cw.lathe([(0, 0.0), (0.2 * size, 0.0), (0.16 * size, 0.06 * size), (0, 0.07 * size)], mat, segments=8, name="lantern_base"), at=(x, y, z)))
    cap = cw.lathe([(0, 0.0), (0.25 * size, 0.0), (0.22 * size, 0.05 * size), (0.1 * size, 0.17 * size), (0.03 * size, 0.24 * size), (0.0, 0.27 * size)], mat, segments=8, name="lantern_cap")
    keep(cw.place(cap, at=(x, y, z + 0.38 * size)))
    for k in range(4):
        a = TAU * (k + 0.5) / 4
        keep(cw.box((0.035 * size, 0.035 * size, 0.34 * size), mat, at=(x + 0.15 * size * math.cos(a), y + 0.15 * size * math.sin(a), z + 0.21 * size), name="lantern_post"))


def hanging_lantern(x, y, z, drop):
    keep(cw.box((0.03, 0.03, drop), "bronze", at=(x, y, z - drop / 2), name="chain"))
    lantern_box(x, y, z - drop - 0.45, 1.1)


def stone_lantern(x, y, lean=0.0):
    """A squat stone lantern of the kind set along old harbour walls, its cap worn round and mossy."""
    z = top_z(x, y) - 0.05
    keep(cw.place(cw.lathe([(0, 0), (0.34, 0), (0.3, 0.12), (0.14, 0.2), (0.12, 0.8), (0.2, 0.86), (0, 0.88)], "alabaster_dark", segments=8, name="lantern_foot"), at=(x, y, z), rot=(lean, 0, 0)))
    keep(cw.place(cw.box((0.44, 0.44, 0.38), "alabaster", at=(0, 0, 0), bevel_width=0.05, name="firebox"), at=(x, y, z + 1.08), rot=(lean, 0, 20)))
    keep(cw.place(cw.lathe([(0, 0.18), (0.12, 0.16), (0.14, 0.0), (0, -0.02)], "glow", segments=8, name="flame"), at=(x, y, z + 0.98)))
    roof = cw.lathe([(0, 0), (0.48, 0), (0.46, 0.08), (0.2, 0.26), (0.08, 0.34), (0.1, 0.42), (0, 0.46)], "alabaster", segments=8, name="lantern_roof")
    keep(cw.place(roof, at=(x, y, z + 1.27), rot=(lean, 0, 22)))
    moss_lump(x + 0.12, y, 0.18, surface_z=z + 1.5)


def lanterns():
    """Set on the back by people long ago: a pair of stone lanterns before the shrine, small bronze ones down the spine."""
    stone_lantern(-2.55, 0.9, lean=4)
    stone_lantern(2.45, 1.1, lean=-6)
    for x, y in ((0.0, 4.6), (-1.7, -5.6), (1.6, -6.0)):
        z = top_z(x, y)
        keep(cw.box((0.06, 0.06, 0.9), "bronze", at=(x, y, z + 0.45), name="lantern_pole"))
        keep(cw.box((0.5, 0.05, 0.05), "bronze", at=(x + 0.22, y, z + 0.88), name="lantern_arm"))
        hanging_lantern(x + 0.44, y, z + 0.88, 0.12)


def tone(obj, value):
    """Writes the vertex tone channel, which the engine reads on this creature as how pale the hide is there."""
    data = obj.data
    attr = data.color_attributes["shade"]
    colour = np.empty(len(data.vertices) * 4, dtype=np.float32)
    attr.data.foreach_get("color", colour)
    colour = colour.reshape(-1, 4)
    co = np.empty(len(data.vertices) * 3, dtype=np.float32)
    data.vertices.foreach_get("co", co)
    world = np.array(obj.matrix_world)
    co = co.reshape(-1, 3) @ world[:3, :3].T + world[:3, 3]
    colour[:, 2] = value(co[:, 0], co[:, 1], co[:, 2]) if callable(value) else value
    attr.data.foreach_set("color", colour.ravel())
    data.update()


def paleness(x, y, z):
    """Dappled paler on the back, a pale old face, pale worn margins; the rest a soft slate."""
    dapple = 0.5 + 0.25 * np.sin(x * 1.7 + np.sin(y * 0.9) * 2) * np.sin(y * 1.3 + np.cos(x * 0.6) * 2) + 0.25 * np.sin(x * 4.1 - y * 3.3)
    face = np.clip((y - 4.2) / 3.2, 0, 1) * np.exp(-((x / 4.2) ** 2))
    rim = np.clip((np.abs(x) / HALF - 0.6) * 2.0, 0, 1)
    blotch = np.clip((np.sin(x * 0.45 + 1.3) * np.sin(y * 0.55 - 0.8) - 0.35) * 2.0, 0, 1)
    return np.clip(0.18 + 0.32 * dapple * dapple + 0.55 * face + 0.25 * rim + 0.2 * blotch, 0, 1)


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
    colour[:, 0] *= np.where(under, (1 - 0.35 * spots) * (1 - 0.45 * rim), 0.9 + 0.1 * dapple)
    attr.data.foreach_set("color", colour.ravel())
    data.update()


def ray():
    quiet = []
    skin = [keep(hide())]
    spine()
    for side in (1, -1):
        strings(side)
        skin.append(lobe(side))
        eye(side, quiet)
    belly(quiet)
    barnacles()
    skin += tail()
    shrine()
    lanterns()
    cw.finish(parts, smooth_angle=40, ao_distance=3.0, ao_samples=40)
    mottle(skin[0])
    for obj in skin:
        tone(obj, paleness)
    for obj in quiet:
        tone(obj, 0.0)
    return cw.join(parts, "tide_ray")


def calf():
    """Its young: the same soft body without a shrine, strings or barnacles, paler, its eye already old."""
    quiet = []
    skin = [keep(hide(22, 14))]
    for side in (1, -1):
        skin.append(lobe(side, crusted=False))
        eye(side, quiet)
    skin += tail()
    cw.finish(parts, smooth_angle=40, ao_distance=3.0, ao_samples=16)
    mottle(skin[0])
    for obj in skin:
        tone(obj, lambda x, y, z: np.clip(paleness(x, y, z) + 0.2, 0, 1))
    for obj in quiet:
        tone(obj, 0.0)
    return cw.join(parts, "tide_calf")


def main():
    ray()
    parts.clear()
    calf()
    cw.export("r1-tide-ray")


main()
