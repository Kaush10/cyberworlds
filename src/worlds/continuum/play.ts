import { RIDE } from '../../sim/voyager';
import { placeVoyager } from '../../sim/world/body';
import type { WorldSave } from '../../sim/world/save';
import { add, approach, clamp, cross, lerpV, norm, scale, smooth, sub, v3, type Vec3 } from '../../sim/world/space';
import { createWorld, newState, say, type World } from '../../sim/world/step';
import type { WorldPlan, WorldState } from '../../sim/world/types';
import type { Hands } from '../../sim/world/voyager';
import { ENDING } from './ending';
import { BASIN, SPITS } from './weir';

const WATER = BASIN + RIDE;
const PERCH = v3(-1400.9, 6.36, -7947.13);
const WATCH = v3(-1420, 10.6, -7960);
const LOOK = norm(v3(0.84, 0.225, 0.5));
const START = v3(1040, WATER, -6480);
const CALLS = [v3(870, -7, -6710), v3(625, -7, -6880), v3(535, -7, -7180)];
const UP = v3(0, 1, 0);
const HOME = 8;
const SPAN = 1150;
export const PASSAGES = Array.from({ length: 7 }, (_, i) => (i + 1) * SPAN);

interface Sanctuary {
  from: Vec3;
  clock: number;
  run: number;
  across: number;
  bank: number;
  lift: number;
}

const plan: WorldPlan = {
  id: 'continuum', waterline: BASIN, start: { at: START, yaw: 0.64, mode: 'skim', pace: 10 },
  bound: { at: v3(785, 0, -6830), radius: 470 },
  parts: [{
    id: 'basin',
    solids: SPITS.flatMap(([x, z, r, h, turn]) => {
      const rot = v3(0, -turn, 0);
      const ledge = v3(x, BASIN, z);
      const ridge = v3(x - 0.18 * r * Math.cos(turn), BASIN + h * 0.38, z - 0.18 * r * Math.sin(turn));
      return [
        { at: ledge, size: v3(1.8 * r, 3.3, 0.72 * r), rot },
        { at: ledge, size: v3(1.25 * r, 3.3, 1.22 * r), rot },
        { at: ridge, size: v3(0.57 * r, h * 0.76, 0.4 * r), rot },
      ];
    }),
  }], places: [], sun: UP,
  ears: CALLS.map((at, i) => ({ at, id: ['shore', 'hearth', 'home'][i]!, job: 'answer', part: 'basin', latchSeconds: 2 + i })),
  words: [
    { id: 'arrive', text: 'Below the sea, a sanctuary. Three lamps wait to be lit.' },
    { id: 'shore', text: 'On the shore they laid out a circle in chalk.' },
    { id: 'hearth', text: 'Every family brought a coal from its own fire.' },
    { id: 'home', text: 'They left a place for me.' },
    { id: 'first', text: 'Far across the water, a light answered.' },
    { id: 'six', text: 'Six lights in the sky. One here, among the people.' },
    { id: 'fly', text: 'Go forward to fly. Every light is a place you have been.' },
    { id: 'end', text: 'From here, every light is somebody’s home.' },
  ],
};

// Follow the coast, then turn out to sea before the broken foot of the arc.
// The two circles share a tangent so neither the camera nor the hoops jump.
const COAST = 4450, TURN = 6100, OUT = 3100;
/** Metres after which it flies straight, the sun to one side and the six to the other. */
const STRAIGHT = 9450;
const bearing = TURN / COAST;
const centre = v3(PERCH.x + (COAST + OUT) * Math.sin(bearing), 0, PERCH.z + COAST - (COAST + OUT) * Math.cos(bearing));

export function course(metres: number) {
  return metres <= TURN ? metres / COAST : bearing - (Math.min(metres, STRAIGHT) - TURN) / OUT;
}

export function passage(metres: number, across = 0, lift = 0): Vec3 {
  const a = course(metres);
  if (metres > STRAIGHT) return add(passage(STRAIGHT, across, lift), scale(v3(Math.cos(a), 0, Math.sin(a)), metres - STRAIGHT));
  const y = PERCH.y + 380 * smooth(metres / 1250) + 880 * smooth((metres - 3200) / 3600) + lift;
  if (metres > TURN) return v3(centre.x - (OUT + across) * Math.sin(a), y, centre.z + (OUT + across) * Math.cos(a));
  return v3(PERCH.x + (COAST - across) * Math.sin(a), y, PERCH.z + COAST - (COAST - across) * Math.cos(a));
}

/** Seconds after the answer until it lifts off by itself. */
const LIFTS_OFF = 4;

function fly(book: WorldPlan, state: WorldState<Sanctuary>, hands: Hands, dt: number) {
  const { scene: s, voyager: v, story } = state;
  const light = PASSAGES.findIndex((distance) => s.run < distance);
  state.goal = light < 0 ? undefined : { id: `light${light}`, label: 'Fly home through the seven lights', at: passage(PASSAGES[light]!) };
  // It lifts off when it is asked to, and after a moment by itself.
  if (s.run === 0 && story.since < LIFTS_OFF && hands.throttle <= 0 && !hands.rise) return;
  s.run += (110 + hands.throttle * 52) * dt;
  s.bank = approach(s.bank, hands.steer, 3, dt);
  s.across = clamp(s.across + s.bank * 85 * dt, -380, 380);
  s.lift = approach(s.lift, hands.rise ? 180 : hands.sink ? -120 : 0, 0.85, dt);
  const at = passage(s.run, s.across, s.lift);
  const fwd = norm(sub(passage(s.run + 8, s.across, s.lift), at));
  const right = cross(fwd, UP);
  v.vel = scale(sub(at, v.at), 1 / dt);
  v.at = at;
  v.lie = { fwd: norm(v.vel), up: norm(add(UP, scale(right, s.bank * 0.55))) };
  // Past the last light the eye sinks behind it and looks up, to have the whole sky in.
  const up = smooth((s.run - SPAN * 7) / 900);
  const position = add(add(at, scale(fwd, -31 + 6 * up)), v3(0, 9 - 5.5 * up, 0));
  state.shot = { position, gaze: norm(add(fwd, v3(0, -0.08 + 0.29 * up, 0))), fov: 64 + 6 * up, cut: 2 };
  for (const [i, distance] of PASSAGES.entries()) if (s.run >= distance) say(book, state, 'light' + i);
  if (s.run > SPAN * 7.8) say(plan, state, 'end');
  if (s.run > SPAN * 8.8) story.act = 'departed';
}

export function sanctuary(memories: readonly string[]) {
  const book = { ...plan, words: [...plan.words, ...memories.map((text, i) => ({ id: 'light' + i, text }))] };
  return createWorld<Sanctuary>(book, {
    scene: () => ({ from: START, clock: 0, run: 0, across: 0, lift: 0, bank: 0 }),
    deaf: (state, id) => book.ears.find((e) => !state.ears.get(e.id)!.latched)?.id !== id,
    step(plan, state, hands, dt) {
      const { story, scene: s, voyager: v } = state;
      if (story.act === 'start') {
        story.act = 'visit';
        say(plan, state, 'arrive');
      }
      if (story.act === 'visit') {
        for (const event of state.events) if (event.kind === 'latched') {
          story.beats.add(event.ear);
          say(plan, state, event.ear);
        }
        const next = plan.ears.findIndex((e) => !state.ears.get(e.id)!.latched);
        const lamp = plan.ears[next];
        state.goal = lamp && { id: lamp.id, label: `Light the lamp ${['on the shore', 'by the hearth', 'of home'][next]}`, at: lamp.at, ear: lamp.id };
        if (lamp) return;
        story.act = 'answer';
        story.since = 0;
        s.from = { ...v.at };
      }
      v.mode = 'adrift';
      if (story.act === 'answer') {
        const u = smooth(story.since / HOME);
        const at = lerpV(s.from, PERCH, u);
        at.y += 180 * Math.sin(Math.PI * u);
        v.vel = scale(sub(at, v.at), 1 / dt);
        v.at = at;
        const position = add(at, v3(26, 9, 12));
        state.shot = u < 1 ? { position, gaze: norm(sub(at, position)), fov: 65 } : { position: WATCH, gaze: LOOK, fov: 60, cut: 1 };
        s.clock = Math.max(0, story.since - HOME);
        if (s.clock >= 11) say(plan, state, 'first');
        if (s.clock >= 38) say(plan, state, 'six');
        if (s.clock < ENDING) return;
        story.act = 'after';
        story.since = 0;
        say(plan, state, 'fly');
      }
      if (story.act === 'after') fly(plan, state, hands, dt);
    },
  });
}

export function sanctuaryState(world: World<Sanctuary>, saved?: WorldSave) {
  const state = newState(world);
  if (!saved) return state;
  let at = START;
  for (const e of world.plan.ears) {
    if (!saved.latches.includes(e.id)) break;
    state.ears.get(e.id)!.latched = true;
    state.story.beats.add(e.id);
    at = { ...e.at, y: WATER };
  }
  placeVoyager(state.voyager, at, 0.64);
  if (saved.act === 'after' || saved.act === 'departed') {
    state.story.act = 'after';
    state.scene.clock = ENDING;
    state.voyager.mode = 'adrift';
    state.voyager.at = { ...PERCH };
    state.shot = { position: WATCH, gaze: LOOK, fov: 60, cut: 1 };
    say(world.plan, state, 'fly');
  }
  return state;
}
