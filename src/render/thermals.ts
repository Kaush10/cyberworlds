import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, Mesh, ShaderMaterial, Vector4 } from 'three';
import { hash2 } from '../sim/math';
import { stands } from '../sim/world/thermal';
import type { Thermal, WorldPlan, WorldState } from '../sim/world/types';
import { PLUMAGE, WHO } from './company';
import { flock } from './flock';
import { PATH } from './matter';
import { AIR, ALOFT } from './optics';
import type { Pipeline } from './pipeline';

/** What the warm air carries up in each world, and how much of its own light that has: dust, pollen, ice, steam, salt, embers. */
const CARRIES: Record<string, readonly [string, number]> = {
  meridian: ['#ffe0aa', 0.3],
  canopy: ['#ffe07a', 0.55],
  zenith: ['#fff0d6', 0.2],
  archive: ['#cfdcf2', 0.12],
  mountain: ['#ffd6ec', 0.16],
  helios: ['#ff7a30', 0.85],
};
/** Threads in each column, and the joints of one. */
const THREADS = 34, JOINTS = 13;

/** What marks a column from far off: birds that have found it, going round in it without a beat, one company over another. */
function circling(pipeline: Pipeline, { at: { x, y, z }, radius, high }: Thermal, id: string) {
  const { kind, ink } = WHO[id]!, span = Math.min(9, Math.max(1.4, high / 120));
  const ways = [0.34, 0.66].map((k, i) => ({ x, z, y: high * k, round: radius * (0.42 + 0.2 * i), speed: 11, span, count: 5 + 2 * i, woken: true }));
  const { mesh, wake } = flock(pipeline.shared, ways, kind, `${AIR}${PATH}${PLUMAGE}`, `airPath(plumage(vec3(${new Color(ink).toArray()}), n), vP)`);
  pipeline.mirror.add(mesh);
  return (stood: number, lift: number) => {
    wake(stood);
    mesh.visible = stood > 0;
    mesh.position.y = y + lift;
  };
}

/**
 * The columns of warm air: birds that go round in them, and threads that wind up them, every third a spark, the rest long
 * and faint. Where a thread is follows from the time alone, so the page only says how far each column has stood up.
 */
export function thermals(pipeline: Pipeline, { id, thermals: all }: WorldPlan): (state: WorldState) => void {
  if (!all) return () => {};
  const [tint, glows] = CARRIES[id]!;
  const at: number[] = [], own: number[] = [], index: number[] = [];
  all.forEach((_, column) => {
    for (let i = 0; i < THREADS; i++) for (let k = 0; k < JOINTS; k++) for (const side of [-1, 1]) {
      const j = at.length / 3;
      at.push(k / (JOINTS - 1), side, column);
      own.push(hash2(i, 81 + column), hash2(i, 91 + column), hash2(i, 101 + column), i % 3 ? 0.7 : 0.07);
      if (k && side > 0) index.push(j - 3, j - 2, j - 1, j - 1, j - 2, j);
    }
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
  geometry.setAttribute('aOwn', new BufferAttribute(new Float32Array(own), 4));
  geometry.setIndex(index);
  const uStood = { value: new Float32Array(all.length) }, uLift = { value: 0 };
  const mesh = new Mesh(geometry, new ShaderMaterial({
    uniforms: {
      ...pipeline.shared, uStood, uLift, uTint: { value: new Color(tint) }, uGlows: { value: glows },
      uFoot: { value: all.map(({ at: p, radius }) => new Vector4(p.x, p.y, p.z, radius)) }, uHigh: { value: all.map((t) => t.high) }, uRises: { value: all.map((t) => t.rises) },
    },
    vertexShader: /* glsl */ `
      uniform float uTime, uPxPerRad, uLift;
      uniform vec4 uFoot[${all.length}];
      uniform float uHigh[${all.length}], uRises[${all.length}], uStood[${all.length}];
      attribute vec4 aOwn;
      varying float vAcross, vLight;
      vec3 wound(vec4 foot, float high, float climbed, float along) {
        // It widens as it goes up, and turns the slower the further out it is.
        float r = foot.w * (0.2 + 0.66 * aOwn.y) * (0.72 + 0.4 * climbed);
        float a = 6.2832 * aOwn.x + uTime * (0.1 + 5.0 / r) + 1.5 * along;
        return foot.xyz + vec3(cos(a) * r, uLift + high * climbed, sin(a) * r);
      }
      void main() {
        int c = int(position.z);
        vec4 foot = uFoot[c];
        float high = uHigh[c], stood = uStood[c];
        float along = (position.x - 0.5) * aOwn.w;
        float climbed = fract(aOwn.z + uTime * uRises[c] * 0.55 / high) + along * 0.07;
        vec3 p = wound(foot, high, climbed, along), q = wound(foot, high, climbed + 0.0028, along + 0.04);
        float d = distance(cameraPosition, p);
        vec3 across = cross(q - p, cameraPosition - p);
        // One finer than a pixel or so grows dim instead of thin, so none shimmers.
        float size = aOwn.w < 0.5 ? 0.6 : 0.42, drawn = max(size, 1.5 * d / uPxPerRad);
        p += across / max(length(across), 1e-4) * 0.5 * drawn * position.y;
        vAcross = position.y;
        vLight = smoothstep(0.0, 0.14, climbed) * (1.0 - smoothstep(0.7, 1.0, climbed)) * smoothstep(climbed, climbed + 0.2, stood * 1.2)
          * sin(3.1416 * position.x) * (aOwn.w < 0.5 ? 1.0 : 0.42) * sqrt(size / drawn) * smoothstep(8.0, 40.0, d) * exp(-d / (foot.w * 26.0));
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        if (stood <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${ALOFT}
      uniform vec3 uTint, uAmb, uSunCol;
      uniform float uGlows;
      varying float vAcross, vLight;
      void main() {
        if (hidden()) discard;
        float f = 1.0 - vAcross * vAcross;
        gl_FragColor = vec4(uTint * (uGlows + uAmb * 0.55 + min(uSunCol, 3.0) * 0.2), f * f * vLight);
      }`,
    transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  pipeline.aloft.add(mesh);
  const birds = all.map((t) => circling(pipeline, t, id));
  return (state) => {
    uLift.value = pipeline.lift;
    for (let i = 0; i < all.length; i++) birds[i]!((uStood.value[i] = stands(all[i]!, state)), pipeline.lift);
  };
}
