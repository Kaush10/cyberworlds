import {
  HalfFloatType,
  Matrix4,
  Mesh,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  ShaderMaterial,
  Vector3,
  Vector4,
  WebGLRenderTarget,
} from 'three';
import { AIR, NOISE, shared, SUN_COLOR, SUN_DIR } from './materials';

export interface Caster {
  min: Vector3;
  max: Vector3;
}

/**
 * The sea: dark slate-green, calm, an honest mirror. The ring's shadow on it is traced analytically per pixel
 * (band, piers, plinth, the lens as a faint dimming), so it is exact and never shimmers at any distance.
 */
export function createWater(width: number, height: number, ring: { cy: number; r0: number; r1: number; half: number }, boxes: Caster[]): { mesh: Mesh; material: ShaderMaterial } {
  const target = new WebGLRenderTarget(width, height, { type: HalfFloatType, samples: 4 });
  const textureMatrix = new Matrix4();
  const material = new ShaderMaterial({
      uniforms: {
        tDiffuse: { value: target.texture },
        textureMatrix: { value: textureMatrix },
        uTime: { value: 0 },
        uExposure: shared.uExposure,
        uSunDir: { value: SUN_DIR },
        uSunColor: { value: SUN_COLOR },
        uCraft: { value: new Vector3() },
        uRing: { value: new Vector3(ring.cy, ring.r0, ring.r1) },
        uHalf: { value: ring.half },
        uBoxMin: { value: boxes.map((b) => b.min) },
        uBoxMax: { value: boxes.map((b) => b.max) },
      },
      vertexShader: /* glsl */ `
        uniform mat4 textureMatrix;
        varying vec4 vUv;
        varying vec3 vWorld;
        void main() {
          vUv = textureMatrix * vec4(position, 1.0);
          vec4 world = modelMatrix * vec4(position, 1.0);
          vWorld = world.xyz;
          gl_Position = projectionMatrix * viewMatrix * world;
        }
      `,
      fragmentShader: /* glsl */ `
        #define NBOX ${boxes.length}
        uniform sampler2D tDiffuse;
        uniform float uTime;
        uniform float uExposure;
        uniform vec3 uSunColor;
        uniform vec3 uCraft;
        uniform vec3 uRing;
        uniform float uHalf;
        #if NBOX > 0
        uniform vec3 uBoxMin[NBOX];
        uniform vec3 uBoxMax[NBOX];
        #endif
        varying vec4 vUv;
        varying vec3 vWorld;
        ${AIR}
        ${NOISE}
        // light reaching the water at p: 1 in sun, 0 in the ring's shadow, a soft edge as wide as the sun's disc
        float bandHit(vec3 p, vec3 L, float zp) {
          float t = (zp - p.z) / L.z;
          if (t <= 0.0) return 1.0;
          vec3 h = p + L * t;
          float r = length(h.xy - vec2(0.0, uRing.x));
          float pen = max(t * 0.0105, 0.5);
          float inBand = smoothstep(uRing.y - pen, uRing.y + pen, r) * (1.0 - smoothstep(uRing.z - pen, uRing.z + pen, r));
          float lens = (1.0 - smoothstep(uRing.y - pen, uRing.y, r)) * 0.18;
          return 1.0 - max(inBand, lens);
        }
        float boxHit(vec3 p, vec3 L, vec3 bmin, vec3 bmax) {
          vec3 inv = 1.0 / L;
          vec3 t0 = (bmin - p) * inv, t1 = (bmax - p) * inv;
          vec3 lo = min(t0, t1), hi = max(t0, t1);
          float tn = max(max(lo.x, lo.y), lo.z), tf = min(min(hi.x, hi.y), hi.z);
          return (tf > max(tn, 0.0)) ? 0.0 : 1.0;
        }
        float sunlight(vec3 p) {
          vec3 L = uSunDir;
          float s = min(bandHit(p, L, -uHalf), bandHit(p, L, uHalf));
          #if NBOX > 0
          for (int i = 0; i < NBOX; i++) s = min(s, boxHit(p, L, uBoxMin[i], uBoxMax[i]));
          #endif
          return s;
        }
        void main() {
          float t = uTime;
          vec3 toCam = cameraPosition - vWorld;
          float dist = length(toCam);
          vec3 v = toCam / dist;
          // fine calm ripples, fading with distance so the far sea is a clean mirror
          vec2 p = vWorld.xz;
          float fade = exp(-dist / 600.0);
          vec2 d = vec2(0.0);
          d += vec2(0.6, 0.2) * cos(dot(p, vec2(0.6, 0.2)) * 0.9 + t * 1.1);
          d += vec2(-0.3, 0.7) * cos(dot(p, vec2(-0.3, 0.7)) * 1.7 + t * 1.5) * 0.7;
          d += vec2(0.8, -0.4) * cos(dot(p, vec2(0.8, -0.4)) * 3.1 + t * 2.2) * 0.4;
          d *= 0.012 * fade + 0.002;
          // the craft's wake: a clean V of white behind it
          vec2 rel = vWorld.xz - uCraft.xz;
          float yaw = uCraft.y;
          vec2 back = vec2(sin(yaw), cos(yaw));
          vec2 side = vec2(back.y, -back.x);
          float along = dot(rel, back) - 1.5;
          float across = dot(rel, side);
          float foam = 0.0;
          if (along > 0.0 && along < 60.0) {
            float f = 1.0 - along / 60.0;
            float churn = 0.5 + 0.5 * noise(vec2(along * 1.3 - t * 6.0, across * 2.0));
            foam = exp(-abs(abs(across) - along * 0.34 - 0.4) * 4.0) * f * f * churn * 0.35;
            foam += exp(-abs(across) * 1.6) * exp(-along * 0.1) * churn * 0.6;
            d += side * sin(abs(across) * 3.0 - along * 1.5) * exp(-abs(abs(across) - along * 0.34) * 0.5) * f * 0.03;
          }
          vec3 n = normalize(vec3(-d.x, 1.0, -d.y));
          vec2 uv = vUv.xy / vUv.w + n.xz * 0.6 / (1.0 + dist * 0.01);
          vec3 refl = texture2D(tDiffuse, uv).rgb;
          float cosv = max(dot(n, v), 0.0);
          float F = clamp((0.02 + 0.98 * pow(1.0 - cosv, 5.0)) * 1.6 + 0.12, 0.0, 1.0);
          float sun = sunlight(vWorld);
          vec3 body = vec3(0.010, 0.022, 0.020) + vec3(0.03, 0.06, 0.05) * sun * max(uSunDir.y, 0.0) * 2.0;
          vec3 col = mix(body * uExposure, refl, F);
          vec3 r = reflect(-v, n);
          float glint = pow(max(dot(r, uSunDir), 0.0), 1200.0) * 40.0 + pow(max(dot(r, uSunDir), 0.0), 90.0) * 0.4;
          col += uSunColor * glint * sun * uExposure;
          col = mix(col, vec3(0.75, 0.78, 0.78) * uExposure * (0.3 + 0.7 * sun), clamp(foam, 0.0, 1.0) * 0.6);
          col = air(col, vWorld);
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
  });
  const mesh = new Mesh(new PlaneGeometry(40000, 40000), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.updateMatrixWorld();

  // The mirror view. three's Reflector clips with an oblique near plane written for the usual depth range; under a
  // reversed depth buffer that clips everything, so the plane is folded into the reversed projection here instead.
  const eye = new PerspectiveCamera();
  const bias = new Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  const plane = new Plane();
  const clip = new Vector4();
  const corner = new Vector4();
  const dir = new Vector3();
  const up = new Vector3();
  mesh.onBeforeRender = (renderer, scene, camera) => {
    const cam = camera as PerspectiveCamera;
    Object.assign(eye, { _reversedDepth: renderer.state.buffers.depth.getReversed() });
    eye.fov = cam.fov;
    eye.aspect = cam.aspect;
    eye.near = cam.near;
    eye.far = cam.far;
    eye.updateProjectionMatrix();
    cam.getWorldDirection(dir);
    up.set(0, 1, 0).applyQuaternion(cam.quaternion);
    eye.position.set(cam.position.x, -cam.position.y, cam.position.z);
    eye.up.set(up.x, -up.y, up.z);
    eye.lookAt(eye.position.x + dir.x, eye.position.y - dir.y, eye.position.z + dir.z);
    eye.updateMatrixWorld();
    textureMatrix.copy(bias).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse).multiply(mesh.matrixWorld);
    plane.set(new Vector3(0, 1, 0), 0).applyMatrix4(eye.matrixWorldInverse);
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    corner.set(Math.sign(clip.x), Math.sign(clip.y), 0, 1).applyMatrix4(eye.projectionMatrixInverse);
    corner.divideScalar(corner.w);
    const a = -corner.z / clip.dot(corner);
    const e = eye.projectionMatrix.elements;
    e[2] = -a * clip.x;
    e[6] = -a * clip.y;
    e[10] = -1 - a * clip.z;
    e[14] = -a * clip.w;
    mesh.visible = false;
    const previous = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    renderer.state.buffers.depth.setMask(true);
    if (!renderer.autoClear) renderer.clear();
    renderer.render(scene, eye);
    renderer.setRenderTarget(previous);
    mesh.visible = true;
  };
  return { mesh, material };
}
