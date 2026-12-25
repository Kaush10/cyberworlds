import { DoubleSide, InstancedBufferAttribute, type IUniform, Mesh, ShaderMaterial } from 'three';
import { rng } from '../sim/world/space';
import { STROKE, type Wings, wings } from './wings';

/** One company on the wing: the middle and height of its round, how wide the round is, metres a second, wingspan, how many. */
export interface Way {
  x: number;
  z: number;
  y: number;
  round: number;
  speed: number;
  span: number;
  count: number;
  /** They rise only when the world has woken. */
  woken?: boolean;
}

/**
 * Wings a long way off. Where each one is follows from the time alone and is worked out on the card, so a sky full of
 * them costs the page nothing. `shade` says what colour reaches the eye: it sees vP, where the wing is, and n, its face.
 */
export function flock(uniforms: Record<string, IUniform>, ways: readonly Way[], kind: Wings, head: string, shade: string): { mesh: Mesh; wake: (risen: number) => void } {
  const g = wings(kind, 2);
  const random = rng(15), round: number[] = [], flies: number[] = [];
  for (const { x, z, y, round: r, speed, span, count, woken } of ways) for (let i = 0; i < count; i++) {
    // A loose wedge, never quite even.
    round.push(x, y, z, r + span * ((i % 2 ? 1 : -1) * i * 0.48 + random()));
    flies.push(x * 0.01 - (span * (i * 0.79 + random())) / r, speed / r, span * (0.8 + random() * 0.4), woken ? 0.6 * random() : -1);
  }
  g.setAttribute('aRound', new InstancedBufferAttribute(new Float32Array(round), 4));
  g.setAttribute('aFlies', new InstancedBufferAttribute(new Float32Array(flies), 4));
  g.instanceCount = round.length / 4;
  const uRisen = { value: 0 };
  const mesh = new Mesh(g, new ShaderMaterial({
    uniforms: { ...uniforms, uRisen }, side: DoubleSide,
    vertexShader: /* glsl */ `
      uniform float uTime, uRisen, uReflect, uPlane;
      attribute vec4 aRound, aFlies;
      varying vec3 vP, vN, vMirror;
      varying vec2 vUv;
      void main() {
        float a = aFlies.x + aFlies.y * uTime;
        float wave = sin(2.3 * a + aFlies.x + uTime * 0.46), tilt = 0.17 * wave;
        float up = aFlies.w < 0.0 ? 1.0 : smoothstep(aFlies.w, aFlies.w + 0.4, uRisen);
        float stroke = uTime * ${STROKE[kind].rate.toFixed(1)} + float(gl_InstanceID);
        vec3 p = position;
        p.y += abs(p.x) * sin(stroke - 4.0 * abs(p.x)) * ${STROKE[kind].deep};
        p.xy = mat2(cos(tilt), sin(tilt), -sin(tilt), cos(tilt)) * p.xy;
        p = vec3(-cos(a) * p.x + sin(a) * p.z, p.y, -sin(a) * p.x - cos(a) * p.z) * aFlies.z * up;
        vec3 w = p + vec3(aRound.x + aRound.w * cos(a), aRound.y * (1.0 + 0.18 * wave) * (0.35 + 0.65 * up), aRound.z + aRound.w * sin(a));
        vMirror = vP = (modelMatrix * vec4(w, 1.0)).xyz;
        vN = vec3(0.0, 1.0, 0.0);
        vUv = vec2(0.0);
        if (uReflect > 0.5) vP.y = 2.0 * uPlane - vP.y;
        gl_Position = projectionMatrix * viewMatrix * vec4(vMirror, 1.0);
      }`,
    fragmentShader: `${head}\nvoid main() { vec3 n = normalize(cross(dFdx(vP), dFdy(vP))); gl_FragColor = vec4(${shade}, 1.0); }`,
  }));
  mesh.frustumCulled = false;
  return { mesh, wake: (risen) => void (uRisen.value = risen) };
}
