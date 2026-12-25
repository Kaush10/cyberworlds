import { BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial } from 'three';
import type { Shared } from '../../render/matter';
import { AIR } from '../../render/optics';
import { FLOOR, heightAt, type Rock, SLOPE, TOUCH } from './rock';
import { SKY } from './skin';

/**
 * The seven waters: down the mountain from ledge to ledge, over its torn edge, across the slit in the air, and down the
 * stump to the lake. Each point keeps how much it rides the mountain, so what is on the mountain goes where it goes.
 */

const VERT = /* glsl */ `
uniform float uReflect;
uniform float uPlane;
uniform float uDrop;
uniform float uFlow[7];
attribute float aFall;
attribute vec4 aRun;       // metres from the spring, across from -1 to 1, half its width, how steeply it falls
attribute vec3 aSit;       // how much it rides the mountain, its height over its own stone, how hard it lands
varying vec4 vRun;
varying float vHit;
varying float vFlow;
varying vec3 vP;
varying vec3 vMirror;
void main() {
  float gap = max(0.0, (${TOUCH.toFixed(1)} - position.x) * ${SLOPE} - uDrop);
  vec4 w = modelMatrix * vec4(position.x, ${FLOOR.toFixed(1)} + aSit.x * gap + aSit.y + 1.2, position.z, 1.0);
  vRun = aRun;
  vHit = aSit.z;
  vFlow = uFlow[int(aFall)];
  vMirror = w.xyz;
  vP = w.xyz;
  if (uReflect > 0.5) vP.y = 2.0 * uPlane - vP.y;
  gl_Position = projectionMatrix * viewMatrix * w;
  gl_Position.z *= 0.9995;
}
`;

const FRAG = /* glsl */ `
${AIR}
${SKY}
uniform float uReflect;
uniform float uPlane;
uniform float uPxPerRad;
varying vec4 vRun;
varying float vHit;
varying float vFlow;
varying vec3 vP;
varying vec3 vMirror;
void main() {
  if (uReflect > 0.5 && vP.y < uPlane) discard;
  float u = vRun.x, v = vRun.y / max(0.08, sqrt(vFlow)), half_ = vRun.z, fall = smoothstep(0.25, 1.2, vRun.w);
  float px = distance(vP, cameraPosition) / uPxPerRad;
  float edge = noise2(vec2(u / 60.0, v * 0.7)) - 0.5 + (noise2(vec2(u / 9.0, v * 0.4 + 3.0)) - 0.5) * 0.6;
  // Falling, it goes fast and tears into threads; running, it lies smooth and dark in its bed.
  vec2 q = vec2(v * half_ / 9.0, u / 40.0 - uTime * mix(0.05, 0.45, fall));
  float a = noise2(q) * 0.6 + noise2(q * vec2(2.3, 2.1) + 0.37) * 0.4;
  float body = 1.0 - smoothstep(0.35, 0.8, abs(v) + edge * 0.6);
  float thread = 0.5 + 0.5 * sin(v * half_ * 0.9 + 6.0 * noise2(vec2(u / 120.0, 0.3)) + 9.0 * noise2(vec2(u / 33.0, 0.8)));
  thread = mix(thread, 0.6, smoothstep(0.5, 3.0, px));
  float white = body * mix(0.22, 0.95, fall) * smoothstep(0.25, 0.62, a) * mix(0.3, 1.0, thread);
  white = max(white, body * vHit * smoothstep(0.3, 0.75, a) * 0.8);
  // A broken apron spreads at each landing, fed by the threads above it.
  float lace = noise2(q * vec2(4.7, 2.0) + vec2(0.0, -uTime * 0.55));
  float spray = vHit * (1.0 - smoothstep(0.45, 1.0, abs(v))) * smoothstep(0.27, 0.76, lace);
  white = max(white, spray) + 0.18 * fall * body * a;
  float wet = body * 0.7;
  vec3 eye = normalize(cameraPosition - vP);
  vec3 n = normalize(vec3(eye.x, 0.35, eye.z));
  vec3 light = skyLight(n) + lampOn(vP, n);
  float cover = clamp(white, 0.0, 1.0);
  float all = 1.0 - (1.0 - cover) * (1.0 - wet);
  vec3 col = vec3(0.78, 0.79, 0.84) * light * cover + vec3(0.02, 0.02, 0.025) * light * (all - cover);
  vec3 base = cameraPosition;
  if (uReflect > 0.5) base = cameraPosition + (vMirror - cameraPosition) * ((cameraPosition.y - uPlane) / max(cameraPosition.y - vMirror.y, 1e-3));
  col = hazeTo(col, base, vP) - hazeTo(vec3(0.0), base, vP) * (1.0 - all);
  gl_FragColor = vec4(col, all) * smoothstep(0.0, 0.24, vFlow);
}
`;

export function fallsMesh(shared: Shared, rock: Rock, uniforms: Shared): Mesh {
  const pos: number[] = [], run: number[] = [], sit: number[] = [], index: number[] = [];
  const ids: number[] = [];
  for (const [id, f] of rock.info.falls.entries()) {
    // Found point by point down the rock, the way jogs from side to side. Water swings: each point stands at the mean of those about it.
    const pts = f.pts.map((p, i) => {
      const n = Math.min(6, i, f.pts.length - 1 - i), about = f.pts.slice(i - n, i + n + 1);
      const [x, y] = [0, 1].map((k) => about.reduce((sum, q) => sum + q[k]!, 0) / about.length) as [number, number];
      // Down on the stump it runs over the stone, never through it.
      const h = p[3] === 0 ? Math.max(p[2]!, heightAt(rock, rock.stump, x, -y) || -Infinity) : p[2]!;
      return [x, y, h, ...p.slice(3)];
    });
    const first = pos.length / 3;
    let u = 0;
    for (let i = 0; i < pts.length; i++) {
      const [x, y, h, q, w, hit] = pts[i]! as [number, number, number, number, number, number];
      const a = pts[Math.max(0, i - 1)]!, b = pts[Math.min(pts.length - 1, i + 1)]!;
      const dx = b[0]! - a[0]!, dy = b[1]! - a[1]!;
      const flat = Math.hypot(dx, dy);
      // Across the run; where it falls sheer, across as the water left the mountain.
      const [sx, sy] = flat > 2 ? [-dy / flat, dx / flat] : f.side;
      const ya = a[2]! + a[3]! * 120, yb = b[2]! + b[3]! * 120;
      const steep = Math.abs(ya - yb) / Math.max(flat, 0.5);
      if (i > 0) u += Math.hypot(x - pts[i - 1]![0]!, y - pts[i - 1]![1]!, h - pts[i - 1]![2]!);
      for (const s of [-1, 1]) {
        pos.push(x + sx * w * 0.5 * s, 0, -(y + sy * w * 0.5 * s));
        run.push(u, s, w * 0.5, steep);
        sit.push(q, h, hit);
        ids.push(id);
      }
      if (i > 0) {
        const k = first + i * 2;
        index.push(k - 2, k - 1, k, k, k - 1, k + 1);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('aRun', new BufferAttribute(new Float32Array(run), 4));
  g.setAttribute('aSit', new BufferAttribute(new Float32Array(sit), 3));
  g.setAttribute('aFall', new BufferAttribute(new Float32Array(ids), 1));
  g.setIndex(index);
  const m = new Mesh(
    g,
    new ShaderMaterial({
      uniforms: { ...shared, ...uniforms },
      vertexShader: VERT,
      fragmentShader: FRAG,
      side: DoubleSide,
      transparent: true,
      depthWrite: false,
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 20;
  return m;
}
