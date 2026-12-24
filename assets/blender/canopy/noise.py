"""Gradient noise over a plane, in numpy, and the few sums of it the garden is made from."""
import numpy as np

_P = np.random.default_rng(5).permutation(4096).astype(np.int64)
_A = np.random.default_rng(6).uniform(0, 2 * np.pi, 4096)
_GX, _GZ = np.cos(_A), np.sin(_A)


def sstep(a, b, x):
    q = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return q * q * (3 - 2 * q)


def noise(x, z):
    """About -1 to 1, one wave a unit."""
    x, z = np.asarray(x, float), np.asarray(z, float)
    ix, iz = np.floor(x).astype(np.int64), np.floor(z).astype(np.int64)
    fx, fz = x - ix, z - iz
    ux, uz = fx * fx * fx * (fx * (fx * 6 - 15) + 10), fz * fz * fz * (fz * (fz * 6 - 15) + 10)
    out = 0
    for dx in (0, 1):
        for dz in (0, 1):
            h = _P[(_P[(ix + dx) & 4095] + iz + dz) & 4095]
            w = (ux if dx else 1 - ux) * (uz if dz else 1 - uz)
            out = out + w * (_GX[h] * (fx - dx) + _GZ[h] * (fz - dz))
    return out * 1.42


def fbm(x, z, scale, octaves=4, seed=0, ridge=False, gain=0.5):
    """Octaves of noise from waves `scale` metres long; ridged, it is 1 on the crests and falls away between."""
    s, a, n = 0, 1.0, 0
    x, z = np.asarray(x, float) / scale + seed * 31.7, np.asarray(z, float) / scale - seed * 17.3
    for k in range(octaves):
        v = noise(x + 7.1 * k, z - 3.3 * k)
        s = s + a * ((1 - np.abs(v)) if ridge else v)
        n += a
        a *= gain
        x, z = x * 2.03 + 0.31, z * 2.03 - 0.17
    return s / n
