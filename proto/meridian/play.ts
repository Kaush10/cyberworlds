import { placeVoyager } from '../../src/sim/world/body';
import { NO_HANDS } from '../../src/sim/world/voyager';
import { bayPoint, RIBS, uOfX } from '../../src/worlds/meridian/bay';
import { Pilot } from '../../src/worlds/meridian/pilot';
import { type Meridian, open } from '../../src/worlds/meridian/realm';
import type { MeridianState } from '../../src/worlds/meridian/world';
import { piloted, show } from '../shared/play';

/** Metres up a rib and round its curl at which the shown ride leaps. */
const LETS_GO = 300;
const UP_TO = { foot: ['shards', 'descendants', 'drive-broke'], bays: ['shards', 'descendants', 'drive-broke', 'wound'], crown: ['shards', 'descendants', 'drive-broke', 'wound', 'bays', 'crown'] };
/** Where the pilot takes up its play in each. */
const PHASES: Record<string, string> = { harbour: 'back to the landing', shards: 'to the shoe', lakes: 'the still water', crown: 'into the house' };

/** ?ride=7 sends it up that rib of the bay, swinging, and lets go in the curl. */
function rides({ state }: Meridian, rib: number) {
  const start = bayPoint(rib, 150, 1.5);
  const foot = bayPoint(rib, 0, 1.5);
  placeVoyager(state.voyager, start, 'skim', Math.atan2(start.x - foot.x, start.z - foot.z));
  let gone = false;
  return {
    name: 'a ride',
    hands(now: MeridianState) {
      const r = now.voyager.ride;
      const leap = !gone && !!r && r.s > LETS_GO;
      gone ||= leap;
      const swing = Math.sin(now.time * 2.3);
      return { ...NO_HANDS, throttle: 1, leap, steer: r ? Math.sign(swing) * Number(Math.abs(swing) > 0.3) : 0 };
    },
  };
}

/** ?dive runs off the quay, folds over the water and goes down; ?dive=40 spreads its petals again after so many seconds. */
function dives({ state }: Meridian, spreads: number) {
  const [a, b] = [bayPoint(uOfX(700), 14, 7), bayPoint(uOfX(700), 74, 7)];
  placeVoyager(state.voyager, a, 'skim', Math.atan2(a.x - b.x, a.z - b.z));
  const presses = [1.2, 2.2, ...(spreads ? [spreads] : [])];
  let t = 0;
  return {
    name: 'a dive',
    hands(_now: MeridianState, dt: number) {
      t += dt;
      return { ...NO_HANDS, throttle: t < 1.7 ? 1 : 0, leap: presses.some((p) => t >= p && t < p + 0.1) };
    },
  };
}

/** World I played from the first second to the departure. */
await show({
  world: 1,
  open,
  from: { harbour: { act: 'foot', beats: UP_TO.foot }, shards: { act: 'shards', beats: ['shards'] }, lakes: { act: 'bays', beats: UP_TO.bays }, crown: { act: 'crown', beats: UP_TO.crown } },
  player(realm, params) {
    if (params.has('ride')) return piloted(rides(realm, RIBS[Number(params.get('ride'))]!));
    if (params.has('dive')) return piloted(dives(realm, Number(params.get('dive'))));
    if (!params.has('pilot')) return undefined;
    const pilot = new Pilot(realm.world);
    const phase = PHASES[params.get('from') ?? ''];
    if (phase) pilot.jump(phase);
    return piloted(pilot);
  },
  read: ({ state }) => ({ lean: +((-state.scene.tilt * 180) / Math.PI).toFixed(1) }),
});
