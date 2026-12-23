"""Renders the bay offline in Cycles from one of its views: the reference the engine is held against.

blender --background --factory-startup --python-exit-code 1 --python assets/blender/harbour/still.py -- out=tmp/harbour/water.png view=water
  view=quay|water|wide|arrive|far|out|under  s=64  size=832x468  lean=50  clay=1  ev=0
"""

import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import bay  # noqa: E402
import look  # noqa: E402
import stage  # noqa: E402

A = dict(a.split("=", 1) for a in sys.argv[sys.argv.index("--") + 1:])
P, ang, UC, QUAY = bay.P, bay.ang, bay.UC, bay.QUAY
VIEWS = {
    "quay": (P(ang(UC + 29.64), 26.16, QUAY + 2.54), (-.9985, -.035, .176), 74.5),
    "water": (P(ang(UC - 60), 230, 2.2), (-1, -.12, .22), 72),
    "wide": (P(ang(UC + 40), 620, 60), (-.86, -.5, .1), 70),
    "arrive": ((900, 900, 9), (-.35, -.94, .3), 84),
    "far": ((3600, 4200, 40), (-.65, -.72, .1), 60),
    "out": ((700, 900, 5), (.55, -.75, .22), 78),
    "under": (P(ang(UC - 100), 10, 4), (-.5, .35, .8), 80),
}

scene, the_bay = stage.stage(float(A.get("lean", bay.LEAN)), clay=A.get("clay") == "1", haze=float(A.get("haze", stage.HAZE)), sky_strength=float(A.get("skyk", stage.SKY_STRENGTH)))
stage.turn_rods(bpy.data.objects["rod"].data, the_bay.rods, float(A.get("lean", bay.LEAN)))
eye, d, fov = VIEWS[A.get("view", "water")]
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
scene.collection.objects.link(cam)
scene.camera = cam
cam.location = eye
cam.rotation_euler = Vector(d).to_track_quat("-Z", "Y").to_euler()
cam.data.sensor_fit = "HORIZONTAL"
cam.data.angle = math.radians(fov)
cam.data.clip_start, cam.data.clip_end = .2, 40000
look.light.gpu(scene, int(A.get("s", 64)))
scene.cycles.max_bounces = 7
scene.render.resolution_x, scene.render.resolution_y = map(int, A.get("size", "832x468").split("x"))
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - High Contrast"
scene.view_settings.exposure = float(A.get("ev", 0))
scene.render.filepath = str(Path(A["out"]).resolve())
bpy.ops.render.render(write_still=True)
print("DONE", scene.render.filepath)
