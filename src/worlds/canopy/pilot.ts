import { idle, Pilot, type Phase } from '../../sim/world/pilot';
import type { WorldPlan } from '../../sim/world/types';
import { GATE } from './play';

export function gardenPilot({ plan }: { plan: WorldPlan }) {
  const phases: Phase[] = [{ name: 'down to the mere', run: (p) => p.state.story.act === 'start' ? idle() : 'next' }];
  for (const e of plan.ears) {
    phases.push({ name: e.id, run: (p) => p.state.ears.get(e.id)!.latched ? 'next' : p.flat(e.at) > 30 ? p.road([e.at]) : { ...idle(), throttle: p.pace > 1 ? -1 : 0, signal: true } });
  }
  phases.push({ name: 'into the star', run: (p) => p.state.story.act === 'departed' ? 'next' : p.state.story.since < 12 || p.v.mode === 'adrift' ? idle() : p.steer(GATE) });
  return new Pilot(phases);
}
