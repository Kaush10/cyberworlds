import {
  BufferGeometry,
  Float32BufferAttribute,
  HalfFloatType,
  LinearFilter,
  Mesh,
  OrthographicCamera,
  type PixelFormat,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  type IUniform,
  type WebGLRenderer,
  WebGLRenderTarget,
} from 'three';

const VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

/** Draws one screen-covering triangle with whichever pass material it is given. */
export class Quad {
  private readonly geometry = new BufferGeometry().setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  private readonly mesh = new Mesh(this.geometry);
  private readonly scene = new Scene().add(this.mesh);
  private readonly camera = new OrthographicCamera();

  constructor(private readonly renderer: WebGLRenderer) {
    this.mesh.frustumCulled = false;
  }

  draw(material: ShaderMaterial, target: WebGLRenderTarget | null): void {
    this.mesh.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    this.geometry.dispose();
  }
}

export const pass = (fragmentShader: string, uniforms: Record<string, IUniform>, defines: Record<string, string | number> = {}) =>
  new ShaderMaterial({ vertexShader: VERTEX, fragmentShader, uniforms, defines, depthTest: false, depthWrite: false, toneMapped: false });

export const halfFloatTarget = (format: PixelFormat = RGBAFormat) =>
  new WebGLRenderTarget(1, 1, { type: HalfFloatType, format, depthBuffer: false, generateMipmaps: false, minFilter: LinearFilter, magFilter: LinearFilter });

/** Pixel size of a target that is `1 / divisor` of the frame, never smaller than one pixel. */
export const scaled = (size: number, divisor: number) => Math.max(1, Math.round(size / divisor));

export const LUMA_GLSL = /* glsl */ `
float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
`;
