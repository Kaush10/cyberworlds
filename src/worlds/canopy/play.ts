import { asksToMove, RIDE } from '../../sim/voyager';
import { placeVoyager, release } from '../../sim/world/body';
import type { WorldSave } from '../../sim/world/save';
import { add, dist, lerpV, norm, scale, smooth, sub, v3, type Vec3 } from '../../sim/world/space';
import { createWorld, newState, say, type World } from '../../sim/world/step';
import type { WorldPlan } from '../../sim/world/types';
import { type Land, lowWood } from './land';
import { boughShape, groundShape, HUB, hubShape, lesserShape, ringShape, roofShape, trunkShape } from './solids';

const FIRST = v3(-40, RIDE, 580);
export const GATE = v3(270, 17, -245);
export const OPEN = 420;
/** The three seeds, in the order they wake. */
export const SEEDS = [v3(-300, 11, 315), v3(60, 11, 337), v3(350, 11, 60)];
const WOVEN = 'woven';
/** Seconds up the well to the roof, on the way out, and the way over the crowns from there. */
const CLEARS = 9, OUT = v3(0.35, 0, 0.937);
interface Garden {
  open: number;
  leaving?: Vec3;
}

export function garden(land: Land) {
  const { info } = land;
  const star = v3(...info.star.at);
  const trees = info.great.flatMap((t) => [trunkShape(t), boughShape(t.boughs)]);
  const iron = info.rings.map((r) => ringShape(r, star));
  const plan: WorldPlan = {
    id: 'canopy', start: { at: v3(40, 72, 1720), yaw: 0, mode: 'air' },
    parts: [
      { id: 'garden', solids: [], shapes: [groundShape(land), lesserShape(land), boughShape(lowWood(land)), ...trees, ...iron,
        hubShape(add(star, v3(0, -HUB.below, 0))), roofShape(land, OPEN, 4200, 'roof')] },
      { id: WOVEN, solids: [], shapes: [roofShape(land, -1, OPEN, WOVEN)] },
    ],
    ears: SEEDS.map((at, i) =>
      ({ at, id: ['root', 'leaf', 'fruit'][i]!, job: 'unweave', part: 'garden', latchSeconds: 2.5 })),
    places: [], bound: { at: v3(), radius: 2250 }, sun: v3(0, 1, 0),
    // Each seed breathes out as it wakes, and with the last the whole well under the star begins to draw.
    thermals: [
      { at: v3(-345, 6, 345), radius: 42, high: 108, rises: 8, ear: 'root' },
      { at: v3(60, 6, 392), radius: 42, high: 108, rises: 8, ear: 'leaf' },
      { at: v3(402, 6, 60), radius: 42, high: 108, rises: 8, ear: 'fruit' },
      { at: v3(0, 6, 0), radius: 110, high: 900, rises: 24, ear: 'fruit' },
    ],
    words: [
      { id: 'arrive', text: 'They grew a roof to keep one small star warm.' },
      { id: 'call', text: 'Three seeds still float. Each one is waiting to be asked.' },
      { id: 'root', text: 'The roots remember rain.' },
      { id: 'leaf', text: 'The leaves remember wind.' },
      { id: 'fruit', text: 'Inside the fruit, a little of the sky.' },
      { id: 'open', text: 'For the first time in a thousand years, noon.' },
      { id: 'gate', text: 'Cross the Meridian Gate in the sunlit water.' },
    ],
  };
  return createWorld<Garden>(plan, {
    scene: () => ({ open: 0 }),
    deaf: (state, id) => plan.ears.find((e) => !state.ears.get(e.id)!.latched)?.id !== id,
    step(plan, state, hands) {
      const { voyager: v, story, scene: s } = state;
      const t = story.since;
      const next = plan.ears.findIndex((e) => !state.ears.get(e.id)!.latched);
      const seed = plan.ears[next];
      if (!s.open) state.goal = seed && { id: seed.id, label: `Wake the ${['first', 'second', 'last'][next]} seed`, at: seed.at, ear: seed.id };
      if (story.act === 'start') {
        say(plan, state, 'arrive');
        const start = plan.start.at;
        const u = Math.min(1, t / 18);
        v.mode = 'adrift';
        v.at = lerpV(start, FIRST, u * (2 - u));
        // Bank west of the trunk above the landing and come level over the mere.
        const bend = Math.sin(Math.PI * u) ** 2;
        const rate = Math.PI / 18 * Math.sin(2 * Math.PI * u);
        v.at.x -= 170 * bend;
        v.at.y += 95 * bend;
        v.vel = scale(sub(FIRST, start), (1 - u) / 9);
        v.vel.x -= 170 * rate;
        v.vel.y += 95 * rate;
        // Keep the chase springs with the scripted flight so they meet the skiff at the water.
        const landing = smooth((u - 0.65) / 0.35);
        Object.assign(v.body, v.at, { vx: v.vel.x, vy: v.vel.y, vz: v.vel.z, yaw: 0.76 * landing });
        const position = add(v.at, v3(6 + 10 * landing, 5, 29 - 6 * landing));
        state.shot = { position, gaze: norm(lerpV(v3(-0.07 + 0.28 * bend, 0.17, -1), v3(-0.7, -0.1, -1), landing)), fov: 58 };
        // Whoever wants to fly may do so at once, from where the way in has brought them.
        const taken = t > 1 && asksToMove(hands);
        if (u < 1 && !taken) return;
        if (taken) {
          v.yaw = Math.atan2(-v.vel.x, -v.vel.z);
          release(v, Math.hypot(v.vel.x, v.vel.z));
        } else placeVoyager(v, FIRST, 0.76);
        delete state.shot;
        story.act = 'visit';
        story.since = 0;
        say(plan, state, 'call');
      }
      if (story.act === 'visit') {
        for (const event of state.events) if (event.kind === 'latched') {
          story.beats.add(event.ear);
          say(plan, state, event.ear);
        }
        if (seed) return;
        story.act = 'after';
        story.since = 0;
        say(plan, state, 'open');
        return;
      }
      s.open = s.leaving ? OPEN : OPEN * smooth(t / 11);
      if (t >= 11) {
        state.gone.add(WOVEN);
        say(plan, state, 'gate');
      }
      if (!s.leaving && t < 11) {
        const position = add(v.at, v3(12, 6, 35));
        const rise = smooth((t - 3.1) / 4.8);
        state.shot = { position, gaze: norm(sub(v3(0, 27 + 613 * rise, 0), position)), fov: 68 + 18 * rise };
      } else delete state.shot;
      if (!s.leaving && t >= 11 && dist(v.at, GATE) < 36) {
        s.leaving = { ...v.at };
        story.beats.add('leaving');
        story.since = 0;
        return;
      }
      state.goal = s.leaving ? undefined : { id: 'gate', label: 'Fly through the open gate', at: GATE };
      if (!s.leaving) return;
      v.mode = 'adrift';
      // Drawn up the well to the roof, and from there out over the crowns, the star left behind and below.
      const over = Math.max(t - CLEARS, 0), spent = Math.exp(-over / 3.5);
      v.at = add(lerpV(s.leaving, v3(220, 0, -130), smooth(t / 7)), scale(OUT, 25 * over * over));
      v.at.y = s.leaving.y + 14 * Math.min(t, CLEARS) ** 2 + 100 * over + 532 * (1 - spent);
      v.vel = v3(OUT.x * 50 * over, over ? 100 + 152 * spent : 28 * t, OUT.z * 50 * over);
      const turned = smooth(over / 3);
      v.lie = { fwd: norm(lerpV(v.lie.fwd, norm(v.vel), 0.012 * turned)), up: norm(lerpV(v.lie.up, v3(-OUT.x * 0.4, 1, -OUT.z * 0.4), 0.02 * turned)) };
      // The eye falls back past the Voyager to look down on it all.
      const back = smooth((t - CLEARS + 1) / 4.4);
      const position = add(v.at, lerpV(v3(20, -Math.min(t * 3, 18), 37), v3(15, 8, 20), back));
      const whole = norm(sub(add(star, v3(0, 30, 0)), position));
      state.shot = { position, gaze: norm(lerpV(norm(sub(v.at, position)), whole, 0.86 * back)), fov: 73 };
      if (t > 14.8) story.act = 'departed';
    },
  });
}

export function gardenState(world: World<Garden>, saved?: WorldSave) {
  const state = newState(world);
  if (!saved || saved.act === 'start') return state;
  let at = FIRST;
  for (const ear of world.plan.ears) {
    if (!saved.latches.includes(ear.id)) break;
    state.ears.get(ear.id)!.latched = true;
    state.story.beats.add(ear.id);
    at = { ...ear.at, y: RIDE };
  }
  const open = saved.act === 'after' || saved.act === 'departed';
  state.story.act = open ? 'after' : 'visit';
  state.story.since = open ? 12 : 0;
  if (open) state.gone.add(WOVEN);
  placeVoyager(state.voyager, at, 0);
  say(world.plan, state, open ? 'gate' : 'call');
  return state;
}
