import type { Story, WorldPlan } from '../../sim/world/types';

/** What happens at the Archive. Pure: it reads the step's events and writes the world's state. */
export interface ArchiveScene {
  /** Seconds on the sea's clock. */
  sea: number;
}

export function archiveStory(_plan: WorldPlan): Story<ArchiveScene> {
  return {
    scene: () => ({ sea: 0 }),
    step(_p, state, _hands, dt) {
      state.gone.add('arm-after').add('feet');
      state.scene.sea += dt;
    },
  };
}
