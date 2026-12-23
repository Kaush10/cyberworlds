import { controlsAtRest } from '../sim/game';
import { clamp, damp } from '../sim/math';
import type { Command, Input, PhotoInput, Situation } from './contract';
import { Gamepads, PAD } from './gamepad';
import { Keyboard } from './keyboard';
import { Pointers } from './pointer';
import { cruiseThrottle, DeviceTracker, drain, LIFT_EASE, newLook, sceneOf, slew, STEER_EASE, stepLook, THROTTLE_EASE, type Device, type Scene } from './shape';
import { TouchDeck } from './touch';

/** Right stick look, radians per second at full deflection. */
const STICK_LOOK = { yaw: 2.6, pitch: 1.6 };
/** Photo Mode rates per second at full deflection, and how quickly they gather and settle. */
const PHOTO = { orbit: 1.1, stickOrbit: 1.9, stickPitch: 1.2, zoom: 1.1, lens: 26, lift: 7, gather: 9, settle: 16 };

type PhotoChannel = keyof PhotoInput;
const CHANNELS: readonly PhotoChannel[] = ['yaw', 'pitch', 'zoom', 'lens', 'lift'];

/** Keyboard and mouse, gamepad and touch, folded into one pilot's hands. */
export function createInput(surface: HTMLElement, command: (c: Command) => void): Input {
  const devices = new DeviceTracker(matchMedia('(pointer: coarse)').matches ? 'touch' : 'keyboard');
  const heard = (device: Device, deliberate: boolean) => devices.hear(device, deliberate, performance.now() / 1000);
  let scene: Scene = 'title';
  let speed = 0;
  const hooks = { command, heard, scene: () => scene };
  const keys = new Keyboard(hooks);
  const deck = new TouchDeck(command, heard);
  const pointers = new Pointers(surface, deck, hooks);
  const pads = new Gamepads(heard);

  const eased = { steer: 0, throttle: 0, ascend: 0, dive: 0 };
  const look = newLook();
  const controls = controlsAtRest();
  const photo: PhotoInput = { yaw: 0, pitch: 0, zoom: 0, lens: 0, lift: 0 };
  const photoWant: PhotoInput = { yaw: 0, pitch: 0, zoom: 0, lens: 0, lift: 0 };
  const photoRate: PhotoInput = { yaw: 0, pitch: 0, zoom: 0, lens: 0, lift: 0 };
  const photoQueued: PhotoInput = { yaw: 0, pitch: 0, zoom: 0, lens: 0, lift: 0 };

  const release = () => {
    keys.release();
    pointers.release();
    deck.release();
  };
  const hidden = () => document.hidden && release();
  addEventListener('blur', release);
  document.addEventListener('visibilitychange', hidden);

  /** Discrete gamepad requests, read off button edges. Meaning shifts with the scene. */
  const padCommands = () => {
    const went = (b: number) => pads.went(b);
    if (went(PAD.start)) command('menu');
    if (scene === 'title') {
      if (went(PAD.a) || went(PAD.x) || Math.hypot(pads.left.x, pads.left.y) > 0.6) command('begin');
      return;
    }
    if (scene === 'panel' || scene === 'photo') {
      if (went(PAD.b)) command('menu');
      if (scene === 'photo' && went(PAD.y)) command('photo');
      if (scene === 'panel' && went(PAD.back)) command('atlas');
      return;
    }
    if (went(PAD.x)) command('pulse');
    if (went(PAD.y)) command('photo');
    if (went(PAD.back)) command('atlas');
  };

  return {
    get device() {
      return devices.device;
    },

    situate(situation: Situation) {
      const next = sceneOf(situation.phase, situation.panel);
      // Entering flight, nothing on screen should keep focus and swallow Space or Enter.
      if (next === 'flight' && scene !== 'flight' && document.activeElement instanceof HTMLElement && document.activeElement.closest('button')) {
        document.activeElement.blur();
      }
      if (next !== 'flight' && pointers.stick.active) {
        pointers.stick.end();
        deck.drawStick(pointers.stick);
      }
      // Keys still held from flying must not start moving the photo camera.
      if (next === 'photo' && scene !== 'photo') keys.release();
      scene = next;
      speed = situation.speed;
      const touch = devices.device === 'touch';
      deck.show(!touch ? 'none' : scene === 'flight' ? 'flight' : scene === 'photo' || scene === 'epilogue' ? 'menu' : 'none');
    },

    read(dt: number) {
      pads.poll();
      padCommands();
      const k = keys;
      eased.steer = slew(eased.steer, k.on('KeyD', 'ArrowRight') - k.on('KeyA', 'ArrowLeft'), dt, STEER_EASE);
      eased.throttle = slew(eased.throttle, k.on('KeyW', 'ArrowUp') - k.on('KeyS', 'ArrowDown'), dt, THROTTLE_EASE);
      eased.ascend = slew(eased.ascend, k.on('Space'), dt, LIFT_EASE);
      eased.dive = slew(eased.dive, k.on('ShiftLeft', 'ShiftRight'), dt, LIFT_EASE);

      const stick = pointers.stick;
      const padThrottle = pads.left.y + pads.rt;
      controls.steer = clamp(eased.steer + pads.left.x + stick.value.x, -1, 1);
      controls.throttle = clamp(eased.throttle + padThrottle + (stick.active ? cruiseThrottle(stick.value.y) : 0), -1, 1);
      controls.ascend = clamp(eased.ascend + pads.held(PAD.a) + deck.rising, 0, 1);
      controls.dive = clamp(eased.dive + Math.max(pads.held(PAD.b), pads.lt) + deck.diving, 0, 1);
      controls.pulse = false;

      if (scene === 'flight' || scene === 'epilogue') {
        const stickHeld = pads.right.x !== 0 || pads.right.y !== 0;
        const dyaw = pointers.yaw - pads.right.x * STICK_LOOK.yaw * dt;
        const dpitch = pointers.pitch - pads.right.y * STICK_LOOK.pitch * dt;
        stepLook(look, dyaw, dpitch, pointers.holding || stickHeld, speed, dt);
        controls.look.yaw = look.yaw;
        controls.look.pitch = look.pitch;
      }
      if (scene !== 'photo') pointers.take();
      return controls;
    },

    readPhoto(dt: number) {
      const k = keys;
      const want = photoWant;
      want.yaw = (k.on('KeyA', 'ArrowLeft') - k.on('KeyD', 'ArrowRight')) * PHOTO.orbit - (pads.right.x * PHOTO.stickOrbit + pads.left.x * PHOTO.orbit);
      want.pitch = -pads.right.y * PHOTO.stickPitch;
      want.zoom = (k.on('Minus', 'NumpadSubtract') - k.on('Equal', 'NumpadAdd') + pads.lt - pads.rt) * PHOTO.zoom;
      want.lens = (k.on('KeyQ') + pads.held(PAD.lb) - k.on('KeyR') - pads.held(PAD.rb)) * PHOTO.lens;
      want.lift = (k.on('KeyW', 'ArrowUp') - k.on('KeyS', 'ArrowDown') + pads.held(PAD.up) - pads.held(PAD.down) + pads.left.y) * PHOTO.lift;
      photoQueued.yaw += pointers.yaw;
      photoQueued.pitch += pointers.pitch;
      photoQueued.zoom += pointers.zoom;
      pointers.take();
      for (const c of CHANNELS) {
        photoRate[c] = damp(photoRate[c], want[c], PHOTO.gather, dt);
        const step = drain(photoQueued[c], PHOTO.settle, dt);
        photoQueued[c] -= step;
        photo[c] = photoRate[c] * dt + step;
      }
      return photo;
    },

    rumble(strength: number, ms: number) {
      if (devices.device === 'gamepad') pads.rumble(clamp(strength, 0, 1), ms);
      else if (devices.device === 'touch') navigator.vibrate?.(Math.round(ms * clamp(strength, 0, 1)));
    },

    dispose() {
      removeEventListener('blur', release);
      document.removeEventListener('visibilitychange', hidden);
      keys.dispose();
      pointers.dispose();
      deck.dispose();
    },
  };
}
