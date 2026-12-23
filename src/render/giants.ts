import { BufferAttribute, BufferGeometry, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, Mesh } from 'three';
import { damp, smoothstep } from '../sim/math';
import { type AirKit, FRAME_GLSL, solidMaterial } from './airkit';
import { LAYER, onLayer, type Piece, type RenderContext } from './contract';

const HALF_SPAN = 30;
/** The planform is drawn at a 60 m span; the giants are grown from it. */
const GROWTH = 1.35;
const SPAN_STEPS = 20;
const CHORD_STEPS = 12;
const TAIL_STEPS = 14;
/** Floats per giant: position, beat, forward, bank, life, breath. */
const STRIDE = 10;
/** Seconds per wingbeat: one slow breath. */
const BREATH = 7.5;

/** The planform: leading and trailing edge, swept to a point at the fin tips, with two lobes at the head. */
const leading = (a: number) => -12 + 19 * a ** 1.35 - (a < 0.14 ? 2.6 * Math.sin((Math.PI * a) / 0.14) : 0);
const trailing = (a: number) => 10 - 3 * a - 4 * Math.sin(Math.PI * a);
const thickness = (a: number, v: number) => 2.6 * (1 - a) ** 1.6 * Math.sin(Math.PI * v) ** 0.7;

/** A ray-like glider: a lens-shaped body and fins, closed top and bottom, and a long whip of a tail. Forward is -Z. */
function gliderGeometry(): BufferGeometry {
  const position: number[] = [];
  const local: number[] = [];
  const index: number[] = [];
  const columns = SPAN_STEPS * 2 + 1;
  for (const [face, lift] of [
    [1, 0.6],
    [0, -0.4],
  ] as const) {
    const start = position.length / 3;
    for (let j = 0; j <= CHORD_STEPS; j++)
      for (let i = 0; i < columns; i++) {
        const u = i / SPAN_STEPS - 1;
        const a = Math.abs(u);
        const v = j / CHORD_STEPS;
        const z = leading(a) + (trailing(a) - leading(a)) * v;
        position.push(u * HALF_SPAN, thickness(a, v) * lift, z);
        local.push(u, v, face);
      }
    for (let j = 0; j < CHORD_STEPS; j++)
      for (let i = 0; i + 1 < columns; i++) {
        const a = start + j * columns + i;
        const b = a + 1;
        const c = a + columns;
        const d = c + 1;
        if (face === 1) index.push(a, c, b, b, c, d);
        else index.push(a, b, c, b, d, c);
      }
  }
  const tail = position.length / 3;
  for (let k = 0; k <= TAIL_STEPS; k++) {
    const t = k / TAIL_STEPS;
    const w = 0.7 * (1 - t) + 0.06;
    position.push(-w, 0.2, 9 + t * 32, w, 0.2, 9 + t * 32);
    local.push(0, t, 2, 0, t, 2);
  }
  for (let k = 0; k < TAIL_STEPS; k++) {
    const a = tail + k * 2;
    index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute('aLocal', new BufferAttribute(new Float32Array(local), 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

interface Giant {
  radius: number;
  height: number;
  speed: number;
  angle: number;
  beat: number;
}

/** Once the realm wakes, two vast slow gliders circle high above the lagoon, breathing light. */
export function createGiants(ctx: RenderContext, kit: AirKit): Piece {
  const centre = ctx.realm.sea.shelter;
  const giants: Giant[] = [
    { radius: 270, height: 300, speed: 8, angle: 0.4, beat: 0 },
    { radius: 200, height: 255, speed: 7, angle: 2.9, beat: 2.6 },
  ];
  const data = new Float32Array(giants.length * STRIDE);
  const buffer = new InstancedInterleavedBuffer(data, STRIDE);
  const geometry = new InstancedBufferGeometry().copy(gliderGeometry() as unknown as InstancedBufferGeometry);
  geometry.setAttribute('aSpot', new InterleavedBufferAttribute(buffer, 4, 0));
  geometry.setAttribute('aHeading', new InterleavedBufferAttribute(buffer, 4, 4));
  geometry.setAttribute('aLife', new InterleavedBufferAttribute(buffer, 2, 8));
  geometry.instanceCount = giants.length;
  const material = solidMaterial(kit, {
    vertex: /* glsl */ `
      ${FRAME_GLSL}
      attribute vec4 aSpot;
      attribute vec4 aHeading;
      attribute vec2 aLife;
      attribute vec3 aLocal;
      varying vec3 vWorld;
      varying vec3 vNormal;
      varying vec3 vLocal;
      varying vec2 vLife;
      void main() {
        vec3 p = position;
        vec3 n = normal;
        float beat = aSpot.w;
        float a = abs(aLocal.x);
        if (aLocal.z < 1.5) {
          // A slow stroke rolls back across the fins, deepest at the tips.
          float amp = 6.5 * pow(a, 1.6);
          float wave = beat - (p.z + 12.0) * 0.055;
          p.y += amp * sin(wave) + 0.6 * sin(beat * 2.0 - p.z * 0.1);
          float dydx = 6.5 * 1.6 * pow(max(a, 1e-3), 0.6) * sign(aLocal.x) / ${HALF_SPAN}.0 * sin(wave);
          float dydz = -amp * 0.055 * cos(wave);
          n = normalize(n + vec3(-dydx, 0.0, -dydz) * sign(n.y + 1e-4));
        } else {
          float t = aLocal.y;
          p.y += 2.2 * t * sin(beat - t * 3.5);
          p.x += 1.2 * t * sin(beat * 0.7 - t * 4.0);
        }
        mat3 frame = creatureFrame(aHeading.xyz, aHeading.w);
        vWorld = aSpot.xyz + frame * p * ${GROWTH};
        vNormal = frame * n;
        vLocal = aLocal;
        vLife = aLife;
        vec4 mv = viewMatrix * vec4(vWorld, 1.0);
        #include <clipping_planes_vertex>
        gl_Position = projectionMatrix * mv;
      }`,
    fragment: /* glsl */ `
      uniform vec3 uWaterDeep;
      varying vec3 vWorld;
      varying vec3 vNormal;
      varying vec3 vLocal;
      varying vec2 vLife;

      float hash21(vec2 p) {
        return hash11(dot(p, vec2(12.9898, 78.233)));
      }

      void main() {
        #include <clipping_planes_fragment>
        // Dissolves in from nothing as the realm wakes.
        if (hash21(floor(vLocal.xy * vec2(60.0, 30.0))) > vLife.x) discard;
        vec3 n = normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0);
        vec3 view = normalize(vWorld - cameraPosition);
        float a = abs(vLocal.x);
        float v = vLocal.y;
        vec3 albedo;
        vec3 glow = vec3(0.0);
        if (vLocal.z > 1.5) {
          albedo = vec3(0.1, 0.12, 0.13);
        } else if (vLocal.z > 0.5) {
          // Dark slate back with pale weathered spots, like old glaze.
          vec2 cell = vec2(a * 16.0, v * 9.0);
          vec2 f = fract(cell) - 0.5;
          float spot = step(0.7, hash21(floor(cell))) * smoothstep(0.32, 0.2, length(f));
          float chevron = smoothstep(0.05, 0.0, abs(v - 0.22 - a * 0.5)) * smoothstep(0.75, 0.2, a);
          albedo = mix(vec3(0.05, 0.075, 0.09), vec3(0.6, 0.62, 0.58), max(spot * 0.8, chevron * 0.7));
        } else {
          // Pale belly, darker margins, and rows of lanterns that swell with each breath.
          albedo = mix(vec3(0.78, 0.78, 0.74), vec3(0.2, 0.22, 0.24), smoothstep(0.72, 0.95, a) + smoothstep(0.85, 1.0, v));
          // Two lines of lanterns following the leading edge out along each fin.
          float lane = min(abs(v - 0.3), abs(v - 0.52));
          float row = step(0.12, a) * step(a, 0.88) * smoothstep(0.05, 0.0, lane);
          float dot = smoothstep(0.32, 0.12, abs(fract(a * 15.0) - 0.5));
          float lamp = row * dot;
          vec3 lantern = mix(vec3(0.5, 0.95, 0.88), vec3(1.0, 0.75, 0.42), smoothstep(0.3, 0.75, a));
          glow = lantern * (lamp * (1.2 + 5.0 * vLife.y) + smoothstep(0.75, 0.1, a) * 0.25 * vLife.y);
        }
        float sun = max(dot(n, uSunDir), 0.0);
        vec3 ambient = mix(uHorizon * 0.55 + uWaterDeep * 3.0, skyRadiance(vec3(0.0, 1.0, 0.0)), n.y * 0.5 + 0.5);
        // Thin fin edges glow amber when the sun is behind them.
        float thin = smoothstep(0.55, 1.0, a);
        float through = pow(max(dot(view, uSunDir), 0.0), 5.0) * thin;
        vec3 color = albedo * (uSunColor * sun * 0.33 + ambient * 0.85) + uSunColor * vec3(1.0, 0.6, 0.35) * through * 0.25 + glow;
        gl_FragColor = vec4(throughAir(color, cameraPosition, vWorld), 1.0);
      }`,
    uniforms: { uWaterDeep: kit.shared.uWaterDeep },
  });
  const mesh = onLayer(new Mesh(geometry, material), LAYER.opaque);
  mesh.frustumCulled = false;
  ctx.scene.add(mesh);

  let life = smoothstep(0.55, 0.95, ctx.game.world.awaken);
  let time = 0;
  const place = () => {
    for (let k = 0; k < giants.length; k++) {
      const g = giants[k]!;
      const o = k * STRIDE;
      const radius = g.radius * (1 + 0.08 * Math.sin(time * 0.013 + k * 2));
      // They come down out of the high sky as they wake.
      const y = g.height + 14 * Math.sin(time * 0.05 + k * 3) + (1 - life) * 140;
      data[o] = centre.x + Math.cos(g.angle) * radius;
      data[o + 1] = y;
      data[o + 2] = centre.z + Math.sin(g.angle) * radius;
      data[o + 3] = g.beat;
      data[o + 4] = -Math.sin(g.angle);
      data[o + 5] = 0.03 * Math.cos(g.beat);
      data[o + 6] = Math.cos(g.angle);
      data[o + 7] = -0.14;
      data[o + 8] = life;
      // The lanterns brighten on the downstroke.
      data[o + 9] = Math.max(0, Math.sin(g.beat - 0.6)) ** 3;
    }
    buffer.needsUpdate = true;
    mesh.visible = life > 0.002;
  };
  place();
  return {
    update({ dt }) {
      if (dt <= 0) return;
      time += dt;
      const goal = smoothstep(0.55, 0.95, ctx.game.world.awaken);
      life = Math.abs(goal - life) < 0.004 ? goal : damp(life, goal, 0.35, dt);
      for (const g of giants) {
        g.angle += (g.speed / g.radius) * dt;
        g.beat += ((Math.PI * 2) / BREATH) * dt;
      }
      place();
    },
    dispose() {
      mesh.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}
