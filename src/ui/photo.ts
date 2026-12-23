import { BUTTONS, KEYS, type Keys } from '../input/bindings';
import { focalLength } from '../sim/photo';
import type { UiActions, UiState } from './contract';
import { button, el, Flag, replay, svg } from './dom';
import { keyCap, padCap, type PadGlyph } from './keymap';
import { closeButton } from './panel';

const IDLE_MS = 2600;

/** The lens ring: focal lengths engraved on a log scale, as on a zoom barrel. */
const FOCAL = { min: 11, max: 98, marks: [12, 16, 24, 35, 50, 70, 98], width: 168 };
const along = (mm: number) => (Math.log(mm / FOCAL.min) / Math.log(FOCAL.max / FOCAL.min)) * FOCAL.width;

function lensScale(): { node: SVGSVGElement; needle: SVGPathElement } {
  const node = svg('svg', { class: 'lens-scale', viewBox: `-6 -16 ${FOCAL.width + 12} 33`, 'aria-hidden': 'true' });
  let minor = '';
  for (let mm = FOCAL.min; mm <= FOCAL.max; mm *= 1.06) minor += `M${along(mm).toFixed(1)} 0 v3 `;
  node.append(svg('path', { class: 'lens-rule', d: `M0 0 H${FOCAL.width}` }), svg('path', { class: 'lens-minor', d: minor }));
  for (const mm of FOCAL.marks) {
    const x = along(mm).toFixed(1);
    node.append(svg('path', { class: 'lens-major', d: `M${x} 0 v6` }));
    const label = svg('text', { x, y: 15, class: 'lens-label' });
    label.textContent = String(mm);
    node.append(label);
  }
  const needle = svg('path', { class: 'lens-needle', d: 'M0 -1 V-9 M-3 -12 L0 -9 L3 -12' });
  node.append(needle);
  return { node, needle };
}

type Hint = readonly [label: string, keys: readonly Keys[], pad: readonly PadGlyph[]];
const HINTS: readonly Hint[] = [
  ['orbit', [KEYS.port, KEYS.starboard], ['R']],
  ['rise', [KEYS.ahead, KEYS.astern], ['L']],
  ['dolly', [KEYS.farther, KEYS.closer], ['LT', 'RT']],
  ['lens', [KEYS.wider, KEYS.longer], [BUTTONS.wider, BUTTONS.longer]],
  ['shutter', [KEYS.shutter], [BUTTONS.shutter]],
];

/**
 * A camera, not a menu: hairline thirds and corners, an engraved lens ring, a shutter and one quiet line of hints.
 * All of it stands aside when the hands are still, so the frame can be judged as it will be saved.
 */
export function createPhoto(root: HTMLElement, actions: UiActions) {
  const node = el('div', 'photo');
  const frame = el('div', 'photo-frame');
  frame.innerHTML =
    '<i class="third v1"></i><i class="third v2"></i><i class="third h1"></i><i class="third h2"></i>' +
    '<i class="corner tl"></i><i class="corner tr"></i><i class="corner bl"></i><i class="corner br"></i><i class="photo-centre"></i>';

  const fire = () => {
    actions.shutter();
    replay(wink, 'is-winking');
    replay(saved, 'is-shown');
    wake();
  };
  const shutter = button('', 'shutter', fire);
  shutter.setAttribute('aria-label', 'Take photograph');
  shutter.append(el('span', 'shutter-ring'));

  const hints = el('div', 'photo-hints');
  const keys = el('div', 'hint-row for-keys');
  const pad = el('div', 'hint-row for-pad');
  for (const [label, k, p] of HINTS) {
    const key = el('span', 'hint');
    key.append(...k.map(keyCap), document.createTextNode(label));
    const button = el('span', 'hint');
    button.append(...p.map(padCap), document.createTextNode(label));
    keys.append(key);
    pad.append(button);
  }
  const touch = el('div', 'hint-row for-touch');
  touch.append(el('span', 'hint', 'drag to orbit'), el('span', 'hint', 'pinch to move in'));
  hints.append(keys, pad, touch);

  const lens = el('div', 'photo-lens');
  const scale = lensScale();
  const readout = el('span', 'lens-readout');
  lens.append(readout, scale.node);

  const saved = el('p', 'photo-saved', 'Photograph saved');
  saved.setAttribute('role', 'status');
  saved.addEventListener('animationend', () => saved.classList.remove('is-shown'));

  const leave = closeButton('Leave', () => actions.open('none'), 'photo-leave');
  const wink = el('div', 'photo-wink');
  node.append(wink, frame, hints, lens, shutter, saved, leave);
  root.append(node);

  const shown = new Flag(node);
  const idle = new Flag(node, 'is-idle');
  let lastTouched = performance.now();
  const rig = [NaN, NaN, NaN, NaN, NaN];
  let mm = 0;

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
      const focal = Math.round(focalLength(photo.lens));
      if (focal !== mm) {
        mm = focal;
        readout.textContent = `${focal} mm`;
        scale.needle.setAttribute('transform', `translate(${along(Math.min(FOCAL.max, Math.max(FOCAL.min, focal))).toFixed(1)} 0)`);
      }
      return entered;
    },
    /** The shutter, pressed from a key or a pad button rather than on screen. */
    fire,
    shutter,
  };
}
