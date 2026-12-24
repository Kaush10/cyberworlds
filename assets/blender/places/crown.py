"""The governor's house: its room as one mesh, with the light that reaches its stone traced into one map.

blender --background --factory-startup --python-exit-code 1 --python assets/blender/places/crown.py -- 2048 256
  atlas size, samples.
Writes tmp/places/crown.glb and crown.npy (float32 rgb: the light that falls on each point, alpha = coverage), read by
pack.py. The room is leaned 50 degrees while it is lit, because the rain has run down it that way for as long as anyone
knows. The low sun is left out, for it moves over the room as the ring stands up, and so is the stone's own colour: the
engine lays both on, as sharp as the eye is near.
"""

import math
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent / "harbour")]
import look  # noqa: E402
import room  # noqa: E402

WORK = look.ROOT / "tmp" / "places"
WORK.mkdir(parents=True, exist_ok=True)
size, samples = (int(a) for a in sys.argv[sys.argv.index("--") + 1:])
LEAN = math.radians(50)
p = room.p

scene = bpy.context.scene
for o in list(scene.objects):
    bpy.data.objects.remove(o)
s = room.Shapes()
room.shell(s)
room.ends(s)
room.ribs(s)
room.slit(s)
room.floor(s)
room.seat(s)

made = {}
for name in ("room", "floor", "seat"):
    V, F = s.groups[name]
    me = bpy.data.meshes.new(name)
    me.from_pydata(V, [], F)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-3)
    bm.to_mesh(me)
    bm.free()
    me.shade_smooth()
    me.set_sharp_from_angle(angle=math.radians(35 if name == "room" else 60))
    mat = bpy.data.materials.new(name)
    look.plain(mat, {"room": (0.32, 0.31, 0.28), "floor": (0.25, 0.24, 0.22), "seat": (0.36, 0.34, 0.3)}[name], 0.8)
    me.materials.append(mat)
    made[name] = bpy.data.objects.new(name, me)
    scene.collection.objects.link(made[name])
    made[name].select_set(True)
target = made["room"]
bpy.context.view_layer.objects.active = target
bpy.ops.object.join()
uv = target.data.uv_layers.new(name="lm")
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.0, area_weight=0.0, scale_to_bounds=False)
bpy.ops.uv.average_islands_scale()
bpy.ops.object.mode_set(mode="OBJECT")
# the seat is what one goes up to: it gets three times the texels along each side
seat = next(i for i, m in enumerate(target.data.materials) if m.name == "seat")
data = target.data.uv_layers["lm"].data
for f in target.data.polygons:
    if f.material_index == seat:
        for i in f.loop_indices:
            data[i].uv = data[i].uv * 3.0
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method="FRACTION", margin=3.0 / size)
bpy.ops.object.mode_set(mode="OBJECT")

lean = Matrix.Translation((0, 2000 * math.sin(LEAN), 2000 * math.cos(LEAN))) @ Matrix.Rotation(-LEAN, 4, "X")
target.matrix_world = lean


def area(at, way, wide, tall, energy, colour):
    d = bpy.data.lights.new("a", "AREA")
    d.shape, d.size, d.size_y, d.energy, d.color = "RECTANGLE", wide, tall, energy, colour
    o = bpy.data.objects.new("a", d)
    scene.collection.objects.link(o)
    z = -way.normalized()
    x = Vector((1, 0, 0)) if abs(z.x) < 0.9 else Vector((0, 1, 0))
    x = (x - z * x.dot(z)).normalized()
    o.matrix_world = lean @ Matrix.Translation(at) @ Matrix((x, z.cross(x), z)).transposed().to_4x4()


# what is left of the sky, in by the slit; the evening's own grey and rose, in by the door; the harbour's green, up by the glass
for h in (10, 18, 26, 33):
    area(p(room.SEAT_X, room.wall(h) - 0.3, h), p(0, -1, -0.25), 3.6, 8, 1450, (0.45, 0.66, 1.0))
area(p(-room.X - 0.5, room.DOOR_N, room.DOOR_H + 1), p(1, 0, -0.12), 5.0, 21, 3000, (0.92, 0.72, 0.72))
area(p(room.SEAT_X, room.GLASS_N, -0.2), p(0, 0, 1), 6.0, 6.0, 260, (0.30, 0.95, 0.75))
d = bpy.data.lights.new("fill", "POINT")
d.energy, d.color, d.shadow_soft_size = 1900, (0.5, 0.72, 0.82), 6
o = bpy.data.objects.new("fill", d)
scene.collection.objects.link(o)
o.matrix_world = lean @ Matrix.Translation(p(12, 2, 24))
scene.world = bpy.data.worlds.new("dark")
scene.world.color = (0, 0, 0)

look.light.gpu(scene, samples)
scene.cycles.max_bounces = 6
img = bpy.data.images.new("lm", size, size, alpha=True, float_buffer=True)
for mat in target.data.materials:
    node = mat.node_tree.nodes.new("ShaderNodeTexImage")
    node.image = img
    mat.node_tree.nodes.active = node
scene.render.bake.margin = 4
scene.render.bake.margin_type = "EXTEND"
bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, use_clear=True)
px = np.empty(size * size * 4, dtype=np.float32)
img.pixels.foreach_get(px)
np.save(WORK / "crown.npy", px.reshape(size, size, 4))

target.matrix_world = Matrix.Identity(4)
for i in range(len(target.data.materials)):
    target.data.materials[i] = None
for o in scene.objects:
    o.select_set(o is target)
bpy.ops.export_scene.gltf(filepath=str(WORK / "crown.glb"), use_selection=True, export_yup=True, export_materials="NONE", export_apply=True)
print("room", len(target.data.polygons), "faces")
