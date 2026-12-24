import { go, idle, type Phase, Pilot } from '../../sim/world/pilot';
import { add, v3 } from '../../sim/world/space';
import { BREAKER, PUMP } from './plan';
import type { ArchiveState } from './play';

/** On the canal, beside the end of the living's own cable. */
const CABLE = v3(34, 0, 1395);
/** Before the first wheel, and where the wall's rib comes down into the canal beyond it. */
const WHEEL = v3(1043, 0, 437);
const RIB_FOOT = [v3(1012, 0, 418), v3(1046, 0, 401)];
const DECK_EDGE = v3(500, 0, -50);
const EYE = add(BREAKER.at, v3(0, 7.2, -10));

/** From the red sea to the lamp over it. */
const PHASES: Phase<ArchiveState>[] = [
  { name: 'in from the red sea', run: (p) => (p.v.mode === 'adrift' ? idle() : 'next') },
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
  { name: 'off the wall', run: (p) => (p.v.mode === 'lift' && p.v.at.x < 850 ? 'next' : { ...p.steer(DECK_EDGE), leap: p.v.mode === 'skim' && p.v.at.x < 925 && p.press() }) },
  {
    name: 'down to the breaker',
    run: (p) => {
      const to = add(BREAKER.at, v3(2, 0, -27));
      if (p.flat(to) < 9 && p.pace < 3 && p.v.mode === 'skim') return 'next';
      return p.v.run ? { ...go(), leap: p.press() } : p.land(to);
    },
  },
  { name: 'tap the iron', run: (p) => (p.since < 0.12 ? { ...idle(), signal: true } : p.since < 6 ? idle() : 'next') },
  {
    name: 'hold the breaker',
    run: (p) => (p.state.story.act === 'after' ? 'next' : { ...idle(), signal: p.since > 0.3, aim: p.aim(EYE) }),
  },
  { name: 'what it gave', run: (p) => (p.state.scene.after < 1 || p.since < 60 ? idle() : 'next') },
  { name: 'call from the breaker', run: (p) => p.state.scene.left ? 'next' : { ...idle(), signal: true } },
  { name: 'over the sea', run: (p) => p.state.story.act === 'departed' ? 'next' : idle() },
];

export const archivePilot = () => new Pilot(PHASES);
