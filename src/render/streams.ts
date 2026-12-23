import { BackSide, BufferAttribute, DataTexture, FloatType, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, RGBAFormat, Vector4 } from 'three';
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
const KIND = { wisp: 0, petal: 1, glint: 2 } as const;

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
  { kind: KIND.wisp, perMetre: 0.05, length: [50, 110], speed: [22, 40], width: [7, 14], long: true },
  { kind: KIND.glint, perMetre: 1.6, length: [0.25, 0.4], speed: [26, 48], width: [0.25, 0.4], long: false },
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

/** Two rows per stream: positions, then tangents. Read with texelFetch, so no float filtering is needed. */
function bake(streams: readonly Stream[]): { texture: DataTexture; lengths: number[]; points: Float32Array[] } {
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
/** A sky river leaves the crown as a narrow spout and opens out over its first stretch. */
float pour(float s) {
  return 0.35 + 0.65 * smoothstep(0.0, 160.0, s);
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
      const count = Math.round(kind.perMetre * lengths[k]! * kit.density);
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
          // Three braids winding slowly round the centre line as they flow.
          float braid = floor(fract(seed * 7.31) * 3.0);
          float ang = braid * 2.0944 + (s - uClock * 34.0) * 0.022 + (fract(seed * 3.3) - 0.5) * 0.9;
          float r = st.z * 0.42 * pour(s) * (0.6 + 0.8 * aB.x);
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
        } else {
          across = normalize(cross(tangent, toCam) + vec3(1e-4));
        }
        p += across * position.y * width;

        float shown = step(0.0, s) * step(s, st.x) * step(s, st.y);
        // A bright front runs ahead as a stream sweeps into being.
        float front = st.y < st.x ? exp(-pow((st.y - s) / 40.0, 2.0)) : 0.0;
        float fade = smoothstep(0.0, 30.0, s) * (1.0 - smoothstep(st.x - 40.0, st.x, s));
        float reach = (1.0 - smoothstep(st.w > 0.5 ? 900.0 : 250.0, st.w > 0.5 ? 1900.0 : 600.0, dist)) * smoothstep(1.5, 4.0, dist);
        // Cloud wisps face the eye; seen end-on, or close by, they would read as streaks, so they give way.
        if (kind == ${KIND.wisp}) reach *= smoothstep(0.25, 0.65, length(cross(tangent, view))) * smoothstep(20.0, 80.0, dist);
        // On the water they keep out of the eye: thin near the camera, thinner still at speed.
        float quiet = st.w > 0.5 ? 1.0 : smoothstep(3.0, 16.0, dist) * (1.0 - 0.6 * smoothstep(12.0, 35.0, length(uCraftVel)) * (1.0 - smoothstep(20.0, 60.0, dist)));
        vGlow = shown * fade * keep * reach * quiet * (1.0 + 4.0 * front);
        vAlpha = shown * fade * reach * quiet;
        vKind = kind;
        vUv = vec2(u, position.y);
        vColor = (kind == ${KIND.petal} ? airLight(view, 0.5) : streamLight(view)) * airClear(cameraPosition, p);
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
        if (vKind == ${KIND.wisp}) {
          float across = exp(-v * v * 2.5);
          float along = pow(sin(3.14159 * u), 1.5);
          float flow = 0.6 + 0.4 * sin(u * 9.0 - uClock * 1.2 + v * 2.0);
          gl_FragColor = vec4(vColor * warm * across * along * flow * vGlow * 0.07, 0.0);
        } else if (vKind == ${KIND.glint}) {
          float d = length(vec2(u * 2.0 - 1.0, v));
          float spark = exp(-d * d * 4.0);
          gl_FragColor = vec4(vColor * warm * spark * vGlow * 2.2, 0.0);
        } else {
          // A petal: a leaf-shaped silhouette, sea-green asleep, rose once the realm wakes.
          float outline = pow(sin(3.14159 * u), 0.6);
          float a = smoothstep(outline, outline * 0.7, abs(v)) * vAlpha * 0.6;
          vec3 albedo = mix(vec3(0.5, 0.66, 0.64), vec3(0.95, 0.62, 0.5), uAwaken);
          gl_FragColor = vec4(vColor * albedo * a * (0.75 + 0.25 * vGlow), a);
        }
      }`,
  });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  return mesh;
}

/** Rings and sides of the tube each sky river's glow is drawn on. */
const TUBE = { rings: 200, sides: 14 };

/**
 * The glowing body of each sky river: a tube whose inside faces integrate a soft column of light along each
 * view ray. From afar it is a luminous band; from inside, a bright tunnel running on ahead.
 */
function rivers(kit: AirKit, streams: readonly Stream[], uniforms: Uniforms): Mesh | null {
  const sky = streams.flatMap((s, k) => (s.medium === 'sky' ? [k] : []));
  if (sky.length === 0) return null;
  const geometry = new InstancedBufferGeometry();
  const position: number[] = [];
  const index: number[] = [];
  for (let r = 0; r <= TUBE.rings; r++) for (let a = 0; a <= TUBE.sides; a++) position.push(r / TUBE.rings, a / TUBE.sides, 0);
  for (let r = 0; r < TUBE.rings; r++)
    for (let a = 0; a < TUBE.sides; a++) {
      const i = r * (TUBE.sides + 1) + a;
      const j = i + TUBE.sides + 1;
      index.push(i, j, i + 1, i + 1, j, j + 1);
    }
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  geometry.setIndex(index);
  geometry.setAttribute('aStream', new InstancedBufferAttribute(new Float32Array(sky), 1));
  geometry.instanceCount = sky.length;
  const material = fxMaterial(kit, {
    side: BackSide,
    defines: { STREAMS: streams.length, STEP },
    uniforms,
    vertex: /* glsl */ `
      ${PATH_GLSL}
      attribute float aStream;
      varying vec3 vWorld;
      varying vec3 vAxis;
      varying vec3 vTangent;
      varying float vS;
      flat varying int vK;
      void main() {
        int k = int(aStream);
        vec4 st = uStream[k];
        float s = position.x * st.x;
        vec3 tangent;
        vec3 axis = pathAt(k, s, tangent);
        vec3 side = normalize(cross(tangent, vec3(0.0, 1.0, 0.0)));
        vec3 up = cross(side, tangent);
        float a = position.y * 6.2832;
        vWorld = axis + (side * cos(a) + up * sin(a)) * st.z * 1.25 * pour(s);
        vAxis = axis;
        vTangent = tangent;
        vS = s;
        vK = k;
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragment: /* glsl */ `
      ${PATH_GLSL}
      varying vec3 vWorld;
      varying vec3 vAxis;
      varying vec3 vTangent;
      varying float vS;
      flat varying int vK;
      uniform float uInside[STREAMS];
      float erfApprox(float x) {
        x = clamp(x, -3.0, 3.0);
        return tanh(1.1284 * x + 0.1009 * x * x * x);
      }
      /**
       * Light gathered between l0 and l1 along a view ray through a soft line of light of width w running along the
       * river. o is the eye's offset from that line across the river, u the unit direction the ray crosses it in,
       * and across how fast it does. Exact, and smooth all the way to a ray running straight down the river.
       */
      float lineLight(vec3 o, vec3 u, float across, float l0, float l1, float w) {
        float a = dot(o, u);
        float miss = exp(-max(dot(o, o) - a * a, 0.0) / (w * w));
        if (across < 0.02) return miss * (l1 - l0) * exp(-pow(a + 0.5 * (l0 + l1) * across, 2.0) / (w * w));
        return miss * w * 0.8862 / across * (erfApprox((a + l1 * across) / w) - erfApprox((a + l0 * across) / w));
      }
      void main() {
        vec4 st = uStream[vK];
        vec3 toFrag = vWorld - cameraPosition;
        float l1 = length(toFrag);
        vec3 rd = toFrag / l1;
        vec3 t = normalize(vTangent);
        vec3 o = cameraPosition - vAxis;
        o -= t * dot(o, t);
        vec3 perp = rd - t * dot(rd, t);
        float across = length(perp);
        vec3 u = perp / max(across, 1e-4);
        float w = pour(vS);
        float sigma = st.z * 0.42 * w;
        // Where the ray enters this stretch of tube. The air within a few tens of metres of the eye stays clear,
        // so riding inside the river never fogs the view.
        float a = dot(o, u);
        float radius = st.z * 1.25 * w;
        float l0 = (-a - sqrt(max(radius * radius - dot(o, o) + a * a, 0.0))) / max(across, 1e-4);
        l0 = clamp(max(l0, 25.0), l1 - 400.0, l1);
        float core = lineLight(o, u, across, l0, l1, sigma);
        // Three braids of sunlit air twisting round the core as they pour downstream. Seen end-on from inside
        // they would converge like speed lines, so there they give way to the glow ahead.
        vec3 side = normalize(cross(t, vec3(0.0, 1.0, 0.0)));
        vec3 up = cross(side, t);
        float flow = vS - uClock * 34.0;
        float strand = st.z * 0.1 * w;
        float braids = 0.0;
        for (int b = 0; b < 3; b++) {
          float phi = float(b) * 2.0944 + flow * 0.022;
          vec3 q = (side * cos(phi) + up * sin(phi)) * sigma;
          braids += lineLight(o - q, u, across, l0, l1, strand) * (0.65 + 0.35 * sin(flow * 0.045 + float(b) * 2.0));
        }
        float inside = uInside[vK];
        braids *= mix(1.0, smoothstep(0.35, 0.8, across), inside);
        float glow = 1.0 - exp(-(core * 0.25 + braids * 2.6) * mix(0.1, 0.03, inside));
        float shown = 1.0 - smoothstep(st.y - 60.0, st.y, vS);
        float ends = smoothstep(0.0, 40.0, vS) * (1.0 - smoothstep(st.x - 80.0, st.x, vS));
        // A bright front runs ahead as the river draws itself in.
        float front = st.y < st.x ? exp(-pow((st.y - vS) / 50.0, 2.0)) : 0.0;
        vec3 tint = mix(vec3(0.85, 0.95, 1.0), vec3(1.0, 0.84, 0.6), clamp(braids / (strand * 4.0), 0.0, 1.0));
        vec3 color = streamLight(rd) * tint * glow * shown * ends * (1.0 + 2.0 * front);
        gl_FragColor = vec4(color * airClear(cameraPosition, mix(cameraPosition, vAxis, 0.5)), 0.0);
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
  const { texture, lengths, points } = bake(streams);
  const state = streams.map((s, k) => new Vector4(lengths[k], isOpen(s.opens) ? lengths[k] : 0, s.radius, s.medium === 'sky' ? 1 : 0));
  const inside = streams.map(() => 0);
  const uniforms = { uPath: { value: texture }, uStream: { value: state }, uInside: { value: inside } };
  const parts = [drifters(kit, streams, lengths, uniforms, true), drifters(kit, streams, lengths, uniforms, false), rivers(kit, streams, uniforms)].filter((m): m is Mesh => m !== null);
  for (const part of parts) ctx.scene.add(onLayer(part, LAYER.fx));
  return {
    update({ dt, view }) {
      const eye = view.position;
      streams.forEach((s, k) => {
        const v = state[k]!;
        v.y = isOpen(s.opens) ? Math.min(v.x, v.y + SWEEP[s.medium] * dt) : 0;
        inside[k] = 1 - smoothstep(s.radius * 0.6, s.radius * 1.1, nearest(points[k]!, eye));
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
