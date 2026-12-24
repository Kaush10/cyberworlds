"""The arc: 46 km foot to foot, 13 km high, bowed 6 km north, with 1.4 km fallen out of it. Its back is land, its underside hull.

    python assets/blender/continuum/arc.py

Writes both halves as meshes, and a map for each: the surface's lean across and along the arc (red, green) and the sky it sees (blue)."""
import sys
import time

import numpy as np
from PIL import Image

from noise import fbm, noise3, sstep
from store import ROOT, across, part, steps, tight

S, H, BOW = 46000.0, 13000.0, 6000.0
GAP = (.452, .482)


def arc(t):
    """Steep enough at the foot to tower, shallow enough to be land: 53 degrees at the sea, level at 13 km. It bows north."""
    t = np.asarray(t, float)
    return np.stack([S * t, BOW * np.sin(np.pi * np.clip(t, 0, 1)) ** 1.25, H * (1 - np.abs(2 * t - 1) ** 2.35)], -1)


def half(t):
    return 105 + 2100 * np.exp(-t / .045) + 800 * np.exp(-t / .15) + 170 * np.exp(-(1 - t) / .04)


def frame(t):
    """Along the arc, across it, and up out of its back."""
    d = arc(t + 1e-4) - arc(t - 1e-4)
    T = d / np.linalg.norm(d, axis=-1, keepdims=True)
    y = np.array([0, 1.0, 0])
    B = y - T * (T @ y)[..., None]
    B /= np.linalg.norm(B, axis=-1, keepdims=True)
    N = np.cross(T, B) * -1
    c = np.array([S / 2, 0, 0]) - arc(t)
    return T, B, np.where(((N * c).sum(-1) > 0)[..., None], -N, N)


def mountains(q):
    """Ridges with valleys between them: each finer ridge stands only where the coarser ones already rise."""
    warp = np.stack([noise3(q * .9 + 31), noise3(q * .9 + 57), 0 * q[..., 0]], -1)
    p = q + .42 * warp
    s, a, w = 0, .5, 1
    for k in range(8):
        v = 1 - np.abs(noise3(p + 17.3 * k)) * 1.9
        v = np.clip(v, 0, 1) ** 2 * w
        w = np.clip(v * 1.7, 0, 1)
        s = s + a * v
        a *= .52
        p = p * 2.07
    return s


def back_piece(q0, q1, vo, wo, s, big):
    return mountains(np.stack([q0, q1, 0 * q0 + big], -1))


def build(k, n, mo, mu):
    a, b = (0.0, GAP[0]) if k == 0 else (GAP[1], 1.0)
    u = np.linspace(0, 1, n)
    t = np.clip(a + (b - a) * (u ** 1.6 if k == 0 else u), 2e-4, 1 - 2e-4)
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(arc(t), axis=0), axis=1))])
    vo, vu = np.linspace(-1, 1, mo), np.linspace(1, -1, mu + 2)[1:-1]
    v = np.concatenate([vo, vu])
    end = s[-1] if k == 0 else 0
    tear = 240 + 420 * fbm(np.stack([v * 3.1, 0 * v, 0 * v + 5 + k], -1), 5) * np.where(np.abs(v) < 2, 1, 1)
    tear = np.maximum(tear, 20)
    near = np.clip(1 - np.abs(s - end) / 2600, 0, 1) ** 2 * (3 - 2 * np.clip(1 - np.abs(s - end) / 2600, 0, 1))
    A = s[:, None] + (tear[None] * near[:, None]) * (-1 if k == 0 else 1)          # both broken ends are torn to different depths across the band
    T_ = np.interp(A, s, t)
    w1 = half(t) * (1 + .22 * noise3(np.stack([t * 38, t * 0, t * 0 + .5], -1)) + .1 * noise3(np.stack([t * 140, t * 0, t * 0 + 9.5], -1)))
    W = np.interp(A, s, w1)
    C = arc(T_)
    T, B, N = frame(T_)
    sc = w1 * .40 + 70
    ph = np.concatenate([[0], np.cumsum(np.diff(s) / ((sc[1:] + sc[:-1]) / 2))])
    P = np.zeros((n, mo + mu, 3))
    # The land on its back: a range of mountains down the middle, long terraces from their feet to both rims.
    Vo, Wo, Ao = np.broadcast_to(vo, (n, mo)), W[:, :mo], A[:, :mo]
    Sc = np.interp(Ao, s, sc)
    Ph = np.interp(Ao, s, ph)
    m = across(mountains_at, Vo * Wo / Sc, Ph, 0 * Ph + 3.3 + 50 * k)
    mass = .85 + .40 * fbm(np.stack([Ph * .21, Vo * .7, 0 * Ph + 70 + k], -1), 3)
    core = np.exp(-(np.abs(Vo + .20 * noise3(np.stack([Ph * .26, 0 * Ph, 0 * Ph + 90 + k], -1))) / .50) ** 2)
    rim = 1 - np.abs(Vo) ** 2.6
    # One long range with spurs down both sides: its crest rises and falls gently, and only its flanks are cut deep.
    crest = np.exp(-(np.abs(Vo + .20 * noise3(np.stack([Ph * .26, 0 * Ph, 0 * Ph + 90 + k], -1))) / .30) ** 1.4)
    peaks = Wo * mass * (.13 * crest + .17 * m * core)
    x = np.clip((1 - np.abs(Vo)) / .62, 0, 1) + .10 * fbm(np.stack([Vo * Wo / 700, Ao / 700, 0 * Ao + 33 + k], -1), 4) * np.clip((1 - np.abs(Vo)) * 9, 0, 1)
    steps = 7
    f = np.clip(x, 0, 1) * steps
    lost = np.clip(core * 1.3 + 1.2 * fbm(np.stack([Vo * Wo / 1400, Ao / 1400, 0 * Ao + 41], -1), 3), 0, 1)
    cut = np.floor(f) + sstep(.66, .97, f - np.floor(f))
    r = .17 * Wo * (cut * (1 - lost) + f * lost) / steps * (.55 + .45 * rim) + peaks
    r = r + np.minimum(Wo / 500, 1) * (16 * across(fine_at, Vo * Wo / 170, Ao / 170, 0 * Ao + 3) + 5)
    rag = 1 + .05 * fbm(np.stack([0 * Ao + np.sign(Vo) * 5, Ao / 260, 0 * Ao + k], -1), 4)       # rims that wander
    P[:, :mo] = C[:, :mo] + B[:, :mo] * (Vo * Wo * rag)[..., None] + N[:, :mo] * r[..., None]
    # The hull below, laid in courses.
    Vu, Wu, Au = np.broadcast_to(vu, (n, mu)), W[:, mo:], A[:, mo:]
    d = (1 - np.abs(Vu) ** 2.4) ** .8
    bands = 9
    fb = d * bands
    db = (np.floor(fb) + sstep(.72, 1, fb - np.floor(fb))) / bands
    dep = (.16 + .84 * (db * .7 + d * .3)) * np.clip(Wu * .46, 45, 900) + 18 * fbm(np.stack([Vu * Wu / 200, Au / 200, 0 * Au + 60 + k], -1), 4) * np.minimum(Wu / 400, 1)
    rag2 = 1 + .05 * fbm(np.stack([0 * Au + np.sign(Vu) * 5, Au / 260, 0 * Au + k], -1), 4)
    P[:, mo:] = C[:, mo:] + B[:, mo:] * (Vu * Wu * rag2 * .985)[..., None] - N[:, mo:] * dep[..., None]
    lift = np.concatenate([r / (.45 * Wo), 0 * Vu], 1)
    return P, T_, W, lift, A, (T, B, N)


def mountains_at(a, b, c):
    return mountains(np.stack([a, b, c], -1))


def fine_at(a, b, c):
    return fbm(np.stack([a, b, c], -1), 5, .55, True)


def dress(k, P, fr, mo, name):
    """The map: which way the surface leans in the arc's own frame, and how open it lies."""
    T, B, N = fr
    du = np.gradient(P, axis=0)
    dv = np.roll(P, -1, 1) - np.roll(P, 1, 1)
    n = np.cross(dv, du)
    n /= np.linalg.norm(n, axis=-1, keepdims=True) + 1e-9
    side = np.where(np.arange(P.shape[1]) < mo, 1.0, -1.0)[None]
    flip = np.sign(((n * N).sum(-1) * side).mean())
    n *= flip
    sky = np.zeros(P.shape[:2])
    up = N * side[..., None]
    for di, dj in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, -1), (1, -1), (-1, 1)):
        hor = np.zeros(P.shape[:2])
        for d in (1, 2, 4, 9, 18, 36):
            i = np.clip(np.arange(P.shape[0]) + di * d, 0, P.shape[0] - 1)
            e = np.roll(P[i], -dj * d, 1) - P
            z = (e * up).sum(-1)
            hor = np.maximum(hor, z / np.sqrt(np.maximum((e * e).sum(-1) - z * z, 1)))
        sky += 1 / (1 + hor * hor)
    sky /= 8
    im = np.stack([(n * B).sum(-1) * .5 + .5, (n * T).sum(-1) * .5 + .5, sky], -1)
    Image.fromarray(np.uint8(np.clip(im * 255 + .5, 0, 255)).transpose(1, 0, 2)).save(ROOT / "public" / "continuum" / (name + ".webp"), quality=84, method=6)
    return n


def thin(k, P, T_, W, lift, n, mo, rows, cols, name):
    """The mesh takes some of the map's own points, so the two never disagree."""
    m = P.shape[1]
    i = np.unique(np.round(np.linspace(0, P.shape[0] - 1, rows)).astype(int))
    j = np.concatenate([np.unique(np.round(np.linspace(0, mo - 1, cols[0])).astype(int)), np.unique(np.round(np.linspace(mo, m - 1, cols[1])).astype(int))])
    at = P[np.ix_(i, j)]
    uv = np.stack(np.broadcast_arrays((i[:, None] + .5) / P.shape[0], (j[None] + .5) / m), -1)
    more = np.stack([T_[np.ix_(i, j)], lift[np.ix_(i, j)], np.where(j < mo, 1.0, 0.0)[None] + 0 * at[..., 0]], -1)
    # One more column closes the loop, so the map runs straight across the join.
    at, more = (np.concatenate([a, a[:, :1]], 1) for a in (at, more))
    uv = np.concatenate([uv, uv[:, :1] + [0, 1]], 1)
    r, c = at.shape[:2]
    q = np.arange(r * c).reshape(r, c)
    tri = np.stack([q[:-1, :-1], q[:-1, 1:], q[1:, 1:], q[:-1, :-1], q[1:, 1:], q[1:, :-1]], -1).reshape(-1, 3)
    V, U, E = at.reshape(-1, 3), uv.reshape(-1, 2), more.reshape(-1, 3)
    # The torn end: the loop drawn in toward its middle, a broken face of rock.
    loop = at[-1 if k == 0 else 0]
    mid = loop[:-1].mean(0)
    axis = arc(GAP[k] + (-1e-3 if k == 0 else 1e-3)) - arc(GAP[k])
    axis /= np.linalg.norm(axis)
    rings = [loop]
    for g in range(1, 8):
        f = g / 7
        p = loop + (mid - loop) * f
        rings.append(p + axis * (30 + 60 * fbm(p / 45, 4)[:, None]) * min(1, g / 1.5) * (1 - .4 * f))
    cap = np.stack(rings)
    base = len(V)
    qc = base + np.arange(cap.shape[0] * c).reshape(-1, c)
    tri = np.concatenate([tri, np.stack([qc[:-1, :-1], qc[:-1, 1:], qc[1:, 1:], qc[:-1, :-1], qc[1:, 1:], qc[1:, :-1]], -1).reshape(-1, 3)])
    V = np.concatenate([V, cap.reshape(-1, 3)])
    U = np.concatenate([U, np.tile(uv[-1 if k == 0 else 0], (8, 1))])
    edge = np.tile(more[-1 if k == 0 else 0], (8, 1))
    edge[:, 2] = 2
    E = np.concatenate([E, edge])
    order, (V, U, E) = tight(U * [1, .2], tri, V, U, E)
    part(name, at=steps(np.round(V * 8)).astype(np.int32), uv=steps(np.round(U * 32768)).astype(np.int32), own=np.float32(E), tri=order)


def main():
    t0 = time.time()
    halves = [a for a in ((0, 3072, 560, 208, 620, (96, 38)), (1, 1024, 160, 96, 260, (24, 14))) if len(sys.argv) < 2 or str(a[0]) == sys.argv[1]]
    for k, n, mo, mu, rows, cols in halves:
        P, T_, W, lift, A, fr = build(k, n, mo, mu)
        nor = dress(k, P, fr, mo, "arc%d" % k)
        thin(k, P, T_, W, lift, nor, mo, rows, cols, "arc%d" % k)
        print(k, "%.0f s" % (time.time() - t0))


if __name__ == "__main__":
    main()
