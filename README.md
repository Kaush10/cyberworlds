# Cyberworlds

Cyberworlds is a 3D flying game for the browser, set across seven worlds. The public page is locked while I rebuild it in Unreal Engine 5, but this browser version still runs locally.

<p align="center">
  <img src="public/atlas/glass-meridian.webp" width="49%" alt="Browser version still of Glass Meridian showing a curved structure over water.">
  <img src="public/atlas/quiet-continuum.webp" width="49%" alt="Browser version still of Quiet Continuum showing a long arc over a dark field.">
</p>

## Fly and signal

Skim the water, ride warm air up, and press `E` near the light to wake each world's machine. Tests fly every world without drawing a frame.

## Controls

| Action | Keyboard and mouse | Gamepad | Touch |
| --- | --- | --- | --- |
| Fly and steer | `W` `A` `S` `D` or arrows | Left stick | Left thumb |
| Boost and climb | `Space` | `A` or `RT` | Climb |
| Glide down, skim low | `Shift` or `C` | `B` or `LT` | Low |
| Interact | `E` or `Enter` | `X` | Interact |
| Look around | Drag the mouse | Right stick | Drag |
| World map | `M` or `Tab` | Back | Map button |
| Photo mode | `P` | D-pad up | Pause menu |
| Show or hide the controls | `H` or `?` | `Y` | `?` |
| Mute | `V` | | Speaker button |
| Pause and settings | `Esc` | Start | Pause button |

## Run the browser version

Use Node 20.19 or later in the 20.x series, or Node 22.12 or newer.

```sh
npm ci
npm run dev
npm test
npm run typecheck
npm run build
```

## Credits

Built on [three.js](https://threejs.org), with [Draco](https://github.com/google/draco) and [meshoptimizer](https://github.com/zeux/meshoptimizer). Set in [Forum](https://fonts.google.com/specimen/Forum) and [Jost](https://fonts.google.com/specimen/Jost). All licenses are in [public/licenses.txt](public/licenses.txt).
