import { apply, POSE0, type Pose, type Vec3 } from '../../sim/world/space';
import type { Medium } from '../../sim/world/types';
import type { Swell } from '../../sim/world/swell';
import { along } from '../../sim/world/path';
import { swellGrown, swellPath } from '../../sim/world/swell';
import { LAMPS } from '../../sim/bay';
import type { PeopleState } from '../../sim/people';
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
    touching: Medium;
  };
  /** Seconds since the water held in the leaning glass came down all at once, if it has. */
  curtain?: number;
  /** The organ that is asked for next or at work, and how brightly it glows, breathing. */
  ears: { at: Vec3; lit: number }[];
  /** How far each blade has come to lie true with the rest: 0 every one at its own wrong angle, 1 one sheet. */
  lensSet: number;
  /** Those who live along the harbour, and how brightly the quay's lamps burn that they tend, by number in the harbour's list. */
  people: PeopleState;
  tended: readonly { id: number; lit: number }[];
  /** The great swell on the sea: a place on its crest, the way it runs, how high it stands, half its width. */
  swell?: { x: number; z: number; dx: number; dz: number; height: number; reach: number };
  /** Where something fell into the sea, seconds ago, and how large: 1 is the great blade. */
  splashes: { at: Vec3; age: number; size: number }[];
  /** How far the drive's toothed wheel has been turned, radians. */
  pinion: number;
  /** The crown lamp (0..1) and the beam it throws (0..1). */
  crown: { lamp: number; beam: number };
  /** The ring's tilt, radians: -50 degrees now, -10 after the restart. */
  tilt: number;
}

function swellNow(swells: readonly Swell[], time: number): MeridianPicture['swell'] {
  const s = swells[swells.length - 1];
  if (!s) return undefined;
  const d = (time - s.born) * s.speed;
  const grown = swellGrown(s, d);
  if (grown <= 0) return undefined;
  const { at, dir } = along(swellPath(s), d);
  return { x: at.x, z: at.z, dx: dir.x, dz: dir.z, height: s.height * grown, reach: s.reach };
}

export function picture(world: MeridianWorld, state: MeridianState): MeridianPicture {
  const s = state.scene;
  const parts = new Map<string, Pose>();
  for (const part of world.plan.parts) if (!state.gone.has(part.id)) parts.set(part.id, state.poses.get(part.id) ?? POSE0);
  const v = state.voyager;
  const swell = swellNow(state.swells, state.time);
  const breath = 0.6 - 0.4 * Math.cos(state.time * 1.9);
  return {
    time: state.time,
    parts,
    voyager: { at: v.at, yaw: v.yaw, lie: v.lie, touching: v.touch.medium },
    ...(s.curtain !== undefined ? { curtain: state.time - s.curtain } : {}),
    ears: world.plan.ears.flatMap((e) => {
      const lit = v.signal.ear === e.id ? 1.6 : state.goal?.ear === e.id ? breath : 0;
      return lit ? [{ at: apply(state.poses.get(e.part) ?? POSE0, e.at), lit }] : [];
    }),
    lensSet: s.lensSet,
    people: s.descendants.people,
    tended: LAMPS.map(({ id }, i) => ({ id, lit: s.descendants.tended.lit[i]! })),
    ...(swell ? { swell } : {}),
    splashes: s.splashes.map((p) => ({ at: p.at, age: state.time - p.born, size: p.size })),
    pinion: s.pinion,
    crown: { lamp: s.crownLamp, beam: s.beam },
    tilt: s.tilt,
  };
}
