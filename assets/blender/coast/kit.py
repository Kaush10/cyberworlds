"""The pieces World I's islands are built from, cut to be placed many times:

    blender -b --factory-startup --python assets/blender/coast/kit.py

Writes public/harbour/coast.glb through gltfpack. Metres, y up, each piece standing on y = 0 unless it says otherwise.
Every piece `name` has a plainer `name-far`. Vertex colour carries what the shader needs: red the open sky each
corner sees, traced here; green the finish, as FINISH numbers it, over 8; blue a tone of its own, or how far a leaf
swings. Pieces meant to stretch are one metre along that way.
"""
import math
import random
import subprocess
import tempfile
from pathlib import Path

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / "public" / "harbour" / "coast.glb"
FINISH = {k: i for i, k in enumerate(["glaze", "stone", "tile", "brass", "lamp", "leaf", "bark", "hollow"])}
TAU = math.tau


class Piece:
    def __init__(self, seed=1):
        self.v, self.f, self.how = [], [], []
        self.rng = random.Random(seed)

    def face(self, points, finish, tone=0.5):
        n = len(self.v)
        self.v += [tuple(p) for p in points]
        self.f.append(tuple(range(n, n + len(points))))
        self.how.append((FINISH[finish], tone))

    def box(self, at, size, finish, tone=0.5, taper=1.0, turn=0.0, skip=()):
        """`taper` scales the top; `skip` names faces nobody sees: x X y Y z Z, small for the low side."""
        (x, y, z), (w, h, d) = at, (s / 2 for s in size)
        c, s = math.cos(turn), math.sin(turn)
        p = []
        for sy, k in ((-1, 1.0), (1, taper)):
            for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                a, b = sx * w * k, sz * d * k
                p.append((x + a * c + b * s, y + sy * h, z - a * s + b * c))
        for key, q in {"y": (0, 1, 2, 3), "Y": (7, 6, 5, 4), "z": (1, 0, 4, 5), "X": (2, 1, 5, 6), "Z": (3, 2, 6, 7), "x": (0, 3, 7, 4)}.items():
            if key not in skip:
                self.face([p[i] for i in q], finish, tone)

    def lathe(self, profile, sides, finish, at=(0, 0, 0), tone=0.5, wide=1.0, turn=0.0, part=1.0):
        """Turns (radius, height) from the foot up round y. A finish may change with the profile: (r, y, finish)."""
        def ring(k, r, y):
            a = turn + part * TAU * k / sides
            return (at[0] + r * math.cos(a) * wide, at[1] + y, at[2] + r * math.sin(a))
        for low, high in zip(profile, profile[1:]):
            is_ = low[2] if len(low) > 2 else finish
            for k in range(sides):
                q = [ring(k, *low[:2]), ring(k, *high[:2]), ring(k + 1, *high[:2]), ring(k + 1, *low[:2])]
                if low[0] < 1e-4:
                    q.pop(3)
                elif high[0] < 1e-4:
                    q.pop(2)
                self.face(q, is_, tone)

    def hoop(self, radius, thick, sides, finish, at=(0, 0, 0), tip=0.0, round_=4, tone=0.5):
        """A ring of metal lying in the plane x-y, tipped about x."""
        c, s = math.cos(tip), math.sin(tip)
        def p(i, j):
            a, b = TAU * i / sides, TAU * (j + 0.5) / round_
            r = radius + thick * math.cos(b)
            x, y, z = r * math.cos(a), r * math.sin(a), thick * math.sin(b)
            return (at[0] + x, at[1] + y * c - z * s, at[2] + y * s + z * c)
        for i in range(sides):
            for j in range(round_):
                self.face([p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)], finish, tone)

    def arch(self, x0, x1, spring, top, z, thick, n, finish, tone=0.5, rise=1.0):
        """A wall between x0 and x1 up to `top`, open below under an arch that springs at `spring`. No jambs."""
        mid, r = (x0 + x1) / 2, (x1 - x0) / 2
        line = [(mid - r * math.cos(math.pi * k / n), spring + rise * r * math.sin(math.pi * k / n)) for k in range(n + 1)]
        a, b = z - thick / 2, z + thick / 2
        for (ax, ay), (bx, by) in zip(line, line[1:]):
            self.face([(ax, ay, b), (bx, by, b), (bx, top, b), (ax, top, b)], finish, tone)
            self.face([(bx, by, a), (ax, ay, a), (ax, top, a), (bx, top, a)], finish, tone)
            self.face([(ax, ay, a), (bx, by, a), (bx, by, b), (ax, ay, b)], finish, tone)
        return line

    def band(self, line, out, proud, z, thick, finish, tone=0.5):
        """A moulding that follows an arch's line, `out` wide and `proud` of the wall on both faces."""
        mid = (line[0][0] + line[-1][0]) / 2
        spring = line[0][1]
        r = (line[-1][0] - line[0][0]) / 2
        k = (r + out) / r
        outer = [(mid + (x - mid) * k, spring + (y - spring) * k) for x, y in line]
        for side in (-1, 1):
            w, f = z + side * thick / 2, z + side * (thick / 2 + proud)
            for i in range(len(line) - 1):
                a, b, c, d = line[i], line[i + 1], outer[i + 1], outer[i]
                q = [(*a, f), (*b, f), (*c, f), (*d, f)]
                self.face(q if side > 0 else q[::-1], finish, tone)
                q = [(*d, f), (*c, f), (*c, w), (*d, w)]
                self.face(q if side > 0 else q[::-1], finish, tone)
                q = [(*b, f), (*a, f), (*a, w), (*b, w)]
                self.face(q if side > 0 else q[::-1], finish, tone)

    def blob(self, at, size, fine, rough, finish, tone=(0.3, 0.7), cut=None):
        """A ball knocked out of round: a crown of needles, a bush, a boulder."""
        import bmesh
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=fine, radius=1)
        for v in bm.verts:
            v.co *= 1 + rough * (self.rng.random() * 2 - 1)
            if cut is not None and v.co.y < cut:
                v.co.y = cut
        for f in bm.faces:
            self.face([(at[0] + v.co.x * size[0], at[1] + v.co.y * size[1], at[2] + v.co.z * size[2]) for v in f.verts], finish, self.rng.uniform(*tone))
        bm.free()


# ---- the aqueduct: a bay from pier to pier, 100 m, its arch crowning at y = 0; the piers hang and stretch below it

def span(far):
    p = Piece()
    line = p.arch(9, 91, -46, 0, 0, 15, 10 if far else 22, "glaze")
    for x in (4.5, 95.5):
        p.box((x, -23, 0), (9, 46, 15), "glaze", skip="yYxX")
    if not far:
        p.band(line, 4.2, 0.9, 0, 15, "stone", 0.6)
        for x in (0, 100):  # a roundel in each haunch, split between two bays
            for side in (-1, 1):
                pts = [(x + 6.5 * math.cos(a) * (1 if x == 0 else -1), -9.5 + 6.5 * math.sin(a)) for a in [(-0.5 + k / 8) * math.pi for k in range(9)]]
                for a, b in zip(pts, pts[1:]):
                    q = [(x, -9.5, side * 7.7), (*a, side * 7.7), (*b, side * 7.7)]
                    p.face(q if (side > 0) == (x == 0) else q[::-1], "tile", 0.4)
                    q = [(*a, side * 7.7), (*a, side * 8.6), (*b, side * 8.6), (*b, side * 7.7)]
                    p.face(q if (side > 0) == (x == 0) else q[::-1], "brass", 0.6)
    p.box((50, 1.1, 0), (100, 2.2, 17.4), "stone", 0.62, skip="xX")
    if not far:
        p.box((50, 2.7, 0), (100, 1.0, 16.2), "brass", 0.5, skip="xXy")
    n = 7
    w = 100 / n
    for i in range(n):
        a, b = i * w + 1.7, (i + 1) * w - 1.7
        p.arch(a, b, 9.5, 17, 0, 8.4, 3 if far else 8, "glaze", 0.55)
        for x0, x1 in ((i * w, a), (b, (i + 1) * w)):
            p.box(((x0 + x1) / 2, 10, 0), (x1 - x0, 14, 8.4), "glaze", 0.55, skip="yY")
    p.box((50, 17.7, 0), (100, 1.8, 11.4), "stone", 0.62, skip="xX")
    for side in (-1, 1):
        p.box((50, 20, side * 4.9), (100, 2.9, 0.9), "glaze", 0.6, skip="xXy")
    return p


def pier(far):
    """One metre from y = -1 to 0, wide enough at the foot to look borne; the haunches stand on it."""
    p = Piece()
    k = 1.24
    plan = [(-9, -5.6), (-7.2, -7.5), (7.2, -7.5), (9, -5.6), (9, 5.6), (7.2, 7.5), (-7.2, 7.5), (-9, 5.6)]
    steps = [(-1, k), (-0.5, 1.09), (0, 1.0)] if not far else [(-1, k), (0, 1)]
    for (y0, a), (y1, b) in zip(steps, steps[1:]):
        for i in range(8):
            q, r = plan[i], plan[(i + 1) % 8]
            p.face([(q[0] * a, y0, q[1] * a), (q[0] * b, y1, q[1] * b), (r[0] * b, y1, r[1] * b), (r[0] * a, y0, r[1] * a)], "glaze", 0.45)
    return p


def impost(far):
    """The collar where the arches spring, and its brass."""
    p = Piece()
    p.box((0, -1, 0), (20.4, 2.6, 17.4), "stone", 0.62)
    if not far:
        p.box((0, -3, 0), (19.2, 1.4, 16.2), "brass", 0.5)
        p.box((0, -5.2, 0), (19.4, 1.0, 16.4), "stone", 0.55)
        p.box((0, -9.4, 0), (19.1, 0.7, 16.1), "brass", 0.5)
    return p


def foot(far):
    """Where a pier meets the sea: three courses, pointed up and down the tide."""
    p = Piece()
    courses = [(-9, 1.9, 1.62), (1.9, 4.6, 1.46), (4.6, 6.6, 1.32)] if not far else [(-9, 5, 1.5)]
    plan = [(-11, -8), (0, -17), (11, -8), (11, 8), (0, 17), (-11, 8)]
    for y0, y1, k in courses:
        s = k / 1.32
        for i in range(6):
            q, r = plan[i], plan[(i + 1) % 6]
            p.face([(q[0] * s, y0, q[1] * s), (q[0] * s, y1, q[1] * s), (r[0] * s, y1, r[1] * s), (r[0] * s, y0, r[1] * s)], "stone", 0.42)
        p.face([(x * s, y1, z * s) for x, z in reversed(plan)], "stone", 0.55)
    return p


def ruin(far):
    """What is left on a pier when the bay beyond it has gone: the springing, course by course, and rubble on top."""
    p = Piece(9)
    r, n = 41, 22
    for k in range(3 if far else 7):
        a0, a1 = (math.pi * j / n for j in (k, k + 1))
        x0, y0, x1, y1 = 50 - r * math.cos(a0), -46 + r * math.sin(a0), 50 - r * math.cos(a1), -46 + r * math.sin(a1)
        for side in (-1, 1):
            z = side * 7.5
            q = [(0, y0, z), (x0 + 0.02, y0, z), (x1, y1, z), (0, y1, z)]
            p.face(q if side > 0 else q[::-1], "glaze", 0.45)
        p.face([(x0, y0, -7.5), (x1, y1, -7.5), (x1, y1, 7.5), (x0, y0, 7.5)], "glaze", 0.4)
        p.box((x1 - 1.6 + p.rng.uniform(-1.2, 1.2), (y0 + y1) / 2, 0), (4.6, 2.6, 15.6), "stone", 0.45)
    top = -46 + r * math.sin(math.pi * (3 if far else 7) / n)
    for k in range(3 if far else 9):
        w = p.rng.uniform(3, 7)
        p.box((p.rng.uniform(-6, 9), top + p.rng.uniform(0, 6), p.rng.uniform(-6, 6)), (w, w * 0.7, w * 0.9), "stone", p.rng.uniform(0.3, 0.6), turn=p.rng.uniform(0, 3))
    return p


# ---- the observatories

def column(p, x, z, y, h, r, sides, tone=0.6):
    p.lathe([(r * 1.35, y), (r * 1.35, y + 0.07 * h), (r, y + 0.09 * h), (r * 0.84, y + 0.9 * h), (r * 1.3, y + 0.96 * h), (r * 1.3, y + h)], sides, "glaze", (x, 0, z), tone)


def rotunda(far):
    """Where they read the sky: a ring of columns, a drum, a tiled dome with a slot in it, and the rings on top."""
    p = Piece(3)
    sides = 16 if far else 40
    p.lathe([(33, -6), (33, 1.2), (31, 1.2), (31, 2.4), (29, 2.4), (29, 3.6), (0, 3.6)], sides, "stone", tone=0.6)
    count = 16
    for k in range(count):
        a = TAU * (k + 0.5) / count
        column(p, 24.6 * math.cos(a), 24.6 * math.sin(a), 3.6, 17, 1.25, 4 if far else 8)
    p.lathe([(17.5, 3.6), (17.5, 20.6)], sides, "glaze", tone=0.4)
    p.lathe([(23, 20.6), (26.4, 20.6), (26.4, 23), (27.4, 23.6), (27.4, 24.6), (20.4, 25.6)] if not far else [(23, 20.6), (27, 20.6), (27, 24.6), (20.4, 25.6)], sides, "stone", tone=0.62)
    if not far:
        p.lathe([(26.6, 21.3), (26.6, 22.1)], sides, "brass")
        for k in range(count):  # doors in the shade of the columns, lit from within
            a = TAU * k / count
            c, s = math.cos(a), math.sin(a)
            lit = k % 3 != 1
            for u, h, o, is_ in ((2.3, 12.5, 17.62, "stone"), (1.7, 11.4, 17.8, "lamp" if lit else "hollow")):
                p.face([(o * c + u * s, 3.6, o * s - u * c), (o * c + u * s, h, o * s - u * c), (o * c, h + u * 0.9, o * s), (o * c - u * s, h, o * s + u * c), (o * c - u * s, 3.6, o * s + u * c)], is_, 0.35)
    p.lathe([(20.4, 25.6), (20.4, 32.6), (21.6, 33.2), (21.6, 34.4), (20, 34.8)], sides, "glaze", tone=0.6)
    if not far:
        for k in range(20):
            a = TAU * (k + 0.5) / 20
            c, s, o = math.cos(a), math.sin(a), 20.55
            p.face([(o * c + 1.0 * s, 27.4, o * s - 1.0 * c), (o * c + 1.0 * s, 31.2, o * s - 1.0 * c), (o * c - 1.0 * s, 31.2, o * s + 1.0 * c), (o * c - 1.0 * s, 27.4, o * s + 1.0 * c)], "lamp" if k % 4 else "hollow", 0.3)
    rows = 4 if far else 9
    dome = [(20 * math.cos(math.pi / 2 * j / rows), 34.8 + 19 * math.sin(math.pi / 2 * j / rows)) for j in range(rows + 1)]
    dome[-1] = (1.6, 53.9)
    p.lathe(dome, sides, "tile", tone=0.5)
    if not far:
        for k in range(8):
            a = TAU * k / 8
            for j in range(rows):
                (r0, y0), (r1, y1) = dome[j], dome[j + 1]
                c, s, w = math.cos(a), math.sin(a), 0.34
                def at(r, y, o):
                    return ((r + 0.42) * c - o * s, y + 0.3, (r + 0.42) * s + o * c)
                p.face([at(r0, y0, w), at(r0, y0, -w), at(r1, y1, -w), at(r1, y1, w)], "brass", 0.6)
        # the slot the long glass looks through
        for j in range(1, rows - 1):
            (r0, y0), (r1, y1) = dome[j], dome[j + 1]
            a = TAU * 0.5 / 8
            c, s, w = math.cos(a), math.sin(a), 1.7
            p.face([((r0 + 0.3) * c - w * s, y0 + 0.2, (r0 + 0.3) * s + w * c), ((r0 + 0.3) * c + w * s, y0 + 0.2, (r0 + 0.3) * s - w * c), ((r1 + 0.3) * c + w * s, y1 + 0.2, (r1 + 0.3) * s - w * c), ((r1 + 0.3) * c - w * s, y1 + 0.2, (r1 + 0.3) * s + w * c)], "lamp", 0.2)
    p.lathe([(3, 53.4), (3, 55), (1.2, 56), (0.7, 62), (0, 74)], 5 if far else 10, "brass")
    if not far:
        p.hoop(8.5, 0.42, 28, "brass", (0, 63, 0), 0.4)
        p.hoop(6.9, 0.34, 24, "brass", (0, 63, 0), 1.62)
    return p


def tower(far):
    """The gnomon: a tall shaft with a lit chamber near its top, whose shadow told the hours."""
    p = Piece(5)
    n = 8
    def oct_(profile, finish, tone=0.5):
        p.lathe(profile, n, finish, tone=tone, turn=math.pi / 8)
    oct_([(19, -6), (19, 3), (16.5, 4), (15, 16), (13.6, 17)], "stone", 0.5)
    oct_([(12.6, 17), (9.4, 96)], "glaze", 0.5)
    if not far:
        for y, r in ((38, 12.1), (60, 11.2), (80, 10.4)):
            oct_([(r - 0.4, y), (r + 0.5, y + 0.4), (r + 0.5, y + 1.8), (r - 0.5, y + 2.2)], "brass", 0.5)
        for k in range(8):  # slits that climb with the stair inside
            a = TAU * k / 8
            y = 22 + 9 * k
            r = (12.6 - 3.2 * (y - 17) / 79) * math.cos(math.pi / 8) + 0.12
            c, s = math.cos(a), math.sin(a)
            r1 = r - 3.2 * 6 / 79
            p.face([(r * c + 0.8 * s, y, r * s - 0.8 * c), (r1 * c + 0.8 * s, y + 6, r1 * s - 0.8 * c), (r1 * c - 0.8 * s, y + 6, r1 * s + 0.8 * c), (r * c - 0.8 * s, y, r * s + 0.8 * c)], "lamp", 0.4)
    oct_([(9.4, 96), (13, 100), (13, 102.4), (0, 102.4)], "stone", 0.62)
    for k in range(n):  # the open chamber
        a = TAU * (k + 0.5) / n
        if far:
            p.box((9.6 * math.cos(a), 109, 9.6 * math.sin(a)), (2, 13.4, 2), "glaze", 0.6, turn=-a, skip="yY")
        else:
            column(p, 9.8 * math.cos(a), 9.8 * math.sin(a), 102.4, 13.4, 1.05, 6)
    oct_([(4.4, 102.4), (5.2, 104), (5.2, 111), (3.4, 113), (0, 114)], "lamp", 0.6)
    oct_([(9, 115.8), (12.4, 115.8), (12.4, 118.6), (10.8, 119.4)], "stone", 0.62)
    oct_([(10.8, 119.4), (9.2, 126), (5.4, 134), (1.4, 143)], "tile", 0.5)
    p.lathe([(1.6, 142.6), (1.6, 144), (0.7, 145), (0, 164)], 6, "brass")
    if not far:
        p.hoop(4.6, 0.36, 20, "brass", (0, 150, 0), 0.2)
    return p


def stoa(far):
    """Forty-eight metres of colonnade, open on +z, with a lean-to of tile."""
    p = Piece(7)
    p.box((0, 0, 0), (50, 3, 13), "stone", 0.55, skip="y")
    p.box((0, 7.6, -5.4), (48, 12.2, 1.2), "glaze", 0.42, skip="yY")
    for k in range(9):
        column(p, -23 + 46 * k / 8, 5, 1.5, 11, 0.86, 4 if far else 8)
    p.box((0, 13.4, 0), (49.6, 1.9, 12.6), "stone", 0.62)
    p.face([(-25, 14.4, 6.8), (25, 14.4, 6.8), (25, 18, -6), (-25, 18, -6)], "tile", 0.5)
    for x in (-25, 25):
        q = [(x, 14.4, 6.8), (x, 18, -6), (x, 14.4, -6)]
        p.face(q if x < 0 else q[::-1], "glaze", 0.5)
    p.face([(25, 14.4, -6), (-25, 14.4, -6), (-25, 18, -6), (25, 18, -6)][::-1], "glaze", 0.5)
    if not far:
        for k in range(8):
            x = -23 + 46 * (k + 0.5) / 8
            p.face([(x - 1.2, 1.5, -4.74), (x + 1.2, 1.5, -4.74), (x + 1.2, 7.4, -4.74), (x, 8.7, -4.74), (x - 1.2, 7.4, -4.74)], "lamp" if k in (1, 4, 6) else "hollow", 0.3)
    return p


# ---- the town

def opening(p, x, y, z, w, h, finish, tone=0.3, side="Z"):
    """An arched door or window, a hand proud of the wall that faces `side`."""
    pts = [(-w, 0), (w, 0), (w, h), (w * 0.7, h + w * 0.72), (0, h + w), (-w * 0.7, h + w * 0.72), (-w, h)]
    turn = {"Z": lambda a, b: (x + a, y + b, z), "X": lambda a, b: (x, y + b, z - a), "z": lambda a, b: (x - a, y + b, z), "x": lambda a, b: (x, y + b, z + a)}[side]
    p.face([turn(a, b) for a, b in pts], finish, tone)


def parapet(p, x, y, z, w, d, tone):
    """A flat roof behind a low wall."""
    t, h = 0.5, 1.1
    for a, b, c, e in ((0, d / 2 - t / 2, w, t), (0, -d / 2 + t / 2, w, t), (w / 2 - t / 2, 0, t, d - 2 * t), (-w / 2 + t / 2, 0, t, d - 2 * t)):
        p.box((x + a, y + h / 2, z + b), (c, h, e), "glaze", tone, skip="y")


def house(kind):
    def build(far):
        p = Piece(20 + kind)
        if kind == 0:  # two storeys stepped back, a door on the terrace, a vault over the back room
            p.box((0, 3, 0), (13, 14, 11), "glaze", 0.62, taper=0.98, skip="y")
            p.box((-2.6, 13, -1.8), (7.6, 6.2, 7.2), "glaze", 0.56, skip="y")
            if not far:
                parapet(p, 0, 10, 0, 12.7, 10.8, 0.62)
                opening(p, -3, 0.2, 5.56, 1.0, 3.4, "hollow")
                opening(p, 3.2, 3.6, 5.5, 0.7, 1.8, "lamp", 0.6)
                opening(p, -2.6, 11.4, 1.85, 0.7, 2.0, "lamp", 0.5)
                opening(p, 6.55, 4.6, 1, 0.6, 1.7, "lamp", 0.4, "X")
            arc = [(-2.6 + 3.8 * math.cos(math.pi * k / 6), 16.1 + 2.6 * math.sin(math.pi * k / 6)) for k in range(7)]
            for (ax, ay), (bx, by) in zip(arc, arc[1:]):
                p.face([(ax, ay, 1.8), (ax, ay, -5.4), (bx, by, -5.4), (bx, by, 1.8)], "tile", 0.5)
            p.face([(x, y, 1.8) for x, y in arc], "glaze", 0.56)
            p.face([(x, y, -5.4) for x, y in reversed(arc)], "glaze", 0.56)
        elif kind == 1:  # a small dome on a square room
            p.box((0, 2, 0), (10.5, 12, 10.5), "glaze", 0.58, taper=0.98, skip="y")
            sides = 6 if far else 14
            p.lathe([(4.6, 8), (4.6, 9.4), (4.4, 9.5), (3.7, 12), (2, 13.8), (0, 14.5)] if not far else [(4.6, 8), (4.4, 9.5), (2.6, 13.2), (0, 14.5)], sides, "tile", tone=0.5)
            if not far:
                parapet(p, 0, 8, 0, 10.3, 10.3, 0.58)
                opening(p, 0, 0.2, 5.3, 1.1, 3.6, "hollow")
                opening(p, -3.4, 3.4, 5.28, 0.6, 1.6, "lamp", 0.6)
                opening(p, 5.24, 3.4, 0.5, 0.6, 1.6, "lamp", 0.5, "X")
                p.lathe([(0.3, 14.2), (0.2, 16), (0, 17.4)], 4, "brass")
        elif kind == 2:  # a tall one, with a loggia
            p.box((0, 7, 0), (9, 22, 9), "glaze", 0.5, taper=0.95, skip="y")
            p.box((6.6, 2, 0.6), (6, 12, 8), "glaze", 0.64, skip="y")
            p.box((0, 18.6, 0), (9.6, 1.0, 9.6), "stone", 0.62)
            for x, z in ((-3.7, -3.7), (3.7, -3.7), (3.7, 3.7), (-3.7, 3.7)):
                p.box((x, 20.9, z), (1, 3.8, 1), "glaze", 0.6, skip="yY")
            p.lathe([(7, 22.8), (0.4, 27)], 4, "tile", turn=math.pi / 4)
            p.face([(4.9, 22.8, 4.9), (-4.9, 22.8, 4.9), (-4.9, 22.8, -4.9), (4.9, 22.8, -4.9)][::-1], "stone", 0.4)
            if not far:
                opening(p, 0, 0.2, 4.52, 1.0, 3.6, "hollow")
                for y in (7.6, 13):
                    opening(p, 0, y, 4.44, 0.7, 2, "lamp", 0.5)
                    opening(p, -4.42, y - 2, 0, 0.6, 1.7, "lamp", 0.4, "x")
                opening(p, 6.8, 2.6, 4.66, 0.7, 1.8, "lamp", 0.6)
                parapet(p, 6.6, 8, 0.6, 6, 8, 0.64)
        else:  # a long low hall of three vaults, down by the water
            for k in range(3):
                x = -9 + 9 * k
                p.box((x, 0, 0), (8.9, 10, 14), "glaze", 0.6, skip="yY")
                arc = [(x + 4.45 * math.cos(math.pi * j / (3 if far else 7)), 5 + 3.4 * math.sin(math.pi * j / (3 if far else 7))) for j in range((3 if far else 7) + 1)]
                for (ax, ay), (bx, by) in zip(arc, arc[1:]):
                    p.face([(ax, ay, 7), (ax, ay, -7), (bx, by, -7), (bx, by, 7)], "stone", 0.62)
                p.face([(a, b, 7) for a, b in arc], "glaze", 0.6)
                p.face([(a, b, -7) for a, b in reversed(arc)], "glaze", 0.6)
                if not far:
                    opening(p, x, 0.2, 7.04, 2.3, 3.4, "hollow" if k != 1 else "lamp", 0.25)
        return p
    return build


def stair(far):
    """A flight twelve metres up and twenty-four broad, running down toward +z between two plinths."""
    p = Piece()
    n = 3 if far else 14
    for k in range(n):
        y, z = 12 * (1 - k / n), -12 + 24 * k / n
        rise, run = 12 / n, 24 / n
        p.face([(-9, y, z), (-9, y, z + run), (9, y, z + run), (9, y, z)], "stone", 0.62)
        p.face([(-9, y, z + run), (-9, y - rise, z + run), (9, y - rise, z + run), (9, y, z + run)], "stone", 0.45)
    for side in (-1, 1):
        p.box((side * 10.5, 4, -2), (3, 20, 21), "glaze", 0.55, skip="y")
        p.box((side * 10.5, 14.4, -2), (3.6, 0.9, 21.6), "stone", 0.64)
        p.box((side * 10.5, 0, 11), (3.6, 9, 5), "glaze", 0.55, skip="y")
    return p


def lantern(far):
    """A light on a stone in the fairway."""
    p = Piece(2)
    p.lathe([(5.4, -8), (4.6, 1.2), (3.6, 2.2), (2.4, 2.6)], 5 if far else 10, "stone", tone=0.45)
    p.lathe([(2.4, 2.6), (1.1, 4), (0.75, 15), (1.7, 16), (1.7, 16.6)], 4 if far else 8, "glaze", tone=0.6)
    p.lathe([(1.2, 16.6), (1.5, 18.2), (1.2, 20)], 4 if far else 8, "lamp", tone=1.0)
    p.lathe([(2.2, 20), (1.6, 21.2), (0.3, 22.4), (0, 26)], 4 if far else 8, "brass")
    if not far:
        for k in range(4):
            a = TAU * (k + 0.5) / 4
            p.box((1.8 * math.cos(a), 18.3, 1.8 * math.sin(a)), (0.22, 3.6, 0.22), "brass", skip="yY")
        p.lathe([(2.0, 10), (2.0, 10.7)], 8, "brass")
    return p


def dial(far):
    """Half an armilla standing out of the sea, 100 m from its middle to its rim: glazed stone, its hours in brass."""
    p = Piece()
    n = 20 if far else 60
    a0, a1 = -0.13, math.pi + 0.13
    section = [(94, -5, "glaze"), (106, -5, "stone"), (108, -3, "brass"), (108, 3, "stone"), (106, 5, "glaze"), (94, 5, "brass"), (92.6, 3, "hollow"), (92.6, -3, "brass")]
    def at(i, s):
        a = a0 + (a1 - a0) * i / n
        return (s[0] * math.cos(a), s[0] * math.sin(a), s[1])
    for i in range(n):
        for j, s in enumerate(section):
            t = section[(j + 1) % len(section)]
            p.face([at(i, s), at(i, t), at(i + 1, t), at(i + 1, s)][::-1], s[2], 0.55)
    if not far:
        for k in range(37):
            a = math.pi * k / 36
            w = 0.022 if k % 6 else 0.05
            r0, r1 = (97.5, 102.5) if k % 6 else (95.5, 104.5)
            for side in (-1, 1):
                q = [(r * math.cos(a + d), r * math.sin(a + d), side * 5.15) for r, d in ((r0, -w / 5), (r1, -w / 5), (r1, w / 5), (r0, w / 5))]
                p.face(q if side > 0 else q[::-1], "lamp", 0.7 if k % 6 == 0 else 0.3)
    return p


# ---- what grows, and what the sea has cut

def rock(kind):
    def build(far):
        p = Piece(40 + kind)
        p.blob((0, 0.2, 0), [(1, 0.8, 0.9), (0.8, 1.7, 0.7), (1.3, 0.45, 1)][kind], 1 if far else 2, 0.13, "stone", (0.25, 0.42))
        return p
    return build


def cypress(far):
    p = Piece(50)
    sides, rows = (5, 3) if far else (8, 7)
    ring = []
    for j in range(rows + 1):
        t = j / rows
        r = 2.5 * math.sin(math.pi * min(0.08 + 0.95 * t ** 0.72, 1)) ** 0.8 * (1 - 0.35 * t)
        ring.append([((r * (1 + p.rng.uniform(-0.16, 0.16))) * math.cos(TAU * (k + 0.5 * j) / sides), 1.2 + 19 * t + p.rng.uniform(-0.4, 0.4), r * math.sin(TAU * (k + 0.5 * j) / sides)) for k in range(sides)])
    ring[-1] = [(0, 21, 0)] * sides
    for j in range(rows):
        for k in range(sides):
            a, b, c, d = ring[j][k], ring[j + 1][k], ring[j + 1][(k + 1) % sides], ring[j][(k + 1) % sides]
            p.face([a, b, d], "leaf", p.rng.uniform(0.2, 0.55))
            if j < rows - 1:
                p.face([b, c, d], "leaf", p.rng.uniform(0.2, 0.55))
    if not far:
        p.lathe([(0.5, -2), (0.4, 2)], 4, "bark")
    return p


def pine(far):
    """A stone pine: a leaning trunk that parts, under flat clouds of needles."""
    p = Piece(61)
    def limb(a, b, r0, r1, sides=4 if far else 5):
        a, b = Vector(a), Vector(b)
        along = (b - a).normalized()
        u = along.cross(Vector((0.3, 0, 1))).normalized()
        w = along.cross(u)
        for k in range(sides):
            q = []
            for end, r, kk in ((a, r0, k), (b, r1, k), (b, r1, k + 1), (a, r0, k + 1)):
                t = TAU * kk / sides
                q.append(tuple(end + (u * math.cos(t) + w * math.sin(t)) * r))
            p.face(q[::-1], "bark", 0.5)
    limb((0, -2, 0), (1.3, 9, 0.4), 0.8, 0.52)
    limb((1.3, 9, 0.4), (5.2, 15, 1.6), 0.45, 0.25)
    limb((1.3, 9, 0.4), (-2.6, 16.2, -1.4), 0.45, 0.25)
    if far:
        p.blob((1.2, 16.6, 0), (9.2, 3.2, 8), 1, 0.12, "leaf", (0.3, 0.6), cut=-0.5)
    else:
        limb((0.3, 11, 0), (1.4, 17, 3.6), 0.35, 0.2)
        for at, size in (((5.4, 16.2, 1.6), (6, 2.7, 5.2)), ((-3, 17.4, -1.6), (6.4, 2.9, 5.6)), ((1.6, 18.8, 3.4), (4.8, 2.3, 4.6))):
            p.blob(at, size, 2, 0.13, "leaf", (0.25, 0.7), cut=-0.45)
    return p


def bush(far):
    p = Piece(70)
    p.blob((0, 0.7, 0), (2.4, 1.7, 2.2), 1, 0.2, "leaf", (0.4, 0.8), cut=-0.4)
    return p


def reed(far):
    """A tuft that stands in a hand of water. Blue says how far each blade has room to swing."""
    p = Piece(80)
    for k in range(5 if far else 13):
        a, d = p.rng.uniform(0, TAU), p.rng.uniform(0, 1.5)
        x, z, h = d * math.cos(a), d * math.sin(a), p.rng.uniform(4, 7.4)
        lean, w, t = p.rng.uniform(0.2, 1.5), 0.13 if not far else 0.24, p.rng.uniform(0, TAU)
        c, s = math.cos(t), math.sin(t)
        bx, bz = x + lean * 0.35 * math.cos(a), z + lean * 0.35 * math.sin(a)
        p.face([(x - w * c, -1.5, z - w * s), (x + w * c, -1.5, z + w * s), (bx + w * c * 0.8, h * 0.6, bz + w * s * 0.8), (bx - w * c * 0.8, h * 0.6, bz - w * s * 0.8)], "leaf", 0.75)
        p.face([(bx - w * c * 0.8, h * 0.6, bz - w * s * 0.8), (bx + w * c * 0.8, h * 0.6, bz + w * s * 0.8), (x + lean * math.cos(a), h, z + lean * math.sin(a))], "leaf", 0.95)
    return p


def grass(far):
    """A tuft of dry grass, as wide as it is high."""
    p = Piece(83)
    for k in range(7 if far else 22):
        a, d = p.rng.uniform(0, TAU), 1.5 * math.sqrt(p.rng.random())
        x, z, h = d * math.cos(a), d * math.sin(a), p.rng.uniform(1.1, 2.6)
        lean, w, t = p.rng.uniform(0.3, 1.3), 0.12 if not far else 0.3, p.rng.uniform(0, TAU)
        c, s = w * math.cos(t), w * math.sin(t)
        p.face([(x - c, -0.4, z - s), (x + c, -0.4, z + s), (x + lean * math.cos(a), h, z + lean * math.sin(a))], "leaf", p.rng.uniform(0.75, 0.95))
    return p


def kelp(far):
    """Ribbons that stand up from the bed, one metre high to be stretched, and lean along the surface."""
    p = Piece(87)
    rows = 3 if far else 6
    for k in range(4 if far else 9):
        a, d = p.rng.uniform(0, TAU), p.rng.uniform(0.2, 2.6)
        x, z, t, far_ = d * math.cos(a), d * math.sin(a), p.rng.uniform(0, TAU), p.rng.uniform(1.5, 4)
        tall, wide = p.rng.uniform(0.7, 1), p.rng.uniform(0.22, 0.4)
        def at(j, side):
            f = j / rows
            w = side * wide * math.sin(math.pi * min(0.12 + 0.86 * f, 1))
            return (x + far_ * f ** 2.2 * math.cos(a) + w * math.cos(t + f), tall * f ** 0.8, z + far_ * f ** 2.2 * math.sin(a) + w * math.sin(t + f))
        for j in range(rows):
            p.face([at(j, -1), at(j, 1), at(j + 1, 1), at(j + 1, -1)], "leaf", 0.3 + 0.6 * j / rows)
    return p


def tholos(far):
    """A round temple the weather has had: steps, columns that stand, columns that broke, and a third of its ring of beams."""
    p = Piece(91)
    sides = 12 if far else 28
    p.lathe([(13.5, -3), (13.5, 0.7), (12.4, 0.7), (12.4, 1.4), (11.3, 1.4), (11.3, 2.1), (0, 2.1)], sides, "stone", tone=0.62)
    n = 12
    tall = [9.6, 9.6, 9.6, 9.6, 9.6, 6.1, 2.4, 0, 3.6, 7.4, 1.7, 9.6]
    for k, h in enumerate(tall):
        a = TAU * k / n
        x, z = 9.6 * math.cos(a), 9.6 * math.sin(a)
        if h == 9.6:
            column(p, x, z, 2.1, h, 0.78, 4 if far else 9)
        elif h:  # broken off aslant
            p.lathe([(1.05, 2.1), (1.05, 2.7), (0.78, 2.9), (0.74, 2.1 + h * 0.86), (0.3, 2.1 + h), (0, 2.1 + h * 0.9)], 4 if far else 9, "glaze", (x, 0, z), 0.5)
    for k in (11, 0, 1, 2, 3):
        a, b = TAU * k / n, TAU * (k + 1) / n
        if k == 3:
            break
        for r0, r1, y0, y1, is_ in ((8.7, 10.5, 11.7, 13.1, "glaze"), (8.4, 11, 13.1, 13.9, "stone")):
            q = [(r * math.cos(t), y, r * math.sin(t)) for t in (a - 0.06, b + 0.06) for r, y in ((r0, y0), (r1, y0), (r1, y1), (r0, y1))]
            for f in ((0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (3, 2, 1, 0), (4, 5, 6, 7)):
                p.face([q[i] for i in f], is_, 0.6)
    if not far:  # drums that rolled
        for x, z, t in ((15.2, 4.5, 0.4), (13.9, -8.2, 1.5), (-3.5, 2.2, 2.3)):
            y = 2.8 if math.hypot(x, z) < 11 else 0.7
            c, s = math.cos(t), math.sin(t)
            ring = [[(x + e * c - 0.86 * math.cos(TAU * i / 9) * s, y + 0.86 * math.sin(TAU * i / 9), z + e * s + 0.86 * math.cos(TAU * i / 9) * c) for i in range(9)] for e in (-1.3, 1.3)]
            for i in range(9):
                p.face([ring[0][i], ring[1][i], ring[1][(i + 1) % 9], ring[0][(i + 1) % 9]], "glaze", 0.45)
            p.face(ring[0][::-1], "stone", 0.5)
            p.face(ring[1], "stone", 0.5)
    return p


PIECES = {
    "span": span, "pier": pier, "impost": impost, "foot": foot, "ruin": ruin, "rotunda": rotunda, "tower": tower, "stoa": stoa,
    "house0": house(0), "house1": house(1), "house2": house(2), "house3": house(3), "stair": stair, "lantern": lantern, "dial": dial,
    "rock0": rock(0), "rock1": rock(1), "rock2": rock(2), "cypress": cypress, "pine": pine, "bush": bush, "reed": reed, "grass": grass,
    "kelp": kelp, "tholos": tholos,
}
STANDS = {"rotunda", "tower", "stoa", "house0", "house1", "house2", "house3", "stair", "cypress", "pine", "bush", "reed", "grass", "kelp", "tholos", "rock0", "rock1", "rock2"}
SMOOTH = {"glaze": 32, "stone": 32, "tile": 40, "brass": 50}
SKY = []
for i in range(64):  # evenly over the sphere
    y = 1 - 2 * (i + 0.5) / 64
    r, a = math.sqrt(1 - y * y), i * 2.399963
    SKY.append(Vector((r * math.cos(a), y, r * math.sin(a))))


def make(name, p, far):
    """Welds a piece, works out what sky each corner sees, and hands it to Blender (which has z up)."""
    index, verts = {}, []
    def weld(q):
        key = tuple(round(c, 3) for c in q)
        if key not in index:
            index[key] = len(verts)
            verts.append(q)
        return index[key]
    faces, how = [], []
    for f, h in zip(p.f, p.how):
        ids = []
        for i in f:
            j = weld(p.v[i])
            if not ids or ids[-1] != j:
                ids.append(j)
        if ids[0] == ids[-1]:
            ids.pop()
        if len(set(ids)) > 2:
            faces.append(ids)
            how.append(h)
    me = bpy.data.meshes.new(name)
    me.from_pydata([(x, -z, y) for x, y, z in verts], [], faces)
    if me.validate():
        print("mended", name)
    leafy = any(h[0] == FINISH["leaf"] for h in how)
    me.shade_smooth()
    me.set_sharp_from_angle(angle=math.radians(70 if leafy or name.startswith("rock") else 34))
    bv = [Vector(v) for v in verts]
    around = [tuple(f) for f in faces]
    if name.split("-")[0] in STANDS:
        n = len(bv)
        bv += [Vector((x, -0.02, z)) for x, z in ((-400, -400), (400, -400), (400, 400), (-400, 400))]
        around.append((n, n + 3, n + 2, n + 1))
    tree = BVHTree.FromPolygons(bv, around)
    layer = me.color_attributes.new("Color", "FLOAT_COLOR", "CORNER")
    reach = {"span": 60, "dial": 60, "tholos": 20, "tower": 40, "rotunda": 26}.get(name.split("-")[0], 14)
    seen = {}
    for poly, (finish, tone) in zip(me.polygons, how):
        for li in poly.loop_indices:
            nv = me.corner_normals[li].vector
            n = Vector((nv.x, nv.z, -nv.y))
            vi = me.loops[li].vertex_index
            key = (vi, round(n.x, 2), round(n.y, 2), round(n.z, 2))
            if key not in seen:
                c = poly.center
                inward = (Vector((c.x, c.z, -c.y)) - Vector(verts[vi])) * 0.06
                o = Vector(verts[vi]) + inward + n * 0.12
                open_ = total = 0.0
                for d in SKY:
                    w = d.dot(n)
                    if w <= 0.02:
                        continue
                    total += w
                    hit = tree.ray_cast(o, d, reach)
                    open_ += w if hit[0] is None else w * 0.75 * (hit[3] / reach) ** 1.5
                seen[key] = open_ / total
            layer.data[li].color = (seen[key], (finish + 0.5) / 8, tone, 1)
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    me.materials.append(bpy.data.materials.get("coast") or bpy.data.materials.new("coast"))
    return sum(len(f) - 2 for f in faces)


bpy.ops.wm.read_factory_settings(use_empty=True)
for name, build in PIECES.items():
    count = [make(name if not far else name + "-far", build(far), far) for far in (False, True)]
    print(f"{name:9} {count[0]:5} {count[1]:5}")
with tempfile.TemporaryDirectory() as tmp:
    raw = str(Path(tmp) / "coast.glb")
    bpy.ops.export_scene.gltf(filepath=raw, export_format="GLB", export_yup=True, export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_materials="EXPORT")
    subprocess.run(["npx", "gltfpack", "-i", raw, "-o", str(OUT), "-cc", "-kn", "-kv", "-vpf", "-vc", "8", "-vn", "8"], check=True, cwd=ROOT)
print(OUT, OUT.stat().st_size)
