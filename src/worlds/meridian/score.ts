import type { Voice } from '../../journey/realm';
import type { MeridianState, MeridianWorld } from './world';

interface Manifest {
  sampleRate: number;
  pad: number;
  stems: Record<string, { file: string; loopSamples: number }>;
  oneShots: Record<string, { file: string }>;
  states: Record<string, string[]>;
}

const BASE = `${import.meta.env.BASE_URL}music/world-1/`;
/** The world's own sounds as plain voices: pitch, seconds, wave. */
const VOICES: Record<string, [number, number, OscillatorType]> = {
  rib: [220, 6, 'sine'], groan: [48, 3, 'sawtooth'], creak: [140, 0.8, 'triangle'], tear: [70, 2.5, 'sawtooth'], clunk: [60, 0.6, 'square'], click: [900, 0.12, 'square'],
  clack: [400, 0.3, 'square'], grind: [55, 2, 'sawtooth'], lamp: [880, 1.6, 'sine'], crack: [500, 0.5, 'triangle'], splash: [90, 1.4, 'triangle'], curtain: [40, 5, 'sawtooth'],
};

/** What World I sounds like: its score's stems by the act, and the world's sounds as plain tones. */
export class Score implements Voice {
  private readonly tones;
  private readonly sources: AudioBufferSourceNode[] = [];
  private readonly stems = new Map<string, GainNode>();
  private readonly out: GainNode;
  private manifest: Manifest | undefined;
  private once = false;

  constructor(world: MeridianWorld, private readonly state: MeridianState, private readonly context: AudioContext, out: AudioNode) {
    this.tones = new Map(world.plan.ears.map((e) => [e.id, e.tone ?? 660]));
    this.out = new GainNode(context, { gain: 0.7 });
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

  private tone(freq: number, gain: number, seconds: number, type: OscillatorType = 'sine'): void {
    const c = this.context;
    const o = new OscillatorNode(c, { type, frequency: freq });
    const g = new GainNode(c, { gain });
    g.gain.setValueAtTime(gain, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + seconds);
    o.connect(g).connect(this.out);
    o.start();
    o.stop(c.currentTime + seconds);
  }

  step(): void {
    const { heard, events } = this.state;
    for (const s of heard) {
      const [f, d, type] = VOICES[s.kind] ?? [220, 1.2, 'sine' as OscillatorType];
      // A rib is a great bar of stone: its note, and the bar's own second one above it.
      this.tone(s.kind === 'groan' || s.kind === 'rib' ? (s.pitch ?? f) : f, (type === 'sine' ? 0.22 : 0.06) * (s.gain ?? 1), d, type);
      if (s.kind === 'rib') this.tone((s.pitch ?? f) * 2.76, 0.08, 2.4);
    }
    for (const e of events) {
      if (e.kind === 'signal') this.tone(e.carrier ? 330 : 520, 0.05, e.carrier ? 0.6 : 0.25);
      if (e.kind === 'lit') this.tone(this.tones.get(e.ear)!, 0.03, 0.9);
    }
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
