"""World III's shapes, taken from its design scripts as they run. Nothing is modelled again here.

    blender --background --factory-startup --python-exit-code 1 --python shapes.py -- <design folder> <work folder>

Runs the design up to its camera, listens to its own drawing functions, and writes <work>/shapes.npz and <work>/shapes.json.
Design axes throughout: x east, y north, z up from the cloud. What comes back:
  <kind>/bone<level>      the cage of a town at three sizes, and for the smaller ones the nearest corner of the largest
  <kind>/wall             its rooms' outer skin, storey by storey: place, how much garden stands there
  <kind>/trees, vines, falls
  arms<level>             the crown
  lines                   every wire, stay and rope: points, thickness, matter
  people                  the bodies in six poses, once each, and where each one stands
  props/<view>/<matter>   what the design set near an eye
"""
import json, re, sys, time
from pathlib import Path
import bpy
import numpy as np

argv = sys.argv[sys.argv.index("--") + 1:]; SRC, WORK = Path(argv[0]), Path(argv[1]); T0 = time.time(); say = lambda *a: print("info:", *a, "%.0f s" % (time.time() - T0), flush=True)
VIEWS = "arrive,great,run,missing,waiting,cost,after"
OUT, INFO = {}, {"kinds": {}, "held": [], "empty": [], "cities": [], "people": [], "lines": [], "props": [], "marsh": [], "paths": [], "views": {}}
kind_now, view_now, city_now, trees, vines, lines, folk, poses = [None], [None], [True], {}, {}, [], [], {}

def listen(env):
    """Wraps the design's functions so that they tell what they draw."""
    tube, person, tree, vine, district, others, voyager, bake = (env[n] for n in ("tube", "person", "tree_cloud", "vine_curtain", "district", "others", "voyager", "Mod"))
    def tube_(mod, mat, P, N, w, h, k=8, cap=True):
        if mat in ("steel", "bone2", "fall", "signal"):
            P = np.asarray(P, float); lines.append((mat, mod.name, kind_now[0], view_now[0], np.column_stack([P, np.broadcast_to(np.asarray(w, float), len(P))])))
        return tube(mod, mat, P, N, w, h, k, cap)
    def person_(mod, at, h=3.4, yaw=0.0, lean=0.0, crest="back", lean_dir=None):
        folk.append((view_now[0], *map(float, at), float(h), float(yaw), float(lean), crest))
        if crest not in poses:
            dice = env["rng"].bit_generator.state; m = env["Mod"]("pose"); person(m, (0, 0, 0), 1.0, 0.0, 0.0, crest); poses[crest] = m.p; env["rng"].bit_generator.state = dice
        return person(mod, at, h, yaw, lean, crest, lean_dir)
    def tree_(mod, t): trees[kind_now[0]] = np.array(t); return tree(mod, t)
    def vine_(mod, v, *a, **k): vines[kind_now[0]] = np.array(v); return vine(mod, v, *a, **k)
    def district_(kind): kind_now[0] = kind; r = district(kind); kind_now[0] = None; say("town", kind, "trees", len(trees[kind]), "vines", len(vines[kind])); return r
    env.update(tube=tube_, person=person_, tree_cloud=tree_, vine_curtain=vine_, district=district_, voyager=lambda *a: None)

env = {"__file__": str(SRC / "zenith.py"), "__name__": "zenith"}
def play(text):
    if "ROADS, ARMG = [], []" in text:                                  # stage.py: up to its camera, and each view under its own name
        text = text[:text.index("cam = bpy.data.objects.new")].replace("with Props(v): globals()", "with Props(v): _view(v); globals()"); listen(env); env["_view"] = lambda v: view_now.__setitem__(0, v)
    exec(compile(text, "design", "exec"), env)
env["exec"] = play; keep = sys.argv; sys.argv = ["x", "--", "out=unused", "view=" + VIEWS]; play((SRC / "zenith.py").read_text(encoding="utf8")); sys.argv = keep; say("built")

def grab(ob):
    me = ob.data; V = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", V); me.calc_loop_triangles(); T = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get("vertices", T); return V.reshape(-1, 3), T.reshape(-1, 3)
def thinner(ob, tris):
    """The same mesh in about this many triangles."""
    n = sum(len(p.vertices) - 2 for p in ob.data.polygons); m = ob.modifiers.new("d", "DECIMATE"); m.ratio = min(1, tris / n); me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get())); ob.modifiers.clear(); o = bpy.data.objects.new("t", me); V, T = grab(o); say(ob.name, n, "->", len(T)); return V, T
def nearest(A, B):
    """For each corner of A the nearest of B."""
    from mathutils.kdtree import KDTree
    k = KDTree(len(B)); [k.insert(v, i) for i, v in enumerate(B)]; k.balance(); return np.array([k.find(v)[1] for v in A], np.int32)
D = bpy.data; LEVELS = {"G": (44000, 11000, 2200), "M": (20000, 6000, 1400), "S": (9000, 3000, 800), "C": (52000, 13000, 2600)}
def levels(name, ob, sizes):
    V0 = None
    for i, n in enumerate(sizes):
        V, T = thinner(ob, n); OUT[f"{name}/bone{i}/v"], OUT[f"{name}/bone{i}/t"] = V, T
        if i == 0: V0 = V
        else: OUT[f"{name}/bone{i}/near"] = nearest(V, V0)
for k, p in env["SIZES"].items():
    objs = {o.name.split("_", 1)[1].split(".")[0]: o for o in D.collections[k].objects if "_" in o.name}; levels(k, objs["bone"], LEVELS[k])
    V, _ = grab(objs["win"]); m = 24 * p["n"] if k in "GC" else 16 * p["n"]; W = V.reshape(-1, 2, m + 1, 3)[:, 0]             # the foot of each storey's wall
    S, _ = grab(objs["slab"]); O = S.reshape(-1, 4, m + 1, 3)[:, 1]                                                       # and the lip of its floor
    OUT[f"{k}/wall"] = np.concatenate([O, W], -1).astype(np.float32); OUT[f"{k}/trees"] = trees[k].astype(np.float32); OUT[f"{k}/vines"] = vines[k].astype(np.float32); INFO["kinds"][k] = {a: float(p[a]) for a in "LABKr"}
sc = [o for o in D.collections["scaffold"].objects if "bone" in o.name][0]; levels("arms", sc, (230000, 60000, 14000)); say("arms")
for i, o in enumerate(D.collections["J"].objects): OUT["jaw/v"], OUT["jaw/t"] = grab(o)
city = D.collections["CITY"]
def loose(name, objs):
    for o in objs:
        if o.type != "MESH": continue
        mat = o.data.materials[0].name; V, T = grab(o); M = np.array(o.matrix_world); V = V @ M[:3, :3].T + M[:3, 3]; key = f"props/{name}/{mat}"
        if key + "/v" in OUT: T = T + len(OUT[key + "/v"]); V = np.concatenate([OUT[key + "/v"], V]); T = np.concatenate([OUT[key + "/t"], T])
        OUT[key + "/v"], OUT[key + "/t"] = V.astype(np.float32), T
mat4 = lambda o: [round(float(v), 5) for r in o.matrix_world for v in r]
for o in city.objects:
    if o.instance_type == "COLLECTION" and o.instance_collection:
        k = o.instance_collection.name; (INFO["empty"] if k == "J" else INFO["held"]).append([k, mat4(o)])
    elif o.type == "MESH" and not any(s in o.data.materials[0].name for s in ("steel", "bone2", "craft")): loose("city", [o])
INFO["cities"] = [mat4(o) for o in scene_objs] if (scene_objs := [o for o in bpy.context.scene.collection.objects if o.name.startswith("city")]) else []
loose("bare", [o for o in bpy.context.scene.collection.objects if o.name.startswith("bare") and "steel" not in o.name])
for v, objs in env["PROPS"].items():
    loose(v, [o for o in objs if not o.name.startswith(("folk", "mourners", "wait", "sleepers"))]); INFO["props"] += [[v, o.instance_collection.name, mat4(o)] for o in objs if o.type == "EMPTY" and o.instance_collection]
INFO["marsh"] = [[o.instance_collection.name, mat4(o)] for o in env["MARSH"] if o.type == "EMPTY"]; loose("marsh", [o for o in env["MARSH"] if o.type == "MESH" and "boats" in o.name and "lamp" in o.name])
for v, q in env["V"].items(): INFO["views"][v] = [[round(float(x), 2) for x in q["eye"]], [round(float(x), 2) for x in q["at"]], q["fov"], q.get("az", 62)]
names = sorted({(a, b, str(c), str(d)) for a, b, c, d, _ in lines}); at = 0; pts = []
for mat, mod, kind, view, P in lines: INFO["lines"].append([mat, mod, kind, view, at, len(P)]); at += len(P); pts.append(P)
OUT["lines"] = np.concatenate(pts).astype(np.float32); say("lines", len(lines), at, names)
for crest, parts in poses.items():
    for mat, ps in parts.items():
        n = 0; Vs, Ts = [], []
        for V, Q, _ in ps:
            Q = np.asarray(Q)
            if Q.shape[1] > 4: Q = np.concatenate([Q[:, [0, i, i + 1]] for i in range(1, Q.shape[1] - 1)])
            elif Q.shape[1] == 4: Q = np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]])
            Vs.append(V); Ts.append(Q + n); n += len(V)
        OUT[f"pose/{crest}/{mat}/v"], OUT[f"pose/{crest}/{mat}/t"] = np.concatenate(Vs).astype(np.float32), np.concatenate(Ts).astype(np.int32)
INFO["people"] = [[p[0], *[round(v, 3) for v in p[1:7]], p[7]] for p in folk]
INFO["balcony"] = {v: mat4(next(o for o in env["PROPS"][v] if o.name.startswith("balcony"))) for v in ("great", "cost")}
INFO["dark"] = [mat4(o) for o in city.objects if o.instance_type == "COLLECTION" and o.instance_collection and o.instance_collection.name == "D"]
# The city as the cloud sees it: what stands between it and the sky.
at = lambda name, m: (np.pad(OUT[name + "/v"], ((0, 0), (0, 1)), constant_values=1) @ np.array(m).reshape(4, 4).T)[:, :3][OUT[name + "/t"]]
def body(k, m):
    W = OUT[f"{k}/wall"][::12, ::12, :3]; i, j = np.meshgrid(np.arange(len(W) - 1), np.arange(W.shape[1] - 1), indexing="ij"); q = (i * W.shape[1] + j).ravel(); w = W.shape[1]; T = np.concatenate([np.stack([q, q + 1, q + w + 1], -1), np.stack([q, q + w + 1, q + w], -1)])
    return (np.pad(W.reshape(-1, 3), ((0, 0), (0, 1)), constant_values=1) @ np.array(m).reshape(4, 4).T)[:, :3][T]
one = np.concatenate([at("arms/bone1", np.eye(4)), *[f(("G" if k == "D" else k) + s, m) for k, m in INFO["held"] for f, s in ((at, "/bone1"), (body, ""))]])
np.save(WORK / "city.npy", np.concatenate([one, *[(np.pad(one.reshape(-1, 3), ((0, 0), (0, 1)), constant_values=1) @ np.array(m).reshape(4, 4).T)[:, :3].reshape(-1, 3, 3) for m in INFO["cities"]]]).astype(np.float32))
OUT["roads"] = np.concatenate([np.column_stack([P, np.broadcast_to(w, len(P))]) for P, w in env["ROADS"]]).astype(np.float32); INFO["roads"] = [[len(P), i in env["ARMG"]] for i, (P, w) in enumerate(env["ROADS"])]
# The design's own remesh leaves some shapes inside out, which a renderer that shades both sides never shows.
for k in [k[:-2] for k in OUT if k.endswith("/t")]:
    a, b, c = (OUT[k + "/v"].astype(float)[OUT[k + "/t"][:, i]] for i in range(3))
    if (np.cross(a, b) * c).sum() < 0: OUT[k + "/t"] = OUT[k + "/t"][:, ::-1].copy(); say("turned", k)
np.savez(WORK / "shapes.npz", **OUT); (WORK / "shapes.json").write_text(json.dumps(INFO, separators=(",", ":")))
for k in sorted(OUT): print("info:", k, OUT[k].shape, flush=True)
say("DONE held", len(INFO["held"]), "empty", len(INFO["empty"]), "cities", len(INFO["cities"]), "people", len(INFO["people"]), "marsh", len(INFO["marsh"]))
