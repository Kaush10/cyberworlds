"""World I, the harbour on the north face of the east cradle, under the leaning ring: built at true size for the offline
still and for the bake. It replaces the ring's plain cradle north of the slot from x 1,000 to 1,560 (the arches stand
from 1,000 to 1,300; past them the wall runs plain into the saddle where the rim lies).

blender --background --factory-startup --python-exit-code 1 --python assets/blender/harbour/harbour.py

Reads tmp/traced/set.blend (made by assets/blender/traced/ring.py) and public/traced/ring.json (the cradle's height
and width), cuts the ring's cradle away where the harbour stands, adds the harbour, writes tmp/harbour/harbour.blend.
Blender axes: x east, y north, z up, sea level z = 0 (engine x, z, -y). The harbour is built straight in its own frame
(u metres along the quay edge from x 1,340 eastward, v metres out from the quay edge toward the sea, z up) and then
bent onto the cradle's real north edge. Every object carries one material name; look.py makes the materials.
Their makers lie down and have no hands: ramps instead of stairs, doors wider than tall, grips are round holes.
"""

import json
import math
import random
import sys
from pathlib import Path

import bpy
import numpy as np

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
WORK = ROOT / "tmp" / "harbour"
WORK.mkdir(parents=True, exist_ok=True)
TAU = math.tau

# ---------------------------------------------------------------- the cradle, from the ring's own numbers
RING = json.loads((ROOT / "public" / "traced" / "ring.json").read_text())
_cx = np.array(RING["cradle"]["x"])
_ch = np.array(RING["cradle"]["h"])
_cw = np.array(RING["cradle"]["w"])
SLOT, SLOT_LEAN = 85.0, math.tan(math.radians(24.0))
X0, X1 = 1000.0, 1560.0
LEAN = math.radians(50.0)  # the ring leans its crown 50 degrees north: the glass is at height = north / tan(LEAN)


def cradle_h(x):
    return float(np.interp(x, _cx, _ch))


def edge_y(x):
    return float(np.interp(x, _cx, _cw)) / 2


def wall_top(x):
    """(ytop, nt): the outer and inner edges of the north wall's top, as the ring's cradle_section has them."""
    h, w2 = cradle_h(x), edge_y(x)
    t = min(max((x - 1150) / 50, 0.0), 1.0)
    beta = t * t * (3 - 2 * t)
    th = 16 + 24 * min(max((x - 700) / 1000, 0.0), 1.0)
    top0 = 6 + (w2 - 6) * 0.3
    ytop = top0 + (SLOT + h * SLOT_LEAN + th - top0) * beta
    nt = 0.5 * top0 + (SLOT + h * SLOT_LEAN - 0.5 * top0) * beta
    return ytop, nt


# The quay edge as a polyline at 1 m, and arc length u along it.
_xs = np.arange(X0 - 20, X1 + 20.001, 1.0)
_ys = np.array([edge_y(x) for x in _xs])
_seg = np.hypot(np.diff(_xs), np.diff(_ys))
_us = np.concatenate([[0.0], np.cumsum(_seg)])
_us -= float(np.interp(X0, _xs, _us))
U_END = float(np.interp(X1, _xs, _us))


def bend(P):
    """Local (u, v, z) rows -> world (x, y, z): u along the quay edge, v out along its normal."""
    P = np.asarray(P, dtype=np.float64).reshape(-1, 3)
    u, v, z = P[:, 0], P[:, 1], P[:, 2]
    x = np.interp(u, _us, _xs)
    y = np.interp(u, _us, _ys)
    dx = np.interp(u, _us[1:], np.diff(_xs) / _seg)
    dy = np.interp(u, _us[1:], np.diff(_ys) / _seg)
    # the outward normal: the tangent turned to the left (north side of an eastward edge)
    nx, ny = -dy, dx
    return np.stack([x + nx * v, y + ny * v, z], axis=1)


def x_at(u):
    return float(np.interp(u, _us, _xs))


def u_at(x):
    return float(np.interp(x, _xs, _us))


# ---------------------------------------------------------------- the section
QUAY = 2.0
RISE = 4.5  # each ledge above the quay is 4.5 m higher than the last and 4.5 m deeper into the wall
LEDGES = 4
DEPTH_Q, DEPTH_L = 10.0, 4.5
V_BACK = -(DEPTH_Q + LEDGES * DEPTH_L)  # -28: the foot of the back wall
Z_BACK = QUAY + LEDGES * RISE  # 18


def riser_v(k):
    """The riser above ledge k (0 = the quay) stands at this v."""
    return -(DEPTH_Q + k * DEPTH_L)


def ledge_z(k):
    return QUAY + k * RISE


# The arches that prop the ring, one every 60 m from x 760 to 1,300; those over this stretch.
ARCH_X = [x for x in np.arange(760.0, 1300.1, 60.0) if x >= X0]


def arch_top(x):
    """Each arch is as tall as the glass where its bracket stands, 6 m clear of it: 40 m at x 760, 120 at 1,250."""
    return 40.0 + 80.0 * (x - 760.0) / 490.0


ARCH_U = [u_at(x) for x in ARCH_X]
BW = 9.0  # half width at the springing


def in_arch(u, margin=1.0):
    return any(abs(u - b) < BW + margin for b in ARCH_U)


def section(u):
    """The wall's section at u, from the sea bed up to the top of the north wall: (v, z) pairs."""
    x = x_at(u)
    h = cradle_h(x)
    w2 = edge_y(x)
    ytop, nt = wall_top(x)
    v_top = min(-(w2 - ytop), V_BACK - 2.0)
    v_nt = min(-(w2 - nt) + 1.0, v_top - 4.0)
    pts = [(0.4, -8.0), (0.0, -0.4), (0.0, 1.55), (0.12, 1.72), (0.08, 1.92), (-0.2, QUAY)]
    for k in range(LEDGES):
        rv, z1 = riser_v(k), ledge_z(k + 1)
        pts += [(rv, ledge_z(k)), (rv, z1 - 0.55), (rv + 0.45, z1 - 0.45), (rv + 0.5, z1 - 0.1), (rv + 0.4, z1)]
    # the face above the ledges, leaning back and up to the top of the wall, a heavy cornice at its head
    pts.append((V_BACK, Z_BACK))
    z0, z1 = Z_BACK, max(h - 2.5, Z_BACK + 1.0)
    for j in range(1, 9):
        s = j / 8
        pts.append((V_BACK + (v_top - V_BACK) * s ** 1.6, z0 + (z1 - z0) * s))
    pts += [(v_top + 1.6, z1 + 0.4), (v_top + 1.8, h - 0.4), (v_top + 1.2, h), (v_nt, h)]
    return pts


# ---------------------------------------------------------------- mesh accumulation
class Group:
    def __init__(self):
        self.v, self.f, self.n = [], [], 0


GROUPS: dict[str, Group] = {}


def emit(name, verts, faces, local=True):
    """Verts in the harbour frame (local=True) or world; faces as index tuples."""
    V = np.asarray(verts, dtype=np.float64).reshape(-1, 3)
    if local:
        V = bend(V)
    g = GROUPS.setdefault(name, Group())
    g.v.append(V)
    g.f.extend(tuple(int(i) + g.n for i in f) for f in faces)
    g.n += len(V)


def M4(x=0.0, y=0.0, z=0.0, rz=0.0, rx=0.0, ry=0.0, s=(1, 1, 1)):
    cz, sz, cx, sx, cy, sy = math.cos(rz), math.sin(rz), math.cos(rx), math.sin(rx), math.cos(ry), math.sin(ry)
    Rz = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    Rx = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
    Ry = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    M = np.eye(4)
    M[:3, :3] = Rz @ Ry @ Rx @ np.diag(s)
    M[:3, 3] = (x, y, z)
    return M


def xf(M, V):
    V = np.asarray(V, dtype=np.float64).reshape(-1, 3)
    return V @ M[:3, :3].T + M[:3, 3]


def box_vf(x0, y0, z0, x1, y1, z1):
    v = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]
    f = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    return v, f


def lathe_vf(profile, n, closed_top=True):
    """Profile of (r, z) swept about z."""
    v, f = [], []
    m = len(profile)
    for k in range(n):
        a = TAU * k / n
        v += [(r * math.cos(a), r * math.sin(a), z) for r, z in profile]
    for k in range(n):
        k1 = (k + 1) % n
        for j in range(m - 1):
            f.append((k * m + j, k1 * m + j, k1 * m + j + 1, k * m + j + 1))
    return v, f


def loft_vf(rings, close_ends=True):
    """Rings of equal length -> quads between them, ends capped."""
    v, f = [], []
    m = len(rings[0])
    for r in rings:
        v += list(r)
    for i in range(len(rings) - 1):
        for k in range(m):
            k1 = (k + 1) % m
            f.append((i * m + k, i * m + k1, (i + 1) * m + k1, (i + 1) * m + k))
    if close_ends:
        f.append(tuple(range(m - 1, -1, -1)))
        f.append(tuple((len(rings) - 1) * m + k for k in range(m)))
    return v, f


def superellipse(a, b, n, e=4.0):
    out = []
    for k in range(n):
        t = TAU * k / n
        c, s = math.cos(t), math.sin(t)
        out.append((a * math.copysign(abs(c) ** (2 / e), c), b * math.copysign(abs(s) ** (2 / e), s)))
    return out


# ---------------------------------------------------------------- the wall
def wall():
    us = list(np.arange(-12.0, U_END + 0.001, 2.0))
    rows = [section(u) for u in us]
    m = len(rows[0])
    v = [(u, p[0], p[1]) for u, row in zip(us, rows) for p in row]
    f = []
    for i in range(len(us) - 1):
        for k in range(m - 1):
            f.append((i * m + k, i * m + k + 1, (i + 1) * m + k + 1, (i + 1) * m + k))
    emit("wall", v, f)
    # the horn's sheer outer end, closing the section at the east
    last = len(us) - 1
    ring = [last * m + k for k in range(m)]
    V = bend([(us[-1], p[0], p[1]) for p in rows[-1]])
    emit("wall", np.vstack([V, [[V[-1][0], V[-1][1], -8.0]]]), [tuple(range(m + 1))], local=False)


def arch(ub, xa):
    """An arch that props the ring: it springs from the harbour wall above the ledges, goes up, and curves out to the
    north under the glass, to a heavy bracket that takes the lens frame. Thick at the springing, thinner at the head."""
    H = arch_top(xa)
    y_b = (H + 6.0) * math.tan(LEAN)
    v_b = (y_b - edge_y(xa)) / 0.92
    v_s, z_s = V_BACK - 0.5, Z_BACK + 1.5
    n = 28
    intr, extr = [], []
    for j in range(n + 1):
        th = math.pi / 2 * j / n
        t = j / n
        intr.append((v_b - (v_b - v_s) * math.cos(th), z_s + (H - z_s) * math.sin(th), t))
        thick = 11.0 - 5.0 * t
        extr.append((v_b - (v_b - v_s + thick) * math.cos(th), z_s + (H - z_s + thick * 0.8) * math.sin(th), t))
    loop = intr + [(v_b + 1.0, H + 0.5 * 4.0, 1.0)] + list(reversed(extr)) + [(v_s - 11.0, z_s - 8.0, 0.0), (v_s, z_s - 8.0, 0.0)]
    m = len(loop)
    v, f = [], []
    for side in (-1, 1):
        for vv, zz, t in loop:
            v.append((ub + side * (BW - 2.2 * t), vv, zz))
    for i in range(m):
        i1 = (i + 1) % m
        f.append((i, i1, m + i1, m + i))
    f.append(tuple(range(m - 1, -1, -1)))
    f.append(tuple(range(m, 2 * m)))
    emit("arch", v, f)
    # the bracket that takes the lens frame, up to the glass, and the frame beam it carries
    bv, bf = box_vf(ub - BW + 0.6, v_b - 7.0, H - 4.0, ub + BW - 0.6, v_b + 3.0, H + 6.5)
    emit("arch", bv, bf)
    for k in (-1, 1):
        lv, lf = lathe_vf([(0.0, 0.0), (1.0, 0.0), (1.0, 0.5), (0.7, 0.8), (0.0, 0.8)], 16)
        M = M4(ub + k * 2.8, v_b + 3.0, H + 1.5, rx=-math.pi / 2)
        emit("metal", xf(M, lv), lf)


def ledge_ramps():
    """Ramps instead of stairs: one long slope against a riser in every bay, from one ledge to the next."""
    for i, (ua, ub) in enumerate(zip(ARCH_U[:-1], ARCH_U[1:])):
        k = i % LEDGES
        lo = ua + BW + 3.0
        hi = lo + 17.0
        if hi > ub - BW - 2:
            continue
        rv = riser_v(k + 1) if k < LEDGES - 1 else V_BACK
        z0, z1 = ledge_z(k + 1), ledge_z(k + 2) if k < LEDGES - 1 else Z_BACK + 4.0
        w = 2.6
        v = [(lo, rv, z0), (hi, rv, z1), (hi, rv + w, z1), (lo, rv + w, z0),
             (lo, rv, z0 - 0.05), (hi, rv, z0 - 0.05), (hi, rv + w, z0 - 0.05), (lo, rv + w, z0 - 0.05)]
        f = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
        emit("solid", v, f)


# ---------------------------------------------------------------- the quay
def paving(rng):
    """The quay's slabs, 2.4 m and worn: each a little proud or sunk, a little tilted, gaps between."""
    s = 2.4
    gap = 0.035
    u = 0.0
    v_rows = np.arange(-DEPTH_Q, -0.35, s)
    while u < U_END:
        for vr in v_rows:
            v0, v1 = vr + gap, min(vr + s, -0.35) - gap
            if v1 - v0 < 0.4:
                continue
            uu0, uu1 = u + gap + (0.6 if int(vr / s) % 2 else 0), u + s - gap + (0.6 if int(vr / s) % 2 else 0)
            dz = rng.uniform(-0.012, 0.018)
            tu, tv = rng.uniform(-0.006, 0.006), rng.uniform(-0.006, 0.006)
            th = 0.06
            corners = [(uu0, v0), (uu1, v0), (uu1, v1), (uu0, v1)]
            top = [(a, b, QUAY + th + dz + (a - uu0) * tu + (b - v0) * tv) for a, b in corners]
            inset = 0.025
            ci = [(uu0 + inset, v0 + inset), (uu1 - inset, v0 + inset), (uu1 - inset, v1 - inset), (uu0 + inset, v1 - inset)]
            topi = [(a, b, QUAY + th + 0.012 + dz + (a - uu0) * tu + (b - v0) * tv) for a, b in ci]
            bot = [(a, b, QUAY - 0.02) for a, b in corners]
            vv = bot + top + topi
            ff = [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7),
                  (4, 5, 9, 8), (5, 6, 10, 9), (6, 7, 11, 10), (7, 4, 8, 11), (8, 9, 10, 11)]
            emit("paving", vv, ff)
        u += s


def landing():
    """Near the horn the quay steps down to the water in two broad angled landings, for craft, not for feet."""
    U0 = ARCH_U[-1]
    for (ua, ub, v0, v1, z, ch) in ((U0 + 4, U0 + 42, 0.0, 3.2, 1.2, 3.2), (U0 + 8, U0 + 36, 3.2, 5.6, 0.45, 2.4)):
        pts = [(ua + ch, v1), (ua, v0 - 0.01), (ub, v0 - 0.01), (ub - ch, v1)]
        top = [(a, b, z) for a, b in pts]
        bot = [(a, b, -3.0) for a, b in pts]
        rnd = [(a, b + (0.0 if i in (1, 2) else -0.12), z - 0.12) for i, (a, b) in enumerate(pts)]
        vv = bot + top
        ff = [(0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]
        emit("solid", vv, ff)


def post(u, v, rot):
    prof = [(0.0, QUAY), (0.46, QUAY), (0.48, QUAY + 0.06), (0.36, QUAY + 0.2), (0.32, QUAY + 0.75), (0.4, QUAY + 0.86),
            (0.5, QUAY + 0.95), (0.48, QUAY + 1.05), (0.0, QUAY + 1.08)]
    lv, lf = lathe_vf(prof, 20)
    emit("metal", xf(M4(u, v, 0, rz=rot), lv), lf)
    return (u, v, QUAY + 0.9)


def rope(name, a, b, sag, n=24, r=0.055):
    """A rope hung between two points, a catenary-like sag, as a tube in world space."""
    A, B = bend([a])[0], bend([b])[0]
    pts = []
    for i in range(n + 1):
        t = i / n
        p = A + (B - A) * t
        p[2] -= sag * 4 * t * (1 - t)
        pts.append(p)
    pts = np.array(pts)
    v, f = [], []
    m = 8
    for i, p in enumerate(pts):
        d = pts[min(i + 1, n)] - pts[max(i - 1, 0)]
        d /= np.linalg.norm(d)
        a1 = np.cross(d, [0, 0, 1.0])
        if np.linalg.norm(a1) < 1e-3:
            a1 = np.array([1.0, 0, 0])
        a1 /= np.linalg.norm(a1)
        a2 = np.cross(d, a1)
        for k in range(m):
            t = TAU * k / m
            v.append(p + r * (math.cos(t) * a1 + math.sin(t) * a2))
    for i in range(n):
        for k in range(m):
            k1 = (k + 1) % m
            f.append((i * m + k, i * m + k1, (i + 1) * m + k1, (i + 1) * m + k))
    emit(name, v, f, local=False)


def craft(u, v, length, yaw, z=0.0):
    """A long low craft for long low bodies: a shallow lens of a hull with a heavy rubbed rim, nothing standing on it."""
    n, m = 28, 12
    rings = []
    for i in range(n + 1):
        t = i / n
        x = -length / 2 + length * t
        w = 0.11 * length * math.sin(math.pi * t) ** 0.6
        d = 0.05 * length * math.sin(math.pi * t) ** 0.5
        ring = []
        for k in range(m + 1):
            a = math.pi * k / m
            ring.append((x, -math.cos(a) * w, z + 0.32 - d * math.sin(a) ** 0.8))
        rings.append(ring)
    v_, f_ = [], []
    mm = len(rings[0])
    for r in rings:
        v_ += r
    for i in range(len(rings) - 1):
        for k in range(mm - 1):
            f_.append((i * mm + k, i * mm + k + 1, (i + 1) * mm + k + 1, (i + 1) * mm + k))
    M = M4(u, v, 0, rz=yaw)
    emit("craft", xf(M, v_), f_)


def standin(u, v, yaw):
    """One plain stand-in for the makers' size: a lens body 4 m long, 1.5 m high, on six stiff legs."""
    rings = []
    for i in range(17):
        t = i / 16
        x = -2.0 + 4.0 * t
        r = math.sin(math.pi * t) ** 0.7
        rings.append([(x, 0.78 * r * math.cos(TAU * k / 16), 1.18 + 0.3 * r * math.sin(TAU * k / 16)) for k in range(16)])
    vv, ff = loft_vf(rings, close_ends=False)
    M = M4(u, v, QUAY, rz=yaw)
    emit("standin", xf(M, vv), ff)
    for sx in (-1.1, 0.0, 1.1):
        for sy in (-1, 1):
            lv, lf = lathe_vf([(0.0, 0.0), (0.05, 0.0), (0.04, 1.1), (0.0, 1.12)], 6)
            Ml = M @ M4(sx, sy * 0.5, 0.0, rx=sy * 0.18)
            emit("standin", xf(Ml, lv), lf)


# ---------------------------------------------------------------- the seats of the observing ledge
def seat(u, v, yaw, rng, shells):
    """A long worn stone trough with a thick rolled rim, a bowl for a lens-shaped body 4 m long; salt and small shells
    crusted round its foot."""
    L, W = 3.0, 1.15
    rings = []
    prof = [  # (scale of the plan outline, z): outer flank up, rolled rim over, down into the bowl
        (1.0, 0.0), (1.02, 0.35), (1.03, 0.7), (1.0, 0.86), (0.95, 0.94), (0.88, 0.96), (0.82, 0.92), (0.8, 0.82),
        (0.76, 0.6), (0.66, 0.44), (0.45, 0.36), (0.0, 0.34)]
    for s, z in prof:
        rings.append([(a * s if s > 0 else a * 0.01, b * s if s > 0 else b * 0.01, z) for a, b in superellipse(L, W, 40, 3.2)])
    # the head end rises: lift the rim and flank toward +x
    v_, f_ = [], []
    m = 40
    for r in rings:
        for (a, b, z) in r:
            lift = 0.35 * max(0.0, a / L) ** 2 * (1 if z > 0.3 else z / 0.3)
            v_.append((a, b, z + lift))
    for i in range(len(rings) - 1):
        for k in range(m):
            k1 = (k + 1) % m
            f_.append((i * m + k, i * m + k1, (i + 1) * m + k1, (i + 1) * m + k))
    M = M4(u, v, QUAY + 0.06, rz=yaw)
    emit("seat", xf(M, v_), f_)
    # salt and shells: a lumpy rind at the foot, thick on the sea side
    for k in range(int(70 * shells)):
        t = rng.uniform(0, TAU)
        c, s_ = math.cos(t), math.sin(t)
        a = L * 1.04 * math.copysign(abs(c) ** (2 / 3.2), c)
        b = W * 1.04 * math.copysign(abs(s_) ** (2 / 3.2), s_)
        r = rng.uniform(0.04, 0.11)
        lv, lf = lathe_vf([(0.0, 0.0), (r, 0.0), (r * 0.8, r * 0.7), (0.0, r * 0.9)], 7)
        p = (a + rng.uniform(-0.05, 0.12) * c, b + rng.uniform(-0.05, 0.12) * s_, rng.uniform(0.0, 0.08))
        emit("salt", xf(M @ M4(*p, rz=rng.uniform(0, TAU)), lv), lf)


# ---------------------------------------------------------------- doors, lamps, pipes, vents
LAMPS = []  # (world position, lit, normal)
GLOWS = []


def lamp(u, v, z, lit, out=1.0, r=0.28):
    """A small round lamp in a dark ring frame, set on a riser: the rim lamps' pattern at a fortieth of their size."""
    fr = [(0.0, 0.0), (r + 0.22, 0.0), (r + 0.24, 0.12), (r + 0.12, 0.2), (r + 0.02, 0.17), (0.0, 0.17)]
    lv, lf = lathe_vf(fr, 18)
    M = M4(u, v, z, rx=-math.pi / 2 * out)
    emit("metal", xf(M, lv), lf)
    gv, gf = lathe_vf([(0.0, 0.24), (r, 0.12), (r * 0.98, 0.16), (r * 0.7, 0.24), (0.0, 0.27)], 14)
    emit("glass_lit" if lit else "glass_dark", xf(M, gv), gf)
    p = bend([(u, v + 0.45 * out, z)])[0]
    LAMPS.append((p.tolist(), lit))


def door(u, v_face, z0, w, h, depth, ajar=False):
    """An oval door, wider than tall, deep in a thick rounded frame, its leaf a dark slab with three round grip holes."""
    n = 36
    ring = superellipse(w / 2, h / 2, n, 2.6)
    rim = 0.55 + 0.5 * depth
    outer = superellipse(w / 2 + rim, h / 2 + rim * 0.8, n, 2.6)
    zc = z0 + h / 2
    # frame: a loft from the outer edge on the wall, out and round, back into the opening
    layers = [(outer, 0.0), ([(a * 1.0, b * 1.0) for a, b in superellipse(w / 2 + rim * 0.85, h / 2 + rim * 0.7, n, 2.6)], depth * 0.6),
              ([(a, b) for a, b in superellipse(w / 2 + 0.3, h / 2 + 0.24, n, 2.6)], depth), (ring, depth * 0.9), (ring, 0.0)]
    rings = [[(u + a, v_face + d, zc + b) for a, b in L] for L, d in layers]
    vv, ff = loft_vf(rings, close_ends=False)
    emit("metal" if depth < 0.7 else "frame", vv, [tuple(reversed(x)) for x in ff])
    # leaf
    gap = 0.14 if ajar else 0.0
    leaf = superellipse(w / 2 - 0.04 - gap / 2, h / 2 - 0.04, n, 2.6)
    rings = [[(u - gap / 2 + a, v_face + d, zc + b) for a, b in leaf] for d in (0.02, 0.16)]
    vv, ff = loft_vf(rings)
    emit("leaf", vv, ff)
    # three round grip holes, as dark bosses
    for k, (gx, gz) in enumerate(((-0.42, 0.25), (0.42, 0.25), (0.0, -0.3))):
        gv, gf = lathe_vf([(0.0, 0.0), (0.2, 0.0), (0.2, 0.05), (0.14, 0.06), (0.14, 0.0)], 14)
        M = M4(u - gap / 2 + gx * w / 3.6, v_face + 0.16, zc + gz * h / 2.0, rx=-math.pi / 2)
        emit("metal", xf(M, gv), gf)
    if ajar:
        # light from inside down one side of the leaf
        x = u + w / 2 - gap - 0.02
        sv, sf = box_vf(x, v_face - 0.02, zc - h * 0.38, x + gap + 0.02, v_face + 0.0, zc + h * 0.38)
        emit("slit", sv, sf)
        GLOWS.append((bend([(x + gap / 2 + 0.25, v_face + 0.35, zc - h * 0.2)])[0].tolist(), h))


def pipes(u0, u1, v, z):
    for k, (dv, dz, r) in enumerate(((0.55, 0.0, 0.42), (0.5, 1.05, 0.32))):
        n = 16
        us = np.arange(u0, u1 + 0.01, 1.0)
        rings = [[(uu, v + dv + r * math.cos(TAU * j / n), z + dz + r * math.sin(TAU * j / n)) for j in range(n)] for uu in us]
        vv, ff = loft_vf(rings)
        emit("metal", vv, [tuple(reversed(x)) for x in ff])
        for uu in np.arange(u0 + 1.5, u1, 4.0):
            rings = [[(uu + du, v + dv + (r + 0.07) * math.cos(TAU * j / n), z + dz + (r + 0.07) * math.sin(TAU * j / n)) for j in range(n)] for du in (-0.2, 0.2)]
            vv, ff = loft_vf(rings)
            emit("metal", vv, [tuple(reversed(x)) for x in ff])
            bv, bf = box_vf(uu - 0.15, v, z + dz - 0.1, uu + 0.15, v + dv, z + dz + 0.1)
            emit("metal", bv, bf)


VENTS = []


def vent(u, k):
    v = riser_v(k + 1) + 1.6
    z = ledge_z(k + 1)
    lv, lf = lathe_vf([(0.0, z), (0.75, z), (0.7, z + 0.3), (0.55, z + 0.4), (0.55, z + 2.6), (0.68, z + 2.7), (0.68, z + 3.0), (0.4, z + 3.0), (0.4, z + 2.8), (0.0, z + 2.8)], 18)
    emit("metal", xf(M4(u, v, 0), lv), lf)
    VENTS.append(bend([(u, v, z + 3.0)])[0].tolist())


# ---------------------------------------------------------------- assembly
def build():
    rng = random.Random(7)
    wall()
    for ua, xa in zip(ARCH_U, ARCH_X):
        arch(ua, xa)
    ledge_ramps()
    paving(rng)
    landing()
    # along every riser: lamps every 7 m, a door every 21 m, none inside a buttress
    for k in range(LEDGES + 1):
        rv = riser_v(k) if k < LEDGES else V_BACK
        z = ledge_z(k)
        u = 3.0 + 2.3 * k
        i = 0
        while u < U_END - 3:
            # the quay's own riser runs in front of the buttresses; the ledges above stop at them
            blocked = k == 0 and abs(u - (ARCH_U[-1] + 13.0)) < 4.5
            if not blocked:
                if i % 4 == 1:
                    door(u, rv, z + 0.15, 3.6, 2.0, 0.55)
                else:
                    lamp(u, rv, z + 1.5, rng.random() > 0.18)
            u += 5.0
            i += 1
    # the great door at the foot of the near buttress, and the stand-in at its threshold
    ug = ARCH_U[-1] + 13.0
    door(ug, riser_v(0), QUAY + 0.05, 5.6, 3.4, 0.8, ajar=True)
    standin(ug - 4.5, riser_v(0) + 5.0, 0.3)
    pipes(ARCH_U[-1] + 6, ARCH_U[-1] + 46, riser_v(1), ledge_z(1) + 2.2)
    # mooring posts along the quay edge, a rope between two of them and out to a craft
    posts = []
    for j, u in enumerate(np.arange(8.0, U_END - 4, 13.0)):
        posts.append(post(u + rng.uniform(-1, 1), -1.0, rng.uniform(0, TAU)))
    near = sorted(sorted(posts, key=lambda p: abs(p[0] - (ARCH_U[-1] + 20)))[:4], key=lambda p: -p[0])
    rope("rope", near[1], near[2], 0.5)
    uc1, uc2 = ARCH_U[-1] + 24.0, ARCH_U[-1] - 8.0
    craft(uc1, 3.1, 8.6, 0.06)
    craft(uc2, 2.9, 7.0, -0.04)
    rope("rope", near[1], (uc1 - 3.6, 2.6, 0.45), 0.7)
    rope("rope", near[3], (uc2 + 3.0, 2.4, 0.45), 0.6)
    # the twelve seats of the observing ledge, angled to the sea, in a long row on the quay
    for j in range(12):
        u = 40.0 + j * 13.5
        if in_arch(u, -2.0):
            pass
        seat(u, -5.0 + 0.4 * math.sin(j * 1.7), math.radians(-42 + 4 * math.sin(j * 2.3)), rng, 1.0 + 0.5 * math.sin(j))
    # steam from two vents
    vent(ARCH_U[-2] + 18.0, 0)
    vent(ARCH_U[-3] + 30.0, 2)


def cut_ring_cradle():
    """Remove the ring's cradle north of the slot where the harbour stands."""
    ob = bpy.data.objects["feet"]
    me = ob.data
    n = len(me.polygons)
    cen = np.empty(n * 3)
    me.polygons.foreach_get("center", cen)
    cen = cen.reshape(-1, 3)
    kill = (cen[:, 0] > X0 + 2) & (cen[:, 0] < 1705.0) & (cen[:, 1] > np.array([wall_top(x)[1] for x in cen[:, 0]]) + 1.0)
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.faces.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[bm.faces[i] for i in np.nonzero(kill)[0]], context="FACES")
    bm.to_mesh(me)
    bm.free()
    print("cut", int(kill.sum()), "of", n, "cradle faces")


MATERIAL = {"arch": "wall", "solid": "wall", "frame": "wall"}


def objects():
    coll = bpy.data.collections.new("harbour")
    bpy.context.scene.collection.children.link(coll)
    for name, g in GROUPS.items():
        V = np.concatenate(g.v).astype(np.float32)
        me = bpy.data.meshes.new(name)
        me.from_pydata(V.tolist(), [], g.f)
        me.validate()
        mname = MATERIAL.get(name, name)
        mat = bpy.data.materials.get(mname) or bpy.data.materials.new(mname)
        me.materials.append(mat)
        ob = bpy.data.objects.new(name, me)
        coll.objects.link(ob)
        if name != "wall":
            import bmesh
            bm = bmesh.new()
            bm.from_mesh(me)
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
            bm.to_mesh(me)
            bm.free()
        if name in ("seat", "craft", "standin", "rope", "metal", "salt", "glass_lit", "glass_dark"):
            me.shade_smooth()
            me.set_sharp_from_angle(angle=math.radians(50))
        else:
            me.shade_flat()
        print(f"{name}: {len(V)} verts, {len(g.f)} faces")
    # one point light per lit lamp, and the light behind the great door
    for i, (p, lit) in enumerate(LAMPS):
        if not lit:
            continue
        L = bpy.data.lights.new(f"lamp{i}", "POINT")
        L.energy = 38.0
        L.color = (1.0, 0.56, 0.24)
        L.shadow_soft_size = 0.22
        o = bpy.data.objects.new(f"lamp{i}", L)
        o.location = p
        coll.objects.link(o)
    for i, (p, h) in enumerate(GLOWS):
        L = bpy.data.lights.new(f"doorlight{i}", "POINT")
        L.energy = 45.0
        L.color = (1.0, 0.6, 0.3)
        L.shadow_soft_size = 0.4
        o = bpy.data.objects.new(f"doorlight{i}", L)
        o.location = p
        coll.objects.link(o)
    bpy.context.scene["harbour"] = json.dumps({"lamps": LAMPS, "glows": GLOWS, "vents": VENTS})


def main():
    bpy.ops.wm.open_mainfile(filepath=str(ROOT / "tmp" / "traced" / "set.blend"))
    cut_ring_cradle()
    build()
    objects()
    bpy.ops.wm.save_as_mainfile(filepath=str(WORK / "harbour.blend"))
    print("lamps", len(LAMPS), "lit", sum(1 for _, l in LAMPS if l), "u_end", round(U_END, 1))


if __name__ == "__main__":
    main()
