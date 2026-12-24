import { add, clamp, norm, sub, v3, wrap, type Vec3 } from '../../sim/world/space';
import type { Hands } from '../../sim/world/voyager';
import { BREAKER, PUMP } from './plan';
import type { ArchiveState, ArchiveWorld } from './play';

/**
 * A player who knows the way: it reads only what a player could see and gives only hands. It plays World IV from the red
 * sea to the lamp over it, for the test that proves the visit can be finished and for the film.
 */
type Phase = { name: string; run: (p: Pilot) => Hands | 'next' };

const idle = (): Hands => ({ steer: 0, throttle: 0, leap: false, signal: false });
const go = (): Hands => ({ ...idle(), throttle: 1 });

/** On the canal, beside the end of the living's own cable. */
const CABLE = v3(34, 0, 1395);
/** Before the first wheel, and where the wall's rib comes down into the canal beyond it. */
const WHEEL = v3(1043, 0, 437);
const RIB_FOOT = [v3(1012, 0, 418), v3(1046, 0, 401)];
const DECK_EDGE = v3(500, 0, -50);
const EYE = add(BREAKER.at, v3(0, 7.2, -10));

export class Pilot {
  phase = 0;
  since = 0;
  log: { phase: string; at: number }[] = [];
  private leapWas = false;
  private leg = 0;
  state!: ArchiveState;

  constructor(readonly world: ArchiveWorld) {}

  get name(): string {
    return PHASES[this.phase]?.name ?? 'done';
  }

  hands(state: ArchiveState, dt: number): Hands {
    this.state = state;
    const phase = PHASES[this.phase];
    if (!phase) return idle();
    if (this.since === 0) this.log.push({ phase: phase.name, at: state.time });
    this.since += dt;
    const out = phase.run(this);
    if (out === 'next') {
      this.phase++;
      this.since = this.leg = 0;
      return idle();
    }
    this.leapWas = out.leap;
    return out;
  }

  get v() {
    return this.state.voyager;
  }
  /** Where the water stands now. */
  get pace(): number {
    return Math.hypot(this.v.vel.x, this.v.vel.z);
  }
  off(to: Vec3): number {
    return wrap(Math.atan2(-(to.x - this.v.at.x), -(to.z - this.v.at.z)) - this.v.yaw);
  }
  flat(to: Vec3): number {
    return Math.hypot(to.x - this.v.at.x, to.z - this.v.at.z);
  }
  steer(to: Vec3, throttle = 1): Hands {
    const off = this.off(to);
    return { ...idle(), steer: clamp(-off * 2, -1, 1), throttle: Math.abs(off) > 1 ? (this.pace > 9 ? -1 : 0.3) : throttle };
  }
  /** A press is down for one step, then up. */
  press(): boolean {
    return !this.leapWas;
  }
  aim(at: Vec3): Vec3 {
    return norm(sub(at, this.v.at));
  }
  /** Skims a road of places, never so fast that a line it passes takes it, slowing for its corners and for its end. */
  road(places: readonly Vec3[]): Hands | 'next' {
    const to = places[this.leg];
    if (!to) return 'next';
    const last = this.leg === places.length - 1;
    const left = this.flat(to);
    if (left < (last ? 7 : 16)) {
      this.leg++;
      return this.road(places);
    }
    return this.steer(to, left < (last ? 60 : 45) ? (this.pace > (last ? 4 + left * 0.25 : 15) ? -0.6 : 0.5) : 0.8);
  }
}

const PHASES: Phase[] = [
  { name: 'in from the red sea', run: (p) => (p.v.mode === 'seed' ? idle() : 'next') },
  { name: 'over the crest', run: (p) => (p.v.run ? 'next' : p.steer(v3(-94, 0, 60))) },
  { name: 'down the limb', run: (p) => (p.v.run?.line === 'chain' ? 'next' : { ...go(), steer: p.v.ride && p.v.at.y > 300 ? Math.sin(p.since * 2.1) * 0.8 : 0 }) },
  { name: 'along the chain', run: (p) => (p.v.at.z > 1240 ? 'next' : go()) },
  {
    name: 'off the chain',
    run: (p) => {
      const { v } = p;
      if (v.run) return { ...go(), leap: p.press() };
      // Up, closed, and down into the water: the shortest way to be still.
      if (v.mode === 'lift' && v.at.y > 3) return { ...idle(), leap: p.press() && v.since > 0.25 };
      if (v.mode !== 'skim') return idle();
      return p.flat(CABLE) < 9 ? 'next' : p.steer(CABLE, p.pace > 12 ? -1 : 0.5);
    },
  },
  { name: 'along the cable', run: (p) => (p.flat(WHEEL) < 60 && !p.v.run ? 'next' : p.v.run ? go() : p.steer(p.v.at.z > 1220 ? v3(23, 0, 1200) : WHEEL)) },
  { name: 'to the first pump', run: (p) => p.road([WHEEL]) },
  { name: 'still', run: (p) => (p.pace < 1.5 || p.since > 6 ? 'next' : { ...p.steer(PUMP.at, 0), throttle: p.pace > 3 ? -1 : 0 }) },
  { name: 'hold the pump', run: (p) => (p.since < 9 ? { ...idle(), signal: true, aim: p.aim(PUMP.at) } : p.since < 12 ? idle() : 'next') },
  { name: 'to the foot of the wall', run: (p) => p.road(RIB_FOOT.slice(0, 1)) },
  { name: 'up the wall', run: (p) => (p.v.at.y > 1200 && !p.v.run ? 'next' : p.v.run ? { ...go(), steer: Math.sin(p.since * 1.7) * 0.6 } : p.steer(RIB_FOOT[1]!)) },
  { name: 'on top of the wall', run: (p) => (p.since < 4 ? idle() : 'next') },
  { name: 'call the lamp', run: (p) => (p.since < 2.5 ? { ...idle(), signal: true, aim: p.aim(v3(1140, 868, 632)) } : p.since < 11 ? idle() : 'next') },
  { name: 'off the wall', run: (p) => (p.v.mode === 'lift' && p.v.at.x < 1000 && p.v.at.y < 1206 ? 'next' : { ...p.steer(DECK_EDGE), leap: p.v.mode === 'skim' && p.v.at.x < 925 && p.press() }) },
  {
    name: 'down to the breaker',
    run: (p) => {
      const to = add(BREAKER.at, v3(2, 0, -27));
      const left = p.flat(to);
      const { v } = p;
      if (left < 9 && p.pace < 3 && v.mode === 'skim') return 'next';
      if (v.run) return { ...go(), leap: p.press() };
      // Too high for what is left of the way: closed, it drops; low enough, spread again.
      const above = v.at.y - to.y;
      const leap = p.press() && v.since > 0.4 && (v.mode === 'lift' ? above > (left < 42 ? 7 : 42 + left * 0.24) : v.mode === 'fold' && above < (left < 42 ? 5 : 32 + left * 0.17));
      const flies = v.mode === 'lift' || v.mode === 'fold';
      return { ...p.steer(to, v.mode === 'skim' && p.pace > 3 + left * 0.3 ? -1 : flies ? 1 : 0.45), leap };
    },
  },
  { name: 'tap the iron', run: (p) => (p.since < 0.12 ? { ...idle(), signal: true } : p.since < 6 ? idle() : 'next') },
  {
    name: 'hold the breaker',
    run: (p) => (p.state.story.act === 'after' ? 'next' : { ...idle(), signal: p.since > 0.3, aim: p.aim(EYE) }),
  },
  { name: 'what it gave', run: (p) => (p.state.scene.after < 1 || p.since < 60 ? idle() : 'next') },
];
