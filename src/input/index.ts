import type { Command, Input } from './contract';

/** Keyboard only for now. Gamepad, pointer look and touch join it here. */
export function createInput(_surface: HTMLElement, command: (c: Command) => void): Input {
  const held = new Set<string>();
  const once: Record<string, Command> = { KeyE: 'pulse', KeyP: 'photo', KeyM: 'atlas', KeyC: 'codex', Escape: 'menu', Enter: 'begin' };
  const down = (e: KeyboardEvent) => {
    if (e.repeat) return;
    held.add(e.code);
    const c = once[e.code];
    if (c) command(c);
    else command('begin');
  };
  const up = (e: KeyboardEvent) => held.delete(e.code);
  addEventListener('keydown', down);
  addEventListener('keyup', up);
  const on = (...codes: string[]) => (codes.some((c) => held.has(c)) ? 1 : 0);
  return {
    device: 'keyboard',
    read: () => ({
      steer: on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft'),
      throttle: on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown'),
      ascend: on('Space'),
      dive: on('ShiftLeft', 'ShiftRight'),
      pulse: false,
      look: { yaw: 0, pitch: 0 },
    }),
    readPhoto: () => ({ yaw: 0, pitch: 0, zoom: 0, lens: 0, lift: 0 }),
    dispose() {
      removeEventListener('keydown', down);
      removeEventListener('keyup', up);
    },
  };
}
