"""World IV's shapes, taken from its design scripts as they run. Nothing is modelled again here.

Runs world4.py statement by statement up to its scene and listens to its own drawing functions. What comes back:
boxes (centre of the base, size, turn, pattern offset, matter) for instancing, grids and loose quads as meshes, and
what lives: lanes of craft, boats, cable cars, veils of steam, and every hanging body with its hands.
Blender axes throughout: x along the wall, +y out to sea, z up.
"""
import ast
import sys
from pathlib import Path
import numpy as np

SCENE = "# ================================================= scene"
NEAR = {"platform": "great", "canal_all": "canal", "canal_near": "canal", "vigil": "quiet", "cost_all": "cost", "bailers": "cost", "pumps": "pumps", "ribs_near": "ribs", "far_all": "far", "wake": "skip"}
LAMPS = {"lampw", "lamp2", "red", "teal"}


class Shapes:
    def __init__(s):
        s.boxes, s.grids, s.loose, s.lamps = [], [], [], []
        s.lanes, s.cars, s.boats, s.cards, s.bodies = [], [], [], [], []
        s.kits = {}
        s.part = None          # a name for what the script draws without a function round it
        s.taking = None        # while set, everything goes to this kit


def run(src, views, after=False):
    """The script's namespace once its shapes stand, and the Shapes it drew."""
    src = Path(src)
    code = src.read_text(encoding="utf8")
    sh = Shapes()
    argv = sys.argv
    sys.argv = [argv[0], "--", "out=unused", "view=" + ",".join(views), "after=" + ("1" if after else "0")]
    sys.path.insert(0, str(src.parent))
    env = {"__file__": str(src), "__name__": "world4"}
    swap = listen(env, sh)

    def play(text, file):
        for node in ast.parse(text).body:
            if isinstance(node, ast.FunctionDef):
                sh.part = "arm" if node.name == "truss" else None if node.name in ("lowcity", "beam_mesh") else sh.part
            exec(compile(ast.Module([node], []), file, "exec"), env)
            if isinstance(node, ast.FunctionDef) and node.name in swap: env[node.name] = swap[node.name](env[node.name])
    env["exec"] = lambda text: play(text, "near4")
    play(code[: code.index(SCENE)], "world4")
    sys.argv = argv
    return env, sh


def listen(env, sh):
    caught = []

    def group():
        f, names, near = sys._getframe(2), [], False
        while f:
            file, fn = f.f_code.co_filename, f.f_code.co_name
            if file in ("world4", "near4") and fn != "<module>": names.append(fn)
            near = near or file == "near4"
            f = f.f_back
        if sh.taking: return sh.taking
        for n in reversed(names):
            if n in NEAR: return "near:" + NEAR[n]
        return "near:great" if near else sh.part or (names[-1] if names else "loose")

    def quads(_):
        def f(name, P, UV):
            if caught and caught[0] is None: caught.append(UV); return
            sh.loose.append((group(), name, np.asarray(P, np.float32).reshape(-1, 4, 3), np.asarray(UV, np.float32).reshape(-1, 4, 2)))
        return f

    def boxes(raw):
        def f(name, c, s, yaw=None, bottom=False, uv0=None):
            c = np.atleast_2d(np.asarray(c, float)); n = len(c)
            if not n or c.size == 0: return
            caught[:] = [None]; raw(name, c, s, yaw, bottom, uv0)          # the script's own dice are thrown, so nothing after it moves
            off = np.asarray(caught[1], float).reshape(-1, 4, 2)[:n, 0]; caught.clear()
            s = np.broadcast_to(np.atleast_2d(np.asarray(s, float)), (n, 3)); y = np.zeros(n) if yaw is None else np.broadcast_to(np.asarray(yaw, float), (n,))
            (sh.lamps if name in LAMPS else sh.boxes).append((group(), name, np.column_stack([c, s, y, off])))
        return f

    def grid(_):
        def f(name, P, U, V):
            P = np.asarray(P, np.float32); UV = np.stack(np.broadcast_arrays(U, V), -1).astype(np.float32)
            sh.grids.append((group(), name, P, np.broadcast_to(UV, (*P.shape[:2], 2))))
        return f

    def kit(name, raw, *args):
        if name in sh.kits: return
        dice = env["R"].bit_generator.state; sh.taking = "kit:" + name; raw(*args); sh.taking = None; sh.kits[name] = True; env["R"].bit_generator.state = dice

    def skiff(raw):
        def f(p, d, s=1.0):
            kit("skiff", raw, (0, 0, 0), (1, 0, 0), 1.0)
            (sh.lanes[-1]["at"] if sh.lanes and sh.lanes[-1]["open"] else sh.cars).append([*map(float, p), *map(float, d), s])
            dice(raw, p, d, s)
        def dice(raw, p, d, s):
            keep = [list(x) for x in (sh.boxes, sh.lamps)]; raw(p, d, s); sh.boxes[:], sh.lamps[:] = keep
        return f

    def lane(raw):
        def f(pts, pitch=46, s=1.0, cable=False, jitter=.25):
            sh.lanes.append({"at": [], "pitch": pitch, "s": s, "open": True}); raw(pts, pitch, s, cable, jitter); sh.lanes[-1]["open"] = False
        return f

    def boat(raw):
        def f(x, y, yaw, L=26):
            kit("boat", raw, 0.0, 0.0, 0.0, 26.0); sh.boats.append([x, y, yaw, L])
            keep = [list(q) for q in (sh.boxes, sh.lamps, sh.grids, sh.loose)]; raw(x, y, yaw, L); sh.boxes[:], sh.lamps[:], sh.grids[:], sh.loose[:] = keep
        return f

    def body(_):
        def f(o, right, hands, lean=0.0, s=1.0, turn=0.0, load=None, feet=True, m="skin"):
            sh.bodies.append({"group": group(), "o": [*map(float, o)], "right": [*map(float, right)], "hands": [None if h is None else [*map(float, h), *([0.0] * (3 - len(h)))] for h in hands],
                              "lean": float(lean), "s": float(s), "turn": float(turn), "load": load})
        return f

    return {"quads": quads, "boxes": boxes, "grid": grid, "skiff": skiff, "lane": lane, "boat": boat, "body": body, "sea": lambda _: lambda: None, "wake": lambda _: lambda p, d: None,
            "beam_mesh": lambda _: lambda *a: None, "poses": lambda _: lambda: None, "cards": lambda _: lambda name, c, w, h: sh.cards.append([name, *map(float, c), float(w), float(h)]), "card": lambda _: lambda *a: None}


def bars(env):
    """The bars the people live on: where they swing along, where they hang still, and the slanted one where they pass cans."""
    V, UP = env["V3"], env["UP"]; out = []
    x = env["CUT"] + env["CW"] - 6.5 - 3.05; out.append({"group": "canal", "kind": "swing", "at": [(x, -3252, 7.9), (x, -3130, 7.9)]})
    y = env["PY"] + 3.05; out.append({"group": "pumps", "kind": "swing", "at": [(990, y, 7.9), (1086, y, 7.9)]})
    env["stand"]("great"); L, RT = env["L_"], env["RT"]; top = [L(-4.6 - 8 * a ** 2, -2 + 34 * a, 1.7) for a in np.linspace(-.25, 1, 26)]
    out += [{"group": "great", "kind": "swing", "at": [tuple(p + RT * o) for p in top]} for o in (0, 1.5)]
    env["stand"]("ribs"); L = env["L_"]; out.append({"group": "ribs", "kind": "swing", "at": [tuple(L(-9, 6, 3.1)), tuple(L(14, 11, 4.6))]})
    cx, cz = env["CX_"], env["CZ_"]; y = float(env["wy"](cx)) - (env["NT"] - 5) * env["STEP"] - 3.1; out.append({"group": "quiet", "kind": "still", "at": [(cx - 34, y, cz + 6.1), (cx + 178, y, cz + 6.1)]})
    out.append({"group": "cost", "kind": "chain", "at": [(1040, -424.5, 5.4), (1040, -401.5, 13.0)]})
    return out
