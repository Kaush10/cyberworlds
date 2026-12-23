import { BackSide, DoubleSide, IcosahedronGeometry, Mesh, PlaneGeometry, ShaderMaterial, Vector3, Vector4 } from 'three';
import type { RealmDefinition } from '../realms/types';
import type { GameEvent } from '../sim/game';
import { AIR_GLSL, airUniforms } from './atmosphere';
import { createBeyond } from './beyond';
import { LAYER, onLayer, type Piece, type RenderContext } from './contract';
import { ADDITIVE, fxMaterial, NOISE_GLSL, OVER, SURFACE_GLSL, surfaceUniforms, TRANSMIT_GLSL } from './fx';
import { MERIDIAN_ARRIVES, type WakeClock } from './waking';

/** Share of the opening spent running light round the ring; the iris kindles in the rest. */
const TICK_RUN = 0.3;
/** The membrane reaches a little past the gate's radius, under the inner ring, so it meets the stone everywhere. */
const RIM = 1.04;
/** Metres the skiff's bow reaches ahead of its centre, which is where the sim says it crosses. */
const BOW = 3;

/** Where the gate stands and which way it faces: x across its face, y up, z its normal toward the sea. */
export interface GateFrame {
  centre: Vector3;
  normal: Vector3;
  across: Vector3;
  radius: number;
}

export function gateFrame(realm: RealmDefinition): GateFrame {
  const { at, centre, radius } = realm.gate;
  return {
    centre: new Vector3(at.x, at.y + centre * at.scale, at.z),
    normal: new Vector3(Math.sin(at.yaw), 0, Math.cos(at.yaw)),
    across: new Vector3(Math.cos(at.yaw), 0, -Math.sin(at.yaw)),
    radius: radius * at.scale,
  };
}

/** A point in the gate's frame: x across, y up from the centre, z out along the normal. */
export function toGate(gate: GateFrame, x: number, y: number, z: number, out: Vector3): Vector3 {
  const dx = x - gate.centre.x;
  const dz = z - gate.centre.z;
  return out.set(dx * gate.across.x + dz * gate.across.z, y - gate.centre.y, dx * gate.normal.x + dz * gate.normal.z);
}

const MEMBRANE_VERTEX = /* glsl */ `
  uniform vec4 uBow;
  uniform float uRadius;
  varying vec3 vWorld;
  varying vec2 vLocal;
  varying vec2 vSlope;
  void main() {
    // The bow pushes the film ahead of it before it gives: a dimple along the normal, pinned at the rim.
    vec2 q = position.xy;
    vec2 o = q - uBow.xy;
    float reach2 = uBow.w * uBow.w;
    float z = uBow.z * exp(-dot(o, o) / reach2) * (1.0 - smoothstep(uRadius * 0.7, uRadius, length(q)));
    vSlope = -2.0 * o / reach2 * z;
    vLocal = q;
    vWorld = (modelMatrix * vec4(q, z, 1.0)).xyz;
    gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
  }`;

const membraneFragment = (beyond: string, motion: boolean, rich: boolean) => /* glsl */ `
  #define MOTION ${motion ? 1 : 0}
  #define RICH ${rich ? 1 : 0}
  varying vec3 vWorld;
  varying vec2 vLocal;
  varying vec2 vSlope;
  uniform vec3 uNormal;
  uniform vec3 uAcross;
  uniform float uRadius;
  uniform float uOpen;
  uniform float uLit;
  uniform float uTime;
  uniform vec4 uBurst;
  uniform vec4 uTouch;
  uniform vec4 uPulse;
  ${AIR_GLSL}
  ${beyond}

  /** The graduated dial of light just inside the ring. */
  float ticks(float r, float around, float run, out float flash) {
    float k = floor(around * 72.0);
    float f = fract(around * 72.0);
    // Order of lighting: up both sides from the foot of the ring to its crown.
    float centre = (k + 0.5) / 72.0;
    float order = abs(centre - 0.5) * 2.0;
    bool major = mod(k, 6.0) < 0.5;
    float inner = major ? 0.885 : 0.915;
    float mark = (1.0 - smoothstep(0.05, 0.1, abs(f - 0.5))) * smoothstep(inner - 0.003, inner + 0.003, r) * (1.0 - smoothstep(0.956, 0.962, r));
    float since = run - order;
    flash = since > 0.0 ? exp(-since * 14.0) : 0.0;
    return mark * step(0.0, since);
  }

  /** A ring of waves leaving a point: the slope it gives the surface at distance rho, along the way out. */
  float wave(float rho, float front, float length, float decay) {
    float behind = front - rho;
    return cos(behind * 6.2831 / length) * exp(-max(behind, 0.0) / decay) * smoothstep(-length * 0.5, 0.0, behind);
  }

  /** How the surface tilts, in its own plane: rings running in from the rim, from the bow, the pulse and the crossing. */
  vec2 ripples(vec2 at, float r, float t) {
    vec2 slope = vec2(0.0);
    #if MOTION
    vec2 out1 = at / max(length(at), 1e-3);
    float fromRim = (1.0 - min(r, 1.0)) * uRadius;
    slope -= out1 * sin(fromRim * 0.7 + t * 1.3) * exp(-fromRim * 0.09) * 0.022;
    vec2 fromBow = at - uTouch.xy;
    float rb = length(fromBow);
    slope += fromBow / max(rb, 1e-3) * sin(rb * 1.2 - t * 9.0) * exp(-rb * 0.05) * uTouch.z * 0.12;
    if (uPulse.w > 0.0) {
      vec3 o = vWorld - uPulse.xyz;
      vec2 inPlane = vec2(dot(o, uAcross), o.y);
      float rp = length(o);
      slope += inPlane / max(length(inPlane), 1e-3) * wave(rp, uPulse.w, 7.0, 16.0) * 0.1;
    }
    if (uBurst.z >= 0.0) {
      vec2 fromHit = at - uBurst.xy;
      float rh = length(fromHit);
      float since = uBurst.z - 1.8;
      slope += fromHit / max(rh, 1e-3) * wave(rh, since * 16.0, 5.0, 10.0) * exp(-max(since, 0.0) * 0.5) * step(0.0, since) * 0.12;
    }
    #endif
    return slope;
  }

  void main() {
    vec2 q = vLocal / uRadius;
    float r = length(q);
    vec3 dir = normalize(vWorld - cameraPosition);
    float facing = dot(dir, uNormal);
    vec3 toViewer = facing < 0.0 ? uNormal : -uNormal;
    // In the gate's frame, looking through: x across, y up, z inward. Seen from behind, x flips so the view is not mirrored.
    float flip = sign(-facing + 1e-5);
    vec3 d = vec3(dot(dir, uAcross) * flip, dir.y, max(abs(facing), 0.02));
    vec2 view = d.xy / d.z;
    vec2 hit = vLocal * vec2(flip, 1.0);
    vec2 vx = dFdx(view);
    vec2 vy = dFdy(view);
    vec2 hx = dFdx(hit);
    vec2 hy = dFdy(hit);
    float px = length(fwidth(q));
    if (r > ${RIM.toFixed(3)}) discard;
    #if MOTION
    float t = uTime;
    #else
    float t = 0.0;
    #endif

    // Burst: the film tears open from where the bow broke it, then heals inward from the rim.
    float tear = 0.0;
    if (uBurst.z >= 0.0) {
      vec2 fromHit = vLocal - uBurst.xy;
      float rh = length(fromHit);
      float ragged = (vnoise(vec2(atan(fromHit.y, fromHit.x) * 5.0, uBurst.z * 2.0)) - 0.5) * 7.0;
      float hole = uRadius * 1.5 * (1.0 - exp(-uBurst.z * 4.5)) + ragged;
      float heal = uRadius * 1.1 * (1.0 - smoothstep(1.4, 3.8, uBurst.z));
      if (rh < hole && r * uRadius < heal) discard;
      tear = exp(-abs(rh - hole) / 1.8) * (1.0 - smoothstep(0.3, 1.4, uBurst.z)) + exp(-abs(r * uRadius - heal) / 1.4) * step(rh, hole) * smoothstep(1.3, 1.6, uBurst.z);
    }

    // The surface is water standing upright: it curves up to meet the stone in a meniscus, and carries ripples.
    vec2 out1 = q / max(r, 1e-3);
    float meniscus = exp(-max(1.0 - r, 0.0) * uRadius / 0.7);
    vec2 slope = vSlope + ripples(vLocal, r, t) + out1 * meniscus * 0.5;
    #if MOTION
    // Asleep, it breathes: a swell too slow to see except in what it reflects.
    float breath = 0.5 - 0.5 * cos(t * 0.75);
    slope += q * (breath - 0.5) * 0.05 * (1.0 - smoothstep(0.0, 1.0, uOpen));
    #else
    float breath = 0.5;
    #endif
    vec3 n = normalize(toViewer - (uAcross * slope.x + vec3(0.0, slope.y, 0.0)));
    float fres = 0.02 + 0.98 * pow(1.0 - abs(dot(dir, n)), 5.0);
    vec3 reflected = reflect(dir, n);
    vec3 caught = reflected.y > 0.0 ? skyRadiance(reflected) : skyRadiance(vec3(reflected.x, -reflected.y, reflected.z)) * 0.32 + vec3(0.004, 0.014, 0.016);
    // One pixel at least, so the rim stays a clean line from across the sea.
    float line = smoothstep(max(0.006, px * 1.5), 0.0, abs(r - 0.998)) * min(1.0, 0.004 / max(px, 1e-4) + 0.35);

    // Opening: light runs round the ring in graduated ticks, then the surface kindles from the centre outward.
    float around = fract(atan(q.x, -q.y) / 6.2831 + 0.5);
    float run = clamp(uOpen / ${TICK_RUN.toFixed(2)}, 0.0, 1.0) * 1.02;
    float flash;
    float mark = ticks(r, around, max(run, uLit), flash);
    float iris = smoothstep(${TICK_RUN.toFixed(2)}, 1.0, uOpen);
    float fray = vnoise(out1 * 7.0 + t * 0.15) * 0.6 + vnoise(out1 * 2.5 - t * 0.1 + 7.0) * 0.4;
    float edge = iris * 1.12;
    float front = r + 0.06 * (fray - 0.5);
    float kindled = (1.0 - smoothstep(edge - 0.08, edge + 0.02, front)) * step(0.001, iris);
    float irisLine = exp(-pow((front - edge) / (0.025 + 0.04 * (1.0 - iris)), 2.0)) * step(0.001, iris) * (1.0 - smoothstep(0.85, 1.1, edge));

    vec3 open = vec3(0.0);
    if (kindled > 0.0) {
      // Seen through the curved and rippled water, the world beyond bends, most of all in the meniscus.
      vec2 bent = view + slope * vec2(flip, 1.0) * 0.3;
      open = beyond(bent, vx, vy, hit, hx, hy, t);
      open = mix(open, open * 0.72 + caught * 0.6, fres * 0.7);
      open += vec3(1.5, 1.32, 0.98) * line * 1.4;
    }

    // Sealed: a still black mirror holding the sky, with an ember deep under it that brightens as it breathes.
    vec3 mirror = vec3(0.003, 0.008, 0.009) + caught * (0.06 + 0.94 * fres);
    mirror += vec3(1.0, 0.56, 0.24) * exp(-r * r * 3.5) * (0.03 + 0.12 * breath * breath) * (0.5 + 0.5 * uLit);
    mirror += mix(vec3(0.8, 0.9, 0.95), caught, 0.5) * line * 0.9;
    // Asleep it lies in the same mist as its ring. Lit, the other world shines through some of it.
    mirror = throughAir(mirror, cameraPosition, vWorld);
    open = mix(open, throughAir(open, cameraPosition, vWorld), 0.4);

    vec3 tickLight = vec3(1.0, 0.58, 0.24) * mark * (mix(0.3, 0.55, step(0.001, uOpen)) + 2.5 * flash) * (1.0 - iris);
    vec3 irisLight = vec3(1.0, 0.72, 0.36) * irisLine * (0.6 + 0.8 * fray) * 1.3;
    vec3 tearLight = vec3(2.6, 2.2, 1.5) * tear;
    gl_FragColor = vec4(mix(mirror, open, kindled) + tickLight + irisLight + tearLight, 1.0);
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
    // Nothing behind the membrane is lit from here: it is the other world.
    float across = dot(dir, uNormal);
    float tFilm = dot(uCentre - cameraPosition, uNormal) / (abs(across) > 1e-4 ? across : 1e-4);
    vec3 onFilm = cameraPosition + dir * tFilm - uCentre;
    if (tFilm > 0.0 && tFilm < t && dot(onFilm, onFilm) < uRadius * uRadius * ${(RIM * RIM).toFixed(4)}) discard;
    vec3 p = cameraPosition + dir * t;
    vec3 local = p - uCentre;
    float far = length(local);
    if (far > uReach) discard;
    float sea = step(tSea, tStone);
    vec3 normal = sea > 0.5 ? vec3(0.0, 1.0, 0.0) : normalize(cross(dFdx(p), dFdy(p)));
    if (dot(normal, dir) > 0.0) normal = -normal;

    // Light from the open membrane, as from a great disc lamp: the pale gold of another morning.
    float depth = dot(local, uNormal);
    vec3 onDisc = local - uNormal * depth;
    float spread = length(onDisc);
    vec3 nearest = uCentre + onDisc * min(1.0, uRadius / max(spread, 1e-3));
    vec3 toDisc = nearest - p;
    float dist = length(toDisc);
    float facing = max(dot(normal, toDisc / dist), 0.0);
    float lamp = uRadius * uRadius / (uRadius * uRadius + dist * dist * 2.5) * (0.35 + 0.65 * facing);
    vec3 light = vec3(1.0, 0.9, 0.64) * lamp * 0.85;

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
        float inside = 1.0 - smoothstep(0.8, 1.0, length(at));
        float fresnel = 0.04 + 0.96 * pow(1.0 + dir.y, 5.0);
        // The window's own bands: dark leaves round it, the jade valley low, the bright star above.
        vec3 mirrored = mix(vec3(0.03, 0.07, 0.04), vec3(0.5, 0.62, 0.42), smoothstep(-0.7, -0.1, at.y)) + vec3(1.5, 1.3, 0.85) * exp(-pow((at.y + 0.02) / 0.25, 2.0) - at.x * at.x * 4.0);
        vec2 g = w * vec2(0.55, 1.7) + slope * 1.5;
        float sparkle = smoothstep(0.35, 0.85, vnoise(g + vec2(t * 0.3, t * 0.9))) * smoothstep(0.25, 0.8, vnoise(g * 2.7 + 5.0 - t * 0.6));
        float glint = 0.12 + 2.8 * sparkle;
        light += mirrored * inside * fresnel * glint * 0.8;
      }
    }
    float fadeOut = 1.0 - smoothstep(uReach * 0.7, uReach, far);
    gl_FragColor = vec4(light * uOpen * fadeOut * transmit(cameraPosition, p), 0.0);
  }`;

/**
 * The Meridian Gate's membrane: a black mirror while sealed, a dial of light and a slow iris as it opens, then
 * water standing upright in the ring, through which lies the next realm, lighting the sea and stone round it.
 * The bow stretches it, the pulse and the skiff send rings across it, and the crossing bursts it.
 */
export function createPortal(ctx: RenderContext, clock: WakeClock): Piece {
  const { shared, profile, game } = ctx;
  const gate = gateFrame(ctx.realm);
  const { centre, normal, across, radius } = gate;
  const beyond = createBeyond(ctx);
  const open = { value: 0 };
  const frame = {
    uCentre: { value: centre },
    uNormal: { value: normal },
    uAcross: { value: across },
    uRadius: { value: radius },
    uOpen: open,
    uTime: shared.uTime,
  };
  const bow = new Vector4(0, 0, 0, 6);
  const touch = new Vector4();
  const burst = new Vector4(0, 0, -1, 0);

  const membraneMaterial = new ShaderMaterial({
    ...fxMaterial(OVER),
    depthTest: true,
    // A surface to what follows: the post pass hazes the air in front of it, not the open world through it.
    depthWrite: true,
    side: DoubleSide,
    uniforms: {
      ...airUniforms(shared),
      ...frame,
      ...beyond.uniforms,
      uLit: { value: 0 },
      uBow: { value: bow },
      uTouch: { value: touch },
      uBurst: { value: burst },
      uPulse: shared.uPulse,
    },
    vertexShader: MEMBRANE_VERTEX,
    fragmentShader: membraneFragment(beyond.glsl, profile.name !== 'low', profile.name === 'high'),
  });
  const side = radius * RIM * 2;
  const membrane = onLayer(new Mesh(new PlaneGeometry(side, side, 72, 72), membraneMaterial), LAYER.fx);
  membrane.position.copy(centre);
  membrane.rotation.y = ctx.realm.gate.at.yaw;
  membrane.renderOrder = 10;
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

  const craftAt = new Vector3();
  return {
    update() {
      const { world, craft } = game;
      open.value = world.gate === 'sealed' ? 0 : world.gate === 'opening' ? world.gateBloom : 1;
      let arrived = 0;
      for (const t of clock.relay) if (t >= MERIDIAN_ARRIVES) arrived++;
      membraneMaterial.uniforms.uLit!.value = arrived / clock.relay.length;
      spill.visible = open.value > 0;

      // Where the skiff is against the film: it sends rings across it within a few metres, and while the gate
      // waits to be crossed its bow pushes the film ahead of it.
      toGate(gate, craft.x, craft.y, craft.z, craftAt);
      const within = Math.hypot(craftAt.x, craftAt.y) < radius * 0.97 ? 1 : 0;
      touch.set(craftAt.x, craftAt.y, Math.exp(-Math.abs(craftAt.z) / 4) * within, 0);
      const toward = Math.sign(craft.vx * normal.x + craft.vz * normal.z);
      const tip = craftAt.z + toward * BOW;
      const pressing = world.gate === 'open' && within > 0 && Math.sign(tip) !== Math.sign(craftAt.z) && craftAt.z * toward < 0;
      bow.set(craftAt.x, craftAt.y, pressing ? tip : 0, 5 + Math.abs(pressing ? tip : 0) * 1.5);
      burst.z = clock.crossed;
    },
    event(e: GameEvent) {
      if (e.kind !== 'gate-cross') return;
      const { craft } = game;
      toGate(gate, craft.x, craft.y, craft.z, craftAt);
      burst.x = craftAt.x;
      burst.y = craftAt.y;
    },
    dispose() {
      for (const mesh of [membrane, spill]) {
        mesh.removeFromParent();
        mesh.geometry.dispose();
        (mesh.material as ShaderMaterial).dispose();
      }
      beyond.dispose();
    },
  };
}

