import {
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Texture,
  UnsignedByteType,
  Vector4,
  WebGLRenderTarget,
} from 'three';
import type { Decoded } from './beyond.worker';
import type { RenderContext } from './contract';
import { NOISE_GLSL } from './fx';

/**
 * Realm II, the Verdant Dyson Canopy, as seen through the open Meridian Gate: a luminous morning in a valley of
 * trees the size of mountains, whose boughs hold the rings of an ancient machine round a small captive star.
 *
 * The picture is painted into cards that stand at their own depths behind the membrane, so they slide against
 * each other as the viewer moves. A point on a card at depth D is read at view + hit / D, where view is the
 * direction through the membrane as tangents (x across, y up) and hit is where the ray met the membrane, in
 * metres: the far cards barely move, the near ones slide.
 * Each silhouette card keeps its edge as a distance field in alpha, so it stays crisp from 800 m away to the
 * instant the ring fills the screen. What moves (falls, mist, flock, petals, light) is drawn live over the cards.
 *
 * The cards never change, so `npm run build:paintings` paints them once (beyond-paint.ts) into public/beyond.
 * Card 0 is radiance stored as RGBM up to FAR_RANGE. Each other card is sqrt(colour / 3) and, in its own
 * lossless image, the edge distance. Each is unpacked here into a mipmapped target the size this profile
 * draws it at, the distance in alpha.
 */
export interface Card {
  /** Metres behind the membrane. */
  depth: number;
  lo: readonly [number, number];
  hi: readonly [number, number];
  /** Texels across as painted; the height keeps texels square. */
  texels: number;
}

export const CARDS: readonly Card[] = [
  // Sky, the star and the machine's great arcs: as good as infinitely far.
  { depth: 1e6, lo: [-1.2, -0.5], hi: [1.2, 1.3], texels: 1024 },
  // The colossal trees and the rings they hold.
  { depth: 3500, lo: [-1.2, -0.5], hi: [1.2, 1.3], texels: 1536 },
  // A grove with hanging gardens, a lantern and the sea of treetops below.
  { depth: 900, lo: [-1.4, -0.6], hi: [1.4, 1.5], texels: 1536 },
  // One nearer trunk and the foreground crowns.
  { depth: 220, lo: [-1.6, -0.9], hi: [1.6, 1.5], texels: 1280 },
  // The leaves that frame the view, just behind the membrane.
  { depth: 24, lo: [-4.5, -4.5], hi: [4.5, 4.5], texels: 1536 },
];
/** Painted texels over which a card's edge distance runs from inside to outside. */
export const SPREAD = 10;
/** Brightest radiance card 0 can hold: the star's disc. */
export const FAR_RANGE = 32;

export const cardHeight = (card: Card) => Math.round((card.texels * (card.hi[1] - card.lo[1])) / (card.hi[0] - card.lo[0]));
export const f = (n: number) => (Number.isInteger(n) ? n.toFixed(1) : String(n));
const v2 = (x: number, y: number) => `vec2(${f(x)}, ${f(y)})`;

/** What the painting and the live picture agree on. */
export const COMMON_GLSL = /* glsl */ `
  const vec2 STAR = vec2(0.0, 0.12);
  const float HZ = -0.02;
  mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
`;

/**
 * The live picture: the cards composed back to front with what moves between them.
 * `beyond(v, vx, vy, hit, hx, hy, time)` takes the view as tangents and the hit in metres, each with its
 * screen derivatives (taken where control flow is uniform), and returns linear HDR radiance.
 */
const LIVE_GLSL = /* glsl */ `
  ${NOISE_GLSL}
  ${COMMON_GLSL}
  uniform sampler2D uCard0;
  uniform sampler2D uCard1;
  uniform sampler2D uCard2;
  uniform sampler2D uCard3;
  uniform sampler2D uCard4;
  uniform vec4 uCardTexels;

  // Below the high profile the window keeps its shapes and light and drops the finest movement.
  #if RICH
  #define MIST fbm3
  #else
  #define MIST vnoise
  #endif
  struct Look { vec2 p; vec2 gx; vec2 gy; };
  Look onCard(vec2 v, vec2 vx, vec2 vy, vec2 hit, vec2 hx, vec2 hy, float depth) {
    return Look(v + hit / depth, vx + hx / depth, vy + hy / depth);
  }
  vec4 readCard(sampler2D t, Look l, vec2 lo, vec2 hi) {
    vec2 span = hi - lo;
    return textureGrad(t, (l.p - lo) / span, l.gx / span, l.gy / span);
  }
  /** Colour and coverage of a silhouette card: the edge is one screen pixel wide however close it is. */
  vec4 silhouette(vec4 t, Look l, float texelsPerUnit) {
    float dist = (0.5 - t.a) * ${f(SPREAD)};
    float foot = length(abs(l.gx) + abs(l.gy)) * texelsPerUnit;
    return vec4(t.rgb * t.rgb * 3.0, clamp(0.5 - dist / clamp(foot, 0.05, ${f(SPREAD)}), 0.0, 1.0));
  }

  /** A thread of water falling from x0 at the top through the air, thinning into mist before it lands. */
  vec3 fall(vec3 c, vec2 p, float foot, float x0, float top, float bottom, float width, float time) {
    float h = (top - p.y) / (top - bottom);
    if (h < 0.0 || h > 1.25) return c;
    float w = max(width * (1.0 + 2.5 * h * h), foot);
    float dx = p.x - x0 - 0.002 * h * h;
    if (abs(dx) > w * 3.0) return c;
    float body = (1.0 - smoothstep(w * 0.25, w, abs(dx))) * (1.0 - smoothstep(0.35, 1.0, h));
    float streak = 0.55 + 0.45 * vnoise(vec2(dx / w * 2.5, p.y * 900.0 / (top - bottom) * 0.04 + time * 1.6));
    float spray = exp(-pow(dx / (w * 2.2), 2.0)) * smoothstep(0.45, 1.0, h) * (1.0 - smoothstep(1.0, 1.25, h));
    vec3 water = vec3(1.55, 1.5, 1.28);
    c = mix(c, water * streak, body * 0.85 * min(width / foot, 1.0) + body * 0.15);
    return mix(c, water * 0.95, spray * 0.4);
  }

  /** A loose skein of birds crossing the valley every couple of minutes, wings beating. */
  vec3 flock(vec3 c, vec2 p, float time) {
    float lap = time / 110.0;
    vec2 lead = vec2(-1.1 + 2.4 * fract(lap), 0.33 + 0.03 * sin(time * 0.07));
    vec2 o = p - lead;
    if (abs(o.x) > 0.09 || abs(o.y) > 0.05) return c;
    float bird = 0.0;
    for (int i = 0; i < 7; i++) {
      float fi = float(i);
      float side = mod(fi, 2.0) * 2.0 - 1.0;
      float rank = floor((fi + 1.0) / 2.0);
      vec2 at = vec2(-rank * 0.012, side * rank * 0.006) + 0.002 * vec2(sin(time * 0.3 + fi * 2.1), cos(time * 0.4 + fi));
      vec2 q = o - at;
      float beat = sin(time * 6.0 + fi * 1.7);
      q.y -= abs(q.x) * (0.55 * beat) - 0.0006;
      bird = max(bird, (1.0 - smoothstep(0.0004, 0.0011, abs(q.y))) * (1.0 - smoothstep(0.002, 0.0038, abs(q.x))));
    }
    return mix(c, c * vec3(0.42, 0.48, 0.44), bird * 0.85);
  }

  /** Petals drifting down in the clearing just beyond the leaves, turning as they fall. */
  vec3 petals(vec3 c, vec2 p, float foot, float time) {
    const float CELL = 0.07;
    vec2 q = p + vec2(0.012 * sin(time * 0.31), time * 0.016);
    vec2 id = floor(q / CELL);
    vec2 h = hash22(id + 91.0);
    if (h.x > 0.16) return c;
    vec2 at = (id + 0.3 + 0.4 * hash22(id + 5.0)) * CELL;
    at.x += 0.008 * sin(time * (0.8 + h.y) + h.x * 30.0);
    vec2 o = rot(time * (0.6 + h.y) + h.x * 40.0) * (q - at);
    float size = CELL * (0.06 + 0.05 * h.y);
    float turn = 0.35 + 0.65 * abs(sin(time * (1.1 + h.y) + h.x * 9.0));
    float d = length(o / vec2(size, size * 0.55 * turn)) - 1.0;
    float a = clamp(0.5 - d * size / max(foot, 1e-4), 0.0, 1.0) * min(size / foot, 1.0);
    return mix(c, mix(vec3(1.75, 1.32, 1.0), vec3(1.6, 1.45, 1.15), h.y), a * 0.9);
  }

  vec3 beyond(vec2 v, vec2 vx, vec2 vy, vec2 hit, vec2 hx, vec2 hy, float time) {
    Look far = Look(v, vx, vy);
    vec3 c = readCard(uCard0, far, ${v2(CARDS[0]!.lo[0], CARDS[0]!.lo[1])}, ${v2(CARDS[0]!.hi[0], CARDS[0]!.hi[1])}).rgb;

    // Light falling from the star between the giants, slowly changing.
    vec2 fromStar = v - STAR;
    float rs = length(fromStar);
    float angle = atan(fromStar.y, fromStar.x);
    float rays = smoothstep(0.55, 0.92, vnoise(vec2(angle * 13.0, time * 0.04))) * 0.7;
    #if RICH
    rays += smoothstep(0.65, 0.95, vnoise(vec2(angle * 37.0 + 5.0, time * 0.03))) * 0.45;
    #endif
    rays *= exp(-rs * 1.7) * smoothstep(0.02, 0.12, rs) * (0.25 + 0.75 * (1.0 - smoothstep(-0.7, 0.2, fromStar.y / max(rs, 1e-4))));
    vec3 shaft = vec3(1.0, 0.86, 0.56) * rays;
    c += shaft * 0.3;

    Look giants = onCard(v, vx, vy, hit, hx, hy, ${f(CARDS[1]!.depth)});
    vec4 g = silhouette(readCard(uCard1, giants, ${v2(CARDS[1]!.lo[0], CARDS[1]!.lo[1])}, ${v2(CARDS[1]!.hi[0], CARDS[1]!.hi[1])}), giants, uCardTexels.x);
    c = mix(c, g.rgb, g.a);
    c += shaft * 0.1;
    float gFoot = length(abs(giants.gx) + abs(giants.gy));
    c = fall(c, giants.p, gFoot, -0.105, 0.352, 0.03, 0.0016, time);
    c = fall(c, giants.p, gFoot, 0.125, 0.43, 0.05, 0.0015, time + 3.0);
    c = fall(c, giants.p, gFoot, -0.05, 0.09, -0.03, 0.0009, time + 7.0);
    #if RICH
    c = flock(c, v + hit / 1800.0, time);
    #endif

    // Mist drifting along the valley between the giants and the grove.
    vec2 m = v + hit / 1500.0;
    float band = smoothstep(HZ - 0.08, HZ + 0.0, m.y) * (1.0 - smoothstep(HZ + 0.015, HZ + 0.15, m.y));
    float drift = MIST(vec2(m.x * 5.0 + time * 0.006, m.y * 26.0));
    c = mix(c, vec3(1.3, 1.24, 0.95), band * (0.15 + 0.5 * drift) * 0.45);
    c += shaft * 0.06;

    Look grove = onCard(v, vx, vy, hit, hx, hy, ${f(CARDS[2]!.depth)});
    vec4 gr = silhouette(readCard(uCard2, grove, ${v2(CARDS[2]!.lo[0], CARDS[2]!.lo[1])}, ${v2(CARDS[2]!.hi[0], CARDS[2]!.hi[1])}), grove, uCardTexels.y);
    c = mix(c, gr.rgb, gr.a);
    float grFoot = length(abs(grove.gx) + abs(grove.gy));
    c = fall(c, grove.p, grFoot, -0.124, 0.045, -0.05, 0.0011, time + 1.0);
    c = fall(c, grove.p, grFoot, 0.134, 0.048, -0.045, 0.001, time + 5.0);
    // The lantern in its pod: one warm point, to say how big everything else is.
    float lamp = length(grove.p - vec2(-0.147, 0.042));
    float flicker = 0.9 + 0.1 * sin(time * 2.3) * sin(time * 3.7 + 1.0);
    c += vec3(3.2, 1.9, 0.75) * flicker * (smoothstep(max(grFoot, 0.0016), 0.0, lamp) * 1.4 + exp(-lamp / 0.006) * 0.25);

    // Morning mist lying on the treetops.
    vec2 low = v + hit / 600.0;
    float lying = smoothstep(HZ - 0.16, HZ - 0.06, low.y) * (1.0 - smoothstep(HZ - 0.04, HZ + 0.02, low.y));
    float wisps = MIST(vec2(low.x * 7.0 - time * 0.009, low.y * 30.0 + 4.0));
    c = mix(c, vec3(1.2, 1.18, 0.92), lying * (0.15 + 0.55 * wisps) * 0.55);

    Look near = onCard(v, vx, vy, hit, hx, hy, ${f(CARDS[3]!.depth)});
    vec4 n = silhouette(readCard(uCard3, near, ${v2(CARDS[3]!.lo[0], CARDS[3]!.lo[1])}, ${v2(CARDS[3]!.hi[0], CARDS[3]!.hi[1])}), near, uCardTexels.z);
    c = mix(c, n.rgb, n.a);

    #if RICH
    Look drift2 = onCard(v, vx, vy, hit, hx, hy, 60.0);
    c = petals(c, drift2.p, length(abs(drift2.gx) + abs(drift2.gy)), time);
    #endif

    Look frame = onCard(v, vx, vy, hit, hx, hy, ${f(CARDS[4]!.depth)});
    vec4 fr = silhouette(readCard(uCard4, frame, ${v2(CARDS[4]!.lo[0], CARDS[4]!.lo[1])}, ${v2(CARDS[4]!.hi[0], CARDS[4]!.hi[1])}), frame, uCardTexels.w);
    c = mix(c, fr.rgb, fr.a);

    // The star's glare veils everything near it, the near leaves least.
    float breathe = 1.0 + 0.04 * sin(time * 0.4);
    c += vec3(1.0, 0.84, 0.52) * (exp(-rs * 24.0) * 1.1 + exp(-rs * 6.0) * 0.08 * (1.0 - n.a)) * breathe * (1.0 - 0.8 * fr.a);
    return c;
  }
`;
/** Turns the shipped images right way up into a card: RGBM to radiance for card 0, colour and edge for the rest. */
const UNPACK_FRAGMENT = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D uImage;
  uniform sampler2D uEdge;
  uniform float uRange;
  void main() {
    vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
    vec4 t = texture(uImage, uv);
    gl_FragColor = uRange > 0.0 ? vec4(t.rgb * t.a * uRange, 1.0) : vec4(t.rgb, texture(uEdge, uv).r);
  }`;

export interface Beyond {
  readonly glsl: string;
  readonly uniforms: Record<string, { value: unknown }>;
  dispose(): void;
}

/**
 * Fetches the painted cards, at low priority because the sealed gate shows none of them, and returns what a
 * shader needs to show them. A journey that resumes with the gate open waits for them behind the veil.
 */
export function createBeyond(ctx: RenderContext): Beyond {
  const { renderer, profile } = ctx;
  const scale = profile.name === 'high' ? 1 : profile.name === 'medium' ? 0.75 : 0.5;
  const targets = CARDS.map(
    (card, i) =>
      new WebGLRenderTarget(Math.round(card.texels * scale), Math.round(cardHeight(card) * scale), {
        type: i === 0 ? HalfFloatType : UnsignedByteType,
        minFilter: LinearMipmapLinearFilter,
        magFilter: LinearFilter,
        generateMipmaps: true,
        depthBuffer: false,
        anisotropy: profile.name === 'high' ? 4 : 2,
      }),
  );
  const unpack = new ShaderMaterial({
    uniforms: { uImage: { value: null }, uEdge: { value: null }, uRange: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: UNPACK_FRAGMENT,
  });
  const quad = new Mesh(new PlaneGeometry(2, 2), unpack);
  quad.frustumCulled = false;
  const scene = new Scene().add(quad);
  const camera = new OrthographicCamera();
  // Started now with the rest, so it is linked long before the first card arrives.
  const previous = renderer.getRenderTarget();
  renderer.setRenderTarget(targets[0]!);
  renderer.compile(scene, camera);
  renderer.setRenderTarget(previous);

  let disposed = false;
  const texture = (image: ImageBitmap) => {
    const t = new Texture(image);
    t.flipY = false;
    t.generateMipmaps = false;
    t.minFilter = LinearFilter;
    t.needsUpdate = true;
    return t;
  };
  const draw = (i: number, images: ImageBitmap[]) => {
    const [image, edge] = images.map(texture);
    const u = unpack.uniforms;
    u.uImage!.value = image;
    u.uEdge!.value = edge ?? null;
    u.uRange!.value = i === 0 ? FAR_RANGE : 0;
    const before = renderer.getRenderTarget();
    renderer.setRenderTarget(targets[i]!);
    renderer.render(scene, camera);
    renderer.setRenderTarget(before);
    u.uImage!.value = u.uEdge!.value = null;
    image!.dispose();
    edge?.dispose();
  };
  const decoder = new Worker(new URL('./beyond.worker.ts', import.meta.url), { type: 'module' });
  const waiting = new Map<string, { resolve: (image: ImageBitmap) => void; reject: (error: Error) => void }>();
  decoder.onmessage = ({ data }: MessageEvent<Decoded>) => {
    const { resolve, reject } = waiting.get(data.url)!;
    waiting.delete(data.url);
    if (data.image) resolve(data.image);
    else reject(new Error(`The world beyond the gate did not load: ${data.url}, ${data.error}`));
    if (waiting.size === 0) decoder.terminate();
  };
  const fetchImage = (name: string) =>
    new Promise<ImageBitmap>((resolve, reject) => {
      const url = new URL(`${import.meta.env.BASE_URL}beyond/${name}`, location.href).href;
      waiting.set(url, { resolve, reject });
      decoder.postMessage(url);
    });
  const open = ctx.game.world.gate !== 'sealed';
  // Unpacking waits for the first frame unless the gate is already open, so the title never waits on it,
  // and takes one card a frame.
  let turn = open ? Promise.resolve() : ctx.built;
  const loaded = Promise.all(
    CARDS.map((_, i) => {
      const images = Promise.all(i === 0 ? [fetchImage('card-0.png')] : [fetchImage(`card-${i}.webp`), fetchImage(`card-${i}-edge.png`)]);
      const step = turn.then(async () => {
        const got = await images;
        await new Promise(requestAnimationFrame);
        if (!disposed) draw(i, got);
        got.forEach((image) => image.close());
      });
      // The next card waits for this one, but not on its success.
      turn = step.catch(() => {});
      return step;
    }),
  );
  // A painting that fails to load leaves its card blank and is reported, but never stops the world.
  const settled = loaded.catch((error: unknown) => console.error(error));
  if (open) ctx.hold(settled);

  const texelsPerUnit = (i: number) => CARDS[i]!.texels / (CARDS[i]!.hi[0] - CARDS[i]!.lo[0]);
  const uniforms: Record<string, { value: unknown }> = {
    uCardTexels: { value: new Vector4(texelsPerUnit(1), texelsPerUnit(2), texelsPerUnit(3), texelsPerUnit(4)) },
  };
  targets.forEach((t, i) => (uniforms[`uCard${i}`] = { value: t.texture }));
  return {
    glsl: LIVE_GLSL,
    uniforms,
    dispose() {
      disposed = true;
      decoder.terminate();
      targets.forEach((t) => t.dispose());
      unpack.dispose();
      quad.geometry.dispose();
    },
  };
}
