import{$n as e,$t as t,An as n,At as r,Bn as i,Bt as a,Cn as o,Ct as s,Dn as c,Dt as l,En as u,Et as d,Fn as f,Ft as p,Gn as m,Gt as h,Ht as g,Jn as _,Jt as v,Kt as ee,Lt as y,Nn as b,Nt as te,On as ne,Pn as x,Pt as S,Qn as C,Qt as re,Rt as ie,Sn as ae,Tn as oe,Tt as se,Un as ce,Vn as le,Vt as ue,Wn as de,Wt as et,Xn as w,Xt as tt,Yn as nt,Yt as T,Zn as E,Zt as D,a as rt,an as O,at as it,bn as at,bt as ot,c as st,cn as ct,ct as k,dn as lt,dt as ut,en as dt,fn as en,ft as A,gn as j,i as tn,in as M,it as nn,jn as N,jt as P,l as rn,ln as an,mn as on,mt as sn,n as cn,nn as ln,nt as un,o as dn,on as er,pn as tr,pt as nr,qt as rr,r as ir,rn as F,rt as ar,sn as I,st as or,t as sr,tn as cr,tr as L,un as lr,vn as ur,vt as dr,wn as ei,xn as ti,xt as ni,yn as R,yt as ri,zn as ii,zt as ai}from"./index-B9Ek7Coa.js";function oi(e,{position:t,look:n,up:r,fov:i},a=0){e.position.set(t.x,t.y+a,t.z),e.up.set(r.x,r.y,r.z),e.lookAt(n.x,n.y+a,n.z),e.fov=i,e.updateProjectionMatrix()}var si=new F,ci=new E,li=new E,ui=new E,di=new s;function ea({fwd:e,up:t}){ci.set(-e.x,-e.y,-e.z).normalize(),li.set(t.x,t.y,t.z).cross(ci).normalize();let{x:n,y:r,z:i}=di.setFromRotationMatrix(si.makeBasis(li,ui.crossVectors(ci,li),ci),`YXZ`);return{heading:r,pitch:n,bank:i}}function ta(e,t){let n=t?e.hours?.[t]:void 0;if(!n)return e;let{sun:r,haze:i,water:a,grade:o,...s}=n;return{...e,...s,sun:{...e.sun,...r},haze:{...e.haze,...i},water:{...e.water,...a},grade:{...e.grade,...o}}}function na(e,t,n){let r=(e,t)=>e+(t-e)*n,i=(e,t)=>[r(e[0],t[0]),r(e[1],t[1]),r(e[2],t[2])],[a,o]=[e.grade,t.grade];return{...e,sun:{...e.sun,color:i(e.sun.color,t.sun.color),disc:r(e.sun.disc,t.sun.disc)},ambient:i(e.ambient,t.ambient),ground:i(e.ground,t.ground),haze:{...e.haze,extinction:i(e.haze.extinction,t.haze.extinction),height:r(e.haze.height,t.haze.height),albedo:i(e.haze.albedo,t.haze.albedo),g:r(e.haze.g,t.haze.g),glow:i(e.haze.glow??[0,0,0],t.haze.glow??[0,0,0])},sky:{...e.sky,gain:r(e.sky.gain,t.sky.gain),tint:i(e.sky.tint??[1,1,1],t.sky.tint??[1,1,1]),grey:r(e.sky.grey??0,t.sky.grey??0)},water:{...e.water,scatter:i(e.water.scatter,t.water.scatter),ripple:r(e.water.ripple,t.water.ripple)},bake:r(e.bake,t.bake),grade:{...a,exposure:r(a.exposure,o.exposure),contrast:r(a.contrast,o.contrast),saturation:r(a.saturation,o.saturation),shadows:i(a.shadows,o.shadows),highlights:i(a.highlights,o.highlights),bloom:r(a.bloom,o.bloom),vignette:r(a.vignette,o.vignette)}}}var ra={kind:`rain`,density:.35,speed:9,wind:[1.5,.6],streak:.07,size:.012},ia={radius:4,spread:.16,height:260,rise:3.2,wind:[2.2,.8],albedo:[.11,.105,.1],opacity:.75},aa=(e,t)=>[e[0]*t,e[1]*t,e[2]*t],oa={rain:e=>({sky:{...e.sky,grey:.6,tint:[.75,.77,.8]},weather:{falls:[ra],plumes:e.weather?.plumes??[]},haze:{extinction:aa(e.haze.extinction,5),height:Math.max(e.haze.height,400),albedo:[.78,.8,.82],g:.5},water:{rain:1.5,ripple:Math.max(e.water.ripple,.08)},sun:{color:aa(e.sun.color,.35)},grade:{saturation:e.grade.saturation*.8}})};function sa(e,t,n){let r=ta(e,t),i=n?oa[n]:void 0;return i?ta({...r,hours:{[n]:i(r)}},n):r}function ca(e){let t=Math.cos(e.elevation);return[t*Math.cos(e.azimuth),Math.sin(e.elevation),t*Math.sin(e.azimuth)]}var la={high:{name:`high`,scale:1,msaa:4,reflection:.5,floor:.4,volume:.25,shaftSteps:24,wakeCells:512,shadowMap:4096,bloomLevels:6,anisotropy:16,sea:{mirror:13,shade:4},surface:8,turns:!1},medium:{name:`medium`,scale:.5,msaa:4,reflection:.5,floor:.4,volume:.25,shaftSteps:12,wakeCells:256,shadowMap:2048,bloomLevels:5,anisotropy:4,sea:{mirror:9,shade:3},surface:2,turns:!0}},z=`
#ifndef AIR_GLSL
#define AIR_GLSL
uniform vec3 uSunDir;
uniform vec3 uSunCol;
uniform float uSunSize;
uniform float uSunDisc;
uniform float uSunDraw;
uniform vec3 uHazeDir;     // where the light the haze scatters comes from, and how much: the sun's own, unless a world hides its sun
uniform vec3 uHazeSun;
uniform vec3 uGlint;       // what that light lays on the water as a broad path of glitter; none unless a world hides its sun
uniform float uSunPath;
uniform float uShafts;     // how much of that light the structure's shadow takes out of the air; below 0 the air is dark and the sun lights this much of it where it reaches
uniform vec3 uAmb;
uniform vec3 uGround;
uniform vec3 uB0; uniform float uH0; uniform vec3 uA0; uniform float uG0;
uniform vec3 uGlow0;       // light the haze gives of itself, from a lit city under it
uniform vec3 uB1;          // extinction of an even veil at every height, rain or dust
uniform vec3 uGlow1;       // and its colour
uniform vec4 uCast;        // the way in which the haze is lit from, and how closely it keeps to it
uniform vec3 uToward;      // what the haze is multiplied by that way, and the other way
uniform vec3 uAway;
uniform float uSkyRim;     // sine of the elevation at which the stored sky starts to sink into the two; 0 where it never does
uniform float uTime;
uniform float uReversed;   // 1 where the depth buffer runs from 1 at the eye to 0 far off, which keeps apart what is far
uniform sampler2D uNoise2;
uniform sampler2D uShadow;
uniform mat4 uShadowMat;
uniform float uShadowTexel;
uniform float uShadowBias;
uniform sampler2D uPano;
uniform sampler2D uNextSky;
uniform vec2 uSkyMix;       // how far into the next hour, and the gain of its sky
uniform vec4 uPanoInfo;    // sun column, sun azimuth, row of the horizon (share from the top), gain
uniform vec4 uPanoTint;    // colour it is multiplied by, and how far it is greyed first
uniform float uPanoW;
uniform vec4 uRoof;        // sine and cosine of the lens's lean, height of its centre in its own plane, its radius

uniform vec3 uLampAt;      // the light the Voyager carries: where it is, the way it faces, its colour times its strength
uniform vec3 uLampWay;
uniform vec3 uLampCol;
uniform vec4 uBody;        // the Voyager's own bulk, which hides some sky from what lies under it: middle, radius

const float PI = 3.14159265;

/** The carried light arriving at p from direction l: most the way it faces, a little to every side. */
vec3 lampAt(vec3 p, out vec3 l) {
  l = uLampAt - p;
  float d2 = dot(l, l);
  l /= sqrt(max(d2, 1e-4));
  return uLampCol * pow(max(0.5 + 0.5 * dot(-l, uLampWay), 0.0), 1.6) / (d2 + 0.05);
}
vec3 lampOn(vec3 p, vec3 n) { vec3 l; vec3 e = lampAt(p, l); return e * max(dot(n, l), 0.0); }
/** The share of the open light its bulk leaves to a face at p. */
float underBody(vec3 p, vec3 n) {
  vec3 c = uBody.xyz - p;
  float d2 = max(dot(c, c), 1e-3);
  return 1.0 - 0.85 * max(dot(n, c) / sqrt(d2) * 0.7 + 0.3, 0.0) * min(uBody.w * uBody.w / d2, 1.0);
}

float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec2 hash22(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }

float noise2(vec2 p) { return texture(uNoise2, p * 0.125).r; }
/** The same, for a pixel that covers that much of p. Only reads that name their own detail let the card skip a branch. */
float noiseAt(vec2 p, float width) { return textureLod(uNoise2, p * 0.125, log2(max(width * 0.125 * float(textureSize(uNoise2, 0).x), 1.0))).r; }
float fbm2(vec2 p) { return noise2(p) * 0.5 + noise2(p * 2.03 + 0.17) * 0.27 + noise2(p * 4.11 + 0.41) * 0.15 + noise2(p * 8.3 + 0.7) * 0.08; }

float hg(float mu, float g) { float g2 = g * g; return (1.0 - g2) / pow(max(1.0 + g2 - 2.0 * g * mu, 1e-4), 1.5); }

// Blend the two skies at the sampled level instead of rebuilding the whole panorama and its mipmaps each frame.
vec3 panoLight(sampler2D sky, vec2 uv, float lod) {
  vec3 s = textureLod(sky, uv, lod).rgb;
  float white = max(s.r, max(s.g, s.b));
  if (white > 0.66 && lod < 4.5) s = mix(s, textureLod(sky, uv, 4.5).rgb, smoothstep(0.66, 0.82, white));
  vec3 y = pow(s, vec3(2.2));
  return y / max(1.0 - y, 2e-3);
}

/** Radiance of the stored sky along d. The panorama is turned so its sun stands at the world's sun azimuth. */
vec3 panoAt(vec3 d, float lod) {
  float u = fract(uPanoInfo.x + (atan(d.z, d.x) - uPanoInfo.y) * 0.15915494);
  float el = asin(clamp(d.y, -1.0, 1.0));
  float v = clamp((1.5707963 - el) / 1.5707963 * uPanoInfo.z, 0.0, 0.999);
  vec2 uv = vec2(u, 1.0 - v);
  float k = uSkyMix.y > 0.0 ? uSkyMix.x : 0.0;
  vec3 c = vec3(0.0);
  if (k < 1.0) c = panoLight(uPano, uv, lod) * uPanoInfo.w;
  if (k > 0.0) c = mix(c, panoLight(uNextSky, uv, lod) * uSkyMix.y, k);
  return mix(c, vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), uPanoTint.w) * uPanoTint.rgb;
}

/** Integral of exp(-y/H) along a line from height y0 rising dy per metre, for t metres. */
float odLayer(float y0, float dy, float t, float H) {
  y0 = max(y0, 0.0);
  float a = dy / H;
  float e0 = exp(-y0 / H);
  float at = a * t;
  if (abs(at) < 1e-3) return e0 * t * (1.0 - 0.5 * at);
  return e0 * (1.0 - exp(-at)) / a;
}

/** Air is never one colour all round: warm toward what lights it, and cool on the other side. */
vec3 castOn(vec3 dir) { return mix(uAway, uToward, pow(max(0.5 + 0.5 * dot(dir, uCast.xyz), 0.0), uCast.w)); }

/**
 * Transmittance and in-scattered light along a straight segment of the low sea haze, scattered once: the light from
 * all round, sky above and sea below, and the sun's, thrown forward. The stored sky already holds the high air.
 */
void hazeSeg(vec3 a, vec3 dir, float t, out vec3 T, out vec3 I) {
  vec3 low = uB0 * odLayer(a.y, dir.y, t, uH0);
  vec3 veil = uB1 * t;
  T = exp(-low - veil);
  vec3 lit = uA0 * (0.5 * (uAmb + uGround) + uHazeSun * hg(dot(dir, uHazeDir), uG0) * 0.0796) + uGlow0;
  I = (low * lit + veil * uGlow1) / max(low + veil, vec3(1e-9)) * (1.0 - T) * castOn(dir);
}

/** The stored sky seen from a along dir, through the haze; or, under a veil, sinking into its colour at the horizon. */
vec3 skyThrough(vec3 col, vec3 a, vec3 dir) {
  if (uSkyRim > 0.0) {
    float f = clamp((uSkyRim - dir.y) / (uSkyRim + 0.01), 0.0, 1.0);
    return mix(col, mix(uGlow1, uGlow0, 0.35) * castOn(dir), f * f);
  }
  vec3 T, I;
  hazeSeg(a, dir, 6e4, T, I);
  return col * T + I;
}

vec3 hazeTo(vec3 col, vec3 from, vec3 to) {
  vec3 d = to - from;
  float t = length(d);
  if (t < 1e-3) return col;
  vec3 T, I;
  hazeSeg(from, d / t, t, T, I);
  return col * T + I;
}

/** A stored depth: whether nothing was drawn there, and as the z that the inverse projection takes. */
bool isOpen(float z) { return uReversed > 0.5 ? z <= 0.0 : z >= 1.0; }
float clipZ(float z) { return uReversed > 0.5 ? z : z * 2.0 - 1.0; }

/** 1 where the shadow map of the structure knows the place. */
float inShadowMap(vec3 p) {
  vec4 s = uShadowMat * vec4(p, 1.0);
  vec3 c = s.xyz / s.w;
  vec2 e = abs(c.xy - 0.5);
  return step(max(e.x, e.y), 0.5) * step(0.0, c.z) * step(c.z, 1.0);
}

/** Sun visibility from the shadow map of the structure. 1 outside it. */
float shadowVis(vec3 p) {
  vec4 s = uShadowMat * vec4(p, 1.0);
  vec3 c = s.xyz / s.w;
  if (c.x <= 0.0 || c.x >= 1.0 || c.y <= 0.0 || c.y >= 1.0 || isOpen(c.z)) return 1.0;
  vec2 f = c.xy / uShadowTexel - 0.5;
  vec2 i = floor(f);
  vec2 w = f - i;
  vec2 b = (i + 0.5) * uShadowTexel;
  float way = 1.0 - 2.0 * uReversed;
  float z = c.z * way - uShadowBias;
  float s00 = step(z, way * textureLod(uShadow, b, 0.0).r);
  float s10 = step(z, way * textureLod(uShadow, b + vec2(uShadowTexel, 0.0), 0.0).r);
  float s01 = step(z, way * textureLod(uShadow, b + vec2(0.0, uShadowTexel), 0.0).r);
  float s11 = step(z, way * textureLod(uShadow, b + vec2(uShadowTexel), 0.0).r);
  return mix(mix(s00, s10, w.x), mix(s01, s11, w.x), w.y);
}

/** How much of the sky seen from p about d the lens hides: none in the open, most of it deep under the glass. */
float roofCover(vec3 p, vec3 d) {
  vec3 N = vec3(0.0, uRoof.x, uRoof.y);
  float t = -dot(p, N) / dot(d, N);
  if (!(t > 0.0)) return 0.0;
  float e = uRoof.w - distance(p + d * t, vec3(0.0, uRoof.z * uRoof.y, -uRoof.z * uRoof.x));
  return 0.5 + atan(e, t) * 0.31831;
}

/** Light from the sky seen from p about d: under the lens what the dark green glass lets through, and the low sun
 * given back by the stone it reaches. */
vec3 skyAt(vec3 p, vec3 d) {
  return mix(uAmb, uAmb * vec3(0.06, 0.1, 0.07) + uSunCol * 0.05, roofCover(p, d));
}

/** Radiance arriving along dir. px is the angular size of a pixel. The sun's disc and aureole lie over the stored sky. */
vec3 skyRadiance(vec3 dir, float px, bool sunDisc) {
  float lod = clamp(log2(px * uPanoW * 0.15915494), 0.0, 8.0);
  vec3 col = panoAt(vec3(dir.x, max(dir.y, 0.0), dir.z), lod);
  // The bright end is eased, so the evening round the sun keeps its colour.
  float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
  float over = max(l - 0.45, 0.0);
  col *= (min(l, 0.45) + over / (1.0 + over * 0.9)) / max(l, 1e-4);
  float mu = dot(dir, uSunDir);
  float ang = acos(clamp(mu, -1.0, 1.0));
  float r = uSunSize;
  float above = smoothstep(-0.01, 0.01, dir.y);
  col += uSunCol * (exp(-ang / 0.035) * 0.35 + exp(-ang / 0.2) * 0.06) * uSunDraw * above;
  if (sunDisc && uSunDraw > 0.5) {
    float limb = 1.0 - 0.6 * (1.0 - sqrt(max(1.0 - (ang / r) * (ang / r), 0.0)));
    col += uSunCol * uSunDisc * (1.0 - smoothstep(r - px, r + px, ang)) * limb * above;
  }
  return col;
}
#endif
`,ua=2;function da(...e){for(let t of e)t.traverse(e=>e.layers.isEnabled(0)&&e.layers.enable(ua))}function eo(e){return e.layers.set(ua),e}var to=64,B=5.2,no=class{world=new un(to,{type:P,generateMipmaps:!0,minFilter:T,magFilter:v});eye=new sn(.3,6e4,this.world);shade=new L(512,512,{type:P,format:n,minFilter:lr,magFilter:lr});shadeCam=new j(-5.2,B,B,-5.2,0,2*B);shadeScene=new x;side=-1;shadeMatrix=new F;constructor(e){this.eye.layers.set(ua),this.shadeScene.add(e),this.shadeScene.matrixWorldAutoUpdate=!1}get picture(){return this.world.texture}get shadow(){return this.shade.texture}draw(e,t,n,r,i,a){let{eye:o,shadeCam:s}=this;o.coordinateSystem!==e.coordinateSystem&&(o.coordinateSystem=e.coordinateSystem,o.updateCoordinateSystem()),o.position.copy(n),o.updateMatrixWorld();let c=e.getRenderTarget(),l=e.autoClear;e.autoClear=!0;let u={uPxPerRad:to/2,uFloorOn:0,uSunDraw:0,uReflect:0,uPlane:0},d=a?Object.keys(u).map(e=>[a[e],a[e].value]):[];if(a)for(let[e,t]of Object.entries(u))a[e].value=t;for(let n=this.side<0?6:i;n>0;n--)this.side=(this.side+1)%6,e.setRenderTarget(this.world,this.side),e.render(t,o.children[this.side]);for(let[e,t]of d)e.value=t;s.position.copy(n).addScaledVector(r,B),s.lookAt(n),s.updateMatrixWorld(),e.setRenderTarget(this.shade),e.render(this.shadeScene,s),this.shadeMatrix.multiplyMatrices(s.projectionMatrix,s.matrixWorldInverse),e.setRenderTarget(c),e.autoClear=l}};function ro(e){let t=new M(new R(4e4,4e4).rotateX(-Math.PI/2),new f({uniforms:{...e},vertexShader:`varying vec3 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,fragmentShader:`
        ${z}
        varying vec3 vP;
        void main() {
          vec3 d = normalize(vP - cameraPosition);
          vec3 r = normalize(vec3(d.x, abs(d.y) + 0.08, d.z));
          float roof = roofCover(vP, r);
          vec3 above = panoAt(r, 4.0) * mix(vec3(1.0), vec3(0.03, 0.06, 0.045), roof);
          float F = 0.03 + 0.97 * pow(max(1.0 - abs(d.y), 0.0), 4.0);
          vec3 glitter = uSunCol * pow(max(dot(r, uSunDir), 0.0), 40.0) * 2.0 * shadowVis(vP + uSunDir * 3.0);
          vec3 body = skyAt(vP, vec3(0.0, 1.0, 0.0)) * vec3(0.010, 0.022, 0.020);
          gl_FragColor = vec4(hazeTo((above + glitter) * F + body, cameraPosition, vP), 1.0);
        }`}));return eo(t),t.frustumCulled=!1,t}var io=()=>{},ao=[],V=[];async function oo(e,t,n,r){let i=await fetch(t);if(!i.ok)throw Error(`${i.status} for ${t}`);let a=await createImageBitmap(await i.blob(),{imageOrientation:n?`flipY`:`none`,premultiplyAlpha:`none`,colorSpaceConversion:`none`});return e.dispose(),e.image=a,e.needsUpdate=!0,r(e),e}function so(e,t={},n=io){let r=new de;if(r.flipY=!1,r.minFilter=T,r.anisotropy=t.anisotropy??1,t.repeat&&(r.wrapS=N),t.repeat===`both`&&(r.wrapT=N),t.srgb&&(r.colorSpace=b),t.blank!==void 0){let e=new OffscreenCanvas(1,1),n=e.getContext(`2d`);n.fillStyle=`rgb(${t.blank} ${t.blank} ${t.blank})`,n.fillRect(0,0,1,1),r.image=e,r.needsUpdate=!0}let i=()=>oo(r,e,t.flipY??!1,n);if(t.late&&V)return{texture:r,come:new Promise((e,t)=>V.push(()=>i().then(e,t)))};let a=i();return ao.push(a),{texture:r,come:a}}function co(e){return io=e}async function lo(){for(;ao.length;){let e=ao;ao=[],await Promise.all(e)}}var uo=new Map;function es(e,t){uo.set(e,t)}function ts(){let e=[...uo].map(([e,t])=>({thing:e,material:t,own:e.material}));return uo.clear(),t=>e.forEach(e=>e.thing.material=t?e.material:e.own)}var ns=null;function rs(){let e=V??[];return V=null,ns??=(async()=>{for(let t of e)await t()})()}var H=256,is=220;function as(e){let t=7,n=()=>(t=t*16807%0x7fffffff)/0x7fffffff,r=new Float32Array(H*H),i=new Float32Array(H*H),a=(e,t,n)=>Float32Array.from({length:H},(r,i)=>n(2*Math.PI*e*i/H+t));for(let e=0;e<is;e++){let e=3*14**n(),t=((n()+n()+n())/1.5-1)*1.5,o=Math.round(e*Math.cos(t)),s=Math.round(e*Math.sin(t)),c=Math.hypot(o,s);if(c===0)continue;let l=n()*2*Math.PI,u=a(o,l,Math.cos),d=a(o,l,Math.sin),f=a(s,0,Math.cos),p=a(s,0,Math.sin);for(let e=0;e<H;e++)for(let t=0;t<H;t++){let n=u[t]*f[e]-d[t]*p[e];r[e*H+t]+=n*o/c,i[e*H+t]+=n*s/c}}let o=Math.sqrt(r.reduce((e,t,n)=>e+t*t+i[n]*i[n],0)/r.length),s=new Uint16Array(H*H*4);r.forEach((e,t)=>{let n=e/o,r=i[t]/o;s.set([n,r,n*n+r*r,1].map(ri.toHalfFloat),t*4)});let c=new dr(s,H,H,u,P);return c.wrapS=c.wrapT=N,c.magFilter=v,c.minFilter=T,c.generateMipmaps=!0,c.anisotropy=e,c.needsUpdate=!0,c}var U=`
uniform float uReflect;
uniform float uPlane;
uniform float uGrid;
uniform float uInset;
varying vec3 vP;
varying vec3 vN;
varying vec3 vMirror;
varying vec3 vOwn;
varying vec2 vUv;
#ifdef TILED
attribute vec2 aTile;
#endif
#ifdef SLAT
attribute vec3 aSlat;
varying vec3 vSlat;
varying vec3 vFace;
#endif
#ifdef WORN
attribute vec2 uv1;
varying vec2 vWear;
#endif
void main() {
  mat4 m = modelMatrix;
  vOwn = position;
#ifdef USE_INSTANCING
  m = m * instanceMatrix;
  vOwn = (instanceMatrix * vec4(position, 1.0)).xyz;
#endif
  vec4 w = m * vec4(position, 1.0);
  vMirror = w.xyz;
  vP = w.xyz;
  vN = normalize(mat3(m) * normal);
  if (uReflect > 0.5) { vP.y = 2.0 * uPlane - vP.y; vN.y = -vN.y; }
  vUv = uv;
#ifdef TILED
  vec2 b = vec2(uv.x, 1.0 - uv.y) * (1.0 - 2.0 * uInset) + uInset + aTile;
  vUv = vec2(b.x, uGrid - b.y) / uGrid;
#endif
#ifdef SLAT
  vSlat = aSlat;
  vFace = normal;
#endif
#ifdef WORN
  vWear = vec2(uv1.x, 1.0 - uv1.y);  // glTF counts v from the top
#endif
  gl_Position = projectionMatrix * viewMatrix * w;
}
`,W=`
uniform float uReflect;
uniform float uPlane;
varying vec3 vP;
varying vec3 vN;
varying vec3 vMirror;
varying vec2 vUv;
vec3 airPath(vec3 col, vec3 p) {
  if (uReflect < 0.5) return hazeTo(col, cameraPosition, p);
  float s = (cameraPosition.y - uPlane) / max(cameraPosition.y - vMirror.y, 1e-3);
  vec3 w = cameraPosition + (vMirror - cameraPosition) * s;
  return hazeTo(col, w, p);
}
vec3 eyeTo() { return normalize((uReflect > 0.5 ? vMirror : vP) - cameraPosition); }
`,os=`
uniform sampler2D uFloor;
uniform sampler2D uFloorTall;
uniform mat4 uFloorVP;
uniform float uFloorOn;
/** What a wet floor gives back along r: its own mirror, read for things far off, sharp in standing water (soft 0) and
 * smeared up and down in a thin film (soft 1). */
vec3 floorMirror(vec3 p, vec3 r, float soft) {
  vec3 x = r * 120.0;
  vec4 c = uFloorVP * vec4(p.x + x.x, p.y - x.y, p.z + x.z, 1.0);
  vec2 uv = clamp(c.xy / max(c.w, 1e-3) * 0.5 + 0.5, 0.002, 0.998);
  return mix(textureLod(uFloor, uv, 0.0).rgb, textureLod(uFloorTall, uv, 0.0).rgb, soft);
}
/** held: 1 where the stone is worn hollow and always holds water. */
vec3 wetFloor(vec3 col, vec3 p, vec3 v, float held) {
  // Each slab has settled its own way, and the film on it lies in slow swells; the low places hold clear water.
  float own = fract(sin(floor(p.y * 64.0) * 12.9898) * 43758.5453);
  float px = length(fwidth(p.xz));
  float pool = noise2(p.xz * 0.11 + own * 0.6) * 0.7 + noise2(p.zx * 0.43) * 0.3;
  float edge = 0.012 + fwidth(pool);
  pool = max(smoothstep(0.55 - edge, 0.55 + edge, pool), held);
  vec2 lap = (vec2(noise2(p.xz * 0.9), noise2(p.zx * 0.9 + 5.3)) - 0.5) * 0.032 + (vec2(noise2(p.xz * 3.7), noise2(p.zx * 3.7 + 2.7)) - 0.5) * 0.017 * (1.0 - smoothstep(0.1, 0.4, px));
  vec2 tilt = (vec2(own, fract(own * 7.3)) - 0.5) * 0.022;
  vec3 away = normalize(vec3(v.x, 0.0, v.z));
  // Seen this low, a slope bends what it mirrors up and down far more than sideways.
  lap = mix(away.xz * dot(away.xz, lap), lap, 0.35);
  vec3 w = normalize(vec3(0.0, 1.0, 0.0) + vec3(tilt.x, 0.0, tilt.y) + vec3(lap.x, 0.0, lap.y) * (1.0 - 0.9 * pool));
  vec3 seen = vec3(0.0);
  float wsum = 0.0;
  for (int i = 0; i < 5; i++) {
    float t = (float(i) - 2.0) * 0.8;
    float g = exp(-0.35 * t * t);
    vec3 r = reflect(-v, normalize(w + away * t * 0.028 * (1.0 - pool)));
    seen += floorMirror(p, vec3(r.x, abs(r.y), r.z), 1.0 - pool) * g;
    wsum += g;
  }
  float wF = mix(0.2, 0.06, pool) + mix(0.6, 0.94, pool) * pow(1.0 - clamp(dot(w, v), 0.0, 1.0), mix(3.0, 4.0, pool));
  vec3 open = mix(skyAt(p, vec3(0.0, 1.0, 0.0)), seen / wsum, uFloorOn);
  return mix(col * mix(0.75, 0.45, pool), open, wF);
}
`,ss=`
${z}
${W}
#ifdef BAKED
uniform sampler2D uLight;
uniform sampler2D uRisen;
uniform float uRise;
uniform float uBake;
uniform float uBaked;
#endif
#ifdef TILED
uniform vec3 uRim;    // height of the rim's centre in its own frame, its middle radius, metres from joint to joint
uniform vec2 uFall;   // which way rain runs in the ring's own frame, as it has lain all these years: down it, to its north face
#endif
uniform vec3 uAlbedo;
uniform float uSheen;
uniform vec3 uEmit;
uniform float uGrain;
uniform vec3 uAbsorb;
varying vec3 vOwn;
void main() {
  vec3 p = vP;
  if (uReflect > 0.5 && p.y < uPlane - 0.05) discard;
  vec3 n = normalize(vN);
  if (!gl_FrontFacing) n = -n;
  vec3 v = -eyeTo();
  float vis = 1.0;
#ifdef BAKED
  if (uBaked < 1.0 || uSheen > 0.0)
#endif
  {
    vec3 s1 = cross(uSunDir, vec3(0.0, 1.0, 0.0)) * 0.8;
    vec3 s2 = cross(uSunDir, s1);
    vec3 ps = p + n * 2.0;
    vis = 0.25 * (shadowVis(ps + s1 + s2) + shadowVis(ps + s1 - s2) + shadowVis(ps - s1 + s2) + shadowVis(ps - s1 - s2));
  }
  vec3 sky = mix(uGround, skyAt(p, normalize(vec3(n.x, max(n.y, 0.0) + 0.5, n.z))), n.y * 0.5 + 0.5) * (0.55 + 0.45 * smoothstep(-2.0, 40.0, p.y));
  // Weathered stone: blotches, and stains run down by the rain.
  vec3 an = abs(cross(dFdx(vOwn), dFdy(vOwn)));
#ifdef TILED
  // Round the rim the marks follow its curve. Rain runs out of every joint and down the face below it, the way the
  // ring lies: along the rim on its flanks, aslant toward the north edge near the crown.
  vec2 rc = vec2(vOwn.x, vOwn.y - uRim.x);
  float th = atan(rc.x, rc.y);
  bool side = an.z > 0.6 * length(an);
  vec2 q = vec2(th * uRim.y, side ? length(rc) : vOwn.z);
  float along = uFall.x * sin(th);
  float run = along > 0.0 ? mod(q.x, uRim.z) : uRim.z - mod(q.x, uRim.z);
  float from = q.y - run * (side ? -uFall.x * cos(th) : -uFall.y) / max(abs(along), 0.22);
  float joint = floor(q.x / uRim.z) + (along > 0.0 ? 0.0 : 1.0);
  float reach = 12.0 + 90.0 * pow(noise2(vec2(from * 0.09, joint * 7.3)), 2.0);
  float thread = 0.45 + 0.55 * smoothstep(0.3, 0.75, noise2(vec2(from * 0.38, joint * 3.1)));
  float rain = exp(-run / reach) * thread * (side ? 0.7 : smoothstep(uRim.y + 15.0, uRim.y + 35.0, length(rc))) * (0.35 + 0.65 * hash12(vec2(joint, 4.7)));
  float streak = 0.5;
#else
  vec2 q = an.x > an.y && an.x > an.z ? vOwn.zy : an.z > an.y ? vOwn.xy : vOwn.xz;
  float rain = 0.0;
  float streak = fbm2(vec2(q.x * 0.6, q.y * 0.05));
#endif
  float st = fbm2(q * 0.11) * 0.3 + smoothstep(0.36, 0.64, fbm2(q * 0.017)) * 0.3 + streak * 0.4;
  vec3 albedo = uAlbedo * mix(vec3(1.0), mix(0.38, 1.35, st) * mix(vec3(1.0), vec3(0.36, 0.33, 0.28), rain), uGrain);
  vec3 e = uSunCol * max(dot(n, uSunDir), 0.0) * vis + sky;
#ifdef BAKED
  vec3 t = texture(uLight, vUv).rgb;
  vec3 up = texture(uRisen, vUv).rgb;
  e = mix(e, mix(t * t, up * up, uRise) * 3.0 * uBake, uBaked);
#endif
  e = e * underBody(p, n) + lampOn(p, n);
  // Under the sea the light has come down through the water.
  e *= exp(-(uAbsorb * 4.0 + 0.8) * max(-p.y, 0.0));
  vec3 col = albedo * e;
  if (uSheen > 0.0) {
    col += uSunCol * pow(max(dot(n, normalize(v + uSunDir)), 0.0), 60.0) * uSheen * vis;
    vec3 r = reflect(-v, n);
    float F = (0.03 + 0.97 * pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 5.0)) * uSheen;
    col += F * panoAt(vec3(r.x, abs(r.y), r.z), 3.0) * (1.0 - 0.92 * roofCover(p, r));
  }
  float edge = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 4.0);
  col += edge * (0.09 * uAmb + uSunCol * vis * 0.24 * max(dot(n, uSunDir), 0.0)) + uEmit;
  gl_FragColor = vec4(airPath(col, p), 1.0);
}
`;function cs(e,t){let n=t.bake?.tiled;return new f({defines:{...t.bake?{BAKED:1}:{},...n?{TILED:1}:{}},uniforms:{...e,uLight:{value:t.bake?.map??null},uRisen:{value:t.bake?.risen??null},uRim:{value:new E(n?.centre,n?.radius,n?.joint)},uFall:{value:new w(Math.cos(n?.lean??0),Math.sin(n?.lean??0))},uAlbedo:{value:new A(...t.albedo)},uSheen:{value:t.sheen??0},uEmit:{value:new A(...t.emit??[0,0,0])},uGrain:{value:t.grain??0},uGrid:{value:n?.grid??1},uInset:{value:n?.inset??0}},vertexShader:U,fragmentShader:ss})}var ls=`
varying vec2 vUv;
float hashS(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noiseS(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hashS(i), hashS(i + vec2(1, 0)), f.x), mix(hashS(i + vec2(0, 1)), hashS(i + vec2(1, 1)), f.x), f.y); }
float fbmS(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * noiseS(p); p *= 2.03; a *= 0.5; } return s; }
void main() {
  vec2 sq = (vUv - 0.5) * float(5);
  // The river runs over the quay, with a fainter arm across the middle of the lens.
  float bend = dot(sq, vec2(0.62, 0.78));
  float across = bend < 0.17 ? bend + 0.03 : bend - 0.35;
  float alongR = dot(sq, vec2(0.78, -0.62));
  float river = exp(-across * across / 0.008) * (bend < 0.17 ? 0.75 : 1.0);
  float dust = fbmS(sq * 5.0 + 11.0);
  float lanes = smoothstep(0.48, 0.72, fbmS(vec2(alongR * 5.0, across * 26.0) + 4.0));
  // Its golden heart stands over the harbour, aslant to the river: stars packed too close to tell apart.
  float aslant = across + 0.3 * (alongR - 0.06);
  float core = bend < 0.17 ? exp(-aslant * aslant / 0.0011 - (alongR - 0.06) * (alongR - 0.06) / 0.045) : 0.35 * pow(river, 5.0);
  float heart = core * smoothstep(0.2, 0.75, dust) * (0.25 + smoothstep(0.35, 0.7, fbmS(sq * 26.0 + 3.0)));
  float open = 1.0 - 0.8 * lanes;
  gl_FragColor = sqrt(vec4(river * (0.06 + smoothstep(0.36, 0.72, dust)) * open, heart * open, 0.2 * river + 0.9 * heart + 0.35 * river * river * dust * (1.0 - 0.7 * lanes), river));
}
`,us=`
${z}
${W}
uniform float uCy;
uniform float uRin;
uniform float uGlow;
uniform float uRise;
uniform mat3 uRingInv;
uniform sampler2D uDust;
varying vec3 vSlat;
varying vec3 vFace;
float hashS(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
/** Share of a pixel, weighed as a tent and w wide, that a line from a to b fills when the pixel stands at d. */
float under(float x) { x = clamp(x, -1.0, 1.0); return x < 0.0 ? 0.5 * (1.0 + x) * (1.0 + x) : 1.0 - 0.5 * (1.0 - x) * (1.0 - x); }
float covered(float a, float b, float d, float w) { return under((b - d) / w) - under((a - d) / w); }
void main() {
  vec3 p = vP;
  if (uReflect > 0.5 && p.y < uPlane - 0.05) discard;
  vec3 v = eyeTo();
  vec3 n = normalize(vN);
  // Into the ring's own frame, where the lens is the plane z = 0.
  vec3 vr = uRingInv * v;
  vec3 pr = uRingInv * (uReflect > 0.5 ? vMirror : vP);
  vec3 sr = uRingInv * uSunDir;
  float ang = vSlat.x, seed = vSlat.y, len = vSlat.z;
  float ey = min(vUv.y, 1.0 - vUv.y) * 32.0;
  float frame = 1.0 - smoothstep(1.5, 1.6 + fwidth(ey), ey);
  vec2 sd0 = vr.xy / max(abs(vr.z), 0.08);
  vec2 jog = vec2((seed - 0.5) * 0.03, ang * 2.6);
  vec2 lp = vec2(pr.x, pr.y - uCy) / uRin;
  vec2 sq = lp * 0.55 + sd0 * 0.2 + jog * 0.25;
  vec3 field = vec3(0.004, 0.009, 0.0075);
  vec4 dust = texture(uDust, sq / float(5) + 0.5);
  dust *= dust;
  field += vec3(0.02, 0.02, 0.015) * dust.x + vec3(0.13, 0.076, 0.03) * dust.y;
  float through = smoothstep(0.04, 0.3, abs(vr.z));  // at a slant the glass shows more of the sky than of the stars
  for (int i = 0; i < (uReflect > 0.5 ? 1 : 4); i++) {  // the sea gives back only the brightest
    float fi = float(i);
    float sc = 80.0 * pow(2.15, fi);
    vec2 g = (sd0 + jog * (1.0 + 0.35 * (3.0 - fi))) * sc;
    float px = max(length(fwidth(g)), 1e-4);
    float own = i == 0 ? 0.24 : 0.18;
    float rad = max(own, px * 1.15);
    float dens = (0.024 + dust.z) * (i == 0 ? 0.25 : 0.8);
    float bright = i == 0 ? 14.0 : i == 1 ? 3.6 : i == 2 ? 2.0 : 1.2;
    // A star is never finer than a pixel, and where that is as wide as their spacing they are one even light.
    float apart = 1.0 - smoothstep(0.6, 0.85, rad);
    field += vec3(0.9, 0.86, 0.78) * dens * bright * own * own * (i == 0 ? 0.5 : 0.25) * (1.0 - apart);
    if (apart <= 0.0) continue;
    for (int k = 0; k < 4; k++) {
      vec2 c = floor(g - 0.5) + vec2(k & 1, k >> 1);
      float there = hashS(c + fi * 17.0);
      if (there < 1.0 - dens) continue;
      vec2 o = vec2(hashS(c + 3.1), hashS(c + 5.7)) - 0.5;
      float star = pow(hashS(c + 7.0 + fi), i == 0 ? 2.0 : 5.0) * (1.0 - smoothstep(0.0, rad, length(g - c - 0.5 - o * 0.5))) * pow(own / rad, 1.4);
      field += mix(vec3(1.0, 0.80, 0.55), vec3(0.8, 0.92, 1.0), hashS(c + 9.3) * (1.0 - 0.7 * dust.w)) * star * bright * apart * through;
    }
  }
  vec3 sunC = uSunCol * 0.18;
  // The sun behind the glass: a deep green, brightest toward the sun, a little more or less per blade.
  float c = max(dot(v, uSunDir), 0.0);
  float broad = pow(c, 8.0), tight = pow(c, 24.0);
  float pass = (0.7 + 0.6 * seed) * (1.0 - 4.0 * abs(ang));
  vec3 glow = (vec3(0.004, 0.014, 0.009) * (0.1 + 1.3 * broad) + vec3(0.016, 0.097, 0.107) * tight) * pass;
  // The sun on the near side of the glass lights its underside: a green sheen from the blade's body.
  float under = max(dot(n * sign(dot(n, -v)), uSunDir), 0.0);
  glow += vec3(0.003, 0.008, 0.006) * under * (0.6 + 0.4 * seed);
  // The lit lip of the frame along each blade's lower edge: a thin green line on its face, and the whole of the edge
  // itself, 0.4 m deep, which at a slant is what draws the plane. Where the edge is finer than a pixel the card would
  // catch it here and there, a row of dashes: there the face draws it, as wide as it looks, and its neighbour above
  // the half of it that falls on that side.
  float d0 = vUv.y * 32.0;
  float pw = max(fwidth(d0), 1e-3) * 0.8;
  // Face or edge is the blade's own, however far it is turned.
  float side = step(abs(vFace.z), 0.5);
  float deep = 0.4 * max(dot(vr, vec3(0.0, cos(ang), sin(ang))), 0.0) / max(abs(dot(vr, vec3(0.0, -sin(ang), cos(ang)))), 0.04);
  float edgeW = max(fwidth(vUv.y), 1e-4);
  float drawn = smoothstep(0.8, 1.6, side > 0.5 ? 1.0 / edgeW : deep / pw);
  float wide = deep * (1.0 - drawn);
  float lip = side > 0.5
    ? mix(covered(-1.0, 1.0, 0.0, max(1.0 / 0.6, edgeW)), 1.0, drawn) * step(vFace.y, -0.5)
    : covered(-wide, 0.5, d0, pw) + covered(32.0 - wide, 32.5, d0, pw);
  // A blade at a wrong angle throws the sun back as one glint: a spot as tall as the blade, dying away along it.
  float ca = cos(ang * 9.0), sa = sin(ang * 9.0);
  vec3 s1 = vec3(sr.x, sr.y * ca - sr.z * sa, sr.y * sa + sr.z * ca);
  float cb = cos((seed - 0.5) * 2.2), sb = sin((seed - 0.5) * 2.2);
  vec3 s2 = vec3(s1.x * cb + s1.z * sb, s1.y, -s1.x * sb + s1.z * cb);
  float spec = pow(max(dot(vr, s2), 0.0), 220.0);
  float along = abs(vUv.x - (0.12 + 0.76 * fract(seed * 7.13))) * len;
  float across2 = (vUv.y - 0.5) * 32.0;
  float spot = exp(-(along * along) / (700.0 + 900.0 * seed) - across2 * across2 / 9.0);
  float flash = spec * (1.6 * spot + 0.12 * exp(-along / 45.0));
  vec3 col = (field + glow) * uGlow + mix(sunC, vec3(dot(sunC, vec3(0.33))), 0.45) * flash * 2.8;
  // Amber transmitted along a fractured edge when the sun shines into the tear.
  col += uSunCol * pow(c, 150.0) * (0.18 + 0.52 * seed) * (0.2 + 0.8 * pass);
  // The faces give back a little of the sky: the lens stays the darkest thing against it.
  vec3 rr = reflect(v, n);
  float F = pow(max(1.0 - abs(dot(n, v)), 0.0), 5.0) * 0.75 * (0.3 + seed) + 0.023 + 0.039 * smoothstep(0.02, 0.075, abs(ang));
  // From below they face the sea, which gives the sky back only at a slant. Seen face on, the
  // clouds by the sun are held down, or their blur would lie on the stars as fog.
  vec3 back = min(panoAt(vec3(rr.x, abs(rr.y), rr.z), 4.0), vec3(mix(1.4, 12.0, smoothstep(0.03, 0.1, F)))) * (rr.y < 0.0 ? 0.05 + 0.95 * pow(max(1.0 + rr.y, 0.0), 2.5) : 1.0);
  col = mix(col, mix(back, vec3(dot(back, vec3(0.2126, 0.7152, 0.0722))), 0.65) * vec3(0.78, 0.89, 1.0), min(F, 1.0));
  col = mix(col, vec3(0.004) * uAmb, side > 0.5 ? 1.0 : frame);
  // As the lens rights itself its separated markings register as a single
  // astronomical dial. The moving band follows the actual turn of the glass.
  if (uRise > 0.0) {
    float radius = length(lp);
    float radial = abs(fract(radius * 6.0 + 0.5) - 0.5);
    float arc = 1.0 - smoothstep(0.003, 0.009 + 5.0 * fwidth(radius), radial);
    float meridian = atan(lp.y, lp.x);
    float bearing = abs(fract(meridian * 5.729578 + 0.5) - 0.5) * radius;
    float hair = 1.0 - smoothstep(0.002, 0.006 + 2.0 * fwidth(radius), bearing);
    float passed = smoothstep(radius, radius + 0.11, uRise * 1.12);
    float front = exp(-48.0 * abs(radius - uRise * 1.12));
    col += vec3(0.21, 1.25, 1.02) * (passed * (arc * 0.7 + hair * 0.18) + front) * uRise;
  }
  // In the sea the chop scatters lines this thin.
  lip *= mix(1.0, 0.15, uReflect);
  col += vec3(0.083, 0.27, 0.245) * uGlow * lip * (1.0 + pow(c, 8.0));
  gl_FragColor = vec4(airPath(col, p), 1.0);
}
`;function ds(e,t,n,r,i){return new f({defines:{SLAT:1},uniforms:{...e,uCy:{value:t},uRin:{value:n},uRingInv:{value:r},uGlow:i,uGrid:{value:1},uInset:{value:0}},vertexShader:U,fragmentShader:us})}var ec=`
${z}
${W}
uniform vec3 uLamp;
varying vec3 vSlat;
void main() {
  vec3 p = vP;
  if (uReflect > 0.5 && p.y < uPlane - 0.05) discard;
  float r = length(vUv - 0.5) * 2.0;
  vec3 dark = vec3(0.02, 0.022, 0.02) * uAmb + uAmb * 0.05 * pow(r, 3.0);
  vec3 col = mix(dark, uLamp * (1.0 - 0.5 * r * r), vSlat.x);
  gl_FragColor = vec4(airPath(col, p), 1.0);
}
`;function tc(e,t){return new f({defines:{SLAT:1},uniforms:{...e,uLamp:{value:t},uGrid:{value:1},uInset:{value:0}},vertexShader:U,fragmentShader:ec})}var nc=`
uniform float uReflect;
uniform float uPlane;
uniform float uPxPerRad;
uniform float uSize;
uniform float uGrow;
attribute float lit;
varying vec3 vP;
varying vec3 vMirror;
varying float vPower;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vMirror = w.xyz;
  vP = w.xyz;
  if (uReflect > 0.5) vP.y = 2.0 * uPlane - vP.y;
  vec4 v = viewMatrix * w;
  float dist = max(-v.z, 1.0);
  float px = uSize * (1.0 + uGrow * smoothstep(60.0, 300.0, dist)) / dist * uPxPerRad;
  float shown = max(px, 2.5);
  vPower = lit * (px * px) / (shown * shown);
  gl_PointSize = shown;
  gl_Position = projectionMatrix * v;
  if (uReflect > 0.5 && vP.y < uPlane) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`,rc=`
${z}
uniform float uReflect;
uniform float uPlane;
uniform vec3 uLamp;
varying vec3 vP;
varying vec3 vMirror;
varying float vPower;
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(c, c);
  if (r2 > 1.0) discard;
  vec3 col = uLamp * vPower * (exp(-r2 * 3.0) - 0.05) * 2.0;  // nothing left at the rim, or it shows as a disc
  vec3 T, I;
  vec3 from = cameraPosition;
  if (uReflect > 0.5) {
    float s = (cameraPosition.y - uPlane) / max(cameraPosition.y - vMirror.y, 1e-3);
    from = cameraPosition + (vMirror - cameraPosition) * s;
  }
  vec3 d = vP - from;
  float t = length(d);
  hazeSeg(from, d / max(t, 1e-3), t, T, I);
  gl_FragColor = vec4(col * T, 1.0);
}
`;function ic(e,t,n,r,i){let a=new k;a.setAttribute(`position`,new d(t,3)),a.setAttribute(`lit`,new d(i??Array(t.length/3).fill(1),1));let o=new ti(a,new f({uniforms:{...e,uSize:{value:n},uGrow:{value:0},uLamp:{value:r}},vertexShader:nc,fragmentShader:rc,transparent:!0,blending:2,depthWrite:!1}));return o.frustumCulled=!1,o.renderOrder=30,o}var ac=e=>e*e*(3-2*e);function oc(e){return()=>{e|=0,e=e+0x6d2b79f5|0;let t=Math.imul(e^e>>>15,1|e);return(((t=t+Math.imul(t^t>>>7,61|t)^t)^t>>>14)>>>0)/4294967296}}function sc(e=256,t=8){let n=oc(11),r=[0,1,2,3].map(()=>{let e=new Float32Array(t*t);for(let t=0;t<e.length;t++)e[t]=n();return e}),i=new Uint8Array(e*e*4);for(let n=0;n<e;n++)for(let a=0;a<e;a++){let o=a/e*t,s=n/e*t,c=Math.floor(o),l=Math.floor(s),u=ac(o-c),d=ac(s-l);for(let o=0;o<4;o++){let s=r[o],f=(e,n)=>s[n%t*t+e%t|0],p=f(c,l)+(f(c+1,l)-f(c,l))*u,m=f(c,l+1)+(f(c+1,l+1)-f(c,l+1))*u;i[(n*e+a)*4+o]=Math.round((p+(m-p)*d)*255)}}let a=new dr(i,e,e,u,_);return a.wrapS=a.wrapT=N,a.magFilter=a.minFilter=v,a.needsUpdate=!0,a}var cc=`
precision highp float;
uniform sampler2D uPrev;
uniform vec2 uShift;      // texels the grid moved since the last step
uniform float uCourant;   // (c dt / dx)^2
uniform float uTexel;
uniform vec2 uOrigin;     // world xz at the grid centre, after the move
uniform float uSize;
uniform vec4 uHull;       // x, z now; heading; half length
uniform vec4 uHullPrev;
uniform float uHullWidth;
uniform float uDepth;
uniform vec4 uDrop;       // x, z, radius, amount this step
varying vec2 vUv;

float footprint(vec2 p, vec4 h) {
  vec2 d = p - h.xy;
  vec2 f = vec2(cos(h.z), sin(h.z));
  float along = dot(d, f);
  float across = dot(d, vec2(-f.y, f.x));
  float a = along / h.w;
  float b = across / uHullWidth;
  return exp(-(a * a + b * b) * 2.0);
}

void main() {
  vec2 uv = vUv + uShift * uTexel;
  vec4 s = texture(uPrev, uv);
  float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
  float h = s.r * inside;
  float hp = s.g * inside;
  float l = texture(uPrev, uv - vec2(uTexel, 0.0)).r;
  float r = texture(uPrev, uv + vec2(uTexel, 0.0)).r;
  float d = texture(uPrev, uv - vec2(0.0, uTexel)).r;
  float u = texture(uPrev, uv + vec2(0.0, uTexel)).r;
  float hn = 2.0 * h - hp + uCourant * (l + r + d + u - 4.0 * h);
  // Lose energy slowly, and fast near the edge so nothing comes back from it.
  vec2 e = min(vUv, 1.0 - vUv);
  float edge = smoothstep(0.0, 0.12, min(e.x, e.y));
  hn *= mix(0.94, 0.9985, edge);
  vec2 p = uOrigin + (vUv - 0.5) * uSize;
  hn += uDepth * (footprint(p, uHullPrev) - footprint(p, uHull));
  vec2 dd = p - uDrop.xy;
  hn -= uDrop.w * exp(-dot(dd, dd) / (uDrop.z * uDrop.z));
  gl_FragColor = vec4(hn, h, 0.0, 1.0);
}
`,lc=class{cells;size;origin=new w;targets;material;scene=new x;camera=new j(-1,1,1,-1,0,1);cell;accumulator=0;prevHull=new C;hasPrev=!1;drops=[];step=1/60;constructor(e,t,n=8){this.cells=e,this.size=t,this.cell=t/e;let r=()=>new L(e,e,{type:P,format:u,minFilter:v,magFilter:v,depthBuffer:!1});this.targets=[r(),r()];for(let e of this.targets)e.texture.generateMipmaps=!1;this.material=new f({uniforms:{uPrev:{value:null},uShift:{value:new w},uCourant:{value:(n*this.step/this.cell)**2},uTexel:{value:1/e},uOrigin:{value:this.origin},uSize:{value:t},uHull:{value:new C},uHullPrev:{value:new C},uHullWidth:{value:.8},uDepth:{value:.1},uDrop:{value:new C}},vertexShader:`varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,fragmentShader:cc,depthTest:!1,depthWrite:!1});let i=new M(new R(2,2),this.material);i.frustumCulled=!1,this.scene.add(i)}get texture(){return this.targets[0].texture}drop(e,t,n,r){this.drops.push({x:e,z:t,r:n,amount:r})}update(e,t,n,r,i,a,o){this.accumulator=Math.min(this.accumulator+t,this.step*4);let s=this.material.uniforms;for(;this.accumulator>=this.step;){this.accumulator-=this.step;let t=Math.round(n/this.cell)*this.cell,c=Math.round(r/this.cell)*this.cell,l=s.uShift.value;l.set((t-this.origin.x)/this.cell,(c-this.origin.y)/this.cell),(Math.abs(l.x)>this.cells/2||Math.abs(l.y)>this.cells/2)&&l.set(this.cells,this.cells),this.origin.set(t,c);let u=s.uHull.value;u.set(n,r,i,a),this.hasPrev&&o||this.prevHull.copy(u),s.uHullPrev.value.copy(this.prevHull),this.prevHull.copy(u),this.hasPrev=!0;let d=this.drops.shift();s.uDrop.value.set(d?.x??0,d?.z??0,d?.r??1,d?.amount??0),s.uPrev.value=this.targets[0].texture,e.setRenderTarget(this.targets[1]),e.render(this.scene,this.camera),this.targets.reverse()}}dispose(){for(let e of this.targets)e.dispose();this.material.dispose()}},uc=`
vec3 toned(vec3 c) { return c / (1.0 + max(c.r, max(c.g, c.b))); }
vec3 untoned(vec3 c) { return c / max(1.0 - max(c.r, max(c.g, c.b)), 1.0 / 1024.0); }
`,dc={plain:`toned(c.rgb)`,premultiplied:`c.a > 1e-3 ? toned(c.rgb / c.a) * c.a : toned(c.rgb)`,added:`toned(c.rgb * c.a)`,multiplied:`c.rgb`},el=1024;function tl(e){let t=e.lastIndexOf(`discard;`);return t<e.indexOf(`void shade()`)?t<0?e.replace(/void shade\(\)\s*\{/,`$& if (uFirst > 0.5) return;`):null:`${e.slice(0,t)}discard; if (uFirst > 0.5) return;${e.slice(t+8)}`}var nl=class{toned={value:0};first={value:0};known=new WeakSet;solid=new WeakSet;glows=new WeakSet;shown=[];small=[];materials=new Set;added=new Set;lighter=new Map;adopt(e){this.added.clear(),this.materials.clear(),this.lighter.clear(),e.traverse(this.visit),this.end()}visit=e=>{let t=e.material;if(Array.isArray(t))for(let n of t)this.register(e,n);else t&&this.register(e,t)};register(e,t){t.userData.depth&&this.lighter.set(e,[t,t.userData.depth]),this.materials.has(t)||(this.known.has(t)||this.teach(t),this.materials.add(t),this.glows.has(t)&&this.added.add(t))}teach(e){let t=e.blending===5,n=e.blending===2?`added`:t&&e.blendSrc===208?`multiplied`:e.premultipliedAlpha||t&&e.blendSrc===201?`premultiplied`:`plain`;n===`added`&&this.glows.add(e);let r=e.customProgramCacheKey(),i=e.onBeforeCompile;e.onBeforeCompile=(t,r)=>{i.call(e,t,r),t.uniforms.uToned=this.toned,t.uniforms.uFirst=this.first;let a=t.fragmentShader.replace(/void\s+main\s*\(\s*(void)?\s*\)/,`void shade()`),o=e.userData.depth!==void 0||e.transparent||!e.depthWrite||!e.depthTest||e.alphaTest>0?null:tl(a);(o||e.userData.depth)&&this.solid.add(e),t.fragmentShader=`uniform float uFirst;
${o??a}
uniform float uToned;
${uc}
void main() {
  gl_FragColor = vec4(0.0);
  shade();
  vec4 c = max(gl_FragColor, 0.0);
  if (uToned > 0.5) gl_FragColor.rgb = ${dc[n]};
${n===`added`?`  else gl_FragColor = vec4(c.rgb * c.a, min(dot(c.rgb, vec3(0.3333)) * c.a * gl_FragCoord.w * ${el}.0, 3e4));
`:``}}
`},e.customProgramCacheKey=()=>`${r} toned ${n}`,e.needsUpdate=!0,this.known.add(e)}depthFirst(e){let{shown:t}=this;t.length=0,this.first.value=1;for(let e of this.materials)e.visible&&(t.push(e),this.solid.has(e)?e.colorWrite=!1:e.visible=!1);for(let[e,[,t]]of this.lighter)e.material=t;e(!0);for(let[e,[t]]of this.lighter)e.material=t;this.first.value=0;for(let e of t)this.solid.has(e)?(e.colorWrite=!0,e.depthWrite=!1):e.visible=!0;e(!1);for(let e of t)this.solid.has(e)&&(e.depthWrite=!0)}mirrored(e){let{small:t}=this;t.length=0;for(let e of this.materials)e.visible&&e.userData.small&&(t.push(e),e.visible=!1);e();for(let e of t)e.visible=!0}begin(){this.toned.value=1;for(let e of this.added)Object.assign(e,{blending:5,blendSrc:209,blendDst:201,blendSrcAlpha:200,blendDstAlpha:201})}end(){this.toned.value=0;for(let e of this.added)Object.assign(e,{blending:5,blendSrc:201,blendDst:201,blendSrcAlpha:201,blendDstAlpha:201})}},rl=2048,il=-60,al=`varying float vY; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vY = w.y; gl_Position = projectionMatrix * viewMatrix * w; }`;function ol(e,{ground:t,walls:n,over:[r,i,a]}){let o=new L(rl,rl,{format:ne,type:P,minFilter:v,magFilter:v}),s=new j(-a,a,a,-a,0,4e3);s.position.set(r,2e3,i),s.up.set(0,0,1),s.lookAt(r,0,i),s.updateMatrixWorld();let c=new f({vertexShader:al,fragmentShader:`varying float vY; void main() { gl_FragColor = vec4(vY, 0.0, 0.0, 1.0); }`,side:2}),l=new x,u=t.map(e=>new M(e.geometry,c)),p=[],m=[],h=[];n.forEach(([e,t,n],r)=>{let i=n+9;for(let[r,a]of[[-1,-1],[1,-1],[1,1],[-1,1]])p.push(e+r*i,3,t+a*i),m.push(r*i,a*i,n);h.push(4*r,4*r+1,4*r+2,4*r,4*r+2,4*r+3)});let g=new k;g.setAttribute(`position`,new d(p,3)),g.setAttribute(`aReach`,new d(m,3)),g.setIndex(h);let _=new f({vertexShader:`attribute vec3 aReach; varying vec3 vReach; void main() { vReach = aReach; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,fragmentShader:`varying vec3 vReach; void main() { gl_FragColor = vec4(${il}.0, clamp(1.0 - (length(vReach.xy) - vReach.z) / 9.0, 0.0, 1.0), 0.0, 1.0); }`,side:2,depthTest:!1,depthWrite:!1,transparent:!0,blending:5,blendEquation:104,blendSrc:201,blendDst:201});l.add(...u,new M(g,_));for(let e of l.children)e.frustumCulled=!1;return e.setRenderTarget(o),e.getContext().clearBufferfv(WebGL2RenderingContext.COLOR,0,[il,0,0,1]),e.clear(!1,!0,!1),e.render(l,s),e.setRenderTarget(null),c.dispose(),_.dispose(),g.dispose(),o}var sl=`
uniform sampler2D uShore;     // height of the ground, and how close a wall is
uniform vec3 uShoreOver;
vec2 shoreAt(vec2 xz) {
  vec2 uv = (xz - uShoreOver.xy) / (2.0 * uShoreOver.z);
  uv = vec2(0.5 - uv.x, 0.5 + uv.y);
  vec2 e = abs(uv - 0.5);
  return max(e.x, e.y) > 0.499 ? vec2(-60.0, 0.0) : textureLod(uShore, uv, 0.0).rg;
}
/** Thin froth, as it lies on the water: a torn net whose holes open as it thins. */
float froth(vec2 x, float foot, float thick) {
  vec2 q = x * 0.42 + vec2(noiseAt(x * 0.21, foot * 0.21), noiseAt(x.yx * 0.23 + 3.0, foot * 0.23)) * 2.2;
  float a = noiseAt(q + vec2(0.05, 0.03) * uTime, foot * 0.42), b = noiseAt(q.yx * 1.31 + 5.0 - 0.04 * uTime, foot * 0.55);
  float web = 1.0 - abs(a - b) * 4.2;
  float fine = noiseAt(x * 2.3, foot * 2.3), broad = noiseAt(x * 0.9 + 11.0, foot * 0.9);
  float seen = 1.0 - smoothstep(0.7, 2.6, foot);
  float torn = smoothstep(1.02 - 0.95 * thick, 1.5 - 0.75 * thick, web * 0.55 + fine * 0.4 + broad * 0.35);
  return mix(thick * 0.5, torn, seen) * 0.86;
}
/** How white the water is where the sea comes in: long low waves that rise over the shallows, break in a line that is
 * never whole, and run up the sand; and a collar round whatever stands sheer in it. */
float breaking(vec2 x, float depth, float wall, float foot) {
  float slow = noiseAt(x * 0.016, foot * 0.016), at = noiseAt(x * 0.055 + 7.0, foot * 0.055);
  float d = max(depth, 0.0);
  float phase = d * 1.55 + uTime * 0.62 + slow * 9.0;
  float sweep = fract(phase * 0.15915494);
  float line = smoothstep(0.74, 0.97, sweep) * (1.0 - smoothstep(0.97, 1.0, sweep)) + 0.34 * (1.0 - smoothstep(0.0, 0.1, sweep)) + 0.3 * smoothstep(0.25, 0.74, sweep) * (1.0 - smoothstep(0.2, 1.4, d));
  float rows = line * (1.0 - smoothstep(0.7, 3.7, d)) * smoothstep(0.30, 0.62, at + 0.16 * sin(uTime * 0.21 + slow * 12.0));
  float edge = smoothstep(0.55 + 0.25 * sin(phase), 0.0, d);
  float lap = 0.5 + 0.5 * sin(uTime * 0.9 + slow * 20.0 + x.x * 0.05);
  float collar = smoothstep(0.45 - 0.2 * lap, 1.0, wall) * (0.35 + 0.5 * at);
  return clamp(max(max(rows * 0.95, edge * 0.85), collar), 0.0, 1.0);
}
`,cl=`
uniform sampler2D uPicture;
varying vec2 vUv;
const vec3 LUMA = vec3(0.299, 0.587, 0.114);
float tri(vec2 p) { float a = fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); float b = fract(sin(dot(p + 0.37, vec2(39.3468, 11.135))) * 24634.6345); return a + b - 1.0; }
void main() {
  ivec2 size = textureSize(uPicture, 0);
  vec2 x = vUv * vec2(size) - 0.5;
  ivec2 at = ivec2(floor(x));
  vec2 f = x - vec2(at);
  // Four by four without the corners.
  const ivec2 O[12] = ivec2[12](ivec2(0, 0), ivec2(1, 0), ivec2(0, 1), ivec2(1, 1), ivec2(0, -1), ivec2(1, -1), ivec2(-1, 0), ivec2(2, 0), ivec2(-1, 1), ivec2(2, 1), ivec2(0, 2), ivec2(1, 2));
  vec3 c[12];
  float l[12];
  for (int i = 0; i < 12; i++) {
    c[i] = texelFetch(uPicture, clamp(at + O[i], ivec2(0), size - 1), 0).rgb;
    l[i] = dot(c[i], LUMA);
  }
  // The slope at each of the four nearest, by how near it is. Slopes that agree make an edge, whichever way they face.
  vec4 near = vec4((1.0 - f.x) * (1.0 - f.y), f.x * (1.0 - f.y), (1.0 - f.x) * f.y, f.x * f.y);
  vec4 gx = vec4(l[1] - l[6], l[7] - l[0], l[3] - l[8], l[9] - l[2]);
  vec4 gy = vec4(l[2] - l[4], l[3] - l[5], l[10] - l[0], l[11] - l[1]);
  float xx = dot(near, gx * gx), yy = dot(near, gy * gy), xy = dot(near, gx * gy);
  float spread = length(vec2(xx - yy, 2.0 * xy));
  float edge = spread / (xx + yy + 1e-4) * smoothstep(0.0, 0.004, xx + yy);
  vec2 across = spread > 1e-7 ? normalize(xx > yy ? vec2(xx - yy + spread, 2.0 * xy) : vec2(2.0 * xy, yy - xx + spread)) : vec2(1.0, 0.0);
  vec2 along = vec2(-across.y, across.x);
  vec3 sum = vec3(0.0);
  float all = 0.0;
  for (int i = 0; i < 12; i++) {
    vec2 d = vec2(O[i]) - f;
    vec2 k = vec2(dot(d, across), dot(d, along) * (1.0 - 0.5 * edge));
    float w = max(1.0 - dot(k, k), 0.0);
    w *= w;
    sum += c[i] * w;
    all += w;
  }
  gl_FragColor = vec4(sum / all + tri(gl_FragCoord.xy) / 255.0, 1.0);
}
`,ll=`
attribute vec4 iSeed;
uniform vec3 uBox;
uniform vec3 uVel;
uniform float uTime;
uniform float uStreak;
uniform float uSize;
uniform float uPxAngle;
varying vec2 vUv;
varying float vFade;
varying vec3 vP;
void main() {
  vec3 q = iSeed.xyz * uBox + uVel * uTime;
  vec3 p = cameraPosition + (fract((q - cameraPosition) / uBox) - 0.5) * uBox;
  vP = p;
  vec3 a = (viewMatrix * vec4(p, 1.0)).xyz;
  vec3 b = (viewMatrix * vec4(p - uVel * uStreak, 1.0)).xyz;
  float dist = max(-a.z, 0.05);
  float w = max(uSize, 1.4 * uPxAngle * dist);
  vec3 axis = b - a;
  if (length(axis) < w) axis = normalize(axis + vec3(0.0, 1e-4, 0.0)) * w;
  // Right-handed with the streak running up the screen, so the quad faces the eye and is not culled.
  vec3 side = normalize(cross(a, axis)) * w;
  vec3 v = a + axis * (position.y + 0.5) + side * position.x;
  gl_Position = projectionMatrix * vec4(v, 1.0);
  vUv = position.xy * 2.0;
  // A particle thinner than a pixel keeps its energy by fading, and the far ones fade into the haze.
  vFade = (uSize / w) * (1.0 - smoothstep(0.3, 0.5, dist / uBox.x));
}
`,ul=`
${z}
uniform sampler2D uDepth;
uniform vec2 uRes;
uniform float uAlpha;
uniform sampler2D uBehind;
uniform float uBehindK;
varying vec2 vUv;
varying float vFade;
varying vec3 vP;
void main() {
  if (vP.y < 0.0) discard;
  if ((gl_FragCoord.z - texture(uDepth, gl_FragCoord.xy / uRes).r) * (1.0 - 2.0 * uReversed) > 0.0) discard;
  float edge = 1.0 - vUv.x * vUv.x;
  float alpha = uAlpha * vFade * edge;
  vec3 v = normalize(vP - cameraPosition);
  float mu = dot(v, uSunDir);
  // A drop shows the sky behind it, bent, and throws the sun forward.
  vec3 col = uAmb * 1.5 + uSunCol * 0.1 * hg(mu, 0.7);
  if (uBehindK > 0.0) {
    // One drop against the lens would be a pillar across the frame.
    alpha *= smoothstep(5.0, 14.0, distance(vP, cameraPosition));
    gl_FragColor = vec4((texture(uBehind, gl_FragCoord.xy / uRes).rgb * uBehindK + uAmb * 0.12) * alpha, 0.0);
    return;
  }
  gl_FragColor = vec4(col * alpha, alpha);
}
`,dl=class{scene=new x;materials=[];sheets=[];constructor(e,t){let n=new R(1,1);for(let r of t){let t=new E(...r.box??[60,34,60]),i=Math.min(4e4,Math.round(r.density*t.x*t.y*t.z)),a=new p;a.index=n.index,a.setAttribute(`position`,n.getAttribute(`position`));let o=new Float32Array(i*4);for(let e=0;e<o.length;e++)o[e]=Math.random();a.setAttribute(`iSeed`,new S(o,4)),a.instanceCount=i,this.sheets.push({drops:a,all:i});let s=new f({uniforms:{...e,uBox:{value:t},uVel:{value:new E(r.wind[0],-r.speed,r.wind[1])},uStreak:{value:r.streak},uSize:{value:r.size},uPxAngle:{value:.001},uDepth:{value:null},uRes:{value:new w(1,1)},uAlpha:{value:.5},uBehind:{value:null},uBehindK:{value:r.behind??0}},vertexShader:ll,fragmentShader:ul,transparent:!0,blending:5,blendSrc:201,blendDst:205,depthWrite:!1,depthTest:!1}),c=new M(a,s);c.frustumCulled=!1,this.scene.add(c),this.materials.push(s)}}thin(e){for(let t of this.sheets)t.drops.instanceCount=Math.round(t.all*e)}prepare(e,t,n,r){let i=2*Math.tan(e.fov/2*Math.PI/180)/t.height;for(let e of this.materials){let a=e.uniforms;a.uPxAngle.value=i,a.uDepth.value=n,a.uBehind.value=r,a.uRes.value.set(t.width,t.height)}}},eu=28,tu=`
${z}
attribute vec4 iPos;     // centre, radius
attribute vec4 iLook;    // opacity, age, seed, plume
attribute vec3 iAlbedo;
attribute vec3 iGlow;
uniform float uReflect;
varying vec2 vUv;
varying vec3 vP;
varying vec4 vLook;
varying vec3 vAlbedo;
varying vec3 vGlow;
varying vec3 vT;
varying vec3 vI;
varying float vFade;
void main() {
  vec3 c = iPos.xyz;
  vec3 eye = c - cameraPosition;
  vec3 f = normalize(eye);
  vec3 right = normalize(cross(f, vec3(0.0, 1.0, 0.0)));
  vec3 up = cross(right, f);
  vec3 p = c + (right * position.x + up * position.y) * iPos.w * 2.4;
  vP = p;
  vec3 w = p;
  if (uReflect > 0.5) w.y = -w.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
  vUv = position.xy * 2.0;
  vLook = iLook;
  vAlbedo = iAlbedo;
  vGlow = iGlow;
  // Haze over one puff hardly changes across it: once per corner is enough.
  float s = length(eye) * (uReflect > 0.5 ? c.y / (c.y + cameraPosition.y) : 1.0);
  hazeSeg(uReflect > 0.5 ? vec3(0.0) : cameraPosition, uReflect > 0.5 ? vec3(f.x, abs(f.y), f.z) : f, s, vT, vI);
  vFade = iPos.w * 0.8;
}
`,nu=`
${z}
uniform sampler2D uDepth;
uniform mat4 uInvVP;
uniform vec2 uRes;
uniform float uReflect;
varying vec2 vUv;
varying vec3 vP;
varying vec4 vLook;
varying vec3 vAlbedo;
varying vec3 vGlow;
varying vec3 vT;
varying vec3 vI;
varying float vFade;
void main() {
  float d = length(vUv);
  if (d > 1.0) discard;
  float seed = vLook.z * 17.0;
  float n = fbm2(vUv * 2.3 + vec2(seed, seed * 0.7) + vec2(0.0, -uTime * 0.05));
  float body = (1.0 - smoothstep(0.2, 1.0, d + (n - 0.5) * 1.8)) * smoothstep(0.2, 0.55, n + 0.25 * (1.0 - d));
  float alpha = body * vLook.x;
  if (alpha < 0.003) discard;
  // A rough sphere: its face toward the sun is lit, its underside takes the ground's light.
  vec3 v = normalize(vP - cameraPosition);
  vec3 right = normalize(cross(v, vec3(0.0, 1.0, 0.0)));
  vec3 up = cross(right, v);
  vec3 nrm = normalize(right * vUv.x + up * vUv.y - v * sqrt(max(1.0 - d * d, 0.0)));
  vec3 L = uSunDir;
  float lit = max(dot(nrm, L), 0.0) * 0.7 + 0.3 * hg(dot(v, L), 0.5) * (1.0 - vAlbedo.g * 0.6);
  float shade = 0.55 + 0.45 * (n * 1.4 - 0.2);
  vec3 col = vAlbedo * (uSunCol * lit * shadowVis(vP) + uAmb * (0.65 + 0.35 * nrm.y) + uGround * (0.5 - 0.5 * nrm.y)) * shade;
  col += vGlow * (1.0 - vLook.y) * (1.0 - vLook.y);
  float keep = 1.0;
  if (uReflect < 0.5) {
    vec2 suv = gl_FragCoord.xy / uRes;
    float z = texture(uDepth, suv).r;
    if (!isOpen(z)) {
      vec4 w = uInvVP * vec4(suv * 2.0 - 1.0, clipZ(z), 1.0);
      keep = clamp((distance(w.xyz / w.w, cameraPosition) - distance(vP, cameraPosition)) / vFade, 0.0, 1.0);
    }
  }
  alpha *= keep;
  gl_FragColor = vec4(col * vT * alpha + vI * alpha, alpha);
}
`,ru=class{plumes;scene=new x;material;pos;look;albedo;glow;order;at;constructor(e,t){this.plumes=t;let n=t.length*eu,r=new p,i=new R(1,1);r.index=i.index,r.setAttribute(`position`,i.getAttribute(`position`)),this.pos=new S(new Float32Array(n*4),4),this.look=new S(new Float32Array(n*4),4),this.albedo=new S(new Float32Array(n*3),3),this.glow=new S(new Float32Array(n*3),3),r.setAttribute(`iPos`,this.pos),r.setAttribute(`iLook`,this.look),r.setAttribute(`iAlbedo`,this.albedo),r.setAttribute(`iGlow`,this.glow),r.instanceCount=n,this.material=new f({uniforms:{...e,uDepth:{value:null},uInvVP:{value:new F},uRes:{value:new w(1,1)}},vertexShader:tu,fragmentShader:nu,transparent:!0,blending:5,blendSrc:201,blendDst:205,depthWrite:!1,depthTest:!1});let a=new M(r,this.material);a.frustumCulled=!1,this.scene.add(a),this.order=Array.from({length:n},(e,t)=>t),this.at=new Float32Array(n*8)}place(e,t){let n=this.at;this.plumes.forEach((e,r)=>{let i=e.height/e.rise;for(let a=0;a<eu;a++){let o=r*eu+a,s=(o*.618034%1+1)%1,c=((t/i+a/eu+r*.37)%1+1)%1,l=c*e.height,u=c*i,d=Math.sin(t*.3+s*9+c*4)*(e.radius+e.spread*l)*.35;n[o*8]=e.at[0]+e.wind[0]*u*(.3+c)+d,n[o*8+1]=e.at[1]+l,n[o*8+2]=e.at[2]+e.wind[1]*u*(.3+c)+d*.6,n[o*8+3]=e.radius+e.spread*l*(.85+.3*s),n[o*8+4]=e.opacity*Math.min(1,c/.06)*(1-iu(.45,1,c))*(.7+.3*s),n[o*8+5]=c,n[o*8+6]=s,n[o*8+7]=r}});let r=e.position.x,i=e.position.y,a=e.position.z,o=e=>(n[e*8]-r)**2+(n[e*8+1]-i)**2+(n[e*8+2]-a)**2;this.order.sort((e,t)=>o(t)-o(e)),this.order.forEach((e,t)=>{let r=this.plumes[n[e*8+7]];this.pos.setXYZW(t,n[e*8],n[e*8+1],n[e*8+2],n[e*8+3]),this.look.setXYZW(t,n[e*8+4],n[e*8+5],n[e*8+6],n[e*8+7]),this.albedo.setXYZ(t,...r.albedo);let i=r.glow??[0,0,0];this.glow.setXYZ(t,i[0],i[1],i[2])}),this.pos.needsUpdate=this.look.needsUpdate=this.albedo.needsUpdate=this.glow.needsUpdate=!0}},iu=(e,t,n)=>{let r=Math.min(1,Math.max(0,(n-e)/(t-e)));return r*r*(3-2*r)},au=class{falls;plumes;constructor(e,t){this.falls=t.falls.length?new dl(e,t.falls):null,this.plumes=t.plumes.length?new ru(e,t.plumes):null}get scenes(){return[this.falls?.scene,this.plumes?.scene].filter(e=>e!==void 0)}dispose(){for(let e of this.scenes)e.traverse(e=>{e instanceof M&&(e.geometry.dispose(),e.material.dispose())})}thin(e){this.falls?.thin(e)}drawMirror(e,t,n,r){if(!this.plumes)return;this.plumes.place(t,n);let i=this.plumes.material;i.uniforms.uReflect.value=1,i.depthTest=!0,e.setRenderTarget(r),e.render(this.plumes.scene,t)}draw(e,t,n,r,i,a,o){if(e.setRenderTarget(r),this.plumes){this.plumes.place(t,n);let o=this.plumes.material.uniforms;o.uReflect.value=0,o.uDepth.value=i,o.uInvVP.value.copy(a),o.uRes.value.set(r.width,r.height),this.plumes.material.depthTest=!1,e.render(this.plumes.scene,t)}this.falls&&(this.falls.prepare(t,r,i,o),e.render(this.falls.scene,t))}},ou=`varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,G=class e{scene=new x;material;static camera=new j(-1,1,1,-1,0,1);constructor(e,t){this.material=new f({uniforms:t,vertexShader:ou,fragmentShader:e,depthTest:!1,depthWrite:!1});let n=new M(new R(2,2),this.material);n.frustumCulled=!1,this.scene.add(n)}get u(){return this.material.uniforms}render(t,n){t.setRenderTarget(n),t.render(this.scene,e.camera)}},su=`
uniform float uReversed;
varying vec3 vDir;
void main() {
  vec4 v = inverse(projectionMatrix) * vec4(position.xy, 1.0, 1.0);
  vDir = mat3(inverse(viewMatrix)) * (v.xyz / v.w);
  gl_Position = vec4(position.xy, 1.0 - uReversed, 1.0);  // as far as depth goes
}
`,cu=`
${z}
uniform float uReflect;
uniform float uSea;
uniform float uPx;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  // Leave a hole only for the composite sea. With a finite lake mesh the
  // reflected sky must continue from the far clip plane to the horizon.
  if (uSea > 0.5 && uReflect < 0.5 && cameraPosition.y > 0.0 && d.y * -5e5 > cameraPosition.y) { gl_FragColor = vec4(0.0); return; }
  vec3 col;
  if (uReflect > 0.5 || (uSea < 0.5 && d.y < 0.0)) {
    vec3 up = vec3(d.x, abs(d.y), d.z);
    col = skyThrough(skyRadiance(up, uPx, false), vec3(0.0), up);
  } else col = skyThrough(skyRadiance(d, uPx, true), cameraPosition, d);
  gl_FragColor = vec4(col, 1.0);
}
`,lu=`
${z}
uniform sampler2D uDepth;
uniform mat4 uInvVP;
uniform vec3 uCam;
uniform int uShaftSteps;
varying vec2 vUv;

float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }

void main() {
  float z = texture(uDepth, vUv).r;
  vec4 wf = uInvVP * vec4(vUv * 2.0 - 1.0, 1.0 - uReversed, 1.0);
  vec3 dir = normalize(wf.xyz / wf.w - uCam);
  float tScene = 1e9;
  if (!isOpen(z)) { vec4 w = uInvVP * vec4(vUv * 2.0 - 1.0, clipZ(z), 1.0); tScene = distance(w.xyz / w.w, uCam); }
  float tW = (uCam.y > 0.0 && dir.y < 0.0) ? uCam.y / -dir.y : 1e9;
  float tMax = min(min(tScene, tW), 26000.0);
  float jit = ign(gl_FragCoord.xy);
  float mu = dot(dir, uHazeDir);
  float ph0 = hg(mu, uG0) * 0.0796;
  vec3 od = vec3(0.0);
  vec3 loss = vec3(0.0);
  if (uShafts == 0.0) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
  float prev = 0.0;
  if (uShafts < 0.0) {
    // A slab of light in the dark can stand anywhere along the way: even steps, no farther than the shadow map knows.
    tMax = min(tMax, 8000.0);
    float ds = tMax / float(uShaftSteps);
    for (int i = 0; i < 64; i++) {
      if (i >= uShaftSteps) break;
      vec3 p = uCam + dir * (float(i) + jit) * ds;
      float e0 = exp(-max(p.y, 0.0) / uH0);
      od += uB0 * e0 * ds;
      // The smoke in it hangs in banks.
      float bank = 0.35 + 1.3 * smoothstep(0.25, 0.75, noise2(p.xz * 0.0031 + p.y * 0.0012) * 0.6 + noise2(p.zy * 0.0083 + p.x * 0.004 + uTime * 0.01) * 0.4);
      loss -= shadowVis(p) * inShadowMap(p) * bank * uSunCol * uB0 * uA0 * e0 * ph0 * exp(-od) * ds;
    }
  } else for (int i = 0; i < 64; i++) {
    if (i >= uShaftSteps) break;
    float f = (float(i) + jit) / float(uShaftSteps);
    float s = tMax * f * f;
    float ds = s - prev;
    prev = s;
    vec3 p = uCam + dir * s;
    float y = max(p.y, 0.0);
    float e0 = exp(-y / uH0);
    od += uB0 * e0 * ds;
    float shade = 1.0 - shadowVis(p);
    if (uSunPath > 0.0) {
      float mist = noise2(p.xz * 0.0023 + vec2(0.008 * uTime, p.y * 0.006));
      float drift = smoothstep(0.22, 0.79, mist) * exp(-y / 110.0);
      shade -= uSunPath * (1.0 - shade) * drift * 0.58 * inShadowMap(p);
    }
    loss += shade * uHazeSun * uB0 * uA0 * e0 * ph0 * exp(-od) * ds;
  }
  gl_FragColor = vec4(loss * abs(uShafts), 1.0);
}
`,uu=`
${z}
${uc}
uniform sampler2D uScene;    // toned light, and how much of the pixel it covers of the sea
uniform sampler2D uDepth;
uniform sampler2D uRefl;
uniform sampler2D uTall;     // the mirror at a quarter of its height
uniform sampler2D uTaller;   // and at a sixteenth
uniform sampler2D uVol;
uniform sampler2D uWake;
uniform mat4 uInvVP;
uniform mat4 uVPDir;
uniform vec3 uCam;
uniform float uPx;
uniform vec2 uVolTexel;
uniform sampler2D uChop;
uniform float uWind;
uniform float uRipple;
uniform float uGust;
uniform float uFilmed;
uniform vec3 uAbsorb;
uniform vec3 uScatter;
uniform vec4 uBasin;       // half length of its straight sides, radius, z of its middle, depth of the shallows
uniform float uRain;
uniform vec4 uSwell;
uniform vec4 uCalm;        // middle and half size of the water kept from the wind
uniform float uCalmBy;
uniform vec4 uWakeInfo;
uniform vec4 uHulls[3];       // place and heading of each hull under way; no heading, no hull
uniform float uReflSize;   // height of the mirror, pixels
uniform float uStreak;     // screen heights per radian
uniform float uSea;        // 0 where the world draws its own water
uniform float uFar;        // 1 where the whole structure is seen from outside, kilometres off
uniform vec4 uWave;        // one great swell: a place on its crest, and the way it runs
uniform vec3 uWaveSize;    // how high it stands now, half its width, how much it breaks
varying vec2 vUv;
#ifdef COVER
COVER_GLSL
#endif
#ifdef SHORE
SHORE_GLSL
#endif

vec3 worldAt(vec2 uv, float z) { vec4 w = uInvVP * vec4(uv * 2.0 - 1.0, clipZ(z), 1.0); return w.xyz / w.w; }
float distAt(vec2 uv) { float z = textureLod(uDepth, uv, 0.0).r; return isOpen(z) ? 1e9 : distance(worldAt(uv, z), uCam); }

float wakeHeight(vec2 xz, out vec2 grad) {
  vec2 uv = (xz - uWakeInfo.xy) / uWakeInfo.z + 0.5;
  grad = vec2(0.0);
  if (uv.x <= 0.0 || uv.y <= 0.0 || uv.x >= 1.0 || uv.y >= 1.0) return 0.0;
  float e = uWakeInfo.w;
  float h = textureLod(uWake, uv, 0.0).r;
  float hl = textureLod(uWake, uv - vec2(e, 0.0), 0.0).r;
  float hr = textureLod(uWake, uv + vec2(e, 0.0), 0.0).r;
  float hd = textureLod(uWake, uv - vec2(0.0, e), 0.0).r;
  float hu = textureLod(uWake, uv + vec2(0.0, e), 0.0).r;
  float fade = smoothstep(0.0, 0.12, min(min(uv.x, uv.y), min(1.0 - uv.x, 1.0 - uv.y)));
  grad = vec2(hr - hl, hu - hd) / (2.0 * uWakeInfo.z * e) * fade;
  return h * fade;
}

/** Where the ground point x lies of the swell: metres ahead of its crest, and how much of its height it has across. */
vec2 waveAt(vec2 x) {
  vec2 d = x - uWave.xy;
  float side = dot(d, vec2(-uWave.w, uWave.z));
  // Its ends trail behind its middle.
  return vec2(dot(d, uWave.zw) + side * side * 0.0016, smoothstep(0.0, 0.5, 1.0 - abs(side) / uWaveSize.y));
}
float waveHeight(vec2 x) {
  vec2 w = waveAt(x);
  float e = w.x / (w.x > 0.0 ? 16.0 : 44.0);
  return uWaveSize.x * w.y * exp(-e * e);
}
/** Where the eye's ray meets the swell before it meets the flat sea, or the farthest there is. */
float waveHit(vec3 dir, float flat_) {
  float top = uWaveSize.x + 0.05;
  float t0 = 0.0, t1 = min(flat_, 3000.0);
  if (dir.y < 0.0) t0 = max((uCam.y - top) / -dir.y, 0.0);
  else if (uCam.y > top) return 1e9;
  else if (dir.y > 1e-4) t1 = min(t1, (top - uCam.y) / dir.y);
  // Only the stretch of the ray that crosses the band it stands in.
  float a0 = dot(uCam.xz - uWave.xy, uWave.zw), k = dot(dir.xz, uWave.zw);
  if (abs(k) > 1e-3) {
    float a = (-130.0 - a0) / k, b = (50.0 - a0) / k;
    t0 = max(t0, min(a, b));
    t1 = min(t1, max(a, b));
  } else if (a0 < -130.0 || a0 > 50.0) return 1e9;
  if (t1 <= t0) return 1e9;
  float was = t0;
  for (int i = 1; i <= 36; i++) {
    float t = mix(t0, t1, float(i) / 36.0);
    vec3 p = uCam + dir * t;
    if (p.y < waveHeight(p.xz)) {
      float lo = was, hi = t;
      for (int j = 0; j < 7; j++) {
        float m = 0.5 * (lo + hi);
        vec3 q = uCam + dir * m;
        if (q.y < waveHeight(q.xz)) hi = m; else lo = m;
      }
      return hi;
    }
    was = t;
  }
  return 1e9;
}

/** How hard the wind touches the water here: rough patches that drift, and glassy slicks between them. */
float gusts(vec2 x, float foot) {
  float g = noiseAt(x / uGust + vec2(uTime * 0.006, uTime * 0.002), foot / uGust) * 0.65 + noiseAt(x / (uGust * 0.27) - uTime * 0.012, foot / (uGust * 0.27)) * 0.35;
  return 0.35 + 1.15 * smoothstep(0.3, 0.7, g);
}

/** One octave of wind chop, tile metres across, turned turn from the wind and running with it. Adds to lost. */
vec2 chop(vec2 x, vec2 dx, vec2 dy, float tile, float turn, float speed, inout float lost) {
  float a = uWind + turn;
  mat2 R = mat2(cos(a), -sin(a), sin(a), cos(a));
  vec3 s = textureGrad(uChop, (R * x - vec2(uTime * speed, 0.0)) / tile, R * dx / tile, R * dy / tile).rgb;
  lost += max(s.b - dot(s.rg, s.rg), 0.0) * 0.5;
  return s.rg * R;
}

/** The mirror at uv, smeared up and down over span of its own rows. */
vec4 mirrorAt(vec2 uv, float span) {
  float l = clamp(log2(max(span, 1.0)) * 0.5, 0.0, 2.0);
  vec4 tall = textureLod(uTall, uv, 0.0);
  return l < 1.0 ? mix(textureLod(uRefl, uv, 0.0), tall, l) : mix(tall, textureLod(uTaller, uv, 0.0), l - 1.0);
}

/** The darker of what is mirrored to the left and to the right. */
vec3 beside(vec2 uv) {
  return min(textureLod(uTaller, uv + vec2(0.1, 0.0), 0.0).rgb, textureLod(uTaller, uv - vec2(0.1, 0.0), 0.0).rgb);
}

/** How much of the mirrored light m water at that depth can catch: none of a lamp that floats nearer than the water. */
float beyondWater(vec4 m, float depth) {
  return smoothstep(0.7, 0.95, dot(m.rgb, vec3(0.3333)) * ${el}.0 / (max(m.a - 1.0, 1e-6) * depth));
}

/** Slope of the surface: five octaves of chop, the long swell, rain rings. The slope a pixel cannot see is lost. */
vec2 slope(vec2 x, vec2 dx, vec2 dy, float foot, float paws, out float lost) {
  lost = 0.0;
  float amp = uRipple * paws;
  vec2 g = 0.7 * chop(x, dx, dy, 117.0, 0.0, 3.2, lost) + 0.8 * chop(x, dx, dy, 37.0, 0.5, 1.9, lost) + chop(x, dx, dy, 9.7, -0.35, 1.0, lost) + 1.3 * chop(x, dx, dy, 2.9, 0.2, 0.55, lost) + 1.2 * chop(x, dx, dy, 0.83, -0.6, 0.3, lost);
  g *= amp;
  // The finest wrinkles are never seen one by one, however near the eye: they only soften.
  lost = (lost + 0.35) * amp * amp;
  if (uSwell.x > 0.0) {
    vec2 d0 = vec2(cos(uSwell.z), sin(uSwell.z));
    vec2 d1 = vec2(cos(uSwell.z + 0.45), sin(uSwell.z + 0.45));
    float k0 = uSwell.y;
    float k1 = uSwell.y * 1.37;
    float a = uSwell.x * (1.0 - smoothstep(0.15, 0.6, foot * k1 * 0.15915));
    g += d0 * a * k0 * cos(dot(d0, x) * k0 - sqrt(9.81 * k0) * uTime);
    g += d1 * a * 0.6 * k1 * cos(dot(d1, x) * k1 - sqrt(9.81 * k1) * uTime + 1.3);
  }
  if (uRain > 0.0) {
    for (int l = 0; l < 3; l++) {
      float cell = 0.45 + float(l) * 0.31;
      float fade = 1.0 - smoothstep(cell * 0.12, cell * 0.5, foot);
      lost += uRain * 0.0015 * (1.0 - fade);
      if (fade <= 0.0) continue;
      vec2 q = x / cell + float(l) * 7.31;
      vec2 c = floor(q);
      vec2 f = fract(q) - 0.5;
      vec2 h = hash22(c + float(l) * 13.0);
      float t = fract(uTime * (0.8 + 0.5 * h.x) + h.y);
      vec2 d = f - (hash22(c + 3.7) - 0.5) * 0.4;
      float dist = length(d);
      float wv = dist - t * 0.55;
      float ring = sin(wv * 46.0) * exp(-wv * wv * 90.0) * (1.0 - t) * (1.0 - t);
      g += d / max(dist, 1e-3) * ring * 0.22 * fade * uRain;
    }
  }
  return g;
}

/** Depth of the bed: the basin, 1,100 m and black, cut into a shallow sea a few metres deep. */
float bedDepth(vec2 xz, float foot) {
  float bd = length(vec2(max(abs(xz.x) - uBasin.x, 0.0), xz.y - uBasin.z)) - uBasin.y;
  float shallow = uBasin.w + 2.0 * (noiseAt(xz * 0.004, foot * 0.004) - 0.5) * 2.0;
  return mix(1100.0, shallow, smoothstep(0.0, 24.0, bd));
}

/** Dark salt stone with the foundations' ribs every 140 m, lit by the sun through the water above it. */
vec3 bedLight(vec2 xz, float foot, float d, float vis, vec3 sky) {
  vec2 rib = abs(fract(xz / 140.0 + 0.5) - 0.5) * 140.0;
  float ribs = 1.0 - smoothstep(2.5, 3.5 + foot * 1.5, min(rib.x, rib.y));
  vec3 stone = vec3(0.2, 0.2, 0.18) * (0.75 + 0.5 * noiseAt(xz * 0.05, foot * 0.05)) * (1.0 + 0.35 * ribs);
  float down = max(uSunDir.y, 0.12);
  vec3 sunIn = uSunCol * down * vis * exp(-uAbsorb * d / down);
  return stone * (sunIn + sky * exp(-uAbsorb * d * 1.4));
}

uniform float uCanopyFront;
uniform vec4 uShelter;   // what stands round the water where the mirror does not reach: its light, and how much of the sky it hides
/**
 * The wake of a hull under way, some 4.5 m/s: astern a smooth lane, and at its two edges, 19 degrees out, short steep
 * waves that lean 35 degrees from the course. Waves finer than a pixel roughen it. Returns how calm the lane is, and how white
 * the water churned at the stern.
 */
vec2 hullWake(vec2 x, float foot, inout vec2 g, inout float lost) {
  float calm = 0.0;
  float foam = 0.0;
  for (int i = 0; i < 3; i++) {
    vec2 to = x - uHulls[i].xy, d = uHulls[i].zw;
    float astern = -dot(to, d) + 9.0;
    if (dot(d, d) < 0.5 || astern < 0.0 || astern > 900.0) continue;
    vec2 side = vec2(-d.y, d.x);
    float off = dot(to, side), out_ = abs(off);
    float age = exp(-astern / 320.0);
    float edge = (out_ - 0.35 * astern - 1.0) / (2.0 + 0.07 * astern);
    float arm = exp(-edge * edge) * age;
    float lane = 2.0 + 0.03 * astern;
    calm = max(calm, exp(-off * off / (lane * lane)) * age);
    float churned = (1.2 + 0.012 * astern) * (0.7 + 0.6 * noiseAt(x * 0.35, foot * 0.35));
    foam += exp(-off * off / (churned * churned)) * exp(-astern / 110.0) * smoothstep(8.0, 20.0, astern);
    float k = 0.72;
    vec2 way = d * 0.819 + side * sign(off) * 0.574;
    float seen = 1.0 - smoothstep(1.5, 5.0, foot);
    g += way * 0.13 * arm * seen * cos(k * dot(to, way));
    lost += 0.012 * arm * (1.0 - seen);
  }
  return vec2(calm, foam);
}

vec3 water(vec3 W, vec2 dx, vec2 dy, vec3 dir, float tW, float foot, float tScene) {
  // The last few kilometres dissolve into the same ray the sky draws.
  vec3 rim;
  if (tW > 24000.0) {
    rim = skyThrough(skyRadiance(dir, uPx, false), uCam, dir);
    if (tW >= 60000.0) return rim;
  }
  vec2 lee = abs(W.xz - uCalm.xy) - uCalm.zw;
  float lost;
  float roughen = 0.0;
  vec2 hg_ = vec2(0.0);
  vec2 hulls = hullWake(W.xz, foot, hg_, roughen);
  float paws = gusts(W.xz, foot) * (1.0 - 0.75 * hulls.x) * (1.0 - uCalmBy * (1.0 - smoothstep(-90.0, 60.0, max(lee.x, lee.y))));
  vec2 g = slope(W.xz, dx, dy, foot, paws, lost) + hg_;
  lost += roughen;
  vec2 wg;
  wakeHeight(W.xz, wg);
  // A steep wake tilts the mirror toward the dark water below; past a gentle slope it only roughens.
  float wl = length(wg);
  g += wg * min(1.0, 0.09 / max(wl, 1e-4));
  float foam = 0.0, stands = 0.0;
  if (uWaveSize.x > 0.05) {
    stands = waveHeight(W.xz);
    float e = 0.6;
    g += vec2(waveHeight(W.xz + vec2(e, 0.0)) - stands, waveHeight(W.xz + vec2(0.0, e)) - stands) / e;
    vec2 at = waveAt(W.xz);
    // It breaks along its lip, and the broken water runs down its face and lies in streaks behind it.
    float lace = fbm2(vec2(dot(W.xz, vec2(-uWave.w, uWave.z)) * 0.16, at.x * 0.05 + uTime * 0.7));
    float lip = exp(-pow(abs((at.x - 3.0) / 5.0), 2.0)), face = (1.0 - smoothstep(4.0, 26.0, at.x)) * step(0.0, at.x), wash = smoothstep(-90.0, -4.0, at.x) * step(at.x, 0.0) * smoothstep(4.0, 60.0, tW);
    foam = clamp((lip * 1.25 + face * 0.55 + wash * 0.36) * smoothstep(0.62 - 0.35 * lip, 0.86, lace + 0.24 * lip), 0.0, 1.0) * at.y * uWaveSize.z;
  }
  vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
  vec3 v = -dir;
  float ndv = max(dot(n, v), 1e-3);
  // Exact for a flat mirror, then bent by the slope: the reflected ray tilts up and down by twice the slope along
  // the view, and only a little sideways at a grazing look, which is what stretches reflections into long streaks.
  vec3 dl = dir + vec3(2.0 * dir.y * g.x, -2.0 * dot(dir.xz, g), 2.0 * dir.y * g.y);
  // Ripples too small to see still tilt the mirror. Of their facets the eye sees most of those that lean toward it, so
  // a rough sea draws every light into a long streak that runs down toward the viewer.
  // Far off, the waves hide one another's steep faces, so the streak holds together.
  float hold = smoothstep(300.0, 1200.0, tW);
  float sig = sqrt(lost) * mix(0.9, 0.58, hold);
  float span = 12.0 / float(TAPS) * sig * uStreak * uReflSize;
  float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
  vec3 far = vec3(dl.x, abs(dl.y) + 2.0 * sig, dl.z);
  float roof = roofCover(W, far);
  vec3 skyRay = normalize(far);
  vec3 beyond = panoAt(skyRay, 4.0) * mix(vec3(1.0), vec3(0.02, 0.05, 0.035), roof);
  float depth = tW * (uVPDir * vec4(dir, 0.0)).w;
  beyond = skyThrough(beyond, W, skyRay);
  beyond = mix(beyond, uShelter.rgb, uShelter.a);
  vec3 refl = vec3(0.0);
  float F = 0.0;
  float wsum = 1e-4;
  for (int k = 0; k < TAPS; k++) {
    float t = (float(k) + 0.5 + jit * 0.7) / float(TAPS) * 6.0 - 3.0;
    float s = sig * t;
    float w = exp(-abs(t) * mix(1.4, 0.5, hold)) * max(ndv + s, 0.0);
    if (w <= 0.0) continue;
    float f = uFilmed + (1.0 - uFilmed) * pow(1.0 - min(ndv + s, 1.0), 4.65);
    vec4 clip = uVPDir * vec4(dl.x, -abs(-dl.y + 2.0 * s), dl.z, 0.0);
    vec2 uv = clip.xy / clip.w * 0.5 + 0.5;
    float inside = clip.w > 0.0 ? smoothstep(0.0, 0.06, min(uv.y, 1.0 - uv.y)) : 0.0;
    uv = clamp(uv, 0.001, 0.999);
    vec4 m = mirrorAt(uv, span);
    float past = beyondWater(m, depth);
    if (past < 1.0) m.rgb = mix(beside(uv), m.rgb, past);
    refl += mix(beyond, m.rgb, inside) * f * w;
    F += f * w;
    wsum += w;
  }
  refl /= wsum;
  F /= wsum;
  // Far off, crests steep enough to catch what stands lit at the waterline are few but bright: against the dark they
  // carry it down the water in one long broken column.
  if (uFar > 0.0) {
    float fall = max(-dl.y, 0.0);
    vec3 lit = vec3(0.0);
    vec3 behind = panoAt(vec3(dl.x, 0.02, dl.z), 5.0) * 0.85;
    for (int k = 0; k < 4; k++) {
      vec4 clip = uVPDir * vec4(normalize(vec3(dl.x, 0.0, dl.z)) - vec3(0.0, 0.006 + 0.012 * (float(k) + jit), 0.0), 0.0);
      vec2 uv = clip.xy / clip.w * 0.5 + 0.5;
      vec3 dark = beside(uv);
      vec4 seen = textureLod(uTall, uv, 0.0);
      float l = dot(seen.rgb, vec3(0.3333));
      lit += beyondWater(seen, depth) * seen.rgb / max(l, 1e-3) * clamp(l - dot(max(dark, behind), vec3(0.3333)), 0.0, 0.4) * 0.25;
    }
    refl += lit * uFar * 2.3 * exp(-fall / 0.17) * smoothstep(0.0, 0.03, fall) * (0.35 + 1.3 * smoothstep(-1.0, 1.0, dot(normalize(dir.xz), g) / uRipple));
  }

  vec3 L = uSunDir;
  // The sun's own width softens the edge of a shadow this long; close by, what throws it stands near.
  vec3 reach = normalize(vec3(L.x, 1e-5, L.z)) * min(tW * 0.12, 130.0);
  float vis = 0.0;
  if (max(uSunCol.r, max(uSunCol.g, uSunCol.b)) > 0.0) for (int k = -SHADES; k <= SHADES; k++) {
    float t = float(k) / float(SHADES + 1);
    vis += (1.0 - t * t) * (1.0 - t * t) * 0.9375 / float(SHADES + 1) * shadowVis(W + reach * t);
  }
  vec3 sky = skyAt(W, vec3(0.0, 1.0, 0.0));
  vec3 spec = vec3(0.0);
  if (L.y > -0.02) {
    float a = clamp(0.009 + sqrt(lost) * 1.34, 0.009, 0.5);
    float a2 = a * a;
    vec3 h = normalize(L + v);
    float ndh = max(dot(n, h), 0.0);
    float den = ndh * ndh * (a2 - 1.0) + 1.0;
    float D = a2 / (PI * den * den);
    float Fh = 0.02 + 0.98 * pow(1.0 - clamp(dot(h, v), 0.0, 1.0), 5.0);
    spec = min(uSunCol * D * Fh / (4.0 * ndv + 2.0 * a), uSunCol * uSunDisc * 0.4) * vis * smoothstep(-0.02, 0.03, L.y) * (1.0 - uShelter.a);
  }

  // Preserve the dark gaps between wavelets when looking straight into the sunset.
  // The sightline through the wings is narrow even high above the water.
  if (uSunPath > 0.0) {
    vec3 sight = uLampAt - uCam;
    float miss = length(cross(dir, sight));
    float wing = (1.0 - smoothstep(3.0, 11.0, miss)) * step(0.0, dot(dir, sight));
    spec /= 1.0 + uSunPath * spec.r * (0.048 + 1.35 * wing);
  }
  // The light the Voyager carries, broken on the near ripples.
  if (distance(W, uLampAt) < 40.0) {
    vec3 l;
    vec3 e = lampAt(W, l) * 0.3;
    float a2 = 0.0009 + lost * 2.0;
    float ndh = max(dot(n, normalize(l + v)), 0.0);
    float den = ndh * ndh * (a2 - 1.0) + 1.0;
    spec += e * a2 / (PI * den * den) * (0.02 + 0.98 * pow(1.0 - clamp(dot(normalize(l + v), v), 0.0, 1.0), 5.0)) / (4.0 * max(ndv, 0.15)) * max(dot(n, l), 0.0);
  }

  if (uGlint.g > 0.0) {
    vec3 h = normalize(uHazeDir + v);
    float ndh = max(dot(n, h), 0.0);
    float a2 = 0.003 + lost;
    float den = ndh * ndh * (a2 - 1.0) + 1.0;
    spec += uGlint * a2 / (PI * den * den) * F / (4.0 * ndv);
  }

  // What lies under: refracted a little, losing light along the bent path down through the water to the bed.
  vec2 uvR = vUv - g * 0.02;
  float tR = distAt(uvR);
  if (tR < tW) { uvR = vUv; tR = tScene; }
  float cosE = sqrt(max(1.0 - dir.y * dir.y, 0.0));
  float cosT = sqrt(max(1.0 - (cosE / 1.333) * (cosE / 1.333), 0.05));
  float bed = bedDepth(W.xz + dir.xz / max(cosT, 0.2) * 2.0, foot);
#ifdef SHORE
  vec2 strand = shoreAt(W.xz);
#endif
  float down = min(max(tR - tW, 0.0) * max(-dir.y, 0.1), bed);
  vec3 floorCol = down < bed - 0.01 ? untoned(textureLod(uScene, uvR, 0.0).rgb) : bedLight(W.xz, foot, bed, vis, sky);
  vec3 Tw = exp(-uAbsorb * min(down / cosT, 1e4));
  // Under the glass the low sky still comes in from the sides.
  vec3 body = uScatter * (sky + 0.35 * uAmb * roofCover(W, vec3(0.0, 1.0, 0.0)) + uSunCol * max(L.y, 0.0) * vis) / max(uAbsorb, vec3(0.01));
  vec3 under = mix(floorCol * Tw + body * (1.0 - Tw), 0.55 * (sky + 0.5 * uAmb + uSunCol * 0.3 * vis), hulls.y * 0.6);
  // Moving folds of sunlight just under the clear water of the Meridian.
#ifdef SHORE
  if (strand.x > -12.0 && tW < 250.0) {
    vec2 q = W.xz * 0.36 + g * 3.5;
    float ridge = abs(noiseAt(q + uTime * 0.13, foot * 0.28) - noiseAt(q.yx * 1.3 - uTime * 0.09, foot * 0.36));
    float net = exp(-ridge * ridge * 420.0);
    under += vec3(0.036, 0.075, 0.068) * net * vis * (1.0 - smoothstep(50.0, 250.0, tW)) * smoothstep(-12.0, -3.0, strand.x);
  }
#endif
  // Steep lips of the travelling wake entrain air. The old ripples keep their reflection.
  float white = 0.0;
  if (wl > 0.026) white = smoothstep(0.026, 0.175, wl) * smoothstep(0.13, 0.70, noiseAt(W.xz * 1.65 + vec2(0.0, 0.17) * uTime, foot * 1.65));
#ifdef SHORE
  if (strand.x > -6.0 || strand.y > 0.0) {
    float thick = breaking(W.xz, -strand.x, strand.y, foot);
    if (thick > 0.01) white = max(white, froth(W.xz, foot, thick));
  }
#else
  // Shallows use the unbent depth: refracted edges would put foam on the dry stone. A thin lip laps at what stands
  // in the water and draws back, and leaves a broken line behind it; the shoals themselves stay clear.
  float shoal = (tScene - tW) * max(-dir.y, 0.09);
  if (shoal < 0.6 && tW < 420.0) {
    float lace = noiseAt(W.xz * 1.65 + vec2(0.0, 0.17) * uTime, foot * 1.65);
    float lap = 0.13 + 0.08 * sin(0.9 * uTime + 7.0 * noiseAt(W.xz * 0.11, foot * 0.11));
    float left = 1.0 - smoothstep(0.0, 0.07, abs(shoal - lap - 0.16));
    white = max(white, (1.0 - smoothstep(140.0, 420.0, tW)) * max(0.6 * (1.0 - smoothstep(0.0, lap, shoal)) * smoothstep(0.25, 0.75, lace), 0.32 * left * smoothstep(0.45, 0.8, lace)));
  }
#endif
  if (white > 0.0) {
    refl = mix(refl, (sky + uAmb + uSunCol * 0.19 * vis) * 0.72, white);
    spec *= 1.0 - white;
    under *= 1.0 - white;
  }
  // The low sun shines through the swell's thin top, and lies white on what has broken.
  if (stands > 0.05) {
    float thin = stands / 6.0;
    under += uSunCol * vec3(0.03, 0.2, 0.15) * thin * thin * (0.25 + pow(max(dot(dir, L), 0.0), 2.0)) * (0.3 + 0.7 * vis);
    under = mix(under, 0.75 * (sky + 0.6 * uAmb + uSunCol * (0.12 + 0.5 * vis)), foam);
    refl *= 1.0 - 0.8 * foam;
    spec *= 1.0 - foam;
  }

  vec3 T;
  vec3 I;
  hazeSeg(uCam, dir, tW, T, I);
  if (uCanopyFront > 0.0) {
    float distanceToLight = abs(length(W.xz) - uCanopyFront);
    float band = (1.0 - smoothstep(10.0, 90.0, distanceToLight)) * smoothstep(0.0, 80.0, uCanopyFront);
    refl += vec3(0.67, 0.37, 0.075) * band * (0.22 + 0.78 * noiseAt(W.xz * 0.21, foot * 0.21));
  }
  vec3 surface = (refl + (1.0 - F) * under + spec) * T + I;
  return tW > 24000.0 ? mix(surface, rim, smoothstep(24000.0, 60000.0, tW)) : surface;
}

/** Light added to dark air ends sharply at whatever stands before it: the small picture is taken up by depth, a wide soft tent of it. */
vec3 shaftsByDepth(float here) {
  vec2 g = vUv / uVolTexel - 0.5;
  vec2 i = floor(g + 0.5);
  vec3 sum = vec3(0.0);
  float all = 0.0;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
    vec2 at = i + vec2(x, y);
    vec2 uv = (at + 0.5) * uVolTexel;
    float z = texture(uDepth, uv).r;
    float d = isOpen(z) ? 2e4 : min(distance(worldAt(uv, z), uCam), 2e4);
    vec2 t = max(1.5 - abs(at - g), 0.0);
    float w = t.x * t.y * (exp(-12.0 * abs(d - here) / here) + 1e-4);
    sum += texture(uVol, uv).rgb * w;
    all += w;
  }
  return sum / all;
}

void main() {
#ifndef COVER
  // The lake and the sanctuary already have water and atmosphere in the scene.
  if (uSea < 0.5) {
    gl_FragColor = vec4(untoned(texture(uScene, vUv).rgb), 1.0);
    return;
  }
#endif
  float z = texture(uDepth, vUv).r;
  vec3 dir = normalize(worldAt(vUv, 1.0 - uReversed) - uCam);
  float tScene = isOpen(z) ? 1e9 : distance(worldAt(vUv, z), uCam);
  vec4 scene = texture(uScene, vUv);
  vec3 col = scene.rgb;
#ifdef COVER
  // What hangs before the scene hides it here, and hides what is behind the scene below.
  float tEdge = tScene;
  if (isOpen(z) && scene.a > 0.002 && scene.a < 0.998) {
    for (int i = 0; i < 4; i++) tEdge = min(tEdge, distAt((gl_FragCoord.xy + vec2(i < 2 ? i * 2 - 1 : 0, i < 2 ? 0 : i * 2 - 5)) / vec2(textureSize(uDepth, 0))));
  }
  vec4 before = coverAt(vUv, tEdge), all = coverAt(vUv, 1e9);
  col = col * (1.0 - before.a) + toned(before.rgb / max(before.a, 1e-4)) * before.a * scene.a;
#endif
  float tW = (uCam.y > 0.0 && dir.y < 0.0) ? uCam.y / -dir.y : 1e9;
  bool swell = false;
  if (uWaveSize.x > 0.05 && uCam.y > 0.0) {
    float tS = waveHit(dir, tW);
    swell = tS < tW;
    tW = min(tW, tS);
  }
  vec3 W = uCam + dir * min(tW, 5e5);
  vec2 dx = dFdx(W.xz);
  vec2 dy = dFdy(W.xz);
  if (uSea > 0.5 && tW < 5e5) {
    // The sea fills what the scene leaves of the pixel, and lies over whatever stands below the waterline.
    float cover = scene.a;
    if (swell && tW < tScene) {
      cover = 0.0;
      col = vec3(0.0);
    } else if (!isOpen(z)) {
      float above = uCam.y + dir.y * tScene;
      float px = tScene * uPx;
      if (above < px * 0.5) { cover = clamp(above / px + 0.5, 0.0, 1.0); col *= cover; }
    } else if (cover > 0.002) {
      // A sliver of something drowned is no part of the picture.
      float drowned = 0.0, dry = 0.0;
      for (int i = 0; i < 4; i++) {
        float zN = texelFetch(uDepth, ivec2(gl_FragCoord.xy) + ivec2(i < 2 ? i * 2 - 1 : 0, i < 2 ? 0 : i * 2 - 5), 0).r;
        if (isOpen(zN)) continue;
        if (worldAt(vUv, zN).y > 0.0) dry = 1.0; else drowned = 1.0;
      }
      if (drowned > dry) { cover = 0.0; col = vec3(0.0); }
    }
#ifdef COVER
    if (cover < 0.998) {
      vec3 sea = all.a > 0.995 ? vec3(0.0) : water(W, dx, dy, dir, tW, tW * uPx / max(-dir.y, 0.015), tScene);
      col += toned(sea * (1.0 - all.a) + all.rgb) * (1.0 - cover);
    }
#else
    // What the scene holds past its cover is added light, and the sea goes under that as a screen.
    if (cover < 0.998) col += toned(water(W, dx, dy, dir, tW, tW * uPx / max(-dir.y, 0.015), tScene)) * (1.0 - cover) * (1.0 - clamp(col - cover, 0.0, 1.0));
#endif
  }
  col = untoned(col);
  if (uShafts == 0.0) {
    gl_FragColor = vec4(col, 1.0);
    return;
  }
  vec2 o = uVolTexel * 0.5;
  vec3 loss = 0.25 * (texture(uVol, vUv + vec2(-o.x, -o.y)) + texture(uVol, vUv + vec2(o.x, -o.y)) + texture(uVol, vUv + vec2(-o.x, o.y)) + texture(uVol, vUv + vec2(o.x, o.y))).rgb;
  if (uShafts < 0.0) loss = shaftsByDepth(min(min(tScene, tW), 2e4));
  col = max(col - loss, col * 0.15);
  gl_FragColor = vec4(col, 1.0);
}
`,du=`
uniform sampler2D uSrc;
uniform float uTexel;
varying vec2 vUv;
void main() {
  vec4 c = vec4(0.0);
  for (int i = 0; i < 4; i++) c += 0.25 * texture(uSrc, vUv + vec2(0.0, (float(i) - 1.5) * 1.5 * uTexel));
  gl_FragColor = c;
}
`,ed=`
uniform sampler2D uSrc;
uniform vec2 uTexel;
uniform float uKaris;
varying vec2 vUv;
// One bad pixel must not spread through the bloom, nor through the rain that is lit by it, into every later frame.
vec3 tap(vec2 o) { return clamp(texture(uSrc, vUv + o * uTexel).rgb, 0.0, 6e4); }
float w(vec3 c) { return uKaris > 0.5 ? 1.0 / (1.0 + dot(c, vec3(0.2126, 0.7152, 0.0722))) : 1.0; }
void main() {
  vec3 a = tap(vec2(-1.0, -1.0)), b = tap(vec2(1.0, -1.0)), c = tap(vec2(-1.0, 1.0)), d = tap(vec2(1.0, 1.0));
  float wa = w(a), wb = w(b), wc = w(c), wd = w(d);
  gl_FragColor = vec4((a * wa + b * wb + c * wc + d * wd) / (wa + wb + wc + wd), 1.0);
}
`,td=`
uniform sampler2D uSmall;
uniform sampler2D uSame;
uniform vec2 uTexel;
uniform float uWeight;
varying vec2 vUv;
void main() {
  // Pair the taps of the 1:2:1 tent in each axis. At phase f the four
  // neighbouring texels contribute (1-f, 2-f, 1+f, f) / 4.
  vec2 f = fract(vUv / uTexel - 0.5);
  vec2 w = (1.0 + 2.0 * f) * 0.25;
  vec2 a = vUv - ((1.0 - f) / (3.0 - 2.0 * f) + f) * uTexel;
  vec2 b = vUv + (1.0 + f / (1.0 + 2.0 * f) - f) * uTexel;
  vec3 top = mix(texture(uSmall, a).rgb, texture(uSmall, vec2(b.x, a.y)).rgb, w.x);
  vec3 bottom = mix(texture(uSmall, vec2(a.x, b.y)).rgb, texture(uSmall, b).rgb, w.x);
  gl_FragColor = vec4(texture(uSame, vUv).rgb + mix(top, bottom, w.y) * uWeight, 1.0);
}
`,nd=`

vec3 neutral(vec3 color) {
  const float start = 0.76;
  const float desat = 0.15;
  float x = min(color.r, min(color.g, color.b));
  float off = x < 0.08 ? x - 6.25 * x * x : 0.04;
  color -= off;
  float peak = max(color.r, max(color.g, color.b));
  if (peak < start) return color;
  const float d = 1.0 - start;
  float np = 1.0 - d * d / (peak + d - start);
  color *= np / peak;
  float g = 1.0 - 1.0 / (desat * (peak - np) + 1.0);
  return mix(color, vec3(np), g);
}
/** AgX, the film-like curve of the offline renders: colours run to white as they brighten. punch steepens it:
 * at 1.23 it is the offline renders' medium high contrast, to 0.016 rms. */
vec3 agx(vec3 c, float punch) {
  c = mat3(0.6274, 0.0691, 0.0164, 0.3293, 0.9195, 0.0880, 0.0433, 0.0113, 0.8956) * c;
  c = mat3(0.856627153315983, 0.137318972929847, 0.11189821299995, 0.0951212405381588, 0.761241990602591, 0.0767994186031903, 0.0482516061458583, 0.101439036467562, 0.811302368396859) * max(c, vec3(1e-10));
  c = clamp((log2(c) + 12.47393) / 16.5, 0.0, 1.0);
  c = clamp((c - 0.7) * punch + 0.7, 0.0, 1.0);
  vec3 x2 = c * c, x4 = x2 * x2;
  c = 15.5 * x4 * x2 - 40.14 * x4 * c + 31.96 * x4 - 6.868 * x2 * c + 0.4298 * x2 + 0.1191 * c - 0.00232;
  c = mat3(1.1271005818144368, -0.1413297634984383, -0.14132976349843826, -0.11060664309660323, 1.157823702216272, -0.11060664309660294, -0.016493938717834573, -0.016493938717834257, 1.2519364065950405) * c;
  c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 1.084);
  c = mat3(1.6605, -0.1246, -0.0182, -0.5876, 1.1329, -0.1006, -0.0728, -0.0083, 1.1187) * pow(max(c, 0.0), vec3(2.2));
  return clamp(c, 0.0, 1.0);
}
vec3 toSrgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }

uniform sampler2D uHdr;
uniform sampler2D uBloom;
uniform float uBloomMix;
uniform vec4 uGlare;         // the sun on the screen, the shape of the frame, how much it dazzles
uniform float uExposure;
uniform float uContrast;
uniform float uSat;
uniform vec3 uShadowTint;
uniform vec3 uHighTint;
uniform float uVignette;
uniform float uFilm;
varying vec2 vUv;
float tri(vec2 p) { float a = fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); float b = fract(sin(dot(p + 0.37, vec2(39.3468, 11.135))) * 24634.6345); return a + b - 1.0; }
void main() {
  vec3 c = texture(uHdr, vUv).rgb;
  vec3 b = texture(uBloom, vUv).rgb;
  // Near the sun its light spills over every edge, and fades with distance from it.
  float glare = uGlare.w * exp(-length((vUv - uGlare.xy) * vec2(uGlare.z, 1.0)) / 0.11);
  c = (mix(c, b, uBloomMix) + b * glare) * uExposure;
  vec2 q = vUv - 0.5;
  c *= 1.0 - uVignette * dot(q, q) * 1.6;
  c = uFilm > 0.0 ? agx(c, uFilm) : neutral(max(c, 0.0));
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c *= mix(uShadowTint, uHighTint, smoothstep(0.02, 0.5, l));
  c = mix(vec3(l), c, uSat);
  c = toSrgb(clamp(c, 0.0, 1.0));
  vec3 s = c * c * (3.0 - 2.0 * c);
  c = mix(c, s, uContrast);
  c += tri(gl_FragCoord.xy) / 255.0;
  gl_FragColor = vec4(c, 1.0);
}
`,rd=[`shell`,`cover`,`wake`,`reflection`,`floor`,`main`,`volume`,`composite`,`weather`,`bloom+grade`],id=class{gl;ext;pending=[];samples=Object.fromEntries(rd.map(e=>[e,[]]));open=null;enabled=!1;constructor(e){this.gl=e,this.ext=e.getExtension(`EXT_disjoint_timer_query_webgl2`)}get available(){return!!this.ext}begin(e){if(!this.enabled||!this.ext)return;let t=this.gl.createQuery();this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT,t),this.open=t,this.pending.push({name:e,query:t})}end(){this.open&&=(this.gl.endQuery(this.ext.TIME_ELAPSED_EXT),null)}poll(){if(!this.waiting)return;let e=this.gl.getParameter(this.ext.GPU_DISJOINT_EXT);for(;this.pending.length;){let{name:t,query:n}=this.pending[0];if(!this.gl.getQueryParameter(n,this.gl.QUERY_RESULT_AVAILABLE))break;let r=this.gl.getQueryParameter(n,this.gl.QUERY_RESULT);e||this.samples[t].push(r/1e6),this.gl.deleteQuery(n),this.pending.shift()}}get waiting(){return this.pending.length>0}reset(){for(let e of rd)this.samples[e]=[]}},ad=1.35,od=new A(0,0,0);function sd(e,t,n=!1){if(!e)return!1;let r=e.elements,i=t.matrixWorld.elements;return Math.hypot(r[12]-i[12],r[13]-i[13],r[14]-i[14])<(n?20:.02*Math.max(i[13],25))&&r[8]*i[8]+r[9]*i[9]+r[10]*i[10]>.99}var cd=class{renderer;quality;shared;scene=new x;mirror=new r;timers;wake;samples=new nl;sky;main;refl;talls=[];floor;floorTalls=[];floorCam=new ur;vol;hdr;downs=[];ups=[];shadow;volume;composite;tall;down;up;final;upscale;picture=null;scenery=null;plan=null;grade=null;sea;placeScene=new x;placeMirror=new r;weather=null;loading=0;failed;beginning=null;begun=!1;after=null;plain=()=>{};shadowStale=!1;generation=0;skyReady=!1;nextSky=null;textures=new Map;takes;width=1;height=1;shadowCam=new j;shadowDepth=new er;invVP=new F;vpDir=new F;seaEye=null;floorEye=null;odd=!1;glare=new E;shown;constructor(e,t){this.renderer=e,this.quality=t,e.autoClear=!1,this.takes=co(n=>{n.anisotropy=Math.min(n.anisotropy,t.surface),e.initTexture(n);let{width:r,height:i}=n.image;n.image.close(),n.image={width:r,height:i}}),this.timers=new id(e.getContext()),this.shadow=new L(t.shadowMap,t.shadowMap,{depthBuffer:!0}),this.shadow.depthTexture=new ot(t.shadowMap,t.shadowMap,l),this.shadow.depthTexture.minFilter=this.shadow.depthTexture.magFilter=lr,this.shadowCam.layers.set(1),this.shared={uSea:{value:1},uSunDir:{value:new E(0,1,0)},uSunCol:{value:new A},uSunSize:{value:.01},uSunDisc:{value:1},uSunDraw:{value:1},uHazeDir:{value:new E(0,1,0)},uHazeSun:{value:new A},uSunPath:{value:0},uCanopyFront:{value:-85},uGlint:{value:new A(0,0,0)},uShafts:{value:+!!t.shaftSteps},uAmb:{value:new A},uGround:{value:new A},uB0:{value:new E},uH0:{value:1e3},uA0:{value:new A},uG0:{value:.7},uGlow0:{value:new A(0,0,0)},uB1:{value:new E},uGlow1:{value:new A(0,0,0)},uCast:{value:new C(0,1,0,1)},uToward:{value:new A(1,1,1)},uAway:{value:new A(1,1,1)},uSkyRim:{value:0},uShelter:{value:new C(0,0,0,0)},uTime:{value:0},uReversed:{value:+!!e.capabilities.reversedDepthBuffer},uNoise2:{value:sc()},uShadow:{value:this.shadow.depthTexture},uShadowMat:{value:new F},uShadowTexel:{value:1/t.shadowMap},uShadowBias:{value:1e-4},uReflect:{value:0},uPlane:{value:0},uMirror:{value:null},uMirrorTall:{value:null},uMirrorTaller:{value:null},uMirrorVP:{value:this.vpDir},uFloor:{value:null},uFloorTall:{value:null},uFloorVP:{value:new F},uFloorOn:{value:0},uAbsorb:{value:new E},uPxPerRad:{value:1e3},uPano:{value:new dr(new Uint8Array([0,0,0,255]),1,1)},uNextSky:{value:null},uSkyMix:{value:new w},uPanoInfo:{value:new C(0,0,1,1)},uPanoTint:{value:new C(1,1,1,0)},uPanoW:{value:1},uBake:{value:1},uBaked:{value:0},uRise:{value:0},uRoof:{value:new C(1,0,0,0)},uDust:{value:null},uWave:{value:new C(0,0,1,0)},uWaveSize:{value:new E},uHulls:{value:[new C,new C,new C]},uLampAt:{value:new E(0,-1e4,0)},uLampWay:{value:new E(0,0,1)},uLampCol:{value:new A(0,0,0)},uBody:{value:new C(0,-1e4,0,1)}},this.shared.uPano.value.needsUpdate=!0;let n=new L(2048,2048,{depthBuffer:!1,generateMipmaps:!0,minFilter:T}),r=new G(ls,{});r.render(e,n),r.material.dispose(),this.shared.uDust.value=n.texture,this.sky=new M(new R(2,2),new f({uniforms:{...this.shared,uPx:{value:.001}},vertexShader:su,fragmentShader:cu,depthWrite:!1})),this.sky.frustumCulled=!1,this.sky.renderOrder=1e3,this.scene.add(this.sky,this.mirror),this.placeScene.add(this.placeMirror),this.volume=new G(lu,{...this.shared,uDepth:{value:null},uInvVP:{value:this.invVP},uCam:{value:new E},uShaftSteps:{value:t.shaftSteps}}),this.sea={TAPS:t.sea.mirror,SHADES:t.sea.shade},this.composite=new G(uu,{...this.shared,uScene:{value:null},uDepth:{value:null},uRefl:{value:null},uTall:{value:null},uTaller:{value:null},uVol:{value:null},uWake:{value:null},uInvVP:{value:this.invVP},uVPDir:{value:this.vpDir},uCam:{value:new E},uPx:{value:.001},uVolTexel:{value:new w},uChop:{value:as(t.anisotropy)},uWind:{value:0},uRipple:{value:1},uGust:{value:300},uFilmed:{value:.02},uScatter:{value:new E},uBasin:{value:new C},uRain:{value:0},uSwell:{value:new C},uCalm:{value:new C},uCalmBy:{value:0},uWakeInfo:{value:new C},uReflSize:{value:1},uStreak:{value:1},uFar:{value:0}}),this.composite.material.defines=this.sea,this.tall=new G(du,{uSrc:{value:null},uTexel:{value:1}}),this.down=new G(ed,{uSrc:{value:null},uTexel:{value:new w},uKaris:{value:0}}),this.up=new G(td,{uSmall:{value:null},uSame:{value:null},uTexel:{value:new w},uWeight:{value:1}}),this.final=new G(nd,{uHdr:{value:null},uBloom:{value:null},uBloomMix:{value:.05},uGlare:{value:new C},uExposure:{value:1},uContrast:{value:.3},uSat:{value:1},uShadowTint:{value:new A(1,1,1)},uHighTint:{value:new A(1,1,1)},uVignette:{value:.3},uFilm:{value:0}}),this.upscale=new G(cl,{uPicture:{value:null}}),this.wake=new lc(t.wakeCells,t.wakeCells===512?384:256)}texture(e){let t=this.textures.get(e);return t||(t=so(`/cyberworlds/`+e,{flipY:!0,repeat:`across`},this.takes).come,this.textures.set(e,t)),t}get ready(){if(this.failed)throw this.failed;return this.begun&&this.loading===0}async whole(){await this.beginning,await this.afterFirst()}afterFirst(){return this.after??=(()=>{this.plain(!1);let e=this.build(this.scene);return this.plain(!0),Promise.all([e.then(()=>this.plain(!1)),rs()])})()}build(...e){let t=this.renderer,n=new ur,r=t.getRenderTarget();t.setRenderTarget(this.shadow);let i=e.map(e=>t.compileAsync(e,n));return t.setRenderTarget(r),Promise.all(i)}async begin(){this.samples.adopt(this.scene),this.plain=ts(),this.plain(!0);let e=[];this.scene.traverseVisible(t=>`material`in t&&e.push(t));let t=new x().add(new M(new R,this.shadowDepth),new y(new R,this.shadowDepth,1)),n=[this.volume,this.composite,this.tall,this.down,this.up,...this.quality.scale<1?[this.final]:[]],r=this.build(...e,t,this.wake.scene,...this.weather?.scenes??[],...n.map(e=>e.scene));this.renderer.setRenderTarget(null);let i=this.renderer.compileAsync((this.quality.scale<1?this.upscale:this.final).scene,new ur);await Promise.all([r,i,lo()]),this.begun=!0}setSize(e,t){this.width=Math.max(1,Math.round(e*this.quality.scale)),this.height=Math.max(1,Math.round(t*this.quality.scale)),this.seaEye=this.floorEye=null;for(let e of[this.main,this.refl,this.floor,this.vol,this.hdr,this.picture,...this.floorTalls,...this.talls,...this.downs,...this.ups])e?.dispose();let n={type:P,format:u,minFilter:v,magFilter:v,generateMipmaps:!1};this.main=new L(this.width,this.height,{...n,samples:this.quality.msaa,depthBuffer:!0}),this.main.depthTexture=new ot(this.width,this.height,l);let r=Math.round(this.width*this.quality.reflection),i=Math.round(this.height*this.quality.reflection);this.refl=new L(r,i,{...n,depthBuffer:!0}),this.talls=[4,16].map(e=>new L(r,Math.ceil(i/e),{...n,depthBuffer:!1}));let a=Math.round(this.width*this.quality.floor),o=Math.round(this.height*this.quality.floor*ad);this.floor=new L(a,o,{...n,depthBuffer:!0}),this.floorTalls=[4,16].map(e=>new L(a,Math.ceil(o/e),{...n,depthBuffer:!1})),this.vol=new L(Math.round(this.width*this.quality.volume),Math.round(this.height*this.quality.volume),{...n,depthBuffer:!1}),this.hdr=new L(this.width,this.height,{...n,depthBuffer:!1}),this.picture=this.quality.scale<1?new L(this.width,this.height,{...n,depthBuffer:!1}):null;let s=this.renderer.extensions.has(`EXT_color_buffer_float`)?{...n,type:nt,format:c,depthBuffer:!1}:{...n,depthBuffer:!1};this.downs=[],this.ups=[];let d=this.width,f=this.height;for(let e=0;e<this.quality.bloomLevels;e++)d=Math.max(1,d>>1),f=Math.max(1,f>>1),this.downs.push(new L(d,f,s)),this.ups.push(new L(d,f,s));this.composite.u.uVolTexel.value.set(1/this.vol.width,1/this.vol.height),this.scenery?.cover?.setSize(this.width,this.height)}teach({cover:e,shore:t}){let n=this.composite.material;e&&Object.assign(n.uniforms,e.uniforms),this.plan?.dispose(),this.plan=t?ol(this.renderer,t):null,t&&Object.assign(n.uniforms,{uShore:{value:this.plan.texture},uShoreOver:{value:new E(...t.over)}}),n.defines={...this.sea,...e&&{COVER:1},...t&&{SHORE:1}},n.fragmentShader=uu.replace(`COVER_GLSL`,e?.glsl??``).replace(`SHORE_GLSL`,t?sl:``),n.needsUpdate=!0,e?.setSize(this.width,this.height)}setWorld(e,t){this.scenery&&this.mirror.remove(this.scenery.group),(this.scenery?.cover!==t.cover||this.scenery?.shore!==t.shore)&&this.teach(t),this.scenery=t,this.shared.uSea.value=+(t.waterline===void 0),t.ownSky?this.sky.removeFromParent():this.sky.parent||this.scene.add(this.sky),this.mirror.add(t.group),da(this.sky,...t.shell),t.group.traverse(e=>{for(let t of Object.values(e.material?.uniforms??{}))t.value?.isTexture&&(t.value.anisotropy=Math.min(t.value.anisotropy,this.quality.surface))});let n=this.shared,r=e.sun;this.tune(e);let i=++this.generation;this.weather?.dispose();let a=e.weather;this.weather=a&&(a.falls.length||a.plumes.length)?new au(this.shared,a):null;let o=e.sky;this.loading++,this.texture(o.file).then(e=>{this.loading--,i===this.generation&&(n.uPano.value=e,this.skyReady=!0,this.nextSky=null,n.uNextSky.value=null,n.uSkyMix.value.set(0,0),n.uPanoInfo.value.set(o.sunU,r.azimuth,90/(90+o.below),o.gain),n.uPanoTint.value.set(...o.tint??[1,1,1],o.grey??0),n.uPanoW.value=e.image.width)}).catch(e=>{this.failed=e});let s=this.composite.u;s.uBasin.value.set(...t.basin);let c=t.calm;s.uCalmBy.value=c?.share??0,c&&s.uCalm.value.set(c.x,c.z,...c.half),this.reshadow(),this.beginning??=this.begin().catch(e=>{this.failed=e})}tune(e){let t=this.shared,n=e.sun;t.uSunDir.value.set(...ca(n)),t.uSunCol.value.setRGB(...n.color),t.uHazeDir.value.copy(t.uSunDir.value),t.uHazeSun.value.copy(t.uSunCol.value),t.uSunSize.value=n.size,t.uSunDisc.value=n.disc,t.uSunDraw.value=+!n.hidden,t.uAmb.value.setRGB(...e.ambient),t.uGround.value.setRGB(...e.ground),t.uB0.value.set(...e.haze.extinction),t.uH0.value=e.haze.height,t.uA0.value.setRGB(...e.haze.albedo),t.uG0.value=e.haze.g,t.uGlow0.value.setRGB(...e.haze.glow??[0,0,0]),t.uB1.value.set(...e.veil?.extinction??[0,0,0]),t.uGlow1.value.setRGB(...e.veil?.glow??[0,0,0]);let r=e.haze.cast;r?.way?t.uCast.value.set(...new E(...r.way).normalize().toArray(),r.close):t.uCast.value.set(...ca(n),r?.close??1),t.uToward.value.setRGB(...r?.toward??[1,1,1]),t.uAway.value.setRGB(...r?.away??[1,1,1]),t.uSkyRim.value=e.veil?.rim??0,t.uAbsorb.value.set(...e.water.absorb),t.uBake.value=e.bake;let i=this.composite.u,a=e.water;i.uRipple.value=a.ripple,i.uGust.value=a.gust,i.uFilmed.value=a.film??.02,i.uScatter.value.set(...a.scatter),i.uRain.value=a.rain,i.uSwell.value.set(a.swell.amplitude,Math.PI*2/a.swell.length,a.swell.heading,0),i.uWind.value=a.wind,this.grade=e.grade}relight(e){if(!this.skyReady)return;this.tune(e);let t=this.shared;t.uPanoInfo.value.w=e.sky.gain,t.uPanoTint.value.set(...e.sky.tint??[1,1,1],e.sky.grey??0)}turn(e,t,n){this.weather?.thin(n);let r=this.shared.uSkyMix.value;if(r.set(t,this.shared.uNextSky.value?e.gain:0),this.nextSky===e.file)return;this.nextSky=e.file,r.y=0,this.loading++;let i=this.generation;this.texture(e.file).then(t=>{this.loading--,this.generation===i&&this.nextSky===e.file&&(this.shared.uNextSky.value=t,r.y=e.gain)}).catch(e=>{this.failed=e})}reshadow(){this.shadowStale=!0}drawShadow(){this.shadowStale=!1;let e=this.scenery.bounds,t=this.shared.uSunDir.value.clone(),n=this.shadowCam,r=e.radius,i=2*r+20;Object.assign(n,{left:-r,right:r,top:r,bottom:-r,near:0,far:i}),n.position.copy(e.center).addScaledVector(t,r+10),n.up.set(0,1,0),n.lookAt(e.center),n.updateMatrixWorld(),n.updateProjectionMatrix();let a=this.shared;a.uShadowBias.value=3/i;let o=[];this.scene.traverse(e=>{e instanceof M&&e.layers.isEnabled(1)&&(o.push([e,e.material]),e.material=e.customDepthMaterial??this.shadowDepth)}),this.sky.visible=!1,this.scene.updateMatrixWorld(!0),this.renderer.setRenderTarget(this.shadow),this.renderer.setClearColor(0xffffff,1),this.renderer.clear(!0,!0,!0),this.renderer.render(this.scene,n);let s=a.uReversed.value?[1,0]:[.5,.5];a.uShadowMat.value.set(.5,0,0,.5,0,.5,0,.5,0,0,s[0],s[1],0,0,0,1).multiply(n.projectionMatrix).multiply(n.matrixWorldInverse);for(let[e,t]of o)e.material=t;this.sky.visible=!0,this.renderer.setRenderTarget(null)}async profile(e,t=60){let n=e=>{let t=Math.floor(e.length/10),n=[...e].sort((e,t)=>e-t).slice(t,e.length-t);return n.reduce((e,t)=>e+t,0)/Math.max(n.length,1)},r=()=>new Promise(e=>requestAnimationFrame(e)),{port1:i,port2:a}=new MessageChannel,o=()=>new Promise(e=>{i.onmessage=()=>e(),a.postMessage(0)});this.timers.enabled=!0,this.timers.reset();let s=this.renderer.getContext(),c=[],l=[],u=null;await r();let d=performance.now();for(let n=0;n<t;n++){let t=performance.now();e(),l.push(performance.now()-t);let n=s.fenceSync(s.SYNC_GPU_COMMANDS_COMPLETE,0);for(s.flush(),await r();u&&s.getSyncParameter(u,s.SYNC_STATUS)!==s.SIGNALED;)await o();u&&s.deleteSync(u),u=n;let i=performance.now();c.push(i-d),d=i}for(let e=0;e<600&&this.timers.waiting;e++)await r(),this.timers.poll();this.timers.enabled=!1,i.close();let f=Object.fromEntries(rd.map(e=>[e,+n(this.timers.samples[e]).toFixed(3)])),p=this.timers.samples.main.map((e,t)=>rd.reduce((e,n)=>e+(this.timers.samples[n][t]??0),0)),m=+Object.values(f).reduce((e,t)=>e+t,0).toFixed(3),{info:h}=this.renderer;return h.autoReset=!1,h.reset(),e(),h.autoReset=!0,{available:this.timers.available,ms:{...f,total:m},frame:+n(c).toFixed(2),late:+(p.sort((e,t)=>e-t)[Math.floor(p.length*.95)]??0).toFixed(2),page:+n(l).toFixed(2),calls:h.render.calls,triangles:h.render.triangles}}markFirst(){let e=this.renderer.getContext();this.shown&&e.getSyncParameter(this.shown,e.SYNC_STATUS)===e.SIGNALED&&(e.deleteSync(this.shown),this.shown=null,performance.mark(`first view`),this.afterFirst())}flip(e,t=this.mirror){this.shared.uReflect.value=e===null?0:1,this.shared.uPlane.value=e??0,t.scale.y=e===null?1:-1,t.position.y=2*(e??0),t.updateMatrixWorld(!0)}smear(e,t){this.tall.u.uSrc.value=e.texture,this.tall.u.uTexel.value=1/e.height,this.tall.render(this.renderer,t)}setSwell(e){e&&this.shared.uWave.value.set(e.x,e.z,e.dx,e.dz),this.shared.uWaveSize.value.set(e?.height??0,e?.reach??1,Math.min(1,(e?.height??0)/3))}render(e,t,n,r){this.begun&&(this.timers.poll(),this.markFirst(),this.timers.begin(`wake`),this.scenery?.waterline===void 0&&this.wake.update(this.renderer,n,r.x,r.z,r.heading,r.halfLength,r.onWater),this.timers.end(),this.expose(e,t,n===0),this.finish(this.hdr.texture,this.grade,e))}expose(e,t,n=!1){let r=this.shared;this.scenery?.meet?.(e.position),this.shadowStale&&this.drawShadow();let i=this.renderer;r.uTime.value=t,e.updateMatrixWorld();let a=this.height/(2*Math.tan(e.fov*Math.PI/360));r.uPxPerRad.value=a,this.sky.material.uniforms.uPx.value=1/a,this.samples.adopt(this.scene),i.setClearColor(0,1);let o=this.scenery?.cover;o&&(this.timers.begin(`cover`),o.draw(i,e),this.timers.end());let s=this.scenery?.floor;r.uFloorOn.value=s&&e.position.y>s.y?1-cr.smoothstep(s.over.distanceToPoint(e.position),s.near,s.near*1.5):0;let c=s&&r.uFloorOn.value>0;this.odd=!this.odd;let l=n||!this.quality.turns||this.odd||!sd(this.seaEye,e,this.scenery?.rough),u=c&&(n||!this.quality.turns||!this.odd||!sd(this.floorEye,e));this.invVP.copy(e.projectionMatrix).multiply(e.matrixWorldInverse).invert();let d=this.scenery?.waterline;if(r.uMirror.value=r.uMirrorTall.value=r.uMirrorTaller.value=null,this.timers.begin(`reflection`),l&&(this.flip(d??0),i.setRenderTarget(this.refl),i.clear(!0,!0,!1),this.scenery.group.visible=e.position.y<(this.scenery.mirrorBelow??1/0),this.scenery.mirrors?.(!0),this.samples.mirrored(()=>i.render(this.scene,e)),this.scenery.mirrors?.(!1),this.scenery.group.visible=!0,this.weather?.drawMirror(i,e,t,this.refl),this.smear(this.refl,this.talls[0]),this.smear(this.talls[0],this.talls[1]),(this.seaEye??=new F).copy(e.matrixWorld),this.vpDir.copy(e.matrixWorldInverse).setPosition(0,0,0).premultiply(e.projectionMatrix)),r.uMirror.value=this.refl.texture,r.uMirrorTall.value=this.talls[0].texture,r.uMirrorTaller.value=this.talls[1].texture,this.timers.end(),this.timers.begin(`floor`),s&&u){let t=this.floorCam;t.copy(e,!1),t.fov=Math.atan(Math.tan(e.fov*Math.PI/360)*ad)*360/Math.PI,t.aspect=e.aspect/ad,t.updateProjectionMatrix(),t.updateMatrixWorld(),r.uFloorVP.value.copy(t.projectionMatrix).multiply(t.matrixWorldInverse),r.uFloor.value=r.uFloorTall.value=null,this.flip(s.y),i.setRenderTarget(this.floor),i.clear(!0,!0,!1),this.scenery.mirrors?.(!0),i.render(this.scene,t),this.scenery.mirrors?.(!1),this.smear(this.floor,this.floorTalls[0]),this.smear(this.floorTalls[0],this.floorTalls[1]),(this.floorEye??=new F).copy(e.matrixWorld),r.uFloor.value=this.floor.texture,r.uFloorTall.value=this.floorTalls[1].texture}(l||u)&&this.flip(null),this.timers.end(),this.timers.begin(`main`),this.main.resolveDepthBuffer=d===void 0||!!this.weather||!!o,i.setRenderTarget(this.main),i.clear(!0,!0,!1),this.samples.begin(),this.scenery?.singlePass?i.render(this.scene,e):this.samples.depthFirst(t=>{i.setRenderTarget(this.main),t&&(this.main.samples=0),i.render(this.scene,e),this.main.samples=this.quality.msaa}),this.samples.end(),this.timers.end(),this.timers.begin(`volume`);let f=this.volume.u;f.uDepth.value=this.main.depthTexture,f.uCam.value.copy(e.position),d===void 0&&r.uShafts.value!==0&&this.volume.render(i,this.vol),this.timers.end(),this.timers.begin(`composite`);let p=this.composite.u;p.uScene.value=this.main.texture,p.uDepth.value=this.main.depthTexture,p.uRefl.value=this.refl.texture,p.uTall.value=this.talls[0].texture,p.uTaller.value=this.talls[1].texture,p.uVol.value=this.vol.texture,p.uWake.value=this.wake.texture,p.uCam.value.copy(e.position),p.uPx.value=1/a,p.uStreak.value=a/this.height;let m=this.scenery?.bounds;p.uFar.value=m&&d===void 0?cr.smoothstep(m.center.distanceTo(e.position),m.radius*.8,m.radius*1.4):0,p.uReflSize.value=this.refl.height,p.uWakeInfo.value.set(this.wake.origin.x,this.wake.origin.y,this.wake.size,1/this.quality.wakeCells),this.composite.render(i,this.hdr),this.timers.end(),this.timers.begin(`weather`),this.weather?.draw(i,e,t,this.hdr,this.main.depthTexture,this.invVP,this.ups[0].texture),this.timers.end()}sceneOf(e){return e.root.parent!==this.placeMirror&&(this.placeMirror.clear().add(e.root),da(...e.shell??[e.root])),this.placeScene}renderPlace(e,t,n){let r=this.shared,i=this.renderer;this.timers.poll();let{window:a}=e;a?.stale&&(a.stale=!1,this.expose(a.camera,n),this.down.u.uSrc.value=this.hdr.texture,this.down.u.uTexel.value.set(1/this.width,1/this.height),this.down.u.uKaris.value=0,this.down.render(i,a.to)),r.uTime.value=n,t.updateMatrixWorld(),r.uPxPerRad.value=this.height/(2*Math.tan(t.fov*Math.PI/360));let o=this.sceneOf(e),s=r.uSunCol.value;r.uSunCol.value=od,i.setClearColor(0,1),this.timers.begin(`reflection`);let c=r.uFloor.value;r.uFloor.value=null,r.uMirror.value=null,e.mirror!==void 0&&(this.flip(e.mirror,this.placeMirror),i.setRenderTarget(this.refl),i.clear(!0,!0,!1),i.render(o,t),r.uFloor.value=this.refl.texture),this.flip(null,this.placeMirror),this.timers.end(),this.timers.begin(`main`),i.setRenderTarget(this.main),i.clear(!0,!0,!1),i.render(o,t),this.timers.end(),r.uFloor.value=c,r.uSunCol.value=s,this.finish(this.main.texture,e.grade)}finish(e,t,n){let r=this.renderer;this.timers.begin(`bloom+grade`);let i=e,a=this.width,o=this.height;this.downs.forEach((e,t)=>{this.down.u.uSrc.value=i,this.down.u.uTexel.value.set(1/a,1/o),this.down.u.uKaris.value=+(t===0),this.down.render(r,e),i=e.texture,a=e.width,o=e.height});let s=this.downs[this.downs.length-1].texture;for(let e=this.downs.length-2;e>=0;e--){let t=this.downs[e+1];this.up.u.uSmall.value=s,this.up.u.uSame.value=this.downs[e].texture,this.up.u.uTexel.value.set(1/t.width,1/t.height),this.up.u.uWeight.value=.85,this.up.render(r,this.ups[e]),s=this.ups[e].texture}let c=this.final.u;if(c.uBloomMix.value=t.bloom,c.uExposure.value=t.exposure*((n&&this.scenery?.opens?.(n.position))??1),c.uContrast.value=t.contrast,c.uSat.value=t.saturation,c.uShadowTint.value.setRGB(...t.shadows),c.uHighTint.value.setRGB(...t.highlights),c.uVignette.value=t.vignette,c.uFilm.value=t.film??0,c.uHdr.value=e,c.uBloom.value=s,c.uGlare.value.set(0,0,1,0),n){let e=this.shared,t=this.glare.copy(e.uSunDir.value).transformDirection(n.matrixWorldInverse),r=e.uSunDraw.value*cr.smoothstep(-t.z,.1,.4);t.applyMatrix4(n.projectionMatrix),c.uGlare.value.set(t.x*.5+.5,t.y*.5+.5,n.aspect,r*.1)}this.final.render(r,this.picture),this.picture&&(this.upscale.u.uPicture.value=this.picture.texture,this.upscale.render(r,null)),this.timers.end();let l=r.getContext();this.shown===void 0&&this.ready&&(this.shown=l.fenceSync(l.SYNC_GPU_COMMANDS_COMPLETE,0))}},ld=(function(){var e=new Uint8Array([0,97,115,109,1,0,0,0,1,4,1,96,0,0,3,3,2,0,0,5,3,1,0,1,12,1,0,10,22,2,12,0,65,0,65,0,65,0,252,10,0,0,11,7,0,65,0,253,15,26,11]),t=new Uint8Array([32,0,65,2,1,106,34,33,3,128,11,4,13,64,6,253,10,7,15,116,127,5,8,12,40,16,19,54,20,9,27,255,113,17,42,67,24,23,146,148,18,14,22,45,70,69,56,114,101,21,25,63,75,136,108,28,118,29,73,115]);if(typeof WebAssembly!=`object`)return{supported:!1};var n=WebAssembly.validate(e)?a(`b9H79TebbbeKl9Gbb9Gvuuuuueu9Giuuub9Geueuixkbbebeeddddilve9Weeeviebeoweuecj:Gdkr;Neqo9TW9T9VV95dbH9F9F939H79T9F9J9H229F9Jt9VV7bb8A9TW79O9V9Wt9F9KW9J9V9KW9wWVtW949c919M9MWVbdY9TW79O9V9Wt9F9KW9J9V9KW69U9KW949c919M9MWVblE9TW79O9V9Wt9F9KW9J9V9KW69U9KW949tWG91W9U9JWbvL9TW79O9V9Wt9F9KW9J9V9KWS9P2tWV9p9JtboK9TW79O9V9Wt9F9KW9J9V9KWS9P2tWV9r919HtbrL9TW79O9V9Wt9F9KW9J9V9KWS9P2tWVT949WbwY9TW79O9V9Wt9F9KW9J9V9KWS9P2tWVJ9V29VVbDl79IV9Rbqq:I9Dklbzik94evu8Jjjjjbcz9Rhbcbheincbhdcbhiinabcwfadfaicjuaead4ceGglE86bbaialfhiadcefgdcw9hmbkaeai86b:q:W:cjbaecitab8Piw83i:q:G:cjbaecefgecjd9hmbkk:SBlEud97dur978Jjjjjbcj;kb9Rgv8Kjjjjbc9:hodnalTmbcuhoaiRbbgrc;WeGc:Ge9hmbarcsGgwce0mbc9:hoalcufadcd4cbawEgDadfgrcKcaawEgqaraq0Egk6mbaialfgxar9RhodnadTgmmbavaoad;8qbbkaicefhPcj;abad9Uc;WFbGcjdadca0EhsdndndnadTmbaoadfhzcbhHinaeaH9nmdaxaP9RaD6miabaHad2fgOavcjdfasaeaH9RaHasfae6EgAaAcsfgoc9WGgCSEhXaPaDfhQaocl4cifcd4hLavcj;cbfaCcetfhKavcj;cbfaCci2fhYavcj;cbfaCfh8AcbhEaoc;ab6h3incbh5dnawTmbaPaEcd4fRbbh5kcbh8Eavcj;cbfh8Findndndndna5a8Ecet4ciGgoc9:fPdebdkaxaQ9RaC6mwdnaCTmbavcj;cbfa8EaC2faQaC;8qbbkaQaAfhQxdkaCTmeavcj;cbfa8EaC2fcbaC;8kbxekaxaQ9RaL6moaoclVcbawEhraQaLfhocbhidna3mbaxao9Rc;Gb6mbcbhlina8FalfhidndndndndndnaQalco4fRbbgqciGarfPDbedibledibkaipxbbbbbbbbbbbbbbbbpklbxlkaiaopbblaopbbbgaclp:meaapmbzeHdOiAlCvXoQrLgacdp:meaapmbzeHdOiAlCvXoQrLpxiiiiiiiiiiiiiiiip9oghpxiiiiiiiiiiiiiiiip8Jgap5b9cjF;8;4;W;G;ab9:9cU1:Nggcitpbi:q:G:cjbagRb:q:W:cjbggpsaap5e9cjF;8;4;W;G;ab9:9cU1:Ng8Jcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPahaap9spklbagaoclffa8JRb:q:W:cjbfhoxikaiaopbbwaopbbbgaclp:meaapmbzeHdOiAlCvXoQrLpxssssssssssssssssp9oghpxssssssssssssssssp8Jgap5b9cjF;8;4;W;G;ab9:9cU1:Nggcitpbi:q:G:cjbagRb:q:W:cjbggpsaap5e9cjF;8;4;W;G;ab9:9cU1:Ng8Jcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPahaap9spklbagaocwffa8JRb:q:W:cjbfhoxdkaiaopbbbpklbaoczfhoxekaiaopbbdaoRbbggcitpbi:q:G:cjbagRb:q:W:cjbggpsaoRbeg8Jcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPpklbagaocdffa8JRb:q:W:cjbfhokdndndndndndnaqcd4ciGarfPDbedibledibkaiczfpxbbbbbbbbbbbbbbbbpklbxlkaiczfaopbblaopbbbgaclp:meaapmbzeHdOiAlCvXoQrLgacdp:meaapmbzeHdOiAlCvXoQrLpxiiiiiiiiiiiiiiiip9oghpxiiiiiiiiiiiiiiiip8Jgap5b9cjF;8;4;W;G;ab9:9cU1:Nggcitpbi:q:G:cjbagRb:q:W:cjbggpsaap5e9cjF;8;4;W;G;ab9:9cU1:Ng8Jcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPahaap9spklbagaoclffa8JRb:q:W:cjbfhoxikaiczfaopbbwaopbbbgaclp:meaapmbzeHdOiAlCvXoQrLpxssssssssssssssssp9oghpxssssssssssssssssp8Jgap5b9cjF;8;4;W;G;ab9:9cU1:Nggcitpbi:q:G:cjbagRb:q:W:cjbggpsaap5e9cjF;8;4;W;G;ab9:9cU1:Ng8Jcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPahaap9spklbagaocwffa8JRb:q:W:cjbfhoxdkaiczfaopbbbpklbaoczfhoxekaiczfaopbbdaoRbbggcitpbi:q:G:cjbagRb:q:W:cjbggpsaoRbeg8Jcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPpklbagaocdffa8JRb:q:W:cjbfhokdndndndndndnaqcl4ciGarfPDbedibledibkaicafpxbbbbbbbbbbbbbbbbpklbxlkaicafaopbblaopbbbgaclp:meaapmbzeHdOiAlCvXoQrLgacdp:meaapmbzeHdOiAlCvXoQrLpxiiiiiiiiiiiiiiiip9oghpxiiiiiiiiiiiiiiiip8Jgap5b9cjF;8;4;W;G;ab9:9cU1:Nggcitpbi:q:G:cjbagRb:q:W:cjbggpsaap5e9cjF;8;4;W;G;ab9:9cU1:Ng8Jcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPahaap9spklbagaoclffa8JRb:q:W:cjbfhoxikaicafaopbbwaopbbbgaclp:meaapmbzeHdOiAlCvXoQrLpxssssssssssssssssp9oghpxssssssssssssssssp8Jgap5b9cjF;8;4;W;G;ab9:9cU1:Nggcitpbi:q:G:cjbagRb:q:W:cjbggpsaap5e9cjF;8;4;W;G;ab9:9cU1:Ng8Jcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPahaap9spklbagaocwffa8JRb:q:W:cjbfhoxdkaicafaopbbbpklbaoczfhoxekaicafaopbbdaoRbbggcitpbi:q:G:cjbagRb:q:W:cjbggpsaoRbeg8Jcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPpklbagaocdffa8JRb:q:W:cjbfhokdndndndndndnaqco4arfPDbedibledibkaic8Wfpxbbbbbbbbbbbbbbbbpklbxlkaic8Wfaopbblaopbbbgaclp:meaapmbzeHdOiAlCvXoQrLgacdp:meaapmbzeHdOiAlCvXoQrLpxiiiiiiiiiiiiiiiip9oghpxiiiiiiiiiiiiiiiip8Jgap5b9cjF;8;4;W;G;ab9:9cU1:Ngicitpbi:q:G:cjbaiRb:q:W:cjbgipsaap5e9cjF;8;4;W;G;ab9:9cU1:Ngqcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPahaap9spklbaiaoclffaqRb:q:W:cjbfhoxikaic8Wfaopbbwaopbbbgaclp:meaapmbzeHdOiAlCvXoQrLpxssssssssssssssssp9oghpxssssssssssssssssp8Jgap5b9cjF;8;4;W;G;ab9:9cU1:Ngicitpbi:q:G:cjbaiRb:q:W:cjbgipsaap5e9cjF;8;4;W;G;ab9:9cU1:Ngqcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPahaap9spklbaiaocwffaqRb:q:W:cjbfhoxdkaic8Wfaopbbbpklbaoczfhoxekaic8WfaopbbdaoRbbgicitpbi:q:G:cjbaiRb:q:W:cjbgipsaoRbegqcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPpklbaiaocdffaqRb:q:W:cjbfhokalc;abfhialcjefaC0meaihlaxao9Rc;Fb0mbkkdnaiaC9pmbaici4hlinaxao9RcK6mwa8FaifhqdndndndndndnaQaico4fRbbalcoG4ciGarfPDbedibledibkaqpxbbbbbbbbbbbbbbbbpkbbxlkaqaopbblaopbbbgaclp:meaapmbzeHdOiAlCvXoQrLgacdp:meaapmbzeHdOiAlCvXoQrLpxiiiiiiiiiiiiiiiip9oghpxiiiiiiiiiiiiiiiip8Jgap5b9cjF;8;4;W;G;ab9:9cU1:Nggcitpbi:q:G:cjbagRb:q:W:cjbggpsaap5e9cjF;8;4;W;G;ab9:9cU1:Ng8Jcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPahaap9spkbbagaoclffa8JRb:q:W:cjbfhoxikaqaopbbwaopbbbgaclp:meaapmbzeHdOiAlCvXoQrLpxssssssssssssssssp9oghpxssssssssssssssssp8Jgap5b9cjF;8;4;W;G;ab9:9cU1:Nggcitpbi:q:G:cjbagRb:q:W:cjbggpsaap5e9cjF;8;4;W;G;ab9:9cU1:Ng8Jcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPahaap9spkbbagaocwffa8JRb:q:W:cjbfhoxdkaqaopbbbpkbbaoczfhoxekaqaopbbdaoRbbggcitpbi:q:G:cjbagRb:q:W:cjbggpsaoRbeg8Jcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPpkbbagaocdffa8JRb:q:W:cjbfhokalcdfhlaiczfgiaC6mbkkaohQaoTmoka8FaCfh8Fa8Ecefg8Ecl9hmbkdndndndnawTmbazaEcd4fRbbglciGPlbedwbkaCTmdaXaEfhlavaEfpbdbh8Kcbhoinalavcj;cbfaofpblbg8La8Aaofpblbg8MpmbzeHdOiAlCvXoQrLg8NaKaofpblbgyaYaofpblbg8PpmbzeHdOiAlCvXoQrLgIpmbezHdiOAlvCXorQLgacep9Taapxeeeeeeeeeeeeeeeeghp9op9Hp9rgaa8Kp9Ug8Kp9Abbbaladfgla8Kaaaapmlvorlvorlvorlvorp9Ug8Kp9Abbbaladfgla8KaaaapmwDqkwDqkwDqkwDqkp9Ug8Kp9Abbbaladfgla8KaaaapmxmPsxmPsxmPsxmPsp9Ug8Kp9Abbbaladfgla8Ka8NaIpmwDKYqk8AExm35Ps8E8Fgacep9Taaahp9op9Hp9rgap9Ug8Kp9Abbbaladfgla8Kaaaapmlvorlvorlvorlvorp9Ug8Kp9Abbbaladfgla8KaaaapmwDqkwDqkwDqkwDqkp9Ug8Kp9Abbbaladfgla8KaaaapmxmPsxmPsxmPsxmPsp9Ug8Kp9Abbbaladfgla8Ka8La8MpmwKDYq8AkEx3m5P8Es8Fg8Laya8PpmwKDYq8AkEx3m5P8Es8Fg8MpmbezHdiOAlvCXorQLgacep9Taaahp9op9Hp9rgap9Ug8Kp9Abbbaladfgla8Kaaaapmlvorlvorlvorlvorp9Ug8Kp9Abbbaladfgla8KaaaapmwDqkwDqkwDqkwDqkp9Ug8Kp9Abbbaladfgla8KaaaapmxmPsxmPsxmPsxmPsp9Ug8Kp9Abbbaladfgla8Ka8La8MpmwDKYqk8AExm35Ps8E8Fgacep9Taaahp9op9Hp9rgap9Ughp9Abbbaladfglahaaaapmlvorlvorlvorlvorp9Ughp9AbbbaladfglahaaaapmwDqkwDqkwDqkwDqkp9Ughp9AbbbaladfglahaaaapmxmPsxmPsxmPsxmPsp9Ug8Kp9AbbbaladfhlaoczfgoaC6mbxikkaCTmeaXaEfhlavaEfpbdbh8Kcbhoinalavcj;cbfaofpblbg8La8Aaofpblbg8MpmbzeHdOiAlCvXoQrLg8NaKaofpblbgyaYaofpblbg8PpmbzeHdOiAlCvXoQrLgIpmbezHdiOAlvCXorQLgacep:neaapxebebebebebebebebghp9op:bep9rgaa8Kp:oeg8Kp9Abbbaladfgla8Kaaaapmlvorlvorlvorlvorp:oeg8Kp9Abbbaladfgla8KaaaapmwDqkwDqkwDqkwDqkp:oeg8Kp9Abbbaladfgla8KaaaapmxmPsxmPsxmPsxmPsp:oeg8Kp9Abbbaladfgla8Ka8NaIpmwDKYqk8AExm35Ps8E8Fgacep:neaaahp9op:bep9rgap:oeg8Kp9Abbbaladfgla8Kaaaapmlvorlvorlvorlvorp:oeg8Kp9Abbbaladfgla8KaaaapmwDqkwDqkwDqkwDqkp:oeg8Kp9Abbbaladfgla8KaaaapmxmPsxmPsxmPsxmPsp:oeg8Kp9Abbbaladfgla8Ka8La8MpmwKDYq8AkEx3m5P8Es8Fg8Laya8PpmwKDYq8AkEx3m5P8Es8Fg8MpmbezHdiOAlvCXorQLgacep:neaaahp9op:bep9rgap:oeg8Kp9Abbbaladfgla8Kaaaapmlvorlvorlvorlvorp:oeg8Kp9Abbbaladfgla8KaaaapmwDqkwDqkwDqkwDqkp:oeg8Kp9Abbbaladfgla8KaaaapmxmPsxmPsxmPsxmPsp:oeg8Kp9Abbbaladfgla8Ka8La8MpmwDKYqk8AExm35Ps8E8Fgacep:neaaahp9op:bep9rgap:oeghp9Abbbaladfglahaaaapmlvorlvorlvorlvorp:oeghp9AbbbaladfglahaaaapmwDqkwDqkwDqkwDqkp:oeghp9AbbbaladfglahaaaapmxmPsxmPsxmPsxmPsp:oeg8Kp9AbbbaladfhlaoczfgoaC6mbxdkkaCTmbaXaEfhrcbhocbalcl4gl9Rc8FGhiavaEfpbdbhhinaravcj;cbfaofpblbg8Ka8Aaofpblbg8LpmbzeHdOiAlCvXoQrLg8MaKaofpblbg8NaYaofpblbgypmbzeHdOiAlCvXoQrLg8PpmbezHdiOAlvCXorQLgaaip:Reaaalp:Tep9qgaahp9rghp9Abbbaradfgrahaaaapmlvorlvorlvorlvorp9rghp9AbbbaradfgrahaaaapmwDqkwDqkwDqkwDqkp9rghp9AbbbaradfgrahaaaapmxmPsxmPsxmPsxmPsp9rghp9Abbbaradfgraha8Ma8PpmwDKYqk8AExm35Ps8E8Fgaaip:Reaaalp:Tep9qgap9rghp9Abbbaradfgrahaaaapmlvorlvorlvorlvorp9rghp9AbbbaradfgrahaaaapmwDqkwDqkwDqkwDqkp9rghp9AbbbaradfgrahaaaapmxmPsxmPsxmPsxmPsp9rghp9Abbbaradfgraha8Ka8LpmwKDYq8AkEx3m5P8Es8Fg8Ka8NaypmwKDYq8AkEx3m5P8Es8Fg8LpmbezHdiOAlvCXorQLgaaip:Reaaalp:Tep9qgap9rghp9Abbbaradfgrahaaaapmlvorlvorlvorlvorp9rghp9AbbbaradfgrahaaaapmwDqkwDqkwDqkwDqkp9rghp9AbbbaradfgrahaaaapmxmPsxmPsxmPsxmPsp9rghp9Abbbaradfgraha8Ka8LpmwDKYqk8AExm35Ps8E8Fgaaip:Reaaalp:Tep9qgap9rghp9Abbbaradfgrahaaaapmlvorlvorlvorlvorp9rghp9AbbbaradfgrahaaaapmwDqkwDqkwDqkwDqkp9rghp9AbbbaradfgrahaaaapmxmPsxmPsxmPsxmPsp9rghp9AbbbaradfhraoczfgoaC6mbkkaEclfgEad6mbkdnaXavcjdf9hmbaAad2goTmbaOavcjdfao;8qbbkdnammbavaXaAcufad2fad;8qbbkaAaHfhHc9:hoaQhPaQmbxlkkaeTmbaDalfhrcbhocuhlinaralaD9RglfaD6mdasaeao9Raoasfae6Eaofgoae6mbkaial9RhPkcbc99axaP9RakSEhoxekc9:hokavcj;kbf8Kjjjjbaokwbz:bjjjbkpPesu8Jjjjjbc;ae9Rgv8Kjjjjbc9:hodnalaeci9UgrcHf6mbcuhoaiRbbgwc;WeGc;Ge9hmbawcsGgwce0mbavc;abfcFecje;8kbav9cu83iUav9cu83i8Wav9cu83iyav9cu83iaav9cu83iKav9cu83izav9cu83iwav9cu83ibaialfc9WfhDaicefgiarfhqdndnaeci9pmbaqhexekcmcsawceSEhkcbhxcbhmaqhecbhlcbhoindndnaiRbbgrc;Ve0mbavc;abfaoarcu7gPcl4fcsGcitfgwydlhsawydbhzdndnarcsGgwak9pmbavalaPfcsGcdtfydbaxawEhraxawTgHfhxxekdnaeaD9nmbc9:hoxokdndnawcsSmbcehHamawcetfcWfhrxekaecefhrae8SbbgwcFeGhPdndnawcu9mmbarhexekaecvfheaPcFbGhPcrhwdninar8SbbgHcFbGawtaPVhPaHcu9kmearcefhrawcrfgwc8J9hmbxdkkarcefhekcehHaPce4cbaPceG9R7amfhrkarhmkavc;abfaocitfgwarBdbawasBdlavalcdtfarBdbavc;abfaocefcsGcitfgwazBdbawarBdlaocdfhoaHalfhldnadcd9hmbabar87elabas87edabaz87ebabcofhbxdkabarBdwabasBdlabazBdbabcxfhbxekdnarcpe0mbavalaDarcsGfRbbgwcl4gP9RcsGcdtfydbaxcefgsaPEhravalaw9RcsGcdtfydbasaPTgzfgsawcsGgPEhwaPThPdndnadcd9hmbabaw87elabar87edabax87ebcohHxekabawBdwabarBdlabaxBdbcxhHkavalcdtfaxBdbavc;abfaocitfgOarBdbaOaxBdlavalcefglcsGcdtfarBdbavc;abfaocefcsGcitfgOawBdbaOarBdlavalazfglcsGcdtfawBdbavc;abfaocdfcsGcitfgraxBdbarawBdlaocifhoabaHfhbalaPfhlasaPfhxxekdnaeaD9nmbc9:hoxlkaxcbaeRbbgwEgHarc;:eSgrfhsawcsGhOdndnawcl4gAmbascefhzxekashzavalaA9RcsGcdtfydbhskdndnaOmbazcefhxxekazhxavalaw9RcsGcdtfydbhzkdndnarTmbaecefhrxekaecdfhrae8SbegPcFeGhwdnaPcu9kmbaecofhHawcFbGhwcrhedninar8SbbgPcFbGaetawVhwaPcu9kmearcefhraecrfgec8J9hmbkaHhrxekarcefhrkawce4cbawceG9R7amfgmhHkdndnaAcsSmbarhwxekarcefhwar8SbbgecFeGhPdnaecu9kmbarcvfhsaPcFbGhPcrhedninaw8SbbgrcFbGaetaPVhParcu9kmeawcefhwaecrfgec8J9hmbkashwxekawcefhwkaPce4cbaPceG9R7amfgmhskdndnaOcsSmbawhexekawcefheaw8SbbgrcFeGhPdnarcu9kmbawcvfhzaPcFbGhPcrhrdninae8SbbgwcFbGartaPVhPawcu9kmeaecefhearcrfgrc8J9hmbkazhexekaecefhekaPce4cbaPceG9R7amfgmhzkdndnadcd9hmbabaz87elabas87edabaH87ebcohrxekabazBdwabasBdlabaHBdbcxhrkavc;abfaocitfgwasBdbawaHBdlavalcdtfaHBdbavc;abfaocefcsGcitfgwazBdbawasBdlavalcefglcsGcdtfasBdbavc;abfaocdfcsGcitfgwaHBdbawazBdlavalaATaAcsSVfglcsGcdtfazBdbalaOTaOcsSVfhlaocifhoabarfhbkaocsGhoalcsGhlaicefgiaq6mbkkcbc99aeaDSEhokavc;aef8Kjjjjbaok:clevu8Jjjjjbcz9Rhvdnalaecvf9pmbc9:skdnaiRbbc;:eGc;qeSmbcuskav9cb83iwaicefhoaialfc98fhrdnaeTmbdnadcdSmbcbhwindnaoar6mbc9:skaocefhlao8SbbgicFeGhddndnaicu9mmbalhoxekaocvfhoadcFbGhdcrhidninal8SbbgDcFbGaitadVhdaDcu9kmealcefhlaicrfgic8J9hmbxdkkalcefhokabawcdtfadc8Etc8F91adcd47avcwfadceGcdtVglydbfgiBdbalaiBdbawcefgwae9hmbxdkkcbhwindnaoar6mbc9:skaocefhlao8SbbgicFeGhddndnaicu9mmbalhoxekaocvfhoadcFbGhdcrhidninal8SbbgDcFbGaitadVhdaDcu9kmealcefhlaicrfgic8J9hmbxdkkalcefhokabawcetfadc8Etc8F91adcd47avcwfadceGcdtVglydbfgi87ebalaiBdbawcefgwae9hmbkkcbc99aoarSEk;Toio97eue97aec98Ghedndnadcl9hmbaeTmecbhdinababpbbbgicKp:RecKp:Sep;6eglaicwp:RecKp:Sep;6ealp;Geaiczp:RecKp:Sep;6egvp;Gep;Kep;Legopxbbbbbbbbbbbbbbbbp:2egralpxbbbjbbbjbbbjbbbjgwp9op9rp;Keglpxbb;:9cbb;:9cbb;:9cbb;:9calalp;Meaoaop;Meavaravawp9op9rp;Keglalp;Mep;Kep;Kep;Jep;Negvp;Mepxbbn0bbn0bbn0bbn0grp;KepxFbbbFbbbFbbbFbbbp9oaipxbbbFbbbFbbbFbbbFp9op9qalavp;Mearp;Kecwp:RepxbFbbbFbbbFbbbFbbp9op9qaoavp;Mearp;Keczp:RepxbbFbbbFbbbFbbbFbp9op9qpkbbabczfhbadclfgdae6mbxdkkaeTmbcbhdinabczfgDaDpbbbgipxbbbbbbFFbbbbbbFFgwp9oabpbbbgoaipmbediwDqkzHOAKY8AEgvczp:Reczp:Sep;6eglaoaipmlvorxmPsCXQL358E8FpxFubbFubbFubbFubbp9op;6eavczp:Sep;6egvp;Gealp;Gep;Kep;Legipxbbbbbbbbbbbbbbbbp:2egralpxbbbjbbbjbbbjbbbjgqp9op9rp;Keglpxb;:FSb;:FSb;:FSb;:FSalalp;Meaiaip;Meavaravaqp9op9rp;Keglalp;Mep;Kep;Kep;Jep;Negvp;Mepxbbn0bbn0bbn0bbn0grp;KepxFFbbFFbbFFbbFFbbp9oaiavp;Mearp;Keczp:Rep9qgialavp;Mearp;KepxFFbbFFbbFFbbFFbbp9oglpmwDKYqk8AExm35Ps8E8Fp9qpkbbabaoawp9oaialpmbezHdiOAlvCXorQLp9qpkbbabcafhbadclfgdae6mbkkk;2ileue97euo97dnaec98GgiTmbcbheinabcKfpx:ji:1S:ji:1S:ji:1S:ji:1SabpbbbglabczfgvpbbbgopmlvorxmPsCXQL358E8Fgrczp:Segwpxibbbibbbibbbibbbp9qp;6egDp;NegqaDaDp;MegDaDp;KealaopmbediwDqkzHOAKY8AEgDczp:Reczp:Sep;6eglalp;MeaDczp:Sep;6egoaop;Mearczp:Reczp:Sep;6egrarp;Mep;Kep;Kep;Lepxbbbbbbbbbbbbbbbbp:4ep;Jep;Mepxbbn0bbn0bbn0bbn0gDp;KepxFFbbFFbbFFbbFFbbgkp9oaqaop;MeaDp;Keczp:Rep9qgoaqalp;MeaDp;Keakp9oaqarp;MeaDp;Keczp:Rep9qgDpmwDKYqk8AExm35Ps8E8Fglp5eawclp:RegqpEi:T:j83ibavalp5baqpEd:T:j83ibabcwfaoaDpmbezHdiOAlvCXorQLgDp5eaqpEe:T:j83ibabaDp5baqpEb:T:j83ibabcafhbaeclfgeai6mbkkkuee97dnadcd4ae2c98GgeTmbcbhdinababpbbbgicwp:Recwp:Sep;6eaicep:SepxbbjFbbjFbbjFbbjFp9opxbbjZbbjZbbjZbbjZp:Uep;Mepkbbabczfhbadclfgdae6mbkkk:Sodw97euaec98Ghedndnadcl9hmbaeTmecbhdinabpxbbuJbbuJbbuJbbuJabpbbbgicKp:TeglaicYp:Tep9qgvcdp:Teavp9qgvclp:Teavp9qgop;6ep;Negvaicwp:RecKp:SegraipxFbbbFbbbFbbbFbbbgwp9ogDp:Uep;6ep;Mepxbbn0bbn0bbn0bbn0gqp;Kecwp:RepxbFbbbFbbbFbbbFbbp9oavaDarp:Xeaiczp:RecKp:Segip:Uep;6ep;Meaqp;Keawp9op9qavaDaraip:Uep:Xep;6ep;Meaqp;Keczp:RepxbbFbbbFbbbFbbbFbp9op9qavaoalcep:Rep9oalpxebbbebbbebbbebbbp9op9qp;6ep;Meaqp;KecKp:Rep9qpkbbabczfhbadclfgdae6mbxdkkaeTmbcbhdinabczfgkpxbFu9hbFu9hbFu9hbFu9habpbbbglakpbbbgrpmlvorxmPsCXQL358E8Fgvczp:TegqavcHp:Tep9qgicdp:Teaip9qgiclp:Teaip9qgicwp:Teaip9qgop;6ep;NegialarpmbediwDqkzHOAKY8AEgDpxFFbbFFbbFFbbFFbbglp9ograDczp:Segwp:Ueavczp:Reczp:SegDp:Xep;6ep;Mepxbbn0bbn0bbn0bbn0gvp;Kealp9oaiarawaDp:Uep:Xep;6ep;Meavp;Keczp:Rep9qgwaiaoaqcep:Rep9oaqpxebbbebbbebbbebbbp9op9qp;6ep;Meavp;Keczp:ReaiaDarp:Uep;6ep;Meavp;Kealp9op9qgipmwDKYqk8AExm35Ps8E8FpkbbabawaipmbezHdiOAlvCXorQLpkbbabcafhbadclfgdae6mbkkk9teiucbcbydj:G:cjbgeabcifc98GfgbBdj:G:cjbdndnabZbcztgd9nmbcuhiabad9RcFFifcz4nbcuSmekaehikaikkxebcj:Gdklz:zbb`):a(`b9H79Tebbbe8Fv9Gbb9Gvuuuuueu9Giuuub9Geueu9Giuuueuixkbeeeddddillviebeoweuecj:Gdkr;Neqo9TW9T9VV95dbH9F9F939H79T9F9J9H229F9Jt9VV7bb8A9TW79O9V9Wt9F9KW9J9V9KW9wWVtW949c919M9MWVbeY9TW79O9V9Wt9F9KW9J9V9KW69U9KW949c919M9MWVbdE9TW79O9V9Wt9F9KW9J9V9KW69U9KW949tWG91W9U9JWbiL9TW79O9V9Wt9F9KW9J9V9KWS9P2tWV9p9JtblK9TW79O9V9Wt9F9KW9J9V9KWS9P2tWV9r919HtbvL9TW79O9V9Wt9F9KW9J9V9KWS9P2tWVT949WboY9TW79O9V9Wt9F9KW9J9V9KWS9P2tWVJ9V29VVbrl79IV9Rbwq;X8:kdbk:kYi5ud9:du8Jjjjjbcjq9Rgv8Kjjjjbc9:hodnalTmbcuhoaiRbbgrc;WeGc:Ge9hmbarcsGgwce0mbc9:hoalcufadcd4cbawEgDadfgrcKcaawEgqaraq0Egk6mbaicefhxcj;abad9Uc;WFbGcjdadca0EhmaialfgPar9Rgoadfhsavaoadz:jjjjbgzceVhHcbhOdndninaeaO9nmeaPax9RaD6mdamaeaO9RaOamfgoae6EgAcsfglc9WGhCaAcethXaxaDfhiaOaeaoaeao6E9RhQalcl4cifcd4hLazcjdfaAfhKcbhYabaOad2fg8AhEaHh3incbh5dnawTmbaxaYcd4fRbbh5kcbh8Eazcjdfhqinaih8Fdndndndna5a8Ecet4ciGgoc9:fPdebdkaPa8F9RaA6mrazcjdfa8EaA2fa8FaAz:jjjjb8Aa8FaAfhixdkazcjdfa8EaA2fcbaAz:kjjjb8Aa8FhixekaPa8F9RaL6mva8FaLfhidnaCTmbaPai9RcK6mbaocdtc:q:G:cjbfcj:G:cjbawEhaczhrcbhlinargoc9Wfghaqfhrdndndndndndnaaa8Fahco4fRbbalcoG4ciGcdtfydbPDbedvivvvlvkar9cb83bwar9cb83bbxlkarcbaiRbdai8Xbb9c:c:qj:bw9:9c:q;c1:I1e:d9c:b:c:e1z9:gg9cjjjjjz:dg8J9qE86bbaqaofgrcGfcbaicdfa8J9c8N1:NfghRbbag9cjjjjjw:dg8J9qE86bbarcVfcbaha8J9c8M1:NfghRbbag9cjjjjjl:dg8J9qE86bbarc7fcbaha8J9c8L1:NfghRbbag9cjjjjjd:dg8J9qE86bbarctfcbaha8J9c8K1:NfghRbbag9cjjjjje:dg8J9qE86bbarc91fcbaha8J9c8J1:NfghRbbag9cjjjj;ab:dg8J9qE86bbarc4fcbaha8J9cg1:NfghRbbag9cjjjja:dg8J9qE86bbarc93fcbaha8J9ch1:NfghRbbag9cjjjjz:dgg9qE86bbarc94fcbahag9ca1:NfghRbbai8Xbe9c:c:qj:bw9:9c:q;c1:I1e:d9c:b:c:e1z9:gg9cjjjjjz:dg8J9qE86bbarc95fcbaha8J9c8N1:NfgiRbbag9cjjjjjw:dg8J9qE86bbarc96fcbaia8J9c8M1:NfgiRbbag9cjjjjjl:dg8J9qE86bbarc97fcbaia8J9c8L1:NfgiRbbag9cjjjjjd:dg8J9qE86bbarc98fcbaia8J9c8K1:NfgiRbbag9cjjjjje:dg8J9qE86bbarc99fcbaia8J9c8J1:NfgiRbbag9cjjjj;ab:dg8J9qE86bbarc9:fcbaia8J9cg1:NfgiRbbag9cjjjja:dg8J9qE86bbarcufcbaia8J9ch1:NfgiRbbag9cjjjjz:dgg9qE86bbaiag9ca1:NfhixikaraiRblaiRbbghco4g8Ka8KciSg8KE86bbaqaofgrcGfaiclfa8Kfg8KRbbahcl4ciGg8La8LciSg8LE86bbarcVfa8Ka8Lfg8KRbbahcd4ciGg8La8LciSg8LE86bbarc7fa8Ka8Lfg8KRbbahciGghahciSghE86bbarctfa8Kahfg8KRbbaiRbeghco4g8La8LciSg8LE86bbarc91fa8Ka8Lfg8KRbbahcl4ciGg8La8LciSg8LE86bbarc4fa8Ka8Lfg8KRbbahcd4ciGg8La8LciSg8LE86bbarc93fa8Ka8Lfg8KRbbahciGghahciSghE86bbarc94fa8Kahfg8KRbbaiRbdghco4g8La8LciSg8LE86bbarc95fa8Ka8Lfg8KRbbahcl4ciGg8La8LciSg8LE86bbarc96fa8Ka8Lfg8KRbbahcd4ciGg8La8LciSg8LE86bbarc97fa8Ka8Lfg8KRbbahciGghahciSghE86bbarc98fa8KahfghRbbaiRbigico4g8Ka8KciSg8KE86bbarc99faha8KfghRbbaicl4ciGg8Ka8KciSg8KE86bbarc9:faha8KfghRbbaicd4ciGg8Ka8KciSg8KE86bbarcufaha8KfgrRbbaiciGgiaiciSgiE86bbaraifhixdkaraiRbwaiRbbghcl4g8Ka8KcsSg8KE86bbaqaofgrcGfaicwfa8Kfg8KRbbahcsGghahcsSghE86bbarcVfa8KahfghRbbaiRbeg8Kcl4g8La8LcsSg8LE86bbarc7faha8LfghRbba8KcsGg8Ka8KcsSg8KE86bbarctfaha8KfghRbbaiRbdg8Kcl4g8La8LcsSg8LE86bbarc91faha8LfghRbba8KcsGg8Ka8KcsSg8KE86bbarc4faha8KfghRbbaiRbig8Kcl4g8La8LcsSg8LE86bbarc93faha8LfghRbba8KcsGg8Ka8KcsSg8KE86bbarc94faha8KfghRbbaiRblg8Kcl4g8La8LcsSg8LE86bbarc95faha8LfghRbba8KcsGg8Ka8KcsSg8KE86bbarc96faha8KfghRbbaiRbvg8Kcl4g8La8LcsSg8LE86bbarc97faha8LfghRbba8KcsGg8Ka8KcsSg8KE86bbarc98faha8KfghRbbaiRbog8Kcl4g8La8LcsSg8LE86bbarc99faha8LfghRbba8KcsGg8Ka8KcsSg8KE86bbarc9:faha8KfghRbbaiRbrgicl4g8Ka8KcsSg8KE86bbarcufaha8KfgrRbbaicsGgiaicsSgiE86bbaraifhixekarai8Pbw83bwarai8Pbb83bbaiczfhikdnaoaC9pmbalcdfhlaoczfhraPai9RcL0mekkaoaC6moaimexokaCmva8FTmvkaqaAfhqa8Ecefg8Ecl9hmbkdndndndnawTmbasaYcd4fRbbgociGPlbedrbkaATmdazaYfh8Fazcjdfhhcbh8EaEhaina8FRbbhraahocbhlinaoahalfRbbgqce4cbaqceG9R7arfgr86bbaoadfhoaAalcefgl9hmbkaacefhaa8Fcefh8FahaAfhha8Ecefg8Ecl9hmbxikkaATmeazaYfhaazcjdfhhcbhoceh8EaKh8FinaEaofhlaa8Vbbhrcbhoinala8FaofRbbcwtahaofRbbgqVc;:FiGce4cbaqceG9R7arfgr87bbaladfhlaQaocefgofmbka8FaXfh8FcdhoaacdfhaahaXfhha8EceGhlcbh8EalmbxdkkaATmbaocl4h8EazaYfRbbhqcwhoa3hlinalRbbaotaqVhqalcefhlaocwfgoca9hmbkcbhhaEh8FaKhainazcjdfahfRbbhrcwhoaahlinalRbbaotarVhralaAfhlaocwfgoca9hmbkara8E94aq7hqcbhoa8Fhlinalaqao486bbalcefhlaocwfgoca9hmbka8Fadfh8FaacefhaahcefghaA9hmbkkaEclfhEa3clfh3aYclfgYad6mbkaza8AaAcufad2fadz:jjjjb8AaAaOfhOaihxaimbkc9:hoxdkcbc99aPax9RakSEhoxekc9:hokavcjqf8Kjjjjbaok:bsesu8Jjjjjbc;ae9Rgv8Kjjjjbc9:hodnalaeci9UgrcHf6mbcuhoaiRbbgwc;WeGc;Ge9hmbawcsGgwce0mbavc;abfcFecjez:kjjjb8Aav9cu83iUav9cu83i8Wav9cu83iyav9cu83iaav9cu83iKav9cu83izav9cu83iwav9cu83ibaialfc9WfhDaicefgiarfhqdndnaeci9pmbaqhexekcmcsawceSEhkcbhxcbhmaqhecbhlcbhoindndnaiRbbgrc;Ve0mbavc;abfaoarcu7gPcl4fcsGcitfgwydlhsawydbhzdndnarcsGgwak9pmbavalaPfcsGcdtfydbaxawEhraxawTgHfhxxekdnaeaD9nmbc9:hoxokdndnawcsSmbcehHamawcetfcWfhrxekaecefhrae8SbbgwcFeGhPdndnawcu9mmbarhexekaecvfheaPcFbGhPcrhwdninar8SbbgHcFbGawtaPVhPaHcu9kmearcefhrawcrfgwc8J9hmbxdkkarcefhekcehHaPce4cbaPceG9R7amfhrkarhmkavc;abfaocitfgwarBdbawasBdlavalcdtfarBdbavc;abfaocefcsGcitfgwazBdbawarBdlaocdfhoaHalfhldnadcd9hmbabar87elabas87edabaz87ebabcofhbxdkabarBdwabasBdlabazBdbabcxfhbxekdnarcpe0mbavalaDarcsGfRbbgwcl4gP9RcsGcdtfydbaxcefgsaPEhravalaw9RcsGcdtfydbasaPTgzfgsawcsGgPEhwaPThPdndnadcd9hmbabaw87elabar87edabax87ebcohHxekabawBdwabarBdlabaxBdbcxhHkavalcdtfaxBdbavc;abfaocitfgOarBdbaOaxBdlavalcefglcsGcdtfarBdbavc;abfaocefcsGcitfgOawBdbaOarBdlavalazfglcsGcdtfawBdbavc;abfaocdfcsGcitfgraxBdbarawBdlaocifhoabaHfhbalaPfhlasaPfhxxekdnaeaD9nmbc9:hoxlkaxcbaeRbbgwEgHarc;:eSgrfhsawcsGhOdndnawcl4gAmbascefhzxekashzavalaA9RcsGcdtfydbhskdndnaOmbazcefhxxekazhxavalaw9RcsGcdtfydbhzkdndnarTmbaecefhrxekaecdfhrae8SbegPcFeGhwdnaPcu9kmbaecofhHawcFbGhwcrhedninar8SbbgPcFbGaetawVhwaPcu9kmearcefhraecrfgec8J9hmbkaHhrxekarcefhrkawce4cbawceG9R7amfgmhHkdndnaAcsSmbarhwxekarcefhwar8SbbgecFeGhPdnaecu9kmbarcvfhsaPcFbGhPcrhedninaw8SbbgrcFbGaetaPVhParcu9kmeawcefhwaecrfgec8J9hmbkashwxekawcefhwkaPce4cbaPceG9R7amfgmhskdndnaOcsSmbawhexekawcefheaw8SbbgrcFeGhPdnarcu9kmbawcvfhzaPcFbGhPcrhrdninae8SbbgwcFbGartaPVhPawcu9kmeaecefhearcrfgrc8J9hmbkazhexekaecefhekaPce4cbaPceG9R7amfgmhzkdndnadcd9hmbabaz87elabas87edabaH87ebcohrxekabazBdwabasBdlabaHBdbcxhrkavc;abfaocitfgwasBdbawaHBdlavalcdtfaHBdbavc;abfaocefcsGcitfgwazBdbawasBdlavalcefglcsGcdtfasBdbavc;abfaocdfcsGcitfgwaHBdbawazBdlavalaATaAcsSVfglcsGcdtfazBdbalaOTaOcsSVfhlaocifhoabarfhbkaocsGhoalcsGhlaicefgiaq6mbkkcbc99aeaDSEhokavc;aef8Kjjjjbaok:clevu8Jjjjjbcz9Rhvdnalaecvf9pmbc9:skdnaiRbbc;:eGc;qeSmbcuskav9cb83iwaicefhoaialfc98fhrdnaeTmbdnadcdSmbcbhwindnaoar6mbc9:skaocefhlao8SbbgicFeGhddndnaicu9mmbalhoxekaocvfhoadcFbGhdcrhidninal8SbbgDcFbGaitadVhdaDcu9kmealcefhlaicrfgic8J9hmbxdkkalcefhokabawcdtfadc8Etc8F91adcd47avcwfadceGcdtVglydbfgiBdbalaiBdbawcefgwae9hmbxdkkcbhwindnaoar6mbc9:skaocefhlao8SbbgicFeGhddndnaicu9mmbalhoxekaocvfhoadcFbGhdcrhidninal8SbbgDcFbGaitadVhdaDcu9kmealcefhlaicrfgic8J9hmbxdkkalcefhokabawcetfadc8Etc8F91adcd47avcwfadceGcdtVglydbfgi87ebalaiBdbawcefgwae9hmbkkcbc99aoarSEk:Lvoeue99dud99eud99dndnadcl9hmbaeTmeindndnabcdfgd8Sbb:Yab8Sbbgi:Ygl:l:tabcefgv8Sbbgo:Ygr:l:tgwJbb;:9cawawNJbbbbawawJbbbb9GgDEgq:mgkaqaicb9iEalMgwawNakaqaocb9iEarMgqaqNMM:r:vglNJbbbZJbbb:;aDEMgr:lJbbb9p9DTmbar:Ohixekcjjjj94hikadai86bbdndnaqalNJbbbZJbbb:;aqJbbbb9GEMgq:lJbbb9p9DTmbaq:Ohdxekcjjjj94hdkavad86bbdndnawalNJbbbZJbbb:;awJbbbb9GEMgw:lJbbb9p9DTmbaw:Ohdxekcjjjj94hdkabad86bbabclfhbaecufgembxdkkaeTmbindndnabclfgd8Ueb:Yab8Uebgi:Ygl:l:tabcdfgv8Uebgo:Ygr:l:tgwJb;:FSawawNJbbbbawawJbbbb9GgDEgq:mgkaqaicb9iEalMgwawNakaqaocb9iEarMgqaqNMM:r:vglNJbbbZJbbb:;aDEMgr:lJbbb9p9DTmbar:Ohixekcjjjj94hikadai87ebdndnaqalNJbbbZJbbb:;aqJbbbb9GEMgq:lJbbb9p9DTmbaq:Ohdxekcjjjj94hdkavad87ebdndnawalNJbbbZJbbb:;awJbbbb9GEMgw:lJbbb9p9DTmbaw:Ohdxekcjjjj94hdkabad87ebabcwfhbaecufgembkkk:4ioiue99dud99dud99dnaeTmbcbhiabhlindndnal8Uebgv:YgoJ:ji:1Salcof8UebgrciVgw:Y:vgDNJbbbZJbbb:;avcu9kEMgq:lJbbb9p9DTmbaq:Ohkxekcjjjj94hkkalclf8Uebhvalcdf8UebhxalarcefciGcetfak87ebdndnax:YgqaDNJbbbZJbbb:;axcu9kEMgm:lJbbb9p9DTmbam:Ohxxekcjjjj94hxkabaiarciGgkfcd7cetfax87ebdndnav:YgmaDNJbbbZJbbb:;avcu9kEMgP:lJbbb9p9DTmbaP:Ohvxekcjjjj94hvkalarcufciGcetfav87ebdndnawaw2:ZgPaPMaoaoN:taqaqN:tamamN:tgoJbbbbaoJbbbb9GE:raDNJbbbZMgD:lJbbb9p9DTmbaD:Ohrxekcjjjj94hrkalakcetfar87ebalcwfhlaiclfhiaecufgembkkk9mbdnadcd4ae2gdTmbinababydbgecwtcw91:Yaece91cjjj98Gcjjj;8if::NUdbabclfhbadcufgdmbkkk:Tvirud99eudndnadcl9hmbaeTmeindndnabRbbgiabcefgl8Sbbgvabcdfgo8Sbbgrf9R:YJbbuJabcifgwRbbgdce4adVgDcd4aDVgDcl4aDVgD:Z:vgqNJbbbZMgk:lJbbb9p9DTmbak:Ohxxekcjjjj94hxkaoax86bbdndnaraif:YaqNJbbbZMgk:lJbbb9p9DTmbak:Ohoxekcjjjj94hokalao86bbdndnavaifar9R:YaqNJbbbZMgk:lJbbb9p9DTmbak:Ohixekcjjjj94hikabai86bbdndnaDadcetGadceGV:ZaqNJbbbZMgq:lJbbb9p9DTmbaq:Ohdxekcjjjj94hdkawad86bbabclfhbaecufgembxdkkaeTmbindndnab8Vebgiabcdfgl8Uebgvabclfgo8Uebgrf9R:YJbFu9habcofgw8Vebgdce4adVgDcd4aDVgDcl4aDVgDcw4aDVgD:Z:vgqNJbbbZMgk:lJbbb9p9DTmbak:Ohxxekcjjjj94hxkaoax87ebdndnaraif:YaqNJbbbZMgk:lJbbb9p9DTmbak:Ohoxekcjjjj94hokalao87ebdndnavaifar9R:YaqNJbbbZMgk:lJbbb9p9DTmbak:Ohixekcjjjj94hikabai87ebdndnaDadcetGadceGV:ZaqNJbbbZMgq:lJbbb9p9DTmbaq:Ohdxekcjjjj94hdkawad87ebabcwfhbaecufgembkkk9teiucbcbyd:K:G:cjbgeabcifc98GfgbBd:K:G:cjbdndnabZbcztgd9nmbcuhiabad9RcFFifcz4nbcuSmekaehikaik;LeeeudndnaeabVciGTmbabhixekdndnadcz9pmbabhixekabhiinaiaeydbBdbaiclfaeclfydbBdbaicwfaecwfydbBdbaicxfaecxfydbBdbaeczfheaiczfhiadc9Wfgdcs0mbkkadcl6mbinaiaeydbBdbaeclfheaiclfhiadc98fgdci0mbkkdnadTmbinaiaeRbb86bbaicefhiaecefheadcufgdmbkkabk;aeedudndnabciGTmbabhixekaecFeGc:b:c:ew2hldndnadcz9pmbabhixekabhiinaialBdbaicxfalBdbaicwfalBdbaiclfalBdbaiczfhiadc9Wfgdcs0mbkkadcl6mbinaialBdbaiclfhiadc98fgdci0mbkkdnadTmbinaiae86bbaicefhiadcufgdmbkkabkk83dbcj:Gdk8Kbbbbdbbblbbbwbbbbbbbebbbdbbblbbbwbbbbc:K:Gdkl8W:qbb`),r,i=WebAssembly.instantiate(n,{}).then(function(e){(r=e.instance).exports.__wasm_call_ctors()});function a(e){for(var n=new Uint8Array(e.length),r=0;r<e.length;++r){var i=e.charCodeAt(r);n[r]=i>96?i-97:i>64?i-39:i+4}for(var a=0,r=0;r<e.length;++r)n[a++]=n[r]<60?t[n[r]]:(n[r]-60)*64+n[++r];return n.buffer.slice(0,a)}function o(e,t,n,r,i,a,o){var s=e.exports.sbrk,c=r+3&-4,l=s(c*i),u=s(a.length),d=new Uint8Array(e.exports.memory.buffer);d.set(a,u);var f=t(l,r,i,u,a.length);if(f==0&&o&&o(l,c,i),n.set(d.subarray(l,l+r*i)),s(l-s(0)),f!=0)throw Error(`Malformed buffer data: `+f)}var s={NONE:``,OCTAHEDRAL:`meshopt_decodeFilterOct`,QUATERNION:`meshopt_decodeFilterQuat`,EXPONENTIAL:`meshopt_decodeFilterExp`,COLOR:`meshopt_decodeFilterColor`},c={ATTRIBUTES:`meshopt_decodeVertexBuffer`,TRIANGLES:`meshopt_decodeIndexBuffer`,INDICES:`meshopt_decodeIndexSequence`},l=[],u=0;function d(e){var t={object:new Worker(e),pending:0,requests:{}};return t.object.onmessage=function(e){var n=e.data;t.pending-=n.count,t.requests[n.id][n.action](n.value),delete t.requests[n.id]},t}function f(e){for(var t=`self.ready = WebAssembly.instantiate(new Uint8Array([`+new Uint8Array(n)+`]), {}).then(function(result) { result.instance.exports.__wasm_call_ctors(); return result.instance; });self.onmessage = `+m.name+`;`+o.toString()+m.toString(),r=new Blob([t],{type:`text/javascript`}),i=URL.createObjectURL(r),a=l.length;a<e;++a)l[a]=d(i);for(var a=e;a<l.length;++a)l[a].object.postMessage({});l.length=e,URL.revokeObjectURL(i)}function p(e,t,n,r,i){for(var a=l[0],o=1;o<l.length;++o)l[o].pending<a.pending&&(a=l[o]);return new Promise(function(o,s){var c=new Uint8Array(n),l=++u;a.pending+=e,a.requests[l]={resolve:o,reject:s},a.object.postMessage({id:l,count:e,size:t,source:c,mode:r,filter:i},[c.buffer])})}function m(e){var t=e.data;self.ready.then(function(e){if(!t.id)return self.close();try{var n=new Uint8Array(t.count*t.size);o(e,e.exports[t.mode],n,t.count,t.size,t.source,e.exports[t.filter]),self.postMessage({id:t.id,count:t.count,action:`resolve`,value:n},[n.buffer])}catch(e){self.postMessage({id:t.id,count:t.count,action:`reject`,value:e})}})}return{ready:i,supported:!0,useWorkers:function(e){f(e)},decodeVertexBuffer:function(e,t,n,i,a){o(r,r.exports.meshopt_decodeVertexBuffer,e,t,n,i,r.exports[s[a]])},decodeIndexBuffer:function(e,t,n,i){o(r,r.exports.meshopt_decodeIndexBuffer,e,t,n,i)},decodeIndexSequence:function(e,t,n,i){o(r,r.exports.meshopt_decodeIndexSequence,e,t,n,i)},decodeGltfBuffer:function(e,t,n,i,a,l){o(r,r.exports[c[a]],e,t,n,i,r.exports[s[l]])},decodeGltfBufferAsync:function(e,t,n,a,u){return l.length>0?p(e,t,n,c[a],s[u]):i.then(function(){var i=new Uint8Array(e*t);return o(r,r.exports[c[a]],i,e,t,n,r.exports[s[u]]),i})}}})();function ud(e,t=!1){let n=e[0].index!==null,r=new Set(Object.keys(e[0].attributes)),i=new Set(Object.keys(e[0].morphAttributes)),a={},o={},s=e[0].morphTargetsRelative,c=new k;c.morphTargetsRelative=s;let l=0;for(let u=0;u<e.length;++u){let d=e[u],f=0,p=0;if(n!==(d.index!==null))return console.error(`THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index `+u+`. All geometries must have compatible attributes; make sure index attribute exists among all geometries, or in none of them.`),null;for(let e in d.attributes){if(!r.has(e))return console.error(`THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index `+u+`. All geometries must have compatible attributes; make sure "`+e+`" attribute exists among all geometries, or in none of them.`),null;a[e]===void 0&&(a[e]=[]),a[e].push(d.attributes[e]),f++}if(f!==r.size)return console.error(`THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index `+u+`. Make sure all geometries have the same number of attributes.`),null;if(s!==d.morphTargetsRelative)return console.error(`THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index `+u+`. .morphTargetsRelative must be consistent throughout all geometries.`),null;for(let t in d.morphAttributes){if(!i.has(t))return console.error(`THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index `+u+`.  .morphAttributes must be consistent throughout all geometries.`),null;if(d.morphAttributes[t].length!==e[0].morphAttributes[t].length)return console.error(`THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index `+u+`. All geometries must have the same number of morph targets for the "`+t+`" morph attribute.`),null;o[t]===void 0&&(o[t]=[]),o[t].push(d.morphAttributes[t]),p++}if(p!==i.size)return console.error(`THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index `+u+`. Make sure all geometries have the same number of morph attributes.`),null;if(t){let e;if(n)e=d.index.count;else if(d.attributes.position!==void 0)e=d.attributes.position.count;else return console.error(`THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index `+u+`. The geometry must have either an index or a position attribute`),null;c.addGroup(l,e,u),l+=e}}if(n){let t=0,n=[];for(let r=0;r<e.length;++r){let i=e[r].index;for(let e=0;e<i.count;++e)n.push(i.getX(e)+t);t+=e[r].attributes.position.count}c.setIndex(n)}for(let e in a){let t=dd(a[e]);if(!t)return console.error(`THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the `+e+` attribute.`),null;c.setAttribute(e,t)}for(let e in o){let t=o[e][0].length;if(t!==0){c.morphAttributes=c.morphAttributes||{},c.morphAttributes[e]=[];for(let n=0;n<t;++n){let t=[];for(let r=0;r<o[e].length;++r)t.push(o[e][r][n]);let r=dd(t);if(!r)return console.error(`THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the `+e+` morphAttribute.`),null;c.morphAttributes[e].push(r)}}}return c}function dd(e){let t,n,r,i=-1,a=0;for(let o=0;o<e.length;++o){let s=e[o];if(t===void 0&&(t=s.array.constructor),t!==s.array.constructor)return console.error(`THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.array must be of consistent array types across matching attributes.`),null;if(n===void 0&&(n=s.itemSize),n!==s.itemSize)return console.error(`THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.itemSize must be consistent across matching attributes.`),null;if(r===void 0&&(r=s.normalized),r!==s.normalized)return console.error(`THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.normalized must be consistent across matching attributes.`),null;let c=s.isInterleavedBufferAttribute?l:s.gpuType;if(i===-1&&(i=c),i!==c)return console.error(`THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.gpuType must be consistent across matching attributes.`),null;a+=s.count*n}let o=new t(a),s=new or(o,n,r),c=0;for(let t=0;t<e.length;++t){let r=e[t];if(r.isInterleavedBufferAttribute){let e=c/n;for(let t=0,i=r.count;t<i;t++)for(let i=0;i<n;i++){let n=r.getComponent(t,i);s.setComponent(t+e,i,n)}}else o.set(r.array,c);c+=r.count*n}return i!==void 0&&(s.gpuType=i),s}new Int32Array(new Float64Array(1).buffer);function ef(e,t){if(t===0)return console.warn(`THREE.BufferGeometryUtils.toTrianglesDrawMode(): Geometry already defined as triangles.`),e;if(t===2||t===1){let n=e.getIndex();if(n===null){let t=[],r=e.getAttribute(`position`);if(r!==void 0){for(let e=0;e<r.count;e++)t.push(e);e.setIndex(t),n=e.getIndex()}else return console.error(`THREE.BufferGeometryUtils.toTrianglesDrawMode(): Undefined position attribute. Processing not possible.`),e}let r=n.count-2,i=[];if(t===2)for(let e=1;e<=r;e++)i.push(n.getX(0)),i.push(n.getX(e)),i.push(n.getX(e+1));else for(let e=0;e<r;e++)e%2==0?(i.push(n.getX(e)),i.push(n.getX(e+1)),i.push(n.getX(e+2))):(i.push(n.getX(e+2)),i.push(n.getX(e+1)),i.push(n.getX(e)));return i.length/3!==r&&console.error(`THREE.BufferGeometryUtils.toTrianglesDrawMode(): Unable to generate correct amount of triangles.`),e.setIndex(i),e.clearGroups(),e}return console.error(`THREE.BufferGeometryUtils.toTrianglesDrawMode(): Unknown draw mode:`,t),e}function tf(e){let t=new Map,n=new Map,r=e.clone();return nf(e,r,function(e,r){t.set(r,e),n.set(e,r)}),r.traverse(function(e){if(!e.isSkinnedMesh)return;let r=e,i=t.get(e),a=i.skeleton.bones;r.skeleton=i.skeleton.clone(),r.bindMatrix.copy(i.bindMatrix),r.skeleton.bones=a.map(function(e){return n.get(e)}),r.bind(r.skeleton,r.bindMatrix)}),r}function nf(e,t,n){n(e,t);for(let r=0;r<e.children.length;r++)nf(e.children[r],t.children[r],n)}var rf=class extends re{constructor(e){super(e),this.dracoLoader=null,this.ktx2Loader=null,this.meshoptDecoder=null,this.pluginCallbacks=[],this.register(function(e){return new lf(e)}),this.register(function(e){return new uf(e)}),this.register(function(e){return new df(e)}),this.register(function(e){return new cp(e)}),this.register(function(e){return new lp(e)}),this.register(function(e){return new up(e)}),this.register(function(e){return new tp(e)}),this.register(function(e){return new np(e)}),this.register(function(e){return new rp(e)}),this.register(function(e){return new ip(e)}),this.register(function(e){return new cf(e)}),this.register(function(e){return new ap(e)}),this.register(function(e){return new ep(e)}),this.register(function(e){return new sp(e)}),this.register(function(e){return new op(e)}),this.register(function(e){return new of(e)}),this.register(function(e){return new dp(e,q.EXT_MESHOPT_COMPRESSION)}),this.register(function(e){return new dp(e,q.KHR_MESHOPT_COMPRESSION)}),this.register(function(e){return new em(e)})}load(e,n,r,i){let a=this,o;if(this.resourcePath!==``)o=this.resourcePath;else if(this.path!==``){let n=t.extractUrlBase(e);o=t.resolveURL(n,this.path)}else o=t.extractUrlBase(e);this.manager.itemStart(e);let s=function(t){i?i(t):console.error(t),a.manager.itemError(e),a.manager.itemEnd(e)},c=new se(this.manager);c.setPriority(this.priority),c.setCache(this.cache),c.setPath(this.path),c.setResponseType(`arraybuffer`),c.setRequestHeader(this.requestHeader),c.setWithCredentials(this.withCredentials),c.load(e,function(t){try{a.parse(t,o,function(t){n(t),a.manager.itemEnd(e)},s)}catch(e){s(e)}},r,s)}setDRACOLoader(e){return this.dracoLoader=e,this}setKTX2Loader(e){return this.ktx2Loader=e,this}setMeshoptDecoder(e){return this.meshoptDecoder=e,this}register(e){return this.pluginCallbacks.indexOf(e)===-1&&this.pluginCallbacks.push(e),this}unregister(e){return this.pluginCallbacks.indexOf(e)!==-1&&this.pluginCallbacks.splice(this.pluginCallbacks.indexOf(e),1),this}parse(e,t,n,r){let i,a={},o={},s=new TextDecoder;if(typeof e==`string`)i=JSON.parse(e);else if(e instanceof ArrayBuffer){if(s.decode(new Uint8Array(e,0,4))===tm){try{a[q.KHR_BINARY_GLTF]=new rm(e)}catch(e){r&&r(e);return}i=JSON.parse(a[q.KHR_BINARY_GLTF].content)}else i=JSON.parse(s.decode(e))}else i=e;if(i.asset===void 0||i.asset.version[0]<2){r&&r(Error(`THREE.GLTFLoader: Unsupported asset. glTF versions >=2.0 are supported.`));return}let c=new eg(i,{path:t||this.resourcePath||``,crossOrigin:this.crossOrigin,priority:this.priority,cache:this.cache,withCredentials:this.withCredentials,requestHeader:this.requestHeader,manager:this.manager,ktx2Loader:this.ktx2Loader,meshoptDecoder:this.meshoptDecoder});c.fileLoader.setRequestHeader(this.requestHeader);for(let e=0;e<this.pluginCallbacks.length;e++){let t=this.pluginCallbacks[e](c);t.name||console.error(`THREE.GLTFLoader: Invalid plugin found: missing name`),o[t.name]=t,a[t.name]=!0}if(i.extensionsUsed)for(let e=0;e<i.extensionsUsed.length;++e){let t=i.extensionsUsed[e],n=i.extensionsRequired||[];switch(t){case q.KHR_MATERIALS_UNLIT:a[t]=new sf;break;case q.KHR_DRACO_MESH_COMPRESSION:a[t]=new im(i,this.dracoLoader);break;case q.KHR_TEXTURE_TRANSFORM:a[t]=new am;break;case q.KHR_MESH_QUANTIZATION:a[t]=new om;break;default:n.indexOf(t)>=0&&o[t]===void 0&&console.warn(`THREE.GLTFLoader: Unknown extension "`+t+`".`)}}c.setExtensions(a),c.setPlugins(o),c.parse(n,r)}parseAsync(e,t){let n=this;return new Promise(function(r,i){n.parse(e,t,r,i)})}};function af(){let e={};return{get:function(t){return e[t]},add:function(t,n){e[t]=n},remove:function(t){delete e[t]},removeAll:function(){e={}}}}function K(e,t,n){let r=e.json.materials[t];return r.extensions&&r.extensions[n]?r.extensions[n]:null}var q={KHR_BINARY_GLTF:`KHR_binary_glTF`,KHR_DRACO_MESH_COMPRESSION:`KHR_draco_mesh_compression`,KHR_LIGHTS_PUNCTUAL:`KHR_lights_punctual`,KHR_MATERIALS_CLEARCOAT:`KHR_materials_clearcoat`,KHR_MATERIALS_DIFFUSE_ROUGHNESS:`KHR_materials_diffuse_roughness`,KHR_MATERIALS_DISPERSION:`KHR_materials_dispersion`,KHR_MATERIALS_IOR:`KHR_materials_ior`,KHR_MATERIALS_SHEEN:`KHR_materials_sheen`,KHR_MATERIALS_SPECULAR:`KHR_materials_specular`,KHR_MATERIALS_TRANSMISSION:`KHR_materials_transmission`,KHR_MATERIALS_IRIDESCENCE:`KHR_materials_iridescence`,KHR_MATERIALS_ANISOTROPY:`KHR_materials_anisotropy`,KHR_MATERIALS_UNLIT:`KHR_materials_unlit`,KHR_MATERIALS_VOLUME:`KHR_materials_volume`,KHR_TEXTURE_BASISU:`KHR_texture_basisu`,KHR_TEXTURE_TRANSFORM:`KHR_texture_transform`,KHR_MESH_QUANTIZATION:`KHR_mesh_quantization`,KHR_MATERIALS_EMISSIVE_STRENGTH:`KHR_materials_emissive_strength`,EXT_MATERIALS_BUMP:`EXT_materials_bump`,EXT_TEXTURE_WEBP:`EXT_texture_webp`,EXT_TEXTURE_AVIF:`EXT_texture_avif`,EXT_MESHOPT_COMPRESSION:`EXT_meshopt_compression`,KHR_MESHOPT_COMPRESSION:`KHR_meshopt_compression`,EXT_MESH_GPU_INSTANCING:`EXT_mesh_gpu_instancing`},of=class{constructor(e){this.parser=e,this.name=q.KHR_LIGHTS_PUNCTUAL,this.cache={refs:{},uses:{}}}_markDefs(){let e=this.parser,t=this.parser.json.nodes||[];for(let n=0,r=t.length;n<r;n++){let r=t[n];r.extensions&&r.extensions[this.name]&&r.extensions[this.name].light!==void 0&&e._addNodeRef(this.cache,r.extensions[this.name].light)}}_loadLight(e){let t=this.parser,n=`light:`+e,r=t.cache.get(n);if(r)return r;let i=t.json,a=((i.extensions&&i.extensions[this.name]||{}).lights||[])[e],o,s=new A(0xffffff);a.color!==void 0&&s.setRGB(a.color[0],a.color[1],a.color[2],D);let c=a.range===void 0?0:a.range;switch(a.type){case`directional`:(o=new ni(s)).target.position.set(0,0,-1),o.add(o.target);break;case`point`:o=new at(s),o.distance=c;break;case`spot`:o=new ce(s),o.distance=c,a.spot=a.spot||{},a.spot.innerConeAngle=a.spot.innerConeAngle===void 0?0:a.spot.innerConeAngle,a.spot.outerConeAngle=a.spot.outerConeAngle===void 0?Math.PI/4:a.spot.outerConeAngle,o.angle=a.spot.outerConeAngle,o.penumbra=1-a.spot.innerConeAngle/a.spot.outerConeAngle,o.target.position.set(0,0,-1),o.add(o.target);break;default:throw Error(`THREE.GLTFLoader: Unexpected light type: `+a.type)}return o.position.set(0,0,0),$(o,a),a.intensity!==void 0&&(o.intensity=a.intensity),o.name=t.createUniqueName(a.name||`light_`+e),r=Promise.resolve(o),t.cache.add(n,r),r}getDependency(e,t){if(e===`light`)return this._loadLight(t)}createNodeAttachment(e){let t=this,n=this.parser,r=n.json.nodes[e],i=(r.extensions&&r.extensions[this.name]||{}).light;return i===void 0?null:this._loadLight(i).then(function(e){return n._getNodeRef(t.cache,i,e)})}},sf=class{constructor(){this.name=q.KHR_MATERIALS_UNLIT}getMaterialType(){return O}extendParams(e,t,n){let r=[];e.color=new A(1,1,1),e.opacity=1;let i=t.pbrMetallicRoughness;if(i){if(Array.isArray(i.baseColorFactor)){let t=i.baseColorFactor;e.color.setRGB(t[0],t[1],t[2],D),e.opacity=t[3]}i.baseColorTexture!==void 0&&r.push(n.assignTexture(e,`map`,i.baseColorTexture,b))}return Promise.all(r)}},cf=class{constructor(e){this.parser=e,this.name=q.KHR_MATERIALS_EMISSIVE_STRENGTH}extendMaterialParams(e,t){let n=K(this.parser,e,this.name);return n===null||n.emissiveStrength!==void 0&&(t.emissiveIntensity=n.emissiveStrength),Promise.resolve()}},lf=class{constructor(e){this.parser=e,this.name=q.KHR_MATERIALS_CLEARCOAT}getMaterialType(e){return K(this.parser,e,this.name)===null?null:I}extendMaterialParams(e,t){let n=K(this.parser,e,this.name);if(n===null)return Promise.resolve();let r=[];if(n.clearcoatFactor!==void 0&&(t.clearcoat=n.clearcoatFactor),n.clearcoatTexture!==void 0&&r.push(this.parser.assignTexture(t,`clearcoatMap`,n.clearcoatTexture)),n.clearcoatRoughnessFactor!==void 0&&(t.clearcoatRoughness=n.clearcoatRoughnessFactor),n.clearcoatRoughnessTexture!==void 0&&r.push(this.parser.assignTexture(t,`clearcoatRoughnessMap`,n.clearcoatRoughnessTexture)),n.clearcoatNormalTexture!==void 0&&(r.push(this.parser.assignTexture(t,`clearcoatNormalMap`,n.clearcoatNormalTexture)),n.clearcoatNormalTexture.scale!==void 0)){let e=n.clearcoatNormalTexture.scale;t.clearcoatNormalScale=new w(e,e)}return Promise.all(r)}},uf=class{constructor(e){this.parser=e,this.name=q.KHR_MATERIALS_DIFFUSE_ROUGHNESS}getMaterialType(e){return K(this.parser,e,this.name)===null?null:I}extendMaterialParams(e,t){let n=K(this.parser,e,this.name);if(n===null)return Promise.resolve();let r=[];return t.diffuseRoughness=n.diffuseRoughnessFactor===void 0?0:n.diffuseRoughnessFactor,n.diffuseRoughnessTexture!==void 0&&r.push(this.parser.assignTexture(t,`diffuseRoughnessMap`,n.diffuseRoughnessTexture)),Promise.all(r)}},df=class{constructor(e){this.parser=e,this.name=q.KHR_MATERIALS_DISPERSION}getMaterialType(e){return K(this.parser,e,this.name)===null?null:I}extendMaterialParams(e,t){let n=K(this.parser,e,this.name);return n===null||(t.dispersion=n.dispersion===void 0?0:n.dispersion),Promise.resolve()}},ep=class{constructor(e){this.parser=e,this.name=q.KHR_MATERIALS_IRIDESCENCE}getMaterialType(e){return K(this.parser,e,this.name)===null?null:I}extendMaterialParams(e,t){let n=K(this.parser,e,this.name);if(n===null)return Promise.resolve();let r=[];return n.iridescenceFactor!==void 0&&(t.iridescence=n.iridescenceFactor),n.iridescenceTexture!==void 0&&r.push(this.parser.assignTexture(t,`iridescenceMap`,n.iridescenceTexture)),n.iridescenceIor!==void 0&&(t.iridescenceIOR=n.iridescenceIor),n.iridescenceThicknessMinimum!==void 0&&(t.iridescenceThicknessMinimum=n.iridescenceThicknessMinimum),n.iridescenceThicknessMaximum!==void 0&&(t.iridescenceThicknessMaximum=n.iridescenceThicknessMaximum),n.iridescenceThicknessTexture!==void 0&&r.push(this.parser.assignTexture(t,`iridescenceThicknessMap`,n.iridescenceThicknessTexture)),Promise.all(r)}},tp=class{constructor(e){this.parser=e,this.name=q.KHR_MATERIALS_SHEEN}getMaterialType(e){return K(this.parser,e,this.name)===null?null:I}extendMaterialParams(e,t){let n=K(this.parser,e,this.name);if(n===null)return Promise.resolve();let r=[];if(t.sheenColor=new A(0,0,0),t.sheenRoughness=0,t.sheen=1,n.sheenColorFactor!==void 0){let e=n.sheenColorFactor;t.sheenColor.setRGB(e[0],e[1],e[2],D)}return n.sheenRoughnessFactor!==void 0&&(t.sheenRoughness=n.sheenRoughnessFactor),n.sheenColorTexture!==void 0&&r.push(this.parser.assignTexture(t,`sheenColorMap`,n.sheenColorTexture,b)),n.sheenRoughnessTexture!==void 0&&r.push(this.parser.assignTexture(t,`sheenRoughnessMap`,n.sheenRoughnessTexture)),Promise.all(r)}},np=class{constructor(e){this.parser=e,this.name=q.KHR_MATERIALS_TRANSMISSION}getMaterialType(e){return K(this.parser,e,this.name)===null?null:I}extendMaterialParams(e,t){let n=K(this.parser,e,this.name);if(n===null)return Promise.resolve();let r=[];return n.transmissionFactor!==void 0&&(t.transmission=n.transmissionFactor),n.transmissionTexture!==void 0&&r.push(this.parser.assignTexture(t,`transmissionMap`,n.transmissionTexture)),Promise.all(r)}},rp=class{constructor(e){this.parser=e,this.name=q.KHR_MATERIALS_VOLUME}getMaterialType(e){return K(this.parser,e,this.name)===null?null:I}extendMaterialParams(e,t){let n=K(this.parser,e,this.name);if(n===null)return Promise.resolve();let r=[];t.thickness=n.thicknessFactor===void 0?0:n.thicknessFactor,n.thicknessTexture!==void 0&&r.push(this.parser.assignTexture(t,`thicknessMap`,n.thicknessTexture)),t.attenuationDistance=n.attenuationDistance||1/0;let i=n.attenuationColor||[1,1,1];return t.attenuationColor=new A().setRGB(i[0],i[1],i[2],D),Promise.all(r)}},ip=class{constructor(e){this.parser=e,this.name=q.KHR_MATERIALS_IOR}getMaterialType(e){return K(this.parser,e,this.name)===null?null:I}extendMaterialParams(e,t){let n=K(this.parser,e,this.name);return n===null||(t.ior=n.ior===void 0?1.5:n.ior,t.ior===0&&(t.ior=1e3)),Promise.resolve()}},ap=class{constructor(e){this.parser=e,this.name=q.KHR_MATERIALS_SPECULAR}getMaterialType(e){return K(this.parser,e,this.name)===null?null:I}extendMaterialParams(e,t){let n=K(this.parser,e,this.name);if(n===null)return Promise.resolve();let r=[];t.specularIntensity=n.specularFactor===void 0?1:n.specularFactor,n.specularTexture!==void 0&&r.push(this.parser.assignTexture(t,`specularIntensityMap`,n.specularTexture));let i=n.specularColorFactor||[1,1,1];return t.specularColor=new A().setRGB(i[0],i[1],i[2],D),n.specularColorTexture!==void 0&&r.push(this.parser.assignTexture(t,`specularColorMap`,n.specularColorTexture,b)),Promise.all(r)}},op=class{constructor(e){this.parser=e,this.name=q.EXT_MATERIALS_BUMP}getMaterialType(e){return K(this.parser,e,this.name)===null?null:I}extendMaterialParams(e,t){let n=K(this.parser,e,this.name);if(n===null)return Promise.resolve();let r=[];return t.bumpScale=n.bumpFactor===void 0?1:n.bumpFactor,n.bumpTexture!==void 0&&r.push(this.parser.assignTexture(t,`bumpMap`,n.bumpTexture)),Promise.all(r)}},sp=class{constructor(e){this.parser=e,this.name=q.KHR_MATERIALS_ANISOTROPY}getMaterialType(e){return K(this.parser,e,this.name)===null?null:I}extendMaterialParams(e,t){let n=K(this.parser,e,this.name);if(n===null)return Promise.resolve();let r=[];return n.anisotropyStrength!==void 0&&(t.anisotropy=n.anisotropyStrength),n.anisotropyRotation!==void 0&&(t.anisotropyRotation=n.anisotropyRotation),n.anisotropyTexture!==void 0&&r.push(this.parser.assignTexture(t,`anisotropyMap`,n.anisotropyTexture)),Promise.all(r)}},cp=class{constructor(e){this.parser=e,this.name=q.KHR_TEXTURE_BASISU}loadTexture(e){let t=this.parser,n=t.json,r=n.textures[e];if(!r.extensions||!r.extensions[this.name])return null;let i=r.extensions[this.name],a=t.options.ktx2Loader;if(!a){if(n.extensionsRequired&&n.extensionsRequired.indexOf(this.name)>=0)throw Error(`THREE.GLTFLoader: setKTX2Loader must be called before loading KTX2 textures`);return null}return t.loadTextureImage(e,i.source,a)}},lp=class{constructor(e){this.parser=e,this.name=q.EXT_TEXTURE_WEBP}loadTexture(e){let t=this.name,n=this.parser,r=n.json,i=r.textures[e];if(!i.extensions||!i.extensions[t])return null;let a=i.extensions[t],o=r.images[a.source],s=n.textureLoader;if(o.uri){let e=n.options.manager.getHandler(o.uri);e!==null&&(s=e)}return n.loadTextureImage(e,a.source,s)}},up=class{constructor(e){this.parser=e,this.name=q.EXT_TEXTURE_AVIF}loadTexture(e){let t=this.name,n=this.parser,r=n.json,i=r.textures[e];if(!i.extensions||!i.extensions[t])return null;let a=i.extensions[t],o=r.images[a.source],s=n.textureLoader;if(o.uri){let e=n.options.manager.getHandler(o.uri);e!==null&&(s=e)}return n.loadTextureImage(e,a.source,s)}},dp=class{constructor(e,t){this.name=t,this.parser=e}loadBufferView(e){let t=this.parser.json,n=t.bufferViews[e];if(n.extensions&&n.extensions[this.name]){let e=n.extensions[this.name],r=this.parser.getDependency(`buffer`,e.buffer),i=this.parser.options.meshoptDecoder;if(!i||!i.supported){if(t.extensionsRequired&&t.extensionsRequired.indexOf(this.name)>=0)throw Error(`THREE.GLTFLoader: setMeshoptDecoder must be called before loading compressed files`);return null}return r.then(function(t){let n=e.byteOffset||0,r=e.byteLength||0,a=e.count,o=e.byteStride,s=new Uint8Array(t,n,r);return i.decodeGltfBufferAsync?i.decodeGltfBufferAsync(a,o,s,e.mode,e.filter).then(function(e){return e.buffer}):i.ready.then(function(){let t=new ArrayBuffer(a*o);return i.decodeGltfBuffer(new Uint8Array(t),a,o,s,e.mode,e.filter),t})})}return null}},em=class{constructor(e){this.name=q.EXT_MESH_GPU_INSTANCING,this.parser=e}createNodeMesh(e){let t=this.parser.json,n=t.nodes[e];if(!n.extensions||!n.extensions[this.name]||n.mesh===void 0)return null;let r=t.meshes[n.mesh];for(let e of r.primitives)if(e.mode!==Y.TRIANGLES&&e.mode!==Y.TRIANGLE_STRIP&&e.mode!==Y.TRIANGLE_FAN&&e.mode!==void 0)return null;let i=n.extensions[this.name].attributes,a=[],o={};for(let e in i)a.push(this.parser.getDependency(`accessor`,i[e]).then(t=>(o[e]=t,o[e])));return a.length<1?null:(a.push(this.parser.createNodeMesh(e)),Promise.all(a).then(e=>{let t=e.pop(),n=t.isGroup?t.children:[t],r=e[0].count,i=[];for(let e of n){let t=new F,n=new E,a=new ei,s=new E(1,1,1),c=new y(e.geometry,e.material,r);for(let e=0;e<r;e++)o.TRANSLATION&&n.fromBufferAttribute(o.TRANSLATION,e),o.ROTATION&&a.fromBufferAttribute(o.ROTATION,e),o.SCALE&&s.fromBufferAttribute(o.SCALE,e),c.setMatrixAt(e,t.compose(n,a,s));let l=null;for(let e in o)if(e===`_COLOR_0`){let t=o[e];c.instanceColor=new S(t.array,t.itemSize,t.normalized)}else if(e!==`TRANSLATION`&&e!==`ROTATION`&&e!==`SCALE`){if(l===null){let e=c.geometry;l=new k,l.name=e.name;for(let t in e.attributes)l.setAttribute(t,e.attributes[t]);for(let t in e.morphAttributes)l.morphAttributes[t]=e.morphAttributes[t];e.index!==null&&l.setIndex(e.index),l.morphTargetsRelative=e.morphTargetsRelative;for(let t of e.groups)l.addGroup(t.start,t.count,t.materialIndex);e.boundingBox!==null&&(l.boundingBox=e.boundingBox.clone()),e.boundingSphere!==null&&(l.boundingSphere=e.boundingSphere.clone()),l.drawRange.start=e.drawRange.start,l.drawRange.count=e.drawRange.count,l.userData=Object.assign({},e.userData),c.geometry=l}let t=o[e];l.setAttribute(e,new S(t.array,t.itemSize,t.normalized))}on.prototype.copy.call(c,e),this.parser.assignFinalMaterial(c),i.push(c)}return t.isGroup?(t.clear(),t.add(...i),t):i[0]}))}},tm=`glTF`,J=12,nm={JSON:0x4e4f534a,BIN:5130562},rm=class{constructor(e){this.name=q.KHR_BINARY_GLTF,this.content=null,this.body=null;let t=new DataView(e,0,J),n=new TextDecoder;if(this.header={magic:n.decode(new Uint8Array(e.slice(0,4))),version:t.getUint32(4,!0),length:t.getUint32(8,!0)},this.header.magic!==tm)throw Error(`THREE.GLTFLoader: Unsupported glTF-Binary header.`);if(this.header.version<2)throw Error(`THREE.GLTFLoader: Legacy binary file detected.`);let r=this.header.length-J,i=new DataView(e,J),a=0;for(;a<r;){let t=i.getUint32(a,!0);a+=4;let r=i.getUint32(a,!0);if(a+=4,r===nm.JSON){let r=new Uint8Array(e,J+a,t);this.content=n.decode(r)}else if(r===nm.BIN){let n=J+a;this.body=e.slice(n,n+t)}a+=t}if(this.content===null)throw Error(`THREE.GLTFLoader: JSON content not found.`)}},im=class{constructor(e,t){if(!t)throw Error(`THREE.GLTFLoader: No DRACOLoader instance provided.`);this.name=q.KHR_DRACO_MESH_COMPRESSION,this.json=e,this.dracoLoader=t,this.dracoLoader.preload()}decodePrimitive(e,t){let n=this.json,r=this.dracoLoader,i=e.extensions[this.name].bufferView,a=e.extensions[this.name].attributes,o={},s={},c={};for(let e in a){let t=th[e]||e.toLowerCase();o[t]=a[e]}for(let t in e.attributes){let r=th[t]||t.toLowerCase();if(a[t]!==void 0){let i=n.accessors[e.attributes[t]];c[r]=X[i.componentType].name,s[r]=i.normalized===!0}}return t.getDependency(`bufferView`,i).then(function(e){return new Promise(function(t,n){r.decodeDracoFile(e,function(e){for(let t in e.attributes){let n=e.attributes[t],r=s[t];r!==void 0&&(n.normalized=r)}t(e)},o,c,D,n)})})}},am=class{constructor(){this.name=q.KHR_TEXTURE_TRANSFORM}extendTexture(e,t){if((t.texCoord===void 0||t.texCoord===e.channel)&&t.offset===void 0&&t.rotation===void 0&&t.scale===void 0)return e;if(e=e.clone(),t.texCoord!==void 0&&(e.channel=t.texCoord),t.offset!==void 0&&e.offset.fromArray(t.offset),t.rotation!==void 0&&(e.rotation=t.rotation),t.scale!==void 0&&e.repeat.fromArray(t.scale),t.rotation!==void 0){let t=Math.cos(e.rotation),n=Math.sin(e.rotation);e.matrix.set(e.repeat.x*t,e.repeat.y*n,e.offset.x,-e.repeat.x*n,e.repeat.y*t,e.offset.y,0,0,1),e.matrixAutoUpdate=!1}return e.needsUpdate=!0,e}},om=class{constructor(){this.name=q.KHR_MESH_QUANTIZATION}},sm=class extends a{constructor(e,t,n,r){super(e,t,n,r)}copySampleValue_(e){let t=this.resultBuffer,n=this.sampleValues,r=this.valueSize,i=e*r*3+r;for(let e=0;e!==r;e++)t[e]=n[i+e];return t}interpolate_(e,t,n,r){let i=this.resultBuffer,a=this.sampleValues,o=this.valueSize,s=o*2,c=o*3,l=r-t,u=(n-t)/l,d=u*u,f=d*u,p=e*c,m=p-c,h=-2*f+3*d,g=f-d,_=1-h,v=g-d+u;for(let e=0;e!==o;e++){let t=a[m+e+o],n=a[m+e+s]*l,r=a[p+e+o],c=a[p+e]*l;i[e]=_*t+v*n+h*r+g*c}return i}},cm=new ei,lm=class extends sm{interpolate_(e,t,n,r){let i=super.interpolate_(e,t,n,r);return cm.fromArray(i).normalize().toArray(i),i}},Y={FLOAT:5126,FLOAT_MAT3:35675,FLOAT_MAT4:35676,FLOAT_VEC2:35664,FLOAT_VEC3:35665,FLOAT_VEC4:35666,LINEAR:9729,REPEAT:10497,SAMPLER_2D:35678,POINTS:0,LINES:1,LINE_LOOP:2,LINE_STRIP:3,TRIANGLES:4,TRIANGLE_STRIP:5,TRIANGLE_FAN:6,UNSIGNED_BYTE:5121,UNSIGNED_SHORT:5123},X={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array},um={9728:lr,9729:v,9984:en,9985:tt,9986:lt,9987:T},dm={33071:ut,33648:an,10497:N},eh={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT2:4,MAT3:9,MAT4:16},th={POSITION:`position`,NORMAL:`normal`,TANGENT:`tangent`,TEXCOORD_0:`uv`,TEXCOORD_1:`uv1`,TEXCOORD_2:`uv2`,TEXCOORD_3:`uv3`,COLOR_0:`color`,WEIGHTS_0:`skinWeight`,JOINTS_0:`skinIndex`},Z={scale:`scale`,translation:`position`,rotation:`quaternion`,weights:`morphTargetInfluences`},nh={CUBICSPLINE:void 0,LINEAR:g,STEP:ue},rh={OPAQUE:`OPAQUE`,MASK:`MASK`,BLEND:`BLEND`};function ih(e){return e.DefaultMaterial===void 0&&(e.DefaultMaterial=new ct({color:0xffffff,emissive:0,metalness:1,roughness:1,transparent:!1,depthTest:!0,side:0})),e.DefaultMaterial}function Q(e,t,n){for(let r in n.extensions)e[r]===void 0&&(t.userData.gltfExtensions=t.userData.gltfExtensions||{},t.userData.gltfExtensions[r]=n.extensions[r])}function $(e,t){t.extras!==void 0&&(typeof t.extras==`object`?Object.assign(e.userData,t.extras):console.warn(`THREE.GLTFLoader: Ignoring primitive type .extras, `+t.extras))}function ah(e,t,n){let r=!1,i=!1,a=!1;for(let e=0,n=t.length;e<n;e++){let n=t[e];if(n.POSITION!==void 0&&(r=!0),n.NORMAL!==void 0&&(i=!0),n.COLOR_0!==void 0&&(a=!0),r&&i&&a)break}if(!r&&!i&&!a)return Promise.resolve(e);let o=[],s=[],c=[];for(let l=0,u=t.length;l<u;l++){let u=t[l];if(r){let t=u.POSITION===void 0?e.attributes.position:n.getDependency(`accessor`,u.POSITION);o.push(t)}if(i){let t=u.NORMAL===void 0?e.attributes.normal:n.getDependency(`accessor`,u.NORMAL);s.push(t)}if(a){let t=u.COLOR_0===void 0?e.attributes.color:n.getDependency(`accessor`,u.COLOR_0);c.push(t)}}return Promise.all([Promise.all(o),Promise.all(s),Promise.all(c)]).then(function(t){let n=t[0],o=t[1],s=t[2];return r&&(e.morphAttributes.position=n),i&&(e.morphAttributes.normal=o),a&&(e.morphAttributes.color=s),e.morphTargetsRelative=!0,e})}function oh(e,t){if(e.updateMorphTargets(),t.weights!==void 0)for(let n=0,r=t.weights.length;n<r;n++)e.morphTargetInfluences[n]=t.weights[n];if(t.extras&&Array.isArray(t.extras.targetNames)){let n=t.extras.targetNames;if(e.morphTargetInfluences.length===n.length){e.morphTargetDictionary={};for(let t=0,r=n.length;t<r;t++)e.morphTargetDictionary[n[t]]=t}else console.warn(`THREE.GLTFLoader: Invalid extras.targetNames length. Ignoring names.`)}}function sh(e){let t,n=e.extensions&&e.extensions[q.KHR_DRACO_MESH_COMPRESSION];if(t=n?`draco:`+n.bufferView+`:`+n.indices+`:`+ch(n.attributes):e.indices+`:`+ch(e.attributes)+`:`+e.mode,e.targets!==void 0)for(let n=0,r=e.targets.length;n<r;n++)t+=`:`+ch(e.targets[n]);return t}function ch(e){let t=``,n=Object.keys(e).sort();for(let r=0,i=n.length;r<i;r++)t+=n[r]+`:`+e[n[r]]+`;`;return t}function lh(e){switch(e){case Int8Array:return 1/127;case Uint8Array:return 1/255;case Int16Array:return 1/32767;case Uint16Array:return 1/65535;default:throw Error(`THREE.GLTFLoader: Unsupported normalized accessor component type.`)}}function uh(e){return e.search(/\.jpe?g($|\?)/i)>0||e.search(/^data\:image\/jpeg/)===0?`image/jpeg`:e.search(/\.webp($|\?)/i)>0||e.search(/^data\:image\/webp/)===0?`image/webp`:e.search(/\.ktx2($|\?)/i)>0||e.search(/^data\:image\/ktx2/)===0?`image/ktx2`:`image/png`}var dh=new F,eg=class{constructor(e={},t={}){this.json=e,this.extensions={},this.plugins={},this.options=t,this.cache=new af,this.associations=new Map,this.primitiveCache={},this.nodeCache={},this.meshCache={refs:{},uses:{}},this.cameraCache={refs:{},uses:{}},this.lightCache={refs:{},uses:{}},this.sourceCache={},this.textureCache={},this.nodeNamesUsed=new Map;let n=!1,r=-1,i=!1,a=-1;if(typeof navigator<`u`&&navigator.userAgent!==void 0){let e=navigator.userAgent;n=/^((?!chrome|android).)*safari/i.test(e)===!0;let t=e.match(/Version\/(\d+)/);r=n&&t?parseInt(t[1],10):-1,i=e.indexOf(`Firefox`)>-1,a=i?e.match(/Firefox\/([0-9]+)\./)[1]:-1}typeof createImageBitmap>`u`||n&&r<17||i&&a<98?(this.textureLoader=new m(this.options.manager),this.textureLoader.setPriority(this.options.priority),this.textureLoader.setCache(this.options.cache)):(this.textureLoader=new te(this.options.manager),this.textureLoader.setPriority(this.options.priority),this.textureLoader.setCache(this.options.cache)),this.textureLoader.setCrossOrigin(this.options.crossOrigin),this.textureLoader.setWithCredentials(this.options.withCredentials),this.textureLoader.setRequestHeader(this.options.requestHeader),this.fileLoader=new se(this.options.manager),this.fileLoader.setPriority(this.options.priority),this.fileLoader.setCache(this.options.cache),this.fileLoader.setResponseType(`arraybuffer`),(this.options.withCredentials||this.options.crossOrigin===`use-credentials`)&&this.fileLoader.setWithCredentials(!0)}setExtensions(e){this.extensions=e}setPlugins(e){this.plugins=e}parse(e,t){let n=this,r=this.json,i=this.extensions;this.cache.removeAll(),this.nodeCache={},this._invokeAll(function(e){return e._markDefs&&e._markDefs()}),Promise.all(this._invokeAll(function(e){return e.beforeRoot&&e.beforeRoot()})).then(function(){return Promise.all([n.getDependencies(`scene`),n.getDependencies(`animation`),n.getDependencies(`camera`)])}).then(function(t){let a={scene:t[0][r.scene||0],scenes:t[0],animations:t[1],cameras:t[2],asset:r.asset,parser:n,userData:{}};return Q(i,a,r),$(a,r),Promise.all(n._invokeAll(function(e){return e.afterRoot&&e.afterRoot(a)})).then(function(){for(let e of a.scenes)e.updateMatrixWorld();e(a)})}).catch(t)}_markDefs(){let e=this.json.nodes||[],t=this.json.skins||[],n=this.json.meshes||[];for(let n=0,r=t.length;n<r;n++){let r=t[n].joints;for(let t=0,n=r.length;t<n;t++)e[r[t]].isBone=!0}for(let t=0,r=e.length;t<r;t++){let r=e[t];r.mesh!==void 0&&(this._addNodeRef(this.meshCache,r.mesh),r.skin!==void 0&&(n[r.mesh].isSkinnedMesh=!0)),r.camera!==void 0&&this._addNodeRef(this.cameraCache,r.camera)}}_addNodeRef(e,t){t!==void 0&&(e.refs[t]===void 0&&(e.refs[t]=e.uses[t]=0),e.refs[t]++)}_getNodeRef(e,t,n){if(e.refs[t]<=1)return n;let r=n.clone(),i=(e,t)=>{let n=this.associations.get(e);n!=null&&this.associations.set(t,n);for(let[n,r]of e.children.entries())i(r,t.children[n])};return i(n,r),r.name+=`_instance_`+e.uses[t]++,r}_invokeOne(e){let t=Object.values(this.plugins);t.push(this);for(let n=0;n<t.length;n++){let r=e(t[n]);if(r)return r}return null}_invokeAll(e){let t=Object.values(this.plugins);t.unshift(this);let n=[];for(let r=0;r<t.length;r++){let i=e(t[r]);i&&n.push(i)}return n}getDependency(e,t){let n=e+`:`+t,r=this.cache.get(n);if(!r){switch(e){case`scene`:r=this.loadScene(t);break;case`node`:r=this._invokeOne(function(e){return e.loadNode&&e.loadNode(t)});break;case`mesh`:r=this._invokeOne(function(e){return e.loadMesh&&e.loadMesh(t)});break;case`accessor`:r=this.loadAccessor(t);break;case`bufferView`:r=this._invokeOne(function(e){return e.loadBufferView&&e.loadBufferView(t)});break;case`buffer`:r=this.loadBuffer(t);break;case`material`:r=this._invokeOne(function(e){return e.loadMaterial&&e.loadMaterial(t)});break;case`texture`:r=this._invokeOne(function(e){return e.loadTexture&&e.loadTexture(t)});break;case`skin`:r=this.loadSkin(t);break;case`animation`:r=this._invokeOne(function(e){return e.loadAnimation&&e.loadAnimation(t)});break;case`camera`:r=this.loadCamera(t);break;default:if(!(r=this._invokeOne(function(n){return n!=this&&n.getDependency&&n.getDependency(e,t)})))throw Error(`Unknown type: `+e)}this.cache.add(n,r)}return r}getDependencies(e){let t=this.cache.get(e);if(!t){let n=this,r=this.json[e+(e===`mesh`?`es`:`s`)]||[];t=Promise.all(r.map(function(t,r){return n.getDependency(e,r)})),this.cache.add(e,t)}return t}loadBuffer(e){let n=this.json.buffers[e],r=this.fileLoader;if(n.type&&n.type!==`arraybuffer`)throw Error(`THREE.GLTFLoader: `+n.type+` buffer type is not supported.`);if(n.uri===void 0&&e===0)return Promise.resolve(this.extensions[q.KHR_BINARY_GLTF].body);let i=this.options;return new Promise(function(e,a){r.load(t.resolveURL(n.uri,i.path),e,void 0,function(){a(Error(`THREE.GLTFLoader: Failed to load buffer "`+n.uri+`".`))})})}loadBufferView(e){let t=this.json.bufferViews[e];return this.getDependency(`buffer`,t.buffer).then(function(e){let n=t.byteLength||0,r=t.byteOffset||0;return e.slice(r,r+n)})}loadAccessor(e){let t=this,n=this.json,r=this.json.accessors[e];if(r.bufferView===void 0&&r.sparse===void 0){let e=eh[r.type],t=X[r.componentType],n=r.normalized===!0,i=new t(r.count*e);return Promise.resolve(new or(i,e,n))}let i=[];return r.bufferView===void 0?i.push(null):i.push(this.getDependency(`bufferView`,r.bufferView)),r.sparse!==void 0&&(i.push(this.getDependency(`bufferView`,r.sparse.indices.bufferView)),i.push(this.getDependency(`bufferView`,r.sparse.values.bufferView))),Promise.all(i).then(function(e){let i=e[0],a=eh[r.type],o=X[r.componentType],s=o.BYTES_PER_ELEMENT,c=s*a,l=r.byteOffset||0,u=r.bufferView===void 0?void 0:n.bufferViews[r.bufferView].byteStride,d=r.normalized===!0,f,p;if(u&&u!==c){let e=Math.floor(l/u),n=`InterleavedBuffer:`+r.bufferView+`:`+r.componentType+`:`+e+`:`+r.count,c=t.cache.get(n);c||(f=new o(i,e*u,r.count*u/s),c=new ie(f,u/s),t.cache.add(n,c)),p=new ai(c,a,l%u/s,d)}else f=i===null?new o(r.count*a):new o(i,l,r.count*a),p=new or(f,a,d);if(r.sparse!==void 0){let t=eh.SCALAR,n=X[r.sparse.indices.componentType],s=r.sparse.indices.byteOffset||0,c=r.sparse.values.byteOffset||0,l=new n(e[1],s,r.sparse.count*t),u=new o(e[2],c,r.sparse.count*a);i!==null&&(p=new or(p.array.slice(),p.itemSize,p.normalized)),p.normalized=!1;for(let e=0,t=l.length;e<t;e++){let t=l[e];if(p.setX(t,u[e*a]),a>=2&&p.setY(t,u[e*a+1]),a>=3&&p.setZ(t,u[e*a+2]),a>=4&&p.setW(t,u[e*a+3]),a>=5)throw Error(`THREE.GLTFLoader: Unsupported itemSize in sparse BufferAttribute.`)}p.normalized=d}return p})}loadTexture(e){let t=this.json,n=this.options,r=t.textures[e].source,i=t.images[r],a=this.textureLoader;if(i.uri){let e=n.manager.getHandler(i.uri);e!==null&&(a=e)}return this.loadTextureImage(e,r,a)}loadTextureImage(e,t,n){let r=this,i=this.json,a=i.textures[e],o=i.images[t],s=(o.uri||o.bufferView)+`:`+a.sampler;if(this.textureCache[s])return this.textureCache[s];let c=this.loadImageSource(t,n).then(function(t){t.flipY=!1,t.name=a.name||o.name||``,t.name===``&&typeof o.uri==`string`&&o.uri.startsWith(`data:image/`)===!1&&(t.name=o.uri);let n=(i.samplers||{})[a.sampler]||{};return t.magFilter=um[n.magFilter]||1006,t.minFilter=um[n.minFilter]||1008,t.wrapS=dm[n.wrapS]||1e3,t.wrapT=dm[n.wrapT]||1e3,t.generateMipmaps=!t.isCompressedTexture&&t.minFilter!==1003&&t.minFilter!==1006,r.associations.set(t,{textures:e}),t}).catch(function(){return null});return this.textureCache[s]=c,c}loadImageSource(e,n){let r=this,i=this.json,a=this.options;if(this.sourceCache[e]!==void 0)return this.sourceCache[e].then(e=>e.clone());let o=i.images[e],s=self.URL||self.webkitURL,c=o.uri||``,l=!1,u;if(n.isKTX2Loader===!0&&o.bufferView!==void 0)u=r.getDependency(`bufferView`,o.bufferView).then(function(e){return new Promise(function(t,r){n.parse(e,t,r)})});else{if(o.bufferView!==void 0)c=r.getDependency(`bufferView`,o.bufferView).then(function(e){l=!0;let t=new Blob([e],{type:o.mimeType});return c=s.createObjectURL(t)});else if(o.uri===void 0)throw Error(`THREE.GLTFLoader: Image `+e+` is missing URI and bufferView`);u=Promise.resolve(c).then(function(e){return new Promise(function(r,i){let o=r;n.isImageBitmapLoader===!0&&(o=function(e){let t=new de(e);t.needsUpdate=!0,r(t)}),n.load(t.resolveURL(e,a.path),o,void 0,i)})})}let d=u.then(function(e){return l===!0&&s.revokeObjectURL(c),$(e,o),e.userData.mimeType=o.mimeType||uh(o.uri),e}).catch(function(e){throw console.error(`THREE.GLTFLoader: Couldn't load texture`,c),e});return this.sourceCache[e]=d,d}assignTexture(e,t,n,r){let i=this;return this.getDependency(`texture`,n.index).then(function(a){if(!a)return null;if(n.texCoord!==void 0&&n.texCoord>0&&(a=a.clone(),a.channel=n.texCoord),i.extensions[q.KHR_TEXTURE_TRANSFORM]){let e=n.extensions===void 0?void 0:n.extensions[q.KHR_TEXTURE_TRANSFORM];if(e){let t=i.associations.get(a);a=i.extensions[q.KHR_TEXTURE_TRANSFORM].extendTexture(a,e),i.associations.set(a,t)}}return r!==void 0&&(a.colorSpace=r),e[t]=a,a})}assignFinalMaterial(e){let t=e.geometry,n=e.material,r=t.attributes.tangent===void 0,i=t.attributes.color!==void 0,a=t.attributes.normal===void 0;if(e.isPoints){let e=`PointsMaterial:`+n.uuid,t=this.cache.get(e);t||(t=new ae,dt.prototype.copy.call(t,n),t.color.copy(n.color),t.map=n.map,t.sizeAttenuation=!1,this.cache.add(e,t)),n=t}else if(e.isLine){let e=`LineBasicMaterial:`+n.uuid,t=this.cache.get(e);t||(t=new h,dt.prototype.copy.call(t,n),t.color.copy(n.color),t.map=n.map,this.cache.add(e,t)),n=t}if(r||i||a){let e=`ClonedMaterial:`+n.uuid+`:`;r&&(e+=`derivative-tangents:`),i&&(e+=`vertex-colors:`),a&&(e+=`flat-shading:`);let t=this.cache.get(e);t||(t=n.clone(),i&&(t.vertexColors=!0),a&&(t.flatShading=!0),r&&(t.normalScale&&(t.normalScale.y*=-1),t.clearcoatNormalScale&&(t.clearcoatNormalScale.y*=-1)),this.cache.add(e,t),this.associations.set(t,this.associations.get(n))),n=t}e.material=n}getMaterialType(){return ct}loadMaterial(e){let t=this,n=this.json,r=this.extensions,i=n.materials[e],a,o={},s=i.extensions||{},c=[];if(s[q.KHR_MATERIALS_UNLIT]){let e=r[q.KHR_MATERIALS_UNLIT];a=e.getMaterialType(),c.push(e.extendParams(o,i,t))}else{let n=i.pbrMetallicRoughness||{};if(o.color=new A(1,1,1),o.opacity=1,Array.isArray(n.baseColorFactor)){let e=n.baseColorFactor;o.color.setRGB(e[0],e[1],e[2],D),o.opacity=e[3]}n.baseColorTexture!==void 0&&c.push(t.assignTexture(o,`map`,n.baseColorTexture,b)),o.metalness=n.metallicFactor===void 0?1:n.metallicFactor,o.roughness=n.roughnessFactor===void 0?1:n.roughnessFactor,n.metallicRoughnessTexture!==void 0&&(c.push(t.assignTexture(o,`metalnessMap`,n.metallicRoughnessTexture)),c.push(t.assignTexture(o,`roughnessMap`,n.metallicRoughnessTexture))),a=this._invokeOne(function(t){return t.getMaterialType&&t.getMaterialType(e)}),c.push(Promise.all(this._invokeAll(function(t){return t.extendMaterialParams&&t.extendMaterialParams(e,o)})))}i.doubleSided===!0&&(o.side=2);let l=i.alphaMode||rh.OPAQUE;if(l===rh.BLEND?(o.transparent=!0,o.depthWrite=!1):(o.transparent=!1,l===rh.MASK&&(o.alphaTest=i.alphaCutoff===void 0?.5:i.alphaCutoff)),i.normalTexture!==void 0&&a!==O&&(c.push(t.assignTexture(o,`normalMap`,i.normalTexture)),o.normalScale=new w(1,1),i.normalTexture.scale!==void 0)){let e=i.normalTexture.scale;o.normalScale.set(e,e)}if(i.occlusionTexture!==void 0&&a!==O&&(c.push(t.assignTexture(o,`aoMap`,i.occlusionTexture)),i.occlusionTexture.strength!==void 0&&(o.aoMapIntensity=i.occlusionTexture.strength)),i.emissiveFactor!==void 0&&a!==O){let e=i.emissiveFactor;o.emissive=new A().setRGB(e[0],e[1],e[2],D)}return i.emissiveTexture!==void 0&&a!==O&&c.push(t.assignTexture(o,`emissiveMap`,i.emissiveTexture,b)),Promise.all(c).then(function(){let n=new a(o);return i.name&&(n.name=i.name),$(n,i),t.associations.set(n,{materials:e}),i.extensions&&Q(r,n,i),n})}createUniqueName(e){let t=o.sanitizeNodeName(e||``);if(this.nodeNamesUsed.has(t)){let e=this.nodeNamesUsed.get(t)+1;return this.nodeNamesUsed.set(t,e),t+`_`+e}return this.nodeNamesUsed.set(t,0),t}loadGeometries(e){let t=this,n=this.extensions,r=this.primitiveCache;function i(e){return n[q.KHR_DRACO_MESH_COMPRESSION].decodePrimitive(e,t).then(function(n){return ng(n,e,t)})}let a=[];for(let n=0,o=e.length;n<o;n++){let o=e[n],s=sh(o),c=r[s];if(c)a.push(c.promise);else{let e;e=o.extensions&&o.extensions[q.KHR_DRACO_MESH_COMPRESSION]?i(o):ng(new k,o,t),o.mode===Y.TRIANGLE_STRIP?e=e.then(e=>ef(e,1)):o.mode===Y.TRIANGLE_FAN&&(e=e.then(e=>ef(e,2))),r[s]={primitive:o,promise:e},a.push(e)}}return Promise.all(a)}loadMesh(e){let t=this,n=this.json,a=this.extensions,o=n.meshes[e],s=o.primitives,c=[];for(let e=0,t=s.length;e<t;e++){let t=s[e].material===void 0?ih(this.cache):this.getDependency(`material`,s[e].material);c.push(t)}return c.push(t.loadGeometries(s)),Promise.all(c).then(async function(n){let c=n.slice(0,n.length-1),l=n[n.length-1],u=[];for(let n=0,r=l.length;n<r;n++){let r=l[n],d=s[n],f,p=c[n];if(d.mode===Y.TRIANGLES||d.mode===Y.TRIANGLE_STRIP||d.mode===Y.TRIANGLE_FAN||d.mode===void 0){let e=o.isSkinnedMesh===!0,t=r.hasAttribute(`skinIndex`)&&r.hasAttribute(`skinWeight`);e&&t===!1&&console.warn(`THREE.GLTFLoader: Missing skinIndex or skinWeight attributes. Skinning disabled.`),f=e&&t?new i(r,p):new M(r,p),f.isSkinnedMesh===!0&&f.normalizeSkinWeights()}else if(d.mode===Y.LINES)f=new rr(r,p);else if(d.mode===Y.LINE_STRIP)f=new et(r,p);else if(d.mode===Y.LINE_LOOP)f=new ee(r,p);else if(d.mode===Y.POINTS)f=new ti(r,p);else throw Error(`THREE.GLTFLoader: Primitive mode unsupported: `+d.mode);Object.keys(f.geometry.morphAttributes).length>0&&oh(f,o),f.name=t.createUniqueName(o.name||`mesh_`+e),$(f,o),d.extensions&&Q(a,f,d),t.assignFinalMaterial(f),u.push(f)}for(let n=0,r=u.length;n<r;n++)t.associations.set(u[n],{meshes:e,primitives:n});if(u.length===1)return o.extensions&&Q(a,u[0],o),u[0];let d=new r;o.extensions&&Q(a,d,o),t.associations.set(d,{meshes:e});for(let e=0,t=u.length;e<t;e++)d.add(u[e]);return d})}loadCamera(e){let t,n=this.json.cameras[e],r=n[n.type];if(!r)console.warn(`THREE.GLTFLoader: Missing camera parameters.`);else return n.type===`perspective`?t=new ur(cr.radToDeg(r.yfov),r.aspectRatio||1,r.znear||1,r.zfar||2e6):n.type===`orthographic`&&(t=new j(-r.xmag,r.xmag,r.ymag,-r.ymag,r.znear,r.zfar)),n.name&&(t.name=this.createUniqueName(n.name)),$(t,n),Promise.resolve(t)}loadSkin(e){let t=this.json.skins[e],n=[];for(let e=0,r=t.joints.length;e<r;e++)n.push(this._loadNodeShallow(t.joints[e]));return t.inverseBindMatrices===void 0?n.push(null):n.push(this.getDependency(`accessor`,t.inverseBindMatrices)),Promise.all(n).then(function(e){let n=e.pop(),r=e,i=[],a=[];for(let e=0,o=r.length;e<o;e++){let o=r[e];if(o){i.push(o);let t=new F;n!==null&&t.fromArray(n.array,e*16),a.push(t)}else console.warn(`THREE.GLTFLoader: Joint "%s" could not be found.`,t.joints[e])}return new ii(i,a)})}loadAnimation(e){let t=this.json,n=this,r=t.animations[e],i=r.name?r.name:`animation_`+e,a=[],o=[],s=[],c=[],l=[];for(let e=0,t=r.channels.length;e<t;e++){let t=r.channels[e],n=r.samplers[t.sampler],i=t.target,u=i.node,d=r.parameters===void 0?n.input:r.parameters[n.input],f=r.parameters===void 0?n.output:r.parameters[n.output];i.node!==void 0&&(a.push(this.getDependency(`node`,u)),o.push(this.getDependency(`accessor`,d)),s.push(this.getDependency(`accessor`,f)),c.push(n),l.push(i))}return Promise.all([Promise.all(a),Promise.all(o),Promise.all(s),Promise.all(c),Promise.all(l)]).then(function(e){let t=e[0],a=e[1],o=e[2],s=e[3],c=e[4],l=[];for(let e=0,r=t.length;e<r;e++){let r=t[e],i=a[e],u=o[e],d=s[e],f=c[e];if(r===void 0)continue;r.updateMatrix&&r.updateMatrix();let p=n._createAnimationTracks(r,i,u,d,f);if(p)for(let e=0;e<p.length;e++)l.push(p[e])}let u=new ar(i,void 0,l);return $(u,r),u})}createNodeMesh(e){let t=this.json,n=this,r=t.nodes[e];return r.mesh===void 0?null:n.getDependency(`mesh`,r.mesh).then(function(e){let t=n._getNodeRef(n.meshCache,r.mesh,e);return r.weights!==void 0&&t.traverse(function(e){if(e.isMesh)for(let t=0,n=r.weights.length;t<n;t++)e.morphTargetInfluences[t]=r.weights[t]}),t})}loadNode(e){let t=this.json,n=this,r=t.nodes[e],i=n._loadNodeShallow(e),a=[],o=r.children||[];for(let e=0,t=o.length;e<t;e++)a.push(n.getDependency(`node`,o[e]));let s=r.skin===void 0?Promise.resolve(null):n.getDependency(`skin`,r.skin);return Promise.all([i,Promise.all(a),s]).then(function(e){let t=e[0],n=e[1],r=e[2];r!==null&&t.traverse(function(e){e.isSkinnedMesh&&e.bind(r,dh)});for(let e=0,r=n.length;e<r;e++)t.add(n[e]);if(t.userData.pivot!==void 0&&n.length>0){let e=t.userData.pivot,r=n[0];t.pivot=new E().fromArray(e),t.position.x-=e[0],t.position.y-=e[1],t.position.z-=e[2],r.position.set(0,0,0),delete t.userData.pivot}return t})}_loadNodeShallow(e){let t=this.json,n=this.extensions,i=this;if(this.nodeCache[e]!==void 0)return this.nodeCache[e];let a=t.nodes[e],o=a.name?i.createUniqueName(a.name):``,s=[],c=i._invokeOne(function(t){return t.createNodeMesh&&t.createNodeMesh(e)});return c&&s.push(c),a.camera!==void 0&&s.push(i.getDependency(`camera`,a.camera).then(function(e){return i._getNodeRef(i.cameraCache,a.camera,e)})),i._invokeAll(function(t){return t.createNodeAttachment&&t.createNodeAttachment(e)}).forEach(function(e){s.push(e)}),this.nodeCache[e]=Promise.all(s).then(function(t){let s;if((s=a.isBone===!0?new nn:t.length>1?new r:t.length===1?t[0]:new on)!==t[0])for(let e=0,n=t.length;e<n;e++)s.add(t[e]);if(a.name&&(s.userData.name=a.name,s.name=o),$(s,a),a.extensions&&Q(n,s,a),a.matrix!==void 0){let e=new F;e.fromArray(a.matrix),s.applyMatrix4(e)}else a.translation!==void 0&&s.position.fromArray(a.translation),a.rotation!==void 0&&s.quaternion.fromArray(a.rotation),a.scale!==void 0&&s.scale.fromArray(a.scale);if(!i.associations.has(s))i.associations.set(s,{});else if(a.mesh!==void 0&&i.meshCache.refs[a.mesh]>1){let e=i.associations.get(s);i.associations.set(s,{...e})}return i.associations.get(s).nodes=e,s}),this.nodeCache[e]}loadScene(e){let t=this.extensions,n=this.json.scenes[e],i=this,a=new r;n.name&&(a.name=i.createUniqueName(n.name)),$(a,n),n.extensions&&Q(t,a,n);let o=n.nodes||[],s=[];for(let e=0,t=o.length;e<t;e++)s.push(i.getDependency(`node`,o[e]));return Promise.all(s).then(function(e){for(let t=0,n=e.length;t<n;t++){let n=e[t];n.parent===null?a.add(n):a.add(tf(n))}return i.associations=(e=>{let t=new Map;for(let[e,n]of i.associations)(e instanceof dt||e instanceof de)&&t.set(e,n);return e.traverse(e=>{let n=i.associations.get(e);n!=null&&t.set(e,n)}),t})(a),a})}_createAnimationTracks(t,n,r,i,a){let o=[],s=t.name?t.name:t.uuid,c=[],l;function u(e){e.morphTargetInfluences&&c.push(e.name?e.name:e.uuid)}switch(Z[a.path]===Z.weights?(u(t),t.isGroup&&t.children.forEach(u)):c.push(s),Z[a.path]){case Z.weights:l=tr;break;case Z.rotation:l=oe;break;case Z.translation:case Z.scale:l=e;break;default:l=r.itemSize===1?tr:e}let d=i.interpolation===void 0?g:nh[i.interpolation],f=this._getArrayFromAccessor(r);for(let e=0,t=c.length;e<t;e++){let t=new l(c[e]+`.`+Z[a.path],n.array,f,d);i.interpolation===`CUBICSPLINE`&&this._createCubicSplineTrackInterpolant(t),o.push(t)}return o}_getArrayFromAccessor(e){let t=e.array;if(e.normalized){let e=lh(t.constructor),n=new Float32Array(t.length);for(let r=0,i=t.length;r<i;r++)n[r]=t[r]*e;t=n}return t}_createCubicSplineTrackInterpolant(e){e.createInterpolant=function(e){return new(this instanceof oe?lm:sm)(this.times,this.values,this.getValueSize()/3,e)},e.createInterpolant.isInterpolantFactoryMethodGLTFCubicSpline=!0}};function tg(e,t,n){let r=t.attributes,i=new it;if(r.POSITION!==void 0){let e=n.json.accessors[r.POSITION],t=e.min,a=e.max;if(t!==void 0&&a!==void 0){if(i.set(new E(t[0],t[1],t[2]),new E(a[0],a[1],a[2])),e.normalized){let t=lh(X[e.componentType]);i.min.multiplyScalar(t),i.max.multiplyScalar(t)}}else{console.warn(`THREE.GLTFLoader: Missing min/max properties for accessor POSITION.`);return}}else return;let a=t.targets;if(a!==void 0){let e=new E,t=new E;for(let r=0,i=a.length;r<i;r++){let i=a[r];if(i.POSITION!==void 0){let r=n.json.accessors[i.POSITION],a=r.min,o=r.max;if(a!==void 0&&o!==void 0){if(t.setX(Math.max(Math.abs(a[0]),Math.abs(o[0]))),t.setY(Math.max(Math.abs(a[1]),Math.abs(o[1]))),t.setZ(Math.max(Math.abs(a[2]),Math.abs(o[2]))),r.normalized){let e=lh(X[r.componentType]);t.multiplyScalar(e)}e.max(t)}else console.warn(`THREE.GLTFLoader: Missing min/max properties for accessor POSITION.`)}}i.expandByVector(e)}e.boundingBox=i;let o=new le;i.getCenter(o.center),o.radius=i.min.distanceTo(i.max)/2,e.boundingSphere=o}function ng(e,t,n){let r=t.attributes,i=[];function a(t,r){return n.getDependency(`accessor`,t).then(function(t){e.setAttribute(r,t)})}for(let t in r){let n=th[t]||t.toLowerCase();n in e.attributes||i.push(a(r[t],n))}if(t.indices!==void 0&&!e.index){let r=n.getDependency(`accessor`,t.indices).then(function(t){e.setIndex(t)});i.push(r)}return nr.workingColorSpace!==`srgb-linear`&&`COLOR_0`in r&&console.warn(`THREE.GLTFLoader: Converting vertex colors from "srgb-linear" to "${nr.workingColorSpace}" not supported.`),$(e,t),tg(e,t,n),Promise.all(i).then(function(){return t.targets===void 0?e:ah(e,t.targets,n)})}function rg(e,t,n,r,i){let a=n[0],o=a.length/3,s=new Map,c=new Uint32Array(o);for(let e=0;e<o;e++){let t=`${a[e*3]} ${a[e*3+1]} ${a[e*3+2]}`;s.has(t)||s.set(t,e),c[e]=s.get(t)}let l=Array.from({length:o},()=>new Set);for(let e=0;e<t.length;e+=3)for(let n=0;n<3;n++){let r=c[t[e+n]],i=c[t[e+(n+1)%3]];r!==i&&(l[r].add(i),l[i].add(r))}for(let t=0;t<o;t++){let o=t*3,s=c[t]*3;if(s!==o){for(let e of[...r,...i])e.copyWithin(o,s,s+3);continue}let[u,d,f]=[e[o],e[o+1],e[o+2]],p=Math.abs(d)<.9?[f,0,-u]:[0,-f,d],m=Math.hypot(...p);p=p.map(e=>e/m);let h=[d*p[2]-f*p[1],f*p[0]-u*p[2],u*p[1]-d*p[0]],[g,_,v]=[0,0,0],ee=[...l[t]].map(e=>{let t=[0,1,2].map(t=>a[e*3+t]-a[o+t]),n=t[0]*p[0]+t[1]*p[1]+t[2]*p[2],r=t[0]*h[0]+t[1]*h[1]+t[2]*h[2],i=1/(t[0]**2+t[1]**2+t[2]**2);return g+=i*n*n,_+=i*n*r,v+=i*r*r,{j:e*3,x:n,y:r,w:i}}),y=g*v-_*_;if(y<1e-6)r[0].set(p,o),i[0].set(h,o);else for(let{j:e,x:t,y:a,w:s}of ee){let c=s*(v*t-_*a)/y,l=s*(g*a-_*t)/y;n.forEach((t,n)=>{for(let a=0;a<3;a++){let s=t[e+a]-t[o+a];r[n][o+a]+=c*s,i[n][o+a]+=l*s}})}}}var ig=`
#include <morphtarget_pars_vertex>
attribute float aPart;
uniform mat4 uPart[5];
`,ag=`
#ifdef VOYAGER_AIR
uniform float uReflect;
uniform float uPlane;
#else
const float uReflect = 0.0;
const float uPlane = 0.0;
#endif
${ig}
attribute vec3 color;
attribute vec4 aShell;    // nearness to the lip, then how open to the light it lies on water, in flight and at rest
attribute vec2 aUv;
uniform vec3 uForm;
varying float vPart;
varying float vLip;
varying float vOpen;
varying vec3 vLocal;      // in the part's own space
varying vec3 vBody;       // in the body's, where the slit shines
varying vec3 vBodyN;
varying vec3 vP;          // in the world, the right way up even in a mirror
varying vec3 vN;
varying vec3 vSeen;       // where it is drawn, which a mirror turns over
varying vec2 vVoyUv;
void main() {
  // The two tangents mix as the places do, and the normal is square to both (tangents.ts).
  vec3 acrossIt = normal;
  vec3 alongIt = color;
  #ifdef USE_MORPHTARGETS
  for (int i = 0; i < MORPHTARGETS_COUNT; i++) {
    acrossIt += getMorph(gl_VertexID, i, 1).xyz * morphTargetInfluences[i];
    alongIt += getMorph(gl_VertexID, i, 2).xyz * morphTargetInfluences[i];
  }
  #endif
  vec3 transformed = position;
  #include <morphtarget_vertex>
  mat4 part = uPart[int(aPart + 0.5)];
  vLocal = transformed;
  vec4 body = part * vec4(transformed, 1.0);
  vBody = body.xyz;
  vBodyN = mat3(part) * normalize(cross(acrossIt, alongIt));
  vec4 w = modelMatrix * body;
  vSeen = vP = w.xyz;
  vN = normalize(mat3(modelMatrix) * vBodyN);
  if (uReflect > 0.5) { vP.y = 2.0 * uPlane - vP.y; vN.y = -vN.y; }
  vPart = aPart;
  vLip = aShell.x;
  vOpen = dot(aShell.yzw, uForm);
  vVoyUv = vec2(aUv.x, 1.0 - aUv.y);  // glTF stores v flipped from Blender
  gl_Position = projectionMatrix * viewMatrix * w;
}
`,og=`
${ig}
varying float vToward;
void main() {
  vec3 transformed = position;
  #include <morphtarget_vertex>
  gl_Position = projectionMatrix * modelViewMatrix * uPart[int(aPart + 0.5)] * vec4(transformed, 1.0);
  vToward = ${(2*B).toFixed(1)} + (modelViewMatrix * uPart[int(aPart + 0.5)] * vec4(transformed, 1.0)).z;
}
`,sg=`varying float vToward; void main() { gl_FragColor = vec4(vToward, 0.0, 0.0, 1.0); }`,cg=`
#ifdef VOYAGER_AIR
${z}
uniform float uReflect;
uniform float uPlane;
#else

uniform vec3 uSunDir;
uniform vec3 uSunCol;
const float uReflect = 0.0;
const float uPlane = 0.0;
float shadowVis(vec3 p) { return 1.0; }
vec3 hazeTo(vec3 col, vec3 from, vec3 to) { return col; }

#endif

uniform samplerCube uWorld;    // the world round it
uniform sampler2D uShade;      // its own shadow
uniform mat4 uShadeMatrix;
uniform vec3 uShadeAt;
uniform float uHistory;
uniform vec3 uSlitDir;
uniform vec3 uSlitAxis;
uniform vec2 uSlitSize;
uniform float uSlitLight;
uniform vec3 uSlitColor;
uniform vec3 uSlitFrom;        // in the body's space: the slit, and the way it faces
uniform vec3 uSlitWay;
uniform float uSlitLamp;
uniform vec3 uCamCore;
varying float vPart;
varying float vLip;
varying float vOpen;
varying vec3 vLocal;
varying vec3 vBody;
varying vec3 vBodyN;
varying vec3 vP;
varying vec3 vN;
varying vec3 vSeen;
varying vec2 vVoyUv;

// each part's band of the uv atlas, and metres per unit of (u, band)
const vec2 VOY_BAND[5] = vec2[5](vec2(0.94, 1.0), vec2(0.0, 0.34), vec2(0.34, 0.64), vec2(0.64, 0.80), vec2(0.80, 0.94));
const vec2 VOY_SCALE[5] = vec2[5](vec2(3.77, 1.885), vec2(6.6, 4.6), vec2(6.0, 3.1), vec2(4.5, 1.9), vec2(4.6, 1.6));

float voyHash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float voyNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(voyHash(i), voyHash(i + vec2(1, 0)), u.x), mix(voyHash(i + vec2(0, 1)), voyHash(i + vec2(1, 1)), u.x), u.y);
}
float voyFbm(vec2 p) {
  float a = 0.5;
  float s = 0.0;
  for (int i = 0; i < 4; i++) {
    s += a * voyNoise(p);
    p = p * 2.03 + 17.1;
    a *= 0.5;
  }
  return s;
}
// world i (1 to 6) leaves its mark over its sixth of the journey
float voyWorld(float i) { return smoothstep((i - 1.0) / 6.0, i / 6.0, uHistory); }

float voyCapsule(vec2 q, float halfWidth, float halfLength) {
  return length(vec2(q.x, max(abs(q.y) - (halfLength - halfWidth), 0.0))) - halfWidth;
}
/** A line of half width w at distance d, never thinner than the pixel but fainter as it should be. */
float voyLine(float d, float w, float px) {
  float r = max(w, px * 0.6);
  return (1.0 - smoothstep(r - px * 0.5, r + px * 0.5, d)) * min(w / r * 1.4, 1.0);
}

/** Where a crack that starts at x = 0 on a lip has wandered to, s metres in from it. */
float voyWander(float s, float seed) {
  return (voyFbm(vec2(s * 3.1, seed)) - 0.5) * 0.5 + (voyNoise(vec2(s * 21.0, seed + 3.0)) - 0.5) * 0.05;
}
/** A crack w metres wide where it starts at a lip, closing to nothing at reach, with one branch. */
float voyCrack(float x, float s, float slant, float reach, float w, float seed, float px) {
  float main = voyLine(abs(x - slant * s - voyWander(s, seed)) * 0.87, w * (1.0 - s / reach), px) * (1.0 - smoothstep(reach * 0.85, reach, s));
  float t = s - reach * 0.38;
  float fork = voyLine(abs(x - slant * s - voyWander(reach * 0.38, seed) + t * 1.3 - voyWander(t, seed + 9.0) + voyWander(0.0, seed + 9.0)) * 0.6, w * 0.45, px) * step(0.0, t) * (1.0 - smoothstep(reach * 0.2, reach * 0.34, t));
  return max(main, fork);
}
/** A mark someone in the fourth world stencilled on it: a broken ring and three strokes, r metres in radius. */
float voyGlyph(vec2 p, float r, float px) {
  float a = atan(p.y, p.x);
  float d = abs(length(p) - r) + (1.0 - step(0.09, abs(fract(a * 0.6366 + 0.3) - 0.5))) * r;
  d = min(d, length(vec2(p.x, max(abs(abs(p.y) - r * 0.68) - r * 0.44, 0.0))));
  d = min(d, length(vec2(max(abs(p.x) - r * 0.5, 0.0), p.y + r * 0.4)));
  return 1.0 - smoothstep(r * 0.09 - px, r * 0.09 + px, d);
}

/** Pits: in each cell of a grid one small chipped hole or none. x how deep in one, y its bright downwind rim. */
vec2 voyPits(vec2 p, float cell, float share, float px) {
  vec2 c = floor(p / cell);
  if (voyHash(c + 3.7) > share) return vec2(0.0);
  vec2 o = 0.3 + 0.4 * vec2(voyHash(c + 9.1), voyHash(c + 21.3));
  float r = cell * mix(0.05, 0.2, pow(voyHash(c + 31.7), 3.0));
  vec2 d = p - (c + o) * cell;
  float a = atan(d.y, d.x) + 6.28 * voyHash(c + 5.0);
  float l = length(d) * (1.0 + 0.22 * sin(a * 3.0) + 0.14 * sin(a * 5.0 + 1.0));
  float seen = min(r * r / (px * px) * 2.0, 1.0);
  return vec2(1.0 - smoothstep(r - px, r + px, l), (1.0 - smoothstep(r * 0.25, r * 0.5 + px, abs(l - r * 1.2))) * smoothstep(-0.2, 0.9, dot(d / max(l, 1e-5), vec2(0.8, 0.6)))) * seen;
}

/** Light from the world on a face turned to n, as the mean radiance it sees. */
vec3 voySkyOn(vec3 n) {
  vec3 a = normalize(cross(n, abs(n.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
  vec3 b = cross(n, a);
  vec3 s = textureLod(uWorld, n, 4.6).rgb * 0.36;
  s += (textureLod(uWorld, n + a, 4.6).rgb + textureLod(uWorld, n - a, 4.6).rgb + textureLod(uWorld, n + b, 4.6).rgb + textureLod(uWorld, n - b, 4.6).rgb) * 0.16;
  return s;
}

/** The sun past its own plates, softened as far as the sun is wide. */
float voyOwnShade(vec3 p, vec3 n) {
  vec3 q = (uShadeMatrix * vec4(p + n * 0.05, 1.0)).xyz;
  vec2 uv = q.xy * 0.5 + 0.5;
  float toward = ${B.toFixed(1)} + dot(p + n * 0.05 - uShadeAt, uSunDir) + 0.06;
  float s = 0.0;
  for (int i = 0; i < 9; i++) {
    vec2 o = (vec2(float(i % 3), float(i / 3)) - 1.0) * 0.0032;
    s += step(texture(uShade, uv + o).r, toward);
  }
  return s / 9.0;
}

void main() {
  if (uReflect > 0.5 && vP.y < uPlane) discard;

  int vp = int(vPart + 0.5);
  vec2 band = VOY_BAND[vp];
  vec2 size = VOY_SCALE[vp];
  float vv = (vVoyUv.y - band.x) / (band.y - band.x);
  float uu = vVoyUv.x;
  float outer = vp == 0 ? 1.0 : step(vv, 0.5);
  float across = vp == 0 ? 0.5 : (vv < 0.5 ? vv * 2.0 : 2.0 - vv * 2.0);
  vec2 metric = vec2(uu * size.x, vv * size.y);
  float lip = vLip;
  float s = across * size.y * 0.5;      // metres across the plate from one lip, and to the other
  float s1 = (1.0 - across) * size.y * 0.5;
  // A piece is gone from the long blade's rim, and a smaller one from the crescent's: the sky shows through.
  if (vp == 1 || vp == 2) {
    vec2 q = vp == 2 ? vec2(metric.x - 4.75, s1) : vec2(metric.x - 5.35, s);
    float r = vp == 2 ? 0.21 : 0.12;
    float a = atan(q.y, q.x);
    if (length(q * vec2(0.62, 1.0)) < r * (1.0 + 0.2 * sin(a * 3.0 + 1.0) + 0.13 * sin(a * 7.0))) discard;
  }
  float isMetal = vp == 4 ? 1.0 : 0.0;
  float isPlate = vp == 0 ? 0.0 : 1.0;
  float px = max(length(fwidth(metric)) * 0.7, 1e-5);
  vec3 base = mix(vec3(0.86, 0.845, 0.81), vec3(0.075, 0.078, 0.088), isMetal);
  float rough = mix(0.34, 0.30, isMetal);
  float glaze = 1.0 - isMetal;
  float crack = 0.0;
  vec3 n0 = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);

  // Worn edges: where the air and the water meet a plate first, the glaze is gone and the biscuit under it shows.
  // The edge wanders, and it is widest toward the tip, which moves fastest.
  float edge = vp == 1 ? 1.0 - across : vp == 2 ? across : min(across, 1.0 - across) * 1.6;
  float edgeM = edge * size.y * 0.5;
  float wander = voyFbm(vec2(metric.x * 2.6, float(vp) * 7.0));
  float wearWide = (0.035 + 0.26 * smoothstep(0.3, 0.75, wander) * smoothstep(0.1, 0.8, uu)) * isPlate;
  float wear = 1.0 - smoothstep(wearWide * 0.6, wearWide + 0.02, edgeM + (voyNoise(metric * 30.0) - 0.5) * 0.05);
  float rubbed = (1.0 - smoothstep(wearWide, wearWide * 2.5 + 0.12, edgeM)) * isPlate;

  // The scorch, on the port petal's back: one long burn, dark at its heart, ringed where the heat turned the glaze.
  float burn = 0.0;
  if (vp == 1) {
    vec2 q = (metric - vec2(0.60, 0.20) * size) * vec2(0.62, 1.0);
    q.y += 0.12 * sin(metric.x * 1.7);
    float r = length(q) + (voyFbm(metric * vec2(2.2, 5.0)) - 0.5) * 0.42;
    burn = (1.0 - smoothstep(0.02, 0.75, r)) * outer;
  }

#ifndef VOYAGER_FAR
  float drift = voyFbm(metric * 1.3) - 0.5;
  base *= 1.0 + drift * 0.07 * glaze;
  rough += drift * 0.08;
  // Dust and old water have dulled it in runs toward the root.
  float runs = smoothstep(0.5, 0.8, voyFbm(vec2(metric.x * 0.9, metric.y * 7.0)));
  base *= mix(vec3(1.0), vec3(0.86, 0.84, 0.80), runs * 0.6 * glaze * isPlate);
  float dents = voyFbm(metric * 9.0) - 0.5;
  base *= 1.0 + isMetal * dents * 0.9;
  rough += isMetal * dents * 0.35;

  // Pits, thickest toward the edges that lead.
  float hail = isPlate * glaze * (0.06 + 0.94 * rubbed * rubbed) + (1.0 - isPlate) * 0.05;
  vec2 pits = voyPits(metric, 0.045, hail * 0.8, px) + voyPits(metric + 5.3, 0.16, hail * 0.4, px);

  if (vp == 1) {
    // The long crack: in from the trailing lip, across the scorch, and the three staples that hold it.
    float x = metric.x - 0.47 * size.x;
    crack = voyCrack(x, s, 0.55, 1.6, 0.007, 2.0, px);
    float staple = 0.0;
    for (int i = 0; i < 3; i++) {
      float si = 0.34 + 0.36 * float(i);
      vec2 q = vec2(x - 0.55 * si - voyWander(si, 2.0), vv < 0.5 ? s - si : si - s);
      q = vec2(q.x * 0.88 - q.y * 0.47 * (vv < 0.5 ? 1.0 : -1.0), q.y + q.x * 0.47 * (vv < 0.5 ? 1.0 : -1.0));
      float bar = max(abs(q.x) - 0.13, abs(q.y) - 0.017);
      float foot = length(vec2(abs(q.x) - 0.13, q.y)) - 0.034;
      staple = max(staple, 1.0 - smoothstep(-px, px, min(bar, foot)));
    }
    crack *= 1.0 - staple;
    base = mix(base, vec3(0.05, 0.05, 0.055), staple);
    rough = mix(rough, 0.38, staple);
    glaze *= 1.0 - staple;
  } else if (vp == 2) {
    crack = max(voyCrack(metric.x - 4.62, s1, -0.9, 1.25, 0.006, 11.0, px), voyCrack(metric.x - 1.9, s, 0.7, 0.8, 0.004, 5.0, px));
  } else if (vp == 0) {
    crack = voyCrack(metric.x - 0.55, metric.y - 0.95, 0.4, 0.75, 0.004, 7.0, px) * step(0.95, metric.y);
  } else if (vp == 4) {
    // Holes for bolts it no longer has, and a rib rolled in it by whoever made it for something else.
    float along = metric.x / 0.42;
    vec2 q = vec2((fract(along) - 0.5) * 0.42, (across - 0.5) * size.y * 0.5 - 0.10);
    float hole = 1.0 - smoothstep(0.026 - px, 0.026 + px, length(q));
    float ring = 1.0 - smoothstep(0.010, 0.012 + px, abs(length(q) - 0.036));
    base = mix(base, vec3(0.30, 0.20, 0.13), ring * 0.8);
    base = mix(base, vec3(0.004), hole);
    float bead = abs((across - 0.5) * size.y * 0.5 + 0.12);
    base *= 1.0 + 1.2 * voyLine(abs(bead - 0.02), 0.006, px) - 0.6 * voyLine(bead, 0.012, px);
  }
  crack = clamp(crack, 0.0, 1.0);
#else
  vec2 pits = vec2(0.0);
#endif

  // Burnt glaze: straw, then rose, then blue, then soot where it was hottest.
  vec3 heat = mix(vec3(1.0), vec3(1.0, 0.86, 0.60), smoothstep(0.02, 0.22, burn));
  heat = mix(heat, vec3(0.78, 0.52, 0.46), smoothstep(0.16, 0.36, burn));
  heat = mix(heat, vec3(0.36, 0.40, 0.52), smoothstep(0.32, 0.52, burn));
  heat = mix(heat, vec3(0.075, 0.062, 0.058), smoothstep(0.46, 0.78, burn));
  base *= mix(vec3(1.0), heat, glaze);
  rough = mix(rough, 0.6, smoothstep(0.45, 0.8, burn));

  vec3 biscuit = mix(vec3(0.33, 0.245, 0.175), vec3(0.60, 0.40, 0.24), isMetal) * (0.75 + 0.5 * voyNoise(metric * 14.0));
  base = mix(base, biscuit, wear * mix(0.8, 0.9, isMetal));
  rough = mix(rough, mix(0.72, 0.28, isMetal), wear);
  glaze *= 1.0 - 0.85 * wear;
  base = mix(base, vec3(0.24, 0.19, 0.145), pits.x * 0.8);
  rough = mix(rough, 0.8, pits.x);
  if (!gl_FrontFacing) { base = biscuit * 0.7; rough = 0.8; glaze = 0.0; }  // the broken edge, seen from inside
  base = mix(base, base * 0.13, crack);
  glaze *= 1.0 - max(crack, pits.x);

  // the marks of each world
  float h1 = voyWorld(1.0), h2 = voyWorld(2.0), h3 = voyWorld(3.0), h4 = voyWorld(4.0), h5 = voyWorld(5.0), h6 = voyWorld(6.0);
  float glassDust = 0.0;
#ifndef VOYAGER_FAR
  if (uHistory > 0.0) {
    float n1 = voyFbm(metric * 3.0);
    float n2 = voyFbm(metric * 11.0 + 7.0);
    glassDust = h1 * clamp(smoothstep(0.5, 1.0, lip) + crack * 2.0, 0.0, 1.0) * step(0.83, voyNoise(metric * 140.0)) * isPlate;
    float stain = h2 * smoothstep(0.05, 0.45, 0.5 - across) * smoothstep(0.35, 0.75, voyFbm(vec2(metric.x * 4.0, metric.y * 0.7))) * isPlate;
    float dust = h3 * (1.0 - outer) * smoothstep(0.42, 0.78, n1) * (1.0 - isMetal);
    float rust = h4 * clamp(crack * 2.5 + isMetal * smoothstep(0.3, 1.0, lip) * n2 * 1.5 + smoothstep(0.66, 0.82, n2) * 0.3 * (1.0 - outer), 0.0, 1.0);
    float salt = h5 * smoothstep(0.0, 0.32, 0.32 - across + 0.06 * n1) * smoothstep(0.32, 0.6, n2) * isPlate;
    float soot = h6 * clamp(rubbed * 1.2 + lip * 0.25, 0.0, 1.0) * smoothstep(0.3, 0.7, n1);
    float glyph = vp == 2 ? h4 * voyGlyph(metric - vec2(0.56, 0.20) * size, 0.2, px) : 0.0;
    base = mix(base, vec3(0.018, 0.036, 0.024), stain * 0.75);
    base = mix(base, vec3(0.86, 0.85, 0.82), dust * 0.6);
    base = mix(base, vec3(0.28, 0.10, 0.035), rust * 0.7);
    base = mix(base, vec3(0.40, 0.11, 0.06), glyph * 0.8);
    base = mix(base, vec3(0.93, 0.93, 0.90), salt * 0.8);
    base = mix(base, vec3(0.014, 0.013, 0.012), soot * 0.7);
    rough = mix(rough, 0.86, clamp(dust + rust + glyph + salt + soot, 0.0, 1.0));
    rough = mix(rough, 0.06, glassDust);
  }
#else
  base = mix(base, vec3(0.42, 0.38, 0.33), uHistory * 0.25 * isPlate);
#endif

  // the slit: dark glass flush with the sphere, a recess behind it, a filament at the back of the recess
  vec3 slitGlow = vec3(0.0);
  float glass = 0.0;
  if (vp == 0) {
    vec3 C = uSlitDir;
    vec3 E2 = uSlitAxis;
    vec3 E1 = cross(E2, C);
    float facing = step(0.0, dot(vLocal, C));
    vec2 q = vec2(dot(vLocal, E1), dot(vLocal, E2));
    float hw = uSlitSize.x;
    float hl = uSlitSize.y;
    float sd = voyCapsule(q, hw, hl);
    float aa = max(fwidth(sd), 1e-5);
    glass = (1.0 - smoothstep(-aa, aa, sd)) * facing;
    float cut = (1.0 - smoothstep(0.0, 0.004 + aa, abs(sd - 0.004))) * facing;
    base = mix(base, base * 0.25, cut * 0.8);
  #ifndef VOYAGER_FAR
    vec3 rd = normalize(vLocal - uCamCore);
    float depth = 0.026;
    float t = (0.6 - depth - dot(vLocal, C)) / min(dot(rd, C), -0.05);
    vec3 H = vLocal + rd * t;
    vec2 fq = vec2(dot(H, E1), dot(H, E2));
    // the walls of the recess hide its back where the ray would pass outside the opening
    float wall = smoothstep(-0.002, 0.004, voyCapsule(fq, hw, hl));
    float fsd = voyCapsule(fq, hw * 0.4, hl * 0.76);
    float filament = 1.0 - smoothstep(-0.001, 0.0015, fsd);
    float halo = exp(-max(fsd, 0.0) / 0.012);
    slitGlow = uSlitColor * uSlitLight * (filament * 16.0 * (1.0 - wall) + halo * mix(1.5, 0.6, wall)) * glass;
  #else
    slitGlow = uSlitColor * uSlitLight * (9.0 * (1.0 - smoothstep(-aa, aa, voyCapsule(q, hw * 0.45, hl * 0.75))) + 1.2) * glass;
  #endif
    // light spilt on the ceramic round the opening
    slitGlow += uSlitColor * uSlitLight * (0.4 * exp(-max(sd, 0.0) / 0.035) + 0.09 * exp(-max(sd, 0.0) / 0.2)) * facing * (1.0 - glass) * base;
    // and light that comes through the thin ball itself from the lamp inside, so that it is never a black ball
    slitGlow += uSlitColor * uSlitLight * 0.17 * (0.3 + 0.7 * exp(-max(sd, 0.0) / 0.5)) * (1.0 - glass) * (1.0 - crack) * base;
    base = mix(base, vec3(0.005, 0.006, 0.007), glass);
    rough = mix(rough, 0.04, glass);
  }


  vec3 E = uReflect > 0.5 ? vec3(cameraPosition.x, 2.0 * uPlane - cameraPosition.y, cameraPosition.z) : cameraPosition;
  vec3 v = normalize(E - vP);
  vec3 n = n0;
  float ndv = clamp(dot(n, v), 0.0, 1.0);
  float open = clamp(vOpen, 0.0, 1.0);

  // Where its own plates hide the world it sees them instead, and they are nearly as pale as it is.
  vec3 lit = voySkyOn(n) * open / (1.0 - base * (1.0 - open) * 0.82);
  lit = max(mix(vec3(dot(lit, vec3(0.2126, 0.7152, 0.0722))), lit, 1.18), 0.0);  // pearl keeps the colour of what it stands in
  float sunOn = max(dot(n, uSunDir), 0.0);
  float vis = sunOn > 0.0 || dot(n, uSunDir) > -0.5 ? shadowVis(vP + uSunDir * 3.0) * voyOwnShade(vP, n) : 0.0;
  vec3 sun = uSunCol * vis;
  lit += sun * sunOn / 3.14159;

  // The slit's own light on the insides of the petals and the keels: the way it faces most, a little to every side.
  vec3 l = uSlitFrom - vBody;
  float d2 = dot(l, l);
  l /= sqrt(d2);
  float beam = pow(max(0.5 + 0.5 * dot(-l, uSlitWay), 0.0), 1.6) * isPlate;
  vec3 own = uSlitColor * uSlitLamp * beam * max(dot(normalize(vBodyN), l), 0.0) / (d2 + 0.05);
  lit += own;

  // The ceramic is thin as a cup: light on its far face comes through it warm, most at the lips.
  float thin = glaze * isPlate * (0.30 + 0.70 * lip) * (1.0 - 0.8 * smoothstep(0.4, 0.8, burn)) * (1.0 - 0.9 * crack);
  vec3 through = voySkyOn(-n) * 0.34 + uSunCol * shadowVis(vP + uSunDir * 3.0) * max(-dot(n, uSunDir), 0.0) * 1.3;
  through += uSlitColor * uSlitLamp * beam * 0.10 / (d2 + 0.2);
  vec3 col = base * lit * (1.0 - isMetal * 0.75) + base * through * vec3(1.0, 0.91, 0.80) * thin;

  // The body's own satin, and over it a clear glaze that mirrors sharper. Both are dimmed where plates close them in.
  vec3 r = reflect(-v, n);
  float shut = clamp(pow(ndv + open, exp2(-12.0 * rough - 1.0)) - 1.0 + open, 0.0, 1.0);
  float grazing = pow(1.0 - ndv, 5.0);
  vec3 f0 = mix(vec3(0.045), base * 6.0, isMetal);
  vec3 F = f0 + (max(vec3(1.0 - rough), f0) - f0) * grazing;
  // a breath of pearl: the glaze is a few wavelengths thick, and its colour turns with the angle it is seen at
  vec3 pearl = 1.0 + 0.16 * glaze * cos(6.2832 * (ndv * 1.15 + vec3(0.02, 0.36, 0.68)));
  col += textureLod(uWorld, r, 1.5 + rough * 5.0).rgb * F * shut * pearl;
  float coat = (0.045 + 0.62 * grazing) * glaze;
  col += textureLod(uWorld, r, 0.9).rgb * coat * shut * pearl;
  col += grazing * open * (0.31 * lit + 0.24 * sun * (0.3 + 0.7 * lip) + 0.12 * uSlitColor * uSlitLamp);
  col += base * base * lit * 0.10 * (1.0 - open);
  vec3 h = normalize(v + uSunDir);
  float nh = max(dot(n, h), 0.0);
  float m = rough * rough, m2 = m * m, dn = nh * nh * (m2 - 1.0) + 1.0;
  float mc = 0.0025, dc = nh * nh * (mc - 1.0) + 1.0;
  col += sun * step(0.0, dot(n, uSunDir)) * (F * m2 / (dn * dn) * 0.08 + coat * mc / (dc * dc) * 0.05);
  col += vec3(0.9, 0.95, 1.0) * glassDust * 0.15 + slitGlow + pits.y * lit * 0.25;

  gl_FragColor = vec4(hazeTo(col, cameraPosition, vSeen), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`,lg=new A(1,.8,.56),ug=new A(1,.42,.16),dg=1.5,e_=24,t_=.95,n_=.62,r_=class e{pivots;shared;object=new r;near;far;lamp={at:new E,way:new E(0,0,1),light:new A};uniforms;weights=[0,0,0,0,0];coreMatrix=new F;sees;shade;constructor(e,t,n,r){this.pivots=n,this.shared=r;let i={value:sr.map(()=>new F)};this.shade=new M(e,new f({uniforms:{uPart:i},vertexShader:og,fragmentShader:sg})),this.sees=new no(this.shade),this.uniforms={uPart:i,uForm:{value:new E(1,0,0)},uWorld:{value:this.sees.picture},uShade:{value:this.sees.shadow},uShadeMatrix:{value:this.sees.shadeMatrix},uShadeAt:{value:new E},uHistory:{value:0},uSlitDir:{value:new E(0,0,1)},uSlitAxis:{value:new E(0,1,0)},uSlitSize:{value:new E(.036,.116)},uSlitLight:{value:1},uSlitColor:{value:lg.clone()},uSlitFrom:{value:new E},uSlitWay:{value:new E},uSlitLamp:{value:0},uCamCore:{value:new E},uSunDir:r?.uSunDir??{value:new E(0,1,0)},uSunCol:r?.uSunCol??{value:new A(0,0,0)}};let a=e=>new f({defines:{...e&&{VOYAGER_FAR:1},...r&&{VOYAGER_AIR:1}},uniforms:{...r,...this.uniforms},vertexShader:ag,fragmentShader:cg,side:2});this.near=new M(e,a(!1)),this.far=new M(t,a(!0)),es(this.near,this.far.material);for(let e of[this.near,this.far,this.shade])e.morphTargetInfluences=this.weights,e.frustumCulled=!1;for(let e of[this.near,this.far])e.onBeforeRender=(t,n,r)=>{let i=new F().multiplyMatrices(e.matrixWorld,this.coreMatrix).invert();this.uniforms.uCamCore.value.setFromMatrixPosition(r.matrixWorld).applyMatrix4(i)},this.object.add(e);this.far.visible=!1}static async load(t=null,n=`/cyberworlds/models/voyager.glb`){let r=await new rf().setMeshoptDecoder(ld).loadAsync(n),i=r.scene.getObjectByName(`voyager`);if(!i)throw Error(`The Voyager model has no root named "voyager".`);let a=JSON.parse(String(i.userData.voyager));r.scene.updateMatrixWorld(!0);let o=e=>{let t=r.scene.getObjectByName(e),n=t instanceof M?t:t?.children.find(e=>e instanceof M);if(!n)throw Error(`The Voyager model has no mesh named "${e}".`);return n},s=l_(sr.map(e=>o(e))),c=l_(sr.map(e=>o(`far_${e}`)));return new e(s,c,a.pivots,t)}set detail(e){this.near.visible=e===`near`,this.far.visible=e===`far`}get detail(){return this.near.visible?`near`:`far`}setSun(e,t){this.uniforms.uSunDir.value.copy(e).normalize(),this.uniforms.uSunCol.value.copy(t)}light(e,t,n=1){let{object:r,shade:i,uniforms:a,lamp:o}=this;if(r.updateWorldMatrix(!0,!0),i.matrixWorld.copy(r.matrixWorld),a.uShadeAt.value.setFromMatrixPosition(r.matrixWorld),o.at.copy(a.uSlitFrom.value).applyMatrix4(r.matrixWorld),o.way.copy(a.uSlitWay.value).transformDirection(r.matrixWorld),o.light.copy(a.uSlitColor.value).multiplyScalar(a.uSlitLamp.value),this.shared){let{uLampAt:e,uLampWay:t,uLampCol:n,uBody:r}=this.shared;e.value.copy(o.at),t.value.copy(o.way),n.value.copy(o.light).multiplyScalar(e_),r.value.set(a.uShadeAt.value.x,a.uShadeAt.value.y-.5,a.uShadeAt.value.z,t_)}r.visible=!1,this.sees.draw(e,t,a.uShadeAt.value,a.uSunDir.value,n,this.shared),r.visible=!0}apply(e){let t=this.uniforms;rt(e.form,this.weights),t.uForm.value.set(...dn(e.form)),c_(s_,[0,0,0],e.lean),sr.forEach((n,r)=>c_(t.uPart.value[r],n===`core`?[0,0,0]:this.pivot(n,e),e.offsets[n]).premultiply(s_)),this.coreMatrix.copy(t.uPart.value[0]);let n=Math.min(1,Math.max(0,e.history)),{slit:r}=e,i=rn(r);t.uSlitDir.value.set(...i),t.uSlitAxis.value.set(...st(r)),t.uSlitSize.value.set(Math.max(r.width,.002)/2,Math.max(r.length,r.width)/2,0),t.uSlitLight.value=Math.max(0,r.light)*(1-.65*n),t.uSlitColor.value.copy(lg).lerp(ug,n),t.uHistory.value=n,t.uSlitWay.value.set(...i).transformDirection(this.coreMatrix),t.uSlitFrom.value.set(...i).multiplyScalar(n_).applyMatrix4(this.coreMatrix),t.uSlitLamp.value=dg*t.uSlitLight.value*Math.min(r.width*r.length/.016704,2)}applyShell(e,t=0){this.apply(tn(e,t))}pivot(e,t){let n=this.pivots[e];return ir(t.form,{water:n.water,flight:n.flight,rest:n.rest,water_flight:n.water_flight,flight_rest:n.flight_rest,rest_water:n.rest_water})}},i_=new s(0,0,0,`YXZ`),a_=new ei,o_=new F,s_=new F;function c_(e,t,n){return n?(i_.set(n.pitch??0,n.yaw??0,n.roll??0),a_.setFromEuler(i_),e.makeRotationFromQuaternion(a_),e.setPosition(t[0]+(n.x??0),t[1]+(n.y??0),t[2]+(n.z??0)),e.multiply(o_.makeTranslation(-t[0],-t[1],-t[2]))):e.identity()}function l_(e){let t=e.reduce((e,t)=>e+t.geometry.attributes.position.count,0),n=new Float32Array(t*3),r=new Float32Array(t*2),i=new Float32Array(t*4),a=new Float32Array(t),o=cn.map(()=>new Float32Array(t*3)),s=[n,...o].map(()=>new Float32Array(t*3)),c=s.map(()=>new Float32Array(t*3)),l=[],u=new E,f=0;e.forEach((e,t)=>{let d=e.geometry,p=e.matrixWorld,m=new ln().setFromMatrix4(p),h=new ln().getNormalMatrix(p),g=d.attributes.position,_=d.attributes.normal,v=d.attributes.uv,ee=d.attributes.color,y=g.count,b=new Float32Array(y*3);for(let e=0;e<y;e++){let o=f+e;u.fromBufferAttribute(g,e).applyMatrix4(p).toArray(n,o*3),u.fromBufferAttribute(_,e).applyMatrix3(h).normalize().toArray(b,e*3),r[o*2]=v?v.getX(e):0,r[o*2+1]=v?v.getY(e):0;for(let t=0;t<4;t++)i[o*4+t]=ee?ee.getComponent(e,t):t&&1;a[o]=t}let te=e.morphTargetDictionary;te&&cn.forEach((t,n)=>{let r=te[t];if(r===void 0)throw Error(`The Voyager part "${e.name}" has no morph target "${t}".`);let i=d.morphAttributes.position[r];for(let e=0;e<y;e++)u.fromBufferAttribute(i,e).applyMatrix3(m).toArray(o[n],(f+e)*3)});let ne=d.index.array,x=e=>e.subarray(f*3,(f+y)*3);rg(b,ne,[n,...o].map(x),s.map(x),c.map(x));for(let e of ne)l.push(f+e);f+=y});let p=e=>new d(e,3),m=new k;return m.setAttribute(`position`,p(n)),m.setAttribute(`normal`,p(s[0])),m.setAttribute(`color`,p(c[0])),m.setAttribute(`aUv`,new d(r,2)),m.setAttribute(`aShell`,new d(i,4)),m.setAttribute(`aPart`,new d(a,1)),m.setIndex(l),m.morphAttributes.position=o.map(p),m.morphAttributes.normal=s.slice(1).map(p),m.morphAttributes.color=c.slice(1).map(p),m.morphTargetsRelative=!0,m}export{oi as C,ca as S,la as _,cd as a,ta as b,os as c,ic as d,cs as f,z as g,ro as h,ld as i,tc as l,eo as m,rf as n,W as o,so as p,ud as r,U as s,r_ as t,ds as u,ia as v,ea as w,na as x,sa as y};