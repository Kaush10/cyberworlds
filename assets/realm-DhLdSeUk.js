import{_ as e,a as t,c as n,d as r,h as i,o as a,s as o,t as s,u as c,v as l}from"./model-CGb35i-R.js";import{$ as u,A as d,An as f,Cn as p,Dt as m,Et as h,Ft as g,G as _,Jt as v,Kn as y,O as b,Ot as x,Rt as S,Tt as C,Vn as w,W as T,Xn as ee,Xt as E,Z as D,Zn as te,Zt as ne,_ as O,_r as k,ct as A,d as re,en as j,et as ie,f as ae,g as oe,gr as se,gt as M,hn as ce,ht as le,jt as ue,ln as de,mn as N,mr as et,mt as tt,p as nt,qt as rt,rt as it,sr as at,st as ot,tn as st,tr as P,v as ct,vr as lt,vt as F,wn as I,y as ut,yt as dt,zt as en}from"./boot-BevWcUnr.js";import{t as tn}from"./shot-DL5EtAew.js";import{t as nn}from"./ranges-D8wb0yht.js";var rn=Math.PI/180,L={name:`The Crystalline Conduit`,hour:`eve`,sun:{azimuth:-152*rn,elevation:-4*rn,color:[.2,.12,.13],size:.0047,disc:0,hidden:!0},ambient:[.2,.21,.32],ground:[.16,.15,.2],haze:{extinction:[1/21e3,1/18e3,1/14500],height:460,albedo:[.62,.52,.58],g:.5,glow:[.0035,.0032,.0055],cast:{toward:[2.1,1.25,.95],away:[.98,.86,1.02],close:3}},sky:{file:`sky/w3-dusk.jpg`,sunU:.5,below:2,gain:.62,tint:[.93,.93,1.08]},water:{absorb:[.55,.34,.3],scatter:[5e-4,6e-4,8e-4],ripple:0,wind:0,gust:2400,swell:{amplitude:0,length:60,heading:0},rain:0},bake:1,grade:{exposure:1.66,contrast:.22,saturation:1.13,shadows:[.86,.97,1.09],highlights:[1.15,1.01,.87],bloom:.07,vignette:.14,film:1.23}},R=.0345,z=1420,an=(e,t)=>Math.max(0,(z-e)*R-t);function on(e,t,n,r,i,a){let o=new Uint16Array(t*n),s=new Float32Array(t*n);for(let c=0;c<n;c++)for(let n=0;n<t;n++){let l=c*t+n,u=c===0?n===0?0:o[l-1]:n===0?o[l-t]:o[l-1]+o[l-t]-o[l-t-1],d=e[l]+u&65535;o[l]=d,s[l]=d===a?NaN:i+d*r}return s}function sn(e,t){let[,,,n,r]=e.grid,i=n*r,a=new Uint16Array(t),o=on(a.subarray(0,i),n,r,e.steps[0],e.bases[0],e.none),s=on(a.subarray(i,2*i),n,r,e.steps[1],e.bases[1],e.none),[c,l,u]=e.grid;for(let e=0;e<i;e++){let t=202+s[e];if(t>-13&&t<196){let r=c+e%n*u,i=l+Math.floor(e/n)*u,a=Math.atan2(i,r+50),o=21*Math.sin(19*a)+13*Math.cos(41*a)+9*Math.sin(125*a),d=Math.max(0,Math.cos(166*a+.012*t+Math.sin(39*a)))**5,f=Math.abs(Math.sin(a*20/2)),p=Math.min(1,Math.max(0,(f-.24)/.23),(t+13)/45,(196-t)/56),m=(t+o+6*Math.sin(r*.024+i*.017))/29,h=(Math.floor(m)+.5+.25*(m-Math.floor(m)))*29;s[e]=Math.min(-1,s[e]+p*(h-t+41*d)*.86)}}let[d,f]=e.centre,p=e.falls.map(e=>e.pts[e.pts.length-1]);for(let e=0;e<60;e++){let t=(e+.5)*Math.PI*2/60,i=Math.cos(t),a=Math.sin(t),o=(e,t)=>(e-d)*a-(t-f)*i;if(p.some(e=>Math.abs(o(e[0],e[1]))<112&&e[0]*i+e[1]*a>0))continue;let m=e=>Math.round((d+e*i-c)/u),h=e=>Math.round((f+e*a-l)/u),g=1500;for(;m(g)>0&&m(g)<n&&h(g)>0&&h(g)<r&&!(s[h(g)*n+m(g)]<-186);)g+=u;let _=99+85*Math.cos(5*t+.6)**2,v=63+120*Math.sin(13*t)**2,y=Math.ceil((_+63)/u),b=m(g),x=h(g);for(let e=Math.max(1,x-y);e<Math.min(r-1,x+y);e++)for(let p=Math.max(1,b-y);p<Math.min(n-1,b+y);p++){let m=e*n+p,h=c+p*u,y=l+e*u,b=(h-d)*i+(y-f)*a-g,x=o(h,y);if(b<-64||b>_||Math.abs(x)>59||s[m]>-8)continue;let S=5*Math.sin(h*.071+y*.032+7*t)+4*Math.sin(y*.113-h*.047),C=Math.abs(x-b*.11)+S,w=(1-Math.max(C/52,(b+C*.55)/_,-b/65))*3,T=Math.min(1,(w-Math.floor(w))/.62),ee=24*(Math.floor(w)+T)-12,E=v*(1-Math.max(Math.abs(b-_*.28+x*.6)/62,C/27))-4,D=Math.max(ee,E),te=Math.min(1,Math.min(p,n-1-p,e,r-1-e)/9);s[m]=Math.max(s[m],(D+14)*te-14-202)}}return{info:e,top:o,stump:s}}function cn(e,t,n,r){let i=r*Math.SQRT2,a=(t,n,r)=>{e[n]+r<e[t]&&(e[t]=e[n]+r)};for(let e=0;e<n;e++)for(let n=0;n<t;n++){let o=e*t+n;n>0&&a(o,o-1,r),e>0&&a(o,o-t,r),n>0&&e>0&&a(o,o-t-1,i),n<t-1&&e>0&&a(o,o-t+1,i)}for(let e=n-1;e>=0;e--)for(let o=t-1;o>=0;o--){let s=e*t+o;o<t-1&&a(s,s+1,r),e<n-1&&a(s,s+t,r),o<t-1&&e<n-1&&a(s,s+t+1,i),o>0&&e<n-1&&a(s,s+t-1,i)}return e}function ln(e){let[,,t,n,r]=e.info.grid,i=e.stump.map(e=>Number.isNaN(e)?.5:-.5);for(let e of[1,n,1,n,1,n]){let t=i;i=t.map((r,i)=>i<n||i>=t.length-n?r:(t[i-e]+2*r+t[i+e])/4)}return cn(i.map((e,r)=>{if(r<n||r>=i.length-n)return 1e6;let a=i[r-1],o=i[r+1],s=i[r-n],c=i[r+n];return e>0!=a>0||e>0!=o>0||e>0!=s>0||e>0!=c>0?Math.abs(e)*2*t/Math.hypot(o-a,c-s):1e6}),n,r,t).map((e,t)=>i[t]>0?e:-e)}function un(e,t,n,r){let[i,a,o,s,c]=e.info.grid,l=(n-i)/o,u=(-r-a)/o,d=Math.floor(l),f=Math.floor(u);if(d<0||f<0||d>=s-1||f>=c-1)return NaN;let p=l-d,m=u-f,h=f*s+d,g=t[h],_=t[h+1],v=t[h+s],y=t[h+s+1];return(g+(_-g)*p)*(1-m)+(v+(y-v)*p)*m}var B=`/cyberworlds/mountain/`;async function dn(e){let t=await fetch(e);if(!t.ok)throw Error(`${e}: ${t.status}`);let n=await t.arrayBuffer(),r=new Uint8Array(n,0,2);return r[0]!==31||r[1]!==139?n:new Response(new Blob([n]).stream().pipeThrough(new DecompressionStream(`gzip`))).arrayBuffer()}async function er(){let[e,t]=await Promise.all([fetch(`${B}mountain.json`).then(e=>e.json()),dn(`${B}rock.bin.gz`)]);return sn(e,t)}var V=-1e6;function tr(e,t,n){let[,,r,i,a]=e.info.grid,o=new Float32Array(t.length);for(let e=0;e<t.length;e++)o[e]=Number.isNaN(t[e])?n(e):t[e];let s=new Float32Array(o.length);for(let e=0;e<a;e++)for(let t=0;t<i;t++){let n=o[e*i+t],c=0;for(let s=-1;s<=1;s++)for(let l=-1;l<=1;l++){let u=t+l,d=e+s;if(u<0||d<0||u>=i||d>=a)continue;let f=o[d*i+u];f>V&&n>V&&(c=Math.max(c,Math.abs(f-n)/(r*Math.max(Math.abs(l),Math.abs(s),1))))}s[e*i+t]=1/Math.sqrt(1+c*c)}let c=[],l={cells:1,nx:i,ny:a,h:o};for(let e of[4,16,64]){let t=e/l.cells,n=Math.ceil(i/e),r=Math.ceil(a/e),o=new Float32Array(n*r).fill(V);for(let e=0;e<l.ny;e++)for(let r=0;r<l.nx;r++){let i=Math.floor(e/t)*n+Math.floor(r/t);o[i]=Math.max(o[i],l.h[e*l.nx+r])}c.push(l={cells:e,nx:n,ny:r,h:o})}return{h:o,k:s,high:c,out:function(e,t,n,r){return cn(e.map(e=>e>V?0:1e6),t,n,r)}(o,i,a,r)}}function nr(e,t,n,r,i,a,o){let[s,c,l,u,d]=e.info.grid,f=(e,t)=>{let n=Math.round((e-s)/l),r=Math.round((-t-c)/l);return n<0||r<0||n>=u||r>=d?-1:r*u+n},p=(e,n)=>{let r=(e-s)/l,i=(-n-c)/l,a=Math.floor(r),o=Math.floor(i);if(a<0||o<0||a>=u-1||o>=d-1)return V;let f=o*u+a,p=t.h[f],m=t.h[f+1],h=t.h[f+u],g=t.h[f+u+1];if(Math.min(p,m,h,g)<=V)return V;let _=r-a,v=i-o;return(p+(m-p)*_)*(1-v)+(h+(g-h)*_)*v};return{at:a,radius:o,is:i,near(i,a){let o=n(i.x),m=p(i.x,i.z);if(m<=V&&!r)return Object.assign(a,{x:0,y:1,z:0}),i.y-(o+e.info.bases[1]);let h=r?o-i.y:-1/0,g=f(i.x,i.z);if(m<=V&&(g<0||t.out[g]>3*l))return Object.assign(a,{x:0,y:h>0?-1:1,z:0}),Math.max(g<0?50:t.out[g]-l,h);if(m>V&&h>0)return Object.assign(a,{x:0,y:-1,z:0}),h;let _=m<=V?1/0:i.y-(o+m);if(_<=0){let e=(p(i.x+2,i.z)-p(i.x-2,i.z))/4,n=(p(i.x,i.z+2)-p(i.x,i.z-2))/4,r=Math.abs(e)<1e3&&Math.abs(n)<1e3,o=r?Math.hypot(e,1,n):1;return Object.assign(a,r?{x:-e/o,y:1/o,z:-n/o}:{x:0,y:1,z:0}),_*(g<0?1:t.k[g])}let v=Math.round((i.x-s)/l),y=Math.round((-i.z-c)/l),b=_,x={x:0,y:1,z:0};for(let e=-2;e<=2;e++)for(let a=-2;a<=2;a++){let o=v+a,f=y+e;if(o<0||f<0||o>=u||f>=d)continue;let p=t.h[f*u+o];if(p<=V)continue;let m=s+o*l,h=n(m),g={x:i.x-m,y:i.y-Math.min(Math.max(i.y,r?h:-1/0),h+p),z:i.z+c+f*l},_=Math.hypot(g.x,g.y,g.z);_<b&&_>.001&&(b=_,Object.assign(x,{x:g.x/_,y:g.y/_,z:g.z/_}))}if(Object.assign(a,x),b<=2*l)return b;let S=1.5*l;for(let e of t.high){let t=e.cells*l,n=Math.floor((i.x-s)/t),r=Math.floor((-i.z-c)/t),a=V;for(let t=-1;t<=1;t++)for(let i=-1;i<=1;i++){let o=n+i,s=r+t;o>=0&&s>=0&&o<e.nx&&s<e.ny&&(a=Math.max(a,e.h[s*e.nx+o]))}S=Math.max(S,Math.min(i.y-(o+a)-t*.08-1,t))}return Math.min(b,S)}}}var rr=e=>202+(z-e)*R;function ir(e){let[t,n,r,i,a]=e.info.grid;return nr(e,tr(e,e.stump,()=>0),()=>202,!1,`stump`,{x:t+i*r/2,y:0,z:-(n+a*r/2)},3e3)}function ar(e,t,n){let r=rr(e)+60;return{at:{x:e,y:(202+r)/2,z:-t},radius:Math.hypot(n,(r-202)/2),is:`drum`,near(i,a){let o=i.x-e,s=i.z+t,c=Math.hypot(o,s),l=c-n,u=Math.max(202-i.y,i.y-r);if(l>0&&u>0){let e=Math.hypot(l,u);return Object.assign(a,{x:o/c*(l/e),y:(i.y>r?1:-1)*(u/e),z:s/c*(l/e)}),e}return l>u?(Object.assign(a,{x:o/c,y:0,z:s/c}),l):(Object.assign(a,{x:0,y:i.y>r?1:-1,z:0}),u)}}}var H=`mountain`,U=`stump`,or=1e7,sr=e=>e/or,W={x:-50,y:0},G={z:80,y:210},cr=[{id:`instructions`,text:`The mountain floats. Find what lifts it.`},{id:`gap`,text:`A mountain, cut off at the knees and lifted. There are lamps under it.`},{id:`slit`,text:`A roof four kilometres wide, and people living under all of it.`},{id:`lent`,text:`It came down a metre while I watched. They marked the floor.`},{id:`people`,text:`I tapped the floor. Forty lamps went up, to see who it was.`},{id:`sluice`,text:`They catch a river at the lip and pour it into a drum.`},{id:`up`,text:`It went up. Two thousand metres of stone, and seven rivers with it.`},{id:`dry`,text:`Under the lip the falls are threads. The lake is not filling.`},{id:`through`,text:`The light went all the way through. They had never seen the east.`},{id:`chose`,text:`Recorded: they chose to hold it up. It cost them the rivers.`}],lr=(e,t,n)=>e.info.jacks.reduce((r,i,a)=>Math.hypot(i[0]-t,i[1]-n)<Math.hypot(e.info.jacks[r][0]-t,e.info.jacks[r][1]-n)?a:r,0);function ur(e){let t=function(e){let[t,n,r,i,a]=e.info.grid;return nr(e,tr(e,e.top,()=>V),rr,!0,`mountain`,{x:t+i*r/2,y:1300,z:-(n+a*r/2)},3300)}(e),n=ir(e),{jacks:r,falls:i}=e.info,a=[{id:U,solids:[],shapes:[n,...r.map(([e,t,n])=>ar(e,t,n))]},{id:H,pivot:{at:F(0,0,-1e7),axis:F(-1,0,0)},angle:0,solids:[],shapes:[t]}],o=lr(e,-1120,50),[s,c]=r[o],l=i[6].pts[i[6].pts.findIndex(e=>e[3]<1)],u=A(F(W.x-l[0],0,l[1]-W.y)),d=[{id:`sluice`,part:U,at:D(F(l[0],205,-l[1]),le(u,70)),job:`sluice`,latchSeconds:5,tone:233},{id:`crown`,part:U,at:F(s,208,-c+31),job:`crown`,latchSeconds:8,tone:117}],f=[{id:`slit`,at:F(W.x,262,0),half:F(2100,62,1750)}],p=-2.55,m=F(Math.cos(p),0,-Math.sin(p));return{id:`mountain`,rock:e,crown:o,parts:a,ears:d,places:f,words:cr,thermals:[{at:F(-2350,0,1e3),radius:115,high:540,rises:14}],start:{at:F(W.x+m.x*2780,b,m.z*2780),yaw:Math.atan2(m.x,m.z),mode:`skim`,pace:40},bound:{at:F(W.x,0,0),radius:6500},sun:A(F(-.88,-.07,.47))}}var dr=1,ei=5,ti=1.1,ni=.45,ri=26,K=(e,t)=>!e.story.beats.has(t)&&!!e.story.beats.add(t);function ii(e,t,n){let r=t.scene,{act:i,since:a}=t.story,o=!!t.ears.get(`crown`)?.hearing;i===`visit`?(r.creep=Math.min(ei,r.creep+dr/60*n),r.drop=o?Math.max(-50,r.drop-ti*n):Math.min(r.creep,r.drop+ni*n)):i===`after`&&(r.drop=r.creep-(r.creep+50)*M(a/ri)),r.after=i===`after`?ie(a/ri,0,1):+(i===`departed`),t.angles.set(H,sr(-r.drop));let s=o||i===`after`&&r.after<1?1:t.ears.get(`sluice`)?.hearing?.5:.08;r.pull=u(r.pull,s,1.2,n),r.turn+=r.pull*.25*n;let c=ie((r.creep-r.drop)/35,0,.92);r.flow=r.flow.map((e,r)=>u(e,r===6&&t.ears.get(`sluice`)?.hearing?0:1-c,.6,n)),r.creep-r.drop>6&&K(t,`up`)&&O(e,t,`up`),r.creep>1&&t.inside.has(`slit`)&&K(t,`lent`)&&O(e,t,`lent`),t.ears.get(`sluice`).latched&&K(t,`sluice`)&&O(e,t,`sluice`),r.after>.45&&K(t,`dry`)&&O(e,t,`dry`),r.after>=1&&K(t,`through`)&&(O(e,t,`through`),O(e,t,`chose`))}function ai(e,t){let n=t.scene;for(let r of t.events)r.kind===`signal`&&t.inside.has(`slit`)&&(n.answers=[...n.answers.filter(e=>t.time-e.born<12),{at:{...t.voyager.at},born:t.time}],ct(t,`answer`,t.voyager.at,311,.6),K(t,`people`)&&O(e,t,`people`))}var oi={position:F(-1060,224,60),gaze:A(F(-1,.04,-.05)),fov:62},q=A(F(.88,0,-.47)),si=e=>({cut:1,position:D(F(-50,218,0),le(q,3700-500*e)),gaze:A(F(-q.x,.07-.03*e,-q.z)),fov:56});function ci({story:{act:e,since:t},scene:n,ears:r}){if(e===`visit`)return r.get(`crown`).held>1.2?oi:void 0;if(!(e!==`after`||n.after>=1))return t<9?oi:si(M((t-9)/17))}var li={near:90,gone:16},ui=e=>F(ie(e.x,-2e3,2100),G.y,G.z);function di(e){let t=e.scene,n=e.voyager;if(!t.left){if(t.after<1||it(n.at,ui(n.at))>li.near)return;t.left={when:e.time,from:{...n.at}}}let r=e.time-t.left.when;n.mode=`adrift`,delete n.on;let i=r<15?4*r*r:900+120*(r-15),a=t.left.from.x+i,o=M(r/3),s=M((a-2300)/1500),c=ot(t.left.from,F(0,G.y,G.z),o).y*(1-s)+40*s,l=t.left.from.z+(G.z-t.left.from.z)*o;n.vel=F(Math.min(8*r,120),0,0),n.at=F(a,c,l),n.yaw=-Math.PI/2,r>li.gone&&K(e,`departed`)&&(e.story={...e.story,act:`departed`,since:0})}function ea(e){let{at:t}=e.voyager,n=e.time-e.scene.left.when;return{position:D(t,F(26+Math.min(n,10),4+Math.min(n,16)*.5,9)),gaze:A(F(-1,-.06+Math.min(n,16)*.012,-.28)),fov:60}}function ta(e,t){let{act:n,beats:r}=t.story;if(t.voyager.mode===`adrift`)return;if(n===`after`)return t.scene.after>=1?{id:`out`,label:`Fly into the light under the mountain`,at:ui(t.voyager.at)}:void 0;if(n!==`visit`)return;let[i,a]=r.has(`sluice`)?[`crown`,`Turn the great drum`]:[`sluice`,`Open the sluice`];return{id:i,label:a,ear:i,at:e.ears.find(e=>e.id===i).at}}function na(e){return{scene:()=>({drop:0,creep:0,turn:0,pull:.08,flow:e.rock.info.falls.map(()=>1),after:0,answers:[]}),deaf:e=>e.story.act!==`visit`,step(t,n,r,i){let a=n.scene;n.story.act===`start`&&(n.story={...n.story,act:`visit`,since:0},O(e,n,`instructions`),O(e,n,`gap`)),n.inside.has(`slit`)&&K(n,`under`)&&O(e,n,`slit`),n.events.some(e=>e.kind===`latched`&&e.ear===`crown`)&&(n.story={...n.story,act:`after`,since:0}),ii(e,n,i),ai(e,n),di(n);let o=a.left?ea(n):ci(n);o?.cut!==void 0&&o.cut!==n.shot?.cut?(n.shot=o,delete a.shots):o?n.shot=o.cut===void 0?tn(a,o,i):o:(delete n.shot,delete a.shots),n.goal=ta(e,n)}}}var ra=e=>oe(e),ia=(e,t)=>dt(e,t);function aa(e,t){let n=ra(e);if(t.act===`start`)return n;for(let e of t.beats)e!==`departed`&&n.story.beats.add(e);if(n.story={...n.story,act:`visit`,since:0},t.latches.includes(`crown`)){n.story={...n.story,act:`after`,since:1e3},n.ears.get(`crown`).latched=!0;let e=n.scene;Object.assign(e,{drop:-50,after:1,pull:.08,flow:e.flow.map(()=>.08)}),n.angles.set(H,sr(50))}return n}var J=512;function oa(e,t){let n=new Float32Array(e*e*2),r=t;for(let t=0;t<e*e;t++){r=Math.imul(r^r>>>15,739982445)+0x6d2b79f5|0;let e=(r>>>0)/4294967296*Math.PI*2;n[t*2]=Math.cos(e),n[t*2+1]=Math.sin(e)}return(t,r)=>{let i=Math.floor(t),a=Math.floor(r),o=t-i,s=r-a,c=o*o*o*(o*(o*6-15)+10),l=s*s*s*(s*(s*6-15)+10),u=(t,r)=>{let c=((a+r)%e+e)%e*e+((i+t)%e+e)%e;return n[c*2]*(o-t)+n[c*2+1]*(s-r)},d=u(0,0),f=u(1,0),p=u(0,1),m=u(1,1);return(d+(f-d)*c)*(1-l)+(p+(m-p)*c)*l}}function sa(){let e=[4,8,16,32,64,128].map((e,t)=>({p:e,n:oa(e,977+t*131),a:.55**t})),t=[12,28,60].map((e,t)=>({p:e,n:oa(e,4441+t*71),a:.6**t})),n=new Float32Array(J*J),r=new Float32Array(J*J);for(let i=0;i<J;i++)for(let a=0;a<J;a++){let o=0,s=0;for(let t of e)o+=t.a*t.n(a/J*t.p,i/J*t.p);for(let e of t)s+=e.a*(1-Math.abs(e.n(a/J*e.p,i/J*e.p)*1.6));n[i*J+a]=o,r[i*J+a]=s/2}let i=new Uint8Array(J*J*4),a=(e,t)=>n[(t+J)%J*J+(e+J)%J];for(let e=0;e<J;e++)for(let t=0;t<J;t++){let o=(e*J+t)*4,s=(a(t+1,e)-a(t-1,e))*J*.5,c=(a(t,e+1)-a(t,e-1))*J*.5;i[o]=Math.round(Math.min(1,Math.max(0,.5+n[e*J+t]*.75))*255),i[o+1]=Math.round(Math.min(1,Math.max(0,.5+s/40))*255),i[o+2]=Math.round(Math.min(1,Math.max(0,.5+c/40))*255),i[o+3]=Math.round(Math.min(1,Math.max(0,(r[e*J+t]-.35)*1.6))*255)}let o=new S(i,J,J,y,et);return o.wrapS=o.wrapT=te,o.minFilter=ce,o.magFilter=N,o.generateMipmaps=!0,o.anisotropy=8,o.needsUpdate=!0,o}var ca=`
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
`,Y={house:0,hung:1,rim:2};function X(e,t,n){let[r,i,a,o,s]=e.info.grid,c=Math.round((t-r)/a),l=Math.round((n-i)/a);return c<0||l<0||c>=o||l>=s?!1:Number.isNaN(e.stump[l*o+c])&&!Number.isNaN(e.top[l*o+c])}function la(e){let t=tt(41),{jacks:n,light:r}=e.info,i=[],a=(e,t)=>Math.min(...n.map(([n,r])=>Math.hypot(e-n,t-r)));for(let n=0,o=0;o<520&&n<4e4;n++){let n=r[0]+t()*r[2],s=r[1]+t()*r[3],c=an(n,0);if(c<9||!X(e,n,s))continue;let l=Math.min(1,(c-9)/40)*(.25+.75*Math.exp(-a(n,s)/160));if(t()>l)continue;o++;let u=5+Math.floor(t()*t()*30);for(let r=0;r<u;r++){let r=t()*Math.PI*2,a=4+t()*34,o=n+Math.cos(r)*a,l=s+Math.sin(r)*a;if(!X(e,o,l))continue;let u=t()<.22&&c>24,d=u?4+t()*Math.min(c*.3,26):1+t()*t()*Math.min(c*.4,18);i.push(o,-l,d,u?Y.hung:Y.house)}}let[o,s,c,l,u]=e.info.grid;for(let n=3;n<u-3;n+=2)for(let r=3;r<l-3;r+=2){let a=o+r*c,l=s+n*c;!X(e,a,l)||an(a,0)<5||(!X(e,a+3*c,l)||!X(e,a-3*c,l)||!X(e,a,l+3*c)||!X(e,a,l-3*c))&&t()<.2&&i.push(a,-l,1.5+t()*2,Y.rim)}let d=[];return n.forEach((e,t)=>{for(let e=0;e<28;e++)d.push(t,e/28*Math.PI*2)}),{lamps:new Float32Array(i),hands:new Float32Array(d)}}var Z=8;function ua(e,t,n){let[r,i,a,o]=n,s=Math.ceil(a/Z)+1,c=Math.ceil(o/Z)+1,l=new Float32Array(s*c),u=(e,t,n)=>{let a=(e-r)/Z,o=(t-i)/Z,u=Math.floor(a),d=Math.floor(o);if(u<0||d<0||u>=s-1||d>=c-1)return;let f=a-u,p=o-d,m=n/64;l[d*s+u]+=m*(1-f)*(1-p),l[d*s+u+1]+=m*f*(1-p),l[(d+1)*s+u]+=m*(1-f)*p,l[(d+1)*s+u+1]+=m*f*p};for(let t=0;t<e.lamps.length;t+=4)u(e.lamps[t],-e.lamps[t+1],e.lamps[t+3]===Y.rim?.6:1);for(let[e,n]of t)for(let t=0;t<28;t++)u(e+Math.cos(t/28*6.283)*40,n+Math.sin(t/28*6.283)*40,1.5);let d=(e,t)=>{let n=e.slice();for(let e=0;e<3;e++){let e=new Float32Array(n.length);for(let r=0;r<c;r++){let i=0;for(let e=-t;e<=t;e++)i+=n[r*s+Math.min(s-1,Math.max(0,e))];for(let a=0;a<s;a++)e[r*s+a]=i/(2*t+1),i+=n[r*s+Math.min(s-1,a+t+1)]-n[r*s+Math.max(0,a-t)]}let r=new Float32Array(n.length);for(let n=0;n<s;n++){let i=0;for(let r=-t;r<=t;r++)i+=e[Math.min(c-1,Math.max(0,r))*s+n];for(let a=0;a<c;a++)r[a*s+n]=i/(2*t+1),i+=e[Math.min(c-1,a+t+1)*s+n]-e[Math.max(0,a-t)*s+n]}n=r}return n},f=[d(l,1),d(l,2),d(l,4),d(l,9)],p=new Uint16Array(s*c*4);for(let e=0;e<c;e++)for(let t=0;t<s;t++)for(let n=0;n<4;n++)p[((c-1-e)*s+t)*4+n]=en.toHalfFloat(f[n][e*s+t]);let m=new S(p,s,c,y,ne);return m.minFilter=m.magFilter=N,m.needsUpdate=!0,{texture:m,at:new lt(r,i,(s-1)*Z,(c-1)*Z)}}var da=`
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
`,eo=`
${_}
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
  float gap = max(0.0, (${z.toFixed(1)} - aLamp.x) * ${R} - uDrop);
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
`,to=`
${_}
varying vec3 vCol;
varying vec3 vP;
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(c, c);
  if (r2 > 1.0) discard;
  vec3 through = hazeTo(vec3(1.0), cameraPosition, vP) - hazeTo(vec3(0.0), cameraPosition, vP);
  gl_FragColor = vec4(vCol * exp(-r2 * 2.6) * (1.0 - r2 * r2) * through, 1.0);
}
`;function no(e,t,n,r){let i=t.lamps.length/4,a=t.hands.length/2,o=new Float32Array((i+a)*4);o.set(t.lamps);for(let e=0;e<a;e++){let r=n[t.hands[e*2]];o.set([r[0],-r[1],t.hands[e*2+1],3],(i+e)*4)}let s=new x;s.setAttribute(`aLamp`,new m(o,4)),s.setAttribute(`position`,new m(new Float32Array((i+a)*3),3));let c=new w(s,new P({uniforms:{...e,...r},vertexShader:eo,fragmentShader:to,transparent:!0,blending:2,depthWrite:!1}));return c.frustumCulled=!1,c.renderOrder=30,c}var Q=32,ro=1.1,io=-9999;function ao(e,t,n,r){let i=new Uint8Array(t*n*4),a=(r,i)=>e[Math.min(n-1,Math.max(0,i))*t+Math.min(t-1,Math.max(0,r))];for(let o=0;o<n;o++)for(let n=0;n<t;n++){let s=o*t+n,c=e[s],l=s<<2>>>0;if(Number.isNaN(c)){i[l]=i[l+1]=i[l+2]=128;continue}let u=e=>Number.isNaN(e)?c:e,d=(u(a(n+1,o))-u(a(n-1,o)))/(2*r),f=(u(a(n,o+1))-u(a(n,o-1)))/(2*r),p=0;for(let[e,t]of[[3,0],[-3,0],[0,3],[0,-3],[2,2],[-2,2],[2,-2],[-2,-2]])p+=u(a(n+e,o+t));let m=p/8-c;i[l]=Math.round((Math.atan(d)/Math.PI+.5)*255),i[l+1]=Math.round((Math.atan(-f)/Math.PI+.5)*255),i[l+2]=Math.round(Math.min(1,Math.max(0,.5+m/24))*255)}let o=new S(i,t,n,y,et);return o.minFilter=o.magFilter=N,o.needsUpdate=!0,o}function oo(e,t,n){let r=new S(e.map(e=>Number.isNaN(e)?io:e),t,n,ee,rt);return r.minFilter=r.magFilter=f,r.needsUpdate=!0,r}function so(){let e=[];for(let t=0;t<33;t++)for(let n=0;n<33;n++)e.push(n,t,0);let t=[];for(let e=0;e<Q;e++)for(let n=0;n<Q;n++){let r=e*33+n;t.push(r,r+33,r+1,r+1,r+33,r+33+1)}let n=new st;return n.setAttribute(`position`,new m(new Float32Array(e),3)),n.setIndex(t),n}var co=`
uniform float uReflect;
uniform float uPlane;
uniform sampler2D uH;
uniform sampler2D uLip;     // metres inside the lip
uniform vec4 uGrid;         // west, south, metres a cell, the most the mountain has come down from today
uniform vec2 uCells;
uniform float uDrop;
uniform sampler2D uNoise2;
attribute vec3 aTile;       // first cell across and up, and cells a step
attribute vec4 aEdge;       // how many of its steps the neighbour on the west, south, east and north takes at once
varying vec3 vP;
varying vec3 vMirror;
varying vec2 vXY;
varying float vIn;
float gap(float x) { return max(0.0, (${z.toFixed(1)} - x) * ${R} - uDrop); }
float slow(vec2 p) { return textureLod(uNoise2, p * 0.125, 0.0).r - 0.5; }
float lipAt(ivec2 g) { return texelFetch(uLip, clamp(g, ivec2(0), ivec2(uCells) - 1), 0).r; }
/** Where the skin has a point of the grid, east, up and north; and whether that is inside the lip or on it. */
vec3 place(ivec2 g, out float inside) {
  vec2 xy = uGrid.xy + vec2(g) * uGrid.z;
  float lip = lipAt(g);
  // Half the longest side of any square drawn this far off: nearer the lip than that, a point stands on it.
  float cells = distance(cameraPosition, vec3(xy.x, ${202 .toFixed(1)}, -xy.y)) / (${(ro*Q).toFixed(1)} * uGrid.z);
  if (abs(lip) < 0.71 * uGrid.z * clamp(cells, 1.0, ${8 .toFixed(1)})) {
    vec2 in_ = vec2(lipAt(g + ivec2(1, 0)) - lipAt(g - ivec2(1, 0)), lipAt(g + ivec2(0, 1)) - lipAt(g - ivec2(0, 1)));
    xy -= lip * in_ / max(length(in_), 1e-3);
    lip = 0.0;
  }
  inside = step(0.0, lip);
  float h = lip == 0.0 ? ${io.toFixed(1)} : texelFetch(uH, clamp(g, ivec2(0), ivec2(uCells) - 1), 0).r;
#if WHICH == 1
  if (lip > 0.0 || h < -9000.0) h = 0.55 * slow(xy / 130.0) - 0.1;
  // On down under the lake, for the shore to be where it goes in; but no deeper than anyone sees.
  return vec3(xy.x, max(${202 .toFixed(1)} + h, -14.0), xy.y);
#else
  float sole = 2.6 * slow(xy / 90.0 + 17.0);
#if WHICH == 0
  sole = max(sole, h);
#endif
  return vec3(xy.x, ${202 .toFixed(1)} + gap(xy.x) + sole, xy.y);
#endif
}
void main() {
  ivec2 a = ivec2(position.xy);
  int step = int(aTile.z);
  ivec2 at = ivec2(aTile.xy);
  vec3 q = place(at + a * step, vIn);
  // Where the neighbour is coarser, the edge keeps to its straight lines, so the two meet with no crack.
  int m = a.x == 0 ? int(aEdge.x) : a.x == ${Q} ? int(aEdge.z) : a.y == 0 ? int(aEdge.y) : a.y == ${Q} ? int(aEdge.w) : 1;
  bool upright = a.x == 0 || a.x == ${Q};
  int k = upright ? a.y : a.x;
  if (m > 1 && k % m != 0) {
    int k0 = k - k % m;
    ivec2 b0 = upright ? ivec2(a.x, k0) : ivec2(k0, a.y), b1 = upright ? ivec2(a.x, k0 + m) : ivec2(k0 + m, a.y);
    float i0, i1;
    q = mix(place(at + b0 * step, i0), place(at + b1 * step, i1), float(k % m) / float(m));
    vIn = min(i0, i1);
  }
  vXY = q.xz;
  vec4 w = modelMatrix * vec4(q.x, q.y, -q.z, 1.0);
  vMirror = w.xyz;
  vP = w.xyz;
  if (uReflect > 0.5) vP.y = 2.0 * uPlane - vP.y;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`,lo=`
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
  float lane = exp(-pow(abs(p.z - ${G.z.toFixed(1)}) / 36.0, 2.0));
  // First the cut fills with amber light, then the narrow lane to the crown shines through it.
  float day = smoothstep(0.35, 1.0, uDawn);
  vec3 beam = vec3(2.7, 1.8, 1.25) * lane * day;
  beam += vec3(1.5, 0.72, 0.32) * day * (0.35 + side) * (1.0 - 0.5 * abs(n.y));
  return mix(uWindow, vec3(0.52, 0.34, 0.27), uDawn) * (e * (1.0 + more * 0.25) + 0.5) + beam;
}
`,uo=`
vec3 skyLight(vec3 n) {
  vec3 glowWay = normalize(vec3(uSunDir.x, 0.0, uSunDir.z));
  vec3 high = panoAt(vec3(0.0, 1.0, 0.0), 6.0), low = panoAt(normalize(glowWay + vec3(0.0, 0.12, 0.0)), 5.0), away = panoAt(normalize(-glowWay + vec3(0.0, 0.15, 0.0)), 5.0);
  float toward = dot(n, glowWay);
  // The side toward the afterglow stands in rose light, the other in the blue of its own shadow: that gives a face its bulk.
  vec3 e = high * (0.42 + 0.40 * n.y) + low * vec3(1.32, 1.0, 0.88) * pow(max(toward * 0.8 + 0.2, 0.0), 1.7) * 1.75 + away * max(-toward, 0.0) * 0.26;
  e += mix(away, low, 0.5) * max(-n.y, 0.0) * 0.6;
  return e * PI * 0.5;
}
`,es=`
${_}
${ca}
${lo}
${uo}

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

${da}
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
varying float vIn;

vec3 airPath(vec3 col, vec3 p) {
  if (uReflect < 0.5) return hazeTo(col, cameraPosition, p);
  float s = (cameraPosition.y - uPlane) / max(cameraPosition.y - vMirror.y, 1e-3);
  return hazeTo(col, cameraPosition + (vMirror - cameraPosition) * s, p);
}
vec2 cellUv(vec2 xy) { return ((xy - uGrid.xy) / uGrid.z + 0.5) / uCells; }

void main() {
  // The floor is what lies inside the lip, right to its line; out from it is the torn edge.
  bool in_ = vIn > 0.999;
#if WHICH != 1
  if (!in_) discard;
#endif
  vec3 p = vP;
  if (uReflect > 0.5 && p.y < uPlane) discard;
  vec2 uv = cellUv(vXY);
  vec4 l = texture(uLay, uv);
  float far = distance(p, cameraPosition);
  float px = far / uPxPerRad;   // metres a pixel covers
  vec3 v = normalize(cameraPosition - p);
#if WHICH == 2
  bool slab = true;
  vec3 n0 = vec3(0.0, -1.0, 0.0);
#elif WHICH == 1
  bool slab = in_;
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
  vec3 lean = leanAt(p, w, 1.0 / 260.0, 0.3) * 13.0 + leanAt(p, w, 1.0 / 37.0, 1.7) * 2.1 * f2 + leanAt(p, w, 1.0 / 5.3, 2.9) * 0.5 * f3 + leanAt(p, w, 1.0 / 0.9, 4.1) * 0.07 * f4;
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
  if (slab) light += lampsAt(p, 8.0) + lampsAt(p, 90.0);
#endif
  light += lampOn(p, n);
  gl_FragColor = vec4(airPath(c * light, p), 1.0);
}
`,ts={top:[192,2802],stump:[-20,207],roof:[192,462]},ns=class{material;mesh;tiles;edges;roots=[];constructor(e,t,n,r,i){this.material=n;let[a,o,s,c,l]=i.info.grid,u=new st;u.index=r.index,u.setAttribute(`position`,r.getAttribute(`position`)),this.tiles=new j(new Float32Array(4500),3),this.edges=new j(new Float32Array(6e3),4),u.setAttribute(`aTile`,this.tiles),u.setAttribute(`aEdge`,this.edges),u.instanceCount=0,this.mesh=new I(u,n),this.mesh.frustumCulled=!1;let d=new Uint32Array((c+1)*(l+1));for(let e=0;e<l;e++)for(let n=0;n<c;n++)d[(e+1)*(c+1)+n+1]=+!!t(e*c+n)+d[e*(c+1)+n+1]+d[(e+1)*(c+1)+n]-d[e*(c+1)+n];let f=(e,t,n,r)=>([e,n]=[Math.max(0,e),Math.min(c,n)],[t,r]=[Math.max(0,t),Math.min(l,r)],n<=e||r<=t?0:d[r*(c+1)+n]-d[t*(c+1)+n]-d[r*(c+1)+e]+d[t*(c+1)+e]),p=(t,n,r)=>{let i=Q*r,c=new C(new k(a+t*s,ts[e][0],-(o+(n+i)*s)),new k(a+(t+i)*s,ts[e][1],-(o+n*s))),l={i:t,j:n,step:r,box:c,under:new C(new k(c.min.x,-c.max.y,c.min.z),new k(c.max.x,-c.min.y,c.max.z)),some:f(t-1,n-1,t+i+2,n+i+2)>0};return l.some&&r>1&&(l.kids=[0,1].flatMap(e=>[0,1].map(a=>p(t+a*i/2,n+e*i/2,r/2)))),l};for(let e=0;e<l;e+=256)for(let t=0;t<c;t+=256)this.roots.push(p(t,e,8))}choose(e,t,n){let r=[],i=a=>{if(!a.some||!(t.intersectsBox(a.box)||t.intersectsBox(a.under)))return;let o=Math.min(a.box.distanceToPoint(e),a.under.distanceToPoint(e));if(a.kids&&o<ro*Q*a.step*n)for(let e of a.kids)i(e);else r.push(a)};for(let e of this.roots)i(e);let a=new Map,o=(e,t)=>e*4096+t;for(let e of r)for(let t=0;t<e.step;t++)for(let n=0;n<e.step;n++)a.set(o(e.i/Q+n,e.j/Q+t),e.step);let s=this.tiles.array,c=this.edges.array,l=Math.min(r.length,s.length/3);for(let e=0;e<l;e++){let t=r[e],[n,i]=[t.i/Q,t.j/Q],l=(e,n)=>Math.max(1,(a.get(o(e,n))??t.step)/t.step);s.set([t.i,t.j,t.step],e*3),c.set([l(n-1,i),l(n,i-1),l(n+t.step,i),l(n,i+t.step)],e*4)}this.mesh.geometry.instanceCount=l;for(let e of[this.tiles,this.edges])e.needsUpdate=!0,e.clearUpdateRanges(),e.addUpdateRange(0,l*e.itemSize)}},rs=class{group=new E;skins;frustum=new v;vp=new p;uniforms;constructor(e,t,n,r,i,a){let[o,s,c,l,u]=t.info.grid,d=oo(t.top,l,u),f=oo(t.stump,l,u),p=oo(ln(t),l,u);this.uniforms={uGrid:{value:new lt(o,s,c,0)},uShore:{value:f},uCells:{value:{x:l,y:u}},uDrop:{value:0},uGrain:{value:n},uBands:{value:r},uSlit:{value:i.texture},uSlitAt:{value:new lt(...i.at.slice(0,4))},uSlitLevel:{value:{x:i.at[4]-1,y:i.at[4]}},uWindow:{value:new k(.16,.15,.24)},...a};let m=so(),h=(t,n,r)=>new P({defines:{WHICH:t===`top`?0:t===`stump`?1:2},uniforms:{...e,...this.uniforms,uH:{value:n},uLip:{value:p},uLay:{value:r}},vertexShader:co,fragmentShader:es,side:2}),g=ao(t.top,l,u,c),_=ao(t.stump,l,u,c);this.skins=[new ns(`top`,e=>!Number.isNaN(t.top[e]),h(`top`,d,g),m,t),new ns(`stump`,()=>!0,h(`stump`,f,_),m,t),new ns(`roof`,e=>Number.isNaN(t.stump[e]),h(`roof`,d,_),m,t)];for(let e of this.skins)this.group.add(e.mesh)}update(e,t,n){this.uniforms.uDrop.value=t,this.uniforms.uSlitLevel.value.x=n,this.vp.multiplyMatrices(e.projectionMatrix,e.matrixWorldInverse),this.frustum.setFromProjectionMatrix(this.vp);let r=e.position;for(let e of this.skins)e.choose(r,this.frustum,this.uniforms.uGrid.value.z)}},is=`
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
  float gap = max(0.0, (${z.toFixed(1)} - position.x) * ${R} - uDrop);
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
`,as=`
${_}
${uo}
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
`;function os(e,t,n){let r=[],i=[],a=[],o=[],s=[];for(let[e,n]of t.info.falls.entries()){let c=n.pts.map((e,r)=>{let i=Math.min(6,r,n.pts.length-1-r),a=n.pts.slice(r-i,r+i+1),[o,s]=[0,1].map(e=>a.reduce((t,n)=>t+n[e],0)/a.length);return[o,s,e[3]===0?Math.max(e[2],un(t,t.stump,o,-s)||-1/0):e[2],...e.slice(3)]}),l=r.length/3,u=0;for(let t=0;t<c.length;t++){let[d,f,p,m,h,g]=c[t],_=c[Math.max(0,t-1)],v=c[Math.min(c.length-1,t+1)],y=v[0]-_[0],b=v[1]-_[1],x=Math.hypot(y,b),[S,C]=x>2?[-b/x,y/x]:n.side,w=_[2]+_[3]*120,T=v[2]+v[3]*120,ee=Math.abs(w-T)/Math.max(x,.5);t>0&&(u+=Math.hypot(d-c[t-1][0],f-c[t-1][1],p-c[t-1][2]));for(let t of[-1,1])r.push(d+S*h*.5*t,0,-(f+C*h*.5*t)),i.push(u,t,h*.5,ee),a.push(m,p,g),s.push(e);if(t>0){let e=l+t*2;o.push(e-2,e-1,e,e,e-1,e+1)}}}let c=new x;c.setAttribute(`position`,new m(new Float32Array(r),3)),c.setAttribute(`aRun`,new m(new Float32Array(i),4)),c.setAttribute(`aSit`,new m(new Float32Array(a),3)),c.setAttribute(`aFall`,new m(new Float32Array(s),1)),c.setIndex(o);let l=new I(c,new P({uniforms:{...e,...n},vertexShader:is,fragmentShader:as,side:2,transparent:!0,depthWrite:!1,blending:5,blendSrc:201,blendDst:205}));return l.frustumCulled=!1,l.renderOrder=20,l}var $=14,ss=`
uniform float uReflect;
uniform float uPlane;
uniform float uDrop;
uniform float uTurn;
attribute vec4 aJack;       // x, z, radius, which
varying vec3 vP;
varying vec3 vMirror;
varying vec3 vN;
varying vec3 vL;
float gap(float x) { return max(0.0, (${z.toFixed(1)} - x) * ${R} - uDrop); }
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
`,cs=`
${_}
${ca}
${lo}
${da}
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
`;function ls(e,t,n){let r=new j(new Float32Array(t.flatMap(([e,t,n],r)=>[e,-t,n,r])),4),i=(i,a)=>{let o=new st;o.index=i.index;for(let e of[`position`,`normal`])o.setAttribute(e,i.getAttribute(e));o.setAttribute(`aJack`,a?new j(new Float32Array(t.flatMap(([e,t,n],r)=>Array.from({length:$},()=>[e,-t,n,r]).flat())),4):r),o.instanceCount=a?t.length*$:t.length;let s=new I(o,new P({defines:a?{BAR:1}:{},uniforms:{...e,...n},vertexShader:ss,fragmentShader:cs}));return s.frustumCulled=!1,s.layers.enable(1),s},a=new E;return a.add(i(new g(1,1,1,72,1,!0),!1),i(new h(1,1,1),!0)),a}var us=`
${_}
${ca}
${o}
${a}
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
/** How high the stump stands here, eased between the places it was measured at. */
float stoneAt(vec2 xz) {
  vec2 c = (vec2(xz.x, -xz.y) - uGrid.xy) / uGrid.z, f = fract(c);
  ivec2 i = ivec2(floor(c)), last = textureSize(uShore, 0) - 1;
  vec4 h;
  for (int k = 0; k < 4; k++) h[k] = max(texelFetch(uShore, clamp(i + ivec2(k & 1, k >> 1), ivec2(0), last), 0).r, -230.0);
  return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y);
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
  // Whoever skims it sends the picture running outward in rings, and leaves a little froth on the salt.
  vec2 wg, away = -v.xz / max(length(v.xz), 1e-4);
  wakeHeight(p.xz, wg);
  float steep = length(wg), white = steep > 0.03 ? 0.6 * froth(p.xz * 2.7, px * 2.7, smoothstep(0.03, 0.2, steep)) : 0.0;
  wg *= min(1.0, 0.08 / max(steep, 1e-4)) * (1.0 - smoothstep(0.8, 5.0, px));
  float lean = dot(wg, away);
  uv += vec2(0.4 * dot(wg, vec2(-away.y, away.x)), -1.3 * lean);
  vec3 seen = mix(skyThrough(panoAt(r, 1.0), p, r), textureLod(uMirror, clamp(uv + ripple, 0.001, 0.999), 0.0).rgb, in_);
  float F = 0.038 + 0.962 * pow(1.0 - clamp(v.y + ripple.y + lean, 0.0, 1.0), 4.7);
  float wet = (1.0 - 0.7 * ridge) * (0.75 + 0.25 * t);
  // The mirror has its own air in it already, all the way from the eye; the salt is hazed only from here.
  float k = F * mix(wet, 1.0, smoothstep(0.5, 0.9, F));
  float brine = smoothstep(-215.5, -200.0, stoneAt(p.xz) + 3.0 * (t - 0.5));
  k *= 1.0 - brine * 0.78;
  lit *= 1.0 + brine * (0.6 + t) + 2.2 * white;
  k *= 1.0 - white;
  gl_FragColor = vec4(seen * k + hazeTo(lit, cameraPosition, p) * (1.0 - k), 1.0);
}
`,ds=[2e5,3e4,6e3,1200,240,50,10,0];function ec(e,t,n){let r=new I(new de(ds.map(e=>new se(e,0)),48),new P({uniforms:{...e,uGrid:n.uGrid,uShore:n.uShore,uGrain:{value:t}},vertexShader:`varying vec3 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,fragmentShader:us}));return r.frustumCulled=!1,r}var tc=-2170,nc=[{x:-2300,z:1500,y:90,round:380,speed:15,span:7,count:13},{x:-2700,z:300,y:150,round:420,speed:16,span:7,count:15},{x:2300,z:-1410,y:330,round:150,speed:15,span:9,count:25,woken:!0},{x:2440,z:-1130,y:290,round:170,speed:16,span:9,count:27,woken:!0},{x:2700,z:-200,y:480,round:520,speed:19,span:12,count:29,woken:!0},{x:3400,z:300,y:130,round:460,speed:17,span:10,count:27,woken:!0}],rc=class e{group;voyager;rock;skins;lake;waders;scenery;constructor(e,t,n,r,i,a,o){this.group=e,this.voyager=n,this.rock=r,this.skins=i,this.lake=a,this.waders=o,this.scenery={group:e,shell:t,bounds:new at(new k(-50,1100,0),3200),basin:[0,1,0,1],waterline:0,wakes:!0,mirrors:e=>n.mirrored(e)}}static async load(t,r){let i=n(`${B}light.webp`),a=n(`${B}bands.webp`);for(let e of[i.texture,a.texture])e.wrapS=e.wrapT=ue,e.minFilter=e.magFilter=N,e.generateMipmaps=!1;let o=await s.load(t),l=sa(),u=la(r),f=ua(u,r.info.jacks.map(([e,t])=>[e,t]),r.info.light),p=new rs(t,r,l,a.texture,{texture:i.texture,at:r.info.light},{uLamps:{value:f.texture},uLampsAt:{value:f.at},uLampPower:{value:60},uTurn:{value:0},uFlow:{value:[]},uAnswer:{value:new k(0,0,-100)},uDawn:{value:0}}),m=new E,h=p.uniforms,g=ec(t,l,h),v=new I(nn([{far:15e3,high:1050,seed:5,pass:-.06},{far:27e3,high:2500,seed:2.1,pass:-.04}]),T(t,{albedo:[.13,.115,.15],hills:{folds:2600,snow:1100}}));v.name=`far shores`;let y=d(t,nc,`bird`,`${_}varying vec3 vP;`,`hazeTo(vec3(0.62, 0.3, 0.29) * (panoAt(vec3(0.0, 1.0, 0.0), 6.0) * 1.4 + panoAt(normalize(vec3(uSunDir.x, 0.12, uSunDir.z)), 5.0) * (0.5 + 0.7 * abs(n.x))), cameraPosition, vP)`),b=no(t,u,r.info.jacks,h),x=c(t);return m.add(y.mesh,p.group,g,v,ls(t,r.info.jacks,h),b,os(t,r,h),o.object,x),new e(m,[p.group,v,b,x],o,r,p,g,y)}update(e,t){let{drop:n,voyager:r}=e,i=an(tc,n),a=this.rock.info.light[4],o=i>this.rock.info.west?a-1+(i-this.rock.info.west)/30:(a-1)*Math.sqrt(Math.max(i,0)/this.rock.info.west);t.updateMatrixWorld(),this.skins.update(t,n,o);let s=this.skins.uniforms;s.uTurn.value=e.turn,s.uFlow.value=e.flow,s.uLampPower.value=60+32*e.pull,s.uDawn.value=e.after,this.waders.wake(e.after);let c=e.answers.at(-1);c&&s.uAnswer.value.set(c.at.x,c.at.z,c.born),this.lake.position.set(t.position.x,0,t.position.z);let l=this.voyager.object;l.position.set(r.x,r.y,r.z),l.rotation.set(r.pitch,r.heading,r.bank,`YXZ`),this.voyager.apply(r.pose)}},ic={...L,sky:{...L.sky,gain:1.08,tint:[1.36,.91,.7]},haze:{...L.haze,glow:[.095,.044,.022]},grade:{...L.grade,bloom:.1,exposure:1.42}},ac=async(e,n,i)=>{let a=new t(e,{...r[n],shaftSteps:0,volume:.02,shadowMap:16,turns:!0,reflection:.35,surface:3}),o=await er(),s=function(e){let t=ur(e);return nt(t,na(t))}(o),c=await rc.load(a.shared,o),l=i?aa(s,i):ra(s);return ut(s,l,re,ae),a.setWorld(L,c.scenery),new oc(s,l,a,c)},oc=class{world;state;pipeline;stage;sights;dawn=0;constructor(e,t,n,r){this.world=e,this.state=t,this.pipeline=n,this.stage=r;let[i,a,o]=e.plan.rock.info.peak,s=e.plan.ears.find(e=>e.id===`crown`).at;this.sights=[F(i,o,-a),F(s.x,s.y+40,s.z)]}get ready(){return this.pipeline.ready}draw({camera:t,eye:n,pose:r,dt:a}){let{stage:o,pipeline:s}=this,{voyager:c,scene:u,time:d}=this.state;e(t,n),u.after!==this.dawn&&(this.dawn=u.after,s.relight(i(L,ic,this.dawn))),o.update({time:d,...u,voyager:{...c.at,...l(c.lie),pose:r}},t),o.voyager.light(s.renderer,s.scene),s.render(t,d,a,{x:c.at.x,z:c.at.z,heading:Math.atan2(c.lie.fwd.z,c.lie.fwd.x),onWater:c.body.touching===`water`,halfLength:2.5})}save(e){return ia(this.state,e)}};export{oc as Mountain,ac as open};