import { BackSide, Mesh, PMREMGenerator, Scene, ShaderMaterial, SphereGeometry } from 'three';
import { AIR_GLSL, airUniforms } from './atmosphere';
import type { Piece, RenderContext } from './contract';

export function createSky(ctx: RenderContext): Piece & { prepare(onProgress: (ratio: number) => void): Promise<void> } {
  const material = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    uniforms: { ...airUniforms(ctx.shared) },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0);
        gl_Position.z = gl_Position.w * 0.99999;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      ${AIR_GLSL}
      void main() {
        vec3 dir = normalize(vDir);
        float disc = smoothstep(0.99985, 0.99992, dot(dir, uSunDir));
        gl_FragColor = vec4(skyRadiance(dir) + uSunColor * disc * 12.0, 1.0);
      }`,
  });
  const dome = new Mesh(new SphereGeometry(1000, 48, 24), material);
  dome.frustumCulled = false;
  dome.renderOrder = -10;
  ctx.scene.add(dome);

  const pmrem = new PMREMGenerator(ctx.renderer);
  const probe = new Scene();
  let lit = -1;
  const relight = () => {
    probe.add(dome);
    const target = pmrem.fromScene(probe, 0, 1, 2000);
    ctx.scene.add(dome);
    ctx.scene.environment?.dispose();
    ctx.scene.environment = target.texture;
  };
  return {
    prepare: async () => relight(),
    update() {
      const step = Math.round(ctx.shared.uAwaken.value * 12);
      if (step !== lit) {
        lit = step;
        relight();
      }
    },
    dispose() {
      material.dispose();
      dome.geometry.dispose();
      pmrem.dispose();
    },
  };
}
