"""Packs World III for the browser: what shapes.py and light.py left in the work folder becomes two files.

    python assets/blender/zenith/pack.py <work folder> <public/zenith>

world.bin.gz holds arrays end to end; world.json says where each lies and carries the lists. Places are in the design's
axes (z up from the cloud) and turned in the shader. Light is the cube root of its share of a ceiling: 4 in the sunset, 0.8 at dusk.
"""
import gzip, json, sys
from pathlib import Path
import numpy as np

work, out = map(Path, sys.argv[1:3]); S = np.load(work / "shapes.npz"); I = json.loads((work / "shapes.json").read_text())
L = {h: {**np.load(work / f"light-{h}.npz"), **{"far-" + k: v for k, v in np.load(work / f"far-{h}.npz").items()}} for h in ("sunset", "dusk") if (work / f"far-{h}.npz").exists()}; CEIL = {"sunset": 4, "dusk": .8}
table, blobs, at = {}, [], 0
def put(name, a, kind):
    """Adds an array; every array starts on four bytes."""
    global at
    a = np.ascontiguousarray(np.asarray(a), np.dtype({"u8": "u1", "u16": "<u2", "u32": "<u4", "f32": "<f4"}[kind])); b = a.tobytes(); b += b"\0" * (-len(b) % 4); table[name] = [kind, at, int(a.size)]; blobs.append(b); at += len(b)
boxes = {}
def places(name, V, box):
    """Three numbers and an empty one a corner, as shares of a box that every size of the shape uses."""
    lo, hi = boxes.setdefault(box, (np.min(V, 0) - 1, np.max(V, 0) + 1)); put(name, np.column_stack([np.clip((V - lo) / (hi - lo), 0, 1) * 65535 + .5, np.zeros(len(V))]), "u16")
def faces(name, T, n): put(name, T, "u16" if n < 65536 else "u32")
def light(name, key):
    for h in ("sunset", "dusk"):
        E = L[h if h in L else "sunset"][key].astype(np.float32) / (CEIL[h] if h in L else 4); E = np.maximum(E, 0); put(f"{name}/{h}", np.column_stack([np.cbrt(E / np.maximum(E.max(-1, keepdims=True), 1)) * 255 + .5, np.zeros(len(E))]), "u8")
for k in "GMSC":
    W = S[f"{k}/wall"]; O = W[..., :3]; boxes[k] = (np.minimum(O.reshape(-1, 3).min(0), S[f"{k}/bone0/v"].min(0)) - 1, np.maximum(O.reshape(-1, 3).max(0), S[f"{k}/bone0/v"].max(0)) + 1)
    for i in range(3):
        V, T = S[f"{k}/bone{i}/v"], S[f"{k}/bone{i}/t"]; places(f"{k}/bone{i}/v", V, k); faces(f"{k}/bone{i}/t", T, len(V))
        if i: put(f"{k}/bone{i}/near", S[f"{k}/bone{i}/near"], "u16")
    places(f"{k}/wall", O.reshape(-1, 3), k); I["kinds"][k]["grid"] = list(O.shape[:2]); put(f"{k}/trees", S[f"{k}/trees"], "f32"); put(f"{k}/vines", S[f"{k}/vines"], "f32")
for i in range(3):
    V, T = S[f"arms/bone{i}/v"], S[f"arms/bone{i}/t"]; places(f"arms/bone{i}/v", V, "arms"); faces(f"arms/bone{i}/t", T, len(V))
    if i: put(f"arms/bone{i}/near", S[f"arms/bone{i}/near"], "u32")
light("arms", "arms"); light("bare", "bare")
for i in range(len(I["held"])): light(f"bone{i}", f"bone{i}"); light(f"wall{i}", f"wall{i}")
J = [i for i in range(len(I["empty"]))]; put("jaws", np.stack([L["sunset"][f"jaw{i}"].astype(np.float32).mean(0) for i in J]), "f32")
for name in ("jaw", "props/city/iron", "props/bare/bone", "props/bare/iron"): V, T = S[name + "/v"], S[name + "/t"]; places(name + "/v", V, name); faces(name + "/t", T, len(V))
for v in ("run", "missing", "waiting"):
    for m in ("bone3", "tile", "lamp"):
        V, T = S[f"props/{v}/{m}/v"], S[f"props/{v}/{m}/t"]; places(f"{v}/{m}/v", V, f"{v}/{m}"); faces(f"{v}/{m}/t", T, len(V))
for c in range(len(I["cities"])): light(f"far{c}/bone", f"far-bone{c}"); light(f"far{c}/wall", f"far-wall{c}")
put("lamps", S["props/city/lamp/v"].reshape(-1, 12, 3).mean(1), "f32"); put("lines", S["lines"], "f32"); put("roads", S["roads"], "f32"); put("boats", S["props/marsh/lamp/v"].reshape(-1, 12, 3).mean(1), "f32")
I["boxes"] = {k: [np.round(a, 3).tolist() for a in b] for k, b in boxes.items()}; I["arrays"] = table
raw = b"".join(blobs); gz = gzip.compress(raw, 9, mtime=0); (out / "world.bin.gz").write_bytes(gz); (out / "world.json").write_text(json.dumps(I, separators=(",", ":")))
big = sorted(((v[2] * {"u8": 1, "u16": 2, "u32": 4, "f32": 4}[v[0]], k) for k, v in table.items()), reverse=True)[:10]; print("raw", len(raw), "gz", len(gz), "json", (out / "world.json").stat().st_size, big)
