# Cyberworlds

A 3D journey for the browser through seven ancient, far-away worlds of technology. You are the Voyager, a small body of pearl and foil. Skim the water, climb into the sky, and follow the light to the great machine that each world left standing. Then wake it.

**Play it: [kaushrajesh.com/cyberworlds](https://kaushrajesh.com/cyberworlds/)**

The public page is locked while the game is rebuilt in Unreal Engine 5. A local server plays it as before.

## Controls

| | Keyboard and mouse | Gamepad | Touch |
| --- | --- | --- | --- |
| Fly and steer | `W` `A` `S` `D` or arrows | Left stick | Left thumb |
| Boost and climb | `Space` | A or RT | Climb |
| Glide down, skim low | `Shift` or `C` | B or LT | Low |
| Interact | `E` or `Enter` | X | Interact |
| Look around | Drag the mouse | Right stick | Drag |
| World map | `M` or `Tab` | Back | Map button |
| Photo mode | `P` | D-pad up | Pause menu |
| Show or hide the controls | `H` or `?` | Y | `?` |
| Mute | `V` | | Speaker button |
| Pause and settings | `Esc` | Start | Pause button |

Every key can be changed under **Controls**, from the title or the pause menu. Settings holds the Master, Ambience and Effects volumes, the picture quality, and a free look for the mouse. All of it is kept in the browser.

There is one goal at a time. It stands at the top of the screen with an arrow and a distance, and a beam of light marks it in the world. Let go of the keys and the Voyager levels itself.

The journey saves by itself. Waking a world opens the next one, and the world map goes back to any world you have reached. Photo mode freezes the flight: drag to frame, scroll or pinch to zoom, and save a PNG.

Height is worth something: hold a dive and the fall turns into pace that you keep over the water. Where birds go round in a ring the air is warm, and it lifts you with no key held.

## How it is built

- `src/sim` is the game without a screen: the Voyager's body, the signal, moving machines and each world's rules, on a fixed 120 Hz clock. It has no rendering, audio or DOM code, so tests play it directly.
- `src/worlds` holds one folder a world: its plan and story as data and rules, its picture, and the `realm.ts` that puts both behind the one face the journey knows (`src/journey/realm.ts`).
- `src/journey` is the way through them: the cloud between two worlds, the Atlas, saves, hands, words and sound. The cloud is drawn by a thread of its own, so the next world is built beneath it without a loading screen.
- `src/render` is the shared pipeline on Three.js and custom GLSL: light, water, air, optics.
- `src/audio` is one slow chord at a time in each world's own key, wind, water, and a soft swell of the same chord for whatever the player does. There is no beat. Each voice is built once and only swells, so striking a key fast cannot stack or clip.
- `assets` holds the recipes that sculpt the models in headless Blender 5.3 and write the solids the Voyager touches. World I's coast is planned in `src/worlds/meridian/coast.ts`, which the picture and the rules both read.
- `public/atlas` holds a still of each world for the Atlas, taken in the game.
- `src/gate` is the lock before the game. It asks the site's own Worker who may come in, and the game is fetched only once it opens. It hides the page; the files under it stay public.
- `proto` has a page for each world by itself, to look at it and to play it.

## Working on it

Needs Node 20.19 or newer.

```sh
npm ci
npm run dev            # local server
npm test               # the rules, played without a screen
npm run typecheck
npm run build          # static site in dist/

# Build first for these.
npm run test:gate      # is the public page shut, and does it open for a passkey, a passphrase and a saved session
npm run test:flicker   # does the picture hold still, in every world and both depth modes
npm run test:controls  # every key, a gamepad and a thumb, in Chromium and WebKit
npm run test:sound     # loudness, peaks and spectrum of each world (needs ffmpeg)
node scripts/seven.mjs chromium --profile   # flies the whole journey: frame times, triangles, errors
node scripts/seven.mjs chromium --4k
node scripts/seven.mjs webkit
```

`test:flicker` draws consecutive frames through a steady turn and while Interact is struck five times a second, then flies each world from beginning to end. It fails if the brightness of the whole screen steps, strobes or flashes past the limits written at the top of `scripts/flicker.mjs`.

## Credits

Built on [three.js](https://threejs.org), with [Draco](https://github.com/google/draco) and [meshoptimizer](https://github.com/zeux/meshoptimizer). Set in [Forum](https://fonts.google.com/specimen/Forum) and [Jost](https://fonts.google.com/specimen/Jost). All licences are in [public/licenses.txt](public/licenses.txt).
