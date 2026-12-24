"""A height grid as right triangles, small only where the ground needs them, with no cracks between sizes."""
import numpy as np


def errors(h, slack):
    """For each grid point, how far (in units of slack, metres allowed there) the ground is missed if it is left out, with all that hangs on it."""
    n = h.shape[0] - 1
    err = np.zeros_like(h)
    s = 1
    while s < n:
        for kind in ("edge", "middle"):
            if kind == "edge":            # middles of the sides of squares 2s wide
                for a, b in (((slice(0, None, 2 * s), slice(s, None, 2 * s)), 1), ((slice(s, None, 2 * s), slice(0, None, 2 * s)), 0)):
                    lo = h[::2 * s, ::2 * s]
                    mid = .5 * (lo[:, :-1] + lo[:, 1:]) if b else .5 * (lo[:-1] + lo[1:])
                    own = np.abs(h[a] - mid) / slack[a]
                    if s > 1:             # its children are the middles of the four small squares about it
                        q = s // 2
                        pad = np.pad(err, q)
                        i = np.arange(n + 1)[a[0]] + q
                        j = np.arange(n + 1)[a[1]] + q
                        for di in (-q, q):
                            for dj in (-q, q):
                                own = np.maximum(own, pad[np.ix_(i + di, j + dj)])
                    err[a] = own
            else:                         # middles of the squares: the long side runs between corners of even sum
                a = (slice(s, None, 2 * s), slice(s, None, 2 * s))
                c = h[::2 * s, ::2 * s]
                m = c.shape[0] - 1
                even = (np.add.outer(np.arange(m), np.arange(m)) % 2) == 0
                mid = np.where(even, .5 * (c[:-1, :-1] + c[1:, 1:]), .5 * (c[:-1, 1:] + c[1:, :-1]))
                own = np.abs(h[a] - mid) / slack[a]
                i = np.arange(n + 1)[a[0]]
                for di, dj in ((-s, 0), (s, 0), (0, -s), (0, s)):
                    own = np.maximum(own, err[np.ix_(i + di, i + dj)])
                err[a] = own
        s *= 2
    return err


def mesh(h, slack, keep=None):
    """Triangles over h[i, j]: (points as i, j; triangles). keep(ci, cj) says of triangle middles which to give back."""
    n = h.shape[0] - 1
    err = errors(h, slack)
    # Two triangles, each as (corner a, corner b, right-angled corner c).
    t = np.array([[0, 0, n, n, n, 0], [n, n, 0, 0, 0, n]], np.int32)
    done = []
    while len(t):
        a, b, c = t[:, :2], t[:, 2:4], t[:, 4:]
        m = (a + b) // 2
        split = (np.abs(a - c).sum(1) > 1) & (err[m[:, 0], m[:, 1]] > 1)
        done.append(t[~split])
        a, b, c, m = a[split], b[split], c[split], m[split]
        t = np.concatenate([np.concatenate([c, a, m], 1), np.concatenate([b, c, m], 1)])
    t = np.concatenate(done)
    if keep is not None:
        mid = (t[:, :2] + t[:, 2:4] + t[:, 4:]) / 3
        t = t[keep(mid[:, 0], mid[:, 1])]
    ids = t[:, 0::2].astype(np.int64) * (n + 1) + t[:, 1::2]
    at, tri = np.unique(ids, return_inverse=True)
    return np.stack([at // (n + 1), at % (n + 1)], -1).astype(np.int32), tri.reshape(-1, 3).astype(np.uint32)
