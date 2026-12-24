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
from mathutils.geometry import tessellate_polygon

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
LEAK = UC - 12.0  # where the first pipe's joint has split


class Bay:
    def __init__(self):
        self.groups = {}
        self.lamps = []
        self.rods = []
        self.wear = {}  # group: {vertex: (x, y)}, read by the engine's shaders; what x and y mean is the group's own
        self.tracks = []  # where people walk: lines of (u, v) on the quay
        self.rng = random.Random(5)

    def emit(self, name, V, F, wear=None):
        v, f = self.groups.setdefault(name, ([], []))
        n = len(v)
        if wear:
            self.wear.setdefault(name, {}).update((n + i, w) for i, w in enumerate(wear))
        v.extend(V)
        f.extend(tuple(i + n for i in q) for q in F)

    def loft(self, name, rings, caps=True, wear=None):
        m = len(rings[0])
        V = [p for r in rings for p in r]
        F = [(i * m + k, i * m + (k + 1) % m, (i + 1) * m + (k + 1) % m, (i + 1) * m + k) for i in range(len(rings) - 1) for k in range(m)]
        if caps:
            F += [tuple(range(m - 1, -1, -1)), tuple((len(rings) - 1) * m + k for k in range(m))]
        self.emit(name, V, F, wear)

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

    def door(self, u, v, z, w, hh, lit, side, deep, back):
        """A mouth in a spur of stone, wider than tall, its jambs leaning as the ring and the people lean. Far in hangs a
        heavy iron plate that rolls aside; three stilts push it, and have worn three long gouges in it.
        side: which way it leans, -1 or 1; deep: from the spur's face to the plate; back: (depth at the foot, depth at the
        top, metres wider, metres higher) where the spur runs into the wall."""
        lean, top = hh * .4, w * .43

        def put(x, y, d):
            return P(ang(u + side * x), v + d, z + y)

        def ring(corners, ease, depths):
            """Corners from the sill's low side round, each eased by a short curve; depths at the foot and at the top."""
            out, high = [], max(y for _, y in corners)
            for i, c in enumerate(corners):
                c, a, b = (Vector(q) for q in (c, corners[i - 1], corners[(i + 1) % 4]))
                p, q = c + (a - c).normalized() * ease, c + (b - c).normalized() * ease
                for t in (0, .25, .5, .75, 1):
                    x, y = p * (1 - t) ** 2 + c * 2 * t * (1 - t) + q * t * t
                    out.append(put(x, y, depths[0] + (depths[1] - depths[0]) * max(y, 0) / high))
            return out

        def mouth(g, foot):
            return [(-w / 2 - g, foot), (w / 2 + g, foot), (lean + top + g, hh * 1.06 + g), (lean - top - g, hh * .94 + g)]

        def mass(g, up):
            return [(-w / 2 - 1.5 - g, -.6), (lean + top + 1.7 + g, -.6), (lean + top + .8 + g * .8, hh + .9 + up), (lean - top - 1.4 - g * .8, hh + .7 + up)]

        self.loft("wall", [ring(mass(back[2], back[3]), .5, back[:2]), ring(mass(.12, .12), .2, (.3, 0)), ring(mass(0, 0), .16, (.5, .15)), ring(mouth(.1, -.02), .3, (.5, .15)), ring(mouth(0, 0), .3, (.38, .02)),
                           ring(mouth(-.06, 0), .3, (-deep - .6, -deep - .6))], caps=False)
        gap = .3 if lit else -.15  # it stands open a hand on its low side
        slope = (lean - top + w / 2) / (hh * .94)
        jamb = lambda y, d: (-w / 2 + slope * y + d, y)
        plate = [jamb(-.05, gap), (w / 2 + .3, -.05), (lean + top + .5, hh * 1.2), jamb(hh * 1.2, gap)]
        k, holes, m = .35 + .65 * hh / 5, [], 15
        for cx, cy, half, r in ((-.16, .2, .25, .2), (.13, .43, .19, .17), (.05, .7, .14, .15)):
            cx, half, r = cx * w + lean * cy, half * w, r * k
            line = [(cx + half * t, cy * hh + half * (.17 * t - .1 * t * t)) for t in np.linspace(-1, 1, m)]
            rings, wear = [], []
            for q, d, worn in ((1.4, 0, 0), (1.18, .03, .7), (1.0, .015, 1), (.84, -.07, .9), (.6, -.16, .5), (.32, -.2, .2), (.08, -.21, .1)):
                loop = []
                for i, sg in [(i, 1) for i in range(m)] + [(i, -1) for i in range(m - 1, -1, -1)]:
                    (xa, ya), (xb, yb) = line[max(i - 1, 0)], line[min(i + 1, m - 1)]
                    L = math.hypot(xb - xa, yb - ya)
                    tx, ty = (xb - xa) / L, (yb - ya) / L
                    t = i / (m - 1)
                    f = (.4 + .6 * math.sin(math.pi * t ** .6)) * (1.25 - .7 * t)  # pushed hard at one end, running out at the other
                    e = q * r * .6 * (-1 if i == 0 else 1 if i == m - 1 else 0)
                    loop.append((line[i][0] - ty * sg * q * r * f + tx * e, line[i][1] + tx * sg * q * r * f + ty * e))
                rings.append([put(x, y, -deep + d * k) for x, y in loop])
                wear += [(0, worn)] * len(loop)
                if q == 1.4:
                    holes.append(loop)
            self.loft("leaf", rings, caps=False, wear=wear)
            self.emit("leaf", rings[-1], [tuple(range(2 * m))])
        flat = plate + [q for h in holes for q in h]
        tris = tessellate_polygon([[Vector((x, y, 0)) for x, y in loop] for loop in [plate] + holes])
        self.emit("leaf", [put(x, y, -deep) for x, y in flat], [tuple(t) for t in tris])
        lap = [jamb(hh * .86, gap), (w / 2 + .3, hh * .82), (lean + top + .5, hh * 1.2), jamb(hh * 1.2, gap)]  # a second plate over the first
        self.loft("leaf", [[put(x, y, -deep + d) for x, y in lap] for d in (-.02, .1)])
        if lit:
            self.emit("slit", [put(*jamb(y, d), -deep - .4) for y, d in ((0, -.15), (0, gap + .2), (hh, gap + .2), (hh, -.15))], [(0, 1, 2, 3)])
            self.loft("leaf", [[put(*jamb(y, gap + d), -deep + f) for d, f in ((0, 0), (.05, 0), (.05, -.38), (0, -.38))] for y in (0, hh)])
        self.box("iron", u + side * w * .06, v - deep + .3, z - .02, w * .96, .22, .07)  # the track it rolls on

    def lamp(self, u, v, z, h=2.6, r=.34, on=True):
        """The engine draws them, and raises them with the ring; the bake needs only their light."""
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
        self.taken[0].append((LEAK - 5, LEAK + 5))
        self.taken[1] += [(p[0] - 2, p[1] + 2) for p in PIPES]
        for u in FINS:
            lit = rng.random() < .55
            self.door(u - 1, 8.2, QUAY + .3, 10, 5.0, lit or abs(u - UC) < 140, rng.choice((-1, 1)), 2.2, (-7, -19, 3.2, 6.5))
            for s in (-1, 1):
                if rng.random() < .7:
                    self.lamp(u + s * rng.uniform(9, 14), 10.4, QUAY)
        for a, b in zip(FINS[:-1], FINS[1:]):  # homes between the ribs, in knots, with long dark stretches
            life = rng.random()
            for k, (v, z0, z1) in enumerate(TIERS):
                if life < .22:
                    continue
                for _ in range(rng.choice((0, 1, 1, 2))):
                    u = rng.uniform(a + 14, b - 14)
                    w, lit, knot = rng.uniform(4.6, 7), rng.random() < .5, [rng.uniform(-7, 7) for _ in range(rng.choice((1, 2, 2, 3)))]
                    u = self.free(k, u, w * .5 + 2.2)
                    if u is None:
                        continue
                    self.taken[k].append((u - w * .5 - 2, u + w * .5 + 2))
                    self.door(u, v + 3.7, z0 + .2, w, 3.0, lit, rng.choice((-1, 1)), 1.3, (-3.8, -4.8, .7, 1.1))
                    for du in knot:
                        self.lamp(u + du, v + 5.3 if k else 9, z0, 2.0, .28)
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

    def rope(self, pts, r=.075):
        """A laid line through points (u, v, z). Its wear is its length in units of 64 m, for the twist of its strands."""
        rings, wear, run = [], [], 0.0
        for i, p in enumerate(pts):
            a, b = pts[max(i - 1, 0)], pts[min(i + 1, len(pts) - 1)]
            t = Vector([b[j] - a[j] for j in range(3)]).normalized()
            x = t.cross(Vector((0, 0, 1))).normalized()
            y = x.cross(t)
            run += math.dist(p, pts[i - 1]) if i else 0
            rings.append([P(ang(p[0] + d[0]), p[1] + d[1], p[2] + d[2]) for d in (x * r * math.cos(q) + y * r * math.sin(q) for q in np.linspace(0, math.tau, 8)[:-1])])
            wear += [(run % 64 / 64, 0)] * 7
        self.loft("rope", rings, wear=wear)

    def coil(self, u, v, z, R=.85, turns=5, tail=(1.8, .4)):
        """A line laid down in a coil, not quite round, its end trailing off."""
        rng, pts = self.rng, []
        ph, n = rng.uniform(0, math.tau), int(turns * 22)
        for i in range(n):
            q, lay = ph + math.tau * i / 22, i / 22
            r = R * (1 - .13 * (lay % 2.5) + .05 * math.sin(q * 1.37 + ph))
            pts.append((u + r * math.cos(q) + .05 * math.sin(lay * 2), v + r * math.sin(q) * .93, z + .08 + .12 * (lay // 2.5) + .02 * math.sin(q * 3)))
        a = pts[-1]
        for i in range(1, 9):
            t = i / 8
            pts.append((a[0] + tail[0] * t, a[1] + tail[1] * t + .35 * math.sin(t * 5), z + .08 + (a[2] - z - .08) * max(1 - 3 * t, 0)))
        self.rope(pts)

    def cask(self, u, v, z, yaw, L=2.9, r=.47):
        """A seed-shaped vessel, banded like the people's own shells, lying down."""
        c, s = math.cos(yaw), math.sin(yaw)
        prof = [(max(r * (1 - abs(t) ** 2.4) ** .75, .05), t * L / 2) for t in np.linspace(-1, 1, 15)]
        for t in (-.42, .05, .5):
            q = r * (1 - abs(t) ** 2.4) ** .75
            self.turned("iron", (u, v, z + r), ((-s, c, 0), (0, 0, 1), (c, s, 0)), [(q * .97, t * L / 2 - .09), (q * 1.07, t * L / 2 - .07), (q * 1.07, t * L / 2 + .07), (q * .97, t * L / 2 + .09)], 16)
        self.turned("leaf", (u, v, z + r), ((-s, c, 0), (0, 0, 1), (c, s, 0)), prof, 16)

    def casks(self, u, v, z, yaw, n):
        """Up to three side by side, the rest on top in the hollows between."""
        c, s, low = -math.sin(yaw), math.cos(yaw), min(n, 3)
        for t in (-.7, .7):  # two baulks to keep them off the wet
            self.box("iron", u + math.cos(yaw) * t, v + math.sin(yaw) * t, z - .1, .2, low * .98 + .5, .22, yaw)
        for i in range(n):
            k, up = (i - (low - 1) / 2, 0) if i < low else (i - low - (low - 2) / 2, .8)
            self.cask(u + c * k * .98 + math.cos(yaw) * self.rng.uniform(-.2, .2), v + s * k * .98, z + up, yaw + self.rng.uniform(-.05, .05))

    def net(self, u, v, z, yaw, W=7.0, H=2.7):
        """Hung to dry between leaning stilts, its foot heaped on the stone. Wear: place in the mesh, in units of 16 m."""
        c, s, m, n = math.cos(yaw), math.sin(yaw), 29, 11
        lean = .55  # the stilts lean as people do
        at = lambda x, y, h: P(ang(u + x * c - y * s), v + x * s + y * c, z + h)
        for x in (-W / 2, .1 * W, W / 2):
            b, t = Vector(at(x - .5, -.9, 0)), Vector(at(x + .35, H * lean, H + .5))
            d = (t - b).normalized()
            e = d.cross(Vector((0, 0, 1))).normalized()
            f = e.cross(d)
            self.loft("iron", [[tuple(q + e * r * math.cos(a) + f * r * math.sin(a)) for a in np.linspace(0, math.tau, 11)[:-1]] for q, r in ((b, .11), (b + d * .12, .06), (t, .05))])
        V, wear = [], []
        for j in range(n):
            q = j / (n - 1)
            for i in range(m):
                x = -W / 2 + W * i / (m - 1)
                near = min(abs(x - p) for p in (-W / 2, .1 * W, W / 2))
                top = H - .34 * math.sin(min(near / (W * .28), 1) * math.pi / 2)
                fold = math.sin(x * 3.1 + 2 * q) * .16 * q + math.sin(x * 7.3) * .05
                h = max(top * (1 - q * 1.22), .03 + .1 * abs(math.sin(x * 4 + j * 2)))
                V.append(at(x, h * lean * .75 - .1 + fold - max(q * 1.22 - 1, 0) * 4.5, h))
                wear.append(((x + W / 2) / 16, q * H * 1.25 / 16))
        self.emit("net", V, [(j * m + i, j * m + i + 1, (j + 1) * m + i + 1, (j + 1) * m + i) for j in range(n - 1) for i in range(m - 1)], wear)

    def slats(self, u, v, z, n):
        """Broken slats of the ring's glass, brought in by boat and stood on edge against a frame, leaning."""
        rng = self.rng
        for i in range(n):
            L, h, y, t = rng.uniform(4.5, 7.5), rng.uniform(1.5, 2.3), v + i * .38, .62
            x = u + rng.uniform(-.7, .7)
            cut = rng.uniform(-.9, .9)
            quad = [(x - L / 2, 0), (x + L / 2, 0), (x + L / 2 - .6 + cut, h), (x - L / 2 + rng.uniform(0, .7), h * rng.uniform(.75, 1))]
            self.loft("shard", [[P(ang(a), y + d - b * t, z + .12 + b) for a, b in quad] for d in (0, .13)])
        for dx in (-1.9, 1.7):
            self.box("iron", u + dx, v + n * .19 - .4, z, .22, n * .38 + 1.6, .14)
            self.loft("iron", [[P(ang(u + dx + a), v + y0 + b, z + h) for a, b in ((-.08, -.08), (.08, -.08), (.08, .08), (-.08, .08))] for y0, h in ((-.15, 0), (-1.45, 2.1))])

    def weed(self):
        """What hangs from the quay's edge at the waterline: one strip, cut into strands by the engine."""
        us = np.arange(U0, U1 + .1, 1.5)
        V = [P(ang(u), self.quay_v(u) + d, z) for u in us for d, z in ((.95, 1.12), (.8, .5), (.72, -.5))]
        self.emit("weed", V, [(i * 3 + k, i * 3 + k + 1, (i + 1) * 3 + k + 1, (i + 1) * 3 + k) for i in range(len(us) - 1) for k in range(2)])

    def work(self):
        """What a working day leaves lying about, and the ways worn between."""
        for du, v, turns in ((-15.2, 53.6, 6), (-20.2, 42.3, 5), (-11.4, 61.2 - 2.6, 4), (11, 21, 5), (-90, 38, 6), (-187, 33, 5), (-334, 39, 6), (-498, 34, 4)):
            self.coil(UC + du, v, QUAY + .1, tail=(self.rng.uniform(-2.4, 2.4), self.rng.uniform(-1.6, .3)))
        for du, v, yaw, n in ((-10.5, 40, .5, 5), (-1.5, 13.6, .1, 3), (31, 13.6, -.1, 2), (-84, 33, 1.2, 3), (-196, 30, .3, 5), (-324, 36, .9, 3), (-62, 12.6, .05, 3), (-148, 12.4, -.1, 2)):
            self.casks(UC + du, v, QUAY + (.17 if v > 16 else .08), yaw, n)
        for du, v, yaw in ((-14, 19.5, .12), (-97, 27, 1.35), (-336, 28, 1.2), (52, 55.5, .1)):
            self.net(UC + du, v, QUAY + .1, yaw)
        for du, v, n in ((44, 11.8, 5), (-190, 13.2, 6)):
            self.slats(UC + du, v, QUAY + .05, n)
        self.weed()
        self.turned("wall", (LEAK, .9, QUAY - .1), ((1, 0, 0), (0, 1, 0), (0, 0, 1)), [(1.7, 0), (1.45, .13), (1.0, .2), (.6, .29), (.25, .38), (.05, .4)], 18)  # what it has laid down
        wander = lambda u: 12.6 + .7 * math.sin(u / 23) + .4 * math.sin(u / 9.1)
        self.tracks.append([(float(u), wander(u)) for u in np.arange(U0 + 4, U1 - 4, 4)])
        for u in FINS:
            self.tracks.append([(u - 1, 8.4), (u - .4, 10.2), (u + 3.5, wander(u + 6)), (u + 9, wander(u + 9))])
            self.tracks.append([(u - 1, 8.4), (u - 1.8, 10.4), (u - 6, wander(u - 7)), (u - 11, wander(u - 11))])
        for way in ([(-34, 12.3), (-24, 17), (-19, 27), (-19.5, 38)], [(-19.5, 38), (-15.6, 45), (-14.8, 51.5)], [(-19, 27), (-8, 34), (4, 36), (22, 33), (34, 30), (52, 29)],
                    [(4, 36), (14, 43), (33, 44.5), (54, 44)], [(8, 12.6), (4, 22), (4, 36)], [(4, 36), (-2, 48), (-11, 56)], [(-92, 12.6), (-91, 24), (-92, 38)], [(-190, 12.6), (-191, 22), (-190, 34)],
                    [(-330, 12.6), (-331, 26), (-330, 40)], [(-500, 12.6), (-501, 24), (-500, 34)]):
            q = [(UC + a, b) for a, b in way]
            self.tracks.append([tuple(np.mean([np.array(q[max(i, 0)]) * (1 - t) + np.array(q[min(i + 1, len(q) - 1)]) * t for t in (t0 - .25, t0, t0 + .25)], 0)) if 0 < i + t0 < len(q) - 1 else q[i]
                                for i in range(len(q) - 1) for t0 in (0, .2, .4, .6, .8)] + [q[-1]])

    def line(self, a, b, sag):
        """A mooring line hanging between two points."""
        self.rope([(*(a[i] + (b[i] - a[i]) * t for i in range(2)), a[2] + (b[2] - a[2]) * t - sag * 4 * t * (1 - t)) for t in np.linspace(0, 1, 25)])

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
    b.work()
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
