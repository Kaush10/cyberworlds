import { type Camera, CubeCamera, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, NearestFilter, type Object3D, OrthographicCamera, PlaneGeometry, RedFormat, Scene, ShaderMaterial, type Vector3, WebGLCubeRenderTarget, type WebGLRenderer, WebGLRenderTarget } from 'three';
import type { Shared } from '../render/matter';
import { AIR } from '../render/optics';

/** The shell's picture of the world shows this layer and nothing else. */
const SEEN_BY_SHELL = 2;
/** Names what the shell shows, each with all that hangs from it. A few large shapes do: the picture is 64 pixels a side. */
export function seenByShell(...things: readonly Object3D[]): void {
  // What the eye itself cannot see, such as a mesh that only throws a shadow, the shell does not mirror either.
  for (const thing of things) thing.traverse((o) => o.layers.isEnabled(0) && o.layers.enable(SEEN_BY_SHELL));
}
/** A stand-in for something the frame lays in by itself, such as the sea or a floor of cloud: the shell sees it and the eye does not. */
export function onlyForShell<T extends Object3D>(o: T): T {
  o.layers.set(SEEN_BY_SHELL);
  return o;
}
const SIZE = 64;
const SHADOW = 512;
/** Half the width of the shell's own shadow map, metres: its widest form is 9 m across. */
export const REACH = 5.2;

/**
 * The light round the Voyager, taken from the world itself: a small picture of what the world names for it, one side of
 * it drawn again each frame, and the shadow its plates throw on one another. The shell reads the picture sharp as what
 * it mirrors and blurred as what lights it, so it picks up the sky on one side, lamps on the other and the water from
 * below in any world, with nothing set by hand.
 */
export class ShellLight {
  private readonly world = new WebGLCubeRenderTarget(SIZE, { type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter });
  private readonly eye = new CubeCamera(0.3, 60000, this.world);
  private readonly shade = new WebGLRenderTarget(SHADOW, SHADOW, { type: HalfFloatType, format: RedFormat, minFilter: NearestFilter, magFilter: NearestFilter });
  private readonly shadeCam = new OrthographicCamera(-REACH, REACH, REACH, -REACH, 0, 2 * REACH);
  private readonly shadeScene = new Scene();
  private side = -1;
  /** World places to the shadow map, -1 to 1. */
  readonly shadeMatrix = new Matrix4();

  constructor(caster: Mesh) {
    this.eye.layers.set(SEEN_BY_SHELL);
    this.shadeScene.add(caster);
    this.shadeScene.matrixWorldAutoUpdate = false;
  }

  get picture() {
    return this.world.texture;
  }

  get shadow() {
    return this.shade.texture;
  }

  /** Draws `sides` of the picture from `at` (all six the first time), and the plates' shadow from `sun`. */
  draw(renderer: WebGLRenderer, scene: Scene, at: Vector3, sun: Vector3, sides: number, shared: Shared | null): void {
    const { eye, shadeCam } = this;
    if (eye.coordinateSystem !== renderer.coordinateSystem) {
      eye.coordinateSystem = renderer.coordinateSystem;
      eye.updateCoordinateSystem();
    }
    eye.position.copy(at);
    eye.updateMatrixWorld();
    const target = renderer.getRenderTarget();
    const autoClear = renderer.autoClear;
    renderer.autoClear = true;
    // A picture this small has no use for a floor's own mirror, and the sun is lit for itself.
    let keptPx = 0, keptFloor = 0, keptSun = 0, keptReflect = 0, keptPlane = 0;
    if (shared) {
      keptPx = shared.uPxPerRad!.value;
      keptFloor = shared.uFloorOn!.value;
      keptSun = shared.uSunDraw!.value;
      keptReflect = shared.uReflect!.value;
      keptPlane = shared.uPlane!.value;
      shared.uPxPerRad!.value = SIZE / 2;
      shared.uFloorOn!.value = 0;
      shared.uSunDraw!.value = 0;
      shared.uReflect!.value = 0;
      shared.uPlane!.value = 0;
    }
    for (let i = this.side < 0 ? 6 : sides; i > 0; i--) {
      this.side = (this.side + 1) % 6;
      renderer.setRenderTarget(this.world, this.side);
      renderer.render(scene, eye.children[this.side] as Camera);
    }
    if (shared) {
      shared.uPxPerRad!.value = keptPx;
      shared.uFloorOn!.value = keptFloor;
      shared.uSunDraw!.value = keptSun;
      shared.uReflect!.value = keptReflect;
      shared.uPlane!.value = keptPlane;
    }

    shadeCam.position.copy(at).addScaledVector(sun, REACH);
    shadeCam.lookAt(at);
    shadeCam.updateMatrixWorld();
    renderer.setRenderTarget(this.shade);
    renderer.render(this.shadeScene, shadeCam);
    this.shadeMatrix.multiplyMatrices(shadeCam.projectionMatrix, shadeCam.matrixWorldInverse);
    renderer.setRenderTarget(target);
    renderer.autoClear = autoClear;
  }
}

/**
 * The sea as the shell sees it from a metre or two above: the renderer draws the real one after everything else, so it
 * is not in the scene. Sky and lens given back at each slant, and the sun's glitter.
 */
export function shellSea(shared: Shared): Mesh {
  const sea = new Mesh(
    new PlaneGeometry(40000, 40000).rotateX(-Math.PI / 2),
    new ShaderMaterial({
      uniforms: { ...shared },
      vertexShader: 'varying vec3 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: /* glsl */ `
        ${AIR}
        varying vec3 vP;
        void main() {
          vec3 d = normalize(vP - cameraPosition);
          vec3 r = normalize(vec3(d.x, abs(d.y) + 0.08, d.z));
          float roof = roofCover(vP, r);
          vec3 above = panoAt(r, 4.0) * mix(vec3(1.0), vec3(0.03, 0.06, 0.045), roof);
          float F = 0.03 + 0.97 * pow(max(1.0 - abs(d.y), 0.0), 4.0);
          vec3 glitter = uSunCol * pow(max(dot(r, uSunDir), 0.0), 40.0) * 2.0 * shadowVis(vP + uSunDir * 3.0);
          vec3 body = skyAt(vP, vec3(0.0, 1.0, 0.0)) * vec3(0.010, 0.022, 0.020);
          gl_FragColor = vec4(hazeTo((above + glitter) * F + body, cameraPosition, vP), 1.0);
        }`,
    }),
  );
  onlyForShell(sea);
  sea.frustumCulled = false;
  return sea;
}
