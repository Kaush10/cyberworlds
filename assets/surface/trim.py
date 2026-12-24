"""Models the two trim sheets as real geometry and bakes them by looking straight down on it.

    blender --background --factory-startup --python-exit-code 1 --python assets/surface/trim.py -- stone|iron

A sheet is 2 m square, eight strips of 0.25 m, each repeating along x every 2 m or a fraction of it, so a strip
tiles along a module's edge. It is drawn at 1024 square: 2 mm a texel. Four renders, each a flat emission:
    normal  tangent normal, x along the strip, y up the sheet      height  z from -0.05 to +0.11 m, linear
    ao      occlusion within 0.12 m                                id      0 body, 1 fitting, 2 gasket or void, 3 lens
`pack.py` turns these into the two layers the game loads.

stone (I, III, VII): seam, pinned flange, hatch rim, rail, lamp bezel, vent slot, cable channel, bearing teeth.
iron (II, IV, V, VI): lapped riveted seam, trefoil-bolted flange, dogged hatch rim, bar rail, caged lamp, louvres,
cable tray, hinge knuckles. Fixings have three lobes or lozenge heads, never a hex nut: the makers were not us.
"""

import math
import sys
from pathlib import Path

import bmesh
import bpy

SHEET = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else 'stone'
OUT = Path(__file__).resolve().parents[2] / 'tmp' / 'surface' / 'trim'
OUT.mkdir(parents=True, exist_ok=True)
STRIP = 0.25
Z0, Z1 = -0.05, 0.11
REACH = (-0.5, 2.5)  # geometry runs past the sheet on both sides so the bake tiles

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
MATS = []
for i, name in enumerate(['body', 'fitting', 'void', 'lens']):
    m = bpy.data.materials.new(name)
    m['id'] = i
    MATS.append(m)


def finish(obj, mat, bevel=0.004):
    obj.data.materials.append(MATS[mat])
    if bevel:
        mod = obj.modifiers.new('bevel', 'BEVEL')
        mod.width = bevel
        mod.segments = 3
        mod.limit_method = 'ANGLE'
    for p in obj.data.polygons:
        p.use_smooth = True
    return obj


def mesh_from(bm, name='m'):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    scene.collection.objects.link(obj)
    return obj


def prism_x(strip, profile, mat, bevel=0.004, x0=REACH[0], x1=REACH[1]):
    """A closed profile [(v, z)] in strip coordinates, run along x."""
    base = 2 - STRIP * (strip + 1)
    bm = bmesh.new()
    a = [bm.verts.new((x0, base + v, z)) for v, z in profile]
    b = [bm.verts.new((x1, base + v, z)) for v, z in profile]
    n = len(profile)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(list(reversed(a)))
    bm.faces.new(b)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return finish(mesh_from(bm), mat, bevel)


def prism_v(strip, profile, v0, v1, mat, x, bevel=0.003):
    """A closed profile [(x, z)] around x, run across the strip from v0 to v1."""
    base = 2 - STRIP * (strip + 1)
    bm = bmesh.new()
    a = [bm.verts.new((x + px, base + v0, z)) for px, z in profile]
    b = [bm.verts.new((x + px, base + v1, z)) for px, z in profile]
    n = len(profile)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(list(reversed(a)))
    bm.faces.new(b)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return finish(mesh_from(bm), mat, bevel)


def box(strip, x0, x1, v0, v1, z0, z1, mat, bevel=0.003):
    return prism_v(strip, [(0, z0), (x1 - x0, z0), (x1 - x0, z1), (0, z1)], v0, v1, mat, x0, bevel)


def body(strip, v0, v1, z=0.0, bevel=0.005):
    return prism_x(strip, [(v0, Z0), (v1, Z0), (v1, z), (v0, z)], 0, bevel)


def tube_x(strip, v, z, r, mat, x0=REACH[0], x1=REACH[1]):
    prof = [(v + r * math.cos(t), z + r * math.sin(t)) for t in (2 * math.pi * k / 24 for k in range(24))]
    return prism_x(strip, prof, mat, 0, x0, x1)


def disc(strip, x, v, r, z0, z1, mat, sx=1.0, dome=0.0, segs=32):
    base = 2 - STRIP * (strip + 1)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=segs, radius1=r, radius2=r * (1 - dome), depth=z1 - z0)
    bmesh.ops.scale(bm, vec=(sx, 1, 1), verts=bm.verts)
    bmesh.ops.translate(bm, vec=(x, base + v, (z0 + z1) / 2), verts=bm.verts)
    return finish(mesh_from(bm), mat, 0.002)


def every(step, start=0.0):
    x = REACH[0] + start
    while x < REACH[1]:
        yield x
        x += step


def floor():
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=3)
    bmesh.ops.translate(bm, vec=(1, 1, Z0 + 0.001), verts=bm.verts)
    finish(mesh_from(bm, 'floor'), 2, 0)


def stone():
    # 0 seam: two cast plates meet over a 2 cm groove, edges eased.
    body(0, 0, 0.114, bevel=0.008)
    body(0, 0.136, 0.25, bevel=0.008)
    # 1 flange: a raised band held by lozenge pins every 12.5 cm.
    body(1, 0, 0.25)
    prism_x(1, [(0.05, 0), (0.2, 0), (0.19, 0.024), (0.06, 0.024)], 0, 0.004)
    for x in every(0.125, 0.0625):
        disc(1, x, 0.125, 0.012, 0.02, 0.03, 1, sx=1.7, dome=0.3)
    # 2 hatch rim: a half-round lip and a gasket in its own groove.
    body(2, 0, 0.16)
    body(2, 0.19, 0.25)
    tube_x(2, 0.095, -0.012, 0.055, 0)
    tube_x(2, 0.175, -0.03, 0.011, 2)
    # 3 rail: a tube on brackets every 50 cm, standing clear of the wall.
    body(3, 0, 0.25)
    tube_x(3, 0.125, 0.082, 0.024, 1)
    for x in every(0.5, 0.25):
        prism_v(3, [(-0.03, 0), (0.03, 0), (0.012, 0.08), (-0.012, 0.08)], 0.11, 0.14, 1, x)
        disc(3, x, 0.125, 0.04, 0, 0.008, 1, sx=1.4)
    # 4 lamp: an oval lens in a bezel every 50 cm.
    body(4, 0, 0.25)
    for x in every(0.5, 0.25):
        disc(4, x, 0.125, 0.085, 0, 0.018, 1, sx=1.3)
        disc(4, x, 0.125, 0.068, 0, 0.026, 3, sx=1.3, dome=0.25)
    # 5 vent: one long slot with a mesh of fine slats.
    body(5, 0, 0.05, bevel=0.006)
    body(5, 0.2, 0.25, bevel=0.006)
    for k in range(7):
        v = 0.062 + k * 0.02
        prism_x(5, [(v, -0.035), (v + 0.006, -0.035), (v + 0.012, -0.004), (v + 0.006, -0.004)], 1, 0.001)
    # 6 cable channel: three cables in a recess, clipped every 40 cm.
    body(6, 0, 0.05)
    body(6, 0.2, 0.25)
    for v, r in ((0.085, 0.02), (0.126, 0.022), (0.166, 0.018)):
        tube_x(6, v, Z0 + r, r, 2)
    for x in every(0.4, 0.2):
        box(6, x - 0.014, x + 0.014, 0.045, 0.205, -0.004, 0.012, 1)
    # 7 bearing teeth: a rack, pitch 10 cm, for something heavy that once turned.
    body(7, 0, 0.07)
    prism_x(7, [(0.07, Z0), (0.25, Z0), (0.25, -0.03), (0.07, -0.03)], 1, 0.002)
    for x in every(0.1, 0.05):
        prism_v(7, [(-0.04, -0.03), (0.04, -0.03), (0.018, 0.05), (-0.018, 0.05)], 0.085, 0.25, 1, x, 0.004)


def iron():
    # 0 lapped seam: the upper plate laps the lower and is riveted every 8.33 cm.
    body(0, 0, 0.13)
    prism_x(0, [(0.11, Z0), (0.25, Z0), (0.25, 0.012), (0.11, 0.012)], 0, 0.003)
    for x in every(2 / 24, 1 / 24):
        disc(0, x, 0.165, 0.011, 0.012, 0.02, 1, dome=0.6, segs=16)
    # 1 heavy flange: trefoil bolts every 20 cm.
    body(1, 0, 0.25)
    prism_x(1, [(0.04, 0), (0.21, 0), (0.2, 0.034), (0.05, 0.034)], 0, 0.004)
    for x in every(0.2, 0.1):
        for a in range(3):
            t = a * 2 * math.pi / 3 + math.pi / 2
            disc(1, x + 0.016 * math.cos(t), 0.125 + 0.016 * math.sin(t), 0.011, 0.03, 0.044, 1, dome=0.4, segs=16)
        disc(1, x, 0.125, 0.013, 0.03, 0.05, 1, dome=0.3, segs=16)
    # 2 hatch rim with dogs: a heavy lip and swing lugs every 50 cm.
    body(2, 0, 0.25)
    tube_x(2, 0.09, -0.02, 0.065, 0)
    for x in every(0.5, 0.25):
        box(2, x - 0.03, x + 0.03, 0.15, 0.235, 0, 0.03, 1)
        disc(2, x, 0.165, 0.018, 0.02, 0.045, 1, segs=20)
    # 3 rail: a square bar on gussets every 50 cm.
    body(3, 0, 0.25)
    prism_x(3, [(0.105, 0.07), (0.145, 0.07), (0.145, 0.11), (0.105, 0.11)], 1, 0.003)
    for x in every(0.5, 0.25):
        prism_v(3, [(-0.05, 0), (0.05, 0), (0.012, 0.07), (-0.012, 0.07)], 0.115, 0.135, 1, x)
    # 4 caged lamp: an oval lens behind three bars, every 50 cm.
    body(4, 0, 0.25)
    for x in every(0.5, 0.25):
        disc(4, x, 0.125, 0.09, 0, 0.02, 1, sx=1.5)
        disc(4, x, 0.125, 0.07, 0, 0.028, 3, sx=1.5, dome=0.2)
        for dx in (-0.05, 0, 0.05):
            box(4, x + dx - 0.006, x + dx + 0.006, 0.04, 0.21, 0.02, 0.045, 1, 0.002)
    # 5 louvres: five heavy blades over a dark throat.
    body(5, 0, 0.03)
    body(5, 0.22, 0.25)
    for k in range(5):
        v = 0.035 + k * 0.037
        prism_x(5, [(v, -0.04), (v + 0.008, -0.04), (v + 0.034, 0.012), (v + 0.026, 0.012)], 0, 0.002)
    # 6 cable tray: a bundle of five in a tray, strapped every 25 cm.
    body(6, 0, 0.03)
    body(6, 0.22, 0.25)
    prism_x(6, [(0.03, Z0), (0.22, Z0), (0.22, -0.035), (0.03, -0.035)], 1, 0.002)
    for v, r in ((0.06, 0.022), (0.1, 0.026), (0.142, 0.02), (0.18, 0.024), (0.122, 0.014)):
        tube_x(6, v, -0.035 + r, r, 2)
    for x in every(0.25, 0.125):
        box(6, x - 0.012, x + 0.012, 0.03, 0.22, -0.01, 0.02, 1)
    # 7 hinge: knuckles 20 cm long with 5 cm gaps, leaves on both sides.
    body(7, 0, 0.25)
    prism_x(7, [(0.03, 0), (0.22, 0), (0.21, 0.014), (0.04, 0.014)], 1, 0.002)
    for x in every(0.25, 0.0):
        tube_x(7, 0.125, 0.03, 0.045, 1, x + 0.025, x + 0.225)


floor()
(stone if SHEET == 'stone' else iron)()

# Camera straight down over the sheet.
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
scene.collection.objects.link(cam)
cam.data.type = 'ORTHO'
cam.data.ortho_scale = 2
cam.location = (1, 1, 3)
scene.camera = cam
scene.render.resolution_x = scene.render.resolution_y = 1024
scene.render.engine = 'CYCLES'
scene.cycles.device = 'GPU'
prefs = bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type = 'HIP'
prefs.get_devices()
for d in prefs.devices:
    d.use = d.name == 'AMD Radeon RX 9070 XT'
scene.cycles.use_denoising = False
scene.view_settings.view_transform = 'Raw'
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_depth = '16'
scene.render.image_settings.color_mode = 'RGB'
world = bpy.data.worlds.new('w')
world.color = (0, 0, 0)
scene.world = world


def emit(build):
    """Gives every material one emission shader whose colour `build(nodes, links, material)` returns."""
    for m in MATS:
        m.use_nodes = True
        nt = m.node_tree
        nt.nodes.clear()
        out = nt.nodes.new('ShaderNodeOutputMaterial')
        em = nt.nodes.new('ShaderNodeEmission')
        nt.links.new(em.outputs[0], out.inputs[0])
        nt.links.new(build(nt.nodes, nt.links, m), em.inputs[0])


def normal(nodes, links, m):
    geo = nodes.new('ShaderNodeNewGeometry')
    mul = nodes.new('ShaderNodeVectorMath')
    mul.operation = 'MULTIPLY_ADD'
    mul.inputs[1].default_value = (0.5, 0.5, 0.5)
    mul.inputs[2].default_value = (0.5, 0.5, 0.5)
    links.new(geo.outputs['Normal'], mul.inputs[0])
    return mul.outputs[0]


def height(nodes, links, m):
    geo = nodes.new('ShaderNodeNewGeometry')
    sep = nodes.new('ShaderNodeSeparateXYZ')
    links.new(geo.outputs['Position'], sep.inputs[0])
    mr = nodes.new('ShaderNodeMapRange')
    mr.inputs['From Min'].default_value = Z0
    mr.inputs['From Max'].default_value = Z1
    links.new(sep.outputs['Z'], mr.inputs['Value'])
    return mr.outputs['Result']


def ao(nodes, links, m):
    a = nodes.new('ShaderNodeAmbientOcclusion')
    a.samples = 32
    a.inputs['Distance'].default_value = 0.12
    return a.outputs['AO']


def ident(nodes, links, m):
    v = nodes.new('ShaderNodeValue')
    v.outputs[0].default_value = m['id'] / 3
    return v.outputs[0]


for name, build, samples in (('normal', normal, 16), ('height', height, 16), ('ao', ao, 64), ('id', ident, 16)):
    emit(build)
    scene.cycles.samples = samples
    scene.render.filepath = str(OUT / f'{SHEET}-{name}.png')
    bpy.ops.render.render(write_still=True)
    print('baked', SHEET, name)
