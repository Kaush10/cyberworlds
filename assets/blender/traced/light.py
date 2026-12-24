"""The light of World I, shared by the bake and the engine: a low hard sun under a photographed dusk sky.

The sky is "Belfast Sunset (Pure Sky)" from Poly Haven (CC0). It is not kept in the repository: put the 4k HDR at
tmp/traced/sky.hdr before baking. Without it the bake falls back to a plain graded sky.
"""

import math
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

# Towards the sun, Blender axes (x east, y north, z up): in the north-west, 46 degrees north of west, 7 degrees up.
# It comes in under the crown of the leaning ring. The engine holds the same vector in materials.ts.
SUN_AZ, SUN_EL = math.radians(46.0), math.radians(7.0)
SUN = Vector((-math.cos(SUN_AZ) * math.cos(SUN_EL), math.sin(SUN_AZ) * math.cos(SUN_EL), math.sin(SUN_EL))).normalized()
SUN_COLOR = (1.0, 0.72, 0.47)
SUN_STRENGTH = 20.0
SKY = Path(__file__).resolve().parents[3] / "tmp" / "traced" / "sky.hdr"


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
    if SKY.exists():
        photographed_sky(scene)
        return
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


def photographed_sky(scene):
    """The photographed sky, turned about the vertical so its own sunset stands under SUN, its sun disc clamped (the
    sun lamp carries the sun) and warmed a touch."""
    w = bpy.data.worlds.new("dusk")
    scene.world = w
    w.use_nodes = True
    nt = w.node_tree
    nt.nodes.clear()
    im = bpy.data.images.load(str(SKY))
    W, H = im.size
    px = np.empty(W * H * 4, np.float32)
    im.pixels.foreach_get(px)
    lum = px.reshape(H, W, 4)[H // 2:, :, :3].sum(2)  # the upper half: rows run bottom to top
    _r, c = np.unravel_index(np.argmax(lum), lum.shape)
    u = (c + 0.5) / W
    a_im = math.pi - math.tau * u  # the direction at u in Blender's equirectangular mapping, as an angle about z
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Rotation"].default_value = (0, 0, a_im - math.atan2(SUN.y, SUN.x))
    env = nt.nodes.new("ShaderNodeTexEnvironment")
    env.image = im
    lim = nt.nodes.new("ShaderNodeVectorMath")
    lim.operation = "MINIMUM"
    lim.inputs[1].default_value = (12, 12, 12)
    tint = nt.nodes.new("ShaderNodeVectorMath")
    tint.operation = "MULTIPLY"
    tint.inputs[1].default_value = (1.08, 0.97, 0.9)
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Strength"].default_value = 1.0
    out = nt.nodes.new("ShaderNodeOutputWorld")
    nt.links.new(tc.outputs["Generated"], mp.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], env.inputs["Vector"])
    nt.links.new(env.outputs["Color"], lim.inputs[0])
    nt.links.new(lim.outputs["Vector"], tint.inputs[0])
    nt.links.new(tint.outputs["Vector"], bg.inputs["Color"])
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
