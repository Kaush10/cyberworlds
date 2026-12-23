import { BufferAttribute, Mesh, PlaneGeometry } from 'three';
import type { Model } from './assets';
import type { Piece, RenderContext } from './contract';
import type { Surfaces } from './surfaces';

/** The seabed, islets and mainland, and what grows on them. */
export function createLand(ctx: RenderContext, surfaces: Surfaces, _flora: Model): Piece {
  const geometry = new PlaneGeometry(4400, 4400, 300, 300).rotateX(-Math.PI / 2);
  const p = geometry.attributes.position!;
  for (let i = 0; i < p.count; i++) p.setY(i, ctx.realm.ground(p.getX(i), p.getZ(i)));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(p.count * 3).fill(1), 3));
  geometry.computeVertexNormals();
  const land = new Mesh(geometry, surfaces.get('alabaster_dark', { value: 0 }));
  land.receiveShadow = true;
  ctx.scene.add(land);
  return { update: () => {}, dispose: () => geometry.dispose() };
}
