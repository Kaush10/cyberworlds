import type { AudioCue } from './audio/contract';
import { createAudioDirector } from './audio/director';
import { createInput } from './input';
import type { Command } from './input/contract';
import { REALMS, realmEntry } from './realms/registry';
import type { RealmDefinition, RealmId } from './realms/types';
import type { Profile } from './render/contract';
import { FrameGovernor, guessProfile } from './render/governor';
import { Stage } from './render/stage';
import { Game, type GameEvent } from './sim/game';
import { clamp, smoothstep, wrapAngle, type Vec3 } from './sim/math';
import { movePhoto, photoFocus, photoRigFrom, photoView, type PhotoRig } from './sim/photo';
import { clearSave, DEFAULT_SETTINGS, readSave, writeSave, type Save, type SaveSlot, type Settings } from './sim/save';
import { blendView, copyView, newView } from './sim/view';
import { PULSE_RANGE } from './sim/world';
import { createInterface } from './ui';
import type { Bearing, Panel, UiState } from './ui/contract';

const AUTOSAVE_SECONDS = 5;
/** Photo Mode eases from the view it was opened on to one that turns about the skiff. */
const PHOTO_EASE_SECONDS = 0.8;
/** A little longer than the canvas's own fade in style.css. */
const DISSOLVE_MS = 400;

/** Reading storage throws where it is blocked outright. The journey then lasts as long as the tab. */
function openSlot(): SaveSlot {
  try {
    localStorage.getItem('');
    return localStorage;
  } catch {
    const memory = new Map<string, string>();
    return { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => void memory.set(k, v), removeItem: (k) => void memory.delete(k) };
  }
}

/** Joins the deterministic game to the screen, the speakers, the devices and the save slot. */
export class App {
  game: Game;
  panel: Panel = 'none';
  settings: Settings;
  private stage: Stage | null = null;
  /** The stage being dissolved out. */
  private leaving: Stage | null = null;
  private building: Promise<void> | null = null;
  private stale = false;
  /** The graphics are gone for good: nothing may move or save where the player cannot see it. */
  private dark = false;
  private readonly slot = openSlot();
  private readonly audio = createAudioDirector();
  private readonly input;
  private readonly ui;
  private readonly governor: FrameGovernor;
  private readonly photo: PhotoRig = { yaw: 0, pitch: 0.2, distance: 14, lens: 50, lift: 1 };
  private readonly photoFrame = newView();
  private readonly photoOpened = { on: newView(), since: 0 };
  private readonly stillness = matchMedia('(prefers-reduced-motion: reduce)');
  private resumed: boolean;
  private wantsPulse = false;
  private wantsShutter = false;
  private sinceSave = 0;
  private last = 0;
  private world: RealmDefinition;
  private readonly bearings: Bearing[] = [];
  /** Where the craft last rode the surface. A journey resumes there, because the title holds its camera at the waterline. */
  private readonly harbour: Save['craft'];
  private canWake = false;
  /** Moving the window to a screen of another density changes this without a resize event. */
  private ratio = 0;
  /** The moment of simulated time last drawn. A new game starts its clock again. */
  private drawn = 0;

  constructor(
    private readonly host: HTMLElement,
    overlay: HTMLElement,
    graphics: string,
  ) {
    this.governor = new FrameGovernor(guessProfile(graphics, matchMedia('(pointer: coarse)').matches));
    const save = readSave(this.slot);
    this.settings = save?.settings ?? { ...DEFAULT_SETTINGS };
    const entry = save && REALMS.find((r) => r.id === save.realm);
    this.world = entry?.world ?? REALMS[0]!.world!;
    this.resumed = Boolean(save && entry?.world && save.progress.relays.some((r) => r.awake || r.conduits.some(Boolean)));
    this.game = new Game(this.world, this.resumed ? save! : undefined);
    const { x, y, z, yaw } = this.game.craft;
    this.harbour = { x, y, z, yaw };
    this.ui = createInterface(overlay, {
      begin: () => this.begin(),
      open: (panel) => this.open(panel),
      travel: (id) => this.travel(id),
      restart: () => this.restart(),
      sailOn: () => this.game.sailOn(),
      setQuality: (quality) => {
        this.settings = { ...this.settings, quality };
        this.save();
        void this.raise();
      },
      setVolume: (volume) => {
        this.settings = { ...this.settings, volume };
        this.audio.setVolume(volume);
        this.save();
      },
      shutter: () => (this.wantsShutter = true),
    });
    this.input = createInput(host, (c) => this.command(c));
    this.audio.setVolume(this.settings.volume);
    this.audio.setScore(this.world.score);
    addEventListener('resize', () => this.resize());
    // Leaving for another app on a phone may end the page without a pagehide.
    addEventListener('pagehide', () => this.save());
    document.addEventListener('visibilitychange', () => document.hidden && this.save());
  }

  async start(): Promise<void> {
    await this.raise();
    // Frame times are stamped when a frame begins, which after a long load can be seconds before now.
    requestAnimationFrame((now) => {
      this.last = now;
      this.tick(now);
    });
  }

  /**
   * Builds the stage for the current realm, game and quality. An earlier one of the same game plays on until the new
   * one dissolves in over it. A request during a build becomes one more build after it.
   */
  private raise(): Promise<void> {
    if (this.building) {
      this.stale = true;
      return this.building;
    }
    this.building = (async () => {
      do {
        this.stale = false;
        if (this.stage && this.stage.game !== this.game) {
          this.stage.dispose();
          this.stage = null;
        }
        const quality: Profile['name'] = this.settings.quality === 'auto' ? this.governor.profile : this.settings.quality;
        try {
          const next = await Stage.create(this.host, this.game, quality, (r) => this.ui.loading(r), this.lost);
          if (this.stale) next.dispose();
          else this.show(next);
        } catch (error) {
          console.error(error);
          if (this.stale) continue;
          // Without the network a change of quality cannot be had, but the world on show needs nothing more.
          if (this.stage) this.governor.settleFor(this.stage.profile.name);
          else this.ui.failed('The world did not finish loading.', 'Check your connection and reload the page.');
        }
      } while (this.stale);
      this.building = null;
    })();
    return this.building;
  }

  private show(next: Stage): void {
    const last = this.stage;
    this.stage = next;
    next.canvas.className = 'shown';
    this.resize();
    this.audio.setLean(next.profile.name === 'low');
    this.governor.rest();
    if (!last) return;
    this.leaving = last;
    setTimeout(() => {
      this.leaving = null;
      last.dispose();
    }, DISSOLVE_MS);
  }

  /** Losing a stage still being built costs only that change of quality: the one on show plays on. */
  private readonly lost = (canvas: HTMLCanvasElement): void => {
    if (this.stage && this.stage.canvas !== canvas) return;
    this.save();
    this.dark = true;
    this.audio.setVolume(0);
    this.ui.failed('The light went out.', 'Your graphics driver stopped responding. Reload to pick up where you left off.');
  };

  private resize(): void {
    this.ratio = devicePixelRatio;
    this.stage?.resize(innerWidth, innerHeight, devicePixelRatio);
  }

  private begin(): void {
    void this.audio.unlock();
    if (this.stage) this.game.begin();
  }

  private open(panel: Panel): void {
    if (this.game.phase === 'title' && panel === 'photo') return;
    if (panel === 'photo') {
      const { view } = this.game.sample();
      Object.assign(this.photo, photoRigFrom(view, this.game.craft));
      copyView(view, this.photoOpened.on);
      this.photoOpened.since = 0;
    }
    this.panel = panel;
  }

  private command(command: Command): void {
    void this.audio.unlock();
    const toggle = (panel: Panel) => this.open(this.panel === panel ? 'none' : panel);
    switch (command) {
      case 'pulse':
        if (this.panel === 'none' && this.game.phase !== 'title') this.wantsPulse = true;
        else this.command('begin');
        break;
      case 'photo':
        toggle('photo');
        break;
      case 'atlas':
        toggle('atlas');
        break;
      case 'codex':
        toggle('codex');
        break;
      case 'menu':
        this.open(this.panel === 'none' ? 'menu' : 'none');
        break;
      case 'begin':
        if (this.panel === 'none') this.begin();
        break;
      case 'shutter':
        if (this.panel === 'photo') this.ui.shutter();
        break;
    }
  }

  private travel(id: RealmId): void {
    const entry = realmEntry(id);
    if (!entry.world) return;
    this.open('none');
    if (entry.world !== this.world) {
      this.world = entry.world;
      this.game = new Game(this.world);
      this.audio.setScore(this.world.score);
      void this.raise();
    }
    this.game.begin();
  }

  private restart(): void {
    clearSave(this.slot);
    this.resumed = false;
    this.game = new Game(this.world);
    this.audio.setScore(this.world.score);
    this.open('none');
    void this.raise();
  }

  private moor(): void {
    const { craft } = this.game;
    this.harbour.x = craft.x;
    this.harbour.y = craft.y;
    this.harbour.z = craft.z;
    this.harbour.yaw = craft.yaw;
  }

  private save(): void {
    if (this.dark) return;
    const save: Save = { version: 1, realm: this.world.id, progress: this.game.world.progress(), craft: this.harbour, settings: this.settings };
    writeSave(this.slot, save);
    this.sinceSave = 0;
  }

  private readonly tick = (now: number): void => {
    if (this.dark) return;
    requestAnimationFrame(this.tick);
    const began = performance.now();
    const dt = Math.min((now - this.last) / 1000, 0.25);
    this.last = now;
    const { stage, game } = this;
    if (stage?.game !== game) return;
    if (devicePixelRatio !== this.ratio) this.resize();

    game.steady = this.stillness.matches;
    this.input.situate({ phase: game.phase, panel: this.panel, speed: Math.hypot(game.craft.vx, game.craft.vz), canWake: this.canWake });
    const controls = this.input.read(dt);
    const running = this.panel === 'none';
    let events: readonly GameEvent[] = [];
    if (running) {
      events = game.advance(dt, { ...controls, pulse: controls.pulse || this.wantsPulse });
      this.wantsPulse = false;
      if (game.craft.skim > 0.9) this.moor();
    }
    const sample = game.sample();
    const frame = { ...sample, dt: Math.max(sample.time - this.drawn, 0) };
    this.drawn = sample.time;
    if (this.panel === 'photo') {
      movePhoto(this.photo, this.input.readPhoto(dt));
      const time = frame.time;
      const opened = this.photoOpened;
      opened.since += dt;
      const framed = photoView(this.photo, frame.craft, (x, z) => Math.max(game.sea.height(x, z, time), game.realm.ground(x, z)), this.photoFrame);
      frame.view = blendView(opened.on, framed, smoothstep(0, PHOTO_EASE_SECONDS, opened.since), framed);
    }

    const state = this.describe(frame.view);
    for (const event of events) {
      stage.event(event);
      this.ui.event(event, state);
      this.sound(event);
      if (event.kind === 'splash') this.input.rumble(0.15 + event.amount * 0.45, 90 + event.amount * 160);
      if (event.kind === 'relay') this.input.rumble(0.8, 650);
    }
    stage.focus(this.panel === 'photo' ? photoFocus(this.photo) : null);
    stage.render(frame);
    if (this.leaving?.game === game) this.leaving.render(frame);
    if (this.wantsShutter) this.capture();
    this.ui.update(state);
    this.listen(dt, frame.view);

    this.sinceSave += dt;
    if (events.some((e) => e.kind === 'relay' || e.kind === 'conduit' || e.kind === 'gate-cross')) this.save();
    else if (running && game.phase === 'playing' && this.sinceSave > AUTOSAVE_SECONDS) this.save();

    if (this.settings.quality === 'auto' && !this.building && !this.leaving) {
      const change = this.governor.observe(dt, (performance.now() - began) / 1000, stage.profile.name);
      if (change.scale !== stage.scale) {
        stage.scale = change.scale;
        this.resize();
      }
      if (change.profile !== stage.profile.name) void this.raise();
    }
  };

  private describe(view: { position: { x: number; z: number }; look: { x: number; z: number } }): UiState {
    const { game, bearings } = this;
    const { craft, world } = game;
    const heading = Math.atan2(view.look.x - view.position.x, -(view.look.z - view.position.z));
    bearings.length = 0;
    this.canWake = false;
    const mark = (kind: Bearing['kind'], id: string, p: { x: number; y: number; z: number }, lit: boolean) => {
      const dx = p.x - craft.x;
      const dz = p.z - craft.z;
      const rise = p.y - craft.y;
      bearings.push({ kind, id, angle: wrapAngle(Math.atan2(dx, -dz) - heading), distance: Math.hypot(dx, dz), rise, lit });
      return Math.hypot(dx, dz, rise) < PULSE_RANGE * 0.92;
    };
    game.realm.relays.forEach((relay, r) => {
      const state = world.relays[r]!;
      const ready = state.conduits.every(Boolean);
      const near = mark('relay', relay.id, world.corePosition(r), state.phase !== 'dormant');
      if (near && ready && state.phase === 'dormant') this.canWake = true;
      if (state.phase !== 'dormant') return;
      relay.conduits.forEach((at, i) => {
        const close = mark('conduit', `${relay.id}-${i}`, { x: at.x, y: at.y + relay.core * at.scale, z: at.z }, state.conduits[i]!);
        if (close && !state.conduits[i]) this.canWake = true;
      });
    });
    mark('gate', 'gate', world.gateCentre(), world.gate === 'open' || world.gate === 'crossed');
    return {
      phase: game.phase,
      phaseTime: game.phaseTime,
      panel: this.panel,
      world,
      realm: realmEntry(this.world.id),
      realms: REALMS,
      resumed: this.resumed,
      settings: this.settings,
      craft: { x: craft.x, y: craft.y, z: craft.z, yaw: craft.yaw, speed: Math.hypot(craft.vx, craft.vz), height: craft.height, skim: craft.skim },
      bearings,
      canWake: this.canWake,
      photo: this.photo,
      device: this.input.device,
    };
  }

  private sound(event: GameEvent): void {
    this.audio.cue(this.cueFor(event));
    if (event.kind === 'relay') this.audio.setStems(this.stems());
  }

  /** What the speakers need of an event: where the realm answers a relay or the gate, and the order of a stone. */
  private cueFor(event: GameEvent): AudioCue {
    switch (event.kind) {
      case 'conduit':
        return { kind: 'conduit', index: event.lit - 1 };
      case 'relay':
        return { ...event, at: this.world.relays[event.index]!.reveal };
      case 'gate-open':
        return { kind: 'gate-open', at: this.game.world.gateCentre() };
      default:
        return event;
    }
  }

  private stems(): number[] {
    return this.game.world.relays.map((r) => (r.phase === 'dormant' ? 0 : 1));
  }

  private listen(dt: number, view: { position: Vec3; look: Vec3 }): void {
    const { game } = this;
    const c = game.craft;
    const ray = game.ray && game.ray.mode !== 'dormant' ? { x: game.ray.x, y: game.ray.y, z: game.ray.z } : null;
    const { position: p, look } = view;
    const scene = this.panel === 'photo' ? 'photo' : this.panel !== 'none' ? 'paused' : game.phase === 'title' ? 'title' : game.phase === 'epilogue' ? 'finale' : 'play';
    this.audio.setStems(this.stems());
    this.audio.update({
      dt,
      scene,
      speed: Math.hypot(c.vx, c.vz),
      altitude: Math.max(0, c.height),
      skim: c.skim,
      unfurl: clamp(c.unfurl, 0, 1),
      turn: clamp(-c.yawRate, -1, 1),
      lift: game.air.liftStrength,
      current: game.air.current,
      awaken: game.world.awaken,
      relayNear: game.relayNearness(),
      listener: { x: p.x, y: p.y, z: p.z, yaw: Math.atan2(look.x - p.x, -(look.z - p.z)) },
      pace: this.panel === 'none' ? game.pace() : 1,
      ray,
    });
  }

  /** The drawing buffer is only valid within the frame that drew it. */
  private capture(): void {
    this.wantsShutter = false;
    this.stage?.canvas.toBlob((blob) => {
      if (!blob) return;
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `cyberworlds-${this.world.id}.png`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    }, 'image/png');
  }

  /** Read by the headless playthrough. */
  get stats() {
    return this.stage?.stats ?? null;
  }
}
