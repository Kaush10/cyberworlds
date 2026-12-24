import type { Voice } from '../../journey/realm';
import type { MeridianState } from './world';

interface Manifest {
  sampleRate: number;
  pad: number;
  stems: Record<string, { file: string; loopSamples: number }>;
  oneShots: Record<string, { file: string }>;
  states: Record<string, string[]>;
}

const BASE = `${import.meta.env.BASE_URL}music/world-1/`;
/** World I's score, the only one recorded: its stems, by the act. */
export class Score implements Voice {
  readonly scored = true;
  private readonly sources: AudioBufferSourceNode[] = [];
  private readonly stems = new Map<string, GainNode>();
  private readonly out: GainNode;
  private manifest: Manifest | undefined;
  private once = false;

  constructor(private readonly state: MeridianState, private readonly context: BaseAudioContext, out: AudioNode) {
    this.out = new GainNode(context, { gain: 1.1 });
    this.out.connect(out);
    void this.load();
  }

  private async clip(file: string): Promise<AudioBuffer> {
    const reply = await fetch(BASE + file);
    return this.context.decodeAudioData(await reply.arrayBuffer());
  }

  private play(buffer: AudioBuffer, to: AudioNode): AudioBufferSourceNode {
    const source = new AudioBufferSourceNode(this.context, { buffer });
    source.connect(to);
    this.sources.push(source);
    return source;
  }

  private async load(): Promise<void> {
    const m = (await (await fetch(`${BASE}manifest.json`)).json()) as Manifest;
    await Promise.all(
      Object.entries(m.stems).map(async ([id, stem]) => {
        const gain = new GainNode(this.context, { gain: 0 });
        gain.connect(this.out);
        const source = this.play(await this.clip(stem.file), gain);
        source.loop = true;
        source.loopStart = m.pad / m.sampleRate;
        source.loopEnd = (m.pad + stem.loopSamples) / m.sampleRate;
        source.start(0, source.loopStart);
        this.stems.set(id, gain);
      }),
    );
    this.manifest = m;
  }

  /** Brings up the stems the act asks for. */
  frame(): void {
    const { manifest: m, state } = this;
    if (!m) return;
    const restarting = state.story.act === 'restart' && state.scene.restart !== undefined;
    if (restarting && !this.once) {
      this.once = true;
      void this.clip(m.oneShots.restart!.file).then((buffer) => this.play(buffer, this.out).start());
    }
    const now = restarting ? 'restart' : state.voyager.run ? 'run' : ['bays', 'crown'].includes(state.story.act) ? 'before' : 'exploring';
    for (const [id, gain] of this.stems) gain.gain.setTargetAtTime(m.states[now]!.includes(id) ? 0.8 : 0, this.context.currentTime, now === 'run' ? 0.7 : 2);
  }

  stop(): void {
    for (const s of this.sources) s.stop();
    this.out.disconnect();
  }
}
