"""Writes down what of World III is solid, for the simulation, from the files the picture is drawn from.

    python assets/blender/zenith/places.py <public/zenith> <src/worlds/zenith/places.json>

A town is a skin (see hull.ts) and how far bone and wall stand off it: one number for every few metres round and down, half metres
over -64, in base 64. An arm is its middle line with a radius. Walks are lines with a half width. Design axes, metres.
"""
import base64, gzip, json, sys
from pathlib import Path
import numpy as np

HERE, OUT = map(Path, sys.argv[1:3]); I = json.loads((HERE / "world.json").read_text()); B = gzip.decompress((HERE / "world.bin.gz").read_bytes())
KINDS = {"u8": "u1", "u16": "<u2", "u32": "<u4", "f32": "<f4"}
def arr(n, w=1): k, at, c = I["arrays"][n]; return np.frombuffer(B, KINDS[k], c, at).reshape(-1, w)
def metres(n, box): lo, hi = map(np.array, I["boxes"][box]); return lo + arr(n, 4)[:, :3] / 65535 * (hi - lo)
PROF = np.array([(0, .4), (.05, .42), (.13, .66), (.26, .93), (.4, 1), (.55, .9), (.7, .67), (.84, .38), (.94, .15), (1, .025)])
prof = lambda t: sum(np.interp(np.clip(t + d, 0, 1), PROF[:, 0], PROF[:, 1]) for d in (-.04, -.02, 0, .02, .04)) / 5
def hull(kind):
    p = I["kinds"][kind]; L, A, B_, K = p["L"], p["A"], p["B"], p["K"]; round_ = {"G": 160, "C": 160, "M": 112, "S": 80}[kind]; down = int(np.ceil(L / 8)); out = np.full((down, round_), -999.)
    V, T = metres(f"{kind}/bone0/v", kind), arr(f"{kind}/bone0/t", 3).astype(int); rows, cols = p["grid"]; W = metres(f"{kind}/wall", kind); i = np.arange((rows - 1) * cols).reshape(rows - 1, cols)[:, :-1].ravel(); Q = np.concatenate([np.stack([i, i + 1, i + cols], 1), np.stack([i + 1, i + cols, i + cols + 1], 1)])
    w = np.array([(a, b, 6 - a - b) for a in range(7) for b in range(7 - a)]) / 6
    for P, F in ((V, T), (W, Q)):
        X = np.einsum("wk,fkc->wfc", w, P[F]).reshape(-1, 3); t = np.clip(-X[:, 2] / L, 0, 1); x = X[:, 0] - K * (1.55 * t - 1.75 * t * t); th = np.arctan2(X[:, 1] / B_, x / A); off = np.hypot(x, X[:, 1]) - prof(t) * np.hypot(A * np.cos(th), B_ * np.sin(th))
        r, c = np.clip((t * L / 8).astype(int), 0, down - 1), np.floor(th / (2 * np.pi) * round_).astype(int) % round_; np.maximum.at(out, (r, c), off)
    holes = out < -900
    while (out < -900).any():                                            # a cell nothing reached takes after those round it
        n = np.max([np.roll(out, s, a) for s, a in ((1, 0), (-1, 0), (1, 1), (-1, 1))], 0); out = np.where(out < -900, n, out)
    print(kind, out.shape, "off", out.min().round(1), out.max().round(1), "filled", int(holes.sum())); return {"round": round_, "down": down, "off": base64.b64encode(np.clip(np.round((out + 64) * 2), 0, 255).astype("u1").tobytes()).decode()}
r1 = lambda a: np.round(np.asarray(a, float), 1).tolist()
at = 0; arms = []; R = arr("roads", 4)
for n, main in I["roads"]:                                               # the road lies on the arm's back; its middle is a radius under
    P = R[at:at + n].astype(float); at += n; r = P[:, 3] / .62; T = np.gradient(P[:, :3], axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; S = np.cross([0, 0, 1.], T); S /= np.maximum(np.linalg.norm(S, axis=1), 1e-6)[:, None]; N = np.cross(T, S)
    keep = np.unique(np.concatenate([np.arange(0, n, 3), [n - 1]])); arms.append({"main": main, "at": [r1([*(P[i, :3] - N[i] * r[i] * 1.02), r[i]]) for i in keep]})
lines = arr("lines", 4); walks = []
for v in ("run", "missing", "waiting"):
    M = metres(f"{v}/tile/v", f"{v}/tile"); n = len(M) // 2; a, b = M[:n], M[n:]; k = np.unique(np.round(np.linspace(0, n - 1, max(2, n // 6))).astype(int)); walks.append({"id": v, "half": round(float(np.linalg.norm(a - b, axis=1).mean() / 2), 1), "at": r1((a + b)[k] / 2)})
for i, (mat, _, _, _, a, n) in enumerate(I["lines"]):
    if mat == "bone2": k = np.arange(0, n, 6).tolist() + [n - 1]; walks.append({"id": f"way{i}", "half": 5, "at": r1(lines[a:a + n][k, :3] + [0, 0, 1.3])})
place = lambda m: r1([m[3], m[7], m[11]]) + [round(float(np.arctan2(m[4], m[0])), 4)]
held = [[k, *place(m)] for k, m in I["held"]]; empty = [[*r1([m[3], m[7], m[11]]), *[round(float(m[i] / np.linalg.norm([m[2], m[6], m[10]])), 3) for i in (2, 6, 10)], round(float(np.linalg.norm([m[2], m[6], m[10]])), 1)] for _, m in I["empty"]]
data = {"kinds": {k: {**{q: I["kinds"][k][q] for q in "LABK"}, "rib": I["kinds"][k]["r"], **hull(k)} for k in "GMSC"}, "held": held, "empty": empty, "arms": arms, "walks": walks, "terraces": {k: place(m) for k, m in I["balcony"].items()}, "lot": I["props"][0][2]}
OUT.write_text(json.dumps(data, separators=(",", ":")) + "\n"); print("bytes", OUT.stat().st_size, "gz", len(gzip.compress(OUT.read_bytes())), "arms", len(arms), "walks", len(walks))
print("terraces", data["terraces"], "empties", len(empty), sorted({e[6] for e in empty}))
