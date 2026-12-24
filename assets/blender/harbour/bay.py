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
        self.standing = []  # what a body can run into
        self.rng = random.Random(5)

    def emit(self, name, V, F, wear=None):
        v, f = self.groups.setdefault(name, ([], []))
        n = len(v)
        if wear:
            self.wear.setdefault(name, {}).update((n + i, w) for i, w in enumerate(wear))
        v.extend(V)
        f.extend(tuple(i + n for i in q) for q in F)

    def loft(self, name, rings, caps=True, wear=None, loop=False):
        """A skin over rings of points; loop: the last ring runs on into the first, as round a hoop."""
        m, n = len(rings[0]), len(rings)
        V = [p for r in rings for p in r]
        F = [(i * m + k, i * m + (k + 1) % m, (i + 1) % n * m + (k + 1) % m, (i + 1) % n * m + k) for i in range(n if loop else n - 1) for k in range(m)]
        if caps and not loop:
            F += [tuple(range(m - 1, -1, -1)), tuple((len(rings) - 1) * m + k for k in range(m))]
        self.emit(name, V, F, wear)

    def box(self, name, u, v, z, su, sv, sz, yaw=0.0):
        c = []
        for dz in (0, sz):
            for du, dv in ((-su / 2, -sv / 2), (su / 2, -sv / 2), (su / 2, sv / 2), (-su / 2, sv / 2)):
                du, dv = du * math.cos(yaw) - dv * math.sin(yaw), du * math.sin(yaw) + dv * math.cos(yaw)
                c.append(P(ang(u + du), v + dv, z + dz))
        self.emit(name, c, [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])

    def stand(self, kind, u, v, z, yaw, half, depth, high, climbs=0):
        """What a body can run into, for the play and the people (src/worlds/meridian/harbour.ts says what each part means)."""
        x, y, h = P(ang(u), v, z)
        self.standing.append({"is": kind, "at": [round(x, 2), round(h, 2), round(-y, 2)], "yaw": round(float(ang(u) + yaw), 3),
                              "size": [round(float(q), 2) for q in (2 * half, high, depth)], **({"climbs": climbs} if climbs else {})})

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
        # its end leans on up the glass and draws in, so that the stone shoulders the clamp from both sides
        for go, slim in ((3, .5), (6.5, 1.6), (7.5, 2.8)):
            out, up = go * math.sin(math.radians(LEAN)), go * math.cos(math.radians(LEAN))
            rings.append([P(ang(u0 + x), v + out, z + up) for x, v in ((slim + ch - w, vf - slim), (w - ch - slim, vf - slim), (w - slim, vf - ch - slim), (wb - slim, vb + slim / 2), (slim - wb, vb + slim / 2), (slim - w, vf - ch - slim))])
        self.loft("wall", rings)
        vt = h * .26
        self.clamp(u0, vt, h)
        for t in np.arange(.14, .97, .07):  # clamps over the face's edges; its middle 10 m stay smooth, to run up
            z = 1 + (h - 1) * t
            half = 11.75 - 3 * t
            for s in (-1, 1):
                self.box("wall", u0 + s * (half + 5) / 2, h * smooth_front(t) - .7, z, half - 5, 2.0, .9)
        self.roof_beam(u0, vt, h)

    def clamp(self, u, vt, h):
        """What holds the roof beam: two jaws like long horns, grown out of the rib's underside, that stand up on either
        side of it, and a pin as thick as a body through both, on which it lies. Nothing closes over it: the ring's
        weight holds it, and when the ring rises it lifts out."""
        sn, cs = math.sin(math.radians(LEAN)), math.cos(math.radians(LEAN))
        at = lambda x, s, y: P(ang(u + x), vt - 2 + sn * s + cs * y, h + cs * s - sn * y)  # across, up the beam, out from the glass
        back = [(16.5, -3.6), (13.2, -3.4), (9, -2.6), (3, -1.6), (-6, -.6), (-16, .4), (-27, 1.1)]
        belly = [(-27, 1.7), (-21, 3.6), (-15, 6.4), (-9.5, 8.9), (-4.5, 10.3), (.5, 10.2), (5, 8.7), (9, 6.2), (12.5, 3.1), (15.3, -.4), (17, -2.8)]
        edge = [Vector(q) for q in back + belly]
        edge = [q for a, b in zip(edge, edge[1:] + edge[:1]) for q in (a * .8 + b * .2, a * .2 + b * .8)]  # no corners
        pin, n = (-1.6, 6.9), len(edge)
        mid = Vector((-3, 3.5))

        def inset(d):
            out = []
            for i, q in enumerate(edge):
                t = (edge[(i + 1) % n] - edge[i - 1]).normalized()
                nrm = Vector((-t.y, t.x))
                out.append(q + nrm * (d if nrm.dot(mid - q) > 0 else -d))
            return out

        for k in (-1, 1):
            steps = [(1.45, .35, .8), (1.8, 0, 1), (5.2, 0, .8), (5.9, .5, 1), (5.9, 1.1, .8), (5.1, 1.35, .3), (5.1, 2.0, .6)]  # across, in from the edge, polish
            rings, wear = [], []
            for x, d, shine in steps:
                rings.append([at(k * x, *q) for q in inset(d)])
                # the tips are rubbed bright by the beam, the belly by weather
                wear += [(0, shine * (.72 if q.x > 8 else .6 if q.y > 6 else .45)) for q in edge]
            self.loft("leaf", rings, wear=wear)
        turn = ((0, sn, cs), (0, cs, -sn), (1, 0, 0))
        at_pin = (u, vt - 2 + sn * pin[0] + cs * pin[1], h + cs * pin[0] - sn * pin[1])
        for k in (-1, 1):  # a boss on each jaw, and the pin's end standing out of it, worn to a shallow bowl
            self.turned("iron", at_pin, turn, [(3.3, 4.6 * k), (3.3, 6.2 * k), (2.9, 6.6 * k), (2.2, 6.7 * k)], 22)
            self.turned("leaf", at_pin, turn, [(1.95, 6.0 * k), (1.95, 8.1 * k), (1.7, 8.4 * k), (1.35, 8.3 * k), (.5, 8.1 * k), (.05, 8.08 * k)], 22, wear=[.1, .5, .8, .6, .3, .2])
        self.turned("iron", at_pin, turn, [(2.3, -1.9), (2.3, 1.9)], 20)

    def roof_beam(self, u, vt, h):
        """From between the clamp's jaws out under the glass, ending broken. It hangs in them, and turns with the ring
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
    def turned(self, name, at, axes, profile, n=20, wear=None, caps=True, loop=False):
        """A round thing: (radius, height) steps about an axis. at: (u, v, z); axes: two across, one along, in (u, v, z).
        wear: how polished each step is."""
        x, y, w = axes
        rings = []
        for r, h in profile:
            ring = []
            for k in range(n):
                c, s = r * math.cos(math.tau * k / n), r * math.sin(math.tau * k / n)
                d = [x[i] * c + y[i] * s + w[i] * h for i in range(3)]
                ring.append(P(ang(at[0] + d[0]), at[1] + d[1], at[2] + d[2]))
            rings.append(ring)
        self.loft(name, rings, caps, wear and [(0, w) for w in wear for _ in range(n)], loop)

    def door(self, u, v, z, w, hh, lit, side, deep, back):
        """A mouth in a spur of stone, wider than tall, its jambs leaning as the ring and the people lean. Far in hangs a
        heavy iron plate that rolls aside; stilts push it, and have worn long gouges in it, no two doors alike.
        side: which way it leans, -1 or 1; deep: from the spur's face to the plate; back: (depth at the foot, depth at the
        top, metres wider, metres higher) where the spur runs into the wall."""
        lean, top = hh * .4, w * .43
        lo, hi = sorted((side * (-w / 2 - 1.5), side * (lean + top + 1.7)))
        self.stand("spur", u + (lo + hi) / 2, v + .5 + (back[1] - .5) / 2, z - .3, 0, (hi - lo) / 2, .5 - back[1], hh + 1.1 + back[3], back[3])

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
        own = random.Random(round(u * 10))  # where this household's stilts have pushed, and for how many years
        used = [(own.uniform(-.17, .1), cy + own.uniform(-.045, .045), own.choice((.07, .12, .17, .22, .26)), own.uniform(.12, .22), own.uniform(-.12, .3), own.uniform(.35, 1))
                for cy in sorted(own.sample((.2, .43, .67), own.choice((1, 2, 2, 2, 3))))]
        for cx, cy, half, r, slope, deep_in in used:
            cx, half, r = cx * w + lean * cy, half * w, r * k
            line = [(cx + half * t, cy * hh + half * (slope * t - .1 * t * t) + .03 * k * math.sin(5 * t + 9 * cx)) for t in np.linspace(-1, 1, m)]
            rings, wear = [], []
            for q, d, worn in ((1.4, 0, 0), (1.18, .03, .7), (1.0, .015, 1), (.84, -.07, .9), (.6, -.16, .5), (.32, -.2, .2), (.08, -.21, .1)):
                loop = []
                for i, sg in [(i, 1) for i in range(m)] + [(i, -1) for i in range(m - 1, -1, -1)]:
                    (xa, ya), (xb, yb) = line[max(i - 1, 0)], line[min(i + 1, m - 1)]
                    L = math.hypot(xb - xa, yb - ya)
                    tx, ty = (xb - xa) / L, (yb - ya) / L
                    t = i / (m - 1)
                    f = (.4 + .6 * math.sin(math.pi * t ** .6)) * (1.25 - .7 * t) * (1 + .22 * math.sin(7 * t + 20 * cy + sg))  # pushed hard at one end, running out at the other
                    e = q * r * .6 * (-1 if i == 0 else 1 if i == m - 1 else 0)
                    loop.append((line[i][0] - ty * sg * q * r * f + tx * e, line[i][1] + tx * sg * q * r * f + ty * e))
                rings.append([put(x, y, -deep + d * k * deep_in) for x, y in loop])
                wear += [(0, worn * (.35 + .65 * deep_in) * (1.1 - .6 * abs(i / m - .5 - .3 * math.sin(9 * cy)))) for i in [*range(m), *range(m - 1, -1, -1)]]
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
        """Pipes along the second ledge where people live, moored craft, seats."""
        for args in PIPES:
            self.pipe(*args)
        self.pipe(UC - 25, UC + 89, -2.2, 9.2, .32, 9.0)
        for args in ((UC - 47, 48, 17, .1), (UC - 118, 34, 14, -.2), (UC - 140, 30, 12, .3), (UC - 215, 34, 15, .1), (UC - 420, 150, 20, .6)):
            self.craft(*args)
        self.moored((UC - 17, 52), (UC - 39.2, 48.9), 1.1)
        self.moored((UC - 22, 40), (UC - 40.5, 47.6), 1.5)
        self.rest(UC - 13, 60, -.9, 2.2, .15)  # nobody has come in here for a long time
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

    def ringlet(self, u, v, z, yaw, R=.36, tip=.35, r=.055):
        """The iron ring at a line's end, wide enough for a stilt's foot, lying tipped toward yaw."""
        c, s, a, b = math.cos(yaw), math.sin(yaw), math.cos(tip), math.sin(tip)
        x, y, w = (c * a, s * a, -b), (-s, c, 0), (c * b, s * b, a)
        rings = []
        for q in np.linspace(0, math.tau, 19)[:-1]:
            o = [x[i] * math.cos(q) + y[i] * math.sin(q) for i in range(3)]
            rings.append([P(ang(u + d[0]), v + d[1], z + d[2]) for d in ([o[i] * (R + r * math.cos(p)) + w[i] * r * math.sin(p) for i in range(3)] for p in np.linspace(0, math.tau, 7)[:-1])])
        self.loft("leaf", rings, wear=[(0, .75)] * 6 * 18, loop=True)

    def rest(self, u, v, yaw, L=2.4, r=.1, rise=55.0, z=QUAY + .1, hole=True):
        """A spare stilt set leaning in a worn hole, a cup at its top. You set your foot in the cup, and what you carry
        slides off your stilt on to this one. yaw: which way it leans. Returns its foot's place and its direction."""
        c, s, a = math.cos(yaw), math.sin(yaw), math.radians(rise)
        w = (c * math.cos(a), s * math.cos(a), math.sin(a))
        axes = ((-s, c, 0), (-c * math.sin(a), -s * math.sin(a), math.cos(a)), w)
        self.turned("leaf", (u, v, z), axes, [(r, -.3), (r, .1), (r * .92, L * .5), (r, L - .26), (r * 1.25, L - .24), (r * 1.4, L - .1), (r * 1.75, L - .02), (r * 1.6, L), (r * 1.0, L - .08), (.01, L - .1)], 12,
                    wear=[.2, .5, .6, .7, .7, .9, 1, 1, .6, .4])
        if hole:
            up = ((1, 0, 0), (0, 1, 0), (0, 0, 1))
            for k, du in enumerate((0, 1.05)):  # an iron lip round it, and round the hole beside it, empty now
                x, y = u - s * du, v + c * du
                self.turned("leaf", (x, y, z), up, [(r + .24, -.05), (r + .2, .035), (r + .1, .05), (r + .05, -.05)], 18, wear=[.1, .5, .9, .3], loop=True)
                if k:
                    self.emit("dark", [P(ang(x + (r + .07) * math.cos(q)), y + (r + .07) * math.sin(q), z + .008) for q in np.linspace(0, math.tau, 17)[:-1]], [tuple(range(16))])
        return (u, v, z), w

    def held(self, u, v, z, to, tip=.3):
        """A line's ring slipped over a rest that leans away from the pull, which keeps it down at the rest's foot.
        to: the way the line runs off. Returns where the line starts."""
        self.ringlet(u + .16 * math.cos(to), v + .16 * math.sin(to), z, to, .34, tip)
        return u + .52 * math.cos(to), v + .52 * math.sin(to), z - .08

    def post(self, u, v, to, L=2.3, r=.16):
        """A rest set in the quay to hold a line that runs off toward `to`. Returns where the line starts."""
        self.rest(u, v, to + math.pi, L, r, 58)
        self.stand("rest", u - .5 * math.cos(to), v - .5 * math.sin(to), QUAY, to, .9, .8, 2.0)
        return self.held(u, v, QUAY + .28, to)

    def moored(self, quay, boat, sag):
        """A line from the quay to the small rest at a hull's end."""
        out = math.atan2(boat[1] - quay[1], boat[0] - quay[0])
        self.line(self.post(*quay, out), self.held(*boat, .95, out + math.pi), sag)

    def coil(self, u, v, z, R=1.2, turns=4, tail=(1.8, .4)):
        """A line laid down round three planted feet: three-cornered, as wide as a stance. It ends in its ring."""
        rng, pts = self.rng, []
        ph, n = rng.uniform(0, math.tau), int(turns * 30)
        for i in range(n):
            q, lay = ph + math.tau * i / 30, i / 30
            r = R * (1 + .17 * math.cos(3 * (q - ph)) - .1 * (lay % 2) + .03 * math.sin(q * 1.37 + ph))
            pts.append((u + r * math.cos(q), v + r * math.sin(q), z + .08 + .12 * (lay // 2) + .015 * math.sin(q * 3)))
        a = pts[-1]
        for i in range(1, 9):
            t = i / 8
            pts.append((a[0] + tail[0] * t, a[1] + tail[1] * t + .35 * math.sin(t * 5), z + .08 + (a[2] - z - .08) * max(1 - 3 * t, 0)))
        self.rope(pts)
        end = math.atan2(tail[1], tail[0])
        self.ringlet(pts[-1][0] + .34 * math.cos(end), pts[-1][1] + .34 * math.sin(end), z + .07, end, .34, .05)

    def vessel(self, at, axis, R):
        """What they keep things in: a lens-shaped shell with a hole through it for a stilt, its rim and its eye worn bright.
        at: its middle, (u, v, z); axis: the way its hole runs."""
        w = Vector(axis).normalized()
        x = (w.cross(Vector((0, 0, 1))) if abs(w.z) < .95 else Vector((1, 0, 0))).normalized()
        axes, k = (tuple(x), tuple(w.cross(x)), tuple(w)), R / .8
        half = [(.98, .045), (.9, .1), (.72, .2), (.5, .285), (.33, .31), (.24, .28)]
        self.turned("seat", at, axes, [(q * R, y * k) for q, y in half] + [(q * R, -y * k) for q, y in half[::-1]], 22, loop=True)
        self.turned("leaf", at, axes, [(q * R, y * k) for q, y in ((.93, .085), (1.0, .06), (1.03, 0), (1.0, -.06), (.93, -.085))], 22, wear=[.4, .7, .8, .7, .4], loop=True)
        for e in (-1, 1):
            self.turned("leaf", at, axes, [(q * R, y * k * e) for q, y in ((.38, .3), (.33, .335), (.27, .33), (.235, .26))], 16, wear=[.3, .7, .7, .5], loop=True)

    def stores(self, u, v, yaw, counts, gap=2.1, z=QUAY + .1):
        """Vessels strung on leaning rests that stand in a row across yaw, the way they lean; the lowest sits on the stone."""
        own, a = random.Random(round(u * 10)), math.radians(43)
        c, s = math.cos(yaw), math.sin(yaw)
        for i, n in enumerate(counts):
            k = (i - (len(counts) - 1) / 2) * gap + own.uniform(-.2, .2)
            foot, w = self.rest(u - s * k, v + c * k, yaw + own.uniform(-.06, .06), 2.8, .1, 43, z, hole=False)
            R = own.uniform(.78, .95)
            d = R / math.tan(a) + .05
            for _ in range(n):
                self.vessel([foot[j] + w[j] * d for j in range(3)], w, R)
                last, R = R, R * own.uniform(.72, .96)
                d += .31 / .8 * (last + R) + .03
        self.stand("store", u + .8 * c, v + .8 * s, z, yaw + math.pi / 2, len(counts) * gap / 2, 2.6, 2.2)

    def net(self, u, v, z, yaw, W=7.0, H=2.7):
        """Hung to dry on leaning rests, its foot heaped on the stone. Wear: place in the mesh, in units of 16 m."""
        c, s, m, n = math.cos(yaw), math.sin(yaw), 29, 11
        lean = .55
        at = lambda x, y, h: P(ang(u + x * c - y * s), v + x * s + y * c, z + h)
        for x in (-W / 2, .1 * W, W / 2):
            # the rests lean on past the net's head, which hangs from them by its rings
            self.rest(u + (x - .1) * c + .75 * s, v + (x - .1) * s - .75 * c, yaw + math.pi / 2, (H + .35) / math.sin(math.radians(62)), .075, 62, z, hole=False)
        self.stand("net", u, v, z, yaw, W / 2, 2.6, H + .3)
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
        """Broken slats of the ring's glass, brought in by boat and stood on edge, leaning."""
        rng = self.rng
        for i in range(n):
            L, h, y, t = rng.uniform(4.5, 7.5), rng.uniform(1.5, 2.3), v + i * .38, .62
            x = u + rng.uniform(-.7, .7)
            cut = rng.uniform(-.9, .9)
            quad = [(x - L / 2, 0), (x + L / 2, 0), (x + L / 2 - .6 + cut, h), (x - L / 2 + rng.uniform(0, .7), h * rng.uniform(.75, 1))]
            self.loft("shard", [[P(ang(a), y + d - b * t, z + .12 + b) for a, b in quad] for d in (0, .13)])
        for dx in (-1.9, 1.7):  # against two rests that lean the same way
            self.rest(u + dx, v - .15, -math.pi / 2, 2.6, .1, 57, z, hole=False)
        self.stand("slats", u, v + n * .19 - .5, z, 0, 3.6, n * .38 + 2, 2.4)

    def weed(self):
        """What hangs from the quay's edge at the waterline: one strip, cut into strands by the engine."""
        us = np.arange(U0, U1 + .1, 1.5)
        V = [P(ang(u), self.quay_v(u) + d, z) for u in us for d, z in ((.95, 1.12), (.8, .5), (.72, -.5))]
        self.emit("weed", V, [(i * 3 + k, i * 3 + k + 1, (i + 1) * 3 + k + 1, (i + 1) * 3 + k) for i in range(len(us) - 1) for k in range(2)])

    def work(self):
        """What a working day leaves lying about, and the ways worn between."""
        for du, v, turns in ((-19.6, 43.6, 4), (-11.4, 57.2, 3), (-90, 38, 4)):
            self.coil(UC + du, v, QUAY + .1, tail=(self.rng.uniform(-2.4, 2.4), self.rng.uniform(-1.6, .3)))
        self.stores(UC - 9.5, 40.5, -1.75, (3, 0, 2, 3))
        self.stores(UC - 324, 36, -1.2, (1, 2))
        for du, v, yaw in ((-14, 19.5, .12), (-97, 27, 1.35)):
            self.net(UC + du, v, QUAY + .1, yaw)
        self.slats(UC + 44, 11.8, QUAY + .05, 5)
        for du, v in ((-95, 37), (-186, 33)):  # at the heads of the next two piers
            self.rest(UC + du, v, -math.pi / 2, 2.2, .15)

        # Three places on the long quay where someone was at work and stopped; nothing between them.
        # Stores on their way in from a boat: some strung, one rolled off by itself, one laid down half way.
        self.stores(UC - 66, 7.6, -math.pi / 2, (3, 2, 0))
        self.vessel((UC - 59.6, 9.2, QUAY + .3), (.12, .1, 1), .84)
        self.vessel((UC - 56.8, 13.9, QUAY + .73), (.75, .6, .22), .8)
        # Slats of the ring being cut up: a stack, one lying on two vessels, its pieces set down in a row.
        self.slats(UC - 141, 8.2, QUAY + .05, 6)
        for du in (-132.6, -128.8):
            self.vessel((UC + du, 9.6, QUAY + .32), (0, 0, 1), .86)
        flat = lambda du, v, z, L, w, cut: self.loft("shard", [[P(ang(UC + du + a), v + b, z + d) for a, b in ((-L / 2, -w / 2), (L / 2 - cut, -w / 2), (L / 2, w / 2), (-L / 2 + cut * .4, w / 2))] for d in (0, .13)])
        flat(-130.6, 9.6, QUAY + .68, 6.4, 1.9, .9)
        for i, (L, w, cut) in enumerate(((1.7, .5, .2), (1.2, .9, .7), (1.5, .4, 0), (.7, .8, .5))):
            flat(-133.4 + i * 1.85, 12.9 + .2 * math.sin(i * 2.3), QUAY + .06, L, w, cut)
        self.stand("slats", UC - 130.6, 9.6, QUAY, 0, 3.4, 2.2, .9)
        # A line being laid, stretched between two rests thirty metres apart; the rest of it still lies where it was fed from.
        self.line(self.post(UC - 277, 9.5, 0, 2, .12), self.post(UC - 247, 9.5, math.pi, 2, .12), .1)
        self.coil(UC - 243.2, 11.6, QUAY + .02, turns=6, tail=(-3.2, -1.3))
        self.weed()
        self.turned("wall", (LEAK, .9, QUAY - .1), ((1, 0, 0), (0, 1, 0), (0, 0, 1)), [(1.7, 0), (1.45, .13), (1.0, .2), (.6, .29), (.25, .38), (.05, .4)], 18)  # what it has laid down
        wander = lambda u: 12.6 + .7 * math.sin(u / 23) + .4 * math.sin(u / 9.1)

        def way(*at):
            """One line walked for years: corners cut four times over."""
            q = [np.array(p, float) for p in at]
            for _ in range(4):
                q = [q[0], *(a * (1 - t) + b * t for a, b in zip(q[:-1], q[1:]) for t in (.25, .75)), q[-1]]
            self.tracks.append([(round(float(a), 2), round(float(b), 2)) for a, b in q])

        way(*((u, wander(u)) for u in np.arange(U0 + 4, U1 - 4, 8)))
        for u in FINS:  # out of each door and away, joining the long way as slowly as people turn
            for e in (-1, 1):
                way((u - 1, 8.4), (u - 1 + .4 * e, 11.0), (u + 5 * e, wander(u + 5 * e) - .5), (u + 15 * e, wander(u + 15 * e)), (u + 24 * e, wander(u + 24 * e)))
        wall = lambda du, e: ((du + 20 * e, wander(UC + du + 20 * e)), (du + 6 * e, wander(UC + du + 6 * e)))
        for line in ([*wall(-34, -1), (-27, 16), (-22, 27), (-19.5, 38), (-15.6, 45), (-14.8, 51.5)], [(-22, 24), (-19, 31), (-8, 34), (6, 34.5), (20, 33.5), (34, 30), (52, 29)],
                     [(-8, 34), (4, 35.5), (15, 42.5), (33, 44.5), (54, 44)], [*wall(8, 1), (5, 19), (3, 29), (-1, 43), (-6, 51), (-11, 56)], [*wall(-91, 1), (-91, 22), (-92, 38)],
                     [*wall(-190, -1), (-191, 21), (-190, 34)], [*wall(-331, 1), (-331, 23), (-330, 40)], [*wall(-501, -1), (-501, 22), (-500, 34)]):
            way(*((UC + a, b) for a, b in line))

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
        for t in (-.7, .7):  # a rest at each end for the line's ring, leaning in from the pull
            du, dv = t * L / 2 * c0, t * L / 2 * s0
            self.rest(u + du, v + dv, yaw + (math.pi if t > 0 else 0), .85, .07, 60, z + deck(t), hole=False)

    def seat(self, u, v, L=5.0, W=2.2, rise=22.0):
        """A wedge of worn stone, tilted, with a hollow the shape of a body. The lens aims at the southern sky, so the
        head lies to the sea at the high end and the foot towards the wall."""
        n, tilt = 48, math.tan(math.radians(rise))
        self.stand("seat", u, v, QUAY, 0, W / 2, L, .34 + L * tilt)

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
