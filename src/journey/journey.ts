import './journey.css';
import { WebGLRenderer } from 'three';
import { PAD } from '../input/gamepad';
import type { WorldSave } from '../sim/world/save';
import { Atlas } from './atlas';
import { Crossing } from './crossing';
import { Clock } from './clock';
import { TouchDeck } from './deck';
import { button, el, Flag } from './dom';
import { JourneyFile } from './file';
import { type Ask, PlayerHands } from './hands';
import { Hud } from './hud';
import { Menu, type Pane } from './menu';
import { Photo } from './photo';
import { Play } from './play';
import type { Fineness } from './realm';
import { loadSettings, saveSettings, type Settings } from './settings';
import { Sound } from './sound';
import { drawWordmark } from './wordmark';
import { Words } from './words';
import { WORLDS } from './worlds';

/** Only journeys between worlds and back to a save pass through the cloud. */
const FLIES = { between: 7, back: 4.5 };
/** Seconds before its end at which the name of the world ahead comes. */
const NAMED = 3.6;
/** Seconds in which the world comes up to its own pace after the title. */
const WAKES = 0.6;
/** Frames drawn beneath the cloud before it tears, so that nothing is built in sight. */
const WARM = 4;
/** A frame longer than this, for as many as these on end, and the world is drawn with fewer pixels. */
const LONG = 0.0215;
const JUDGED = 100;
const COARSEST = 0.65;
const ZERO_GLANCE = { yaw: 0, pitch: 0 };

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
  readonly settings = loadSettings();
  held: Held | undefined;
  private readonly crossing: Crossing;
  private readonly hands: PlayerHands;
  private readonly atlas: Atlas;
  private readonly menu: Menu;
  private readonly hud: Hud;
  private readonly hudShown: Flag;
  private readonly words: Words;
  private readonly name = el('div', 'name');
  private readonly fineness: Fineness;
  private photo: Photo | undefined;
  /** The title stands over the first world, which waits; `called` once someone has come but the world has not. */
  private title: 'stands' | 'called' | undefined;
  /** 0 the world waits .. 1 it goes at its own pace. */
  private pace = 1;
  /** Seconds of journey so far. */
  private seconds = this.file.seconds;
  /** A world is being left or come to. */
  private between = false;
  private readonly clock = new Clock();
  private last = performance.now();
  private long = 0;
  private kept = '';
  private audio: AudioContext | undefined;
  private sound: Sound | undefined;
  /** A press in the cloud is heard once. */
  private pressed = false;
  /** The world it is in, or on the way to. */
  private bound = 0;

  constructor(private readonly stage: HTMLElement) {
    const { settings } = this;
    const start = this.file.next;
    const touch = matchMedia('(pointer: coarse)').matches;
    this.fineness = touch ? 'medium' : 'high';
    const saved = this.file.of(start);
    const opening = start === 0 && (!saved || saved.act === 'arrival');
    this.crossing = new Crossing(opening ? undefined : WORLDS[start]!.light);
    stage.append(this.crossing.canvas);
    this.hands = new PlayerHands(stage, settings, (ask) => this.asked(ask), () => this.wake());
    this.atlas = new Atlas((world, afresh) => {
      this.shut();
      void this.go(world, afresh ? undefined : this.file.of(world));
    }, () => this.shut());
    this.menu = new Menu(settings, {
      resume: () => this.shut(),
      map: () => this.lay('map'),
      photo: () => this.lay('photo'),
      changed: (what) => this.changed(what),
    });
    this.hud = new Hud(settings, {
      pause: () => this.asked('pause'), map: () => this.asked('map'), mute: () => this.asked('mute'), legend: () => this.asked('legend'),
    });
    this.hudShown = new Flag(this.hud.node);
    const said = el('div', 'said');
    said.setAttribute('role', 'status');
    this.words = new Words(said);
    document.body.append(said, this.hud.node, this.name, this.atlas.node, this.menu.node);
    if (touch) {
      settings.legend = false;
      const deck = new TouchDeck((key) => this.hands.tap(key));
      this.hands.deck = deck;
      document.body.append(deck.root);
    }
    this.hud.refresh(this.hands.device);
    addEventListener('resize', () => this.resize());
    addEventListener('pagehide', () => this.keep());
    document.addEventListener('visibilitychange', () => void (document.hidden ? this.audio?.suspend() : this.audio?.resume()));
    if (opening) {
      this.title = 'stands';
      this.pace = 0;
      this.hands.on = false;
      stage.classList.add('opening');
      const row = el('div', 'title-row');
      const opens = (label: string, pane: Pane) => button(label, 'quiet', () => this.lay('menu', pane));
      row.append(opens('Controls', 'controls'), button('Play', 'play', () => this.wake()), opens('Settings', 'settings'));
      this.call(drawWordmark(), el('p', '', WORLDS[0]!.name), row);
    }
    requestAnimationFrame((now) => this.frame(now));
    void this.come(start, saved, opening ? 0 : FLIES.back);
  }

  /** Something lies over the world, which waits. */
  private get over(): boolean {
    return this.atlas.open || this.menu.shown || !!this.photo;
  }

  /** Leaves the world the Voyager is in and crosses to another: from its beginning, or where a save left it. */
  async go(world: number, saved?: WorldSave): Promise<void> {
    if (this.between) return;
    this.endTitle();
    this.between = true;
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
    const play = new Play(realm, world);
    play.stepped = (state) => {
      this.sound?.hear(state);
      if (this.hands.device === 'gamepad' && state.events.some((e) => e.kind === 'answer' || e.kind === 'latched')) this.hands.pads.rumble(0.3, 120);
    };
    return { world, play, renderer, canvas };
  }

  /** Lets go of the world and of all it had on the card. */
  private drop(): void {
    const { renderer, canvas } = this.held!;
    this.held = undefined;
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  }

  private ratio(): number {
    const full = Math.min(devicePixelRatio, 2);
    return { Auto: Math.min(full, 1.5), High: full, Medium: full * 0.75, Low: full * 0.5 }[this.settings.quality];
  }

  private resize(): void {
    if (!this.held) return;
    const { play, renderer } = this.held;
    const ratio = renderer.getPixelRatio();
    renderer.setSize(innerWidth, innerHeight, false);
    play.realm.pipeline.setSize(innerWidth * ratio, innerHeight * ratio);
    play.camera.aspect = innerWidth / innerHeight;
    // A canvas that is given a size is emptied: nothing may be shown of it before it is drawn again.
    if (this.photo) this.photo.draw();
    else play.draw(0);
  }

  private frame(now: number): void {
    const passed = Math.max(now - this.last, 0) / 1000;
    const dt = this.clock.step(passed);
    this.last = now;
    const { held, hands, crossing, over } = this;
    hands.poll(held?.play.glance ?? ZERO_GLANCE, dt);
    const plays = !over && !this.title && !this.between && !crossing.up;
    this.hudShown.set(plays && !!held);
    if (this.menu.shown) this.menu.poll(hands.pads);
    else if (this.atlas.open) this.padOnAtlas();
    else if (this.photo) this.photo.poll(hands.pads, dt);
    else {
      this.seconds += dt;
      if (crossing.up) {
        const now = hands.read();
        crossing.hands(now);
        if (!held && now.signal && !this.pressed) this.sound?.press();
        this.pressed = now.signal;
      }
      if (held && !(this.between && !crossing.up)) this.live(held, dt, passed);
    }
    this.sound?.frame(held?.play.realm.state, over || !!this.title);
    requestAnimationFrame((next) => this.frame(next));
  }

  private live({ world, play }: Held, dt: number, passed: number): void {
    const { state } = play.realm;
    const plays = !this.between && !this.crossing.up;
    // Before the frame is drawn, for it empties the canvas.
    if (plays && this.settings.quality === 'Auto') this.judge(passed);
    if (!this.title) this.pace = Math.min(1, this.pace + dt / WAKES);
    const goes = dt * this.pace ** 2;
    if (goes < dt) play.linger(dt - goes);
    play.advance(goes, () => this.hands.read());
    play.draw(dt);
    this.words.step(state.words?.line.text, dt);
    if (!plays) return;
    this.hud.step(play, this.hands.device);
    const mark = `${state.story.act} ${state.story.beats.size}`;
    if (mark !== this.kept) {
      this.kept = mark;
      this.keep();
      if (state.story.act === 'after') void WORLDS[world + 1]?.fetch().catch(() => undefined);
    }
    if (state.story.act === 'departed') void this.onward(world);
  }

  /** The world has let the Voyager go: to the next, or, after the last, to the open cloud and the map of them all. */
  private async onward(world: number): Promise<void> {
    if (WORLDS[world + 1]) return this.go(world + 1, this.file.of(world + 1));
    this.between = true;
    this.keep();
    await this.crossing.over(WORLDS[world]!.light);
    this.drop();
    this.between = false;
    this.lay('map');
  }

  private keep(): void {
    if (this.held) this.file.keep(this.held.world, this.held.play.realm.save(this.seconds));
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
    if (what === 'mute') {
      this.settings.muted = !this.settings.muted;
      this.changed('muted');
      this.menu.refresh();
    } else if (what === 'legend') {
      if (this.over) return;
      this.settings.legend = !this.settings.legend;
      this.changed('legend');
    } else if (this.over) {
      // Any of these keys leaves what is open; the map's and the camera's go over to their own from the pause menu.
      const here = this.atlas.open ? 'map' : this.photo ? 'photo' : 'menu';
      if (what === 'pause' || what === here) this.shut();
      else if (here === 'menu' && !this.title) this.lay(what);
    } else if (what === 'pause') this.lay('menu');
    else if (!this.title) this.lay(what);
  }

  /** Lays a menu, the map or the camera over the world. */
  private lay(what: 'menu' | 'map' | 'photo', pane: Pane = 'settings'): void {
    // The menu opens over anything, the cloud and the title too; the map wants no crossing under way, and the camera a world.
    if (what !== 'menu' && (this.title || this.between || (this.held && this.crossing.up) || (what === 'photo' && !this.held))) return;
    if (this.over) this.clear();
    this.hands.yield();
    if (what === 'menu') this.menu.show(pane, !!this.title);
    else if (what === 'photo') this.photo = new Photo(this.held!.play, this.held!.canvas, () => this.shut());
    else {
      this.keep();
      this.atlas.show({ worlds: WORLDS, standing: WORLDS.map((_, i) => this.file.standing(i)), here: this.held?.world });
    }
  }

  private clear(): void {
    this.menu.hide();
    this.atlas.hide();
    this.photo?.node.remove();
    this.photo = undefined;
  }

  /** Back to the world, or to the title. With no world there is only the map. */
  private shut(): void {
    if (!this.held && !this.title && !this.between) return;
    this.clear();
    (document.activeElement as HTMLElement | null)?.blur();
    this.hands.on = !this.title;
  }

  private changed(what: keyof Settings): void {
    const { settings } = this;
    saveSettings(settings);
    this.hud.refresh(this.hands.device);
    this.sound?.set(settings);
    if (what === 'effects' || what === 'master') this.sound?.press();
    if (what !== 'quality' || !this.held) return;
    this.long = 0;
    this.held.renderer.setPixelRatio(this.ratio());
    this.resize();
  }

  private padOnAtlas(): void {
    const { pads } = this.hands;
    if (pads.went(PAD.left)) this.atlas.step(-1);
    if (pads.went(PAD.right)) this.atlas.step(1);
    if (pads.went(PAD.a)) this.atlas.enter(false);
    if (pads.went(PAD.b)) this.shut();
  }

  /** Someone has come: the world under the title goes, as soon as there is one. What they hold down already, they fly with. */
  private endTitle(): void {
    if (!this.title) return;
    if (!this.held || this.between) {
      this.title = 'called';
      this.hands.on = true;
      return;
    }
    this.title = undefined;
    this.stage.classList.remove('opening');
    this.name.classList.remove('is-shown');
    this.shut();
    this.sound?.press();
  }

  /** Puts a name in the sky, in place of the last. */
  private call(...what: Element[]): void {
    this.name.classList.remove('is-shown');
    this.name.classList.toggle('title', what[0] instanceof SVGElement);
    this.name.replaceChildren(...what);
    void this.name.offsetWidth;
    this.name.classList.add('is-shown');
  }

  /** A deliberate press: a browser lets nothing sound before the first. */
  private wake(): void {
    if (!this.audio) this.listen();
    // A pad can start the flight before the browser receives an unlock gesture.
    else if (this.audio.state === 'suspended' && this.hands.device !== 'gamepad') void this.audio.resume().catch(() => undefined);
    if (!this.over) this.endTitle();
  }

  private listen(): void {
    try {
      this.audio = new AudioContext();
      void this.audio.resume().catch(() => undefined);
    } catch { return; }
    this.sound = new Sound(this.audio, this.audio.destination, this.settings);
    this.sound.towards(WORLDS[this.bound]!);
  }
}

const seconds = (n: number) => new Promise<void>((done) => setTimeout(done, n * 1000));
