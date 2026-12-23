"""The two decals the Voyager's shell wears, as distance fields so they stay sharp at 1 m.

R: a hairline crack with its branches, as unsigned distance to the nearest line.
G: the mark someone in the Archive painted on a plate: their own script, stencilled.
Both are written so 1.0 sits on the line and 0.0 is RANGE texels or more away.
"""

import math

import numpy as np

SIZE = 384
RANGE = 10.0  # texels


def segments_distance(segs, size):
    """Unsigned distance from every texel centre to the nearest segment, in texels."""
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32) + 0.5
    best = np.full((size, size), 1e9, np.float32)
    for (x0, y0), (x1, y1) in segs:
        lo_x, hi_x = int(max(min(x0, x1) - RANGE - 2, 0)), int(min(max(x0, x1) + RANGE + 2, size))
        lo_y, hi_y = int(max(min(y0, y1) - RANGE - 2, 0)), int(min(max(y0, y1) + RANGE + 2, size))
        if lo_x >= hi_x or lo_y >= hi_y:
            continue
        px = xx[lo_y:hi_y, lo_x:hi_x]
        py = yy[lo_y:hi_y, lo_x:hi_x]
        dx, dy = x1 - x0, y1 - y0
        t = np.clip(((px - x0) * dx + (py - y0) * dy) / max(dx * dx + dy * dy, 1e-9), 0, 1)
        d = np.hypot(px - (x0 + t * dx), py - (y0 + t * dy))
        best[lo_y:hi_y, lo_x:hi_x] = np.minimum(best[lo_y:hi_y, lo_x:hi_x], d)
    return best


def crack(rng):
    """A main fracture that wanders, forks and thins out, the way glaze crazes from one impact."""
    segs = []

    def walk(x, y, heading, length, depth):
        step = 3.0
        n = int(length / step)
        for i in range(n):
            heading += rng.normal(0, 0.22)
            nx, ny = x + math.cos(heading) * step, y + math.sin(heading) * step
            if not (6 < nx < SIZE - 6 and 6 < ny < SIZE - 6):
                return
            segs.append(((x, y), (nx, ny)))
            x, y = nx, ny
            if depth < 3 and rng.random() < 0.035:
                walk(x, y, heading + rng.choice([-1, 1]) * rng.uniform(0.5, 1.1), length * rng.uniform(0.25, 0.5), depth + 1)

    c = SIZE / 2
    walk(c, c, rng.uniform(0, math.tau), SIZE * 0.55, 0)
    walk(c, c, rng.uniform(0, math.tau), SIZE * 0.45, 0)
    walk(c, c, rng.uniform(0, math.tau), SIZE * 0.25, 1)
    return segs


def glyph():
    """Three strokes and a broken ring, cut with stencil bridges."""
    s = SIZE
    segs = []
    ring = []
    r = s * 0.30
    for i in range(64):
        a0, a1 = i / 64 * math.tau, (i + 1) / 64 * math.tau
        # bridges at four angles: the gaps a stencil needs to hold together
        if any(abs(((a0 + a1) / 2 - b + math.pi) % math.tau - math.pi) < 0.09 for b in (0.4, 2.0, 3.6, 5.2)):
            continue
        ring.append(((s / 2 + r * math.cos(a0), s / 2 + r * math.sin(a0)), (s / 2 + r * math.cos(a1), s / 2 + r * math.sin(a1))))
    segs += ring
    segs.append(((s * 0.5, s * 0.16), (s * 0.5, s * 0.44)))
    segs.append(((s * 0.5, s * 0.52), (s * 0.5, s * 0.84)))
    segs.append(((s * 0.34, s * 0.62), (s * 0.66, s * 0.62)))
    segs.append(((s * 0.30, s * 0.38), (s * 0.44, s * 0.30)))
    return segs


def build():
    rng = np.random.default_rng(7)
    r = 1.0 - np.clip(segments_distance(crack(rng), SIZE) / RANGE, 0, 1)
    # the glyph is painted, so its strokes are broad: shift the field by the stroke half-width
    g = 1.0 - np.clip((segments_distance(glyph(), SIZE) - 9.0) / RANGE + 0.5, 0, 1)
    img = np.zeros((SIZE, SIZE, 4), np.float32)
    img[..., 0] = r
    img[..., 1] = g
    img[..., 3] = 1.0
    return img


def save(path):
    import bpy

    img = build()
    im = bpy.data.images.new("marks", SIZE, SIZE, alpha=False, float_buffer=False)
    im.pixels.foreach_set(img[::-1].ravel())  # Blender rows run bottom-up
    im.filepath_raw = str(path)
    im.file_format = "PNG"
    im.save()
