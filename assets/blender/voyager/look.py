"""Judges the Voyager's surfaces: reflection-line (zebra) and clay renders of any blend.

  blender --background --factory-startup --python-exit-code 1 \
      --python assets/blender/voyager/look.py -- OUTDIR [zebra|clay] [blend ...]

A blend is a form name, or w,f,r barycentric weights such as 0.5,0.5,0.
A last argument such as back+side keeps only those views.
Cycles on the GPU; one picture per blend and view.
"""

import math
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import shell  # noqa: E402
import voyager as V  # noqa: E402

VIEWS = {
    "back": ((0, -9.5, 2.4), (0, 0, -0.1), 40),
    "quarter": ((-6.5, -6.0, 3.2), (0, 0, -0.1), 40),
    "side": ((10.5, 0.0, 0.6), (0, 0, -0.1), 40),
    "top": ((0.0, -0.01, 12.0), (0, 0, -0.1), 40),
    "front": ((3.0, 8.5, 1.2), (0, 0, -0.1), 40),
}
NAMED = {"water": (1, 0, 0), "flight": (0, 1, 0), "rest": (0, 0, 1)}


def gpu(res):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "HIP"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.name == "AMD Radeon RX 9070 XT"
    sc.cycles.device = "GPU"
    sc.cycles.samples = 48
    sc.cycles.use_denoising = False
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.view_settings.view_transform = "Standard"


def world(mode):
    w = bpy.data.worlds.new("w")
    bpy.context.scene.world = w
    w.use_nodes = True
    nt = w.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    nt.links.new(bg.outputs[0], out.inputs[0])
    if mode == "zebra":
        tc = nt.nodes.new("ShaderNodeTexCoord")
        sep = nt.nodes.new("ShaderNodeSeparateXYZ")
        nt.links.new(tc.outputs["Generated"], sep.inputs[0])
        mul = nt.nodes.new("ShaderNodeMath")
        mul.operation = "MULTIPLY"
        mul.inputs[1].default_value = 26 * math.pi
        nt.links.new(sep.outputs["Z"], mul.inputs[0])
        sin = nt.nodes.new("ShaderNodeMath")
        sin.operation = "SINE"
        nt.links.new(mul.outputs[0], sin.inputs[0])
        gt = nt.nodes.new("ShaderNodeMath")
        gt.operation = "GREATER_THAN"
        gt.inputs[1].default_value = 0.0
        nt.links.new(sin.outputs[0], gt.inputs[0])
        nt.links.new(gt.outputs[0], bg.inputs[0])
    else:
        sky = nt.nodes.new("ShaderNodeTexCoord")
        sep = nt.nodes.new("ShaderNodeSeparateXYZ")
        nt.links.new(sky.outputs["Generated"], sep.inputs[0])
        ramp = nt.nodes.new("ShaderNodeValToRGB")
        ramp.color_ramp.elements[0].color = (0.02, 0.025, 0.03, 1)
        ramp.color_ramp.elements[1].color = (0.55, 0.6, 0.62, 1)
        nt.links.new(sep.outputs["Z"], ramp.inputs[0])
        nt.links.new(ramp.outputs[0], bg.inputs[0])
        sun = bpy.data.lights.new("sun", "SUN")
        sun.energy = 3.0
        sun.angle = 0.2
        ob = bpy.data.objects.new("sun", sun)
        ob.rotation_euler = (math.radians(50), math.radians(-30), math.radians(-40))
        bpy.context.scene.collection.objects.link(ob)


def surface(mode):
    m = bpy.data.materials.new(mode)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    if mode == "zebra":
        b.inputs["Base Color"].default_value = (0.0, 0.0, 0.0, 1)
        b.inputs["Metallic"].default_value = 1.0
        b.inputs["Roughness"].default_value = 0.0
    else:
        b.inputs["Base Color"].default_value = (0.8, 0.8, 0.8, 1)
        b.inputs["Roughness"].default_value = 0.4
    return m


def place(name, verts, faces, mat):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts.tolist(), [], [tuple(f) for f in faces])
    for p in me.polygons:
        p.use_smooth = True
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def shoot(path, view):
    loc, target, lens = VIEWS[view]
    sc = bpy.context.scene
    if sc.camera is None:
        cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
        sc.collection.objects.link(cam)
        sc.camera = cam
    cam = sc.camera
    cam.data.lens = lens
    cam.location = Vector(loc)
    cam.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    sc.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


def main():
    argv = sys.argv[sys.argv.index("--") + 1:]
    outdir = Path(argv[0])
    mode = argv[1] if len(argv) > 1 else "zebra"
    blends = argv[2:] or ["water", "flight", "rest"]
    views = [v for v in VIEWS if v in (sys.argv[-1].split("+") if "+" in sys.argv[-1] else VIEWS)]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    gpu((960, 640))
    world(mode)
    mat = surface(mode)
    lods = V.build_all()
    cv, cf = shell.quad_sphere(V.CORE_RADIUS, 18)
    place("core", cv, cf, mat)
    for name in blends:
        if "+" in name:
            continue
        w, f, r = NAMED.get(name) or tuple(float(x) for x in name.split(","))
        objs = []
        for p in V.PLATES:
            shapes, (faces, *_rest) = lods["near"][p]
            objs.append(place(p, V.blend(shapes, w, f, r), faces, mat))
        for view in views:
            shoot(outdir / f"{mode}-{name.replace(',', '_')}-{view}.png", view)
        for ob in objs:
            bpy.data.objects.remove(ob)


if __name__ == "__main__":
    main()
