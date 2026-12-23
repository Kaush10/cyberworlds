import { BufferAttribute, DataTexture, FloatType, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, RGBAFormat, Vector4 } from 'three';
import type { IsOpen, Stream } from '../sim/flow';
import { random, type Vec3 } from '../sim/math';
import { type AirKit, fxMaterial } from './airkit';
import { LAYER, onLayer, type Piece, type RenderContext } from './contract';

/** Metres between baked path samples. */
const STEP = 4;
/** Long drifters bend with the path; short ones are a single quad. */
const SEGMENTS = { long: 24, short: 1 };
const RIVER_SEGMENTS = 480;
/** How fast a newly opened stream sweeps into being along its path, m/s. */
const SWEEP = { sky: 190, water: 120 };

/** What drifts along a stream. Each kind has its own shape and motion in the shader. */
const KIND = { thread: 0, feather: 1, petal: 2, glint: 3, silk: 4 } as const;

interface Kind {
  kind: number;
  /** Per metre of stream, before density. */
  perMetre: number;
  length: readonly [number, number];
  speed: readonly [number, number];
  width: readonly [number, number];
  long: boolean;
}

const SKY: readonly Kind[] = [
  { kind: KIND.silk, perMetre: 0.035, length: [70, 170], speed: [28, 52], width: [1.4, 3.6], long: true },
  { kind: KIND.thread, perMetre: 0.3, length: [10, 34], speed: [40, 90], width: [0.03, 0.07], long: true },
  { kind: KIND.feather, perMetre: 0.3, length: [0.45, 0.8], speed: [24, 50], width: [0.12, 0.2], long: false },
  { kind: KIND.glint, perMetre: 0.5, length: [0.12, 0.2], speed: [30, 70], width: [0.1, 0.16], long: false },
];
const WATER: readonly Kind[] = [
  { kind: KIND.petal, perMetre: 0.32, length: [0.22, 0.34], speed: [4, 8], width: [0.14, 0.22], long: false },
  { kind: KIND.glint, perMetre: 0.22, length: [0.08, 0.14], speed: [6, 12], width: [0.08, 0.12], long: false },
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

/** Two rows per stream: positions, then tangents. Read with texelFetch, so no float filtering is needed. */
function bake(streams: readonly Stream[]): { texture: DataTexture; lengths: number[] } {
  const laid = streams.map((s) => lay(s.path));
  const width = Math.max(...laid.map((l) => l.points.length / 3));
  const data = new Float32Array(width * streams.length * 2 * 4);
  laid.forEach((l, k) => {
    for (let n = 0; n < l.points.length / 3; n++) {
      data.set([l.points[n * 3]!, l.points[n * 3 + 1]!, l.points[n * 3 + 2]!, 1], ((k * 2) * width + n) * 4);
      data.set([l.tangents[n * 3]!, l.tangents[n * 3 + 1]!, l.tangents[n * 3 + 2]!, 0], ((k * 2 + 1) * width + n) * 4);
    }
  });
  const texture = new DataTexture(data, width, streams.length * 2, RGBAFormat, FloatType);
  texture.needsUpdate = true;
  return { texture, lengths: laid.map((l) => l.length) };
}

const PATH_GLSL = /* glsl */ `
uniform sampler2D uPath;
/** x length, y revealed metres, z radius, w 1 for sky. */
uniform vec4 uStream[STREAMS];
vec3 pathAt(int k, float s, out vec3 tangent) {
  float x = clamp(s, 0.0, uStream[k].x) / float(STEP);
  int i = int(x);
  float f = x - float(i);
  tangent = normalize(mix(texelFetch(uPath, ivec2(i, 2 * k + 1), 0).xyz, texelFetch(uPath, ivec2(i + 1, 2 * k + 1), 0).xyz, f));
  return mix(texelFetch(uPath, ivec2(i, 2 * k), 0).xyz, texelFetch(uPath, ivec2(i + 1, 2 * k), 0).xyz, f);
}
`;

const strip = (segments: number): { position: BufferAttribute; index: number[] } => {
  const position = new Float32Array((segments + 1) * 6);
  const index: number[] = [];
  for (let i = 0; i <= segments; i++) position.set([i / segments, -1, 0, i / segments, 1, 0], i * 6);
  for (let i = 0; i < segments; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  return { position: new BufferAttribute(position, 3), index };
};

/** Everything of one length class that drifts along any stream, in one draw. */
function drifters(kit: AirKit, streams: readonly Stream[], lengths: number[], uniforms: object, long: boolean): Mesh {
  const rand = random(71);
  const a: number[] = [];
  const b: number[] = [];
  const span = (r: readonly [number, number]) => r[0] + (r[1] - r[0]) * rand();
  streams.forEach((stream, k) => {
    for (const kind of stream.medium === 'sky' ? SKY : WATER) {
      if (kind.long !== long) continue;
      const count = Math.round(kind.perMetre * lengths[k]! * kit.density);
      for (let i = 0; i < count; i++) {
        a.push(k, rand(), span(kind.speed), span(kind.length));
        b.push(Math.sqrt(rand()), rand() * 6.2832, span(kind.width), kind.kind);
      }
    }
  });
  const geometry = new InstancedBufferGeometry();
  const { position, index } = strip(long ? SEGMENTS.long : SEGMENTS.short);
  geometry.setAttribute('position', position);
  geometry.setIndex(index);
  geometry.setAttribute('aA', new InstancedBufferAttribute(new Float32Array(a), 4));
  geometry.setAttribute('aB', new InstancedBufferAttribute(new Float32Array(b), 4));
  geometry.instanceCount = a.length / 4;
  const material = fxMaterial(kit, {
    defines: { STREAMS: streams.length, STEP },
    uniforms: uniforms as never,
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
        int kind = int(aB.w);
        float u = position.x;
        float len = aA.w;
        float head = mod(aA.y * (st.x + len) + uClock * aA.z, st.x + len);
        float s = head - u * len;
        vec3 tangent;
        vec3 base = pathAt(k, s, tangent);
        vec3 side = normalize(cross(tangent, vec3(0.0, 1.0, 0.0)));
        vec3 up = cross(side, tangent);
        float seed = aB.y;
        vec3 p;
        if (st.w > 0.5) {
          // Braided around the centre line, turning slowly as it flows.
          float ang = seed + s * 0.011 + uClock * 0.1;
          float r = aB.x * st.z * 0.85;
          if (kind == ${KIND.silk}) {
            ang = seed + s * 0.006 + uClock * 0.04;
            r = st.z * (0.5 + 0.4 * aB.x);
          }
          if (kind == ${KIND.feather}) {
            ang += sin(uClock * 1.7 + seed * 9.0) * 0.25;
            r += sin(uClock * 2.3 + seed * 5.0) * 0.8;
          }
          p = base + (side * cos(ang) + up * sin(ang)) * r;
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
        } else if (kind == ${KIND.silk}) {
          // Lies on the river's tube like cloth, twisting gently as it flows.
          float ang = seed + s * 0.006 + uClock * 0.04;
          vec3 round = -side * sin(ang) + up * cos(ang);
          vec3 radial = side * cos(ang) + up * sin(ang);
          float twist = 0.6 * sin(s * 0.018 + seed * 3.0 + uClock * 0.3);
          across = round * cos(twist) + radial * sin(twist);
        } else if (kind == ${KIND.feather}) {
          float flutter = sin(uClock * 4.0 + seed * 17.0);
          across = normalize(cross(tangent, toCam) + up * flutter * 0.6);
        } else {
          across = normalize(cross(tangent, toCam) + vec3(1e-4));
        }
        p += across * position.y * width;

        float shown = step(0.0, s) * step(s, st.x) * step(s, st.y);
        // A bright front runs ahead as a stream sweeps into being.
        float front = st.y < st.x ? exp(-pow((st.y - s) / 40.0, 2.0)) : 0.0;
        float fade = smoothstep(0.0, 30.0, s) * (1.0 - smoothstep(st.x - 40.0, st.x, s));
        float reach = (1.0 - smoothstep(st.w > 0.5 ? 350.0 : 250.0, st.w > 0.5 ? 1100.0 : 600.0, dist)) * smoothstep(1.5, kind == ${KIND.thread} ? 30.0 : kind == ${KIND.feather} ? 12.0 : kind == ${KIND.silk} ? 10.0 : 4.0, dist);
        vGlow = shown * fade * keep * reach * (1.0 + 4.0 * front);
        vAlpha = shown * fade * reach;
        vKind = kind;
        vUv = vec2(u, position.y);
        vColor = airLight(view, 0.6) * airClear(cameraPosition, p);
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
          float across = exp(-v * v * 3.5);
          float along = smoothstep(0.0, 0.04, u) * pow(1.0 - u, 1.6);
          gl_FragColor = vec4(vColor * warm * across * along * vGlow * 0.4, 0.0);
        } else if (vKind == ${KIND.glint}) {
          float d = length(vec2(u * 2.0 - 1.0, v));
          float spark = exp(-d * d * 4.0);
          gl_FragColor = vec4(vColor * warm * spark * vGlow * 2.2, 0.0);
        } else if (vKind == ${KIND.silk}) {
          float across = smoothstep(1.0, 0.35, abs(v)) * (0.75 + 0.25 * cos(v * 9.0));
          float along = pow(sin(3.14159 * u), 0.9);
          float flow = 0.55 + 0.45 * sin(u * 14.0 - uClock * 2.2 + v * 1.5);
          gl_FragColor = vec4(vColor * warm * across * along * flow * vGlow * 0.11, 0.0);
        } else {
          // A leaf-shaped silhouette with a fine spine.
          float outline = pow(sin(3.14159 * u), 0.6);
          float shape = smoothstep(outline, outline * 0.7, abs(v));
          float spine = vKind == ${KIND.feather} ? 1.0 - 0.35 * exp(-v * v * 60.0) : 1.0;
          vec3 albedo = vKind == ${KIND.petal} ? mix(vec3(0.82, 0.86, 0.9), vec3(1.0, 0.8, 0.72), uAwaken) : vec3(0.95, 0.93, 0.88);
          float a = shape * vAlpha * (vKind == ${KIND.petal} ? 0.85 : 0.4);
          // Thin vanes glow when the sun is behind them.
          float rim = vKind == ${KIND.feather} ? 1.6 : 1.0;
          gl_FragColor = vec4(vColor * albedo * spine * a * rim * (0.75 + 0.25 * vGlow), a);
        }
      }`,
  });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  return mesh;
}

/** The broad glowing river each sky stream makes, so it reads from across the realm. */
function rivers(kit: AirKit, streams: readonly Stream[], uniforms: object): Mesh | null {
  const sky = streams.flatMap((s, k) => (s.medium === 'sky' ? [k] : []));
  if (sky.length === 0) return null;
  const geometry = new InstancedBufferGeometry();
  const { position, index } = strip(RIVER_SEGMENTS);
  geometry.setAttribute('position', position);
  geometry.setIndex(index);
  geometry.setAttribute('aStream', new InstancedBufferAttribute(new Float32Array(sky), 1));
  geometry.instanceCount = sky.length;
  const material = fxMaterial(kit, {
    defines: { STREAMS: streams.length, STEP },
    uniforms: uniforms as never,
    vertex: /* glsl */ `
      ${PATH_GLSL}
      attribute float aStream;
      varying vec3 vColor;
      varying float vS;
      varying float vSide;
      varying float vFade;
      void main() {
        int k = int(aStream);
        vec4 st = uStream[k];
        float s = position.x * st.x;
        vec3 tangent;
        vec3 p = pathAt(k, s, tangent);
        vec3 toCam = cameraPosition - p;
        float dist = length(toCam);
        vec3 across = cross(tangent, toCam / dist);
        float broadside = length(across);
        p += across / max(broadside, 1e-3) * position.y * st.z * 1.1;
        float shown = 1.0 - smoothstep(st.y - 60.0, st.y, s);
        float ends = smoothstep(0.0, 60.0, s) * (1.0 - smoothstep(st.x - 80.0, st.x, s));
        // Inside the river, or looking straight down it, the threads carry the picture instead.
        float near = smoothstep(st.z * 1.2, st.z * 4.0, dist) * smoothstep(0.15, 0.5, broadside);
        vFade = shown * ends * near;
        vS = s;
        vSide = position.y;
        vColor = airLight(-toCam / dist, 0.5) * airClear(cameraPosition, p);
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragment: /* glsl */ `
      varying vec3 vColor;
      varying float vS;
      varying float vSide;
      varying float vFade;
      void main() {
        float v = vSide;
        float core = exp(-v * v * 2.2);
        float f1 = sin(vS * 0.031 - uClock * 2.4 + v * 5.0);
        float f2 = sin(vS * 0.013 - uClock * 1.1 - v * 9.0 + 1.7);
        float f3 = sin(vS * 0.07 - uClock * 4.0 + v * 17.0 + 4.1);
        float filaments = 0.45 + 0.25 * f1 + 0.18 * f2 + 0.12 * f3;
        vec3 tint = mix(vec3(0.75, 0.95, 1.0), vec3(1.0, 0.88, 0.68), core);
        gl_FragColor = vec4(vColor * tint * core * filaments * vFade * 0.34, 0.0);
      }`,
  });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  return mesh;
}

/** Sky rivers of light and the petals that drift along the water currents. */
export function createStreams(ctx: RenderContext, kit: AirKit, isOpen: IsOpen): Piece {
  const streams = ctx.realm.streams;
  if (streams.length === 0) return { update: () => {}, dispose: () => {} };
  const { texture, lengths } = bake(streams);
  const state = streams.map((s, k) => new Vector4(lengths[k], isOpen(s.opens) ? lengths[k] : 0, s.radius, s.medium === 'sky' ? 1 : 0));
  const uniforms = { uPath: { value: texture }, uStream: { value: state } };
  const parts = [drifters(kit, streams, lengths, uniforms, true), drifters(kit, streams, lengths, uniforms, false), rivers(kit, streams, uniforms)].filter((m): m is Mesh => m !== null);
  for (const part of parts) ctx.scene.add(onLayer(part, LAYER.fx));
  return {
    update({ dt }) {
      streams.forEach((s, k) => {
        const v = state[k]!;
        v.y = isOpen(s.opens) ? Math.min(v.x, v.y + SWEEP[s.medium] * dt) : 0;
      });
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
