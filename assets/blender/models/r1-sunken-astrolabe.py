"""Realm 1, The Glass Meridian: the sunken astrolabe.

A colossal astronomical instrument drowned in the middle of the lagoon. Its engraved dial lies on the seabed
inside a broken rim of leaning pillars. Three graduated rings and a crystal sun in a bronze cage lie collapsed
across it; the `awaken` clip raises them into a tilted, nested gimbal centred high above the water.

Nodes
  astrolabe_base                            static dial, rim, pillars, fragments
  astrolabe_rise                            shared centre of every moving part
    limb_mount > spin_limb                  outer graduated ring with its throne and trunnions
    rete_mount > spin_rete                  openwork star map: rim, equator, off-centre ecliptic, star pointers
    core_mount > spin_core                  inner hour ring with axle spikes aimed at the heart
    heart > socket_heart                    faceted crystal sun in an open bronze cage
The clip lifts astrolabe_rise and turns the *_mount empties and heart; spin_* children only ever turn about their
local Z. The moving parts occupy disjoint spherical shells about the shared centre, so no pose can collide.
"""

import math
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import bmesh  # noqa: E402
import bpy  # noqa: E402
import cwlib as cw  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

TAU = cw.TAU
UP = Vector((0, 0, 1))
DIAL_Z = -13.0
SEABED = -16.0
CENTRE = (0.0, 0.0, 78.0)
CLIP_SECONDS = 14.0
DROWNED = (0.0, 0.0, -20.0)  # shared centre of the collapsed instrument, down in the well
HEART_RADIUS = 35.0
WELL = 40.0
PILLAR_RING = 152.0  # beyond the reach of the limb's throne, so nothing standing is ever swept by a ring
FLUTES, FLUTE_DEPTH = 12, 0.12  # of every pillar shaft, the depth as a fraction of its radius


class Acc:
    """Collects many small solids into one mesh per material."""

    def __init__(self):
        self.parts = {}

    def add(self, mat, verts, faces):
        vs, fs = self.parts.setdefault(mat, ([], []))
        base = len(vs)
        vs.extend(Vector(v) for v in verts)
        fs.extend(tuple(i + base for i in f) for f in faces)

    def frame_box(self, mat, centre, u, v, w, hu, hv, hw, taper=1.0, skip=0):
        """Box on axes u, v, w; `taper` shrinks the +w face; `skip` = -1 or 1 drops the hidden -w or +w face."""
        c = Vector(centre)
        verts = []
        for sw in (-1, 1):
            k = taper if sw > 0 else 1.0
            for sv in (-1, 1):
                for su in (-1, 1):
                    verts.append(c + u * (su * hu * k) + v * (sv * hv * k) + w * (sw * hw))
        faces = [(0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)]
        if skip != -1:
            faces.append((0, 2, 3, 1))
        if skip != 1:
            faces.append((4, 5, 7, 6))
        self.add(mat, verts, faces)

    def strip(self, mat, a, b, width, height, up=UP):
        """A bar from a to b, `height` along `up`."""
        a, b = Vector(a), Vector(b)
        d = b - a
        side = d.cross(up).normalized()
        self.frame_box(mat, (a + b) / 2, d.normalized(), side, up, d.length / 2, width / 2, height / 2)

    def tube(self, mat, path, radius, sides=6, normal=UP):
        verts = []
        for i, p in enumerate(path):
            t = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
            n = (normal - t * normal.dot(t)).normalized()
            b = t.cross(n)
            verts += [p + (n * math.cos(TAU * k / sides) + b * math.sin(TAU * k / sides)) * radius for k in range(sides)]
        faces = cw.grid_faces(len(path), sides, wrap_cols=True)
        faces += [tuple(reversed(range(sides))), tuple((len(path) - 1) * sides + k for k in range(sides))]
        self.add(mat, verts, faces)

    def build(self, name):
        return [cw.mesh(vs, fs, mat, f"{name}_{mat}") for mat, (vs, fs) in self.parts.items()]


def full_loop(half):
    """Mirror a top-half section (outer mid ... inner mid) into a closed loop."""
    return half + [(x, -z) for x, z in reversed(half[1:-1])]


def band_section(w, t):
    """A moulded ring section `2w` radial by `2t` axial: glow groove on the rim, roll, lands, scale channel, bead."""
    return full_loop([
        (w * 0.91, 0.0), (w * 0.91, t * 0.24), (w, t * 0.28), (w, t * 0.48), (w * 0.94, t * 0.66), (w * 0.84, t * 0.78),
        (w * 0.74, t * 0.8), (w * 0.72, t), (w * 0.58, t), (w * 0.56, t * 0.76), (-w * 0.48, t * 0.76), (-w * 0.5, t),
        (-w * 0.66, t), (-w * 0.72, t * 0.9), (-w * 0.86, t * 0.7), (-w * 0.96, t * 0.42), (-w, 0.0),
    ])


def rect(w, t, chamfer=0.25):
    c = chamfer * min(w, t)
    return [(w, -t + c), (w, t - c), (w - c, t), (-w + c, t), (-w, t - c), (-w, -t + c), (-w + c, -t), (w - c, -t)]


def polar(theta, r, z=0.0):
    return Vector((r * math.cos(theta), r * math.sin(theta), z))


def frame(theta):
    """Radial and tangent unit vectors at angle theta."""
    return Vector((math.cos(theta), math.sin(theta), 0)), Vector((-math.sin(theta), math.cos(theta), 0))


def collide_band(R, inner, outer, half, mover, count=2):
    """A flat ring from radius `inner` to `outer` and `half` thick, as `count` tori laid side by side."""
    step = (outer - inner - 2 * half) / (count - 1)
    for k in range(count):
        cw.collide_ring((0, 0, 0), UP, round(inner + half + k * step, 3), half, mover=mover)


def collide_radial(theta, r0, r1, ra, rb, mover, z=0.0):
    """A round cone along the radius at angle theta, from r0 (radius ra) to r1 (radius rb)."""
    cw.collide_cone(tuple(polar(theta, r0, z)), tuple(polar(theta, r1, z)), ra, rb, mover=mover)


def radial_lathe(profile, mat, theta, r, z=0.0, segments=16, inward=False):
    """A lathe whose axis points radially (outward, or inward) from radius r at angle theta."""
    obj = cw.lathe(profile, mat, segments=segments)
    cw.place(obj, rot=(0, -90 if inward else 90, 0))
    return cw.place(obj, at=tuple(polar(theta, r, z)), rot=(0, 0, math.degrees(theta)))


def gem(parts, theta, r, size, z=0.0, inward=False):
    """A rose-cut crystal in a bronze bezel, set on a ring edge and facing outward (or inward)."""
    s = size
    parts.append(radial_lathe([(0, -0.6 * s), (1.05 * s, -0.6 * s), (1.1 * s, 0.15 * s), (0.86 * s, 0.5 * s), (0.0, 0.42 * s)], "bronze", theta, r, z, 14, inward))
    rose = [(0, 0.2 * s), (0.74 * s, 0.24 * s), (0.66 * s, 0.55 * s), (0.4 * s, 0.85 * s), (0, 1.0 * s)]
    parts.append(radial_lathe(rose, "crystal", theta, r, z, 8, inward))


def graduated(acc, R, w, t, count, major=5, big=15, mats=("brass", "brass")):
    """Ticks standing in the scale channel on both faces of a band_section ring."""
    top = t * 0.88
    for k in range(count):
        th = TAU * k / count
        rad, tan = frame(th)
        if k % big == 0:
            a, b, half, h = -w * 0.38, w * 0.52, 0.26 + 0.002 * R, 0.5
        elif k % major == 0:
            a, b, half, h = -w * 0.05, w * 0.52, 0.18 + 0.0015 * R, 0.42
        else:
            a, b, half, h = w * 0.22, w * 0.52, 0.1 + 0.001 * R, 0.34
        for s in (1, -1):
            c = polar(th, R + (a + b) / 2, s * (top + h / 2 - 0.12))
            acc.frame_box(mats[0] if k % big else mats[1], c, rad, tan, UP, (b - a) / 2, half, h / 2 + 0.12, skip=-s)


def numerals(acc, R, w, t, count):
    """Small brass glyph bars in the inner half of the scale channel, every `count`th of a turn."""
    top = t * 0.88
    for k in range(count):
        th = TAU * (k + 0.5) / count
        rad, tan = frame(th)
        bars = 1 + (k * 7 + 3) % 4
        for i in range(bars):
            off = (i - (bars - 1) / 2) * 0.007 * R
            for s in (1, -1):
                c = polar(th + off / R, R - w * 0.26, s * (top + 0.16))
                acc.frame_box("brass", c, rad, tan, UP, w * 0.13, 0.12 + 0.0012 * R, 0.28, skip=-s)


def graduated_ring(parts, R, w, t, segments, body="bronze", band="alabaster", ticks=360, numeral_count=24):
    parts.append(cw.ring(R, band_section(w, t), body, segments=segments, name="band"))
    parts.append(cw.ring(R, rect(w * 0.53, t * 0.88, 0.15), band, segments=segments, name="scale"))
    parts.append(cw.ring(R + w * 0.9, [(w * 0.05, -t * 0.2), (w * 0.05, t * 0.2), (-w * 0.05, t * 0.2), (-w * 0.05, -t * 0.2)], "glow", segments=segments, name="rimglow"))
    acc = Acc()
    graduated(acc, R, w, t, ticks)
    if numeral_count:
        numerals(acc, R, w, t, numeral_count)
    parts += acc.build("ticks")


# ---------------------------------------------------------------- limb


def throne(parts, theta, r_base, thick):
    """The ornate lobed bracket of an astrolabe throne, pierced as a trefoil, with a shackle ring."""
    prof = [(-3.5, 16.0), (0.0, 16.0), (1.5, 15.0), (3.2, 12.0), (4.6, 10.6), (6.2, 11.8), (8.0, 9.6), (9.6, 8.0),
            (11.0, 8.9), (12.6, 6.4), (14.2, 5.0), (15.8, 3.4), (17.4, 1.6), (18.3, 0.0)]
    outline = [(hw, v) for v, hw in prof] + [(-hw, v) for v, hw in reversed(prof)]
    plate = cw.prism(outline, thick, "bronze", bevel_width=0.35, name="throne")
    holes = []
    for (u, v, rad) in ((0.0, 6.8, 2.3), (3.9, 4.3, 1.7), (-3.9, 4.3, 1.7), (0.0, 12.0, 1.4)):
        c = cw.lathe([(0, -thick), (rad, -thick), (rad, thick), (0, thick)], "bronze", segments=16)
        cw.place(c, at=(u, 0, v), rot=(90, 0, 0))
        holes.append(c)
    cw.cut(plate, *holes)
    jewel = cw.crystal(1.3, 3.2, sides=6, name="thronejewel")
    cw.place(jewel, at=(0, 0, 14.2), rot=(90, 0, 0))
    shackle = cw.ring(3.4, rect(0.7, 0.7, 0.3), "brass", segments=28, name="shackle")
    cw.place(shackle, at=(0, 0, 21.0), rot=(0, 90, 0))
    knob = cw.lathe([(0, 16.8), (1.6, 17.2), (1.9, 18.2), (0.9, 18.8), (0.8, 17.9), (0, 17.9)], "brass", segments=12)
    pieces = [plate, jewel, shackle, knob]
    for p in pieces:
        cw.place(p, rot=(90, 0, 0))  # outline v -> -Y, thickness -> Z
        cw.place(p, at=tuple(polar(theta, r_base)), rot=(0, 0, math.degrees(theta) + 90))
    parts += pieces
    # the plate in steps along its outline, then the shackle
    rad, tan = frame(theta)
    for (v0, w0), (v1, w1) in zip(prof, prof[1:] + [(19.0, 1.0)]):
        hw = max(w0, w1) + 0.2
        c = rad * (r_base + (v0 + v1) / 2)
        size = tan * (2 * hw) + rad * (v1 - v0)
        cw.collide_box(tuple(c), (abs(size.x), abs(size.y), thick + 0.7), yaw=0.0, mover="spin_limb")
    cw.collide_ring(tuple(rad * (r_base + 21.0)), tuple(tan), 3.4, 1.0, mover="spin_limb")


def build_limb(rng):
    R, w, t = 120.0, 6.0, 3.2
    parts = []
    graduated_ring(parts, R, w, t, 180, ticks=360, numeral_count=24)
    acc = Acc()
    # bronze trunnions: the gimbal pivots at 0 and 180 degrees
    for th in (0.0, math.pi):
        parts.append(radial_lathe([(0, -1.2), (4.0, -1.2), (4.0, 1.4), (4.6, 1.7), (4.6, 2.6), (3.2, 3.0), (2.8, 4.6), (3.6, 5.0),
                                   (3.6, 5.9), (1.4, 6.5), (0, 6.6)], "bronze", th, R + w - 0.6, 0, 20))
        parts.append(radial_lathe([(0, 5.6), (2.4, 5.6), (2.4, 6.9), (0, 7.4)], "brass", th, R + w - 0.6, 0, 14))
    # gems set around the rim, irregularly spaced so turning reads
    for th_deg, size in ((23, 1.5), (47, 1.1), (68, 1.1), (131, 1.5), (152, 1.1), (203, 1.8), (226, 1.1), (249, 1.1),
                         (292, 1.5), (311, 1.1), (338, 1.1)):
        gem(parts, math.radians(th_deg), R + w - 0.2, size * 1.2)
    # inner bead studs every 10 degrees
    for k in range(36):
        th = TAU * k / 36
        rad, tan = frame(th)
        acc.frame_box("brass", polar(th, R - w * 0.98), rad, tan, UP, 0.55, 0.8, t * 0.32)
    parts += acc.build("limbstuds")
    throne(parts, math.radians(90), R + w - 1.5, 4.4)
    collide_band(R, R - w - 0.4, R + w + 0.4, t, "spin_limb", count=3)
    for th in (0.0, math.pi):
        collide_radial(th, R + w + 0.4, R + w + 5.4, 4.4, 2.8, "spin_limb")
    for th_deg, size in ((23, 1.5), (131, 1.5), (203, 1.8), (292, 1.5)):
        collide_radial(math.radians(th_deg), R + w + 1.0, R + w + 1.0, size * 1.3, size * 1.3, "spin_limb")
    return parts


# ---------------------------------------------------------------- rete


def flame(length, width, hook, n=9):
    """Outline (u, v) of a flame-shaped star pointer, base at v = 0, curling toward +u at the tip."""
    right, left = [], []
    for i in range(n):
        s = i / (n - 1) * 0.97
        v = s * length
        uc = hook * s**2.6
        h = width * (0.55 + 0.6 * math.sin(math.pi * min(1.0, s * 1.5)) ** 0.8) * (1 - s) ** 0.75
        right.append((uc + h, v))
        left.append((uc - h * 0.75, v))
    return right + [(hook, length)] + list(reversed(left))


def pointer(parts, acc, theta, r0, length, width, hook, thick, inward=False):
    outline = flame(length, width, hook)
    blade = cw.prism(outline, thick, "bronze", name="pointer")
    edge = cw.prism([(u * 1.0, v) for u, v in outline], thick + 0.5, "brass", name="pointeredge")
    cw.place(edge, scale=(0.45, 1.0, 0.9), at=(hook * 0.25, 0, length * 0.02))
    star = cw.crystal(0.75 + 0.06 * length, 2.0 + 0.12 * length, sides=6, name="star")
    cw.place(star, at=(hook, 0, length - 0.6))
    sign = -1 if inward else 1
    for p in (blade, edge, star):
        cw.place(p, rot=(90, 0, 0))  # v -> -Y
        cw.place(p, rot=(0, 0, math.degrees(theta) + 90 if not inward else math.degrees(theta) - 90))
        cw.place(p, at=tuple(polar(theta, r0)))
    rad, tan = frame(theta)
    acc.frame_box("glow", polar(theta, r0 + sign * length * 0.28), rad, tan, UP, 0.55, 0.55, thick / 2 + 0.3)
    parts += [blade, edge, star]


def build_rete(rng):
    R, w, t = 88.0, 3.4, 2.1
    parts = []
    graduated_ring(parts, R, w, t, 150, ticks=180, numeral_count=12)
    acc = Acc()
    # equator ring
    parts.append(cw.ring(72.0, rect(1.1, 1.3, 0.3), "brass", segments=120, name="equator"))
    # the off-centre ecliptic, tangent to the rim on one side and the equator on the other
    ecl_off, ecl_r = 9.0, 78.0
    ecl_dir = math.radians(205)
    ox, oy = ecl_off * math.cos(ecl_dir), ecl_off * math.sin(ecl_dir)
    ecl = cw.ring(ecl_r, rect(1.9, 1.45, 0.3), "alabaster", segments=128, name="ecliptic")
    cw.place(ecl, at=(ox, oy, 0))
    parts.append(ecl)
    edge = [(0.32, -1.1), (0.32, 1.1), (-0.32, 1.1), (-0.32, -1.1)]
    parts.append(cw.place(cw.ring(ecl_r + 1.95, edge, "bronze", segments=128, name="eclipticrim"), at=(ox, oy, 0)))
    parts.append(cw.place(cw.ring(ecl_r - 1.95, edge, "bronze", segments=128, name="eclipticrim"), at=(ox, oy, 0)))
    for k in range(72):
        th = TAU * k / 72
        rad, tan = frame(th)
        zod = k % 6 == 0
        for s in (1, -1):
            c = Vector((ox, oy, 0)) + polar(th, ecl_r + (0.0 if zod else 0.9), s * 1.55)
            acc.frame_box("brass", c, rad, tan, UP, 1.6 if zod else 0.75, 0.32 if zod else 0.2, 0.3, skip=-s)
        if zod:
            g = Vector((ox, oy, 0)) + polar(th + TAU / 24, ecl_r - 0.6, 0)
            acc.frame_box("glow", g, rad, tan, UP, 0.6, 0.6, 1.6)
    # filigree struts between equator and rim
    for k in range(28):
        th0 = TAU * (k + 0.37 * (k % 3)) / 28
        bend = math.radians(4.5) * (1 if k % 2 else -1)
        path = [polar(th0 + bend * (3 * s * s - 2 * s**3) + bend * 0.6 * math.sin(math.pi * s), 72.6 + 12.4 * s) for s in [i / 6 for i in range(7)]]
        acc.tube("bronze", path, 0.55, sides=6)
    # star pointers, outward from the rim and inward from the equator, unevenly spread like a real rete
    stars = [(12, 11.0, 2.4, 1.6), (41, 7.0, 1.8, -1.2), (77, 13.5, 2.7, 2.2), (98, 6.5, 1.6, 1.0), (139, 10.0, 2.2, -1.8),
             (171, 8.0, 2.0, 1.4), (214, 12.5, 2.6, -2.0), (247, 6.0, 1.6, 1.1), (283, 9.0, 2.1, 1.6), (322, 11.5, 2.4, -1.7)]
    for deg, length, width, hook in stars:
        pointer(parts, acc, math.radians(deg), R + w - 0.5, length, width, hook, 1.7)
    for deg, length, width, hook in ((58, 3.4, 1.1, 0.7), (128, 3.0, 1.0, -0.6), (196, 3.5, 1.1, 0.8), (301, 3.1, 1.0, -0.7)):
        pointer(parts, acc, math.radians(deg), 70.8, length, width, hook, 1.4, inward=True)
    parts += acc.build("rete")
    collide_band(R, R - w - 0.3, R + w + 0.3, t, "spin_rete")
    cw.collide_ring((0, 0, 0), UP, 72.0, 1.5, mover="spin_rete")
    for k in (-1, 1):
        cw.collide_ring((ox, oy, 0), UP, ecl_r + 0.75 * k, 1.55, mover="spin_rete")
    for k in range(28):
        th0 = TAU * (k + 0.37 * (k % 3)) / 28
        bend = math.radians(4.5) * (1 if k % 2 else -1)
        joints = [polar(th0 + bend * (3 * s * s - 2 * s**3) + bend * 0.6 * math.sin(math.pi * s), 72.6 + 12.4 * s) for s in (0.0, 0.5, 1.0)]
        for a, b in zip(joints, joints[1:]):
            cw.collide_capsule(tuple(a), tuple(b), 0.9, mover="spin_rete")
    for deg, length, width, hook in stars:
        th = math.radians(deg)
        rad, tan = frame(th)
        base = polar(th, R + w - 0.5 + 0.15 * length) + tan * (hook * 0.15**2.6)
        tip = polar(th, R + w - 0.5 + 1.06 * length + 0.4) + tan * hook
        cw.collide_cone(tuple(base), tuple(tip), width * 0.9, 0.8 + 0.06 * length, mover="spin_rete")
    for deg in (58, 128, 196, 301):
        collide_radial(math.radians(deg), 70.0, 68.4, 1.1, 0.8, "spin_rete")
    return parts


# ---------------------------------------------------------------- core


def build_core(rng):
    R, w, t = 50.0, 4.0, 3.0
    parts = []
    sec = full_loop([(w, 0.0), (w, t * 0.55), (w * 0.86, t * 0.72), (w * 0.8, t), (-w * 0.5, t), (-w * 0.62, t * 0.8),
                     (-w * 0.84, t * 0.74), (-w * 0.9, t * 0.3), (-w * 0.8, 0.0)])
    parts.append(cw.ring(R, sec, "basalt", segments=120, name="core"))
    parts.append(cw.ring(R + w * 0.98, rect(0.55, t * 0.62, 0.3), "bronze", segments=120, name="coreband"))
    parts.append(cw.ring(R - w * 0.86, [(0.3, -t * 0.2), (0.3, t * 0.2), (-0.3, t * 0.2), (-0.3, -t * 0.2)], "glow", segments=120, name="coreglow"))
    parts.append(cw.ring(R + w * 0.1, rect(w * 0.62, t * 1.1, 0.2), "alabaster", segments=120, name="coreface"))
    acc = Acc()
    for k in range(24):
        th = TAU * k / 24
        rad, tan = frame(th)
        big = k % 6 == 0
        # hour bosses on the outer rim
        acc.frame_box("bronze", polar(th, R + w + (1.6 if big else 1.1)), rad, tan, UP, 1.6 if big else 1.1, 1.9 if big else 1.3, t * (0.95 if big else 0.7), taper=0.72)
        for s in (1, -1):
            acc.frame_box("brass", polar(th, R + w * 0.1, s * (t * 1.1 + 0.2)), rad, tan, UP, w * 0.55, 0.35 if big else 0.22, 0.32, skip=-s)
            acc.frame_box("brass", polar(th + TAU / 48, R + w * 0.35, s * (t * 1.1 + 0.15)), rad, tan, UP, w * 0.25, 0.15, 0.26, skip=-s)
        if big:
            gem(parts, th, R + w + 3.0, 1.3)
    parts += acc.build("corebosses")
    # axle spikes aimed at the heart
    for th in (math.pi / 2, 3 * math.pi / 2):
        parts.append(radial_lathe([(0, -1.0), (2.8, -1.0), (2.8, 0.6), (3.3, 0.9), (3.3, 1.8), (2.0, 2.3), (1.6, 3.9), (2.1, 4.2),
                                   (2.1, 4.8), (0.5, 5.8), (0, 6.0)], "bronze", th, R - w + 0.6, 0, 14, inward=True))
        collide_radial(th, R - w - 0.4, R - w - 4.0, 3.2, 1.9, "spin_core")
    collide_band(R, R - w * 0.9 - 0.2, R + w + 0.9, t + 0.2, "spin_core")
    for k in range(24):
        th = TAU * k / 24
        rad, tan = frame(th)
        big = k % 6 == 0
        reach = 4.6 if big else 2.4
        size = rad * reach + tan * (3.8 if big else 2.6)
        cw.collide_box(tuple(polar(th, R + w + reach / 2)), (abs(size.x), abs(size.y), t * (1.9 if big else 1.4)), mover="spin_core")
    return parts


# ---------------------------------------------------------------- heart


def needle(d, inner, shoulder, width, tip, sides=6):
    """A fine crystal ray along unit vector d: hidden root at `inner`, widest at `shoulder`, sharp at `tip` (metres)."""
    side = d.cross(UP if abs(d.z) < 0.9 else Vector((1, 0, 0))).normalized()
    up = d.cross(side)
    verts = [d * inner]
    for i in range(sides):
        a = TAU * i / sides
        verts.append(d * shoulder + (side * math.cos(a) + up * math.sin(a)) * width)
    verts.append(d * tip)
    faces = []
    for i in range(sides):
        j = i % sides + 1
        k = (i + 1) % sides + 1
        faces += [(0, k, j), (j, k, sides + 1)]
    return cw.mesh(verts, faces, "crystal_heart", "ray")


def build_heart():
    """A cut crystal sun in an open bronze cage, all within HEART_RADIUS: an 80-facet stone, and fine rays from the
    vertices of its icosahedron (long) and the centres of its faces (short)."""
    parts = []
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=0, radius=1.0)
    bm.faces.ensure_lookup_table()
    long_rays = [v.co.normalized() for v in bm.verts]
    short_rays = [f.calc_center_median().normalized() for f in bm.faces]
    bm.free()
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=9.0)
    data = bpy.data.meshes.new("sun")
    bm.to_mesh(data)
    bm.free()
    verts = [v.co.copy() for v in data.vertices]
    faces = [tuple(p.vertices) for p in data.polygons]
    bpy.data.meshes.remove(data)
    parts.append(cw.mesh(verts, faces, "crystal_heart", "sun"))
    cw.collide_capsule((0, 0, 0), (0, 0, 0), max(v.length for v in verts) - 0.6, mover="heart")
    for rays, shoulder, width, tip in ((long_rays, 9.3, 0.95, 26.0), (short_rays, 8.9, 0.6, 19.5)):
        for d in rays:
            parts.append(needle(d, 5.5, shoulder, width, tip))
            cw.collide_cone(tuple(d * shoulder), tuple(d * (tip - 1.0)), width, 0.1, mover="heart")
    R = 29.0
    meridian = full_loop([(1.0, 0.0), (1.0, 0.5), (0.6, 0.85), (-0.6, 0.85), (-1.0, 0.5), (-1.0, 0.0)])
    for k in range(3):
        m = cw.ring(R, meridian, "bronze", segments=80, name="meridian")
        parts.append(cw.place(m, rot=(90, 0, 60 * k + 15)))
        phi = math.radians(60 * k + 15)
        cw.collide_ring((0, 0, 0), (math.sin(phi), -math.cos(phi), 0), R, 1.2, mover="heart")
    eq = full_loop([(1.9, 0.0), (1.9, 0.25), (2.1, 0.35), (2.1, 0.9), (1.7, 1.3), (-1.4, 1.3), (-1.9, 0.9), (-2.0, 0.0)])
    parts.append(cw.ring(R + 0.5, eq, "bronze", segments=96, name="equator"))
    parts.append(cw.ring(R + 0.5 + 1.95, [(0.12, -0.18), (0.12, 0.18), (-0.12, 0.18), (-0.12, -0.18)], "glow", segments=96, name="eqglow"))
    for zz in (-19.0, 19.0):
        rr = math.sqrt(R * R - zz * zz)
        parts.append(cw.place(cw.ring(rr, rect(0.8, 0.6, 0.3), "brass", segments=64, name="tropic"), at=(0, 0, zz)))
        cw.collide_ring((0, 0, zz), UP, rr, 1.0, mover="heart")
    collide_band(R + 0.5, R - 1.8, R + 2.5, 1.3, "heart")
    acc = Acc()
    for k in range(48):
        th = TAU * k / 48
        rad, tan = frame(th)
        for s in (1, -1):
            acc.frame_box("brass", polar(th, R + 0.6, s * 1.45), rad, tan, UP, 0.8 if k % 4 else 1.3, 0.16, 0.25, skip=-s)
    parts += acc.build("heartticks")
    for s in (1, -1):
        fin = cw.lathe([(0, 26.0), (6.2, 26.6), (6.6, 28.0), (4.6, 29.2), (2.6, 29.6), (2.1, 31.0), (2.9, 31.5), (2.6, 32.4),
                        (0.9, 33.2), (0.5, 34.6), (0, 35.0)], "bronze", segments=18)
        if s < 0:
            cw.place(fin, scale=(1, 1, -1))
        parts.append(fin)
        parts.append(cw.place(cw.crystal(1.1, 3.4, sides=6, name="finialjewel"), at=(0, 0, s * 30.2), rot=(0 if s > 0 else 180, 0, 0)))
        cw.collide_ring((0, 0, s * 27.6), UP, 4.4, 2.2, mover="heart")
        cw.collide_cone((0, 0, s * 29.6), (0, 0, s * 33.6), 2.6, 1.0, mover="heart")
    return parts


# ---------------------------------------------------------------- base

F_UP = (math.radians(104), math.radians(127))  # rim sector heaved out of the water
F_DOWN = (math.radians(279), math.radians(294))  # rim sector slumped into the seabed
OUTER = 96.0


def in_gap(theta, r):
    th = theta % TAU
    return r > OUTER - 0.5 and any(a <= th <= b for a, b in (F_UP, F_DOWN))


def arcs_outside_gaps():
    """Angular spans of the outer dial that remain in place."""
    return [(F_UP[1], F_DOWN[0]), (F_DOWN[1], F_UP[0] + TAU)]


def dial_profile():
    """(r, z) of the outer dial annulus: graduated band, rim wall with a bronze cap."""
    return [(OUTER, SEABED - 1.0), (OUTER, DIAL_Z), (111.5, DIAL_Z), (112.0, DIAL_Z + 0.5), (131.0, DIAL_Z + 0.5), (132.0, DIAL_Z + 0.9),
            (133.0, DIAL_Z + 1.2), (133.6, DIAL_Z + 4.0), (134.6, DIAL_Z + 4.8), (139.0, DIAL_Z + 4.8), (139.8, DIAL_Z + 4.0),
            (140.6, DIAL_Z + 2.0), (141.5, SEABED + 1.0), (142.5, SEABED - 1.0)]


def dial_sector(arc, mat="alabaster", rng=None):
    """A sector of the outer dial; with `rng`, both ends are bitten into a broken edge."""
    obj = cw.lathe(dial_profile(), mat, segments=max(4, int(64 * (arc[1] - arc[0]) / math.pi)), arc=arc, closed=True, name="dialsector")
    if rng:
        cutters = []
        for end, sign in ((arc[0], -1), (arc[1], 1)):
            for k in range(3):
                rr = OUTER + 8.0 + k * 14.0 + rng.uniform(-3, 3)
                size = rng.uniform(9.0, 14.0)
                c = cw.box((size, size, 30.0), mat)
                cw.place(c, rot=(rng.uniform(-25, 25), rng.uniform(-25, 25), rng.uniform(0, 90)))
                cw.place(c, at=tuple(polar(end - sign * rng.uniform(0.0, 2.5) / rr, rr, DIAL_Z)))
                cutters.append(c)
        cw.cut(obj, *cutters)
    return obj


def engraving(acc, rng):
    """Concentric circles, almucantars, radial star lines and constellations, raised in brass on the dial face."""
    z = DIAL_Z + 0.05

    def arc_strip(points, mat, width):
        run = []
        for p in points + [None]:
            if p is not None and WELL + 8.0 < math.hypot(p.x, p.y) < 109.0 and not in_gap(math.atan2(p.y, p.x), math.hypot(p.x, p.y)):
                run.append(p)
                continue
            for a, b in zip(run, run[1:]):
                acc.strip(mat, a, b, width, 0.7)
            run = []

    for rr in (54.0, 70.0, 86.0, 104.0):
        n = int(rr * 0.9)
        arc_strip([polar(TAU * i / n, rr, z) for i in range(n + 1)], "bronze", 1.1)
    # almucantars: nested off-centre circles closing on the zenith
    zen = Vector((0, 36.0, z))
    for k in range(9):
        f = (k + 1) / 10
        rr = 112.0 * (1 - f) ** 1.15 + 3.0
        cy = zen.y - rr * (1 - 0.3 * f) * 0.62
        n = max(24, int(rr * 0.8))
        arc_strip([Vector((rr * math.cos(TAU * i / n), cy + rr * math.sin(TAU * i / n), z)) for i in range(n + 1)], "brass", 0.6)
    # radial star lines
    for k in range(24):
        th = TAU * k / 24 + 0.04
        acc.strip("bronze", polar(th, WELL + 7.0, z), polar(th, 108.0 if not in_gap(th, 100) else OUTER - 1, z), 0.55 if k % 6 else 1.0, 0.7)
    # graduated band ticks
    for k in range(144):
        th = TAU * k / 144
        if in_gap(th, 118):
            continue
        rad, tan = frame(th)
        long = k % 6 == 0
        acc.frame_box("brass", polar(th, 121.5 if long else 124.0, DIAL_Z + 0.6), rad, tan, UP, 7.5 if long else 4.5, 0.55 if long else 0.32, 0.45)
    # constellations: crystal stars joined by thin bronze lines
    for c in range(12):
        th0 = rng.uniform(0, TAU)
        r0 = rng.uniform(58.0, 98.0)
        p = polar(th0, r0, z)
        prev = None
        for s in range(rng.randint(4, 7)):
            if prev is not None:
                acc.strip("bronze", prev, p, 0.35, 0.6)
            size = rng.uniform(0.5, 1.3)
            acc.frame_box("crystal" if size > 0.95 else "glow", p + Vector((0, 0, 0.3)), Vector((1, 0, 0)), Vector((0, 1, 0)), UP, size, size, 0.6, taper=0.2)
            prev = p
            step = rng.uniform(5.0, 11.0)
            ang = rng.uniform(0, TAU)
            q = p + Vector((math.cos(ang) * step, math.sin(ang) * step, 0))
            if math.hypot(q.x, q.y) > 102 or math.hypot(q.x, q.y) < WELL + 10:
                q = p - Vector((math.cos(ang) * step, math.sin(ang) * step, 0))
            p = q


def scale_face(acc):
    """The graduated band of the heaved sector, cut with its scale: basalt-filled circles and half-degree ticks,
    brass five-degree ticks and numeral bars."""
    z = DIAL_Z + 0.56
    a0, a1 = F_UP[0] + 0.012, F_UP[1] - 0.012

    def line(mat, p, q, width):
        d = q - p
        acc.frame_box(mat, (p + q) / 2, d.normalized(), d.normalized().cross(UP), UP, d.length / 2, width / 2, 0.12, skip=-1)

    for rr in (117.0, 119.5, 127.0, 130.4):
        pts = [polar(a0 + (a1 - a0) * i / 14, rr, z) for i in range(15)]
        for p, q in zip(pts, pts[1:]):
            line("basalt", p, q, 0.3)
    for half in range(math.ceil(math.degrees(a0) * 2), math.floor(math.degrees(a1) * 2) + 1):
        th = math.radians(half / 2)
        if half % 10 == 0:
            line("brass", polar(th, 119.5, z), polar(th, 127.0, z), 0.55)
            for i in range(1 + (half // 10) % 4):
                off = (i - (half // 10) % 4 / 2) * 0.75 / 128.7
                line("brass", polar(th + off, 127.7, z), polar(th + off, 129.7, z), 0.32)
        elif half % 2 == 0:
            line("basalt", polar(th, 122.0, z), polar(th, 127.0, z), 0.32)
        else:
            line("basalt", polar(th, 124.5, z), polar(th, 127.0, z), 0.22)


def column(parts, rng, ruin, base, height, tilt, lean_dir, broken, capital=True, radius=4.2, pedestal=True, belted=True):
    """A fluted alabaster pillar leaning from its foot, belted in bronze unless `belted` is False. Whole ones keep a
    capital with a chipped abacus and the saddle that carried the horizon ring; broken ones are cut on a slant. `rng`
    draws the break, `ruin` the weathering."""
    col = cw.fluted_column(radius, height, "alabaster", flutes=FLUTES, depth=FLUTE_DEPTH, entasis=0.1, rows=6, per_flute=3, name="column")
    pieces = [col]
    if pedestal:
        ped = cw.box((radius * 2.9, radius * 2.9, 4.0), "basalt", at=(0, 0, -1.0), bevel_width=0.4, segments=1)
        foot = cw.lathe([(radius * 1.25, 0.0), (radius * 1.25, 1.1), (radius * 1.1, 1.6), (radius * 1.02, 2.2), (0, 2.2)], "alabaster_dark", segments=20)
        pieces += [ped, foot]
    band = [(0.45, -0.5), (0.45, 0.5), (-0.3, 0.5), (-0.3, -0.5)]
    for zz in (height * 0.3, height * 0.62) if belted else ():
        if not broken or zz < height * broken - 2:
            pieces.append(cw.place(cw.ring(radius * 0.97, band, "bronze", segments=20, name="colband"), at=(0, 0, zz)))
    if broken:
        cutter = cw.box((radius * 6, radius * 6, radius * 6), "alabaster", at=(0, 0, radius * 3))
        cw.place(cutter, rot=(rng.uniform(14, 30), rng.uniform(-10, 10), rng.uniform(0, 360)))
        cw.place(cutter, at=(0, 0, height * broken))
        notch = cw.box((radius * 2.4, radius * 2.4, radius * 2.4), "alabaster", at=(radius * 1.4, 0, radius * 1.0))
        cw.place(notch, rot=(0, rng.uniform(25, 40), rng.uniform(0, 360)))
        cw.place(notch, at=(0, 0, height * broken - 0.5))
        cw.cut(col, cutter, notch)
        assert len(col.data.polygons) > 0, "pillar break removed the whole shaft"
    elif capital:
        top = height
        cap = cw.lathe([(radius * 0.92, top), (radius * 1.05, top + 0.7), (radius * 1.45, top + 2.6), (radius * 1.7, top + 3.1),
                        (radius * 1.7, top + 3.9), (0, top + 3.9)], "bronze", segments=20)
        abacus = cw.box((radius * 3.6, radius * 3.6, 1.4), "alabaster", at=(0, 0, top + 4.6), bevel_width=0.3, segments=1)
        chip = cw.box((radius * 1.5, radius * 1.5, radius * 1.5), "alabaster")
        cw.place(chip, rot=(ruin.uniform(-30, 30), ruin.uniform(-30, 30), 45))
        cw.place(chip, at=(radius * 1.9, radius * 1.9, top + 5.3))
        cw.place(chip, rot=(0, 0, 90 * ruin.randrange(4) + ruin.uniform(-12, 12)))
        cw.cut(abacus, chip)
        saddle = [cw.box((radius * 3.0, radius * 0.7, 3.4), "bronze", at=(0, s * radius * 1.1, top + 6.8), bevel_width=0.25, segments=1) for s in (-1, 1)]
        pieces += [cap, abacus] + saddle
    for p in pieces:
        cw.place(p, rot=(tilt, 0, lean_dir))
        cw.place(p, at=tuple(base))
    parts += pieces
    return pieces


def shaft_frame(base, tilt, lean_dir):
    """From a pillar's own axis to the world, as `column` leans it."""
    return Matrix.Translation(base) @ Matrix.Rotation(math.radians(lean_dir), 4, "Z") @ Matrix.Rotation(math.radians(tilt), 4, "X")


def pillar_top(base, height, tilt, lean_dir):
    return shaft_frame(base, tilt, lean_dir) @ Vector((0, 0, height))


def on_shaft(obj, base, tilt, lean_dir):
    """Carry a piece modelled about a pillar's own axis onto the leaning pillar."""
    obj.data.transform(shaft_frame(base, tilt, lean_dir))
    return obj


def turned(x_deg, y_deg, z_deg):
    return (Matrix.Rotation(math.radians(z_deg), 4, "Z") @ Matrix.Rotation(math.radians(y_deg), 4, "Y")
            @ Matrix.Rotation(math.radians(x_deg), 4, "X"))


def drum(radius, height, ruin):
    """One loose drum of a fluted shaft, with a bite knocked out of one edge."""
    cols = FLUTES * 3
    ring = []
    for c in range(cols):
        a = TAU * c / cols
        k = radius * (1 - FLUTE_DEPTH * abs(math.sin(a * FLUTES / 2)) ** 0.8)
        ring.append((k * math.cos(a), k * math.sin(a)))
    verts = [(x, y, 0.0) for x, y in ring] + [(x, y, height) for x, y in ring]
    faces = cw.grid_faces(2, cols, wrap_cols=True) + [tuple(reversed(range(cols))), tuple(range(cols, 2 * cols))]
    obj = cw.mesh(verts, faces, "alabaster", "drum")
    bite = cw.box((radius, radius, radius), "alabaster", at=(radius * 1.05, 0, height))
    cw.place(bite, rot=(ruin.uniform(-20, 20), ruin.uniform(20, 40), ruin.uniform(0, 360)))
    cw.cut(obj, bite)
    return obj


def weed_line(base, tilt, lean_dir, radius, z, thick, ruin, arc=1.0):
    """A ragged mat of weed clinging to a leaning shaft level at height z, where a tide once stood: all round, or
    over `arc` of a turn thinning out at both ends."""
    t = math.radians(tilt)
    n = 14 if arc == 1.0 else 9
    start = ruin.uniform(0, TAU)
    pts, size = [], []
    for k in range(n):
        f = k / n if arc == 1.0 else k / (n - 1)
        a = start + TAU * arc * f
        x, y = radius * math.cos(a), radius * math.sin(a)
        pts.append(Vector((x, y, (z - base.z - y * math.sin(t)) / math.cos(t) + ruin.uniform(-0.5, 0.5))))
        size.append(ruin.uniform(0.45, 1.3) * (1.0 if arc == 1.0 else math.sin(math.pi * f) ** 0.6 + 0.05))
    mat = cw.sweep(cw.circle(thick, 4, squash=2.4), pts, "verdigris", scale=lambda f: size[round(f * (n - 1))],
                   closed_path=arc == 1.0, name="weed")
    return on_shaft(mat, base, tilt, lean_dir)


def bell_drums(top, radius):
    """A capital's bronze bell, flaring from the shaft at `top`, as two drums along the shaft: (from, to, radius)."""
    return [((0, 0, top), (0, 0, top + 1.6), radius * 1.1), ((0, 0, top + 1.6), (0, 0, top + 3.9), radius * 1.6)]


def lodged_capital(frame, top, radius, ruin):
    """The head of a neighbour thrown down and tipped across a low stump: a drum of its shaft still under the bronze
    bell, and a corner of its abacus broken away."""
    bell = cw.lathe([(radius * 0.92, 0.0), (radius * 1.05, 0.7), (radius * 1.45, 2.6), (radius * 1.7, 3.1), (radius * 1.7, 3.9), (0, 3.9)],
                    "bronze", segments=20)
    abacus = cw.box((radius * 3.6, radius * 3.6, 1.4), "alabaster", at=(0, 0, 4.6), bevel_width=0.3, segments=1)
    chip = cw.box((radius * 2.2, radius * 2.2, radius * 2.2), "alabaster")
    cw.place(chip, rot=(ruin.uniform(-30, 30), ruin.uniform(-30, 30), 45))
    cw.place(chip, at=(radius * 1.9, radius * 1.9, 5.3))
    cw.cut(abacus, chip)
    neck = cw.place(drum(radius * 0.92, 3.2, ruin), at=(0, 0, -3.2))
    lay = frame @ Matrix.Translation((0.8, 0.0, top - 1.6)) @ turned(0, 72, ruin.uniform(0, 360))
    for p in (bell, abacus, neck):
        p.data.transform(lay)
    solids = [("drum", lay @ Vector((0, 0, -3.2)), lay @ Vector((0, 0, 0.0)), radius)]
    solids += [("drum", lay @ Vector(a), lay @ Vector(b), r) for a, b, r in bell_drums(0.0, radius)]
    solids.append(("tilted", lay @ Vector((0, 0, 4.6)), (radius * 3.6, radius * 3.6, 1.4), lay))
    return [bell, abacus, neck], solids


def weather(parts, colliders, ruin, az, base, top, tilt, lean_dir, radius=4.2):
    """Weed lines at the old tides on every standing shaft, a drum slipped askew on one stump and a fallen capital
    lodged on another."""
    frame = shaft_frame(base, tilt, lean_dir)
    crest = (frame @ Vector((0, 0, top))).z
    for z, thick, arc in ((0.4, 0.3, 1.0), (3.6, 0.2, 0.55)):
        if crest > z + 1.5:
            parts.append(weed_line(base, tilt, lean_dir, radius * 0.97, z, thick, ruin, arc))
    if az == SLIPPED_DRUM:
        loose = drum(radius * 0.97, 5.2, ruin)
        tip = turned(ruin.uniform(8, 13), ruin.uniform(-5, 5), 0)
        lay = frame @ turned(0, 0, ruin.uniform(0, 360)) @ Matrix.Translation((1.6, 0.0, top - 0.9)) @ tip
        loose.data.transform(lay)
        parts.append(loose)
        colliders.append(("drum", lay @ Vector((0, 0, 0)), lay @ Vector((0, 0, 5.2)), radius))
    if az == LODGED_CAPITAL:
        pieces, solids = lodged_capital(frame, top, radius, ruin)
        parts += pieces
        colliders += solids


SLIPPED_DRUM, LODGED_CAPITAL = 238, 212  # azimuths of the stumps that carry them


def build_base(rng, colliders):
    ruin = random.Random(5)
    parts = []
    # the plate around the well where the heart was seated
    parts.append(cw.lathe([(WELL + 2.0, SEABED - 1.0), (OUTER + 0.6, SEABED - 1.0), (OUTER + 0.6, DIAL_Z - 0.3), (WELL + 2.0, DIAL_Z - 0.3)],
                          "alabaster", segments=96, closed=True, name="plate"))
    parts.append(cw.lathe([(WELL, DIAL_Z - 0.5), (WELL, -60.0), (0, -60.0), (0, -61.5), (WELL + 3.0, -61.5), (WELL + 3.0, DIAL_Z - 0.5)],
                          "basalt", segments=72, closed=True, name="wellwall"))
    parts.append(cw.lathe([(WELL - 1.0, DIAL_Z - 2.6), (WELL - 1.0, DIAL_Z + 0.4), (WELL + 0.6, DIAL_Z + 1.4), (WELL + 4.8, DIAL_Z + 1.4),
                           (WELL + 6.2, DIAL_Z + 0.2), (WELL + 6.6, DIAL_Z - 0.6)], "bronze", segments=96, name="lip"))
    parts.append(cw.ring(WELL - 1.2, [(0.35, -0.6), (0.35, 0.6), (-0.35, 0.6), (-0.35, -0.6)], "glow", segments=96, name="lipglow"))
    cw.place(parts[-1], at=(0, 0, DIAL_Z - 0.6))
    for a, b in arcs_outside_gaps():
        parts.append(dial_sector((a, b)))
    acc = Acc()
    # bronze course bands down the well, and a narrow stair spiralling down its wall
    for zz in (-22.0, -32.0, -44.0, -56.0):
        parts.append(cw.place(cw.ring(WELL - 0.3, [(0.5, -0.45), (0.5, 0.45), (-0.5, 0.45), (-0.5, -0.45)], "bronze", segments=48, name="wellband"), at=(0, 0, zz)))
    for k in range(90):
        th = k * 0.105 + 0.6
        rad, tan = frame(th)
        zz = DIAL_Z - 2.8 - k * 0.42
        acc.frame_box("alabaster_dark", polar(th, WELL - 1.1, zz), rad, tan, UP, 1.2, 2.1, 0.22, skip=0)
    engraving(acc, rng)
    # bronze rim cap ticks
    for k in range(120):
        th = TAU * k / 120
        if in_gap(th, 130):
            continue
        rad, tan = frame(th)
        acc.frame_box("bronze", polar(th, 136.8, DIAL_Z + 5.2), rad, tan, UP, 2.4, 0.45 if k % 5 else 0.9, 0.5)
    # heaved fragment: the rim sector rearing out of the water, hinged at its inner edge
    hinge = Matrix.Translation(polar(sum(F_UP) / 2, OUTER, DIAL_Z)) @ Matrix.Rotation(sum(F_UP) / 2, 4, "Z")
    thrown = Matrix.Translation(polar(sum(F_UP) / 2, 52.0, -2.5))
    lift = thrown @ hinge @ Matrix.Rotation(math.radians(-44), 4, "Y") @ Matrix.Rotation(math.radians(5), 4, "X") @ hinge.inverted()
    frag = dial_sector((F_UP[0] + 0.01, F_UP[1] - 0.01), rng=rng)
    frag.data.transform(lift)
    parts.append(frag)
    fa = Acc()
    for k in range(int((F_UP[1] - F_UP[0]) / TAU * 120)):
        th = F_UP[0] + 0.02 + TAU * k / 120
        rad, tan = frame(th)
        fa.frame_box("bronze", polar(th, 136.8, DIAL_Z + 5.2), rad, tan, UP, 2.4, 0.45, 0.5)
    for k in range(6):
        th = F_UP[0] + (k + 0.5) * (F_UP[1] - F_UP[0]) / 6
        fa.strip("bronze", polar(th, OUTER + 1.0, DIAL_Z + 0.05), polar(th, 110.0, DIAL_Z + 0.05), 0.55, 0.7)
    scale_face(fa)
    # the dial's hidden underside, now heaved into view: basalt ribs with bronze straps
    ribs = [F_UP[0] + (k + 0.5) * (F_UP[1] - F_UP[0]) / 5 for k in range(5)]
    for th in ribs:
        fa.strip("basalt", polar(th, OUTER + 3.0, SEABED - 2.4), polar(th, 139.0, SEABED - 2.4), 3.2, 3.4)
        for rr in (106.0, 122.0, 134.0):
            rad, tan = frame(th)
            fa.frame_box("bronze", polar(th, rr, SEABED - 2.6), rad, tan, UP, 0.7, 2.2, 1.9)
    for rr in (104.0, 118.0, 132.0):
        n = 6
        pts = [polar(F_UP[0] + 0.03 + (F_UP[1] - F_UP[0] - 0.06) * i / n, rr, SEABED - 1.6) for i in range(n + 1)]
        for a, b in zip(pts, pts[1:]):
            fa.strip("bronze", a, b, 1.0, 1.4)
    for part in fa.build("fragment"):
        part.data.transform(lift)
        parts.append(part)
    # the heaved slab in its own frame: the plate, the rim wall along its outer edge, and the ribs beneath
    mid = sum(F_UP) / 2
    slab = lift @ Matrix.Rotation(mid, 4, "Z")
    to_slab = Matrix.Rotation(-mid, 4, "Z") @ lift.inverted()  # the slab's mesh is already lifted
    plate, rim = [], []
    for v in frag.data.vertices:
        p = to_slab @ v.co
        (rim if p.z > DIAL_Z + 0.6 else plate).append(p)
    # in strips across the sector, so the curve of the dial and the bitten ends are followed
    for points in (plate, rim):
        y_lo, y_hi = min(p.y for p in points), max(p.y for p in points)
        for k in range(9):
            y0, y1 = y_lo + (y_hi - y_lo) * k / 9, y_lo + (y_hi - y_lo) * (k + 1) / 9
            strip = [p for p in points if y0 - (y_hi - y_lo) / 12 <= p.y <= y1 + (y_hi - y_lo) / 12]
            lo = Vector([min(p[i] for p in strip) for i in range(3)])
            hi = Vector([max(p[i] for p in strip) for i in range(3)])
            lo.y, hi.y = max(lo.y, y0), min(hi.y, y1)
            colliders.append(("tilted", slab @ ((lo + hi) / 2), tuple(hi - lo), slab))
    for th in ribs:
        colliders.append(("tilted", lift @ polar(th, OUTER + 23.0, SEABED - 2.4), (40.0, 3.2, 3.4), lift @ Matrix.Rotation(th, 4, "Z")))
    # slumped fragment
    hinge2 = Matrix.Translation(polar(sum(F_DOWN) / 2, OUTER, DIAL_Z)) @ Matrix.Rotation(sum(F_DOWN) / 2, 4, "Z")
    sink = hinge2 @ Matrix.Rotation(math.radians(12), 4, "Y") @ Matrix.Rotation(math.radians(4), 4, "X") @ hinge2.inverted()
    frag2 = dial_sector((F_DOWN[0] + 0.01, F_DOWN[1] - 0.01), rng=rng)
    frag2.data.transform(sink)
    parts.append(frag2)
    # the ring of pillars that once carried a bronze horizon ring
    states = [  # azimuth, height, tilt, broken fraction or 0, capital
        (6, 50.0, 8.0, 0, True), (36, 12.0, 3.0, 0.9, False), (63, 40.0, 16.0, 0.82, False), (93, 0.0, 0.0, 0, False),
        (150, 10.0, 2.0, 0.8, False), (181, 42.0, 12.0, 0, True), (212, 17.0, 5.0, 0.95, False), (238, 30.0, 6.0, 0.86, False),
        (268, 0.0, 0.0, 0, False), (301, 46.0, 19.0, 0, True), (331, 9.0, 4.0, 0.85, False),
    ]
    tops = {}
    for az, height, tilt, broken, cap in states:
        th = math.radians(az)
        base = polar(th, PILLAR_RING, SEABED + 0.8)
        if height == 0.0:
            # fallen: lying on the seabed beyond the rim
            col = column(parts, rng, ruin, Vector((0, 0, 0)), 36.0, 0.0, 0.0, 0.9, capital=False, pedestal=False)
            parts.append(cw.box((12.2, 12.2, 4.0), "basalt", at=tuple(base + Vector((0, 0, -1.0))), bevel_width=0.4, segments=1))
            for p in col:
                cw.place(p, rot=(0, 87, 0))
                cw.place(p, at=tuple(polar(th, PILLAR_RING + 8.0, SEABED + 4.0)), rot=(0, 0, az + rng.uniform(40, 70)))
            continue
        lean = az + 90 + rng.uniform(-50, 50)
        column(parts, rng, ruin, base, height, tilt, lean, broken, capital=cap, belted=not broken)
        weather(parts, colliders, ruin, az, base, height * (broken or 1.0), tilt, lean)
        top = pillar_top(base, height * (broken or 1.0) + (6.0 if cap else 0.0), tilt, lean)
        tops[az] = top
        if top.z > -1.0:
            colliders.append(("drum", base, pillar_top(base, height * (broken or 1.0), tilt, lean), 4.4))
        if cap:
            shaft = shaft_frame(base, tilt, lean)
            colliders += [("drum", shaft @ Vector(a), shaft @ Vector(b), r) for a, b, r in bell_drums(height, 4.2)]
            colliders.append(("tilted", shaft @ Vector((0, 0, height + 4.6)), (15.2, 15.2, 1.4), shaft))
            for side in (-1, 1):
                colliders.append(("tilted", shaft @ Vector((0, side * 4.6, height + 6.8)), (12.6, 2.94, 3.4), shaft))
    # a sagging arc of the bronze horizon ring, still resting on one leaning capital, its far end in the water
    a_top = tops[181] + Vector((0, 0, -0.6))
    th_a = math.atan2(a_top.y, a_top.x)
    th_b = th_a + math.radians(24)
    b_end = polar(th_b, PILLAR_RING + 2.0, -8.0)
    path = []
    for i in range(29):
        s = i / 28
        th = th_a + (th_b - th_a) * s
        rr = math.hypot(a_top.x, a_top.y) * (1 - s) + (PILLAR_RING + 2.0) * s
        zz = a_top.z * (1 - s) ** 1.25 + b_end.z * (1 - (1 - s) ** 1.25) - 3.0 * math.sin(math.pi * s)
        path.append(polar(th, rr, zz))
    horizon = cw.sweep(full_loop([(2.0, 0.0), (2.0, 1.4), (1.5, 2.0), (-1.5, 2.0), (-2.0, 1.4), (-2.0, 0.0)]), path, "bronze", name="horizon")
    parts.append(horizon)
    for i in range(1, 28, 2):
        p, q = path[i], path[i + 1]
        d = (q - p).normalized()
        side = d.cross(UP).normalized()
        acc.frame_box("brass", (p + q) / 2 + UP * 2.15, d, side, UP, 0.4, 1.5, 0.35)
    for i in (0, 9, 18, 27):
        if path[i].z > -2:
            colliders.append(("capsule", path[i], path[min(i + 9, 28)], 2.6))
    # rubble
    for k in range(26):
        th = rng.uniform(0, TAU)
        rr = rng.uniform(146.0, 178.0)
        s = rng.uniform(2.0, 6.5)
        blk = cw.box((s, s * rng.uniform(0.5, 0.9), s * rng.uniform(0.4, 0.7)), rng.choice(["alabaster", "alabaster", "basalt"]), bevel_width=0.25 * s, segments=1)
        cw.place(blk, rot=(rng.uniform(-30, 30), rng.uniform(-30, 30), rng.uniform(0, 360)))
        parts.append(cw.place(blk, at=tuple(polar(th, rr, SEABED + s * 0.2))))
    parts += acc.build("dial")
    return parts


# ---------------------------------------------------------------- assembly


def isolate_finish(parts, others, **kw):
    for o in others:
        o.hide_render = True
    cw.finish(parts, **kw)
    for o in others:
        o.hide_render = False


def mount(name):
    empty = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(empty)
    return empty


def lowest_point(objs):
    bpy.context.view_layer.update()
    low = 1e9
    for o in objs:
        m = o.matrix_world
        low = min(low, min((m @ v.co).z for v in o.data.vertices))
    return low


# The moving parts draw their jitter and tones from the global stream after the base has spent one tone on each of
# its loose pieces. They were composed against the base as it stood then, so the stream is set back to that point
# after the base is finished: the ruins can change without reshuffling the rings.
SEED = 23
BASE_TONES = 1190


def stream_as_composed():
    gen = random.Random(SEED)
    for _ in range(BASE_TONES):
        gen.random()
    return gen.getstate()


cw.reset(seed=SEED)
rng = random.Random(SEED)
colliders = []
groups = {
    "astrolabe_base": lambda: build_base(rng, colliders),
    "spin_limb": lambda: build_limb(rng),
    "spin_rete": lambda: build_rete(rng),
    "spin_core": lambda: build_core(rng),
    "heart": build_heart,
}
nodes = {}
for name, make in groups.items():
    node = cw.join(make(), name)  # one bake over one mesh is far quicker than over hundreds of parts
    isolate_finish([node], list(nodes.values()), max_edge=9.0 if name == "astrolabe_base" else 6.5,
                   ao_distance=22.0 if name == "astrolabe_base" else 10.0, floor=None)
    nodes[name] = node
    if name == "astrolabe_base":
        random.setstate(stream_as_composed())
    print(f"NODE {name} tris={sum(len(p.vertices) - 2 for p in nodes[name].data.polygons)}")

for kind, *args in colliders:
    if kind == "capsule":
        a, b, r = args
        cw.collide_capsule(tuple(a), tuple(b), r)
    elif kind == "drum":
        a, b, r = args
        cw.collide_drum(tuple((a + b) / 2), tuple(b - a), r, (b - a).length / 2)
    else:
        c, size, turn = args
        cw.collide_box(tuple(c), tuple(size), rotation=turn)

# Every moving part hangs from one `rise` node, so all of them share one centre at every instant. Their extents
# are disjoint spherical shells about that centre (heart < 35 m, core 45-59, rete 67-105, limb 113-145), so no
# rotation of any ring can ever make two of them touch; the clip only moves the shared centre and turns the rings.
rise = mount("astrolabe_rise")
mounts = {key: mount(f"{key}_mount") for key in ("limb", "rete", "core")}
for key, m in mounts.items():
    m.parent = rise
    nodes[f"spin_{key}"].parent = m
heart = nodes["heart"]
heart.parent = rise
cw.spin(nodes["spin_limb"], 0.012)
cw.spin(nodes["spin_rete"], -0.021)
cw.spin(nodes["spin_core"], 0.034)
cw.socket("heart", (0, 0, 0), parent=heart)

# drowned: each ring collapsed about the shared centre in the well, tilted so one arc breaks the surface at its
# own bearing; awakened: a tilted nested gimbal around the heart. (tilt, 0, yaw); the high side faces yaw + 90.
turns = {
    mounts["limb"]: ((17.0, 0.0, 160.0), (22.0, 0.0, 20.0), 0.2, 0.95),
    mounts["rete"]: ((24.6, 0.0, 240.0), (36.0, 0.0, 125.0), 0.14, 0.84),
    mounts["core"]: ((45.0, 0.0, -15.0), (72.0, 0.0, -110.0), 0.08, 0.72),
    heart: ((24.0, 0.0, 100.0), (14.0, 0.0, 40.0), 0.04, 0.6),
}
keys = {rise: [(0.0, {"location": DROWNED}), (0.07, {"location": DROWNED}), (0.55, {"location": (0.0, 0.0, 44.0)}),
               (0.9, {"location": CENTRE}), (1.0, {"location": CENTRE})]}
for node, (rot0, rot1, t0, t1) in turns.items():
    mid = tuple(a + (b - a) * 0.6 for a, b in zip(rot0, rot1))
    keys[node] = [(0.0, {"rotation_euler": rot0}), (t0, {"rotation_euler": rot0}), ((t0 + t1) / 2, {"rotation_euler": mid}),
                  (t1, {"rotation_euler": rot1}), (1.0, {"rotation_euler": rot1})]
cw.clip("awaken", keys, seconds=CLIP_SECONDS)

# guard: fully awakened, the lowest point of the rising assembly must leave room to fly beneath it
scene = bpy.context.scene
scene.frame_set(scene.frame_end)
low = lowest_point([nodes[n] for n in ("spin_limb", "spin_rete", "spin_core", "heart")])
scene.frame_set(1)
print(f"INFO awakened lowest point z={low:.1f}")
assert low >= 12.0, f"awakened assembly hangs too low: {low:.1f}"
cw.export("r1-sunken-astrolabe")
