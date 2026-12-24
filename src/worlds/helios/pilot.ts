import { apply, clamp, dist, norm, sub, v3, wrap, type Vec3 } from '../../sim/world/space';
import type { Hands } from '../../sim/world/voyager';
import type { HeliosState, HeliosWorld } from './play';

/**
 * A player who knows the way: it reads only what a player could see and gives only hands. It plays World VI from the
 * haze over the south-west lip to the north lip in daylight, for the test that proves the visit can be finished and for
 * the film.
 */
type Phase = { name: string; run: (p: Pilot) => Hands | 'next' };

const idle = (): Hands => ({ steer: 0, throttle: 0, leap: false, signal: false });

/** Out of the north end of the slot; round the north of the east half once it stands out; up in the sun's light over the slot. */
const NORTH = v3(0, 975, -760);
const WARM = [v3(1500, 0, -600), v3(1150, 0, -830), v3(700, 0, -770), v3(300, 0, -620), v3(0, 0, -500)];

export class Pilot {
  phase = 0;
  since = 0;
  log: { phase: string; at: number }[] = [];
  private leapWas = false;
  state!: HeliosState;

  constructor(readonly world: HeliosWorld) {}

  get name(): string {
    return PHASES[this.phase]?.name ?? 'done';
  }

  hands(state: HeliosState, dt: number): Hands {
    this.state = state;
    const phase = PHASES[this.phase];
    if (!phase) return idle();
    if (this.since === 0) this.log.push({ phase: phase.name, at: state.time });
    this.since += dt;
    const out = phase.run(this);
    if (out === 'next') {
      this.phase++;
      this.since = 0;
      return idle();
    }
    this.leapWas = out.leap;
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
  /** Along a way through the air, point by point; the last is circled. */
  along(way: Vec3[]): Hands {
    while (this.waypoint < way.length - 1 && this.flat(way[this.waypoint]!) < 120) this.waypoint++;
    const to = way[this.waypoint]!;
    return this.flat(to) < 120 ? { ...idle(), steer: 0.3 } : this.steer(to);
  }
  private waypoint = 0;
  steer(to: Vec3, throttle = 1): Hands {
    const off = this.off(to);
    return { ...idle(), steer: clamp(-off * 2, -1, 1), throttle };
  }
  /** A press is down for one step, then up. */
  press(): boolean {
    return !this.leapWas;
  }
  aim(at: Vec3): Vec3 {
    return norm(sub(at, this.v.at));
  }
  ear(id: string): Vec3 {
    const ear = this.world.plan.ears.find((e) => e.id === id)!;
    const pose = this.state.poses.get(ear.part);
    return pose ? apply(pose, ear.at) : ear.at;
  }
}

const PHASES: Phase[] = [
  { name: 'in from the haze', run: (p) => (p.v.mode === 'adrift' ? idle() : 'next') },
  { name: 'down the draught', run: (p) => (p.v.run?.line === 'pier' ? 'next' : p.since > 60 ? 'next' : idle()) },
  { name: 'along the pier with the hammers', run: (p) => (p.v.run ? idle() : 'next') },
  { name: 'up the seam', run: (p) => (p.state.scene.carry || p.since < 1 ? idle() : p.v.mode === 'skim' ? 'next' : p.since > 60 ? 'next' : idle()) },
  { name: 'among the keepers', run: (p) => (p.since < 3 ? idle() : 'next') },
  { name: 'hold the beat', run: (p) => (p.state.story.act === 'visit' ? { ...idle(), signal: p.since > 0.3, aim: p.aim(p.ear('beat')) } : 'next') },
  { name: 'the last blows', run: (p) => (p.state.story.act === 'silence' && p.state.story.since > 8 ? 'next' : idle()) },
  { name: 'off the walk', run: (p) => (p.v.mode === 'skim' ? { ...p.steer(NORTH), leap: p.press() && p.since > 0.5 } : 'next') },
  { name: 'out with the free steam', run: (p) => (dist(p.v.at, p.ear('jaws')) < 140 ? 'next' : p.since > 90 ? 'next' : p.v.at.z > -320 && Math.abs(p.v.at.x) < 80 ? p.steer(NORTH) : idle()) },
  { name: 'still on the step', run: (p) => (p.v.mode === 'skim' && p.pace < 1.5 ? 'next' : p.since > 20 ? 'next' : idle()) },
  { name: 'hold the jaws', run: (p) => (p.state.story.act === 'after' ? 'next' : { ...idle(), signal: p.since > 0.3 && p.state.scene.work < 0.6, aim: p.aim(p.ear('jaws')) }) },
  { name: 'the halves part', run: (p) => (p.state.story.beats.has('free') ? 'next' : idle()) },
  { name: 'up into the light', run: (p) => (p.state.scene.left ? 'next' : p.along(WARM)) },
  { name: 'out along the light', run: (p) => (p.state.story.act === 'departed' ? 'next' : idle()) },
];
