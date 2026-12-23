"""The look of the harbour: its materials, sky and air, shared by the offline still and the bake.

Everything is procedural except the fine grain, which comes from the surface library's CC0 scan layers
(tmp/surface/layers/*.png, made by assets/surface/grain.py: R albedo detail, G height detail, 0.5 = mean).
Weathering is laid in large masses: water stain run down from every lip, the tide band and its salt line, green in
the wet low corners, pale worn edges. The sun is the ring's (assets/blender/traced/light.py); the sky is an evening one.
"""

import math
import os
import sys
from pathlib import Path

import bpy

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(HERE.parent / "traced"))
import light  # noqa: E402

LAYERS = ROOT / "tmp" / "surface" / "layers"
# The sun of the leaning ring: west-north-west, 9 degrees up, at dusk (Blender axes, toward the sun). It reaches in
# under the glass from the open north-west and rakes the arches and ledges.
from mathutils import Vector  # noqa: E402
SUN = Vector((-0.92 * math.cos(math.radians(9)), 0.39 * math.cos(math.radians(9)), math.sin(math.radians(9)))).normalized()
# The quay edge runs east-north-east; its horizontal direction, for laying plates on the wall.
ALONG = (0.919, 0.394)


class G:
    """A small node graph builder: G(nt).n('ShaderNodeMath', operation='MULTIPLY', inputs...)"""

    def __init__(self, nt):
        self.nt = nt
        self.nt.nodes.clear()

    def n(self, kind, *ins, out=None, **props):
        node = self.nt.nodes.new(kind)
        for k, v in props.items():
            setattr(node, k, v)
        for i, v in enumerate(ins):
            if v is None:
                continue
            self.put(node.inputs[i], v)
        return node

    def put(self, sock, v):
        if isinstance(v, bpy.types.NodeSocket):
            self.nt.links.new(v, sock)
        elif isinstance(v, bpy.types.Node):
            self.nt.links.new(v.outputs[0], sock)
        else:
            if hasattr(sock, "default_value"):
                dv = sock.default_value
                if isinstance(v, (int, float)) and hasattr(dv, "__len__"):
                    v = [v] * len(dv)
                elif isinstance(v, tuple) and hasattr(dv, "__len__") and len(v) == 3 and len(dv) == 4:
                    v = (*v, 1.0)
                sock.default_value = v

    def set(self, node, **named):
        for k, v in named.items():
            self.put(node.inputs[k.replace("_", " ")], v)
        return node

    # shorthands
    def math(self, op, a, b=None, clamp=False):
        return self.n("ShaderNodeMath", a, b, operation=op, use_clamp=clamp)

    def vmath(self, op, a, b=None):
        node = self.n("ShaderNodeVectorMath", a, b, operation=op)
        return node

    def mix(self, fac, a, b):
        node = self.nt.nodes.new("ShaderNodeMix")
        node.data_type = "RGBA"
        self.put(node.inputs["Factor"], fac)
        self.put(node.inputs[6], a)
        self.put(node.inputs[7], b)
        return node.outputs[2]

    def mixf(self, fac, a, b):
        node = self.nt.nodes.new("ShaderNodeMix")
        node.data_type = "FLOAT"
        self.put(node.inputs["Factor"], fac)
        self.put(node.inputs[2], a)
        self.put(node.inputs[3], b)
        return node.outputs[0]

    def ramp(self, fac, stops, interp="LINEAR"):
        node = self.n("ShaderNodeValToRGB", fac)
        cr = node.color_ramp
        cr.interpolation = interp
        els = cr.elements
        while len(els) > 1:
            els.remove(els[-1])
        els[0].position, els[0].color = stops[0][0], (*stops[0][1], 1) if len(stops[0][1]) == 3 else stops[0][1]
        for pos, col in stops[1:]:
            e = els.new(pos)
            e.color = (*col, 1) if len(col) == 3 else col
        return node.outputs[0]

    def range(self, v, a, b, c=0.0, d=1.0, clamp=True):
        node = self.n("ShaderNodeMapRange", v, a, b, c, d)
        node.clamp = clamp
        return node.outputs[0]

    def noise(self, vec, scale, detail=4.0, rough=0.55, dims="3D", w=None):
        node = self.nt.nodes.new("ShaderNodeTexNoise")
        node.noise_dimensions = dims
        self.put(node.inputs["Vector"], vec)
        self.put(node.inputs["Scale"], scale)
        self.put(node.inputs["Detail"], detail)
        self.put(node.inputs["Roughness"], rough)
        if w is not None:
            self.put(node.inputs["W"], w)
        return node.outputs["Fac"]

    def xyz(self, v):
        return self.n("ShaderNodeSeparateXYZ", v)

    def combine(self, x, y, z):
        return self.n("ShaderNodeCombineXYZ", x, y, z).outputs[0]


def image(name):
    path = LAYERS / f"{name}.png"
    img = bpy.data.images.get(path.name) or bpy.data.images.load(str(path))
    img.colorspace_settings.name = "Non-Color"
    return img


def grain(g, name, scale, vec):
    """Box-projected scan layer: returns (albedo detail -0.5..0.5, height detail -0.5..0.5)."""
    t = g.nt.nodes.new("ShaderNodeTexImage")
    t.image = image(name)
    t.projection = "BOX"
    t.projection_blend = 0.3
    t.interpolation = "Cubic"
    g.put(t.inputs["Vector"], g.n("ShaderNodeMapping", vec, None, None, (scale, scale, scale)))
    sep = g.n("ShaderNodeSeparateColor", t.outputs["Color"])
    return g.math("SUBTRACT", sep.outputs[0], 0.5), g.math("SUBTRACT", sep.outputs[1], 0.5)


def principled(g, base, rough, normal=None, metal=0.0, emit=None, spec=0.5):
    b = g.n("ShaderNodeBsdfPrincipled")
    g.set(b, Base_Color=base, Roughness=rough, Metallic=metal)
    b.inputs["Specular IOR Level"].default_value = spec
    if normal is not None:
        g.put(b.inputs["Normal"], normal)
    if emit is not None:
        g.put(b.inputs["Emission Color"], emit[0])
        g.put(b.inputs["Emission Strength"], emit[1])
    out = g.n("ShaderNodeOutputMaterial")
    g.put(out.inputs["Surface"], b)
    return b


def weathered_stone(mat, base_lo, base_hi, plate=(7.6, 3.8), wet_floor=False, detail=1.0, seam=True, arc=None):
    """Pale stone plate, old and wet: plates with dark seams, stain run down from every lip, a tide band and salt line,
    green in the wet low corners, pale worn edges. One graph for the wall, the paving, the seats and the ring's cradle."""
    mat.use_nodes = True
    g = G(mat.node_tree)
    geo = g.n("ShaderNodeNewGeometry")
    P = geo.outputs["Position"]
    Nrm = geo.outputs["Normal"]
    p = g.xyz(P)
    nz = g.xyz(Nrm).outputs[2]
    up = g.range(nz, 0.75, 0.95)
    along = g.math("ADD", g.math("MULTIPLY", p.outputs[0], ALONG[0]), g.math("MULTIPLY", p.outputs[1], ALONG[1]))
    if arc:  # plates laid along a bay: (centre x, centre y, radius)
        along = g.math("MULTIPLY", g.math("ARCTAN2", g.math("SUBTRACT", p.outputs[0], arc[0]), g.math("SUBTRACT", arc[1], p.outputs[1])), arc[2])
    z = p.outputs[2]
    # plates: a brick pattern on the wall (along, z), on the floor (x, y)
    wall_uv = g.combine(along, z, 0.0)
    floor_uv = g.combine(p.outputs[0], p.outputs[1], 0.0)
    uv = g.n("ShaderNodeMix", data_type="VECTOR")
    g.put(uv.inputs["Factor"], up)
    g.put(uv.inputs[4], wall_uv)
    g.put(uv.inputs[5], floor_uv)
    uvo = uv.outputs[1]
    brick = g.nt.nodes.new("ShaderNodeTexBrick")
    brick.offset = 0.5
    brick.squash = 1.0
    g.put(brick.inputs["Vector"], uvo)
    g.set(brick, Color1=(0.0, 0.0, 0.0), Color2=(1.0, 1.0, 1.0), Mortar=(0.0, 0.0, 0.0), Scale=1.0, Mortar_Size=0.018 if seam else 0.0,
          Mortar_Smooth=0.3, Bias=0.0, Brick_Width=plate[0], Row_Height=plate[1])
    seam_m = g.math("SUBTRACT", 1.0, brick.outputs["Fac"])  # 1 in the seam
    per_plate = g.n("ShaderNodeRGBToBW", brick.outputs["Color"]).outputs[0]
    # grain
    ga, gh = grain(g, "plate", 0.3, P)
    ca, ch = grain(g, "cast", 0.13, P)
    # large masses
    big = g.noise(P, 0.012, 3, 0.5)
    mid = g.noise(P, 0.06, 4, 0.6)
    # vertical runs: noise stretched tall
    stretched = g.n("ShaderNodeMapping", P, None, None, (1.0, 1.0, 0.05)).outputs[0]
    runs = g.noise(stretched, 0.9, 5, 0.6)
    runs2 = g.noise(stretched, 0.25, 3, 0.5)
    run_m = g.range(g.math("ADD", g.math("MULTIPLY", runs, 0.6), g.math("MULTIPLY", runs2, 0.6)), 0.6, 0.74)
    # how far below the lip of a ledge (the risers are 4 m: strongest just under each lip)
    below = g.math("SUBTRACT", 1.0, g.math("FRACT", g.math("DIVIDE", g.math("SUBTRACT", z, 2.0), 4.0)))
    lip_m = g.math("MULTIPLY", g.math("POWER", g.math("SUBTRACT", 1.0, below), 1.5), g.range(z, 24.0, 20.0))
    stain = g.math("MAXIMUM", g.math("MULTIPLY", run_m, g.range(big, 0.42, 0.58, 0.0, 1.0)), g.math("MULTIPLY", lip_m, g.range(runs, 0.45, 0.62, 0.0, 0.9)))
    soak = g.math("MULTIPLY", g.range(big, 0.5, 0.62), g.range(runs2, 0.35, 0.6, 0.4, 1.0))
    stain = g.math("MAXIMUM", stain, soak)
    stain = g.math("MULTIPLY", stain, g.math("SUBTRACT", 1.0, g.math("MULTIPLY", up, 0.6)), clamp=True)
    # tide band and salt line; wet low corners from occlusion
    tide = g.range(z, 2.4, 0.9)
    salt_line = g.math("MULTIPLY", g.range(g.math("ABSOLUTE", g.math("SUBTRACT", z, 1.25 + 0.0)), 0.55, 0.15), g.range(mid, 0.3, 0.6))
    ao = g.n("ShaderNodeAmbientOcclusion", None, 14.0)
    ao.samples = 8
    occl = g.math("SUBTRACT", 1.0, ao.outputs["AO"])
    low = g.range(z, 9.0, 2.0)
    green = g.math("MULTIPLY", g.math("MULTIPLY", g.range(occl, 0.15, 0.6), low), g.range(mid, 0.35, 0.65), clamp=True)
    green = g.math("MAXIMUM", green, g.math("MULTIPLY", tide, 0.8))
    # worn pale edges
    bev = g.n("ShaderNodeBevel", 0.09)
    bev.samples = 6
    edge = g.range(g.vmath("DOT_PRODUCT", bev.outputs[0], Nrm).outputs["Value"], 0.985, 0.85)
    # colour
    tone = g.math("ADD", g.math("MULTIPLY", per_plate, 0.5), g.math("MULTIPLY", mid, 0.5))
    col = g.mix(g.range(tone, 0.25, 0.75), base_lo, base_hi)
    bright = g.math("ADD", 1.0, g.math("MULTIPLY", g.math("ADD", ga, g.math("MULTIPLY", ca, 0.9)), 1.6 * detail))
    col = g.n("ShaderNodeVectorMath", col, g.combine(bright, bright, bright), operation="MULTIPLY").outputs[0]
    col = g.mix(g.math("MULTIPLY", stain, 0.95), col, (0.032, 0.03, 0.026))
    col = g.mix(green, col, (0.035, 0.045, 0.025))
    col = g.mix(g.math("MULTIPLY", seam_m, 0.5), col, (0.05, 0.046, 0.04))
    col = g.mix(g.range(occl, 0.1, 0.75, 0.0, 0.92), col, (0.012, 0.012, 0.011))
    col = g.mix(g.math("MULTIPLY", salt_line, 0.7), col, (0.55, 0.54, 0.5))
    col = g.mix(g.math("MULTIPLY", edge, 0.55), col, base_hi)
    rough = g.math("ADD", 0.62, g.math("MULTIPLY", ga, 0.4))
    rough = g.mixf(stain, rough, 0.58)
    rough = g.mixf(tide, rough, 0.22)
    if wet_floor:
        # wet stone underfoot: dark, glossy, with standing water in the hollows
        pud = g.range(g.math("ADD", g.noise(P, 0.35, 3, 0.5), g.math("MULTIPLY", gh, 0.5)), 0.5, 0.56)
        isl = geo.outputs["Random Per Island"]
        col = g.n("ShaderNodeVectorMath", col, g.combine(*(g.math("ADD", 0.35, g.math("MULTIPLY", isl, 0.25)),) * 3), operation="MULTIPLY").outputs[0]
        col = g.mix(g.math("MULTIPLY", pud, 0.6), col, (0.012, 0.012, 0.011))
        rough = g.mixf(up, rough, g.mixf(pud, 0.2, 0.02))
    else:
        # ledges and lips that face up stay wet and dark
        wetup = g.math("MULTIPLY", up, g.range(z, 24.0, 18.0))
        col = g.mix(g.math("MULTIPLY", wetup, 0.5), col, (0.03, 0.03, 0.028))
        rough = g.mixf(wetup, rough, 0.18)
    h = g.math("ADD", g.math("MULTIPLY", gh, 0.6 * detail), g.math("MULTIPLY", g.math("SUBTRACT", 1.0, seam_m), 1.0))
    bump = g.set(g.n("ShaderNodeBump"), Strength=0.35, Distance=0.03, Height=h, Normal=bev.outputs[0])
    principled(g, col, rough, bump, spec=0.32)
    dbg = os.environ.get("HARBOUR_DEBUG")
    if dbg:
        out = [n for n in g.nt.nodes if n.bl_idname == "ShaderNodeOutputMaterial"][0]
        e = g.n("ShaderNodeEmission", {"stain": stain, "green": green, "edge": edge, "seam": seam_m, "occl": occl, "col": col}[dbg], 1.0)
        g.put(out.inputs["Surface"], e)


def iron(mat, base=(0.028, 0.025, 0.022)):
    mat.use_nodes = True
    g = G(mat.node_tree)
    geo = g.n("ShaderNodeNewGeometry")
    P = geo.outputs["Position"]
    st = g.n("ShaderNodeMapping", P, None, None, (1.0, 1.0, 0.08)).outputs[0]
    rust = g.range(g.noise(st, 1.6, 5, 0.6), 0.5, 0.75)
    blotch = g.range(g.noise(P, 0.7, 4, 0.6), 0.4, 0.7)
    bev = g.n("ShaderNodeBevel", 0.03)
    bev.samples = 6
    edge = g.range(g.vmath("DOT_PRODUCT", bev.outputs[0], geo.outputs["Normal"]).outputs["Value"], 0.99, 0.9)
    col = g.mix(g.math("MULTIPLY", g.math("MAXIMUM", rust, g.math("MULTIPLY", blotch, 0.5)), 0.8), base, (0.09, 0.045, 0.02))
    col = g.mix(g.math("MULTIPLY", edge, 0.6), col, (0.16, 0.15, 0.13))
    rough = g.mixf(rust, 0.42, 0.8)
    metal = g.mixf(rust, 0.65, 0.1)
    bump = g.set(g.n("ShaderNodeBump"), Strength=0.2, Distance=0.01, Height=g.noise(P, 8.0, 3, 0.5), Normal=bev.outputs[0])
    principled(g, col, rough, bump, metal=metal)


def plain(mat, col, rough, emit=None, metal=0.0):
    mat.use_nodes = True
    g = G(mat.node_tree)
    principled(g, col, rough, emit=emit, metal=metal)


def water(mat):
    """Black mirror water: very dark, very smooth, a long low swell and fine chop to draw the lamps out in streaks."""
    mat.use_nodes = True
    g = G(mat.node_tree)
    geo = g.n("ShaderNodeNewGeometry")
    P = geo.outputs["Position"]
    s1 = g.n("ShaderNodeMapping", P, None, None, (0.5, 1.6, 1.0)).outputs[0]
    w1 = g.noise(s1, 0.9, 4, 0.55)
    w2 = g.noise(P, 4.5, 3, 0.5)
    h = g.math("ADD", w1, g.math("MULTIPLY", w2, 0.25))
    bump = g.set(g.n("ShaderNodeBump"), Strength=0.32, Distance=0.12, Height=h)
    b = principled(g, (0.006, 0.022, 0.018), 0.05, bump, spec=0.42)
    b.inputs["IOR"].default_value = 1.33


def volume_steam(mat):
    mat.use_nodes = True
    g = G(mat.node_tree)
    tc = g.n("ShaderNodeTexCoord")
    gen = g.xyz(tc.outputs["Generated"])
    # thin at the mouth, spreading and fading with height; drifting west with the evening air
    hgt = gen.outputs[2]
    r = g.vmath("LENGTH", g.combine(g.math("SUBTRACT", gen.outputs[0], 0.5), g.math("SUBTRACT", gen.outputs[1], 0.5), 0.0)).outputs["Value"]
    radius = g.math("ADD", 0.08, g.math("MULTIPLY", hgt, 0.4))
    core = g.range(g.math("DIVIDE", r, radius), 1.0, 0.2)
    turb = g.range(g.noise(tc.outputs["Object"], 0.7, 5, 0.65), 0.35, 0.75)
    fade = g.math("MULTIPLY", g.range(hgt, 1.0, 0.25), g.range(hgt, 0.0, 0.03))
    dens = g.math("MULTIPLY", g.math("MULTIPLY", core, turb), g.math("MULTIPLY", fade, 2.2))
    v = g.n("ShaderNodeVolumePrincipled")
    g.set(v, Color=(0.7, 0.7, 0.7), Density=g.math("MULTIPLY", dens, 0.5), Anisotropy=0.3)
    out = g.n("ShaderNodeOutputMaterial")
    g.put(out.inputs["Volume"], v)


def sky(scene, exposure=0.42):
    """An evening sky over the sea: the sun low in the south-west behind the cradle, peach at the horizon, a deck of
    torn cloud lit pink from below on the sun's side, slate-violet away from it."""
    w = bpy.data.worlds.new("evening")
    scene.world = w
    w.use_nodes = True
    g = G(w.node_tree)
    tc = g.n("ShaderNodeTexCoord")
    D = tc.outputs["Generated"]
    d = g.xyz(D)
    skyt = g.nt.nodes.new("ShaderNodeTexSky")
    skyt.sky_type = "MULTIPLE_SCATTERING"
    sun = SUN
    skyt.sun_elevation = math.asin(sun.z)
    skyt.sun_rotation = math.atan2(sun.x, -sun.y)
    skyt.sun_disc = False
    skyt.air_density = 1.4
    skyt.aerosol_density = 3.0
    base = g.n("ShaderNodeVectorMath", skyt.outputs[0], (1.15, 0.92, 0.84), operation="MULTIPLY").outputs[0]
    # cloud deck: directions projected onto a plane 2 km up
    dz = g.math("MAXIMUM", d.outputs[2], 0.015)
    uvc = g.combine(g.math("DIVIDE", d.outputs[0], dz), g.math("DIVIDE", d.outputs[1], dz), 0.0)
    cl = g.noise(g.n("ShaderNodeMapping", uvc, None, None, (1.0, 2.2, 1.0)).outputs[0], 0.55, 8, 0.62)
    cl2 = g.noise(uvc, 2.4, 4, 0.6)
    cover = g.range(g.math("ADD", cl, g.math("MULTIPLY", cl2, 0.3)), 0.5, 0.68)
    horizon = g.math("MULTIPLY", g.range(d.outputs[2], 0.0, 0.05), g.range(d.outputs[2], 0.55, 0.25))
    cover = g.math("MULTIPLY", cover, horizon)
    sundot = g.vmath("DOT_PRODUCT", D, tuple(sun)).outputs["Value"]
    warm = g.range(sundot, -0.2, 0.95)
    lit = g.mix(warm, (0.055, 0.045, 0.055), (1.6, 0.7, 0.4))
    under = g.mix(g.range(cl2, 0.3, 0.75), lit, g.mix(warm, (0.05, 0.045, 0.06), (0.32, 0.22, 0.24)))
    col = g.mix(cover, base, under)
    bg = g.n("ShaderNodeBackground", col, exposure)
    out = g.n("ShaderNodeOutputWorld")
    g.put(out.inputs["Surface"], bg)


def haze(scene, density=0.00012, top=500.0):
    """Haze over the sea, thin and warm, scattering forward toward the sun: a slab of air 9 km wide (a volume on
    the world itself would swallow the sky at infinity)."""
    me = bpy.data.meshes.new("haze")
    S = 9000.0
    v = [(-S + 1500, -S, -2), (S + 1500, -S, -2), (S + 1500, S, -2), (-S + 1500, S, -2)]
    v += [(x, y, top) for x, y, _ in v]
    f = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    me.from_pydata(v, [], f)
    mat = bpy.data.materials.new("haze")
    mat.use_nodes = True
    g = G(mat.node_tree)
    tc = g.n("ShaderNodeTexCoord")
    z = g.xyz(tc.outputs["Object"]).outputs[2]
    dens = g.math("MULTIPLY", g.n("ShaderNodeMath", g.math("MULTIPLY", z, -1.0 / 160.0), operation="EXPONENT"), density)
    vol = g.n("ShaderNodeVolumePrincipled")
    g.set(vol, Color=(0.85, 0.8, 0.76), Density=dens, Anisotropy=0.6)
    out = g.n("ShaderNodeOutputMaterial")
    g.put(out.inputs["Volume"], vol)
    me.materials.append(mat)
    ob = bpy.data.objects.new("haze", me)
    scene.collection.objects.link(ob)
    ob.visible_shadow = False


def sun_lamp(scene, strength=5.0):
    for o in list(scene.objects):
        if o.type == "LIGHT" and o.data.type == "SUN":
            bpy.data.objects.remove(o)
    data = bpy.data.lights.new("sun", "SUN")
    data.energy = strength
    data.color = (1.0, 0.66, 0.42)
    data.angle = math.radians(0.6)
    ob = bpy.data.objects.new("sun", data)
    scene.collection.objects.link(ob)
    ob.rotation_mode = "QUATERNION"
    ob.rotation_quaternion = SUN.to_track_quat("Z", "Y")


def lens_glass(mat):
    """Green-black glass holding the enlarged far sky: a few stars, mostly at its edge, a faint band of them."""
    mat.use_nodes = True
    g = G(mat.node_tree)
    tc = g.n("ShaderNodeTexCoord")
    P = tc.outputs["Object"]
    vor = g.nt.nodes.new("ShaderNodeTexVoronoi")
    g.put(vor.inputs["Vector"], P)
    g.put(vor.inputs["Scale"], 0.045)
    star = g.range(vor.outputs["Distance"], 0.07, 0.0)
    band = g.range(g.noise(g.n("ShaderNodeMapping", P, None, (0, 0, 0.6), (0.6, 1.0, 2.5)).outputs[0], 0.0015, 4, 0.6), 0.5, 0.7)
    em = g.math("MULTIPLY", star, g.math("ADD", 0.15, band))
    # thin glass, green: the sky comes through it tinted, so the harbour under it lives in green dusk
    b = principled(g, (0.035, 0.11, 0.075), 0.06, emit=((1.0, 0.85, 0.6), g.math("MULTIPLY", em, 40.0)))
    b.inputs["Specular IOR Level"].default_value = 0.5
    b.inputs["Transmission Weight"].default_value = 0.7
    b.inputs["Thin Wall"].default_value = True


STONE_LO, STONE_HI = (0.24, 0.235, 0.22), (0.56, 0.55, 0.51)


def materials():
    M = bpy.data.materials
    get = lambda n: M.get(n) or M.new(n)
    weathered_stone(get("wall"), STONE_LO, STONE_HI)
    weathered_stone(get("paving"), (0.16, 0.15, 0.13), (0.3, 0.28, 0.24), plate=(2.4, 2.4), wet_floor=True, seam=False)
    weathered_stone(get("seat"), (0.1, 0.095, 0.08), (0.24, 0.22, 0.18), plate=(9.0, 9.0), seam=False)
    # the ring's own cradle and rim in the same stone, so the seam between them does not show
    weathered_stone(get("stone"), STONE_LO, STONE_HI)
    weathered_stone(get("concrete"), STONE_LO, STONE_HI, plate=(14.0, 6.0))
    iron(get("metal"))
    iron(get("leaf"), (0.018, 0.016, 0.014))
    plain(get("salt"), (0.5, 0.49, 0.45), 0.9)
    plain(get("glass_lit"), (1.0, 0.6, 0.3), 0.15, emit=((1.0, 0.45, 0.14), 6.0))
    plain(get("glow"), (1.0, 0.6, 0.3), 0.15, emit=((1.0, 0.52, 0.2), 28.0))
    plain(get("glass_dark"), (0.015, 0.014, 0.012), 0.08)
    plain(get("slit"), (1.0, 0.6, 0.3), 0.5, emit=((1.0, 0.55, 0.25), 40.0))
    plain(get("standin"), (0.3, 0.29, 0.27), 0.55)
    plain(get("rope"), (0.045, 0.035, 0.025), 0.9)
    weathered_stone(get("craft"), (0.1, 0.09, 0.075), (0.26, 0.24, 0.2), plate=(2.0, 0.5), seam=False)
    water(get("sea"))
    water(get("shallows"))
    volume_steam(get("steam"))
