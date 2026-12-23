import {
  BackSide,
  BufferAttribute,
  CylinderGeometry,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  Points,
  BufferGeometry,
  Vector4,
} from 'three';
import type { Thermal } from '../sim/flow';
import { damp, random } from '../sim/math';
import type { IsOpen } from '../sim/flow';
import { type AirKit, fxMaterial } from './airkit';
import { LAYER, onLayer, type Piece, type RenderContext } from './contract';

const STRANDS = 12;
const RINGS = 4;
const RIBBON_SEGMENTS = 48;
const RING_SEGMENTS = 128;

/** Every updraft shader sees the columns as uniform arrays indexed by an instance attribute. */
const COLUMNS_GLSL = /* glsl */ `
uniform vec4 uColumn[THERMALS];
uniform float uOpen[THERMALS];
`;

const strip = (segments: number): BufferAttribute => {
  const uv = new Float32Array((segments + 1) * 6);
  for (let i = 0; i <= segments; i++) uv.set([i / segments, -1, 0, i / segments, 1, 0], i * 6);
  return new BufferAttribute(uv, 3);
};

const stripIndex = (segments: number): number[] => {
  const index: number[] = [];
  for (let i = 0; i < segments; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  return index;
};

/** Helical streamers of light rising up each column, each a turn or so long, fading in and out as they climb. */
function ribbons(kit: AirKit, count: number, uniforms: object): Mesh {
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute('position', strip(RIBBON_SEGMENTS));
  geometry.setIndex(stripIndex(RIBBON_SEGMENTS));
  const rand = random(11);
  const strand = new Float32Array(count * STRANDS * 4);
  for (let t = 0; t < count; t++)
    for (let s = 0; s < STRANDS; s++) strand.set([t, (s / STRANDS) * 6.283 + rand() * 0.8, rand(), (s + rand() * 0.7) / STRANDS], (t * STRANDS + s) * 4);
  geometry.setAttribute('aStrand', new InstancedBufferAttribute(strand, 4));
  geometry.instanceCount = count * STRANDS;
  const material = fxMaterial(kit, {
    defines: { THERMALS: count },
    uniforms: uniforms as never,
    vertex: /* glsl */ `
      ${COLUMNS_GLSL}
      attribute vec4 aStrand;
      varying vec3 vColor;
      varying float vSide;
      varying float vGlow;
      void main() {
        int k = int(aStrand.x);
        vec4 c = uColumn[k];
        float u = position.x;
        float seed = aStrand.z;
        float span = 90.0 + 80.0 * seed;
        float pitch = 230.0 + 120.0 * fract(seed * 7.3);
        float climb = 9.0 + 6.0 * fract(seed * 3.1);
        float travel = c.w + span;
        float head = fract(aStrand.w + uClock * climb / travel) * travel;
        float y = head - u * span;
        float a = aStrand.y + y / pitch * 6.2832 + uClock * 0.05;
        float h = clamp(y / c.w, 0.0, 1.0);
        float r = c.z * (0.3 + 0.45 * fract(seed * 13.7)) * (0.75 + 0.5 * h);
        vec3 p = vec3(c.x + cos(a) * r, y, c.y + sin(a) * r);
        float da = 6.2832 / pitch;
        vec3 tangent = normalize(vec3(-sin(a) * r * da, 1.0, cos(a) * r * da));
        vec3 toCam = cameraPosition - p;
        float dist = length(toCam);
        float width = 0.7;
        float keep = pixelFloor(width, dist, 1.3);
        p += normalize(cross(tangent, toCam)) * position.y * width;

        float open = uOpen[k];
        float grown = 1.0 - smoothstep(open * 1.1 - 0.1, open * 1.1, h);
        float along = pow(sin(3.14159 * u), 1.5);
        float ends = smoothstep(0.0, 0.05, y / c.w) * (1.0 - smoothstep(0.7, 1.0, y / c.w));
        // Far away the column itself carries the read; the streamers only sparkle in it.
        vGlow = keep * along * ends * grown * mix(1.0, 0.35, smoothstep(150.0, 700.0, dist));
        vColor = airLight(-toCam / dist, 0.55) * airClear(cameraPosition, p);
        vSide = position.y;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragment: /* glsl */ `
      varying vec3 vColor;
      varying float vSide;
      varying float vGlow;
      void main() {
        float across = exp(-vSide * vSide * 3.0);
        gl_FragColor = vec4(vColor * across * vGlow * 0.45, 0.0);
      }`,
  });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  return mesh;
}

/** Slow rings of brighter air drifting up each column. They flare and widen around the craft as it climbs through. */
function rings(kit: AirKit, count: number, uniforms: object): Mesh {
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute('position', strip(RING_SEGMENTS));
  geometry.setIndex(stripIndex(RING_SEGMENTS));
  const rand = random(23);
  const ring = new Float32Array(count * RINGS * 4);
  for (let t = 0; t < count; t++) for (let r = 0; r < RINGS; r++) ring.set([t, (r + rand() * 0.8) / RINGS, rand(), rand()], (t * RINGS + r) * 4);
  geometry.setAttribute('aRing', new InstancedBufferAttribute(ring, 4));
  geometry.instanceCount = count * RINGS;
  const material = fxMaterial(kit, {
    defines: { THERMALS: count },
    uniforms: uniforms as never,
    vertex: /* glsl */ `
      ${COLUMNS_GLSL}
      attribute vec4 aRing;
      varying vec3 vColor;
      varying float vAcross;
      varying float vAlong;
      varying float vGlow;
      varying float vViewZ;
      void main() {
        int k = int(aRing.x);
        vec4 c = uColumn[k];
        float life = fract(aRing.y + uClock * (5.5 + 1.5 * aRing.z) / c.w);
        float y = life * c.w * 0.9 + 6.0;
        vec2 craft = uCraftPos.xz - c.xy;
        float inside = 1.0 - smoothstep(c.z * 0.7, c.z * 1.25, length(craft));
        float near = (uCraftPos.y - y) / 16.0;
        float boost = inside * exp(-near * near);
        float a = position.x * 6.2832;
        float r = c.z * (0.78 + 0.08 * sin(aRing.w * 6.0 + uClock * 0.3)) * (1.0 + 0.3 * boost);
        float band = 1.4 + 1.6 * boost;
        // A shallow cone, so the ring still reads edge-on and from directly below.
        vec3 p = vec3(c.x, y, c.y) + vec3(cos(a), 0.0, sin(a)) * (r + position.y * band * 0.8) + vec3(0.0, position.y * band, 0.0);
        vec3 toCam = cameraPosition - p;
        float dist = length(toCam);
        float fade = smoothstep(0.0, 0.12, life) * (1.0 - smoothstep(0.7, 1.0, life)) * uOpen[k];
        float keep = clamp(band * projectionMatrix[1][1] * uResolution.y * 0.25 / dist, 0.0, 1.0);
        vGlow = fade * mix(0.35, 1.0, keep) * mix(1.0, 0.4, smoothstep(200.0, 800.0, dist)) * (1.0 + 3.5 * boost);
        vColor = airLight(-toCam / dist, 0.5) * airClear(cameraPosition, p);
        vAcross = position.y;
        vAlong = a;
        vec4 mv = viewMatrix * vec4(p, 1.0);
        vViewZ = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragment: /* glsl */ `
      varying vec3 vColor;
      varying float vAcross;
      varying float vAlong;
      varying float vGlow;
      varying float vViewZ;
      void main() {
        float across = exp(-vAcross * vAcross * 4.0);
        // Faint graduations, like the scale of an old instrument.
        float tick = 0.75 + 0.25 * smoothstep(0.6, 0.95, cos(vAlong * 36.0));
        float glow = across * tick * vGlow * softDepth(vViewZ, 6.0);
        gl_FragColor = vec4(vColor * glow * 0.13, 0.0);
      }`,
  });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  return mesh;
}

/** The column itself: an analytic volume of pale warm air, readable as a luminous pillar from across the realm. */
function columns(kit: AirKit, thermals: readonly Thermal[], uniforms: object): Mesh {
  const base = new CylinderGeometry(1, 1, 1, 32, 1, false).translate(0, 0.5, 0);
  const geometry = new InstancedBufferGeometry().copy(base as unknown as InstancedBufferGeometry);
  base.dispose();
  const column = new Float32Array(thermals.length);
  thermals.forEach((_, i) => (column[i] = i));
  geometry.setAttribute('aColumn', new InstancedBufferAttribute(column, 1));
  geometry.instanceCount = thermals.length;
  const material = fxMaterial(kit, {
    side: BackSide,
    depthTest: false,
    defines: { THERMALS: thermals.length },
    uniforms: uniforms as never,
    vertex: /* glsl */ `
      ${COLUMNS_GLSL}
      attribute float aColumn;
      varying vec3 vWorld;
      flat varying int vK;
      void main() {
        vK = int(aColumn);
        vec4 c = uColumn[vK];
        float reach = c.z * 1.15;
        vWorld = vec3(c.x, 0.0, c.y) + position * vec3(reach, c.w * 1.04, reach);
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragment: /* glsl */ `
      ${COLUMNS_GLSL}
      varying vec3 vWorld;
      flat varying int vK;
      float erfApprox(float x) {
        x = clamp(x, -3.0, 3.0);
        return tanh(1.1284 * x + 0.1009 * x * x * x);
      }
      void main() {
        vec4 c = uColumn[vK];
        float open = uOpen[vK];
        if (open < 0.002) discard;
        float reach = c.z * 1.15;
        float top = c.w * 1.04;
        vec3 ro = cameraPosition;
        vec3 rd = normalize(vWorld - ro);
        // Enter and leave the cylinder, then the slab between the water and the top.
        vec2 o = ro.xz - c.xy;
        float qa = dot(rd.xz, rd.xz);
        float qb = dot(o, rd.xz);
        float qc = dot(o, o) - reach * reach;
        float disc = qb * qb - qa * qc;
        if (disc <= 0.0) discard;
        float root = sqrt(disc);
        float t0 = (-qb - root) / qa;
        float t1 = (-qb + root) / qa;
        float y0 = (0.0 - ro.y) / rd.y;
        float y1 = (top - ro.y) / rd.y;
        t0 = max(t0, min(y0, y1));
        t1 = min(t1, max(y0, y1));
        vec3 forward = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
        float scene = sceneDepth(gl_FragCoord.xy / uResolution) / max(dot(rd, forward), 1e-3);
        t0 = max(t0, 0.0);
        t1 = min(t1, scene);
        if (t1 <= t0) discard;

        // The radial falloff is integrated exactly along each of a few pieces of the ray, so there is no grain.
        float sigma = c.z * 0.42;
        float qa2 = max(qa, 1e-5);
        float tm = -qb / qa2;
        float k = sqrt(qa2) / sigma;
        float nearest = exp(-max(qc + reach * reach - qb * qb / qa2, 0.0) / (sigma * sigma));
        float piece = (t1 - t0) * 0.25;
        float sum = 0.0;
        float shimmer = 0.0;
        float before = erfApprox(k * (t0 - tm));
        for (float i = 0.0; i < 4.0; i++) {
          float a = t0 + i * piece;
          float after = erfApprox(k * (a + piece - tm));
          float mass = nearest * 0.8862 / k * (after - before);
          before = after;
          vec3 p = ro + rd * (a + piece * 0.5);
          vec2 d = p.xz - c.xy;
          float h = p.y / top;
          float ang = atan(d.y, d.x);
          // Long wisps winding upward with the ribbons.
          float wisp = 0.62 + 0.38 * sin(ang * 3.0 - p.y * 0.045 - uClock * 0.35 + sin(p.y * 0.013 + uClock * 0.11) * 2.0);
          float grown = 1.0 - smoothstep(open * 1.1 - 0.15, open * 1.1, h);
          float profile = smoothstep(0.0, 0.08, h) * (1.0 - smoothstep(0.55, 1.0, h)) * grown;
          sum += mass * profile * wisp * smoothstep(8.0, 70.0, a + piece * 0.5);
          // Heat shimmer: fine flickering streaks just above the water.
          float low = 1.0 - smoothstep(4.0, 28.0, p.y);
          shimmer += mass * low * (0.5 + 0.5 * sin(ang * 23.0 + p.y * 1.3 - uClock * 9.0 + sin(uClock * 2.3 + ang * 7.0)));
        }
        float depth = sum * 0.011 * open;
        float alpha = 1.0 - exp(-depth);
        vec3 mid = ro + rd * (t0 + t1) * 0.5;
        // A beacon from across the realm: distance thins it less than it would thin plain air.
        alpha *= 1.0 + 1.2 * smoothstep(250.0, 900.0, t0);
        float sun = min(phaseHG(dot(rd, uSunDir), 0.45), 4.0);
        vec3 light = uSunColor * (0.22 + 0.18 * sun) * vec3(1.0, 0.93, 0.82) + skyRadiance(vec3(0.0, 1.0, 0.0)) * 0.7;
        vec3 color = light * alpha + light * shimmer * 0.0012 * open;
        gl_FragColor = vec4(color * airClear(ro, mid), alpha * 0.2);
      }`,
  });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return mesh;
}

/** Metres across the box of fluff that travels with the camera, dense enough to feel from inside a column. */
const NEAR_BOX = '44.0';

/**
 * Seed fluff and bright dust carried up each column. Most of it rides a column; the rest is a dense cloud
 * wrapped round the camera that only shows where it stands inside warm air.
 */
function fluff(kit: AirKit, count: number, perColumn: number, near: number, uniforms: object): Points {
  const geometry = new BufferGeometry();
  const rand = random(37);
  const total = count * perColumn + near;
  const seed = new Float32Array(total * 3);
  const column = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    seed.set([rand(), rand(), rand()], i * 3);
    column[i] = i < count * perColumn ? Math.floor(i / perColumn) : -1;
  }
  geometry.setAttribute('position', new BufferAttribute(seed, 3));
  geometry.setAttribute('aColumn', new BufferAttribute(column, 1));
  const material = fxMaterial(kit, {
    defines: { THERMALS: count, NEAR_BOX },
    uniforms: uniforms as never,
    vertex: /* glsl */ `
      ${COLUMNS_GLSL}
      attribute float aColumn;
      varying vec3 vColor;
      varying float vAlpha;
      varying float vViewZ;

      /** How deep inside any open column a point is. */
      float warmth(vec3 p) {
        float best = 0.0;
        for (int k = 0; k < THERMALS; k++) {
          vec4 c = uColumn[k];
          float inside = 1.0 - smoothstep(c.z * 0.55, c.z * 1.05, length(p.xz - c.xy));
          float span = smoothstep(2.0, 14.0, p.y) * (1.0 - smoothstep(c.w * 0.75, c.w, p.y));
          best = max(best, inside * span * uOpen[k]);
        }
        return best;
      }

      void main() {
        vec3 s = position;
        float w = fract(s.x * 7.13 + s.y * 3.71);
        vec3 p;
        float fade;
        if (aColumn < 0.0) {
          vec3 drift = vec3(sin(uClock * 0.4 + w * 30.0), 0.0, cos(uClock * 0.33 + w * 20.0)) * 1.5;
          vec3 at = s * NEAR_BOX + vec3(0.0, uClock * (6.0 + 8.0 * s.y), 0.0) + drift;
          p = cameraPosition + mod(at - cameraPosition, NEAR_BOX) - NEAR_BOX * 0.5;
          fade = warmth(p) * (1.0 - smoothstep(NEAR_BOX * 0.3, NEAR_BOX * 0.5, length(p - cameraPosition)));
        } else {
          int k = int(aColumn);
          vec4 c = uColumn[k];
          float rise = 7.0 + 9.0 * s.y;
          float life = fract(s.x + uClock * rise / c.w);
          float y = life * c.w;
          float a = s.z * 6.2832 + uClock * (0.12 + 0.25 * w) + y * 0.012;
          float r = c.z * 0.85 * sqrt(w) + 2.0 * sin(uClock * 0.7 + s.z * 40.0);
          p = vec3(c.x, y, c.y) + vec3(cos(a), 0.0, sin(a)) * r;
          p.y += sin(uClock * 1.3 + s.x * 30.0) * 0.6;
          fade = smoothstep(0.0, 0.05, life) * (1.0 - smoothstep(0.8, 1.0, life)) * uOpen[k];
        }
        vec4 mv = viewMatrix * vec4(p, 1.0);
        vViewZ = -mv.z;
        float size = (0.09 + 0.16 * s.y) * (aColumn < 0.0 ? 0.6 : 1.0) * projectionMatrix[1][1] * uResolution.y * 0.5 / max(vViewZ, 0.1);
        float px = max(size, 1.6);
        vec3 toCam = cameraPosition - p;
        vAlpha = fade * min(1.0, (size * size) / (px * px) * 3.0) * smoothstep(0.5, 2.0, length(toCam));
        vColor = airLight(-normalize(toCam), 0.72) * vec3(1.0, 0.95, 0.85) * airClear(cameraPosition, p);
        gl_PointSize = min(px * 2.2, 40.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragment: /* glsl */ `
      varying vec3 vColor;
      varying float vAlpha;
      varying float vViewZ;
      void main() {
        vec2 d = gl_PointCoord * 2.0 - 1.0;
        float r2 = dot(d, d);
        if (r2 > 1.0) discard;
        float core = exp(-r2 * 10.0) + 0.25 * exp(-r2 * 2.5);
        float a = core * vAlpha * softDepth(vViewZ, 1.5);
        gl_FragColor = vec4(vColor * a * 1.2, a * 0.3);
      }`,
  });
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  return points;
}

/** Warm air the player can see from across the realm and wants to ride. */
export function createThermals(ctx: RenderContext, kit: AirKit, isOpen: IsOpen): Piece {
  const thermals = ctx.realm.thermals;
  if (thermals.length === 0) return { update: () => {}, dispose: () => {} };
  const uniforms = {
    uColumn: { value: thermals.map((t) => new Vector4(t.x, t.z, t.radius, t.top)) },
    uOpen: { value: thermals.map((t): number => (isOpen(t.opens) ? 1 : 0)) },
  };
  const parts = [
    columns(kit, thermals, uniforms),
    ribbons(kit, thermals.length, uniforms),
    rings(kit, thermals.length, uniforms),
    fluff(kit, thermals.length, Math.round(520 * kit.density), Math.round(450 * kit.density), uniforms),
  ];
  for (const part of parts) ctx.scene.add(onLayer(part, LAYER.fx));
  const open = uniforms.uOpen.value;
  return {
    update({ dt }) {
      thermals.forEach((t, i) => (open[i] = damp(open[i]!, isOpen(t.opens) ? 1 : 0, 0.35, dt)));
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
