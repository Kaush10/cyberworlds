"""The mountain's own height over the cut, and the seven falls that come down it. Metres, x east, y north, as in rock.py."""
import math
import numpy as np
import rock as K

tau = math.tau
# Angle from the peak, half the angle it may wander, height it starts at, width at its top and at the lip.
FALLS = ((-1.60, .14, 1750, 40, 165), (-2.08, .12, 1300, 10, 44), (-1.20, .10, 1150, 9, 38), (2.06, .14, 900, 9, 44), (2.62, .12, 800, 6, 24), (.8, .14, 900, 7, 30), (3.05, .1, 700, 5, 20))


def blur(F, n):
    for ax in (0, 1):
        for _ in range(2):
            c = np.cumsum(np.pad(F, [(n + 1, n) if a == ax else (0, 0) for a in (0, 1)], mode="edge"), ax)
            F = (np.take(c, range(2 * n + 1, c.shape[ax]), ax) - np.take(c, range(0, c.shape[ax] - 2 * n - 1), ax)) / (2 * n + 1)
    return F


_form = None
def form():
    """The great form is drawn; the gullies are cut by the water that ran down it."""
    global _form
    if _form is None:
        Z, FL, x0, y0, dx = K.erode()
        X, Y = np.meshgrid(x0 + dx * np.arange(Z.shape[1]), y0 + dx * np.arange(Z.shape[0]))
        inn = np.maximum(K.inside(X, Y), 0)
        far = np.hypot(X - K.PEAK[0], Y - K.PEAK[1])
        q = inn / (inn + far + 1)
        big = 1900 * q ** 1.22 + 190 * K.smooth(0, 200, inn) - 215 * np.exp(-(far / 330) ** 2)
        shoulders = ((-960, -260, 400, 150), (700, -380, 330, 230), (-330, -1010, 240, 190), (-700, 640, 420, 200), (560, 620, 400, 200))
        big += .35 * sum(k * np.exp(-((X - a) ** 2 + (Y - b) ** 2) / s ** 2) for a, b, s, k in shoulders) * K.smooth(0, 300, inn)
        t, d = np.arctan2(Y - K.PEAK[1], X - K.PEAK[0]), far / 2400
        big += 700 * (K.fbm(np.cos(t) * 1.9 + d + 3, np.sin(t) * 1.9 + d, 1.0, 4, .5, 88, True) - .52) * (4 * q * (1 - q)) ** 1.3
        wide, some = blur(Z, 42), blur(Z, 6)
        Z = np.where(inn > 0, np.maximum(big + (.8 * (some - wide) + .9 * (Z - some)) * K.smooth(0, 420, inn), 0), 0)
        _form = Z, np.log10(np.maximum(FL, 100)), x0, y0, dx
    return _form


def peak_z(x, y):
    """Height above the cut. Erosion gives the gullies; lava beds in three sizes give the ledges; every bed breaks into its own upright ribs."""
    Z, _, x0, y0, dx = form()
    h = np.clip(K.sample(Z, x0, y0, dx, x, y), 0, None)
    e = np.clip(K.inside(x, y), 0, None)
    lo = K.smooth(0, 420, e)
    hard = .35 + .75 * K.smooth(-.35, .35, K.fbm(x, y, 620, 3, .5, 79))
    a, d = np.arctan2(y - K.PEAK[1], x - K.PEAK[0]), np.hypot(x - K.PEAK[0], y - K.PEAK[1])
    turn = lambda t: (a - t + math.pi) % tau - math.pi
    chute = np.max([np.exp(-(d * turn(f[0]) / ((115 if f[4] > 100 else 38) + .05 * d)) ** 2) for f in FALLS], 0) * K.smooth(150, 500, d)       # the water has worn its own way down: no ledge stands across a fall
    hard = hard * (1 - .8 * chute)
    h = h - 75 * chute * K.smooth(0, 300, h)
    q = h + .05 * x
    top = 1 - .5 * K.smooth(1500, 2300, h)
    h = h + ((K.terrace(q, x, y, 215, 77) - q) * 1.1 + (K.terrace(q, x, y, 74, 78) - q) + (K.terrace(q, x, y, 23, 80) - q) * .45) * hard * K.smooth(10, 160, h) * top
    w = q / 74 + .9 * K.fbm(x, y, 900, 3, .5, 78) + .16 * K.fbm(x, y, 110, 3, .5, 87)
    bed = np.floor(w)
    cut = K.smooth(0, .16, w - bed) * K.smooth(1, .72, w - bed)
    r = a + .02 * K.fbm(x, y, 240, 3, .5, 91) + .10 * K.h2(bed, bed * 0, 92)
    ribs = lambda n, s, o: K.fbm(np.cos(r) * n + bed * 3.1, np.sin(r) * n, 1.0, o, .55, s, True)
    h = h + (46 * ribs(17, 93, 2) + 34 * ribs(52, 94, 3)) * (.25 + .75 * cut) * (1 - .85 * chute) * K.smooth(30, 220, h) * (1 - .6 * K.smooth(1500, 2100, h))
    fine = K.fbm(x + .3 * h, y, 130, 6, .58, 63, True)
    return h + 13 * fine * K.smooth(0, 160, e) + 40 + 70 * K.smooth(-.2, .4, K.fbm(x, y, 700, 3, .5, 81))


def soft(a, n):
    return np.convolve(np.pad(a, n, "edge"), np.ones(2 * n + 1) / (2 * n + 1), "valid")


def rim_xy(t, r):
    return K.CX + r * np.cos(t), K.CY + r * np.sin(t)


def fall(th, win, top, W0, W1):
    """
    One water from its spring to the lake: points of x, y, h, q and its width. Its height over the lake's bed is
    STUMP + q * gap(x) + h, so what is on the mountain (q 1) comes down with it, and what is on the stump (q 0) stays.
    Also says how hard it lands at each point, 0 where it only runs.
    """
    c, s = math.cos(th), math.sin(th)
    far = 0.0
    while float(K.inside(np.array([K.PEAK[0] + c * far]), np.array([K.PEAK[1] + s * far]))[0]) > 46:
        far += 4
    r = np.arange(far * .12, far, 5.0)
    q = np.stack([K.PEAK[0] + c * r, K.PEAK[1] + s * r], 1) + np.array((-s, c)) * ((26 * K.fbm(r, r * 0 + th * 7, 420, 3, .5, 405))[:, None] * np.clip((far - r) / 300, 0, 1)[:, None])
    above = np.nonzero(peak_z(q[:, 0], q[:, 1]) > top)[0]
    q = q[(above[-1] if len(above) else 0):]
    f = np.linspace(0, 1, len(q))
    d = (q[-1] - q[0]) / np.linalg.norm(q[-1] - q[0])
    sd = np.array((-d[1], d[0]))
    w = (W0 + (W1 - W0) * f ** .8) * (1 + .22 * K.fbm(f * len(q) / 26, 0 * f + th, 1.0, 3, .5, 401))
    surf = np.max([peak_z(*(q + sd * (o * w)[:, None]).T) + K.G(q[:, 0]) for o in (-.4, -.2, 0, .2, .4)], 0)
    surf = np.maximum(surf, soft(surf, 7))
    surf = np.maximum.accumulate(surf[::-1])[::-1]                      # it never runs uphill: it fills the hollow and goes on
    z, v, step = surf.copy(), 0.0, 5.0
    hit = np.zeros(len(q))
    for i in range(1, len(q)):                                         # it leaves each ledge, drops clear of the rock and breaks where it lands
        v += .055 * step * step
        fly = z[i - 1] - v
        if fly > surf[i]:
            z[i] = fly
        else:
            hit[i] = min(v / step / 2, 1) if v / step > .8 else 0
            z[i] = min(surf[i], z[i - 1] - .2 * step)
            v = min(max(z[i - 1] - z[i], 0), 1.2 * step)
    z = np.maximum(.55 * z + .45 * soft(z, 10), surf - 2) + 3
    on = np.c_[q, z - K.G(q[:, 0]), np.ones(len(q)), w, hit]
    t = math.atan2(q[-1, 1] - K.CY, q[-1, 0] - K.CX)                     # over the torn edge, clear of the cut, then down the stump from ledge to ledge
    R = float(K.outline(np.array([t]))[0])
    out = lambda zr: float(np.max(K.face(np.linspace(t - W1 / 2 / R, t + W1 / 2 / R, 9), np.full((1, 9), zr))))
    lift, rows, r = float(K.G(K.CX + R * math.cos(t))), [], R - 46
    hs = on[-1, 2]
    for h in np.arange(hs - 4, 0, -4.0):
        r = min(max(r + 9, R + out(h) + 5), R + out(h) + 26) if r < R + out(h) + 5 else r + .35
        rows.append((r, h, 1.0, 0))
    for k in np.linspace(1, 0, 9):
        r = max(r + .35, R + out(0) + 6)
        rows.append((r, 0, k, 0))
    for h in np.arange(-4, K.LAKE - K.STUMP - 1, -4.0):
        want = R + out(h) + 5
        rows.append((max(r + .5, want) if want > r else r + .5, h, 0, min(max(want - r, 0) / 9, 1)))
        r = rows[-1][0]
    rows = np.array(rows)
    x, y = rim_xy(t, rows[:, 0])
    fall_ = rows[:, 1] + rows[:, 2] * lift
    wide = w[-1] * (1 + .5 * (fall_[0] - fall_) / (fall_[0] - fall_[-1]))
    under = np.c_[x, y, rows[:, 1], rows[:, 2], wide, rows[:, 3]]
    pts = np.r_[on, under]
    return pts, sd
