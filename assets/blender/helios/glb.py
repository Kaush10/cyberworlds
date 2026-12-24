"""The smallest GLB writer that serves: a node, a mesh, a primitive for each material; positions, normals, uv, index."""
import json
import struct

import numpy as np


def write_glb(path, prims, name="kit"):
    """prims: (material name, V, N, UV, index) or with a dict of further float attributes after it; engine axes, metres"""
    blob, views, acc, out = bytearray(), [], [], []

    def add(a, comp, kind, target):
        while len(blob) % 4:
            blob.append(0)
        views.append(dict(buffer=0, byteOffset=len(blob), byteLength=a.nbytes, target=target))
        blob.extend(a.tobytes())
        entry = dict(bufferView=len(views) - 1, componentType=comp, count=len(a), type=kind)
        if kind == "VEC3":
            entry.update(min=a.min(0).tolist(), max=a.max(0).tolist())
        acc.append(entry)
        return len(acc) - 1

    for m, (_, V, N, U, I, *more) in enumerate(prims):
        f = lambda a: np.ascontiguousarray(a, "<f4")
        attributes = dict(POSITION=add(f(V), 5126, "VEC3", 34962), NORMAL=add(f(N), 5126, "VEC3", 34962), TEXCOORD_0=add(f(U), 5126, "VEC2", 34962))
        for key, a in (more[0] if more else {}).items():
            attributes[key] = add(f(a), 5126, f"VEC{a.shape[1]}", 34962)
        out.append(dict(attributes=attributes, indices=add(np.ascontiguousarray(I, "<u4"), 5125, "SCALAR", 34963), material=m))
    doc = dict(asset=dict(version="2.0"), scene=0, scenes=[dict(nodes=[0])], nodes=[dict(mesh=0, name=name)], meshes=[dict(name=name, primitives=out)],
               materials=[dict(name=p[0]) for p in prims], buffers=[dict(byteLength=len(blob))], bufferViews=views, accessors=acc)
    text = json.dumps(doc, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    blob.extend(b"\0" * (-len(blob) % 4))
    with open(path, "wb") as f:
        f.write(struct.pack("<4sII", b"glTF", 2, 28 + len(text) + len(blob)) + struct.pack("<I4s", len(text), b"JSON") + text + struct.pack("<I4s", len(blob), b"BIN\0") + blob)
