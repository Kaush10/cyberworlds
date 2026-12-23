"""Render contact shots of an exported model.

blender --background --factory-startup --python-exit-code 1 --python assets/blender/preview.py -- \
    <asset> <out.png> <azimuth deg> <elevation deg> <distance m> [target height m] [clip time 0..1] [lens mm]
"""

import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).parent))
import cwlib as cw  # noqa: E402

args = sys.argv[sys.argv.index("--") + 1 :]
asset, out = args[0], Path(args[1]).resolve()
azimuth, elevation, distance = (float(a) for a in args[2:5])
height = float(args[5]) if len(args) > 5 else 0.0
phase = float(args[6]) if len(args) > 6 else 0.0
lens = float(args[7]) if len(args) > 7 else 40.0

cw.reset()
bpy.ops.import_scene.gltf(filepath=str(cw.MODEL_DIR / f"{asset}.glb"))
scene = bpy.context.scene

for obj in scene.objects:
    if obj.animation_data:
        for track in obj.animation_data.nla_tracks:
            track.mute = False
        if obj.animation_data.action is None and obj.animation_data.nla_tracks:
            obj.animation_data.action = obj.animation_data.nla_tracks[0].strips[0].action
actions = [a.frame_range[1] for a in bpy.data.actions]
if actions:
    scene.frame_set(int(1 + phase * (max(actions) - 1)))

for mat in bpy.data.materials:
    name = mat.name.split(".")[0]
    if name not in cw.MATERIALS or not mat.node_tree:
        continue
    base, metallic, rough, emit = cw.MATERIALS[name]
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = next((n for n in nodes if n.type == "BSDF_PRINCIPLED"), None)
    if not bsdf:
        continue
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = rough
    attr = nodes.new("ShaderNodeVertexColor")
    split = nodes.new("ShaderNodeSeparateColor")
    mul = nodes.new("ShaderNodeVectorMath")
    mul.operation = "SCALE"
    mul.inputs[0].default_value = base
    links.new(attr.outputs[0], split.inputs[0])
    links.new(split.outputs[0], mul.inputs["Scale"])
    for link in list(bsdf.inputs["Base Color"].links):
        links.remove(link)
    links.new(mul.outputs[0], bsdf.inputs["Base Color"])
    if emit:
        bsdf.inputs["Emission Color"].default_value = (*base, 1)
        bsdf.inputs["Emission Strength"].default_value = emit * 0.5

water = cw.box((6000, 6000, 0.1), "lacquer", at=(0, 0, -0.05))
water.active_material.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.06

sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
sun.data.energy, sun.data.color, sun.data.angle = 4.5, (1.0, 0.86, 0.68), 0.01
sun.rotation_euler = (math.radians(62), 0, math.radians(38))
scene.collection.objects.link(sun)
scene.world = bpy.data.worlds.new("preview")
scene.world.use_nodes = True
scene.world.node_tree.nodes["Background"].inputs[0].default_value = (0.36, 0.56, 0.72, 1)
scene.world.node_tree.nodes["Background"].inputs[1].default_value = 0.8

target = Vector((0, 0, height))
az, el = math.radians(azimuth), math.radians(elevation)
camera = bpy.data.objects.new("camera", bpy.data.cameras.new("camera"))
camera.data.lens, camera.data.clip_end = lens, 9000
camera.location = target + Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el))) * distance
camera.rotation_euler = (target - camera.location).to_track_quat("-Z", "Y").to_euler()
scene.collection.objects.link(camera)
scene.camera = camera

scene.render.engine = "BLENDER_EEVEE"
scene.eevee.taa_render_samples = 24
scene.eevee.use_raytracing = True
scene.view_settings.view_transform = "AgX"
scene.render.resolution_x, scene.render.resolution_y = 1280, 800
scene.render.filepath = str(out)
bpy.ops.render.render(write_still=True)
