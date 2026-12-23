"""A small GLB writer for surface-library modules.

Each Blender mesh object becomes one node with one primitive carrying:
  POSITION, NORMAL, TEXCOORD_0   engine axes (Blender x, y, z -> x, z, -y), metres
  _KIND   float   the surface library's aKind (face attribute "kind", default 0)
  _EDGE   vec2    baked worn edge (x, 0..1) and cavity (y, 0..1), from curvature
The node's extras hold the object's custom properties (feature box, role).
Blender's own exporter is not used so that the attribute names and the vertex split are exact.
"""

import json
import struct

import bmesh
import bpy
import numpy as np


def _curvature(obj, blur=2):
    """Per-vertex convexity from the evaluated mesh: worn where it bulges, cavity where it folds in."""
    me = obj.data
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.verts.ensure_lookup_table()
    n = len(bm.verts)
    curv = np.zeros(n)
    for v in bm.verts:
        if not v.link_edges:
            continue
        acc = 0.0
        for e in v.link_edges:
            o = e.other_vert(v)
            d = o.co - v.co
            L = d.length
            if L < 1e-6:
                continue
            acc += v.normal.dot(d) / L
        curv[v.index] = acc / len(v.link_edges)
    nbr = [[e.other_vert(v).index for e in v.link_edges] for v in bm.verts]
    for _ in range(blur):
        nxt = curv.copy()
        for i, ns in enumerate(nbr):
            if ns:
                nxt[i] = 0.5 * curv[i] + 0.5 * np.mean(curv[ns])
        curv = nxt
    bm.free()
    wear = np.clip(-curv * 2.2, 0.0, 1.0)
    cav = np.clip(curv * 2.2, 0.0, 1.0)
    return np.stack([wear, cav], axis=1)


def _evaluated(obj, sharp_angle):
    dg = bpy.context.evaluated_depsgraph_get()
    ev = obj.evaluated_get(dg)
    me = bpy.data.meshes.new_from_object(ev, preserve_all_data_layers=True, depsgraph=dg)
    tmp = bpy.data.objects.new(obj.name + "_eval", me)
    bpy.context.scene.collection.objects.link(tmp)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bm.to_mesh(me)
    bm.free()
    me.set_sharp_from_angle(angle=sharp_angle)
    return tmp


def mesh_arrays(obj, sharp_angle=0.6):
    tmp = _evaluated(obj, sharp_angle)
    me = tmp.data
    edge = _curvature(tmp)
    nl = len(me.loops)
    co = np.zeros(len(me.vertices) * 3)
    me.vertices.foreach_get("co", co)
    co = co.reshape(-1, 3)
    lv = np.zeros(nl, dtype=np.int64)
    me.loops.foreach_get("vertex_index", lv)
    cn = np.zeros(nl * 3)
    me.corner_normals.foreach_get("vector", cn)
    cn = cn.reshape(-1, 3)
    uv = np.full((nl, 2), 0.5)
    if me.uv_layers:
        a = np.zeros(nl * 2)
        me.uv_layers[0].data.foreach_get("uv", a)
        uv = a.reshape(-1, 2)
    kind_face = np.full(len(me.polygons), float(obj.get("kind", 0)))
    if "kind" in me.attributes:
        me.attributes["kind"].data.foreach_get("value", kind_face)
    loop_face = np.zeros(nl, dtype=np.int64)
    for p in me.polygons:
        loop_face[p.loop_start : p.loop_start + p.loop_total] = p.index
    kind = kind_face[loop_face]
    # Split by everything that differs per corner, then index.
    key = np.concatenate([lv[:, None], np.round(cn * 1000), np.round(uv * 1e4), kind[:, None]], axis=1)
    uniq, first, inverse = np.unique(key, axis=0, return_index=True, return_inverse=True)
    inverse = inverse.reshape(-1)
    mw = np.array(obj.matrix_world)
    pos = co[lv[first]] @ mw[:3, :3].T + mw[:3, 3]
    nrm = cn[first] @ np.linalg.inv(mw[:3, :3])
    nrm /= np.maximum(np.linalg.norm(nrm, axis=1, keepdims=True), 1e-9)
    out = {
        "position": np.stack([pos[:, 0], pos[:, 2], -pos[:, 1]], axis=1).astype(np.float32),
        "normal": np.stack([nrm[:, 0], nrm[:, 2], -nrm[:, 1]], axis=1).astype(np.float32),
        # Written as the engine reads them (the trim sheet's v, unflipped).
        "uv": uv[first].astype(np.float32),
        "kind": kind[first].astype(np.float32),
        "edge": edge[lv[first]].astype(np.float32),
        "index": inverse.astype(np.uint32),
    }
    bpy.data.objects.remove(tmp)
    bpy.data.meshes.remove(me)
    return out


def merged(objs):
    parts = [mesh_arrays(o, o.get("sharp", 0.6)) for o in objs]
    out = {k: np.concatenate([p[k] for p in parts]) for k in ("position", "normal", "uv", "kind", "edge")}
    base = np.cumsum([0] + [len(p["position"]) for p in parts[:-1]])
    out["index"] = np.concatenate([p["index"] + b for p, b in zip(parts, base)]).astype(np.uint32)
    return out


def write(path, nodes_in, extras=None):
    """nodes_in: {node name: (list of Blender mesh objects, extras dict)}. Returns triangle counts per node."""
    blob = bytearray()
    views, accessors, meshes, nodes = [], [], [], []
    counts = {}

    def add(arr, target, comp, typ, minmax=False):
        nonlocal blob
        while len(blob) % 4:
            blob += b"\0"
        data = arr.tobytes()
        views.append({"buffer": 0, "byteOffset": len(blob), "byteLength": len(data), **({"target": target} if target else {})})
        blob += data
        acc = {"bufferView": len(views) - 1, "componentType": comp, "count": int(arr.shape[0]), "type": typ}
        if minmax:
            acc["min"] = arr.min(axis=0).tolist()
            acc["max"] = arr.max(axis=0).tolist()
        accessors.append(acc)
        return len(accessors) - 1

    for name, (objs, props) in nodes_in.items():
        a = merged(objs)
        attrs = {
            "POSITION": add(a["position"], 34962, 5126, "VEC3", True),
            "NORMAL": add(a["normal"], 34962, 5126, "VEC3"),
            "TEXCOORD_0": add(a["uv"], 34962, 5126, "VEC2"),
            "_KIND": add(a["kind"].reshape(-1, 1), 34962, 5126, "SCALAR"),
            "_EDGE": add(a["edge"], 34962, 5126, "VEC2"),
        }
        idx = add(a["index"].reshape(-1, 1), 34963, 5125, "SCALAR")
        meshes.append({"name": name, "primitives": [{"attributes": attrs, "indices": idx}]})
        nodes.append({"name": name, "mesh": len(meshes) - 1, **({"extras": props} if props else {})})
        counts[name] = int(a["index"].shape[0] // 3)

    while len(blob) % 4:
        blob += b"\0"
    gltf = {
        "asset": {"version": "2.0", "generator": "meridian modules"},
        "scene": 0,
        "scenes": [{"nodes": list(range(len(nodes))), **({"extras": extras} if extras else {})}],
        "nodes": nodes,
        "meshes": meshes,
        "accessors": accessors,
        "bufferViews": views,
        "buffers": [{"byteLength": len(blob)}],
    }
    js = json.dumps(gltf, separators=(",", ":")).encode()
    while len(js) % 4:
        js += b" "
    with open(path, "wb") as f:
        f.write(struct.pack("<III", 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(blob)))
        f.write(struct.pack("<II", len(js), 0x4E4F534A))
        f.write(js)
        f.write(struct.pack("<II", len(blob), 0x004E4942))
        f.write(blob)
    return counts
