import { idle, type Phase, Pilot } from '../../sim/world/pilot';
import { v3 } from '../../sim/world/space';
import { engine } from './shapes';
import type { ZenithState } from './story';

/** A leap off what it stands on, and the wind has it. */
const off = (name: string, to: ReturnType<typeof v3>): Phase<ZenithState> => ({
  name,
  run: (p) => (p.v.mode === 'lift' && p.pace > 45 ? 'next' : { ...p.steer(to, 1), leap: p.v.mode !== 'lift' && p.press() }),
});

/** From out of the cloud to the thread, over what the cloud hid. */
const PHASES: Phase<ZenithState>[] = [
  { name: 'in on the wind', run: (p) => (p.v.run ? 'next' : idle()) },
  { name: 'down the first town', run: (p) => (p.v.run ? { ...idle(), throttle: 1, steer: Math.sin(p.since * 1.6) * 0.7 } : 'next') },
  { name: 'to the terrace', run: (p) => (p.v.mode === 'skim' && p.state.inside.has('terrace') ? 'next' : idle()) },
  { name: 'the lot', run: (p) => (p.state.story.beats.has('gone') && !p.state.shot ? 'next' : idle()) },
  off('off the terrace', engine(-760, -4720, 4240)),
  { name: 'to the sixth thread', run: (p) => (p.v.mode === 'skim' && p.state.inside.has('sixth') ? 'next' : idle()) },
  { name: 'hold the stop', run: (p) => (p.state.story.act === 'after' ? 'next' : { ...idle(), signal: p.since > 1.5, aim: p.aim(engine(-1434, -7304, 4650)) }) },
  { name: 'what it hid', run: (p) => (p.state.scene.after >= 1 && !p.state.shot ? 'next' : idle()) },
  off('off the stump', engine(-1100, -6700, 4330)),
  { name: 'back over the towns', run: (p) => (p.v.mode === 'adrift' ? 'next' : idle()) },
  { name: 'up the thread', run: (p) => (p.state.story.act === 'departed' && p.since > 20 ? 'next' : idle()) },
];

export const zenithPilot = () => new Pilot(PHASES);
