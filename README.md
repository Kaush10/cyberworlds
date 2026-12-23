# Cyberworlds

A quiet 3D journey for the browser. You pilot a small solar-foil skiff across the drowned observatories of a vanished civilisation, over water and through the sky, and wake what they left running.

**Play it: [kaushrajesh.com/cyberworlds](https://kaushrajesh.com/cyberworlds/)**

Realm I, *The Glass Meridian*, is complete. Six more realms are charted on the Realm Atlas and still sealed.

## Controls

| | Keyboard | Gamepad | Touch |
| --- | --- | --- | --- |
| Steer, throttle | `WASD` or arrows | Left stick | Left thumb |
| Rise | `Space` | A | Rise |
| Dive, or tuck low on water | `Shift` | B or left trigger | Dive |
| Resonance Pulse | `E` or click | X | Pulse |
| Look around | Drag | Right stick | Drag |
| Photo Mode | `P` | Y | Menu |
| Realm Atlas, Codex, menu | `M`, `C`, `Esc` | Back, Start | Menu |

## How it is built

- `src/sim` is the whole game without a screen: craft, camera, water, collision, realm state and saves on a fixed 120 Hz clock. It has no rendering, audio or DOM code, so tests fly it directly.
- `src/realms` describes each realm as data: ground, sea, monuments, relays, currents, thermals, light and score.
- `src/render` draws it with Three.js and custom GLSL. `stage.ts` owns the pass order and each visual lives in its own piece.
- `src/audio` synthesises the score and every sound with WebAudio. There are no audio files.
- `assets/blender` sculpts every model from Python in headless Blender 5.3 and also writes the collision shapes.

## Working on it

Needs Node 20.19 or newer.

```sh
npm ci
npm run dev             # local server
npm test                # simulation and logic
npm run typecheck
npm run build           # static site in dist/
npm run verify          # plays the built site with real input in headless Chromium
npm run build:models    # rebuilds public/models, needs Blender 5.3 as `blender` or $BLENDER
npm run build:paintings # repaints the world seen through the gate
```

## Credits

Built on [three.js](https://threejs.org), with [Draco](https://github.com/google/draco) and [meshoptimizer](https://github.com/zeux/meshoptimizer). Set in [Forum](https://fonts.google.com/specimen/Forum) and [Jost](https://fonts.google.com/specimen/Jost). Their licences are in [public/licenses.txt](public/licenses.txt).
