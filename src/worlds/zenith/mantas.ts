import { DoubleSide, Float32BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial } from 'three';
import type { Shared } from '../../render/matter';

/** A shoal crossing the rising wind. The long tips trail the stroke at the shoulders. */
export function mantas(shared: Shared) {
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute([
    5, 0, 0,  0, 1, 0,  -6, 0, 0, -12, -0.4, 0,
    1, 0, 5, -4, 0, 4, -5, 0, 13,
    1, 0, -5, -4, 0, -4, -5, 0, -13,
  ], 3));
  geometry.setIndex([0, 1, 4, 1, 2, 5, 1, 5, 4, 4, 5, 6, 2, 3, 5,
    0, 7, 1, 1, 8, 2, 1, 7, 8, 7, 9, 8, 2, 8, 3]);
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
      varying float vGold;
      varying float vAir;
      void main() {
        bool ferry = aPlace.w < 0.0;
        float beat = 2.6 * uTime + aPlace.w;
        vec3 p = position * (1.0 + 0.23 * cos(aPlace.w));
        if (ferry) {
          p *= vec3(2.4, 3.0, 3.8);
          p.y += abs(p.z) * 0.18 + p.z * sin(0.18 * uTime + aPlace.w) * 0.24;
        } else p.y += abs(p.z) * (0.15 + 0.39 * sin(beat - abs(p.z) * 0.11));
        float turn = uTime * (ferry ? -0.047 : 0.029) + 0.015 * sin(aPlace.w);
        vec2 heading = normalize(vec2(1170.0 * cos(turn), -190.0 * sin(turn)));
        if (ferry) heading = -heading;
        p.xz = mat2(heading, vec2(-heading.y, heading.x)) * p.xz;
        p += aPlace.xyz + vec3(1170.0 * sin(turn), 32.0 * cos(turn * 3.0 + aPlace.w), 190.0 * cos(turn));
        vAir = smoothstep(320.0, 3200.0, distance(cameraPosition, p));
        vGold = ferry ? 2.0 * smoothstep(8.0, 13.0, abs(position.z)) : smoothstep(3.0, 5.0, position.x) + 0.45 * smoothstep(4.0, 12.0, abs(position.z));
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying float vGold;
      varying float vAir;
      void main() {
        vec3 shell = mix(vec3(0.018, 0.014, 0.022), vec3(0.45, 0.24, 0.09), vGold);
        gl_FragColor = vec4(mix(shell, vec3(0.102, 0.085, 0.092), vAir * 0.78), 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.material.userData.small = true;
  return mesh;
}
