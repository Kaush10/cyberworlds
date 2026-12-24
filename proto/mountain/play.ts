import { mountainPilot } from '../../src/worlds/mountain/pilot';
import { open } from '../../src/worlds/mountain/realm';
import { piloted, show } from '../shared/play';

/** World V played: in over the salt, up under the mountain to the people who hold it, and out along the light. */
const SEEN = ['woke', 'seen', 'landed'];
await show({
  world: 5,
  open,
  from: {
    visit: { act: 'visit', beats: SEEN },
    after: { act: 'after', beats: [...SEEN, 'under', 'sluice', 'up', 'dry', 'through', 'chose'], latches: ['crown'] },
  },
  player: (realm, params) => (params.has('pilot') ? piloted(mountainPilot(realm.world)) : undefined),
  read: ({ state }) => ({ drop: +state.scene.drop.toFixed(1), after: +state.scene.after.toFixed(2) }),
});
