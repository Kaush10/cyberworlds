import { type BufferGeometry, BufferAttribute, BufferGeometry as Geometry, CustomBlending, DoubleSide, Group, HalfFloatType, LinearFilter, Mesh, OneFactor, OneMinusSrcAlphaFactor, OrthographicCamera, RGBAFormat, Scene, ShaderMaterial, type Texture, Vector2, Vector3, WebGLRenderTarget, type WebGLRenderer } from 'three';
import { WAKE } from '../../render/ripples';
import { PLACE, REALM, type Realm, SURFACE } from './air';
import { ISLAND, NEAR, WEATHER } from './ground';
import { BASIN, type Mark, marks, strip } from './weir';

/** Metres each way from the lip in which the current is known. */
const REACH = 640;

/** What lies under the water, seen from above and drawn once: the ground's height, and the way to the lip. */
const DEPTH_VERT = 'varying float vH; varying vec3 vLip;\n#ifdef LIP\nattribute vec2 aRun; attribute vec2 aIn;\n#endif\nvoid main() { vH = position.y; vLip = vec3(0.0);\n#ifdef LIP\nvLip = vec3((aRun.y * 2.0 - 1.0), aIn);\n#endif\ngl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }';

function relief(renderer: WebGLRenderer, land: readonly BufferGeometry[], line: readonly Mark[], place: { west: number; south: number; width: number }, size: number): Texture {
  const target = new WebGLRenderTarget(size, size, { type: HalfFloatType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false, depthBuffer: true });
  const w = place.width / 2;
  const camera = new OrthographicCamera(-w, w, w, -w, 0, 9000);
  camera.position.set(place.west + w, 5000, -(place.south + w));
  camera.up.set(0, 0, -1);
  camera.lookAt(camera.position.x, 0, camera.position.z);
  const scene = new Scene();
  const ground = new ShaderMaterial({ vertexShader: DEPTH_VERT, fragmentShader: 'varying float vH; void main() { gl_FragColor = vec4(clamp(vH, -60.0, 60.0), 1.0, 0.0, 0.0); }', side: DoubleSide });
  for (const g of land) scene.add(new Mesh(g, ground));
  renderer.setRenderTarget(target);
  renderer.setClearColor(0x000000, 1);
  renderer.clear();
  // Where there is no land the bed lies deep.
  const deep = new Mesh(new Geometry(), new ShaderMaterial({ vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.5, 1.0); }', fragmentShader: 'void main() { gl_FragColor = vec4(-60.0, 1.0, 0.0, 0.0); }', depthTest: false, depthWrite: false }));
  deep.geometry.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  deep.frustumCulled = false;
  deep.renderOrder = -1;
  scene.add(deep);
  // The way to the lip goes over it: its share of REACH in green, where 1 means far from any lip, and the way in to
  // the basin in blue and alpha.
  const g = strip(line, [[-REACH, 0], [0, 0], [REACH, 0]]);
  g.setAttribute('aIn', new BufferAttribute(new Float32Array(line.flatMap((m) => [0, 1, 2].flatMap(() => [m.inward.x, -m.inward.y]))), 2));
  const lip = new Mesh(g, new ShaderMaterial({ defines: { LIP: 1 }, vertexShader: DEPTH_VERT, fragmentShader: 'varying vec3 vLip; void main() { gl_FragColor = vec4(0.0, vLip.x - 1.0, vLip.yz); }', depthTest: false, depthWrite: false, side: DoubleSide, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneFactor }));
  lip.renderOrder = 2;
  lip.frustumCulled = false;
  scene.add(lip);
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  return target.texture;
}

/** How the water meets the ground: read by the water, and by what stands in it. */
const BED = /* glsl */ `
uniform sampler2D uBedFar;
uniform sampler2D uBedNear;
uniform vec3 uBedFarAt;
uniform vec3 uBedNearAt;
/** Height of the bed, metres from the lip (inside the basin above 0), and the way in from it. */
vec4 bedAt(vec2 x) {
  vec2 n = (x - uBedNearAt.xy) * uBedNearAt.z, f = (x - uBedFarAt.xy) * uBedFarAt.z;
  vec2 e = min(n, 1.0 - n);
  vec4 a = texture(uBedFar, vec2(f.x, 1.0 - f.y));
  if (min(f.x, f.y) < 0.0 || max(f.x, f.y) > 1.0) a = vec4(-60.0, 1.0, 0.0, 0.0);
  if (min(e.x, e.y) <= 0.0) return a;
  return mix(a, texture(uBedNear, vec2(n.x, 1.0 - n.y)), smoothstep(0.0, 0.03, min(e.x, e.y)));
}
`;

const WATER_FRAG = /* glsl */ `
${REALM}
${SURFACE}
${WEATHER}
${BED}
${WAKE}
uniform sampler2D uMirror;
uniform sampler2D uMirrorTall;
uniform sampler2D uMirrorTaller;
uniform mat4 uMirrorVP;
uniform float uPxPerRad;
uniform float uChop;
uniform float uStars;
uniform vec3 uAbsorb7;
uniform vec3 uScatter7;
/** Slope of small waves running along way, in metres; what is too fine to see goes to lost. */
vec2 ripple(vec2 x, vec2 way, float size, float speed, float steep, float foot, inout float lost) {
  float see = 1.0 - smoothstep(size * 0.010, size * 0.055, foot);
  lost += steep * steep * (1.0 - see) * 0.5;
  if (see <= 0.0) return vec2(0.0);
  vec2 t = way * speed * uTime;
  vec2 a = texture(uLeans, (x - t) / size, 0.8).xy - 0.502, b = texture(uLeans, (x.yx * vec2(1.0, -1.0) + t * 0.7) / (size * 1.31), 0.8).yx * vec2(-1.0, 1.0) - vec2(-0.502, 0.502);
  return (a + b) * steep * 9.0 * see;
}
void main() {
  if (uReflect > 0.5) discard;
  vec3 p = vP;
  vec3 v = toEye();
  float far = distance(p, cameraPosition);
  float foot = far / uPxPerRad / sqrt(max(v.y, 0.02));
  vec4 bed = bedAt(p.xz);
  float lip = bed.y * ${REACH.toFixed(1)};
  float basin = step(p.y, -8.0);
  // Sand lies in ripples and hollows finer than the ground is drawn: no shore runs straight.
  float sand = (texture(uHeights, p.xz / 61.0).r - 0.5) * 0.5 + (texture(uHeights, p.xz / 13.0).b - 0.5) * 0.2;
  float depth = max(p.y - bed.x + sand * (1.0 - smoothstep(0.2, 1.6, p.y - bed.x)) * smoothstep(-0.05, 0.12, p.y - bed.x), 0.0);
  vec2 inward = length(bed.zw) > 0.1 ? normalize(bed.zw) : vec2(0.0);
  float near_ = 1.0 - smoothstep(0.0, 1.0, abs(bed.y));
  // The current: out from under the fall, slowing, and turning along the shore.
  const vec2 wind = vec2(-0.8644618, 0.5026985);
  float gust = smoothstep(0.38, 0.66, texture(uHeights, p.xz / 900.0 - uTime * 0.0006).r * 0.7 + texture(uHeights, p.xz / 210.0 - uTime * 0.0016).b * 0.35);
  float shallow = smoothstep(0.1, 2.2, depth);
  float amp = uChop * mix(0.35, 1.0, gust) * mix(0.35, 1.0, shallow) * mix(1.0, 0.55, basin);
  float lost = 1e-6;
  vec2 g = ripple(p.xz, wind, 260.0, 2.6, 0.030 * amp, foot, lost)
    + ripple(p.xz, wind, 61.0, 1.5, 0.050 * amp, foot, lost)
    + ripple(p.xz, wind, 13.0, 0.8, 0.055 * amp, foot, lost)
    + ripple(p.xz, wind, 2.9, 0.4, 0.045 * amp, foot, lost);
  // Whoever skims it leaves it leaning.
  vec2 wg;
  wakeHeight(p.xz, wg);
  float stirred = length(wg);
  g += wg * min(1.0, 0.045 / max(stirred, 1e-4));
  lost += 0.0012 * smoothstep(0.02, 0.12, stirred);
  // Under the weir it boils.
  float churn = basin * exp(-max(lip - 9.0, 0.0) / 34.0) * near_;
  if (churn > 0.0) g += ripple(p.xz, inward, 9.0, 2.4, 0.22 * churn, foot, lost) + ripple(p.xz, inward, 2.3, 1.2, 0.20 * churn, foot, lost);

  // What it gives back: the mirror, smeared up and down by the waves too fine to see.
  vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
  float ndv = max(dot(n, v), 0.0);
  float sig = sqrt(lost);
  vec3 r = reflect(-v, n);
  float F = 0.032 + 0.968 * pow(1.0 - min(ndv + sig * 0.73, 1.0), 4.6);
  vec3 soft = softSky(bearing(normalize(vec3(r.x, abs(r.y) + sig * 1.6, r.z))));
  vec3 seen = vec3(0.0);
  float sum = 0.0;
  float jit = (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) * 0.5;
  float spread = sig * uPxPerRad * 0.34 * 0.55;
  float kNear = smoothstep(0.5, 2.5, spread);
  float kFar = smoothstep(3.0, 14.0, spread);
  bool useNear = spread < 2.5;
  vec4 centre = uMirrorVP * vec4(r.x, 0.0, r.z, 0.0);
  for (int k = 0; k < 7; k++) {
    float t = (float(k) + 0.5 + jit * 0.8) / 7.0 * 5.0 - 2.5;
    float weight = exp(-abs(t) * 1.1);
    vec4 q = centre - uMirrorVP[1] * abs(r.y + 2.0 * sig * t);
    vec2 uv = q.xy / max(q.w, 1e-3) * 0.5 + 0.5;
    float in_ = step(0.0, q.w) * smoothstep(0.0, 0.04, min(uv.y, 1.0 - uv.y)) * smoothstep(-0.02, 0.01, min(uv.x, 1.0 - uv.x));
    uv = clamp(uv, 0.001, 0.999);
    vec3 c;
    if (useNear) {
      c = kNear <= 0.0 ? textureLod(uMirror, uv, 0.0).rgb : mix(textureLod(uMirror, uv, 0.0).rgb, textureLod(uMirrorTall, uv, 0.0).rgb, kNear);
    } else if (kFar <= 0.0) {
      c = textureLod(uMirrorTall, uv, 0.0).rgb;
    } else if (kFar >= 1.0) {
      c = textureLod(uMirrorTaller, uv, 0.0).rgb;
    } else {
      c = mix(textureLod(uMirrorTall, uv, 0.0).rgb, textureLod(uMirrorTaller, uv, 0.0).rgb, kFar);
    }
    seen += mix(soft, c, in_) * weight;
    sum += weight;
  }
  seen /= sum;

  // Its own body: green where the bed is near, dark where it is not.
  vec3 light = skyLit(vec3(0.0, 1.0, 0.0)) + uStarLit * 0.5;
  float sun = uSunCol.r > 0.0 ? shadowVis(p + vec3(0.0, 0.4, 0.0)) : 0.0;
  light += uSunCol * max(uSunDir.y, 0.0) * sun / PI;
  vec3 fire = hearthLit(p, vec3(0.0, 1.0, 0.0));
  float path = depth * (1.0 + 1.0 / max(sqrt(1.0 - (1.0 - v.y * v.y) / 1.77), 0.3));
  vec3 through = exp(-uAbsorb7 * path);
  // Only the sun reaches deep enough to bring much of that green back up.
  vec3 body = uScatter7 / uAbsorb7 * (1.0 - through) * (light + fire * 0.7) * mix(0.62, 1.0, step(1e-4, uSunCol.r));

  // Foam. It is made under the fall and at the shore, and goes with the current until it is gone.
  float foam = 0.0, froth = 1.0;
  if (churn > 0.004 || depth < 1.6) {
    vec2 flow = inward * (0.5 + 2.6 * churn) + wind * 0.12;
    float ph = fract(uTime * 0.11), ph2 = fract(ph + 0.5);
    vec2 x0 = p.xz - flow * (ph - 0.5) * 9.0, x1 = p.xz - flow * (ph2 - 0.5) * 9.0 + 7.7;
    vec4 f0 = mix(texture(uHeights, x0 / 19.0), texture(uHeights, x1 / 19.0), abs(ph * 2.0 - 1.0));
    vec4 f1 = mix(texture(uHeights, x0 / 5.3), texture(uHeights, x1 / 5.3), abs(ph * 2.0 - 1.0));
    froth = 0.45 + 0.9 * f1.r;
    float lace = f0.r * 0.6 + f1.g * 0.25 + f1.b * 0.4;
    foam = smoothstep(0.0, 0.32, lace - 0.95 + 0.62 * churn + 0.34 * exp(-max(lip - 9.0, 0.0) / 9.0) * basin * near_);
    // Small waves come in, stand up where the bed rises, and leave a line that slides back.
    float far_ = 1.0 - smoothstep(120.0, 500.0, far);
    float beat = depth * 9.0 + texture(uHeights, p.xz / 90.0).a * 6.0 + uTime * 0.62;
    float wave = pow(max(0.5 + 0.5 * sin(beat), 0.0), 9.0);
    float reach = 0.38 + 0.19 * sin(beat * 0.3 + f0.g * 5.0);
    float edge = smoothstep(0.0, 0.05, depth) * (1.0 - smoothstep(0.10, reach, depth));
    foam = max(foam, edge * smoothstep(0.61, 0.96, lace * 0.62 + wave * 0.5) * 0.83 * far_);
    foam = max(foam, (1.0 - smoothstep(0.0, 0.035, depth)) * smoothstep(0.52, 0.8, lace) * 0.55);
  }
  float alpha = 1.0 - (1.0 - F) * (1.0 - foam) * dot(through, vec3(0.25, 0.5, 0.25));
  // At the very edge it thins to nothing.
  float skin = smoothstep(0.0, 0.05, depth);
  vec3 col = mix(seen * F + body * (1.0 - F), vec3(0.62, 0.68, 0.70) * (light + fire) * froth, foam);
  // On a night with stars, whatever stirs the water lights it: in threads, and brightest where it was stirred last.
  float spun = texture(uHeights, p.xz / 5.3).r * 0.62 + texture(uHeights, p.zx / 1.7).b * 0.5 * (1.0 - smoothstep(0.05, 0.4, foot));
  float woken = smoothstep(0.015, 0.26, stirred) * (0.22 + 2.6 * smoothstep(0.42, 0.78, spun));
  col += vec3(0.010, 0.105, 0.118) * uStars * (foam * froth + 0.05 * near_ * churn + woken);
  // And what lives in it glows by itself, in long slow swirls that the current draws out.
  if (uStars > 0.0 && uSunCol.r <= 0.0) {
    vec2 drift = p.xz + 26.0 * vec2(texture(uHeights, p.xz / 410.0 + uTime * 0.0011).r, texture(uHeights, p.zx / 370.0 - uTime * 0.0009).b) - wind * uTime * 0.35;
    float shoal = smoothstep(0.42, 0.72, texture(uHeights, drift / 330.0).r * 0.65 + texture(uHeights, drift / 71.0).b * 0.45);
    float speck = mix(smoothstep(0.35, 0.8, texture(uHeights, drift / 9.0).r), 0.32, smoothstep(0.1, 0.9, foot));
    col += vec3(0.0025, 0.036, 0.042) * uStars * shoal * speck * (1.0 - F) * shallow;
  }
  if (uSunCol.r > 0.0) {
    vec3 h = normalize(v + uSunDir);
    float s2 = lost * 2.0 + 0.0006;
    float t2 = (1.0 - h.y * h.y) / max(h.y * h.y, 1e-3);
    vec2 tilt = h.xz / max(h.y, 0.05) + g;
    col += uSunCol * sun * exp(-dot(tilt, tilt) / s2) / (s2 * PI) * 0.09 * F / max(v.y, 0.12) * step(0.0, t2);
  }
  gl_FragColor = vec4(airPath(col / max(alpha, 1e-3)) * alpha, alpha) * skin;
}
`;

const PLAIN_VERT = `${PLACE}\nvoid main() { place(position); }`;

const LIP_VERT = `${PLACE}\nattribute vec2 aRun; varying vec2 vRun; varying vec3 vN;\nvoid main() { vRun = aRun; vN = normal; place(position); }`;
/** The weir's own stone, worn round, and the hand of water that goes over it. */
const LIP_FRAG = /* glsl */ `
${REALM}
${SURFACE}
${WEATHER}
varying vec2 vRun;
varying vec3 vN;
void main() {
  drown();
  vec3 p = vP;
  vec3 n = normalize(vN);
  vec3 w = sides(n);
  vec4 a = grainAt(p, w, 1.0 / 3.1), b = grainAt(p, w, 1.0 / 29.0);
  vec3 col = mix(vec3(0.030, 0.031, 0.033), vec3(0.150, 0.142, 0.130), part(a.r * 0.6 + b.r * 0.5, 0.42, 0.70)) * 0.6;
  n = tilted(n, leanAt(p, w, 1.0 / 3.1) * 1.2);
  vec3 light = skyLit(n) + uStarLit * max(dot(n, uStarWay), 0.0) + hearthLit(p, n);
  if (uSunCol.r > 0.0) light += uSunCol * max(dot(n, uSunDir), 0.0) * shadowVis(p + n * 0.5) / PI;
  gl_FragColor = vec4(airPath(col * light), 1.0);
}
`;
const FALL_FRAG = /* glsl */ `
${REALM}
${SURFACE}
${WEATHER}
varying vec2 vRun;
varying vec3 vN;
void main() {
  drown();
  vec3 p = vP;
  float d = vRun.y;
  // Water falls faster the farther it has come: time since the lip goes as the root of the drop.
  float t = sqrt(d) * 1.8;
  float s = texture(uHeights, vec2(vRun.x / 7.0, t * 0.16 - uTime * 0.09)).r, s2 = texture(uHeights, vec2(vRun.x / 41.0, t * 0.05 - uTime * 0.03)).r, s3 = texture(uHeights, vec2(vRun.x / 1.9, t * 0.35 - uTime * 0.2)).b;
  float far = distance(p, cameraPosition);
  float fine = 1.0 - ease(far, 60.0, 500.0);
  float body = s * 0.62 + s2 * 0.5 + (s3 - 0.5) * 0.4 * fine + d * 0.14;
  // Far off only the broad tongues of it can be told apart.
  float broad = texture(uHeights, vec2(vRun.x / 240.0, t * 0.02 - uTime * 0.012)).r * 0.6 + s2 * 0.6;
  float dens = mix(part(body, 0.46, 0.78) * 0.92 + 0.05, part(broad, 0.40, 0.80) * 0.55 + 0.2, ease(far, 150.0, 900.0));
  vec3 n = normalize(vec3(vN.x, 0.25, vN.z) + vec3(0.0, (s - 0.5) * 1.5, 0.0));
  vec3 light = skyLit(n) * 0.75 + skyLit(vec3(0.0, 1.0, 0.0)) * 0.35 + uStarLit * 0.6 + hearthLit(p, vec3(0.0, 1.0, 0.0));
  if (uSunCol.r > 0.0) light += uSunCol * (0.25 + 0.4 * abs(dot(n, uSunDir))) * shadowVis(p) / PI;
  // Across the basin its own spray stands before it, and it sinks into the dusk.
  float across = ease(far, 500.0, 2600.0);
  vec3 col = vec3(0.62, 0.68, 0.70) * light * mix(0.75, 0.42, across);
  gl_FragColor = vec4(airPath(col), dens * (1.0 - 0.35 * across * (1.0 - d)));
}
`;

/** Two waters: the sea, and sixteen metres under it the basin the lip keeps it out of. */
export class Water {
  readonly group = new Group();
  /** Where the ground lies under it, for whatever else must know. */
  readonly bed: Realm;
  private readonly chop = { value: 1 };
  private readonly mirrorSwaps: { geo: BufferGeometry; full: BufferAttribute; coarse: BufferAttribute }[] = [];

  constructor(realm: Realm, renderer: WebGLRenderer, land: readonly BufferGeometry[]) {
    const line = marks(1400);
    const beds = { far: relief(renderer, land, line, ISLAND, 2048), near: relief(renderer, land, line, NEAR, 2048) };
    this.bed = {
      uBedFar: { value: beds.far },
      uBedNear: { value: beds.near },
      uBedFarAt: { value: new Vector3(ISLAND.west, -(ISLAND.south + ISLAND.width), 1 / ISLAND.width) },
      uBedNearAt: { value: new Vector3(NEAR.west, -(NEAR.south + NEAR.width), 1 / NEAR.width) },
    };
    const uniforms = {
      ...realm,
      ...this.bed,
      uChop: this.chop,
      uAbsorb7: { value: new Vector3(0.46, 0.105, 0.13) },
      uScatter7: { value: new Vector3(0.0032, 0.0155, 0.0135) },
    };
    const over = { transparent: true, premultipliedAlpha: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor } as const;
    const water = new ShaderMaterial({ uniforms, vertexShader: PLAIN_VERT, fragmentShader: WATER_FRAG, side: DoubleSide, ...over });
    for (const [g, order] of [[basin(), 1], [sea(line), 2]] as const) {
      const m = new Mesh(g, water);
      m.renderOrder = order;
      m.frustumCulled = false;
      // It holds the mirror; it is not in it.
      m.onBeforeRender = () => g.setDrawRange(0, realm.uReflect!.value > 0 ? 0 : Infinity);
      this.group.add(m);
    }
    const lipProfile = [[-34, -12], [-13, -1.2], [-9, -0.35], [0, -0.18], [7, -0.22], [8.6, -0.7], [9.2, -3], [8.4, -9], [10.5, -17.5]] as const;
    const lip = strip(line, lipProfile);
    lip.computeVertexNormals();
    const wander = (u: number) => 0.44 * Math.sin(u * 0.31 + 1.7 * Math.sin(u * 0.113)) + 0.36 * Math.sin(u * 1.13 + 2.1 * Math.sin(u * 0.37));
    const fallProfile = Array.from({ length: 12 }, (_, k) => [8.2 + 3.4 * Math.sqrt(k / 11), -0.05 - 16.2 * (k / 11)] as const);
    const fall = strip(line, fallProfile, (u, k) => wander(u) * (k / 11));
    fall.computeVertexNormals();
    for (const [geo, m] of [[lip, lipProfile.length], [fall, fallProfile.length]] as const) {
      const full = geo.getIndex()!;
      const rows: number[] = [];
      for (let i = 0; i < line.length - 1; i += 2) rows.push(i);
      if (rows[rows.length - 1] !== line.length - 1) rows.push(line.length - 1);
      const cols: number[] = [];
      for (let k = 0; k < m - 1; k += 2) cols.push(k);
      if (cols[cols.length - 1] !== m - 1) cols.push(m - 1);
      const idx: number[] = [];
      for (let ri = 0; ri < rows.length - 1; ri++) {
        const i0 = rows[ri]!, i1 = rows[ri + 1]!;
        for (let ci = 0; ci < cols.length - 1; ci++) {
          const k0 = cols[ci]!, k1 = cols[ci + 1]!;
          idx.push(i0 * m + k0, i1 * m + k0, i0 * m + k1, i0 * m + k1, i1 * m + k0, i1 * m + k1);
        }
      }
      this.mirrorSwaps.push({ geo, full, coarse: new BufferAttribute(new Uint32Array(idx), 1) });
    }
    const falling = new Mesh(fall, new ShaderMaterial({ uniforms: realm, vertexShader: LIP_VERT, fragmentShader: FALL_FRAG, side: DoubleSide, transparent: true }));
    falling.renderOrder = 3;
    this.group.add(new Mesh(lip, new ShaderMaterial({ uniforms: realm, vertexShader: LIP_VERT, fragmentShader: LIP_FRAG, side: DoubleSide })), falling);
  }

  /** Uses half-density indices for the weir lip and falls in the rippled water mirror. */
  mirrored(on: boolean): void {
    for (const s of this.mirrorSwaps) s.geo.setIndex(on ? s.coarse : s.full);
  }

  set(chop: number) {
    this.chop.value = chop;
  }
}

function basin(): BufferGeometry {
  const g = new Geometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array([[-2600, 1000], [6500, 1000], [6500, 9500], [-2600, 9500]].flatMap(([x, y]) => [x!, BASIN, -y!])), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
}

/** The open sea is everything outside the lip, and round the back of the land from one of its ends to the other. */
function sea(line: readonly Mark[]): BufferGeometry {
  const c = new Vector2(600, 4200);
  const out: Vector2[][] = line.map((q) => {
    const far = q.at.clone().sub(c).normalize();
    // The film that goes over the crest is the sea's own edge.
    return [q.at.clone().addScaledVector(q.inward, 8.2), q.at.clone().addScaledVector(q.inward, -60), q.at.clone().addScaledVector(q.inward, -400), c.clone().addScaledVector(far, 14000), c.clone().addScaledVector(far, 180000)];
  });
  const [first, last] = [out[0]!, out[out.length - 1]!];
  const angle = (p: Vector2) => Math.atan2(p.y - c.y, p.x - c.x);
  const a0 = angle(last[0]!);
  const a1 = angle(first[0]!);
  const turn = (((a0 - a1) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  const [r0, r1] = [first[0]!.distanceTo(c), last[0]!.distanceTo(c)];
  for (let i = 1; i < 120; i++) {
    const f = i / 119;
    const a = a0 - turn * f;
    const d = new Vector2(Math.cos(a), Math.sin(a));
    const r = r1 + (r0 - r1) * f;
    out.push([r, r + 60, r + 400, 14000, 180000].map((k) => c.clone().addScaledVector(d, k)));
  }
  const m = 5;
  const g = new Geometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(out.flatMap((row) => row.flatMap((p) => [p.x, 0, -p.y]))), 3));
  const index: number[] = [];
  for (let i = 0; i < out.length - 1; i++) for (let k = 0; k < m - 1; k++) {
    const a = i * m + k;
    index.push(a, a + m, a + 1, a + 1, a + m, a + m + 1);
  }
  g.setIndex(index);
  return g;
}
