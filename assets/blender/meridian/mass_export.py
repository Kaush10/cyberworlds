"""Plain shapes of World I's harbour, from the design massing, for the engine to light until the harbour and ring land.

    blender --background --factory-startup --python-exit-code 1 --python mass_export.py -- <mass.py> <out folder>

Runs the massing's geometry without the ring (rim, glass, mullions), then writes mass.glb (one mesh per material, y up, so its axes are the engine's) and
mass.json (the lamps: x, y, z in engine axes, radius, lit).
"""
import json, sys
from pathlib import Path
import bmesh
import bpy

src, out = sys.argv[sys.argv.index("--") + 1:][:2]
code = Path(src).read_text()
code = code[: code.index("def lamps():")]
# The ring's own parts come from the ring's bake: keep them apart so the engine can leave them out.
mullion = 'emit("iron", c, [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (0, 3, 2, 1), (4, 5, 6, 7)])\nn = 420'
assert mullion in code
code = code.replace(mullion, mullion.replace('"iron"', '"mullion"'))
sys.argv = [sys.argv[0], "--", "out=unused"]
env = {"__file__": src, "__name__": "mass"}
exec(compile(code, src, "exec"), env)
for o in list(bpy.context.scene.objects):
    if o.name.split(".")[0] in ("sea", "rim", "lens", "edge", "mullion"):
        bpy.data.objects.remove(o)
# The massing is drawn without care for which way its faces turn; the engine draws front faces only.
for o in bpy.context.scene.objects:
    if o.type == "MESH":
        bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
Path(out).mkdir(parents=True, exist_ok=True)
bpy.ops.export_scene.gltf(filepath=str(Path(out) / "mass.glb"), export_format="GLB", export_yup=True, export_normals=True, export_texcoords=False, export_materials="PLACEHOLDER")
lamps = [[round(p[0], 2), round(p[2], 2), round(-p[1], 2), round(r, 2), 1 if on else 0] for p, r, on in env["LAMPS"]]
(Path(out) / "mass.json").write_text(json.dumps({"lamps": lamps}))
print("DONE", len(lamps))
