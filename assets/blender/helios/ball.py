"""The ball (two black halves and the last gap between them, belly still open) and the cage that holds it."""
import math

import numpy as np

from kit import REC, STATE, beams, boxes, lamps, place, polar, raw
from plan import BC, BR, GAP, JAW, rng


def onball(lat, lon, r):
    return np.stack([r * np.cos(lat) * np.sin(lon), r * np.cos(lat) * np.cos(lon), r * np.sin(lat)], -1)

def shift(P, side):
    return P + BC

def clip(P, side, r, g=GAP / 2):
    """push points inside the gap back to its lip, staying on the ball"""
    P = P.copy()
    x = P[..., 0] * side
    b = x < g
    yz = np.linalg.norm(P[..., 1:], axis=-1)
    k = math.sqrt(r * r - g * g) / np.maximum(yz, 1e-06)
    P[..., 1:] = np.where(b[..., None], P[..., 1:] * k[..., None], P[..., 1:])
    P[..., 0] = np.where(b, g * side, P[..., 0])
    return P

def ball():
    D2 = math.pi / 180
    BELLY = -34
    for side in (-1, 1):
        STATE.set = 'ballW' if side < 0 else 'ballE'
        for la in np.arange(-50, 90, 5.0):
            n = max(6, int(round(72 * math.cos((la + 2.5) * D2))))
            m = 4
            for j in range(n):
                if la < BELLY - 16 * rng.random() ** 2 * (1.6 if j % 7 < 3 else 0.4):
                    continue
                l0 = (j + (0.5 if int(la / 5) % 2 else 0)) / n * math.tau
                dl = math.tau / n
                mid = math.sin(l0 + dl / 2) * math.cos((la + 2.5) * D2) * BR * side
                if mid < GAP / 2 - 30:
                    continue
                r = BR + rng.normal(0, 0.7)
                e = 1.3 / BR
                u = np.linspace(0, 1, m + 1)
                (LA, LO) = np.meshgrid(la * D2 + e + u * (5 * D2 - 2 * e), l0 + e / math.cos(min(la + 2.5, 86) * D2) + u * (dl - 2 * e / math.cos(min(la + 2.5, 86) * D2)), indexing='ij')
                P = shift(clip(onball(LA, LO, r), side, r), side)
                idx = lambda a, b: a * (m + 1) + b
                f = [(idx(a, b), idx(a, b + 1), idx(a + 1, b + 1), idx(a + 1, b)) for a in range(m) for b in range(m)]
                o = rng.integers(0, 900)
                UV = [[(b_ * 13 + o, a_ * 13) for (a_, b_) in ((a, b), (a, b + 1), (a + 1, b + 1), (a + 1, b))] for a in range(m) for b in range(m)]
                raw('plate', P, f, UV, np.full(len(f), rng.random()))
        g = 24
        (LA, LO) = np.meshgrid(np.linspace(-33, 89.9, g + 1) * D2, np.linspace(0, math.pi, 41) * side, indexing='ij')
        P = shift(clip(onball(LA, LO, BR - 5), side, BR - 5), side)
        w = 41
        raw('under', P, [(a * w + b, a * w + b + 1, (a + 1) * w + b + 1, (a + 1) * w + b) for a in range(g) for b in range(40)], np.zeros((g * 40, 4, 2)), np.zeros(g * 40))
        for lo in np.arange(5, 180, 10.0):
            la = np.linspace(-89, -30, 16) * D2
            P = onball(la, np.full(16, lo * D2 * side), BR - 10)
            P = P[P[:, 0] * side > GAP / 2]
            if len(P) > 1:
                Q = shift(P, side)
                beams('rib', Q[:-1], Q[1:], 13, 22, up=tuple(np.mean(P, 0) / BR))
        for la in (-38, -45, -52, -59, -66, -73, -80):
            lo = np.linspace(0, 180, 50) * D2 * side
            P = onball(np.full(50, la * D2), lo, BR - 14)
            P = P[P[:, 0] * side > GAP / 2]
            if len(P) > 1:
                Q = shift(P, side)
                beams('rib', Q[:-1], Q[1:], 9, 9)
        for z in np.arange(-560, -250, 26.0):
            rr = math.sqrt(BR ** 2 - z * z) - 34
            if rr < 90:
                continue
            t = np.linspace(-1, 1, 25) * math.acos(min(1, 80 / rr))
            X = np.stack([np.cos(t) * rr * side, np.sin(t) * rr, t * 0 + z], -1)
            Y = X.copy()
            Y[:, :2] *= 0.72
            Y[:, 0] = side * np.maximum(np.abs(Y[:, 0]), 80)
            Q = shift(np.concatenate([X, Y]), side)
            raw('iron', Q, [(i, i + 1, i + 26, i + 25) for i in range(24)], np.zeros((24, 4, 2)), np.full(24, 0.5))
            n = int(rr / 9)
            t = rng.uniform(-1, 1, n) * math.acos(min(1, 92 / rr))
            q = rng.uniform(0.74, 0.97, n) * rr
            s = np.abs(np.cos(t) * q) > 84
            (t, q) = (t[s], q[s])
            hh = rng.uniform(8, 25, len(t))
            C = shift(np.stack([np.cos(t) * q * side, np.sin(t) * q, z + hh / 2], -1), side)
            boxes('slot', C, np.stack([rng.uniform(8, 30, len(t)), rng.uniform(8, 26, len(t)), hh], -1), t * side)
        core = BR - 210
        (LA, LO) = np.meshgrid(np.linspace(-90, -20, 13) * D2, np.linspace(0, math.pi, 25) * side, indexing='ij')
        P = shift(clip(onball(LA, LO, core), side, core), side)
        raw('under', P, [(a * 25 + b, a * 25 + b + 1, (a + 1) * 25 + b + 1, (a + 1) * 25 + b) for a in range(12) for b in range(24)], np.zeros((288, 4, 2)), np.zeros(288))
        (y, z) = (a.ravel() for a in np.meshgrid(np.arange(-588, 589, 21.0), np.arange(-588, 589, 13.0)))
        s = np.hypot(y, z) < BR - 22
        (y, z) = (y[s], z[s])
        n = len(y)
        rad = np.hypot(y, z)
        dep = rng.gamma(1.6, 8.0, n) * (1 + 0.6 * (rad > 480)) + 1
        dep = np.minimum(dep, 58)
        dep = np.where((y > 200) & (np.abs(z - 190) < 60), np.minimum(dep, 16), dep)
        C = shift(np.stack([side * (GAP / 2 + 20 - dep / 2), y + rng.normal(0, 4, n), z + rng.normal(0, 2, n)], -1), side)
        boxes('slot', C, np.stack([dep + 40, rng.uniform(10, 26, n), rng.uniform(6, 19, n)], -1))
        zf = np.arange(-560, 561, 28.0)
        yf = np.sqrt((BR - 10) ** 2 - zf ** 2)
        o = np.full(len(zf), side * (GAP / 2 - 9))
        beams('iron', shift(np.stack([o, -yf, zf], -1), side), shift(np.stack([o, yf, zf], -1), side), 14, 1.6)
        t = np.linspace(0, math.tau, 161)
        e = np.stack([np.full(161, side * (GAP / 2 + 5)), np.cos(t) * (BR + 1), np.sin(t) * (BR + 1)], -1)
        Q = shift(e, side)
        beams('rib', Q[:-1], Q[1:], 16, 14, up=(1, 0, 0))
        e2 = e.copy()
        e2[:, 1:] *= 0.965
        Q = shift(e2, side)
        beams('iron', Q[:-1], Q[1:], 26, 5, up=(1, 0, 0))
        nl = 420
        t = rng.random(nl) * math.tau
        e = np.stack([np.full(nl, side * (GAP / 2 - 5)), np.cos(t) * (BR + 6), np.sin(t) * (BR + 6)], -1)
        lamps('lamp', shift(e, side), 0.8, 0.0006)
        nl = 330
        la = np.round(rng.uniform(-34, 80, nl) / 5) * 5 * D2
        band = rng.random(nl) < 0.5
        la[band] = rng.choice([0, 25, -20, 50], band.sum()) * D2
        lo = (rng.random(nl) * 0.5 + rng.choice([0.2, 0.9, 1.7, 2.4], nl)) * side
        P = onball(la, lo, BR + 3)
        P = P[P[:, 0] * side > GAP / 2 + 6]
        lamps('lamp', shift(P, side), 0.8, 0.0005)
        P = onball(np.full(9, 0.0) + rng.normal(0, 0.4, 9), lo[:9], BR + 3)
        P = P[P[:, 0] * side > GAP / 2 + 6]
        lamps('arc', shift(P, side), 1.2, 0.0008)
    STATE.set = 'gap'
    for (y, z) in ((-560, 60), (-470, 215), (-505, -120), (-430, -300), (-330, 330), (-200, 120), (-120, -210), (60, 260), (150, -60), (330, 60), (-380, 420), (400, 260), (430, -190)):
        c = np.array([0, y, z]) + BC
        beams('iron', c - (GAP / 2, 0, 0), c + (GAP / 2, 0, 0), 9, 4)
        x = np.linspace(-GAP / 2, GAP / 2, 9)
        zz = -20 * (x / (GAP / 2)) ** 2 - 4
        P = np.stack([x, x * 0, zz], -1) + c
        beams('iron', P[:-1], P[1:], 7, 3)
        beams('iron', P, np.stack([x, x * 0, x * 0], -1) + c, 1.5, 1.5)
        X = np.arange(-52, 40, 13.0) + rng.uniform(-10, 20)
        boxes('city', np.stack([X, X * 0, X * 0 + 5.5], -1) + c, (11, 4.5, 6))
        lamps('lamp', np.stack([x, x * 0 - 5, x * 0 + 5], -1) + c, 0.8)
    boxes('pour', [(0, -18, (820 - 560 + 47) / 2)], (5.5, 5.5, 820 - 560 - 47))

def truss(p0, p1, w0, h0, w1, h1, n, t=7, mat='iron'):
    """four chords, posts and braces, tapering"""
    (p0, p1) = (np.array(p0, float), np.array(p1, float))
    d = p1 - p0
    d /= np.linalg.norm(d)
    s = np.cross(d, (0, 0, 1))
    s /= np.linalg.norm(s)
    u = np.cross(s, d)
    k = np.linspace(0, 1, n + 1)[:, None]
    c = p0 + (p1 - p0) * k
    (w, h) = (w0 + (w1 - w0) * k, h0 + (h1 - h0) * k)
    q = [c + s * w / 2 * a + u * h / 2 * b for (a, b) in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    for i in range(4):
        beams(mat, q[i][:-1], q[i][1:], t, t)
        beams(mat, q[i], q[(i + 1) % 4], t * 0.6, t * 0.6)
    for (i, j) in ((0, 3), (1, 2), (3, 2), (0, 1)):
        beams(mat, q[i][:-1:2], q[j][1::2], t * 0.6, t * 0.6)
        beams(mat, q[j][1:-1:2], q[i][2::2], t * 0.6, t * 0.6)
    return q

def cage():
    B = BC
    for s in (-1, 1):                                                       # the two jaws: they push the halves together
        side, yaw = ('W', math.pi) if s < 0 else ('E', 0.0)
        STATE.set = 'claw' + side
        place('jaw_claw', (s * BR, 0, B[2]), yaw)
        for (dy, dz, k) in ((-85, 0, 1), (85, 0, 1), (0, 105, 0.425), (0, -105, 0.425)):
            place('jaw_ram', (s * (BR + 192), s * dy, B[2] + dz), yaw, (1, k, k))      # each slides whole into the housing
        STATE.set = 'arm' + side
        place('jaw_house', (s * JAW, 0, B[2]), yaw)
        place('jaw_arm', (s * (JAW + 270), 0, B[2]), yaw)
        for e in (-1, 1):                                                   # hot loads wait at the mouths, cold ones go back
            for (i, v) in enumerate([154 + 19 * i for i in range(17)] + [760 + 19 * i for i in range(22)] + [1330 + 19 * i for i in range(20)]):
                place('wagon_hot' if i < 17 or i > 38 else 'wagon_cold', (s * (JAW + v), s * e * 214, B[2] - 85.6), yaw)
        for dy in (-150, 150):
            for (a, b, dz) in ((JAW + 122, 1720, -168), (JAW + 420, 2020, -120), (JAW + 760, 2330, -120)):
                REC.struts.append(((s * a, dy, float(B[2] + dz)), (s * b, dy * 1.5, 40 + (b - 1500) * 0.5)))
        lamps('lamp', [(s * (JAW + 280 + i * 45), -200, B[2] + 160) for i in range(int((2950 - JAW - 280) / 45))], 1.0)
        lamps('lamp', [(s * (JAW + 280 + i * 60), -200, B[2] - 115) for i in range(int((2950 - JAW - 280) / 60))], 1.0)
    STATE.set = 'arms'
    for (i, deg) in enumerate((28, 58, 122, 152, 208, 238, 302, 332)):
        a = math.radians(deg)
        up = 170 + 40 * (i % 3)
        (foot, tip) = (polar(3040, a, 900), polar(1700 + 90 * (i % 3), a, 900 + up + 210))
        back = polar(3420, a, 900 + up - 40)
        head = polar(2820, a, 900 + up + 60)
        q = truss(back, head, 70, 90, 70, 130, 6, 11)
        q = truss(head, tip, 70, 130, 34, 42, 12, 9)
        tan = polar(1, a + math.pi / 2, 0)
        for o in (-1, 1):
            beams('iron', polar(3010, a, 895) + tan * 75 * o, polar(2850, a, 900 + up) + tan * 26 * o, 26, 40)
            beams('iron', polar(3240, a, 895) + tan * 75 * o, polar(2990, a, 900 + up) + tan * 26 * o, 26, 40)
            beams('iron', polar(2960, a, 895) + tan * 40 * o, polar(2330, a, 900 + up + 80) + tan * 20 * o, 16, 24)
        boxes('city', [polar(2990, a, 930), polar(2900, a, 900 + up + 150)], [(120, 90, 70), (50, 50, 60)], -a)
        lamps('lamp', [polar(3400 - j * 60, a, 900 + up + 120 + j * 3) for j in range(28)], 1.0)
        for (lat, dl) in ((0.75, -0.1), (0.35, 0.12), (0.05, -0.05), (0.55, 0.05)):
            la = a + dl
            P = np.array([600 * math.cos(lat) * math.sin(la), 600 * math.cos(lat) * math.cos(la), 600 * math.sin(lat)])
            if abs(P[0]) < 90:
                P[0] = math.copysign(100, P[0])
            sd = math.copysign(1, P[0])
            REC.cables.append((tuple(map(float, tip)), tuple(map(float, P + B)), int(sd), 60 + 40 * abs(dl) * 5, 2.4))
