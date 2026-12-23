import { describe, expect, it } from 'vitest';
import { Follow } from '../src/sim/follow';
import { STEP } from '../src/sim/game';
import { extent, newShell, stepShell, type Mood, type Sight } from '../src/sim/shell';
import { newHit } from '../src/sim/solids';
import { FEELS } from '../src/sim/tunings';
import { handsAtRest, newVoyager, speedOf, stepVoyager, TAP, type Hands, type Voyager, type VoyagerEvent, type World } from '../src/sim/voyager';
import { Autopilot, FILM_START } from '../proto/feel/autopilot';
import { flyVoyager, flyWallPass, openWater, wallAt } from '../proto/feel/flyers';
import { eyeJolts, type Sample } from '../proto/feel/measure';
import { report } from '../proto/feel/metrics';
import { FeelRun } from '../proto/feel/run';
import { flyV1 } from '../proto/feel/v1';

interface Flight {
  v: Voyager;
  events: VoyagerEvent[];
}

/** Flies one feel by hand for a while, calling `watch` after every step with that step's events. */
function fly(
  feel: number,
  world: World,
  seconds: number,
  hands: (t: number, v: Voyager) => Partial<Hands>,
  setup?: (v: Voyager) => void,
  watch?: (v: Voyager, t: number, events: VoyagerEvent[]) => void,
): Flight {
  const { tuning } = FEELS[feel]!;
  const v = newVoyager(0, 0, 0);
  setup?.(v);
  const events: VoyagerEvent[] = [];
  for (let i = 0; i * STEP < seconds; i++) {
    const t = i * STEP;
    const step: VoyagerEvent[] = [];
    stepVoyager(v, { ...handsAtRest(), ...hands(t, v) }, world, tuning, STEP, (e) => step.push(e));
    events.push(...step);
    watch?.(v, t, step);
  }
  return { v, events };
}

const cruising = (feel: number) => (v: Voyager) => {
  v.vz = -FEELS[feel]!.tuning.cruise;
};

/** Open water with a run line down the -Z axis from z = 0 to z = -`length`: a channel to run. */
const channel = (length: number): World => ({
  ...openWater,
  rail(x, _y, z, out) {
    out.distance = Math.hypot(x, Math.max(0, -length - z, z));
    Object.assign(out, { tx: 0, ty: 0, tz: -1, y: 1.5, pace: 1, inner: 16, outer: 24 });
    return out;
  },
});

/** Every pair of things a player would hold the Voyager to, for each of the three feels. */
describe.each(FEELS.map((f, i) => [f.tuning.name, i] as const))('the %s Voyager', (_name, feel) => {
  const { tuning } = FEELS[feel]!;
  const r = report(flyVoyager(feel));

  it('answers the first touch of a turn within 100 ms, leaning into it no later than it turns', () => {
    expect(r.firstHeading).toBeLessThan(0.1);
    expect(r.firstLean).toBeLessThan(0.1);
    expect(r.firstLean).toBeLessThanOrEqual(r.firstHeading + 0.01);
  });

  it('makes a tap, a hold and a full lock three different turns', () => {
    expect(r.tap).toBeGreaterThan(4);
    expect(r.tap).toBeLessThan(25);
    expect(r.hold).toBeGreaterThan(r.tap * 3);
    expect(r.lock).toBeGreaterThan(r.hold * 2.5);
  });

  it('skims close in at 12 to 25 m/s, and let go it slows every step and settles within 60 m', () => {
    expect(r.topSpeed).toBeGreaterThanOrEqual(12);
    expect(r.topSpeed).toBeLessThanOrEqual(25);
    let last = Infinity;
    let rose = false;
    const { v } = fly(feel, openWater, 15, () => ({}), cruising(feel), (k) => {
      const s = speedOf(k);
      if (s > last + 1e-6) rose = true;
      last = s;
    });
    expect(rose).toBe(false);
    expect(speedOf(v)).toBeLessThan(0.5);
    expect(Math.hypot(v.x, v.z)).toBeLessThan(60);
  });

  it('runs a line at 60 to 90 m/s, comes into it and out of it without a lurch, and still steers on it', () => {
    let top = 0;
    let lurch = 0;
    let last = speedOf(newVoyager(0, 0, 0));
    let ranAt = -1;
    let leftAt = -1;
    const { v } = fly(feel, channel(900), 22, () => ({ throttle: 1 }), cruising(feel), (k, t, events) => {
      const s = speedOf(k);
      top = Math.max(top, s);
      if (t > 0) lurch = Math.max(lurch, Math.abs(s - last) / STEP);
      last = s;
      for (const e of events) if (e.kind === 'mode') e.mode === 'run' ? (ranAt = t) : ranAt >= 0 && leftAt < 0 && (leftAt = t);
    });
    expect(ranAt).toBeGreaterThanOrEqual(0);
    expect(ranAt).toBeLessThan(0.5);
    expect(top).toBeGreaterThan(60);
    expect(top).toBeLessThan(90);
    // Never more than 2 g along the way, in or out.
    expect(lurch).toBeLessThan(30);
    expect(leftAt).toBeGreaterThan(ranAt);
    expect(speedOf(v)).toBeLessThan(tuning.cruise + 3);

    // Half a second of half steer at full run moves it across the line by metres, and it does not drop the run.
    const along = fly(feel, channel(5000), 9, (t) => ({ throttle: 1, steer: t > 7 && t < 7.5 ? 0.5 : 0 }), cruising(feel));
    const straight = fly(feel, channel(5000), 9, () => ({ throttle: 1 }), cruising(feel));
    expect(Math.abs(along.v.x - straight.v.x)).toBeGreaterThan(4);
    expect(along.v.mode).toBe('run');
  });

  it('dips the moment a leap is pressed, leaves the water within a tenth of a second, and flares before it lands', () => {
    let dipped = -1;
    let left = -1;
    let flaredBeforeTouch = 0;
    let touched = -1;
    let hardest = 0;
    fly(feel, openWater, 6, (t) => ({ throttle: 1, leap: t > 1 && t < 1.05 }), cruising(feel), (k, t, events) => {
      if (dipped < 0 && k.dip > 0) dipped = t;
      if (left < 0 && k.mode === 'lift') left = t;
      if (touched < 0) flaredBeforeTouch = Math.max(flaredBeforeTouch, k.flare.value);
      if (events.some((e) => e.kind === 'touch')) touched = t;
      // The thump of landing is how hard the water stops its fall.
      if (left > 0 && t > left + 0.2) hardest = Math.max(hardest, k.ay);
    });
    expect(dipped - 1).toBeLessThan(STEP * 1.5);
    expect(left - 1).toBeLessThan(0.1);
    expect(touched).toBeGreaterThan(left);
    expect(flaredBeforeTouch).toBeGreaterThan(0.3);
    expect(hardest / 15).toBeLessThan(2);
  });

  it('opens into a glide from a height and never sinks faster than it can settle', () => {
    let hardest = 0;
    let slowest = Infinity;
    fly(feel, openWater, 10, () => ({}), (k) => Object.assign(k, { y: 40, vy: 0, mode: 'lift', support: 0, air: 1, vz: -(tuning.glideFloor + 2) }), (k, t, events) => {
      if (t > 0.5 && k.mode === 'lift') slowest = Math.min(slowest, speedOf(k));
      if (events.some((e) => e.kind === 'touch')) hardest = Math.max(hardest, -k.vy);
    });
    expect(slowest).toBeGreaterThan(tuning.glideFloor - 1);
    expect(hardest).toBeLessThan(4);
  });

  it('folds like a seed, goes into the water clean, and is back up skimming within two seconds', () => {
    let plunged = -1;
    let up = -1;
    let steepest = 0;
    fly(feel, openWater, 10, (t) => ({ leap: t > 0.3 && t < 0.35 }), (k) => Object.assign(k, { y: 40, vy: 0, mode: 'lift', support: 0, air: 1, vz: -tuning.cruise }), (k, t, events) => {
      if (events.some((e) => e.kind === 'plunge')) {
        plunged = t;
        steepest = -k.vy / Math.max(speedOf(k), 0.1);
      }
      if (plunged >= 0 && up < 0 && k.mode === 'skim' && k.y > 0.5) up = t;
    });
    expect(plunged).toBeGreaterThan(0);
    // Clean: it falls in steeply, not skidding along the top.
    expect(steepest).toBeGreaterThan(1);
    expect(up - plunged).toBeGreaterThan(0);
    expect(up - plunged).toBeLessThan(2);
  });

  it('meets a wall at a slant in a soft slide along it: no stop, no snap, never into the stone', () => {
    let worst = 0;
    let last = 0;
    let slowest = Infinity;
    let deepest = -Infinity;
    const { v } = fly(feel, wallAt(6), 4, () => ({ throttle: 1 }), (k) => {
      k.yaw = -0.44;
      k.vx = Math.sin(0.44) * tuning.cruise;
      k.vz = -Math.cos(0.44) * tuning.cruise;
    }, (k, t) => {
      const s = speedOf(k);
      if (t > 0) worst = Math.max(worst, last - s);
      last = s;
      slowest = Math.min(slowest, s);
      deepest = Math.max(deepest, k.x - 6);
    });
    expect(slowest).toBeGreaterThan(tuning.cruise * 0.55);
    expect(worst / STEP).toBeLessThan(30);
    expect(deepest).toBeLessThan(-0.5);
    expect(Math.abs(v.vx)).toBeLessThan(Math.abs(v.vz) * 0.3);
  });

  it('always knows what it touches, and its signal runs through that: a pulse at once, a carrier once held', () => {
    const seen = new Set<string>();
    const pulses: string[] = [];
    const carriers: { on: boolean; through: string; t: number }[] = [];
    // On the water, a tap; then held; then up into the air while still held, which breaks the carrier.
    fly(feel, openWater, 5, (t) => ({ throttle: 1, signal: (t > 0.5 && t < 0.6) || (t > 1 && t < 4), leap: t > 2 && t < 2.05 }), cruising(feel), (k, t, events) => {
      seen.add(k.touching);
      for (const e of events) {
        if (e.kind === 'pulse') pulses.push(e.through);
        if (e.kind === 'carrier') carriers.push({ on: e.on, through: e.through, t });
      }
    });
    expect(seen).toContain('water');
    expect(seen).toContain('air');
    expect(pulses).toEqual(['water', 'water']);
    expect(carriers[0]).toMatchObject({ on: true, through: 'water' });
    expect(carriers[0]!.t - 1).toBeGreaterThanOrEqual(TAP - STEP);
    expect(carriers[0]!.t - 1).toBeLessThan(TAP + 0.02);
    // The tap was too short to become a carrier, and leaving the water broke the held one.
    expect(carriers.filter((c) => c.on)).toHaveLength(1);
    expect(carriers[1]).toMatchObject({ on: false, through: 'water' });
    expect(carriers[1]!.t).toBeLessThan(3);

    // Running a line, it touches structure, and a held signal rides it without changing the run at all.
    const quiet = fly(feel, channel(5000), 6, () => ({ throttle: 1 }), cruising(feel));
    const through: string[] = [];
    const held = fly(feel, channel(5000), 6, (t) => ({ throttle: 1, signal: t > 2 }), cruising(feel), (_k, _t, events) => {
      for (const e of events) if (e.kind === 'carrier' && e.on) through.push(e.through);
    });
    expect(held.v.touching).toBe('structure');
    expect(through).toEqual(['structure']);
    expect(held.v.x).toBeCloseTo(quiet.v.x, 6);
    expect(held.v.z).toBeCloseTo(quiet.v.z, 6);
  });
});

/** Flies with the shell on, and the camera's measure of how high a face towers, returning what the model is given. */
function flyShell(world: World, seconds: number, hands: (t: number, v: Voyager) => Partial<Hands>, setup?: (v: Voyager) => void, sights: Sight[] = [], towering = 0) {
  const shell = newShell();
  const moods = new Set<Mood>();
  const { v } = fly(1, world, seconds, hands, setup, (k) => {
    const h = { ...handsAtRest(), ...hands(k.time, k) };
    stepShell(shell, k, h.steer, sights, towering, STEP);
    moods.add(shell.pose.mood);
  });
  return { v, shell, pose: shell.pose, moods };
}

describe('the shell', () => {
  it('is a 5 m hull on the water, 9 m of wings in a glide, and a seed about 2 m across at rest', () => {
    const water = extent(flyShell(openWater, 3, () => ({ throttle: 1 }), cruising(1)).pose);
    expect(water.length).toBeCloseTo(5, 0);
    expect(water.span).toBeCloseTo(3.6, 0);
    const glide = extent(flyShell(openWater, 2, () => ({}), (k) => Object.assign(k, { y: 60, mode: 'lift', support: 0, air: 1, vz: -17 })).pose);
    expect(glide.span).toBeGreaterThan(8.5);
    expect(glide.span).toBeLessThan(9.3);
    const rest = extent(flyShell(openWater, 8, () => ({})).pose);
    expect(rest.span).toBeLessThan(2.3);
    expect(rest.height).toBeGreaterThan(2.2);
  });

  it('lets its parts lag a turn each by its own amount, so they overlap and trail', () => {
    const { pose } = flyShell(openWater, 2.2, (t) => ({ throttle: 1, steer: t > 2 ? 1 : 0 }), cruising(1));
    const sideways = ['portPetal', 'starboardPetal', 'upperKeel', 'lowerKeel'].map((p) => pose.offsets[p as 'core'].x);
    expect(new Set(sideways.map((x) => x.toFixed(4))).size).toBe(4);
  });

  it('left alone near something, turns its light toward it and grows curious', () => {
    const sight = { x: 40, y: 20, z: 0 };
    const { pose, moods } = flyShell(openWater, 8, () => ({}), undefined, [sight]);
    expect(moods).toContain('curious');
    // The sight is off to the right: the slit turns to that side.
    expect(pose.slit.yaw).toBeLessThan(0);
    expect(pose.slit.yaw).toBeGreaterThan(-2.2);
    expect(pose.slit.pitch).toBeGreaterThan(0.2);
  });

  it('keeps its light where the player behind it can see it, whatever it looks at', () => {
    const seen = (pose: { slit: { yaw: number } }) => Math.abs(pose.slit.yaw);
    expect(seen(flyShell(openWater, 3, () => ({ throttle: 1 }), cruising(1)).pose)).toBeGreaterThan(3);
    expect(seen(flyShell(openWater, 3, () => ({ throttle: 1, steer: 1 }), cruising(1)).pose)).toBeGreaterThan(1.9);
    expect(seen(flyShell(openWater, 8, () => ({}), undefined, [{ x: 0, y: 10, z: -60 }]).pose)).toBeGreaterThan(1.9);
    expect(seen(flyShell(wallAt(6), 2, () => ({ throttle: 1 }), (k) => Object.assign(k, { yaw: -0.6, vx: 14, vz: -20 })).pose)).toBeGreaterThan(1.9);
  });

  it('grieves by a wound: the light sinks and dims, and the petals close over the core', () => {
    const calm = flyShell(openWater, 2, () => ({}));
    const { pose } = flyShell(openWater, 7, () => ({}), undefined, [{ x: 30, y: 0, z: -20, wound: true }]);
    expect(pose.mood).toBe('grieving');
    expect(pose.slit.glow).toBeLessThan(0.45);
    expect(pose.slit.pitch).toBeLessThan(-0.2);
    expect(pose.offsets.core.y).toBeLessThan(calm.pose.offsets.core.y - 0.15);
    expect(pose.offsets.portPetal.y).toBeGreaterThan(0.25);
  });

  it('settles to rest when left long, flinches at stone close by fast, tucks when swift, and in awe lifts its core free', () => {
    expect(flyShell(openWater, 12, () => ({})).moods).toContain('resting');
    const scared = flyShell(wallAt(6), 2, () => ({ throttle: 1 }), (k) => Object.assign(k, { yaw: -0.6, vx: 14, vz: -20 }));
    expect(scared.moods).toContain('afraid');
    expect(flyShell(channel(5000), 6, () => ({ throttle: 1 }), cruising(1)).moods).toContain('swift');
    const awe = flyShell(openWater, 4, () => ({}), undefined, [], 1);
    expect(awe.pose.mood).toBe('awe');
    // Free of its petals, but never so far that it looks torn off.
    expect(awe.pose.offsets.core.y).toBeGreaterThan(0.35);
    expect(awe.pose.offsets.core.y).toBeLessThan(0.6);
    expect(awe.pose.slit.pitch).toBeGreaterThan(0.5);
  });
});

describe('the camera', () => {
  it('keeps level with or ahead of a held turn where version one trailed it, holds the horizon, and frames the Voyager at 12 to 18 % of the height', () => {
    const v1 = report(flyV1);
    expect(v1.cameraLead).toBeLessThan(-20);
    for (let feel = 0; feel < 3; feel++) {
      const r = report(flyVoyager(feel));
      expect(r.cameraLead).toBeGreaterThan(0);
      expect(r.firstCamera).toBeLessThan(v1.firstCamera);
      expect(r.size).toBeGreaterThan(0.12);
      expect(r.size).toBeLessThan(0.18);
      expect(r.horizonWorst).toBe(0);
      // Keys flicked left and right every second swing the view without whipping it.
      expect(r.eyeJerk).toBeLessThan(700);
    }
  });

  it('pulls in beside a wall with less than half the jolt of the camera before it', () => {
    for (let feel = 0; feel < 3; feel++) {
      const pass = flyWallPass(feel);
      expect(pass.closest).toBeLessThan(2);
      const now = eyeJolts(pass.now).jerk;
      const before = eyeJolts(pass.before).jerk;
      expect(now, FEELS[feel]!.tuning.name).toBeLessThan(before * 0.5);
    }
  });

  it('tips up by itself under a towering face, and gives way to the hand at once without a jump', () => {
    const { tuning, framing } = FEELS[1]!;
    const w = wallAt(0, 200);
    // Still on the water 60 m off the wall, facing it.
    const v = newVoyager(-60, 0, -Math.PI / 2);
    const cam = new Follow(v, framing, tuning.cruise, tuning.run);
    const pitch = () => Math.atan2(cam.view.look.y - cam.view.position.y, Math.hypot(cam.view.look.x - cam.view.position.x, cam.view.look.z - cam.view.position.z));
    const level = pitch();
    for (let i = 0; i * STEP < 8; i++) {
      stepVoyager(v, handsAtRest(), w, tuning, STEP, () => {});
      cam.step(v, w, { yaw: 0, pitch: 0 }, STEP);
    }
    expect(cam.towering).toBeGreaterThan(0.6);
    expect(pitch() - level).toBeGreaterThan(0.15);
    // The hand nudges the view up a hundredth: it moves a hundredth, and then holds where the hand left it.
    const before = pitch();
    cam.step(v, w, { yaw: 0, pitch: 0.01 }, STEP);
    const after = pitch();
    expect(Math.abs(after - before - 0.01)).toBeLessThan(0.006);
    for (let i = 0; i * STEP < 1; i++) cam.step(v, w, { yaw: 0, pitch: 0 }, STEP);
    expect(Math.abs(pitch() - after)).toBeLessThan(0.02);
  });

  it('flies the whole course in every feel without the eye touching stone or water, holding the Voyager in frame', () => {
    const hit = newHit();
    for (let feel = 0; feel < 3; feel++) {
      const run = new FeelRun(feel);
      run.reset(FILM_START, run.feel.tuning.cruise);
      const pilot = new Autopilot();
      const stages = new Set<string>();
      const modes = new Set<string>();
      let closestStone = Infinity;
      let closestBody = Infinity;
      let lowest = Infinity;
      let fastest = 0;
      let grazes = 0;
      const eye: Sample[] = [];
      for (let i = 0; i < 90 * 30; i++) {
        const events = run.advance(1 / 30, pilot.read(run));
        grazes += events.filter((e) => e.kind === 'graze' && e.amount > 0.3).length;
        stages.add(pilot.stage);
        modes.add(run.voyager.mode);
        fastest = Math.max(fastest, speedOf(run.voyager));
        const p = run.camera.view.position;
        closestStone = Math.min(closestStone, run.world.solid(p.x, p.y, p.z, hit).distance);
        closestBody = Math.min(closestBody, Math.hypot(p.x - run.voyager.x, p.y - run.voyager.y, p.z - run.voyager.z));
        lowest = Math.min(lowest, p.y);
        const l = run.camera.view.look;
        eye.push({ t: i / 30, px: p.x, py: p.y, pz: p.z, lx: l.x, ly: l.y, lz: l.z, camYaw: Math.atan2(-(l.x - p.x), -(l.z - p.z)) } as Sample);
      }
      const name = FEELS[feel]!.tuning.name;
      expect([...stages], name).toEqual(['open', 'gap', 'channel', 'shaft', 'top', 'cable', 'drop', 'home', 'rest'].slice(0, stages.size));
      expect(stages.size, name).toBeGreaterThanOrEqual(8);
      expect([...modes].sort(), name).toEqual(['fold', 'lift', 'run', 'skim']);
      expect(fastest, name).toBeGreaterThan(60);
      expect(grazes, name).toBe(0);
      expect(closestStone, name).toBeGreaterThan(0.5);
      expect(closestBody, name).toBeGreaterThan(6);
      expect(lowest, name).toBeGreaterThan(0.5);
      // No edge of stone or surface it passes ever kicks the eye: the jolts that were there peaked near 4000.
      expect(eyeJolts(eye).jerk, name).toBeLessThan(1600);
    }
  });
});

describe('the measure', () => {
  it('reads version one as its owner felt it: fast, slow to show a turn, a camera that trails, a long coast', () => {
    const v1 = report(flyV1);
    expect(v1.topSpeed).toBeGreaterThan(30);
    expect(v1.firstHeading).toBeGreaterThan(0.1);
    expect(v1.coastDistance).toBeGreaterThan(100);
  });
});
