import { CustomBlending, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial, Vector4 } from 'three';
import type { Shared } from '../../render/matter';
import { AIR } from '../../render/optics';
import { rng } from '../../sim/world/space';
import { WATER_LIGHT } from './curtain';

/** Jets to a splash, and how many splashes are drawn at once. */
const JETS = 26;
const SPLASHES = 4;
const PLUME_VERT = /* glsl */ `
uniform vec4 uSplash[${SPLASHES}];   // x, z, seconds since, size
attribute vec4 aJet;                 // whose, how far out and which way, seed
varying vec3 vP;
varying vec4 vOwn;
varying float vAge;
void main() {
  vec4 s = uSplash[int(aJet.x)];
  float t = s.z, up = 1.0 - aJet.y;
  // Thrown up at once, highest in the middle, hanging, and falling back; the mist it leaves drifts wide.
  float v = 54.0 * sqrt(s.w) * mix(0.42, 1.0, up * up) * (0.75 + 0.25 * aJet.w), high = max(v * t - 4.9 * t * t, 0.0);
  float mist = smoothstep(1.0, 6.0, t);
  high = max(high, 16.0 * s.w * mist * (0.5 + aJet.w));
  float wide = s.w * (10.0 + 5.5 * t) * (0.7 + 0.8 * aJet.w);
  vec2 out_ = vec2(cos(aJet.z), sin(aJet.z)) * aJet.y * s.w * (20.0 + 8.0 * t);
  vec3 foot = vec3(s.x + out_.x, 0.0, s.y + out_.y);
  vec2 to = normalize(cameraPosition.xz - foot.xz);
  vP = foot + vec3(-to.y, 0.0, to.x) * (uv.x - 0.5) * wide * (0.55 + 0.6 * uv.y) + vec3(0.0, uv.y * high, 0.0);
  vOwn = vec4(uv, aJet.w, high);
  vAge = s.w > 0.0 ? t : 99.0;
  gl_Position = vAge < 14.0 ? projectionMatrix * viewMatrix * vec4(vP, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}
`;
const PLUME_FRAG = /* glsl */ `
${AIR}
${WATER_LIGHT}
varying vec3 vP;
varying vec4 vOwn;
varying float vAge;
void main() {
  float y = vOwn.y * vOwn.w;
  // Its water is thrown past the eye fast at first, and slows as it hangs.
  vec2 q = vec2((vOwn.x - 0.5) * 2.4 + vOwn.z * 17.0, y * 0.035 - 1.1 * vAge + 0.055 * vAge * vAge);
  float n = fbm2(q * 1.3 + 0.35 * fbm2(q * 3.1)) * 0.65 + 0.35 * noise2(vec2(q.x * 9.0, q.y * 1.7));
  float side = 1.0 - pow(abs(vOwn.x - 0.5) * 2.0, 2.0);
  float top = 1.0 - smoothstep(0.55, 1.0, vOwn.y + 0.35 * (n - 0.5));
  float k = smoothstep(0.34, 0.66, n + 0.2 * side - 0.1) * side * top * (1.0 - smoothstep(4.0, 14.0, vAge)) * smoothstep(0.0, 0.25, vAge) * 0.95;
  if (k < 0.004) discard;
  gl_FragColor = vec4(hazeTo(waterLight(vP, normalize(vP - cameraPosition)), cameraPosition, vP) * k, k);
}
`;

/** The plume where a blade goes into the sea. */
export class Plume {
  readonly mesh: Mesh;
  private readonly at = Array.from({ length: SPLASHES }, () => new Vector4(0, 0, 99, 0));

  constructor(shared: Shared) {
    const quad = new PlaneGeometry(1, 1);
    const random = rng(5);
    const g = new InstancedBufferGeometry();
    g.index = quad.index;
    g.setAttribute('position', quad.getAttribute('position'));
    g.setAttribute('uv', quad.getAttribute('uv'));
    g.setAttribute('aJet', new InstancedBufferAttribute(Float32Array.from({ length: SPLASHES * JETS * 4 }, (_, i) => [Math.floor(i / 4 / JETS), Math.sqrt(random()), random() * 2 * Math.PI, random()][i % 4]!), 4));
    g.instanceCount = SPLASHES * JETS;
    this.mesh = new Mesh(g, new ShaderMaterial({ uniforms: { ...shared, uSplash: { value: this.at } }, vertexShader: PLUME_VERT, fragmentShader: PLUME_FRAG, transparent: true, depthWrite: false, side: DoubleSide, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 13;
  }

  update(splashes: readonly { at: { x: number; z: number }; age: number; size: number }[]): void {
    this.at.forEach((v, i) => {
      const p = splashes[splashes.length - 1 - i];
      if (p) v.set(p.at.x, p.at.z, p.age, p.size);
      else v.set(0, 0, 99, 0);
    });
    this.mesh.visible = splashes.length > 0;
  }
}
