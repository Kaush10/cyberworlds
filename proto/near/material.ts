// The surface library, lit inside the water-sky-air pipeline, with what World I needs near: worn edges and cavities
// baked per vertex (aEdge), salt crust as its own kind (aKind 4), long weeping runs below every fitting from a weep
// map, and the shared haze. In the mirror pass positions and normals are put back to their true side of the water,
// so history (salt, wet, runs) and the haze are the same as in the direct view.
import { type Color, DataTexture, LinearFilter, RGBAFormat, ShaderMaterial, UnsignedByteType, type Vector4, type IUniform } from 'three';
import { AIR } from '../air/glsl';
import { createSurfaceMaterial, type SurfacePreset, type SurfaceTextures } from '../surface/surface';

const AIR_IN_STANDARD = AIR.replace('const float PI = 3.14159265;', '');

export interface Weep {
  texture: DataTexture;
  /** World x0, y0, width, height the map covers. */
  rect: Vector4;
  /** Wall circle: centre x, centre z, radius. Runs are kept to faces within a few metres of it. */
  wall: [number, number, number];
}

/** One weep source in world metres: the bottom middle of a fitting, its width, and how much it has wept. */
export interface WeepSource {
  x: number;
  y: number;
  width: number;
  strength: number;
  /** 1 rust (iron fittings, lamps, dogs), 0 water and dirt only. */
  rust: number;
}

/**
 * Paints the runs. R: rust, G: dark water. Each source sheds a few thin strands of different length that fade,
 * break and wander a little; a broad faint stain hangs under the strongest. Rules only, no picture.
 */
export function paintWeeps(sources: WeepSource[], rect: Vector4, wall: [number, number, number], w = 2048, h = 512): Weep {
  const data = new Uint8Array(w * h * 4);
  const r = rand(91);
  const put = (x: number, y: number, ch: number, v: number) => {
    const px = Math.floor(((x - rect.x) / rect.z) * w);
    const py = Math.floor(((y - rect.y) / rect.w) * h);
    if (px < 0 || px >= w || py < 0 || py >= h) return;
    const i = (py * w + px) * 4 + ch;
    data[i] = Math.min(255, Math.max(data[i]!, v * 255));
  };
  const mpx = rect.z / w;
  const mpy = rect.w / h;
  for (const s of sources) {
    const strands = 2 + Math.floor(r() * 4 + s.width * 2.5);
    for (let k = 0; k < strands; k++) {
      let x = s.x + (r() - 0.5) * s.width;
      const len = (3 + r() * 13) * (0.5 + s.strength) * (k === 0 ? 1.6 : 1);
      const thick = mpx * (1 + Math.floor(r() * 3));
      const rustS = s.rust * (0.55 + 0.45 * r());
      const waterS = 0.5 + 0.5 * r();
      let drift = (r() - 0.5) * 0.02;
      for (let d = 0; d < len; d += mpy) {
        const y = s.y - d;
        const fade = Math.pow(1 - d / len, 1.4) * (r() < 0.03 ? 0.2 : 1);
        drift += (r() - 0.5) * 0.004;
        x += drift * mpy * 4;
        for (let t = -thick; t <= thick; t += mpx) {
          const edge = 1 - Math.abs(t) / (thick + mpx);
          put(x + t, y, 0, rustS * fade * edge * s.strength);
          put(x + t, y, 1, waterS * fade * edge * Math.min(1, s.strength * 1.3));
        }
      }
    }
    // A broad stain under the source: water soaked into the plate.
    const sw = s.width * 1.6;
    const sl = 2 + s.strength * 5;
    for (let yy = 0; yy < sl; yy += mpy)
      for (let xx = -sw / 2; xx <= sw / 2; xx += mpx) {
        const f = (1 - yy / sl) * (1 - Math.abs(xx) / (sw / 2)) * 0.32 * s.strength;
        put(s.x + xx, s.y - yy, 1, f);
        put(s.x + xx, s.y - yy, 0, f * s.rust * 0.6);
      }
  }
  const texture = new DataTexture(data, w, h, RGBAFormat, UnsignedByteType);
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return { texture, rect, wall };
}

function rand(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

export function nearMaterial(tex: SurfaceTextures, preset: SurfacePreset, shared: Record<string, IUniform>, weep: Weep, low = false) {
  const m = createSurfaceMaterial(tex, preset, low);
  const inner = m.onBeforeCompile;
  m.customProgramCacheKey = () => (low ? 'near-low' : 'near');
  const extra = {
    uWeep: { value: weep.texture },
    uWeepRect: { value: weep.rect },
    uWall: { value: weep.wall },
  };
  m.userData.uniforms = { ...m.userData.uniforms, ...extra };
  m.onBeforeCompile = (shader, renderer) => {
    inner.call(m, shader, renderer);
    Object.assign(shader.uniforms, shared, extra);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aEdge;\nvarying vec2 vEdge;\nvarying vec3 vMirror;\nuniform float uReflect;')
      .replace(
        'vWorldN = normalize(mat3(sModel) * normal);',
        'vWorldN = normalize(mat3(sModel) * normal);\n  vMirror = vWorldP;\n  if (uReflect > 0.5) { vWorldP.y = -vWorldP.y; vWorldN.y = -vWorldN.y; }\n  vEdge = aEdge;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\n${AIR_IN_STANDARD}\nuniform float uReflect;\nuniform vec3 uAbsorb;\nvarying vec2 vEdge;\nvarying vec3 vMirror;\nuniform sampler2D uWeep;\nuniform vec4 uWeepRect;\nuniform vec3 uWall;\n`,
      )
      .replace(
        'void main() {',
        `${NEAR_PARS}\nvoid main() {`,
      )
      .replace(/float courseH = [^;]*;/, (x) => `${x}\n  if (an.y > max(an.x, an.z)) courseH = 2.0 + floor(mh.y * 2.0) * 0.5;`)
      .replace(/float plateW = [^;]*;/, (x) => `${x}\n  if (an.y > max(an.x, an.z)) plateW = courseH;`)
      .replace('vec3 sAlbedo;', 'if (uReflect > 0.5 && vWorldP.y < -0.05) discard;\nvec3 sAlbedo;')
      .replace('albedo = mix(albedo, albedo * 1.35 + 0.03, wear * uMisc.y);', `${EDGES}\nalbedo = mix(albedo, albedo * 1.35 + 0.03, wear * uMisc.y);`)
      .replace('rough = mix(rough, rough * 0.85, runs);', `rough = mix(rough, rough * 0.85, runs);\n${WEEPS}`)
      .replace(
        'cover *= step(kind, 2.5) * (1.0 - step(0.5, length(sEmit)));',
        'cover *= step(kind, 2.5) * (1.0 - step(0.5, length(sEmit)));\n  if (kind > 3.5) { cover = 1.0; gc.r = gc.r * 0.7 + 0.45 * vEdge.x - 0.35 * vEdge.y + 0.25 * (hMid.b - 0.5) + 0.1; }',
      )
      .replace(/float wet = clamp\(uMisc\.z \+ [^;]*;/, WET)
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb = nearAir(gl_FragColor.rgb);');
    if (!shader.fragmentShader.includes('nearAir(gl_FragColor')) throw new Error('near material: opaque_fragment hook missing');
    if (!shader.fragmentShader.includes('uWeepRect.xy')) throw new Error('near material: weep hook missing');
    if (!shader.fragmentShader.includes('puddle')) throw new Error('near material: wet hook missing');
  };
  return m;
}

const NEAR_PARS = /* glsl */ `
vec3 nearAir(vec3 col) {
  vec3 p = vWorldP;
  if (p.y < 0.0) return col * exp(-uAbsorb * (-p.y) * 1.6);
  if (uReflect < 0.5) return hazeTo(col, cameraPosition, p);
  vec3 m = vMirror;
  float s = cameraPosition.y / max(cameraPosition.y - m.y, 1e-3);
  vec3 w = cameraPosition + (m - cameraPosition) * s;
  return hazeTo(hazeTo(col, w, p), cameraPosition, w);
}
`;

// Worn bright where it bulges and where bodies rubbed it; dirt and shade where it folds in.
const EDGES = /* glsl */ `
  wear = max(wear, smoothstep(0.05, 0.6, vEdge.x));
  cavity = max(cavity, smoothstep(0.05, 0.7, vEdge.y));
`;

// Long thin runs of rust and dark water below every lamp, dog, spout and door.
const WEEPS = /* glsl */ `
  float weepWet = 0.0;
  {
    vec2 wq = (wp.xy - uWeepRect.xy) / uWeepRect.zw;
    float nearWall = 1.0 - smoothstep(2.5, 6.0, abs(length(wp.xz - uWall.xy) - uWall.z));
    if (wq.x > 0.0 && wq.x < 1.0 && wq.y > 0.0 && wq.y < 1.0 && nearWall > 0.0 && abs(vWorldN.y) < 0.9 && kind < 3.5) {
      vec4 wv = texture(uWeep, wq) * nearWall;
      float grainy = 0.75 + 0.5 * runsFine;
      albedo = mix(albedo, uHeat * grainy, clamp(wv.r * 1.3, 0.0, 0.92));
      albedo *= 1.0 - clamp(wv.g - wv.r * 0.5, 0.0, 1.0) * 0.32;
      rough = mix(rough, rough * 0.55, wv.g);
      weepWet = wv.g;
    }
  }
`;

// Wet: a thin band at the waterline, the runs, and puddles in the low spots of up-facing stone near the sea.
const WET = /* glsl */ `
  float puddle = max(up, 0.0) > 0.9 ? smoothstep(0.52, 0.62, hMid.g * 0.6 + hBroad.g * 0.5 + (0.5 - h) * 0.4) * (1.0 - smoothstep(1.0, 4.0, above)) : 0.0;
  float sheen = max(up, 0.0) > 0.9 ? 0.55 * (1.0 - smoothstep(2.6, 4.0, above)) : 0.0;
  float wet = clamp(uMisc.z + (1.0 - smoothstep(0.0, 0.9 + 0.8 * hMid.g, above)) + runs * 0.4 + weepWet * 0.5 + puddle + sheen, 0.0, 1.0);
`;

/** Glass of the rim lamps and the small lamps: depth inside it, the reflector and the emitter seen through dirty glass. */
const GLASS_VERT = /* glsl */ `
uniform float uReflect;
attribute float aLit;
attribute float aSeed;
varying float vLit;
varying float vSeed;
varying vec3 vP;
varying vec3 vMirror;
varying vec3 vN;
varying vec3 vView;
varying vec2 vUv;
void main() {
  mat4 m = modelMatrix;
#ifdef USE_INSTANCING
  m = m * instanceMatrix;
#endif
  vec4 w = m * vec4(position, 1.0);
  vMirror = w.xyz;
  vP = w.xyz;
  vN = normalize(mat3(m) * normal);
  if (uReflect > 0.5) { vP.y = -vP.y; vN.y = -vN.y; }
  vView = (inverse(m) * vec4(cameraPosition, 1.0)).xyz - position;
  vUv = uv;
  vLit = aLit;
  vSeed = aSeed;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const GLASS_FRAG = /* glsl */ `
${AIR}
uniform float uReflect;
uniform vec3 uLampCol;
uniform float uDepth;
varying float vLit;
varying float vSeed;
varying vec3 vP;
varying vec3 vMirror;
varying vec3 vN;
varying vec3 vView;
varying vec2 vUv;

vec3 airPath(vec3 col, vec3 p) {
  if (uReflect < 0.5) return hazeTo(col, cameraPosition, p);
  float s = cameraPosition.y / max(cameraPosition.y - vMirror.y, 1e-3);
  vec3 w = cameraPosition + (vMirror - cameraPosition) * s;
  return hazeTo(hazeTo(col, w, p), cameraPosition, w);
}

void main() {
  if (uReflect > 0.5 && vP.y < -0.05) discard;
  vec2 c = (vUv - 0.5) * 2.0;
  vec3 V = normalize(vView);
  float vz = max(V.z, 0.08);
  // The reflector bowl behind the glass, seen with parallax: a set of concentric facets and the emitter at its heart.
  vec2 q = c - V.xy / vz * uDepth;
  float r = length(q);
  float rings = 0.5 + 0.5 * cos(r * 34.0 + vSeed * 3.0);
  float facets = 0.5 + 0.5 * cos(atan(q.y, q.x) * 18.0);
  float bowl = smoothstep(1.12, 0.15, r);
  float rim = smoothstep(0.85, 1.0, r) * (1.0 - smoothstep(1.0, 1.15, r));
  vec2 qc = c - V.xy / vz * uDepth * 0.55;
  float core = exp(-dot(qc, qc) * 30.0);
  float lit = vLit * (0.85 + 0.15 * fract(vSeed * 7.13));
  vec3 inner = uLampCol * lit * (core * 2.6 + bowl * (0.22 + 0.3 * rings * mix(1.0, facets, 0.35)) + rim * 0.2 + 0.06);
  // Lead cames across the big glass: a cross and a ring, dark against the glow.
  float came = max(smoothstep(0.035, 0.012, abs(c.x)), smoothstep(0.035, 0.012, abs(c.y))) * step(uDepth, 0.5) * 0.0
    + smoothstep(0.03, 0.01, abs(c.x)) * step(0.5, uDepth) + smoothstep(0.03, 0.01, abs(c.y)) * step(0.5, uDepth)
    + smoothstep(0.03, 0.01, abs(length(c) - 0.55)) * step(0.5, uDepth);
  inner *= 1.0 - clamp(came, 0.0, 1.0) * 0.85;
  inner += (1.0 - vLit) * vec3(0.018, 0.017, 0.015) * (0.3 + 0.7 * rings * bowl + rim);
  // The glass itself: Fresnel sky, salt bloom at the bottom, dust, streaks that ran down its face.
  vec3 n = normalize(vN);
  vec3 Vw = normalize(cameraPosition - vMirror);
  if (uReflect > 0.5) Vw.y = -Vw.y;
  float F = 0.16 + 0.84 * pow(1.0 - clamp(dot(n, Vw), 0.0, 1.0), 5.0);
  vec3 R = reflect(-Vw, n);
  vec3 sky = mix(uGround * 2.0, uAmb * 1.6, clamp(R.y * 0.6 + 0.5, 0.0, 1.0));
  float streak = smoothstep(0.55, 0.9, noise2(vec2(c.x * 9.0 + vSeed * 31.0, c.y * 0.7)));
  float dirt = clamp(smoothstep(0.1, -1.0, c.y) * 0.65 + streak * 0.35 + 0.18 * noise2(c * 5.0 + vSeed * 17.0), 0.0, 1.0);
  vec3 col = inner * (1.0 - 0.45 * dirt) * (1.0 - F) + sky * F * (1.0 - 0.5 * dirt);
  col += dirt * mix(vec3(0.03, 0.03, 0.028) * uAmb * 4.0, uLampCol * 0.08, vLit);
  col = airPath(col, vP);
  gl_FragColor = vec4(col, 1.0);
}
`;

export function glassMaterial(shared: Record<string, IUniform>, lamp: Color, depth = 0.55) {
  return new ShaderMaterial({
    uniforms: { ...shared, uLampCol: { value: lamp }, uDepth: { value: depth } },
    vertexShader: GLASS_VERT,
    fragmentShader: GLASS_FRAG,
  });
}


