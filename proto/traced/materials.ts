import { Color, DoubleSide, FrontSide, type IUniform, ShaderMaterial, type Texture, Vector3 } from 'three';

/** Towards the sun, engine axes: Blender (-0.90, -0.38, 0.14) becomes (x, z, -y). A low hard sun in the west, raking the near face. */
export const SUN_DIR = new Vector3(-0.9, 0.14, 0.38).normalize();
export const SUN_COLOR = new Color(1.0, 0.86, 0.7);
/** Lightmaps hold sqrt(E / RANGE); Cycles' sun of strength 5 gives E = 5 / pi at normal incidence. */
export const RANGE = 2.0;

export const shared = {
  uTime: { value: 0 } as IUniform<number>,
  uExposure: { value: 0.95 } as IUniform<number>,
  uSunDir: { value: SUN_DIR } as IUniform<Vector3>,
  uSunColor: { value: SUN_COLOR } as IUniform<Color>,
};

/**
 * Air: clear, but at kilometres it piles up. Blue-grey away from the sun, warm towards it, thinning with height.
 * It is also what hides every change of detail.
 */
export const AIR = /* glsl */ `
uniform vec3 uSunDir;
vec3 airColour(vec3 dir) {
  float s = max(dot(dir, uSunDir), 0.0);
  vec3 cool = vec3(0.30, 0.36, 0.44);
  vec3 warm = vec3(0.95, 0.70, 0.45);
  return mix(cool, warm, pow(s, 6.0) * 0.85) * 0.85;
}
vec3 air(vec3 col, vec3 world) {
  vec3 d = world - cameraPosition;
  float dist = length(d);
  vec3 dir = d / max(dist, 1e-3);
  float h0 = max(cameraPosition.y, 0.0), h1 = max(world.y, 0.0);
  float k = 1.0 / 900.0;
  float dh = h1 - h0;
  float avg = abs(dh) < 1.0 ? exp(-h0 * k) : (exp(-h0 * k) - exp(-h1 * k)) / (dh * k);
  float tau = dist * 0.00009 * avg;
  return mix(col, airColour(dir), 1.0 - exp(-tau));
}
`;

const LM = /* glsl */ `
vec3 decodeLight(vec3 t) { return t * t * ${RANGE.toFixed(1)}; }
`;

export const NOISE = /* glsl */ `
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * noise(p); p *= 2.03; a *= 0.5; } return s; }
`;

export interface BakedOptions {
  albedo: [number, number, number];
  sheen?: number;
  emissive?: number;
  tiled?: { grid: number; inset: number };
  age?: number;
}

/**
 * Plain matter under traced light: a flat albedo (no texture) times the irradiance Cycles baked.
 * Age is procedural and gathers where water and time act: a tide band, streaks down the fall line, salt above the tide.
 * `tiled` draws the ring's module once and looks up each copy's own tile of the atlas.
 */
export function bakedMaterial(lightmap: Texture, opts: BakedOptions): ShaderMaterial {
  const tiled = opts.tiled;
  return new ShaderMaterial({
    defines: tiled ? { TILED: 1 } : {},
    uniforms: {
      ...shared,
      uLight: { value: lightmap },
      uAlbedo: { value: new Color(...opts.albedo) },
      uSheen: { value: opts.sheen ?? 0 },
      uEmit: { value: opts.emissive ?? 0 },
      uAge: { value: opts.age ?? 0 },
      uGrid: { value: tiled?.grid ?? 1 },
      uInset: { value: tiled?.inset ?? 0 },
    },
    vertexShader: /* glsl */ `
      uniform float uGrid;
      uniform float uInset;
      varying vec2 vLm;
      varying vec3 vWorld;
      varying vec3 vNormal;
      varying float vSeed;
      #ifdef TILED
      attribute vec2 aTile;
      #endif
      void main() {
        vec2 lm = uv;
        vSeed = 0.37;
        mat4 m = modelMatrix;
        #ifdef TILED
          m = modelMatrix * instanceMatrix;
          vec2 b = vec2(uv.x, 1.0 - uv.y) * (1.0 - 2.0 * uInset) + uInset + aTile;
          lm = b / uGrid;
          lm.y = 1.0 - lm.y;
          vSeed = fract(sin(dot(aTile, vec2(12.9898, 78.233))) * 43758.5453);
        #endif
        vLm = lm;
        vNormal = normalize(mat3(m) * normal);
        vec4 world = m * vec4(position, 1.0);
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uLight;
      uniform vec3 uAlbedo;
      uniform float uSheen;
      uniform float uEmit;
      uniform float uAge;
      uniform float uExposure;
      uniform vec3 uSunColor;
      varying vec2 vLm;
      varying vec3 vWorld;
      varying vec3 vNormal;
      varying float vSeed;
      ${AIR}
      ${LM}
      ${NOISE}
      void main() {
        vec3 n = normalize(vNormal);
        vec3 alb = uAlbedo;
        if (uAge > 0.0) {
          alb *= 0.93 + 0.14 * vSeed; // modules recast later, a shade off
          vec2 wall = abs(n.x) > abs(n.z) ? vWorld.zy : vWorld.xy;
          float vertical = 1.0 - abs(n.y);
          // runs of rain and rust down the fall line: broad, soft, and gone to an even tone with distance so they never crawl
          float fine = exp(-length(cameraPosition - vWorld) / 1200.0);
          float streak = fbm(vec2(wall.x * 0.11, wall.y * 0.004));
          alb *= mix(1.0, 0.82 + 0.28 * streak, uAge * vertical * fine);
          float y = vWorld.y;
          float tide = smoothstep(10.0, 0.5, y) * (0.6 + 0.4 * fbm(wall * vec2(0.08, 0.7)));
          alb *= 1.0 - 0.6 * tide * uAge;
          float salt = smoothstep(16.0, 10.0, y) * smoothstep(6.0, 10.0, y) * fbm(wall * 0.3);
          alb += vec3(0.09, 0.09, 0.085) * salt * uAge;
          alb *= 0.88 + 0.24 * fbm(wall * 0.0035 + vSeed * 7.0);
        }
        vec3 e = decodeLight(texture2D(uLight, vLm).rgb);
        vec3 col = alb * e * uExposure;
        if (uSheen > 0.0) {
          vec3 v = normalize(cameraPosition - vWorld);
          vec3 h = normalize(v + uSunDir);
          float lit = clamp(dot(e, vec3(0.33)) * 1.5 - 0.3, 0.0, 1.0);
          col += uSunColor * pow(max(dot(n, h), 0.0), 120.0) * uSheen * lit * 3.0;
        }
        col += uAlbedo * uEmit;
        col = air(col, vWorld);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/** Lit live, for what moves: the sun, the sky from above, the dark sea from below, a thin rim. */
export function liveMaterial(base: [number, number, number], opts: { emissive?: number; double?: boolean; sheen?: number; scorch?: number } = {}): ShaderMaterial {
  return new ShaderMaterial({
    side: opts.double ? DoubleSide : FrontSide,
    uniforms: { ...shared, uBase: { value: new Color(...base) }, uEmit: { value: opts.emissive ?? 0 }, uSheen: { value: opts.sheen ?? 0 }, uScorch: { value: opts.scorch ?? 0 } },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      varying vec3 vNormal;
      varying vec3 vLocal;
      void main() {
        vLocal = position;
        vNormal = normalize(mat3(modelMatrix) * normal);
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uBase;
      uniform float uEmit;
      uniform float uSheen;
      uniform float uScorch;
      uniform float uExposure;
      uniform vec3 uSunColor;
      varying vec3 vWorld;
      varying vec3 vNormal;
      varying vec3 vLocal;
      ${AIR}
      float hash3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      void main() {
        vec3 n = normalize(vNormal);
        if (!gl_FrontFacing) n = -n;
        vec3 v = normalize(cameraPosition - vWorld);
        vec3 base = uBase;
        if (uScorch > 0.0) {
          float pit = step(0.92, hash3(floor(vLocal * 18.0)));
          float burn = smoothstep(0.1, -0.5, vLocal.y) * 0.7;
          base *= (1.0 - pit * 0.45) * (1.0 - burn * uScorch);
        }
        float ndl = max(dot(n, uSunDir), 0.0);
        vec3 e = uSunColor * 1.59 * ndl + vec3(0.10, 0.14, 0.22) * (0.6 + 0.4 * n.y) + vec3(0.02, 0.03, 0.03) * max(-n.y, 0.0);
        vec3 col = base * e * uExposure;
        vec3 h = normalize(v + uSunDir);
        col += uSunColor * pow(max(dot(n, h), 0.0), 60.0) * uSheen;
        col += vec3(0.25, 0.3, 0.38) * pow(1.0 - max(dot(n, v), 0.0), 4.0) * 0.2;
        col += base * uEmit;
        col = air(col, vWorld);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}
