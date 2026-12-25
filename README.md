# Cyberworlds

A 3D journey for the browser through seven ancient, far-away worlds of technology. You are the Voyager: a small body of pearl and foil that skims, leaps, folds, glides and runs along the machines that a vanished people left standing, and speaks to them. Each world has one great thing to set right, and what it costs is written down.

**Play it: [kaushrajesh.com/cyberworlds](https://kaushrajesh.com/cyberworlds/)**

## Controls

| | Keyboard and mouse | Gamepad | Touch |
| --- | --- | --- | --- |
| Go, slow, turn | `WASD` or arrows | Left stick, LT to brake | Left thumb |
| Leap; in the air, fold and spread | `Space` | A | Upper key |
| Pulse, hold to call | `E`, `Shift` or click | X or RT | Lower key |
| Look | Mouse | Right stick | Drag |
| Realm Atlas and memories | `M` | Start | Menu |
| Photo mode | `P` | Back | Atlas |
| Show the keys | `H` | Y | |

The journey saves progress at each story beat. The Realm Atlas lets you return to a world or replay it from the beginning. Awaken a world to keep its memory in the Atlas and open the next gate.

Each world hides a monolith. Open **Memories** in the Atlas (X on a gamepad) for a clue, then pulse beside the seal to read its inscription. For a Resonance Ring Run, enter the brightest ring and follow the light through all four. Each crossing gives you a boost and 12 seconds to reach the next ring. The inscription and the run save independently, survive replays and are optional.

Choose Auto, High, Medium or Low in the Atlas to change rendering resolution. Photo mode freezes the flight. Drag or use the arrow keys to frame the shot, then pinch, scroll or use + and − to zoom. Toggle the grid with `G` and reset with `R`. On a gamepad use the right stick and triggers, Y for grid, X to reset, A to save a PNG and B to return. The grid stays out of the saved image.

## How it is built

- `src/sim` is the game without a screen: the Voyager's body, the signal, moving machines and each world's rules, on a fixed 120 Hz clock. It has no rendering, audio or DOM code, so tests play it directly.
- `src/worlds` holds one folder a world: its plan and story as data and rules, its picture, and the `realm.ts` that puts both behind the one face the journey knows (`src/journey/realm.ts`).
- `src/journey` is the way through them: the cloud between two worlds, the Atlas, saves, hands, words and sound. The cloud is drawn by a thread of its own, so the next world is built beneath it without a loading screen.
- `src/render` is the shared pipeline on Three.js and custom GLSL: light, water, air, optics.
- `src/audio` plays the score and every sound with WebAudio. One theme goes the whole way, and each world sings it in its own mode. Bells, chimes and reeds take their pitch from the chord that is sounding. Only World I has a recorded score.
- `assets` holds the recipes that sculpt the models in headless Blender 5.3 and write the solids the Voyager touches. World I's coast is planned in `src/worlds/meridian/coast.ts`, which the picture and the rules both read.
- `public/atlas` holds a still of each world for the Atlas, taken in the game.
- `proto` has a page for each world by itself, to look at it and to play it.

## Working on it

Needs Node 20.19 or newer.

```sh
npm ci
npm run dev        # local server
npm test           # the rules, played without a screen
npm run typecheck
npm run build      # static site in dist/
node scripts/seven.mjs chromium   # walk the built journey and check the Atlas, photos and saves
node scripts/seven.mjs chromium --auto
node scripts/seven.mjs chromium --4k --angles
node scripts/seven.mjs webkit
node scripts/forge-budget.mjs --4k   # include every render pass in the Forge triangle count
npm run journey    # plays the front page with real keys in headless Chromium and takes stills
node scripts/listen.mjs tmp/listen   # renders the sound of each world and measures it
```

The walkthrough checks arrival, motion and awakening separately. Each scene gets 64 frame intervals after warm-up. A median over 20 ms or a 95th percentile over 40 ms fails the run. The 4K geometry sweep allows 50 and 100 ms respectively. Both sweeps cap each frame at 2,200,000 triangles, including reflections and shadows.

The report keeps the individual intervals and their mean. It also gives the median time per frame over six consecutive frames so a whole-millisecond clock can resolve 60 Hz. The gate uses the individual intervals.

## Credits

Built on [three.js](https://threejs.org), with [Draco](https://github.com/google/draco) and [meshoptimizer](https://github.com/zeux/meshoptimizer). Set in [Forum](https://fonts.google.com/specimen/Forum) and [Jost](https://fonts.google.com/specimen/Jost). World I's score is played on the CC0 libraries of [Versilian Studios](https://github.com/sgossner/VSCO-2-CE). All licences are in [public/licenses.txt](public/licenses.txt).
