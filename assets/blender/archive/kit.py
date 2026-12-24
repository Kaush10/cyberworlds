"""World IV's near kit for the browser: every part of the design's folder in one small file.

    python assets/blender/archive/kit.py <kit folder> <public/archive>

Reads whatever <name>.glb and <name>_far.glb the folder holds, and makes a <name>_speck itself for what stands a mile off, so a new version of a part needs nothing here but another run.
Writes kit.bin.gz (for each part its corners, 20 bytes each, then its triangles) and kit.json (what they are, the materials
by name, the box each part fills, and for what a body can meet a few plain solids).
"""
import gzip, json, struct, sys
from pathlib import Path
import numpy as np

src, out = map(Path, sys.argv[1:3])
KIND = {5120: "i1", 5121: "u1", 5122: "<i2", 5123: "<u2", 5125: "<u4", 5126: "<f4"}
WIDE = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}
# What the whole part of _KIND stands for, as the design's kit.md lists it.
IS = "low home foot rust dark near wallb saltiron saltstone skin2 weed leaf skin water archive dead slot gill lampw lamp2 red cell".split()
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
            k = get("_KIND", 1)[:, 0] + .001; kind = np.floor(k).astype(int); own = np.clip((k - kind) / .9, 0, 1)[:, None]; skin = kind == IS.index("skin")
            uv[skin] = np.column_stack([get("_FLOW", 1), get("_RIDGE", 1)])[skin]
            yield kind, get("POSITION", 3), get("NORMAL", 3), uv, own, get("COLOR_0", 3), take(p["indices"])[:, 0].astype(np.int64)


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


def nearer(P, UV, key, T, over=420.0):
    """The design throws each closed shape kilometres along the pattern so that no two look alike; packed so wide, a step would be centimetres. Each comes back by whole hundreds of cells."""
    _, at = np.unique(np.round(np.column_stack([P * 1e3, key]), 0), axis=0, return_inverse=True); at = at.ravel(); one = np.arange(at.max() + 1); E = np.concatenate([at[T[:, [0, 1]]], at[T[:, [1, 2]]]])
    while True:
        low = np.minimum(one[E[:, 0]], one[E[:, 1]]); new = one.copy(); np.minimum.at(new, E[:, 0], low); np.minimum.at(new, E[:, 1], low); new = new[new]
        if (new == one).all(): break
        one = new
    g = one[at]; least = np.full((len(one), 2), np.inf); np.minimum.at(least, g, UV); return UV - np.floor(least[g] / over) * over


def blocky(V, T, storeys=7):
    """A house a mile off: its bulk in a few closed blocks one on the other, in the matter most of its walls and most of its roofs have, the same rooms on them."""
    P, N = V[:, 1:4], V[:, 4:7]; a, b, c = (P[T[:, k]] for k in range(3)); area = np.linalg.norm(np.cross(b - a, c - a), axis=1); up = N[T[:, 0], 1]; kind = V[T[:, 0], 0].astype(int)
    most = lambda on: float(np.argmax(np.bincount(kind[on], area[on], len(IS)))); walls, roofs = most(np.abs(up) < .5), most(up > .5); rows, tris = [], []
    lo, hi = P.min(0), P.max(0); high = (hi[1] - lo[1]) / storeys; S = np.array(solids(P, T, 3.0)); stack = []
    for k in range(storeys):                                                # each storey's bulk, without what sticks out of it; two alike are one
        y0, y1 = lo[1] + k * high, lo[1] + (k + 1) * high; on = S[(S[:, 1] - S[:, 4] / 2 < y1 - .1) & (S[:, 1] + S[:, 4] / 2 > y0 + .1)]
        if not len(on): continue
        m = on[:, 3] * on[:, 5]; far = lambda ax, way: (lambda e, o: e[o][np.searchsorted(np.cumsum(m[o]), m.sum() * .93)] * way)(*(lambda e: (e, np.argsort(e)))(way * on[:, ax] + on[:, ax + 3] / 2))
        box = [far(0, -1), far(0, 1), far(2, -1), far(2, 1)]
        if stack and np.abs(np.subtract(stack[-1][0], box)).max() < 3.0: stack[-1][2] = y1
        else: stack.append([box, y0, y1])
    for x, y, z, w, h, d in [[(b[0] + b[1]) / 2, (y0 + y1) / 2, (b[2] + b[3]) / 2, b[1] - b[0], y1 - y0, b[3] - b[2]] for b, y0, y1 in stack]:
        mid, half = np.array([x, y, z]), np.array([w, h, d]) / 2
        for ax, way in ((0, 1), (0, -1), (1, 1), (2, 1), (2, -1)):
            u, v = ((2, 1), (0, 2), (0, 1))[ax]; n = np.zeros(3); n[ax] = way; q = np.repeat((mid + n * half)[None], 4, 0); q[:, u] += np.array([-1, 1, 1, -1]) * half[u]; q[:, v] += np.array([-1, -1, 1, 1]) * half[v]
            tri = np.array([[0, 1, 2], [0, 2, 3]]); tri = tri if np.dot(np.cross(q[1] - q[0], q[2] - q[0]), n) > 0 else tri[:, ::-1]
            tris.append(tri + 4 * len(rows)); rows.append(np.column_stack([np.full(4, roofs if ax == 1 else walls), q, np.repeat(n[None], 4, 0), q[:, [u, v]], np.full((4, 1), .5), np.zeros((4, 3))]))
    return np.concatenate(rows), np.concatenate(tris)


def gathered(V, T, cell=6.5):
    """A torn end far off: corners that lie together and face one way are one corner, and what has shrunk to nothing goes."""
    key = np.column_stack([np.floor(V[:, 1:4] / cell), np.round(V[:, 4:7] * .8), V[:, 0]]); _, first, at = np.unique(key, axis=0, return_index=True, return_inverse=True)
    t = at.ravel()[T]; W = V[first]; a, b, c = (W[t[:, k], 1:4] for k in range(3)); t = t[np.linalg.norm(np.cross(b - a, c - a), axis=1) > .4]; t = np.unique(t, axis=0); used, back = np.unique(t, return_inverse=True)
    return W[used], back.reshape(-1, 3)


VERT = np.dtype([("p", "<u2", 3), ("m", "u1"), ("r", "u1"), ("n", "i1", 4), ("uv", "<u2", 2), ("c", "u1", 4)])
names, parts, blobs = IS, [], []
def pack(name, V, T):
    P, UV = V[:, 1:4], V[:, 7:9]; lo, step = P.min(0), np.maximum(np.ptp(P, 0), 1e-3) / 65535; ulo, ustep = UV.min(0), np.maximum(np.ptp(UV, 0), 1e-3) / 65535
    q = np.zeros(len(V), VERT); q["p"] = np.round((P - lo) / step); q["m"] = V[:, 0]; q["r"] = np.round(np.clip(V[:, 9] % 1.0001, 0, 1) * 255); q["n"][:, :3] = np.round(V[:, 4:7] * 127); q["uv"] = np.round((UV - ulo) / ustep); q["c"][:, :3] = np.round(np.cbrt(np.clip(V[:, 10:13], 0, 1)) * 255)
    kind = name.split("_")[0]; part = {"name": name, "verts": len(q), "tris": len(T), "min": lo.tolist(), "step": step.tolist(), "uvMin": ulo.tolist(), "uvStep": ustep.tolist()}
    assert len(q) < 65536, name
    if kind in CELL and not name.endswith(("_far", "_speck")): part["solids"] = [[round(float(v), 2) for v in s] for s in solids(P, T, CELL[kind])]
    parts.append(part); blobs.extend([q.tobytes(), T.astype("<u2").tobytes(), b"\0" * (-len(T) * 6 % 4)])


for path in sorted(src.glob("*.glb")):
    rows, tris, base = [], [], 0
    for kind, P, N, UV, RND, C, I in read(path):
        rows.append(np.column_stack([kind, P, N, UV, RND, C])); tris.append(I.reshape(-1, 3) + base); base += len(P)
    V, T = np.concatenate(rows), np.concatenate(tris); V[:, 7:9] = nearer(V[:, 1:4], V[:, 7:9], V[:, [0, 9]] * 1e3, T); pack(path.stem, V, T)
    if path.stem.startswith("block") and not path.stem.endswith("_far"): pack(path.stem + "_speck", *blocky(V, T))
    if path.stem.startswith("tear") and path.stem.endswith("_far"): pack(path.stem.replace("_far", "_speck"), *gathered(V, T))
raw = b"".join(blobs); (out / "kit.bin.gz").write_bytes(gzip.compress(raw, 9, mtime=0)); (out / "kit.json").write_text(json.dumps({"matter": names, "parts": parts}, separators=(",", ":")))
print(len(parts), "parts", names, "raw", len(raw), "packed", (out / "kit.bin.gz").stat().st_size, "json", (out / "kit.json").stat().st_size); print({p["name"]: len(p["solids"]) for p in parts if "solids" in p})
