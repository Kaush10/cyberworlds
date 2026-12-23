import {
  BackSide,
  CircleGeometry,
  DoubleSide,
  IcosahedronGeometry,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  Vector2,
  Vector3,
} from 'three';
import { random, smoothstep } from '../sim/math';
import { AIR_GLSL, airUniforms } from './atmosphere';
import { LAYER, onLayer, type Piece, type RenderContext } from './contract';
import { ADDITIVE, fxMaterial, type Grab, NOISE_GLSL, OVER, pixelScale, SURFACE_GLSL, surfaceUniforms, TRANSMIT_GLSL } from './fx';
import type { WakeClock } from './waking';

/** Seconds after waking that a relay's meridian reaches the gate. */
const MERIDIAN_ARRIVES = 10;
/** Share of the opening spent running light round the ring; the iris kindles in the rest. */
const TICK_RUN = 0.3;
const STREAMERS = 70;

/**
 * The world beyond: Realm II, the Verdant Dyson Canopy. A luminous gold horizon under a deep green sky, titanic rings
 * of living growth standing on it, a canopy skyline, shafts from a low sun, and a slow river of stars nearer in.
 * `look` frames the vista on the membrane: the point on the disc, swung by the true view direction for parallax.
 */
const BEYOND_GLSL = /* glsl */ `
  /** A leafy silhouette band along an ellipse: 1 on the band, 0 off it. */
  float hoop(vec2 p, vec2 c, vec2 r, float width, out float across) {
    vec2 o = (p - c) / r;
    float off = (length(o) - 1.0) * min(r.x, r.y);
    across = off / width;
    if (abs(off) > width * 1.4) return 0.0;
    // Fine foliage on the outer edge only; the inner edge is the ring's smooth bough.
    float around = atan(o.y, o.x);
    float leaves = 1.0 + step(0.0, off) * (0.22 * vnoise(vec2(around * 140.0, r.x * 11.0)) + 0.12 * vnoise(vec2(around * 420.0, 3.0)));
    return smoothstep(width * leaves, width * leaves * 0.7, abs(off));
  }

  vec3 beyond(vec2 q, vec3 d, float time) {
    vec2 look = q * 0.62 + d.xy / max(d.z, 0.2) * 0.38;
    float horizon = -0.3 + 0.03 * look.x * look.x;
    float up = look.y - horizon;
    vec2 sun = vec2(0.16, -0.2);
    float toSun = length((look - sun) * vec2(1.0, 1.3));

    vec3 glow = vec3(1.45, 0.86, 0.32);
    vec3 sky = mix(glow, vec3(0.3, 0.42, 0.16), smoothstep(0.0, 0.26, up));
    sky = mix(sky, vec3(0.04, 0.14, 0.09), smoothstep(0.12, 0.7, up));
    sky = mix(sky, vec3(0.012, 0.05, 0.04), smoothstep(0.8, 1.5, up));
    sky += vec3(3.0, 1.9, 0.8) * exp(-toSun * 11.0) + vec3(0.42, 0.28, 0.1) * exp(-toSun * 2.8);
    // Shafts from the low sun through the canopy's crowns.
    float angle = atan(look.y - sun.y, look.x - sun.x);
    float shafts = pow(vnoise(vec2(angle * 9.0, time * 0.05)), 3.0) * exp(-toSun * 1.4) * smoothstep(-0.05, 0.2, up);
    sky += vec3(0.9, 0.62, 0.25) * shafts * 0.55;

    // Titanic rings: nearer ones dark, farther ones lost in the gold air, each fringed with sunlit leaves.
    float xFar, xMid, xArch;
    float far = hoop(look, vec2(0.66, horizon - 0.08), vec2(0.26, 0.6), 0.018, xFar);
    float mid = hoop(look, vec2(-0.45, horizon - 0.12), vec2(0.5, 0.98), 0.034, xMid);
    float arch = hoop(look, vec2(0.2, horizon - 2.05), vec2(2.3, 2.62), 0.05, xArch);
    vec3 shade = vec3(0.02, 0.05, 0.035);
    vec3 sunlit = vec3(1.2, 0.75, 0.28);
    // Each band is lit along the edge that faces the sun, and the farther it stands, the more the gold air swallows it.
    float lit = exp(-toSun * 1.6);
    vec3 air = sky;
    vec3 farTone = mix(mix(shade, sunlit, 0.3 * smoothstep(0.2, 1.0, -xFar)), air, 0.62);
    vec3 midTone = mix(mix(shade, sunlit, (0.2 + 0.5 * lit) * smoothstep(0.2, 1.0, -xMid)), air, 0.3);
    vec3 archTone = mix(mix(shade, sunlit, 0.3 * smoothstep(0.3, 1.0, xArch)), air, 0.45);
    sky = mix(sky, farTone, far);
    sky = mix(sky, midTone, mid);
    sky = mix(sky, archTone, arch * smoothstep(-0.02, 0.05, up));

    // The canopy: ranks of crowns the size of mountains, each nearer one darker, with gold mist lying between them.
    vec3 mist = mix(glow, vec3(0.5, 0.6, 0.28), 0.45);
    for (int i = 0; i < 4; i++) {
      if (look.y > horizon + 0.08 - float(i) * 0.08) break;
      float f = float(i);
      float line = horizon + 0.012 - f * 0.08 + (0.035 + 0.012 * f) * fbm3(vec2(look.x * (3.2 - f * 0.5) + f * 7.0, f))
        + 0.009 * vnoise(vec2(look.x * (30.0 - f * 5.0), f * 3.0));
      float inside = smoothstep(line + 0.003, line - 0.003, look.y);
      float deep = clamp((line - look.y) / 0.045, 0.0, 1.0);
      vec3 tone = mix(vec3(0.12, 0.2, 0.07), vec3(0.008, 0.028, 0.014), f / 3.0);
      tone = mix(tone, mist, (0.65 - f * 0.17) * (1.0 - deep) * (1.0 - deep));
      tone += sunlit * smoothstep(line - 0.012, line, look.y) * (0.28 - 0.05 * f) * (0.3 + lit);
      sky = mix(sky, tone, inside);
    }

    // A slow river of stars nearer in, so the depth reads as the view moves.
    vec2 near = q * 0.62 + d.xy / max(d.z, 0.2) * 0.9;
    float course = 0.35 * near.x + 0.12 * sin(near.x * 3.0 + 1.0) + 0.1;
    float river = exp(-pow((near.y - course) / 0.16, 2.0));
    vec2 flow = near * 48.0 + vec2(-time * 0.9, -time * 0.3);
    vec2 cell = floor(flow);
    vec2 spot = hash22(cell);
    float lit2 = step(0.9 - 0.35 * river, hash12(cell + 7.3));
    float twinkle = 0.55 + 0.45 * sin(time * 1.7 + spot.x * 40.0);
    float star = smoothstep(0.16, 0.0, length(fract(flow) - spot)) * lit2 * twinkle;
    float dust = river > 0.03 ? river * fbm3(near * 5.0 + vec2(-time * 0.02, 0.0)) : 0.0;
    sky += vec3(1.0, 0.92, 0.72) * star * (0.4 + 2.2 * river) + vec3(0.7, 0.85, 0.5) * dust * 0.18;
    return sky;
  }
`;

const MEMBRANE_FRAGMENT = /* glsl */ `
  varying vec3 vWorld;
  varying vec2 vLocal;
  uniform vec3 uNormal;
  uniform vec3 uAcross;
  uniform float uRadius;
  uniform float uOpen;
  uniform float uLit;
  uniform float uRefract;
  uniform float uTime;
  uniform sampler2D uGrab;
  ${AIR_GLSL}
  ${SURFACE_GLSL}
  ${NOISE_GLSL}
  ${BEYOND_GLSL}

  /** The graduated dial of light just inside the ring. */
  float ticks(float r, float around, float run, out float flash) {
    float k = floor(around * 72.0);
    float f = fract(around * 72.0);
    // Order of lighting: up both sides from the foot of the ring to its crown.
    float centre = (k + 0.5) / 72.0;
    float order = abs(centre - 0.5) * 2.0;
    bool major = mod(k, 6.0) < 0.5;
    float inner = major ? 0.885 : 0.915;
    float mark = smoothstep(0.1, 0.05, abs(f - 0.5)) * smoothstep(inner - 0.003, inner + 0.003, r) * smoothstep(0.962, 0.956, r);
    float since = run - order;
    flash = since > 0.0 ? exp(-since * 14.0) : 0.0;
    return mark * step(0.0, since);
  }

  void main() {
    vec2 q = vLocal / uRadius;
    float r = length(q);
    if (r > 1.0) discard;
    vec3 dir = normalize(vWorld - cameraPosition);
    float facing = dot(dir, uNormal);
    vec3 toViewer = facing < 0.0 ? uNormal : -uNormal;
    float grazing = 1.0 - abs(facing);
    // In the gate's frame, looking through: x across, y up, z inward.
    vec3 d = normalize(vec3(dot(dir, uAcross) * sign(-facing + 1e-5), dir.y, abs(facing)));
    float around = fract(atan(q.x, -q.y) / 6.2831 + 0.5);

    float fres = 0.03 + 0.97 * pow(grazing, 5.0);
    vec3 skyBack = skyRadiance(reflect(dir, toViewer));

    // Opening: light runs round the ring in graduated ticks, then the surface kindles from the rim inward.
    float run = clamp(uOpen / ${TICK_RUN.toFixed(2)}, 0.0, 1.0) * 1.02;
    float flash;
    float mark = ticks(r, around, max(run, uLit), flash);
    float iris = smoothstep(${TICK_RUN.toFixed(2)}, 1.0, uOpen);
    float edge = 1.0 - iris * 1.02;
    float kindled = smoothstep(edge - 0.015, edge + 0.05, r) * step(0.001, iris);
    float irisLine = exp(-pow((r - edge) / (0.004 + 0.016 * edge), 2.0)) * step(0.001, iris) * smoothstep(0.0, 0.25, edge);

    vec3 open = vec3(0.0);
    if (kindled > 0.0) {
      open = beyond(q, d, uTime);
      // The membrane itself: faint slow ripples and a sheen of the sky this side.
      float sheen = vnoise(vLocal * 0.05 + vec2(uTime * 0.05, -uTime * 0.03));
      open *= 0.92 + 0.16 * sheen;
      open += skyBack * fres * 0.12;
      // At the rim the membrane bends the world behind it like a lens before it gives way.
      float lens = smoothstep(0.88, 0.998, r);
      if (uRefract > 0.5 && lens > 0.0) {
        vec3 radial = uAcross * q.x + vec3(0.0, q.y, 0.0);
        vec2 outward = (viewMatrix * vec4(radial, 0.0)).xy;
        vec2 uv = screenUv() - outward * lens * lens * 0.03;
        vec3 bent = texture(uGrab, uv).rgb;
        open = mix(open, bent, lens * lens * 0.6);
      }
      open += vec3(1.0, 0.8, 0.5) * (1.6 * exp(-pow((r - 0.994) / 0.004, 2.0)) + 0.5 * pow(smoothstep(0.7, 1.0, r), 3.0));
    }

    vec3 tickLight = vec3(1.0, 0.62, 0.26) * mark * (mix(0.5, 1.2, step(0.001, uOpen)) + 5.0 * flash);
    vec3 irisLight = vec3(1.0, 0.66, 0.3) * irisLine * 1.7;
    // Sealed: a dark still film, barely there, catching the sky, with a slow silver sheen drifting across it.
    vec3 film = vec3(0.0);
    float filmAlpha = 0.0;
    if (kindled < 0.999) {
      vec2 swell = vec2(vnoise(vLocal * 0.03 + uTime * 0.03), vnoise(vLocal * 0.03 - uTime * 0.025 + 5.0)) - 0.5;
      vec3 caught = skyRadiance(reflect(dir, normalize(toViewer + vec3(swell.x, swell.y, 0.0) * 0.06)));
      float sheen = smoothstep(0.55, 1.0, vnoise(vec2(dot(q, vec2(0.8, 0.6)) * 2.2 - uTime * 0.03, 0.5))) * (1.0 - r * r);
      filmAlpha = (0.42 + 0.5 * fres) * smoothstep(1.0, 0.99, r);
      film = vec3(0.004, 0.012, 0.014) * filmAlpha + caught * (0.08 + 0.12 * sheen + fres * 0.8);
    }
    vec3 color = mix(film, open, kindled) + tickLight + irisLight;
    float alpha = mix(filmAlpha, 1.0, kindled);
    gl_FragColor = vec4(color, alpha);
  }`;

const SPILL_FRAGMENT = /* glsl */ `
  varying vec3 vWorld;
  uniform vec3 uCentre;
  uniform vec3 uNormal;
  uniform vec3 uAcross;
  uniform float uRadius;
  uniform float uReach;
  uniform float uOpen;
  uniform float uTime;
  ${AIR_GLSL}
  ${SURFACE_GLSL}
  ${NOISE_GLSL}
  ${TRANSMIT_GLSL}
  void main() {
    vec2 uv = screenUv();
    vec3 dir = normalize(vWorld - cameraPosition);
    float tStone = stoneDistance(uv, dir);
    float tSea = seaDistance(dir);
    float t = min(tStone, tSea);
    vec3 p = cameraPosition + dir * t;
    vec3 local = p - uCentre;
    float far = length(local);
    if (far > uReach) discard;
    float sea = step(tSea, tStone);
    vec3 normal = sea > 0.5 ? vec3(0.0, 1.0, 0.0) : normalize(cross(dFdx(p), dFdy(p)));
    if (dot(normal, dir) > 0.0) normal = -normal;

    // Light from the open membrane, as from a great disc lamp.
    float depth = dot(local, uNormal);
    vec3 onDisc = local - uNormal * depth;
    float spread = length(onDisc);
    vec3 nearest = uCentre + onDisc * min(1.0, uRadius / max(spread, 1e-3));
    vec3 toDisc = nearest - p;
    float dist = length(toDisc);
    float facing = max(dot(normal, toDisc / dist), 0.0);
    float lamp = uRadius * uRadius / (uRadius * uRadius + dist * dist * 2.5) * (0.35 + 0.65 * facing);
    vec3 light = vec3(1.0, 0.8, 0.48) * lamp * 0.9;

    // On the sea, the membrane shines back as a long reflection broken by the swell.
    if (sea > 0.5) {
      vec2 w = p.xz;
      float t = uTime;
      vec2 slope = vec2(0.0);
      slope += vec2(0.9, 0.4) * cos(dot(w, vec2(0.9, 0.4)) * 0.55 + t * 1.3) * 0.5;
      slope += vec2(-0.3, 1.0) * cos(dot(w, vec2(-0.3, 1.0)) * 0.9 + t * 1.7) * 0.3;
      slope += vec2(0.6, -0.8) * cos(dot(w, vec2(0.6, -0.8)) * 1.6 + t * 2.3) * 0.2;
      slope += vec2(0.1, 1.0) * cos(dot(w, vec2(0.1, 1.0)) * 2.9 + t * 3.1) * 0.12;
      vec3 bounce = reflect(dir, normalize(vec3(-slope.x * 0.11, 1.0, -slope.y * 0.11)));
      float along = dot(bounce, uNormal);
      float hit = -dot(p - uCentre, uNormal) / (abs(along) > 1e-3 ? along : 1e-3);
      if (hit > 0.0) {
        vec3 h = p + bounce * hit - uCentre;
        vec2 at = vec2(dot(h, uAcross), h.y) / uRadius;
        float inside = smoothstep(1.0, 0.8, length(at));
        float fresnel = 0.04 + 0.96 * pow(1.0 + dir.y, 5.0);
        vec3 mirrored = mix(vec3(1.5, 0.9, 0.36), vec3(0.1, 0.26, 0.15), smoothstep(-0.5, 0.7, at.y));
        vec2 g = w * vec2(0.55, 1.7) + slope * 1.5;
        float sparkle = smoothstep(0.35, 0.85, vnoise(g + vec2(t * 0.3, t * 0.9))) * smoothstep(0.25, 0.8, vnoise(g * 2.7 + 5.0 - t * 0.6));
        float glint = 0.12 + 2.8 * sparkle;
        light += mirrored * inside * fresnel * glint * 0.8;
      }
    }
    float fadeOut = smoothstep(uReach, uReach * 0.7, far);
    gl_FragColor = vec4(light * uOpen * fadeOut * transmit(cameraPosition, p), 0.0);
  }`;

const STREAMER_VERTEX = /* glsl */ `
  attribute vec4 aSeed;
  uniform vec3 uCentre;
  uniform vec3 uNormal;
  uniform vec3 uAcross;
  uniform float uRadius;
  uniform float uSide;
  uniform float uFlow;
  uniform float uTime;
  uniform float uPixel;
  varying float vGlow;
  varying float vY;
  ${AIR_GLSL}
  ${TRANSMIT_GLSL}
  vec3 ring(float a, float r) { return uAcross * cos(a) * r + vec3(0.0, sin(a) * r, 0.0); }
  vec3 path(float u) {
    float a = aSeed.x * 6.2831;
    float wide = uRadius * (1.1 + 1.6 * aSeed.y);
    vec3 start = uCentre + uNormal * uSide * (60.0 + 260.0 * aSeed.z) + ring(a, wide);
    vec3 bend = uCentre + uNormal * uSide * (30.0 + 60.0 * aSeed.z) + ring(a + 1.4, wide * 0.8);
    vec3 end = uCentre + ring(a + 2.6, uRadius * (0.1 + 0.55 * aSeed.w));
    float e = u * u * (3.0 - 2.0 * u);
    return mix(mix(start, bend, e), mix(bend, end, e), e);
  }
  void main() {
    float u = fract(uTime * (0.035 + 0.03 * aSeed.w) + aSeed.z);
    float s = position.x;
    float at = clamp(u - 0.03 * (1.0 - s), 0.0, 1.0);
    vec3 p = path(at);
    vec3 tangent = path(min(at + 0.01, 1.0)) - path(max(at - 0.01, 0.0));
    vec3 toCamera = cameraPosition - p;
    float w = max(0.25, 1.1 * length(toCamera) / uPixel);
    p += normalize(cross(tangent, toCamera) + 1e-5) * w * 0.5 * position.y;
    vY = position.y;
    vGlow = uFlow * s * s * smoothstep(0.0, 0.15, u) * smoothstep(1.0, 0.85, u) * transmit(cameraPosition, p);
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }`;

const STREAMER_FRAGMENT = /* glsl */ `
  varying float vGlow;
  varying float vY;
  void main() {
    gl_FragColor = vec4(vec3(1.0, 0.78, 0.46) * vGlow * exp(-vY * vY * 4.0) * 1.1, 0.0);
  }`;

const WASH_FRAGMENT = /* glsl */ `
  varying vec2 vUv;
  uniform vec2 uFrom;
  uniform float uWash;
  uniform float uAspect;
  void main() {
    vec2 off = (vUv - uFrom) * vec2(uAspect, 1.0);
    float reach = 0.25 + 1.6 * uWash;
    float swell = smoothstep(reach, 0.0, length(off));
    float a = clamp(uWash * (0.5 + 0.45 * swell), 0.0, 0.94);
    gl_FragColor = vec4(vec3(1.0, 0.8, 0.52) * (1.3 + 2.0 * swell) * a, a);
  }`;

/** Rises over 0.7 s, holds, then clears by 3.2 s. */
const wash = (t: number) => (t < 0 ? 0 : t < 0.7 ? smoothstep(0, 0.7, t) : 1 - smoothstep(1, 3.2, t));

/**
 * The Meridian Gate: a dark film while sealed, a dial of light and a slow iris as it opens, then a living window
 * onto the next realm that lights the sea and stone round it and draws streamers in as the craft nears.
 * Crossing washes the frame in warm light.
 */
export function createPortal(ctx: RenderContext, grab: Grab, clock: WakeClock): Piece {
  const { realm, shared, profile, game } = ctx;
  const gate = realm.gate;
  const radius = gate.radius * gate.at.scale;
  const centre = new Vector3(gate.at.x, gate.at.y + gate.centre * gate.at.scale, gate.at.z);
  const normal = new Vector3(Math.sin(gate.at.yaw), 0, Math.cos(gate.at.yaw));
  const across = new Vector3(Math.cos(gate.at.yaw), 0, -Math.sin(gate.at.yaw));
  const refract = profile.name !== 'low';
  const open = { value: 0 };
  const frame = {
    uCentre: { value: centre },
    uNormal: { value: normal },
    uAcross: { value: across },
    uRadius: { value: radius },
    uOpen: open,
    uTime: shared.uTime,
  };

  const membraneMaterial = new ShaderMaterial({
    ...fxMaterial(OVER),
    depthTest: true,
    side: DoubleSide,
    uniforms: { ...airUniforms(shared), ...surfaceUniforms(shared), ...frame, uLit: { value: 0 }, uRefract: { value: refract ? 1 : 0 }, uGrab: grab.uniform },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      varying vec2 vLocal;
      void main() {
        vLocal = position.xy;
        vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: MEMBRANE_FRAGMENT,
  });
  const membrane = onLayer(new Mesh(new CircleGeometry(radius, 128), membraneMaterial), LAYER.fx);
  membrane.position.copy(centre);
  membrane.rotation.y = gate.at.yaw;
  membrane.renderOrder = 10;
  if (refract) {
    membrane.onBeforeRender = (renderer) => {
      if (open.value > 0) grab.take(renderer);
    };
    membrane.onAfterRender = () => grab.stale();
  }
  ctx.scene.add(membrane);

  const reach = radius * 4;
  const spillMaterial = new ShaderMaterial({
    ...fxMaterial(ADDITIVE),
    side: BackSide,
    uniforms: { ...airUniforms(shared), ...surfaceUniforms(shared), ...frame, uReach: { value: reach } },
    vertexShader: 'varying vec3 vWorld; void main() { vWorld = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }',
    fragmentShader: SPILL_FRAGMENT,
  });
  const spill = onLayer(new Mesh(new IcosahedronGeometry(1.08, 2), spillMaterial), LAYER.fx);
  spill.position.set(centre.x, 0, centre.z);
  spill.scale.set(reach, reach * 0.55, reach);
  spill.renderOrder = 38;
  spill.frustumCulled = false;
  ctx.scene.add(spill);

  const count = Math.max(16, Math.round(STREAMERS * profile.density));
  const ribbon = new InstancedBufferGeometry();
  const strip = new PlaneGeometry(1, 2, 12, 1);
  strip.translate(0.5, 0, 0);
  ribbon.index = strip.index;
  ribbon.setAttribute('position', strip.getAttribute('position'));
  const seeds = new Float32Array(count * 4);
  const rand = random(53);
  for (let i = 0; i < seeds.length; i++) seeds[i] = rand();
  ribbon.setAttribute('aSeed', new InstancedBufferAttribute(seeds, 4));
  ribbon.instanceCount = count;
  const streamerMaterial = new ShaderMaterial({
    ...fxMaterial(ADDITIVE),
    depthTest: true,
    side: DoubleSide,
    uniforms: { ...airUniforms(shared), ...frame, uSide: { value: 1 }, uFlow: { value: 0 }, uPixel: { value: 1 } },
    vertexShader: STREAMER_VERTEX,
    fragmentShader: STREAMER_FRAGMENT,
  });
  const streamers = onLayer(new Mesh(ribbon, streamerMaterial), LAYER.fx);
  streamers.frustumCulled = false;
  streamers.renderOrder = 43;
  ctx.scene.add(streamers);

  const washMaterial = new ShaderMaterial({
    ...fxMaterial(OVER),
    uniforms: { uFrom: { value: new Vector2(0.5, 0.5) }, uWash: { value: 0 }, uAspect: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: WASH_FRAGMENT,
  });
  const veil = onLayer(new Mesh(new PlaneGeometry(2, 2), washMaterial), LAYER.fx);
  veil.frustumCulled = false;
  veil.renderOrder = 100;
  ctx.scene.add(veil);
  const projected = new Vector3();

  return {
    update() {
      const { world, craft } = game;
      open.value = world.gate === 'sealed' ? 0 : world.gate === 'opening' ? world.gateBloom : 1;
      let arrived = 0;
      for (const t of clock.relay) if (t >= MERIDIAN_ARRIVES) arrived++;
      membraneMaterial.uniforms.uLit!.value = arrived / clock.relay.length;
      spill.visible = open.value > 0;

      const side = (craft.x - centre.x) * normal.x + (craft.z - centre.z) * normal.z;
      const near = 1 - smoothstep(radius * 1.5, radius * 7, Math.hypot(craft.x - centre.x, craft.y - centre.y, craft.z - centre.z));
      const su = streamerMaterial.uniforms;
      su.uSide!.value = side >= 0 ? 1 : -1;
      su.uFlow!.value = open.value * near * near;
      su.uPixel!.value = pixelScale(shared, ctx.camera.projectionMatrix);
      streamers.visible = su.uFlow!.value > 0.01;

      const w = wash(clock.crossed);
      veil.visible = w > 0.001;
      if (veil.visible) {
        projected.copy(centre).project(ctx.camera);
        const front = projected.z < 1;
        const wu = washMaterial.uniforms;
        (wu.uFrom!.value as Vector2).set(front ? projected.x * 0.5 + 0.5 : 0.5, front ? projected.y * 0.5 + 0.5 : 0.5);
        wu.uWash!.value = w;
        wu.uAspect!.value = ctx.camera.aspect;
      }
    },
    dispose() {
      for (const mesh of [membrane, spill, streamers, veil]) {
        mesh.removeFromParent();
        mesh.geometry.dispose();
        (mesh.material as ShaderMaterial).dispose();
      }
      strip.dispose();
    },
  };
}

