import { Color, DoubleSide, InstancedBufferAttribute, Mesh, ShaderMaterial, Vector4 } from 'three';
import { clamp, damp, smoothstep } from '../sim/math';
import type { WorldPlan, WorldState } from '../sim/world/types';
import { PATH } from './matter';
import { AIR } from './optics';
import type { Pipeline } from './pipeline';
import { MARKS, STROKE, type Wings, wings } from './wings';

/** Who comes along in each world: how many, metres across, what their wings give back, and how much they shine by themselves. */
export const WHO: Record<string, { kind: Wings; count: number; span: number; ink: string; shines: number }> = {
  meridian: { kind: 'bird', count: 7, span: 2.5, ink: '#b8a48c', shines: 0 },
  canopy: { kind: 'bird', count: 9, span: 1.3, ink: '#d8d29a', shines: 0.5 },
  zenith: { kind: 'ray', count: 5, span: 5, ink: '#8d8892', shines: 0 },
  archive: { kind: 'bird', count: 7, span: 2.6, ink: '#b9b4b0', shines: 0 },
  mountain: { kind: 'bird', count: 7, span: 3.2, ink: '#e08d92', shines: 0 },
  helios: { kind: 'bird', count: 5, span: 3.6, ink: '#c9b8a6', shines: 0.12 },
  continuum: { kind: 'bird', count: 6, span: 3.4, ink: '#8f93a8', shines: 1.5 },
};
/** What reaches the eye from a wing of that ink: thin, so some of the sun comes through it from behind. */
export const PLUMAGE = 'vec3 plumage(vec3 ink, vec3 n) { return ink * (uAmb * (0.8 + 0.4 * abs(n.y)) + uSunCol * (0.12 + 0.55 * abs(dot(n, uSunDir)))); }';
/** Places kept of the way the Voyager has come, and how many a second. */
const KEPT = 32, KEEPS = 20;
/** Seconds one takes to fall in, and how far along it is when the next one follows. */
const JOINS = 3.2, NEXT = 0.22;

/**
 * Those who fly with the Voyager once their world is awake. They keep to the way it has just come, each a little later than
 * the one before, so they lean into its turns after it; when it hangs still they wheel about it, and where stone is near
 * they scatter upward. Where each one is follows from a few kept places, on the card.
 */
export function company(pipeline: Pipeline, plan: WorldPlan, hues: readonly string[]): (state: WorldState, joined: number, dt: number) => void {
  const { kind, count, span, ink, shines } = WHO[plan.id]!;
  const geometry = wings(kind);
  const all = Array.from({ length: count }, (_, i) => new Color(hues[i % hues.length]).toArray());
  geometry.setAttribute('aHue', new InstancedBufferAttribute(new Float32Array(all.flat()), 3));
  geometry.instanceCount = count;
  const path = Array.from({ length: KEPT }, () => new Vector4());
  const uHead = { value: -1 }, uAge = { value: 0 }, here = new Float32Array(count), uFast = { value: 1 }, uRoom = { value: 0 };
  const mesh = new Mesh(geometry, new ShaderMaterial({
    uniforms: { ...pipeline.shared, uPath: { value: path }, uHead, uAge, uHere: { value: here }, uFast, uRoom, uInk: { value: new Color(ink) }, uShines: { value: shines } },
    side: DoubleSide,
    vertexShader: /* glsl */ `
      uniform float uTime, uReflect, uPlane, uHead, uAge, uFast, uRoom;
      uniform float uHere[${count}];
      uniform vec4 uPath[${KEPT}];
      attribute vec3 aHue, aLook;
      varying vec3 vP, vN, vMirror, vHue, vLook;
      varying vec2 vUv;
      vec4 path(float ago) {
        float n = uHead + uAge - ago * ${KEEPS}.0, i = floor(n);
        return mix(uPath[int(mod(i, ${KEPT}.0))], uPath[int(mod(i + 1.0, ${KEPT}.0))], n - i);
      }
      vec3 place(float ago, float away) {
        float i = float(gl_InstanceID), t = uTime - ago, own = i * 2.399;
        float side = mod(i, 2.0) * 2.0 - 1.0, rank = floor(i * 0.5);
        float lag = 0.2 + 0.06 * i;
        vec3 p = path(ago + lag).xyz, v = (p - path(ago + lag + 0.14).xyz) / 0.14;
        vec3 f = vec3(v.x, 0.0, v.z) / max(length(v.xz), 0.1), r = vec3(-f.z, 0.0, f.x);
        vec3 wedge = r * (side * (6.0 + 2.9 * rank) + 1.2 * sin(t * 0.61 + own)) + f * (4.5 - 3.4 * rank + 1.8 * sin(t * 0.37 + own * 1.7));
        wedge.y = 0.6 + 0.9 * rank + 1.1 * sin(t * 0.8 + own * 1.3);
        float wide = 13.0 + 2.2 * i, a = own + t * 12.0 / wide;
        vec3 wheel = vec3(cos(a) * wide, 3.0 + 1.1 * i + sin(t * 0.5 + own), sin(a) * wide);
        return p + v * lag + mix(wheel, wedge, uFast) + away * (r * side * 24.0 + vec3(0.0, 30.0, 0.0) - f * 46.0 * uFast);
      }
      void main() {
        float i = float(gl_InstanceID);
        float here = smoothstep(0.0, 1.0, uHere[gl_InstanceID]) * uRoom, away = 1.0 - here;
        vec3 at = place(0.0, away), way = at - place(0.07, away);
        vec3 f = way / max(length(way), 1e-3);
        vec3 r = normalize(cross(f, vec3(0.0, 1.0, 0.0)) + vec3(1e-4, 0.0, 0.0)), u = cross(r, f);
        // None comes between the eye and the Voyager.
        here *= smoothstep(4.0, 11.0, distance(at, cameraPosition));
        float bank = mix(-0.35, path(0.2 + 0.06 * i).w, uFast) + 0.09 * sin(uTime * 0.9 + i);
        vec3 right = r * cos(bank) + u * sin(bank), up = u * cos(bank) - r * sin(bank);
        float stroke = uTime * ${STROKE[kind].rate.toFixed(1)} + i * 1.9;
        vec3 p = position, n = normal;
        float out_ = abs(p.x), beat = stroke - 4.0 * out_, deep = ${STROKE[kind].deep};
        p.y += out_ * sin(beat) * deep;
        n.x -= sign(p.x) * (sin(beat) - 4.0 * out_ * cos(beat)) * deep * n.y;
        vec3 w = at + (right * p.x + up * p.y - f * p.z) * ${span.toFixed(1)} * smoothstep(0.0, 0.3, here) * (0.86 + 0.28 * fract(i * 0.618));
        vMirror = vP = (modelMatrix * vec4(w, 1.0)).xyz;
        vN = right * n.x + up * n.y - f * n.z;
        vUv = vec2(0.0);
        vHue = aHue;
        vLook = aLook;
        if (uReflect > 0.5) vP.y = 2.0 * uPlane - vP.y;
        gl_Position = projectionMatrix * viewMatrix * vec4(vMirror, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${AIR}
      ${PATH}
      uniform vec3 uInk;
      uniform float uShines;
      varying vec3 vHue, vLook;
      ${PLUMAGE}
      ${MARKS[kind]}
      void main() {
        vec3 lit = plumage(marked(uInk, vLook), normalize(vN));
        gl_FragColor = vec4(airPath(lit + vHue * uShines * (0.35 + 0.65 * vLook.x * vLook.x), vP), 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.visible = false;
  pipeline.mirror.add(mesh);
  return ({ time, voyager: { at, vel, body, mode } }, joined, dt) => {
    const sample = Math.floor(time * KEEPS), age = time * KEEPS - sample;
    if (sample !== uHead.value) {
      // Each place is put where the Voyager was on the very beat, whatever moment the step fell on.
      const late = age / KEEPS;
      const first = uHead.value < 0;
      for (let k = first ? 0 : KEPT - 1; k < KEPT; k++) path[(sample + 1 + k) % KEPT]!.set(at.x - vel.x * late, at.y - vel.y * late + pipeline.lift, at.z - vel.z * late, body.roll.value);
    }
    uHead.value = sample;
    uAge.value = age;
    mesh.visible = false;
    for (let i = 0; i < count; i++) {
      const comes = i < joined && (i === 0 || here[i - 1]! > NEXT);
      here[i] = clamp(here[i]! + (comes ? dt : -dt) / JOINS, 0, 1);
      mesh.visible ||= here[i]! > 0;
    }
    uFast.value = damp(uFast.value, smoothstep(9, 30, Math.hypot(vel.x, vel.z)), 1.1, dt);
    uRoom.value = damp(uRoom.value, mode === 'adrift' ? 1 : smoothstep(0.35, 0.9, body.room), 1.6, dt);
  };
}
