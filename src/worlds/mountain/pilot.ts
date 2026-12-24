import { go, idle, type Phase, Pilot } from '../../sim/world/pilot';
import { add, v3, type Vec3 } from '../../sim/world/space';
import type { Hands } from '../../sim/world/voyager';
import type { MountainState, MountainWorld } from './live';
import { LANE } from './plan';

/** Inside the rim, along the west where no drum stands, to the sluice; then out to the light's lane and along it to the crown. */
const WEST = [v3(-1950, 0, 700), v3(-2000, 0, 200), v3(-2010, 0, -150), v3(-2030, 0, -205)];
const TO_CROWN = [v3(-1960, 0, 60), v3(-1600, 0, LANE.z), v3(-1180, 0, LANE.z), v3(-1122, 0, 8)];

/** Comes to rest. */
const still = (p: Pilot<MountainState>): Hands | 'next' => (p.pace < 1.2 || p.since > 6 ? 'next' : { ...idle(), throttle: -1 });

/** World V from the salt to the light through the slit: up a climb, the sluice held, a tap on the floor, the crown held till it goes. */
export function mountainPilot(world: MountainWorld): Pilot<MountainState> {
  const ear = (id: string): Vec3 => world.plan.ears.find((e) => e.id === id)!.at;
  const climb = world.lines.get(world.plan.climb)!;
  const phases: Phase<MountainState>[] = [
    { name: 'in over the salt', run: (p) => (p.v.mode === 'adrift' ? idle() : 'next') },
    { name: 'to the climb', run: (p) => (p.v.run ? 'next' : p.steer(climb.points[1]!)) },
    { name: 'up the stump', run: (p) => (!p.v.run && p.v.at.y > 200 ? 'next' : go()) },
    { name: 'in under the roof', run: (p) => p.road(WEST) },
    { name: 'still at the sluice', run: still },
    { name: 'hold the sluice', run: (p) => (p.state.story.beats.has('sluice') && p.since > 4 ? 'next' : { ...idle(), signal: true, aim: p.aim(ear('sluice')) }) },
    { name: 'tap the floor', run: (p) => (p.since < 0.12 ? { ...idle(), signal: true, aim: v3(0, -1, 0) } : p.since < 4 ? idle() : 'next') },
    { name: 'to the crown', run: (p) => p.road(TO_CROWN) },
    { name: 'still at the crown', run: still },
    { name: 'hold the crown', run: (p) => (p.state.story.act === 'after' ? 'next' : { ...idle(), signal: true, aim: p.aim(add(ear('crown'), v3(0, -2, 0))) }) },
    { name: 'watch it go up', run: (p) => (p.state.scene.after < 1 ? idle() : 'next') },
    { name: 'into the light', run: (p) => (p.state.scene.left ? 'next' : p.steer(v3(p.v.at.x + 40, 0, LANE.z), 0.4)) },
    { name: 'carried out', run: (p) => (p.state.story.act === 'departed' ? 'next' : idle()) },
  ];
  return new Pilot(phases);
}
