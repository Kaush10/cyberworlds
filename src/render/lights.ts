import {
  BufferAttribute,
  DynamicDrawUsage,
  IcosahedronGeometry,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  BackSide,
  DoubleSide,
} from 'three';
import { AIR_GLSL, airUniforms } from './atmosphere';
import { LAYER, onLayer, type RenderContext } from './contract';
import { ADDITIVE, fxMaterial, NOISE_GLSL, pixelScale, SURFACE_GLSL, surfaceUniforms, TRANSMIT_GLSL } from './fx';

/**
 * Three instanced kinds of light, one draw call each, that the realm's moments are choreographed from:
 *   glows   camera-facing points of light, optionally mirrored in the sea
 *   strands luminous threads along gentle arcs: columns, beacons, chords and meridians
 *   pools   light laid over the sea and the stone around a place: rings, halos, an inhaled breath
 * Each slot is written every frame by its owner. A slot left at zero costs nothing on screen.
 */

const HEADER = /* glsl */ `
  ${AIR_GLSL}
  ${SURFACE_GLSL}
  ${NOISE_GLSL}
  ${TRANSMIT_GLSL}
  uniform float uTime;
`;

const OFFSCREEN = 'gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return;';

interface Slots {
  readonly count: number;
  readonly mesh: Mesh;
  /** Called once a frame after every slot is written. */
  commit(): void;
  dispose(): void;
}

const dynamic = (geometry: InstancedBufferGeometry, name: string, size: number, count: number): Float32Array => {
  const array = new Float32Array(size * count);
  geometry.setAttribute(name, new InstancedBufferAttribute(array, size).setUsage(DynamicDrawUsage));
  return array;
};

function slots(ctx: RenderContext, geometry: InstancedBufferGeometry, material: ShaderMaterial, count: number, order: number): Slots & { pixel: { value: number } } {
  geometry.instanceCount = count;
  const mesh = onLayer(new Mesh(geometry, material), LAYER.fx);
  mesh.frustumCulled = false;
  mesh.renderOrder = order;
  ctx.scene.add(mesh);
  const pixel = material.uniforms.uPixel as { value: number };
  return {
    count,
    mesh,
    pixel,
    commit() {
      pixel.value = pixelScale(ctx.shared, ctx.camera.projectionMatrix);
      for (const name of Object.keys(geometry.attributes)) {
        const attribute = geometry.attributes[name];
        if (attribute instanceof InstancedBufferAttribute) attribute.needsUpdate = true;
      }
    },
    dispose() {
      mesh.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}

const lightUniforms = (ctx: RenderContext) => ({
  ...airUniforms(ctx.shared),
  ...surfaceUniforms(ctx.shared),
  uTime: ctx.shared.uTime,
  uPixel: { value: 1 },
});

export interface Glow {
  x: number;
  y: number;
  z: number;
  /** World radius in metres. */
  radius: number;
  /** Smallest radius on screen, in pixels. */
  minPixels: number;
  intensity: number;
  r: number;
  g: number;
  b: number;
}

export interface Glows extends Slots {
  /** Writes slot i, and its reflection in the sea at `mirror` times the intensity. */
  set(i: number, glow: Glow, mirror: number): void;
}

export function createGlows(ctx: RenderContext, count: number, order: number): Glows {
  const geometry = new InstancedBufferGeometry();
  const quad = new PlaneGeometry(2, 2);
  geometry.index = quad.index;
  geometry.setAttribute('position', quad.getAttribute('position'));
  const total = count * 2;
  const centre = dynamic(geometry, 'aCentre', 4, total);
  const look = dynamic(geometry, 'aLook', 4, total);
  const tint = dynamic(geometry, 'aTint', 3, total);
  const material = new ShaderMaterial({
    ...fxMaterial(ADDITIVE),
    side: DoubleSide,
    uniforms: lightUniforms(ctx),
    vertexShader: /* glsl */ `
      attribute vec4 aCentre;
      attribute vec4 aLook;
      attribute vec3 aTint;
      uniform float uPixel;
      ${AIR_GLSL}
      ${TRANSMIT_GLSL}
      varying vec2 vQuad;
      varying vec3 vWorld;
      varying vec3 vColor;
      varying float vMirror;
      varying float vSoft;
      void main() {
        if (aLook.x <= 0.0) { ${OFFSCREEN} }
        vec3 c = aCentre.xyz;
        vMirror = aLook.z;
        if (vMirror > 0.5) c.y = -c.y;
        float dist = length(c - cameraPosition);
        float radius = max(aCentre.w, aLook.y * dist / uPixel);
        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        // A reflection in moving water is a tall broken streak.
        vec2 stretch = vMirror > 0.5 ? vec2(0.55, 3.2) : vec2(1.0);
        vQuad = position.xy;
        vWorld = c + (right * position.x * stretch.x + up * position.y * stretch.y) * radius;
        vSoft = aCentre.w * 0.8 + 2.5;
        vColor = aTint * aLook.x * pow(aCentre.w / radius, 0.75) * transmit(cameraPosition, c);
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vQuad;
      varying vec3 vWorld;
      varying vec3 vColor;
      varying float vMirror;
      varying float vSoft;
      ${HEADER}
      void main() {
        float r2 = dot(vQuad, vQuad);
        if (r2 > 1.0) discard;
        float glow = (exp(-r2 * 22.0) * 1.3 + exp(-sqrt(r2) * 3.4) * 0.55) * (1.0 - r2);
        float seen;
        if (vMirror > 0.5) {
          vec3 dir = normalize(vWorld - cameraPosition);
          vec2 onSea = (cameraPosition + dir * seaDistance(dir)).xz;
          float glitter = smoothstep(0.35, 0.8, vnoise(onSea * vec2(0.9, 0.35) + vec2(uTime * 0.6, -uTime * 0.25)));
          seen = mirrorClearance(vWorld) * (0.25 + 1.6 * glitter);
        } else {
          seen = clearance(vWorld, vSoft);
        }
        gl_FragColor = vec4(vColor * glow * seen, 0.0);
      }`,
  });
  const base = slots(ctx, geometry, material, total, order);
  const write = (slot: number, g: Glow, intensity: number, mirror: number) => {
    centre.set([g.x, g.y, g.z, g.radius], slot * 4);
    look.set([intensity, g.minPixels, mirror, 0], slot * 4);
    tint.set([g.r, g.g, g.b], slot * 3);
  };
  return {
    ...base,
    set(i, g, mirror) {
      write(i, g, g.intensity, 0);
      write(count + i, g, g.intensity * mirror, 1);
    },
  };
}

export interface Strand {
  from: { x: number; y: number; z: number };
  to: { x: number; y: number; z: number };
  /** Rise of the arc at its middle, in metres. */
  lift: number;
  width: number;
  minPixels: number;
  /** Fades with height above `from` over this many metres. 0 keeps it even. */
  fade: number;
  /** Fades out with distance from the camera, gone at this many metres. 0 never fades. */
  reach: number;
  intensity: number;
  /** 0..1 of the arc drawn so far, from `from`. */
  drawn: number;
  /** Brightness of the travelling head while it draws. */
  head: number;
  r: number;
  g: number;
  b: number;
}

export interface Strands extends Slots {
  set(i: number, strand: Strand, mirror: number): void;
}

const STRAND_SEGMENTS = 96;

export function createStrands(ctx: RenderContext, count: number, order: number): Strands {
  const geometry = new InstancedBufferGeometry();
  const positions = new Float32Array((STRAND_SEGMENTS + 1) * 2 * 3);
  const index: number[] = [];
  for (let i = 0; i <= STRAND_SEGMENTS; i++) {
    positions.set([i / STRAND_SEGMENTS, -1, 0, i / STRAND_SEGMENTS, 1, 0], i * 6);
    if (i < STRAND_SEGMENTS) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setIndex(index);
  const total = count * 2;
  const from = dynamic(geometry, 'aFrom', 4, total);
  const to = dynamic(geometry, 'aTo', 4, total);
  const width = dynamic(geometry, 'aWidth', 4, total);
  const draw = dynamic(geometry, 'aDraw', 4, total);
  const tint = dynamic(geometry, 'aTint', 3, total);
  const material = new ShaderMaterial({
    ...fxMaterial(ADDITIVE),
    side: DoubleSide,
    uniforms: lightUniforms(ctx),
    vertexShader: /* glsl */ `
      attribute vec4 aFrom;
      attribute vec4 aTo;
      attribute vec4 aWidth;
      attribute vec4 aDraw;
      attribute vec3 aTint;
      uniform float uPixel;
      ${AIR_GLSL}
      ${TRANSMIT_GLSL}
      varying vec3 vWorld;
      varying vec3 vColor;
      varying vec2 vAlong;
      varying vec4 vDraw;
      varying float vMirror;
      varying float vLength;
      varying float vCore;
      vec3 curve(float s) {
        vec3 p = mix(aFrom.xyz, aTo.xyz, s) + vec3(0.0, aTo.w * 4.0 * s * (1.0 - s), 0.0);
        if (aWidth.z > 0.5) p.y = -p.y;
        return p;
      }
      void main() {
        if (aDraw.x <= 0.0) { ${OFFSCREEN} }
        float s = position.x;
        vec3 p = curve(s);
        vec3 tangent = curve(min(s + 0.01, 1.0)) - curve(max(s - 0.01, 0.0));
        vec3 toCamera = cameraPosition - p;
        float dist = length(toCamera);
        float w = max(aWidth.x, aWidth.y * dist / uPixel);
        // Held to a few pixels far away, the ribbon spreads the same light thinner instead of thinning to a scratch.
        vCore = aWidth.x / w;
        vec3 side = normalize(cross(tangent, toCamera) + 1e-5);
        vWorld = p + side * w * 0.5 * position.y;
        vAlong = vec2(s, position.y);
        vDraw = aDraw;
        vMirror = aWidth.z;
        vLength = length(aTo.xyz - aFrom.xyz);
        float climb = aWidth.w > 0.0 ? exp(-max(abs(p.y) - abs(aFrom.y), 0.0) / aWidth.w) : 1.0;
        float near = (aDraw.w > 0.0 ? 1.0 - smoothstep(aDraw.w * 0.35, aDraw.w, dist) : 1.0) * smoothstep(6.0, 40.0, dist);
        vColor = aTint * aDraw.x * vCore * climb * near * transmit(cameraPosition, p);
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vWorld;
      varying vec3 vColor;
      varying vec2 vAlong;
      varying vec4 vDraw;
      varying float vMirror;
      varying float vLength;
      varying float vCore;
      ${HEADER}
      void main() {
        float s = vAlong.x;
        float y = vAlong.y;
        float across = exp(-y * y * 4.0) * (1.0 - y * y) + vCore * 0.8 * exp(-y * y * 26.0);
        float drawn = vDraw.y;
        float mask = smoothstep(drawn + 0.004, drawn - 0.004, s);
        float head = vDraw.z * exp(-pow((s - drawn) * vLength / 6.0, 2.0)) * step(drawn, 0.999);
        // A slow glint travels along every thread, so even still ones hum.
        float glint = 0.8 + 0.2 * sin(s * vLength / 14.0 - uTime * 2.2);
        float ends = smoothstep(0.0, 0.015, s) * smoothstep(1.0, 0.985, s);
        float seen;
        if (vMirror > 0.5) {
          vec3 dir = normalize(vWorld - cameraPosition);
          vec2 onSea = (cameraPosition + dir * seaDistance(dir)).xz;
          seen = mirrorClearance(vWorld) * (0.2 + 1.5 * smoothstep(0.35, 0.8, vnoise(onSea * vec2(0.9, 0.3) + vec2(uTime * 0.6, 0.0))));
        } else {
          seen = clearance(vWorld, 1.5);
        }
        gl_FragColor = vec4(vColor * across * (mask * glint + head) * ends * seen, 0.0);
      }`,
  });
  const base = slots(ctx, geometry, material, total, order);
  const write = (slot: number, s: Strand, intensity: number, mirror: number) => {
    from.set([s.from.x, s.from.y, s.from.z, 0], slot * 4);
    to.set([s.to.x, s.to.y, s.to.z, s.lift], slot * 4);
    width.set([s.width, s.minPixels, mirror, s.fade], slot * 4);
    draw.set([intensity, s.drawn, s.head, s.reach], slot * 4);
    tint.set([s.r, s.g, s.b], slot * 3);
  };
  return {
    ...base,
    set(i, s, mirror) {
      write(i, s, s.intensity, 0);
      write(count + i, s, s.intensity * mirror, 1);
    },
  };
}

export interface Pool {
  x: number;
  y: number;
  z: number;
  /** How far the light can reach, in metres. */
  reach: number;
  /** Seconds since the rings set out, below 0 for none. */
  rings: number;
  ringStrength: number;
  /** 0..1 of a breath drawn inward from the water, 0 for none. */
  inhale: number;
  /** Steady pool of light round the centre. */
  halo: number;
  /** Metres the halo spreads. */
  spread: number;
  /** A lamp hung above the centre, lighting the sea and the stone that face it. */
  lamp: number;
  /** Height of the lamp above the centre, metres. */
  lampHeight: number;
  r: number;
  g: number;
  b: number;
}

export interface Pools extends Slots {
  set(i: number, pool: Pool): void;
}

/** Speed of the rings over the sea, metres a second, and the gap between them in seconds. */
const RING_SPEED = 48;
const RING_GAP = 0.45;

export function createPools(ctx: RenderContext, count: number, order: number): Pools {
  const geometry = new InstancedBufferGeometry();
  const sphere = new IcosahedronGeometry(1.08, 2);
  geometry.index = sphere.index;
  geometry.setAttribute('position', sphere.getAttribute('position'));
  const centre = dynamic(geometry, 'aCentre', 4, count);
  const ring = dynamic(geometry, 'aRing', 4, count);
  const tint = dynamic(geometry, 'aTint', 4, count);
  const lamp = dynamic(geometry, 'aLamp', 2, count);
  const material = new ShaderMaterial({
    ...fxMaterial(ADDITIVE),
    side: BackSide,
    uniforms: lightUniforms(ctx),
    vertexShader: /* glsl */ `
      attribute vec4 aCentre;
      attribute vec4 aRing;
      attribute vec4 aTint;
      attribute vec2 aLamp;
      varying vec3 vWorld;
      varying vec4 vCentre;
      varying vec4 vRing;
      varying vec4 vTint;
      varying vec2 vLamp;
      void main() {
        if (aCentre.w <= 0.0) { ${OFFSCREEN} }
        vCentre = aCentre;
        vRing = aRing;
        vTint = aTint;
        vLamp = aLamp;
        // Flattened: the light lives near the sea and low stone, and up to its lamp.
        vWorld = aCentre.xyz + position * vec3(aCentre.w, max(aCentre.w * 0.25, aLamp.y * 1.3), aCentre.w);
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vWorld;
      varying vec4 vCentre;
      varying vec4 vRing;
      varying vec4 vTint;
      varying vec2 vLamp;
      ${HEADER}
      float band(float x, float w) { return exp(-x * x / (w * w)); }
      void main() {
        vec2 uv = screenUv();
        vec3 dir = normalize(vWorld - cameraPosition);
        float tStone = stoneDistance(uv, dir);
        float tSea = seaDistance(dir);
        float t = min(tStone, tSea);
        vec3 p = cameraPosition + dir * t;
        float reach = vCentre.w;
        float d = length(p.xz - vCentre.xz);
        if (d > reach) discard;
        float sea = step(tSea, tStone);
        float hug = exp(-max(p.y - max(vCentre.y, 0.0), 0.0) / 7.0);
        vec2 swell = p.xz + vec2(uTime * 0.7, uTime * 0.4);
        float sparkle = smoothstep(0.4, 0.9, vnoise(swell * vec2(2.2, 1.4))) * smoothstep(0.3, 0.8, vnoise(swell * vec2(6.1, 4.3) + 9.0));
        // Far off, the glints are finer than a pixel: keep their average, not their noise.
        sparkle = mix(sparkle, 0.1, smoothstep(60.0, 260.0, t));
        // On the sea, light breaks into glitter; a travelling band keeps more of its body so it reads as one wave.
        float glitter = mix(1.0, 0.08 + 3.2 * sparkle, sea);
        float body = mix(0.3, 0.35 + 1.8 * sparkle, sea);

        float travelling = 0.0;
        float rings = vRing.x;
        if (rings > 0.0) {
          for (int k = 0; k < 3; k++) {
            float rk = ${RING_SPEED.toFixed(1)} * (rings - float(k) * ${RING_GAP.toFixed(2)});
            if (rk <= 0.0) break;
            float w = 0.8 + rk * 0.02;
            float fade = 1.0 - smoothstep(reach * 0.4, reach * 0.95, rk);
            travelling += band(d - rk, w) * fade * pow(0.5, float(k)) * body;
          }
          travelling *= vRing.y;
        }
        if (vRing.z > 0.0) {
          float ri = (1.0 - vRing.z) * reach * 0.7;
          travelling += band(d - ri, 1.5 + ri * 0.05) * smoothstep(0.0, 0.25, vRing.z) * (0.5 + 1.8 * vRing.z) * body;
        }
        float light = (travelling + vRing.w * exp(-d / vTint.w) * glitter) * hug;
        if (vLamp.x > 0.0) {
          vec3 toLamp = vCentre.xyz + vec3(0.0, vLamp.y, 0.0) - p;
          float far = length(toLamp);
          vec3 normal = sea > 0.5 ? vec3(0.0, 1.0, 0.0) : normalize(cross(dFdx(p), dFdy(p)));
          if (dot(normal, dir) > 0.0) normal = -normal;
          float facing = max(dot(normal, toLamp / far), 0.0);
          float k2 = vTint.w * vTint.w;
          light += vLamp.x * k2 / (k2 + far * far) * mix(facing, glitter * 0.6, sea);
        }
        light *= smoothstep(reach, reach * 0.8, d);
        gl_FragColor = vec4(vTint.rgb * light * transmit(cameraPosition, p), 0.0);
      }`,
  });
  const base = slots(ctx, geometry, material, count, order);
  return {
    ...base,
    set(i, p) {
      centre.set([p.x, p.y, p.z, p.reach], i * 4);
      ring.set([p.rings, p.ringStrength, p.inhale, p.halo], i * 4);
      tint.set([p.r, p.g, p.b, p.spread], i * 4);
      lamp.set([p.lamp, p.lampHeight], i * 2);
    },
  };
}
