"""The light of World I, shared by the bake and the engine: a low hard sun in clear air."""

import math

import bpy
from mathutils import Vector

# Towards the sun, Blender axes (x east, y north, z up): low in the south-west, 7 degrees up, behind the lens
# for anyone on the north side. The engine holds the same vector in materials.ts.
SUN = Vector((-0.7018, -0.7018, 0.1219)).normalized()
SUN_COLOR = (1.0, 0.76, 0.52)
SUN_STRENGTH = 6.5


def gpu(scene, samples):
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "HIP"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.name == "AMD Radeon RX 9070 XT"
    scene.render.engine = "CYCLES"
    scene.cycles.device = "GPU"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 6
    scene.cycles.diffuse_bounces = 4
    scene.cycles.glossy_bounces = 2
    scene.cycles.transparent_max_bounces = 8


def world(scene):
    w = bpy.data.worlds.new("morning")
    scene.world = w
    w.use_nodes = True
    nt = w.node_tree
    nt.nodes.clear()
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    bg = nt.nodes.new("ShaderNodeBackground")
    out = nt.nodes.new("ShaderNodeOutputWorld")
    nt.links.new(tc.outputs["Generated"], sep.inputs["Vector"])
    maprange = nt.nodes.new("ShaderNodeMapRange")
    maprange.inputs["From Min"].default_value = -0.25
    maprange.inputs["From Max"].default_value = 0.75
    nt.links.new(sep.outputs["Z"], maprange.inputs["Value"])
    nt.links.new(maprange.outputs["Result"], ramp.inputs["Fac"])
    els = ramp.color_ramp.elements
    els[0].position = 0.0
    els[0].color = (0.03, 0.05, 0.05, 1)  # the sea, dark
    els[1].position = 1.0
    els[1].color = (0.05, 0.11, 0.26, 1)  # zenith, deep slate blue
    e = els.new(0.25)
    e.color = (0.05, 0.07, 0.07, 1)
    e = els.new(0.27)
    e.color = (0.46, 0.54, 0.66, 1)  # pale cool horizon
    e = els.new(0.45)
    e.color = (0.20, 0.30, 0.48, 1)
    nt.links.new(ramp.outputs["Color"], bg.inputs["Color"])
    bg.inputs["Strength"].default_value = 0.7
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])


def sun(scene):
    data = bpy.data.lights.new("sun", "SUN")
    data.energy = SUN_STRENGTH
    data.color = SUN_COLOR
    data.angle = math.radians(0.6)
    ob = bpy.data.objects.new("sun", data)
    scene.collection.objects.link(ob)
    ob.rotation_mode = "QUATERNION"
    ob.rotation_quaternion = SUN.to_track_quat("Z", "Y")


def setup(scene, samples):
    gpu(scene, samples)
    world(scene)
    sun(scene)
