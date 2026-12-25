import{C as e,S as t,a as n,b as r,c as i,f as a,g as o,h as s,m as c,n as l,r as u,t as d,x as f,y as p}from"./model-T---qIo_.js";import{$ as m,B as h,Bt as g,Cn as _,F as v,Gn as y,K as b,Kn as ee,L as te,Mt as x,On as S,Pt as ne,R as C,Rt as w,Tn as re,U as ie,Ut as ae,V as oe,Z as se,cn as T,d as ce,dt as E,er as le,et as D,f as ue,ft as de,g as O,gt as et,h as tt,k,ln as nt,lt as rt,mt as it,nr as at,nt as A,rt as ot,sn as st,tr as j,tt as ct,u as lt,un as ut,ut as dt,v as en,x as tn,zn as M,zt as N}from"./index-B0PucOog.js";import{t as nn}from"./shot-Bm_fwpO1.js";import{t as rn}from"./flock-Dbl34uHE.js";import{t as an}from"./ranges-4EMVy29k.js";var on=Math.PI/180,sn={name:`Helios Forge`,hour:`eclipse`,sun:{azimuth:-90*on,elevation:22*on,color:[3,2.85,2.64],size:.03,disc:40,hidden:!0},ambient:[.064,.074,.098],ground:[.034,.034,.034],haze:{extinction:[19e-5,192e-6,196e-6],height:900,albedo:[1,1,1],g:.6,cast:{toward:[1.35,1.02,.78],away:[.78,.94,1.24],close:2}},sky:{file:`sky/w6-pall.jpg`,sunU:.5,below:2,gain:.3},water:{absorb:[.5,.4,.36],scatter:[2e-4,3e-4,4e-4],ripple:.04,wind:1.2,gust:420,swell:{amplitude:.05,length:46,heading:1.4},rain:0},bake:1,grade:{exposure:1.3,contrast:.32,saturation:1.16,shadows:[.81,.96,1.09],highlights:[1.12,1,.83],bloom:.02,vignette:.22,film:1.38},hours:{"first-light":{sun:{color:[12,11.5,10.7]},ambient:[.36,.375,.395],sky:{file:`sky/w6-pall.jpg`,sunU:.5,below:2,gain:.5},haze:{extinction:[15e-5,152e-6,156e-6],g:.12},grade:{exposure:1.25}},sun:{sun:{color:[5.1,4.85,4.5]},ambient:[.34,.36,.385],ground:[.07,.072,.076],sky:{file:`sky/w6-pall.jpg`,sunU:.5,below:2,gain:.85},haze:{extinction:[14e-5,142e-6,145e-6]},grade:{exposure:.82,bloom:.03}},daylight:{sun:{color:[10.4,7.7,5]},ambient:[.6,.67,.8],ground:[.5,.44,.37],haze:{extinction:[6e-5,63e-6,68e-6],g:.4},sky:{file:`sky/w6-day.jpg`,sunU:.5,below:2,gain:2.5,tint:[1.12,1.02,.94]},water:{scatter:[.01,.022,.029]},grade:{exposure:.92,contrast:.34,saturation:1.24,shadows:[.93,.99,1.05],bloom:.03}}}},cn={eclipse:{seam:105e4,ring:2e5,glow:0,rake:12e6,skyLit:[.42,.45,.49],windows:1,sun:0,torn:0},"first-light":{seam:0,ring:0,glow:2.5,rake:0,skyLit:[.42,.45,.49],windows:1,sun:0,torn:0},sun:{seam:0,ring:0,glow:.42,rake:0,skyLit:[1.45,1.46,1.46],windows:.24,sun:1,torn:1},daylight:{seam:0,ring:0,glow:.8,rake:0,skyLit:[.75,.86,.98],windows:.04,sun:1,torn:5}},ln=A(0,820,0),un=-36*Math.PI/180,dn={r:390,top:-20*Math.PI/180},er=1150,tr={middle:1,most:2.4},nr=1,rr={bowl:`bowl`,hammers:`bowl`,landing:`bowl`,pier:`bowl`,skin:`ballW`,tally:`bowl`,rim:`bowl`,rest:`bowl`,arms:`bowl`,lip:`bowl`,ballW:`ballW`,clawW:`ballW`,ballE:`ballE`,clawE:`ballE`,armW:`armW`,armE:`armE`,gap:`gap`,beat:`beat`},ir=e=>ie(se(e,A(1,0,0)),se(e,A(0,1,0)),se(e,A(0,0,1)));function ar({info:e,bin:t}){let n={bowl:[],ballW:[],ballE:[],armW:[],armE:[],gap:[],beat:[]};for(let r of e.sets){let e=rr[r.set];if(!e)continue;let i=new Float32Array(t,r.at[0],r.at[1]),a=new Float32Array(t,r.size[0],r.size[1]),o=new Int16Array(t,r.quat[0],r.quat[1]);for(let t=0;t<r.n;t++){let[s,c,l]=[a[t*3],a[t*3+1],a[t*3+2]],[,u,d]=[s,c,l].sort((e,t)=>e-t);if(u<tr.middle||d<tr.most)continue;let f={x:o[t*4]/32767,y:o[t*4+1]/32767,z:o[t*4+2]/32767,w:o[t*4+3]/32767};n[e].push({at:A(i[t*3],i[t*3+1],i[t*3+2]),size:A(s,c,l),rot:ir(f),is:r.set})}}return n}function or(e,t,n,r,i=A(1,1,1)){let[a,o]=[Math.cos(r),Math.sin(r)];return(e[t]??[]).map(([e,s,c,l,u,d])=>{let[f,p,m]=[e*i.x,s*i.y,c*i.z];return{at:v(n,A(f*a+m*o,p,-f*o+m*a)),size:A(l*i.x,u*i.y,d*i.z),rot:A(0,r,0),is:t}})}function sr({info:e,bin:t,kit:n}){let r={bowl:[],ballW:[],ballE:[],armW:[],armE:[],gap:[],beat:[]};for(let t of e.parts){let e=rr[t.set];e&&n[t.part]&&r[e].push(...or(n,t.part,A(...t.at),t.yaw,A(...t.scale)))}let{houses:i}=e,a=new Float32Array(t,i.at[0],i.at[1]),o=new Float32Array(t,i.yaw[0],i.yaw[1]),s=new Float32Array(t,i.scale[0],i.scale[1]),c=new Uint8Array(t,i.kind[0],i.kind[1]);for(let e=0;e<i.n;e++)r.bowl.push(...or(n,i.kinds[c[e]],A(a[e*3],a[e*3+1],a[e*3+2]),o[e],A(s[e*3],s[e*3+1],s[e*3+2])));return r}function cr(e,t){let n=e.map(({prof:e,a0:t,a1:n})=>({edges:e.slice(1).map(([t,n],r)=>{let[i,a]=e[r],o=t-i,s=n-a;return{start:i,floor:a-nr,dr:o,dy:s,length2:o*o+s*s||1}}),whole:n-t>6.28,a0:t,a1:n})),r=Math.max(...e.flatMap(e=>e.prof.map(([e])=>e))),[i,a]=[Math.min(...e.flatMap(e=>e.prof.map(([,e])=>e))),Math.max(...e.flatMap(e=>e.prof.map(([,e])=>e)))];return{is:t,at:A(0,(i+a)/2,0),radius:Math.hypot(r,(a-i)/2)+nr,near(e,t){let r=Math.hypot(e.x,e.z),i=(Math.atan2(e.x,-e.z)+2*Math.PI)%(2*Math.PI),a=1/0,o=0,s=1;for(let{edges:t,whole:c,a0:l,a1:u}of n)if(!(!c&&(i<l||i>u)))for(let n of t){let t=r-n.start,i=e.y-n.floor,c=C((t*n.dr+i*n.dy)/n.length2,0,1),l=t-n.dr*c,u=i-n.dy*c,d=l*l+u*u;d<a&&(a=d,o=l,s=u)}let c=Math.sqrt(a),l=o/(c||1)/(r||1);return t.x=l*e.x,t.y=s/(c||1),t.z=l*e.z,c-nr}}}function lr(e){let t=t=>{let n=Math.hypot(t.x,t.y,t.z),r=Math.asin(C(t.y/n,-1,1)),i=75-e*t.x,a=Math.max(Math.abs(n-598)-3.5,i,n*Math.sin(un-r)),o=Math.max(Math.abs(n-dn.r)-3,i,n*Math.sin(r-dn.top));return Math.min(a,o)},n=.5;return{is:`plate`,at:v(ln,A(e*600*.5,0,0)),radius:690,near(e,r){let i=A(e.x-ln.x,e.y-ln.y,e.z-ln.z),a=t(i),o=A(t(A(i.x+n,i.y,i.z))-t(A(i.x-n,i.y,i.z)),t(A(i.x,i.y+n,i.z))-t(A(i.x,i.y-n,i.z)),t(A(i.x,i.y,i.z+n))-t(A(i.x,i.y,i.z-n))),s=Math.hypot(o.x,o.y,o.z)||1;return Object.assign(r,A(o.x/s,o.y/s,o.z/s)),a}}}function ur(e,t,n){let r=A(t.x-e.x,t.y-e.y,t.z-e.z),i=r.x*r.x+r.y*r.y+r.z*r.z;return{is:`leg`,at:A((e.x+t.x)/2,(e.y+t.y)/2,(e.z+t.z)/2),radius:Math.sqrt(i)/2+n,near(t,a){let o=C(((t.x-e.x)*r.x+(t.y-e.y)*r.y+(t.z-e.z)*r.z)/i,0,1),s=A(t.x-e.x-r.x*o,t.y-e.y-r.y*o,t.z-e.z-r.z*o),c=Math.hypot(s.x,s.y,s.z)||1;return Object.assign(a,A(s.x/c,s.y/c,s.z/c)),c-n}}}var dr=Math.PI/180,ei=(e,t,n)=>A(e*Math.sin(t*dr),n,-e*Math.cos(t*dr)),P=e=>Math.max(er,780+e+60)-er,ti=1e7,ni={x:{pivot:{at:A(0,-1e7,0),axis:A(0,0,1)},angle:0},y:{pivot:{at:A(-1e7,0,0),axis:A(0,0,1)},angle:0}},F={x:e=>-e/ti,y:e=>e/ti},ri=42,ii=[{id:`instructions`,text:`Something keeps the sun dark. Find it.`},{id:`ball`,text:`A ball of iron round their sun. One slit of it lights the forge.`},{id:`hammers`,text:`Eleven hammers, one beat. Feet, trains and steam all keep it.`},{id:`kept`,text:`The beat is kept up here, on foot, over the light.`},{id:`tally`,text:`A tile for every life given to the work. The next pegs are in.`},{id:`skin`,text:`Four of them work up here. Only they have seen it.`},{id:`listen`,text:`They have stopped to listen. The hammers are losing the beat.`},{id:`silence`,text:`Nine hundred years of one beat. Then this.`},{id:`cold`,text:`The kiln is going cold. Nothing more will be made here.`},{id:`jaws`,text:`The steam that drove the hammers is free. The jaws take it.`},{id:`day`,text:`Day, down through their smoke. Not one of them has seen it.`},{id:`lip`,text:`They shade their eyes with two hands, and keep looking.`},{id:`chose`,text:`Recorded: they chose to make. It cost them the sun.`}];function ai(e){let{info:t}=e,n=t.hammers,r=A(...n.along),i=A(...n.right),a=A(...n.at),o=(e,t,n)=>v(v(v(a,m(r,e)),m(i,t)),A(0,n,0)),s=Array.from({length:n.n},(e,t)=>o(t*n.step,0,0)),c=ar(e),l=sr(e),u=e=>[...c[e],...l[e]],d=e=>t.struts.map(t=>ur(A(t.a[0]+Math.sign(t.a[0])*P(e),t.a[1],t.a[2]),A(...t.b),ri)),f=t.parts.filter(e=>e.set===`ram`&&e.part===`hammer_ram`).map((t,n)=>({id:`ram-${n}`,...ni.y,solids:or(e.kit,t.part,A(...t.at),t.yaw,A(...t.scale))}));return{id:`helios`,parts:[{id:`bowl`,solids:u(`bowl`),shapes:[cr(t.rings.filter(e=>e.set===`bowl`),`tread`),cr(t.rings.filter(e=>e.set===`tally`),`tally`)]},{id:`ballW`,...ni.x,solids:u(`ballW`),shapes:[lr(-1)]},{id:`ballE`,...ni.x,solids:u(`ballE`),shapes:[lr(1)]},{id:`armW`,...ni.x,solids:u(`armW`)},{id:`armE`,...ni.x,solids:u(`armE`)},{id:`gap`,solids:u(`gap`)},{id:`beat`,solids:u(`beat`)},{id:`legs`,solids:[],shapes:d(0)},{id:`legs-out`,solids:[],shapes:d(850)},...f],ears:[{id:`beat`,part:`beat`,at:A(0,1013,-292),job:`beat`,reach:650,latchSeconds:3,tone:65},{id:`jaws`,part:`bowl`,at:ei(3014,0,929),job:`jaws`,reach:420,latchSeconds:4,tone:49}],places:[{id:`pier`,at:o(350,0,60),half:A(560,120,560)},{id:`walk`,at:A(0,1012,-260),half:A(75,30,60)},{id:`tally`,at:ei(2140,216,385),half:A(140,30,140)},{id:`crown`,at:A(0,1400,0),half:A(420,120,420)},{id:`lip`,at:ei(3015,351,920),half:A(260,80,260)}],words:ii,start:{at:A(620,1270,-2900),yaw:Math.PI+.23,mode:`air`,pace:60},bound:{at:A(0,0,0),radius:4600},sun:A(0,Math.sin(22*dr),-Math.cos(22*dr)),info:t,anvils:s,along:r,right:i,pier:o,lip:ei(3014,351,905)}}var oi=1.5;function si(e){let t=e-Math.floor(e);return Math.max(0,Math.min(1,(t-.48)/.19,(.97-t)/.14))}function ci(e){let t=e-Math.floor(e);if(t>.71)return((t-.71)/.29)**2.25;let n=Math.min(1,Math.max(0,(t-.05)/.51));return 1-n*n*(3-2*n)}var li=3,ui=.36,di=.6,ea={after:4,over:14},ta={after:2,over:32},na=6,ra=(e,t)=>!e.story.beats.has(t)&&!!e.story.beats.add(t),ia=e=>e-Math.floor(e),aa=(e,t)=>e<40?0:e<250?D((e-40)/210):e<850?1+D((e-250)/600):2+D(t/na),I=(e,t,n,r)=>({cut:e,position:t,gaze:b(ct(n,t)),fov:r}),oa=I(1,A(1665,928,2565),A(-560,-30,900),50),sa=I(2,A(980,1160,520),A(380,820,0),58),ca=I(3,A(-2350,800,1e3),A(0,420,1180),52),la=I(4,A(0,61,1575),A(0,545,0),64),ua=I(5,A(-475,917.5,-3e3),A(130,345,0),60);function da(e){let t=e.scene,{act:n}=e.story;if(n===`stopping`||n===`silence`&&t.stopped!==void 0&&e.time-t.stopped<ea.after+2)return oa;if(!(n!==`after`||t.light>=3))return t.light>=2.15?ua:t.light>=1.15?la:t.open>30?ca:sa}function eo(e,t,n){let r=t.scene,{act:i}=t.story;if(i===`visit`){let i=t.ears.get(`beat`)?.held??0;r.rate=te(r.rate,1-.25*C(i/li,0,1),3,n),i>1&&ra(t,`listening`)&&O(e,t,`listen`)}if(i===`stopping`){r.rate=Math.max(ui*.9,(1+t.story.since/li)**-1.4*.75);let e=ia(r.beat+r.rate*n/oi);if(r.rate<=ui&&e>=di&&ia(r.beat)<di){r.beat=Math.floor(r.beat)+di,r.rate=0,r.stopped=t.time,t.story={...t.story,act:`silence`,since:0};return}}r.beat+=r.rate*n/oi}function to(e,t){for(let n of t.events)n.kind===`enter`&&(n.place===`pier`&&t.story.act===`visit`&&O(e,t,`hammers`),n.place===`walk`&&t.story.act===`visit`&&O(e,t,`kept`),n.place===`tally`&&O(e,t,`tally`))}function no(e,t){let n=t.scene,{act:r}=t.story;for(let n of t.events)n.kind===`latched`&&(n.ear===`beat`&&r===`visit`&&(t.story={...t.story,act:`stopping`,since:0}),n.ear===`jaws`&&r===`silence`&&(t.story={...t.story,act:`after`,since:0},O(e,t,`jaws`)));if(n.stopped!==void 0){let r=t.time-n.stopped-ea.after;n.work=1-D(r/ea.over),r>-ea.after+4.5&&O(e,t,`silence`),n.work<.4&&O(e,t,`cold`)}if(t.story.act!==`after`)return;let i=t.story.since;n.open=850*D((i-ta.after)/ta.over);let a=i-ta.after-ta.over;n.light=aa(n.open,Math.max(0,a)),t.angles.set(`ballW`,F.x(-n.open)),t.angles.set(`ballE`,F.x(n.open)),t.angles.set(`armW`,F.x(-P(n.open))),t.angles.set(`armE`,F.x(P(n.open))),n.open>=60&&t.gone.add(`gap`).add(`beat`),n.open>=425&&t.gone.add(`legs`).delete(`legs-out`),n.light>1.05&&O(e,t,`day`),n.light>2.3&&O(e,t,`lip`),n.light>=3&&ra(t,`chose`)&&O(e,t,`chose`)}function ro(e,t){let{act:n,beats:r}=t.story;if(t.voyager.mode!==`adrift`){if(n===`visit`)return{id:`beat`,ear:`beat`,label:`Quiet the hammers`,at:e.ears.find(e=>e.id===`beat`).at};if(n===`silence`)return t.scene.work<.6?{id:`jaws`,ear:`jaws`,label:`Open the jaws from the rim`,at:e.ears.find(e=>e.id===`jaws`).at}:void 0;if(n===`after`)return r.has(`chose`)?{id:`light`,label:`Fly up into the sunlight`,at:io}:void 0}}var io=A(0,1350,-500),ao={near:220,gone:12},L=b(A(0,.375,-.927));function oo(e){let t=e.scene,n=e.voyager;if(!t.left){if(!e.story.beats.has(`chose`)||oe(n.at,io)>ao.near)return;t.left={when:e.time,from:{...n.at}}}let r=e.time-t.left.when;n.mode=`adrift`,delete n.on;let i=Math.max(0,r-.4),a=5*i*i+12*i,o=A(-t.left.from.x*D(r/10),20*D(r/3),0);n.at=v(t.left.from,v(m(L,a),o)),n.vel=m(L,10*i+12),n.yaw=Math.atan2(-L.x,-L.z),r>ao.gone&&ra(e,`departed`)&&(e.story={...e.story,act:`departed`,since:0})}function so(e){let{at:t}=e.voyager,n=e.time-e.scene.left.when,r=b(A(-L.x,0,-L.z)),i=h(r,A(0,1,0));return{position:v(t,v(m(r,-28),v(m(i,10),A(0,6+Math.min(n,12)*.4,0)))),gaze:b(v(r,v(m(i,-.3),A(0,-.2,0)))),fov:60}}function co(e){return{scene:()=>({beat:0,rate:1,work:1,open:0,light:0}),deaf:(e,t)=>t===`beat`?e.story.act!==`visit`:t===`jaws`?e.story.act!==`silence`||e.scene.work>.6:!1,step(t,n,r,i){let a=n.voyager;n.story.act===`start`&&(n.story={...n.story,act:`visit`,since:0},O(e,n,`instructions`),O(e,n,`ball`)),eo(e,n,i),function(e,t){let n=t.scene,r=46*(n.work>.5?1-ci(n.beat):1);for(let n=0;n<e.anvils.length;n++)t.angles.set(`ram-${n}`,F.y(r))}(e,n),to(e,n),no(e,n);let o=a.at;oo(n);let s=n.scene,c=s.left?so(n):da(n);c?.cut?(n.shot=c,delete s.shots):c?n.shot=nn(s,c,i,s.left?ct(a.at,o):void 0):(delete n.shot,delete s.shots),n.goal=ro(e,n)}}}function lo(e){let t=tt(e);t.gone.add(`legs-out`);for(let n=0;n<e.plan.anvils.length;n++)t.angles.set(`ram-${n}`,F.y(46));return t}var uo=(e,t)=>ot(e,t);function es(e,t){let n=lo(e);if(t.act===`start`)return n;for(let e of t.beats)e!==`departed`&&n.story.beats.add(e);n.story.act=`visit`;let r=n.scene,i=e.plan.start.at;if(t.latches.includes(`beat`)&&(n.story={...n.story,act:`silence`,since:100},n.ears.get(`beat`).latched=!0,Object.assign(r,{beat:Math.floor(r.beat)+.6,rate:0,work:0,stopped:-100}),n.said.add(`listen`).add(`silence`).add(`cold`),i=A(0,1030,-200)),t.latches.includes(`jaws`)){n.story={...n.story,act:`after`,since:1e3},n.story.beats.add(`chose`),n.ears.get(`jaws`).latched=!0,Object.assign(r,{open:850,light:3}),n.angles.set(`ballW`,F.x(-850)).set(`ballE`,F.x(850)).set(`armW`,F.x(-P(850))).set(`armE`,F.x(P(850))),n.gone=new Set([`gap`,`beat`,`legs`]);for(let e of[`jaws`,`day`,`chose`])n.said.add(e);i=A(-300,1080,-500)}return n.voyager.at=i,tn(n.voyager,30),n}var ts=`iron.wall.tread.plate.rib.under.steel.chestwall.slab.block.city.slot.tile.chest.split.lit.rod.grease.spill.body.lamp.bar.arc.hot.ember.pour.melt.water`.split(`.`);function R(e){let t=ts.indexOf(e);if(t<0)throw Error(`World VI has no matter called "${e}". There are: ${ts.join(`, `)}.`);return t}var z=e=>`vMat == ${R(e)}`,B=`
#ifndef FORGE_GLSL
#define FORGE_GLSL
uniform float uWetY;       // the height of the wet deck that has a mirror of its own just now
uniform float uBeat;       // beats since the world began; its fraction is the beat itself
uniform float uWork;       // 1 while the hammers work, 0 when they have stopped
uniform vec3 uBall;        // the ball's middle
uniform vec2 uGapHalf;     // half the seam's width, and the ball's radius
uniform vec3 uRake;        // where the smoke's glow stands for this eye
uniform float uRakeK;
uniform vec4 uShore;       // the ring's light thrown back off the water, by the hammers: from where, how strong
uniform float uSeamK;
uniform float uRingK;
uniform vec3 uSkyLit;      // the sky about the hidden sun
uniform vec3 uSunWay;      // toward the sun, hidden or not
uniform float uWindows;
uniform int uFireCount;
uniform vec4 uFireAt[8];
uniform vec3 uFireCol[8];

/** 0 inside the shadow the ball throws down the bowl, 1 clear of it. */
float clearOfBall(vec3 p) {
  vec3 d = p - uBall;
  float along = dot(d, uSunWay);
  float off = length(d - uSunWay * along);
  return along > 0.0 ? 1.0 : smoothstep(560.0, 900.0, off);
}

/** The light of a blow as it comes to a place so many metres off: it runs out over the stone, slow enough to be seen going. */
float blow(float off) {
  float f = fract(uBeat - off / 330.0);
  float warn = smoothstep(0.49, 0.8, fract(uBeat)) * uWork;
  return 0.4 + 1.65 * warn + 7.0 * exp(-f * 7.0) * smoothstep(0.0, 0.05, f) * uWork * (1.0 + min(off, 100.0) / 40.0) * (1.0 - smoothstep(180.0, 330.0, off));
}

/** The lamps of the bowl hang on the hammers' line: each blow draws them down, and the dip runs out through the steel. */
float pulse(vec3 p) {
  float late = distance(p, vec3(-600.0, 14.0, 560.0)) / 5000.0 / ${oi.toFixed(1)};
  float f = fract(uBeat - late);
  return 1.0 - 0.32 * uWork * exp(-f * 7.0) * smoothstep(0.0, 0.03, f);
}

/** Irradiance over pi from the seam: a slab of light as wide as the gap, with the lips' own soft edges. */
float seamAt(vec3 p) {
  float a = abs(p.x - uBall.x);
  float D = abs(p.z - uBall.z);
  float k = D / max(D - uGapHalf.y, 1.0);
  float edge = D > uGapHalf.y ? a + (uGapHalf.x - a) * k : (a < uGapHalf.x ? 1e4 : -1e4);
  return clamp((min(uGapHalf.x, edge) + uGapHalf.x) / (2.0 * uGapHalf.x), 0.0, 1.0);
}

struct Lit { vec3 e; vec3 s; vec3 g; };

void addLight(inout Lit o, vec3 n, vec3 v, float a2, vec3 L, vec3 c) {
  float nl = dot(n, L);
  if (nl <= 0.0) return;
  o.e += c * nl;
  vec3 h = normalize(L + v);
  float ndh = max(dot(n, h), 0.0);
  float d = ndh * ndh * (a2 - 1.0) + 1.0;
  o.s += c * nl * a2 / (4.0 * d * d * max(max(dot(n, v), nl), 0.12));
}

/** How much of the bowl's sky a place under the tally's gallery sees. */
float sheltered(vec3 p) {
  float r = length(p.xz);
  float in_ = smoothstep(2131.0, 2140.0, r) * step(r, 2152.0) * step(371.0, p.y) * step(p.y, 400.0);
  if (in_ == 0.0) return 1.0;
  float a = atan(p.x, -p.z);
  return 1.0 - 0.7 * in_ * step(-2.60, a) * step(a, -2.04);
}

/** All the light at a place, in radiance a white face would give back, and its gleam for one roughness. */
Lit light(vec3 p, vec3 n, vec3 v, float rough, float open) {
  Lit o;
  open *= sheltered(p) * underBody(p, n);
  float up = dot(n, uSunWay) * 0.5 + 0.5;
  o.e = mix(uGround, mix(uAmb, uSkyLit, up * up * up), n.y * 0.5 + 0.5) * open;
  // Ten million lamps light the smoke, and the smoke what faces it: a little from everywhere, most from below.
  o.e += vec3(0.115, 0.081, 0.058) * (0.68 - 0.26 * n.y) * uWindows * open;
  // Close to the eye the lamps of the street itself, too many and too small to count.
  o.e += vec3(0.19, 0.12, 0.074) * (1.9 - 0.9 * abs(n.y)) * uWindows * (1.0 - smoothstep(30.0, 260.0, distance(p, cameraPosition)));
  o.s = o.g = vec3(0.0);
  float a2 = max(rough * rough, 0.02); a2 *= a2;
  vec3 b = uBall - p;
  float d2 = dot(b, b);
  vec3 L = b * inversesqrt(d2);
  if (uSeamK > 0.0 && d2 < 384400.0) {
    // Between the lips the white is all there is: a whole wall of it, on the sun's side.
    float in_ = 1.0 - smoothstep(20.0, 110.0, abs(p.x - uBall.x));
    float face = dot(n, uSunWay);
    // It comes back warm off every lit room, so that no face there is ever black.
    o.e += in_ * (vec3(1.0, 0.98, 0.95) * 1.6 * max(0.0, face * 0.75 + 0.25) + vec3(1.15, 0.93, 0.76));
    float graze = max(dot(reflect(-v, n), uSunWay), 0.0);
    o.s += vec3(1.0, 0.98, 0.95) * in_ * 2.6 * smoothstep(0.5, 1.0, graze);
  } else if (uSeamK > 0.0) {
    float face = abs(dot(L, vec3(0.0, 0.0, 1.0)));
    addLight(o, n, v, a2, L, vec3(1.0, 0.82, 0.63) * (uSeamK * seamAt(p) * face + uRingK) / max(d2, 9e4));
    vec3 r = uRake - p;
    float r2 = dot(r, r);
    // The glow is wide and soft, and the bowl is full of things to stand behind: what it only grazes it leaves dark.
    addLight(o, n, v, a2, r * inversesqrt(r2), smoothstep(0.12, 0.65, dot(n, r) * inversesqrt(r2)) * vec3(0.93, 0.96, 1.0) * uRakeK * clearOfBall(p) / max(r2, 4e5) * mix(0.35, 1.0, open));
    if (uShore.w > 0.0) {
      vec3 w = uShore.xyz - p;
      float w2 = dot(w, w);
      addLight(o, n, v, a2, w * inversesqrt(w2), vec3(0.95, 0.97, 1.0) * uShore.w * 4e5 / max(w2, 4e5) * open);
    }
  }
  for (int i = 0; i < uFireCount; i++) {
    vec3 l = uFireAt[i].xyz - p;
    float l2 = dot(l, l);
    if (dot(n, l) <= 0.0 || uFireCol[i].r * (uFireAt[i].w > 1.5 ? 4.0 : 1.0) < 0.0015 * l2) continue;
    addLight(o, n, v, a2, l * inversesqrt(l2), uFireCol[i] * (uFireAt[i].w > 1.5 ? blow(sqrt(l2)) : 1.0) / max(l2, 0.4));
  }
#if !defined(PART) && !defined(BODY)
  // The water throws the white back up: a net of light that crawls over whatever hangs low above it. The hammers and
  // their people stand on a deck, which keeps it from them.
  float low = (1.0 - smoothstep(25.0, 110.0, p.y)) * (0.5 - 0.6 * n.y);
  if (low > 0.0 && uSeamK > 0.0 && dot(p.xz, p.xz) < 1.7e6) {
    float reach = 1.0 - smoothstep(120.0, 420.0, distance(p, cameraPosition));
    float sheen = 1.0;
    if (reach > 0.0) {
      vec2 q = (p.xz + p.y * vec2(0.8, 0.6)) * 0.11;
      q += 0.9 * vec2(noise2(q * 0.7 + uTime * 0.21), noise2(q * 0.7 + 7.3 - uTime * 0.17));
      float a = 1.0 - abs(2.0 * noise2(q + uTime * 0.13) - 1.0), c = 1.0 - abs(2.0 * noise2(q * 1.31 - uTime * 0.16 + 3.1) - 1.0);
      float net = pow(a, 7.0) + pow(c, 7.0);
      sheen = mix(1.0, 0.45 + 2.6 * net, reach);
    }
    o.e += vec3(0.93, 0.97, 1.0) * low * uWork * sheen;
  }
#endif
  // What the melt throws up at the ball, the bridges and the jaws over it.
  vec3 m = vec3(0.0, 60.0, 0.0) - p;
  float m2 = dot(m, m);
  if (m2 < 1e6) addLight(o, n, v, max(a2, 0.05), m * inversesqrt(m2), vec3(1.0, 0.56, 0.32) * uWork * 14000.0 * (1.0 - smoothstep(2.5e5, 1e6, m2)) * smoothstep(0.0, 60.0, p.y - 40.0) / max(m2, 2.5e4));
  if (distance(p, uLampAt) < 40.0) { vec3 l; vec3 e = lampAt(p, l); addLight(o, n, v, a2, l, e); }
  if (uSunCol.g > 0.0 && dot(n, uSunDir) > 0.0) {
    // On the ball itself the shadow is the ball's own turning away, finer than any map of it.
    float ballward = smoothstep(604.0, 625.0, sqrt(d2));
    float own = smoothstep(-0.01, 0.02, dot(-L, uSunDir));
    vec3 sun = uSunCol * (ballward > 0.0 ? mix(own, shadowVis(p + n * 2.5), ballward) : own);
    addLight(o, n, v, a2, uSunDir, sun);
    vec3 h = normalize(uSunDir + v);
    float ndh = max(dot(n, h), 0.0);
    float den = ndh * ndh * (a2 - 1.0) + 1.0;
    // Low light skids: at a graze even rough iron is a mirror.
    o.g = 0.3 * sun * smoothstep(0.0, 0.14, dot(n, uSunDir)) * pow(1.0 - clamp(dot(v, h), 0.0, 1.0), 5.0) * a2 / (4.0 * den * den * max(dot(n, v), 0.12));
  }
  return o;
}

/** The bowl's air between two places: the shared haze, thicker and thinner in slow banks of smoke. */
vec3 smoke(vec3 col, vec3 from, vec3 to) {
  vec3 d = to - from;
  float t = length(d);
  if (t < 1.0) return col;
  float bank = noise2(to.xy * 0.0021 + vec2(uTime * 0.004, to.z * 0.0011)) * 0.62 + noise2(to.zy * 0.0047 + vec2(3.7 - uTime * 0.006, to.x * 0.0017)) * 0.38;
  vec3 T, I;
  // Where the shafts take shaded air away again, the banks lie still: the shafts do not know of them. From above,
  // one looks through them all.
  hazeSeg(from, d / t, t * mix(mix(uShafts < 0.0 ? 0.8 : 0.5, uShafts < 0.0 ? 1.3 : 1.75, smoothstep(0.3, 0.7, bank)), 1.0, max(clamp(uShafts, 0.0, 1.0), smoothstep(0.1, 0.55, abs(d.y) / t))), T, I);
  return col * T + I;
}
#endif
`,ns=`
uniform float uReflect;
uniform float uPlane;
varying vec3 vP;
varying vec3 vMirror;
vec3 sight(vec3 col, vec3 p) {
  if (uReflect < 0.5) return smoke(col, cameraPosition, p);
  float s = (cameraPosition.y - uPlane) / max(cameraPosition.y - vMirror.y, 1e-3);
  vec3 w = cameraPosition + (vMirror - cameraPosition) * s;
  return smoke(col, w, p);
}
vec3 toEye() { return normalize(cameraPosition - (uReflect > 0.5 ? vMirror : vP)); }
`,rs=`
uniform vec3 uSunDir;
uniform float uReflect;
uniform float uPlane;
uniform float uPxPerRad;
uniform float uBeat;
attribute vec2 aInfo;
varying vec3 vP;
varying vec3 vN;
varying vec3 vMirror;
varying vec2 vUv;
varying float vFoot;
varying float vThin;
flat varying int vMat;
flat varying float vRnd;
varying float vHeat;
#ifdef BOX
attribute vec3 iAt;
attribute vec3 iSize;
attribute vec4 iQuat;
vec3 turn(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
#endif
#ifdef PART
attribute vec3 iAt;
attribute vec3 iSize;
attribute vec4 iQuat;
attribute float iOwn;
vec3 turn(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
#endif
#ifdef BODY
attribute vec3 iAt;
attribute vec4 iQuat;
attribute vec4 iBody;      // size, how far it has rolled, 1 if it wears its tile, its own number
attribute float iFoot;     // the height of the floor under it
attribute vec4 iWarm;      // the hot load near it, and how much of one
attribute vec4 color;
attribute vec2 _limb;      // which limb a point belongs to (3 the core's socket, which hangs level), and how much it is its pad
varying vec3 vTint;
varying vec4 vWarm;
varying vec3 vOwnP;
vec3 turn(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
vec2 spin(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
#endif
#ifdef TRAIN
attribute vec3 iAt;        // the head's angle, the rail's radius, its height; or x, y, z of a straight one
attribute vec3 iCar;       // its place in the train, its way round, and 1 where the rail is a ring
/** Two wagon lengths on every beat, with a surge as the blow lands. */
float gone(float beat) { float f = fract(beat); return (floor(beat) + mix(f, 1.0 - pow(1.0 - f, 3.0), 0.55)) * 38.0; }
#endif
/** Metres along a face, and its own patch of the pattern. */
vec2 onFace(vec3 l, vec3 n, vec3 size) {
  vec3 c = l + size * 0.5;
  vec3 a = abs(n);
  return a.x > 0.5 ? vec2(c.z + 35.0 * (n.x > 0.0 ? 1.0 : 3.0), c.y) : a.y > 0.5 ? vec2(c.x + 35.0 * (n.y > 0.0 ? 4.0 : 5.0), c.z) : vec2(c.x + (n.z > 0.0 ? 0.0 : 70.0), c.y);
}
void main() {
  vMat = int(aInfo.x + 0.5);
  vRnd = vHeat = aInfo.y / 255.0;
  vThin = 1.0;
  vFoot = 1e3;
  vec3 n = normal;
  vec3 l = position;
#ifdef BOX
  vec3 size = iSize;
  // What is thinner than a pixel is drawn a pixel wide. Lights are drawn two, and dimmer, or they would jump from sample
  // to sample as the eye moves.
  vec3 mid = (modelMatrix * vec4(iAt, 1.0)).xyz;
  // Only one face of each opposing pair can show. A half turn preserves winding,
  // including in the reflected scene. For a shadow the rays are parallel.
  vec3 toward = isOrthographic ? uSunDir : cameraPosition - mid;
  if (dot(mat3(modelMatrix) * turn(iQuat, n), toward) < 0.0) {
    l *= 2.0 * n.zxy - 1.0;
    n = -n;
  }
  if (uReflect > 0.5) mid.y = 2.0 * uPlane - mid.y;
  float px = (vMat >= ${R(`lamp`)} ? 2.2 : 0.9) * distance(mid, cameraPosition) / uPxPerRad;
  size = max(size, vec3(px));
  vThin = sqrt(min(1.0, (iSize.x * iSize.y * iSize.z) / (size.x * size.y * size.z)));
  // The box's own axes are along, across, up; the unit box here is x, y, z, turned as its maker turned it.
  l *= size;
  vec3 b = vec3(iSize.x, iSize.z, iSize.y);
  vUv = onFace(vec3(l.x, l.z, l.y), vec3(n.x, n.z, n.y), b) + floor(vRnd * 255.0) * 5.0;
  l = turn(iQuat, l) + iAt;
  // Nothing here was ever set quite true: low light finds which way each piece leans.
  n = normalize(turn(iQuat, n) + (fract(vRnd * vec3(17.3, 41.7, 93.1)) - 0.5) * 0.09);
#endif
#ifdef PART
  l = turn(iQuat, position * iSize) + iAt;
  n = turn(iQuat, normal / iSize);
  // vHeat stays: a rod's number is its heat, running smoothly along it, the same on every copy
  vRnd = fract(vRnd + iOwn);
  vUv = uv;
#endif
#ifdef BODY
  // A limb that comes under the core sets its pad flat on the ground and leaves it there until the body has gone over it.
  vOwnP = l;
  if (iBody.y != 0.0 && _limb.x < 2.5) {
    float a = 1.5707963 + _limb.x * 2.0943951;
    float d = mod(a + iBody.y - 4.7123890 + 3.1415927, 6.2831853) - 3.1415927;
    float flat_ = -clamp(d, -1.0471976, 1.0471976) * (1.0 - smoothstep(1.0471976, 1.6, abs(d))) * _limb.y;
    vec2 pad = 1.62 * vec2(cos(a), sin(a));
    l.xy = spin(spin(l.xy - pad, flat_) + pad, iBody.y);
    n.xy = spin(n.xy, flat_ + iBody.y);
  }
  if (iBody.z < 0.5 && vMat == ${R(`split`)}) vMat = ${R(`under`)};
  l = turn(iQuat, l * iBody.x) + iAt;
#ifdef THROWN
  // Laid along the sun's light on to the floor it stands on.
  l += uSunDir * (iFoot + 0.03 - l.y) / uSunDir.y;
#endif
  n = turn(iQuat, n);
  vRnd = iBody.w;
  vUv = uv + iBody.w * 60.0;
  vTint = color.rgb;
  vWarm = iWarm;
#endif
#ifdef TRAIN
  vUv = onFace(l, n, vec3(17.0, 0.0, 5.5)) + floor(iCar.x) * 23.0;
  vRnd = fract(iCar.x * 0.618 + iAt.x);
  float run = gone(uBeat) * iCar.y - iCar.x * 19.0 * iCar.y;
  if (iCar.z > 0.5) {
    float a = iAt.x + run / iAt.y;
    vec2 t = vec2(cos(a), sin(a));
    l = vec3(l.x * t.x + (iAt.y + l.z) * t.y, l.y + iAt.z, l.x * t.y - (iAt.y + l.z) * t.x);
    n = vec3(n.x * t.x + n.z * t.y, n.y, n.x * t.y - n.z * t.x);
  } else {
    l += vec3(mod(iAt.x + run + 1500.0, 3000.0) - 1500.0, iAt.y, iAt.z);
  }
#endif
#ifdef MESHED
  vUv = uv;
#endif
  vec4 w = modelMatrix * vec4(l, 1.0);
  vMirror = w.xyz;
  vP = w.xyz;
  vN = normalize(mat3(modelMatrix) * n);
  if (uReflect > 0.5) { vP.y = 2.0 * uPlane - vP.y; vN.y = -vN.y; }
  gl_Position = projectionMatrix * viewMatrix * w;
}
`,is=[[`iron`,[.014,.015,.017],[.07,.073,.078],[12,6,.12],[.35,1,0]],[`wall`,[.012,.013,.015],[.062,.066,.073],[24,15,.3],[.35,1,0]],[`tread`,[.012,.013,.014],[.05,.052,.056],[9,9,.15],[.35,1,0]],[`plate`,[.026,.027,.029],[.14,.144,.15],[14,14,.25],[.55,.6,0]],[`rib`,[.03,.031,.033],[.12,.12,.122],[18,9,.2],[.35,1,0]],[`under`,[.003,.003,.003],[.01,.01,.011],[40,40,.4],[.35,1,0]],[`steel`,[.32,.33,.35],[.6,.61,.63],[60,60,.4],[.9,.5,.3]],[`chestwall`,[.008,.008,.009],[.03,.03,.032],[6,4,.05],[.35,1,0]],[`slab`,[.018,.019,.021],[.085,.088,.094],[46,31,.4],[.3,1.5,0]],[`block`,[.016,.017,.019],[.075,.076,.08],[17,11,.14],[.3,1.2,0]],[`city`,[.016,.017,.019],[.075,.076,.08],[15,12,.12],[.3,1,0]],[`slot`,[.016,.017,.019],[.075,.076,.08],[15,12,.12],[.3,1,0]]],as=e=>`vec3(${e.map(e=>e.toFixed(4)).join(`, `)})`,os=`
${k}
${B}
${ns}
${i}
varying vec3 vN;
varying vec2 vUv;
varying float vFoot;
varying float vThin;
#ifdef OUTSIDE
const int vMat = ${R(`tread`)};   // known here, so nothing of the other surfaces is left in the shader
#else
flat varying int vMat;
#endif
flat varying float vRnd;
varying float vHeat;
#ifdef BODY
varying vec3 vTint;
varying vec4 vWarm;
varying vec3 vOwnP;
#endif
const vec3 LO[12] = vec3[12](${is.map(e=>as(e[1])).join(`, `)});
const vec3 HI[12] = vec3[12](${is.map(e=>as(e[2])).join(`, `)});
const vec3 PLATE[12] = vec3[12](${is.map(e=>as(e[3])).join(`, `)});
const vec3 SORT[12] = vec3[12](${is.map(e=>as(e[4])).join(`, `)});

/** Share of a pixel, w wide about x, that lies inside a..b. */
float cover(float x, float w, float a, float b) { return clamp(min(b, x + w * 0.5) - max(a, x - w * 0.5), 0.0, w) / w; }
/** A repeating noise that fades to its mean before it is finer than a pixel. */
float grain(vec2 q, float foot) {
  if (foot >= 1.1) return 0.5;
  return mix(noise2(q), 0.5, smoothstep(0.35, 1.1, foot));
}

/** How near a place in old clay is to a crack, 0 to 1: the web between scattered cells, w wide. */
float crackAt(vec3 q, float w) {
  vec3 id = floor(q);
  vec3 f = q - id;
  float a = 9.0;
  float b = 9.0;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
    vec3 g = vec3(x, y, z);
    vec3 c = id + g;
    vec3 d = g + vec3(hash22(c.xy + c.z * 17.0), hash12(c.yz + c.x * 31.0)) - f;
    float e = dot(d, d);
    if (e < a) { b = a; a = e; } else b = min(b, e);
  }
  return 1.0 - smoothstep(w * 0.3, w, sqrt(b) - sqrt(a));
}

/** Where the city is up and where it sleeps: whole quarters, 0 to 1. */
float awake(vec3 p) {
  float a = noise2(vec2(p.x + p.z * 0.35, p.y * 1.4 - p.z * 0.6) * 0.0075) * 0.6 + noise2(vec2(p.z - p.x * 0.4, p.y * 1.4 + p.x * 0.5) * 0.016 + 4.0) * 0.4;
  return smoothstep(0.38, 0.66, a);
}
/** One size of window: x how much light, y how much of the pixel is glass, z how warm. */
vec3 pane(vec2 uv, vec2 fw, vec2 cell, vec2 id0, float lit) {
  vec2 g = uv / cell;
  vec2 id = floor(g);
  vec2 f = g - id;
  vec2 w = fw / cell * 1.3;
  float glass = cover(f.x, w.x, 0.16, 0.84) * cover(f.y, w.y, 0.38, 0.70);
  vec2 h = hash22(id + id0);
  float row = hash12(vec2(id.y * 1.7 + 3.0, id0.x + id0.y));
  float on = step(h.x, (0.15 + 1.5 * row) * lit);
  return vec3(glass * on * (0.3 + row * row), glass, h.y);
}

/**
 * The windows of a wall. Where a window would be finer than the picture can hold, several give way to one of the same
 * share of light, a level at a time, so the far wall stays a field of steady sparks at any distance.
 */
vec3 windows(vec2 uv, vec2 cell, float seed, float lit) {
  vec2 fw = max(vec2(length(vec2(dFdx(uv.x), dFdy(uv.x))), length(vec2(dFdx(uv.y), dFdy(uv.y)))), vec2(1e-3));
  vec2 level = max(log2(fw * vec2(2.6, 3.4) / cell), 0.0);
  vec2 k = floor(level);
  vec2 f = smoothstep(0.0, 1.0, level - k);
  vec2 c = cell * exp2(k);
  vec2 id = vec2(seed * 911.0, seed * 353.0) + k * 17.0;
  vec3 o = pane(uv, fw, c, id, lit) * (1.0 - f.x) * (1.0 - f.y);
  if (f.x > 0.0) o += pane(uv, fw, c * vec2(2.0, 1.0), id + vec2(17.0, 0.0), lit) * f.x * (1.0 - f.y);
  if (f.y > 0.0) o += pane(uv, fw, c * vec2(1.0, 2.0), id + vec2(0.0, 17.0), lit) * (1.0 - f.x) * f.y;
  if (f.x * f.y > 0.0) o += pane(uv, fw, c * 2.0, id + 17.0, lit) * f.x * f.y;
  return o;
}

#ifdef OUTSIDE
/**
 * The forge from outside. Its wall stands on buttresses, floodlit from their feet, with the galleries of the watch
 * between them; from under it the slag runs down the spoil, still glowing, past the lights of whoever lives on it.
 */
vec3 outside(vec3 p, vec3 n, float foot, inout vec3 albedo) {
  float r = length(p.xz), round_ = atan(p.z, p.x) * 3300.0;
  if (r < 3312.0) {
    float bay = abs(fract(round_ / 86.4) - 0.5) * 86.4, h = p.y - 690.0;
    float pier = smoothstep(9.0 + foot, 6.0 - foot, bay), edge = smoothstep(4.0 + foot, 0.0, abs(bay - 8.0));
    float string_ = smoothstep(2.2 + foot, 0.6, abs(fract(h / 52.0) - 0.5) * 52.0);
    albedo *= mix(0.62, 1.5, pier) * (1.0 - 0.6 * edge * (1.0 - pier)) * (1.0 - 0.45 * string_);
    vec3 win = windows(vec2(round_, h), vec2(9.6, 13.0), 0.37, 0.10 + 0.5 * awake(p)) * step(24.0, h) * (1.0 - pier);
    albedo = mix(albedo, vec3(0.005), win.y * 0.8);
    vec3 flood = vec3(1.0, 0.56, 0.24) * exp(-pow(abs(bay) / 17.0, 2.0)) * (exp(-h / 58.0) * 1.5 + 0.12);
    float cornice = smoothstep(3.0 + foot, 0.0, abs(h - 200.0));
    return (mix(vec3(1.0, 0.5, 0.18), vec3(1.0, 0.78, 0.54), win.z) * win.x * 4.2 + albedo * flood * 7.0 + vec3(1.0, 0.62, 0.3) * cornice * 0.5) * uWindows;
  }
  float a = atan(p.z, p.x), out_ = r - 3300.0;
  albedo *= 0.45 + 0.9 * noise2(vec2(a * 260.0, r * 0.004));
  // Each run wanders as it goes, and has crusted over in plates.
  float bed = abs(noise2(vec2(a * 21.0 + 0.6 * noise2(vec2(r * 0.0017, a * 9.0)), r * 0.00042)) - 0.5);
  float wide = 0.010 * smoothstep(-40.0, 900.0, out_) + 0.004, soft = foot * 0.0011 + 0.002;
  float run = 1.0 - smoothstep(wide - soft, wide + soft, bed), crust = noise2(p.xz * 0.031 - vec2(cos(a), sin(a)) * uTime * 0.02) * 0.6 + noise2(p.xz * 0.011) * 0.4;
  float heat = run * smoothstep(0.62, 0.34, crust) * exp(-out_ / 2600.0) * smoothstep(0.0, 60.0, out_);
  float near = exp(-bed * 26.0) * exp(-out_ / 2200.0);
  vec3 glow = (mix(vec3(1.0, 0.16, 0.02), vec3(1.0, 0.52, 0.16), heat) * heat * 5.5 + albedo * vec3(1.0, 0.27, 0.07) * near * 5.0) * (0.35 + 0.65 * uWork) * min(uWindows, 1.0);
  float hamlet = smoothstep(0.55, 0.72, noise2(p.xz * 0.0021 + 7.0)) * (1.0 - run) * smoothstep(150.0, 500.0, out_);
  // Lanes that bend with the ground, and small lamps along them.
  vec2 lane = vec2(0.82 * p.x - 0.57 * p.z, 0.57 * p.x + 0.82 * p.z) + 90.0 * vec2(noise2(p.xz * 0.004), noise2(p.zx * 0.004 + 5.0));
  vec3 fires = windows(lane, vec2(8.0, 19.0), 0.61, 0.42 * hamlet);
  return glow + mix(vec3(1.0, 0.46, 0.15), vec3(1.0, 0.76, 0.5), fires.z) * fires.x * 2.8 * uWindows;
}
#endif

void main() {
  vec3 p = vP;
  if (uReflect > 0.5 && p.y < uPlane + (uPlane > 0.0 ? 0.06 : -0.05)) discard;   // a floor is not in its own mirror
  float beam = pulse(p) * uWindows;
#ifdef DISTRICT
  // Distant facades and their reflections keep their lit windows. No seams, wet metal or local lamps resolve here.
  vec3 n = normalize(vN);
  vec3 fill = mix(uGround, uAmb, n.y * 0.5 + 0.5) + vec3(0.078, 0.055, 0.039) * uWindows;
  fill += uSunCol * max(0.0, dot(n, uSunDir)) * 0.32;
  vec3 win = windows(vUv, vec2(5.0, 6.0), vRnd, 0.015 + 0.285 * awake(p));
  vec3 glow = mix(vec3(1.0, 0.52, 0.2), vec3(1.0, 0.8, 0.56), win.z) * win.x * 5.0 * beam;
  gl_FragColor = vec4(sight(fill * (0.054 + 0.025 * vRnd) + glow * step(abs(n.y), 0.4), p), 1.0);
#else
  // Lights first: they need no light of their own.
  if (vMat >= ${R(`lamp`)}) {
    vec3 c = ${z(`lamp`)} ? vec3(1.0, 0.72, 0.42) * 14.0 * beam : ${z(`bar`)} ? vec3(1.0, 0.86, 0.66) * 11.0 * beam : ${z(`arc`)} ? vec3(0.8, 0.9, 1.0) * 60.0 : ${z(`hot`)} || ${z(`ember`)} ? vec3(1.0, 0.84, 0.62) * 16.0 : vec3(1.0, 0.84, 0.62) * 45.0;
    if (${z(`melt`)}) {
      float d = length(p.xz);
      float n = fbm2(p.xz * 0.045 + uTime * vec2(0.05, 0.03));
      float t = clamp(0.75 * (1.0 - d / 125.0) + (n - 0.5) * 1.8, 0.0, 1.0);
      c = mix(vec3(1.0, 0.22, 0.05), vec3(1.0, 0.74, 0.45), t) * pow(t, 1.8) * 26.0 * mix(0.03 * smoothstep(0.3, 1.0, uWindows), 1.0, uWork) + 0.01;
    }
    if (${z(`hot`)} || ${z(`pour`)}) c *= mix(0.02, 0.55 + 2.4 * smoothstep(0.51, 0.9, fract(uBeat)) + 3.0 * exp(-fract(uBeat) * 12.0), uWork);
    // A billet set up for a light goes out with the lamps.
    if (${z(`ember`)}) c *= uWindows;
    // Scale cools on a billet in flakes.
    if (${z(`hot`)} || ${z(`ember`)}) c *= mix(0.1, 1.0, smoothstep(0.33, 0.47, fbm2(vUv * 1.7 + vRnd * 9.0)));
    gl_FragColor = vec4(sight(c * vThin, p), 1.0);
    return;
  }
  if (${z(`lit`)}) {
    // A slit of light in a block: which of them burn changes from copy to copy and from quarter to quarter.
    vec2 h = hash22(vec2(vRnd * 91.0, vRnd * 57.0));
    float bright = hash12(vec2(vRnd * 37.0, 2.0));
    float on = step(h.x, (0.12 + 0.88 * awake(p)) * 0.8);
    vec3 c = mix(vec3(1.0, 0.52, 0.2), vec3(1.0, 0.8, 0.56), h.y) * on * (0.3 + bright * bright) * 7.0 * beam;
    gl_FragColor = vec4(sight(c + 0.004, p), 1.0);
    return;
  }
  vec3 n = normalize(vN);
  vec3 v = toEye();
#ifndef BODY
  if (dot(n, v) < 0.0) n = -n;
#endif
  vec2 uv = vUv;
  float far = max(length(dFdx(uv)), length(dFdy(uv)));
#ifdef BODY
  if (${z(`body`)}) far = max(length(dFdx(vOwnP)), length(dFdy(vOwnP)));
#endif
  float open = mix(0.4, 1.0, smoothstep(0.0, 26.0, vFoot));
  vec3 albedo;
  vec3 glow = vec3(0.0);
  float rough = 0.55;
  float metal = 0.0;
  float wet = 0.0;
  if (vMat < 12) {
    vec3 plate = PLATE[vMat];
    vec3 sort = SORT[vMat];
    float row = floor(uv.y / plate.y);
    float gx = uv.x / plate.x + mod(row, 2.0) * 0.5;
    vec2 f = vec2(fract(gx) * plate.x, fract(uv.y / plate.y) * plate.y);
    float w = max(far, 0.01);
    float seam = max(cover(f.x, w, 0.0, plate.z), cover(f.y, w, 0.0, plate.z));
    float own = mix(hash12(vec2(floor(gx), row) + 3.0), 0.5, smoothstep(0.2, 0.7, far / plate.y));
    float big = noise2(vec2(p.x + p.y * 0.7, p.z - p.y * 0.4) * 0.03) * 0.6 + noise2(vec2(p.x - p.z * 0.3, p.y + p.z * 0.6) * 0.085 + 5.0) * 0.4;
    float streak = grain(uv * vec2(0.6, 0.045), far * 0.6) * 0.6 + grain(uv * vec2(1.7, 0.09) + 3.0, far * 1.7) * 0.4;
    float fine = grain(uv * 1.3, far * 1.3) * 0.6 + grain(uv * 4.1, far * 4.1) * 0.4;
    float t = own * 0.28 + big * 0.5 + streak * 0.55 * sort.y + (vRnd - 0.5) * 0.3 + fine * 0.2;
    albedo = mix(LO[vMat], HI[vMat], clamp((t - 0.45) / 0.7, 0.0, 1.0));
    // Near by, the decks and kerbs are pale stone, worn by pads and wet with what the hammers throw off.
    if (${z(`tread`)}) {
      wet = (1.0 - 0.75 * smoothstep(90.0, 420.0, distance(p, cameraPosition))) * mix(0.3, 1.0, uWindows) * (1.15 * sheltered(p) - 0.15);   // under the tally it is dry, and dark
      albedo = mix(albedo, mix(vec3(0.13, 0.133, 0.138), vec3(0.36, 0.364, 0.37), clamp((t - 0.35) / 0.6, 0.0, 1.0)), wet);
    }
    albedo = mix(albedo, vec3(0.004), seam * 0.75);
    albedo = mix(albedo, vec3(0.06, 0.036, 0.025), 0.16 * smoothstep(0.56, 0.75, noise2(uv * 0.21 + 9.0)) * (${z(`steel`)} ? 0.2 : 1.0));
    rough = sort.z > 0.0 ? sort.z : mix(0.38, 0.72, clamp((t - 0.4) / 0.7, 0.0, 1.0));
    metal = mix(sort.x, 0.0, wet);
    rough = mix(rough, 0.3, wet * 0.8);
    // Hammered faces, only near enough to be seen.
    float near = 1.0 - smoothstep(0.008, 0.09, far);
    if (near > 0.0 && uReflect < 0.5) {
      vec2 e = vec2(0.04, 0.0);
#define DENT(q) (0.6 * noise2((q).yx * 7.3 + 3.0) + 0.25 * noise2((q) * 19.0))
      float h0 = DENT(uv);
      vec2 slope = vec2(DENT(uv + e.xy), DENT(uv + e.yx)) - h0;
      if (!(${z(`tread`)})) {
        if (vMat >= ${R(`city`)}) albedo *= 1.0 + 1.2 * near;
        // Big plates are made of castings, each cut its own way, beaten flat blow by blow and drawn together by a bead.
        vec2 id = vec2(floor(gx), row);
        vec2 cut = vec2(hash12(id + 7.0), hash12(id + 19.0));
        vec2 to = f - (0.25 + 0.5 * cut) * plate.xy;
        if (cut.x < 0.3) to.x = 9.0;
        if (cut.y < 0.25 || (cut.x >= 0.3 && to.x * (cut.y - 0.6) > 0.0)) to.y = 9.0;
        vec2 bead = (1.0 - smoothstep(0.05, 0.11 + far, abs(abs(to) - 0.09))) * sign(to);
        float joint = max(1.0 - smoothstep(0.02, 0.035 + far, abs(to.x)), 1.0 - smoothstep(0.02, 0.035 + far, abs(to.y)));
        vec2 q = uv * 0.95;
        vec2 face = vec2(0.0);
        float best = 9.0;
        for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
          vec2 c = floor(q) + vec2(x, y);
          vec2 o = q - c - vec2(hash12(c + 3.0), hash12(c + 41.0));
          float d = dot(o, o);
          if (d < best) { best = d; face = o + (hash12(c + 11.0) - 0.5) * 0.5; }
        }
        // Where they climb, rows of pads have rubbed it bright; under a joint it weeps.
        float way = hash12(vec2(floor(uv.x / 7.0), floor(uv.y / 41.0)) + 23.0);
        float rung = floor(uv.y / 1.7);
        float slip = hash12(vec2(rung, floor(uv.x / 7.0)) + 5.0);
        vec2 pad = vec2(fract(uv.x / 7.0) * 7.0 - 3.0 - 9.0 * way, fract(uv.y / 1.7) * 1.7 - 0.6 - 0.5 * slip);
        pad.x += (mod(rung, 2.0) - 0.5) * 1.1 + (slip - 0.5) * 0.7;
        float worn = step(way, 0.12) * step(0.15, slip) * (1.0 - smoothstep(0.12, 0.62, length(pad * vec2(1.0, 0.8)))) * near;
        float weep = to.y < 0.0 ? exp(to.y * 0.7) * smoothstep(0.45, 0.8, noise2(vec2(uv.x * 2.3, uv.y * 0.12))) * near : 0.0;
        albedo = mix(albedo * (0.86 + 0.3 * hash12(id + step(0.0, to) * 5.0) * near) * (1.0 - 0.8 * joint * near) * (1.0 - 0.5 * weep), vec3(0.3, 0.29, 0.275), worn * 0.4);
        rough = mix(rough, 0.34, max(worn, weep * 0.6));
        slope += face * 0.75 - bead * 1.6;
      }
      vec3 tx = normalize(cross(vec3(0.0, 1.0, 0.0) + n.yzx * 0.01, n));
      n = normalize(n - (tx * slope.x + cross(n, tx) * slope.y) * 0.16 * near);
    }
#ifdef OUTSIDE
    glow = outside(p, n, max(length(dFdx(p.xz)), length(dFdy(p.xz))), albedo);
#endif
    if (vMat >= ${R(`city`)} && abs(vN.y) < 0.4) {
      float busy = 0.05 + 0.95 * awake(p);
      bool slot = ${z(`slot`)};
      vec3 win = slot ? windows(uv, vec2(4.0, 6.0), vRnd, busy * 0.55) : windows(uv, vec2(5.0, 6.0), vRnd, busy * 0.3);
      glow = mix(vec3(1.0, 0.52, 0.2), vec3(1.0, 0.8, 0.56), win.z) * win.x * (slot ? 7.0 : 5.0) * beam;
      albedo = mix(albedo, vec3(0.005), win.y);
    }
  } else if (${z(`tile`)}) {
    // The tally: a pale fired tile for each person given to the work. Here and there one is missing.
    vec2 cell = vec2(2.2, 1.6);
    vec2 g = uv / cell;
    vec2 w = vec2(max(far, 0.01)) / cell;
    float h = hash12(floor(g) + 2.0);
    float face = cover(fract(g.x), w.x, 0.1, 1.0) * cover(fract(g.y), w.y, 0.12, 1.0) * step(0.08, h);
    float mean = smoothstep(0.35, 0.9, max(w.x, w.y));
    face = mix(face, 0.72, mean);
    float soot = 0.35 + 0.65 * smoothstep(0.3, 0.75, noise2(uv * vec2(0.5, 0.03)) * 0.6 + noise2(uv * vec2(1.3, 0.05)) * 0.4);
    albedo = mix(vec3(0.012), vec3(0.62, 0.6, 0.55) * soot * mix(0.65 + 0.35 * h, 0.82, mean), face);
    rough = 0.42;
  } else if (${z(`rod`)}) {
    // Bright steel, stained by heat along its length: clean, then straw, then blue, then burnt.
    float t = vHeat + (grain(uv * vec2(0.6, 0.02), far * 0.6) - 0.5) * 0.3;
    albedo = mix(vec3(0.52, 0.53, 0.55), vec3(0.33, 0.28, 0.21), smoothstep(0.05, 0.3, t));
    albedo = mix(albedo, vec3(0.1, 0.108, 0.135), smoothstep(0.35, 0.6, t));
    albedo = mix(albedo, vec3(0.035, 0.033, 0.034), smoothstep(0.7, 0.95, t));
    rough = mix(0.24, 0.5, clamp(t, 0.0, 1.0));
    metal = 0.95;
  } else if (${z(`grease`)}) {
    if (grain(uv * vec2(0.42, 0.035), 0.0) < 0.46) discard;
    albedo = vec3(0.006, 0.0055, 0.005);
    rough = 0.42;
  } else if (${z(`spill`)}) {
    float a = noise2(p.xz * 1.1 + 3.0) - 0.5;
    float b = noise2(p.xz * 2.3 + 8.0) - 0.5;
    float crack = (1.0 - smoothstep(0.0, 0.05, min(abs(a), abs(b) * 1.4))) * smoothstep(0.45, 0.65, noise2(p.xz * 0.45));
    albedo = mix(vec3(0.012, 0.011, 0.011), vec3(0.045, 0.042, 0.04), noise2(p.xz * 1.9));
    glow = vec3(1.0, 0.72, 0.46) * crack * 5.0 * uWork;
#ifdef BODY
  } else if (${z(`body`)}) {
    vec3 q = vOwnP * 1.7;
    float mottle = noise2(q.xy * 5.0 + q.z * 3.0 + vRnd * 9.0) * 0.55 + noise2(q.zy * 14.0 + q.x * 9.0 + vRnd * 5.0) * 0.45;
    albedo = vTint * (0.55 + 0.9 * mottle) * mix(0.7, 1.25, fract(vRnd * 7.0));
    rough = mix(0.78, 0.55, smoothstep(0.02, 0.09, vTint.g));
    // Pitted like old castings, near enough to see it.
    float near = 1.0 - smoothstep(0.004, 0.05, far);
    if (near > 0.0) {
      vec3 e = vec3(0.05, 0.0, 0.0);
      vec3 b = vOwnP * 1.0 + vRnd * 7.0;
#define PIT(o) (noise2((b + o).xy * 3.1 + (b + o).z * 2.3) + 0.6 * noise2((b + o).zy * 8.0 + (b + o).x * 5.0))
      float h0 = PIT(vec3(0.0));
      vec3 slope = vec3(PIT(e.xyy), PIT(e.yxy), PIT(e.yyx)) - h0;
      n = normalize(n - (slope - n * dot(slope, n)) * 1.1 * near);
      // Heat has cracked them, in patches.
      vec3 c = vOwnP + vRnd * 13.0;
      float patch_ = smoothstep(0.47, 0.6, noise2(c.xy * 0.9 + c.z * 0.7));
      if (patch_ > 0.0) {
        float crack = patch_ * crackAt(c * 1.7 + 0.45 * vec3(noise2(c.xy * 2.5), noise2(c.yz * 2.5), noise2(c.zx * 2.5)), 0.045 + 1.5 * far);
        albedo *= 1.0 - 0.8 * crack * near;
      }
    }
#endif
  } else {
    albedo = mix(vec3(0.6, 0.575, 0.52), vec3(0.26, 0.245, 0.22), smoothstep(0.35, 0.75, noise2(uv * 2.0 + vRnd * 50.0) * 0.6 + noise2(p.xy * 5.0) * 0.4));
    rough = 0.3;
#ifdef BODY
    // The tile, down in the split over the core, lit by the heat of whoever wears it.
    if (${z(`split`)}) glow = vec3(1.0, 0.9, 0.74) * mix(0.75, 0.12, smoothstep(0.36, 0.64, noise2(vOwnP.xy * 6.0 + vRnd * 40.0))) * uWindows;
#endif
  }
  Lit o = light(p, n, v, rough, open);
#ifdef BODY
  // What the pale wet stone throws back up at whoever stands on it.
  o.e += vec3(0.16, 0.155, 0.15) * (0.75 - 0.45 * n.y) * uWindows * open;
  // The billet in the fork lights the limbs that hold it.
  if (vWarm.w > 0.0) {
    vec3 w = vWarm.xyz - p;
    float w2 = dot(w, w);
    addLight(o, n, v, max(rough * rough * rough * rough, 0.02), w * inversesqrt(w2), vec3(1.0, 0.72, 0.42) * 5.0 * vWarm.w * uWork / (w2 + 0.35));
  }
#endif
  o.e /= 1.0 + 0.3 * wet * o.e.g;   // pale stone right under a lamp keeps its grain
  vec3 f0 = mix(vec3(0.04), albedo, metal);
  float fres = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 5.0);
  vec3 r = reflect(-v, n);
  float ru = dot(r, uSunWay) * 0.5 + 0.5;
  vec3 back = mix(uGround, mix(uAmb, uSkyLit, ru * ru * ru), smoothstep(-0.2, 0.4, r.y)) * open;
  back += vec3(0.115, 0.081, 0.058) * (0.68 - 0.26 * r.y) * uWindows * open;
  vec3 col = albedo * (1.0 - metal) * o.e + f0 * o.s + o.g + (f0 + (max(vec3(1.0 - rough), f0) - f0) * fres) * back;
  if (wet > 0.0 && uReflect < 0.5 && uFloorOn > 0.0 && abs(p.y - uWetY) < 0.3 && vN.y > 0.9) col = mix(col, wetFloor(col, p, v, 0.0), wet * uFloorOn);
  gl_FragColor = vec4(sight(col + glow, p), 1.0);
#endif
}
`;function ss(e,t,n){return new M({defines:{[n]:1},uniforms:{...e,...t},vertexShader:rs,fragmentShader:`void main() { gl_FragColor = vec4(1.0); }`,side:2})}function V(e,t,n,r=0){return new M({defines:n===`DISTRICT`?{PART:1,DISTRICT:1}:n===`OUTSIDE`?{MESHED:1,OUTSIDE:1}:{[n]:1},uniforms:{...e,...t},vertexShader:rs,fragmentShader:os,side:r})}function cs(e,t){return new M({defines:{BODY:1,THROWN:1},uniforms:{...e,...t},vertexShader:rs.replace(`void main() {`,`flat varying float vFloor;
void main() {
  vFloor = iFoot + 0.03;`),fragmentShader:`${k}
uniform mat4 projectionMatrix;
flat varying float vFloor;
varying vec3 vP;
void main() {
  vec3 d = vP - cameraPosition;
  vec3 at = cameraPosition + d * (vFloor - cameraPosition.y) / d.y;
  vec4 c = projectionMatrix * viewMatrix * vec4(at, 1.0);
  gl_FragDepth = uReversed > 0.5 ? c.z / c.w : c.z / c.w * 0.5 + 0.5;
  gl_FragColor = vec4(mix(vec3(1.0), vec3(0.2, 0.23, 0.28), shadowVis(at)), 1.0);
}`,side:2,transparent:!0,blending:5,blendSrc:208,blendDst:200,depthFunc:2})}var ls=3300,us=`/cyberworlds/helios/`,ds=class e{info;bin;constructor(e,t){this.info=e,this.bin=t}static async load(){let t=async e=>{let t=await fetch(us+e);if(!t.ok)throw Error(`World VI is missing ${e}: ${t.status}`);return t},[n,r]=await Promise.all([t(`world.json`).then(e=>e.json()),t(`world.bin`).then(e=>e.arrayBuffer())]);if(r.byteLength!==n.bytes)throw Error(`World VI: world.json and world.bin come from different exports.`);return n.mats.forEach((e,t)=>{if(R(e)!==t)throw Error(`World VI: world.json lists its matter in another order than matter.ts. Export it again.`)}),new e(n,r)}floats=([e,t])=>new Float32Array(this.bin,e,t);bytes=([e,t])=>new Uint8Array(this.bin,e,t);boxes(e){return this.info.sets.filter(t=>t.set===e).map(e=>{let t=nc(this.floats(e.at),this.floats(e.size),new Int16Array(this.bin,e.quat[0],e.quat[1]),this.bytes(e.info));return t.boundingSphere=ec(e.ball),{geometry:t,falls:e.falls}})}meshes(e){let t=this.info.meshes.filter(t=>t.set===e).map(e=>{let t=new de;return t.setAttribute(`position`,new E(this.floats(e.at),3)),t.setAttribute(`normal`,new E(new Int8Array(this.bin,e.normal[0],e.normal[1]),3,!0)),t.setAttribute(`uv`,new E(this.floats(e.uv),2)),t.setAttribute(`aInfo`,new E(this.bytes(e.info),2)),t.setIndex(new E(new Uint32Array(this.bin,e.index[0],e.index[1]),1)),t.boundingSphere=ec(e.ball),t}),n=this.info.rings.filter(t=>t.set===e);return n.length?[...t,...this.lathe(n,!1)]:t}outside(){return this.lathe(this.info.rings.filter(e=>e.set===`bowl`),!0)}lathe(e,t){let n=e[0].a1-e[0].a0>6?4:1;return Array.from({length:n},(r,i)=>{let a=[],o=[],s=[],c=[],l=[];for(let r of e){let e=Math.ceil(r.n/4/n),u=R(r.mat),d=r.a0+(r.a1-r.a0)*i/n,f=(r.a1-r.a0)/n;for(let n=0;n+1<r.prof.length;n++){let[i,p]=r.prof[n],[m,h]=r.prof[n+1];if(Math.min(i,m)>=ls!==t)continue;let g=Math.hypot(m-i,h-p),_=-(h-p)/g,v=(m-i)/g,y=a.length/3;for(let t=0;t<=e;t++){let n=d+f*t/e,[r,b]=[Math.sin(n),-Math.cos(n)];if(a.push(i*r,p,i*b,m*r,h,m*b),o.push(_*r,v,_*b,_*r,v,_*b),s.push(n*Math.max(i,m),0,n*Math.max(i,m),g),c.push(u,127,u,127),t<e){let e=y+t*2;l.push(e,e+2,e+3,e,e+3,e+1)}}}}let u=new de;return u.setAttribute(`position`,new E(new Float32Array(a),3)),u.setAttribute(`normal`,new E(new Float32Array(o),3)),u.setAttribute(`uv`,new E(new Float32Array(s),2)),u.setAttribute(`aInfo`,new E(new Uint8Array(c),2)),u.setIndex(l),u.computeBoundingSphere(),u})}},ec=([e,t,n,r])=>new y(new j(e,t,n),r),tc=new dt(1,1,1);tc.setIndex(Array.from(tc.index.array).filter((e,t)=>t%12<6));function nc(e,t,n,r){let i=new N;return i.setAttribute(`position`,tc.getAttribute(`position`)),i.setAttribute(`normal`,tc.getAttribute(`normal`)),i.setIndex(tc.index),i.setAttribute(`iAt`,new w(e,3)),i.setAttribute(`iSize`,new w(t,3)),i.setAttribute(`iQuat`,new w(n,4,n instanceof Int16Array)),i.setAttribute(`aInfo`,new w(r,2)),i.instanceCount=e.length/3,i}var rc=class e{parts;constructor(e){this.parts=e}static async load(t){let n=new l;return new e(new Map(await Promise.all(t.map(async e=>[e,ac((await n.loadAsync(`${us}kit/${e}.glb`)).scene,ic.has(e))]))))}part(e){let t=this.parts.get(e);if(!t)throw Error(`World VI's kit was not asked to load "${e}".`);return t}outline(e,t){let n=this.part(e).toNonIndexed(),r=n.getAttribute(`position`),i=n.getAttribute(`aInfo`),a=new Map,o=e=>{let t=e;for(;a.get(t)!==t;)t=a.get(t);return a.set(e,t),t},s=e=>`${i.getX(e)}|${r.getX(e).toFixed(1)}|${r.getY(e).toFixed(1)}|${r.getZ(e).toFixed(1)}`,c=Array.from({length:r.count},(e,t)=>s(t));for(let e of c)a.set(e,e);for(let e=0;e<r.count;e+=3)for(let t of[1,2])a.set(o(c[e+t]),o(c[e]));let l=new Map;c.forEach((e,t)=>{let n=o(e),i=l.get(n)??[1/0,1/0,1/0,-1/0,-1/0,-1/0];[r.getX(t),r.getY(t),r.getZ(t)].forEach((e,t)=>{i[t]=Math.min(i[t],e),i[t+3]=Math.max(i[t+3],e)}),l.set(n,i)});let u=[],[d,f,p]=[R(`block`),R(`city`),R(`lit`)];for(let e=0;e<r.count;e+=3){let n=l.get(o(c[e])),r=[n[3]-n[0],n[4]-n[1],n[5]-n[2]].sort((e,t)=>e-t)[1];i.getX(e)<p&&r>=t&&u.push(e,e+1,e+2)}let m=n.clone();for(let[e,t]of Object.entries(n.attributes)){let n=t,r=new n.array.constructor(u.length*t.itemSize);if(u.forEach((e,i)=>{for(let a=0;a<t.itemSize;a++)r[i*t.itemSize+a]=n.array[e*t.itemSize+a]}),e===`aInfo`)for(let e=0;e<r.length;e+=2)r[e]===d&&(r[e]=f);m.setAttribute(e,new E(r,t.itemSize,n.normalized))}return m}},ic=new Set([`kerb`]);function ac(e,t){e.updateMatrixWorld(!0);let n=[];e.traverse(e=>{if(!(e instanceof T))return;let r=e.geometry.clone().applyMatrix4(e.matrixWorld),i=e.material.name,a=R(t&&i===`iron`?`tread`:i),o=r.getAttribute(`_rnd`),s=new Uint8Array(r.getAttribute(`position`).count*2).map((e,t)=>t%2?o?o.getX(t>>1)*255.99:128:a);r.setAttribute(`aInfo`,new E(s,2)),o&&r.deleteAttribute(`_rnd`),n.push(r)});let r=u(n);return r.computeBoundingSphere(),r}function oc(e){return e.uReflect.value>0?e.uPlane.value?`floor`:`water`:`eye`}function H(e,t,...n){let[r,i]=[e.onBeforeRender,e.onAfterRender],a=e.geometry.drawRange;return e.onBeforeRender=(...i)=>{r.apply(e,i),n.includes(oc(t))&&(a.count=-1)},e.onAfterRender=(...t)=>{i.apply(e,t),a.count=1/0},e}var sc={iAt:3,iSize:3,iQuat:4,iOwn:1},U=e=>Math.min(-1,Math.max(0,e)/10-999),W=class{mesh;buffer;stride;count=0;constructor(e,t,n,r=sc,i){this.stride=Object.values(r).reduce((e,t)=>e+t,0),this.buffer=new g(new Float32Array(Math.max(1,n)*this.stride),this.stride);let a=new N;a.index=e.index;for(let[t,n]of Object.entries(e.attributes))a.setAttribute(t,n);let o=0;for(let[e,t]of Object.entries(r))a.setAttribute(e,new ae(this.buffer,t,o)),o+=t;a.instanceCount=0,this.mesh=new T(a,t),this.mesh.frustumCulled=!1,this.mesh.visible=!1,i&&(this.mesh.customDepthMaterial=i)}clear(){this.count=0}add(...e){(this.count+1)*this.stride>this.buffer.array.length||this.buffer.array.set(e,this.count++*this.stride)}copy(e){(this.count+1)*this.stride<=this.buffer.array.length&&this.buffer.array.set(e,this.count++*this.stride)}send(){this.buffer.clearUpdateRanges(),this.buffer.addUpdateRange(0,this.count*this.stride),this.buffer.needsUpdate=!0,this.mesh.geometry.instanceCount=this.count,this.mesh.visible=this.count>0}},cc=class{eye=new j;lens=1;straight=new x;mirrored=new x;ball=new y;m=new st;under=new x;flip=new st;look(e,t){e.updateMatrixWorld(),e.getWorldPosition(this.eye),this.lens=Math.min(1,1.9/e.projectionMatrix.elements[5]),this.m.multiplyMatrices(e.projectionMatrix,e.matrixWorldInverse),this.straight.setFromProjectionMatrix(this.m,e.coordinateSystem,e.reversedDepth),this.mirrored.setFromProjectionMatrix(this.flip.makeScale(1,-1,1).premultiply(this.m),e.coordinateSystem,e.reversedDepth),this.under.setFromProjectionMatrix(this.flip.makeScale(1,-1,1).setPosition(0,2*(t??0),0).premultiply(this.m),e.coordinateSystem,e.reversedDepth)}far(e,t,n){return Math.hypot(e-this.eye.x,t-this.eye.y,n-this.eye.z)*this.lens}direct(e,t,n,r){return this.ball.center.set(e,t,n),this.ball.radius=r,this.straight.intersectsSphere(this.ball)}sees(e,t,n,r){return this.direct(e,t,n,r)||this.mirrored.intersectsSphere(this.ball)||this.under.intersectsSphere(this.ball)}},lc=170,uc=620,dc=1150,el=class{static files=e=>e.flatMap(e=>[e,`${e}_far`]);sets;rows;kind;reach;constructor(e,t,n,r,i,a,o){let{houses:s}=t.info,c=t.floats(s.at),l=t.floats(s.scale),u=t.floats(s.yaw);this.rows=Array.from({length:s.n},(e,t)=>new Float32Array([c[t*3],c[t*3+1],c[t*3+2],l[t*3],l[t*3+1],l[t*3+2],0,Math.sin(u[t]/2),0,Math.cos(u[t]/2),t*.618%1])),this.kind=t.bytes(s.kind),this.reach=s.kinds.map(e=>n.part(e).boundingSphere.center.length()+n.part(e).boundingSphere.radius),this.sets=s.kinds.map((t,c)=>{let l=this.kind.reduce((e,t)=>e+ +(t===c),0),u=n.outline(`${t}_far`,18);u.computeBoundingBox();let d=u.boundingBox,f=d.getSize(new j),p=d.getCenter(new j),m=new dt(f.x,f.y,f.z).translate(p.x,p.y,p.z);m.setAttribute(`aInfo`,new E(new Uint8Array(48).map((e,t)=>t%2?128:R(`city`)),2));let h=m.getAttribute(`uv`);for(let e=0;e<h.count;e++)h.setXY(e,h.getX(e)*(e<8?f.z:f.x),h.getY(e)*f.y);let g={full:new W(n.part(t),i,160),plain:new W(n.part(`${t}_far`),i,1200),outline:new W(n.outline(`${t}_far`,2.4),i,1600),bulk:new W(m,a,l)};e.add(g.full.mesh,g.plain.mesh,g.outline.mesh,g.bulk.mesh);for(let[e,n]of Object.entries(g))n.mesh.name=`${t} ${e}`;g.full.mesh.renderOrder=U(30),g.plain.mesh.renderOrder=U(lc),g.outline.mesh.renderOrder=U(uc),g.bulk.mesh.renderOrder=U(dc);for(let e of Object.values(g))H(e.mesh,r,`water`,`floor`);let _=new W(m,a,l,sc,o);for(let e=0;e<s.n;e++)this.kind[e]===c&&_.copy(this.rows[e]);return _.send(),_.mesh.layers.enable(1),_.mesh.onBeforeRender=(e,t,n)=>{let i=n.type===`OrthographicCamera`||oc(r)===`water`;_.mesh.geometry.drawRange.count=i?1/0:-1},e.add(_.mesh),g})}cull(e){for(let e of this.sets)for(let t of Object.values(e))t.clear();for(let t=0;t<this.kind.length;t++){let n=this.rows[t],r=n[0],i=n[1],a=n[2],o=this.reach[this.kind[t]]*1.3;if(!e.direct(r,i,a,o))continue;let s=e.far(r,i,a),c=this.sets[this.kind[t]];(s<lc?c.full:s<uc?c.plain:s<dc?c.outline:c.bulk).copy(n)}for(let e of this.sets)for(let t of Object.values(e))t.send()}},G={transparent:!0,blending:2,depthWrite:!1},tl=`
uniform vec3 uBall;
varying vec2 vAt;
varying float vEdge;
varying float vNear;
varying vec3 vMirror;
varying vec3 vTo;
void main() {
  vec3 c = (modelMatrix * vec4(uBall, 1.0)).xyz;
  vec3 f = c - cameraPosition;
  float d = length(f);
  f /= d;
  vec3 r = normalize(cross(f, vec3(0.0, 1.0, 0.0)));
  vec3 u = cross(r, f);
  float R = 600.0;
  vEdge = d * R / sqrt(max(d * d - R * R, 1e4));
  vNear = smoothstep(660.0, 1050.0, d);
  vAt = position.xy * 4400.0;
  vec3 w = c + r * vAt.x + u * vAt.y;
  vMirror = w;
  vTo = w - cameraPosition;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}
`,nl=`
${k}
${B}
uniform float uReflect;
uniform float uPlane;
uniform float uRingShow;
uniform float uPxPerRad;
varying vec2 vAt;
varying float vEdge;
varying float vNear;
varying vec3 vMirror;
varying vec3 vTo;
void main() {
  if (uReflect > 0.5 && vMirror.y > uPlane) discard;
  float r = length(vAt);
  if (r > 2200.0) discard;
  float x = max(r - vEdge, 0.0);
  float a = atan(vAt.y, vAt.x);
  // Rays: how thick the smoke stands along each bearing, drifting slowly, finer near the ball.
  float turn = uTime * 0.004;
  vec2 way = vAt / max(r, 1.0);
  float ray = noise2(way * 5.0 + turn + r * 0.0002) * 0.34 + noise2(way * 13.0 - turn * 1.7 + r * 0.0005) * 0.3 + noise2(way * 34.0 + turn) * 0.2 + noise2(vAt * 0.0032 + turn) * 0.16;
  ray = mix(0.4, 1.6, smoothstep(0.3, 0.7, ray));
  float px = length(vTo) / uPxPerRad;
  // The rim itself is a few metres of raw sun. Seen from far enough to be thinner than a pixel, it keeps its light.
  float rim = 9.0 * exp(-x / max(6.0, px * 0.8));
  float e = rim + (0.7 * exp(-x / 38.0) + 0.1 * exp(-x / 300.0)) * ray;
  e *= 1.0 - smoothstep(1100.0, 2050.0, r);
  gl_FragColor = vec4(vec3(1.0, 0.84, 0.62) * e * uRingShow * vNear, 1.0);
}
`,rl=`
uniform vec3 uSunWay;
varying vec3 vDir;
varying float vY;
void main() {
  mat3 m = mat3(modelMatrix);
  vec3 s = m * uSunWay;
  vec3 r = normalize(cross(s, vec3(0.0, 1.0, 0.0)));
  vec3 u = cross(r, s);
  vec3 d = s * 9000.0 + (r * position.x + u * position.y) * 26000.0;
  vDir = d;
  vY = m[1][1];
  gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + d, 1.0);
}
`,il=`
${k}
uniform vec3 uSunWay;
uniform float uSunShow;
uniform float uWhite;
varying vec3 vDir;
varying float vY;
void main() {
  vec3 d = normalize(vDir);
  d.y *= vY;
  if (d.y < -0.02) discard;
  float a = acos(clamp(dot(d, uSunWay), -1.0, 1.0));
  float w = fwidth(a);
  float disc = (1.0 - smoothstep(0.03 - w, 0.03 + w, a)) * 220.0 + exp(-a / 0.037) * 7.5 + exp(-a / 0.24) * 1.0;
  float cloud = 0.55 + 0.6 * fbm2(d.xy * 3.0 + uTime * 0.002);
  float white = exp(-a / 0.17) * cloud;
  float soft = 1.0 - smoothstep(0.7, 0.92, a);
  // Through more smoke the light goes from white to brass.
  gl_FragColor = vec4(mix(vec3(1.0, 0.96, 0.9), vec3(1.0, 0.7, 0.4), smoothstep(0.04, 0.5, a)) * (disc * uSunShow + white * uWhite) * soft, 1.0);
}
`,al=`
${k}
${B}
uniform float uReflect;
uniform float uPlane;
uniform float uPxPerRad;
attribute vec2 aLook;      // how wide, and what: 0 a lamp, 1 a welder's arc, 2 a billet under a hammer, 3 the smoke that it lights
varying vec3 vCol;
varying vec3 vP;
varying vec3 vMirror;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vMirror = w.xyz;
  vP = w.xyz;
  if (uReflect > 0.5) vP.y = 2.0 * uPlane - vP.y;
  vec4 v = viewMatrix * w;
  float dist = max(-v.z, 1.0);
  float px = aLook.x / dist * uPxPerRad;
  float shown = max(px, 2.6);
  // Far lamps are drawn as the design drew them: never less than nine tenths of a pixel of full light.
  // In the small picture the Voyager takes of the world, a pixel is wide: there they keep to their own light.
  float power = pow(max(px, 0.9 * min(uPxPerRad / 600.0, 1.0)) / shown, 2.0);
  float id = float(gl_VertexID);
  if (aLook.y > 1.5) {
    // A struck billet flares and throws its light on the smoke about it; it cools until the next blow.
    float warning = smoothstep(0.47, 0.89, fract(uBeat));
    float flare = exp(-fract(uBeat) * (aLook.y > 2.5 ? 5.0 : 7.0)) * uWork;
    vCol = aLook.y > 2.5 ? vec3(1.0, 0.86, 0.7) * 1.7 * flare * smoothstep(900.0, 2600.0, dist) : vec3(1.0, 0.9, 0.74) * mix(1.5, 60.0, smoothstep(120.0, 900.0, dist)) * power * flare;
    vCol += vec3(1.0, 0.238, 0.032) * warning * uWork * (aLook.y > 2.5 ? 0.84 : 8.0 * power);
  } else {
    float spark = aLook.y > 0.5 ? step(0.45, hash12(vec2(id, floor(uTime * 11.0)))) * 4.0 : 1.0;
    float own = 0.6 + 0.8 * hash12(vec2(id, 3.0));
    vCol = (aLook.y > 0.5 ? vec3(0.8, 0.9, 1.0) * uWork : mix(vec3(1.0, 0.66, 0.34), vec3(1.0, 0.8, 0.56), hash12(vec2(id, 9.0))) * uWindows * pulse(vP)) * 26.0 * power * spark * own;
  }
  gl_PointSize = shown;
  gl_Position = projectionMatrix * v;
  if (uReflect > 0.5 && vP.y < uPlane) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`,ol=`
${k}
${B}
${ns}
varying vec3 vCol;
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(c, c);
  if (r2 > 1.0) discard;
  // Only what the air lets through; the air's own light is already behind it.
  vec3 through = sight(vec3(1.0), vP) - sight(vec3(0.0), vP);
  gl_FragColor = vec4(vCol * exp(-r2 * 2.6) * (1.0 - r2 * r2) * through, 1.0);
}
`,sl=`
${k}
varying float vSun;
attribute vec4 iAt;        // place, strength
attribute vec3 iLook;      // width, height, warmth
varying vec2 vUv;
varying vec4 vLook;
varying vec3 vP;
varying vec3 vMirror;
uniform float uReflect;
uniform float uPlane;
void main() {
  vec3 c = (modelMatrix * vec4(iAt.xyz, 1.0)).xyz;
  vec3 f = normalize(c - cameraPosition);
  vec3 r = normalize(cross(f, vec3(0.0, 1.0, 0.0)));
  vec3 u = cross(r, f) * sign(modelMatrix[1][1]);
  vec3 w = c + r * position.x * iLook.x + u * position.y * iLook.y;
  vUv = position.xy * 2.0;
  vLook = vec4(iLook, iAt.w);
  vSun = uSunCol.g > 0.0 ? shadowVis(vec3(w.x, abs(w.y), w.z)) : 1.0;
  vMirror = w;
  vP = w;
  if (uReflect > 0.5) vP.y = 2.0 * uPlane - vP.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}
`,cl=`
${k}
varying float vSun;
${B}
${ns}
varying vec2 vUv;
varying vec4 vLook;
void main() {
  if (uReflect > 0.5 && vP.y < uPlane) discard;
  float e = dot(vUv, vUv);
  if (e > 1.0) discard;
  float seed = fract(vLook.x * 0.137 + vLook.y * 0.071) * 40.0;
  vec2 q = vUv * vec2(vLook.x / vLook.y, 0.75) * 1.5 + seed;
  q.y -= uTime * 0.09 * 60.0 / vLook.y;
  float warp = fbm2(q * 0.9 + uTime * 0.02);
  float n = fbm2(q * 1.6 + vec2(warp * 1.8, warp * 0.7));
  float a = (1.0 - smoothstep(0.02, 1.0, e)) * smoothstep(0.36, 0.72, n) * vLook.w;
  float mu = max(dot(-toEye(), uHazeDir), 0.0);
  vec3 lit = uA0 * (0.5 * (uAmb + uGround) + min((uShafts < 0.0 ? uSunCol * -uShafts : uHazeSun) * hg(mu, 0.6) * 0.0796, vec3(0.9)) * vSun);
  vec3 col = lit * mix(0.8, 1.9, smoothstep(0.45, 0.8, n));
  col = mix(col, vec3(0.9, 0.42, 0.18), vLook.z * uWork * (1.0 - smoothstep(-1.0, 0.2, vUv.y)) * (0.7 + 0.6 * exp(-fract(uBeat) * 5.0)));
  float near = smoothstep(2.0, 40.0, distance(vP, cameraPosition));
  a *= near;
  gl_FragColor = vec4(sight(col, vP) * a, a);
}
`,K=(e,t)=>(e.frustumCulled=!1,e.renderOrder=t,e),ll=(e,t)=>K(new T(new _(1,1),new M({uniforms:{...e,...t},vertexShader:tl,fragmentShader:nl,side:2,...G})),20),ul=(e,t)=>K(new T(new _(1,1),new M({uniforms:{...e,...t},vertexShader:rl,fragmentShader:il,side:2,...G})),10);function dl(e,t,n,r){let i=new de;return i.setAttribute(`position`,new E(n,3)),i.setAttribute(`aLook`,new E(r,2)),K(new re(i,new M({uniforms:{...e,...t},vertexShader:al,fragmentShader:ol,...G})),30)}var eu=`
${k}
${B}
uniform float uReflect;
uniform float uPlane;
uniform float uPxPerRad;
attribute vec4 aSpark;     // its bearing, how fast it goes out and up, and its number
varying vec3 vCol;
varying vec3 vP;
varying vec3 vMirror;
void main() {
  // Scale flies off a billet as the ram lands, skips once on the deck and goes out.
  float t = fract(uBeat) * ${oi.toFixed(1)};
  float life = 0.35 + 0.8 * fract(aSpark.w * 7.31);
  float again = fract(aSpark.w * 3.7 + floor(uBeat) * 0.618);
  float a = aSpark.x + again * 6.2832;
  float drag = (1.0 - exp(-2.2 * t)) / 2.2;
  float h = 4.0 + aSpark.z * drag - 4.9 * t * t;
  vec3 l = position + vec3(cos(a) * aSpark.y * drag, max(h, 0.15 + 0.35 * abs(sin(t * 9.0 + again * 6.0)) * step(h, 0.15)), sin(a) * aSpark.y * drag);
  vec4 w = modelMatrix * vec4(l, 1.0);
  vMirror = w.xyz;
  vP = w.xyz;
  if (uReflect > 0.5) vP.y = 2.0 * uPlane - vP.y;
  vec4 v = viewMatrix * w;
  float px = (0.14 + 0.3 * fract(aSpark.w * 5.3)) / max(-v.z, 1.0) * uPxPerRad;
  float shown = max(px, 2.2);
  float left = max(1.0 - t / life, 0.0);
  vCol = mix(vec3(1.0, 0.36, 0.1), vec3(1.0, 0.82, 0.55), left) * 220.0 * left * pow(px / shown, 2.0) * uWork;
  gl_PointSize = shown;
  gl_Position = projectionMatrix * v;
  if (left <= 0.0 || uWork <= 0.0 || (uReflect > 0.5 && vP.y < uPlane)) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`,tu=260;function nu(e,t,{at:n,along:r,n:i,step:a}){let o=new de,s=[],c=[];for(let e=0;e<i*tu;e++){let t=e*.61803%1,i=(e*.7548%1)**2;s.push(...n.map((t,n)=>t+r[n]*a*Math.floor(e/tu))),c.push(t*6.2832,14+60*i,3+24*(e*.5698%1),t)}return o.setAttribute(`position`,new E(new Float32Array(s),3)),o.setAttribute(`aSpark`,new E(new Float32Array(c),4)),K(new re(o,new M({uniforms:{...e,...t},vertexShader:eu,fragmentShader:ol,...G})),31)}var q=230;function ru(e,t,{at:n,along:r,right:i,n:a,step:o}){let s=new N;return s.setAttribute(`position`,new E(new Float32Array([-230,0,50,q,0,50,q,0,q,-230,0,q]),3)),s.setIndex([0,1,2,0,2,3]),s.instanceCount=a,K(new T(s,new M({uniforms:{...e,...t,uAt:{value:n},uAlong:{value:r},uRight:{value:i}},vertexShader:`
uniform vec3 uAt, uAlong, uRight;
varying vec3 vP;
varying vec3 vMirror;
flat varying vec3 vFrom;
void main() {
  vFrom = uAt + uAlong * ${o.toFixed(1)} * float(gl_InstanceID);
  vP = vMirror = vec3(0.0, 0.7, 0.0) + vec3(vFrom.x, 0.0, vFrom.z) + uAlong * position.x + uRight * position.z;
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
}`,fragmentShader:`
${k}
${B}
${ns}
flat varying vec3 vFrom;
float swell(vec2 q) { return noise2(q * 0.16 + uTime * 0.21) * 1.6 + noise2(q.yx * 0.55 - uTime * 0.4) * 0.55 + noise2(q * 1.7 + uTime * 0.9) * 0.16; }
void main() {
  if (uReflect > 0.5 || uWork <= 0.0) discard;
  vec2 out_ = vP.xz - vFrom.xz;
  float d = length(out_);
  float f = fract(uBeat - d / 330.0);
  float wave = exp(-f * 6.0) * smoothstep(0.0, 0.05, f) * (1.0 - smoothstep(${(q*.45).toFixed(1)}, ${q.toFixed(1)}, d));
  if (wave < 0.004) discard;
  float px = length(fwidth(vP.xz));
  vec3 v = toEye();
  float lit = 0.3;
  if (px < 9.0) {
    vec2 e = vec2(0.35, 0.0);
    float h = swell(vP.xz);
    vec2 slope = (vec2(swell(vP.xz + e.xy), swell(vP.xz + e.yx)) - h) / e.x * (1.0 - smoothstep(1.0, 9.0, px));
    vec3 n = normalize(vec3(-slope.x, 1.0, -slope.y));
    // The faces of the swell that lean toward the blow take its light; the rest stay dark.
    float lean = dot(n.xz, -out_ / d) / 0.55;
    lit = pow(clamp(lean, 0.0, 1.0), 2.0) * (1.0 + 5.0 * smoothstep(0.55, 0.95, lean));
    lit = mix(lit, 0.3, smoothstep(2.0, 9.0, px));
  }
  float fres = 0.12 + 0.88 * pow(1.0 - clamp(v.y, 0.0, 1.0), 3.0);
  vec3 col = vec3(1.0, 0.86, 0.68) * wave * lit * fres;
  gl_FragColor = vec4(sight(col, vP) - sight(vec3(0.0), vP), 1.0);
}`,side:2,...G})),29)}function iu(e,t,{at:n,along:r,n:i,step:a}){let o=Array.from({length:2*i},(e,t)=>n.map((e,n)=>e+r[n]*a*(t>>1)+(n===1?5+t%2*16:0)));return dl(e,t,new Float32Array(o.flat()),new Float32Array(o.flatMap((e,t)=>t%2?[95,3]:[13,2])))}function au(e,t){let n=new _(2,2),r=new N;r.index=n.index,r.setAttribute(`position`,n.getAttribute(`position`)),r.instanceCount=8;let i=new T(r,new M({uniforms:{...e,...t},vertexShader:`
${k}
${B}
varying vec2 vAt;
varying vec3 vCol;
void main() {
  vec4 fire = uFireAt[gl_InstanceID];
  vec4 v = viewMatrix * vec4(fire.xyz, 1.0);
  float r = max(1.2, 0.13 * length(v.xyz));
  vAt = position.xy;
  float flash = fire.w > 1.5 ? blow(length(v.xyz)) : 1.0;
  vCol = flash * uFireCol[gl_InstanceID] * 5.5 / (r * r) * step(0.5, fire.w);
  gl_Position = projectionMatrix * (v + vec4(position.xy * r, 0.0, 0.0));
}`,fragmentShader:`
varying vec2 vAt;
varying vec3 vCol;
void main() {
  float k = max(1.0 - dot(vAt, vAt), 0.0);
  gl_FragColor = vec4(vCol * k * k, 1.0);
}`,...G,depthTest:!1}));return c(K(i,40))}function ou(e,t,n){let r=new _(1,1),i=new N;i.index=r.index,i.setAttribute(`position`,r.getAttribute(`position`)),i.setAttribute(`iAt`,new w(new Float32Array(n.flatMap(e=>[...e.at,e.k])),4)),i.setAttribute(`iLook`,new w(new Float32Array(n.flatMap(e=>[e.w,e.h,e.warm])),3)),i.instanceCount=n.length;let a=new M({uniforms:{...e,...t},vertexShader:sl,fragmentShader:cl,side:2,transparent:!0,blending:5,blendSrc:201,blendDst:205,depthWrite:!1});return K(new T(i,a),25)}var su=[`turn`,`stand`,`cup`,`strike`,`haul`,`bow`,`sit`,`lean`,`open`,`step`,`shove`,`prop`],cu=[[``,24],[`_far`,240],[`_dot`,2600]],lu=su.flatMap(e=>cu.map(([t])=>`person_${e}${t}`)),uu={iAt:3,iQuat:4,iBody:4,iWarm:4,iFoot:1},du=1.62,ed=.34,J=Math.PI/180,Y=du*Math.sin(60*J),td={haul:{tip:25,on:-.8,sink:.25},shove:{tip:-19,on:.8,sink:.2},strike:{tip:-26,on:.3,sink:.1},step:{tip:-9,on:.3,sink:.12},cup:{tip:8,on:0,sink:.16},stand:{tip:7,on:0,sink:.16}},nd=new j(0,0,1),rd=110,id=e=>e.arc>0&&e.p1>6.28,ad=(e,t)=>(e%t+t)%t,od=e=>Math.min(1,Math.max(0,e));function sd(e,t){let n=od((e-.2)/.8);return t?n*n*(3-2*n):n**2.7}function cd(e){let t=Math.floor(e/2),n=(60-(e-t*2)*60)*J;return{gone:t*2*Y+Y-du*Math.sin(n),up:ed+du*Math.cos(n),turn:-e*60*J}}var ld=class{info;bodies=new Map;thrown=[];loads;shade;here;constructor(e,t,n,r,i){this.info=i;let a=V(n,r,`BODY`),o=cs(n,r),s=i.files.reduce((e,t)=>e+(id(t)?rd:dd(t)),0)+60;for(let r of su){let c=r===`turn`?s:i.people.filter(e=>e.pose===r||r===`open`&&e.pose===`mark`).length+1,l=cu.map(([e])=>new W(t.part(`person_${r}${e}`),a,c,uu));this.bodies.set(r,l),l.forEach((e,t)=>e.mesh.renderOrder=U(t?cu[t-1][1]:5)),l.forEach((e,t)=>H(e.mesh,n,`water`,...t===2?[`floor`]:[])),e.add(...l.map(e=>e.mesh));for(let t of l.slice(0,2)){let n=new T(t.mesh.geometry,o);n.frustumCulled=!1,n.renderOrder=6,n.visible=!1,this.thrown.push(n),e.add(n)}}let c=new dt(1.8,.8,.9),l=c.getAttribute(`position`).count;c.setAttribute(`aInfo`,new E(new Uint8Array(l*2).map((e,t)=>t%2?128:R(`hot`)),2)),this.loads=new W(c,V(n,r,`PART`),400,sc),this.shade=new W(new it(1,20).rotateX(-Math.PI/2),tf(n,r),900,{iAt:3,iSize:1}),this.shade.mesh.renderOrder=5,e.add(H(this.loads.mesh,n,`water`),H(this.shade.mesh,n,`water`,`floor`));let u=new j(0,1,0);this.here=i.people.map((e,t)=>{let n=new S().setFromAxisAngle(u,e.yaw);return e.up&&n.premultiply(new S().setFromUnitVectors(u,new j(...e.up))),{pose:e.pose,set:e.set,at:new j(...e.at),q:n,yaw:e.yaw,k:e.k,tile:+!!e.tile,own:t*.618%1,late:e.late,i:t}})}update(e,t,n,r,i){let[a,o,s]=[new j,new S,new S],c=[...[...this.bodies.values()].flat(),this.loads,this.shade];for(let e of c)e.clear();for(let t of this.info.files)i(t.set)&&this.walk(t,e,r);for(let c of this.here){if(!i(c.set))continue;let{x:l,y:u,z:d}=c.at;if(c.pose===`mark`&&n)this.put(`open`,r,l,u,d,0,c.q,c.k,0,1,c.own);else if(c.pose===`mark`){let t=Math.floor(e)+c.i,n=e=>e%2?1:-1,i=9*J*(n(t)+(n(t+1)-n(t))*sd(od(e-Math.floor(e)),!0)),a=Math.sign(i)||1,o=-a*60*J+i,s=-a*Y-du*Math.sin(o);this.put(`turn`,r,l+Math.cos(c.yaw)*s*c.k,u,d-Math.sin(c.yaw)*s*c.k,(ed+du*Math.cos(o))*c.k,c.q,c.k,i,1,c.own)}else{let n=td[c.pose];if(!n||t<.5)this.put(c.pose,r,l,u,d,0,c.q,c.k,0,c.tile,c.own);else{let t=e-c.late-.03*c.own,i=(ci(t)-.32*si(t))*(.8+.4*c.own);a.set(n.on*i*c.k,-n.sink*i*c.k,0).applyQuaternion(c.q),this.put(c.pose,r,l+a.x,u+a.y,d+a.z,0,o.copy(c.q).multiply(s.setFromAxisAngle(nd,n.tip*J*i)),c.k,0,c.tile,c.own)}}}for(let e of c)e.send();for(let e of this.thrown)e.visible=n&&e.geometry.instanceCount>0}walk(e,t,n){let r=dd(e),i=Math.floor(t),a=t-i,o=r*e.spacing,s=0,c=r;if(id(e)){let{x:t,y:r,z:a}=n.eye;if(Math.hypot(Math.hypot(t,a)-e.arc,r-e.p0[1])>rd/2*e.spacing)return;let o=(Math.atan2(t,-a)-Math.atan2(e.p0[0],-e.p0[2]))*e.arc;s=Math.round((o-i*Y)/e.spacing)-rd/2,c=s+rd}let l=ef(e),u=new S,d=new j(0,1,0),f=[0,0,0,0],p=(t,n)=>{let r=od((a-.35)/.65),s=(t+r*r*(3-2*r))*e.spacing+i*Y+a*Y;l((s%o+o)%o,n),n.y+=3.42+1.3*r*(1-r)*4*.45},m={x:0,y:0,z:0,yaw:0},h={x:0,y:0,z:0,yaw:0};for(let t=s;t<c;t++){let s=ad(t,r);if(e.skip&&s%e.skip[0]>=e.skip[1])continue;let c=(s+i)%2,g=cd(i+s%2+sd(a,c===0));l(((s*e.spacing+g.gone-s%2*Y)%o+o)%o,m);let _=(s*.618+e.p0[0])%1,v=1+(_-.5)*.1;if(!n.sees(m.x,m.y+2,m.z,4))continue;let y=e.load?((s-i)%e.load+e.load)%e.load:-1;f[3]=0,(y===0||y===1)&&(p(s-y,h),[f[0],f[1],f[2]]=[h.x,h.y,h.z],f[3]=1,y===0&&this.loads.add(h.x,h.y,h.z,1,1,1,0,Math.sin(h.yaw/2),0,Math.cos(h.yaw/2),_)),this.put(`turn`,n,m.x,m.y,m.z,(g.up-.07*Math.exp(-a*9)*(c===0))*v,u.setFromAxisAngle(d,m.yaw),v,g.turn,1,Math.abs(_),f)}}put(e,t,n,r,i,a,o,s,c,l,u,d=ud){let f=t.far(n,r,i),p=cu.findIndex(([,e])=>f<e);p<0||!t.sees(n,r+2,i,4)||(this.bodies.get(e)[p].add(n,r+a,i,o.x,o.y,o.z,o.w,s,c,l,u,d[0],d[1],d[2],d[3],r),f<260&&o.x===0&&o.z===0&&this.shade.add(n,r+.05,i,2.7*s))}},ud=[0,0,0,0];function dd(e){let t=e.arc?e.arc*e.p1:Math.hypot(...e.p1.map((t,n)=>t-e.p0[n]));return 2*Math.floor(t/e.spacing/2)}function ef(e){let[t,n,r]=e.p0;if(e.arc){let i=Math.atan2(t,-r);return(t,r)=>{let a=i+t/e.arc;r.x=e.arc*Math.sin(a),r.y=n,r.z=-e.arc*Math.cos(a),r.yaw=-a}}let[i,,a]=e.p1,o=Math.hypot(i-t,a-r),[s,c]=[(i-t)/o,(a-r)/o];return(e,i)=>{i.x=t+s*e,i.y=n,i.z=r+c*e,i.yaw=Math.atan2(-c,s)}}function tf(e,t){return new M({uniforms:{...e,...t},transparent:!0,depthWrite:!1,blending:5,blendSrc:208,blendDst:200,polygonOffset:!0,polygonOffsetFactor:-2,polygonOffsetUnits:-2,vertexShader:`
attribute vec3 iAt;
attribute float iSize;
varying vec2 vAt;
void main() {
  vAt = position.xz;
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(iAt + position * iSize, 1.0);
}`,fragmentShader:`
varying vec2 vAt;
void main() {
  float r = length(vAt);
  float k = 1.0 - 0.72 * pow(1.0 - min(r, 1.0), 0.8);
  gl_FragColor = vec4(vec3(k), 1.0);
}`})}var X=new j(0,820,0),nf={landing:2600,skin:500,tally:1500,rim:1600,rest:700,beat:2600,hammers:9e3},rf=[.25,.5,1,2,4,8,16],af=new Set([`hammers`,`rest`,`rim`]),of=1150,sf=1.7,cf=46,lf=new et(1,1,1),uf=(e,t,n)=>Math.min(n,Math.max(t,e)),df=e=>(e.layers.enable(1),e),Z=(e,t,n)=>{let r=Math.min(1,Math.max(0,(n-e)/(t-e)));return r*r*(3-2*r)},ep=[{x:40,z:420,y:500,round:210,speed:14,span:9,count:15},{x:-320,z:-900,y:1040,round:380,speed:16,span:11,count:21},{x:430,z:-1500,y:1150,round:330,speed:17,span:11,count:19},{x:60,z:-2350,y:1010,round:260,speed:15,span:9,count:17},{x:-900,z:400,y:1300,round:640,speed:19,span:14,count:25}].map(e=>({...e,woken:!0}));function Q(e,t,n,r=!1){let i=new dt(...t).translate(...n).toNonIndexed();if(r){let[e,t,n]=[i.getAttribute(`position`),i.getAttribute(`normal`),i.getAttribute(`uv`)];for(let r=0;r<n.count;r++)n.setXY(r,Math.abs(t.getX(r))>.5?e.getZ(r):e.getX(r),Math.abs(t.getY(r))>.5?e.getZ(r):e.getY(r))}else i.deleteAttribute(`uv`);return i.setAttribute(`aInfo`,new E(new Uint8Array(i.getAttribute(`position`).count*2).map((t,n)=>n%2?128:R(e)),2)),i}function tp(){return u([...[-1,1].map(e=>Q(`iron`,[6.4,.7,.5],[0,.35,e],!0)),...[-1.9,1.9].map(e=>Q(`rib`,[.6,.4,2.8],[e,.85,0],!0)),Q(`hot`,[4.8,1.4,1.5],[0,1.75,0],!0)])}function np(e){return u(e?[Q(`iron`,[17,2.5,5.5],[0,1.25,0]),Q(`hot`,[13,2.6,3.2],[0,3.5,0])]:[Q(`city`,[17,6.5,5.5],[0,3.25,0]),Q(`lamp`,[14,.7,5.8],[0,4.6,0])])}var rp=class e{shape;shared;forge;voyager;ties;storks;scenery;pupil=1;moving=new Map;gaze=new cc;scores=new Float32Array(8);direction=new j;placed=new Map;sizes=new Map;city;crowd;sleds;marks=new Map;near=[];pall=new de;cranes;open=NaN;air=null;light=cn.eclipse;constructor(e,t,n,r,i,a,o){this.shape=e,this.shared=t,this.forge=n,this.voyager=i,this.ties=a,this.storks=o;let s=e.info.cables.length*4,l=[`steel`,`iron`,`plate`,`hot`].map(R);this.cranes=nc(new Float32Array(s*3),new Float32Array(s*3),new Float32Array(s*4),new Uint8Array(s*2).map((e,t)=>t%2?117:l[t/2%4])),this.pall.setAttribute(`position`,new E(new Float32Array(1536),3)),this.pall.setIndex(Array.from({length:256},(e,t)=>[2*t,2*((t+1)%256),2*((t+1)%256)+1,2*t,2*((t+1)%256)+1,2*t+1]).flat());let u=new T(this.pall,new ut({side:2}));u.customDepthMaterial=u.material,u.layers.set(1),u.frustumCulled=!1;let d=[ll(t,n),ul(t,n)];r.add(u,...d),this.scenery={group:r,shell:d,bounds:new y(new j(0,500,0),3700),basin:[0,1500,0,30],opens:()=>this.pupil};let f=new nt({color:1513243,side:2});for(let e of[-1,1]){let t=new ee(600,20,16,e*Math.PI/2,Math.PI,0,Math.PI*.7);t.translate(0,X.y,0),this.put(e<0?`ballW`:`ballE`,c(new T(t,f)),!1)}}get info(){return this.shape.info}get files(){return{info:this.shape.info,bin:this.shape.bin}}static async load(t){let n=ds.load(),r=n.then(e=>rc.load([...new Set([...e.info.parts.map(e=>e.part),`jaw_leg`,...el.files(e.info.houses.kinds),...lu])])),[i,o,c]=await Promise.all([n,d.load(t),r]),l={uBeat:{value:0},uWork:{value:1},uWetY:{value:-1e4},uBall:{value:X.clone()},uGapHalf:{value:new le(75,600)},uRake:{value:new j},uRakeK:{value:0},uShore:{value:new at},uSeamK:{value:0},uRingK:{value:0},uSkyLit:{value:new et},uSunWay:{value:new j(0,0,-1)},uWindows:{value:1},uFireCount:{value:0},uFireAt:{value:Array.from({length:8},()=>new at)},uFireCol:{value:Array.from({length:8},()=>new et)},uRingShow:{value:1},uSunShow:{value:0},uWhite:{value:0}},f=new ne,p=V(t,l,`BOX`),m=V(t,l,`MESHED`,2),h={boxes:ss(t,l,`BOX`),meshed:ss(t,l,`MESHED`)},g=(e,t,n)=>{let r=new T(e,t);return r.customDepthMaterial=n,r},_=up(i),v=rn(t,ep,`bird`,`${k}varying vec3 vP;`,`hazeTo(vec3(0.72, 0.7, 0.66) * (uAmb + uSunCol * 0.3 * abs(dot(n, uSunDir))), cameraPosition, vP)`);f.add(H(v.mesh,t,`water`,`floor`));let y=new e(i,t,l,f,o,_,v),b=new Set([...i.info.sets.map(e=>e.set),...i.info.meshes.map(e=>e.set),...i.info.rings.map(e=>e.set)]);for(let e of b){for(let{geometry:n,falls:r}of i.boxes(e))y.put(e,ap(g(n,p,h.boxes),r,t));for(let t of i.meshes(e))y.put(e,g(t,m,h.meshed))}let ee=V(t,l,`OUTSIDE`,2);for(let e of i.outside())y.put(`bowl`,g(e,ee,h.meshed));let te=new T(an([{far:8300,high:1500,seed:4.2,pass:.05},{far:12500,high:3e3,seed:.7,pass:.1}]),a(t,{albedo:[.075,.062,.055],hills:{folds:1500,snow:1250}}));te.name=`burnt hills`,f.add(H(te,t,`water`,`floor`));let x=g(y.cranes,p,h.boxes);x.frustumCulled=!1,f.add(H(x,t,`floor`));let S=df(g(_,p,h.boxes));S.frustumCulled=!1,f.add(H(S,t,`floor`));for(let e of i.info.lamps)y.put(e.set,H(dl(t,l,i.floats(e.at),i.floats(e.look)),t,`floor`),!1);let C=V(t,l,`PART`,2),w=ss(t,l,`PART`);y.city=new el(f,i,c,t,C,V(t,l,`DISTRICT`),w),y.crowd=new ld(f,c,t,l,i.info),y.buildTrains(),y.sleds=new W(tp(),C,i.info.sleds.length,sc),f.add(H(y.sleds.mesh,t,`water`));let re=i.info.parts.filter(e=>e.part.startsWith(lp));for(let[e,n]of[`hammers`,`ram`].map(e=>[e,new W(u(re.filter(t=>t.set===e).map(e=>c.part(e.part).clone().applyMatrix4(new st().makeRotationY(e.yaw).setPosition(...e.at)))),C,1)]))y.marks.set(e,n),f.add(H(n.mesh,t,`water`,`floor`));let ie=[...i.info.parts.map(e=>e.part).filter(e=>!e.startsWith(lp)),...i.info.struts.map(()=>`jaw_leg`)];for(let e of new Set(ie)){let n=new W(c.part(e),C,ie.filter(t=>t===e).length,sc,w);n.mesh.name=e,y.placed.set(e,n);let{center:r,radius:i}=c.part(e).boundingSphere;y.sizes.set(e,{ball:r.length()+i,reach:i*160}),i<75?H(n.mesh,t,`water`,`floor`):H(n.mesh,t,`floor`),f.add(i>=75?df(n.mesh):n.mesh)}return f.add(iu(t,l,i.info.hammers),nu(t,l,i.info.hammers),ru(t,l,i.info.hammers),ou(t,l,i.info.steam)),o.detail=`near`,f.add(o.object,s(t),au(t,l)),y}put(e,t,n=!0){n&&df(t),t.name=e,this.scenery.group.add(t);let r=this.moving.get(e)??[];r.push(t),this.moving.set(e,r);let i=nf[e],a=t.geometry.boundingSphere;i&&a&&this.near.push({object:t,at:a.center,reach:i+a.radius})}buildTrains(){let e=V(this.shared,this.forge,`TRAIN`),{trains:t,shuttles:n}=this.shape.info;for(let r of[!1,!0]){let i=[],a=[];for(let e of t.filter(e=>e.hot===r))for(let t=0;t<e.cars;t++)i.push(e.a,e.r,e.z),a.push(t,e.way,1);for(let e of n.filter(e=>e.hot===r))for(let t=0;t<e.cars;t++)i.push(e.x,e.z,-e.y),a.push(t,1,0);let o=new N;for(let[e,t]of Object.entries(np(r).attributes))o.setAttribute(e,t);o.setAttribute(`iAt`,new w(new Float32Array(i),3)),o.setAttribute(`iCar`,new w(new Float32Array(a),3)),o.instanceCount=i.length/3;let s=new T(o,e);s.frustumCulled=!1,H(s,this.shared,`water`,`floor`),this.scenery.group.add(s)}}setHour(e,t){this.air=e,this.light=t;let n=this.forge;n.uSunWay.value.set(...f(e.sun)),n.uSkyLit.value.setRGB(...t.skyLit),n.uSeamK.value=t.seam,n.uRingK.value=t.ring,n.uWindows.value=t.windows,this.hang(t.torn),this.storks.wake(t.sun)}hang(e){let t=this.forge.uSunWay.value,n=new S().setFromUnitVectors(sp,t),r=this.pall.getAttribute(`position`),i=new j;for(let a=0;a<r.count;a+=2){let o=a/r.count*Math.PI*2,s=Math.min(8900,640+e*(1500+260*Math.sin(o*5+1)+170*Math.sin(o*11)+110*Math.sin(o*23+2)+60*Math.sin(o*47))),c=Math.cos(o),l=Math.sin(o);i.set(c*s+e*300,l*s,0).applyQuaternion(n).addScaledVector(t,2700).add(X),r.setXYZ(a,i.x,i.y,i.z),i.set(c*9e3,l*9e3,0).applyQuaternion(n).addScaledVector(t,2700).add(X),r.setXYZ(a+1,i.x,i.y,i.z)}r.needsUpdate=!0}update(e){let t=this.forge,n=this.shared,{beat:r}=e,i=e.camera.position,a=this.light.sun>.5?void 0:this.deckUnder(i);a?this.scenery.floor=a:delete this.scenery.floor,t.uWetY.value=a?.y??-1e4,this.gaze.look(e.camera,a?.y??null),t.uBeat.value=r,t.uWork.value=e.work;let o=this.nearLamps(this.gaze.eye,r,e.work);this.see(this.gaze.eye,e.camera.getWorldDirection(this.direction),o);let s=e.voyager,c=this.voyager.object;c.position.set(s.x,s.y,s.z),this.voyager.detail=i.distanceTo(c.position)<100?`near`:`far`,c.rotation.set(s.pitch,s.heading,s.bank,`YXZ`),this.voyager.apply(s.pose);let l=this.light.seam===0&&this.light.torn===0;n.uShafts.value=Z(20,120,e.open)*(l?-this.light.glow:1);let u=e.open!==this.open;u&&this.pull(e.open),this.lay(cf*(e.work>.5?1-ci(r):1),t=>e.work>.5?ci(r-t):0,u),this.hoist(r,e.open,e.work),this.city.cull(this.gaze);let d=this.light.sun>.5;this.crowd.update(r,e.work,d,this.gaze,t=>t===`lip`?d:t!==`beat`||e.open<60),this.sort();for(let e of this.near)e.object.visible=!e.object.userData.gone&&this.gaze.eye.distanceTo(e.at)<e.reach;return u}sort(){for(let e of this.moving.values())for(let t of e){let e=t.geometry.boundingSphere;!e||t.renderOrder>0||(t.renderOrder=U(Math.hypot(e.center.x+t.position.x-this.gaze.eye.x,e.center.y-this.gaze.eye.y,e.center.z-this.gaze.eye.z)-e.radius))}}see(e,t,n){let r=this.forge,i=this.shared,a=this.air,o=X.clone().sub(e),s=o.length();o.divideScalar(s);let c=r.uSunWay.value,l=e.clone().sub(X),u=l.dot(c),d=u>0?1:Z(560,900,l.addScaledVector(c,-u).length()),f=(1-Z(640,1e3,s))*Z(-40,20,u),p=(1-Z(60,110,Math.abs(e.x)))*(1-Z(575,598,s)),m=+(this.light.seam>0);r.uSunShow.value=Math.max(this.light.sun,f),r.uWhite.value=3*p*m,r.uRingShow.value=+(this.light.seam>0);let h=new j().crossVectors(o,new j(0,1,0)).normalize();r.uRake.value.copy(X).addScaledVector(h,430).add(new j(0,-560,0));let{hammers:g}=this.shape.info,[_,,v]=g.at.map((t,n)=>e.getComponent(n)-t),y=Math.min(g.n*g.step,Math.max(0,_*g.along[0]+v*g.along[2])),b=1-Z(70,420,Math.hypot(_-g.along[0]*y,e.y-g.at[1],v-g.along[2]*y)),ee=Math.sign(_*g.right[0]+v*g.right[2]),te=new j(...g.right).multiplyScalar(640*ee).addScaledVector(new j(...g.along),-260).add(e);r.uShore.value.set(te.x,260,te.z,.55*m*b),r.uRakeK.value=this.light.rake*d,i.uHazeDir.value.copy(m>0&&f<.5?o:c);let x=[.125,.134,.146].map(e=>e*(1+.6*f+1.2*p));i.uGlint.value.setRGB(1,.98,.95).multiplyScalar(this.light.seam>0?.35*(1-d):0),this.light.seam>0&&i.uSunCol.value.setRGB(...a.sun.color).multiplyScalar(1.7*f),m>0?i.uHazeSun.value.setRGB(x[0],x[1],x[2]):i.uHazeSun.value.setRGB(...a.sun.color).multiplyScalar(this.light.glow*Math.min(1,this.light.torn));let S=1+.75*d*m;i.uAmb.value.setRGB(a.ambient[0]*S,a.ambient[1]*S,a.ambient[2]*S);let ne=Z(-.35,.45,-t.dot(o))*(1-f)*m;this.pupil=(1+.16*d*m+.5*ne-.45*f*m)/(1+.012*n*this.light.windows)}deckUnder(e){let{at:t,along:n,right:r,n:i,step:a}=this.shape.info.hammers,o=e.clone().sub(new j(...t)),[s,c]=[new j(...n),new j(...r)],l=new j(...t).addScaledVector(s,uf(o.dot(s),-100,i*a)).addScaledVector(c,uf(o.dot(c),-48,48)),[u,d]=[new j(11,58.75,1584),new j(52,58.75,1300)],f=d.sub(u),p=u.addScaledVector(f,uf(e.clone().sub(u).dot(f)/f.lengthSq(),0,1)),m=Math.hypot(e.x,e.z),h=[l,p,new j(e.x,0,e.z).multiplyScalar(uf(m,3001,3300)/Math.max(m,1)).setY(900)].filter(t=>t.y<e.y).sort((t,n)=>t.distanceToSquared(e)-n.distanceToSquared(e))[0];return h&&h.distanceTo(e)<90?{y:h.y,over:new rt(h,h),near:60}:void 0}nearLamps(e,t,n){let r=this.forge.uFireAt.value,i=this.forge.uFireCol.value,a=t-Math.floor(t),o=n*(1+1.4*si(t)),s=1-.25*n*Math.exp(-a*7),c=0,l=0;this.scores.fill(0);for(let t of this.shape.info.lights){let[n,a,u]=t.at,d=(n-e.x)**2+(a-e.y)**2+(u-e.z)**2;af.has(t.set)||(c+=t.watts/(d+20));let f=t.set===`hammers`,p=t.watts/(4*Math.PI*Math.PI)*sf*(f?o:s),m=p/(d+100);if(!p||m<=this.scores[7])continue;let h=Math.sqrt(p*(f?4:1)/.0015);if(!this.gaze.sees(n,a,u,h))continue;let g=Math.min(l,7);for(;g&&this.scores[g-1]<m;)this.scores[g]=this.scores[g-1],r[g].copy(r[g-1]),i[g].copy(i[g-1]),g--;this.scores[g]=m,r[g].set(n,a,u,f?2:1),i[g].setRGB(...t.color).lerp(lf,.45).multiplyScalar(p),l<8&&l++}this.forge.uFireCount.value=l;for(let e=l;e<8;e++)r[e].w=0;return c}pull(e){this.open=e;for(let[e,t]of this.moving)for(let n of t)n.position.x=this.outward(e);this.moving.get(`gap`)?.forEach(t=>t.visible=e<60),this.moving.get(`beat`)?.forEach(t=>t.userData.gone=e>=60),this.forge.uGapHalf.value.x=75+e,dp(this.shape,this.ties,e)}outward(e){return e===`ballW`||e===`clawW`?-this.open:e===`ballE`||e===`clawE`?this.open:e===`armW`?-this.housing():e===`armE`?this.housing():0}housing(){return Math.max(of,780+this.open+60)-of}lay(e,t,n){let[r,i]=[new S,new S];for(let e of this.placed.values())e.clear();for(let t of this.shape.info.parts){if(t.part.startsWith(lp)||t.set===`beat`&&this.open>=60)continue;let r=t.at[0]+this.outward(t.set),i=t.at[1]+(t.set===`ram`?e:0),{ball:a,reach:o}=this.sizes.get(t.part),s=Math.max(...t.scale);!n&&(this.gaze.far(r,i,t.at[2])>o*s||!this.gaze.sees(r,i,t.at[2],a*s))||this.placed.get(t.part).add(r,i,t.at[2],...t.scale,0,Math.sin(t.yaw/2),0,Math.cos(t.yaw/2),t.at[2]*.37%1)}let a=this.shape.info.hammers.at;for(let[t,n]of this.marks)n.clear(),this.gaze.far(a[0],a[1],a[2])<1600&&n.add(0,t===`ram`?e:0,0,1,1,1,0,0,0,1,.4),n.send();this.sleds.clear();for(let e of this.shape.info.sleds){let[n,a,o]=e.at;if(this.gaze.far(n,a,o)>900||!this.gaze.sees(n,a,o,5))continue;let s=t(e.late);r.setFromAxisAngle(op,e.yaw).multiply(i.setFromAxisAngle(sp,-.11*s)),this.sleds.add(n-Math.cos(e.yaw)*.7*s,a+.3*s,o+Math.sin(e.yaw)*.7*s,1,1,1,r.x,r.y,r.z,r.w,n*.37%1)}this.sleds.send(),this.legs(this.housing());for(let e of this.placed.values())e.send()}hoist(e,t,n){let r=this.cranes.getAttribute(`iAt`),i=this.cranes.getAttribute(`iSize`),a=this.cranes.getAttribute(`iQuat`),o=n*(17*si(e)-48*ci(e));this.shape.info.cables.forEach(({a:n,b:s,side:c,sag:l},u)=>{let d=.42+.27*Math.sin(e*.22+u*2.41),f=n[0]+d*(s[0]+c*t-n[0]),p=n[1]+d*(s[1]-n[1])-4*l*d*(1-d),m=n[2]+d*(s[2]-n[2]),h=97+u%3*12-o,g=(e,t,n,o,s)=>{let c=u*4+e;r.setXYZ(c,f,p-t,m),i.setXYZ(c,n,o,s),a.setXYZW(c,0,0,0,1)};g(0,0,21,13,15),g(1,h/2,1.6,h,1.6),g(2,h,29,16,13),g(3,h+7,24,5,14)}),r.needsUpdate=i.needsUpdate=a.needsUpdate=!0}legs(e){let t=new st,n=new S,[r,i,a,o,s]=Array.from({length:5},()=>new j);for(let c of this.shape.info.struts){r.set(...c.a).setX(c.a[0]+Math.sign(c.a[0])*e),i.set(...c.b);let l=a.subVectors(i,r).length();a.divideScalar(l),s.crossVectors(a,op).normalize(),o.crossVectors(s,a),n.setFromRotationMatrix(t.makeBasis(a,o,s)),this.placed.get(`jaw_leg`).add(r.x,r.y,r.z,l/600,1,1,n.x,n.y,n.z,n.w,.5)}}},ip={eye:1,water:7,floor:12};function ap(e,t,n){let r=e.geometry,i=r.instanceCount,a=new j,o=new j;return e.onBeforeRender=(s,c,l)=>{let u=r.boundingSphere;a.copy(u.center).applyMatrix4(e.matrixWorld);let d=Math.max(0,a.distanceTo(o.setFromMatrixPosition(l.matrixWorld))-u.radius),f=oc(n),p=l.type===`OrthographicCamera`?17:f===`eye`?0:f===`water`?16:24,m=Math.max(p,d/n.uPxPerRad.value*ip[f]),h=i;rf.forEach((e,n)=>{m>e&&(h=t[n])}),r.instanceCount=h,h||(r.drawRange.count=-1)},e.onAfterRender=()=>{r.drawRange.count=1/0,r.instanceCount=i},e}var op=new j(0,1,0),sp=new j(0,0,1),cp=10,lp=`hammer_mark_`;function up(e){let t=e.info.cables.length*cp,n=R(`iron`),r=nc(new Float32Array(t*3),new Float32Array(t*3),new Float32Array(t*4),new Uint8Array(t*2).map((e,t)=>t%2?t*37%255:n));return dp(e,r,0),r}function dp(e,t,n){let[r,i,a]=[`iAt`,`iSize`,`iQuat`].map(e=>t.getAttribute(e)),o=new j,s=new j,c=new j,l=new S,u=new j(1,0,0),d=0,f=(e,t)=>{c.subVectors(s,o);let n=c.length();l.setFromUnitVectors(u,c.divideScalar(n)),r.setXYZ(d,(o.x+s.x)/2,(o.y+s.y)/2,(o.z+s.z)/2),i.setXYZ(d,n,e,t),a.setXYZW(d,l.x,l.y,l.z,l.w),d++};for(let t of e.info.cables){let e=new j(...t.b);e.x+=t.side*n;let r=new j(...t.a),i=(n,i)=>i.lerpVectors(r,e,n).setY(r.y+(e.y-r.y)*n-4*t.sag*n*(1-n));for(let e=0;e<cp;e++)i(e/cp,o),i((e+1)/cp,s),f(t.r,t.r)}r.needsUpdate=i.needsUpdate=a.needsUpdate=!0}var em=[`eclipse`,`first-light`,`sun`,`daylight`],$=em.map(e=>p(sn,e)),tm=async(e,t,r)=>{let i=new n(e,{...o[t],turns:!0,reflection:.29,volume:.2,wakeCells:256,sea:{mirror:9,shade:3}}),[a,s]=await Promise.all([rp.load(i.shared),fetch(`${us}solids.json`).then(e=>e.json())]),c=function(e){let t=ai(e);return ue(t,co(t))}({...a.files,kit:s}),l=r?es(c,r):lo(c);return en(c,l,lt,ce),new rm(c,l,i,a)};function nm(e){let t=Math.min(Math.floor(e),em.length-2),n=Math.min(1,Math.max(0,e-t)),[r,i]=[cn[em[t]],cn[em[t+1]]],a=(e,t)=>e+(t-e)*n;return{seam:a(r.seam,i.seam),ring:a(r.ring,i.ring),rake:a(r.rake,i.rake),glow:a(r.glow,i.glow),windows:a(r.windows,i.windows),sun:a(r.sun,i.sun),torn:a(r.torn,i.torn),skyLit:[a(r.skyLit[0],i.skyLit[0]),a(r.skyLit[1],i.skyLit[1]),a(r.skyLit[2],i.skyLit[2])]}}var rm=class{world;state;pipeline;stage;sights=[ln,{x:0,y:1500,z:-1500}];shown=-1;day=!1;constructor(e,t,n,r){this.world=e,this.state=t,this.pipeline=n,this.stage=r,this.light(t.scene.light)}get ready(){return this.pipeline.ready}light(e){if(this.shown>=0&&Math.abs(e-this.shown)<.004&&!(e>=3&&this.shown<3))return;let t=Math.min(Math.floor(e),em.length-2),n=r($[t],$[t+1],Math.min(1,e-t));this.stage.setHour(n,nm(e)),this.shown<0?(this.day=e>=2.5,this.pipeline.setWorld(this.day?$[3]:n,this.stage.scenery)):this.day?this.pipeline.relight(n):(this.pipeline.relight(e>2?{...n,sky:$[2].sky}:n),e>0&&this.pipeline.turn($[3].sky,Math.min(1,Math.max(0,e-2)),0)),this.pipeline.reshadow(),this.shown=e}draw({camera:n,eye:r,pose:i,dt:a}){let{stage:o,pipeline:s}=this,{voyager:c,scene:l,time:u}=this.state;this.light(l.light),t(n,r);let{at:d,lie:f}=c;o.update({time:u,open:l.open,work:l.work,beat:l.beat,camera:n,voyager:{x:d.x,y:d.y,z:d.z,...e(f),pose:i}})&&s.reshadow(),o.voyager.light(s.renderer,s.scene),s.render(n,u,a,{x:d.x,z:d.z,heading:Math.atan2(f.fwd.z,f.fwd.x),onWater:c.body.touching===`water`,halfLength:2.5})}save(e){return uo(this.state,e)}};export{rm as Helios,tm as open};