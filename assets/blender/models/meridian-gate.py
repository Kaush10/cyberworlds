"""Meridian Gate: the monumental portal between worlds.

Two colossal stone wings rise from the sea. Their primary blades meet in a pointed arch and
clasp the sun disc at the apex; three gilt-tipped feathers part from each primary and rise free,
one of them snapped, its tip lying in the sea. Three nested astrolabe rings stand in the XZ plane
around a centre at z = 56; the outer ring runs in bronze roller yokes on the wings' inner faces,
and their lower arcs dip under the water so a craft skims straight through along Y. Awash
terraces, a broken processional causeway from -Y and four robed keepers give the gate its scale.
`open` swings the rings from tilted and slumped to aligned.
"""

import math
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import bpy  # noqa: E402
import cwlib as cw  # noqa: E402
import tidescript  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

PI = math.pi
V = Vector
CZ = 56.0
Y_AXIS = V((0, 1, 0))


# ---------------------------------------------------------------- curves and framing


def spline(ctrl, per=24):
    """Dense Catmull-Rom polyline through control points."""
    pts = [V(p) for p in ctrl]
    ext = [pts[0] * 2 - pts[1]] + pts + [pts[-1] * 2 - pts[-2]]
    out = []
    for i in range(1, len(ext) - 2):
        p0, p1, p2, p3 = ext[i - 1 : i + 3]
        for k in range(per):
            s = k / per
            out.append(0.5 * (2 * p1 + (p2 - p0) * s + (2 * p0 - 5 * p1 + 4 * p2 - p3) * s * s + (3 * p1 - p0 - 3 * p2 + p3) * s**3))
    out.append(pts[-1])
    return out


class Curve:
    """A polyline addressed by normalised arc length."""

    def __init__(self, points):
        self.pts = points
        self.acc = [0.0]
        for a, b in zip(points, points[1:]):
            self.acc.append(self.acc[-1] + (b - a).length)
        self.length = self.acc[-1]

    def point(self, t):
        s = max(0.0, min(1.0, t)) * self.length
        lo, hi = 0, len(self.acc) - 1
        while hi - lo > 1:
            mid = (lo + hi) // 2
            if self.acc[mid] <= s:
                lo = mid
            else:
                hi = mid
        span = self.acc[hi] - self.acc[lo]
        k = (s - self.acc[lo]) / span if span else 0.0
        return self.pts[lo].lerp(self.pts[hi], k)

    def tangent(self, t):
        e = 0.004
        return (self.point(min(1, t + e)) - self.point(max(0, t - e))).normalized()

    def frame(self, t):
        tan = self.tangent(t)
        side = tan.cross(Y_AXIS).normalized()
        return self.point(t), tan, side, side.cross(tan).normalized()


def put(obj, origin, xa, ya, za):
    """Transform mesh data into a frame given by three axes."""
    m = Matrix(((xa.x, ya.x, za.x, origin.x), (xa.y, ya.y, za.y, origin.y), (xa.z, ya.z, za.z, origin.z), (0, 0, 0, 1)))
    obj.data.transform(m)
    if m.to_3x3().determinant() < 0:
        obj.data.flip_normals()
    return obj


def tube(points, radius, mat, sides=8, up=(0, 0, 1), name="tube"):
    scale = radius if callable(radius) else (lambda t: radius)
    return cw.sweep(cw.circle(1.0, sides), points, mat, up=up, scale=scale, name=name)


def mirrored(profile):
    """Close a half profile given on the +dz side from the inner edge to the outer edge."""
    back = [(dr, -dz) for dr, dz in reversed(profile)]
    return profile + back[1:-1]


# ---------------------------------------------------------------- wing blades

# Normalised blade section: u across the blade (+1 faces the rings), v through it (+1 is +Y).
BACK_FACE = [(1.0, 0.5), (0.9, 0.8), (0.55, 0.86), (0.4, 0.88), (0.22, 1.0), (-0.22, 1.0), (-0.4, 0.88), (-0.55, 0.86), (-0.9, 0.8), (-1.0, 0.5)]
SECTION = (
    [(1.0, -0.5), (1.0, -0.18), (0.93, -0.1), (0.93, 0.1), (1.0, 0.18)]
    + BACK_FACE
    + [(-1.08, 0.2), (-1.08, -0.2)]
    + [(u, -v) for u, v in reversed(BACK_FACE)][:-1]
)


def face_level(u):
    """How far the broad face stands out at u, as a fraction of the half depth."""
    for (u0, v0), (u1, v1) in zip(BACK_FACE, BACK_FACE[1:]):
        if u1 <= u <= u0:
            return v0 + (v1 - v0) * (u - u0) / (u1 - u0)
    return 0.5


class Blade:
    def __init__(self, ctrl, thick, depth, spacing=3.5, ease=1.0, extra=()):
        self.curve = Curve(spline(ctrl))
        self.thick, self.depth = thick, depth
        n = max(8, int(self.curve.length / spacing))
        ts = {round((i / n) ** ease, 5) for i in range(n + 1)} | {round(t, 5) for t in extra}
        self.ts = sorted(ts)

    def at(self, t, u, v):
        p, _, side, up = self.curve.frame(t)
        return p + side * (u * self.thick(t) / 2) + up * (v * self.depth(t) / 2)

    def on_face(self, t, u, face, lift=0.0):
        """A point on the front (face -1, toward -Y) or back (+1) face, `lift` metres proud, with its frame."""
        p, tan, side, up = self.curve.frame(t)
        normal = up * face
        point = p + side * (u * self.thick(t) / 2) + normal * (face_level(u) * self.depth(t) / 2 + lift)
        return point, side, normal, tan

    def t_at_height(self, z, hi=0.5):
        lo = 0.0
        for _ in range(40):
            mid = (lo + hi) / 2
            if self.curve.point(mid).z < z:
                lo = mid
            else:
                hi = mid
        return lo

    def body(self, mat, name="blade", t0=0.0, t1=1.0, jag=0.0):
        """The blade between t0 and t1. A cut end below 1 or above 0 is left jagged by `jag` metres."""
        ts = sorted({t0, t1} | {t for t in self.ts if t0 < t < t1})
        loops = [self.loop(t) for t in ts]
        for t, loop in ((t0, loops[0]), (t1, loops[-1])):
            if jag and 0 < t < 1:
                tan = self.curve.tangent(t)
                loop[:] = [v + tan * random.uniform(-jag, jag) for v in loop]
        return cw.loft(loops, mat, name=name)

    def loop(self, t, swell=1.0):
        p, _, side, up = self.curve.frame(t)
        return [p + side * (u * swell * self.thick(t) / 2) + up * (v * swell * self.depth(t) / 2) for u, v in SECTION]

    def collar(self, t, mat, swell=1.07, half=1.4):
        dt = half / self.curve.length
        return cw.loft([self.loop(t + k * dt, s) for k, s in ((-1.6, 0.985), (-1, swell), (1, swell), (1.6, 0.985))], mat, name="collar")

    def sheath(self, t0, t1, mat, swell=1.02):
        """A skin over part of the blade: a tide stain, or a metal-clad tip."""
        ts = [t0] + [t for t in self.ts if t0 < t < t1] + [t1]
        return cw.loft([self.loop(t, swell) for t in ts], mat, name="sheath")

    def edge_glow(self, t0, t1):
        sec = [(0.925, -0.06), (0.962, -0.06), (0.962, 0.06), (0.925, 0.06)]
        ts = [t for t in self.ts if t0 <= t <= t1]
        return cw.loft([[self.at(t, u, v) for u, v in sec] for t in ts], "glow", name="edge_glow")

    def band(self, t0, t1, u0, width, face, mat="alabaster_dark", proud=0.55):
        """A relief band laid along a broad face."""
        ts = [t for t in self.ts if t0 <= t <= t1]
        loops = []
        for t in ts:
            hw = width / (self.thick(t) / 2)
            loop = []
            for du, lift in ((-hw, -0.15), (hw, -0.15), (hw * 0.8, proud), (-hw * 0.8, proud)):
                loop.append(self.on_face(t, u0 + du, face, lift)[0])
            loops.append(loop)
        return cw.loft(loops, mat, name="relief_band")


def primary_ctrl():
    foot = [(109.5, 0, -10), (106.5, 0, -2), (102.5, 0, 16), (98.5, 0, 38), (96, 0, 56)]
    arc = []
    for k in range(1, 10):
        phi = math.radians(72.8 * k / 9)
        arc.append((-24 + 120 * math.cos(phi), 0, CZ + 120 * math.sin(phi)))
    return foot + arc


def flare(t, span=0.12):
    return max(0.0, 1 - t / span) ** 2


PRIMARY = dict(
    thick=lambda t: 6.5 + 19 * (1 - t) ** 1.2 + 10 * flare(t),
    depth=lambda t: 7.0 + 40 * (1 - t) ** 1.35 + 14 * flare(t),
)
FEATHERS = [
    # where it parts from the primary (primary t), how far it stands off its surface there,
    # how far it is set back in Y, the free (x, z) course to its tip, thick at the root
    (0.42, 3.0, 3.0, [(104, 108), (105.5, 140), (103, 168), (98, 186)], 14.0),
    (0.30, 4.0, 6.0, [(112, 80), (114, 110), (112, 136), (107, 152)], 13.0),
    (0.18, 5.0, 9.0, [(119, 50), (121, 76), (119, 98), (114, 112)], 12.0),
]


def taper(root, tip, power=1.1):
    return lambda t: tip + (root - tip) * (1 - t) ** power


def feather_ctrl(primary, t_split, stand, back, course):
    """A feather born inside the primary at the foot, parting from it at t_split and rising free to its tip."""
    pts = []
    for i in range(7):
        t = t_split * i / 6
        p, _, side, _ = primary.curve.frame(t)
        off = primary.thick(t) / 2 + (stand + 9.0) * (i / 6) ** 1.4 - 9.0
        pts.append(p - side * off + V((0, back * i / 6, 0)))
    return pts + [V((x, back, z)) for x, z in course]


TERRACE_TOP = 3.15
BROKEN_CORNER = [((11, 9, 2.6), (127, 49, -1.2), (9, -16, 24), 0.4), ((7, 6, 2.4), (133, 40, -1.6), (-12, 20, -8), 0.3)]


SNAP = (1, 0.74, V((136.0, -22.0, 1.2)), V((0.28, -0.96, -0.07)))


def build_wing(snapped=False):
    """A wing, built on the +X side. `snapped` breaks a feather and lays its tip in the sea. Returns (parts, blades)."""
    parts = []
    primary = Blade(primary_ctrl(), **PRIMARY)
    t_ground = primary.t_at_height(TERRACE_TOP + 0.1)
    primary.ts = sorted(set(primary.ts) | {t_ground, primary.t_at_height(TERRACE_TOP + 1.2)})
    parts.append(primary.body("alabaster", "primary"))
    parts.append(primary.edge_glow(t_ground + 0.01, 0.985))
    for t, mat in ((0.22, "alabaster_dark"), (0.46, "alabaster_dark"), (0.64, "bronze"), (0.8, "alabaster_dark"), (0.955, "bronze")):
        parts.append(primary.collar(t, mat, swell=1.05 if mat == "alabaster_dark" else 1.08, half=1.0 if mat == "bronze" else 1.8))
    for face in (-1, 1):
        parts.append(primary.band(0.05, 0.93, 0.62, 1.5, face))
        parts += band_roundels(primary, 0.06, 0.92, 0.62, face)
        parts += galleries(primary, face)
    blades = [primary]
    for i, (t_split, stand, back, course, root) in enumerate(FEATHERS):
        feather = Blade(feather_ctrl(primary, t_split, stand, back, course), taper(root, 0.8, 0.45), taper(9.0, 1.4, 0.7), spacing=3.4, ease=1.2)
        feather.t_end, feather.fallen = 1.0, None
        tip = [feather.sheath(0.9, 1.0, "brass", 1.05), feather.collar(0.9, "bronze", swell=1.1, half=0.6)]
        if snapped and i == SNAP[0]:
            feather.t_end = SNAP[1]
            parts.append(feather.body("alabaster", "feather", t1=SNAP[1], jag=1.6))
            parts.append(feather.edge_glow(0.3, SNAP[1] - 0.01))
            parts += fell(feather, [feather.body("alabaster", "feather", t0=SNAP[1], jag=1.6)] + tip)
        else:
            parts.append(feather.body("alabaster", "feather"))
            parts.append(feather.edge_glow(0.3, 0.97))
            parts += tip
        blades.append(feather)
    parts.append(primary.sheath(primary.t_at_height(-2.0), primary.t_at_height(9.0), "alabaster_dark", 1.012))
    parts += bearing_yoke(primary)
    parts += wing_foot(primary)
    return parts, blades


def fell(feather, pieces):
    """Lay the broken end of a feather in the sea, its break at SNAP's resting point."""
    _, t_break, rest, heading = SNAP
    root, tip = feather.curve.point(t_break), feather.curve.point(1.0)
    turn = (tip - root).normalized().rotation_difference(heading.normalized()).to_matrix().to_4x4()
    move = Matrix.Translation(rest) @ Matrix.Rotation(math.radians(-24), 4, heading.normalized()) @ turn @ Matrix.Translation(-root)
    for obj in pieces:
        obj.data.transform(move)
    feather.fallen = (move @ root, move @ tip, round(feather.thick(t_break) / 2 * 0.9, 2), 0.9)
    return pieces


def band_roundels(blade, t0, t1, u0, face, every=7.0):
    parts = []
    n = int((t1 - t0) * blade.curve.length / every)
    for i in range(n):
        t = t0 + (t1 - t0) * (i + 0.5) / n
        p, side, normal, tan = blade.on_face(t, u0, face, 0.5)
        if i % 2:
            r = min(1.15, blade.thick(t) * 0.09)
            boss = cw.lathe([(0, 0), (r, 0), (r, 0.25), (r * 0.7, 0.5), (0, 0.55)], "brass", 8, name="roundel")
        else:
            boss = cw.box((1.6, 2.6, 0.5), "alabaster", at=(0, 0, 0.2), taper=0.85, name="tablet")
        parts.append(put(boss, p, side, tan, normal))
    return parts


def arch_outline(w, h, n=8):
    pts = [(-w / 2, 0.0), (w / 2, 0.0)]
    spring = h - w / 2
    for k in range(n + 1):
        a = PI * k / n
        pts.append((w / 2 * math.cos(a), spring + w / 2 * math.sin(a) * 1.25))
    return pts


def opening(w, h, frame_mat="alabaster", void="basalt", leaf=None):
    """A doorway or gallery window in local space: x across, y out of the wall, z up."""
    outline = arch_outline(w, h)
    hole = cw.prism(outline, 0.5, void, name="opening")
    cw.place(hole, at=(0, 0.05, 0))
    rim = [V((x * 1.14, 0, z * 1.05)) for x, z in outline[2:]]
    rim = [V((w / 2 * 1.14, 0, -0.1))] + rim + [V((-w / 2 * 1.14, 0, -0.1))]
    frame = cw.sweep([(-0.28, -0.1), (0.28, -0.1), (0.2, 0.55), (-0.2, 0.55)], rim, frame_mat, up=(0, 1, 0), name="frame")
    parts = [hole, frame]
    if leaf:
        for sx in (-1, 1):
            door = cw.box((w / 2 - 0.1, 0.25, h - w / 2), leaf, at=(sx * (w / 4), 0.42, (h - w / 2) / 2), name="leaf")
            parts.append(door)
    return parts


def mount(parts, p, side, normal, tan):
    """Place local opening parts onto a face: x along `side`, y along `normal`, z along `tan`."""
    for obj in parts:
        put(obj, p, side, normal, tan)
    return parts


def galleries(blade, face):
    parts = []
    for i in range(7):
        t = 0.37 + 0.035 * i
        p, side, normal, tan = blade.on_face(t, -0.6, face, -0.1)
        parts += mount(opening(2.2, 4.6), p, side, normal, tan)
    return parts


def bearing_yoke(primary):
    """Bronze roller shoes that cradle the outer ring's rim at the wing's inner face."""
    parts = []
    rim = RINGS["outer"][0] + RINGS["outer"][1] + RIM
    for sy in (-1, 1):
        cheek = cw.box((8.6, 1.6, 14.0), "bronze", at=(rim + 1.4, sy * 7.0, CZ), bevel_width=0.3, segments=1, name="yoke_cheek")
        parts.append(cheek)
        for dz in (-5.2, 5.2):
            pin = cw.lathe([(0, -0.6), (1.6, -0.6), (1.9, -0.2), (1.9, 0.2), (1.6, 0.6), (0, 0.6)], "brass", 16, name="yoke_pin")
            cw.place(pin, at=(rim + 2.2, sy * 8.0, CZ + dz), rot=(90, 0, 0))
            parts.append(pin)
    for dz, r in ((0.0, 2.4), (-5.2, 1.5), (5.2, 1.5)):
        x = math.sqrt(rim**2 - dz**2) + r + 0.05
        roller = cw.lathe([(0, -6.2), (r * 0.8, -6.2), (r, -5.7), (r, 5.7), (r * 0.8, 6.2), (0, 6.2)], "brass", 20, name="roller")
        cw.place(roller, at=(x, 0, CZ + dz), rot=(90, 0, 0))
        parts.append(roller)
    t = primary.t_at_height(CZ)
    face_x = primary.at(t, 0.93, 0).x
    housing = cw.box((face_x - rim + 1.0, 22.0, 20.0), "alabaster_dark", at=((face_x + rim + 4.0) / 2, 0, CZ), bevel_width=0.6, segments=1, name="housing")
    band = cw.box((face_x - rim + 1.3, 22.4, 1.2), "brass", at=((face_x + rim + 4.0) / 2, 0, CZ + 8.6), bevel_width=0.2, segments=1, name="housing_band")
    band2 = cw.copy(band, at=(0, 0, -17.2))
    parts += [housing, band, band2]
    return parts


# ---------------------------------------------------------------- foot, terraces, stairs, lanterns


LANTERNS = []  # (base, height) of every lantern post, for its collider


def lantern(at, height=5.5):
    x, y, z = at
    LANTERNS.append((V(at), height))
    post = cw.lathe([(0, 0), (0.55, 0), (0.32, 0.8), (0.24, height), (0, height)], "bronze", 6, name="lantern_post")
    cage = cw.lathe([(0, height), (0.75, height), (0.55, height + 0.35), (0.55, height + 1.5), (0.85, height + 1.7), (0, height + 2.5)], "bronze", 6, name="lantern_cage")
    flame = cw.crystal(0.42, 1.2, "glow", sides=6, waist=0.5, jitter=0.0, name="lantern_flame")
    cw.place(flame, at=(0, 0, height + 0.3))
    parts = [post, cage, flame]
    for p in parts:
        cw.place(p, at=(x, y, z))
    return parts


def stair(x0, x1, y0, y1, z_top, steps, rise=0.5, axis="x", mat="alabaster"):
    """Steps descending from z_top. `axis` is the direction of descent: from x0 toward x1 (or y0 toward y1)."""
    parts = []
    for i in range(steps):
        z = z_top - rise * (i + 1)
        if axis == "x":
            k = (x1 - x0) / steps
            xa, xb = x0 + k * i, x0 + k * (i + 1)
            parts.append(cw.box((abs(xb - xa), abs(y1 - y0), 1.4), mat, at=((xa + xb) / 2, (y0 + y1) / 2, z + rise - 0.7), name="step"))
        else:
            k = (y1 - y0) / steps
            ya, yb = y0 + k * i, y0 + k * (i + 1)
            parts.append(cw.box((abs(x1 - x0), abs(yb - ya), 1.4), mat, at=((x0 + x1) / 2, (ya + yb) / 2, z + rise - 0.7), name="step"))
    return parts


def slab(size, centre, mat="alabaster", bevel=0.5, tilt=(0, 0, 0)):
    obj = cw.box(size, mat, bevel_width=bevel, segments=1, name="slab")
    return cw.place(obj, at=centre, rot=tilt)


STAIRS = []  # (first step, last step) of every flight cantilevered from a blade, for its collider


def blade_stair(blade, a, b, face=-1, rise=0.5):
    """A cantilevered flight climbing a broad face from world (x, z) `a` to `b`."""
    parts = []
    centres = []
    steps = max(2, int(abs(b[1] - a[1]) / rise))
    for i in range(steps):
        k = (i + 0.5) / steps
        x, z = a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k
        t = blade.t_at_height(z)
        p, _, side, up = blade.curve.frame(t)
        u = (V((x, 0, z)) - V((p.x, 0, p.z))).dot(side) / (blade.thick(t) / 2)
        y = face * face_level(max(-1, min(1, u))) * blade.depth(t) / 2
        run = abs(b[0] - a[0]) / steps + 0.25
        parts.append(cw.box((run, 2.6, 0.55), "alabaster", at=(x, y + face * 1.0, z), name="climb"))
        centres.append(V((x, y + face * 1.0, z)))
    STAIRS.append((centres[0], centres[-1]))
    return parts


def wing_foot(primary):
    parts = []
    # drowned base, sea terrace deck, upper terrace, and the corner the sea took
    parts.append(slab((60, 116, 1.2), (99, 0, -0.45), "alabaster_dark", 0.4))
    parts.append(slab((56, 108, 3.2), (100, 0, -1.05), "alabaster", 0.5))
    parts.append(slab((44, 84, 2.6), (102, 0, 1.85), "alabaster", 0.4))
    parts.append(slab((44.6, 84.6, 0.5), (102, 0, 0.7), "bronze", 0.15))
    for size, centre, tilt, bevel in BROKEN_CORNER:
        parts.append(slab(size, centre, "alabaster", bevel, tilt))
    parts += stair(123.4, 128.2, -14, 14, TERRACE_TOP, 5, rise=0.52, axis="x")
    # processional terraces before and behind the rings, with stairs into the water
    for sy in (-1, 1):
        parts.append(slab((46, 40, 2.0), (52, sy * 42, -1.6), "alabaster_dark", 0.4))
        parts.append(slab((40, 34, 2.6), (52, sy * 42, -0.75), "alabaster", 0.4))
        parts += stair(32, 27.5, sy * 26, sy * 58, 0.55, 6, axis="x")
        parts += stair(34, 70, sy * 59, sy * 64.2, 0.55, 6, axis="y")
        parts += stair(91, 113, sy * 40, sy * 44.6, TERRACE_TOP, 5, rise=0.52, axis="y")
        for x in (36, 54, 70):
            parts += lantern((x, sy * 57.5, 0.55), 5.0)
        for x in (83, 121):
            parts += lantern((x, sy * 38.5, TERRACE_TOP), 6.0)
    # doors at the foot and on the climb, and the climb itself
    for face in (-1, 1):
        t = primary.t_at_height(TERRACE_TOP + 4)
        p, side, normal, _ = primary.on_face(t, 0.42, face, -0.1)
        p.z = TERRACE_TOP
        parts += mount(opening(4.6, 9.0, leaf="bronze"), p, side, normal, V((0, 0, 1)))
    parts += blade_stair(primary, (111.5, TERRACE_TOP), (99.0, 16.5))
    parts += blade_stair(primary, (98.5, 17.0), (107.0, 28.5))
    for (x, z) in ((97.0, 16.6), (108.5, 28.6)):
        t = primary.t_at_height(z + 2)
        p, side, normal, _ = primary.on_face(t, 0.0, -1, 0)
        u = (V((x, 0, z)) - V((p.x, 0, p.z))).dot(side) / (primary.thick(t) / 2)
        p, side, normal, _ = primary.on_face(t, u, -1, -0.1)
        p.z = z
        parts += mount(opening(2.0, 3.8), p, side, normal, V((0, 0, 1)))
        parts.append(cw.box((4.0, 3.0, 0.5), "alabaster", at=(x, p.y - 1.3, z - 0.25), bevel_width=0.08, segments=1, name="landing"))
    return parts


# ---------------------------------------------------------------- crown

SUN_Z, SUN_R = 169.7, 12.0


def build_crown():
    """The sun disc the two wings clasp at the apex, with a plumb hanging to the rings."""
    sec = mirrored([(-2.2, 0.0), (-2.2, 2.4), (-1.6, 3.5), (-0.9, 3.5), (-0.6, 2.9), (0.6, 2.9), (0.9, 3.5), (1.6, 3.5), (2.2, 2.4), (2.2, 0.0)])
    disc = cw.ring(SUN_R, sec, "brass", 64, name="sun_disc")
    boss = [(0, 2.8), (3.0, 2.8), (3.2, 2.2), (5.6, 2.2), (5.8, 1.6), (8.4, 1.6), (8.6, 1.1), (SUN_R - 1.9, 1.1)]
    plate = cw.lathe(boss + [(r, -z) for r, z in reversed(boss)], "alabaster", 48, name="sun_plate")
    faces = [disc, plate]
    for sign in (1, -1):
        halo = cw.ring(7.0, [(-0.5, 0.0), (0.5, 0.0), (0.4, 0.4), (-0.4, 0.4)], "glow", 40, name="sun_glow")
        cw.place(halo, at=(0, 0, sign * 1.6), scale=(1, 1, sign))
        faces.append(halo)
        for k in range(12):
            stud = cw.crystal(0.45, 1.0, sides=6, waist=0.5, jitter=0.0, name="sun_stud") if k % 3 == 0 else cw.lathe([(0, 0), (0.55, 0), (0.4, 0.4), (0, 0.5)], "brass", 6, name="sun_stud")
            cw.place(stud, rot=(0 if sign > 0 else 180, 0, 0))
            cw.place(stud, at=(9.3 * math.cos(math.radians(30 * k)), 9.3 * math.sin(math.radians(30 * k)), sign * 1.05))
            faces.append(stud)
    heart = cw.crystal(2.6, 7.4, sides=8, waist=0.5, jitter=0.0, name="sun_heart")
    cw.place(heart, at=(0, 0, -3.7))
    faces.append(heart)
    for obj in faces:
        cw.place(obj, rot=(90, 0, 0))
    rays = []
    for k in range(-4, 5):
        length = (8.5, 4.0, 7.0, 3.6, 5.6)[abs(k)]
        width = 2.3 if k % 2 == 0 else 1.4
        ray = cw.prism([(SUN_R + 1.6, -width), (SUN_R + 1.6 + length, 0.0), (SUN_R + 1.6, width)], 2.6 if k % 2 == 0 else 1.8, "brass", bevel_width=0.08)
        cw.place(ray, rot=(0, -(90 + 15 * k), 0))
        rays.append(ray)
    rod_bottom = -SUN_R - 2.0 - 9.0
    rod = cw.lathe([(0, 0), (0.9, 0), (0.6, 0.6), (0.45, 8.0), (1.1, 8.6), (0, 9.0)], "brass", 8, name="plumb_rod")
    cw.place(rod, at=(0, 0, rod_bottom))
    bob = cw.crystal(1.3, 4.6, sides=6, waist=0.7, jitter=0.0, name="plumb_bob")
    cw.place(bob, rot=(0, 180, 0))
    cw.place(bob, at=(0, 0, rod_bottom + 0.4))
    parts = faces + rays + [rod, bob]
    for obj in parts:
        cw.place(obj, at=(0, 0, SUN_Z))
    return parts


# ---------------------------------------------------------------- rings

RINGS = {
    # name: inner radius, radial width, axial depth, body material, accent material, spin rad/s
    "inner": (62.0, 6.0, 6.5, "alabaster", "brass", 0.07),
    "mid": (69.0, 6.6, 8.0, "bronze", "brass", -0.045),
    "outer": (77.5, 7.5, 10.0, "alabaster", "bronze", 0.025),
}
LIP, SINK, RIM = 1.3, 0.7, 0.7
CRACK = 118.0


def ring_section(w, d):
    a, b = w / 2, d / 2
    half = [
        (-a, 0.0),
        (-a, b - 0.55),
        (-a + 0.55, b),
        (-a + LIP, b),
        (-a + LIP + 0.35, b - SINK),
        (a - LIP - 0.35, b - SINK),
        (a - LIP, b),
        (a - 0.55, b),
        (a, b - 0.55),
        (a, b * 0.42),
        (a + RIM, b * 0.3),
        (a + RIM, 0.0),
    ]
    return mirrored(half)


def on_ring(obj, angle, radius, face_z, sign):
    cw.place(obj, rot=(0 if sign > 0 else 180, 0, 0))
    cw.place(obj, at=(radius, 0, face_z))
    return cw.place(obj, rot=(0, 0, angle))


def gem(radius, angle, face_z, sign, size=1.0):
    bezel = cw.lathe([(0, -0.3), (1.0, -0.3), (1.05, 0.15), (0.85, 0.4), (0, 0.4)], "bronze", 10, name="bezel")
    stone = cw.crystal(0.62, 1.4, sides=6, waist=0.3, jitter=0.0, name="gem")
    for p in (bezel, stone):
        cw.place(p, scale=size)
        on_ring(p, angle, radius, face_z, sign)
    return [bezel, stone]


def glyph_panel(rc, angle, face_z, sign, width, mat, inlay, rng):
    """A panel let into the ring's face, inlaid with a word of the tide-readers' script read round the ring."""
    parts = [cw.box((width, 4.6, 0.5), mat, at=(0, 0, 0.1), bevel_width=0.1, segments=1, name="panel")]
    size = min(1.3, (width - 1.0) / 1.5)
    for u, mark in tidescript.line(rng, 3.8, 1.35 * size):
        verts, faces = cw.glyph(mark, (-0.25 * size, -u, 0.35), (0, -1, 0), (1, 0, 0), (0, 0, 1), size, proud=0.06, sink=0.05)
        parts.append(cw.mesh(verts, faces, inlay, "glyph"))
    for p in parts:
        on_ring(p, angle, rc, face_z, sign)
    return parts


def ticks(radius, face_z, start, end, step, sign, mat, lengths=(1.1, 0.8, 0.5)):
    parts = []
    n = int(round((end - start) / step))
    for i in range(n):
        major, mid = i % 10 == 0, i % 5 == 0
        length = lengths[0] if major else (lengths[1] if mid else lengths[2])
        width = 0.36 if major else (0.26 if mid else 0.18)
        tick = cw.box((length, width, 0.3), mat, at=(0, 0, 0.0), name="tick")
        parts.append(on_ring(tick, start + i * step, radius - length / 2, face_z, sign))
    return parts


def build_ring(key):
    r_in, w, d, mat, accent, _ = RINGS[key]
    rc, a, b = r_in + w / 2, w / 2, d / 2
    sec = ring_section(w, d)
    floor = b - SINK
    segments = {"outer": 160, "mid": 144, "inner": 128}[key]
    parts = []
    if key == "outer":
        parts.append(cw.ring(rc, sec, mat, segments, arc=(math.radians(CRACK + 1.0), math.radians(CRACK + 359.0)), name="ring_body"))
        parts += repair(rc, a, b, sec)
    else:
        parts.append(cw.ring(rc, sec, mat, segments, name="ring_body"))
    for sign in (1, -1):
        line = cw.ring(rc, [(-0.25, -0.2), (0.25, -0.2), (0.18, 0.2), (-0.18, 0.2)], "glow", 96, name="channel_glow")
        cw.place(line, at=(0, 0, sign * floor), scale=(1, 1, sign))
        parts.append(line)
    panel_w = w - 2 * LIP - 1.0
    rng = random.Random(f"script-{key}")
    if key == "outer":
        for sign in (1, -1):
            roll = cw.ring(rc - a + 0.3, cw.circle(0.36, 5), accent, 112, name="roll")
            cw.place(roll, at=(0, 0, sign * (b - 0.25)))
            parts.append(roll)
            parts += ticks(rc + a - 0.6, sign * b, 0, 360, 4, sign, "brass")
            for k in range(20):
                ang = 9 + 18 * k
                if abs(((ang - CRACK + 180) % 360) - 180) < 8:
                    continue
                if k % 5 == 2:
                    parts += gem(rc, ang, sign * floor, sign, 1.25)
                else:
                    parts += glyph_panel(rc, ang, sign * floor, sign, panel_w, "alabaster_dark", "brass", rng)
    elif key == "mid":
        for sign in (1, -1):
            for k in range(12):
                ang = 15 + 30 * k
                if k % 3 == 0:
                    parts += gem(rc, ang, sign * floor, sign, 1.1)
                else:
                    parts += glyph_panel(rc, ang, sign * floor, sign, panel_w, "verdigris", "brass", rng)
        for i in range(120):
            tooth = cw.box((0.9, 1.15, d * 0.46), "brass", at=(rc + a + RIM + 0.35, 0, 0), taper=0.7, name="tooth")
            cw.place(tooth, rot=(0, 0, i * 3.0))
            parts.append(tooth)
    else:
        for sign in (1, -1):
            parts += ticks(rc + a - 0.55, sign * b, 0, 360, 7.5, sign, "glow", (1.0, 0.75, 0.55))
            for k in range(8):
                ang = 22.5 + 45 * k
                if k % 2 == 0:
                    parts += gem(rc, ang, sign * floor, sign, 1.0)
                else:
                    parts += glyph_panel(rc, ang, sign * floor, sign, panel_w, "alabaster_dark", "brass", rng)
    return parts


def repair(rc, a, b, sec):
    """A cracked segment of the outer ring, set slightly askew and clamped in bronze."""
    filler = cw.ring(rc, [(dr * 0.985, dz * 0.985) for dr, dz in sec], "alabaster_dark", 3, arc=(math.radians(CRACK - 0.82), math.radians(CRACK + 0.82)), name="repair")
    cw.place(filler, at=(0, 0, 0.18), rot=(0, 0, 0.12))
    parts = [filler]
    for sign in (1, -1):
        plate = cw.box((2 * a * 0.8, 6.4, 0.45), "bronze", at=(0, 0, 0), bevel_width=0.1, segments=1, name="clamp")
        parts.append(on_ring(plate, CRACK, rc, sign * (b + 0.12), sign))
        for dx in (-a * 0.5, a * 0.5):
            for dy in (-2.4, 0.0, 2.4):
                rivet = cw.lathe([(0, 0), (0.42, 0), (0.42, 0.18), (0.2, 0.34), (0, 0.36)], "brass", 8, name="rivet")
                cw.place(rivet, at=(dx, dy, 0.22))
                parts.append(on_ring(rivet, CRACK, rc, sign * (b + 0.12), sign))
    strap = cw.box((0.45, 6.4, 2 * b + 1.0), "bronze", at=(rc - a - 0.22, 0, 0), bevel_width=0.1, segments=1, name="strap")
    parts.append(cw.place(strap, rot=(0, 0, CRACK)))
    return parts


# ---------------------------------------------------------------- keepers, causeway, ruins

KEEPER = [
    # z, half width, half depth, forward offset
    (-4.0, 6.6, 5.6, 0.0),
    (0.0, 6.2, 5.3, 0.0),
    (5.0, 5.4, 4.6, 0.1),
    (11.0, 4.6, 3.9, 0.2),
    (16.0, 4.3, 3.6, 0.3),
    (21.0, 4.8, 3.8, 0.4),
    (25.0, 5.7, 3.9, 0.3),
    (27.0, 5.2, 3.6, 0.3),
    (28.4, 3.2, 3.0, 0.6),
    (30.5, 3.4, 3.5, 1.2),
    (33.5, 2.9, 3.2, 1.9),
    (35.8, 2.2, 2.7, 2.6),
    (37.8, 1.2, 1.7, 3.6),
    (39.4, 0.2, 0.4, 4.8),
]
BREAK_Z = 16.0


def robe_loop(z, a, b, f, n=18, jag=0.0):
    loop = []
    fold = 0.05 * max(0.0, 1 - z / 24)
    for i in range(n):
        phi = math.tau * i / n
        c, s = math.cos(phi), math.sin(phi)
        k = 1 + fold * math.sin(7 * phi + z * 0.07)
        x = a * k * math.copysign(abs(c) ** 0.77, c)
        y = f + b * k * math.copysign(abs(s) ** 0.77, s)
        loop.append(V((x + random.uniform(-0.1, 0.1), y + random.uniform(-0.1, 0.1), z + random.uniform(-jag, jag * 0.3))))
    return loop


STAFF = V((3.6, 4.4, 0.0))


def staff(top):
    """A pilgrim's staff crowned with a hoop that holds a lantern, rising to `top`."""
    pole = tube([STAFF + V((0, 0, -3.0)), STAFF + V((0, 0, top - 4.6))], 0.5, "bronze", 6, up=(0, 1, 0), name="staff")
    hoop = cw.ring(2.3, cw.circle(0.32, 6), "brass", 20, name="staff_hoop")
    cw.place(hoop, at=STAFF + V((0, 0, top - 2.3)), rot=(90, 0, 0))
    flame = cw.crystal(0.7, 2.0, "glow", sides=6, waist=0.5, jitter=0.0, name="staff_flame")
    cw.place(flame, at=STAFF + V((0, 0, top - 3.4)))
    banner = cw.box((0.12, 2.4, 10.0), "cloth", at=(0, 1.35, -5.0), name="banner")
    cw.place(banner, rot=(-6, 0, 0))
    cw.place(banner, at=STAFF + V((0, 0, top - 4.4)))
    return [pole, hoop, flame, banner]


def keeper(at, yaw, broken=False):
    parts = []
    rows = [r for r in KEEPER if not broken or r[0] < BREAK_Z]
    loops = [robe_loop(*r) for r in rows]
    if broken:
        loops.append(robe_loop(BREAK_Z, 4.3, 3.6, 0.3, jag=2.4))
    parts.append(cw.loft(loops, "alabaster_dark", name="keeper"))
    parts.append(cw.loft([robe_loop(z, 4.42 * 1.07, 3.72 * 1.07, 0.26) for z in (13.3, 14.0, 14.7)], "bronze", name="belt"))
    if broken:
        pole = tube([STAFF + V((0, 0, -3.0)), STAFF + V((0, 0, 13.0))], 0.5, "bronze", 6, up=(0, 1, 0), name="staff")
        parts.append(cw.place(pole, rot=(0, 7, 0)))
    else:
        reach = [STAFF + V((-0.6, 0.0, 21.0)), V((-0.9, 4.9, 20.4))]
        for sx, hand in ((1, reach[0]), (-1, reach[1])):
            arm = [V((sx * 4.9, 0.3, 25.2)), V((sx * 5.6, 1.7, 21.8)), hand.lerp(V((sx * 5.6, 1.7, 21.8)), 0.45), hand]
            parts.append(tube(arm, lambda t: 1.65 - 0.4 * t, "alabaster_dark", 10, up=(0, 0, 1), name="sleeve"))
        grip = cw.lathe([(0, -1.0), (1.2, -0.8), (1.35, 0.0), (1.1, 0.8), (0, 1.0)], "alabaster_dark", 8, name="hands")
        cw.place(grip, at=STAFF + V((0, 0, 21.0)))
        face = cw.lathe([(0, -1.0), (1.2, -0.6), (1.3, 0.2), (0.9, 0.9), (0, 1.1)], "basalt", 8, name="face_void")
        cw.place(face, at=(0, 4.1, 31.2), scale=(1.5, 0.9, 1.7))
        parts += [grip, face] + staff(46.0)
    outward = 1 if at[0] > 0 else -1
    for p in parts:
        cw.place(p, scale=(outward, 1, 1))
        cw.place(p, at=at, rot=(0, 0, yaw))
    return parts


def fallen_keeper(at, rot):
    rows = [r for r in KEEPER if r[0] > BREAK_Z]
    loops = [robe_loop(BREAK_Z, 4.3, 3.6, 0.3, jag=2.0)] + [robe_loop(*r) for r in rows]
    body = cw.loft(loops, "alabaster_dark", name="keeper_fallen")
    cw.place(body, at=(0, 0, -24.0))
    return [cw.place(body, at=at, rot=rot)]


def drum(at, rot, radius=5.2, height=4.6):
    col = cw.fluted_column(radius, height, "alabaster_dark", flutes=18, depth=0.08, entasis=0.0, rows=2, per_flute=3, name="drum")
    cw.place(col, at=(0, 0, -height / 2))
    return [cw.place(col, at=at, rot=rot)]


CAUSEWAY = (-26.0, -314.0)


def causeway():
    """A drowned processional way from -Y: parapets, lantern posts and gateposts, much of it broken."""
    parts, standing = [], []
    rng = random.Random(11)
    seg = 14.0
    n = int((CAUSEWAY[0] - CAUSEWAY[1]) / seg)
    for sx in (-1, 1):
        for i in range(n):
            y = CAUSEWAY[0] - seg * (i + 0.5)
            roll = rng.random()
            if roll < 0.2 and i > 1:
                continue
            x = sx * 29.0
            sunk, tilt = 0.0, (0, 0, 0)
            if roll < 0.36 and i > 1:
                sunk, tilt = rng.uniform(0.8, 1.6), (rng.uniform(-6, 6), sx * rng.uniform(4, 12), rng.uniform(-3, 3))
            wall = cw.box((2.2, seg - 0.3, 3.6), "alabaster_dark", bevel_width=0.25, segments=1, name="parapet")
            coping = cw.box((3.0, seg - 0.1, 0.55), "alabaster", at=(0, 0, 2.05), bevel_width=0.15, segments=1, name="coping")
            for p in (wall, coping):
                cw.place(p, rot=tilt)
                cw.place(p, at=(x, y, -sunk))
            parts += [wall, coping]
            standing.append(((x, y, -sunk), tilt))
            if not sunk:
                if i % 2 == 0:
                    parts += lantern((x, y + seg / 2 - 0.4, 2.3), 4.6)
    for sx in (-1, 1):
        post = cw.box((6.5, 6.5, 18.0), "alabaster", at=(0, 0, 9.0 - 3.0), bevel_width=0.4, segments=1, taper=0.78, name="gatepost")
        crown = cw.box((7.6, 7.6, 1.2), "bronze", at=(0, 0, 15.6 - 3.0), bevel_width=0.2, segments=1, name="gatepost_cap")
        pieces = [post, crown]
        if sx < 0:
            for p in pieces:
                cw.place(p, rot=(0, 78, 18))
                cw.place(p, at=(sx * 40.0, CAUSEWAY[1] + 4.0, -1.8))
        else:
            for p in pieces:
                cw.place(p, at=(sx * 32.5, CAUSEWAY[1], 0))
            pieces += lantern((sx * 32.5, CAUSEWAY[1], 13.2), 1.0)
        parts += pieces
    return parts, standing


KEEPERS = [((42.0, -80.0), 14.0, False), ((-42.0, -80.0), -14.0, False), ((47.0, -140.0), 8.0, False), ((-47.0, -140.0), -8.0, True)]
DRUMS = [
    ((64.0, -96.0, 1.6), (90, 0, 20)),
    ((-70.0, -100.0, 1.2), (90, 8, -35)),
    ((86.0, -74.0, -0.6), (14, 22, 0)),
    ((-66.0, -150.0, 1.8), (90, 0, 70)),
    ((40.0, 76.0, 1.4), (90, 0, 5)),
    ((-38.0, 92.0, 1.0), (90, 12, 40)),
    ((-82.0, -70.0, -2.0), (0, 0, 0)),
    ((-82.4, -69.6, 2.5), (5, -4, 12)),
]


# ---------------------------------------------------------------- colliders


def flip(p, side):
    return V((p[0] * side, p[1], p[2]))


# The blade section as three nested boxes, (half across, half through) as fractions of thick and depth.
SECTION_BOXES = ((1.04, 0.5), (0.9, 0.82), (0.3, 1.0))
BLADE_STEP = 8.0


def collide_tilted(centre, size, turn, side):
    """A box in the frame `turn`, mirrored onto the left wing when `side` is -1."""
    mirror = Matrix.Diagonal((side, 1, 1))
    cw.collide_box(tuple(mirror @ V(centre)), tuple(size), rotation=mirror @ turn.to_3x3())


def collide_blade(blade, t0, t1, side):
    """Boxes along a blade in its own frame, step by step, so its lean, taper and flared foot are all followed."""
    steps = max(1, round((t1 - t0) * blade.curve.length / BLADE_STEP))
    for k in range(steps):
        ta, tb = t0 + (t1 - t0) * k / steps, t0 + (t1 - t0) * (k + 1) / steps
        _, tan, across, up = blade.curve.frame((ta + tb) / 2)
        turn = Matrix((tan, across, up)).transposed()
        for hu, hv in SECTION_BOXES:
            local = []
            for t in (ta, (ta + tb) / 2, tb):
                p = blade.curve.point(t)
                for su in (-1, 1):
                    for sv in (-1, 1):
                        local.append(turn.transposed() @ (p + across * (su * hu * blade.thick(t) / 2) + up * (sv * hv * blade.depth(t) / 2)))
            lo = V([min(q[i] for q in local) for i in range(3)])
            hi = V([max(q[i] for q in local) for i in range(3)])
            collide_tilted(turn @ ((lo + hi) / 2), hi - lo, turn, side)


def collide_keeper(at, yaw, broken):
    """Robe, shoulders and hood; a whole keeper also holds up its staff and lantern hoop."""
    outward = 1 if at[0] > 0 else -1
    turn = Matrix.Rotation(math.radians(yaw), 3, "Z")

    def place(p):
        return tuple(turn @ V((p[0] * outward, p[1], p[2])) + V(at))

    cw.collide_cone(place((0, 0, -1.0)), place((0, 0.3, 15.0)), 6.3, 4.4)
    if broken:
        return
    cw.collide_capsule(place((0, 0.3, 15.0)), place((0, 0.4, 21.0)), 4.8)
    cw.collide_capsule(place((-5.0, 0.4, 25.0)), place((5.0, 0.4, 25.0)), 2.4)
    cw.collide_capsule(place((0, 1.0, 28.0)), place((0, 3.6, 37.4)), 3.0)
    cw.collide_capsule(place(STAFF + V((0, 0, 24.0))), place(STAFF + V((0, 0, 41.4))), 0.7)
    cw.collide_ring(place(STAFF + V((0, 0, 43.7))), tuple(turn @ V((0, 1, 0))), 2.3, 0.55)


def colliders(wings, parapets):
    """`wings` pairs each side (+1 right, -1 left) with the blades built for it on the +X side."""
    for side, blades in wings:
        primary = blades[0]
        t_bearing = primary.t_at_height(CZ)

        def box(c, s):
            cw.collide_box((side * c[0], c[1], c[2]), s)

        box((99.5, 0, -0.95), (61, 116, 3.0))
        box((102, 0, 1.85), (42, 80, 2.6))
        for sy in (-1, 1):
            box((50.5, sy * 42, -0.75), (45, 34, 2.6))
        rim = RINGS["outer"][0] + RINGS["outer"][1] + RIM
        face_x = primary.at(t_bearing, 0.93, 0).x
        box(((face_x + rim + 2.0) / 2, 0, CZ), (face_x - rim + 0.6, 22, 20))
        for sy in (-1, 1):
            box((rim + 1.4, sy * 7.4, CZ), (8.8, 2.4, 14.2))
        for size, centre, tilt, _ in BROKEN_CORNER:
            collide_tilted(centre, size, cw_turn(tilt), side)
        collide_blade(primary, primary.t_at_height(-2.0), 0.985, side)
        for feather in blades[1:]:
            collide_blade(feather, 0.18, feather.t_end, side)
            if feather.fallen:
                a, b, ra, rb = feather.fallen
                cw.collide_cone(flip(a, side), flip(b, side), ra, rb)
    # the sun disc: its rim, its plate, its rays and the plumb beneath
    cw.collide_drum((0, 0, SUN_Z), (0, 1, 0), SUN_R + 2.2, 3.5)
    cw.collide_capsule((0, -3.2, SUN_Z), (0, 3.2, SUN_Z), 2.6)
    for k in range(-4, 5):
        length, width = (8.5, 4.0, 7.0, 3.6, 5.6)[abs(k)], 2.3 if k % 2 == 0 else 1.4
        ray = V((-math.sin(math.radians(15 * k)), 0, math.cos(math.radians(15 * k))))
        centre = V((0, 0, SUN_Z))
        cw.collide_cone(tuple(centre + ray * (SUN_R + 1.6 + 0.6 * width)), tuple(centre + ray * (SUN_R + 1.2 + length)), width * 0.75, 0.4)
    cw.collide_capsule((0, 0, SUN_Z - SUN_R - 2.0), (0, 0, SUN_Z - SUN_R - 14.5), 1.4)
    # Each ring in its own turning frame: one torus round enough to take in the corners of its squared section, and
    # pushed outward on the toothed middle ring.
    for key, shift in (("outer", 0.0), ("mid", 0.4), ("inner", 0.0)):
        r_in, w, d = RINGS[key][:3]
        half = (w + RIM) / 2
        cw.collide_ring((0, 0, 0), (0, 0, 1), round(r_in + half + shift, 3), round(math.hypot(half, d / 2) * 0.82, 2), mover=f"spin_ring_{key}")
    for (x, y), yaw, broken in KEEPERS:
        collide_keeper((x, y, 0.0), yaw, broken)
    lying = Matrix.Translation((-64.0, -128.0, -1.6)) @ cw_turn((8, 96, 40))
    cw.collide_cone(tuple(lying @ V((0, 0.3, BREAK_Z - 22.0))), tuple(lying @ V((0, 0.4, 1.0))), 4.4, 5.4)
    cw.collide_cone(tuple(lying @ V((0, 0.4, 3.0))), tuple(lying @ V((0, 2.6, 12.5))), 3.8, 1.6)
    for centre, tilt in parapets:
        collide_tilted(V(centre) + cw_turn(tilt) @ V((0, 0, 0.26)), (3.0, 13.9, 4.13), cw_turn(tilt), 1)
    cw.collide_box((32.5, CAUSEWAY[1], 6.0), (6.5, 6.5, 18.0))
    fallen = Matrix.Translation((-40.0, CAUSEWAY[1] + 4.0, -1.8)) @ cw_turn((0, 78, 18))
    collide_tilted(fallen @ V((0, 0, 6.3)), (6.6, 6.6, 18.6), fallen, 1)
    for a, b in STAIRS:
        cw.collide_capsule(tuple(a), tuple(b), 1.3)
    for base, height in LANTERNS:
        cw.collide_capsule(tuple(base + V((0, 0, 0.4))), tuple(base + V((0, 0, height + 1.6))), 0.85)
    for (x, y, z), rot in DRUMS:
        cw.collide_drum((x, y, z), tuple(cw_turn(rot) @ V((0, 0, 1))), 5.2, 2.3)


def cw_turn(rot):
    """The turn `cw.place` gives for `rot` in degrees, as a 4x4 matrix."""
    return (Matrix.Rotation(math.radians(rot[2]), 4, "Z") @ Matrix.Rotation(math.radians(rot[1]), 4, "Y")
            @ Matrix.Rotation(math.radians(rot[0]), 4, "X"))


# ---------------------------------------------------------------- assemble


def main():
    cw.reset(seed=3)
    right, right_blades = build_wing()
    first_left, first_stair = len(LANTERNS), len(STAIRS)
    left, left_blades = build_wing(snapped=True)
    for p in left:
        cw.place(p, scale=(-1, 1, 1))
    for i in range(first_left, len(LANTERNS)):
        base, height = LANTERNS[i]
        LANTERNS[i] = (V((-base.x, base.y, base.z)), height)
    for i in range(first_stair, len(STAIRS)):
        STAIRS[i] = tuple(V((-p.x, p.y, p.z)) for p in STAIRS[i])
    body_parts = right + left
    body_parts += build_crown()
    for (x, y), yaw, broken in KEEPERS:
        body_parts += keeper((x, y, 0.0), yaw, broken)
    body_parts += fallen_keeper((-64.0, -128.0, -1.6), (8, 96, 40))
    for at, rot in DRUMS:
        body_parts += drum(at, rot)
    way, standing = causeway()
    body_parts += way
    body = cw.join(body_parts, "gate_body")

    mounts, rings = {}, {}
    for key in ("outer", "mid", "inner"):
        ring = cw.join(build_ring(key), f"spin_ring_{key}", origin=(0, 0, 0))
        cw.spin(ring, RINGS[key][5])
        mount = bpy.data.objects.new(f"ring_{key}_mount", None)
        bpy.context.scene.collection.objects.link(mount)
        mount.location = (0, 0, CZ)
        mount.rotation_euler = (math.radians(90), 0, 0)
        ring.parent = mount
        mounts[key], rings[key] = mount, ring
    bpy.context.view_layer.update()

    meshes = [body] + list(rings.values())
    cw.finish(meshes, max_edge=8.0, ao_distance=14.0, ao_samples=40)

    cw.socket("portal", (0, 0, CZ), radius=60)

    dormant = {"outer": ((98, 0, 0), 0.0), "mid": ((84, 0, 7), -0.55), "inner": ((95.5, 0, -11), -0.75)}
    timing = {"outer": (0.0, 0.55), "mid": (0.18, 0.75), "inner": (0.36, 0.96)}
    poses = {}
    for key, (rot, drop) in dormant.items():
        t0, t1 = timing[key]
        settle = (90 - (rot[0] - 90) * 0.06, -rot[1] * 0.06, -rot[2] * 0.06)
        poses[mounts[key]] = [
            (0.0, {"location": (0, 0, CZ + drop), "rotation_euler": rot}),
            (t0, {"location": (0, 0, CZ + drop), "rotation_euler": rot}),
            (t0 + (t1 - t0) * 0.8, {"location": (0, 0, CZ + 0.08), "rotation_euler": settle}),
            (t1, {"location": (0, 0, CZ), "rotation_euler": (90, 0, 0)}),
            (1.0, {"location": (0, 0, CZ), "rotation_euler": (90, 0, 0)}),
        ]
    cw.clip("open", poses, seconds=1.0)

    colliders(((1, right_blades), (-1, left_blades)), standing)
    cw.export("meridian-gate")


main()
