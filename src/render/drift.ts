import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, Points, ShaderMaterial, Vector2, Vector4 } from 'three';
import { hash2, smoothstep } from '../sim/math';
import { earAt, earIndex } from '../sim/world/signal';
import type { WorldPlan, WorldState } from '../sim/world/types';
import { ALOFT } from './optics';
import type { Pipeline } from './pipeline';

// Colour, horizontal drift and rise in metres per second. Ash lifts on the forge draught.
const AIR: Record<string, readonly [string, number, number]> = {
  meridian: ['#ffddaa', 1.3, -0.3],
  canopy: ['#ffed89', 0.5, 0.24],
  zenith: ['#fff3dc', 6, -1],
  archive: ['#d8dffe', 9, -2],
  mountain: ['#ffe6f3', 1.7, -0.5],
  helios: ['#ff8735', 1, 3.4],
  continuum: ['#ffe0b2', 0.7, 0.4],
};

const MOTES = 768;
/** The hull's place is kept so many times a second for its wake. */
const TRAIL = 24, DROPS = 28, KEEPS = 30;
const SPRAY_END = MOTES + TRAIL * DROPS;
/** Drops of the crown that a wing coming down on water throws up, and how long they are in the air, seconds. */
const CROWN = 160, FALLS = 1.5;
const CROWN_END = SPRAY_END + CROWN;
const SPARKS = 192;
const VERT = /* glsl */ `
uniform float uClock, uPxPerRad, uLift, uWind, uLight, uLevel, uHead;
uniform vec3 uTint;
uniform vec4 uAnswer;
uniform vec4 uKeel[${TRAIL}];
uniform float uHeel[${TRAIL}];
uniform vec4 uCrown;      // x, z, when, how hard
uniform vec2 uCrownGoes;
uniform vec3 uAmb, uSunCol, uSunDir;
varying vec3 vLight;
/** Torn water: white in the light of all the sky, and bright where the sun stands behind it. */
vec3 torn(vec3 p) {
  float behind = pow(max(dot(normalize(p - cameraPosition), uSunDir), 0.0), 5.0);
  return vec3(0.03, 0.045, 0.05) + uAmb * 0.95 + min(uSunCol, 3.0) * (0.12 + 0.5 * behind);
}
void main() {
  vec3 seed = position;
  vec3 p;
  float size;
  if (gl_VertexID < ${MOTES}) {
    float beat = uClock * (0.45 + seed.z) + 71.0 * seed.y;
    vec3 air = seed * 128.0 + vec3(uWind, uLift, -0.3) * uClock * (0.55 + seed.x);
    air += vec3(sin(beat), cos(beat * 0.7), sin(beat * 0.6)) * 0.7;
    vec3 offset = mod(air - cameraPosition + 64.0, 128.0) - 64.0;
    float d = length(offset);
    p = cameraPosition + offset;
    float fade = smoothstep(3.0, 14.0, d) * (1.0 - smoothstep(40.0, 64.0, d));
    vLight = uTint * fade * uLight * (0.17 + 0.83 * pow(max(0.5 + 0.5 * sin(beat), 0.0), 4.0));
    size = 0.05 + seed.y * 0.14;
  } else if (gl_VertexID < ${SPRAY_END}) {
    // Two torn ribbons of spray. Each drop stays where the hull shed it, and ages by the clock, never by the sample.
    int i = (gl_VertexID - ${MOTES}) / ${DROPS};
    vec4 h = uKeel[i];
    float shed = uHead - mod(uHead - float(i), ${TRAIL}.0) + seed.x;
    float t = clamp((uClock * ${KEEPS}.0 - shed) / ${TRAIL - 2}.0, 0.0, 1.0);
    float hand = seed.y < 0.5 ? -1.0 : 1.0;
    // The wing it leans away from throws the more.
    float throws = h.w * clamp(1.0 + 1.5 * uHeel[i] * hand, 0.25, 2.4);
    vec2 side = vec2(-sin(h.z), cos(h.z)) * hand;
    float high = fract(seed.y * 2.0);
    vec2 xz = h.xy + side * (0.48 + t * (1.8 + 1.7 * seed.z) * (0.7 + 0.7 * throws));
    p = vec3(xz.x, uLevel + 0.09 + t * (1.0 - t) * (0.5 + 4.6 * high * high * throws), xz.y);
    vLight = torn(p) * throws * (1.0 - t) * (1.0 - t) * smoothstep(0.0, 0.05, t);
    size = 0.035 + 0.1 * seed.z * seed.z * seed.z + 0.06 * t;
  } else if (gl_VertexID < ${CROWN_END}) {
    float age = max(uClock - uCrown.z, 0.0), a = seed.x * 6.2832;
    float up = (2.2 + 6.4 * seed.y * seed.y) * uCrown.w, out_ = (2.4 + 3.6 * seed.z) * (0.5 + 0.7 * uCrown.w);
    float y = 0.1 + up * age - 4.9 * age * age;
    vec2 xz = uCrown.xy + uCrownGoes * (1.0 - exp(-1.6 * age)) * 0.36 + vec2(cos(a), sin(a)) * (0.9 + out_ * age);
    p = vec3(xz.x, uLevel + max(y, 0.0), xz.y);
    vLight = torn(p) * uCrown.w * smoothstep(0.0, 0.05, age) * step(0.0, y) * (1.0 - smoothstep(0.7, ${FALLS.toFixed(1)}, age));
    size = 0.06 + 0.17 * fract(seed.z * 7.0);
  } else {
    float age = clamp((uClock - uAnswer.w) / 3.6, 0.0, 1.0);
    float angle = seed.x * 6.283185 + age * (seed.y - 0.5);
    float r = 5.0 + (1.0 - pow(1.0 - age, 3.0)) * (12.0 + 24.0 * seed.z);
    p = uAnswer.xyz + vec3(cos(angle) * r, age * (45.0 * seed.y - 9.0), sin(angle) * r);
    vLight = mix(uTint, vec3(1.0, 0.66, 0.24), 0.5) * 1.6 * smoothstep(0.0, 0.12, age) * (1.0 - age);
    size = 0.16 + seed.x * 0.34;
  }
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  gl_PointSize = clamp(size * uPxPerRad / max(1.0, gl_Position.w), 1.0, 13.0);
}
`;

/** A single point draw. Only the keel samples and the origin of a response come from the simulation. */
export function drift(pipeline: Pipeline, plan: WorldPlan) {
  const [colour, wind, rise] = AIR[plan.id]!;
  const level = plan.waterline ?? 0;
  const tint = new Color(colour);
  const answer = new Vector4(0, 0, 0, -4);
  const keel = Array.from({ length: TRAIL }, () => new Vector4(0, 0, 0, 0));
  const heel = new Float32Array(TRAIL);
  const crown = new Vector4(0, 0, -FALLS, 0), goes = new Vector2();
  const clock = { value: 0 }, light = { value: 0 }, head = { value: 0 };
  const material = new ShaderMaterial({
    uniforms: {
      ...pipeline.shared, uClock: clock, uHead: head, uTint: { value: tint }, uLight: light,
      uLevel: { value: level }, uWind: { value: wind }, uLift: { value: rise }, uAnswer: { value: answer }, uKeel: { value: keel }, uHeel: { value: heel }, uCrown: { value: crown }, uCrownGoes: { value: goes },
    },
    vertexShader: VERT,
    fragmentShader: /* glsl */ `
      ${ALOFT}
      varying vec3 vLight;
      void main() {
        if (hidden()) discard;
        vec2 d = gl_PointCoord * 2.0 - 1.0;
        float f = max(0.0, 1.0 - dot(d, d));
        gl_FragColor = vec4(vLight, f * f * f);
      }`,
    transparent: true, depthWrite: false, blending: AdditiveBlending,
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(Float32Array.from({ length: (CROWN_END + SPARKS) * 3 }, (_, i) => hash2(i, 76)), 3));
  const cloud = new Points(geometry, material);
  cloud.frustumCulled = false;
  cloud.renderOrder = 4;
  pipeline.aloft.add(cloud);
  return (state: WorldState) => {
    const { time, story, voyager: v } = state;
    clock.value = time;
    const dawn = story.act === 'after' ? smoothstep(0, 5, story.since) : 0;
    light.value = plan.id === 'helios' ? 1.35 - dawn : 0.38 + 0.52 * dawn;
    const sample = Math.floor(time * KEEPS);
    if (sample !== head.value) {
      head.value = sample;
      const speed = Math.hypot(v.vel.x, v.vel.z), i = sample % TRAIL;
      // On the water it tears it, the more the faster; low over it, only its wash does.
      const torn = v.mode === 'skim' && v.touch.medium === 'water' ? smoothstep(4, 22, speed) * (0.8 + 0.7 * smoothstep(28, 70, speed)) : 0;
      const wash = v.mode === 'lift' ? 0.4 * smoothstep(30, 70, speed) * (1 - smoothstep(3, 10, v.at.y - level)) : 0;
      keel[i]!.set(v.at.x, v.at.z, Math.atan2(v.lie.fwd.z, v.lie.fwd.x), Math.max(torn, wash));
      heel[i] = v.body.roll.value;
    }
    for (const e of state.events) {
      if (e.kind === 'latched') {
        const p = earAt(state, earIndex(plan).get(e.ear)!);
        answer.set(p.x, p.y, p.z, time);
      } else if (e.kind === 'touch' && e.medium === 'water') {
        crown.set(v.at.x, v.at.z, time, 0.5 + 0.8 * e.amount);
        goes.set(v.vel.x, v.vel.z);
        pipeline.wake.drop(v.at.x, v.at.z, 2.4, 0.16 * e.amount);
      }
    }
    geometry.setDrawRange(0, time - answer.w < 3.6 ? CROWN_END + SPARKS : time - crown.z < FALLS ? CROWN_END : SPRAY_END);
  };
}
