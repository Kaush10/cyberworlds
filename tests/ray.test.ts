import { describe, expect, it } from 'vitest';
import { glassMeridian } from '../src/realms/glass-meridian';
import { Game } from '../src/sim/game';
import { vec } from '../src/sim/math';
import { RAY_KEEP_AWAY, TideRay, type RayEvent, type RaySense } from '../src/sim/ray';
import { newHit } from '../src/sim/solids';
import type { GatePhase, RelayPhase } from '../src/sim/world';
import { Pilot } from './pilot';

const realm = glassMeridian;
const solids = new Game(realm).solids;
const DT = 1 / 60;
const crossing = realm.streams.find((s) => s.id === 'crossing')!.path;
const reveal = realm.relays[0]!.reveal;
const sun = { x: realm.sun.x / Math.hypot(realm.sun.x, realm.sun.z), z: realm.sun.z / Math.hypot(realm.sun.x, realm.sun.z) };
/** The astrolabe's rings and fallen pillars reach about this far from its centre. */
const RINGS = 165;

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

/** Ahead of the craft by about a ray's length, out on the side the sun lights, and not so far off it is lost. */
function inSlot(p: Sample, minimumSpeed: number): boolean {
  const speed = Math.hypot(p.craft.vx, p.craft.vz);
  if (speed < minimumSpeed) return false;
  const ux = p.craft.vx / speed;
  const uz = p.craft.vz / speed;
  const dx = p.x - p.craft.x;
  const dz = p.z - p.craft.z;
  const ahead = dx * ux + dz * uz;
  // Left of travel is (uz, -ux); sunny is whichever side the sun is on.
  const left = dx * uz - dz * ux;
  const sunnySign = uz * sun.x - ux * sun.z >= 0 ? 1 : -1;
  const aside = left * sunnySign;
  return ahead > 12 && ahead < 60 && aside > 10 && aside < 42;
}

const nearRelay = (craft: Craft) => Object.assign(craft, { x: realm.relays[0]!.at.x + 40, z: realm.relays[0]!.at.z - 30 });

describe('the tide ray', () => {
  it('sleeps still just under the surface near the astrolabe, clear of its rings, while the first relay sleeps', () => {
    const s = sense(['dormant', 'dormant', 'dormant']);
    const ray = new TideRay(realm, solids, s);
    const { samples, events } = swim(ray, s, 60, (c, t) => Object.assign(c, { x: -200 + t * 10, z: 80 }));
    expect(events).toEqual([]);
    expect(new Set(samples.map((p) => `${p.x},${p.y},${p.z}`)).size).toBe(1);
    // Shallow enough to read as a shape from the air, deep enough that nothing of it breaks the surface.
    expect(ray.y).toBeLessThan(-3.5);
    expect(ray.y).toBeGreaterThan(-6);
    expect(realm.ground(ray.x, ray.z)).toBeLessThan(ray.y - 4);
    const fromAstrolabe = Math.hypot(ray.x - reveal.x, ray.z - reveal.z);
    expect(fromAstrolabe).toBeGreaterThan(RINGS + 30);
    expect(fromAstrolabe).toBeLessThan(260);
  });

  it('breaches once, near the craft but clear of it, when the first relay wakes', () => {
    const s = sense(['awake', 'dormant', 'dormant']);
    nearRelay(s.craft);
    const ray = new TideRay(realm, solids, sense(['dormant', 'dormant', 'dormant']));
    const { samples, events } = swim(ray, s, 40);
    expect(events.map((e) => e.moment).filter((k) => k !== 'call')).toEqual(['stir', 'breach', 'splash']);
    const breach = events[1]!;
    // It comes up once the relay's petals have opened, and is over the water while the astrolabe rises behind it.
    expect(breach.t).toBeGreaterThan(5);
    expect(breach.t).toBeLessThan(6.5);
    expect(events[2]!.t - breach.t).toBeGreaterThan(3.5);
    const apex = samples.reduce((a, b) => (b.y > a.y ? b : a));
    expect(apex.t).toBeLessThan(8.5);
    for (const p of samples.filter((q) => q.t < events[2]!.t)) expect(Math.hypot(p.x - reveal.x, p.z - reveal.z)).toBeGreaterThan(RINGS + 20);
    const c = s.craft;
    const near = Math.hypot(breach.at.x - c.x, breach.at.z - c.z);
    expect(near).toBeGreaterThan(60);
    expect(near).toBeLessThan(150);
    for (const p of samples.filter((q) => q.y > 0)) expect(Math.hypot(p.x - c.x, p.z - c.z)).toBeGreaterThan(RAY_KEEP_AWAY);
    expect(Math.max(...samples.map((p) => p.y))).toBeGreaterThan(18);
  });

  it('breaches in plain sight of the player’s own camera wherever on the relay islet they wake it', () => {
    const relay = realm.relays[0]!.at;
    const hit = newHit();
    const seen = (g: Game) => {
      const { position: eye, look, fov } = g.sample().view;
      const r = g.ray!;
      const dx = r.x - eye.x;
      const dy = r.y - eye.y;
      const dz = r.z - eye.z;
      const d = Math.hypot(dx, dy, dz);
      const lx = look.x - eye.x;
      const ly = look.y - eye.y;
      const lz = look.z - eye.z;
      const yaw = Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - Math.atan2(lx, lz)), Math.cos(Math.atan2(dx, dz) - Math.atan2(lx, lz))));
      const pitch = Math.abs(Math.asin(dy / d) - Math.asin(ly / Math.hypot(lx, ly, lz)));
      // Inside a 16:9 frame, short of its edges.
      const half = (fov * Math.PI) / 360;
      if (pitch > half * 0.9 || yaw > Math.atan(Math.tan(half) * 1.6) * 0.9) return false;
      const n = Math.ceil(d / 4);
      for (let i = 1; i < n; i++) {
        const t = i / n;
        if (solids.nearest(eye.x + dx * t, eye.y + dy * t, eye.z + dz * t, 10, hit).distance < 2) return false;
      }
      return true;
    };
    for (const [ox, oz] of [[28, 28], [40, -30], [-30, 35], [35, 0], [0, -38]] as const) {
      const game = new Game(realm);
      const pilot = new Pilot(game);
      expect(pilot.seek(vec(relay.x + ox, 1, relay.z + oz), 10, 60)).toBe(true);
      pilot.fly(1.3, { pulse: true });
      let rising = false;
      let flight = 0;
      let inView = 0;
      pilot.fly(12, {}, (g) => {
        const moments = pilot.events.flatMap((e) => (e.kind === 'ray' ? [e.moment] : []));
        rising = moments.includes('breach') && !moments.includes('splash');
        if (!rising) return;
        flight++;
        if (seen(g)) inView++;
      });
      expect(flight).toBeGreaterThan(0);
      expect.soft(inView / flight, `waking from ${ox}, ${oz}`).toBeGreaterThan(0.9);
    }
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

  it('swims three-quarters ahead of the craft on the sunny side along the opened crossing', () => {
    const s = sense(['awake', 'dormant', 'dormant']);
    nearRelay(s.craft);
    const ray = new TideRay(realm, solids, sense(['dormant', 'dormant', 'dormant']));
    swim(ray, s, 30, (c) => onCrossing(c, 0, 0));
    const { samples, events } = swim(ray, s, 46, (c, t) => onCrossing(c, t * 18, 18));
    // It waits ahead in the stream and calls as the craft comes up.
    expect(events.filter((e) => e.moment === 'call' && e.t < 10)).toHaveLength(1);
    const settled = samples.filter((p) => p.t > 15);
    expect(Math.max(...settled.map(gap))).toBeLessThan(150);
    expect(settled.filter((p) => p.y > -2).length / settled.length).toBeGreaterThan(0.5);
    expect(settled.filter((p) => inSlot(p, 1)).length / settled.length).toBeGreaterThan(0.75);
  });

  it('keeps its place beside a craft the open stream carries at full speed', () => {
    const s = sense(['awake', 'dormant', 'dormant']);
    const ray = new TideRay(realm, solids, sense(['dormant', 'dormant', 'dormant']));
    swim(ray, s, 30, (c) => onCrossing(c, 0, 0));
    const length = crossing.slice(1).reduce((sum, b, i) => sum + Math.hypot(b.x - crossing[i]!.x, b.z - crossing[i]!.z), 0);
    const { samples } = swim(ray, s, length / 57, (c, t) => onCrossing(c, t * 57, 57));
    const gaps = samples.map(gap).sort((a, b) => a - b);
    expect(gaps[0]).toBeGreaterThan(RAY_KEEP_AWAY);
    expect(gaps[0]).toBeLessThan(70);
    expect(gaps[Math.floor(gaps.length / 2)]).toBeLessThan(70);
    expect(samples.filter((p) => inSlot(p, 1)).length / samples.length).toBeGreaterThan(0.6);
  });

  it('waits in the view from the last relay to the gate, then rises into that view when the gate opens', () => {
    const s = sense(['awake', 'awake', 'awake']);
    s.craft.x = 300;
    s.craft.z = 300;
    const risen = new Game(realm, { progress: { relays: realm.relays.map((r) => ({ awake: true, conduits: r.conduits.map(() => true) })), crossed: false }, craft: { ...realm.spawn, y: 0 } }).solids;
    const ray = new TideRay(realm, risen, sense(['awake', 'dormant', 'dormant']));
    const waiting = swim(ray, s, 200).samples.slice(-60 * 60);
    const g = realm.gate.at;
    const eye = realm.relays[2]!.at;
    // Seen from the last relay: inside the field of a camera framing the gate, far nearer than the gate, and not
    // behind any monument.
    const seen = (p: Sample) => {
      const toGate = Math.atan2(g.x - eye.x, g.z - eye.z);
      const toRay = Math.atan2(p.x - eye.x, p.z - eye.z);
      const across = Math.abs(Math.atan2(Math.sin(toRay - toGate), Math.cos(toRay - toGate)));
      const flat = Math.hypot(p.x - eye.x, p.z - eye.z);
      const below = Math.atan2(eye.y - p.y, flat) - Math.atan2(eye.y - g.y, Math.hypot(g.x - eye.x, g.z - eye.z));
      const from = vec(eye.x + ((p.x - eye.x) / flat) * 60, eye.y + 20, eye.z + ((p.z - eye.z) / flat) * 60);
      const open = risen.clearFraction(from, vec(p.x, Math.max(p.y, 2), p.z), 4) === 1;
      return across < 0.5 && below < 0.3 && flat < 0.8 * Math.hypot(g.x - eye.x, g.z - eye.z) && open;
    };
    for (const p of waiting) {
      expect(seen(p)).toBe(true);
      expect(p.y).toBeLessThan(0);
    }
    s.gate = 'opening';
    const { samples, events } = swim(ray, s, 90);
    expect(events.map((e) => e.moment)).toEqual(['call', 'breach']);
    expect(samples.slice(-60 * 30).every(seen)).toBe(true);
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

  it('rides the crossing beside the pilgrim through the real game, and speaks through its events', () => {
    const game = new Game(realm);
    const pilot = new Pilot(game);
    const relay = realm.relays[0]!.at;
    expect(pilot.seek(vec(relay.x + 28, 1, relay.z + 28), 22, 60)).toBe(true);
    pilot.fly(1.3, { pulse: true });
    expect(game.world.relays[0]!.phase).toBe('awakening');
    // Watch the reveal, as a player would.
    pilot.fly(11, {});
    const ride: Sample[] = [];
    const watch = (g: Game) => {
      const c = g.craft;
      if (g.air.current > 0.5 && Math.hypot(c.vx, c.vz) > 45) {
        const r = g.ray!;
        ride.push({ t: g.time, x: r.x, y: r.y, z: r.z, yaw: r.yaw, craft: { ...c }, mode: r.mode });
      }
    };
    for (const p of crossing) pilot.seek(vec(p.x, 1, p.z), 40, 30, watch);
    const moments = pilot.events.flatMap((e) => (e.kind === 'ray' ? [e.moment] : []));
    expect(moments.slice(0, 3)).toEqual(['stir', 'breach', 'splash']);
    expect(moments).toContain('call');
    // About fifteen seconds in the current, most of them with the ray in its place and its back in the air.
    expect(ride.length * (1 / 120)).toBeGreaterThan(12);
    expect(ride.filter((p) => inSlot(p, 45)).length / ride.length).toBeGreaterThan(0.7);
    expect(ride.filter((p) => p.y > -1.5).length / ride.length).toBeGreaterThan(0.6);
    expect(Math.min(...ride.map(gap))).toBeGreaterThan(RAY_KEEP_AWAY);
    // Once in the ride it leaps clear of the water, beside the craft.
    expect(Math.max(...ride.map((p) => p.y))).toBeGreaterThan(5);
  });
});
