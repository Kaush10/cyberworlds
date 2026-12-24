"""The bay of ribs: World I's harbour under the leaning ring. Blender axes: x east, y north, z up; sea level 0.

build() lays out the bay as mesh groups named by material, plus its lamps. ring(lean) lays out the ring's stand-in
(slatted glass with the tear, mullions, rim) at a lean from upright; the ring itself is drawn elsewhere, this one only
casts shadow in the bake and stands in for it in stills. stage() puts either into a Cycles scene.
"""

import math
import random
from pathlib import Path

import numpy as np
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[3]
SKY = ROOT / "tmp" / "sky" / "belfast_sunset_puresky.hdr"
LEAN = 50.0
TAN = math.tan(math.radians(LEAN))
COT = 1 / TAN  # the glass at the lean: z = y * COT

# ------------------------------------------------ the bay: a concave arc, the foot line of the ribs
CX, R, YMID = 930.0, 1000.0, 150.0
CY = YMID + R
X0, X1 = 440.0, 1390.0
A0, A1 = math.asin((X0 - CX) / R), math.asin((X1 - CX) / R)
U0, U1 = A0 * R, A1 * R
XC = 1290.0  # the landing
UC = math.asin((XC - CX) / R) * R
QUAY = 2.2
TIERS = [(-1.5, QUAY, 8.0), (-7.5, 8.0, 14.0), (-14.0, 14.0, 20.5)]
FV = np.array([(0, 0), (.05, -.045), (.12, -.10), (.22, -.145), (.35, -.17), (.48, -.16), (.6, -.115), (.72, -.045), (.84, .065), (.93, .165), (1.0, .26)])
ROOF = [150, 95, 210, 120, 175, 80, 230, 140]  # how far each roof beam runs up the glass before it ends broken


def ang(u):
    return u / R


def P(a, v, z):
    """a: angle along the arc (0 at the middle), v: metres out to sea from the foot line, z up."""
    r = R - v
    return (CX + r * math.sin(a), CY - r * math.cos(a), z)


def yfoot(u):
    return CY - R * math.cos(ang(u))


def H(u):
    """Height of a rib's head, just under the glass."""
    return (yfoot(u) * COT - 10) / (1 - 0.26 * COT)


def front(t):
    return float(np.interp(t, FV[:, 0], FV[:, 1]))


def smooth_front(t):
    return sum(front(min(max(t + d, 0), 1)) for d in (-.04, -.02, 0, .02, .04)) / 5


FINS = [float(u) for u in np.arange(U0 + 30, U1 - 20, 62.0)]

PIPES = [(UC - 25, UC + 89, -4.0, 10.4, 1.1), (UC - 212, UC - 128, -4.0, 9.9, .7), (UC - 520, UC - 430, -4.0, 10.4, 1.1)]  # u from, to, v, z, radius


class Bay:
    def __init__(self):
        self.groups = {}
        self.lamps = []
        self.rods = []
        self.rng = random.Random(5)

    def emit(self, name, V, F):
        v, f = self.groups.setdefault(name, ([], []))
        n = len(v)
        v.extend(V)
        f.extend(tuple(i + n for i in q) for q in F)

    def loft(self, name, rings, caps=True):
        m = len(rings[0])
        V = [p for r in rings for p in r]
        F = [(i * m + k, i * m + (k + 1) % m, (i + 1) * m + (k + 1) % m, (i + 1) * m + k) for i in range(len(rings) - 1) for k in range(m)]
        if caps:
            F += [tuple(range(m - 1, -1, -1)), tuple((len(rings) - 1) * m + k for k in range(m))]
        self.emit(name, V, F)

    def box(self, name, u, v, z, su, sv, sz, yaw=0.0):
        c = []
        for dz in (0, sz):
            for du, dv in ((-su / 2, -sv / 2), (su / 2, -sv / 2), (su / 2, sv / 2), (-su / 2, sv / 2)):
                du, dv = du * math.cos(yaw) - dv * math.sin(yaw), du * math.sin(yaw) + dv * math.cos(yaw)
                c.append(P(ang(u + du), v + dv, z + dz))
        self.emit(name, c, [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])

    # ------------------------------------------------ ribs
    def rib(self, u0):
        h = H(u0)
        rings = []
        for j in range(41):
            t = j / 40
            z = 1.0 + (h - 1.0) * t
            vf = h * smooth_front(t) + (7.0 * (1 - t / .08) ** 2 if t < .08 else 0)
            flare = 9.0 * math.exp(-t / .07) + 3.5 * max(0, (t - .8) / .2) ** 2
            w = 11.5 - 3.0 * t + flare
            glass_v = (z + 9) * TAN - yfoot(u0)  # the glass above this height, 9 m clear
            vb = min(max(vf - (46 - 26 * t), glass_v), vf - 7.0)
            wb, ch = w * .72, 1.6
            rings.append([P(ang(u0 - w + ch), vf, z), P(ang(u0 + w - ch), vf, z), P(ang(u0 + w), vf - ch, z),
                          P(ang(u0 + wb), vb, z), P(ang(u0 - wb), vb, z), P(ang(u0 - w), vf - ch, z)])
        self.loft("wall", rings)
        # the head: an iron collar round the rib's top and two heavy cheeks that clamp the roof beam between them
        vt = h * .26
        self.box("iron", u0, vt - 4, h - 15, 25, 15, 8)
        for k in (-1, 1):
            self.box("iron", u0 + k * 5.6, vt + 1.5, h - 16, 7.6, 14, 20)
        for t in np.arange(.14, .97, .07):  # clamps over the face's edges; its middle 10 m stay smooth, to run up
            z = 1 + (h - 1) * t
            half = 11.75 - 3 * t
            for s in (-1, 1):
                self.box("wall", u0 + s * (half + 5) / 2, h * smooth_front(t) - .7, z, half - 5, 2.0, .9)
        self.roof_beam(u0, vt, h)

    def roof_beam(self, u, vt, h):
        """From between the head's cheeks out under the glass, ending broken. It hangs in them, and turns with the ring
        so that it always lies along the glass: `rods` holds the points they turn about."""
        sn, cs = math.sin(math.radians(LEAN)), math.cos(math.radians(LEAN))
        a = ang(u)
        nr = Vector((0.0, cs, -sn))
        p0 = Vector(P(a, vt - 2, h))
        d = (Vector((0, sn, cs)) + Vector((-math.sin(a) * .35, 0, 0))).normalized()
        side = d.cross(nr).normalized()
        L = ROOF[FINS.index(u) % len(ROOF)]
        self.loft("rod", [[tuple(p0 + d * s + side * x * w + nr * y * w) for x, y in ((-1.3, -1), (1.3, -1), (1.3, 4.5), (-1.3, 4.5))] for s, w in ((-7, 1), (L * .55, .8), (L, .5))])
        self.rods.append(tuple(p0))

    # ------------------------------------------------ the hollow behind the ribs
    def hollow(self):
        us = np.arange(U0, U1 + .1, 6.0)

        def back(u, z0):
            h = H(u)
            z = 18 + (h + 2 - 18) * z0
            tt = (z - 1) / (h - 1)
            vf = h * smooth_front(min(tt, 1))
            return min(max(vf - (40 - 14 * tt), (z + 7) * TAN - yfoot(u)), vf - 9), z

        rows = []
        for u in us:
            row = []
            for j in range(33):
                vb, z = back(u, j / 32)
                row.append(P(ang(u), vb, z))
            rows.append(row)
        m = 33
        self.emit("hollow", [p for r in rows for p in r], [(i * m + k, i * m + k + 1, (i + 1) * m + k + 1, (i + 1) * m + k) for i in range(len(us) - 1) for k in range(m - 1)])
        for z0 in np.arange(.2, .98, .085):  # long level ribs in the hollow
            ring = []
            for u in us:
                vb, z = back(u, z0)
                ring.append([P(ang(u), vb - 1, z - 1), P(ang(u), vb + 2.2, z - 1), P(ang(u), vb + 2.2, z + 1), P(ang(u), vb - 1, z + 1)])
            self.loft("iron", ring)

    # ------------------------------------------------ ledges, quay
    @staticmethod
    def quay_v(u):
        """How far the quay reaches: plain, with a broad angled landing where you stand and small piers beyond."""
        v = 15.0
        for c, w, d in ((UC + 18, 46, 46), (UC - 92, 15, 26), (UC - 190, 13, 22), (UC - 330, 16, 28), (UC - 500, 14, 22)):
            v = max(v, 15 + d * min(max((w - abs(u - c)) / 9, 0), 1))
        return v

    def terraces(self):
        us = list(np.arange(U0, U1 + .1, 3.0))
        rows = []
        for u in us:
            q = self.quay_v(u)
            row = [(q + .5, -9), (q + .3, QUAY - 1.1), (q + .9, QUAY - 1.0), (q + .8, QUAY)]
            for v, z0, z1 in TIERS:
                row += [(v + 2.2, z0), (v + 1.3, z0 + (z1 - z0) * .3), (v + .5, z0 + (z1 - z0) * .75), (v + .5, z1 - .8), (v + 1.3, z1 - .7), (v + 1.2, z1)]
            row.append((-46, 20.5))
            rows.append([P(ang(u), v, z) for v, z in row])
        m = len(rows[0])
        V = [p for r in rows for p in r]
        F = [(i * m + k, i * m + k + 1, (i + 1) * m + k + 1, (i + 1) * m + k) for i in range(len(us) - 1) for k in range(m - 1)]
        self.emit("paving", V, [f for n, f in enumerate(F) if n % (m - 1) == 3])
        self.emit("wall", V, [f for n, f in enumerate(F) if n % (m - 1) != 3])
        rng = self.rng
        for u in np.arange(UC - 60, U1, 3.4):
            for v in np.arange(16, self.quay_v(u) - .5, 3.4):
                if rng.random() < .96:
                    self.box("paving", u + (1.7 if int(v) % 2 else 0), v, QUAY - .05, 3.3, 3.3, .12 + rng.uniform(0, .05))
        for i, (a, b) in enumerate(zip(FINS[:-1], FINS[1:])):  # ramps between ledges
            if i % 2:
                continue
            v, z0, z1 = TIERS[i // 2 % 2]
            mid = (a + b) / 2
            pts = [(mid - 12, z0), (mid + 12, z1)]
            V = [P(ang(uu), v + dv, zz) for uu, zz in pts for dv in (5.0, .4)] + [P(ang(uu), v + dv, z0 - .2) for uu, zz in pts for dv in (5.0, .4)]
            self.emit("wall", V, [(0, 1, 3, 2), (0, 2, 6, 4), (4, 5, 1, 0), (2, 3, 7, 6)])

    # ------------------------------------------------ where people live
    def turned(self, name, at, axes, profile, n=20):
        """A round thing: (radius, height) steps about an axis. at: (u, v, z); axes: two across, one along, in (u, v, z)."""
        x, y, w = axes
        rings = []
        for r, h in profile:
            ring = []
            for k in range(n):
                c, s = r * math.cos(math.tau * k / n), r * math.sin(math.tau * k / n)
                d = [x[i] * c + y[i] * s + w[i] * h for i in range(3)]
                ring.append(P(ang(at[0] + d[0]), at[1] + d[1], at[2] + d[2]))
            rings.append(ring)
        self.loft(name, rings)

    def door(self, u, v, z, w, hh, lit, back=.6):
        """Wider than tall, for a body lying across its stilts: a thick iron lip, a leaf that rolls aside along a track,
        and three deep holes to take the stilts' tips. `back`: how far the lip reaches into the wall."""
        n = 64

        def oval(sx, sz, dv):
            out = []
            for k in range(n):
                a = math.tau * k / n
                c, s = math.cos(a), math.sin(a)
                x, y = math.copysign(abs(c) ** .55, c), math.copysign(abs(s) ** .55, s)
                out.append(P(ang(u + x * w * sx), v + dv, z + hh * .5 + y * hh * sz))
            return out

        self.loft("iron", [oval(.58, .6, -back), oval(.58, .6, .1), oval(.565, .58, .32), oval(.53, .535, .9), oval(.505, .505, .9), oval(.5, .5, .75), oval(.5, .5, -.5)], caps=False)
        leaf = [oval(.5, .5, -.5), oval(.46, .455, -.42), oval(.45, .44, -.42), oval(.44, .43, -.34)]
        self.loft("leaf", leaf, caps=False)
        self.emit("leaf", leaf[-1], [tuple(range(n))])
        for dx, dz in ((0, .22), (-.11, -.05), (.11, -.05)):
            r, at = hh * .075, (u + dx * w, v - .34, z + hh * (.5 + dz))
            self.turned("iron", at, ((1, 0, 0), (0, 0, 1), (0, 1, 0)), [(r * 1.45, 0), (r * 1.38, .09), (r * 1.08, .13), (r, .1), (r * .97, .02)], 18)
            c = [P(ang(at[0] + math.cos(math.tau * k / 18) * r * .98), at[1] + .03, at[2] + math.sin(math.tau * k / 18) * r * .98) for k in range(18)]
            self.emit("dark", c, [tuple(range(18))])
        self.box("iron", u + w * .35, v + 1.1, z - .3, w * 1.9, .3, .12)  # the track it rolls on
        if lit:
            self.box("slit", u + w * .47, v - .1, z + hh * .27, .16, .3, hh * .46)

    def lamp(self, u, v, z, h=2.6, r=.34, on=True):
        """Glass in a round frame on a post. The engine draws and raises them; the bake needs only their light."""
        self.lamps.append((P(ang(u), v, z), h + r * .7, r, on))

    def free(self, k, u, half):
        """The place nearest u on ledge k with `half` metres clear on both sides, or None: not in a rib's foot, a ramp, a
        pipe or another door."""
        for step in range(29):
            for s in (step, -step):
                if all(u + s + half < a or u + s - half > b for a, b in self.taken[k]):
                    return u + s
        return None

    def homes(self):
        rng = self.rng
        self.taken = [[(f - r, f + r) for f in FINS] for r in (19, 16, 14)]
        for i, (a, b) in enumerate(zip(FINS[:-1], FINS[1:])):
            if i % 2 == 0:
                self.taken[i // 2 % 2].append(((a + b) / 2 - 13, (a + b) / 2 + 13))
        self.taken[1] += [(p[0] - 2, p[1] + 2) for p in PIPES]
        for u in FINS:
            lit = rng.random() < .55
            self.door(u - 1, 7.4, QUAY + .3, 11, 5.4, lit or abs(u - UC) < 140)
            for s in (-1, 1):
                if rng.random() < .7:
                    self.lamp(u + s * rng.uniform(9, 14), 9.5, QUAY)
        for a, b in zip(FINS[:-1], FINS[1:]):  # homes between the ribs, in knots, with long dark stretches
            life = rng.random()
            for k, (v, z0, z1) in enumerate(TIERS):
                if life < .22:
                    continue
                for _ in range(rng.choice((0, 1, 1, 2))):
                    u = rng.uniform(a + 14, b - 14)
                    w, lit, knot = rng.uniform(4.6, 7), rng.random() < .5, [rng.uniform(-7, 7) for _ in range(rng.choice((1, 2, 2, 3)))]
                    u = self.free(k, u, w * .6 + .5)
                    if u is None:
                        continue
                    self.taken[k].append((u - w * .6, u + w * .6))
                    self.door(u, v + 2.9, z0 + .2, w, 3.0, lit, back=2.4)
                    for du in knot:
                        self.lamp(u + du, v + 4.2 if k else 9, z0, 2.0, .28)
                for _ in range(rng.choice((0, 1, 2))):
                    self.lamp(rng.uniform(a + 8, b - 8), v + .2, z1, 1.6, .26)
        for u in np.arange(U0, UC + 40, 47):
            if rng.random() < .5:
                self.lamp(u, 13, QUAY, 3.2, .34)

    def pipe(self, u0, u1, v, z, r, saddles=12.0):
        """Along a ledge, on iron saddles, with a collar at each joint; its ends turn down into the stone."""
        us = np.arange(u0, u1 + .1, 3.0)
        rings = [[P(ang(u), v + r * math.cos(q), z + r * math.sin(q)) for q in np.linspace(0, math.tau, 21)[:-1]] for u in us]
        self.loft("iron", rings)
        for u in np.arange(u0 + 1.5, u1, saddles / 2):
            self.turned("iron", (u, v, z), ((0, 1, 0), (0, 0, 1), (1, 0, 0)), [(r, -.22), (r * 1.17, -.2), (r * 1.17, .2), (r, .22)])
        for u in np.arange(u0 + 4, u1, saddles):
            self.box("iron", u, v, z - r * 1.55, 1.0, r * 1.7, r * 1.1)
            self.turned("iron", (u, v, z), ((0, 1, 0), (0, 0, 1), (1, 0, 0)), [(r, -.42), (r * 1.1, -.4), (r * 1.1, .4), (r, .42)])
        for u in (u0, u1 - (u1 - u0) % 3.0):
            self.turned("iron", (u, v, z - r * 1.6), ((1, 0, 0), (0, 1, 0), (0, 0, 1)), [(r * 1.25, 0), (r * 1.25, r * 2.75), (r * .9, r * 3.0)])

    def landing(self):
        """Pipes along the second ledge where people live, bollards, moored craft, seats."""
        for args in PIPES:
            self.pipe(*args)
        self.pipe(UC - 25, UC + 89, -2.2, 9.2, .32, 9.0)
        for args in ((UC - 47, 48, 17, .1), (UC - 118, 34, 14, -.2), (UC - 140, 30, 12, .3), (UC - 215, 34, 15, .1), (UC - 420, 150, 20, .6)):
            self.craft(*args)
        for du, dv in ((-17, 52), (-22, 40), (-13, 60)):
            self.turned("iron", (UC + du, dv, QUAY), ((1, 0, 0), (0, 1, 0), (0, 0, 1)), [(.75, 0), (.72, .12), (.46, .2), (.44, .95), (.68, 1.02), (.74, 1.1), (.74, 1.28), (.66, 1.35)])
        self.line((UC - 17, 52, QUAY + .8), (UC - 39.2, 48.9, .95), 1.1)
        self.line((UC - 22, 40, QUAY + .8), (UC - 40.5, 47.6, .95), 1.5)
        for du, v in ((-8, 30), (-21, 25), (34, 23), (41, 24), (48, 23.4), (55, 24), (37, 37), (44, 38), (51, 37.4), (33, 50), (40, 51), (47, 50.4)):
            assert v + 3 < self.quay_v(UC + du), "a seat over the water"
            self.seat(UC + du, v)

    def line(self, a, b, sag, r=.055):
        """A mooring line hanging between two points."""
        rings = []
        for j in range(17):
            t = j / 16
            c = [a[i] + (b[i] - a[i]) * t for i in range(3)]
            c[2] -= sag * 4 * t * (1 - t)
            rings.append([P(ang(c[0] + r * math.cos(q) * .7), c[1] + r * math.cos(q) * .7, c[2] + r * math.sin(q)) for q in np.linspace(0, math.tau, 7)[:-1]])
        self.loft("iron", rings)

    def craft(self, u, v, L, yaw, z=.25):
        """A long low hull drawn to a raked point at both ends, with a lipped well a body can lie in."""
        c0, s0 = math.cos(yaw), math.sin(yaw)

        def pt(x, y, h):
            return P(ang(u + x * c0 - y * s0), v + x * s0 + y * c0, z + h)

        def half(t):
            return .115 * L * max(1 - abs(t) ** 2.3, 0) ** .95 + .03

        def deck(t):
            return .034 * L * max(1 - t * t, 0) ** .7 + .034 * L * abs(t) ** 3

        hull = []
        for j in range(49):
            t = math.sin((j / 48 - .5) * math.pi)
            w, dk, keel = half(t), deck(t), .05 * L * max(1 - t * t, 0) ** .6 + .02
            rake = 1 - .1 * abs(t) ** 3  # the stem leans out over the water
            sec = [(w * .985, dk - .16, 1), (w, dk - .1, 1), (w, dk, 1), (w * .95, dk + .05, 1), (w * .5, dk + .12, 1), (0, dk + .15, 1), (-w * .5, dk + .12, 1), (-w * .95, dk + .05, 1), (-w, dk, 1), (-w, dk - .1, 1), (-w * .985, dk - .16, 1),
                   (-w * .8, dk * .35 - .1, rake + (1 - rake) * .4), (-w * .58, -keel * .5, rake), (-w * .3, -keel * .9, rake), (0, -keel, rake), (w * .3, -keel * .9, rake), (w * .58, -keel * .5, rake), (w * .8, dk * .35 - .1, rake + (1 - rake) * .4)]
            hull.append([pt(t * L / 2 * k, y, h) for y, h, k in sec])
        self.loft("craft", hull)
        well = []
        for sx, up in ((1.0, .02), (1.0, .4), (.98, .45), (.92, .45), (.9, .4), (.87, .17)):
            well.append([pt(math.cos(math.tau * k / 40) * L * .17 * sx, math.sin(math.tau * k / 40) * L * .068 * sx, deck(0) + up) for k in range(40)])
        self.loft("iron", well, caps=False)
        self.emit("dark", well[-1], [tuple(range(40))])
        for t in (-.7, .7):  # a post at each end for the line
            x = t * L / 2
            self.loft("iron", [[pt(x + r * math.cos(q), r * math.sin(q), deck(t) + h) for q in np.linspace(0, math.tau, 13)[:-1]] for r, h in ((.11, 0), (.1, .5), (.17, .52), (.17, .6))])

    def seat(self, u, v, L=5.0, W=2.2, rise=22.0):
        """A wedge of worn stone, tilted, with a hollow the shape of a body. The lens aims at the southern sky, so the
        head lies to the sea at the high end and the foot towards the wall."""
        n, tilt = 48, math.tan(math.radians(rise))

        def edge(k, inset=0.0):
            a = math.tau * k / n
            c, s = math.cos(a), math.sin(a)
            return math.copysign(abs(c) ** .5, c) * (W * .5 - inset), math.copysign(abs(s) ** .5, s) * (L * .5 - inset)

        def top(y):
            return .34 + (y + L / 2) * tilt

        rings = [[(*edge(k), -.05) for k in range(n)]]
        for inset, down in ((0, .16), (.015, .08), (.05, .025), (.11, 0)):  # a worn round edge
            rings.append([(x, y, top(y) - down) for x, y in (edge(k, inset) for k in range(n))])
        for q in (.96, .9, .8, .66, .5, .3, .06):  # the hollow
            dip = .5 * (1 - (q / .98) ** 2) ** .75
            rings.append([(x, y, top(y) - dip) for x, y in ((math.cos(math.tau * k / n) * (W * .5 - .2) * q, math.sin(math.tau * k / n) * (L * .5 - .3) * q) for k in range(n))])
        self.loft("seat", [[P(ang(u + x), v + y, QUAY + .1 + z) for x, y, z in r] for r in rings])


def build():
    b = Bay()
    for u in FINS:
        b.rib(u)
    b.hollow()
    b.terraces()
    b.homes()
    b.landing()
    return b


# ------------------------------------------------ the ring's stand-in
R_IN, R_OUT, CZ = 1410.0, 1500.0, 500.0
GASH, GW = (600.0, 1420.0), 1900.0


def ring(lean=LEAN):
    """Slatted glass with the tear at the east rim, mullions, rim; about the axle along x at sea level."""
    b = Bay()
    sn, cs = math.sin(math.radians(lean)), math.cos(math.radians(lean))
    nr = (0.0, cs, -sn)

    def at(x, s, off=0.0):
        return (x, s * sn + nr[1] * off, s * cs + nr[2] * off)

    wr = random.Random(11)
    jag = [wr.uniform(-1, 1) for _ in range(400)]

    def wound(s):
        """The x where whole glass ends, going east, on the row at s; None if the row is whole."""
        lo, hi = GASH
        if not lo < s < hi:
            return None
        q = (s - lo) / (hi - lo)
        w = min(q / .28, (1 - q) / .72)
        return 1330 - GW * w ** .55 + 120 * jag[int(s / 32) % 400]

    for s0 in np.arange(-60.0, 1920.0, 32.0):
        sm = s0 + 14
        half = math.sqrt(max(R_IN ** 2 - (sm - CZ) ** 2, 0))
        xw = wound(sm)
        for x0 in np.arange(-1500.0, 1500.0, 300.0):
            a, bb = max(x0 + 3, -half), min(x0 + 297, half)
            if bb - a < 20:
                continue
            if xw is not None:
                if a > xw:
                    continue
                bb = min(bb, xw)
            q = math.radians(wr.gauss(0, 6))
            d, o = 16.4 * math.cos(q), 16.4 * math.sin(q)
            b.emit("lens", [at(a, sm - d, -o), at(bb, sm - d, -o), at(bb + (wr.uniform(-22, 6) if xw else 0), sm + d, o), at(a, sm + d, o)], [(0, 1, 2, 3)])
            e, dd = sm - d, -o
            b.emit("edge", [at(a, e - .8, dd + .8), at(bb, e - .8, dd + .8), at(bb, e + .8, dd + .8), at(a, e + .8, dd + .8),
                            at(a, e - .8, dd - .8), at(bb, e - .8, dd - .8), at(bb, e + .8, dd - .8), at(a, e + .8, dd - .8)],
                   [(0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (3, 2, 6, 7)])
    for xm in np.arange(-1200.0, 1201.0, 300.0):
        w = 7 if xm == 0 else 3
        st, sb = CZ + math.sqrt(R_IN ** 2 - xm ** 2), CZ - math.sqrt(R_IN ** 2 - xm ** 2)
        if xm == 1200:
            st = 640
        c = [at(xm + dx, s, o) for s in (sb, st) for dx, o in ((-w, 14), (w, 14), (w, -4), (-w, -4))]
        b.emit("mullion", c, [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (0, 3, 2, 1), (4, 5, 6, 7)])
    n = 420
    pr = [(R_IN, -45), (R_IN, 45), (R_IN + 25, 60), (R_OUT, 38), (R_OUT, -38), (R_IN + 25, -60)]
    for k in range(n):
        t0, t1 = math.tau * k / n, math.tau * (k + 1) / n
        for i in range(6):
            (r0, o0), (r1, o1) = pr[i], pr[(i + 1) % 6]
            p = [at(r * math.cos(t), CZ + r * math.sin(t), o) for r, o, t in ((r0, o0, t0), (r1, o1, t0), (r1, o1, t1), (r0, o0, t1))]
            if max(q[2] for q in p) > -80:
                b.emit("rim", p, [(0, 1, 2, 3)])
    return b
