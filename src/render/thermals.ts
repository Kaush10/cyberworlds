import { BackSide, BufferAttribute, BufferGeometry, CylinderGeometry, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, Points, Vector4 } from 'three';
import { damp, random } from '../sim/math';
import type { IsOpen, Thermal } from '../sim/flow';
import { type AirKit, fxMaterial, type Uniforms } from './airkit';
import { LAYER, onLayer, type Piece, type RenderContext } from './contract';

/** Every updraft shader sees the columns as uniform arrays indexed by an instance attribute. */
const COLUMNS_GLSL = /* glsl */ `
uniform vec4 uColumn[THERMALS];
uniform float uOpen[THERMALS];
`;

/**
 * The column itself: an analytic volume of warm air. It is laid over the scene rather than added to it, so it shows
 * against stone, water and shadow and all but vanishes against the bright sky.
 */
function columns(kit: AirKit, thermals: readonly Thermal[], uniforms: Uniforms): Mesh {
  const base = new CylinderGeometry(1, 1, 1, 32, 1, false).translate(0, 0.5, 0);
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute('position', base.getAttribute('position'));
  geometry.setIndex(base.getIndex());
  const column = new Float32Array(thermals.length);
  thermals.forEach((_, i) => (column[i] = i));
  geometry.setAttribute('aColumn', new InstancedBufferAttribute(column, 1));
  geometry.instanceCount = thermals.length;
  const material = fxMaterial(kit, {
    side: BackSide,
    depthTest: false,
    defines: { THERMALS: thermals.length },
    uniforms,
    vertex: /* glsl */ `
      ${COLUMNS_GLSL}
      attribute float aColumn;
      varying vec3 vWorld;
      flat varying int vK;
      void main() {
        vK = int(aColumn);
        vec4 c = uColumn[vK];
        float reach = c.z * 1.5;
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
        float reach = c.z * 1.5;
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
        float sigma = c.z * 0.6;
        float qa2 = max(qa, 1e-5);
        float tm = -qb / qa2;
        float k = sqrt(qa2) / sigma;
        float nearest = exp(-max(qc + reach * reach - qb * qb / qa2, 0.0) / (sigma * sigma));
        float piece = (t1 - t0) * 0.25;
        float sum = 0.0;
        float crown = 0.0;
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
          // Broad slow billows winding upward, and a quick heat shimmer climbing the same spiral.
          float billow = 0.7 + 0.3 * sin(ang * 2.0 - p.y * 0.03 - uClock * 0.3 + sin(p.y * 0.011 + uClock * 0.09) * 2.0);
          float shimmer = 0.92 + 0.08 * sin(p.y * 0.3 - ang * 2.0 - uClock * 3.1 + sin(p.y * 0.07 + ang * 3.0 + uClock * 0.7) * 2.2);
          float grown = 1.0 - smoothstep(open * 1.1 - 0.15, open * 1.1, h);
          float profile = smoothstep(0.0, 0.1, h) * (1.0 - smoothstep(0.7, 1.0, h)) * grown;
          float w = mass * profile * billow * shimmer * smoothstep(8.0, 70.0, a + piece * 0.5);
          sum += w;
          crown += w * smoothstep(0.55, 0.9, h);
        }
        float depth = sum * 0.013 * (1.3 - 0.3 * uAwaken) * open;
        float alpha = 1.0 - exp(-depth);
        // Riding inside, the air stays clear enough to see out of.
        alpha *= 1.0 - 0.55 * (1.0 - smoothstep(c.z * 0.6, c.z * 1.2, length(o))) * step(ro.y, top);
        vec3 mid = ro + rd * (t0 + t1) * 0.5;
        // A beacon from across the realm: distance thins it less than it would thin plain air.
        alpha *= 1.0 + smoothstep(250.0, 900.0, t0);
        float sun = min(phaseHG(dot(rd, uSunDir), 0.45), 4.0);
        vec3 gold = mix(vec3(1.0, 0.93, 0.82), vec3(1.0, 0.74, 0.4), crown / max(sum, 1e-4) * (0.5 + 0.5 * uAwaken));
        // The awakened sun is far stronger; the column keeps about the same standing against the sky in both.
        vec3 light = (uSunColor * (0.3 + 0.2 * sun) * (1.0 - 0.45 * uAwaken) + skyRadiance(vec3(0.0, 1.0, 0.0)) * 0.6) * gold;
        gl_FragColor = vec4(light * alpha * airClear(ro, mid), alpha * 0.6);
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
function fluff(kit: AirKit, count: number, perColumn: number, near: number, uniforms: Uniforms): Points {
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
    uniforms,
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
        float gilt = 0.0;
        if (aColumn < 0.0) {
          vec3 drift = vec3(sin(uClock * 0.4 + w * 30.0), 0.0, cos(uClock * 0.33 + w * 20.0)) * 1.5;
          vec3 at = s * NEAR_BOX + vec3(0.0, uClock * (6.0 + 8.0 * s.y), 0.0) + drift;
          p = cameraPosition + mod(at - cameraPosition, NEAR_BOX) - NEAR_BOX * 0.5;
          fade = warmth(p) * (1.0 - smoothstep(NEAR_BOX * 0.3, NEAR_BOX * 0.5, length(p - cameraPosition)));
        } else {
          int k = int(aColumn);
          vec4 c = uColumn[k];
          float life = fract(s.x + uClock * (6.0 + 7.0 * s.y) / c.w);
          float y = life * c.w;
          // Most climb three slow helical arms, about a turn from the water to the crown; the rest drift loose.
          float arm = floor(w * 5.0);
          float a = arm * 2.0944 + y * 0.022 + uClock * 0.08 + (s.z - 0.5) * 0.6;
          float r = c.z * (0.45 + 0.15 * life) + (s.z - 0.5) * 7.0;
          if (arm > 2.5) {
            a = s.z * 6.2832 + uClock * 0.1 + y * 0.012;
            r = c.z * 0.85 * sqrt(fract(w * 5.0));
          }
          r += 1.5 * sin(uClock * 0.7 + s.z * 40.0);
          p = vec3(c.x, y, c.y) + vec3(cos(a), 0.0, sin(a)) * r;
          p.y += sin(uClock * 1.3 + s.x * 30.0) * 0.6;
          fade = smoothstep(0.0, 0.05, life) * (1.0 - smoothstep(0.85, 1.0, life)) * uOpen[k];
          gilt = smoothstep(0.5, 0.95, life) * (0.5 + 0.5 * uAwaken);
        }
        vec4 mv = viewMatrix * vec4(p, 1.0);
        vViewZ = -mv.z;
        float size = (0.09 + 0.16 * s.y) * (aColumn < 0.0 ? 0.6 : 1.0) * projectionMatrix[1][1] * uResolution.y * 0.5 / max(vViewZ, 0.1);
        float px = max(size, 1.6);
        vec3 toCam = cameraPosition - p;
        vAlpha = fade * min(1.0, (size * size) / (px * px) * 3.0) * smoothstep(0.5, 2.0, length(toCam));
        vColor = airLight(-normalize(toCam), 0.72) * mix(vec3(1.0, 0.95, 0.85), vec3(1.0, 0.72, 0.38), gilt) * airClear(cameraPosition, p);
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
        gl_FragColor = vec4(vColor * a * 1.8, a * 0.3);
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
