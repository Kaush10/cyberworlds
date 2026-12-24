"""Sets the two crowds as the design's near scenes have them (near.py: scene_great2, scene_cost2) into world.json.

    python assets/blender/zenith/crowd.py <public/zenith>

Places are on the terrace each stands on: metres east and north of its middle, height, turn, lean, how the crest is held.
"""
import json, math, sys
from pathlib import Path
import numpy as np

F = Path(sys.argv[1]) / "world.json"; J = json.loads(F.read_text()); out = []
def folk(view, x, y, h, yaw, lean, pose): out.append([view, round(float(x), 3), round(float(y), 3), 0, round(float(h), 2), round(float(yaw), 3), round(float(lean), 3), pose])
for an, rd, h, cr, le in ((.44, 14.1, 3.5, "back", .0), (.30, 14.1, 3.3, "wide", .03), (-.05, 14.1, 3.6, "wide", .0), (-.15, 13.25, 1.9, "back", .0), (.06, 8.5, 3.4, "wide", .16), (.66, 13.25, 3.5, "back", .04), (.80, 14.1, 3.2, "up", 0), (-.62, 14.1, 3.4, "back", 0), (.9, 6, 3.3, "wide", .16)):
    folk("great", rd * math.cos(an), rd * math.sin(an), h, an + (math.pi * .8 if rd < 9 else 0), le, cr)
got, middle, R = [], np.array([5.0, -9.0]), np.random.default_rng(31)
for a in np.arange(-.66, .72, .083):                                   # the first row stands at the edge, points in the cups, crests laid back
    if -.36 < a < .06: continue
    got.append(np.array([23.1 * math.cos(a), 23.1 * math.sin(a)])); folk("cost", *got[-1], R.uniform(3.1, 3.8), a + R.normal(0, .08), .03, "down" if len(got) % 4 else "back")
while len(got) < 80:                                                   # the rest behind it, no two nearer than a crest is wide
    r, a = R.uniform(5.2, 34), R.uniform(.0, .85) if R.random() < .86 else R.uniform(-.66, -.42); q = middle + [r * math.cos(a), r * math.sin(a)]
    if np.linalg.norm(q) > 21.9 or any(np.linalg.norm(q - o) < 1.35 for o in got): continue
    got.append(q); child = R.random() < .16; h = R.uniform(1.7, 2.1) if child else R.uniform(3.1, 3.8); yaw, lean = -math.radians(13) + R.normal(0, .16), .06 + R.normal(0, .04); w = R.random(); folk("cost", *q, h, yaw, lean, "down" if w < .80 else "back" if w < .98 else "up")
J["people"] = [p for p in J["people"] if p[0] not in ("great", "cost")] + out
F.write_text(json.dumps(J, separators=(",", ":"))); print(len(J["people"]), "people")
