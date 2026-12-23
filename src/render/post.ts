import { ACESFilmicToneMapping, Mesh, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, type Texture } from 'three';
import type { RenderContext } from './contract';

export interface Post {
  /** Reads the finished linear HDR frame and writes the final image to the canvas. */
  render(color: Texture, depth: Texture): void;
  setSize(width: number, height: number): void;
  dispose(): void;
}

export function createPost(ctx: RenderContext): Post {
  const material = new ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: { uColor: { value: null as Texture | null } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform sampler2D uColor;
      void main() {
        gl_FragColor = vec4(texture(uColor, vUv).rgb, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const quad = new Mesh(new PlaneGeometry(2, 2), material);
  const scene = new Scene().add(quad);
  const camera = new OrthographicCamera();
  return {
    render(color) {
      material.uniforms.uColor!.value = color;
      const { renderer } = ctx;
      renderer.toneMapping = ACESFilmicToneMapping;
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
    },
    setSize: () => {},
    dispose: () => material.dispose(),
  };
}
