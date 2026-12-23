import { el, reducedMotion, svg } from './dom';
import { drawWordmark, inkWordmark } from './wordmark';

const HANDOFF_MS = 1400;

/**
 * The veil before a world exists. The wordmark is cut stroke by stroke as the world loads,
 * then glides into the title's corner so the first thing drawn becomes the title itself.
 */
export function createLoader(root: HTMLElement) {
  const node = el('div', 'loader');
  node.setAttribute('role', 'progressbar');
  node.setAttribute('aria-label', 'Loading the world');
  node.setAttribute('aria-valuemin', '0');
  node.setAttribute('aria-valuemax', '100');
  const mark = drawWordmark('loader-mark');
  // A tide gauge under the wordmark: the gold line rises along its graduations with the load.
  const gauge = svg('svg', { class: 'loader-gauge', viewBox: '0 0 521 12', 'aria-hidden': 'true' });
  const tide = svg('path', { class: 'gauge-tide', d: 'M0.5 6 H520.5', pathLength: 1 });
  gauge.append(
    svg('path', { class: 'gauge-rule', d: 'M0.5 6 H520.5' }),
    svg('path', { class: 'gauge-ticks', d: 'M0 6 H521', 'stroke-dasharray': '1 25' }),
    tide,
  );
  node.append(mark.node, gauge);
  root.append(node);

  let armed = true;
  let shown = false;
  let ratio = 0;
  inkWordmark(mark, 0);
  tide.style.strokeDashoffset = '1';

  const hide = () => {
    node.classList.remove('is-shown', 'is-leaving');
    mark.node.getAnimations().forEach((a) => a.cancel());
    shown = false;
  };

  return {
    /** The next load is a fresh arrival and should be veiled, not a quiet change of quality. */
    arm() {
      armed = true;
    },
    progress(next: number) {
      if (!armed) return;
      if (!shown) {
        shown = true;
        node.classList.add('is-shown');
        ratio = 0;
        inkWordmark(mark, 0);
        tide.style.strokeDashoffset = '1';
      }
      if (next <= ratio) return;
      ratio = next;
      inkWordmark(mark, ratio);
      tide.style.strokeDashoffset = String(1 - ratio);
      node.setAttribute('aria-valuenow', String(Math.round(ratio * 100)));
    },
    /** The world is ready. `into` is where the wordmark should come to rest, if anywhere. */
    finish(into: Element | null, done: () => void) {
      armed = false;
      if (!shown) return done();
      inkWordmark(mark, 1);
      node.classList.add('is-leaving');
      const from = mark.node.getBoundingClientRect();
      const to = into?.getBoundingClientRect();
      if (!to || to.width === 0 || reducedMotion()) {
        setTimeout(() => {
          hide();
          done();
        }, reducedMotion() ? 600 : HANDOFF_MS);
        return;
      }
      const scale = to.width / from.width;
      const glide = mark.node.animate(
        [{ transform: 'none' }, { transform: `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${scale})` }],
        { duration: HANDOFF_MS, easing: 'cubic-bezier(0.65, 0, 0.2, 1)', fill: 'forwards' },
      );
      glide.onfinish = () => {
        done();
        hide();
      };
    },
  };
}
