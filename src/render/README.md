# The renderer

One tone curve, one haze, one sun and one sea for everything in a world. A world gives it an `AirSettings` sheet
and a `Scenery` (its group, bounds and sea basin). The world builds its own picture with the materials here.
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
3. Use the materials in `matter.ts`: `stoneMaterial` for stone, ceramic and metal (give it `bake` for a lightmap,
   `wet` for a floor that mirrors), `glassMaterial`, `discMaterial` and `lampPoints`. Meshes on layer `CASTS` throw the sun's shadow.
   Call `pipeline.reshadow()` whenever they move.
4. Your own shader: include `AIR` from `optics.ts` and finish with `hazeTo(col, cameraPosition, p)`. In the
   reflection pass `uReflect` is 1: discard below the water, and haze along the bent path (`airPath`).
5. Set `uRoof` (sine and cosine of the lean, centre height in the ring's plane, radius) to give the light under a
   roof. It shades the sky for every surface and for the sea.

6. A mesh with vertices of its own (instances, bodies) throws its own shadow through `customDepthMaterial`.
7. Near things first: set a negative `renderOrder` above -1000, where the sky is painted. Nothing sorts instances for you.

If the sun is hidden, or lights only some of the air, set these in `pipeline.shared` every frame, after `setWorld`:

| Uniform | What it does | Unless set |
| --- | --- | --- |
| `uHazeDir`, `uHazeSun` | Where the light that the haze scatters comes from, and how much | The sun |
| `uShafts` | 1: shaded air loses that light. 0: no shafts, and no pass. Below 0: the air is dark, and the sun lights this much of it where it reaches | 1 |
| `uGlint` | A broad path of glitter on the water from `uHazeDir` | None |
| `pipeline.adapt` | How far the eye has opened to where it stands, times the exposure | 1 |

## Giving a world a new sky, hour or weather

| To change | Do this |
| --- | --- |
| Sky | Take an unclipped CC0 equirectangular HDR, run `python scripts/bake-sky.py <in.hdr> public/sky/<name>.jpg --width 8192` and put `sky: { file, sunU, below: 2, gain: 1 }` in the sheet. If the photo hides its sun, take `sunU` from the brightest column. The panorama is turned so `sunU` stands at `sun.azimuth`. Record the source in `public/licenses.txt`. |
| Hour | Add an entry to `hours`: only what differs (sun, ambient, haze, sky, water, grade, weather). |
| Haze | `haze.extinction` and `haze.height`. It is a low sea haze: it thickens with distance and toward the water. |
| Weather | `weather.falls` (rain in a box around the eye) and `weather.plumes` (`{ ...SMOKE, at }`). |

## How it works

| Part | Method |
| --- | --- |
| Reflection | Planar, half resolution, then smeared up and down into two smaller copies. Chop bends the lookup through twice its slope along the view. Chop too small to see spreads it into a vertical streak, so every lamp throws a long broken line of gold. |
| Chop | One tile of wind waves (`chop.ts`) laid at five sizes, 117 m to under a metre, over a slow swell and patched by gusts. Its mipmaps say how much slope a pixel cannot see, and that becomes roughness. |
| Wake | Damped wave equation on a grid that follows the craft. |
| Under water | Refracted scene, light lost along the bent path down to a dark bed or the 1,100 m deep basin, water body colour. |
| Roof | Each point asks how much sky the leaning lens hides about its normal. Under the glass, only dim green light and the low sun from the stone reach it. |
| Haze | One exponential layer, integrated in closed form in every shader. It scatters the light from all round once, and the sun's light forward. The stored sky holds the high air. |
| Traced light | A lightmap holds under the sun and lean it was baked at. A world sets `uBaked` from 1 to 0 as it leaves them, and the live sun and shadow take over. |
| Shafts | The air the structure shades loses its sun light, marched against the shadow map; or the little that is lit gains it. |
| Grade | Bloom pyramid, hue-keeping shoulder, split tone, S-curve, dither. |

`node proto/meridian/shoot.mjs <out> --views harbour,ledge --unplanned 3 --film 15 --profile [--q medium] [--lean 10]`
takes frames, films and GPU time per pass. `python scripts/side-by-side.py` sets targets beside frames at one size.
