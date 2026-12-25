export async function recording(ctx: BaseAudioContext, file: string): Promise<AudioBuffer> {
  const response = await fetch(import.meta.env.BASE_URL + 'music/' + file);
  if (!response.ok) throw new Error(`Could not load ${file} (${response.status})`);
  return ctx.decodeAudioData(await response.arrayBuffer());
}

/** Both ends include a copy of the opposite end. Skip that padding on
 * the first pass as well as every repeat, even after resampling. */
export function loop(ctx: BaseAudioContext, to: AudioNode, buffer: AudioBuffer, start: number, pad: number, duration: number): void {
  const source = new AudioBufferSourceNode(ctx, { buffer, loop: true, loopStart: pad, loopEnd: pad + duration });
  source.connect(to);
  source.start(start, pad);
}
