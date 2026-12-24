"""The people of Helios Forge: three equal heavy limbs from one core, no head, no front. Any limb is a foot or a hand.
Metaballs to mesh, then jointed, worn and dirtied, and written to public/helios/kit/ as person_<pose>.glb, _far and _dot
beside it. `turn` is the one that walks: its limbs stand off its core untouched by any floor, and each point says which
limb it belongs to and how far down it lies, so the page can roll it over and set each foot flat as it lands.

    blender --background --factory-startup --python assets/blender/helios/people.py [-- pose ...]
"""
import math
import sys
from pathlib import Path

import bpy
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from glb import write_glb  # noqa: E402

OUT = HERE.parents[2] / "public" / "helios" / "kit"
LIFT = 10.0                                                                 # how high `turn` is cast, so no foot finds the floor
unit = lambda v: v / max(1e-9, np.linalg.norm(v))
clip01 = lambda x, lo, hi: np.clip((x - lo) / (hi - lo), 0, 1)[:, None]


def limb(core, end):
    """a limb's middle line: end is (x, z), or (x, z, bow), or a list of control points after the core"""
    c = np.array([core[0], 0, core[1]], float)
    t = np.linspace(0, 1, 25)[:, None]
    if isinstance(end, list):
        P = [c] + [np.array(p, float) for p in end]
        n = len(P) - 1
        return sum(math.comb(n, i) * t ** i * (1 - t) ** (n - i) * p for i, p in enumerate(P))
    e = np.array([end[0], 0, end[1]], float)
    d = unit(e - c)
    return c + (e - c) * t + np.array([-d[2], 0, d[0]]) * 4 * (end[2] if len(end) > 2 else 0) * t * (1 - t)


def body(core, ends):
    limbs = [limb(core, e) for e in ends]
    balls = [(core[0], y, core[1], .74) for y in (-.2, .2)]
    for P in limbs:
        for t in np.linspace(.15, 1, 9):
            p = P[int(round(t * 24))]
            r = .70 - .30 * math.sin(math.pi * min(1, t * 1.02)) ** .8 * (1 - .15 * t) - .10 * t
            balls += [(p[0], p[1] - .14, p[2], r), (p[0], p[1] + .14, p[2], r)]
        e, d = P[-1], unit(P[-1] - P[-4])
        down = e[2] < .6
        touch = not down and abs(e[1]) > .6
        f = np.array([1., 0, 0]) if down or touch else unit(np.array([-d[2], 0, d[0]]))
        s = np.array([0, 0, 1.]) if touch else np.array([0, 1., 0])
        o = np.array([0, 0, -.08]) if down else d * (0 if touch else .1)
        for k in (-1, 0, 1):                                                # the cuff: a blunt cross-bar with three swellings, flat when it stands
            balls += [(*(e + f * k * .42 + o), .44 if not touch else .38), (*(e + f * k * .3 + s * .34 + o), .36), (*(e + f * k * .3 - s * .34 + o), .36)]
    return dict(core=core, limbs=limbs, balls=balls)


def tri(rot, z=None, L=1.62):
    e = [(math.cos(math.radians(rot + k)) * L, math.sin(math.radians(rot + k)) * L) for k in (0, 120, 240)]
    c = (0, z if z is not None else .34 - min(y for _, y in e))
    return c, [(c[0] + x, c[1] + y) for x, y in e]


POSES = {
    "turn": body(*tri(90, LIFT)),
    "stand": body(*tri(90)),
    "cup": body((0, 1.72), [(0, .30), (-1.36, 2.62), (1.36, 2.62)]),
    "strike": body((.1, 1.30), [(-1.05, .30), (1.55, .42, .28), (-.95, 2.55, .1)]),
    "haul": body((-.75, 1.22), [(.35, .30, -.05), (-.55, .30, .05), (.95, 1.62, .08)]),
    "bow": body((0, 1.02), [(-1.42, .30, .12), (1.30, .30, -.1), [(.25, -.05, 2.75), (.45, -1.75, 2.55), (.10, -1.22, 1.12)]]),
    "sit": body((.1, .84), [[(-1.0, -.1, 2.05), (-1.62, -.15, 1.5), (-1.42, -.15, .30)], (1.62, .30, -.06), [(.35, .3, 1.9), (-.2, .1, 2.5), (-1.05, -.1, 1.95)]]),
    "lean": body((.0, 1.36), [(.55, .30, .05), (-1.05, .30, -.1), [(.55, 0, 1.75), (1.0, 0, 2.55), (1.62, 0, 2.02)]]),
    "open": body((0, 1.80), [(0, .30), (-.95, 3.10, .22), (.95, 3.10, -.22)]),
}
SOCKET = {"turn": (0, LIFT), "stand": (0, 1.15), "cup": (0, 1.72), "strike": (.1, 1.30), "haul": (-.75, 1.22), "bow": (0, 1.02), "sit": (.1, .90), "lean": (0, 1.36), "open": (0, 1.80)}


def noise3(P, f, seed=0):
    r = np.random.default_rng(seed)
    out = 0
    for i in range(7):
        k = r.normal(size=3) * f * (1 + .5 * i)
        out = out + np.sin(P @ k + r.uniform(0, 6.3)) / (1 + .35 * i)
    return out / 3.2


def where(P, V):
    """for each point: its limb, how far down that limb it lies (0 core, 1 cuff), and its offset from the limb's line"""
    L = np.stack(P["limbs"])
    D = np.linalg.norm(V[:, None, None] - L[None], axis=3)
    k = D.min(2).argmin(1)
    j = D[np.arange(len(V)), k].argmin(1)
    T = np.stack([l[np.minimum(24, np.arange(25) + 1)] - l[np.maximum(0, np.arange(25) - 1)] for l in P["limbs"]])
    T /= np.linalg.norm(T, axis=2)[..., None]
    q, along = L[k, j], T[k, j]
    s = ((V - q) * along).sum(1)
    return k, np.clip(j / 24.0 + s / 1.7, 0, 1.3), V - q - s[:, None] * along, T


def finish(name, V, N):
    """joints as real steps, then colour: where each point lies on its limb decides both. Also the iron band round each cuff"""
    P = POSES[name]
    k, t, R, T = where(P, V)
    side = np.abs(R[:, 1]) / np.maximum(np.linalg.norm(R, axis=1), 1e-6)
    a, b, w = .36, .70, .034
    step = np.where(t < a, .07, np.where(t < b, -.05, .05))
    g = np.exp(-((t - a) / w) ** 2) + np.exp(-((t - b) / w) ** 2)
    groove = np.exp(-(side / .10) ** 2) * (t > a + .03) * (t < b - .03)
    disp = np.where((V[:, 2] < .06) & (N[:, 2] < -.5), 0, step - .13 * g - .05 * groove)
    X = V + N * disp[:, None]
    X[:, 2] = np.maximum(X[:, 2], 0)
    n1, n2, n3 = noise3(V, 1.3, 1), noise3(V, 3.6, 2), noise3(V, 7.0, 3)
    mix = lambda c, d, f: c * (1 - f) + np.array(d) * f
    C = np.array([[.013, .013, .015]]) * (1 + .35 * n1 + .25 * n3)[:, None]
    C = mix(C, (.026, .025, .027), clip01(np.where((t > a) & (t < b), 1.0, 0) + n1 * .2, .5, 1) * .5)
    C = mix(C, (.052, .049, .044), clip01((0 if name == "turn" else N[:, 2]) + .5 * n2 + .3 * n1, .8, 1.25) * .55)      # dust lies on what faces up
    C = mix(C, (.115, .112, .106), clip01(t + .16 * n2 + .08 * n3, .98, 1.2) * .8)                                     # the grips, worn bright
    up = clip01(N[:, 2] + .5 * n2, .1, .7) if name in ("cup", "strike", "open") else clip01(n2 + n1 * .5, .25, .7)
    burnt = clip01(t, .38, .5) * clip01(-t, -.98, -.86)
    C = mix(C, (.052, .030, .021), up * burnt * .8)
    C = mix(C, (.005, .005, .005), clip01(n1 + n2 * .6, .28, .55) * up * burnt)
    C = mix(C, (.0015, .0015, .002), np.clip(g * 1.4 + groove * .9, 0, 1)[:, None])
    bands = []
    for i, L in enumerate(P["limbs"]):
        j = int(round(b * 24))
        c, d_ = L[j], T[i][j]
        e1 = unit(np.array([0, 1., 0]) - d_ * d_[1]) if abs(d_[1]) < .9 else np.array([1., 0, 0])
        e2 = np.cross(d_, e1)
        m = (k == i) & (np.abs((X - c) @ d_) < .12) & (np.linalg.norm(X - c, axis=1) < .95)
        d = X[m] - c
        an = np.arctan2(d @ e2, d @ e1)
        rr = np.linalg.norm(d - (d @ d_)[:, None] * d_, axis=1)
        th = np.arange(14) / 14 * math.tau
        rad = np.array([np.max(np.where(np.abs((an - x + math.pi) % math.tau - math.pi) < .3, rr, 0), initial=0) for x in th])
        rad = np.where(rad < .1, np.median(rad), rad)
        rad = (np.roll(rad, 1) + 2 * rad + np.roll(rad, -1)) / 4
        bands.append(np.stack([c + d_ * s_ + (np.cos(th)[:, None] * e1 + np.sin(th)[:, None] * e2) * (rad + h)[:, None] for s_, h in ((-.13, -.05), (-.10, .035), (.10, .035), (.13, -.05))]))
    H = np.array(bands)
    H[..., 2] = np.maximum(H[..., 2], .005)
    return X, np.clip(C, 0, 1), H


def cast(balls, res):
    mb = bpy.data.metaballs.new("b")
    mb.resolution = mb.render_resolution = res
    mb.threshold = .35
    o = bpy.data.objects.new("b", mb)
    bpy.context.scene.collection.objects.link(o)
    for x, y, z, r in balls:
        e = mb.elements.new()
        e.co = (x, y, z)
        e.radius = r * 1.38
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    V, N = np.array([v.co for v in me.vertices]), np.array([v.normal for v in me.vertices])
    F = [tuple(p.vertices) for p in me.polygons]
    bpy.data.objects.remove(o)
    V[:, 2] = np.maximum(V[:, 2], 0)
    return V, N, F


def thin(V, F, count):
    """fewer triangles, same outline"""
    me = bpy.data.meshes.new("t")
    me.from_pydata(V.tolist(), [], F)
    o = bpy.data.objects.new("t", me)
    bpy.context.scene.collection.objects.link(o)
    me.calc_loop_triangles()
    m = o.modifiers.new("d", "DECIMATE")
    m.ratio = min(1, count / len(me.loop_triangles))
    bpy.context.view_layer.update()
    q = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    q.calc_loop_triangles()
    X, T = np.array([v.co for v in q.vertices]), np.array([t.vertices for t in q.loop_triangles])
    bpy.data.objects.remove(o)
    return X, T


def corners(X, T, crease):
    """each corner's own normal, averaged over the faces about its point that lie within the crease; equal corners shared"""
    A = X[T]
    f = np.cross(A[:, 1] - A[:, 0], A[:, 2] - A[:, 0])
    n = f / np.maximum(np.linalg.norm(f, axis=1), 1e-12)[:, None]
    about = [[] for _ in X]
    for i, t in enumerate(T):
        for v in t:
            about[v].append(i)
    flat = T.ravel()
    out = np.empty((len(flat), 3))
    for c, v in enumerate(flat):
        q = np.array(about[v])
        q = q[n[q] @ n[c // 3] > math.cos(crease)]
        out[c] = unit(f[q].sum(0))
    key = np.concatenate([flat[:, None], np.round(out * 40)], 1)
    _, first, back = np.unique(key, axis=0, return_index=True, return_inverse=True)
    return flat[first], out[first], back.ravel()


eng = lambda P: np.stack([P[..., 0], P[..., 2], -P[..., 1]], -1)
CUBE = np.array([(-1, -1, -1), (1, -1, -1), (1, 1, -1), (-1, 1, -1), (-1, -1, 1), (1, -1, 1), (1, 1, 1), (-1, 1, 1)]) / 2
QUADS = np.array([(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7), (3, 2, 1, 0)])


def write(name, suffix, X, T, C, H):
    """body with its colours in its points, chest for the tile, rib for its socket and the bands"""
    P = POSES[name]
    drop = np.array([0, 0, LIFT if name == "turn" else 0.0])
    prims = []

    def add(mat, X, T, C=None, hang=False, crease=.9):
        v, n, i = corners(X, T, crease)
        V = X[v]
        k, t, _, _ = where(P, V)
        s = np.clip((t - .55) / .3, 0, 1)
        tie = np.stack([np.full(len(V), 3.0) if hang else k.astype(float), np.zeros(len(V)) if hang else s * s * (3 - 2 * s)], -1)
        more = dict(COLOR_0=np.concatenate([C[v] if C is not None else np.full((len(V), 3), .3), np.ones((len(V), 1))], 1))
        if name == "turn":
            more["_LIMB"] = tie
        prims.append((mat, eng(V - drop), eng(n), V[:, (0, 2)], i, more))

    add("body", X, T, C)
    cx, cz = SOCKET[name]
    tiles, frame, back = [], [], []
    for e in (-1, 1):
        y = e * .90
        tiles.append(((cx, y + e * .06, cz), (.66, .13, .48)))
        back.append(((cx, y - e * .03, cz), (.66, .1, .48)))
        frame += [((cx + i * .40, y, cz), (.09, .2, .62)) for i in (-1, 1)] + [((cx, y, cz + i * .29), (.86, .2, .08)) for i in (-1, 1)]
    if suffix == "_dot":
        frame = back = []
    if suffix == "_far":
        frame = []
    for mat, bx in (("chest", tiles), ("rib", frame), ("under", back)):
        if bx:
            V = np.concatenate([np.array(c) + CUBE * np.array(z) for c, z in bx])
            Q = np.concatenate([QUADS + 8 * i for i in range(len(bx))])
            add(mat, V, np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]]), hang=True, crease=.5)
    if not suffix:
        V = H.reshape(-1, 3)
        Q = np.array([(n * 56 + r * 14 + i, n * 56 + r * 14 + (i + 1) % 14, n * 56 + r * 14 + 14 + (i + 1) % 14, n * 56 + r * 14 + 14 + i) for n in range(3) for r in range(3) for i in range(14)])
        add("rib", V, np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]]), crease=.6)
    path = OUT / f"person_{name}{suffix}.glb"
    write_glb(path, prims, f"person_{name}")
    print("PERSON", path.name, sum(len(p[4]) // 3 for p in prims), "triangles", path.stat().st_size // 1024, "kB", flush=True)


want = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else list(POSES)
bpy.ops.wm.read_factory_settings(use_empty=True)
for name in want:
    V, N, F = cast(POSES[name]["balls"], .085)
    X, C, H = finish(name, V, N)
    for suffix, count in (("", 1900), ("_far", 340), ("_dot", 96)):
        Y, T = thin(X, F, count)
        near = np.concatenate([C[((y[:, None] - X[None]) ** 2).sum(2).argmin(1)] for y in np.array_split(Y, max(1, len(Y) // 200))])
        write(name, suffix, Y, T, near, H)
