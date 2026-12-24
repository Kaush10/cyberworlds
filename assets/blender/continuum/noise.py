"""Gradient noise and what is built from it, in numpy. The same numbers as the design of World VII, so its shapes come out the same."""
import numpy as np

_P = np.random.default_rng(3).permutation(4096).astype(np.int64)
_G = np.random.default_rng(4).normal(size=(4096, 3))
_G /= np.linalg.norm(_G, axis=1)[:, None]
_GX, _GY, _GZ = _G.astype(np.float32).T.copy()


def sstep(a, b, x):
    q = np.clip((x - a) / (b - a), 0, 1)
    return q * q * (3 - 2 * q)


def noise3(p):
    p = np.asarray(p, float)
    whole = np.floor(p)
    f = np.moveaxis((p - whole).astype(np.float32), -1, 0)
    i = np.moveaxis(whole.astype(np.int64), -1, 0)
    u = f * f * f * (f * (f * 6 - 15) + 10)
    out = 0
    for dx in (0, 1):
        hx = _P[(i[0] + dx) & 4095] + i[1]
        wx = u[0] if dx else 1 - u[0]
        for dy in (0, 1):
            hy = _P[(hx + dy) & 4095] + i[2]
            wy = wx * (u[1] if dy else 1 - u[1])
            for dz in (0, 1):
                h = _P[(hy + dz) & 4095]
                w = wy * (u[2] if dz else 1 - u[2])
                out = out + w * (_GX[h] * (f[0] - dx) + _GY[h] * (f[1] - dy) + _GZ[h] * (f[2] - dz))
    return (out * 1.6).astype(float)


def fbm(p, o=5, gain=.5, ridge=False):
    s, a, n = 0, 1, 0
    p = np.asarray(p, float)
    for k in range(o):
        v = noise3(p + 17.3 * k)
        s = s + a * ((1 - 2 * np.abs(v)) if ridge else v)
        n += a
        a *= gain
        p = p * 2.03
    return s / n


def fb2(x, y, scale, o=4, seed=0, gain=.5, ridge=False):
    return fbm(np.stack([x / scale, y / scale, np.full_like(x, seed * 7.7)], -1), o, gain, ridge)
