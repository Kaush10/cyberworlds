import type { WebGLRenderer } from 'three';

/**
 * A program is cheap to start and slow to finish: the driver links it on its own threads, and only asking for
 * its uniforms or its log waits, on the main thread, until it is done. three asks on first use, so drawing
 * with new programs links them one after another while the page freezes. These start them all first and
 * wait for them without blocking (KHR_parallel_shader_compile), so they link side by side behind the veil.
 */
const COMPLETION_STATUS_KHR = 0x91b1;

/** Lets the page paint and answer between steps of a long build. */
export const breathe = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/** Resolves once the driver has linked `programs`, never waiting on one, telling the share done as it goes. */
export async function linked(renderer: WebGLRenderer, programs: readonly { program: unknown }[], onProgress?: (ratio: number) => void): Promise<void> {
  const pending = new Set(programs.map((p) => p.program as WebGLProgram));
  if (renderer.extensions.has('KHR_parallel_shader_compile')) {
    const gl = renderer.getContext();
    while (pending.size > 0) {
      for (const p of pending) if (gl.getProgramParameter(p, COMPLETION_STATUS_KHR)) pending.delete(p);
      onProgress?.(1 - pending.size / programs.length);
      if (pending.size > 0) await new Promise((resolve) => setTimeout(resolve, 16));
    }
  }
  onProgress?.(1);
}

/**
 * Runs `draw` once with every draw turned into a compile, so each program starts as the variant it will
 * really be drawn as, under the target and state `draw` sets.
 */
export function dry(renderer: WebGLRenderer, draw: () => void): void {
  const render = renderer.render;
  renderer.render = (scene, camera) => void renderer.compile(scene, camera);
  try {
    draw();
  } finally {
    renderer.render = render;
  }
}

/** Runs `draw` dry, then waits until the programs it started are linked. */
export async function precompile(renderer: WebGLRenderer, draw: () => void, onProgress?: (ratio: number) => void): Promise<void> {
  const programs = renderer.info.programs!;
  const before = new Set(programs);
  dry(renderer, draw);
  await linked(
    renderer,
    programs.filter((p) => !before.has(p)),
    onProgress,
  );
}
