"""A plain place to stand the people of World I in: the quay and its ledges along the whole bay, and three ribs.

    blender --background --factory-startup --python-exit-code 1 --python assets/blender/people/quay.py -- mass=<mass.py>

Takes the shapes from the harbour's massing script (given by path), without its lights, ring, homes or landings, and
writes proto/people/quay.glb in the world's own axes. A stand-in for the proof page only: the harbour itself replaces it.
"""
import sys
import types
from pathlib import Path

import bpy

ROOT = Path(__file__).resolve().parents[3]
args = dict(a.split('=', 1) for a in sys.argv[sys.argv.index('--') + 1:])
MID = 14.0  # metres along the bay from its middle to the middle rib of the three

source = Path(args['mass']).read_text(encoding='utf8')
sys.modules['look'] = types.ModuleType('look')
sys.argv = ['blender', '--', 'out=none']


def part(start, end):
    i = source.index(start)
    return source[i:source.index(end, i)]


place = {'__file__': args['mass']}
fins = part('"""Massing', '# ------------------------------------------------ the hollow')
rule = 'FINS = [u for u in np.arange(U0 + 30, U1 - 20, 62.0)]'
assert rule in fins
exec(fins.replace(rule, f'FINS = [u for u in np.arange(U0 + 30, U1 - 20, 62.0) if abs(u - {MID}) < 70]'), place)
ends = place['U0'], place['U1']
place['U0'], place['U1'] = MID - 93, MID + 93
exec(part('def hollow():', '# ------------------------------------------------ ledges'), place)
place['U0'], place['U1'] = ends
place['A']['x'] = '930'
quay = part('QUAY = 2.2', '# ramps between ledges')
quay = quay[:quay.index('def quay_v')] + 'def quay_v(u): return 15.0\n' + quay[quay.index('XC = '):quay.index('for i, u in enumerate')]
exec(quay, place)
exec(part('def door(', 'LAMPS = []'), place)
for u in place['FINS']:
    place['door'](u - 1, 7.4, place['QUAY'] + .3, 11, 5.4, False)

bpy.ops.wm.read_factory_settings(use_empty=True)
for name, (verts, faces) in place['G'].items():
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.validate()
    bpy.context.scene.collection.objects.link(bpy.data.objects.new(name, me))
    print(name, len(faces))
bpy.ops.export_scene.gltf(filepath=str(ROOT / 'proto' / 'people' / 'quay.glb'), export_format='GLB', export_materials='NONE',
                          export_normals=True, export_texcoords=False, export_yup=True)
