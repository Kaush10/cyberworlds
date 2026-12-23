import { BackSide, BufferAttribute, BufferGeometry, IcosahedronGeometry, Mesh, Points, ShaderMaterial, Vector3, Vector4 } from 'three';
import { clamp, lerp, random, smoothstep } from '../sim/math';
import type { Placement } from '../sim/solids';
import { AIR_GLSL, airUniforms } from './atmosphere';
import { LAYER, onLayer, type Piece, type RenderContext } from './contract';
import { ADDITIVE, fxMaterial, NOISE_GLSL, pixelScale, SURFACE_GLSL, surfaceUniforms, TRANSMIT_GLSL } from './fx';
import { createGlows, createPools, createStrands, type Glow, type Pool, type Strand } from './lights';
import { BEAT, clipTime, coreHeight, MERIDIAN_ARRIVES, STONE_SECONDS, type WakeClock } from './waking';

/** Curvature of the realm's meridians: as if it were drawn on a sphere this many metres across. */
const MERIDIAN_RADIUS = 1500;
const COLUMN_HEIGHT = 900;
/** How far the release runs out over the realm, and how quickly it slows: radius = REACH (1 - e^(-t / EASE)). */
const RELEASE_REACH = 720;
const RELEASE_EASE = 4.5;
/** Seconds the release is seen for. */
const RELEASE_SECONDS = 9;

type Rgb = readonly [number, number, number];
/** A sleeping core. */
const EMBER: Rgb = [1, 0.42, 0.14];
/** The breath drawn in: pale, nearly white. */
const BREATH: Rgb = [1, 0.86, 0.66];
/** Awake, by the realm's mood: pale jade in the mist, warm gold once the sun is out. */
const JADE: Rgb = [0.52, 1, 0.78];
const GOLD: Rgb = [1, 0.56, 0.22];
/** The release is life coming back: always warm, whatever the mood. */
const RELEASE_TINT: Rgb = [1, 0.66, 0.32];

const mixRgb = (a: Rgb, b: Rgb, t: number, out: { r: number; g: number; b: number }) => {
  out.r = lerp(a[0], b[0], t);
  out.g = lerp(a[1], b[1], t);
  out.b = lerp(a[2], b[2], t);
};

/** Moves a colour toward another by t. */
const toward = (out: { r: number; g: number; b: number }, to: Rgb, t: number) => {
  out.r = lerp(out.r, to[0], t);
  out.g = lerp(out.g, to[1], t);
  out.b = lerp(out.b, to[2], t);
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

/** Where the crystal sits now, following the model's own clip. */
function placeCore(i: Instrument, u: number): Vector3 {
  return i.core.set(i.at.x, i.at.y + i.awakeCore * coreHeight(u) * i.at.scale, i.at.z);
}

const moteVertex = (relays: number) => /* glsl */ `
  attribute vec4 aSeed;
  attribute float aOwner;
  uniform vec4 uOwner[${relays}];
  uniform float uScale[${relays}];
  uniform float uPixel;
  uniform float uTime;
  uniform float uAwaken;
  varying vec3 vColor;
  ${AIR_GLSL}
  ${TRANSMIT_GLSL}
  const float BLOOM = ${BEAT.bloom.toFixed(3)};
  const float RELEASE = ${BEAT.release.toFixed(3)};
  void main() {
    vec4 owner = uOwner[int(aOwner)];
    float t = owner.w;
    float s = uScale[int(aOwner)];
    if (t < 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
    float spin = aSeed.x > 0.5 ? 1.0 : -1.0;
    // Breath in: drawn off the sea toward the bud in a slow inward spiral.
    float start = 0.15 + aSeed.x * 1.6;
    float gather = smoothstep(start, RELEASE, t);
    float turn = aSeed.z * 6.2831 + spin * gather * (2.5 + 2.0 * aSeed.y);
    float radius = mix(10.0 + 34.0 * aSeed.y, 1.5 + 2.0 * aSeed.w, gather * gather);
    float y = mix(0.4, 12.0 + 10.0 * aSeed.w, gather * gather * gather);
    float a = smoothstep(start, start + 0.8, t) * (0.35 + 0.65 * gather);
    // Release: flung up and out with the core's arrival, then lost in the air.
    float u = (t - RELEASE - aSeed.z * 0.25) / (3.0 + 4.0 * aSeed.y);
    if (u > 0.0) {
      float e = 1.0 - pow(1.0 - min(u, 1.0), 3.0);
      turn += spin * e * (1.5 + 2.0 * aSeed.x);
      radius = mix(radius, 6.0 + 46.0 * aSeed.x * aSeed.x, e);
      y += (14.0 + 90.0 * aSeed.w) * e + 6.0 * u;
      a = u < 1.0 ? (1.0 - u) * (1.0 - u) * (1.0 + 1.5 * exp(-u * 8.0)) : 0.0;
      if (u >= 1.0 && aSeed.w < 0.3) {
        // Once settled, a few keep rising for good.
        float v = fract(uTime / (16.0 + aSeed.y * 10.0) + aSeed.z);
        turn = aSeed.z * 6.2831 + spin * v * 3.0;
        radius = 3.0 + 8.0 * aSeed.x * v;
        y = 10.0 + 60.0 * v;
        a = 0.3 * sin(v * 3.14159);
      }
    }
    if (a <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
    vec3 p = owner.xyz + vec3(cos(turn) * radius, y, sin(turn) * radius) * s;
    vec4 view = viewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * view;
    float twinkle = 0.6 + 0.4 * sin(uTime * (3.0 + 4.0 * aSeed.w) + aSeed.z * 30.0);
    vec3 tint = mix(vec3(0.6, 1.0, 0.8), vec3(1.0, 0.68, 0.34), smoothstep(0.1, 0.8, uAwaken));
    vColor = tint * a * twinkle * 2.2 * transmit(cameraPosition, p);
    gl_PointSize = clamp(uPixel * 0.3 / -view.z, 2.0, 7.0);
  }`;

const MOTE_FRAGMENT = /* glsl */ `
  varying vec3 vColor;
  void main() {
    vec2 q = gl_PointCoord * 2.0 - 1.0;
    float d = dot(q, q);
    if (d > 1.0) discard;
    gl_FragColor = vec4(vColor * exp(-d * 4.0), 1.0);
  }`;

/** Motes round each relay: drawn in off the sea with the breath, flung up with the release. */
function createMotes(ctx: RenderContext, relays: number) {
  const per = Math.max(40, Math.round(140 * ctx.profile.density));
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
  const scale = new Array<number>(relays).fill(1);
  const material = new ShaderMaterial({
    ...fxMaterial(ADDITIVE),
    depthTest: true,
    uniforms: { ...airUniforms(ctx.shared), uOwner: { value: owner }, uScale: { value: scale }, uPixel: { value: 1 }, uTime: ctx.shared.uTime, uAwaken: ctx.shared.uAwaken },
    vertexShader: moteVertex(relays),
    fragmentShader: MOTE_FRAGMENT,
  });
  const points = onLayer(new Points(geometry, material), LAYER.fx);
  points.frustumCulled = false;
  points.renderOrder = 42;
  ctx.scene.add(points);
  return {
    set(i: number, at: Placement, since: number) {
      owner[i]!.set(at.x, at.y, at.z, since);
      scale[i] = at.scale;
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

const WAVE_FRAGMENT = /* glsl */ `
  varying vec3 vWorld;
  uniform vec4 uWave;
  uniform vec3 uTint;
  uniform float uStrength;
  uniform float uTime;
  ${AIR_GLSL}
  ${SURFACE_GLSL}
  ${NOISE_GLSL}
  ${TRANSMIT_GLSL}
  void main() {
    vec2 uv = screenUv();
    vec3 dir = normalize(vWorld - cameraPosition);
    float tStone = stoneDistance(uv, dir);
    float tSea = seaDistance(dir);
    float t = min(tStone, tSea);
    float r = uWave.w;
    float w = 3.0 + r * 0.055;

    // Where the front sweeps over the sea, the stone and the land, a band of light, and a warm wash left behind it.
    vec3 p = cameraPosition + dir * t;
    float d = length(p - uWave.xyz) - r;
    float onSurface = step(t, 4000.0);
    float sea = step(tSea, tStone);
    // Glitter in the middle distance; close by it would be blotches, far off finer than a pixel.
    float glitter = sea * smoothstep(8.0, 40.0, t) * (1.0 - smoothstep(60.0, 220.0, t));
    float glint = mix(1.0, 0.45 + 1.6 * smoothstep(0.4, 0.9, vnoise(p.xz * vec2(2.6, 1.7) + uTime * vec2(0.7, 0.4))), glitter);
    float band = exp(-d * d / (w * w));
    float wash = step(d, 0.0) * exp(min(d, 0.0) / (10.0 + r * 0.3)) * 0.2;
    float light = (band + wash) * glint * onSurface;

    // Over the water the front stands up as a low bank of lit mist, so it reads even from a craft at sea level.
    vec3 oc = cameraPosition - uWave.xyz;
    float b = dot(oc, dir);
    float disc = b * b - dot(oc, oc) + r * r;
    if (disc > 0.0) {
      float h = sqrt(disc);
      float bank = 4.0 + r * 0.02;
      // Mist has depth: it gathers in from the front's outline and thins out where it meets a surface.
      float gathered = smoothstep(0.0, w * 3.0, r - sqrt(max(r * r - disc, 0.0)));
      for (int k = 0; k < 2; k++) {
        float tHit = k == 0 ? -b - h : -b + h;
        if (tHit <= 0.0 || tHit >= t) continue;
        vec3 q = cameraPosition + dir * tHit;
        float graze = 0.25 / max(abs(dot(dir, (q - uWave.xyz) / r)), 0.25);
        light += exp(-max(q.y, 0.0) / bank) * smoothstep(bank * 4.0, bank, q.y) * graze * gathered * smoothstep(0.0, bank * 3.0, t - tHit);
      }
    }
    light *= uStrength;
    gl_FragColor = vec4(uTint * light * transmit(cameraPosition, p), 0.0);
  }`;

/** The release: a front of light leaving the core that runs out over everything round it. */
function createWave(ctx: RenderContext) {
  const material = new ShaderMaterial({
    ...fxMaterial(ADDITIVE),
    side: BackSide,
    uniforms: {
      ...airUniforms(ctx.shared),
      ...surfaceUniforms(ctx.shared),
      uTime: ctx.shared.uTime,
      uWave: { value: new Vector4() },
      uTint: { value: new Vector3() },
      uStrength: { value: 0 },
    },
    vertexShader: 'varying vec3 vWorld; void main() { vWorld = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }',
    fragmentShader: WAVE_FRAGMENT,
  });
  const mesh = onLayer(new Mesh(new IcosahedronGeometry(1.1, 3), material), LAYER.fx);
  mesh.frustumCulled = false;
  mesh.renderOrder = 38;
  mesh.visible = false;
  ctx.scene.add(mesh);
  const u = material.uniforms;
  return {
    /** Shows the release `out` seconds after it left `core`, or hides it when out is outside its run. */
    set(core: Vector3, out: number, tint: Rgb) {
      const radius = RELEASE_REACH * (1 - Math.exp(-out / RELEASE_EASE));
      const strength = out <= 0 || out >= RELEASE_SECONDS ? 0 : span(out, 0, 0.15) * (1 - span(radius, RELEASE_REACH * 0.35, RELEASE_REACH * 0.92));
      mesh.visible = strength > 0.002;
      if (!mesh.visible) return;
      (u.uWave!.value as Vector4).set(core.x, core.y, core.z, radius);
      (u.uTint!.value as Vector3).set(tint[0], tint[1], tint[2]);
      u.uStrength!.value = strength * 1.6;
      mesh.position.copy(core);
      mesh.scale.setScalar(radius + 30);
    },
    dispose() {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      material.dispose();
    },
  };
}

/**
 * Relays and tuning stones: the ember asleep in each core, then the awakening in three beats that follow the sculpture
 * (the breath drawn in off the sea while the rings lift, the bloom as the core rises through the opening petals, and
 * the release as it arrives: a flare, a column into the clouds and a wave of light running out over the realm),
 * the calm halo and soft beacon after, the chords strung from each stone, and the meridians that join every relay to the gate.
 */
export function createBeacons(ctx: RenderContext, clock: WakeClock): Piece {
  const { realm, game, shared } = ctx;
  const relays = realm.relays.map((r, i) => instrument(r.at, r.core, i * 2.1));
  const stones = realm.relays.map((r, i) => r.conduits.map((at, k) => instrument(at, r.core, i * 2.1 + k * 1.3 + 0.7)));
  const stoneCount = stones.reduce((n, s) => n + s.length, 0);
  const instruments = relays.length + stoneCount;

  // One more glow per relay: the aura that gathers with the breath and floods the air at the release.
  const glows = createGlows(ctx, instruments + relays.length, 40);
  const wave = createWave(ctx);
  const pools = createPools(ctx, instruments, 39);
  // Each relay: its column, and its meridian. Each stone: its chord.
  const strands = createStrands(ctx, relays.length * 2 + stoneCount, 41);
  const motes = createMotes(ctx, relays.length);
  const gate = realm.gate;
  const gateCentre = { x: gate.at.x, y: gate.at.y + gate.centre * gate.at.scale, z: gate.at.z };

  const glow: Glow = { x: 0, y: 0, z: 0, radius: 0, minPixels: 0, intensity: 0, r: 0, g: 0, b: 0 };
  const pool: Pool = {
    x: 0,
    y: 0,
    z: 0,
    reach: 0,
    rings: -1,
    ringStrength: 0,
    inhale: 0,
    halo: 0,
    spread: 1,
    lamp: 0,
    lampHeight: 0,
    r: 0,
    g: 0,
    b: 0,
  };
  const strand: Strand = {
    from: { x: 0, y: 0, z: 0 },
    to: { x: 0, y: 0, z: 0 },
    lift: 0,
    width: 0,
    minPixels: 0,
    fade: 0,
    reach: 0,
    intensity: 0,
    drawn: 1,
    head: 0,
    r: 0,
    g: 0,
    b: 0,
  };
  /** The colour of an awake light, by the realm's mood. */
  const awake: [number, number, number] = [0, 0, 0];

  /** Closer craft, brighter sleeper: readable at 300 m, warm at hand. */
  const nearness = (p: Vector3) => {
    const c = game.craft;
    return 1 - smoothstep(25, 320, Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z));
  };

  const updateRelay = (i: number, t: number, time: number) => {
    const r = relays[i]!;
    const s = r.at.scale;
    const asleep = t < 0;
    const core = placeCore(r, asleep ? 0 : clipTime(t));
    const ember = breath(time, r.phase) * (0.8 + 2.2 * nearness(core));
    const { bloom: B, release: R } = BEAT;
    const inhale = asleep ? 0 : span(t, 0, B);
    const rise = asleep ? 0 : span(t, B, R);
    const flare = t < R ? 0 : Math.exp(-(t - R) * 1.5) * span(t, R, R + 0.12);
    const settle = span(t, R + 0.6, R + 4.5);
    const sunny = smoothstep(0.1, 0.8, shared.uAwaken.value);
    for (let k = 0; k < 3; k++) awake[k] = lerp(JADE[k]!, GOLD[k]!, sunny);

    // The core: ember, the breath drawn in, a lantern climbing through the petals, the flare, then a calm halo.
    Object.assign(glow, core);
    const hum = 1 + 0.08 * Math.sin(time * 0.8 + r.phase);
    const lantern = lerp(lerp(ember, 2.6, inhale * inhale), 5.5, rise);
    glow.radius = s * (asleep ? 4.4 : lerp(lerp(4.4, 3.2, inhale), 7, rise) * (1 - settle) + 7 * settle + 16 * flare);
    glow.minPixels = 5;
    glow.intensity = asleep ? ember : lantern * (1 - settle) + 1.1 * hum * settle + 12 * flare;
    mixRgb(EMBER, BREATH, inhale, glow);
    toward(glow, GOLD, 0.3 * rise + 0.5 * flare);
    toward(glow, awake, settle);
    glows.set(i, glow, 0.5);

    const out = t - R;
    glow.radius = s * (out < 0 ? lerp(46, 8, inhale) + 6 * rise : 22 + 50 * (1 - Math.exp(-out * 1.6)));
    glow.minPixels = 0;
    const aura = asleep ? 0 : out < 0 ? 0.45 * inhale * inhale * (1 - rise) + 0.7 * rise : 1.5 * Math.exp(-out * 1.1) * span(out, 0, 0.1);
    // Spent, it is skipped rather than drawn as a wide quad of nothing.
    glow.intensity = aura > 0.002 ? aura : 0;
    mixRgb(BREATH, GOLD, out < 0 ? 0.3 : 0.7, glow);
    glows.set(instruments + i, glow, 0.25);

    // Light on the sea and the stone: a faint warmth asleep, the breath drawn inward, the core lighting the petals
    // and the water as it climbs, then a steady pool. The release itself is the wave's.
    pool.x = r.at.x;
    pool.y = r.at.y;
    pool.z = r.at.z;
    pool.reach = asleep ? 26 * s : 80 * s;
    pool.rings = -1;
    pool.ringStrength = 0;
    pool.inhale = asleep || t > B ? 0 : inhale;
    pool.halo = asleep ? 0.03 * ember : 0.25 * rise * (1 - settle) + 0.3 * settle + 0.8 * flare;
    pool.spread = s * (asleep ? 3 : 8);
    pool.lamp = asleep ? 0 : lerp(0.5 * inhale, 2.2, rise) * (1 - settle) + 1.1 * settle + 5 * flare;
    pool.lampHeight = core.y - pool.y;
    mixRgb(EMBER, BREATH, inhale, pool);
    toward(pool, GOLD, t < R ? 0.5 * rise : 1);
    toward(pool, awake, span(t, R + 3, R + 8));
    pools.set(i, pool);

    // The column leaps into the clouds with the release, then sinks to a soft flame of light standing over the relay.
    const climb = easeOut((t - R) / 0.8);
    const thin = span(t, R + 0.8, R + 6);
    strand.from.x = strand.to.x = core.x;
    strand.from.z = strand.to.z = core.z;
    strand.from.y = core.y + 1.5 * s;
    strand.to.y = core.y + COLUMN_HEIGHT;
    strand.lift = 0;
    strand.drawn = climb;
    strand.head = 3 * (1 - climb);
    strand.width = t < R ? 0 : lerp(7 * s * span(t, R, R + 0.25), 6, thin);
    strand.minPixels = 4;
    strand.fade = lerp(COLUMN_HEIGHT * 0.4, 55, thin);
    strand.reach = 2200;
    strand.intensity = t < R ? 0 : lerp(2.2, 0.26, thin);
    mixRgb(BREATH, awake, thin, strand);
    strands.set(i, strand, 0.3 * (1 - thin));

    // The meridian sets out once the realm has answered and runs along a great arc to the gate, then all but fades.
    const length = Math.hypot(gateCentre.x - core.x, gateCentre.z - core.z);
    const leaves = R + 1.2;
    Object.assign(strand.from, core);
    Object.assign(strand.to, gateCentre);
    strand.lift = (length * length) / (8 * MERIDIAN_RADIUS);
    strand.drawn = span(t, leaves, MERIDIAN_ARRIVES);
    strand.head = 9;
    strand.width = 0.9;
    strand.minPixels = 3;
    strand.fade = 0;
    strand.reach = 600;
    strand.intensity = t < leaves ? 0 : lerp(0.12, 0.02, span(t, MERIDIAN_ARRIVES - 1, MERIDIAN_ARRIVES + 5));
    toward(strand, GOLD, 1);
    strands.set(relays.length + i, strand, 0);

    motes.set(i, r.at, t);
    return { core, out, inhale: inhale * (1 - rise) };
  };

  const updateStone = (slot: number, chord: number, st: Instrument, ts: number, relayCore: Vector3, pull: number, time: number) => {
    const s = st.at.scale;
    const asleep = ts < 0;
    const core = placeCore(st, asleep ? 0 : clipTime(ts, STONE_SECONDS));
    const ember = breath(time, st.phase) * (0.7 + 2 * nearness(core));
    const chime = asleep ? 0 : Math.exp(-ts * 1.8) * span(ts, 0, 0.12);
    const lit = asleep ? 0 : span(ts, 0, 0.6);
    Object.assign(glow, core);
    glow.radius = s * (asleep ? 2.4 : 3 + 7 * chime);
    glow.minPixels = 3;
    glow.intensity = asleep ? ember : lerp(ember, 0.9, lit) + 8 * chime + 2 * pull;
    mixRgb(EMBER, awake, lit, glow);
    glows.set(slot, glow, 0.45);

    pool.x = st.at.x;
    pool.y = st.at.y;
    pool.z = st.at.z;
    pool.reach = asleep ? 12 : ts < 3 ? 70 : 22;
    pool.rings = asleep || ts > 3 ? -1 : ts;
    pool.ringStrength = 1.1;
    pool.inhale = 0;
    pool.halo = asleep ? 0.025 * ember : 0.22 * lit;
    pool.spread = 3;
    pool.lamp = asleep ? 0 : 0.6 * lit + 3 * chime;
    pool.lampHeight = core.y - st.at.y;
    mixRgb(EMBER, awake, lit, pool);
    pools.set(slot, pool);

    // A chord of light strung from the stone up to its relay's core.
    const length = Math.hypot(relayCore.x - core.x, relayCore.z - core.z);
    Object.assign(strand.from, core);
    Object.assign(strand.to, relayCore);
    strand.lift = length * 0.16;
    strand.drawn = asleep ? 0 : span(ts, 0.25, 1.9);
    strand.head = 2.5;
    strand.width = 0.7;
    strand.minPixels = 3;
    strand.fade = 0;
    strand.reach = 420;
    strand.intensity = asleep ? 0 : lerp(0.9, 0.18, span(ts, 1.9, 5)) + 1.5 * pull;
    mixRgb(awake, BREATH, pull, strand);
    strands.set(chord, strand, 0);
  };

  return {
    update({ time }) {
      let slot = relays.length;
      let chord = relays.length * 2;
      // Only the freshest release is drawn: two at once would be a rare accident of play.
      let freshest = -1;
      relays.forEach((_, i) => {
        const { core, out, inhale } = updateRelay(i, clock.relay[i]!, time);
        if (out > 0 && (freshest < 0 || out < clock.relay[freshest]! - BEAT.release)) freshest = i;
        stones[i]!.forEach((st, k) => updateStone(slot++, chord++, st, clock.stone[i]![k]!, core, inhale, time));
      });
      if (freshest >= 0) wave.set(relays[freshest]!.core, clock.relay[freshest]! - BEAT.release, RELEASE_TINT);
      else wave.set(relays[0]!.core, -1, RELEASE_TINT);
      glows.commit();
      pools.commit();
      strands.commit();
      motes.commit();
    },
    dispose() {
      glows.dispose();
      wave.dispose();
      pools.dispose();
      strands.dispose();
      motes.dispose();
    },
  };
}
