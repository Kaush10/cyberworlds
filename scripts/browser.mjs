// One way to start Chromium for every script: headless, on the real GPU, watching for anything that goes wrong.
import { chromium } from 'playwright';

const ANGLE = { win32: 'd3d11', darwin: 'metal' }[process.platform];
export const GPU = [ANGLE ? `--use-angle=${ANGLE}` : '--use-gl=angle', '--enable-gpu', '--ignore-gpu-blocklist'];

export const launch = (extra = []) =>
  chromium.launch({
    headless: true,
    channel: 'chromium',
    args: [...GPU, '--mute-audio', '--enable-precise-memory-info', '--autoplay-policy=no-user-gesture-required', ...extra],
  });

/** A busy machine can leave Chromium's goodbye unanswered. The process is killed on exit either way, so stop waiting. */
export const shut = (browser) => Promise.race([browser.close(), new Promise((resolve) => setTimeout(resolve, 6000))]);

/**
 * The built game does not read shader logs, because each read waits on the driver. This reads them for it:
 * every program is checked the first time it is drawn with, when its link has finished anyway, or when it
 * is thrown away, and a failure is reported as a console error with the driver's log.
 */
const checkShaders = () => {
  const P = WebGL2RenderingContext.prototype;
  const checked = new WeakSet();
  const check = (gl, program) => {
    if (!program || checked.has(program)) return;
    checked.add(program);
    if (gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    const logs = (gl.getAttachedShaders(program) ?? []).map((shader) => {
      const name = /#define SHADER_NAME (.*)/.exec(gl.getShaderSource(shader) ?? '')?.[1] ?? '';
      return `${name} ${gl.getShaderInfoLog(shader) ?? ''}`.trim();
    });
    console.error(`Shader error: ${gl.getProgramInfoLog(program) ?? ''} ${logs.join(' | ')}`);
  };
  for (const name of ['useProgram', 'deleteProgram']) {
    const original = P[name];
    P[name] = function (program) {
      check(this, program);
      return original.call(this, program);
    };
  }
};

/** Collects console errors, page errors, failed requests, HTTP errors and shader errors. */
export function watch(page, problems) {
  page.on('console', (m) => m.type() === 'error' && problems.push(`console: ${m.text().slice(0, 600)}`));
  page.on('pageerror', (e) => problems.push(`page: ${e.message}`));
  page.on('response', (r) => r.status() >= 400 && problems.push(`http ${r.status()}: ${r.url()}`));
  page.on('requestfailed', (r) => problems.push(`request failed: ${r.url()} ${r.failure()?.errorText}`));
  return page.addInitScript(checkShaders);
}
