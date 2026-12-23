import { describe, expect, it } from 'vitest';
import { glassMeridian } from '../src/realms/glass-meridian';
import type { View } from '../src/sim/view';
import { Game, STEP } from '../src/sim/game';
import { wrapAngle, type Vec3 } from '../src/sim/math';
import { HULL_RADIUS, RIDE_HEIGHT } from '../src/sim/craft';
import { newHit } from '../src/sim/solids';
import type { Progress } from '../src/sim/world';
import { controls, openSea, Pilot } from './pilot';
import type { Controls } from '../src/sim/game';

/** Where a point lands on a 16:10 screen, -1..1 on each axis; depth is negative behind the eye. */
function onScreen(view: View, p: Vec3, aspect = 1.6): { x: number; y: number; depth: number } {
  const fx = view.look.x - view.position.x;
  const fy = view.look.y - view.position.y;
  const fz = view.look.z - view.position.z;
  const fl = Math.hypot(fx, fy, fz);
  const flat = Math.hypot(fx, fz);
  const dx = p.x - view.position.x;
  const dy = p.y - view.position.y;
  const dz = p.z - view.position.z;
  const depth = (dx * fx + dy * fy + dz * fz) / fl;
  const right = (dx * -fz + dz * fx) / flat;
  const up = (dy * flat - (dx * fx + dz * fz) * (fy / flat)) / fl;
  const t = Math.tan((view.fov * Math.PI) / 360);
  return { x: right / depth / t / aspect, y: up / depth / t, depth };
}

const inFrame = (view: View, p: Vec3): boolean => {
  const s = onScreen(view, p);
  return s.depth > 0 && Math.abs(s.x) < 1 && Math.abs(s.y) < 1;
};

const awake = (...relays: boolean[]): Progress => ({ relays: relays.map((a) => ({ awake: a, conduits: [a, a, a] })), crossed: false });

/** The meridian with its craft placed by hand, already playing. */
function meridian(at: { x: number; z: number; yaw: number; y?: number; speed?: number }, progress = awake(false, false, false)): Game {
  const game = new Game(glassMeridian, { progress, craft: { x: at.x, y: at.y ?? 0, z: at.z, yaw: at.yaw } });
  game.phase = 'playing';
  const c = game.craft;
  const speed = at.speed ?? 0;
  Object.assign(c, { vx: -Math.sin(at.yaw) * speed, vz: -Math.cos(at.yaw) * speed });
  if (at.y !== undefined) Object.assign(c, { vy: 0, skim: 0, unfurl: 1, airTime: 1 });
  game.recentre();
  return game;
}

/** Bearing of the eye round the craft. */
const eyeBearing = (g: Game): number => {
  const { view, craft } = g.sample();
  return Math.atan2(view.position.x - craft.x, view.position.z - craft.z);
};

/** Flags any frame where the camera moves, turns or zooms faster than a person can follow. */
class Seams {
  worstMove = 0;
  worstTurn = 0;
  worstZoom = 0;
  private last: { view: View; craft: Vec3 } | null = null;

  watch(g: Game): void {
    const { view, craft } = g.sample();
    const was = this.last;
    if (was) {
      const moved = Math.hypot(view.position.x - was.view.position.x, view.position.y - was.view.position.y, view.position.z - was.view.position.z);
      const carried = Math.hypot(craft.x - was.craft.x, craft.y - was.craft.y, craft.z - was.craft.z);
      this.worstMove = Math.max(this.worstMove, (moved - carried) / STEP);
      this.worstTurn = Math.max(this.worstTurn, angleBetween(gaze(was.view), gaze(view)) / STEP);
      this.worstZoom = Math.max(this.worstZoom, Math.abs(view.fov - was.view.fov) / STEP);
    }
    this.last = { view: structuredClone(view), craft: { x: craft.x, y: craft.y, z: craft.z } };
  }

  /** Forgets the last frame, for a deliberate teleport between scenes. */
  cut(): void {
    this.last = null;
  }
}

const gaze = (v: View): Vec3 => {
  const x = v.look.x - v.position.x;
  const y = v.look.y - v.position.y;
  const z = v.look.z - v.position.z;
  const l = Math.hypot(x, y, z);
  return { x: x / l, y: y / l, z: z / l };
};
const angleBetween = (a: Vec3, b: Vec3): number => Math.acos(Math.min(1, a.x * b.x + a.y * b.y + a.z * b.z));

describe('the director at a waking relay', () => {
  // Pulsed from the north-east of the tide relay, whose reveal, the astrolabe, lies far behind the skiff.
  const nearTide = () => meridian({ x: -362, z: 150, yaw: 2.28, speed: 4 });

  it('holds the relay and the skiff together in frame for the first three seconds', () => {
    const pilot = new Pilot(nearTide());
    const core = pilot.game.world.corePosition(0);
    pilot.fly(0.05, { pulse: true });
    let since = -1;
    let missed = 0;
    pilot.fly(5, { throttle: 0.3, steer: 0.3 }, (g) => {
      if (since < 0 && g.world.relays[0]!.phase === 'awakening') since = 0;
      if (since < 0 || (since += STEP) > 3) return;
      const { view, craft } = g.sample();
      if (!inFrame(view, core) || !inFrame(view, craft)) missed++;
    });
    expect(since).toBeGreaterThan(3);
    expect(missed).toBe(0);
  });

  it('turns to what the relay changed, and gives the camera back behind the skiff when the shot ends', () => {
    const pilot = new Pilot(nearTide());
    pilot.fly(0.05, { pulse: true });
    let sawAstrolabe = false;
    pilot.fly(9.5, {}, (g) => (sawAstrolabe ||= inFrame(g.sample().view, glassMeridian.relays[0]!.reveal)));
    expect(sawAstrolabe).toBe(true);
    pilot.fly(glassMeridian.relays[0]!.revealSeconds - 9.5 + 2.5, {});
    const behind = wrapAngle(eyeBearing(pilot.game) - pilot.game.craft.yaw);
    expect(Math.abs(behind)).toBeLessThan(0.35);
  });

  /** Open water with one relay ahead and to the left, whose reveal lies far behind the skiff. */
  const lone = () => {
    const relays = [
      {
        id: 'r', at: { x: -40, y: 0, z: -90, yaw: 0, scale: 1 }, core: 24.6, conduits: [], reveal: { x: 0, y: 60, z: 500 }, revealSeconds: 12,
        echo: { title: '', lines: [] },
      },
    ];
    return new Pilot(new Game(openSea({ relays })));
  };

  for (const [how, input] of [
    ['the look control is touched', { look: { yaw: 0.3, pitch: 0 } }],
    ['the skiff is steered hard', { steer: 1, throttle: 0.6 }],
  ] as const) {
    it(`hands the camera straight back when ${how}`, () => {
      const run = (pulse: boolean) => {
        const pilot = lone();
        pilot.fly(0.05, { pulse });
        pilot.fly(7, { throttle: 0.3 });
        const before = eyeBearing(pilot.game);
        pilot.fly(1.2, input);
        return { before, after: eyeBearing(pilot.game) };
      };
      const shot = run(true);
      const plain = run(false);
      expect(Math.abs(wrapAngle(shot.before - plain.before))).toBeGreaterThan(1.2);
      expect(Math.abs(wrapAngle(shot.after - plain.after))).toBeLessThan(0.3);
    });
  }

  it('never takes the helm: the skiff answers the same steering with or without a shot', () => {
    const fly = (pulse: boolean) => {
      const pilot = lone();
      pilot.fly(0.05, { pulse });
      pilot.fly(6, { throttle: 0.5, steer: 0.4 });
      return pilot.game.craft;
    };
    const shot = fly(true);
    const plain = fly(false);
    expect(Math.hypot(shot.x - plain.x, shot.z - plain.z)).toBeLessThan(0.01);
    expect(Math.abs(wrapAngle(shot.yaw - plain.yaw))).toBeLessThan(1e-6);
  });
});

describe('the director from title to epilogue', () => {
  it('never cuts, whips or pops the lens, through every scene of the journey', () => {
    const seams = new Seams();
    const watch = (g: Game) => seams.watch(g);

    // Title, the sweep into play, and away down the harbour.
    const title = new Game(glassMeridian);
    const run = (seconds: number, throttle: number) => {
      for (let i = 0; i < seconds / STEP; i++) {
        title.advance(STEP, controls({ throttle }));
        watch(title);
      }
    };
    run(6, 0);
    title.begin();
    run(12, 1);
    expect(title.phase).toBe('playing');

    // A relay wakes; the player steers gently through the whole shot.
    seams.cut();
    const tide = new Pilot(meridian({ x: -362, z: 150, yaw: 2.28, speed: 4 }));
    tide.fly(18, { pulse: true, throttle: 0.4, steer: 0.2 }, watch);

    // The last relay wakes high on the arch, and the gate opens straight after.
    seams.cut();
    const sky = new Pilot(meridian({ x: 20, z: 640, y: 250, yaw: -0.1, speed: 25 }, awake(true, true, false)));
    sky.fly(24, { pulse: true }, watch);
    expect(sky.game.world.gate).not.toBe('sealed');

    // Through the open gate, the epilogue, and sailing on.
    seams.cut();
    const gate = new Pilot(meridian({ x: 3, z: -560, y: 58, yaw: 0, speed: 38 }, awake(true, true, true)));
    gate.fly(30, { throttle: 0.6 }, watch);
    expect(gate.game.phase).toBe('epilogue');
    gate.game.sailOn();
    gate.fly(8, { throttle: 0.6 }, watch);

    expect(seams.worstMove).toBeLessThan(50);
    expect(seams.worstTurn).toBeLessThan(2.2);
    expect(seams.worstZoom).toBeLessThan(22);
  });

  it('lands the sweep into play exactly on the chase, with nothing left to settle', () => {
    const game = new Game(openSea());
    for (let i = 0; i < 3 / STEP; i++) game.advance(STEP, controls());
    game.begin();
    while (game.phase === 'departing') game.advance(STEP, controls({ throttle: 1 }));
    const landed = structuredClone(game.sample().view);
    game.advance(STEP, controls({ throttle: 1 }));
    const next = game.sample().view;
    expect(Math.abs(next.fov - landed.fov)).toBeLessThan(0.05);
    expect(angleBetween(gaze(landed), gaze(next))).toBeLessThan(0.004);
  });
});

describe('the title', () => {
  it('keeps the arch whole and the skiff clear of the wordmark through a full slow orbit', () => {
    const game = new Game(glassMeridian, { progress: awake(false, false, false), craft: { x: 0, y: 0, z: 930, yaw: 0 } });
    const arch = { left: { x: -176, y: 0, z: 560 }, right: { x: 176, y: 0, z: 560 }, top: { x: 0, y: 242, z: 560 } };
    for (let i = 0; i < 160 / 0.05; i++) {
      game.advance(0.05, controls());
      const { view, craft } = game.sample();
      expect(onScreen(view, arch.left).x).toBeGreaterThan(-0.5);
      expect(onScreen(view, arch.right).x).toBeLessThan(0.95);
      expect(onScreen(view, arch.top).y).toBeLessThan(0.92);
      // The wordmark sits in the lower left; the skiff keeps to the right of it.
      expect(onScreen(view, craft).x).toBeGreaterThan(-0.3);
    }
  });
});

describe('the epilogue', () => {
  const gate = { x: glassMeridian.gate.at.x, y: glassMeridian.gate.centre, z: glassMeridian.gate.at.z };
  const astrolabe = glassMeridian.relays[0]!.reveal;
  const arch = { x: 0, y: 200, z: 560 };
  const hull = newHit();

  /** Flies through the open gate and on into the epilogue, watching every step after the crossing. */
  const crossing = (watch: (g: Game) => void = () => {}) => {
    const pilot = new Pilot(meridian({ x: 3, z: -560, y: 58, yaw: 0, speed: 38 }, awake(true, true, true)));
    for (let t = 0; pilot.game.phase !== 'epilogue' && t < 10; t += STEP) {
      pilot.fly(STEP, { throttle: 0.6 }, (g) => expect(inFrame(g.sample().view, g.sample().craft)).toBe(true));
    }
    expect(pilot.game.phase).toBe('epilogue');
    return { pilot, fly: (until: number) => pilot.fly(until - pilot.game.phaseTime, {}, watch) };
  };

  it('finds gate, astrolabe and arch in one frame for most of the first fifteen seconds, never losing the skiff', () => {
    let together = 0;
    let steps = 0;
    let lost = 0;
    crossing((g) => {
      const { view, craft } = g.sample();
      steps++;
      if (inFrame(view, gate) && inFrame(view, astrolabe) && inFrame(view, arch)) together++;
      if (!inFrame(view, craft)) lost++;
    }).fly(15);
    expect(together / steps).toBeGreaterThan(0.6);
    expect(lost).toBe(0);
  }, 20_000);

  it('follows a skiff that crosses on the water without losing the horizon', () => {
    const game = meridian({ x: 0, z: -560, yaw: 0, speed: 38 }, awake(true, true, true));
    const pilot = new Pilot(game);
    for (let t = 0; game.phase !== 'epilogue' && t < 15; t += STEP) pilot.fly(STEP, { throttle: 1 });
    expect(game.phase).toBe('epilogue');
    let steepest = 0;
    pilot.fly(10, {}, (g) => {
      const { position: p, look } = g.sample().view;
      steepest = Math.max(steepest, Math.atan2(p.y - look.y, Math.hypot(look.x - p.x, look.z - p.z)));
    });
    expect(steepest).toBeLessThan(0.45);
  });

  it('flies the skiff home clear of every stone and brings it to rest on the water facing the arch', () => {
    let closest = Infinity;
    const { pilot, fly } = crossing((g) => {
      const c = g.craft;
      closest = Math.min(closest, g.solids.nearest(c.x, c.y + HULL_RADIUS - RIDE_HEIGHT, c.z, 60, hull).distance - HULL_RADIUS);
      expect(c.y).toBeGreaterThan(-0.5);
    });
    fly(80);
    const { craft, view } = pilot.game.sample();
    expect(closest).toBeGreaterThan(10);
    expect(pilot.game.phase).toBe('epilogue');
    expect(Math.hypot(craft.vx, craft.vz)).toBeLessThan(1);
    expect(craft.skim).toBeGreaterThan(0.9);
    expect(inFrame(view, arch)).toBe(true);
    expect(inFrame(view, craft)).toBe(true);
  }, 20_000);

  it('keeps the camera out of stone and moving gently for as long as the player stays, and when they sail on', () => {
    const seams = new Seams();
    let closest = Infinity;
    const watch = (g: Game) => {
      seams.watch(g);
      const eye = g.sample().view.position;
      closest = Math.min(closest, g.solids.nearest(eye.x, eye.y, eye.z, 60, hull).distance);
    };
    const { pilot, fly } = crossing(watch);
    fly(90);
    pilot.game.sailOn();
    pilot.fly(10, { throttle: 0.6 }, watch);
    expect(closest).toBeGreaterThan(12);
    expect(seams.worstMove).toBeLessThan(30);
    expect(seams.worstTurn).toBeLessThan(2.2);
    expect(seams.worstZoom).toBeLessThan(18);
  }, 20_000);

  it('hands the skiff back heading into the realm when the player sails on, and eases the camera home', () => {
    const seams = new Seams();
    const { pilot, fly } = crossing();
    fly(12);
    pilot.game.sailOn();
    const c = pilot.game.craft;
    const heading = { x: -Math.sin(c.yaw), z: -Math.cos(c.yaw) };
    expect(heading.z).toBeGreaterThan(0.9);
    expect(Math.hypot(c.vx, c.vz)).toBeGreaterThan(20);
    expect(c.y).toBeGreaterThan(30);
    pilot.fly(12, {}, (g) => seams.watch(g));
    expect(seams.worstMove).toBeLessThan(30);
    expect(seams.worstTurn).toBeLessThan(1.5);
    const behind = wrapAngle(eyeBearing(pilot.game) - pilot.game.craft.yaw);
    expect(Math.abs(behind)).toBeLessThan(0.35);
  });

  it('breathes slowly through the crossing and is back to full pace within two seconds, the same every time', () => {
    // Game time gained over each quarter second of real time, which steps in whole sim ticks.
    const WINDOW = 0.25;
    const run = () => {
      let slowest = 1;
      let slowed = 0;
      const pilot = new Pilot(meridian({ x: 3, z: -560, y: 58, yaw: 0, speed: 38 }, awake(true, true, true)));
      for (let t = 0; t < 14; t += WINDOW) {
        const from = pilot.game.time;
        pilot.fly(WINDOW, { throttle: 0.6 });
        const pace = (pilot.game.time - from) / WINDOW;
        slowest = Math.min(slowest, pace);
        if (pace < 0.97) slowed += WINDOW;
      }
      return { slowest, slowed, at: { ...pilot.game.craft } };
    };
    const once = run();
    expect(once.slowest).toBeGreaterThan(0.35);
    expect(once.slowest).toBeLessThan(0.5);
    expect(once.slowed).toBeLessThanOrEqual(2);
    expect(run()).toEqual(once);
  });

  it('opens a save from after the crossing at full pace', () => {
    const progress = { ...awake(true, true, true), crossed: true };
    const game = new Game(glassMeridian, { progress, craft: { x: 0, y: 0, z: -700, yaw: 0 } });
    const pilot = new Pilot(game);
    const from = game.time;
    pilot.fly(3, { throttle: 1 });
    expect(game.time - from).toBeCloseTo(3, 1);
    expect(game.phase).toBe('playing');
  });
});

describe('free flight with feeling', () => {
  const elevation = (v: View) => Math.atan2(v.look.y - v.position.y, Math.hypot(v.look.x - v.position.x, v.look.z - v.position.z));

  it('looks up as the skiff climbs a thermal and down as it tips into a dive, wider in both', () => {
    const thermals = [{ id: 't', x: 0, z: -200, radius: 80, top: 400, lift: 27, opens: 'always' as const }];
    const pilot = new Pilot(new Game(openSea({ thermals })));
    pilot.fly(4, { throttle: 1 });
    const level = structuredClone(pilot.game.sample().view);
    pilot.fly(5, { throttle: 1, ascend: 1 });
    const climbing = structuredClone(pilot.game.sample().view);
    pilot.fly(3, { throttle: 1 });
    pilot.fly(2.5, { throttle: 1, dive: 1 });
    const diving = pilot.game.sample().view;
    expect(elevation(climbing)).toBeGreaterThan(elevation(level) + 0.05);
    expect(elevation(diving)).toBeLessThan(elevation(level) - 0.05);
    expect(climbing.fov).toBeGreaterThan(level.fov + 3);
    expect(diving.fov).toBeGreaterThan(level.fov + 3);
  });

  it('keeps the lens steady in a dive when the player asks for reduced motion', () => {
    const dive = (steady: boolean) => {
      const game = new Game(openSea());
      game.steady = steady;
      const pilot = new Pilot(game);
      pilot.fly(4, { throttle: 1, ascend: 1 });
      pilot.fly(3, { throttle: 1, ascend: 1 });
      let widest = 0;
      pilot.fly(4, { throttle: 1, dive: 1 }, (g) => (widest = Math.max(widest, g.sample().view.fov)));
      return widest;
    };
    expect(dive(true)).toBeLessThanOrEqual(64);
    expect(dive(true)).toBeLessThan(dive(false) - 4);
  });

  it('lifts its gaze so the whole Observatory Arch fits above the whole skiff as it sails up', () => {
    const pilot = new Pilot(meridian({ x: 0, z: 960, yaw: 0, speed: 30 }));
    let worst = -Infinity;
    let stern = Infinity;
    pilot.fly(9, { throttle: 0.7 }, (g) => {
      if (g.craft.z > 950 || g.craft.z < 790) return;
      const { view, craft } = g.sample();
      worst = Math.max(worst, onScreen(view, { x: 0, y: 242, z: 560 }).y);
      stern = Math.min(stern, onScreen(view, { x: craft.x + Math.sin(craft.yaw) * 3.5, y: craft.y - 0.4, z: craft.z + Math.cos(craft.yaw) * 3.5 }).y);
    });
    expect(stern).toBeGreaterThan(-0.92);
    expect(worst).toBeGreaterThan(-Infinity);
    expect(worst).toBeLessThan(1);
  });
});

describe('a reveal', () => {
  it('never ends up inside the skiff, however it is driven past stone', () => {
    const { at } = glassMeridian.relays[1]!;
    let nearest = Infinity;
    for (let k = 0; k < 8; k++) {
      const yaw = (k / 8) * Math.PI * 2;
      const [fx, fz] = [Math.sin(yaw), Math.cos(yaw)];
      const pilot = new Pilot(meridian({ x: at.x + fx * 60 + fz * 6, z: at.z + fz * 60 - fx * 6, yaw, speed: 60 }));
      pilot.fly(4, { throttle: 1 }, (g) => {
        const { view, craft } = g.sample();
        if (g.time > 0.7) nearest = Math.min(nearest, Math.hypot(view.position.x - craft.x, view.position.y - craft.y - 1, view.position.z - craft.z));
      });
    }
    expect(nearest).toBeGreaterThan(4);
  });

  it('is never hidden by the relay that awoke it, however close beside it the skiff rests', () => {
    const relay = glassMeridian.relays[0]!;
    let hidden = 0;
    let frames = 0;
    for (const away of [14, 32]) {
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3;
        const g = meridian({ x: relay.at.x + Math.sin(a) * away, z: relay.at.z + Math.cos(a) * away, yaw: a });
        g.advance(STEP, controls({ pulse: true }));
        for (let t = 0; t < 14; t += STEP) {
          g.advance(STEP, controls());
          if (!g.focus || t < 7) continue;
          const eye = g.sample().view.position;
          const { at } = g.focus;
          const length = Math.hypot(at.x - eye.x, at.y - eye.y, at.z - eye.z);
          frames++;
          // The astrolabe's own rings, up to 100 m from its heart, are part of what is revealed.
          if (g.solids.clearFraction(eye, at, 0.1) * length < length - 100) hidden++;
        }
      }
    }
    expect(frames).toBeGreaterThan(5000);
    expect(hidden / frames).toBeLessThan(0.02);
  });
});

describe('resting on the water', () => {
  const hull = newHit();
  /** Seconds of hands off the helm on still water before the shot has fully settled. */
  const SETTLED = 22;

  /** Where people stop to look, with the crown and the two ends of what they look at, awake and asleep. */
  const places = [
    { name: 'the arch', at: { x: 55, z: 700, yaw: 0 }, crown: { x: 0, y: 242, z: 560 }, ends: [{ x: -176, y: 0, z: 560 }, { x: 176, y: 0, z: 560 }] },
    { name: 'the risen astrolabe', at: { x: -107, z: 318, yaw: -0.33 }, crown: { x: 0, y: 130, z: 0 }, ends: [] },
    { name: 'the astrolabe, turned from it', at: { x: 60, z: 330, yaw: 0.9 }, crown: { x: 0, y: 130, z: 0 }, ends: [] },
    { name: 'the gate', at: { x: -90, z: -330, yaw: 0.3 }, crown: { x: 0, y: 185, z: -760 }, ends: [] },
  ];

  for (const place of places) {
    it(`frames ${place.name} whole above a small skiff, the eye clear of stone and the skiff`, () => {
      const pilot = new Pilot(meridian(place.at, awake(true, true, true)));
      let nearest = Infinity;
      let closest = Infinity;
      pilot.fly(SETTLED + 8, {}, (g) => {
        const { view, craft } = g.sample();
        const eye = view.position;
        nearest = Math.min(nearest, g.solids.nearest(eye.x, eye.y, eye.z, 10, hull).distance);
        closest = Math.min(closest, Math.hypot(eye.x - craft.x, eye.y - craft.y - 1, eye.z - craft.z));
        if (g.time < SETTLED) return;
        const crown = onScreen(view, place.crown);
        expect(crown.depth).toBeGreaterThan(0);
        expect(crown.y).toBeGreaterThan(0.3);
        expect(crown.y).toBeLessThan(0.95);
        expect(Math.abs(crown.x)).toBeLessThan(0.6);
        for (const end of place.ends) expect(inFrame(view, end)).toBe(true);
        const skiff = onScreen(view, craft);
        expect(inFrame(view, craft)).toBe(true);
        expect(skiff.y).toBeLessThan(-0.3);
      });
      expect(nearest).toBeGreaterThan(1);
      expect(closest).toBeGreaterThan(4);
    });
  }

  /** A hand so light on the helm the skiff cannot feel it, but enough to keep the camera in the player's hands. */
  const feather = { steer: 1e-9 };

  /** The largest gap between the eye and gaze of a game left alone and one held by the lightest touch of the helm. */
  const drift = (make: () => Game, seconds: number, first: Partial<Controls> = {}): number => {
    const alone = new Pilot(make());
    const held = new Pilot(make());
    alone.fly(STEP, first);
    held.fly(STEP, { ...first, ...feather });
    let worst = 0;
    for (let t = 0; t < seconds; t += STEP) {
      alone.fly(STEP, {});
      held.fly(STEP, feather);
      const [a, b] = [alone.game.sample().view, held.game.sample().view];
      worst = Math.max(worst, Math.hypot(a.position.x - b.position.x, a.position.y - b.position.y, a.position.z - b.position.z), angleBetween(gaze(a), gaze(b)) * 20);
    }
    return worst;
  };

  it('is given only to a skiff at rest on the water while no story plays', () => {
    // At rest: it takes over.
    expect(drift(() => meridian({ x: -90, z: -330, yaw: 0.3 }), SETTLED)).toBeGreaterThan(5);
    // Carried along the harbour current, gliding in the air, and watching a relay wake: it never does.
    expect(drift(() => meridian({ x: -12, z: 560, yaw: 0 }), 20)).toBeLessThan(1e-3);
    expect(drift(() => meridian({ x: 0, z: 300, y: 120, yaw: 0, speed: 30 }), 8)).toBeLessThan(1e-3);
    expect(drift(() => meridian({ x: -362, z: 150, yaw: 2.28 }), 16, { pulse: true })).toBeLessThan(1e-3);
  });

  it('hands the camera straight back at a touch of the helm, without a cut, whip or pop', () => {
    for (const place of places) {
      const pilot = new Pilot(meridian(place.at, awake(true, true, true)));
      pilot.fly(SETTLED, {});
      const seams = new Seams();
      const rested = structuredClone(pilot.game.sample().view);
      seams.watch(pilot.game);
      pilot.fly(0.1, { steer: 0.6 }, (g) => seams.watch(g));
      // The frame is already on its way home a tenth of a second in.
      expect(angleBetween(gaze(rested), gaze(pilot.game.sample().view))).toBeGreaterThan(0.003);
      pilot.fly(2.4, { steer: 0.6 }, (g) => seams.watch(g));
      expect(Math.abs(wrapAngle(eyeBearing(pilot.game) - pilot.game.craft.yaw))).toBeLessThan(0.35);
      expect(seams.worstMove).toBeLessThan(50);
      expect(seams.worstTurn).toBeLessThan(2.6);
      expect(seams.worstZoom).toBeLessThan(26);
    }
  });

  it('turns with a player who looks up and right round, without a jump and with the eye above the water', () => {
    for (const place of places) {
      const pilot = new Pilot(meridian(place.at, awake(true, true, true)));
      pilot.fly(SETTLED, {});
      const look = { yaw: 0, pitch: 0 };
      const seams = new Seams();
      const turn = (seconds: number, by: { yaw?: number; pitch?: number }, check = () => {}) =>
        pilot.fly(seconds, { look }, (g) => {
          look.yaw += ((by.yaw ?? 0) / seconds) * STEP;
          look.pitch += ((by.pitch ?? 0) / seconds) * STEP;
          seams.watch(g);
          const { view, craft } = g.sample();
          expect(view.position.y).toBeGreaterThan(craft.y);
          check();
        });
      const elevation = () => Math.asin(gaze(pilot.game.sample().view).y);
      const level = elevation();
      // Looking up raises the gaze, and by no more than was asked.
      turn(1, { pitch: -0.2 }, () => expect(elevation() - level).toBeLessThan(0.2));
      expect(elevation() - level).toBeGreaterThan(0.08);
      turn(1, { pitch: 0.2 });
      turn(3, { yaw: Math.PI });
      turn(3, { yaw: -2 * Math.PI });
      expect(seams.worstTurn).toBeLessThan(6);
    }
  });

  it('holds still, well framed, for a player who asked for reduced motion', () => {
    const game = meridian({ x: -90, z: -330, yaw: 0.3 });
    game.steady = true;
    const pilot = new Pilot(game);
    pilot.fly(SETTLED + 4, {});
    const settled = structuredClone(game.sample().view);
    pilot.fly(20, {});
    const later = game.sample().view;
    expect(Math.hypot(later.position.x - settled.position.x, later.position.z - settled.position.z)).toBeLessThan(0.5);
    expect(angleBetween(gaze(settled), gaze(later))).toBeLessThan(0.01);
    expect(onScreen(later, { x: 0, y: 185, z: -760 }).y).toBeLessThan(0.95);
  });
});
