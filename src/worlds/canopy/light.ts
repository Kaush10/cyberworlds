import { AddEquation, ClampToEdgeWrapping, CustomBlending, OneFactor, ZeroFactor, DataTexture, FloatType, LinearFilter, LinearMipmapLinearFilter, RedFormat, RGFormat, type Texture, UnsignedByteType, Vector3, Vector4 } from 'three';
import type { Shared } from '../../render/matter';
import { smoothstep } from '../../sim/math';
import type { Vec3 } from '../../sim/world/space';
import { CANOPY_AIR } from './hours';
import { type Grid, type Land, onWoven } from './land';

/**
 * The garden's own light, which every surface of it shares: the star, seen only through the gaps the woven floor leaves
 * and round the trunks that stand in its way, and the dusk over the roof, which comes down through the leaves green.
 */

/** Light added to what is drawn already, leaving its alpha as it was. */
export const ADDED = { transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor } as const;

/** Irradiance the star lays on a face square to it a metre off, before the air takes any. */
export const STAR_POWER = 7.2e6;
/** Of the sky over the roof, what the leaves let down: green, and very little. */
export const THROUGH_LEAVES: readonly [number, number, number] = [0.03, 0.05, 0.018];
/** What the blades give back off the mere and the floor to everything round them, near the star. */
export const STAR_BOUNCE: readonly [number, number, number] = [0.038, 0.041, 0.019];

export interface GardenUniforms extends Shared {
  uStar: { value: Vector4 };
  uStarCol: { value: Vector3 };
  /** Light from the dusk over the roof, whatever the eye's own air. */
  uSky: { value: Vector3 };
  uOpen: { value: number };
  /** Each seed's place on the mere, and how far the light that ran out from it as it woke has come, metres. */
  uSeeds: { value: Vector3[] };
  uWoven: { value: Texture };
  uRift: { value: Texture };
  uCrowns: { value: Texture };
  uRoofLight: { value: Texture };
  uEarth: { value: Texture };
  uMiddle: { value: Texture };
  uFar: { value: Texture };
  /** Half the size of the crater's ground, the land round it and the land out to the horizon, metres. */
  uLands: { value: Vector3 };
  /** Half the size of the roof's, the rifts', the woven floor's and the ground's grids, metres. */
  uHalves: { value: Vector4 };
  /** The woven floor's plane, the cup's rim, how far round the star the cup holds its light, the wall's foot. */
  uCup: { value: Vector4 };
  uTrunks: { value: Vector4[] };
  uLeans: { value: Vector4[] };
}

function texture(grid: Grid): DataTexture {
  const { n } = grid.size;
  const t = new DataTexture(grid.values, n, n, grid.channels === 2 ? RGFormat : RedFormat, FloatType);
  t.wrapS = t.wrapT = ClampToEdgeWrapping;
  t.magFilter = t.minFilter = LinearFilter;
  t.needsUpdate = true;
  return t;
}

/** Two grids side by side in one texture, as the GPU reads them together. */
function pair(a: Grid, b: Grid): DataTexture {
  const { n } = a.size;
  const out = new Float32Array(n * n * 2);
  for (let i = 0; i < n * n; i++) {
    out[2 * i] = a.values[i]!;
    out[2 * i + 1] = b.values[i]!;
  }
  const t = new DataTexture(out, n, n, RGFormat, FloatType);
  t.magFilter = t.minFilter = LinearFilter;
  t.needsUpdate = true;
  return t;
}

/** Rifts and gaps as the GPU wants them: metres stored about the edge, which is crisp between cells, and openness, which blurs. */
function edges(grid: Grid, reach: number): DataTexture {
  const { n } = grid.size;
  const out = new Uint8Array(n * n * 2);
  for (let i = 0; i < n * n; i++) {
    out[2 * i] = Math.round(Math.min(Math.max(grid.values[2 * i]! / reach * 0.5 + 0.5, 0), 1) * 255);
    out[2 * i + 1] = Math.round(grid.values[2 * i + 1]! * 255);
  }
  const t = new DataTexture(out, n, n, RGFormat, UnsignedByteType);
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

export function gardenUniforms(land: Land, seeds: readonly Vec3[]): GardenUniforms {
  const { info } = land;
  const g = info.grids;
  const [sx, sy, sz] = info.star.at;
  return {
    uStar: { value: new Vector4(sx, sy, sz, info.star.radius) },
    uStarCol: { value: new Vector3(1, 0.8, 0.52).multiplyScalar(STAR_POWER) },
    uSky: { value: new Vector3(...CANOPY_AIR.ambient) },
    uOpen: { value: 0 },
    uSeeds: { value: seeds.map(({ x, z }) => new Vector3(x, z, 0)) },
    uWoven: { value: edges(land.woven, 16) },
    uRift: { value: edges(land.rift, 40) },
    uCrowns: { value: pair(land.top, land.under) },
    uRoofLight: { value: texture(land.light) },
    uEarth: { value: texture(land.ground) },
    uMiddle: { value: texture(land.middle) },
    uFar: { value: texture(land.far) },
    uLands: { value: new Vector3(g.ground.half, g.middle.half, g.far.half) },
    uHalves: { value: new Vector4(g.roof.half, g.rift.half, g.nest.half, g.ground.half) },
    uCup: { value: new Vector4(g.nest.base, info.rim.radius, info.floor.edge + 160, info.wall.foot) },
    uTrunks: { value: info.great.map((t) => new Vector4(t.at[0], t.at[1], t.radius, t.fork)) },
    uLeans: { value: info.great.map((t) => new Vector4(t.lean[0], t.lean[1], 0, 0)) },
  };
}

/**
 * GLSL for the garden's light; wants AIR first. `starOn(p, n)` is the star's irradiance on a face, `starSeen(p)` the
 * share of it that reaches p at all, `skyIn(p)` the dusk the leaves let down, `roofAt(xz)` the roof's top and underside.
 */
export const GARDEN = /* glsl */ `
uniform vec4 uStar;
uniform vec3 uStarCol;
uniform vec3 uSky;
uniform float uOpen;
uniform float uCanopyFront;
// The first pool of sunlight spreads out along the mere and climbs each trunk.
float returning(vec3 p) {
  float delay = length(p.xz) + 1.8 * max(p.y, 0.0) - uCanopyFront;
  return 1.0 - smoothstep(0.0, 78.0, abs(delay));
}
uniform vec3 uSeeds[3];
/** The light that runs out through the wood from each seed as it wakes: its front, as it goes by, and what stays behind it. */
vec2 waking(vec3 p) {
  // All three at once: this is asked for at every point of the ground and the bark.
  vec3 dx = p.x - vec3(uSeeds[0].x, uSeeds[1].x, uSeeds[2].x), dz = p.z - vec3(uSeeds[0].y, uSeeds[1].y, uSeeds[2].y);
  vec3 away = sqrt(dx * dx + dz * dz), past = max(vec3(uSeeds[0].z, uSeeds[1].z, uSeeds[2].z) - away - 1.5 * max(p.y, 0.0), 0.0);
  vec3 far = 1.0 / (1.0 + away * away * 6e-7), front = min(past / 12.0, 1.0) * far / (1.0 + past * past / 1900.0), stays = min(past / 80.0, 1.0) * far;
  return vec2(max(front.x, max(front.y, front.z)), max(stays.x, max(stays.y, stays.z)));
}
uniform sampler2D uWoven;
uniform sampler2D uRift;
uniform sampler2D uCrowns;
uniform sampler2D uRoofLight;
uniform sampler2D uEarth;
uniform sampler2D uMiddle;
uniform sampler2D uFar;
uniform vec3 uLands;
uniform vec4 uHalves;
uniform vec4 uCup;
uniform vec4 uTrunks[9];
uniform vec4 uLeans[9];
const vec3 THROUGH_LEAVES = vec3(${THROUGH_LEAVES.join(', ')});
const vec3 STAR_BOUNCE = vec3(${STAR_BOUNCE.join(', ')});

vec2 roofUv(vec2 xz) { return xz / (2.0 * uHalves.x) + 0.5; }
vec2 roofAt(vec2 xz) { return texture(uCrowns, roofUv(xz)).rg; }
/** Metres to a rift's edge, under 0 inside it. */
float riftAt(vec2 xz) { return (texture(uRift, xz / (2.0 * uHalves.y) + 0.5).r - 0.5) * 80.0; }
/** Where the line from the star through p crosses the woven floor's plane. */
vec2 onWoven(vec3 p) { return uStar.xz + (p.xz - uStar.xz) * (uStar.y - uCup.x) / max(uStar.y - p.y, 1.0); }
/** Metres to the edge of a gap in the woven floor, seen from the star, at a place on its plane. */
float gapAt(vec2 q) { return (texture(uWoven, q / (2.0 * uHalves.z) + 0.5).r - 0.5) * 32.0; }

/** Of the star's disc, how much p sees past the trunk of one great tree. */
float pastTrunk(vec3 p, vec4 t, vec4 lean) {
  vec2 d = p.xz - uStar.xz;
  vec2 c = t.xy - uStar.xz;
  float s = clamp(dot(c, d) / max(dot(d, d), 1.0), 0.0, 1.0);
  float y = mix(uStar.y, p.y, s);
  if (y > t.w || y < -10.0) return 1.0;
  vec2 axis = t.xy + lean.xy * (y / t.w);
  float miss = length(uStar.xz + d * s - axis);
  // As wide as the star looks from p, at the trunk.
  float pen = uStar.w * (1.0 - s) * 2.0 + 2.0;
  return smoothstep(t.z * 0.95 - pen, t.z * 0.95 + pen, miss);
}

/** The share of the star that reaches p. Below the woven floor, through its gaps, as wide as the star looks through them. */
float starSeen(vec3 p) {
  vec3 to = uStar.xyz - p;
  if (p.y < uCup.x) {
    vec2 q = onWoven(p);
    float drop = uCup.x - p.y;
    float pen = uStar.w * drop / max(to.y, 1.0);
    float lod = log2(max(pen * 2.0 / (2.0 * uHalves.z / float(textureSize(uWoven, 0).x)), 1.0));
    float seen = textureLod(uWoven, q / (2.0 * uHalves.z) + 0.5, lod).g;
    seen = max(seen, 1.0 - smoothstep(uOpen - pen, uOpen + pen, length(q - uStar.xz)));
    if (seen < 0.002) return 0.0;
    if (dot(p.xz, p.xz) < 1000000.0) return seen;
    for (int i = 0; i < 9; i++) seen *= pastTrunk(p, uTrunks[i], uLeans[i]);
    return seen;
  }
  // In the cup, all of it; out under the roof, none.
  return 1.0 - smoothstep(uCup.z - 120.0, uCup.z, length(p.xz - uStar.xz));
}

/** What the lit air round the star lays on whatever faces it, so a trunk is round even where no blade falls. */
vec3 airOn(vec3 p, vec3 n) {
  vec3 to = vec3(uStar.x, 620.0, uStar.z) - p;
  float d = length(to);
  return vec3(0.115, 0.102, 0.05) * pow(max(0.5 + 0.5 * dot(n, to / d), 0.0), 2.6) * exp(-d / 1150.0) * (1.0 - smoothstep(uCup.x, uCup.x + 60.0, p.y));
}

/** What the lit air of the open well gives of itself, to an eye over the roof that looks down into it. */
vec3 wellAir(vec3 p) {
  if (cameraPosition.y < uCup.x || uOpen < 80.0) return vec3(0.0);
  float down = smoothstep(uCup.x, uCup.x + 160.0, cameraPosition.y) * smoothstep(80.0, 420.0, uOpen);
  return vec3(0.34, 0.25, 0.09) * down * (1.0 - exp(-max(uCup.x - p.y, 0.0) / 1100.0)) * exp(-length(p.xz) / 900.0);
}

vec3 starOn(vec3 p, vec3 n, float seen) {
  vec3 to = uStar.xyz - p;
  float d2 = max(dot(to, to), uStar.w * uStar.w);
  return uStarCol * seen * max(dot(n, to * inversesqrt(d2)), 0.0) / d2;
}

/** The light that comes round under the roof: the dusk through the leaves, more where rifts open overhead, all of it past
 * the roof's edge; and near the star, what its blades give back off the mere. */
vec3 skyIn(vec3 p) {
  vec2 roof = roofAt(p.xz);
  if (p.y > roof.x) return uSky;
  float rift = textureLod(uRift, p.xz / (2.0 * uHalves.y) + 0.5, 6.0).g;
  float beyond = smoothstep(uCup.w + 80.0, uCup.w + 420.0, length(p.xz));
  return uSky * mix(THROUGH_LEAVES + rift * 1.6, vec3(1.0), beyond) + (STAR_BOUNCE + vec3(0.14, 0.095, 0.025) * smoothstep(0.0, 360.0, uOpen)) * exp(-length(p.xz - uStar.xz) / 1300.0) * (1.0 - beyond);
}
`;

/** The same on the CPU, for what is lit as a whole: the Voyager, and the air round the eye. Every edge is as soft as the
 * star is wide, or all the water would light up at once as the Voyager crossed one. */
export function starSeenAt(land: Land, open: number, x: number, y: number, z: number): number {
  const { info } = land;
  const [sx, sy, sz] = info.star.at;
  if (y >= info.grids.nest.base) return Math.max(1 - smoothstep(info.floor.edge + 40, info.floor.edge + 160, Math.hypot(x - sx, z - sz)), smoothstep(info.rim.top, info.rim.top + 60, y));
  const [qx, qz] = onWoven(info, x, y, z);
  const wide = info.star.radius * (info.grids.nest.base - y) / Math.max(sy - y, 1);
  let through = 0;
  for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) through += land.woven.at(qx + i * wide, qz + k * wide, 1) / 9;
  let seen = Math.max(through, 1 - smoothstep(open - wide, open + wide, Math.hypot(qx - sx, qz - sz)));
  for (const t of info.great) {
    const dx = x - sx, dz = z - sz;
    const cx = t.at[0] - sx, cz = t.at[1] - sz;
    const s = Math.min(Math.max((cx * dx + cz * dz) / Math.max(dx * dx + dz * dz, 1), 0), 1);
    const hy = sy + (y - sy) * s;
    if (hy > t.fork || hy < -10) continue;
    const ax = t.at[0] + t.lean[0] * (hy / t.fork), az = t.at[1] + t.lean[1] * (hy / t.fork);
    const edge = t.radius * 0.95, soft = info.star.radius * (1 - s) * 2 + 2;
    seen *= smoothstep(edge - soft, edge + soft, Math.hypot(sx + dx * s - ax, sz + dz * s - az));
  }
  return seen;
}
