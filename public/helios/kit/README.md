# World VI's kit

Better pieces drop in without a line of code:

    python assets/blender/helios/bring_kit.py <the designer's kit folder>

It checks every `.glb`, copies those that changed and lists them. A piece keeps its name, and:

| | |
| --- | --- |
| Units, axes | Metres. In the file y is up, x east, z south. |
| Origin | As it was: the world places each piece by it. |
| Materials | Names from `MATTER` in `src/worlds/helios/matter.ts`. The file's own colours are ignored: the game's iron, stone, clay, tile, slits and lamps take their place. |
| `TEXCOORD_0` | Metres along the face, for plates, streaks and windows. |
| `_RND` | 0 to 1 for each face. On `rod` it is heat along the bar; on `lit` it says which slits burn. |
| `COLOR_0` | People only: dust, wear and burns. |

`block_*` need a `_far` of the same outline; past 620 m the game cuts coarser ones from it by itself.

People come at three finenesses, given way to at 34 and 240 m. `person_<pose>` and `_far` are the designer's. `_dot`, and all of
`person_turn`, the body that walks, are cast by `assets/blender/helios/people.py` from the same clay. The walking body carries
`_LIMB` (which limb, and how much a point is its pad), so that a pad lies flat until the body has gone over it.
