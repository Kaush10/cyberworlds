import { AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, OctahedronGeometry, RingGeometry, ShaderMaterial, TorusGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Resonance } from '../sim/world/resonance';
import { dist, type Vec3 } from '../sim/world/space';
import type { VoyagerState } from '../sim/world/voyager';
import type { Shared } from './matter';
import { AIR } from './optics';

// Each skyline is carved from five fins. The opening between them holds the seal.
const PROFILES = [
  [5, 11, 15, 11, 5], [13, 8, 5, 8, 13], [7, 15, 10, 15, 7],
  [5, 7, 10, 13, 15], [9, 13, 16, 8, 5], [14, 14, 6, 14, 14], [6, 9, 12, 9, 6],
];
/** What the stone is cut from, in the colours of its own world. */
const STONES = [
  [0.42, 0.36, 0.28], [0.13, 0.14, 0.10], [0.46, 0.40, 0.37], [0.13, 0.16, 0.17], [0.30, 0.30, 0.33], [0.15, 0.12, 0.11], [0.36, 0.32, 0.29],
] as const;

/** A shaft with its corners cut off, through sections of [height, share of its width]. Its top leans by so much a metre across. */
function shaft(x: number, wide: number, deep: number, sections: readonly (readonly [number, number])[], lean = 0) {
  const cut = 0.2 * Math.min(wide, deep), w = wide / 2, d = deep / 2;
  const plan = [[w, d - cut], [w - cut, d], [cut - w, d], [-w, d - cut], [-w, cut - d], [cut - w, -d], [w - cut, -d], [w, cut - d]] as const;
  const at = (k: number, i: number) => {
    const [y, share] = sections[k]!, [px, pz] = plan[i % 8]!;
    return [x + px * share, y + (k === sections.length - 1 ? px * lean : 0), pz * share] as const;
  };
  const points: number[] = [];
  const last = sections.length - 1;
  for (let i = 0; i < 8; i++) {
    for (let k = 0; k < last; k++) points.push(...at(k, i), ...at(k + 1, i), ...at(k + 1, i + 1), ...at(k, i), ...at(k + 1, i + 1), ...at(k, i + 1));
    if (i && i < 7) points.push(...at(last, 0), ...at(last, i + 1), ...at(last, i), ...at(0, 0), ...at(0, i), ...at(0, i + 1));
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(points, 3));
  g.computeVertexNormals();
  return g;
}

function monolith(index: number, light: MeshBasicMaterial, shared: Shared) {
  const stone = new Group();
  // Three steps under it, and a root that tapers away below them, for where it hangs in the open air.
  const blocks = [
    shaft(0, 11.6, 6.4, [[-16.5, 0.16], [-13.6, 0.5], [-11.2, 0.9], [-10.7, 1], [-9, 0.985]]),
    shaft(0, 10.4, 5.4, [[-9, 1], [-7.6, 0.98]]),
    shaft(0, 9.4, 4.8, [[-7.6, 1], [-6, 0.96]]),
  ];
  const lines = [new BoxGeometry(10.3, 0.1, 5.3).translate(0, -8.94, 0)];
  PROFILES[index]!.forEach((height, i) => {
    const x = (i - 2) * 1.6, deep = 4 - Math.abs(i - 2) * 0.65, top = height - 6;
    blocks.push(shaft(x, 1.5, deep, [[-6.1, 1], [-5.2, 0.92], [top - 1.6, 0.84], [top, 0.62]], Math.sign(2 - i) * 0.55));
    if (height > 7) {
      lines.push(new BoxGeometry(0.06, height - 6.6, deep * 0.9).translate(x, height / 2 - 4.7, 0));
      lines.push(new BoxGeometry(0.3, 0.3, deep * 0.87).rotateZ(Math.PI / 4).translate(x, height - 7.7, 0));
    }
    for (let k = 0; k <= index; k++) {
      lines.push(new BoxGeometry(0.28 + ((k * 3 + i) % 5) * 0.17, 0.07, deep * 0.925).translate(x, -4.8 + k * 0.46, 0));
    }
  });
  const carved = new ShaderMaterial({
    uniforms: { ...shared, uLit: { value: light.color }, uStone: { value: new Color(...STONES[index]!) } },
    vertexShader: `
      varying vec3 vN, vP, vW;
      void main(){
        vN = mat3(modelMatrix) * normal;
        vP = position;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `${AIR}
      uniform vec3 uLit, uStone;
      varying vec3 vN, vP, vW;
      void main(){
        vec3 n = normalize(vN), v = normalize(cameraPosition - vW), an = abs(n);
        vec2 q = an.y > 0.7 ? vP.xz : vec2(vP.x + vP.z, vP.y);
        float px = max(fwidth(q.x), fwidth(q.y));
        // Courses of cut stone, each block its own shade, their joints worn open.
        float row = floor(q.y / 1.7), along = q.x / 3.1 + hash12(vec2(row, 3.0));
        vec2 e = min(fract(vec2(along, q.y / 1.7)), 1.0 - fract(vec2(along, q.y / 1.7))) * vec2(3.1, 1.7);
        float joint = 1.0 - smoothstep(0.012, 0.04 + px, min(e.x, e.y));
        float block = hash12(vec2(floor(along), row));
        float grain = noiseAt(q * 3.1, px * 3.1) * 0.5 + noiseAt(q * 11.0, px * 11.0) * 0.5, broad = noiseAt(q * 0.55 + 3.0, px * 0.55);
        float runs = noiseAt(vec2(q.x * 2.6, q.y * 0.16), px * 2.6);
        vec3 albedo = uStone * (0.72 + 0.16 * block + 0.5 * (grain - 0.5) + 0.5 * (broad - 0.5));
        albedo *= mix(1.0, 0.5, smoothstep(0.5, 0.78, runs) * (1.0 - an.y)) * mix(1.0, 0.6, joint * (1.0 - smoothstep(0.03, 0.3, px)));
        // Its arrises are rubbed pale, and dust lies on what faces up.
        albedo = mix(albedo, uStone * 1.35, 0.4 * smoothstep(0.25, 0.45, min(max(an.x, an.z), 1.0) * min(an.x, an.z)) * smoothstep(0.3, 0.6, grain) + 0.4 * smoothstep(0.5, 0.9, n.y));
        vec3 bumped = normalize(n + 0.22 * vec3(grain - 0.5, broad - 0.5, runs - 0.5));
        // Between the fins the sky hardly reaches.
        float open = mix(0.45, 1.0, smoothstep(1.3, 2.1, abs(vP.z) + 0.35 * abs(vP.x))) * mix(0.55, 1.0, smoothstep(-6.4, -2.0, vP.y) + step(vP.y, -6.0));
        vec3 light = uSunCol * max(dot(bumped, uSunDir), 0.0) + mix(uGround, uAmb, 0.5 + 0.5 * bumped.y) * 0.95 * open + lampOn(vW, n);
        vec3 c = albedo * light;
        // The grain of the stone holds a little of the sun, and the edge of it the sky.
        vec3 h = normalize(uSunDir + v);
        c += uSunCol * 0.05 * pow(max(dot(bumped, h), 0.0), 26.0) * step(0.0, dot(n, uSunDir)) + uAmb * 0.35 * pow(1.0 - max(dot(n, v), 0.0), 4.0) * open;
        // The inlay lights the stone beside it.
        float side = abs(fract(vP.x / 1.6 + 0.5) - 0.5) * 1.6;
        c += albedo * uLit * 0.16 * (exp(-side * 5.0) * smoothstep(-6.0, -4.5, vP.y) * (1.0 - an.y) + exp(-abs(vP.y + 8.94) * 3.2));
        gl_FragColor = vec4(hazeTo(c, cameraPosition, vW), 1.0);
      }`,
  });
  stone.add(new Mesh(mergeGeometries(blocks), carved), new Mesh(mergeGeometries(lines), light));
  const seal = new Mesh(new OctahedronGeometry(1.14), light);
  seal.scale.y = 1.8;
  const dial = new Mesh(new TorusGeometry(2.6, 0.07, 6, 72), light);
  dial.add(seal, new Mesh(new TorusGeometry(2.15, 0.03, 5, 60), light));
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

export function landmarks(parent: Group, run: Resonance, index: number, tint: string, shared: Shared) {
  const { trail } = run;
  const hue = new Color(tint);
  const light = new MeshBasicMaterial();
  const { stone, dial, seal, wave } = monolith(index, light, shared);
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
