"""Where water runs off the land and falls down its walls: python assets/blender/continuum/streams.py

Rain is let run over the heights ground.py keeps; the largest streams become ribbons. Each point: place, metres run from
the head, half its width, and how steeply it falls there."""
import heapq

import numpy as np

from ground import FAR, WIDE
from store import WORK, part

MANY = 46
AROUND = [(-1, -1), (-1, 0), (-1, 1), (0, -1), (0, 1), (1, -1), (1, 0), (1, 1)]


def drain(h):
    """For every cell the neighbour its water leaves by, hollows filled first; and the cells from the sea upward."""
    n, m = h.shape
    to = np.full(n * m, -1, np.int32)
    done = np.zeros(n * m, bool)
    flat = h.ravel().tolist()
    q = [(z, i) for i, z in enumerate(flat) if z <= -20 or i % m in (0, m - 1) or i < m or i >= (n - 1) * m]
    for _, i in q:
        done[i] = True
    heapq.heapify(q)
    order = []
    while q:
        z, i = heapq.heappop(q)
        order.append(i)
        a, b = divmod(i, m)
        for da, db in AROUND:
            j = (a + da) * m + b + db
            if 0 <= a + da < n and 0 <= b + db < m and not done[j]:
                done[j] = True
                to[j] = i
                heapq.heappush(q, (max(flat[j], z + 1e-3), j))
    return to, order


def main():
    with np.load(WORK / "island.npz") as z:
        H = z["h"][:2048, :2048].astype(float)
    k = 4
    h = H.reshape(2048 // k, k, 2048 // k, k).mean((1, 3))
    to, order = drain(h)
    rain = np.where(h.ravel() > 0, 1 + np.clip(h.ravel() / 500, 0, 3), 0)
    for i in reversed(order):
        if to[i] >= 0:
            rain[to[i]] += rain[i]
    cell = k * WIDE
    m = h.shape[1]
    fed = np.full(len(rain), -1)          # the strongest stream that comes in at each cell
    for i in np.argsort(rain):
        if to[i] >= 0:
            fed[to[i]] = i
    mouths = [i for i in np.argsort(-rain) if h.ravel()[i] > -14 and to[i] >= 0 and h.ravel()[to[i]] <= -14][:MANY]
    at, ends = [], []
    for i in mouths:
        p = []
        while i >= 0 and rain[i] > 26:
            p.append((i // m, i % m, rain[i]))
            i = fed[i]
        if len(p) < 14:
            continue
        p = np.array(p[::-1], float)
        for _ in range(3):
            p[1:-1] = (p[:-2] + 2 * p[1:-1] + p[2:]) / 4
        u = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(p[:, :2], axis=0).T))]) * cell
        s = np.arange(0, u[-1], WIDE * .9)
        a, b, w = (np.interp(s, u, p[:, c]) for c in range(3))
        i_, j_ = a * k + (k - 1) / 2, b * k + (k - 1) / 2
        z = H[np.clip(np.round(i_).astype(int), 0, 2047), np.clip(np.round(j_).astype(int), 0, 2047)]
        z = np.minimum.accumulate(z)      # water does not climb
        fall = np.clip(-np.gradient(z, s) / 1.6, 0, 1)
        at.append(np.stack([FAR[0] + i_ * WIDE, FAR[1] + j_ * WIDE, z, s, np.clip(1.2 + .11 * np.sqrt(w), 1.5, 7) * (1 + .5 * fall), fall], 1))
        ends.append(len(s))
    at = np.concatenate(at)
    print("streams", len(ends), "points", len(at), "falling", round(float((at[:, 5] > .5).mean()), 2), "highest", at[:, 2].max())
    part("streams", at=np.float32(at), ends=np.uint32(np.cumsum(ends)))


if __name__ == "__main__":
    main()
