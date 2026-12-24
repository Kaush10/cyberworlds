import type { Realm } from '../journey/realm';
import { apply, clamp, POSE0 } from '../sim/world/space';
import type { ArchiveScene } from '../worlds/archive/story';
import { ANSWERS } from '../worlds/continuum/ending';
import type { ZenithPlan } from '../worlds/zenith/plan';
import { recording } from './recordings';
import { follow } from './voices';

const echoes = ['glass', 'drop', 'vault', 'piston', 'rift', 'hammer'] as const;
type Take = 'spray' | typeof echoes[number];
const takes: Record<string, readonly Take[]> = {
  meridian: ['spray', 'glass'], canopy: ['drop'], zenith: ['vault'], archive: ['piston', 'hammer', 'spray'],
  mountain: ['rift'], continuum: echoes,
};

/** Keep the first crack dry, with a separate, darker return for distant sounds. */
export function playTake(out: AudioNode, buffer: AudioBuffer, at: number, gain: number, pan: number, hz: number, rate = 1) {
  const ctx = out.context;
  const source = new AudioBufferSourceNode(ctx, { buffer, playbackRate: rate });
  const colour = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: hz, Q: 0.45 });
  source.connect(colour).connect(new StereoPannerNode(ctx, { pan })).connect(new GainNode(ctx, { gain })).connect(out);
  source.start(at);
  return source;
}

/** The wind shadow extends below each swinging keel. */
function shelter({ world, state }: Realm) {
  const { at } = state.voyager;
  let cover = 0;
  for (const { n, mouth, L, size } of (world.plan as ZenithPlan).held) {
    const p = apply(state.poses.get('town-' + n) ?? POSE0, { ...mouth, y: mouth.y - L * 0.62 });
    const below = clamp(p.y - at.y, -L * 0.44, L * 0.55);
    const d = Math.hypot(p.x - at.x, p.z - at.z, p.y - at.y - below);
    cover = Math.max(cover, clamp((650 * size - d) / (390 * size), 0, 1));
  }
  return cover;
}

export function coast(realm: Realm, out: AudioNode, send: AudioNode) {
  const { state, world: { plan: { id } } } = realm;
  const ctx = out.context;
  const bank = new Map<Take, AudioBuffer>();
  const ready = Promise.all((takes[id] ?? []).map(async name => {
    const buffer = await recording(ctx, 'coast/' + name + '.mp3').catch(error => console.warn(error));
    if (buffer) bank.set(name, buffer);
  }));
  const distant = new GainNode(ctx, { gain: 0.68 });
  distant.connect(out);
  distant.connect(send);
  const hear = (name: Take, level: number, pan: number, hz: number, rate = 1, delay = 0, far = false) => {
    const buffer = bank.get(name);
    if (buffer) return playTake(far ? distant : out, buffer, ctx.currentTime + delay, level, pan, hz, rate);
  };
  let next = 0, count = 0, pulse = 0, arm = false, answer = 0;
  let gap: AudioBufferSourceNode | undefined;
  return {
    ready,
    signal() {
      if (id === 'meridian') hear('glass', 0.59, -0.21, 6900, 0.95, 0.12, true);
    },
    lit(pan: number) {
      if (id === 'meridian') hear('glass', 0.64, pan, 8800, 1.05, 0.32, true);
      if (id === 'canopy') {
        hear('drop', 0.82, pan, 8100, 1.23, 0.07);
        hear('drop', 0.51, -pan, 3200, 0.83, 0.49, true);
      }
    },
    frame(speed: number, water: boolean) {
      const now = ctx.currentTime;
      const side = count % 2 ? -1 : 1;
      const v = state.voyager;
      if (id === 'meridian' && water && speed > 12 && now >= next) {
        hear('spray', 0.32 * Math.min(speed / 50, 1), side * 0.55, 11600, 0.95 + side * 0.08);
        next = now + 2.15 + 18 / speed;
        count++;
      } else if (id === 'canopy' && now >= next) {
        const roof = count % 3 === 0;
        const high = clamp(v.at.y / 250, 0, 1);
        const near = roof ? high : 1 - high;
        hear('drop', 0.26 + 0.43 * near, side * (roof ? 0.84 : 0.35), 1900 + near * 7000, roof ? 0.74 : 1.04, 0, roof);
        next = now + 1.6 + 1.1 * (1 + Math.cos(++count * 4));
      } else if (id === 'zenith') {
        const cover = shelter(realm);
        if (cover > 0.33 && now >= next) {
          hear('vault', 0.54 * cover, side * 0.32, 1850, 0.92, 0, true);
          next = now + 3.35;
          count++;
        }
        return cover;
      } else if (id === 'archive') {
        const { wheel, gaze } = state.scene as ArchiveScene;
        const stroke = Math.floor(wheel / Math.PI);
        if (stroke !== pulse) hear('hammer', 0.23, stroke % 2 ? -0.57 : 0.57, 540, 0.79);
        pulse = stroke;
        const moving = (gaze > 0 && gaze < 1) || (state.angles.get('blade') ?? 0) > 0;
        if (moving && !arm) hear('piston', 0.69, gaze > 0 ? 0.61 : -0.61, 7200);
        arm = moving;
        if (now >= next) {
          hear('spray', 0.14, side * 0.79, 9500, 1.32);
          next = now + 2.3 + 0.7 * Math.cos(++count * 1.9);
        }
      } else if (id === 'mountain') {
        const rate = 0.57 + 0.69 * clamp(v.at.y / 230, 0, 1);
        if (!gap) {
          gap = hear('rift', 0.33, side * 0.39, 1400, rate, 0, true);
          if (gap) {
            gap.onended = () => { gap = undefined; };
            count++;
          }
        } else follow(gap.playbackRate, rate, now, 0.17);
      } else if (id === 'continuum' && state.story.act === 'answer') {
        const { clock } = state.scene as { clock: number };
        if (answer < ANSWERS.length && clock >= ANSWERS[answer]!) {
          hear(echoes[answer]!, [0.96, 1.1, 0.54, 0.61, 0.45, 0.31][answer]!, (answer - 2.5) * 0.29, 6700, 1, 0, true);
          answer++;
        }
      }
      return 0;
    },
  };
}
