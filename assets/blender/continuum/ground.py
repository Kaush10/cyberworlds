"""The land's heights on two grids: the whole island at 8 m, the cove, the bluff and the floor of the plan at 1 m.

    python assets/blender/continuum/ground.py            heights (kept in tmp/continuum)
"""
import sys
import time
from functools import partial

import numpy as np

from land import land
from store import WORK, across

N = 2048
WIDE, FAR = 8.0, (-9592.0, -6342.0)                    # metres a cell, and the south-west corner of the island's grid
FINE, NEAR = 1.0, (FAR[0] + 8 * 906, FAR[1] + 8 * 1656)  # the fine square stands on the wide one's lines


def grid(origin, cell):
    a = np.arange(N + 1) * cell
    return np.meshgrid(origin[0] + a, origin[1] + a, indexing="ij")


def island():
    X, Y = grid(FAR, WIDE)
    ok = (np.abs(X + 1300) < 5600) & (np.abs(Y - 1900) < 7300)
    h, g = np.full(X.shape, -60.0), np.zeros(X.shape)
    h[ok], g[ok] = across(partial(land, parts=True), X[ok], Y[ok])
    np.savez(WORK / "island.npz", h=h.astype(np.float32), g=g.astype(np.float32))


def near():
    X, Y = grid(NEAR, FINE)
    h, g = across(partial(land, parts=True), X, Y)
    np.savez(WORK / "near.npz", h=h.astype(np.float32), g=g.astype(np.float32))


if __name__ == "__main__":
    t = time.time()
    {"island": island, "near": near}[sys.argv[1]]()
    print(sys.argv[1], "%.0f s" % (time.time() - t))
