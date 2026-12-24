import { Color, DoubleSide, FrontSide, type IUniform, ShaderChunk, ShaderMaterial, type Texture, Vector2, Vector3 } from 'three';

/**
 * Towards the sun, engine axes (x east, y up, z south): in the north-west, 46 degrees north of west, 7 degrees up, in
 * under the crown of the leaning ring. Blender's (-0.69, 0.71, 0.12) in light.py, as (x, z, -y).
 */
export const SUN_DIR = new Vector3(-0.6895, 0.1219, -0.714).normalize();
export const SUN_COLOR = new Color(1.0, 0.72, 0.47);
/** Lightmaps hold sqrt(E / RANGE); Cycles' sun of strength 20 gives E = 20 / pi at normal incidence. */
export const RANGE = 9.0;

export const shared = {
  uTime: { value: 0 } as IUniform<number>,
  uExposure: { value: 1 } as IUniform<number>,
  uSunDir: { value: SUN_DIR } as IUniform<Vector3>,
  uSunColor: { value: SUN_COLOR } as IUniform<Color>,
  /** 0 with the ring as it lies now, 1 once it stands: blends the two bakes */
  uRise: { value: 0 } as IUniform<number>,
  /** the photographed sky, sky.webp: set once it loads */
  uSky: { value: null } as IUniform<Texture | null>,
};

/**
 * Air: clear near, but at kilometres it piles up: at 3 km along the sea most contrast is gone, which is what makes
 * the far side of the ring read as kilometres. Its colour is the photographed sky's just above the horizon, the way
 * the haze over a sea takes the colour of the sky it lies under.
 * The sky, sky.webp (sky.py): columns run with atan2(north, east), rows with the sine of the elevation from -0.06 at
 * the bottom to the zenith at the top, radiance stored as L / (L + 1).
 */
export const AIR = /* glsl */ `
uniform vec3 uSunDir;
uniform sampler2D uSky;
vec3 skyAt(vec3 d) {
  float u = fract(atan(-d.z, d.x) / 6.2831853);
  float v = clamp((d.y + 0.06) / 1.06, 0.0, 1.0);
  vec3 t = min(texture2D(uSky, vec2(u, 1.0 - v)).rgb, vec3(0.996));
  return t / (1.0 - t);
}
// what the haze scatters toward the eye: the sky round about, a share of it brighter toward the sun
vec3 airColour(vec3 dir) {
  vec2 xz = dir.xz / max(length(dir.xz), 1e-4);
  return min(skyAt(normalize(vec3(xz.x, 0.16, xz.y))), vec3(1.8)) * 0.62;
}
// The haze lies low on the water, thinning by e every 160 m of height; integrated along the ray, so a foot in the
// harbour is hazed by what lies between it and the eye and the crown, over a kilometre up, stays crisp.
float airDepth(vec3 world) {
  float a = max(cameraPosition.y, 0.0) / 160.0, b = max(world.y, 0.0) / 160.0;
  float k = abs(a - b) < 1e-3 ? exp(-a) : (exp(-a) - exp(-b)) / (b - a);
  return length(world - cameraPosition) * 0.00006 * k;
}
vec3 air(vec3 col, vec3 world) {
  vec3 dir = normalize(world - cameraPosition);
  return mix(col, airColour(dir), 1.0 - exp(-airDepth(world)));
}
/** What survives of a light through the same air: lamps dim with distance but are not painted over. */
float airPass(vec3 world) {
  return exp(-airDepth(world));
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
  tiled?: { grid: number; inset: number; centre: number; step: number; lean: number };
  /** both faces: for shapes drawn without a care for which way their faces turn */
  double?: boolean;
  /** stone that has stood in the weather: blotched light and dark, rain streaks down its faces, plate seams */
  weathered?: boolean;
}

/**
 * Plain matter under traced light: a flat albedo (no texture) times the irradiance Cycles baked. Surfaces come later
 * from the surface library and multiply in here.
 * `lightmap` was baked with the ring as it lies now, `standing` with the ring raised.
 * `tiled` draws the ring's module once and looks up each copy's own tile of the atlas.
 */
export function bakedMaterial(lightmap: Texture, standing: Texture, opts: BakedOptions): ShaderMaterial {
  const tiled = opts.tiled;
  return new ShaderMaterial({
    side: opts.double ? DoubleSide : FrontSide,
    defines: { ...(tiled ? { TILED: 1 } : {}), ...(opts.weathered ? { WEATHERED: 1 } : {}) },
    uniforms: {
      ...shared,
      uLight: { value: lightmap },
      uStanding: { value: standing },
      uAlbedo: { value: new Color(...opts.albedo) },
      uSheen: { value: opts.sheen ?? 0 },
      uEmit: { value: opts.emissive ?? 0 },
      uGrid: { value: tiled?.grid ?? 1 },
      uInset: { value: tiled?.inset ?? 0 },
      uCentre: { value: tiled?.centre ?? 0 },
      uJoint: { value: tiled ? tiled.step * 1455 : 0 },
      // which way rain runs in the ring's own frame, as it has lain all these years: (down the ring, to its north face)
      uFall: { value: new Vector2(Math.cos(((tiled?.lean ?? 0) * Math.PI) / 180), Math.sin(((tiled?.lean ?? 0) * Math.PI) / 180)) },
    },
    vertexShader: /* glsl */ `
      uniform float uGrid;
      uniform float uInset;
      varying vec2 vLm;
      varying vec3 vWorld;
      varying vec3 vNormal;
      varying vec3 vLocal;
      varying vec3 vLocalN;
      #ifdef TILED
      attribute vec2 aTile;
      #endif
      void main() {
        vec2 lm = uv;
        mat4 m = modelMatrix;
        #ifdef TILED
          m = modelMatrix * instanceMatrix;
          vec2 b = vec2(uv.x, 1.0 - uv.y) * (1.0 - 2.0 * uInset) + uInset + aTile;
          lm = b / uGrid;
          lm.y = 1.0 - lm.y;
        #endif
        vLm = lm;
        #ifdef TILED
          vLocal = (instanceMatrix * vec4(position, 1.0)).xyz;
          vLocalN = mat3(instanceMatrix) * normal;
        #else
          vLocal = position;
          vLocalN = normal;
        #endif
        vNormal = normalize(mat3(m) * normal);
        vec4 world = m * vec4(position, 1.0);
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uLight;
      uniform sampler2D uStanding;
      uniform float uRise;
      uniform vec3 uAlbedo;
      uniform float uSheen;
      uniform float uEmit;
      uniform float uCentre;
      uniform float uJoint;
      uniform vec2 uFall;
      uniform float uExposure;
      uniform vec3 uSunColor;
      varying vec2 vLm;
      varying vec3 vWorld;
      varying vec3 vNormal;
      varying vec3 vLocal;
      varying vec3 vLocalN;
      ${AIR}
      ${LM}
      ${NOISE}
      void main() {
        vec3 n = normalize(vNormal);
        vec3 alb = uAlbedo;
        #ifdef WEATHERED
        {
          // on upright faces the second coordinate is height, so streaks run down. Laid
          // on the matter itself, not the world, so it rides the ring; round the rim it follows the curve
          vec3 an = abs(normalize(vLocalN));
          #ifdef TILED
            bool level = false;
            vec2 rc = vLocal.xy - vec2(0.0, uCentre);
            float turn = atan(rc.x, rc.y) * 1455.0;
            if (abs(rc.x) < 1.0 && rc.y < 0.0) turn = 0.0;
            vec2 pp = vec2(turn, an.z > 0.6 ? length(rc) : vLocal.z);
          #else
            // one coordinate for every upright face, whichever way it turns, so curved ribs show no joins
            bool level = an.y > 0.86;
            vec2 pp = level ? vLocal.xz : vec2(vLocal.x + 0.83 * vLocal.z, vLocal.y);
          #endif
          float px = length(fwidth(pp));
          float big = fbm(pp * 0.03 + 7.0);
          float fine = (noise(pp * 0.7) + noise(pp * 2.3 + 3.0) - 1.0) * clamp(1.0 - px * 1.2, 0.0, 1.0);
          #ifdef TILED
          float streak = 0.0; // the rim's runs come from its joints, below
          #else
          float streak = level ? 0.0 : smoothstep(0.5, 0.85, noise(vec2(pp.x * 0.45, pp.y * 0.01 + 3.0))) * clamp(1.0 - px * 0.25, 0.0, 1.0);
          #endif
          vec2 cell = abs(fract(pp / vec2(9.0, 5.0)) - 0.5) * vec2(9.0, 5.0);
          float seam = (1.0 - smoothstep(0.0, 0.15 + px, min(4.5 - cell.x, 2.5 - cell.y))) * clamp(1.0 - px * 2.0, 0.0, 1.0);
          float k = clamp((big - 0.47) * 2.4 + 0.45 + fine * 0.3, 0.0, 1.0);
          alb *= mix(vec3(0.42, 0.40, 0.37), vec3(1.16, 1.14, 1.10), k) * (1.0 - 0.38 * streak) * (1.0 - 0.35 * seam);
          #ifdef TILED
          {
            // Rain runs out of every joint and down the face below it, the way the ring lies: along the rim on its
            // flanks, aslant toward the north edge near the crown. Each run is followed back up to the joint it left.
            float th = turn / 1455.0;
            float along = uFall.x * sin(th);
            float run = along > 0.0 ? mod(turn, uJoint) : uJoint - mod(turn, uJoint);
            bool side = an.z > 0.6;
            float across = side ? -uFall.x * cos(th) : -uFall.y;
            float from = pp.y - run * across / max(abs(along), 0.22);
            float joint = floor(turn / uJoint) + (along > 0.0 ? 0.0 : 1.0);
            float reach = 12.0 + 90.0 * pow(noise(vec2(from * 0.09, joint * 7.3)), 2.0);
            float thread = 0.45 + 0.55 * smoothstep(0.3, 0.75, noise(vec2(from * 0.38, joint * 3.1)));
            float outer = side ? 0.7 : smoothstep(1470.0, 1490.0, length(rc));
            float stain = exp(-run / reach) * thread * outer * (0.35 + 0.65 * hash(vec2(joint, 4.7)));
            alb *= mix(vec3(1.0), vec3(0.36, 0.33, 0.28), stain);
          }
          #endif
        }
        #endif
        vec3 e = mix(decodeLight(texture2D(uLight, vLm).rgb), decodeLight(texture2D(uStanding, vLm).rgb), uRise);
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
        mat4 m = modelMatrix;
        #ifdef USE_INSTANCING
          m = modelMatrix * instanceMatrix;
        #endif
        vNormal = normalize(mat3(m) * normal);
        vec4 world = m * vec4(position, 1.0);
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
        vec3 e = uSunColor * 6.37 * ndl + vec3(0.62, 0.54, 0.62) * (0.6 + 0.4 * n.y);
        vec3 col = base * e * uExposure;
        vec3 h = normalize(v + uSunDir);
        col += uSunColor * pow(max(dot(n, h), 0.0), 60.0) * uSheen;
        col += vec3(0.9, 0.8, 0.9) * pow(1.0 - max(dot(n, v), 0.0), 4.0) * 0.12;
        col += base * uEmit;
        col = air(col, vWorld);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * The tone of the locked renders: AgX with its High Contrast look. The look is a gain of 1.4 about middle grey in the
 * log encoding, then a saturation of 0.95; they were exposed 1.6 stops under. Installed as three's custom tone mapping, so the output pass applies it.
 */
export const TONE_EXPOSURE = 2 ** -1.6;
export function installTone(): void {
  const chunk = ShaderChunk.tonemapping_pars_fragment;
  const at = chunk.indexOf('vec3 AgXToneMapping(');
  const end = chunk.indexOf('\n}', at) + 2;
  const look = 'float grey = 0.60606;\n color = grey + 1.4 * (color - grey);\n color = mix(vec3(dot(color, vec3(0.2126, 0.7152, 0.0722))), color, 0.95);\n';
  const graded = chunk
    .slice(at, end)
    .replace('AgXToneMapping(', 'CustomToneMapping(')
    .replace('color = clamp( color, 0.0, 1.0 );', look + 'color = clamp( color, 0.0, 1.0 );');
  ShaderChunk.tonemapping_pars_fragment = chunk.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', graded);
}
