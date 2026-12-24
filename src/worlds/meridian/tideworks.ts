import {
  BoxGeometry, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, InstancedMesh, Matrix4,
  Mesh, PlaneGeometry, ShaderMaterial, TorusGeometry, Vector3,
} from 'three';
import { lampPoints, PATH, type Shared, type Stone, stoneMaterial, SURFACE_VERT } from '../../render/matter';
import { AIR } from '../../render/optics';
import { CASTS } from '../../render/pipeline';
import { rng } from '../../sim/world/space';
import { RING } from './ring';
import { along, type Finish, STRAND, WORKS } from './strand';

const FINISH: Record<Finish, Stone> = {
  limestone: { albedo: [0.58, 0.43, 0.27], grain: 1, sheen: 0.08 },
  basalt: { albedo: [0.096, 0.118, 0.125], grain: 1, sheen: 0.12 },
  bronze: { albedo: [0.35, 0.15, 0.044], grain: 0.54, sheen: 0.62 },
  light: { albedo: [0.26, 0.1, 0.04], emit: [6, 2.2, 0.36] },
};

/** Crumbling shelves of basalt. Two ridges, staggered so the far one shows
 * through the passes. Each column shares its edge with the one before it. */
function headlands(shared: Shared) {
  const random = rng(321);
  const vertices: number[] = [], indices: number[] = [];
  for (const [distance, height, phase] of [[4700, 360, 3], [7600, 850, 1]] as const) {
    const count = 480;
    const first = vertices.length / 3;
    for (let i = 0; i < count; i++) {
      const a = 2 * Math.PI * i / count;
      const ridge = 0.42 + 0.36 * Math.sin(7 * a + phase) + 0.24 * Math.sin(15 * a) + 0.13 * Math.sin(39 * a + phase);
      const top = height * (ridge + 0.13 * random());
      const foot = distance + 390 * Math.sin(13 * a) + 160 * random();
      const levels: [number, number][] = [[0, -120], [160, 0.23 * top], [460, 0.27 * top], [540, 0.59 * top], [700, 0.62 * top], [880, top], [1120, top * 0.98], [1680, -150]];
      levels.forEach(([d, y], k) => {
        const r = foot + d + 60 * random();
        vertices.push(r * Math.cos(a), y + random() * 14, r * Math.sin(a));
        if (!k) return;
        const j = first + i * levels.length + k;
        const next = first + (i + 1) % count * levels.length + k;
        indices.push(j - 1, next - 1, j, j, next - 1, next);
      });
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  const material = stoneMaterial(shared, { albedo: [0.14, 0.115, 0.12], grain: 1 });
  material.side = DoubleSide;
  return new Mesh(g, material);
}

function banners(shared: Shared, mounts: Matrix4[]) {
  const silk = new ShaderMaterial({
    uniforms: shared, side: DoubleSide,
    vertexShader: 'uniform float uTime;\n' + SURFACE_VERT.replace('vec4 w = m * vec4(position, 1.0);', /* glsl */ `
      vec3 p = position;
      float hem = 1.0 - uv.y;
      float phase = 7.0 * uv.x + 9.0 * hem - 2.4 * uTime + m[3].x;
      p.z += hem * (0.25 * sin(phase) + 1.3 + 0.4 * sin(4.0 * hem - uTime));
      p.y += hem * hem * (0.08 * sin(phase) + 0.18 * abs(uv.x - 0.5));
      vec4 w = m * vec4(p, 1.0);
    `),
    fragmentShader: /* glsl */ `
      ${AIR}
      ${PATH}
      void main() {
        vec3 n = normalize(cross(dFdx(vP), dFdy(vP)));
        float u = abs(vUv.x - 0.5);
        float mark = abs(length(vec2(u, (vUv.y - 0.63) * 3.7)) - 0.235);
        float trim = min(abs(u - 0.438), min(mark, abs(vUv.y - 0.12)));
        vec3 dye = mix(vec3(0.58, 0.048, 0.016), vec3(1.1, 0.62, 0.18), 1.0 - smoothstep(0.012, 0.024, trim));
        gl_FragColor = vec4(airPath(dye * (0.58 * uAmb + 0.44 * uSunCol * abs(dot(n,uSunDir))), vP), 1.);
      }`,
  });
  const flags = new InstancedMesh(new PlaneGeometry(1, 1, 6, 10).translate(0, -0.5, 0), silk, mounts.length);
  mounts.forEach((m, i) => flags.setMatrixAt(i, m));
  return flags;
}

/** A clockwork buoy at each end of the line. The outer dial stays true and
 * the inner one tumbles about its spindle, catching light on the quadrant. */
export class Tideworks {
  readonly group = new Group();
  private readonly dials;
  private readonly centres: Matrix4[] = [];
  private readonly light;
  private readonly spin = new Matrix4();

  constructor(shared: Shared, ring: Group) {
    this.group.add(headlands(shared));
    const cube = new BoxGeometry();
    const brass = stoneMaterial(shared, FINISH.bronze);
    this.light = stoneMaterial(shared, FINISH.light);
    for (const key of Object.keys(FINISH) as Finish[]) {
      const list = STRAND.blocks.filter(b => b.is === key);
      const material = key === 'light' ? this.light : key === 'bronze' ? brass : stoneMaterial(shared, FINISH[key]);
      if (key === 'limestone' || key === 'basalt') material.defines.ASHLAR = 1;
      const mesh = new InstancedMesh(cube, material, list.length);
      const m = new Matrix4();
      list.forEach(({ at, size, rot }, i) => {
        m.makeRotationY(rot.y).multiply(this.spin.makeRotationZ(rot.z));
        mesh.setMatrixAt(i, m.scale(new Vector3(size.x, size.y, size.z)).setPosition(at.x, at.y, at.z));
      });
      if (key === 'limestone' || key === 'basalt') mesh.layers.enable(CASTS);
      this.group.add(mesh);
    }
    const beacons: number[] = [], flags: Matrix4[] = [], lines: Matrix4[] = [];
    const bar = (from: Vector3, to: Vector3, thickness: number) => {
      const m = new Matrix4().lookAt(to, from, new Vector3(0, 1, 0));
      lines.push(m.scale(new Vector3(thickness, thickness, from.distanceTo(to) * 1.02)).setPosition(from.clone().lerp(to, 0.5)));
    };
    for (const bank of WORKS) {
      const { span, yaw, piers } = bank;
      piers.forEach((h, i) => {
        const point = (x: number, y: number, z = 0) => {
          const p = along(bank, i * span + x, y, z);
          return new Vector3(p.x, p.y, p.z);
        };
        if ((i === 0 || i === piers.length - 1) && h === piers[0]) {
          const p = point(0, h + span * 0.203);
          this.centres.push(new Matrix4().makeRotationY(yaw).scale(new Vector3().setScalar(span * 0.086)).setPosition(p));
          beacons.push(p.x, p.y, p.z);
        }
        if (i === 0) return;
        const prev = piers[i - 1]!;
        const rope = (t: number) => point((t - 1) * span, 3 + prev * (1 - t) + h * t - span * 0.58 * t * (1 - t), span * (Math.sin(yaw) < 0 ? -0.21 : 0.21));
        if (Math.min(h, prev) < 0.24 * span) return;
        bar(point(-span, prev + 3), rope(0), 1.35);
        bar(point(0, h + 3), rope(1), 1.35);
        for (let k = 0; k < 12; k++) bar(rope(k / 12), rope((k + 1) / 12), 0.56);
        const hung = i % 3 === 1 ? [0.22, 0.34, 0.78] : i % 3 === 2 ? [0.54] : [];
        for (const t of hung) {
          const width = span * 0.089;
          const slope = Math.atan((h - prev) / span + 0.58 * (2 * t - 1));
          flags.push(new Matrix4().makeRotationY(yaw).multiply(new Matrix4().makeRotationZ(slope)).scale(new Vector3(width, width * (t === 0.34 ? 2.1 : 3.7), width)).setPosition(rope(t)));
          bar(rope(t - 0.04), rope(t + 0.04), 0.88);
        }
      });
    }
    const ropes = new InstancedMesh(cube, brass, lines.length);
    lines.forEach((m, i) => ropes.setMatrixAt(i, m));
    const outer = new InstancedMesh(new TorusGeometry(1, 0.11, 6, 28), brass, this.centres.length);
    this.centres.forEach((m, i) => outer.setMatrixAt(i, m));
    this.dials = new InstancedMesh(new TorusGeometry(0.76, 0.054, 5, 24), this.light, this.centres.length);
    this.dials.frustumCulled = false;
    this.group.add(outer, this.dials, ropes, banners(shared, flags), lampPoints(shared, beacons, 24, new Color(9, 4, 1)));

    // The divisions run round the seaward face, opposite the keeper’s lamps.
    const ticks = new InstancedMesh(cube, this.light, 360);
    const r = (RING.outer + RING.inner) / 2;
    for (let i = 0; i < ticks.count; i++) {
      const a = i * Math.PI / 180;
      ticks.setMatrixAt(i, new Matrix4().makeRotationZ(a).scale(new Vector3(i % 5 ? 9 : 33, 3.3, 2)).setPosition(r * Math.cos(a), RING.centreY + r * Math.sin(a), RING.width / 2 + 1));
    }
    ring.add(ticks);
  }

  update(time: number, rise: number) {
    this.light.uniforms.uEmit!.value.setRGB(5 + 9 * rise, 1.8 + 13 * rise, 0.28 + 9 * rise);
    this.centres.forEach((m, i) => this.dials.setMatrixAt(i, this.spin.makeRotationY(time * 0.41 + i).premultiply(m)));
    this.dials.instanceMatrix.needsUpdate = true;
  }
}
