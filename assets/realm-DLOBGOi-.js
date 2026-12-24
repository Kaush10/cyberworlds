import{E as e,T as t,_ as n,a as r,o as i,r as a,s as o,t as s,v as c,y as l}from"./model-DUiIPzsn.js";import{$n as u,$t as d,At as f,Cn as p,D as m,Dt as h,Et as g,Jn as _,K as v,Kn as y,Kt as b,Lt as x,M as S,Q as C,Rn as ee,Sn as te,T as w,Tt as ne,U as re,Un as ie,Vt as ae,Y as T,Yt as E,Zt as oe,ar as se,dt as D,en as ce,fr as le,ft as O,gt as ue,hr as k,mn as de,mr as A,mt as j,nn as et,nt as M,pn as N,pr as tt,qt as nt,rt as P,ut as rt,w as it,wt as at,x as ot,y as st}from"./index-DM_TD4be.js";import{n as ct,t as lt}from"./relays-fHYfcr9Q.js";var F=Math.PI/180,I={name:`The Verdant Canopy`,hour:`shut`,sun:{azimuth:-100*F,elevation:-4*F,color:[0,0,0],size:.01,disc:0,hidden:!0},ambient:[.11,.12,.15],ground:[.004,.005,.003],haze:{extinction:[1/9e3,1/9e3,1/9e3],height:700,albedo:[.55,.6,.52],g:.2,glow:[.002,.0026,.003]},sky:{file:`sky/w3-dusk.jpg`,sunU:.5,below:2,gain:.32,grey:.18,tint:[.9,.98,.95]},water:{absorb:[1.4,1.1,1],scatter:[4e-4,6e-4,4e-4],ripple:.013,wind:.6,gust:140,film:.03,swell:{amplitude:0,length:30,heading:0},rain:0},bake:0,grade:{exposure:1.56,contrast:.14,saturation:1.1,shadows:[.96,1.02,.98],highlights:[1.04,1,.9],bloom:.098,vignette:.22,film:1.2}},ut={k:1/9e3,height:700,glow:[.002,.0026,.003],ambient:I.ambient,shelter:[0,0,0,0],veil:0,veilGlow:[0,0,0]},dt={k:1/345,height:56,glow:[.012,.034,.035],ambient:[.057,.087,.06],shelter:[.008,.033,.035,.91],veil:1/1800,veilGlow:[.036,.066,.059]},en=class{size;values;channels;cell;constructor(e,t,n=1){this.size=e,this.values=t,this.channels=n,this.cell=2*e.half/e.n}at(e,t,n=0){let{n:r}=this.size,i=Math.min(Math.max((e+this.size.half)/this.cell-.5,0),r-1.001),a=Math.min(Math.max((t+this.size.half)/this.cell-.5,0),r-1.001),o=Math.floor(i),s=Math.floor(a),c=i-o,l=a-s,u=this.channels,d=this.values,f=(s*r+o)*u+n,p=d[f]+(d[f+u]-d[f])*c;return p+(d[f+r*u]+(d[f+r*u+u]-d[f+r*u])*c-p)*l}};function tn(e,t,n){let r=Math.max(Math.abs(t),Math.abs(n));return r<e.info.grids.ground.half-30?e.ground.at(t,n):r<e.info.grids.middle.half-60?e.middle.at(t,n):e.far.at(t,n)}function nn(e,t,n,r){let[i,a,o]=e.star.at,s=(a-e.grids.nest.base)/Math.max(a-n,1);return[i+(t-i)*s,o+(r-o)*s]}async function rn(e=`/cyberworlds/`){let[t,n]=await Promise.all([fetch(`${e}canopy/land.json`).then(e=>e.json()),fetch(`${e}canopy/land.bin.gz`).then(e=>e.arrayBuffer()).then(an)]);return on(t,n)}async function an(e){let t=new Uint8Array(e);return t[0]!==31||t[1]!==139?t:new Uint8Array(await new Response(new Blob([t]).stream().pipeThrough(new DecompressionStream(`gzip`))).arrayBuffer())}function on(e,t){let n=e.grids,r=0,i=(e,i)=>{let a=e.n*e.n,o=new Float32Array(a);for(let e=0;e<a;e++)o[e]=(t[r+e]|t[r+a+e]<<8)/65535*n.tall+i;return r+=2*a,new en(e,o)},a=(e,n)=>{let i=e.n*e.n*2,a=new Float32Array(i);for(let e=0;e<i;e++)a[e]=n(t[r+e],e&1);return r+=i,new en(e,a,2)},o=i(n.roof,0),s=i(n.roof,0),c=a(n.roof,e=>e/255),l=a(n.rift,(e,t)=>t?e/255:e/255*80-40),u=a(n.nest,(e,t)=>t?e/255:e/255*32-16),d=i(n.ground,n.low),f=i(n.middle,n.low),p=i(n.far,n.low);if(r!==t.length)throw Error(`World II's land file holds ${t.length} bytes; its grids take ${r}.`);return{info:e,top:o,under:s,light:c,rift:l,woven:u,ground:d,middle:f,far:p}}var sn=Math.PI*2;function cn(e,t,n){return Math.sin(t*1.7+e*.37)*.5+Math.sin(t*3.1-n*.9+e*1.3)*.3+Math.sin(n*2.3+t*.6+e*2.1)*.2}function ln(e,t){let n=Math.max(t,0)/e.fork;return[e.at[0]+e.lean[0]*n*n,e.at[1]+e.lean[1]*n*n]}function un(e,t,n){let r=Math.max(t,0),i=e.radius*(1+.55*Math.exp(-r/45))*(1-.18*Math.min(r/e.fork,1.2));e.buttresses.forEach((t,a)=>{let o=dn(e,a,r),s=Math.atan2(Math.sin(n-L(t,a,r)),Math.cos(n-L(t,a,r))),c=13/(e.radius+o*.6);i+=o*Math.exp(-(s*s)/(c*c))});let a=n+e.twist*sn*(r/e.fork);return(i+=4.5*(Math.abs(Math.sin(a*11+cn(e.seed,a*3,r/50)))**.6-.6))*(1-.5*Math.min(Math.max(t-e.fork,0)/90,1))}var dn=(e,t,n)=>e.radius*(1.1+.6*(e.seed>>t&1))*Math.exp(-n/(70+t%3*25)),L=(e,t,n)=>e+.07*Math.sin(n/37+t),er=e=>e.fork+90;function tr(e,t){let n=(1+.7*Math.exp(-e/.04))*(1-.25*e);for(let r=0;r<5;r++){let i=Math.atan2(Math.sin(t-r*1.31),Math.cos(t-r*1.31));n+=2.2*Math.exp(-e/(.03+.012*r))*Math.exp(-(i*i)/.02)}return n}var R=.55,z=(e,t)=>Object.assign(e,t);function nr(e){let t=(t,n)=>{let r=tn(e,t,n);return r-6*(1-D(r/3))};return{at:j(),radius:4e4,is:`ground`,near(e,n){let r=P(j((t(e.x-3,e.z)-t(e.x+3,e.z))/6,1,(t(e.x,e.z-3)-t(e.x,e.z+3))/6));return z(n,r),(e.y-t(e.x,e.z))*r.y}}}function rr(e,t,n,r){let{info:i}=e,a=i.floor.edge+60,o=(r,o,s)=>{let c=Math.hypot(r,s),l=Math.min(e.rift.at(r,s,0),c-t,n-c);if(c<a){let[t,n]=nn(i,r,o,s);l=Math.min(l,e.woven.at(t,n,0))}return l};return{at:j(0,1150,0),radius:Math.min(n,3e3)+400,is:r,near(t,n){let r=e.top.at(t.x,t.z);if(r<60)return z(n,j(0,1,0)),25;let i=e.under.at(t.x,t.z),a=(t.y-r)*.7,s=(i-t.y)*.7,c=o(t.x,t.y,t.z),l=Math.max(a,s,-c);return l===a?z(n,P(j((e.top.at(t.x-4,t.z)-e.top.at(t.x+4,t.z))/8,1,(e.top.at(t.x,t.z-4)-e.top.at(t.x,t.z+4))/8))):l===s?z(n,j(0,-1,0)):z(n,P(j(o(t.x-2,t.y,t.z)-o(t.x+2,t.y,t.z),0,o(t.x,t.y,t.z-2)-o(t.x,t.y,t.z+2)))),l*R}}}function ir(e){let t=er(e),[n,r]=ln(e,t/2),i=e.radius*3.4+Math.hypot(...e.lean);return{at:j(n,t/2-5,r),radius:Math.hypot(t/2+6,i),is:`trunk`,near(n,r){let i=T(n.y,-10,t),[a,o]=ln(e,i),s=n.x-a,c=n.z-o,l=Math.hypot(s,c)||1e-6,u=(l-un(e,i,Math.atan2(c,s)))*R,d=n.y-t,f=-10-n.y,p=Math.max(u,d,f);return z(r,p===u?j(s/l,0,c/l):j(0,p===d?1:-1,0)),p}}}function ar(e){let t=e.boughs.map(e=>{let t=e.points.map(([e,t,n])=>j(e,t,n)),n=t.length-1,r=t.map((t,r)=>e.radius[0]+(e.radius[1]-e.radius[0])*(r/n)**.8),i=t.reduce((e,t)=>j(Math.min(e.x,t.x),Math.min(e.y,t.y),Math.min(e.z,t.z))),a=t.reduce((e,t)=>j(Math.max(e.x,t.x),Math.max(e.y,t.y),Math.max(e.z,t.z))),o=j((i.x+a.x)/2,(i.y+a.y)/2,(i.z+a.z)/2);return{points:t,radii:r,at:o,reach:Math.hypot(a.x-o.x,a.y-o.y,a.z-o.z)+e.radius[0]*1.1}}),n=t.reduce((e,t)=>j(Math.min(e.x,t.at.x-t.reach),Math.min(e.y,t.at.y-t.reach),Math.min(e.z,t.at.z-t.reach)),j(1/0,1/0,1/0)),r=t.reduce((e,t)=>j(Math.max(e.x,t.at.x+t.reach),Math.max(e.y,t.at.y+t.reach),Math.max(e.z,t.at.z+t.reach)),j(-1/0,-1/0,-1/0)),i=j((n.x+r.x)/2,(n.y+r.y)/2,(n.z+r.z)/2);return{at:i,radius:Math.hypot(r.x-i.x,r.y-i.y,r.z-i.z),is:`bough`,near(e,n){let r=1/0;for(let i of t)if(!(Math.hypot(e.x-i.at.x,e.y-i.at.y,e.z-i.at.z)-i.reach>r))for(let t=0;t<i.points.length-1;t++){let a=i.points[t],o=i.points[t+1],s=O(o,a),c=O(e,a),l=T((c.x*s.x+c.y*s.y+c.z*s.z)/(s.x*s.x+s.y*s.y+s.z*s.z),0,1),u=j(c.x-s.x*l,c.y-s.y*l,c.z-s.z*l),d=Math.hypot(u.x,u.y,u.z)||1e-6,f=d-(i.radii[t]+(i.radii[t+1]-i.radii[t])*l);f<r&&(r=f,z(n,j(u.x/d,u.y/d,u.z/d)))}return r*.9}}}function or(e){let t=e.info.wall.foot+250,n=Math.ceil(2*t/250),r=Array.from({length:n*n},()=>[]),i=e.info.lesser;return i.forEach((e,i)=>r[Math.floor((e.at[1]+t)/250)*n+Math.floor((e.at[0]+t)/250)].push(i)),{at:j(0,500,0),radius:t*1.5,is:`lesser`,near(e,a){let o=Math.floor((e.x+t)/250),s=Math.floor((e.z+t)/250),c=200;z(a,j(0,1,0));for(let t=s-1;t<=s+1;t++)for(let s=o-1;s<=o+1;s++)if(!(s<0||t<0||s>=n||t>=n))for(let o of r[t*n+s]){let t=i[o],n=t.top+10,r=e.x-t.at[0],s=e.z-t.at[1],l=Math.hypot(r,s)||1e-6,u=(l-t.radius*tr(T(e.y/n,0,1),Math.atan2(s,r)-t.seed%7))*R,d=Math.max(u,e.y-n,-10-e.y);d<c&&(c=d,z(a,d===u?j(r/l,0,s/l):j(0,d===e.y-n?1:-1,0)))}return c}}}function sr(e,t){let n=P(j(...e.normal));return{at:t,radius:e.radius+e.tube,is:`ring`,near(r,i){let a=O(r,t),o=a.x*n.x+a.y*n.y+a.z*n.z,s=j(a.x-n.x*o,a.y-n.y*o,a.z-n.z*o),c=Math.hypot(s.x,s.y,s.z)||1e-6,l=j(a.x-s.x/c*e.radius,a.y-s.y/c*e.radius,a.z-s.z/c*e.radius),u=Math.hypot(l.x,l.y,l.z)||1e-6;return z(i,j(l.x/u,l.y/u,l.z/u)),u-e.tube}}}var cr={below:700,size:j(46,30,46)};function lr(e){let{size:t}=cr;return{at:e,radius:t.x,is:`hub`,near(n,r){let i=j((n.x-e.x)/t.x,(n.y-e.y)/t.y,(n.z-e.z)/t.z),a=Math.hypot(i.x,i.y,i.z)||1e-6;return z(r,P(j(i.x/t.x,i.y/t.y,i.z/t.z))),(a-1)*t.y}}}var B=j(-40,re,580),V=j(270,17,-245),H=`woven`;function ur(e){let{info:t}=e,n=j(...t.star.at),a=t.great.flatMap(e=>[ir(e),ar(e)]),o=t.rings.map(e=>sr(e,n)),s={id:`canopy`,start:{at:j(40,72,1720),yaw:0,mode:`air`},parts:[{id:`garden`,solids:[],shapes:[nr(e),or(e),...a,...o,lr(v(n,j(0,-cr.below,0))),rr(e,420,4200,`roof`)]},{id:H,solids:[],shapes:[rr(e,-1,420,H)]}],ears:[j(-300,11,315),j(60,11,337),j(350,11,60)].map((e,t)=>({at:e,id:[`root`,`leaf`,`fruit`][t],job:`unweave`,part:`garden`,wet:!0,hold:58,latchSeconds:2.5})),links:[],lines:[],seats:[],places:[],bound:{at:j(),radius:2250},sun:j(0,1,0),words:[{id:`arrive`,text:`They grew a roof to keep one small star warm.`},{id:`call`,text:`Three seeds still float. Hold your call beside each one.`},{id:`root`,text:`The roots remember rain.`},{id:`leaf`,text:`The leaves remember wind.`},{id:`fruit`,text:`Inside the fruit, a little of the sky.`},{id:`open`,text:`For the first time in a thousand years, noon.`},{id:`gate`,text:`Cross the Meridian Gate in the sunlit water.`}]};return ot(s,{scene:()=>({guide:i(),open:0}),deaf:(e,t)=>s.ears.find(t=>!e.ears.get(t.id).latched)?.id!==t,step(e,t,n,i){let{voyager:a,story:o,scene:s}=t,c=o.since;if(o.act===`start`){w(e,t,`arrive`);let n=e.start.at,r=Math.min(1,c/18);a.mode=`adrift`,a.at=M(n,B,r*(2-r));let i=Math.sin(Math.PI*r)**2,s=Math.PI/18*Math.sin(2*Math.PI*r);a.at.x-=170*i,a.at.y+=95*i,a.vel=rt(O(B,n),(1-r)/9),a.vel.x-=170*s,a.vel.y+=95*s;let l=D((r-.65)/.35);if(Object.assign(a.body,a.at,{vx:a.vel.x,vy:a.vel.y,vz:a.vel.z,yaw:.76*l}),t.shot={position:v(a.at,j(6+10*l,5,29-6*l)),gaze:P(M(j(-.07+.28*i,.17,-1),j(-.7,-.1,-1),l)),fov:58},r<1)return;S(a,B,`skim`,.76),delete t.shot,o.act=`visit`,o.since=0,w(e,t,`call`)}if(o.act===`visit`){for(let n of t.events)n.kind===`latched`&&(o.beats.add(n.ear),w(e,t,n.ear));let n=e.ears.find(e=>!t.ears.get(e.id).latched);if(n)return r(e,t,s.guide,{...n,ear:n.id},i);o.act=`after`,o.since=0,w(e,t,`open`);return}if(s.open=s.leaving?420:420*D(c/11),c>=11&&(t.gone.add(H),w(e,t,`gate`)),!s.leaving&&c<11&&!o.beats.has(`free`)){c>2&&(n.throttle||n.steer||n.leap)&&o.beats.add(`free`);let e=v(a.at,j(12,6,35));t.shot={position:e,gaze:P(O(j(0,640,0),e)),fov:86}}else delete t.shot;if(!s.leaving&&c>=11&&C(a.at,V)<36){s.leaving={...a.at},o.beats.add(`leaving`),o.since=0;return}if(!s.leaving)return r(e,t,s.guide,c<11?void 0:{id:`gate`,at:V},i);a.mode=`adrift`,a.at=M(s.leaving,j(220,0,-130),D(c/7)),a.at.y=s.leaving.y+14*c*c,a.vel=j(0,28*c,0);let l=v(a.at,j(20,-Math.min(c*3,18),37));t.shot={position:l,gaze:P(O(a.at,l)),fov:73},c>11.5&&(o.act=`departed`)}})}function dr(e,t){let n=it(e);if(!t||t.act===`start`)return n;let r=B;for(let i of e.plan.ears){if(!t.latches.includes(i.id))break;n.ears.get(i.id).latched=!0,n.story.beats.add(i.id),r={...i.at,y:re}}let i=t.act===`after`||t.act===`departed`;return n.story.act=i?`after`:`visit`,n.story.since=i?12:0,i&&n.gone.add(H),S(n.voyager,r,`skim`,0),w(e.plan,n,i?`gate`:`call`),n}var ei={transparent:!0,depthWrite:!1,blending:5,blendEquation:100,blendSrc:201,blendDst:201,blendSrcAlpha:200,blendDstAlpha:201},ti=72e5;function U(e){let{n:t}=e.size,n=new x(e.values,t,t,e.channels===2?y:_,b);return n.wrapS=n.wrapT=f,n.magFilter=n.minFilter=N,n.needsUpdate=!0,n}function ni(e,t){let{n}=e.size,r=new Float32Array(n*n*2);for(let i=0;i<n*n;i++)r[2*i]=e.values[i],r[2*i+1]=t.values[i];let i=new x(r,n,n,y,b);return i.magFilter=i.minFilter=N,i.needsUpdate=!0,i}function ri(e,t){let{n}=e.size,r=new Uint8Array(n*n*2);for(let i=0;i<n*n;i++)r[2*i]=Math.round(Math.min(Math.max(e.values[2*i]/t*.5+.5,0),1)*255),r[2*i+1]=Math.round(e.values[2*i+1]*255);let i=new x(r,n,n,y,le);return i.magFilter=N,i.minFilter=de,i.generateMipmaps=!0,i.needsUpdate=!0,i}function ii(e){let{info:t}=e,n=t.grids,[r,i,a]=t.star.at;return{uStar:{value:new k(r,i,a,t.star.radius)},uStarCol:{value:new A(1,.8,.52).multiplyScalar(ti)},uSky:{value:new A(...I.ambient)},uOpen:{value:0},uWoven:{value:ri(e.woven,16)},uRift:{value:ri(e.rift,40)},uCrowns:{value:ni(e.top,e.under)},uRoofLight:{value:U(e.light)},uEarth:{value:U(e.ground)},uMiddle:{value:U(e.middle)},uFar:{value:U(e.far)},uLands:{value:new A(n.ground.half,n.middle.half,n.far.half)},uHalves:{value:new k(n.roof.half,n.rift.half,n.nest.half,n.ground.half)},uCup:{value:new k(n.nest.base,t.rim.radius,t.floor.edge+160,t.wall.foot)},uTrunks:{value:t.great.map(e=>new k(e.at[0],e.at[1],e.radius,e.fork))},uLeans:{value:t.great.map(e=>new k(e.lean[0],e.lean[1],0,0))}}}var W=`
uniform vec4 uStar;
uniform vec3 uStarCol;
uniform vec3 uSky;
uniform float uOpen;
uniform sampler2D uWoven;
uniform sampler2D uRift;
uniform sampler2D uCrowns;
uniform sampler2D uRoofLight;
uniform sampler2D uEarth;
uniform sampler2D uMiddle;
uniform sampler2D uFar;
uniform vec3 uLands;
uniform vec4 uHalves;
uniform vec4 uCup;
uniform vec4 uTrunks[9];
uniform vec4 uLeans[9];
const vec3 THROUGH_LEAVES = vec3(0.03, 0.05, 0.018);
const vec3 STAR_BOUNCE = vec3(0.038, 0.041, 0.019);

vec2 roofUv(vec2 xz) { return xz / (2.0 * uHalves.x) + 0.5; }
vec2 roofAt(vec2 xz) { return texture(uCrowns, roofUv(xz)).rg; }
/** Metres to a rift's edge, under 0 inside it. */
float riftAt(vec2 xz) { return (texture(uRift, xz / (2.0 * uHalves.y) + 0.5).r - 0.5) * 80.0; }
/** Where the line from the star through p crosses the woven floor's plane. */
vec2 onWoven(vec3 p) { return uStar.xz + (p.xz - uStar.xz) * (uStar.y - uCup.x) / max(uStar.y - p.y, 1.0); }
/** Metres to the edge of a gap in the woven floor, seen from the star, at a place on its plane. */
float gapAt(vec2 q) { return (texture(uWoven, q / (2.0 * uHalves.z) + 0.5).r - 0.5) * 32.0; }

/** Of the star's disc, how much p sees past the trunk of one great tree. */
float pastTrunk(vec3 p, vec4 t, vec4 lean) {
  vec2 d = p.xz - uStar.xz;
  vec2 c = t.xy - uStar.xz;
  float s = clamp(dot(c, d) / max(dot(d, d), 1.0), 0.0, 1.0);
  float y = mix(uStar.y, p.y, s);
  if (y > t.w || y < -10.0) return 1.0;
  vec2 axis = t.xy + lean.xy * (y / t.w);
  float miss = length(uStar.xz + d * s - axis);
  // As wide as the star looks from p, at the trunk.
  float pen = uStar.w * (1.0 - s) * 2.0 + 2.0;
  return smoothstep(t.z * 0.95 - pen, t.z * 0.95 + pen, miss);
}

/** The share of the star that reaches p. Below the woven floor, through its gaps, as wide as the star looks through them. */
float starSeen(vec3 p) {
  vec3 to = uStar.xyz - p;
  if (p.y < uCup.x) {
    vec2 q = onWoven(p);
    float drop = uCup.x - p.y;
    float pen = uStar.w * drop / max(to.y, 1.0);
    float lod = log2(max(pen * 2.0 / (2.0 * uHalves.z / float(textureSize(uWoven, 0).x)), 1.0));
    float seen = textureLod(uWoven, q / (2.0 * uHalves.z) + 0.5, lod).g;
    seen = max(seen, 1.0 - smoothstep(uOpen - pen, uOpen + pen, length(q - uStar.xz)));
    if (seen < 0.002) return 0.0;
    for (int i = 0; i < 9; i++) seen *= pastTrunk(p, uTrunks[i], uLeans[i]);
    return seen;
  }
  // In the cup, all of it; out under the roof, none.
  return 1.0 - smoothstep(uCup.z - 120.0, uCup.z, length(p.xz - uStar.xz));
}

vec3 starOn(vec3 p, vec3 n, float seen) {
  vec3 to = uStar.xyz - p;
  float d2 = max(dot(to, to), uStar.w * uStar.w);
  return uStarCol * seen * max(dot(n, to * inversesqrt(d2)), 0.0) / d2;
}

/** The light that comes round under the roof: the dusk through the leaves, more where rifts open overhead, all of it past
 * the roof's edge; and near the star, what its blades give back off the mere. */
vec3 skyIn(vec3 p) {
  vec2 roof = roofAt(p.xz);
  if (p.y > roof.x) return uSky;
  float rift = textureLod(uRift, p.xz / (2.0 * uHalves.y) + 0.5, 6.0).g;
  float beyond = smoothstep(uCup.w + 80.0, uCup.w + 420.0, length(p.xz));
  return uSky * mix(THROUGH_LEAVES + rift * 1.6, vec3(1.0), beyond) + (STAR_BOUNCE + vec3(0.14, 0.095, 0.025) * smoothstep(0.0, 360.0, uOpen)) * exp(-length(p.xz - uStar.xz) / 1300.0) * (1.0 - beyond);
}
`;function ai(e,t,n,r,i){let{info:a}=e,[o,s,c]=a.star.at;if(r>=a.grids.nest.base)return+(Math.hypot(n-o,i-c)<a.floor.edge+40);let[l,u]=nn(a,n,r,i),d=e.woven.at(l,u,1);d=Math.max(d,+(Math.hypot(l-o,u-c)<t));for(let e of a.great){let t=n-o,a=i-c,l=e.at[0]-o,u=e.at[1]-c,d=Math.min(Math.max((l*t+u*a)/Math.max(t*t+a*a,1),0),1),f=s+(r-s)*d;if(f>e.fork||f<-10)continue;let p=e.at[0]+e.lean[0]*(f/e.fork),m=e.at[1]+e.lean[1]*(f/e.fork);if(Math.hypot(o+t*d-p,c+a*d-m)<e.radius*.95)return 0}return d}var oi=`
uniform vec4 uStar;
uniform vec4 uCup;
attribute vec4 aBeam;
attribute vec2 aAcross;
varying vec3 vP;
varying vec3 vMirror;
flat varying vec3 vN0;
flat varying vec3 vN1;
flat varying vec3 vN2;
flat varying vec3 vN3;
flat varying float vWidth;
uniform float uReflect;
/** A corner on the woven floor's plane. */
vec3 corner(float u, float v) {
  vec2 across = aAcross, along = vec2(-aAcross.y, aAcross.x);
  return vec3(aBeam.x + across.x * u * aBeam.z + along.x * v * 13.0, uCup.x, aBeam.y + across.y * u * aBeam.z + along.y * v * 13.0);
}
void main() {
  // The box's corners: x across the gap, z along it, y from the floor's plane (top) down to below the mere (bottom).
  vec3 c = corner(sign(position.x) * 0.5, sign(position.z) * 0.5);
  float y = position.y > 0.0 ? uCup.x + 4.0 : -2.0;
  vec3 p = uStar.xyz + (c - uStar.xyz) * (uStar.y - y) / (uStar.y - uCup.x);
  vec3 a = corner(-0.5, -0.5) - uStar.xyz, b = corner(0.5, -0.5) - uStar.xyz, d = corner(0.5, 0.5) - uStar.xyz, e = corner(-0.5, 0.5) - uStar.xyz;
  // Inward faces of its four sides, each through the star.
  vec3 m = corner(0.0, 0.0) - uStar.xyz;
  vN0 = normalize(cross(b, a)) * sign(dot(cross(b, a), m));
  vN1 = normalize(cross(d, b)) * sign(dot(cross(d, b), m));
  vN2 = normalize(cross(e, d)) * sign(dot(cross(e, d), m));
  vN3 = normalize(cross(a, e)) * sign(dot(cross(a, e), m));
  vWidth = aBeam.z;
  vec4 w = modelMatrix * vec4(p, 1.0);
  vMirror = w.xyz;
  vP = p;
  if (uReflect > 0.5) vP.y = -vP.y;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`,si=`
${c}
uniform vec4 uStar;
uniform vec3 uStarCol;
uniform vec4 uCup;
uniform float uBeams;
uniform float uReflect;
varying vec3 vP;
varying vec3 vMirror;
flat varying vec3 vN0;
flat varying vec3 vN1;
flat varying vec3 vN2;
flat varying vec3 vN3;
flat varying float vWidth;
void cut(vec3 n, vec3 o, vec3 d, inout float t0, inout float t1) {
  float a = dot(n, o - uStar.xyz), b = dot(n, d);
  if (abs(b) < 1e-6) { if (a < 0.0) t1 = -1.0; return; }
  float t = -a / b;
  if (b > 0.0) t0 = max(t0, t); else t1 = min(t1, t);
}
void main() {
  // The eye's line, upright even in the mirror, through the slab; and its share of the slab's light.
  vec3 o = cameraPosition;
  vec3 P = vP;
  if (uReflect > 0.5) o.y = -o.y;
  vec3 d = normalize(P - o);
  // From outside, the faces toward the eye; from inside, those away from it.
  vec3 so = o - uStar.xyz;
  bool inside = min(min(dot(vN0, so), dot(vN1, so)), min(dot(vN2, so), dot(vN3, so))) > 0.0 && o.y < uCup.x && o.y > 0.0;
  if (gl_FrontFacing == inside) discard;
  float t0 = 0.0, t1 = 1e7;
  cut(vN0, o, d, t0, t1);
  cut(vN1, o, d, t0, t1);
  cut(vN2, o, d, t0, t1);
  cut(vN3, o, d, t0, t1);
  // Between the woven floor and the mere.
  if (abs(d.y) > 1e-5) {
    float ta = (uCup.x - o.y) / d.y, tb = (0.0 - o.y) / d.y;
    t0 = max(t0, min(ta, tb));
    t1 = min(t1, max(ta, tb));
  }
  if (t1 <= t0) discard;
  vec3 mid = o + d * (t0 + t1) * 0.5;
  vec3 to = uStar.xyz - mid;
  float d2 = dot(to, to);
  // Soft at its sides: how far in from the nearest, against the width it has grown to there.
  float grown = vWidth * (uStar.y - mid.y) / (uStar.y - uCup.x);
  vec3 sm = mid - uStar.xyz;
  float within = min(min(dot(vN0, sm), dot(vN1, sm)), min(dot(vN2, sm), dot(vN3, sm)));
  float soft = smoothstep(0.0, 0.35 * grown + uStar.w * 0.5, within);
  float mu = dot(d, normalize(to));
  float phase = 0.55 * hg(mu, 0.72) + 0.45 * hg(mu, 0.1);
  vec3 T, I;
  hazeSeg(o, d, t0, T, I);
  // Motes and drifts of dust in it, slow.
  float dust = 0.65 + 0.7 * noise2(mid.xz * 0.013 + vec2(mid.y * 0.004, uTime * 0.01));
  dust *= 0.85 + 0.45 * noise2(mid.xy * 0.053 + vec2(uTime * 0.023, -uTime * 0.05));
  vec3 light = uStarCol / d2 * phase * 0.0796 * (t1 - t0) * uBeams * soft * dust;
  gl_FragColor = vec4(light * T, 0.0);
}
`;function ci(e,t,n){let r=new ne(1,1,1),i=new ce;i.index=r.index,i.setAttribute(`position`,r.getAttribute(`position`));let a=n.info.beams;i.setAttribute(`aBeam`,new d(Float32Array.from(a.flatMap(e=>[e[0],e[1],e[2]+1.5,0])),4)),i.setAttribute(`aAcross`,new d(Float32Array.from(a.flatMap(e=>[e[3],e[4]])),2)),i.instanceCount=a.length;let o={value:1/1050},s=new u({uniforms:{...e,...t,uBeams:o},vertexShader:oi,fragmentShader:si,side:2,...ei}),c=new p(i,s);return c.frustumCulled=!1,c.renderOrder=2,{mesh:c,uBeams:o}}var li=Math.PI*2;function ui(e,t,n){let r=new Float32Array(16371),i=new Float32Array(16371),a=new Float32Array(10914);for(let o=0;o<=320;o++){let s=o/320*li,c=0;for(let n of t){let t=Math.atan2(Math.sin(s-n),Math.cos(s-n))*e.radius;c=Math.max(c,Math.exp(-((t/38)**2)))}c=Math.max(c,.45*Math.max(Math.sin(s*7+n)*Math.sin(s*3.3-n*2),0)**3);for(let t=0;t<=16;t++){let l=t/16*li,u=1+c*(1.6+.5*Math.sin(l*3+s*40+n)+.3*Math.sin(l*5-s*90)),d=e.tube*u,f=[Math.cos(s)*Math.cos(l),Math.sin(l),Math.sin(s)*Math.cos(l)],p=o*17+t;r.set([Math.cos(s)*e.radius+f[0]*d,f[1]*d,Math.sin(s)*e.radius+f[2]*d],p*3),i.set(f,p*3),a.set([c,s*e.radius],p*2)}}let o=[];for(let e=0;e<320;e++)for(let t=0;t<16;t++){let n=e*17+t,r=n+16+1;o.push(n,n+1,r,n+1,r+1,r)}let s=new h;return s.setAttribute(`position`,new g(r,3)),s.setAttribute(`normal`,new g(i,3)),s.setAttribute(`aWood`,new g(a,2)),s.setIndex(o),s.computeVertexNormals(),s.computeBoundingSphere(),s}var di=`
attribute vec2 aWood;
varying vec3 vP;
varying vec3 vMirror;
varying vec3 vN;
varying vec2 vWood;
uniform float uReflect;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vMirror = w.xyz;
  vP = w.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  if (uReflect > 0.5) { vP.y = -vP.y; vN.y = -vN.y; }
  vWood = aWood;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`,ea=`
${c}
${W}
uniform float uReflect;
uniform float uPlane;
varying vec3 vP;
varying vec3 vMirror;
varying vec3 vN;
varying vec2 vWood;
void main() {
  vec3 p = vP;
  if (uReflect > 0.5 && p.y < uPlane - 0.05) discard;
  vec3 n = normalize(vN);
  vec3 v = normalize(cameraPosition - (uReflect > 0.5 ? vMirror : vP));
  float px = max(length(fwidth(vWood.y)), 0.02);
  float rust = noiseAt(vec2(vWood.y * 0.07, p.y * 0.07), px * 0.07);
  float wood = smoothstep(0.25, 0.5, vWood.x + (noiseAt(vec2(vWood.y * 0.21, p.y * 0.21), px * 0.21) - 0.5) * 0.3);
  vec3 iron = mix(vec3(0.07, 0.068, 0.066), vec3(0.11, 0.07, 0.045), smoothstep(0.4, 0.75, rust));
  vec3 bark = mix(vec3(0.1, 0.08, 0.06), vec3(0.15, 0.12, 0.085), noiseAt(vec2(vWood.y * 0.5, p.y * 0.12), px * 0.5));
  vec3 albedo = mix(iron, bark, wood);
  float seen = starSeen(p + n * 1.5);
  vec3 to = normalize(uStar.xyz - p);
  vec3 star = starOn(p, n, seen);
  vec3 lit = star + skyIn(p) * (0.5 + 0.4 * n.y) + uGround * (0.5 - 0.4 * n.y);
  vec3 col = albedo * (lit * underBody(p, n) + lampOn(p, n));
  // Iron where it is bare keeps a dull shine.
  col += (1.0 - wood) * (1.0 - smoothstep(0.4, 0.75, rust)) * star * 0.12 * pow(max(dot(n, normalize(v + to)), 0.0), 18.0);
  gl_FragColor = vec4(hazeTo(col, cameraPosition, uReflect > 0.5 ? vMirror : vP), 1.0);
}
`,ta=`
varying vec3 vP;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vP = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`,na=`
uniform vec3 uStarCol;
uniform vec4 uStar;
varying vec3 vP;
void main() {
  gl_FragColor = vec4(uStarCol / (3.14159 * uStar.w * uStar.w) * 0.02, 1.0);
}
`,ra=`
uniform vec4 uStar;
varying vec2 vUv;
void main() {
  vUv = uv * 2.0 - 1.0;
  vec4 c = viewMatrix * modelMatrix * vec4(uStar.xyz, 1.0);
  c.xy += position.xy * uStar.w * 14.0;
  gl_Position = projectionMatrix * c;
}
`,ia=`
uniform vec3 uStarCol;
uniform vec4 uStar;
varying vec2 vUv;
void main() {
  float r = length(vUv) * 14.0;
  float glow = 0.25 / (r * r + 1.0) + 0.01 * exp(-r * 0.5);
  gl_FragColor = vec4(uStarCol / (3.14159 * uStar.w * uStar.w) * 0.01 * glow * (1.0 - smoothstep(0.6, 1.0, length(vUv))), 0.0);
}
`;function aa(e,t,n){let{info:r}=n,i={...e,...t},a=new u({uniforms:i,vertexShader:di,fragmentShader:ea}),o=new E,[s,c,l]=r.star.at,d=new Map;r.rings.forEach((e,t)=>{let n=e.id===`horizon`?r.great.map(e=>e.angle):e.id===`inner`?[.7,2.9,4.6]:[Math.PI*.18,Math.PI*.82,Math.PI*1.27,Math.PI*1.73],i=new p(ui(e,n,t*1.7),a);i.quaternion.copy(new ie().setFromUnitVectors(new A(0,1,0),new A(...e.normal).normalize())),i.position.set(s,c,l),o.add(i),d.set(e.id,i)});let f=new p(new oe(1,3),a);f.scale.set(46,30,46),f.position.set(s,c-700,l),o.add(f);let m=new E,h=new p(new oe(r.star.radius,4),new u({uniforms:i,vertexShader:ta,fragmentShader:na}));h.position.set(s,c,l);let g=new p(new ee(2,2),new u({uniforms:i,vertexShader:ra,fragmentShader:ia,...ei}));return g.frustumCulled=!1,g.renderOrder=3,m.add(h),o.add(m,g),{group:o,rings:d,star:m}}var G=16,oa=2048,sa=5,K=class{half;depth;floor;low=[];high=[];box=new at;turned=new at;ranges;constructor(e,t,n,r,i=-1/0){this.half=e,this.depth=t,this.floor=i;let a=1<<t,o=2*e/a,s=new Float32Array(a*a),c=new Float32Array(a*a);for(let t=0;t<a;t++)for(let i=0;i<a;i++){let l=1/0,u=-1/0;for(let r=0;r<=2;r++)for(let a=0;a<=2;a++){let s=n(-e+(i+a/2)*o,-e+(t+r/2)*o);l=Math.min(l,s),u=Math.max(u,s)}s[t*a+i]=l-r,c[t*a+i]=u+r}this.low[t]=s,this.high[t]=c;for(let e=t-1;e>=0;e--){let t=1<<e,n=[this.low[e+1],this.high[e+1]],r=new Float32Array(t*t),i=new Float32Array(t*t);for(let e=0;e<t;e++)for(let a=0;a<t;a++){let o=[2*e*2*t+2*a,2*e*2*t+2*a+1,(2*e+1)*2*t+2*a,(2*e+1)*2*t+2*a+1];r[e*t+a]=Math.min(...o.map(e=>n[0][e])),i[e*t+a]=Math.max(...o.map(e=>n[1][e]))}this.low[e]=r,this.high[e]=i}this.ranges=Array.from({length:t+1},(e,t)=>sa*o*2**t)}select(e,t,n,r){let i=0,a=(o,s,c)=>{if(i>=oa)return;let l=1<<o,u=2*this.half/l,d=-this.half+s*u,f=-this.half+c*u,p=this.low[o][c*l+s],m=this.high[o][c*l+s];if(m<this.floor||(this.box.min.set(d,p,f),this.box.max.set(d+u,m,f+u),!t.intersectsBox(this.box)&&(!n||(this.turned.min.set(d,-m,f),this.turned.max.set(d+u,-p,f+u),!t.intersectsBox(this.turned)))))return;let h=this.depth-o;if(h>0&&this.box.distanceToPoint(e)<this.ranges[h-1])for(let[e,t]of[[0,0],[1,0],[0,1],[1,1]])a(o+1,2*s+e,2*c+t);else r.set([d,f,u,h],i*4),i++};return a(0,0,0),i}};function ca(){let e=new ce,t=new Float32Array(867);for(let e=0;e<17;e++)for(let n=0;n<17;n++)t.set([n/G,0,e/G],(e*17+n)*3);let n=[];for(let e=0;e<G;e++)for(let t=0;t<G;t++){let r=e*17+t;n.push(r,r+17,r+1,r+1,r+17,r+17+1)}e.setAttribute(`position`,new g(t,3)),e.setIndex(n);let r=new d(new Float32Array(oa*4),4);return r.setUsage(ae),e.setAttribute(`aNode`,r),e.instanceCount=0,e}var la=`
attribute vec4 aNode;
uniform vec2 uMorph[12];
varying vec3 vP;
varying vec3 vMirror;
void main() {
  vec2 grid = position.xz * ${G}.0;
  vec2 xz = aNode.xy + position.xz * aNode.z;
  vec2 m = uMorph[int(aNode.w)];
  float k = clamp((distance(cameraPosition, vec3(xz.x, heightAt(xz), xz.y)) - m.x) / (m.y - m.x), 0.0, 1.0);
  xz -= fract(grid * 0.5) * 2.0 * k * aNode.z / ${G}.0;
  vec3 p = vec3(xz.x, heightAt(xz), xz.y);
  vec4 w = modelMatrix * vec4(p, 1.0);
  vP = p;
  vMirror = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`,q=`
uniform float uReflect;
uniform float uPlane;
varying vec3 vP;
varying vec3 vMirror;
vec3 eyeWay() { return normalize((uReflect > 0.5 ? vMirror : vP) - cameraPosition); }
vec3 throughAir(vec3 col) {
  if (uReflect < 0.5) return hazeTo(col, cameraPosition, vP);
  float s = (cameraPosition.y - uPlane) / max(cameraPosition.y - vMirror.y, 1e-3);
  return hazeTo(col, cameraPosition + (vMirror - cameraPosition) * s, vP);
}
/** Clumps of leaves, or stones, about \`size\` metres across: how far into one, its middle, and a number of its own. */
vec4 clumps(vec2 xz, float size) {
  vec2 g = xz / size;
  vec2 i = floor(g);
  float best = 9.0;
  vec2 mid = vec2(0.0);
  float own = 0.0;
  for (int y = -1; y <= 1; y++)
    for (int x = -1; x <= 1; x++) {
      vec2 c = i + vec2(x, y);
      vec2 h = hash22(c);
      vec2 at = c + 0.15 + 0.7 * h;
      float d = length(g - at) * (0.8 + 0.4 * h.y);
      if (d < best) { best = d; mid = at; own = hash12(c + 3.7); }
    }
  return vec4(best, mid * size, own);
}
`,ua=`
float earthAt(vec2 xz) {
  float out1 = max(abs(xz.x), abs(xz.y));
  float h = textureLod(uFar, xz / (2.0 * uLands.z) + 0.5, 0.0).r;
  if (out1 < uLands.y) h = mix(textureLod(uMiddle, xz / (2.0 * uLands.y) + 0.5, 0.0).r, h, smoothstep(uLands.y - 400.0, uLands.y - 100.0, out1));
  if (out1 < uLands.x) h = mix(textureLod(uEarth, xz / (2.0 * uLands.x) + 0.5, 0.0).r, h, smoothstep(uLands.x - 200.0, uLands.x - 40.0, out1));
  // Banks heave a little; walls break into crags.
  float n1 = textureLod(uNoise2, xz * (0.125 / 23.0), 0.0).r, n2 = textureLod(uNoise2, xz * (0.125 / 6.1), 0.0).r;
  float crag = smoothstep(15.0, 120.0, h);
  return h + (n1 - 0.5) * mix(1.1, 26.0, crag) + (n2 - 0.5) * mix(0.35, 6.0, crag) + 0.25 * smoothstep(-0.5, 0.6, h);
}
`,da=`
uniform sampler2D uEarth;
uniform sampler2D uMiddle;
uniform sampler2D uFar;
uniform vec3 uLands;
uniform sampler2D uNoise2;
${ua}
float heightAt(vec2 xz) { return earthAt(xz); }
`,eo=`
${c}
${W}
${q}
${ua}
void main() {
  vec3 p = vP;
  if (uReflect > 0.5 && p.y < uPlane - 0.05) discard;
  float px = max(length(fwidth(p.xz)), 0.05);
  float e = max(px, 0.6);
  vec3 n = normalize(vec3(earthAt(p.xz - vec2(e, 0.0)) - earthAt(p.xz + vec2(e, 0.0)), 2.0 * e, earthAt(p.xz - vec2(0.0, e)) - earthAt(p.xz + vec2(0.0, e))));
  float r = length(p.xz);
  float steep = 1.0 - smoothstep(0.55, 0.85, n.y);
  // Silt where the mere has lain, wet at its edge; leaf litter and moss above it, and nothing at all on the floor under the star.
  vec4 c = clumps(p.xz, 2.6);
  float litter = noiseAt(p.xz * 0.21, px * 0.21);
  float moss = smoothstep(0.45, 0.7, noiseAt(p.xz * 0.031, px * 0.031) * 0.7 + litter * 0.3);
  vec3 albedo = mix(vec3(0.085, 0.066, 0.048), vec3(0.11, 0.082, 0.05), litter);
  albedo = mix(albedo, vec3(0.06, 0.075, 0.04), moss * 0.7);
  albedo = mix(albedo, vec3(0.2, 0.185, 0.165) * (0.85 + 0.3 * litter), 1.0 - smoothstep(170.0, 290.0, r));
  float wet = 1.0 - smoothstep(0.05, 0.9, p.y);
  albedo = mix(albedo, vec3(0.05, 0.045, 0.038), wet * 0.8);
  vec3 rock = mix(vec3(0.12, 0.115, 0.1), vec3(0.17, 0.16, 0.14), noiseAt(p.xz * 0.05 + p.y * 0.02, px * 0.05)) * (0.75 + 0.5 * c.w);
  albedo = mix(albedo, rock, steep * smoothstep(8.0, 30.0, p.y));
  // Beyond the crater, ordinary woods, dark at dusk.
  float beyond = smoothstep(uCup.w + 700.0, uCup.w + 900.0, r);
  vec4 woods = clumps(p.xz, 9.0);
  albedo = mix(albedo, vec3(0.035, 0.05, 0.03) * (0.6 + 0.8 * woods.w) * (1.15 - 0.6 * woods.x), beyond * (1.0 - steep * 0.6));

  float seen = starSeen(p + n * 0.5);
  vec3 lit = starOn(p, n, seen) + skyIn(p) * (0.55 + 0.45 * n.y) + uGround * (0.5 - 0.5 * n.y);
  lit = lit * underBody(p, n) + lampOn(p, n);
  vec3 col = albedo * lit;
  // Wet silt gives back a little of what lights it.
  vec3 v = -eyeWay();
  vec3 to = normalize(uStar.xyz - p);
  col += wet * 0.05 * starOn(p, n, seen) * pow(max(dot(n, normalize(v + to)), 0.0), 40.0);
  gl_FragColor = vec4(throughAir(col), 1.0);
}
`,to=`
uniform sampler2D uCrowns;
uniform vec4 uHalves;
uniform sampler2D uNoise2;
float leavesUp(vec2 xz) {
  return (textureLod(uNoise2, xz * (0.125 / 41.0), 0.0).r - 0.5) * 16.0 + (textureLod(uNoise2, xz * (0.125 / 11.0), 0.0).r - 0.5) * 5.0;
}
float heightAt(vec2 xz) { return textureLod(uCrowns, xz / (2.0 * uHalves.x) + 0.5, 0.0).r + leavesUp(xz); }
`,no=`
uniform sampler2D uCrowns;
uniform vec4 uHalves;
uniform sampler2D uNoise2;
float leavesDown(vec2 xz) {
  return (textureLod(uNoise2, xz * (0.125 / 33.0), 0.0).r - 0.5) * 22.0 + (textureLod(uNoise2, xz * (0.125 / 8.3), 0.0).r - 0.5) * 6.0;
}
float heightAt(vec2 xz) { return textureLod(uCrowns, xz / (2.0 * uHalves.x) + 0.5, 0.0).g + leavesDown(xz); }
`,ro=`
vec3 leafColour(vec2 xz, float own) {
  float hue = noise2(xz * 0.0021) * 0.6 + noise2(xz * 0.013) * 0.4;
  vec3 c = mix(vec3(0.075, 0.1, 0.05), vec3(0.12, 0.13, 0.072), smoothstep(0.3, 0.7, hue));
  c = mix(c, vec3(0.15, 0.11, 0.055), smoothstep(0.62, 0.9, hue) * 0.7);
  return c * (0.7 + 0.6 * own);
}
`,io=`
${c}
${W}
${q}
${ro}
const vec3 DUSK = vec3(0.16, 0.1, 0.08);
const vec3 DUSK_WAY = normalize(vec3(-0.17, 0.35, -0.98));
float leavesUp(vec2 xz) { return (textureLod(uNoise2, xz * (0.125 / 41.0), 0.0).r - 0.5) * 16.0 + (textureLod(uNoise2, xz * (0.125 / 11.0), 0.0).r - 0.5) * 5.0; }
float topAt(vec2 xz) { return roofAt(xz).x + leavesUp(xz); }
void main() {
  vec3 p = vP;
  vec2 roof = roofAt(p.xz);
  if (roof.x < 60.0 || riftAt(p.xz) < 0.0 || length(p.xz) < uOpen) discard;
  float px = max(length(fwidth(p.xz)), 0.05);
  float e = max(px, 1.0);
  vec3 n = normalize(vec3(topAt(p.xz - vec2(e, 0.0)) - topAt(p.xz + vec2(e, 0.0)), 2.0 * e, topAt(p.xz - vec2(0.0, e)) - topAt(p.xz + vec2(0.0, e))));
  // Clumps a few metres across, and sprays of leaves on them, each bulging toward the light.
  vec4 big = clumps(p.xz, 7.0);
  vec4 small = clumps(p.xz + big.w * 13.0, 1.9);
  float nearBig = 1.0 - smoothstep(0.6, 2.5, px), nearSmall = 1.0 - smoothstep(0.15, 0.7, px);
  vec2 tilt = (p.xz - big.yz) / 7.0 * 1.6 * nearBig + (p.xz - small.yz) / 1.9 * 1.1 * nearSmall;
  vec3 nl = normalize(n + vec3(tilt.x, 0.0, tilt.y));
  float hollow = mix(1.0, smoothstep(1.05, 0.35, big.x), nearBig * 0.8) * mix(1.0, smoothstep(1.1, 0.4, small.x), nearSmall * 0.5);
  vec4 light = texture(uRoofLight, roofUv(p.xz));
  vec3 albedo = leafColour(p.xz, mix(0.5, big.w, nearBig));
  vec3 v = -eyeWay();
  vec3 to = normalize(uStar.xyz - p);
  vec3 star = starOn(p, nl, light.r);
  // The dusk: cool from overhead, warm and low from where the sun went down.
  vec3 sky = uSky * light.g * (0.4 + 0.45 * nl.y) + DUSK * light.g * max(dot(nl, DUSK_WAY) + 0.25, 0.0);
  // Leaves seen against the star let some of it through; their wax gives some back toward the eye.
  vec3 through = uStarCol * light.r / max(dot(uStar.xyz - p, uStar.xyz - p), 1.0) * vec3(0.5, 0.75, 0.2) * pow(max(dot(-v, to), 0.0), 3.0) * 0.25;
  vec3 col = albedo * (star + sky) * hollow + albedo * through;
  col += star * 0.06 * pow(max(dot(nl, normalize(v + to)), 0.0), 24.0) * hollow;
  col += uSky * light.g * 0.02 * pow(1.0 - max(dot(nl, v), 0.0), 4.0);
  gl_FragColor = vec4(throughAir(col), 1.0);
}
`,ao=`
${c}
${W}
${q}
${ro}
float leavesDown(vec2 xz) { return (textureLod(uNoise2, xz * (0.125 / 33.0), 0.0).r - 0.5) * 22.0 + (textureLod(uNoise2, xz * (0.125 / 8.3), 0.0).r - 0.5) * 6.0; }
float underAt(vec2 xz) { return roofAt(xz).y + leavesDown(xz); }
void main() {
  vec3 p = vP;
  if (uReflect > 0.5 && p.y < uPlane - 0.05) discard;
  vec2 roof = roofAt(p.xz);
  if (roof.x < 60.0 || riftAt(p.xz) < 0.0 || length(p.xz) < uOpen) discard;
  float px = max(length(fwidth(p.xz)), 0.05);
  float e = max(px, 1.0);
  vec3 n = -normalize(vec3(underAt(p.xz + vec2(e, 0.0)) - underAt(p.xz - vec2(e, 0.0)), 2.0 * e, underAt(p.xz + vec2(0.0, e)) - underAt(p.xz - vec2(0.0, e))));
  vec4 big = clumps(p.xz, 5.5);
  float nearBig = 1.0 - smoothstep(0.5, 2.2, px);
  vec2 tilt = (p.xz - big.yz) / 5.5 * 1.4 * nearBig;
  vec3 nl = normalize(n + vec3(tilt.x, 0.0, tilt.y));
  float hollow = mix(1.0, smoothstep(1.05, 0.3, big.x), nearBig * 0.85);
  vec3 albedo = leafColour(p.xz, mix(0.5, big.w, nearBig)) * 0.8;
  // Where the roof is thin, at a rift's lips, the dusk shines through the leaves.
  float thick = roof.x - roof.y;
  float thin = exp(-thick / 26.0) + 0.35 * exp(-max(riftAt(p.xz), 0.0) / 18.0);
  vec3 lit = uGround * (0.6 - 0.4 * nl.y) + skyIn(p) * 0.25;
  vec3 col = albedo * lit * hollow + uSky * vec3(0.32, 0.55, 0.16) * thin * 0.5 * (0.6 + 0.4 * big.w);
  // Under the star, the gaps in the woven floor: their walls lit, and the star itself where one looks straight up one.
  if (length(p.xz - uStar.xz) < uCup.z) {
    float gap = gapAt(onWoven(p));
    vec3 to = uStar.xyz - p;
    float d2 = dot(to, to);
    vec3 way = to * inversesqrt(d2);
    float edge = smoothstep(0.8, -1.2, gap);
    // Down a gap one sees its walls of leaves lit gold from above, the more so the nearer one looks along it to the star.
    float along = max(dot(eyeWay(), way), 0.0);
    vec3 walls = uStarCol / d2 * vec3(0.55, 0.62, 0.3) * (0.004 + 0.03 * pow(along, 40.0)) * (0.5 + noise2(p.xz * 0.11));
    float straight = pow(along, 900.0);
    col = mix(col, walls + uStarCol / d2 * straight * 2.0, edge);
    // Leaves at a gap's lip catch a little of what comes through it.
    col += albedo * uStarCol / d2 * 0.012 * smoothstep(5.0, 0.0, gap);
  }
  gl_FragColor = vec4(throughAir(col), 1.0);
}
`,oo=new nt,so=new te;function J(e,t){let n=ca();t.uniforms.uMorph={value:Array.from({length:12},(t,n)=>new tt(.8,.97).multiplyScalar(e.ranges[Math.min(n,e.depth)]))};let r=new p(n,t);r.frustumCulled=!1;let i=n.getAttribute(`aNode`);return{mesh:r,select(t,r){so.multiplyMatrices(t.projectionMatrix,t.matrixWorldInverse),oo.setFromProjectionMatrix(so,t.coordinateSystem,t.reversedDepth),n.instanceCount=e.select(t.position,oo,r,i.array),i.needsUpdate=!0,i.clearUpdateRanges(),i.addUpdateRange(0,n.instanceCount*4)}}}function co(e,t,n){let r={...e,...t},i=(e,t,n=0)=>new u({uniforms:r,vertexShader:e+la,fragmentShader:t,side:n}),a=n.info.grids.roof.half,o=new K(n.info.grids.far.half,10,(e,t)=>tn(n,e,t),30),s=new K(a,7,(e,t)=>n.top.at(e,t),16,60),c=new K(a,7,(e,t)=>n.under.at(e,t),18,60);return{earth:J(o,i(da,eo)),top:J(s,i(to,io)),under:J(c,i(no,ao,1))}}var Y=Math.PI*2;function lo(e,t,n){return Math.sin(t*1.7+e*.37)*.5+Math.sin(t*3.1-n*.9+e*1.3)*.3+Math.sin(n*2.3+t*.6+e*2.1)*.2}function uo(e,t){let n=Math.max(t,0)/e.fork;return[e.at[0]+e.lean[0]*n*n,e.at[1]+e.lean[1]*n*n]}function es(e,t,n){let r=Math.max(t,0),i=e.radius*(1+.55*Math.exp(-r/45))*(1-.18*Math.min(r/e.fork,1.2));e.buttresses.forEach((t,a)=>{let o=e.radius*(1.1+.6*(e.seed>>a&1))*Math.exp(-r/(70+a%3*25)),s=t+.07*Math.sin(r/37+a),c=Math.atan2(Math.sin(n-s),Math.cos(n-s)),l=13/(e.radius+o*.6);i+=o*Math.exp(-(c*c)/(l*l))});let a=n+e.twist*Y*(r/e.fork);return i+=4.5*(Math.abs(Math.sin(a*11+lo(e.seed,a*3,r/50)))**.6-.6)}function ts(e,t,n){let r=Math.ceil((e.fork+90)/n)+1,i=new Float32Array(r*(t+1)*3),a=new Float32Array(r*(t+1)*2);for(let o=0;o<r;o++){let r=-10+o*n,[s,c]=uo(e,r),l=Math.max(r-e.fork,0);for(let n=0;n<=t;n++){let u=n/t*Y,d=es(e,r,u)*(1-.5*Math.min(l/90,1)),f=o*(t+1)+n;i.set([s+Math.cos(u)*d,r,c+Math.sin(u)*d],f*3),a.set([(u+e.twist*Y*(Math.max(r,0)/e.fork))*e.radius,r],f*2)}}return X(i,a,r,t)}function ns(e,t,n,r,i){let a=t=>{let n=t*(e.length-1),r=Math.min(Math.floor(n),e.length-2),i=n-r,a=e[r],o=e[r+1];return new A(a[0]+(o[0]-a[0])*i,a[1]+(o[1]-a[1])*i,a[2]+(o[2]-a[2])*i)},o=new Float32Array((r+1)*(n+1)*3),s=new Float32Array((r+1)*(n+1)*2),c=0,l=new A(1,0,0);for(let e=0;e<=r;e++){let u=e/r,d=a(u),f=a(Math.min(u+.01,1)).sub(a(Math.max(u-.01,0))).normalize();l=l.sub(f.clone().multiplyScalar(l.dot(f))).normalize();let p=new A().crossVectors(f,l),m=t[0]+(t[1]-t[0])*u**.8;e>0&&(c+=d.distanceTo(a((e-1)/r)));for(let t=0;t<=n;t++){let r=t/n*Y,a=m*(1+.08*lo(i,r*2,u*9)),f=e*(n+1)+t;o.set([d.x+(l.x*Math.cos(r)+p.x*Math.sin(r))*a,d.y+(l.y*Math.cos(r)+p.y*Math.sin(r))*a,d.z+(l.z*Math.cos(r)+p.z*Math.sin(r))*a],f*3),s.set([r*m,c],f*2)}}return X(o,s,r+1,n)}function X(e,t,n,r){let i=[];for(let e=0;e<n-1;e++)for(let t=0;t<r;t++){let n=e*(r+1)+t,a=n+r+1;i.push(n,a,n+1,n+1,a,a+1)}let a=new h;return a.setAttribute(`position`,new g(e,3)),a.setAttribute(`aBark`,new g(t,2)),a.setIndex(i),a.computeVertexNormals(),a.computeBoundingSphere(),a}function Z(e,t){let n=new Float32Array(t*(e+1)*3),r=new Float32Array(t*(e+1)*2);for(let i=0;i<t;i++){let a=(i/(t-1))**1.6;for(let t=0;t<=e;t++){let o=t/e*Y,s=(1+.7*Math.exp(-a/.04))*(1-.25*a);for(let e=0;e<5;e++){let t=Math.atan2(Math.sin(o-e*1.31),Math.cos(o-e*1.31));s+=2.2*Math.exp(-a/(.03+.012*e))*Math.exp(-(t*t)/.02)}s+=.06*(Math.abs(Math.sin(o*9+a*30))-.5);let c=i*(e+1)+t;n.set([Math.cos(o)*s,a-.01,Math.sin(o)*s],c*3),r.set([o,a],c*2)}}return X(n,r,t,e)}var rs=`
attribute vec2 aBark;
varying vec3 vP;
varying vec3 vMirror;
varying vec3 vN;
varying vec2 vBark;
uniform float uReflect;
void main() {
  mat4 m = modelMatrix;
  vec2 bark = aBark;
#ifdef USE_INSTANCING
  m = m * instanceMatrix;
  // Round in metres, and height in metres, for a trunk stretched to its size.
  bark = vec2(aBark.x * length(instanceMatrix[0].xyz), aBark.y * length(instanceMatrix[1].xyz));
#endif
  vec4 w = m * vec4(position, 1.0);
  vMirror = w.xyz;
  vP = w.xyz;
  vN = normalize(mat3(m) * normal);
  if (uReflect > 0.5) { vP.y = -vP.y; vN.y = -vN.y; }
  vBark = bark;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`,is=`
${c}
${W}
uniform float uReflect;
uniform float uPlane;
varying vec3 vP;
varying vec3 vMirror;
varying vec3 vN;
varying vec2 vBark;
vec3 throughAir(vec3 col) {
  if (uReflect < 0.5) return hazeTo(col, cameraPosition, vP);
  float s = (cameraPosition.y - uPlane) / max(cameraPosition.y - vMirror.y, 1e-3);
  return hazeTo(col, cameraPosition + (vMirror - cameraPosition) * s, vP);
}
/** Across the ridges: 0 at the bottom of a furrow, 1 on a ridge's crest; and which ridge. */
vec2 ridges(vec2 q, float size, float px) {
  float warp = (noiseAt(vec2(q.x * 0.5, q.y * 0.04) / size, px * 0.5 / size) - 0.5) * 0.8 + (noiseAt(q * vec2(0.05, 0.006), px * 0.05) - 0.5) * 0.9;
  float u = q.x / size + warp;
  float i = floor(u);
  float w = 0.55 + 0.35 * hash12(vec2(i, floor(q.y / (size * 9.0) + hash12(vec2(i, 2.0)))));
  float t = abs(fract(u) - 0.5) * 2.0;
  return vec2(smoothstep(w, w * 0.25, t), i);
}
void main() {
  vec3 p = vP;
  if (uReflect > 0.5 && p.y < uPlane - 0.05) discard;
  vec3 n = normalize(vN);
  float px = max(length(fwidth(vBark)), 0.02);
  vec2 big = ridges(vBark, 7.0, px);
  vec2 small = ridges(vBark + vec2(big.y * 3.1, 0.0), 1.6, px);
  float fine = 1.0 - smoothstep(0.4, 1.5, px);
  float crest = mix(big.x, big.x * (0.55 + 0.45 * small.x), fine);
  float fibre = noiseAt(vBark * vec2(1.3, 0.07), px * 1.3);
  // The crests stand out from the furrows, which turns the face aside across them.
  vec3 side = normalize(cross(n, vec3(0.0, 1.0, 0.0)) + 1e-4);
  float slope = (dFdx(crest) * dFdx(vBark.x) + dFdy(crest) * dFdy(vBark.x)) / max(dFdx(vBark.x) * dFdx(vBark.x) + dFdy(vBark.x) * dFdy(vBark.x), 1e-4);
  n = normalize(n - side * clamp(slope * 2.0, -1.5, 1.5) * (1.0 - smoothstep(1.0, 4.0, px)));
  vec3 albedo = mix(vec3(0.16, 0.12, 0.09), vec3(0.2, 0.17, 0.14), fibre);
  albedo = mix(albedo, vec3(0.19, 0.19, 0.16), smoothstep(0.6, 0.8, noiseAt(vBark * vec2(0.05, 0.02), px * 0.05)) * 0.55);
  albedo = mix(vec3(0.05, 0.03, 0.022), albedo, 0.25 + 0.75 * crest);
  float moss = smoothstep(0.25, 0.75, n.y) * smoothstep(0.3, 0.6, noiseAt(vBark * 0.05, px * 0.05)) + 0.5 * smoothstep(0.62, 0.8, noiseAt(vBark * vec2(0.03, 0.008), px * 0.03)) * (1.0 - crest);
  albedo = mix(albedo, vec3(0.06, 0.075, 0.035), clamp(moss, 0.0, 1.0));
  // Where the mere has stood, and where it stands.
  albedo *= mix(0.4, 1.0, smoothstep(0.5, 6.0, p.y));
  float seen = starSeen(p + n * 1.0);
  vec3 lit = starOn(p, n, seen) + skyIn(p) * (0.55 + 0.3 * n.y) + uGround * (0.55 - 0.45 * n.y);
  lit = lit * underBody(p, n) + lampOn(p, n);
  vec3 col = albedo * lit * (0.35 + 0.65 * crest);
  // A broken line of pale lichen follows the old high water mark up the ribs.
  float tide = p.y - 4.0 - big.y * 1.7 - fibre * 0.8;
  float bloom = (1.0 - smoothstep(0.15, 1.7, abs(tide))) * smoothstep(0.48, 0.8, fibre);
  col += vec3(0.17, 0.22, 0.065) * bloom * crest;
  gl_FragColor = vec4(throughAir(col), 1.0);
}
`,as=1300,os=650;function ss(e,t,n){let r=new u({uniforms:{...e,...t},vertexShader:rs,fragmentShader:is}),i=n.info.great.map(e=>({near:new p(ts(e,96,9),r),far:new p(ts(e,32,26),r),at:new A(e.at[0],400,e.at[1])})),o=new p(a(n.info.great.flatMap(e=>e.boughs.map((t,n)=>ns(t.points,t.radius,16,22,e.seed+n)))),r),s=n.info.lesser.length,c=new et(Z(32,22),r,s),l=new et(Z(10,7),r,s);for(let e of[c,l])e.instanceMatrix.setUsage(ae),e.frustumCulled=!1;let d=n.info.lesser.map(e=>new te().makeRotationY(e.seed%7).scale(new A(e.radius,e.top+10,e.radius)).setPosition(e.at[0],0,e.at[1])),f=n.info.lesser.map(e=>new A(e.at[0],300,e.at[1]));return{great:i,boughs:o,lesserNear:c,lesserFar:l,update(e){for(let t of i){let n=t.at.distanceTo(e.position)<as;t.near.visible=n,t.far.visible=!n}let t=0,n=0;f.forEach((r,i)=>{r.distanceTo(e.position)<os?c.setMatrixAt(t++,d[i]):l.setMatrixAt(n++,d[i])}),c.count=t,l.count=n,c.instanceMatrix.needsUpdate=!0,l.instanceMatrix.needsUpdate=!0}}}var Q=1900,cs=97,$=(e,t,n)=>e+(t-e)*n,ls=(e,t,n)=>({k:$(e.k,t.k,n),height:$(e.height,t.height,n),glow:[$(e.glow[0],t.glow[0],n),$(e.glow[1],t.glow[1],n),$(e.glow[2],t.glow[2],n)],ambient:[$(e.ambient[0],t.ambient[0],n),$(e.ambient[1],t.ambient[1],n),$(e.ambient[2],t.ambient[2],n)],shelter:[$(e.shelter[0],t.shelter[0],n),$(e.shelter[1],t.shelter[1],n),$(e.shelter[2],t.shelter[2],n),$(e.shelter[3],t.shelter[3],n)],veil:$(e.veil,t.veil,n),veilGlow:[$(e.veilGlow[0],t.veilGlow[0],n),$(e.veilGlow[1],t.veilGlow[1],n),$(e.veilGlow[2],t.veilGlow[2],n)]}),us=class e{land;voyager;group;garden;air;surfaces;trees;machine;scenery;constructor(e,t,n,r,i,a,o,s){this.land=e,this.voyager=t,this.group=n,this.garden=r,this.air=i,this.surfaces=a,this.trees=o,this.machine=s,this.scenery={group:n,shell:[s.group,...o.great.map(e=>e.far)],bounds:new se(new A(0,700,0),9e3),basin:[0,1e9,0,26],mirrorBelow:Q,mirrors:e=>void(a.top.mesh.visible=!e)}}static async load(t){let[r,i]=await Promise.all([rn(),s.load(t)]),a=ii(r),o=new E,c=co(t,a,r),l=ss(t,a,r),u=aa(t,a,r),d=ci(t,a,r);o.add(c.earth.mesh,c.under.mesh,c.top.mesh);for(let e of l.great)o.add(e.near,e.far);return o.add(l.boughs,l.lesserNear,l.lesserFar,u.group,d.mesh),o.add(i.object,n(t)),new e(r,i,o,a,t,c,l,u)}update(e,t){let{land:n,garden:r}=this,i=t.position,[a,o,s]=n.info.star.at,c=n.info.star.sway,l=e.time/cs*Math.PI*2;r.uStar.value.set(a+Math.cos(l)*c,o+Math.sin(l*2)*c*.15,s+Math.sin(l)*c*.7,n.info.star.radius),this.machine.star.position.set(r.uStar.value.x-a,r.uStar.value.y-o,r.uStar.value.z-s),r.uOpen.value=e.open;let u=n.top.at(i.x,i.z),d=n.under.at(i.x,i.z),f=u>60&&Math.hypot(i.x,i.z)<n.info.wall.foot+200?1-Math.min(Math.max((i.y-d+30)/(u-d+60),0),1):0,p=f>0&&i.y<Q;this.scenery.mirrorBelow=p?Q:-1/0;for(let e of Object.values(this.surfaces))e.select(t,p);this.trees.update(t);let m=ls(ut,dt,f),h=this.air;h.uB0.value.setScalar(m.k),h.uH0.value=m.height;let g=f*e.open;h.uGlow0.value.setRGB(m.glow[0]+g*.064,m.glow[1]+g*.033,m.glow[2]),h.uAmb.value.setRGB(...m.ambient),h.uShelter.value.fromArray(m.shelter),h.uB1.value.setScalar(m.veil),h.uGlow1.value.setRGB(...m.veilGlow);let _=e.voyager,v=r.uStar.value,y=new A(v.x-_.x,v.y-_.y,v.z-_.z),b=Math.max(y.lengthSq(),1),x=ai(n,e.open,_.x,_.y,_.z);h.uSunDir.value.copy(y.normalize());let S=r.uStarCol.value;h.uSunCol.value.setRGB(S.x*x/b,S.y*x/b,S.z*x/b);let C=this.voyager.object;C.position.set(_.x,_.y,_.z),C.rotation.set(_.pitch,_.heading,_.bank,`YXZ`),this.voyager.apply(_.pose),this.group.updateMatrixWorld()}},ds=async(n,r,i)=>{let a=new o(n,{...l[r],shaftSteps:0,shadowMap:16}),s=await us.load(a.shared),c=ur(s.land),u=dr(c,i);m(c,u,st);let d=ct(s.scenery.group,c.plan.ears,`#ffda83`),f=lt(V,26,`#ffe7a2`);return f.group.rotation.y=.29,s.scenery.group.add(f.group),a.setWorld(I,s.scenery),{world:c,state:u,pipeline:a,sights:[j(...s.land.info.star.at),...c.plan.ears.map(e=>e.at)],get ready(){return a.ready},save:e=>ue(u,e),draw({camera:r,eye:i,pose:o,dt:c}){let{time:l,scene:p,voyager:m}=u;t(r,i),d(u),f.group.visible=p.open>0,f.group.scale.setScalar(p.open/420),f.update(l,1,!0),s.update({time:l,open:p.open,voyager:{...m.at,...e(m.lie),pose:o}},r),s.voyager.light(n,a.scene),a.render(r,l,c,{x:m.at.x,z:m.at.z,heading:Math.atan2(m.lie.fwd.z,m.lie.fwd.x),onWater:m.body.touching===`water`,halfLength:2.5})}}};export{ds as open};