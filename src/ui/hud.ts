import { BUTTONS, KEYS } from '../input/bindings';
import type { GameEvent } from '../sim/game';
import { wrapAngle } from '../sim/math';
import type { Bearing, UiState } from './contract';
import { el, Flag, svg } from './dom';
import { keyName, padName } from './keymap';

/** Half the bearing span the arc shows, in radians. */
const FIELD = 1.2;
const SAG = 22;
const TOP = 14;
/** Rise, in metres, above which a glyph carries a tick. */
const TICK_RISE = 16;
const RETIRE_AFTER = 3;
/** A heading changing faster than this, in radians per second, is a turn the compass should answer. */
const TURN_RATE = 0.35;
/** Seconds the compass lingers once a turn has settled. */
const TURN_LINGER = 2.4;
const PULSE_GLYPH = { keyboard: keyName(KEYS.pulse), gamepad: padName(BUTTONS.pulse) } as const;
const RETIRED_KEY = 'cyberworlds.pulses';

const smooth = (edge0: number, edge1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

const GLYPHS: Record<Bearing['kind'], string> = {
  relay: '<circle class="g-line" r="5.2"/><circle class="g-core" r="1.9"/>',
  conduit: '<path class="g-line g-fill" d="M0 -5 L4 0 L0 5 L-4 0 Z"/>',
  gate: '<path class="g-line" d="M-6 4 V0 A6 6 0 0 1 6 0 V4 M-8.5 4 H8.5"/><circle class="g-core" cy="0.5" r="1.4"/>',
};

/** One mark on the arc. It writes to the DOM only when what it shows has changed. */
class Mark {
  readonly node = el('div', 'hud-mark');
  private x = NaN;
  private y = NaN;
  private turn = NaN;
  private alpha = -1;
  private readonly lit = new Flag(this.node, 'is-lit');
  private readonly above = new Flag(this.node, 'is-above');
  private readonly below = new Flag(this.node, 'is-below');

  constructor(kind: Bearing['kind']) {
    this.node.dataset.kind = kind;
    this.node.innerHTML = `<svg viewBox="-10 -10 20 20" aria-hidden="true">${GLYPHS[kind]}<path class="g-tick" d="M-2.5 -7.5 L0 -10 L2.5 -7.5"/><path class="g-tick g-down" d="M-2.5 7.5 L0 10 L2.5 7.5"/></svg>`;
  }

  place(x: number, y: number, turn: number, alpha: number, b: Bearing): void {
    if (!(Math.abs(x - this.x) <= 0.25 && Math.abs(y - this.y) <= 0.25 && Math.abs(turn - this.turn) <= 0.004)) {
      this.x = x;
      this.y = y;
      this.turn = turn;
      this.node.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${turn.toFixed(3)}rad)`;
    }
    const a = Math.round(alpha * 50) / 50;
    if (a !== this.alpha) {
      this.alpha = a;
      this.node.style.opacity = String(a);
    }
    this.lit.set(b.lit);
    const steep = Math.abs(b.rise) > TICK_RISE && Math.abs(b.rise) > b.distance * 0.2;
    this.above.set(steep && b.rise > 0);
    this.below.set(steep && b.rise < 0);
  }

  hide(): void {
    if (this.alpha === 0) return;
    this.alpha = 0;
    this.node.style.opacity = '0';
  }
}

function readRetired(): number {
  try {
    return Number(localStorage.getItem(RETIRED_KEY)) || 0;
  } catch {
    return 0;
  }
}

function writeRetired(count: number): void {
  try {
    localStorage.setItem(RETIRED_KEY, String(count));
  } catch {
    // Storage is blocked: the glyph simply returns next visit.
  }
}

/**
 * A hairline meridian arc across the top of the sky with a mark for every relay, tuning stone and the gate,
 * and a single breathing glyph for the pulse when one would be answered. Both fall silent when not needed.
 */
export function createHud(root: HTMLElement) {
  const node = el('div', 'hud');
  node.setAttribute('aria-hidden', 'true');
  const arc = el('div', 'hud-arc');
  const chart = svg('svg', { class: 'hud-scale' });
  const line = svg('path', { class: 'hud-line' });
  const minor = svg('path', { class: 'hud-minor' });
  const major = svg('path', { class: 'hud-major' });
  const lubber = svg('path', { class: 'hud-lubber' });
  chart.append(line, minor, major, lubber);
  arc.append(chart);
  node.append(arc);

  const pulse = el('div', 'pulse-hint');
  const pulseKey = el('span', 'pulse-key');
  pulse.append(el('span', 'pulse-ring'), pulseKey);
  node.append(pulse);
  root.append(node);

  const marks = new Map<string, Mark>();
  const seen = new Set<string>();
  const shown = new Flag(node);
  const quiet = new Flag(node, 'is-quiet');
  const pulsing = new Flag(pulse);
  let width = 0;
  let radius = 1;
  let reach = 0;
  let length = 0;
  let presence = 0;
  let written = -1;
  let offset = NaN;
  let last = performance.now();
  let used = readRetired();
  let glyph = '';
  let heading = NaN;
  let swing = 0;
  let turning = 0;

  const layout = () => {
    width = arc.clientWidth;
    radius = (width * width) / 4 / (2 * SAG) + SAG / 2;
    reach = Math.asin(Math.min(1, width / 2 / radius));
    length = 2 * radius * reach;
    const d = `M0 ${TOP + SAG} A${radius} ${radius} 0 0 1 ${width} ${TOP + SAG}`;
    chart.setAttribute('viewBox', `0 0 ${width} ${TOP + SAG + 22}`);
    for (const p of [line, minor, major]) p.setAttribute('d', d);
    const step = length / ((FIELD * 2 * 180) / Math.PI / 5);
    minor.setAttribute('stroke-dasharray', `0.9 ${(step - 0.9).toFixed(2)}`);
    major.setAttribute('stroke-dasharray', `0.9 ${(step * 6 - 0.9).toFixed(2)}`);
    lubber.setAttribute('d', `M${width / 2 - 3.5} ${TOP + 20} L${width / 2} ${TOP + 15} L${width / 2 + 3.5} ${TOP + 20}`);
    offset = NaN;
  };
  new ResizeObserver(layout).observe(arc);

  /** Where on the arc a bearing falls, and how far the arc has turned there. */
  const onArc = (angle: number, out: { x: number; y: number; turn: number }) => {
    const turn = (angle / FIELD) * reach;
    out.x = width / 2 + radius * Math.sin(turn);
    out.y = TOP + radius * (1 - Math.cos(turn));
    out.turn = turn;
  };
  const at = { x: 0, y: 0, turn: 0 };

  return {
    update(state: UiState) {
      const now = performance.now();
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const flying = state.phase === 'playing' && state.panel === 'none';
      shown.set(flying);
      pulsing.set(flying && state.canWake && used < RETIRE_AFTER && state.device !== 'touch');
      const key = state.device === 'gamepad' ? PULSE_GLYPH.gamepad : PULSE_GLYPH.keyboard;
      if (key !== glyph) {
        glyph = key;
        pulseKey.textContent = key;
        pulse.classList.toggle('is-pad', state.device === 'gamepad');
      }
      if (!flying || width === 0) {
        heading = NaN;
        return;
      }

      // The arc answers a turn: it rises while the heading swings, lingers a moment, then leaves the picture.
      // The swing is smoothed over a quarter second, so one uneven frame cannot read as a turn.
      const yaw = state.craft.yaw;
      const step = Number.isNaN(heading) ? 0 : Math.abs(wrapAngle(yaw - heading));
      heading = yaw;
      swing += step * 4 - swing * Math.min(1, dt * 4);
      turning = swing > TURN_RATE ? TURN_LINGER : Math.max(0, turning - dt);

      // The ticks turn with the craft, so the arc reads as an instrument rather than a sticker.
      const turned = ((-state.craft.yaw * 180) / Math.PI / (FIELD * 2 * 57.2958)) * length;
      if (!(Math.abs(turned - offset) <= 0.2)) {
        offset = turned;
        minor.style.strokeDashoffset = turned.toFixed(1);
        major.style.strokeDashoffset = turned.toFixed(1);
      }

      let wanted = 0;
      seen.clear();
      for (const b of state.bearings) {
        let mark = marks.get(b.id);
        if (!mark) {
          mark = new Mark(b.kind);
          marks.set(b.id, mark);
          arc.append(mark.node);
        }
        seen.add(b.id);
        const side = Math.abs(b.angle);
        const inField = smooth(FIELD, FIELD * 0.82, side);
        const near = smooth(760, 340, b.distance);
        if (inField === 0 || near === 0) {
          mark.hide();
          continue;
        }
        onArc(Math.max(-FIELD, Math.min(FIELD, b.angle)), at);
        const settled = b.kind === 'gate' ? !b.lit || state.world.gate === 'crossed' : b.lit;
        mark.place(at.x, at.y, at.turn, inField * near * (settled ? 0.55 : 1), b);
        if (!settled) wanted = Math.max(wanted, inField * smooth(420, 260, b.distance));
      }
      for (const [id, mark] of marks) if (!seen.has(id)) mark.hide();

      if (turning > 0) wanted = Math.max(wanted, Math.min(1, turning / 0.6));
      presence += (wanted - presence) * Math.min(1, dt * (wanted > presence ? 3 : 0.9));
      const alpha = Math.round(presence * 40) / 40;
      if (alpha !== written) {
        written = alpha;
        arc.style.opacity = String(alpha);
      }
    },
    event(event: GameEvent, state: UiState) {
      if (event.kind === 'pulse' && state.canWake && used < RETIRE_AFTER) writeRetired(++used);
    },
    /** Steps back while an inscription is being read. */
    hush(on: boolean) {
      quiet.set(on);
    },
  };
}
