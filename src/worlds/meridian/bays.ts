import { BoxGeometry, type BufferGeometry, Euler, Group, InstancedBufferAttribute, InstancedMesh, type IUniform, Matrix4, Mesh, Quaternion, ShaderMaterial, type Texture, Vector3 } from 'three';
import { type Shared, stoneMaterial } from '../../render/matter';
import type { Voyager } from '../../voyager/model';
import { bayAngle, BAYS, TRUE_SHEET } from './panes';
import { NEARBY, onlyNear, PANE_FRAG, PANE_VERT, paneMaterial, type Places } from './starglass';
import { bar, wornIron } from './worn';

/**
 * The bays: four rows of the lens that stand on edge, 28 m deep and 32 m apart, a sky in every sheet. Two sheets stand
 * true to each other, and between them the Voyager meets itself again and again. A sheet follows the ray it gives back
 * from wall to wall by itself; the Voyager's images are drawn as meshes, each seen only through the wall that shows it.
 */

const ROWS = BAYS.rows.length;
const SHEET = (BAYS.x1 - BAYS.x0) / BAYS.sheets;

/** Each wall in ring space: how far up the plane its middle is, and which way its sheets run, (up the plane, off it). */
const WALLS = /* glsl */ `
#define ROWS ${ROWS}
uniform mat3 uRingInv;
uniform vec3 uWall[ROWS];
const float X0 = ${BAYS.x0.toFixed(1)}, X1 = ${BAYS.x1.toFixed(1)}, HALF = ${BAYS.half.toFixed(1)}, SHEET = ${SHEET.toFixed(2)};
/** How strongly wall j gives back at x: silver where its sheet stands true, a dark window elsewhere. */
bool trueAt(int j, float x) { return (j == 1 || j == 2) && abs(x - ${((TRUE_SHEET.x0 + TRUE_SHEET.x1) / 2).toFixed(1)}) < ${((TRUE_SHEET.x1 - TRUE_SHEET.x0) / 2 + 0.4).toFixed(1)}; }
`;

const SHEET_VERT = /* glsl */ `
${NEARBY}
${PANE_VERT}
attribute float aRow;
varying float vRow;
void main() {
  vRow = aRow;
  mat4 m = modelMatrix * instanceMatrix;
  pane(m, position, normal, nearby((m * vec4(0.0, 0.0, 0.0, 1.0)).xyz));
}
`;
const SHEET_FRAG = /* glsl */ `
${PANE_FRAG}
${WALLS}
varying float vRow;
void main() {
  if (cutAway()) discard;
  if (max(abs(vL.x) - ${(SHEET / 2 - 0.17).toFixed(2)}, abs(vL.z) - ${(BAYS.half - 0.02).toFixed(2)}) > 0.0) {
    bool end = abs(vL.x) > ${(SHEET / 2 - 0.17).toFixed(2)};
    vec3 out_ = normalize(cross(dFdx(vP), dFdy(vP)));
    float across = abs(vL.y) < 0.199 ? vL.y * 2.5 + 0.5 : end ? (${(SHEET / 2).toFixed(2)} - abs(vL.x)) * 5.0 : 0.5;
    gl_FragColor = vec4(airPath(cutEdge(vec2(end ? vL.z : vL.x, across), 0.4, eyeTo(), out_, transpose(uRingInv) * vec3(0.0, -uWall[int(vRow + 0.5)].z, uWall[int(vRow + 0.5)].y), uAmb * 1.4 + vec3(0.6, 0.8, 0.7), vRow * 0.21), vP), 1.0);
    return;
  }
  vec3 o = uRingInv * vP, d = uRingInv * eyeTo();
  // How the ray turns from pixel to pixel, and how far it has come: what a pixel covers on any pane follows from it.
  vec3 dx = dFdx(d), dy = dFdy(d);
  float gone = distance(vP, vec3(cameraPosition.x, uReflect > 0.5 ? 2.0 * uPlane - cameraPosition.y : cameraPosition.y, cameraPosition.z));
  int j = int(vRow + 0.5);
  vec3 col = vec3(0.0), left = vec3(1.0);
  for (int i = 0; i < 6; i++) {
    vec3 wall = uWall[j];
    vec3 n = vec3(0.0, -wall.z, wall.y);
    float u = dot(o.yz - vec2(wall.x, 0.0), wall.yz);
    float along = o.x - X0, sheet = floor(along / SHEET), at = (fract(along / SHEET) - 0.5) * SHEET;
    bool silver = trueAt(j, o.x);
    float c = abs(dot(d, n));
    if (i > 0 && (abs(u) > HALF - 0.1 || abs(at) > SHEET * 0.5 - 0.3)) {
      // The frame between the sheets, and the lit edge of the glass inside it.
      col += left * (abs(u) > HALF - 0.1 && abs(u) < HALF + 0.35 ? vec3(0.08, 0.3, 0.22) : vec3(0.035, 0.037, 0.04) * (0.6 + 1.2 * noise2(vec2(o.x, u) * 0.4))) * uAmb;
      left = vec3(0.0);
      break;
    }
    float own = float(j) * 5.0 + sheet;
    vec2 q = vec2(at, u) + vec2(own * 37.0, own * 91.0);
    vec2 par = vec2(d.x, dot(d.yz, wall.yz)) / max(c, 0.1);
    float river = (fract(own * 0.618) - 0.5) * 16.0 + dot(vec2(own * 37.0, own * 91.0), vec2(sin(0.6), -cos(0.6)));
    // Only the first pane is seen as sharp as the screen; the later ones are far down the street.
    float facing = (dot(d, n) < 0.0 ? -1.0 : 1.0) * max(c, 0.02);
    vec3 sx = gone * (dx - d * dot(dx, n) / facing), sy = gone * (dy - d * dot(dy, n) / facing);
    vec3 em = starfield(q, par, silver ? vec2(0.25, 0.10) : vec2(1.9, 0.55), vec3(river, 13.0, 0.6), 1.3, vec2(sx.x, dot(sx.yz, wall.yz)), vec2(sy.x, dot(sy.yz, wall.yz)));
    float give = silver ? 0.82 + 0.15 * schlick(c, 0.03) : 0.20 + 0.3 * schlick(c, 0.03);
    col += left * em * (1.0 - give);
    left *= give * (silver ? vec3(0.80, 0.93, 0.90) : vec3(0.36, 0.62, 0.56));
    if (max(left.g, left.b) < 0.02) break;
    // Old glass is not quite flat.
    vec2 w = (vec2(noise2(vec2(at, u) * 0.25 + own * 3.0), noise2(vec2(u, at) * 0.25 + own * 5.0)) - 0.5) * 0.006;
    n = normalize(n * sign(-dot(n, d)) + vec3(w.x, wall.y * w.y, wall.z * w.y));
    d = reflect(d, n);
    dx = reflect(dx, n);
    dy = reflect(dy, n);
    // On to the next wall, up or down the lens, if the ray meets it before it leaves the street.
    int k = d.y > 0.0 ? j + 1 : j - 1;
    if (k >= 0 && k < ROWS) {
      vec3 next = uWall[k];
      vec2 m = vec2(-next.z, next.y);
      float s = dot(vec2(next.x, 0.0) - o.yz, m) / dot(d.yz, m);
      vec3 h = o + d * s;
      if (s > 0.0 && abs(dot(h.yz - vec2(next.x, 0.0), next.yz)) < HALF + 1.4 && h.x > X0 && h.x < X1) {
        o = h;
        gone += s;
        j = k;
        continue;
      }
    }
    // Out of the street: down to the sea far below, up to the evening, or along to the rim's stone.
    vec3 r = transpose(uRingInv) * d;
    vec3 out_ = evening(r, 3.0);
    // The low sun's own blaze is held down, as in a dark window.
    out_ = mix(vec3(dot(out_, vec3(0.33))), out_, 0.45);
    out_ *= min(1.0, 1.1 / max(out_.r, 1e-3));
    if (r.y < 0.0) { vec3 sea = vP + r * (vP.y / -r.y); out_ = hazeTo(out_, vP, vec3(sea.x, 0.0, sea.z)); }
    if (d.x > 0.0 && abs(o.z + d.z * (1400.0 - o.x) / max(d.x, 0.01)) < 45.0 && abs(d.y) < 0.6 * d.x) out_ = vec3(0.2, 0.185, 0.16) * uAmb;
    col += left * out_;
    left = vec3(0.0);
    break;
  }
  col += left * vec3(0.006, 0.02, 0.014);
  gl_FragColor = vec4(airPath(col, vP), 1.0);
}
`;

/** The Voyager's own material, cut to what wall `a` shows of an image: drawn at the wall's depth, nearer images first. */
const IMAGE_FRAG = /* glsl */ `
uniform mat3 uRingInv;
uniform vec3 uShows;       // the wall: up the plane, and which way its sheets run
uniform mat4 uSeen;        // world to clip
uniform float uReversedZ;
uniform float uThrough;    // what is left of it after so many mirrors
uniform float uSilver;     // 1 where the wall has a true sheet
void showImage(out float share) {
  vec3 e = uRingInv * cameraPosition, p = uRingInv * vSeen;
  vec2 m = vec2(-uShows.z, uShows.y);
  float a = dot(e.yz - vec2(uShows.x, 0.0), m), b = dot(p.yz - vec2(uShows.x, 0.0), m);
  if (a * b >= 0.0 || abs(a) < 0.3) discard;
  a -= sign(a) * 0.21;  // the face of the glass toward the eye
  b -= sign(a) * 0.21;
  float s = a / (a - b);
  vec3 h = mix(e, p, s);
  float off = abs(dot(h.yz - vec2(uShows.x, 0.0), uShows.yz));
  float at = (fract((h.x - ${BAYS.x0.toFixed(1)}) / ${SHEET.toFixed(2)}) - 0.5) * ${SHEET.toFixed(2)};
  if (off > ${(BAYS.half - 0.1).toFixed(1)} || h.x < ${BAYS.x0.toFixed(1)} || h.x > ${BAYS.x1.toFixed(1)} || abs(at) > ${(SHEET / 2 - 0.3).toFixed(2)}) discard;
  bool silver = uSilver > 0.5 && abs(h.x - ${((TRUE_SHEET.x0 + TRUE_SHEET.x1) / 2).toFixed(1)}) < ${((TRUE_SHEET.x1 - TRUE_SHEET.x0) / 2 + 0.4).toFixed(1)};
  share = silver ? 0.96 : 0.22 * uThrough * uThrough;
  // The image lies on the wall a hair before it, the nearer of two images nearer still.
  float hair = 0.02 + 0.2 / (1.0 + 0.02 * distance(cameraPosition, vSeen));
  vec4 clip = uSeen * vec4(mix(cameraPosition, vSeen, s * (1.0 - hair / max(s * distance(cameraPosition, vSeen), 1.0))), 1.0);
  float z = clip.z / clip.w;
  gl_FragDepth = uReversedZ > 0.5 ? z : z * 0.5 + 0.5;
}
`;

interface Image {
  mesh: Mesh;
  first: 0 | 1;
  mirrors: number;
  shows: IUniform<Vector3>;
  silver: IUniform<number>;
  /** From the image back to the thing itself. */
  unfold: IUniform<Matrix4>;
}

export class Bays {
  readonly group = new Group();
  /** The Voyager's images. They hang on it, so that it does not see them when it looks at the world. */
  readonly images = new Group();
  private readonly walls: Vector3[];
  private readonly parts: { mesh: InstancedMesh; row: number[]; local: Matrix4[] }[] = [];
  private readonly echoes: Image[] = [];
  private readonly toRing = new Matrix4();
  private readonly toCore = new Matrix4();
  private readonly flips = [new Matrix4(), new Matrix4()] as const;
  private readonly reflectM = new Matrix4();
  private readonly accM = new Matrix4();
  private readonly posV = new Vector3();

  constructor(shared: Shared, private readonly places: Places, voyager: Voyager, grain: Texture) {
    this.group.name = 'bays';
    this.walls = BAYS.rows.map((s) => new Vector3(s, 9, 9));
    const at = (x: number, z: number, w: number, h: number, d: number) => new Matrix4().compose(new Vector3(x, 0, z), new Quaternion(), new Vector3(w, h, d));
    const sheets: [number, Matrix4][] = [];
    const iron: [number, Matrix4][] = [];
    const mid = (BAYS.x0 + BAYS.x1) / 2;
    const long = BAYS.x1 - BAYS.x0;
    for (let row = 0; row < ROWS; row++) {
      for (let k = 0; k < BAYS.sheets; k++) {
        sheets.push([row, new Matrix4().makeTranslation(BAYS.x0 + SHEET * (k + 0.5), 0, 0)]);
        iron.push([row, at(BAYS.x0 + SHEET * k, 0, 0.5, 0.9, 28)]);
        // The long bars in lengths, with a hair of a gap.
        for (const z of [-14.6, 14.6]) for (const part of [0, 1, 2, 3]) iron.push([row, at(BAYS.x0 + SHEET * (k + (part + 0.5) / 4), z, SHEET / 4 - 0.05, 1.6, 1.6)]);
      }
      for (const x of [mid - long / 2 - 1.5, mid + long / 2 + 1.5]) iron.push([row, at(x, 0, 6, 5, 7)]);
    }
    const glass = new BoxGeometry(SHEET - 0.3, 0.4, 2 * BAYS.half);
    glass.setAttribute('aRow', new InstancedBufferAttribute(new Float32Array(sheets.map(([row]) => row)), 1));
    const metal = onlyNear(wornIron(stoneMaterial(shared, { albedo: [0.1, 0.105, 0.11], sheen: 0.2, grain: 0.6 }), places, grain, 0.09), places);
    this.part(glass, paneMaterial(shared, { ...places, uWall: { value: this.walls } }, SHEET_VERT, SHEET_FRAG), sheets);
    this.part(bar(), metal, iron);
    BAYS.rows.forEach((_, i) => this.turn(i, bayAngle(i)));

    const seen: IUniform<Matrix4> = { value: new Matrix4() };
    const uPart = (voyager.near.material as ShaderMaterial).uniforms.uPart as IUniform<Matrix4[]>;
    for (const mirrors of [3, 2, 1])
      for (const first of [0, 1] as const) {
        const shows = { value: new Vector3() };
        const silver = { value: 0 };
        const unfold = { value: new Matrix4() };
        const core = { value: new Vector3() };
        // Each further image is at least another bay away, even when the
        // Voyager touches the first sheet. Keep the close mesh for that sheet.
        const body = mirrors === 1 ? voyager.near : voyager.far;
        const mesh = new Mesh(body.geometry, image(body, { ...places, uShows: shows, uSeen: seen, uSilver: silver, uUnfold: unfold, uCamCore: core, uReversedZ: shared.uReversed!, uThrough: { value: 0.85 ** mirrors } }));
        // Multiple images in the glass are too small to survive a second reflection in the sea.
        mesh.material.userData.small = true;
        mesh.morphTargetInfluences = body.morphTargetInfluences!;
        mesh.matrixAutoUpdate = false;
        mesh.frustumCulled = false;
        mesh.renderOrder = 10 - mirrors;
        mesh.onBeforeRender = (_r, _s, camera) => {
          seen.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
          // The slit's recess, from where the eye would stand if there were no mirrors.
          this.toCore.multiplyMatrices(voyager.near.matrixWorld, uPart.value[0]!).invert();
          core.value.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(unfold.value).applyMatrix4(this.toCore);
        };
        this.images.add(mesh);
        this.echoes.push({ mesh, first, mirrors, shows, silver, unfold });
      }
    this.images.visible = false;
    voyager.object.add(this.images);
  }

  private part(g: BufferGeometry, m: ConstructorParameters<typeof InstancedMesh>[1], list: [number, Matrix4][]) {
    const mesh = new InstancedMesh(g, m, list.length);
    mesh.frustumCulled = false;
    this.group.add(mesh);
    this.parts.push({ mesh, row: list.map(([row]) => row), local: list.map(([, l]) => l) });
  }

  /** Turns the sheets of row i: 0 on edge, a quarter turn flat in the lens, as a slat's angle runs. */
  turn(i: number, angle: number): void {
    const wall = this.walls[i]!;
    const [up, off] = [-Math.sin(angle), Math.cos(angle)];
    if (Math.abs(wall.y - up) + Math.abs(wall.z - off) < 1e-6) return;
    wall.set(BAYS.rows[i]!, up, off);
    const q = new Matrix4().compose(new Vector3(0, BAYS.rows[i]!, 0), new Quaternion().setFromEuler(new Euler(angle, 0, 0)), new Vector3(1, 1, 1));
    for (const { mesh, row, local } of this.parts) {
      row.forEach((r, k) => r === i && mesh.setMatrixAt(k, q.clone().multiply(local[k]!)));
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  /** Lays the images of the Voyager behind the two walls it is between; none when it is in no bay. */
  meet(voyager: Voyager, ring: Matrix4): void {
    const body = voyager.near;
    const toRing = this.toRing.copy(ring).invert();
    const p = this.posV.setFromMatrixPosition(body.matrixWorld).applyMatrix4(toRing);
    let i = -1;
    for (let k = 0; k < ROWS - 1; k++) {
      if (p.y > this.walls[k]!.x && p.y < this.walls[k + 1]!.x) { i = k; break; }
    }
    const here = this.places.uStill.value > 0.5 && i >= 0 && Math.abs(p.z) < 22 && p.x > BAYS.x0 - 20 && p.x < BAYS.x1 + 20;
    this.images.visible = here;
    if (!here) return;
    const w0 = this.walls[i]!, w1 = this.walls[i + 1]!;
    for (let f = 0; f < 2; f++) {
      const w = f === 0 ? w0 : w1;
      const ny = -w.z, nz = w.y, d = ny * w.x;
      this.reflectM.set(1, 0, 0, 0, 0, 1 - 2 * ny * ny, -2 * ny * nz, 2 * d * ny, 0, -2 * ny * nz, 1 - 2 * nz * nz, 2 * d * nz, 0, 0, 0, 1);
      this.flips[f]!.copy(ring).multiply(this.reflectM).multiply(toRing);
    }
    const invBody = this.reflectM.copy(body.matrixWorld).invert();
    for (const { mesh, first, mirrors, shows, silver, unfold } of this.echoes) {
      const m = this.accM.identity();
      for (let k = 0; k < mirrors; k++) m.multiply(this.flips[(first + k) % 2]!);
      unfold.value.copy(m).invert();
      mesh.matrix.copy(invBody).multiply(m).multiply(body.matrixWorld);
      mesh.matrixWorldNeedsUpdate = true;
      shows.value.copy(first === 0 ? w0 : w1);
      silver.value = i + first === 1 || i + first === 2 ? 1 : 0;
    }
  }
}

/** The Voyager's own surface as wall after wall gives it back: lit where the thing itself stands, drawn where it is seen. */
function image(body: Mesh, own: Record<string, IUniform>): ShaderMaterial {
  const from = body.material as ShaderMaterial;
  const edit = (source: string, changes: [string, string][]) =>
    changes.reduce((s, [a, b]) => {
      if (!s.includes(a)) throw new Error(`The Voyager's shader has no "${a}" for its images to change.`);
      return s.replace(a, b);
    }, source);
  const flip = 'if (uReflect > 0.5) { vP.y = 2.0 * uPlane - vP.y; vN.y = -vN.y; }';
  const eye = 'vec3 v = normalize(E - vP);';
  const out = 'gl_FragColor = vec4(hazeTo(col, cameraPosition, vSeen), 1.0);';
  return new ShaderMaterial({
    defines: from.defines,
    side: from.side,
    transparent: true,
    uniforms: { ...from.uniforms, ...own },
    vertexShader: edit(from.vertexShader, [
      ['void main() {', 'uniform mat4 uUnfold;\nvoid main() {'],
      [flip, `${flip}\n  vP = (uUnfold * vec4(vP, 1.0)).xyz;\n  vN = normalize(mat3(uUnfold) * vN);`],
    ]),
    fragmentShader: edit(from.fragmentShader, [
      ['void main() {', `uniform mat4 uUnfold;\n${IMAGE_FRAG}\nvoid main() {\n  float imageShare;\n  showImage(imageShare);`],
      [eye, `E = (uUnfold * vec4(E, 1.0)).xyz;\n  ${eye}`],
      [out, 'gl_FragColor = vec4(hazeTo(col, cameraPosition, vSeen) * uThrough * vec3(0.9, 1.0, 0.97), imageShare);'],
    ]),
  });
}
