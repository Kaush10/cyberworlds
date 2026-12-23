import { Mesh, type PerspectiveCamera, PlaneGeometry, ShaderMaterial } from 'three';
import { AIR_GLSL, airUniforms } from './atmosphere';
import { LAYER, onLayer, type Piece, type RenderContext } from './contract';

export interface Water extends Piece {
  /** Draws the mirrored scene. Called by the stage after the opaque pass, with only the opaque layer visible. */
  reflect(camera: PerspectiveCamera): void;
}

export function createWater(ctx: RenderContext): Water {
  const material = new ShaderMaterial({
    uniforms: { ...airUniforms(ctx.shared), uWaterDeep: ctx.shared.uWaterDeep },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main() {
        vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vWorld;
      uniform vec3 uWaterDeep;
      ${AIR_GLSL}
      void main() {
        vec3 view = normalize(vWorld - cameraPosition);
        float f = 0.02 + 0.98 * pow(1.0 - max(-view.y, 0.0), 5.0);
        vec3 color = mix(uWaterDeep, skyRadiance(reflect(view, vec3(0.0, 1.0, 0.0))), f);
        gl_FragColor = vec4(throughAir(color, cameraPosition, vWorld), 1.0);
      }`,
  });
  const sea = onLayer(new Mesh(new PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), material), LAYER.sea);
  sea.frustumCulled = false;
  ctx.scene.add(sea);
  return {
    reflect() {},
    update: () => {},
    dispose() {
      material.dispose();
      sea.geometry.dispose();
    },
  };
}
