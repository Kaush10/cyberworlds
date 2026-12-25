import { AdditiveBlending, Color, DoubleSide, Group, Mesh, PlaneGeometry, RingGeometry, ShaderMaterial, Vector3, type Object3D } from 'three';
import { clamp, damp, smoothstep } from '../sim/math';
import { earIndex, RESTS } from '../sim/world/signal';
import { dist, type Vec3 } from '../sim/world/space';
import type { WorldPlan, WorldState } from '../sim/world/types';

/** Metres tall the shaft stands over what comes next. */
const TALL = 260;
/** How wide the ring of a pulse opens, metres. It stays well short of the eye, and is gone before the next can begin. */
const OPENS = 9;
/** How much of the eye's distance the mark's width is, so that it reads from anywhere and never fills the view. */
const SHARE = 0.018;

const VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const glow = (body: string, uniforms: Record<string, { value: unknown }>) =>
  new ShaderMaterial({
    uniforms, vertexShader: VERT, transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending,
    fragmentShader: `uniform vec3 uHue; uniform float uPower, uDone; varying vec2 vUv; void main() { ${body} }`,
  });

/**
 * What shows the way in every world, and nothing else does: a shaft of light over the one next thing with a mark at its
 * foot that fills as the work there is done, and the ring that a call sends out. All of it comes and goes softly, and it
 * lights nothing but itself.
 */
export class Beacon {
  private readonly shaft: Mesh<PlaneGeometry, ShaderMaterial>;
  private readonly mark: Mesh<PlaneGeometry, ShaderMaterial>;
  private readonly ring: Mesh<RingGeometry, ShaderMaterial>;
  private readonly group = new Group();
  private readonly at = new Vector3();
  private id = '';
  private power = 0;

  constructor(parent: Object3D, hue: string) {
    const colour = new Color(hue).lerp(new Color('#fff1d6'), 0.55);
    const uniforms = () => ({ uHue: { value: colour }, uPower: { value: 0 }, uDone: { value: 0 } });
    this.shaft = new Mesh(new PlaneGeometry(1, 1).translate(0, 0.5, 0), glow(/* glsl */ `
      float x = abs(vUv.x * 2.0 - 1.0);
      float core = exp(-x * x * 60.0) + 0.22 * exp(-x * x * 7.0) * (1.0 - x);
      float up = smoothstep(0.0, 0.03, vUv.y) * pow(1.0 - vUv.y, 1.6);
      gl_FragColor = vec4(uHue * core * up * uPower, 1.0);`, uniforms()));
    // A ring with a seed of light in it; the arc fills clockwise from the top.
    this.mark = new Mesh(new PlaneGeometry(2, 2), glow(/* glsl */ `
      vec2 p = vUv * 2.0 - 1.0;
      float r = length(p), w = fwidth(r) + 0.012;
      float hoop = 1.0 - smoothstep(0.02, 0.02 + w, abs(r - 0.72));
      float turn = fract(atan(p.x, p.y) / 6.2831853 + 1.0);
      float full = step(turn, uDone);
      float seed = 1.0 - smoothstep(0.13, 0.13 + w * 1.5, abs(p.x) * 1.5 + abs(p.y));
      float halo = 0.24 * exp(-r * r * 5.0) * (1.0 - smoothstep(0.8, 1.0, r));
      gl_FragColor = vec4(uHue * (hoop * mix(0.55, 2.2, full) + seed * 1.6 + halo) * uPower, 1.0);`, uniforms()));
    this.ring = new Mesh(new RingGeometry(0.8, 1, 96, 1).rotateX(-Math.PI / 2), glow(/* glsl */ `
      float r = (length(vUv * 2.0 - 1.0) - 0.8) / 0.2;
      gl_FragColor = vec4(uHue * smoothstep(0.0, 0.7, r) * (1.0 - smoothstep(0.7, 1.0, r)) * uPower, 1.0);`, uniforms()));
    for (const m of [this.shaft, this.mark, this.ring]) (m.frustumCulled = false), (m.renderOrder = 15), this.group.add(m);
    parent.add(this.group);
  }

  update(plan: WorldPlan, state: WorldState, eye: Vec3, dt: number): void {
    const { goal, voyager, call, time } = state;
    // The old light goes out before the new one is lit, so nothing jumps across the sky.
    const same = goal?.id === this.id;
    this.power = damp(this.power, goal && same && !state.shot ? 1 : 0, same ? 1.6 : 4, dt);
    if (goal && !same && this.power < 0.02) this.id = goal.id;
    if (goal && same) this.at.set(goal.at.x, goal.at.y, goal.at.z);
    const { shaft, mark, ring, at } = this;
    const lit = this.power > 0.004;
    shaft.visible = mark.visible = lit;
    if (lit) {
      const away = dist(eye, at);
      const turn = Math.atan2(eye.x - at.x, eye.z - at.z);
      const wide = Math.max(2.4, away * SHARE);
      // Close to, it draws back so as never to stand in the way of what it marks; the shaft does at any height.
      const near = smoothstep(18, 90, away);
      shaft.position.copy(at);
      shaft.rotation.y = turn;
      shaft.scale.set(wide * 1.6, TALL + away * 0.12, 1);
      shaft.material.uniforms.uPower!.value = this.power * 0.9 * smoothstep(18, 90, Math.hypot(at.x - eye.x, at.z - eye.z));
      mark.position.copy(at);
      mark.lookAt(eye.x, eye.y, eye.z);
      mark.scale.setScalar(wide * 1.5 * (1 + 0.03 * Math.sin(time * 1.7)));
      const ear = this.id === goal?.id && goal.ear !== undefined ? state.ears.get(goal.ear)! : undefined;
      const takes = ear && earIndex(plan).get(goal!.ear!)!.latchSeconds;
      mark.material.uniforms.uDone!.value = ear && takes ? clamp(ear.held / takes, 0, 1) : 0;
      mark.material.uniforms.uPower!.value = this.power * smoothstep(6, 19, away) * (0.35 + 0.65 * near);
    }

    const t = call ? (time - call.born) / RESTS : 1;
    ring.visible = t < 1;
    if (!ring.visible) return;
    const onWater = voyager.touch.medium === 'water';
    ring.position.set(voyager.at.x, onWater ? (plan.waterline ?? 0) + 0.25 : voyager.at.y - 1.2, voyager.at.z);
    ring.scale.setScalar(3 + (OPENS - 3) * (1 - (1 - t) ** 2));
    ring.material.uniforms.uPower!.value = 0.32 * smoothstep(0, 0.3, t) * (1 - smoothstep(0.25, 1, t)) ** 2
      * smoothstep(2, 10, dist(eye, ring.position) - ring.scale.x);
  }
}
