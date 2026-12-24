import { AdditiveBlending, BufferAttribute, BufferGeometry, DynamicDrawUsage, Points, ShaderMaterial } from 'three';
import { PLACE, REALM, type Realm, SURFACE } from './air';

const VERT = /* glsl */ `
${PLACE}
attribute vec2 aOwn;      // width of the fire in metres, chance
uniform float uPxPerRad;
uniform float uTime;
varying float vStrong;
void main() {
  place(position);
  float d = distance(position, cameraPosition);
  float size = uPxPerRad * aOwn.x * 1.6 / d;
  float drawn = max(size, 2.6);
  // The eye keeps a far fire longer than its size would let it.
  vStrong = max(pow(size / drawn, 1.35), 0.05) * smoothstep(160.0, 420.0, d) * (1.0 + 0.22 * sin(uTime * (2.0 + 3.0 * aOwn.y) + aOwn.y * 90.0));
  gl_PointSize = min(drawn, 24.0);
}
`;
const FRAG = /* glsl */ `
${REALM}
${SURFACE}
varying float vStrong;
void main() {
  drown();
  float r = length(gl_PointCoord - 0.5) * 2.0;
  // Only what the air lets through is added; the air's own light is there already.
  vec3 seen = max(airPath(vec3(8.0)) - airPath(vec3(0.0)), 0.0) / 8.0;
  gl_FragColor = vec4(vec3(1.0, 0.44, 0.14) * 9.0 * vStrong * pow(max(1.0 - r, 0.0), 1.4) * seen, 1.0);
}
`;

/** Fires too far off to have a shape: a point of light each. The first ones stay where they are, the rest are put anew each frame. */
export class Sparks {
  readonly points: Points<BufferGeometry, ShaderMaterial>;
  private readonly at: BufferAttribute;
  private readonly own: BufferAttribute;
  private count: number;

  constructor(realm: Realm, private readonly still: readonly (readonly [number, number, number])[], room = 2600) {
    this.at = new BufferAttribute(new Float32Array(room * 3), 3).setUsage(DynamicDrawUsage) as BufferAttribute;
    this.own = new BufferAttribute(new Float32Array(room * 2), 2).setUsage(DynamicDrawUsage) as BufferAttribute;
    const g = new BufferGeometry();
    g.setAttribute('position', this.at);
    g.setAttribute('aOwn', this.own);
    this.points = new Points(g, new ShaderMaterial({ uniforms: realm, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: AdditiveBlending }));
    this.points.frustumCulled = false;
    this.points.renderOrder = 20;
    this.count = 0;
    still.forEach((p, i) => this.put(...p, 1.6 + 1.6 * ((i * 0.618) % 1), (i * 0.377) % 1));
  }

  begin() {
    this.count = this.still.length;
  }

  put(x: number, y: number, z: number, wide: number, chance: number) {
    if (this.count >= this.at.count) return;
    this.at.setXYZ(this.count, x, y, z);
    this.own.setXY(this.count++, wide, chance);
  }

  send() {
    for (const a of [this.at, this.own]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, this.count * a.itemSize);
      a.needsUpdate = true;
    }
    this.points.geometry.setDrawRange(0, this.count);
  }
}
