import {
  BackSide,
  CircleGeometry,
  DoubleSide,
  IcosahedronGeometry,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  Vector2,
  Vector3,
} from 'three';
import { smoothstep } from '../sim/math';
import { AIR_GLSL, airUniforms } from './atmosphere';
import { LAYER, onLayer, type Piece, type RenderContext } from './contract';
import { ADDITIVE, fxMaterial, type Grab, NOISE_GLSL, OVER, SURFACE_GLSL, surfaceUniforms, TRANSMIT_GLSL } from './fx';
import { MERIDIAN_ARRIVES, type WakeClock } from './waking';
/** Share of the opening spent running light round the ring; the iris kindles in the rest. */
const TICK_RUN = 0.3;
/** The membrane reaches a little past the gate's radius, under the inner ring, so its light meets the stone. */
const RIM = 1.04;

/**
 * The world beyond: Realm II, the Verdant Dyson Canopy, at dusk. Each layer is a card standing at its own depth behind
 * the membrane, so it shifts against the others as the viewer moves: dark foliage close by, forested ranges and the
 * colossal arcs of the Dyson structure lost in gold haze far off, a low sun, a sky going from gold to deep teal.
 * A layer at depth D is read at the view direction plus hit / D: the far ones barely move, the near ones slide.
 */
const BEYOND_GLSL = /* glsl */ `
  const float HORIZON = 0.16;
  const vec2 SUN = vec2(0.22, 0.2);

  /** The top of a row of rounded crowns along x, in cells: scalloped like a painted treeline. */
  float crowns(float x, float seed) {
    float cell = floor(x);
    float top = -1.0;
    for (int k = -1; k <= 1; k++) {
      float c = cell + float(k);
      vec2 h = hash22(vec2(c, seed));
      float r = 0.55 + 0.5 * h.x;
      float dx = x - (c + 0.5 + 0.4 * (h.y - 0.5));
      top = max(top, 0.6 * h.y + sqrt(max(r * r - dx * dx, 0.0)) - r);
    }
    return top;
  }

  /** 1 below a silhouette's edge, softened over soft; rim is the fringe the low sun lights from behind. */
  float below(float y, float edge, float soft, out float rim) {
    float inside = smoothstep(edge + soft, edge - soft, y);
    rim = exp(min(y - edge, 0.0) / (soft * 2.5)) * inside;
    return inside;
  }

  vec3 beyond(vec2 hit, vec3 d, float time) {
    // Azimuth and the tangent of elevation, so the horizon stays level however obliquely the window is seen.
    vec2 view = vec2(atan(d.x, d.z), d.y / length(d.xz));
    float up = view.y - HORIZON;
    float toSun = length(view - SUN);
    float sunGlow = exp(-length((view - SUN) * vec2(0.75, 1.4)) * 2.6);

    // Sky: a gold band at the horizon going through peach and dusty sage to deep teal overhead.
    vec3 sky = mix(vec3(1.4, 0.82, 0.38), vec3(0.92, 0.6, 0.4), smoothstep(0.0, 0.05, up));
    sky = mix(sky, vec3(0.3, 0.44, 0.43), smoothstep(0.02, 0.13, up));
    sky = mix(sky, vec3(0.07, 0.15, 0.18), smoothstep(0.11, 0.38, up));
    sky += vec3(1.4, 0.78, 0.3) * sunGlow * 0.8 + vec3(4.5, 3.0, 1.5) * smoothstep(0.026, 0.018, toSun) + vec3(1.2, 0.7, 0.3) * exp(-toSun * 30.0);
    // Long thin clouds lit gold from beneath.
    float streak = fbm3(vec2(view.x * 1.3 - time * 0.004, view.y * 15.0));
    float cloud = smoothstep(0.56, 0.78, streak) * smoothstep(0.03, 0.1, up) * smoothstep(0.5, 0.15, up);
    sky = mix(sky, vec3(1.2, 0.7, 0.36) * (0.5 + 1.1 * sunGlow), cloud * 0.6);
    vec3 haze = vec3(1.05, 0.74, 0.46) + vec3(0.7, 0.4, 0.14) * sunGlow;

    // The Dyson structure, kilometres off: a colossal arc springing from the horizon, and towers the size of
    // mountains climbing out of sight, each thinning into the haze as it rises.
    vec2 far = view + hit / 6000.0;
    float arcR = length((far - vec2(-0.25, HORIZON - 0.7)) * vec2(0.8, 1.0));
    float arc = smoothstep(0.03, 0.022, abs(arcR - 1.02)) * (0.75 + 0.25 * smoothstep(0.004, 0.0, abs(arcR - 1.035)));
    float towers = 0.0;
    for (int i = 0; i < 4; i++) {
      float fi = float(i);
      float x = -0.95 + fi * 0.62 + 0.09 * sin(fi * 4.1);
      float rise = far.y - HORIZON;
      float w = (0.012 + 0.007 * mod(fi * 3.0, 4.0)) * (1.0 - 0.45 * clamp(rise / 0.6, 0.0, 1.0));
      towers = max(towers, smoothstep(w, w * 0.65, abs(far.x - x)) * smoothstep(0.75 - 0.12 * fi, 0.05, rise));
    }
    float colossal = clamp(max(arc, towers), 0.0, 1.0) * step(HORIZON - 0.03, far.y);
    sky = mix(sky, sky * vec3(0.7, 0.74, 0.8), colossal * (0.85 - 0.4 * smoothstep(0.0, 0.5, far.y - HORIZON)));

    // Forested ranges, farthest first: each holds valley mist low down, is lit along its crest from behind,
    // and stands a step darker and greener than the one beyond it.
    vec3 color = sky;
    for (int i = 0; i < 4; i++) {
      float fi = float(i);
      vec2 p = view + hit / (4000.0 / (1.0 + fi * fi * 1.6));
      if (i == 2) {
        // A still lake on the valley floor holding the gold of the horizon.
        float shore = HORIZON - 0.05 + 0.01 * fbm3(vec2(p.x * 3.0, 9.0));
        float lake = smoothstep(0.002, 0.0, abs(p.y - shore) - 0.008) * smoothstep(0.25, 0.55, fbm3(vec2(p.x * 1.4, 2.0)));
        float shimmer = 0.75 + 0.25 * vnoise(vec2(p.x * 60.0, p.y * 700.0 - time * 0.5));
        color = mix(color, vec3(1.35, 0.82, 0.42) * (0.7 + 1.3 * sunGlow) * shimmer, lake);
      }
      float scale = 0.01 + 0.007 * fi;
      float crest = HORIZON - 0.003 - fi * 0.028 + (0.022 + 0.016 * fi) * fbm3(vec2(p.x * (1.6 + 0.5 * fi) + fi * 13.0, fi * 5.0))
        + scale * crowns(p.x / (scale * 2.2), fi);
      float rim;
      float inside = below(p.y, crest, 0.001 + fi * 0.0006, rim);
      float t = fi / 3.0;
      vec3 tone = mix(vec3(0.2, 0.27, 0.22), vec3(0.018, 0.06, 0.05), t);
      // Far off the air is lit gold; nearer, the mist pooled in the valleys lies in shadow and turns sea-green.
      vec3 air = mix(haze, vec3(0.36, 0.5, 0.46), t * 0.7);
      float mist = mix(0.6, 0.04, t) + mix(0.18, 0.22, t) * smoothstep(0.0, 0.06 + 0.03 * fi, crest - p.y);
      tone = mix(tone, air, clamp(mist, 0.0, 1.0)) + vec3(1.2, 0.68, 0.28) * rim * (0.12 + 0.7 * sunGlow) * (0.7 - t * 0.3);
      color = mix(color, tone, inside);
    }

    // Close at hand: a bank of dark leaves along the foot and a bough hanging in from the left, both in clusters
    // that catch a little of the sky, fringed with back light.
    vec3 backLight = vec3(1.25, 0.72, 0.3) * (0.2 + 0.9 * sunGlow);
    vec2 near = view + hit / 90.0;
    float rimLow;
    float bank = HORIZON - 0.64 + 0.05 * fbm3(vec2(near.x * 1.8, 3.0)) + 0.045 * crowns(near.x * 10.0, 7.0) + 0.22 * smoothstep(0.5, 1.1, abs(near.x));
    float low = below(near.y, bank, 0.004, rimLow);
    vec2 bough = view + hit / 130.0;
    float rimHigh;
    float lean = smoothstep(0.1, -1.0, bough.x);
    float hang = HORIZON + 0.76 - 0.55 * lean * lean - (0.06 * crowns(bough.x * 7.0, 3.0) + 0.025 * crowns(bough.x * 19.0, 5.0)) * (0.3 + lean);
    float leaves = below(-bough.y, -hang, 0.004, rimHigh);
    vec3 dark = vec3(0.012, 0.026, 0.02);
    float clusters = fbm3(near * vec2(14.0, 11.0));
    color = mix(color, dark * (0.6 + 0.5 * clusters) + backLight * rimHigh * 0.25, leaves);
    color = mix(color, dark * (0.6 + 0.8 * clusters) + backLight * rimLow * 0.4, low);

    // Broad soft shafts from the low sun, only in the open air.
    float ray = atan(view.y - SUN.y, view.x - SUN.x);
    float shafts = smoothstep(0.35, 0.9, vnoise(vec2(ray * 6.0, time * 0.03))) * sunGlow * (1.0 - low) * (1.0 - leaves);
    return color + vec3(0.8, 0.48, 0.2) * shafts * 0.22;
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
    if (r > ${RIM.toFixed(3)}) discard;
    vec3 dir = normalize(vWorld - cameraPosition);
    float facing = dot(dir, uNormal);
    vec3 toViewer = facing < 0.0 ? uNormal : -uNormal;
    float grazing = 1.0 - abs(facing);
    // In the gate's frame, looking through: x across, y up, z inward. Seen from behind, x flips so the view is not mirrored.
    float flip = sign(-facing + 1e-5);
    vec3 d = vec3(dot(dir, uAcross) * flip, dir.y, max(abs(facing), 0.02));
    float around = fract(atan(q.x, -q.y) / 6.2831 + 0.5);
    float fres = 0.03 + 0.97 * pow(grazing, 5.0);

    // Opening: light runs round the ring in graduated ticks, then the surface kindles from the rim inward.
    float run = clamp(uOpen / ${TICK_RUN.toFixed(2)}, 0.0, 1.0) * 1.02;
    float flash;
    float mark = ticks(r, around, max(run, uLit), flash);
    float iris = smoothstep(${TICK_RUN.toFixed(2)}, 1.0, uOpen);
    // Around the rim, seamless: a ragged edge that drifts.
    vec2 rim = q / max(r, 1e-3);
    float fray = vnoise(rim * 7.0 + uTime * 0.15) * 0.6 + vnoise(rim * 2.5 - uTime * 0.1 + 7.0) * 0.4;
    // The view dawns from the centre outward behind a soft front of gold light.
    float edge = iris * 1.12;
    float front = r + 0.06 * (fray - 0.5);
    float kindled = smoothstep(edge + 0.02, edge - 0.08, front) * step(0.001, iris);
    float irisLine = exp(-pow((front - edge) / (0.025 + 0.04 * (1.0 - iris)), 2.0)) * step(0.001, iris) * (1.0 - smoothstep(0.85, 1.1, edge));

    // The window's edge is no line: it frays into the ring's light, and the world behind shows through the fraying.
    float win = smoothstep(1.0, 0.9, r + 0.05 * (fray - 0.5));
    float rimLight = exp(-pow((r - 1.0) / 0.035, 2.0)) * (0.3 + 0.7 * fray);

    vec3 open = vec3(0.0);
    if (kindled > 0.0) {
      open = win > 0.0 ? beyond(vLocal * vec2(flip, 1.0), d, uTime) * win : vec3(0.0);
      open += skyRadiance(reflect(dir, toViewer)) * fres * 0.08 * win;
      // In the fraying, the membrane bends the world behind it like heat over a road.
      if (uRefract > 0.5 && win < 1.0) {
        vec3 radial = uAcross * q.x + vec3(0.0, q.y, 0.0);
        vec2 outward = (viewMatrix * vec4(radial, 0.0)).xy;
        vec2 uv = screenUv() - outward * (1.0 - win) * 0.012 * (0.6 + fray);
        open += texture(uGrab, uv).rgb * (1.0 - win) * 0.9;
      }
      open += vec3(1.0, 0.6, 0.26) * rimLight * 0.55;
    }

    vec3 tickLight = vec3(1.0, 0.58, 0.24) * mark * (mix(0.3, 0.55, step(0.001, uOpen)) + 2.5 * flash) * (1.0 - iris);
    vec3 irisLight = vec3(1.0, 0.6, 0.26) * irisLine * (0.6 + 0.8 * fray) * 1.3;
    // Sealed: a dark still film, barely there, catching the sky, with a slow silver sheen drifting across it.
    vec3 film = vec3(0.0);
    float filmAlpha = 0.0;
    if (kindled < 0.999 && r < 1.0) {
      vec2 swell = vec2(vnoise(vLocal * 0.03 + uTime * 0.03), vnoise(vLocal * 0.03 - uTime * 0.025 + 5.0)) - 0.5;
      vec3 caught = skyRadiance(reflect(dir, normalize(toViewer + vec3(swell.x, swell.y, 0.0) * 0.06)));
      float sheen = smoothstep(0.55, 1.0, vnoise(vec2(dot(q, vec2(0.8, 0.6)) * 2.2 - uTime * 0.03, 0.5))) * (1.0 - r * r);
      filmAlpha = (0.42 + 0.5 * fres) * smoothstep(1.0, 0.99, r);
      film = vec3(0.004, 0.012, 0.014) * filmAlpha + caught * (0.08 + 0.12 * sheen + fres * 0.8);
    }
    vec3 color = mix(film, open, kindled) + tickLight + irisLight;
    float alpha = mix(filmAlpha, win, kindled);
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
        // The window's own bands: dark leaves low, the gold horizon, a deep sky above.
        vec3 mirrored = vec3(0.03, 0.06, 0.05) + vec3(1.4, 0.85, 0.4) * exp(-pow((at.y - 0.08) / 0.22, 2.0));
        vec2 g = w * vec2(0.55, 1.7) + slope * 1.5;
        float sparkle = smoothstep(0.35, 0.85, vnoise(g + vec2(t * 0.3, t * 0.9))) * smoothstep(0.25, 0.8, vnoise(g * 2.7 + 5.0 - t * 0.6));
        float glint = 0.12 + 2.8 * sparkle;
        light += mirrored * inside * fresnel * glint * 0.8;
      }
    }
    float fadeOut = smoothstep(uReach, uReach * 0.7, far);
    gl_FragColor = vec4(light * uOpen * fadeOut * transmit(cameraPosition, p), 0.0);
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
 * onto the next realm that lights the sea and stone round it.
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
    // A surface to what follows: the post pass hazes the air in front of it, not the open world through it.
    depthWrite: true,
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
  const membrane = onLayer(new Mesh(new CircleGeometry(radius * RIM, 128), membraneMaterial), LAYER.fx);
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
      const { world } = game;
      open.value = world.gate === 'sealed' ? 0 : world.gate === 'opening' ? world.gateBloom : 1;
      let arrived = 0;
      for (const t of clock.relay) if (t >= MERIDIAN_ARRIVES) arrived++;
      membraneMaterial.uniforms.uLit!.value = arrived / clock.relay.length;
      spill.visible = open.value > 0;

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
      for (const mesh of [membrane, spill, veil]) {
        mesh.removeFromParent();
        mesh.geometry.dispose();
        (mesh.material as ShaderMaterial).dispose();
      }
    },
  };
}

