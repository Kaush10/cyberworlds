import { type Air, createAir, type Going } from '../audio/air';
import { createBed } from '../audio/bed';
import { createEffects } from '../audio/effects';
import { createMaster } from '../audio/master';
import { follow, pinkNoise } from '../audio/nodes';
import type { Song } from '../audio/theory';
import type { WorldState } from '../sim/world/types';
import { type Settings, VOLUMES } from './settings';

/** What a world gives the journey to sound it by: its chords, and what its air is made of. */
export interface Sings {
  song: Song;
  air: Air;
}

const SEED = 0x5eed;
/** Going nowhere, and through the cloud between two worlds. */
const STILL: Going = { speed: 0, climb: 0, onWater: false };
const CLOUD: Going = { speed: 38, climb: 0, onWater: false };
/** What great things sound like when a story moves them: how much of the deep, and how much water. */
const THINGS: Record<string, readonly [deep: number, water: number]> = {
  tear: [0.9, 0], groan: [0.5, 0], engine: [1, 0], clunk: [0.5, 0], splash: [0.8, 1], curtain: [0.4, 0.8],
};

/** All that is heard: a slow chord, the wind and the water, and a soft swell for whatever the player does. */
export class Sound {
  private readonly master;
  private readonly bed;
  private readonly effects;
  readonly air;
  private place: Sings | undefined;
  /** Whether the world was already awake when last heard: one that is entered awake does not wake again. */
  private awake = true;
  private readonly going = { speed: 0, climb: 0, onWater: false };

  constructor(private readonly ctx: BaseAudioContext, out: AudioNode, settings: Settings) {
    this.master = createMaster(ctx, out, SEED);
    const noise = pinkNoise(ctx, SEED);
    this.bed = createBed(ctx, this.master.ambience);
    this.air = createAir(ctx, noise, this.master.ambience);
    this.effects = createEffects(ctx, noise, this.master.effects);
    this.set(settings);
  }

  /** Takes the sliders as they stand. An ear hears loudness by its square. */
  set(settings: Settings): void {
    for (const id of VOLUMES) follow(this.master.volumes[id], (id === 'master' && settings.muted ? 0 : settings[id]) ** 2 * 1.25, this.ctx.currentTime, 0.03);
  }

  /** On the way to a world, or in it. */
  towards(place: Sings): void {
    this.place = place;
    this.bed.sing(place.song);
  }

  /** The soft swell of a press. */
  press(): void {
    this.effects.swell(this.bed.chord, 'press');
  }

  /** After each step of a world's rules, with what happened in it. */
  hear({ events, heard }: WorldState): void {
    const { effects, bed } = this;
    for (const { kind, gain = 1 } of heard) {
      const [deep, water] = THINGS[kind] ?? [0, 0];
      if (deep) effects.rumble(deep * Math.min(1, gain));
      if (water) effects.splash(water, 1);
    }
    for (const e of events) {
      if (e.kind === 'latched') effects.swell(bed.chord, 'done');
      else if (e.kind === 'signal') effects.swell(bed.chord, events.some((o) => o.kind === 'answer') ? 'answer' : 'press');
      else if (e.kind === 'touch' && e.medium === 'water') effects.splash(Math.min(1, e.amount / 30));
    }
  }

  /** Once a drawn frame: in a world, or with none in the cloud. `waits` while a menu lies over it. */
  frame(state?: WorldState, waits = false): void {
    if (!this.place) return;
    const v = state?.voyager;
    let going: Going;
    if (!v) going = CLOUD;
    else if (waits) going = STILL;
    else {
      this.going.speed = Math.hypot(v.vel.x, v.vel.y, v.vel.z);
      this.going.climb = v.vel.y;
      this.going.onWater = v.mode === 'skim' && v.touch.medium === 'water';
      going = this.going;
    }
    this.air.step(this.place.air, going);
    const awake = !state || state.story.act === 'after' || state.story.act === 'departed';
    if (awake && !this.awake) this.effects.wake(this.bed.chord);
    this.awake = awake;
    this.bed.step(!state ? 0.3 : awake ? 1 : Math.min(0.6, 0.15 * state.story.beats.size));
  }
}
