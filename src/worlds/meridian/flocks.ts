import type { Group } from 'three';
import { flock, type Way } from '../../render/flock';
import { PATH, type Shared } from '../../render/matter';
import { AIR } from '../../render/optics';

const way = (x: number, z: number, y: number, round: number, speed: number, span: number, count: number, woken = false): Way => ({ x, z, y, round, speed, span, count, woken });
const BIRDS = [
  way(2144, 1490, 243, 147, 21, 10, 11), way(2136, 1150, 270, 175, 29, 8, 21), way(1360, 400, 150, 205, 22, 6, 17), way(240, -690, 164, 248, 19, 4, 16), way(-1040, 650, 215, 420, 26, 9, 20),
  // Put up by the ring as it rises, they wheel about its crown and through the open glass.
  way(300, 60, 1500, 760, 34, 15, 26, true), way(-420, 420, 1050, 540, 31, 13, 24, true), way(900, 700, 620, 460, 28, 11, 26, true), way(0, -500, 1900, 420, 30, 14, 18, true),
];
const RAYS = [way(2130, 1190, 3.7, 125, 16, 12, 5), way(1570, 630, 4.4, 151, 18, 17, 4), way(758, -479, 2.2, 151, 11, 7, 7), way(342, -689, 2.7, 94, 9, 6, 5)];

/** The birds of the bay and the rays that skim it. Returns how far the ones that come with the ring have risen, 0 to 1. */
export function flocks(shared: Shared, group: Group): (risen: number) => void {
  const lit = (ink: string) => `airPath(${ink} * (uAmb + uSunCol * max(0.0, dot(n, uSunDir))), vP)`;
  const birds = flock(shared, BIRDS, 'bird', AIR + PATH, lit('vec3(0.115, 0.078, 0.064)'));
  group.add(birds.mesh, flock(shared, RAYS, 'ray', AIR + PATH, lit('vec3(0.055, 0.18, 0.19)')).mesh);
  return birds.wake;
}
