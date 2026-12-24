import { SPEED } from '../../sim/signal/reach';
import { QUICK } from '../../sim/world/ride';
import { apply, POSE0, type Pose, type Vec3 } from '../../sim/world/space';
import type { Medium, Sound } from '../../sim/world/types';
import { lampAt, LAMP_COUNT } from './plan';
import { keeperAt, type Person } from './story';
import type { MeridianState, MeridianWorld } from './world';

/**
 * Everything a picture of World I needs for one instant, typed and flat, so any stage can draw it without reading the
 * simulation. Solids are static per part: draw `world.plan.parts[i].solids` once in each part's own space and move it
 * by `parts[id]` every frame.
 */
export interface MeridianPicture {
  time: number;
  /** World pose of every part that stands (fallen parts follow their free bodies; gone parts are absent). */
  parts: Map<string, Pose>;
  voyager: {
    at: Vec3;
    yaw: number;
    /** How it lies: the way it faces and the way out of its back. True upside down under a beam; use it, not yaw. */
    lie: { fwd: Vec3; up: Vec3 };
    mode: string;
    touching: Medium;
    carrier: boolean;
    run?: string;
    /** On a ride: where in its swing (-1 left .. 1 right), and how much faster than idle hands would go (0..1). */
    ride?: { swing: number; quick: number };
  };
  /** The bay's ribs from the west: woken by a ride or not, and how strongly each still rings, 1 as it is struck. */
  ribs: { woken: boolean; ringing: number }[];
  /** Seconds since the water held in the leaning glass came down all at once, if it has. */
  curtain?: number;
  /** The lamps on the north face, lit or dark, in world space. */
  lamps: { at: Vec3; lit: boolean }[];
  /** Every ear: where it is, whether a wave lit it in the last second, whether a carrier holds it, latched. */
  ears: { id: string; at: Vec3; lit: number; hearing: boolean; latched: boolean }[];
  /** Wave fronts: a sphere growing at the medium's speed until it ends, for air and water; a pulse along structure. */
  waves: { origin: Vec3; medium: Medium; radius: number; carrier: boolean; age: number }[];
  /** How far each blade has come to lie true with the rest: 0 every one at its own wrong angle, 1 one sheet. */
  lensSet: number;
  people: readonly Person[];
  /** The one that cleans the lit lamps, and how brightly its own light answers a signal. */
  keeper: { at: Vec3; blink: number };
  /** The line on screen, if one shows. */
  words?: string;
  /** Sounds that reached the Voyager this step. */
  heard: readonly Sound[];
  /** The crown lamp (0..1) and the beam it throws (0..1). */
  crown: { lamp: number; beam: number };
  /** The ring's tilt, radians: -50 degrees now, -10 after the restart. */
  tilt: number;
}

const WAVE_SHOWN = 4;

export function picture(world: MeridianWorld, state: MeridianState): MeridianPicture {
  const s = state.scene;
  const ring = state.poses.get('ring') ?? POSE0;
  const parts = new Map<string, Pose>();
  for (const part of world.plan.parts) if (!state.gone.has(part.id)) parts.set(part.id, state.poses.get(part.id) ?? POSE0);
  const v = state.voyager;
  return {
    time: state.time,
    parts,
    voyager: { at: v.at, yaw: v.yaw, lie: v.lie, mode: v.mode, touching: v.touch.medium, carrier: v.signal.carrier !== null, ...(v.run ? { run: v.run.line } : {}), ...(v.ride ? { ride: { swing: v.ride.swing, quick: v.ride.quick / QUICK.most } } : {}) },
    ribs: s.ribs.map((rang, i) => ({ woken: state.story.beats.has(`rib-${i}`), ringing: Math.exp(-(state.time - rang) / 2.5) })),
    ...(s.curtain !== undefined ? { curtain: state.time - s.curtain } : {}),
    lamps: Array.from({ length: LAMP_COUNT }, (_, i) => ({ at: apply(ring, lampAt(i)), lit: i >= LAMP_COUNT - s.lampsLit })),
    ears: world.plan.ears.map((e) => {
      const st = state.ears.get(e.id);
      return { id: e.id, at: apply(state.poses.get(e.part) ?? POSE0, e.at), lit: st ? Math.max(0, 1 - (state.time - st.lit)) : 0, hearing: st?.hearing ?? false, latched: st?.latched ?? false };
    }),
    waves: state.waves
      .filter((w) => state.time - w.born < WAVE_SHOWN || (w.carrier && w.ended === undefined))
      .map((w) => ({ origin: w.origin, medium: w.medium, radius: (state.time - w.born) * SPEED[w.medium], carrier: w.carrier && w.ended === undefined, age: state.time - w.born })),
    lensSet: s.lensSet,
    people: s.people,
    keeper: { at: apply(ring, keeperAt(s.keeper.theta)), blink: Math.max(0, 1 - (state.time - s.keeper.blink) / 2) },
    ...(state.words ? { words: state.words.line.text } : {}),
    heard: state.heard,
    crown: { lamp: s.crownLamp, beam: s.beam },
    tilt: s.tilt,
  };
}
