import { describe, expect, it } from 'vitest';
import { FEELS } from '../../src/sim/tunings';
import { bodyWorld, placeVoyager } from '../../src/sim/world/body';
import { WorldEye } from '../../src/sim/world/eye';
import { add, apply, dist, dot, len, norm, scale, sub, v3 } from '../../src/sim/world/space';
import { step, STEP } from '../../src/sim/world/step';
import { NO_HANDS } from '../../src/sim/world/voyager';
import { createZenith, restoreZenith, saveZenith, zenithState } from '../../src/worlds/zenith/live';
import { zenithPilot } from '../../src/worlds/zenith/pilot';
import { LOT, STOP, townPart } from '../../src/worlds/zenith/plan';
import type { ZenithState } from '../../src/worlds/zenith/story';

const world = createZenith();
/** Plays with these hands until this has come to pass, and says when. */
function until(state: ZenithState, done: (state: ZenithState) => boolean, hands: (state: ZenithState) => Parameters<typeof step>[2] = () => NO_HANDS, most = 60): number {
  const from = state.time;
  while (!done(state) && state.time - from < most) step(world, state, hands(state), STEP);
  return state.time - from;
}

describe('the visit to World III', () => {
  it('plays from the tops of the cloud to the thread with nothing but hands, never through stone and never out of the frame', () => {
    const state = zenithState(world), pilot = zenithPilot(), { framing, tuning } = FEELS[1]!;
    const eye = new WorldEye(state, framing, tuning.cruise, tuning.run), body = bodyWorld(world.body);
    const through: string[] = [], saves = [saveZenith(state, 0)];
    let act = '', out = 0, longest = 0, where = '', hung = false, fell = 0;
    while (pilot.name !== 'done' && state.time < 460) {
      const was = state.voyager.at;
      step(world, state, pilot.hands(state, STEP), STEP);
      const { voyager: { at }, story, shot, scene } = state;
      if (story.act !== act) (act = story.act), saves.push(saveZenith(state, 0));
      const hit = world.frame.ray(was, at);
      if (hit && through.length < 5) through.push(`${state.time.toFixed(1)} s through ${hit.part}`);
      if (scene.lot !== undefined && scene.lot < 0) hung ||= !state.gone.has(LOT) && !state.free.has(LOT);
      if (scene.lot && state.free.has(LOT)) fell = Math.max(fell, scene.lot);
      if (Math.round(state.time / STEP) % 4) continue;
      eye.step(state, world.lines, body, { yaw: 0, pitch: 0 }, 4 * STEP);
      const { position, look, fov } = eye.view, off = Math.acos(dot(norm(sub(look, position)), norm(sub(at, position))));
      out = off > (fov * Math.PI) / 360 && (!shot || story.act === 'departed') ? out + 4 * STEP : 0;
      if (out > longest) (longest = out), (where = state.time.toFixed(1));
    }
    expect(pilot.name, JSON.stringify(pilot.log)).toBe('done');
    expect(state.story.act).toBe('departed');
    expect([...state.said].sort()).toEqual(['below', 'chose', 'five', 'floor', 'gone', 'instructions', 'lot', 'sixth']);
    expect(through).toEqual([]);
    // The town hangs until its mouth opens, and is seen falling until the cloud has shut over it.
    expect(hung).toBe(true);
    expect(fell).toBeGreaterThan(30);
    expect(longest, `out of the frame at ${where} s`).toBeLessThan(0.4);

    // Wherever it is left, it is taken up again there, with the same behind it, and moves on.
    for (const save of saves) {
      const back = restoreZenith(world, JSON.parse(JSON.stringify(save))), { at } = back.voyager;
      expect(back.gone.has(LOT), save.act).toBe(save.beats.includes('lot'));
      expect(back.ears.get(STOP)!.latched, save.act).toBe(save.latches.includes(STOP));
      until(back, (s) => s.time > 3);
      expect(len(back.voyager.vel) > 5 || dist(back.voyager.at, at) < 12, `${save.act}: falls`).toBe(true);
      expect(world.frame.nearest(back.voyager.at, 5).t, save.act).toBeGreaterThan(0.4);
    }
  });

  it('sets whoever does nothing at all down among the crowd', () => {
    const state = zenithState(world);
    until(state, (s) => s.scene.lot !== undefined, undefined, 220);
    until(state, () => false, undefined, 6);
    expect(state.voyager.mode).toBe('skim');
    expect(dist(state.voyager.at, world.plan.terraces.cost.at)).toBeLessThan(27);
  });

  it('leans all of the city, and what hangs from it, toward a well that is called into, and comes level again', () => {
    const { wells, held } = world.plan, at = wells[2]!.at, state = zenithState(world);
    state.story.act = 'city';
    for (const beat of ['woke', 'over', 'city']) state.story.beats.add(beat);
    placeVoyager(state.voyager, add(at, v3(0, 3, 0)));
    const town = held[0]!, hangs = () => apply(state.poses.get(townPart(town.n))!, town.mouth);
    step(world, state, NO_HANDS, STEP);
    const before = hangs(), well = apply(state.poses.get('city')!, at);
    until(state, (s) => s.time > 14, (s) => ({ ...NO_HANDS, signal: true, aim: norm(sub(at, s.voyager.at)) }));
    expect(state.scene.balance.water[2]).toBeGreaterThan(0.9);
    // Down on its side, by tens of metres; and a town at the far end of it goes with it.
    expect(well.y - apply(state.poses.get('city')!, at).y).toBeGreaterThan(10);
    expect(dist(before, hangs())).toBeGreaterThan(10);
    expect(dist(state.voyager.at, apply(state.poses.get('city')!, at))).toBeLessThan(12);
    until(state, () => false, undefined, 200);
    expect(Math.hypot(state.scene.balance.east, state.scene.balance.south)).toBeLessThan(1e-3);
  });

  it('keeps what stops the engine deaf until one has seen what they do', () => {
    for (const seen of [false, true]) {
      const state = zenithState(world), { points } = world.lines.get('stump')!, ear = world.plan.ears.find((e) => e.id === STOP)!;
      for (const beat of ['woke', 'over', 'city', ...(seen ? ['lot', 'gone'] : [])]) state.story.beats.add(beat);
      placeVoyager(state.voyager, points[points.length - 1]!);
      const took = until(state, (s) => s.ears.get(STOP)!.latched, (s) => ({ ...NO_HANDS, signal: true, aim: norm(sub(ear.at, s.voyager.at)) }), 14);
      expect(state.ears.get(STOP)!.latched).toBe(seen);
      if (seen) expect(took).toBeGreaterThan(7.5);
    }
  });
});

it('a run on something wide keeps a Voyager that carves to its very edge', () => {
  const state = zenithState(world), line = world.lines.get(world.plan.firstRun)!;
  state.story.act = 'city';
  placeVoyager(state.voyager, line.points[4]!);
  const along = norm(sub(line.points[6]!, line.points[4]!));
  Object.assign(state.voyager.body, { vx: along.x * 40, vy: along.y * 40, vz: along.z * 40 });
  state.voyager.vel = scale(along, 40);
  until(state, (s) => !!s.voyager.ride);
  const rode = until(state, (s) => !s.voyager.ride, () => ({ ...NO_HANDS, steer: 1 }));
  expect(rode).toBeGreaterThan(12);
});
