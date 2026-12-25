import{C as e,S as t,a as n,g as r,h as i,r as a,t as o}from"./model-By88_1S9.js";import{t as s}from"./lanterns-2rqHYy8f.js";import{$ as c,$t as l,At as u,Cn as d,D as f,Et as p,F as m,G as h,Gn as g,It as _,K as v,Mn as y,Mt as b,O as x,On as ee,Pn as S,Pt as C,Qn as w,Qt as T,R as te,Rt as E,St as D,V as ne,Vt as re,at as ie,b as ae,cn as O,dt as k,er as oe,et as A,f as se,ft as j,g as M,h as ce,ht as le,it as ue,jt as de,k as N,lt as et,nr as P,nt as F,pt as tt,rt as nt,sn as rt,tr as I,tt as it,u as at,ut as ot,v as st,x as ct,zn as L,zt as lt}from"./index-CwZC9DKX.js";import{n as ut,r as dt,t as en}from"./relays-CwflWtAJ.js";import{t as tn}from"./flock-BMo4-rEm.js";var nn=Math.PI/180,R={name:`The Verdant Canopy`,hour:`shut`,sun:{azimuth:-100*nn,elevation:-4*nn,color:[0,0,0],size:.01,disc:0,hidden:!0},ambient:[.11,.12,.15],ground:[.004,.005,.003],haze:{extinction:[1/9e3,1/9e3,1/9e3],height:700,albedo:[.55,.6,.52],g:.2,glow:[.002,.0026,.003]},sky:{file:`sky/w3-dusk.jpg`,sunU:.5,below:2,gain:.32,grey:.18,tint:[.9,.98,.95]},water:{absorb:[1.4,1.1,1],scatter:[.018,.095,.08],ripple:.013,wind:.6,gust:140,film:.03,swell:{amplitude:0,length:30,heading:0},rain:0},bake:0,grade:{exposure:1.8,contrast:.2,saturation:1.14,shadows:[.96,1.02,.98],highlights:[1.04,1,.9],bloom:.098,vignette:.22,film:1.2}},z={k:1/9e3,height:700,glow:[.002,.0026,.003],ambient:R.ambient,shelter:[0,0,0,0],veil:0,veilGlow:[0,0,0]},B={k:1/700,height:58,glow:[.018,.052,.046],ambient:[.12,.2,.14],shelter:[.014,.05,.046,.88],veil:1/3e3,veilGlow:[.04,.088,.072]},V={k:1/800,height:66,glow:[.056,.08,.04],ambient:[.2,.25,.14],shelter:[.044,.078,.048,.86],veil:1/3200,veilGlow:[.074,.112,.068]},H={k:1/900,height:70,glow:[.23,.15,.036],ambient:[.32,.32,.15],shelter:[.12,.105,.035,.8],veil:1/4200,veilGlow:[.085,.14,.078]},rn=class{size;values;channels;cell;constructor(e,t,n=1){this.size=e,this.values=t,this.channels=n,this.cell=2*e.half/e.n}at(e,t,n=0){let{n:r}=this.size,i=Math.min(Math.max((e+this.size.half)/this.cell-.5,0),r-1.001),a=Math.min(Math.max((t+this.size.half)/this.cell-.5,0),r-1.001),o=Math.floor(i),s=Math.floor(a),c=i-o,l=a-s,u=this.channels,d=this.values,f=(s*r+o)*u+n,p=d[f]+(d[f+u]-d[f])*c;return p+(d[f+r*u]+(d[f+r*u+u]-d[f+r*u])*c-p)*l}};function an(e,t,n){let r=Math.max(Math.abs(t),Math.abs(n));return r<e.info.grids.ground.half-30?e.ground.at(t,n):r<e.info.grids.middle.half-60?e.middle.at(t,n):e.far.at(t,n)}async function on(e=`/cyberworlds/`){let[t,n]=await Promise.all([fetch(`${e}canopy/land.json`).then(e=>e.json()),fetch(`${e}canopy/land.bin.gz`).then(e=>e.arrayBuffer()).then(sn)]);return cn(t,n)}async function sn(e){let t=new Uint8Array(e);return t[0]!==31||t[1]!==139?t:new Uint8Array(await new Response(new Blob([t]).stream().pipeThrough(new DecompressionStream(`gzip`))).arrayBuffer())}function cn(e,t){let n=e.grids,r=0,i=(e,i)=>{let a=e.n*e.n,o=new Float32Array(a);for(let e=0;e<a;e++)o[e]=(t[r+e]|t[r+a+e]<<8)/65535*n.tall+i;return r+=2*a,new rn(e,o)},a=(e,n)=>{let i=e.n*e.n*2,a=new Float32Array(i);for(let e=0;e<i;e++)a[e]=n(t[r+e],e&1);return r+=i,new rn(e,a,2)},o=i(n.roof,0),s=i(n.roof,0),c=a(n.roof,e=>e/255),l=a(n.rift,(e,t)=>t?e/255:e/255*80-40),u=a(n.nest,(e,t)=>t?e/255:e/255*32-16),d=i(n.ground,n.low),f=i(n.middle,n.low),p=i(n.far,n.low);if(r!==t.length)throw Error(`World II's land file holds ${t.length} bytes; its grids take ${r}.`);return{info:e,top:o,under:s,light:c,rift:l,woven:u,ground:d,middle:f,far:p}}function ln(e){let t=[];for(let{at:[n,r],radius:i,seed:a}of e.info.lesser)if(!(Math.abs(n)>720||r<-490||r>1900))for(let e=0;e<9;e++){let o=a+e*2.4,s=(e,t,a)=>[n+i*e*Math.cos(o+a),i*t,r+i*e*Math.sin(o+a)],c=s(1.85,.58+.25*Math.cos(o),.21),l=s(2.7+.6*Math.sin(o),.15,-.03);t.push({points:[s(.72,2.8+Math.sin(o),0),s(1.35,1.1,.18),c,l,s(3.4,-.35,.04)],radius:[i*.32,i*.047],seed:a+e,root:!0})}for(let e of[[[-513,152,1410],[-287,245,1445],[-87,268,1380],[132,221,1210],[221,146,1150]],[[-310,107,1012],[-191,207,944],[-38,235,913],[64,215,870],[165,120,892]],[[-264,51,726],[-211,131,705],[-123,145,708],[-36,86,767]],[[-476,6,552],[-443,13,491],[-407,9,460],[-357,-7,407]],[[165,12,892],[186,7,783],[231,11,670],[313,-6,602]],[[-310,17,1012],[-353,8,963],[-391,4,930],[-418,-9,860]]]){let n=e[0][1]>30?18:11,r=[e[0]];for(let t=1;t<e.length;t++){let[n,i,a]=e[t-1],[o,s,c]=e[t];for(let e of[.24,.76])r.push([n+(o-n)*e,i+(s-i)*e,a+(c-a)*e])}r.push(e[e.length-1]),t.push({points:r,radius:[n,n*.54],seed:e[0][0],root:!1})}return t}var un=Math.PI*2;function U(e,t,n){return Math.sin(t*1.7+e*.37)*.5+Math.sin(t*3.1-n*.9+e*1.3)*.3+Math.sin(n*2.3+t*.6+e*2.1)*.2}function dn(e,t){let n=Math.max(t,0)/e.fork;return[e.at[0]+e.lean[0]*n*n,e.at[1]+e.lean[1]*n*n]}function er(e,t,n){let r=Math.max(t,0),i=e.radius*(1+.55*Math.exp(-r/45))*(1-.18*Math.min(r/e.fork,1.2)),a=e.buttresses;for(let t=0;t<a.length;t++){let o=tr(e,t,r),s=nr(a[t],t,r),c=Math.atan2(Math.sin(n-s),Math.cos(n-s)),l=13/(e.radius+o*.6);i+=o*Math.exp(-(c*c)/(l*l))}let o=n+e.twist*un*(r/e.fork);return(i+=4.5*(Math.abs(Math.sin(o*11+U(e.seed,o*3,r/50)))**.6-.6))*(1-.5*Math.min(Math.max(t-e.fork,0)/90,1))}var tr=(e,t,n)=>e.radius*(1.1+.6*(e.seed>>t&1))*Math.exp(-n/(70+t%3*25)),nr=(e,t,n)=>e+.07*Math.sin(n/37+t),rr=e=>e.fork+90;function ir(e,t){let n=(1+.7*Math.exp(-e/.04))*(1-.25*e);for(let r=0;r<5;r++){let i=Math.atan2(Math.sin(t-r*1.31),Math.cos(t-r*1.31));n+=2.2*Math.exp(-e/(.03+.012*r))*Math.exp(-(i*i)/.02)}return n}var W=.55,G=(e,t,n,r)=>{let i=Math.sqrt(t*t+n*n+r*r);i>1e-9?(e.x=t/i,e.y=n/i,e.z=r/i):(e.x=0,e.y=1,e.z=0)};function ar(e){let t=(t,n)=>{let r=an(e,t,n);return r-6*(1-A(r/3))};return{at:F(),radius:4e4,is:`ground`,near(e,n){return G(n,(t(e.x-3,e.z)-t(e.x+3,e.z))/6,1,(t(e.x,e.z-3)-t(e.x,e.z+3))/6),(e.y-t(e.x,e.z))*n.y}}}function or(e,t,n,r){let{info:i}=e,a=i.floor.edge+60,[o,s,c]=i.star.at,l=i.grids.nest.base,u=(r,i,u)=>{let d=Math.hypot(r,u),f=Math.min(e.rift.at(r,u,0),d-t,n-d);if(d<a){let t=(s-l)/Math.max(s-i,1);f=Math.min(f,e.woven.at(o+(r-o)*t,c+(u-c)*t,0))}return f};return{at:F(0,1150,0),radius:Math.min(n,3e3)+400,is:r,near(t,n){let r=e.top.at(t.x,t.z);if(r<60)return n.x=0,n.y=1,n.z=0,25;let i=e.under.at(t.x,t.z),a=(t.y-r)*.7,o=(i-t.y)*.7,s=u(t.x,t.y,t.z),c=Math.max(a,o,-s);return c===a?G(n,(e.top.at(t.x-4,t.z)-e.top.at(t.x+4,t.z))/8,1,(e.top.at(t.x,t.z-4)-e.top.at(t.x,t.z+4))/8):c===o?(n.x=0,n.y=-1,n.z=0):G(n,u(t.x-2,t.y,t.z)-u(t.x+2,t.y,t.z),0,u(t.x,t.y,t.z-2)-u(t.x,t.y,t.z+2)),c*W}}}function sr(e){let t=rr(e),[n,r]=dn(e,t/2),i=e.radius*3.4+Math.hypot(...e.lean);return{at:F(n,t/2-5,r),radius:Math.hypot(t/2+6,i),is:`trunk`,near(n,r){let i=te(n.y,-10,t),a=Math.max(i,0)/e.fork,o=e.at[0]+e.lean[0]*a*a,s=e.at[1]+e.lean[1]*a*a,c=n.x-o,l=n.z-s,u=Math.hypot(c,l)||1e-6,d=(u-er(e,i,Math.atan2(l,c)))*W,f=n.y-t,p=-10-n.y,m=Math.max(d,f,p);return m===d?(r.x=c/u,r.y=0,r.z=l/u):(r.x=0,r.y=m===f?1:-1,r.z=0),m}}}function cr(e){let t=e.map(e=>{let t=e.points.map(([e,t,n])=>F(e,t,n)),n=t.length-1,r=t.map((t,r)=>e.radius[0]+(e.radius[1]-e.radius[0])*(r/n)**.8),i=t.reduce((e,t)=>F(Math.min(e.x,t.x),Math.min(e.y,t.y),Math.min(e.z,t.z))),a=t.reduce((e,t)=>F(Math.max(e.x,t.x),Math.max(e.y,t.y),Math.max(e.z,t.z))),o=F((i.x+a.x)/2,(i.y+a.y)/2,(i.z+a.z)/2);return{points:t,radii:r,at:o,reach:Math.hypot(a.x-o.x,a.y-o.y,a.z-o.z)+e.radius[0]*1.1}}),n=t.reduce((e,t)=>F(Math.min(e.x,t.at.x-t.reach),Math.min(e.y,t.at.y-t.reach),Math.min(e.z,t.at.z-t.reach)),F(1/0,1/0,1/0)),r=t.reduce((e,t)=>F(Math.max(e.x,t.at.x+t.reach),Math.max(e.y,t.at.y+t.reach),Math.max(e.z,t.at.z+t.reach)),F(-1/0,-1/0,-1/0)),i=F((n.x+r.x)/2,(n.y+r.y)/2,(n.z+r.z)/2);return{at:i,radius:Math.hypot(r.x-i.x,r.y-i.y,r.z-i.z),is:`bough`,near(e,n){let r=1/0,i=e.x,a=e.y,o=e.z;for(let e=0;e<t.length;e++){let s=t[e],c=i-s.at.x,l=a-s.at.y,u=o-s.at.z,d=r+s.reach;if(d>0&&c*c+l*l+u*u>d*d)continue;let f=s.points,p=s.radii;for(let e=0;e<f.length-1;e++){let t=f[e],s=f[e+1],c=s.x-t.x,l=s.y-t.y,u=s.z-t.z,d=i-t.x,m=a-t.y,h=o-t.z,g=te((d*c+m*l+h*u)/(c*c+l*l+u*u),0,1),_=d-c*g,v=m-l*g,y=h-u*g,b=Math.sqrt(_*_+v*v+y*y)||1e-6,x=b-(p[e]+(p[e+1]-p[e])*g);x<r&&(r=x,n.x=_/b,n.y=v/b,n.z=y/b)}}return r*.9}}}function lr(e){let t=e.info.wall.foot+250,n=Math.ceil(2*t/250),r=Array.from({length:n*n},()=>[]),i=e.info.lesser;return i.forEach((e,i)=>r[Math.floor((e.at[1]+t)/250)*n+Math.floor((e.at[0]+t)/250)].push(i)),{at:F(0,500,0),radius:t*1.5,is:`lesser`,near(e,a){let o=Math.floor((e.x+t)/250),s=Math.floor((e.z+t)/250),c=200;a.x=0,a.y=1,a.z=0;for(let t=s-1;t<=s+1;t++){if(t<0||t>=n)continue;let s=t*n;for(let t=o-1;t<=o+1;t++){if(t<0||t>=n)continue;let o=r[s+t];for(let t=0;t<o.length;t++){let n=i[o[t]],r=n.top+10,s=e.x-n.at[0],l=e.z-n.at[1],u=Math.hypot(s,l)||1e-6,d=(u-n.radius*ir(te(e.y/r,0,1),Math.atan2(l,s)-n.seed%7))*W,f=Math.max(d,e.y-r,-10-e.y);f<c&&(c=f,f===d?(a.x=s/u,a.y=0,a.z=l/u):(a.x=0,a.y=f===e.y-r?1:-1,a.z=0))}}}return c}}}function ur(e,t){let n=v(F(...e.normal)),r=n.x,i=n.y,a=n.z,o=t.x,s=t.y,c=t.z,l=e.radius,u=e.tube;return{at:t,radius:l+u,is:`ring`,near(e,t){let n=e.x-o,d=e.y-s,f=e.z-c,p=n*r+d*i+f*a,m=n-r*p,h=d-i*p,g=f-a*p,_=Math.sqrt(m*m+h*h+g*g)||1e-6,v=n-m/_*l,y=d-h/_*l,b=f-g/_*l,x=Math.sqrt(v*v+y*y+b*b)||1e-6;return t.x=v/x,t.y=y/x,t.z=b/x,x-u}}}var dr={below:700,size:F(46,30,46)};function ei(e){let{size:t}=dr,n=t.x,r=t.y,i=t.z,a=e.x,o=e.y,s=e.z;return{at:e,radius:n,is:`hub`,near(e,t){let c=(e.x-a)/n,l=(e.y-o)/r,u=(e.z-s)/i,d=Math.sqrt(c*c+l*l+u*u)||1e-6;return G(t,c/n,l/r,u/i),(d-1)*r}}}var K=F(-40,f,580),q=F(270,17,-245),J=`woven`;function ti(e){let{info:t}=e,n=F(...t.star.at),r=t.great.flatMap(e=>[sr(e),cr(e.boughs)]),i=t.rings.map(e=>ur(e,n)),a={id:`canopy`,start:{at:F(40,72,1720),yaw:0,mode:`air`},parts:[{id:`garden`,solids:[],shapes:[ar(e),lr(e),cr(ln(e)),...r,...i,ei(m(n,F(0,-dr.below,0))),or(e,420,4200,`roof`)]},{id:J,solids:[],shapes:[or(e,-1,420,J)]}],ears:[F(-300,11,315),F(60,11,337),F(350,11,60)].map((e,t)=>({at:e,id:[`root`,`leaf`,`fruit`][t],job:`unweave`,part:`garden`,latchSeconds:2.5})),places:[],bound:{at:F(),radius:2250},sun:F(0,1,0),words:[{id:`arrive`,text:`They grew a roof to keep one small star warm.`},{id:`call`,text:`Three seeds still float. Each one is waiting to be asked.`},{id:`root`,text:`The roots remember rain.`},{id:`leaf`,text:`The leaves remember wind.`},{id:`fruit`,text:`Inside the fruit, a little of the sky.`},{id:`open`,text:`For the first time in a thousand years, noon.`},{id:`gate`,text:`Cross the Meridian Gate in the sunlit water.`}]};return se(a,{scene:()=>({open:0}),deaf:(e,t)=>a.ears.find(t=>!e.ears.get(t.id).latched)?.id!==t,step(e,t,n){let{voyager:r,story:i,scene:a}=t,o=i.since,s=e.ears.findIndex(e=>!t.ears.get(e.id).latched),l=e.ears[s];if(a.open||(t.goal=l&&{id:l.id,label:`Wake the ${[`first`,`second`,`last`][s]} seed`,at:l.at,ear:l.id}),i.act===`start`){M(e,t,`arrive`);let a=e.start.at,s=Math.min(1,o/18);r.mode=`adrift`,r.at=h(a,K,s*(2-s));let l=Math.sin(Math.PI*s)**2,u=Math.PI/18*Math.sin(2*Math.PI*s);r.at.x-=170*l,r.at.y+=95*l,r.vel=c(it(K,a),(1-s)/9),r.vel.x-=170*u,r.vel.y+=95*u;let d=A((s-.65)/.35);Object.assign(r.body,r.at,{vx:r.vel.x,vy:r.vel.y,vz:r.vel.z,yaw:.76*d}),t.shot={position:m(r.at,F(6+10*d,5,29-6*d)),gaze:v(h(F(-.07+.28*l,.17,-1),F(-.7,-.1,-1),d)),fov:58};let f=o>1&&x(n);if(s<1&&!f)return;f?(r.yaw=Math.atan2(-r.vel.x,-r.vel.z),ct(r,Math.hypot(r.vel.x,r.vel.z))):ae(r,K,.76),delete t.shot,i.act=`visit`,i.since=0,M(e,t,`call`)}if(i.act===`visit`){for(let n of t.events)n.kind===`latched`&&(i.beats.add(n.ear),M(e,t,n.ear));if(l)return;i.act=`after`,i.since=0,M(e,t,`open`);return}if(a.open=a.leaving?420:420*A(o/11),o>=11&&(t.gone.add(J),M(e,t,`gate`)),!a.leaving&&o<11){let e=m(r.at,F(12,6,35)),n=A((o-3.1)/4.8);t.shot={position:e,gaze:v(it(F(0,27+613*n,0),e)),fov:68+18*n}}else delete t.shot;if(!a.leaving&&o>=11&&ne(r.at,q)<36){a.leaving={...r.at},i.beats.add(`leaving`),i.since=0;return}if(t.goal=a.leaving?void 0:{id:`gate`,label:`Fly through the open gate`,at:q},!a.leaving)return;r.mode=`adrift`,r.at=h(a.leaving,F(220,0,-130),A(o/7)),r.at.y=a.leaving.y+14*o*o,r.vel=F(0,28*o,0);let u=m(r.at,F(20,-Math.min(o*3,18),37));t.shot={position:u,gaze:v(it(r.at,u)),fov:73},o>11.5&&(i.act=`departed`)}})}function ni(e,t){let n=ce(e);if(!t||t.act===`start`)return n;let r=K;for(let i of e.plan.ears){if(!t.latches.includes(i.id))break;n.ears.get(i.id).latched=!0,n.story.beats.add(i.id),r={...i.at,y:f}}let i=t.act===`after`||t.act===`departed`;return n.story.act=i?`after`:`visit`,n.story.since=i?12:0,i&&n.gone.add(J),ae(n.voyager,r,0),M(e.plan,n,i?`gate`:`call`),n}var ri={transparent:!0,depthWrite:!1,blending:5,blendEquation:100,blendSrc:201,blendDst:201,blendSrcAlpha:200,blendDstAlpha:201},ii=72e5;function Y(e){let{n:t}=e.size,n=new D(e.values,t,t,e.channels===2?y:S,de);return n.wrapS=n.wrapT=le,n.magFilter=n.minFilter=T,n.needsUpdate=!0,n}function ai(e,t){let{n}=e.size,r=new Float32Array(n*n*2);for(let i=0;i<n*n;i++)r[2*i]=e.values[i],r[2*i+1]=t.values[i];let i=new D(r,n,n,y,de);return i.magFilter=i.minFilter=T,i.needsUpdate=!0,i}function oi(e,t){let{n}=e.size,r=new Uint8Array(n*n*2);for(let i=0;i<n*n;i++)r[2*i]=Math.round(Math.min(Math.max(e.values[2*i]/t*.5+.5,0),1)*255),r[2*i+1]=Math.round(e.values[2*i+1]*255);let i=new D(r,n,n,y,w);return i.magFilter=T,i.minFilter=l,i.generateMipmaps=!0,i.needsUpdate=!0,i}function si(e){let{info:t}=e,n=t.grids,[r,i,a]=t.star.at;return{uStar:{value:new P(r,i,a,t.star.radius)},uStarCol:{value:new I(1,.8,.52).multiplyScalar(ii)},uSky:{value:new I(...R.ambient)},uOpen:{value:0},uWoven:{value:oi(e.woven,16)},uRift:{value:oi(e.rift,40)},uCrowns:{value:ai(e.top,e.under)},uRoofLight:{value:Y(e.light)},uEarth:{value:Y(e.ground)},uMiddle:{value:Y(e.middle)},uFar:{value:Y(e.far)},uLands:{value:new I(n.ground.half,n.middle.half,n.far.half)},uHalves:{value:new P(n.roof.half,n.rift.half,n.nest.half,n.ground.half)},uCup:{value:new P(n.nest.base,t.rim.radius,t.floor.edge+160,t.wall.foot)},uTrunks:{value:t.great.map(e=>new P(e.at[0],e.at[1],e.radius,e.fork))},uLeans:{value:t.great.map(e=>new P(e.lean[0],e.lean[1],0,0))}}}var X=`
uniform vec4 uStar;
uniform vec3 uStarCol;
uniform vec3 uSky;
uniform float uOpen;
uniform float uCanopyFront;
// The first pool of sunlight spreads out along the mere and climbs each trunk.
float returning(vec3 p) {
  float delay = length(p.xz) + 1.8 * max(p.y, 0.0) - uCanopyFront;
  return 1.0 - smoothstep(0.0, 78.0, abs(delay));
}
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
    if (dot(p.xz, p.xz) < 1000000.0) return seen;
    for (int i = 0; i < 9; i++) seen *= pastTrunk(p, uTrunks[i], uLeans[i]);
    return seen;
  }
  // In the cup, all of it; out under the roof, none.
  return 1.0 - smoothstep(uCup.z - 120.0, uCup.z, length(p.xz - uStar.xz));
}

/** What the lit air round the star lays on whatever faces it, so a trunk is round even where no blade falls. */
vec3 airOn(vec3 p, vec3 n) {
  vec3 to = vec3(uStar.x, 620.0, uStar.z) - p;
  float d = length(to);
  return vec3(0.115, 0.102, 0.05) * pow(max(0.5 + 0.5 * dot(n, to / d), 0.0), 2.6) * exp(-d / 1150.0) * (1.0 - smoothstep(uCup.x, uCup.x + 60.0, p.y));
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
`;function ci(e,t,n,r,i){let{info:a}=e,[o,s,c]=a.star.at;if(r>=a.grids.nest.base)return+(Math.hypot(n-o,i-c)<a.floor.edge+40);let[l,u]=function(e,t,n,r){let[i,a,o]=e.star.at,s=(a-e.grids.nest.base)/Math.max(a-n,1);return[i+(t-i)*s,o+(r-o)*s]}(a,n,r,i),d=e.woven.at(l,u,1);d=Math.max(d,+(Math.hypot(l-o,u-c)<t));for(let e of a.great){let t=n-o,a=i-c,l=e.at[0]-o,u=e.at[1]-c,d=Math.min(Math.max((l*t+u*a)/Math.max(t*t+a*a,1),0),1),f=s+(r-s)*d;if(f>e.fork||f<-10)continue;let p=e.at[0]+e.lean[0]*(f/e.fork),m=e.at[1]+e.lean[1]*(f/e.fork);if(Math.hypot(o+t*d-p,c+a*d-m)<e.radius*.95)return 0}return d}var li=`
uniform vec4 uStar;
uniform vec4 uCup;
attribute vec4 aBeam;
attribute vec2 aAcross;
varying vec3 vP;
flat varying vec3 vN0;
flat varying vec3 vN1;
flat varying vec3 vN2;
flat varying vec3 vN3;
flat varying float vWidth;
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
  vP = p;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`,ui=`
${N}
uniform vec4 uStar;
uniform vec3 uStarCol;
uniform vec4 uCup;
uniform float uBeams;
uniform float uReflect;
varying vec3 vP;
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
  // Soften the last few metres before a face passes through the near plane.
  float clear = smoothstep(1.0, 42.0, t0);
  vec3 light = clear * uStarCol / d2 * phase * 0.0796 * (t1 - t0) * uBeams * soft * dust;
  gl_FragColor = vec4(light * T, 0.0);
}
`;function di(e,t,n){let r=new ot(1,1,1),i=new lt;i.index=r.index,i.setAttribute(`position`,r.getAttribute(`position`));let a=n.info.beams;i.setAttribute(`aBeam`,new E(Float32Array.from(a.flatMap(e=>[e[0],e[1],e[2]+1.5,0])),4)),i.setAttribute(`aAcross`,new E(Float32Array.from(a.flatMap(e=>[e[3],e[4]])),2)),i.instanceCount=a.length;let o={value:1/1050},s=new L({uniforms:{...e,...t,uBeams:o},vertexShader:li,fragmentShader:ui,side:2,...ri}),c=new O(i,s);return c.frustumCulled=!1,c.renderOrder=2,{mesh:c,uBeams:o}}var ea=Math.PI*2;function ta(e,t,n){let r=new Float32Array(16371),i=new Float32Array(16371),a=new Float32Array(10914);for(let o=0;o<=320;o++){let s=o/320*ea,c=0;for(let n of t){let t=Math.atan2(Math.sin(s-n),Math.cos(s-n))*e.radius;c=Math.max(c,Math.exp(-((t/38)**2)))}c=Math.max(c,.45*Math.max(Math.sin(s*7+n)*Math.sin(s*3.3-n*2),0)**3);for(let t=0;t<=16;t++){let l=t/16*ea,u=1+c*(1.6+.5*Math.sin(l*3+s*40+n)+.3*Math.sin(l*5-s*90)),d=e.tube*u,f=[Math.cos(s)*Math.cos(l),Math.sin(l),Math.sin(s)*Math.cos(l)],p=o*17+t;r.set([Math.cos(s)*e.radius+f[0]*d,f[1]*d,Math.sin(s)*e.radius+f[2]*d],p*3),i.set(f,p*3),a.set([c,s*e.radius],p*2)}}let o=[];for(let e=0;e<320;e++)for(let t=0;t<16;t++){let n=e*17+t,r=n+16+1;o.push(n,n+1,r,n+1,r+1,r)}let s=new j;return s.setAttribute(`position`,new k(r,3)),s.setAttribute(`normal`,new k(i,3)),s.setAttribute(`aWood`,new k(a,2)),s.setIndex(o),s.computeVertexNormals(),s.computeBoundingSphere(),s}var na=`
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
`,ra=`
${N}
${X}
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
`,ia=`
varying vec3 vP;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vP = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`,aa=`
uniform vec3 uStarCol;
uniform vec4 uStar;
varying vec3 vP;
void main() {
  gl_FragColor = vec4(uStarCol / (3.14159 * uStar.w * uStar.w) * 0.02, 1.0);
}
`,oa=`
uniform vec4 uStar;
varying vec2 vUv;
void main() {
  vUv = uv * 2.0 - 1.0;
  vec4 c = viewMatrix * modelMatrix * vec4(uStar.xyz, 1.0);
  c.xy += position.xy * uStar.w * 14.0;
  gl_Position = projectionMatrix * c;
}
`,sa=`
uniform vec3 uStarCol;
uniform vec4 uStar;
varying vec2 vUv;
void main() {
  float r = length(vUv) * 14.0;
  float glow = 0.25 / (r * r + 1.0) + 0.01 * exp(-r * 0.5);
  gl_FragColor = vec4(uStarCol / (3.14159 * uStar.w * uStar.w) * 0.01 * glow * (1.0 - smoothstep(0.6, 1.0, length(vUv))), 0.0);
}
`;function ca(e,t,n){let{info:r}=n,i={...e,...t},a=new L({uniforms:i,vertexShader:na,fragmentShader:ra}),o=new C,[s,c,l]=r.star.at,u=new Map;r.rings.forEach((e,t)=>{let n=e.id===`horizon`?r.great.map(e=>e.angle):e.id===`inner`?[.7,2.9,4.6]:[Math.PI*.18,Math.PI*.82,Math.PI*1.27,Math.PI*1.73],i=new O(ta(e,n,t*1.7),a);i.quaternion.copy(new ee().setFromUnitVectors(new I(0,1,0),new I(...e.normal).normalize())),i.position.set(s,c,l),o.add(i),u.set(e.id,i)});let f=new O(new _(1,3),a);f.scale.set(46,30,46),f.position.set(s,c-700,l),o.add(f);let p=new C,m=new O(new _(r.star.radius,4),new L({uniforms:i,vertexShader:ia,fragmentShader:aa}));m.position.set(s,c,l);let h=new O(new d(2,2),new L({uniforms:i,vertexShader:oa,fragmentShader:sa,...ri}));return h.frustumCulled=!1,h.renderOrder=3,p.add(m),o.add(p,h),{group:o,rings:u,star:p}}var Z=16,la=2048,ua=3.5,da=class{half;depth;floor;low=[];high=[];box=new et;turned=new et;ranges;constructor(e,t,n,r,i=-1/0){this.half=e,this.depth=t,this.floor=i;let a=1<<t,o=2*e/a,s=new Float32Array(a*a),c=new Float32Array(a*a);for(let t=0;t<a;t++)for(let i=0;i<a;i++){let l=1/0,u=-1/0;for(let r=0;r<=2;r++)for(let a=0;a<=2;a++){let s=n(-e+(i+a/2)*o,-e+(t+r/2)*o);l=Math.min(l,s),u=Math.max(u,s)}s[t*a+i]=l-r,c[t*a+i]=u+r}this.low[t]=s,this.high[t]=c;for(let e=t-1;e>=0;e--){let t=1<<e,n=[this.low[e+1],this.high[e+1]],r=new Float32Array(t*t),i=new Float32Array(t*t);for(let e=0;e<t;e++)for(let a=0;a<t;a++){let o=[2*e*2*t+2*a,2*e*2*t+2*a+1,(2*e+1)*2*t+2*a,(2*e+1)*2*t+2*a+1];r[e*t+a]=Math.min(...o.map(e=>n[0][e])),i[e*t+a]=Math.max(...o.map(e=>n[1][e]))}this.low[e]=r,this.high[e]=i}this.ranges=Array.from({length:t+1},(e,t)=>ua*o*2**t)}select(e,t,n,r){return this.visit(0,0,0,e,t,n,r,0)}visit(e,t,n,r,i,a,o,s){if(s>=la)return s;let c=1<<e,l=2*this.half/c,u=-this.half+t*l,d=-this.half+n*l,f=n*c+t,p=this.low[e][f],m=this.high[e][f];if(m<this.floor||(this.box.min.set(u,p,d),this.box.max.set(u+l,m,d+l),!i.intersectsBox(this.box)&&(!a||(this.turned.min.set(u,-m,d),this.turned.max.set(u+l,-p,d+l),!i.intersectsBox(this.turned)))))return s;let h=this.depth-e;if(h>0&&this.box.distanceToPoint(r)<this.ranges[h-1]){let c=e+1,l=t*2,u=n*2;return s=this.visit(c,l,u,r,i,a,o,s),s=this.visit(c,l+1,u,r,i,a,o,s),s=this.visit(c,l,u+1,r,i,a,o,s),this.visit(c,l+1,u+1,r,i,a,o,s)}let g=s*4;return o[g]=u,o[g+1]=d,o[g+2]=l,o[g+3]=h,s+1}};function eo(){let e=new lt,t=new Float32Array(867);for(let e=0;e<17;e++)for(let n=0;n<17;n++)t.set([n/Z,0,e/Z],(e*17+n)*3);let n=[];for(let e=0;e<Z;e++)for(let t=0;t<Z;t++){let r=e*17+t;n.push(r,r+17,r+1,r+1,r+17,r+17+1)}e.setAttribute(`position`,new k(t,3)),e.setIndex(n);let r=new E(new Float32Array(la*4),4);return r.setUsage(p),e.setAttribute(`aNode`,r),e.instanceCount=0,e}var to=`
attribute vec4 aNode;
uniform vec2 uMorph[12];
varying vec3 vP;
varying vec3 vMirror;
void main() {
  vec2 grid = position.xz * ${Z}.0;
  vec2 xz = aNode.xy + position.xz * aNode.z;
  vec2 m = uMorph[int(aNode.w)];
  float k = clamp((distance(cameraPosition, vec3(xz.x, heightAt(xz), xz.y)) - m.x) / (m.y - m.x), 0.0, 1.0);
  xz -= fract(grid * 0.5) * 2.0 * k * aNode.z / ${Z}.0;
  vec3 p = vec3(xz.x, heightAt(xz), xz.y);
  vec4 w = modelMatrix * vec4(p, 1.0);
  vP = p;
  vMirror = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`,no=`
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
`,ro=`
float groundLies(vec2 xz) {
  float out1 = max(abs(xz.x), abs(xz.y));
  float h = textureLod(uFar, xz / (2.0 * uLands.z) + 0.5, 0.0).r;
  if (out1 < uLands.y) h = mix(textureLod(uMiddle, xz / (2.0 * uLands.y) + 0.5, 0.0).r, h, smoothstep(uLands.y - 400.0, uLands.y - 100.0, out1));
  if (out1 < uLands.x) h = mix(textureLod(uEarth, xz / (2.0 * uLands.x) + 0.5, 0.0).r, h, smoothstep(uLands.x - 200.0, uLands.x - 40.0, out1));
  return h;
}
float earthAt(vec2 xz) {
  float h = groundLies(xz);
  // Banks heave a little; walls break into crags.
  float n1 = textureLod(uNoise2, xz * (0.125 / 23.0), 0.0).r, n2 = textureLod(uNoise2, xz * (0.125 / 6.1), 0.0).r;
  float crag = smoothstep(15.0, 120.0, h);
  return h + (n1 - 0.5) * mix(1.1, 26.0, crag) + (n2 - 0.5) * mix(0.35, 6.0, crag) + 0.25 * smoothstep(-0.5, 0.6, h);
}
`,io=`
uniform sampler2D uEarth;
uniform sampler2D uMiddle;
uniform sampler2D uFar;
uniform vec3 uLands;
uniform sampler2D uNoise2;
${ro}
float heightAt(vec2 xz) { return earthAt(xz); }
`,ao=`
${N}
${X}
${no}
${ro}
void main() {
  vec3 p = vP;
  if (uReflect > 0.5 && p.y < uPlane - 0.05) discard;
  // The mere absorbs all light from the deep floor. Keep its depth for the shore.
  if (p.y < -5.0) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
  float px = max(length(fwidth(p.xz)), 0.05);
  // The slope of the land over one cell of its grid, or the cells' edges show; the heaves on it, finely.
  float cell = max(px, 2.0 * uLands.x / float(textureSize(uEarth, 0).x));
  vec2 slope = vec2(groundLies(p.xz - vec2(cell, 0.0)) - groundLies(p.xz + vec2(cell, 0.0)), groundLies(p.xz - vec2(0.0, cell)) - groundLies(p.xz + vec2(0.0, cell))) / (2.0 * cell);
  float e = max(px, 0.6), heaves = mix(0.35, 6.0, smoothstep(15.0, 120.0, p.y));
  slope += heaves * vec2(noiseAt((p.xz - vec2(e, 0.0)) / 6.1, e / 6.1) - noiseAt((p.xz + vec2(e, 0.0)) / 6.1, e / 6.1), noiseAt((p.xz - vec2(0.0, e)) / 6.1, e / 6.1) - noiseAt((p.xz + vec2(0.0, e)) / 6.1, e / 6.1)) / (2.0 * e);
  vec3 n = normalize(vec3(slope.x, 1.0, slope.y));
  float r = length(p.xz);
  float steep = 1.0 - smoothstep(0.55, 0.85, n.y);
  // Silt where the mere has lain, wet at its edge; leaf litter and moss above it, and nothing at all on the floor under the star.
  vec4 c = clumps(p.xz, 2.6);
  // Two sizes of it, each turned its own way, so that no tile of noise is ever seen to come round again.
  vec2 q1 = mat2(0.80, 0.60, -0.60, 0.80) * p.xz, q2 = mat2(0.45, -0.89, 0.89, 0.45) * p.xz;
  float litter = 0.45 * noiseAt(q1 * 0.23, px * 0.23) + 0.3 * noiseAt(q2 * 0.083, px * 0.083) + 0.25 * noiseAt(q1 * 0.71, px * 0.71);
  float moss = smoothstep(0.24, 0.52, noiseAt(q2 * 0.027, px * 0.027) * 0.6 + noiseAt(q1 * 0.0091, px * 0.0091) * 0.4 + (litter - 0.5) * 0.25);
  vec3 albedo = mix(vec3(0.085, 0.066, 0.048), vec3(0.11, 0.082, 0.05), litter);
  albedo = mix(albedo, mix(vec3(0.050, 0.105, 0.036), vec3(0.150, 0.215, 0.062), litter) * (0.8 + 0.4 * c.w), moss * 0.9);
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
  vec3 lit = starOn(p, n, seen) + airOn(p, n) + skyIn(p) * (0.55 + 0.45 * n.y) + uGround * (0.5 - 0.5 * n.y);
  lit = lit * underBody(p, n) + lampOn(p, n);
  vec3 col = albedo * lit;
  // Wet silt gives back a little of what lights it.
  vec3 v = -eyeWay();
  vec3 to = normalize(uStar.xyz - p);
  col += wet * 0.05 * starOn(p, n, seen) * pow(max(dot(n, normalize(v + to)), 0.0), 40.0);
  gl_FragColor = vec4(throughAir(col), 1.0);
}
`,oo=`
uniform sampler2D uCrowns;
uniform vec4 uHalves;
uniform sampler2D uNoise2;
float leavesUp(vec2 xz) {
  return (textureLod(uNoise2, xz * (0.125 / 41.0), 0.0).r - 0.5) * 16.0 + (textureLod(uNoise2, xz * (0.125 / 11.0), 0.0).r - 0.5) * 5.0;
}
float heightAt(vec2 xz) { return textureLod(uCrowns, xz / (2.0 * uHalves.x) + 0.5, 0.0).r + leavesUp(xz); }
`,so=`
uniform sampler2D uCrowns;
uniform vec4 uHalves;
uniform sampler2D uNoise2;
float leavesDown(vec2 xz) {
  return (textureLod(uNoise2, xz * (0.125 / 33.0), 0.0).r - 0.5) * 22.0 + (textureLod(uNoise2, xz * (0.125 / 8.3), 0.0).r - 0.5) * 6.0;
}
float heightAt(vec2 xz) { return textureLod(uCrowns, xz / (2.0 * uHalves.x) + 0.5, 0.0).g + leavesDown(xz); }
`,co=`
vec3 leafColour(vec2 xz, float own) {
  float hue = noise2(xz * 0.0021) * 0.6 + noise2(xz * 0.013) * 0.4;
  vec3 c = mix(vec3(0.075, 0.1, 0.05), vec3(0.12, 0.13, 0.072), smoothstep(0.3, 0.7, hue));
  c = mix(c, vec3(0.15, 0.11, 0.055), smoothstep(0.62, 0.9, hue) * 0.7);
  return c * (0.7 + 0.6 * own);
}
`,lo=`
${N}
${X}
${no}
${co}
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
  col += uSky * light.g * 0.02 * pow(1.0 - clamp(dot(nl, v), 0.0, 1.0), 4.0);
  gl_FragColor = vec4(throughAir(col), 1.0);
}
`,uo=`
${N}
${X}
${no}
${co}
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
`,es=new b,ts=new rt;function ns(e,t){let n=eo();t.uniforms.uMorph={value:Array.from({length:12},(t,n)=>new oe(.8,.97).multiplyScalar(e.ranges[Math.min(n,e.depth)]))};let r=new O(n,t);r.frustumCulled=!1;let i=n.getAttribute(`aNode`);return{mesh:r,select(t,r){ts.multiplyMatrices(t.projectionMatrix,t.matrixWorldInverse),es.setFromProjectionMatrix(ts,t.coordinateSystem,t.reversedDepth),n.instanceCount=e.select(t.position,es,r,i.array),i.needsUpdate=!0,i.clearUpdateRanges(),i.addUpdateRange(0,n.instanceCount*4)}}}function rs(e,t,n){let r={...e,...t},i=(e,t,n=0)=>new L({uniforms:r,vertexShader:e+to,fragmentShader:t,side:n}),a=n.info.grids.roof.half,o=new da(n.info.grids.far.half,10,(e,t)=>an(n,e,t),30),s=new da(a,7,(e,t)=>n.top.at(e,t),16,60),c=new da(a,7,(e,t)=>n.under.at(e,t),18,60);return{earth:ns(o,i(io,ao)),top:ns(s,i(oo,lo)),under:ns(c,i(so,uo,1))}}var Q=Math.PI*2;function is(e,t,n){let r=Math.ceil((e.fork+90)/n)+1,i=new Float32Array(r*(t+1)*3),a=new Float32Array(r*(t+1)*2);for(let o=0;o<r;o++){let r=-10+o*n,[s,c]=dn(e,r),l=Math.max(r-e.fork,0);for(let n=0;n<=t;n++){let u=n/t*Q,d=er(e,r,u)*(1-.5*Math.min(l/90,1)),f=o*(t+1)+n;i.set([s+Math.cos(u)*d,r,c+Math.sin(u)*d],f*3),a.set([(u+e.twist*Q*(Math.max(r,0)/e.fork))*e.radius,r],f*2)}}return os(i,a,r,t)}function as(e,t,n,r,i){let a=new tt(e.map(([e,t,n])=>new I(e,t,n)),!1,`centripetal`),o=e=>a.getPoint(e),s=new Float32Array((r+1)*(n+1)*3),c=new Float32Array((r+1)*(n+1)*2),l=0,u=new I(1,0,0);for(let e=0;e<=r;e++){let a=e/r,d=o(a),f=o(Math.min(a+.01,1)).sub(o(Math.max(a-.01,0))).normalize();u=u.sub(f.clone().multiplyScalar(u.dot(f))).normalize();let p=new I().crossVectors(u,f),m=t[0]+(t[1]-t[0])*a**.8;e>0&&(l+=d.distanceTo(o((e-1)/r)));for(let t=0;t<=n;t++){let r=t/n*Q,o=m*(1+.11*U(i,r*2,a*9)+.07*U(i+5,r,a*31)),f=e*(n+1)+t;s.set([d.x+(u.x*Math.cos(r)+p.x*Math.sin(r))*o,d.y+(u.y*Math.cos(r)+p.y*Math.sin(r))*o,d.z+(u.z*Math.cos(r)+p.z*Math.sin(r))*o],f*3),c.set([r*m,l],f*2)}}return os(s,c,r+1,n)}function os(e,t,n,r){let i=[];for(let e=0;e<n-1;e++)for(let t=0;t<r;t++){let n=e*(r+1)+t,a=n+r+1;i.push(n,a,n+1,n+1,a,a+1)}let a=new j;return a.setAttribute(`position`,new k(e,3)),a.setAttribute(`aBark`,new k(t,2)),a.setIndex(i),a.computeVertexNormals(),a.computeBoundingSphere(),a}function ss(e,t){let n=new Float32Array(t*(e+1)*3),r=new Float32Array(t*(e+1)*2);for(let i=0;i<t;i++){let a=(i/(t-1))**1.6;for(let t=0;t<=e;t++){let o=t/e*Q,s=(1+.7*Math.exp(-a/.04))*(1-.25*a);for(let e=0;e<5;e++){let t=Math.atan2(Math.sin(o-e*1.31),Math.cos(o-e*1.31));s+=2.2*Math.exp(-a/(.03+.012*e))*Math.exp(-(t*t)/.02)}s+=.06*(Math.abs(Math.sin(o*9+a*30))-.5);let c=i*(e+1)+t;n.set([Math.cos(o)*s,a-.01,Math.sin(o)*s],c*3),r.set([o,a],c*2)}}return os(n,r,t,e)}var cs=`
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
#ifdef USE_INSTANCING
  vN = normalize(mat3(m) * (normal / vec3(dot(m[0].xyz,m[0].xyz), dot(m[1].xyz,m[1].xyz), dot(m[2].xyz,m[2].xyz))));
#else
  vN = normalize(mat3(m) * normal);
#endif
  if (uReflect > 0.5) { vP.y = -vP.y; vN.y = -vN.y; }
  vBark = bark;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`,ls=`
${N}
${X}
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
/** How high the bark stands, 0 to 1, and which great ridge it is on. */
vec2 barkAt(vec2 q, float px) {
  vec2 big = ridges(q, 7.0, px);
  float fine = 0.28 * (1.0 - smoothstep(0.25, 1.0, px));
  return vec2(big.x * (1.0 - fine + fine * ridges(q + vec2(big.y * 3.1, 0.0), 1.6, px).x), big.y);
}
void main() {
  vec3 p = vP;
  if (uReflect > 0.5 && p.y < uPlane - 0.05) discard;
  vec3 n = normalize(vN);
  float px = clamp(length(fwidth(vBark)), 0.02, 100.0);
  vec2 bark = barkAt(vBark, px);
  float crest = bark.x;
  float fibre = noiseAt(vBark * vec2(1.3, 0.07), px * 1.3);
  // The crests stand out from the furrows, which turns the face aside across them.
  vec3 side = normalize(cross(n, vec3(0.0, 1.0, 0.0)) + 1e-4);
  float e = max(0.25, px), slope = (barkAt(vBark + vec2(e, 0.0), px).x - crest) / e;
  n = normalize(n - side * clamp(slope * 0.9, -0.6, 0.6) * (1.0 - smoothstep(0.8, 3.0, px)));
  vec3 albedo = mix(vec3(0.16, 0.12, 0.09), vec3(0.2, 0.17, 0.14), fibre);
  albedo = mix(albedo, vec3(0.19, 0.19, 0.16), smoothstep(0.6, 0.8, noiseAt(vBark * vec2(0.05, 0.02), px * 0.05)) * 0.55);
  albedo = mix(vec3(0.075, 0.055, 0.04), albedo, 0.45 + 0.55 * crest);
  float moss = smoothstep(0.25, 0.75, n.y) * smoothstep(0.3, 0.6, noiseAt(vBark * 0.05, px * 0.05)) + 0.5 * smoothstep(0.62, 0.8, noiseAt(vBark * vec2(0.03, 0.008), px * 0.03)) * (1.0 - crest);
  albedo = mix(albedo, mix(vec3(0.05, 0.085, 0.03), vec3(0.13, 0.15, 0.05), fibre), clamp(moss, 0.0, 1.0));
  // Where the mere has stood, and where it stands.
  albedo *= mix(0.4, 1.0, smoothstep(0.5, 6.0, p.y));
  float seen = starSeen(p + n * 1.0);
  vec3 lit = starOn(p, n, seen) + airOn(p, n) + skyIn(p) * (0.55 + 0.3 * n.y) + uGround * (0.55 - 0.45 * n.y);
  lit = lit * underBody(p, n) + lampOn(p, n);
  vec3 col = albedo * lit * (0.62 + 0.38 * crest);
  // A broken line of pale lichen follows the old high water mark up the ribs.
  float tide = p.y - 4.0 - bark.y * 1.7 - fibre * 0.8;
  float bloom = (1.0 - smoothstep(0.15, 1.7, abs(tide))) * smoothstep(0.48, 0.8, fibre);
  float speckle = noiseAt(p.xz * 0.094 + p.y * vec2(0.035, 0.026), px * 0.094);
  col += vec3(0.008, 0.016, 0.004) * moss * (0.3 + 0.7 * fibre) * smoothstep(0.25, 0.73, speckle);
  col += vec3(0.17, 0.22, 0.065) * bloom * crest;
  col += vec3(0.65, 0.33, 0.054) * returning(p) * (0.18 + crest) * (0.5 + moss);
  gl_FragColor = vec4(throughAir(col), 1.0);
}
`,us=1300,ds=650;function ec(e,t,n){let r=new L({uniforms:{...e,...t},vertexShader:cs,fragmentShader:ls}),i=n.info.great.map(e=>({near:new O(is(e,96,9),r),far:new O(is(e,32,26),r),at:new I(e.at[0],400,e.at[1])})),o=n.info.great.flatMap(e=>e.boughs.map((t,n)=>as(t.points,t.radius,14,30,e.seed+n))),s=nc(n,o,r.uniforms),c=new O(a(o),r),l=n.info.lesser.length,u=new re(ss(32,22),r,l),d=new re(ss(10,7),r,l);for(let e of[u,d])e.instanceMatrix.setUsage(p),e.frustumCulled=!1;let f=n.info.lesser.map(e=>new rt().makeRotationY(e.seed%7).scale(new I(e.radius,e.top+10,e.radius)).setPosition(e.at[0],0,e.at[1])),m=n.info.lesser.map(e=>new I(e.at[0],300,e.at[1]));return{great:i,boughs:c,leaves:s,lesserNear:u,lesserFar:d,update(e){let t=e.position;for(let e=0;e<i.length;e++){let n=i[e],r=n.at.distanceTo(t)<us;n.near.visible=r,n.far.visible=!r}let n=0,r=0,a=ds*ds;for(let e=0;e<m.length;e++){let i=m[e],o=i.x-t.x,s=i.y-t.y,c=i.z-t.z;o*o+s*s+c*c<a?u.setMatrixAt(n++,f[e]):d.setMatrixAt(r++,f[e])}u.count=n,d.count=r,n>0&&(u.instanceMatrix.clearUpdateRanges(),u.instanceMatrix.addUpdateRange(0,n*16),u.instanceMatrix.needsUpdate=!0),r>0&&(d.instanceMatrix.clearUpdateRanges(),d.instanceMatrix.addUpdateRange(0,r*16),d.instanceMatrix.needsUpdate=!0)}}}var tc=10;function nc(e,t,n){let r=[],i=[],a=[],o=(e,t)=>{e.forEach((n,o)=>{let s=r.length/3;n.forEach((n,a)=>{r.push(n.x,n.y,n.z),i.push(o/(e.length-1),a*2-1,t)}),o&&a.push(s-2,s-1,s,s,s-1,s+1)})},s=([e,t,n],r,i,a,s)=>{for(let c=0;c<a;c++){let a=i+c*2.4,l=r*(.85+.4*Math.sin(c*7.4+i)),[u,d]=[Math.cos(a),Math.sin(a)];o(Array.from({length:s+1},(r,i)=>{let a=i/s,o=l*(a-.12*a*a),c=l*(1.25*a-(1.35+.3*d)*a*a),f=l*.21*Math.sin(Math.PI*Math.min(.06+.94*a**.7,1)),p=r=>new I(e+o*u-r*f*d,t+c-Math.abs(f)*.35,n+o*d+r*f*u);return[p(-1),p(1)]}),a%Q)}},c=(e,t,n,r,i,a)=>o(Array.from({length:6},(o,s)=>{let c=s/5,[l,u]=[Math.cos(a),Math.sin(a)],d=i/2*(1-.55*c);return[new I(e-d*l,t-c*r,n-d*u),new I(e+d*l,t-c*r,n+d*u)]}),tc+a%Q);for(let{points:n,radius:r,seed:i,root:a}of ln(e)){t.push(as(n,r,a?8:22,a?11:72,i));let e=r[0];if(a){s(n[2],e*1.8,i,8,4),s(n[3],e*1.3,-i,6,4);continue}let o=new tt(n.map(([e,t,n])=>new I(e,t,n)),!1,`centripetal`);for(let t=1;t<90;t++){let n=o.getPoint(t/90),r=e*(1-.46*(t/90)**.8),a=.5+.5*Math.sin(t*12.9+i);a>.3&&c(n.x+Math.sin(t*5.1)*r*.5,n.y-r*.35,n.z+Math.cos(t*5.1)*r*.5,Math.min(n.y*.5,e*(.75+2.6*a**4)),e*(.22+.34*a),t*1.7)}for(let t=1;t<n.length;t++){let[r,i,a]=n[t-1],[o,c,l]=n[t];for(let u=0;u<3;u++){let d=u/3,f=r+u*73,p=e*(1-.46*((t-1+d)/(n.length-1))**.8);s([r+(o-r)*d,i+(c-i)*d+p*.76,a+(l-a)*d+Math.sin(f)*p*.6],e*(.79+.37*Math.cos(f)),f,13,7)}}}let l=new j;l.setAttribute(`position`,new u(r,3)),l.setAttribute(`aVein`,new u(i,3)),l.setIndex(a);let d=new O(l,new L({uniforms:n,side:2,alphaToCoverage:!0,blending:5,blendSrc:201,blendDst:205,vertexShader:`
      attribute vec3 aVein;
      uniform float uTime;
      varying vec3 vP, vLeaf;
      void main() {
        vLeaf = aVein;
        vP = position;
        float gust = sin(position.x * 0.028 + uTime * 1.43 + aVein.z);
        vP.xz += aVein.x * aVein.x * vec2(1.4, 0.65) * gust * (aVein.z > 9.0 ? 1.8 : 1.0);
        gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(vP, 1.0);
      }`,fragmentShader:`${N}
      ${X}
      varying vec3 vP, vLeaf;
      void main() {
        bool hangs = vLeaf.z > 9.0;
        float t = vLeaf.x, s = abs(vLeaf.y), own = fract(vLeaf.z * 7.31), thread = 1.0;
        // How much of the pixel the leaf fills. Threads finer than a pixel become an even veil, so none of them crawls.
        float u = hangs ? vLeaf.y * 11.0 + own * 9.0 + 0.5 * sin(t * 9.0 + own * 20.0) : (t - s * 0.10) * 19.0;
        float px = max(fwidth(u), 1e-4), fine = smoothstep(0.35, 1.0, px), f = abs(fract(u) - 0.5) * 2.0, wide, fills;
        if (hangs) {
          // Threads of moss, each as long as it has grown.
          thread = mix(hash12(vec2(floor(u), own)), 0.5, fine);
          float grown = (0.3 + 0.7 * thread) * (1.0 - 0.55 * s * s);
          wide = mix(0.95, 0.2, min(t / grown, 1.0));
          fills = clamp(0.5 + (grown - t) / max(fwidth(t), 1e-4), 0.0, 1.0);
        } else {
          // Leaflets in pairs off a midrib, close at the foot and open at the tip.
          wide = s > 0.09 ? min(mix(1.1, 0.45, s), 1.0) : 1.0;
          fills = 1.0;
        }
        if (wide < 1.0) fills *= mix(clamp(0.5 + (wide - f) / (2.0 * px), 0.0, 1.0), wide, fine);
        // It is laid down by its samples and again by its alpha, so each does the root of the work.
        fills = sqrt(fills);
        if (fills < 0.1) discard;
        vec3 to = uStar.xyz - vP;
        // Thin enough for the light behind it to come through.
        float through = pow(max(dot(normalize(vP - cameraPosition), normalize(vec3(uStar.x, 700.0, uStar.z) - vP)), 0.0), 3.0) * exp(-length(vP.xz) / 1500.0);
        vec3 leaf = hangs ? mix(vec3(0.016, 0.034, 0.022), vec3(0.052, 0.062, 0.026), own) : mix(vec3(0.010, 0.036, 0.024), vec3(0.070, 0.115, 0.034), t * (0.5 + 0.5 * own));
        vec3 c = leaf * (0.24 + 0.4 * t) * (1.0 + 0.4 * own) * (1.0 - 0.35 * smoothstep(0.5, 0.0, s)) + leaf * vec3(2.0, 1.5, 0.6) * through * (0.3 + 0.7 * t);
        c += leaf * starOn(vP, normalize(to), starSeen(vP)) * 0.7;
        // Where the light has come back the young ends of the leaves turn to gold.
        c = mix(c, c * 1.3 + vec3(0.30, 0.25, 0.045) * t * t * (0.5 + 0.8 * own), returning(vP));
        // The threads lie in each other's shade, deepest where they leave the bark.
        if (hangs) c *= (0.25 + 0.75 * thread) * mix(0.12, 0.8, smoothstep(0.02, 0.6, t)) * (0.6 + 0.4 * sin(vLeaf.y * 69.0 + own * 56.0));
        gl_FragColor = vec4(hazeTo(c, cameraPosition, vP) * fills, fills);
      }`}));return d.renderOrder=1,d}var rc=1900,ic=97,ac=[{x:-160,z:260,y:64,round:210,speed:11,span:3.4,count:7},{x:420,z:-120,y:96,round:260,speed:12,span:3.4,count:8},{x:0,z:0,y:190,round:130,speed:15,span:8,count:13,woken:!0},{x:30,z:-20,y:330,round:190,speed:18,span:11,count:17,woken:!0},{x:-20,z:10,y:520,round:250,speed:21,span:14,count:19,woken:!0},{x:180,z:-90,y:90,round:120,speed:12,span:4,count:9,woken:!0}],$=(e,t,n)=>e+(t-e)*n,oc=class e{land;voyager;group;garden;air;surfaces;trees;birds;machine;scenery;tmpV=new I;constructor(e,t,n,r,i,a,o,s,c){this.land=e,this.voyager=t,this.group=n,this.garden=r,this.air=i,this.surfaces=a,this.trees=o,this.birds=s,this.machine=c,this.scenery={group:n,shell:[c.group,...o.great.map(e=>e.far)],bounds:new g(new I(0,700,0),9e3),basin:[0,1e9,0,26],mirrorBelow:rc,mirrors:e=>{a.top.mesh.visible=!e,t.mirrored(e)}}}static async load(t){let[n,r]=await Promise.all([on(),o.load(t)]),a=si(n),s=new C,c=rs(t,a,n),l=ec(t,a,n),u=ca(t,a,n),d=di(t,a,n),f=tn({...t,...a},ac,`bird`,`${N}${X}varying vec3 vP;`,`hazeTo(vec3(0.62, 0.58, 0.5) * (0.5 * starOn(vP, vec3(0.0, 1.0, 0.0), starSeen(vP)) + uAmb * (1.2 + 0.5 * n.y)), cameraPosition, vP)`);s.add(c.earth.mesh,c.under.mesh,c.top.mesh);for(let e of l.great)s.add(e.near,e.far);return s.add(l.boughs,l.leaves,l.lesserNear,l.lesserFar,u.group,d.mesh,f.mesh),s.add(r.object,i(t)),new e(n,r,s,a,t,c,l,f,u)}update(e,t){let{land:n,garden:r}=this,i=t.position,[a,o,s]=n.info.star.at,c=n.info.star.sway,l=e.time/ic*Math.PI*2;r.uStar.value.set(a+Math.cos(l)*c,o+Math.sin(l*2)*c*.15,s+Math.sin(l)*c*.7,n.info.star.radius),this.machine.star.position.set(r.uStar.value.x-a,r.uStar.value.y-o,r.uStar.value.z-s),r.uOpen.value=e.open;let u=n.top.at(i.x,i.z),d=n.under.at(i.x,i.z),f=u>60&&Math.hypot(i.x,i.z)<n.info.wall.foot+200?1-Math.min(Math.max((i.y-d+30)/(u-d+60),0),1):0,p=f>0&&i.y<rc;this.scenery.mirrorBelow=p?rc:-1/0,this.surfaces.earth.select(t,p),this.surfaces.top.select(t,p),this.surfaces.under.select(t,p),this.trees.update(t);let m=ie(155,420,e.open);this.birds.wake(m);let h=(t,n,r,i)=>$(t,$($(n,r,e.stirred),i,m),f),g=this.air;g.uB0.value.setScalar(h(z.k,B.k,V.k,H.k)),g.uH0.value=h(z.height,B.height,V.height,H.height),g.uGlow0.value.setRGB(h(z.glow[0],B.glow[0],V.glow[0],H.glow[0]),h(z.glow[1],B.glow[1],V.glow[1],H.glow[1]),h(z.glow[2],B.glow[2],V.glow[2],H.glow[2])),g.uAmb.value.setRGB(h(z.ambient[0],B.ambient[0],V.ambient[0],H.ambient[0]),h(z.ambient[1],B.ambient[1],V.ambient[1],H.ambient[1]),h(z.ambient[2],B.ambient[2],V.ambient[2],H.ambient[2])),g.uShelter.value.set(h(z.shelter[0],B.shelter[0],V.shelter[0],H.shelter[0]),h(z.shelter[1],B.shelter[1],V.shelter[1],H.shelter[1]),h(z.shelter[2],B.shelter[2],V.shelter[2],H.shelter[2]),h(z.shelter[3],B.shelter[3],V.shelter[3],H.shelter[3])),g.uCanopyFront.value=e.open*5-85,g.uB1.value.setScalar(h(z.veil,B.veil,V.veil,H.veil)),g.uGlow1.value.setRGB(h(z.veilGlow[0],B.veilGlow[0],V.veilGlow[0],H.veilGlow[0]),h(z.veilGlow[1],B.veilGlow[1],V.veilGlow[1],H.veilGlow[1]),h(z.veilGlow[2],B.veilGlow[2],V.veilGlow[2],H.veilGlow[2]));let _=this.tmpV.set(a,520,s).sub(i).normalize();g.uCast.value.set(_.x,_.y,_.z,13);let v=f*(1-.8*m);g.uToward.value.setRGB(1+6.6*v,1+1.9*v,1+.7*v);let y=f*(1-m);g.uAway.value.setRGB(1-.45*y,1-.1*y,1+.05*y);let b=e.voyager,x=r.uStar.value,ee=this.tmpV.set(x.x-b.x,x.y-b.y,x.z-b.z),S=Math.max(ee.lengthSq(),1),C=ci(n,e.open,b.x,b.y,b.z);g.uSunDir.value.copy(ee.normalize());let w=r.uStarCol.value;g.uSunCol.value.setRGB(w.x*C/S,w.y*C/S,w.z*C/S);let T=this.voyager.object;T.position.set(b.x,b.y,b.z),T.rotation.set(b.pitch,b.heading,b.bank,`YXZ`),this.voyager.apply(b.pose),this.group.updateMatrixWorld()}},sc=520,cc=e=>e.flatMap(({x:e,z:t},n)=>Array.from({length:sc},(r,i)=>{let a=e=>ue(i*7+e,n+40),o=14+460*a(1)**.9,s=a(2)*7;return[e+Math.cos(s)*o,1.5+(5+o*.24)*a(3)**3,t+Math.sin(s)*o,.5+.7*a(4),n,o]})),lc=async(i,a,o)=>{let c=new n(i,{...r[a],shaftSteps:0,shadowMap:16,turns:!0,reflection:.31,anisotropy:4,sea:{mirror:7,shade:0}}),l=await oc.load(c.shared),u=ti(l.land),d=ni(u,o);st(u,d,at);let f=dt(l.scenery.group,u.plan.ears,`#ffda83`),p=en(q,26,`#ffe7a2`);p.group.rotation.y=.29,l.scenery.group.add(p.group);let m=s(c,cc(u.plan.ears.map(e=>e.at)),{tint:`#ffd257`,far:420,sway:2});return c.setWorld(R,l.scenery),{world:u,state:d,pipeline:c,sights:[F(...l.land.info.star.at),...u.plan.ears.map(e=>e.at)],get ready(){return c.ready},save:e=>nt(d,e),draw({camera:n,eye:r,pose:a,dt:o}){let{time:s,scene:h,voyager:g}=d;t(n,r),f(d,n.position);let _=u.plan.ears.map(e=>d.ears.get(e.id).latched?s-d.ears.get(e.id).lit:0);m(_.map(e=>e*60));let v=h.open/420*ut(n.position,p.group.position,26);p.group.visible=v>0,p.group.scale.setScalar(v),p.update(s,1,!0),l.update({time:s,open:h.open,stirred:_.reduce((e,t)=>e+ie(0,7,t)/_.length,0),voyager:{...g.at,...e(g.lie),pose:a}},n),l.voyager.light(i,c.scene),c.render(n,s,o,{x:g.at.x,z:g.at.z,heading:Math.atan2(g.lie.fwd.z,g.lie.fwd.x),onWater:g.body.touching===`water`,halfLength:2.5})}}};export{lc as open};