import { BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial } from 'three';
import type { Shared } from '../../render/matter';
import { AIR } from '../../render/optics';
import { type Forge, FORGE } from './matter';
import { polar, R_, Z_ } from './plan';
import type { WorldInfo } from './shape';

/** The quench water's way down the bowl: at which bearings, and how wide each stream is, metres. None under the housings or before the tally. */
const STREAMS = [[14, 104], [37, 72], [61, 110], [123, 100], [147, 76], [168, 120], [193, 88], [237, 104], [299, 84], [322, 124], [341, 76]] as const;
/** Steps down each drop, and how far out from its lip the water lands. */
const STEPS = 6, OUT = 15;

const VERT = /* glsl */ `
uniform float uReflect, uPlane;
attribute vec3 aRun;     // metres to its side, metres it has come, and how far down its drop it is: under 0 on a tread
attribute float aWide;
varying vec3 vP, vRun;
varying float vWide;
void main() {
  vP = position;
  vRun = aRun;
  vWide = aWide;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
  if (uReflect > 0.5) vP.y = 2.0 * uPlane - vP.y;
}
`;
const FRAG = /* glsl */ `
${AIR}
${FORGE}
uniform float uPxPerRad, uDay;
varying vec3 vP, vRun;
varying float vWide;
void main() {
  float px = distance(cameraPosition, vP) / uPxPerRad, down = max(vRun.z, 0.0), t = uTime * mix(16.0, 34.0, down);
  // Threads of it, each faster than the next, that part as they fall and come together as they land. Too fine to be told apart, they are one sheet.
  float a = mix(noise2(vec2(vRun.x / 9.0, (vRun.y - t) / 70.0)), 0.5, smoothstep(2.5, 9.0, px)), b = mix(noise2(vec2(vRun.x / 2.6 + 9.0, (vRun.y - t * 1.35) / 26.0)), 0.5, smoothstep(0.7, 2.6, px));
  float torn = a * 0.62 + b * 0.38, side = 1.0 - pow(abs(vRun.x) * 2.0 / vWide, 2.0);
  float body = (1.0 - smoothstep(0.30, 0.62, abs(torn - 0.5) * 2.0 * (0.4 + down) + 0.45 * (1.0 - side))) * smoothstep(0.0, 0.7, side) * (vRun.z < 0.0 ? 0.3 : 0.8);
  vec3 to = normalize(vP - cameraPosition);
  // Against the light it burns gold all through. In the dark it has the kilns' red from below, while they work.
  float vis = max(uSunCol.r, 0.0) > 0.0 ? shadowVis(vP) : 0.0;
  vec3 light = uAmb * mix(3.4, 1.3, uDay) + uSkyLit * mix(0.42, 0.13, uDay) * clearOfBall(vP) + uSunCol * vis * (0.16 + 0.75 * pow(max(dot(to, uSunDir), 0.0), 5.0));
  light += vec3(1.0, 0.36, 0.10) * 0.10 * uWork * exp(-vP.y / 420.0);
  vec3 c = mix(vec3(0.40, 0.50, 0.54), vec3(0.92, 0.95, 0.96), smoothstep(0.35, 0.65, torn) * 0.6 + 0.4 * down) * light;
  gl_FragColor = vec4(hazeTo(c, cameraPosition, vP), 1.0) * body * 0.9;
}
`;

/** Water that has cooled the kilns, going down the terraces to the pool under the ball. */
export function cascades(shared: Shared, forge: Forge): Mesh {
  const at: number[] = [], run: number[] = [], wide: number[] = [], index: number[] = [];
  for (const [bearing, width] of STREAMS) {
    let come = 0, was: readonly [number, number] | undefined;
    const row = (r: number, y: number, fallen: number) => {
      if (was) come += Math.hypot(r - was[0], y - was[1]);
      const j = at.length / 3, w = width * (fallen < 0 ? 0.9 : 1 + 0.16 * fallen);
      for (const s of [-0.5, 0, 0.5]) {
        const { x, z } = polar(r, bearing + (s * w) / r * (180 / Math.PI), 0);
        at.push(x, y, z);
        run.push(s * w, come, fallen);
        wide.push(w);
      }
      if (was) for (const k of [0, 1]) index.push(j - 3 + k, j - 2 + k, j + k, j + k, j - 2 + k, j + 1 + k);
      was = [r, y];
    };
    for (let k = R_.length - 1; k >= 0; k--) {
      const top = Z_[k]!, foot = k ? Z_[k - 1]! : 0;
      row(k < R_.length - 1 ? R_[k + 1]! - OUT : R_[k]! + 46, top + 1.4, -1);
      row(R_[k]! + 2, top + 1.4, -1);
      for (let i = 0; i <= STEPS; i++) row(R_[k]! - 1 - (OUT - 1) * Math.sqrt(i / STEPS), top + 1.4 - (top - foot) * (i / STEPS), i / STEPS);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
  g.setAttribute('aRun', new BufferAttribute(new Float32Array(run), 3));
  g.setAttribute('aWide', new BufferAttribute(new Float32Array(wide), 1));
  g.setIndex(index);
  const mesh = new Mesh(g, new ShaderMaterial({ uniforms: { ...shared, ...forge }, vertexShader: VERT, fragmentShader: FRAG, side: DoubleSide, transparent: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, depthWrite: false }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 24;
  return mesh;
}

/** The mist that hangs where the water lands: over the pool, and under its highest drops. */
export const spray: WorldInfo['steam'] = STREAMS.flatMap(([bearing, width]) => ([[0, 3.4, 190, 0.6], [4, 2.6, 150, 0.42], [8, 2.4, 130, 0.36]] as const).map(([k, w, h, thick]) => {
  const { x, z } = polar(R_[k]! - 34, bearing, 0);
  return { set: 'bowl', at: [x, (k ? Z_[k - 1]! : 0) + h * 0.32, z], w: width * w, h, k: thick, warm: 0 };
}));
