"""Realm 1, The Glass Meridian: the sea furniture that marks the currents.

Every node stands at the waterline on its own pivot and faces +Y, downstream:
two tide lanterns, a mooring post, and three drowned pieces of the old harbour
(a stair, a quay kerb and a fallen sleeping head). Lantern lamps use the `glow`
slot and carry a `socket_lamp` where the engine hangs their halo.
"""

import math
import os
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import cwlib as cw  # noqa: E402

from mathutils import Vector  # noqa: E402

TAU = math.tau
# Lanterns are sculpted at a comfortable size, then grown to read from a craft passing at speed.
LANTERN = 1.3
cw.reset(seed=23)
rng = random.Random(23)


def bezier(p0, p1, p2, p3, n=8):
    pts = []
    for i in range(n):
        t = i / (n - 1)
        a, b, c, d = (1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t**3
        pts.append(tuple(a * p0[k] + b * p1[k] + c * p2[k] + d * p3[k] for k in range(3)))
    return pts


def tube(path, r0, r1, mat, sides=6, up=(0.31, 0.95, 0.12), name="tube"):
    return cw.sweep(cw.circle(1.0, sides), path, mat, up=up, scale=lambda t: r0 + (r1 - r0) * t, name=name)


def hull(radius, top, bottom, segments):
    """A bronze float shaped like a river pebble: deep keel below, low shoulder above."""
    profile = [(0, bottom), (radius * 0.45, bottom + 0.06), (radius * 0.86, bottom * 0.42), (radius, 0.0),
               (radius * 0.97, top * 0.55), (radius * 0.84, top), (0, top)]
    parts = [cw.lathe(profile, "bronze", segments, name="hull")]
    band = cw.ring(radius + 0.015, [(-0.03, -0.11), (0.05, -0.08), (0.06, 0.0), (0.05, 0.08), (-0.03, 0.11)], "alabaster", segments)
    parts.append(cw.place(band, at=(0, 0, 0.03)))
    rim = cw.ring(radius * 0.84, cw.circle(0.045, 5), "brass", segments)
    parts.append(cw.place(rim, at=(0, 0, top)))
    return parts


def grown(parts, lamp_at):
    for p in parts:
        cw.place(p, scale=LANTERN)
    cw.socket("lamp", tuple(c * LANTERN for c in lamp_at))
    return parts


def lamp(at, radius, height):
    """A crystal shard hung or cradled at `at` (its centre), with a socket for the engine's halo."""
    shard = cw.crystal(radius, height, mat="glow", sides=6, jitter=0.05, name="lamp")
    cw.place(shard, at=(at[0], at[1], at[2] - height * 0.45))
    return shard


# ---------------------------------------------------------------- lanterns


def leaf(length, height, thickness, mat, segments=8):
    """A slim ellipsoid lying along Y: a folded wing, a tail."""
    profile = [(math.sin(math.pi * k / 6), -math.cos(math.pi * k / 6)) for k in range(7)]
    body = cw.lathe(profile, mat, segments, name="leaf")
    return cw.place(body, scale=(thickness, height, length / 2))


def heron():
    """The heron lantern: a bronze bird resting on a float, holding its lamp out ahead on a chain."""
    parts = hull(1.05, 0.32, -0.75, 20)
    deck = [(0, 0.28), (0.6, 0.28), (0.6, 0.4), (0.5, 0.48), (0.42, 0.66), (0.48, 0.72), (0, 0.72)]
    parts.append(cw.place(cw.lathe(deck, "alabaster", 8), rot=(0, 0, 22.5)))
    parts.append(cw.place(leaf(1.4, 0.34, 0.32, "bronze", 12), at=(0, -0.08, 1.02), rot=(-76, 0, 0)))
    for side in (-1, 1):
        wing = cw.place(leaf(1.5, 0.2, 0.05, "verdigris"), rot=(-80, 0, side * 7))
        parts.append(cw.place(wing, at=(side * 0.27, -0.36, 1.12)))
    neck = bezier((0, 0.4, 1.12), (0, 0.02, 2.1), (0, 1.0, 2.62), (0, 0.48, 3.46), 12)
    parts.append(tube(neck, 0.13, 0.072, "bronze", sides=7, up=(1, 0, 0), name="neck"))
    head = cw.lathe([(0, -0.24), (0.08, -0.2), (0.115, -0.06), (0.1, 0.08), (0.06, 0.2), (0, 0.26)], "bronze", 10, name="head")
    parts.append(cw.place(head, at=(0, 0.6, 3.53), rot=(-80, 0, 0)))
    beak = cw.lathe([(0, 0), (0.05, 0.02), (0.035, 0.35), (0, 0.72)], "brass", 8, name="beak")
    parts.append(cw.place(beak, at=(0, 0.8, 3.5), rot=(-104, 0, 0)))
    crest = tube(bezier((0, 0.48, 3.62), (0, 0.3, 3.74), (0, 0.1, 3.74), (0, -0.06, 3.64), 6), 0.03, 0.008, "brass", 5, up=(1, 0, 0))
    parts.append(crest)
    tip = (0, 1.48, 3.33)
    parts.append(tube([tip, (0, 1.48, 3.15), (0, 1.48, 2.96)], 0.02, 0.02, "brass", 4, up=(1, 0, 0), name="chain"))
    cap = cw.lathe([(0, 2.98), (0.12, 2.94), (0.2, 2.86), (0, 2.84)], "brass", 8, name="cap")
    parts.append(cw.place(cap, at=(0, 1.48, 0)))
    parts.append(lamp((0, 1.48, 2.6), 0.2, 0.62))
    cage = cw.ring(0.21, cw.circle(0.02, 4), "brass", 10)
    parts.append(cw.place(cage, at=(0, 1.48, 2.58)))
    return grown(parts, (0, 1.48, 2.6))


def lotus():
    """The lotus lantern: a short alabaster stem on a float, a bronze cup of petals cradling the lamp."""
    parts = hull(0.86, 0.26, -0.58, 16)
    parts.append(cw.lathe([(0, 0.24), (0.7, 0.24), (0.66, 0.31), (0, 0.31)], "alabaster", 16, name="deck"))
    stem = cw.fluted_column(0.15, 0.92, "alabaster", flutes=8, depth=0.12, entasis=0.18, rows=2, per_flute=2, name="stem")
    parts.append(cw.place(stem, at=(0, 0, 0.24)))
    parts.append(cw.place(cw.ring(0.15, cw.circle(0.04, 5), "brass", 12), at=(0, 0, 1.14)))
    for whorl, (count, reach, rise, width, mat, turn) in enumerate(((8, 0.5, 0.62, 0.21, "bronze", 0.0), (5, 0.3, 0.68, 0.15, "alabaster", 0.5))):
        for k in range(count):
            a = TAU * (k + turn) / count
            ca, sa = math.cos(a), math.sin(a)
            r = lambda d, z: (d * ca, d * sa, 1.14 + z)  # noqa: E731
            path = [r(0.08, 0.0), r(0.24 * reach / 0.5, 0.12), r(reach * 0.92, rise * 0.55), r(reach, rise * 0.86), r(reach * 0.86, rise)]
            petal = cw.sweep(cw.circle(1.0, 6, squash=0.24), path, mat, up=(ca, sa, 0),
                             scale=lambda t, w=width: (0.03 + w * math.sin(math.pi * (0.12 + 0.82 * t)) ** 0.8, 0.16), name="petal")
            parts.append(petal)
    parts.append(lamp((0, 0, 1.56), 0.17, 0.5))
    return grown(parts, (0, 0, 1.56))


# ---------------------------------------------------------------- mooring post


def mooring():
    """An octagonal alabaster post stained at the tide line, a bronze ring and a red cord drifting off."""
    wet = [(0, -3.0), (0.46, -3.0), (0.44, 0.0), (0.43, 0.55), (0, 0.55)]
    dry = [(0, 0.55), (0.43, 0.55), (0.41, 1.55), (0.47, 1.64), (0.47, 1.8), (0.39, 1.9), (0.36, 3.25), (0.45, 3.34), (0.45, 3.5),
           (0.31, 3.6), (0.27, 3.74), (0.34, 3.9), (0.3, 4.14), (0.17, 4.34), (0, 4.46)]
    parts = [cw.place(cw.lathe(wet, "alabaster_dark", 8), rot=(0, 0, 22.5)), cw.place(cw.lathe(dry, "alabaster", 8), rot=(0, 0, 22.5))]
    for z in (1.72, 3.42):
        parts.append(cw.place(cw.ring(0.475, cw.circle(0.035, 4), "brass", 16), at=(0, 0, z)))
    boss = cw.lathe([(0, 0), (0.17, 0), (0.17, 0.12), (0.1, 0.2), (0.07, 0.34), (0, 0.36)], "bronze", 10, name="boss")
    parts.append(cw.place(boss, at=(0, 0.36, 2.62), rot=(-90, 0, 0)))
    loop = cw.ring(0.27, cw.circle(0.045, 6), "bronze", 18)
    parts.append(cw.place(loop, at=(0, 0.69, 2.38), rot=(0, 90, 0)))
    cord = bezier((0.02, 0.7, 2.12), (0.1, 1.0, 0.9), (0.3, 1.5, 0.08), (0.6, 2.2, 0.04), 7)
    cord += bezier((0.6, 2.2, 0.04), (1.1, 3.1, 0.02), (0.4, 4.2, 0.0), (1.2, 5.6, -0.04), 7)[1:]
    parts.append(tube(cord, 0.05, 0.04, "cloth", 5, up=(1, 0, 0), name="cord"))
    return parts


# ---------------------------------------------------------------- drowned harbour


def stair():
    """A flight of steps climbing out of the sea to a landing that no longer leads anywhere."""
    parts = []
    width, top, rise, tread = 4.6, 2.5, 0.38, 0.78
    parts.append(cw.box((width + 0.6, 3.2, top + 4.0), "alabaster", at=(0, 1.6, (top - 4.0) / 2), bevel_width=0.07, segments=1))
    for i in range(11):
        z = top - rise * (i + 1)
        y = -tread * (i + 0.5)
        parts.append(cw.box((width, tread + 0.02, z + 4.0), "alabaster", at=(0, y, (z - 4.0) / 2), bevel_width=0.04, segments=1))
    for side, broken in ((-1, False), (1, True)):
        foot, head = -tread * 11.5, 3.2
        rail = [(foot, -4.0), (head, -4.0), (head, top + 0.95), (0.0, top + 0.95)]
        steps = 6
        for k in range(1, steps + 1):
            y = -tread * 11.0 * k / steps
            z = top + 0.95 - rise * 11.0 * k / steps
            if broken and k > 2:
                z -= 0.35 + rng.uniform(0.0, 0.5) * (k % 2)
            rail.append((y, z))
        rail.append((foot, -4.0))
        wall = cw.prism([(y, z) for y, z in rail[:-1]], 0.55, "alabaster", name="cheek")
        cw.place(wall, rot=(0, 0, 90))
        parts.append(cw.place(wall, at=(side * (width / 2 + 0.27), 0, 0)))
    newel = cw.box((0.75, 0.75, 1.3), "alabaster", at=(-(width / 2 + 0.27), 0.1, top + 1.55), bevel_width=0.06, segments=1)
    cap = cw.lathe([(0, 0), (0.3, 0), (0.34, 0.1), (0.25, 0.2), (0.12, 0.42), (0, 0.5)], "bronze", 10, name="finial")
    parts += [newel, cw.place(cap, at=(-(width / 2 + 0.27), 0.1, top + 2.2))]
    stub = cw.fluted_column(0.55, 1.7, "alabaster", flutes=10, depth=0.1, entasis=0.0, rows=1, per_flute=3, name="stub")
    parts.append(cw.place(stub, at=(1.1, 2.0, top - 0.05), rot=(0, 4, 0)))
    drum = cw.fluted_column(0.52, 1.1, "alabaster", flutes=10, depth=0.1, entasis=0.0, rows=1, per_flute=3, name="drum")
    cw.place(drum, at=(0, 0, -0.55))
    parts.append(cw.place(drum, at=(-0.8, 1.9, top + 0.5), rot=(90, 0, 64)))
    for p in parts:
        cw.place(p, rot=(2.5, -2.0, 0))
    return parts


def kerb():
    """Three blocks of a quay edge, slipped and tilted, barely clear of the water, with a bronze bollard."""
    parts = []
    for i, (x, top, tilt, yaw) in enumerate(((-4.6, 0.72, (1.5, -2.0), 0.0), (0.2, 0.55, (-2.5, 3.0), 2.5), (4.9, 0.28, (4.0, 5.0), 7.0))):
        block = cw.box((4.5, 1.9, top + 2.6), "alabaster", at=(0, 0, (top - 2.6) / 2), bevel_width=0.1, segments=1)
        lip = cw.box((4.5, 0.4, 0.3), "alabaster", at=(0, 0.98, top - 0.22), bevel_width=0.05, segments=1)
        group = [block, lip]
        if i == 0:
            post = cw.lathe([(0, 0), (0.3, 0), (0.24, 0.2), (0.2, 0.55), (0.34, 0.72), (0.34, 0.84), (0, 0.9)], "verdigris", 12, name="bollard")
            group.append(cw.place(post, at=(-1.1, 0.1, top)))
        if i == 1:
            loop = cw.ring(0.32, cw.circle(0.05, 6), "bronze", 16)
            group.append(cw.place(loop, at=(0.9, 0.2, top + 0.05), rot=(6, 0, 0)))
            stub = cw.fluted_column(0.36, 0.9, "alabaster", flutes=10, depth=0.1, entasis=0.0, rows=1, per_flute=3, name="stub")
            group.append(cw.place(stub, at=(-0.9, -0.2, top - 0.05)))
        for p in group:
            cw.place(p, rot=(tilt[0], tilt[1], yaw))
            cw.place(p, at=(x, 0, 0))
        parts += group
    return parts


def face_offset(u, v):
    """Relief of a serene, smoothed face. `u` is the angle from the front, `v` the height in -1..1."""
    g = lambda x, s: math.exp(-(x / s) ** 2)  # noqa: E731
    ramp = min(max((0.14 - v) / 0.34, 0.0), 1.0)
    window = min(max((v + 0.27) / 0.07, 0.0), 1.0) * min(max((0.22 - v) / 0.08, 0.0), 1.0)
    nose = (0.1 + 0.36 * ramp) * window * g(u, 0.07 + 0.05 * ramp)
    eyes = lambda w: g(u - 0.34, w) + g(u + 0.34, w)  # noqa: E731
    brow = 0.1 * eyes(0.2) * g(v - 0.24, 0.05)
    valley = -0.13 * eyes(0.15) * g(v - 0.15, 0.045)
    lids = 0.08 * eyes(0.13) * g(v - 0.08, 0.04)
    cheeks = 0.07 * (g(u - 0.6, 0.25) + g(u + 0.6, 0.25)) * g(v + 0.08, 0.18)
    lips = 0.1 * g(u, 0.13) * g(v + 0.37, 0.05) - 0.025 * g(u, 0.15) * g(v + 0.37, 0.02)
    chin = 0.12 * g(u, 0.2) * g(v + 0.55, 0.07)
    return nose + brow + valley + lids + cheeks + lips + chin


def head():
    """A colossal sleeping head toppled onto its cheek, face to the passer-by, the brow ringed with a bronze diadem."""
    cols, rows, rx, ry, rz = 40, 26, 1.75, 2.05, 2.55
    verts = [(0, 0, -rz * 0.94)]
    for j in range(1, rows):
        t = j / rows
        phi = math.pi * (t - 0.6 * math.sin(TAU * (t - 0.5)) / TAU)
        v = -math.cos(phi)
        for i in range(cols):
            s = 2 * i / cols - 1
            u = math.pi * s * (0.45 + 0.55 * s * s)
            dx, dy = math.sin(u), math.cos(u)
            chin = 1 - 0.28 * max(0.0, -v) ** 1.6
            back = 1 - 0.1 * max(0.0, -dy)
            offset = face_offset(u, v) if dy > 0 else 0.0
            r = math.sin(phi)
            x = dx * r * rx * chin + dx * offset * 0.4
            y = dy * r * ry * chin * back + offset
            verts.append((x, y, v * rz * (0.94 if v < 0 else 1.0)))
    verts.append((0, 0, rz))
    faces = [(0, 1 + (i + 1) % cols, 1 + i) for i in range(cols)]
    for j in range(rows - 2):
        a, b = 1 + j * cols, 1 + (j + 1) * cols
        faces += [(a + i, a + (i + 1) % cols, b + (i + 1) % cols, b + i) for i in range(cols)]
    top, last = len(verts) - 1, 1 + (rows - 2) * cols
    faces += [(last + i, last + (i + 1) % cols, top) for i in range(cols)]
    skull = cw.mesh(verts, faces, "alabaster", "skull")
    cw.weld(skull)
    band = []
    for k in range(25):
        a = math.radians(-150 + 300 * k / 24)
        band.append((math.sin(a) * rx * 0.85, math.cos(a) * ry * 0.83, 1.4 + 0.12 * math.cos(a)))
    diadem = cw.sweep([(-0.02, -0.16), (0.07, -0.12), (0.09, 0.0), (0.07, 0.12), (-0.02, 0.16)], band, "bronze", up=(0, 0, 1), name="diadem")
    jewel = cw.crystal(0.15, 0.5, mat="crystal", sides=5, name="jewel")
    cw.place(jewel, at=(0, 0, -0.25))
    parts = [skull, diadem, cw.place(jewel, at=(0, ry * 0.86, 1.55), rot=(-70, 0, 0))]
    for p in parts:
        cw.place(p, scale=1.9)
        cw.place(p, rot=(14, 80, 0))
        cw.place(p, at=(0, 0, 0.7))
    return parts


# ---------------------------------------------------------------- assemble

BUILDERS = [("lantern_heron", heron), ("lantern_lotus", lotus), ("mooring_post", mooring),
            ("drowned_stair", stair), ("drowned_kerb", kerb), ("drowned_head", head)]

nodes = []
for name, build in BUILDERS:
    before = {o.name for o in cw.bpy.data.objects}
    node = cw.join([p for p in build()], name)
    for obj in cw.bpy.data.objects:
        if obj.name not in before and obj.type == "EMPTY":
            obj.parent = node
    nodes.append(node)

for i, node in enumerate(nodes):
    node.location = (i * 40.0, 0, 0)
cw.bpy.context.view_layer.update()
cw.finish(nodes[:3], smooth_angle=50, ao_distance=1.5, ao_samples=40)
cw.finish(nodes[3:4], smooth_angle=40, ao_distance=3.0, ao_samples=40, floor=-0.6)
cw.finish(nodes[4:], max_edge=1.6, smooth_angle=40, ao_distance=3.0, ao_samples=40, floor=-0.6)
layout = os.environ.get("CW_LAYOUT")
for i, node in enumerate(nodes):
    node.location = ((i % 3) * 16.0 - 16.0, (i // 3) * 18.0 - 9.0, 0) if layout else (0, 0, 0)
for node in nodes:
    tris = sum(len(p.vertices) - 2 for p in node.data.polygons)
    print(f"NODE {node.name} tris={tris}")
cw.export("r1-waymarks-layout" if layout else "r1-waymarks")
