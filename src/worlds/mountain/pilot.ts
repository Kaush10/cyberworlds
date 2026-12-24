import { add, clamp, norm, sub, v3, wrap, type Vec3 } from '../../sim/world/space';
import type { Hands } from '../../sim/world/voyager';
import type { MountainState, MountainWorld } from './live';
import { LANE } from './plan';

/**
 * A player who knows the way: it reads only what a player could see and gives only hands. It plays World V from the salt
 * to the light through the slit, for the test that proves the visit can be finished and for the film.
 */
type Phase = { name: string; run: (p: Pilot) => Hands | 'next' };

const idle = (): Hands => ({ steer: 0, throttle: 0, leap: false, signal: false });
const go = (): Hands => ({ ...idle(), throttle: 1 });

/** Inside the rim, along the west where no drum stands, to the sluice; then out to the light's lane and along it to the crown. */
const WEST = [v3(-1950, 0, 700), v3(-2000, 0, 200), v3(-2010, 0, -150), v3(-2030, 0, -205)];
const TO_CROWN = [v3(-1960, 0, 60), v3(-1600, 0, LANE.z), v3(-1180, 0, LANE.z), v3(-1122, 0, 8)];

export class Pilot {
  phase = 0;
  since = 0;
  log: { phase: string; at: number }[] = [];
  private leg = 0;
  state!: MountainState;

  constructor(readonly world: MountainWorld) {}

  get name(): string {
    return PHASES[this.phase]?.name ?? 'done';
  }

  hands(state: MountainState, dt: number): Hands {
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
    return out;
  }

  get v() {
    return this.state.voyager;
  }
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
  aim(at: Vec3): Vec3 {
    return norm(sub(at, this.v.at));
  }
  /** Skims a road of places, slowing for its corners and for its end. */
  road(places: readonly Vec3[]): Hands | 'next' {
    const to = places[this.leg];
    if (!to) return 'next';
    const last = this.leg === places.length - 1;
    const left = this.flat(to);
    if (left < (last ? 7 : 16)) {
      this.leg++;
      return this.road(places);
    }
    return this.steer(to, left < (last ? 60 : 45) ? (this.pace > (last ? 4 + left * 0.25 : 15) ? -0.6 : 0.5) : 1);
  }
  /** Comes to rest. */
  still(): Hands | 'next' {
    return this.pace < 1.2 || this.since > 6 ? 'next' : { ...idle(), throttle: -1 };
  }
}

const ear = (p: Pilot, id: string): Vec3 => p.world.plan.ears.find((e) => e.id === id)!.at;
const climb = (p: Pilot) => p.world.lines.get(p.world.plan.climb)!;

const PHASES: Phase[] = [
  { name: 'in over the salt', run: (p) => (p.v.mode === 'adrift' ? idle() : 'next') },
  { name: 'to the climb', run: (p) => (p.v.run ? 'next' : p.steer(climb(p).points[1]!)) },
  { name: 'up the stump', run: (p) => (!p.v.run && p.v.at.y > 200 ? 'next' : go()) },
  { name: 'in under the roof', run: (p) => p.road(WEST) },
  { name: 'still at the sluice', run: (p) => p.still() },
  { name: 'hold the sluice', run: (p) => (p.state.story.beats.has('sluice') && p.since > 4 ? 'next' : { ...idle(), signal: true, aim: p.aim(ear(p, 'sluice')) }) },
  { name: 'tap the floor', run: (p) => (p.since < 0.12 ? { ...idle(), signal: true, aim: v3(0, -1, 0) } : p.since < 4 ? idle() : 'next') },
  { name: 'to the crown', run: (p) => p.road(TO_CROWN) },
  { name: 'still at the crown', run: (p) => p.still() },
  { name: 'hold the crown', run: (p) => (p.state.story.act === 'after' ? 'next' : { ...idle(), signal: true, aim: p.aim(add(ear(p, 'crown'), v3(0, -2, 0))) }) },
  { name: 'watch it go up', run: (p) => (p.state.scene.after < 1 ? idle() : 'next') },
  { name: 'into the light', run: (p) => (p.state.scene.left ? 'next' : p.steer(v3(p.v.at.x + 40, 0, LANE.z), 0.4)) },
  { name: 'carried out', run: (p) => (p.state.story.act === 'departed' ? 'next' : idle()) },
];
