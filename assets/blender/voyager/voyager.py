"""Builds the Voyager: five floating parts, three forms, a near and a far mesh.

  blender --background --factory-startup --python-exit-code 1 \
      --python assets/blender/voyager/voyager.py -- OUT.glb

Every plate carries morph targets so one set of weights blends any mix of the
three forms. The blend is a quadratic patch over the form triangle: with
barycentric weights (w, f, r) for water, flight and rest a part sits at

    w^2 W + f^2 F + r^2 R + 2wf Cwf + 2fr Cfr + 2rw Crw

where each C is chosen so the patch passes through the designed half-way form
at the middle of its edge. Water is the base mesh, so the morph weights are
f^2, r^2, 2wf, 2fr and 2rw. The build fails if any blend on any edge, or the
middle of the triangle, makes two parts touch.
"""

import json
import math
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils.bvhtree import BVHTree

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import forms as F  # noqa: E402
import shell  # noqa: E402

PARTS = ("core", "portPetal", "starboardPetal", "upperKeel", "lowerKeel")
PLATES = PARTS[1:]
EDGES = (("water", "flight"), ("flight", "rest"), ("rest", "water"))
TARGETS = ("flight", "rest", "water_flight", "flight_rest", "rest_water")
CORE_RADIUS = 0.6
# (rows, lip samples, body samples) per plate, and cube-sphere divisions for the core
DETAIL = {
    "near": {"portPetal": (96, 5, 20), "starboardPetal": (88, 5, 16), "upperKeel": (52, 3, 10), "lowerKeel": (52, 3, 10), "core": 18},
    "far": {"portPetal": (26, 1, 5), "starboardPetal": (24, 1, 5), "upperKeel": (18, 1, 4), "lowerKeel": (16, 1, 4), "core": 6},
}
# Each plate's band of uv, (v0, v1), which tells the marks on the shell where they are; u runs the full width.
ATLAS = {"portPetal": (0.0, 0.34), "starboardPetal": (0.34, 0.64), "upperKeel": (0.64, 0.80), "lowerKeel": (0.80, 0.94), "core": (0.94, 1.0)}


def mid_params(a, b, part):
    p = shell.lerp_params(F.PLATES[a][part], F.PLATES[b][part], 0.5)
    p.update(F.MID_FIX[(a, b)].get(part, {}))
    return p


def plate_shapes(part, detail):
    """Vertex positions of one plate for the three forms and the three edge controls."""
    rows, lips, body = detail
    shapes = {}
    for form in F.FORMS:
        v, faces, uv, attrs, ring = shell.build(F.PLATES[form][part], rows, lips, body)
        shapes[form] = v
        if form == "water":
            base = (faces, uv, attrs, ring)
    for a, b in EDGES:
        mid, *_ = shell.build(mid_params(a, b, part), rows, lips, body)
        shapes[f"mid_{a}_{b}"] = mid
        shapes[f"{a}_{b}"] = 2.0 * mid - 0.5 * (shapes[a] + shapes[b])
    return shapes, base


def blend(shapes, w, f, r):
    return (
        w * w * shapes["water"] + f * f * shapes["flight"] + r * r * shapes["rest"]
        + 2 * w * f * shapes["water_flight"] + 2 * f * r * shapes["flight_rest"] + 2 * r * w * shapes["rest_water"]
    )


def tris(faces):
    out = []
    for f in faces:
        out.extend([(f[0], f[i], f[i + 1]) for i in range(1, len(f) - 1)])
    return out


def signed_volume(v, faces):
    t = np.array(tris(faces))
    a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]
    return np.sum(np.einsum("ij,ij->i", a, np.cross(b, c))) / 6.0


def check_clearance(near):
    """Minimum gap between every pair of parts along every edge of the form triangle."""
    samples = [(e, t) for e in EDGES for t in np.linspace(0, 1, 13)]
    worst = {}
    failures = []
    for (a, b), t in samples + [(("centre", "centre"), None)]:
        weights = {"water": 0.0, "flight": 0.0, "rest": 0.0}
        if t is None:
            weights = {k: 1 / 3 for k in weights}
        else:
            weights[a], weights[b] = 1 - t, t
        verts = {p: blend(near[p][0], weights["water"], weights["flight"], weights["rest"]) for p in PLATES}
        trees = {p: BVHTree.FromPolygons(verts[p].tolist(), tris(near[p][1][0])) for p in PLATES}
        for i, p in enumerate(PLATES):
            gap = float(np.min(np.linalg.norm(verts[p], axis=1)) - CORE_RADIUS)
            key = ("core", p)
            if gap < worst.get(key, (9, ""))[0]:
                worst[key] = gap, f"{a}-{b} t={t}"
            if gap < 0.01:
                failures.append(f"{p} within {gap:.3f} m of the core at {a}-{b} t={t}")
            for q in PLATES[i + 1:]:
                hit = trees[p].overlap(trees[q])
                sub = verts[p][::2]
                gap = min(trees[q].find_nearest(v.tolist())[3] for v in sub)
                key = (p, q)
                if gap < worst.get(key, (9, ""))[0]:
                    worst[key] = gap, f"{a}-{b} t={t}"
                if hit or gap < 0.008:
                    failures.append(f"{p} crosses {q} at {a}-{b} t={t}")
    return worst, failures


def occlusion(shapes, core, samples=96):
    """How open each vertex of each part lies to the light, cosine weighted, 0 to 1, in each form: (n, 3) per part."""
    k = np.arange(samples) + 0.5
    r, a = np.sqrt(k / samples), k * math.pi * (3 - math.sqrt(5))
    lobe = np.stack([r * np.cos(a), r * np.sin(a), np.sqrt(1 - r * r)], -1)
    out = {p: [] for p in PARTS}
    for form in F.FORMS:
        solid = {"core": core, **{p: (shapes[p][0][form], shapes[p][1][0]) for p in PLATES}}
        verts, faces, base = [], [], 0
        for v, f in solid.values():
            verts.append(v)
            faces += [tuple(int(i) + base for i in t) for t in tris(f)]
            base += len(v)
        tree = BVHTree.FromPolygons(np.concatenate(verts).tolist(), faces)
        for part, (v, f) in solid.items():
            t = np.array(tris(f))
            face = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
            n = np.zeros_like(v)
            for c in range(3):
                np.add.at(n, t[:, c], face)
            n = shell.unit(n)
            side = shell.unit(np.cross(n, np.where(np.abs(n[:, 2:]) < 0.9, [[0.0, 0.0, 1.0]], [[1.0, 0.0, 0.0]])))
            up = np.cross(n, side)
            rays = lobe @ np.stack([side, up, n], 1)
            start = (v + n * 0.012).tolist()
            hit = [sum(tree.ray_cast(o, d, 6.0)[0] is not None for d in ds) for o, ds in zip(start, rays.tolist())]
            out[part].append(1.0 - np.array(hit) / samples)
    return {p: np.stack(o, -1) for p, o in out.items()}


def make_object(name, verts, faces, uv, attrs, light, shapes, material, atlas):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts.tolist(), [], [tuple(f) for f in faces])
    me.validate()
    for poly in me.polygons:
        poly.use_smooth = True
    layer = me.uv_layers.new(name="UVMap")
    v0, v1 = atlas
    loop_uv = []
    for poly in me.polygons:
        ids = [me.loops[i].vertex_index for i in poly.loop_indices]
        us = uv[ids, 0].copy()
        vs = uv[ids, 1].copy()
        real = [k for k, i in enumerate(ids) if not (uv[i, 0] in (0.0, 1.0) and attrs[i, 1] == 0.0)]
        if len(real) < len(ids):  # tip vertex: take the mean v of its neighbours
            vr = vs[real]
            if vr.max() - vr.min() > 0.5:
                vr = np.where(vr < 0.5, vr + 1, vr)
            for k in range(len(ids)):
                if k not in real:
                    vs[k] = vr.mean()
        if vs.max() - vs.min() > 0.5:
            vs = np.where(vs < 0.5, vs + 1, vs)
        loop_uv.extend(zip(us, v0 + (v1 - v0) * vs / 1.0))
    layer.data.foreach_set("uv", np.array(loop_uv, np.float32).ravel())
    col = me.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
    rgba = np.concatenate([attrs[:, :1], light], -1).astype(np.float32)  # lip, then openness on water, in flight, at rest
    col.data.foreach_set("color", rgba.ravel())
    me.color_attributes.active_color = col
    me.materials.append(material)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    if shapes is not None:
        ob.shape_key_add(name="Basis", from_mix=False)
        for target in TARGETS:
            key = ob.shape_key_add(name=target, from_mix=False)
            key.data.foreach_set("co", shapes[target].astype(np.float32).ravel())
    return ob


def material(name, colour, metallic, roughness):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*colour, 1)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    m.use_backface_culling = True
    return m


def engine(v):
    """Blender (x, y, z) is glTF (x, z, -y)."""
    return [round(float(v[0]), 4), round(float(v[2]), 4), round(float(-v[1]), 4)]


def build_all():
    lods = {}
    for lod, detail in DETAIL.items():
        lods[lod] = {p: plate_shapes(p, detail[p]) for p in PLATES}
        for p in PLATES:
            shapes, (faces, uv, attrs, ring) = lods[lod][p]
            if signed_volume(shapes["water"], faces) < 0:
                faces[:] = [tuple(reversed(f)) for f in faces]
    return lods


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    out = Path(argv[0]) if argv else HERE / "voyager.raw.glb"
    bpy.ops.wm.read_factory_settings(use_empty=True)
    lods = build_all()

    worst, failures = check_clearance(lods["near"])
    for (p, q), (gap, where) in sorted(worst.items()):
        print(f"GAP {p:16s} {q:16s} {gap * 1000:7.1f} mm  at {where}")
    if failures:
        print("\n".join(failures[:20]))
        raise SystemExit(f"{len(failures)} blends make parts touch")

    ceramic = material("ceramic", (0.86, 0.87, 0.88), 0.0, 0.32)
    alloy = material("alloy", (0.07, 0.075, 0.085), 1.0, 0.35)
    root = bpy.data.objects.new("voyager", None)
    bpy.context.scene.collection.objects.link(root)
    counts = {}
    pivots = {}
    for lod in DETAIL:
        group = bpy.data.objects.new(lod, None)
        bpy.context.scene.collection.objects.link(group)
        group.parent = root
        cv, cf = shell.quad_sphere(CORE_RADIUS, DETAIL[lod]["core"])
        if signed_volume(cv, cf) < 0:
            cf = [tuple(reversed(f)) for f in cf]
        cuv = np.stack([0.5 + np.arctan2(cv[:, 1], cv[:, 0]) / (2 * np.pi), 0.5 + np.arcsin(np.clip(cv[:, 2] / CORE_RADIUS, -1, 1)) / np.pi], -1)
        cattrs = np.tile([[0.0, 1.0]], (len(cv), 1))
        light = occlusion(lods[lod], (cv, cf), 96 if lod == "near" else 48)
        name = "core" if lod == "near" else "far_core"
        ob = make_object(name, cv, cf, cuv, cattrs, light["core"], None, ceramic, ATLAS["core"])
        ob.parent = group
        counts[f"{lod}/core"] = len(tris(cf))
        for p in PLATES:
            shapes, (faces, uv, attrs, ring) = lods[lod][p]
            name = p if lod == "near" else f"far_{p}"
            ob = make_object(name, shapes["water"], faces, uv, attrs, light[p], shapes, alloy if p == "lowerKeel" else ceramic, ATLAS[p])
            ob.parent = group
            counts[f"{lod}/{p}"] = len(tris(faces))
            if lod == "near":
                centre = {k: (v.min(0) + v.max(0)) / 2 for k, v in shapes.items()}
                pivots[p] = {form: engine(centre[form]) for form in F.FORMS}
                for a, b in EDGES:  # patch controls, so the pivot blends exactly like the mesh
                    pivots[p][f"{a}_{b}"] = engine(2 * centre[f"mid_{a}_{b}"] - 0.5 * (centre[a] + centre[b]))
    totals = {lod: sum(c for k, c in counts.items() if k.startswith(lod)) for lod in DETAIL}
    root["voyager"] = json.dumps({"targets": TARGETS, "forms": F.FORMS, "pivots": pivots, "coreRadius": CORE_RADIUS, "triangles": totals})

    for ob in bpy.context.scene.objects:
        ob.select_set(True)
    out.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(out),
        export_format="GLB",
        export_yup=True,
        export_apply=False,
        export_texcoords=True,
        export_normals=True,
        export_vertex_color="ACTIVE",
        export_all_vertex_colors=False,
        export_extras=True,
        export_morph=True,
        export_morph_normal=False,
        export_morph_tangent=False,
        export_animations=False,
        export_materials="EXPORT",
        export_image_format="NONE",
    )
    for k, c in counts.items():
        print(f"TRIS {k} {c}")
    print(f"MODEL voyager near={totals['near']} far={totals['far']} -> {out}")


if __name__ == "__main__":
    main()
