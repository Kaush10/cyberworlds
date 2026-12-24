import { archivePilot } from '../../src/worlds/archive/pilot';
import { open } from '../../src/worlds/archive/realm';
import { piloted, show } from '../shared/play';

/** World IV played: in from the red sea, over the machine's back, and the city opens below. */
await show({
  world: 4,
  open,
  from: { visit: { act: 'visit', beats: ['opens', 'wall'] }, after: { act: 'after', beats: ['opens', 'wall', 'pump', 'lamp', 'cells', 'after', 'chose'], latches: ['breaker'] } },
  player: (_realm, params) => (params.has('pilot') ? piloted(archivePilot()) : undefined),
  read: ({ state }) => ({ after: +state.scene.after.toFixed(2) }),
});
