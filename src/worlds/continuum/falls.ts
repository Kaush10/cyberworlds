import { BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial } from 'three';
import { PLACE, REALM, type Realm, SURFACE } from './air';
import type { Shape } from './shape';

const VERT = /* glsl */ `
${PLACE}
uniform float uReversed;
attribute vec4 aRun;      // metres from its head, across from -1 to 1, half its width, how steeply it falls
varying vec4 vRun;
void main() {
  vRun = aRun;
  place(position);
  // It lies on ground that is drawn more simply the farther off it is, so it is let stand a little before it.
  gl_Position.z *= mix(0.996, 1.004, uReversed);
}
`;
const FRAG = /* glsl */ `
${REALM}
${SURFACE}
varying vec4 vRun;
void main() {
  drown();
  float u = vRun.x, v = vRun.y, half_ = vRun.z, fall = smoothstep(0.12, 0.6, vRun.w);
  // Water that falls goes faster and tears; on the terraces it lies in a dark bed.
  float edge = texture(uHeights, vec2(u / 90.0, v * 0.05)).r - 0.5;
  vec2 q = vec2(v * half_ / 14.0, u / 70.0 - uTime * mix(0.02, 0.16, fall));
  float a = texture(uHeights, q).r * 0.6 + texture(uHeights, q * vec2(2.3, 2.1) + 0.37).b * 0.4;
  float body = 1.0 - smoothstep(0.30, 0.62, abs(v) + edge * 0.7);
  // It comes down in threads, that part and join.
  float thread = 0.5 + 0.5 * sin(v * 9.0 + 5.0 * texture(uHeights, vec2(u / 160.0, 0.3)).r + 9.0 * texture(uHeights, vec2(u / 47.0, 0.8)).r);
  float white = body * mix(0.16, 0.85, fall) * smoothstep(0.30, 0.66, a) * mix(0.35, 1.0, thread);
  float mist = fall * (1.0 - smoothstep(0.35, 1.0, abs(v))) * 0.10;
  float wet = (1.0 - smoothstep(0.55, 1.0, abs(v) + edge * 0.5)) * 0.62;
  vec3 n = normalize(vec3(0.0, 0.7, 0.0) + (cameraPosition - vP) / distance(cameraPosition, vP) * 0.6);
  vec3 light = skyLit(n) + uStarLit * max(dot(n, uStarWay), 0.0) + uSunCol * max(dot(n, uSunDir), 0.0) / PI;
  float cover = clamp(white + mist, 0.0, 1.0);
  float all = 1.0 - (1.0 - cover) * (1.0 - wet);
  vec3 col = airPath(vec3(0.72, 0.76, 0.78) * light) * cover + airPath(vec3(0.018, 0.019, 0.020) * light + 0.05 * softSky(vec2(bearing(vP - cameraPosition).x, 0.35))) * (all - cover);
  gl_FragColor = vec4(col, all);
}
`;

/** Streams that come down off the snow and fall from terrace to terrace. */
export function falls(realm: Realm, shape: Shape): Mesh {
  const at = shape.floats('streams.at');
  const ends = shape.read('streams.ends');
  const n = at.length / 6;
  const p = new Float32Array(n * 6);
  const run = new Float32Array(n * 8);
  const index: number[] = [];
  let from = 0;
  for (const end of ends) {
    for (let i = from; i < end; i++) {
      const [a, b] = [Math.max(from, i - 1) * 6, Math.min(end - 1, i + 1) * 6];
      const [dx, dy] = [at[b]! - at[a]!, at[b + 1]! - at[a + 1]!];
      const d = Math.hypot(dx, dy) || 1;
      const [x, y, z, u, w, fall] = at.subarray(i * 6, i * 6 + 6) as unknown as [number, number, number, number, number, number];
      for (const [k, s] of [-1, 1].entries()) {
        p.set([x - (dy / d) * w * 1.7 * s, z + 0.8, -(y + (dx / d) * w * 1.7 * s)], (i * 2 + k) * 3);
        run.set([u, s, w * 1.7, fall], (i * 2 + k) * 4);
      }
      if (i > from) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
    }
    from = end;
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(p, 3));
  g.setAttribute('aRun', new BufferAttribute(run, 4));
  g.setIndex(index);
  g.computeBoundingSphere();
  const mesh = new Mesh(g, new ShaderMaterial({ uniforms: realm, vertexShader: VERT, fragmentShader: FRAG, side: DoubleSide, transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor }));
  mesh.renderOrder = 2;
  return mesh;
}
