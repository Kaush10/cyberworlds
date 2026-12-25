import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, Mesh, ShaderMaterial, Vector4 } from 'three';
import { ALOFT } from '../render/optics';
import type { Pipeline } from '../render/pipeline';
import { clamp, smoothstep } from '../sim/math';
import { PLACES } from '../sim/shell';
import type { WorldState } from '../sim/world/types';

/** Places kept behind each wingtip, and how many are kept a second. */
const KEPT = 40, KEEPS = 30;
/** The tips in the body's own frame: right, up, back. */
const TIPS = (['portPetal', 'starboardPetal'] as const).map((p, i) => {
  const { at, size } = PLACES.flight[p];
  return [at[0] + (i ? 0.49 : -0.49) * size[0], at[1] + 0.42 * size[1], at[2] + 0.2 * size[2]] as const;
});

const VERT = /* glsl */ `
uniform vec4 uTip[${2 * KEPT}];
uniform vec4 uNow[2];
uniform float uHead, uAge;
varying vec2 vAt;
varying float vPower;
vec4 kept(int side, float back) {
  return back < 0.5 ? uNow[side] : uTip[side * ${KEPT} + int(mod(uHead + 1.0 - back, ${KEPT}.0))];
}
void main() {
  int side = int(position.z);
  float back = position.x;
  vec4 p = kept(side, back), q = kept(side, back < 0.5 ? 1.0 : back - 1.0);
  // Its age by the clock, not by the sample: nothing in it steps.
  float t = clamp((back - 1.0 + uAge) / ${KEPT - 2}.0, 0.0, 1.0) * step(0.5, back);
  vec3 along = back < 0.5 ? q.xyz - p.xyz : p.xyz - q.xyz;
  vec3 across = cross(along, cameraPosition - p.xyz);
  float d = distance(cameraPosition, p.xyz);
  // Where the eye is close it thins, so it never draws a bar across the view.
  float wide = (0.02 + 0.09 * t) * smoothstep(2.0, 12.0, d) + 0.0005 * d;
  p.xyz += across / max(length(across), 1e-4) * wide * position.y;
  vAt = vec2(t, position.y);
  vPower = p.w * smoothstep(5.0, 30.0, d);
  gl_Position = projectionMatrix * viewMatrix * vec4(p.xyz, 1.0);
}`;

/** Two threads of light drawn off the wingtips: long and bright when it is fast or leans hard into a turn, and nothing at rest. */
export function trail(pipeline: Pipeline, tint: Color): (state: WorldState) => void {
  const at: number[] = [], index: number[] = [];
  for (const side of [0, 1]) for (let k = 0; k < KEPT; k++) {
    const j = at.length / 3;
    at.push(k, -1, side, k, 1, side);
    if (k) index.push(j - 2, j - 1, j, j, j - 1, j + 1);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
  geometry.setIndex(index);
  const tips = Array.from({ length: 2 * KEPT }, () => new Vector4()), now = [new Vector4(), new Vector4()];
  const head = { value: -1 }, age = { value: 0 };
  const material = new ShaderMaterial({
    uniforms: { ...pipeline.shared, uTip: { value: tips }, uNow: { value: now }, uHead: head, uAge: age, uTint: { value: tint } },
    vertexShader: VERT,
    fragmentShader: /* glsl */ `
      ${ALOFT}
      uniform vec3 uTint, uAmb, uSunCol;
      varying vec2 vAt;
      varying float vPower;
      void main() {
        if (hidden()) discard;
        float a = (1.0 - vAt.y * vAt.y) * (1.0 - vAt.x) * (1.0 - vAt.x) * smoothstep(0.0, 0.05, vAt.x) * vPower;
        gl_FragColor = vec4(uTint * 0.1 + uAmb * 0.8 + uSunCol * 0.24, a);
      }`,
    transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
  });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  pipeline.aloft.add(mesh);
  return ({ time, voyager: { at: p, vel, lie: { fwd: f, up: u }, body, mode } }) => {
    const [rx, ry, rz] = [f.y * u.z - f.z * u.y, f.z * u.x - f.x * u.z, f.x * u.y - f.y * u.x];
    const speed = Math.hypot(vel.x, vel.y, vel.z);
    const pull = Math.hypot(body.ax, body.ay, body.az) / 40;
    const power = mode === 'adrift' ? 0 : 0.55 * smoothstep(14, 46, speed) * clamp(0.45 + pull + speed / 160, 0, 1) * clamp(body.glide.value, 0, 1);
    const sample = Math.floor(time * KEEPS);
    TIPS.forEach(([x, y, z], i) => {
      now[i]!.set(p.x + rx * x + u.x * y - f.x * z, p.y + pipeline.lift + ry * x + u.y * y - f.y * z, p.z + rz * x + u.z * y - f.z * z, power);
      if (sample !== head.value) tips[i * KEPT + (sample % KEPT)]!.copy(now[i]!);
    });
    head.value = sample;
    age.value = time * KEEPS - sample;
  };
}
