import { BufferAttribute, BufferGeometry, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, Points } from 'three';
import { random } from '../sim/math';
import { type AirKit, fxMaterial, ribbon } from './airkit';
import { LAYER, onLayer, type Piece, type RenderContext } from './contract';

/** Sides of the boxes that travel with the camera, in metres. Everything inside wraps, so nothing pops. */
const MOTE_BOX = '46.0';
const WISP_BOX = '440.0';
const STREAK_BOX = '40.0';

const seeds = (count: number, size: number, seed: number): Float32Array => {
  const rand = random(seed);
  const out = new Float32Array(count * size);
  for (let i = 0; i < out.length; i++) out[i] = rand();
  return out;
};

/** Wraps a world position into the box centred on the camera. */
const WRAP_GLSL = /* glsl */ `
vec3 wrapAround(vec3 p, float box) {
  return cameraPosition + mod(p - cameraPosition, box) - box * 0.5;
}
`;

const quads = (count: number, seed: number): InstancedBufferGeometry => {
  const geometry = ribbon(1);
  geometry.setAttribute('aSeed', new InstancedBufferAttribute(seeds(count, 4, seed), 4));
  geometry.instanceCount = count;
  return geometry;
};

/**
 * Dust and pollen hanging in the sun, golden seeds once the realm wakes. Each stays a crisp point of light at any range:
 * nothing is drawn as a soft disc near the lens, where it would read as dirt on the glass.
 */
function motes(kit: AirKit): Points {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(seeds(Math.round(900 * kit.density), 3, 5), 3));
  const material = fxMaterial(kit, {
    defines: { BOX: MOTE_BOX },
    uniforms: { uCloud: kit.shared.uCloud },
    vertex: /* glsl */ `
      ${WRAP_GLSL}
      uniform float uCloud;
      varying vec3 vColor;
      varying float vAlpha;
      varying float vViewZ;
      varying float vSeedling;
      void main() {
        vec3 s = position;
        float w = fract(s.x * 17.31 + s.y * 7.77 + s.z * 3.13);
        vec3 drift = vec3(0.35 + 0.3 * sin(w * 20.0), 0.12 + 0.1 * sin(w * 13.0), 0.3 * cos(w * 17.0));
        vec3 sway = 0.6 * vec3(sin(uClock * 0.31 + w * 40.0), sin(uClock * 0.23 + w * 30.0), cos(uClock * 0.27 + w * 50.0));
        vec3 p = wrapAround(s * BOX + drift * uClock + sway, BOX);
        vec4 mv = viewMatrix * vec4(p, 1.0);
        vViewZ = -mv.z;
        vec3 toCam = cameraPosition - p;
        float dist = length(toCam);
        float seedling = step(w, uAwaken * 0.45);
        float size = mix(0.012, 0.03, seedling) * (0.6 + 0.8 * fract(w * 91.0));
        float sharp = size * projectionMatrix[1][1] * uResolution.y * 0.5 / max(vViewZ, 0.1);
        // Never smaller than a pixel and never a blot: below a pixel it dims, above a few it stops growing.
        float px = clamp(sharp, 1.2, mix(3.0, 6.0, seedling));
        float energy = min(sharp * sharp / (px * px), 1.0);
        float present = step(w, mix(0.55, 1.0, uAwaken));
        float sphere = 1.0 - smoothstep(BOX * 0.3, BOX * 0.5, dist);
        float twinkle = 0.65 + 0.35 * sin(uClock * (2.0 + 3.0 * w) + w * 80.0);
        vec3 view = -toCam / max(dist, 1e-3);
        float sun = min(phaseHG(dot(view, uSunDir), 0.72), 12.0);
        // A mote shows by the sun it scatters: bright against the light, nearly gone with it behind you.
        float lit = 0.25 + 0.75 * smoothstep(0.6, 3.0, sun);
        vAlpha = present * sphere * smoothstep(2.5, 6.0, dist) * smoothstep(0.2, 1.5, p.y) * (0.15 + 0.85 * energy) * twinkle * lit;
        vec3 tint = mix(vec3(0.82, 0.9, 1.0), mix(vec3(1.0, 0.92, 0.78), vec3(1.0, 0.78, 0.42), seedling), uAwaken);
        vColor = tint * (uSunColor * (0.15 + 0.3 * sun) * (1.0 - 0.6 * uCloud) + skyRadiance(vec3(0.0, 1.0, 0.0)) * 0.6);
        vSeedling = seedling;
        gl_PointSize = px;
        gl_Position = projectionMatrix * mv;
      }`,
    fragment: /* glsl */ `
      varying vec3 vColor;
      varying float vAlpha;
      varying float vViewZ;
      varying float vSeedling;
      void main() {
        vec2 d = gl_PointCoord * 2.0 - 1.0;
        float r2 = dot(d, d);
        if (r2 > 1.0) discard;
        // A bright core; a seed carries a faint fringe of fluff round it.
        float a = (exp(-r2 * 7.0) + vSeedling * 0.25 * exp(-r2 * 2.0)) * vAlpha * softDepth(vViewZ, 0.6);
        gl_FragColor = vec4(vColor * a, a * 0.15);
      }`,
  });
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  return points;
}

/** Cool mist lying low over the water while the realm sleeps; a faint warm haze once it wakes. */
function wisps(kit: AirKit): Mesh {
  const material = fxMaterial(kit, {
    defines: { BOX: WISP_BOX },
    vertex: /* glsl */ `
      ${WRAP_GLSL}
      attribute vec4 aSeed;
      varying vec3 vColor;
      varying vec2 vUv;
      varying float vAlpha;
      varying float vViewZ;
      varying vec2 vNoise;
      varying float vHeight;
      void main() {
        vec3 wind = vec3(1.3, 0.0, 0.6);
        vec3 centre = wrapAround(vec3(aSeed.x, 0.0, aSeed.y) * BOX + wind * uClock, BOX);
        centre.y = 0.6 + 2.5 * aSeed.z;
        float width = 28.0 + 46.0 * aSeed.w;
        float height = 3.0 + 4.0 * fract(aSeed.w * 7.1);
        vec3 toCam = cameraPosition - centre;
        vec3 level = normalize(vec3(toCam.x, 0.0, toCam.z) + vec3(1e-4, 0.0, 0.0));
        vec3 right = vec3(-level.z, 0.0, level.x);
        // Seen from above the bank lies down on the water instead of standing up as a card.
        float above = smoothstep(0.12, 0.55, toCam.y / max(length(toCam), 1e-3));
        vec3 rise = normalize(mix(vec3(0.0, 1.0, 0.0), level, above));
        float reach = mix(height, width * 0.45, above);
        vec3 p = centre + right * (position.x - 0.5) * width + rise * position.y * reach;
        vec4 mv = viewMatrix * vec4(p, 1.0);
        vViewZ = -mv.z;
        vHeight = p.y;
        float dist = length(cameraPosition - p);
        float sleeping = 1.0 - smoothstep(0.1, 0.8, uAwaken);
        // The card always faces the eye, so its middle is what comes near: gone well before it could cut across the lens.
        float near = length(toCam) - reach * above;
        // The warm haze of a waking sea is too thin to see looking down through it, where it would stain the blue.
        vAlpha = mix(0.12 * (1.0 - above), 1.0, sleeping) * smoothstep(20.0, 60.0, near) * (1.0 - smoothstep(BOX * 0.3, BOX * 0.5, length(toCam.xz)));
        vec3 view = (p - cameraPosition) / max(dist, 1e-3);
        vec3 tint = mix(vec3(0.86, 0.93, 0.98), vec3(1.0, 0.88, 0.72), uAwaken);
        vColor = throughAir(tint * airLight(view, 0.4) * 1.05, cameraPosition, p);
        vUv = vec2(position.x, position.y);
        vNoise = vec2(position.x * width, position.y * reach) * 0.05 + aSeed.xy * 40.0 + vec2(uClock * 0.03, 0.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragment: /* glsl */ `
      varying vec3 vColor;
      varying vec2 vUv;
      varying float vAlpha;
      varying float vViewZ;
      varying vec2 vNoise;
      varying float vHeight;
      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash11(dot(i, vec2(1.0, 57.0)));
        float b = hash11(dot(i + vec2(1.0, 0.0), vec2(1.0, 57.0)));
        float c = hash11(dot(i + vec2(0.0, 1.0), vec2(1.0, 57.0)));
        float d = hash11(dot(i + vec2(1.0, 1.0), vec2(1.0, 57.0)));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }
      void main() {
        vec2 c = vec2(vUv.x * 2.0 - 1.0, vUv.y);
        float body = exp(-dot(c, c) * 2.2) * (1.0 - c.x * c.x) * (1.0 - c.y * c.y);
        float n = vnoise(vNoise) * 0.65 + vnoise(vNoise * 2.7 + 3.1) * 0.35;
        float a = body * smoothstep(0.2, 0.8, n) * vAlpha * 0.8 * softDepth(vViewZ, 10.0) * smoothstep(-0.3, 1.8, vHeight);
        gl_FragColor = vec4(vColor * a, a);
      }`,
  });
  const mesh = new Mesh(quads(Math.round(44 * kit.density), 9), material);
  mesh.frustumCulled = false;
  return mesh;
}

/** Thin streaks of wind at the edges of sight when flying fast. */
function streaks(kit: AirKit, moving: { value: number }): Mesh {
  const material = fxMaterial(kit, {
    defines: { BOX: STREAK_BOX },
    uniforms: { uMoving: moving },
    vertex: /* glsl */ `
      ${WRAP_GLSL}
      attribute vec4 aSeed;
      uniform float uMoving;
      varying float vGlow;
      varying vec2 vUv;
      varying vec3 vColor;
      void main() {
        float speed = length(uCraftVel);
        vec3 dir = uCraftVel / max(speed, 1e-3);
        vec3 head = wrapAround(aSeed.xyz * BOX, BOX);
        float len = speed * 0.07 * (0.6 + 0.8 * aSeed.w);
        vec3 p = head - dir * len * position.x;
        vec3 toCam = cameraPosition - p;
        float dist = length(toCam);
        float width = 0.012;
        float keep = pixelFloor(width, dist, 1.0);
        p += normalize(cross(dir, toCam) + vec3(1e-4)) * position.y * width;
        vec4 clip = projectionMatrix * viewMatrix * vec4(head, 1.0);
        vec2 ndc = clip.xy / max(abs(clip.w), 1e-3);
        float edge = smoothstep(0.45, 0.95, length(ndc * vec2(1.0, 0.8)));
        float sphere = 1.0 - smoothstep(BOX * 0.3, BOX * 0.5, length(cameraPosition - head));
        vGlow = uMoving * keep * edge * sphere * smoothstep(38.0, 75.0, speed) * smoothstep(2.0, 6.0, dist);
        vUv = position.xy;
        vColor = skyRadiance(vec3(0.0, 1.0, 0.0)) + uSunColor * 0.1;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragment: /* glsl */ `
      varying float vGlow;
      varying vec2 vUv;
      varying vec3 vColor;
      void main() {
        float along = sin(3.14159 * vUv.x);
        float across = 1.0 - vUv.y * vUv.y;
        gl_FragColor = vec4(vColor * along * across * vGlow * 0.3, 0.0);
      }`,
  });
  const mesh = new Mesh(quads(Math.round(150 * kit.density), 13), material);
  mesh.frustumCulled = false;
  return mesh;
}

/** The air close around the eye: dust, mist and wind. */
export function createMotes(ctx: RenderContext, kit: AirKit): Piece {
  // Wind streaks belong to motion, so a paused frame drops them instead of freezing them as scratches.
  const moving = { value: 1 };
  const parts = [wisps(kit), motes(kit), streaks(kit, moving)];
  for (const part of parts) ctx.scene.add(onLayer(part, LAYER.fx));
  return {
    update({ dt }) {
      moving.value = dt > 0 ? 1 : 0;
    },
    dispose() {
      for (const part of parts) {
        part.removeFromParent();
        part.geometry.dispose();
        (part.material as { dispose(): void }).dispose();
      }
    },
  };
}
