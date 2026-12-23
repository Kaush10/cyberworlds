import { AnimationMixer, Group, type AnimationAction } from 'three';
import type { Model } from './assets';
import type { Piece, RenderContext } from './contract';
import { dress } from './monuments';
import type { Surfaces } from './surfaces';

/** The craft itself: pose, wings, lantern, pilgrim. */
export function createSkiff(ctx: RenderContext, surfaces: Surfaces, model: Model): Piece {
  const rig = new Group();
  rig.rotation.order = 'YXZ';
  rig.add(model.scene);
  dress(model.scene, surfaces, { value: 1 });
  ctx.scene.add(rig);
  const mixer = new AnimationMixer(model.scene);
  const wings: AnimationAction[] = model.clips.filter((c) => c.name === 'unfurl').map((c) => mixer.clipAction(c).play());
  return {
    update({ craft }) {
      rig.position.set(craft.x, craft.y, craft.z);
      rig.rotation.set(craft.pitch, craft.yaw, craft.roll);
      for (const w of wings) w.time = Math.min(Math.max(craft.unfurl, 0), 0.9999) * w.getClip().duration;
      mixer.update(0);
    },
    dispose: () => rig.removeFromParent(),
  };
}
