import{_ as e,a as t,d as n,h as r,m as i,r as a,s as o,t as s,v as c}from"./model-CwGpuzQY.js";import{At as l,B as u,Bt as d,Cn as f,D as p,Ft as m,Jn as h,Jt as g,K as _,L as v,Mn as y,Pn as b,St as x,Tt as S,Ut as C,V as w,W as T,Wn as E,Wt as D,Y as O,_n as k,b as A,bt as j,cn as M,ct as N,dr as ee,dt as P,er as te,et as ne,f as re,ft as ie,g as F,gn as ae,h as oe,ir as se,jt as ce,kn as le,lr as I,lt as ue,mr as de,mt as et,or as tt,pt as nt,q as rt,qn as it,qt as L,s as at,sn as R,sr as ot,st,tt as z,u as ct,un as lt,ur as B,ut,v as dt,vt as en,xt as V,zn as tn,zt as nn}from"./index-CAf9WGkH.js";import{t as rn}from"./lanterns-tflxBXkj.js";import{r as an,t as on}from"./relays-DueWFhbb.js";var sn=Math.PI/180,cn=[`before`,`after`,`morning`,`eve`,`starlit`,`night`],ln={before:{fog:.9,star:.62,stars:1,high:.55,highFrom:6,sun:0,sunColor:[1,.42,.22],exposure:.85,chop:.45},after:{fog:.9,star:.42,stars:.5,high:1,highFrom:6,sun:0,sunColor:[1,.46,.25],exposure:.5,chop:.4},morning:{fog:1,star:0,stars:.22,high:0,highFrom:4,sun:5,sunColor:[1,.6,.32],exposure:0,chop:1},eve:{fog:1,star:.12,stars:1,high:1,highFrom:205,sun:0,sunColor:[1,.5,.3],exposure:.3,chop:.4},starlit:{fog:1.1,star:.5,stars:1,high:.35,highFrom:-58,sun:0,sunColor:[1,.5,.3],exposure:.8,chop:.4},night:{fog:.8,star:1.2,stars:1,high:.1,highFrom:100,sun:0,sunColor:[1,.5,.3],exposure:.85,chop:.3}},un={name:`The Last Continuum`,hour:`before`,sun:{azimuth:-4*sn,elevation:3.4*sn,color:[0,0,0],size:.0052,disc:600,hidden:!0},ambient:[.05,.05,.08],ground:[.01,.01,.015],haze:{extinction:[0,0,0],height:1500,albedo:[.9,.9,.9],g:0},sky:{file:`continuum/sky-before.webp`,sunU:.5,below:2,gain:1},water:{absorb:[.3,.08,.1],scatter:[.001,.003,.003],ripple:0,wind:0,gust:300,swell:{amplitude:0,length:60,heading:0},rain:0},bake:1,grade:{exposure:1.14,contrast:.07,saturation:1.06,shadows:[.92,1,1.08],highlights:[1.08,1,.9],bloom:.045,vignette:.08,film:1.23},hours:{morning:{sun:{color:[5,3,1.6],hidden:!1},grade:{exposure:.98,contrast:.2,saturation:1.24,highlights:[1.1,1,.87]}}}},dn=256,er=66,tr=1.35,nr=Math.PI/180,rr=(e,t)=>new B(Math.cos(e*nr)*Math.cos(t*nr),Math.sin(t*nr),-Math.sin(e*nr)*Math.cos(t*nr)),ir=class{uniforms;now=ln.before;light;blend=new B;failed;skies=new Map;constructor(e,t){let n=new l(e.read(`sky.air`),dn,er,cn.length);Object.assign(n,{format:tn,type:D,minFilter:R,magFilter:R,wrapS:E,colorSpace:lt,needsUpdate:!0}),this.light=e.floats(`sky.light`),this.uniforms={...t,uAirs:{value:n},uHours:{value:new B},uSkyFrom:{value:null},uSkyTo:{value:null},uLight:{value:Array.from({length:9},()=>new B)},uFog:{value:1},uStarWay:{value:rr(-112,34)},uStarLit:{value:new B},uHigh:{value:0},uHighWay:{value:rr(6,.5)},uStars:{value:1}}}get ready(){if(this.failed)throw this.failed;return[...this.skies.values()].every(e=>e!==null)}load(e){return new se().loadAsync(`/cyberworlds/continuum/sky-${e}.webp`).then(e=>Object.assign(e,{wrapS:E,colorSpace:``,minFilter:R,generateMipmaps:!1,needsUpdate:!0}))}prepare({from:e,to:t}){for(let n of[e,t])this.skies.has(n)||(this.skies.set(n,null),this.load(n).then(e=>this.skies.set(n,e)).catch(e=>{this.failed=e}))}set(e){let{from:t,to:n,mix:r}=e;this.skies.has(t)&&this.skies.has(n)||this.prepare(e);let[i,a]=[this.skies.get(t),this.skies.get(n)];if(!i||!a)return;let o=this.uniforms;if(i===o.uSkyFrom.value&&a===o.uSkyTo.value&&r===o.uHours.value.z)return;o.uSkyFrom.value=i,o.uSkyTo.value=a;let[s,c]=[cn.indexOf(t),cn.indexOf(n)];o.uHours.value.set(s,c,r),o.uLight.value.forEach((e,t)=>e.fromArray(this.light,(s*9+t)*3).lerp(this.blend.fromArray(this.light,(c*9+t)*3),r).multiplyScalar(tr));let[l,u]=[ln[t],ln[n]],d=e=>l[e]+(u[e]-l[e])*r,f=e=>l.sunColor[e]+(u.sunColor[e]-l.sunColor[e])*r;this.now={fog:d(`fog`),star:d(`star`),stars:d(`stars`),high:d(`high`),highFrom:d(`highFrom`),sun:d(`sun`),sunColor:[f(0),f(1),f(2)],exposure:d(`exposure`),chop:d(`chop`)},o.uFog.value=this.now.fog,o.uStars.value=this.now.stars,o.uStarLit.value.set(.52,.7,1).multiplyScalar(this.now.star/Math.PI),o.uHigh.value=this.now.high*6,o.uHighWay.value.copy(rr(this.now.highFrom,.5))}},H=`
${v}
precision highp sampler2DArray;
uniform sampler2DArray uAirs;
uniform vec3 uHours;
uniform vec3 uLight[9];
uniform float uFog;
uniform vec3 uStarWay;
uniform vec3 uStarLit;
uniform float uHigh;
uniform vec3 uHighWay;
uniform float uReflect;
uniform float uPlane;
uniform sampler2D uHeights;
uniform sampler2D uLeans;
uniform sampler2D uHearths;    // light of the fires on level ground, seen from above
uniform vec4 uHearthsAt;       // its corner, and one over its width

/** Where a way in the world stands in the stored skies: across, and radians up. */
vec2 bearing(vec3 d) { return vec2(0.5 - atan(-d.z, d.x) * 0.15915494, asin(clamp(d.y, -1.0, 1.0))); }

vec3 softSky(vec2 b) {
  float v = ((b.y / PI + 0.5) * 128.0 - 62.0) / 66.0;
  return mix(textureLod(uAirs, vec3(b.x, v, uHours.x), 0.0).rgb, textureLod(uAirs, vec3(b.x, v, uHours.y), 0.0).rgb, uHours.z);
}

/** The sky's light on a surface, by the way it faces: radiance of a white one. Sea, sand and snow give some of it back from below and beside, so nothing stands quite black. */
vec3 skyLit(vec3 n) {
  float x = n.x, y = -n.z, z = n.y;
  return max(uLight[0] * 0.282095 + 0.488603 * (uLight[1] * y + uLight[2] * z + uLight[3] * x) + 1.092548 * (uLight[4] * x * y + uLight[5] * y * z + uLight[7] * x * z)
    + uLight[6] * 0.315392 * (3.0 * z * z - 1.0) + uLight[8] * 0.546274 * (x * x - y * y), 0.0) + uLight[0] * 0.282095 * 0.75;
}

/** Far things take the colour of the sky behind them, more so low down. */
vec3 airBetween(vec3 col, vec3 from, vec3 to) {
  vec3 d = to - from;
  float L = max(length(d), 1e-3);
  d /= L;
  float lo = max(min(from.y, to.y), -20.0), sg = max(abs(to.y - from.y), 10.0);
  float mean = (exp(-lo / 1500.0) - exp(-(lo + sg) / 1500.0)) / sg * 1500.0;
  float f = 1.0 - exp(-L * mean * uFog / 21000.0);
  return f < 0.002 ? col : mix(col, 0.92 * softSky(bearing(normalize(vec3(d.x, max(d.y, 0.012), d.z)))), f);
}

/** Light the fires throw on a surface, from the map of what they throw on the ground. */
vec3 hearthLit(vec3 p, vec3 n) {
  vec2 uv = (p.xz - uHearthsAt.xy) * uHearthsAt.z;
  if (min(uv.x, uv.y) <= 0.0 || max(uv.x, uv.y) >= 1.0) return vec3(0.0);
  return texture(uHearths, uv).rgb * max(0.35 + 0.65 * n.y, 0.0);
}
`,U=`
varying vec3 vP;
varying vec3 vMirror;
/** In the mirror the air runs only from the surface to the water; the water adds the rest. */
vec3 airPath(vec3 col) {
  if (uReflect < 0.5) return airBetween(col, cameraPosition, vP);
  float s = (cameraPosition.y - uPlane) / max(cameraPosition.y - vMirror.y, 1e-3);
  return airBetween(col, cameraPosition + (vMirror - cameraPosition) * s, vP);
}
vec3 toEye() { return normalize(cameraPosition - (uReflect > 0.5 ? vMirror : vP)); }
void drown() { if (uReflect > 0.5 && vP.y < uPlane - 0.05) discard; }
`,W=`
uniform float uReflect;
uniform float uPlane;
varying vec3 vP;
varying vec3 vMirror;
void place(vec3 p) {
  vP = p;
  vMirror = uReflect > 0.5 ? vec3(p.x, 2.0 * uPlane - p.y, p.z) : p;
  gl_Position = projectionMatrix * viewMatrix * vec4(vMirror, 1.0);
}
`,ar=[9,22,26,29.5,32.5,35],or=(e,t,n)=>{let r=Math.min(1,Math.max(0,(n-e)/(t-e)));return r*r*(3-2*r)};function sr(e){let t=or(38,44,e);return{hour:{from:`before`,to:`after`,mix:or(12,46,e)},six:ar.map((n,r)=>{let i=or(n,n+3.2,e),a=.5*Math.exp(-(((e-n-3)/1.3)**2)),o=Math.max(0,Math.cos(((e-40)/9-r/6)*2*Math.PI))**6;return i*(1+a+.55*t*o)}),since:e-ar[0]-1,low:or(16,50,e),open:or(36,43,e)}}var cr=[[-1392,8232],[700,8120],[4900,6300],[2650,1700]],lr=[[948,-6492,42,16,.38],[1068,-6628,58,23,1.22],[736,-6642,51,17,.84],[886,-6870,80,41,1.72],[491,-6834,64,19,.15],[384,-7142,90,48,-.33],[685,-7255,53,25,2.9],[1200,-6250,138,69,-1.85],[-811,-7564,134,36,1.1],[-617,-7388,90,26,1.5]];function ur(e,t=1.6){let n=e=>{let t=1-e,n=[t*t*t,3*e*t*t,3*e*e*t,e*e*e];return new I(cr.reduce((e,t,r)=>e+t[0]*n[r],0),cr.reduce((e,t,r)=>e+t[1]*n[r],0))},r=4e3,i=Array.from({length:r},(e,t)=>n(t/3999)),a=[0];for(let e=1;e<r;e++)a.push(a[e-1]+i[e].distanceTo(i[e-1]));let o=a[3999],s=[],c=0;for(let n=0;n<e;n++){let r=o*(n/(e-1))**t;for(;c<3998&&a[c+1]<r;)c++;let l=(r-a[c])/(a[c+1]-a[c]),u=i[c+1].clone().sub(i[c]).normalize();s.push({u:r,at:i[c].clone().lerp(i[c+1],l),along:u,inward:new I(u.y,-u.x)})}return s}ur(2)[1].u;function dr(e,t,n){let r=t.length,i=new Float32Array(e.length*r*3),a=new Float32Array(e.length*r*2);e.forEach((e,o)=>t.forEach(([t,s],c)=>{let l=t+(n?.(e.u,c)??0);i.set([e.at.x+e.inward.x*l,s,-(e.at.y+e.inward.y*l)],(o*r+c)*3),a.set([e.u,c/(r-1)],(o*r+c)*2)}));let o=[];for(let t=0;t<e.length-1;t++)for(let e=0;e<r-1;e++){let n=t*r+e;o.push(n,n+r,n+1,n+1,n+r,n+r+1)}let s=new V;return s.setAttribute(`position`,new j(i,3)),s.setAttribute(`aRun`,new j(a,2)),s.setIndex(o),s.computeBoundingSphere(),s}var ei=-16+p,G=P(-1400.9,6.36,-7947.13),ti=P(-1420,10.6,-7960),ni=z(P(.84,.225,.5)),ri=P(1040,ei,-6480),ii=[P(870,-7,-6710),P(625,-7,-6880),P(535,-7,-7180)],ai=P(0,1,0),oi=8,si=1150,K=Array.from({length:7},(e,t)=>(t+1)*si),ci={id:`continuum`,waterline:-16,start:{at:ri,yaw:.64,mode:`skim`,pace:10},bound:{at:P(785,0,-6830),radius:470},parts:[{id:`basin`,solids:lr.flatMap(([e,t,n,r,i])=>{let a=P(0,-i,0),o=P(e,-16,t),s=P(e-.18*n*Math.cos(i),-16+r*.38,t-.18*n*Math.sin(i));return[{at:o,size:P(1.8*n,3.3,.72*n),rot:a},{at:o,size:P(1.25*n,3.3,1.22*n),rot:a},{at:s,size:P(.57*n,r*.76,.4*n),rot:a}]})}],places:[],sun:ai,ears:ii.map((e,t)=>({at:e,id:[`shore`,`hearth`,`home`][t],job:`answer`,part:`basin`,latchSeconds:2+t})),words:[{id:`arrive`,text:`Below the sea, a sanctuary. Three lamps wait to be lit.`},{id:`shore`,text:`On the shore they laid out a circle in chalk.`},{id:`hearth`,text:`Every family brought a coal from its own fire.`},{id:`home`,text:`They left a place for me.`},{id:`first`,text:`Far across the water, a light answered.`},{id:`six`,text:`Six lights in the sky. One here, among the people.`},{id:`fly`,text:`Go forward to fly. Every light is a place you have been.`},{id:`end`,text:`From here, every light is somebody’s home.`}]},li=4450,ui=6100,di=3100,ea=ui/li,ta=P(G.x+7550*Math.sin(ea),0,G.z+li-7550*Math.cos(ea));function na(e){return e<=ui?e/li:ea-(e-ui)/di}function ra(e,t=0,n=0){let r=na(e),i=G.y+380*ue(e/1250)+880*ue((e-3200)/3600)+n;return e>ui?P(ta.x-(di+t)*Math.sin(r),i,ta.z+(di+t)*Math.cos(r)):P(G.x+(li-t)*Math.sin(r),i,G.z+li-(li-t)*Math.cos(r))}var ia=4;function aa(e,t,n,r){let{scene:i,voyager:a,story:o}=t,s=K.findIndex(e=>i.run<e);if(t.goal=s<0?void 0:{id:`light${s}`,label:`Fly home through the seven lights`,at:ra(K[s])},i.run===0&&o.since<ia&&n.throttle<=0&&!n.rise)return;i.run+=(110+n.throttle*52)*r,i.bank=_(i.bank,n.steer,3,r),i.across=rt(i.across+i.bank*85*r,-380,380),i.lift=_(i.lift,n.rise?180:n.sink?-120:0,.85,r);let c=ra(i.run,i.across,i.lift),l=z(ut(ra(i.run+8,i.across,i.lift),c)),u=O(l,ai);a.vel=N(ut(c,a.at),1/r),a.at=c,a.lie={fwd:z(a.vel),up:z(T(ai,N(u,i.bank*.55)))},t.shot={position:T(T(c,N(l,-31)),P(0,9,0)),gaze:z(T(l,P(0,-.08,0))),fov:64,cut:2};for(let[n,r]of K.entries())i.run>=r&&F(e,t,`light`+n);i.run>si*7.8&&F(ci,t,`end`),i.run>si*8.8&&(o.act=`departed`)}function oa(e){let t={...ci,words:[...ci.words,...e.map((e,t)=>({id:`light`+t,text:e}))]};return re(t,{scene:()=>({from:ri,clock:0,run:0,across:0,lift:0,bank:0}),deaf:(e,n)=>t.ears.find(t=>!e.ears.get(t.id).latched)?.id!==n,step(e,t,n,r){let{story:i,scene:a,voyager:o}=t;if(i.act===`start`&&(i.act=`visit`,F(e,t,`arrive`)),i.act===`visit`){for(let n of t.events)n.kind===`latched`&&(i.beats.add(n.ear),F(e,t,n.ear));let n=e.ears.findIndex(e=>!t.ears.get(e.id).latched),r=e.ears[n];if(t.goal=r&&{id:r.id,label:`Light the lamp ${[`on the shore`,`by the hearth`,`of home`][n]}`,at:r.at,ear:r.id},r)return;i.act=`answer`,i.since=0,a.from={...o.at}}if(o.mode=`adrift`,i.act===`answer`){let n=ue(i.since/oi),s=ne(a.from,G,n);s.y+=180*Math.sin(Math.PI*n),o.vel=N(ut(s,o.at),1/r),o.at=s;let c=T(s,P(26,9,12));if(t.shot=n<1?{position:c,gaze:z(ut(s,c)),fov:65}:{position:ti,gaze:ni,fov:60,cut:1},a.clock=Math.max(0,i.since-oi),a.clock>=11&&F(e,t,`first`),a.clock>=38&&F(e,t,`six`),a.clock<52)return;i.act=`after`,i.since=0,F(e,t,`fly`)}i.act===`after`&&aa(e,t,n,r)}})}function sa(e,t){let n=oe(e);if(!t)return n;let r=ri;for(let i of e.plan.ears){if(!t.latches.includes(i.id))break;n.ears.get(i.id).latched=!0,n.story.beats.add(i.id),r={...i.at,y:ei}}return A(n.voyager,r,.64),(t.act===`after`||t.act===`departed`)&&(n.story.act=`after`,n.scene.clock=52,n.voyager.mode=`adrift`,n.voyager.at={...G},n.shot={position:ti,gaze:ni,fov:60,cut:1},F(e.plan,n,`fly`)),n}var ca=[{line:[[-1900,1150,1500],[-300,1300,-2100],[1300,1420,-2900],[3e3,1500,-2900],[4100,1500,-1500]],wide:520,tall:250,puffs:84,size:[520,1050],thick:.7},{line:[[2500,1850,-2300],[3600,2e3,-2200],[4700,2100,-1500]],wide:380,tall:130,puffs:20,size:[420,820],thick:.5},{line:[[4700,1500,-1700],[4300,1400,1900],[1900,1300,3300],[-900,1200,3500]],wide:600,tall:180,puffs:40,size:[450,900],thick:.55}],la=`
${W}
attribute vec4 iPuff;    // place, size
attribute vec4 iLook;    // chance, thickness, how flat, turn
uniform float uTime;
varying vec2 vAt;
varying vec4 vLook;
varying vec3 vRight;
varying vec3 vUp;
varying float vSize;
void main() {
  vec3 c = iPuff.xyz + vec3(14.0, 0.0, 9.0) * sin(uTime * 0.01 + iLook.x * 40.0) * 6.0;
  vec3 to = normalize(cameraPosition - c);
  vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), to)), up = cross(to, right);
  vAt = position.xy;
  vLook = iLook;
  vRight = right;
  vUp = up;
  vSize = iPuff.w;
  place(c + (right * position.x + up * position.y * iLook.z) * iPuff.w);
}
`,ua=`
${H}
${U}
uniform sampler2D uBedFar;
uniform vec3 uBedFarAt;
varying vec2 vAt;
varying vec4 vLook;
varying vec3 vRight;
varying vec3 vUp;
varying float vSize;
vec3 arcAt(float t) { return vec3(46000.0 * t, 13000.0 * (1.0 - pow(abs(2.0 * t - 1.0), 2.35)), -6000.0 * pow(sin(3.14159265 * t), 1.25)); }
/** Metres of open air between a point and the arc. */
float offArc(vec3 p) {
  float t = clamp(p.x / 46000.0, 0.002, 0.45);
  vec3 T = normalize(arcAt(t + 1e-3) - arcAt(t - 1e-3));
  t = clamp(t + dot(p - arcAt(t), T) * T.x / 46000.0, 0.002, 0.45);
  T = normalize(arcAt(t + 1e-3) - arcAt(t - 1e-3));
  vec3 B = normalize(vec3(0.0, 0.0, -1.0) + T * T.z), N = cross(B, T);
  N *= sign(N.y);
  vec3 d = p - arcAt(t);
  float w = 105.0 + 2100.0 * exp(-t / 0.045) + 800.0 * exp(-t / 0.15);
  float a = abs(dot(d, B)) - w, n = dot(d, N);
  float up = n > 0.0 ? n - 0.24 * w : -n - min(0.46 * w, 900.0);
  return max(a, up);
}
void main() {
  if (uReflect > 0.5 && vP.y < uPlane) discard;
  vec2 q = vAt;
  float r = length(q);
  if (r > 1.0) discard;
  float own = vLook.x;
  float c = cos(vLook.w), s = sin(vLook.w);
  vec2 x = mat2(c, s, -s, c) * q * vSize / 2600.0 + own * 7.0;
  // Read soft: a cloud this far off has no grain.
  vec4 a = texture(uHeights, x * 0.7 + uTime * 0.0004, 2.0), b = texture(uHeights, x * 2.9 - uTime * 0.0009 + 0.3, 2.0);
  float n = a.r * 0.88 + b.r * 0.10;
  float d = (1.0 - r * r) * 1.15 + (n - 0.49) * 2.3 - 0.36;
  float alpha = smoothstep(0.0, 0.85, d) * vLook.y * (1.0 - smoothstep(0.82, 1.0, r));
  if (alpha < 0.003) discard;
  // It thins to nothing where it touches rock.
  vec2 f = (vP.xz - uBedFarAt.xy) * uBedFarAt.z;
  float over = min(f.x, f.y) > 0.0 && max(f.x, f.y) < 1.0 ? vP.y - texture(uBedFar, vec2(f.x, 1.0 - f.y)).r : 1e4;
  alpha *= smoothstep(0.0, 200.0, over) * smoothstep(0.0, 330.0, offArc(vP));
  // Lit as a heap of drops: the way it bulges, softened by what comes through it.
  vec2 l = texture(uLeans, x * 0.7 + uTime * 0.0004, 4.0).xy - 0.502, l2 = texture(uLeans, x * 2.9 - uTime * 0.0009 + 0.3, 3.0).xy - 0.502;
  vec2 g = mat2(c, -s, s, c) * (l * 2.0 + l2 * 0.25);
  vec3 to = normalize(cameraPosition - (uReflect > 0.5 ? vMirror : vP));
  vec3 m = normalize(vRight * (q.x * 0.55 - g.x) + vUp * (q.y * 0.75 + 0.25 - g.y) + to * 0.75);
  if (uReflect > 0.5) m.y = -m.y;
  float thin = 1.0 - smoothstep(0.1, 1.1, d);
  vec3 light = skyLit(m) * 0.95 + skyLit(vec3(uHighWay.x, 0.25, uHighWay.z)) * (0.25 + 0.55 * thin) + uStarLit * (0.35 + 0.65 * max(dot(m, uStarWay), 0.0));
  // The first of the sun, long before it is up below.
  float h = clamp((vP.y - 900.0) / 7000.0, 0.0, 1.0);
  vec3 dawn = mix(vec3(0.62, 0.17, 0.09), vec3(1.0, 0.50, 0.26), h);
  float side = dot(m, uHighWay);
  light += dawn * uHigh * (0.022 + 0.10 * h) * (0.4 + clamp(side * 0.8 + 0.35, 0.0, 1.0) * 1.6 + thin * 0.8);
  if (uSunCol.r > 0.0) light += uSunCol / PI * (clamp(dot(m, uSunDir) * 0.7 + 0.3, 0.0, 1.0) * 0.85 + thin * 0.25);
  gl_FragColor = vec4(airPath(light * 0.93), alpha);
}
`;function da(e,t){let n=[],r=[],i=0,a=()=>{i=(i+.61803398875)%1;let e=Math.sin(i*9973.13+n.length)*43758.5453;return e-Math.floor(e)};for(let e of ca){let t=e.line.map(e=>new B(...e));for(let i=0;i<e.puffs;i++){let o=(i+a())/e.puffs*(t.length-1),s=Math.min(Math.floor(o),t.length-2),c=t[s].clone().lerp(t[s+1],o-s),l=Math.sin(Math.PI*Math.min(1,Math.max(0,(i+.5)/e.puffs)))**.7,u=(a()+a()-1)*e.wide*(.35+.65*l),d=a()*Math.PI*2,f=(e.size[0]*.55+(e.size[1]-e.size[0]*.55)*a()**1.7)*(.4+.6*l);n.push(c.x+Math.cos(d)*u,c.y+(a()+a()-1)*e.tall,c.z+Math.sin(d)*u,f),r.push(a(),e.thick*(.35+.65*a())*(.25+.75*l),.42+.28*a(),(a()-.5)*.9)}}let o=new g;o.setAttribute(`position`,new j(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3)),o.setIndex([0,1,2,0,2,3]);let s=new L(new Float32Array(n),4),c=new L(new Float32Array(r),4);o.setAttribute(`iPuff`,s),o.setAttribute(`iLook`,c),o.instanceCount=n.length/4;let l=new k(o,new h({uniforms:{...e,...t},vertexShader:la,fragmentShader:ua,transparent:!0,depthWrite:!1,side:2}));l.frustumCulled=!1,l.renderOrder=10;let u=new B(1/0,0,0);return l.onBeforeRender=(e,t,i)=>{if(i.position.distanceTo(u)<150)return;u.copy(i.position);function a(e){return Math.hypot(n[e*4]-u.x,n[e*4+1]-u.y,n[e*4+2]-u.z)}Array.from({length:o.instanceCount},(e,t)=>t).sort((e,t)=>a(t)-a(e)).forEach((e,t)=>{s.set(n.slice(e*4,e*4+4),t*4),c.set(r.slice(e*4,e*4+4),t*4)}),s.needsUpdate=c.needsUpdate=!0},l}var eo=`
varying vec2 vUv;
vec2 h2(vec2 p, float period) { p = mod(p, period); vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float grad(vec2 p, float period) {
  vec2 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  #define G(o) dot(normalize(h2(i + o, period) - 0.5 + 1e-4), f - o)
  return mix(mix(G(vec2(0, 0)), G(vec2(1, 0)), u.x), mix(G(vec2(0, 1)), G(vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p, float period, int n, float gain) {
  float s = 0.0, a = 1.0;
  for (int k = 0; k < n; k++) { s += a * grad(p * period + float(k) * 7.0, period); period *= 2.0; a *= gain; }
  return s;
}
/** 0 in the cracks between plates, rising into each. */
float plates(vec2 p, float period) {
  p *= period;
  p += 0.35 * vec2(grad(p * 1.0 + 3.0, period), grad(p * 1.0 + 11.0, period));
  vec2 i = floor(p), f = fract(p);
  float a = 9.0, b = 9.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 o = vec2(x, y);
    float d = length(o + h2(i + o, period) - f);
    if (d < a) { b = a; a = d; } else b = min(b, d);
  }
  return smoothstep(0.0, 0.3, b - a);
}
float rough(vec2 p) { return fbm(p, 4.0, 8, 0.56); }
float hide(vec2 p) { return plates(p, 12.0) * 0.6 + plates(p + 0.31, 31.0) * 0.28 + 0.35 * fbm(p + 0.7, 24.0, 5, 0.6); }
`,to=`
${eo}
void main() { gl_FragColor = vec4(rough(vUv) * 0.42 + 0.5, hide(vUv) * 0.8, fbm(vUv + 0.37, 16.0, 6, 0.62) * 0.4 + 0.5, fbm(vUv + 0.61, 3.0, 4, 0.5) * 0.5 + 0.5); }
`,no=`
${eo}
void main() {
  const float e = 1.0 / 1024.0;
  vec2 r = vec2(rough(vUv + vec2(e, 0)) - rough(vUv - vec2(e, 0)), rough(vUv + vec2(0, e)) - rough(vUv - vec2(0, e))) / (2.0 * e);
  vec2 h = vec2(hide(vUv + vec2(e, 0)) - hide(vUv - vec2(e, 0)), hide(vUv + vec2(0, e)) - hide(vUv - vec2(0, e))) / (2.0 * e);
  gl_FragColor = vec4(r / 60.0 + 0.5, h / 160.0 + 0.5);
}
`;function ro(e,t){let n=new le(-1,1,1,-1,0,1),r=r=>{let i=new de(1024,1024,{format:tn,type:ot,minFilter:M,magFilter:R,generateMipmaps:!0,depthBuffer:!1,anisotropy:t,wrapS:E,wrapT:E}),a=new h({vertexShader:`varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,fragmentShader:r,depthTest:!1,depthWrite:!1}),o=new k(new y(2,2),a);o.frustumCulled=!1;let s=new it;return s.add(o),e.setRenderTarget(i),e.render(s,n),e.setRenderTarget(null),o.geometry.dispose(),a.dispose(),i.texture};return{heights:r(to),leans:r(no)}}var q={west:-9592,south:-6342,cell:8,width:16384},J={west:-2344,south:6906,cell:1,width:2048},Y=`
// On the flats the two upright projections together carry less than one
// 8-bit colour step. Take gradients before branching at the edge of a bank.
vec4 grainAt(vec3 p, vec3 w, float s) {
  vec3 q = p * s, dx = dFdx(q), dy = dFdy(q);
  vec4 top = texture(uHeights, q.xz);
  if (w.y > 0.997) return top;
  return top * w.y + textureGrad(uHeights, q.zy, dx.zy, dy.zy) * w.x + textureGrad(uHeights, q.xy, dx.xy, dy.xy) * w.z;
}
vec2 slope(vec4 sample_, bool plate) { return (plate ? sample_.zw : sample_.xy) - 0.5; }
vec3 leanAt(vec3 p, vec3 w, float s, bool plate) {
  vec3 q = p * s, dx = dFdx(q), dy = dFdy(q);
  vec2 a = slope(texture(uLeans, q.xz), plate);
  if (w.y > 0.997) return vec3(a.x, 0.0, a.y);
  vec2 b = slope(textureGrad(uLeans, q.zy, dx.zy, dy.zy), plate);
  vec2 c = slope(textureGrad(uLeans, q.xy, dx.xy, dy.xy), plate);
  return vec3(a.x * w.y + c.x * w.z, b.y * w.x + c.y * w.z, a.y * w.y + b.x * w.x);
}
vec3 leanAt(vec3 p, vec3 w, float s) { return leanAt(p, w, s, false); }
vec3 sides(vec3 n) { vec3 w = pow(abs(n), vec3(4.0)); return w / (w.x + w.y + w.z); }
/** Tilts a normal by a slope that lies in the world, keeping to the surface. */
vec3 tilted(vec3 n, vec3 g) { return normalize(n - (g - n * dot(g, n))); }
float ease(float x, float a, float b) { return smoothstep(a, b, x); }
float part(float x, float a, float b) { return clamp((x - a) / (b - a), 0.0, 1.0); }
`,io=`
${W}
attribute float aRun;
varying float vRun;
void main() { vRun = aRun; place(position); }
`,ao=`
${H}
${U}

uniform sampler2D uIsland;
uniform sampler2D uNear;
uniform vec3 uIslandAt;    // west, north edge as z, one over the width
uniform vec3 uNearAt;
/** Lean of the ground east and south, and the share of the sky it sees. */
vec3 groundAt(vec3 p) {
  vec2 n = (p.xz - uNearAt.xy) * uNearAt.z;
  vec2 i = (p.xz - uIslandAt.xy) * uIslandAt.z;
  vec2 e = min(n, 1.0 - n);
  float w = smoothstep(0.0, 0.02, min(e.x, e.y));
  vec3 a = texture(uIsland, i).rgb, b = texture(uNear, n).rgb;
  vec3 m = mix(a, b, w);
  vec2 s = tan((m.xy - 0.50196) * PI);
  return vec3(s.x, -s.y, m.z);
}

${Y}
uniform sampler2D uMirror;
uniform sampler2D uMirrorTall;
uniform mat4 uMirrorVP;
varying float vRun;
void main() {
  drown();
  vec3 p = vP;
  vec3 m = groundAt(p);
  vec3 n0 = normalize(vec3(-m.x, 1.0, -m.y));
  vec3 w = sides(n0);
  float far = distance(p, cameraPosition);
  vec4 a = grainAt(p, w, 1.0 / 5.5), b = grainAt(p.zyx, w.zyx, 1.0 / 47.0), c = grainAt(p, w, 1.0 / 410.0);
  float big = texture(uHeights, p.xz / 2600.0).a;
  // Beds of rock lie level in the cliffs, each its own hardness.
  float bed = texture(uHeights, vec2(p.y / 95.0 + (b.r - 0.5) * 0.12, (p.x + p.z) / 5000.0)).r;
  vec3 g = leanAt(p, w, 1.0 / 5.5) * 0.16 * (1.0 - ease(far, 120.0, 700.0)) + leanAt(p.zyx, w.zyx, 1.0 / 47.0).zyx * mix(0.30, 1.4, ease(p.y, 60.0, 130.0)) + leanAt(p, w, 1.0 / 410.0) * 1.1 * ease(p.y, 20.0, 160.0);
  g += leanAt(p, w, 1.0 / 1.3) * 0.16 * (1.0 - ease(far, 12.0, 70.0));
  float up = n0.y;
  // Close to, the ground is slabs with grit blown into their joints, and stones lying on them.
  float close = 1.0 - ease(far, 40.0, 220.0);
  vec4 s1 = grainAt(p, w, 1.0 / 9.0), s2 = grainAt(p, w, 1.0 / 2.1);
  float joint = (1.0 - part(s1.g, 0.06, 0.24)) * close;
  float grit = part(up, 0.80, 0.96) * part(b.r * 0.5 + s1.r * 0.7 + joint * 0.25, 0.36, 0.60) * (1.0 - ease(p.y, 60.0, 130.0));
  g += leanAt(p, w, 1.0 / 9.0, true) * 0.8 * close * (1.0 - grit);
  float stone = part(s2.b, 0.60, 0.70) * part(s1.a * 0.5 + b.b * 0.6, 0.48, 0.62) * (1.0 - ease(far, 18.0, 90.0)) * step(0.7, up);
  float high = ease(p.y, 20.0, 120.0);
  vec3 n = tilted(n0, g);

  float tone = bed * 0.42 + b.r * 0.34 + c.r * 0.25 + a.r * 0.4;
  vec3 col = mix(vec3(0.046, 0.044, 0.044), vec3(0.170, 0.155, 0.138), part(tone, 0.48, 0.92));
  col = mix(col, mix(vec3(0.200, 0.168, 0.134), vec3(0.300, 0.262, 0.212), ease(p.y, 25.0, 45.0)) * (0.72 + 0.56 * s2.r), grit * 0.8);
  col *= 1.0 - 0.6 * joint * (1.0 - grit);
  col = mix(col, vec3(0.085, 0.080, 0.078) * (0.6 + s2.r), stone);
  float face = 1.0 - part(up, 0.55, 0.88);
  // Rain has run down the faces and left them dark.
  float run = texture(uHeights, vec2((p.x - p.z) / 60.0, p.y / 700.0)).r;
  col = mix(col, vec3(0.038, 0.036, 0.035), part(run, 0.52, 0.70) * face * 0.8);
  // Moss and thin soil on the treads, where the wind lets it lie.
  float soil = part(up, 0.6, 0.86) * part(p.y, 6.0, 40.0) * part(c.r * 0.7 + b.r * 0.5, 0.52, 0.72);
  col = mix(col, mix(vec3(0.060, 0.043, 0.026), vec3(0.050, 0.058, 0.026), part(b.r, 0.4, 0.62)), soil * 0.85);
  // Snow: thick on what lies level, blown off the edges.
  float line = p.y + (big - 0.5) * 900.0 + (c.r - 0.5) * 260.0;
  float snow = part(line, 330.0, 720.0) * part(n.y * 0.55 + up * 0.45 + (b.r - 0.5) * 0.35, 0.58, 0.76);
  col = mix(col, vec3(0.66, 0.70, 0.76), snow);
  float stream = part(vRun, 0.70, 0.88) * part(p.y, 2.0, 14.0);
  float rushing = texture(uHeights, vec2((p.x - p.z) / 26.0, p.y / 130.0 + uTime * 0.05)).r;
  col = mix(col, vec3(0.62, 0.68, 0.72), stream * part(rushing, 0.32, 0.62));

  // The beach: the tide flats hold a film of water, and the last wave has only just left the edge.
  float over = p.y < -6.0 ? p.y + 16.0 : p.y;
  float low = part(p.y, 6.0, -11.0);
  float reach = 0.22 + 0.20 * (b.r - 0.4) + 0.05 * sin(uTime * 0.55 + b.a * 9.0 + p.x * 0.03);
  float wet = (1.0 - part(over, reach, reach + 0.5)) * step(-1.0, over);
  float pool = part(a.a * 0.5 + b.a * 0.6, 0.50, 0.60) * low * part(up, 0.97, 0.995) * (1.0 - part(over, 0.8, 1.9));
  float film = max(wet * part(up, 0.90, 0.985), pool);
  col *= mix(1.0, 0.6, max(low * 0.6 * (1.0 - face), wet));

  float sky = m.z;
  float star = max(dot(n, uStarWay), 0.0) * sky;
  float sun = 0.0;
  if (uSunCol.r > 0.0) sun = max(dot(n, uSunDir), 0.0) * shadowVis(p + n0 * 0.6);
  vec3 lit = skyLit(n) * max(sky, 0.65) + uStarLit * star + uSunCol * sun / PI + hearthLit(p, n);
  vec3 light = col * lit;

  vec3 v = toEye();
  vec3 nw = normalize(mix(n, vec3(0.0, 1.0, 0.0) + (n - n0) * 0.10, film));
  vec3 r = reflect(-v, nw);
  float F = mix(0.03, 0.02, film) + (1.0 - 0.02) * pow(1.0 - clamp(dot(nw, v), 0.0, 1.0), 5.0) * mix(0.16, 0.9, film);
  vec3 seen = softSky(bearing(normalize(vec3(r.x, abs(r.y) + 0.03, r.z)))) * sky;
  if (uReflect < 0.5 && film > 0.01 && far < 400.0) {
    vec4 q = uMirrorVP * vec4(r.x, -abs(r.y), r.z, 0.0);
    vec2 uv = q.xy / max(q.w, 1e-3) * 0.5 + 0.5;
    float in_ = step(0.0, q.w) * smoothstep(0.0, 0.05, min(min(uv.x, 1.0 - uv.x) * 3.0, min(uv.y, 1.0 - uv.y)));
    vec3 there = mix(textureLod(uMirrorTall, uv, 0.0).rgb, textureLod(uMirror, uv, 0.0).rgb, film * 0.6);
    seen = mix(seen, there, in_ * film * part(over, 1.6, 0.6));
  }
  light = light * (1.0 - F) + seen * F;
  gl_FragColor = vec4(airPath(light), 1.0);
}
`,oo=`
${W}
attribute vec3 aOwn;
varying vec3 vOwn;
varying vec2 vUv;
varying vec3 vT;
varying vec3 vB;
vec3 arc(float t) { return vec3(46000.0 * t, 13000.0 * (1.0 - pow(abs(2.0 * t - 1.0), 2.35)), -6000.0 * pow(sin(3.14159265 * clamp(t, 0.0, 1.0)), 1.25)); }
void main() {
  vOwn = aOwn;
  vUv = uv;
  float t = clamp(aOwn.x, 0.0015, 0.9985);
  vT = normalize(arc(t + 1e-3) - arc(t - 1e-3));
  vB = normalize(vec3(0.0, 0.0, -1.0) + vT * vT.z);
  place(position);
}
`,so=`
${H}
${U}
${Y}
uniform sampler2D uLay;
uniform float uRim;       // where round the arc its land ends and its hull begins
varying vec3 vOwn;
varying vec2 vUv;
varying vec3 vT;
varying vec3 vB;
void main() {
  drown();
  vec3 p = vP;
  vec3 T = normalize(vT), B = normalize(vB), N = cross(B, T);
  if (N.y < 0.0) N = -N;
  float back = vUv.y < uRim ? 1.0 : 0.0;
  vec3 m = texture(uLay, vec2(vUv.x, 1.0 - fract(vUv.y))).rgb;
  vec2 q = m.xy * 2.0 - 1.0;
  vec3 n0 = normalize(B * q.x + T * q.y + N * sqrt(max(1.0 - dot(q, q), 0.0)) * (back * 2.0 - 1.0));
  bool torn = vOwn.z > 1.02;
  if (torn) {
    vec3 f = normalize(cross(dFdx(vMirror), dFdy(vMirror)));
    if (uReflect > 0.5) f.y = -f.y;
    n0 = dot(f, toEye()) < 0.0 ? -f : f;
  }
  vec3 w = sides(n0);
  vec4 a = grainAt(p, w, 1.0 / 310.0), b = grainAt(p.zyx, w.zyx, 1.0 / 2300.0);
  float far = distance(p, cameraPosition);
  vec4 fine = grainAt(p, w, 1.0 / 46.0);
  vec3 g = leanAt(p, w, 1.0 / 310.0) * 1.5 + leanAt(p.zyx, w.zyx, 1.0 / 2300.0).zyx * 0.8 + leanAt(p, w, 1.0 / 46.0) * 1.4 * (1.0 - ease(far, 2500.0, 9000.0));
  vec3 n = tilted(n0, g);

  // The hull: laid in courses, streaked by all that has run down it.
  float along = vOwn.x * 56000.0, round_ = vUv.y;
  float lines = texture(uHeights, vec2(round_ * 9.0, along / 9000.0)).r;
  float drip = texture(uHeights, vec2(along / 1300.0, round_ * 1.1)).r;
  vec3 hull = mix(vec3(0.030, 0.030, 0.034), vec3(0.200, 0.185, 0.165), part(lines * 0.55 + a.r * 0.5, 0.40, 0.70));
  hull = mix(hull, vec3(0.018, 0.018, 0.020), part(drip, 0.53, 0.70) * 0.75);
  // The land: rock where it is steep, thin growth on the terraces, scree under the walls, snow from where it is cold.
  float level = dot(n0, N);
  vec3 land = mix(vec3(0.028, 0.028, 0.027), vec3(0.135, 0.120, 0.102), part(a.r * 0.6 + b.r * 0.3 + fine.r * 0.25, 0.44, 0.74));
  land = mix(land, vec3(0.040, 0.048, 0.024), part(level, 0.80, 0.94) * part(b.a + a.r * 0.4, 0.58, 0.78) * (1.0 - part(p.y, 2200.0, 5200.0)) * 0.8);
  float cold = p.y + (b.r - 0.5) * 2600.0 + (a.r - 0.5) * 500.0 + 900.0 * (level - 0.8);
  float snow = part(cold, 1700.0, 5200.0) * part(level * 0.6 + dot(n, N) * 0.4 + (a.r - 0.5) * 0.9 + (b.r - 0.5) * 0.7, 0.62, 0.95) * 0.85;
  land = mix(land, vec3(0.66, 0.70, 0.76), snow);
  vec3 col = torn ? mix(vec3(0.05, 0.048, 0.046), vec3(0.20, 0.18, 0.155), part(a.r, 0.35, 0.65)) : mix(hull, land, back);

  float sky = torn ? 0.7 : m.z;
  vec3 light = skyLit(n) * sky + uStarLit * max(dot(n, uStarWay), 0.0) * sky;
  if (uSunCol.r > 0.0) light += uSunCol * max(dot(n, uSunDir), 0.0) / PI;
  // Before sunrise its height already stands in sunlight: red where the light has just come, white gold at the top.
  float h = part(p.y, 1800.0, 11500.0);
  // What stands high on its back has red sky on more sides of it than one.
  float stand = part(vOwn.y, 0.45, 1.05) * back;
  vec3 dawn = h < 0.35 ? mix(vec3(0.55, 0.10, 0.045), vec3(1.0, 0.32, 0.12), h / 0.35) : mix(vec3(1.0, 0.32, 0.12), vec3(1.0, 0.70, 0.42), (h - 0.35) / 0.65);
  light += dawn * part(dot(n, uHighWay), mix(-0.12, -0.95, stand), 0.70) * part(p.y + stand * 3200.0, 1500.0, 8800.0) * uHigh * mix(1.0, sky, 0.6);
  gl_FragColor = vec4(airPath(col * light), 1.0);
}
`,co=class{group=new C;land;constructor(e,t,n){let r=new h({uniforms:{...t,...lo(n)},vertexShader:io,fragmentShader:ao,side:2}),i=e.land(`island`,q.west,q.south,q.cell),a=e.land(`near`,J.west,J.south,J.cell);this.land=[...a,...i];for(let e of this.land)this.add(e,r);for(let[r,i]of[[`arc0`,560/768],[`arc1`,.625]]){let a=new h({uniforms:{...t,uLay:{value:n[r]},uRim:{value:i}},vertexShader:oo,fragmentShader:so,side:2});for(let t of e.arc(r))this.add(t,a)}}add(e,t){let n=new k(e,t);n.layers.enable(1),this.group.add(n)}},lo=e=>({uIsland:{value:e.island},uNear:{value:e.near},uIslandAt:{value:new B(q.west,-(q.south+q.width),1/q.width)},uNearAt:{value:new B(J.west,-(J.south+J.width),1/J.width)}}),uo=`
${W}
uniform float uReversed;
attribute vec4 aRun;      // metres from its head, across from -1 to 1, half its width, how steeply it falls
varying vec4 vRun;
void main() {
  vRun = aRun;
  place(position);
  // It lies on ground that is drawn more simply the farther off it is, so it is let stand a little before it.
  gl_Position.z *= mix(0.996, 1.004, uReversed);
}
`,es=`
${H}
${U}
varying vec4 vRun;
void main() {
  drown();
  float u = vRun.x, v = vRun.y, half_ = vRun.z, fall = smoothstep(0.12, 0.6, vRun.w);
  // Water that falls goes faster and tears; on the terraces it lies in a dark bed.
  float edge = texture(uHeights, vec2(u / 90.0, v * 0.05)).r - 0.5;
  vec2 q = vec2(v * half_ / 14.0, u / 70.0 - uTime * mix(0.02, 0.16, fall));
  float a = texture(uHeights, q).r * 0.6 + texture(uHeights, q * vec2(2.3, 2.1) + 0.37).b * 0.4;
  float body = 1.0 - smoothstep(0.30, 0.62, abs(v) + edge * 0.7);
  // It comes down in threads, that part and join.
  float thread = 0.5 + 0.5 * sin(v * 9.0 + 5.0 * texture(uHeights, vec2(u / 160.0, 0.3)).r + 9.0 * texture(uHeights, vec2(u / 47.0, 0.8)).r);
  float white = body * mix(0.16, 0.85, fall) * smoothstep(0.30, 0.66, a) * mix(0.35, 1.0, thread);
  float mist = fall * (1.0 - smoothstep(0.35, 1.0, abs(v))) * 0.10;
  float wet = (1.0 - smoothstep(0.55, 1.0, abs(v) + edge * 0.5)) * 0.62;
  vec3 n = normalize(vec3(0.0, 0.7, 0.0) + (cameraPosition - vP) / distance(cameraPosition, vP) * 0.6);
  vec3 light = skyLit(n) + uStarLit * max(dot(n, uStarWay), 0.0) + uSunCol * max(dot(n, uSunDir), 0.0) / PI;
  float cover = clamp(white + mist, 0.0, 1.0);
  float all = 1.0 - (1.0 - cover) * (1.0 - wet);
  vec3 col = airPath(vec3(0.72, 0.76, 0.78) * light) * cover + airPath(vec3(0.018, 0.019, 0.020) * light + 0.05 * softSky(vec2(bearing(vP - cameraPosition).x, 0.35))) * (all - cover);
  gl_FragColor = vec4(col, all);
}
`;function ts(e,t){let n=t.floats(`streams.at`),r=t.read(`streams.ends`),i=n.length/6,a=new Float32Array(i*6),o=new Float32Array(i*8),s=[],c=0;for(let e of r){for(let t=c;t<e;t++){let[r,i]=[Math.max(c,t-1)*6,Math.min(e-1,t+1)*6],[l,u]=[n[i]-n[r],n[i+1]-n[r+1]],d=Math.hypot(l,u)||1,[f,p,m,h,g,_]=n.subarray(t*6,t*6+6);for(let[e,n]of[-1,1].entries())a.set([f-u/d*g*1.7*n,m+.8,-(p+l/d*g*1.7*n)],(t*2+e)*3),o.set([h,n,g*1.7,_],(t*2+e)*4);t>c&&s.push(t*2-2,t*2-1,t*2,t*2,t*2-1,t*2+1)}c=e}let l=new V;l.setAttribute(`position`,new j(a,3)),l.setAttribute(`aRun`,new j(o,4)),l.setIndex(s),l.computeBoundingSphere();let u=new k(l,new h({uniforms:e,vertexShader:uo,fragmentShader:es,side:2,transparent:!0,depthWrite:!1,blending:5,blendSrc:201,blendDst:205}));return u.renderOrder=2,u}var ns=7.6,rs=8;function is(e){let t=e.floats(`folk.fires`);return Array.from({length:t.length/4},(e,n)=>({x:t[n*4],y:t[n*4+2],z:-t[n*4+1],size:t[n*4+3],now:0}))}function as(e,t,n,r,i,a=[0,0,0],o=0){let s=r.length/4;e.forEach(([e,i],s)=>{for(let c=0;c<t;c++){let l=c/t*Math.PI*2,u=1+o*Math.sin(s*7.1+c*12.9+a[0]*40+a[2]*90);r.push(a[0]+e*u*Math.cos(l),a[1]+i*u,a[2]+e*u*Math.sin(l),n)}});for(let n=0;n<e.length-1;n++)for(let e=0;e<t;e++){let r=s+n*t+e,a=s+n*t+(e+1)%t;i.push(r,a+t,a,r,r+t,a+t)}}var os=`
${W}
attribute vec4 aPart;
attribute vec4 iFire;
attribute vec2 iBurn;
varying float vCoal;
varying vec2 vBurn;
varying vec3 vOwn;
void main() {
  vCoal = aPart.w;
  vBurn = iBurn;
  vOwn = aPart.xyz;
  place(iFire.xyz + aPart.xyz * iFire.w);
}
`,ss=`
${H}
${U}
${Y}
varying float vCoal;
varying vec2 vBurn;
varying vec3 vOwn;
void main() {
  drown();
  vec3 n = normalize(cross(dFdx(vMirror), dFdy(vMirror)));
  if (dot(n, toEye()) < 0.0) n = -n;
  if (uReflect > 0.5) n.y = -n.y;
  vec3 col = vec3(0.045, 0.044, 0.046) * (0.6 + 0.8 * texture(uHeights, vOwn.xz * 0.7 + vOwn.y).r);
  vec3 lit = skyLit(n) + uStarLit * max(dot(n, uStarWay), 0.0);
  if (uSunCol.r > 0.0) lit += uSunCol * max(dot(n, uSunDir), 0.0) / PI;
  // The inside of the bowl is lit by what lies in it.
  float r = length(vOwn.xz);
  float inside = step(r, min(0.93, 0.74 + 0.667 * vOwn.y)) * step(0.17, vOwn.y);
  lit += vec3(1.0, 0.42, 0.13) * vBurn.x * inside * 0.9;
  vec3 light = col * lit;
  if (vCoal > 0.5) {
    // Coals: bright in the seams, ash where they have burnt out, breathing with the draught.
    float a = texture(uHeights, vOwn.xz * 0.9 + vBurn.y).g, b = texture(uHeights, vOwn.xz * 0.5 + vBurn.y * 3.0 + uTime * 0.02).r;
    float heat = clamp(b * 1.7 - 0.35 + 0.25 * sin(uTime * 1.7 + vBurn.y * 40.0 + vOwn.x * 5.0) - part(a, 0.3, 0.8) * 0.4, 0.0, 1.0);
    light = mix(vec3(0.05, 0.045, 0.042), mix(vec3(1.0, 0.12, 0.015), vec3(1.0, 0.42, 0.11), heat) * mix(1.5, 26.0, heat * heat), part(heat, 0.05, 0.3)) * mix(0.4, 1.0, clamp(vBurn.x / 5.0, 0.0, 1.0));
  }
  gl_FragColor = vec4(airPath(light), 1.0);
}
`,cs=`
${W}
attribute vec4 iFire;
attribute vec2 iBurn;
varying vec2 vAt;
varying vec2 vBurn;
varying float vPx;
uniform float uPxPerRad;
void main() {
  vAt = position.xy;
  vBurn = iBurn;
  vec3 c = iFire.xyz;
  vec3 eye = cameraPosition;
  float far = distance(c, eye);
  vec3 to = normalize(vec3(eye.x - c.x, 0.0, eye.z - c.z));
  vec3 side = vec3(to.z, 0.0, -to.x);
  // Far off a flame is smaller than a pixel: it is drawn as large as one, and as much dimmer.
  float grow = max(1.0, 3.0 * far / uPxPerRad / iFire.w);
  vPx = 1.0 / (grow * grow);
  float w = iFire.w * grow;
  place(c + side * position.x * 0.95 * w + vec3(0.0, 0.30 * iFire.w + (position.y * 1.05 + 0.75) * w, 0.0) + to * 0.1);
}
`,ls=`
${H}
${U}
varying vec2 vAt;
varying vec2 vBurn;
varying float vPx;
void main() {
  if (uReflect > 0.5 && vP.y < uPlane) discard;
  float x = vAt.x, y = vAt.y * 0.5 + 0.5;
  float t = uTime * 0.95 + vBurn.y * 50.0;
  // Tongues: the draught lifts and splits them, more the higher they are.
  float sway = (texture(uHeights, vec2(vBurn.y, t * 0.10 - y * 0.16)).r - 0.5) * 1.5 * y;
  float lick = texture(uHeights, vec2((x + sway) * 0.21 + vBurn.y, y * 0.16 - t * 0.30)).r;
  float lick2 = texture(uHeights, vec2((x + sway) * 0.52 + vBurn.y * 3.0, y * 0.30 - t * 0.55)).r;
  float shape = 1.0 - abs(x + sway * 0.8) * (1.35 + 2.0 * y);
  float d = shape * (1.0 - y * 0.55) - 0.10 - y * 0.42 + (lick - 0.5) * (0.7 + 1.9 * y) + (lick2 - 0.5) * (0.15 + 1.0 * y);
  d *= smoothstep(0.0, 0.10, y);
  float body = smoothstep(0.02, 0.22, d);
  float core = smoothstep(0.16, 0.62, d) * (1.0 - 0.6 * y);
  vec3 col = mix(vec3(1.0, 0.115, 0.012) * 1.1, vec3(1.0, 0.30, 0.055) * 4.2, body);
  col = mix(col, vec3(1.0, 0.56, 0.20) * 11.0, core);
  float a = body * (1.0 - smoothstep(0.80, 1.0, y));
  // Far off, a whole row of them would run together into one glare.
  float power = clamp(vBurn.x / 6.0, 0.0, 1.4) * mix(1.0, 0.3, smoothstep(60.0, 240.0, distance(vP, cameraPosition)));
  // The thin air round it is lit too.
  float halo = exp(-dot(vec2(x, (y - 0.30) * 1.6), vec2(x, (y - 0.30) * 1.6)) * 5.0) * 0.045 * (1.0 - smoothstep(0.7, 1.0, abs(x))) * (1.0 - smoothstep(0.8, 1.0, y)) * smoothstep(0.0, 0.12, y);
  vec3 light = airPath(col * power) * a * vPx + vec3(1.0, 0.34, 0.08) * halo * power * vPx;
  gl_FragColor = vec4(light, a * 0.55 * vPx);
}
`,us=`
${W}
attribute vec4 iFire;
attribute vec2 iBurn;
uniform float uPxPerRad;
uniform vec3 uSunCol;
varying vec2 vAt;       // metres across, metres toward the eye
varying vec3 vPath;     // half its width, metres from fire to eye, how far along it, 0 to 1
varying float vPower;
varying float vHigh;
void main() {
  vec3 c = iFire.xyz;
  vec2 to = cameraPosition.xz - c.xz;
  // The sea or the basin, whichever it burns on.
  float water = c.y < -8.0 ? -16.0 : 0.0;
  float far = length(to), high = cameraPosition.y - water;
  to /= max(far, 1e-3);
  float s = (position.y * 0.5 + 0.5) * min(far * 0.6, 120.0);
  float wide = max(iFire.w * 0.9, 3.4 * far / uPxPerRad) * (1.0 - s / max(far, 1.0));
  vAt = vec2(position.x * wide, s);
  vPath = vec3(wide, far, s / min(far * 0.6, 120.0));
  vHigh = high;
  // Only a fire that burns at the water's own level has one, and by day the sky outshines it.
  vPower = iBurn.x * step(abs(c.y - water), 0.8) * step(uSunCol.r, 0.0) * step(2.0, high) * iFire.w * 0.8 / wide;
  vec2 p = c.xz + to * s + vec2(-to.y, to.x) * vAt.x;
  place(vPower > 0.0 ? vec3(p.x, water + 0.05 + 0.0015 * far, p.y) : vec3(0.0, -1e5, 0.0));
}
`,ds=`
${H}
${U}
varying vec2 vAt;
varying vec3 vPath;
varying float vPower;
varying float vHigh;
void main() {
  if (uReflect > 0.5) discard;
  float s = max(vAt.y, 0.3);
  float seen = vHigh / max(vPath.y - s, 1.0), sent = 1.3 / s;
  float lean = (seen - sent) * 0.5, graze = (seen + sent) * 0.5;
  float F = 0.02 + 0.98 * pow(1.0 - min(graze, 1.0), 5.0);
  float share = exp(-lean * lean / 0.02) * F;
  vec2 q = vec2(vAt.x + vPath.y, vAt.y);
  float a = texture(uHeights, q / vec2(9.0, 5.2) + vec2(uTime * 0.013, uTime * 0.05)).r, b = texture(uHeights, q / vec2(3.7, 1.7) - vec2(uTime * 0.03, -uTime * 0.09)).r;
  float wave = smoothstep(0.42, 0.66, a * 0.55 + b * 0.5) * 1.7;
  // Each wave pushes it a little to one side.
  float edge = 1.0 - smoothstep(0.1, 0.9, abs(vAt.x / vPath.x + (a - 0.5) * 1.3));
  edge *= smoothstep(0.0, 1.5, vAt.y) * (1.0 - smoothstep(0.55, 1.0, vPath.z));
  vec3 through = max(airPath(vec3(8.0)) - airPath(vec3(0.0)), 0.0) / 8.0;
  gl_FragColor = vec4(vec3(1.0, 0.40, 0.12) * min(vPower * 0.6 * share * wave * edge, 1.5) * through, 0.0);
}
`,ec=`
${W}
attribute vec4 iFire;
attribute vec2 iBurn;
varying vec2 vAt;
varying vec2 vBurn;
varying vec3 vLight;
uniform float uTime;
void main() {
  float t = position.y, own = iBurn.y;
  float h = mix(7.0, 17.0, fract(own * 13.7)) * (0.6 + 0.5 * iFire.w), w = mix(0.9, 1.9, fract(own * 7.9)) * step(0.62, fract(own * 5.3));
  vec3 c = iFire.xyz + vec3(h * 0.55 * pow(t, 1.7), 0.9 * iFire.w + h * pow(t, 0.9), h * 0.25 * pow(t, 1.7));
  float wave = uTime * 0.35 + own * 60.0;
  c.xz += h * 0.05 * t * vec2(sin(t * 8.0 - wave), cos(t * 6.0 - wave * 0.8));
  vec3 up = normalize(vec3(0.5 * t, 1.0, 0.25 * t));
  vec3 side = normalize(cross(c - cameraPosition, up));
  vAt = vec2(position.x, t);
  vBurn = iBurn;
  place(c + side * position.x * w * (0.10 + 0.90 * pow(t, 0.75)));
}
`,tc=`
${H}
${U}
varying vec2 vAt;
varying vec2 vBurn;
void main() {
  if (uReflect > 0.5) discard;
  float t = vAt.y, u = vAt.x;
  float a = texture(uHeights, vec2(u * 0.05 + vBurn.y, t * 0.30 - uTime * 0.021)).a, b = texture(uHeights, vec2(u * 0.16 + vBurn.y * 2.0, t * 0.75 - uTime * 0.05)).r;
  float edge = clamp(1.0 - pow(abs(u), 1.6), 0.0, 1.0);
  float d = edge * smoothstep(0.34, 0.74, a * 0.6 + b * 0.5) * smoothstep(1.0, 0.15, t) * smoothstep(0.0, 0.05, t);
  float near_ = smoothstep(2.0, 7.0, distance(vP, cameraPosition));
  vec3 light = (skyLit(vec3(0.0, 1.0, 0.0)) * 0.6 + skyLit(vec3(uHighWay.x, 0.1, uHighWay.z)) * 0.5 + uStarLit * 0.5) * vec3(0.80, 0.82, 0.86);
  light += vec3(1.0, 0.40, 0.12) * vBurn.x * 0.16 * exp(-t * 9.0);
  gl_FragColor = vec4(airPath(light), d * 0.24 * near_);
}
`,nc=`
attribute vec4 iFire;
attribute vec2 iBurn;
attribute float iRow;
attribute float iCount;
uniform vec4 uHearthsAt;
varying vec2 vOff;
varying vec2 vBurn;
varying float vSize;
varying float vRow;
varying float vCount;
void main() {
  vOff = position.xy * 17.0 * (0.4 + 0.6 * iFire.w);
  vBurn = iBurn;
  vSize = iFire.w;
  vRow = iRow;
  vCount = iCount;
  vec2 uv = (iFire.xz + vOff - uHearthsAt.xy) * uHearthsAt.z;
  gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0);
}
`,rc=`
uniform sampler2D uFeet;
varying vec2 vOff;
varying vec2 vBurn;
varying float vSize;
varying float vRow;
varying float vCount;
void main() {
  float r2 = dot(vOff, vOff);
  float h = 1.05 * vSize;
  float far = 17.0 * (0.4 + 0.6 * vSize);
  if (r2 >= far * far || r2 <= 0.5625 * vSize * vSize) discard;
  float e = vBurn.x * h / pow(r2 + h * h, 1.5) * (1.0 - smoothstep(0.55, 1.0, sqrt(r2) / far));
  // Its own bowl hides the ground next to it.
  e *= smoothstep(0.75, 1.5, sqrt(r2) / vSize);
  for (int i = 0; i < int(vCount + 0.5); i++) {
    vec4 f = texelFetch(uFeet, ivec2(i, int(vRow + 0.5)), 0);
    for (int k = 0; k < 2; k++) {
      vec2 foot = k == 0 ? f.xy : f.zw;
      float d2 = dot(foot, foot);
      if (d2 < 0.3 || d2 > 90.0) continue;
      float t = dot(vOff, foot) / d2;
      if (t < 0.7) continue;
      float wide = (k == 0 ? 0.42 : 0.24) * t;
      float off = length(vOff - foot * t);
      e *= 1.0 - 0.88 * (1.0 - smoothstep(0.55, 1.35, off / wide)) * smoothstep(0.75, 1.1, t) * exp(-max(t - 1.0, 0.0) * 0.22);
    }
  }
  gl_FragColor = vec4(vec3(1.0, 0.42, 0.13) * e, 1.0);
}
`,ic=240,X=260,ac=class{group=new C;map;mapAt=new ee;fire=new L(new Float32Array(960),4);burn=new L(new Float32Array(480),2);geometries=[];bowls;patches;sources=new L(new Float32Array(960),4);powers=new L(new Float32Array(480),2);count=new L(new Float32Array(ic),1);feet=new ce(new Float32Array(7680),rs,ic,tn,d);scene=new it;camera=new le(-1,1,1,-1,0,1);list=[];about=[];constructor(e,t){this.map=new de(t,t,{type:D,format:tn,minFilter:R,magFilter:R,depthBuffer:!1,generateMipmaps:!1}),this.feet.minFilter=this.feet.magFilter=f;let n=[],r=[];as([[.02,0],[.8,0],[1,.3],[1.02,.52],[.98,.6],[.8,.55],[.66,.22],[.02,.16]],24,0,n,r);for(let e=0;e<17;e++){let t=e*2.39996,i=.62*Math.sqrt((e+.4)/17),a=.13+.1*(e*.37%1);as([[.01,-.6*a],[.7*a,-.45*a],[a,0],[.7*a,.5*a],[.01,.62*a]],6,1,n,r,[i*Math.cos(t),.36-.1*i,i*Math.sin(t)],.16)}let i=[],a=[];as([[.8,0],[1,.55],[.8,.54],[.66,.22]],10,0,i,a),as([[.71,.3],[.02,.45]],10,1,i,a),this.burn.setUsage(m),this.sources.setUsage(m),this.powers.setUsage(m),this.count.setUsage(m);let o=new h({uniforms:e,vertexShader:os,fragmentShader:ss,side:2});this.bowls=[this.instanced(`aPart`,new Float32Array(n),4,r),this.instanced(`aPart`,new Float32Array(i),4,a)];for(let e of this.bowls){let t=new L(new Float32Array(960),4),n=new L(new Float32Array(480),2);t.setUsage(m),n.setUsage(m),e.setAttribute(`iFire`,t),e.setAttribute(`iBurn`,n),this.group.add(this.mesh(e,o,0))}let s=()=>this.instanced(`position`,new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3,[0,1,2,0,2,3]),c={transparent:!0,premultipliedAlpha:!0,blending:5,blendSrc:201,blendDst:205,depthWrite:!1,side:2};this.group.add(this.mesh(s(),new h({uniforms:e,vertexShader:cs,fragmentShader:ls,...c}),20)),this.group.add(this.mesh(s(),new h({uniforms:e,vertexShader:us,fragmentShader:ds,...c}),19));let l=[],u=[];for(let e=0;e<=14;e++)for(let t of[-1,0,1])l.push(t,e/14,0);for(let e=0;e<14;e++)for(let t=0;t<2;t++)u.push(e*3+t,e*3+t+1,e*3+t+4,e*3+t,e*3+t+4,e*3+t+3);this.group.add(this.mesh(this.instanced(`position`,new Float32Array(l),3,u),new h({uniforms:e,vertexShader:ec,fragmentShader:tc,transparent:!0,depthWrite:!1,side:2}),21));let d=this.patches=s();d.setAttribute(`iFire`,this.sources),d.setAttribute(`iBurn`,this.powers),d.setAttribute(`iCount`,this.count),d.setAttribute(`iRow`,new L(new Float32Array(ic).map((e,t)=>t),1)),this.scene.add(this.mesh(d,new h({uniforms:{uFeet:{value:this.feet},uHearthsAt:{value:this.mapAt}},vertexShader:nc,fragmentShader:rc,depthTest:!1,depthWrite:!1,side:2,transparent:!0,blending:5,blendSrc:201,blendDst:201,blendSrcAlpha:200,blendDstAlpha:201}),0))}instanced(e,t,n,r){let i=new g;return i.setAttribute(e,new j(t,n)),e!==`position`&&i.setAttribute(`position`,new j(new Float32Array(t.length/n*3),3)),i.setIndex(r),i.setAttribute(`iFire`,this.fire),i.setAttribute(`iBurn`,this.burn),this.geometries.push(i),i}mesh(e,t,n){let r=new k(e,t);return r.frustumCulled=!1,r.renderOrder=n,r}enter(e,t){this.list=e.slice(0,ic),this.about=this.list.map(e=>t.filter(t=>t.fires.some(t=>t.hearth===e)&&(t.x-e.x)**2+(t.z-e.z)**2<60).slice(0,rs)),this.list.forEach((e,t)=>this.fire.setXYZW(t,e.x,e.y,e.z,e.size)),this.fire.needsUpdate=!0;for(let e of this.geometries)e.instanceCount=this.list.length}flicker(e,t,n){let r=this.bowls[0],i=this.bowls[1];r.instanceCount=i.instanceCount=0;let a=r.getAttribute(`iFire`),o=r.getAttribute(`iBurn`),s=i.getAttribute(`iFire`),c=i.getAttribute(`iBurn`),l=this.list;for(let u=0;u<l.length;u++){let d=l[u],f=u*.61803%1,p=1+.1*Math.sin(e*7.3+f*50)+.08*Math.sin(e*11.9+f*90)+.1*Math.sin(e*2.1+f*30);d.now=ns*d.size*d.size*p*(1-.35*t)*(.75+.5*f),this.burn.setXY(u,d.now,f);let m=d.x-n.x,h=d.y-n.y,g=d.z-n.z;if(m*m+h*h+g*g<(30*d.size)**2){let e=r.instanceCount++;a.setXYZW(e,d.x,d.y,d.z,d.size),o.setXY(e,d.now,f)}else{let e=i.instanceCount++;s.setXYZW(e,d.x,d.y,d.z,d.size),c.setXY(e,d.now,f)}}r.instanceCount>0&&(a.clearUpdateRanges(),a.addUpdateRange(0,r.instanceCount*4),a.needsUpdate=!0,o.clearUpdateRanges(),o.addUpdateRange(0,r.instanceCount*2),o.needsUpdate=!0),i.instanceCount>0&&(s.clearUpdateRanges(),s.addUpdateRange(0,i.instanceCount*4),s.needsUpdate=!0,c.clearUpdateRanges(),c.addUpdateRange(0,i.instanceCount*2),c.needsUpdate=!0),l.length>0&&(this.burn.clearUpdateRanges(),this.burn.addUpdateRange(0,l.length*2),this.burn.needsUpdate=!0)}throwLight(e,t,n,r){let i=this.feet.image.data,a=X/this.map.width,o=e=>Math.round(e/a)*a;this.mapAt.set(o(t.x+n.x*X*.36-X/2),o(t.z+n.z*X*.36-X/2),1/X,0);let s=0;for(let e=0;e<this.list.length;e++){let t=this.list[e],n=X/2+17*(.4+.6*t.size);if(Math.abs(t.x-this.mapAt.x-X/2)>n||Math.abs(t.z-this.mapAt.y-X/2)>n)continue;this.sources.setXYZW(s,t.x,t.y,t.z,t.size),this.powers.setXY(s,t.now,this.burn.getY(e));let a=0;for(let n of this.about[e]){let e=r.get(n);if(!e)continue;let o=(s*rs+a++)*4;i[o]=e[0]-t.x,i[o+1]=e[1]-t.z,i[o+2]=e[2]-t.x,i[o+3]=e[3]-t.z}this.count.setX(s++,a)}if(!s&&!this.patches.instanceCount)return;this.patches.instanceCount=s,s>0&&(this.sources.clearUpdateRanges(),this.sources.addUpdateRange(0,s*4),this.sources.needsUpdate=!0,this.powers.clearUpdateRanges(),this.powers.addUpdateRange(0,s*2),this.powers.needsUpdate=!0,this.count.clearUpdateRanges(),this.count.addUpdateRange(0,s),this.count.needsUpdate=!0,this.feet.needsUpdate=!0);let c=e.getRenderTarget();e.setRenderTarget(this.map),e.setClearColor(0,1),e.clear(),s&&e.render(this.scene,this.camera),e.setRenderTarget(c)}},oc=[[1560,4720],[2150,3900],[2560,2900],[2700,1500]];function sc(e){let t=e=>{let t=1-e,n=[t*t*t,3*e*t*t,3*e*e*t,e*e*e];return new I(oc.reduce((e,t,r)=>e+t[0]*n[r],0),oc.reduce((e,t,r)=>e+t[1]*n[r],0))},n=0,r=Array.from({length:e},(r,i)=>{let a=t(i/(e-1));i&&(n+=a.distanceTo(t((i-1)/(e-1))));let o=t(Math.min(1,(i+.5)/(e-1))).sub(t(Math.max(0,(i-.5)/(e-1)))).normalize();return{u:n,at:a,along:o,inward:new I(-o.y,o.x)}}),i=r[0].at.clone(),a=Math.atan2(-r[0].along.y,-r[0].along.x);for(let e=1;e<=cc;e++){a+=.016;let t=new I(Math.cos(a),Math.sin(a));i.addScaledVector(t,lc),r.unshift({u:-e*lc,at:i.clone(),along:t.clone().negate(),inward:new I(t.y,-t.x)})}return r}var cc=60,lc=24,uc=(e,t,n)=>{let r=Math.min(1,Math.max(0,(n-e)/(t-e)));return r*r*(3-2*r)},dc=[[-6,-14],[0,-4],[0,9],[1.4,9.4],[1.4,37],[0,37.5],[0,40],[3.2,40.5],[3.2,43],[2.6,43],[2.6,53],[3.2,53],[3.2,55.5],[0,56],[0,60],[2.4,61],[2.6,84],[5,90],...Array.from({length:82},(e,t)=>{let n=t/81,r=Math.floor(n*9)/9+uc(.6,1,n*9-Math.floor(n*9))/9;return[5+178*(.5*n+.5*r)**1.25,90+92*Math.sin(Math.PI/2*Math.min(1,.35*n+.65*r))+3.5*Math.sin(n*9*2*Math.PI)]}),[192,176],[196,190],[188,214],[172,226],[142,236],[100,243],[40,247],[-60,246],[-220,236],[-460,200],[-800,120],[-1100,40],[-1300,-20]],el=dc.length-13,tl=`
${W}
attribute vec3 aHeel;    // metres along, where in the profile, metres out from the line
varying vec3 vN;
varying vec3 vHeel;
void main() { vN = normal; vHeel = aHeel; place(position); }
`,nl=`
${H}
${U}
${Y}
varying vec3 vN;
varying vec3 vHeel;
void main() {
  drown();
  vec3 p = vP;
  vec3 n0 = normalize(vN);
  if (dot(n0, toEye()) < 0.0) n0 = -n0;
  float u = vHeel.x, high = p.y + 16.0;
  // Marks run with the courses, and the rain runs across them.
  vec2 q = high > 230.0 ? p.xz * 0.5 : vec2(u, vHeel.y * 330.0);
  vec4 a = texture(uHeights, q / vec2(210.0, 23.0)), b = texture(uHeights, q / vec2(900.0, 130.0) + 0.37), c = texture(uHeights, vec2(q.x / 47.0, q.y / 900.0));
  float far = distance(p, cameraPosition);
  vec3 col = mix(vec3(0.060, 0.056, 0.054), vec3(0.205, 0.185, 0.160), part(a.r * 0.35 + b.r * 0.7, 0.34, 0.74));
  // The vault's nine courses run the length of the town: each stands out over the one below it, and is dark where it does.
  float course = (vHeel.y * float(LAST) - 18.0) / 81.0 * 9.0, vault = step(0.0, course) * step(course, 9.0);
  col = mix(col, vec3(0.120, 0.108, 0.096) * (0.75 + 0.5 * a.r), 0.6 * vault);
  float worn = fract(course + (b.a - 0.5) * 0.12);
  col *= 1.0 - vault * 0.52 * smoothstep(0.42, 0.72, worn) * (1.0 - smoothstep(0.86, 1.0, worn));
  col = mix(col, vec3(0.022, 0.021, 0.021), part(c.r, 0.54, 0.72) * mix(0.5, 0.12, vault));
  col = mix(col, vec3(0.30, 0.27, 0.22), part(b.b * 0.6 + a.b * 0.4, 0.60, 0.72) * 0.35);
  // Over the vault it is a hill like any other: thin soil, bare rock where it breaks.
  float hill = part(vHeel.z, 175.0, 90.0) * step(205.0, high + 180.0 * part(vHeel.z, 0.0, -300.0));
  vec4 h1 = texture(uHeights, p.xz / 47.0), h2 = texture(uHeights, p.xz / 310.0);
  col = mix(col, mix(vec3(0.11, 0.098, 0.082), vec3(0.24, 0.21, 0.172), part(h1.r * 0.5 + h2.r * 0.6, 0.38, 0.72)), hill);
  // Weed and wet as high as the basin has ever stood.
  col = mix(col, vec3(0.022, 0.026, 0.016), part(high + a.r * 5.0, 7.5, 3.0));
  vec3 g = leanAt(p, sides(n0), 1.0 / 211.0) * mix(0.45, 0.1, vault) + leanAt(p, sides(n0), 1.0 / 4.1) * 0.3 * (1.0 - ease(far, 100.0, 500.0));
  // The vents of the band: a dark mouth every 34 m, deep in a worn rim.
  float vent = 0.0;
  if (high > 43.0 && high < 53.0 && vHeel.z > 0.0) {
    vec2 m = vec2((fract((u - 3.0) / 34.0) - 0.5) * 34.0, high - 48.0);
    float d = length(max(abs(m) - vec2(5.0, 0.9), 0.0)) - 1.9;
    vent = 1.0 - smoothstep(-0.15, 0.15 + fwidth(d), d);
    g += vec3(0.0, m.y, 0.0) * 0.14 * exp(-abs(d) * 1.5);
  }
  vec3 n = tilted(n0, g);
  float under = part(-n0.y, 0.1, 0.9);
  float sky = mix(mix(0.62, 0.95, hill), 0.30, under);
  vec3 light = skyLit(n) * sky + uStarLit * max(dot(n, uStarWay), 0.0) * sky;
  // What the basin gives back from the low sky, and the town's fires all together, strongest over the thickest of it.
  light += softSky(vec2(bearing(vec3(n0.x, 0.0, n0.z)).x, 0.05)) * under * 0.20;
  float town = 0.55 + 0.9 * texture(uHeights, vec2(u / 1500.0, 0.37)).r * texture(uHeights, vec2(u / 420.0, 0.71)).r * 2.0;
  town *= smoothstep(0.0, 260.0, u) * (0.30 + 0.70 * exp(-high / 105.0));
  light += vec3(1.0, 0.46, 0.18) * town * 0.42 * (0.35 + 0.65 * clamp(0.45 - 0.55 * n.y, 0.0, 1.0)) * (1.0 + 0.04 * sin(uTime * 2.1 + u * 0.02));
  if (uSunCol.r > 0.0) light += uSunCol * max(dot(n, uSunDir), 0.0) / PI;
  gl_FragColor = vec4(airPath(col * light * (1.0 - 0.94 * vent)), 1.0);
}
`,rl=`
${W}
attribute vec4 iCup;    // foot of its cord, chance
attribute float aHot;
uniform float uTime;
varying float vHot;
varying vec3 vN;
varying float vSeed;
void main() {
  vHot = aHot;
  vN = normal;
  vSeed = iCup.w;
  // They have begun to climb: each cup of coals goes up its cord, hand over hand, and is let down again.
  float t = fract(uTime / 190.0 * (0.7 + 0.6 * iCup.w) + iCup.w * 7.3);
  float up = 6.0 + 158.0 * smoothstep(0.0, 1.0, t < 0.7 ? t / 0.7 : (1.0 - t) / 0.3);
  up += 0.35 * sin(uTime * 2.4 + iCup.w * 40.0) * step(t, 0.7);
  vec2 sway = 0.6 * vec2(sin(uTime * 0.35 + iCup.w * 50.0), cos(uTime * 0.31 + iCup.w * 30.0)) * (1.0 - up / 176.0);
  place(vec3(iCup.x + sway.x, iCup.y + up, iCup.z + sway.y) + position * 2.1);
}
`,il=`
${H}
${U}
varying float vHot;
varying vec3 vN;
varying float vSeed;
void main() {
  drown();
  vec3 n = normalize(vN);
  vec3 light = vec3(0.05) * skyLit(n);
  if (vHot > 0.5) {
    float t = uTime * 5.0 + vSeed * 60.0;
    light = mix(vec3(1.0, 0.30, 0.06), vec3(1.0, 0.55, 0.2), vHot - 1.0) * (7.0 + 2.0 * sin(t) + 1.5 * sin(t * 1.7));
  }
  gl_FragColor = vec4(airPath(light), 1.0);
}
`,al=`
${H}
${U}
varying vec3 vN;
void main() { drown(); gl_FragColor = vec4(airPath(vec3(0.16, 0.118, 0.066) * (skyLit(normalize(vN)) * 0.8 + vec3(1.0, 0.44, 0.15) * 0.08 * exp(-(vP.y + 16.0) / 60.0))), 1.0); }
`,ol=class{group=new C;wall;fullIndex;mirrorIndex;constructor(e){let t=sc(260),n=dc.length,r=new Float32Array(t.length*n*3),i=new Float32Array(t.length*n*3),a=(e,t)=>2.6*Math.sin(e/171+t*.03)*Math.sin(e/83+t*.02)+.35*Math.sin(e/31+t*.05);t.forEach((e,t)=>dc.forEach(([o,s],c)=>{let l=c>17?a(e.u,c):0,u=uc(-1380,420,e.u),d=uc(-420,420,e.u),f=c>el+4?26*Math.sin(e.u/97+c*1.3)*Math.sin(e.u/41+c*2.1):0,p=(o>0?o*(.12+.88*d):o)+l+f;r.set([e.at.x+e.inward.x*p,-16+(s+(c>20?l*.7:0)+f)*u-30*(1-u),-(e.at.y+e.inward.y*p)],(t*n+c)*3),i.set([e.u,c/(n-1),o],(t*n+c)*3)}));let o=[];for(let e=0;e<t.length-1;e++)for(let t=0;t<n-1;t++){let r=e*n+t;o.push(r,r+n,r+1,r+1,r+n,r+n+1)}let s=[],c=[];for(let e=0;e<t.length-1;e+=2)c.push(e);c[c.length-1]!==t.length-1&&c.push(t.length-1);let l=[];for(let e=0;e<n-1;e+=2)l.push(e);l[l.length-1]!==n-1&&l.push(n-1);for(let e=0;e<c.length-1;e++){let t=c[e],r=c[e+1];for(let e=0;e<l.length-1;e++){let i=l[e],a=l[e+1];s.push(t*n+i,r*n+i,t*n+a,t*n+a,r*n+i,r*n+a)}}let u=new V;u.setAttribute(`position`,new j(r,3)),u.setAttribute(`aHeel`,new j(i,3)),this.fullIndex=new j(new Uint32Array(o),1),this.mirrorIndex=new j(new Uint32Array(s),1),u.setIndex(this.fullIndex),u.computeVertexNormals(),u.computeBoundingSphere(),this.wall=new k(u,new h({uniforms:e,defines:{LAST:dc.length-1},vertexShader:tl,fragmentShader:nl,side:2})),this.group.add(this.wall),this.cords(e,t)}mirrored(e){this.wall.geometry.setIndex(e?this.mirrorIndex:this.fullIndex)}cords(e,t){let n=[],r=[],i=200;for(let e=0;i<t[t.length-1].u-200;e++){let a=t[t.findIndex(e=>e.u>=i)],o=e*.61803%1,s=168+14*o,c=new B(a.at.x+a.inward.x*s,-16,-(a.at.y+a.inward.y*s));n.push(c.x,c.y,c.z,o);let l=.07+i*12e-5,u=new V,d=[];for(let e of[0,178])for(let t=0;t<4;t++)d.push(c.x+l*Math.cos(t*Math.PI/2),c.y+e,c.z+l*Math.sin(t*Math.PI/2));u.setAttribute(`position`,new j(new Float32Array(d),3)),u.setIndex([0,1,2,3].flatMap(e=>[e,(e+1)%4,e+4,(e+1)%4,(e+1)%4+4,e+4])),u.computeVertexNormals(),r.push(u),i+=38+46*(e*.377%1)}this.group.add(new k(a(r),new h({uniforms:e,vertexShader:`${W}
varying vec3 vN;
void main() { vN = normal; place(position); }`,fragmentShader:al,side:2})));let o=[],s=[],c=[],l=e=>{let t=o.length/3;for(let[t,n,r]of e)for(let e=0;e<8;e++)o.push(t*Math.cos(e*Math.PI/4),n,t*Math.sin(e*Math.PI/4)),s.push(r);for(let n=0;n<e.length-1;n++)for(let e=0;e<8;e++){let r=t+n*8+e,i=t+n*8+(e+1)%8;c.push(r,r+8,i,i,r+8,i+8)}};l([[.02,0,0],[.8,0,0],[1,.3,0],[.98,.6,0],[.7,.45,0]]),l([[.75,.5,1],[.5,.8,1.2],[.28,1.2,1.5],[.02,1.75,1.1]]);let u=new g;u.setAttribute(`position`,new j(new Float32Array(o),3)),u.setAttribute(`aHot`,new j(new Float32Array(s),1)),u.setIndex(c),u.computeVertexNormals(),u.setAttribute(`iCup`,new L(new Float32Array(n),4)),u.instanceCount=n.length/4;let d=new k(u,new h({uniforms:e,vertexShader:rl,fragmentShader:il,side:2}));d.frustumCulled=!1,this.group.add(d)}},sl=0,cl=1,ll=2,ul=3,dl=4,eu=5,tu=[{arch:[104,22],finger:[14,7],comb:[74,6]},{arch:[40,11],finger:[7,5],comb:[38,3]},{arch:[18,6],finger:[3,3],comb:[14,2]},{arch:[10,4],finger:[2,3],comb:[6,1]}];function nu(e){let t=[],n=[],r=(e,r,i,a)=>{let o=t.length/4;for(let n=0;n<e;n++)for(let e=0;e<r;e++)t.push(...a(n,e));for(let t=0;t<e-1;t++)for(let e=0;e<(i?r:r-1);e++){let i=o+t*r+e,a=o+t*r+(e+1)%r;n.push(i,a,a+r,i,a+r,i+r)}},i=Math.PI*2,[a,o]=e.arch;r(a,o+1,!1,(e,t)=>[e/(a-1),i*t/o,0,sl]);let[s,c]=e.finger;for(let e=0;e<3;e++)r(s,c,!0,(t,n)=>[t/(s-1),i*n/c,e,cl]);let[l,u]=e.comb;for(let e=0;e<l;e++)r(u+1,3,!1,(t,n)=>[.17+.63*e/(l-1),t/u,n-1,ll]);let d=(e,t,n)=>r(e.length,t,!0,(r,a)=>[e[r][0]*Math.cos(i*a/t),e[r][0]*Math.sin(i*a/t),e[r][1],n]);if(o===4)d([[.01,-.14],[.21,-.03],[.01,.09]],4,dl);else{let e=o>8?12:6;d([[.01,-.16],[.19,-.16],[.24,-.088],[.245,-.035],[.235,-.016],[.19,-.028],[.12,-.1]],e,ul),d([[.01,-.12],[.12,-.1],[.17,-.02],[.12,.065],[.01,.09]],e,dl),r(2,3,!0,(e,t)=>[e,i*t/3,0,eu])}let f=new g;return f.setAttribute(`position`,new j(new Float32Array(t.filter((e,t)=>t%4!=3)),3)),f.setAttribute(`aKind`,new j(new Uint8Array(t.filter((e,t)=>t%4==3)),1)),f.setIndex(n),f}var ru=`
attribute float aKind;
attribute vec4 iAt;
attribute vec4 iPose;
attribute vec4 iMore;
uniform float uTime;
varying vec3 vN;
varying vec2 vSkin;
varying float vDeep;
varying float vKind;
varying float vHigh;
float eased(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }
/** The line down the middle of the body, from the heavy foot over the crown to the light one. */
vec3 spine(float s) {
  float h = iPose.x, a = 3.14159265 * s, sn = sin(a);
  float z = h * pow(max(sn, 0.0), 0.72);
  float k = z / h;
  z += iMore.x > 0.0 ? iMore.x * eased(0.5, 1.0, s) : -iMore.x * eased(0.5, 0.0, s);
  return vec3(-cos(a) * iPose.y * 0.5 * (1.0 + 0.16 * sn) + iPose.w * pow(k, 1.4), iPose.z * pow(k, 1.5) + 0.06 * sin(2.0 * a), z);
}
float thick(float s) {
  float r = s < 0.05 ? mix(0.50, 0.36, s / 0.05) : s < 0.16 ? mix(0.36, 0.27, (s - 0.05) / 0.11) : s < 0.38 ? mix(0.27, 0.285, (s - 0.16) / 0.22)
    : s < 0.55 ? mix(0.285, 0.25, (s - 0.38) / 0.17) : s < 0.75 ? mix(0.25, 0.17, (s - 0.55) / 0.20) : s < 0.92 ? mix(0.17, 0.13, (s - 0.75) / 0.17) : mix(0.13, 0.12, (s - 0.92) / 0.08);
  return r * pow(iPose.x / 3.0, 0.3);
}
vec3 along(float s) { return normalize(spine(min(s + 0.006, 1.0)) - spine(max(s - 0.006, 0.0))); }
void stand() {
  vec3 p = vec3(0.0), n = vec3(0.0, 0.0, 1.0);
  float seed = iMore.z;
  vSkin = vec2(0.0);
  vDeep = 0.0;
  vKind = aKind;
  if (aKind < 0.5) {
    float s = position.x, f = position.y;
    vec3 T = along(s), U = normalize(cross(T, vec3(0.0, 1.0, 0.0))), W = cross(T, U);
    float r = thick(s);
    // The heavy foot spreads in lobes where it takes the weight.
    if (s < 0.14) r *= 1.0 + 0.55 * pow(1.0 - s / 0.14, 1.6) * cos(3.0 * f + 0.6 + seed * 6.0);
    r *= 1.0 + 0.055 * sin(s * 23.0 + f * 2.0 + seed * 40.0) * sin(f * 3.0 - s * 9.0 + seed * 9.0);
    n = U * cos(f) + W * sin(f) * 0.9;
    p = spine(s) + r * (U * cos(f) + W * sin(f) * 1.12);
    if (iMore.x >= 0.0 || s > 0.5) p.z = max(p.z, 0.0);
    vSkin = vec2(s * 3.0 + seed * 7.0, f / 6.2831853);
  } else if (aKind < 1.5) {
    float t = position.x, f = position.y;
    vec3 root = spine(0.88), foot = spine(1.0);
    float k = position.z;
    vec3 e = foot + (k < 0.5 ? vec3(0.42, 0.30, 0.03) : k < 1.5 ? vec3(0.55, -0.12, 0.03) : vec3(0.18, -0.45, 0.03));
    // They are never still: they feel for what is under them.
    e.xy += 0.07 * vec2(sin(uTime * 0.9 + seed * 30.0 + k * 2.1), cos(uTime * 0.7 + seed * 50.0 + k * 1.3));
    e.z += 0.05 * max(sin(uTime * 1.3 + seed * 70.0 + k * 2.0), 0.0);
    vec3 mid = (root + e) * 0.5 + vec3(0.12, 0.0, 0.22 + 0.1 * length(e - root));
    p = mix(mix(root, mid, t), mix(mid, e, t), t);
    vec3 T = normalize(mix(mid - root, e - mid, t)), U = normalize(cross(T, vec3(0.0, 1.0, 0.05))), W = cross(T, U);
    n = U * cos(f) + W * sin(f);
    p += n * mix(0.095, 0.035, t);
    vSkin = vec2(t + k * 0.3 + seed * 3.0, f / 6.2831853 * 0.25);
  } else if (aKind < 2.5) {
    float q = position.x, e = position.y;
    vec3 c = spine(q), T = along(q), cen = vec3(iPose.w * 0.45, iPose.z * 0.4, iPose.x * 0.5), I = normalize(cen - c), S = normalize(cross(T, I));
    float r = thick(q);
    float d = (0.36 + 0.09 * sin(q * 31.0 + seed * 20.0) + 0.05 * sin(q * 143.0)) * sqrt(max(sin((q - 0.17) / 0.63 * 3.14159265), 0.0)) * iPose.x / 3.0;
    // Each breath opens the comb from one end to the other.
    float breath = sin(uTime * 1.1 + seed * 40.0 - q * 5.0);
    d *= 1.0 + 0.07 * breath;
    float w = r * 0.82 * (1.0 - e * e * 0.62);
    p = c + I * (r * 0.72 + (d + r * 0.28) * e) + T * (0.035 + 0.012 * breath) * sin(e * 7.0 + q * 60.0 + uTime * 0.8) * e - S * position.z * w;
    n = normalize(T + S * 0.4 * position.z);
    vDeep = e;
    vSkin = vec2(q * 9.0, e);
  } else if (iMore.w > 0.5) {
    vec3 crown = spine(0.5), hang = vec3(crown.xy + 0.05 * vec2(sin(uTime * 1.2 + seed * 9.0), cos(uTime * 1.0 + seed * 7.0)), iPose.x * 0.47);
    if (aKind > 4.5) { p = mix(crown - vec3(0.0, 0.0, 0.2), hang, position.x) + 0.018 * vec3(cos(position.y), sin(position.y), 0.0); n = vec3(cos(position.y), sin(position.y), 0.0); }
    else { p = hang + position; n = normalize(vec3(position.xy, position.z + 0.02)); }
  }
  vHigh = p.z;
  float c = cos(iAt.w), s = sin(iAt.w);
  p *= iMore.y;
  vN = vec3(n.x * c - n.y * s, n.z, -(n.x * s + n.y * c));
  place(vec3(iAt.x + p.x * c - p.y * s, iAt.y + p.z, iAt.z - (p.x * s + p.y * c)));
}
`,iu=`
${W}
attribute vec4 iFireA;
attribute vec4 iFireB;
varying vec4 vFireA;
varying vec4 vFireB;
varying float vSeed;
${ru}
void main() { stand(); vFireA = iFireA; vFireB = iFireB; vSeed = iMore.z; }
`,au=`
${H}
${U}
${Y}
varying vec3 vN;
varying vec2 vSkin;
varying float vDeep;
varying float vKind;
varying float vHigh;
varying vec4 vFireA;
varying vec4 vFireB;
varying float vSeed;
/** Light of a fire on a surface: wrapped a little round it, for flames stand taller than a point. */
vec3 fireOn(vec4 f, vec3 p, vec3 n, float through) {
  if (f.w <= 0.0) return vec3(0.0);
  vec3 d = f.xyz - p;
  float q = dot(d, d);
  float c = dot(n, d) * inversesqrt(q);
  return vec3(1.0, 0.42, 0.13) * f.w / (q + 0.5) * (max((c + 0.18) / 1.18, 0.0) + through * max(-c, 0.0));
}
void main() {
  drown();
  vec3 p = vP;
  vec3 n = normalize(vN);
  vec3 v = toEye();
  bool comb = vKind > 1.5 && vKind < 2.5;
  if (dot(n, v) < 0.0 && !(vKind > 2.5)) n = -n;
  float ground = mix(0.45, 1.0, smoothstep(0.0, 1.3, vHigh));
  vec3 col, glow = vec3(0.0);
  float through = 0.0, wet = 0.0;
  if (comb) {
    // Gill: thin leaves full of blood, darkest at the root, that light comes through.
    float k = vDeep;
    float vein = texture(uHeights, vec2(vSkin.x * 0.7, k * 0.35 + vSeed)).b;
    col = k < 0.55 ? mix(vec3(0.10, 0.016, 0.008), vec3(0.55, 0.11, 0.025), k / 0.55) : mix(vec3(0.55, 0.11, 0.025), vec3(1.0, 0.50, 0.17), (k - 0.55) / 0.45);
    glow = vec3(1.0, 0.36, 0.085) * 0.62 * pow(k, 2.6) * mix(0.55, 1.2, part(vein, 0.3, 0.7));
    through = mix(0.25, 0.75, k);
    ground *= 0.7;
  } else if (vKind < 1.5) {
    // A hide of plates, like drying mud, rubbed and healed, with old salt on it.
    vec4 a = texture(uHeights, vSkin), b = texture(uHeights, vSkin * 3.0 + vSeed), c = texture(uHeights, vSkin * 0.31 + 0.3);
    float crack = part(a.g, 0.10, 0.34);
    col = mix(vec3(0.050, 0.052, 0.058), vec3(0.185, 0.165, 0.145), part(a.r * 0.6 + c.r * 0.6, 0.45, 0.78));
    col = mix(col, vec3(0.40, 0.37, 0.32), part(b.b * 0.6 + c.a * 0.5, 0.60, 0.72) * 0.6);
    col *= mix(0.32, 1.0, crack) * mix(0.75, 1.15, fract(vSeed * 7.3));
    wet = part(c.b * 0.5 + c.r * 0.5, 0.46, 0.62) * (1.0 - 0.5 * smoothstep(0.6, 2.0, vHigh));
    col *= mix(1.0, 0.55, wet);
    // The leans of the skin lie along and round the body.
    vec3 T = normalize(cross(n, vec3(0.0, 1.0, 0.0)) + 1e-4), B = cross(n, T);
    float close = 1.0 - smoothstep(30.0, 90.0, distance(p, cameraPosition));
    if (close > 0.0) {
      vec4 l = texture(uLeans, vSkin) - 0.502, l3 = texture(uLeans, vSkin * 3.0 + vSeed) - 0.502;
      n = normalize(n - close * (T * (l.w * 1.7 + l3.y * 0.9) + B * (l.z * 1.7 + l3.x * 0.9)));
    }
  } else if (vKind < 3.5) col = vec3(0.045, 0.044, 0.046);
  else if (vKind < 4.5) { col = vec3(0.02, 0.01, 0.01); glow = vec3(1.0, 0.30, 0.06) * 11.0 * (0.7 + 0.5 * texture(uHeights, vec2(vSeed, uTime * 0.12 + vSeed)).r); }
  else col = vec3(0.17, 0.125, 0.07);

  vec3 lit = skyLit(n) * ground * mix(0.62, 1.0, n.y * 0.5 + 0.5) + uStarLit * max(dot(n, uStarWay), 0.0) * ground;
  if (uSunCol.r > 0.0) {
    float c = dot(n, uSunDir);
    lit += uSunCol * (max(c, 0.0) + through * max(-c, 0.0)) * shadowVis(p + n * 0.12) / PI;
  }
  vec3 fire = fireOn(vFireA, p, n, through) + fireOn(vFireB, p, n, through);
  vec3 light = col * (lit + fire) + glow;
  // The wet of the hide gives back the low sky and the fire.
  float F = (0.03 + 0.5 * pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 5.0)) * mix(0.35, 1.0, wet) * (comb ? 0.5 : 1.0);
  vec3 r = reflect(-v, n);
  light += F * softSky(bearing(normalize(vec3(r.x, abs(r.y) + 0.05, r.z)))) * ground;
  vec3 h = normalize(normalize(vFireA.xyz - p) + v);
  light += vec3(1.0, 0.42, 0.13) * vFireA.w / (dot(vFireA.xyz - p, vFireA.xyz - p) + 0.5) * pow(max(dot(n, h), 0.0), 40.0) * 0.35 * wet;
  gl_FragColor = vec4(airPath(light), 1.0);
}
`,ou=1,su=2,cu=16,lu=32,uu=[[3.1,1.35,0,0,0],[2.5,2.5,0,.55,0],[2.8,1.7,0,-.5,.55],[2.35,2,0,-1.25,0],[1.35,2.9,0,0,0],[2.55,1.6,-1.95,0,0],[2.3,1.8,1,0,0]],du=uu[4],ed=uu[5],td=uu[6],nd=1.75,Z=(e,t,n)=>{let r=Math.min(1,Math.max(0,(n-e)/(t-e)));return r*r*(3-2*r)},Q=(e,t,n)=>e+(t-e)*n,rd=(e,t)=>Math.sin(e*.61+t*71)*.5+Math.sin(e*.37+t*133)*.35+Math.sin(e*1.27+t*211)*.15,id=(e,t)=>e+Math.atan2(Math.sin(t-e),Math.cos(t-e));function ad(e,t,n,r){let[i,a,o,s]=Array.from(e.read(`folk.spans`).subarray(t*6,t*6+4)),c=e.floats(`folk.at`),l=e.floats(`folk.how`),u=e.read(`folk.pose`),d=e.read(`folk.who`),f=n.slice(o,o+s);return Array.from({length:a},(e,t)=>{let n=i+t,a=(d[n]&lu)>0,[o,s,p]=[c[n*3],c[n*3+2],c[n*3+1]*(a?1:-1)],m=l[n*4+2],h=(a?[]:f).map(e=>({h:e,d:(e.x-o)**2+(e.z-p)**2})).filter(e=>e.d<400).sort((e,t)=>e.d-t.d).slice(0,2);return{x:o,y:s,z:p,yaw:l[n*4],size:l[n*4+1],seed:m,see:l[n*4+3],pose:uu[a?1:u[n]],way:a?r[u[n]]:null,who:d[n],sight:-34*Math.PI/180-Math.PI/2+(m*91%1-.5)*.7,fires:h.map(e=>({hearth:e.h,pull:1}))}})}var od=[`iAt`,`iPose`,`iMore`,`iFireA`,`iFireB`],sd=[12,36,94,1250],cd=class{mesh;count=0;data;constructor(e,t,n,r,i,a,o){let s=nu(tu[e]);this.data=od.map(e=>{let n=new L(new Float32Array(t*4),4);return n.setUsage(m),s.setAttribute(e,n),n.array}),this.mesh=new k(s,n),this.mesh.customDepthMaterial=r,this.mesh.frustumCulled=!1,i&&this.mesh.layers.enable(1),this.mesh.onBeforeRender=()=>void(s.instanceCount=o.uReflect.value>0===a?this.count:0)}get room(){return this.data[0].length/4}put(e){if(!(this.count>=this.room)){for(let t=0;t<od.length;t++)for(let n=0;n<4;n++)this.data[t][this.count*4+n]=e[t*4+n];this.count++}}send(){for(let e of od){let t=this.mesh.geometry.getAttribute(e);t.clearUpdateRanges(),t.addUpdateRange(0,this.count*4),t.needsUpdate=this.count>0}this.mesh.visible=this.count>0}},ld=class{sparks;group=new C;bodies;mirrored;batches;row=new Float32Array(20);view=new ae;foot={x:0,y:0,z:0,yaw:0};folk=[];feet=new Map;constructor(e,t){this.sparks=t;let n=new h({uniforms:e,vertexShader:iu,fragmentShader:au,side:2}),r=new h({uniforms:e,vertexShader:`${W}
${ru}
void main() { stand(); }`,fragmentShader:`void main() { gl_FragColor = vec4(1.0); }`,side:2});this.bodies=[40,220,700,1400].map((t,i)=>new cd(i,t,n,r,i<3,!1,e)),this.mirrored=new cd(3,700,n,r,!1,!0,e),this.batches=[...this.bodies,this.mirrored];for(let e of this.batches)this.group.add(e.mesh)}enter(e){this.folk=e,this.feet.clear()}update(e,t,n,r){for(let e of this.batches)e.count=0;this.sparks.begin(),n.updateMatrixWorld(),this.view.copy(n.projectionMatrix).multiply(n.matrixWorldInverse);let i=this.view.elements,a=n.position,o=1/Math.cos(Math.atan(1/n.projectionMatrix.elements[0])),s=1/Math.cos(Math.atan(1/n.projectionMatrix.elements[5])),c=o*Math.abs(n.projectionMatrix.elements[0]),l=s*Math.abs(n.projectionMatrix.elements[5]),u=this.row,d=i[0],f=i[1],p=i[3],m=i[4],h=i[5],g=i[7],_=i[8],v=i[9],y=i[11],b=i[12],x=i[13],S=i[15];for(let n=0;n<this.folk.length;n++){let i=this.folk[n],o=!!(i.who&48),s=3.4*i.size;if(!o){let n=i.x,o=i.y-.04+1.4*i.size,C=i.z,w=n-a.x,T=o-a.y,E=C-a.z,D=w*w+T*T+E*E,O=i.fires.length>0&&D<67600,k=p*n+g*o+y*C+S;if(!(k>=-s&&Math.abs(d*n+m*o+_*C+b)<=k+s*c)){O&&this.stand(i,e,t);continue}let A=Math.abs(f*n+h*o+v*C+x)<=k+s*l,j=Math.abs(i.y-.04-r)<4&&D<25e4,M=!!(i.who&4)&&D>25600;if(!A&&!j&&!M&&!O)continue;this.stand(i,e,t);let N=Math.sqrt(D);if(M&&this.sparks.put(n,o,C,1.1*i.size,i.seed),j&&this.mirrored.put(u),!A)continue;let ee=N/(.6+.4*i.size),P=0;for(;P<sd.length&&ee>=sd[P];)P++;P<sd.length&&this.bodies[P].put(u);continue}this.stand(i,e,t);let C=u[0],w=u[1]+1.4*i.size,T=u[2],E=p*C+g*w+y*T+S;if(E<-s||Math.abs(d*C+m*w+_*T+b)>E+s*c)continue;let D=Math.hypot(C-a.x,w-a.y,T-a.z);if(i.who&4&&D>160&&this.sparks.put(C,w,T,1.1*i.size,i.seed),Math.abs(u[1]-r)<4&&D<500&&this.mirrored.put(u),Math.abs(f*C+h*w+v*T+x)>E+s*l)continue;let O=D/(.6+.4*i.size),k=0;for(;k<sd.length&&O>=sd[k];)k++;k<sd.length&&this.bodies[k].put(u)}for(let e of this.batches)e.send();this.sparks.send()}stand(e,t,n){let{seed:r}=e,[i,a,o,s,c]=e.pose,{x:l,y:u,z:d,yaw:f}=e,p=e.who&3,m=t+r*97,h=Math.sin(m*1.1),g=e.see<900?Z(0,1,(n-e.see)/(1.9+r*1.6)):0,_=1-g;if(e.who&lu||e.who&cu&&r<.62){let t=m*(.42+.2*(e.who&lu?.5:r)),n=Math.floor(t),o=Z(.12,.88,t-n)*_,p=n,h=1,g=e.yaw;if(e.who&lu){let{foot:t}=this;e.way.on((e.x+(n+.5)*nd)%e.way.length,e.z,t),g=t.yaw,{x:l,y:u,z:d}=t}else{let t=n%28;[p,h]=t<14?[t,1]:[28-t,-1],l=e.x+Math.cos(g)*(p+h*.5)*nd,d=e.z-Math.sin(g)*(p+h*.5)*nd}let v=(n%2==0?1:-1)*Math.PI*o;f=g+(p%2==0?0:Math.PI)+v;let y=-h*nd*.5;l+=Math.cos(g+v)*y,d-=Math.sin(g+v)*y,i=2.65,a=nd;let b=Math.sin(Math.PI*o)*.5;c=p%2==0==h>0?b:-b,Math.abs(c)<.001&&(c=0),s=0}else if(f+=.16*rd(m*.5,r),s+=.14*rd(m*.8,r+.3),o+=.1*rd(m*.7,r+.6),e.who&8){let e=m/13%1,t=Z(0,.1,e)*(1-Z(.17,.3,e));o=Q(o,td[2]*1.35,t),i=Q(i,td[0]*.93,t),c+=.35*t}else if(r>.72&&e.pose!==du){let e=m/23%1,t=Z(0,.12,e)*(1-Z(.45,.6,e));i=Q(i,3.05,t),o*=1-t,f+=t*(r-.86)*9}if(g>0){let t=Math.sin(Math.PI*Math.min(g*1.25,1)),n=r*53%1,l=e.pose===du?.55:.8+.42*n;i=Q(i,ed[0]*l,g)+.35*t,a=Q(a,ed[1]*(.92+.3*(r*17%1)),g),o=Q(o,ed[2]*(.62+.55*(r*5%1))*(.6+.4*l),Z(.25,1,g))+.05*rd(m,r)*g,s=Q(s,.9*(r*29%1-.5),g),c=Q(c,0,g),f=Q(f,id(f,e.sight),Z(0,.7,g))+.04*rd(m*.6,r)*g}p===ou&&(a*=1.12),p===su&&(i*=.94,s+=.18);let v=this.row;v[0]=l,v[1]=u-.04,v[2]=d,v[3]=f,v[4]=i*(1+.012*h),v[5]=a,v[6]=o,v[7]=s,v[8]=c,v[9]=e.size,v[10]=r,v[11]=e.who&4?1:0;for(let t=0;t<2;t++){let n=e.fires[t];n&&(v[12+t*4]=n.hearth.x,v[13+t*4]=n.hearth.y+n.hearth.size*1.15,v[14+t*4]=n.hearth.z),v[15+t*4]=n?n.hearth.now:0}let y=a*.5*e.size,[b,x]=[Math.cos(f)*y,-Math.sin(f)*y],S=this.feet.get(e);S||this.feet.set(e,S=[0,0,0,0]),S[0]=l-b,S[1]=d-x,S[2]=l+b,S[3]=d+x}},ud=12.1,dd=`
${H}
${U}
varying vec2 vRun;
void main() {
  if (uReflect > 0.5) discard;
  float edge = texture(uHeights, vec2(vRun.x / 3.1, vRun.y * 0.2)).b, gap = texture(uHeights, vec2(vRun.x / 11.0, 0.4)).r;
  float there = smoothstep(0.0, 0.35, 1.0 - abs(vRun.y) - (edge - 0.3) * 0.7) * mix(0.8, 1.0, smoothstep(0.34, 0.5, gap));
  vec3 up = vec3(0.0, 1.0, 0.0);
  gl_FragColor = vec4(airPath(vec3(0.80, 0.78, 0.74) * (skyLit(up) + uStarLit * uStarWay.y + hearthLit(vP, up) + uSunCol * max(uSunDir.y, 0.0) / PI)), there * 0.92);
}
`,ef=`
${H}
${U}
void main() { drown(); gl_FragColor = vec4(airPath(vec3(0.17, 0.125, 0.07) * (skyLit(vec3(0.0, 1.0, 0.0)) + hearthLit(vP, vec3(0.0, 1.0, 0.0)))), 1.0); }
`,tf=class{arms;group=new C;cords;pairs;constructor(e,t,n){this.arms=n,this.pairs=t.floats(`folk.pairs`);let r=t.floats(`folk.rings`),i=[],a=[],o=[];for(let e=0;e<r.length;e+=6){let[t,n,s,c,l,u]=Array.from(r.subarray(e,e+6)),d=Math.ceil(Math.abs(u-l)*s/.5);for(let r=0;r<=d;r++){let f=l+(u-l)*r/d,p=.05*Math.sin(f*7+e)+.03*Math.sin(f*19+e*2);for(let r of[-1,1]){let o=s+p+r*c*.8;i.push(t+o*Math.cos(f),ud,-(n+o*Math.sin(f))),a.push(f*s+e*3,r)}let m=i.length/3-4;r&&o.push(m,m+1,m+2,m+2,m+1,m+3)}}let s=new V;s.setAttribute(`position`,new j(new Float32Array(i),3)),s.setAttribute(`aRun`,new j(new Float32Array(a),2)),s.setIndex(o),s.computeBoundingSphere();let c=new k(s,new h({uniforms:e,vertexShader:`${W}
uniform float uReversed;
attribute vec2 aRun; varying vec2 vRun;
void main() { vRun = aRun; place(position); gl_Position.z *= mix(0.997, 1.003, uReversed); }`,fragmentShader:dd,side:2,transparent:!0,depthWrite:!1}));c.renderOrder=1,this.cords=new j(new Float32Array(n.length*8*3),3).setUsage(m);let l=new V;l.setAttribute(`position`,this.cords),l.setIndex(n.flatMap((e,t)=>[0,4].flatMap(e=>[0,1,2,2,1,3].map(n=>t*8+e+n))));let u=new k(l,new h({uniforms:e,vertexShader:`${W}
void main() { place(position); }`,fragmentShader:ef,side:2}));u.frustumCulled=!1,this.group.add(c,u)}update(e){this.arms.forEach((t,n)=>{let r=e.get(t);if(!r)return;let[i,a]=[this.pairs[n*3],-this.pairs[n*3+1]],[o,s]=[(r[0]+r[2])/2,(r[1]+r[3])/2],c=Math.hypot(o-i,s-a)||1,[l,u]=[-(s-a)/c*.035,(o-i)/c*.035],d=13.1;[[i+l,d,a+u],[i-l,d,a-u],[o+l,d,s+u],[o-l,d,s-u],[i,13.135,a],[i,13.065,a],[o,13.135,s],[o,13.065,s]].forEach((e,t)=>this.cords.setXYZ(n*8+t,e[0],e[1],e[2]))}),this.cords.needsUpdate=!0}},nf=0,rf=1,af=2,of=Math.PI*2,sf=e=>()=>(e=e*16807%0x7fffffff)/0x7fffffff,cf=(e,t,n=0)=>{let r=e.index?e.toNonIndexed():e,i=r.getAttribute(`position`).count,a=new Float32Array(i*2);for(let e=0;e<i;e++)a.set([t,n],e*2);for(let e of Object.keys(r.attributes))e!==`position`&&e!==`normal`&&r.deleteAttribute(e);return r.setAttribute(`aMat`,new j(a,2)),r},$=(e,t,n,r,i,a=!1)=>cf(new tt(new x(e,a),n,t,r,a),i);function lf(e,t,n){let r=[],i=[];for(let[n,i]of e)for(let e=0;e<=t;e++)r.push(n*Math.cos(of*e/t),i,n*Math.sin(of*e/t));for(let n=0;n<e.length-1;n++)for(let e=0;e<t;e++){let r=n*(t+1)+e;i.push(r,r+t+1,r+1,r+1,r+t+1,r+t+2)}let a=new V;return a.setAttribute(`position`,new j(new Float32Array(r),3)),a.setIndex(i),a.computeVertexNormals(),cf(a,n)}function uf(e,t,n,r,i,a,o,s){let c=[],l=[];for(let l=0;l<=s;l++)for(let u of[-1,0,1]){let d=l/s,f=i*(.55+.6*Math.sin(Math.PI*Math.min(d*.9+.12,1)))*(d>.94?.5:1),p=.09*Math.sin(d*9+o*20+u*1.4)*d,m=u*f;c.push(e+Math.cos(a)*m-Math.sin(a)*p,t-r*d,n+Math.sin(a)*m+Math.cos(a)*p)}for(let e=0;e<s;e++)for(let t=0;t<2;t++)l.push(e*3+t,e*3+t+3,e*3+t+1,e*3+t+1,e*3+t+3,e*3+t+4);let u=new V;return u.setAttribute(`position`,new j(new Float32Array(c),3)),u.setIndex(l),u.computeVertexNormals(),cf(u,af,1)}function df(e,t,n,r,i,a){let o=r*(a?14:7);return $(Array.from({length:o+1},(a,s)=>{let c=s/o,l=c*r*of,u=n*(.55+.45*Math.abs(Math.sin(c*5.3)));return new B(e+u*Math.cos(l),.46+i+.3*c*(r/6),t+u*Math.sin(l))}),i,o,a?5:3,rf)}var ep=(e,t,n,r,i,a,o=!1)=>$(Array.from({length:9},(i,a)=>{let s=a/8*Math.PI,[c,l]=[n*Math.cos(s),.4+r*Math.sin(s)**.75];return o?new B(e,l,t+c):new B(e+c,l,t)}),i,a?14:7,a?6:3,rf);function tp(e,t){let n=t===0,r=t===2,i=sf(e*77+13),o=[44,16,9][t],s=[],c=[17,6,1][t],l=[];for(let e=0;e<c;e++)for(let[t,r]of n?[[0,.3],[.28,.43],[.5,.46],[.72,.43]]:[[0,.38],[.5,.46]])l.push([Math.max(.02,(e+t)*6/c),r]);l.push([6,.3]),s.push(lf(l,o,nf));let u=(e,n,r)=>s.push($(Array.from({length:16},(t,r)=>new B(n*Math.cos(r/16*of),e+.03*Math.sin(r*2.7),n*Math.sin(r/16*of))),r,o,[8,4,3][t],nf,!0));r?u(.36,6.08,.5):(u(.16,6.15,.36),u(.55,6.02,.3)),n&&u(.86,6.05,.2);for(let e=0;e<(n?14:0);e++){let t=e/14*of;s.push($(Array.from({length:6},(e,n)=>{let r=-1.4+n*.6,i=6.05+.46*Math.cos(r);return new B(i*Math.cos(t),.5+.62*Math.sin(r),i*Math.sin(t))}),.06,8,5,rf))}if(e===0||e===3){let[e,a,o,c]=[6*.95,2.52,6*.46,-6*.3],l=Array.from({length:6},(t,n)=>-e/2+e*n/5),u=t=>1-.3*Math.abs(t/e*2)**2;if(!r)for(let e of l)s.push(ep(c,e,o*u(e),a*u(e),.075,n));let d=[],f=[],p=r?5:13,m=[11,6,3][t];for(let t=0;t<m;t++)for(let r=0;r<p;r++){let i=-e/2+e*t/(m-1),s=Math.PI*(.22+.78*r/(p-1)),l=n&&t%2==1?.2:0;d.push(c+o*u(i)*Math.cos(s),.42+a*u(i)*Math.sin(s)**.75-l,i+.08*Math.sin(r*2.1+t))}for(let e=0;e<m-1;e++)for(let t=0;t<p-1;t++){let n=e*p+t;f.push(n,n+1,n+p,n+1,n+p+1,n+p)}let h=new V;if(h.setAttribute(`position`,new j(new Float32Array(d),3)),h.setIndex(f),h.computeVertexNormals(),s.push(cf(h,af)),n)for(let t=0;t<9;t++)s.push(uf(c+o*.7,.4+a*.72,-e/2+.5+t*.62,.7+.8*i(),.2,1.3+i()*.5,i(),5))}if(e===1||e===3){if(!r)for(let e of[-3,0,3])s.push(ep(2.7,e,.9,2.3,.06,n));r||s.push($([new B(2.7,2.68,-6*.62),new B(2.7,2.58,0),new B(2.7,2.68,6*.62)],.05,6,n?5:3,rf));for(let e=-3.12;e<6*.55;e+=.52)i()<.85&&s.push(uf(2.7,2.62,e,1.1+i()*.95,.24,1.2+i()*.7,i(),[9,3,1][t]))}if(!r){if(e===4||e===5){s.push(ep(-3.6,0,1.3,2.5,.075,n,!0),ep(3.2,-1.2,1.2,2.3,.07,n,!0));for(let e=0;e<4;e++)s.push($([new B(-3.6,2.75-e*.26,-.5+e*.3),new B(-.2,2.35-e*.24,-.8+e*.25),new B(3.2,2.55-e*.26,-1.6+e*.3)],.035,8,n?5:3,rf));s.push(df(-1.4,2.9,.95,7,.07,n),df(1,3.8,.7,5,.06,n));let e=[];for(let t=0;t<6;t++)e.push([.02+t*.26,.5],[.15+t*.26,.6]);e.push([1.6,.46]);let t=lf(e,n?28:12,nf);t.translate(-1.6,0,-3.4),s.push(t)}else s.push(df(2.4,-3.6,.75,5,.06,n))}e!==5&&e!==2&&!r&&s.push($([new B(1.2,.72,4.4),new B(2.6,.72,3.9),new B(3.7,.72,2.9)],.27,6,n?9:4,nf));let d=a(s);for(let e of s)e.dispose();return d}var np=`
${W}
attribute vec2 aMat;     // what it is made of; 1 for what hangs and swings
#ifndef ROPE
attribute vec4 iAt;      // place and heading
attribute vec4 iOwn;     // size, chance, light of its fire, how it bobs
#endif
uniform float uTime;
varying vec3 vN;
varying vec3 vOwn;
varying float vMat;
varying vec4 vFire;
varying float vSeed;
void main() {
  vMat = aMat.x;
#ifdef ROPE
  vN = normal; vOwn = position; vFire = vec4(0.0); vSeed = 0.3;
  place(position);
#else
  vec3 q = position;
  float seed = iOwn.y;
  // What hangs moves with the air.
  if (aMat.y > 0.5) q.xz += (2.7 - q.y) * vec2(0.10, 0.04) * sin(uTime * 1.3 + q.z * 1.7 + seed * 30.0);
  vOwn = position + seed * 17.0;
  float c = cos(iAt.w), s = sin(iAt.w);
  mat3 turn = mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c);
  vec2 tilt = iOwn.w * 0.016 * vec2(sin(uTime * 0.7 + seed * 50.0), cos(uTime * 0.6 + seed * 70.0));
  vec3 w = turn * (q * iOwn.x);
  vN = turn * normal;
  vN = normalize(vN + vec3(-tilt.x, 0.0, -tilt.y) * vN.y);
  w.y += dot(tilt, w.xz) + iOwn.w * 0.05 * sin(uTime * 0.8 + seed * 90.0);
  vFire = vec4(iAt.xyz + turn * (vec3(1.9, 1.2, -0.2) * iOwn.x), iOwn.z);
  vSeed = seed;
  place(iAt.xyz + w);
#endif
}
`,rp=`
${H}
${U}
${Y}
varying vec3 vN;
varying vec3 vOwn;
varying float vMat;
varying vec4 vFire;
varying float vSeed;
void main() {
  drown();
  vec3 p = vP;
  vec3 n = normalize(vN), v = toEye();
  if (dot(n, v) < 0.0) n = -n;
  vec3 col;
  float through = 0.0;
  vec4 a = texture(uHeights, vOwn.xz * 0.23 + vOwn.y * 0.31), b = texture(uHeights, vOwn.xy * vec2(1.7, 0.6) + vOwn.z);
  if (vMat < 0.5) {
    // Reed, lashed: strands run round the mat.
    float r = length(vOwn.xz - vSeed * 17.0);
    float strand = texture(uHeights, vec2(r * 2.3, atan(vOwn.z - vSeed * 17.0, vOwn.x - vSeed * 17.0) * 0.8)).b;
    col = mix(vec3(0.055, 0.043, 0.028), vec3(0.165, 0.125, 0.074), part(strand * 0.7 + a.r * 0.5, 0.4, 0.75));
    float wet = 1.0 - smoothstep(0.05, 0.55, vOwn.y - vSeed * 17.0);
    col *= mix(1.0, 0.45, wet);
  } else if (vMat < 1.5) col = mix(vec3(0.10, 0.074, 0.042), vec3(0.21, 0.155, 0.088), b.b);
  else {
    col = mix(vec3(0.085, 0.078, 0.022), vec3(0.235, 0.165, 0.050), part(a.r * 0.6 + b.r * 0.5 + (vSeed - 0.5) * 0.2, 0.40, 0.74));
    through = 0.55;
  }
  vec3 lit = skyLit(n) * (0.20 + 0.35 * n.y) + through * 0.5 * skyLit(-n) + uStarLit * max(dot(n, uStarWay), 0.0);
  if (uSunCol.r > 0.0) {
    float c = dot(n, uSunDir);
    lit += uSunCol * (max(c, 0.0) + through * max(-c, 0.0)) * shadowVis(p + n * 0.1) / PI;
  }
  vec3 d = vFire.xyz - p;
  float q = dot(d, d), c = dot(n, d) * inversesqrt(max(q, 1e-4));
  lit += vec3(1.0, 0.42, 0.13) * vFire.w / (q + 0.6) * (max((c + 0.15) / 1.15, 0.0) + through * max(-c, 0.0));
  vec3 light = col * lit;
  // Reed is rough: it does not shine, however low it is looked along.
  float F = 0.02 + 0.03 * pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 5.0);
  vec3 r = reflect(-v, n);
  light += F * softSky(bearing(normalize(vec3(r.x, abs(r.y) + 0.05, r.z)))) * 0.6;
  gl_FragColor = vec4(airPath(light), 1.0);
}
`,ip=[65,220],ap=[40,160,420],op=class{shape;fires;shore;group=new C;shapes;allShapes=[];ropes;list=[];constructor(e,t,n,r){this.shape=t,this.fires=n,this.shore=r;let i=new h({uniforms:e,vertexShader:np,fragmentShader:rp,side:2}),a=new h({uniforms:e,vertexShader:np,fragmentShader:`void main() { gl_FragColor = vec4(1.0); }`,side:2});this.shapes=[0,1,2,3,4,5].map(e=>[0,1,2].map(t=>{let n=tp(e,t),r=new g;for(let[e,t]of Object.entries(n.attributes))r.setAttribute(e,t);let o=new L(new Float32Array(ap[t]*4),4),s=new L(new Float32Array(ap[t]*4),4);o.setUsage(m),s.setUsage(m),r.setAttribute(`iAt`,o),r.setAttribute(`iOwn`,s),r.instanceCount=0;let c=new k(r,i);c.customDepthMaterial=a,c.frustumCulled=!1,c.visible=!1,t<2&&c.layers.enable(1),this.group.add(c);let l={g:r,mesh:c,at:o,own:s};return this.allShapes.push(l),l})),this.ropes=new k(new V,new h({defines:{ROPE:1},uniforms:e,vertexShader:np,fragmentShader:rp,side:2})),this.ropes.frustumCulled=!1,this.group.add(this.ropes)}enter(e,t=[]){let[n,r]=Array.from(this.shape.read(`folk.spans`).subarray(e*6+4,e*6+6)),i=this.shape.floats(`folk.rafts`);this.list=Array.from({length:r},(e,t)=>{let[r,a,o,s,c,l,u]=Array.from(i.subarray((n+t)*7,(n+t+1)*7)),d=this.fires.find(e=>(e.x-r)**2+(e.z+a)**2<9&&Math.abs(e.y-o)<2)??null;return{at:[r,o,-a,c],size:s/6,seed:u,kind:l,fire:d}}),e===0&&this.list.push(...this.shore),this.ropes.geometry.dispose();let o=[...t];this.list.forEach((e,t)=>{if(e.mooring){let t=new B(e.at[0],e.at[1]+.6,e.at[2]),n=t.addScaledVector(e.mooring.clone().sub(t).normalize(),e.size*6);o.push([n,e.mooring,.27,.11])}let n=this.list.map((t,n)=>({q:t,j:n,d:Math.hypot(t.at[0]-e.at[0],t.at[2]-e.at[2])})).filter(e=>e.j>t&&e.d<30).sort((e,t)=>e.d-t.d).slice(0,3);for(let{q:r,d:i}of n){let n=new B(r.at[0]-e.at[0],0,r.at[2]-e.at[2]).divideScalar(i),[a,s]=[new B(e.at[0],e.at[1]+.6,e.at[2]).addScaledVector(n,e.size*6),new B(r.at[0],r.at[1]+.6,r.at[2]).addScaledVector(n,-r.size*6)];o.push([a,s,.1+t*.618%1*.35,.07])}}),this.ropes.visible=o.length>0,o.length&&(this.ropes.geometry=a(o.map(([e,t,n,r])=>$(Array.from({length:6},(r,i)=>e.clone().lerp(t,i/5).add(new B(0,-n*4*(i/5)*(1-i/5),0))),r,7,4,rf))))}update(e){let t=this.list.length>0;if(this.group.visible=t,t){for(let e=0;e<this.allShapes.length;e++)this.allShapes[e].g.instanceCount=0;for(let t=0;t<this.list.length;t++){let n=this.list[t],r=Math.hypot(n.at[0]-e.x,n.at[1]-e.y,n.at[2]-e.z),i=r<ip[0]?0:r<ip[1]?1:2,a=this.shapes[n.kind];for(;i<2&&a[i].g.instanceCount>=ap[i];)i++;let o=a[i],s=o.g.instanceCount++;o.at.setXYZW(s,n.at[0],n.at[1],n.at[2],n.at[3]),o.own.setXYZW(s,n.size,n.seed,n.fire?.now??0,1)}for(let e=0;e<this.allShapes.length;e++){let t=this.allShapes[e],n=t.g.instanceCount;t.mesh.visible=n>0,n>0&&(t.at.clearUpdateRanges(),t.at.addUpdateRange(0,n*4),t.at.needsUpdate=!0,t.own.clearUpdateRanges(),t.own.addUpdateRange(0,n*4),t.own.needsUpdate=!0)}}}},sp={uint8:Uint8Array,int16:Int16Array,int32:Int32Array,uint16:Uint16Array,uint32:Uint32Array,float32:Float32Array,float16:Uint16Array},cp=24e3,lp=class e{table;data;constructor(e,t){this.table=e,this.data=t}static async load(){let t=await fetch(`/cyberworlds/continuum/world.bin.gz`),n=new Uint8Array(await t.arrayBuffer());n[0]===31&&n[1]===139&&(n=new Uint8Array(await new Response(new Blob([n]).stream().pipeThrough(new DecompressionStream(`gzip`))).arrayBuffer()));let r=new DataView(n.buffer).getUint32(0,!0);return new e(JSON.parse(new TextDecoder().decode(n.subarray(8,8+r))),n.subarray(8+r))}has(e){return e in this.table}read(e){let t=this.table[e];if(!t)throw Error(`The world's file holds no "${e}".`);let[n,r,i]=t,a=sp[n],o=a.BYTES_PER_ELEMENT,s=new Uint8Array(i*o);for(let e=0;e<o;e++)for(let t=0,n=r+e*i;t<i;t++)s[t*o+e]=this.data[n+t];return new a(s.buffer)}floats(e){return this.read(e)}triangles(e){let t=this.read(e),n=-1;for(let e=0;e<t.length;e++){let r=n+1-t[e];t[e]=r,r>n&&(n=r)}return t}land(e,t,n,r){let i=this.read(`${e}.at`),a=i.length/3,o=new Float32Array(i.length),s=0,c=0,l=0;for(let e=0;e<a;e++)s=s+i[e*3]&65535,c=c+i[e*3+1]&65535,l=l+i[e*3+2]&65535,o[e*3]=t+s*r,o[e*3+1]=l/20-64,o[e*3+2]=-(n+c*r);return up(this.triangles(`${e}.tri`),{position:new j(o,3),aRun:new j(this.read(`${e}.run`),1,!0)})}arc(e){let t=(e,t,n)=>{let r=new Float32Array(e.length),i=Array(t).fill(0);for(let a=0;a<e.length;a++)r[a]=(i[a%t]+=e[a])/n;return r},n=t(this.read(`${e}.at`),3,8);for(let e=0;e<n.length;e+=3){let t=n[e+1];n[e+1]=n[e+2],n[e+2]=-t}return up(this.triangles(`${e}.tri`),{position:new j(n,3),uv:new j(t(this.read(`${e}.uv`),2,32768),2),aOwn:new j(this.floats(`${e}.own`),3)})}};function up(e,t){let n=Math.max(1,Math.round(e.length/3/cp)),r=Math.ceil(e.length/3/n)*3,i=t.position.array;return Array.from({length:n},(n,a)=>{let o=e.subarray(a*r,(a+1)*r),s=new en().makeEmpty(),c=new B;for(let e of o)s.expandByPoint(c.fromArray(i,e*3));let l=new V;for(let[e,n]of Object.entries(t))l.setAttribute(e,n);return l.setIndex(new j(o,1)),l.boundingBox=s,l.boundingSphere=s.getBoundingSphere(new te),l})}var dp=`
uniform float uReversed;
varying vec3 vDir;
void main() {
  vec4 v = inverse(projectionMatrix) * vec4(position.xy, 1.0, 1.0);
  vDir = mat3(inverse(viewMatrix)) * (v.xyz / v.w);
  gl_Position = vec4(position.xy, 1.0 - uReversed, 1.0);
}
`,em=`
${H}
uniform sampler2D uSkyFrom;
uniform sampler2D uSkyTo;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  if (uReflect > 0.5) d.y = -d.y;
  vec2 b = bearing(d);
  vec2 uv = vec2(b.x, clamp(((b.y / PI + 0.5) * 1024.0 - 496.0) / 528.0, 0.001, 0.999));
  vec3 far = mix(textureLod(uSkyFrom, uv, 0.0).rgb, textureLod(uSkyTo, uv, 0.0).rgb, uHours.z);
  vec3 col = softSky(b) * exp2((far - 0.5) * 2.0);
  // Seen from above the coast, the sky below the horizon meets the same haze as the sea.
  if (d.y < 0.035) {
    vec3 haze = 0.92 * softSky(vec2(b.x, 0.012));
    col = mix(haze, col, smoothstep(0.0, 0.035, d.y));
  }
  // The sun itself, on the mornings it is up.
  float off = acos(clamp(dot(d, uSunDir), -1.0, 1.0));
  col += uSunCol * (exp(-off / 0.012) * 1.2 + exp(-off / 0.07) * 0.16) * step(0.0, d.y);
  col += uSunCol * 14.0 * (1.0 - smoothstep(0.0062, 0.0074, off));
  gl_FragColor = vec4(col, 1.0);
}
`,tm=`
attribute vec4 aOwn;     // root of how bright, how near its end, warmth, chance
uniform float uReflect;
uniform float uPxPerRad;
uniform float uStars;
uniform float uTime;
varying vec3 vCol;
varying float vSoft;
void main() {
  vec3 d = normalize(position);
  float f = aOwn.x * aOwn.x;
  float up = degrees(asin(d.y));
  float t = clamp(up / 22.0, 0.0, 1.0);
  float k = uStars * t * t * (3.0 - 2.0 * t) * (0.26 + 15.0 * pow(f, 0.85)) * (1.0 - 0.55 * aOwn.y);
  // Those near the edge of the dead half burn red and unsteady.
  k *= 1.0 + aOwn.y * 0.5 * sin(uTime * (0.7 + 2.0 * aOwn.w) + aOwn.z * 40.0) + 0.12 * sin(uTime * (3.0 + 5.0 * aOwn.z) + aOwn.w * 60.0) * (1.0 - t * 0.7);
  vCol = mix(mix(vec3(0.70, 0.82, 1.0), vec3(1.0, 0.90, 0.74), aOwn.z), vec3(1.0, 0.36, 0.16), aOwn.y) * k;
  // Never smaller than a point the card can hold still; what it gains in size it loses in light.
  float size = uPxPerRad * 0.0015 * (0.72 + pow(f, 0.6));
  float drawn = max(size, 2.4);
  vCol *= (size * size) / (drawn * drawn);
  // The mirror is smeared as plain light, where one bright point would whiten a whole streak of water.
  if (uReflect > 0.5) { d.y = -d.y; vCol = min(vCol, 0.8) * 0.3; }
  gl_PointSize = drawn;
  gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + d * 90000.0, 1.0);
}
`,nm=`
varying vec3 vCol;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  gl_FragColor = vec4(vCol * 4.2 * pow(max(1.0 - r, 0.0), 1.3), 1.0);
}
`,rm=[{yaw:-23.5,up:13.5,tint:[.92,.97,1],strength:1},{yaw:-13,up:21.5,tint:[1,.93,.8],strength:1.3},{yaw:-38.5,up:15,tint:[1,.88,.66],strength:.75},{yaw:-19.5,up:29.5,tint:[.88,.94,1],strength:1.15},{yaw:-40.5,up:25,tint:[1,.76,.56],strength:.9},{yaw:-31,up:31,tint:[1,.8,.62],strength:.85}],im=`
attribute vec3 iWay;
attribute vec4 iTint;
attribute float iLit;
uniform float uReflect;
uniform float uPxPerRad;
varying vec2 vAt;
varying vec4 vTint;
varying float vWide;
void main() {
  vec3 d = iWay;
  vec3 u = normalize(cross(d, vec3(0.0, 1.0, 0.0))), v = cross(u, d);
  vAt = position.xy;
  vTint = vec4(iTint.rgb, iTint.a * iLit);
  const float wide = 0.075;
  vWide = wide;
  vec3 p = d + wide * (u * position.x + v * position.y);
  if (uReflect > 0.5) p.y = -p.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + p * 88000.0, 1.0);
}
`,am=`
uniform float uPxPerRad;
varying vec2 vAt;
varying vec4 vTint;
varying float vWide;
void main() {
  float r = length(vAt) * vWide;
  if (r > vWide) discard;
  float px = 1.0 / uPxPerRad;
  float disc = max(0.0019 * pow(max(vTint.a, 0.05), 0.4), px * 0.8);
  float q = r / disc;
  // A point with its own light round it, and nowhere an edge.
  float k = 26.0 * (1.0 - smoothstep(0.75, 1.15, q)) + 0.85 * exp(-pow(max(q - 0.8, 0.0) / 2.6, 1.0)) + 0.035 * exp(-q * q / 170.0);
  k *= pow(1.0 - r / vWide, 1.5);
  gl_FragColor = vec4(vTint.rgb * k * vTint.a, 1.0);
}
`,om=class{group=new C;lit=new L(new Float32Array(rm.length),1);six;constructor(e,t){let n=new k(new y(2,2),new h({uniforms:t,vertexShader:dp,fragmentShader:em,depthWrite:!1,side:2}));n.renderOrder=1e3;let r=new V,i=Float32Array.from(e.read(`stars.at`),e=>e/32767);for(let e=0;e<i.length;e+=3){let t=i[e+1];i[e+1]=i[e+2],i[e+2]=-t}r.setAttribute(`position`,new j(i,3)),r.setAttribute(`aOwn`,new j(e.read(`stars.own`),4,!0));let a={depthWrite:!1,transparent:!0,blending:2},o=new b(r,new h({uniforms:t,vertexShader:tm,fragmentShader:nm,...a}));o.renderOrder=901;let s=new g;s.setAttribute(`position`,new j(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3)),s.setIndex([0,1,2,0,2,3]),s.setAttribute(`iWay`,new L(new Float32Array(rm.flatMap(e=>rr(e.yaw,e.up).toArray())),3)),s.setAttribute(`iTint`,new L(new Float32Array(rm.flatMap(e=>[...e.tint,e.strength])),4)),s.setAttribute(`iLit`,this.lit),s.instanceCount=rm.length,this.six=new k(s,new h({uniforms:t,vertexShader:im,fragmentShader:am,...a,side:2})),this.six.renderOrder=902;for(let e of[n,o,this.six])e.frustumCulled=!1,this.group.add(e)}answer(e){e.forEach((e,t)=>this.lit.setX(t,e)),this.lit.needsUpdate=!0,this.six.visible=e.some(e=>e>0)}},sm=(e,t,n=!1)=>new h({defines:n?{HOMES:1}:{},uniforms:{...e,uTide:{value:t}},side:2,vertexShader:`${W}
varying vec3 vN;
void main() { vN = normal; place(position); }`,fragmentShader:`
${H}
${U}
${Y}
uniform float uTide;
varying vec3 vN;
void main() {
  drown();
  vec3 p = vP;
  vec3 n0 = normalize(vN);
  if (dot(n0, toEye()) < 0.0) n0 = -n0;
  vec3 w = sides(n0);
  vec4 a = grainAt(p, w, 1.0 / 31.0), b = grainAt(p.zyx, w.zyx, 1.0 / 190.0), c = grainAt(p, w, 1.0 / 5.0);
  vec3 col = mix(vec3(0.040, 0.039, 0.040), vec3(0.200, 0.180, 0.158), part(a.r * 0.5 + b.r * 0.35 + c.r * 0.25, 0.42, 0.72));
  col *= mix(0.45, 1.0, part(a.g, 0.05, 0.25));
  float wet = part(p.y - uTide + a.r * 6.0, 8.0, 3.0);
  col = mix(col, vec3(0.020, 0.023, 0.014), wet);
  vec3 n = tilted(n0, leanAt(p, w, 1.0 / 31.0) * 1.0 + leanAt(p.zyx, w.zyx, 1.0 / 190.0).zyx * 0.8 + leanAt(p, w, 1.0 / 5.0) * 0.5);
  float sky = 0.55 + 0.45 * n0.y;
  vec3 light = skyLit(n) * sky + uStarLit * max(dot(n, uStarWay), 0.0) + hearthLit(p, n);
  if (uSunCol.r > 0.0) light += uSunCol * max(dot(n, uSunDir), 0.0) / PI;
  vec3 glow = vec3(0.0);
#ifdef HOMES
  // Small lit doorways in the steps of the ridge, a few together, and what they throw on the sill.
  float up = p.y - uTide;
  if (up > 5.0 && n0.y < 0.72) {
    vec2 q = vec2(p.x * 0.83 + p.z * 0.56 + 2.0 * a.r, up) / vec2(3.4, 3.1), id = floor(q), f = fract(q) - vec2(0.5, 0.42), px = fwidth(q);
    float seen = 1.0 - smoothstep(0.35, 1.1, max(px.x, px.y)), home = step(0.62, hash12(id + 5.0)) * smoothstep(0.46, 0.62, b.r + 0.2 * hash12(floor(id / 3.0)));
    vec2 e = smoothstep(vec2(0.13, 0.25) + px, vec2(0.13, 0.25) - px, abs(f));
    float door = mix(0.13, e.x * e.y, seen) * home;
    glow = mix(vec3(1.0, 0.42, 0.12), vec3(1.0, 0.66, 0.34), hash12(id)) * (door * 1.9 + 0.10 * home * exp(-dot(f, f) * 5.0)) * (0.85 + 0.15 * sin(uTime * 2.3 + id.x * 5.0));
    glow *= 1.0 - 0.9 * step(1e-4, uSunCol.r);
  }
#endif
  gl_FragColor = vec4(airPath(col * light + glow), 1.0);
}
`});function cm(e,t,n){let r=st(912),i=[],a=[],o=[],s=[];for(let[e,c,l,u,d]of lr){let f=Math.cos(d),p=Math.sin(d),m=(t,n)=>[e+f*t-p*n,c+p*t+f*n],h=-14.35,g=i.length/3;for(let[e,[t,n]]of[[1.13,-5],[1,0],[.94,1.65],[.1,1.65]].entries())for(let s=0;s<23;s++){let c=s*2*Math.PI/23,u=l*t*(1+.07*Math.sin(c*5)+.05*r()),[d,f]=m(Math.cos(c)*u,Math.sin(c)*u*.72);if(i.push(d,-16+n,f),!e)continue;let p=g+e*23+s,h=g+e*23+(s+1)%23;a.push(p-23,p,h,p-23,h,h-23),o.push(p-23,p,h,p-23,h,h-23)}let[_,v]=[36,22],y=Array.from({length:4},(e,t)=>[-.27+.19*t+.07*r(),.5+.5*r(),.09+.05*r()]),b=u/(5+Math.round(u/14)),x=r()*20,S=i.length/3;for(let e=0;e<=v;e++)for(let t=0;t<=_;t++){let n=(t/_-.5)*1.02,r=(e/v-.5)*.74,s=r-.05*Math.sin(n*11+x),c=Math.max(.3,...y.map(([e,t,r])=>t*Math.exp(-(((n-e)/r)**2)/2))),d=.055*Math.sin(n*47+x)*Math.cos(r*39+x*2)+.03*Math.sin(n*97+r*71),f=Math.abs(s)/(s>0?.3:.19)+d*2.4,p=u*c*(1-f**1.35)*Math.min(1,(.51-Math.abs(n))*7)+d*u*.5,h=Math.floor(p/b),g=p/b-h,[C,w]=m((n-.06)*l,r*l);if(i.push(C,-16+(p>1?b*(h+Math.min(1,g*3.2)**2)+.12*p:-1),w),!t||!e)continue;let T=S+e*(_+1)+t;if(a.push(T-_-2,T-1,T-_-1,T-_-1,T-1,T),t%2==0&&e%2==0){let n=S+(e-2)*(_+1)+(t-2),r=S+(e-2)*(_+1)+t,i=S+e*(_+1)+(t-2),a=T;o.push(n,i,r,r,i,a)}}for(let e of[-.91,.04,.87]){let[i,a]=m(.8*l*Math.cos(e),.57*l*Math.sin(e)),o={x:i,y:h,z:a,size:1.2+r(),now:0};t.push(o);for(let t=0;t<4;t++){let s=d+e+t*Math.PI/2;n.push({x:i+3*Math.cos(s),y:h,z:a+3*Math.sin(s),yaw:-s,size:.78+r()*.42,seed:r(),see:r()*8,pose:[2.7,1.8,.7,0,0],who:t%2?4:8,sight:-2.16,fires:[{hearth:o,pull:1}],way:null})}}for(let e=0;e<2;e++){let[n,i]=m(l*1.09+10,e*18-9),a={x:n,y:-15.32,z:i,size:.61,now:0};t.push(a);let[o,c]=m(.78*l,(e-.5)*9);s.push({mooring:new B(o,h,c),at:[n,-16,i,-d+.12*r()],fire:a,size:1.23,kind:e?3:0,seed:r()})}}let c=new V;c.setAttribute(`position`,new nn(i,3));let l=new j(new Uint32Array(a),1),u=new j(new Uint32Array(o),1);return c.setIndex(l),c.computeVertexNormals(),{mesh:new k(c,sm(e,-16,!0)),boats:s,mirrored:e=>void c.setIndex(e?u:l)}}var lm=`
${W}
attribute vec2 aOwn;      // width of the fire in metres, chance
uniform float uPxPerRad;
uniform float uTime;
varying float vStrong;
void main() {
  place(position);
  float d = distance(position, cameraPosition);
  float size = uPxPerRad * aOwn.x * 1.6 / d;
  float drawn = max(size, 2.6);
  // The eye keeps a far fire longer than its size would let it.
  vStrong = max(pow(size / drawn, 1.35), 0.05) * smoothstep(160.0, 420.0, d) * (1.0 + 0.22 * sin(uTime * (2.0 + 3.0 * aOwn.y) + aOwn.y * 90.0));
  gl_PointSize = min(drawn, 24.0);
}
`,um=`
${H}
${U}
varying float vStrong;
void main() {
  drown();
  float r = length(gl_PointCoord - 0.5) * 2.0;
  // Only what the air lets through is added; the air's own light is there already.
  vec3 seen = max(airPath(vec3(8.0)) - airPath(vec3(0.0)), 0.0) / 8.0;
  gl_FragColor = vec4(vec3(1.0, 0.44, 0.14) * 9.0 * vStrong * pow(max(1.0 - r, 0.0), 1.4) * seen, 1.0);
}
`,dm=class{still;points;at;own;count;constructor(e,t,n=2600){this.still=t,this.at=new j(new Float32Array(n*3),3).setUsage(m),this.own=new j(new Float32Array(n*2),2).setUsage(m);let r=new V;r.setAttribute(`position`,this.at),r.setAttribute(`aOwn`,this.own),this.points=new b(r,new h({uniforms:e,vertexShader:lm,fragmentShader:um,transparent:!0,depthWrite:!1,blending:2})),this.points.frustumCulled=!1,this.points.renderOrder=20,this.count=0,t.forEach((e,t)=>this.put(...e,1.6+1.6*(t*.618%1),t*.377%1))}begin(){this.count=this.still.length}put(e,t,n,r,i){this.count>=this.at.count||(this.at.setXYZ(this.count,e,t,n),this.own.setXY(this.count++,r,i))}send(){for(let e of[this.at,this.own])e.clearUpdateRanges(),e.addUpdateRange(0,this.count*e.itemSize),e.needsUpdate=!0;this.points.geometry.setDrawRange(0,this.count)}},eh=640,th=`varying float vH; varying vec3 vLip;
#ifdef LIP
attribute vec2 aRun; attribute vec2 aIn;
#endif
void main() { vH = position.y; vLip = vec3(0.0);
#ifdef LIP
vLip = vec3((aRun.y * 2.0 - 1.0), aIn);
#endif
gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`;function nh(e,t,n,r,i){let a=new de(i,i,{type:D,format:tn,minFilter:R,magFilter:R,generateMipmaps:!1,depthBuffer:!0}),o=r.width/2,s=new le(-o,o,o,-o,0,9e3);s.position.set(r.west+o,5e3,-(r.south+o)),s.up.set(0,0,-1),s.lookAt(s.position.x,0,s.position.z);let c=new it,l=new h({vertexShader:th,fragmentShader:`varying float vH; void main() { gl_FragColor = vec4(clamp(vH, -60.0, 60.0), 1.0, 0.0, 0.0); }`,side:2});for(let e of t)c.add(new k(e,l));e.setRenderTarget(a),e.setClearColor(0,1),e.clear();let u=new k(new V,new h({vertexShader:`void main() { gl_Position = vec4(position.xy, 0.5, 1.0); }`,fragmentShader:`void main() { gl_FragColor = vec4(-60.0, 1.0, 0.0, 0.0); }`,depthTest:!1,depthWrite:!1}));u.geometry.setAttribute(`position`,new j(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3)),u.frustumCulled=!1,u.renderOrder=-1,c.add(u);let d=dr(n,[[-640,0],[0,0],[eh,0]]);d.setAttribute(`aIn`,new j(new Float32Array(n.flatMap(e=>[0,1,2].flatMap(()=>[e.inward.x,-e.inward.y]))),2));let f=new k(d,new h({defines:{LIP:1},vertexShader:th,fragmentShader:`varying vec3 vLip; void main() { gl_FragColor = vec4(0.0, vLip.x - 1.0, vLip.yz); }`,depthTest:!1,depthWrite:!1,side:2,blending:5,blendSrc:201,blendDst:201}));return f.renderOrder=2,f.frustumCulled=!1,c.add(f),e.render(c,s),e.setRenderTarget(null),a.texture}var rh=`
${H}
${U}
${Y}

uniform sampler2D uBedFar;
uniform sampler2D uBedNear;
uniform vec3 uBedFarAt;
uniform vec3 uBedNearAt;
/** Height of the bed, metres from the lip (inside the basin above 0), and the way in from it. */
vec4 bedAt(vec2 x) {
  vec2 n = (x - uBedNearAt.xy) * uBedNearAt.z, f = (x - uBedFarAt.xy) * uBedFarAt.z;
  vec2 e = min(n, 1.0 - n);
  vec4 a = texture(uBedFar, vec2(f.x, 1.0 - f.y));
  if (min(f.x, f.y) < 0.0 || max(f.x, f.y) > 1.0) a = vec4(-60.0, 1.0, 0.0, 0.0);
  if (min(e.x, e.y) <= 0.0) return a;
  return mix(a, texture(uBedNear, vec2(n.x, 1.0 - n.y)), smoothstep(0.0, 0.03, min(e.x, e.y)));
}

${o}
uniform sampler2D uMirror;
uniform sampler2D uMirrorTall;
uniform sampler2D uMirrorTaller;
uniform mat4 uMirrorVP;
uniform float uPxPerRad;
uniform float uChop;
uniform float uStars;
uniform vec3 uAbsorb7;
uniform vec3 uScatter7;
/** Slope of small waves running along way, in metres; what is too fine to see goes to lost. */
vec2 ripple(vec2 x, vec2 way, float size, float speed, float steep, float foot, inout float lost) {
  float see = 1.0 - smoothstep(size * 0.010, size * 0.055, foot);
  lost += steep * steep * (1.0 - see) * 0.5;
  if (see <= 0.0) return vec2(0.0);
  vec2 t = way * speed * uTime;
  vec2 a = texture(uLeans, (x - t) / size, 0.8).xy - 0.502, b = texture(uLeans, (x.yx * vec2(1.0, -1.0) + t * 0.7) / (size * 1.31), 0.8).yx * vec2(-1.0, 1.0) - vec2(-0.502, 0.502);
  return (a + b) * steep * 9.0 * see;
}
void main() {
  if (uReflect > 0.5) discard;
  vec3 p = vP;
  vec3 v = toEye();
  float far = distance(p, cameraPosition);
  float foot = far / uPxPerRad / sqrt(max(v.y, 0.02));
  vec4 bed = bedAt(p.xz);
  float lip = bed.y * ${eh.toFixed(1)};
  float basin = step(p.y, -8.0);
  // Sand lies in ripples and hollows finer than the ground is drawn: no shore runs straight.
  float sand = (texture(uHeights, p.xz / 61.0).r - 0.5) * 0.5 + (texture(uHeights, p.xz / 13.0).b - 0.5) * 0.2;
  float depth = max(p.y - bed.x + sand * (1.0 - smoothstep(0.2, 1.6, p.y - bed.x)) * smoothstep(-0.05, 0.12, p.y - bed.x), 0.0);
  vec2 inward = length(bed.zw) > 0.1 ? normalize(bed.zw) : vec2(0.0);
  float near_ = 1.0 - smoothstep(0.0, 1.0, abs(bed.y));
  // The current: out from under the fall, slowing, and turning along the shore.
  const vec2 wind = vec2(-0.8644618, 0.5026985);
  float gust = smoothstep(0.38, 0.66, texture(uHeights, p.xz / 900.0 - uTime * 0.0006).r * 0.7 + texture(uHeights, p.xz / 210.0 - uTime * 0.0016).b * 0.35);
  float shallow = smoothstep(0.1, 2.2, depth);
  float amp = uChop * mix(0.35, 1.0, gust) * mix(0.35, 1.0, shallow) * mix(1.0, 0.55, basin);
  float lost = 1e-6;
  vec2 g = ripple(p.xz, wind, 260.0, 2.6, 0.030 * amp, foot, lost)
    + ripple(p.xz, wind, 61.0, 1.5, 0.050 * amp, foot, lost)
    + ripple(p.xz, wind, 13.0, 0.8, 0.055 * amp, foot, lost)
    + ripple(p.xz, wind, 2.9, 0.4, 0.045 * amp, foot, lost);
  // Whoever skims it leaves it leaning.
  vec2 wg;
  wakeHeight(p.xz, wg);
  float stirred = length(wg);
  g += wg * min(1.0, 0.045 / max(stirred, 1e-4));
  lost += 0.0012 * smoothstep(0.02, 0.12, stirred);
  // Under the weir it boils.
  float churn = basin * exp(-max(lip - 9.0, 0.0) / 34.0) * near_;
  if (churn > 0.0) g += ripple(p.xz, inward, 9.0, 2.4, 0.22 * churn, foot, lost) + ripple(p.xz, inward, 2.3, 1.2, 0.20 * churn, foot, lost);

  // What it gives back: the mirror, smeared up and down by the waves too fine to see.
  vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
  float ndv = max(dot(n, v), 0.0);
  float sig = sqrt(lost);
  vec3 r = reflect(-v, n);
  float F = 0.032 + 0.968 * pow(1.0 - min(ndv + sig * 0.73, 1.0), 4.6);
  vec3 soft = softSky(bearing(normalize(vec3(r.x, abs(r.y) + sig * 1.6, r.z))));
  vec3 seen = vec3(0.0);
  float sum = 0.0;
  float jit = (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) * 0.5;
  float spread = sig * uPxPerRad * 0.34 * 0.55;
  float kNear = smoothstep(0.5, 2.5, spread);
  float kFar = smoothstep(3.0, 14.0, spread);
  bool useNear = spread < 2.5;
  vec4 centre = uMirrorVP * vec4(r.x, 0.0, r.z, 0.0);
  for (int k = 0; k < 7; k++) {
    float t = (float(k) + 0.5 + jit * 0.8) / 7.0 * 5.0 - 2.5;
    float weight = exp(-abs(t) * 1.1);
    vec4 q = centre - uMirrorVP[1] * abs(r.y + 2.0 * sig * t);
    vec2 uv = q.xy / max(q.w, 1e-3) * 0.5 + 0.5;
    float in_ = step(0.0, q.w) * smoothstep(0.0, 0.04, min(uv.y, 1.0 - uv.y)) * smoothstep(-0.02, 0.01, min(uv.x, 1.0 - uv.x));
    uv = clamp(uv, 0.001, 0.999);
    vec3 c;
    if (useNear) {
      c = kNear <= 0.0 ? textureLod(uMirror, uv, 0.0).rgb : mix(textureLod(uMirror, uv, 0.0).rgb, textureLod(uMirrorTall, uv, 0.0).rgb, kNear);
    } else if (kFar <= 0.0) {
      c = textureLod(uMirrorTall, uv, 0.0).rgb;
    } else if (kFar >= 1.0) {
      c = textureLod(uMirrorTaller, uv, 0.0).rgb;
    } else {
      c = mix(textureLod(uMirrorTall, uv, 0.0).rgb, textureLod(uMirrorTaller, uv, 0.0).rgb, kFar);
    }
    seen += mix(soft, c, in_) * weight;
    sum += weight;
  }
  seen /= sum;

  // Its own body: green where the bed is near, dark where it is not.
  vec3 light = skyLit(vec3(0.0, 1.0, 0.0)) + uStarLit * 0.5;
  float sun = uSunCol.r > 0.0 ? shadowVis(p + vec3(0.0, 0.4, 0.0)) : 0.0;
  light += uSunCol * max(uSunDir.y, 0.0) * sun / PI;
  vec3 fire = hearthLit(p, vec3(0.0, 1.0, 0.0));
  float path = depth * (1.0 + 1.0 / max(sqrt(1.0 - (1.0 - v.y * v.y) / 1.77), 0.3));
  vec3 through = exp(-uAbsorb7 * path);
  // Only the sun reaches deep enough to bring much of that green back up.
  vec3 body = uScatter7 / uAbsorb7 * (1.0 - through) * (light + fire * 0.7) * mix(0.62, 1.0, step(1e-4, uSunCol.r));

  // Foam. It is made under the fall and at the shore, and goes with the current until it is gone.
  float foam = 0.0, froth = 1.0;
  if (churn > 0.004 || depth < 1.6) {
    vec2 flow = inward * (0.5 + 2.6 * churn) + wind * 0.12;
    float ph = fract(uTime * 0.11), ph2 = fract(ph + 0.5);
    vec2 x0 = p.xz - flow * (ph - 0.5) * 9.0, x1 = p.xz - flow * (ph2 - 0.5) * 9.0 + 7.7;
    vec4 f0 = mix(texture(uHeights, x0 / 19.0), texture(uHeights, x1 / 19.0), abs(ph * 2.0 - 1.0));
    vec4 f1 = mix(texture(uHeights, x0 / 5.3), texture(uHeights, x1 / 5.3), abs(ph * 2.0 - 1.0));
    froth = 0.45 + 0.9 * f1.r;
    float lace = f0.r * 0.6 + f1.g * 0.25 + f1.b * 0.4;
    foam = smoothstep(0.0, 0.32, lace - 0.95 + 0.62 * churn + 0.34 * exp(-max(lip - 9.0, 0.0) / 9.0) * basin * near_);
    // Small waves come in, stand up where the bed rises, and leave a line that slides back.
    float far_ = 1.0 - smoothstep(120.0, 500.0, far);
    float beat = depth * 9.0 + texture(uHeights, p.xz / 90.0).a * 6.0 + uTime * 0.62;
    float wave = pow(max(0.5 + 0.5 * sin(beat), 0.0), 9.0);
    float reach = 0.38 + 0.19 * sin(beat * 0.3 + f0.g * 5.0);
    float edge = smoothstep(0.0, 0.05, depth) * (1.0 - smoothstep(0.10, reach, depth));
    foam = max(foam, edge * smoothstep(0.61, 0.96, lace * 0.62 + wave * 0.5) * 0.83 * far_);
    foam = max(foam, (1.0 - smoothstep(0.0, 0.035, depth)) * smoothstep(0.52, 0.8, lace) * 0.55);
  }
  float alpha = 1.0 - (1.0 - F) * (1.0 - foam) * dot(through, vec3(0.25, 0.5, 0.25));
  // At the very edge it thins to nothing.
  float skin = smoothstep(0.0, 0.05, depth);
  vec3 col = mix(seen * F + body * (1.0 - F), vec3(0.62, 0.68, 0.70) * (light + fire) * froth, foam);
  // On a night with stars, whatever stirs the water lights it: in threads, and brightest where it was stirred last.
  float spun = texture(uHeights, p.xz / 5.3).r * 0.62 + texture(uHeights, p.zx / 1.7).b * 0.5 * (1.0 - smoothstep(0.05, 0.4, foot));
  float woken = smoothstep(0.015, 0.26, stirred) * (0.22 + 2.6 * smoothstep(0.42, 0.78, spun));
  col += vec3(0.010, 0.105, 0.118) * uStars * (foam * froth + 0.05 * near_ * churn + woken);
  // And what lives in it glows by itself, in long slow swirls that the current draws out.
  if (uStars > 0.0 && uSunCol.r <= 0.0) {
    vec2 drift = p.xz + 26.0 * vec2(texture(uHeights, p.xz / 410.0 + uTime * 0.0011).r, texture(uHeights, p.zx / 370.0 - uTime * 0.0009).b) - wind * uTime * 0.35;
    float shoal = smoothstep(0.42, 0.72, texture(uHeights, drift / 330.0).r * 0.65 + texture(uHeights, drift / 71.0).b * 0.45);
    float speck = mix(smoothstep(0.35, 0.8, texture(uHeights, drift / 9.0).r), 0.32, smoothstep(0.1, 0.9, foot));
    col += vec3(0.0025, 0.036, 0.042) * uStars * shoal * speck * (1.0 - F) * shallow;
  }
  if (uSunCol.r > 0.0) {
    vec3 h = normalize(v + uSunDir);
    float s2 = lost * 2.0 + 0.0006;
    float t2 = (1.0 - h.y * h.y) / max(h.y * h.y, 1e-3);
    vec2 tilt = h.xz / max(h.y, 0.05) + g;
    col += uSunCol * sun * exp(-dot(tilt, tilt) / s2) / (s2 * PI) * 0.09 * F / max(v.y, 0.12) * step(0.0, t2);
  }
  gl_FragColor = vec4(airPath(col / max(alpha, 1e-3)) * alpha, alpha) * skin;
}
`,ih=`${W}
void main() { place(position); }`,ah=`${W}
attribute vec2 aRun; varying vec2 vRun; varying vec3 vN;
void main() { vRun = aRun; vN = normal; place(position); }`,oh=`
${H}
${U}
${Y}
varying vec2 vRun;
varying vec3 vN;
void main() {
  drown();
  vec3 p = vP;
  vec3 n = normalize(vN);
  vec3 w = sides(n);
  vec4 a = grainAt(p, w, 1.0 / 3.1), b = grainAt(p, w, 1.0 / 29.0);
  vec3 col = mix(vec3(0.030, 0.031, 0.033), vec3(0.150, 0.142, 0.130), part(a.r * 0.6 + b.r * 0.5, 0.42, 0.70)) * 0.6;
  n = tilted(n, leanAt(p, w, 1.0 / 3.1) * 1.2);
  vec3 light = skyLit(n) + uStarLit * max(dot(n, uStarWay), 0.0) + hearthLit(p, n);
  if (uSunCol.r > 0.0) light += uSunCol * max(dot(n, uSunDir), 0.0) * shadowVis(p + n * 0.5) / PI;
  gl_FragColor = vec4(airPath(col * light), 1.0);
}
`,sh=`
${H}
${U}
${Y}
varying vec2 vRun;
varying vec3 vN;
void main() {
  drown();
  vec3 p = vP;
  float d = vRun.y;
  // Water falls faster the farther it has come: time since the lip goes as the root of the drop.
  float t = sqrt(d) * 1.8;
  float s = texture(uHeights, vec2(vRun.x / 7.0, t * 0.16 - uTime * 0.09)).r, s2 = texture(uHeights, vec2(vRun.x / 41.0, t * 0.05 - uTime * 0.03)).r, s3 = texture(uHeights, vec2(vRun.x / 1.9, t * 0.35 - uTime * 0.2)).b;
  float far = distance(p, cameraPosition);
  float fine = 1.0 - ease(far, 60.0, 500.0);
  float body = s * 0.62 + s2 * 0.5 + (s3 - 0.5) * 0.4 * fine + d * 0.14;
  // Far off only the broad tongues of it can be told apart.
  float broad = texture(uHeights, vec2(vRun.x / 240.0, t * 0.02 - uTime * 0.012)).r * 0.6 + s2 * 0.6;
  float dens = mix(part(body, 0.46, 0.78) * 0.92 + 0.05, part(broad, 0.40, 0.80) * 0.55 + 0.2, ease(far, 150.0, 900.0));
  vec3 n = normalize(vec3(vN.x, 0.25, vN.z) + vec3(0.0, (s - 0.5) * 1.5, 0.0));
  vec3 light = skyLit(n) * 0.75 + skyLit(vec3(0.0, 1.0, 0.0)) * 0.35 + uStarLit * 0.6 + hearthLit(p, vec3(0.0, 1.0, 0.0));
  if (uSunCol.r > 0.0) light += uSunCol * (0.25 + 0.4 * abs(dot(n, uSunDir))) * shadowVis(p) / PI;
  // Across the basin its own spray stands before it, and it sinks into the dusk.
  float across = ease(far, 500.0, 2600.0);
  vec3 col = vec3(0.62, 0.68, 0.70) * light * mix(0.75, 0.42, across);
  gl_FragColor = vec4(airPath(col), dens * (1.0 - 0.35 * across * (1.0 - d)));
}
`,ch=class{group=new C;bed;chop={value:1};mirrorSwaps=[];constructor(e,t,n){let r=ur(1400),i={far:nh(t,n,r,q,2048),near:nh(t,n,r,J,2048)};this.bed={uBedFar:{value:i.far},uBedNear:{value:i.near},uBedFarAt:{value:new B(q.west,-(q.south+q.width),1/q.width)},uBedNearAt:{value:new B(J.west,-(J.south+J.width),1/J.width)}};let a={...e,...this.bed,uChop:this.chop,uAbsorb7:{value:new B(.46,.105,.13)},uScatter7:{value:new B(.0032,.0155,.0135)}},o=new h({uniforms:a,vertexShader:ih,fragmentShader:rh,side:2,transparent:!0,premultipliedAlpha:!0,blending:5,blendSrc:201,blendDst:205});for(let[t,n]of[[lh(),1],[uh(r),2]]){let r=new k(t,o);r.renderOrder=n,r.frustumCulled=!1,r.onBeforeRender=()=>t.setDrawRange(0,e.uReflect.value>0?0:1/0),this.group.add(r)}let s=[[-34,-12],[-13,-1.2],[-9,-.35],[0,-.18],[7,-.22],[8.6,-.7],[9.2,-3],[8.4,-9],[10.5,-17.5]],c=dr(r,s);c.computeVertexNormals();let l=e=>.44*Math.sin(e*.31+1.7*Math.sin(e*.113))+.36*Math.sin(e*1.13+2.1*Math.sin(e*.37)),u=Array.from({length:12},(e,t)=>[8.2+3.4*Math.sqrt(t/11),-.05-t/11*16.2]),d=dr(r,u,(e,t)=>l(e)*(t/11));d.computeVertexNormals();for(let[e,t]of[[c,s.length],[d,u.length]]){let n=e.getIndex(),i=[];for(let e=0;e<r.length-1;e+=2)i.push(e);i[i.length-1]!==r.length-1&&i.push(r.length-1);let a=[];for(let e=0;e<t-1;e+=2)a.push(e);a[a.length-1]!==t-1&&a.push(t-1);let o=[];for(let e=0;e<i.length-1;e++){let n=i[e],r=i[e+1];for(let e=0;e<a.length-1;e++){let i=a[e],s=a[e+1];o.push(n*t+i,r*t+i,n*t+s,n*t+s,r*t+i,r*t+s)}}this.mirrorSwaps.push({geo:e,full:n,coarse:new j(new Uint32Array(o),1)})}let f=new k(d,new h({uniforms:e,vertexShader:ah,fragmentShader:sh,side:2,transparent:!0}));f.renderOrder=3,this.group.add(new k(c,new h({uniforms:e,vertexShader:ah,fragmentShader:oh,side:2})),f)}mirrored(e){for(let t of this.mirrorSwaps)t.geo.setIndex(e?t.coarse:t.full)}set(e){this.chop.value=e}};function lh(){let e=new V;return e.setAttribute(`position`,new j(new Float32Array([[-2600,1e3],[6500,1e3],[6500,9500],[-2600,9500]].flatMap(([e,t])=>[e,-16,-t])),3)),e.setIndex([0,1,2,0,2,3]),e}function uh(e){let t=new I(600,4200),n=e.map(e=>{let n=e.at.clone().sub(t).normalize();return[e.at.clone().addScaledVector(e.inward,8.2),e.at.clone().addScaledVector(e.inward,-60),e.at.clone().addScaledVector(e.inward,-400),t.clone().addScaledVector(n,14e3),t.clone().addScaledVector(n,18e4)]}),[r,i]=[n[0],n[n.length-1]],a=e=>Math.atan2(e.y-t.y,e.x-t.x),o=a(i[0]),s=((o-a(r[0]))%(2*Math.PI)+2*Math.PI)%(2*Math.PI),[c,l]=[r[0].distanceTo(t),i[0].distanceTo(t)];for(let e=1;e<120;e++){let r=e/119,i=o-s*r,a=new I(Math.cos(i),Math.sin(i)),u=l+(c-l)*r;n.push([u,u+60,u+400,14e3,18e4].map(e=>t.clone().addScaledVector(a,e)))}let u=new V;u.setAttribute(`position`,new j(new Float32Array(n.flatMap(e=>e.flatMap(e=>[e.x,0,-e.y]))),3));let d=[];for(let e=0;e<n.length-1;e++)for(let t=0;t<4;t++){let n=e*5+t;d.push(n,n+5,n+1,n+1,n+5,n+5+1)}return u.setIndex(d),u}var dh=class{at;run;length;hint=0;constructor(e,t){this.at=e,this.run=t,this.length=t[t.length-1]}on(e,t,n){let{at:r,run:i}=this,a=this.hint;for(i[a]>e&&(a=0);a<i.length-2&&i[a+1]<e;)a++;this.hint=a;let o=(e-i[a])/(i[a+1]-i[a]||1),[s,c]=[a*3,a*3+3],[l,u]=[r[c]-r[s],r[c+2]-r[s+2]],d=Math.hypot(l,u)||1;n.x=r[s]+l*o-u/d*t,n.y=r[s+1]+(r[c+1]-r[s+1])*o,n.z=r[s+2]+u*o+l/d*t,n.yaw=Math.atan2(-u,l)}};function eg(e){let t=new Float32Array(e.length);for(let n=1;n<e.length;n++)t[n]=t[n-1]+Math.hypot(e[n][0]-e[n-1][0],e[n][2]-e[n-1][2]);return new dh(new Float32Array(e.flat()),t)}function tg(e){let t=e.floats(`folk.pairs`);return Array.from({length:t.length/3},(e,n)=>{let[r,i,a]=[t[n*3],t[n*3+1],t[n*3+2]];return eg(Array.from({length:49},(e,t)=>[r+a*Math.cos(t/48*2*Math.PI),12.06,-(i+a*Math.sin(t/48*2*Math.PI))]))})}function ng(e){let t=e.floats(`paths.at`),n=e.read(`paths.ends`),r=0;return[eg(ur(700,1).map(e=>[e.at.x,-.22,-e.at.y])),...Array.from(n,e=>{let n=Array.from({length:e-r},(e,n)=>[t[(r+n)*3],t[(r+n)*3+2]-.3,-t[(r+n)*3+1]]);return r=e,eg(n)}),...tg(e)]}var rg=[`ending`,`crossing`,`rafts`,`plan`,`cost`],ig=(e,t)=>{let[n,r]=Array.from(e.read(`folk.spans`).subarray(t*6+2,t*6+4));return[n,n+r]},ag=e=>new se().loadAsync(`/cyberworlds/continuum/${e}.webp`).then(t=>Object.assign(t,{colorSpace:``,wrapT:e.startsWith(`arc`)?E:t.wrapT,anisotropy:4,minFilter:M,magFilter:R,needsUpdate:!0})),og=class e{air;heavens;water;people;fires;rafts;plan;wreck;coast;folk;hearths;renderer;voyager;scenery;adapt=1;scene=null;sun=new S;ahead=new B;constructor(e,t,n,r,i,a,o,s,c,l,u,d,f,p,m,h){this.air=e,this.heavens=t,this.water=n,this.people=r,this.fires=i,this.rafts=a,this.plan=o,this.wreck=s,this.coast=c,this.folk=l,this.hearths=u,this.renderer=d,this.voyager=f,p.add(f.object),this.scenery={group:p,ownSky:!0,shell:[t.group],bounds:new te(new B(0,0,-5e3),9e3),basin:[0,1,0,1],waterline:0,opens:()=>this.adapt,mirrors:e=>{f.mirrored(e),m.mirrored(e),h(e),n.mirrored(e)}}}static async load(t,n,r){let[i,a,...o]=await Promise.all([lp.load(),s.load(),...[`island`,`near`,`arc0`,`arc1`].map(ag)]),c=new ir(i,t),{heights:l,leans:u}=ro(n,4);Object.assign(c.uniforms,{uHeights:{value:l},uLeans:{value:u}});let d=new ac(c.uniforms,r?1280:1024);Object.assign(c.uniforms,{uHearths:{value:d.map.texture},uHearthsAt:{value:d.mapAt}});let f=new C,p=new co(i,c.uniforms,{island:o[0],near:o[1],arc0:o[2],arc1:o[3]}),m=new om(i,c.uniforms),h=i.floats(`folk.coast`),g=new dm(c.uniforms,Array.from({length:h.length/3},(e,t)=>[h[t*3],h[t*3+2],-h[t*3+1]])),_=new ld(c.uniforms,g),v=ng(i),y=is(i),b=ad(i,rg.length,y,v),x=Object.fromEntries(rg.map((e,t)=>[e,[...ad(i,t,y,v),...b]])),S=Object.fromEntries(rg.map((e,t)=>[e,y.slice(...ig(i,t))])),w=cm(c.uniforms,S.ending,x.ending),T=new op(c.uniforms,i,y,w.boats);f.add(w.mesh);let E=new ch(c.uniforms,n,[...p.land,w.mesh.geometry]),D=new tf(c.uniforms,i,b.slice(-i.floats(`folk.pairs`).length/3)),O=new V,A=i.floats(`fallen.at`);O.setAttribute(`position`,new j(new Float32Array(A.length).map((e,t)=>t%3==0?A[t]:t%3==1?A[t+1]:-A[t-1]),3)),O.setIndex(new j(i.read(`fallen.tri`),1)),O.computeVertexNormals();let M=new k(O,sm(c.uniforms,0)),N=new ol(c.uniforms);f.add(D.group,M,_.group,T.group,p.group,ts(c.uniforms,i),E.group,g.points,d.group,N.group,da(c.uniforms,E.bed),m.group),a.detail=`near`;let ee=new e(c,m,E,_,d,T,D,M,w.mesh,x,S,n,a,f,N,w.mirrored);return ee.enter(`ending`),ee}get ready(){return this.air.ready}get light(){return this.air.uniforms}prepare(e){this.air.prepare(e)}enter(e){if(e===this.scene)return;this.scene=e;let t=this.folk[e];this.people.enter(t),this.fires.enter(this.hearths[e],t),this.wreck.visible=e===`cost`,this.coast.visible=e===`ending`,this.plan.group.visible=e===`plan`,this.scenery.bounds.set(new B(-900,0,-7750),1500),this.rafts.enter(rg.indexOf(e))}update(e){this.air.set(e.hour),this.scenery.waterline=e.waterline,this.heavens.answer(e.six);let{now:t}=this.air;this.adapt=2**t.exposure,this.water.set(t.chop),this.fires.flicker(e.time,e.low,e.camera.position),this.people.update(e.time,e.since,e.camera,e.waterline),this.plan.group.visible&&this.plan.update(this.people.feet),this.rafts.update(e.camera.position);let n=e.camera.getWorldDirection(this.ahead).setY(0).normalize();this.fires.throwLight(this.renderer,e.camera.position,n,this.people.feet);let r=e.voyager,i=this.voyager.object;i.position.set(r.x,r.y,r.z),this.voyager.detail=e.camera.position.distanceTo(i.position)<100?`near`:`far`,i.rotation.set(r.pitch,r.heading,r.bank,`YXZ`),this.voyager.apply(r.pose);let a=this.air.uniforms,o=t.sun>0;o?this.sun.setRGB(...t.sunColor).multiplyScalar(t.sun):this.sun.setRGB(.52,.7,1).multiplyScalar(t.star),this.voyager.setSun(o?a.uSunDir.value:a.uStarWay.value,this.sun)}},sg=i(un,`morning`),cg=[3400,8e3],lg=Array.from({length:460},(e,t)=>{let n=260+10400*nt(t,71),r=ra(n,(nt(t,72)<.5?-1:1)*(75+950*nt(t,73)**1.7),-390);return[r.x,r.y,r.z,8+11*nt(t,74),0,n]}),ug=[[5350,210,50],[6300,-230,20],[7200,260,70],[8100,-190,30],[9e3,240,60],[9900,-260,40]].map(([e,t,n],r)=>{let{x:i,y:a,z:o}=ra(e,t,n);return{x:i,z:o,y:a,round:150+r%3*30,speed:14,span:6,count:17+r%4*2,woken:!0}}),dg=async(i,a,o)=>{let s=new t(i,{...n[a],shaftSteps:0,volume:.02,turns:!0,reflection:.34}),l=await og.load(s.shared,i,a===`high`);l.prepare(sr(0).hour),l.prepare({from:`after`,to:`morning`,mix:0});let d=oa(w.map(e=>e.memory)),f=sa(d,o);dt(d,f,ct);let p=an(l.scenery.group,d.plan.ears,`#ffb46c`),m=K.map((e,t)=>{let n=on(ra(e),136,w[t].hues[0]);return n.group.rotation.y=Math.PI/2-na(e),l.scenery.group.add(n.group),n}),h=u(l.light,ug,`bird`,`${H}varying vec3 vP;`,`airBetween(vec3(0.5, 0.45, 0.42) * (skyLit(n) + uSunCol * (0.03 + 0.12 * abs(dot(n, uSunDir)))), cameraPosition, vP)`);l.scenery.group.add(h.mesh);let g=rn(s,lg,{tint:`#ffb065`,far:7e3,sway:3,goes:{by:P(0,760,0),speed:13}}),_=0;return s.setWorld(un,l.scenery),{world:d,state:f,pipeline:s,sights:d.plan.ears.map(e=>e.at),get ready(){return l.ready&&s.ready},save:e=>ie(f,e),joined:()=>K.findIndex(e=>f.scene.run<e),draw({camera:t,eye:n,pose:a,dt:o}){let{time:u,scene:d,voyager:v}=f;e(t,n),p(f,t.position),m.forEach((e,t)=>{e.group.visible=d.run>0,e.update(u,+(d.run>K[t]),!0)});let y=sr(d.clock);if(d.run>0){let e=et(...cg,d.run);e!==_&&s.relight(r(un,sg,_=e)),y.hour={from:`after`,to:`morning`,mix:_},h.wake(_),g([d.run+2400])}let b=d.clock>0&&d.run===0;l.scenery.wakes=d.run===0;let x=b?at({rest:1-y.open,water:y.open}):d.run?at({flight:1}):a,S=b?{heading:(129-225*y.open)*Math.PI/180,pitch:0,bank:0}:c(v.lie);l.update({...y,time:u,camera:t,waterline:-16,voyager:{...v.at,...S,pose:x}}),l.voyager.light(i,s.scene),s.render(t,u,o,{x:v.at.x,z:v.at.z,heading:Math.atan2(v.lie.fwd.z,v.lie.fwd.x),onWater:v.body.touching===`water`&&!b&&d.run===0,halfLength:2.5})}}};export{dg as open};