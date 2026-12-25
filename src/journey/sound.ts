import { type Air, createAir } from '../audio/air';
import { arrangeBar, arrangeCodaBar, type Ensemble } from '../audio/arrange';
import { createBed } from '../audio/bed';
import { type Body, createBody, type Going } from '../audio/body';
import { coast } from '../audio/coast';
import { createMaster, LEVEL, OPEN } from '../audio/master';
import { currents } from '../audio/recordings';
import { createScheduler } from '../audio/scheduler';
import { createBand } from '../audio/stems';
import { BARS_PER_CHORD, BEATS_PER_BAR, chordAtBar, CODA_CHORDS } from '../audio/theme';
import { createRng, degreeHz, nearestDegree, rising, scoreSeed, type Song } from '../audio/theory';
import { sounds } from '../audio/things';
import { bellOn, createChannel, createRig, follow, glassBow, hasRoom, smooth, struck, toll, withSend } from '../audio/voices';
import { apply, dist, POSE0, type Vec3 } from '../sim/world/space';
import type { WorldState } from '../sim/world/types';
import type { VoyagerState } from '../sim/world/voyager';
import type { Realm, Voice } from './realm';

/** What a world gives the journey to play it by: what it sings, and what its air is made of. */
export interface Sings {
  song: Song;
  air: Air;
}

const SEED = 0x5eed;
/** Seconds the score is written ahead of what is heard: longer than the page is ever held up, building a world. */
const AHEAD = 2.5;
/** The air in the cloud, and how one goes there. */
const CLOUD: Air = { low: 0.12, wind: 0.45, fine: 0.1 };
const FLOWN: Going = { speed: 38, on: 'air', calls: 0, rush: 0.42 };
/** Seconds after the first press at which the lights down the fairway answer it. */
const KINDLED = [0.5, 1.15, 1.8, 2.5, 3.2, 4, 4.9];
/** How many beats of a world's story have gone before each of its instruments comes in. */
const JOINS = { water: 2, resonance: 4 };
const ALONE: Ensemble = { water: false, resonance: false, sky: false, finale: false };
const ALL: Ensemble = { water: true, resonance: true, sky: true, finale: false };
/** Metres at which a noise in the world has half gone. */
const CARRIES = 420;
/** Under water nothing above this gets to the ears, Hz. */
const UNDER = 700;
/** Line trims in dB, measured across the six-second run in scripts/listen.mjs. */
const LINE: Record<string, number> = { meridian: 0, canopy: 4, zenith: 1.3, archive: -4.4, mountain: 1.2, helios: 0, continuum: 4.4 };

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/**
 * All that is heard, from the first press to the last world. One theme goes the whole way and every world sings it in its
 * own mode: a flute alone in the cloud, one more instrument with each turn of a world's story, all of them once its
 * great thing has happened, and the theme walked home as the Voyager leaves. The body of the Voyager, the air and the
 * noises of things sound alike everywhere; what only one world has to say comes from the world (`Realm.voice`).
 */
export class Sound {
  private readonly master;
  private readonly rig;
  private readonly bed;
  private readonly band;
  private readonly body: Body;
  readonly currents;
  private readonly air;
  private readonly scheduler = createScheduler(AHEAD);
  private readonly rng = createRng(SEED);
  private song: Song | undefined;
  private ensemble = ALONE;
  /** The theme is being walked home, until this time. */
  private home = 0;
  /** The song that takes over when it is. */
  private next: Song | undefined;
  /** Where great stones and lights ring: well back in the hall. */
  private readonly hall;
  private spoke = false;
  /** Instruments still to be made, one a frame. */
  private unmade: (() => void)[] = [];

  constructor(
    private readonly ctx: BaseAudioContext,
    out: AudioNode,
  ) {
    const { music, foley } = (this.master = createMaster(ctx, out, SEED));
    this.rig = createRig(ctx, music.send, SEED);
    this.bed = createBed(this.rig, music.dry);
    this.band = createBand(this.rig, music.dry);
    this.rig = withSend(this.rig, foley.send);
    this.currents = currents(this.rig, foley.dry);
    this.body = createBody(this.rig, foley.dry, this.rng);
    this.air = createAir(this.rig, foley.dry);
    this.hall = createChannel(this.rig, foley.dry, 0.6, 0.8);
  }

  set on(on: boolean) {
    smooth(this.master.volume, on ? 1 : 0, this.ctx.currentTime, 0.1);
  }

  /** On the way to a world: its song, on one flute. A song still being walked home is let end. */
  towards({ song }: Sings): void {
    const now = this.ctx.currentTime;
    this.music(1);
    if (now < this.home) this.next = song;
    else if (song !== this.song) this.begin(song);
  }

  /** The first press of all: a low bell under the bay, and each light down the fairway a step higher and further off. */
  kindles({ song }: Sings): void {
    const { rig, hall } = this;
    const now = this.ctx.currentTime + 0.06;
    toll(rig, hall, now, song, 7, 0.16);
    glassBow(rig, hall, now, degreeHz(song, 14), 0.02, 3.6, -0.2);
    glassBow(rig, hall, now + 0.9, degreeHz(song, 18), 0.014, 3.4, 0.2);
    KINDLED.forEach((after, i) => struck(rig, hall, now + after, 'steel', degreeHz(song, rising(i)), 0.17 * 0.84 ** i, (i % 2 ? 0.55 : -0.55) * 0.9 ** i));
  }

  /** In a world, until its voice is stopped. */
  enter(realm: Realm, { song, air }: Sings): Voice {
    const { ctx, master } = this;
    const { state, world } = realm;
    const out = new GainNode(ctx);
    out.connect(master.foley.dry);
    const coastOut = new GainNode(ctx);
    coastOut.connect(master.foley.dry);
    const shore = coast(realm, coastOut, master.foley.send);
    const running = LEVEL * 10 ** (LINE[world.plan.id]! / 20);
    let listening = false;
    const own = realm.voice?.(ctx, out);
    if (own?.scored) out.connect(new GainNode(ctx, { gain: 0.22 })).connect(master.foley.send);
    follow(master.colour, 2300 + 3500 * air.wind + 1500 * air.fine, ctx.currentTime, 1.5);
    if (own?.scored) this.rest();
    else this.towards({ song, air });
    const ears = new Map(world.plan.ears.map((e) => [e.id, e]));
    let fell = 0;
    let gone = false;
    return {
      ready: Promise.all([shore.ready, own?.ready]),
      resonate: (strike) => {
        const { rig, hall } = this;
        const now = ctx.currentTime;
        const ring = (step: number, after: number, vel: number) => struck(rig, hall, now + after, 'steel', degreeHz(song, rising(step)), vel, 0.3 * Math.sin(step * 2));
        if (strike) {
          // Each ring of a run is a step up from the last, with its octave just after.
          ring(strike - 1, 0, 0.25);
          ring(strike + 2, 0.09, 0.085);
          return;
        }
        toll(rig, hall, now, song, 7, 0.24);
        [0, 2, 3, 4, 5].forEach((step, i) => ring(step, 0.05 + 0.17 * i, 0.26 * 0.84 ** i));
        glassBow(rig, hall, now + 0.5, degreeHz(song, 18), 0.022, 3);
      },
      step: () => {
        const now = ctx.currentTime;
        const v = state.voyager;
        own?.step?.();
        for (const s of state.heard) if (hasRoom(this.rig, 8)) sounds(this.rig, master.foley.dry, now, { kind: s.kind, pitch: s.pitch, gain: (s.gain ?? 1) / (1 + dist(s.at, v.at) / CARRIES), pan: side(v, s.at) }, this.rng, song);
        for (const e of state.events) {
          if (e.kind === 'signal' && !e.carrier) {
            this.currents.strike(0.24, song);
            this.body.speaks(song, now);
          } else if (e.kind === 'latched') this.currents.strike(0.7, song);
          else if (e.kind === 'landed') this.body.lands(e.medium === 'water' ? 'water' : 'ground', clamp01(0.15 + fell / 24), now);
          else if (e.kind === 'lit' && hasRoom(this.rig, 24)) {
            const ear = ears.get(e.ear)!;
            const at = apply(state.poses.get(ear.part) ?? POSE0, ear.at);
            shore.lit(side(v, at));
            const note = ear.tone ? nearestDegree(song, ear.tone) : 21;
            struck(this.rig, this.hall, now, 'steel', degreeHz(song, note), 0.1 / (1 + dist(at, v.at) / CARRIES), side(v, at));
          }
        }
        fell = Math.max(0, -v.vel.y);
      },
      frame: (camera, dt) => {
        const now = ctx.currentTime;
        const { voyager: v, story } = state;
        const under = v.mode === 'dive';
        const speed = Math.hypot(v.vel.x, v.vel.y, v.vel.z);
        const on = under ? 'under' : v.mode === 'run' ? 'line' : v.mode !== 'skim' ? 'air' : v.touch.medium === 'water' ? 'water' : 'ground';
        const cover = shore.frame(speed, on === 'water');
        const going: Going = { speed, on, calls: v.signal.carrier ? 1 : 0, rush: Math.min(1, speed / 90 + Math.max(0, -v.vel.y) / 110) };
        this.currents.move(going, v.at.y - (world.plan.waterline ?? 0), cover);
        const quiet = world.plan.id === 'continuum' && story.act === 'answer';
        if (listening !== quiet) {
          this.music(quiet ? 0.24 : 1);
          listening = quiet;
        }
        follow(master.travel, on === 'line' ? running : LEVEL, now, 0.32);
        this.body.goes(going, song, now);
        this.air(cover ? { ...air, wind: air.wind * (1 - cover) } : air, now);
        follow(master.tone, under ? UNDER : OPEN, now, 0.12);
        this.band.soar = v.body.glide.value;
        this.band.breathless = v.mode === 'fold';
        this.grow(state);
        own?.frame(camera, dt);
        if (story.act !== 'departed' || gone) return;
        gone = true;
        this.walkHome(song);
        smooth(out.gain, 0, now, 0.8);
      },
      stop: () => {
        smooth(coastOut.gain, 0, ctx.currentTime, 0.7);
        follow(master.travel, LEVEL, ctx.currentTime, 0.32);
        smooth(out.gain, 0, ctx.currentTime, 0.7);
        follow(master.tone, OPEN, ctx.currentTime, 0.3);
        setTimeout(() => (own?.stop(), out.disconnect(), coastOut.disconnect()), 5000);
      },
    };
  }

  /** In the cloud, once a frame. */
  flies(signal: boolean): void {
    const now = this.ctx.currentTime;
    const going = { ...FLOWN, calls: signal ? 1 : 0 };
    if (signal && !this.spoke && this.song) this.body.speaks(this.song, now);
    this.spoke = signal;
    if (this.song) this.body.goes(going, this.song, now);
    this.currents.move(going, 240);
    this.air(CLOUD, now);
  }

  /** Once a frame, wherever one is. */
  frame(): void {
    this.unmade.shift()?.();
    if (this.next && this.ctx.currentTime >= this.home) this.begin(this.next);
    this.scheduler.pump(this.ctx.currentTime);
  }

  /** Falls silent, for a world that brings a score of its own. */
  private rest(): void {
    this.scheduler.stop();
    this.bed.release(this.ctx.currentTime);
    this.song = this.next = undefined;
    this.home = 0;
    this.music(0);
  }

  private music(level: number): void {
    const { music } = this.master;
    for (const { gain } of [music.dry, music.send]) follow(gain, level, this.ctx.currentTime, 1.2);
  }

  private begin(song: Song): void {
    const { ctx, bed, band, rig } = this;
    this.song = song;
    this.next = undefined;
    this.home = 0;
    this.ensemble = ALONE;
    bed.setAwaken(0, ctx.currentTime);
    band.setLevels([0, 0, 0], ctx.currentTime);
    bed.release(ctx.currentTime);
    bed.setScore(song, ctx.currentTime);
    this.unmade = song.mode.flatMap((_, degree) => ['pluck' as const, 'steel' as const, bellOn(song, degree)].map((kind) => () => void rig.bank.pitched(kind, degreeHz(song, degree + 14))));
    this.unmade.push(...(['doum', 'tak', 'ghost'] as const).map((stroke) => () => void rig.bank.drum(stroke, song.tonic)));
    this.sing(song, ctx.currentTime + 1);
  }

  /** From the top of the theme. */
  private sing(song: Song, start: number): void {
    const { bed, band, scheduler } = this;
    const seed = scoreSeed(song);
    const beat = 60 / song.tempo;
    scheduler.start(start, beat * BEATS_PER_BAR, (bar, time) => {
      const chord = chordAtBar(bar);
      if (bar % BARS_PER_CHORD === 0) bed.onChord(song, chord, time, beat * BEATS_PER_BAR * BARS_PER_CHORD - 1.2);
      for (const note of arrangeBar({ bar, chord, modeSize: song.mode.length, ensemble: this.ensemble, seed })) scheduler.at(time + note.beat * beat, (t) => band.play(note, t, beat, song));
    });
  }

  /** The theme's end, with every instrument. */
  private walkHome(song: Song): void {
    const { ctx, bed, band, scheduler } = this;
    const beat = 60 / song.tempo;
    const bars = beat * BEATS_PER_BAR;
    const start = scheduler.nextBeat(ctx.currentTime + 0.1, BEATS_PER_BAR);
    this.song = song;
    this.home = start + CODA_CHORDS.length * bars;
    this.music(1);
    band.setLevels([0.8, 0.8, 0.8], ctx.currentTime);
    bed.release(start);
    scheduler.start(start, bars, (bar, time) => {
      const chord = CODA_CHORDS[bar];
      if (!chord) return;
      const held = bar === CODA_CHORDS.length - 2 ? 2 : 1;
      if (bar < CODA_CHORDS.length - 1) bed.onChord(song, chord, time, bars * held - 1.2);
      for (const note of arrangeCodaBar(bar, chord, song.mode.length, scoreSeed(song))) scheduler.at(time + note.beat * beat, (t) => band.play(note, t, beat, song));
    });
  }

  private grow({ story }: WorldState): void {
    if (story.act === 'departed') return;
    const all = story.act === 'after';
    const [water, resonance] = [all || story.beats.size >= JOINS.water, all || story.beats.size >= JOINS.resonance];
    if (water === this.ensemble.water && resonance === this.ensemble.resonance && all === this.ensemble.sky) return;
    const now = this.ctx.currentTime;
    this.ensemble = all ? ALL : { ...ALONE, water, resonance };
    // The great thing has happened: every instrument takes the theme from its first note, whatever bar it had come to.
    if (all && this.song) {
      this.currents.strike(0.8, this.song);
      this.sing(this.song, this.scheduler.nextBeat(now + 0.1, BEATS_PER_BAR));
    }
    // Leave room for the last stem to rise above the two already playing.
    this.band.setLevels(all ? [0.92, 1, 1] : [Number(water), Number(resonance), 0], now);
    this.bed.setAwaken(all ? 1 : resonance ? 0.6 : water ? 0.3 : 0, now);
  }
}

/** How far to one side of the Voyager a thing is, -0.8..0.8. */
function side({ at, yaw }: VoyagerState, thing: Vec3): number {
  const [x, z] = [thing.x - at.x, thing.z - at.z];
  return (0.8 * (x * Math.cos(yaw) - z * Math.sin(yaw))) / Math.max(1, Math.hypot(x, z));
}
