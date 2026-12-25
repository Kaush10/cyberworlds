import { BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Group, Mesh, ShaderMaterial } from 'three';
import { PLACE, REALM, type Realm, SURFACE } from './air';
import type { Person } from './people';
import type { Shape } from './shape';

const FLOOR = 12.1;

const CHALK = /* glsl */ `
${REALM}
${SURFACE}
varying vec2 vRun;
void main() {
  if (uReflect > 0.5) discard;
  float edge = texture(uHeights, vec2(vRun.x / 3.1, vRun.y * 0.2)).b, gap = texture(uHeights, vec2(vRun.x / 11.0, 0.4)).r;
  float there = smoothstep(0.0, 0.35, 1.0 - abs(vRun.y) - (edge - 0.3) * 0.7) * mix(0.8, 1.0, smoothstep(0.34, 0.5, gap));
  vec3 up = vec3(0.0, 1.0, 0.0);
  gl_FragColor = vec4(airPath(vec3(0.80, 0.78, 0.74) * (skyLit(up) + uStarLit * uStarWay.y + hearthLit(vP, up) + uSunCol * max(uSunDir.y, 0.0) / PI)), there * 0.92);
}
`;
const CORD = /* glsl */ `
${REALM}
${SURFACE}
void main() { drown(); gl_FragColor = vec4(airPath(vec3(0.17, 0.125, 0.07) * (skyLit(vec3(0.0, 1.0, 0.0)) + hearthLit(vP, vec3(0.0, 1.0, 0.0)))), 1.0); }
`;

/** What they mean to build, drawn on the ground at its true size: rings of white stone, and the cords that keep them round. */
export class Plan {
  readonly group = new Group();
  private readonly cords: BufferAttribute;
  private readonly pairs: Float32Array;

  constructor(realm: Realm, shape: Shape, private readonly arms: readonly Person[]) {
    this.pairs = shape.floats('folk.pairs');
    const rings = shape.floats('folk.rings');
    const v: number[] = [];
    const run: number[] = [];
    const index: number[] = [];
    for (let i = 0; i < rings.length; i += 6) {
      const [x, y, r, w, a0, a1] = Array.from(rings.subarray(i, i + 6)) as [number, number, number, number, number, number];
      const n = Math.ceil((Math.abs(a1 - a0) * r) / 0.5);
      for (let k = 0; k <= n; k++) {
        const a = a0 + ((a1 - a0) * k) / n;
        const off = 0.05 * Math.sin(a * 7 + i) + 0.03 * Math.sin(a * 19 + i * 2);
        for (const s of [-1, 1]) {
          const q = r + off + s * w * 0.8;
          v.push(x + q * Math.cos(a), FLOOR, -(y + q * Math.sin(a)));
          run.push(a * r + i * 3, s);
        }
        const b = v.length / 3 - 4;
        if (k) index.push(b, b + 1, b + 2, b + 2, b + 1, b + 3);
      }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(v), 3));
    g.setAttribute('aRun', new BufferAttribute(new Float32Array(run), 2));
    g.setIndex(index);
    g.computeBoundingSphere();
    const chalk = new Mesh(g, new ShaderMaterial({ uniforms: realm, vertexShader: `${PLACE}\nuniform float uReversed;\nattribute vec2 aRun; varying vec2 vRun;\nvoid main() { vRun = aRun; place(position); gl_Position.z *= mix(0.997, 1.003, uReversed); }`, fragmentShader: CHALK, side: DoubleSide, transparent: true, depthWrite: false }));
    chalk.renderOrder = 1;
    // A cord is two crossed bands: thin, and never edge on.
    this.cords = new BufferAttribute(new Float32Array(arms.length * 8 * 3), 3).setUsage(DynamicDrawUsage) as BufferAttribute;
    const c = new BufferGeometry();
    c.setAttribute('position', this.cords);
    c.setIndex(arms.flatMap((_, i) => [0, 4].flatMap((k) => [0, 1, 2, 2, 1, 3].map((j) => i * 8 + k + j))));
    const cords = new Mesh(c, new ShaderMaterial({ uniforms: realm, vertexShader: `${PLACE}\nvoid main() { place(position); }`, fragmentShader: CORD, side: DoubleSide }));
    cords.frustumCulled = false;
    this.group.add(chalk, cords);
  }

  /** Draws each cord tight from the one who stands to the one who walks. */
  update(feet: ReadonlyMap<Person, readonly [number, number, number, number]>) {
    this.arms.forEach((p, i) => {
      const f = feet.get(p);
      if (!f) return;
      const [x0, z0] = [this.pairs[i * 3]!, -this.pairs[i * 3 + 1]!];
      const [x1, z1] = [(f[0] + f[2]) / 2, (f[1] + f[3]) / 2];
      const d = Math.hypot(x1 - x0, z1 - z0) || 1;
      const [sx, sz] = [(-(z1 - z0) / d) * 0.035, ((x1 - x0) / d) * 0.035];
      const y = FLOOR + 1;
      [[x0 + sx, y, z0 + sz], [x0 - sx, y, z0 - sz], [x1 + sx, y, z1 + sz], [x1 - sx, y, z1 - sz], [x0, y + 0.035, z0], [x0, y - 0.035, z0], [x1, y + 0.035, z1], [x1, y - 0.035, z1]].forEach((q, k) => this.cords.setXYZ(i * 8 + k, q[0]!, q[1]!, q[2]!));
    });
    this.cords.needsUpdate = true;
  }
}
