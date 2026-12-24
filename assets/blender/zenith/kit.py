"""Packs the near kit for the browser: what stands within reach of the eye, from its glb files.

    python assets/blender/zenith/kit.py <kit folder> <public/zenith>

kit.bin.gz holds arrays end to end; kit.json says where each lies: for a part its box and, for each matter in it, corners
(three shares of the box and one empty), normals, shade (COLOR_0; the fourth is 1 on a mouth's fingers, which swing) and triangles, and its base colour.
bone.webp is the bone's surface, a tile of four metres: its tilt in red and green, how light it is in blue.
harps.webp and bunches: see bunch.py.
Axes as in the glb: y up.
"""
import gzip, json, struct, sys
from pathlib import Path
import numpy as np
from PIL import Image
from bunch import bunches

SRC, OUT = map(Path, sys.argv[1:3])
POSES = ("back", "wide", "up", "down", "fwd", "hang")
PARTS = [f"person_{p}{l}" for p in POSES for l in ("", "_mid", "_far")] + ["edge_a", "edge_b", "edge_c", "edge_far", "terrace_15", "terrace_24", "mouth_open_far", "mouth_closed_far", "mouth_open", "mouth_closed", "mouth_root", "lamp", "lamp_carried", "craft", "walk_end", "harp_small", "harp_middle", "harp_large", "water_fall", "web_small", "web_middle", "web_large", "bone_mend"]
KIND = {5120: "i1", 5121: "u1", 5122: "<i2", 5123: "<u2", 5125: "<u4", 5126: "<f4"}; WIDE = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}
table, blobs, at = {}, [], 0
def put(a):
    global at
    b = np.ascontiguousarray(a).tobytes(); b += b"\0" * (-len(b) % 4); here = [at, int(a.size)]; blobs.append(b); at += len(b); return here
def node(n):
    if "matrix" in n: return np.array(n["matrix"], float).reshape(4, 4).T
    M = np.eye(4); x, y, z, w = n.get("rotation", (0, 0, 0, 1)); s = n.get("scale", (1, 1, 1))
    M[:3, :3] = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]) * s; M[:3, 3] = n.get("translation", (0, 0, 0)); return M
def read(name):
    raw = (SRC / f"{name}.glb").read_bytes(); n = struct.unpack("<I", raw[12:16])[0]; J = json.loads(raw[20:20 + n]); B = raw[20 + n + 8:]; got, base = {}, {}
    def acc(i):
        a = J["accessors"][i]; v = J["bufferViews"][a["bufferView"]]; k = np.dtype(KIND[a["componentType"]]); w = WIDE[a["type"]]; step = v.get("byteStride", k.itemsize * w); o = v.get("byteOffset", 0) + a.get("byteOffset", 0)
        x = np.frombuffer(B, np.uint8, count=(a["count"] - 1) * step + k.itemsize * w, offset=o); x = np.lib.stride_tricks.as_strided(x, (a["count"], k.itemsize * w), (step, 1)); return np.frombuffer(x.tobytes(), k).reshape(a["count"], w), bool(a.get("normalized"))
    def walk(i, M):
        nd = J["nodes"][i]; M = M @ node(nd)
        if "mesh" in nd:
            for p in J["meshes"][nd["mesh"]]["primitives"]:
                V = acc(p["attributes"]["POSITION"])[0].astype(float) @ M[:3, :3].T + M[:3, 3]; N = acc(p["attributes"]["NORMAL"])[0].astype(float) @ np.linalg.inv(M[:3, :3]); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
                C = np.ones((len(V), 4))
                if "COLOR_0" in p["attributes"]: c, norm = acc(p["attributes"]["COLOR_0"]); C[:, :c.shape[1]] = c / np.iinfo(c.dtype).max if norm else c
                C[:, 3] = nd.get('name', '').startswith('finger')
                T = acc(p["indices"])[0].reshape(-1, 3).astype(np.int64); m = J["materials"][p["material"]]["name"] if "material" in p else "bone"; base[m] = J['materials'][p['material']].get('pbrMetallicRoughness', {}).get('baseColorFactor', [1, 1, 1, 1])[:3] if 'material' in p else [1, 1, 1]; got.setdefault(m, []).append((V, N, C, T))
        for c in nd.get("children", ()): walk(c, M)
    for r in J["scenes"][J.get("scene", 0)]["nodes"]: walk(r, np.eye(4))
    out = {}
    for m, ps in got.items(): s = np.cumsum([0] + [len(p[0]) for p in ps]); out[m] = [np.concatenate([p[k] for p in ps]) for k in range(3)] + [np.concatenate([p[3] + o for p, o in zip(ps, s)]), base[m]]
    return out
def joined(P, into):
    """Matters that nobody can tell apart from where this is seen, drawn as one: their own colours go into the shade."""
    out = {}
    for m, p in P.items(): out.setdefault(into.get(m, m), []).append(p)
    for m, ps in out.items():
        base = np.maximum(np.max([p[4] for p in ps], 0), 1e-3); s = np.cumsum([0] + [len(p[0]) for p in ps])
        out[m] = [np.concatenate([p[k] for p in ps]) for k in (0, 1)] + [np.concatenate([np.column_stack([p[2][:, :3] * (np.array(p[4]) / base), p[2][:, 3]]) for p in ps]), np.concatenate([p[3] + o for p, o in zip(ps, s)]), base.tolist()]
    return out
def thinned(P, cell):
    """All corners in one cell become their mean: enough of a shape for a thing under forty pixels tall."""
    out = {}
    for m, (V, N, C, T, B) in P.items():
        _, i = np.unique(np.floor(V / cell), axis=0, return_inverse=True); i = i.ravel(); n = np.bincount(i); mean = lambda a: np.column_stack([np.bincount(i, a[:, k]) / n for k in range(a.shape[1])])
        T = i[T]; T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]; T = T[np.unique(np.sort(T, 1), axis=0, return_index=True)[1]]; W = mean(N); out[m] = [mean(V), W / np.maximum(np.linalg.norm(W, axis=1, keepdims=True), 1e-6), mean(C), T, B]
    return out
IRON = dict.fromkeys(("worn", "cut", "cord", "vein", "tar"), "iron"); PLANT = {"stem": "thread", "seed": "thread"}
info = {}
# Of a garden shelf only its felt: the harps hang where the world wants them.
FELT = {"felt": "shelf", "felt_far": "shelf_far"}; THIN = {"mouth_open_thin": "mouth_open_far", "mouth_closed_thin": "mouth_closed_far"}
for name in PARTS + list(FELT) + list(THIN):
    if name in FELT: P = {"felt": read(FELT[name])["felt"]}
    elif name in THIN: P = thinned(joined(read(THIN[name]), IRON), 19.0)
    else: P = read(name)
    if name.startswith("mouth") and name.endswith("_far"): P = joined(P, IRON)
    elif name.startswith("harp"): P = joined(P, PLANT)
    elif name.startswith("person") and name.count("_") > 1: P = joined(P, {"body": "fin"})
    if name == "mouth_root": P = joined(P, IRON)
    lo = np.min([p[0].min(0) for p in P.values()], 0) - .01; hi = np.max([p[0].max(0) for p in P.values()], 0) + .01; tris = 0
    info[name] = {"box": [np.round(lo, 4).tolist(), np.round(hi, 4).tolist()], "matter": {}}
    for m, (V, N, C, T, B) in P.items():
        tris += len(T); wide = len(V) >= 65536
        info[name]["matter"][m] = [put(np.column_stack([(V - lo) / (hi - lo) * 65535 + .5, np.zeros(len(V))]).astype("<u2")), put(np.column_stack([np.round(N * 127), np.zeros(len(V))]).astype("i1")), put(np.clip(np.round(C * 255), 0, 255).astype("u1")), put(T.astype("<u4" if wide else "<u2").ravel()), wide, [round(float(b), 4) for b in B]]
    print(name, tris, list(P))
n, c = (np.asarray(Image.open(SRC / f"bone_{k}.png").convert("RGB")) for k in ("normal", "color")); Image.fromarray(np.dstack([n[..., :2], c.mean(-1).astype("u1")])).save(OUT / "bone.webp", quality=90, method=6); print("bone", (OUT / "bone.webp").stat().st_size, "mean", c.mean((0, 1)))
strung, sheet = bunches(read); sheet.save(OUT / "harps.webp", quality=88, method=6); print("harps", (OUT / "harps.webp").stat().st_size)
raw = b"".join(blobs); gz = gzip.compress(raw, 9, mtime=0); (OUT / "kit.bin.gz").write_bytes(gz); (OUT / "kit.json").write_text(json.dumps({"parts": info, "bunches": strung}, separators=(",", ":"))); print("raw", len(raw), "gz", len(gz))
