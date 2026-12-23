"""World I, the Glass Meridian: the ring, its two feet and the basin. Builds the modules, lays lightmap UVs, exports.

blender --background --factory-startup --python-exit-code 1 --python assets/blender/traced/ring.py

Numbers are the plan's (out of the design pages, in metres). The ring is 90 copies of one 4-degree rim segment.
For the bake every copy above the sea is real geometry whose lightmap UVs sit in its own tile of one atlas, so
each copy gets its own traced light; the engine draws the segment once, instanced, and offsets each copy into its
tile. The feet, the basin lip, the arches near the feet and the governor house are unique and bake into their own,
finer lightmap. The lens, its mullions and shoes, and the lamps are drawn live by the engine.

Writes public/traced/module.glb, public/traced/feet.glb, public/traced/ring.json and tmp/traced/set.blend.
Blender (x, y, z) is engine (x, z, -y): x east, y north, z up. The ring stands in the XZ plane, tilted 4 degrees
back (its crown 140 m north) about an east-west axle through both bearings at sea level.
"""

import json
import math
import sys
from pathlib import Path

import bpy
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import kit  # noqa: E402
import light  # noqa: E402
from kit import T, box, cyl, emit  # noqa: E402

ROOT = HERE.parents[2]
OUT = ROOT / "public" / "traced"
WORK = ROOT / "tmp" / "traced"
OUT.mkdir(parents=True, exist_ok=True)
WORK.mkdir(parents=True, exist_ok=True)

R_OUT, R_IN, HALF = 1500.0, 1410.0, 60.0  # rim: outer diameter 3,000, 90 deep, 120 front to back
CZ = 500.0  # centre: crown +2,000, lowest point -1,000, the lower third under water
STEP = math.radians(4.0)
COUNT = 90
TILT = math.radians(-4.0)  # about x: the crown leans north
FOOT_X, FOOT_W, FOOT_D, FOOT_H = 1430.0, 320.0, 260.0, 110.0
BASIN_X, BASIN_Y = 1440.0, 350.0  # half the basin, round-ended: on to where the rim goes down into the sea
OZ = [0.0]  # height of the ring centre for what is being built: 0 for the instanced template

# Section of the rim (r from the ring centre, y across, north +), counter-clockwise: calm faces, a stepped shoe
# ledge on the inner face, the lamp-band groove on the north face.
PROFILE = [
    (1410, -20), (1410, 20), (1422, 20), (1422, 40), (1434, 40), (1434, 60),
    (1477, 60), (1477, 58.5), (1480, 58.5), (1480, 60), (1496, 60), (1500, 56),
    (1500, -56), (1496, -60), (1434, -60), (1434, -40), (1422, -40), (1422, -20),
]
CLADDING = [(1499.6, -55.5), (1500.5, -55.5), (1500.5, 55.5), (1499.6, 55.5)]


def tilt_matrix():
    c, s = math.cos(TILT), math.sin(TILT)
    M = np.eye(4)
    M[1, 1], M[1, 2], M[2, 1], M[2, 2] = c, -s, s, c
    return M


def ring_xyz(r, y, a):
    return (r * math.cos(a), y, OZ[0] + r * math.sin(a))


def sweep_profile(g, mat, prof, a0, a1, n, grow=0.0, caps=False):
    """Sweeps a closed (r, y) profile round the ring axis from angle a0 to a1, centred on the origin."""
    cr = sum(p[0] for p in prof) / len(prof)
    prof = [(cr + (r - cr) * (1 + grow / 45.0), y * (1 + grow / 60.0)) for r, y in prof]
    m = len(prof)
    v, f = [], []
    for k in range(n + 1):
        a = a0 + (a1 - a0) * k / n
        v += [ring_xyz(r, y, a) for r, y in prof]
    for k in range(n):
        for i in range(m):
            i1 = (i + 1) % m
            f.append((k * m + i, k * m + i1, (k + 1) * m + i1, (k + 1) * m + i))
    # one global orientation check against the outer face (largest r)
    V = np.array(v)
    i_out = max(range(m), key=lambda i: prof[i][0] + prof[(i + 1) % m][0])
    q = f[i_out]
    p = V[list(q)]
    nrm = np.cross(p[1] - p[0], p[2] - p[0])
    mid = p.mean(0) - np.array((0, 0, OZ[0]))
    if np.dot(nrm, mid * np.array((1, 0, 1))) < 0:
        f = [tuple(reversed(x)) for x in f]
    if caps:
        for k, sgn in ((0, -1), (n, 1)):
            a = a0 if k == 0 else a1
            c = len(v)
            v.append(ring_xyz(cr, 0.0, a))
            fan = [(c, k * m + i, k * m + (i + 1) % m) for i in range(m)]
            tangent = np.array((-math.sin(a), 0, math.cos(a))) * sgn
            P = np.array(v)
            t0 = fan[0]
            nn = np.cross(P[t0[1]] - P[t0[0]], P[t0[2]] - P[t0[0]])
            if np.dot(nn, tangent) < 0:
                fan = [tuple(reversed(x)) for x in fan]
            f += fan
    emit(g, mat, v, f)


def on_ring(a, r, y):
    """A frame on the ring: origin at (r, y, a), x along the tangent, y across the ring, z outward."""
    o = np.array(ring_xyz(r, y, a))
    tx = np.array((-math.sin(a), 0, math.cos(a)))
    tz = np.array((math.cos(a), 0, math.sin(a)))
    M = np.eye(4)
    M[:3, 0], M[:3, 1], M[:3, 2], M[:3, 3] = tx, (0, 1, 0), tz, o
    return M


def side_frame(a, r, y, sgn):
    """A frame on a side face: x along the tangent, y outward from the face (sgn = +1 back, -1 front), z radial."""
    o = np.array(ring_xyz(r, y, a))
    tx = np.array((-math.sin(a), 0, math.cos(a)))
    tz = np.array((math.cos(a), 0, math.sin(a)))
    M = np.eye(4)
    M[:3, 0], M[:3, 1], M[:3, 2], M[:3, 3] = tx * sgn, (0, sgn, 0), tz, o
    return M


def pipe_frame(p0, d):
    """Frame whose local +z runs along d from p0."""
    z = d / np.linalg.norm(d)
    x = np.cross((0, 1, 0), z)
    if np.linalg.norm(x) < 1e-6:
        x = np.array((1, 0, 0))
    x = x / np.linalg.norm(x)
    y = np.cross(z, x)
    M = np.eye(4)
    M[:3, 0], M[:3, 1], M[:3, 2], M[:3, 3] = x, y, z, p0
    return M


def module():
    """One rim segment: broad calm plates, a thin seam at the joint, black collector cladding outside."""
    g = "module"
    h = STEP / 2
    sweep_profile(g, "concrete", PROFILE, -h, h, 4)
    sweep_profile(g, "metal", CLADDING, -h, h, 4)
    sweep_profile(g, "metal", PROFILE, -h, -h + 0.8 / R_OUT, 1, grow=0.3, caps=True)


def pchip(xs, ys):
    """A monotone cubic through the knots (Fritsch-Carlson): one smooth curve with no overshoot."""
    xs, ys = np.asarray(xs, float), np.asarray(ys, float)
    h = np.diff(xs)
    d = np.diff(ys) / h
    m = np.zeros_like(ys)
    m[0], m[-1] = d[0], d[-1]
    for i in range(1, len(xs) - 1):
        if d[i - 1] * d[i] > 0:
            w1, w2 = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]
            m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i])

    def f(x):
        i = int(np.clip(np.searchsorted(xs, x) - 1, 0, len(xs) - 2))
        t = (x - xs[i]) / h[i]
        h00, h10, h01, h11 = 2 * t**3 - 3 * t**2 + 1, t**3 - 2 * t**2 + t, -2 * t**3 + 3 * t**2, t**3 - t**2
        return h00 * ys[i] + h10 * h[i] * m[i] + h01 * ys[i + 1] + h11 * h[i] * m[i + 1]
    return f


# The cradle, along |x|: its height, and its width over both walls at the sea (the plan's "The cradle").
CRADLE_X = [650, 700, 1000, 1250, 1430, 1660, 1700]
cradle_h = pchip(CRADLE_X, [-2, 4, 25, 60, 110, 260, 285])
cradle_w = pchip(CRADLE_X, [40, 60, 190, 330, 420, 600, 620])
SLOT, LEAN = 85.0, math.tan(math.radians(24.0))  # the slot: 170 wide at the sea, opening 24 degrees each way
LEDGE_X = (1340.0, 1520.0)  # the observing ledge on the east cradle's north toe, 180 long and 22 deep, at +2
NF = 14  # points down the concave north face


def smooth(e0, e1, x):
    t = min(max((x - e0) / (e1 - e0), 0.0), 1.0)
    return t * t * (3 - 2 * t)


def BUTTRESS_W(hb):
    return 10 + 0.09 * hb


def buttress_near(x):
    """Distance along x to the nearest buttress's side (negative inside it)."""
    h0, h1 = float(cradle_h(760)), float(cradle_h(1660))
    kb = min(max(round((x - 700) / 60), 1), 16)
    xb = 700 + 60 * kb
    hb = 20 + 150 * (float(cradle_h(xb)) - h0) / (h1 - h0)
    return abs(x - xb) - BUTTRESS_W(hb) / 2


def cradle_section(x, lived):
    """The cradle's section at |x|: dict of the numbers that shape it."""
    h, w2 = float(cradle_h(x)), float(cradle_w(x)) / 2
    beta = smooth(1150, 1200, x)  # the slot opens where the rim comes down through the cradle
    t = 16 + 24 * smooth(700, 1700, x)
    top0 = 6 + (w2 - 6) * 0.3
    top1 = SLOT + h * LEAN + t
    ytop = top0 + (top1 - top0) * beta
    nt = 0.5 * top0 + (SLOT + h * LEAN - 0.5 * top0) * beta
    floor = -8.0 + 10.0 * smooth(1500, 1530, x)  # past the rim the slot floor is stone, 2 above the sea
    zf = h + (floor - h) * beta
    nf = max(nt - max((h - zf) * LEAN, 0.3), 1.0)
    # three stepped ledges along the north toe: the quay at +2 (the observing ledge, deeper, on the east), +8, +14
    hh = max(h, 0.5)
    steps = [min(2.0, 0.4 * hh), min(8.0, 0.6 * hh), min(14.0, 0.75 * hh)]
    ledge = lived and LEDGE_X[0] <= x <= LEDGE_X[1]
    room = max(min(1.0, (w2 - ytop) / 60.0), 0.05)
    depths = [(22.0 if ledge else 12.0) * room, 10.0 * room, 8.0 * room]
    return dict(h=h, w2=w2, ytop=ytop, nt=nt, nf=nf, zf=zf, steps=steps, depths=depths)


def step_y(s, k):
    """The front edge of ledge k (0 the quay)."""
    return s["w2"] - sum(s["depths"][:k])


def face_y(s, z):
    """Where the concave north face stands at height z, above the ledges: steep at the top, flaring at its foot."""
    z3 = s["steps"][2]
    y3 = step_y(s, 3)
    u = min(max((s["h"] - z) / max(s["h"] - z3, 1e-3), 0.0), 1.0)
    return s["ytop"] + (y3 - s["ytop"]) * u ** 2.2


def section_points(s):
    north = [(s["w2"], -8.0)]
    for k in range(3):
        north += [(step_y(s, k), s["steps"][k]), (step_y(s, k + 1), s["steps"][k])]
    z3 = s["steps"][2]
    for j in range(NF - 1, -1, -1):
        u = j / NF
        z = s["h"] - u * (s["h"] - z3)
        north.append((s["ytop"] + (step_y(s, 3) - s["ytop"]) * u ** 2.2, z))
    north += [(s["nt"], s["h"]), (s["nf"], s["zf"])]
    south = [(-y, z) for y, z in reversed(north)]
    return north + south


def cradle(sx):
    """One cradle: the foot and its half of the basin lip as one pale stone shape drawn with the ring's own curve.
    It comes out of the sea at |x| 650 as the lip, rises always steeper to a horn at 1,700, split by the slot the rim
    leans in. Three stepped ledges run the length of its north toe; curved buttresses stand on them every 60 m with
    dark hollows between. On the east, lamps along every ledge, doors in the risers, the twelve seats on the quay.
    The drum, the bull gear and pinion house."""
    g = "feet"
    lived = sx > 0
    xs = list(np.arange(650.0, 1700.0, 10.0)) + [1700.0]
    secs = [cradle_section(x, lived) for x in xs]
    rows = [section_points(s) for s in secs]
    m = len(rows[0])
    v, f = [], []
    for x, row in zip(xs, rows):
        v += [(sx * x, y, z) for y, z in row]
    for k in range(len(xs) - 1):
        for i in range(m - 1):
            f.append((k * m + i, k * m + i + 1, (k + 1) * m + i + 1, (k + 1) * m + i))
    # one global orientation: the quay must face up
    V = np.array(v)
    k = len(xs) // 2
    q = f[k * (m - 1) + 1]
    p = V[list(q)]
    if np.cross(p[1] - p[0], p[2] - p[0])[2] < 0:
        f = [tuple(reversed(x)) for x in f]
    # the two ends, each half its own polygon (the slot splits them)
    half = m // 2
    for k, sgn in ((0, -1), (len(xs) - 1, 1)):
        for idx in (list(range(0, half)), list(range(half, m))):
            c = len(v)
            pts = [v[k * m + i] for i in idx]
            pts += [(pts[-1][0], 0.0, pts[-1][2]), (pts[0][0], 0.0, -8.0)] if idx[0] == 0 else \
                   [(pts[-1][0], 0.0, -8.0), (pts[0][0], 0.0, pts[0][2])]
            pts = [p_ for n_, p_ in enumerate(pts) if n_ == 0 or np.linalg.norm(np.subtract(p_, pts[n_ - 1])) > 1e-3]
            v += pts
            poly = list(range(c, c + len(pts)))
            P = np.array(pts)
            nrm = np.zeros(3)
            for a in range(len(P)):
                nrm += np.cross(P[a], P[(a + 1) % len(P)])
            if nrm[0] * sx * sgn < 0:
                poly.reverse()
            f.append(tuple(poly))
    emit(g, "stone", v, f)

    # curved buttresses on the north face, one every 60 m, shrinking with the wall
    h0, h1 = float(cradle_h(760)), float(cradle_h(1660))
    for kb in range(1, 17):
        xb = 700.0 + 60.0 * kb
        s = cradle_section(xb, lived)
        hb = 20 + 150 * (s["h"] - h0) / (h1 - h0)
        zh = min(hb, s["h"] - 1.0)
        buttress(g, sx * xb, s, zh, BUTTRESS_W(hb))

    # along every ledge: small lamps every 7 m against the riser behind it, a door in the riser every 28 m. The
    # quay runs on in front of the buttresses; the two ledges above it run in the hollows between them.
    for k in range(3):
        x, i = 762.0, 0
        while x < 1690.0:
            s = cradle_section(x, lived)
            z = s["steps"][k]
            top = s["steps"][k + 1] if k < 2 else s["steps"][2] + 6
            if s["h"] > 12 and top - z > 4.5 and (k == 0 or buttress_near(x) > 2.0):
                yb = step_y(s, k + 1) + 0.3
                # a small round lamp in a dark frame on the riser
                Ml = T(sx * x, yb - 0.05, z + 3.0, rx=-math.pi / 2)
                cyl(g, "metal", 0.45, 0.45, 0.25, 12, Ml)
                cyl(g, "glow" if lived else "metal", 0.3, 0.3, 0.32, 12, Ml)
                if lived:
                    kit.mark("lamp", sx * x, yb + 0.6, z + 3.0)
                if i % 4 == 2:
                    Mo = T(sx * (x + 3.5), yb - 0.25, z + 1.2, rx=math.pi / 2) @ np.diag((1.8, 1.0, 1.0, 1.0))
                    cyl(g, "metal", 1.0, 1.0, 0.8, 20, Mo)
            x += 7.0
            i += 1
    if lived:
        s = cradle_section(1430.0, lived)
        yl = s["w2"] - 9.0
        for j in range(12):
            x_ = 1430 - 80 + j * 14.5
            box(g, "stone", x_ - 1.3, yl - 3, 2, x_ + 1.3, yl + 3, 2.8)
            Ms = T(x_, yl - 2.2, 2.6, rx=-0.9)
            box(g, "stone", -1.3, 0, 0, 1.3, 0.8, 3.4, Ms)
        kit.mark("ledge", 1430.0, yl, 2.0)

    # bearing drum where the rim comes down into the slot, its axis the axle, half under the sea
    Md = np.eye(4)
    Md[:3, 0], Md[:3, 1], Md[:3, 2] = (0, 1, 0), (0, 0, 1), (sx * -1.0, 0, 0)
    if np.linalg.det(Md[:3, :3]) < 0:
        Md[:3, 1] *= -1
    Md[:3, 3] = (sx * 1270.0, 0, 0)
    cyl(g, "metal", 90.0, 90.0, 16.0, 64, Md)
    cyl(g, "stone", 60.0, 60.0, 20.0, 48, Md)
    # bull gear on the horn's sheer outer end, and the pinion house that turns it
    outer = sx * 1700.0
    Mg = Md.copy()
    Mg[:3, 2] *= -1
    Mg[:3, 1] *= -1
    Mg[:3, 3] = (outer, 0, 10)
    cyl(g, "metal", 110.0, 110.0, 14.0, 72, Mg)
    for k in range(60):
        a = math.tau * k / 60
        Mt = Mg @ T(112.5 * math.cos(a), 112.5 * math.sin(a), 0, rz=a)
        box(g, "metal", -2.5, -2.2, 0.0, 2.5, 2.2, 14.0, Mt)
    xa, xb_ = sorted((outer, outer + sx * 30))
    box(g, "stone", xa, -20, 124, xb_, 20, 154)
    box(g, "metal", outer + sx * 30 - 0.2, -1, 138, outer + sx * 30 + 0.2, 1, 140)
    kit.mark("foot", sx * FOOT_X, 0.0, 0.0)


def buttress(g, xb, s, zh, wb):
    """A curved buttress: it stands on the top ledge, its front rising sheer and then rounding over into the wall
    at zh, like a rib growing out of the hollow face."""
    z3 = s["steps"][1]
    yf = step_y(s, 1) - 0.5  # it stands on the second ledge, out to its edge, over the top ledge
    yw = face_y(s, zh)
    z1 = z3 + 0.35 * (zh - z3)
    A, B = yf - yw, zh - z1
    n = 16
    outline = [(yw - 8.0, zh + 2.0)]
    for j in range(n + 1):
        th = (math.pi / 2) * (1 - j / n)
        outline.append((yw + A * math.cos(th), z1 + B * math.sin(th)))
    outline += [(yf, z3 - 0.5)]
    # its back runs down inside the hollow face, so it never stands off it
    for j in range(n):
        z = z3 - 0.5 + (zh + 2.0 - z3 + 0.5) * j / n
        outline.append((min(face_y(s, max(z, s["steps"][2])), step_y(s, 2)) - 8.0, z))
    m = len(outline)
    v = [(xb - wb / 2, y, z) for y, z in outline] + [(xb + wb / 2, y, z) for y, z in outline]
    f = []
    for i in range(m):
        i1 = (i + 1) % m
        f.append((i, i1, m + i1, m + i))
    f.append(tuple(range(m)))
    f.append(tuple(range(2 * m - 1, m - 1, -1)))
    cy, cz = yw, z3

    def outward(c):
        if abs(c[0] - xb) > wb * 0.49:
            return np.array((c[0] - xb, 0, 0))
        return np.array((0, c[1] - cy + 1e-3, c[2] - cz))

    f = kit.oriented(v, f, outward)
    emit(g, "stone", v, f)


def rib(g, a, M0, D=30.0, T_=9.0):
    """A great arch across the rim's inner face, as in the first picture: its legs flow out of the face's north and
    south edges, wider and deeper as they go down, and its crown stands D proud of the face with an opening under it."""
    tangent = np.array((-math.sin(a), 0, math.cos(a)))
    n = 24
    v, mids = [], []
    for k in range(n + 1):
        th = math.pi * k / n
        sn = math.sin(th)
        y = 56.0 * math.cos(th)
        rx = 1434.0 - (24.0 + D) * sn
        rn = rx + T_ + 14.0 * (1 - sn) ** 2
        w = 7.0 + 6.0 * (1 - sn) ** 2
        for r in (rx, rn):
            p = np.array((r * math.cos(a), y, CZ + r * math.sin(a)))
            v += [p - tangent * w, p + tangent * w]
        r_mid = (rx + rn) / 2
        mids.append(np.array((r_mid * math.cos(a), y, CZ + r_mid * math.sin(a))))
    f = []
    for k in range(n):
        b0, b1 = 4 * k, 4 * (k + 1)
        # per station: (rx,-w), (rx,+w), (rn,-w), (rn,+w)
        f += [(b0 + 0, b0 + 1, b1 + 1, b1 + 0), (b0 + 2, b1 + 2, b1 + 3, b0 + 3),
              (b0 + 1, b0 + 3, b1 + 3, b1 + 1), (b0 + 0, b1 + 0, b1 + 2, b0 + 2)]

    def outward(c):
        m = min(mids, key=lambda q: float(np.sum((q - c) ** 2)))
        return c - m

    f = kit.oriented(v, f, outward)
    emit(g, "concrete", v, f, M0)


def crown():
    """The governor house straddling the crown, and its dark crown lamp on the south face."""
    g = "feet"
    M = tilt_matrix()
    top = CZ + R_OUT
    box(g, "concrete", -45, -30, top - 4, 45, 30, top + 40, M)
    box(g, "metal", -47, -32, top + 40, 47, 32, top + 42, M)
    Ml = M @ T(0, -30.2, top + 22, rx=math.pi / 2)
    cyl(g, "metal", 6.0, 6.0, 0.6, 32, Ml)


def present_modules():
    """Segments with any part above the sea; the rest hang unseen in the black basin."""
    out = []
    for i in range(COUNT):
        a = i * STEP
        top = CZ + R_OUT * max(math.sin(a - STEP / 2), math.sin(a + STEP / 2), math.sin(a) if abs(math.cos(a)) < 1 else -1)
        if top > -40:
            out.append((i, a))
    return out


def lightmap_uvs(ob, margin=0.003):
    bpy.ops.object.select_all(action="DESELECT")
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(40), island_margin=0.0, area_weight=0.0, correct_aspect=True,
                             scale_to_bounds=False)
    bpy.ops.uv.pack_islands(rotate=True, margin=margin, shape_method="CONCAVE", margin_method="FRACTION")
    bpy.ops.object.mode_set(mode="OBJECT")


def tiled_ring(mod, instances, grid, inset):
    """Real geometry for every module copy, each with its lightmap UVs moved into its own tile."""
    me = mod.data
    nv = len(me.vertices)
    co = np.empty(nv * 3, dtype=np.float64)
    me.vertices.foreach_get("co", co)
    co = co.reshape(-1, 3)
    loops = np.empty(len(me.loops), dtype=np.int32)
    me.loops.foreach_get("vertex_index", loops)
    starts = np.empty(len(me.polygons), dtype=np.int32)
    me.polygons.foreach_get("loop_start", starts)
    totals = np.empty(len(me.polygons), dtype=np.int32)
    me.polygons.foreach_get("loop_total", totals)
    mats = np.empty(len(me.polygons), dtype=np.int32)
    me.polygons.foreach_get("material_index", mats)
    uv = np.empty(len(me.loops) * 2, dtype=np.float64)
    me.uv_layers.active.data.foreach_get("uv", uv)
    uv = uv.reshape(-1, 2)
    V, L, S, Tt, Mi, UV = [], [], [], [], [], []
    for n, (i, a, tile) in enumerate(instances):
        c, s = math.cos(a), math.sin(a)
        rot = np.array([[c, 0, -s], [0, 1, 0], [s, 0, c]])
        V.append(co @ rot.T + np.array((0, 0, CZ)))
        L.append(loops + n * nv)
        S.append(starts + n * len(me.loops))
        Tt.append(totals)
        Mi.append(mats)
        UV.append((uv * (1 - 2 * inset) + inset + np.array(tile)) / grid)
    V = np.concatenate(V)
    out = bpy.data.meshes.new("ring")
    out.vertices.add(len(V))
    out.vertices.foreach_set("co", V.ravel().astype(np.float32))
    Lc = np.concatenate(L)
    out.loops.add(len(Lc))
    out.loops.foreach_set("vertex_index", Lc)
    Sc = np.concatenate(S)
    out.polygons.add(len(Sc))
    out.polygons.foreach_set("loop_start", Sc)
    out.polygons.foreach_set("loop_total", np.concatenate(Tt))
    out.polygons.foreach_set("material_index", np.concatenate(Mi))
    for m in me.materials:
        out.materials.append(m)
    layer = out.uv_layers.new(name="lm")
    layer.data.foreach_set("uv", np.concatenate(UV).ravel().astype(np.float32))
    out.update()
    out.validate()
    ob = bpy.data.objects.new("ring", out)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def export(objs, path):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(path), export_format="GLB", use_selection=True, export_attributes=False,
                              export_normals=True, export_materials="EXPORT", export_yup=True)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    kit.make_materials()
    module()
    M0 = tilt_matrix()
    a_start = math.asin((95.0 - CZ) / R_IN)
    for k in range(6):
        a = a_start + math.radians(1.5 + 3.4 * k)
        rib("feet", a, M0)
        rib("feet", math.pi - a, M0)
    cradle(1)
    cradle(-1)
    crown()
    objs = kit.build_objects()
    mod, feet = objs["module"], objs["feet"]
    for o in (mod, feet):
        o.data.attributes.remove(o.data.attributes["_tint"])
        o.data.attributes.remove(o.data.attributes["_anim"])
    lightmap_uvs(mod, margin=0.01)
    lightmap_uvs(feet, margin=0.002)
    present = present_modules()
    grid = math.ceil(math.sqrt(len(present)))
    instances = [(i, a, (n % grid, n // grid)) for n, (i, a) in enumerate(present)]
    ring = tiled_ring(mod, instances, grid, inset=0.004)
    ring.rotation_euler.x = TILT
    # the sea, for the bake only: pale shallows give a little light back to the north faces; the basin gives none
    me = bpy.data.meshes.new("sea")
    me.from_pydata([(-12000, -12000, 0), (12000, -12000, 0), (12000, 12000, 0), (-12000, 12000, 0)], [], [(0, 1, 2, 3)])
    me.materials.append(bpy.data.materials["shallows"])
    sea = bpy.data.objects.new("sea", me)
    bpy.context.scene.collection.objects.link(sea)
    cx = BASIN_X - BASIN_Y
    pts = [(cx + BASIN_Y * math.cos(t), BASIN_Y * math.sin(t), 0.05) for t in np.linspace(-math.pi / 2, math.pi / 2, 24)]
    pts += [(-cx + BASIN_Y * math.cos(t), BASIN_Y * math.sin(t), 0.05) for t in np.linspace(math.pi / 2, 3 * math.pi / 2, 24)]
    me = bpy.data.meshes.new("basin")
    me.from_pydata(pts, [], [tuple(range(len(pts)))])
    me.materials.append(bpy.data.materials["sea"])
    basin = bpy.data.objects.new("basin", me)
    bpy.context.scene.collection.objects.link(basin)
    mod.hide_render = True  # the module itself is the template; the bake sees the ring
    bpy.ops.wm.save_as_mainfile(filepath=str(WORK / "set.blend"))
    export([mod], OUT / "module.glb")
    export([feet], OUT / "feet.glb")
    info = {
        "R": R_OUT, "rIn": R_IN, "half": HALF, "cz": CZ, "step": STEP, "tilt": TILT, "grid": grid, "inset": 0.004,
        "instances": [{"i": i, "a": a, "tile": list(t)} for i, a, t in instances],
        "foot": {"x": FOOT_X, "w": FOOT_W, "d": FOOT_D, "h": FOOT_H},
        "basin": {"x": BASIN_X, "y": BASIN_Y},
        "cradle": {"x": [float(x) for x in np.arange(650.0, 1701.0, 10.0)],
                   "h": [float(cradle_h(x)) for x in np.arange(650.0, 1701.0, 10.0)],
                   "w": [float(cradle_w(x)) for x in np.arange(650.0, 1701.0, 10.0)]},
        "sun": list(light.SUN),
        "markers": kit.MARKERS,
    }
    (OUT / "ring.json").write_text(json.dumps(info))
    print("modules", len(present), "grid", grid, "module faces", len(mod.data.polygons), "feet faces", len(feet.data.polygons))


main()
