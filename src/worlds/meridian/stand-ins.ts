import { InstancedMesh, LatheGeometry, Matrix4, Vector2 } from 'three';
import { type Shared, stoneMaterial } from '../../render/matter';
import { DEG } from '../../sim/world/space';
import type { Person } from './story';

/**
 * Stand-ins for the people of the bay: tall, cloaked, no faces. This file and the two lines of `things.ts` that make and
 * update it are all there is to replace. What a person does is in the picture: where they stand, which way they face,
 * whether they stand, walk or lie, and how far they lean toward what they look at.
 */
export class StandIns {
  readonly mesh: InstancedMesh;

  constructor(shared: Shared) {
    const cloak = new LatheGeometry([[0.02, 2.45], [0.13, 2.36], [0.15, 2.2], [0.09, 2.05], [0.27, 1.85], [0.3, 1.2], [0.42, 0.1], [0.4, 0]].map(([x, y]) => new Vector2(x, y)), 14);
    this.mesh = new InstancedMesh(cloak, stoneMaterial(shared, { albedo: [0.1, 0.085, 0.07] }), 8);
  }

  update(people: readonly Person[]): void {
    const [m, t] = [new Matrix4(), new Matrix4()];
    people.forEach((one, i) => {
      m.makeTranslation(one.at.x, one.at.y, one.at.z).multiply(t.makeRotationY(one.yaw));
      m.multiply(t.makeRotationX(-0.16 * (one.lean ?? 0)));
      if (one.pose === 'lie') m.multiply(t.makeRotationX(-80 * DEG));
      this.mesh.setMatrixAt(i, m);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
