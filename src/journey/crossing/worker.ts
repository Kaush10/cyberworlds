import { BackSide, Mesh, PerspectiveCamera, Scene, ShaderMaterial, SphereGeometry, WebGLRenderer } from 'three';
import { clamp, smoothstep } from '../../sim/math';
import { type Hands, NO_HANDS } from '../../sim/world/voyager';
import { onlyForShell } from '../../voyager/light';
import { Voyager } from '../../voyager/model';
import { BALL_SKY, Cloud } from './cloud';
import { Flight } from './flight';
import type { CloudLight } from './light';
import type { Answer, Size, Told } from './messages';

/** Seconds the cloud takes to come over a world, to open into a way, to close to its thick, to tear, and to take up another light. */
const TAKES = { over: 1.5, open: 2.8, thicken: 1.7, part: 2.0, light: 2.6 };
/** Seconds of frames that decide whether it is drawn too finely, the longest frame it may take, and the coarsest it gets. */
const JUDGED = 0.75;
const LONGEST = 0.021;
const COARSEST = 1;

/** The crossing's own thread: it flies, and draws what is flown through, whatever the page is doing. */
class Drawn {
  hands: Hands = NO_HANDS;
  private readonly renderer;
  private readonly cloud;
  private readonly flight = new Flight();
  private readonly camera = new PerspectiveCamera(54, 1, 0.3, 200);
  private readonly scene = new Scene();
  private voyager: Voyager | undefined;
  /** 0..1 along each of the two changes, and which way each goes. */
  private bank = 1;
  private gone = 0;
  private to = { bank: 0, gone: 0 };
  private last = performance.now();
  private running = false;
  private shown = false;
  private judged = { time: 0, frames: 0 };

  constructor(canvas: OffscreenCanvas, private size: Size, private light: CloudLight, model: string) {
    this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    this.renderer.setClearColor(0, 0);
    this.cloud = new Cloud(this.renderer);
    this.cloud.shine(light);
    this.scene.add(onlyForShell(new Mesh(new SphereGeometry(100, 24, 16), new ShaderMaterial({ ...BALL_SKY, uniforms: this.cloud.light, side: BackSide, depthWrite: false }))));
    this.resize(size);
    void Voyager.load(null, model).then((voyager) => {
      this.voyager = voyager;
      this.scene.add(voyager.object);
    });
    this.run();
  }

  resize(size: Size): void {
    this.size = size;
    const [w, h] = [Math.round(size.width * size.ratio), Math.round(size.height * size.ratio)];
    this.renderer.setSize(w, h, false);
    this.cloud.setSize(w, h);
    this.camera.aspect = w / h;
  }

  turn(light: CloudLight): void {
    this.light = light;
  }

  over(light: CloudLight): void {
    this.cloud.shine((this.light = light));
    this.bank = 1;
    this.gone = 1;
    this.to = { bank: 1, gone: 0 };
    this.run();
  }

  thicken(): void {
    this.to.bank = 1;
  }

  part(): void {
    this.to.gone = 1;
  }

  private run(): void {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    requestAnimationFrame((now) => this.frame(now));
  }

  private frame(now: number): void {
    const dt = clamp((now - this.last) / 1000, 1 / 240, 0.1);
    this.last = now;
    this.judge(dt);
    const { flight, cloud, camera, voyager, to } = this;
    const before = { bank: this.bank, gone: this.gone };
    this.gone = toward(this.gone, to.gone, dt / (to.gone ? TAKES.part : TAKES.over));
    // The way opens once the world beneath is hidden.
    if (this.gone === 0) this.bank = toward(this.bank, to.bank, dt / (to.bank ? TAKES.thicken : TAKES.open));
    flight.step(this.hands, dt);
    cloud.shine(this.light, 1 - Math.exp(-dt / TAKES.light));
    const { eye, body } = flight;
    camera.position.set(eye.x, eye.y, eye.z);
    camera.rotation.set(-0.07, eye.yaw, 0, 'YXZ');
    camera.fov = eye.fov;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const { renderer } = this;
    renderer.setRenderTarget(cloud.near);
    renderer.clear();
    if (voyager) {
      voyager.object.position.set(body.x, body.y, body.z);
      voyager.object.rotation.set(body.pitch.value, body.yaw, body.roll.value, 'YXZ');
      voyager.applyShell(flight.shell.pose);
      voyager.setSun(cloud.light.uSunWay.value, cloud.light.uSun.value);
      // The ball it mirrors stays about it.
      this.scene.children[0]!.position.copy(voyager.object.position);
      voyager.light(renderer, this.scene);
      renderer.setRenderTarget(cloud.near);
      renderer.render(this.scene, camera);
    }
    cloud.draw(camera, { time: body.time, bank: smoothstep(0, 1, this.bank), gone: this.gone, spoke: flight.spoke });
    if (!this.shown) answer('shown');
    this.shown = true;
    if (before.gone > 0 && this.gone === 0) {
      answer('hidden');
      to.bank = 0;
    }
    if (before.bank < 1 && this.bank === 1) answer('thick');
    if (before.gone < 1 && this.gone === 1) {
      answer('gone');
      this.running = false;
    } else requestAnimationFrame((next) => this.frame(next));
  }

  /** Too slow for the screen, it draws fewer pixels. */
  private judge(dt: number): void {
    const { judged, size } = this;
    judged.time += dt;
    judged.frames++;
    if (judged.time < JUDGED) return;
    if (judged.time / judged.frames > LONGEST && size.ratio > COARSEST) this.resize({ ...size, ratio: Math.max(COARSEST, size.ratio * 0.8) });
    this.judged = { time: 0, frames: 0 };
  }
}

const toward = (from: number, to: number, step: number) => (from < to ? Math.min(to, from + step) : Math.max(to, from - step));
const answer = (what: Answer) => postMessage(what);

let drawn: Drawn;
onmessage = ({ data }: MessageEvent<Told>) => {
  if (data.kind === 'begin') drawn = new Drawn(data.canvas, data.size, data.light, data.model);
  else if (data.kind === 'size') drawn.resize(data.size);
  else if (data.kind === 'hands') drawn.hands = data.hands;
  else if (data.kind === 'over') drawn.over(data.light);
  else if (data.kind === 'light') drawn.turn(data.light);
  else drawn[data.kind]();
};
