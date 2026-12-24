"""World IV's near kit for the browser: every part of the design's folder in one small file.

    python assets/blender/archive/kit.py <kit folder> <public/archive>

Reads whatever <name>.glb and <name>_far.glb the folder holds, so a new version of a part needs nothing here but another run.
Writes kit.bin.gz (for each part its corners, 20 bytes each, then its triangles) and kit.json (what they are, the materials
by name, the box each part fills, and for what a body can meet a few plain solids).
"""
import gzip, json, struct, sys
from pathlib import Path
import numpy as np

src, out = map(Path, sys.argv[1:3])
KIND = {5120: "i1", 5121: "u1", 5122: "<i2", 5123: "<u2", 5125: "<u4", 5126: "<f4"}
WIDE = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}
CELL = {"block": 6.0, "tear": 7.5, "ledge": 3.0, "span": 0}          # metres a voxel of a part's solids; 0 is one box


def read(path):
    raw = path.read_bytes(); n = struct.unpack("<I", raw[12:16])[0]; head = json.loads(raw[20:20 + n]); body = raw[28 + n:]
    def take(i):
        a = head["accessors"][i]; v = head["bufferViews"][a["bufferView"]]; w = WIDE[a["type"]]; k = np.dtype(KIND[a["componentType"]]); o = v.get("byteOffset", 0) + a.get("byteOffset", 0); step = v.get("byteStride", k.itemsize * w)
        flat = np.ndarray((a["count"], w), k, body, o, (step, k.itemsize)).astype(float)
        return flat / np.iinfo(k).max if a.get("normalized") else flat
    for m in head["meshes"]:
        for p in m["primitives"]:
            at = p["attributes"]; n = head["accessors"][at["POSITION"]]["count"]; get = lambda k, w: take(at[k])[:, :w] if k in at else np.zeros((n, w))
            uv = get("TEXCOORD_0", 2); uv[:, 1] = 1 - uv[:, 1]
            if "_FLOW" in at and head["materials"][p["material"]]["name"].startswith("skin"): uv = np.column_stack([get("_FLOW", 1), get("_RIDGE", 1)])
            yield head["materials"][p["material"]]["name"].split(".")[0], get("POSITION", 3), get("NORMAL", 3), uv, get("_RND", 1), get("COLOR_0", 3), take(p["indices"])[:, 0].astype(np.int64)


def solids(P, T, cell):
    """What stands in a cell of the part's own space, filled where walls close round it, joined into as few boxes as a greedy hand finds."""
    lo, hi = P.min(0), P.max(0)
    if not cell: return [[*((lo + hi) / 2), *(hi - lo)]]
    n = np.maximum(np.ceil((hi - lo) / cell).astype(int), 1); step = (hi - lo) / n; full = np.zeros(n, bool)
    a, b, c = (P[T[:, k]] for k in range(3)); u = np.concatenate([np.arange(17) / 16]); s, t = (q[(np.add.outer(u, u) <= 1.0001)] for q in np.meshgrid(u, u, indexing="ij"))
    for i, j in zip(s, t): q = a + (b - a) * i + (c - a) * j; full[tuple(np.clip(((q - lo) / step).astype(int), 0, n - 1).T)] = True
    for y in range(n[1]):                                                   # a room is solid: closed on both sides along both ways
        f = full[:, y]; f |= (np.maximum.accumulate(f, 0) & np.maximum.accumulate(f[::-1], 0)[::-1] & np.maximum.accumulate(f, 1) & np.maximum.accumulate(f[:, ::-1], 1)[:, ::-1])
    out = []; left = full.copy()
    while left.any():
        i = np.array(np.argwhere(left)[0]); e = i + 1
        for ax in (1, 0, 2):
            while e[ax] < n[ax]:
                s = [slice(i[k], e[k]) for k in range(3)]; s[ax] = slice(e[ax], e[ax] + 1)
                if not left[tuple(s)].all(): break
                e[ax] += 1
        left[tuple(slice(i[k], e[k]) for k in range(3))] = False; out.append([*(lo + (i + e) / 2 * step), *((e - i) * step)])
    return out


VERT = np.dtype([("p", "<u2", 3), ("m", "u1"), ("r", "u1"), ("n", "i1", 4), ("uv", "<u2", 2), ("c", "u1", 4)])
names, parts, blobs = [], [], []
for path in sorted(src.glob("*.glb")):
    rows, tris, base = [], [], 0
    for mat, P, N, UV, RND, C, I in read(path):
        if mat not in names: names.append(mat)
        r = [np.full((len(P), 1), names.index(mat)), P, N, UV, RND, C]; rows.append(np.column_stack(r)); tris.append(I.reshape(-1, 3) + base); base += len(P)
    V, T = np.concatenate(rows), np.concatenate(tris); P, UV = V[:, 1:4], V[:, 7:9]; lo, step = P.min(0), np.maximum(np.ptp(P, 0), 1e-3) / 65535; ulo, ustep = UV.min(0), np.maximum(np.ptp(UV, 0), 1e-3) / 65535
    q = np.zeros(len(V), VERT); q["p"] = np.round((P - lo) / step); q["m"] = V[:, 0]; q["r"] = np.round(np.clip(V[:, 9] % 1.0001, 0, 1) * 255); q["n"][:, :3] = np.round(V[:, 4:7] * 127); q["uv"] = np.round((UV - ulo) / ustep); q["c"][:, :3] = np.round(np.cbrt(np.clip(V[:, 10:13], 0, 1)) * 255)
    kind = path.stem.split("_")[0]; part = {"name": path.stem, "verts": len(q), "tris": len(T), "min": lo.tolist(), "step": step.tolist(), "uvMin": ulo.tolist(), "uvStep": ustep.tolist()}
    assert len(q) < 65536, path.stem
    if kind in CELL and not path.stem.endswith("_far"): part["solids"] = [[round(float(v), 2) for v in s] for s in solids(P, T, CELL[kind])]
    parts.append(part); blobs += [q.tobytes(), T.astype("<u2").tobytes(), b"\0" * (-len(T) * 6 % 4)]
raw = b"".join(blobs); (out / "kit.bin.gz").write_bytes(gzip.compress(raw, 9, mtime=0)); (out / "kit.json").write_text(json.dumps({"matter": names, "parts": parts}, separators=(",", ":")))
print(len(parts), "parts", names, "raw", len(raw), "packed", (out / "kit.bin.gz").stat().st_size, "json", (out / "kit.json").stat().st_size); print({p["name"]: len(p["solids"]) for p in parts if "solids" in p})
