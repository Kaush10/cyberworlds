"""Realm 1, The Glass Meridian: a thermal spire, an ancient vent tower breathing warm air.

One gesture from root to crown. A fluted alabaster stem rises out of a buttressed drum,
swells once like a held breath and narrows into a brass calyx that cups the first turbine.
Above it a long clean shaft, its flutes unwinding as they climb, carries the second turbine
on a slim knot and opens at the top into a twelve-petalled horn whose creases are the
flutes themselves. A brass needle stands in the mouth of the horn.

Proportion: crown 18 m, stem 47 m, shaft 76 m, each the last times the golden ratio.
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import cwlib as cw  # noqa: E402
from mathutils import Matrix  # noqa: E402

TAU = math.tau
PHI = (1 + 5 ** 0.5) / 2
cw.reset(seed=23)

ROOT_Z, NECK_Z, HORN_Z, LIP_Z = 14.0, 62.0, 138.0, 156.0
FLUTES = 12
HORN_TOP = 13.6
TURBINES = ((62.0, 18.0), (118.0, 14.0))  # (height, outer radius)

static = []
vents = []


def keep(*objs):
    static.extend(o for o in objs if o)


def stem_radius(z):
    """Root flare, a waist, one breath, and the neck under the calyx."""
    z = max(z, ROOT_Z)
    r = 4.6 + 6.6 * math.exp(-(z - ROOT_Z) / 5.0)
    if 26.0 < z < 60.0:
        r += 1.05 * math.sin(math.pi * (z - 26.0) / 34.0) ** 2
    return r


def shaft_radius(z):
    if z <= NECK_Z:
        return stem_radius(z)
    if z <= HORN_Z:
        v = (z - NECK_Z) / (HORN_Z - NECK_Z)
        return 4.6 - 1.15 * v + 0.36 * math.sin(math.pi * v)  # entasis, level where it leaves the neck
    t = min(1.0, (z - HORN_Z) / (LIP_Z - HORN_Z))
    return shaft_radius(HORN_Z) + (HORN_TOP - shaft_radius(HORN_Z)) * t ** 2.7


def twist(z):
    """Flute phase: the spiral unwinds as it climbs and runs straight into the horn."""
    u = min(1.0, max(0.0, (z - ROOT_Z) / (HORN_Z - ROOT_Z)))
    return TAU * 0.35 * (1 - (1 - u) ** 1.6)


def flute_depth(z):
    return 0.075 if z < NECK_Z else 0.075 - 0.025 * (z - NECK_Z) / (HORN_Z - NECK_Z)


def groove(a, phase):
    s = ((a - phase) / (TAU / FLUTES)) % 1.0
    return math.sin(math.pi * s) ** 0.8


def ring_sec(w, h, c=0.3):
    w, h = w / 2, h / 2
    return [(-w, -h + c), (-w + c, -h), (w - c, -h), (w, -h + c), (w, h - c), (w - c, h), (-w + c, h), (-w, h - c)]


def astragal(z, out, height, mat="alabaster", segments=56):
    """A slim moulded ring hugging the shaft."""
    r = shaft_radius(z) - 0.5
    prof = [(r, z - height / 2), (r + out * 0.55, z - height / 2), (r + out, z - height * 0.2), (r + out, z + height * 0.2),
            (r + out * 0.55, z + height / 2), (r, z + height / 2)]
    return cw.lathe(prof, mat, segments=segments, closed=True, name="astragal")


def horn(a, t):
    """A point on the horn's outer face: flutes fade, petals swell, and their tips roll out and down."""
    phase = twist(HORN_Z)
    w = math.cos(FLUTES * (a - phase))
    d = flute_depth(HORN_Z) * max(0.0, 1 - t / 0.35)
    curl = max(0.0, t - 0.78) ** 2 / 0.0484  # 0 below t=0.78, 1 at the lip
    base = shaft_radius(HORN_Z + (LIP_Z - HORN_Z) * t)
    r = base * (1 + 0.15 * w * t ** 3 + 0.09 * max(0.0, w) * curl) * (1 - d * groove(a, phase))
    z = HORN_Z + (LIP_Z - HORN_Z) * t - 1.9 * (1 - w) * t ** 4 - 1.1 * max(0.0, w) * curl
    return r, z


# ---------------------------------------------------------------- the one skin


def skin():
    """Stem, shaft and horn as one closed lofted surface. Flutes become the creases between petals."""
    zs = [ROOT_Z + 1.0 * i for i in range(16)]  # dense through the root flare
    zs += [30.0 + 2.0 * i for i in range(16)]  # the stem and its breath
    zs += [NECK_Z + (HORN_Z - NECK_Z) * i / 20 for i in range(21)]  # the long shaft
    ts = [i / 18 for i in range(1, 19)]
    inner_ts = [1.0 - 0.45 * i / 7 for i in range(8)]  # down the throat to a floor
    cols = FLUTES * 8

    loops = []
    for c in range(cols):
        a = TAU * c / cols
        prof = []
        for z in zs:
            r = shaft_radius(z) * (1 - flute_depth(z) * groove(a, twist(z)))
            prof.append((r, z))
        outer = [horn(a, t) for t in ts]
        prof += outer
        # the throat, offset inward along the profile normal
        for t in inner_ts:
            (r0, z0), (r1, z1) = horn(a, t - 2e-3), horn(a, min(1.0, t + 2e-3))
            dr, dz = r1 - r0, z1 - z0
            ln = math.hypot(dr, dz)
            r, z = horn(a, t)
            prof.append((r - 0.5 * dz / ln, z + 0.5 * dr / ln))
        loops.append([(r * math.cos(a), r * math.sin(a), z) for r, z in prof])
    n = len(loops[0])
    verts = [v for loop in loops for v in loop]
    faces = cw.grid_faces(cols, n, wrap_rows=True)
    faces.append(tuple(c * n for c in reversed(range(cols))))
    faces.append(tuple(c * n + n - 1 for c in range(cols)))
    return cw.mesh(verts, faces, "alabaster", "shaft")


def slits():
    """A slow helix of lit stair slits climbing in the flute grooves."""
    out = []
    z, k = 21.0, 0
    while z < HORN_Z - 4:
        if not (44.0 < z < 66.0 or 111.0 < z < 125.0):
            a = twist(z) + (5 * k + 0.5) * TAU / FLUTES
            rg = shaft_radius(z) * (1 - flute_depth(z))
            s = cw.box((0.6, 0.34, 2.1), "glow", at=(rg - 0.12, 0, z))
            out.append(cw.place(s, rot=(0, 0, math.degrees(a))))
            k += 1
        z += 4.6
    return out


# ---------------------------------------------------------------- collars


def bell(z0, rs, r_top, height, petals, lobe, phase, mat="brass", thickness=0.35, cols=None, power=2.2):
    """A flared cup opening upward, its rim scalloped into petals."""
    cols = cols or petals * 8
    prof_t = [i / 8 for i in range(9)]
    loops = []
    for c in range(cols):
        a = TAU * c / cols
        wave = math.cos(petals * (a - phase))
        outer, inner = [], []
        for t in prof_t:
            r = rs + (r_top - rs) * t ** power * (1 + lobe * 0.16 * wave * t * t)
            z = z0 + height * t - lobe * height * 0.12 * (1 - wave) * t ** 4
            nr, nz = power * (r_top - rs) * t ** (power - 1) + 1e-3, height
            ln = math.hypot(nr, nz)
            outer.append((r, z))
            inner.append((r - thickness * nz / ln, z + thickness * nr / ln))
        ring = outer + inner[::-1]
        loops.append([(r * math.cos(a), r * math.sin(a), z) for r, z in ring])
    n = len(loops[0])
    verts = [v for loop in loops for v in loop]
    return cw.mesh(verts, cw.grid_faces(cols, n, wrap_rows=True, wrap_cols=True), mat, "bell")


def petal_ribs(z0, rs, r_top, height, petals, lobe, phase, power=2.2, t0=0.12, mat="bronze", size=0.25):
    out = []
    for k in range(petals):
        a = phase + TAU * k / petals
        path = []
        for i in range(9):
            t = t0 + (0.94 - t0) * i / 8
            rr = rs + (r_top - rs) * t ** power * (1 + lobe * 0.16 * t * t) + size
            path.append((rr * math.cos(a), rr * math.sin(a), z0 + height * t))
        out.append(cw.sweep([(-size, -size * 1.2), (size, -size * 1.2), (size, size * 1.2), (-size, size * 1.2)], path, mat,
                            up=(0, 0, 1), name="rib"))
    return out


def calyx():
    """Collar one: a brass calyx where the stem becomes the shaft, cupping the first turbine."""
    z0, z1 = 47.0, 59.2
    rs = shaft_radius(z0) - 0.5
    phase = twist(z0) + TAU / FLUTES / 2
    keep(astragal(z0 - 0.6, 1.1, 1.6), astragal(z0 + 0.6, 0.7, 0.7, "bronze"))
    keep(bell(z0, rs, 8.4, z1 - z0, FLUTES, 1.0, phase, cols=FLUTES * 8))
    keep(bell(z0 + 2.0, rs, 6.4, z1 - z0 - 2.6, FLUTES, 0.7, phase + TAU / FLUTES / 2, mat="bronze", thickness=0.3, cols=FLUTES * 4))
    keep(*petal_ribs(z0, rs, 8.4, z1 - z0, FLUTES, 1.0, phase))
    keep(cw.ring(shaft_radius(z1 - 1.0) + 0.15, [(0, z1 - 1.4), (0.45, z1 - 1.4), (0.45, z1 - 0.9), (0, z1 - 0.9)], "glow", segments=60))
    vents.append(cw.socket(f"vent_{len(vents) + 1}", (0, 0, z1)))


def knot(z):
    """Collar two: no more than a pair of fine rings, so the shaft stays clean."""
    keep(astragal(z - 4.4, 0.9, 1.1), astragal(z - 3.6, 0.5, 0.5, "bronze"))
    keep(astragal(z + 4.4, 0.9, 1.1), astragal(z + 3.6, 0.5, 0.5, "bronze"))
    vents.append(cw.socket(f"vent_{len(vents) + 1}", (0, 0, z + 5.0)))


def turbine(z, r_out, name, rate):
    r_hub = shaft_radius(z) + 1.6
    parts = [cw.ring(r_out, ring_sec(1.5, 2.6), "bronze", segments=64, name="rim"),
             cw.ring(r_hub, ring_sec(1.2, 2.8), "bronze", segments=40, name="hub"),
             cw.ring(r_out - 0.55, [(-0.18, 1.3), (0.18, 1.3), (0.18, 1.65), (-0.18, 1.65)], "glow", segments=64)]
    blades = 20
    for k in range(blades):
        span = r_out - r_hub - 0.8
        blade = cw.box((span, 0.22, 2.3), "brass", at=(r_hub + 0.4 + span / 2, 0, 0), taper=0.7)
        cw.place(blade, rot=(38, 0, 0))
        parts.append(cw.place(blade, rot=(0, 0, 360 * k / blades)))
    for k in range(6):  # spokes keep the rim true
        spoke = cw.box((r_out - r_hub, 0.6, 0.6), "bronze", at=((r_out + r_hub) / 2, 0, -1.0))
        parts.append(cw.place(spoke, rot=(0, 0, 60 * k + 9)))
    node = cw.join(parts, name)
    node.location = (0, 0, z)
    cw.spin(node, rate)
    # fixed bearing collars above and below the hub
    r = shaft_radius(z)
    keep(cw.lathe([(r - 0.4, z + 1.75), (r_hub + 0.4, z + 1.75), (r_hub + 0.4, z + 2.6), (r - 0.4, z + 3.2)], "bronze", segments=48, closed=True))
    keep(cw.lathe([(r - 0.4, z - 3.2), (r_hub + 0.4, z - 2.6), (r_hub + 0.4, z - 1.75), (r - 0.4, z - 1.75)], "bronze", segments=48, closed=True))
    return node


# ---------------------------------------------------------------- base and crown


def plinth():
    keep(cw.lathe([(0, -14.0), (24.0, -14.0), (24.0, -6.0), (20.5, -6.0), (20.5, -1.2), (18.4, -1.2), (18.4, 0.4), (17.6, 0.4),
                   (17.6, 1.2), (16.8, 1.2), (16.8, 2.0), (16.0, 2.0), (16.0, 2.8), (0, 2.8)], "basalt", segments=48, name="footing"))
    keep(cw.lathe([(0, 2.6), (12.6, 2.6), (12.6, 4.4), (12.0, 4.9), (11.4, 5.6), (11.4, 12.4), (11.9, 12.8), (12.3, 13.6),
                   (12.3, 14.4), (11.7, 14.9), (0, 14.9)], "alabaster", segments=72, name="plinth"))
    # the door: a deep proud portal with a dark leaf set back inside it, no hole cut in the drum
    arch = [(1.6, 0), (1.6, 3.6), (1.13, 4.73), (0, 5.2), (-1.13, 4.73), (-1.6, 3.6), (-1.6, 0)]
    frame = [(2.4, 0), (2.4, 4.4), (1.7, 6.1), (0, 6.8), (-1.7, 6.1), (-2.4, 4.4), (-2.4, 0),
             (-1.6, 0), (-1.6, 3.6), (-1.13, 4.73), (0, 5.2), (1.13, 4.73), (1.6, 3.6), (1.6, 0)]
    keep(cw.place(cw.prism(frame, 1.8, "alabaster", name="frame"), at=(0, -11.75, 2.8)))
    keep(cw.place(cw.prism(arch, 0.5, "basalt", name="leaf"), at=(0, -11.45, 2.8)))
    keep(cw.place(cw.prism([(x * 1.06, z + 6.6) for x, z in [(0.9, 0), (0, 0.9), (-0.9, 0), (0, -0.25)]], 0.4, "brass", name="keystone"),
                  at=(0, -12.72, 2.8)))
    keep(cw.box((2.8, 0.5, 0.25), "glow", at=(0, -12.3, 2.75)))
    for k in range(7):  # steps down to the water at the door
        keep(cw.box((4.4, 0.7, 2.8 - k * 0.42), "basalt", at=(0, -16.2 - k * 0.7, (2.8 - k * 0.42) / 2 - 0.4)))
    # buttress fins that rise out of the footing and lean into the root flare
    fin = []
    for i in range(17):
        t = i / 16
        z = 2.4 + 32.0 * t ** 1.35
        fin.append((stem_radius(z) + (19.5 - stem_radius(2.4)) * (1 - t) ** 2.4, z))
    fin += [(stem_radius(z) - 0.9, z) for z in (34.4, 24.0, 18.0, 14.0)] + [(8.0, 2.4)]
    for k in range(6):
        a = 60 * k
        keep(cw.place(cw.prism(fin, 1.4, "alabaster", name="fin"), rot=(0, 0, a)))
        keep(cw.place(cw.box((2.0, 2.2, 1.0), "bronze", at=(19.0, 0, 2.9)), rot=(0, 0, a)))


def crown():
    """Collar three is the horn's neck. Inside the mouth: a bronze bell, organ pipes and the needle."""
    phase = twist(HORN_Z)
    keep(astragal(HORN_Z - 0.6, 1.0, 1.4, "bronze"), astragal(HORN_Z - 1.9, 0.6, 0.7))
    # brass ribs down each petal's midline
    for k in range(FLUTES):
        a = phase + TAU * k / FLUTES
        path = []
        for i in range(10):
            r, z = horn(a, 0.3 + 0.62 * i / 9)
            path.append(((r + 0.16) * math.cos(a), (r + 0.16) * math.sin(a), z))
        keep(cw.sweep([(-0.22, -0.2), (0.22, -0.2), (0.22, 0.2), (-0.22, 0.2)], path, "brass", up=(0, 0, 1), name="rib"))
    floor = 148.0
    keep(bell(floor - 0.4, 2.4, 6.8, 6.5, FLUTES, 0.5, phase + TAU / FLUTES / 2, mat="bronze", thickness=0.3, cols=FLUTES * 4))
    count = 12
    for k in range(count):
        a = phase + TAU * (k + 0.5) / count
        h = 5.0 + 6.0 * (0.5 + 0.5 * math.sin(k * 2.39))
        rp = 0.5 if k % 2 else 0.62
        pipe = cw.lathe([(0, 0), (rp, 0), (rp, h), (rp * 1.3, h + 0.25), (rp * 1.3, h + 0.6), (rp * 0.8, h + 0.6), (rp * 0.8, h - 1.0), (0, h - 1.0)],
                        "brass", segments=8, name="pipe")
        keep(cw.place(pipe, at=(3.5 * math.cos(a), 3.5 * math.sin(a), floor)))
    keep(cw.lathe([(0, floor - 1.0), (2.2, floor - 1.0), (2.0, floor + 1.0), (1.3, floor + 3.0), (1.0, 153.0), (0.8, 158.0),
                   (0.55, 162.0), (0.15, 166.5), (0, 166.5)], "brass", segments=16, name="needle"))
    keep(cw.place(cw.lathe([(0, -1.5), (1.06, -1.06), (1.5, 0), (1.06, 1.06), (0, 1.5)], "brass", segments=16), at=(0, 0, 159.0)))
    keep(cw.place(cw.ring(2.6, ring_sec(0.4, 0.4, 0.1), "brass", segments=24), at=(0, 0, 159.0)))
    keep(cw.place(cw.ring(2.6, ring_sec(0.35, 0.35, 0.1), "glow", segments=24), at=(0, 0, 159.0), rot=(90, 0, 0)))
    keep(cw.ring(3.0, [(0, floor + 0.2), (0.5, floor + 0.2), (0.5, floor + 0.7), (0, floor + 0.7)], "glow", segments=32))
    vents.append(cw.socket(f"vent_{len(vents) + 1}", (0, 0, floor + 4.0)))
    cw.socket("thermal", (0, 0, 157.0))


# ---------------------------------------------------------------- colliders


def drum(z0, z1, r):
    cw.collide_drum((0, 0, (z0 + z1) / 2), (0, 0, 1), r, (z1 - z0) / 2)


def fin_reach(z):
    """How far a buttress fin stands from the axis at height z."""
    t = min(1.0, max(0.0, (z - 2.4) / 32.0)) ** (1 / 1.35)
    return stem_radius(z) + (19.5 - stem_radius(2.4)) * (1 - t) ** 2.4


def colliders():
    """The spire's stone from the shapes above: footing and plinth drums, the door's portal and its steps, each
    buttress fin in bands (a skiff fits between them), the root flare in drums and the stem and shaft in cones, the
    calyx cup, each turbine as the disc its blades sweep (round, so its spin moves nothing) inside its bearing collars,
    the horn solid to its floor, its bowl as rings up the wall and a capsule out along each petal, and the bell, pipes,
    needle and orb inside the mouth."""
    for z0, z1, r in ((-6.0, -1.2, 20.5), (-1.2, 1.2, 18.0), (1.2, 2.8, 16.4), (2.6, 14.9, 12.1)):
        drum(z0, z1, r)
    cw.collide_box((0, -11.75, 6.2), (4.8, 1.8, 6.8))
    slope = math.atan2(0.42, 0.7)
    cw.collide_box((0, -18.3, 0.0), (4.4, 5.6 / math.cos(slope), 2.4), rotation=Matrix.Rotation(slope, 3, "X"))
    for k in range(6):
        cw.collide_box((19.0 * math.cos(math.radians(60 * k)), 19.0 * math.sin(math.radians(60 * k)), 2.9), (2.0, 2.2, 1.0), yaw=60 * k)
    for z0, z1 in ((2.4, 4.0), (4.0, 7.0), (7.0, 10.5), (10.5, 15.0), (15.0, 21.0), (21.0, 28.0), (28.0, 34.4)):
        reach = sum(fin_reach(z0 + (z1 - z0) * k / 6) for k in range(7)) / 7
        inner = stem_radius((z0 + z1) / 2) - 0.9
        for k in range(6):
            a = math.radians(60 * k)
            mid = (inner + reach) / 2
            cw.collide_box((mid * math.cos(a), mid * math.sin(a), (z0 + z1) / 2), (reach - inner, 1.6, z1 - z0), yaw=60 * k)
    for z0, z1 in ((14.9, 16.5), (16.5, 18.5), (18.5, 21.0), (21.0, 25.0)):
        drum(z0, z1, shaft_radius((z0 + z1) / 2) + 0.1)
    for (za, ra), (zb, rb) in zip(((25.0, 5.35), (43.0, 5.7), (60.0, 4.7)), ((43.0, 5.7), (60.0, 4.7), (62.0, 4.65))):
        cw.collide_cone((0, 0, za), (0, 0, zb), ra, rb)
    for z0, z1, r in ((46.0, 51.0, 6.0), (51.0, 54.5, 6.3), (54.5, 57.0, 7.0), (57.0, 59.2, 8.2)):
        drum(z0, z1, r)
    for z, r_out in TURBINES:
        drum(z - 1.3, z + 1.3, r_out + 0.75)
        drum(z - 3.2, z + 3.2, shaft_radius(z) + 2.0)
    for z in (TURBINES[1][0] - 4.0, TURBINES[1][0] + 4.0):
        drum(z - 0.6, z + 0.6, shaft_radius(z) + 0.9)
    cw.collide_cone((0, 0, 62.0), (0, 0, 100.0), 4.65, 4.4)
    cw.collide_cone((0, 0, 100.0), (0, 0, HORN_Z), 4.4, 3.5)
    cw.collide_cone((0, 0, HORN_Z - 2.0), (0, 0, 147.0), 4.4, 5.0)
    angles = [TAU * c / 48 for c in range(48)]
    for t in (0.6, 0.7, 0.8, 0.9):
        wall = [horn(a, t) for a in angles]
        cw.collide_ring((0, 0, sum(z for _, z in wall) / len(wall)), (0, 0, 1), sum(r for r, _ in wall) / len(wall), 0.9)
    phase = twist(HORN_Z)
    for k in range(FLUTES):
        a = phase + TAU * k / FLUTES
        (r0, z0), (r1, z1) = horn(a, 0.82), horn(a, 1.0)
        cw.collide_capsule((r0 * math.cos(a), r0 * math.sin(a), z0), (r1 * math.cos(a), r1 * math.sin(a), z1), 1.4)
    drum(147.6, 156.0, 4.2)
    drum(151.5, 154.1, 6.4)
    cw.collide_capsule((0, 0, 156.0), (0, 0, 165.0), 1.2)
    cw.collide_ring((0, 0, 159.0), (0, 0, 1), 2.6, 0.45)
    cw.collide_ring((0, 0, 159.0), (0, 1, 0), 2.6, 0.4)


# ---------------------------------------------------------------- assemble

plinth()
keep(skin(), *slits())
calyx()
knot(TURBINES[1][0])
spinners = [turbine(z, r, name, rate) for (z, r), name, rate in zip(TURBINES, ("spin_vane_a", "spin_vane_b"), (0.22, -0.3))]
crown()

spire = cw.join(static, "thermal_spire")
colliders()
cw.finish([spire], max_edge=9.0, ao_distance=14.0, ao_samples=40, floor=None)
cw.finish(spinners, max_edge=9.0, ao_distance=2.5, ao_samples=40, floor=None)
cw.export("r1-thermal-spire")
