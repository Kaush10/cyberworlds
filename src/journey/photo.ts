import { add, clamp, cross, norm, qAxis, qRot, sub } from '../sim/world/space';
import type { Eye } from '../sim/world/eye';
import { button, el } from './dom';
import type { Play } from './play';

/** Reframe a still moment without moving the follow camera or the simulation. */
export class Photo {
  readonly node = el('div', 'photo');
  private yaw = 0;
  private pitch = 0;
  private zoom = 1;

  constructor(private readonly play: Play, canvas: HTMLCanvasElement, close: () => void) {
    const zoom = (factor: number) => {
      this.zoom = clamp(this.zoom * factor, 0.25, 2);
      this.draw();
    };
    this.node.append(
      button('−', 'act', () => zoom(1.2)),
      button('+', 'act', () => zoom(1 / 1.2)),
      button('Save photo', 'act', () => {
        this.draw();
        canvas.toBlob((blob) => {
          if (!blob) return;
          const link = el('a');
          link.href = URL.createObjectURL(blob);
          link.download = play.realm.world.plan.id + '.png';
          link.click();
          setTimeout(() => URL.revokeObjectURL(link.href), 1000);
        });
      }),
      button('Close', 'act', close),
    );
    this.node.onpointerdown = (e) => {
      if (e.target === this.node) this.node.setPointerCapture(e.pointerId);
    };
    this.node.onpointermove = (e) => {
      if (!this.node.hasPointerCapture(e.pointerId)) return;
      this.yaw += e.movementX * 0.004;
      this.pitch = clamp(this.pitch + e.movementY * 0.004, -1.4, 1.4);
      this.draw();
    };
    this.node.onwheel = (e) => zoom(Math.exp(e.deltaY * 0.001));
    document.body.append(this.node);
    this.draw();
  }

  draw() {
    this.play.draw(0, ({ position, look, up, fov }: Eye) => {
      const forward = qRot(qAxis(up, this.yaw), norm(sub(look, position)));
      const pitch = qAxis(cross(forward, up), this.pitch);
      return { position, up: qRot(pitch, up), look: add(position, qRot(pitch, forward)), fov: clamp(fov * this.zoom, 14, 105) };
    });
  }
}
