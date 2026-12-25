import '@fontsource/forum/latin-400.css';
import '@fontsource/jost/latin-400.css';
import './play.css';
import { WebGLRenderer } from 'three';
import { PlayerHands } from '../../src/journey/hands';
import { Play, type Player } from '../../src/journey/play';
import type { OpenRealm, Realm } from '../../src/journey/realm';
import { Sound } from '../../src/journey/sound';
import { Words } from '../../src/journey/words';
import { WORLDS } from '../../src/journey/worlds';
import type { WorldSave } from '../../src/sim/world/save';

/** The keys, in the lower corner until the player has them. */
const KEYS = 'W / S go and slow &nbsp; A / D turn<br />Space leap; in the air, fold and spread<br />Shift or mouse button speak; hold to call<br />Mouse look &nbsp; H these keys';
const SHOWN_FOR = 25;

export interface Shown<R extends Realm> {
  /** Which of the seven, counted from 1. */
  world: number;
  open: OpenRealm<R>;
  /** ?from=<name> wakes part way, where such a save would. */
  from?: Record<string, Partial<WorldSave> & { act: string }>;
  /** Who plays instead of the player: ?pilot, or what else the page's own words ask for. Called once, before the first step. */
  player?(realm: R, params: URLSearchParams): (Player & { called(): string }) | undefined;
  /** More that a script may want to know of a moment. */
  read?(realm: R): Record<string, unknown>;
}

/**
 * One world played on a page of its own, as the journey plays it: ?q=medium for a slower machine, ?from=<name>, ?pilot
 * lets the scripted player show the way. `window.play` lets a script hold the clock (?script) and take frames.
 */
export async function show<R extends Realm>({ world, open, from = {}, player, read: more }: Shown<R>): Promise<void> {
  const params = new URLSearchParams(location.search);
  document.body.insertAdjacentHTML('beforeend', `<canvas></canvas><div id="words" role="status"></div><div id="keys">${KEYS}</div>`);
  const canvas = document.querySelector('canvas')!;
  const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', reversedDepthBuffer: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const saved = from[params.get('from') ?? ''];
  const realm = await open(renderer, params.get('q') === 'medium' ? 'medium' : 'high', saved && { beats: [], latches: [], journey: 0, ...saved });
  const { state, pipeline } = realm;
  const scripted = player?.(realm, params);
  const play = new Play(realm, world - 1, saved);

  let helpUntil = SHOWN_FOR;
  let sound: Sound | undefined;
  const wake = () => {
    if (sound) return;
    const context = new AudioContext();
    sound = new Sound(context, context.destination);
    play.voice = sound.enter(realm, WORLDS[world - 1]!);
  };
  const hands = new PlayerHands(canvas, (what) => what === 'keys' && (helpUntil = helpUntil > state.time ? 0 : Infinity), wake);
  const words = new Words(document.getElementById('words')!);
  const help = document.getElementById('keys')!;
  const own: Player = () => hands.read();

  function resize() {
    renderer.setSize(innerWidth, innerHeight, false);
    pipeline.setSize(innerWidth * renderer.getPixelRatio(), innerHeight * renderer.getPixelRatio());
    play.camera.aspect = innerWidth / innerHeight;
  }
  resize();
  addEventListener('resize', resize);

  function draw(dt: number) {
    play.draw(dt);
    words.step(state.words?.line.text, dt);
    help.style.opacity = String(helpUntil > state.time && !scripted ? 1 : 0);
  }

  const auto = !params.has('script');
  let whole = auto;
  if (!auto) void pipeline.whole().then(() => (whole = true));
  let last = performance.now();
  function loop(now: number) {
    const dt = Math.min(Math.max(now - last, 0) / 1000, 0.1);
    last = now;
    if (auto && realm.ready) {
      hands.poll(play.glance, dt);
      play.advance(dt, scripted ?? own);
      draw(dt);
      sound?.frame();
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  const read = () => {
    const v = state.voyager;
    const { x, y, z } = v.at;
    return { t: +state.time.toFixed(2), act: state.story.act, phase: scripted?.called() ?? '', mode: v.mode, line: v.run?.line ?? '', at: [x, y, z].map(Math.round), speed: Math.round(Math.hypot(v.vel.x, v.vel.y, v.vel.z)), words: state.words?.line.text ?? '', ...more?.(realm) };
  };
  const skip = (seconds: number) => play.advance(seconds, scripted ?? own);
  /** Moves the world on by `seconds` and draws one frame. */
  const frame = (seconds: number) => {
    skip(seconds);
    draw(Math.min(Math.max(seconds, 1 / 60), 0.1));
    return read();
  };
  const api = {
    get ready() {
      return whole && realm.ready && realm.whole !== false;
    },
    read,
    /** Moves the world on by `seconds` without drawing. */
    skip,
    frame,
    /** Goes to a second of the play, undrawn but for the last half, so wakes and springs are as they would be. */
    view(second: string) {
      if (state.time < Number(second) - 0.5) skip(Number(second) - 0.5 - state.time);
      while (state.time < Number(second)) frame(1 / 30);
    },
    step(seconds: number) {
      for (let t = 0; t < seconds - 1e-6; t += 1 / 60) frame(1 / 60);
    },
    pipeline,
    profile: (frames?: number) => pipeline.profile(() => void frame(1 / 60), frames),
  };
  (window as unknown as { play: typeof api }).play = api;
}

/** A pilot as the page's player. */
export const piloted = <S>(pilot: { name: string; hands(state: S, dt: number): ReturnType<Player> }): Player & { called(): string } =>
  Object.assign((state: unknown, dt: number) => pilot.hands(state as S, dt), { called: () => pilot.name });
