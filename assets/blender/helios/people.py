"""What the game adds to the designer's people of Helios Forge: three equal heavy limbs from one core, no head, no front.
Any limb is a foot or a hand. Written to public/helios/kit/:

person_turn, _far and _dot: the one that walks. The designer's clay (metaballs to mesh, jointed, worn, split over its
tile), but its limbs stand off its core untouched by any floor, and each point says which limb it belongs to and how far
down it lies, so the page can roll it over and set each foot flat as it lands.
person_<pose>_dot: every pose the designer drew, cut down from its _far for those a few pixels tall.

    blender --background --factory-startup --python assets/blender/helios/people.py

Run it after bring_kit.py has brought new people.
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
    """a limb's middle line, core to cuff"""
    t = np.linspace(0, 1, 25)[:, None]
    c, e = (np.array([p[0], 0, p[1]], float) for p in (core, end))
    return c + (e - c) * t


def body():
    """standing off the ground, one limb straight up"""
    ends = [(math.cos(math.radians(90 + k)) * 1.62, LIFT + math.sin(math.radians(90 + k)) * 1.62) for k in (0, 120, 240)]
    limbs = [limb((0, LIFT), e) for e in ends]
    balls = [(0, y, LIFT, .74) for y in (-.2, .2)]
    for P in limbs:
        for t in np.linspace(.15, 1, 9):
            p = P[int(round(t * 24))]
            r = .70 - .30 * math.sin(math.pi * min(1, t * 1.02)) ** .8 * (1 - .15 * t) - .10 * t
            balls += [(p[0], p[1] - .14, p[2], r), (p[0], p[1] + .14, p[2], r)]
        e, d = P[-1], unit(P[-1] - P[-4])
        f, s, o = unit(np.array([-d[2], 0, d[0]])), np.array([0, 1., 0]), d * .1
        for k in (-1, 0, 1):                                                # the cuff: a blunt cross-bar with three swellings
            balls += [(*(e + f * k * .42 + o), .44), (*(e + f * k * .3 + s * .34 + o), .36), (*(e + f * k * .3 - s * .34 + o), .36)]
    return dict(limbs=limbs, balls=balls)


TURN = body()


def noise3(P, f, seed=0):
    r = np.random.default_rng(seed)
    out = 0
    for i in range(7):
        k = r.normal(size=3) * f * (1 + .5 * i)
        out = out + np.sin(P @ k + r.uniform(0, 6.3)) / (1 + .35 * i)
    return out / 3.2


def where(V):
    """for each point: its limb, how far down that limb it lies (0 core, 1 cuff), and its offset from the limb's line"""
    L = np.stack(TURN["limbs"])
    D = np.linalg.norm(V[:, None, None] - L[None], axis=3)
    k = D.min(2).argmin(1)
    j = D[np.arange(len(V)), k].argmin(1)
    T = np.stack([l[np.minimum(24, np.arange(25) + 1)] - l[np.maximum(0, np.arange(25) - 1)] for l in TURN["limbs"]])
    T /= np.linalg.norm(T, axis=2)[..., None]
    q, along = L[k, j], T[k, j]
    s = ((V - q) * along).sum(1)
    return k, np.clip(j / 24.0 + s / 1.7, 0, 1.3), V - q - s[:, None] * along, T


def finish(V, N):
    """joints as real steps, then colour: where each point lies on its limb decides both. Also the iron band round each cuff"""
    k, t, R, T = where(V)
    side = np.abs(R[:, 1]) / np.maximum(np.linalg.norm(R, axis=1), 1e-6)
    a, b, w = .36, .70, .034
    step = np.where(t < a, .015, np.where(t < b, -.012, 0))
    g = np.exp(-((t - a) / w) ** 2) + np.exp(-((t - b) / w) ** 2)
    groove = np.exp(-(side / .10) ** 2) * (t > a + .03) * (t < b - .03)
    X = V + N * (step - .06 * g - .035 * groove)[:, None]
    n1, n2, n3 = noise3(V, 1.3, 1), noise3(V, 3.6, 2), noise3(V, 7.0, 3)
    mix = lambda c, d, f: c * (1 - f) + np.array(d) * f
    C = np.array([[.013, .013, .015]]) * (1 + .35 * n1 + .25 * n3)[:, None]
    C = mix(C, (.026, .025, .027), clip01(np.where((t > a) & (t < b), 1.0, 0) + n1 * .2, .5, 1) * .5)
    C = mix(C, (.044, .041, .037), clip01(.6 * n2 + .4 * n1, .9, 1.4) * .55)                                           # dust
    C = mix(C, (.062, .060, .057), clip01(t + .22 * n2 + .14 * n3, 1.0, 1.2) * .8)                                     # the grips, worn bright
    up = clip01(n2 + n1 * .5, .25, .7)
    burnt = clip01(t, .38, .5) * clip01(-t, -.98, -.86)
    C = mix(C, (.052, .030, .021), up * burnt * .8)
    C = mix(C, (.005, .005, .005), clip01(n1 + n2 * .6, .28, .55) * up * burnt)
    C = mix(C, (.0015, .0015, .002), np.clip(g * 1.4 + groove * .9, 0, 1)[:, None])
    bands = []
    for i, L in enumerate(TURN["limbs"]):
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
        bands.append(np.stack([c + d_ * s_ + (np.cos(th)[:, None] * e1 + np.sin(th)[:, None] * e2) * (rad + h)[:, None] for s_, h in ((-.11, -.05), (-.085, .02), (.085, .02), (.11, -.05))]))
    return X, np.clip(C, 0, 1), np.array(bands)


def crack(V, F, e, fine):
    """the split over the tile, laid on the shell: a ragged upright lens, wide on the side e = -1, narrow on the other.
    Strips of (matter, points): the tile down in it, then a dark wall, then the broken lip standing up on each side"""
    r = np.random.default_rng(7 + e)
    m = 12 if fine else 5
    t = np.linspace(0, 1, m)
    h, w = (.94, .135) if e < 0 else (.80, .075)
    z = (t - .5) * h
    mid = z * math.tan(r.uniform(-.28, .28)) + (np.interp(t, np.linspace(0, 1, 6), r.uniform(-.055, .055, 6)) if fine else 0)
    wide = w * np.sin(math.pi * np.clip(t, .02, .98)) ** .6 * (r.uniform(.68, 1.18, m) if fine else 1.35)
    A = V[F]
    cross = lambda u, v: u[:, 0] * v[:, 1] - u[:, 1] * v[:, 0]

    def lay(s, k, grow, out):
        """points on the shell, `out` above it"""
        x, up = mid + s * -e * (wide * k + grow), z * (1 + .5 * grow) + LIFT
        P = []
        for p in np.stack([x, up], -1):
            a, b, c = (A[:, i][:, (0, 2)] - p for i in range(3))
            q = np.stack([cross(b, c), cross(c, a), cross(a, b)], -1)
            q /= np.where(np.abs(q.sum(1)) > 1e-9, q.sum(1), np.nan)[:, None]
            y = e * (q * A[:, :, 1]).sum(1)[(q >= 0).all(1)]
            y = y[(y > .3) & (y < 1.12)]
            P.append((p[0], e * ((y.max() if len(y) else .86) + out), p[1]))
        return P

    if not fine:
        return [("split", lay(-1, 1, 0, .03) + lay(1, 1, 0, .03))]
    strips = [("split", lay(-1, .62, 0, .014) + lay(1, .62, 0, .014))]
    for a, b, mat in (((.62, 0, .012), (1.0, .015, .062), "under"), ((1.0, .015, .062), (1.25, .085, -.01), "body")):
        strips += [(mat, lay(-1, *b) + lay(-1, *a)), (mat, lay(1, *a) + lay(1, *b))]
    return strips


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


def write(name, pieces):
    """pieces: (matter, points, triangles, colours or None, limb of each point or None, crease)"""
    prims = []
    for mat, X, T, C, L, crease in pieces:
        v, n, i = corners(X, T, crease)
        more = dict(COLOR_0=np.concatenate([C[v] if C is not None else np.full((len(v), 3), .022), np.ones((len(v), 1))], 1))
        if L is not None:
            more["_LIMB"] = L[v]
        prims.append((mat, eng(X[v]), eng(n), X[v][:, (0, 2)], i, more))
    path = OUT / f"person_{name}.glb"
    write_glb(path, prims, f"person_{name}")
    print("PERSON", path.name, sum(len(p[4]) // 3 for p in prims), "triangles", path.stat().st_size // 1024, "kB", flush=True)


def nearest(Y, X, C):
    return np.concatenate([C[((y[:, None] - X[None]) ** 2).sum(2).argmin(1)] for y in np.array_split(Y, max(1, len(Y) // 200))])


def turner():
    V, N, F = cast(TURN["balls"], .075)
    X, C, H = finish(V, N)
    down = np.array([0, 0, LIFT])
    for suffix, count in (("", 3000), ("_far", 420), ("_dot", 96)):
        Y, T = thin(X, F, count)
        k, t, _, _ = where(Y)
        s = np.clip((t - .55) / .3, 0, 1)
        pieces = [("body", Y - down, T, nearest(Y, X, C), np.stack([k, s * s * (3 - 2 * s)], -1), .9)]
        for e in (-1, 1):
            for mat, P in crack(Y, T, e, not suffix):
                m = len(P) // 2
                i = np.arange(m - 1)
                pieces.append((mat, np.array(P) - down, np.concatenate([np.stack([i, m + i, m + i + 1], -1), np.stack([i, m + i + 1, i + 1], -1)]), None, np.zeros((2 * m, 2)), .5))
        if not suffix:
            for limb_, h in enumerate(H):
                r_, i = (a.ravel() for a in np.meshgrid(np.arange(3), np.arange(14), indexing="ij"))
                q = np.stack([r_ * 14 + i, r_ * 14 + (i + 1) % 14, r_ * 14 + 14 + (i + 1) % 14, r_ * 14 + 14 + i], -1)
                pieces.append(("iron", h.reshape(-1, 3) - down, np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]), None, np.tile([limb_, 1.0], (56, 1)), .6))
        write("turn" + suffix, pieces)


def dot(pose):
    """the designer's far body with a quarter of its triangles; its cracks stay as they are"""
    bpy.ops.import_scene.gltf(filepath=str(OUT / f"person_{pose}_far.glb"))
    o = next(o for o in bpy.context.selected_objects if o.type == "MESH")
    me = o.data
    me.calc_loop_triangles()
    at = np.array([tuple(o.matrix_world @ v.co) for v in me.vertices])
    T, mat = np.array([t.vertices for t in me.loop_triangles]), np.array([t.material_index for t in me.loop_triangles])
    col = me.color_attributes[0]
    C = np.empty(len(col.data) * 4, np.float32)
    col.data.foreach_get("color", C)
    C = C.reshape(-1, 4)[:, :3]
    if col.domain == "CORNER":
        by = np.zeros((len(at), 3), np.float32)
        by[[l.vertex_index for l in me.loops]] = C
        C = by
    pieces = []
    for i, m in enumerate(me.materials):
        name, F = m.name.split(".")[0], T[mat == i]
        if not len(F) or name not in ("body", "split"):
            continue
        used, back = np.unique(np.round(at[F.ravel()], 4), axis=0, return_inverse=True)
        F = back.reshape(-1, 3)
        F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]
        if name == "body":
            Y, F = thin(used, [tuple(map(int, f)) for f in F], 96)
            pieces.append((name, Y, F, nearest(Y, at, C), None, .9))
        else:
            pieces.append((name, used, F, None, None, .5))
    write(pose + "_dot", pieces)
    bpy.data.objects.remove(o)


bpy.ops.wm.read_factory_settings(use_empty=True)
turner()
for file in sorted(OUT.glob("person_*_far.glb")):
    pose = file.stem[7:-4]
    if pose != "turn":
        dot(pose)
