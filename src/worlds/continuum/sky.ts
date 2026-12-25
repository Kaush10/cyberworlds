import { AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, Group, Mesh, PlaneGeometry, Points, ShaderMaterial } from 'three';
import { Constellation } from '../../render/constellation';
import { REALM, type Realm } from './air';
import type { Shape } from './shape';

const DOME_VERT = /* glsl */ `
uniform float uReversed;
varying vec3 vDir;
void main() {
  vec4 v = inverse(projectionMatrix) * vec4(position.xy, 1.0, 1.0);
  vDir = mat3(inverse(viewMatrix)) * (v.xyz / v.w);
  gl_Position = vec4(position.xy, 1.0 - uReversed, 1.0);
}
`;
const DOME = /* glsl */ `
${REALM}
uniform sampler2D uSkyFrom;
uniform sampler2D uSkyTo;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  if (uReflect > 0.5) d.y = -d.y;
  vec2 b = bearing(d);
  vec2 uv = vec2(b.x, clamp(((b.y / PI + 0.5) * 1024.0 - 496.0) / 528.0, 0.001, 0.999));
  vec3 far = mix(textureLod(uSkyFrom, uv, 0.0).rgb, textureLod(uSkyTo, uv, 0.0).rgb, uHours.z);
  vec3 col = softSky(b) * exp2((far - 0.5) * 2.0);
  // Seen from above the coast, the sky below the horizon meets the same haze as the sea.
  if (d.y < 0.035) {
    vec3 haze = 0.92 * softSky(vec2(b.x, 0.012));
    col = mix(haze, col, smoothstep(0.0, 0.035, d.y));
  }
  // The sun itself, on the mornings it is up.
  float off = acos(clamp(dot(d, uSunDir), -1.0, 1.0));
  col += uSunCol * (exp(-off / 0.012) * 1.2 + exp(-off / 0.07) * 0.16) * step(0.0, d.y);
  col += uSunCol * 14.0 * (1.0 - smoothstep(0.0062, 0.0074, off));
  gl_FragColor = vec4(col, 1.0);
}
`;

const STARS_VERT = /* glsl */ `
attribute vec4 aOwn;     // root of how bright, how near its end, warmth, chance
uniform float uReflect;
uniform float uPxPerRad;
uniform float uStars;
uniform float uTime;
varying vec3 vCol;
varying float vSoft;
void main() {
  vec3 d = normalize(position);
  float f = aOwn.x * aOwn.x;
  float up = degrees(asin(d.y));
  float t = clamp(up / 22.0, 0.0, 1.0);
  float k = uStars * t * t * (3.0 - 2.0 * t) * (0.26 + 15.0 * pow(f, 0.85)) * (1.0 - 0.55 * aOwn.y);
  // Those near the edge of the dead half burn red and unsteady.
  k *= 1.0 + aOwn.y * 0.5 * sin(uTime * (0.7 + 2.0 * aOwn.w) + aOwn.z * 40.0) + 0.12 * sin(uTime * (3.0 + 5.0 * aOwn.z) + aOwn.w * 60.0) * (1.0 - t * 0.7);
  vCol = mix(mix(vec3(0.70, 0.82, 1.0), vec3(1.0, 0.90, 0.74), aOwn.z), vec3(1.0, 0.36, 0.16), aOwn.y) * k;
  // Never smaller than a point the card can hold still; what it gains in size it loses in light.
  float size = uPxPerRad * 0.0015 * (0.72 + pow(f, 0.6));
  float drawn = max(size, 2.4);
  vCol *= (size * size) / (drawn * drawn);
  // The mirror is smeared as plain light, where one bright point would whiten a whole streak of water.
  if (uReflect > 0.5) { d.y = -d.y; vCol = min(vCol, 0.8) * 0.3; }
  gl_PointSize = drawn;
  gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + d * 90000.0, 1.0);
}
`;
const STARS_FRAG = /* glsl */ `
varying vec3 vCol;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  gl_FragColor = vec4(vCol * 4.2 * pow(max(1.0 - r, 0.0), 1.3), 1.0);
}
`;

/** The sky with its stars, and the half that has none, where six lights come in the end. */
export class Heavens {
  readonly group = new Group();
  /** The six worlds that answer. */
  readonly six: Constellation;

  constructor(shape: Shape, realm: Realm) {
    const dome = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ uniforms: realm, vertexShader: DOME_VERT, fragmentShader: DOME, depthWrite: false, side: DoubleSide }));
    // Draw only where the island leaves the sky visible.
    dome.renderOrder = 1000;
    const g = new BufferGeometry();
    const at = Float32Array.from(shape.read('stars.at'), (v) => v / 32767);
    for (let i = 0; i < at.length; i += 3) {
      const north = at[i + 1]!;
      at[i + 1] = at[i + 2]!;
      at[i + 2] = -north;
    }
    g.setAttribute('position', new BufferAttribute(at, 3));
    g.setAttribute('aOwn', new BufferAttribute(shape.read('stars.own'), 4, true));
    const added = { depthWrite: false, transparent: true, blending: AdditiveBlending } as const;
    const stars = new Points(g, new ShaderMaterial({ uniforms: realm, vertexShader: STARS_VERT, fragmentShader: STARS_FRAG, ...added }));
    stars.renderOrder = 901;
    this.six = new Constellation(realm);
    for (const m of [dome, stars, this.six.mesh]) {
      m.frustumCulled = false;
      this.group.add(m);
    }
  }
}
