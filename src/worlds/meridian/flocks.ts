import { BufferGeometry, DoubleSide, Float32BufferAttribute, Group, InstancedMesh, Matrix4, ShaderMaterial, Vector3 } from 'three';
import { PATH, type Shared, SURFACE_VERT } from '../../render/matter';
import { AIR } from '../../render/optics';
import { rng } from '../../sim/world/space';

// Centre, altitude, orbit radius, speed, wingspan, count.
const WAYS = [
  [2144, 1490, 243, 147, 21, 10, 11],
  [2136, 1150, 270, 175, 29, 8, 21],
  [1360, 400, 150, 205, 22, 6, 17],
  [240, -690, 164, 248, 19, 4, 16],
  [-1040, 650, 215, 420, 26, 9, 20],
  [2130, 1190, 3.7, 125, 16, 12, 5],
  [1570, 630, 4.4, 151, 18, 17, 4],
  [758, -479, 2.2, 151, 11, 7, 7],
  [342, -689, 2.7, 94, 9, 6, 5],
] as const;

function wings(shared: Shared, ray: boolean) {
  const g = new BufferGeometry();
  const vertices: number[] = [], indices: number[] = [];
  // Station along each wing, dihedral, leading edge and trailing edge.
  for (const sign of [-1, 1]) {
    const sections: [number, number, number, number][] = ray
      ? [[0, 0.05, -0.21, 0.62], [0.05, 0.03, -0.24, 0.23], [0.22, 0, -0.14, 0.11], [0.4, 0.04, -0.01, 0.12], [0.5, 0.1, 0.14, 0.17]]
      : [[0, 0, -0.14, 0.18], [0.042, 0.02, -0.08, 0.10], [0.21, 0.108, -0.1, 0.024], [0.34, 0.08, -0.04, 0.05], [0.5, 0.04, 0.135, 0.14]];
    for (const [k, [x, y, nose, tail]] of sections.entries()) {
      const j = vertices.length / 3;
      vertices.push(sign * x, y, nose, sign * x, y, tail);
      if (k) indices.push(j - 2, j - 1, j, j, j - 1, j + 1);
    }
  }
  g.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  g.setIndex(indices);
  const m = new ShaderMaterial({
    uniforms: shared, side: DoubleSide,
    vertexShader: 'uniform float uTime;\n' + SURFACE_VERT.replace('vec4 w = m * vec4(position, 1.0);', /* glsl */ `
      vec3 p = position;
      float stroke = uTime * ${ray ? '2.3' : '5.0'} + float(gl_InstanceID);
      p.y += abs(p.x) * sin(stroke - 4.0 * abs(p.x)) * ${ray ? '0.29' : '0.44 * smoothstep(0.3, 0.9, sin(stroke * 0.18))'};
      vec4 w = m * vec4(p, 1.0);
    `),
    fragmentShader: /* glsl */ `
      ${AIR}
      ${PATH}
      void main() {
        vec3 n = normalize(cross(dFdx(vP), dFdy(vP)));
        vec3 col = ${ray ? 'vec3(0.055,0.18,0.19)' : 'vec3(0.115,0.078,0.064)'} * (uAmb + uSunCol * max(0.0, dot(n,uSunDir)));
        gl_FragColor = vec4(airPath(col, vP), 1.);
      }`,
  });
  const count = WAYS.reduce((n, w) => n + ((w[2] < 10) === ray ? w[6] : 0), 0);
  const flock = new InstancedMesh(g, m, count);
  flock.frustumCulled = false;
  return flock;
}

export function flocks(shared: Shared, group: Group) {
  const birds = wings(shared, false), rays = wings(shared, true);
  group.add(birds, rays);
  const random = rng(15);
  const flights = WAYS.flatMap(([x, z, y, radius, speed, size, count]) =>
    Array.from({ length: count }, (_, i) => {
      const r = radius + size * ((i % 2 ? 1 : -1) * i * 0.48 + random());
      const phase = x * 0.01 - size * (i * 0.79 + random()) / radius;
      const span = size * (0.8 + random() * 0.4);
      return { x, z, y, r, phase, rate: speed / radius, scale: new Vector3(span, span, span) };
    }));
  const m = new Matrix4(), bank = new Matrix4();
  return (time: number) => {
    let b = 0, s = 0;
    for (const { x, z, y, r, phase, rate, scale } of flights) {
      const a = phase + rate * time;
      const wave = Math.sin(2.3 * a + phase + time * 0.46);
      m.makeRotationY(Math.PI - a).multiply(bank.makeRotationZ(0.17 * wave)).scale(scale);
      m.setPosition(x + r * Math.cos(a), y * (1 + 0.18 * wave), z + r * Math.sin(a));
      if (y < 10) rays.setMatrixAt(s++, m);
      else birds.setMatrixAt(b++, m);
    }
    birds.instanceMatrix.needsUpdate = rays.instanceMatrix.needsUpdate = true;
  };
}
