import { AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, Color, DoubleSide, Group, Mesh, MeshBasicMaterial, OctahedronGeometry, RingGeometry, ShaderMaterial, TorusGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Resonance } from '../sim/world/resonance';
import { dist, type Vec3 } from '../sim/world/space';
import type { VoyagerState } from '../sim/world/voyager';

// Each skyline is carved from five fins. The opening between them holds the seal.
const PROFILES = [
  [5, 11, 15, 11, 5], [13, 8, 5, 8, 13], [7, 15, 10, 15, 7],
  [5, 7, 10, 13, 15], [9, 13, 16, 8, 5], [14, 14, 6, 14, 14], [6, 9, 12, 9, 6],
];

function monolith(index: number, light: MeshBasicMaterial) {
  const stone = new Group();
  const blocks = [new BoxGeometry(11, 5, 6).translate(0, -9, 0), new BoxGeometry(9, 1, 5).translate(0, -6, 0)];
  const lines = [new BoxGeometry(11.1, 0.12, 6.1).translate(0, -6.7, 0)];
  PROFILES[index]!.forEach((height, i) => {
    const x = (i - 2) * 1.6, depth = 4 - Math.abs(i - 2) * 0.65;
    blocks.push(new BoxGeometry(1.38, height, depth).translate(x, height / 2 - 6, 0));
    blocks.push(new BoxGeometry(1.1, 0.38, depth - 0.3).translate(x, height - 5.81, 0));
    if (height > 7) {
      lines.push(new BoxGeometry(0.065, height - 6, depth + 0.07).translate(x, height / 2 - 4.4, 0));
      const cut = new BoxGeometry(0.34, 0.34, depth + 0.09).rotateZ(Math.PI / 4);
      lines.push(cut.translate(x, height - 7.4, 0));
    }
    lines.push(new BoxGeometry(1.39, 0.16, depth + 0.04).translate(x, height - 6.25, 0));
    for (let k = 0; k <= index; k++) {
      lines.push(new BoxGeometry(0.28 + ((k * 3 + i) % 5) * 0.17, 0.08, depth + 0.05).translate(x, -5 + k * 0.46, 0));
    }
  });
  const basalt = new ShaderMaterial({
    vertexShader: `
      varying vec3 vN, vP;
      void main(){
        vN = normal;
        vP = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
      }`,
    fragmentShader: `
      varying vec3 vN, vP;
      void main(){
        float seam = smoothstep(0.0, 0.06, abs(fract(vP.y * 0.65 + vP.x * 0.05) - 0.5));
        float sun = 0.62 + dot(vN, vec3(-0.48,0.59,0.12));
        gl_FragColor = vec4(vec3(0.075,0.061,0.052) * sun * mix(0.58,1.0,seam),1.0);
      }`,
  });
  stone.add(new Mesh(mergeGeometries(blocks), basalt), new Mesh(mergeGeometries(lines), light));
  const seal = new Mesh(new OctahedronGeometry(1.14), light);
  seal.scale.y = 1.8;
  const dial = new Mesh(new TorusGeometry(2.6, 0.09, 5, 48), light);
  dial.add(seal);
  dial.position.y = 13;
  const wave = new Mesh(new RingGeometry(0.97, 1, 64), new MeshBasicMaterial({
    transparent: true, side: DoubleSide, blending: AdditiveBlending, depthWrite: false,
  }));
  stone.add(dial, wave);
  return { stone, dial, seal, wave };
}

/** A pair of tapering streamers laid down behind the wings. */
function streamers(hue: Color) {
  const n = 24;
  const geometry = new BufferGeometry();
  const vertices = new BufferAttribute(new Float32Array(n * 12), 3);
  const indices = [];
  for (let i = 0; i < n - 1; i++) for (const j of [i * 4, i * 4 + 2]) indices.push(j, j + 1, j + 4, j + 1, j + 5, j + 4);
  geometry.setIndex(indices);
  geometry.setAttribute('position', vertices);
  const material = new MeshBasicMaterial({ color: hue, side: DoubleSide, transparent: true, blending: AdditiveBlending, depthWrite: false });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  let last = -1;
  function update(v: VoyagerState, time: number, age: number) {
    mesh.visible = age < 1.5;
    if (!mesh.visible || last === time) return;
    const { x, y, z } = v.at;
    const dx = Math.cos(v.yaw), dz = -Math.sin(v.yaw);
    for (let i = n - 1; i >= 0; i--) {
      for (let side = -1; side <= 1; side += 2) {
        const j = 4 * i + 1 + side;
        const width = (1 - i / n) * 0.17;
        const a = !i || time - last > 0.1 ? x + dx * side * 1.8 : (vertices.getX(j - 4) + vertices.getX(j - 3)) / 2;
        const b = !i || time - last > 0.1 ? z + dz * side * 1.8 : (vertices.getZ(j - 4) + vertices.getZ(j - 3)) / 2;
        const h = !i || time - last > 0.1 ? y : vertices.getY(j - 4);
        vertices.setXYZ(j, a - dx * width, h, b - dz * width);
        vertices.setXYZ(j + 1, a + dx * width, h, b + dz * width);
      }
    }
    last = time;
    vertices.needsUpdate = true;
    material.opacity = 2.5 * (1 - age / 1.5);
  }
  return { mesh, update };
}

export function landmarks(parent: Group, run: Resonance, index: number, tint: string) {
  const { trail } = run;
  const hue = new Color(tint);
  const light = new MeshBasicMaterial();
  const { stone, dial, seal, wave } = monolith(index, light);
  const end = trail.rings.at(-1)!;
  stone.position.copy(trail.stone);
  stone.rotation.y = Math.atan2(end.x - trail.stone.x, end.z - trail.stone.z);
  stone.scale.setScalar(trail.radius / 11);
  const wake = streamers(hue);
  parent.add(stone, wake.mesh);
  const rim = new TorusGeometry(1, 0.022, 5, 60);
  const arc = new RingGeometry(1.06, 1.09, 18, 1, 0, 1.5);
  const rings = trail.rings.map((point, i) => {
    const a = trail.rings[Math.max(0, i - 1)]!, b = trail.rings[Math.min(i + 1, trail.rings.length - 1)]!;
    const material = new MeshBasicMaterial({ side: DoubleSide });
    const hoop = new Mesh(rim, material);
    hoop.position.copy(point);
    hoop.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
    const fins = new Group();
    for (let k = 0; k < 3; k++) {
      const band = new Mesh(arc, material);
      band.rotation.z = k * Math.PI * 2 / 3;
      fins.add(band);
    }
    hoop.add(fins);
    parent.add(hoop);
    return { hoop, fins, material, point };
  });

  const close = (a: Vec3, b: Vec3) => dist(a, b) < trail.radius * 58;
  return (v: VoyagerState, time: number) => {
    stone.visible = close(v.at, trail.stone);
    const pulse = Math.exp(-2 * (time - run.lit));
    light.color.copy(hue).multiplyScalar(run.memory ? 4 + 12 * pulse : 0.94 + 0.42 * Math.sin(time * 3));
    dial.position.y = 13 + 0.35 * Math.sin(time * 1.6) + 3 * pulse;
    wave.visible = pulse > 0.04;
    if (wave.visible) {
      wave.material.color.copy(hue);
      wave.material.opacity = pulse * 3;
      wave.position.y = dial.position.y;
      wave.scale.setScalar(2.6 + 10 * (1 - pulse));
    }
    dial.rotation.y = 0.55 * Math.sin(time * 0.75);
    seal.rotation.y = time + 4 * pulse;
    wake.update(v, time, time - run.passed);
    rings.forEach(({ hoop, fins, material, point }, i) => {
      const flash = i === run.count - 1 ? Math.exp(-4 * (time - run.passed)) : 0;
      hoop.visible = (i >= run.count || flash > 0.04) && close(v.at, point);
      if (!hoop.visible) return;
      fins.rotation.z = time * (i === run.count ? 1.2 : 0.26);
      hoop.scale.setScalar(trail.radius * (1 + 0.3 * flash));
      material.color.copy(hue).multiplyScalar(flash ? 12 * flash : i === run.count ? 5 + Math.sin(time * 3) : 1.2);
    });
  };
}
