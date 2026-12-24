import type { Group, ShaderMaterial } from 'three';
import { CASTS } from '../../render/pipeline';
import type { Shared } from '../../render/matter';
import { Copies, type Gaze, type Kit, nearness, PLACED, unseenBy } from './kit';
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
      const far = kit.outline(`${k}_far`, 10);
      const set = { full: new Copies(kit.part(k), material, 160), plain: new Copies(kit.part(`${k}_far`), material, 1200), outline: new Copies(kit.outline(`${k}_far`, 2.4), material, 1600), bulk: new Copies(far, material, n) };
      group.add(set.full.mesh, set.plain.mesh, set.outline.mesh, set.bulk.mesh);
      for (const [name, c] of Object.entries(set)) c.mesh.name = `${k} ${name}`;
      set.full.mesh.renderOrder = nearness(30);
      set.plain.mesh.renderOrder = nearness(FULL);
      set.outline.mesh.renderOrder = nearness(PLAIN);
      set.bulk.mesh.renderOrder = nearness(OUTLINE);
      // Nothing so near the eye stands where the water could show it.
      unseenBy(set.full.mesh, shared, 'water', 'floor', 'shell');
      for (const far of [set.plain, set.outline, set.bulk]) unseenBy(far.mesh, shared, 'floor', 'shell');
      // Every block throws a shadow, seen or not, so their caster is a mesh of its own that no camera draws.
      const caster = new Copies(far, material, n, PLACED, shade);
      for (let h = 0; h < houses.n; h++) if (this.kind[h] === i) caster.add(...this.row(h));
      caster.send();
      caster.mesh.layers.set(CASTS);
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

