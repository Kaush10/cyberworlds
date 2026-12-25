import { type Gamepads, PAD } from '../input/gamepad';
import { add, clamp, cross, norm, qAxis, qRot, sub } from '../sim/world/space';
import type { Eye } from '../sim/world/eye';
import { button, el } from './dom';
import type { Play } from './play';

/** The lens as a photographer names it: millimetres on a frame 24 high. */
const lens = (fov: number): string => `${Math.round(12 / Math.tan((fov * Math.PI) / 360))} mm`;
/** Seconds the bar says that a photo was saved. */
const TOLD = 1.8;

/** Reframe a still moment without moving the follow camera or the simulation. */
export class Photo {
  readonly node = el('div', 'photo');
  private yaw = 0;
  private pitch = 0;
  private zoom = 1;
  private readonly lens = el('output', 'photo-lens');
  private readonly saves = button('Save photo', 'act', () => this.save());
  private readonly grid = button('Grid', 'act', () => {
    this.grid.setAttribute('aria-pressed', String(this.node.classList.toggle('grid')));
  });

  constructor(private readonly play: Play, private readonly canvas: HTMLCanvasElement, private readonly close: () => void) {
    this.node.tabIndex = -1;
    this.node.setAttribute('role', 'dialog');
    this.node.setAttribute('aria-label', 'Photo mode');
    this.grid.setAttribute('aria-pressed', 'false');
    const wider = button('−', 'act', () => this.frame(0, 0, 1.2)), closer = button('+', 'act', () => this.frame(0, 0, 1 / 1.2));
    wider.setAttribute('aria-label', 'Wider');
    closer.setAttribute('aria-label', 'Closer');
    const zoom = el('div', 'photo-zoom'), bar = el('div', 'photo-bar');
    zoom.append(wider, this.lens, closer);
    this.saves.classList.add('photo-save');
    bar.append(zoom, this.grid, button('Reset', 'act', () => this.reset()), this.saves, button('Close', 'act', close));
    this.node.append(el('p', 'photo-hint', matchMedia('(pointer: coarse)').matches ? 'Drag to look, pinch to zoom' : 'Drag to look, scroll to zoom, Enter to save'), bar);
    const pointers = new Map<number, PointerEvent>();
    this.node.onpointerdown = (e) => {
      if (e.target !== this.node) return;
      this.node.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, e);
    };
    this.node.onlostpointercapture = (e) => pointers.delete(e.pointerId);
    this.node.onpointermove = (e) => {
      const last = pointers.get(e.pointerId);
      if (!last) return;
      pointers.set(e.pointerId, e);
      const other = [...pointers.values()].find((p) => p !== e);
      if (other) {
        const span = (p: PointerEvent) => Math.max(8, Math.hypot(p.clientX - other.clientX, p.clientY - other.clientY));
        this.frame(0, 0, span(last) / span(e));
      } else this.frame((e.clientX - last.clientX) * 0.004, (e.clientY - last.clientY) * 0.004);
    };
    this.node.onwheel = (e) => this.frame(0, 0, Math.exp(e.deltaY * 0.001));
    this.node.onkeydown = (e) => {
      const move = 0.04;
      if (e.key === 'ArrowLeft') this.frame(move, 0);
      else if (e.key === 'ArrowRight') this.frame(-move, 0);
      else if (e.key === 'ArrowUp') this.frame(0, move);
      else if (e.key === 'ArrowDown') this.frame(0, -move);
      else if (e.key === '-' || e.key === '=') this.frame(0, 0, e.key === '-' ? 1.1 : 1 / 1.1);
      else if (e.key === 'Enter' && e.target === this.node) this.save();
      else if (e.code === 'KeyR') this.reset();
      else if (e.code === 'KeyG') this.grid.click();
      else return;
      e.preventDefault();
      e.stopPropagation();
    };
    document.body.append(this.node);
    this.node.focus();
    this.draw();
  }

  poll(pads: Gamepads, dt: number) {
    if (pads.went(PAD.b)) return this.close();
    if (pads.went(PAD.a)) this.save();
    if (pads.went(PAD.x)) this.reset();
    if (pads.went(PAD.y)) this.grid.click();
    const { x, y } = pads.right;
    if (x || y || pads.lt || pads.rt) this.frame(-x * dt * 2, y * dt * 1.5, Math.exp((pads.lt - pads.rt) * dt));
  }

  private frame(x: number, y: number, factor = 1) {
    this.yaw += x * this.zoom;
    this.pitch = clamp(this.pitch + y * this.zoom, -1.4, 1.4);
    this.zoom = clamp(this.zoom * factor, 0.25, 2);
    this.draw();
  }

  private reset() {
    this.yaw = this.pitch = 0;
    this.zoom = 1;
    this.draw();
  }

  private save() {
    this.draw();
    this.canvas.toBlob((blob) => {
      if (!blob) return;
      const link = el('a');
      link.href = URL.createObjectURL(blob);
      link.download = this.play.realm.world.plan.id + '.png';
      link.click();
      this.saves.textContent = 'Saved';
      setTimeout(() => (this.saves.textContent = 'Save photo'), TOLD * 1000);
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    });
  }

  draw() {
    this.play.draw(0, ({ position, look, up, fov }: Eye) => {
      const forward = qRot(qAxis(up, this.yaw), norm(sub(look, position)));
      const pitch = qAxis(cross(forward, up), this.pitch);
      const wide = clamp(fov * this.zoom, 14, 105);
      this.lens.textContent = lens(wide);
      return { position, up: qRot(pitch, up), look: add(position, qRot(pitch, forward)), fov: wide };
    });
  }
}
