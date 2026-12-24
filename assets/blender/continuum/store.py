"""Where the scripts of this world keep what they have made between runs, and many hands for slow arrays."""
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[3]
WORK = ROOT / "tmp" / "continuum"
WORK.mkdir(parents=True, exist_ok=True)


def across(fn, *arrays, hands=8, piece=60000):
    """fn over flat pieces of equal arrays, in processes; gives back what fn gives, whole and in shape."""
    shape = arrays[0].shape
    flat = [a.ravel() for a in arrays]
    cuts = range(0, len(flat[0]), piece)
    with ProcessPoolExecutor(hands) as pool:
        got = list(pool.map(fn, *[[f[c:c + piece] for c in cuts] for f in flat]))
    if isinstance(got[0], tuple):
        return tuple(np.concatenate([g[i] for g in got]).reshape(shape) for i in range(len(got[0])))
    return np.concatenate(got).reshape(shape)


def part(name, **arrays):
    """Keeps a part of the world for pack.py, each array in the type the page will read."""
    folder = WORK / "parts"
    folder.mkdir(exist_ok=True)
    np.savez(folder / (name + ".npz"), **arrays)
    print(name, {k: (v.shape, v.dtype.name) for k, v in arrays.items()})


def _spread(v):
    v = v.astype(np.uint64)
    for s, m in ((16, 0x0000FFFF0000FFFF), (8, 0x00FF00FF00FF00FF), (4, 0x0F0F0F0F0F0F0F0F), (2, 0x3333333333333333), (1, 0x5555555555555555)):
        v = (v | (v << np.uint64(s))) & np.uint64(m)
    return v


def tight(plan, tri, *rows):
    """Triangles in an order that keeps neighbours together, points numbered as they are first met. `plan` lays the points on a
    plane. Gives back the triangles as steps down from the newest point, and every row of points in the new order."""
    c = plan[tri].mean(1)
    c = ((c - c.min(0)) / (np.ptp(c, 0).max() + 1e-9) * 65535).astype(np.uint64)
    tri = tri[np.argsort(_spread(c[:, 0]) | (_spread(c[:, 1]) << np.uint64(1)), kind="stable")]
    flat = tri.ravel()
    ids, first = np.unique(flat, return_index=True)
    order = ids[np.argsort(first)]
    new = np.zeros(plan.shape[0], np.int64)
    new[order] = np.arange(len(order))
    flat = new[flat]
    newest = np.maximum.accumulate(np.concatenate([[-1], flat[:-1]]))
    return (newest + 1 - flat).astype(np.uint32), [r[order] for r in rows]


def steps(a):
    """Each row less the one before it."""
    a = a.astype(np.int64)
    return np.diff(a, axis=0, prepend=np.zeros((1, *a.shape[1:]), np.int64))
