"""The tide-readers' script, as 2D strokes, shared by every model that carries an inscription.

The tide-readers measured the sky by its reflection, so each sign is written twice about its own waterline: the sky
above in whole strokes, and below the same strokes mirrored, foreshortened as the sea foreshortens them and scattered
into glints as ripples break them. A few signs are the other way round, glinting in the sky and whole only in the water.

The marks are cut with a burin, so every arc swells in its middle and tapers off at its ends; a crescent is an arc
that swells a great deal. There are no straight strokes and no closed rings, so no sign can pass for a letter.

A sign lives in a unit cell: u across from -0.5 to 0.5, v up from its waterline at 0 to the top of the sky at 1.
Strokes come out as polylines of (u, v, half-width) and dots as (u, v, radius), in cell units.
"""

import math

SQUASH = 0.55  # a reflection stands this much as tall as its sky
GLINT = 0.15  # spacing of the glints a reflection breaks into, in cell units
STROKE = 0.085  # half-width of a cut at its fullest
DOT = 0.085


def arc(cu, cv, r, a0, a1, swell=1.0):
    """An arc anticlockwise from a0 to a1 degrees about (cu, cv). `swell` above 1 makes a crescent."""
    return ("arc", cu, cv, r, a0, a1, swell)


def dot(cu, cv, scale=1.0):
    return ("dot", cu, cv, DOT * scale)


# Fourteen signs: shallow caps and bowls for sun and horizon, crescents for the moon's phases, dots for stars.
SIGNS = (
    {"sky": [arc(0.0, 0.05, 0.42, 38, 142)]},
    {"sky": [arc(0.0, 0.5, 0.3, 35, 145, 1.5)]},
    {"sky": [arc(0.0, 0.78, 0.3, 215, 325, 1.5)]},
    {"sky": [dot(-0.3, 0.3), dot(0.0, 0.62), dot(0.3, 0.42)]},
    {"sky": [dot(-0.2, 0.32), dot(0.2, 0.78)]},
    {"sky": [arc(-0.1, 0.1, 0.32, 40, 140), dot(0.33, 0.24)]},
    {"sky": [arc(-0.2, 0.0, 0.2, 35, 145), arc(0.18, 0.4, 0.24, 35, 145)]},
    {"sky": [arc(0.0, 0.9, 0.4, 222, 318)]},
    {"sky": [arc(0.0, 0.02, 0.45, 48, 132), arc(0.16, 0.42, 0.2, 50, 130)]},
    {"sky": [arc(0.0, 0.05, 0.42, 38, 142)], "sunk": True},
    {"sky": [dot(-0.28, 0.66, 0.8), dot(0.24, 0.3, 1.2)], "sunk": True},
    {"sky": [arc(-0.05, 0.22, 0.34, 25, 120), dot(0.26, 0.4)]},
    {"sky": [arc(-0.18, 0.72, 0.17, 20, 160, 1.7), arc(0.2, 0.5, 0.18, 200, 340, 1.7)]},
    {"sky": [arc(-0.2, 0.86, 0.18, 210, 330, 1.5), arc(0.16, 0.08, 0.27, 40, 140)]},
)


def _arc(cu, cv, r, a0, a1, swell):
    n = max(4, int(math.ceil(abs(a1 - a0) / 16.0)) + 1)
    out = []
    for k in range(n):
        t = k / (n - 1)
        a = math.radians(a0 + (a1 - a0) * t)
        out.append((cu + r * math.cos(a), cv + r * math.sin(a), STROKE * (0.35 + 0.65 * swell * math.sin(math.pi * t) ** 0.7)))
    return out


def _glints(points):
    """Dots spaced along a polyline, as ripples scatter a reflection into points of light."""
    steps = list(zip(points, points[1:]))
    total = sum(math.dist(a[:2], b[:2]) for a, b in steps)
    count = max(2, round(total / GLINT))
    out, walked, k = [], 0.0, 0
    for a, b in steps:
        seg = math.dist(a[:2], b[:2])
        while k < count and (k + 0.5) * total / count <= walked + seg:
            f = ((k + 0.5) * total / count - walked) / seg
            out.append((a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, DOT * 0.55))
            k += 1
        walked += seg
    return out


def _mirror(points):
    return [(u, -v * SQUASH, w) for u, v, w in points]


def glyph(index):
    """One sign's strokes: (polylines, dots)."""
    sign = SIGNS[index]
    lines, dots = [], []
    for stroke in sign["sky"]:
        if stroke[0] == "dot":
            _, u, v, r = stroke
            sky, sea = (u, v, r), (u, -v * SQUASH, r * 0.75)
            if sign.get("sunk"):
                sky, sea = (u, v, r * 0.6), (u, -v * SQUASH, r)
            dots += [sky, sea]
            continue
        pts = _arc(*stroke[1:])
        if sign.get("sunk"):
            lines.append(_mirror(pts))
            dots += _glints(pts)
        else:
            lines.append(pts)
            dots += _glints(_mirror(pts))
    return lines, dots


def line(rng, width, pitch, words=(3, 5)):
    """A line of signs filling `width`, centred on 0: [(u, sign)]. Words are parted by half a pitch, the last one cut
    short to fit, and no sign stands next to itself."""
    placed, at, last = [], 0.0, None
    while True:
        room = int((width - at) / pitch + 1e-6)
        if room < (2 if placed else 1):
            break
        for _ in range(min(rng.randint(*words), room)):
            pick = rng.randrange(len(SIGNS))
            while pick == last:
                pick = rng.randrange(len(SIGNS))
            placed.append((at, pick))
            at += pitch
            last = pick
        at += 0.5 * pitch
    shift = (placed[-1][0] + placed[0][0]) / 2
    return [(u - shift, sign) for u, sign in placed]


def worn(rng, lines, dots, amount):
    """What the sea has left of a sign: each stroke and dot gone with probability `amount`."""
    return [p for p in lines if rng.random() >= amount], [d for d in dots if rng.random() >= amount]
