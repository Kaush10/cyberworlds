import { pose, type VoyagerPose } from '../../src/voyager/pose';

/** The three forms and the six moods of the character study, as numbers the movement worker could set. */
export const POSES: Record<string, VoyagerPose> = {
  water: pose({ water: 1 }),
  flight: pose({ flight: 1 }),
  rest: pose({ rest: 1 }, { slit: { pitch: -0.42, light: 0.45, width: 0.05 } }),

  curious: pose(
    { water: 0.8, flight: 0.2 },
    {
      offsets: {
        core: { y: 0.12, z: -0.05, yaw: 0.0, pitch: 0.0 },
        portPetal: { roll: -0.1, x: -0.05 },
        starboardPetal: { roll: 0.06 },
      },
      slit: { yaw: 0.42, pitch: -0.32, width: 0.08, length: 0.24, light: 1.25 },
    },
  ),
  afraid: pose(
    { rest: 0.62, water: 0.38 },
    {
      offsets: {
        core: { y: -0.06, z: 0.06 },
        portPetal: { roll: 0.08, z: -0.05 },
        starboardPetal: { roll: -0.12, y: 0.06, x: -0.04 },
        upperKeel: { y: 0.04 },
      },
      slit: { yaw: -0.5, pitch: -0.15, width: 0.034, length: 0.17, light: 0.55 },
    },
  ),
  grieving: pose(
    { rest: 0.45, water: 0.55 },
    {
      offsets: {
        core: { y: -0.12 },
        portPetal: { roll: -0.18, x: -0.18, y: -0.05 },
        starboardPetal: { roll: 0.22, x: 0.22, y: -0.08 },
        upperKeel: { y: -0.02, pitch: 0.0 },
      },
      slit: { yaw: 0.0, pitch: -0.95, width: 0.05, length: 0.14, light: 0.28 },
    },
  ),
  'at-rest': pose({ rest: 1 }, { slit: { pitch: -0.55, width: 0.045, length: 0.16, light: 0.4 } }),
  'at-speed': pose(
    { flight: 0.55, water: 0.45 },
    {
      offsets: {
        core: { z: -0.25, y: 0.05 },
        portPetal: { yaw: -0.42, roll: 0.12, z: 0.5, y: 0.15 },
        starboardPetal: { yaw: 0.42, roll: -0.12, z: 0.5, y: 0.1 },
        upperKeel: { z: 0.35, pitch: 0.05 },
        lowerKeel: { z: 0.55, pitch: 0.05 },
      },
      slit: { yaw: 0, pitch: -0.1, width: 0.06, length: 0.26, light: 1.1 },
    },
  ),
  awe: pose(
    { water: 0.5, flight: 0.5 },
    {
      offsets: {
        core: { y: 1.55, z: 0.2 },
        portPetal: { roll: -0.35, x: -0.3, y: -0.25 },
        starboardPetal: { roll: 0.35, x: 0.3, y: -0.25 },
        upperKeel: { y: -0.35 },
        lowerKeel: { y: -0.55 },
      },
      slit: { yaw: 0, pitch: 0.55, width: 0.07, length: 0.2, light: 1.3 },
    },
  ),
};

export const MOODS = ['curious', 'afraid', 'grieving', 'at-rest', 'at-speed', 'awe'] as const;
