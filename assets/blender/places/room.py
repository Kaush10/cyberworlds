"""The governor's house, as shapes: one tall shell of cast stone, cut by the slit the sky was read through; one standing
stone with a body's print worn into it, its back to the slit; and what that body looked at instead.

Read by crown.py (the traced room) and by the still it was chosen from. house.ts holds the same numbers. The room is modelled upright: x along the rim, n the way the lens
looks, h out from the ring's middle; a point of it is (x, -n, h) in Blender.
"""

import math

import numpy as np
from mathutils import Vector

X, N, H = 24.0, 30.0, 40.0                      # half its length, half its breadth at the floor, its height at the ridge
_C = (H * H - N * N) / (2 * N)                  # each side is an arc about a point past the middle: C past it, of radius N + C
SEAT_X = -6.0                                   # the seat and the slit stand on one line, a little west of the middle
SLIT, SLIT_LOW = 2.0, 3.6                       # half its width, and how high over the floor it begins; it runs to the ridge
RIBS = (-18.0, 6.0, 18.0)
# The standing stone: its foot, how far it leans back toward the slit, how tall it is along its face.
SEAT_N, SEAT_LEAN, SEAT_L = 0.0, math.radians(24), 7.8
# The print: how far up the face its middle is, half its length and breadth, and how deep.
PRINT_AT, PRINT_HALF, PRINT_WIDE, PRINT_DEEP = 4.75, 2.5, 1.3, 0.62
# The way in, through the west end: the outline of one of their bodies, six times over. The evening comes in by it.
DOOR_N, DOOR_H, DOOR_HALF, DOOR_WIDE = -7.7, 12.9, 13.5, 3.7
THICK = 3.0
GLASS_N, GLASS_R = -10.1, 4.4                   # the eyeglass in the floor, before the seat's foot


def p(x, n, h):
    return Vector((x, -n, h))


def wall(h):
    """How far out a side of the shell stands at a height."""
    return math.sqrt(max((N + _C) ** 2 - h * h, 0)) - _C


def full(u):
    """The people's own shell: how full it is at u, -1 to 1 along it."""
    return max(1 - abs(u) ** 2.3, 0) ** 0.62 * (1 - 0.12 * u)


def seat_axes():
    s, c = math.sin(SEAT_LEAN), math.cos(SEAT_LEAN)
    return p(SEAT_X, SEAT_N, 0), Vector((1, 0, 0)), p(0, s, c), p(0, -c, s)     # its foot, across, up its face, out of its face


def print_point(u, off=0.0):
    foot, _, up, out = seat_axes()
    return foot + up * (PRINT_AT + u * PRINT_HALF) + out * (0.95 + off)


class Shapes:
    """Named heaps of faces."""

    def __init__(self):
        self.groups = {}

    def emit(self, name, verts, faces):
        V, F = self.groups.setdefault(name, ([], []))
        k = len(V)
        V += [tuple(v) for v in verts]
        F += [tuple(k + i for i in f) for f in faces]

    def grid(self, name, rows, flip=False, closed=False):
        n = len(rows[0])
        f = []
        for i in range(len(rows) - 1):
            for j in range(n if closed else n - 1):
                q = (i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j)
                f.append(q[::-1] if flip else q)
        self.emit(name, [v for r in rows for v in r], f)


def shell(s):
    """The two long sides, floor to ridge; the south one leaves the slit."""
    hs = [H * math.sin(math.pi / 2 * i / 40) for i in range(41)]
    cuts = [-X + 2 * X * i / 32 for i in range(33)]
    for side in (-1, 1):
        for h0, h1 in zip(hs, hs[1:]):
            for x0, x1 in zip(cuts, cuts[1:]):
                a, b = SEAT_X - SLIT, SEAT_X + SLIT
                cells = [(x0, x1, h0, h1)]
                if side > 0 and x1 > a and x0 < b:
                    cells = [(x0, min(x1, a), h0, h1), (max(x0, b), x1, h0, h1), (max(x0, a), min(x1, b), h0, min(h1, SLIT_LOW))]
                for u, v, c, d in cells:
                    if v - u > 1e-4 and d - c > 1e-4:
                        q = [p(u, side * wall(c), c), p(v, side * wall(c), c), p(v, side * wall(d), d), p(u, side * wall(d), d)]
                        s.emit("room", q if side < 0 else q[::-1], [(0, 1, 2, 3)])


def door_edge(k, m, grow=1.0):
    """The outline of the way in, as (n, h); its foot is cut off by the floor."""
    w = math.tau * k / m
    u = -math.cos(w)
    b = DOOR_WIDE * full(u) * (1 if math.sin(w) >= 0 else -1)
    return DOOR_N + b * grow, max(DOOR_H + u * DOOR_HALF * (1 + (grow - 1) * 0.3), 0.0)


def ends(s, m=144):
    """The two flat ends: the east one whole, the west one with the way in."""
    def rim(n, h):
        a, d, t = math.atan2(h - DOOR_H, n - DOOR_N), None, 0.0
        d = (math.cos(a), math.sin(a))
        while True:
            q = (DOOR_N + d[0] * t, DOOR_H + d[1] * t)
            if q[1] < 0 or q[1] > H or abs(q[0]) > wall(max(q[1], 0)):
                return q[0], min(max(q[1], 0.0), H)
            t += 0.03
    hole = [door_edge(k, m) for k in range(m)]
    outer = [rim(n, h) for n, h in hole]
    for c in ((-N, 0.0), (N, 0.0), (0.0, H)):       # the corners themselves
        a = math.atan2(c[1] - DOOR_H, c[0] - DOOR_N)
        k = min(range(m), key=lambda k: abs(math.remainder(math.atan2(outer[k][1] - DOOR_H, outer[k][0] - DOOR_N) - a, math.tau)))
        outer[k] = c
    for x, inner in ((-X, hole), (X, [(DOOR_N + (n - DOOR_N) * 0.01, DOOR_H + (h - DOOR_H) * 0.01) for n, h in hole])):
        rows = [[p(x, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) for a, b in zip(inner, outer)] for t in (0, 0.02, 0.1, 0.3, 0.6, 1)] + [[p(x, b[0] * 1.02, b[1] + 0.4 if b[1] > 0.05 else -0.6) for b in outer]]
        s.grid("room", rows, x > 0, True)
    # the thickness of the wall, opening outward
    rows = [[p(-X - d, *door_edge(k, m, g)) for k in range(m)] for d, g in ((0, 1), (0.12, 0.985), (0.5, 0.985), (THICK, 1.45))]
    s.grid("room", rows, True, True)


def ribs(s, deep=1.5, wide=1.5):
    """Six thin arches cast with the shell; the slit goes through none of them."""
    hs = [H * i / 28 for i in range(29)]
    prof = [(wall(h), h) for h in hs]
    line = [(-n, h) for n, h in prof] + [(n, h) for n, h in reversed(prof)][1:]
    for x in RIBS:
        rows = []
        for i, (n, h) in enumerate(line):
            a, b = line[max(i - 1, 0)], line[min(i + 1, len(line) - 1)]
            t = Vector((b[0] - a[0], b[1] - a[1])).normalized()
            inn = (n + t[1] * deep, h - t[0] * deep)
            c = 0.18
            mid = (n + t[1] * (deep - c), h - t[0] * (deep - c))
            rows.append([p(x - wide / 2, n, h), p(x - wide / 2, *mid), p(x - wide / 2 + c, *inn), p(x + wide / 2 - c, *inn), p(x + wide / 2, *mid), p(x + wide / 2, n, h)])
        s.grid("room", rows)


def slit(s, deep=3.0):
    """The slit's own cheeks, up the south side and over the ridge."""
    hs = [SLIT_LOW + (H - SLIT_LOW) * i / 30 for i in range(31)]
    out = lambda h: ((wall(h) + _C) / (N + _C), h / (N + _C))
    for side in (-1, 1):
        rows = []
        for h in hs:
            o = out(h)
            rows.append([p(SEAT_X + side * SLIT, wall(h), h), p(SEAT_X + side * SLIT, wall(h) + o[0] * deep, h + o[1] * deep)])
        s.grid("room", rows, side < 0)
    o = out(SLIT_LOW)
    a, b = p(SEAT_X, wall(SLIT_LOW), SLIT_LOW), p(SEAT_X, wall(SLIT_LOW) + o[0] * deep, SLIT_LOW + o[1] * deep)
    e = Vector((SLIT, 0, 0))
    s.emit("room", [a - e, a + e, b + e, b - e], [(0, 1, 2, 3)])
    pane = [[p(x, wall(h) + out(h)[0] * deep, h + out(h)[1] * deep) for x in (SEAT_X - SLIT, SEAT_X + SLIT)] for h in hs]
    s.grid("sky", pane, True)
    # past the ridge nothing: the last of it closes the top
    r = p(SEAT_X, 0, H)
    s.emit("room", [r - e, r + e, r + e + Vector((0, 0, deep)), r - e + Vector((0, 0, deep))], [(0, 1, 2, 3)])


FEET = ((-1.25, -2.0), (1.25, -2.0), (0.0, -2.9))      # where its three legs stood, from the seat's foot


def worn(x, n):
    """How far down the floor is worn: three feet that always stood in the same places, and the way they came."""
    x = x - SEAT_X
    d = 0.0
    for fx, fn in FEET:
        r = math.hypot(x - fx, (n - SEAT_N - fn) * 0.82) / 0.62
        d = max(d, 0.42 * math.exp(-r ** 3.0))
    r = math.hypot(x / 3.2, (n - SEAT_N + 3.4) / 3.4)
    d += 0.16 * math.exp(-r * r * 1.4)
    if x < 0:                                    # from the way in
        k = min(-x / (X + SEAT_X), 1)
        way = SEAT_N - 3.6 + (DOOR_N - SEAT_N + 3.6) * k ** 1.5
        for lane in (-0.95, 0.0, 0.95):
            d += 0.12 * math.exp(-((n - way - lane) / 0.3) ** 2) * min(-x / 3, 1)
        d += 0.08 * math.exp(-((n - way) / 1.7) ** 2)
    return d


def floor(s, glass=True):
    def cut(x, n):
        return glass and math.hypot(x - SEAT_X, n - GLASS_N) < GLASS_R + 0.9
    fine = lambda a, b, st: list(np.arange(a, b - 1e-6, st))
    xs = fine(-X, 0, 0.24) + fine(0, X, 1.5) + [X]
    ns = fine(-N, -27, 1.0) + fine(-27, -18, 1.0) + fine(-18, SEAT_N + 1, 0.2) + fine(SEAT_N + 1, N, 1.9) + [N]
    n = len(ns)
    V = [p(x, k, -worn(x, k)) for x in xs for k in ns]
    F = [(i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j) for i in range(len(xs) - 1) for j in range(n - 1) if not cut((xs[i] + xs[i + 1]) / 2, (ns[j] + ns[j + 1]) / 2)]
    s.emit("floor", V, F)
    if glass:
        m, up = p(SEAT_X, GLASS_N, 0), Vector((0, 0, 1))
        ring = lambda r, h: [m + Vector((math.cos(a) * r, math.sin(a) * r, h)) for a in (math.tau * k / 96 for k in range(96))]
        s.grid("floor", [ring(GLASS_R + 1.25, -0.02), ring(GLASS_R + 1.1, 0.34), ring(GLASS_R + 0.3, 0.42), ring(GLASS_R, 0.3), ring(GLASS_R, -0.9)], False, True)
        s.emit("pane", ring(GLASS_R, -0.35), [tuple(range(96))])


def pressed(v, u, l):
    """How deep the stone is worn at a place on its face: the bed of the body, soft at its edges, and under it the three
    grooves its legs lay in, down to the floor."""
    bed = 0.0
    if abs(u) < 1.12:
        w = PRINT_WIDE * max(1 - abs(u / 1.12) ** 2.3, 0) ** 0.62 * (1 - 0.12 * u)
        q = min(abs(v) / max(w, 1e-3), 1)
        t = min((1 - q * q) * 1.35, 1)
        bed = PRINT_DEEP * t * t * (3 - 2 * t) * max(1 - abs(u / 1.12) ** 4, 0)
    legs = 0.0
    if u < -0.35:
        down = min((-0.35 - u) / 1.5, 1)
        for side in (-1, 0, 1):
            off = (v - side * (0.42 + 0.62 * down)) / 0.27
            legs = max(legs, 0.24 * math.exp(-off * off) * min(down * 4, 1))
    return max(bed, legs) + 0.35 * min(bed, legs)


def seat(s, across=0.0, name="seat", depth=1.0, broad=2.15, tall=SEAT_L, turned=1):
    """A stone that stands up out of the floor and leans back, with the print worn into its face."""
    foot, side, up, out = seat_axes()
    if turned < 0:
        foot, up, out = p(SEAT_X, SEAT_N, 0), Vector((0, -up.y, up.z)), Vector((0, -out.y, out.z))
    foot = foot + Vector((across, 0, 0))
    # round it once: evenly across the front, where the print is cut, then the corners, sides and back
    turn = 0.24
    front = [math.acos(math.copysign(abs(q) ** (1 / turn), q)) for q in np.linspace(0.965, -0.965, 60)]
    around = front + list(np.linspace(front[-1], front[0] + math.tau, 40)[1:-1])
    m, rows = len(around), []
    ls = [-1.2 + (tall + 1.2) * i / 84 for i in range(85)]
    for l in ls:
        k = max(l, 0) / tall
        top = max(1 - k ** 9, 0) ** 0.4
        foot_ = math.exp(-max(l + 0.2, 0) / 0.3)
        w = broad * (1 - 0.10 * k) * (0.55 + 0.45 * top) + 0.45 * foot_
        fr = 0.95 * (0.35 + 0.65 * top) + 0.4 * foot_
        bk = (1.25 - 0.6 * k) * (0.3 + 0.7 * top) + 0.4 * foot_
        row = []
        for j in range(m):
            c, sn = math.cos(around[j]), math.sin(around[j])
            v = w * math.copysign(abs(c) ** turn, c)
            d = (fr if sn > 0 else bk) * math.copysign(abs(sn) ** turn, sn)
            row.append((v, d))
        for j in range(m):
            v, d = row[j]
            if d > 0:
                d -= pressed(v, (l - PRINT_AT) / PRINT_HALF, l) * depth
            row[j] = foot + up * l + side * v + out * d
        rows.append(row)
    s.grid(name, rows, False, True)
    s.emit(name, rows[-1], [tuple(range(m))])
    return foot
