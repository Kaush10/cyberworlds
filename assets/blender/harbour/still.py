"""The offline still of the harbour, path traced with no run-time limits, from the painting's eye or any other.

blender --background --factory-startup --python-exit-code 1 --python assets/blender/harbour/still.py -- out.png [view] [samples] [WxH]
Views are in the harbour frame (u along the quay edge, v out to sea, z up): see VIEWS.
"""

import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import harbour  # noqa: E402
import look  # noqa: E402

UB = harbour.ARCH_U[-1]
# name: (eye u, v, z), (look u, v, z), vertical field of view in degrees
VIEWS = {
    "painting": ((UB + 40.0, 14.0, 4.4), (UB - 170.0, -16.0, 44.0), 68.0),
    "water": ((UB - 20.0, 18.0, 1.6), (UB - 80.0, -10.0, 8.0), 55.0),
    "quay": ((UB - 70.0, -6.0, 3.6), (UB - 30.0, -10.0, 3.0), 55.0),
}


def setup(scene, samples, size):
    look.light.gpu(scene, samples)
    scene.cycles.max_bounces = 8
    scene.cycles.volume_bounces = 1
    scene.cycles.volume_step_rate = 4.0
    scene.cycles.light_sampling_threshold = 0.01
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - High Contrast"
    scene.view_settings.exposure = -0.6


def steam(scene):
    data = json.loads(scene["harbour"])
    for i, p in enumerate(data["vents"]):
        bpy.ops.mesh.primitive_cube_add(size=1.0)
        o = bpy.context.object
        o.name = f"steam{i}"
        o.scale = (7.0, 7.0, 28.0)
        o.location = (p[0] - 1.5, p[1], p[2] + 14.0 - 0.3)
        o.data.materials.append(bpy.data.materials["steam"])
        o.visible_shadow = False


def lens(scene):
    """Stand-ins for the ring over the harbour (the ring's worker owns the real ones): the lens leaning 50 degrees north,
    slats every 32 m up the ring's plane, drifted to small mixed angles, the wound's ragged bite out of it; dark
    mullions every 300 m; the rim as a plain band 90 deep and 120 wide. For the still only."""
    import random
    import numpy as np
    rng = random.Random(3)
    R_IN, R_OUT, CZ = 1410.0, 1500.0, 500.0
    sn, cs = math.sin(harbour.LEAN), math.cos(harbour.LEAN)
    nrm = np.array((0.0, cs, -sn))  # the plane's normal, up and south

    def at(x, s, off=0.0):
        return np.array((x, s * sn, s * cs)) + nrm * off

    V, F, Vm, Fm, Vr, Fr = [], [], [], [], [], []

    def quad(VV, FF, pts):
        b = len(VV)
        VV.extend(p.tolist() for p in pts)
        FF.append((b, b + 1, b + 2, b + 3))

    for s0 in np.arange(-40.0, 2000.0, 32.0):
        half = math.sqrt(max(R_IN * R_IN - (s0 + 14 - CZ) ** 2, 0.0))
        for x0 in np.arange(-1500.0, 1500.0, 300.0):
            a0, a1 = max(x0 + 3, -half), min(x0 + 297, half)
            if a1 - a0 < 20:
                continue
            # the wound: a ragged bite centred at x 1,080, s 1,010, half-widths 600 by 330, out to the east rim
            def inside(x):
                return ((x - 1080) / 600) ** 2 + ((s0 + 14 - 1010) / 330) ** 2 < 1.0 + rng.uniform(-0.25, 0.25) or (x > 1080 and abs(s0 + 14 - 1010) < 330 * rng.uniform(0.8, 1.1))
            if inside(a0) and inside(a1):
                continue
            if inside(a1):
                a1 = a0 + (a1 - a0) * rng.uniform(0.2, 0.8)
            elif inside(a0):
                a0 = a1 - (a1 - a0) * rng.uniform(0.2, 0.8)
            ang = math.radians(rng.gauss(0, 5))
            d = 16.6 * math.cos(ang)
            off = 16.6 * math.sin(ang)
            quad(V, F, [at(a0, s0 + 14 - d, -off), at(a1, s0 + 14 - d, -off), at(a1, s0 + 14 + d, off), at(a0, s0 + 14 + d, off)])
    for xm in np.arange(-1200.0, 1201.0, 300.0):
        w = 7.0 if xm == 0 else 3.0
        st, sb = CZ + math.sqrt(R_IN ** 2 - xm ** 2), CZ - math.sqrt(R_IN ** 2 - xm ** 2)
        if xm == 1200:
            st = 720.0
        for o in (-3.0, 3.0):
            quad(Vm, Fm, [at(xm - w, sb, o), at(xm + w, sb, o), at(xm + w, st, o), at(xm - w, st, o)])
    # the rim: inner face, outer face, both side faces, swept round
    n = 360
    for k in range(n):
        t0, t1 = math.tau * k / n, math.tau * (k + 1) / n
        for (r0, o0), (r1, o1) in (((R_IN, -60), (R_IN, 60)), ((R_IN, 60), (R_OUT, 60)), ((R_OUT, 60), (R_OUT, -60)), ((R_OUT, -60), (R_IN, -60))):
            p = [at(r0 * math.cos(t0), CZ + r0 * math.sin(t0), o0), at(r1 * math.cos(t0), CZ + r1 * math.sin(t0), o1),
                 at(r1 * math.cos(t1), CZ + r1 * math.sin(t1), o1), at(r0 * math.cos(t1), CZ + r0 * math.sin(t1), o0)]
            if max(q[2] for q in p) < -60:
                continue
            quad(Vr, Fr, p)
    for name, VV, FF, mat in (("lens", V, F, "lensglass"), ("mullions", Vm, Fm, "metal"), ("rim", Vr, Fr, "concrete")):
        me = bpy.data.meshes.new(name)
        me.from_pydata(VV, [], FF)
        me.materials.append(bpy.data.materials.get(mat) or bpy.data.materials.new(mat))
        ob = bpy.data.objects.new(name, me)
        scene.collection.objects.link(ob)
    look.lens_glass(bpy.data.materials["lensglass"])


def camera(scene, view):
    eye, at, fov = VIEWS[view]
    E, A = harbour.bend([eye, at])
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    scene.collection.objects.link(cam)
    scene.camera = cam
    cam.location = Vector(E)
    cam.rotation_euler = (Vector(A) - Vector(E)).to_track_quat("-Z", "Y").to_euler()
    cam.data.sensor_fit = "VERTICAL"
    cam.data.angle = math.radians(fov)
    cam.data.clip_start = 0.2
    cam.data.clip_end = 30000


def main():
    argv = sys.argv[sys.argv.index("--") + 1:]
    out = argv[0]
    view = argv[1] if len(argv) > 1 else "painting"
    samples = int(argv[2]) if len(argv) > 2 else 192
    size = tuple(int(s) for s in argv[3].split("x")) if len(argv) > 3 else (1664, 936)
    bpy.ops.wm.open_mainfile(filepath=str(harbour.WORK / "harbour.blend"))
    scene = bpy.context.scene
    setup(scene, samples, size)
    look.materials()
    look.sky(scene)
    look.haze(scene)
    look.sun_lamp(scene)
    steam(scene)
    bpy.data.objects.remove(bpy.data.objects["ring"])
    lens(scene)
    camera(scene, view)
    scene.render.filepath = str(Path(out).resolve())
    bpy.ops.render.render(write_still=True)


main()
