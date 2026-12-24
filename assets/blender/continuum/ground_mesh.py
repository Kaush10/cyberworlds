"""The land as two meshes and two maps, from the heights ground.py keeps.

    python assets/blender/continuum/ground_mesh.py

Each map holds the slope of the ground (red, green), how much of the sky it sees (blue), and running water (alpha)."""
import numpy as np
from PIL import Image

from ground import FAR, FINE, N, NEAR, WIDE, grid
from land import BASIN, PLACES
from noise import sstep
from rtin import mesh
from store import ROOT, WORK, part, steps, tight


def open_sky(h, cell, steps):
    """Share of the sky a point sees over the ground about it, weighted as a level floor weighs it."""
    s = np.zeros_like(h)
    for k in range(12):
        a = 2 * np.pi * (k + .5) / 12
        up = np.zeros_like(h)
        for d in steps:
            i, j = int(round(d * np.cos(a))), int(round(d * np.sin(a)))
            up = np.maximum(up, (np.roll(h, (-i, -j), (0, 1)) - h) / (np.hypot(i, j) * cell))
        s += 1 / (1 + up * up)
    return s / 12


def maps(h, g, cell, name, size, steps):
    gx, gy = np.gradient(h, cell)
    v = open_sky(h, cell, steps)
    a = np.stack([np.clip(gx / 6 + .5, 0, 1), np.clip(gy / 6 + .5, 0, 1), v, g], -1)[:-1, :-1]
    # A slope of six would leave a flat floor few steps: the root keeps small slopes fine.
    for c, d in ((0, gx), (1, gy)):
        t = np.arctan(d[:-1, :-1] * 1.0) / np.pi + .5
        a[..., c] = t
    k = N // size
    a = a.reshape(size, k, size, k, 4).mean((1, 3))
    im = Image.fromarray(np.uint8(np.clip(a * 255 + .5, 0, 255)).transpose(1, 0, 2))          # rows run north, columns east
    im.convert("RGB").save(ROOT / "public" / "continuum" / (name + ".webp"), quality=82, method=6)
    return np.uint8(np.clip(g * 255, 0, 255))


def main():
    with np.load(WORK / "island.npz") as z:
        H, G = z["h"].astype(np.float32), z["g"]
    with np.load(WORK / "near.npz") as z:
        h, g = z["h"].astype(np.float32), z["g"]
    X, Y = grid(FAR, WIDE)
    i0, j0 = int((NEAR[0] - FAR[0]) / WIDE), int((NEAR[1] - FAR[1]) / WIDE)
    m = int(N * FINE / WIDE)
    # The fine square's rim lies on the wide grid's straight lines.
    rim = H[i0:i0 + m + 1, j0:j0 + m + 1]
    a = np.arange(N + 1) / 8
    line = lambda row: np.interp(a, np.arange(m + 1), row)
    d = np.minimum.reduce([*np.meshgrid(np.arange(N + 1), np.arange(N + 1), indexing="ij"), *np.meshgrid(np.arange(N, -1, -1), np.arange(N, -1, -1), indexing="ij")]).astype(np.float32)
    k = np.clip(np.arange(N + 1) // 8, 0, m - 1)
    f = (np.arange(N + 1) - k * 8) / 8
    wide = (rim[np.ix_(k, k)] * np.outer(1 - f, 1 - f) + rim[np.ix_(k + 1, k)] * np.outer(f, 1 - f) + rim[np.ix_(k, k + 1)] * np.outer(1 - f, f) + rim[np.ix_(k + 1, k + 1)] * np.outer(f, f))
    w = sstep(0, 24, d)
    h = (h * w + wide * (1 - w)).astype(np.float32)
    far = np.minimum.reduce([np.hypot(X - x, Y - y) for x, y in PLACES])
    slack = np.clip(2.9 + .0048 * (far - 700), 2.9, 21.0)
    slack[i0 - 1:i0 + m + 2, j0 - 1:j0 + m + 2] = np.minimum(slack[i0 - 1:i0 + m + 2, j0 - 1:j0 + m + 2], 1.2)
    for s in (np.s_[i0, j0:j0 + m + 1], np.s_[i0 + m, j0:j0 + m + 1], np.s_[i0:i0 + m + 1, j0], np.s_[i0:i0 + m + 1, j0 + m]):
        slack[s] = 1e-4
    H2 = np.maximum(H, -40)
    P, T = mesh(H2, slack, lambda i, j: ~((i > i0) & (i < i0 + m) & (j > j0) & (j < j0 + m)) & (H2[np.int32(i), np.int32(j)] > -30))
    print("island", len(P), len(T))
    x, y = grid(NEAR, FINE)
    close = np.minimum.reduce([np.hypot(x - a, y - b) for a, b in PLACES])
    sl = np.clip(.07 + .0025 * (close - 40), .07, 1.3).astype(np.float32)
    # Flats that lie near the water's own level: the least error there moves the shore by many metres, and cuts it straight.
    sl = np.where(np.abs(h - BASIN) < .7, np.minimum(sl, .08), sl)
    sl[[0, -1]] = 1e-4
    sl[:, [0, -1]] = 1e-4
    p, t = mesh(h, sl, lambda i, j: h[np.int32(i), np.int32(j)] > -26)
    print("near", len(p), len(t))
    for name, P, T, h_, g_ in (("island", P, T, H2, G), ("near", p, t, h, g)):
        at = np.concatenate([P, np.round((h_[P[:, 0], P[:, 1]] + 64) * 20)[:, None].astype(int)], 1)
        tri, (at, run) = tight(P.astype(float), T, at, np.uint8(np.clip(g_[P[:, 0], P[:, 1]] * 255, 0, 255)))
        part(name, at=steps(at).astype(np.int16), tri=tri, run=run)
    maps(np.maximum(H, -26), G, WIDE, "island", 2048, (1, 2, 4, 8, 16, 32, 64, 128))
    maps(h, g, FINE, "near", 2048, (1, 2, 4, 8, 16, 32))
    np.save(WORK / "near_h.npy", h)


if __name__ == "__main__":
    main()
