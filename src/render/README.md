# The renderer

One tone curve, one haze, one sun and one sea for everything in a world. A world gives it an `AirSettings` sheet
and a `Scenery` (its group, bounds, sea basin and, if it has one, its wet floor). The world builds its own picture with the materials here.
World I is `src/worlds/meridian/`. Look at it through `/cyberworlds/proto/meridian/index.html?q=high|medium&lean=10..50&view=harbour`
on the dev server. World VI is `src/worlds/helios/`, on the page every later world can use: `proto/shared/viewer.ts`
(named views, free camera, chase, script) with `node proto/shared/shoot.mjs <world> <out> --views a,b --film 15 --profile`.
Make the `WebGLRenderer` with `reversedDepthBuffer: true`: without it, walls a metre apart flicker 3 km off. H steps through the hours, W through the weathers, and [ and ] lean the ring.

## Using it in a world

1. Write a sheet (`src/worlds/meridian/hours.ts` is one): sun, ambient and ground light, haze, stored sky, water,
   grade, and optional weather and hours. Every value for air, light, water and grade lives there, typed.
2. `new Pipeline(renderer, QUALITY.high)`, then `pipeline.setWorld(airFor(sheet, hour, weather), scenery)`, again
   whenever the hour or weather changes. Then call `pipeline.setSize(w, h)` on resize and
   `pipeline.render(camera, time, dt, craft)` every frame.
3. Use the materials in `matter.ts`: `stoneMaterial` for stone, ceramic and metal (give it `bake` for a lightmap), `glassMaterial`, `discMaterial` and `lampPoints`. Meshes on layer `CASTS` throw the sun's shadow.
   Call `pipeline.reshadow()` whenever they move.
4. Your own shader: include `AIR` from `optics.ts` and finish with `hazeTo(col, cameraPosition, p)`. In a mirror
   pass `uReflect` is 1: discard below `uPlane`, and haze only from the surface to the water (`airPath`).
   A material that moves its own points gives its mesh a `customDepthMaterial` that moves them the same way, for its shadow.
   A world that draws its own water sets `Scenery.waterline`, the height its mirror lies at; it then reads `uMirror`,
   `uMirrorTall` and `uMirrorTaller` through `uMirrorVP`. `Scenery.opens` says how far the eye has opened, and
   `grade.film` how steep the film curve is. World VII (`src/worlds/continuum/`) uses all of these.
5. Set `uRoof` (sine and cosine of the lean, centre height in the ring's plane, radius) to give the light under a
   roof. It shades the sky for every surface and for the sea.
6. Name what the Voyager's shell mirrors in `scenery.shell`. Before each frame call `stage.voyager.light(renderer, pipeline.scene)`:
   it draws one side of a cube, 64 pixels wide, of the named things and the sky, and nothing else. Name the few great
   shapes, the ground it stands on, the nearest lamps as `lampPoints`, and `shellSea(shared)`, because the real sea is not in the
   scene. Leave out people, ropes, boats and all small parts: a curved white shell cannot show them. World I names 16
   meshes, 72,000 triangles. A `Place` names its own in `shell`, or shows all of its `root`.
7. Hide in `scenery.meet(eye)` what only an eye elsewhere can see. A shader that folds its triangles away still pays
   for them in every pass.

6. Load pictures with `arrive(url, options).texture` (`arrivals.ts`). It gives the texture at once and fills it later, so
   build your materials without waiting. Mark `late: true` what the great view does not show. Name the shapes and the sky
   in `<link rel="preload" as="fetch" crossorigin>` in the page's head, as `proto/meridian/index.html` does.

## Keeping it fast

Medium must run at 60 frames a second on the weakest chip here, the processor's own graphics. Two scripts tell:

- `node scripts/speed.mjs <world> --views a,b [--chip weak,strong] [--q medium]` gives the time of each frame and pass on either
  chip. The page puts an object on `window`, named like the world, with `ready`, `view(name)`, `step(seconds)` and
  `profile(frames)`, which is `pipeline.profile`.
- `node scripts/first-view.mjs <world> [--files]` builds the page and times a cold visit at 50 Mbit/s. Keep it under 3 s.

What costs most, and what to do about it:

- In a branch that should be skipped, read textures with `textureLod`, never `texture`. The compiler works out both sides of
  a branch that holds a read without a stated level. `noiseAt` in `optics.ts` is `noise2` for such places.
- Put every `discard` near the top of `main`. The depth of all that is solid is drawn first, with each shader cut off after its last
  `discard`. A shader that discards inside a helper function is left out of that and pays for every hidden layer.
- Do not make a closed solid `transparent` or `DoubleSide`. Either one draws it twice and keeps it out of the depth.
- A pattern that depends only on a place belongs in a texture worked out once (`DUST` in `matter.ts`).

6. A mesh with vertices of its own (instances, bodies) throws its own shadow through `customDepthMaterial`.
7. Near things first: set a negative `renderOrder` above -1000, where the sky is painted. Nothing sorts instances for you.

If the sun is hidden, or lights only some of the air, set these in `pipeline.shared` every frame, after `setWorld`:

| Uniform | What it does | Unless set |
| --- | --- | --- |
| `uHazeDir`, `uHazeSun` | Where the light that the haze scatters comes from, and how much | The sun |
| `uShafts` | 1: shaded air loses that light. 0: no shafts, and no pass. Below 0: the air is dark, and the sun lights this much of it where it reaches | 1 |
| `uGlint` | A broad path of glitter on the water from `uHazeDir` | None |

## Giving a world a new sky, hour or weather

| To change | Do this |
| --- | --- |
| Sky | Take an unclipped CC0 equirectangular HDR, run `python scripts/bake-sky.py <in.hdr> public/sky/<name>.jpg --width 8192` and put `sky: { file, sunU, below: 2, gain: 1 }` in the sheet. If the photo hides its sun, take `sunU` from the brightest column. The panorama is turned so `sunU` stands at `sun.azimuth`. Record the source in `public/licenses.txt`. |
| Hour | Add an entry to `hours`: only what differs (sun, ambient, haze, sky, water, grade, weather). |
| Haze | `haze.extinction` and `haze.height`. It is a low sea haze: it thickens with distance and toward the water. |
| Haze that glows | `haze.glow`: light the haze gives of itself, for a city under fog. `veil`: a thin even layer at every height, far rain or dust, into which the stored sky sinks at the horizon. |
| Weather | `weather.falls` (rain in a box around the eye; `box` sizes it, `behind` lights it only by what stands behind it) and `weather.plumes` (`{ ...SMOKE, at }`). |
| Water between walls | `uShelter`: the colour that hides the sky where the mirror does not reach, and how much of it. |
| An hour that turns while one looks | `pipeline.turn(sky, k, rain)`: runs the stored sky into another's and thins the rain, with no cut. Both skies keep their sun in the same column. |
| Curve | `grade.film`: the film curve of the offline renders in place of the neutral one, its middle this steep. |

## How it works

| Part | Method |
| --- | --- |
| Edges | `samples.ts` teaches every material it meets to store its light toned (`c / (1 + max c)`) while the frame is drawn, so the card averages a pixel's samples as the eye would. The composite undoes it. Alpha says how much of a pixel the scene covers; the sea fills the rest. A material needs nothing for this, but it must write `gl_FragColor` in `main`. A painted shadow (blended with `DstColorFactor`) is a share of the light behind it and stays as it is. |
| Depth first | `samples.ts` draws the depth of all that is solid, then shades only what shows. |
| Medium | Drawn at half size, graded, then drawn larger along its edges (`upscale.ts`). The sea's mirror and a floor's take turns, each every second frame, unless the eye has moved by more than a mirror can hide. |
| Start | `pipeline.ts` builds the shaders of all that is visible side by side while pictures are still coming, so hide what the first view does not show; it puts each picture on the card as it lands, and draws nothing until the great view is whole. It then leaves the mark `first view`, builds what was hidden, and fetches the late files. A thing whose own shader takes long to build names a plainer one with `plainFirst` (`arrivals.ts`) and wears it until then. |
| Reflection | Planar, half resolution, then smeared up and down into two smaller copies. Chop bends the lookup through twice its slope along the view. Chop too small to see spreads it into a vertical streak, so every lamp throws a long broken line of gold. |
| A lighter mirror | `Scenery.mirrors(on)` is called round the sea's mirror, so a world may leave out or draw more simply what rough water cannot show. `Scenery.rough` lets that mirror rest every second frame on Medium. |
| Water from high above | `water.film`: how much light the water gives back to an eye straight above it, .02 when left out. A little more lets a city lie in its canals from 300 m up. |
| Depth first | A material may bring a lighter one for its depth in `userData.depth`, or `null` to skip that pass. Long shaders want this: the browser's compiler on Windows can crash on one that is cut short. |
| Far columns | From kilometres off, whatever stands lit at the waterline against the dark is carried down the water in a long broken column. |
| Cover | `Scenery.cover` lets a world draw a body of cloud or fog of its own before the frame is put together. It gives GLSL for `coverAt(uv, t)`, what hides the first t metres of a pixel, and the frame lays it before or behind each thing and over the sea. |
| Wet floor | `Scenery.floor` gives a level floor a mirror of its own, at its own height and a third taller than the frame, drawn only from near it. `WET_FLOOR` lays the rain on it: clear pools that mirror sharply, a thin film between them that smears. |
| Chop | One tile of wind waves (`chop.ts`) laid at five sizes, 117 m to under a metre, over a slow swell and patched by gusts. Its mipmaps say how much slope a pixel cannot see, and that becomes roughness. |
| Wake | Damped wave equation on a grid that follows the craft. |
| Hulls | Up to three hulls under way in `uHulls` (place and heading). The sea draws each a smooth lane, two arms of short waves and a little churned white. |
| Places closed off | A room, or the water under the sea: `renderPlace(place, camera, time)` draws its `root` alone, with its own `grade` and one level `mirror` if it has one, and the world outside costs nothing. If it has a `window`, the world is drawn once into that from the window's own camera, and again only when the place calls it `stale`. No sun reaches it: its surfaces carry their own light, and the Voyager is lit by `sceneOf(place)`. |
| Under water | Refracted scene, light lost along the bent path down to a dark bed or the 1,100 m deep basin, water body colour. |
| Roof | Each point asks how much sky the leaning lens hides about its normal. Under the glass, only dim green light and the low sun from the stone reach it. |
| Haze | One exponential layer, integrated in closed form in every shader. It scatters the light from all round once, and the sun's light forward. The stored sky holds the high air. |
| Traced light | A lightmap holds under the sun it was baked by. Under another, a world sets `uBaked` to 0 and the live sun and shadow take over. Stone takes two maps, for the ring as it lies and risen; `uRise` blends them. |
| Harbour | `harbour.ts`: World I's bay with its own colour and two traced lights, for the ring at 50 and at 10 degrees, blended by lean. The roof beams belong to the ring and leave their clamps as it rises. |
| Places on the lens | `starglass.ts` in World I: panes that hold a sky, drawn only to an eye that has come up through the tear or stands in the street of glass. From afar the lens stays one sheet. `lakes.ts`, `shards.ts` and `bays.ts` draw them from the plain numbers in `panes.ts`. The lake under the Voyager borrows the wet floor's mirror. |
| Calm | `Scenery.calm` keeps the wind off a stretch of sea. `Scenery.opens` opens the exposure where the world says the eye would; with `Scenery.unmetered` no frame is stopped down for its light besides. |
| Shafts | The air the structure shades loses its sun light, marched against the shadow map; or the little that is lit gains it. |
| Exposure | A frame brighter than dusk is stopped down for its light, so a sunset keeps its colour and the structure goes dark. It never brightens a frame. An hour that is meant to be bright says so in `grade.bright`. |
| An hour that turns | `between(a, b, k)` runs one air into another that shares its sky; `relight(air)` puts it in place without loading anything, so it can be called every frame. World I's `airAtLean` lets the evening in as the ring stands up. |
| Glare | Near the sun the bloom is laid on thicker, so its light spills over every edge and fades with distance from it. No edge is ever drawn. |
| Grade | Bloom pyramid, hue-keeping shoulder, split tone, S-curve, dither. |

`node proto/meridian/shoot.mjs <out> --views harbour,ledge --unplanned 3 --film 15 --profile [--q medium] [--lean 10]`
takes frames, films and GPU time per pass. `--slide 1.2` films each view from an eye that drifts sideways, and
`python scripts/shimmer.py <slide.mp4>` counts the pixels that jump: near views want a drift of a metre a second, far ones ten. `--chip weak` leaves the strong card free. `python scripts/side-by-side.py` sets targets beside frames at one size.
