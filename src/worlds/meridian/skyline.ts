import { Color, Group, InstancedMesh, LatheGeometry, Matrix4, Mesh, Quaternion, TorusGeometry, Vector2, Vector3 } from 'three';
import { lampPoints, type Shared, stoneMaterial } from '../../render/matter';
import { rng } from '../../sim/world/space';
import { HARBOURS } from './beam';

/** The cities the sea took, on the shelf under the hills: middle bearing (from east toward south, degrees), how far off, how wide, how high, spires. */
const CITIES = [
  { bearing: -112, far: 4350, wide: 1500, high: 520, spires: 15 },
  { bearing: -158, far: 4500, wide: 1200, high: 430, spires: 12 },
  { bearing: -62, far: 4300, wide: 1100, high: 400, spires: 10 },
  { bearing: 24, far: 4500, wide: 1200, high: 470, spires: 11 },
  { bearing: 96, far: 4700, wide: 1300, high: 440, spires: 11 },
  { bearing: 158, far: 4500, wide: 1100, high: 420, spires: 10 },
] as const;
/** Sisters of the great ring that never rose again: bearing, how far off, radius, how far each has sunk, and the lean of it. */
const RINGS = [
  { bearing: -141, far: 5000, r: 560, sunk: 0.42, lean: 0.34 },
  { bearing: -86, far: 4700, r: 330, sunk: 0.25, lean: -0.2 },
  { bearing: 60, far: 5200, r: 520, sunk: 0.35, lean: 0.25 },
] as const;
/** Lit windows up each spire. */
const WINDOWS = 7;

/** A spire one metre high: a stepped drum, a gallery, a long shaft and its finial. */
const spire = () => new LatheGeometry([[0.13, -0.05], [0.13, 0.1], [0.105, 0.11], [0.1, 0.33], [0.125, 0.34], [0.125, 0.36], [0.075, 0.38], [0.066, 0.64], [0.09, 0.655], [0.09, 0.675], [0.05, 0.69], [0.036, 0.83], [0.006, 1]].map(([x, y]) => new Vector2(x, y)), 8);

/** The rock each cluster of them stands on, cut in steps, one metre across and one high. */
const terrace = () => new LatheGeometry([[0.5, -0.1], [0.47, 0.22], [0.38, 0.24], [0.35, 0.55], [0.26, 0.57], [0.23, 1], [0, 1.02]].map(([x, y]) => new Vector2(x, y)), 9);

/** What stands between the bay and the hills: drowned cities and fallen rings, seen through kilometres of evening. Their windows wake with the ring. */
export function skyline(shared: Shared): { group: Group; kindle: (rise: number) => void } {
  const group = new Group();
  group.name = 'skyline';
  const stone = stoneMaterial(shared, { albedo: [0.27, 0.215, 0.19], grain: 0.4 });
  const random = rng(29), up = new Vector3(0, 1, 0);
  const lights: number[] = [], shapes = [spire(), terrace()] as const;
  for (const { bearing, far, wide, high, spires } of CITIES) {
    const a = (bearing * Math.PI) / 180;
    const [out, along] = [new Vector3(Math.cos(a), 0, Math.sin(a)), new Vector3(-Math.sin(a), 0, Math.cos(a))];
    const facing = new Quaternion().setFromAxisAngle(up, -a);
    const towers: Matrix4[] = [], rocks: Matrix4[] = [];
    for (let i = 0; i < spires; i++) {
      // Tallest in the middle, so a city reads as one crown from across the bay.
      const s = (i + 0.2 + random() * 0.6) / spires * 2 - 1;
      const tall = high * (0.3 + 0.7 * (1 - Math.abs(s)) ** 1.3) * (0.7 + 0.45 * random());
      const thick = tall * (0.55 + 0.5 * random());
      const at = out.clone().multiplyScalar(far + (random() - 0.5) * 420).addScaledVector(along, (s * wide) / 2);
      towers.push(new Matrix4().compose(at, facing, new Vector3(thick, tall, thick)));
      if (i % 2) rocks.push(new Matrix4().compose(at.clone().setY(0), facing, new Vector3(170 + 110 * random(), tall * (0.12 + 0.1 * random()), (wide / spires) * 2.6)));
      for (let k = 0; k < WINDOWS; k++) {
        const y = tall * (0.08 + 0.58 * random()), side = (random() - 0.5) * thick * 0.13;
        lights.push(at.x - out.x * thick * 0.13 + along.x * side, y, at.z - out.z * thick * 0.13 + along.z * side);
      }
    }
    // Each city by itself, so that those behind the eye are not drawn.
    [towers, rocks].forEach((list, k) => {
      const mesh = new InstancedMesh(shapes[k], stone, list.length);
      list.forEach((m, i) => mesh.setMatrixAt(i, m));
      group.add(mesh);
    });
  }
  for (const { bearing, far, r, sunk, lean } of RINGS) {
    const a = (bearing * Math.PI) / 180;
    const ring = new Mesh(new TorusGeometry(r, r * 0.045, 6, 56), stone);
    ring.position.set(far * Math.cos(a), r * (1 - 2 * sunk), far * Math.sin(a));
    ring.rotation.set(lean, Math.PI / 2 - a + 0.35, 0, 'YXZ');
    group.add(ring);
  }
  // And those of the far harbours, which still stand.
  const standing = new InstancedMesh(new TorusGeometry(1, 0.055, 6, 56), stone, HARBOURS.length);
  HARBOURS.forEach(({ bearing, far, r }, i) => {
    const a = (bearing * Math.PI) / 180;
    standing.setMatrixAt(i, new Matrix4().makeRotationY(Math.PI / 2 - a + 0.3 * Math.sin(i * 2.1)).scale(new Vector3(r, r, r)).setPosition(far * Math.cos(a), 0.62 * r, far * Math.sin(a)));
  });
  group.add(standing);
  const glimmer = new Color(5, 2.5, 0.85);
  const lamps = lampPoints(shared, lights, 9, glimmer);
  group.add(lamps);
  return { group, kindle: (rise) => void glimmer.setRGB(5, 2.5, 0.85).multiplyScalar(0.55 + 2.2 * rise) };
}
