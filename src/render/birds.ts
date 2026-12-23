import { BufferAttribute, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, Mesh } from 'three';
import { clamp, damp, random, type Vec3 } from '../sim/math';
import { type AirKit, FRAME_GLSL, solidMaterial } from './airkit';
import { LAYER, onLayer, type Piece, type RenderContext } from './contract';

/** Floats per bird in the instance buffer: position, flap phase, forward, bank, flap amount, tone. */
const STRIDE = 10;
const SHOULDER = 0.08;
const ELBOW = 0.62;
/** Birds react to the craft inside this many metres. */
const SHY = 55;
const SUBSTEP = 1 / 30;

/** A loose ring of birds wheeling round something tall. */
interface Flock {
  x: number;
  z: number;
  radius: number;
  low: number;
  high: number;
  speed: number;
  turn: 1 | -1;
  phase: number;
  /** The relay a ring wheels above, gathered only once that relay wakes. */
  relay?: number;
}

interface Bird {
  flock: Flock;
  /** Where a bird of a sleeping relay's ring rides meanwhile. */
  stray: Flock;
  /** Place in the ring: angle behind the leader, metres out, metres up. */
  lag: number;
  out: number;
  up: number;
  seed: number;
  p: Vec3;
  v: Vec3;
  bank: number;
  flap: number;
  phase: number;
}

/** One long-winged bird: a slim body, a fanned tail and two jointed wings. Forward is -Z. */
function birdGeometry(): InstancedBufferGeometry {
  const position: number[] = [];
  const normal: number[] = [];
  const tone: number[] = [];
  const index: number[] = [];
  const vertex = (x: number, y: number, z: number, nx: number, ny: number, nz: number, t: number) => {
    position.push(x, y, z);
    normal.push(nx, ny, nz);
    tone.push(t);
    return position.length / 3 - 1;
  };
  // Body: a six-sided spindle.
  const rings = [
    [-0.62, 0.0],
    [-0.5, 0.05],
    [-0.36, 0.075],
    [-0.1, 0.09],
    [0.18, 0.075],
    [0.42, 0.04],
    [0.58, 0.012],
  ] as const;
  const sides = 6;
  const start = position.length / 3;
  for (const [z, r] of rings)
    for (let s = 0; s < sides; s++) {
      const a = (s / sides) * Math.PI * 2;
      vertex(Math.cos(a) * r, Math.sin(a) * r * 0.85, z, Math.cos(a), Math.sin(a), 0, 0);
    }
  for (let i = 0; i + 1 < rings.length; i++)
    for (let s = 0; s < sides; s++) {
      const a = start + i * sides + s;
      const b = start + i * sides + ((s + 1) % sides);
      index.push(a, b, a + sides, b, b + sides, a + sides);
    }
  // Tail fan.
  const t0 = vertex(0, 0.01, 0.4, 0, 1, 0, 0.2);
  const t1 = vertex(-0.16, 0.0, 0.78, 0, 1, 0, 0.5);
  const t2 = vertex(0.16, 0.0, 0.78, 0, 1, 0, 0.5);
  const t3 = vertex(0, 0.0, 0.7, 0, 1, 0, 0.4);
  index.push(t0, t3, t1, t0, t2, t3);
  // Wings: span stations with leading and trailing edges, swept and tapering to a point.
  const stations = [
    [SHOULDER, -0.2, 0.2],
    [ELBOW, -0.22, 0.16],
    [1.05, -0.12, 0.1],
    [1.5, 0.08, 0.1],
  ] as const;
  for (const side of [-1, 1]) {
    const row: number[][] = [];
    for (const [x, lead, trail] of stations) {
      const dark = Math.max(0, Math.min(1, (x - 0.95) / 0.45));
      row.push([
        vertex(side * x, 0.0, lead, 0, 1, 0, dark),
        vertex(side * x, 0.025 * (1 - x / 1.6), (lead + trail) * 0.5, 0, 1, 0, dark),
        vertex(side * x, 0.0, trail, 0, 1, 0, dark * 0.6),
      ]);
    }
    for (let i = 0; i + 1 < row.length; i++)
      for (let j = 0; j < 2; j++) {
        const [a, b, c, d] = [row[i]![j]!, row[i]![j + 1]!, row[i + 1]![j]!, row[i + 1]![j + 1]!];
        if (side > 0) index.push(a, b, c, b, d, c);
        else index.push(a, c, b, b, c, d);
      }
  }
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3));
  geometry.setAttribute('aTone', new BufferAttribute(new Float32Array(tone), 1));
  geometry.setIndex(index);
  return geometry;
}

/** Rings to wheel round: every updraft, and above every relay. */
function flocksFor(ctx: RenderContext): Flock[] {
  const rand = random(97);
  const { realm, game } = ctx;
  const rings: Flock[] = realm.thermals.map((t) => ({
    x: t.x,
    z: t.z,
    radius: t.radius * 1.5,
    low: 45,
    high: t.top * 0.75,
    speed: 12 + rand() * 3,
    turn: rand() < 0.5 ? 1 : -1,
    phase: rand() * 100,
  }));
  realm.relays.forEach((_, i) => {
    const core = game.world.corePosition(i);
    rings.push({
      x: core.x,
      z: core.z,
      radius: 55 + core.y * 0.35,
      low: core.y + 18,
      high: core.y + 70,
      speed: 11 + rand() * 3,
      turn: rand() < 0.5 ? 1 : -1,
      phase: rand() * 100,
      relay: i,
    });
  });
  return rings;
}

/** Where a bird's place in ring f is at time t, and how that place is moving. */
function slot(f: Flock, b: Bird, t: number, at: Vec3, vel: Vec3): void {
  const wander = t + f.phase;
  const radius = f.radius * (1 + 0.22 * Math.sin(wander * 0.061)) + b.out;
  const omega = (f.turn * f.speed) / radius;
  const angle = f.phase + omega * t - f.turn * b.lag;
  const cx = f.x + 28 * Math.sin(wander * 0.031);
  const cz = f.z + 28 * Math.cos(wander * 0.027);
  const mid = (f.low + f.high) * 0.5;
  const swing = (f.high - f.low) * 0.5;
  at.x = cx + Math.cos(angle) * radius + 3 * Math.sin(wander * 0.4 + b.seed * 9);
  at.z = cz + Math.sin(angle) * radius + 3 * Math.cos(wander * 0.37 + b.seed * 7);
  at.y = mid + swing * Math.sin(wander * 0.043 + b.seed * 0.6) + b.up;
  vel.x = -Math.sin(angle) * radius * omega;
  vel.z = Math.cos(angle) * radius * omega;
  vel.y = swing * 0.043 * Math.cos(wander * 0.043 + b.seed * 0.6);
}

/** How far a bird has gathered to its own ring: rings over a relay fill as it wakes. */
function gathered(f: Flock, ctx: RenderContext): number {
  return f.relay === undefined ? 1 : ctx.game.world.relays[f.relay]!.bloom;
}

/** Flocks of long-winged white birds wheeling round the tall things, shying gently from the craft, gathering over each relay as it wakes. */
export function createBirds(ctx: RenderContext, kit: AirKit): Piece {
  const flocks = flocksFor(ctx);
  const count = Math.round(130 * kit.density);
  if (flocks.length === 0 || count === 0) return { update: () => {}, dispose: () => {} };
  const strays = flocks.filter((f) => f.relay === undefined);
  const rand = random(131);
  const birds: Bird[] = [];
  const target = { x: 0, y: 0, z: 0 };
  const along = { x: 0, y: 0, z: 0 };
  const strayAt = { x: 0, y: 0, z: 0 };
  const strayAlong = { x: 0, y: 0, z: 0 };
  /** Writes where b should be into target and along, eased from its stray ring to its own as it gathers. */
  const aim = (b: Bird, t: number) => {
    slot(b.flock, b, t, target, along);
    const g = gathered(b.flock, ctx);
    if (g >= 1) return;
    slot(b.stray, b, t, strayAt, strayAlong);
    const k = g * g * (3 - 2 * g);
    target.x = strayAt.x + (target.x - strayAt.x) * k;
    target.y = strayAt.y + (target.y - strayAt.y) * k;
    target.z = strayAt.z + (target.z - strayAt.z) * k;
    along.x = strayAlong.x + (along.x - strayAlong.x) * k;
    along.y = strayAlong.y + (along.y - strayAlong.y) * k;
    along.z = strayAlong.z + (along.z - strayAlong.z) * k;
  };
  for (let i = 0; i < count; i++) {
    const b: Bird = {
      flock: flocks[i % flocks.length]!,
      stray: strays.length > 0 ? strays[i % strays.length]! : flocks[i % flocks.length]!,
      lag: rand() * 0.9,
      out: (rand() - 0.5) * 30,
      up: (rand() - 0.5) * 18,
      seed: rand(),
      p: { x: 0, y: 0, z: 0 },
      v: { x: 0, y: 0, z: 0 },
      bank: 0,
      flap: 0,
      phase: rand() * 6.28,
    };
    aim(b, 0);
    b.p = { ...target };
    b.v = { ...along };
    birds.push(b);
  }

  const data = new Float32Array(count * STRIDE);
  const buffer = new InstancedInterleavedBuffer(data, STRIDE);
  const geometry = birdGeometry();
  geometry.setAttribute('aSpot', new InterleavedBufferAttribute(buffer, 4, 0));
  geometry.setAttribute('aHeading', new InterleavedBufferAttribute(buffer, 4, 4));
  geometry.setAttribute('aWing', new InterleavedBufferAttribute(buffer, 2, 8));
  geometry.instanceCount = count;
  const material = solidMaterial(kit, {
    vertex: /* glsl */ `
      ${FRAME_GLSL}
      attribute vec4 aSpot;
      attribute vec4 aHeading;
      attribute vec2 aWing;
      attribute float aTone;
      varying vec3 vWorld;
      varying vec3 vNormal;
      varying float vTone;

      vec2 turn(vec2 v, float a) {
        float c = cos(a);
        float s = sin(a);
        return vec2(c * v.x - s * v.y, s * v.x + c * v.y);
      }

      void main() {
        vec3 p = position;
        vec3 n = normal;
        float ax = abs(p.x);
        if (ax > ${SHOULDER}) {
          // Shoulder and elbow joints: the hand lags the arm, so a beat rolls out along the wing.
          float beat = aSpot.w;
          float amount = aWing.x;
          float arm = 0.12 + amount * 0.7 * sin(beat);
          float hand = 0.08 * (1.0 - amount) + amount * 0.55 * sin(beat - 0.9);
          float sgn = sign(p.x);
          vec2 q = vec2(ax - ${SHOULDER}, p.y);
          float total = arm;
          if (ax > ${ELBOW}) {
            vec2 e = vec2(${ELBOW - SHOULDER}, 0.0);
            q = e + turn(q - e, hand);
            total += hand;
          }
          q = turn(q, arm);
          p.x = sgn * (${SHOULDER} + q.x);
          p.y = q.y;
          vec2 nq = turn(vec2(0.0, 1.0), total);
          n = vec3(-sgn * nq.x, nq.y, 0.0);
        }
        mat3 frame = creatureFrame(aHeading.xyz, aHeading.w);
        // Past a few hundred metres a bird would fall below a pixel; it holds its size on screen so a far flock still reads as specks.
        float grow = clamp(distance(aSpot.xyz, cameraPosition) / 350.0, 1.0, 4.0);
        vWorld = aSpot.xyz + frame * p * grow;
        vNormal = frame * n;
        vTone = aTone;
        vec4 mv = viewMatrix * vec4(vWorld, 1.0);
        #include <clipping_planes_vertex>
        gl_Position = projectionMatrix * mv;
      }`,
    fragment: /* glsl */ `
      uniform vec3 uWaterDeep;
      varying vec3 vWorld;
      varying vec3 vNormal;
      varying float vTone;
      void main() {
        #include <clipping_planes_fragment>
        vec3 n = normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0);
        vec3 view = normalize(vWorld - cameraPosition);
        // Grey-backed wings with dark tips over a white body and underside.
        float top = gl_FrontFacing ? 1.0 : 0.0;
        vec3 albedo = mix(vec3(0.92, 0.92, 0.9), vec3(0.72, 0.74, 0.76), top * smoothstep(0.05, 0.3, vTone));
        albedo = mix(albedo, vec3(0.08, 0.085, 0.09), smoothstep(0.35, 0.9, vTone));
        float sun = max(dot(n, uSunDir), 0.0);
        // The underside sees only the sea, so seen from below a bird is a dark shape on the bright sky; from above its sunlit back is pale on stone and water.
        vec3 ambient = mix(uHorizon * 0.22 + uWaterDeep * 1.2, skyRadiance(vec3(0.0, 1.0, 0.0)) * 1.3, n.y * 0.5 + 0.5);
        // Thin feathers glow when the sun is behind them.
        float through = pow(max(dot(view, uSunDir), 0.0), 6.0) * (1.0 - vTone);
        vec3 color = albedo * (uSunColor * (sun * 0.33 + through * 0.12) + ambient * 0.85);
        gl_FragColor = vec4(throughAir(color, cameraPosition, vWorld), 1.0);
      }`,
    uniforms: { uWaterDeep: kit.shared.uWaterDeep },
  });
  const mesh = onLayer(new Mesh(geometry, material), LAYER.opaque);
  mesh.frustumCulled = false;
  ctx.scene.add(mesh);

  const write = () => {
    for (let i = 0, o = 0; i < birds.length; i++, o += STRIDE) {
      const b = birds[i]!;
      const speed = Math.hypot(b.v.x, b.v.y, b.v.z) || 1;
      data[o] = b.p.x;
      data[o + 1] = b.p.y;
      data[o + 2] = b.p.z;
      data[o + 3] = b.phase;
      data[o + 4] = b.v.x / speed;
      data[o + 5] = b.v.y / speed;
      data[o + 6] = b.v.z / speed;
      data[o + 7] = b.bank;
      data[o + 8] = b.flap;
      data[o + 9] = b.seed;
    }
    buffer.needsUpdate = true;
  };

  const step = (dt: number, t: number) => {
    const craft = kit.shared.uCraftPos.value;
    for (const b of birds) {
      aim(b, t);
      const omega = 0.9;
      let ax = omega * omega * (target.x - b.p.x) - 2 * omega * (b.v.x - along.x);
      let ay = omega * omega * (target.y - b.p.y) - 2 * omega * (b.v.y - along.y);
      let az = omega * omega * (target.z - b.p.z) - 2 * omega * (b.v.z - along.z);
      const dx = b.p.x - craft.x;
      const dy = b.p.y - craft.y;
      const dz = b.p.z - craft.z;
      const d = Math.hypot(dx, dy, dz);
      const fright = d < SHY ? (1 - d / SHY) ** 2 : 0;
      if (fright > 0) {
        ax += (dx / d) * 45 * fright;
        ay += (dy / d) * 45 * fright + 12 * fright;
        az += (dz / d) * 45 * fright;
      }
      b.v.x += ax * dt;
      b.v.y += ay * dt;
      b.v.z += az * dt;
      const speed = Math.hypot(b.v.x, b.v.y, b.v.z);
      const limited = clamp(speed, 7, 26) / Math.max(speed, 1e-3);
      b.v.x *= limited;
      b.v.y *= limited;
      b.v.z *= limited;
      b.p.x += b.v.x * dt;
      b.p.y += b.v.y * dt;
      b.p.z += b.v.z * dt;
      // Bank into the turn: the sideways pull against gravity.
      const flat = Math.hypot(b.v.x, b.v.z) || 1;
      const lateral = (ax * -b.v.z + az * b.v.x) / flat;
      b.bank = damp(b.bank, clamp(-Math.atan2(lateral, 9.81), -1.1, 1.1), 3, dt);
      const climb = Math.max(0, b.v.y) * 0.12;
      const burst = Math.max(0, Math.sin(t * 0.21 + b.seed * 40) - 0.55) * 2.2;
      b.flap = damp(b.flap, clamp(0.05 + climb + burst + fright * 3, 0, 1), 2.5, dt);
      b.phase += dt * 6.283 * (1.7 + 0.6 * b.flap);
    }
  };

  let time = 0;
  write();
  return {
    update({ dt }) {
      if (dt <= 0) return;
      const steps = Math.ceil(dt / SUBSTEP);
      for (let i = 0; i < steps; i++) {
        time += dt / steps;
        step(dt / steps, time);
      }
      write();
    },
    dispose() {
      mesh.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}
