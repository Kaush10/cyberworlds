import { Color, Group, type Object3D, type Vector3, Mesh, MeshBasicMaterial, OctahedronGeometry, ShaderMaterial, TorusGeometry } from 'three';
import { smoothstep } from '../sim/math';
import type { Vec3 } from '../sim/world/space';
import type { Ear, WorldState } from '../sim/world/types';

/** How much of its size a relay keeps as the eye comes up to it: it folds away before the eye goes through, or its glow would fill the screen. */
export const givesWay = (eye: Vector3, at: Vector3, radius: number): number => smoothstep(radius * 1.1, radius * 2.4, eye.distanceTo(at));

/** A pair of brass hoops, a lit edge and a suspended seed. The inner hoop turns as the call takes hold. */
export function beacon(at: Vec3, radius: number, hue: string) {
  const group = new Group();
  group.position.set(at.x, at.y, at.z);
  const brass = new ShaderMaterial({
    vertexShader: /* glsl */ `
      varying vec3 vN;
      varying vec2 vDial;
      void main() {
        vN = normalMatrix * normal;
        vDial = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vN;
      varying vec2 vDial;
      void main() {
        vec3 n = normalize(vN);
        float sun = max(dot(n, normalize(vec3(-0.45, 0.74, 0.51))), 0.0);
        float tick = abs(fract(vDial.x * 72.0 + 0.5) - 0.5);
        float edge = fwidth(vDial.x) * 72.0;
        float mark = (1.0 - smoothstep(0.03, 0.06 + edge, tick)) * (1.0 - smoothstep(0.08, 0.42, edge));
        float band = abs(vDial.y - 0.25);
        vec3 bronze = mix(vec3(0.043, 0.021, 0.012), vec3(0.37, 0.19, 0.061), 0.25 + 0.75 * sun);
        bronze *= 1.0 - mark * 0.85 * smoothstep(0.025, 0.055, band);
        bronze += vec3(0.68, 0.49, 0.28) * (pow(sun, 18.0) + 0.55 * pow(max(1.0 - abs(n.z), 0.0), 3.0));
        gl_FragColor = vec4(bronze, 1.0);
      }`,
  });
  const light = new MeshBasicMaterial();
  const colour = new Color(hue);
  const hoop = (r: number, tube: number, m: ShaderMaterial | MeshBasicMaterial = brass) => new Mesh(new TorusGeometry(r * radius, tube * radius, 8, 72), m);
  const inner = hoop(0.87, 0.035);
  inner.add(hoop(0.83, 0.018, light));
  const seed = new Mesh(new OctahedronGeometry(radius * 0.13), light);
  seed.scale.y = 2.6;
  group.add(hoop(1, 0.06), hoop(1.08, 0.012, light), inner, seed);
  let first = true, caught = false, lit = -4;
  return {
    group,
    update(time: number, power: number, active: boolean) {
      if (!first && !caught && power >= 1) lit = time;
      first = false;
      caught = power >= 1;
      const age = time - lit;
      const pulse = Math.min(1, age * 2) * Math.exp(-age * 1.6);
      inner.rotation.y = (1 - power) * 1.2 + pulse * Math.sin(age * 4) * 0.42;
      inner.scale.setScalar(1 + pulse * Math.sin(age * 3) * 0.13);
      seed.rotation.y = time * 0.7;
      seed.visible = power < 1;
      light.color.copy(colour).multiplyScalar(power * 3.6 + pulse * 3 + (active ? 2 + Math.sin(time * 2) : 0.28));
    },
  };
}

export function relays(parent: Object3D, ears: Ear[], hue: string) {
  const radius = 8;
  const lamps = ears.map((ear) => {
    const lamp = beacon(ear.at, radius, hue);
    parent.add(lamp.group);
    return lamp;
  });
  return (state: WorldState, eye: Vector3) => {
    const next = ears.findIndex((e) => !state.ears.get(e.id)!.latched);
    lamps.forEach((lamp, i) => {
      const ear = ears[i]!, heard = state.ears.get(ear.id)!;
      const v = state.voyager.at;
      lamp.group.rotation.y = Math.atan2(v.x - ear.at.x, v.z - ear.at.z);
      lamp.group.scale.setScalar(Math.max(1e-3, givesWay(eye, lamp.group.position, radius)));
      lamp.update(state.time, heard.latched ? 1 : heard.held / ear.latchSeconds!, next === i);
    });
  };
}
