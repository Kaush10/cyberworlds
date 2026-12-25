import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, Points, ShaderMaterial } from 'three';
import { len, v3, type Vec3 } from '../sim/world/space';
import { ALOFT } from './optics';
import type { Pipeline } from './pipeline';

/** One small light: where it hangs, how wide it is, the company it keeps, and how far from that company's heart. */
export type Lantern = readonly [x: number, y: number, z: number, size: number, company: number, away: number];

/**
 * Many small lights that kindle outward from the hearts of a few companies, in one draw. Each sways a little in the air
 * for ever and breathes at its own slow pace, or goes the way it is sent, `speed` metres a second, and begins again. One
 * finer than a few pixels grows dim instead of small, so none twinkles.
 */
export function lanterns(pipeline: Pipeline, all: readonly Lantern[], look: { tint: string; far: number; sway: number; goes?: { by: Vec3; speed: number } }): (spread: readonly number[]) => void {
  const companies = 1 + Math.max(...all.map((l) => l[4]));
  const { by, speed } = look.goes ?? { by: v3(), speed: 0 };
  const uSpread = { value: new Float32Array(companies) };
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(all.flatMap((l) => l.slice(0, 3))), 3));
  geometry.setAttribute('aKeeps', new BufferAttribute(new Float32Array(all.flatMap((l) => l.slice(3))), 3));
  const points = new Points(geometry, new ShaderMaterial({
    uniforms: { ...pipeline.shared, uSpread, uTint: { value: new Color(look.tint) } },
    vertexShader: /* glsl */ `
      uniform float uTime, uPxPerRad;
      uniform float uSpread[${companies}];
      attribute vec3 aKeeps;
      varying float vLight;
      void main() {
        float own = float(gl_VertexID) * 2.399;
        float lit = smoothstep(0.0, 24.0, uSpread[int(aKeeps.y)] - aKeeps.z);
        vec3 p = position + ${look.sway.toFixed(1)} * vec3(sin(uTime * 0.31 + own), 0.6 * sin(uTime * 0.43 + own * 1.7) + lit - 1.0, cos(uTime * 0.27 + own));
        float gone = fract(own * 0.618 + uTime * ${(speed / (len(by) || 1)).toFixed(6)});
        p += gone * vec3(${by.x.toFixed(1)}, ${by.y.toFixed(1)}, ${by.z.toFixed(1)});
        lit *= min(1.0, 8.0 * min(gone, 1.0 - gone) + ${speed ? '0.0' : '1.0'});
        float d = distance(cameraPosition, p), size = aKeeps.x * uPxPerRad / max(d, 1.0), drawn = clamp(size, 2.5, 40.0);
        vLight = lit * exp(-d / ${look.far.toFixed(1)}) * smoothstep(4.0, 16.0, d) * min(size * size / (drawn * drawn), 1.0) * (0.72 + 0.28 * sin(uTime * 0.8 + own * 3.1));
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        gl_PointSize = drawn;
        if (lit <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${ALOFT}
      uniform vec3 uTint;
      varying float vLight;
      void main() {
        if (hidden()) discard;
        float r = length(gl_PointCoord * 2.0 - 1.0), halo = max(1.0 - r, 0.0);
        gl_FragColor = vec4(mix(uTint, vec3(1.0), 0.6 * (1.0 - smoothstep(0.0, 0.35, r))) * (halo * halo * 0.55 + 2.4 * (1.0 - smoothstep(0.1, 0.34, r))) * vLight, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: AdditiveBlending,
  }));
  points.frustumCulled = false;
  pipeline.aloft.add(points);
  return (spread) => uSpread.value.set(spread);
}
