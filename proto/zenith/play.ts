import { zenithPilot } from '../../src/worlds/zenith/pilot';
import { open } from '../../src/worlds/zenith/realm';
import { piloted, show } from '../shared/play';

/** World III played: out of the cloud with the wind, and up to the cities that hang over it. */
const SEEN = ['woke', 'over', 'city'];
await show({
  world: 3,
  // ?lean fills two wells side by side, for looking at a city that leans.
  open: async (...how) => {
    const realm = await open(...how);
    if (new URLSearchParams(location.search).has('lean')) realm.state.scene.balance.water.fill(1, 0, 2);
    return realm;
  },
  from: {
    city: { act: 'city', beats: SEEN },
    lot: { act: 'after the lot', beats: [...SEEN, 'lot', 'gone'] },
    after: { act: 'after', beats: [...SEEN, 'lot', 'gone', 'sixth', 'below'], latches: ['stop'] },
  },
  player: (_realm, params) => (params.has('pilot') ? piloted(zenithPilot()) : undefined),
  read: ({ state }) => ({ after: +state.scene.after.toFixed(2), lot: state.scene.lot && +state.scene.lot.toFixed(1) }),
});
