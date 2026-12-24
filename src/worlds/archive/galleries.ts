import { BoxGeometry, Group, InstancedMesh, Matrix4, Vector3 } from 'three';
import { type Shared, stoneMaterial } from '../../render/matter';
import { shellAt } from './solids';
import type { WorldInfo } from './world';

/** Maintenance galleries step over the machine's curved back. */
export function galleries(shared: Shared) {
  const group = new Group();
  const vents: WorldInfo['cards'] = [];
  const steel: Matrix4[] = [], windows: Matrix4[] = [];
  const box = new BoxGeometry();
  for (const [x, angle, count] of [[-535, 1.28, 5], [349, 1.23, 7], [541, 2.13, 5], [-418, 2.18, 4]] as const) {
    const p = shellAt(x, angle, 18);
    const side = Math.sign(angle - Math.PI / 2);
    const beam = (u: number, y: number, z: number, width: number, height: number, depth: number, roll = 0, lit = false) =>
      (lit ? windows : steel).push(new Matrix4().makeRotationZ(roll).scale(new Vector3(width, height, depth)).setPosition(p.x + u, p.y + y, p.z + side * z));
    for (let i = 0; i < count; i++) {
      const u = (i - count / 2) * 18;
      beam(u, -15, 0, 18, 42, 12);
      beam(u, 4, 9, 18, 1.3, 9);
      beam(u, 13, 8, 18, 1.8, 10);
      beam(u, -8, 12, 1.6, 48, 1.6);
      beam(u, -6, 12, 26, 1.25, 1.25, i % 2 ? 0.82 : -0.82);
      for (const d of [-6, 0, 6]) {
        beam(u + d, 8.5, 5, 1, 9, 5);
        if ((i + d) % 4) {
          beam(u + d, 9.3, 6.2, 5, 4, 0.5, 0, true);
          beam(u + d + 1, 8.4, 6.7, 1.3, 2.5, 0.8);
          beam(u + d + 1, 10, 6.7, 0.8, 0.8, 0.8);
        }
      }
      if (i % 3 === 1) {
        beam(u, 17, 0, 4, 23, 4);
        vents.push(['steam', p.x + u, p.y + 28, p.z, 32, 106]);
      }
    }
  }
  for (const list of [steel, windows]) {
    const material = stoneMaterial(shared, list === steel ? { albedo: [0.114, 0.058, 0.036], sheen: 0.56, grain: 0.8 } : { albedo: [0.1, 0.03, 0.01], emit: [2.7, 0.94, 0.23] });
    const mesh = new InstancedMesh(box, material, list.length);
    list.forEach((m, i) => mesh.setMatrixAt(i, m));
    group.add(mesh);
  }
  return { group, vents };
}
