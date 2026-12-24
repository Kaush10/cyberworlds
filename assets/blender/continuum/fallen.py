"""What fell out of the arc's gap: pieces of its land, terraces still on their backs: python assets/blender/continuum/fallen.py"""
import numpy as np

from arc import GAP, arc
from noise import fbm, sstep
from store import part

COST = np.array([9500.0, 15500.0])       # the eye of the picture they are in
YAW = np.radians(-48)


def beside(ahead, right):
    return COST[0] + ahead * np.cos(YAW) + right * np.sin(YAW), COST[1] + ahead * np.sin(YAW) - right * np.cos(YAW)


def slab(w, d, h, seed, n, steps=9):
    a = np.linspace(-1, 1, n)
    A, B = np.meshgrid(a, a, indexing="ij")
    t = np.clip(1 - np.abs(A) ** 3, 0, 1) * np.clip(1 - np.abs(B) ** 5, 0, 1)
    q = np.stack([A * 2, B * 2 * d / w, 0 * A + seed], -1)
    f = h * (.5 + .5 * fbm(q, 7, .55, True)) * t / (h / steps)
    top = (np.floor(f) + sstep(.72, 1, f - np.floor(f))) * h / steps
    e = 1 + .10 * fbm(q * 1.5 + 7, 5)
    return [np.stack([A * w / 2 * e, B * d / 2 * e, top], -1), np.stack([A * w / 2 * e, B * d / 2 * e, -h * .55 * t ** .5 * (1 + .3 * fbm(q * 3 + 3, 4))], -1)]


def turned(p, tilt):
    (cx, sx), (cy, sy), (cz, sz) = [(np.cos(a), np.sin(a)) for a in tilt]
    X = np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
    Y = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]])
    Z = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
    return p @ (Z @ X @ Y).T


def main():
    c = arc(np.array([sum(GAP) / 2]))[0]
    at, tri, k = [], [], 0
    for p, size, tilt, seed, n in (((c[0], c[1], 120), (2300, 1500, 620), (.15, -1.05, .5), 3, 110), ((c[0] - 1500, c[1] + 900, 20), (700, 500, 260), (.4, .6, 1.5), 5, 70),
                                   ((*beside(560, -300), 14), (330, 210, 78), (.42, -.62, .4), 9, 120), ((*beside(410, -80), -3), (70, 46, 22), (.3, .5, 2.4), 12, 70)):
        for s in slab(*size, seed, n):
            v = turned(s.reshape(-1, 3), tilt) + p
            i = np.arange(n * n).reshape(n, n)
            q = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 3)
            q = q[(v[q, 2] > -12).any(1)]            # nothing is drawn of what lies deep
            at.append(v)
            tri.append(q + k)
            k += len(v)
    at, tri = np.concatenate(at), np.concatenate(tri)
    used, tri = np.unique(tri, return_inverse=True)
    part("fallen", at=np.float32(at[used]), tri=np.uint32(tri.ravel()))


if __name__ == "__main__":
    main()
