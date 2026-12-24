"""
The light under the mountain, for every height of the gap. It comes in through one window, the slit itself, and what a
place gets of it is a matter of the plan alone: how far the lip is each way, how high the window stands there, and which
jacks are in between. So it is worked out here once, for ten heights of the gap, and the picture reads between them.
"""
import math
import numpy as np
import rock as K

NX, NY = 160, 136
LEVELS = 10
WEST = 121.4                      # the gap at the west lip, as it is lent to us today
SUN = math.radians(90 + 62)       # toward the sun, anticlockwise from east
N = 180


def level(k):
    """The gap at the west lip in layer k: finer the lower the roof."""
    return WEST * (k / (LEVELS - 1)) ** 2


def table(x0, y0, w, h, jacks):
    xs, ys = x0 + (np.arange(NX) + .5) * w / NX, y0 + (np.arange(NY) + .5) * h / NY
    X, Y = np.meshgrid(xs, ys)
    t, R = np.arctan2(Y - K.CY, X - K.CX), np.hypot(X - K.CX, Y - K.CY)
    r = np.minimum(R, K.outline(t) - 6)                                 # past the lip a place has the light of the lip
    X, Y = K.CX + r * np.cos(t), K.CY + r * np.sin(t)
    ph = (np.arange(N) + .5) / N * math.tau
    out = np.zeros((LEVELS, NY, NX, 4))
    J = np.array([(x, y) for x, y, _ in jacks])
    for p, a in enumerate(ph):
        c, s = math.cos(a), math.sin(a)
        lo, hi = np.zeros(X.shape), np.full(X.shape, 5200.0)
        for _ in range(16):
            m = (lo + hi) / 2
            i = K.inside(X + c * m, Y + s * m) > 0
            lo, hi = np.where(i, m, lo), np.where(i, hi, m)
        see = np.ones(X.shape)
        for jx, jy in J:                                                 # a drum 60 m across, soft at its sides by the width of one ray
            along = (jx - X) * c + (jy - Y) * s
            off = np.abs((jx - X) * s - (jy - Y) * c)
            wide = 6 + np.abs(along) * math.tau / N * .5
            see = np.where((along > 0) & (along < lo), np.minimum(see, np.clip((off - 30) / wide + .5, 0, 1)), see)
        bright = .25 + 1.6 * max(0, math.cos(a - SUN)) ** 3
        hx = X + c * lo
        for k in range(LEVELS):
            g = np.maximum(K.G(hx) - (WEST - level(k)), 0)
            al = np.arctan2(g, np.maximum(lo, 3))
            up = (al + np.sin(al) * np.cos(al)) / 2 * see * bright * math.tau / N
            flat = np.sin(al) ** 2 / 2 * see * bright * math.tau / N
            out[k, ..., 0] += up * c
            out[k, ..., 1] += up * s
            out[k, ..., 2] += up
            out[k, ..., 3] += flat
    S = np.maximum(out[..., 2], 1e-6)
    enc = np.stack([out[..., 0] / S * .5 + .5, -out[..., 1] / S * .5 + .5, np.sqrt(out[..., 2] / 3), np.sqrt(out[..., 3] / 2)], -1)          # the engine's z is south
    return (np.clip(enc[:, ::-1], 0, 1) * 255 + .5).astype(np.uint8)
