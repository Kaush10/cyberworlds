"""Meridian Gate: the monumental portal between worlds.

Three nested rings stand in the XZ plane around a centre at z = 56, so the lower arc
dips under the water and a craft skims straight through along Y. The outer ring rides
on trunnions in the bearings of two fluted pylons; a fixed meridian arch spans the
pylons and its apex index reads the rings' graduated limbs. `open` swings the rings
from tilted and slumped to aligned.
"""

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import bpy  # noqa: E402
import cwlib as cw  # noqa: E402
from mathutils import Vector  # noqa: E402

PI = math.pi
V = Vector
CZ = 56.0
TOWER_X, TOWER_Y = 83.0, 12.2


def tube(points, radius, mat, sides=8, up=(0, 0, 1), name="tube"):
    scale = radius if callable(radius) else (lambda t: radius)
    return cw.sweep(cw.circle(1.0, sides), points, mat, up=up, scale=scale, name=name)


def mirrored(profile):
    """Close a half profile given on the +dz side from the inner edge to the outer edge."""
    back = [(dr, -dz) for dr, dz in reversed(profile)]
    return profile + back[1:-1] if profile[0][1] == 0 and profile[-1][1] == 0 else profile + back


def band_profile(w, d, step=0.45, fillet=0.35, groove=0.0):
    """Moulded ring section: radial width w, axial depth d, stepped faces, optional outer groove."""
    a, b = w / 2, d / 2
    half = [
        (-a, 0.0),
        (-a, b - step - fillet),
        (-a + fillet * 0.6, b - step),
        (-a + step, b - step),
        (-a + step, b - fillet * 0.4),
        (-a + step + fillet, b),
        (a - step - fillet, b),
        (a - step, b - fillet * 0.4),
        (a - step, b - step),
        (a - fillet * 0.6, b - step),
        (a, b - step - fillet),
    ]
    if groove:
        half += [(a, groove), (a - groove * 0.8, groove * 0.7)]
        half = half + [(a - groove * 0.8, 0.0)]
    else:
        half += [(a, 0.0)]
    return mirrored(half)


# ---------------------------------------------------------------- rings

RINGS = {
    # name: inner radius, radial width, axial depth, body material, accent material, spin rad/s
    "inner": (62.0, 5.5, 5.0, "alabaster", "brass", 0.07),
    "mid": (68.7, 5.5, 6.0, "bronze", "brass", -0.045),
    "outer": (75.4, 6.0, 7.0, "alabaster", "bronze", 0.025),
}
STEP = 0.8


def ticks(radius, face_z, start, end, step, sign, mat="brass", lengths=(2.0, 1.3, 0.8)):
    parts = []
    n = int(round((end - start) / step))
    for i in range(n + 1):
        deg = start + i * step
        major, mid = i % 10 == 0, i % 5 == 0
        length = lengths[0] if major else (lengths[1] if mid else lengths[2])
        width = 0.42 if major else (0.3 if mid else 0.2)
        tick = cw.box((length, width, 0.42), mat, at=(radius - length / 2, 0, face_z + sign * 0.15), name="tick")
        cw.place(tick, rot=(0, 0, deg))
        parts.append(tick)
    return parts


def gem(radius, angle, face_z, sign, size=1.0):
    bezel = cw.lathe([(0, -0.3), (1.0, -0.3), (1.05, 0.15), (0.85, 0.4), (0, 0.4)], "bronze", 12, name="bezel")
    stone = cw.crystal(0.62, 1.4, sides=6, waist=0.3, jitter=0.0, name="gem")
    parts = []
    for p in (bezel, stone):
        cw.place(p, scale=size, rot=(0 if sign > 0 else 180, 0, 0))
        a = math.radians(angle)
        cw.place(p, at=(radius * math.cos(a), radius * math.sin(a), face_z), rot=(0, 0, angle))
        parts.append(p)
    return parts


def pointer(r_edge, angle, length, width, face_depth):
    """A flame-shaped brass star pointer reaching inward from the inner edge, like an astrolabe rete."""
    outline = []
    for i in range(13):
        t = i / 12
        hw = width * (math.sin(PI * min(1.0, t * 1.3)) ** 0.6) * (1 - t) ** 0.4 + 0.1 * (1 - t)
        outline.append((-length * t, hw))
    pts2d = outline + [(x, -y) for x, y in reversed(outline[1:-1])]
    verts = [(r_edge + 0.6 + x, y, -face_depth / 2) for x, y in pts2d] + [(r_edge + 0.6 + x, y, face_depth / 2) for x, y in pts2d]
    n = len(pts2d)
    faces = [tuple(range(n)), tuple(reversed(range(n, 2 * n)))]
    faces += [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    parts = [cw.mesh(verts, faces, "brass", "pointer")]
    for sign in (1, -1):
        eye = cw.crystal(0.45, 1.1, sides=6, waist=0.5, jitter=0.0, name="pointer_gem")
        cw.place(eye, at=(r_edge + 0.6 - length * 0.42, 0, sign * face_depth / 2 - sign * 0.3), rot=(0 if sign > 0 else 180, 0, 0))
        parts.append(eye)
    for p in parts:
        cw.place(p, rot=(0, 0, angle))
    return parts


def build_ring(key):
    r_in, w, d, mat, accent, _ = RINGS[key]
    rc = r_in + w / 2
    a, b = w / 2, d / 2
    parts = [cw.ring(rc, band_profile(w, d, step=STEP, fillet=0.55, groove=0.8), mat, 160, name="ring_body")]
    for sign in (1, -1):
        for dr, rad in ((a - 0.42, 0.42), (-(a - 0.42), 0.34)):
            roll = cw.ring(rc + dr, cw.circle(rad, 5), accent, 112, name="roll")
            cw.place(roll, at=(0, 0, sign * (b - STEP + rad * 0.55)))
            parts.append(roll)
        line = cw.ring(rc - 1.0, [(-0.3, -0.25), (0.3, -0.25), (0.22, 0.25), (-0.22, 0.25)], "glow", 112, name="face_glow")
        cw.place(line, at=(0, 0, sign * b), scale=(1, 1, sign))
        parts.append(line)
    parts.append(cw.ring(rc + a - 0.45, cw.circle(0.38, 5), "glow", 112, name="groove_glow"))
    tick_r = rc + 1.35
    if key == "outer":
        for sign in (1, -1):
            parts += ticks(tick_r, sign * b, -40, 230, 2, sign)
            for ang in (251, 268, 301, 322):
                parts += gem(rc, ang, sign * b, sign, 1.2)
            cart = cw.box((3.6, 9.5, 0.8), "brass", at=(rc, 0, sign * (b + 0.15)), bevel_width=0.28, segments=1, name="cartouche")
            jewel = cw.crystal(1.15, 2.4, sides=6, waist=0.5, jitter=0.0, name="cartouche_gem")
            cw.place(jewel, at=(rc, 0, sign * (b + 0.3)), rot=(0 if sign > 0 else 180, 0, 0))
            for p in (cart, jewel):
                cw.place(p, rot=(0, 0, 285))
            parts += [cart, jewel]
        for ang in (0, 180):
            pin = cw.lathe([(0, 0), (1.9, 0), (1.9, 3.4), (1.5, 3.8), (0, 3.8)], "bronze", 16, name="trunnion")
            cw.place(pin, at=(rc + a - 0.6, 0, 0), rot=(0, 90, 0))
            cw.place(pin, rot=(0, 0, ang))
            parts.append(pin)
    elif key == "mid":
        for sign in (1, -1):
            parts += ticks(tick_r, sign * b, 40, 170, 2.5, sign, "brass", (1.8, 1.2, 0.7))
            for ang in (300, 306, 312):
                parts += gem(rc, ang, sign * b, sign, 1.0)
            for ang in (200, 236):
                parts += gem(rc, ang, sign * b, sign, 0.85)
        for i in range(70):
            ang = 180 + i * 2.15
            tooth = cw.box((0.9, 1.1, d * 0.55), "brass", at=(rc + a + 0.0, 0, 0), bevel_width=0.12, segments=1, name="tooth")
            cw.place(tooth, rot=(0, 0, ang))
            parts.append(tooth)
        for ang in (60, 333):
            notch = cw.box((w + 0.4, 1.8, d + 0.4), "basalt", at=(rc, 0, 0), name="notch")
            cw.place(notch, rot=(0, 0, ang))
            parts.append(notch)
    else:
        for sign in (1, -1):
            parts += ticks(tick_r, sign * b, 0, 355, 5, sign, "glow", (1.6, 1.0, 0.6))
            parts += gem(rc, 202, sign * b, sign, 1.3)
        for ang, length, width in ((30, 1.2, 1.0), (148, 1.0, 0.8), (262, 1.15, 0.9)):
            parts += pointer(r_in, ang, length + 0.6, width, 0.7)
    return parts


# ---------------------------------------------------------------- pylons, arch and marker

TOWER_TOP = 84.0
BRIDGE_Z0, BRIDGE_Z1 = 86.0, 92.0


def build_pylon(side):
    parts = []
    x0 = side * TOWER_X
    tiers = [((27, 50, 12.6), -12.0, "basalt", 0.5), ((23, 45, 2.0), 0.6, "basalt", 0.4), ((23.8, 45.8, 0.6), 2.6, "alabaster", 0.2), ((19, 40, 2.4), 3.2, "basalt", 0.35)]
    for (sx, sy, sz), z0, mat, bev in tiers:
        parts.append(cw.box((sx, sy, sz), mat, at=(x0, 0, z0 + sz / 2), bevel_width=bev, segments=1, taper=0.985))
    for ty in (TOWER_Y, -TOWER_Y):
        parts += build_tower(x0, ty, side)
    # cradle beam and trunnion bearing between the towers
    parts.append(cw.box((7.8, 2 * TOWER_Y, 6.0), "alabaster", at=(side * 86.1, 0, 48.0), bevel_width=0.4, segments=1))
    parts.append(cw.box((8.4, 2 * TOWER_Y + 0.6, 1.0), "brass", at=(side * 86.1, 0, 45.2), bevel_width=0.2, segments=1))
    saddle = cw.box((3.4, 6.4, 3.2), "brass", at=(side * 83.6, 0, 52.4), bevel_width=0.3, segments=1)
    collar = cw.lathe([(2.15, -1.6), (3.7, -1.6), (3.95, -1.1), (3.95, 1.1), (3.7, 1.6), (2.15, 1.6)], "brass", 24, closed=True, name="bearing")
    cw.place(collar, at=(side * 83.6, 0, CZ), rot=(0, 90, 0))
    parts += [saddle, collar]
    # bridge on the tower heads, carrying the arch
    parts.append(cw.box((14.5, 2 * TOWER_Y + 13.0, BRIDGE_Z1 - BRIDGE_Z0), "alabaster", at=(side * 83.3, 0, (BRIDGE_Z0 + BRIDGE_Z1) / 2), bevel_width=0.5, segments=1))
    parts.append(cw.box((16.0, 2 * TOWER_Y + 14.6, 1.6), "basalt", at=(side * 83.3, 0, BRIDGE_Z1 + 0.8), bevel_width=0.35, segments=1))
    parts.append(cw.box((14.9, 2 * TOWER_Y + 13.4, 0.9), "brass", at=(side * 83.3, 0, BRIDGE_Z0 + 1.3), bevel_width=0.2, segments=1))
    for gy in (-12, -6, 0, 6, 12):
        stud = cw.crystal(0.5, 1.1, sides=6, waist=0.5, jitter=0.0, name="bridge_gem")
        cw.place(stud, at=(side * (83.3 - 7.25), gy, (BRIDGE_Z0 + BRIDGE_Z1) / 2 + 0.6), rot=(0, -90 * side, 0))
        parts.append(stud)
    # a stepped lantern finial above each tower, clear of the arch footing
    z = BRIDGE_Z1 + 1.6
    for ty in (TOWER_Y, -TOWER_Y):
        attic = cw.lathe([(0, z), (5.6, z), (5.6, z + 1.4), (4.6, z + 1.8), (4.6, z + 3.4), (3.7, z + 4.0), (3.3, z + 6.2), (4.1, z + 6.8), (4.1, z + 7.6), (0, z + 7.6)], "alabaster", 8, name="attic")
        cw.place(attic, at=(x0, ty, 0), rot=(0, 0, 22.5))
        band = cw.lathe([(0, z + 1.4), (4.85, z + 1.4), (4.85, z + 2.3), (0, z + 2.3)], "brass", 8, name="attic_band")
        cw.place(band, at=(x0, ty, 0), rot=(0, 0, 22.5))
        dome = cw.lathe([(0, z + 7.5), (3.4, z + 7.5), (3.1, z + 8.6), (2.2, z + 9.5), (1.1, z + 10.0), (0, z + 10.1)], "bronze", 16, name="attic_dome")
        cw.place(dome, at=(x0, ty, 0))
        spark = cw.crystal(1.0, 4.2, sides=6, waist=0.3, jitter=0.0, name="attic_gem")
        cw.place(spark, at=(x0, ty, z + 9.8))
        parts += [attic, band, dome, spark]
    return parts


def build_tower(x0, ty, side):
    parts = []
    base = cw.lathe([(0, 5.5), (7.7, 5.5), (7.7, 6.4), (7.2, 7.0), (6.6, 7.6), (6.35, 8.4), (0, 8.4)], "alabaster", 40, name="tower_base")
    cw.place(base, at=(x0, ty, 0))
    shaft = cw.fluted_column(6.0, TOWER_TOP - 8.2, "alabaster", flutes=20, depth=0.06, entasis=0.12, rows=10, per_flute=4)
    cw.place(shaft, at=(x0, ty, 8.2))
    parts += [base, shaft]
    for z, r in ((8.6, 6.3), (34.0, 6.05), (60.0, 5.7)):
        band = cw.ring(r, [(-0.3, -0.7), (0.35, -0.7), (0.5, -0.3), (0.5, 0.3), (0.35, 0.7), (-0.3, 0.7)], "brass", 40, name="tower_band")
        cw.place(band, at=(x0, ty, z))
        parts.append(band)
    for k in range(4):
        a = PI / 20 * (2 * (5 * k + 2) + 1)
        pts = [V((x0 + 5.68 * math.cos(a) * (1 - 0.12 * t**1.6), ty + 5.68 * math.sin(a) * (1 - 0.12 * t**1.6), 10.0 + 70 * t)) for t in (i / 9 for i in range(10))]
        parts.append(tube(pts, 0.34, "glow", 5, up=(math.cos(a), math.sin(a), 0), name="flute_glow"))
    capital = cw.lathe([(0, TOWER_TOP - 0.6), (5.25, TOWER_TOP - 0.6), (5.45, TOWER_TOP + 0.3), (6.1, TOWER_TOP + 1.2), (6.9, BRIDGE_Z0 + 0.2), (0, BRIDGE_Z0 + 0.2)], "bronze", 40, name="capital")
    cw.place(capital, at=(x0, ty, 0))
    glow = cw.ring(5.42, [(-0.1, -0.3), (0.22, -0.3), (0.22, 0.3), (-0.1, 0.3)], "glow", 40, name="capital_glow")
    cw.place(glow, at=(x0, ty, TOWER_TOP - 1.4))
    parts += [capital, glow]
    out = 1 if ty > 0 else -1
    parts += fin((x0, ty + out * 5.7, 0), (0, out, 0), 36.0, 7.5)
    parts += fin((x0 + side * 5.7, ty, 0), (side, 0, 0), 30.0, 5.0)
    return parts


def fin(root, direction, height, reach, thick=2.4):
    """A concave buttress plate rising from the plinth to the shaft, capped in brass."""
    d = V(direction)
    side = V((0, 0, 1)).cross(d).normalized()
    base = V(root)
    curve = []
    for i in range(12):
        t = i / 11
        out = reach * (1 - math.sin(PI / 2 * t)) ** 1.6
        curve.append(base + d * (out + 0.3) + V((0, 0, 5.6 + (height - 5.6) * t)))
    outline = curve + [base + V((0, 0, height)) - d * 0.5, base + V((0, 0, 5.6)) - d * 0.5]
    n = len(outline)
    verts = [p + side * (thick / 2) for p in outline] + [p - side * (thick / 2) for p in outline]
    faces = [tuple(range(n)), tuple(reversed(range(n, 2 * n)))]
    faces += [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    plate = cw.mesh(verts, faces, "alabaster_dark", "fin")
    cap = cw.sweep([(-thick / 2 - 0.25, -0.2), (thick / 2 + 0.25, -0.2), (thick / 2 + 0.1, 0.45), (-thick / 2 - 0.1, 0.45)], curve, "brass", up=tuple(side), name="fin_cap")
    return [plate, cap]


ARCH_R0, ARCH_R1, ARCH_D = 85.6, 91.2, 8.0
ARCH_A0 = math.degrees(math.atan2(BRIDGE_Z1 + 1.6 - CZ, 83.0))


def build_arch():
    rc = (ARCH_R0 + ARCH_R1) / 2
    w = ARCH_R1 - ARCH_R0
    a0, a1 = math.radians(ARCH_A0), math.radians(180 - ARCH_A0)
    parts = [cw.ring(rc, band_profile(w, ARCH_D, step=0.9, fillet=0.6, groove=0.8), "alabaster", 120, arc=(a0, a1), name="arch")]
    for sign in (1, -1):
        for dr, rad in ((w / 2 - 0.47, 0.42), (-(w / 2 - 0.47), 0.36)):
            roll = cw.ring(rc + dr, cw.circle(rad, 5), "brass", 96, arc=(a0, a1), name="arch_roll")
            cw.place(roll, at=(0, 0, sign * (ARCH_D / 2 - 0.9 + rad * 0.55)))
            parts.append(roll)
        line = cw.ring(rc, [(-0.3, -0.25), (0.3, -0.25), (0.22, 0.25), (-0.22, 0.25)], "glow", 96, arc=(a0, a1), name="arch_glow")
        cw.place(line, at=(0, 0, sign * ARCH_D / 2), scale=(1, 1, sign))
        parts.append(line)
        for k in range(9):
            ang = 36 + 13.5 * k
            if abs(ang - 90) < 5:
                continue
            boss = cw.lathe([(0, -0.2), (1.2, -0.2), (1.25, 0.25), (0.95, 0.55), (0.4, 0.8), (0, 0.82)], "brass", 12, name="boss")
            cw.place(boss, rot=(0 if sign > 0 else 180, 0, 0))
            a = math.radians(ang)
            cw.place(boss, at=(rc * math.cos(a) * 1.0, rc * math.sin(a), sign * ARCH_D / 2))
            parts.append(boss)
    # index: a blade on the inner face at the apex, pointing down at the rings
    outer_edge = RINGS["outer"][0] + RINGS["outer"][1]
    reach = ARCH_R0 - outer_edge - 0.9
    blade = cw.prism([(-1.4, 0.4), (1.4, 0.4), (0.22, -reach * 0.8), (0.0, -reach), (-0.22, -reach * 0.8)], 1.8, "brass", bevel_width=0.08)
    cw.place(blade, rot=(-90, 0, 0))
    cw.place(blade, at=(0, ARCH_R0, 0))
    jewel = cw.crystal(0.5, 1.4, sides=6, waist=0.5, jitter=0.0, name="index_gem")
    cw.place(jewel, at=(0, ARCH_R0 - reach * 0.35, -0.7))
    parts += [blade, jewel]
    for p in parts:
        cw.place(p, at=(0, 0, CZ), rot=(90, 0, 0))
    return parts


def build_marker():
    top = CZ + ARCH_R1 - 0.2
    parts = []
    plinth = cw.lathe([(0, -0.4), (4.8, -0.4), (4.8, 0.6), (4.0, 1.0), (4.0, 2.0), (3.3, 2.4), (2.9, 3.2), (3.4, 3.6), (3.4, 4.2), (0, 4.2)], "bronze", 8, name="marker_plinth")
    cw.place(plinth, at=(0, 0, top), rot=(0, 0, 22.5))
    spire = cw.crystal(2.0, 7.5, sides=6, waist=0.25, jitter=0.0, name="marker_crystal")
    cw.place(spire, at=(0, 0, top + 3.9))
    parts += [plinth, spire]
    for sx in (1, -1):
        scroll = []
        for i in range(16):
            t = i / 15
            ang = PI * 1.25 * t
            rr = 3.6 * (1 - 0.55 * t)
            scroll.append(V((sx * (3.6 + rr * math.sin(ang) * 0.9), 0, top + 3.8 + rr * (1 - math.cos(ang)) * 0.9)))
        parts.append(tube(scroll, lambda t: 0.55 * (1 - 0.6 * t), "brass", 8, up=(0, 1, 0), name="scroll"))
    halo = cw.ring(2.8, cw.circle(0.3, 6), "brass", 32, name="marker_halo")
    cw.place(halo, at=(0, 0, top + 7.0), rot=(90, 0, 0))
    parts.append(halo)
    return parts


# ---------------------------------------------------------------- assemble


def main():
    cw.reset(seed=3)
    body_parts = build_pylon(1) + build_pylon(-1) + build_arch() + build_marker()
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
    cw.finish(meshes, max_edge=10.0, ao_distance=22.0, ao_samples=40)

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

    for side in (1, -1):
        x0 = side * TOWER_X
        cw.collide_box((x0, 0, -12.0 + 15.2 / 2), (27, 50, 15.2))
        cw.collide_box((x0, 0, 4.4), (19, 40, 2.4))
        for ty in (TOWER_Y, -TOWER_Y):
            cw.collide_capsule((x0, ty, 8.0 + 6.2), (x0, ty, BRIDGE_Z0 - 6.2), 6.4)
            out = 1 if ty > 0 else -1
            cw.collide_box((x0, ty + out * 9.0, 14.0), (2.4, 7.0, 17.0))
        cw.collide_box((side * 86.1, 0, 48.0), (7.8, 2 * TOWER_Y, 6.0))
        cw.collide_box((side * 83.3, 0, (BRIDGE_Z0 + BRIDGE_Z1 + 1.6) / 2), (16.0, 2 * TOWER_Y + 14.6, BRIDGE_Z1 + 1.6 - BRIDGE_Z0))
    rc = (ARCH_R0 + ARCH_R1) / 2
    steps = 10
    for k in range(steps):
        a0 = math.radians(ARCH_A0 + (180 - 2 * ARCH_A0) * k / steps)
        a1 = math.radians(ARCH_A0 + (180 - 2 * ARCH_A0) * (k + 1) / steps)
        cw.collide_capsule((rc * math.cos(a0), 0, CZ + rc * math.sin(a0)), (rc * math.cos(a1), 0, CZ + rc * math.sin(a1)), 4.0)
    outer_r, outer_w = RINGS["outer"][0], RINGS["outer"][1]
    cw.collide_ring((0, 0, CZ), (0, 1, 0), outer_r + outer_w / 2, 3.4, mover="spin_ring_outer")
    cw.export("meridian-gate")


main()
