import { Color, Group, type Object3D, Mesh, MeshBasicMaterial, OctahedronGeometry, TorusGeometry } from 'three';
import type { Vec3 } from '../sim/world/space';
import type { Ear, WorldState } from '../sim/world/types';

/** A pair of brass hoops, a lit edge and a suspended seed. The inner hoop turns as the call takes hold. */
export function beacon(at: Vec3, radius: number, hue: string) {
  const group = new Group();
  group.position.set(at.x, at.y, at.z);
  const brass = new MeshBasicMaterial({ color: new Color(0.18, 0.105, 0.046) });
  const light = new MeshBasicMaterial();
  const colour = new Color(hue);
  const hoop = (r: number, tube: number, m = brass) => new Mesh(new TorusGeometry(r * radius, tube * radius, 8, 96), m);
  const inner = hoop(0.87, 0.035);
  inner.add(hoop(0.83, 0.018, light));
  const seed = new Mesh(new OctahedronGeometry(radius * 0.13), light);
  seed.scale.y = 2.6;
  group.add(hoop(1, 0.06), hoop(1.08, 0.012, light), inner, seed);
  return {
    group,
    update(time: number, power: number, active: boolean) {
      inner.rotation.y = (1 - power) * 1.2;
      seed.rotation.y = time * 0.7;
      seed.visible = power < 1;
      light.color.copy(colour).multiplyScalar(power * 6 + (active ? 2 + Math.sin(time * 2) : 0.28));
    },
  };
}

export function relays(parent: Object3D, ears: Ear[], hue: string) {
  const lamps = ears.map((ear) => {
    const lamp = beacon(ear.at, 8, hue);
    parent.add(lamp.group);
    return lamp;
  });
  return (state: WorldState) => {
    const next = ears.findIndex((e) => !state.ears.get(e.id)!.latched);
    lamps.forEach((lamp, i) => {
      const ear = ears[i]!, heard = state.ears.get(ear.id)!;
      const v = state.voyager.at;
      lamp.group.rotation.y = Math.atan2(v.x - ear.at.x, v.z - ear.at.z);
      lamp.update(state.time, heard.latched ? 1 : heard.held / ear.latchSeconds!, next === i);
    });
  };
}
