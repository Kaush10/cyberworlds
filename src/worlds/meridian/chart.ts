import { AdditiveBlending, CircleGeometry, DoubleSide, Mesh, ShaderMaterial } from 'three';
import { ALOFT } from '../../render/optics';
import type { Pipeline } from '../../render/pipeline';

/** Metres from the axle to the chart's rim, and how fast it is drawn outward. */
const RIM = 5200, DRAWS = 430;

/**
 * What the whole ring sends out: the star chart of its glass, laid in light on the sea all round it. The hours run out
 * from the axle, the heights go round it, the sun's own road lies off its middle, and all of it turns as slowly as the sky.
 */
export function chart(pipeline: Pipeline): (since: number) => void {
  const uFront = { value: 0 };
  const mesh = new Mesh(new CircleGeometry(RIM + 60, 128).rotateX(-Math.PI / 2), new ShaderMaterial({
    uniforms: { ...pipeline.shared, uFront },
    vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `
      ${ALOFT}
      uniform float uTime, uFront;
      varying vec3 vP;
      vec2 hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
      /** A line \`wide\` metres across at a distance d from its middle, where a pixel covers px: one finer than a pixel grows dim, not thin. */
      float line(float d, float wide, float px) {
        float drawn = max(wide, 1.3 * px);
        return (1.0 - smoothstep(0.5 * drawn - 0.5 * px, 0.5 * drawn + 0.5 * px, abs(d))) * wide / drawn;
      }
      /** How far x is from the nearest whole number of \`every\`. */
      float off(float x, float every) { return (fract(x / every + 0.5) - 0.5) * every; }
      void main() {
        if (hidden()) discard;
        // The swell carries it, so the lines are never quite still.
        vec2 p = vP.xz + 2.0 * vec2(sin(vP.z * 0.019 + uTime * 0.5), sin(vP.x * 0.023 - uTime * 0.43));
        float r = length(p), a = uTime * 0.004;
        p = mat2(cos(a), sin(a), -sin(a), cos(a)) * p;
        float turn = atan(p.y, p.x) * 57.29578, metres = r / 57.29578;   // degrees round, and metres to one of them
        float px = max(fwidth(r), 0.35 * length(fwidth(p)));
        float drawn = 1.0 - smoothstep(uFront - 420.0, uFront, r);
        float inside = step(r, ${RIM.toFixed(1)});
        float heights = line(off(r - 200.0, 1000.0), 12.0, px) + 0.35 * line(off(r - 200.0, 200.0), 3.0, px);
        float hours = line(off(turn, 15.0) * metres, 6.0, px) * smoothstep(1100.0, 1300.0, r) + 0.6 * line(off(turn, 45.0) * metres, 7.0, px) * smoothstep(160.0, 240.0, r);
        float scale = step(${(RIM - 200).toFixed(1)}, r) * line(off(turn, 1.0) * metres, 5.0, px) * step(r, ${(RIM - 120).toFixed(1)} + 60.0 * step(abs(off(turn, 5.0)), 0.5));
        vec2 road = p - vec2(860.0, 320.0);
        float sun = line(length(road) - 3100.0, 14.0, px) + 0.5 * line(length(road) - 3040.0, 4.0, px);
        // Its stars: one to a square, and not in every one.
        vec2 cell = floor(p / 170.0), own = hash(cell), at = (cell + 0.2 + 0.6 * hash(cell + 7.0)) * 170.0;
        float size = 5.0 + 17.0 * pow(own.x, 9.0), wide = max(size, 1.6 * px), q = distance(p, at) / wide;
        float star = step(0.42, own.y) * (size * size) / (wide * wide) * (1.4 * exp(-q * q * 3.0) + 0.12 * exp(-q * 1.1)) * (0.8 + 0.2 * sin(uTime * (0.5 + own.x) + own.y * 40.0));
        float ahead = (r - uFront + 210.0) / 170.0, crest = exp(-ahead * ahead);
        vec3 light = vec3(0.14, 0.95, 0.80) * (heights + hours + scale) + vec3(1.0, 0.62, 0.26) * sun * 0.8 + vec3(1.0, 0.92, 0.76) * star * 1.3;
        light = light * (1.0 + 2.2 * crest) * drawn + vec3(0.12, 0.34, 0.30) * crest * 0.35;
        gl_FragColor = vec4(light * inside * exp(-distance(cameraPosition, vP) / 6500.0), 1.0);
      }`,
    transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
  }));
  mesh.frustumCulled = false;
  pipeline.aloft.add(mesh);
  return (since) => {
    mesh.visible = since > 0;
    // It slows as it nears the rim.
    uFront.value = (RIM + 500) * (1 - Math.exp((-DRAWS * since) / RIM));
  };
}
