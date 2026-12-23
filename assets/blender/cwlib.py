"""Shared sculpting kit for every Cyberworlds model.

Conventions
  * 1 unit = 1 metre. Blender Z is up, z = 0 is the waterline.
  * Blender (x, y, z) becomes engine (x, z, -y), so a craft's nose points at +Y here and -Z there.
  * Material slots are semantic names from MATERIALS. The engine owns the real shaders.
  * Vertex colour: R = ambient occlusion, G = edge wear (0.5 is flat), B = per-part tone.
  * Nodes named spin_* carry a `spin` extra in rad/s about their local Blender Z axis.
  * Nodes named socket_* are empties the engine attaches effects to.
  * State changes are glTF animation clips, one per name passed to `clip()`.
"""

import json
import math
import random
from pathlib import Path

import bmesh
import bpy
import numpy as np
import tidescript
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parents[2]
MODEL_DIR = ROOT / "public" / "models"
COLLIDER_DIR = ROOT / "src" / "realms" / "colliders"
TAU = math.tau
FPS = 30

# name: (base colour, metallic, roughness, emission strength)
MATERIALS = {
    "alabaster": ((0.86, 0.80, 0.70), 0.0, 0.62, 0),
    "alabaster_dark": ((0.58, 0.52, 0.45), 0.0, 0.75, 0),
    "basalt": ((0.075, 0.082, 0.095), 0.0, 0.55, 0),
    "bronze": ((0.44, 0.27, 0.13), 1.0, 0.42, 0),
    "brass": ((0.86, 0.60, 0.26), 1.0, 0.26, 0),
    "verdigris": ((0.20, 0.42, 0.37), 0.35, 0.72, 0),
    "ceramic": ((0.93, 0.90, 0.84), 0.0, 0.22, 0),
    "lacquer": ((0.05, 0.16, 0.19), 0.0, 0.25, 0),
    "foil": ((0.95, 0.62, 0.30), 0.35, 0.30, 0),
    "cloth": ((0.62, 0.16, 0.09), 0.0, 0.90, 0),
    "crystal": ((0.55, 0.95, 1.0), 0.0, 0.08, 6),
    "crystal_heart": ((0.55, 0.95, 1.0), 0.0, 0.08, 6),  # lit from its node's origin
    "glow": ((1.0, 0.78, 0.42), 0.0, 0.30, 8),
}

_colliders = []
_clips = []
# Frames sampled along a clip for every node that carries solids, evenly from its first frame to its last.
MOVER_FRAMES = 33


# ---------------------------------------------------------------- scene


def reset(seed=7):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    random.seed(seed)
    np.random.seed(seed)
    _colliders.clear()
    _clips.clear()
    bpy.context.scene.render.fps = FPS
    for name, (base, metallic, rough, emit) in MATERIALS.items():
        mat = bpy.data.materials.new(name)
        mat.use_nodes = True
        bsdf = mat.node_tree.nodes["Principled BSDF"]
        bsdf.inputs["Base Color"].default_value = (*base, 1)
        bsdf.inputs["Metallic"].default_value = metallic
        bsdf.inputs["Roughness"].default_value = rough
        if emit:
            bsdf.inputs["Emission Color"].default_value = (*base, 1)
            bsdf.inputs["Emission Strength"].default_value = emit


def mesh(verts, faces, mat, name="part", recalc=True):
    """`recalc` False keeps the given winding, for open shells whose outside cannot be guessed."""
    data = bpy.data.meshes.new(name)
    data.from_pydata([tuple(v) for v in verts], [], faces)
    data.materials.append(bpy.data.materials[mat])
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    if not recalc:
        return obj
    bm = bmesh.new()
    bm.from_mesh(data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(data)
    bm.free()
    return obj


# ---------------------------------------------------------------- builders


def grid_faces(rows, cols, wrap_rows=False, wrap_cols=False):
    faces = []
    for r in range(rows if wrap_rows else rows - 1):
        for c in range(cols if wrap_cols else cols - 1):
            r2, c2 = (r + 1) % rows, (c + 1) % cols
            faces.append((r * cols + c, r * cols + c2, r2 * cols + c2, r2 * cols + c))
    return faces


def lathe(profile, mat, segments=64, arc=(0.0, TAU), closed=False, name="lathe"):
    """Revolve (radius, z) points about Z. `closed` joins the last profile point to the first."""
    full = abs(arc[1] - arc[0] - TAU) < 1e-6
    steps = segments if full else segments + 1
    verts = []
    for s in range(steps):
        a = arc[0] + (arc[1] - arc[0]) * s / segments
        verts += [(r * math.cos(a), r * math.sin(a), z) for r, z in profile]
    n = len(profile)
    faces = grid_faces(steps, n, wrap_rows=full, wrap_cols=closed)
    if closed and not full:
        faces += [tuple(range(n)), tuple((steps - 1) * n + i for i in reversed(range(n)))]
    obj = mesh(verts, faces, mat, name)
    weld(obj)
    return obj


def ring(radius, section, mat, segments=128, arc=(0.0, TAU), name="ring"):
    """Revolve a closed (dr, dz) section at `radius`. Lies flat in XY with its axis on Z."""
    return lathe([(radius + dr, dz) for dr, dz in section], mat, segments, arc, True, name)


def moulding(width, height, steps=2, inset=0.12):
    """A stepped, chamfered closed ring section, `width` radial by `height` axial."""
    w, h, pts = width / 2, height / 2, []
    ins = inset * min(width, height)
    outer = []
    for i in range(steps + 1):
        outer.append((w - ins * i, h - ins * (steps - i) * 1.2 - ins * 0.5))
        outer.append((w - ins * i - ins * 0.5, h - ins * (steps - i) * 1.2))
    pts += [(x, -y) for x, y in outer][::-1]
    pts += outer
    pts += [(-x, y) for x, y in outer][::-1]
    pts += [(-x, -y) for x, y in outer]
    return pts


def sweep(section, path, mat, up=(0, 0, 1), scale=None, closed_path=False, cap=True, name="sweep"):
    """Sweep a closed (side, up) section along a 3D path. `scale(t)` returns a number or (sx, sy)."""
    path = [Vector(p) for p in path]
    count, n = len(path), len(section)
    verts = []
    for i, p in enumerate(path):
        ahead = path[(i + 1) % count] if closed_path else path[min(i + 1, count - 1)]
        behind = path[i - 1] if closed_path or i else path[0]
        tangent = (ahead - behind).normalized()
        side = tangent.cross(Vector(up)).normalized()
        upward = side.cross(tangent).normalized()
        k = scale(i / (count - 1)) if scale else 1
        sx, sy = k if isinstance(k, tuple) else (k, k)
        verts += [p + side * (x * sx) + upward * (y * sy) for x, y in section]
    faces = grid_faces(count, n, wrap_rows=closed_path, wrap_cols=True)
    if cap and not closed_path:
        faces += [tuple(reversed(range(n))), tuple((count - 1) * n + i for i in range(n))]
    obj = mesh(verts, faces, mat, name)
    weld(obj)
    return obj


def circle(radius, n=12, squash=1.0):
    return [(radius * math.cos(TAU * i / n), radius * squash * math.sin(TAU * i / n)) for i in range(n)]


def loft(sections, mat, cap=True, name="loft"):
    """Skin equal-length closed loops of 3D points."""
    n = len(sections[0])
    faces = grid_faces(len(sections), n, wrap_cols=True)
    if cap:
        faces += [tuple(reversed(range(n))), tuple((len(sections) - 1) * n + i for i in range(n))]
    obj = mesh([v for s in sections for v in s], faces, mat, name)
    weld(obj)
    return obj


def box(size, mat, at=(0, 0, 0), bevel_width=0.0, segments=2, taper=1.0, name="box"):
    """Chamfered block centred on `at`. `taper` scales the top face."""
    x, y, z = (s / 2 for s in size)
    t = taper
    verts = [(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z)]
    verts += [(-x * t, -y * t, z), (x * t, -y * t, z), (x * t, y * t, z), (-x * t, y * t, z)]
    faces = [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    obj = mesh(verts, faces, mat, name)
    if bevel_width:
        bevel(obj, bevel_width, segments)
    return place(obj, at)


def prism(points, depth, mat, bevel_width=0.0, name="prism"):
    """Extrude a 2D (x, z) outline along Y, centred on y = 0."""
    n, d = len(points), depth / 2
    verts = [(x, -d, z) for x, z in points] + [(x, d, z) for x, z in points]
    faces = [tuple(range(n)), tuple(reversed(range(n, 2 * n)))]
    faces += [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]
    obj = mesh(verts, faces, mat, name)
    if bevel_width:
        bevel(obj, bevel_width)
    return obj


def fluted_column(radius, height, mat, flutes=20, depth=0.09, entasis=0.12, rows=10, per_flute=6, name="column"):
    """A tapering column with concave flutes that fade out below the capital."""
    cols, verts = flutes * per_flute, []
    for r in range(rows + 1):
        t = r / rows
        rad = radius * (1 - entasis * t**1.6)
        fade = min(1, 6 * t, 6 * (1 - t))
        for c in range(cols):
            a = TAU * c / cols
            cut = depth * fade * abs(math.sin(a * flutes / 2)) ** 0.8
            verts.append((rad * (1 - cut) * math.cos(a), rad * (1 - cut) * math.sin(a), height * t))
    faces = grid_faces(rows + 1, cols, wrap_cols=True)
    faces += [tuple(reversed(range(cols))), tuple(rows * cols + i for i in range(cols))]
    return mesh(verts, faces, mat, name)


def crystal(radius, height, mat="crystal", sides=6, waist=0.35, jitter=0.12, name="crystal"):
    """A faceted double-terminated shard standing on z = 0."""
    verts = [(0, 0, 0)]
    for z, k in ((waist * height, 1.0), (0.72 * height, 0.82)):
        for i in range(sides):
            a, r = TAU * i / sides, radius * k * (1 + random.uniform(-jitter, jitter))
            verts.append((r * math.cos(a), r * math.sin(a), z + random.uniform(-jitter, jitter) * radius))
    verts.append((0, 0, height))
    top, faces = len(verts) - 1, []
    for i in range(sides):
        j = (i + 1) % sides
        faces += [(0, 1 + j, 1 + i), (1 + i, 1 + j, 1 + sides + j, 1 + sides + i), (1 + sides + i, 1 + sides + j, top)]
    return mesh(verts, faces, mat, name)


# ---------------------------------------------------------------- editing


def glyph(sign, origin, right, up, normal, size, proud=0.03, sink=0.1, rng=None, wear=0.0):
    """One sign of the tide-readers' script (see tidescript.py) as inlaid solids, for an accumulator: (verts, faces).
    Its cell's (u, v) lands at origin + right * u * size + up * v * size, standing `proud` out along `normal` and
    reaching `sink` back into the stone. With `rng`, each stroke is worn away with probability `wear`."""
    o, r, u, n = Vector(origin), Vector(right), Vector(up), Vector(normal)
    lines, dots = tidescript.glyph(sign)
    if rng is not None and wear > 0:
        lines, dots = tidescript.worn(rng, lines, dots, wear)
    verts, faces = [], []

    def at(a, b):
        return o + r * (a * size) + u * (b * size)

    def solid(rim):
        """A prism over a loop of points on the face, an outlined stroke or a dot, open at the back where the stone hides it."""
        base, k = len(verts), len(rim)
        verts.extend([p + n * proud for p in rim] + [p - n * sink for p in rim])
        faces.append(tuple(range(base, base + k)))
        faces.extend((base + i, base + k + i, base + k + (i + 1) % k, base + (i + 1) % k) for i in range(k))

    for line in lines:
        left, right_side = [], []
        for i, (a, b, w) in enumerate(line):
            pa, pb = line[max(i - 1, 0)], line[min(i + 1, len(line) - 1)]
            ta, tb = pb[0] - pa[0], pb[1] - pa[1]
            length = math.hypot(ta, tb) or 1.0
            ca, cb = -tb / length * w, ta / length * w
            left.append(at(a + ca, b + cb))
            right_side.append(at(a - ca, b - cb))
        solid(left + right_side[::-1])
    for a, b, radius in dots:
        sides = 8 if radius * size > 0.04 else 6
        solid([at(a + radius * math.cos(TAU * i / sides), b + radius * math.sin(TAU * i / sides)) for i in range(sides)])
    return verts, faces


def place(obj, at=(0, 0, 0), rot=(0, 0, 0), scale=1.0):
    """Move the mesh data itself, leaving the object origin at the world origin. Angles in degrees."""
    k = scale if isinstance(scale, tuple) else (scale,) * 3
    turn = Matrix.Rotation(math.radians(rot[2]), 4, "Z") @ Matrix.Rotation(math.radians(rot[1]), 4, "Y")
    turn = turn @ Matrix.Rotation(math.radians(rot[0]), 4, "X")
    obj.data.transform(Matrix.Translation(at) @ turn @ Matrix.Diagonal((*k, 1)))
    if k[0] * k[1] * k[2] < 0:
        obj.data.flip_normals()
    return obj


def copy(obj, **kw):
    dup = obj.copy()
    dup.data = obj.data.copy()
    bpy.context.scene.collection.objects.link(dup)
    return place(dup, **kw)


def polar(obj, count, start=0.0, arc=360.0):
    """Replace `obj` with `count` copies turned about Z."""
    copies = [copy(obj, rot=(0, 0, start + arc * i / count)) for i in range(count)]
    delete(obj)
    return copies


def mirror_x(obj):
    return copy(obj, scale=(-1, 1, 1))


def delete(*objs):
    meshes = [o.data for o in objs if o.type == "MESH"]
    bpy.data.batch_remove(objs)
    bpy.data.batch_remove([m for m in meshes if m.users == 0])


def weld(obj, distance=1e-4):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=distance)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=distance)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(obj.data)
    bm.free()


def _apply(obj, kind, **settings):
    mod = obj.modifiers.new(kind, kind)
    for key, value in settings.items():
        setattr(mod, key, value)
    with bpy.context.temp_override(object=obj, active_object=obj, selected_objects=[obj]):
        bpy.ops.object.modifier_apply(modifier=mod.name)
    return obj


def bevel(obj, width, segments=2, angle=30):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    edges = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0.0) > math.radians(angle)]
    bmesh.ops.bevel(bm, geom=edges, offset=width, segments=segments, profile=0.5, affect="EDGES", clamp_overlap=True)
    bm.to_mesh(obj.data)
    bm.free()
    return obj


def cut(target, *cutters):
    """Boolean-subtract closed cutters, then delete them."""
    for cutter in cutters:
        _apply(target, "BOOLEAN", operation="DIFFERENCE", solver="EXACT", object=cutter)
        delete(cutter)
    return target


def subdivide_smooth(obj, levels=1):
    return _apply(obj, "SUBSURF", levels=levels, render_levels=levels)


def join(objs, name, origin=(0, 0, 0), parent=None):
    """Merge parts into one node. World-space placement is kept; `origin` becomes the pivot."""
    objs = [o for o in objs if o]
    if any(o.data.color_attributes for o in objs):
        with bpy.context.temp_override(active_object=objs[0], object=objs[0], selected_editable_objects=objs, selected_objects=objs):
            bpy.ops.object.join()
        obj = objs[0]
        obj.name = obj.data.name = name
    else:
        obj = _merge(objs, name)
    obj.data.transform(Matrix.Translation(-Vector(origin)))
    obj.location = Vector(origin) - (Vector(parent.matrix_world.translation) if parent else Vector())
    obj.parent = parent
    bpy.context.view_layer.update()
    return obj


def _merge(objs, name):
    """Join unfinished parts through bmesh: the operator slows down with every object in the scene."""
    mats, bm = [], bmesh.new()
    for o in objs:
        slots = []
        for m in o.data.materials:
            if m not in mats:
                mats.append(m)
            slots.append(mats.index(m))
        nv, nf = len(bm.verts), len(bm.faces)
        bm.from_mesh(o.data)
        bm.verts.ensure_lookup_table()
        bm.faces.ensure_lookup_table()
        if o.matrix_world != Matrix.Identity(4):
            bmesh.ops.transform(bm, matrix=o.matrix_world, verts=bm.verts[nv:])
        for f in bm.faces[nf:]:
            f.material_index = slots[f.material_index]
    # The parts go first: one of them may hold the name the whole is to have.
    delete(*objs)
    data = bpy.data.meshes.new(name)
    bm.to_mesh(data)
    bm.free()
    for m in mats:
        data.materials.append(m)
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def spin(obj, rate):
    """Mark a node for continuous rotation about its local Z axis, in rad/s."""
    obj["spin"] = rate
    return obj


def socket(name, at, parent=None, **extras):
    empty = bpy.data.objects.new(f"socket_{name}", None)
    bpy.context.scene.collection.objects.link(empty)
    empty.location = Vector(at) - (Vector(parent.matrix_world.translation) if parent else Vector())
    empty.parent = parent
    for key, value in extras.items():
        empty[key] = value
    return empty


# ---------------------------------------------------------------- finishing


def finish(objs, max_edge=None, smooth_angle=38, ao_distance=8.0, ao_samples=48, floor=None, unseen=()):
    """Final surface pass: density for vertex shading, hard edges, then baked vertex colour.

    `max_edge` splits edges longer than that many metres so occlusion has vertices to live on.
    `floor` adds a temporary occluding plane at that height. `unseen` objects cast no occlusion here.
    """
    for obj in objs:
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        for _ in range(4 if max_edge else 0):
            long_edges = [e for e in bm.edges if e.calc_length() > max_edge]
            if not long_edges:
                break
            bmesh.ops.subdivide_edges(bm, edges=long_edges, cuts=1, use_grid_fill=True)
            bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
        limit = math.radians(smooth_angle)
        for f in bm.faces:
            f.smooth = True
        for e in bm.edges:
            e.smooth = len(e.link_faces) == 2 and e.calc_face_angle(math.pi) < limit
        bm.to_mesh(obj.data)
        bm.free()
        _apply(obj, "WEIGHTED_NORMAL", keep_sharp=True, weight=60)
    for obj in unseen:
        obj.hide_render = True
    _shade(objs, ao_distance, ao_samples, floor)
    for obj in unseen:
        obj.hide_render = False


def _shade(objs, distance, samples, floor):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.seed = 1
    if not scene.world:
        scene.world = bpy.data.worlds.new("world")
    scene.world.light_settings.distance = distance
    blocker = None
    if floor is not None:
        blocker = box((4000, 4000, 1), "alabaster", at=(0, 0, floor - 0.5))
    for obj in objs:
        attr = obj.data.color_attributes.new("shade", "FLOAT_COLOR", "POINT")
        obj.data.color_attributes.active_color = attr
        obj.data.color_attributes.render_color_index = obj.data.color_attributes.active_color_index
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objs:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.bake(type="AO", target="VERTEX_COLORS")
    if blocker:
        delete(blocker)
    for obj in objs:
        _pack_colour(obj)


def _pack_colour(obj):
    data = obj.data
    count = len(data.vertices)
    colour = np.empty(count * 4, dtype=np.float32)
    attr = data.color_attributes["shade"]
    attr.data.foreach_get("color", colour)
    colour = colour.reshape(-1, 4)
    bm = bmesh.new()
    bm.from_mesh(data)
    bm.verts.ensure_lookup_table()
    wear = np.full(count, 0.5, dtype=np.float32)
    tone = np.zeros(count, dtype=np.float32)
    seen = np.zeros(count, dtype=bool)
    for v in bm.verts:
        angles = [e.calc_face_angle_signed(0.0) for e in v.link_edges if len(e.link_faces) == 2]
        if angles:
            wear[v.index] = 0.5 + max(-0.5, min(0.5, max(angles, key=abs) / 2.0))
        if seen[v.index]:
            continue
        stack, value = [v], random.random()
        seen[v.index] = True
        while stack:
            u = stack.pop()
            tone[u.index] = value
            for e in u.link_edges:
                w = e.other_vert(u)
                if not seen[w.index]:
                    seen[w.index] = True
                    stack.append(w)
    bm.free()
    colour[:, 1], colour[:, 2], colour[:, 3] = wear, tone, 1.0
    attr.data.foreach_set("color", colour.ravel())
    data.update()


# ---------------------------------------------------------------- animation


def clip(name, poses, seconds=1.0):
    """Record a named glTF clip.

    `poses` maps object -> list of (t in 0..1, {"location": .., "rotation_euler": degrees, "scale": ..}).
    The object's transform when `clip` returns is the pose at t = 0.
    """
    _clips.append((name, seconds))
    for obj, keys in poses.items():
        obj.rotation_mode = "XYZ"
        action = bpy.data.actions.new(f"{name}_{obj.name}")
        obj.animation_data_create().action = action
        for t, channels in keys:
            for path, value in channels.items():
                if path == "rotation_euler":
                    value = [math.radians(v) for v in value]
                setattr(obj, path, value)
                obj.keyframe_insert(path, frame=1 + t * seconds * FPS)
        track = obj.animation_data.nla_tracks.new()
        track.name = name
        track.strips.new(name, 1, action)
        obj.animation_data.action = None
    bpy.context.scene.frame_end = int(1 + seconds * FPS)
    bpy.context.scene.frame_set(1)


# ---------------------------------------------------------------- collision


def _engine(p):
    return [round(p[0], 3), round(p[2], 3), round(-p[1], 3)]


def _collider(entry, mover, node):
    """`mover`: a moving node the solid rides, given in that node's own space. `node`: the top-level node it belongs
    to, for files the realm places one node at a time, given in that node's space."""
    _colliders.append({**entry, "mover": mover, "node": node})


def collide_capsule(a, b, radius, mover=None, node=None):
    _collider({"kind": "capsule", "a": _engine(a), "b": _engine(b), "r": round(radius, 3)}, mover, node)


def collide_cone(a, b, radius_a, radius_b, mover=None, node=None):
    """A round cone: a capsule whose radius runs from `radius_a` at `a` to `radius_b` at `b`."""
    _collider({"kind": "capsule", "a": _engine(a), "b": _engine(b), "r": round(radius_a, 3), "rb": round(radius_b, 3)}, mover, node)


def collide_ring(center, axis, radius, thickness, mover=None, node=None):
    _collider({"kind": "ring", "c": _engine(center), "n": _engine(Vector(axis).normalized()), "R": radius, "r": thickness}, mover, node)


def collide_drum(center, axis, radius, half_height, hole=0.0, mover=None, node=None):
    """A flat-ended cylinder about `axis`, hollow inside `hole`: a square-cut ring."""
    half = round((radius - hole) / 2, 3)
    _collider({"kind": "ring", "c": _engine(center), "n": _engine(Vector(axis).normalized()), "R": round(hole + half, 3), "r": half,
               "h": round(half_height, 3)}, mover, node)


def collide_box(center, size, yaw=0.0, rotation=None, mover=None, node=None):
    """`yaw` in degrees about Blender Z. `rotation`, any Blender rotation (Euler, Matrix or Quaternion), tilts the box
    instead and lets it ride a mover."""
    half = [round(size[0] / 2, 3), round(size[2] / 2, 3), round(size[1] / 2, 3)]
    entry = {"kind": "box", "c": _engine(center), "h": half, "yaw": round(math.radians(yaw), 5)}
    if rotation is not None or mover:
        if rotation is None:
            m = Matrix.Rotation(math.radians(yaw), 3, "Z")
        else:
            m = rotation.to_3x3() if isinstance(rotation, Matrix) else rotation.to_matrix()
        # The box's engine x, y and z run along Blender's local x, z and -y.
        entry["axes"] = [_engine(m.col[0].normalized()), _engine(m.col[2].normalized())]
    _collider(entry, mover, node)


def collide_slices(obj, count, mover=None, node=None):
    """Boxes holding an object's mesh in `count` slices along its own Z, square to its own axes, given in the
    object's own space: for a piece that rides a mover named for it, or a node placed on its own."""
    co = [v.co for v in obj.data.vertices]
    lo, hi = min(p.z for p in co), max(p.z for p in co)
    step = (hi - lo) / count
    for k in range(count):
        z0, z1 = lo + k * step, lo + (k + 1) * step
        pts = [p for p in co if z0 <= p.z <= z1]
        # where edges cross the slice's planes, so a slice between two rows of vertices still has its outline
        for e in obj.data.edges:
            a, b = co[e.vertices[0]], co[e.vertices[1]]
            for z in (z0, z1):
                if (a.z - z) * (b.z - z) < 0:
                    pts.append(a.lerp(b, (z - a.z) / (b.z - a.z)))
        xs, ys = [p.x for p in pts], [p.y for p in pts]
        centre = ((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2, (z0 + z1) / 2)
        collide_box(centre, (max(xs) - min(xs), max(ys) - min(ys), step), mover=mover, node=node)


def _engine_matrix(m):
    """A Blender world matrix as a column-major engine matrix: Blender (x, y, z) is engine (x, z, -y)."""
    axes = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1)))
    e = axes @ m @ axes.inverted()
    return [round(e[r][c], 3 if r < 3 and c == 3 else 5) for c in range(4) for r in range(4)]


def _movers():
    """Each moving node's pose through the model's clip, and its spin rate. Spin itself is left to the engine."""
    names = sorted({c["mover"] for c in _colliders if c["mover"]})
    if not names:
        return None
    assert len(_clips) <= 1, "solids can follow one clip"
    scene = bpy.context.scene
    seconds = _clips[0][1] if _clips else 0.0
    count = MOVER_FRAMES if _clips else 1
    frames = {name: [] for name in names}
    for k in range(count):
        f = 1 + (k / max(count - 1, 1)) * seconds * FPS
        scene.frame_set(int(f), subframe=f - int(f))
        for name in names:
            frames[name].append(_engine_matrix(bpy.data.objects[name].matrix_world))
    scene.frame_set(1)
    out = {}
    for name in names:
        spin = bpy.data.objects[name].get("spin")
        out[name] = {"frames": frames[name], **({"spin": spin} if spin else {})}
    return out


# ---------------------------------------------------------------- export


def export(asset):
    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    path = MODEL_DIR / f"{asset}.glb"
    animated = any(o.animation_data for o in bpy.data.objects)
    bpy.ops.export_scene.gltf(
        filepath=str(path),
        export_format="GLB",
        export_yup=True,
        export_apply=False,
        export_texcoords=False,
        export_normals=True,
        export_vertex_color="ACTIVE",
        export_all_vertex_colors=False,
        export_extras=True,
        export_animations=animated,
        export_animation_mode="NLA_TRACKS",
        export_force_sampling=False,
        export_optimize_animation_size=True,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=7,
        export_draco_position_quantization=15,
        export_draco_normal_quantization=9,
        export_draco_color_quantization=8,
    )
    if _colliders:
        COLLIDER_DIR.mkdir(parents=True, exist_ok=True)
        entries = [{k: v for k, v in c.items() if v is not None} for c in _colliders]
        text = '{\n  "solids": [\n' + ",\n".join("    " + json.dumps(c) for c in entries) + "\n  ]"
        movers = _movers()
        if movers:
            text += ',\n  "movers": {\n' + ",\n".join(
                f'    "{name}": {{"spin": {m.get("spin", 0)}, "frames": [\n' + ",\n".join("      " + json.dumps(f) for f in m["frames"]) + "\n    ]}"
                for name, m in movers.items()
            ) + "\n  }"
        (COLLIDER_DIR / f"{asset}.json").write_text(text + "\n}\n", encoding="utf-8", newline="\n")
    tris = sum(len(p.vertices) - 2 for o in bpy.data.objects if o.type == "MESH" for p in o.data.polygons)
    print(f"MODEL {asset} tris={tris} bytes={path.stat().st_size} colliders={len(_colliders)}")
