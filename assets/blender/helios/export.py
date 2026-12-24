"""World VI's shape, from the shape scripts to the files the page reads. Plain Python with numpy, no Blender:

    python assets/blender/helios/export.py

Writes public/helios/world.json (what there is) and world.bin (its numbers). The files of the kit it places, city blocks,
jaws, wagons, gallows, people, lie in public/helios/kit/. A better one goes in by replacing its file: see kit/README.md.
"""
import json
import math
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import ball  # noqa: E402
import bowl  # noqa: E402
import near  # noqa: E402
from kit import REC, STATE, polar  # noqa: E402
from plan import BC, HAMMERS, HO, HP, HT, HY, STEP  # noqa: E402

OUT = HERE.parents[2] / "public" / "helios"
MATS = ["iron", "wall", "tread", "plate", "rib", "under", "steel", "chestwall", "slab", "block", "city", "slot", "tile", "chest", "split", "lit", "rod", "grease", "spill", "body", "lamp", "bar", "arc", "hot", "ember", "pour", "melt", "water"]   # as in src/worlds/helios/matter.ts
SECTORS = 16


def clear(C, tall=0):
    """Two places stay open: the tally's gallery, and what would stand between the north lip and the bowl after."""
    r, a = np.hypot(C[:, 0], C[:, 1]), np.arctan2(C[:, 0], C[:, 1]) % math.tau
    q = ~((r > 2110) & (r < 2215) & (a > math.radians(214) - .09) & (a < math.radians(214) + .5) & (C[:, 2] > 360) & (C[:, 2] < 470))
    street, lip = polar(3056, math.radians(190.7), 0)[:2], polar(3037, math.radians(351), 0)[:2]
    q &= ~((r > 2800) & (np.linalg.norm(C[:, :2] - street, axis=1) < 260) & (C[:, 2] > 830))
    rest = polar(2750.5, math.radians(168), 0)[:2]
    q &= ~((np.linalg.norm(C[:, :2] - rest, axis=1) < 230) & (r > 2640) & (r < 2782) & (C[:, 2] > 744))
    q &= ~((np.linalg.norm(C[:, :2] - rest, axis=1) < 70) & (r >= 2782) & (r < 2830) & (C[:, 2] > 744))
    q &= ~((r > 2200) & (r < 2995) & (np.linalg.norm(C[:, :2] - lip, axis=1) < 900) & (C[:, 2] + tall > 917 - .39 * (3037 - r)))      # whose tops would stand between that eye and the water
    over = polar(3040, math.radians(near.OVERLOOK) + 12 / 3000, 0)[:2]
    q &= ~((r > 2960) & (np.linalg.norm(C[:, :2] - over, axis=1) < 90) & (C[:, 2] > 880))
    return q


STATE.keep = clear
bowl.bowl()
STATE.keep = None
bowl.hammers()
ball.ball()
ball.cage()
for name, make in (("landing", near.landing), ("pier", near.shift), ("skin", near.skin), ("tally", near.tally), ("rim", near.rim), ("rest", near.rest), ("beat", near.beat), ("lip", near.lip)):
    STATE.set = name
    make()

blob = bytearray()


def put(a, kind):
    """Appends an array and says where it lies: [byte offset, length in numbers]."""
    while len(blob) % 4:
        blob.append(0)
    a = np.ascontiguousarray(a, kind).ravel()
    at = len(blob)
    blob.extend(a.tobytes())
    return [at, int(a.size)]


eng = lambda P: np.stack([P[..., 0], P[..., 2], -P[..., 1]], -1)            # Blender's axes to the engine's


def quats(X, Y, Z):
    """unit quaternions of the box axes, engine axes; signs chosen so w >= 0"""
    M = np.stack([eng(X), eng(Y), eng(Z)], -1)
    flip = np.linalg.det(M) < 0                                             # a mirrored box is the same box
    M[flip, :, 2] *= -1
    m = lambda i, j: M[:, i, j]
    q = np.stack([1 + m(0, 0) - m(1, 1) - m(2, 2), 1 - m(0, 0) + m(1, 1) - m(2, 2), 1 - m(0, 0) - m(1, 1) + m(2, 2), 1 + m(0, 0) + m(1, 1) + m(2, 2)], -1)
    q = np.sqrt(np.maximum(q, 0)) / 2
    k = q.argmax(1)
    x, y, z, w = m(2, 1) - m(1, 2), m(0, 2) - m(2, 0), m(1, 0) - m(0, 1), None
    a, b, c = m(0, 1) + m(1, 0), m(0, 2) + m(2, 0), m(1, 2) + m(2, 1)
    d = 4 * q[np.arange(len(q)), k][:, None]
    rows = [np.stack([d[:, 0] * d[:, 0] / 4, a, b, x], -1), np.stack([a, d[:, 0] * d[:, 0] / 4, c, y], -1), np.stack([b, c, d[:, 0] * d[:, 0] / 4, z], -1), np.stack([x, y, z, d[:, 0] * d[:, 0] / 4], -1)]
    out = np.choose(k[:, None], rows) / d
    return out / np.linalg.norm(out, axis=1)[:, None]


# ---- boxes, a set at a time; the bowl's cut in sectors, the biggest first, so a far sector draws only its first few
by_set = {}
for name, mat, C, X, Y, Z, S, rnd in REC.boxes:
    by_set.setdefault(name, []).append((C, X, Y, Z, S, np.full(len(C), MATS.index(mat)), rnd))
sets = []
for name, parts in by_set.items():
    C, X, Y, Z, S, m, rnd = (np.concatenate([p[i] for p in parts]) for i in range(7))
    q = quats(X, Y, Z)
    big = np.sort(S, 1)[:, 1]                                               # its middle side says from how far it is seen
    P = eng(C)
    cut = np.floor((np.arctan2(C[:, 0], C[:, 1]) % math.tau) / math.tau * SECTORS).astype(int) if name == "bowl" else np.zeros(len(C), int)
    for sector in range(cut.max() + 1):
        i = np.flatnonzero(cut == sector)
        i = i[np.argsort(-big[i], kind="stable")]
        lo, hi = (P[i] - S[i].max(1)[:, None] / 2).min(0), (P[i] + S[i].max(1)[:, None] / 2).max(0)
        info = np.stack([m[i], np.floor(rnd[i] * 255.99)], -1)
        sets.append(dict(set=name, n=len(i), at=put(P[i], "<f4"), size=put(S[i], "<f4"), quat=put(np.round(q[i] * 32767), "<i2"), info=put(info, "u1"),
                         falls=[int((big[i] > s).sum()) for s in (.25, .5, 1, 2, 4, 8, 16)], ball=[*((lo + hi) / 2).round(1).tolist(), round(float(np.linalg.norm(hi - lo) / 2), 1)]))

# ---- what is not a box: rings, plates, linings, one mesh for each set
mesh_sets = {}
for name, mat, V, F, UV, rnd in REC.meshes:
    mesh_sets.setdefault(name, []).append((mat, V, F, UV, rnd))
meshes = []
for name, parts in mesh_sets.items():
    P, N, U, I, T, off = [], [], [], [], [], 0
    for mat, V, F, UV, rnd in parts:
        if mat == "water":
            continue
        corner = V[F]                                                       # each quad keeps its own corners, so edges stay hard
        d1, d2 = corner[:, 2] - corner[:, 0], corner[:, 3] - corner[:, 1]
        n = np.cross(d1, d2)
        n /= np.maximum(np.linalg.norm(n, axis=1), 1e-9)[:, None]
        n = np.repeat(n, 4, 0)
        if mat in ("plate", "under"):                                       # these curve with the ball
            n = corner.reshape(-1, 3) - BC
            n /= np.linalg.norm(n, axis=1)[:, None]
        k = len(F) * 4
        q = off + np.arange(k).reshape(-1, 4)
        P.append(corner.reshape(-1, 3)); N.append(n); U.append(UV if len(UV) == k else UV.reshape(-1, 2)); I.append(q[:, [0, 1, 2, 0, 2, 3]].ravel())
        T.append(np.stack([np.full(k, MATS.index(mat)), np.floor(np.repeat(np.broadcast_to(rnd, (len(F),)), 4) * 255.99)], -1))
        off += k
    if not off:
        continue
    P, N, U, I, T = map(np.concatenate, (P, N, U, I, T))
    P, N = eng(P), eng(N)
    key = np.concatenate([np.round(P * 100), np.round(N * 50), np.round(U * 100), T], 1)
    _, first, back = np.unique(key, axis=0, return_index=True, return_inverse=True)
    c, r = (P.min(0) + P.max(0)) / 2, float(np.linalg.norm(P.max(0) - P.min(0)) / 2)
    meshes.append(dict(set=name, n=len(first), at=put(P[first], "<f4"), normal=put(np.round(N[first] * 127), "i1"), uv=put(U[first], "<f4"), info=put(T[first], "u1"),
                       index=put(back.ravel()[I], "<u4"), ball=[*c.round(1).tolist(), round(r, 1)]))

# ---- city blocks: place, facing, scale; which of the five files
P, yaw, S, kind = (np.concatenate([h[i] for h in REC.houses]) for i in range(4))
sector = np.floor((np.arctan2(P[:, 0], P[:, 1]) % math.tau) / math.tau * SECTORS).astype(int)
i = np.argsort(sector * 8 + kind, kind="stable")
P, yaw, S, kind, sector = P[i], yaw[i], S[i], kind[i], sector[i]
houses = dict(n=len(P), at=put(eng(P), "<f4"), yaw=put(yaw, "<f4"), scale=put(S[:, [0, 2, 1]], "<f4"), kind=put(kind, "u1"), kinds=list(bowl.BLOCKS))

lamps = []
for name in dict.fromkeys(l[0] for l in REC.lamps):
    rows = [l for l in REC.lamps if l[0] == name]
    P = np.concatenate([r[2] for r in rows])
    size = np.concatenate([np.full(len(r[2]), r[3]) for r in rows])
    arc = np.concatenate([np.full(len(r[2]), r[1] == "arc", float) for r in rows])
    lamps.append(dict(set=name, n=len(P), at=put(eng(P), "<f4"), look=put(np.stack([size, arc], -1), "<f4")))

vec = lambda p: [round(float(v), 3) for v in eng(np.asarray(p, float))]
lights = [dict(set=s, at=vec(p), watts=w, color=c, r=r) for s, p, w, c, r in REC.lights]
people = [dict(set=s, pose=ps, at=vec(p), yaw=round(y, 3), k=round(k, 3), up=vec(t) if t is not None else None, tile=tile, late=late) for s, ps, p, y, k, t, tile, late in REC.people]
files = [dict(f, p0=vec(f["p0"]), p1=f["p1"] if f["arc"] else vec(f["p1"])) for f in REC.files]
steam = [dict(set=s, at=vec(p), w=w, h=h, k=k, warm=warm) for s, p, w, h, k, _, warm in REC.steam]
struts = [dict(a=vec(a), b=vec(b)) for a, b in REC.struts]
parts = [dict(set=s, part=n, at=vec(p), yaw=round(y, 4), scale=[round(float(k[j]), 3) for j in (0, 2, 1)]) for s, n, p, y, k in REC.parts]
sleds = [dict(set=s, at=vec(p), yaw=round(y, 4), late=late) for s, p, y, late in REC.sleds]
cables = [dict(a=vec(a), b=vec(b), side=s, sag=g, r=r) for a, b, s, g, r in REC.cables]
hammers = dict(n=HAMMERS, step=STEP, at=vec(HP), along=vec(HT), right=vec(HO), yaw=HY)
info = dict(mats=MATS, bytes=len(blob), sets=sets, meshes=meshes, rings=REC.rings, houses=houses, lamps=lamps, lights=lights, people=people, files=files, steam=steam, trains=REC.trains, shuttles=REC.shuttles, struts=struts, cables=cables, hammers=hammers, parts=parts, sleds=sleds)
(OUT / "world.bin").write_bytes(blob)
(OUT / "world.json").write_text(json.dumps(info, separators=(",", ":")) + "\n")
count = {}
for s in sets:
    count[s["set"]] = count.get(s["set"], 0) + s["n"]
print("boxes", count, sum(count.values()))
print("mesh triangles", {m["set"]: m["index"][1] // 3 for m in meshes})
print("houses", houses["n"], np.bincount(kind).tolist(), "parts", len(parts), "lamps", {l["set"]: l["n"] for l in lamps}, "people", len(people), "lights", len(lights), "trains", len(REC.trains), sum(t["cars"] for t in REC.trains))
print("bytes", len(blob), (OUT / "world.json").stat().st_size)
