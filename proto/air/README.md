# Water, sky and air

One page and a few modules that give any world its water, sky, air and grade. Open
`/cyberworlds/proto/air/index.html?world=1..7&q=high|medium` on the dev server.

## Using it in a world

1. Add a sheet to `worlds.ts`. Every value for air, light, water and grade lives there, typed: sun, the haze and
   air layers, cloud bands, the sky deck, water (absorb, scatter, ripple, swell, rain, `floor: 'cloud'`), the
   optional glow light, and the grade.
2. `new Pipeline(renderer, QUALITY.high)`. Put everything that should show in the water under `pipeline.mirror`.
3. Draw structures with `solidMaterial(pipeline.shared, albedo)` or include the `AIR` chunk from `glsl.ts` in your
   own shader and finish with `hazeTo(col, cameraPosition, p)`. The haze then matches the sky at every distance.
   In the reflection pass `uReflect` is 1: discard below the water, and haze along the bent path (see `airPath`).
4. Call `pipeline.setWorld(sheet, standin)` once, `pipeline.setSize(w, h)` on resize, and
   `pipeline.render(camera, time, dt, craft)` every frame.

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
| Grade | HDR bloom pyramid, hue-keeping shoulder, split tone, S-curve, triangular dither. |

`shoot.mjs` takes unplanned frames every 3 s of world time, films and GPU timings per pass:
`node proto/air/shoot.mjs <out> --worlds 1,4 --profile --film 6`.
