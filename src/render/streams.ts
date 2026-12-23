import { BufferAttribute, DataTexture, FloatType, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, RGBAFormat, Vector4 } from 'three';
import type { RealmDefinition } from '../realms/types';
import type { IsOpen, Stream } from '../sim/flow';
import { random, smoothstep, type Vec3 } from '../sim/math';
import { type AirKit, fxMaterial, ribbon, type Uniforms } from './airkit';
import { LAYER, onLayer, type Piece, type RenderContext } from './contract';

/** Metres between baked path samples. */
const STEP = 4;
/** Long drifters bend with the path; short ones are a single quad. */
const SEGMENTS = { long: 24, short: 1 };
/** How fast a newly opened stream sweeps into being along its path, m/s. */
const SWEEP = { sky: 120, water: 120 };

/** What drifts along a stream. Each kind has its own shape and motion in the shader. */
const KIND = { thread: 0, petal: 1, glint: 2, pen: 3 } as const;

interface Kind {
  kind: number;
  /** Per metre of stream, before density. */
  perMetre: number;
  /** A fixed number per stream instead, whatever the density. */
  count?: number;
  length: readonly [number, number];
  speed: readonly [number, number];
  width: readonly [number, number];
  long: boolean;
}

const SKY: readonly Kind[] = [
  { kind: KIND.thread, perMetre: 0.09, length: [50, 160], speed: [80, 130], width: [0.12, 0.24], long: true },
  { kind: KIND.pen, perMetre: 0, count: 1, length: [220, 220], speed: [0, 0], width: [1.4, 1.4], long: true },
  { kind: KIND.glint, perMetre: 1.0, length: [0.25, 0.4], speed: [26, 48], width: [0.22, 0.36], long: false },
];
const WATER: readonly Kind[] = [
  { kind: KIND.petal, perMetre: 0.1, length: [0.22, 0.34], speed: [4, 8], width: [0.14, 0.22], long: false },
  { kind: KIND.glint, perMetre: 0.06, length: [0.08, 0.14], speed: [6, 12], width: [0.08, 0.12], long: false },
];

/** A smoothed path resampled at even arc length: xyz positions and unit tangents. */
function lay(path: readonly Vec3[]): { points: Float32Array; tangents: Float32Array; length: number } {
  const dense: Vec3[] = [];
  const at = (i: number) => path[Math.max(0, Math.min(path.length - 1, i))]!;
  for (let i = 0; i + 1 < path.length; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < 24; k++) {
      const t = k / 24;
      const t2 = t * t;
      const t3 = t2 * t;
      const cr = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
      dense.push({ x: cr(p0.x, p1.x, p2.x, p3.x), y: cr(p0.y, p1.y, p2.y, p3.y), z: cr(p0.z, p1.z, p2.z, p3.z) });
    }
  }
  dense.push(at(path.length - 1));
  const run = [0];
  for (let i = 1; i < dense.length; i++) {
    const a = dense[i - 1]!;
    const b = dense[i]!;
    run.push(run[i - 1]! + Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z));
  }
  const length = run[run.length - 1]!;
  const count = Math.ceil(length / STEP) + 2;
  const points = new Float32Array(count * 3);
  let j = 0;
  for (let n = 0; n < count; n++) {
    const s = Math.min(n * STEP, length);
    while (j < dense.length - 2 && run[j + 1]! < s) j++;
    const f = (s - run[j]!) / Math.max(run[j + 1]! - run[j]!, 1e-6);
    const a = dense[j]!;
    const b = dense[j + 1]!;
    points.set([a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, a.z + (b.z - a.z) * f], n * 3);
  }
  const tangents = new Float32Array(count * 3);
  for (let n = 0; n < count; n++) {
    const a = Math.max(0, n - 1);
    const b = Math.min(count - 1, n + 1);
    const dx = points[b * 3]! - points[a * 3]!;
    const dy = points[b * 3 + 1]! - points[a * 3 + 1]!;
    const dz = points[b * 3 + 2]! - points[a * 3 + 2]!;
    const l = Math.hypot(dx, dy, dz) || 1;
    tangents.set([dx / l, dy / l, dz / l], n * 3);
  }
  return { points, tangents, length };
}

/** Distance from a point to the nearest baked sample of a path. */
function nearest(points: Float32Array, p: Vec3): number {
  let best = Infinity;
  for (let i = 0; i < points.length; i += 3) best = Math.min(best, (points[i]! - p.x) ** 2 + (points[i + 1]! - p.y) ** 2 + (points[i + 2]! - p.z) ** 2);
  return Math.sqrt(best);
}

/** The path each stream is drawn along. A sky river that opens beside its relay is drawn on out of the relay's core. */
function drawnPath(realm: RealmDefinition, stream: Stream): readonly Vec3[] {
  const relay = stream.medium === 'sky' && typeof stream.opens === 'number' ? realm.relays[stream.opens] : undefined;
  if (!relay) return stream.path;
  const start = stream.path[0]!;
  const core = { x: relay.at.x, y: relay.at.y + relay.core * relay.at.scale, z: relay.at.z };
  return Math.hypot(core.x - start.x, core.y - start.y, core.z - start.z) < stream.radius * 3 ? [core, ...stream.path] : stream.path;
}

/** Metres along a baked path to where a sky river passes through the gate, or its whole length if it never does. */
function gateAt(realm: RealmDefinition, stream: Stream, points: Float32Array, length: number): number {
  if (stream.medium !== 'sky') return length;
  const { at, centre, radius } = realm.gate;
  const c = { x: at.x, y: at.y + centre * at.scale, z: at.z };
  let best = Infinity;
  let index = 0;
  for (let i = 0; i < points.length; i += 3) {
    const d = (points[i]! - c.x) ** 2 + (points[i + 1]! - c.y) ** 2 + (points[i + 2]! - c.z) ** 2;
    if (d < best) [best, index] = [d, i / 3];
  }
  return Math.sqrt(best) < radius * at.scale ? Math.min(index * STEP, length) : length;
}

/** Two rows per stream: positions, then tangents. Read with texelFetch, so no float filtering is needed. */
function bake(paths: readonly (readonly Vec3[])[]): { texture: DataTexture; lengths: number[]; points: Float32Array[] } {
  const laid = paths.map((path) => lay(path));
  const width = Math.max(...laid.map((l) => l.points.length / 3));
  const data = new Float32Array(width * paths.length * 2 * 4);
  laid.forEach((l, k) => {
    for (let n = 0; n < l.points.length / 3; n++) {
      data.set([l.points[n * 3]!, l.points[n * 3 + 1]!, l.points[n * 3 + 2]!, 1], ((k * 2) * width + n) * 4);
      data.set([l.tangents[n * 3]!, l.tangents[n * 3 + 1]!, l.tangents[n * 3 + 2]!, 0], ((k * 2 + 1) * width + n) * 4);
    }
  });
  const texture = new DataTexture(data, width, paths.length * 2, RGBAFormat, FloatType);
  texture.needsUpdate = true;
  return { texture, lengths: laid.map((l) => l.length), points: laid.map((l) => l.points) };
}

const PATH_GLSL = /* glsl */ `
uniform sampler2D uPath;
/** x length, y revealed metres, z radius, w 1 for sky. */
uniform vec4 uStream[STREAMS];
/** The streams carry their own light, so they read away from the sun as well as toward it. */
vec3 streamLight(vec3 view) {
  float sun = min(phaseHG(dot(view, uSunDir), 0.5), 4.0);
  return uSunColor * (0.2 + 0.08 * sun) + skyRadiance(vec3(0.0, 1.0, 0.0)) * 0.6 + uHorizon * 0.3;
}
/** Where each stream's visible body ends: a sky river pours into the gate there. */
uniform float uEnd[STREAMS];
/** 1 while the eye is inside the stream. */
uniform float uInside[STREAMS];
/**
 * How wide a sky river is at s, as a share of its radius: drawn out of the relay as a thin skein, opening over its
 * first stretch, gathering again as it pours into the gate, and while it is being revealed, unfurling behind the pen.
 */
float riverWidth(int k, float s) {
  vec4 st = uStream[k];
  float open = 0.06 + 0.94 * smoothstep(30.0, 320.0, s);
  float gather = 1.0 - 0.3 * smoothstep(uEnd[k] - 280.0, uEnd[k], s);
  float unfurl = st.y >= st.x ? 1.0 : smoothstep(0.0, 240.0, st.y - s);
  return open * gather * unfurl;
}
/**
 * Sunlit silk: gold where the sun strikes it, cool pearl on the shaded side, and brighter where the eye looks through
 * it toward the sun. lit runs from -1, turned from the sun, to 1, facing it.
 */
vec3 silkLight(vec3 view, float lit) {
  vec3 gold = uSunColor * mix(vec3(0.9, 0.92, 1.0), vec3(1.0, 0.64, 0.32), uAwaken);
  vec3 pearl = (dot(skyRadiance(vec3(0.0, 1.0, 0.0)), vec3(0.3, 0.55, 0.15)) + dot(uHorizon, vec3(0.04))) * vec3(0.8, 0.94, 1.06);
  float through = min(phaseHG(dot(view, uSunDir), 0.65), 6.0);
  float sun = smoothstep(-0.2, 0.8, lit);
  return pearl * (0.8 - 0.4 * sun) + gold * (0.35 * sun + 0.03 * through);
}
vec3 pathAt(int k, float s, out vec3 tangent) {
  float x = clamp(s, 0.0, uStream[k].x) / float(STEP);
  int i = int(x);
  float f = x - float(i);
  tangent = normalize(mix(texelFetch(uPath, ivec2(i, 2 * k + 1), 0).xyz, texelFetch(uPath, ivec2(i + 1, 2 * k + 1), 0).xyz, f));
  return mix(texelFetch(uPath, ivec2(i, 2 * k), 0).xyz, texelFetch(uPath, ivec2(i + 1, 2 * k), 0).xyz, f);
}
`;

/** Everything of one length class that drifts along any stream, in one draw. */
function drifters(kit: AirKit, streams: readonly Stream[], lengths: number[], uniforms: Uniforms, long: boolean): Mesh {
  const rand = random(71);
  const a: number[] = [];
  const b: number[] = [];
  const span = (r: readonly [number, number]) => r[0] + (r[1] - r[0]) * rand();
  streams.forEach((stream, k) => {
    for (const kind of stream.medium === 'sky' ? SKY : WATER) {
      if (kind.long !== long) continue;
      const count = kind.count ?? Math.round(kind.perMetre * lengths[k]! * kit.density);
      for (let i = 0; i < count; i++) {
        a.push(k, rand(), span(kind.speed), span(kind.length));
        b.push(Math.sqrt(rand()), rand() * 6.2832, span(kind.width), kind.kind);
      }
    }
  });
  const geometry = ribbon(long ? SEGMENTS.long : SEGMENTS.short);
  geometry.setAttribute('aA', new InstancedBufferAttribute(new Float32Array(a), 4));
  geometry.setAttribute('aB', new InstancedBufferAttribute(new Float32Array(b), 4));
  geometry.instanceCount = a.length / 4;
  const material = fxMaterial(kit, {
    defines: { STREAMS: streams.length, STEP },
    uniforms,
    vertex: /* glsl */ `
      ${PATH_GLSL}
      attribute vec4 aA;
      attribute vec4 aB;
      varying vec3 vColor;
      varying vec2 vUv;
      varying float vGlow;
      varying float vAlpha;
      flat varying int vKind;
      void main() {
        int k = int(aA.x);
        vec4 st = uStream[k];
        float end = uEnd[k];
        int kind = int(aB.w);
        float u = position.x;
        float len = aA.w;
        float head = mod(aA.y * (end + len) + uClock * aA.z, end + len);
        // The pen rides the front while a river is being drawn.
        if (kind == ${KIND.pen}) head = st.y;
        float s = head - u * len;
        vec3 tangent;
        vec3 base = pathAt(k, s, tangent);
        vec3 side = normalize(cross(tangent, vec3(0.0, 1.0, 0.0)));
        vec3 up = cross(side, tangent);
        float seed = aB.y;
        vec3 p;
        float lit = 0.0;
        if (st.w > 0.5) {
          // Each thread keeps to its own streamline, a long slow helix through the open middle of the river.
          float ring = kind == ${KIND.pen} ? 0.0 : 0.18 + 0.6 * aB.x;
          float ang = seed + s * (fract(seed * 3.3) - 0.5) * 0.007 + 0.3 * sin(s * 0.005 + uClock * 0.08);
          float r = st.z * riverWidth(k, s) * ring * (1.0 + 0.12 * sin(s * 0.013 + seed * 5.0));
          vec3 radial = side * cos(ang) + up * sin(ang);
          p = base + radial * r;
          lit = dot(radial, uSunDir);
        } else {
          float lane = (aB.x * 2.0 - 1.0) * (fract(seed * 3.7) < 0.5 ? -1.0 : 1.0);
          float lift = kind == ${KIND.petal} ? 0.4 + 0.35 * fract(seed * 5.1) : 0.25 + 1.1 * fract(seed * 2.9);
          p = base + side * lane * st.z * 0.8 + vec3(0.0, lift + 0.08 * sin(uClock * 1.4 + seed * 7.0), 0.0);
          p += side * sin(s * 0.06 + seed * 11.0) * 2.5;
        }
        vec3 toCam = cameraPosition - p;
        float dist = length(toCam);
        vec3 view = -toCam / dist;
        float width = aB.z;
        float keep = pixelFloor(width, dist, 1.1);
        vec3 across;
        if (kind == ${KIND.petal}) {
          float tilt = 0.6 + 0.5 * sin(uClock * 1.1 + seed * 13.0);
          across = side * cos(tilt) + up * sin(tilt);
        } else {
          across = normalize(cross(tangent, toCam) + vec3(1e-4));
        }
        p += across * position.y * width;

        float shown = step(0.0, s) * step(s, end) * step(s, st.y);
        // The pen dives into the gate as the river reaches it.
        if (kind == ${KIND.pen}) shown *= 1.0 - smoothstep(end - 80.0, end, st.y);
        // A bright front runs ahead as a stream sweeps into being.
        float front = st.y < st.x ? exp(-pow((st.y - s) / 40.0, 2.0)) : 0.0;
        float fade = st.w > 0.5
          ? smoothstep(0.0, 4.0, s) * (1.0 - smoothstep(end - 15.0, end, s))
          : smoothstep(0.0, 30.0, s) * (1.0 - smoothstep(end - 40.0, end, s));
        float reach = st.w > 0.5
          ? (1.0 - smoothstep(1400.0, 2600.0, dist)) * smoothstep(5.0, 24.0, dist)
          : (1.0 - smoothstep(250.0, 600.0, dist)) * smoothstep(1.5, 4.0, dist);
        // On the water they keep out of the eye: thin near the camera, thinner still at speed.
        float quiet = st.w > 0.5 ? 1.0 : smoothstep(3.0, 16.0, dist) * (1.0 - 0.6 * smoothstep(12.0, 35.0, length(uCraftVel)) * (1.0 - smoothstep(20.0, 60.0, dist)));
        vGlow = shown * fade * keep * reach * quiet * (1.0 + 4.0 * front);
        // A few threads shine out among many faint ones.
        if (kind == ${KIND.thread}) vGlow *= 0.25 + 1.6 * pow(hash11(seed * 91.0), 3.0);
        vAlpha = shown * fade * reach * quiet;
        vKind = kind;
        vUv = vec2(u, position.y);
        vColor = (kind == ${KIND.petal} ? airLight(view, 0.5) : st.w > 0.5 ? silkLight(view, lit) : streamLight(view)) * airClear(cameraPosition, p);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragment: /* glsl */ `
      varying vec3 vColor;
      varying vec2 vUv;
      varying float vGlow;
      varying float vAlpha;
      flat varying int vKind;
      void main() {
        float u = vUv.x;
        float v = vUv.y;
        vec3 warm = mix(vec3(0.86, 0.92, 1.0), vec3(1.0, 0.86, 0.66), uAwaken);
        if (vKind == ${KIND.thread}) {
          // A silk thread with a bright head running on toward the gate.
          float along = smoothstep(0.0, 0.04, u) * pow(1.0 - u, 1.8);
          gl_FragColor = vec4(vColor * exp(-v * v * 4.0) * along * vGlow * 0.8, 0.0);
        } else if (vKind == ${KIND.pen}) {
          float along = exp(-u * 18.0) * 4.0 + pow(1.0 - u, 3.0) * 0.6;
          gl_FragColor = vec4(vColor * exp(-v * v * 3.0) * along * vGlow * 0.6, 0.0);
        } else if (vKind == ${KIND.glint}) {
          float d = length(vec2(u * 2.0 - 1.0, v));
          float spark = exp(-d * d * 4.0);
          gl_FragColor = vec4(vColor * warm * spark * vGlow * 2.2, 0.0);
        } else {
          // A petal: a leaf-shaped silhouette, sea-green asleep, rose once the realm wakes.
          float outline = pow(sin(3.14159 * u), 0.6);
          float a = (1.0 - smoothstep(outline * 0.7, outline, abs(v))) * vAlpha * 0.6;
          vec3 albedo = mix(vec3(0.5, 0.66, 0.64), vec3(0.95, 0.62, 0.5), uAwaken);
          gl_FragColor = vec4(vColor * albedo * a * (0.75 + 0.25 * vGlow), a);
        }
      }`,
  });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  return mesh;
}

/** Folds of each veil along and across its length. */
const VEIL = { rings: 256, across: 12 };

/** How each sky river's veils sit round its axis: angle, distance out and half width as shares of the radius. */
const VEILS: readonly (readonly [number, number, number])[] = [
  [0.5, 0.78, 0.5],
  [2.6, 0.86, 0.42],
  [4.4, 0.7, 0.55],
  [1.6, 0.95, 0.36],
  [5.5, 0.9, 0.4],
];

/**
 * The body of each sky river: a few long veils of silk hung round its axis, clear where they face the eye and bright
 * where they fold edge-on, like an aurora. They leave the middle open, so from inside the way ahead is always clear.
 */
function veils(kit: AirKit, streams: readonly Stream[], uniforms: Uniforms): Mesh | null {
  const sky = streams.flatMap((s, k) => (s.medium === 'sky' ? [k] : []));
  if (sky.length === 0) return null;
  const rand = random(19);
  const count = kit.density < 0.5 ? 3 : VEILS.length;
  const across = kit.density < 0.5 ? 8 : VEIL.across;
  const shape: number[] = [];
  const drift: number[] = [];
  for (const k of sky)
    for (const [angle, out, half] of VEILS.slice(0, count)) {
      shape.push(k, angle, out, half);
      drift.push(rand() * 10, (rand() - 0.5) * 0.8, 0.4 + 0.5 * rand(), (rand() - 0.5) * 0.003);
    }
  const geometry = new InstancedBufferGeometry();
  const position: number[] = [];
  const index: number[] = [];
  for (let r = 0; r <= VEIL.rings; r++) for (let a = 0; a <= across; a++) position.push(r / VEIL.rings, (a / across) * 2 - 1, 0);
  for (let r = 0; r < VEIL.rings; r++)
    for (let a = 0; a < across; a++) {
      const i = r * (across + 1) + a;
      const j = i + across + 1;
      index.push(i, j, i + 1, i + 1, j, j + 1);
    }
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  geometry.setIndex(index);
  geometry.setAttribute('aShape', new InstancedBufferAttribute(new Float32Array(shape), 4));
  geometry.setAttribute('aDrift', new InstancedBufferAttribute(new Float32Array(drift), 4));
  geometry.instanceCount = shape.length / 4;
  const material = fxMaterial(kit, {
    defines: { STREAMS: streams.length, STEP },
    uniforms,
    vertex: /* glsl */ `
      ${PATH_GLSL}
      /** Stream, angle round the axis, distance out and half width as shares of the radius. */
      attribute vec4 aShape;
      /** Seed, tilt, sway round the axis, twist per metre. */
      attribute vec4 aDrift;
      varying vec3 vP;
      varying vec3 vN;
      varying vec3 vT;
      varying vec2 vUv;
      varying vec3 vClear;
      varying float vFade;
      varying float vInside;
      varying float vSun;
      flat varying float vSeed;
      void main() {
        int k = int(aShape.x);
        vInside = uInside[k];
        vec4 st = uStream[k];
        float end = uEnd[k];
        float s = position.x * end;
        float v = position.y;
        vec3 t;
        vec3 axis = pathAt(k, s, t);
        vec3 side = normalize(cross(t, vec3(0.0, 1.0, 0.0)));
        vec3 up = cross(side, t);
        float seed = aDrift.x;
        float phi = aShape.y + aDrift.z * sin(s * 0.0042 + seed * 6.0 + uClock * 0.06) + aDrift.w * s;
        vec3 radial = side * cos(phi) + up * sin(phi);
        vec3 around = up * cos(phi) - side * sin(phi);
        // The sheet turns slowly between facing the axis and lying across it: broad strokes and fine lines in turn.
        float tilt = aDrift.y + 0.6 * sin(s * 0.0065 + seed * 3.0 - uClock * 0.05) + 0.5 * sin(s * 0.021 + seed * 7.0 - uClock * 0.12);
        vec3 wdir = around * cos(tilt) + radial * sin(tilt);
        vec3 n = cross(t, wdir);
        vSun = dot(radial, uSunDir);
        float r = st.z * riverWidth(k, s);
        // The sheet swells and narrows along its length like cloth in the wind, so its edges never run straight.
        float halfWidth = r * aShape.w * (0.6 + 0.4 * sin(s * 0.013 + seed * 4.0 - uClock * 0.1));
        // Broad pleats and fine ripples across them, both rolling slowly downstream.
        float ph = v * 5.0 + seed * 5.0 + 2.0 * sin(s * 0.02 - uClock * 0.3 + seed);
        float pr = v * 13.0 + s * 0.035 - uClock * 0.9 + seed * 2.0;
        vec3 p = axis + radial * (r * aShape.z) + (wdir * v + n * (0.16 * sin(ph) + 0.04 * sin(pr))) * halfWidth;
        vN = n - wdir * (0.8 * cos(ph) + 0.52 * cos(pr));
        vT = t;
        vP = p;
        vUv = vec2(s, v * (fract(seed * 1.7) < 0.5 ? -1.0 : 1.0));
        vSeed = seed;
        float dist = distance(p, cameraPosition);
        float shown = 1.0 - smoothstep(st.y - 30.0, st.y, s);
        // The veils thin away over the last stretch, leaving only threads to pour into the gate.
        float ends = smoothstep(0.0, 12.0, s) * (1.0 - smoothstep(end - 160.0, end - 10.0, s));
        // Far off, the fine folds blur together, so the sheets gather into one luminous stroke.
        vFade = shown * ends * smoothstep(6.0, 30.0, dist) * (1.0 + 2.5 * smoothstep(200.0, 1200.0, dist)) * (1.0 - smoothstep(1800.0, 3000.0, dist));
        vClear = airClear(cameraPosition, p);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragment: /* glsl */ `
      ${PATH_GLSL}
      varying float vInside;
      varying float vSun;
      varying vec3 vP;
      varying vec3 vN;
      varying vec3 vT;
      varying vec2 vUv;
      varying vec3 vClear;
      varying float vFade;
      flat varying float vSeed;
      void main() {
        // Close by, at the ends and ahead of the reveal the sheet is clear; those fragments cost nothing more.
        if (vFade < 0.002) discard;
        vec3 view = normalize(vP - cameraPosition);
        vec3 n = normalize(vN);
        float nv = dot(n, view);
        n *= -sign(nv);
        // Across the sheet, from its hem at -1 to its free edge at 1: a crisp bright hem, then a long fade, as in an aurora.
        float w = vUv.y;
        float aa = fwidth(w);
        float body = smoothstep(-1.0, -0.85, w) * pow(0.5 - 0.5 * w, 1.4);
        // The hem never thins below a pixel, and loses its light only slowly with distance, so it still draws a line far off.
        float hem = exp(-pow((w + 0.9) / max(0.02, aa), 2.0)) * sqrt(min(1.0, 0.02 / aa));
        // Silk threads run with the flow and light travels down them toward the gate.
        float s = vUv.x;
        // A few bright strands among many faint ones, wandering slowly apart and together downstream. Too fine to
        // resolve, they blur to their average.
        float x = w * 16.0 + vSeed * 13.0 + 1.5 * sin(s * 0.004 + vSeed);
        float f = fract(x) - 0.5;
        float strand = hash11(floor(x) + vSeed * 17.0);
        float fine = clamp(1.5 - aa * 40.0, 0.0, 1.0);
        float threads = mix(0.5, 0.25 + 2.2 * step(0.55, strand) * strand * exp(-f * f * 40.0), fine);
        float run = 0.5 + 0.5 * sin(s * 0.03 - uClock * 1.6 + w * 3.0 + vSeed * 4.0);
        run = 0.3 + 0.7 * run * run;
        // A thin sheet is all but clear face-on and glows where it turns edge-on to the eye. From inside, the walls all
        // around are seen edge-on, so there the glow is held back.
        float soft = mix(0.12, 0.4, vInside);
        float edge = 0.08 + 1.0 / (abs(nv) + soft) - 1.0 / (1.0 + soft);
        // Silk catches the sun in a band across its folds.
        vec3 h = normalize(uSunDir - view);
        float th = dot(normalize(vT), h);
        float sheen = pow(max(1.0 - th * th, 0.0), 40.0) * max(dot(n, uSunDir) + 0.3, 0.0);
        vec3 gold = uSunColor * mix(vec3(0.9, 0.92, 1.0), vec3(1.0, 0.78, 0.5), uAwaken);
        vec3 light = silkLight(view, 0.5 * (dot(n, uSunDir) + vSun)) * (body * threads * run * edge * 3.5 + hem * 1.5) + gold * sheen * body * 0.3;
        // Seen along the river, many sheets line up behind one another; they give way so it never piles into a cloud.
        float along = abs(dot(normalize(vT), view));
        float gain = mix(1.0, 0.5, vInside) * (1.0 - 0.6 * smoothstep(0.75, 0.98, along));
        gl_FragColor = vec4(light * vClear * vFade * gain, body * vFade * 0.02);
      }`,
  });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  return mesh;
}

/** Sky rivers of light and the petals that drift along the water currents. */
export function createStreams(ctx: RenderContext, kit: AirKit, isOpen: IsOpen): Piece {
  const { realm } = ctx;
  const streams = realm.streams;
  if (streams.length === 0) return { update: () => {}, dispose: () => {} };
  const { texture, lengths, points } = bake(streams.map((s) => drawnPath(realm, s)));
  const state = streams.map((s, k) => new Vector4(lengths[k], isOpen(s.opens) ? lengths[k] : 0, s.radius, s.medium === 'sky' ? 1 : 0));
  const ends = streams.map((s, k) => gateAt(realm, s, points[k]!, lengths[k]!));
  const inside = streams.map(() => 0);
  const uniforms = { uPath: { value: texture }, uStream: { value: state }, uEnd: { value: ends }, uInside: { value: inside } };
  const threads = drifters(kit, streams, ends, uniforms, true);
  const body = veils(kit, streams, uniforms);
  // Long drifters only ever belong to sky rivers, so with the veils they rest while no river is open.
  const skyOnly = [threads, body].filter((m): m is Mesh => m !== null);
  const parts = [...skyOnly, drifters(kit, streams, ends, uniforms, false)];
  for (const part of parts) ctx.scene.add(onLayer(part, LAYER.fx));
  return {
    update({ dt, view }) {
      let open = false;
      streams.forEach((s, k) => {
        const v = state[k]!;
        v.y = isOpen(s.opens) ? Math.min(v.x, v.y + SWEEP[s.medium] * dt) : 0;
        open ||= s.medium === 'sky' && v.y > 0;
        inside[k] = 1 - smoothstep(s.radius * 0.7, s.radius * 1.3, nearest(points[k]!, view.position));
      });
      for (const part of skyOnly) part.visible = open;
    },
    dispose() {
      texture.dispose();
      for (const part of parts) {
        part.removeFromParent();
        part.geometry.dispose();
        (part.material as { dispose(): void }).dispose();
      }
    },
  };
}
