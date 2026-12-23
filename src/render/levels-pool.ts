import type { BufferGeometry } from 'three';
import { hasLevels, keepLevels, levelInput, type LevelInput } from './levels';
import type { LevelOutput } from './levels-worker';
import LevelsWorker from './levels-worker?worker';

/**
 * Works out the distance levels of every geometry the batches will draw, spread over a few workers, so the
 * main thread stays free to animate the loading bar. Batches made afterwards find the levels ready.
 */
export async function prepareLevels(geometries: Iterable<BufferGeometry>): Promise<void> {
  const jobs: { geometry: BufferGeometry; input: LevelInput }[] = [];
  for (const geometry of new Set(geometries)) {
    if (hasLevels(geometry)) continue;
    const input = levelInput(geometry);
    if (input) jobs.push({ geometry, input });
  }
  // Largest first, each to the least loaded worker, so all finish together.
  jobs.sort((a, b) => b.input.indices.length - a.input.indices.length);
  const lanes = Array.from({ length: Math.max(1, Math.min(4, navigator.hardwareConcurrency - 1)) }, () => ({ load: 0, jobs: [] as typeof jobs }));
  for (const job of jobs) {
    const lane = lanes.reduce((a, b) => (b.load < a.load ? b : a));
    lane.load += job.input.indices.length;
    lane.jobs.push(job);
  }
  await Promise.all(
    lanes
      .filter((lane) => lane.jobs.length > 0)
      .map(async (lane) => {
        const outputs = await simplifyInWorker(lane.jobs.map((j) => j.input));
        lane.jobs.forEach(({ geometry }, i) => {
          const { shape, look } = outputs[i]!;
          keepLevels(geometry, { shape, look: look ?? shape });
        });
      }),
  );
}

function simplifyInWorker(inputs: LevelInput[]): Promise<LevelOutput[]> {
  const worker = new LevelsWorker();
  return new Promise<LevelOutput[]>((resolve, reject) => {
    worker.onmessage = ({ data }: MessageEvent<LevelOutput[]>) => resolve(data);
    worker.onerror = (event) => reject(new Error(`Distance levels could not be built: ${event.message}`));
    const transfer = inputs.flatMap((i) => [i.indices.buffer, i.positions.buffer, ...(i.attributes ? [i.attributes.buffer] : [])]);
    worker.postMessage(inputs, { transfer });
  }).finally(() => worker.terminate());
}
