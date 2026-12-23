# Water, sky and air

One page and a few modules that give any world its water, sky, air, weather and grade. Open
`/cyberworlds/proto/air/index.html?world=1..7&q=high|medium&hour=name&weather=rain|ash|dust` on the dev server.
While it plays, H steps through the world's hours and W through the weathers.

## Using it in a world

1. Add a sheet to `worlds.ts`. Every value for air, light, water and grade lives there, typed: sun, the haze and
   air layers, cloud bands, the sky deck, water (absorb, scatter, ripple, swell, rain, `floor: 'cloud'`), the
   optional glow light, and the grade.
2. `new Pipeline(renderer, QUALITY.high)`. Put everything that should show in the water under `pipeline.mirror`.
3. Draw structures with `solidMaterial(pipeline.shared, albedo)` or include the `AIR` chunk from `glsl.ts` in your
   own shader and finish with `hazeTo(col, cameraPosition, p)`. The haze then matches the sky at every distance.
   In the reflection pass `uReflect` is 1: discard below the water, and haze along the bent path (see `airPath`).
4. Call `pipeline.setWorld(airFor(sheet, hour, weather), standin)`, again whenever the hour or weather changes,
   `pipeline.setSize(w, h)` on resize, and `pipeline.render(camera, time, dt, craft)` every frame.

## Giving a world a new sky, hour or weather

| To change | Do this | Time |
| --- | --- | --- |
| Sky | Take an unclipped CC0 equirectangular HDR (Poly Haven's pure skies fit), then run `python proto/air/bake/sky.py <in.hdr> public/sky/<name>.jpg --width 8192`. It prints `sunU` and the sun's elevation, irradiance and colour; put `sky: { file, sunU, below: 2, gain: 1 }` in the sheet, and the sun's elevation and colour in `sun`. The panorama is turned so its sun stands at `sun.azimuth`, lights the haze at every distance, and shows in the water. Record the source in `public/licenses.txt`. | 10 minutes, under 1 MB |
| Hour | Add an entry to `hours`: only what differs from the sheet (sun, ambient, haze, sky, water, grade, weather). Objects merge one level deep. | 5 minutes |
| Haze | `haze.extinction` and `haze.height`. A low height (60 to 80 m) lays a sea mist that feet stand in while the upper structure stays clear. With a stored sky, the haze takes its colour from the sky just above the horizon. | 2 minutes |
| Cloud with a body near the structure | A `bands` slab: bottom, top, coverage, density, size, drift. It is ray-marched, cut by the structure and shaded by it. Far cloud banks come with the stored sky. | 5 minutes |
| Weather | `weather.falls` (rain, ash, dust in a box around the eye) and `weather.plumes` (`{ ...SMOKE, at }`, `{ ...STEAM, at }`, with an optional `glow` from below). The presets in `WEATHERS` lay rain, ash or dust over any hour and thicken, grey and tint the haze and sky to match. | 5 minutes |
| Route | `route` in the stand-in: `[x, z, speed, pitch, gaze]`. With speeds at every point it is a run of about a minute; `gaze` turns the eye from the way ahead toward the subject. | 10 minutes |

## How it works

| Part | Method |
| --- | --- |
| Reflection | Planar: the mirrored scene drawn again at half resolution. Exact for a 3 km ring and for a wall 10 m off. Ripples bend the lookup through the real reflection angle: twice the slope along the view, little sideways, so reflections stretch into long streaks. |
| Ripples | Twelve analytic waves with the gravity-wave dispersion. Each fades once it is smaller than a pixel, and its lost slope becomes roughness and a blurrier mip. The water is still far off without shimmering. |
| Wake and rings | Damped wave equation on a 512² grid that follows the craft. Only a change of hull footprint makes waves, so the V narrows with speed. |
| Under water | Refracted scene, light lost along the bent path, water body colour; caustics on the bed. |
| Haze | Closed-form integral through two exponential layers, a forward-scattering haze and a Rayleigh air, applied in each surface shader. The sky is the same integral to infinity. |
| Shafts | The air the structure shades loses its sun light. The loss is marched against a static shadow map baked once per world. |
| Cloud bands | Ray-marched slabs of 3D noise at quarter resolution, lit by sun, sky and ground, and shaded by the structure. |
| Stored sky | A photographed sky panorama, tone-encoded in a JPEG: drawn as the sky, sampled blurred for the haze colour, reflected in water and glass. A weather can grey and tint it. |
| Falls | Instanced quads in a box that travels with the eye and wraps, so no particle is ever spawned. Rain is smeared along its velocity; anything thinner than a pixel fades instead of shrinking. Hidden behind nearer surfaces by the scene depth. |
| Plumes | Puffs that climb each column, widen, bend in the wind and fade, sorted far to near each frame. Lit like rough spheres by sun, sky and ground, hazed once per corner, soft where they meet the structure or the water, and drawn into the mirror. |
| Grade | HDR bloom pyramid, hue-keeping shoulder, split tone, S-curve, triangular dither. |

`shoot.mjs` takes unplanned frames every 3 s of world time, films and GPU timings per pass:
`node proto/air/shoot.mjs <out> --worlds 1,4 --profile --film 6 [--hour overcast] [--weather rain]`.
`bake/sheet.py` sets the targets beside the frames at the same size.
