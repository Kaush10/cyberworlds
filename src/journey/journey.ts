import './journey.css';
import { WebGLRenderer } from 'three';
import { PAD } from '../input/gamepad';
import type { WorldSave } from '../sim/world/save';
import { Atlas } from './atlas';
import { Crossing } from './crossing';
import { TouchDeck } from './deck';
import { button, el } from './dom';
import { JourneyFile, read, write } from './file';
import type { Hands } from '../sim/world/voyager';
import { type Ask, PlayerHands } from './hands';
import { Hints } from './hints';
import { Photo } from './photo';
import { Play } from './play';
import type { Fineness } from './realm';
import { Sound } from './sound';
import { drawWordmark } from './wordmark';
import { Words } from './words';
import { WORLDS } from './worlds';

/** Only journeys between worlds and back to a save pass through the cloud. */
const FLIES = { between: 7, back: 4.5 };
/** Seconds before its end at which the name of the world ahead comes. */
const NAMED = 3.6;
/** Seconds in which the world comes up to its own pace after the title. */
const WAKES = 1.3;
/** Frames drawn beneath the cloud before it tears, so that nothing is built in sight. */
const WARM = 4;
/** A frame longer than this, for as many as these on end, and the world is drawn with fewer pixels. */
const LONG = 0.0215;
const JUDGED = 100;
const COARSEST = 0.65;
const QUALITY_KEY = 'cyberworlds.quality';
const LEVELS = ['Auto', 'High', 'Medium', 'Low'] as const;
type Level = typeof LEVELS[number];

const KEYS: Record<PlayerHands['device'], readonly (readonly [string, string])[]> = {
  keyboard: [['W S', 'go, slow'], ['A D', 'turn'], ['Space', 'leap; in the air, fold and spread'], ['E / Shift', 'pulse; hold to call'], ['Mouse', 'look'], ['M', 'atlas'], ['P', 'photo mode'], ['H', 'these keys']],
  gamepad: [['Left stick', 'go, slow, turn'], ['LT', 'brake'], ['A', 'leap; in the air, fold and spread'], ['X / RT', 'pulse; hold to call'], ['Right stick', 'look'], ['Start', 'atlas'], ['Back', 'photo mode'], ['Y', 'these keys']],
  touch: [['Left thumb', 'go and turn'], ['Upper key', 'leap; in the air, fold and spread'], ['Lower key', 'pulse; hold to call'], ['Drag', 'look']],
};

/** One world and the card it is drawn on: both go together. */
interface Held {
  world: number;
  play: Play;
  renderer: WebGLRenderer;
  canvas: HTMLCanvasElement;
}

/**
 * The whole way, from the harbour to the last world. One world is held at a time; the crossing's cloud lies between
 * two, answers the hands while the next one is built beneath it, and tears open on it.
 */
export class Journey {
  readonly file = new JourneyFile(WORLDS);
  held: Held | undefined;
  private readonly crossing: Crossing;
  private readonly hands: PlayerHands;
  private readonly atlas: Atlas;
  private readonly words: Words;
  private readonly notice = el('div', 'notice');
  private lastStrike = -10;
  private readonly name = el('div', 'name');
  private readonly keys = el('dl', 'keys');
  private readonly fineness: Fineness;
  private level: Level;
  private photo: Photo | undefined;
  private readonly close = button('Close', 'act act-minor', () => this.shut());
  private readonly photograph = button('Photo mode', 'act act-minor', () => this.asked('photo'));
  private readonly hints = new Hints();
  /** The title stands over the first world, which waits; `called` once someone has come but the world has not. */
  private title: 'stands' | 'called' | undefined;
  /** 0 the world waits .. 1 it goes at its own pace. */
  private pace = 1;
  /** Seconds of journey so far. */
  private seconds = this.file.seconds;
  /** A world is being left or come to. */
  private between = false;
  private last = performance.now();
  private long = 0;
  private kept = '';
  private silent = false;
  private audio: AudioContext | undefined;
  private sound: Sound | undefined;
  /** The world it is in, or on the way to. */
  private bound = 0;

  constructor(private readonly stage: HTMLElement) {
    const preference = read(QUALITY_KEY);
    this.level = LEVELS.find((v) => v === preference) ?? 'Auto';
    const start = this.file.next;
    const touch = matchMedia('(pointer: coarse)').matches;
    this.fineness = touch ? 'medium' : 'high';
    const saved = this.file.of(start);
    const opening = start === 0 && (!saved || saved.act === 'arrival');
    this.crossing = new Crossing(opening ? undefined : WORLDS[start]!.light);
    stage.append(this.crossing.canvas);
    this.hands = new PlayerHands(stage, (ask) => this.asked(ask), () => this.wake());
    const sound = button('Sound on', 'act act-minor', () => {
      this.silent = !this.silent;
      sound.textContent = this.silent ? 'Sound off' : 'Sound on';
      if (this.sound) this.sound.on = !this.silent;
    });
    const quality = button('Quality · ' + this.level, 'act act-minor', () => {
      this.level = LEVELS[(LEVELS.indexOf(this.level) + 1) % LEVELS.length]!;
      quality.textContent = 'Quality · ' + this.level;
      write(QUALITY_KEY, this.level);
      this.long = 0;
      this.held?.renderer.setPixelRatio(this.ratio());
      this.resize();
    });
    this.atlas = new Atlas((world, afresh) => {
      this.shut();
      void this.go(world, afresh ? undefined : this.file.of(world));
    }, () => this.shut(), this.photograph, quality, sound, this.close);
    const said = el('div', 'said');
    said.setAttribute('role', 'status');
    this.words = new Words(said);
    this.notice.setAttribute('role', 'status');
    document.body.append(said, this.notice, this.hints.node, this.keys, this.name, this.atlas.node);
    if (touch) {
      const deck = new TouchDeck(() => this.asked('atlas'), (key) => key ? this.hands.tap(key) : this.wake());
      this.hands.deck = deck;
      document.body.append(deck.root);
    }
    addEventListener('resize', () => this.resize());
    addEventListener('pagehide', () => this.keep());
    document.addEventListener('visibilitychange', () => void (document.hidden ? this.audio?.suspend() : this.audio?.resume()));
    if (opening) {
      this.title = 'stands';
      this.pace = 0;
      stage.classList.add('opening');
      this.call(drawWordmark(), el('p', '', WORLDS[0]!.name), button('Play', 'play', () => this.wake()));
    }
    requestAnimationFrame((now) => this.frame(now));
    void this.come(start, saved, opening ? 0 : FLIES.back);
  }

  /** Leaves the world the Voyager is in and crosses to another: from its beginning, or where a save left it. */
  async go(world: number, saved?: WorldSave): Promise<void> {
    if (this.between) return;
    this.endTitle();
    this.between = true;
    this.keys.classList.remove('is-shown');
    this.hints.end();
    this.keep();
    if (this.held) {
      await this.crossing.over(WORLDS[this.held.world]!.light);
      this.drop();
    }
    await this.come(world, saved, saved ? FLIES.back : FLIES.between);
  }

  /** Builds a world beneath the cloud, and opens the cloud on it. */
  private async come(world: number, saved: WorldSave | undefined, flies: number): Promise<void> {
    this.between = true;
    this.bound = world;
    if (flies) this.crossing.light(WORLDS[world]!.light);
    this.sound?.towards(WORLDS[world]!);
    const { numeral, name, line } = WORLDS[world]!;
    const [held] = await Promise.all([
      this.build(world, saved).catch((error: unknown) => {
        console.error(error);
        const box = el('div', 'failure');
        box.append(el('h1', '', 'This world could not load.'), button('Try again', 'act', () => location.reload()));
        document.body.append(box);
      }),
      flies && seconds(flies - NAMED).then(() => this.call(el('span', '', numeral), el('h1', '', name), el('p', '', line))),
      flies && seconds(flies),
    ]);
    if (!held) return;
    if (flies) await this.crossing.thicken();
    this.stage.prepend(held.canvas);
    if (!flies) held.canvas.style.opacity = '0';
    this.held = held;
    this.kept = '';
    this.long = 0;
    this.resize();
    for (let i = 0; i < WARM; i++) {
      held.play.draw(1 / 60);
      await new Promise(requestAnimationFrame);
    }
    this.between = false;
    this.voice();
    if (world === 0 && (!flies || !saved)) this.hints.begin();
    if (!flies) {
      held.canvas.style.removeProperty('opacity');
      if (this.title === 'called') this.endTitle();
      return;
    }
    this.name.classList.remove('is-shown');
    await this.crossing.part();
  }

  private async build(world: number, saved: WorldSave | undefined): Promise<Held> {
    const canvas = document.createElement('canvas');
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      // The card was taken from under it: the world is built again as it stood.
      if (this.held?.canvas === canvas) void this.go(world, this.held.play.realm.save(this.seconds));
    });
    const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', reversedDepthBuffer: true });
    renderer.setPixelRatio(this.ratio());
    const { open } = await WORLDS[world]!.fetch();
    const realm = await open(renderer, this.fineness, saved);
    while (!realm.ready) await new Promise(requestAnimationFrame);
    return { world, play: new Play(realm, world, this.file.of(world)), renderer, canvas };
  }

  /** Lets go of the world and of all it had on the card. */
  private drop(): void {
    const { play, renderer, canvas } = this.held!;
    this.notice.textContent = '';
    this.lastStrike = -10;
    this.held = undefined;
    play.voice?.stop();
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  }

  private ratio(): number {
    const full = Math.min(devicePixelRatio, 2);
    return { Auto: Math.min(full, 1.5), High: full, Medium: full * 0.75, Low: full * 0.5 }[this.level];
  }

  private resize(): void {
    if (!this.held) return;
    const { play, renderer } = this.held;
    const ratio = renderer.getPixelRatio();
    renderer.setSize(innerWidth, innerHeight, false);
    play.realm.pipeline.setSize(innerWidth * ratio, innerHeight * ratio);
    play.camera.aspect = innerWidth / innerHeight;
    if (this.photo) this.photo.draw();
    else if (this.atlas.open) play.draw(0);
  }

  private frame(now: number): void {
    const passed = Math.max(now - this.last, 0) / 1000;
    const dt = Math.min(passed, 0.1);
    this.last = now;
    const { held, hands, crossing } = this;
    const nothing = { yaw: 0, pitch: 0 };
    hands.poll(held?.play.glance ?? nothing, dt);
    if (this.atlas.open) this.padOnAtlas();
    else if (this.photo) this.photo.poll(hands.pads, dt);
    else {
      this.seconds += dt;
      if (crossing.up) {
        const now = hands.read();
        crossing.hands(now);
        if (!held) this.sound?.flies(now.signal);
      }
      if (held && !(this.between && !crossing.up)) this.live(held, dt, passed);
      this.sound?.frame();
    }
    requestAnimationFrame((next) => this.frame(next));
  }

  private live({ world, play }: Held, dt: number, passed: number): void {
    const { state } = play.realm;
    if (!this.title) this.pace = Math.min(1, this.pace + dt / WAKES);
    const goes = dt * this.pace ** 2;
    if (goes < dt) play.linger(dt - goes);
    let asked: Hands | undefined;
    play.advance(goes, () => (asked = this.hands.read()));
    play.draw(dt);
    if (asked) this.hints.step(asked, this.hands.device, dt);
    this.words.step(state.words?.line.text, dt);
    if (this.between || this.crossing.up) return;
    if (this.level === 'Auto') this.judge(passed);
    const { run } = play;
    const strike = Math.max(run.passed, run.lit);
    if (strike !== this.lastStrike) {
      this.lastStrike = strike;
      if (this.hands.device === 'gamepad') this.hands.pads.rumble(0.35 + 0.1 * run.count, 105);
    }
    const pulse = { keyboard: 'E', gamepad: 'X', touch: 'Tap pulse' }[this.hands.device];
    const message = state.time - run.lit < 5 ? 'Memory · ' + run.trail.name
      : run.near && !run.memory ? pulse + ' · Read monolith'
      : run.count === run.trail.rings.length ? 'Resonance · Run complete'
      : run.count ? `Resonance · ${run.count} / ${run.trail.rings.length}` : '';
    if (this.notice.textContent !== message) this.notice.textContent = message;
    const mark = `${state.story.act} ${state.story.beats.size} ${run.memory} ${run.complete}`;
    if (mark !== this.kept) {
      this.kept = mark;
      this.keep();
      if (state.story.act === 'after') void WORLDS[world + 1]?.fetch().catch(() => undefined);
    }
    if (state.story.act === 'departed') void this.onward(world);
  }

  /** The world has let the Voyager go: to the next, or, after the last, to the open cloud and the chart of them all. */
  private async onward(world: number): Promise<void> {
    if (WORLDS[world + 1]) return this.go(world + 1, this.file.of(world + 1));
    this.between = true;
    this.keep();
    await this.crossing.over(WORLDS[world]!.light);
    this.drop();
    this.between = false;
    this.asked('atlas');
  }

  private keep(): void {
    if (!this.held) return;
    const { world, play } = this.held;
    const save = play.realm.save(this.seconds);
    if (play.run.memory) save.inscription = true;
    if (play.run.complete) save.ringRun = true;
    this.file.keep(world, save);
  }

  /** Too slow for this screen, the world is drawn with fewer pixels; one slow moment changes nothing. */
  private judge(passed: number): void {
    this.long = passed > LONG ? this.long + 1 : Math.max(0, this.long - 2);
    const { renderer } = this.held!;
    if (this.long < JUDGED || renderer.getPixelRatio() <= COARSEST) return;
    this.long = 0;
    renderer.setPixelRatio(Math.max(COARSEST, renderer.getPixelRatio() * 0.8));
    this.resize();
  }

  private asked(what: Ask): void {
    this.endTitle();
    if (this.photo) {
      if (what === 'keys') return;
      this.photo.node.remove();
      this.photo = undefined;
      this.shut();
    } else if (what === 'photo' && this.held && !this.between && !this.crossing.up) {
      this.atlas.hide();
      this.hands.release();
      this.hands.on = false;
      void this.audio?.suspend();
      this.photo = new Photo(this.held.play, this.held.canvas, () => this.asked('photo'));
    } else if (what === 'keys') {
      const { device } = this.hands;
      this.keys.replaceChildren(...KEYS[device].flatMap(([key, does]) => [el('dt', '', key), el('dd', '', does)]));
      this.keys.classList.toggle('is-shown');
      this.hints.end();
    } else if (this.atlas.open) {
      if (this.held) this.shut();
    } else if (!this.between && (!this.held || !this.crossing.up)) {
      this.keep();
      this.hands.release();
      this.hands.on = false;
      void this.audio?.suspend();
      this.close.hidden = this.photograph.hidden = !this.held;
      this.atlas.show({ worlds: WORLDS, saves: WORLDS.map((_, i) => this.file.of(i)), standing: WORLDS.map((_, i) => this.file.standing(i)), here: this.held?.world });
    }
  }

  private shut(): void {
    this.atlas.hide();
    this.hands.on = true;
    void this.audio?.resume();
  }

  private padOnAtlas(): void {
    const { pads } = this.hands;
    if (pads.went(PAD.left)) this.atlas.step(-1);
    if (pads.went(PAD.right)) this.atlas.step(1);
    if (pads.went(PAD.a)) this.atlas.enter(false);
    if (pads.went(PAD.x)) this.atlas.memories();
    if (this.held && pads.went(PAD.b)) this.shut();
  }

  /** Someone has come: the world under the title goes, as soon as there is one. */
  private endTitle(): void {
    if (!this.title) return;
    if (!this.held || this.between) {
      this.title = 'called';
      return;
    }
    this.title = undefined;
    this.stage.classList.remove('opening');
    this.name.classList.remove('is-shown');
    // What was pressed was for the title. The Voyager calls out, and the lights answer it.
    this.hands.release();
    this.hands.call();
    this.sound?.kindles(WORLDS[0]!);
  }

  /** Puts a name in the sky, in place of the last. */
  private call(...what: Element[]): void {
    this.name.classList.remove('is-shown');
    this.name.classList.toggle('title', what[0] instanceof SVGElement);
    this.name.replaceChildren(...what);
    void this.name.offsetWidth;
    this.name.classList.add('is-shown');
  }

  /** The first deliberate press: a browser lets nothing sound before it. */
  private wake(): void {
    if (!this.audio) this.listen();
    this.endTitle();
  }

  private listen(): void {
    try {
      this.audio = new AudioContext();
      void this.audio.resume().catch(() => undefined);
    } catch { return; }
    this.sound = new Sound(this.audio, this.audio.destination);
    this.sound.on = !this.silent;
    if (this.held) this.voice();
    else this.sound.towards(WORLDS[this.bound]!);
  }

  private voice(): void {
    const { held, sound } = this;
    if (held && sound) held.play.voice ??= sound.enter(held.play.realm, WORLDS[held.world]!);
  }
}

const seconds = (n: number) => new Promise<void>((done) => setTimeout(done, n * 1000));
