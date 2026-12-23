import { KEYS } from './bindings';
import type { Command } from './contract';
import type { Device, Scene } from './shape';

const MOVE = new Set<string>([...KEYS.ahead, ...KEYS.astern, ...KEYS.port, ...KEYS.starboard, ...KEYS.rise, ...KEYS.dive]);
const COMMANDS: Readonly<Record<string, Command>> = Object.fromEntries(
  (['pulse', 'photo', 'atlas', 'codex', 'menu'] as const).flatMap((c) => KEYS[c].map((code) => [code, c])),
);
const PHOTO = new Set<string>([...KEYS.closer, ...KEYS.farther, ...KEYS.wider, ...KEYS.longer, ...KEYS.shutter]);
const SHUTTER = new Set<string>(KEYS.shutter);
const ACTIVATES = new Set(['Space', 'Enter', 'NumpadEnter']);

/** Whether the focused element needs this key for itself: text and range inputs take every key, buttons take Space and Enter. */
function claimedBy(target: EventTarget | null, code: string): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable || target.closest('input, select, textarea')) return true;
  return ACTIVATES.has(code) && target.closest('button, a[href], summary, [role="button"], [role="slider"]') !== null;
}

export interface KeyboardHooks {
  command(c: Command): void;
  heard(device: Device, deliberate: boolean): void;
  scene(): Scene;
}

/** Held keys by physical position, so WASD works on every layout. */
export class Keyboard {
  private readonly held = new Set<string>();

  constructor(private readonly hooks: KeyboardHooks) {
    addEventListener('keydown', this.down);
    addEventListener('keyup', this.up);
  }

  /** 1 while either key is held. Two fixed slots, so reading every frame allocates nothing. */
  on(code: string, alternate = code): number {
    return this.held.has(code) || this.held.has(alternate) ? 1 : 0;
  }

  release(): void {
    this.held.clear();
  }

  dispose(): void {
    removeEventListener('keydown', this.down);
    removeEventListener('keyup', this.up);
  }

  private readonly down = (e: KeyboardEvent): void => {
    // Ctrl, Alt and Meta belong to the browser and the system.
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    const { code } = e;
    if (code !== 'Escape' && claimedBy(e.target, code)) return;
    const scene = this.hooks.scene();
    const ours = MOVE.has(code) || code in COMMANDS || code === 'Enter' || PHOTO.has(code);
    if (!ours) return;
    // Panels may scroll with the arrows; everywhere else the page must stay put.
    if (scene !== 'panel' && code !== 'Escape') e.preventDefault();
    this.hooks.heard('keyboard', true);
    if (e.repeat) return;
    this.held.add(code);
    const command = COMMANDS[code];
    if (scene === 'title' && (MOVE.has(code) || code === 'Enter')) this.hooks.command('begin');
    else if (scene === 'photo' && SHUTTER.has(code)) this.hooks.command('shutter');
    else if (command) this.hooks.command(command);
  };

  private readonly up = (e: KeyboardEvent): void => {
    this.held.delete(e.code);
  };
}
