"""World I near modules, at true size, for the surface library.

    blender -b --factory-startup --python-exit-code 1 --python assets/blender/meridian/modules.py -- lamp door seat bay shoe pinion hull tools walk

Blender axes: x along the wall, z up, -y out of the wall face (engine +z). One GLB per module in public/models/meridian/.
Every surface object carries `kind` (the library's aKind: 0 plated body, 2 monolith or plain plate, 4 salt crust);
glass is its own node, drawn by the glass material. Extras: `feat` = [x0, x1, bottom y, strength] in engine metres,
the box of the one fitting that weeps on the module itself; `weeps` = more such sources for the wall below.
Their makers lie down and have no hands: grips are round holes, doors are wider than tall, nothing has a step.
"""

import math
import random
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector, noise

sys.path.insert(0, str(Path(__file__).parent))
import glb  # noqa: E402

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / "public" / "models" / "meridian"
TAU = math.tau


def reset(seed):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    random.seed(seed)


def obj(bm, name, kind=0, sharp=0.6):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    o["kind"] = kind
    o["sharp"] = sharp
    return o


def bake(o):
    """Apply every modifier."""
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    o.modifiers.clear()
    o.data = me
    return o


def bevel(o, width, segments=2, angle=35):
    m = o.modifiers.new("bevel", "BEVEL")
    m.width = width
    m.segments = segments
    m.limit_method = "ANGLE"
    m.angle_limit = math.radians(angle)
    m.harden_normals = False
    return bake(o)


def boolean(o, cutter, op="DIFFERENCE"):
    m = o.modifiers.new("bool", "BOOLEAN")
    m.object = cutter
    m.operation = op
    m.solver = "EXACT"
    bake(o)
    bpy.data.objects.remove(cutter)
    return o


def box(size, at=(0, 0, 0), name="box", kind=0, bev=0.0, seg=2, rot=None):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    if rot:
        bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Matrix.Rotation(rot[0], 3, rot[1]), verts=bm.verts)
    bmesh.ops.translate(bm, vec=Vector(at), verts=bm.verts)
    o = obj(bm, name, kind)
    return bevel(o, bev, seg) if bev else o


def cyl(r, depth, at=(0, 0, 0), axis="Y", segs=24, name="cyl", kind=0, bev=0.0, r2=None):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=segs, radius1=r, radius2=r if r2 is None else r2, depth=depth)
    if axis == "Y":
        bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, "X"), verts=bm.verts)
    elif axis == "X":
        bmesh.ops.rotate(bm, cent=(0, 0, 0), matrix=Matrix.Rotation(math.pi / 2, 3, "Y"), verts=bm.verts)
    bmesh.ops.translate(bm, vec=Vector(at), verts=bm.verts)
    o = obj(bm, name, kind)
    return bevel(o, bev, 2) if bev else o


def lathe(profile, segs=64, name="lathe", kind=0, at=(0, 0, 0), squash=(1.0, 1.0), sharp=0.6):
    """Profile of (radius, out) pairs swept round the wall normal (-y). squash scales x and z: ovals."""
    bm = bmesh.new()
    rings = []
    for i in range(segs):
        a = TAU * i / segs
        ring = [bm.verts.new((at[0] + math.cos(a) * r * squash[0], at[1] - out, at[2] + math.sin(a) * r * squash[1])) for r, out in profile]
        rings.append(ring)
    for i in range(segs):
        A, B = rings[i], rings[(i + 1) % segs]
        for j in range(len(profile) - 1):
            bm.faces.new((A[j], A[j + 1], B[j + 1], B[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return obj(bm, name, kind, sharp)


def disc(r, out, segs=48, dome=0.0, name="glass", at=(0, 0, 0), squash=(1.0, 1.0), rings=6):
    """A domed glass disc facing -y; uv spans it 0..1 for the glass shader."""
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new()
    centre = bm.verts.new((at[0], at[1] - out - dome, at[2]))
    grid = []
    for k in range(1, rings + 1):
        f = k / rings
        grid.append([bm.verts.new((at[0] + math.cos(TAU * i / segs) * r * f * squash[0], at[1] - out - dome * (1 - f * f), at[2] + math.sin(TAU * i / segs) * r * f * squash[1])) for i in range(segs)])
    faces = []
    for i in range(segs):
        faces.append(bm.faces.new((centre, grid[0][(i + 1) % segs], grid[0][i])))
        for k in range(rings - 1):
            faces.append(bm.faces.new((grid[k][i], grid[k][(i + 1) % segs], grid[k + 1][(i + 1) % segs], grid[k + 1][i])))
    for f in bm.faces:
        for l in f.loops:
            l[uv].uv = ((l.vert.co.x - at[0]) / (2 * r * squash[0]) + 0.5, (l.vert.co.z - at[2]) / (2 * r * squash[1]) + 0.5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    for f in bm.faces:
        if f.normal.y > 0:
            f.normal_flip()
    return obj(bm, name, 0, 1.2)


def mat_at(o, m):
    o.matrix_world = m @ o.matrix_world
    return o


def lumpy_strip(path, width, height, name="salt", seed=1, gaps=0.25, cell=0.18, lift=(0, 0, 0)):
    """Salt crust: a broken, lumpy ribbon laid along a path of (point, out-of-wall direction) pairs, with real height."""
    bm = bmesh.new()
    rnd = random.Random(seed)
    total = sum((Vector(path[i + 1][0]) - Vector(path[i][0])).length for i in range(len(path) - 1))
    n_along = max(2, int(total / cell))
    n_across = max(3, int(width / cell))
    pts = []
    acc = [0.0]
    for i in range(len(path) - 1):
        acc.append(acc[-1] + (Vector(path[i + 1][0]) - Vector(path[i][0])).length)

    def at(s):
        for i in range(len(path) - 1):
            if s <= acc[i + 1] or i == len(path) - 2:
                t = (s - acc[i]) / max(acc[i + 1] - acc[i], 1e-6)
                p = Vector(path[i][0]).lerp(Vector(path[i + 1][0]), t)
                d = Vector(path[i][1]).lerp(Vector(path[i + 1][1]), t).normalized()
                return p, d

    off = Vector((rnd.random() * 100, rnd.random() * 100, rnd.random() * 100))
    for a in range(n_along + 1):
        s = total * a / n_along
        p, d = at(s)
        row = []
        for b in range(n_across + 1):
            v = b / n_across
            q = p + d * (v * width)
            # Thick in the corner (v = 0), thinning out, lumpy, broken.
            nz = noise.noise(q * 1.7 + off) * 0.5 + noise.noise(q * 5.3 + off) * 0.3 + noise.noise(q * 13.0 + off) * 0.2
            env = (1 - v) ** 1.4 * max(0.0, 0.35 + 0.9 * noise.noise(q * 0.3 + off))
            hgt = max(0.0, height * env * (0.6 + 0.9 * nz))
            if math.sin(v * math.pi) < 0.05:
                hgt *= 0.2
            # Broken: where the crust has gone it sinks below the floor, so its edge is the true contour, not a cell.
            broken = noise.noise(q * 0.45 + off * 2) + 0.15 * noise.noise(q * 2.0)
            hgt = hgt - max(0.0, (-0.55 + gaps * 0.6) - broken) * 1.5 * height - (0.03 if broken < -0.55 + gaps * 0.6 else 0.0)
            q = q + Vector((0, 0, hgt)) + Vector(lift)
            row.append(bm.verts.new(q))
        pts.append(row)
    for a in range(n_along):
        for b in range(n_across):
            q = (pts[a][b].co + pts[a + 1][b + 1].co) / 2
            bm.faces.new((pts[a][b], pts[a + 1][b], pts[a + 1][b + 1], pts[a][b + 1]))
    loose = [v for v in bm.verts if not v.link_faces]
    bmesh.ops.delete(bm, geom=loose, context="VERTS")
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    for f in bm.faces:
        if f.normal.z < 0:
            f.normal_flip()
    return obj(bm, name, 4, 1.2)


def export(name, nodes, extras=None):
    OUT.mkdir(parents=True, exist_ok=True)
    counts = glb.write(str(OUT / f"{name}.glb"), nodes, extras)
    print(f"MODULE {name}: " + ", ".join(f"{k} {v} tris" for k, v in counts.items()))


# ---------------------------------------------------------------- 1. the rim lamp, the measure: 4.0 glass, 5.2 frame


def lamp_frame(segs, dogs, conduits, prefix):
    parts = []
    # Bezel: from the glass seat out over a rolled lip, down a heavy shoulder to the backing flange on the wall.
    prof = [(1.98, 0.40), (2.02, 0.62), (2.10, 0.78), (2.22, 0.84), (2.36, 0.80), (2.46, 0.66), (2.52, 0.40), (2.56, 0.18), (2.60, 0.16), (2.62, 0.02), (2.62, -0.05)]
    parts.append(lathe(prof, segs, f"{prefix}bezel", 2))
    # The inner throat between glass and lip, darker by its own shape.
    parts.append(lathe([(1.97, 0.36), (1.99, 0.56)], segs, f"{prefix}throat", 2))
    if dogs:
        # Eight clamp dogs, square lugs bridging bezel and flange, each with a round pin. Two were replaced: offset.
        for i in range(8):
            a = TAU * (i + 0.5) / 8 + (0.06 if i in (2, 5) else 0)
            c, s = math.cos(a), math.sin(a)
            r = 2.62
            m = Matrix.Translation((c * r, 0, s * r)) @ Matrix.Rotation(-a, 4, "Y")
            lug = box((0.46, 0.5, 0.36), (0, -0.25, 0), f"{prefix}dog{i}", 2, 0.05)
            mat_at(lug, m)
            pin = cyl(0.09, 0.62, (0, -0.31, 0), "Y", 10, f"{prefix}pin{i}", 2)
            mat_at(pin, m @ Matrix.Translation((0.08, 0, 0)))
            parts += [lug, pin]
        # The junction box at the upper right, where the feed leaves the conduit.
        jb = box((0.9, 0.55, 1.1), (2.55, -0.3, 2.35), f"{prefix}junction", 2, 0.06)
        parts.append(jb)
        parts.append(cyl(0.12, 0.7, (2.55, -0.3, 2.95), "Z", 10, f"{prefix}feed", 2))
    if conduits:
        # Two conduits run the whole row, one above and one below, clipped to the wall: lamps every 14 m join up.
        for z in (2.92, -2.92):
            parts.append(cyl(0.1, 14.0, (0, -0.16, z), "X", 8 if segs < 64 else 12, f"{prefix}conduit", 2))
            if segs >= 64:
                for x in (-5.0, -1.4, 1.4, 5.0):
                    parts.append(box((0.22, 0.3, 0.32), (x, -0.12, z), f"{prefix}clip", 2, 0.03))
    return parts


def build_lamp():
    reset(11)
    near = lamp_frame(96, True, True, "n_")
    glass = disc(2.0, 0.42, 64, 0.07, "n_glass", rings=8)
    far = lamp_frame(28, False, True, "f_")
    fglass = disc(2.0, 0.42, 20, 0.07, "f_glass", rings=2)
    feat = {"feat": [-1.4, 1.4, -2.2, 1.0], "weeps": [[0.0, -2.7, 0.9, 1.0], [2.55, 1.8, 0.4, 0.6]]}
    export("rim-lamp", {"frame": (near, feat), "glass": ([glass], {"glass": "lamp"}), "frame-far": (far, feat), "glass-far": ([fglass], {"glass": "lamp"})})


# ---------------------------------------------------------------- 2. the oval door, 3.6 x 2.0, three grip holes


def build_door():
    reset(12)
    sq = (1.8, 1.0)
    parts = []
    # Rim: a heavy oval collar, chamfered, set proud of the wall.
    rim = lathe([(1.0, 0.05), (1.0, 0.22), (1.06, 0.34), (1.16, 0.38), (1.28, 0.34), (1.36, 0.16), (1.42, 0.0), (1.42, -0.05)], 72, "rim", 2, squash=sq)
    parts.append(rim)
    # The leaf, sunk a hand's depth inside the collar, slightly domed, with three round grip holes.
    leaf = lathe([(0.0, 0.2), (0.6, 0.19), (0.9, 0.16), (0.99, 0.1), (0.99, 0.0)], 72, "leaf", 2, squash=sq)
    leaf = bake(leaf)
    for i, (x, z) in enumerate([(-0.42, -0.18), (0.42, -0.18), (0.0, 0.3)]):
        c = cyl(0.17, 0.6, (x, 0.0, z), "Y", 20, f"hole{i}")
        boolean(leaf, c)
    for i, (x, z) in enumerate([(-0.42, -0.18), (0.42, -0.18), (0.0, 0.3)]):
        parts.append(lathe([(0.17, 0.0), (0.17, 0.2), (0.21, 0.24)], 20, f"holelip{i}", 2, at=(x, 0.0, z)))
        parts.append(cyl(0.18, 0.04, (x, 0.0, z), "Y", 20, f"holebottom{i}", 2))
    parts.append(leaf)
    # Six dogs round the collar: swing bars that bear on the leaf.
    for i in range(6):
        a = TAU * i / 6 + 0.3
        p = Vector((math.cos(a) * 1.18 * 1.8, -0.36, math.sin(a) * 1.18))
        lug = box((0.34, 0.26, 0.3), (0, 0, 0), f"dog{i}", 2, 0.04)
        lug.matrix_world = Matrix.Translation(p) @ Matrix.Rotation(-a, 4, "Y")
        bar = box((0.5, 0.1, 0.12), (-0.22, -0.12, 0), f"bar{i}", 2, 0.02)
        bar.matrix_world = Matrix.Translation(p) @ Matrix.Rotation(-a, 4, "Y")
        parts += [lug, bar]
    # The small round lamp above, a rim lamp in miniature, and its glass.
    parts.append(lathe([(0.2, 0.12), (0.22, 0.2), (0.28, 0.22), (0.33, 0.12), (0.34, 0.0)], 32, "smalllamp", 2, at=(0, 0, 1.58)))
    glass = disc(0.21, 0.13, 24, 0.03, "glass", at=(0, 0, 1.58), rings=3)
    salt = lumpy_strip([((-2.0, -0.05, -1.4), (0, -1, 0.15)), ((2.0, -0.05, -1.4), (0, -1, 0.15))], 0.7, 0.16, "salt", 5, 0.1, 0.12)
    export("oval-door", {"door": (parts + [salt], {"feat": [-1.9, 1.9, -1.0, 0.9], "weeps": [[-1.3, -0.9, 0.5, 0.8], [1.3, -0.9, 0.5, 0.8], [0.0, 1.35, 0.3, 0.5]]}), "glass": ([glass], {"glass": "lamp"})})


# ---------------------------------------------------------------- 3. the seat, 6.0 x 2.6 x 2.0, worn by bodies that lie down


def build_seat():
    reset(13)
    # Modelled as one shell, section by section: outer flank, a thick rolled rim, the bowl, the other rim, the other flank.
    # The bowl fades out at both ends so the ends close by themselves; the head end rises. Then worn smooth.
    bm = bmesh.new()
    n = 36
    rows = []
    W, th = 1.3, 0.3

    def ss(e0, e1, x):
        t = min(1.0, max(0.0, (x - e0) / (e1 - e0)))
        return t * t * (3 - 2 * t)

    for i in range(n + 1):
        t = i / n
        x = -3.0 + 6.0 * t
        top = 0.9 + 1.1 * ss(0.35, 1.0, t) ** 1.2
        env = ss(0.0, 0.16, t) * ss(1.0, 0.8, t)
        wi = max(0.02, (W - th) * env)
        floor = top - max(0.05, (top - 0.42) * env)
        half = [(W, 0.0), (W, top * 0.55), (W - 0.03, top - 0.18), (W - th * 0.3, top - 0.02), (W - th * 0.62, top),
                (wi + 0.04, top - 0.07), (wi, top - 0.28), (wi * 0.92, floor + (top - floor) * 0.45), (wi * 0.7, floor + 0.06), (wi * 0.35, floor + 0.005)]
        loop = [(y, z) for y, z in half] + [(0.0, floor)] + [(-y, z) for y, z in reversed(half)] + [(-W * 0.55, 0.0), (0.0, 0.0), (W * 0.55, 0.0)]
        rows.append([bm.verts.new((x, y, z)) for y, z in loop])
    m = len(rows[0])
    for i in range(n):
        for k in range(m):
            bm.faces.new((rows[i][k], rows[i][(k + 1) % m], rows[i + 1][(k + 1) % m], rows[i + 1][k]))
    bm.faces.new(rows[0][::-1])
    bm.faces.new(rows[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    shell = obj(bm, "shell", 2)
    r = shell.modifiers.new("remesh", "REMESH")
    r.mode = "VOXEL"
    r.voxel_size = 0.04
    sm = shell.modifiers.new("lap", "SMOOTH")
    sm.factor = 0.7
    sm.iterations = 8
    d = shell.modifiers.new("dec", "DECIMATE")
    d.ratio = 0.075
    bake(shell)
    shell["kind"] = 2
    shell["sharp"] = 1.4
    plinth = box((6.3, 2.8, 0.2), (0.0, 0, 0.0), "plinth", 2, 0.05)
    salt = lumpy_strip([((-3.2, 1.4, 0.06), (0, 1, 0.05)), ((3.2, 1.4, 0.06), (0, 1, 0.05))], 0.35, 0.16, "salt1", 3, 0.25, 0.1)
    salt2 = lumpy_strip([((3.2, -1.4, 0.06), (0, -1, 0.05)), ((-3.2, -1.4, 0.06), (0, -1, 0.05))], 0.3, 0.12, "salt2", 4, 0.35, 0.1)
    salt3 = lumpy_strip([((-3.15, -1.35, 0.06), (-1, 0, 0.05)), ((-3.15, 1.35, 0.06), (-1, 0, 0.05))], 0.3, 0.14, "salt3", 6, 0.25, 0.1)
    export("seat", {"seat": ([shell, plinth, salt, salt2, salt3], {"feat": [0, 0, 0, 0]})})


# ---------------------------------------------------------------- 4. a 60 x 40 bay of the cradle's hollow north face, with its ledge


BAY_PROFILE = [  # (out of the wall, height): from under the ledge nose up the concave face; the lamp band groove at 24 to 27
    (24.0, -3.0), (24.0, 1.4), (23.85, 1.8), (23.5, 1.92), (14.0, 2.0), (6.5, 2.1), (4.6, 2.45), (3.2, 3.3), (2.1, 4.9), (1.25, 7.0), (0.6, 10.0),
    (0.2, 14.0), (0.0, 18.0), (0.02, 23.6), (0.08, 23.8), (-0.5, 24.2), (-0.55, 26.8), (0.1, 27.2), (0.18, 27.5), (0.45, 31.0), (0.95, 35.0), (1.7, 40.0),
]


def build_bay():
    reset(14)
    W = 60.0
    xs = [-30 + 60 * i / 12 for i in range(13)]
    bm = bmesh.new()
    grid = [[bm.verts.new((x, -d, z)) for d, z in BAY_PROFILE] for x in xs]
    for i in range(len(xs) - 1):
        for j in range(len(BAY_PROFILE) - 1):
            bm.faces.new((grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    for f in bm.faces:
        if f.normal.y > 0.01 or (abs(f.normal.y) < 0.01 and f.normal.z < -0.5):
            f.normal_flip()
    face = obj(bm, "face", 0, 0.5)
    parts = [face]

    def on_face(z):
        """Out-of-wall distance of the face at height z."""
        for (d0, z0), (d1, z1) in zip(BAY_PROFILE, BAY_PROFILE[1:]):
            if z0 <= z <= z1 and z1 > z0:
                return d0 + (d1 - d0) * (z - z0) / (z1 - z0)
        return 0.0

    # The hatch: a low rounded service hatch, wider than tall, flush in its own frame.
    hz, hx = 13.0, 17.0
    hd = on_face(hz)
    parts.append(lathe([(0.0, 0.06), (0.55, 0.06), (0.6, 0.02)], 40, "hatchleaf", 2, at=(hx, -hd, hz), squash=(1.5, 1.0)))
    parts.append(lathe([(0.6, 0.0), (0.62, 0.14), (0.7, 0.18), (0.82, 0.12), (0.86, -0.1)], 40, "hatchrim", 2, at=(hx, -hd, hz), squash=(1.5, 1.0)))
    for i in range(4):
        a = TAU * i / 4 + TAU / 8
        parts.append(box((0.22, 0.2, 0.18), (hx + math.cos(a) * 1.18, -hd - 0.18, hz + math.sin(a) * 0.78), f"hdog{i}", 2, 0.03))
    # The repair: a patch of poorer plate laid over a crack, stitched with rows of round lugs.
    rz, rx = 15.0, -13.0
    rd = on_face(rz)
    patch = box((5.2, 0.12, 3.6), (rx, -rd - 0.06, rz), "patch", 2, 0.04, rot=(math.radians(4), "Y"))
    uvl = patch.data.uv_layers.new()
    for poly in patch.data.polygons:
        for li in poly.loop_indices:
            v = patch.data.vertices[patch.data.loops[li].vertex_index].co
            uvl.data[li].uv = ((v.x - rx) / 5.2 + 0.5, (v.z - rz) / 3.6 + 0.5)
    parts.append(patch)
    for k in range(9):
        for side in (-1, 1):
            parts.append(cyl(0.07, 0.12, (rx - 2.3 + k * 0.575, -rd - 0.12, rz + side * 1.65), "Y", 8, f"lug{k}{side}", 2))
    # The crack the patch did not quite cover, as a thin dark groove running on below it.
    parts.append(box((0.05, 0.03, 3.0), (rx + 1.4, -on_face(11.8) + 0.005, 11.8), "crack", 2, rot=(math.radians(-12), "Y")))
    # The spout: a trough that throws the rim's gutter water clear of the face, high on the bay.
    sz, sx = 36.0, 6.0
    sd = on_face(sz)
    trough = box((1.3, 2.6, 0.9), (sx, -sd - 1.1, sz), "spout", 2, 0.08)
    inner = box((0.8, 3.0, 0.6), (sx, -sd - 1.3, sz + 0.35), "spoutcut")
    boolean(trough, inner)
    parts.append(trough)
    parts.append(box((2.2, 0.5, 1.6), (sx, -sd - 0.1, sz + 0.1), "spoutcollar", 2, 0.1))
    # Salt: thickest in the corner where ledge meets face, a broken crust along the ledge nose at the waterline.
    corner = [((x, -4.6, 2.3), (0, -1, 0.05)) for x in (-30, -15, 0, 15, 30)]
    parts.append(lumpy_strip(corner, 3.0, 0.42, "saltcorner", 21, 0.55, 0.16))
    nose = [((x, -23.4, 1.92), (0, 1, 0.0)) for x in (-30, 0, 30)]
    parts.append(lumpy_strip(nose, 1.6, 0.14, "saltnose", 22, 0.45, 0.2))
    up = [((x, -3.3, 3.3), (0, 0.45, 1)) for x in (-30, 0, 30)]
    parts.append(lumpy_strip(up, 1.2, 0.14, "saltclimb", 23, 0.9, 0.16))
    feat = {"feat": [sx - 0.6, sx + 0.6, sz - 0.5, 1.0], "weeps": [[sx, sz - 0.4, 0.9, 1.0], [hx, hz - 0.8, 1.6, 0.6], [rx, rz - 1.8, 4.0, 0.5]]}
    export("cradle-bay", {"bay": (parts, feat)})


# ---------------------------------------------------------------- 5. the slat shoe with its ear light, and a slat's end in its frame


def build_shoe():
    reset(15)
    parts = []
    body = box((6.0, 4.0, 5.0), (0, 0, 0), "shoe", 2, 0.25, 3)
    parts.append(body)
    parts.append(cyl(1.5, 4.6, (0, 0, 0.6), "X", 40, "collar", 2, 0.08))
    parts.append(cyl(0.7, 7.6, (0, 0, 0.6), "X", 28, "axle", 2, 0.05))
    for s in (-1, 1):
        parts.append(box((0.5, 4.4, 1.0), (s * 2.0, 0, 2.6), f"strap{s}", 2, 0.06))
        parts.append(box((6.4, 0.6, 0.6), (0, s * 2.1, -2.3), f"foot{s}", 2, 0.08))
    parts.append(lathe([(0.3, 0.0), (0.34, 0.12), (0.42, 0.14), (0.48, 0.05), (0.5, -0.05)], 32, "earbezel", 2, at=(-1.6, -2.0, 1.4)))
    eglass = disc(0.31, 0.1, 24, 0.04, "earglass", at=(-1.6, -2.0, 1.4), rings=3)
    shoe_feat = {"feat": [-3.0, 3.0, -2.5, 0.8], "weeps": [[-1.6, 1.0, 0.4, 0.6]]}
    # The slat's end: frame rails 1.6 deep along its length, the end stile, the glass 0.4 thick.
    slat = []
    L, D = 10.0, 28.0
    for s in (-1, 1):
        slat.append(box((L, 1.6, 1.6), (4.5 + L / 2, 0, s * (D / 2 - 0.8) + 0.6), f"rail{s}", 2, 0.08))
        slat.append(box((L, 0.5, 0.4), (4.5 + L / 2, -0.9, s * (D / 2 - 1.8) + 0.6), f"lip{s}", 2, 0.03))
    slat.append(box((1.0, 1.6, D), (4.0, 0, 0.6), "stile", 2, 0.08))
    slat.append(box((2.0, 2.0, 3.0), (3.4, 0, 0.6), "boss", 2, 0.12))
    sglass = box((L - 0.3, 0.4, D - 3.2), (4.65 + L / 2, 0, 0.6), "slatglass")
    export("slat-shoe", {"shoe": (parts, shoe_feat), "earglass": ([eglass], {"glass": "lamp"}), "slat-end": (slat, {"feat": [0, 0, 0, 0]}), "slat-glass": ([sglass], {"glass": "slat"})})


# ---------------------------------------------------------------- 6. pinion house, hull ribs on their stand, tool row, salvaged walkway


def build_pinion():
    reset(16)
    parts = []
    house = box((40.0, 30.0, 30.0), (0, 0, 15.0), "house", 0, 1.2, 3)
    parts.append(house)
    # The pinion, half out of the house on its east side, teeth like the bull gear's.
    parts.append(cyl(7.0, 6.0, (20.5, 0, 15.0), "X", 48, "pinion", 2, 0.2))
    for i in range(28):
        a = TAU * i / 28
        t = box((5.6, 1.0, 1.6), (21.0, math.cos(a) * 7.5, 15.0 + math.sin(a) * 7.5), f"tooth{i}", 2, 0.12, rot=(a, "X"))
        parts.append(t)
    for s in (-1, 1):
        parts.append(box((42.0, 1.6, 2.4), (0, s * 15.4, 28.0), f"cornice{s}", 2, 0.3))
        parts.append(box((1.6, 31.0, 30.0), (s * 12.0, 0, 15.0), f"rib{s}", 2, 0.3))
    # The ear: a glass eye 2 m across in a heavy bezel on the north face, at the height a lying body reaches.
    parts.append(lathe([(1.0, 0.1), (1.05, 0.4), (1.25, 0.5), (1.5, 0.3), (1.6, 0.0), (1.6, -0.1)], 48, "eyebezel", 2, at=(-4.0, -15.0, 4.0)))
    eye = disc(1.0, 0.12, 40, 0.18, "eye", at=(-4.0, -15.0, 4.0), rings=5)
    export("pinion-house", {"house": (parts, {"feat": [-6.0, -2.0, 2.5, 1.0]}), "eye": ([eye], {"glass": "lamp"})})


def build_hull():
    reset(17)
    parts = []
    # Eighteen metres of keel and its ribs: a long low hull for long low bodies, begun and left.
    keel = []
    for i in range(19):
        x = -9 + i
        keel.append(((x, 0, 1.6 + 0.4 * (x / 9) ** 2), (0, 0, 1)))
    k = box((18.4, 0.5, 0.6), (0, 0, 1.7), "keel", 2, 0.08)
    parts.append(k)
    for i in range(9):
        x = -8 + i * 2
        w = 2.4 * (1 - (x / 10.5) ** 2) + 0.4
        h = 2.2 * (1 - (x / 12) ** 2) + 0.4
        prof = []
        for j in range(13):
            a = math.pi * j / 12
            prof.append(Vector((x, math.cos(a) * w, 1.8 + h * (1 - math.sin(a)) ** 0.7 * 0 + h * (1 - math.sin(a)))))
        bm = bmesh.new()
        sec = [Vector((0, -0.09, -0.12)), Vector((0, 0.09, -0.12)), Vector((0, 0.09, 0.12)), Vector((0, -0.09, 0.12))]
        loops = []
        for p in prof:
            loops.append([bm.verts.new(p + Vector((s.y, 0, s.z)) + Vector((0, 0, 0))) for s in sec])
        for a in range(len(loops) - 1):
            for b in range(4):
                bm.faces.new((loops[a][b], loops[a][(b + 1) % 4], loops[a + 1][(b + 1) % 4], loops[a + 1][b]))
        bm.faces.new(loops[0][::-1])
        bm.faces.new(loops[-1])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        parts.append(obj(bm, f"rib{i}", 2))
    for x in (-6.0, 0.0, 6.0):
        parts.append(box((0.7, 3.2, 0.5), (x, 0, 1.15), f"cradle{x}", 2, 0.06))
        for s in (-1, 1):
            parts.append(box((0.5, 0.5, 1.3), (x, s * 1.3, 0.65), f"leg{x}{s}", 2, 0.05))
    export("hull-frame", {"hull": (parts, {"feat": [0, 0, 0, 0]})})


def build_tools():
    reset(18)
    parts = [box((4.2, 1.4, 0.08), (0, 0, 0.04), "mat", 2, 0.02)]
    # Laid out in a row, longest first. Tools for a body with no hands: rings to be held in a jaw, hooks, a scraper.
    parts.append(cyl(0.04, 3.6, (0.0, -0.5, 0.12), "X", 8, "rod", 2))
    parts.append(lathe([(0.14, 0.0), (0.18, 0.03), (0.18, -0.03)], 16, "rodring", 2, at=(1.85, 0.5 - 0.5, 0.12)))
    parts[-1].matrix_world = Matrix.Translation((0, -0.5 + 0.5, 0)) @ Matrix.Rotation(math.pi / 2, 4, "X")
    parts.append(cyl(0.035, 2.8, (-0.3, -0.2, 0.11), "X", 8, "hookshaft", 2))
    parts.append(box((0.08, 0.3, 0.06), (1.1, -0.05, 0.11), "hook", 2, 0.02))
    parts.append(box((0.9, 0.36, 0.04), (-1.4, 0.15, 0.1), "scraper", 2, 0.03))
    parts.append(cyl(0.03, 1.6, (-0.4, 0.15, 0.1), "X", 8, "scrapershaft", 2))
    for i, x in enumerate((0.6, 1.1, 1.5)):
        parts.append(cyl(0.14 - i * 0.03, 0.05, (x, 0.42, 0.1), "Z", 20, f"gauge{i}", 2))
    parts.append(cyl(0.12, 0.5, (-1.7, 0.45, 0.14), "X", 12, "weight", 2, 0.02))
    export("tool-row", {"tools": (parts, {"feat": [0, 0, 0, 0]})})


def build_walk():
    reset(19)
    parts = []
    for s in (-1, 1):
        parts.append(box((30.0, 0.4, 0.5), (0, s * 1.2, -0.3), f"beam{s}", 2, 0.04))
    x = -15.0
    i = 0
    rnd = random.Random(4)
    while x < 15.0:
        w = rnd.choice((2.2, 3.1, 1.6, 4.0, 2.6))
        w = min(w, 15.0 - x + 0.3)
        p = box((w + 0.25, 3.0 + rnd.uniform(-0.3, 0.2), 0.08 + rnd.uniform(0, 0.06)), (x + w / 2, rnd.uniform(-0.15, 0.15), 0.05 + 0.02 * i % 2), f"plate{i}", 2, 0.02,
                rot=(rnd.uniform(-0.04, 0.04), "Z"))
        uvl = p.data.uv_layers.new()
        for poly in p.data.polygons:
            for li in poly.loop_indices:
                v = p.data.vertices[p.data.loops[li].vertex_index].co
                uvl.data[li].uv = ((v.x - (x + w / 2)) / (w + 0.25) + 0.5, v.y / 3.0 + 0.5)
        parts.append(p)
        if rnd.random() < 0.5:
            parts.append(box((0.3, 3.2, 0.05), (x + w, 0, 0.14), f"strap{i}", 2, 0.01))
        x += w
        i += 1
    export("walkway", {"walk": (parts, {"feat": [0, 0, 0, 0]})})


# ---------------------------------------------------------------- from the harbour: the small ledge lamp, the mooring post, a long low craft


def build_ledge_lamp():
    reset(20)
    # A round glass lamp on a short stem, set on the ledges at lying-body height: a rim lamp in miniature.
    parts = [cyl(0.16, 0.08, (0, 0, 0.04), "Z", 20, "foot", 2, 0.02, r2=0.13)]
    parts.append(cyl(0.05, 0.42, (0, 0, 0.29), "Z", 12, "stem", 2))
    cage = lathe([(0.0, 0.0), (0.2, 0.02), (0.24, 0.0)], 20, "cup", 2)
    cage.matrix_world = Matrix.Translation((0, 0, 0.5)) @ Matrix.Rotation(-math.pi / 2, 4, "X")
    parts.append(cage)
    cap = lathe([(0.0, 0.03), (0.12, 0.02), (0.15, 0.0)], 20, "cap", 2)
    cap.matrix_world = Matrix.Translation((0, 0, 0.86)) @ Matrix.Rotation(math.pi / 2, 4, "X")
    parts.append(cap)
    for i in range(3):
        a = TAU * i / 3
        parts.append(box((0.03, 0.03, 0.36), (math.cos(a) * 0.19, math.sin(a) * 0.19, 0.68), f"bar{i}", 2))
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=20, v_segments=12, radius=0.18)
    uv = bm.loops.layers.uv.new()
    for f in bm.faces:
        for l in f.loops:
            l[uv].uv = (l.vert.co.x / 0.36 + 0.5, l.vert.co.z / 0.36 + 0.5)
    bmesh.ops.translate(bm, vec=(0, 0, 0.68), verts=bm.verts)
    bulb = obj(bm, "bulb", 0, 1.2)
    export("ledge-lamp", {"lamp": (parts, {"feat": [-0.16, 0.16, 0.0, 0.6]}), "glass": ([bulb], {"glass": "lamp"})})


def build_post():
    reset(21)
    # A mooring post: a squat drum with a flared head and a ring hung from it, salt round its foot.
    parts = [lathe([(0.0, 0.0), (0.42, 0.0), (0.44, 0.06), (0.34, 0.18), (0.3, 0.7), (0.36, 0.82), (0.46, 0.9), (0.44, 1.0), (0.0, 1.02)], 32, "drum", 2)]
    parts[0].matrix_world = Matrix.Rotation(-math.pi / 2, 4, "X")
    ring = lathe([(0.2, -0.04), (0.24, -0.04), (0.24, 0.04), (0.2, 0.04)], 24, "ring", 2)
    ring.matrix_world = Matrix.Translation((0.36, 0, 0.55)) @ Matrix.Rotation(math.pi / 2, 4, "Z")
    parts.append(ring)
    parts.append(cyl(0.05, 0.2, (0.33, 0, 0.75), "X", 8, "eye", 2))
    salt = lumpy_strip([((0.45 * math.cos(a), 0.45 * math.sin(a), 0.0), (math.cos(a), math.sin(a), 0.1)) for a in [TAU * i / 16 for i in range(17)]], 0.45, 0.12, "salt", 7, 0.25, 0.08)
    export("mooring-post", {"post": (parts + [salt], {"feat": [-0.3, 0.3, 0.8, 0.8]})})


def build_craft():
    reset(22)
    # A long low craft for long low bodies: 9 m, a shallow pointed shell with a deep rubbed rim, no seat, no mast.
    bm = bmesh.new()
    n, m = 30, 14
    rows = []
    for i in range(n + 1):
        t = i / n
        x = -4.5 + 9.0 * t
        w = 0.85 * math.sin(math.pi * t) ** 0.62
        d = 0.42 * math.sin(math.pi * t) ** 0.5
        row = []
        for k in range(m + 1):
            a = math.pi * k / m
            row.append(bm.verts.new((x, -math.cos(a) * w, 0.5 - d * math.sin(a) ** 0.8)))
        rows.append(row)
    for i in range(n):
        for k in range(m):
            bm.faces.new((rows[i][k], rows[i + 1][k], rows[i + 1][k + 1], rows[i][k + 1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    hull = obj(bm, "hull", 2, 1.0)
    sol = hull.modifiers.new("solid", "SOLIDIFY")
    sol.thickness = 0.07
    bake(hull)
    hull["kind"] = 2
    rim = []
    for side in (-1, 1):
        rim.append(box((6.4, 0.12, 0.08), (0, side * 0.72, 0.53), f"rub{side}", 2, 0.03))
    export("long-craft", {"craft": ([hull] + rim, {"feat": [0, 0, 0, 0]})})


BUILDERS = {"lamp": build_lamp, "door": build_door, "seat": build_seat, "bay": build_bay, "shoe": build_shoe, "pinion": build_pinion, "hull": build_hull, "tools": build_tools, "walk": build_walk, "ledgelamp": build_ledge_lamp, "post": build_post, "craft": build_craft}

if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else list(BUILDERS)
    for a in args:
        BUILDERS[a]()
