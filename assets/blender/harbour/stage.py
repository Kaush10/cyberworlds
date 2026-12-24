"""The bay in a Cycles scene: its materials, the ring's stand-in at a lean, the photographed sky, the sun, the lamps.

Shared by the stills (still.py) and the bake (bake.py). The sky is "Belfast Sunset (Pure Sky)" (Poly Haven, CC0),
turned so its sunset sits under the sun; fetch it to tmp/sky/.
"""

import math
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import bay  # noqa: E402
import look  # noqa: E402

# Toward the sun, Blender axes: north-west, 46 degrees north of west, 7 up.
SUN_AZ, SUN_EL = 46.0, 7.0
SUN = Vector((-math.cos(math.radians(SUN_AZ)) * math.cos(math.radians(SUN_EL)),
              math.sin(math.radians(SUN_AZ)) * math.cos(math.radians(SUN_EL)),
              math.sin(math.radians(SUN_EL)))).normalized()
SUN_COLOR = (1.0, 0.72, 0.47)
SUN_STRENGTH = 6.8
LAMP_W, LAMP_COLOR = 420.0, (1.0, 0.55, 0.2)
SKY_CLAMP, SKY_TINT = 12.0, (1.08, 0.97, 0.9)
look.SUN = SUN
RING = ("lens", "edge", "mullion", "rim")
# Sky, haze and sun fitted to the approved renders in linear light: within a few per cent on sky, sea and stone.
HAZE = 0.00004  # density at the water, per metre; it thins with height
SKY_STRENGTH = 0.35


def mesh_object(scene, name, V, F, smooth=False):
    me = bpy.data.meshes.new(name)
    me.from_pydata(V, [], F)
    me.validate()
    me.materials.append(bpy.data.materials.get(name) or bpy.data.materials.new(name))
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    scene.collection.objects.link(ob)
    return ob


def face_out(me):
    """Winds every face outward: closed shapes away from their inside, open sheets towards the sea and the sky.
    Cycles shades both sides alike, but a bake lights only the side a face is wound to, and the engine draws only it."""
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    seen = set()
    for f0 in bm.faces:
        if f0 in seen:
            continue
        seen.add(f0)
        piece, todo = [], [f0]
        while todo:
            f = todo.pop()
            piece.append(f)
            for e in f.edges:
                for o in e.link_faces:
                    if o not in seen:
                        seen.add(o)
                        todo.append(o)
        if all(len(e.link_faces) == 2 for f in piece for e in f.edges):
            continue
        out = 0.0
        for f in piece:
            c = f.calc_center_median()
            sea = Vector((bay.CX - c.x, bay.CY - c.y, 0)).normalized()
            out += f.calc_area() * f.normal.dot(sea + Vector((0, 0, 1)))
        if out < 0:
            bmesh.ops.reverse_faces(bm, faces=piece)
    bm.to_mesh(me)
    bm.free()


def materials(lean, clay=False):
    M = lambda n: bpy.data.materials.get(n) or bpy.data.materials.new(n)
    if clay:
        for n in ("wall", "rim", "paving", "seat", "craft", "hollow", "iron", "rod", "leaf", "mullion", "rope", "net", "weed", "shard"):
            look.plain(M(n), (.42, .4, .37), .8)
    else:
        lo, hi = (.27, .26, .235), (.6, .58, .53)
        arc = (bay.CX, bay.CY, bay.R)
        look.weathered_stone(M("wall"), lo, hi, plate=(9, 5), arc=arc)
        look.weathered_stone(M("rim"), lo, hi, plate=(26, 12))
        look.weathered_stone(M("paving"), (.15, .14, .125), (.3, .28, .25), plate=(3.4, 3.4), wet_floor=True, seam=False)
        look.weathered_stone(M("seat"), (.2, .18, .15), (.36, .33, .28), plate=(9, 9), seam=False)
        look.weathered_stone(M("craft"), (.08, .07, .06), (.2, .18, .15), plate=(3, .6), seam=False)
        look.iron(M("iron"), worn=(.93, .76))
        look.iron(M("rod"), worn=(.93, .76))
        look.iron(M("mullion"))
        look.iron(M("leaf"), (.05, .04, .032), worn=(.93, .76))
        look.plain(M("rope"), (.2, .15, .095), .85)
        look.plain(M("net"), (.13, .1, .07), .85)
        look.plain(M("weed"), (.05, .04, .016), .4)
        look.plain(M("shard"), (.012, .04, .032), .12)
        look.weathered_stone(M("hollow"), (.05, .05, .047), (.1, .1, .092), plate=(9, 5), arc=arc)
    look.plain(M("dark"), (.004, .004, .004), .9)
    look.plain(M("slit"), (1, .6, .3), .5, emit=((1, .5, .18), 30))
    look.plain(M("lamp"), (1, .6, .3), .5, emit=((1, .55, .2), 90))
    look.plain(M("edge"), (.1, .3, .22), .12, emit=((.12, .5, .36), .05))
    sea(M("sea"))
    glass(M("lens"), lean)


def glass(mat, lean, gloss=0.22, river=330.0):
    """The ring's glass as seen from under it: the far sky enlarged, a few stars and a warm river of them."""
    sn = math.sin(math.radians(lean))
    mat.use_nodes = True
    g = look.G(mat.node_tree)
    p = g.xyz(g.n("ShaderNodeNewGeometry").outputs["Position"])
    s = g.math("DIVIDE", p.outputs[1], sn)
    uv = g.combine(p.outputs[0], s, 0.0)

    def stars(scale, r, k, seed):
        v = g.nt.nodes.new("ShaderNodeTexVoronoi")
        g.put(v.inputs["Vector"], g.n("ShaderNodeMapping", uv, (seed, seed * 2, 0)).outputs[0])
        g.put(v.inputs["Scale"], scale)
        rnd = g.n("ShaderNodeSeparateColor", v.outputs["Color"]).outputs[0]
        return g.math("MULTIPLY", g.range(v.outputs["Distance"], r, 0), g.math("MULTIPLY", g.math("POWER", rnd, 6.0), k))

    t = math.radians(35)
    across = g.math("ADD", g.math("MULTIPLY", p.outputs[0], math.sin(t)), g.math("MULTIPLY", s, -math.cos(t)))
    across = g.math("ADD", across, g.math("MULTIPLY", g.noise(uv, .004, 4), 220.0))
    dist = g.math("ABSOLUTE", g.math("SUBTRACT", across, river))
    flow = g.math("POWER", g.range(dist, 300, 0), 2.0)
    cloud = g.range(g.noise(uv, .016, 7, .65), .42, .75)
    st = g.math("ADD", stars(.05, .06, 60, 3), g.math("ADD", stars(.13, .1, 14, 9), g.math("MULTIPLY", flow, g.math("ADD", stars(.32, .2, 14, 5), g.math("MULTIPLY", cloud, .16)))))
    warm = g.mix(flow, (.75, .95, .85), (1, .72, .42))
    deep = g.range(g.noise(uv, .006, 3), .3, .7, .006, .02)
    em = g.n("ShaderNodeVectorMath", warm, g.combine(st, st, st), operation="MULTIPLY").outputs[0]
    base = g.n("ShaderNodeVectorMath", (.25, 1, .72), g.combine(deep, deep, deep), operation="MULTIPLY").outputs[0]
    em = g.n("ShaderNodeVectorMath", em, base, operation="ADD").outputs[0]
    e = g.n("ShaderNodeEmission", em, 1.0)
    e.name = "starlight"
    gl = g.n("ShaderNodeBsdfGlossy", (.55, .8, .7), .06)
    lw = g.n("ShaderNodeLayerWeight", .25)
    mx = g.n("ShaderNodeMixShader", g.math("ADD", .02, g.math("MULTIPLY", lw.outputs["Fresnel"], gloss)), e, gl)
    g.put(g.n("ShaderNodeOutputMaterial").inputs["Surface"], mx)


def sky_turn(rgb):
    """How far to turn the photograph about the vertical so its brightest point (the sunset) lies under the sun.
    rgb: its pixels, row 0 at the bottom. Cycles finds azimuth a at u = 0.5 - a / tau."""
    H, W = rgb.shape[:2]
    _, c = np.unravel_index(np.argmax(rgb[H // 2:].sum(2)), (H - H // 2, W))
    return (math.pi - math.tau * (c + .5) / W) - math.atan2(SUN.y, SUN.x)


def sky(scene, path=bay.SKY, strength=1.0):
    """The photographed sky, turned so the sunset lies under the sun, clamped and warmed a little."""
    w = bpy.data.worlds.new("dusk")
    scene.world = w
    w.use_nodes = True
    g = look.G(w.node_tree)
    im = bpy.data.images.load(str(path))
    W, H = im.size
    px = np.empty(W * H * 4, np.float32)
    im.pixels.foreach_get(px)
    tc = g.n("ShaderNodeTexCoord")
    mp = g.nt.nodes.new("ShaderNodeMapping")
    g.put(mp.inputs["Vector"], tc.outputs["Generated"])
    mp.inputs["Rotation"].default_value = (0, 0, sky_turn(px.reshape(H, W, 4)[..., :3]))
    t = g.nt.nodes.new("ShaderNodeTexEnvironment")
    t.image = im
    g.put(t.inputs["Vector"], mp.outputs[0])
    lim = g.n("ShaderNodeVectorMath", t.outputs[0], (SKY_CLAMP,) * 3, operation="MINIMUM").outputs[0]
    lim = g.n("ShaderNodeVectorMath", lim, SKY_TINT, operation="MULTIPLY").outputs[0]
    bg = g.n("ShaderNodeBackground", lim, strength)
    bg.name = "sky"
    g.put(g.n("ShaderNodeOutputWorld").inputs["Surface"], bg)


def sea(mat, chop=.55):
    mat.use_nodes = True
    g = look.G(mat.node_tree)
    Pn = g.n("ShaderNodeNewGeometry").outputs["Position"]
    m1 = g.n("ShaderNodeMapping", Pn, None, (0, 0, .5), (.6, 1.5, 1)).outputs[0]
    gust = g.range(g.noise(Pn, .004, 3), .35, .65, .35, 1.0)
    h = g.math("ADD", g.math("MULTIPLY", g.noise(m1, .09, 3), 3.2), g.math("ADD", g.math("MULTIPLY", g.noise(m1, .45, 4), .75), g.math("MULTIPLY", g.noise(Pn, 2.2, 4), .13)))
    b = g.set(g.n("ShaderNodeBump"), Strength=1.0, Distance=chop, Height=g.math("MULTIPLY", h, gust))
    p = look.principled(g, (.004, .017, .014), .06, b)
    p.inputs["IOR"].default_value = 1.33
    p.inputs["Specular IOR Level"].default_value = .42


def lamps(scene, the_bay):
    """A glowing ball and a point light at each lamp that is on."""
    me = bpy.data.meshes.new("lampball")
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(bpy.data.materials.get("lamp") or bpy.data.materials.new("lamp"))
    out = []
    for foot, h, r, on in the_bay.lamps:
        p = (foot[0], foot[1], foot[2] + h)
        o = bpy.data.objects.new("lamp", me)
        o.location = p
        o.scale = (r,) * 3
        o.visible_shadow = False
        scene.collection.objects.link(o)
        if on:
            light = bpy.data.lights.new("l", "POINT")
            light.energy, light.color, light.shadow_soft_size = LAMP_W, LAMP_COLOR, r
            lo = bpy.data.objects.new("l", light)
            lo.location = p
            scene.collection.objects.link(lo)
            out.append(lo)
    return out


def turn_rods(me, rods, lean):
    """Turns each roof beam about its point in the rib's head, by as much as the ring has risen."""
    turn = Matrix.Rotation(math.radians(bay.LEAN - lean), 3, "X")
    for v, r in zip(me.vertices, me.attributes["rod"].data):
        if r.value:
            at = Vector(rods[r.value - 1])
            v.co = at + turn @ (v.co - at)
    me.update()


def stage(lean=bay.LEAN, clay=False, haze=HAZE, sea_plane=True, sky_strength=SKY_STRENGTH):
    """A fresh scene with the bay, the ring's stand-in at `lean`, sky, sun and lamps. Returns (scene, the bay)."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.preferences.addon_enable(module="cycles")
    scene = bpy.context.scene
    b = bay.build()
    for name, (V, F) in b.groups.items():
        me = mesh_object(scene, name, V, F, smooth=True).data
        if name == "rod":  # which roof beam each point belongs to, counted from 1
            n = len(V) // len(b.rods)
            me.attributes.new("rod", "INT", "POINT").data.foreach_set("value", [i // n + 1 for i in range(len(V))])
        if name in b.wear:
            at = np.zeros((len(V), 3), np.float32)
            for i, w in b.wear[name].items():
                at[i, :2] = w
            me.attributes.new("wear", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", at.ravel())
        face_out(me)
        if name != "rope":  # its few sides are to look round
            me.set_sharp_from_angle(angle=math.radians(32))
    for name, (V, F) in bay.ring(lean).groups.items():
        mesh_object(scene, name, V, F, smooth=name == "rim")
    if sea_plane:
        mesh_object(scene, "sea", [(-9000, -9000, 0), (9000, -9000, 0), (9000, 9000, 0), (-9000, 9000, 0)], [(0, 1, 2, 3)])
    lamps(scene, b)
    materials(lean, clay)
    sky(scene, strength=sky_strength)
    look.sun_lamp(scene, SUN_STRENGTH)
    bpy.data.lights["sun"].color = SUN_COLOR
    if haze:
        look.haze(scene, haze, 420)
    scene.cycles.volume_step_rate = 4
    scene.cycles.volume_bounces = 1
    return scene, b
