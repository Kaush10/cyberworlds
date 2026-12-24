import type { Hands } from '../../sim/world/voyager';
import type { CloudLight } from './light';
import type { Answer, Size, Told } from './messages';

/** Pixels to a point the cloud is drawn with at the most: it has no fine edge but the Voyager's. */
const RATIO = 1.5;

/**
 * The cloud between two worlds, over the page. It is drawn by a thread of its own on a canvas of its own, so it goes on
 * smoothly while the page builds a whole world beneath it, and the Voyager in it answers the hands from the first frame.
 */
export class Crossing {
  readonly canvas = document.createElement('canvas');
  /** Whether anything of it is to be seen. */
  up: boolean;
  private worker?: Worker;
  readonly shown: Promise<void>;
  private readonly waiting = new Map<Answer, (() => void)[]>();

  constructor(light?: CloudLight) {
    this.canvas.className = 'crossing';
    this.up = !!light;
    this.canvas.hidden = !light;
    this.shown = light ? this.when('shown') : Promise.resolve();
    if (light) this.begin(light);
  }

  private begin(light: CloudLight): void {
    this.worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    this.worker.onmessage = ({ data }: MessageEvent<Answer>) => {
      if (data === 'gone') this.canvas.hidden = !(this.up = false);
      for (const done of this.waiting.get(data) ?? []) done();
      this.waiting.delete(data);
    };
    const canvas = this.canvas.transferControlToOffscreen();
    const model = new URL(`${import.meta.env.BASE_URL}models/voyager.glb`, location.href).href;
    this.tell({ kind: 'begin', canvas, size: size(), light, model }, [canvas]);
    addEventListener('resize', () => this.tell({ kind: 'size', size: size() }));
  }

  private tell(what: Told, moved: Transferable[] = []): void {
    this.worker!.postMessage(what, moved);
  }

  private when(answer: Answer): Promise<void> {
    return new Promise((done) => this.waiting.set(answer, [...(this.waiting.get(answer) ?? []), done]));
  }

  hands(hands: Hands): void {
    this.tell({ kind: 'hands', hands });
  }

  light(light: CloudLight): void {
    this.tell({ kind: 'light', light });
  }

  /** Comes over the world beneath; done when nothing of that is left to see. */
  over(light: CloudLight): Promise<void> {
    if (!this.worker) this.begin(light);
    this.canvas.hidden = !(this.up = true);
    this.tell({ kind: 'over', light });
    return this.when('hidden');
  }

  /** Into the thick of it, where one world can be put for another. */
  thicken(): Promise<void> {
    this.tell({ kind: 'thicken' });
    return this.when('thick');
  }

  /** Tears open on what stands beneath. */
  part(): Promise<void> {
    this.tell({ kind: 'part' });
    return this.when('gone');
  }
}

const size = (): Size => ({ width: innerWidth, height: innerHeight, ratio: Math.min(devicePixelRatio, RATIO) });
