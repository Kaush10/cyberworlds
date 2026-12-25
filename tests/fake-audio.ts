/**
 * A WebAudio stand-in for Node: it renders nothing, but it keeps the graph. Every connection is recorded,
 * sources end when the clock passes their stop time, and scheduling with an invalid time throws as browsers do.
 * A node with no connection left is garbage, so the count of connected nodes is what a leak would grow.
 */

const valid = (time: number, what: string) => {
  if (!Number.isFinite(time) || time < 0) throw new RangeError(`${what}: time must be a finite non-negative number: ${time}`);
};

export class FakeParam {
  events = 0;
  constructor(
    readonly owner: FakeNode,
    public value: number,
  ) {}
  setValueAtTime(v: number, t: number) {
    valid(t, 'setValueAtTime');
    this.value = v;
    this.events++;
    return this;
  }
  linearRampToValueAtTime(v: number, t: number) {
    return this.setValueAtTime(v, t);
  }
  exponentialRampToValueAtTime(v: number, t: number) {
    if (v === 0) throw new RangeError('exponentialRampToValueAtTime: value must not be zero');
    return this.setValueAtTime(v, t);
  }
  setTargetAtTime(v: number, t: number, tau: number) {
    if (!(tau > 0)) throw new RangeError(`setTargetAtTime: time constant must be positive: ${tau}`);
    return this.setValueAtTime(v, t);
  }
  setValueCurveAtTime(values: Float32Array, t: number, duration: number) {
    valid(t, 'setValueCurveAtTime');
    if (!(duration > 0)) throw new RangeError('setValueCurveAtTime: duration must be positive');
    this.value = values[values.length - 1]!;
    return this;
  }
  cancelScheduledValues(t: number) {
    valid(t, 'cancelScheduledValues');
    return this;
  }
}

type Target = FakeNode | FakeParam;

export class FakeNode {
  readonly outputs = new Set<Target>();
  readonly inputs = new Set<FakeNode>();
  constructor(readonly context: FakeContext) {
    context.created++;
    context.nodes.add(this);
  }
  protected param(value: number | undefined, fallback: number) {
    return new FakeParam(this, value ?? fallback);
  }
  connect<T extends Target>(target: T): T {
    if (!target) throw new TypeError('connect: no target');
    this.outputs.add(target);
    (target instanceof FakeParam ? target.owner : (target as FakeNode)).inputs.add(this);
    return target;
  }
  disconnect(target?: Target) {
    for (const out of [...this.outputs]) {
      if (target && out !== target) continue;
      this.outputs.delete(out);
      const node = out instanceof FakeParam ? out.owner : out;
      if (![...this.outputs].some((o) => (o instanceof FakeParam ? o.owner : o) === node)) node.inputs.delete(this);
    }
  }
  get connected() {
    return this.outputs.size > 0 || this.inputs.size > 0;
  }
}

type Options = Record<string, unknown> | undefined;

class Gain extends FakeNode {
  gain: FakeParam;
  constructor(ctx: FakeContext, o?: Options) {
    super(ctx);
    this.gain = this.param(o?.gain as number, 1);
  }
}

class Biquad extends FakeNode {
  frequency: FakeParam;
  Q: FakeParam;
  gain: FakeParam;
  type: string;
  constructor(ctx: FakeContext, o?: Options) {
    super(ctx);
    this.frequency = this.param(o?.frequency as number, 350);
    this.Q = this.param(o?.Q as number, 1);
    this.gain = this.param(0, 0);
    this.type = (o?.type as string) ?? 'lowpass';
  }
}

class Panner extends FakeNode {
  pan: FakeParam;
  constructor(ctx: FakeContext, o?: Options) {
    super(ctx);
    this.pan = this.param(o?.pan as number, 0);
  }
}

class Delay extends FakeNode {
  delayTime: FakeParam;
  constructor(ctx: FakeContext, o?: Options) {
    super(ctx);
    this.delayTime = this.param(o?.delayTime as number, 0);
  }
}

class Plain extends FakeNode {
  buffer: unknown = null;
  curve: unknown = null;
  threshold: FakeParam;
  constructor(ctx: FakeContext) {
    super(ctx);
    this.threshold = this.param(0, 0);
  }
}

class Source extends FakeNode {
  started = -1;
  stopAt = Infinity;
  onended: (() => void) | null = null;
  start(when = 0) {
    valid(when, 'start');
    if (this.started >= 0) throw new Error('InvalidStateError: start called twice');
    this.started = when;
    this.context.sources.add(this);
  }
  stop(when = 0) {
    valid(when, 'stop');
    if (this.started < 0) throw new Error('InvalidStateError: stop before start');
    this.stopAt = when;
  }
}

class Oscillator extends Source {
  frequency: FakeParam;
  detune: FakeParam;
  constructor(ctx: FakeContext, o?: Options) {
    super(ctx);
    this.frequency = this.param(o?.frequency as number, 440);
    this.detune = this.param(o?.detune as number, 0);
  }
  setPeriodicWave() {}
}

class BufferSource extends Source {
  playbackRate: FakeParam;
  buffer: unknown;
  constructor(ctx: FakeContext, o?: Options) {
    super(ctx);
    this.playbackRate = this.param(o?.playbackRate as number, 1);
    this.buffer = o?.buffer ?? null;
  }
}

class Constant extends Source {
  offset: FakeParam;
  constructor(ctx: FakeContext, o?: Options) {
    super(ctx);
    this.offset = this.param(o?.offset as number, 1);
  }
}

export class FakeBuffer {
  readonly channels: Float32Array[];
  constructor(
    readonly numberOfChannels: number,
    readonly length: number,
    readonly sampleRate: number,
  ) {
    this.channels = Array.from({ length: numberOfChannels }, () => new Float32Array(length));
  }
  get duration() {
    return this.length / this.sampleRate;
  }
  getChannelData(ch: number) {
    return this.channels[ch]!;
  }
  copyToChannel(data: Float32Array, ch: number) {
    this.channels[ch]!.set(data);
  }
}

export class FakeContext {
  currentTime = 0;
  readonly sampleRate = 48000;
  created = 0;
  readonly nodes = new Set<FakeNode>();
  readonly sources = new Set<Source>();
  readonly destination: FakeNode;
  constructor() {
    this.destination = new FakeNode(this);
  }
  createGain() {
    return new Gain(this);
  }
  createConstantSource() {
    return new Constant(this);
  }
  async decodeAudioData() {
    return new FakeBuffer(2, this.sampleRate, this.sampleRate);
  }
  createBuffer(channels: number, length: number, rate: number) {
    return new FakeBuffer(channels, length, rate);
  }
  createPeriodicWave() {
    return {};
  }
  /** Moves the clock and ends every source whose stop time has passed, firing `onended` as a browser would. */
  advance(seconds: number) {
    this.currentTime += seconds;
    for (const source of [...this.sources]) {
      if (source.stopAt <= this.currentTime) {
        this.sources.delete(source);
        source.onended?.();
      }
    }
  }
  /** Nodes still wired into the graph: what the browser cannot collect. */
  get live() {
    for (const node of this.nodes) if (!node.connected) this.nodes.delete(node);
    return this.nodes.size;
  }
}

/** Installs the node constructors the engine calls with `new`. Returns a function that removes them. */
export function installFakeAudio(): () => void {
  const classes: Record<string, unknown> = {
    GainNode: Gain,
    BiquadFilterNode: Biquad,
    StereoPannerNode: Panner,
    DelayNode: Delay,
    ConvolverNode: Plain,
    WaveShaperNode: Plain,
    DynamicsCompressorNode: Plain,
    OscillatorNode: Oscillator,
    AudioBufferSourceNode: BufferSource,
    ConstantSourceNode: Constant,
  };
  const g = globalThis as Record<string, unknown>;
  const previous = Object.fromEntries(Object.keys(classes).map((k) => [k, g[k]]));
  Object.assign(g, classes);
  return () => Object.assign(g, previous);
}
