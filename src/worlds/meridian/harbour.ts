import harbour from '../../../public/harbour/harbour.json';
import { norm, v3, type Vec3 } from '../../sim/world/space';
import type { Solid } from '../../sim/world/types';

/**
 * What stands on the quay, as `harbour.json` gives it: the spurs of stone the doors are cut in, the rests, the stores,
 * the nets, the seats. One list, so what is drawn there and what is solid there cannot come apart.
 */
export interface Standing {
  /** 'spur', 'rest', 'seat', 'store', 'net', 'slats'. */
  is: string;
  /** The middle of its foot. */
  at: readonly [number, number, number];
  /** Which way its front faces across the ground, radians: 0 looks north, positive turns west. */
  yaw?: number;
  /** Across its front, up, and from front to back, metres. */
  size: readonly [number, number, number];
  /** Metres its flat top climbs from its front to its back: a thing with a back like this is a ramp. */
  climbs?: number;
}

/** All of it, as the harbour was built. */
export const STANDING = harbour.standing as unknown as readonly Standing[];

/** The solids of what stands there. A sloping back is one box laid along the slope over another that fills it up. */
export function standingSolids(list: readonly Standing[]): Solid[] {
  return list.flatMap((s) => {
    const [wide, high, deep] = s.size;
    const [x, y, z] = s.at;
    const yaw = s.yaw ?? 0;
    const climbs = s.climbs ?? 0;
    const low = high - climbs;
    if (climbs <= 0) return [{ at: v3(x, y + high / 2, z), size: v3(wide, high, deep), rot: v3(0, yaw, 0), is: s.is }];
    const slope = Math.atan2(climbs, deep);
    const thick = Math.min(low, 3);
    const back: Vec3 = v3(Math.sin(yaw), 0, Math.cos(yaw));
    const up = norm(v3(-back.x * climbs, deep, -back.z * climbs));
    const mid = y + (low + high) / 2;
    return [
      { at: v3(x - (up.x * thick) / 2, mid - (up.y * thick) / 2, z - (up.z * thick) / 2), size: v3(wide, thick, Math.hypot(deep, climbs)), rot: v3(-slope, yaw, 0), is: s.is },
      { at: v3(x, y + (low - thick / 2) / 2, z), size: v3(wide, low - thick / 2, deep), rot: v3(0, yaw, 0), is: s.is },
    ];
  });
}
