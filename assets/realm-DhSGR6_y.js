import{$ as e,$t as t,Bn as n,Cn as r,Dt as i,Et as a,Q as o,Rn as s,Sn as c,Tn as l,Tt as u,U as d,Un as f,W as p,X as m,Yt as h,_r as g,_t as _,d as v,en as y,er as b,f as x,ft as S,g as C,gr as w,gt as T,h as ee,hr as te,ht as E,in as D,it as ne,jt as O,k as re,kt as ie,mt as k,nt as ae,or as oe,qt as se,sr as ce,st as le,tn as ue,tt as de,u as et,v as tt,vt as nt,wn as rt,wt as it,x as at,z as ot}from"./index-BU-0128N.js";import{_ as st,a as ct,d as lt,g as ut,h as dt,l as en,m as tn,n as nn,r as rn,t as an,u as on,v as sn}from"./model-6Y4-72VG.js";import{t as cn}from"./low-sun-8gvrpqwI.js";import{t as ln}from"./shot-CAfJzMis.js";import{t as un}from"./ranges-datM7RVO.js";var dn=Math.PI/180,er={name:`Helios Forge`,hour:`eclipse`,sun:{azimuth:-90*dn,elevation:22*dn,color:[3,2.85,2.64],size:.03,disc:40,hidden:!0},ambient:[.064,.074,.098],ground:[.034,.034,.034],haze:{extinction:[19e-5,192e-6,196e-6],height:900,albedo:[1,1,1],g:.6,cast:{toward:[1.35,1.02,.78],away:[.78,.94,1.24],close:2}},sky:{file:`sky/w6-pall.jpg`,sunU:.5,below:2,gain:.3},water:{absorb:[.5,.4,.36],scatter:[2e-4,3e-4,4e-4],ripple:.04,wind:1.2,gust:420,swell:{amplitude:.05,length:46,heading:1.4},rain:0},bake:1,grade:{exposure:1.3,contrast:.32,saturation:1.16,shadows:[.81,.96,1.09],highlights:[1.12,1,.83],bloom:.02,vignette:.22,film:1.38},hours:{"first-light":{sun:{color:[12,11.5,10.7]},ambient:[.36,.375,.395],sky:{file:`sky/w6-pall.jpg`,sunU:.5,below:2,gain:.5},haze:{extinction:[15e-5,152e-6,156e-6],g:.12},grade:{exposure:1.25}},sun:{sun:{color:[6.2,4.7,3.1]},ambient:[.29,.36,.45],ground:[.07,.072,.076],sky:{file:`sky/w6-pall.jpg`,sunU:.5,below:2,gain:.85,tint:[.78,.94,1.14]},haze:{extinction:[95e-6,97e-6,102e-6]},grade:{exposure:.86,contrast:.44,saturation:1.42,shadows:[.8,.95,1.12],bloom:.03}},daylight:{sun:{color:[10.4,7.7,5]},ambient:[.6,.67,.8],ground:[.5,.44,.37],haze:{extinction:[6e-5,63e-6,68e-6],g:.4},sky:{file:`sky/w6-day.jpg`,sunU:.5,below:2,gain:2.5,tint:[1.12,1.02,.94]},water:{scatter:[.01,.022,.029]},grade:{exposure:.92,contrast:.34,saturation:1.24,shadows:[.93,.99,1.05],bloom:.03}}}},tr={eclipse:{seam:105e4,ring:2e5,glow:0,rake:12e6,skyLit:[.42,.45,.49],windows:1,sun:0,torn:0},"first-light":{seam:0,ring:0,glow:2.5,rake:0,skyLit:[.42,.45,.49],windows:1,sun:0,torn:0},sun:{seam:0,ring:0,glow:.3,rake:0,skyLit:[1.2,1.4,1.62],windows:.24,sun:1,torn:1},daylight:{seam:0,ring:0,glow:.8,rake:0,skyLit:[.75,.86,.98],windows:.04,sun:1,torn:5}},A=_(0,820,0),nr=-36*Math.PI/180,rr={r:390,top:-20*Math.PI/180},ir=1150,ar={middle:1,most:2.4},or=1,sr={bowl:`bowl`,hammers:`bowl`,landing:`bowl`,pier:`bowl`,skin:`ballW`,tally:`bowl`,rim:`bowl`,rest:`bowl`,arms:`bowl`,lip:`bowl`,ballW:`ballW`,clawW:`ballW`,ballE:`ballE`,clawE:`ballE`,armW:`armW`,armE:`armE`,gap:`gap`,beat:`beat`},cr=e=>ne(S(e,_(1,0,0)),S(e,_(0,1,0)),S(e,_(0,0,1)));function lr({info:e,bin:t}){let n={bowl:[],ballW:[],ballE:[],armW:[],armE:[],gap:[],beat:[]};for(let r of e.sets){let e=sr[r.set];if(!e)continue;let i=new Float32Array(t,r.at[0],r.at[1]),a=new Float32Array(t,r.size[0],r.size[1]),o=new Int16Array(t,r.quat[0],r.quat[1]);for(let t=0;t<r.n;t++){let[s,c,l]=[a[t*3],a[t*3+1],a[t*3+2]],[,u,d]=[s,c,l].sort((e,t)=>e-t);if(u<ar.middle||d<ar.most)continue;let f={x:o[t*4]/32767,y:o[t*4+1]/32767,z:o[t*4+2]/32767,w:o[t*4+3]/32767};n[e].push({at:_(i[t*3],i[t*3+1],i[t*3+2]),size:_(s,c,l),rot:cr(f),is:r.set})}}return n}function ur(e,t,n,r,i=_(1,1,1)){let[a,o]=[Math.cos(r),Math.sin(r)];return(e[t]??[]).map(([e,s,c,l,u,d])=>{let[f,p,h]=[e*i.x,s*i.y,c*i.z];return{at:m(n,_(f*a+h*o,p,-f*o+h*a)),size:_(l*i.x,u*i.y,d*i.z),rot:_(0,r,0),is:t}})}function dr({info:e,bin:t,kit:n}){let r={bowl:[],ballW:[],ballE:[],armW:[],armE:[],gap:[],beat:[]};for(let t of e.parts){let e=sr[t.set];e&&n[t.part]&&r[e].push(...ur(n,t.part,_(...t.at),t.yaw,_(...t.scale)))}let{houses:i}=e,a=new Float32Array(t,i.at[0],i.at[1]),o=new Float32Array(t,i.yaw[0],i.yaw[1]),s=new Float32Array(t,i.scale[0],i.scale[1]),c=new Uint8Array(t,i.kind[0],i.kind[1]);for(let e=0;e<i.n;e++)r.bowl.push(...ur(n,i.kinds[c[e]],_(a[e*3],a[e*3+1],a[e*3+2]),o[e],_(s[e*3],s[e*3+1],s[e*3+2])));return r}function ei(t,n){let r=t.map(({prof:e,a0:t,a1:n})=>({edges:e.slice(1).map(([t,n],r)=>{let[i,a]=e[r],o=t-i,s=n-a;return{start:i,floor:a-or,dr:o,dy:s,length2:o*o+s*s||1}}),whole:n-t>6.28,a0:t,a1:n})),i=Math.max(...t.flatMap(e=>e.prof.map(([e])=>e))),[a,o]=[Math.min(...t.flatMap(e=>e.prof.map(([,e])=>e))),Math.max(...t.flatMap(e=>e.prof.map(([,e])=>e)))];return{is:n,at:_(0,(a+o)/2,0),radius:Math.hypot(i,(o-a)/2)+or,near(t,n){let i=Math.hypot(t.x,t.z),a=(Math.atan2(t.x,-t.z)+2*Math.PI)%(2*Math.PI),o=1/0,s=0,c=1;for(let{edges:n,whole:l,a0:u,a1:d}of r)if(!(!l&&(a<u||a>d)))for(let r of n){let n=i-r.start,a=t.y-r.floor,l=e((n*r.dr+a*r.dy)/r.length2,0,1),u=n-r.dr*l,d=a-r.dy*l,f=u*u+d*d;f<o&&(o=f,s=u,c=d)}let l=Math.sqrt(o),u=s/(l||1)/(i||1);return n.x=u*t.x,n.y=c/(l||1),n.z=u*t.z,l-or}}}function ti(t){let n=n=>{let r=Math.hypot(n.x,n.y,n.z),i=Math.asin(e(n.y/r,-1,1)),a=75-t*n.x,o=Math.max(Math.abs(r-598)-3.5,a,r*Math.sin(nr-i)),s=Math.max(Math.abs(r-rr.r)-3,a,r*Math.sin(i-rr.top));return Math.min(o,s)},r=.5;return{is:`plate`,at:m(A,_(t*600*.5,0,0)),radius:690,near(e,t){let i=_(e.x-A.x,e.y-A.y,e.z-A.z),a=n(i),o=_(n(_(i.x+r,i.y,i.z))-n(_(i.x-r,i.y,i.z)),n(_(i.x,i.y+r,i.z))-n(_(i.x,i.y-r,i.z)),n(_(i.x,i.y,i.z+r))-n(_(i.x,i.y,i.z-r))),s=Math.hypot(o.x,o.y,o.z)||1;return Object.assign(t,_(o.x/s,o.y/s,o.z/s)),a}}}function ni(t,n,r){let i=_(n.x-t.x,n.y-t.y,n.z-t.z),a=i.x*i.x+i.y*i.y+i.z*i.z;return{is:`leg`,at:_((t.x+n.x)/2,(t.y+n.y)/2,(t.z+n.z)/2),radius:Math.sqrt(a)/2+r,near(n,o){let s=e(((n.x-t.x)*i.x+(n.y-t.y)*i.y+(n.z-t.z)*i.z)/a,0,1),c=_(n.x-t.x-i.x*s,n.y-t.y-i.y*s,n.z-t.z-i.z*s),l=Math.hypot(c.x,c.y,c.z)||1;return Object.assign(o,_(c.x/l,c.y/l,c.z/l)),l-r}}}var ri=Math.PI/180,j=(e,t,n)=>_(e*Math.sin(t*ri),n,-e*Math.cos(t*ri)),M=[1500,1590,1700,1850,1980,2160,2290,2480,2620,2790,3e3],ii=[30,78,170,232,372,440,560,610,748,800,900],N=e=>Math.max(ir,780+e+60)-ir,ai=1e7,P={x:{pivot:{at:_(0,-1e7,0),axis:_(0,0,1)},angle:0},y:{pivot:{at:_(-1e7,0,0),axis:_(0,0,1)},angle:0}},F={x:e=>-e/ai,y:e=>e/ai},oi=42,si=[{id:`instructions`,text:`Something keeps the sun dark. Find it.`},{id:`ball`,text:`A ball of iron round their sun. One slit of it lights the forge.`},{id:`hammers`,text:`Eleven hammers, one beat. Feet, trains and steam all keep it.`},{id:`kept`,text:`The beat is kept up here, on foot, over the light.`},{id:`tally`,text:`A tile for every life given to the work. The next pegs are in.`},{id:`skin`,text:`Four of them work up here. Only they have seen it.`},{id:`listen`,text:`They have stopped to listen. The hammers are losing the beat.`},{id:`silence`,text:`Nine hundred years of one beat. Then this.`},{id:`cold`,text:`The kiln is going cold. Nothing more will be made here.`},{id:`jaws`,text:`The steam that drove the hammers is free. The jaws take it.`},{id:`day`,text:`Day, down through their smoke. Not one of them has seen it.`},{id:`lip`,text:`They shade their eyes with two hands, and keep looking.`},{id:`chose`,text:`Recorded: they chose to make. It cost them the sun.`}];function ci(e){let{info:t}=e,n=t.hammers,r=_(...n.along),i=_(...n.right),a=_(...n.at),o=(e,t,n)=>m(m(m(a,k(r,e)),k(i,t)),_(0,n,0)),s=Array.from({length:n.n},(e,t)=>o(t*n.step,0,0)),c=lr(e),l=dr(e),u=e=>[...c[e],...l[e]],d=e=>t.struts.map(t=>ni(_(t.a[0]+Math.sign(t.a[0])*N(e),t.a[1],t.a[2]),_(...t.b),oi)),f=t.parts.filter(e=>e.set===`ram`&&e.part===`hammer_ram`).map((t,n)=>({id:`ram-${n}`,...P.y,solids:ur(e.kit,t.part,_(...t.at),t.yaw,_(...t.scale))}));return{id:`helios`,parts:[{id:`bowl`,solids:u(`bowl`),shapes:[ei(t.rings.filter(e=>e.set===`bowl`),`tread`),ei(t.rings.filter(e=>e.set===`tally`),`tally`)]},{id:`ballW`,...P.x,solids:u(`ballW`),shapes:[ti(-1)]},{id:`ballE`,...P.x,solids:u(`ballE`),shapes:[ti(1)]},{id:`armW`,...P.x,solids:u(`armW`)},{id:`armE`,...P.x,solids:u(`armE`)},{id:`gap`,solids:u(`gap`)},{id:`beat`,solids:u(`beat`)},{id:`legs`,solids:[],shapes:d(0)},{id:`legs-out`,solids:[],shapes:d(850)},...f],ears:[{id:`beat`,part:`beat`,at:_(0,1013,-292),job:`beat`,reach:650,latchSeconds:3,tone:65},{id:`jaws`,part:`bowl`,at:j(3014,0,929),job:`jaws`,reach:420,latchSeconds:4,tone:49}],places:[{id:`pier`,at:o(350,0,60),half:_(560,120,560)},{id:`walk`,at:_(0,1012,-260),half:_(75,30,60)},{id:`tally`,at:j(2140,216,385),half:_(140,30,140)},{id:`crown`,at:_(0,1400,0),half:_(420,120,420)},{id:`lip`,at:j(3015,351,920),half:_(260,80,260)}],words:si,thermals:[{at:_(250,300,-1300),radius:200,high:1400,rises:22},{at:_(-900,300,-900),radius:240,high:1400,rises:24},{at:_(800,300,-600),radius:220,high:1400,rises:24}],start:{at:_(620,1270,-2900),yaw:Math.PI+.23,mode:`air`,pace:60},bound:{at:_(0,0,0),radius:4600},sun:_(0,Math.sin(22*ri),-Math.cos(22*ri)),info:t,anvils:s,along:r,right:i,pier:o,lip:j(3014,351,905)}}var li=1.5;function ui(e){let t=e-Math.floor(e);return Math.max(0,Math.min(1,(t-.48)/.19,(.97-t)/.14))}function I(e){let t=e-Math.floor(e);if(t>.71)return((t-.71)/.29)**2.25;let n=Math.min(1,Math.max(0,(t-.05)/.51));return 1-n*n*(3-2*n)}var di=3,ea=.36,ta=.6,na={after:4,over:14},ra={after:2,over:32},ia=6,aa=(e,t)=>!e.story.beats.has(t)&&!!e.story.beats.add(t),oa=e=>e-Math.floor(e),sa=(e,t)=>e<40?0:e<250?E((e-40)/210):e<850?1+E((e-250)/600):2+E(t/ia),L=(e,t,n,r)=>({cut:e,position:t,gaze:le(T(n,t)),fov:r}),ca=L(1,_(1665,928,2565),_(-560,-30,900),50),la=L(2,_(980,1160,520),_(380,820,0),58),ua=L(3,_(-2350,800,1e3),_(0,420,1180),52),da=L(4,_(0,61,1575),_(0,545,0),64),eo=L(5,_(-475,917.5,-3e3),_(130,345,0),60);function to(e){let t=e.scene,{act:n}=e.story;if(n===`stopping`||n===`silence`&&t.stopped!==void 0&&e.time-t.stopped<na.after+2)return ca;if(!(n!==`after`||t.light>=3))return t.light>=2.15?eo:t.light>=1.15?da:t.open>30?ua:la}function no(t,n,r){let i=n.scene,{act:a}=n.story;if(a===`visit`){let a=n.ears.get(`beat`)?.held??0;i.rate=o(i.rate,1-.25*e(a/di,0,1),3,r),a>1&&aa(n,`listening`)&&C(t,n,`listen`)}if(a===`stopping`){i.rate=Math.max(ea*.9,(1+n.story.since/di)**-1.4*.75);let e=oa(i.beat+i.rate*r/li);if(i.rate<=ea&&e>=ta&&oa(i.beat)<ta){i.beat=Math.floor(i.beat)+ta,i.rate=0,i.stopped=n.time,n.story={...n.story,act:`silence`,since:0};return}}i.beat+=i.rate*r/li}function ro(e,t){for(let n of t.events)n.kind===`enter`&&(n.place===`pier`&&t.story.act===`visit`&&C(e,t,`hammers`),n.place===`walk`&&t.story.act===`visit`&&C(e,t,`kept`),n.place===`tally`&&C(e,t,`tally`))}function io(e,t){let n=t.scene,{act:r}=t.story;for(let n of t.events)n.kind===`latched`&&(n.ear===`beat`&&r===`visit`&&(t.story={...t.story,act:`stopping`,since:0}),n.ear===`jaws`&&r===`silence`&&(t.story={...t.story,act:`after`,since:0},C(e,t,`jaws`)));if(n.stopped!==void 0){let r=t.time-n.stopped-na.after;n.work=1-E(r/na.over),r>-na.after+4.5&&C(e,t,`silence`),n.work<.4&&C(e,t,`cold`)}if(t.story.act!==`after`)return;let i=t.story.since;n.open=850*E((i-ra.after)/ra.over);let a=i-ra.after-ra.over;n.light=sa(n.open,Math.max(0,a)),t.angles.set(`ballW`,F.x(-n.open)),t.angles.set(`ballE`,F.x(n.open)),t.angles.set(`armW`,F.x(-N(n.open))),t.angles.set(`armE`,F.x(N(n.open))),n.open>=60&&t.gone.add(`gap`).add(`beat`),n.open>=425&&t.gone.add(`legs`).delete(`legs-out`),n.light>1.05&&C(e,t,`day`),n.light>2.3&&C(e,t,`lip`),n.light>=3&&aa(t,`chose`)&&C(e,t,`chose`)}function ao(e,t){let{act:n,beats:r}=t.story;if(t.voyager.mode!==`adrift`){if(n===`visit`)return{id:`beat`,ear:`beat`,label:`Quiet the hammers`,at:e.ears.find(e=>e.id===`beat`).at};if(n===`silence`)return t.scene.work<.6?{id:`jaws`,ear:`jaws`,label:`Open the jaws from the rim`,at:e.ears.find(e=>e.id===`jaws`).at}:void 0;if(n===`after`)return r.has(`chose`)?{id:`light`,label:`Fly up into the sunlight`,at:oo}:void 0}}var oo=_(0,1350,-500),so={near:220,gone:12},R=le(_(0,.375,-.927));function co(e){let t=e.scene,n=e.voyager;if(!t.left){if(!e.story.beats.has(`chose`)||ae(n.at,oo)>so.near)return;t.left={when:e.time,from:{...n.at}}}let r=e.time-t.left.when;n.mode=`adrift`,delete n.on;let i=Math.max(0,r-.4),a=5*i*i+12*i,o=_(-t.left.from.x*E(r/10),20*E(r/3),0);n.at=m(t.left.from,m(k(R,a),o)),n.vel=k(R,10*i+12),n.yaw=Math.atan2(-R.x,-R.z),r>so.gone&&aa(e,`departed`)&&(e.story={...e.story,act:`departed`,since:0})}var lo=4.2;function uo(e){let{at:t}=e.voyager,n=e.time-e.scene.left.when;if(n>lo){let e=E((n-lo)/(so.gone-lo));return{cut:6,position:m(t,_(8-6.5*e,2-8.5*e,21+5*e)),gaze:le(_(-.1+.08*e,.05+.19*e,-1)),fov:58}}let r=le(_(-R.x,0,-R.z)),i=de(r,_(0,1,0));return{position:m(t,m(k(r,-28),m(k(i,10),_(0,6+Math.min(n,12)*.4,0)))),gaze:le(m(r,m(k(i,-.3),_(0,-.2,0)))),fov:60}}function es(e){return{scene:()=>({beat:0,rate:1,work:1,open:0,light:0}),deaf:(e,t)=>t===`beat`?e.story.act!==`visit`:t===`jaws`?e.story.act!==`silence`||e.scene.work>.6:!1,step(t,n,r,i){let a=n.voyager;n.story.act===`start`&&(n.story={...n.story,act:`visit`,since:0},C(e,n,`instructions`),C(e,n,`ball`)),no(e,n,i),function(e,t){let n=t.scene,r=46*(n.work>.5?1-I(n.beat):1);for(let n=0;n<e.anvils.length;n++)t.angles.set(`ram-${n}`,F.y(r))}(e,n),ro(e,n),io(e,n);let o=a.at;co(n);let s=n.scene,c=s.left?uo(n):to(n);c?.cut?(n.shot=c,delete s.shots):c?n.shot=ln(s,c,i,s.left?T(a.at,o):void 0):(delete n.shot,delete s.shots),n.goal=ao(e,n)}}}function ts(e){let t=ee(e);t.gone.add(`legs-out`);for(let n=0;n<e.plan.anvils.length;n++)t.angles.set(`ram-${n}`,F.y(46));return t}var ns=(e,t)=>nt(e,t);function rs(e,t){let n=ts(e);if(t.act===`start`)return n;for(let e of t.beats)e!==`departed`&&n.story.beats.add(e);n.story.act=`visit`;let r=n.scene,i=e.plan.start.at;if(t.latches.includes(`beat`)&&(n.story={...n.story,act:`silence`,since:100},n.ears.get(`beat`).latched=!0,Object.assign(r,{beat:Math.floor(r.beat)+.6,rate:0,work:0,stopped:-100}),n.said.add(`listen`).add(`silence`).add(`cold`),i=_(0,1030,-200)),t.latches.includes(`jaws`)){n.story={...n.story,act:`after`,since:1e3},n.story.beats.add(`chose`),n.ears.get(`jaws`).latched=!0,Object.assign(r,{open:850,light:3}),n.angles.set(`ballW`,F.x(-850)).set(`ballE`,F.x(850)).set(`armW`,F.x(-N(850))).set(`armE`,F.x(N(850))),n.gone=new Set([`gap`,`beat`,`legs`]);for(let e of[`jaws`,`day`,`chose`])n.said.add(e);i=_(-300,1080,-500)}return n.voyager.at=i,at(n.voyager,30),n}var is=`iron.wall.tread.plate.rib.under.steel.chestwall.slab.block.city.slot.tile.chest.split.lit.rod.grease.spill.body.lamp.bar.arc.hot.ember.pour.melt.water`.split(`.`);function z(e){let t=is.indexOf(e);if(t<0)throw Error(`World VI has no matter called "${e}". There are: ${is.join(`, `)}.`);return t}var B=e=>`vMat == ${z(e)}`,V=`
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
  float late = distance(p, vec3(-600.0, 14.0, 560.0)) / 5000.0 / ${li.toFixed(1)};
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
`,as=`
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
`,os=`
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
  float px = (vMat >= ${z(`lamp`)} ? 2.2 : 0.9) * distance(mid, cameraPosition) / uPxPerRad;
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
  if (iBody.z < 0.5 && vMat == ${z(`split`)}) vMat = ${z(`under`)};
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
  vUv = onFace(l, n, vec3(17.0, 0.0, 5.5)) + iCar.x * 70.0;
  vRnd = fract(iCar.x * 0.618 + iAt.x);
  float run = gone(uBeat) * iCar.y - iCar.x * 19.0 * iCar.y;
  vec2 t = vec2(1.0, 0.0);
  vec3 at = vec3(mod(iAt.x + run + 1500.0, 3000.0) - 1500.0, iAt.y, iAt.z);
  if (iCar.z > 0.5) {
    float a = iAt.x + run / iAt.y;
    t = vec2(cos(a), sin(a));
    at = vec3(iAt.y * t.y, iAt.z, -iAt.y * t.x);
  }
  l = at + vec3(l.x * t.x - l.z * t.y, l.y, l.x * t.y + l.z * t.x);
  n = vec3(n.x * t.x - n.z * t.y, n.y, n.x * t.y + n.z * t.x);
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
`,ss=[[`iron`,[.014,.015,.017],[.07,.073,.078],[12,6,.12],[.35,1,0]],[`wall`,[.012,.013,.015],[.062,.066,.073],[24,15,.3],[.35,1,0]],[`tread`,[.012,.013,.014],[.05,.052,.056],[9,9,.15],[.35,1,0]],[`plate`,[.026,.027,.029],[.14,.144,.15],[14,14,.25],[.55,.6,0]],[`rib`,[.03,.031,.033],[.12,.12,.122],[18,9,.2],[.35,1,0]],[`under`,[.003,.003,.003],[.01,.01,.011],[40,40,.4],[.35,1,0]],[`steel`,[.32,.33,.35],[.6,.61,.63],[60,60,.4],[.9,.5,.3]],[`chestwall`,[.008,.008,.009],[.03,.03,.032],[6,4,.05],[.35,1,0]],[`slab`,[.018,.019,.021],[.085,.088,.094],[46,31,.4],[.3,1.5,0]],[`block`,[.016,.017,.019],[.075,.076,.08],[17,11,.14],[.3,1.2,0]],[`city`,[.016,.017,.019],[.075,.076,.08],[15,12,.12],[.3,1,0]],[`slot`,[.016,.017,.019],[.075,.076,.08],[15,12,.12],[.3,1,0]]],cs=e=>`vec3(${e.map(e=>e.toFixed(4)).join(`, `)})`,ls=`
${p}
${V}
${as}
${ot}
varying vec3 vN;
varying vec2 vUv;
varying float vFoot;
varying float vThin;
#ifdef OUTSIDE
const int vMat = ${z(`tread`)};   // known here, so nothing of the other surfaces is left in the shader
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
const vec3 LO[12] = vec3[12](${ss.map(e=>cs(e[1])).join(`, `)});
const vec3 HI[12] = vec3[12](${ss.map(e=>cs(e[2])).join(`, `)});
const vec3 PLATE[12] = vec3[12](${ss.map(e=>cs(e[3])).join(`, `)});
const vec3 SORT[12] = vec3[12](${ss.map(e=>cs(e[4])).join(`, `)});

/** Share of a pixel, w wide about x, that lies inside a..b. */
float cover(float x, float w, float a, float b) { return clamp(min(b, x + w * 0.5) - max(a, x - w * 0.5), 0.0, w) / w; }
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
    float pier = 1.0 - smoothstep(6.0 - foot, 9.0 + foot, bay), edge = 1.0 - smoothstep(0.0, 4.0 + foot, abs(bay - 8.0));
    float string_ = 1.0 - smoothstep(0.6, 2.2 + foot, abs(fract(h / 52.0) - 0.5) * 52.0);
    albedo *= mix(0.62, 1.5, pier) * (1.0 - 0.6 * edge * (1.0 - pier)) * (1.0 - 0.45 * string_);
    vec3 win = windows(vec2(round_, h), vec2(9.6, 13.0), 0.37, 0.10 + 0.5 * awake(p)) * step(24.0, h) * (1.0 - pier);
    albedo = mix(albedo, vec3(0.005), win.y * 0.8);
    vec3 flood = vec3(1.0, 0.56, 0.24) * exp(-pow(abs(bay) / 17.0, 2.0)) * (exp(-h / 58.0) * 1.5 + 0.12);
    float cornice = 1.0 - smoothstep(0.0, 3.0 + foot, abs(h - 200.0));
    return (mix(vec3(1.0, 0.5, 0.18), vec3(1.0, 0.78, 0.54), win.z) * win.x * 4.2 + albedo * flood * 7.0 + vec3(1.0, 0.62, 0.3) * cornice * 0.5) * uWindows;
  }
  float a = atan(p.z, p.x), out_ = r - 3300.0;
  albedo *= 0.45 + 0.9 * noise2(vec2(a * 260.0, r * 0.004));
  // Each run wanders as it goes, and has crusted over in plates.
  float bed = abs(noise2(vec2(a * 21.0 + 0.6 * noise2(vec2(r * 0.0017, a * 9.0)), r * 0.00042)) - 0.5);
  float wide = 0.010 * smoothstep(-40.0, 900.0, out_) + 0.004, soft = foot * 0.0011 + 0.002;
  float run = 1.0 - smoothstep(wide - soft, wide + soft, bed), crust = noise2(p.xz * 0.031 - vec2(cos(a), sin(a)) * uTime * 0.02) * 0.6 + noise2(p.xz * 0.011) * 0.4;
  float heat = run * (1.0 - smoothstep(0.34, 0.62, crust)) * exp(-out_ / 2600.0) * smoothstep(0.0, 60.0, out_);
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
  if (vMat >= ${z(`lamp`)}) {
    vec3 c = ${B(`lamp`)} ? vec3(1.0, 0.72, 0.42) * 14.0 * beam : ${B(`bar`)} ? vec3(1.0, 0.86, 0.66) * 11.0 * beam : ${B(`arc`)} ? vec3(0.8, 0.9, 1.0) * 60.0 : ${B(`hot`)} || ${B(`ember`)} ? vec3(1.0, 0.84, 0.62) * 16.0 : vec3(1.0, 0.84, 0.62) * 45.0;
    if (${B(`melt`)}) {
      float d = length(p.xz);
      float n = fbm2(p.xz * 0.045 + uTime * vec2(0.05, 0.03));
      float t = clamp(0.75 * (1.0 - d / 125.0) + (n - 0.5) * 1.8, 0.0, 1.0);
      c = mix(vec3(1.0, 0.22, 0.05), vec3(1.0, 0.74, 0.45), t) * pow(t, 1.8) * 26.0 * mix(0.03 * smoothstep(0.3, 1.0, uWindows), 1.0, uWork) + 0.01;
    }
    if (${B(`hot`)} || ${B(`pour`)}) c *= mix(0.02, 0.55 + 2.4 * smoothstep(0.51, 0.9, fract(uBeat)) + 3.0 * exp(-fract(uBeat) * 12.0), uWork);
    // A billet set up for a light goes out with the lamps.
    if (${B(`ember`)}) c *= uWindows;
    // Scale cools on a billet in flakes.
    if (${B(`hot`)} || ${B(`ember`)}) c *= mix(0.1, 1.0, smoothstep(0.33, 0.47, fbm2(vUv * 1.7 + vRnd * 9.0)));
    gl_FragColor = vec4(sight(c * vThin, p), 1.0);
    return;
  }
  if (${B(`lit`)}) {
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
  if (${B(`body`)}) far = max(length(dFdx(vOwnP)), length(dFdy(vOwnP)));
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
    float big = noiseAt(vec2(p.x + p.y * 0.7, p.z - p.y * 0.4) * 0.03, far * 0.03) * 0.6 + noiseAt(vec2(p.x - p.z * 0.3, p.y + p.z * 0.6) * 0.085 + 5.0, far * 0.085) * 0.4;
    float streak = noiseAt(uv * vec2(0.6, 0.045), far * 0.6) * 0.6 + noiseAt(uv * vec2(1.7, 0.09) + 3.0, far * 1.7) * 0.4;
    float fine = noiseAt(uv * 1.3, far * 1.3) * 0.6 + noiseAt(uv * 4.1, far * 4.1) * 0.4;
    float t = own * 0.28 + big * 0.5 + streak * 0.55 * sort.y + (vRnd - 0.5) * 0.3 + fine * 0.2;
    albedo = mix(LO[vMat], HI[vMat], clamp((t - 0.45) / 0.7, 0.0, 1.0));
    // Near by, the decks and kerbs are pale stone, worn by pads and wet with what the hammers throw off.
    if (${B(`tread`)}) {
      wet = (1.0 - 0.75 * smoothstep(90.0, 420.0, distance(p, cameraPosition))) * mix(0.3, 1.0, uWindows) * (1.15 * sheltered(p) - 0.15);   // under the tally it is dry, and dark
      albedo = mix(albedo, mix(vec3(0.13, 0.133, 0.138), vec3(0.36, 0.364, 0.37), clamp((t - 0.35) / 0.6, 0.0, 1.0)), wet);
    }
    albedo = mix(albedo, vec3(0.004), seam * 0.75);
    albedo = mix(albedo, vec3(0.06, 0.036, 0.025), 0.16 * smoothstep(0.56, 0.75, noiseAt(uv * 0.21 + 9.0, far * 0.21)) * (${B(`steel`)} ? 0.2 : 1.0));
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
      if (!(${B(`tread`)})) {
        if (vMat >= ${z(`city`)}) albedo *= 1.0 + 1.2 * near;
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
    if (vMat >= ${z(`city`)} && abs(vN.y) < 0.4) {
      float busy = 0.05 + 0.95 * awake(p);
      bool slot = ${B(`slot`)};
      vec3 win = slot ? windows(uv, vec2(4.0, 6.0), vRnd, busy * 0.55) : windows(uv, vec2(5.0, 6.0), vRnd, busy * 0.3);
      glow = mix(vec3(1.0, 0.52, 0.2), vec3(1.0, 0.8, 0.56), win.z) * win.x * (slot ? 7.0 : 5.0) * beam;
      albedo = mix(albedo, vec3(0.005), win.y);
    }
#ifdef TRAIN
    if (${B(`city`)}) {
      // A coach's light, down both its sides and along its roof: far off it is finer than a pixel, and here its share of one is known.
      vec2 at = mod(uv, 70.0), w = 1.3 * vec2(length(vec2(dFdx(uv.x), dFdy(uv.x))), length(vec2(dFdx(uv.y), dFdy(uv.y))));
      vec2 band = abs(vN.y) < 0.4 ? vec2(4.25, 4.95) : vec2(1.25, 4.25);
      glow += vec3(1.0, 0.72, 0.42) * 14.0 * beam * cover(at.x, w.x, 1.5, 15.5) * cover(at.y, w.y, band.x, band.y);
    }
#endif
  } else if (${B(`tile`)}) {
    // The tally: a pale fired tile for each person given to the work. Here and there one is missing.
    vec2 cell = vec2(2.2, 1.6);
    vec2 g = uv / cell;
    vec2 w = vec2(max(far, 0.01)) / cell;
    float h = hash12(floor(g) + 2.0);
    float face = cover(fract(g.x), w.x, 0.1, 1.0) * cover(fract(g.y), w.y, 0.12, 1.0) * step(0.08, h);
    float mean = smoothstep(0.35, 0.9, max(w.x, w.y));
    face = mix(face, 0.72, mean);
    float soot = 0.35 + 0.65 * smoothstep(0.3, 0.75, noiseAt(uv * vec2(0.5, 0.03), far * 0.5) * 0.6 + noiseAt(uv * vec2(1.3, 0.05), far * 1.3) * 0.4);
    albedo = mix(vec3(0.012), vec3(0.62, 0.6, 0.55) * soot * mix(0.65 + 0.35 * h, 0.82, mean), face);
    rough = 0.42;
  } else if (${B(`rod`)}) {
    // Bright steel, stained by heat along its length: clean, then straw, then blue, then burnt.
    float t = vHeat + (noiseAt(uv * vec2(0.6, 0.02), far * 0.6) - 0.5) * 0.3;
    albedo = mix(vec3(0.52, 0.53, 0.55), vec3(0.33, 0.28, 0.21), smoothstep(0.05, 0.3, t));
    albedo = mix(albedo, vec3(0.1, 0.108, 0.135), smoothstep(0.35, 0.6, t));
    albedo = mix(albedo, vec3(0.035, 0.033, 0.034), smoothstep(0.7, 0.95, t));
    rough = mix(0.24, 0.5, clamp(t, 0.0, 1.0));
    metal = 0.95;
  } else if (${B(`grease`)}) {
    if (noise2(uv * vec2(0.42, 0.035)) < 0.46) discard;
    albedo = vec3(0.006, 0.0055, 0.005);
    rough = 0.42;
  } else if (${B(`spill`)}) {
    float a = noise2(p.xz * 1.1 + 3.0) - 0.5;
    float b = noise2(p.xz * 2.3 + 8.0) - 0.5;
    float crack = (1.0 - smoothstep(0.0, 0.05, min(abs(a), abs(b) * 1.4))) * smoothstep(0.45, 0.65, noise2(p.xz * 0.45));
    albedo = mix(vec3(0.012, 0.011, 0.011), vec3(0.045, 0.042, 0.04), noise2(p.xz * 1.9));
    glow = vec3(1.0, 0.72, 0.46) * crack * 5.0 * uWork;
#ifdef BODY
  } else if (${B(`body`)}) {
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
    if (${B(`split`)}) glow = vec3(1.0, 0.9, 0.74) * mix(0.75, 0.12, smoothstep(0.36, 0.64, noise2(vOwnP.xy * 6.0 + vRnd * 40.0))) * uWindows;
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
`;function us(e,t,n){return new b({defines:{[n]:1},uniforms:{...e,...t},vertexShader:os,fragmentShader:`void main() { gl_FragColor = vec4(1.0); }`,side:2})}function H(e,t,n,r=0){return new b({defines:n===`DISTRICT`?{PART:1,DISTRICT:1}:n===`OUTSIDE`?{MESHED:1,OUTSIDE:1}:{[n]:1},uniforms:{...e,...t},vertexShader:os,fragmentShader:ls,side:r})}function ds(e,t){return new b({defines:{BODY:1,THROWN:1},uniforms:{...e,...t},vertexShader:os.replace(`void main() {`,`flat varying float vFloor;
void main() {
  vFloor = iFoot + 0.03;`),fragmentShader:`${p}
uniform mat4 projectionMatrix;
flat varying float vFloor;
varying vec3 vP;
void main() {
  vec3 d = vP - cameraPosition;
  vec3 at = cameraPosition + d * (vFloor - cameraPosition.y) / d.y;
  vec4 c = projectionMatrix * viewMatrix * vec4(at, 1.0);
  gl_FragDepth = uReversed > 0.5 ? c.z / c.w : c.z / c.w * 0.5 + 0.5;
  gl_FragColor = vec4(mix(vec3(1.0), vec3(0.2, 0.23, 0.28), shadowVis(at)), 1.0);
}`,side:2,transparent:!0,blending:5,blendSrc:208,blendDst:200,depthFunc:2})}var ec=3300,tc=`/cyberworlds/helios/`,nc=class e{info;bin;constructor(e,t){this.info=e,this.bin=t}static async load(){let t=async e=>{let t=await fetch(tc+e);if(!t.ok)throw Error(`World VI is missing ${e}: ${t.status}`);return t},[n,r]=await Promise.all([t(`world.json`).then(e=>e.json()),t(`world.bin`).then(e=>e.arrayBuffer())]);if(r.byteLength!==n.bytes)throw Error(`World VI: world.json and world.bin come from different exports.`);return n.mats.forEach((e,t)=>{if(z(e)!==t)throw Error(`World VI: world.json lists its matter in another order than matter.ts. Export it again.`)}),new e(n,r)}floats=([e,t])=>new Float32Array(this.bin,e,t);bytes=([e,t])=>new Uint8Array(this.bin,e,t);boxes(e){return this.info.sets.filter(t=>t.set===e).map(e=>{let t=ac(this.floats(e.at),this.floats(e.size),new Int16Array(this.bin,e.quat[0],e.quat[1]),this.bytes(e.info));return t.boundingSphere=rc(e.ball),{geometry:t,falls:e.falls}})}meshes(e){let t=this.info.meshes.filter(t=>t.set===e).map(e=>{let t=new i;return t.setAttribute(`position`,new a(this.floats(e.at),3)),t.setAttribute(`normal`,new a(new Int8Array(this.bin,e.normal[0],e.normal[1]),3,!0)),t.setAttribute(`uv`,new a(this.floats(e.uv),2)),t.setAttribute(`aInfo`,new a(this.bytes(e.info),2)),t.setIndex(new a(new Uint32Array(this.bin,e.index[0],e.index[1]),1)),t.boundingSphere=rc(e.ball),t}),n=this.info.rings.filter(t=>t.set===e);return n.length?[...t,...this.lathe(n,!1)]:t}outside(){return this.lathe(this.info.rings.filter(e=>e.set===`bowl`),!0)}lathe(e,t){let n=e[0].a1-e[0].a0>6?4:1;return Array.from({length:n},(r,o)=>{let s=[],c=[],l=[],u=[],d=[];for(let r of e){let e=Math.ceil(r.n/4/n),i=z(r.mat),a=r.a0+(r.a1-r.a0)*o/n,f=(r.a1-r.a0)/n;for(let n=0;n+1<r.prof.length;n++){let[o,p]=r.prof[n],[m,h]=r.prof[n+1];if(Math.min(o,m)>=ec!==t)continue;let g=Math.hypot(m-o,h-p),_=-(h-p)/g,v=(m-o)/g,y=s.length/3;for(let t=0;t<=e;t++){let n=a+f*t/e,[r,b]=[Math.sin(n),-Math.cos(n)];if(s.push(o*r,p,o*b,m*r,h,m*b),c.push(_*r,v,_*b,_*r,v,_*b),l.push(n*Math.max(o,m),0,n*Math.max(o,m),g),u.push(i,127,i,127),t<e){let e=y+t*2;d.push(e,e+2,e+3,e,e+3,e+1)}}}}let f=new i;return f.setAttribute(`position`,new a(new Float32Array(s),3)),f.setAttribute(`normal`,new a(new Float32Array(c),3)),f.setAttribute(`uv`,new a(new Float32Array(l),2)),f.setAttribute(`aInfo`,new a(new Uint8Array(u),2)),f.setIndex(d),f.computeBoundingSphere(),f})}},rc=([e,t,n,r])=>new oe(new w(e,t,n),r),ic=new u(1,1,1);ic.setIndex(Array.from(ic.index.array).filter((e,t)=>t%12<6));function ac(e,n,r,i){let a=new y;return a.setAttribute(`position`,ic.getAttribute(`position`)),a.setAttribute(`normal`,ic.getAttribute(`normal`)),a.setIndex(ic.index),a.setAttribute(`iAt`,new t(e,3)),a.setAttribute(`iSize`,new t(n,3)),a.setAttribute(`iQuat`,new t(r,4,r instanceof Int16Array)),a.setAttribute(`aInfo`,new t(i,2)),a.instanceCount=e.length/3,a}var oc=[[14,104],[37,72],[61,110],[123,100],[147,76],[168,120],[193,88],[237,104],[299,84],[322,124],[341,76]],sc=6,cc=15,lc=`
uniform float uReflect, uPlane;
attribute vec3 aRun;     // metres to its side, metres it has come, and how far down its drop it is: under 0 on a tread
attribute float aWide;
varying vec3 vP, vRun;
varying float vWide;
void main() {
  vP = position;
  vRun = aRun;
  vWide = aWide;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
  if (uReflect > 0.5) vP.y = 2.0 * uPlane - vP.y;
}
`,uc=`
${p}
${V}
uniform float uPxPerRad, uDay;
varying vec3 vP, vRun;
varying float vWide;
void main() {
  float px = distance(cameraPosition, vP) / uPxPerRad, down = max(vRun.z, 0.0), t = uTime * mix(16.0, 34.0, down);
  // Threads of it, each faster than the next, that part as they fall and come together as they land. Too fine to be told apart, they are one sheet.
  float a = mix(noise2(vec2(vRun.x / 9.0, (vRun.y - t) / 70.0)), 0.5, smoothstep(2.5, 9.0, px)), b = mix(noise2(vec2(vRun.x / 2.6 + 9.0, (vRun.y - t * 1.35) / 26.0)), 0.5, smoothstep(0.7, 2.6, px));
  float torn = a * 0.62 + b * 0.38, side = 1.0 - pow(abs(vRun.x) * 2.0 / vWide, 2.0);
  float body = (1.0 - smoothstep(0.30, 0.62, abs(torn - 0.5) * 2.0 * (0.4 + down) + 0.45 * (1.0 - side))) * smoothstep(0.0, 0.7, side) * (vRun.z < 0.0 ? 0.3 : 0.8);
  vec3 to = normalize(vP - cameraPosition);
  // Against the light it burns gold all through. In the dark it has the kilns' red from below, while they work.
  float vis = max(uSunCol.r, 0.0) > 0.0 ? shadowVis(vP) : 0.0;
  vec3 light = uAmb * mix(3.4, 1.3, uDay) + uSkyLit * mix(0.42, 0.13, uDay) * clearOfBall(vP) + uSunCol * vis * (0.16 + 0.75 * pow(max(dot(to, uSunDir), 0.0), 5.0));
  light += vec3(1.0, 0.36, 0.10) * 0.10 * uWork * exp(-vP.y / 420.0);
  vec3 c = mix(vec3(0.40, 0.50, 0.54), vec3(0.92, 0.95, 0.96), smoothstep(0.35, 0.65, torn) * 0.6 + 0.4 * down) * light;
  gl_FragColor = vec4(hazeTo(c, cameraPosition, vP), 1.0) * body * 0.9;
}
`;function dc(e,t){let n=[],o=[],s=[],c=[];for(let[e,t]of oc){let r=0,i,a=(a,l,u)=>{i&&(r+=Math.hypot(a-i[0],l-i[1]));let d=n.length/3,f=t*(u<0?.9:1+.16*u);for(let t of[-.5,0,.5]){let{x:i,z:c}=j(a,e+t*f/a*(180/Math.PI),0);n.push(i,l,c),o.push(t*f,r,u),s.push(f)}if(i)for(let e of[0,1])c.push(d-3+e,d-2+e,d+e,d+e,d-2+e,d+1+e);i=[a,l]};for(let e=M.length-1;e>=0;e--){let t=ii[e],n=e?ii[e-1]:0;a(e<M.length-1?M[e+1]-cc:M[e]+46,t+1.4,-1),a(M[e]+2,t+1.4,-1);for(let r=0;r<=sc;r++)a(M[e]-1-14*Math.sqrt(r/sc),t+1.4-(t-n)*(r/sc),r/sc)}}let l=new i;l.setAttribute(`position`,new a(new Float32Array(n),3)),l.setAttribute(`aRun`,new a(new Float32Array(o),3)),l.setAttribute(`aWide`,new a(new Float32Array(s),1)),l.setIndex(c);let u=new r(l,new b({uniforms:{...e,...t},vertexShader:lc,fragmentShader:uc,side:2,transparent:!0,blending:5,blendSrc:201,blendDst:205,depthWrite:!1}));return u.frustumCulled=!1,u.renderOrder=24,u}var el=oc.flatMap(([e,t])=>[[0,3.4,190,.6],[4,2.6,150,.42],[8,2.4,130,.36]].map(([n,r,i,a])=>{let{x:o,z:s}=j(M[n]-34,e,0);return{set:`bowl`,at:[o,(n?ii[n-1]:0)+i*.32,s],w:t*r,h:i,k:a,warm:0}})),tl=class e{parts;constructor(e){this.parts=e}static async load(t){let n=new nn;return new e(new Map(await Promise.all(t.map(async e=>[e,rl((await n.loadAsync(`${tc}kit/${e}.glb`)).scene,nl.has(e))]))))}part(e){let t=this.parts.get(e);if(!t)throw Error(`World VI's kit was not asked to load "${e}".`);return t}outline(e,t){let n=this.part(e).toNonIndexed(),r=n.getAttribute(`position`),i=n.getAttribute(`aInfo`),o=new Map,s=e=>{let t=e;for(;o.get(t)!==t;)t=o.get(t);return o.set(e,t),t},c=e=>`${i.getX(e)}|${r.getX(e).toFixed(1)}|${r.getY(e).toFixed(1)}|${r.getZ(e).toFixed(1)}`,l=Array.from({length:r.count},(e,t)=>c(t));for(let e of l)o.set(e,e);for(let e=0;e<r.count;e+=3)for(let t of[1,2])o.set(s(l[e+t]),s(l[e]));let u=new Map;l.forEach((e,t)=>{let n=s(e),i=u.get(n)??[1/0,1/0,1/0,-1/0,-1/0,-1/0];[r.getX(t),r.getY(t),r.getZ(t)].forEach((e,t)=>{i[t]=Math.min(i[t],e),i[t+3]=Math.max(i[t+3],e)}),u.set(n,i)});let d=[],[f,p,m]=[z(`block`),z(`city`),z(`lit`)];for(let e=0;e<r.count;e+=3){let n=u.get(s(l[e])),r=[n[3]-n[0],n[4]-n[1],n[5]-n[2]].sort((e,t)=>e-t)[1];i.getX(e)<m&&r>=t&&d.push(e,e+1,e+2)}let h=n.clone();for(let[e,t]of Object.entries(n.attributes)){let n=t,r=new n.array.constructor(d.length*t.itemSize);if(d.forEach((e,i)=>{for(let a=0;a<t.itemSize;a++)r[i*t.itemSize+a]=n.array[e*t.itemSize+a]}),e===`aInfo`)for(let e=0;e<r.length;e+=2)r[e]===f&&(r[e]=p);h.setAttribute(e,new a(r,t.itemSize,n.normalized))}return h}},nl=new Set([`kerb`]);function rl(e,t){e.updateMatrixWorld(!0);let n=[];e.traverse(e=>{if(!(e instanceof r))return;let i=e.geometry.clone().applyMatrix4(e.matrixWorld),o=e.material.name,s=z(t&&o===`iron`?`tread`:o),c=i.getAttribute(`_rnd`),l=new Uint8Array(i.getAttribute(`position`).count*2).map((e,t)=>t%2?c?c.getX(t>>1)*255.99:128:s);i.setAttribute(`aInfo`,new a(l,2)),c&&i.deleteAttribute(`_rnd`),n.push(i)});let i=rn(n);return i.computeBoundingSphere(),i}function il(e){return e.uReflect.value>0?e.uPlane.value?`floor`:`water`:`eye`}function U(e,t,...n){let[r,i]=[e.onBeforeRender,e.onAfterRender],a=e.geometry.drawRange;return e.onBeforeRender=(...i)=>{r.apply(e,i),n.includes(il(t))&&(a.count=-1)},e.onAfterRender=(...t)=>{i.apply(e,t),a.count=1/0},e}var al={iAt:3,iSize:3,iQuat:4,iOwn:1},W=e=>Math.min(-1,Math.max(0,e)/10-999),G=class{mesh;buffer;stride;count=0;constructor(e,t,n,i=al,a){this.stride=Object.values(i).reduce((e,t)=>e+t,0),this.buffer=new ue(new Float32Array(Math.max(1,n)*this.stride),this.stride);let o=new y;o.index=e.index;for(let[t,n]of Object.entries(e.attributes))o.setAttribute(t,n);let s=0;for(let[e,t]of Object.entries(i))o.setAttribute(e,new D(this.buffer,t,s)),s+=t;o.instanceCount=0,this.mesh=new r(o,t),this.mesh.frustumCulled=!1,this.mesh.visible=!1,a&&(this.mesh.customDepthMaterial=a)}clear(){this.count=0}add(...e){(this.count+1)*this.stride>this.buffer.array.length||this.buffer.array.set(e,this.count++*this.stride)}add4(e,t,n,r){let i=this.count*this.stride;if(i+4>this.buffer.array.length)return;let a=this.buffer.array;a[i]=e,a[i+1]=t,a[i+2]=n,a[i+3]=r,this.count++}add11(e,t,n,r,i,a,o,s,c,l,u){let d=this.count*this.stride;if(d+11>this.buffer.array.length)return;let f=this.buffer.array;f[d]=e,f[d+1]=t,f[d+2]=n,f[d+3]=r,f[d+4]=i,f[d+5]=a,f[d+6]=o,f[d+7]=s,f[d+8]=c,f[d+9]=l,f[d+10]=u,this.count++}add16(e,t,n,r,i,a,o,s,c,l,u,d,f,p,m,h){let g=this.count*this.stride;if(g+16>this.buffer.array.length)return;let _=this.buffer.array;_[g]=e,_[g+1]=t,_[g+2]=n,_[g+3]=r,_[g+4]=i,_[g+5]=a,_[g+6]=o,_[g+7]=s,_[g+8]=c,_[g+9]=l,_[g+10]=u,_[g+11]=d,_[g+12]=f,_[g+13]=p,_[g+14]=m,_[g+15]=h,this.count++}copy(e){(this.count+1)*this.stride<=this.buffer.array.length&&this.buffer.array.set(e,this.count++*this.stride)}send(){this.buffer.clearUpdateRanges(),this.buffer.addUpdateRange(0,this.count*this.stride),this.buffer.needsUpdate=!0,this.mesh.geometry.instanceCount=this.count,this.mesh.visible=this.count>0}},ol=class{eye=new w;lens=1;straight=new se;mirrored=new se;ball=new oe;m=new c;under=new se;flip=new c;look(e,t){e.updateMatrixWorld(),e.getWorldPosition(this.eye),this.lens=Math.min(1,1.9/e.projectionMatrix.elements[5]),this.m.multiplyMatrices(e.projectionMatrix,e.matrixWorldInverse),this.straight.setFromProjectionMatrix(this.m,e.coordinateSystem,e.reversedDepth),this.mirrored.setFromProjectionMatrix(this.flip.makeScale(1,-1,1).premultiply(this.m),e.coordinateSystem,e.reversedDepth),this.under.setFromProjectionMatrix(this.flip.makeScale(1,-1,1).setPosition(0,2*(t??0),0).premultiply(this.m),e.coordinateSystem,e.reversedDepth)}far(e,t,n){let r=e-this.eye.x,i=t-this.eye.y,a=n-this.eye.z;return Math.sqrt(r*r+i*i+a*a)*this.lens}direct(e,t,n,r){return this.ball.center.set(e,t,n),this.ball.radius=r,this.straight.intersectsSphere(this.ball)}sees(e,t,n,r){return this.direct(e,t,n,r)||this.mirrored.intersectsSphere(this.ball)||this.under.intersectsSphere(this.ball)}},sl=170,cl=620,ll=1150,ul=class{static files=e=>e.flatMap(e=>[e,`${e}_far`]);sets;rows;kind;reach;constructor(e,t,n,r,i,o,s){let{houses:c}=t.info,l=t.floats(c.at),d=t.floats(c.scale),f=t.floats(c.yaw);this.rows=Array.from({length:c.n},(e,t)=>new Float32Array([l[t*3],l[t*3+1],l[t*3+2],d[t*3],d[t*3+1],d[t*3+2],0,Math.sin(f[t]/2),0,Math.cos(f[t]/2),t*.618%1])),this.kind=t.bytes(c.kind),this.reach=c.kinds.map(e=>n.part(e).boundingSphere.center.length()+n.part(e).boundingSphere.radius),this.sets=c.kinds.map((t,l)=>{let d=this.kind.reduce((e,t)=>e+ +(t===l),0),f=n.outline(`${t}_far`,18);f.computeBoundingBox();let p=f.boundingBox,m=p.getSize(new w),h=p.getCenter(new w),g=new u(m.x,m.y,m.z).translate(h.x,h.y,h.z);g.setAttribute(`aInfo`,new a(new Uint8Array(48).map((e,t)=>t%2?128:z(`city`)),2));let _=g.getAttribute(`uv`);for(let e=0;e<_.count;e++)_.setXY(e,_.getX(e)*(e<8?m.z:m.x),_.getY(e)*m.y);let v={full:new G(n.part(t),i,160),plain:new G(n.part(`${t}_far`),i,1200),outline:new G(n.outline(`${t}_far`,2.4),i,1600),bulk:new G(g,o,d)};e.add(v.full.mesh,v.plain.mesh,v.outline.mesh,v.bulk.mesh);for(let[e,n]of Object.entries(v))n.mesh.name=`${t} ${e}`;v.full.mesh.renderOrder=W(30),v.plain.mesh.renderOrder=W(sl),v.outline.mesh.renderOrder=W(cl),v.bulk.mesh.renderOrder=W(ll);for(let e of Object.values(v))U(e.mesh,r,`water`,`floor`);let y=new G(g,o,d,al,s);for(let e=0;e<c.n;e++)this.kind[e]===l&&y.copy(this.rows[e]);return y.send(),y.mesh.layers.enable(1),y.mesh.onBeforeRender=(e,t,n)=>{let i=n.type===`OrthographicCamera`||il(r)===`water`;y.mesh.geometry.drawRange.count=i?1/0:-1},e.add(y.mesh),v})}cull(e){for(let e=0;e<this.sets.length;e++){let t=this.sets[e];t.full.clear(),t.plain.clear(),t.outline.clear(),t.bulk.clear()}for(let t=0;t<this.kind.length;t++){let n=this.rows[t],r=n[0],i=n[1],a=n[2],o=this.kind[t],s=this.reach[o]*1.3;if(!e.direct(r,i,a,s))continue;let c=e.far(r,i,a),l=this.sets[o];(c<sl?l.full:c<cl?l.plain:c<ll?l.outline:l.bulk).copy(n)}for(let e=0;e<this.sets.length;e++){let t=this.sets[e];t.full.send(),t.plain.send(),t.outline.send(),t.bulk.send()}}},K={transparent:!0,blending:2,depthWrite:!1},dl=`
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
`,eu=`
${p}
${V}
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
`,tu=`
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
`,nu=`
${p}
uniform vec3 uSunWay;
uniform float uSunShow;
uniform float uWhite;
uniform float uDay;
varying vec3 vDir;
varying float vY;
void main() {
  vec3 d = normalize(vDir);
  d.y *= vY;
  if (d.y < -0.02) discard;
  float a = acos(clamp(dot(d, uSunWay), -1.0, 1.0));
  float w = fwidth(a);
  float disc = (1.0 - smoothstep(0.03 - w, 0.03 + w, a)) * 220.0 + exp(-a / 0.037) * 7.5 + exp(-a / 0.24) * 1.0;
  // By day the air is clean: a disc of gold with its fire close round it.
  disc = mix(disc, (1.0 - smoothstep(0.027 - w, 0.027 + w, a)) * 60.0 + exp(-max(a - 0.027, 0.0) / 0.024) * 4.0 + exp(-a / 0.13) * 1.7, uDay);
  float cloud = 0.55 + 0.6 * fbm2(d.xy * 3.0 + uTime * 0.002);
  float white = exp(-a / 0.17) * cloud;
  float soft = 1.0 - smoothstep(0.7, 0.92, a);
  // Through more smoke the light goes from white to brass.
  gl_FragColor = vec4(mix(mix(vec3(1.0, 0.96, 0.9), vec3(1.0, 0.76, 0.38), uDay), mix(vec3(1.0, 0.7, 0.4), vec3(1.0, 0.44, 0.13), uDay), smoothstep(0.04, mix(0.5, 0.3, uDay), a)) * (disc * uSunShow + white * uWhite) * soft, 1.0);
}
`,ru=`
${p}
${V}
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
`,iu=`
${p}
${V}
${as}
varying vec3 vCol;
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(c, c);
  if (r2 > 1.0) discard;
  // Only what the air lets through; the air's own light is already behind it.
  vec3 through = sight(vec3(1.0), vP) - sight(vec3(0.0), vP);
  gl_FragColor = vec4(vCol * exp(-r2 * 2.6) * (1.0 - r2 * r2) * through, 1.0);
}
`,au=`
${p}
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
`,ou=`
${p}
varying float vSun;
${V}
${as}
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
`,q=(e,t)=>(e.frustumCulled=!1,e.renderOrder=t,e),su=(e,t)=>q(new r(new s(1,1),new b({uniforms:{...e,...t},vertexShader:dl,fragmentShader:eu,side:2,...K})),20),cu=(e,t)=>q(new r(new s(1,1),new b({uniforms:{...e,...t},vertexShader:tu,fragmentShader:nu,side:2,...K})),10);function lu(e,t,r,o){let s=new i;return s.setAttribute(`position`,new a(r,3)),s.setAttribute(`aLook`,new a(o,2)),q(new n(s,new b({uniforms:{...e,...t},vertexShader:ru,fragmentShader:iu,...K})),30)}var uu=`
${p}
${V}
uniform float uReflect;
uniform float uPlane;
uniform float uPxPerRad;
attribute vec4 aSpark;     // its bearing, how fast it goes out and up, and its number
varying vec3 vCol;
varying vec3 vP;
varying vec3 vMirror;
void main() {
  // Scale flies off a billet as the ram lands, skips once on the deck and goes out.
  float t = fract(uBeat) * ${li.toFixed(1)};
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
`,du=260;function ed(e,t,{at:r,along:o,n:s,step:c}){let l=new i,u=[],d=[];for(let e=0;e<s*du;e++){let t=e*.61803%1,n=(e*.7548%1)**2;u.push(...r.map((t,n)=>t+o[n]*c*Math.floor(e/du))),d.push(t*6.2832,14+60*n,3+24*(e*.5698%1),t)}return l.setAttribute(`position`,new a(new Float32Array(u),3)),l.setAttribute(`aSpark`,new a(new Float32Array(d),4)),q(new n(l,new b({uniforms:{...e,...t},vertexShader:uu,fragmentShader:iu,...K})),31)}var J=230;function td(e,t,{at:n,along:i,right:o,n:s,step:c}){let l=new y;return l.setAttribute(`position`,new a(new Float32Array([-230,0,50,J,0,50,J,0,J,-230,0,J]),3)),l.setIndex([0,1,2,0,2,3]),l.instanceCount=s,q(new r(l,new b({uniforms:{...e,...t,uAt:{value:n},uAlong:{value:i},uRight:{value:o}},vertexShader:`
uniform vec3 uAt, uAlong, uRight;
varying vec3 vP;
varying vec3 vMirror;
flat varying vec3 vFrom;
void main() {
  vFrom = uAt + uAlong * ${c.toFixed(1)} * float(gl_InstanceID);
  vP = vMirror = vec3(0.0, 0.7, 0.0) + vec3(vFrom.x, 0.0, vFrom.z) + uAlong * position.x + uRight * position.z;
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
}`,fragmentShader:`
${p}
${V}
${as}
flat varying vec3 vFrom;
float swell(vec2 q) { return noise2(q * 0.16 + uTime * 0.21) * 1.6 + noise2(q.yx * 0.55 - uTime * 0.4) * 0.55 + noise2(q * 1.7 + uTime * 0.9) * 0.16; }
void main() {
  if (uReflect > 0.5 || uWork <= 0.0) discard;
  vec2 out_ = vP.xz - vFrom.xz;
  float d = length(out_);
  float f = fract(uBeat - d / 330.0);
  float wave = exp(-f * 6.0) * smoothstep(0.0, 0.05, f) * (1.0 - smoothstep(${(J*.45).toFixed(1)}, ${J.toFixed(1)}, d));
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
}`,side:2,...K})),29)}function nd(e,t,{at:n,along:r,n:i,step:a}){let o=Array.from({length:2*i},(e,t)=>n.map((e,n)=>e+r[n]*a*(t>>1)+(n===1?5+t%2*16:0)));return lu(e,t,new Float32Array(o.flat()),new Float32Array(o.flatMap((e,t)=>t%2?[95,3]:[13,2])))}function rd(e,t){let n=new s(2,2),i=new y;i.index=n.index,i.setAttribute(`position`,n.getAttribute(`position`)),i.instanceCount=8;let a=new r(i,new b({uniforms:{...e,...t},vertexShader:`
${p}
${V}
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
}`,...K,depthTest:!1}));return en(q(a,40))}function id(e,n,i){let a=new s(1,1),o=new y;o.index=a.index,o.setAttribute(`position`,a.getAttribute(`position`)),o.setAttribute(`iAt`,new t(new Float32Array(i.flatMap(e=>[...e.at,e.k])),4)),o.setAttribute(`iLook`,new t(new Float32Array(i.flatMap(e=>[e.w,e.h,e.warm])),3)),o.instanceCount=i.length;let c=new b({uniforms:{...e,...n},vertexShader:au,fragmentShader:ou,side:2,transparent:!0,blending:5,blendSrc:201,blendDst:205,depthWrite:!1});return q(new r(o,c),25)}var ad=[`turn`,`stand`,`cup`,`strike`,`haul`,`bow`,`sit`,`lean`,`open`,`step`,`shove`,`prop`],od=[[``,24],[`_far`,240],[`_dot`,2600]],sd=ad.flatMap(e=>od.map(([t])=>`person_${e}${t}`)),cd={iAt:3,iQuat:4,iBody:4,iWarm:4,iFoot:1},ld=1.62,ud=.34,Y=Math.PI/180,X=ld*Math.sin(60*Y),dd={haul:{tip:25,on:-.8,sink:.25},shove:{tip:-19,on:.8,sink:.2},strike:{tip:-26,on:.3,sink:.1},step:{tip:-9,on:.3,sink:.12},cup:{tip:8,on:0,sink:.16},stand:{tip:7,on:0,sink:.16}},ef=new w(0,0,1),tf=110,nf=e=>e.arc>0&&e.p1>6.28,rf=(e,t)=>(e%t+t)%t,af=e=>Math.min(1,Math.max(0,e));function of(e,t){let n=af((e-.2)/.8);return t?n*n*(3-2*n):n**2.7}var sf=class{info;bodies=new Map;allCopies=[];thrown=[];loads;shade;here;away=new w;q=new f;tip=new f;walkQ=new f;walkUp=new w(0,1,0);walkO={x:0,y:0,z:0,yaw:0};walkL={x:0,y:0,z:0,yaw:0};warm=[0,0,0,0];constructor(e,t,n,i,o){this.info=o;let s=H(n,i,`BODY`),c=ds(n,i),l=o.files.reduce((e,t)=>e+(nf(t)?tf:lf(t)),0)+60;for(let i of ad){let a=i===`turn`?l:o.people.filter(e=>e.pose===i||i===`open`&&e.pose===`mark`).length+1,u=od.map(([e])=>new G(t.part(`person_${i}${e}`),s,a,cd));this.bodies.set(i,u),u.forEach((e,t)=>e.mesh.renderOrder=W(t?od[t-1][1]:5)),u.forEach((e,t)=>U(e.mesh,n,`water`,...t===2?[`floor`]:[])),e.add(...u.map(e=>e.mesh));for(let t of u.slice(0,2)){let n=new r(t.mesh.geometry,c);n.frustumCulled=!1,n.renderOrder=6,n.visible=!1,this.thrown.push(n),e.add(n)}}let d=new u(1.8,.8,.9),p=d.getAttribute(`position`).count;d.setAttribute(`aInfo`,new a(new Uint8Array(p*2).map((e,t)=>t%2?128:z(`hot`)),2)),this.loads=new G(d,H(n,i,`PART`),400,al),this.shade=new G(new ie(1,20).rotateX(-Math.PI/2),uf(n,i),900,{iAt:3,iSize:1}),this.shade.mesh.renderOrder=5;for(let e of this.bodies.values())for(let t of e)this.allCopies.push(t);this.allCopies.push(this.loads,this.shade),e.add(U(this.loads.mesh,n,`water`),U(this.shade.mesh,n,`water`,`floor`));let m=new w(0,1,0);this.here=o.people.map((e,t)=>{let n=new f().setFromAxisAngle(m,e.yaw);return e.up&&n.premultiply(new f().setFromUnitVectors(m,new w(...e.up))),{pose:e.pose,set:e.set,at:new w(...e.at),q:n,yaw:e.yaw,k:e.k,tile:+!!e.tile,own:t*.618%1,late:e.late,i:t}})}update(e,t,n,r,i){let{away:a,q:o,tip:s,allCopies:c}=this;for(let e=0;e<c.length;e++)c[e].clear();for(let t=0;t<this.info.files.length;t++){let n=this.info.files[t];i(n.set)&&this.walk(n,e,r)}for(let c=0;c<this.here.length;c++){let l=this.here[c];if(!i(l.set))continue;let{x:u,y:d,z:f}=l.at;if(l.pose===`mark`&&n)this.put(`open`,r,u,d,f,0,l.q,l.k,0,1,l.own);else if(l.pose===`mark`){let t=Math.floor(e)+l.i,n=t%2?1:-1,i=(t+1)%2?1:-1,a=9*Y*(n+(i-n)*of(af(e-Math.floor(e)),!0)),o=Math.sign(a)||1,s=-o*60*Y+a,c=-o*X-ld*Math.sin(s);this.put(`turn`,r,u+Math.cos(l.yaw)*c*l.k,d,f-Math.sin(l.yaw)*c*l.k,(ud+ld*Math.cos(s))*l.k,l.q,l.k,a,1,l.own)}else{let n=dd[l.pose];if(!n||t<.5)this.put(l.pose,r,u,d,f,0,l.q,l.k,0,l.tile,l.own);else{let t=e-l.late-.03*l.own,i=(I(t)-.32*ui(t))*(.8+.4*l.own);a.set(n.on*i*l.k,-n.sink*i*l.k,0).applyQuaternion(l.q),this.put(l.pose,r,u+a.x,d+a.y,f+a.z,0,o.copy(l.q).multiply(s.setFromAxisAngle(ef,n.tip*Y*i)),l.k,0,l.tile,l.own)}}}for(let e=0;e<c.length;e++)c[e].send();for(let e=0;e<this.thrown.length;e++){let t=this.thrown[e];t.visible=n&&t.geometry.instanceCount>0}}walk(e,t,n){let r=lf(e),i=Math.floor(t),a=t-i,o=r*e.spacing,s=0,c=r;if(nf(e)){let{x:t,y:r,z:a}=n.eye;if(Math.hypot(Math.hypot(t,a)-e.arc,r-e.p0[1])>tf/2*e.spacing)return;let o=(Math.atan2(t,-a)-Math.atan2(e.p0[0],-e.p0[2]))*e.arc;s=Math.round((o-i*X)/e.spacing)-tf/2,c=s+tf}let[l,u,d]=e.p0,f=e.arc>0,p=0,m=0,h=0,g=0;if(f)p=Math.atan2(l,-d);else{let[t,,n]=e.p1,r=Math.hypot(t-l,n-d);m=(t-l)/r,h=(n-d)/r,g=Math.atan2(-h,m)}let _=(t,n)=>{if(f){let r=p+t/e.arc;n.x=e.arc*Math.sin(r),n.y=u,n.z=-e.arc*Math.cos(r),n.yaw=-r}else n.x=l+m*t,n.y=u,n.z=d+h*t,n.yaw=g},v=this.walkQ,y=this.walkUp,b=this.warm,x=this.walkO,S=this.walkL,C=af((a-.35)/.65),w=C*C*(3-2*C),T=3.42+1.3*C*(1-C)*4*.45;for(let t=s;t<c;t++){let s=rf(t,r);if(e.skip&&s%e.skip[0]>=e.skip[1])continue;let c=(s+i)%2,l=i+s%2+of(a,c===0),u=Math.floor(l/2),d=(60-(l-u*2)*60)*Y,f=u*2*X+X-ld*Math.sin(d),p=ud+ld*Math.cos(d),m=-l*60*Y;_(((s*e.spacing+f-s%2*X)%o+o)%o,x);let h=(s*.618+e.p0[0])%1,g=1+(h-.5)*.1;if(!n.sees(x.x,x.y+2,x.z,4))continue;let C=e.load?((s-i)%e.load+e.load)%e.load:-1;b[3]=0,(C===0||C===1)&&(_((((s-C+w)*e.spacing+i*X+a*X)%o+o)%o,S),S.y+=T,b[0]=S.x,b[1]=S.y,b[2]=S.z,b[3]=1,C===0&&this.loads.add11(S.x,S.y,S.z,1,1,1,0,Math.sin(S.yaw/2),0,Math.cos(S.yaw/2),h)),this.put(`turn`,n,x.x,x.y,x.z,(p-.07*Math.exp(-a*9)*(c===0))*g,v.setFromAxisAngle(y,x.yaw),g,m,1,Math.abs(h),b)}}put(e,t,n,r,i,a,o,s,c,l,u,d=cf){let f=t.far(n,r,i),p=f<24?0:f<240?1:f<2600?2:-1;p<0||!t.sees(n,r+2,i,4)||(this.bodies.get(e)[p].add16(n,r+a,i,o.x,o.y,o.z,o.w,s,c,l,u,d[0],d[1],d[2],d[3],r),f<260&&o.x===0&&o.z===0&&this.shade.add4(n,r+.05,i,2.7*s))}},cf=[0,0,0,0];function lf(e){let t=e.arc?e.arc*e.p1:Math.hypot(...e.p1.map((t,n)=>t-e.p0[n]));return 2*Math.floor(t/e.spacing/2)}function uf(e,t){return new b({uniforms:{...e,...t},transparent:!0,depthWrite:!1,blending:5,blendSrc:208,blendDst:200,polygonOffset:!0,polygonOffsetFactor:-2,polygonOffsetUnits:-2,vertexShader:`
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
}`})}var Z=new w(0,820,0),df={landing:2600,skin:500,tally:1500,rim:1600,rest:700,beat:2600,hammers:9e3},ep=[.25,.5,1,2,4,8,16],tp=new Set([`hammers`,`rest`,`rim`]),np=1150,rp=1.7,ip=46,ap=new O(1,1,1),op=(e,t,n)=>Math.min(n,Math.max(t,e)),sp=e=>(e.layers.enable(1),e),Q=(e,t,n)=>{let r=Math.min(1,Math.max(0,(n-e)/(t-e)));return r*r*(3-2*r)},cp=[{x:40,z:420,y:500,round:210,speed:14,span:9,count:15},{x:-320,z:-900,y:1040,round:380,speed:16,span:11,count:21},{x:430,z:-1500,y:1150,round:330,speed:17,span:11,count:19},{x:60,z:-2350,y:1010,round:260,speed:15,span:9,count:17},{x:-900,z:400,y:1300,round:640,speed:19,span:14,count:25}].map(e=>({...e,woken:!0}));function $(e,t,n,r=!1){let i=new u(...t).translate(...n).toNonIndexed();if(r){let[e,t,n]=[i.getAttribute(`position`),i.getAttribute(`normal`),i.getAttribute(`uv`)];for(let r=0;r<n.count;r++)n.setXY(r,Math.abs(t.getX(r))>.5?e.getZ(r):e.getX(r),Math.abs(t.getY(r))>.5?e.getZ(r):e.getY(r))}else i.deleteAttribute(`uv`);return i.setAttribute(`aInfo`,new a(new Uint8Array(i.getAttribute(`position`).count*2).map((t,n)=>n%2?128:z(e)),2)),i}function lp(){return rn([...[-1,1].map(e=>$(`iron`,[6.4,.7,.5],[0,.35,e],!0)),...[-1.9,1.9].map(e=>$(`rib`,[.6,.4,2.8],[e,.85,0],!0)),$(`hot`,[4.8,1.4,1.5],[0,1.75,0],!0)])}function up(e){return rn(e?[$(`iron`,[17,2.5,5.5],[0,1.25,0]),$(`hot`,[13,2.6,3.2],[0,3.5,0])]:[$(`city`,[17,6.5,5.5],[0,3.25,0])])}var dp=class e{shape;shared;forge;voyager;ties;storks;scenery;pupil=1;moving=new Map;gaze=new ol;scores=new Float32Array(8);direction=new w;placed=new Map;sizes=new Map;city;crowd;sleds;marks=new Map;near=[];pall=new i;cranes;open=NaN;air=null;light=tr.eclipse;tmpQ0=new f;tmpQ1=new f;tmpM=new c;tmpV0=new w;tmpV1=new w;tmpV2=new w;tmpV3=new w;tmpV4=new w;deckPier=new w;deckLanding=new w;deckLip=new w;deckBox=new it;deckOut={y:0,over:new it,near:60};constructor(e,t,n,i,o,s,c){this.shape=e,this.shared=t,this.forge=n,this.voyager=o,this.ties=s,this.storks=c;let u=e.info.cables.length*4,d=[`steel`,`iron`,`plate`,`hot`].map(z);this.cranes=ac(new Float32Array(u*3),new Float32Array(u*3),new Float32Array(u*4),new Uint8Array(u*2).map((e,t)=>t%2?117:d[t/2%4])),this.pall.setAttribute(`position`,new a(new Float32Array(1536),3)),this.pall.setIndex(Array.from({length:256},(e,t)=>[2*t,2*((t+1)%256),2*((t+1)%256)+1,2*t,2*((t+1)%256)+1,2*t+1]).flat());let f=new r(this.pall,new l({side:2}));f.customDepthMaterial=f.material,f.layers.set(1),f.frustumCulled=!1;let p=[su(t,n),cu(t,n)];i.add(f,...p),this.scenery={group:i,shell:p,bounds:new oe(new w(0,500,0),3700),basin:[0,1500,0,30],opens:()=>this.pupil,mirrors:e=>o.mirrored(e)};let m=new rt({color:1513243,side:2});for(let e of[-1,1]){let t=new ce(600,20,16,e*Math.PI/2,Math.PI,0,Math.PI*.7);t.translate(0,Z.y,0),this.put(e<0?`ballW`:`ballE`,en(new r(t,m)),!1)}}get info(){return this.shape.info}get files(){return{info:this.shape.info,bin:this.shape.bin}}static async load(t){let n=nc.load(),i=n.then(e=>tl.load([...new Set([...e.info.parts.map(e=>e.part),`jaw_leg`,...ul.files(e.info.houses.kinds),...sd])])),[a,o,s]=await Promise.all([n,an.load(t),i]),l={uBeat:{value:0},uWork:{value:1},uWetY:{value:-1e4},uBall:{value:Z.clone()},uGapHalf:{value:new te(75,600)},uRake:{value:new w},uRakeK:{value:0},uShore:{value:new g},uSeamK:{value:0},uRingK:{value:0},uSkyLit:{value:new O},uSunWay:{value:new w(0,0,-1)},uWindows:{value:1},uFireCount:{value:0},uFireAt:{value:Array.from({length:8},()=>new g)},uFireCol:{value:Array.from({length:8},()=>new O)},uRingShow:{value:1},uSunShow:{value:0},uWhite:{value:0},uDay:{value:0}},u=new h,f=H(t,l,`BOX`),m=H(t,l,`MESHED`,2),_={boxes:us(t,l,`BOX`),meshed:us(t,l,`MESHED`)},v=(e,t,n)=>{let i=new r(e,t);return i.customDepthMaterial=n,i},y=om(a),b=re(t,cp,`bird`,`${p}varying vec3 vP;`,`hazeTo(vec3(0.72, 0.7, 0.66) * (uAmb + uSunCol * 0.3 * abs(dot(n, uSunDir))), cameraPosition, vP)`);u.add(U(b.mesh,t,`water`,`floor`));let x=new e(a,t,l,u,o,y,b),S=new Set([...a.info.sets.map(e=>e.set),...a.info.meshes.map(e=>e.set),...a.info.rings.map(e=>e.set)]);for(let e of S){for(let{geometry:n,falls:r}of a.boxes(e))x.put(e,tm(v(n,f,_.boxes),r,t));for(let t of a.meshes(e))x.put(e,v(t,m,_.meshed))}let C=H(t,l,`OUTSIDE`,2);for(let e of a.outside())x.put(`bowl`,v(e,C,_.meshed));let T=new r(un([{far:8300,high:1500,seed:4.2,pass:.05},{far:12500,high:3e3,seed:.7,pass:.1}]),d(t,{albedo:[.075,.062,.055],hills:{folds:1500,snow:1250}}));T.name=`burnt hills`,u.add(U(T,t,`water`,`floor`));let ee=v(x.cranes,f,_.boxes);ee.frustumCulled=!1,u.add(U(ee,t,`floor`));let E=sp(v(y,f,_.boxes));E.frustumCulled=!1,u.add(U(E,t,`floor`));for(let e of a.info.lamps)x.put(e.set,U(lu(t,l,a.floats(e.at),a.floats(e.look)),t,`floor`),!1);let D=H(t,l,`PART`,2),ne=us(t,l,`PART`);x.city=new ul(u,a,s,t,D,H(t,l,`DISTRICT`),ne),x.crowd=new sf(u,s,t,l,a.info),x.buildTrains(),x.sleds=new G(lp(),D,a.info.sleds.length,al),u.add(U(x.sleds.mesh,t,`water`));let ie=a.info.parts.filter(e=>e.part.startsWith(am));for(let[e,n]of[`hammers`,`ram`].map(e=>[e,new G(rn(ie.filter(t=>t.set===e).map(e=>s.part(e.part).clone().applyMatrix4(new c().makeRotationY(e.yaw).setPosition(...e.at)))),D,1)]))x.marks.set(e,n),u.add(U(n.mesh,t,`water`,`floor`));let k=[...a.info.parts.map(e=>e.part).filter(e=>!e.startsWith(am)),...a.info.struts.map(()=>`jaw_leg`)];for(let e of new Set(k)){let n=new G(s.part(e),D,k.filter(t=>t===e).length,al,ne);n.mesh.name=e,x.placed.set(e,n);let{center:r,radius:i}=s.part(e).boundingSphere;x.sizes.set(e,{ball:r.length()+i,reach:i*160}),i<75?U(n.mesh,t,`water`,`floor`):U(n.mesh,t,`floor`),u.add(i>=75?sp(n.mesh):n.mesh)}return u.add(nd(t,l,a.info.hammers),ed(t,l,a.info.hammers),td(t,l,a.info.hammers),id(t,l,[...a.info.steam,...el]),dc(t,l)),o.detail=`near`,u.add(o.object,on(t),rd(t,l)),x}put(e,t,n=!0){n&&sp(t),t.name=e,this.scenery.group.add(t);let r=this.moving.get(e)??[];r.push(t),this.moving.set(e,r);let i=df[e],a=t.geometry.boundingSphere;i&&a&&this.near.push({object:t,at:a.center,reach:i+a.radius})}buildTrains(){let e=H(this.shared,this.forge,`TRAIN`),{trains:n,shuttles:i}=this.shape.info;for(let a of[!1,!0]){let o=[],s=[];for(let e of n.filter(e=>e.hot===a))for(let t=0;t<e.cars;t++)o.push(e.a,e.r,e.z),s.push(t,e.way,1);for(let e of i.filter(e=>e.hot===a))for(let t=0;t<e.cars;t++)o.push(e.x,e.z,-e.y),s.push(t,1,0);let c=new y;for(let[e,t]of Object.entries(up(a).attributes))c.setAttribute(e,t);c.setAttribute(`iAt`,new t(new Float32Array(o),3)),c.setAttribute(`iCar`,new t(new Float32Array(s),3)),c.instanceCount=o.length/3;let l=new r(c,e);l.frustumCulled=!1,U(l,this.shared,`water`,`floor`),this.scenery.group.add(l)}}setHour(e,t){this.air=e,this.light=t;let n=this.forge;n.uSunWay.value.set(...ut(e.sun)),n.uSkyLit.value.setRGB(...t.skyLit),n.uSeamK.value=t.seam,n.uRingK.value=t.ring,n.uWindows.value=t.windows,n.uDay.value=Q(1,5,t.torn),this.hang(t.torn),this.storks.wake(t.sun)}hang(e){let t=this.forge.uSunWay.value,n=this.tmpQ0.setFromUnitVectors(rm,t),r=this.pall.getAttribute(`position`),i=this.tmpV0;for(let a=0;a<r.count;a+=2){let o=a/r.count*Math.PI*2,s=Math.min(8900,640+e*(1500+260*Math.sin(o*5+1)+170*Math.sin(o*11)+110*Math.sin(o*23+2)+60*Math.sin(o*47))),c=Math.cos(o),l=Math.sin(o);i.set(c*s+e*300,l*s,0).applyQuaternion(n).addScaledVector(t,2700).add(Z),r.setXYZ(a,i.x,i.y,i.z),i.set(c*9e3,l*9e3,0).applyQuaternion(n).addScaledVector(t,2700).add(Z),r.setXYZ(a+1,i.x,i.y,i.z)}r.needsUpdate=!0}update(e,t){let n=this.forge,r=this.shared,{beat:i}=e,a=e.camera.position,o=this.light.sun>.5?void 0:this.deckUnder(a);o?this.scenery.floor=o:delete this.scenery.floor,n.uWetY.value=o?.y??-1e4,this.gaze.look(e.camera,o?.y??null),n.uBeat.value=i,n.uWork.value=e.work;let s=this.nearLamps(this.gaze.eye,i,e.work);this.see(this.gaze.eye,e.camera.getWorldDirection(this.direction),s);let c=e.voyager,l=this.voyager.object;l.position.set(c.x,c.y,c.z),this.voyager.detail=a.distanceTo(l.position)<100?`near`:`far`,l.rotation.set(c.pitch,c.heading,c.bank,`YXZ`),this.voyager.apply(c.pose);let u=this.light.seam===0&&this.light.torn===0;r.uShafts.value=Q(20,120,e.open)*(u?-this.light.glow:1);let d=e.open!==this.open;d&&this.pull(e.open),this.lay(ip*(e.work>.5?1-I(i):1),i,e.work,t??d),this.hoist(i,e.open,e.work),this.city.cull(this.gaze);let f=this.light.sun>.5;this.crowd.update(i,e.work,f,this.gaze,t=>t===`lip`?f:t!==`beat`||e.open<60),this.sort();for(let e of this.near)e.object.visible=!e.object.userData.gone&&this.gaze.eye.distanceTo(e.at)<e.reach;return d}sort(){for(let e of this.moving.values())for(let t of e){let e=t.geometry.boundingSphere;!e||t.renderOrder>0||(t.renderOrder=W(Math.hypot(e.center.x+t.position.x-this.gaze.eye.x,e.center.y-this.gaze.eye.y,e.center.z-this.gaze.eye.z)-e.radius))}}see(e,t,n){let r=this.forge,i=this.shared,a=this.air,o=this.tmpV0.copy(Z).sub(e),s=o.length();o.divideScalar(s);let c=r.uSunWay.value,l=this.tmpV1.copy(e).sub(Z),u=l.dot(c),d=u>0?1:Q(560,900,l.addScaledVector(c,-u).length()),f=(1-Q(640,1e3,s))*Q(-40,20,u),p=(1-Q(60,110,Math.abs(e.x)))*(1-Q(575,598,s)),m=+(this.light.seam>0);r.uSunShow.value=Math.max(this.light.sun,f),r.uWhite.value=3*p*m,r.uRingShow.value=+(this.light.seam>0);let h=this.tmpV2.crossVectors(o,nm).normalize();r.uRake.value.set(Z.x+h.x*430,Z.y+h.y*430-560,Z.z+h.z*430);let{hammers:g}=this.shape.info,_=e.x-g.at[0],v=e.z-g.at[2],y=Math.min(g.n*g.step,Math.max(0,_*g.along[0]+v*g.along[2])),b=1-Q(70,420,Math.hypot(_-g.along[0]*y,e.y-g.at[1],v-g.along[2]*y)),x=Math.sign(_*g.right[0]+v*g.right[2]),S=g.right[0]*640*x-g.along[0]*260+e.x,C=g.right[2]*640*x-g.along[2]*260+e.z;r.uShore.value.set(S,260,C,.55*m*b),r.uRakeK.value=this.light.rake*d,i.uHazeDir.value.copy(m>0&&f<.5?o:c);let w=1+.6*f+1.2*p;i.uGlint.value.setRGB(1,.98,.95).multiplyScalar(this.light.seam>0?.35*(1-d):0),this.light.seam>0&&i.uSunCol.value.setRGB(a.sun.color[0],a.sun.color[1],a.sun.color[2]).multiplyScalar(1.7*f),m>0?i.uHazeSun.value.setRGB(.125*w,.134*w,.146*w):i.uHazeSun.value.setRGB(a.sun.color[0],a.sun.color[1],a.sun.color[2]).multiplyScalar(this.light.glow*Math.min(1,this.light.torn));let T=1+.75*d*m;i.uAmb.value.setRGB(a.ambient[0]*T,a.ambient[1]*T,a.ambient[2]*T);let ee=Q(-.35,.45,-t.dot(o))*(1-f)*m,te=Q(.35,.95,t.dot(c))*d;this.pupil=(1+.16*d*m+.5*ee-1.05*te*m-.45*f*m)/(1+.012*n*this.light.windows)/(1+1.5*te*r.uDay.value)}deckUnder(e){let{at:t,along:n,right:r,n:i,step:a}=this.shape.info.hammers,o=e.x-t[0],s=e.y-t[1],c=e.z-t[2],l=op(o*n[0]+s*n[1]+c*n[2],-100,i*a),u=op(o*r[0]+s*r[1]+c*r[2],-48,48),d=this.deckPier.set(t[0]+n[0]*l+r[0]*u,t[1]+n[1]*l+r[1]*u,t[2]+n[2]*l+r[2]*u),f=op(((e.x-11)*41+(e.z-1584)*-284)/82337,0,1),p=this.deckLanding.set(11+41*f,58.75,1584-284*f),m=Math.hypot(e.x,e.z),h=op(m,3001,3300)/Math.max(m,1),g=this.deckLip.set(e.x*h,900,e.z*h),_,v=8100;if(d.y<e.y){let t=d.distanceToSquared(e);t<v&&(v=t,_=d)}if(p.y<e.y){let t=p.distanceToSquared(e);t<v&&(v=t,_=p)}if(g.y<e.y){let t=g.distanceToSquared(e);t<v&&(v=t,_=g)}if(_)return this.deckBox.min.copy(_),this.deckBox.max.copy(_),this.deckOut.y=_.y,this.deckOut.over=this.deckBox,this.deckOut}nearLamps(e,t,n){let r=this.forge.uFireAt.value,i=this.forge.uFireCol.value,a=t-Math.floor(t),o=n*(1+1.4*ui(t)),s=1-.25*n*Math.exp(-a*7),c=0,l=0;this.scores.fill(0);for(let t of this.shape.info.lights){let[n,a,u]=t.at,d=(n-e.x)**2+(a-e.y)**2+(u-e.z)**2;tp.has(t.set)||(c+=t.watts/(d+20));let f=t.set===`hammers`,p=t.watts/(4*Math.PI*Math.PI)*rp*(f?o:s),m=p/(d+100);if(!p||m<=this.scores[7])continue;let h=Math.sqrt(p*(f?4:1)/.0015);if(!this.gaze.sees(n,a,u,h))continue;let g=Math.min(l,7);for(;g&&this.scores[g-1]<m;)this.scores[g]=this.scores[g-1],r[g].copy(r[g-1]),i[g].copy(i[g-1]),g--;this.scores[g]=m,r[g].set(n,a,u,f?2:1),i[g].setRGB(...t.color).lerp(ap,.45).multiplyScalar(p),l<8&&l++}this.forge.uFireCount.value=l;for(let e=l;e<8;e++)r[e].w=0;return c}pull(e){this.open=e;for(let[e,t]of this.moving)for(let n of t)n.position.x=this.outward(e);this.moving.get(`gap`)?.forEach(t=>t.visible=e<60),this.moving.get(`beat`)?.forEach(t=>t.userData.gone=e>=60),this.forge.uGapHalf.value.x=75+e,sm(this.shape,this.ties,e)}outward(e){return e===`ballW`||e===`clawW`?-this.open:e===`ballE`||e===`clawE`?this.open:e===`armW`?-this.housing():e===`armE`?this.housing():0}housing(){return Math.max(np,780+this.open+60)-np}lay(e,t,n,r){let i=this.tmpQ0,a=this.tmpQ1;for(let e of this.placed.values())e.clear();for(let t of this.shape.info.parts){if(t.part.startsWith(am)||t.set===`beat`&&this.open>=60)continue;let n=t.at[0]+this.outward(t.set),i=t.at[1]+(t.set===`ram`?e:0),{ball:a,reach:o}=this.sizes.get(t.part),s=Math.max(t.scale[0],t.scale[1],t.scale[2]);!r&&(this.gaze.far(n,i,t.at[2])>o*s||!this.gaze.sees(n,i,t.at[2],a*s))||this.placed.get(t.part).add11(n,i,t.at[2],t.scale[0],t.scale[1],t.scale[2],0,Math.sin(t.yaw/2),0,Math.cos(t.yaw/2),t.at[2]*.37%1)}let o=this.shape.info.hammers.at;for(let[t,n]of this.marks)n.clear(),this.gaze.far(o[0],o[1],o[2])<1600&&n.add11(0,t===`ram`?e:0,0,1,1,1,0,0,0,1,.4),n.send();this.sleds.clear();for(let e of this.shape.info.sleds){let[r,o,s]=e.at;if(this.gaze.far(r,o,s)>900||!this.gaze.sees(r,o,s,5))continue;let c=n>.5?I(t-e.late):0;i.setFromAxisAngle(nm,e.yaw).multiply(a.setFromAxisAngle(rm,-.11*c)),this.sleds.add11(r-Math.cos(e.yaw)*.7*c,o+.3*c,s+Math.sin(e.yaw)*.7*c,1,1,1,i.x,i.y,i.z,i.w,r*.37%1)}this.sleds.send(),this.legs(this.housing());for(let e of this.placed.values())e.send()}hoist(e,t,n){let r=this.cranes.getAttribute(`iAt`),i=this.cranes.getAttribute(`iSize`),a=this.cranes.getAttribute(`iQuat`),o=n*(17*ui(e)-48*I(e)),s=this.shape.info.cables;for(let n=0;n<s.length;n++){let{a:c,b:l,side:u,sag:d}=s[n],f=.42+.27*Math.sin(e*.22+n*2.41),p=c[0]+f*(l[0]+u*t-c[0]),m=c[1]+f*(l[1]-c[1])-4*d*f*(1-f),h=c[2]+f*(l[2]-c[2]),g=97+n%3*12-o,_=n*4;r.setXYZ(_,p,m,h),i.setXYZ(_,21,13,15),a.setXYZW(_,0,0,0,1),r.setXYZ(_+1,p,m-g/2,h),i.setXYZ(_+1,1.6,g,1.6),a.setXYZW(_+1,0,0,0,1),r.setXYZ(_+2,p,m-g,h),i.setXYZ(_+2,29,16,13),a.setXYZW(_+2,0,0,0,1),r.setXYZ(_+3,p,m-g-7,h),i.setXYZ(_+3,24,5,14),a.setXYZW(_+3,0,0,0,1)}r.needsUpdate=i.needsUpdate=a.needsUpdate=!0}legs(e){let t=this.tmpM,n=this.tmpQ0,r=this.tmpV0,i=this.tmpV1,a=this.tmpV2,o=this.tmpV3,s=this.tmpV4,c=this.placed.get(`jaw_leg`);for(let l of this.shape.info.struts){r.set(l.a[0]+Math.sign(l.a[0])*e,l.a[1],l.a[2]),i.set(l.b[0],l.b[1],l.b[2]);let u=a.subVectors(i,r).length();a.divideScalar(u),s.crossVectors(a,nm).normalize(),o.crossVectors(s,a),n.setFromRotationMatrix(t.makeBasis(a,o,s)),c.add11(r.x,r.y,r.z,u/600,1,1,n.x,n.y,n.z,n.w,.5)}}},em={eye:1,water:7,floor:12};function tm(e,t,n){let r=e.geometry,i=r.instanceCount,a=new w,o=new w;return e.onBeforeRender=(s,c,l)=>{let u=r.boundingSphere;a.copy(u.center).applyMatrix4(e.matrixWorld);let d=Math.max(0,a.distanceTo(o.setFromMatrixPosition(l.matrixWorld))-u.radius),f=il(n),p=l.type===`OrthographicCamera`?17:f===`eye`?0:f===`water`?16:24,m=Math.max(p,d/n.uPxPerRad.value*em[f]),h=i;ep.forEach((e,n)=>{m>e&&(h=t[n])}),r.instanceCount=h,h||(r.drawRange.count=-1)},e.onAfterRender=()=>{r.drawRange.count=1/0,r.instanceCount=i},e}var nm=new w(0,1,0),rm=new w(0,0,1),im=10,am=`hammer_mark_`;function om(e){let t=e.info.cables.length*im,n=z(`iron`),r=ac(new Float32Array(t*3),new Float32Array(t*3),new Float32Array(t*4),new Uint8Array(t*2).map((e,t)=>t%2?t*37%255:n));return sm(e,r,0),r}function sm(e,t,n){let[r,i,a]=[`iAt`,`iSize`,`iQuat`].map(e=>t.getAttribute(e)),o=new w,s=new w,c=new w,l=new f,u=new w(1,0,0),d=0,p=(e,t)=>{c.subVectors(s,o);let n=c.length();l.setFromUnitVectors(u,c.divideScalar(n)),r.setXYZ(d,(o.x+s.x)/2,(o.y+s.y)/2,(o.z+s.z)/2),i.setXYZ(d,n,e,t),a.setXYZW(d,l.x,l.y,l.z,l.w),d++};for(let t of e.info.cables){let e=new w(...t.b);e.x+=t.side*n;let r=new w(...t.a),i=(n,i)=>i.lerpVectors(r,e,n).setY(r.y+(e.y-r.y)*n-4*t.sag*n*(1-n));for(let e=0;e<im;e++)i(e/im,o),i((e+1)/im,s),p(t.r,t.r)}r.needsUpdate=i.needsUpdate=a.needsUpdate=!0}var cm=[`eclipse`,`first-light`,`sun`,`daylight`],lm=cm.map(e=>tn(er,e)),um=async(e,t,n)=>{let r=new ct(e,{...lt[t],turns:!0,reflection:.29,volume:.2,wakeCells:256,sea:{mirror:9,shade:3}}),[i,a]=await Promise.all([dp.load(r.shared),fetch(`${tc}solids.json`).then(e=>e.json())]),o=function(e){let t=ci(e);return x(t,es(t))}({...i.files,kit:a}),s=n?rs(o,n):ts(o);return tt(o,s,et,v),new th(o,s,r,i)},dm=new O(1.5,1.02,.52);function eh(e){let t=Math.min(Math.floor(e),cm.length-2),n=Math.min(1,Math.max(0,e-t)),[r,i]=[tr[cm[t]],tr[cm[t+1]]],a=(e,t)=>e+(t-e)*n;return{seam:a(r.seam,i.seam),ring:a(r.ring,i.ring),rake:a(r.rake,i.rake),glow:a(r.glow,i.glow),windows:a(r.windows,i.windows),sun:a(r.sun,i.sun),torn:a(r.torn,i.torn),skyLit:[a(r.skyLit[0],i.skyLit[0]),a(r.skyLit[1],i.skyLit[1]),a(r.skyLit[2],i.skyLit[2])]}}var th=class{world;state;pipeline;stage;sights=[A,{x:0,y:1500,z:-1500}];shown=-1;day=!1;streams;streaming=new O;shadowOpen=NaN;shadowTorn=NaN;constructor(e,t,n,r){this.world=e,this.state=t,this.pipeline=n,this.stage=r,this.streams=cn(n,2600),this.light(t.scene.light)}get ready(){return this.pipeline.ready}light(e){if(this.shown>=0&&Math.abs(e-this.shown)<.004&&!(e>=3&&this.shown<3))return!1;let t=Math.min(Math.floor(e),cm.length-2),n=dt(lm[t],lm[t+1],Math.min(1,e-t)),r=eh(e);this.stage.setHour(n,r);let i=this.shown<0;i?(this.day=e>=2.5,this.pipeline.setWorld(this.day?lm[3]:n,this.stage.scenery)):this.day?this.pipeline.relight(n):(this.pipeline.relight(e>2?{...n,sky:lm[2].sky}:n),e>0&&this.pipeline.turn(lm[3].sky,Math.min(1,Math.max(0,e-2)),0));let a=e>=3&&this.shown<3;this.shown=e;let o=r.torn,s=i||a||Math.abs(o-this.shadowTorn)>=.012||(o===0||o===1)&&o!==this.shadowTorn;return s&&(this.shadowTorn=o,this.pipeline.reshadow()),s}draw({camera:e,eye:t,pose:n,dt:r}){let{stage:i,pipeline:a}=this,{voyager:o,scene:s,time:c}=this.state,l=this.light(s.light);st(e,t);let{at:u,lie:d}=o,f=s.open,p=l||Number.isNaN(this.shadowOpen)||Math.abs(f-this.shadowOpen)>=1.8||(f===0||f>=850)&&f!==this.shadowOpen||f>=60!=this.shadowOpen>=60;i.update({time:c,open:f,work:s.work,beat:s.beat,camera:e,voyager:{x:u.x,y:u.y,z:u.z,...sn(d),pose:n}},p),p&&(this.shadowOpen=f,a.reshadow()),this.streams(this.streaming.copy(dm).multiplyScalar(E(s.light-2))),i.voyager.light(a.renderer,a.scene),a.render(e,c,r,{x:u.x,z:u.z,heading:Math.atan2(d.fwd.z,d.fwd.x),onWater:o.body.touching===`water`,halfLength:2.5})}save(e){return ns(this.state,e)}};export{th as Helios,um as open};