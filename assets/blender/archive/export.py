"""World IV for the engine: its shapes packed small, and the light on them traced once.

    blender --background --factory-startup --python-exit-code 1 --python export.py -- <world4.py> <out folder> <work folder> [bake=384] [after=1]

after=1 bakes the ending instead: the same places in the atlas under the ending's sky and lamp, the arm swung out to sea.
Writes <out>/world.bin (records below) and <out>/world.json (what they are), and into <work> light-<hour>.npy, the traced
light, which light.py packs. <out>/kit.json must stand there already: kit.py writes it, and places.bin.gz says where its parts are. Engine axes in every record: x, z, -y of the design's.

Every quad owns a tile of texels in one light atlas: two by two on a small box face, more on a great one, one a facet on a
curved grid. A sample lies inside its quad and never on an edge, so corners do not go black.
"""
import gzip
import json
import sys
import time
from pathlib import Path
import bpy
import numpy as np
from mathutils import Matrix

sys.path.insert(0, str(Path(__file__).resolve().parent))
import shapes

T0 = time.time()
argv = sys.argv[sys.argv.index("--") + 1:]
SRC, OUT, WORK = map(Path, argv[:3])
OPT = dict(a.split("=", 1) for a in argv[3:])
AFTER = OPT.get("after") == "1"
ATLAS = 4096
# matter: albedo the light bounces off, and the mean light its windows give
LAMP = np.array((.97, .36, .09))
MATTER = {
    "archive": (.05, LAMP * (.26 if not AFTER else .22)), "empty": (.05, LAMP * .02), "home": (.06, LAMP * (.80 if AFTER else .47)), "cliff": (.05, LAMP * (.54 if AFTER else .26)), "low": (.05, LAMP * (.78 if AFTER else .20)), "mega": (.05, LAMP * (.50 if AFTER else .21)), "block": (.05, LAMP * .11),
    "wall": (.045, 0), "wallb": (.06, 0), "butt": (.05, 0), "armour": (.13, 0), "rib": (.09, 0), "rust": (.10, 0), "dark": (.03, 0), "leaf": (.05, 0), "near": (.06, 0), "chrome": (.4, 0),
    "slot": (.05, np.array((1, .36, .08)) * 2.0), "wetdeck": (.03, 0), "blade": (.10, 0), "deadcell": (.03, 0), "dead": (.05, 0), "cell": (.05, np.array((1, .5, .15)) * .5), "saltstone": (.15, 0),
    "lamp3": (.1, 0), "lamp": (.1, 0), "tealc": (.1, np.array((.08, .62, .55)) * 1.2),
    "magenta": (.05, np.array((.95, .12, .22)) * 1.0), "tealsign": (.05, np.array((.10, .6, .48)) * .9), "amber": (.05, np.array((1, .4, .1)) * 1.3),
}
NAMES = list(MATTER)
VEIL = {"fall", "salt", "drip", "jet", "jetmist", "wake"}
SKIP = {"water", "beam", "salt"}
to_engine = lambda P: np.stack([P[..., 0], P[..., 2], -P[..., 1]], -1)

env, sh = shapes.run(SRC, ["great", "canal", "quiet", "ribs", "cost"])
# The ending moves the arm, uncovers the feet of the low city and stills the people on the walk; all else stands where it stood.
env2, sh2 = shapes.run(SRC, ["after"], after=True)
sh.boxes += [("after", n, a) for g, n, a in sh2.boxes if n == "saltstone"]
sh.lamps += [("after", n, a) for g, n, a in sh2.lamps if n == "lampw" and np.allclose(a[:, 2], -11)]
print("shapes", round(time.time() - T0, 1), flush=True)

# ---------------------------------------------------------------- the atlas
shelf = {"x": 0, "y": 0, "h": 0}
def tiles(w, h):
    """Top left corners of tiles w by h texels (arrays), laid on shelves in the order given."""
    out = np.empty((len(w), 2), np.int64)
    for i, (a, b) in enumerate(zip(w.tolist(), h.tolist())):
        if shelf["x"] + a > ATLAS: shelf["y"] += shelf["h"]; shelf["x"] = shelf["h"] = 0
        out[i] = shelf["x"], shelf["y"]; shelf["x"] += a; shelf["h"] = max(shelf["h"], b)
    return out

# ---------------------------------------------------------------- boxes
def part_of(group):
    if group.startswith(("near:", "arm", "after", "lift")): return group
    return "cut" if group in ("cut", "fall", "doorway") else "city"
G, M, B = [], [], []
for g, name, a in sh.boxes:
    if name in SKIP or name in VEIL: continue
    # Cages in the lift towers of the Cut, and the slats round them, ride up and down.
    if g == "cut" and (name == "tealc" or name == "dark" and np.allclose(a[:, 3:6], (6.6, 8.6, 1))): g = "lift"
    G += [part_of(g)] * len(a); M += [NAMES.index(name)] * len(a); B.append(a)
B = np.concatenate(B); M = np.array(M); G = np.array(G)
# Trim on the far city that no eye in reach can see: smaller than about ten pixels from the nearest place one can be.
near = np.hypot(np.maximum(np.maximum(-2300 - B[:, 0], B[:, 0] - 2700), 0), np.maximum(np.maximum(-3400 - B[:, 1], B[:, 1] - 1600), 0))
keep = (near < 300) | (B[:, 3:6].max(1) / np.maximum(near, 1) > .017) | (G != "city")
print("groups", sorted(set(G.tolist())), "boxes", len(B), "kept", int(keep.sum()), flush=True); B, M, G = B[keep], M[keep], G[keep]
big = B[:, 3:6].max(1); n = np.where((big > 500) & (near[keep] < 200), 16, np.where((big > 130) & (near[keep] < 200), 4, 2))
# Chunks that can be culled: the city in squares of 1,200 m, each near set on its own.
cell = np.where(G == "city", np.char.add(np.char.add(np.floor(B[:, 0] / 1200).astype(int).astype(str), ","), np.floor(B[:, 1] / 1200).astype(int).astype(str)), "")
far = (np.abs(B[:, 0]) > 4800) | (B[:, 1] < -4300)
cell = np.where((G == "city") & far, np.char.add("far", np.char.add(np.floor(B[:, 0] / 6000).astype(int).astype(str), ",")), cell)
key = np.char.add(np.char.add(G, "|"), cell); order = np.lexsort((-n, key)); B, M, G, n, key = B[order], M[order], G[order], n[order], key[order]
bt = np.empty((len(B), 2), np.int64)
for k in (16, 4, 2): q = n == k; bt[q] = tiles(n[q] * 6, n[q])
shelf["y"] += shelf["h"]; shelf["x"] = shelf["h"] = 0

rec = np.zeros(len(B), np.dtype([("p", "<f4", 3), ("s", "<u2", 3), ("yaw", "<i2"), ("t", "<u2", 2), ("k", "u1", 4)]))
rec["p"] = to_engine(B[:, :3]); rec["s"] = np.clip(np.round(B[:, 3:6] * 50), 0, 65535)
rec["yaw"] = np.round((B[:, 6] + np.pi) % (2 * np.pi) / np.pi * 32767 - 32767); rec["t"] = bt; rec["k"] = np.column_stack([np.round(B[:, 7] / 35), np.round(B[:, 8] / 9.2), M, n])
chunks = []
for k in np.unique(key):
    i = np.flatnonzero(key == k); lo, hi = (B[i, :3] - B[i, 3:6] * (.71, .71, 0)).min(0), (B[i, :3] + B[i, 3:6] * (.71, .71, 1)).max(0); c = (lo + hi) / 2
    chunks.append({"group": k.split("|")[0], "first": int(i[0]), "count": len(i), "at": [round(float(v), 1) for v in to_engine(c)], "r": round(float(np.linalg.norm(hi - lo) / 2), 1)})

def box_quads():
    """The boxes as the bake sees them, six faces, and where each lies in the atlas."""
    c, s = B[:, :3], B[:, 3:6]; co, si = np.cos(B[:, 6]), np.sin(B[:, 6]); k = np.array([(-.5, -.5), (.5, -.5), (.5, .5), (-.5, .5)]); lx, ly = k[:, 0] * s[:, :1], k[:, 1] * s[:, 1:2]
    x = c[:, :1] + lx * co[:, None] - ly * si[:, None]; y = c[:, 1:2] + lx * si[:, None] + ly * co[:, None]; z0 = np.repeat(c[:, 2:3], 4, 1); lo, hi = np.stack([x, y, z0], -1), np.stack([x, y, z0 + s[:, 2:3]], -1)
    P, U = [], []; unit = np.array([(0, 0), (1, 0), (1, 1), (0, 1)])
    for i in range(6):
        j = (i + 1) % 4; P.append(np.stack([lo[:, i], lo[:, j], hi[:, j], hi[:, i]], 1) if i < 4 else hi if i == 4 else lo[:, [1, 0, 3, 2]]); U.append(bt[:, None] + (np.array((i, 0)) + unit)[None] * n[:, None, None])
    return np.concatenate(P), np.concatenate(U), np.tile(M, 6)

# ---------------------------------------------------------------- the near kit
KITS = {p["name"]: p for p in json.loads((OUT / "kit.json").read_text())["parts"]}
# What each kind gives off as the bake sees it: a plain box as big as the part, whose faces also hold the part's light.
GIVES = {"block": ("low", 4), "tear": ("dead", 4), "span": ("dark", 2), "trim": ("rust", 2)}
SHRINK = {"block": np.array((.9, .92, .9)), "tear": np.array((.7, 1, 1))}
put = [(n, m, 0) for n, m in env["PLACE"] if not n.startswith(("craft", "boat", "person"))] + [(n, m, 1 + k) for k, e in enumerate((env, env2)) for n, m in e["PLACE"] if n.startswith("person")] + [(n, m, 2) for n, m in env2["PLACE"] if n == "street_way"]
kinds = sorted({n for n, _, _ in put}); KM = np.array([np.array(m) for _, m, _ in put]); kn = np.array([GIVES.get(n.split("_")[0], (0, 0))[1] for n, _, _ in put]); kt = np.zeros((len(put), 2), np.int64)
for k in (4, 2): q = kn == k; kt[q] = tiles(kn[q] * 6, kn[q])
shelf["y"] += shelf["h"]; shelf["x"] = shelf["h"] = 0
hour = np.array([h for _, _, h in put]); scale = np.linalg.norm(KM[:, :3, :3], axis=1); turn = KM[:, :3, :3] / scale[:, None]
quat = np.array([Matrix(t.tolist()).to_quaternion() for t in turn])                       # w x y z, the design's axes
places = np.zeros(len(put), np.dtype([("p", "<f4", 3), ("q", "<i2", 4), ("s", "<u2", 3), ("k", "u1", 2), ("t", "<u2", 2)]))
places["p"] = to_engine(KM[:, :3, 3]); places["q"] = np.round(quat[:, [1, 3, 2, 0]] * (1, 1, -1, 1) * 32767); places["s"] = np.round(scale[:, [0, 2, 1]] * 8192); places["k"] = np.column_stack([[kinds.index(n) for n, _, _ in put], np.where(hour > 0, 250 + hour, kn)]); places["t"] = kt
assert (np.linalg.det(turn) > .99).all(), "a part is mirrored"
def kit_quads():
    P, U, mt = [], [], []
    for i, (name, _, _) in enumerate(put):
        if not kn[i]: continue
        k = name.split("_")[0]; a = KITS[name]; lo = np.array(a["min"]); hi = lo + np.array(a["step"]) * 65535; c, h = (lo + hi) / 2, (hi - lo) / 2 * SHRINK.get(k, 1); c[1] = lo[1] + h[1] if k == "block" else c[1]
        v = np.array([[x, y, z] for z in (-1, 1) for y in (-1, 1) for x in (-1, 1)]) * h + c; v = np.column_stack([v[:, 0], -v[:, 2], v[:, 1]]) @ KM[i, :3, :3].T + KM[i, :3, 3]
        # Faces in the engine's own axes: +x -x +y -y +z -z; across and up each face go the other two axes, as the shader reads them.
        for f, ix in enumerate(((1, 5, 7, 3), (0, 4, 6, 2), (2, 3, 7, 6), (0, 1, 5, 4), (4, 5, 7, 6), (0, 1, 3, 2))): P.append(v[list(ix)]); U.append(kt[i] + (np.array(((0, 0), (1, 0), (1, 1), (0, 1))) + (f, 0)) * kn[i]); mt.append(NAMES.index("slot" if "door_lit" in name else GIVES[k][0]))
    return np.array(P), np.array(U, float), np.array(mt)
print("kit", len(put), "placed", flush=True)

# ---------------------------------------------------------------- grids and loose quads
V, meshes = {}, []
sh.grids = [(g, n, np.where(np.isnan(P), 235.0, P), U) for g, n, P, U in sh.grids]          # the shell is not a number just past its foot
def facets(P):
    """A normal for every corner of every quad of a grid, smooth where the surface is, hard where it folds."""
    a, b = P[:-1, :-1], P[1:, 1:]; c, d = P[1:, :-1], P[:-1, 1:]; N = np.cross(b - a, d - c); l = np.linalg.norm(N, axis=-1, keepdims=True); N = np.where(l > 1e-9, N / np.maximum(l, 1e-9), 0); A, W = N.shape[:2]
    wrap = [np.allclose(P[0], P[-1], atol=1e-3), np.allclose(P[:, 0], P[:, -1], atol=1e-3)]
    E = np.pad(N, ((1, 1), (0, 0), (0, 0)), mode="wrap" if wrap[0] and A > 1 else "edge"); E = np.pad(E, ((0, 0), (1, 1), (0, 0)), mode="wrap" if wrap[1] and W > 1 else "edge")
    out = np.empty((A, W, 4, 3))
    for q, (i, j) in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
        t = np.zeros_like(N)
        for u in (0, 1):
            for v in (0, 1): e = E[i + u:i + u + A, j + v:j + v + W]; t += e * ((e * N).sum(-1, keepdims=True) > .76)
        out[:, :, q] = t / np.maximum(np.linalg.norm(t, axis=-1, keepdims=True), 1e-9)
    return out
def add(part, name, P, UV, N, L):
    """Quads (q, 4) of position, pattern, normal and atlas place, kept until the part is packed."""
    V.setdefault(part, []).append((np.full(len(P), NAMES.index(name) if name in NAMES else 0), P, UV, N, L))
bake_P, bake_U, bake_M = [], [], []
def place(P, wh):
    """Atlas tile for a grid of quads: sub texels a quad along each way."""
    A, W = P.shape[0] - 1, P.shape[1] - 1; size = max(np.linalg.norm(P[1:, :-1] - P[:-1, :-1], axis=-1).max(), np.linalg.norm(P[:-1, 1:] - P[:-1, :-1], axis=-1).max()); k = 1 if size < 9 and A * W > 3 else 2 if size < 150 else 4
    if wh > 6 and size < 3: k = 1
    return A * k, W * k, k
swung = iter([P for g, name, P, _ in sh2.grids if g == "arm" and name not in SKIP]); moved = iter([P for g, name, P, _ in sh2.loose if g == "arm" and name not in SKIP])
SWUNG = []                                    # where the ending leaves each corner of the arm, in the order the arm is packed
grids = [(shapes_g, name, P, U) for shapes_g, name, P, U in sh.grids if name not in SKIP]
arms = {i: next(swung) for i, g in enumerate(g for g in grids if g[1] not in VEIL) if g[0] == "arm"}

veils = [g for g in grids if g[1] in VEIL]; grids = [g for g in grids if g[1] not in VEIL]
info = [place(P, 0) for _, _, P, _ in grids]; o = sorted(range(len(grids)), key=lambda i: -info[i][1])
at = tiles(np.array([info[i][0] for i in o]), np.array([info[i][1] for i in o]))
for i, (tx, ty) in zip(o, at):
    g, name, P, U = grids[i]; TW, TH, k = info[i]; A, W = P.shape[0] - 1, P.shape[1] - 1; f = lambda a: np.stack([a[:-1, :-1], a[1:, :-1], a[1:, 1:], a[:-1, 1:]], 2).reshape(A * W, 4, -1)
    gi, gj = np.meshgrid(np.arange(A + 1), np.arange(W + 1), indexing="ij"); T = np.stack([gi * k, gj * k], -1).astype(float)
    inner = np.stack([np.clip(T[..., 0], .5, TW - .5), np.clip(T[..., 1], .5, TH - .5)], -1); add(part_of(g), name, f(P), f(U), facets(P).reshape(A * W, 4, 3), f(inner) + (tx, ty))
    now = P
    if g == "arm": SWUNG.append((f(arms[i]), facets(arms[i]).reshape(A * W, 4, 3))); now = arms[i] if AFTER else P
    bake_P.append(f(now)); bake_U.append(f(T) + (tx, ty)); bake_M.append(np.full(A * W, NAMES.index(name)))
shelf["y"] += shelf["h"]; shelf["x"] = shelf["h"] = 0
for g, name, P, U in sh.loose:
    if name in SKIP: continue
    if name in VEIL: veils.append((g, name, P, U)); continue
    size = np.linalg.norm(P[:, 2] - P[:, 0], axis=-1); k = np.where(size > 160, 8, 2); t = tiles(k, k); unit = np.array([(0, 0), (1, 0), (1, 1), (0, 1)]); N = np.cross(P[:, 2] - P[:, 0], P[:, 3] - P[:, 1]); N /= np.maximum(np.linalg.norm(N, axis=-1, keepdims=True), 1e-9)
    add(part_of(g), name, P, U, np.repeat(N[:, None], 4, 1), t[:, None] + .5 + unit[None] * (k[:, None, None] - 1))
    if g == "arm":
        Q = next(moved); assert Q.shape == P.shape, "the arm is built of the same parts in both hours"
        n2 = np.cross(Q[:, 2] - Q[:, 0], Q[:, 3] - Q[:, 1]); SWUNG.append((Q, np.repeat((n2 / np.maximum(np.linalg.norm(n2, axis=-1, keepdims=True), 1e-9))[:, None], 4, 1))); P = Q if AFTER else P
    bake_P.append(P); bake_U.append(t[:, None] + unit[None] * k[:, None, None]); bake_M.append(np.full(len(P), NAMES.index(name)))
HEIGHT = int(np.ceil((shelf["y"] + shelf["h"]) / 64) * 64); print("atlas", ATLAS, HEIGHT, flush=True)

vert = np.dtype([("p", "<u2", 3), ("m", "u1", 2), ("n", "i1", 4), ("uv", "<u2", 2), ("l", "<u2", 2)])
def pack(part, sets):
    m = np.repeat(np.concatenate([a[0] for a in sets]), 4); P, UV, N, L = (np.concatenate([a[q].reshape(-1, w) for a in sets]) for q, w in ((1, 3), (2, 2), (3, 3), (4, 2))); P, N = to_engine(P), to_engine(N)
    lo, step = P.min(0), np.maximum(np.ptp(P, axis=0), 1e-3) / 65535; ulo, ustep = UV.min(0), np.maximum(np.ptp(UV, axis=0), 1e-3) / 65535; r = np.zeros(len(P), vert)
    r["p"] = np.round((P - lo) / step); r["m"][:, 0] = m; r["n"][:, :3] = np.round(N * 127); r["uv"] = np.round((UV - ulo) / ustep); r["l"] = np.round(L * 8); 
    if part == "arm":
        P2, N2 = (to_engine(np.concatenate([a[q].reshape(-1, 3) for a in SWUNG])) for q in (0, 1)); two = np.zeros(len(P), [("a", vert), ("p", "<f4", 3), ("n", "i1", 4)]); two["a"] = r; two["p"] = P2; two["n"][:, :3] = np.round(N2 * 127); r = two
    raw = np.ascontiguousarray(r).view(np.dtype((np.void, r.dtype.itemsize))).ravel(); _, first, inv = np.unique(raw, return_index=True, return_inverse=True); u = r[first]; quad = inv.reshape(-1, 4)
    tri = quad[:, [0, 1, 2, 0, 2, 3]].reshape(-1, 3); tri = tri[(tri[:, 0] != tri[:, 1]) & (tri[:, 1] != tri[:, 2]) & (tri[:, 0] != tri[:, 2])]
    c = (P.min(0) + P.max(0)) / 2; meshes.append({"group": part, "verts": len(u), "tris": len(tri), "min": lo.tolist(), "step": step.tolist(), "uvMin": ulo.tolist(), "uvStep": ustep.tolist(), "at": [round(float(v), 1) for v in c], "r": round(float(np.linalg.norm(np.ptp(P, axis=0)) / 2), 1)})
    if part == "arm": extra.append(u["p"].tobytes() + u["n"].tobytes()); u = u["a"]
    return u.tobytes(), tri.astype("<u4").tobytes()
blobs, extra = [rec.tobytes()], []
for part, sets in V.items(): blobs += pack(part, sets)
for name in sorted({v[1] for v in veils}):
    sets = []
    for g, nm, P, U in veils:
        if nm != name: continue
        if P.ndim == 3 and U.ndim == 3 and P.shape[1] != 4 or P.shape[0] == 9: f = lambda a: np.stack([a[:-1, :-1], a[1:, :-1], a[1:, 1:], a[:-1, 1:]], 2).reshape(-1, 4, a.shape[-1]); P, U = f(P), f(U)
        sets.append((np.zeros(len(P), int), P, U, np.zeros_like(P), np.zeros((len(P), 4, 2))))
    blobs += pack("veil:" + name, sets)

lamps = [(g, name, a) for g, name, a in sh.lamps]; lampn = ["lampw", "lamp2", "red", "teal"]
LG = sorted({part_of(g) for g, _, _ in lamps}); lrec, lsets = [], []
for p in LG:
    rows = [np.column_stack([to_engine(a[:, :3] + np.array((0, 0, .5)) * a[:, 5:6]), a[:, 3], a[:, 5], a[:, 4], a[:, 6], np.full(len(a), lampn.index(nm))]) for g, nm, a in lamps if part_of(g) == p]; r = np.concatenate(rows).astype("<f4"); lsets.append({"group": p, "count": len(r)}); lrec.append(r)
blobs += [np.concatenate(lrec).tobytes(), *extra]
pos = lambda p: [round(float(v), 2) for v in (p[0], p[2], -p[1])]
J, LP, LD = env["J"], env["LP"], env["LD"]
bars = shapes.bars(env)
for y, z in ((-3060, 150), (-2960, 262), (-2850, 118), (-2740, 340), (-2600, 190), (-2560, 270)):          # the cableways over the Cut, whose cars crawl
    c = env["arc"]((env["CUT"] - env["CW"], y, z - 5), (env["CUT"] + env["CW"], y + 50, z + 21), 12); sh.lanes.append({"pitch": 30, "s": .55, "at": c.tolist(), "every": 5})
RD = np.random.default_rng(4)
for i in range(26): yy = RD.uniform(250, 1700); sh.cards.append(["drift", -1000 + (2560 - yy) * .36 + RD.uniform(-.62, .62) * (2560 - yy), yy, 480 + RD.uniform(8, 34), RD.uniform(260, 620), RD.uniform(26, 62)])
world = {"atlas": [ATLAS, HEIGHT], "matter": NAMES, "boxes": len(B), "chunks": chunks, "meshes": meshes, "lamps": lsets, "lampNames": lampn,
         "lanes": [{"pitch": l["pitch"], "s": l["s"], "at": [pos(q) for q in l["at"]], **({"every": l["every"]} if "every" in l else {})} for l in sh.lanes], "boats": [[*pos((b[0], b[1], 0)), b[2], b[3]] for b in sh.boats],
         "cards": [[c[0], *pos(c[1:4]), c[4], c[5]] for c in sh.cards], "places": kinds, "bars": [{**b, "at": [pos(q) for q in b["at"]]} for b in bars],
         "lamp": {"at": pos(LP), "to": pos(LD), "after": {"at": pos(env2["LP"]), "to": pos(env2["LD"])}}, "spouts": [round(float(env["Hx"](-420 + 120 * i)), 1) for i in range(8)],
         "near": [[*pos(p), e, r, *(c[0] if c else (1, .55, .2))] for p, e, r, *c in env["NL"]], "views": {k: [pos(v[0]), pos(v[1]), v[2]] for k, v in env["EYES"].items()}}
if not AFTER:
    (OUT / "places.bin.gz").write_bytes(gzip.compress(places.tobytes(), 9, mtime=0)); (WORK / "world.bin").write_bytes(b"".join(blobs)); (OUT / "world.json").write_text(json.dumps(world, separators=(",", ":")))
    print("bytes", [len(b) for b in blobs], "json", (OUT / "world.json").stat().st_size, "chunks", len(chunks), "meshes", [(m["group"], m["tris"]) for m in meshes], round(time.time() - T0, 1), flush=True)
if "bake" not in OPT: sys.exit(0)

# ---------------------------------------------------------------- the light
P, U, mt = box_quads(); KP, KU, kmt = kit_quads(); P = np.concatenate([P, KP, *bake_P]).astype(np.float32); U = np.concatenate([U, KU, *bake_U]) / (ATLAS, HEIGHT); mt = np.concatenate([mt, kmt, *bake_M]); q = len(P)
me = bpy.data.meshes.new("world"); me.vertices.add(q * 4); me.vertices.foreach_set("co", P.ravel()); me.loops.add(q * 4); me.loops.foreach_set("vertex_index", np.arange(q * 4, dtype=np.int32)); me.polygons.add(q); me.polygons.foreach_set("loop_start", np.arange(0, q * 4, 4, dtype=np.int32)); me.update()
me.uv_layers.new(name="light").data.foreach_set("uv", U.astype(np.float32).ravel())
alb = np.array([MATTER[k][0] for k in NAMES]); emi = np.array([np.broadcast_to(MATTER[k][1], 3) for k in NAMES])
for nm, val in (("alb", np.repeat(alb[:, None], 3, 1)), ("emi", emi)): me.attributes.new(nm, "FLOAT_VECTOR", "FACE").data.foreach_set("vector", val[mt].astype(np.float32).ravel())
ob = bpy.data.objects.new("world", me); scene = bpy.context.scene; scene.collection.objects.link(ob)
mat = bpy.data.materials.new("bake"); mat.use_nodes = True; K = env["K"]; g = K.G(mat.node_tree); a = lambda nm: g.n("Attribute", attribute_name=nm).outputs["Vector"]
g.put(g.n("OutputMaterial").inputs["Surface"], g.n("AddShader", g.n("BsdfDiffuse", a("alb")), g.n("Emission", a("emi"), 1.0))); mat.cycles.emission_sampling = "NONE"; me.materials.append(mat)
im = bpy.data.images.new("light", ATLAS, HEIGHT, float_buffer=True, alpha=False); im.colorspace_settings.name = "Non-Color"; t = mat.node_tree.nodes.new("ShaderNodeTexImage"); t.image = im; mat.node_tree.nodes.active = t
# The design's own lights and sky.
import ast
E = env2 if AFTER else env; bpy.ops.preferences.addon_enable(module="cycles"); E["scene"] = scene; E["VIEWS"] = ["after"] if AFTER else ["great", "ribs"]; E["NL"] = env["NL"]
code = SRC.read_text(encoding="utf8"); tail = code[code.index(shapes.SCENE):]
for node in ast.parse(tail).body:
    s = ast.get_source_segment(tail, node)
    if s.startswith(("scene =", "def mats", "mats()", "for name, parts", "SEA_ME", "AIRS")):
        if s.startswith("AIRS"):
            exec(compile(ast.Module([node], []), "scene", "exec"), E); K.air_group(); K.set_air(scene, **(E["AIRS"]["after"] if AFTER else {})); break  # without it the horizon shines at Blender's own grey
        continue
    if 'view="far"' in s: continue
    exec(compile(ast.Module([node], []), "scene", "exec"), E)
K.gpu(scene, int(OPT["bake"])); c = scene.cycles; c.use_denoising = False; c.use_adaptive_sampling = False; c.max_bounces = 4; c.diffuse_bounces = 3; c.sample_clamp_indirect = 3.0
print("lights", sum(o.type == "LIGHT" for o in scene.objects), "quads", q, round(time.time() - T0, 1), flush=True)
bpy.context.view_layer.objects.active = ob; ob.select_set(True); scene.render.bake.margin = 0; scene.render.bake.use_clear = True; best = None
for side in (0, 1):
    if side: me.flip_normals()
    bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, margin=0, use_clear=True); px = np.empty(ATLAS * HEIGHT * 4, np.float32); im.pixels.foreach_get(px); px = np.nan_to_num(px.reshape(HEIGHT, ATLAS, 4)[..., :3]); best = px if best is None else np.maximum(best, px); print("baked side", side, round(time.time() - T0, 1), flush=True)
np.save(WORK / ("light-after.npy" if AFTER else "light-before.npy"), best); print("DONE mean", best.mean((0, 1)), "p99", np.percentile(best, 99), round(time.time() - T0, 1), flush=True)
