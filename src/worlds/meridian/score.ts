import { loop, recording } from '../../audio/recordings';
import { follow } from '../../audio/voices';
import type { Voice } from '../../journey/realm';
import type { MeridianState } from './world';

interface Manifest {
  sampleRate: number;
  pad: number;
  stems: Record<string, { file: string; loopSamples: number; gain: number }>;
  oneShots: { restart: { file: string; downbeat: number } };
  states: Record<string, string[]>;
}

/** Recorded layers start on one audio frame. Their different loop lengths
 * then move against one another independently of network and decode order. */
export class Score implements Voice {
  readonly scored = true;
  ready;
  private readonly sources: AudioBufferSourceNode[] = [];
  private readonly stems = new Map<string, GainNode>();
  private manifest?: Manifest;
  private restartEnds?: number;
  private stopped = false;

  constructor(private readonly state: MeridianState, private readonly context: BaseAudioContext, private readonly out: AudioNode) {
    this.ready = this.load().catch(error => console.warn(error));
  }

  private async load(): Promise<void> {
    const response = await fetch(import.meta.env.BASE_URL + 'music/world-1/manifest.json');
    if (!response.ok) throw new Error(`Could not load the score (${response.status})`);
    const m = await response.json() as Manifest;
    const ctx = this.context;
    const tracks = await Promise.all(Object.entries(m.stems).map(async ([id, stem]) => {
      const buffer = await recording(ctx, 'world-1/' + stem.file).catch(error => console.warn(error));
      return { id, stem, buffer };
    }));
    if (this.stopped) return;
    const start = ctx.currentTime + 0.06;
    const amber = new BiquadFilterNode(ctx, { type: 'lowshelf', frequency: 320, gain: 1.6 });
    amber.connect(this.out);
    for (const { id, stem, buffer } of tracks) {
      if (!buffer) continue;
      const gain = new GainNode(ctx, { gain: 0 });
      gain.connect(amber);
      this.sources.push(loop(ctx, gain, buffer, start, m.pad / m.sampleRate, stem.loopSamples / m.sampleRate));
      this.stems.set(id, gain);
    }
    this.manifest = m;
  }

  private async restart(m: Manifest, at: number) {
    const shot = m.oneShots.restart;
    const buffer = await recording(this.context, 'world-1/' + shot.file);
    const offset = shot.downbeat + this.context.currentTime - at;
    if (this.stopped || offset >= buffer.duration) return;
    this.restartEnds = this.context.currentTime + buffer.duration - offset;
    const source = new AudioBufferSourceNode(this.context, { buffer });
    source.connect(new GainNode(this.context, { gain: 0.42 })).connect(this.out);
    this.sources.push(source);
    source.start(0, offset);
  }

  frame(): void {
    const { manifest: m, state } = this;
    if (!m) return;
    const restart = state.scene.restart;
    const time = this.context.currentTime;
    if (state.story.act === 'restart' && restart !== undefined && this.restartEnds === undefined) {
      this.restartEnds = 0;
      this.ready = this.restart(m, time - (state.time - restart)).catch(error => console.warn(error));
    }
    // The ring keeps turning long after the recording falls away.
    const playing = this.restartEnds !== undefined && time < this.restartEnds - 2;
    const act = playing ? 'restart' : state.voyager.run ? 'run' : ['bays', 'crown'].includes(state.story.act) ? 'before' : 'exploring';
    for (const [id, gain] of this.stems) {
      follow(gain.gain, m.states[act]!.includes(id) ? m.stems[id]!.gain : 0, time, act === 'run' ? 0.65 : 1.15);
    }
  }

  stop(): void {
    this.stopped = true;
    for (const s of this.sources) s.stop();
  }
}
