import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  type Color,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  PlaneGeometry,
  Points,
  Quaternion,
  Shape,
  SphereGeometry,
  Sphere,
  Vector3,
  type Material,
} from 'three';
import type { Waypoint } from './craft';
import { lampMaterial, lensMaterial, solidMaterial, type Shared } from './surface';
import type { AirSettings, RGB } from './worlds';

/**
 * Grey stand-ins at true size, built from a few instanced modules. Hatches 4 m tall are the measure on each.
 * Materials are deliberately plain: another maker owns the light of structures.
 */
export interface Standin {
  group: Group;
  /** What casts the static sun shadow. */
  casters: Group;
  bounds: Sphere;
  /** What the craft follows: a run with speeds, or a closed loop. */
  route: Waypoint[];
  /** Called every frame with world time. */
  update(t: number): void;
  /** World VI: the centre of the sphere that hides the sun. */
  eclipse?: { center: Vector3; radius: number };
}

const GREY: RGB = [0.42, 0.42, 0.41];
const DARK: RGB = [0.1, 0.1, 0.1];
const BOX = new BoxGeometry(1, 1, 1);
const _q = new Quaternion();

let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

class Kit {
  readonly group = new Group();
  readonly casters = new Group();
  private lampPos: number[] = [];
  private lampCol: number[] = [];
  private lampSize: number[] = [];

  constructor(
    readonly shared: Shared,
    private air: AirSettings,
  ) {
    this.group.add(this.casters);
  }

  /** One instanced mesh from a list of matrices. */
  instances(matrices: Matrix4[], albedo: RGB = GREY, geometry: BufferGeometry = BOX, cast = true, colors?: Color[]): InstancedMesh {
    const mesh = new InstancedMesh(geometry, solidMaterial(this.shared, albedo), matrices.length);
    matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
    if (colors) colors.forEach((c, i) => mesh.setColorAt(i, c));
    mesh.frustumCulled = false;
    (cast ? this.casters : this.group).add(mesh);
    return mesh;
  }

  mesh(geometry: BufferGeometry, material: Material, cast = true): Mesh {
    const mesh = new Mesh(geometry, material);
    mesh.frustumCulled = false;
    (cast ? this.casters : this.group).add(mesh);
    return mesh;
  }

  lamp(p: Vector3, brightness = 1, size = 2.5, color: RGB = this.air.lamp) {
    this.lampPos.push(p.x, p.y, p.z);
    this.lampCol.push(color[0] * brightness, color[1] * brightness, color[2] * brightness);
    this.lampSize.push(size);
  }

  /** The bed under the water, and the sunken things lying on it. */
  bed() {
    if (this.air.water.floor !== 'water') return;
    const g = new PlaneGeometry(60000, 60000, 1, 1).rotateX(-Math.PI / 2);
    const m = solidMaterial(this.shared, this.air.water.bed, { bed: true });
    this.mesh(g, m, false).position.y = -this.air.water.depth;
  }

  finishLamps() {
    if (!this.lampPos.length) return;
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.lampPos), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(this.lampCol), 3));
    g.setAttribute('size', new BufferAttribute(new Float32Array(this.lampSize), 1));
    const points = new Points(g, lampMaterial(this.shared));
    points.frustumCulled = false;
    points.renderOrder = 10;
    this.group.add(points);
  }
}

/** A box placed by centre, size and a basis. */
const boxAt = (c: Vector3, size: Vector3, x = new Vector3(1, 0, 0), y = new Vector3(0, 1, 0), z = new Vector3(0, 0, 1)) => {
  const m = new Matrix4().makeBasis(x, y, z);
  m.scale(size);
  m.setPosition(c);
  return m;
};

/** Hatches 4 m tall set into a face: the measure a player reads the size by. */
function hatchesAlong(out: Matrix4[], from: Vector3, step: Vector3, count: number, normal: Vector3, every = 1) {
  const side = new Vector3().crossVectors(new Vector3(0, 1, 0), normal).normalize();
  for (let i = 0; i < count; i++) {
    if (i % every) continue;
    const c = from.clone().addScaledVector(step, i).addScaledVector(normal, 0.25);
    out.push(boxAt(c.setY(c.y + 2), new Vector3(2.6, 4, 0.8), side, new Vector3(0, 1, 0), normal));
  }
}

/** Modules round a circle in a vertical plane through the origin, the plane normal along `axis`. */
function ringModules(out: Matrix4[], center: Vector3, radius: number, axis: 'x' | 'z', segments: number, radial: number, depth: number, keep: (a: number, p: Vector3) => boolean, from = 0, to = Math.PI * 2) {
  const len = ((to - from) * radius) / segments;
  for (let i = 0; i < segments; i++) {
    const a = from + ((i + 0.5) / segments) * (to - from);
    const r = axis === 'x' ? new Vector3(0, Math.cos(a), Math.sin(a)) : new Vector3(Math.sin(a), Math.cos(a), 0);
    const t = axis === 'x' ? new Vector3(0, -Math.sin(a), Math.cos(a)) : new Vector3(Math.cos(a), -Math.sin(a), 0);
    const n = axis === 'x' ? new Vector3(1, 0, 0) : new Vector3(0, 0, 1);
    const p = center.clone().addScaledVector(r, radius);
    if (!keep(a, p)) continue;
    out.push(boxAt(p, new Vector3(depth, radial, len * 1.04), n, r, t));
  }
}

// ---------------------------------------------------------------- World I: the ring, 3 km, on edge in a shallow sea
function ring(k: Kit): Partial<Standin> {
  const C = new Vector3(0, 480, 0);
  const R = 1500;
  /** A point of the ring's mid-line at angle a (0 at the top), its outward radial and its tangent. */
  const at = (a: number, r = R) => ({
    p: new Vector3(0, C.y + Math.cos(a) * r, Math.sin(a) * r),
    n: new Vector3(0, Math.cos(a), Math.sin(a)),
    t: new Vector3(0, -Math.sin(a), Math.cos(a)),
  });
  const body: Matrix4[] = [];
  ringModules(body, C, R, 'x', 160, 95, 150, (_a, p) => p.y > -60);
  k.instances(body, [0.1, 0.106, 0.118]);
  const lips: Matrix4[] = [];
  for (const side of [-1, 1]) ringModules(lips, C.clone().setX(side * 62), R - 58, 'x', 160, 22, 28, (_a, p) => p.y > -40);
  ringModules(lips, C, R + 60, 'x', 80, 26, 90, (a, p) => p.y > -40 && Math.floor(a * 9) % 3 !== 0);
  k.instances(lips, [0.095, 0.1, 0.105]);
  // The feet: where the ring enters the sea it swells into a smooth flared base, wider than the ring is thick, and
  // curved buttresses lean against both faces, each smaller than the one below it.
  const flare = new CylinderGeometry(0.5, 1, 1, 4, 1).rotateY(Math.PI / 4);
  const foot: Matrix4[] = [];
  const fins: Matrix4[] = [];
  const doors: Matrix4[] = [];
  const water = Math.acos(-C.y / R);
  const profile = new Shape();
  profile.moveTo(0, 0);
  profile.lineTo(1, 0);
  profile.quadraticCurveTo(0.95, 0.95, 0, 1);
  profile.lineTo(0, 0);
  const finGeo = new ExtrudeGeometry(profile, { depth: 1, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -0.5);
  for (const side of [-1, 1]) {
    const a0 = side > 0 ? water : 2 * Math.PI - water;
    const { p: base, t: up } = at(a0);
    const lean = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), up.clone().multiplyScalar(-side).setY(Math.abs(up.y)).normalize());
    for (const [y0, h, w, d] of [[0, 200, 420, 260], [185, 160, 250, 190]] as const) {
      const c = base.clone().add(new Vector3(0, y0 + h / 2, 0).applyQuaternion(lean));
      foot.push(new Matrix4().compose(c, lean, new Vector3(w / 1.41, h, d / 1.41)));
    }
    for (let i = 0; i < 9; i++) {
      const a = a0 - side * (0.035 + i * 0.03);
      const { p, t } = at(a);
      if (p.y < 0) continue;
      const size = Math.pow(1 - i / 11, 1.3);
      // Up along the ring, toward its top.
      const rise = t.clone().multiplyScalar(-side);
      for (const face of [-1, 1]) {
        // Profile x runs out from the face, y up along the ring; the curve is the buttress's flank, its thickness radial.
        const out = new Vector3(face, 0, 0);
        const m = new Matrix4().makeBasis(out, rise, out.clone().cross(rise));
        m.scale(new Vector3(110 * size + 25, 230 * size + 50, 16));
        m.setPosition(p.clone().addScaledVector(out, 74));
        fins.push(m);
      }
    }
    // Doors along the foot at the waterline, the measure: 4 m tall in a wall 500 m wide.
    for (const face of [-1, 1]) {
      hatchesAlong(doors, new Vector3(face * 262, 0.5, base.z - 100), new Vector3(0, 0, 10), 20, new Vector3(face, 0, 0), 2);
      // Round ports in a row above the doors, a few still lit by the last who live here.
      for (let j = 0; j < 30; j++) {
        const lit = (j * 7) % 11 < 3;
        k.lamp(new Vector3(face * 262, 10, base.z - 110 + j * 7.5), lit ? 0.14 : 0.01, 1.1);
      }
    }
  }
  k.instances(foot, [0.104, 0.108, 0.118], flare);
  k.instances(fins, [0.096, 0.1, 0.11], finGeo);
  k.instances(doors, DARK, BOX, false);
  // The lens: tall sheets hung from the inner rim, ragged where they broke, holding the far sky. Some lie in the sea.
  const sheets: Matrix4[] = [];
  const inner = R - 60;
  for (let z = -1300; z <= 1300; z += 118) {
    const top = C.y + Math.sqrt(inner * inner - z * z) - 10;
    const fallen = Math.sin(z * 0.013) > 0.55 || rand() < 0.15;
    if (fallen) continue;
    const reach = top - C.y + Math.sqrt(inner * inner - z * z);
    const len = reach * (0.25 + 0.55 * rand()) * (z > 300 ? 0.55 : 1);
    sheets.push(boxAt(new Vector3((rand() - 0.5) * 6, top - len / 2, z + (rand() - 0.5) * 10), new Vector3(2, len, 112)));
  }
  const lens = new InstancedMesh(BOX, lensMaterial(k.shared), sheets.length);
  sheets.forEach((m, i) => lens.setMatrixAt(i, m));
  lens.frustumCulled = false;
  k.casters.add(lens);
  const fallenSheets: Matrix4[] = [];
  const lying: [number, number, number, number][] = [
    [380, -500, -4, 0.3], [700, 200, -9, -0.4], [-150, 1080, -2, 0.9], [1300, -150, -14, 0.1], [-900, -700, -6, -0.7], [200, 1000, 1, 0.5],
    [1900, 300, -3, 1.2], [2600, -300, -11, -0.2], [-1500, 200, -18, 0.6],
  ];
  for (const [x, z, y, yaw] of lying) {
    const q = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), yaw).multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), 0.08 + rand() * 0.12));
    fallenSheets.push(new Matrix4().compose(new Vector3(x, y, z), q, new Vector3(120 + rand() * 80, 3, 160 + rand() * 90)));
  }
  k.instances(fallenSheets, [0.035, 0.05, 0.05]);
  // One lamp on the rim for every year left; one short arc is still lit.
  for (let i = 0; i < 400; i++) {
    const a = (i / 400) * Math.PI * 2;
    const p = new Vector3(-80, C.y + Math.cos(a) * (R + 50), Math.sin(a) * (R + 50));
    if (p.y < 5) continue;
    if (i > 46 && i < 62) k.lamp(p, 1, 6);
  }
  return {
    bounds: new Sphere(C, R + 300),
    // From far out, in close past the near foot and its harbour, the length of the face under the arch where the lens
    // hangs, and out past the far foot: the ring is in view the whole minute.
    route: [
      [-950, -3150, 100, 7], [-700, -2400, 95, 9], [-470, -1830, 70, 12], [-340, -1380, 45, 17, -10], [-420, -850, 55, 22, -30], [-600, -50, 95, 26, -40], [-560, 850, 110, 20, -45], [-450, 1750, 110, 12, -70],
    ],
  };
}

// ---------------------------------------------------------------- World II: inside the cracked shell
function shell(k: Kit): Partial<Standin> {
  const C = new Vector3(0, 1500, 0);
  const R = 2500;
  const panels: Matrix4[] = [];
  const growth: Matrix4[] = [];
  const LON = 48;
  const LAT = 26;
  for (let j = 0; j < LAT; j++) {
    const phi = (j + 0.5) / LAT * Math.PI;
    for (let i = 0; i < LON; i++) {
      const th = (i + 0.5) / LON * Math.PI * 2;
      const n = new Vector3(Math.sin(phi) * Math.cos(th), Math.cos(phi), Math.sin(phi) * Math.sin(th));
      const p = C.clone().addScaledVector(n, R);
      if (p.y < -40) continue;
      const crack = (Math.abs(th - 1.1) < 0.12 && phi < 1.5) || (Math.abs(phi - 0.7) < 0.06 && th > 3 && th < 4.4) || rand() < 0.02;
      if (crack) continue;
      const t1 = new Vector3(-Math.sin(th), 0, Math.cos(th));
      const t2 = new Vector3().crossVectors(n, t1);
      panels.push(boxAt(p.clone().addScaledVector(n, 20), new Vector3(((Math.PI * 2 * R) / LON) * Math.sin(phi) * 1.05 + 4, 40, (Math.PI * R) / LAT * 1.05), t1, n, t2));
      for (let g = 0; g < 2; g++) {
        const q = p.clone().addScaledVector(t1, (rand() - 0.5) * 300).addScaledVector(t2, (rand() - 0.5) * 300).addScaledVector(n, -20);
        growth.push(boxAt(q, new Vector3(40 + rand() * 90, 30 + rand() * 60, 40 + rand() * 90), t1, n, t2));
      }
    }
  }
  k.instances(panels, [0.2, 0.22, 0.2], BOX, false);
  k.instances(growth, [0.1, 0.13, 0.09], BOX, false);
  // The star at the centre, and the machine gantries that still prune for nobody.
  const star = k.mesh(new SphereGeometry(70, 32, 16), solidMaterial(k.shared, [0, 0, 0], { emit: [260, 90, 30] }), false);
  star.position.copy(C);
  const doors: Matrix4[] = [];
  const quay: Matrix4[] = [];
  for (let i = 0; i < 10; i++) {
    const a = i * 0.6;
    const r = 1950;
    const p = new Vector3(Math.cos(a) * r, 0, Math.sin(a) * r);
    const n = p.clone().negate().normalize();
    quay.push(boxAt(p.clone().setY(8), new Vector3(120, 16, 40), new Vector3().crossVectors(new Vector3(0, 1, 0), n), new Vector3(0, 1, 0), n));
    hatchesAlong(doors, p.clone().addScaledVector(n, 20).setY(16).addScaledVector(new Vector3().crossVectors(new Vector3(0, 1, 0), n), -50), new Vector3().crossVectors(new Vector3(0, 1, 0), n).multiplyScalar(10), 10, n, 2);
    k.lamp(p.clone().setY(22).addScaledVector(n, 22), 1, 1.5);
  }
  k.instances(quay, [0.25, 0.26, 0.24]);
  k.instances(doors, DARK, BOX, false);
  return {
    bounds: new Sphere(C, R),
    route: [[0, -1500], [1100, -1000], [1550, 100], [900, 1200], [-300, 1500], [-1300, 800], [-1500, -300], [-900, -1200]],
  };
}

// ---------------------------------------------------------------- World III: an inverted city hung from one thin disc on one thread
function crown(k: Kit): { std: Partial<Standin>; fall: Mesh } {
  const C = new Vector3(0, 1350, 0);
  const R = 1000;
  // The disc: thin, white, its rim a ring of modules, its face a few great plates.
  const disc: Matrix4[] = [];
  for (let i = 0; i < 180; i++) {
    const a = (i / 180) * Math.PI * 2;
    const r = new Vector3(Math.cos(a), 0, Math.sin(a));
    disc.push(boxAt(C.clone().addScaledVector(r, R), new Vector3(36, 24, ((Math.PI * 2 * R) / 180) * 1.04), r, new Vector3(0, 1, 0), new Vector3(-Math.sin(a), 0, Math.cos(a))));
  }
  for (let ring = 0; ring < 5; ring++) {
    const rr = 120 + ring * 190;
    const n = Math.max(8, Math.floor(rr / 22));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const r = new Vector3(Math.cos(a), 0, Math.sin(a));
      disc.push(boxAt(C.clone().addScaledVector(r, rr), new Vector3(200, 14, ((Math.PI * 2 * rr) / n) * 1.06), r, new Vector3(0, 1, 0), new Vector3(-Math.sin(a), 0, Math.cos(a))));
    }
  }
  k.instances(disc, [0.78, 0.78, 0.76]);
  // Slender towers hanging from its underside, longest near the middle, whole districts already let go.
  const towers: Matrix4[] = [];
  const tips: Matrix4[] = [];
  const tip = new CylinderGeometry(1, 0.02, 1, 6);
  for (let i = 0; i < 420; i++) {
    const a = rand() * Math.PI * 2;
    const r = Math.sqrt(rand()) * (R - 50);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (Math.sin(a * 3 + 0.4) > 0.72 && r > 350) continue;
    const w = 14 + rand() * 46;
    const len = (120 + rand() * 520) * (1.25 - (r / R) * 0.7);
    towers.push(boxAt(new Vector3(x, C.y - 8 - len / 2, z), new Vector3(w, len, w * (0.7 + rand() * 0.5))));
    const tl = w * (1.5 + rand() * 2);
    tips.push(new Matrix4().compose(new Vector3(x, C.y - 8 - len - tl / 2, z), _q.identity(), new Vector3(w * 0.5, tl, w * 0.5)));
  }
  k.instances(towers, [0.8, 0.8, 0.78]);
  k.instances(tips, [0.74, 0.74, 0.72], tip);
  // The single thread going up out of sight, and its hub.
  const thread: Matrix4[] = [
    new Matrix4().compose(new Vector3(0, C.y + 30000, 0), _q.identity(), new Vector3(7, 60000, 7)),
    new Matrix4().compose(C.clone().setY(C.y + 40), _q.identity(), new Vector3(60, 80, 60)),
  ];
  k.instances(thread, [0.62, 0.62, 0.62], new CylinderGeometry(1, 1, 1, 10));
  // Rows of empty couplings where districts hung, and doors on the rim as the measure.
  const couplings: Matrix4[] = [];
  const doors: Matrix4[] = [];
  for (let i = 0; i < 400; i++) {
    const a = (i / 400) * Math.PI * 2;
    const n = new Vector3(Math.cos(a), 0, Math.sin(a));
    if (i % 2 === 0) couplings.push(boxAt(n.clone().multiplyScalar(R - 80 - (i % 6) * 30).setY(C.y - 14), new Vector3(6, 10, 6)));
    if (i % 2 === 0) doors.push(boxAt(n.clone().multiplyScalar(R + 18.3).setY(C.y - 5), new Vector3(2.6, 4, 0.8), new Vector3(-n.z, 0, n.x), new Vector3(0, 1, 0), n));
  }
  k.instances(couplings, [0.5, 0.5, 0.5]);
  k.instances(doors, [0.15, 0.15, 0.16], BOX, false);
  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * Math.PI * 2;
    k.lamp(new Vector3(Math.cos(a) * (R + 20), C.y - 10, Math.sin(a) * (R + 20)), i % 9 === 0 ? 1 : 0.15, 1.5);
  }
  const fall = k.mesh(BOX, solidMaterial(k.shared, [0.8, 0.8, 0.78]), false);
  fall.scale.set(24, 160, 24);
  return {
    std: {
      bounds: new Sphere(C.clone().setY(900), R + 700),
      route: [[-3600, -600], [-1500, -300], [-200, 100], [900, 350], [2600, 1200], [2600, 2800], [800, 3400], [-1600, 2400], [-3400, 900]],
    },
    fall,
  };
}

// ---------------------------------------------------------------- World IV: the sea wall and the kneeling machine
function wall(k: Kit): Partial<Standin> {
  const L = 7000;
  const H = 900;
  const GAP = 420;
  const body: Matrix4[] = [];
  const cells: Matrix4[] = [];
  for (let x = -L / 2 + 50; x < L / 2; x += 100) {
    for (let y = 50; y < H; y += 100) {
      const broken = Math.abs(x) < GAP - (H - y) * 0.05 && y < 700;
      if (broken) continue;
      const relief = (rand() - 0.5) * 6;
      body.push(boxAt(new Vector3(x, y, 70 + relief), new Vector3(100, 100, 140)));
    }
  }
  for (let y = 150; y < H; y += 150) body.push(boxAt(new Vector3(0, y, -6), new Vector3(L, 6, 14)));
  for (let x = -L / 2 + 10; x < L / 2; x += 20) {
    for (let y = 12; y < H - 10; y += 20) {
      if (Math.abs(x) < GAP + 20 && y < 720) continue;
      if (rand() < 0.45) continue;
      cells.push(boxAt(new Vector3(x, y, -1.5 - rand() * 2), new Vector3(17, 17, 3)));
    }
  }
  k.instances(body, [0.34, 0.31, 0.29]);
  k.instances(cells, [0.29, 0.26, 0.24], BOX, false);
  // The dredger: a body the size of a hill, many legs folded under it, its head one lamp.
  const ell = new SphereGeometry(1, 40, 20);
  const hull: Matrix4[] = [
    new Matrix4().compose(new Vector3(0, 470, -60), _q.identity(), new Vector3(470, 210, 240)),
    new Matrix4().compose(new Vector3(0, 300, -380), new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), 0.35), new Vector3(130, 100, 170)),
    new Matrix4().compose(new Vector3(0, 380, -230), new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), 0.6), new Vector3(90, 70, 160)),
  ];
  k.instances(hull, [0.3, 0.26, 0.23], ell);
  const legs: Matrix4[] = [];
  const cyl = new CylinderGeometry(1, 1, 1, 10);
  const limb = (a: Vector3, b: Vector3, r: number) => {
    const d = b.clone().sub(a);
    legs.push(new Matrix4().compose(a.clone().addScaledVector(d, 0.5), new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d.clone().normalize()), new Vector3(r, d.length(), r)));
  };
  for (let i = 0; i < 6; i++) {
    for (const s of [-1, 1]) {
      const hip = new Vector3(s * (120 + i * 60), 380, -150 + i * 40);
      const knee = new Vector3(s * (260 + i * 70), 460 - i * 10, -260 + i * 50);
      const foot = new Vector3(s * (330 + i * 55), -10, -330 + i * 60);
      limb(hip, knee, 20);
      limb(knee, foot, 16);
    }
  }
  // Ribs over its back where the city has grown.
  for (let i = 0; i < 14; i++) {
    const x = -390 + i * 60;
    limb(new Vector3(x, 330, -230), new Vector3(x, 640, -60), 7);
    limb(new Vector3(x, 640, -60), new Vector3(x, 600, 90), 7);
  }
  k.instances(legs, [0.28, 0.24, 0.21], cyl);
  // The lintel of broken wall lying across its back.
  k.instances([boxAt(new Vector3(0, 760, 60), new Vector3(2 * GAP + 60, 240, 150)), boxAt(new Vector3(-60, 650, 40), new Vector3(300, 60, 120))], [0.33, 0.3, 0.28]);
  // Doors along the foot of the wall and on the ledges.
  const doors: Matrix4[] = [];
  for (const y of [0, 150, 300, 450, 600, 750]) {
    hatchesAlong(doors, new Vector3(-3400, y + (y ? 3 : 1), -0.4), new Vector3(9, 0, 0), 755, new Vector3(0, 0, -1), y ? 5 : 2);
  }
  const keptDoors = doors.filter((m) => Math.abs(m.elements[12]!) > GAP + 30 || m.elements[13]! > 740);
  k.instances(keptDoors, [0.05, 0.05, 0.05], BOX, false);
  // Sodium in the ribs, sparse lamps along the ledges, the great lamp of the head.
  const sodium: RGB = [70, 32, 8];
  for (let i = 0; i < 1400; i++) {
    const u = rand() * Math.PI * 2;
    const v = rand() * Math.PI * 0.5;
    const n = new Vector3(Math.cos(u) * Math.sin(v), Math.cos(v) * 0.9, Math.sin(u) * Math.sin(v));
    if (n.z > 0.2) continue;
    const p = new Vector3(n.x * 475, 470 + n.y * 215, -60 + n.z * 245);
    k.lamp(p, 0.6 + rand() * 1.2, 2.6, rand() < 0.04 ? [12, 70, 60] : rand() < 0.04 ? [80, 18, 30] : sodium);
  }
  for (let x = -3400; x < 3400; x += 37) {
    if (Math.abs(x) < GAP) continue;
    if (rand() < 0.3) continue;
    const y = 150 * Math.floor(rand() * 6) + 9;
    k.lamp(new Vector3(x, y, -10), 1.2, 1.8, sodium);
  }
  k.lamp(new Vector3(0, 300, -555), 10, 26, [120, 110, 95]);
  // Signs, in the colours of what is for sale.
  const signs: [number, number, number, number, RGB][] = [
    [-300, 300, -300, 90, [90, 8, 50]], [-150, 380, -300, 70, [8, 60, 80]], [120, 330, -300, 110, [90, 8, 50]], [260, 300, -290, 60, [80, 50, 8]], [40, 450, -290, 50, [8, 60, 80]],
  ];
  for (const [x, y, z, h, c] of signs) {
    const m = k.mesh(BOX, solidMaterial(k.shared, [0, 0, 0], { emit: c }), false);
    m.position.set(x, y, z);
    m.scale.set(7, h, 2);
  }
  return {
    bounds: new Sphere(new Vector3(0, 450, 0), 3700),
    route: [
      [-2800, -2600], [-2100, -600], [-1900, -60], [-1300, -10], [-800, -10], [-560, -200], [-450, -760], [0, -900], [450, -760], [560, -200], [800, -12], [1500, -12],
      [2100, -120], [2600, -1500], [1400, -2900], [-600, -3400],
    ],
  };
}

// ---------------------------------------------------------------- World V: the field of needles on a flooded salt plain
function needles(k: Kit): Partial<Standin> {
  const spires: Matrix4[] = [];
  const shells: Matrix4[] = [];
  const g = new CylinderGeometry(0.03, 1, 1, 6);
  for (let i = 0; i < 10; i++) {
    for (let j = 0; j < 20; j++) {
      const x = (i - 4.5) * 240;
      const z = (j - 9.5) * 240;
      const broken = i === 6 && j === 12;
      const h = broken ? 520 : 1000 + 500 * Math.abs(Math.sin(i * 1.7 + j * 0.9));
      spires.push(new Matrix4().compose(new Vector3(x, h / 2, z), _q.identity(), new Vector3(30, h, 30)));
      spires.push(boxAt(new Vector3(x, 1.5, z), new Vector3(110, 3, 110)));
      if (broken) {
        const q = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), 1.38);
        spires.push(new Matrix4().compose(new Vector3(x + 500, 8, z + 30), q, new Vector3(14, 900, 14)));
      }
      for (let s = 0; s < 14; s++) {
        const a = (s / 14) * Math.PI * 2;
        const n = new Vector3(Math.cos(a), 0, Math.sin(a));
        shells.push(boxAt(new Vector3(x + n.x * 46, 4.2, z + n.z * 46), new Vector3(1.6, 1.4, 2.4), new Vector3(-n.z, 0, n.x), new Vector3(0, 1, 0), n));
      }
    }
  }
  k.instances(spires, [0.13, 0.13, 0.15], g);
  // Split light where a thought passes through the glass: thin violet rings on some needles.
  const rings: Matrix4[] = [];
  for (let i = 0; i < 10; i++) for (let j = 0; j < 20; j++) {
    if ((i * 7 + j * 3) % 4) continue;
    const h = 180 + ((i * 13 + j * 29) % 9) * 40;
    rings.push(new Matrix4().compose(new Vector3((i - 4.5) * 240, h, (j - 9.5) * 240), _q.identity(), new Vector3(30.5 * (1 - h / 1400), 5, 30.5 * (1 - h / 1400))));
  }
  const ringMesh = new InstancedMesh(new CylinderGeometry(1, 1, 1, 6, 1, true), solidMaterial(k.shared, [0, 0, 0], { emit: [9, 2.2, 22] }), rings.length);
  rings.forEach((m, i) => ringMesh.setMatrixAt(i, m));
  ringMesh.frustumCulled = false;
  k.group.add(ringMesh);
  k.instances(shells, [0.55, 0.54, 0.53], BOX, false);
  for (let i = 0; i < 40; i++) k.lamp(new Vector3((i % 10 - 4.5) * 240 + 34, 3.2, (Math.floor(i / 10) * 5 - 9.5) * 240), 0.6, 0.8);
  return {
    bounds: new Sphere(new Vector3(0, 700, 0), 2700),
    route: [[120, -3600], [120, -1200], [140, 600], [-80, 2400], [-700, 3300], [-1360, 1500], [-1360, -1000], [-900, -3000]],
  };
}

// ---------------------------------------------------------------- World VI: the plated sphere in front of the sun
function sphere(k: Kit): Partial<Standin> {
  const C = new Vector3(0, 1350, 1200);
  const R = 600;
  k.mesh(new SphereGeometry(R - 12, 64, 32), solidMaterial(k.shared, [0.12, 0.12, 0.12])).position.copy(C);
  const plates: Matrix4[] = [];
  for (let j = 0; j < 22; j++) {
    const phi = ((j + 0.5) / 22) * Math.PI;
    const n = Math.max(6, Math.round(44 * Math.sin(phi)));
    for (let i = 0; i < n; i++) {
      const th = (i / n) * Math.PI * 2;
      const nn = new Vector3(Math.sin(phi) * Math.cos(th), Math.cos(phi), Math.sin(phi) * Math.sin(th));
      if (nn.y < -0.25 && rand() < 0.7) continue;
      const t1 = new Vector3(-Math.sin(th), 0, Math.cos(th));
      const t2 = new Vector3().crossVectors(nn, t1);
      plates.push(boxAt(C.clone().addScaledVector(nn, R), new Vector3(((Math.PI * 2 * R) / n) * Math.sin(phi) * 0.96 + 4, 10, ((Math.PI * R) / 22) * 0.96), t1, nn, t2));
    }
  }
  k.instances(plates, [0.24, 0.23, 0.22]);
  const cage: Matrix4[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const foot = new Vector3(Math.cos(a) * 2300, 200, C.z + Math.sin(a) * 2300);
    const top = new Vector3(Math.cos(a) * 900, C.y + 150, C.z + Math.sin(a) * 900);
    const d = top.clone().sub(foot);
    cage.push(new Matrix4().compose(foot.clone().addScaledVector(d, 0.5), new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d.clone().normalize()), new Vector3(40, d.length(), 26)));
  }
  // Terraces stepping down to the melt.
  for (let ring = 0; ring < 6; ring++) {
    const r = 2100 + ring * 380;
    const n = Math.floor(r / 40);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const rr = new Vector3(Math.cos(a), 0, Math.sin(a));
      const h = 40 + ring * 70;
      cage.push(boxAt(new Vector3(rr.x * r, h / 2, C.z + rr.z * r), new Vector3(380, h, ((Math.PI * 2 * r) / n) * 1.03), rr, new Vector3(0, 1, 0), new Vector3(-rr.z, 0, rr.x)));
    }
  }
  k.instances(cage, [0.16, 0.15, 0.14]);
  const doors: Matrix4[] = [];
  for (let i = 0; i < 600; i++) {
    const a = (i / 600) * Math.PI * 2;
    const n = new Vector3(-Math.cos(a), 0, -Math.sin(a));
    doors.push(boxAt(new Vector3(Math.cos(a) * 1909.6, 2, C.z + Math.sin(a) * 1909.6), new Vector3(2.6, 4, 0.8), new Vector3(-n.z, 0, n.x), new Vector3(0, 1, 0), n));
    if (i % 4 === 0) k.lamp(new Vector3(Math.cos(a) * 1905, 6, C.z + Math.sin(a) * 1905), 0.3, 1.2, [60, 50, 40]);
    if (i % 23 === 0) k.lamp(new Vector3(Math.cos(a) * 1880, 1.5, C.z + Math.sin(a) * 1880), 0.5, 5);
  }
  k.instances(doors, [0.04, 0.04, 0.04], BOX, false);
  return {
    bounds: new Sphere(new Vector3(0, 500, C.z), 4300),
    route: [[0, -500], [1200, 0], [1650, 1200], [1100, 2400], [0, 2900], [-1200, 2400], [-1650, 1200], [-1200, 0]],
    eclipse: { center: C, radius: R + 12 },
  };
}

// ---------------------------------------------------------------- World VII: one arc from horizon to horizon
function arc(k: Kit): Partial<Standin> {
  const C = new Vector3(300, -9000, 0);
  const R = 12000;
  const band: Matrix4[] = [];
  const reach = Math.acos(9000 / R) + 0.01;
  ringModules(band, C, R, 'x', 700, 60, 180, (a) => !(Math.abs(a - 0.25) < 0.004 || Math.abs(a + 0.4) < 0.003), -reach, reach);
  k.instances(band, [0.2, 0.2, 0.2]);
  // The terrace of seats at the near foot, facing the empty half of the sky.
  const seats: Matrix4[] = [];
  const foot = R * Math.sin(reach - 0.01);
  for (let row = 0; row < 6; row++) {
    for (let i = 0; i < 300; i++) seats.push(boxAt(new Vector3(-150 + i * 1.6 + 300, 2 + row * 1.2, foot - 400 - row * 2.2), new Vector3(1.1, 0.9, 1.0)));
  }
  seats.push(boxAt(new Vector3(300, 1, foot - 380), new Vector3(560, 2, 40)));
  k.instances(seats, [0.22, 0.22, 0.22]);
  const doors: Matrix4[] = [];
  hatchesAlong(doors, new Vector3(-80 + 300, 0, foot - 360), new Vector3(10, 0, 0), 40, new Vector3(0, 0, -1), 3);
  k.instances(doors, [0.03, 0.03, 0.03], BOX, false);
  for (let i = 0; i < 6; i++) k.lamp(new Vector3(200 + i * 40, 3, foot - 385), 0.8, 1.0);
  return {
    bounds: new Sphere(new Vector3(300, 1500, 0), 9000),
    route: [[-700, -6000], [-500, -2000], [-200, 2000], [200, 5600], [1600, 6600], [2600, 3000], [2200, -2000], [800, -5600]],
  };
}

export function buildStandin(shared: Shared, air: AirSettings): Standin {
  seed = 7 + air.id * 101;
  const k = new Kit(shared, air);
  k.bed();
  let std: Partial<Standin>;
  let update = (_t: number) => {};
  switch (air.structure) {
    case 'ring':
      std = ring(k);
      break;
    case 'shell':
      std = shell(k);
      break;
    case 'crown': {
      const c = crown(k);
      std = c.std;
      // Now and then something white falls, without a sound, and takes its true time.
      update = (t) => {
        const cycle = 26;
        const s = t % cycle;
        const n = Math.floor(t / cycle);
        const a = n * 2.4;
        const y = 1100 - 0.5 * 9.81 * s * s;
        c.fall.visible = y > -40;
        c.fall.position.set(Math.cos(a) * 980, y, Math.sin(a) * 980);
        c.fall.rotation.set(s * 0.13, a, s * 0.07);
      };
      break;
    }
    case 'wall':
      std = wall(k);
      break;
    case 'needles':
      std = needles(k);
      break;
    case 'sphere':
      std = sphere(k);
      break;
    case 'arc':
      std = arc(k);
      break;
  }
  k.finishLamps();
  return { group: k.group, casters: k.casters, bounds: std.bounds!, route: std.route!, update, ...(std.eclipse ? { eclipse: std.eclipse } : {}) };
}
