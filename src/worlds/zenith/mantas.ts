import { DoubleSide, InstancedBufferAttribute, Mesh, ShaderMaterial } from 'three';
import type { Shared } from '../../render/matter';
import { AIR } from '../../render/optics';
import { MARKS, wings } from '../../render/wings';
import { HAZE } from './air';

/** Metres across one of them. */
const SPAN = 26;

/** A shoal crossing the rising wind. The long tips trail the stroke at the shoulders. */
export function mantas(shared: Shared) {
  const geometry = wings('ray');
  const places = [];
  for (const [x, y, z] of [[-160, 4160, 5610], [-460, 5390, 3430], [280, 6370, 2270]] as const) {
    for (let i = 0; i < 13; i++) {
      const row = Math.ceil(i / 2);
      places.push(x - row * 44, y + 19 * Math.sin(i * 1.9), z + (i % 2 ? -1 : 1) * row * 53, i * 1.7);
    }
  }
  // The ferry routes cross below the city. Negative phase marks the stiff sails of a glider.
  for (const [x, y, z] of [[-780, 3670, 4970], [820, 4670, 3000], [-1500, 5610, 610], [520, 5360, -840]] as const) {
    for (let i = 0; i < 5; i++) places.push(x - i * 115, y - 42 * i, z + 81 * i, -1 - i * 0.38);
  }
  geometry.instanceCount = places.length / 4;
  geometry.setAttribute('aPlace', new InstancedBufferAttribute(new Float32Array(places), 4));
  const mesh = new Mesh(geometry, new ShaderMaterial({
    uniforms: shared, side: DoubleSide,
    vertexShader: /* glsl */ `
      uniform float uTime;
      attribute vec4 aPlace;
      attribute vec3 aLook;
      varying vec3 vP;
      varying vec3 vN;
      varying vec3 vLook;
      varying float vSail;
      void main() {
        bool ferry = aPlace.w < 0.0;
        // Nose to +x here.
        vec3 p = vec3(-position.z, position.y, position.x) * ${SPAN.toFixed(1)}, n = vec3(-normal.z, normal.y, normal.x);
        float beat = 2.6 * uTime + aPlace.w, out_ = abs(p.z), hand = p.z < 0.0 ? -1.0 : 1.0;
        // How high the wing is carried so far out, and how steep it is there.
        float up, steep;
        if (ferry) {
          up = 0.30 * out_; steep = 0.30;
          float twist = sin(0.18 * uTime + aPlace.w) * 0.10;
          up += hand * out_ * twist; steep += hand * twist;
        } else {
          float s = sin(beat - out_ * 0.11);
          up = out_ * (0.12 + 0.36 * s); steep = 0.12 + 0.36 * s - 0.04 * out_ * cos(beat - out_ * 0.11);
        }
        // The tail swims after the body.
        if (p.x < -6.2 && out_ < 0.3) p.z += (p.x + 6.0) * 0.10 * sin(beat * 0.5 + p.x * 0.3);
        p.y += up;
        n.z -= hand * steep * n.y;
        p *= ferry ? vec3(2.4, 3.0, 3.8) : vec3(1.0 + 0.23 * cos(aPlace.w));
        if (ferry) n /= vec3(2.4, 3.0, 3.8);
        float turn = uTime * (ferry ? -0.047 : 0.029) + 0.015 * sin(aPlace.w);
        vec2 heading = normalize(vec2(1170.0 * cos(turn), -190.0 * sin(turn)));
        if (ferry) heading = -heading;
        mat2 way = mat2(heading, vec2(-heading.y, heading.x));
        p.xz = way * p.xz; n.xz = way * n.xz;
        p += aPlace.xyz + vec3(1170.0 * sin(turn), 32.0 * cos(turn * 3.0 + aPlace.w), 190.0 * cos(turn));
        vP = p; vN = n; vLook = aLook; vSail = ferry ? 1.0 : 0.0;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${AIR}
      ${HAZE}
      varying vec3 vP;
      varying vec3 vN;
      varying vec3 vLook;
      varying float vSail;
      ${MARKS.ray}
      void main() {
        vec3 d = vP - cameraPosition, n = normalize(vN);
        float t = length(d), a = vLook.x, c = vLook.y, behind = pow(max(dot(d / t, uSunDir), 0.0), 4.0);
        d /= t;
        vec3 sky = mix(uGround, uAmb, n.y * 0.5 + 0.5), skin, thin;
        float gloss;
        if (vSail > 0.5) {
          // Sailcloth on ribs, sewn with gold at the edge, and the last light through it.
          float ribs = abs(fract(a * 9.0) - 0.5) * 2.0, w = fwidth(a * 9.0) * 2.0;
          float seam = max(smoothstep(0.90 - w, 0.96, ribs) * (1.0 - smoothstep(0.5, 1.5, w)), smoothstep(0.93, 0.97, max(c, 1.0 - c)));
          skin = mix(vec3(0.62, 0.52, 0.44), vec3(0.42, 0.22, 0.08), seam);
          thin = vec3(1.0, 0.52, 0.24) * (1.0 - 0.8 * seam); gloss = 0.03;
        } else {
          skin = marked(vec3(0.27, 0.25, 0.29), vLook);
          thin = vec3(1.0, 0.40, 0.20) * smoothstep(0.25, 0.9, a + 0.35 * c); gloss = 0.10;
        }
        vec3 col = skin * (sky * 1.15 + uSunCol * 0.42 * max(dot(n, uSunDir), 0.0));
        col += thin * uSunCol * (0.10 * max(-dot(n, uSunDir), 0.0) + 0.16 * behind);
        // Wet with cloud, it holds the sky at a glancing look.
        vec3 r = reflect(d, n);
        col += (gloss * 0.3 + gloss * 4.0 * pow(1.0 - min(abs(dot(n, d)), 1.0), 4.0)) * panoAt(vec3(r.x, abs(r.y), r.z), 4.0);
        gl_FragColor = vec4(hazeOver(col, d, t), 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.material.userData.small = true;
  return mesh;
}
