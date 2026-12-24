import { go, idle, Pilot, type Phase } from '../../sim/world/pilot';
import type { WorldPlan } from '../../sim/world/types';

export function continuumPilot({ plan }: { plan: WorldPlan }) {
  const phases: Phase[] = plan.ears.map((e) => ({
    name: e.id,
    run: (p) => p.state.ears.get(e.id)!.latched ? 'next' : p.flat(e.at) > 28 ? p.road([e.at]) : { ...idle(), throttle: p.pace > 1 ? -1 : 0, signal: true },
  }));
  phases.push(
    { name: 'six answers', run: (p) => p.state.story.act === 'after' ? 'next' : idle() },
    { name: 'along the arc', run: (p) => p.state.story.act === 'departed' ? 'next' : { ...go(), steer: 0.18 * Math.sin(p.since), leap: p.since > 13 && p.since < 15 } },
  );
  return new Pilot(phases);
}
