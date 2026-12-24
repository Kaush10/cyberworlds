"""The bay of ribs, plain: a stand-in for the harbour from x 440 to 1,390 so the bake has what it shades and what
shades it. The harbour's own builder replaces it; its shapes and numbers are the design drawing's ("The bay of
ribs"), kept to the masses: the ribs, their heads and roof beams, the hollows behind them and the quay and ledges.

Blender axes: x east, y north, z up. `v` is metres out to sea (north) from the ribs' foot line, an arc open to the
sea; `u` is metres along that arc.
"""

import math

import numpy as np

from kit import emit

CX, R, YMID = 930.0, 1000.0, 150.0  # the foot line: centre x 930, north 1,150, radius 1,000
CY = YMID + R
X0, X1 = 440.0, 1390.0
U0, U1 = math.asin((X0 - CX) / R) * R, math.asin((X1 - CX) / R) * R
QUAY = 2.2
TIERS = [(-1.5, QUAY, 8.0), (-7.5, 8.0, 14.0), (-14.0, 14.0, 20.5)]  # (v, from z, to z): the quay and three ledges
FV = np.array([(0, 0), (.05, -.045), (.12, -.10), (.22, -.145), (.35, -.17), (.48, -.16), (.6, -.115), (.72, -.045),
               (.84, .065), (.93, .165), (1.0, .26)])  # a rib's face: falls back by .17 of its height, curls .26 out


def P(u, v, z):
    a = u / R
    r = R - v
    return (CX + r * math.sin(a), CY - r * math.cos(a), z)


def yfoot(u):
    return CY - R * math.cos(u / R)


def front(t):
    return sum(float(np.interp(min(max(t + d, 0), 1), FV[:, 0], FV[:, 1])) for d in (-.04, -.02, 0, .02, .04)) / 5


def facing(V, F, refs):
    """Turns each face to look along its ref (the bake lights a face on the side it looks to)."""
    V = np.asarray(V, float)
    out = []
    for f, r in zip(F, refs):
        p = V[list(f)]
        n = np.zeros(3)
        for a in range(1, len(f) - 1):
            n += np.cross(p[a] - p[0], p[a + 1] - p[0])
        out.append(tuple(f) if np.dot(n, r) >= 0 else tuple(reversed(f)))
    return out


def seaward(c):
    """Out of the bay toward the open sea at c: toward the foot line's centre."""
    d = np.array((CX - c[0], CY - c[1], 0.0))
    return d / (np.linalg.norm(d) + 1e-9)


def loft(g, mat, rings, caps=True):
    """A closed tube through its rings, every face turned outward from the tube's own axis."""
    m = len(rings[0])
    V = [p for r in rings for p in r]
    C = [np.mean(np.asarray(r, float), 0) for r in rings]
    F, refs = [], []
    for i in range(len(rings) - 1):
        for k in range(m):
            k1 = (k + 1) % m
            f = (i * m + k, i * m + k1, (i + 1) * m + k1, (i + 1) * m + k)
            F.append(f)
            refs.append(np.mean(np.asarray([V[j] for j in f], float), 0) - (C[i] + C[i + 1]) / 2)
    if caps:
        F += [tuple(range(m - 1, -1, -1)), tuple((len(rings) - 1) * m + k for k in range(m))]
        refs += [C[0] - C[1], C[-1] - C[-2]]
    emit(g, mat, V, facing(V, F, refs))


def block(g, mat, u, v, z, su, sv, sz):
    c = [P(u + du, v + dv, z + dz) for dz in (0, sz) for du, dv in ((-su / 2, -sv / 2), (su / 2, -sv / 2), (su / 2, sv / 2), (-su / 2, sv / 2))]
    emit(g, mat, c, [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])


def build(g, lean_deg):
    """Emits the bay into group g, made for the ring resting on it at lean_deg. Returns the rib heads (u, v, h)."""
    tan = math.tan(math.radians(lean_deg))
    cot = 1 / tan

    def H(u):  # the height of a rib's head, just under the glass
        return (yfoot(u) * cot - 10) / (1 - 0.26 * cot)

    heads = []
    for u0 in np.arange(U0 + 30, U1 - 20, 62.0):
        h = H(u0)
        rings = []
        for j in range(25):
            t = j / 24
            z = 1.0 + (h - 1.0) * t
            vf = h * front(t) + (7.0 * (1 - t / .08) ** 2 if t < .08 else 0)
            w = 11.5 - 3.0 * t + 9.0 * math.exp(-t / .07) + 3.5 * max(0, (t - .8) / .2) ** 2
            vb = min(max(vf - (46 - 26 * t), (z + 9) * tan - yfoot(u0)), vf - 7.0)
            wb, ch = w * .72, 1.6
            rings.append([P(u0 - w + ch, vf, z), P(u0 + w - ch, vf, z), P(u0 + w, vf - ch, z), P(u0 + wb, vb, z),
                          P(u0 - wb, vb, z), P(u0 - w, vf - ch, z)])
        loft(g, "stone", rings)
        vt = h * .26
        block(g, "metal", u0, vt - 9, h - 9, 19, 17, 7)
        block(g, "metal", u0, vt - 3, h - 2, 15, 19, 6)
        block(g, "metal", u0, vt + 5, h - 12, 10, 9, 8)
        heads.append((u0, vt, h))

    # the hollows behind the ribs: back walls that follow the glass up and over, with long level ribs of iron
    us = np.arange(U0, U1 + .1, 8.0)
    rows = []
    for u in us:
        h = H(u)
        row = []
        for j in range(17):
            t = j / 16
            z = 18 + (h + 2 - 18) * t
            vf = h * front(min((z - 1) / (h - 1), 1))
            vb = min(max(vf - (40 - 14 * (z - 1) / (h - 1)), (z + 7) * tan - yfoot(u)), vf - 9)
            row.append(P(u, vb, z))
        rows.append(row)
    m = 17
    V = [p for r in rows for p in r]
    F = [(i * m + k, i * m + k + 1, (i + 1) * m + k + 1, (i + 1) * m + k) for i in range(len(us) - 1) for k in range(m - 1)]
    emit(g, "hollow", V, facing(V, F, [seaward(np.mean([V[j] for j in f], 0)) for f in F]))
    for z0 in np.arange(.2, .98, .17):
        ring = []
        for u in us:
            h = H(u)
            z = 18 + (h + 2 - 18) * z0
            tt = (z - 1) / (h - 1)
            vf = h * front(min(tt, 1))
            vb = min(max(vf - (40 - 14 * tt), (z + 7) * tan - yfoot(u)), vf - 9)
            ring.append([P(u, vb - 1, z - 1), P(u, vb + 2.2, z - 1), P(u, vb + 2.2, z + 1), P(u, vb - 1, z + 1)])
        loft(g, "metal", ring)

    # the quay and the three ledges, set back 6 m each, with concave faces
    us = list(np.arange(U0, U1 + .1, 6.0))
    rows = []
    for u in us:
        row = [(15.5, -9), (15.3, QUAY - 1.1), (15.9, QUAY - 1.0), (15.8, QUAY)]
        for v, z0, z1 in TIERS:
            row += [(v + 2.2, z0), (v + 1.3, z0 + (z1 - z0) * .3), (v + .5, z0 + (z1 - z0) * .75), (v + .5, z1 - .8),
                    (v + 1.3, z1 - .7), (v + 1.2, z1)]
        row.append((-46, 20.5))
        rows.append([P(u, v, z) for v, z in row])
    m = len(rows[0])
    V = [p for r in rows for p in r]
    F = [(i * m + k, i * m + k + 1, (i + 1) * m + k + 1, (i + 1) * m + k) for i in range(len(us) - 1) for k in range(m - 1)]
    emit(g, "stone", V, facing(V, F, [seaward(np.mean([V[j] for j in f], 0)) + np.array((0, 0, 1.0)) for f in F]))
    # the two ends of the terraces, closed down to the sea floor, each looking out along the shore
    for u, prof, sgn in ((us[0], rows[0], -1), (us[-1], rows[-1], 1)):
        poly = list(prof) + [P(u, -46, -9)]
        a = u / R
        emit(g, "stone", poly, facing(poly, [tuple(range(len(poly)))], [sgn * np.array((math.cos(a), math.sin(a), 0.0))]))

    # roof beams: from every head out under the glass, up the ring's slope, broken off at different lengths
    sn, cs = math.sin(math.radians(lean_deg)), math.cos(math.radians(lean_deg))
    nr = np.array((0.0, cs, -sn))
    for i, (u, vt, h) in enumerate(heads):
        L = [150, 95, 210, 120, 175, 80, 230, 140][i % 8]
        a = u / R
        p0 = np.array(P(u, vt - 6, h + 3))
        d = np.array((-math.sin(a) * .35, sn, cs))
        d /= np.linalg.norm(d)
        p1 = p0 + d * L
        side = np.cross(d, nr)
        side /= np.linalg.norm(side)
        c = [p + side * a_ + nr * b_ for p, k in ((p0, 1), (p1, .45)) for a_, b_ in ((-1, -1), (1, -1), (1, 5 * k), (-1, 5 * k))]
        emit(g, "metal", c, [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (0, 3, 2, 1), (4, 5, 6, 7)])
    return heads
