"""World V, the rock: one outline, one dead-straight cut, one eroded mountain. Metres, x east, y north, z up.
The stump's top is a plane at STUMP. The mountain's sole is a plane G(x) higher, tilted 2 degrees: it is coming down on its east side first."""
import math, sys
from pathlib import Path
import numpy as np
HERE = Path(__file__).resolve().parent; CACHE = HERE.parents[2] / "tmp/mountain"
CX, CY = -50.0, 0.0
STUMP = 12.0; LAKE = -190.0                # the stump stands two hundred metres out of the lake
DROP = 0.0                                 # how far the mountain has come down, while it is closing
PEAK = (-60.0, 60.0); TOP = 2050.0; BORE_R = 34.0
def h2(ix, iy, s=0):
    n = (ix.astype(np.int64) * 374761393 + iy.astype(np.int64) * 668265263 + s * 982451653) & 0xffffffff
    n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff; return ((n ^ (n >> 16)) & 0xffffff) / 0xffffff
def perlin(x, y, s=0):
    xi, yi = np.floor(x), np.floor(y); fx, fy = x - xi, y - yi
    u, v = fx * fx * fx * (fx * (fx * 6 - 15) + 10), fy * fy * fy * (fy * (fy * 6 - 15) + 10)
    def g(dx, dy):
        a = h2(xi + dx, yi + dy, s) * math.tau; return np.cos(a) * (fx - dx) + np.sin(a) * (fy - dy)
    a, b, c, d = g(0, 0), g(1, 0), g(0, 1), g(1, 1); return ((a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v) * 1.5
def fbm(x, y, scale, octaves=5, gain=.5, s=0, ridged=False):
    t, amp, f, tot = 0, 1.0, 1 / scale, 0
    for o in range(octaves):
        n = perlin(x * f + 17.3 * o, y * f - 9.1 * o, s + o); t = t + amp * ((1 - 2 * abs(n)) if ridged else n); tot += amp; amp *= gain; f *= 2.03
    return t / tot
def outline(th):
    """Radius of the lip from the centre. A smooth line: this was cut."""
    c, s = np.cos(th), np.sin(th); r = (np.abs(c / 2120) ** 2.3 + np.abs(s / 1720) ** 2.3) ** (-1 / 2.3)
    return r * (1 + .05 * np.cos(3 * th + .6))
def inside(x, y):
    """Metres inside the lip, along the ray from the centre."""
    dx, dy = x - CX, y - CY; return outline(np.arctan2(dy, dx)) - np.hypot(dx, dy)
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def S0(x, y): return np.zeros(np.shape(x)) + STUMP
def G(x, after=0.0):
    """Clearance: 120 m at the west lip, nothing past x 1,420. Straight, as a rigid mountain must be."""
    return np.maximum(0, (1420 - np.asarray(x, float)) * .0345 - DROP) * (1 - after)
def bands(x, y):
    """Dykes: the pale and rusty stripes of stone that run down the mountain, through the cut and on down the stump. They depend on the place only, so both faces agree."""
    th = np.arctan2(y - PEAK[1], x - PEAK[0]); d = np.hypot(x - PEAK[0], y - PEAK[1]); a = th + .05 * fbm(x, y, 1100, 3, .5, 301) + .010 * fbm(x, y, 160, 3, .5, 302); f = lambda n, s, o=2: fbm(np.cos(a) * n + 5, np.sin(a) * n + 5, 1.0, o, .5, s)
    wide = smooth(.20, .27, f(9, 303)) ; thin = smooth(.30, .36, f(34, 304, 1)); rust = smooth(.16, .22, f(13, 305))
    return np.clip(wide * .8 + thin * .9, 0, 1), rust * (1 - wide)
def terrace(h, x, y, L, s, sharp=.72, amt=1.0):
    """Lava beds: a cliff, then a ledge, over and over. Thickness L; the beds dip and wander."""
    w = h / L + .9 * fbm(x, y, 900, 3, .5, s) + .16 * fbm(x, y, 110, 3, .5, s + 9); i = np.floor(w); f = w - i; k = sharp * (.7 + .6 * h2(i, i * 0, s)); k = np.clip(k, .3, .9)
    g = np.where(f < k, f / k * .22, .22 + (f - k) / (1 - k) * .78); return h + (g - f) * L * amt
def face(t, zr):
    """The torn rock face, above and below the cut, as metres beyond the lip. zr is height above the cut in the stone's own frame: the same function on both sides, so the halves match."""
    arc = np.broadcast_to(t * 1950.0, zr.shape); bend = arc + 14 * fbm(arc, zr, 240, 3, .5, 201); c = np.floor(bend / 13.0 + .3 * fbm(arc * 0 + 1, zr, 90, 2, .5, 7)); lev = np.floor((zr + h2(c, c * 0, 202) * 60) / 44); blk = h2(c, lev, 203); u = np.abs(bend / 13.0 - np.floor(bend / 13.0) - .5) * 2
    c3 = np.floor(bend / 62); l3 = np.floor((zr + h2(c3, c3 * 0, 204) * 90) / 105); but = fbm(arc, zr * .25, 420, 4, .55, 205, True)
    return 26 + 42 * but + 14 * (h2(c3, l3, 206) - .5) + 7 * (blk - .5) - 2.2 * u ** 4 + 8 * fbm(arc, zr, 45, 3, .5, 207) - .46 * zr + 7 * (np.abs((zr / 37 + .5 * fbm(arc, zr, 500, 2, .5, 210)) % 1 - .5) - .25)
CELL = 8.6
def columns(x, y):
    """Basalt columns seen on end. Height offset, groove depth and an id per cell; the same for floor and ceiling."""
    gx, gy = x / CELL, y / CELL; ix, iy = np.floor(gx), np.floor(gy)
    d1 = np.full(x.shape, 9e9); d2 = d1.copy(); cx = np.zeros(x.shape); cy = cx.copy()
    for ox in (-1, 0, 1):
        for oy in (-1, 0, 1):
            jx, jy = ix + ox, iy + oy
            px = jx + .5 + (jy % 2) * .5 - .25 + (h2(jx, jy, 1) - .5) * .42; py = jy + .5 + (h2(jx, jy, 2) - .5) * .42
            d = np.hypot(gx - px, gy - py); n = d < d1; d2 = np.where(n, d1, np.minimum(d2, d)); d1 = np.where(n, d, d1); cx = np.where(n, px, cx); cy = np.where(n, py, cy)
    e = (d2 - d1) * CELL; cid = h2(np.round(cx * 997), np.round(cy * 991), 3)
    return cx * CELL, cy * CELL, e, d1 * CELL, cid
def S(x, y, side=0):
    """side 0: the floor, great slabs, sunk and lifted a hand's breadth by eight thousand years. side 1: the sole, basalt columns seen on end, sawn and left raw."""
    if not side:
        a, b = 14.0, 9.0; j = np.floor(y / b); i = np.floor(x / a + .5 * (j % 2)); u = np.abs(((x / a + .5 * (j % 2)) % 1) - .5) * a; v = np.abs((y / b) % 1 - .5) * b; e = np.minimum(a / 2 - u, b / 2 - v)
        t = (x / a + .5 * (j % 2) - i - .5) * (h2(i, j, 4) - .5) * .5 + (y / b - j - .5) * (h2(i, j, 5) - .5) * .4
        return STUMP + (h2(i, j, 3) - .5) * .34 + t + .55 * fbm(x, y, 130, 3, .5, 23) - .10 - .5 * np.exp(-np.maximum(e, 0) / .22) + .05 * fbm(x, y, 2.2, 4, .55, 31)
    cx, cy, e, d, cid = columns(x, y); z = (np.floor(cid * 5) / 4 - .5) * 2.0 + 2.6 * fbm(cx, cy, 90, 3, .5, 23)
    z = z + ((x - cx) * (h2(np.round(cx), np.round(cy), 7) - .5) + (y - cy) * (h2(np.round(cx), np.round(cy), 8) - .5)) * .14 - (d / CELL) ** 2 * .8 + 1.4 * np.exp(-np.maximum(e, 0) / .28)
    return STUMP + z + .18 * fbm(x, y, 5.0, 4, .55, 31) + .05 * fbm(x, y, .7, 3, .5, 37)
def erode(dx=9.0, steps=50):
    f = CACHE / "mountain2.npz"
    if f.exists(): d = np.load(f); return d["z"], d["a"], float(d["x0"]), float(d["y0"]), float(d["dx"])
    xs, ys = np.arange(-2500, 2400, dx), np.arange(-2150, 2150, dx); X, Y = np.meshgrid(xs, ys); ins = inside(X, Y); on = ins > 0
    ny, nx = X.shape; N = nx * ny; dp = np.hypot(X - PEAK[0], Y - PEAK[1]); q = np.clip(ins / (np.maximum(ins, 0) + dp + 1), 0, 1)   # 0 at the lip, 1 at the peak
    th = np.arctan2(Y - PEAK[1], X - PEAK[0]); spur = 1.5 * fbm(np.cos(th) * 1.5 + dp / 2600, np.sin(th) * 1.5, 1.0, 3, .5, 57)   # a few great spurs
    bumps = sum(k * np.exp(-((X - a) ** 2 + (Y - b) ** 2) / s ** 2) for a, b, s, k in ((-960, -260, 430, 1.0), (640, -420, 380, .8), (-250, -880, 300, .5), (-700, 640, 420, .9), (560, 620, 400, .7)))      # shoulders, so it is a mountain and not a cone
    form = 1700 * (q ** 1.12) * (1 + .22 * fbm(X, Y, 700, 5, .5, 3, True) * (1 - q ** 3) + .62 * spur * (1 - q) ** .8) + 90 * fbm(X, Y, 260, 5, .55, 8) * smooth(0, .1, q) + 20 + bumps * 90
    z = np.where(on, form, 0).ravel(); on = on.ravel(); up = (1.0 + .5 * fbm(X, Y, 900, 3, .5, 9)).ravel() * on * (3 + 9 * q.ravel())
    hard = (1 + .75 * fbm(X, Y, 520, 4, .5, 41)).ravel(); idx = np.arange(N); off = [(o, math.hypot(*d) * dx) for d, o in (((0, 1), 1), ((0, 1), -1), ((1, 0), nx), ((1, 0), -nx), ((1, 1), nx + 1), ((1, 1), nx - 1), ((1, 1), -nx + 1), ((1, 1), -nx - 1))]
    inner = np.zeros((ny, nx), bool); inner[1:-1, 1:-1] = True; act = np.nonzero(on & inner.ravel())[0]
    for it in range(steps):
        z = z + up; best = np.zeros(len(act)); rcv = act.copy(); L = np.ones(len(act)) * dx
        for o, l in off:
            s = (z[act] - z[act + o]) / l; m = s > best; best[m] = s[m]; rcv[m] = (act + o)[m]; L[m] = l
        order = np.argsort(z[act]); a_l = act[order].tolist(); r_l = rcv[order].tolist(); A = [1.0] * N
        for i, k in zip(reversed(a_l), reversed(r_l)):
            if i != k: A[k] += A[i]
        AA = np.array(A); f_ = (.011 * hard[act] * (AA[act] * dx * dx) ** .46 * 1.35 / L)[order].tolist(); zl = z.tolist()
        for i, k, c in zip(a_l, r_l, f_):
            if i != k: zl[i] = (zl[i] + c * zl[k]) / (1 + c)
        z = np.array(zl)
        if it % 14 == 0 and it: print(it, z.max())
        Z = z.reshape(ny, nx); lap = (np.roll(Z, 1, 0) + np.roll(Z, -1, 0) + np.roll(Z, 1, 1) + np.roll(Z, -1, 1) - 4 * Z); z = np.where(on, (Z + .035 * lap).ravel(), 0)
    Z = z.reshape(ny, nx); Z = Z / Z.max() * TOP; CACHE.mkdir(exist_ok=True); np.savez(f, z=Z, a=AA.reshape(ny, nx) * dx * dx, x0=xs[0], y0=ys[0], dx=dx); return Z, AA.reshape(ny, nx) * dx * dx, xs[0], ys[0], dx
def sample(F, x0, y0, dx, x, y):
    """Smooth (Catmull-Rom) lookup."""
    gx, gy = np.clip((x - x0) / dx, 1, F.shape[1] - 3.001), np.clip((y - y0) / dx, 1, F.shape[0] - 3.001); ix, iy = np.floor(gx).astype(int), np.floor(gy).astype(int); fx, fy = gx - ix, gy - iy
    w = lambda t: (-.5 * t + t * t - .5 * t ** 3, 1 - 2.5 * t * t + 1.5 * t ** 3, .5 * t + 2 * t * t - 1.5 * t ** 3, -.5 * t * t + .5 * t ** 3)
    wx, wy = w(fx), w(fy); return sum(wy[j] * sum(wx[i] * F[iy + j - 1, ix + i - 1] for i in range(4)) for j in range(4))
if __name__ == "__main__":
    import time; t = time.time(); (CACHE / "mountain2.npz").unlink(missing_ok=True); Z, A, x0, y0, dx = erode(); print(Z.shape, Z.max(), time.time() - t)
    from PIL import Image
    gy, gx = np.gradient(Z, dx); sh = np.clip((gx * .6 + -gy * .5 + .62) / np.sqrt(1 + gx ** 2 + gy ** 2), 0, 1); Image.fromarray((np.flipud(sh) * 255).astype(np.uint8)).save(HERE / "rounds/erode.png")
    print("slope", np.percentile(np.hypot(gx, gy)[Z > 5], (10, 50, 90)))
