import { heliosPilot } from '../../src/worlds/helios/pilot';
import { open } from '../../src/worlds/helios/realm';
import { piloted, show } from '../shared/play';

/** World VI played: in over the south-west lip, down the line of the pier, and the forge keeps its beat below. */
await show({
  world: 6,
  open,
  from: {
    silence: { act: 'silence', beats: ['opens', 'listening'], latches: ['beat'] },
    after: { act: 'after', beats: ['opens', 'listening', 'free', 'chose'], latches: ['beat', 'jaws'] },
  },
  player: ({ world }, params) => (params.has('pilot') ? piloted(heliosPilot(world)) : undefined),
  read: ({ state }) => ({ beat: +state.scene.beat.toFixed(2), work: +state.scene.work.toFixed(2), open: Math.round(state.scene.open), light: +state.scene.light.toFixed(2) }),
});
