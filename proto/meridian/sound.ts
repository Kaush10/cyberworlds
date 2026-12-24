import type { MeridianState } from '../../src/worlds/meridian/world';

interface Manifest {
  sampleRate: number;
  pad: number;
  stems: Record<string, { file: string; loopSamples: number }>;
  oneShots: Record<string, { file: string }>;
  states: Record<string, string[]>;
}

const BASE = `${import.meta.env.BASE_URL}music/world-1/`;
/** Plain voices for the world's own sounds until its recorded ones come: pitch, seconds, wave. */
const VOICES: Record<string, [number, number, OscillatorType]> = {
  rib: [220, 6, 'sine'], groan: [48, 3, 'sawtooth'], creak: [140, 0.8, 'triangle'], tear: [70, 2.5, 'sawtooth'], clunk: [60, 0.6, 'square'], click: [900, 0.12, 'square'],
  clack: [400, 0.3, 'square'], grind: [55, 2, 'sawtooth'], lamp: [880, 1.6, 'sine'], crack: [500, 0.5, 'triangle'], splash: [90, 1.4, 'triangle'], curtain: [40, 5, 'sawtooth'],
};

/** What the page sounds like: the score's stems by the act, and the world's sounds as plain tones. Silent until the player's first press. */
export class Sound {
  private context: AudioContext | undefined;
  private out!: GainNode;
  private readonly stems = new Map<string, GainNode>();
  private manifest: Manifest | undefined;
  private once = false;

  wake(): void {
    if (this.context) return;
    this.context = new AudioContext();
    this.out = this.context.createGain();
    this.out.gain.value = 0.7;
    this.out.connect(this.context.destination);
    void this.load();
  }

  private async clip(file: string): Promise<AudioBuffer> {
    const reply = await fetch(BASE + file);
    return this.context!.decodeAudioData(await reply.arrayBuffer());
  }

  private async load(): Promise<void> {
    const m = (await (await fetch(`${BASE}manifest.json`)).json()) as Manifest;
    await Promise.all(
      Object.entries(m.stems).map(async ([id, stem]) => {
        const source = this.context!.createBufferSource();
        source.buffer = await this.clip(stem.file);
        source.loop = true;
        source.loopStart = m.pad / m.sampleRate;
        source.loopEnd = (m.pad + stem.loopSamples) / m.sampleRate;
        const gain = this.context!.createGain();
        gain.gain.value = 0;
        source.connect(gain).connect(this.out);
        source.start(0, source.loopStart);
        this.stems.set(id, gain);
      }),
    );
    this.manifest = m;
  }

  private tone(freq: number, gain: number, seconds: number, type: OscillatorType = 'sine'): void {
    const c = this.context!;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(gain, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + seconds);
    o.connect(g).connect(this.out);
    o.start();
    o.stop(c.currentTime + seconds);
  }

  /** The sounds of one step of the world. */
  hear(state: MeridianState, toneOf: (ear: string) => number): void {
    if (!this.context) return;
    for (const s of state.heard) {
      const [f, d, type] = VOICES[s.kind] ?? [220, 1.2, 'sine' as OscillatorType];
      // A rib is a great bar of stone: its note, and the bar's own second one above it.
      this.tone(s.kind === 'groan' || s.kind === 'rib' ? (s.pitch ?? f) : f, (type === 'sine' ? 0.22 : 0.06) * (s.gain ?? 1), d, type);
      if (s.kind === 'rib') this.tone((s.pitch ?? f) * 2.76, 0.08, 2.4);
    }
    for (const e of state.events) {
      if (e.kind === 'signal') this.tone(e.carrier ? 330 : 520, 0.05, e.carrier ? 0.6 : 0.25);
      if (e.kind === 'lit') this.tone(toneOf(e.ear), 0.03, 0.9);
    }
  }

  /** Brings up the stems the act asks for. Once a frame. */
  score(state: MeridianState): void {
    const m = this.manifest;
    if (!this.context || !m) return;
    const restarting = state.story.act === 'restart' && state.scene.restart !== undefined;
    if (restarting && !this.once) {
      this.once = true;
      void this.clip(m.oneShots.restart!.file).then((buffer) => {
        const source = this.context!.createBufferSource();
        source.buffer = buffer;
        source.connect(this.out);
        source.start();
      });
    }
    const now = restarting ? 'restart' : state.voyager.run ? 'run' : ['bays', 'crown'].includes(state.story.act) ? 'before' : 'exploring';
    for (const [id, gain] of this.stems) gain.gain.setTargetAtTime(m.states[now]!.includes(id) ? 0.8 : 0, this.context.currentTime, now === 'run' ? 0.7 : 2);
  }
}
