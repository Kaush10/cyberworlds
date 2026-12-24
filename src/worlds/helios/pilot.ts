import { idle, type Phase, Pilot } from '../../sim/world/pilot';
import { apply, dist, v3, type Vec3 } from '../../sim/world/space';
import type { Hands } from '../../sim/world/voyager';
import type { HeliosState, HeliosWorld } from './play';

/** Out of the north end of the slot; round the north of the east half once it stands out; up in the sun's light over the slot. */
const NORTH = v3(0, 975, -760);
const WARM = [v3(1500, 0, -600), v3(1150, 0, -830), v3(700, 0, -770), v3(300, 0, -620), v3(0, 0, -500)];

/** World VI from the haze over the south-west lip to the light over the open halves. */
export function heliosPilot(world: HeliosWorld): Pilot<HeliosState> {
  let leg = 0;
  return new Pilot(PHASES({
    ear(p, id) {
      const e = world.plan.ears.find((q) => q.id === id)!;
      const pose = p.state.poses.get(e.part);
      return pose ? apply(pose, e.at) : e.at;
    },
    along(p, way) {
      while (leg < way.length - 1 && p.flat(way[leg]!) < 120) leg++;
      const to = way[leg]!;
      return p.flat(to) < 120 ? { ...idle(), steer: 0.3 } : p.steer(to);
    },
  }));
}

interface Knows {
  /** Where an ear is now, on whatever carries it. */
  ear(p: Pilot<HeliosState>, id: string): Vec3;
  /** Along a way through the air, point by point; the last is circled. */
  along(p: Pilot<HeliosState>, way: readonly Vec3[]): Hands;
}

const PHASES = ({ ear, along }: Knows): Phase<HeliosState>[] => [
  { name: 'in from the haze', run: (p) => (p.v.mode === 'adrift' ? idle() : 'next') },
  { name: 'down the draught', run: (p) => (p.v.run?.line === 'pier' ? 'next' : p.since > 60 ? 'next' : idle()) },
  { name: 'along the pier with the hammers', run: (p) => (p.v.run ? idle() : 'next') },
  { name: 'up the seam', run: (p) => (p.state.scene.carry || p.since < 1 ? idle() : p.v.mode === 'skim' ? 'next' : p.since > 60 ? 'next' : idle()) },
  { name: 'among the keepers', run: (p) => (p.since < 3 ? idle() : 'next') },
  { name: 'hold the beat', run: (p) => (p.state.story.act === 'visit' ? { ...idle(), signal: p.since > 0.3, aim: p.aim(ear(p, 'beat')) } : 'next') },
  { name: 'the last blows', run: (p) => (p.state.story.act === 'silence' && p.state.story.since > 8 ? 'next' : idle()) },
  { name: 'off the walk', run: (p) => (p.v.mode === 'skim' ? { ...p.steer(NORTH), leap: p.press() && p.since > 0.5 } : 'next') },
  { name: 'out with the free steam', run: (p) => (dist(p.v.at, ear(p, 'jaws')) < 140 ? 'next' : p.since > 90 ? 'next' : p.v.at.z > -320 && Math.abs(p.v.at.x) < 80 ? p.steer(NORTH) : idle()) },
  { name: 'still on the step', run: (p) => (p.v.mode === 'skim' && p.pace < 1.5 ? 'next' : p.since > 20 ? 'next' : idle()) },
  { name: 'hold the jaws', run: (p) => (p.state.story.act === 'after' ? 'next' : { ...idle(), signal: p.since > 0.3 && p.state.scene.work < 0.6, aim: p.aim(ear(p, 'jaws')) }) },
  { name: 'the halves part', run: (p) => (p.state.story.beats.has('free') ? 'next' : idle()) },
  { name: 'up into the light', run: (p) => (p.state.scene.left ? 'next' : along(p, WARM)) },
  { name: 'out along the light', run: (p) => (p.state.story.act === 'departed' ? 'next' : idle()) },
];
