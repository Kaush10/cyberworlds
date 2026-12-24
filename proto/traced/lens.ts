import {
  BoxGeometry,
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  type Material,
  Matrix4,
  Mesh,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from 'three';
import { AIR, NOISE, shared } from './materials';

/**
 * The lens of the Glass Meridian and its glass: what the stage imports. Everything here is built in the ring's own
 * frame (the lens plane z = 0, y up the ring from the axle at sea level, the centre at y = cz) and rides the ring.
 */

export const rand = (seed: number) => {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
};

/**
 * Glass of the lens: a blade 28 m deep in a 1.6 m black frame, 31.2 m in all. Through it the far sky stands enlarged: a black disc with a few
 * stars left at its edge. Each blade sits at its own wrong angle, so its strip of the field is shifted and the strips
 * do not join; each throws the low sun its own way. Per instance: (angle, seed, length).
 */
export function glassMaterial(cy: number, rIn: number): ShaderMaterial {
  return new ShaderMaterial({
    side: DoubleSide,
    transparent: true,
    depthWrite: true,
    uniforms: { ...shared, uCy: { value: cy }, uRin: { value: rIn }, uWet: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute vec3 aSlat;
      varying vec3 vWorld;
      varying vec3 vNormal;
      varying vec2 vUv;
      varying vec3 vSlat;
      void main() {
        vUv = uv;
        vSlat = aSlat;
        mat4 m = modelMatrix * instanceMatrix;
        vNormal = normalize(mat3(m) * normal);
        vec4 w = m * vec4(position, 1.0);
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uCy;
      uniform float uRin;
      uniform float uWet; // 1 as the ring lies now, 0 once it stands and the rain has run out
      uniform float uExposure;
      uniform vec3 uSunColor;
      varying vec3 vWorld;
      varying vec3 vNormal;
      varying vec2 vUv;
      varying vec3 vSlat;
      ${AIR}
      ${NOISE}
      void main() {
        vec3 v = normalize(vWorld - cameraPosition);
        vec3 n = normalize(vNormal);
        float ang = vSlat.x, seed = vSlat.y, len = vSlat.z;
        vec2 e = vec2(min(vUv.x, 1.0 - vUv.x) * len, min(vUv.y, 1.0 - vUv.y) * 31.2);
        float edge = min(e.x, e.y);
        float frame = 1.0 - smoothstep(1.5, 1.6 + fwidth(edge), edge);
        // the far sky held in the glass, enlarged and seen deep inside it; each blade's wrong angle shifts its strip,
        // nearer layers more than farther ones, so the strips do not quite join and the field has depth
        vec2 sd0 = v.xy / max(abs(v.z), 0.08);
        vec2 jog = vec2((seed - 0.5) * 0.03, ang * 2.6);
        // one river of light across the whole lens: dust and crowded small stars, cut by dark lanes. It lies across
        // the lens itself and slides a little with the view, so every view through the lens holds it
        vec2 lp = vec2(vWorld.x, vWorld.y - uCy) / uRin;
        vec2 sr = lp * 0.55 + sd0 * 0.2 + jog;
        float across = dot(sr, vec2(0.62, 0.78)) - 0.03;
        float alongR = dot(sr, vec2(0.78, -0.62));
        float river = exp(-across * across / 0.007);
        float dust = fbm(sr * 7.0 + 11.0);
        float lanes = smoothstep(0.48, 0.72, fbm(vec2(alongR * 5.0, across * 26.0) + 4.0));
        vec3 field = vec3(0.028, 0.062, 0.036) * (0.55 + 0.9 * noise(sr * 9.0));
        field += vec3(0.62, 0.47, 0.28) * river * (0.08 + 2.2 * dust * dust * dust) * (1.0 - 0.9 * lanes);
        for (int i = 0; i < 4; i++) {
          float fi = float(i);
          float sc = 80.0 * pow(2.15, fi);
          vec2 g = (sd0 + jog * (1.0 + 0.35 * (3.0 - fi))) * sc;
          vec2 c = floor(g);
          float dens = (0.045 + 0.30 * river * (1.0 - 0.7 * lanes)) * (i == 0 ? 0.3 : 1.0);
          float star = step(1.0 - dens, hash(c + fi * 17.0)) * pow(hash(c + 7.0 + fi), 3.0);
          vec2 o = vec2(hash(c + 3.1), hash(c + 5.7)) - 0.5;
          float px = max(length(fwidth(g)), 1e-4);
          float rad = max(0.18, px * 0.7);
          star *= smoothstep(rad, 0.0, length(fract(g) - 0.5 - o * 0.6)) * min(1.0, (0.18 * 0.18) / (rad * rad));
          field += mix(vec3(1.0, 0.80, 0.55), vec3(0.8, 0.92, 1.0), hash(c + 9.3) * (1.0 - 0.7 * river)) * star * (i == 0 ? 21.0 : i == 1 ? 11.0 : i == 2 ? 6.0 : 3.6);
        }
        // the sun behind the glass: a deep green, brightest toward the sun, a little more or less per blade
        float c = max(dot(v, uSunDir), 0.0);
        float broad = c * c * c, tight = pow(c, 24.0);
        float pass = (0.7 + 0.6 * seed) * (1.0 - 4.0 * abs(ang));
        vec3 glow = (vec3(0.010, 0.036, 0.022) * (0.1 + 1.3 * broad) + vec3(0.30, 0.50, 0.38) * tight) * pass;
        // a bright thin line where each blade's long side catches the sun; spread over the pixel when it is far,
        // so it dims to a faint grain instead of flickering into bars
        float pw = max(fwidth(e.y), 1e-3);
        float lw = max(0.28, pw);
        float lip = exp(-max(e.y - 1.6, 0.0) / lw) * min(1.0, 0.28 / pw) * (1.0 - frame);
        glow += vec3(0.70, 0.95, 0.78) * lip * 3.0 * pow(c, 8.0) * pass;
        // a blade at a wrong angle throws the sun back as one glint: the sun's own disc, a spot as tall as the blade,
        // hot at its heart and dying away along the blade within a few tens of metres; a long faint tail behind it
        float ca = cos(ang * 9.0), sa = sin(ang * 9.0);
        vec3 s1 = vec3(uSunDir.x, uSunDir.y * ca - uSunDir.z * sa, uSunDir.y * sa + uSunDir.z * ca);
        float cb = cos((seed - 0.5) * 2.2), sb = sin((seed - 0.5) * 2.2);
        vec3 s2 = vec3(s1.x * cb + s1.z * sb, s1.y, -s1.x * sb + s1.z * cb);
        float spec = pow(max(dot(v, s2), 0.0), 220.0);
        float along = abs(vUv.x - (0.12 + 0.76 * fract(seed * 7.13))) * len;
        float across2 = (vUv.y - 0.5) * 31.2;
        float spot = exp(-(along * along) / (60.0 + 240.0 * seed) - across2 * across2 / 90.0);
        float flash = spec * (0.7 * spot + 0.10 * exp(-along / 45.0));
        vec3 col = field + glow + mix(uSunColor, vec3(1.0), 0.45) * flash;
        // the faces give back only a little of the sky, more at a slant: the lens stays the darkest thing against it
        float F = pow(1.0 - abs(dot(n, v)), 4.0) * 0.26 + 0.003 + 0.010 * smoothstep(0.02, 0.075, abs(ang));
        // upward it holds the photographed sky (blades seen from below by the tear catch the sunset and go gold); downward, the dark sea, which gives back a little of the same sky
        vec3 r = reflect(v, n);
        vec3 held = r.y > 0.0 ? min(skyAt(r), vec3(v.y < 0.0 ? 2.0 : 6.0)) : skyAt(vec3(r.x, -r.y, r.z)) * 0.08;
        col = mix(col, held * vec3(0.55, 0.8, 0.7), min(F, 1.0));
        col = mix(col, vec3(0.012), frame);
        // ages of rain. The blade slopes, so water lies against the frame along its lower edge, widest where the blade
        // sags, and moss lines the wet corners. From above the water is level and gives back the sky; from below it is a
        // clouded band with a pale rim where it ends. The water runs out when the ring stands; the moss stays
        {
          vec3 up = n.y < 0.0 ? -n : n;
          float along = vUv.x * len, off = vUv.y * 31.2 - 1.6, soft = max(fwidth(off), 0.05);
          float sag = smoothstep(0.35, 0.75, noise(vec2(along * 0.012, seed * 37.0)));
          float reach = sag * (3.0 + 4.0 * seed) * uWet + 0.25 * (noise(vec2(along * 0.4, seed * 91.0)) - 0.5);
          float pool = (1.0 - smoothstep(reach - soft, reach + soft, off)) * step(0.0, off) * smoothstep(0.1, 0.6, reach);
          float grow = fbm(vec2(along * 0.06, seed * 53.0 + off * 0.12));
          float fringe = (0.3 + 5.5 * smoothstep(0.42, 0.75, grow)) * (0.35 + 0.65 * sag);
          float ragged = off - fringe * (0.45 + 1.1 * noise(vec2(along * 0.9, off * 0.9)));
          float moss = (1.0 - smoothstep(-soft, soft, ragged)) * step(0.0, off) * smoothstep(0.40, 0.55, grow);
          if (dot(up, v) < 0.0) {
            vec3 sky = min(skyAt(reflect(v, vec3(0.0, 1.0, 0.0))), vec3(2.4)); // never a second sun
            col = mix(col, sky * (0.03 + 0.97 * pow(1.0 - abs(v.y), 5.0)) + vec3(0.010, 0.016, 0.010), pool);
            col = mix(col, vec3(0.075, 0.095, 0.030) * (0.7 + uSunColor * 5.0 * max(dot(up, uSunDir), 0.0)), moss * 0.9);
          } else {
            float rim = exp(-abs(off - reach) / max(0.22, soft)) * min(1.0, 0.22 / soft) * smoothstep(0.1, 0.6, reach);
            col = mix(col, col * 0.35 + vec3(0.012, 0.022, 0.012), pool) + vec3(0.10, 0.20, 0.13) * rim;
            col = mix(col, vec3(0.016, 0.022, 0.008), moss * 0.85);
          }
        }
        // the lower long edge of every blade glows a thin green: it draws the great plane of glass in perspective.
        // Spread over the pixel when far, so it thins to a faint line instead of breaking up.
        float ew = max(fwidth(e.y), 1e-3);
        float lower = step(vUv.y, 0.5) * (1.0 - smoothstep(0.0, max(1.6, ew * 1.5), e.y)) * min(1.0, 1.6 / ew) * step(1.6, e.x);
        col += vec3(0.34, 1.0, 0.52) * lower * (1.1 + 0.9 * pow(1.0 - abs(dot(n, v)), 2.0));
        col *= uExposure;
        col = air(col, vWorld);
        gl_FragColor = vec4(col, mix(0.99, 1.0, frame));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

export interface Lens {
  /** whole blades */
  slats: InstancedMesh;
  /** blades snapped at the wound's edge: jagged at the broken end, some hanging from their last shoe */
  broken: InstancedMesh;
  mullions: InstancedMesh;
  shoes: InstancedMesh;
  count: number;
}

/** What ring.py writes about the lens: its rows, and on each row where the whole glass ends going east (the tear). */
export interface LensPlan {
  cz: number;
  rIn: number;
  lens: { row0: number; row: number; snap: number; tear: (number | null)[] };
}

/**
 * The lens: blades 300 x 28 m in a 1.6 m frame, one row every 32 m up the ring, in bays between vertical mullions every
 * 300 m (the central spine 14 wide); below the sea the mullions run on unglazed. The tear is a long gash open at the
 * east rim, narrowing west to a ragged point: on each row the glass ends broken at its own length, so both edges are
 * saw-toothed, and a few of the broken blades hang from their last shoe. The mullions stand bare through it; M+1,200
 * is snapped. `tilt` (radians about x) is only for the hanging blades, which hang toward the sea.
 */
export function lens(ring: LensPlan, glass: ShaderMaterial, metal: Material, tilt: number): Lens {
  const r = rand(11);
  const clipR = ring.rIn - 3;
  const mullX = [-1200, -900, -600, -300, 0, 300, 600, 900, 1200];
  const { row0, row, snap, tear } = ring.lens;
  const halfW = (x: number) => (x === 0 ? 7 : 3);
  const slat: { x: number; y: number; len: number; ang: number; seed: number }[] = [];
  const broken: { hinge: number; y: number; len: number; dir: number; ang: number; seed: number; hang: number }[] = [];
  const shoe: [number, number][] = [];
  tear.forEach((end, k) => {
    const y = row0 + row * k;
    const w = Math.sqrt(Math.max(clipR * clipR - (y - ring.cz) ** 2, 0));
    const cuts: [number, number][] = [[-w, 0]];
    for (const m of mullX) if (Math.abs(m) < w - 10 && !(m === 1200 && y > snap)) cuts.push([m, halfW(m)]);
    cuts.push([w, 0]);
    for (let c = 0; c + 1 < cuts.length; c++) {
      const a = cuts[c]![0] + cuts[c]![1];
      const b = cuts[c + 1]![0] - cuts[c + 1]![1];
      if (b - a < 30) continue;
      if (end === null || b <= end) {
        slat.push({ x: (a + b) / 2, y, len: b - a, ang: (r() - 0.5) * 0.16, seed: r() });
        shoe.push([a + 2, y], [b - 2, y]);
      } else if (end - a > 24) {
        // the last blade on the row, snapped where the tear took the rest; now and then it hangs from its shoe
        broken.push({ hinge: a, y, len: end - a, dir: 1, ang: (r() - 0.5) * 0.16, seed: r(), hang: r() < 0.14 ? 0.35 + r() * 0.9 : 0 });
        shoe.push([a + 2, y]);
      }
    }
  });
  const box = new BoxGeometry(1, 32, 0.4) /* frames touch, row to row: no sky leaks between */;
  const slats = new InstancedMesh(box, glass, slat.length);
  const attr = new Float32Array(slat.length * 3);
  const m = new Matrix4();
  const q = new Quaternion();
  const X = new Vector3(1, 0, 0);
  slat.forEach((s, i) => {
    q.setFromAxisAngle(X, s.ang);
    m.compose(new Vector3(s.x, s.y, 0), q, new Vector3(s.len, 1, 1));
    slats.setMatrixAt(i, m);
    attr.set([s.ang, s.seed, s.len], i * 3);
  });
  slats.geometry.setAttribute('aSlat', new InstancedBufferAttribute(attr, 3));
  slats.frustumCulled = false;
  slats.renderOrder = 5;

  // down, in the ring's frame: a hanging blade swings from its hinge toward it
  const down = new Vector3(0, -Math.cos(tilt), Math.sin(tilt));
  const brokenMesh = new InstancedMesh(brokenBlade(), glass, broken.length);
  const battr = new Float32Array(broken.length * 3);
  broken.forEach((s, i) => {
    const along = new Vector3(s.dir, 0, 0);
    const swing = new Quaternion();
    if (s.hang > 0) {
      const to = along.clone().multiplyScalar(Math.cos(s.hang)).addScaledVector(down, Math.sin(s.hang)).normalize();
      swing.setFromUnitVectors(along, to);
    }
    q.setFromAxisAngle(X, s.ang).premultiply(swing);
    // the broken end lies at local +x: mirrored for blades whose hinge is on their east
    const centre = new Vector3(s.len / 2, 0, 0).multiplyScalar(s.dir).applyQuaternion(swing).add(new Vector3(s.hinge + 2 * s.dir, s.y, 0));
    m.compose(centre, q, new Vector3(s.len * s.dir, 1, 1));
    brokenMesh.setMatrixAt(i, m);
    battr.set([s.ang, s.seed, s.len], i * 3);
  });
  brokenMesh.geometry.setAttribute('aSlat', new InstancedBufferAttribute(battr, 3));
  brokenMesh.frustumCulled = false;
  brokenMesh.renderOrder = 5;

  const mull = mullX.map((x) => {
    const h = Math.sqrt(ring.rIn * ring.rIn - x * x);
    return { x, w: halfW(x) * 2, d: x === 0 ? 10 : 6, y0: Math.max(-60, ring.cz - h), y1: x === 1200 ? snap : ring.cz + h };
  });
  const mullions = new InstancedMesh(new BoxGeometry(1, 1, 1), metal, mull.length + 1);
  mull.forEach((u, i) => {
    m.compose(new Vector3(u.x, (u.y0 + u.y1) / 2, 0), new Quaternion(), new Vector3(u.w, u.y1 - u.y0, u.d));
    mullions.setMatrixAt(i, m);
  });
  // the snapped top of M+1,200, bent over where it broke
  q.setFromAxisAngle(new Vector3(0.3, 0, 1).normalize(), -0.5);
  m.compose(new Vector3(1200 + 6, snap + 15, 2), q, new Vector3(6, 34, 6));
  mullions.setMatrixAt(mull.length, m);
  mullions.frustumCulled = false;

  const shoes = new InstancedMesh(new BoxGeometry(4, 5, 6), metal, shoe.length);
  shoe.forEach(([x, y], i) => {
    m.makeTranslation(x, y, 0);
    shoes.setMatrixAt(i, m);
  });
  shoes.frustumCulled = false;
  return { slats, broken: brokenMesh, mullions, shoes, count: slat.length + broken.length };
}

/**
 * A blade snapped short: unit length along x (from -0.5 to 0.5), 31.2 across, its +x end broken in a jagged line.
 * Its UVs run like a whole blade's, so the glass shader draws the frame on the three whole sides and none on the
 * break. Scaled along x to the length left.
 */
function brokenBlade(): BufferGeometry {
  const W = 31.2, t = 0.2;
  const r = rand(31);
  const outline: [number, number][] = [[-0.5, -W / 2]];
  const jags = 11;
  for (let k = 0; k <= jags; k++) {
    const y = -W / 2 + (W * k) / jags;
    outline.push([0.5 - (k % 2 ? 0.04 + r() * 0.12 : r() * 0.04) - (k === 0 || k === jags ? 0.06 : 0), y]);
  }
  outline.push([-0.5, W / 2]);
  return plate(outline, t, (x, y) => [x + 0.5, (y + W / 2) / W]);
}

/** A flat plate of thickness 2t from a closed outline, fanned from a point inside, with its edges. */
function plate(outline: [number, number][], t: number, uvOf: (x: number, y: number) => [number, number]): BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [];
  const put = (x: number, y: number, z: number, nx: number, ny: number, nz: number) => {
    pos.push(x, y, z);
    nor.push(nx, ny, nz);
    uv.push(...uvOf(x, y));
  };
  const cx = outline.reduce((s, p) => s + p[0], 0) / outline.length * 0.5 - 0.25 * Math.abs(outline[0]![0]);
  for (const sz of [1, -1]) {
    for (let i = 0; i < outline.length; i++) {
      const [x0, y0] = outline[i]!, [x1, y1] = outline[(i + 1) % outline.length]!;
      const tri: [number, number][] = sz > 0 ? [[cx, 0], [x0, y0], [x1, y1]] : [[cx, 0], [x1, y1], [x0, y0]];
      for (const [x, y] of tri) put(x, y, sz * t, 0, 0, sz);
    }
  }
  for (let i = 0; i < outline.length; i++) {
    const [x0, y0] = outline[i]!, [x1, y1] = outline[(i + 1) % outline.length]!;
    const nx = y0 - y1, ny = x1 - x0, nl = Math.hypot(nx, ny) || 1;
    for (const [x, y, z] of [[x0, y0, -t], [x1, y1, -t], [x1, y1, t], [x0, y0, -t], [x1, y1, t], [x0, y0, t]] as [number, number, number][]) put(x, y, z, -nx / nl, -ny / nl, 0);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  return g;
}

/** A fallen blade segment, 60 x 31.2, one end snapped off in a jagged line. */
function shardGeometry(): BufferGeometry {
  const L = 60, W = 31.2;
  const r = rand(23);
  const outline: [number, number][] = [[-L / 2, -W / 2]];
  const jags = 9;
  for (let k = 0; k <= jags; k++) {
    const y = -W / 2 + (W * k) / jags;
    outline.push([L / 2 - 2 - (k % 2 ? 4 + r() * 10 : r() * 4) - (k === 0 || k === jags ? 6 : 0), y]);
  }
  outline.push([-L / 2, W / 2]);
  return plate(outline, 0.2, (x, y) => [(x + L / 2) / L, (y + W / 2) / W]);
}

/**
 * The Shards: what fell from the tear, lying under it in the shallows (x 0 to 1,330, 460 to 1,090 north). A few
 * still stand on edge, leaning; more lean half under the sea; the rest lie just below it with an edge or a corner
 * breaking the surface. In world space.
 */
export function shards(glass: ShaderMaterial): InstancedMesh {
  const r = rand(5);
  const N = 48;
  const mesh = new InstancedMesh(shardGeometry(), glass, N);
  const attr = new Float32Array(N * 3);
  const m = new Matrix4();
  const Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
  for (let i = 0; i < N; i++) {
    const x = r() * 1330;
    const z = -(460 + r() * 630);
    const yaw = r() * Math.PI * 2;
    const kind = i < 7 ? 0 : i < 22 ? 1 : 2;
    const lean = kind === 0 ? 0.12 + r() * 0.25 : kind === 1 ? 0.55 + r() * 0.6 : 1.3 + r() * 0.2;
    const roll = (r() - 0.5) * (kind === 2 ? 0.12 : 0.5);
    const y = kind === 0 ? 15.6 * Math.cos(lean) - 5 - r() * 3 : kind === 1 ? -3 + r() * 6 : -1.2 + r() * 1.0;
    const q = new Quaternion().setFromAxisAngle(Y, yaw).multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), lean)).multiply(new Quaternion().setFromAxisAngle(Z, roll));
    m.compose(new Vector3(x, y, z), q, new Vector3(r() < 0.5 ? 1 : -1, 1, 1));
    mesh.setMatrixAt(i, m);
    attr.set([(r() - 0.5) * 0.3, r(), 60], i * 3);
  }
  mesh.geometry.setAttribute('aSlat', new InstancedBufferAttribute(attr, 3));
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  return mesh;
}

/**
 * The still lake by the crown. As the ring leans, the rim's upper face slopes down to its inner edge, where a gutter
 * wall stands; rain has filled the corner. The wall follows the ring's curve down to both sides and the water is
 * level, so the lake is a long thin crescent, widest at the crown. In the ring's frame, level for this one `tilt`;
 * near upright there is nothing to hold it and `water` has no triangles.
 */
export function gutterLake(ring: { cz: number; rIn: number; half: number }, wall: Material, tilt: number): Group {
  const WALL = 9; // how far the gutter wall stands proud of the rim's face
  const BRIM = 1.2;
  const cos = Math.cos(tilt);
  const sin = -Math.sin(tilt);
  const R = ring.rIn + 24; // where the last of the rim's inner steps meets its upper face
  const edge = (x: number) => ring.cz + Math.sqrt(R * R - x * x);
  const depth = WALL * sin - BRIM;
  const group = new Group();

  const N = 48;
  const reach = depth > 0 ? Math.sqrt((2 * R * depth) / cos) : 0;
  const water: number[] = [];
  const stone: number[] = [];
  const quad = (to: number[], a: number[], b: number[], c: number[], d: number[]) => to.push(...a, ...b, ...c, ...a, ...c, ...d);
  const shore = (i: number): [number[], number[]] => {
    const x = (i / N) * 2 * reach - reach;
    const y = edge(x);
    const deep = Math.max(depth - (edge(0) - y) * cos, 0); // water standing over the edge here, plumb
    const up = deep / cos; // how far up the sloping face it reaches
    return [
      [x, y, ring.half + deep / sin],
      [x * (1 + up / R), y + up, ring.half + 0.05],
    ];
  };
  if (reach > 0) for (let i = 0; i < N; i++) quad(water, shore(i)[0], shore(i + 1)[0], shore(i + 1)[1], shore(i)[1]);
  const LONG = 230;
  for (let i = 0; i < N; i++) {
    const x0 = (i / N) * 2 * LONG - LONG;
    const x1 = ((i + 1) / N) * 2 * LONG - LONG;
    const [y0, y1, z0, z1] = [edge(x0), edge(x1), ring.half - 20, ring.half + WALL];
    quad(stone, [x0, y0 - 2.5, z0], [x1, y1 - 2.5, z0], [x1, y1 - 2.5, z1], [x0, y0 - 2.5, z1]);
    quad(stone, [x0, y0 - 2.5, z1], [x1, y1 - 2.5, z1], [x1, y1, z1], [x0, y0, z1]);
    quad(stone, [x0, y0, z1], [x1, y1, z1], [x1, y1, z0], [x0, y0, z0]);
  }
  const mesh = (at: number[], material: Material) => {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(at, 3));
    g.computeVertexNormals();
    return new Mesh(g, material);
  };
  group.add(mesh(stone, wall));
  if (water.length) group.add(mesh(water, stillWater()));
  return group;
}

/** Level water out of the wind: the sky, upside down, over a dark bed. */
function stillWater(): ShaderMaterial {
  return new ShaderMaterial({
    side: DoubleSide,
    uniforms: { ...shared },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vWorld;
      ${AIR}
      void main() {
        vec3 v = normalize(vWorld - cameraPosition);
        float F = 0.02 + 0.98 * pow(1.0 - abs(v.y), 5.0);
        vec3 col = mix(vec3(0.020, 0.030, 0.018), skyAt(reflect(v, vec3(0.0, 1.0, 0.0))), F);
        gl_FragColor = vec4(air(col, vWorld), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}
