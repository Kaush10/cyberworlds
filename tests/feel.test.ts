import { describe, expect, it } from 'vitest';
import type { Structure } from '../src/realms/types';
import type { View } from '../src/sim/camera';
import { HULL_RADIUS } from '../src/sim/craft';
import { Game, STEP } from '../src/sim/game';
import { wrapAngle, type Vec3 } from '../src/sim/math';
import { newHit, type Solid } from '../src/sim/solids';
import { controls, openSea, Pilot, speedOf } from './pilot';

/** What a player feels as a jolt: the rate of change of acceleration of a point they watch. */
class Jolt {
  private readonly trail: Vec3[] = [];
  worst = 0;

  watch(p: Vec3): void {
    this.trail.push({ x: p.x, y: p.y, z: p.z });
    if (this.trail.length > 4) this.trail.shift();
    if (this.trail.length < 4) return;
    const [a, b, c, d] = this.trail as [Vec3, Vec3, Vec3, Vec3];
    const third = (k: 'x' | 'y' | 'z') => (d[k] - 3 * c[k] + 3 * b[k] - a[k]) / STEP ** 3;
    this.worst = Math.max(this.worst, Math.hypot(third('x'), third('y'), third('z')));
  }
}

const swell = {
  waves: [
    { heading: Math.PI / 2, length: 70, amplitude: 1.3, steepness: 0.6 },
    { heading: 0.4, length: 44, amplitude: 0.5, steepness: 0.5 },
  ],
  feltLength: 0,
  calm: 1,
  shelter: { x: 0, z: 0, inner: 0, outer: 1 },
};

const stone = (solids: Solid[]): Structure[] => [
  { id: 'm', model: 'm', at: { x: 0, y: 0, z: 0, yaw: 0, scale: 1 }, solids, wakes: 'always' },
];

/** Moves the craft by hand at a speed and height, and lets the camera settle there. */
function place(game: Game, at: { x: number; z: number; yaw: number; speed: number; y?: number }): void {
  const c = game.craft;
  Object.assign(c, { x: at.x, z: at.z, yaw: at.yaw, vx: -Math.sin(at.yaw) * at.speed, vz: -Math.cos(at.yaw) * at.speed });
  if (at.y !== undefined) Object.assign(c, { y: at.y, vy: 0, skim: 0, unfurl: 1, airTime: 1 });
  game.recentre();
}

/** Where the craft sits in the frame, -1..1 from the bottom edge to the top. */
function screenHeight(view: View, p: Vec3): number {
  const f = { x: view.look.x - view.position.x, y: view.look.y - view.position.y, z: view.look.z - view.position.z };
  const d = { x: p.x - view.position.x, y: p.y - view.position.y, z: p.z - view.position.z };
  const fl = Math.hypot(f.x, f.y, f.z);
  const depth = (d.x * f.x + d.y * f.y + d.z * f.z) / fl;
  const flat = Math.hypot(f.x, f.z);
  const up = (d.y * flat - (d.x * f.x + d.z * f.z) * (f.y / flat)) / fl;
  return up / depth / Math.tan((view.fov * Math.PI) / 360);
}

describe('on the water', () => {
  it('floats at rest on the swell without a shiver', () => {
    const pilot = new Pilot(new Game(openSea({ sea: swell })));
    const jolt = new Jolt();
    pilot.fly(8, {}, (g) => jolt.watch(g.sample().craft));
    expect(jolt.worst).toBeLessThan(60);
    expect(speedOf(pilot.game)).toBeLessThan(0.5);
  });

  it('pulls away from rest and slaloms on key taps without a single jolt', () => {
    const pilot = new Pilot(new Game(openSea({ sea: swell })));
    const jolt = new Jolt();
    const watch = (g: Game) => jolt.watch(g.sample().craft);
    pilot.fly(4, { throttle: 1 }, watch);
    for (const steer of [1, -1, 1, -1]) {
      pilot.fly(0.35, { throttle: 1, steer }, watch);
      pilot.fly(0.6, { throttle: 1 }, watch);
    }
    expect(jolt.worst).toBeLessThan(600);
  });

  it('answers a tap of the turn key within 100 ms, in heading and in lean', () => {
    const pilot = new Pilot(new Game(openSea()));
    pilot.fly(5, { throttle: 1 });
    const { yaw } = pilot.game.craft;
    pilot.fly(0.1, { throttle: 1, steer: 1 });
    expect(Math.abs(wrapAngle(pilot.game.craft.yaw - yaw))).toBeGreaterThan((1 * Math.PI) / 180);
    expect(Math.abs(pilot.game.craft.roll)).toBeGreaterThan((3 * Math.PI) / 180);
  });

  it('stays moored through the title, however long the orbit runs', () => {
    const game = new Game(openSea({ sea: swell }));
    for (let i = 0; i < 60 / STEP; i++) game.advance(STEP, controls());
    expect(Math.hypot(game.craft.x, game.craft.z)).toBeLessThan(2);
    expect(game.craft.height).toBeLessThan(1.2);
  });
});

describe('in the air', () => {
  it('swoops out of a full dive onto the water without a jolt or a hard hit', () => {
    const pilot = new Pilot(new Game(openSea({ sea: swell })));
    place(pilot.game, { x: 0, z: 0, yaw: 0, speed: 44, y: 90 });
    const jolt = new Jolt();
    let hardest = 0;
    let last = pilot.game.craft.vy;
    pilot.fly(9, { throttle: 1, dive: 1 }, (g) => {
      jolt.watch(g.sample().craft);
      hardest = Math.max(hardest, (g.craft.vy - last) / STEP);
      last = g.craft.vy;
    });
    expect(pilot.game.craft.height).toBeLessThan(1.5);
    expect(jolt.worst).toBeLessThan(2000);
    expect(hardest).toBeLessThan(5 * 9.81);
  });

  it('lifts off without a jolt', () => {
    const pilot = new Pilot(new Game(openSea()));
    pilot.fly(4, { throttle: 1 });
    const jolt = new Jolt();
    pilot.fly(4, { throttle: 1, ascend: 1 }, (g) => jolt.watch(g.sample().craft));
    expect(pilot.game.craft.y).toBeGreaterThan(15);
    expect(jolt.worst).toBeLessThan(1200);
  });

  it('spirals up around a spire inside a thermal', () => {
    const spire: Solid = { kind: 'capsule', a: [0, -10, 0], b: [0, 160, 0], r: 9 };
    const pilot = new Pilot(
      new Game(openSea({ spawn: { x: 30, z: 0, yaw: 0 }, structures: stone([spire]), thermals: [{ id: 't', x: 0, z: 0, radius: 46, top: 268, lift: 27, opens: 'always' }] })),
    );
    place(pilot.game, { x: 30, z: 0, yaw: 0, speed: 30, y: 40 });
    pilot.fly(30, { throttle: 0.3, ascend: 1, steer: 1 });
    expect(pilot.game.craft.y).toBeGreaterThan(200);
  });
});

describe('against stone', () => {
  const hit = newHit();
  const deepest = (g: Game, was: number) => Math.min(was, g.solids.nearest(g.craft.x, g.craft.y + 2.18, g.craft.z, 50, hit).distance);

  it('slips past a column at full tilt without a jolt or a scratch', () => {
    const column: Solid = { kind: 'capsule', a: [0, -20, -260], b: [0, 80, -260], r: 6 };
    const pilot = new Pilot(new Game(openSea({ structures: stone([column]) })));
    place(pilot.game, { x: 0, z: 0, yaw: 0, speed: 75 });
    const jolt = new Jolt();
    let gap = Infinity;
    pilot.fly(6, { throttle: 1, dive: 1 }, (g) => {
      jolt.watch(g.sample().craft);
      gap = deepest(g, gap);
    });
    expect(gap).toBeGreaterThan(HULL_RADIUS + 1);
    expect(pilot.game.craft.z).toBeLessThan(-280);
    expect(jolt.worst).toBeLessThan(400);
  });

  it('never passes through a thin ring rim at 75 m/s, even steered into it', () => {
    const ring: Solid = { kind: 'ring', c: [0, 30, -250], n: [0, 0, 1], R: 16, r: 1 };
    const pilot = new Pilot(new Game(openSea({ structures: stone([ring]) })));
    place(pilot.game, { x: 0, z: 0, yaw: 0, speed: 75, y: 46 });
    let gap = Infinity;
    pilot.fly(6, { throttle: 1 }, (g) => (gap = deepest(g, gap)));
    expect(gap).toBeGreaterThan(HULL_RADIUS - 0.3);
    expect(speedOf(pilot.game)).toBeGreaterThan(30);
  });

  it('finds its way out of a dead-end pocket under throttle and steering alone', () => {
    const pocket: Solid[] = [
      { kind: 'box', c: [-14, 10, -120], h: [3, 30, 40], yaw: -0.45 },
      { kind: 'box', c: [14, 10, -120], h: [3, 30, 40], yaw: 0.45 },
      { kind: 'box', c: [0, 10, -158], h: [20, 30, 3], yaw: 0 },
    ];
    const pilot = new Pilot(new Game(openSea({ structures: stone(pocket) })));
    let gap = Infinity;
    pilot.fly(8, { throttle: 1 }, (g) => (gap = deepest(g, gap)));
    pilot.fly(8, { throttle: 1, steer: 1 }, (g) => (gap = deepest(g, gap)));
    expect(gap).toBeGreaterThan(HULL_RADIUS - 0.3);
    expect(speedOf(pilot.game)).toBeGreaterThan(5);
  });

  it('settles onto a flat stone terrace like water and keeps its speed', () => {
    const terrace: Solid = { kind: 'box', c: [0, 50, -150], h: [30, 10, 60], yaw: 0 };
    const pilot = new Pilot(new Game(openSea({ structures: stone([terrace]) })));
    place(pilot.game, { x: 0, z: 0, yaw: 0, speed: 34, y: 64.5 });
    let lowest = Infinity;
    let rebound = 0;
    pilot.fly(4.2, { throttle: 1 }, (g) => {
      if (g.craft.z > -100 || g.craft.z < -200) return;
      lowest = Math.min(lowest, g.craft.y - 60);
      rebound = Math.max(rebound, g.craft.vy);
    });
    expect(lowest).toBeGreaterThan(0);
    expect(rebound).toBeLessThan(0.6);
    expect(speedOf(pilot.game)).toBeGreaterThan(30);
  });
});

describe('the chase camera', () => {
  it('keeps a diving craft in the comfortable middle of the frame', () => {
    const pilot = new Pilot(new Game(openSea()));
    place(pilot.game, { x: 0, z: 0, yaw: 0, speed: 44, y: 90 });
    let lowest = 1;
    pilot.fly(6, { throttle: 1, dive: 1 }, (g) => {
      const { craft, view } = g.sample();
      lowest = Math.min(lowest, screenHeight(view, craft));
    });
    expect(lowest).toBeGreaterThan(-0.6);
  });

  it('swings smoothly to a sight straight behind instead of shaking between sides', () => {
    const game = new Game(openSea());
    const pilot = new Pilot(game);
    place(game, { x: 0, z: 0, yaw: 0, speed: 36 });
    game.focus = { at: { x: 0.5, y: 60, z: 600 }, left: 7.5, total: 7.5 };
    const jolt = new Jolt();
    pilot.fly(8, { throttle: 1 }, (g) => {
      g.craft.yaw += 0.0005 * Math.sin(g.time * 3);
      jolt.watch(g.sample().view.position);
    });
    expect(jolt.worst).toBeLessThan(1000);
  });

  it('rides low over the swell without jitter while looking up at a sight', () => {
    const game = new Game(openSea({ sea: swell }));
    const pilot = new Pilot(game);
    place(game, { x: 0, z: 0, yaw: 0, speed: 36 });
    game.focus = { at: { x: 400, y: 60, z: -300 }, left: 7.5, total: 7.5 };
    const jolt = new Jolt();
    pilot.fly(8, { throttle: 1 }, (g) => {
      const p = g.sample().view.position;
      jolt.watch(p);
      expect(p.y - g.sea.height(p.x, p.z, g.time)).toBeGreaterThan(0.3);
    });
    expect(jolt.worst).toBeLessThan(600);
  });

  it('glides past a vista and its look point without a lurch', () => {
    const game = new Game(openSea({ vistas: [{ x: 0, z: -150, radius: 190, look: { x: 0, y: 120, z: -250 }, pull: 5 }] }));
    const pilot = new Pilot(game);
    place(game, { x: -12, z: 0, yaw: 0, speed: 60 });
    const jolt = new Jolt();
    pilot.fly(9, { throttle: 1 }, (g) => jolt.watch(g.sample().view.position));
    expect(game.craft.z).toBeLessThan(-300);
    expect(jolt.worst).toBeLessThan(800);
  });

  it('tucks in without a pop when stone comes between it and the craft', () => {
    const wall: Solid = { kind: 'box', c: [0, 0, 10], h: [60, 60, 4], yaw: 0 };
    const pilot = new Pilot(new Game(openSea({ structures: stone([wall]) })));
    const jolt = new Jolt();
    pilot.fly(1, {});
    pilot.fly(2, { throttle: 0.25 }, (g) => jolt.watch(g.sample().view.position));
    pilot.fly(5, { throttle: 0.25, steer: 0.6 }, (g) => jolt.watch(g.sample().view.position));
    expect(jolt.worst).toBeLessThan(600);
  });
});
