import { buildLevels, levelsReady, type LevelInput, type Simplified } from './levels';

/** What the worker answers per input: the shape levels, and the look levels unless they are the same ones. */
export interface LevelOutput {
  shape: Simplified[];
  look: Simplified[] | null;
}

/** Simplifies geometries off the main thread. Receives LevelInputs, answers with one LevelOutput each, in order. */
self.onmessage = ({ data }: MessageEvent<LevelInput[]>) => {
  // A rejection never reaches the page, but an error thrown from a timer does.
  answer(data).catch((error) => setTimeout(() => {
    throw error;
  }));
};

async function answer(inputs: LevelInput[]): Promise<void> {
  await levelsReady;
  const outputs: LevelOutput[] = inputs.map((input) => {
    const { shape, look } = buildLevels(input);
    return { shape, look: look === shape ? null : look };
  });
  const transfer = outputs.flatMap(({ shape, look }) => [...shape, ...(look ?? [])].map((l) => l.indices.buffer));
  postMessage(outputs, { transfer });
}
