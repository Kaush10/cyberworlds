"""Realm 1, The Glass Meridian: a thermal spire, an ancient vent tower breathing warm air.

A spirally fluted alabaster shaft rises from a buttressed plinth. Brass collars open like
flowers up its length, two bronze turbine rings turn on bearings, and a crown of petals and
organ pipes holds a brass needle at the top.
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import cwlib as cw  # noqa: E402

TAU = math.tau
cw.reset(seed=23)

SHAFT_Z0, SHAFT_Z1 = 12.0, 152.0
TURBINES = ((62.0, 18.0), (118.0, 14.0))  # (height, outer radius)

static = []
vents = []


def keep(*objs):
    static.extend(o for o in objs if o)


def shaft_radius(z):
    t = min(1.0, max(0.0, (z - SHAFT_Z0) / (SHAFT_Z1 - SHAFT_Z0)))
    return 4.0 + 5.6 * (1.0 - t) ** 1.35


def ring_sec(w, h, c=0.3):
    w, h = w / 2, h / 2
    return [(-w, -h + c), (-w + c, -h), (w - c, -h), (w, -h + c), (w, h - c), (w - c, h), (-w + c, h), (-w, h - c)]


def band(z, out, height, mat="alabaster", segments=64):
    """Moulded band hugging the shaft at height z."""
    r = shaft_radius(z) - 0.4
    prof = [(r, z - height / 2), (r + out * 0.6, z - height / 2), (r + out, z - height / 4), (r + out, z + height / 4),
            (r + out * 0.6, z + height / 2), (r, z + height / 2)]
    return cw.lathe(prof, mat, segments=segments, closed=True, name="band")


def shaft():
    """Spirally fluted shaft: 8 broad flutes making one turn every 60 m."""
    flutes, per, rows = 8, 5, 84
    cols = flutes * per
    verts = []
    for r in range(rows + 1):
        z = SHAFT_Z0 - 1.0 + (SHAFT_Z1 - SHAFT_Z0 + 1.0) * r / rows
        rad = shaft_radius(z)
        twist = TAU * (z - SHAFT_Z0) / 60.0
        for c in range(cols):
            a = TAU * c / cols
            cut = 0.09 * abs(math.sin((a - twist) * flutes / 2)) ** 1.2
            verts.append((rad * (1 - cut) * math.cos(a), rad * (1 - cut) * math.sin(a), z))
    faces = cw.grid_faces(rows + 1, cols, wrap_cols=True)
    faces += [tuple(reversed(range(cols))), tuple(rows * cols + i for i in range(cols))]
    obj = cw.mesh(verts, faces, "alabaster", "shaft")
    # a spiral of stair lights winding up inside
    cuts = []
    for k in range(26):
        z = 18.0 + k * 5.0
        if any(abs(z - zc) < 5.0 for zc in (36.0, 62.0, 90.0, 118.0, 136.0)):
            continue
        a = 40.0 * k
        r = shaft_radius(z)
        c = cw.box((2.6, 0.8, 2.8), "alabaster", at=(r, 0, z))
        cuts.append(cw.place(c, rot=(0, 0, a)))
    for c in cuts:
        cw._apply(obj, "BOOLEAN", operation="DIFFERENCE", solver="EXACT", object=c)
        cw.delete(c)
    return obj


def flower(z0, r_top, height, petals, lobe, mat="brass", thickness=0.35, cols=None):
    """A flared vent collar opening upward, its rim scalloped into petals."""
    cols = cols or petals * 8
    rs = shaft_radius(z0) - 0.6
    prof_t = [i / 8 for i in range(9)]
    loops = []
    for c in range(cols):
        a = TAU * c / cols
        wave = math.cos(petals * a)
        outer, inner = [], []
        for t in prof_t:
            r = rs + (r_top - rs) * t ** 2.2 * (1 + lobe * 0.16 * wave * t * t)
            z = z0 + height * t - lobe * height * 0.12 * (1 - wave) * t ** 4
            nr, nz = 2.2 * (r_top - rs) * t ** 1.2 + 1e-3, height
            ln = math.hypot(nr, nz)
            outer.append((r, z))
            inner.append((r - thickness * nz / ln, z + thickness * nr / ln))
        ring = outer + inner[::-1]
        loops.append([(r * math.cos(a), r * math.sin(a), z) for r, z in ring])
    n = len(loops[0])
    verts = [v for loop in loops for v in loop]
    faces = cw.grid_faces(cols, n, wrap_rows=True, wrap_cols=True)
    return cw.mesh(verts, faces, mat, "flower")


def pipes(z0, radius, count, h0, h1, r_pipe=0.55, mat="brass"):
    out = []
    for k in range(count):
        a = TAU * (k + 0.5) / count
        h = h0 + (h1 - h0) * (0.5 + 0.5 * math.sin(k * 2.39))
        pipe = cw.lathe([(0, 0), (r_pipe, 0), (r_pipe, h), (r_pipe * 1.25, h + 0.25), (r_pipe * 1.25, h + 0.6),
                         (r_pipe * 0.8, h + 0.6), (r_pipe * 0.8, h - 1.0), (0, h - 1.0)], mat, segments=8, name="pipe")
        out.append(cw.place(pipe, at=(radius * math.cos(a), radius * math.sin(a), z0)))
    return out


def collar(z0, r_top, height, petals, lobe):
    """A trumpet bell of brass with a bronze inner bell and vertical ribs."""
    keep(band(z0 - 1.6, 1.4, 2.4), band(z0 + 0.2, 0.9, 1.0, "bronze"))
    keep(flower(z0, r_top, height, petals, lobe, cols=petals * 8))
    keep(flower(z0 + height * 0.15, r_top * 0.62, height * 0.7, petals, lobe * 0.8, mat="bronze", thickness=0.3, cols=petals * 4))
    r = shaft_radius(z0)
    keep(cw.ring(r + 0.15, [(0, z0 + 1.2), (0.45, z0 + 1.2), (0.45, z0 + 1.7), (0, z0 + 1.7)], "glow", segments=48))
    rs = r - 0.6
    for k in range(petals):
        a = TAU * k / petals
        path = []
        for i in range(9):
            t = 0.08 + 0.9 * i / 8
            rr = rs + (r_top - rs) * t ** 2.2 * (1 + lobe * 0.16 * t * t) + 0.25
            path.append((rr * math.cos(a), rr * math.sin(a), z0 + height * t))
        keep(cw.sweep([(-0.25, -0.3), (0.25, -0.3), (0.25, 0.3), (-0.25, 0.3)], path, "bronze", up=(0, 0, 1), name="rib"))
    vents.append(cw.socket(f"vent_{len(vents) + 1}", (0, 0, z0 + height)))


def turbine(z, r_out, name, rate):
    r_hub = shaft_radius(z) + 1.6
    parts = [cw.ring(r_out, ring_sec(1.5, 2.6), "bronze", segments=64, name="rim"),
             cw.ring(r_hub, ring_sec(1.2, 2.8), "bronze", segments=40, name="hub"),
             cw.ring(r_out - 0.55, [(-0.18, 1.3), (0.18, 1.3), (0.18, 1.65), (-0.18, 1.65)], "glow", segments=64)]
    blades = 20
    for k in range(blades):
        span = r_out - r_hub - 0.8
        blade = cw.box((span, 0.22, 2.3), "brass", at=(r_hub + 0.4 + span / 2, 0, 0))
        cw.place(blade, rot=(38, 0, 0))
        parts.append(cw.place(blade, rot=(0, 0, 360 * k / blades)))
    for k in range(6):  # spokes keep the rim true
        spoke = cw.box((r_out - r_hub, 0.6, 0.6), "bronze", at=((r_out + r_hub) / 2, 0, -1.0))
        parts.append(cw.place(spoke, rot=(0, 0, 60 * k + 9)))
    node = cw.join(parts, name)
    node.location = (0, 0, z)
    cw.spin(node, rate)
    # fixed bearing collars above and below the hub
    keep(cw.lathe([(shaft_radius(z) - 0.4, z + 1.75), (r_hub + 0.4, z + 1.75), (r_hub + 0.4, z + 2.6), (shaft_radius(z) - 0.4, z + 3.2)],
                  "bronze", segments=48, closed=True))
    keep(cw.lathe([(shaft_radius(z) - 0.4, z - 3.2), (r_hub + 0.4, z - 2.6), (r_hub + 0.4, z - 1.75), (shaft_radius(z) - 0.4, z - 1.75)],
                  "bronze", segments=48, closed=True))
    return node


def plinth():
    keep(cw.lathe([(0, -14.0), (24.0, -14.0), (24.0, -6.0), (20.5, -6.0), (20.5, -1.2), (18.4, -1.2), (18.4, 0.4), (17.6, 0.4),
                   (17.6, 1.2), (16.8, 1.2), (16.8, 2.0), (16.0, 2.0), (16.0, 2.8), (0, 2.8)], "basalt", segments=48, name="footing"))
    body = cw.lathe([(0, 2.6), (12.6, 2.6), (12.6, 4.4), (12.0, 4.9), (11.4, 5.6), (11.4, 12.4), (11.9, 12.8), (12.3, 13.6),
                     (12.3, 14.4), (11.0, 14.9), (shaft_radius(15.0) - 0.3, 15.6), (0, 15.6)], "alabaster", segments=64, name="plinth")
    door = cw.prism([(1.6, 0), (1.6, 3.6), (1.13, 4.73), (0, 5.2), (-1.13, 4.73), (-1.6, 3.6), (-1.6, 0)], 6.0, "alabaster", name="cut")
    cw.place(door, at=(0, -11.5, 2.8))
    cw._apply(body, "BOOLEAN", operation="DIFFERENCE", solver="EXACT", object=door)
    cw.delete(door)
    keep(body)
    keep(cw.place(cw.prism([(2.4, 0), (2.4, 4.4), (1.7, 6.1), (0, 6.8), (-1.7, 6.1), (-2.4, 4.4), (-2.4, 0),
                            (-1.6, 0), (-1.6, 3.6), (-1.13, 4.73), (0, 5.2), (1.13, 4.73), (1.6, 3.6), (1.6, 0)], 1.0, "alabaster", name="frame"),
                  at=(0, -11.55, 2.8)))
    keep(cw.box((2.8, 0.5, 0.25), "glow", at=(0, -11.0, 2.75)))
    for k in range(7):  # steps down to the water at the door
        keep(cw.box((4.4, 0.7, 2.8 - k * 0.42), "basalt", at=(0, -16.2 - k * 0.7, (2.8 - k * 0.42) / 2 - 0.4)))
    # curved buttress fins rising into the shaft
    fin = [(8.0, 2.4)]
    for i in range(15):
        t = i / 14
        fin.append((19.5 - (19.5 - shaft_radius(30.0) - 0.4) * (1 - (1 - t) ** 2.4), 2.4 + 27.6 * t ** 1.5))
    fin += [(shaft_radius(30.0) - 0.6, 30.0), (shaft_radius(30.0) - 0.6, 2.4)]
    for k in range(6):
        f = cw.prism(fin, 1.6, "alabaster", name="fin")
        keep(cw.place(f, rot=(0, 0, 60 * k + 30)))
        cap = cw.box((2.0, 2.4, 1.0), "bronze", at=(19.0, 0, 2.9))
        keep(cw.place(cap, rot=(0, 0, 60 * k + 30)))


def organ(z0):
    """A crown of organ pipes graded in a rising spiral around the shaft."""
    r = shaft_radius(z0)
    keep(band(z0 - 1.6, 1.6, 2.6), band(z0 + 0.4, 1.2, 1.2, "bronze"))
    count = 18
    ring_r = r + 2.0
    for k in range(count):
        a = TAU * k / count
        h = 7.0 + 11.0 * k / (count - 1)
        rp = 0.95 if k % 2 == 0 else 0.75
        pipe = cw.lathe([(0, 0), (rp, 0), (rp, h), (rp * 1.3, h + 0.3), (rp * 1.3, h + 0.8), (rp * 0.8, h + 0.8), (rp * 0.8, h - 1.2), (0, h - 1.2)],
                        "brass", segments=6, name="pipe")
        keep(cw.place(pipe, at=(ring_r * math.cos(a), ring_r * math.sin(a), z0 + 0.6)))
        mouth = cw.box((0.3, rp * 1.2, rp * 1.4), "lacquer", at=(ring_r + rp + 0.05, 0, z0 + 2.6))
        keep(cw.place(mouth, rot=(0, 0, math.degrees(a))))
    for dz in (3.4, 7.8):
        keep(cw.place(cw.ring(ring_r, [(-1.25, -0.35), (1.25, -0.35), (1.25, 0.35), (-1.25, 0.35)], "bronze", segments=44), at=(0, 0, z0 + dz)))
    keep(cw.ring(r + 0.15, [(0, z0 + 1.4), (0.45, z0 + 1.4), (0.45, z0 + 1.9), (0, z0 + 1.9)], "glow", segments=48))
    vents.append(cw.socket(f"vent_{len(vents) + 1}", (0, 0, z0 + 18.0)))


def balcony(z, out=2.6):
    r = shaft_radius(z)
    keep(cw.lathe([(r - 0.3, z - 1.2), (r + out, z - 0.2), (r + out, z + 0.3), (r - 0.3, z + 0.3)], "alabaster", segments=48, closed=True, name="balcony"))
    keep(cw.ring(r + out - 0.25, [(-0.25, z + 0.3), (0.25, z + 0.3), (0.25, z + 1.4), (0.4, z + 1.4), (0.4, z + 1.7),
                                  (-0.4, z + 1.7), (-0.4, z + 1.4), (-0.25, z + 1.4)], "alabaster", segments=48, name="rail"))


def crown():
    z0 = SHAFT_Z1 - 4.0
    keep(band(z0 - 2.5, 1.6, 3.0), band(z0 - 0.5, 1.0, 1.0, "bronze"))
    keep(flower(z0, 13.0, 10.0, 9, 1.0, cols=63))
    keep(flower(z0 + 1.5, 7.5, 8.0, 9, 0.8, mat="bronze", cols=45))
    keep(*pipes(z0 + 1.0, shaft_radius(z0) + 1.2, 9, 8.0, 12.0, 0.5))
    keep(cw.lathe([(0, SHAFT_Z1 - 1.0), (3.6, SHAFT_Z1 - 1.0), (3.0, SHAFT_Z1 + 1.0), (1.4, SHAFT_Z1 + 3.0), (0.9, 158.0),
                   (0.6, 162.0), (0.15, 166.5), (0, 166.5)], "brass", segments=16, name="needle"))
    keep(cw.place(cw.lathe([(0, -1.5), (1.06, -1.06), (1.5, 0), (1.06, 1.06), (0, 1.5)], "brass", segments=16), at=(0, 0, 159.0)))
    keep(cw.ring(2.6, ring_sec(0.4, 0.4, 0.1), "brass", segments=24))
    keep(cw.place(cw.ring(2.6, ring_sec(0.35, 0.35, 0.1), "glow", segments=24), at=(0, 0, 159.0), rot=(90, 0, 0)))
    keep(cw.ring(shaft_radius(z0) + 0.2, [(0, z0 + 2.0), (0.5, z0 + 2.0), (0.5, z0 + 2.6), (0, z0 + 2.6)], "glow", segments=32))
    cw.socket("thermal", (0, 0, z0 + 9.0))


# ---------------------------------------------------------------- assemble

plinth()
keep(shaft())
collar(32.0, 17.0, 15.0, 8, 1.0)
organ(84.0)
collar(132.0, 9.5, 10.0, 6, 1.0)
balcony(106.0)
for zc in (50.0, 74.0, 108.0, 126.0):
    keep(band(zc, 0.6, 1.2))
spinners = [turbine(z, r, name, rate) for (z, r), name, rate in zip(TURBINES, ("spin_vane_a", "spin_vane_b"), (0.22, -0.3))]
crown()

spire = cw.join(static, "thermal_spire")
cw.collide_capsule((0, 0, -6.0), (0, 0, 6.0), 17.0)
cw.collide_capsule((0, 0, 12.0), (0, 0, 60.0), 9.6)
cw.collide_capsule((0, 0, 60.0), (0, 0, 118.0), 7.6)
cw.collide_capsule((0, 0, 118.0), (0, 0, 160.0), 5.6)
cw.collide_ring((0, 0, 47.0), (0, 0, 1), 17.0, 1.6)
cw.collide_capsule((0, 0, 86.0), (0, 0, 100.0), 9.2)
cw.collide_ring((0, 0, 142.0), (0, 0, 1), 9.5, 1.4)
cw.collide_ring((0, 0, 158.0), (0, 0, 1), 13.0, 1.6)
for z, r in TURBINES:
    cw.collide_ring((0, 0, z), (0, 0, 1), r, 1.6)
cw.finish([spire], max_edge=9.0, ao_distance=14.0, ao_samples=40, floor=None)
cw.finish(spinners, max_edge=9.0, ao_distance=2.5, ao_samples=40, floor=None)
cw.export("r1-thermal-spire")
