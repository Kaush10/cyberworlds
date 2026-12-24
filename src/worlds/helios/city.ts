import { BoxGeometry, BufferAttribute, Vector3, type Group, type ShaderMaterial } from 'three';
import { CASTS } from '../../render/pipeline';
import type { Shared } from '../../render/matter';
import { matter } from './matter';
import { looker, Copies, type Gaze, type Kit, nearness, PLACED, unseenBy } from './kit';
import type { Shape } from './shape';

/** How near a block is drawn in full, how near with its own slits of light, and how near by its outline and drawn windows; past that, by its great shapes. */
const FULL = 170;
const PLAIN = 620;
const OUTLINE = 1400;

/** The shift-cities: thousands of copies of the kit's few blocks, each as fine as its distance asks. */
export class City {
  static files = (kinds: readonly string[]) => kinds.flatMap((k) => [k, `${k}_far`]);
  private readonly sets: { full: Copies; plain: Copies; outline: Copies; bulk: Copies }[];
  private readonly at: Float32Array;
  private readonly scale: Float32Array;
  private readonly yaw: Float32Array;
  private readonly kind: Uint8Array;
  private readonly reach: number[];

  constructor(group: Group, shape: Shape, kit: Kit, shared: Shared, material: ShaderMaterial, shade: ShaderMaterial) {
    const { houses } = shape.info;
    this.at = shape.floats(houses.at);
    this.scale = shape.floats(houses.scale);
    this.yaw = shape.floats(houses.yaw);
    this.kind = shape.bytes(houses.kind);
    this.reach = houses.kinds.map((k) => kit.part(k).boundingSphere!.center.length() + kit.part(k).boundingSphere!.radius);
    this.sets = houses.kinds.map((k, i) => {
      const n = this.kind.reduce((c, x) => c + (x === i ? 1 : 0), 0);
      const far = kit.outline(`${k}_far`, 18);
      const set = { full: new Copies(kit.part(k), material, 160), plain: new Copies(kit.part(`${k}_far`), material, 1200), outline: new Copies(kit.outline(`${k}_far`, 2.4), material, 1600), bulk: new Copies(far, material, n) };
      group.add(set.full.mesh, set.plain.mesh, set.outline.mesh, set.bulk.mesh);
      for (const [name, c] of Object.entries(set)) c.mesh.name = `${k} ${name}`;
      set.full.mesh.renderOrder = nearness(30);
      set.plain.mesh.renderOrder = nearness(FULL);
      set.outline.mesh.renderOrder = nearness(PLAIN);
      set.bulk.mesh.renderOrder = nearness(OUTLINE);
      // At the scale of a shadow texel or a ripple, each block needs only its silhouette.
      for (const c of Object.values(set)) unseenBy(c.mesh, shared, 'water', 'floor', 'shell');
      far.computeBoundingBox();
      const bounds = far.boundingBox!;
      const size = bounds.getSize(new Vector3()), centre = bounds.getCenter(new Vector3());
      const block = new BoxGeometry(size.x, size.y, size.z).translate(centre.x, centre.y, centre.z);
      block.setAttribute('aInfo', new BufferAttribute(new Uint8Array(48).map((_, j) => j % 2 ? 128 : matter('city')), 2));
      const caster = new Copies(block, material, n, PLACED, shade);
      for (let h = 0; h < houses.n; h++) if (this.kind[h] === i) caster.add(...this.row(h));
      caster.send();
      caster.mesh.layers.enable(CASTS);
      caster.mesh.onBeforeRender = (_r, _s, camera) => {
        const visible = camera.type === 'OrthographicCamera' || looker(shared) === 'water';
        caster.mesh.geometry.drawRange.count = visible ? Infinity : -1;
      };
      group.add(caster.mesh);
      return set;
    });
  }

  private row(h: number): number[] {
    const { at, scale, yaw } = this;
    return [at[h * 3]!, at[h * 3 + 1]!, at[h * 3 + 2]!, scale[h * 3]!, scale[h * 3 + 1]!, scale[h * 3 + 2]!, 0, Math.sin(yaw[h]! / 2), 0, Math.cos(yaw[h]! / 2), (h * 0.618) % 1];
  }

  cull(gaze: Gaze) {
    for (const s of this.sets) for (const c of Object.values(s)) c.clear();
    for (let h = 0; h < this.kind.length; h++) {
      const [x, y, z] = [this.at[h * 3]!, this.at[h * 3 + 1]!, this.at[h * 3 + 2]!];
      const r = this.reach[this.kind[h]!]! * 1.3;
      if (!gaze.sees(x, y, z, r)) continue;
      const d = gaze.far(x, y, z);
      const s = this.sets[this.kind[h]!]!;
      (d < FULL ? s.full : d < PLAIN ? s.plain : d < OUTLINE ? s.outline : s.bulk).add(...this.row(h));
    }
    for (const s of this.sets) for (const c of Object.values(s)) c.send();
  }
}

