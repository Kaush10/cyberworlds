import type { UiActions, UiState } from './contract';
import { button, el, Flag, replay } from './dom';
import { keycap } from './keymap';

const IDLE_MS = 2600;
/** Half the height of a full-frame sensor, for turning a vertical field of view into a focal length. */
const HALF_FRAME_MM = 12;

const focalLength = (fovDegrees: number): number => Math.round(HALF_FRAME_MM / Math.tan((fovDegrees * Math.PI) / 360));

/** A hairline viewfinder with thirds, the lens, a shutter and a hint row. All of it stands aside when the hands are still. */
export function createPhoto(root: HTMLElement, actions: UiActions) {
  const node = el('div', 'photo');
  const frame = el('div', 'photo-frame');
  frame.innerHTML =
    '<i class="third v1"></i><i class="third v2"></i><i class="third h1"></i><i class="third h2"></i>' +
    '<i class="corner tl"></i><i class="corner tr"></i><i class="corner bl"></i><i class="corner br"></i><i class="photo-centre"></i>';
  const lens = el('span', 'photo-lens');
  frame.append(lens);

  const shutter = button('', 'shutter', () => {
    actions.shutter();
    replay(wink, 'is-winking');
    wake();
  });
  shutter.setAttribute('aria-label', 'Take photograph');
  shutter.append(el('span', 'shutter-ring'));

  const hints = el('div', 'photo-hints');
  const row = (kind: 'key' | 'pad', items: readonly (readonly [string, readonly string[]])[]) => {
    const line = el('div', `hint-row hint-${kind}`);
    for (const [label, keys] of items) {
      const item = el('span', 'hint');
      keys.forEach((k) => item.append(keycap(k, kind)));
      item.append(document.createTextNode(label));
      line.append(item);
    }
    return line;
  };
  hints.append(
    row('key', [['orbit', ['A', 'D']], ['rise', ['W', 'S']], ['dolly', ['−', '+']], ['lens', ['Q', 'R']], ['leave', ['Esc']]]),
    row('pad', [['orbit', ['R']], ['rise', ['L']], ['dolly', ['LT', 'RT']], ['lens', ['LB', 'RB']], ['leave', ['B']]]),
  );
  const leave = button('Leave', 'act act-minor photo-leave', () => actions.open('none'));

  const wink = el('div', 'photo-wink');
  node.append(wink, frame, shutter, hints, leave);
  root.append(node);

  const shown = new Flag(node);
  const idle = new Flag(node, 'is-idle');
  let lastTouched = performance.now();
  const rig = [NaN, NaN, NaN, NaN, NaN];
  let mm = 0;
  let device = '';

  const wake = () => {
    lastTouched = performance.now();
    idle.set(false);
  };
  for (const type of ['pointermove', 'pointerdown', 'keydown', 'wheel'] as const) addEventListener(type, () => shown.value && wake(), { passive: true });

  return {
    /** Whether Photo Mode has just been entered, so the caller can hand it focus. */
    update(state: UiState): boolean {
      const entered = shown.set(state.panel === 'photo') && shown.value;
      if (!shown.value) return false;
      const { photo } = state;
      const moved =
        photo.yaw !== rig[0] || photo.pitch !== rig[1] || photo.distance !== rig[2] || photo.lens !== rig[3] || photo.lift !== rig[4];
      if (moved || entered) {
        rig[0] = photo.yaw;
        rig[1] = photo.pitch;
        rig[2] = photo.distance;
        rig[3] = photo.lens;
        rig[4] = photo.lift;
        wake();
      } else if (performance.now() - lastTouched > IDLE_MS) idle.set(true);
      const focal = focalLength(photo.lens);
      if (focal !== mm) {
        mm = focal;
        lens.textContent = `${focal} mm`;
      }
      if (state.device !== device) {
        device = state.device;
        hints.dataset.device = device;
      }
      return entered;
    },
    shutter,
  };
}
