import{C as e,S as t,_ as n,a as r,b as i,g as a,h as o,i as s,l as c,n as l,o as u,p as d,t as f,w as p,x as m}from"./model-B9WcRgqV.js";import{$ as h,An as g,At as _,B as v,D as y,Dn as b,E as ee,G as x,Gn as S,H as C,It as te,Jn as w,Mt as T,On as E,Pt as ne,Qt as re,Sr as ie,T as D,Un as ae,V as oe,Z as O,_t as k,a as se,an as ce,ar as A,at as le,b as ue,br as de,c as et,ct as tt,dr as nt,en as rt,et as j,fr as it,gt as M,ht as N,in as P,it as at,jt as F,kn as ot,kt as st,l as ct,ln as lt,nt as ut,on as dt,ot as en,pt as tn,q as nn,r as rn,rt as an,s as on,t as sn,w as cn,x as ln,xr as I,xt as un,y as dn,yt as L}from"./index-FMqUicnG.js";import{n as er,t as tr}from"./shot-ghd64hJc.js";import{t as nr}from"./ranges-Bedr9ZGA.js";var rr=Math.PI/180,ir={name:`Helios Forge`,hour:`eclipse`,sun:{azimuth:-90*rr,elevation:22*rr,color:[3,2.85,2.64],size:.03,disc:40,hidden:!0},ambient:[.064,.074,.098],ground:[.034,.034,.034],haze:{extinction:[19e-5,192e-6,196e-6],height:900,albedo:[1,1,1],g:.6,cast:{toward:[1.35,1.02,.78],away:[.78,.94,1.24],close:2}},sky:{file:`sky/w6-pall.jpg`,sunU:.5,below:2,gain:.3},water:{absorb:[.5,.4,.36],scatter:[2e-4,3e-4,4e-4],ripple:.04,wind:1.2,gust:420,swell:{amplitude:.05,length:46,heading:1.4},rain:0},bake:1,grade:{exposure:1.02,contrast:.28,saturation:1.08,shadows:[.81,.96,1.09],highlights:[1.12,1,.83],bloom:.017,vignette:.22},hours:{"first-light":{sun:{color:[46,44,41]},ambient:[.36,.375,.395],sky:{file:`sky/w6-pall.jpg`,sunU:.5,below:2,gain:.5},haze:{extinction:[15e-5,152e-6,156e-6],g:.12},grade:{exposure:1}},sun:{sun:{color:[5.1,4.85,4.5]},ambient:[.34,.36,.385],ground:[.07,.072,.076],sky:{file:`sky/w6-pall.jpg`,sunU:.5,below:2,gain:.85},haze:{extinction:[14e-5,142e-6,145e-6]},grade:{exposure:.62,bloom:.03}},daylight:{sun:{color:[6,5.4,4.6]},ambient:[.8,.88,1],ground:[.5,.49,.47],haze:{extinction:[6e-5,63e-6,68e-6],g:.4},sky:{file:`sky/w6-day.jpg`,sunU:.5,below:2,gain:2.6},water:{scatter:[.012,.018,.026]},grade:{exposure:1,contrast:.28,saturation:1,bloom:.02}}}},ar={eclipse:{seam:105e4,ring:2e5,glow:0,rake:12e6,skyLit:[.42,.45,.49],windows:1,sun:0,torn:0},"first-light":{seam:0,ring:0,glow:1.5,rake:0,skyLit:[.42,.45,.49],windows:1,sun:0,torn:0},sun:{seam:0,ring:0,glow:.42,rake:0,skyLit:[1.45,1.46,1.46],windows:.24,sun:1,torn:1},daylight:{seam:0,ring:0,glow:.8,rake:0,skyLit:[.75,.86,.98],windows:.04,sun:1,torn:5}},R=1.5;function or(e){let t=e-Math.floor(e);return Math.max(0,Math.min(1,(t-.48)/.19,(.97-t)/.14))}function sr(e){let t=e-Math.floor(e);if(t>.71)return((t-.71)/.29)**2.25;let n=Math.min(1,Math.max(0,(t-.05)/.51));return 1-n*n*(3-2*n)}var z=L(0,820,0),cr=-36*Math.PI/180,lr={r:390,top:-20*Math.PI/180},ur=1150,dr={middle:1,most:2.4},ei=1,ti={bowl:`bowl`,hammers:`bowl`,landing:`bowl`,pier:`bowl`,skin:`ballW`,tally:`bowl`,rim:`bowl`,rest:`bowl`,arms:`bowl`,lip:`bowl`,ballW:`ballW`,clawW:`ballW`,ballE:`ballE`,clawE:`ballE`,armW:`armW`,armE:`armE`,gap:`gap`,beat:`beat`},ni=e=>le(tn(e,L(1,0,0)),tn(e,L(0,1,0)),tn(e,L(0,0,1)));function ri({info:e,bin:t}){let n={bowl:[],ballW:[],ballE:[],armW:[],armE:[],gap:[],beat:[]};for(let r of e.sets){let e=ti[r.set];if(!e)continue;let i=new Float32Array(t,r.at[0],r.at[1]),a=new Float32Array(t,r.size[0],r.size[1]),o=new Int16Array(t,r.quat[0],r.quat[1]);for(let t=0;t<r.n;t++){let[s,c,l]=[a[t*3],a[t*3+1],a[t*3+2]],[,u,d]=[s,c,l].sort((e,t)=>e-t);if(u<dr.middle||d<dr.most)continue;let f={x:o[t*4]/32767,y:o[t*4+1]/32767,z:o[t*4+2]/32767,w:o[t*4+3]/32767};n[e].push({at:L(i[t*3],i[t*3+1],i[t*3+2]),size:L(s,c,l),rot:ni(f),is:r.set})}}return n}function ii(e,t,n,r,i=L(1,1,1)){let[a,o]=[Math.cos(r),Math.sin(r)];return(e[t]??[]).map(([e,s,c,l,u,d])=>{let[f,p,m]=[e*i.x,s*i.y,c*i.z];return{at:O(n,L(f*a+m*o,p,-f*o+m*a)),size:L(l*i.x,u*i.y,d*i.z),rot:L(0,r,0),is:t}})}function ai({info:e,bin:t,kit:n}){let r={bowl:[],ballW:[],ballE:[],armW:[],armE:[],gap:[],beat:[]};for(let t of e.parts){let e=ti[t.set];e&&n[t.part]&&r[e].push(...ii(n,t.part,L(...t.at),t.yaw,L(...t.scale)))}let{houses:i}=e,a=new Float32Array(t,i.at[0],i.at[1]),o=new Float32Array(t,i.yaw[0],i.yaw[1]),s=new Float32Array(t,i.scale[0],i.scale[1]),c=new Uint8Array(t,i.kind[0],i.kind[1]);for(let e=0;e<i.n;e++)r.bowl.push(...ii(n,i.kinds[c[e]],L(a[e*3],a[e*3+1],a[e*3+2]),o[e],L(s[e*3],s[e*3+1],s[e*3+2])));return r}function oi(e,t){let n=e.map(({prof:e,a0:t,a1:n})=>({edges:e.slice(1).map(([t,n],r)=>{let[i,a]=e[r],o=t-i,s=n-a;return{start:i,floor:a-ei,dr:o,dy:s,length2:o*o+s*s||1}}),whole:n-t>6.28,a0:t,a1:n})),r=Math.max(...e.flatMap(e=>e.prof.map(([e])=>e))),[i,a]=[Math.min(...e.flatMap(e=>e.prof.map(([,e])=>e))),Math.max(...e.flatMap(e=>e.prof.map(([,e])=>e)))];return{is:t,at:L(0,(i+a)/2,0),radius:Math.hypot(r,(a-i)/2)+ei,near(e,t){let r=Math.hypot(e.x,e.z),i=(Math.atan2(e.x,-e.z)+2*Math.PI)%(2*Math.PI),a=1/0,o=0,s=1;for(let{edges:t,whole:c,a0:l,a1:u}of n)if(!(!c&&(i<l||i>u)))for(let n of t){let t=r-n.start,i=e.y-n.floor,c=j((t*n.dr+i*n.dy)/n.length2,0,1),l=t-n.dr*c,u=i-n.dy*c,d=l*l+u*u;d<a&&(a=d,o=l,s=u)}let c=Math.sqrt(a),l=o/(c||1)/(r||1);return t.x=l*e.x,t.y=s/(c||1),t.z=l*e.z,c-ei}}}function si(e){let t=t=>{let n=Math.hypot(t.x,t.y,t.z),r=Math.asin(j(t.y/n,-1,1)),i=75-e*t.x,a=Math.max(Math.abs(n-598)-3.5,i,n*Math.sin(cr-r)),o=Math.max(Math.abs(n-lr.r)-3,i,n*Math.sin(r-lr.top));return Math.min(a,o)},n=.5;return{is:`plate`,at:O(z,L(e*600*.5,0,0)),radius:690,near(e,r){let i=L(e.x-z.x,e.y-z.y,e.z-z.z),a=t(i),o=L(t(L(i.x+n,i.y,i.z))-t(L(i.x-n,i.y,i.z)),t(L(i.x,i.y+n,i.z))-t(L(i.x,i.y-n,i.z)),t(L(i.x,i.y,i.z+n))-t(L(i.x,i.y,i.z-n))),s=Math.hypot(o.x,o.y,o.z)||1;return Object.assign(r,L(o.x/s,o.y/s,o.z/s)),a}}}function ci(e,t,n){let r=L(t.x-e.x,t.y-e.y,t.z-e.z),i=r.x*r.x+r.y*r.y+r.z*r.z;return{is:`leg`,at:L((e.x+t.x)/2,(e.y+t.y)/2,(e.z+t.z)/2),radius:Math.sqrt(i)/2+n,near(t,a){let o=j(((t.x-e.x)*r.x+(t.y-e.y)*r.y+(t.z-e.z)*r.z)/i,0,1),s=L(t.x-e.x-r.x*o,t.y-e.y-r.y*o,t.z-e.z-r.z*o),c=Math.hypot(s.x,s.y,s.z)||1;return Object.assign(a,L(s.x/c,s.y/c,s.z/c)),c-n}}}var li=Math.PI/180,ui=(e,t,n)=>L(e*Math.sin(t*li),n,-e*Math.cos(t*li)),di=[1500,1590,1700,1850,1980,2160,2290,2480,2620,2790,3e3],ea=e=>Math.max(ur,780+e+60)-ur,ta=1e7,na={x:{pivot:{at:L(0,-1e7,0),axis:L(0,0,1)},angle:0},y:{pivot:{at:L(-1e7,0,0),axis:L(0,0,1)},angle:0}},B={x:e=>-e/ta,y:e=>e/ta},ra=42,ia=2.2,aa=7.5,oa=(e,t,n)=>{let[r,i]=[e*li,t*li];return O(z,N(L(Math.cos(r)*Math.sin(i),Math.sin(r),-Math.cos(r)*Math.cos(i)),600+n))},sa=(e,t)=>({id:e,points:oe(t.map(([e,t,n])=>L(e,t,n)),6).map((e,n)=>{let r=Math.min(Math.floor(n/6),t.length-2),i=n/6-r,a=e=>t[r][e]+(t[r+1][e]-t[r][e])*i;return{at:e,speed:a(3),reach:a(4)}})}),ca=[{id:`instructions`,text:`Instructions: find what keeps it dark. Record what was tried.`},{id:`ball`,text:`A ball of iron round their sun. One slit of it lights the forge.`},{id:`hammers`,text:`Eleven hammers, one beat. Feet, trains and steam all keep it.`},{id:`kept`,text:`The beat is kept up here, on foot, over the light.`},{id:`tally`,text:`A tile for every life given to the work. The next pegs are in.`},{id:`skin`,text:`Four of them work up here. Only they have seen it.`},{id:`listen`,text:`They have stopped to listen. The hammers are losing the beat.`},{id:`silence`,text:`Nine hundred years of one beat. Then this.`},{id:`cold`,text:`The kiln is going cold. Nothing more will be made here.`},{id:`jaws`,text:`The steam that drove the hammers is free. The jaws take it.`},{id:`day`,text:`Day, down through their smoke. Not one of them has seen it.`},{id:`lip`,text:`They shade their eyes with two hands, and keep looking.`},{id:`chose`,text:`Recorded: they chose to make. It cost them the sun.`}];function la(e){let{info:t}=e,n=t.hammers,r=L(...n.along),i=L(...n.right),a=L(...n.at),o=(e,t,n)=>O(O(O(a,N(r,e)),N(i,t)),L(0,n,0)),s=Array.from({length:n.n},(e,t)=>o(t*n.step,0,0)),c=ri(e),l=ai(e),u=e=>[...c[e],...l[e]],d=e=>t.struts.map(t=>ci(L(t.a[0]+Math.sign(t.a[0])*ea(e),t.a[1],t.a[2]),L(...t.b),ra)),f=t.parts.filter(e=>e.set===`ram`&&e.part===`hammer_ram`).map((t,n)=>({id:`ram-${n}`,...na.y,solids:ii(e.kit,t.part,L(...t.at),t.yaw,L(...t.scale))})),p=[{id:`bowl`,solids:u(`bowl`),shapes:[oi(t.rings.filter(e=>e.set===`bowl`),`tread`),oi(t.rings.filter(e=>e.set===`tally`),`tally`)]},{id:`ballW`,...na.x,solids:u(`ballW`),shapes:[si(-1)]},{id:`ballE`,...na.x,solids:u(`ballE`),shapes:[si(1)]},{id:`armW`,...na.x,solids:u(`armW`)},{id:`armE`,...na.x,solids:u(`armE`)},{id:`gap`,solids:u(`gap`)},{id:`beat`,solids:u(`beat`)},{id:`legs`,solids:[],shapes:d(0)},{id:`legs-out`,solids:[],shapes:d(850)},...f],m=Array.from({length:92},(e,t)=>o(-110+t*10,42,ia)),h=[...Array.from({length:9},(e,t)=>[3,250-t*5]),...Array.from({length:17},(e,t)=>[3+(t+1)*4.1,207+Math.min(t,12)*.5])].map(([e,t])=>oa(e,t,3.7)),g=[2,5,8].flatMap(e=>Array.from({length:6},(n,r)=>{let{r:i,z:a}=t.trains.find(t=>Math.abs(t.r-di[e])<40),o=Array.from({length:41},(e,t)=>ui(i,r*60-2+t*64/40,a+aa));return{id:`rail-${e}-${r}`,part:`bowl`,points:o,width:8,pace:38/R/75,faces:o.map(()=>L(0,1,0)),sight:z}})),_=[{id:`pier`,part:`bowl`,points:m,width:8,pace:n.step/R/75,faces:m.map(()=>L(0,1,0)),sight:z},{id:`skin`,part:`ballW`,points:h,width:8,up:h.map(e=>tt(k(e,z))),sway:h.map((e,t)=>9*j(Math.min(t,h.length-1-t)/4,0,1)),hub:h.map(()=>0),sight:L(0,1500,-2200)},...g],v=m[m.length-1],y=[sa(`draught`,[[...V(o(-1700,42,1e3)),46,140],[...V(o(-1350,42,885)),52,110],[...V(o(-1e3,42,700)),56,90],[...V(o(-660,42,500)),56,70],[...V(o(-400,42,280)),50,64],[...V(o(-250,42,160)),46,56],[...V(o(-150,42,70)),40,46],[...V(o(-75,42,18)),36,34],[...V(o(-20,42,3.2)),32,20]]),sa(`seam`,[[...V(O(v,N(r,20))),40,30],[...V(L(-300,28,372)),42,22],[...V(L(-225,38,330)),44,16],[...V(L(-150,70,270)),46,30],[...V(L(-60,140,200)),48,34],[...V(L(0,225,160)),50,30],[...V(L(0,300,300)),54,30],[...V(L(0,400,425)),58,30],[...V(L(0,495,515)),56,28],[...V(L(0,590,440)),58,28],[...V(L(0,700,385)),60,28],[...V(L(0,800,300)),60,30],[...V(L(0,840,190)),60,30],[...V(L(0,840,0)),58,30],[...V(L(0,845,-150)),50,28],[...V(L(0,880,-245)),40,26],[...V(L(0,950,-236)),26,22],[...V(L(0,1e3,-212)),12,16],[...V(L(0,1010,-226)),5,10]]),...s.map((e,t)=>sa(`steam-${t}`,[[...V(O(e,O(N(r,n.step/2),L(0,22,0)))),26,13],[...V(O(e,O(N(r,n.step/2),L(0,150,0)))),26,15],[...V(O(e,O(N(r,n.step/2),L(0,260,0)))),18,18]])),sa(`free`,[[0,975,-330,26,24],[0,962,-470,36,30],[40,955,-640,44,40],[300,945,-780,48,50],[700,935,-720,48,50],[960,985,-480,42,46],[1085,1040,-330,32,40],[1152,1034,-235,16,26],[1158,1022,-165,5,16]]),sa(`warm`,[[1690,1040,-120,30,40],[1500,1080,-600,44,70],[1150,1140,-830,48,80],[700,1220,-770,48,80],[300,1300,-620,40,80],[0,1360,-500,24,90]]),sa(`sun`,[[0,30,0,16,1500],[0,700,0,20,1600],[0,1400,0,16,1600],[0,1900,0,8,1400]])],b=[{id:`beat`,part:`beat`,at:L(0,1013,-292),job:`beat`,hold:80,latchSeconds:7,tone:65},{id:`jaws`,part:`armE`,at:L(ur+46,1032,-40),job:`jaws`,hold:160,latchSeconds:6,tone:49}],ee=[{id:`pier`,at:o(350,0,60),half:L(560,120,560)},{id:`walk`,at:L(0,1012,-260),half:L(75,30,60)},{id:`tally`,at:ui(2140,216,385),half:L(140,30,140)},{id:`crown`,at:L(0,1400,0),half:L(420,120,420)},{id:`lip`,at:ui(3015,351,920),half:L(260,80,260)}];return{id:`helios`,parts:p,links:[`ballW`,`ballE`,`armW`,`armE`,`gap`,`beat`,...f.map(e=>e.id)].map(e=>({a:`bowl`,b:e,metres:0})),lines:_,ears:b,places:ee,seats:[],words:ca,start:{at:o(-2900,42,1250),yaw:Math.atan2(-r.x,-r.z),mode:`air`,pace:0},winds:y,bound:{at:L(0,0,0),radius:4600},airless:1/0,sun:L(0,Math.sin(22*li),-Math.cos(22*li)),info:t,wings:o(-1700,42,1010),anvils:s,along:r,right:i,pier:o,lip:ui(3014,351,905)}}var V=e=>[e.x,e.y,e.z],ua=4,da=.36,eo=.6,to={after:5,over:26},no={after:3,over:62},ro=14,io=5,ao={up:7,on:6,within:.17},oo=92,so=(e,t)=>!e.story.beats.has(t)&&!!e.story.beats.add(t),co=e=>e-Math.floor(e),lo=(e,t)=>e<40?0:e<250?M((e-40)/210):e<850?1+M((e-250)/600):2+M(t/ro),uo=(e,t,n,r)=>({cut:e,position:t,gaze:tt(k(n,t)),fov:r}),es=uo(1,L(1665,928,2565),L(-560,-30,900),50),ts=uo(2,L(980,1160,520),L(380,820,0),58),ns=uo(3,L(-2350,800,1e3),L(0,420,1180),52),rs=uo(4,L(0,61,1575),L(0,545,0),64),is=uo(5,L(-475,917.5,-3e3),L(130,345,0),60);function as(e,t){let n=e.scene,r=e.voyager,{act:i,since:a,beats:o}=e.story,s=Math.abs(t.steer)+Math.abs(t.throttle)>.05||!!t.leap;if(i===`start`)return er(r.at,z,30,9,56);if(i===`stopping`||i===`silence`&&n.stopped!==void 0&&e.time-n.stopped<to.after+2)return o.has(`let-be`)?void 0:i===`silence`&&s&&e.time-n.stopped>3?void o.add(`let-be`):es;if(!(i!==`after`||o.has(`free`))){if(n.light>=3||a>io&&s)o.add(`free`);else return n.light>=2.15?is:n.light>=1.15?rs:n.open>30?ns:ts}}var os=75;function ss(e,t,n){let r=t.voyager;if(t.story.beats.has(`opens`))return!1;let i=k(e.wings,r.at),a=en(i);return a>1?(r.mode=`adrift`,r.vel=N(i,Math.min(os,a/n)/a),r.at=O(r.at,N(r.vel,n)),r.yaw=Math.atan2(-i.x,-i.z),!0):(t.story.beats.add(`opens`),cs(t),!1)}function cs({voyager:e}){let t=e.body;Object.assign(t,{x:e.at.x,y:e.at.y,z:e.at.z,vx:-Math.sin(e.yaw)*30,vy:-3,vz:-Math.cos(e.yaw)*30,yaw:e.yaw,mode:`lift`,touching:`air`,support:0,air:5}),t.glide.value=1,e.mode=`lift`,e.since=0}function ls(e,t,n){let r=t.scene,{act:i}=t.story;if(i===`start`||i===`visit`){let i=t.ears.get(`beat`)?.held??0;r.rate=h(r.rate,1-.25*j(i/ua,0,1),3,n),i>2&&so(t,`listening`)&&D(e,t,`listen`)}if(i===`stopping`){r.rate=Math.max(da*.9,(1+t.story.since/ua)**-1.4*.75);let e=co(r.beat+r.rate*n/R);if(r.rate<=da&&e>=eo&&co(r.beat)<eo){r.beat=Math.floor(r.beat)+eo,r.rate=0,r.stopped=t.time,t.story={...t.story,act:`silence`,since:0};return}}r.beat+=r.rate*n/R}function us(e,t,n){let r=t.scene,i=46*(r.work>.5?1-sr(r.beat):1),a=(i-r.lift)/n;r.lift=i;for(let n=0;n<e.anvils.length;n++)t.angles.set(`ram-${n}`,B.y(i));let o=t.voyager,s=o.on?.part.startsWith(`ram-`)&&o.mode===`skim`;if(s&&a>r.carried&&(r.carried=a),s&&r.carried>8&&a<r.carried-15*n*3){let e=o.body;Object.assign(e,{vy:r.carried*.92,mode:`lift`,touching:`air`,support:0}),e.glide.value=1,o.mode=`lift`,o.since=0,delete o.on,r.carried=0}s||(r.carried=0),r.rising=a}function ds(e,t){let n=e.scene,r=e.voyager,i=r.mode===`skim`||r.mode===`run`;if(n.grounded&&!i&&t.leap&&n.rate>.5&&r.touch.medium!==`water`){let t=co(n.beat);if(Math.min(t,1-t)*1.5<ao.within){let t=r.body,n=Math.hypot(t.vx,t.vz)||1;Object.assign(t,{vy:t.vy+ao.up,vx:t.vx+t.vx/n*ao.on,vz:t.vz+t.vz/n*ao.on}),ee(e,`with`,r.at,220,.6)}}n.grounded=i}var ec=new WeakMap;function tc(e){let t=ec.get(e);if(!t){let n=e.winds.find(e=>e.id===`seam`);ec.set(e,t={path:C(n.points.map(e=>e.at)),speeds:n.points.map(e=>e.speed)})}return t}var nc=({path:e,speeds:t},n)=>{let r=0;for(;r<t.length-2&&e.lengths[r+1]<n;)r++;let i=j((n-e.lengths[r])/(e.lengths[r+1]-e.lengths[r]||1),0,1);return t[r]+(t[r+1]-t[r])*i},rc={takes:26,slides:9,again:3};function ic(e,t,n,r){let i=t.scene,a=t.voyager,o=tc(e);if(t.lulled.has(`seam`)||i.left)return void delete i.carry;if(!i.carry){if(a.run||a.mode===`adrift`||a.mode===`skim`||a.mode===`fold`||t.time-i.dropped<rc.again)return;let e=o.path.nearest(a.at);if(e.gap>rc.takes||e.s>o.path.total-60||at(a.vel,e.dir)<5)return;i.carry={s:e.s,off:k(a.at,e.point)}}let s=i.carry,c=nc(o,s.s);s.s+=c*r;let{at:l,dir:u}=v(o.path,s.s),d=Math.hypot(u.x,u.z),f=d>.2?tt(ut(u,L(0,1,0))):L(1,0,0),p=O(N(s.off,Math.exp(-.7*r)),N(f,n.steer*14*r));p=k(p,N(u,at(p,u)));let m=en(p);s.off=m>rc.slides?N(p,rc.slides/m):p;let h=a.body,g=O(l,s.off),_=N(u,c);a.at=g,a.vel=_,d>.2&&(a.yaw=Math.atan2(-u.x,-u.z)),Object.assign(h,{x:g.x,y:g.y,z:g.z,vx:_.x,vy:_.y,vz:_.z,yaw:a.yaw,mode:`lift`,touching:`air`,support:0}),h.glide.value=1,a.mode=`lift`;let y=s.s>=o.path.total;(y||n.leap)&&(delete i.carry,i.dropped=t.time,y?(a.yaw=-Math.PI/2,Object.assign(h,{vx:0,vy:0,vz:0,yaw:a.yaw,mode:`skim`,touching:`structure`,support:1}),a.vel=L(),a.mode=`skim`):h.vy+=6,a.since=0)}function ac(e,t){let n=t.scene,r=co(n.beat),i=n.work>.5&&n.rate>0&&r>.04&&r<.62;for(let n=0;n<e.anvils.length;n++)i?t.lulled.delete(`steam-${n}`):t.lulled.add(`steam-${n}`);n.open>300?t.lulled.delete(`sun`):t.lulled.add(`sun`),t.story.act===`silence`?t.lulled.delete(`free`):t.lulled.add(`free`),t.story.beats.has(`chose`)?t.lulled.delete(`warm`):t.lulled.add(`warm`);for(let e of[`draught`,`seam`])n.work>.3?t.lulled.delete(e):t.lulled.add(e)}function oc(e){let{body:t,run:n}=e.voyager,r=Math.hypot(t.vx,t.vy,t.vz);if(n||r<=oo||t.vy>0&&Math.hypot(t.vx,t.vz)<oo)return;let i=oo/r;Object.assign(t,{vx:t.vx*i,vy:t.vy*i,vz:t.vz*i}),e.voyager.vel=L(t.vx,t.vy,t.vz)}function sc(e,t){let n=t.voyager;for(let n of t.events)n.kind===`enter`&&(n.place===`pier`&&t.story.act===`visit`&&D(e,t,`hammers`),n.place===`walk`&&t.story.act===`visit`&&D(e,t,`kept`),n.place===`tally`&&D(e,t,`tally`));n.run?.line===`skin`&&D(e,t,`skin`)}function cc(e,t){let n=t.scene,{act:r}=t.story;for(let n of t.events)n.kind===`latched`&&(n.ear===`beat`&&r===`visit`&&(t.story={...t.story,act:`stopping`,since:0}),n.ear===`jaws`&&r===`silence`&&(t.story={...t.story,act:`after`,since:0},D(e,t,`jaws`)));if(n.stopped!==void 0){let r=t.time-n.stopped-to.after;n.work=1-M(r/to.over),r>-to.after+4.5&&D(e,t,`silence`),n.work<.4&&D(e,t,`cold`)}if(t.story.act!==`after`)return;let i=t.story.since;n.open=850*M((i-no.after)/no.over);let a=i-no.after-no.over;n.light=lo(n.open,Math.max(0,a)),t.angles.set(`ballW`,B.x(-n.open)),t.angles.set(`ballE`,B.x(n.open)),t.angles.set(`armW`,B.x(-ea(n.open))),t.angles.set(`armE`,B.x(ea(n.open))),n.open>=60&&t.gone.add(`gap`).add(`beat`),n.open>=425&&t.gone.add(`legs`).delete(`legs-out`),n.light>1.05&&D(e,t,`day`),n.light>2.3&&D(e,t,`lip`),n.light>=3&&so(t,`chose`)&&D(e,t,`chose`)}function lc(e,t){let{act:n,beats:r}=t.story;if(!(t.voyager.mode===`adrift`||t.shot)){if(n===`visit`)return{id:`beat`,ear:`beat`,at:e.ears.find(e=>e.id===`beat`).at};if(n===`silence`)return t.scene.work<.6?{id:`jaws`,ear:`jaws`,at:uc(e,t)}:void 0;if(n===`after`)return r.has(`chose`)?{id:`light`,at:dc,plain:!0}:void 0}}var uc=(e,t)=>O(e.ears.find(e=>e.id===`jaws`).at,L(ea(t.scene.open),0,0)),dc=L(0,1350,-500),H={high:1200,slot:420,wide:2100,near:130,waits:4,gone:12},el=tt(L(0,.375,-.927));function tl(e,t,n,r){let i=t.scene,a=t.voyager;if(!i.left){let o=a.at.y>H.high&&Math.abs(a.at.x)<H.slot&&Math.hypot(a.at.x,a.at.z)<H.wide||an(a.at,e.lip)<H.near;if(!t.story.beats.has(`chose`)||!o)return void(i.stood=0);if(i.stood+=r,!(!a.run&&i.stood>1&&(n.leap||n.throttle>.1))&&i.stood<H.waits)return;i.left={when:t.time,from:{...a.at}}}let o=t.time-i.left.when;a.mode=`adrift`,delete a.on,delete a.run,delete a.ride;let s=Math.max(0,o-.4),c=5*s*s+12*s,l=L(-i.left.from.x*M(o/10),20*M(o/3),0);a.at=O(i.left.from,O(N(el,c),l)),a.vel=N(el,10*s+12),a.yaw=Math.atan2(-el.x,-el.z),o>H.gone&&so(t,`departed`)&&(t.story={...t.story,act:`departed`,since:0})}function nl(e){let{at:t}=e.voyager,n=e.time-e.scene.left.when,r=tt(L(-el.x,0,-el.z)),i=ut(r,L(0,1,0));return{position:O(t,O(N(r,-28),O(N(i,10),L(0,6+Math.min(n,12)*.4,0)))),gaze:tt(O(r,O(N(i,-.3),L(0,-.2,0)))),fov:60}}var rl=14;function il(e){return{scene:()=>({beat:0,rate:1,work:1,open:0,light:0,lift:46,rising:0,carried:0,grounded:!1,guide:r(),stood:0,dropped:-9}),deaf:(e,t)=>t===`beat`?e.story.act!==`visit`:t===`jaws`?e.story.act!==`silence`||e.scene.work>.6:!1,step(t,n,r,i){let a=n.voyager;n.story.act===`start`&&(n.time<1&&D(e,n,`instructions`),!ss(e,n,i)&&(a.since>rl||a.touch.medium!==`air`||a.run)&&(n.story={...n.story,act:`visit`,since:0},D(e,n,`ball`))),ls(e,n,i),us(e,n,i),ds(n,r),ac(e,n),ic(e,n,r,i),a.mode!==`adrift`&&!n.scene.carry&&oc(n),sc(e,n),cc(e,n);let o=a.at;tl(e,n,r,i);let c=n.scene,l=c.left?nl(n):as(n,r);l?.cut?(n.shot=l,delete c.shots):l?n.shot=tr(c,l,i,c.left?k(a.at,o):void 0):(delete n.shot,delete c.shots),s(e,n,c.guide,lc(e,n),i)}}}function al(e){let t=cn(e);t.gone.add(`legs-out`);for(let n=0;n<e.plan.anvils.length;n++)t.angles.set(`ram-${n}`,B.y(46));return t.lulled.add(`sun`).add(`free`).add(`warm`),t}var ol=(e,t)=>un(e,t);function sl(e,t){let n=al(e);if(t.act===`start`)return n;for(let e of t.beats)e!==`departed`&&n.story.beats.add(e);n.story.beats.add(`opens`),n.story.act=`visit`;let r=n.scene,i=e.plan.wings;if(t.latches.includes(`beat`)&&(n.story={...n.story,act:`silence`,since:100},n.ears.get(`beat`).latched=!0,Object.assign(r,{beat:Math.floor(r.beat)+.6,rate:0,work:0,stopped:-100}),n.said.add(`listen`).add(`silence`).add(`cold`),n.lulled.add(`draught`).add(`seam`),i=L(0,1030,-200)),t.latches.includes(`jaws`)){n.story={...n.story,act:`after`,since:1e3},n.story.beats.add(`free`).add(`chose`),n.ears.get(`jaws`).latched=!0,Object.assign(r,{open:850,light:3}),n.angles.set(`ballW`,B.x(-850)).set(`ballE`,B.x(850)).set(`armW`,B.x(-ea(850))).set(`armE`,B.x(ea(850))),n.gone=new Set([`gap`,`beat`,`legs`]),n.lulled.delete(`sun`);for(let e of[`jaws`,`day`,`chose`])n.said.add(e);i=L(-300,1080,-500)}return n.voyager.at=i,cs(n),n}var cl=`iron.wall.tread.plate.rib.under.steel.chestwall.slab.block.city.slot.tile.chest.split.lit.rod.grease.spill.body.lamp.bar.arc.hot.ember.pour.melt.water`.split(`.`);function U(e){let t=cl.indexOf(e);if(t<0)throw Error(`World VI has no matter called "${e}". There are: ${cl.join(`, `)}.`);return t}var W=e=>`vMat == ${U(e)}`,G=`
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
  float late = distance(p, vec3(-600.0, 14.0, 560.0)) / 5000.0 / ${R.toFixed(1)};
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
    o.g = 0.3 * sun * smoothstep(0.0, 0.14, dot(n, uSunDir)) * pow(1.0 - max(dot(v, h), 0.0), 5.0) * a2 / (4.0 * den * den * max(dot(n, v), 0.12));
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
`,ll=`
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
`,ul=`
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
  if (uReflect > 0.5) mid.y = 2.0 * uPlane - mid.y;
  float px = (vMat >= ${U(`lamp`)} ? 2.2 : 0.9) * distance(mid, cameraPosition) / uPxPerRad;
  size = max(size, vec3(px));
  vThin = sqrt(min(1.0, (iSize.x * iSize.y * iSize.z) / (size.x * size.y * size.z)));
  // The box's own axes are along, across, up; the unit box here is x, y, z, turned as its maker turned it.
  l = position * size;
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
  if (iBody.z < 0.5 && vMat == ${U(`split`)}) vMat = ${U(`under`)};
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
`,dl=[[`iron`,[.014,.015,.017],[.07,.073,.078],[12,6,.12],[.35,1,0]],[`wall`,[.012,.013,.015],[.062,.066,.073],[24,15,.3],[.35,1,0]],[`tread`,[.012,.013,.014],[.05,.052,.056],[9,9,.15],[.35,1,0]],[`plate`,[.026,.027,.029],[.14,.144,.15],[14,14,.25],[.55,.6,0]],[`rib`,[.03,.031,.033],[.12,.12,.122],[18,9,.2],[.35,1,0]],[`under`,[.003,.003,.003],[.01,.01,.011],[40,40,.4],[.35,1,0]],[`steel`,[.32,.33,.35],[.6,.61,.63],[60,60,.4],[.9,.5,.3]],[`chestwall`,[.008,.008,.009],[.03,.03,.032],[6,4,.05],[.35,1,0]],[`slab`,[.018,.019,.021],[.085,.088,.094],[46,31,.4],[.3,1.5,0]],[`block`,[.016,.017,.019],[.075,.076,.08],[17,11,.14],[.3,1.2,0]],[`city`,[.016,.017,.019],[.075,.076,.08],[15,12,.12],[.3,1,0]],[`slot`,[.016,.017,.019],[.075,.076,.08],[15,12,.12],[.3,1,0]]],eu=e=>`vec3(${e.map(e=>e.toFixed(4)).join(`, `)})`,tu=`
${x}
${G}
${ll}
${c}
varying vec3 vN;
varying vec2 vUv;
varying float vFoot;
varying float vThin;
#ifdef OUTSIDE
const int vMat = ${U(`tread`)};   // known here, so nothing of the other surfaces is left in the shader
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
const vec3 LO[12] = vec3[12](${dl.map(e=>eu(e[1])).join(`, `)});
const vec3 HI[12] = vec3[12](${dl.map(e=>eu(e[2])).join(`, `)});
const vec3 PLATE[12] = vec3[12](${dl.map(e=>eu(e[3])).join(`, `)});
const vec3 SORT[12] = vec3[12](${dl.map(e=>eu(e[4])).join(`, `)});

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
    vec3 flood = vec3(1.0, 0.56, 0.24) * exp(-pow(bay / 17.0, 2.0)) * (exp(-h / 58.0) * 1.5 + 0.12);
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
  if (vMat >= ${U(`lamp`)}) {
    vec3 c = ${W(`lamp`)} ? vec3(1.0, 0.72, 0.42) * 14.0 * beam : ${W(`bar`)} ? vec3(1.0, 0.86, 0.66) * 11.0 * beam : ${W(`arc`)} ? vec3(0.8, 0.9, 1.0) * 60.0 : ${W(`hot`)} || ${W(`ember`)} ? vec3(1.0, 0.84, 0.62) * 16.0 : vec3(1.0, 0.84, 0.62) * 45.0;
    if (${W(`melt`)}) {
      float d = length(p.xz);
      float n = fbm2(p.xz * 0.045 + uTime * vec2(0.05, 0.03));
      float t = clamp(0.75 * (1.0 - d / 125.0) + (n - 0.5) * 1.8, 0.0, 1.0);
      c = mix(vec3(1.0, 0.22, 0.05), vec3(1.0, 0.74, 0.45), t) * pow(t, 1.8) * 26.0 * mix(0.03 * smoothstep(0.3, 1.0, uWindows), 1.0, uWork) + 0.01;
    }
    if (${W(`hot`)} || ${W(`pour`)}) c *= mix(0.02, 0.55 + 2.4 * smoothstep(0.51, 0.9, fract(uBeat)) + 3.0 * exp(-fract(uBeat) * 12.0), uWork);
    // A billet set up for a light goes out with the lamps.
    if (${W(`ember`)}) c *= uWindows;
    // Scale cools on a billet in flakes.
    if (${W(`hot`)} || ${W(`ember`)}) c *= mix(0.1, 1.0, smoothstep(0.33, 0.47, fbm2(vUv * 1.7 + vRnd * 9.0)));
    gl_FragColor = vec4(sight(c * vThin, p), 1.0);
    return;
  }
  if (${W(`lit`)}) {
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
  if (${W(`body`)}) far = max(length(dFdx(vOwnP)), length(dFdy(vOwnP)));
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
    if (${W(`tread`)}) {
      wet = (1.0 - 0.75 * smoothstep(90.0, 420.0, distance(p, cameraPosition))) * mix(0.3, 1.0, uWindows) * (1.15 * sheltered(p) - 0.15);   // under the tally it is dry, and dark
      albedo = mix(albedo, mix(vec3(0.13, 0.133, 0.138), vec3(0.36, 0.364, 0.37), clamp((t - 0.35) / 0.6, 0.0, 1.0)), wet);
    }
    albedo = mix(albedo, vec3(0.004), seam * 0.75);
    albedo = mix(albedo, vec3(0.06, 0.036, 0.025), 0.16 * smoothstep(0.56, 0.75, noise2(uv * 0.21 + 9.0)) * (${W(`steel`)} ? 0.2 : 1.0));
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
      if (!(${W(`tread`)})) {
        if (vMat >= ${U(`city`)}) albedo *= 1.0 + 1.2 * near;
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
    if (vMat >= ${U(`city`)} && abs(vN.y) < 0.4) {
      float busy = 0.05 + 0.95 * awake(p);
      bool slot = ${W(`slot`)};
      vec3 win = slot ? windows(uv, vec2(4.0, 6.0), vRnd, busy * 0.55) : windows(uv, vec2(5.0, 6.0), vRnd, busy * 0.3);
      glow = mix(vec3(1.0, 0.52, 0.2), vec3(1.0, 0.8, 0.56), win.z) * win.x * (slot ? 7.0 : 5.0) * beam;
      albedo = mix(albedo, vec3(0.005), win.y);
    }
  } else if (${W(`tile`)}) {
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
  } else if (${W(`rod`)}) {
    // Bright steel, stained by heat along its length: clean, then straw, then blue, then burnt.
    float t = vHeat + (grain(uv * vec2(0.6, 0.02), far * 0.6) - 0.5) * 0.3;
    albedo = mix(vec3(0.52, 0.53, 0.55), vec3(0.33, 0.28, 0.21), smoothstep(0.05, 0.3, t));
    albedo = mix(albedo, vec3(0.1, 0.108, 0.135), smoothstep(0.35, 0.6, t));
    albedo = mix(albedo, vec3(0.035, 0.033, 0.034), smoothstep(0.7, 0.95, t));
    rough = mix(0.24, 0.5, clamp(t, 0.0, 1.0));
    metal = 0.95;
  } else if (${W(`grease`)}) {
    if (grain(uv * vec2(0.42, 0.035), 0.0) < 0.46) discard;
    albedo = vec3(0.006, 0.0055, 0.005);
    rough = 0.42;
  } else if (${W(`spill`)}) {
    float a = noise2(p.xz * 1.1 + 3.0) - 0.5;
    float b = noise2(p.xz * 2.3 + 8.0) - 0.5;
    float crack = (1.0 - smoothstep(0.0, 0.05, min(abs(a), abs(b) * 1.4))) * smoothstep(0.45, 0.65, noise2(p.xz * 0.45));
    albedo = mix(vec3(0.012, 0.011, 0.011), vec3(0.045, 0.042, 0.04), noise2(p.xz * 1.9));
    glow = vec3(1.0, 0.72, 0.46) * crack * 5.0 * uWork;
#ifdef BODY
  } else if (${W(`body`)}) {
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
    if (${W(`split`)}) glow = vec3(1.0, 0.9, 0.74) * mix(0.75, 0.12, smoothstep(0.36, 0.64, noise2(vOwnP.xy * 6.0 + vRnd * 40.0))) * uWindows;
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
  float fres = pow(1.0 - max(dot(n, v), 0.0), 5.0);
  vec3 r = reflect(-v, n);
  float ru = dot(r, uSunWay) * 0.5 + 0.5;
  vec3 back = mix(uGround, mix(uAmb, uSkyLit, ru * ru * ru), smoothstep(-0.2, 0.4, r.y)) * open;
  back += vec3(0.115, 0.081, 0.058) * (0.68 - 0.26 * r.y) * uWindows * open;
  vec3 col = albedo * (1.0 - metal) * o.e + f0 * o.s + o.g + (f0 + (max(vec3(1.0 - rough), f0) - f0) * fres) * back;
  if (wet > 0.0 && uReflect < 0.5 && uFloorOn > 0.0 && abs(p.y - uWetY) < 0.3 && vN.y > 0.9) col = mix(col, wetFloor(col, p, v, 0.0), wet * uFloorOn);
  gl_FragColor = vec4(sight(col + glow, p), 1.0);
#endif
}
`;function nu(e,t,n){return new A({defines:{[n]:1},uniforms:{...e,...t},vertexShader:ul,fragmentShader:`void main() { gl_FragColor = vec4(1.0); }`,side:2})}function K(e,t,n,r=0){return new A({defines:n===`DISTRICT`?{PART:1,DISTRICT:1}:n===`OUTSIDE`?{MESHED:1,OUTSIDE:1}:{[n]:1},uniforms:{...e,...t},vertexShader:ul,fragmentShader:tu,side:r})}function ru(e,t){return new A({defines:{BODY:1,THROWN:1},uniforms:{...e,...t},vertexShader:ul.replace(`void main() {`,`flat varying float vFloor;
void main() {
  vFloor = iFoot + 0.03;`),fragmentShader:`${x}
uniform mat4 projectionMatrix;
flat varying float vFloor;
varying vec3 vP;
void main() {
  vec3 d = vP - cameraPosition;
  vec3 at = cameraPosition + d * (vFloor - cameraPosition.y) / d.y;
  vec4 c = projectionMatrix * viewMatrix * vec4(at, 1.0);
  gl_FragDepth = uReversed > 0.5 ? c.z / c.w : c.z / c.w * 0.5 + 0.5;
  gl_FragColor = vec4(mix(vec3(1.0), vec3(0.2, 0.23, 0.28), shadowVis(at)), 1.0);
}`,side:2,transparent:!0,blending:5,blendSrc:208,blendDst:200,depthFunc:2})}var iu=3300,au=`/cyberworlds/helios/`,ou=class e{info;bin;constructor(e,t){this.info=e,this.bin=t}static async load(){let t=async e=>{let t=await fetch(au+e);if(!t.ok)throw Error(`World VI is missing ${e}: ${t.status}`);return t},[n,r]=await Promise.all([t(`world.json`).then(e=>e.json()),t(`world.bin`).then(e=>e.arrayBuffer())]);if(r.byteLength!==n.bytes)throw Error(`World VI: world.json and world.bin come from different exports.`);return n.mats.forEach((e,t)=>{if(U(e)!==t)throw Error(`World VI: world.json lists its matter in another order than matter.ts. Export it again.`)}),new e(n,r)}floats=([e,t])=>new Float32Array(this.bin,e,t);bytes=([e,t])=>new Uint8Array(this.bin,e,t);boxes(e){return this.info.sets.filter(t=>t.set===e).map(e=>{let t=lu(this.floats(e.at),this.floats(e.size),new Int16Array(this.bin,e.quat[0],e.quat[1]),this.bytes(e.info));return t.boundingSphere=su(e.ball),{geometry:t,falls:e.falls}})}meshes(e){let t=this.info.meshes.filter(t=>t.set===e).map(e=>{let t=new T;return t.setAttribute(`position`,new F(this.floats(e.at),3)),t.setAttribute(`normal`,new F(new Int8Array(this.bin,e.normal[0],e.normal[1]),3,!0)),t.setAttribute(`uv`,new F(this.floats(e.uv),2)),t.setAttribute(`aInfo`,new F(this.bytes(e.info),2)),t.setIndex(new F(new Uint32Array(this.bin,e.index[0],e.index[1]),1)),t.boundingSphere=su(e.ball),t}),n=this.info.rings.filter(t=>t.set===e);return n.length?[...t,...this.lathe(n,!1)]:t}outside(){return this.lathe(this.info.rings.filter(e=>e.set===`bowl`),!0)}lathe(e,t){let n=e[0].a1-e[0].a0>6?4:1;return Array.from({length:n},(r,i)=>{let a=[],o=[],s=[],c=[],l=[];for(let r of e){let e=Math.ceil(r.n/4/n),u=U(r.mat),d=r.a0+(r.a1-r.a0)*i/n,f=(r.a1-r.a0)/n;for(let n=0;n+1<r.prof.length;n++){let[i,p]=r.prof[n],[m,h]=r.prof[n+1];if(Math.min(i,m)>=iu!==t)continue;let g=Math.hypot(m-i,h-p),_=-(h-p)/g,v=(m-i)/g,y=a.length/3;for(let t=0;t<=e;t++){let n=d+f*t/e,[r,b]=[Math.sin(n),-Math.cos(n)];if(a.push(i*r,p,i*b,m*r,h,m*b),o.push(_*r,v,_*b,_*r,v,_*b),s.push(n*Math.max(i,m),0,n*Math.max(i,m),g),c.push(u,127,u,127),t<e){let e=y+t*2;l.push(e,e+2,e+3,e,e+3,e+1)}}}}let u=new T;return u.setAttribute(`position`,new F(new Float32Array(a),3)),u.setAttribute(`normal`,new F(new Float32Array(o),3)),u.setAttribute(`uv`,new F(new Float32Array(s),2)),u.setAttribute(`aInfo`,new F(new Uint8Array(c),2)),u.setIndex(l),u.computeBoundingSphere(),u})}},su=([e,t,n,r])=>new nt(new I(e,t,n),r),cu=new _(1,1,1);function lu(e,t,n,r){let i=new ce;return i.setAttribute(`position`,cu.getAttribute(`position`)),i.setAttribute(`normal`,cu.getAttribute(`normal`)),i.setIndex(cu.index),i.setAttribute(`iAt`,new P(e,3)),i.setAttribute(`iSize`,new P(t,3)),i.setAttribute(`iQuat`,new P(n,4,n instanceof Int16Array)),i.setAttribute(`aInfo`,new P(r,2)),i.instanceCount=e.length/3,i}function uu(e,t,n,r){let i=new GainNode(e,{gain:1});i.connect(t);let a=td(e,i,n),o=r.beat*R;return{ready:a.ready,frame:t=>{let{beat:n,work:s}=r,c=n*R;c>o&&a(o,c-o,e.currentTime+.05,t),o=c,i.gain.setTargetAtTime(Math.max(0,s),e.currentTime,.4)},stop:()=>i.disconnect()}}var du=24081,ed=(e,t,n)=>Math.min(n,Math.max(t,e));function td(e,t,n){let r=se(e,t,du),i,a=rn(e,`coast/hammer.mp3`).then(e=>{i=e}).catch(e=>console.warn(e)),o=on(r),s=new BiquadFilterNode(e,{type:`lowpass`,frequency:110,Q:.3});o.connect(s).connect(new GainNode(e,{gain:.1})).connect(t),o.start();let{hammers:c,files:l}=n,u=Array.from({length:c.n},(e,t)=>new I(...c.along).multiplyScalar(t*c.step).add(new I(...c.at))),d=u[u.length>>1],[f,p,m]=[new I,new I,new I],h=e=>(m.subVectors(e,f),ed(m.dot(p)/Math.max(m.length(),1)*.8,-.8,.8)),g=e=>{if(e.arc)return Math.hypot(Math.hypot(f.x,f.z)-e.arc,f.y-e.p0[1]);let[t,n]=[new I(...e.p0),new I(...e.p1)],r=ed(m.subVectors(f,t).dot(n.clone().sub(t))/t.distanceToSquared(n),0,1);return t.lerp(n,r).distanceTo(f)};return Object.assign((e,n,a,o)=>{o.updateMatrixWorld(),f.setFromMatrixPosition(o.matrixWorld),p.setFromMatrixColumn(o.matrixWorld,0);for(let o=Math.ceil(e/R);o*R<e+n;o++){let n=a+o*R-e;if(n<0)continue;let s=d.distanceTo(f);i&&sn(t,i,n,.31*Math.min(1,(900/Math.max(s,1))**.5),h(d),ed(5200*Math.exp(-s/2200),1100,4200));let c=u.reduce((e,t)=>e.distanceToSquared(f)<t.distanceToSquared(f)?e:t),p=c.distanceTo(f);p<500&&(i&&sn(t,i,n,.23*Math.min(1,50/p),h(c),4800),nd(r,t,n+.12*R,.1*Math.min(1,60/p),h(c)));let m=l.reduce((e,t)=>Math.min(e,g(t)),1e9);m<200&&rd(r,t,n,.22*Math.min(1,14/m),o)}},{ready:a})}function nd(e,t,n,r,i){let{ctx:a}=e,o=new BiquadFilterNode(a,{type:`bandpass`,frequency:1300,Q:.4}),s=new GainNode(a,{gain:0});s.gain.setValueAtTime(0,n),s.gain.linearRampToValueAtTime(r,n+.12),s.gain.setTargetAtTime(0,n+.25,.12);let c=et(e,i),l=on(e);l.connect(o).connect(s).connect(c).connect(t),l.start(n,1.7),ct(e,[l],[o,s,c],n+1)}function rd(e,t,n,r,i){let{ctx:a}=e;for(let o=0;o<9;o++){let s=(o*.618+(i&63)*.37)%1,c=n+.004+.075*s,l=new BiquadFilterNode(a,{type:`bandpass`,frequency:190+420*(s*7%1),Q:1.6}),u=new GainNode(a,{gain:0});u.gain.setValueAtTime(0,c),u.gain.linearRampToValueAtTime(r*(.5+s),c+.003),u.gain.setTargetAtTime(0,c+.003,.03);let d=et(e,s*1.4-.7),f=on(e);f.connect(l).connect(u).connect(d).connect(t),f.start(c,s*4),ct(e,[f],[l,u,d],c+.3)}}var id=class e{parts;constructor(e){this.parts=e}static async load(t){let n=new l;return new e(new Map(await Promise.all(t.map(async e=>[e,od((await n.loadAsync(`${au}kit/${e}.glb`)).scene,ad.has(e))]))))}part(e){let t=this.parts.get(e);if(!t)throw Error(`World VI's kit was not asked to load "${e}".`);return t}outline(e,t){let n=this.part(e).toNonIndexed(),r=n.getAttribute(`position`),i=n.getAttribute(`aInfo`),a=new Map,o=e=>{let t=e;for(;a.get(t)!==t;)t=a.get(t);return a.set(e,t),t},s=e=>`${i.getX(e)}|${r.getX(e).toFixed(1)}|${r.getY(e).toFixed(1)}|${r.getZ(e).toFixed(1)}`,c=Array.from({length:r.count},(e,t)=>s(t));for(let e of c)a.set(e,e);for(let e=0;e<r.count;e+=3)for(let t of[1,2])a.set(o(c[e+t]),o(c[e]));let l=new Map;c.forEach((e,t)=>{let n=o(e),i=l.get(n)??[1/0,1/0,1/0,-1/0,-1/0,-1/0];[r.getX(t),r.getY(t),r.getZ(t)].forEach((e,t)=>{i[t]=Math.min(i[t],e),i[t+3]=Math.max(i[t+3],e)}),l.set(n,i)});let u=[],[d,f,p]=[U(`block`),U(`city`),U(`lit`)];for(let e=0;e<r.count;e+=3){let n=l.get(o(c[e])),r=[n[3]-n[0],n[4]-n[1],n[5]-n[2]].sort((e,t)=>e-t)[1];i.getX(e)<p&&r>=t&&u.push(e,e+1,e+2)}let m=n.clone();for(let[e,t]of Object.entries(n.attributes)){let n=t,r=new n.array.constructor(u.length*t.itemSize);if(u.forEach((e,i)=>{for(let a=0;a<t.itemSize;a++)r[i*t.itemSize+a]=n.array[e*t.itemSize+a]}),e===`aInfo`)for(let e=0;e<r.length;e+=2)r[e]===d&&(r[e]=f);m.setAttribute(e,new F(r,t.itemSize,n.normalized))}return m}},ad=new Set([`kerb`]);function od(e,t){e.updateMatrixWorld(!0);let n=[];e.traverse(e=>{if(!(e instanceof E))return;let r=e.geometry.clone().applyMatrix4(e.matrixWorld),i=e.material.name,a=U(t&&i===`iron`?`tread`:i),o=r.getAttribute(`_rnd`),s=new Uint8Array(r.getAttribute(`position`).count*2).map((e,t)=>t%2?o?o.getX(t>>1)*255.99:128:a);r.setAttribute(`aInfo`,new F(s,2)),o&&r.deleteAttribute(`_rnd`),n.push(r)});let r=nn(n);return r.computeBoundingSphere(),r}function sd(e){return e.uReflect.value>0?e.uPlane.value?`floor`:`water`:`eye`}function q(e,t,...n){let[r,i]=[e.onBeforeRender,e.onAfterRender],a=e.geometry.drawRange;return e.onBeforeRender=(...i)=>{r.apply(e,i),n.includes(sd(t))&&(a.count=-1)},e.onAfterRender=(...t)=>{i.apply(e,t),a.count=1/0},e}var cd={iAt:3,iSize:3,iQuat:4,iOwn:1},ld=e=>Math.min(-1,Math.max(0,e)/10-999),J=class{mesh;buffer;stride;count=0;constructor(e,t,n,r=cd,i){this.stride=Object.values(r).reduce((e,t)=>e+t,0),this.buffer=new dt(new Float32Array(Math.max(1,n)*this.stride),this.stride);let a=new ce;a.index=e.index;for(let[t,n]of Object.entries(e.attributes))a.setAttribute(t,n);let o=0;for(let[e,t]of Object.entries(r))a.setAttribute(e,new lt(this.buffer,t,o)),o+=t;a.instanceCount=0,this.mesh=new E(a,t),this.mesh.frustumCulled=!1,this.mesh.visible=!1,i&&(this.mesh.customDepthMaterial=i)}clear(){this.count=0}add(...e){(this.count+1)*this.stride>this.buffer.array.length||this.buffer.array.set(e,this.count++*this.stride)}copy(e){(this.count+1)*this.stride<=this.buffer.array.length&&this.buffer.array.set(e,this.count++*this.stride)}send(){this.buffer.clearUpdateRanges(),this.buffer.addUpdateRange(0,this.count*this.stride),this.buffer.needsUpdate=!0,this.mesh.geometry.instanceCount=this.count,this.mesh.visible=this.count>0}},ud=class{eye=new I;lens=1;straight=new re;mirrored=new re;ball=new nt;m=new b;under=new re;flip=new b;look(e,t){e.updateMatrixWorld(),e.getWorldPosition(this.eye),this.lens=Math.min(1,1.9/e.projectionMatrix.elements[5]),this.m.multiplyMatrices(e.projectionMatrix,e.matrixWorldInverse),this.straight.setFromProjectionMatrix(this.m,e.coordinateSystem,e.reversedDepth),this.mirrored.setFromProjectionMatrix(this.flip.makeScale(1,-1,1).premultiply(this.m),e.coordinateSystem,e.reversedDepth),this.under.setFromProjectionMatrix(this.flip.makeScale(1,-1,1).setPosition(0,2*(t??0),0).premultiply(this.m),e.coordinateSystem,e.reversedDepth)}far(e,t,n){return Math.hypot(e-this.eye.x,t-this.eye.y,n-this.eye.z)*this.lens}direct(e,t,n,r){return this.ball.center.set(e,t,n),this.ball.radius=r,this.straight.intersectsSphere(this.ball)}sees(e,t,n,r){return this.direct(e,t,n,r)||this.mirrored.intersectsSphere(this.ball)||this.under.intersectsSphere(this.ball)}},dd=170,ef=620,tf=1150,nf=class{static files=e=>e.flatMap(e=>[e,`${e}_far`]);sets;rows;kind;reach;constructor(e,t,n,r,i,a,o){let{houses:s}=t.info,c=t.floats(s.at),l=t.floats(s.scale),u=t.floats(s.yaw);this.rows=Array.from({length:s.n},(e,t)=>new Float32Array([c[t*3],c[t*3+1],c[t*3+2],l[t*3],l[t*3+1],l[t*3+2],0,Math.sin(u[t]/2),0,Math.cos(u[t]/2),t*.618%1])),this.kind=t.bytes(s.kind),this.reach=s.kinds.map(e=>n.part(e).boundingSphere.center.length()+n.part(e).boundingSphere.radius),this.sets=s.kinds.map((t,c)=>{let l=this.kind.reduce((e,t)=>e+ +(t===c),0),u=n.outline(`${t}_far`,18);u.computeBoundingBox();let d=u.boundingBox,f=d.getSize(new I),p=d.getCenter(new I),m=new _(f.x,f.y,f.z).translate(p.x,p.y,p.z);m.setAttribute(`aInfo`,new F(new Uint8Array(48).map((e,t)=>t%2?128:U(`city`)),2));let h=m.getAttribute(`uv`);for(let e=0;e<h.count;e++)h.setXY(e,h.getX(e)*(e<8?f.z:f.x),h.getY(e)*f.y);let g={full:new J(n.part(t),i,160),plain:new J(n.part(`${t}_far`),i,1200),outline:new J(n.outline(`${t}_far`,2.4),i,1600),bulk:new J(m,a,l)};e.add(g.full.mesh,g.plain.mesh,g.outline.mesh,g.bulk.mesh);for(let[e,n]of Object.entries(g))n.mesh.name=`${t} ${e}`;g.full.mesh.renderOrder=ld(30),g.plain.mesh.renderOrder=ld(dd),g.outline.mesh.renderOrder=ld(ef),g.bulk.mesh.renderOrder=ld(tf);for(let e of Object.values(g))q(e.mesh,r,`water`,`floor`);let v=new J(m,a,l,cd,o);for(let e=0;e<s.n;e++)this.kind[e]===c&&v.copy(this.rows[e]);return v.send(),v.mesh.layers.enable(1),v.mesh.onBeforeRender=(e,t,n)=>{let i=n.type===`OrthographicCamera`||sd(r)===`water`;v.mesh.geometry.drawRange.count=i?1/0:-1},e.add(v.mesh),g})}cull(e){for(let e of this.sets)for(let t of Object.values(e))t.clear();for(let t=0;t<this.kind.length;t++){let n=this.rows[t],r=n[0],i=n[1],a=n[2],o=this.reach[this.kind[t]]*1.3;if(!e.direct(r,i,a,o))continue;let s=e.far(r,i,a),c=this.sets[this.kind[t]];(s<dd?c.full:s<ef?c.plain:s<tf?c.outline:c.bulk).copy(n)}for(let e of this.sets)for(let t of Object.values(e))t.send()}},rf={transparent:!0,blending:2,depthWrite:!1},af=`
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
`,of=`
${x}
${G}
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
`,sf=`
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
`,cf=`
${x}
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
  float white = (1.0 - smoothstep(0.1, 0.75, a)) * cloud;
  float soft = 1.0 - smoothstep(0.7, 0.92, a);
  gl_FragColor = vec4(vec3(1.0, 0.96, 0.9) * (disc * uSunShow + white * uWhite) * soft, 1.0);
}
`,lf=`
${x}
${G}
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
`,uf=`
${x}
${G}
${ll}
varying vec3 vCol;
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(c, c);
  if (r2 > 1.0) discard;
  // Only what the air lets through; the air's own light is already behind it.
  vec3 through = sight(vec3(1.0), vP) - sight(vec3(0.0), vP);
  gl_FragColor = vec4(vCol * exp(-r2 * 2.6) * (1.0 - r2 * r2) * through, 1.0);
}
`,df=`
${x}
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
`,ep=`
${x}
varying float vSun;
${G}
${ll}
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
`,Y=(e,t)=>(e.frustumCulled=!1,e.renderOrder=t,e),tp=(e,t)=>Y(new E(new ae(1,1),new A({uniforms:{...e,...t},vertexShader:af,fragmentShader:of,side:2,...rf})),20),np=(e,t)=>Y(new E(new ae(1,1),new A({uniforms:{...e,...t},vertexShader:sf,fragmentShader:cf,side:2,...rf})),10);function rp(e,t,n,r){let i=new T;return i.setAttribute(`position`,new F(n,3)),i.setAttribute(`aLook`,new F(r,2)),Y(new S(i,new A({uniforms:{...e,...t},vertexShader:lf,fragmentShader:uf,...rf})),30)}var ip=`
${x}
${G}
uniform float uReflect;
uniform float uPlane;
uniform float uPxPerRad;
attribute vec4 aSpark;     // its bearing, how fast it goes out and up, and its number
varying vec3 vCol;
varying vec3 vP;
varying vec3 vMirror;
void main() {
  // Scale flies off a billet as the ram lands, skips once on the deck and goes out.
  float t = fract(uBeat) * ${R.toFixed(1)};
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
`,ap=260;function op(e,t,{at:n,along:r,n:i,step:a}){let o=new T,s=[],c=[];for(let e=0;e<i*ap;e++){let t=e*.61803%1,i=(e*.7548%1)**2;s.push(...n.map((t,n)=>t+r[n]*a*Math.floor(e/ap))),c.push(t*6.2832,14+60*i,3+24*(e*.5698%1),t)}return o.setAttribute(`position`,new F(new Float32Array(s),3)),o.setAttribute(`aSpark`,new F(new Float32Array(c),4)),Y(new S(o,new A({uniforms:{...e,...t},vertexShader:ip,fragmentShader:uf,...rf})),31)}var sp=230;function cp(e,t,{at:n,along:r,right:i,n:a,step:o}){let s=new ce;return s.setAttribute(`position`,new F(new Float32Array([-230,0,50,sp,0,50,sp,0,sp,-230,0,sp]),3)),s.setIndex([0,1,2,0,2,3]),s.instanceCount=a,Y(new E(s,new A({uniforms:{...e,...t,uAt:{value:n},uAlong:{value:r},uRight:{value:i}},vertexShader:`
uniform vec3 uAt, uAlong, uRight;
varying vec3 vP;
varying vec3 vMirror;
flat varying vec3 vFrom;
void main() {
  vFrom = uAt + uAlong * ${o.toFixed(1)} * float(gl_InstanceID);
  vP = vMirror = vec3(0.0, 0.7, 0.0) + vec3(vFrom.x, 0.0, vFrom.z) + uAlong * position.x + uRight * position.z;
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
}`,fragmentShader:`
${x}
${G}
${ll}
flat varying vec3 vFrom;
float swell(vec2 q) { return noise2(q * 0.16 + uTime * 0.21) * 1.6 + noise2(q.yx * 0.55 - uTime * 0.4) * 0.55 + noise2(q * 1.7 + uTime * 0.9) * 0.16; }
void main() {
  if (uReflect > 0.5 || uWork <= 0.0) discard;
  vec2 out_ = vP.xz - vFrom.xz;
  float d = length(out_);
  float f = fract(uBeat - d / 330.0);
  float wave = exp(-f * 6.0) * smoothstep(0.0, 0.05, f) * (1.0 - smoothstep(${(sp*.45).toFixed(1)}, ${sp.toFixed(1)}, d));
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
  float fres = 0.12 + 0.88 * pow(1.0 - max(v.y, 0.0), 3.0);
  vec3 col = vec3(1.0, 0.86, 0.68) * wave * lit * fres;
  gl_FragColor = vec4(sight(col, vP) - sight(vec3(0.0), vP), 1.0);
}`,side:2,...rf})),29)}function lp(e,t,{at:n,along:r,n:i,step:a}){let o=Array.from({length:2*i},(e,t)=>n.map((e,n)=>e+r[n]*a*(t>>1)+(n===1?5+t%2*16:0)));return rp(e,t,new Float32Array(o.flat()),new Float32Array(o.flatMap((e,t)=>t%2?[95,3]:[13,2])))}function up(e,t){let n=new ae(2,2),r=new ce;r.index=n.index,r.setAttribute(`position`,n.getAttribute(`position`)),r.instanceCount=8;let i=new E(r,new A({uniforms:{...e,...t},vertexShader:`
${x}
${G}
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
}`,...rf,depthTest:!1}));return o(Y(i,40))}function dp(e,t,n){let r=new ae(1,1),i=new ce;i.index=r.index,i.setAttribute(`position`,r.getAttribute(`position`)),i.setAttribute(`iAt`,new P(new Float32Array(n.flatMap(e=>[...e.at,e.k])),4)),i.setAttribute(`iLook`,new P(new Float32Array(n.flatMap(e=>[e.w,e.h,e.warm])),3)),i.instanceCount=n.length;let a=new A({uniforms:{...e,...t},vertexShader:df,fragmentShader:ep,side:2,transparent:!0,blending:5,blendSrc:201,blendDst:205,depthWrite:!1});return Y(new E(i,a),25)}var em=[`turn`,`stand`,`cup`,`strike`,`haul`,`bow`,`sit`,`lean`,`open`,`step`,`shove`,`prop`],tm=[[``,24],[`_far`,240],[`_dot`,2600]],nm=em.flatMap(e=>tm.map(([t])=>`person_${e}${t}`)),rm={iAt:3,iQuat:4,iBody:4,iWarm:4,iFoot:1},im=1.62,am=.34,om=Math.PI/180,X=im*Math.sin(60*om),sm={haul:{tip:25,on:-.8,sink:.25},shove:{tip:-19,on:.8,sink:.2},strike:{tip:-26,on:.3,sink:.1},step:{tip:-9,on:.3,sink:.12},cup:{tip:8,on:0,sink:.16},stand:{tip:7,on:0,sink:.16}},cm=new I(0,0,1),lm=110,um=e=>e.arc>0&&e.p1>6.28,dm=(e,t)=>(e%t+t)%t,eh=e=>Math.min(1,Math.max(0,e));function th(e,t){let n=eh((e-.2)/.8);return t?n*n*(3-2*n):n**2.7}function nh(e){let t=Math.floor(e/2),n=(60-(e-t*2)*60)*om;return{gone:t*2*X+X-im*Math.sin(n),up:am+im*Math.cos(n),turn:-e*60*om}}var rh=class{info;bodies=new Map;thrown=[];loads;shade;here;constructor(e,t,n,r,i){this.info=i;let a=K(n,r,`BODY`),o=ru(n,r),s=i.files.reduce((e,t)=>e+(um(t)?lm:ah(t)),0)+60;for(let r of em){let c=r===`turn`?s:i.people.filter(e=>e.pose===r||r===`open`&&e.pose===`mark`).length+1,l=tm.map(([e])=>new J(t.part(`person_${r}${e}`),a,c,rm));this.bodies.set(r,l),l.forEach((e,t)=>e.mesh.renderOrder=ld(t?tm[t-1][1]:5)),l.forEach((e,t)=>q(e.mesh,n,`water`,...t===2?[`floor`]:[])),e.add(...l.map(e=>e.mesh));for(let t of l.slice(0,2)){let n=new E(t.mesh.geometry,o);n.frustumCulled=!1,n.renderOrder=6,n.visible=!1,this.thrown.push(n),e.add(n)}}let c=new _(1.8,.8,.9),l=c.getAttribute(`position`).count;c.setAttribute(`aInfo`,new F(new Uint8Array(l*2).map((e,t)=>t%2?128:U(`hot`)),2)),this.loads=new J(c,K(n,r,`PART`),400,cd),this.shade=new J(new ne(1,20).rotateX(-Math.PI/2),sh(n,r),900,{iAt:3,iSize:1}),this.shade.mesh.renderOrder=5,e.add(q(this.loads.mesh,n,`water`),q(this.shade.mesh,n,`water`,`floor`));let u=new I(0,1,0);this.here=i.people.map((e,t)=>{let n=new w().setFromAxisAngle(u,e.yaw);return e.up&&n.premultiply(new w().setFromUnitVectors(u,new I(...e.up))),{pose:e.pose,set:e.set,at:new I(...e.at),q:n,yaw:e.yaw,k:e.k,tile:+!!e.tile,own:t*.618%1,late:e.late,i:t}})}update(e,t,n,r,i){let[a,o,s]=[new I,new w,new w],c=[...[...this.bodies.values()].flat(),this.loads,this.shade];for(let e of c)e.clear();for(let t of this.info.files)i(t.set)&&this.walk(t,e,r);for(let c of this.here){if(!i(c.set))continue;let{x:l,y:u,z:d}=c.at;if(c.pose===`mark`&&n)this.put(`open`,r,l,u,d,0,c.q,c.k,0,1,c.own);else if(c.pose===`mark`){let t=Math.floor(e)+c.i,n=e=>e%2?1:-1,i=9*om*(n(t)+(n(t+1)-n(t))*th(eh(e-Math.floor(e)),!0)),a=Math.sign(i)||1,o=-a*60*om+i,s=-a*X-im*Math.sin(o);this.put(`turn`,r,l+Math.cos(c.yaw)*s*c.k,u,d-Math.sin(c.yaw)*s*c.k,(am+im*Math.cos(o))*c.k,c.q,c.k,i,1,c.own)}else{let n=sm[c.pose];if(!n||t<.5)this.put(c.pose,r,l,u,d,0,c.q,c.k,0,c.tile,c.own);else{let t=e-c.late-.03*c.own,i=(sr(t)-.32*or(t))*(.8+.4*c.own);a.set(n.on*i*c.k,-n.sink*i*c.k,0).applyQuaternion(c.q),this.put(c.pose,r,l+a.x,u+a.y,d+a.z,0,o.copy(c.q).multiply(s.setFromAxisAngle(cm,n.tip*om*i)),c.k,0,c.tile,c.own)}}}for(let e of c)e.send();for(let e of this.thrown)e.visible=n&&e.geometry.instanceCount>0}walk(e,t,n){let r=ah(e),i=Math.floor(t),a=t-i,o=r*e.spacing,s=0,c=r;if(um(e)){let{x:t,y:r,z:a}=n.eye;if(Math.hypot(Math.hypot(t,a)-e.arc,r-e.p0[1])>lm/2*e.spacing)return;let o=(Math.atan2(t,-a)-Math.atan2(e.p0[0],-e.p0[2]))*e.arc;s=Math.round((o-i*X)/e.spacing)-lm/2,c=s+lm}let l=oh(e),u=new w,d=new I(0,1,0),f=[0,0,0,0],p=(t,n)=>{let r=eh((a-.35)/.65),s=(t+r*r*(3-2*r))*e.spacing+i*X+a*X;l((s%o+o)%o,n),n.y+=3.42+1.3*r*(1-r)*4*.45},m={x:0,y:0,z:0,yaw:0},h={x:0,y:0,z:0,yaw:0};for(let t=s;t<c;t++){let s=dm(t,r);if(e.skip&&s%e.skip[0]>=e.skip[1])continue;let c=(s+i)%2,g=nh(i+s%2+th(a,c===0));l(((s*e.spacing+g.gone-s%2*X)%o+o)%o,m);let _=(s*.618+e.p0[0])%1,v=1+(_-.5)*.1;if(!n.sees(m.x,m.y+2,m.z,4))continue;let y=e.load?((s-i)%e.load+e.load)%e.load:-1;f[3]=0,(y===0||y===1)&&(p(s-y,h),[f[0],f[1],f[2]]=[h.x,h.y,h.z],f[3]=1,y===0&&this.loads.add(h.x,h.y,h.z,1,1,1,0,Math.sin(h.yaw/2),0,Math.cos(h.yaw/2),_)),this.put(`turn`,n,m.x,m.y,m.z,(g.up-.07*Math.exp(-a*9)*(c===0))*v,u.setFromAxisAngle(d,m.yaw),v,g.turn,1,Math.abs(_),f)}}put(e,t,n,r,i,a,o,s,c,l,u,d=ih){let f=t.far(n,r,i),p=tm.findIndex(([,e])=>f<e);p<0||!t.sees(n,r+2,i,4)||(this.bodies.get(e)[p].add(n,r+a,i,o.x,o.y,o.z,o.w,s,c,l,u,d[0],d[1],d[2],d[3],r),f<260&&o.x===0&&o.z===0&&this.shade.add(n,r+.05,i,2.7*s))}},ih=[0,0,0,0];function ah(e){let t=e.arc?e.arc*e.p1:Math.hypot(...e.p1.map((t,n)=>t-e.p0[n]));return 2*Math.floor(t/e.spacing/2)}function oh(e){let[t,n,r]=e.p0;if(e.arc){let i=Math.atan2(t,-r);return(t,r)=>{let a=i+t/e.arc;r.x=e.arc*Math.sin(a),r.y=n,r.z=-e.arc*Math.cos(a),r.yaw=-a}}let[i,,a]=e.p1,o=Math.hypot(i-t,a-r),[s,c]=[(i-t)/o,(a-r)/o];return(e,i)=>{i.x=t+s*e,i.y=n,i.z=r+c*e,i.yaw=Math.atan2(-c,s)}}function sh(e,t){return new A({uniforms:{...e,...t},transparent:!0,depthWrite:!1,blending:5,blendSrc:208,blendDst:200,polygonOffset:!0,polygonOffsetFactor:-2,polygonOffsetUnits:-2,vertexShader:`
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
}`})}var Z=new I(0,820,0),ch={landing:2600,skin:500,tally:1500,rim:1600,rest:700,beat:2600,hammers:9e3},lh=[.25,.5,1,2,4,8,16],uh=new Set([`hammers`,`rest`,`rim`]),dh=1150,eg=1.7,tg=46,ng=new te(1,1,1),rg=(e,t,n)=>Math.min(n,Math.max(t,e)),ig=e=>(e.layers.enable(1),e),Q=(e,t,n)=>{let r=Math.min(1,Math.max(0,(n-e)/(t-e)));return r*r*(3-2*r)};function $(e,t,n,r=!1){let i=new _(...t).translate(...n).toNonIndexed();if(r){let[e,t,n]=[i.getAttribute(`position`),i.getAttribute(`normal`),i.getAttribute(`uv`)];for(let r=0;r<n.count;r++)n.setXY(r,Math.abs(t.getX(r))>.5?e.getZ(r):e.getX(r),Math.abs(t.getY(r))>.5?e.getZ(r):e.getY(r))}else i.deleteAttribute(`uv`);return i.setAttribute(`aInfo`,new F(new Uint8Array(i.getAttribute(`position`).count*2).map((t,n)=>n%2?128:U(e)),2)),i}function ag(){return nn([...[-1,1].map(e=>$(`iron`,[6.4,.7,.5],[0,.35,e],!0)),...[-1.9,1.9].map(e=>$(`rib`,[.6,.4,2.8],[e,.85,0],!0)),$(`hot`,[4.8,1.4,1.5],[0,1.75,0],!0)])}function og(e){return nn(e?[$(`iron`,[17,2.5,5.5],[0,1.25,0]),$(`hot`,[13,2.6,3.2],[0,3.5,0])]:[$(`city`,[17,6.5,5.5],[0,3.25,0]),$(`lamp`,[14,.7,5.8],[0,4.6,0])])}var sg=class e{shape;shared;forge;voyager;ties;scenery;pupil=1;moving=new Map;gaze=new ud;scores=new Float32Array(8);direction=new I;placed=new Map;sizes=new Map;city;crowd;sleds;marks=new Map;near=[];pall=new T;cranes;open=NaN;air=null;light=ar.eclipse;constructor(e,t,n,r,i,a){this.shape=e,this.shared=t,this.forge=n,this.voyager=i,this.ties=a;let s=e.info.cables.length*4,c=[`steel`,`iron`,`plate`,`hot`].map(U);this.cranes=lu(new Float32Array(s*3),new Float32Array(s*3),new Float32Array(s*4),new Uint8Array(s*2).map((e,t)=>t%2?117:c[t/2%4])),this.pall.setAttribute(`position`,new F(new Float32Array(1536),3)),this.pall.setIndex(Array.from({length:256},(e,t)=>[2*t,2*((t+1)%256),2*((t+1)%256)+1,2*t,2*((t+1)%256)+1,2*t+1]).flat());let l=new E(this.pall,new g({side:2}));l.customDepthMaterial=l.material,l.layers.set(1),l.frustumCulled=!1;let u=[tp(t,n),np(t,n)];r.add(l,...u),this.scenery={group:r,shell:u,bounds:new nt(new I(0,500,0),3700),basin:[0,1500,0,30],opens:()=>this.pupil,unmetered:!0,singlePass:!0};let d=new ot({color:1513243,side:2});for(let e of[-1,1]){let t=new it(600,20,16,e*Math.PI/2,Math.PI,0,Math.PI*.7);t.translate(0,Z.y,0),this.put(e<0?`ballW`:`ballE`,o(new E(t,d)),!1)}}get info(){return this.shape.info}get files(){return{info:this.shape.info,bin:this.shape.bin}}static async load(t){let n=ou.load(),r=n.then(e=>id.load([...new Set([...e.info.parts.map(e=>e.part),`jaw_leg`,...nf.files(e.info.houses.kinds),...nm])])),[i,o,s]=await Promise.all([n,f.load(t),r]),c={uBeat:{value:0},uWork:{value:1},uWetY:{value:-1e4},uBall:{value:Z.clone()},uGapHalf:{value:new de(75,600)},uRake:{value:new I},uRakeK:{value:0},uShore:{value:new ie},uSeamK:{value:0},uRingK:{value:0},uSkyLit:{value:new te},uSunWay:{value:new I(0,0,-1)},uWindows:{value:1},uFireCount:{value:0},uFireAt:{value:Array.from({length:8},()=>new ie)},uFireCol:{value:Array.from({length:8},()=>new te)},uRingShow:{value:1},uSunShow:{value:0},uWhite:{value:0}},l=new rt,u=K(t,c,`BOX`),p=K(t,c,`MESHED`,2),m={boxes:nu(t,c,`BOX`),meshed:nu(t,c,`MESHED`)},h=(e,t,n)=>{let r=new E(e,t);return r.customDepthMaterial=n,r},g=n_(i),_=new e(i,t,c,l,o,g),v=new Set([...i.info.sets.map(e=>e.set),...i.info.meshes.map(e=>e.set),...i.info.rings.map(e=>e.set)]);for(let e of v){for(let{geometry:n,falls:r}of i.boxes(e))_.put(e,lg(h(n,u,m.boxes),r,t));for(let t of i.meshes(e))_.put(e,h(t,p,m.meshed))}let y=K(t,c,`OUTSIDE`,2);for(let e of i.outside())_.put(`bowl`,h(e,y,m.meshed));let ee=new E(nr([{far:8300,high:1500,seed:4.2,pass:.05},{far:12500,high:3e3,seed:.7,pass:.1}]),d(t,{albedo:[.05,.045,.045]}));ee.name=`burnt hills`,l.add(q(ee,t,`water`,`floor`));let x=h(_.cranes,u,m.boxes);x.frustumCulled=!1,l.add(q(x,t,`floor`));let S=ig(h(g,u,m.boxes));S.frustumCulled=!1,l.add(q(S,t,`floor`));for(let e of i.info.lamps)_.put(e.set,q(rp(t,c,i.floats(e.at),i.floats(e.look)),t,`floor`),!1);let C=K(t,c,`PART`,2),w=nu(t,c,`PART`);_.city=new nf(l,i,s,t,C,K(t,c,`DISTRICT`),w),_.crowd=new rh(l,s,t,c,i.info),_.buildTrains(),_.sleds=new J(ag(),C,i.info.sleds.length,cd),l.add(q(_.sleds.mesh,t,`water`));let T=i.info.parts.filter(e=>e.part.startsWith(t_));for(let[e,n]of[`hammers`,`ram`].map(e=>[e,new J(nn(T.filter(t=>t.set===e).map(e=>s.part(e.part).clone().applyMatrix4(new b().makeRotationY(e.yaw).setPosition(...e.at)))),C,1)]))_.marks.set(e,n),l.add(q(n.mesh,t,`water`,`floor`));let ne=[...i.info.parts.map(e=>e.part).filter(e=>!e.startsWith(t_)),...i.info.struts.map(()=>`jaw_leg`)];for(let e of new Set(ne)){let n=new J(s.part(e),C,ne.filter(t=>t===e).length,cd,w);n.mesh.name=e,_.placed.set(e,n);let{center:r,radius:i}=s.part(e).boundingSphere;_.sizes.set(e,{ball:r.length()+i,reach:i*160}),i<75?q(n.mesh,t,`water`,`floor`):q(n.mesh,t,`floor`),l.add(i>=75?ig(n.mesh):n.mesh)}return l.add(lp(t,c,i.info.hammers),op(t,c,i.info.hammers),cp(t,c,i.info.hammers),dp(t,c,i.info.steam)),o.detail=`near`,l.add(o.object,a(t),up(t,c)),_}put(e,t,n=!0){n&&ig(t),t.name=e,this.scenery.group.add(t);let r=this.moving.get(e)??[];r.push(t),this.moving.set(e,r);let i=ch[e],a=t.geometry.boundingSphere;i&&a&&this.near.push({object:t,at:a.center,reach:i+a.radius})}buildTrains(){let e=K(this.shared,this.forge,`TRAIN`),{trains:t,shuttles:n}=this.shape.info;for(let r of[!1,!0]){let i=[],a=[];for(let e of t.filter(e=>e.hot===r))for(let t=0;t<e.cars;t++)i.push(e.a,e.r,e.z),a.push(t,e.way,1);for(let e of n.filter(e=>e.hot===r))for(let t=0;t<e.cars;t++)i.push(e.x,e.z,-e.y),a.push(t,1,0);let o=new ce;for(let[e,t]of Object.entries(og(r).attributes))o.setAttribute(e,t);o.setAttribute(`iAt`,new P(new Float32Array(i),3)),o.setAttribute(`iCar`,new P(new Float32Array(a),3)),o.instanceCount=i.length/3;let s=new E(o,e);s.frustumCulled=!1,q(s,this.shared,`water`,`floor`),this.scenery.group.add(s)}}setHour(e,n){this.air=e,this.light=n;let r=this.forge;r.uSunWay.value.set(...t(e.sun)),r.uSkyLit.value.setRGB(...n.skyLit),r.uSeamK.value=n.seam,r.uRingK.value=n.ring,r.uWindows.value=n.windows,this.hang(n.torn)}hang(e){let t=this.forge.uSunWay.value,n=new w().setFromUnitVectors(dg,t),r=this.pall.getAttribute(`position`),i=new I;for(let a=0;a<r.count;a+=2){let o=a/r.count*Math.PI*2,s=Math.min(8900,640+e*(1500+260*Math.sin(o*5+1)+170*Math.sin(o*11)+110*Math.sin(o*23+2)+60*Math.sin(o*47))),c=Math.cos(o),l=Math.sin(o);i.set(c*s+e*300,l*s,0).applyQuaternion(n).addScaledVector(t,2700).add(Z),r.setXYZ(a,i.x,i.y,i.z),i.set(c*9e3,l*9e3,0).applyQuaternion(n).addScaledVector(t,2700).add(Z),r.setXYZ(a+1,i.x,i.y,i.z)}r.needsUpdate=!0}update(e){let t=this.forge,n=this.shared,{beat:r}=e,i=e.camera.position,a=this.light.sun>0?void 0:this.deckUnder(i);a?this.scenery.floor=a:delete this.scenery.floor,t.uWetY.value=a?.y??-1e4,this.gaze.look(e.camera,a?.y??null),t.uBeat.value=r,t.uWork.value=e.work;let o=this.nearLamps(this.gaze.eye,r,e.work);this.see(this.gaze.eye,e.camera.getWorldDirection(this.direction),o);let s=e.voyager,c=this.voyager.object;c.position.set(s.x,s.y,s.z),this.voyager.detail=i.distanceTo(c.position)<100?`near`:`far`,c.rotation.set(s.pitch,s.heading,s.bank,`YXZ`),this.voyager.apply(s.pose);let l=this.light.seam===0&&this.light.torn===0;n.uShafts.value=Q(20,120,e.open)*(l?-this.light.glow:1);let u=e.open!==this.open;u&&this.pull(e.open),this.lay(tg*(e.work>.5?1-sr(r):1),t=>e.work>.5?sr(r-t):0,u),this.hoist(r,e.open,e.work),this.city.cull(this.gaze);let d=this.light.sun>0;this.crowd.update(r,e.work,d,this.gaze,t=>t===`lip`?d:t!==`beat`||e.open<60),this.sort();for(let e of this.near)e.object.visible=!e.object.userData.gone&&this.gaze.eye.distanceTo(e.at)<e.reach;return u}sort(){for(let e of this.moving.values())for(let t of e){let e=t.geometry.boundingSphere;!e||t.renderOrder>0||(t.renderOrder=ld(Math.hypot(e.center.x+t.position.x-this.gaze.eye.x,e.center.y-this.gaze.eye.y,e.center.z-this.gaze.eye.z)-e.radius))}}see(e,t,n){let r=this.forge,i=this.shared,a=this.air,o=Z.clone().sub(e),s=o.length();o.divideScalar(s);let c=r.uSunWay.value,l=e.clone().sub(Z),u=l.dot(c),d=u>0?1:Q(560,900,l.addScaledVector(c,-u).length()),f=(1-Q(640,1e3,s))*Q(-40,20,u),p=(1-Q(60,110,Math.abs(e.x)))*(1-Q(575,598,s)),m=+(this.light.seam>0);r.uSunShow.value=Math.max(this.light.sun,f),r.uWhite.value=3*p*m,r.uRingShow.value=+(this.light.seam>0);let h=new I().crossVectors(o,new I(0,1,0)).normalize();r.uRake.value.copy(Z).addScaledVector(h,430).add(new I(0,-560,0));let{hammers:g}=this.shape.info,[_,,v]=g.at.map((t,n)=>e.getComponent(n)-t),y=Math.min(g.n*g.step,Math.max(0,_*g.along[0]+v*g.along[2])),b=1-Q(70,420,Math.hypot(_-g.along[0]*y,e.y-g.at[1],v-g.along[2]*y)),ee=Math.sign(_*g.right[0]+v*g.right[2]),x=new I(...g.right).multiplyScalar(640*ee).addScaledVector(new I(...g.along),-260).add(e);r.uShore.value.set(x.x,260,x.z,.55*m*b),r.uRakeK.value=this.light.rake*d,i.uHazeDir.value.copy(m>0&&f<.5?o:c);let S=[.125,.134,.146].map(e=>e*(1+.6*f+1.2*p));i.uGlint.value.setRGB(1,.98,.95).multiplyScalar(this.light.seam>0?.35*(1-d):0),this.light.seam>0&&i.uSunCol.value.setRGB(...a.sun.color).multiplyScalar(1.7*f),m>0?i.uHazeSun.value.setRGB(S[0],S[1],S[2]):i.uHazeSun.value.setRGB(...a.sun.color).multiplyScalar(this.light.torn>0?this.light.glow:0);let C=1+.75*d*m;i.uAmb.value.setRGB(a.ambient[0]*C,a.ambient[1]*C,a.ambient[2]*C);let te=Q(-.35,.45,-t.dot(o))*(1-f)*m;this.pupil=(1+.16*d*m+1.5*te-.45*f*m)/(1+.012*n*this.light.windows)}deckUnder(e){let{at:t,along:n,right:r,n:i,step:a}=this.shape.info.hammers,o=e.clone().sub(new I(...t)),[s,c]=[new I(...n),new I(...r)],l=new I(...t).addScaledVector(s,rg(o.dot(s),-100,i*a)).addScaledVector(c,rg(o.dot(c),-48,48)),[u,d]=[new I(11,58.75,1584),new I(52,58.75,1300)],f=d.sub(u),p=u.addScaledVector(f,rg(e.clone().sub(u).dot(f)/f.lengthSq(),0,1)),m=Math.hypot(e.x,e.z),h=[l,p,new I(e.x,0,e.z).multiplyScalar(rg(m,3001,3300)/Math.max(m,1)).setY(900)].filter(t=>t.y<e.y).sort((t,n)=>t.distanceToSquared(e)-n.distanceToSquared(e))[0];return h&&h.distanceTo(e)<90?{y:h.y,over:new st(h,h),near:60}:void 0}nearLamps(e,t,n){let r=this.forge.uFireAt.value,i=this.forge.uFireCol.value,a=t-Math.floor(t),o=n*(1+1.4*or(t)),s=1-.25*n*Math.exp(-a*7),c=0,l=0;this.scores.fill(0);for(let t of this.shape.info.lights){let[n,a,u]=t.at,d=(n-e.x)**2+(a-e.y)**2+(u-e.z)**2;uh.has(t.set)||(c+=t.watts/(d+20));let f=t.set===`hammers`,p=t.watts/(4*Math.PI*Math.PI)*eg*(f?o:s),m=p/(d+100);if(!p||m<=this.scores[7])continue;let h=Math.sqrt(p*(f?4:1)/.0015);if(!this.gaze.sees(n,a,u,h))continue;let g=Math.min(l,7);for(;g&&this.scores[g-1]<m;)this.scores[g]=this.scores[g-1],r[g].copy(r[g-1]),i[g].copy(i[g-1]),g--;this.scores[g]=m,r[g].set(n,a,u,f?2:1),i[g].setRGB(...t.color).lerp(ng,.45).multiplyScalar(p),l<8&&l++}this.forge.uFireCount.value=l;for(let e=l;e<8;e++)r[e].w=0;return c}pull(e){this.open=e;for(let[e,t]of this.moving)for(let n of t)n.position.x=this.outward(e);this.moving.get(`gap`)?.forEach(t=>t.visible=e<60),this.moving.get(`beat`)?.forEach(t=>t.userData.gone=e>=60),this.forge.uGapHalf.value.x=75+e,r_(this.shape,this.ties,e)}outward(e){return e===`ballW`||e===`clawW`?-this.open:e===`ballE`||e===`clawE`?this.open:e===`armW`?-this.housing():e===`armE`?this.housing():0}housing(){return Math.max(dh,780+this.open+60)-dh}lay(e,t,n){let[r,i]=[new w,new w];for(let e of this.placed.values())e.clear();for(let t of this.shape.info.parts){if(t.part.startsWith(t_)||t.set===`beat`&&this.open>=60)continue;let r=t.at[0]+this.outward(t.set),i=t.at[1]+(t.set===`ram`?e:0),{ball:a,reach:o}=this.sizes.get(t.part),s=Math.max(...t.scale);!n&&(this.gaze.far(r,i,t.at[2])>o*s||!this.gaze.sees(r,i,t.at[2],a*s))||this.placed.get(t.part).add(r,i,t.at[2],...t.scale,0,Math.sin(t.yaw/2),0,Math.cos(t.yaw/2),t.at[2]*.37%1)}let a=this.shape.info.hammers.at;for(let[t,n]of this.marks)n.clear(),this.gaze.far(a[0],a[1],a[2])<1600&&n.add(0,t===`ram`?e:0,0,1,1,1,0,0,0,1,.4),n.send();this.sleds.clear();for(let e of this.shape.info.sleds){let[n,a,o]=e.at;if(this.gaze.far(n,a,o)>900||!this.gaze.sees(n,a,o,5))continue;let s=t(e.late);r.setFromAxisAngle(ug,e.yaw).multiply(i.setFromAxisAngle(dg,-.11*s)),this.sleds.add(n-Math.cos(e.yaw)*.7*s,a+.3*s,o+Math.sin(e.yaw)*.7*s,1,1,1,r.x,r.y,r.z,r.w,n*.37%1)}this.sleds.send(),this.legs(this.housing());for(let e of this.placed.values())e.send()}hoist(e,t,n){let r=this.cranes.getAttribute(`iAt`),i=this.cranes.getAttribute(`iSize`),a=this.cranes.getAttribute(`iQuat`),o=n*(17*or(e)-48*sr(e));this.shape.info.cables.forEach(({a:n,b:s,side:c,sag:l},u)=>{let d=.42+.27*Math.sin(e*.22+u*2.41),f=n[0]+d*(s[0]+c*t-n[0]),p=n[1]+d*(s[1]-n[1])-4*l*d*(1-d),m=n[2]+d*(s[2]-n[2]),h=97+u%3*12-o,g=(e,t,n,o,s)=>{let c=u*4+e;r.setXYZ(c,f,p-t,m),i.setXYZ(c,n,o,s),a.setXYZW(c,0,0,0,1)};g(0,0,21,13,15),g(1,h/2,1.6,h,1.6),g(2,h,29,16,13),g(3,h+7,24,5,14)}),r.needsUpdate=i.needsUpdate=a.needsUpdate=!0}legs(e){let t=new b,n=new w,[r,i,a,o,s]=Array.from({length:5},()=>new I);for(let c of this.shape.info.struts){r.set(...c.a).setX(c.a[0]+Math.sign(c.a[0])*e),i.set(...c.b);let l=a.subVectors(i,r).length();a.divideScalar(l),s.crossVectors(a,ug).normalize(),o.crossVectors(s,a),n.setFromRotationMatrix(t.makeBasis(a,o,s)),this.placed.get(`jaw_leg`).add(r.x,r.y,r.z,l/600,1,1,n.x,n.y,n.z,n.w,.5)}}},cg={eye:1,water:7,floor:12};function lg(e,t,n){let r=e.geometry,i=r.instanceCount,a=new I,o=new I;return e.onBeforeRender=(s,c,l)=>{let u=r.boundingSphere;a.copy(u.center).applyMatrix4(e.matrixWorld);let d=Math.max(0,a.distanceTo(o.setFromMatrixPosition(l.matrixWorld))-u.radius),f=sd(n),p=l.type===`OrthographicCamera`?17:f===`eye`?0:f===`water`?16:24,m=Math.max(p,d/n.uPxPerRad.value*cg[f]),h=i;lh.forEach((e,n)=>{m>e&&(h=t[n])}),r.instanceCount=h,h||(r.drawRange.count=-1)},e.onAfterRender=()=>{r.drawRange.count=1/0,r.instanceCount=i},e}var ug=new I(0,1,0),dg=new I(0,0,1),e_=10,t_=`hammer_mark_`;function n_(e){let t=e.info.cables.length*e_,n=U(`iron`),r=lu(new Float32Array(t*3),new Float32Array(t*3),new Float32Array(t*4),new Uint8Array(t*2).map((e,t)=>t%2?t*37%255:n));return r_(e,r,0),r}function r_(e,t,n){let[r,i,a]=[`iAt`,`iSize`,`iQuat`].map(e=>t.getAttribute(e)),o=new I,s=new I,c=new I,l=new w,u=new I(1,0,0),d=0,f=(e,t)=>{c.subVectors(s,o);let n=c.length();l.setFromUnitVectors(u,c.divideScalar(n)),r.setXYZ(d,(o.x+s.x)/2,(o.y+s.y)/2,(o.z+s.z)/2),i.setXYZ(d,n,e,t),a.setXYZW(d,l.x,l.y,l.z,l.w),d++};for(let t of e.info.cables){let e=new I(...t.b);e.x+=t.side*n;let r=new I(...t.a),i=(n,i)=>i.lerpVectors(r,e,n).setY(r.y+(e.y-r.y)*n-4*t.sag*n*(1-n));for(let e=0;e<e_;e++)i(e/e_,o),i((e+1)/e_,s),f(t.r,t.r)}r.needsUpdate=i.needsUpdate=a.needsUpdate=!0}var i_=[`eclipse`,`first-light`,`sun`,`daylight`],a_=i_.map(e=>i(ir,e)),o_=async(e,t,r)=>{let i=new u(e,{...n[t],turns:!0,reflection:.29,volume:.2,wakeCells:256,sea:{mirror:9,shade:3}}),[a,o]=await Promise.all([sg.load(i.shared),fetch(`${au}solids.json`).then(e=>e.json())]),s=function(e){let t=la(e);return ln(t,il(t))}({...a.files,kit:o}),c=r?sl(s,r):al(s);return y(s,c,dn,ue),new c_(s,c,i,a)};function s_(e){let t=Math.min(Math.floor(e),i_.length-2),n=Math.min(1,Math.max(0,e-t)),[r,i]=[ar[i_[t]],ar[i_[t+1]]],a=(e,t)=>e+(t-e)*n;return{seam:a(r.seam,i.seam),ring:a(r.ring,i.ring),rake:a(r.rake,i.rake),glow:a(r.glow,i.glow),windows:a(r.windows,i.windows),sun:n<.5?r.sun:i.sun,torn:a(r.torn,i.torn),skyLit:[a(r.skyLit[0],i.skyLit[0]),a(r.skyLit[1],i.skyLit[1]),a(r.skyLit[2],i.skyLit[2])]}}var c_=class{world;state;pipeline;stage;sights=[z,{x:0,y:1500,z:-1500}];shown=-1;day=!1;constructor(e,t,n,r){this.world=e,this.state=t,this.pipeline=n,this.stage=r,this.light(t.scene.light)}get ready(){return this.pipeline.ready}light(e){if(this.shown>=0&&Math.abs(e-this.shown)<.004&&!(e>=3&&this.shown<3))return;let t=Math.min(Math.floor(e),i_.length-2),n=m(a_[t],a_[t+1],Math.min(1,e-t));this.stage.setHour(n,s_(e)),this.shown<0?(this.day=e>=2.5,this.pipeline.setWorld(this.day?a_[3]:n,this.stage.scenery)):this.day?this.pipeline.relight(n):(this.pipeline.relight(e>2?{...n,sky:a_[2].sky}:n),e>2&&this.pipeline.turn(a_[3].sky,Math.min(1,e-2),0)),this.pipeline.reshadow(),this.shown=e}draw({camera:t,eye:n,pose:r,dt:i}){let{stage:a,pipeline:o}=this,{voyager:s,scene:c,time:l}=this.state;this.light(c.light),e(t,n);let{at:u,lie:d}=s;a.update({time:l,open:c.open,work:c.work,beat:c.beat,camera:t,voyager:{x:u.x,y:u.y,z:u.z,...p(d),pose:r}})&&o.reshadow(),a.voyager.light(o.renderer,o.scene),o.render(t,l,i,{x:u.x,z:u.z,heading:Math.atan2(d.fwd.z,d.fwd.x),onWater:s.body.touching===`water`,halfLength:2.5})}save(e){return ol(this.state,e)}voice(e,t){return uu(e,t,this.world.plan.info,this.state.scene)}};export{c_ as Helios,o_ as open};