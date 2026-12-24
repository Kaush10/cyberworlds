import {
  HalfFloatType,
  LinearMipmapLinearFilter,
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
 * The sea: calm, an honest mirror. Over the deep it is 1,100 m deep and black; outside, 2 to 6 m of clear water
 * over pale stone, with the seabed's ribs every 140 m showing through. The ring's shadow on it is traced
 * analytically per pixel (the tilted rim, the feet, the lens as a faint dimming), so it is exact and never shimmers.
 */
export function createWater(
  width: number,
  height: number,
  ring: { cy: number; r0: number; r1: number; half: number; tilt: number },
  deep: { x: number; south: number; north: number; saddleX: number; saddleNorth: number },
  boxes: Caster[],
): { mesh: Mesh; material: ShaderMaterial } {
  const target = new WebGLRenderTarget(width, height, { type: HalfFloatType, samples: 4, generateMipmaps: true, minFilter: LinearMipmapLinearFilter });
  const textureMatrix = new Matrix4();
  const material = new ShaderMaterial({
      uniforms: {
        tDiffuse: { value: target.texture },
        textureMatrix: { value: textureMatrix },
        uTime: { value: 0 },
        /** screen heights the mirror moves when a ripple leans by one radian */
        uMirror: { value: 2 },
        uExposure: shared.uExposure,
        uSky: shared.uSky,
        uSunDir: { value: SUN_DIR },
        uSunColor: { value: SUN_COLOR },
        uCraft: { value: new Vector3() },
        uRing: { value: new Vector3(ring.cy, ring.r0, ring.r1) },
        uHalf: { value: ring.half },
        uTilt: { value: ring.tilt },
        uDeep: { value: new Vector4(deep.x, deep.south, deep.north, deep.saddleNorth) },
        uDeepSaddle: { value: deep.saddleX },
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
        uniform float uMirror;
        uniform float uExposure;
        uniform vec3 uSunColor;
        uniform vec3 uCraft;
        uniform vec3 uRing;
        uniform float uHalf;
        uniform float uTilt;
        uniform vec4 uDeep;
        uniform float uDeepSaddle;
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
        // into the ring's own frame: undo the tilt about the axle (x) at sea level
        vec3 untilt(vec3 p) {
          float c = cos(uTilt), s = sin(uTilt);
          return vec3(p.x, c * p.y + s * p.z, -s * p.y + c * p.z);
        }
        float sunlight(vec3 p) {
          vec3 L = uSunDir;
          vec3 pr = untilt(p), Lr = untilt(L);
          float s = min(bandHit(pr, Lr, -uHalf), bandHit(pr, Lr, uHalf));
          #if NBOX > 0
          for (int i = 0; i < NBOX; i++) s = min(s, boxHit(p, L, uBoxMin[i], uBoxMax[i]));
          #endif
          return s;
        }
        // the slope of value noise at p, exact, for the price of one lookup
        vec2 slope(vec2 p) {
          vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f), du = 6.0 * f * (1.0 - f);
          float a = hash(i), b = hash(i + vec2(1, 0)), c = hash(i + vec2(0, 1)), e = hash(i + vec2(1, 1));
          return du * (vec2(b - a, c - a) + (a - b - c + e) * u.yx);
        }
        void main() {
          float t = uTime;
          vec3 toCam = cameraPosition - vWorld;
          float dist = length(toCam);
          vec3 v = toCam / dist;
          // wind on the sea in three sizes, 7 m, 1.6 m and 0.4 m, stronger and weaker in gusts. A ripple smaller than a
          // pixel is not drawn; what it would have done to the mirror goes into rough instead
          vec2 p = vWorld.xz;
          float px = length(fwidth(p));
          float gust = mix(0.4, 1.0, smoothstep(0.35, 0.65, noise(p * 0.004 + t * 0.01)));
          vec3 seen = clamp(vec3(3.0, 0.7, 0.18) / max(px, 1e-3) - 0.4, 0.0, 1.0);
          vec2 d = slope(p * vec2(0.09, 0.21) + t * vec2(0.04, 0.14)) * vec2(0.09, 0.21) * 0.11 * seen.x;
          d += slope(p * vec2(0.42, 0.95) + t * vec2(-0.15, 0.36)) * vec2(0.42, 0.95) * 0.27 * seen.y;
          d += slope(p * 2.6 + t * vec2(0.7, 0.5)) * 0.06 * seen.z;
          d *= gust;
          // kilometres off, only the calm between the gusts shows at so low an angle, and the mirror draws together again
          float rough = (0.020 + seen.x * (0.026 + dot(1.0 - seen.yz, vec2(0.022, 0.016)))) * gust;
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
          // what the sea holds. A ripple leaning by a turns the mirror by 2a, up and down the screen mostly; the unseen
          // ripples spread it, and more towards the sky high up, since their far sides are hidden at a low angle
          vec2 uv0 = vUv.xy / vUv.w;
          vec2 toward = normalize(v.xz + 1e-5);
          vec2 lean = vec2(dot(n.xz, vec2(-toward.y, toward.x)) * 0.15, -sqrt(dot(n.xz, toward) * dot(n.xz, toward) + 0.0012 * seen.x + 0.0001) * 0.55 + dot(n.xz, toward) * 0.45) * uMirror;
          float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          // a tap as wide as the gap to the next, so the spread is smooth and the jitter never shows as a weave
          float lod = clamp(log2(rough * uMirror * float(textureSize(tDiffuse, 0).y) * 0.16), 1.2, 4.0);
          vec3 refl = vec3(0.0);
          for (int k = 0; k < 12; k++) {
            float q = (float(k) + jitter) / 12.0;
            vec2 at = uv0 + lean + vec2(0.0, (0.25 - q * (0.6 + 1.6 * q)) * rough * uMirror);
            refl += min(textureLod(tDiffuse, clamp(at, 0.002, 0.998), lod).rgb, vec3(3.0)); // one spark must not scribble
          }
          refl /= 12.0;
          float cosv = max(dot(n, v), 0.0) + rough * 0.9;
          float F = 0.017 + 0.983 * pow(1.0 - min(cosv, 1.0), 5.0);
          float sun = sunlight(vWorld);
          // what lies under the surface: black depth in the basin, pale stone and its ribs under the shallows
          // distance outside the deep (engine z is south): a long pit under the ring, further north at the saddles
          float north = -vWorld.z, ax = abs(vWorld.x);
          vec2 qa = vec2(max(ax - uDeep.x, 0.0), max(max(north - uDeep.z, -uDeep.y - north), 0.0));
          vec2 qb = vec2(max(max(ax - uDeep.x, uDeepSaddle - ax), 0.0), max(max(north - uDeep.w, -uDeep.y - north), 0.0));
          float bd = min(length(qa), length(qb));
          float depth = 4.0 + 2.0 * (noise(vWorld.xz * 0.004) - 0.5) * 2.0;
          vec2 rib = abs(fract(vWorld.xz / 140.0 + 0.5) - 0.5) * 140.0;
          float ribs = 1.0 - smoothstep(2.5, 3.5 + fwidth(rib.x) * 1.5, min(rib.x, rib.y));
          vec3 stone = vec3(0.46, 0.45, 0.40) * (0.85 + 0.3 * noise(vWorld.xz * 0.05)) * (1.0 + 0.1 * ribs);
          vec3 light = uSunColor * 6.37 * max(uSunDir.y, 0.0) * sun + vec3(0.5, 0.46, 0.5);
          vec3 shallow = stone * light * exp(-depth * vec3(0.60, 0.46, 0.48) * 1.05);
          vec3 deep = vec3(0.036, 0.056, 0.049) + vec3(0.01, 0.02, 0.018) * sun * max(uSunDir.y, 0.0);
          vec3 body = mix(deep, shallow, smoothstep(0.0, 24.0, bd));
          vec3 col = mix(body * uExposure, refl, F);
          vec3 r = reflect(-v, n);
          float glint = pow(max(dot(r, uSunDir), 0.0), 120.0) * 0.7 + pow(max(dot(r, uSunDir), 0.0), 40.0) * 0.25;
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
    material.uniforms.uMirror!.value = 1 / Math.tan((cam.fov * Math.PI) / 360);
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
