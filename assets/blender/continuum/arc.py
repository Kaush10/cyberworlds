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


def chance(i, j, k):
    v = np.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453
    return v - np.floor(v)


def spires(a, b, c):
    """What is left standing of the land where it has broken: towers with torn tops, no two the same height, some gone."""
    a, b = a + .16 * noise3(np.stack([a * 2.3, b * 2.3, c + 5], -1)), b + .16 * noise3(np.stack([a * 2.3, b * 2.3, c + 9], -1))
    i, j = np.floor(a), np.floor(b)
    out = np.zeros_like(a)
    for di in (-1, 0, 1):
        for dj in (-1, 0, 1):
            p, q = i + di, j + dj
            x, y = a - p - .2 - .6 * chance(p, q, 1), b - q - .2 - .6 * chance(p, q, 2)
            turn, thin_ = np.pi * chance(p, q, 3), .55 + .45 * chance(p, q, 4)
            u, v = x * np.cos(turn) + y * np.sin(turn), (y * np.cos(turn) - x * np.sin(turn)) / thin_
            tall = np.where(chance(p, q, 5) > .34, .30 + .70 * chance(p, q, 6) ** 1.6, 0)
            body = np.clip(1.25 - np.hypot(u, v) / .46, 0, 1) ** 1.25
            top = .74 + .5 * chance(p, q, 7) + (u * 1.3 + v * .5) * (chance(p, q, 8) - .3) * 2      # it broke off aslant
            out = np.maximum(out, tall * np.minimum(body, np.clip(top, .3, 1)))
    return out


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
    # The land on its back: broken mountains between two rims, cut by height into steps, so that no step runs far.
    Vo, Wo, Ao = np.broadcast_to(vo, (n, mo)), W[:, :mo], A[:, :mo]
    Sc = np.interp(Ao, s, sc)
    X, Y, K = Vo * Wo / Sc, np.interp(Ao, s, ph), 3.3 + 50 * k + 0 * Ao
    m = np.clip(.9 * across(ridges_at, X / 1.3, Y / 1.3, K) + .12, 0, 1)
    slow = lambda at, across_, along: fbm(np.stack([X * across_, Y * along, 0 * Ao + at + k], -1), 3)
    middle = Vo + .22 * noise3(np.stack([Y * .26, 0 * Y, 0 * Y + 90 + k], -1))
    core = np.exp(-(np.abs(middle) / .52) ** 2)
    rim = 1 - np.abs(Vo) ** 2.6
    whole = rim * Wo * (.10 + .34 * m + .11 * core * (1 + slow(70, .5, .3)))
    step = Wo * .085 * (1 + .5 * slow(15, .6, .5))
    # Blocks have sunk and tilted since the steps were cut, and long stretches have slid away.
    f = whole / step + 2.6 * slow(41, 1.3, 1.1) + .5 * fbm(np.stack([X * 4, Y * 3, 0 * Y + 52 + k], -1), 3)
    held = sstep(-.12, .16, slow(63, 1.1, .8))
    r = whole + (.15 + .60 * held) * step * (np.floor(f) + sstep(.62, .98, f - np.floor(f)) - f)
    # Slides have cut down from the crest to the rim.
    r = r - .10 * Wo * rim * np.clip(1 - np.abs(slow(77, .35, 1.5)) / .10, 0, 1) ** 1.5
    # Towers of what stood here before, in clumps with bare land between them.
    clump = sstep(-.10, .22, slow(27, .9, .75)) * rim * (.25 + .85 * core)
    r = r + Wo * clump * (.170 * across(spires, X / .40, Y / .40, 0 * Y + k) + .085 * across(spires, X / .17, Y / .17, 0 * Y + 20 + k))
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


def ridges_at(a, b, c):
    return fbm(np.stack([a, b, c], -1), 6, .5, True)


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
    halves = [a for a in ((0, 3072, 560, 208, 760, (122, 34)), (1, 1024, 160, 96, 260, (24, 14))) if len(sys.argv) < 2 or str(a[0]) == sys.argv[1]]
    for k, n, mo, mu, rows, cols in halves:
        P, T_, W, lift, A, fr = build(k, n, mo, mu)
        nor = dress(k, P, fr, mo, "arc%d" % k)
        thin(k, P, T_, W, lift, nor, mo, rows, cols, "arc%d" % k)
        print(k, "%.0f s" % (time.time() - t0))


if __name__ == "__main__":
    main()
