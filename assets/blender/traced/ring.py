"""World I, the Glass Meridian: the ring, its two feet and the basin. Builds the modules, lays lightmap UVs, exports.

blender --background --factory-startup --python-exit-code 1 --python assets/blender/traced/ring.py

Numbers are the plan's (out of the design pages, in metres). The ring is 90 copies of one 4-degree rim segment.
For the bake every copy above the sea is real geometry whose lightmap UVs sit in its own tile of one atlas, so
each copy gets its own traced light; the engine draws the segment once, instanced, and offsets each copy into its
tile. The cradles and their arches are unique and bake into their own, finer lightmap; so does the governor house,
which rides the ring. The lens, its mullions and shoes, and the lamps are drawn live by the engine.

Writes public/traced/module.glb, feet.glb, crown.glb, ring.json and tmp/traced/set.blend.
Blender (x, y, z) is engine (x, z, -y): x east, y north, z up. The ring is built standing in the XZ plane and leans
its crown north by LEAN about an east-west axle through both bearings at sea level. Everything that rides the ring
is exported standing; the engine leans it. The bake sees it leaning.
"""

import json
import math
import sys
from pathlib import Path

import bpy
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import bay  # noqa: E402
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
LEAN = 50.0  # degrees, the crown to the north, as it lies now against the harbour
LEAN_RESTART = 10.0  # where the restart stands it; nothing of the cradles may stand in the way between the two
TILT = -math.radians(LEAN)  # about x
# The deep the lower ring swings in: 1,100 m down, black, from 860 south to just north of the glass's line at sea level
# (the rim's front face stands 60 proud of the glass, and at the restart it swings north of that line under water);
# further north where the rim comes up through the saddles.
DEEP = {"x": 1440.0, "south": 860.0, "north": 70.0, "saddleX": 1250.0, "saddleNorth": 110.0}
# The tear: a long gash in the east of the lens, open at the rim from 600 to 1,420 up the ring, narrowing west to a ragged
# point at x -570, s 830. On each row the whole glass ends, going east, at x = 1,330 - 1,900 w^0.55, give or take 120.
GASH, GASH_X, GASH_W, GASH_JAG = (600.0, 1420.0), 1330.0, 1900.0, 120.0
ROW0, ROW = 16.0, 32.0  # the lens's rows of blades: centres 16 up the ring and every 32 m above
SNAP = 640.0  # M+1,200 stands to here
OZ = [0.0]  # height of the ring centre for what is being built: 0 for the instanced template

# Section of the rim (r from the ring centre, y across, north +), counter-clockwise: calm faces, a stepped shoe
# ledge on the inner face, the lamp-band groove on the north face.
PROFILE = [
    (1410, -20), (1410, 20), (1422, 20), (1422, 40), (1434, 40), (1434, 60),
    (1477, 60), (1477, 58.5), (1480, 58.5), (1480, 60), (1496, 60), (1500, 56),
    (1500, -56), (1496, -60), (1434, -60), (1434, -40), (1422, -40), (1422, -20),
]
CLADDING = [(1499.6, -55.5), (1500.5, -55.5), (1500.5, 55.5), (1499.6, 55.5)]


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
_rise_h = pchip(CRADLE_X, [-2, 4, 25, 60, 110, 260, 330])
_rise_w = pchip(CRADLE_X, [40, 60, 190, 330, 420, 600, 620])
HORN_TIP, HORN_TAIL = 1700.0, 150.0  # past the tip the horn's outer edge sweeps down in one curve into the sea
CRADLE_END = HORN_TIP + HORN_TAIL


def cradle_h(x):
    if x <= HORN_TIP:
        return float(_rise_h(x))
    u = min((x - HORN_TIP) / HORN_TAIL, 1.0)
    return max(float(_rise_h(HORN_TIP)) * (1 - u) ** 2.0, 1.0)


def cradle_w(x):
    if x <= HORN_TIP:
        return float(_rise_w(x))
    u = min((x - HORN_TIP) / HORN_TAIL, 1.0)
    return float(_rise_w(HORN_TIP)) * (1 - 0.45 * u)
SLOT, FLARE = 85.0, math.tan(math.radians(24.0))  # the slot between the walls: 170 wide at the sea, opening 24 degrees
NF = 14  # points up the concave north face
NS = 12  # points down each face toward the slot
WALL_FROM = {1: 1395.0, -1: 1300.0}  # in the east the bay of ribs holds the shore to 1,390; in the west nothing inside 1,300
CLEAR = 4.0  # kept between any wall and any part of the ring, at any lean from the restart to now


def smooth(e0, e1, x):
    t = min(max((x - e0) / (e1 - e0), 0.0), 1.0)
    return t * t * (3 - 2 * t)


def BUTTRESS_W(hb):
    return 10 + 0.09 * hb


def swept(x, zs):
    """Where the ring passes at |x|, for each height z: the most northerly and most southerly points of the rim (its
    whole section) or the lens (glass, shoes and mullions, 6 either side of its plane) at any lean from LEAN_RESTART to
    LEAN. A point (x, y, z) lies at s = z / cos L + n tan L up the ring and n = y cos L - z sin L off its plane."""
    Z = np.asarray(zs, float)[:, None, None]
    L = np.radians(np.linspace(LEAN_RESTART, LEAN, 21))[None, :, None]
    N = np.linspace(-HALF, HALF, 61)[None, None, :]
    s = Z / np.cos(L) + N * np.tan(L)
    r = np.sqrt(x * x + (s - CZ) ** 2)
    occupied = ((r >= R_IN) & (r <= R_OUT + 1.0)) | ((np.abs(N) <= 6.0) & (r <= R_IN) & (s >= -60.0))
    y = (N + Z * np.sin(L)) / np.cos(L)
    north = np.where(occupied, y, -1e4).max(axis=(1, 2))
    south = np.where(occupied, y, 1e4).min(axis=(1, 2))
    return north, south


def cradle_section(x):
    """The numbers that shape a wall's section at |x| before the ring's sweep is cut from it."""
    h, w2 = float(cradle_h(x)), float(cradle_w(x)) / 2
    t = 16 + 24 * smooth(700, 1700, x)
    ytop = SLOT + h * FLARE + t
    hh = max(h, 0.5)
    steps = [min(2.0, 0.4 * hh), min(8.0, 0.6 * hh), min(14.0, 0.75 * hh)]
    room = max(min(1.0, (w2 - ytop) / 60.0), 0.05)
    depths = [12.0 * room, 10.0 * room, 8.0 * room]
    floor = -8.0 + 10.0 * smooth(1500, 1530, x)  # past the rim the slot floor is stone, 2 above the sea
    return dict(h=h, w2=w2, ytop=ytop, steps=steps, depths=depths, floor=floor)


def step_y(s, k):
    """The front edge of ledge k (0 the quay)."""
    return s["w2"] - sum(s["depths"][:k])


def face_y(s, z):
    """Where the concave outer face stands at height z, above the ledges: steep at the top, flaring at its foot."""
    z3 = s["steps"][2]
    u = min(max((s["h"] - z) / max(s["h"] - z3, 1e-3), 0.0), 1.0)
    return s["ytop"] + (step_y(s, 3) - s["ytop"]) * u ** 2.2


def wall_section(x):
    """The section of a wall at |x|: two halves either side of the slot the rim stands in. Each has a stepped, concave
    outer face; its face toward the slot keeps CLEAR from everything the ring sweeps through between the restart and
    now, so where the rim comes down the north half becomes a sloped seat at the rim's own angle (the saddle) and the
    half's top comes down to meet it. Returns the outline, north foot to south foot, and the two tops."""
    s = cradle_section(x)
    h, z3, floor = s["h"], s["steps"][2], s["floor"]
    zs = np.linspace(floor, h, 120)
    north, south = swept(x, zs)
    halves, tops = [], []
    for sg, edge in ((1, north), (-1, south)):
        def cut(z, sg=sg, edge=edge):  # the face toward the slot, as distance from the middle
            return max(SLOT + max(z, 0.0) * FLARE, sg * float(np.interp(z, zs, edge)) + CLEAR)
        top = h
        if face_y(s, h) - cut(h) < 6.0:
            lo, hi = z3 + 1.0, h
            for _ in range(30):
                mid = (lo + hi) / 2
                lo, hi = (mid, hi) if face_y(s, mid) - cut(mid) >= 6.0 else (lo, mid)
            top = lo
        pts = [(s["w2"], -8.0)]
        for k in range(3):
            pts += [(step_y(s, k), s["steps"][k]), (step_y(s, k + 1), s["steps"][k])]
        for j in range(NF - 1, -1, -1):
            z = top - (j / NF) * (top - z3)
            pts.append((face_y(s, z), z))
        for i in range(NS):
            z = top - (top - floor) * i / (NS - 1)
            pts.append((min(cut(z), face_y(s, z) - 2.0), z))
        halves.append([(sg * y, z) for y, z in pts])
        tops.append(top)
    return halves[0] + list(reversed(halves[1])), tops


def walls(sx):
    """One side's wall: the saddle where the rim lies, and the horn standing free beyond it with its swept point.
    The bearing drum on the axle in the slot, the bull gear under the horn's tip and the pinion house that turns it.
    Returns boxes that stand for it in the sea's shadow."""
    g = "feet"
    x0 = WALL_FROM[sx]
    xs = list(np.arange(x0, HORN_TIP, 8.0)) + list(np.arange(HORN_TIP, CRADLE_END, 6.0)) + [CRADLE_END]
    rows = [wall_section(x) for x in xs]
    m = len(rows[0][0])
    v, f = [], []
    for x, (row, _) in zip(xs, rows):
        v += [(sx * x, y, z) for y, z in row]
    for k in range(len(xs) - 1):
        for i in range(m - 1):
            f.append((k * m + i, k * m + i + 1, (k + 1) * m + i + 1, (k + 1) * m + i))
    V = np.array(v)
    # one global orientation: the north foot's face must look north
    q = f[0]
    p = V[list(q)]
    if np.cross(p[1] - p[0], p[2] - p[0])[1] < 0:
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
            P_ = np.array(pts)
            nrm = np.zeros(3)
            for a in range(len(P_)):
                nrm += np.cross(P_[a], P_[(a + 1) % len(P_)])
            if nrm[0] * sx * sgn < 0:
                poly.reverse()
            f.append(tuple(poly))
    emit(g, "stone", v, f)

    # buttresses on the horn's north face, where the wall stands free of the rim
    for xb in (1540.0, 1600.0, 1660.0):
        s = cradle_section(xb)
        hb = 20 + 150 * (s["h"] - float(cradle_h(760))) / (float(cradle_h(1660)) - float(cradle_h(760)))
        buttress(g, sx * xb, s, min(hb, s["h"] - 1.0), BUTTRESS_W(hb))

    # the bearing drum, its axis the axle, half under the sea, just outside where the rim crosses the axle
    Md = np.eye(4)
    Md[:3, 0], Md[:3, 1], Md[:3, 2] = (0, 1, 0), (0, 0, 1), (sx * -1.0, 0, 0)
    if np.linalg.det(Md[:3, :3]) < 0:
        Md[:3, 1] *= -1
    Md[:3, 3] = (sx * 1468.0, 0, 0)
    cyl(g, "metal", 90.0, 90.0, 16.0, 64, Md)
    cyl(g, "stone", 60.0, 60.0, 20.0, 48, Md)
    Ma = Md.copy()
    Ma[:3, 3] = (sx * 1452.0, 0, 0)
    cyl(g, "metal", 26.0, 26.0, 52.0, 32, Ma)  # the stub of the axle, out to the rim
    # bull gear in the slot under the horn's tip, and the pinion house that turns it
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
    box(g, "stone", xa, -20, 118, xb_, 20, 148)
    box(g, "metal", outer + sx * 30 - 0.2, -1, 132, outer + sx * 30 + 0.2, 1, 134)

    # what stands for the wall in the sea's shadow: a box per stretch, as high as the wall there
    casters = []
    bands = [x0] + [b for b in (1440, 1500, 1560, 1620, 1680, 1740, 1800) if b > x0 + 20] + [CRADLE_END]
    for a, b in zip(bands[:-1], bands[1:]):
        sel = [(row, tops) for x, (row, tops) in zip(xs, rows) if a <= x <= b] or [rows[-1]]
        ys = [y for row, _ in sel for y, _z in row]
        top = max(max(t) for _, t in sel)
        xa_, xb2 = sorted((sx * a, sx * b))
        casters.append([xa_, min(ys) * 0.8, -6.0, xb2, max(ys) * 0.8, top * 0.85])
    return casters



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


def tear_rows():
    """Each row of the lens (its centre up the ring) and where its whole glass ends going east, or None if whole."""
    import random
    jag = random.Random(11)
    out = []
    s = ROW0
    while s < CZ + R_IN - 17:
        j = jag.uniform(-1, 1)
        lo, hi = GASH
        end = None
        if lo < s < hi:
            q = (s - lo) / (hi - lo)
            w = min(q / 0.28, (1 - q) / 0.72)
            end = GASH_X - GASH_W * w ** 0.55 + GASH_JAG * j
        out.append((s, end))
        s += ROW
    return out


def lens_occluder():
    """The lens for the bake only (the engine draws its own): dark glass blades row by row, ending at the tear, and
    the mullions. Built standing, in the ring's frame. It shades what is under it and gives back a little of the sky."""
    g = "lens"
    clip = R_IN - 3
    mull = [-1200, -900, -600, -300, 0, 300, 600, 900, 1200]
    for s, end in tear_rows():
        w = math.sqrt(max(clip * clip - (s - CZ) ** 2, 0))
        a, b = -w, min(w, end) if end is not None else w
        if b - a > 20:
            box(g, "glass", a, -0.2, s - 14, b, 0.2, s + 14)
    for x in mull:
        h = math.sqrt(R_IN * R_IN - x * x)
        top = SNAP if x == 1200 else CZ + h
        hw = 7 if x == 0 else 3
        box(g, "metal", x - hw, -3, max(-60, CZ - h), x + hw, 3, top)


def crown():
    """The governor house straddling the crown, and its dark crown lamp on the south face. Built standing, in the
    ring's own frame: it rides the ring."""
    g = "crown"
    top = CZ + R_OUT
    box(g, "concrete", -45, -30, top - 4, 45, 30, top + 40)
    box(g, "metal", -47, -32, top + 40, 47, 32, top + 42)
    cyl(g, "metal", 6.0, 6.0, 0.6, 32, T(0, -30.2, top + 22, rx=math.pi / 2))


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
    casters = walls(1) + walls(-1)
    bay.build("feet", LEAN)
    crown()
    lens_occluder()
    objs = kit.build_objects()
    mod, feet, crown_ob, lens_ob = objs["module"], objs["feet"], objs["crown"], objs["lens"]
    for o in (mod, feet, crown_ob):
        o.data.attributes.remove(o.data.attributes["_tint"])
        o.data.attributes.remove(o.data.attributes["_anim"])
    lightmap_uvs(mod, margin=0.01)
    lightmap_uvs(feet, margin=0.002)
    lightmap_uvs(crown_ob, margin=0.01)
    present = present_modules()
    grid = math.ceil(math.sqrt(len(present)))
    instances = [(i, a, (n % grid, n // grid)) for n, (i, a) in enumerate(present)]
    ring = tiled_ring(mod, instances, grid, inset=0.004)
    export([mod], OUT / "module.glb")
    export([feet], OUT / "feet.glb")
    export([crown_ob], OUT / "crown.glb")
    # what rides the ring is exported standing; the bake sees it leaning
    for o in (ring, crown_ob, lens_ob):
        o.rotation_euler.x = TILT
    # the sea, for the bake only: pale shallows give a little light back to the north faces; the basin gives none
    me = bpy.data.meshes.new("sea")
    me.from_pydata([(-12000, -12000, 0), (12000, -12000, 0), (12000, 12000, 0), (-12000, 12000, 0)], [], [(0, 1, 2, 3)])
    me.materials.append(bpy.data.materials["shallows"])
    sea = bpy.data.objects.new("sea", me)
    bpy.context.scene.collection.objects.link(sea)
    X, Xs, N, Ns, S = DEEP["x"], DEEP["saddleX"], DEEP["north"], DEEP["saddleNorth"], DEEP["south"]
    pts = [(-X, -S, 0.05), (X, -S, 0.05), (X, Ns, 0.05), (Xs, Ns, 0.05), (Xs, N, 0.05), (-Xs, N, 0.05), (-Xs, Ns, 0.05), (-X, Ns, 0.05)]
    me = bpy.data.meshes.new("basin")
    me.from_pydata(pts, [], [tuple(range(len(pts)))])
    me.materials.append(bpy.data.materials["sea"])
    basin = bpy.data.objects.new("basin", me)
    bpy.context.scene.collection.objects.link(basin)
    mod.hide_render = True  # the module itself is the template; the bake sees the ring
    bpy.ops.wm.save_as_mainfile(filepath=str(WORK / "set.blend"))
    info = {
        "R": R_OUT, "rIn": R_IN, "half": HALF, "cz": CZ, "step": STEP, "lean": LEAN, "leanRestart": LEAN_RESTART,
        "grid": grid, "inset": 0.004,
        "instances": [{"i": i, "a": a, "tile": list(t)} for i, a, t in instances],
        "deep": DEEP,
        "lens": {"row0": ROW0, "row": ROW, "snap": SNAP,
                 "tear": [None if e is None else round(e, 2) for _s, e in tear_rows()]},
        "casters": [[round(c, 1) for c in b] for b in casters],
        "sun": list(light.SUN),
        "markers": kit.MARKERS,
    }
    (OUT / "ring.json").write_text(json.dumps(info))
    print("modules", len(present), "grid", grid, "module faces", len(mod.data.polygons), "feet faces", len(feet.data.polygons))


main()
