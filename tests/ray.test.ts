import { describe, expect, it } from 'vitest';
import { glassMeridian } from '../src/realms/glass-meridian';
import { Game } from '../src/sim/game';
import { RAY_KEEP_AWAY, TideRay, type RayEvent, type RaySense } from '../src/sim/ray';
import type { GatePhase, RelayPhase } from '../src/sim/world';

const realm = glassMeridian;
const solids = new Game(realm).solids;
const DT = 1 / 60;
const crossing = realm.streams.find((s) => s.id === 'crossing')!.path;
const reveal = realm.relays[0]!.reveal;

type Craft = RaySense['craft'];

interface Sample {
  t: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  craft: Craft;
  mode: TideRay['mode'];
}

const sense = (phases: RelayPhase[], gate: GatePhase = 'sealed'): RaySense => ({
  time: 0,
  craft: { x: 0, y: 0.4, z: 0, vx: 0, vz: 0 },
  relays: phases.map((phase) => ({ phase })),
  gate,
});

/** Steps the ray while `move` drives the craft. Returns every step and every event. */
function swim(ray: TideRay, s: RaySense, seconds: number, move: (craft: Craft, t: number, ray: TideRay) => void = () => {}) {
  const samples: Sample[] = [];
  const events: (RayEvent & { t: number })[] = [];
  const start = s.time;
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    s.time += DT;
    move(s.craft, s.time - start, ray);
    ray.step(s, DT, (e) => events.push({ ...e, t: s.time - start }));
    samples.push({ t: s.time - start, x: ray.x, y: ray.y, z: ray.z, yaw: ray.yaw, craft: { ...s.craft }, mode: ray.mode });
  }
  return { samples, events };
}

const gap = (p: Sample) => Math.hypot(p.x - p.craft.x, p.y - p.craft.y, p.z - p.craft.z);

/** Puts the craft on the crossing, `metres` along it, moving at `speed`. */
function onCrossing(craft: Craft, metres: number, speed: number): void {
  let left = metres;
  for (let i = 0; i + 1 < crossing.length; i++) {
    const a = crossing[i]!;
    const b = crossing[i + 1]!;
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    if (left <= len || i + 2 === crossing.length) {
      const t = Math.min(left / len, 1);
      Object.assign(craft, { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, vx: ((b.x - a.x) / len) * speed, vz: ((b.z - a.z) / len) * speed });
      return;
    }
    left -= len;
  }
}

const nearRelay = (craft: Craft) => Object.assign(craft, { x: realm.relays[0]!.at.x + 40, z: realm.relays[0]!.at.z - 30 });

describe('the tide ray', () => {
  it('sleeps still on the floor near the astrolabe while the first relay sleeps', () => {
    const s = sense(['dormant', 'dormant', 'dormant']);
    const ray = new TideRay(realm, solids, s);
    const { samples, events } = swim(ray, s, 60, (c, t) => Object.assign(c, { x: -200 + t * 10, z: 80 }));
    expect(events).toEqual([]);
    expect(new Set(samples.map((p) => `${p.x},${p.y},${p.z}`)).size).toBe(1);
    expect(ray.y).toBeLessThan(-10);
    expect(Math.hypot(ray.x - reveal.x, ray.z - reveal.z)).toBeLessThan(200);
  });

  it('breaches once, in the camera’s view and well away from the craft, when the first relay wakes', () => {
    const s = sense(['awake', 'dormant', 'dormant']);
    nearRelay(s.craft);
    const ray = new TideRay(realm, solids, sense(['dormant', 'dormant', 'dormant']));
    const { samples, events } = swim(ray, s, 40);
    expect(events.map((e) => e.kind).filter((k) => k !== 'call')).toEqual(['stir', 'breach', 'splash']);
    const breach = events[1]!;
    // The reveal camera turns toward the astrolabe for 7.5 s.
    expect(breach.t).toBeLessThan(5.5);
    expect(events[2]!.t - breach.t).toBeGreaterThan(3.5);
    const c = s.craft;
    const toBreach = Math.atan2(breach.at.x - c.x, breach.at.z - c.z);
    const toReveal = Math.atan2(reveal.x - c.x, reveal.z - c.z);
    expect(Math.abs(toBreach - toReveal)).toBeLessThan(0.35);
    expect(Math.hypot(breach.at.x - c.x, breach.at.z - c.z)).toBeGreaterThan(150);
    expect(Math.max(...samples.map((p) => p.y))).toBeGreaterThan(18);
  });

  it('never lets the craft within 30 m once awake, even when chased', () => {
    const s = sense(['awake', 'dormant', 'dormant']);
    nearRelay(s.craft);
    const ray = new TideRay(realm, solids, sense(['dormant', 'dormant', 'dormant']));
    const { samples } = swim(ray, s, 90, (c, t, r) => {
      if (t < 6) return;
      const dx = r.x - c.x;
      const dz = r.z - c.z;
      const d = Math.hypot(dx, dz);
      Object.assign(c, { x: c.x + (dx / d) * 48 * DT, z: c.z + (dz / d) * 48 * DT, vx: (dx / d) * 48, vz: (dz / d) * 48 });
    });
    expect(Math.min(...samples.map(gap))).toBeGreaterThanOrEqual(RAY_KEEP_AWAY - 1e-6);
  });

  it('moves without snaps', () => {
    const s = sense(['awake', 'dormant', 'dormant']);
    nearRelay(s.craft);
    const ray = new TideRay(realm, solids, sense(['dormant', 'dormant', 'dormant']));
    const first = swim(ray, s, 70, (c, t) => onCrossing(c, Math.max(t - 10, 0) * 20, t > 10 ? 20 : 0));
    s.relays.forEach((r) => (r.phase = 'awake'));
    const second = swim(ray, s, 90);
    s.gate = 'open';
    const third = swim(ray, s, 60);
    const all = [...first.samples, ...second.samples, ...third.samples];
    let worstSpeed = 0;
    let worstAccel = 0;
    let worstTurn = 0;
    for (let i = 2; i < all.length; i++) {
      const [a, b, c] = [all[i - 2]!, all[i - 1]!, all[i]!];
      worstSpeed = Math.max(worstSpeed, Math.hypot(c.x - b.x, c.y - b.y, c.z - b.z) / DT);
      worstAccel = Math.max(worstAccel, Math.hypot(c.x - 2 * b.x + a.x, c.y - 2 * b.y + a.y, c.z - 2 * b.z + a.z) / (DT * DT));
      worstTurn = Math.max(worstTurn, Math.abs(Math.atan2(Math.sin(c.yaw - b.yaw), Math.cos(c.yaw - b.yaw))) / DT);
    }
    expect(worstSpeed).toBeLessThan(60);
    expect(worstAccel).toBeLessThan(40);
    expect(worstTurn).toBeLessThan(1);
  });

  it('keeps out of islets and monuments wherever it goes', () => {
    const s = sense(['awake', 'dormant', 'dormant']);
    nearRelay(s.craft);
    const ray = new TideRay(realm, solids, sense(['dormant', 'dormant', 'dormant']));
    const runs = [swim(ray, s, 80, (c, t) => onCrossing(c, t * 14, 14))];
    runs.push(swim(ray, s, 70, (c, t) => onCrossing(c, 1100 - t * 16, -16)));
    s.relays.forEach((r) => (r.phase = 'awake'));
    runs.push(swim(ray, s, 150, (c) => Object.assign(c, { x: 300, z: 300, vx: 0, vz: 0 })));
    s.gate = 'open';
    runs.push(swim(ray, s, 120));
    const hit = { distance: 0, nx: 0, ny: 0, nz: 0 };
    for (const p of runs.flatMap((r) => r.samples)) {
      if (p.mode === 'swimming' && p.y < 2) expect(p.y - realm.ground(p.x, p.z)).toBeGreaterThan(2.5);
      expect(solids.nearest(p.x, p.y, p.z, 40, hit).distance).toBeGreaterThan(18);
    }
  });

  it('swims beside and ahead of the craft along the opened crossing', () => {
    const s = sense(['awake', 'dormant', 'dormant']);
    nearRelay(s.craft);
    const ray = new TideRay(realm, solids, sense(['dormant', 'dormant', 'dormant']));
    swim(ray, s, 30, (c) => onCrossing(c, 0, 0));
    const { samples, events } = swim(ray, s, 55, (c, t) => onCrossing(c, t * 18, 18));
    // It waits ahead in the stream and calls as the craft comes up.
    expect(events.filter((e) => e.kind === 'call' && e.t < 10)).toHaveLength(1);
    const settled = samples.filter((p) => p.t > 25);
    expect(Math.max(...settled.map(gap))).toBeLessThan(150);
    expect(settled.filter((p) => p.y > -2).length / settled.length).toBeGreaterThan(0.5);
    // Relative to the craft's heading: metres ahead, and metres to the side.
    const frame = (p: Sample) => {
      const ux = p.craft.vx / 18;
      const uz = p.craft.vz / 18;
      return { ahead: (p.x - p.craft.x) * ux + (p.z - p.craft.z) * uz, aside: Math.abs((p.x - p.craft.x) * uz - (p.z - p.craft.z) * ux) };
    };
    expect(settled.some((p) => frame(p).ahead > 45)).toBe(true);
    expect(settled.some((p) => Math.abs(frame(p).ahead) < 15 && frame(p).aside > 30)).toBe(true);
  });

  it('keeps company with a craft the open stream flings along at full speed', () => {
    const s = sense(['awake', 'dormant', 'dormant']);
    const ray = new TideRay(realm, solids, sense(['dormant', 'dormant', 'dormant']));
    swim(ray, s, 30, (c) => onCrossing(c, 0, 0));
    const length = crossing.slice(1).reduce((sum, b, i) => sum + Math.hypot(b.x - crossing[i]!.x, b.z - crossing[i]!.z), 0);
    const { samples } = swim(ray, s, length / 85, (c, t) => onCrossing(c, t * 85, 85));
    const gaps = samples.map(gap).sort((a, b) => a - b);
    expect(gaps[0]).toBeGreaterThan(RAY_KEEP_AWAY);
    expect(gaps[0]).toBeLessThan(70);
    expect(gaps[Math.floor(gaps.length / 2)]).toBeLessThan(150);
  });

  it('circles the gate once every relay is awake, then flies circles in the sky when it opens', () => {
    const s = sense(['awake', 'awake', 'awake']);
    s.craft.x = 300;
    s.craft.z = 300;
    const ray = new TideRay(realm, solids, sense(['awake', 'dormant', 'dormant']));
    const circling = swim(ray, s, 200).samples.slice(-60 * 60);
    const g = realm.gate.at;
    for (const p of circling) {
      expect(Math.hypot(p.x - g.x, p.z - g.z)).toBeGreaterThan(110);
      expect(Math.hypot(p.x - g.x, p.z - g.z)).toBeLessThan(200);
      expect(p.y).toBeLessThan(0);
    }
    s.gate = 'opening';
    const { samples, events } = swim(ray, s, 90);
    expect(events.map((e) => e.kind)).toEqual(['call', 'breach']);
    expect(samples.at(-1)!.y).toBeGreaterThan(110);
  });

  it('follows the same path given the same world', () => {
    const run = () => {
      const s = sense(['awake', 'dormant', 'dormant']);
      nearRelay(s.craft);
      const ray = new TideRay(realm, solids, sense(['dormant', 'dormant', 'dormant']));
      swim(ray, s, 45, (c, t) => onCrossing(c, t * 22, 22));
      return [ray.x, ray.y, ray.z, ray.yaw, ray.beat];
    };
    expect(run()).toEqual(run());
  });
});
