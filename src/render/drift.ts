import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, Points, ShaderMaterial, Vector4 } from 'three';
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
const TRAIL = 24, DROPS = 8, KEEPS = 30;
const SPRAY_END = MOTES + TRAIL * DROPS;
const SPARKS = 192;
const VERT = /* glsl */ `
uniform float uClock, uPxPerRad, uLift, uWind, uLight, uLevel, uHead;
uniform vec3 uTint;
uniform vec4 uAnswer;
uniform vec4 uKeel[${TRAIL}];
varying vec3 vLight;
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
    vec2 side = vec2(-sin(h.z), cos(h.z)) * (seed.y < 0.5 ? -1.0 : 1.0);
    vec2 xz = h.xy + side * (0.48 + t * (2.6 + 2.1 * seed.z));
    p = vec3(xz.x, uLevel + 0.09 + t * (1.0 - t) * (0.6 + 3.8 * fract(seed.y * 2.0) * h.w), xz.y);
    vLight = vec3(0.55, 0.69, 0.7) * h.w * (1.0 - t) * smoothstep(0.0, 0.06, t);
    size = 0.05 + 0.16 * seed.z;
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
  const tint = new Color(colour);
  const answer = new Vector4(0, 0, 0, -4);
  const keel = Array.from({ length: TRAIL }, () => new Vector4(0, 0, 0, 0));
  const clock = { value: 0 }, light = { value: 0 }, head = { value: 0 };
  const material = new ShaderMaterial({
    uniforms: {
      ...pipeline.shared, uClock: clock, uHead: head, uTint: { value: tint }, uLight: light,
      uLevel: { value: plan.waterline ?? 0 }, uWind: { value: wind }, uLift: { value: rise }, uAnswer: { value: answer }, uKeel: { value: keel },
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
  geometry.setAttribute('position', new BufferAttribute(Float32Array.from({ length: (SPRAY_END + SPARKS) * 3 }, (_, i) => hash2(i, 76)), 3));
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
      const spray = v.mode === 'skim' && v.touch.medium === 'water' ? smoothstep(4, 22, Math.hypot(v.vel.x, v.vel.z)) : 0;
      keel[sample % TRAIL]!.set(v.at.x, v.at.z, Math.atan2(v.lie.fwd.z, v.lie.fwd.x), spray);
    }
    for (const e of state.events) if (e.kind === 'latched') {
      const p = earAt(state, earIndex(plan).get(e.ear)!);
      answer.set(p.x, p.y, p.z, time);
    }
    geometry.setDrawRange(0, time - answer.w < 3.6 ? SPRAY_END + SPARKS : SPRAY_END);
  };
}
