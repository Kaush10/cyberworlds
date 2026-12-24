"""Path-traces the light on the bay into lightmaps, on the GPU, and writes the bay for the engine.

blender --background --factory-startup --python-exit-code 1 --python assets/blender/harbour/bake.py -- 50 2048 128 sun sky albedo
  lean of the ring in degrees, atlas size, samples, then the passes:
    sun  the sun alone, with what it bounces;
    sky  the sky, the lamps and the lit slits;
    albedo  the surfaces' own colour and roughness (tmp/harbour/albedo.npy: rgb, roughness, coverage).
Writes tmp/harbour/lm-<lean>-<pass>.npy (float32 RGB irradiance, alpha = coverage), read by pack.py, and with the
ring at its first lean also tmp/harbour/bay.glb, standin.glb and points.json.
"""

import json
import sys
import time
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Vector

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import bay  # noqa: E402
import look  # noqa: E402
import stage  # noqa: E402

WORK = bay.ROOT / "tmp" / "harbour"
WORK.mkdir(parents=True, exist_ok=True)
argv = sys.argv[sys.argv.index("--") + 1:]
lean, size, samples, passes = float(argv[0]), int(argv[1]), int(argv[2]), argv[3:]

scene, the_bay = stage.stage(lean, haze=False)
look.light.gpu(scene, samples)
scene.cycles.max_bounces = 6
names = list(the_bay.groups)

# one object, one atlas: every group of the bay, laid out by area
for ob in scene.objects:
    ob.select_set(ob.name in names)
target = bpy.data.objects["wall"]
bpy.context.view_layer.objects.active = target
bpy.ops.object.join()
target.name = target.data.name = "bay"
uv = target.data.uv_layers.new(name="lm")
target.data.uv_layers.active = uv
t0 = time.time()
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.0, area_weight=0.0, scale_to_bounds=False)
bpy.ops.uv.average_islands_scale()
bpy.ops.object.mode_set(mode="OBJECT")


def favour_low(me, height=24.0, k=2.0):
    """Islands that lie mostly below `height` (where people are) get k times the texels along each side."""
    bm = bmesh.new()
    bm.from_mesh(me)
    uvl = bm.loops.layers.uv["lm"]
    bm.faces.ensure_lookup_table()
    up = list(range(len(bm.faces)))

    def find(i):
        while up[i] != i:
            up[i] = up[up[i]]
            i = up[i]
        return i

    for e in bm.edges:
        if len(e.link_faces) != 2:
            continue
        f1, f2 = e.link_faces
        a = {l.vert.index: l[uvl].uv for l in f1.loops if l.vert in e.verts}
        b = {l.vert.index: l[uvl].uv for l in f2.loops if l.vert in e.verts}
        if all((a[v] - b[v]).length < 1e-7 for v in a):
            up[find(f1.index)] = find(f2.index)
    islands = {}
    for f in bm.faces:
        islands.setdefault(find(f.index), []).append(f)
    n = 0
    for faces in islands.values():
        area = sum(f.calc_area() for f in faces)
        low = sum(f.calc_area() for f in faces if f.calc_center_median().z < height)
        if low < 0.5 * area:
            continue
        loops = [l for f in faces for l in f.loops]
        c = sum((l[uvl].uv for l in loops), Vector((0.0, 0.0))) / len(loops)
        for l in loops:
            l[uvl].uv = c + (l[uvl].uv - c) * k
        n += 1
    bm.to_mesh(me)
    bm.free()
    return n, len(islands)


print("islands favoured near the people: %d of %d" % favour_low(target.data))
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method="FRACTION", margin=3.0 / size)
bpy.ops.object.mode_set(mode="OBJECT")
print(f"uv {len(target.data.polygons)} faces: {time.time() - t0:.1f}s")

# the roof beams turn only now, so that every lean of the ring shares one atlas; the engine reads which is which from
# a second pair of texture coordinates, which also carries what is worn (bay.Bay.wear)
mark = target.data.uv_layers.new(name="mark")
which_rod, wear = target.data.attributes["rod"].data, target.data.attributes["wear"].data
for l in target.data.loops:
    r, w = which_rod[l.vertex_index].value, wear[l.vertex_index].vector
    mark.data[l.index].uv = (r / 32 if r else w[0], w[1])
target.data.uv_layers.active = target.data.uv_layers["lm"]
stage.turn_rods(target.data, the_bay.rods, lean)

img = bpy.data.images.new("lm", size, size, alpha=True, float_buffer=True)
for mat in target.data.materials:
    node = mat.node_tree.nodes.new("ShaderNodeTexImage")
    node.image = img
    mat.node_tree.nodes.active = node
for ob in scene.objects:
    ob.select_set(ob is target)
scene.render.bake.margin = 4
scene.render.bake.margin_type = "EXTEND"

sun = bpy.data.lights["sun"]
lamps = [o for o in scene.objects if o.type == "LIGHT" and o.data.type == "POINT"]
glows = [(n, bpy.data.materials[n].node_tree.nodes["Principled BSDF"].inputs["Emission Strength"]) for n in ("lamp", "slit", "edge")]
glows.append(("lens", bpy.data.materials["lens"].node_tree.nodes["starlight"].inputs["Strength"]))
glows = [(s, s.default_value) for _, s in glows]
sky = scene.world.node_tree.nodes["sky"].inputs["Strength"]


def light(which):
    sun.energy = stage.SUN_STRENGTH if which == "sun" else 0.0
    for o in lamps:
        o.hide_render = which == "sun"
    for s, v in glows:
        s.default_value = 0.0 if which == "sun" else v
    sky.default_value = 0.0 if which == "sun" else stage.SKY_STRENGTH


def grab():
    px = np.empty(size * size * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    return px.reshape(size, size, 4)


for which in passes:
    t0 = time.time()
    if which == "albedo":
        # the stone's own colour, its masses of stain, tide, salt and green, and its roughness in alpha
        # iron gives its whole colour here (a metal has no diffuse of its own); the engine knows what is metal
        scene.cycles.samples = 16
        for n in ("iron", "rod", "leaf"):
            m = bpy.data.materials[n].node_tree
            sock = m.nodes["Principled BSDF"].inputs["Metallic"]
            for l in list(sock.links):
                m.links.remove(l)
            sock.default_value = 0.0
        bpy.ops.object.bake(type="DIFFUSE", pass_filter={"COLOR"}, use_clear=True, margin=4)
        col = grab()
        bpy.ops.object.bake(type="ROUGHNESS", use_clear=True, margin=4)
        scene.cycles.samples = samples
        np.save(WORK / "albedo.npy", np.concatenate([col[..., :3], grab()[..., :1], col[..., 3:]], -1))  # rgb, rough, cover
    else:
        light(which)
        bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, use_clear=True, margin=4)
        np.save(WORK / f"lm-{lean:g}-{which}.npy", grab())
    print(f"bake {which} at {lean:g} deg, {size}px {samples}spp: {time.time() - t0:.1f}s")

if lean == bay.LEAN:
    # the engine draws its own materials; it needs only their names
    for i, mat in enumerate(list(target.data.materials)):
        name, mat.name = mat.name, mat.name + "-traced"
        target.data.materials[i] = bpy.data.materials.new(name)
    for ob in scene.objects:
        ob.select_set(ob is target)
    bpy.ops.export_scene.gltf(filepath=str(WORK / "bay.glb"), use_selection=True, export_format="GLB", export_texcoords=True,
                              export_normals=True, export_materials="EXPORT", export_yup=True, export_apply=False)
    ring = [bpy.data.objects[n] for n in stage.RING]
    for ob in scene.objects:
        ob.select_set(ob in ring)
    bpy.ops.export_scene.gltf(filepath=str(WORK / "standin.glb"), use_selection=True, export_format="GLB", export_texcoords=False,
                              export_normals=True, export_materials="EXPORT", export_yup=True)
    # engine axes: x east, y up, z south
    at = lambda p: [round(p[0], 2), round(p[2], 2), round(-p[1], 2)]
    (WORK / "points.json").write_text(json.dumps({"lamps": [[*at(p), round(h, 2), r] for p, h, r, on in the_bay.lamps], "rods": [at(p) for p in the_bay.rods],
                                                  "tracks": the_bay.tracks, "leak": round(bay.LEAK, 2), "span": [bay.U0, bay.U1]}))
    print("wrote", WORK / "bay.glb", len(the_bay.lamps), "lamps")
