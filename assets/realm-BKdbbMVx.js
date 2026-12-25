import{C as e,_ as t,a as n,f as r,g as i,h as a,p as o,t as s,w as c,x as l}from"./model-cfh5Su7E.js";import{$ as u,An as d,At as f,D as p,Dt as m,En as h,F as g,Fn as _,Ft as v,H as y,Jn as b,Jt as x,M as S,Ot as C,P as w,Pt as T,Qn as E,R as ee,U as D,Ut as te,Vn as ne,X as re,Xn as ie,Y as ae,Yt as oe,Z as O,Zn as k,_ as se,at as ce,ct as le,d as ue,dt as de,et,f as tt,g as A,h as nt,ht as rt,in as j,jn as it,jt as at,ot,rn as st,st as M,u as ct,un as lt,v as ut,vt as N,xn as dt,yt as en}from"./index-B9Ek7Coa.js";import{t as tn}from"./shot-X43g5YYs.js";import{t as nn}from"./ranges-C06Un4FH.js";var rn=Math.PI/180,P={name:`The Crystalline Conduit`,hour:`eve`,sun:{azimuth:-152*rn,elevation:-4*rn,color:[.2,.12,.13],size:.0047,disc:0,hidden:!0},ambient:[.2,.21,.32],ground:[.16,.15,.2],haze:{extinction:[1/21e3,1/18e3,1/14500],height:460,albedo:[.62,.52,.58],g:.5,glow:[.0035,.0032,.0055],cast:{toward:[2.1,1.25,.95],away:[.98,.86,1.02],close:3}},sky:{file:`sky/w3-dusk.jpg`,sunU:.5,below:2,gain:.62,tint:[.93,.93,1.08]},water:{absorb:[.55,.34,.3],scatter:[5e-4,6e-4,8e-4],ripple:0,wind:0,gust:2400,swell:{amplitude:0,length:60,heading:0},rain:0},bake:1,grade:{exposure:1.66,contrast:.22,saturation:1.13,shadows:[.86,.97,1.09],highlights:[1.15,1.01,.87],bloom:.07,vignette:.14,film:1.23}},F=.0345,I=1420,L=(e,t)=>Math.max(0,(I-e)*F-t);function an(e,t,n,r,i,a){let o=new Uint16Array(t*n),s=new Float32Array(t*n);for(let c=0;c<n;c++)for(let n=0;n<t;n++){let l=c*t+n,u=c===0?n===0?0:o[l-1]:n===0?o[l-t]:o[l-1]+o[l-t]-o[l-t-1],d=e[l]+u&65535;o[l]=d,s[l]=d===a?NaN:i+d*r}return s}function on(e,t){let[,,,n,r]=e.grid,i=n*r,a=new Uint16Array(t),o=an(a.subarray(0,i),n,r,e.steps[0],e.bases[0],e.none),s=an(a.subarray(i,2*i),n,r,e.steps[1],e.bases[1],e.none),[c,l,u]=e.grid;for(let e=0;e<i;e++){let t=202+s[e];if(t>-13&&t<196){let r=c+e%n*u,i=l+Math.floor(e/n)*u,a=Math.atan2(i,r+50),o=21*Math.sin(19*a)+13*Math.cos(41*a)+9*Math.sin(125*a),d=Math.max(0,Math.cos(166*a+.012*t+Math.sin(39*a)))**5,f=Math.abs(Math.sin(a*20/2)),p=Math.min(1,Math.max(0,(f-.24)/.23),(t+13)/45,(196-t)/56),m=(t+o+6*Math.sin(r*.024+i*.017))/29,h=(Math.floor(m)+.5+.25*(m-Math.floor(m)))*29;s[e]=Math.min(-1,s[e]+p*(h-t+41*d)*.86)}}let[d,f]=e.centre,p=e.falls.map(e=>e.pts[e.pts.length-1]);for(let e=0;e<60;e++){let t=(e+.5)*Math.PI*2/60,i=Math.cos(t),a=Math.sin(t),o=(e,t)=>(e-d)*a-(t-f)*i;if(p.some(e=>Math.abs(o(e[0],e[1]))<112&&e[0]*i+e[1]*a>0))continue;let m=e=>Math.round((d+e*i-c)/u),h=e=>Math.round((f+e*a-l)/u),g=1500;for(;m(g)>0&&m(g)<n&&h(g)>0&&h(g)<r&&!(s[h(g)*n+m(g)]<-186);)g+=u;let _=99+85*Math.cos(5*t+.6)**2,v=63+120*Math.sin(13*t)**2,y=Math.ceil((_+63)/u),b=m(g),x=h(g);for(let e=Math.max(1,x-y);e<Math.min(r-1,x+y);e++)for(let t=Math.max(1,b-y);t<Math.min(n-1,b+y);t++){let p=e*n+t,m=c+t*u,h=l+e*u,y=(m-d)*i+(h-f)*a-g,b=o(m,h);if(y<-64||y>_||Math.abs(b)>59||s[p]>-8)continue;let x=Math.abs(b-y*.11),S=Math.max(x/52,(y+x*.55)/_,-y/65),C=18*Math.floor((1-S)*4.1),w=v*(1-Math.max(Math.abs(y-_*.28+b*.6)/62,x/27)),T=Math.max(C,w)-4,E=Math.min(1,Math.min(t,n-1-t,e,r-1-e)/9);s[p]=Math.max(s[p],(T+14)*E-14-202)}}return{info:e,top:o,stump:s}}var R=`/cyberworlds/mountain/`;async function sn(e){let t=await fetch(e);if(!t.ok)throw Error(`${e}: ${t.status}`);let n=await t.arrayBuffer(),r=new Uint8Array(n,0,2);return r[0]!==31||r[1]!==139?n:new Response(new Blob([n]).stream().pipeThrough(new DecompressionStream(`gzip`))).arrayBuffer()}async function cn(){let[e,t]=await Promise.all([fetch(`${R}mountain.json`).then(e=>e.json()),sn(`${R}rock.bin.gz`)]);return on(e,t)}var z=-1e6;function ln(e,t,n){let[,,r,i,a]=e.info.grid,o=new Float32Array(t.length);for(let e=0;e<t.length;e++)o[e]=Number.isNaN(t[e])?n(e):t[e];let s=new Float32Array(o.length);for(let e=0;e<a;e++)for(let t=0;t<i;t++){let n=o[e*i+t],c=0;for(let s=-1;s<=1;s++)for(let l=-1;l<=1;l++){let u=t+l,d=e+s;if(u<0||d<0||u>=i||d>=a)continue;let f=o[d*i+u];f>z&&n>z&&(c=Math.max(c,Math.abs(f-n)/(r*Math.max(Math.abs(l),Math.abs(s),1))))}s[e*i+t]=1/Math.sqrt(1+c*c)}let c=[],l={cells:1,nx:i,ny:a,h:o};for(let e of[4,16,64]){let t=e/l.cells,n=Math.ceil(i/e),r=Math.ceil(a/e),o=new Float32Array(n*r).fill(z);for(let e=0;e<l.ny;e++)for(let r=0;r<l.nx;r++){let i=Math.floor(e/t)*n+Math.floor(r/t);o[i]=Math.max(o[i],l.h[e*l.nx+r])}c.push(l={cells:e,nx:n,ny:r,h:o})}return{h:o,k:s,high:c,out:un(o,i,a,r)}}function un(e,t,n,r){let i=new Float32Array(t*n);for(let t=0;t<i.length;t++)i[t]=e[t]>z?0:1e6;let a=r*Math.SQRT2,o=(e,t,n)=>{i[t]+n<i[e]&&(i[e]=i[t]+n)};for(let e=0;e<n;e++)for(let n=0;n<t;n++){let i=e*t+n;n>0&&o(i,i-1,r),e>0&&o(i,i-t,r),n>0&&e>0&&o(i,i-t-1,a),n<t-1&&e>0&&o(i,i-t+1,a)}for(let e=n-1;e>=0;e--)for(let i=t-1;i>=0;i--){let s=e*t+i;i<t-1&&o(s,s+1,r),e<n-1&&o(s,s+t,r),i<t-1&&e<n-1&&o(s,s+t+1,a),i>0&&e<n-1&&o(s,s+t-1,a)}return i}function dn(e,t,n,r,i,a,o){let[s,c,l,u,d]=e.info.grid,f=(e,t)=>{let n=Math.round((e-s)/l),r=Math.round((-t-c)/l);return n<0||r<0||n>=u||r>=d?-1:r*u+n},p=(e,n)=>{let r=(e-s)/l,i=(-n-c)/l,a=Math.floor(r),o=Math.floor(i);if(a<0||o<0||a>=u-1||o>=d-1)return z;let f=o*u+a,p=t.h[f],m=t.h[f+1],h=t.h[f+u],g=t.h[f+u+1];if(Math.min(p,m,h,g)<=z)return z;let _=r-a,v=i-o;return(p+(m-p)*_)*(1-v)+(h+(g-h)*_)*v};return{at:a,radius:o,is:i,near(i,a){let o=n(i.x),m=p(i.x,i.z);if(m<=z&&!r)return Object.assign(a,{x:0,y:1,z:0}),i.y-(o+e.info.bases[1]);let h=r?o-i.y:-1/0,g=f(i.x,i.z);if(m<=z&&(g<0||t.out[g]>3*l))return Object.assign(a,{x:0,y:h>0?-1:1,z:0}),Math.max(g<0?50:t.out[g]-l,h);if(m>z&&h>0)return Object.assign(a,{x:0,y:-1,z:0}),h;let _=m<=z?1/0:i.y-(o+m);if(_<=0){let e=(p(i.x+2,i.z)-p(i.x-2,i.z))/4,n=(p(i.x,i.z+2)-p(i.x,i.z-2))/4,r=Math.abs(e)<1e3&&Math.abs(n)<1e3,o=r?Math.hypot(e,1,n):1;return Object.assign(a,r?{x:-e/o,y:1/o,z:-n/o}:{x:0,y:1,z:0}),_*(g<0?1:t.k[g])}let v=Math.round((i.x-s)/l),y=Math.round((-i.z-c)/l),b=_,x={x:0,y:1,z:0};for(let e=-2;e<=2;e++)for(let a=-2;a<=2;a++){let o=v+a,f=y+e;if(o<0||f<0||o>=u||f>=d)continue;let p=t.h[f*u+o];if(p<=z)continue;let m=s+o*l,h=n(m),g={x:i.x-m,y:i.y-Math.min(Math.max(i.y,r?h:-1/0),h+p),z:i.z+c+f*l},_=Math.hypot(g.x,g.y,g.z);_<b&&_>.001&&(b=_,Object.assign(x,{x:g.x/_,y:g.y/_,z:g.z/_}))}if(Object.assign(a,x),b<=2*l)return b;let S=1.5*l;for(let e of t.high){let t=e.cells*l,n=Math.floor((i.x-s)/t),r=Math.floor((-i.z-c)/t),a=z;for(let t=-1;t<=1;t++)for(let i=-1;i<=1;i++){let o=n+i,s=r+t;o>=0&&s>=0&&o<e.nx&&s<e.ny&&(a=Math.max(a,e.h[s*e.nx+o]))}S=Math.max(S,Math.min(i.y-(o+a)-t*.08-1,t))}return Math.min(b,S)}}}var er=e=>202+(I-e)*F;function tr(e){let[t,n,r,i,a]=e.info.grid;return dn(e,ln(e,e.stump,()=>0),()=>202,!1,`stump`,{x:t+i*r/2,y:0,z:-(n+a*r/2)},3e3)}function nr(e,t,n){let r=er(e)+60;return{at:{x:e,y:(202+r)/2,z:-t},radius:Math.hypot(n,(r-202)/2),is:`drum`,near(i,a){let o=i.x-e,s=i.z+t,c=Math.hypot(o,s),l=c-n,u=Math.max(202-i.y,i.y-r);if(l>0&&u>0){let e=Math.hypot(l,u);return Object.assign(a,{x:o/c*(l/e),y:(i.y>r?1:-1)*(u/e),z:s/c*(l/e)}),e}return l>u?(Object.assign(a,{x:o/c,y:0,z:s/c}),l):(Object.assign(a,{x:0,y:i.y>r?1:-1,z:0}),u)}}}var B=`mountain`,V=`stump`,rr=1e7,ir=e=>e/rr,H={x:-50,y:0},U={z:80,y:210},ar=[{id:`instructions`,text:`The mountain floats. Find what lifts it.`},{id:`gap`,text:`A mountain, cut off at the knees and lifted. There are lamps under it.`},{id:`slit`,text:`A roof four kilometres wide, and people living under all of it.`},{id:`lent`,text:`It came down a metre while I watched. They marked the floor.`},{id:`people`,text:`I tapped the floor. Forty lamps went up, to see who it was.`},{id:`sluice`,text:`They catch a river at the lip and pour it into a drum.`},{id:`up`,text:`It went up. Two thousand metres of stone, and seven rivers with it.`},{id:`dry`,text:`Under the lip the falls are threads. The lake is not filling.`},{id:`through`,text:`The light went all the way through. They had never seen the east.`},{id:`chose`,text:`Recorded: they chose to hold it up. It cost them the rivers.`}],or=(e,t,n)=>e.info.jacks.reduce((r,i,a)=>Math.hypot(i[0]-t,i[1]-n)<Math.hypot(e.info.jacks[r][0]-t,e.info.jacks[r][1]-n)?a:r,0);function sr(e){let t=function(e){let[t,n,r,i,a]=e.info.grid;return dn(e,ln(e,e.top,()=>z),er,!0,`mountain`,{x:t+i*r/2,y:1300,z:-(n+a*r/2)},3300)}(e),n=tr(e),{jacks:r,falls:i}=e.info,a=[{id:V,solids:[],shapes:[n,...r.map(([e,t,n])=>nr(e,t,n))]},{id:B,pivot:{at:u(0,0,-1e7),axis:u(-1,0,0)},angle:0,solids:[],shapes:[t]}],o=or(e,-1120,50),[s,c]=r[o],l=i[6].pts[i[6].pts.findIndex(e=>e[3]<1)],d=D(u(H.x-l[0],0,l[1]-H.y)),f=[{id:`sluice`,part:V,at:S(u(l[0],205,-l[1]),re(d,70)),job:`sluice`,latchSeconds:5,tone:233},{id:`crown`,part:V,at:u(s,208,-c+31),job:`crown`,latchSeconds:8,tone:117}],m=[{id:`slit`,at:u(H.x,262,0),half:u(2100,62,1750)}],h=-2.55,g=u(Math.cos(h),0,-Math.sin(h));return{id:`mountain`,rock:e,crown:o,parts:a,ears:f,places:m,words:ar,start:{at:u(H.x+g.x*2780,p,g.z*2780),yaw:Math.atan2(g.x,g.z),mode:`skim`,pace:40},bound:{at:u(H.x,0,0),radius:6500},sun:D(u(-.88,-.07,.47))}}var cr=1,lr=5,ur=1.1,dr=.45,ei=26,W=(e,t)=>!e.story.beats.has(t)&&!!e.story.beats.add(t);function ti(e,t,n){let r=t.scene,{act:i,since:a}=t.story,o=!!t.ears.get(`crown`)?.hearing;i===`visit`?(r.creep=Math.min(lr,r.creep+cr/60*n),r.drop=o?Math.max(-50,r.drop-ur*n):Math.min(r.creep,r.drop+dr*n)):i===`after`&&(r.drop=r.creep-(r.creep+50)*O(a/ei)),r.after=i===`after`?g(a/ei,0,1):+(i===`departed`),t.angles.set(B,ir(-r.drop));let s=o||i===`after`&&r.after<1?1:t.ears.get(`sluice`)?.hearing?.5:.08;r.pull=w(r.pull,s,1.2,n),r.turn+=r.pull*.25*n;let c=g((r.creep-r.drop)/35,0,.92);r.flow=r.flow.map((e,r)=>w(e,r===6&&t.ears.get(`sluice`)?.hearing?0:1-c,.6,n)),r.creep-r.drop>6&&W(t,`up`)&&A(e,t,`up`),r.creep>1&&t.inside.has(`slit`)&&W(t,`lent`)&&A(e,t,`lent`),t.ears.get(`sluice`).latched&&W(t,`sluice`)&&A(e,t,`sluice`),r.after>.45&&W(t,`dry`)&&A(e,t,`dry`),r.after>=1&&W(t,`through`)&&(A(e,t,`through`),A(e,t,`chose`))}function ni(e,t){let n=t.scene;for(let r of t.events)r.kind===`signal`&&t.inside.has(`slit`)&&(n.answers=[...n.answers.filter(e=>t.time-e.born<12),{at:{...t.voyager.at},born:t.time}],se(t,`answer`,t.voyager.at,311,.6),W(t,`people`)&&A(e,t,`people`))}var ri={position:u(-1060,224,60),gaze:D(u(-1,.04,-.05)),fov:62},ii={cut:1,position:u(-1650,26,4300),gaze:D(u(1250,300,-4300)),fov:52};function ai({story:{act:e,since:t},scene:n,ears:r}){return e===`visit`?r.get(`crown`).held>1.2?ri:void 0:e!==`after`||n.after>=1?void 0:t<9?ri:ii}var oi={near:90,gone:16},si=e=>u(g(e.x,-2e3,2100),U.y,U.z);function ci(e){let t=e.scene,n=e.voyager;if(!t.left){if(t.after<1||ee(n.at,si(n.at))>oi.near)return;t.left={when:e.time,from:{...n.at}}}let r=e.time-t.left.when;n.mode=`adrift`,delete n.on;let i=r<15?4*r*r:900+120*(r-15),a=t.left.from.x+i,o=O(r/3),s=O((a-2300)/1500),c=y(t.left.from,u(0,U.y,U.z),o).y*(1-s)+40*s,l=t.left.from.z+(U.z-t.left.from.z)*o;n.vel=u(Math.min(8*r,120),0,0),n.at=u(a,c,l),n.yaw=-Math.PI/2,r>oi.gone&&W(e,`departed`)&&(e.story={...e.story,act:`departed`,since:0})}function li(e){let{at:t}=e.voyager,n=e.time-e.scene.left.when;return{position:S(t,u(26+Math.min(n,10),4+Math.min(n,16)*.5,9)),gaze:D(u(-1,-.06+Math.min(n,16)*.012,-.28)),fov:60}}function ui(e,t){let{act:n,beats:r}=t.story;if(t.voyager.mode===`adrift`)return;if(n===`after`)return t.scene.after>=1?{id:`out`,label:`Fly into the light under the mountain`,at:si(t.voyager.at)}:void 0;if(n!==`visit`)return;let[i,a]=r.has(`sluice`)?[`crown`,`Turn the great drum`]:[`sluice`,`Open the sluice`];return{id:i,label:a,ear:i,at:e.ears.find(e=>e.id===i).at}}function di(e){return{scene:()=>({drop:0,creep:0,turn:0,pull:.08,flow:e.rock.info.falls.map(()=>1),after:0,answers:[]}),deaf:e=>e.story.act!==`visit`,step(t,n,r,i){let a=n.scene;n.story.act===`start`&&(n.story={...n.story,act:`visit`,since:0},A(e,n,`instructions`),A(e,n,`gap`)),n.inside.has(`slit`)&&W(n,`under`)&&A(e,n,`slit`),n.events.some(e=>e.kind===`latched`&&e.ear===`crown`)&&(n.story={...n.story,act:`after`,since:0}),ti(e,n,i),ni(e,n),ci(n);let o=a.left?li(n):ai(n);o?.cut!==void 0&&o.cut!==n.shot?.cut?(n.shot=o,delete a.shots):o?n.shot=o.cut===void 0?tn(a,o,i):o:(delete n.shot,delete a.shots),n.goal=ui(e,n)}}}var ea=e=>nt(e),ta=(e,t)=>et(e,t);function na(e,t){let n=ea(e);if(t.act===`start`)return n;for(let e of t.beats)e!==`departed`&&n.story.beats.add(e);if(n.story={...n.story,act:`visit`,since:0},t.latches.includes(`crown`)){n.story={...n.story,act:`after`,since:1e3},n.ears.get(`crown`).latched=!0;let e=n.scene;Object.assign(e,{drop:-50,after:1,pull:.08,flow:e.flow.map(()=>.08)}),n.angles.set(B,ir(50))}return n}var G=512;function ra(e,t){let n=new Float32Array(e*e*2),r=t;for(let t=0;t<e*e;t++){r=Math.imul(r^r>>>15,739982445)+0x6d2b79f5|0;let e=(r>>>0)/4294967296*Math.PI*2;n[t*2]=Math.cos(e),n[t*2+1]=Math.sin(e)}return(t,r)=>{let i=Math.floor(t),a=Math.floor(r),o=t-i,s=r-a,c=o*o*o*(o*(o*6-15)+10),l=s*s*s*(s*(s*6-15)+10),u=(t,r)=>{let c=((a+r)%e+e)%e*e+((i+t)%e+e)%e;return n[c*2]*(o-t)+n[c*2+1]*(s-r)},d=u(0,0),f=u(1,0),p=u(0,1),m=u(1,1);return(d+(f-d)*c)*(1-l)+(p+(m-p)*c)*l}}function ia(){let e=[4,8,16,32,64,128].map((e,t)=>({p:e,n:ra(e,977+t*131),a:.55**t})),t=[12,28,60].map((e,t)=>({p:e,n:ra(e,4441+t*71),a:.6**t})),n=new Float32Array(G*G),r=new Float32Array(G*G);for(let i=0;i<G;i++)for(let a=0;a<G;a++){let o=0,s=0;for(let t of e)o+=t.a*t.n(a/G*t.p,i/G*t.p);for(let e of t)s+=e.a*(1-Math.abs(e.n(a/G*e.p,i/G*e.p)*1.6));n[i*G+a]=o,r[i*G+a]=s/2}let i=new Uint8Array(G*G*4),a=(e,t)=>n[(t+G)%G*G+(e+G)%G];for(let e=0;e<G;e++)for(let t=0;t<G;t++){let o=(e*G+t)*4,s=(a(t+1,e)-a(t-1,e))*G*.5,c=(a(t,e+1)-a(t,e-1))*G*.5;i[o]=Math.round(Math.min(1,Math.max(0,.5+n[e*G+t]*.75))*255),i[o+1]=Math.round(Math.min(1,Math.max(0,.5+s/40))*255),i[o+2]=Math.round(Math.min(1,Math.max(0,.5+c/40))*255),i[o+3]=Math.round(Math.min(1,Math.max(0,(r[e*G+t]-.35)*1.6))*255)}let o=new N(i,G,G,h,b);return o.wrapS=o.wrapT=it,o.minFilter=oe,o.magFilter=x,o.generateMipmaps=!0,o.anisotropy=8,o.needsUpdate=!0,o}var K=`
uniform sampler2D uGrain;
vec3 sides(vec3 n) { vec3 w = pow(abs(n), vec3(4.0)); return w / (w.x + w.y + w.z); }
vec2 turn2(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
vec4 grainAt(vec3 p, vec3 w, float s, float a) {
  return texture(uGrain, turn2(p.zy, a) * s) * w.x + texture(uGrain, turn2(p.xz, a) * s) * w.y + texture(uGrain, turn2(p.xy, a) * s) * w.z;
}
vec3 leanAt(vec3 p, vec3 w, float s, float a) {
  vec2 gx = turn2(texture(uGrain, turn2(p.zy, a) * s).gb - 0.5, -a), gy = turn2(texture(uGrain, turn2(p.xz, a) * s).gb - 0.5, -a), gz = turn2(texture(uGrain, turn2(p.xy, a) * s).gb - 0.5, -a);
  return vec3(gy.x * w.y + gz.x * w.z, gx.y * w.x + gz.y * w.z, gx.x * w.x + gy.y * w.y) * 40.0 * s;
}
vec3 tilted(vec3 n, vec3 g) { return normalize(n - (g - n * dot(g, n))); }
float part(float x, float a, float b) { return clamp((x - a) / (b - a), 0.0, 1.0); }
`,q={house:0,hung:1,rim:2};function J(e,t,n){let[r,i,a,o,s]=e.info.grid,c=Math.round((t-r)/a),l=Math.round((n-i)/a);return c<0||l<0||c>=o||l>=s?!1:Number.isNaN(e.stump[l*o+c])&&!Number.isNaN(e.top[l*o+c])}function aa(e){let t=ae(41),{jacks:n,light:r}=e.info,i=[],a=(e,t)=>Math.min(...n.map(([n,r])=>Math.hypot(e-n,t-r)));for(let n=0,o=0;o<520&&n<4e4;n++){let n=r[0]+t()*r[2],s=r[1]+t()*r[3],c=L(n,0);if(c<9||!J(e,n,s))continue;let l=Math.min(1,(c-9)/40)*(.25+.75*Math.exp(-a(n,s)/160));if(t()>l)continue;o++;let u=5+Math.floor(t()*t()*30);for(let r=0;r<u;r++){let r=t()*Math.PI*2,a=4+t()*34,o=n+Math.cos(r)*a,l=s+Math.sin(r)*a;if(!J(e,o,l))continue;let u=t()<.22&&c>24,d=u?4+t()*Math.min(c*.3,26):1+t()*t()*Math.min(c*.4,18);i.push(o,-l,d,u?q.hung:q.house)}}let[o,s,c,l,u]=e.info.grid;for(let n=3;n<u-3;n+=2)for(let r=3;r<l-3;r+=2){let a=o+r*c,l=s+n*c;!J(e,a,l)||L(a,0)<5||(!J(e,a+3*c,l)||!J(e,a-3*c,l)||!J(e,a,l+3*c)||!J(e,a,l-3*c))&&t()<.2&&i.push(a,-l,1.5+t()*2,q.rim)}let d=[];return n.forEach((e,t)=>{for(let e=0;e<28;e++)d.push(t,e/28*Math.PI*2)}),{lamps:new Float32Array(i),hands:new Float32Array(d)}}var Y=8;function oa(e,t,n){let[r,i,a,o]=n,s=Math.ceil(a/Y)+1,c=Math.ceil(o/Y)+1,l=new Float32Array(s*c),u=(e,t,n)=>{let a=(e-r)/Y,o=(t-i)/Y,u=Math.floor(a),d=Math.floor(o);if(u<0||d<0||u>=s-1||d>=c-1)return;let f=a-u,p=o-d,m=n/64;l[d*s+u]+=m*(1-f)*(1-p),l[d*s+u+1]+=m*f*(1-p),l[(d+1)*s+u]+=m*(1-f)*p,l[(d+1)*s+u+1]+=m*f*p};for(let t=0;t<e.lamps.length;t+=4)u(e.lamps[t],-e.lamps[t+1],e.lamps[t+3]===q.rim?.6:1);for(let[e,n]of t)for(let t=0;t<28;t++)u(e+Math.cos(t/28*6.283)*40,n+Math.sin(t/28*6.283)*40,1.5);let d=(e,t)=>{let n=e.slice();for(let e=0;e<3;e++){let e=new Float32Array(n.length);for(let r=0;r<c;r++){let i=0;for(let e=-t;e<=t;e++)i+=n[r*s+Math.min(s-1,Math.max(0,e))];for(let a=0;a<s;a++)e[r*s+a]=i/(2*t+1),i+=n[r*s+Math.min(s-1,a+t+1)]-n[r*s+Math.max(0,a-t)]}let r=new Float32Array(n.length);for(let n=0;n<s;n++){let i=0;for(let r=-t;r<=t;r++)i+=e[Math.min(c-1,Math.max(0,r))*s+n];for(let a=0;a<c;a++)r[a*s+n]=i/(2*t+1),i+=e[Math.min(c-1,a+t+1)*s+n]-e[Math.max(0,a-t)*s+n]}n=r}return n},f=[d(l,1),d(l,2),d(l,4),d(l,9)],p=new Uint16Array(s*c*4);for(let e=0;e<c;e++)for(let t=0;t<s;t++)for(let n=0;n<4;n++)p[((c-1-e)*s+t)*4+n]=en.toHalfFloat(f[n][e*s+t]);let m=new N(p,s,c,h,at);return m.minFilter=m.magFilter=x,m.needsUpdate=!0,{texture:m,at:new E(r,i,(s-1)*Y,(c-1)*Y)}}var sa=`
uniform sampler2D uLamps;
uniform vec4 uLampsAt;
uniform float uLampPower;
vec3 lampsAt(vec3 p, float off) {
  vec2 uv = (vec2(p.x, -p.z) - uLampsAt.xy) / uLampsAt.zw;
  if (min(uv.x, uv.y) < 0.0 || max(uv.x, uv.y) > 1.0) return vec3(0.0);
  vec4 f = texture(uLamps, vec2(uv.x, 1.0 - uv.y));
  float k = clamp(log2(max(off, 8.0) / 8.0) / 1.2, 0.0, 3.0);
  float e = k < 1.0 ? mix(f.r, f.g, k) : k < 2.0 ? mix(f.g, f.b, k - 1.0) : mix(f.b, f.a, k - 2.0);
  return vec3(1.0, 0.74, 0.52) * e * 6.2832 * uLampPower;
}
`,ca=`
${i}
uniform float uReflect;
uniform float uPlane;
uniform float uPxPerRad;
uniform float uDrop;
uniform float uTurn;
uniform vec3 uAnswer;
uniform float uLampPower;
attribute vec4 aLamp;      // x, z, height, what; or for a hand: drum x, z, angle, 3
varying vec3 vCol;
varying vec3 vP;
void main() {
  float gap = max(0.0, (${I.toFixed(1)} - aLamp.x) * ${F} - uDrop);
  vec3 l = vec3(aLamp.x, ${202 .toFixed(1)} + aLamp.z, aLamp.y);
  if (aLamp.w == 1.0) l.y = ${202 .toFixed(1)} + gap - aLamp.z;
  if (aLamp.w == 3.0) {
    float a = aLamp.z + uTurn;
    l = vec3(aLamp.x + cos(a) * ${40 .toFixed(1)}, ${202 .toFixed(1)} + 1.7, aLamp.y - sin(a) * ${40 .toFixed(1)});
  }
  float age = uTime - uAnswer.z - distance(l.xz, uAnswer.xy) / 90.0;
  float lifted = smoothstep(0.0, 0.7, age) * (1.0 - smoothstep(1.5, 4.5, age));
  l.y += lifted * 1.5;
  vec4 w = modelMatrix * vec4(l, 1.0);
  vP = w.xyz;
  if (uReflect > 0.5) vP.y = 2.0 * uPlane - vP.y;
  vec4 v = viewMatrix * w;
  float id = float(gl_VertexID);
  float px = 0.5 / max(-v.z, 1.0) * uPxPerRad;
  float shown = max(px, 2.2);
  float power = pow(max(px, 0.9 * min(uPxPerRad / 600.0, 1.0)) / shown, 2.0);
  float own = 0.5 + hash12(vec2(id, 3.0));
  float flicker = 0.85 + 0.15 * sin(uTime * (5.0 + 4.0 * hash12(vec2(id, 7.0))) + id);
  vCol = mix(vec3(1.0, 0.66, 0.4), vec3(1.0, 0.86, 0.7), hash12(vec2(id, 9.0))) * 40.0 * power * own * flicker;
  // Under a gap too low to stand in, nobody is; the lamps there go out.
  vCol *= (uLampPower / 60.0 + lifted * 4.0) * smoothstep(1.5, 4.0, gap);
  gl_PointSize = shown;
  gl_Position = projectionMatrix * v;
  if (uReflect > 0.5 && vP.y < uPlane) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`,la=`
${i}
varying vec3 vCol;
varying vec3 vP;
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(c, c);
  if (r2 > 1.0) discard;
  vec3 through = hazeTo(vec3(1.0), cameraPosition, vP) - hazeTo(vec3(0.0), cameraPosition, vP);
  gl_FragColor = vec4(vCol * exp(-r2 * 2.6) * (1.0 - r2 * r2) * through, 1.0);
}
`;function ua(e,t,n,r){let i=t.lamps.length/4,a=t.hands.length/2,o=new Float32Array((i+a)*4);o.set(t.lamps);for(let e=0;e<a;e++){let r=n[t.hands[e*2]];o.set([r[0],-r[1],t.hands[e*2+1],3],(i+e)*4)}let s=new le;s.setAttribute(`aLamp`,new M(o,4)),s.setAttribute(`position`,new M(new Float32Array((i+a)*3),3));let c=new dt(s,new _({uniforms:{...e,...r},vertexShader:ca,fragmentShader:la,transparent:!0,blending:2,depthWrite:!1}));return c.frustumCulled=!1,c.renderOrder=30,c}var X=32,da=1.1,eo=-9999;function to(e,t,n,r,i){let a=new Uint8Array(t*n*4),o=(r,i)=>e[Math.min(n-1,Math.max(0,i))*t+Math.min(t-1,Math.max(0,r))];for(let s=0;s<n;s++)for(let n=0;n<t;n++){let c=s*t+n,l=e[c],u=!Number.isNaN(l),d=c<<2>>>0;if(!u){a[d]=a[d+1]=a[d+2]=128,a[d+3]=i?128:0;continue}let f=e=>Number.isNaN(e)?l:e,p=(f(o(n+1,s))-f(o(n-1,s)))/(2*r),m=(f(o(n,s+1))-f(o(n,s-1)))/(2*r),h=0;for(let[e,t]of[[3,0],[-3,0],[0,3],[0,-3],[2,2],[-2,2],[2,-2],[-2,-2]])h+=f(o(n+e,s+t));let g=h/8-l;a[d]=Math.round((Math.atan(p)/Math.PI+.5)*255),a[d+1]=Math.round((Math.atan(-m)/Math.PI+.5)*255),a[d+2]=Math.round(Math.min(1,Math.max(0,.5+g/24))*255),a[d+3]=255}let s=new N(a,t,n,h,b);return s.minFilter=s.magFilter=x,s.needsUpdate=!0,s}function no(e,t,n){let r=new Float32Array(e.length);for(let t=0;t<e.length;t++)r[t]=Number.isNaN(e[t])?eo:e[t];let i=new N(r,t,n,d,m);return i.minFilter=i.magFilter=lt,i.needsUpdate=!0,i}function ro(){let e=[];for(let t=0;t<33;t++)for(let n=0;n<33;n++)e.push(n,t,0);let t=[];for(let e=0;e<X;e++)for(let n=0;n<X;n++){let r=e*33+n;t.push(r,r+33,r+1,r+1,r+33,r+33+1)}let n=new v;return n.setAttribute(`position`,new M(new Float32Array(e),3)),n.setIndex(t),n}var io=`
uniform float uReflect;
uniform float uPlane;
uniform sampler2D uH;
uniform sampler2D uOther;   // the stump's heights, for the roof: it is wherever the floor is
uniform vec4 uGrid;         // west, south, metres a cell, the most the mountain has come down from today
uniform vec2 uCells;
uniform float uDrop;
uniform sampler2D uNoise2;
attribute vec3 aTile;       // first cell across and up, and cells a step
attribute vec4 aEdge;       // how many of its steps the neighbour on the west, south, east and north takes at once
varying vec3 vP;
varying vec3 vMirror;
varying vec2 vXY;
varying float vOk;
float gap(float x) { return max(0.0, (${I.toFixed(1)} - x) * ${F} - uDrop); }
float slow(vec2 p) { return texture(uNoise2, p * 0.125).r - 0.5; }
/** The height of the skin over a point of the grid, and whether the skin is there. */
float height(ivec2 g, out float ok) {
  ivec2 gc = clamp(g, ivec2(0), ivec2(uCells) - 1);
  float h = texelFetch(uH, gc, 0).r;
  vec2 xy = uGrid.xy + vec2(g) * uGrid.z;
  ok = h > -9000.0 ? 1.0 : 0.0;
#if WHICH == 0
  return ${202 .toFixed(1)} + gap(xy.x) + (ok > 0.5 ? h : 0.0);
#elif WHICH == 1
  if (ok < 0.5) h = 0.55 * slow(xy / 130.0) - 0.1;
  ok = 1.0;
  // Under the lake the stump stands on the salt.
  return max(${202 .toFixed(1)} + h, -0.3);
#else
  ok = texelFetch(uOther, gc, 0).r > -9000.0 ? 0.0 : 1.0;
  return ${202 .toFixed(1)} + gap(xy.x) + 2.6 * slow(xy / 90.0 + 17.0);
#endif
}
void main() {
  ivec2 a = ivec2(position.xy);
  int step = int(aTile.z);
  ivec2 at = ivec2(aTile.xy);
  float ok;
  float y = height(at + a * step, ok);
  // Where the neighbour is coarser, the edge keeps to its straight lines, so the two meet with no crack.
  int m = a.x == 0 ? int(aEdge.x) : a.x == ${X} ? int(aEdge.z) : a.y == 0 ? int(aEdge.y) : a.y == ${X} ? int(aEdge.w) : 1;
  bool upright = a.x == 0 || a.x == ${X};
  int k = upright ? a.y : a.x;
  if (m > 1 && k % m != 0) {
    int k0 = k - k % m;
    ivec2 b0 = upright ? ivec2(a.x, k0) : ivec2(k0, a.y), b1 = upright ? ivec2(a.x, k0 + m) : ivec2(k0 + m, a.y);
    float o0, o1;
    y = mix(height(at + b0 * step, o0), height(at + b1 * step, o1), float(k % m) / float(m));
  }
  vec2 xy = uGrid.xy + vec2(at + a * step) * uGrid.z;
  vXY = xy;
  vOk = ok;
  vec4 w = modelMatrix * vec4(xy.x, y, -xy.y, 1.0);
  vMirror = w.xyz;
  vP = w.xyz;
  if (uReflect > 0.5) vP.y = 2.0 * uPlane - vP.y;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`,Z=`
uniform sampler2D uSlit;
uniform vec4 uSlitAt;       // west, south, width, height
uniform vec2 uSlitLevel;    // which of the ten heights the gap is at now, and how many there are
uniform float uDawn;
uniform vec3 uWindow;       // what the sky through the slit gives, low on the side where the sun went down
vec4 slitTab(vec2 xy, float k) {
  vec2 uv = clamp((xy - uSlitAt.xy) / uSlitAt.zw, vec2(0.004), vec2(0.996));
  return texture(uSlit, vec2((k + uv.x) / uSlitLevel.y, 1.0 - uv.y));
}
vec3 slitLight(vec3 p, vec3 n) {
  vec2 xy = vec2(p.x, -p.z);
  float k = clamp(uSlitLevel.x, 0.0, uSlitLevel.y - 1.0), k0 = floor(k);
  vec4 t = mix(slitTab(xy, k0), slitTab(xy, min(k0 + 1.0, uSlitLevel.y - 1.0)), k - k0);
  vec3 way = normalize(vec3(t.r * 2.0 - 1.0, 0.0, t.g * 2.0 - 1.0) + 1e-4);
  float side = 3.0 * t.b * t.b, flat_ = 2.0 * t.a * t.a;
  float more = max(uSlitLevel.x - (uSlitLevel.y - 1.0), 0.0);
  float e = side * (0.25 + 0.75 * max(dot(n, way), 0.0)) * max(1.0 - n.y * 0.6, 0.0) + flat_ * max(n.y, 0.0) * 3.0 + flat_ * 0.5 * max(-n.y, 0.0);
  float lane = exp(-pow(abs(p.z - ${U.z.toFixed(1)}) / 36.0, 2.0));
  // First the cut fills with amber light, then the narrow lane to the crown shines through it.
  float day = smoothstep(0.35, 1.0, uDawn);
  vec3 beam = vec3(2.7, 1.8, 1.25) * lane * day;
  beam += vec3(0.65, 0.29, 0.11) * day * (0.35 + side) * (1.0 - 0.6 * abs(n.y));
  return mix(uWindow, vec3(0.52, 0.34, 0.27), uDawn) * e * (1.0 + more * 0.25) + beam;
}
`,ao=`
vec3 skyLight(vec3 n) {
  vec3 glowWay = normalize(vec3(uSunDir.x, 0.0, uSunDir.z));
  vec3 high = panoAt(vec3(0.0, 1.0, 0.0), 6.0), low = panoAt(normalize(glowWay + vec3(0.0, 0.12, 0.0)), 5.0), away = panoAt(normalize(-glowWay + vec3(0.0, 0.15, 0.0)), 5.0);
  float toward = dot(n, glowWay);
  // The side toward the afterglow stands in rose light, the other in the blue of its own shadow: that gives a face its bulk.
  vec3 e = high * (0.42 + 0.40 * n.y) + low * vec3(1.42, 0.98, 0.82) * pow(max(toward * 0.8 + 0.2, 0.0), 1.7) * 1.75 + away * max(-toward, 0.0) * 0.26;
  e += mix(away, low, 0.5) * max(-n.y, 0.0) * 0.6;
  return e * PI * 0.5;
}
`,oo=`
${i}
${K}
${Z}
${ao}

vec4 slabsAt(vec2 xy) {
  float j = floor(xy.y / 9.0), sh = mod(j, 2.0) * 0.5;
  float i = floor(xy.x / 14.0 + sh);
  float u = abs(fract(xy.x / 14.0 + sh) - 0.5) * 14.0, v = abs(fract(xy.y / 9.0) - 0.5) * 9.0;
  return vec4(min(7.0 - u, 4.5 - v), 0.0, i, j);
}
vec4 columnsAt(vec2 xy) {
  vec2 g = xy / 2.3, i = floor(g);
  float d1 = 9.0, d2 = 9.0;
  vec2 best = vec2(0.0);
  for (int oy = -1; oy <= 1; oy++) for (int ox = -1; ox <= 1; ox++) {
    vec2 j = i + vec2(float(ox), float(oy));
    vec2 c = vec2(j.x + 0.5 + mod(j.y, 2.0) * 0.5 - 0.25 + (hash12(j) - 0.5) * 0.42, j.y + 0.5 + (hash12(j + 17.0) - 0.5) * 0.42);
    float d = length(g - c);
    if (d < d1) { d2 = d1; d1 = d; best = c; } else d2 = min(d2, d);
  }
  return vec4((d2 - d1) * 2.3 * 0.5, d1 * 2.3, best * 2.3);
}

${sa}
uniform float uReflect;
uniform float uPlane;
uniform sampler2D uLay;
uniform sampler2D uBands;
uniform vec4 uGrid;
uniform vec2 uCells;
uniform float uDrop;
uniform float uPxPerRad;
varying vec3 vP;
varying vec3 vMirror;
varying vec2 vXY;
varying float vOk;

vec3 airPath(vec3 col, vec3 p) {
  if (uReflect < 0.5) return hazeTo(col, cameraPosition, p);
  float s = (cameraPosition.y - uPlane) / max(cameraPosition.y - vMirror.y, 1e-3);
  return hazeTo(col, cameraPosition + (vMirror - cameraPosition) * s, p);
}
vec2 cellUv(vec2 xy) { return ((xy - uGrid.xy) / uGrid.z + 0.5) / uCells; }

void main() {
  if (vOk < 0.5) discard;
  vec3 p = vP;
  if (uReflect > 0.5 && p.y < uPlane) discard;
  vec2 uv = cellUv(vXY);
  vec4 l = texture(uLay, uv);
#if WHICH == 0
  if (l.a < 0.5) discard;
#endif
  float far = distance(p, cameraPosition);
  float px = far / uPxPerRad;   // metres a pixel covers
  vec3 v = normalize(cameraPosition - p);
#if WHICH == 2
  bool slab = true;
  vec3 n0 = vec3(0.0, -1.0, 0.0);
#elif WHICH == 1
  // The floor is what lies at the cut: below it, even where the grid still calls it floor, is the torn edge.
  bool slab = l.a < 0.99 && p.y > ${202 .toFixed(1)} - 0.6;
  vec2 s = tan((l.rg - 0.50196) * PI);
  vec3 n0 = slab ? vec3(0.0, 1.0, 0.0) : normalize(vec3(-s.x, 1.0, -s.y));
#else
  bool slab = false;
  vec2 s = tan((l.rg - 0.50196) * PI);
  vec3 n0 = normalize(vec3(-s.x, 1.0, -s.y));
#endif
  vec3 w = sides(n0);
  float steep = 1.0 - part(n0.y, 0.45, 0.8);
  // The grain at four sizes, the finer fading before a pixel holds a whole one.
  float f2 = 1.0 - part(px, 0.6, 4.0), f3 = 1.0 - part(px, 0.15, 0.9), f4 = 1.0 - part(px, 0.03, 0.16);
  vec4 g1 = grainAt(p, w, 1.0 / 260.0, 0.3), g2 = grainAt(p, w, 1.0 / 37.0, 1.7), g3 = grainAt(p, w, 1.0 / 5.3, 2.9), g4 = grainAt(p, w, 1.0 / 0.9, 4.1);
  vec3 lean = leanAt(p, w, 1.0 / 260.0, 0.3) * 21.0 + leanAt(p, w, 1.0 / 37.0, 1.7) * 2.1 * f2 + leanAt(p, w, 1.0 / 5.3, 2.9) * 0.5 * f3 + leanAt(p, w, 1.0 / 0.9, 4.1) * 0.07 * f4;
  float tone = g1.r * 0.55 + g2.r * 0.3 + (g3.r - 0.5) * 0.16 * f3 + (g4.r - 0.5) * 0.08 * f4;
  float crack = part(g3.a, 0.6, 0.92) * f3;
  vec3 c;
  vec3 n;
  if (slab) {
#if WHICH == 2
    // The sole: basalt columns seen on end, each sawn flat and left as it fell.
    vec4 k = columnsAt(vXY);
    float groove = 1.0 - smoothstep(0.03, 0.09 + px, k.x);
    vec2 t = (hash22(k.zw * 3.1) - 0.5) * 0.14 * (1.0 - part(px, 0.1, 0.6));
    n = normalize(vec3(t.x, -1.0, -t.y) + (leanAt(p, w, 1.0 / 5.3, 2.9) * 0.25 * f3 + leanAt(p, w, 1.0 / 0.9, 4.1) * 0.05 * f4));
    float each = mix(hash12(k.zw), 0.5, part(px, 0.1, 0.6));
    c = mix(vec3(0.034, 0.034, 0.04), vec3(0.075, 0.073, 0.082), part(each * 0.7 + tone * 0.6, 0.2, 1.1));
    c *= 1.0 - 0.75 * groove * (1.0 - part(px, 0.05, 0.3));
    // Seeps where water has found a way through, and smoke over every quarter.
    c *= 0.7 + 0.6 * g1.b;
    c *= 1.0 - 0.6 * smoothstep(0.0, 0.03, lampsAt(p, 40.0).r / uLampPower);
#else
    // The floor: the same columns, the other half of each, worn smooth and pale by feet, the joints full of salt.
    vec4 k = columnsAt(vXY);
    float groove = 1.0 - smoothstep(0.02, 0.07 + px, k.x);
    vec2 t = (hash22(k.zw * 3.1) - 0.5) * 0.05 * (1.0 - part(px, 0.1, 0.6));
    n = normalize(vec3(t.x, 1.0, -t.y) + (leanAt(p, w, 1.0 / 5.3, 2.9) * 0.15 * f3 + leanAt(p, w, 1.0 / 0.9, 4.1) * 0.04 * f4));
    float worn = part(g1.g * 0.7 + g2.g * 0.5, 0.45, 0.9);
    float each = mix(hash12(k.zw), 0.5, part(px, 0.1, 0.6));
    c = mix(vec3(0.045, 0.044, 0.05), vec3(0.085, 0.082, 0.09), part(each * 0.6 + tone * 0.6, 0.2, 1.1));
    c = mix(c, c * 1.6, worn);
    c = mix(c, vec3(0.16, 0.155, 0.17), groove * 0.5 * (1.0 - part(px, 0.05, 0.3)));
#endif
    c *= 1.0 - 0.35 * crack;
  } else {
    // The torn faces split into upright columns, as basalt does, two or three metres to a column, and wander.
    vec2 round_ = normalize(vec2(n0.x, n0.z) + 1e-5);
    float along = dot(p.xz, vec2(-round_.y, round_.x)) + (g2.r - 0.5) * 6.0 + g1.r * 8.0;
    float f = fract(along / 2.7);
    float joint = abs(f - 0.5);
    float col_ = steep * (1.0 - smoothstep(0.03, 0.09 + px * 0.25, joint)) * (1.0 - part(px, 0.4, 1.6));
    lean += vec3(-round_.y, 0.0, round_.x) * (f - 0.5) * 0.5 * steep * (1.0 - part(px, 0.3, 1.2));
    n = tilted(n0, lean);
    // Dark basalt, and the dykes that run through all of it, pale and rust.
    vec2 dyke = texture(uBands, uv).rg;
    vec3 basalt = mix(vec3(0.030, 0.028, 0.034), vec3(0.078, 0.071, 0.077), part(tone, 0.3, 0.85));
    basalt = mix(basalt, basalt * 1.25, steep);
    c = mix(basalt, vec3(0.21, 0.20, 0.215) * (0.85 + 0.3 * g2.r), dyke.r * 0.55);
    c = mix(c, vec3(0.12, 0.058, 0.04) * (0.8 + 0.4 * g2.g), dyke.g * 0.5);
    c *= (1.0 - 0.6 * col_) * (1.0 - 0.45 * crack);
    // Salt dries white wherever water has stood on a ledge.
    float salt = part(n.y, 0.82, 0.97) * part(g2.r * 0.6 + g1.g * 0.6, 0.64, 0.82);
    c = mix(c, vec3(0.5, 0.49, 0.54), salt * 0.6);
#if WHICH == 1
    float course = p.y + g1.g * 11.0 + g2.r * 2.0;
    float strata = smoothstep(0.12, 0.8, sin(course * 0.217)) * (0.32 + 0.42 * g1.b);
    float facet = pow(max(0.0, dot(n, normalize(vec3(-0.55, 0.42, 0.71)))), 8.0);
    c = mix(c, vec3(0.25, 0.205, 0.27), strata * 0.5);
    c += vec3(0.30, 0.34, 0.42) * facet * smoothstep(0.42, 0.7, g1.r) * 0.45;
    c = mix(vec3(0.026, 0.023, 0.058), c, smoothstep(1.0, 16.0, p.y));
    c += vec3(0.54, 0.48, 0.59) * (1.0 - smoothstep(0.2, 2.4, abs(p.y - 3.0 - g2.b * 2.4)));
#endif
  }
  if (dot(n, v) < 0.0 && uReflect < 0.5) n = normalize(n - v * dot(n, v) * 1.05);

  float deep = (l.b - 0.5) * 24.0;
  float sky = clamp(1.0 - deep / 25.0, 0.3, 1.1);
  vec3 light = slab ? slitLight(p, n) : skyLight(n) * sky;
#if WHICH == 2
  light += lampsAt(p, p.y - ${202 .toFixed(1)}) + lampsAt(p, 8.0) * 0.06;
#elif WHICH == 1
  // And what the roof gives back of them, over the whole floor.
  if (slab) light += lampsAt(p, 8.0) + lampsAt(p, 90.0) * 0.3;
#endif
  light += lampOn(p, n);
  gl_FragColor = vec4(airPath(c * light, p), 1.0);
}
`,so={top:[192,2802],stump:[-20,207],roof:[192,462]},Q=class{material;mesh;tiles;edges;roots=[];constructor(e,t,n,r,i){this.material=n;let[a,o,s,c,l]=i.info.grid,u=new v;u.index=r.index,u.setAttribute(`position`,r.getAttribute(`position`)),this.tiles=new T(new Float32Array(4500),3),this.edges=new T(new Float32Array(6e3),4),u.setAttribute(`aTile`,this.tiles),u.setAttribute(`aEdge`,this.edges),u.instanceCount=0,this.mesh=new j(u,n),this.mesh.frustumCulled=!1;let d=new Uint32Array((c+1)*(l+1));for(let e=0;e<l;e++)for(let n=0;n<c;n++)d[(e+1)*(c+1)+n+1]=+!!t(e*c+n)+d[e*(c+1)+n+1]+d[(e+1)*(c+1)+n]-d[e*(c+1)+n];let f=(e,t,n,r)=>([e,n]=[Math.max(0,e),Math.min(c,n)],[t,r]=[Math.max(0,t),Math.min(l,r)],n<=e||r<=t?0:d[r*(c+1)+n]-d[t*(c+1)+n]-d[r*(c+1)+e]+d[t*(c+1)+e]),p=(t,n,r)=>{let i=X*r,c=new ce(new k(a+t*s,so[e][0],-(o+(n+i)*s)),new k(a+(t+i)*s,so[e][1],-(o+n*s))),l={i:t,j:n,step:r,box:c,under:new ce(new k(c.min.x,-c.max.y,c.min.z),new k(c.max.x,-c.min.y,c.max.z)),some:f(t-1,n-1,t+i+2,n+i+2)>0};return l.some&&r>1&&(l.kids=[0,1].flatMap(e=>[0,1].map(a=>p(t+a*i/2,n+e*i/2,r/2)))),l};for(let e=0;e<l;e+=256)for(let t=0;t<c;t+=256)this.roots.push(p(t,e,8))}choose(e,t,n){let r=[],i=a=>{if(!a.some||!(t.intersectsBox(a.box)||t.intersectsBox(a.under)))return;let o=Math.min(a.box.distanceToPoint(e),a.under.distanceToPoint(e));if(a.kids&&o<da*X*a.step*n)for(let e of a.kids)i(e);else r.push(a)};for(let e of this.roots)i(e);let a=new Map,o=(e,t)=>e*4096+t;for(let e of r)for(let t=0;t<e.step;t++)for(let n=0;n<e.step;n++)a.set(o(e.i/X+n,e.j/X+t),e.step);let s=this.tiles.array,c=this.edges.array,l=Math.min(r.length,s.length/3);for(let e=0;e<l;e++){let t=r[e],[n,i]=[t.i/X,t.j/X],l=(e,n)=>Math.max(1,(a.get(o(e,n))??t.step)/t.step);s.set([t.i,t.j,t.step],e*3),c.set([l(n-1,i),l(n,i-1),l(n+t.step,i),l(n,i+t.step)],e*4)}this.mesh.geometry.instanceCount=l;for(let e of[this.tiles,this.edges])e.needsUpdate=!0,e.clearUpdateRanges(),e.addUpdateRange(0,l*e.itemSize)}},co=class{group=new f;skins;frustum=new C;vp=new st;uniforms;constructor(e,t,n,r,i,a){let[o,s,c,l,u]=t.info.grid,d=no(t.top,l,u),f=no(t.stump,l,u);this.uniforms={uGrid:{value:new E(o,s,c,0)},uShore:{value:f},uCells:{value:{x:l,y:u}},uDrop:{value:0},uGrain:{value:n},uBands:{value:r},uSlit:{value:i.texture},uSlitAt:{value:new E(...i.at.slice(0,4))},uSlitLevel:{value:{x:i.at[4]-1,y:i.at[4]}},uWindow:{value:new k(.16,.15,.24)},...a};let p=ro(),m=(t,n,r)=>new _({defines:{WHICH:t===`top`?0:t===`stump`?1:2},uniforms:{...e,...this.uniforms,uH:{value:n},uOther:{value:f},uLay:{value:r}},vertexShader:io,fragmentShader:oo,side:2}),h=to(t.top,l,u,c),g=to(t.stump,l,u,c,!0);this.skins=[new Q(`top`,e=>!Number.isNaN(t.top[e]),m(`top`,d,h),p,t),new Q(`stump`,()=>!0,m(`stump`,f,g),p,t),new Q(`roof`,e=>Number.isNaN(t.stump[e]),m(`roof`,d,g),p,t)];for(let e of this.skins)this.group.add(e.mesh)}update(e,t,n){this.uniforms.uDrop.value=t,this.uniforms.uSlitLevel.value.x=n,this.vp.multiplyMatrices(e.projectionMatrix,e.matrixWorldInverse),this.frustum.setFromProjectionMatrix(this.vp);let r=e.position;for(let e of this.skins)e.choose(r,this.frustum,this.uniforms.uGrid.value.z)}},lo=`
uniform float uReflect;
uniform float uPlane;
uniform float uDrop;
uniform float uFlow[7];
attribute float aFall;
attribute vec4 aRun;       // metres from the spring, across from -1 to 1, half its width, how steeply it falls
attribute vec3 aSit;       // how much it rides the mountain, its height over its own stone, how hard it lands
varying vec4 vRun;
varying float vHit;
varying float vFlow;
varying vec3 vP;
varying vec3 vMirror;
void main() {
  float gap = max(0.0, (${I.toFixed(1)} - position.x) * ${F} - uDrop);
  vec4 w = modelMatrix * vec4(position.x, ${202 .toFixed(1)} + aSit.x * gap + aSit.y + 1.2, position.z, 1.0);
  vRun = aRun;
  vHit = aSit.z;
  vFlow = uFlow[int(aFall)];
  vMirror = w.xyz;
  vP = w.xyz;
  if (uReflect > 0.5) vP.y = 2.0 * uPlane - vP.y;
  gl_Position = projectionMatrix * viewMatrix * w;
  gl_Position.z *= 0.9995;
}
`,uo=`
${i}
${ao}
uniform float uReflect;
uniform float uPlane;
uniform float uPxPerRad;
varying vec4 vRun;
varying float vHit;
varying float vFlow;
varying vec3 vP;
varying vec3 vMirror;
void main() {
  if (uReflect > 0.5 && vP.y < uPlane) discard;
  float u = vRun.x, v = vRun.y / max(0.08, sqrt(vFlow)), half_ = vRun.z, fall = smoothstep(0.25, 1.2, vRun.w);
  float px = distance(vP, cameraPosition) / uPxPerRad;
  float edge = noise2(vec2(u / 60.0, v * 0.7)) - 0.5 + (noise2(vec2(u / 9.0, v * 0.4 + 3.0)) - 0.5) * 0.6;
  // Falling, it goes fast and tears into threads; running, it lies smooth and dark in its bed.
  vec2 q = vec2(v * half_ / 9.0, u / 40.0 - uTime * mix(0.05, 0.45, fall));
  float a = noise2(q) * 0.6 + noise2(q * vec2(2.3, 2.1) + 0.37) * 0.4;
  float body = 1.0 - smoothstep(0.35, 0.8, abs(v) + edge * 0.6);
  float thread = 0.5 + 0.5 * sin(v * half_ * 0.9 + 6.0 * noise2(vec2(u / 120.0, 0.3)) + 9.0 * noise2(vec2(u / 33.0, 0.8)));
  thread = mix(thread, 0.6, smoothstep(0.5, 3.0, px));
  float white = body * mix(0.22, 0.95, fall) * smoothstep(0.25, 0.62, a) * mix(0.3, 1.0, thread);
  white = max(white, body * vHit * smoothstep(0.3, 0.75, a) * 0.8);
  // A broken apron spreads at each landing, fed by the threads above it.
  float lace = noise2(q * vec2(4.7, 2.0) + vec2(0.0, -uTime * 0.55));
  float spray = vHit * (1.0 - smoothstep(0.45, 1.0, abs(v))) * smoothstep(0.27, 0.76, lace);
  white = max(white, spray) + 0.18 * fall * body * a;
  float wet = body * 0.7;
  vec3 eye = normalize(cameraPosition - vP);
  vec3 n = normalize(vec3(eye.x, 0.35, eye.z));
  vec3 light = skyLight(n) + lampOn(vP, n);
  float cover = clamp(white, 0.0, 1.0);
  float all = 1.0 - (1.0 - cover) * (1.0 - wet);
  vec3 col = vec3(0.78, 0.79, 0.84) * light * cover + vec3(0.02, 0.02, 0.025) * light * (all - cover);
  vec3 base = cameraPosition;
  if (uReflect > 0.5) base = cameraPosition + (vMirror - cameraPosition) * ((cameraPosition.y - uPlane) / max(cameraPosition.y - vMirror.y, 1e-3));
  col = hazeTo(col, base, vP) - hazeTo(vec3(0.0), base, vP) * (1.0 - all);
  gl_FragColor = vec4(col, all) * smoothstep(0.0, 0.24, vFlow);
}
`;function es(e,t,n){let r=[],i=[],a=[],o=[],s=[];for(let[e,n]of t.entries()){let t=n.pts,c=r.length/3,l=0;for(let u=0;u<t.length;u++){let[d,f,p,m,h,g]=t[u],_=t[Math.max(0,u-1)],v=t[Math.min(t.length-1,u+1)],y=v[0]-_[0],b=v[1]-_[1],x=Math.hypot(y,b),[S,C]=x>2?[-b/x,y/x]:n.side,w=_[2]+_[3]*120,T=v[2]+v[3]*120,E=Math.abs(w-T)/Math.max(x,.5);u>0&&(l+=Math.hypot(d-t[u-1][0],f-t[u-1][1],p-t[u-1][2]));for(let t of[-1,1])r.push(d+S*h*.5*t,0,-(f+C*h*.5*t)),i.push(l,t,h*.5,E),a.push(m,p,g),s.push(e);if(u>0){let e=c+u*2;o.push(e-2,e-1,e,e,e-1,e+1)}}}let c=new le;c.setAttribute(`position`,new M(new Float32Array(r),3)),c.setAttribute(`aRun`,new M(new Float32Array(i),4)),c.setAttribute(`aSit`,new M(new Float32Array(a),3)),c.setAttribute(`aFall`,new M(new Float32Array(s),1)),c.setIndex(o);let l=new j(c,new _({uniforms:{...e,...n},vertexShader:lo,fragmentShader:uo,side:2,transparent:!0,depthWrite:!1,blending:5,blendSrc:201,blendDst:205}));return l.frustumCulled=!1,l.renderOrder=20,l}var $=14,ts=`
uniform float uReflect;
uniform float uPlane;
uniform float uDrop;
uniform float uTurn;
attribute vec4 aJack;       // x, z, radius, which
varying vec3 vP;
varying vec3 vMirror;
varying vec3 vN;
varying vec3 vL;
float gap(float x) { return max(0.0, (${I.toFixed(1)} - x) * ${F} - uDrop); }
void main() {
  float g = gap(aJack.x);
  vec3 l;
  vec3 n;
#ifdef BAR
  // One bar: out from the drum along its own bearing, at the height of a man's chest.
  float a = float(gl_InstanceID % ${$}) / ${$}.0 * 6.2832 + uTurn;
  vec3 q = position * vec3(22.0, 0.5, 0.5) + vec3(30.0 + 11.0, 1.25, 0.0);
  vec2 cs = vec2(cos(a), sin(a));
  l = vec3(q.x * cs.x - q.z * cs.y, q.y, -(q.x * cs.y + q.z * cs.x));
  n = vec3(normal.x * cs.x - normal.z * cs.y, normal.y, -(normal.x * cs.y + normal.z * cs.x));
  vL = vec3(q.x, q.y, 0.0);
#else
  l = vec3(position.x * aJack.z, (position.y + 0.5) * (g + 3.0), position.z * aJack.z);
  n = normal;
  vL = vec3(atan(position.z, position.x), l.y, aJack.w);
#endif
  vec4 w = modelMatrix * vec4(aJack.x + l.x, ${202 .toFixed(1)} + l.y, aJack.y + l.z, 1.0);
  vN = n;
  vMirror = w.xyz;
  vP = w.xyz;
  if (uReflect > 0.5) vP.y = 2.0 * uPlane - vP.y;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`,ns=`
${i}
${K}
${Z}
${sa}
uniform float uReflect;
uniform float uPlane;
uniform float uTurn;
uniform float uDrop;
uniform float uPxPerRad;
varying vec3 vP;
varying vec3 vMirror;
varying vec3 vN;
varying vec3 vL;
void main() {
  vec3 p = vP;
  if (uReflect > 0.5 && p.y < uPlane) discard;
  vec3 n = normalize(vN);
  float px = distance(p, cameraPosition) / uPxPerRad;
  vec3 w = sides(n);
  vec4 g2 = grainAt(p, w, 1.0 / 7.0, 1.3), g3 = grainAt(p, w, 1.0 / 1.3, 2.1);
  float fine = 1.0 - part(px, 0.08, 0.5);
  vec3 c;
#ifdef BAR
  // Black wood, oiled by hands.
  c = vec3(0.02, 0.014, 0.011) * (0.8 + 0.4 * g3.r);
#else
  // Courses five metres high, blocks eleven long, and the thread: one turn every nine metres up, turning with the drum.
  float round_ = vL.x * 30.0;
  float course = floor(vL.y / 5.0);
  float u = round_ + course * 4.0 + vL.z * 13.0;
  float block = abs(fract(u / 11.0) - 0.5) * 11.0, bed = abs(fract(vL.y / 5.0) - 0.5) * 5.0;
  float joint = (1.0 - smoothstep(0.05, 0.12 + px, min(5.5 - block, 2.5 - bed))) * (1.0 - part(px, 0.2, 0.9));
  float turn = fract((vL.x - uTurn) / 6.2832 + vL.y / 9.0);
  float thread = abs(turn - 0.5) * 9.0 * 2.0;
  float lip = smoothstep(0.0, 0.25 + px, thread - 1.0) * (1.0 - smoothstep(1.4, 1.6 + px, thread));
  float groove = 1.0 - smoothstep(0.6, 1.0 + px, thread);
  float tone = hash12(vec2(floor(u / 11.0), course) + vL.z * 7.0);
  c = mix(vec3(0.03, 0.03, 0.035), vec3(0.07, 0.068, 0.075), part(tone * 0.6 + g2.r * 0.6, 0.2, 1.0));
  c *= (1.0 - 0.55 * joint) * (1.0 - 0.65 * groove) * (1.0 + 0.5 * lip);
  // Worn bright where hands and bars have rubbed for ages, about the foot.
  c = mix(c, vec3(0.13, 0.12, 0.125), (1.0 - smoothstep(0.0, 3.5, vL.y)) * 0.5);
  n = normalize(n + vec3(0.0, 0.8, 0.0) * lip - vec3(0.0, 0.5, 0.0) * groove * sign(turn - 0.5));
#endif
  c *= 0.85 + 0.3 * (g3.r - 0.5) * fine + 0.2 * (g2.r - 0.5);
  float off = max(p.y - ${202 .toFixed(1)}, 4.0);
  vec3 light = slitLight(p, n) + lampsAt(p, off * 1.4) * 0.75;
  // The ring of hands walking round, each with a light, at the drum's foot.
  float d = max(p.y - ${202 .toFixed(1)} - 1.7, 0.0);
  light += vec3(1.0, 0.74, 0.52) * uLampPower * 0.5 * 10.0 / pow(d * d + 100.0, 1.0);
  light += lampOn(p, n);
  gl_FragColor = vec4(hazeTo(c * light, cameraPosition, p), 1.0);
}
`;function rs(e,t,n){let r=new T(new Float32Array(t.flatMap(([e,t,n],r)=>[e,-t,n,r])),4),i=(i,a)=>{let o=new v;o.index=i.index;for(let e of[`position`,`normal`])o.setAttribute(e,i.getAttribute(e));o.setAttribute(`aJack`,a?new T(new Float32Array(t.flatMap(([e,t,n],r)=>Array.from({length:$},()=>[e,-t,n,r]).flat())),4):r),o.instanceCount=a?t.length*$:t.length;let s=new j(o,new _({defines:a?{BAR:1}:{},uniforms:{...e,...n},vertexShader:ts,fragmentShader:ns}));return s.frustumCulled=!1,s.layers.enable(1),s},a=new f;return a.add(i(new rt(1,1,1,72,24,!0),!1),i(new ot(1,1,1),!0)),a}var is=`
${i}
${K}
uniform float uReflect;
uniform float uPxPerRad;
uniform sampler2D uMirror;
uniform sampler2D uShore;
uniform vec4 uGrid;
uniform mat4 uMirrorVP;
varying vec3 vP;
vec2 cell(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  float d1 = 9.0, d2 = 9.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 o = vec2(float(x), float(y));
    float d = length(o + hash22(i + o) * 0.8 + 0.1 - f);
    if (d < d1) { d2 = d1; d1 = d; } else d2 = min(d2, d);
  }
  return vec2(d1, d2 - d1);
}
void main() {
  if (uReflect > 0.5) discard;
  vec3 p = vP;
  vec3 v = normalize(cameraPosition - p);
  float far = distance(p, cameraPosition);
  float px = far / uPxPerRad / max(v.y, 0.03);
  // The plates, three metres or so, and their ridges, which stand just proud of the brine and break the mirror.
  vec2 c = cell(p.xz / 3.1 + texture(uGrain, p.xz / 37.0).gb * 0.6);
  float ridge = (1.0 - smoothstep(0.0, 0.05 + px * 0.25, c.y)) * (1.0 - smoothstep(0.3, 1.5, px));
  float t = texture(uGrain, p.xz / 23.0).r * 0.6 + texture(uGrain, p.xz / 211.0 + 0.3).r * 0.5;
  vec3 salt = mix(vec3(0.26, 0.25, 0.29), vec3(0.42, 0.41, 0.45), t) * (1.0 + 0.3 * ridge);
  vec3 lit = salt * panoAt(vec3(0.0, 1.0, 0.0), 7.5) * PI * 0.55 + salt * lampOn(p, vec3(0.0, 1.0, 0.0));
  // The mirror: what the eye under the lake sees along the same line.
  vec4 q = uMirrorVP * vec4(-v, 0.0);
  vec2 uv = q.xy / max(q.w, 1e-3) * 0.5 + 0.5;
  // The mirror spans the view. Only turn back to open sky outside its last texel.
  vec2 border = min(uv, 1.0 - uv);
  float in_ = step(0.0, q.w) * smoothstep(-0.035, 0.0, min(border.x, border.y));
  vec3 r = vec3(-v.x, v.y, -v.z);
  // Catspaws move across the brine, breaking the reflected lamps into short strokes.
  vec2 drift = texture(uGrain, p.xz * vec2(0.013, 0.073) + uTime * vec2(0.025, 0.08)).rg - 0.5;
  float wind = smoothstep(0.43, 0.75, texture(uGrain, p.xz / 560.0 - uTime * 0.006).r);
  vec2 ripple = drift * vec2(0.0024, 0.012) * (0.14 + 0.86 * wind) * (1.0 - smoothstep(8.0, 70.0, px));
  vec3 seen = mix(skyThrough(panoAt(r, 1.0), p, r), textureLod(uMirror, clamp(uv + ripple, 0.001, 0.999), 0.0).rgb, in_);
  float F = 0.038 + 0.962 * pow(1.0 - clamp(v.y + ripple.y, 0.0, 1.0), 4.7);
  float wet = (1.0 - 0.7 * ridge) * (0.75 + 0.25 * t);
  // The mirror has its own air in it already, all the way from the eye; the salt is hazed only from here.
  float k = F * mix(wet, 1.0, smoothstep(0.5, 0.9, F));
  vec2 cellAt = (vec2(p.x, -p.z) - uGrid.xy) / uGrid.z;
  float rock = texture(uShore, (cellAt + 0.5) / vec2(textureSize(uShore, 0))).r;
  float brine = smoothstep(-215.5, -200.0, rock + 3.0 * (t - 0.5));
  k *= 1.0 - brine * 0.78;
  lit *= 1.0 + brine * (0.6 + t);
  gl_FragColor = vec4(seen * k + hazeTo(lit, cameraPosition, p) * (1.0 - k), 1.0);
}
`,as=[2e5,3e4,6e3,1200,240,50,10,0];function os(e,t,n){let r=new j(new te(as.map(e=>new ie(e,0)),48),new _({uniforms:{...e,uGrid:n.uGrid,uShore:n.uShore,uGrain:{value:t}},vertexShader:`varying vec3 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,fragmentShader:is}));return r.frustumCulled=!1,r}var ss=-2170,cs=class e{group;voyager;rock;skins;lake;scenery;constructor(e,t,n,r,i){this.group=e,this.voyager=t,this.rock=n,this.skins=r,this.lake=i,this.scenery={group:e,singlePass:!0,shell:[e],bounds:new ne(new k(-50,1100,0),3200),basin:[0,1,0,1],waterline:0}}static async load(t,n){let i=o(`${R}light.webp`),c=o(`${R}bands.webp`);for(let e of[i.texture,c.texture])e.wrapS=e.wrapT=de,e.minFilter=e.magFilter=x,e.generateMipmaps=!1;let l=await s.load(t),u=ia(),d=aa(n),p=oa(d,n.info.jacks.map(([e,t])=>[e,t]),n.info.light),m=new co(t,n,u,c.texture,{texture:i.texture,at:n.info.light},{uLamps:{value:p.texture},uLampsAt:{value:p.at},uLampPower:{value:60},uTurn:{value:0},uFlow:{value:[]},uAnswer:{value:new k(0,0,-100)},uDawn:{value:0}}),h=new f,g=m.uniforms,_=os(t,u,g),v=new j(nn([{far:15e3,high:1050,seed:5,pass:-.06},{far:27e3,high:2500,seed:2.1,pass:-.04}]),r(t,{albedo:[.13,.115,.15]}));return v.name=`far shores`,h.add(m.group,_,v,rs(t,n.info.jacks,g),ua(t,d,n.info.jacks,g),es(t,n.info.falls,g),l.object,a(t)),new e(h,l,n,m,_)}update(e,t){let{drop:n,voyager:r}=e,i=L(ss,n),a=this.rock.info.light[4],o=i>this.rock.info.west?a-1+(i-this.rock.info.west)/30:(a-1)*Math.sqrt(Math.max(i,0)/this.rock.info.west);t.updateMatrixWorld(),this.skins.update(t,n,o);let s=this.skins.uniforms;s.uTurn.value=e.turn,s.uFlow.value=e.flow,s.uLampPower.value=60+32*e.pull,s.uDawn.value=e.after;let c=e.answers.at(-1);c&&s.uAnswer.value.set(c.at.x,c.at.z,c.born),this.lake.position.set(t.position.x,0,t.position.z);let l=this.voyager.object;l.position.set(r.x,r.y,r.z),l.rotation.set(r.pitch,r.heading,r.bank,`YXZ`),this.voyager.apply(r.pose)}},ls={...P,sky:{...P.sky,gain:1.08,tint:[1.36,.91,.7]},haze:{...P.haze,glow:[.095,.044,.022]},grade:{...P.grade,bloom:.1,exposure:1.42}},us=async(e,r,i)=>{let a=new n(e,{...t[r],shaftSteps:0,volume:.02,shadowMap:16,turns:!0,reflection:.4}),o=await cn(),s=function(e){let t=sr(e);return tt(t,di(t))}(o),c=await cs.load(a.shared,o),l=i?na(s,i):ea(s);return ut(s,l,ct,ue),a.setWorld(P,c.scenery),new ds(s,l,a,c)},ds=class{world;state;pipeline;stage;sights;dawn=0;constructor(e,t,n,r){this.world=e,this.state=t,this.pipeline=n,this.stage=r;let[i,a,o]=e.plan.rock.info.peak,s=e.plan.ears.find(e=>e.id===`crown`).at;this.sights=[u(i,o,-a),u(s.x,s.y+40,s.z)]}get ready(){return this.pipeline.ready}draw({camera:t,eye:n,pose:r,dt:i}){let{stage:a,pipeline:o}=this,{voyager:s,scene:u,time:d}=this.state;e(t,n),u.after!==this.dawn&&(this.dawn=u.after,o.relight(l(P,ls,this.dawn))),a.update({time:d,...u,voyager:{...s.at,...c(s.lie),pose:r}},t),a.voyager.light(o.renderer,o.scene),o.render(t,d,i,{x:s.at.x,z:s.at.z,heading:Math.atan2(s.lie.fwd.z,s.lie.fwd.x),onWater:s.body.touching===`water`,halfLength:2.5})}save(e){return ta(this.state,e)}};export{ds as Mountain,us as open};