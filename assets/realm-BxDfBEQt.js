import{_ as e,a as t,d as n,r,t as i,u as a,v as o}from"./model-6Y4-72VG.js";import{t as s}from"./lanterns-3N9zSTSf.js";import{$ as c,$t as l,At as u,Cn as d,D as f,Dt as p,Et as m,Gt as h,Kt as g,Lt as _,O as v,Ot as y,Rn as b,Sn as x,Tt as S,Un as C,Vt as w,W as T,X as E,Yn as ee,Yt as D,Zt as O,_r as k,_t as A,b as te,bt as j,en as M,er as N,f as ne,g as P,gr as F,gt as re,h as ie,hr as ae,ht as I,k as oe,mn as se,mt as ce,nn as le,nt as ue,or as de,ot as L,pn as et,pr as tt,qn as nt,qt as rt,st as R,u as it,v as at,vt as ot,wt as st,x as ct,yt as z}from"./index-BU-0128N.js";import{n as lt,r as ut,t as dt}from"./relays-CK4BNcmD.js";var en=Math.PI/180,tn={name:`The Verdant Canopy`,hour:`shut`,sun:{azimuth:-100*en,elevation:-4*en,color:[0,0,0],size:.01,disc:0,hidden:!0},ambient:[.11,.12,.15],ground:[.004,.005,.003],haze:{extinction:[1/9e3,1/9e3,1/9e3],height:700,albedo:[.55,.6,.52],g:.2,glow:[.002,.0026,.003]},sky:{file:`sky/w3-dusk.jpg`,sunU:.5,below:2,gain:.32,grey:.18,tint:[.9,.98,.95]},water:{absorb:[1.4,1.1,1],scatter:[.018,.095,.08],ripple:.013,wind:.6,gust:140,film:.03,swell:{amplitude:0,length:30,heading:0},rain:0},bake:0,grade:{exposure:1.8,contrast:.2,saturation:1.14,shadows:[.96,1.02,.98],highlights:[1.04,1,.9],bloom:.098,vignette:.22,film:1.2}},B={k:1/5200,height:620,glow:[.06,.046,.062],ambient:tn.ambient,shelter:[.025,.15,.12,.85],veil:0,veilGlow:[0,0,0]},V={k:1/700,height:58,glow:[.018,.052,.046],ambient:[.12,.2,.14],shelter:[.014,.05,.046,.88],veil:1/3e3,veilGlow:[.04,.088,.072]},H={k:1/800,height:66,glow:[.056,.08,.04],ambient:[.2,.25,.14],shelter:[.044,.078,.048,.86],veil:1/3200,veilGlow:[.074,.112,.068]},U={k:1/900,height:70,glow:[.23,.15,.036],ambient:[.32,.32,.15],shelter:[.12,.105,.035,.8],veil:1/4200,veilGlow:[.085,.14,.078]},nn=class{size;values;channels;cell;constructor(e,t,n=1){this.size=e,this.values=t,this.channels=n,this.cell=2*e.half/e.n}at(e,t,n=0){let{n:r}=this.size,i=Math.min(Math.max((e+this.size.half)/this.cell-.5,0),r-1.001),a=Math.min(Math.max((t+this.size.half)/this.cell-.5,0),r-1.001),o=Math.floor(i),s=Math.floor(a),c=i-o,l=a-s,u=this.channels,d=this.values,f=(s*r+o)*u+n,p=d[f]+(d[f+u]-d[f])*c;return p+(d[f+r*u]+(d[f+r*u+u]-d[f+r*u])*c-p)*l}};function rn(e,t,n){let r=Math.max(Math.abs(t),Math.abs(n));return r<e.info.grids.ground.half-30?e.ground.at(t,n):r<e.info.grids.middle.half-60?e.middle.at(t,n):e.far.at(t,n)}async function an(e=`/cyberworlds/`){let[t,n]=await Promise.all([fetch(`${e}canopy/land.json`).then(e=>e.json()),fetch(`${e}canopy/land.bin.gz`).then(e=>e.arrayBuffer()).then(on)]);return sn(t,n)}async function on(e){let t=new Uint8Array(e);return t[0]!==31||t[1]!==139?t:new Uint8Array(await new Response(new Blob([t]).stream().pipeThrough(new DecompressionStream(`gzip`))).arrayBuffer())}function sn(e,t){let n=e.grids,r=0,i=(e,i)=>{let a=e.n*e.n,o=new Float32Array(a);for(let e=0;e<a;e++)o[e]=(t[r+e]|t[r+a+e]<<8)/65535*n.tall+i;return r+=2*a,new nn(e,o)},a=(e,n)=>{let i=e.n*e.n*2,a=new Float32Array(i);for(let e=0;e<i;e++)a[e]=n(t[r+e],e&1);return r+=i,new nn(e,a,2)},o=i(n.roof,0),s=i(n.roof,0),c=a(n.roof,e=>e/255),l=a(n.rift,(e,t)=>t?e/255:e/255*80-40),u=a(n.nest,(e,t)=>t?e/255:e/255*32-16),d=i(n.ground,n.low),f=i(n.middle,n.low),p=i(n.far,n.low);if(r!==t.length)throw Error(`World II's land file holds ${t.length} bytes; its grids take ${r}.`);return{info:e,top:o,under:s,light:c,rift:l,woven:u,ground:d,middle:f,far:p}}function cn(e){let t=[];for(let{at:[n,r],radius:i,seed:a}of e.info.lesser)if(!(Math.abs(n)>720||r<-490||r>1900))for(let e=0;e<9;e++){let o=a+e*2.4,s=(e,t,a)=>[n+i*e*Math.cos(o+a),i*t,r+i*e*Math.sin(o+a)],c=s(1.85,.58+.25*Math.cos(o),.21),l=s(2.7+.6*Math.sin(o),.15,-.03);t.push({points:[s(.72,2.8+Math.sin(o),0),s(1.35,1.1,.18),c,l,s(3.4,-.35,.04)],radius:[i*.32,i*.047],seed:a+e,root:!0})}for(let e of[[[-513,152,1410],[-287,245,1445],[-87,268,1380],[132,221,1210],[221,146,1150]],[[-310,107,1012],[-191,207,944],[-38,235,913],[64,215,870],[165,120,892]],[[-264,51,726],[-211,131,705],[-123,145,708],[-36,86,767]],[[-476,6,552],[-443,13,491],[-407,9,460],[-357,-7,407]],[[165,12,892],[186,7,783],[231,11,670],[313,-6,602]],[[-310,17,1012],[-353,8,963],[-391,4,930],[-418,-9,860]]]){let n=e[0][1]>30?18:11,r=[e[0]];for(let t=1;t<e.length;t++){let[n,i,a]=e[t-1],[o,s,c]=e[t];for(let e of[.24,.76])r.push([n+(o-n)*e,i+(s-i)*e,a+(c-a)*e])}r.push(e[e.length-1]),t.push({points:r,radius:[n,n*.54],seed:e[0][0],root:!1})}return t}var ln=Math.PI*2;function un(e,t,n){return Math.sin(t*2+e*.37)*.5+Math.sin(t*3-n*.9+e*1.3)*.3+Math.sin(n*2.3+t+e*2.1)*.2}function dn(e,t){let n=Math.max(t,0)/e.fork;return[e.at[0]+e.lean[0]*n*n,e.at[1]+e.lean[1]*n*n]}function er(e,t,n){let r=Math.max(t,0),i=e.radius*(1+.55*Math.exp(-r/45))*(1-.18*Math.min(r/e.fork,1.2)),a=e.buttresses;for(let t=0;t<a.length;t++){let o=tr(e,t,r),s=nr(a[t],t,r),c=Math.atan2(Math.sin(n-s),Math.cos(n-s)),l=13/(e.radius+o*.6);i+=o*Math.exp(-(c*c)/(l*l))}let o=n+e.twist*ln*(r/e.fork);return(i+=4.5*(Math.abs(Math.sin(o*11+un(e.seed,o*3,r/50)))**.6-.6))*(1-.5*Math.min(Math.max(t-e.fork,0)/90,1))**2}var tr=(e,t,n)=>e.radius*(1.1+.6*(e.seed>>t&1))*Math.exp(-n/(70+t%3*25)),nr=(e,t,n)=>e+.07*Math.sin(n/37+t),rr=e=>e.fork+90,W=[0,1.31,2.62,3.93,5.24];function ir(e,t){let n=(1+.7*Math.exp(-e/.04))*(1-.25*e)+.06*(Math.abs(Math.sin(t*9+e*30))-.5);for(let r=0;r<W.length;r++){let i=Math.atan2(Math.sin(t-W[r]),Math.cos(t-W[r]));n+=2.2*Math.exp(-e/(.03+.012*r))*Math.exp(-(i*i)/.02)}return n}var ar=.01,or=e=>e.top+10,sr=e=>e.seed%7,cr=(e,t,n)=>e.radius*ir(c(t/or(e)+ar,0,1),n+sr(e)),lr=.55,G=(e,t,n,r)=>{let i=Math.sqrt(t*t+n*n+r*r);i>1e-9?(e.x=t/i,e.y=n/i,e.z=r/i):(e.x=0,e.y=1,e.z=0)};function ur(e){let t=(t,n)=>{let r=rn(e,t,n);return r-6*(1-I(r/3))};return{at:A(),radius:4e4,is:`ground`,near(e,n){return G(n,(t(e.x-3,e.z)-t(e.x+3,e.z))/6,1,(t(e.x,e.z-3)-t(e.x,e.z+3))/6),(e.y-t(e.x,e.z))*n.y}}}function dr(e,t,n,r){let{info:i}=e,a=i.floor.edge+60,[o,s,c]=i.star.at,l=i.grids.nest.base,u=(r,i,u)=>{let d=Math.hypot(r,u),f=Math.min(e.rift.at(r,u,0),d-t,n-d);if(d<a){let t=(s-l)/Math.max(s-i,1);f=Math.min(f,e.woven.at(o+(r-o)*t,c+(u-c)*t,0))}return f};return{at:A(0,1150,0),radius:Math.min(n,3e3)+400,is:r,near(t,n){let r=e.top.at(t.x,t.z);if(r<60)return n.x=0,n.y=1,n.z=0,25;let i=e.under.at(t.x,t.z),a=(t.y-r)*.7,o=(i-t.y)*.7,s=u(t.x,t.y,t.z),c=Math.max(a,o,-s);return c===a?G(n,(e.top.at(t.x-4,t.z)-e.top.at(t.x+4,t.z))/8,1,(e.top.at(t.x,t.z-4)-e.top.at(t.x,t.z+4))/8):c===o?(n.x=0,n.y=-1,n.z=0):G(n,u(t.x-2,t.y,t.z)-u(t.x+2,t.y,t.z),0,u(t.x,t.y,t.z-2)-u(t.x,t.y,t.z+2)),c*lr}}}function ei(e){let t=rr(e),[n,r]=dn(e,t/2),i=e.radius*3.4+Math.hypot(...e.lean);return{at:A(n,t/2-5,r),radius:Math.hypot(t/2+6,i),is:`trunk`,near(n,r){let i=c(n.y,-10,t),a=Math.max(i,0)/e.fork,o=e.at[0]+e.lean[0]*a*a,s=e.at[1]+e.lean[1]*a*a,l=n.x-o,u=n.z-s,d=Math.hypot(l,u)||1e-6,f=(d-er(e,i,Math.atan2(u,l)))*lr,p=n.y-t,m=-10-n.y,h=Math.max(f,p,m);return h===f?(r.x=l/d,r.y=0,r.z=u/d):(r.x=0,r.y=h===p?1:-1,r.z=0),h}}}function ti(e){let t=e.map(e=>{let t=e.points.map(([e,t,n])=>A(e,t,n)),n=t.length-1,r=t.map((t,r)=>e.radius[0]+(e.radius[1]-e.radius[0])*(r/n)**.8),i=t.reduce((e,t)=>A(Math.min(e.x,t.x),Math.min(e.y,t.y),Math.min(e.z,t.z))),a=t.reduce((e,t)=>A(Math.max(e.x,t.x),Math.max(e.y,t.y),Math.max(e.z,t.z))),o=A((i.x+a.x)/2,(i.y+a.y)/2,(i.z+a.z)/2);return{points:t,radii:r,at:o,reach:Math.hypot(a.x-o.x,a.y-o.y,a.z-o.z)+e.radius[0]*1.1}}),n=t.reduce((e,t)=>A(Math.min(e.x,t.at.x-t.reach),Math.min(e.y,t.at.y-t.reach),Math.min(e.z,t.at.z-t.reach)),A(1/0,1/0,1/0)),r=t.reduce((e,t)=>A(Math.max(e.x,t.at.x+t.reach),Math.max(e.y,t.at.y+t.reach),Math.max(e.z,t.at.z+t.reach)),A(-1/0,-1/0,-1/0)),i=A((n.x+r.x)/2,(n.y+r.y)/2,(n.z+r.z)/2);return{at:i,radius:Math.hypot(r.x-i.x,r.y-i.y,r.z-i.z),is:`bough`,near(e,n){let r=1/0,i=e.x,a=e.y,o=e.z;for(let e=0;e<t.length;e++){let s=t[e],l=i-s.at.x,u=a-s.at.y,d=o-s.at.z,f=r+s.reach;if(f>0&&l*l+u*u+d*d>f*f)continue;let p=s.points,m=s.radii;for(let e=0;e<p.length-1;e++){let t=p[e],s=p[e+1],l=s.x-t.x,u=s.y-t.y,d=s.z-t.z,f=i-t.x,h=a-t.y,g=o-t.z,_=c((f*l+h*u+g*d)/(l*l+u*u+d*d),0,1),v=f-l*_,y=h-u*_,b=g-d*_,x=Math.sqrt(v*v+y*y+b*b)||1e-6,S=x-(m[e]+(m[e+1]-m[e])*_);S<r&&(r=S,n.x=v/x,n.y=y/x,n.z=b/x)}}return r*.9}}}function ni(e){let t=e.info.wall.foot+250,n=Math.ceil(2*t/250),r=Array.from({length:n*n},()=>[]),i=e.info.lesser;return i.forEach((e,i)=>r[Math.floor((e.at[1]+t)/250)*n+Math.floor((e.at[0]+t)/250)].push(i)),{at:A(0,500,0),radius:t*1.5,is:`lesser`,near(e,a){let o=Math.floor((e.x+t)/250),s=Math.floor((e.z+t)/250),c=200;a.x=0,a.y=1,a.z=0;for(let t=s-1;t<=s+1;t++){if(t<0||t>=n)continue;let s=t*n;for(let t=o-1;t<=o+1;t++){if(t<0||t>=n)continue;let o=r[s+t];for(let t=0;t<o.length;t++){let n=i[o[t]],r=e.x-n.at[0],s=e.z-n.at[1],l=Math.hypot(r,s)||1e-6,u=(l-cr(n,e.y,Math.atan2(s,r)))*lr,d=Math.max(u,e.y-n.top,-10-e.y);d<c&&(c=d,d===u?(a.x=r/l,a.y=0,a.z=s/l):(a.x=0,a.y=d===e.y-n.top?1:-1,a.z=0))}}}return c}}}function ri(e,t){let n=R(A(...e.normal)),r=n.x,i=n.y,a=n.z,o=t.x,s=t.y,c=t.z,l=e.radius,u=e.tube;return{at:t,radius:l+u,is:`ring`,near(e,t){let n=e.x-o,d=e.y-s,f=e.z-c,p=n*r+d*i+f*a,m=n-r*p,h=d-i*p,g=f-a*p,_=Math.sqrt(m*m+h*h+g*g)||1e-6,v=n-m/_*l,y=d-h/_*l,b=f-g/_*l,x=Math.sqrt(v*v+y*y+b*b)||1e-6;return t.x=v/x,t.y=y/x,t.z=b/x,x-u}}}var ii={below:700,size:A(46,30,46)};function ai(e){let{size:t}=ii,n=t.x,r=t.y,i=t.z,a=e.x,o=e.y,s=e.z;return{at:e,radius:n,is:`hub`,near(e,t){let c=(e.x-a)/n,l=(e.y-o)/r,u=(e.z-s)/i,d=Math.sqrt(c*c+l*l+u*u)||1e-6;return G(t,c/n,l/r,u/i),(d-1)*r}}}var K=A(-40,f,580),oi=A(270,17,-245),q=[A(-300,11,315),A(60,11,337),A(350,11,60)],si=`woven`,ci=9,J=A(.35,0,.937);function li(e){let{info:t}=e,n=A(...t.star.at),r=t.great.flatMap(e=>[ei(e),ti(e.boughs)]),i=t.rings.map(e=>ri(e,n)),a={id:`canopy`,start:{at:A(40,72,1720),yaw:0,mode:`air`},parts:[{id:`garden`,solids:[],shapes:[ur(e),ni(e),ti(cn(e)),...r,...i,ai(E(n,A(0,-ii.below,0))),dr(e,420,4200,`roof`)]},{id:si,solids:[],shapes:[dr(e,-1,420,si)]}],ears:q.map((e,t)=>({at:e,id:[`root`,`leaf`,`fruit`][t],job:`unweave`,part:`garden`,latchSeconds:2.5})),places:[],bound:{at:A(),radius:2250},sun:A(0,1,0),thermals:[{at:A(-345,6,345),radius:42,high:108,rises:8,ear:`root`},{at:A(60,6,392),radius:42,high:108,rises:8,ear:`leaf`},{at:A(402,6,60),radius:42,high:108,rises:8,ear:`fruit`},{at:A(0,6,0),radius:110,high:900,rises:24,ear:`fruit`}],words:[{id:`arrive`,text:`They grew a roof to keep one small star warm.`},{id:`call`,text:`Three seeds still float. Each one is waiting to be asked.`},{id:`root`,text:`The roots remember rain.`},{id:`leaf`,text:`The leaves remember wind.`},{id:`fruit`,text:`Inside the fruit, a little of the sky.`},{id:`open`,text:`For the first time in a thousand years, noon.`},{id:`gate`,text:`Cross the Meridian Gate in the sunlit water.`}]};return ne(a,{scene:()=>({open:0}),deaf:(e,t)=>a.ears.find(t=>!e.ears.get(t.id).latched)?.id!==t,step(e,t,r){let{voyager:i,story:a,scene:o}=t,s=a.since,c=e.ears.findIndex(e=>!t.ears.get(e.id).latched),l=e.ears[c];if(o.open||(t.goal=l&&{id:l.id,label:`Wake the ${[`first`,`second`,`last`][c]} seed`,at:l.at,ear:l.id}),a.act===`start`){P(e,t,`arrive`);let n=e.start.at,o=Math.min(1,s/18);i.mode=`adrift`,i.at=L(n,K,o*(2-o));let c=Math.sin(Math.PI*o)**2,l=Math.PI/18*Math.sin(2*Math.PI*o);i.at.x-=170*c,i.at.y+=95*c,i.vel=ce(re(K,n),(1-o)/9),i.vel.x-=170*l,i.vel.y+=95*l;let u=I((o-.65)/.35);Object.assign(i.body,i.at,{vx:i.vel.x,vy:i.vel.y,vz:i.vel.z,yaw:.76*u}),t.shot={position:E(i.at,A(6+10*u,5,29-6*u)),gaze:R(L(A(-.07+.28*c,.17,-1),A(-.7,-.1,-1),u)),fov:58};let d=s>1&&v(r);if(o<1&&!d)return;d?(i.yaw=Math.atan2(-i.vel.x,-i.vel.z),ct(i,Math.hypot(i.vel.x,i.vel.z))):te(i,K,.76),delete t.shot,a.act=`visit`,a.since=0,P(e,t,`call`)}if(a.act===`visit`){for(let n of t.events)n.kind===`latched`&&(a.beats.add(n.ear),P(e,t,n.ear));if(l)return;a.act=`after`,a.since=0,P(e,t,`open`);return}if(o.open=o.leaving?420:420*I(s/11),s>=11&&(t.gone.add(si),P(e,t,`gate`)),!o.leaving&&s<11){let e=E(i.at,A(12,6,35)),n=I((s-3.1)/4.8);t.shot={position:e,gaze:R(re(A(0,27+613*n,0),e)),fov:68+18*n}}else delete t.shot;if(!o.leaving&&s>=11&&ue(i.at,oi)<36){o.leaving={...i.at},a.beats.add(`leaving`),a.since=0;return}if(t.goal=o.leaving?void 0:{id:`gate`,label:`Fly through the open gate`,at:oi},!o.leaving)return;i.mode=`adrift`;let u=Math.max(s-ci,0),d=Math.exp(-u/3.5);i.at=E(L(o.leaving,A(220,0,-130),I(s/7)),ce(J,25*u*u)),i.at.y=o.leaving.y+14*Math.min(s,ci)**2+100*u+532*(1-d),i.vel=A(J.x*50*u,u?100+152*d:28*s,J.z*50*u);let f=I(u/3);i.lie={fwd:R(L(i.lie.fwd,R(i.vel),.012*f)),up:R(L(i.lie.up,A(-J.x*.4,1,-J.z*.4),.02*f))};let p=I((s-ci+1)/4.4),m=E(i.at,L(A(20,-Math.min(s*3,18),37),A(15,8,20),p)),h=R(re(E(n,A(0,30,0)),m));t.shot={position:m,gaze:R(L(R(re(i.at,m)),h,.86*p)),fov:73},s>14.8&&(a.act=`departed`)}})}function ui(e,t){let n=ie(e);if(!t||t.act===`start`)return n;let r=K;for(let i of e.plan.ears){if(!t.latches.includes(i.id))break;n.ears.get(i.id).latched=!0,n.story.beats.add(i.id),r={...i.at,y:f}}let i=t.act===`after`||t.act===`departed`;return n.story.act=i?`after`:`visit`,n.story.since=i?12:0,i&&n.gone.add(si),te(n.voyager,r,0),P(e.plan,n,i?`gate`:`call`),n}var di={transparent:!0,depthWrite:!1,blending:5,blendEquation:100,blendSrc:201,blendDst:201,blendSrcAlpha:200,blendDstAlpha:201},ea=72e5;function ta(e){let{n:t}=e.size,n=new _(e.values,t,t,e.channels===2?nt:ee,g);return n.wrapS=n.wrapT=u,n.magFilter=n.minFilter=et,n.needsUpdate=!0,n}function na(e,t){let{n}=e.size,r=new Float32Array(n*n*2);for(let i=0;i<n*n;i++)r[2*i]=e.values[i],r[2*i+1]=t.values[i];let i=new _(r,n,n,nt,g);return i.magFilter=i.minFilter=et,i.needsUpdate=!0,i}function ra(e,t){let{n}=e.size,r=new Uint8Array(n*n*2);for(let i=0;i<n*n;i++)r[2*i]=Math.round(Math.min(Math.max(e.values[2*i]/t*.5+.5,0),1)*255),r[2*i+1]=Math.round(e.values[2*i+1]*255);let i=new _(r,n,n,nt,tt);return i.magFilter=et,i.minFilter=se,i.generateMipmaps=!0,i.needsUpdate=!0,i}function ia(e,t){let{info:n}=e,r=n.grids,[i,a,o]=n.star.at;return{uStar:{value:new k(i,a,o,n.star.radius)},uStarCol:{value:new F(1,.8,.52).multiplyScalar(ea)},uSky:{value:new F(...tn.ambient)},uOpen:{value:0},uSeeds:{value:t.map(({x:e,z:t})=>new F(e,t,0))},uWoven:{value:ra(e.woven,16)},uRift:{value:ra(e.rift,40)},uCrowns:{value:na(e.top,e.under)},uRoofLight:{value:ta(e.light)},uEarth:{value:ta(e.ground)},uMiddle:{value:ta(e.middle)},uFar:{value:ta(e.far)},uLands:{value:new F(r.ground.half,r.middle.half,r.far.half)},uHalves:{value:new k(r.roof.half,r.rift.half,r.nest.half,r.ground.half)},uCup:{value:new k(r.nest.base,n.rim.radius,n.floor.edge+160,n.wall.foot)},uTrunks:{value:n.great.map(e=>new k(e.at[0],e.at[1],e.radius,e.fork))},uLeans:{value:n.great.map(e=>new k(e.lean[0],e.lean[1],0,0))}}}var Y=`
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
uniform vec3 uSeeds[3];
/** The light that runs out through the wood from each seed as it wakes: its front, as it goes by, and what stays behind it. */
vec2 waking(vec3 p) {
  // All three at once: this is asked for at every point of the ground and the bark.
  vec3 dx = p.x - vec3(uSeeds[0].x, uSeeds[1].x, uSeeds[2].x), dz = p.z - vec3(uSeeds[0].y, uSeeds[1].y, uSeeds[2].y);
  vec3 away = sqrt(dx * dx + dz * dz), past = max(vec3(uSeeds[0].z, uSeeds[1].z, uSeeds[2].z) - away - 1.5 * max(p.y, 0.0), 0.0);
  vec3 far = 1.0 / (1.0 + away * away * 6e-7), front = min(past / 12.0, 1.0) * far / (1.0 + past * past / 1900.0), stays = min(past / 80.0, 1.0) * far;
  return vec2(max(front.x, max(front.y, front.z)), max(stays.x, max(stays.y, stays.z)));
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

/** What the lit air of the open well gives of itself, to an eye over the roof that looks down into it. */
vec3 wellAir(vec3 p) {
  if (cameraPosition.y < uCup.x || uOpen < 80.0) return vec3(0.0);
  float down = smoothstep(uCup.x, uCup.x + 160.0, cameraPosition.y) * smoothstep(80.0, 420.0, uOpen);
  return vec3(0.34, 0.25, 0.09) * down * (1.0 - exp(-max(uCup.x - p.y, 0.0) / 1100.0)) * exp(-length(p.xz) / 900.0);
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
`;function aa(e,t,n,r,i){let{info:a}=e,[o,s,c]=a.star.at;if(r>=a.grids.nest.base)return Math.max(1-j(a.floor.edge+40,a.floor.edge+160,Math.hypot(n-o,i-c)),j(a.rim.top,a.rim.top+60,r));let[l,u]=function(e,t,n,r){let[i,a,o]=e.star.at,s=(a-e.grids.nest.base)/Math.max(a-n,1);return[i+(t-i)*s,o+(r-o)*s]}(a,n,r,i),d=a.star.radius*(a.grids.nest.base-r)/Math.max(s-r,1),f=0;for(let t=-1;t<=1;t++)for(let n=-1;n<=1;n++)f+=e.woven.at(l+t*d,u+n*d,1)/9;let p=Math.max(f,1-j(t-d,t+d,Math.hypot(l-o,u-c)));for(let e of a.great){let t=n-o,l=i-c,u=e.at[0]-o,d=e.at[1]-c,f=Math.min(Math.max((u*t+d*l)/Math.max(t*t+l*l,1),0),1),m=s+(r-s)*f;if(m>e.fork||m<-10)continue;let h=e.at[0]+e.lean[0]*(m/e.fork),g=e.at[1]+e.lean[1]*(m/e.fork),_=e.radius*.95,v=a.star.radius*(1-f)*2+2;p*=j(_-v,_+v,Math.hypot(o+t*f-h,c+l*f-g))}return p}var oa=`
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
`,sa=`
${T}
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
`;function ca(e,t,n){let r=new S(1,1,1),i=new M;i.index=r.index,i.setAttribute(`position`,r.getAttribute(`position`));let a=n.info.beams;i.setAttribute(`aBeam`,new l(Float32Array.from(a.flatMap(e=>[e[0],e[1],e[2]+1.5,0])),4)),i.setAttribute(`aAcross`,new l(Float32Array.from(a.flatMap(e=>[e[3],e[4]])),2)),i.instanceCount=a.length;let o={value:1/1050},s=new N({uniforms:{...e,...t,uBeams:o},vertexShader:oa,fragmentShader:sa,side:2,...di}),c=new d(i,s);return c.frustumCulled=!1,c.renderOrder=2,{mesh:c,uBeams:o}}var X=Math.PI*2,la=800;function ua(e,t){let n=(e,n)=>Math.min(...t.map(t=>Math.hypot(e-t.x,n-t.z))),r=[];for(let n=0;n<2660&&r.length<1330;n++){let i=t[n%t.length],a=X*z(n,1),o=la*z(n,2)**.8,s=i.x+o*Math.cos(a),c=i.z+o*Math.sin(a),l=rn(e,s,c);if(!(l<.2||l>7||Math.hypot(s,c)<300))for(let t=0;t<11;t++){let i=z(n,10+t),a=X*z(n,30+t),o=1.2+5.5*z(n,50+t),l=s+o*Math.cos(a),u=c+o*Math.sin(a),d=.3+1.1*i**3,f=rn(e,l,u);f>.2&&r.push({at:[l,f+d*.9,u,d],grows:[a,0]})}}let i=(e,t,n,i,a)=>{let o=1+Math.floor(2.4*z(e,3)),s=i+Math.floor(12*z(e,4)),c=z(e,5)<.5?1:-1;for(let i=0;i<o;i++)for(let o=0;o<s;o++){let l=(o+.7*z(e*31+i,60+o))/s,u=5+n*l**1.3,d=X*(z(e,6+i)+c*.42*l),[f,p,m]=a(u,d),h=t*(.5+.8*z(e*31+i,90+o))*(1.15-.6*l);r.push({at:[f+Math.cos(d)*(m-.2*h),u,p+Math.sin(d)*(m-.2*h),h],grows:[d,1]})}};return e.info.lesser.forEach((e,t)=>{let r=n(...e.at);r<la&&i(t,3.4,130,r<560?26:8,(t,n)=>[...e.at,cr(e,t,n)])}),e.info.great.forEach((e,t)=>{if(!(n(...e.at)>la*1.4))for(let n=0;n<4;n++)i(1e3+t*4+n,5,220,12,(t,n)=>[...dn(e,t),er(e,t,n)])}),r}function da(){let e=[],t=[],n=[],r=[[.02,.52,0],[.62,.4,.1],[1,0,.55],[.22,.13,1],[.15,-1,.1]];for(let[n,i,a]of r)for(let r=0;r<=8;r++)e.push(n*Math.cos(r/8*X),i,n*Math.sin(r/8*X)),t.push(a);for(let e=0;e<r.length-1;e++)for(let t=0;t<8;t++){let r=e*9+t;e&&n.push(r,r+1,r+8+1),n.push(r+1,r+8+2,r+8+1)}let i=new p().setAttribute(`position`,new h(e,3)).setAttribute(`aGill`,new h(t,1)).setIndex(n);return i.computeVertexNormals(),i}function eo(e,t,n,r){let i=ua(n,r),a=da(),o={value:0},s=new M;for(let[e,t]of Object.entries(a.attributes))s.setAttribute(e,t);s.setIndex(a.index),s.setAttribute(`aAt`,new l(new Float32Array(i.flatMap(e=>e.at)),4)),s.setAttribute(`aGrows`,new l(new Float32Array(i.flatMap(e=>e.grows)),2)),s.instanceCount=i.length;let c=new d(s,new N({uniforms:{...e,...t,uNoon:o},side:2,vertexShader:`
      ${T}
      ${Y}
      uniform float uReflect, uPlane, uPxPerRad, uNoon;
      attribute vec4 aAt;
      attribute vec2 aGrows;
      attribute float aGill;
      varying vec3 vP, vN;
      varying vec4 vLight;
      void main() {
        float own = fract(float(gl_InstanceID) * 0.618), d = distance(cameraPosition, aAt.xyz);
        // One too fine to be drawn steadily is drawn wider and dimmer.
        float grown = max(1.0, 1.7 * d / (aAt.w * uPxPerRad));
        vec3 p = position;
        // A shelf has no stem and leans out from the bark it grows on.
        if (aGrows.y > 0.5) { p.y = max(p.y, 0.0) * 0.75; p.x *= 1.15; p.y -= 0.16 * p.x; }
        else p.x += 0.22 * p.y * (own - 0.5);
        p *= aAt.w * min(grown, 6.0);
        vN = normal;
        float c = cos(aGrows.x), s = sin(aGrows.x);
        p.xz = mat2(c, s, -s, c) * p.xz;
        vN.xz = mat2(c, s, -s, c) * vN.xz;
        vec4 w = modelMatrix * vec4(aAt.xyz + p, 1.0);
        vP = w.xyz;
        if (uReflect > 0.5) vP.y = 2.0 * uPlane - vP.y;
        vec2 woken = waking(aAt.xyz);
        float shines = 0.26 + 1.55 * woken.y * (0.8 + 0.2 * sin(uTime * 0.9 + own * 40.0)) + 3.0 * woken.x;
        vec3 tint = mix(vec3(0.06, 0.92, 0.66), vec3(0.10, 0.50, 1.0), smoothstep(0.62, 0.95, own));
        vLight = vec4(mix(tint * shines, vec3(1.0, 0.66, 0.20) * 0.8, uNoon) / (grown * grown), aGill);
        gl_Position = projectionMatrix * viewMatrix * w;
        if (grown > 6.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      }`,fragmentShader:`
      ${T}
      ${Y}
      varying vec3 vP, vN;
      varying vec4 vLight;
      void main() {
        vec3 n = normalize(gl_FrontFacing ? vN : -vN);
        vec3 lit = starOn(vP, n, starSeen(vP)) + skyIn(vP) + airOn(vP, n) + uAmb * 0.5;
        // Light gathers in the gills and at the rim, and a little comes through the cap.
        vec3 c = mix(vec3(0.20, 0.17, 0.13), vec3(0.34, 0.33, 0.28), vLight.a) * lit + vLight.rgb * (0.10 + 1.25 * vLight.a * vLight.a);
        gl_FragColor = vec4(hazeTo(c, cameraPosition, vP), 1.0);
      }`}));return c.frustumCulled=!1,{mesh:c,noon:e=>void(o.value=e)}}var Z=Math.PI*2,to=9,no=54;function ro(){let e=[],t=[],n=[[0,0],[.62,.004],[.95,.012],[1,.07]];for(let[t,r]of n)for(let n=0;n<=22;n++){let i=.13+n/22*(Z-.26);e.push(t*Math.cos(i),r,t*Math.sin(i))}for(let e=0;e<n.length-1;e++)for(let n=0;n<22;n++){let r=e*23+n;e&&t.push(r,r+1,r+22+1),t.push(r+1,r+22+2,r+22+1)}return new p().setAttribute(`position`,new h(e,3)).setIndex(t)}function io(){let e=[],t=[],n=[];for(let[r,i]of[[0,9],[1,8],[2,6]])for(let a=0;a<i;a++){let o=e.length/3;for(let[n,o]of[[0,.05],[.45,.17],[.8,.13],[1,0]])for(let s of[-1,1])e.push(n,s*o,(a+r*.5)/i*Z),t.push(r);for(let e=0;e<3;e++)n.push(o+2*e,o+2*e+1,o+2*e+2,o+2*e+1,o+2*e+3,o+2*e+2)}return new p().setAttribute(`position`,new h(e,3)).setAttribute(`aWhorl`,new h(t,1)).setIndex(n)}function ao(e,t){let n=(...e)=>z(...e);return[...t.flatMap(({x:e,z:t},r)=>Array.from({length:to},(i,a)=>({x:e,z:t,a:Z*(a/to+.1*n(a,r)),away:34+150*n(a,r+10)}))),...Array.from({length:no},(e,t)=>({x:0,z:0,a:Z*n(t,20),away:1500*Math.sqrt(n(t,21))}))].flatMap(({x:e,z:r,a:i,away:a},o)=>{let s=e+a*Math.cos(i),c=r+a*Math.sin(i),l=7+Math.floor(12*n(o,30));return Array.from({length:l},(e,r)=>{let i=1.5+2.9*n(o,40+r)**1.6,a=5.4*Math.sqrt(r+.3),l=r*2.39996+o,u=s+a*Math.cos(l),d=c+a*Math.sin(l),f=t.map(e=>Math.hypot(u-e.x,d-e.z)),p=f.indexOf(Math.min(...f));return{at:[u,d,i,n(o,70+r)],by:[p,f[p],Z*n(o,100+r)]}})}).filter(({at:[t,n]})=>e.ground.at(t,n)<-.8&&!e.info.great.some(e=>Math.hypot(t-e.at[0],n-e.at[1])<2.1*e.radius))}var oo=`
  vN = vec3(0.0, 1.0, 0.0);
  p = position * vec3(aAt.z, aAt.z, aAt.z);
  vIn = position;`,so=`
  // Shut, every petal stands up over the heart; open, each whorl lies further back than the one inside it.
  float open = max(0.86 * smoothstep(0.0, 1.0, uWoken[int(aBy.x)] * ${.375.toFixed(4)} - aBy.y / 160.0), uNoon);
  float back = mix(0.10 + 0.05 * aWhorl, 1.36 - 0.42 * aWhorl, open);
  float s = position.x, bend = back + (0.5 - 0.35 * open) * (s - 0.5) * (open - 0.6);
  vec2 rise = vec2(0.06 + s * sin(bend), s * cos(bend));
  float fold = position.y * mix(1.25, 1.0, open), a = position.z;
  vec3 out_ = vec3(cos(a), 0.0, sin(a)), side = vec3(-sin(a), 0.0, cos(a));
  // A petal is a shallow boat: its sides stand up from its middle.
  p = out_ * rise.x + side * fold + vec3(0.0, rise.y, 0.0) + (vec3(0.0, sin(bend), 0.0) - out_ * cos(bend)) * abs(position.y) * 0.45;
  vN = normalize(vec3(0.0, sin(bend), 0.0) - out_ * cos(bend) + side * position.y * 2.0);
  p *= 0.62 + 0.34 * aAt.w;
  p.y += 0.06;
  vIn = vec3(s, open, aWhorl);`,co=(e,t=``)=>`
uniform float uTime, uReflect, uPlane, uNoon;
uniform float uWoken[3];
attribute vec4 aAt;
attribute vec3 aBy;
${t}
varying vec3 vP, vN, vIn;
varying float vOwn;
void main() {
  vec3 p;
  ${e}
  vOwn = aAt.w;
  float c = cos(aBy.z), s_ = sin(aBy.z);
  p.xz = mat2(c, s_, -s_, c) * p.xz;
  vN.xz = mat2(c, s_, -s_, c) * vN.xz;
  // The mere breathes under them.
  float t = uTime * 0.55 + aAt.w * 40.0;
  p.y += 0.07 + 0.03 * sin(t) + 0.012 * dot(p.xz, vec2(sin(t * 0.8), cos(t * 0.7)));
  vec4 w = modelMatrix * vec4(aAt.x + p.x, p.y, aAt.y + p.z, 1.0);
  vP = w.xyz;
  if (uReflect > 0.5) vP.y = 2.0 * uPlane - vP.y;
  gl_Position = projectionMatrix * viewMatrix * w;
}`,lo=e=>`
${T}
${Y}
uniform float uNoon;
varying vec3 vP, vN, vIn;
varying float vOwn;
void main() {
  vec3 n = normalize(vN), c, own = vec3(0.0);
  float through = 0.0;   // of the light on its other side, what comes through
  ${e}
  float seen = starSeen(vP);
  vec3 light = starOn(vP, n, seen) + through * starOn(vP, -n, seen) + uAmb * (0.75 + 0.45 * n.y) + skyIn(vP) + airOn(vP, n);
  gl_FragColor = vec4(hazeTo(c * light + own, cameraPosition, vP), 1.0);
}`;function uo(e,t,n,r){let i=ao(n,r),a={value:[0,0,0]},o={value:0},s={...e,...t,uWoken:a,uNoon:o},c=(e,t,n,r)=>{let i=new M;for(let[t,n]of Object.entries(e.attributes))i.setAttribute(t,n);i.setIndex(e.index),i.setAttribute(`aAt`,new l(new Float32Array(t.flatMap(e=>e.at)),4)),i.setAttribute(`aBy`,new l(new Float32Array(t.flatMap(e=>e.by)),3)),i.instanceCount=t.length;let a=new d(i,new N({uniforms:s,vertexShader:n,fragmentShader:r,side:2}));return a.frustumCulled=!1,a},u=new D;return u.add(c(ro(),i,co(oo),lo(`
      float r = length(vIn.xz), a = atan(vIn.z, vIn.x);
      float px = fwidth(r * a), vein = 1.0 - smoothstep(0.012, 0.03 + px, abs(fract(a * 2.5465 + 0.5) - 0.5) * r * 0.39);
      c = mix(vec3(0.045, 0.13, 0.05), vec3(0.10, 0.19, 0.05), 0.6 * vOwn + 0.4 * r);
      c = mix(c, vec3(0.17, 0.27, 0.11), 0.6 * vein * (1.0 - smoothstep(0.02, 0.2, px)));
      c = mix(c, vec3(0.24, 0.07, 0.09), smoothstep(0.93, 1.0, r) * 0.75);`)),c(io(),i.filter(e=>e.at[3]>.6),co(so,`attribute float aWhorl;`),lo(`
      if (!gl_FrontFacing) n = -n;
      through = 0.55;
      vec3 blush = mix(vec3(0.86, 0.36, 0.46), vec3(0.88, 0.72, 0.42), smoothstep(0.75, 0.95, vOwn));
      c = mix(vec3(0.86, 0.83, 0.76), blush, smoothstep(0.25, 1.0, vIn.x) * 0.8);
      // Awake, its heart keeps a little of the light it was given.
      own = vec3(1.0, 0.62, 0.2) * vIn.y * (0.03 + 0.9 * pow(max(1.0 - vIn.x, 0.0), 3.0)) * (0.5 + 0.5 * uNoon);`))),{group:u,open:(e,t)=>void(a.value=e,o.value=t)}}var es=Math.PI*2;function ts(e,t,n){let r=new Float32Array(16371),i=new Float32Array(16371),a=new Float32Array(10914);for(let o=0;o<=320;o++){let s=o/320*es,c=0;for(let n of t){let t=Math.atan2(Math.sin(s-n),Math.cos(s-n))*e.radius;c=Math.max(c,Math.exp(-((t/38)**2)))}c=Math.max(c,.45*Math.max(Math.sin(s*7+n)*Math.sin(s*3.3-n*2),0)**3);for(let t=0;t<=16;t++){let l=t/16*es,u=1+c*(1.6+.5*Math.sin(l*3+s*40+n)+.3*Math.sin(l*5-s*90)),d=e.tube*u,f=[Math.cos(s)*Math.cos(l),Math.sin(l),Math.sin(s)*Math.cos(l)],p=o*17+t;r.set([Math.cos(s)*e.radius+f[0]*d,f[1]*d,Math.sin(s)*e.radius+f[2]*d],p*3),i.set(f,p*3),a.set([c,s*e.radius],p*2)}}let o=[];for(let e=0;e<320;e++)for(let t=0;t<16;t++){let n=e*17+t,r=n+16+1;o.push(n,n+1,r,n+1,r+1,r)}let s=new p;return s.setAttribute(`position`,new m(r,3)),s.setAttribute(`normal`,new m(i,3)),s.setAttribute(`aWood`,new m(a,2)),s.setIndex(o),s.computeVertexNormals(),s.computeBoundingSphere(),s}var ns=`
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
`,rs=`
${T}
${Y}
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
`,is=`float shuts() { return pow(clamp(distance(cameraPosition, uStar.xyz) / 1300.0, 0.0, 1.0), 1.7); }`,as=`
varying vec3 vP;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vP = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`,os=`
uniform vec3 uStarCol;
uniform vec4 uStar;
varying vec3 vP;
${is}
void main() {
  gl_FragColor = vec4(uStarCol / (3.14159 * uStar.w * uStar.w) * 0.02 * shuts(), 1.0);
}
`,ss=`
uniform vec4 uStar;
varying vec2 vUv;
void main() {
  vUv = uv * 2.0 - 1.0;
  vec4 c = viewMatrix * modelMatrix * vec4(uStar.xyz, 1.0);
  c.xy += position.xy * uStar.w * 14.0;
  gl_Position = projectionMatrix * c;
}
`,cs=`
uniform vec3 uStarCol;
uniform vec4 uStar;
varying vec2 vUv;
${is}
void main() {
  float r = length(vUv) * 14.0;
  float glow = 0.25 / (r * r + 1.0) + 0.01 * exp(-r * 0.5);
  gl_FragColor = vec4(uStarCol / (3.14159 * uStar.w * uStar.w) * 0.01 * glow * shuts() * (1.0 - smoothstep(0.6, 1.0, length(vUv))), 0.0);
}
`;function ls(e,t,n){let{info:r}=n,i={...e,...t},a=new N({uniforms:i,vertexShader:ns,fragmentShader:rs}),o=new D,[s,c,l]=r.star.at,u=new Map;r.rings.forEach((e,t)=>{let n=e.id===`horizon`?r.great.map(e=>e.angle):e.id===`inner`?[.7,2.9,4.6]:[Math.PI*.18,Math.PI*.82,Math.PI*1.27,Math.PI*1.73],i=new d(ts(e,n,t*1.7),a);i.quaternion.copy(new C().setFromUnitVectors(new F(0,1,0),new F(...e.normal).normalize())),i.position.set(s,c,l),o.add(i),u.set(e.id,i)});let f=new d(new O(1,3),a);f.scale.set(46,30,46),f.position.set(s,c-700,l),o.add(f);let p=new D,m=new d(new O(r.star.radius,4),new N({uniforms:i,vertexShader:as,fragmentShader:os}));m.position.set(s,c,l);let h=new d(new b(2,2),new N({uniforms:i,vertexShader:ss,fragmentShader:cs,...di}));return h.frustumCulled=!1,h.renderOrder=3,p.add(m),o.add(p,h),{group:o,rings:u,star:p}}var Q=16,us=2048,ds=3.5,ec=class{half;depth;floor;low=[];high=[];box=new st;turned=new st;ranges;constructor(e,t,n,r,i=-1/0){this.half=e,this.depth=t,this.floor=i;let a=1<<t,o=2*e/a,s=new Float32Array(a*a),c=new Float32Array(a*a);for(let t=0;t<a;t++)for(let i=0;i<a;i++){let l=1/0,u=-1/0;for(let r=0;r<=2;r++)for(let a=0;a<=2;a++){let s=n(-e+(i+a/2)*o,-e+(t+r/2)*o);l=Math.min(l,s),u=Math.max(u,s)}s[t*a+i]=l-r,c[t*a+i]=u+r}this.low[t]=s,this.high[t]=c;for(let e=t-1;e>=0;e--){let t=1<<e,n=[this.low[e+1],this.high[e+1]],r=new Float32Array(t*t),i=new Float32Array(t*t);for(let e=0;e<t;e++)for(let a=0;a<t;a++){let o=[2*e*2*t+2*a,2*e*2*t+2*a+1,(2*e+1)*2*t+2*a,(2*e+1)*2*t+2*a+1];r[e*t+a]=Math.min(...o.map(e=>n[0][e])),i[e*t+a]=Math.max(...o.map(e=>n[1][e]))}this.low[e]=r,this.high[e]=i}this.ranges=Array.from({length:t+1},(e,t)=>ds*o*2**t)}select(e,t,n,r){return this.visit(0,0,0,e,t,n,r,0)}visit(e,t,n,r,i,a,o,s){if(s>=us)return s;let c=1<<e,l=2*this.half/c,u=-this.half+t*l,d=-this.half+n*l,f=n*c+t,p=this.low[e][f],m=this.high[e][f];if(m<this.floor||(this.box.min.set(u,p,d),this.box.max.set(u+l,m,d+l),!i.intersectsBox(this.box)&&(!a||(this.turned.min.set(u,-m,d),this.turned.max.set(u+l,-p,d+l),!i.intersectsBox(this.turned)))))return s;let h=this.depth-e;if(h>0&&this.box.distanceToPoint(r)<this.ranges[h-1]){let c=e+1,l=t*2,u=n*2;return s=this.visit(c,l,u,r,i,a,o,s),s=this.visit(c,l+1,u,r,i,a,o,s),s=this.visit(c,l,u+1,r,i,a,o,s),this.visit(c,l+1,u+1,r,i,a,o,s)}let g=s*4;return o[g]=u,o[g+1]=d,o[g+2]=l,o[g+3]=h,s+1}};function tc(){let e=new M,t=new Float32Array(867);for(let e=0;e<17;e++)for(let n=0;n<17;n++)t.set([n/Q,0,e/Q],(e*17+n)*3);let n=[];for(let e=0;e<Q;e++)for(let t=0;t<Q;t++){let r=e*17+t;n.push(r,r+17,r+1,r+1,r+17,r+17+1)}e.setAttribute(`position`,new m(t,3)),e.setIndex(n);let r=new l(new Float32Array(us*4),4);return r.setUsage(w),e.setAttribute(`aNode`,r),e.instanceCount=0,e}var nc=`
attribute vec4 aNode;
uniform vec2 uMorph[12];
varying vec3 vP;
varying vec3 vMirror;
void main() {
  vec2 grid = position.xz * ${Q}.0;
  vec2 xz = aNode.xy + position.xz * aNode.z;
  vec2 m = uMorph[int(aNode.w)];
  float k = clamp((distance(cameraPosition, vec3(xz.x, heightAt(xz), xz.y)) - m.x) / (m.y - m.x), 0.0, 1.0);
  xz -= fract(grid * 0.5) * 2.0 * k * aNode.z / ${Q}.0;
  vec3 p = vec3(xz.x, heightAt(xz), xz.y);
  vec4 w = modelMatrix * vec4(p, 1.0);
  vP = p;
  vMirror = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`,rc=`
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
`,ic=`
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
`,ac=`
uniform sampler2D uEarth;
uniform sampler2D uMiddle;
uniform sampler2D uFar;
uniform vec3 uLands;
uniform sampler2D uNoise2;
${ic}
float heightAt(vec2 xz) { return earthAt(xz); }
`,oc=`
${T}
${Y}
${rc}
${ic}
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
  // The moss lies in cushions, with tufts on them, each bulging toward the light and dark where it meets the next.
  float nearC = 1.0 - smoothstep(0.4, 1.6, px), nearT = 1.0 - smoothstep(0.06, 0.28, px);
  // Each is looked for only where it is seen: a tuft near by, out of the water, and never in a mirror.
  vec4 c = nearC > 0.0 || steep > 0.0 ? clumps(p.xz, 2.6) : vec4(0.0, 0.0, 0.0, 0.5), tuft = vec4(0.0);
  if (nearT > 0.0 && p.y > -0.1 && uReflect < 0.5) tuft = clumps(p.xz + c.w * 7.0, 0.7);
  else nearT = 0.0;
  // Two sizes of it, each turned its own way, so that no tile of noise is ever seen to come round again.
  vec2 q1 = mat2(0.80, 0.60, -0.60, 0.80) * p.xz, q2 = mat2(0.45, -0.89, 0.89, 0.45) * p.xz;
  float litter = 0.45 * noiseAt(q1 * 0.23, px * 0.23) + 0.3 * noiseAt(q2 * 0.083, px * 0.083) + 0.25 * noiseAt(q1 * 0.71, px * 0.71);
  float wet = 1.0 - smoothstep(0.05, 0.9, p.y);
  float moss = smoothstep(0.24, 0.52, noiseAt(q2 * 0.027, px * 0.027) * 0.6 + noiseAt(q1 * 0.0091, px * 0.0091) * 0.4 + (litter - 0.5) * 0.25) * smoothstep(170.0, 290.0, r) * (1.0 - 0.8 * wet) * (1.0 - smoothstep(uCup.w - 200.0, uCup.w + 200.0, r));
  vec2 heap = (p.xz - c.yz) / 2.6 * 1.3 * nearC + (p.xz + c.w * 7.0 - tuft.yz) / 0.7 * 0.8 * nearT;
  float hollow = mix(0.72, 1.0 - smoothstep(0.3, 1.05, c.x), nearC * 0.75) * mix(0.8, 1.0 - smoothstep(0.25, 1.1, tuft.x), nearT * 0.7);
  // The bed of the shallows lies in the ripples the water left on it.
  float under = 1.0 - smoothstep(-0.5, 0.1, p.y);
  float comb = under > 0.0 ? dot(p.xz, vec2(0.86, 0.5)) * 2.6 + 9.0 * litter : 0.0;
  heap = mix(heap * moss, vec2(0.86, 0.5) * 0.42 * cos(comb) * (1.0 - smoothstep(0.3, 1.1, px)), under);
  n = normalize(n + vec3(heap.x, 0.0, heap.y));
  vec3 albedo = mix(vec3(0.085, 0.066, 0.048), vec3(0.11, 0.082, 0.05), litter);
  albedo = mix(albedo, mix(vec3(0.046, 0.115, 0.040), vec3(0.165, 0.250, 0.066), clamp(litter * 0.7 + 0.5 * tuft.w * nearT + 0.25 * (c.w - 0.5) * nearC, 0.0, 1.0)) * hollow * 1.35, moss * 0.95);
  albedo = mix(albedo, vec3(0.082, 0.070, 0.050) * (0.35 + 1.3 * litter) * mix(1.0, 0.6 + 0.7 * hollow, nearC), 1.0 - smoothstep(170.0, 290.0, r));
  albedo = mix(albedo, vec3(0.05, 0.045, 0.038), wet * 0.8);
  albedo *= 1.0 + 0.22 * under * sin(comb + 0.9) * (1.0 - smoothstep(0.3, 1.1, px));
  vec3 rock = mix(vec3(0.12, 0.115, 0.1), vec3(0.17, 0.16, 0.14), noiseAt(p.xz * 0.05 + p.y * 0.02, px * 0.05)) * (0.75 + 0.5 * c.w);
  albedo = mix(albedo, rock, steep * smoothstep(8.0, 30.0, p.y));
  // Beyond the crater, ordinary woods, dark at dusk.
  float beyond = smoothstep(uCup.w + 700.0, uCup.w + 900.0, r);
  vec4 woods = beyond > 0.0 ? clumps(p.xz, 9.0) : vec4(0.0);
  albedo = mix(albedo, vec3(0.052, 0.074, 0.046) * (0.6 + 0.8 * woods.w) * (1.15 - 0.6 * woods.x), beyond * (1.0 - steep * 0.6));

  float seen = starSeen(p + n * 0.5);
  // The ripples over the shallows gather the star into a web of bright lines that wanders on the bed.
  if (under > 0.0 && seen > 0.0 && px < 1.4) {
    float web = abs(noiseAt(q1 * 0.31 + uTime * 0.05, px * 0.31) - noiseAt(q2 * 0.27 - uTime * 0.045, px * 0.27));
    seen *= mix(1.0, 0.62 + 2.1 * exp(-web * 17.0), under * (1.0 - smoothstep(0.35, 1.4, px)));
  }
  vec3 lit = starOn(p, n, seen) + airOn(p, n) + skyIn(p) * (0.55 + 0.45 * n.y) + uGround * (0.5 - 0.5 * n.y);
  lit = lit * underBody(p, n) + lampOn(p, n);
  vec3 col = albedo * lit;
  // Wet silt gives back a little of what lights it.
  vec3 v = -eyeWay();
  vec3 to = normalize(uStar.xyz - p);
  col += wellAir(p);
  col += wet * 0.05 * starOn(p, n, seen) * pow(max(dot(n, normalize(v + to)), 0.0), 40.0);
  // Moss keeps a little of the light that runs out from a seed as it wakes, and spores in it go on shining.
  vec2 woken = waking(p);
  float spore = smoothstep(0.75, 0.8, tuft.w) * (1.0 - smoothstep(0.08, 0.3, tuft.x));
  col += vec3(0.03, 0.40, 0.29) * moss * (hollow * (0.30 * woken.x + 0.028 * woken.y) + mix(0.012, spore, nearT) * (woken.x + 0.75 * woken.y));
  gl_FragColor = vec4(throughAir(col), 1.0);
}
`,sc=`
uniform sampler2D uCrowns;
uniform vec4 uHalves;
uniform sampler2D uNoise2;
float leavesUp(vec2 xz) {
  return (textureLod(uNoise2, xz * (0.125 / 41.0), 0.0).r - 0.5) * 16.0 + (textureLod(uNoise2, xz * (0.125 / 11.0), 0.0).r - 0.5) * 5.0;
}
float heightAt(vec2 xz) { return textureLod(uCrowns, xz / (2.0 * uHalves.x) + 0.5, 0.0).r + leavesUp(xz); }
`,cc=`
uniform sampler2D uCrowns;
uniform vec4 uHalves;
uniform sampler2D uNoise2;
float leavesDown(vec2 xz) {
  return (textureLod(uNoise2, xz * (0.125 / 33.0), 0.0).r - 0.5) * 22.0 + (textureLod(uNoise2, xz * (0.125 / 8.3), 0.0).r - 0.5) * 6.0;
}
float heightAt(vec2 xz) { return textureLod(uCrowns, xz / (2.0 * uHalves.x) + 0.5, 0.0).g + leavesDown(xz); }
`,lc=`
vec3 leafColour(vec2 xz, float own) {
  float hue = noise2(xz * 0.0021) * 0.6 + noise2(xz * 0.013) * 0.4;
  vec3 c = mix(vec3(0.066, 0.104, 0.044), vec3(0.115, 0.135, 0.058), smoothstep(0.3, 0.7, hue));
  c = mix(c, vec3(0.15, 0.11, 0.055), smoothstep(0.62, 0.9, hue) * 0.7);
  return c * (0.7 + 0.6 * own);
}
`,uc=`
${T}
${Y}
${rc}
${lc}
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
  float hollow = mix(1.0, 1.0 - smoothstep(0.35, 1.05, big.x), nearBig * 0.8) * mix(1.0, 1.0 - smoothstep(0.4, 1.1, small.x), nearSmall * 0.5);
  vec4 light = texture(uRoofLight, roofUv(p.xz));
  vec3 albedo = leafColour(p.xz, mix(0.5, big.w, nearBig));
  vec3 v = -eyeWay();
  vec3 to = normalize(uStar.xyz - p);
  // So near the star the leaves turn from it, and take less the more it gives.
  vec3 star = starOn(p, nl, light.r);
  star *= mix(vec3(0.62, 0.86, 0.62), vec3(1.25, 0.98, 0.52), exp(-max(length(p.xz) - 330.0, 0.0) / 260.0)) / (1.0 + star.r * 0.15);
  // The dusk: cool from overhead, warm and low from where the sun went down.
  vec3 sky = uSky * light.g * (0.4 + 0.45 * nl.y) + DUSK * light.g * max(dot(nl, DUSK_WAY) + 0.25, 0.0);
  // Leaves seen against the star let some of it through; their wax gives some back toward the eye.
  vec3 behind = uStarCol * light.r / max(dot(uStar.xyz - p, uStar.xyz - p), 1.0);
  vec3 through = behind / (1.0 + behind.r * 0.16) * vec3(0.62, 0.8, 0.16) * (0.12 + 0.5 * pow(max(dot(-v, to), 0.0), 3.0));
  vec3 col = albedo * (star + sky) * hollow + albedo * through;
  col += star * 0.06 * pow(max(dot(nl, normalize(v + to)), 0.0), 24.0) * hollow;
  col += uSky * light.g * 0.02 * pow(1.0 - clamp(dot(nl, v), 0.0, 1.0), 4.0);
  gl_FragColor = vec4(throughAir(col), 1.0);
}
`,dc=`
${T}
${Y}
${rc}
${lc}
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
  float hollow = mix(1.0, 1.0 - smoothstep(0.3, 1.05, big.x), nearBig * 0.85);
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
    float edge = 1.0 - smoothstep(-1.2, 0.8, gap);
    // Down a gap one sees its walls of leaves lit gold from above, the more so the nearer one looks along it to the star.
    float along = max(dot(eyeWay(), way), 0.0);
    vec3 walls = uStarCol / d2 * vec3(0.55, 0.62, 0.3) * (0.004 + 0.03 * pow(along, 40.0)) * (0.5 + noise2(p.xz * 0.11));
    float straight = pow(along, 900.0);
    col = mix(col, walls + uStarCol / d2 * straight * 2.0, edge);
    // Leaves at a gap's lip catch a little of what comes through it.
    col += albedo * uStarCol / d2 * 0.012 * (1.0 - smoothstep(0.0, 5.0, gap));
  }
  gl_FragColor = vec4(throughAir(col), 1.0);
}
`,el=new rt,tl=new x;function nl(e,t){let n=tc();t.uniforms.uMorph={value:Array.from({length:12},(t,n)=>new ae(.8,.97).multiplyScalar(e.ranges[Math.min(n,e.depth)]))};let r=new d(n,t);r.frustumCulled=!1,r.renderOrder=10;let i=n.getAttribute(`aNode`);return{mesh:r,select(t,r){tl.multiplyMatrices(t.projectionMatrix,t.matrixWorldInverse),el.setFromProjectionMatrix(tl,t.coordinateSystem,t.reversedDepth),n.instanceCount=e.select(t.position,el,r,i.array),i.needsUpdate=!0,i.clearUpdateRanges(),i.addUpdateRange(0,n.instanceCount*4)}}}function rl(e,t,n){let r={...e,...t},i=(e,t,n=0)=>new N({uniforms:r,vertexShader:e+nc,fragmentShader:t,side:n}),a=n.info.grids.roof.half,o=new ec(n.info.grids.far.half,10,(e,t)=>rn(n,e,t),30),s=new ec(a,7,(e,t)=>n.top.at(e,t),16,60),c=new ec(a,7,(e,t)=>n.under.at(e,t),18,60);return{earth:nl(o,i(ac,oc)),top:nl(s,i(sc,uc)),under:nl(c,i(cc,dc,1))}}var $=Math.PI*2;function il(e,t){let n=[];for(let[r,i]of[...t].sort((e,t)=>e[0]-t[0])){let[t,a]=n[n.length-1]??[-1,-$];i>a&&n.push([Math.max(Math.round(r/$*e),t+1),i])}let[r,i]=[n[0],n[n.length-1]],a=[[i[0]-e,i[1]-$],...n,[r[0]+e,r[1]+$]],o=0;return Array.from({length:e+1},(e,t)=>{for(;a[o+1][0]<t;)o++;let[n,r]=a[o],[i,s]=a[o+1];return r+(s-r)*(t-n)/(i-n)})}function al(e,t,n){let r=Math.ceil(rr(e)/n)+1,i=new Float32Array(r*(t+1)*3),a=new Float32Array(r*(t+1)*2);for(let o=0;o<r;o++){let r=-10+o*n,[s,c]=dn(e,r),l=il(t,e.buttresses.map((e,t)=>[e,nr(e,t,Math.max(r,0))]));for(let n=0;n<=t;n++){let u=l[n],d=er(e,r,u),f=o*(t+1)+n;i.set([s+Math.cos(u)*d,r,c+Math.sin(u)*d],f*3),a.set([(u+e.twist*$*(Math.max(r,0)/e.fork))*e.radius,r],f*2)}}return sl(i,a,r,t)}function ol(e,t,n,r,i){let a=new y(e.map(([e,t,n])=>new F(e,t,n)),!1,`centripetal`),o=e=>a.getPoint(e),s=new Float32Array((r+1)*(n+1)*3),c=new Float32Array((r+1)*(n+1)*2),l=0,u=new F(1,0,0);for(let e=0;e<=r;e++){let a=e/r,d=o(a),f=o(Math.min(a+.01,1)).sub(o(Math.max(a-.01,0))).normalize();u=u.sub(f.clone().multiplyScalar(u.dot(f))).normalize();let p=new F().crossVectors(u,f),m=t[0]+(t[1]-t[0])*a**.8;e>0&&(l+=d.distanceTo(o((e-1)/r)));for(let t=0;t<=n;t++){let r=t/n*$,o=m*(1+.11*un(i,r*2,a*9)+.07*un(i+5,r,a*31)),f=e*(n+1)+t;s.set([d.x+(u.x*Math.cos(r)+p.x*Math.sin(r))*o,d.y+(u.y*Math.cos(r)+p.y*Math.sin(r))*o,d.z+(u.z*Math.cos(r)+p.z*Math.sin(r))*o],f*3),c.set([r*m,l],f*2)}}return sl(s,c,r+1,n)}function sl(e,t,n,r){let i=[];for(let e=0;e<n-1;e++)for(let t=0;t<r;t++){let n=e*(r+1)+t,a=n+r+1;i.push(n,a,n+1,n+1,a,a+1)}let a=new p;return a.setAttribute(`position`,new m(e,3)),a.setAttribute(`aBark`,new m(t,2)),a.setIndex(i),a.computeVertexNormals(),a.computeBoundingSphere(),a}function cl(e,t){let n=new Float32Array(t*(e+1)*3),r=new Float32Array(t*(e+1)*2),i=il(e,W.map(e=>[e,e]));for(let a=0;a<t;a++){let o=(a/(t-1))**1.6;for(let t=0;t<=e;t++){let s=i[t],c=ir(o,s),l=a*(e+1)+t;n.set([Math.cos(s)*c,o-ar,Math.sin(s)*c],l*3),r.set([s,o],l*2)}}return sl(n,r,t,e)}var ll=`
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
`,ul=`
${T}
${Y}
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
  return vec2(1.0 - smoothstep(w * 0.25, w, t), i);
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
  // The light a waking seed sends out climbs the furrows, and the moss in them keeps some of it.
  vec2 woken = waking(p);
  col += vec3(0.03, 0.36, 0.27) * (1.0 - 0.85 * crest) * (0.55 * woken.x + (0.02 + 0.13 * clamp(moss, 0.0, 1.0)) * woken.y * exp(-p.y / 170.0)) * (0.4 + 0.6 * fibre);
  col += vec3(0.65, 0.33, 0.054) * returning(p) * (0.18 + crest) * (0.5 + moss);
  col += wellAir(p);
  gl_FragColor = vec4(throughAir(col), 1.0);
}
`,dl=1300,eu=650;function tu(e,t,n){let i=new N({uniforms:{...e,...t},vertexShader:ll,fragmentShader:ul}),a=n.info.great.map(e=>({near:new d(al(e,96,9),i),far:new d(al(e,32,26),i),at:new F(e.at[0],400,e.at[1])})),o=n.info.great.flatMap(e=>e.boughs.map((t,n)=>ol(t.points,t.radius,14,30,e.seed+n))),s=ru(n,o,i.uniforms),c=new d(r(o),i),l=n.info.lesser.length,u=new le(cl(32,22),i,l),f=new le(cl(10,7),i,l);for(let e of[u,f])e.instanceMatrix.setUsage(w),e.frustumCulled=!1;let p=n.info.lesser.map(e=>new x().makeRotationY(sr(e)).scale(new F(e.radius,or(e),e.radius)).setPosition(e.at[0],0,e.at[1])),m=n.info.lesser.map(e=>new F(e.at[0],300,e.at[1]));return{great:a,boughs:c,leaves:s,lesserNear:u,lesserFar:f,update(e){let t=e.position;for(let e=0;e<a.length;e++){let n=a[e],r=n.at.distanceTo(t)<dl;n.near.visible=r,n.far.visible=!r}let n=0,r=0,i=eu*eu;for(let e=0;e<m.length;e++){let a=m[e],o=a.x-t.x,s=a.y-t.y,c=a.z-t.z;o*o+s*s+c*c<i?u.setMatrixAt(n++,p[e]):f.setMatrixAt(r++,p[e])}u.count=n,f.count=r,n>0&&(u.instanceMatrix.clearUpdateRanges(),u.instanceMatrix.addUpdateRange(0,n*16),u.instanceMatrix.needsUpdate=!0),r>0&&(f.instanceMatrix.clearUpdateRanges(),f.instanceMatrix.addUpdateRange(0,r*16),f.instanceMatrix.needsUpdate=!0)}}}var nu=10;function ru(e,t,n){let r=[],i=[],a=[],o=(e,t)=>{e.forEach((n,o)=>{let s=r.length/3;n.forEach((n,a)=>{r.push(n.x,n.y,n.z),i.push(o/(e.length-1),a*2-1,t)}),o&&a.push(s-2,s-1,s,s,s-1,s+1)})},s=([e,t,n],r,i,a,s)=>{for(let c=0;c<a;c++){let a=i+c*2.4,l=r*(.85+.4*Math.sin(c*7.4+i)),[u,d]=[Math.cos(a),Math.sin(a)];o(Array.from({length:s+1},(r,i)=>{let a=i/s,o=l*(a-.12*a*a),c=l*(1.25*a-(1.35+.3*d)*a*a),f=l*.21*Math.sin(Math.PI*Math.min(.06+.94*a**.7,1)),p=r=>new F(e+o*u-r*f*d,t+c-Math.abs(f)*.35,n+o*d+r*f*u);return[p(-1),p(1)]}),a%$)}},c=(e,t,n,r,i,a)=>o(Array.from({length:6},(o,s)=>{let c=s/5,[l,u]=[Math.cos(a),Math.sin(a)],d=i/2*(1-.55*c);return[new F(e-d*l,t-c*r,n-d*u),new F(e+d*l,t-c*r,n+d*u)]}),nu+a%$);for(let{points:n,radius:r,seed:i,root:a}of cn(e)){t.push(ol(n,r,a?8:22,a?11:72,i));let e=r[0];if(a){s(n[2],e*1.8,i,8,4),s(n[3],e*1.3,-i,6,4);continue}let o=new y(n.map(([e,t,n])=>new F(e,t,n)),!1,`centripetal`);for(let t=1;t<90;t++){let n=o.getPoint(t/90),r=e*(1-.46*(t/90)**.8),a=.5+.5*Math.sin(t*12.9+i);a>.3&&c(n.x+Math.sin(t*5.1)*r*.5,n.y-r*.35,n.z+Math.cos(t*5.1)*r*.5,Math.min(n.y*.5,e*(.75+2.6*a**4)),e*(.22+.34*a),t*1.7)}for(let t=1;t<n.length;t++){let[r,i,a]=n[t-1],[o,c,l]=n[t];for(let u=0;u<3;u++){let d=u/3,f=r+u*73,p=e*(1-.46*((t-1+d)/(n.length-1))**.8);s([r+(o-r)*d,i+(c-i)*d+p*.76,a+(l-a)*d+Math.sin(f)*p*.6],e*(.79+.37*Math.cos(f)),f,13,7)}}}let l=new p;l.setAttribute(`position`,new h(r,3)),l.setAttribute(`aVein`,new h(i,3)),l.setIndex(a);let u=new d(l,new N({uniforms:n,side:2,alphaToCoverage:!0,blending:5,blendSrc:201,blendDst:205,vertexShader:`
      attribute vec3 aVein;
      uniform float uTime;
      varying vec3 vP, vLeaf;
      void main() {
        vLeaf = aVein;
        vP = position;
        float gust = sin(position.x * 0.028 + uTime * 1.43 + aVein.z);
        vP.xz += aVein.x * aVein.x * vec2(1.4, 0.65) * gust * (aVein.z > 9.0 ? 1.8 : 1.0);
        gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(vP, 1.0);
      }`,fragmentShader:`${T}
      ${Y}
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
        vec3 c = leaf * (0.24 + 0.4 * t) * (1.0 + 0.4 * own) * (1.0 - 0.35 * (1.0 - smoothstep(0.0, 0.5, s))) + leaf * vec3(2.0, 1.5, 0.6) * through * (0.3 + 0.7 * t);
        c += leaf * starOn(vP, normalize(to), starSeen(vP)) * 0.7;
        // Where the light has come back the young ends of the leaves turn to gold.
        c = mix(c, c * 1.3 + vec3(0.30, 0.25, 0.045) * t * t * (0.5 + 0.8 * own), returning(vP));
        // The threads lie in each other's shade, deepest where they leave the bark.
        if (hangs) c *= (0.25 + 0.75 * thread) * mix(0.12, 0.8, smoothstep(0.02, 0.6, t)) * (0.6 + 0.4 * sin(vLeaf.y * 69.0 + own * 56.0));
        gl_FragColor = vec4(hazeTo(c, cameraPosition, vP) * fills, fills);
      }`}));return u.renderOrder=1,u}var iu=1900,au=120,ou=97,su=[{x:-160,z:260,y:64,round:210,speed:11,span:3.4,count:7},{x:420,z:-120,y:96,round:260,speed:12,span:3.4,count:8},{x:0,z:0,y:190,round:130,speed:15,span:8,count:13,woken:!0},{x:30,z:-20,y:330,round:190,speed:18,span:11,count:17,woken:!0},{x:-20,z:10,y:520,round:250,speed:21,span:14,count:19,woken:!0},{x:180,z:-90,y:90,round:120,speed:12,span:4,count:9,woken:!0}],cu=(e,t,n)=>e+(t-e)*n,lu=class e{land;voyager;group;garden;air;surfaces;trees;birds;pads;fungi;machine;scenery;tmpV=new F;constructor(e,t,n,r,i,a,o,s,c,l,u){this.land=e,this.voyager=t,this.group=n,this.garden=r,this.air=i,this.surfaces=a,this.trees=o,this.birds=s,this.pads=c,this.fungi=l,this.machine=u,this.scenery={group:n,shell:[u.group,...o.great.map(e=>e.far)],bounds:new de(new F(0,700,0),9e3),basin:[0,1e9,0,26],mirrorBelow:iu,mirrors:e=>{a.top.mesh.visible=l.mesh.visible=!e,t.mirrored(e)}}}static async load(t){let[n,r]=await Promise.all([an(),i.load(t)]),o=ia(n,q),s=new D,c=rl(t,o,n),l=tu(t,o,n),u=ls(t,o,n),d=ca(t,o,n),f=oe({...t,...o},su,`bird`,`${T}${Y}varying vec3 vP;`,`hazeTo(vec3(0.62, 0.58, 0.5) * (0.5 * starOn(vP, vec3(0.0, 1.0, 0.0), starSeen(vP)) + uAmb * (1.2 + 0.5 * n.y)), cameraPosition, vP)`),p=uo(t,o,n,q),m=eo(t,o,n,q);s.add(c.earth.mesh,c.under.mesh,c.top.mesh,p.group);for(let e of l.great)s.add(e.near,e.far);return s.add(l.boughs,l.leaves,l.lesserNear,l.lesserFar,u.group,d.mesh,f.mesh,m.mesh),s.add(r.object,a(t)),new e(n,r,s,o,t,c,l,f,p,m,u)}update(e,t){let{land:n,garden:r}=this,i=t.position,[a,o,s]=n.info.star.at,c=n.info.star.sway,l=e.time/ou*Math.PI*2;r.uStar.value.set(a+Math.cos(l)*c,o+Math.sin(l*2)*c*.15,s+Math.sin(l)*c*.7,n.info.star.radius),this.machine.star.position.set(r.uStar.value.x-a,r.uStar.value.y-o,r.uStar.value.z-s),r.uOpen.value=e.open;let u=n.top.at(i.x,i.z),d=n.under.at(i.x,i.z),f=u>60&&Math.hypot(i.x,i.z)<n.info.wall.foot+200,p=1-j(e.open*.8,e.open,Math.hypot(i.x,i.z)),m=f?(1-Math.min(Math.max((i.y-d+30)/(u-d+60),0),1))*(1-p*j(450,1080,i.y)):0,h=m>0&&i.y<iu;this.scenery.mirrorBelow=h?iu:-1/0,this.surfaces.earth.select(t,h),this.surfaces.top.select(t,h),this.surfaces.under.select(t,h),this.trees.update(t);let g=j(155,420,e.open);this.birds.wake(g),this.pads.open(e.woken,g),this.fungi.noon(g),e.woken.forEach((e,t)=>void(r.uSeeds.value[t].z=e*au));let _=0;for(let t of e.woken)_+=j(0,7,t)/e.woken.length;let v=(e,t,n,r)=>cu(e,cu(cu(t,n,_),r,g),m),y=this.air;y.uB0.value.setScalar(v(B.k,V.k,H.k,U.k)),y.uH0.value=v(B.height,V.height,H.height,U.height),y.uGlow0.value.setRGB(v(B.glow[0],V.glow[0],H.glow[0],U.glow[0]),v(B.glow[1],V.glow[1],H.glow[1],U.glow[1]),v(B.glow[2],V.glow[2],H.glow[2],U.glow[2])),y.uAmb.value.setRGB(v(B.ambient[0],V.ambient[0],H.ambient[0],U.ambient[0]),v(B.ambient[1],V.ambient[1],H.ambient[1],U.ambient[1]),v(B.ambient[2],V.ambient[2],H.ambient[2],U.ambient[2])),y.uShelter.value.set(v(B.shelter[0]*g,V.shelter[0],H.shelter[0],U.shelter[0]),v(B.shelter[1]*g,V.shelter[1],H.shelter[1],U.shelter[1]),v(B.shelter[2]*g,V.shelter[2],H.shelter[2],U.shelter[2]),v(B.shelter[3]*g,V.shelter[3],H.shelter[3],U.shelter[3])),y.uCanopyFront.value=e.open*5-85,y.uB1.value.setScalar(v(B.veil,V.veil,H.veil,U.veil)),y.uGlow1.value.setRGB(v(B.veilGlow[0],V.veilGlow[0],H.veilGlow[0],U.veilGlow[0]),v(B.veilGlow[1],V.veilGlow[1],H.veilGlow[1],U.veilGlow[1]),v(B.veilGlow[2],V.veilGlow[2],H.veilGlow[2],U.veilGlow[2]));let b=this.tmpV.set(a,520,s).sub(i).normalize();y.uCast.value.set(b.x,b.y,b.z,13);let x=m*(1-.8*g);y.uToward.value.setRGB(1+6.6*x,1+1.9*x,1+.7*x);let S=m*(1-g);y.uAway.value.setRGB(1-.45*S,1-.1*S,1+.05*S);let C=e.voyager,w=r.uStar.value,T=this.tmpV.set(w.x-C.x,w.y-C.y,w.z-C.z),E=Math.max(T.lengthSq(),1),ee=aa(n,e.open,C.x,C.y,C.z);y.uSunDir.value.copy(T.normalize());let D=r.uStarCol.value,O=ee/(E+D.x/9);y.uSunCol.value.setRGB(D.x*O,D.y*O,D.z*O);let k=this.voyager.object;k.position.set(C.x,C.y,C.z),k.rotation.set(C.pitch,C.heading,C.bank,`YXZ`),this.voyager.apply(C.pose),this.group.updateMatrixWorld()}},uu=520,du=e=>e.flatMap(({x:e,z:t},n)=>Array.from({length:uu},(r,i)=>{let a=e=>z(i*7+e,n+40),o=14+460*a(1)**.9,s=a(2)*7;return[e+Math.cos(s)*o,1.5+(5+o*.24)*a(3)**3,t+Math.sin(s)*o,.5+.7*a(4),n,o]})),ed=async(r,i,a)=>{let c=new t(r,{...n[i],shaftSteps:0,shadowMap:16,turns:!0,reflection:.31,anisotropy:4,sea:{mirror:7,shade:0}}),l=await lu.load(c.shared),u=li(l.land),d=ui(u,a);at(u,d,it);let f=ut(l.scenery.group,u.plan.ears,`#ffda83`),p=dt(oi,26,`#ffe7a2`);p.group.rotation.y=.29,l.scenery.group.add(p.group);let m=s(c,du(u.plan.ears.map(e=>e.at)),{tint:`#ffd257`,far:420,sway:2});return c.setWorld(tn,l.scenery),{world:u,state:d,pipeline:c,sights:[A(...l.land.info.star.at),...u.plan.ears.map(e=>e.at)],get ready(){return c.ready},save:e=>ot(d,e),draw({camera:t,eye:n,pose:i,dt:a}){let{time:s,scene:h,voyager:g}=d;e(t,n),f(d,t.position);let _=u.plan.ears.map(e=>d.ears.get(e.id).latched?s-d.ears.get(e.id).lit:0);m(_.map(e=>e*60));let v=h.open/420*lt(t.position,p.group.position,26);p.group.visible=v>0,p.group.scale.setScalar(v),p.update(s,1,!0),l.update({time:s,open:h.open,woken:_,voyager:{...g.at,...o(g.lie),pose:i}},t),l.voyager.light(r,c.scene),c.render(t,s,a,{x:g.at.x,z:g.at.z,heading:Math.atan2(g.lie.fwd.z,g.lie.fwd.x),onWater:g.body.touching===`water`,halfLength:2.5})}}};export{ed as open};