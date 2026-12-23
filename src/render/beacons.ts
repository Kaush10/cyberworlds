import { BufferAttribute, BufferGeometry, Points, ShaderMaterial, Vector3, Vector4 } from 'three';
import { clamp, lerp, random, smoothstep } from '../sim/math';
import type { Placement } from '../sim/solids';
import { AIR_GLSL, airUniforms } from './atmosphere';
import { LAYER, onLayer, type Piece, type RenderContext } from './contract';
import { ADDITIVE, fxMaterial, pixelScale, TRANSMIT_GLSL } from './fx';
import { createGlows, createPools, createStrands, type Glow, type Pool, type Strand } from './lights';
import type { WakeClock } from './waking';

/** Height of the relay model's crystal core before it rises, in model metres. */
const CORE_REST = 11;
/** Seconds the core takes to rise: the relay's and the tuning stone's clips. */
const RISE = { relay: 6, stone: 2.2 };
/** Curvature of the realm's meridians: as if it were drawn on a sphere this many metres across. */
const MERIDIAN_RADIUS = 1500;
const COLUMN_HEIGHT = 900;

type Rgb = readonly [number, number, number];
const EMBER: Rgb = [1, 0.34, 0.09];
const GOLD: Rgb = [1, 0.76, 0.46];
const WHITE_GOLD: Rgb = [1, 0.88, 0.72];

const mixRgb = (a: Rgb, b: Rgb, t: number, out: { r: number; g: number; b: number }) => {
  out.r = lerp(a[0], b[0], t);
  out.g = lerp(a[1], b[1], t);
  out.b = lerp(a[2], b[2], t);
};

const easeOut = (t: number) => 1 - (1 - clamp(t, 0, 1)) ** 3;
/** 0 before `from`, 1 after `to`, smooth between. */
const span = (t: number, from: number, to: number) => smoothstep(from, to, t);

/** A slow breath, so a sleeping core reads as alive and asleep. */
const breath = (time: number, phase: number) => 0.55 + 0.45 * Math.sin(time * 1.05 + phase) ** 2;

interface Instrument {
  at: Placement;
  awakeCore: number;
  core: Vector3;
  phase: number;
}

const instrument = (at: Placement, awakeCore: number, phase: number): Instrument => ({ at, awakeCore, core: new Vector3(), phase });

/** Where the crystal sits now, following the rise of the model's own clip. */
function placeCore(i: Instrument, rise: number): Vector3 {
  const h = CORE_REST + (i.awakeCore - CORE_REST) * smoothstep(0, 1, rise);
  return i.core.set(i.at.x, i.at.y + h * i.at.scale, i.at.z);
}

const moteVertex = (relays: number) => /* glsl */ `
  attribute vec4 aSeed;
  attribute float aOwner;
  uniform vec4 uOwner[${relays}];
  uniform float uPixel;
  uniform float uTime;
  varying vec3 vColor;
  ${AIR_GLSL}
  ${TRANSMIT_GLSL}
  void main() {
    int i = int(aOwner);
    vec4 owner = uOwner[i];
    float t = owner.w;
    float born = 1.2 + aSeed.x * 4.5;
    float life = 4.0 + aSeed.y * 3.0;
    float u = (t - born) / life;
    float a = 0.0;
    if (u > 0.0 && u < 1.0) {
      a = sin(u * 3.14159);
    } else if (aSeed.w < 0.35 && t > 7.0) {
      // Once settled, a few motes keep rising for good.
      u = fract(uTime / (18.0 + aSeed.y * 10.0) + aSeed.z);
      a = 0.4 * sin(u * 3.14159) * smoothstep(7.0, 11.0, t);
    }
    if (a <= 0.0 || t < 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
    float turn = aSeed.z * 6.2831 + u * (2.0 + 2.5 * aSeed.y) * (aSeed.x > 0.5 ? 1.0 : -1.0);
    float radius = mix(9.0 + 26.0 * aSeed.y, 2.0 + 4.0 * aSeed.x, u) * owner.y;
    vec3 p = vec3(owner.x, 0.0, owner.z) + vec3(cos(turn) * radius, (1.0 + 70.0 * u * u + 18.0 * u) * owner.y, sin(turn) * radius);
    vec4 view = viewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * view;
    float twinkle = 0.6 + 0.4 * sin(uTime * (3.0 + 4.0 * aSeed.w) + aSeed.z * 30.0);
    vColor = vec3(1.0, 0.82, 0.55) * a * twinkle * 2.2 * transmit(cameraPosition, p);
    gl_PointSize = clamp(uPixel * 0.22 / -view.z, 1.2, 6.0);
  }`;

const MOTE_FRAGMENT = /* glsl */ `
  varying vec3 vColor;
  void main() {
    vec2 q = gl_PointCoord * 2.0 - 1.0;
    float d = dot(q, q);
    if (d > 1.0) discard;
    gl_FragColor = vec4(vColor * exp(-d * 4.0), 1.0);
  }`;

/** Rising motes round each relay as it wakes, spiralling up from the water. */
function createMotes(ctx: RenderContext, relays: number) {
  const per = Math.max(30, Math.round(110 * ctx.profile.density));
  const count = per * relays;
  const seeds = new Float32Array(count * 4);
  const owners = new Float32Array(count);
  const rand = random(31);
  for (let i = 0; i < count; i++) {
    seeds.set([rand(), rand(), rand(), rand()], i * 4);
    owners[i] = Math.floor(i / per);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3));
  geometry.setAttribute('aSeed', new BufferAttribute(seeds, 4));
  geometry.setAttribute('aOwner', new BufferAttribute(owners, 1));
  const owner = Array.from({ length: relays }, () => new Vector4(0, 0, 0, -1));
  const material = new ShaderMaterial({
    ...fxMaterial(ADDITIVE),
    depthTest: true,
    uniforms: { ...airUniforms(ctx.shared), uOwner: { value: owner }, uPixel: { value: 1 }, uTime: ctx.shared.uTime },
    vertexShader: moteVertex(relays),
    fragmentShader: MOTE_FRAGMENT,
  });
  const points = onLayer(new Points(geometry, material), LAYER.fx);
  points.frustumCulled = false;
  points.renderOrder = 42;
  ctx.scene.add(points);
  return {
    set(i: number, at: Placement, since: number) {
      owner[i]!.set(at.x, at.scale, at.z, since);
    },
    commit() {
      material.uniforms.uPixel!.value = pixelScale(ctx.shared, ctx.camera.projectionMatrix);
      points.visible = owner.some((o) => o.w >= 0);
    },
    dispose() {
      points.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}

/**
 * Relays and tuning stones: the ember asleep in each core, the awakening (an inhaled breath, a column into the clouds,
 * rings over sea and stone, rising motes), the calm halo and beacon thread after, the chords strung from each stone,
 * and the meridians that join every awakened relay to the gate.
 */
export function createBeacons(ctx: RenderContext, clock: WakeClock): Piece {
  const { realm, game } = ctx;
  const relays = realm.relays.map((r, i) => instrument(r.at, r.core, i * 2.1));
  const stones = realm.relays.map((r, i) => r.conduits.map((at, k) => instrument(at, r.core, i * 2.1 + k * 1.3 + 0.7)));
  const stoneCount = stones.reduce((n, s) => n + s.length, 0);
  const instruments = relays.length + stoneCount;

  const glows = createGlows(ctx, instruments, 40);
  const pools = createPools(ctx, instruments, 39);
  // Each relay: its column, and its meridian. Each stone: its chord.
  const strands = createStrands(ctx, relays.length * 2 + stoneCount, 41);
  const motes = createMotes(ctx, relays.length);
  const gate = realm.gate;
  const gateCentre = { x: gate.at.x, y: gate.at.y + gate.centre * gate.at.scale, z: gate.at.z };

  const glow: Glow = { x: 0, y: 0, z: 0, radius: 0, minPixels: 0, intensity: 0, r: 0, g: 0, b: 0 };
  const pool: Pool = { x: 0, y: 0, z: 0, reach: 0, rings: -1, ringStrength: 0, inhale: 0, halo: 0, spread: 1, r: 0, g: 0, b: 0 };
  const strand: Strand = {
    from: { x: 0, y: 0, z: 0 },
    to: { x: 0, y: 0, z: 0 },
    lift: 0,
    width: 0,
    minPixels: 0,
    fade: 0,
    intensity: 0,
    drawn: 1,
    head: 0,
    r: 0,
    g: 0,
    b: 0,
  };

  /** Closer craft, brighter sleeper: readable at 300 m, warm at hand. */
  const nearness = (p: Vector3) => {
    const c = game.craft;
    return 1 - smoothstep(25, 320, Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z));
  };

  const updateRelay = (i: number, t: number, time: number) => {
    const r = relays[i]!;
    const s = r.at.scale;
    const core = placeCore(r, t < 0 ? 0 : t / RISE.relay);
    const near = nearness(core);
    const ember = breath(time, r.phase) * (1.3 + 3.5 * near);

    // The core: ember, then the breath in, the flare, and the calm halo it settles to.
    const inhale = t < 0 ? 0 : span(t, 0, 1.4);
    const flare = t < 1.3 ? 0 : Math.exp(-(t - 1.3) * 1.1) * span(t, 1.3, 1.6);
    const settle = span(t, 2.5, 7);
    const halo = (1.5 + 0.12 * Math.sin(time * 0.8 + r.phase)) * settle;
    Object.assign(glow, core);
    glow.y += s * 1.4 * (1 - inhale);
    glow.radius = s * (t < 0 ? 4.4 : lerp(3.6, 6, inhale) * (1 - settle) + 9 * flare + 6 * settle);
    glow.minPixels = 5;
    glow.intensity = t < 0 ? ember : lerp(ember, 4, inhale) * (1 - settle) + 9 * flare + halo;
    mixRgb(EMBER, t < 2 ? WHITE_GOLD : GOLD, t < 0 ? 0 : inhale, glow);
    glows.set(i, glow, 0.55);

    // Light on the water: a faint warmth while asleep, the breath drawn inward, rings outward, then a steady pool.
    pool.x = r.at.x;
    pool.y = r.at.y;
    pool.z = r.at.z;
    const ringing = t - 1.5;
    pool.reach = t < 0 ? 26 * s : ringing < 0 ? 90 : ringing < 6 ? 260 : 60 * s;
    pool.rings = t < 0 || ringing > 6 ? -1 : ringing;
    pool.ringStrength = 1.5;
    pool.inhale = t < 0 || t > 1.5 ? 0 : t / 1.5;
    pool.halo = t < 0 ? 0.03 * ember : 0.4 * settle + 1.2 * flare;
    pool.spread = s * (t < 0 ? 3 : 7);
    mixRgb(EMBER, GOLD, t < 0 ? 0 : 1, pool);
    pools.set(i, pool);

    // The column climbs into the clouds, then thins to a beacon thread readable across the realm.
    const climb = easeOut((t - 1.3) / 1.4);
    strand.from.x = strand.to.x = core.x;
    strand.from.z = strand.to.z = core.z;
    strand.from.y = core.y + 1.5 * s;
    strand.to.y = core.y + COLUMN_HEIGHT;
    strand.lift = 0;
    strand.drawn = climb;
    strand.head = 6 * (1 - climb);
    const thin = span(t, 2.6, 7.5);
    strand.width = t < 1.3 ? 0 : lerp(5 * s * span(t, 1.3, 1.7), 0.24, thin);
    strand.minPixels = 1.4;
    strand.fade = lerp(COLUMN_HEIGHT * 0.45, 420, thin);
    strand.intensity = t < 1.3 ? 0 : lerp(2.4, 2.2, thin);
    mixRgb(GOLD, GOLD, thin, strand);
    strands.set(i, strand, 0.4);

    // The meridian sets out once the realm has answered, and runs along a great arc to the gate.
    const length = Math.hypot(gateCentre.x - core.x, gateCentre.z - core.z);
    Object.assign(strand.from, core);
    Object.assign(strand.to, gateCentre);
    strand.lift = (length * length) / (8 * MERIDIAN_RADIUS);
    strand.drawn = span(t, 4.5, 10);
    strand.head = 2.5;
    strand.width = 0.4;
    strand.minPixels = 1.1;
    strand.fade = 0;
    strand.intensity = t < 4.5 ? 0 : 0.45;
    mixRgb(GOLD, GOLD, 0, strand);
    strands.set(relays.length + i, strand, 0);

    motes.set(i, r.at, t);
    return { core, inhale: t < 0 ? 0 : inhale * (1 - span(t, 1.4, 2.2)) };
  };

  const updateStone = (slot: number, chord: number, st: Instrument, ts: number, relayCore: Vector3, pull: number, time: number) => {
    const s = st.at.scale;
    const core = placeCore(st, ts < 0 ? 0 : ts / RISE.stone);
    const near = nearness(core);
    const ember = breath(time, st.phase) * (1.0 + 3.0 * near);
    const chime = ts < 0 ? 0 : Math.exp(-ts * 1.6) * span(ts, 0, 0.12);
    const lit = ts < 0 ? 0 : span(ts, 0, 0.5);
    Object.assign(glow, core);
    glow.radius = s * (ts < 0 ? 2.4 : 3 + 6 * chime);
    glow.minPixels = 2.5;
    glow.intensity = ts < 0 ? ember : lerp(ember, 1.1, lit) + 10 * chime + 2.5 * pull;
    mixRgb(EMBER, WHITE_GOLD, lit, glow);
    glows.set(slot, glow, 0.5);

    pool.x = st.at.x;
    pool.y = st.at.y;
    pool.z = st.at.z;
    pool.reach = ts < 0 ? 12 : ts < 3 ? 70 : 22;
    pool.rings = ts < 0 || ts > 3 ? -1 : ts;
    pool.ringStrength = 1.2;
    pool.inhale = 0;
    pool.halo = ts < 0 ? 0.025 * ember : 0.25 * lit;
    pool.spread = 3;
    mixRgb(EMBER, GOLD, lit, pool);
    pools.set(slot, pool);

    // A thin chord of light strung from the stone up to its relay's core.
    const length = Math.hypot(relayCore.x - core.x, relayCore.z - core.z);
    Object.assign(strand.from, core);
    Object.assign(strand.to, relayCore);
    strand.lift = length * 0.16;
    strand.drawn = ts < 0 ? 0 : span(ts, 0.25, 1.9);
    strand.head = 3;
    strand.width = 0.16;
    strand.minPixels = 1.2;
    strand.fade = 0;
    strand.intensity = ts < 0 ? 0 : lerp(1.6, 0.6, span(ts, 1.9, 4)) + 2.5 * pull;
    mixRgb(GOLD, WHITE_GOLD, pull, strand);
    strands.set(chord, strand, 0.35);
  };

  return {
    update({ time }) {
      let slot = relays.length;
      let chord = relays.length * 2;
      relays.forEach((_, i) => {
        const { core, inhale } = updateRelay(i, clock.relay[i]!, time);
        stones[i]!.forEach((st, k) => updateStone(slot++, chord++, st, clock.stone[i]![k]!, core, inhale, time));
      });
      glows.commit();
      pools.commit();
      strands.commit();
      motes.commit();
    },
    dispose() {
      glows.dispose();
      pools.dispose();
      strands.dispose();
      motes.dispose();
    },
  };
}
