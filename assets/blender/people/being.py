"""The descendants of World I: the body, built from numbers, in three trial designs and one finished one.

    blender --background --factory-startup --python-exit-code 1 --python assets/blender/people/being.py -- trials
    blender --background --factory-startup --python-exit-code 1 --python assets/blender/people/being.py -- seed

Fixed by the world: 4 m long, 1.5 m high, a long low body on six stiff legs with no knees. They lie in slanted bowls
6.0 x 2.6 and open doors 3.6 wide and 2.0 high by setting something into three round holes and turning it.
So: a stance of splayed stilts 2.8 m wide (the door is wider than it is tall), a grip of three blunt round pegs at the
tip of the head (the holes, the trefoil fixings, the round lamps they screwed into the wall), and a belly that rests.

Blender axes: x forward along the body, y left, z up, the ground at z = 0 under the middle of the body.
trials: three designs, each in its seat, at its door, and black against a lamp 60 m away -> tmp/people/trials
seed:   the chosen body (D) in parts and three levels of detail -> public/people/being.glb, the seat and door
        -> public/people/props.glb, and its sheet and silhouette -> tmp/people/seed
"""

import math
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector

MODE = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else 'trials'
ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / 'tmp' / 'people' / MODE
OUT.mkdir(parents=True, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


# ---------------------------------------------------------------- shapes

def curve(keys, n):
    """A smooth profile through (t, value) keys, sampled at n points from t = 0 to 1."""
    t = np.linspace(0, 1, n)
    kt, kv = zip(*keys)
    v = np.interp(t, kt, kv)
    for _ in range(6):  # a few passes of averaging turn the broken line into a curve, ends held
        v[1:-1] = (v[:-2] + 2 * v[1:-1] + v[2:]) / 4
    return v


def ring(w, h, e, n, a0=0.0, a1=2 * math.pi, closed=True):
    """A superellipse w wide and h high, exponent e: 2 is an ellipse, 4 a rounded box."""
    pts = []
    count = n if closed else n + 1
    for j in range(count):
        a = a0 + (a1 - a0) * j / n
        c, s = math.cos(a), math.sin(a)
        y = w / 2 * math.copysign(abs(c) ** (2 / e), c)
        z = h / 2 * math.copysign(abs(s) ** (2 / e), s)
        pts.append((y, z))
    return pts


def mesh_from(name, verts, faces):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.validate()
    ob = bpy.data.objects.new(name, me)
    scene.collection.objects.link(ob)
    for p in me.polygons:
        p.use_smooth = True
    return ob


def loft(name, spine, n, e=2.0, caps=True, open_arc=None):
    """Rings along a spine. spine: list of (x, z, w, h, droop) where droop sinks the underside only."""
    verts, faces = [], []
    closed = open_arc is None
    a0, a1 = open_arc if open_arc else (0.0, 2 * math.pi)
    per = n if closed else n + 1
    for i, (x, zc, w, h, droop) in enumerate(spine):
        for y, z in ring(w, h, e, n, a0, a1, closed):
            dz = droop * min(0.0, z / (h / 2)) if h > 0 else 0
            verts.append((x, y, zc + z + dz * h / 2))
    rows = len(spine)
    for i in range(rows - 1):
        for j in range(n):
            a = i * per + j
            b = i * per + (j + 1) % per if closed else i * per + j + 1
            faces.append((a, b, b + per, a + per))
    if caps and closed:
        for i, flip in ((0, True), (rows - 1, False)):
            x, zc = spine[i][0], spine[i][1]
            c = len(verts)
            verts.append((x + (-0.02 if flip else 0.02), 0, zc))
            for j in range(n):
                a, b = i * per + j, i * per + (j + 1) % per
                faces.append((b, a, c) if flip else (a, b, c))
    return mesh_from(name, verts, faces)


def sphere(name, r, at, scale=(1, 1, 1), seg=12):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, radius=r, location=at)
    ob = bpy.context.active_object
    ob.name = name
    ob.scale = scale
    bpy.ops.object.shade_smooth()
    return ob


def tube(name, a, b, r0, r1, seg=10, rows=6):
    """A tapered tube from point a (radius r0) to b (radius r1), capped round at both ends."""
    a, b = Vector(a), Vector(b)
    d = b - a
    verts, faces = [], []
    for i in range(rows + 1):
        t = i / rows
        r = r0 + (r1 - r0) * t ** 0.8
        for j in range(seg):
            ang = 2 * math.pi * j / seg
            verts.append((r * math.cos(ang), r * math.sin(ang), -t))
    for i in range(rows):
        for j in range(seg):
            p, q = i * seg + j, i * seg + (j + 1) % seg
            faces.append((p, q, q + seg, p + seg))
    top, bot = len(verts), len(verts) + 1
    verts += [(0, 0, 0.0), (0, 0, -1.0 - r1 * 0.6)]
    for j in range(seg):
        faces.append(((j + 1) % seg, j, top))
        p, q = rows * seg + j, rows * seg + (j + 1) % seg
        faces.append((p, q, bot))
    ob = mesh_from(name, verts, faces)
    ob.scale = (1, 1, d.length)
    ob.rotation_mode = 'QUATERNION'
    ob.rotation_quaternion = Vector((0, 0, -1)).rotation_difference(d.normalized())
    ob.location = a
    return ob


def join(name, obs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    bpy.ops.object.join()
    ob = bpy.context.active_object
    ob.name = name
    return ob


def apply(ob):
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    for m in list(ob.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)


# ---------------------------------------------------------------- the three trial designs
#
# A, the bier: a flat slab of a back, carried level, head a low wedge. It reads as a table walking.
# B, the shroud: a hunch at the shoulders, falling away to a low tail, under a woven mantle that hangs from the
#    hunch like a hood over the hanging head. Six stilts out from under the hem.
# C, the keel: a deep narrow body with a ridge of plates, a long tail, the head carried high on a short neck.

DESIGNS = {
    # Round 1 (A, B, C above) all read as insects from 60 m: short splayed legs under a carapace. Round 2 hangs the
    # body from hips set high on the back, so the legs are long straight poles and the body sags between them.
    'A': dict(  # the sling, bare: the body slung between three pairs of high hips, hide only
        x=[(0, -2.0), (1, 1.25)],
        top=[(0, 1.0), (0.2, 1.18), (0.323, 1.3), (0.47, 1.2), (0.615, 1.31), (0.76, 1.23), (0.908, 1.36), (1, 1.25)],
        bot=[(0, 0.9), (0.2, 0.72), (0.47, 0.6), (0.76, 0.62), (0.95, 0.8), (1, 0.95)],
        wid=[(0, 0.25), (0.2, 0.8), (0.5, 1.0), (0.9, 0.95), (1, 0.6)],
        e=2.3, head=((1.1, 1.08), (2.0, 0.55), 0.46, 0.44, 0.26, 0.24),
        hips=[(0.95, 0.5, 1.36), (0.0, 0.52, 1.3), (-0.95, 0.46, 1.28)], splay=1.4, mantle=False, plates=False,
        knobs=True, over=0.0, leg=(0.075, 0.05),
    ),
    'B': dict(  # the sling, shrouded: the same body under a woven mantle, hip knobs through it, a hood over the head
        x=[(0, -2.0), (1, 1.25)],
        top=[(0, 1.0), (0.2, 1.18), (0.323, 1.3), (0.47, 1.2), (0.615, 1.31), (0.76, 1.23), (0.908, 1.36), (1, 1.25)],
        bot=[(0, 0.9), (0.2, 0.72), (0.47, 0.6), (0.76, 0.62), (0.95, 0.8), (1, 0.95)],
        wid=[(0, 0.25), (0.2, 0.8), (0.5, 1.0), (0.9, 0.95), (1, 0.6)],
        e=2.3, head=((1.1, 1.06), (2.0, 0.56), 0.46, 0.44, 0.26, 0.24),
        hips=[(0.95, 0.5, 1.36), (0.0, 0.52, 1.3), (-0.95, 0.46, 1.28)], splay=1.4, mantle=True, plates=False,
        knobs=True, over=0.0, leg=(0.075, 0.05),
    ),
    'C': dict(  # the oars: a low body, each leg a straight pole through a socket on the flank, its top end over the back
        x=[(0, -2.0), (1, 1.2)],
        top=[(0, 0.8), (0.25, 1.05), (0.6, 1.12), (0.9, 1.1), (1, 1.0)],
        bot=[(0, 0.74), (0.3, 0.55), (0.6, 0.52), (0.9, 0.6), (1, 0.75)],
        wid=[(0, 0.2), (0.25, 0.85), (0.6, 1.05), (0.9, 0.9), (1, 0.55)],
        e=2.6, head=((1.05, 0.88), (2.0, 0.62), 0.44, 0.4, 0.26, 0.22),
        hips=[(0.85, 0.56, 0.95), (0.0, 0.58, 0.92), (-0.85, 0.54, 0.92)], splay=1.35, mantle=False, plates=False,
        knobs=False, over=0.55, leg=(0.07, 0.045),
    ),
}

LEG_TOP, LEG_TIP = 0.085, 0.035


def body(d, n_len=40, n_ring=28, tag=''):
    """The torso, with mantle or plates as the design has them. Returns the objects, still separate."""
    x = curve(d['x'], n_len) if False else np.linspace(d['x'][0][1], d['x'][1][1], n_len)
    top, bot, wid = curve(d['top'], n_len), curve(d['bot'], n_len), curve(d['wid'], n_len)
    spine = [(x[i], (top[i] + bot[i]) / 2, wid[i], top[i] - bot[i], 0.15) for i in range(n_len)]
    parts = [loft('torso' + tag, spine, n_ring, d['e'])]
    if d['mantle']:
        # The mantle: a shell over the upper body from the hunch back, open beneath, its hem hanging to the hips,
        # and drawn forward over the root of the head like a hood.
        m = []
        keep = [i for i in range(n_len) if x[i] > -1.75]
        for k, i in enumerate(keep):
            f = (x[i] + 1.75) / 3.0
            grow = 1.1 + 0.06 * f
            h = (top[i] - bot[i]) * grow
            m.append((x[i], (top[i] + bot[i]) / 2 + 0.03, wid[i] * grow + 0.06, h, 0.0))
        # hood: carry the front on past the torso, lower and narrower
        x0, z0, w0, h0, _ = m[-1]
        for k in range(1, 6):
            t = k / 5
            m.append((x0 + 0.42 * t, z0 - 0.12 * t, w0 * (1 - 0.25 * t), h0 * (1 - 0.2 * t), 0.0))
        hood = loft('mantle' + tag, m, n_ring, 2.2, caps=False, open_arc=(-0.32 * math.pi, 1.32 * math.pi))
        # The hem: the open edges of the arc hang down and fall in shallow folds.
        me = hood.data
        per = n_ring + 1
        rows = len(m)
        for i in range(rows):
            for j in (0, 1, n_ring - 1, n_ring):
                v = me.vertices[i * per + j]
                depth = 0.14 if j in (0, n_ring) else 0.05
                v.co.z -= depth * (0.6 + 0.4 * math.sin(i * 1.7) ** 2)
                v.co.y *= 1.04
        # The front edge of the hood droops in the middle, over the face.
        for j in range(per):
            v = me.vertices[(rows - 1) * per + j]
            s = math.sin(math.pi * j / n_ring)
            v.co.z -= 0.1 * s
            v.co.x -= 0.06 * s
        sol = hood.modifiers.new('thick', 'SOLIDIFY')
        sol.thickness = 0.035
        sol.offset = 1
        parts.append(hood)
    if d['plates']:
        for k in range(11):
            t = 0.25 + 0.62 * k / 10
            i = int(t * (n_len - 1))
            p = sphere('plate', 0.22, (x[i], 0, top[i] + 0.01), (1.25, 1.0 - 0.3 * abs(t - 0.6), 0.22), 10)
            p.rotation_euler = (0, -0.25, 0)
            parts.append(p)
    return parts


def head(d, tag='', seg=20):
    """The head, its root at the origin, pointing along +x, with the three-pegged grip at its tip and a row of
    small sense pits under the brow. Built here at its resting pitch: hanging, for B."""
    (rx, rz), (tx, tz), w0, h0, w1, h1 = d['head']
    L = math.hypot(tx - rx, tz - rz)
    pitch = math.atan2(tz - rz, tx - rx)
    n = 14
    sp = []
    for i in range(n):
        t = i / (n - 1)
        bulge = math.sin(math.pi * min(1, t * 1.4)) * 0.08
        sp.append((L * t, 0.02 * math.sin(math.pi * t), (w0 + (w1 - w0) * t) * (1 + bulge), (h0 + (h1 - h0) * t ** 0.7) * (1 + bulge), 0.1))
    parts = [loft('head' + tag, sp, seg, 2.3)]
    # Three blunt pegs at the tip, in a triangle, each a stub that fits a round hole.
    pr = 0.045
    for k in range(3):
        a = math.pi / 2 + k * 2 * math.pi / 3
        y, z = 0.075 * math.cos(a), 0.075 * math.sin(a) - 0.01
        parts.append(tube('peg', (L - 0.04, y, z), (L + 0.09, y * 1.15, z * 1.15), pr, pr * 0.85, 10))
    # Sense pits: four small dark hollows along each side of the brow.
    pits = []
    for side in (-1, 1):
        for k in range(4):
            t = 0.45 + 0.1 * k
            w = (w0 + (w1 - w0) * t) / 2
            pits.append(sphere('pit', 0.022 - 0.003 * k, (L * t, side * w * 0.9, (h0 + (h1 - h0) * t) * 0.22), (1, 1, 1), 8))
    h = join('head' + tag, parts)
    pit = join('pits' + tag, pits)
    for ob in (h, pit):
        ob.rotation_euler = (0, -pitch, 0)
        apply(ob)
    return h, pit, (rx, rz), pitch


def leg(name, hip, foot, d, seg=10):
    """A straight pole: from `over` metres beyond the hip, down through the hip to a round foot pad on the ground."""
    hip, foot = Vector(hip), Vector(foot)
    u = (foot - hip).normalized()
    r0, r1 = d['leg']
    top = hip - u * d['over']
    parts = [tube(name, top, foot, r0, r1, seg)]
    pad = sphere('pad', r1 * 2.4, foot + Vector((0, 0, 0.02)), (1, 1, 0.35), 12)
    parts.append(pad)
    if d['over'] > 0:
        parts.append(sphere('socket', r0 * 2.0, hip, (1, 1, 1), 12))
    for p in parts:
        apply(p)
    return join(name, parts)


def hips_of(d):
    out = []
    for (hx, hy, hz) in d['hips']:
        for side in (1, -1):
            out.append(Vector((hx, side * hy, hz)))
    return out


# ---------------------------------------------------------------- a being, posed

def being(key, at=(0, 0, 0), yaw=0.0, pose='stand', head_lift=0.0, tag=''):
    """A being of design `key` in a pose. stand: feet splayed on the ground. lie: body pitched into a seat, legs laid
    back along its flanks. Returns the list of objects (already placed)."""
    d = DESIGNS[key]
    obs = body(d, tag=tag)
    h, pit, (rx, rz), pitch = head(d, tag)
    for ob in (h, pit):
        ob.location = (rx, 0, rz)
        ob.rotation_euler = (0, -head_lift, 0)
        apply(ob)
    obs += [h, pit]
    feet = []
    for k, hp in enumerate(hips_of(d)):
        side = 1 if hp.y > 0 else -1
        if pose == 'stand':
            f = Vector((hp.x + 0.12 * (1 if hp.x > 0.3 else -1 if hp.x < -0.3 else 0), side * d['splay'], 0))
        else:  # laid back along the flank, resting on the rim of the bowl
            f = hp + Vector((-1.45, side * 0.25, -0.62))
        obs.append(leg('leg', hp, f, d))
        if pose == 'stand':
            feet.append(f)
    if d.get('knobs'):
        for hp in hips_of(d):
            obs.append(sphere('knob', 0.13, hp + Vector((0, 0, 0.04)), (1.15, 1, 0.9), 14))
    for o in obs:
        apply(o)
    g = join('being' + tag, obs)
    if pose == 'lie':
        # Sink until the belly meets the trough, front raised to the seat's slant.
        g.rotation_euler = (0, -math.radians(13), 0)
        g.location = (0, 0, -0.42)
        apply(g)
    g.rotation_euler = (0, 0, yaw)
    g.location = at
    apply(g)
    return g


# ---------------------------------------------------------------- the things they made

def seat(at=(0, 0, 0), yaw=0.0):
    """A slanted bowl, 6.0 x 2.6: a rounded block with an ellipsoid trough tipped up at the front."""
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0.45))
    blk = bpy.context.active_object
    blk.scale = (6.0, 2.6, 0.9)
    apply(blk)
    bev = blk.modifiers.new('round', 'BEVEL')
    bev.width, bev.segments = 0.35, 4
    apply(blk)
    # The back rises: lift the front-top vertices.
    for v in blk.data.vertices:
        if v.co.z > 0.5:
            v.co.z += max(0, v.co.x) * 0.22
    cut = sphere('trough', 1, (0.2, 0, 1.15), (2.75, 1.0, 0.85), 32)
    cut.rotation_euler = (0, -math.radians(13), 0)
    b = blk.modifiers.new('cut', 'BOOLEAN')
    b.object, b.operation = cut, 'DIFFERENCE'
    apply(blk)
    bpy.data.objects.remove(cut)
    blk.rotation_euler = (0, 0, yaw)
    blk.location = at
    apply(blk)
    blk.name = 'seat'
    return blk


def door_wall(at=(0, 0, 0)):
    """A wall with one oval door 3.6 x 2.0, three round grip holes in a triangle, and a small round lamp."""
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0.25, 2.5))
    wall = bpy.context.active_object
    wall.scale = (14, 0.5, 5)
    apply(wall)
    bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=1, depth=1, location=(0, 0, 1.0), rotation=(math.pi / 2, 0, 0))
    hole = bpy.context.active_object
    hole.scale = (1.8, 1.0, 0.3)
    hole.location.y = 0.0
    b = wall.modifiers.new('cut', 'BOOLEAN')
    b.object, b.operation = hole, 'DIFFERENCE'
    apply(wall)
    bpy.data.objects.remove(hole)
    bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=1, depth=0.12, location=(0, 0.12, 1.0), rotation=(math.pi / 2, 0, 0))
    leaf = bpy.context.active_object
    leaf.scale = (1.72, 0.94, 1)
    apply(leaf)
    bpy.ops.mesh.primitive_torus_add(major_radius=1, minor_radius=0.05, location=(0, 0.0, 1.0), rotation=(math.pi / 2, 0, 0))
    rim = bpy.context.active_object
    rim.scale = (1.86, 1.04, 1)
    apply(rim)
    for k in range(3):
        a = math.pi / 2 + k * 2 * math.pi / 3
        bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.06, depth=0.4, location=(0.09 * math.cos(a), 0.12, 1.05 + 0.09 * math.sin(a)), rotation=(math.pi / 2, 0, 0))
        c = bpy.context.active_object
        b = leaf.modifiers.new('g', 'BOOLEAN')
        b.object, b.operation = c, 'DIFFERENCE'
        apply(leaf)
        bpy.data.objects.remove(c)
    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=0.45, depth=0.1, location=(2.8, -0.02, 1.9), rotation=(math.pi / 2, 0, 0))
    lamp = bpy.context.active_object
    lamp.name = 'lamp'
    g = join('wall', [wall, leaf, rim])
    for o in (g, lamp):
        o.location = Vector(at) + o.location
        apply(o)
    return g, lamp


# ---------------------------------------------------------------- rendering

def camera(loc, look, lens=50):
    cam = bpy.data.objects.get('cam')
    if not cam:
        cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
        scene.collection.objects.link(cam)
        scene.camera = cam
    cam.location = loc
    cam.rotation_euler = (Vector(look) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    cam.data.lens = lens
    cam.data.clip_end = 500
    return cam


def setup(flat=False, w=960, h=600):
    scene.render.engine = 'BLENDER_WORKBENCH'
    scene.render.resolution_x, scene.render.resolution_y = w, h
    scene.render.resolution_percentage = 100
    sh = scene.display.shading
    if flat:
        sh.light, sh.color_type = 'FLAT', 'OBJECT'
        sh.show_shadows = sh.show_cavity = False
        sh.show_object_outline = False
    else:
        sh.light, sh.color_type = 'STUDIO', 'SINGLE'
        sh.single_color = (0.55, 0.55, 0.55)
        sh.show_shadows, sh.shadow_intensity = True, 0.55
        sh.show_cavity, sh.cavity_type = True, 'BOTH'
        sh.show_object_outline = False
        scene.display.light_direction = (0.45, -0.35, 0.8)
    world = scene.world or bpy.data.worlds.new('w')
    scene.world = world
    world.color = (0.12, 0.12, 0.13)
    sh.background_type = 'WORLD'


def render(path):
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


def clear():
    for o in list(scene.objects):
        if o.type != 'CAMERA':
            bpy.data.objects.remove(o)
    for m in list(bpy.data.meshes):
        if m.users == 0:
            bpy.data.meshes.remove(m)


def ground(size=60, color=(0.4, 0.4, 0.4, 1)):
    bpy.ops.mesh.primitive_plane_add(size=size, location=(0, 0, 0))
    g = bpy.context.active_object
    g.color = color
    return g


def trials():
    for key in 'ABC':
        # In its seat
        clear()
        setup()
        ground()
        seat()
        being(key, at=(0.25, 0, 0.12), pose='lie', head_lift=math.radians(30))
        camera((7.5, -6.5, 4.2), (0.3, 0, 1.0), 40)
        render(OUT / f'{key}-seat.png')
        # At its door
        clear()
        setup()
        ground()
        door_wall()
        being(key, at=(0, -2.25, 0), yaw=math.pi / 2, head_lift=math.radians(28 if key != 'C' else -6))
        being(key, at=(-6.0, -4.0, 0), yaw=math.radians(160), tag='b')
        camera((7.5, -10.5, 3.0), (-1.5, -1.5, 1.0), 35)
        render(OUT / f'{key}-door.png')
        # Black, 60 m off, against a round lamp
        clear()
        setup(flat=True, w=1440, h=900)
        world = scene.world
        world.color = (0.30, 0.31, 0.33)
        wall = ground(80, (0.16, 0.16, 0.17, 1))
        wall.rotation_euler = (math.pi / 2, 0, 0)
        wall.location = (0, 6, 0)
        bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=2.0, depth=0.1, location=(0.2, 5.9, 1.7), rotation=(math.pi / 2, 0, 0))
        bpy.context.active_object.color = (1.0, 0.72, 0.35, 1)
        floor = ground(80, (0.08, 0.08, 0.085, 1))
        floor.location.z = -0.01
        b = being(key, at=(0, 0, 0), yaw=math.radians(12))
        b.color = (0.0, 0.0, 0.0, 1)
        camera((8, -59.5, 3.5), (0, 0, 1.2), 50)
        render(OUT / f'{key}-sil.png')
        print('design', key, 'done')


if MODE == 'trials':
    trials()




# ---------------------------------------------------------------- D, the seed: the winner
#
# Round 2 still failed one test: a stranger could name an animal in each (grub, tapir, beetle). The owner's two
# pictures (target 1-people and 1-harbour) settle it: a long smooth body like a grained seed or a hull, the same at
# both ends, no head and no tail, on six straight thin stilts; lying in its bowl it is a smooth stone set down with
# care. Nothing in the shape says which end is the front. Whatever life it has comes from how it moves.
# The grip: three round pores under each end, which close on whatever is set into them, so either end can open a door.

def paint(ob, shade=1.0, grain=0.5, wear=0.0):
    """COLOR_0 carries no colour: r = shade, g = grain, b = wear (paler, rubbed)."""
    me = ob.data
    if 'age' not in me.color_attributes:
        me.color_attributes.new('age', 'FLOAT_COLOR', 'POINT')
    att = me.color_attributes['age']
    for i in range(len(me.vertices)):
        att.data[i].color = (shade, grain, wear, 1.0)
    me.color_attributes.active_color = att


def tris(ob):
    return sum(len(p.vertices) - 2 for p in ob.data.polygons)


SEED_LEG = 0.9
SEED_HIPS = [(1.15, 0.36, 0.9), (0.0, 0.38, 0.84), (-1.15, 0.36, 0.9)]
SEED_LODS = [dict(n_len=72, n_ring=56, leg=12, rows=8, pores=True),
             dict(n_len=20, n_ring=14, leg=6, rows=2, pores=False),
             dict(n_len=8, n_ring=6, leg=3, rows=1, pores=False)]


def seed_profile(x):
    t = (x + 2.0) / 4.0
    s = max(0.0, math.sin(math.pi * t))
    return 1.25 * s ** 0.5, 0.96 + 0.54 * s ** 0.5, 0.96 - 0.17 * s ** 0.6  # width, top, bottom


def seed_body(lod, name='seed'):
    q = SEED_LODS[lod]
    n_len, n = q['n_len'], q['n_ring']
    verts, faces, cols = [], [], []
    xs = [-2.0 + 4.0 * (0.5 - 0.5 * math.cos(math.pi * i / (n_len - 1))) for i in range(n_len)]  # denser at the ends
    for i, x in enumerate(xs):
        w, top, bot = seed_profile(x)
        h, zc = top - bot, (top + bot) / 2
        for j in range(n):
            a = 2 * math.pi * j / n
            c, s = math.cos(a), math.sin(a)
            r = 1.0
            if lod < 2:
                r += 0.006 * math.sin(22 * a + 2.5 * math.sin(1.3 * x))        # the grain, in long shallow ridges
                r += 0.014 * math.exp(-(((a - math.pi / 2 + math.pi) % (2 * math.pi) - math.pi) / 0.05) ** 2)  # seam
                for side in (1, -1):                                          # the channels the legs fold into
                    da = ((a - (-math.pi / 2 + side * 0.95) + math.pi) % (2 * math.pi)) - math.pi
                    r -= 0.025 * math.exp(-(da / 0.07) ** 2) * min(1.0, w / 0.6)
            y = w / 2 * math.copysign(abs(c) ** (2 / 2.15), c) * r
            z = h / 2 * math.copysign(abs(s) ** (2 / 2.15), s) * r
            verts.append((x, y, zc + z))
            under = 0.5 + 0.5 * s
            grain = 0.5 + 0.5 * math.sin(9.0 * s + 6.0 * x * 0.35 + 1.7 * math.sin(2.1 * x + 3 * c))
            wear = max(0.0, s) ** 6 * 0.8
            cols.append((0.35 + 0.65 * under, grain, wear))
    for i in range(n_len - 1):
        for j in range(n):
            a, b = i * n + j, i * n + (j + 1) % n
            faces.append((a, b, b + n, a + n))
    for i, flip in ((0, True), (n_len - 1, False)):
        cidx = len(verts)
        verts.append((xs[i] + (-0.004 if flip else 0.004), 0, 0.98))
        cols.append((0.6, 0.5, 0.0))
        for j in range(n):
            a, b = i * n + j, i * n + (j + 1) % n
            faces.append((b, a, cidx) if flip else (a, b, cidx))
    ob = mesh_from(name, verts, faces)
    me = ob.data
    att = me.color_attributes.new('age', 'FLOAT_COLOR', 'POINT')
    for k, (r, g, b) in enumerate(cols):
        att.data[k].color = (r, g, b, 1.0)
    me.color_attributes.active_color = att
    parts = [ob]
    if q['pores']:
        for end in (1, -1):
            for k in range(3):
                a = k * 2 * math.pi / 3
                x = end * (1.72 + 0.07 * math.cos(a))
                pt = sphere('pore', 0.03, (x, 0.07 * math.sin(a), 0.93), (1, 1, 0.6), 8)
                apply(pt)
                paint(pt, 0.05, 0.5, 0.0)
                parts.append(pt)
    if len(parts) == 1:
        ob.name = f'body_{lod}'
        return ob
    return join(f'body_{lod}', parts)


def seed_leg(lod):
    q = SEED_LODS[lod]
    lg = tube('leg', (0, 0, 0), (0, 0, -SEED_LEG), 0.036, 0.026, q['leg'], q['rows'])
    apply(lg)
    paint(lg, 0.8, 0.5, 0.0)
    parts = [lg]
    if lod < 2:
        for pos, r, sc in (((0, 0, -SEED_LEG + 0.012), 0.055, (1, 1, 0.3)), ((0, 0, -0.02), 0.05, (1, 1, 0.8))):
            p = sphere('joint', r, pos, sc, q['leg'])
            apply(p)
            paint(p, 0.55, 0.5, 0.3)
            parts.append(p)
    ob = join(f'leg_{lod}', parts)
    for p in ob.data.polygons:
        p.use_smooth = True
    ob.data.color_attributes.active_color = ob.data.color_attributes['age']
    return ob


def seed_assemble(b, l, at, yaw=0.0, pose='stand', scale=1.0):
    obs = []
    nb = b.copy(); nb.data = b.data.copy(); scene.collection.objects.link(nb); obs.append(nb)
    for (hx, hy, hz) in SEED_HIPS:
        for side in (1, -1):
            hp = Vector((hx, side * hy, hz))
            if pose == 'stand':
                dvec = Vector((0, side * 0.1, -hz))
                length = dvec.length
            else:  # folded up into the channel along the flank, toward the middle
                dirx = -1 if hx > 0.3 else 1 if hx < -0.3 else -1
                dvec = Vector((dirx, side * 0.06, 0.02))
                length = SEED_LEG
            nl = l.copy(); nl.data = l.data.copy(); scene.collection.objects.link(nl)
            nl.rotation_mode = 'QUATERNION'
            nl.rotation_quaternion = Vector((0, 0, -1)).rotation_difference(dvec.normalized())
            nl.scale = (1, 1, length / SEED_LEG)
            nl.location = hp + (Vector((0, side * 0.12, -0.12)) if pose != 'stand' else Vector())
            obs.append(nl)
    for o in obs:
        o.hide_render = False
        apply(o)
    g = join('show', obs)
    if pose == 'lie':
        g.location = (0, 0, -0.72)
        g.rotation_euler = (0, math.radians(-3), 0)
        apply(g)
    g.scale = (scale, scale, scale)
    g.rotation_euler = (0, 0, yaw)
    g.location = at
    apply(g)
    return g


def bowl(at=(0, 0, 0), yaw=0.0):
    """The seat: a long bowl 6.0 x 2.6, its floor slanted so one end lies higher."""
    def stadium(L, W, H, z0, name):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, z0 + H / 2))
        ob = bpy.context.active_object
        ob.name = name
        ob.scale = (L, W, H)
        apply(ob)
        bm = bmesh.new()
        bm.from_mesh(ob.data)
        vert_edges = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) > 1e-4]
        bmesh.ops.bevel(bm, geom=vert_edges, offset=W / 2 - 0.001, segments=12, affect='EDGES', profile=0.5)
        bm.to_mesh(ob.data)
        bm.free()
        return ob
    outer = stadium(6.0, 2.6, 0.72, 0.0, 'seat')
    inner = stadium(5.4, 2.0, 1.0, 0.18, 'cut')
    rb = outer.modifiers.new('cut', 'BOOLEAN')
    rb.object, rb.operation = inner, 'DIFFERENCE'
    apply(outer)
    bpy.data.objects.remove(inner)
    bev = outer.modifiers.new('round', 'BEVEL')
    bev.width, bev.segments = 0.06, 2
    apply(outer)
    for v in outer.data.vertices:  # slant: the far end of the floor and rim higher by 0.3
        v.co.z += (v.co.x + 3.0) / 6.0 * 0.3 * (0.3 + 0.7 * min(1.0, v.co.z / 0.72))
    outer.rotation_euler = (0, 0, yaw)
    outer.location = at
    apply(outer)
    return outer


def door_props():
    """A door 3.6 x 2.0 with rounded ends, three round grip holes in a triangle; and a small round lamp."""
    def stad(L, H, D, y, name):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(0, y, H / 2))
        ob = bpy.context.active_object
        ob.name = name
        ob.scale = (L, D, H)
        apply(ob)
        bm = bmesh.new()
        bm.from_mesh(ob.data)
        ed = [e for e in bm.edges if abs(e.verts[0].co.y - e.verts[1].co.y) > 1e-4]
        bmesh.ops.bevel(bm, geom=ed, offset=H * 0.42, segments=10, affect='EDGES', profile=0.5)
        bm.to_mesh(ob.data)
        bm.free()
        return ob
    frame = stad(4.2, 2.5, 0.25, 0.0, 'door_frame')
    frame.location.z -= 0.25
    apply(frame)
    hole = stad(3.6, 2.0, 1.0, 0.0, 'h')
    m = frame.modifiers.new('c', 'BOOLEAN'); m.object, m.operation = hole, 'DIFFERENCE'
    apply(frame)
    bpy.data.objects.remove(hole)
    leaf = stad(3.56, 1.96, 0.12, 0.08, 'door_leaf')
    for k in range(3):
        a = math.pi / 2 + k * 2 * math.pi / 3
        bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.075, depth=0.5, location=(0.1 * math.cos(a), 0.08, 1.05 + 0.1 * math.sin(a)), rotation=(math.pi / 2, 0, 0))
        c = bpy.context.active_object
        m = leaf.modifiers.new('g', 'BOOLEAN'); m.object, m.operation = c, 'DIFFERENCE'
        apply(leaf)
        bpy.data.objects.remove(c)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.36, minor_radius=0.07, major_segments=32, minor_segments=8, location=(0, 0, 0), rotation=(math.pi / 2, 0, 0))
    lf = bpy.context.active_object; lf.name = 'lamp_frame'
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=0.34, location=(0, 0, 0))
    lg = bpy.context.active_object; lg.name = 'lamp_glass'; lg.scale = (1, 0.35, 1); apply(lg)
    return [frame, leaf, lf, lg]


def seed():
    clear()
    sets = [(seed_body(l), seed_leg(l)) for l in range(3)]
    report = []
    for l, (b, lg) in enumerate(sets):
        report.append(f'lod {l}: body {tris(b)}, leg {tris(lg)} x 6 = {tris(b) + 6 * tris(lg)} triangles')
    print('\n'.join(report))
    (OUT / 'triangles.txt').write_text('\n'.join(report) + '\n')
    props = [bowl()] + door_props()
    bpy.ops.object.select_all(action='DESELECT')
    for b, lg in sets:
        b.select_set(True); lg.select_set(True)
    dst = ROOT / 'public' / 'people'
    dst.mkdir(parents=True, exist_ok=True)
    gl = dict(use_selection=True, export_format='GLB', export_apply=True, export_materials='NONE',
              export_vertex_color='ACTIVE', export_normals=True, export_texcoords=False, export_yup=True)
    bpy.ops.export_scene.gltf(filepath=str(dst / 'being.glb'), **gl)
    bpy.ops.object.select_all(action='DESELECT')
    for p in props:
        p.select_set(True)
    gl['export_vertex_color'] = 'NONE'
    bpy.ops.export_scene.gltf(filepath=str(dst / 'props.glb'), **gl)
    for o in props:
        o.hide_render = True
    for b, lg in sets:
        b.hide_render = lg.hide_render = True

    # Sheet: three views, the three levels, in its bowl, at its door.
    setup(w=1600, h=900)
    ground(80)
    b0, l0 = sets[0]
    seed_assemble(b0, l0, (0, 0, 0), math.radians(-30))
    seed_assemble(b0, l0, (5.5, 0, 0), math.radians(90))
    seed_assemble(b0, l0, (11, 0, 0), 0)
    for k in range(3):
        seed_assemble(sets[k][0], sets[k][1], (k * 5.5, 7, 0), math.radians(-90))
    camera((5.5, -15, 5.5), (5.5, 3, 0.8), 38)
    render(OUT / 'sheet-views.png')
    clear_meshes = [o for o in scene.objects if o.name.startswith('show') or o.name.startswith('Plane')]
    for o in clear_meshes:
        bpy.data.objects.remove(o)
    ground(80)
    bowl((0, 0, 0))
    seed_assemble(b0, l0, (0, 0, 0.18 + 0.05), 0, pose='lie')
    bowl((0, 3.4, 0))

    for o in door_props()[:0]:
        pass
    camera((7, -7, 4.6), (0.3, 1.2, 0.5), 35)
    render(OUT / 'sheet-seat.png')
    for o in [o for o in scene.objects if o.type == 'MESH' and o.name.split('_')[0] not in ('body', 'leg')]:
        bpy.data.objects.remove(o)
    ground(80)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0.4, 2.5))
    wl = bpy.context.active_object; wl.scale = (16, 0.6, 5)
    fr = door_props()
    for o in fr:
        if o.name.startswith('lamp'):
            o.location = (2.7, -0.1, 1.9)
        apply(o)
    seed_assemble(b0, l0, (0, -2.4, 0), math.radians(90))
    seed_assemble(b0, l0, (-5.5, -3.5, 0), math.radians(170))
    camera((7.5, -10.5, 3.0), (-1.5, -1.5, 1.0), 35)
    render(OUT / 'sheet-door.png')
    # Eight individuals
    for o in [o for o in scene.objects if o.type == 'MESH' and o.name.split('_')[0] not in ('body', 'leg')]:
        bpy.data.objects.remove(o)
    ground(80)
    rng = np.random.default_rng(31)
    for k in range(8):
        s = 0.93 + 0.12 * rng.random()
        seed_assemble(b0, l0, ((k % 4) * 5.0, (k // 4) * 5.0, 0), math.radians(-90 + rng.normal(0, 10)), scale=s)
    camera((7.5, -14, 6.5), (7.5, 3, 0.6), 38)
    render(OUT / 'sheet-eight.png')
    # Silhouette, 60 m off, against a round lamp, in profile and three-quarter
    for o in [o for o in scene.objects if o.type == 'MESH' and o.name.split('_')[0] not in ('body', 'leg')]:
        bpy.data.objects.remove(o)
    setup(flat=True, w=1440, h=900)
    scene.world.color = (0.30, 0.31, 0.33)
    wall = ground(80, (0.16, 0.16, 0.17, 1))
    wall.rotation_euler = (math.pi / 2, 0, 0)
    wall.location = (0, 6, 0)
    for lx in (-3.0, 3.6):
        bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=2.0, depth=0.1, location=(lx, 5.9, 1.7), rotation=(math.pi / 2, 0, 0))
        bpy.context.active_object.color = (1.0, 0.72, 0.35, 1)
    floor = ground(80, (0.08, 0.08, 0.085, 1))
    floor.location.z = -0.01
    for at, yaw in (((-3.0, 0, 0), math.radians(12)), ((3.6, 0, 0), math.radians(-120))):
        g = seed_assemble(b0, l0, at, yaw)
        g.color = (0, 0, 0, 1)
    camera((4, -59.5, 3.5), (0.3, 0, 1.2), 50)
    render(OUT / 'D-sil.png')


if MODE == 'seed':
    seed()
