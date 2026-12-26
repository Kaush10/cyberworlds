import { BackSide, Box3, BufferAttribute, DynamicDrawUsage, FrontSide, Frustum, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Mesh, type PerspectiveCamera, ShaderMaterial, type Side, Vector2, type Vector3 } from 'three';
import type { Shared } from '../../render/matter';
import { AIR } from '../../render/optics';
import { type Land, groundAt } from './land';
import { GARDEN, type GardenUniforms } from './light';

/**
 * The three great surfaces of the garden, each a height over the ground drawn as square patches that grow coarser away
 * from the eye and melt into one another, in one draw: the crater's floor and the land round it, the roof's top, and its
 * underside.
 */

/** Cells along a patch's side. */
const PATCH = 16;
/** Most patches a surface draws. */
const MOST = 2048;
/** Out to this many leaves' widths round the eye the finest patches are drawn; each coarser size reaches twice as far. */
const REACH = 3.5;

/** The patches: a square of the ground cut in four again and again, and how high or low each part of it lies. */
class Quadtree {
  private readonly low: Float32Array[] = [];
  private readonly high: Float32Array[] = [];
  private readonly box = new Box3();
  private readonly turned = new Box3();
  readonly ranges: number[];

  constructor(
    readonly half: number,
    readonly depth: number,
    height: (x: number, z: number) => number,
    /** Metres the drawn surface may stand off the height it is given, either way. */
    margin: number,
    /** Leaves out whatever lies wholly below this: where there is no surface. */
    readonly floor = -Infinity,
  ) {
    const n = 1 << depth;
    const leaf = (2 * half) / n;
    const low = new Float32Array(n * n), high = new Float32Array(n * n);
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        let a = Infinity, b = -Infinity;
        for (let v = 0; v <= 2; v++)
          for (let u = 0; u <= 2; u++) {
            const h = height(-half + (i + u / 2) * leaf, -half + (j + v / 2) * leaf);
            a = Math.min(a, h);
            b = Math.max(b, h);
          }
        low[j * n + i] = a - margin;
        high[j * n + i] = b + margin;
      }
    this.low[depth] = low;
    this.high[depth] = high;
    for (let level = depth - 1; level >= 0; level--) {
      const m = 1 << level;
      const below = [this.low[level + 1]!, this.high[level + 1]!];
      const l = new Float32Array(m * m), h = new Float32Array(m * m);
      for (let j = 0; j < m; j++)
        for (let i = 0; i < m; i++) {
          const k = [(2 * j) * 2 * m + 2 * i, (2 * j) * 2 * m + 2 * i + 1, (2 * j + 1) * 2 * m + 2 * i, (2 * j + 1) * 2 * m + 2 * i + 1];
          l[j * m + i] = Math.min(...k.map((q) => below[0]![q]!));
          h[j * m + i] = Math.max(...k.map((q) => below[1]![q]!));
        }
      this.low[level] = l;
      this.high[level] = h;
    }
    this.ranges = Array.from({ length: depth + 1 }, (_, lod) => REACH * leaf * 2 ** lod);
  }

  /** The patches to draw for an eye, into `out` as x, z, size and coarseness; how many. `mirrored`: what the water shows too. */
  select(eye: Vector3, frustum: Frustum, mirrored: boolean, out: Float32Array): number {
    return this.visit(0, 0, 0, eye, frustum, mirrored, out, 0);
  }

  private visit(level: number, i: number, j: number, eye: Vector3, frustum: Frustum, mirrored: boolean, out: Float32Array, count: number): number {
    if (count >= MOST) return count;
    const m = 1 << level;
    const size = (2 * this.half) / m;
    const x0 = -this.half + i * size, z0 = -this.half + j * size;
    const idx = j * m + i;
    const lo = this.low[level]![idx]!, hi = this.high[level]![idx]!;
    if (hi < this.floor) return count;
    this.box.min.set(x0, lo, z0);
    this.box.max.set(x0 + size, hi, z0 + size);
    if (!frustum.intersectsBox(this.box)) {
      if (!mirrored) return count;
      this.turned.min.set(x0, -hi, z0);
      this.turned.max.set(x0 + size, -lo, z0 + size);
      if (!frustum.intersectsBox(this.turned)) return count;
    }
    const lod = this.depth - level;
    if (lod > 0 && this.box.distanceToPoint(eye) < this.ranges[lod - 1]!) {
      const next = level + 1, i2 = i * 2, j2 = j * 2;
      count = this.visit(next, i2, j2, eye, frustum, mirrored, out, count);
      count = this.visit(next, i2 + 1, j2, eye, frustum, mirrored, out, count);
      count = this.visit(next, i2, j2 + 1, eye, frustum, mirrored, out, count);
      return this.visit(next, i2 + 1, j2 + 1, eye, frustum, mirrored, out, count);
    }
    const o = count * 4;
    out[o] = x0;
    out[o + 1] = z0;
    out[o + 2] = size;
    out[o + 3] = lod;
    return count + 1;
  }
}

function patchGeometry(): InstancedBufferGeometry {
  const g = new InstancedBufferGeometry();
  const n = PATCH + 1;
  const position = new Float32Array(n * n * 3);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) position.set([i / PATCH, 0, j / PATCH], (j * n + i) * 3);
  const index: number[] = [];
  for (let j = 0; j < PATCH; j++)
    for (let i = 0; i < PATCH; i++) {
      const a = j * n + i;
      index.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
    }
  g.setAttribute('position', new BufferAttribute(position, 3));
  g.setIndex(index);
  const node = new InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
  node.setUsage(DynamicDrawUsage);
  g.setAttribute('aNode', node);
  g.instanceCount = 0;
  return g;
}

/** Each surface's vertex shader: `float heightAt(vec2 xz)` comes first. */
const PATCH_VERT = /* glsl */ `
attribute vec4 aNode;
uniform vec2 uMorph[12];
varying vec3 vP;
varying vec3 vMirror;
void main() {
  vec2 grid = position.xz * ${PATCH}.0;
  vec2 xz = aNode.xy + position.xz * aNode.z;
  vec2 m = uMorph[int(aNode.w)];
  float k = clamp((distance(cameraPosition, vec3(xz.x, heightAt(xz), xz.y)) - m.x) / (m.y - m.x), 0.0, 1.0);
  xz -= fract(grid * 0.5) * 2.0 * k * aNode.z / ${PATCH}.0;
  vec3 p = vec3(xz.x, heightAt(xz), xz.y);
  vec4 w = modelMatrix * vec4(p, 1.0);
  vP = p;
  vMirror = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`;

const SEEN = /* glsl */ `
uniform float uReflect;
uniform float uPlane;
varying vec3 vP;
varying vec3 vMirror;
vec3 eyeWay() { return normalize((uReflect > 0.5 ? vMirror : vP) - cameraPosition); }
vec3 throughAir(vec3 col) {
  if (uReflect < 0.5) return hazeTo(col, cameraPosition, vP);
  float s = (cameraPosition.y - uPlane) / max(cameraPosition.y - vMirror.y, 1e-3);
  return hazeTo(col, cameraPosition + (vMirror - cameraPosition) * s, vP);
}
/** Clumps of leaves, or stones, about \`size\` metres across: how far into one, its middle, and a number of its own. */
vec4 clumps(vec2 xz, float size) {
  vec2 g = xz / size;
  vec2 i = floor(g);
  float best = 9.0;
  vec2 mid = vec2(0.0);
  float own = 0.0;
  for (int y = -1; y <= 1; y++)
    for (int x = -1; x <= 1; x++) {
      vec2 c = i + vec2(x, y);
      vec2 h = hash22(c);
      vec2 at = c + 0.15 + 0.7 * h;
      float d = length(g - at) * (0.8 + 0.4 * h.y);
      if (d < best) { best = d; mid = at; own = hash12(c + 3.7); }
    }
  return vec4(best, mid * size, own);
}
`;

/** Heights the ground's vertices and pixels agree on: the finest grid that holds a place, and stones and roots on it. */
const EARTH_AT = /* glsl */ `
float groundLies(vec2 xz) {
  float out1 = max(abs(xz.x), abs(xz.y));
  float h = textureLod(uFar, xz / (2.0 * uLands.z) + 0.5, 0.0).r;
  if (out1 < uLands.y) h = mix(textureLod(uMiddle, xz / (2.0 * uLands.y) + 0.5, 0.0).r, h, smoothstep(uLands.y - 400.0, uLands.y - 100.0, out1));
  if (out1 < uLands.x) h = mix(textureLod(uEarth, xz / (2.0 * uLands.x) + 0.5, 0.0).r, h, smoothstep(uLands.x - 200.0, uLands.x - 40.0, out1));
  return h;
}
float earthAt(vec2 xz) {
  float h = groundLies(xz);
  // Banks heave a little; walls break into crags.
  float n1 = textureLod(uNoise2, xz * (0.125 / 23.0), 0.0).r, n2 = textureLod(uNoise2, xz * (0.125 / 6.1), 0.0).r;
  float crag = smoothstep(15.0, 120.0, h);
  return h + (n1 - 0.5) * mix(1.1, 26.0, crag) + (n2 - 0.5) * mix(0.35, 6.0, crag) + 0.25 * smoothstep(-0.5, 0.6, h);
}
`;
const EARTH_HEIGHT = /* glsl */ `
uniform sampler2D uEarth;
uniform sampler2D uMiddle;
uniform sampler2D uFar;
uniform vec3 uLands;
uniform sampler2D uNoise2;
${EARTH_AT}
float heightAt(vec2 xz) { return earthAt(xz); }
`;

const EARTH_FRAG = /* glsl */ `
${AIR}
${GARDEN}
${SEEN}
${EARTH_AT}
void main() {
  vec3 p = vP;
  if (uReflect > 0.5 && p.y < uPlane - 0.05) discard;
  // The mere absorbs all light from the deep floor. Keep its depth for the shore.
  if (p.y < -5.0) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
  float px = max(length(fwidth(p.xz)), 0.05);
  // The slope of the land over one cell of its grid, or the cells' edges show; the heaves on it, finely.
  float cell = max(px, 2.0 * uLands.x / float(textureSize(uEarth, 0).x));
  vec2 slope = vec2(groundLies(p.xz - vec2(cell, 0.0)) - groundLies(p.xz + vec2(cell, 0.0)), groundLies(p.xz - vec2(0.0, cell)) - groundLies(p.xz + vec2(0.0, cell))) / (2.0 * cell);
  float e = max(px, 0.6), heaves = mix(0.35, 6.0, smoothstep(15.0, 120.0, p.y));
  slope += heaves * vec2(noiseAt((p.xz - vec2(e, 0.0)) / 6.1, e / 6.1) - noiseAt((p.xz + vec2(e, 0.0)) / 6.1, e / 6.1), noiseAt((p.xz - vec2(0.0, e)) / 6.1, e / 6.1) - noiseAt((p.xz + vec2(0.0, e)) / 6.1, e / 6.1)) / (2.0 * e);
  vec3 n = normalize(vec3(slope.x, 1.0, slope.y));
  float r = length(p.xz);
  float steep = 1.0 - smoothstep(0.55, 0.85, n.y);
  // Silt where the mere has lain, wet at its edge; leaf litter and moss above it, and nothing at all on the floor under the star.
  // The moss lies in cushions, with tufts on them, each bulging toward the light and dark where it meets the next.
  float nearC = 1.0 - smoothstep(0.4, 1.6, px), nearT = 1.0 - smoothstep(0.06, 0.28, px);
  // Each is looked for only where it is seen: a tuft near by, out of the water, and never in a mirror.
  vec4 c = nearC > 0.0 || steep > 0.0 ? clumps(p.xz, 2.6) : vec4(0.0, 0.0, 0.0, 0.5), tuft = vec4(0.0);
  if (nearT > 0.0 && p.y > -0.1 && uReflect < 0.5) tuft = clumps(p.xz + c.w * 7.0, 0.7);
  else nearT = 0.0;
  // Two sizes of it, each turned its own way, so that no tile of noise is ever seen to come round again.
  vec2 q1 = mat2(0.80, 0.60, -0.60, 0.80) * p.xz, q2 = mat2(0.45, -0.89, 0.89, 0.45) * p.xz;
  float litter = 0.45 * noiseAt(q1 * 0.23, px * 0.23) + 0.3 * noiseAt(q2 * 0.083, px * 0.083) + 0.25 * noiseAt(q1 * 0.71, px * 0.71);
  float wet = 1.0 - smoothstep(0.05, 0.9, p.y);
  float moss = smoothstep(0.24, 0.52, noiseAt(q2 * 0.027, px * 0.027) * 0.6 + noiseAt(q1 * 0.0091, px * 0.0091) * 0.4 + (litter - 0.5) * 0.25) * smoothstep(170.0, 290.0, r) * (1.0 - 0.8 * wet) * (1.0 - smoothstep(uCup.w - 200.0, uCup.w + 200.0, r));
  vec2 heap = (p.xz - c.yz) / 2.6 * 1.3 * nearC + (p.xz + c.w * 7.0 - tuft.yz) / 0.7 * 0.8 * nearT;
  float hollow = mix(0.72, 1.0 - smoothstep(0.3, 1.05, c.x), nearC * 0.75) * mix(0.8, 1.0 - smoothstep(0.25, 1.1, tuft.x), nearT * 0.7);
  // The bed of the shallows lies in the ripples the water left on it.
  float under = 1.0 - smoothstep(-0.5, 0.1, p.y);
  float comb = under > 0.0 ? dot(p.xz, vec2(0.86, 0.5)) * 2.6 + 9.0 * litter : 0.0;
  heap = mix(heap * moss, vec2(0.86, 0.5) * 0.42 * cos(comb) * (1.0 - smoothstep(0.3, 1.1, px)), under);
  n = normalize(n + vec3(heap.x, 0.0, heap.y));
  vec3 albedo = mix(vec3(0.085, 0.066, 0.048), vec3(0.11, 0.082, 0.05), litter);
  albedo = mix(albedo, mix(vec3(0.046, 0.115, 0.040), vec3(0.165, 0.250, 0.066), clamp(litter * 0.7 + 0.5 * tuft.w * nearT + 0.25 * (c.w - 0.5) * nearC, 0.0, 1.0)) * hollow * 1.35, moss * 0.95);
  albedo = mix(albedo, vec3(0.082, 0.070, 0.050) * (0.35 + 1.3 * litter) * mix(1.0, 0.6 + 0.7 * hollow, nearC), 1.0 - smoothstep(170.0, 290.0, r));
  albedo = mix(albedo, vec3(0.05, 0.045, 0.038), wet * 0.8);
  albedo *= 1.0 + 0.22 * under * sin(comb + 0.9) * (1.0 - smoothstep(0.3, 1.1, px));
  vec3 rock = mix(vec3(0.12, 0.115, 0.1), vec3(0.17, 0.16, 0.14), noiseAt(p.xz * 0.05 + p.y * 0.02, px * 0.05)) * (0.75 + 0.5 * c.w);
  albedo = mix(albedo, rock, steep * smoothstep(8.0, 30.0, p.y));
  // Beyond the crater, ordinary woods, dark at dusk.
  float beyond = smoothstep(uCup.w + 700.0, uCup.w + 900.0, r);
  vec4 woods = beyond > 0.0 ? clumps(p.xz, 9.0) : vec4(0.0);
  albedo = mix(albedo, vec3(0.052, 0.074, 0.046) * (0.6 + 0.8 * woods.w) * (1.15 - 0.6 * woods.x), beyond * (1.0 - steep * 0.6));

  float seen = starSeen(p + n * 0.5);
  // The ripples over the shallows gather the star into a web of bright lines that wanders on the bed.
  if (under > 0.0 && seen > 0.0 && px < 1.4) {
    float web = abs(noiseAt(q1 * 0.31 + uTime * 0.05, px * 0.31) - noiseAt(q2 * 0.27 - uTime * 0.045, px * 0.27));
    seen *= mix(1.0, 0.62 + 2.1 * exp(-web * 17.0), under * (1.0 - smoothstep(0.35, 1.4, px)));
  }
  vec3 lit = starOn(p, n, seen) + airOn(p, n) + skyIn(p) * (0.55 + 0.45 * n.y) + uGround * (0.5 - 0.5 * n.y);
  lit = lit * underBody(p, n) + lampOn(p, n);
  vec3 col = albedo * lit;
  // Wet silt gives back a little of what lights it.
  vec3 v = -eyeWay();
  vec3 to = normalize(uStar.xyz - p);
  col += wellAir(p);
  col += wet * 0.05 * starOn(p, n, seen) * pow(max(dot(n, normalize(v + to)), 0.0), 40.0);
  // Moss keeps a little of the light that runs out from a seed as it wakes, and spores in it go on shining.
  vec2 woken = waking(p);
  float spore = smoothstep(0.75, 0.8, tuft.w) * (1.0 - smoothstep(0.08, 0.3, tuft.x));
  col += vec3(0.03, 0.40, 0.29) * moss * (hollow * (0.30 * woken.x + 0.028 * woken.y) + mix(0.012, spore, nearT) * (woken.x + 0.75 * woken.y));
  gl_FragColor = vec4(throughAir(col), 1.0);
}
`;

/** The roof's top: the crowns' height, heaped with clumps of leaves. */
const TOP_HEIGHT = /* glsl */ `
uniform sampler2D uCrowns;
uniform vec4 uHalves;
uniform sampler2D uNoise2;
float leavesUp(vec2 xz) {
  return (textureLod(uNoise2, xz * (0.125 / 41.0), 0.0).r - 0.5) * 16.0 + (textureLod(uNoise2, xz * (0.125 / 11.0), 0.0).r - 0.5) * 5.0;
}
float heightAt(vec2 xz) { return textureLod(uCrowns, xz / (2.0 * uHalves.x) + 0.5, 0.0).r + leavesUp(xz); }
`;

/** The underside: hanging masses of leaves, lower where the roof is thick. */
const UNDER_HEIGHT = /* glsl */ `
uniform sampler2D uCrowns;
uniform vec4 uHalves;
uniform sampler2D uNoise2;
float leavesDown(vec2 xz) {
  return (textureLod(uNoise2, xz * (0.125 / 33.0), 0.0).r - 0.5) * 22.0 + (textureLod(uNoise2, xz * (0.125 / 8.3), 0.0).r - 0.5) * 6.0;
}
float heightAt(vec2 xz) { return textureLod(uCrowns, xz / (2.0 * uHalves.x) + 0.5, 0.0).g + leavesDown(xz); }
`;

/** Leaves: dull and old, olive, sage and bronze, never bright; a waxy sheen, and light through them where they are thin. */
const LEAVES = /* glsl */ `
vec3 leafColour(vec2 xz, float own) {
  float hue = noise2(xz * 0.0021) * 0.6 + noise2(xz * 0.013) * 0.4;
  vec3 c = mix(vec3(0.066, 0.104, 0.044), vec3(0.115, 0.135, 0.058), smoothstep(0.3, 0.7, hue));
  c = mix(c, vec3(0.15, 0.11, 0.055), smoothstep(0.62, 0.9, hue) * 0.7);
  return c * (0.7 + 0.6 * own);
}
`;

const TOP_FRAG = /* glsl */ `
${AIR}
${GARDEN}
${SEEN}
${LEAVES}
const vec3 DUSK = vec3(0.16, 0.1, 0.08);
const vec3 DUSK_WAY = normalize(vec3(-0.17, 0.35, -0.98));
float leavesUp(vec2 xz) { return (textureLod(uNoise2, xz * (0.125 / 41.0), 0.0).r - 0.5) * 16.0 + (textureLod(uNoise2, xz * (0.125 / 11.0), 0.0).r - 0.5) * 5.0; }
float topAt(vec2 xz) { return roofAt(xz).x + leavesUp(xz); }
void main() {
  vec3 p = vP;
  vec2 roof = roofAt(p.xz);
  if (roof.x < 60.0 || riftAt(p.xz) < 0.0 || length(p.xz) < uOpen) discard;
  float px = max(length(fwidth(p.xz)), 0.05);
  float e = max(px, 1.0);
  vec3 n = normalize(vec3(topAt(p.xz - vec2(e, 0.0)) - topAt(p.xz + vec2(e, 0.0)), 2.0 * e, topAt(p.xz - vec2(0.0, e)) - topAt(p.xz + vec2(0.0, e))));
  // Clumps a few metres across, and sprays of leaves on them, each bulging toward the light.
  vec4 big = clumps(p.xz, 7.0);
  vec4 small = clumps(p.xz + big.w * 13.0, 1.9);
  float nearBig = 1.0 - smoothstep(0.6, 2.5, px), nearSmall = 1.0 - smoothstep(0.15, 0.7, px);
  vec2 tilt = (p.xz - big.yz) / 7.0 * 1.6 * nearBig + (p.xz - small.yz) / 1.9 * 1.1 * nearSmall;
  vec3 nl = normalize(n + vec3(tilt.x, 0.0, tilt.y));
  float hollow = mix(1.0, 1.0 - smoothstep(0.35, 1.05, big.x), nearBig * 0.8) * mix(1.0, 1.0 - smoothstep(0.4, 1.1, small.x), nearSmall * 0.5);
  vec4 light = texture(uRoofLight, roofUv(p.xz));
  vec3 albedo = leafColour(p.xz, mix(0.5, big.w, nearBig));
  vec3 v = -eyeWay();
  vec3 to = normalize(uStar.xyz - p);
  // So near the star the leaves turn from it, and take less the more it gives.
  vec3 star = starOn(p, nl, light.r);
  star *= mix(vec3(0.62, 0.86, 0.62), vec3(1.25, 0.98, 0.52), exp(-max(length(p.xz) - 330.0, 0.0) / 260.0)) / (1.0 + star.r * 0.15);
  // The dusk: cool from overhead, warm and low from where the sun went down.
  vec3 sky = uSky * light.g * (0.4 + 0.45 * nl.y) + DUSK * light.g * max(dot(nl, DUSK_WAY) + 0.25, 0.0);
  // Leaves seen against the star let some of it through; their wax gives some back toward the eye.
  vec3 behind = uStarCol * light.r / max(dot(uStar.xyz - p, uStar.xyz - p), 1.0);
  vec3 through = behind / (1.0 + behind.r * 0.16) * vec3(0.62, 0.8, 0.16) * (0.12 + 0.5 * pow(max(dot(-v, to), 0.0), 3.0));
  vec3 col = albedo * (star + sky) * hollow + albedo * through;
  col += star * 0.06 * pow(max(dot(nl, normalize(v + to)), 0.0), 24.0) * hollow;
  col += uSky * light.g * 0.02 * pow(1.0 - clamp(dot(nl, v), 0.0, 1.0), 4.0);
  gl_FragColor = vec4(throughAir(col), 1.0);
}
`;

const UNDER_FRAG = /* glsl */ `
${AIR}
${GARDEN}
${SEEN}
${LEAVES}
float leavesDown(vec2 xz) { return (textureLod(uNoise2, xz * (0.125 / 33.0), 0.0).r - 0.5) * 22.0 + (textureLod(uNoise2, xz * (0.125 / 8.3), 0.0).r - 0.5) * 6.0; }
float underAt(vec2 xz) { return roofAt(xz).y + leavesDown(xz); }
void main() {
  vec3 p = vP;
  if (uReflect > 0.5 && p.y < uPlane - 0.05) discard;
  vec2 roof = roofAt(p.xz);
  if (roof.x < 60.0 || riftAt(p.xz) < 0.0 || length(p.xz) < uOpen) discard;
  float px = max(length(fwidth(p.xz)), 0.05);
  float e = max(px, 1.0);
  vec3 n = -normalize(vec3(underAt(p.xz + vec2(e, 0.0)) - underAt(p.xz - vec2(e, 0.0)), 2.0 * e, underAt(p.xz + vec2(0.0, e)) - underAt(p.xz - vec2(0.0, e))));
  vec4 big = clumps(p.xz, 5.5);
  float nearBig = 1.0 - smoothstep(0.5, 2.2, px);
  vec2 tilt = (p.xz - big.yz) / 5.5 * 1.4 * nearBig;
  vec3 nl = normalize(n + vec3(tilt.x, 0.0, tilt.y));
  float hollow = mix(1.0, 1.0 - smoothstep(0.3, 1.05, big.x), nearBig * 0.85);
  vec3 albedo = leafColour(p.xz, mix(0.5, big.w, nearBig)) * 0.8;
  // Where the roof is thin, at a rift's lips, the dusk shines through the leaves.
  float thick = roof.x - roof.y;
  float thin = exp(-thick / 26.0) + 0.35 * exp(-max(riftAt(p.xz), 0.0) / 18.0);
  vec3 lit = uGround * (0.6 - 0.4 * nl.y) + skyIn(p) * 0.25;
  vec3 col = albedo * lit * hollow + uSky * vec3(0.32, 0.55, 0.16) * thin * 0.5 * (0.6 + 0.4 * big.w);
  // Under the star, the gaps in the woven floor: their walls lit, and the star itself where one looks straight up one.
  if (length(p.xz - uStar.xz) < uCup.z) {
    float gap = gapAt(onWoven(p));
    vec3 to = uStar.xyz - p;
    float d2 = dot(to, to);
    vec3 way = to * inversesqrt(d2);
    float edge = 1.0 - smoothstep(-1.2, 0.8, gap);
    // Down a gap one sees its walls of leaves lit gold from above, the more so the nearer one looks along it to the star.
    float along = max(dot(eyeWay(), way), 0.0);
    vec3 walls = uStarCol / d2 * vec3(0.55, 0.62, 0.3) * (0.004 + 0.03 * pow(along, 40.0)) * (0.5 + noise2(p.xz * 0.11));
    float straight = pow(along, 900.0);
    col = mix(col, walls + uStarCol / d2 * straight * 2.0, edge);
    // Leaves at a gap's lip catch a little of what comes through it.
    col += albedo * uStarCol / d2 * 0.012 * (1.0 - smoothstep(0.0, 5.0, gap));
  }
  gl_FragColor = vec4(throughAir(col), 1.0);
}
`;

export interface Surface {
  mesh: Mesh;
  /** Chooses the patches for an eye; `mirrored`: what the water shows as well. */
  select(camera: PerspectiveCamera, mirrored: boolean): void;
}

const frustum = new Frustum();
const vp = new Matrix4();

function surface(tree: Quadtree, material: ShaderMaterial): Surface {
  const geometry = patchGeometry();
  // The shader's array is twelve long whatever the depth.
  material.uniforms.uMorph = { value: Array.from({ length: 12 }, (_, k) => new Vector2(0.8, 0.97).multiplyScalar(tree.ranges[Math.min(k, tree.depth)]!)) };
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 10;  // after the trunks that stand before it, so that it is worked out only where it shows
  const node = geometry.getAttribute('aNode') as InstancedBufferAttribute;
  return {
    mesh,
    select(camera, mirrored) {
      vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      frustum.setFromProjectionMatrix(vp, camera.coordinateSystem, camera.reversedDepth);
      geometry.instanceCount = tree.select(camera.position, frustum, mirrored, node.array as Float32Array);
      node.needsUpdate = true;
      node.clearUpdateRanges();
      node.addUpdateRange(0, geometry.instanceCount * 4);
    },
  };
}

export function surfaces(shared: Shared, garden: GardenUniforms, land: Land): { earth: Surface; top: Surface; under: Surface } {
  const uniforms = { ...shared, ...garden };
  const material = (height: string, frag: string, side: Side = FrontSide) => new ShaderMaterial({ uniforms, vertexShader: height + PATCH_VERT, fragmentShader: frag, side });
  const roofHalf = land.info.grids.roof.half;
  // The ground reaches out to the land's edge; the roof only over the crater. Under 60 m there is no roof.
  const earth = new Quadtree(land.info.grids.far.half, 10, (x, z) => groundAt(land, x, z), 30);
  const top = new Quadtree(roofHalf, 7, (x, z) => land.top.at(x, z), 16, 60);
  const under = new Quadtree(roofHalf, 7, (x, z) => land.under.at(x, z), 18, 60);
  return {
    earth: surface(earth, material(EARTH_HEIGHT, EARTH_FRAG)),
    top: surface(top, material(TOP_HEIGHT, TOP_FRAG)),
    // The underside is seen from below.
    under: surface(under, material(UNDER_HEIGHT, UNDER_FRAG, BackSide)),
  };
}
