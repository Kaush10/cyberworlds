import{C as e,_ as t,a as n,g as r,i,m as a,o,p as s,t as c,w as l,x as u}from"./model-B9WcRgqV.js";import{$ as d,At as f,D as p,Dn as m,E as h,Ft as g,G as _,Gn as v,Ht as y,M as b,Mt as x,On as S,Pn as C,Qt as ee,Sr as w,T,Un as te,Ut as ne,Xn as re,Z as E,Zt as ie,_t as D,an as ae,ar as O,b as oe,ct as k,dr as se,en as ce,er as le,et as A,gt as j,ht as M,in as ue,it as de,jt as N,kt as et,mt as tt,nt,ot as rt,rt as P,st as it,tn as at,tr as ot,vn as st,vr as ct,w as lt,x as ut,xr as F,xt as dt,y as en,yn as tn,yt as I,zt as nn}from"./index-FMqUicnG.js";import{t as rn}from"./shot-ghd64hJc.js";import{t as an}from"./ranges-Bedr9ZGA.js";var on=Math.PI/180,L={name:`The Crystalline Conduit`,hour:`eve`,sun:{azimuth:-152*on,elevation:-4*on,color:[.2,.12,.13],size:.0047,disc:0,hidden:!0},ambient:[.2,.21,.32],ground:[.16,.15,.2],haze:{extinction:[1/21e3,1/18e3,1/14500],height:460,albedo:[.62,.52,.58],g:.5,glow:[.0035,.0032,.0055],cast:{toward:[2.1,1.25,.95],away:[.98,.86,1.02],close:3}},sky:{file:`sky/w3-dusk.jpg`,sunU:.5,below:2,gain:.62,tint:[.93,.93,1.08]},water:{absorb:[.55,.34,.3],scatter:[5e-4,6e-4,8e-4],ripple:0,wind:0,gust:2400,swell:{amplitude:0,length:60,heading:0},rain:0},bake:1,grade:{exposure:1.66,contrast:.22,saturation:1.13,shadows:[.86,.97,1.09],highlights:[1.15,1.01,.87],bloom:.07,vignette:.14,film:1.23}},R=.0345,z=1420,B=(e,t)=>Math.max(0,(z-e)*R-t);function sn(e,t,n,r,i,a){let o=new Uint16Array(t*n),s=new Float32Array(t*n);for(let c=0;c<n;c++)for(let n=0;n<t;n++){let l=c*t+n,u=c===0?n===0?0:o[l-1]:n===0?o[l-t]:o[l-1]+o[l-t]-o[l-t-1],d=e[l]+u&65535;o[l]=d,s[l]=d===a?NaN:i+d*r}return s}function cn(e,t){let[,,,n,r]=e.grid,i=n*r,a=new Uint16Array(t),o=sn(a.subarray(0,i),n,r,e.steps[0],e.bases[0],e.none),s=sn(a.subarray(i,2*i),n,r,e.steps[1],e.bases[1],e.none),[c,l,u]=e.grid;for(let e=0;e<i;e++){let t=202+s[e];if(t>-13&&t<196){let r=c+e%n*u,i=l+Math.floor(e/n)*u,a=Math.atan2(i,r+50),o=21*Math.sin(19*a)+13*Math.cos(41*a)+9*Math.sin(125*a),d=Math.max(0,Math.cos(166*a+.012*t+Math.sin(39*a)))**5,f=Math.abs(Math.sin(a*20/2)),p=Math.min(1,Math.max(0,(f-.24)/.23),(t+13)/45,(196-t)/56),m=(t+o+6*Math.sin(r*.024+i*.017))/29,h=(Math.floor(m)+.5+.25*(m-Math.floor(m)))*29;s[e]=Math.min(-1,s[e]+p*(h-t+41*d)*.86)}}let[d,f]=e.centre,p=e.falls.map(e=>e.pts[e.pts.length-1]);for(let e=0;e<60;e++){let t=(e+.5)*Math.PI*2/60,i=Math.cos(t),a=Math.sin(t),o=(e,t)=>(e-d)*a-(t-f)*i;if(p.some(e=>Math.abs(o(e[0],e[1]))<112&&e[0]*i+e[1]*a>0))continue;let m=e=>Math.round((d+e*i-c)/u),h=e=>Math.round((f+e*a-l)/u),g=1500;for(;m(g)>0&&m(g)<n&&h(g)>0&&h(g)<r&&!(s[h(g)*n+m(g)]<-186);)g+=u;let _=99+85*Math.cos(5*t+.6)**2,v=63+120*Math.sin(13*t)**2,y=Math.ceil((_+63)/u),b=m(g),x=h(g);for(let e=Math.max(1,x-y);e<Math.min(r-1,x+y);e++)for(let t=Math.max(1,b-y);t<Math.min(n-1,b+y);t++){let p=e*n+t,m=c+t*u,h=l+e*u,y=(m-d)*i+(h-f)*a-g,b=o(m,h);if(y<-64||y>_||Math.abs(b)>59||s[p]>-8)continue;let x=Math.abs(b-y*.11),S=Math.max(x/52,(y+x*.55)/_,-y/65),C=18*Math.floor((1-S)*4.1),ee=v*(1-Math.max(Math.abs(y-_*.28+b*.6)/62,x/27)),w=Math.max(C,ee)-4,T=Math.min(1,Math.min(t,n-1-t,e,r-1-e)/9);s[p]=Math.max(s[p],(w+14)*T-14-202)}}return{info:e,top:o,stump:s}}var V=`/cyberworlds/mountain/`;async function ln(e){let t=await fetch(e);if(!t.ok)throw Error(`${e}: ${t.status}`);let n=await t.arrayBuffer(),r=new Uint8Array(n,0,2);return r[0]!==31||r[1]!==139?n:new Response(new Blob([n]).stream().pipeThrough(new DecompressionStream(`gzip`))).arrayBuffer()}async function un(){let[e,t]=await Promise.all([fetch(`${V}mountain.json`).then(e=>e.json()),ln(`${V}rock.bin.gz`)]);return cn(e,t)}var H=-1e6;function dn(e,t,n){let[,,r,i,a]=e.info.grid,o=new Float32Array(t.length);for(let e=0;e<t.length;e++)o[e]=Number.isNaN(t[e])?n(e):t[e];let s=new Float32Array(o.length);for(let e=0;e<a;e++)for(let t=0;t<i;t++){let n=o[e*i+t],c=0;for(let s=-1;s<=1;s++)for(let l=-1;l<=1;l++){let u=t+l,d=e+s;if(u<0||d<0||u>=i||d>=a)continue;let f=o[d*i+u];f>H&&n>H&&(c=Math.max(c,Math.abs(f-n)/(r*Math.max(Math.abs(l),Math.abs(s),1))))}s[e*i+t]=1/Math.sqrt(1+c*c)}let c=[],l={cells:1,nx:i,ny:a,h:o};for(let e of[4,16,64]){let t=e/l.cells,n=Math.ceil(i/e),r=Math.ceil(a/e),o=new Float32Array(n*r).fill(H);for(let e=0;e<l.ny;e++)for(let r=0;r<l.nx;r++){let i=Math.floor(e/t)*n+Math.floor(r/t);o[i]=Math.max(o[i],l.h[e*l.nx+r])}c.push(l={cells:e,nx:n,ny:r,h:o})}return{h:o,k:s,high:c,out:er(o,i,a,r)}}function er(e,t,n,r){let i=new Float32Array(t*n);for(let t=0;t<i.length;t++)i[t]=e[t]>H?0:1e6;let a=r*Math.SQRT2,o=(e,t,n)=>{i[t]+n<i[e]&&(i[e]=i[t]+n)};for(let e=0;e<n;e++)for(let n=0;n<t;n++){let i=e*t+n;n>0&&o(i,i-1,r),e>0&&o(i,i-t,r),n>0&&e>0&&o(i,i-t-1,a),n<t-1&&e>0&&o(i,i-t+1,a)}for(let e=n-1;e>=0;e--)for(let i=t-1;i>=0;i--){let s=e*t+i;i<t-1&&o(s,s+1,r),e<n-1&&o(s,s+t,r),i<t-1&&e<n-1&&o(s,s+t+1,a),i>0&&e<n-1&&o(s,s+t-1,a)}return i}function tr(e,t,n,r,i,a,o){let[s,c,l,u,d]=e.info.grid,f=(e,t)=>{let n=Math.round((e-s)/l),r=Math.round((-t-c)/l);return n<0||r<0||n>=u||r>=d?-1:r*u+n},p=(e,n)=>{let r=(e-s)/l,i=(-n-c)/l,a=Math.floor(r),o=Math.floor(i);if(a<0||o<0||a>=u-1||o>=d-1)return H;let f=o*u+a,p=t.h[f],m=t.h[f+1],h=t.h[f+u],g=t.h[f+u+1];if(Math.min(p,m,h,g)<=H)return H;let _=r-a,v=i-o;return(p+(m-p)*_)*(1-v)+(h+(g-h)*_)*v};return{at:a,radius:o,is:i,near(i,a){let o=n(i.x),m=p(i.x,i.z);if(m<=H&&!r)return Object.assign(a,{x:0,y:1,z:0}),i.y-(o+e.info.bases[1]);let h=r?o-i.y:-1/0,g=f(i.x,i.z);if(m<=H&&(g<0||t.out[g]>3*l))return Object.assign(a,{x:0,y:h>0?-1:1,z:0}),Math.max(g<0?50:t.out[g]-l,h);if(m>H&&h>0)return Object.assign(a,{x:0,y:-1,z:0}),h;let _=m<=H?1/0:i.y-(o+m);if(_<=0){let e=(p(i.x+2,i.z)-p(i.x-2,i.z))/4,n=(p(i.x,i.z+2)-p(i.x,i.z-2))/4,r=Math.abs(e)<1e3&&Math.abs(n)<1e3,o=r?Math.hypot(e,1,n):1;return Object.assign(a,r?{x:-e/o,y:1/o,z:-n/o}:{x:0,y:1,z:0}),_*(g<0?1:t.k[g])}let v=Math.round((i.x-s)/l),y=Math.round((-i.z-c)/l),b=_,x={x:0,y:1,z:0};for(let e=-2;e<=2;e++)for(let a=-2;a<=2;a++){let o=v+a,f=y+e;if(o<0||f<0||o>=u||f>=d)continue;let p=t.h[f*u+o];if(p<=H)continue;let m=s+o*l,h=n(m),g={x:i.x-m,y:i.y-Math.min(Math.max(i.y,r?h:-1/0),h+p),z:i.z+c+f*l},_=Math.hypot(g.x,g.y,g.z);_<b&&_>.001&&(b=_,Object.assign(x,{x:g.x/_,y:g.y/_,z:g.z/_}))}if(Object.assign(a,x),b<=2*l)return b;let S=1.5*l;for(let e of t.high){let t=e.cells*l,n=Math.floor((i.x-s)/t),r=Math.floor((-i.z-c)/t),a=H;for(let t=-1;t<=1;t++)for(let i=-1;i<=1;i++){let o=n+i,s=r+t;o>=0&&s>=0&&o<e.nx&&s<e.ny&&(a=Math.max(a,e.h[s*e.nx+o]))}S=Math.max(S,Math.min(i.y-(o+a)-t*.08-1,t))}return Math.min(b,S)}}}var nr=e=>202+(z-e)*R;function rr(e){let[t,n,r,i,a]=e.info.grid;return tr(e,dn(e,e.stump,()=>0),()=>202,!1,`stump`,{x:t+i*r/2,y:0,z:-(n+a*r/2)},3e3)}function ir(e,t,n){let r=nr(e)+60;return{at:{x:e,y:(202+r)/2,z:-t},radius:Math.hypot(n,(r-202)/2),is:`drum`,near(i,a){let o=i.x-e,s=i.z+t,c=Math.hypot(o,s),l=c-n,u=Math.max(202-i.y,i.y-r);if(l>0&&u>0){let e=Math.hypot(l,u);return Object.assign(a,{x:o/c*(l/e),y:(i.y>r?1:-1)*(u/e),z:s/c*(l/e)}),e}return l>u?(Object.assign(a,{x:o/c,y:0,z:s/c}),l):(Object.assign(a,{x:0,y:i.y>r?1:-1,z:0}),u)}}}var U=`mountain`,W=`stump`,ar=1e7,or=e=>e/ar,G={x:-50,y:0},K=5,q={z:80,y:210};function sr(e,t=6,n,r=0){let i=t=>e[A(t,0,e.length-1)],a=[];for(let n=0;n<e.length-1;n++){let[e,r,o,s]=[i(n-1),i(n),i(n+1),i(n+2)],c=Math.max(1,Math.round(P(r,o)/t));for(let t=0;t<c;t++){let n=t/c,i=n*n,l=i*n,u=Math.min(1,2*P(r,o)/Math.max(P(e,r)+P(o,s),.001)),d=M(D(o,e),.5*u),f=M(D(s,r),.5*u);a.push(E(E(M(r,2*l-3*i+1),M(d,l-2*i+n)),E(M(o,3*i-2*l),M(f,l-i))))}}a.push(i(e.length-1));let o=a;for(let e=0;e<(r?3:0);e++)o=o.map((e,t)=>{let n=Math.max(0,t-r),i=Math.min(o.length-1,t+r),a=Math.min(t-n,i-t);if(a===0)return e;let s=I();for(let e=t-a;e<=t+a;e++)s=E(s,o[e]);return M(s,1/(2*a+1))});return ur(n?lr(o,n):o)}function cr(e,t,n){let r=1/0,i=I();for(let a of e){let e=a.near(t,i);e<r&&(r=e,Object.assign(n,i))}return r}function lr(e,t){let n=I(),r=[...e];for(let e=0;e<4;e++)r=r.map(e=>{for(let r=0;r<8;r++){let r=cr(t,e,n);if(r>=K)break;e=E(e,M(n,K-r+.25))}return e}),e<3&&(r=r.map((e,t)=>t===0||t===r.length-1?e:M(E(E(r[t-1],r[t+1]),M(e,2)),.25)));return r}function ur(e){let t=[e[0]],n=0,r=0;for(let i=1;i<e.length-1;i++){let[a,o,s]=[e[i-1],e[i],e[i+1]];n+=Math.acos(A(de(k(D(o,a)),k(D(s,o))),-1,1)),r+=P(a,o),n<.04&&r<60||(t.push(o),n=r=0)}return t.push(e.at(-1)),t}function dr(e,t){let n=e.map(t);return e.map((t,r)=>{let i=k(D(e[Math.min(e.length-1,r+1)],e[Math.max(0,r-1)])),a=k(n.slice(Math.max(0,r-2),r+3).reduce((e,t)=>E(e,t),I()));return k(D(a,M(i,de(a,i))))})}var ei=e=>t=>{let n=I(0,1,0);return cr(e,t,n),n},J=(e,t,n)=>I(G.x+Math.cos(t)*e,n,-(G.y+Math.sin(t)*e));function ti(e,t,n,r){let[i,a,o,s,c]=e.info.grid,l=(n,r)=>{let l=G.x+Math.cos(t)*n-Math.sin(t)*r,u=G.y+Math.sin(t)*n+Math.cos(t)*r,d=Math.round((l-i)/o),f=Math.round((u-a)/o);if(d<0||f<0||d>=s||f>=c)return-999;let p=e.stump[f*s+d];return Number.isNaN(p)?0:p},u=e=>{let t=0;for(let n of[-7,0,7])for(let r=400;r<2900;r+=2)l(r,n)>=e&&(t=Math.max(t,r));return t},d=u(-1),f=u(-190)+K,p=[J(f+110,t,1.6),J(f+55,t,1.8),J(f+22,t,6),J(f+7,t,17)];for(let e=-176;e<=-8;e+=12)p.push(J(u(e)+K+1,t,202+e));p.push(J(d+2,t,205),J(d-14,t,205),J(d-45,t,204.6),J(d-80,t,204.6));let m=sr(p,6,[r]);return{id:`climb-${n}`,part:W,points:m,width:18,stop:!0,up:dr(m,ei([r])),sway:m.map(e=>e.y<8||e.y>202?3:7),sight:I(G.x,400,0)}}function ni(e,t,n){let r=e.info.falls[t].pts,i=r.findIndex(e=>e[3]<1),a=e=>I(e[0],202+e[3]*B(e[0],0)+e[2]+K,-e[1]),o=(e,t)=>Math.hypot(e[0]-t[0],e[1]-t[1]),s=i-1;for(;s>6&&r[s-6][2]-r[s][2]>o(r[s-6],r[s]);)s--;let c=a(r[s]),l=k(I(r[i][0]-G.x,0,G.y-r[i][1])),u=(e,t,n)=>r.slice(e,t).filter((e,t,r)=>t%n===0||t===r.length-1).map(a),d=[n.mountain,n.stump],f=e=>Math.min(cr(d,e,I()),n.mountain.near(E(e,I(0,-50,0)),I())),p=(e,t)=>{for(let n=0;n<80&&f(e)<t;n++)e=E(e,M(l,2));return e},m=p(E(c,M(l,8)),K),h=a(r[0]),g=sr([E(h,E(M(k(D(h,a(r[6]))),30),M(ei([n.mountain])(h),14))),...u(0,s+1,9),m],8,[n.mountain],3).reverse(),_=u(s+2,r.length,4).filter(e=>e.y>30).map(e=>p(e,18)),v=_.at(-1)??m,y=[[18,9],[44,3],[80,2],[130,1.8]].map(([e,t])=>E(I(v.x,t,v.z),M(l,e))),b=sr([m,..._,...y],6,d,3),x=e=>A(e[4]*.35,3,22),S=(e,t,n)=>{let i=0,a=e.map((t,n)=>i+=n?P(t,e[n-1]):0);return e.map((i,o)=>1+(x(r[Math.round(t+(n-t)*o/Math.max(e.length-1,1))])-1)*A(a[o]/80,0,1))},C=I(G.x,300,0);return[{id:`fall-${t}-high`,part:U,points:g,width:18,stop:!0,up:dr(g,e=>k(E(ei([n.mountain])(e),I(0,3*A(1-P(e,m)/60,0,1),0)))),sway:S(g,s,0),sight:C},{id:`fall-${t}-low`,part:W,points:b,width:18,up:dr(b,()=>k(E(l,I(0,1,0)))),sway:S(b,s,r.length-1),sight:C}]}function ri(e,t){let[n,r,i]=e.info.jacks[t],a=i+K+1,o=(B(n,0)-26)/24,s=[],c=[];for(let e=0;e<=o*Math.PI*2;e+=.12)s.push(I(n+Math.cos(e)*a,208+e/(Math.PI*2)*24,-(r+Math.sin(e)*a))),c.push(I(Math.cos(e),0,-Math.sin(e)));return{id:`thread-${t}`,part:W,points:s,width:14,up:c,sway:s.map(()=>2.5),hub:s.map(()=>0),sight:I(n,232,-r)}}function ii(e,t){let[n,r]=e.info.peak,i={x:-2420,y:60},a=[{at:I(i.x,40,-i.y),speed:26,reach:70}];for(let e=1;e<=12;e++){let o=e/12,s=i.x+(n-i.x)*o,c=i.y+(r-i.y)*o,l=2400;for(;l>0&&t.near(I(s,l,-c),I())>2;)l-=Math.max(t.near(I(s,l,-c),I()),2);a.push({at:I(s,Math.max(l,nr(s))+100+40*o,-c),speed:26+4*o,reach:70})}return{id:`flank`,points:a}}var ai=[{id:`instructions`,text:`Instructions: find out what holds it up. Record what was tried.`},{id:`gap`,text:`A mountain, cut off at the knees and lifted. There are lamps under it.`},{id:`slit`,text:`A roof four kilometres wide, and people living under all of it.`},{id:`lent`,text:`It came down a metre while I watched. They marked the floor.`},{id:`people`,text:`I tapped the floor. Forty lamps went up, to see who it was.`},{id:`sluice`,text:`They catch a river at the lip and pour it into a drum.`},{id:`up`,text:`It went up. Two thousand metres of stone, and seven rivers with it.`},{id:`dry`,text:`Under the lip the falls are threads. The lake is not filling.`},{id:`through`,text:`The light went all the way through. They had never seen the east.`},{id:`chose`,text:`Recorded: they chose to hold it up. It cost them the rivers.`}],oi=(e,t,n)=>e.info.jacks.reduce((r,i,a)=>Math.hypot(i[0]-t,i[1]-n)<Math.hypot(e.info.jacks[r][0]-t,e.info.jacks[r][1]-n)?a:r,0);function si(e){let t=function(e){let[t,n,r,i,a]=e.info.grid;return tr(e,dn(e,e.top,()=>H),nr,!0,`mountain`,{x:t+i*r/2,y:1300,z:-(n+a*r/2)},3300)}(e),n=rr(e),{jacks:r,falls:i}=e.info,a=[{id:W,solids:[],shapes:[n,...r.map(([e,t,n])=>ir(e,t,n))]},{id:U,pivot:{at:I(0,0,-1e7),axis:I(-1,0,0)},angle:0,solids:[],shapes:[t]}],o=i.map(e=>{let t=e.pts[e.pts.findIndex(e=>e[3]<1)];return Math.atan2(t[1]-G.y,t[0]-G.x)}),s=Array.from({length:20},(e,t)=>Math.PI-t*Math.PI*2/20).filter(e=>o.every(t=>Math.abs(Math.atan2(Math.sin(e-t),Math.cos(e-t)))>.1)&&B(G.x+Math.cos(e)*2e3,0)>12),c=oi(e,-1120,50),l=r.map((e,t)=>t).filter(e=>B(r[e][0],0)>60&&(e===c||e%3==0)),u=[...s.map((t,r)=>ti(e,t,r,n)),...i.flatMap((r,i)=>ni(e,i,{mountain:t,stump:n})),...l.map(t=>ri(e,t))],[d,f]=r[c],p=i[6].pts[i[6].pts.findIndex(e=>e[3]<1)],m=k(I(G.x-p[0],0,p[1]-G.y)),h=[{id:`sluice`,part:W,at:E(I(p[0],205,-p[1]),M(m,70)),job:`sluice`,hold:90,tone:233},{id:`crown`,part:W,at:I(d,208,-f+31),job:`crown`,hold:120,latchSeconds:8,tone:117}],g=[{id:`slit`,at:I(G.x,262,0),half:I(2100,62,1750)}],_=s.reduce((e,t)=>Math.abs(t+2.55)<Math.abs(e+2.55)?t:e),v=u[s.indexOf(_)],[y,b]=v.points,x=k(I(y.x-b.x,0,y.z-b.z)),S=E(I(y.x,1.5,y.z),M(x,160)),C=E(S,E(M(x,2700),I(-x.z*500,10,x.x*500)));return{id:`mountain`,rock:e,crown:c,comes:{from:C,to:S},climb:v.id,parts:a,links:[{a:W,b:U,metres:0}],lines:u,ears:h,places:g,seats:[],words:ai,start:{at:C,yaw:Math.atan2(-(S.x-C.x),-(S.z-C.z)),mode:`air`},winds:[ii(e,t)],bound:{at:I(G.x,0,0),radius:6500},sun:k(I(-.88,-.07,.47))}}var ci=1,li=5,ui=1.1,di=.45,ea=42,ta=78,Y=(e,t)=>!e.story.beats.has(t)&&!!e.story.beats.add(t);function na(e,t,n){let r=k(I(n.x,0,n.z)),i=nt(r,I(0,1,0)),a=j(1-P(t,e.comes.to)/2400),o=E(t,E(M(r,-22+6*a),E(M(i,7),I(0,3.5+9*a,0)))),s=I(-700,240+120*a,0);return{position:o,gaze:k(D(s,o)),fov:54+6*a}}function ra(e,t,n){let r=t.voyager;if(t.story.beats.has(`landed`))return!1;let i=D(e.comes.to,r.at),a=rt(i);if(a>1.5){let e=Math.min(ta,22+a*.12);return r.mode=`adrift`,r.vel=M(i,Math.min(e,a/n)/a),r.at=E(r.at,M(r.vel,n)),r.yaw=Math.atan2(-i.x,-i.z),!0}t.story.beats.add(`landed`);let o=r.body;return Object.assign(o,{x:r.at.x,y:.4,z:r.at.z,vx:r.vel.x,vy:0,vz:r.vel.z,yaw:r.yaw,mode:`skim`,touching:`water`,support:1}),r.mode=`skim`,r.since=0,!1}function ia(e,t,n){let r=t.scene,{act:i,since:a}=t.story,o=!!t.ears.get(`crown`)?.hearing;i===`visit`?(r.creep=Math.min(li,r.creep+ci/60*n),r.drop=o?Math.max(-50,r.drop-ui*n):Math.min(r.creep,r.drop+di*n)):i===`after`&&(r.drop=r.creep-(r.creep+50)*j(a/ea)),r.after=i===`after`?A(a/ea,0,1):+(i===`departed`),t.angles.set(U,or(-r.drop));let s=o||i===`after`&&r.after<1?1:t.ears.get(`sluice`)?.hearing?.5:.08;r.pull=d(r.pull,s,1.2,n),r.turn+=r.pull*.25*n;let c=A((r.creep-r.drop)/35,0,.92);r.flow=r.flow.map((e,r)=>d(e,r===6&&t.ears.get(`sluice`)?.hearing?0:1-c,.6,n)),r.creep-r.drop>6&&Y(t,`up`)&&T(e,t,`up`),r.creep>1&&t.inside.has(`slit`)&&Y(t,`lent`)&&T(e,t,`lent`),r.flow[6]<.25&&i===`visit`&&Y(t,`sluice`)&&T(e,t,`sluice`),r.after>.45&&Y(t,`dry`)&&T(e,t,`dry`),r.after>=1&&Y(t,`through`)&&(T(e,t,`through`),T(e,t,`chose`))}function aa(e,t){let n=t.scene;for(let r of t.events)r.kind===`signal`&&!r.carrier&&r.medium===`structure`&&t.inside.has(`slit`)&&(n.answers=[...n.answers.filter(e=>t.time-e.born<12),{at:{...t.voyager.at},born:t.time}],h(t,`answer`,t.voyager.at,311,.6),Y(t,`people`)&&T(e,t,`people`))}var oa=6,sa={position:I(-1060,224,60),gaze:k(I(-1,.04,-.05)),fov:62},ca={cut:1,position:I(-1650,26,4300),gaze:k(I(1250,300,-4300)),fov:52};function la(e,t){let{act:n,since:r,beats:i}=e.story,a=Math.abs(t.steer)+Math.abs(t.throttle)>.05||!!t.leap;if(n===`visit`)return(e.ears.get(`crown`)?.held??0)>1.2?sa:void 0;if(n!==`after`||i.has(`free`)||e.scene.after>=1||r>oa&&a)n===`after`&&i.add(`free`);else return r<9?sa:ca}var ua={near:90,waits:6,gone:16},da=e=>I(A(e.x,-2e3,2100),q.y,q.z);function eo(e,t,n){let r=e.scene,i=e.voyager;if(!r.left){if(r.after<1||P(i.at,da(i.at))>ua.near)return void(r.stood=0);if(r.stood+=n,!(!i.run&&r.stood>1&&(t.leap||t.throttle>.1))&&r.stood<ua.waits)return;r.left={when:e.time,from:{...i.at}}}let a=e.time-r.left.when;i.mode=`adrift`,delete i.on,delete i.run,delete i.ride;let o=a<15?4*a*a:900+120*(a-15),s=r.left.from.x+o,c=j(a/3),l=j((s-2300)/1500),u=it(r.left.from,I(0,q.y,q.z),c).y*(1-l)+40*l,d=r.left.from.z+(q.z-r.left.from.z)*c;i.vel=I(Math.min(8*a,120),0,0),i.at=I(s,u,d),i.yaw=-Math.PI/2,a>ua.gone&&Y(e,`departed`)&&(e.story={...e.story,act:`departed`,since:0})}function to(e){let{at:t}=e.voyager,n=e.time-e.scene.left.when;return{position:E(t,I(26+Math.min(n,10),4+Math.min(n,16)*.5,9)),gaze:k(I(-1,-.06+Math.min(n,16)*.012,-.28)),fov:60}}function no(e,t){let{act:n,beats:r}=t.story;if(t.voyager.mode===`adrift`||t.shot)return;if(n===`after`)return r.has(`free`)&&t.scene.after>=1?{id:`out`,at:da(t.voyager.at)}:void 0;if(n!==`visit`)return;let i=r.has(`sluice`)?`crown`:`sluice`;return{id:i,ear:i,at:e.ears.find(e=>e.id===i).at}}function ro(e){return{scene:()=>({drop:0,creep:0,turn:0,pull:.08,flow:e.rock.info.falls.map(()=>1),after:0,answers:[],guide:n(),stood:0}),deaf:e=>e.story.act!==`visit`,step(t,n,r,a){let o=n.voyager,s=n.scene;if(n.time>1.5&&Y(n,`woke`)&&T(e,n,`instructions`),n.story.act===`start`&&(n.time>22&&Y(n,`seen`)&&T(e,n,`gap`),ra(e,n,a)?n.shot=na(e,o.at,o.vel):(n.story={...n.story,act:`visit`,since:0},delete n.shot)),n.inside.has(`slit`)&&Y(n,`under`)&&T(e,n,`slit`),n.events.some(e=>e.kind===`latched`&&e.ear===`crown`)&&(n.story={...n.story,act:`after`,since:0}),ia(e,n,a),aa(e,n),eo(n,r,a),n.story.act!==`start`){let e=s.left?to(n):la(n,r);e?.cut!==void 0&&e.cut!==n.shot?.cut?(n.shot=e,delete s.shots):e?n.shot=e.cut===void 0?rn(s,e,a):e:(delete n.shot,delete s.shots)}i(e,n,s.guide,no(e,n),a)}}}var io=e=>lt(e),ao=(e,t)=>dt(e,t);function oo(e,t){let n=io(e);if(t.act===`start`)return n;for(let e of t.beats)e!==`departed`&&n.story.beats.add(e);if(n.story={...n.story,act:`visit`,since:0},n.story.beats.add(`landed`),t.latches.includes(`crown`)){n.story={...n.story,act:`after`,since:1e3},n.story.beats.add(`free`),n.ears.get(`crown`).latched=!0;let e=n.scene;Object.assign(e,{drop:-50,after:1,pull:.08,flow:e.flow.map(()=>.08)}),n.angles.set(U,or(50))}let{to:r,from:i}=e.plan.comes;return b(n.voyager,{...r,y:.4},`skim`,Math.atan2(-(r.x-i.x),-(r.z-i.z))),n}var X=512;function so(e,t){let n=new Float32Array(e*e*2),r=t;for(let t=0;t<e*e;t++){r=Math.imul(r^r>>>15,739982445)+0x6d2b79f5|0;let e=(r>>>0)/4294967296*Math.PI*2;n[t*2]=Math.cos(e),n[t*2+1]=Math.sin(e)}return(t,r)=>{let i=Math.floor(t),a=Math.floor(r),o=t-i,s=r-a,c=o*o*o*(o*(o*6-15)+10),l=s*s*s*(s*(s*6-15)+10),u=(t,r)=>{let c=((a+r)%e+e)%e*e+((i+t)%e+e)%e;return n[c*2]*(o-t)+n[c*2+1]*(s-r)},d=u(0,0),f=u(1,0),p=u(0,1),m=u(1,1);return(d+(f-d)*c)*(1-l)+(p+(m-p)*c)*l}}function co(){let e=[4,8,16,32,64,128].map((e,t)=>({p:e,n:so(e,977+t*131),a:.55**t})),t=[12,28,60].map((e,t)=>({p:e,n:so(e,4441+t*71),a:.6**t})),n=new Float32Array(X*X),r=new Float32Array(X*X);for(let i=0;i<X;i++)for(let a=0;a<X;a++){let o=0,s=0;for(let t of e)o+=t.a*t.n(a/X*t.p,i/X*t.p);for(let e of t)s+=e.a*(1-Math.abs(e.n(a/X*e.p,i/X*e.p)*1.6));n[i*X+a]=o,r[i*X+a]=s/2}let i=new Uint8Array(X*X*4),a=(e,t)=>n[(t+X)%X*X+(e+X)%X];for(let e=0;e<X;e++)for(let t=0;t<X;t++){let o=(e*X+t)*4,s=(a(t+1,e)-a(t-1,e))*X*.5,c=(a(t,e+1)-a(t,e-1))*X*.5;i[o]=Math.round(Math.min(1,Math.max(0,.5+n[e*X+t]*.75))*255),i[o+1]=Math.round(Math.min(1,Math.max(0,.5+s/40))*255),i[o+2]=Math.round(Math.min(1,Math.max(0,.5+c/40))*255),i[o+3]=Math.round(Math.min(1,Math.max(0,(r[e*X+t]-.35)*1.6))*255)}let o=new y(i,X,X,re,ct);return o.wrapS=o.wrapT=ot,o.minFilter=tn,o.magFilter=st,o.generateMipmaps=!0,o.anisotropy=8,o.needsUpdate=!0,o}var lo=`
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
`,uo={house:0,hung:1,rim:2};function Z(e,t,n){let[r,i,a,o,s]=e.info.grid,c=Math.round((t-r)/a),l=Math.round((n-i)/a);return c<0||l<0||c>=o||l>=s?!1:Number.isNaN(e.stump[l*o+c])&&!Number.isNaN(e.top[l*o+c])}function es(e){let t=tt(41),{jacks:n,light:r}=e.info,i=[],a=(e,t)=>Math.min(...n.map(([n,r])=>Math.hypot(e-n,t-r)));for(let n=0,o=0;o<520&&n<4e4;n++){let n=r[0]+t()*r[2],s=r[1]+t()*r[3],c=B(n,0);if(c<9||!Z(e,n,s))continue;let l=Math.min(1,(c-9)/40)*(.25+.75*Math.exp(-a(n,s)/160));if(t()>l)continue;o++;let u=5+Math.floor(t()*t()*30);for(let r=0;r<u;r++){let r=t()*Math.PI*2,a=4+t()*34,o=n+Math.cos(r)*a,l=s+Math.sin(r)*a;if(!Z(e,o,l))continue;let u=t()<.22&&c>24,d=u?4+t()*Math.min(c*.3,26):1+t()*t()*Math.min(c*.4,18);i.push(o,-l,d,u?uo.hung:uo.house)}}let[o,s,c,l,u]=e.info.grid;for(let n=3;n<u-3;n+=2)for(let r=3;r<l-3;r+=2){let a=o+r*c,l=s+n*c;!Z(e,a,l)||B(a,0)<5||(!Z(e,a+3*c,l)||!Z(e,a-3*c,l)||!Z(e,a,l+3*c)||!Z(e,a,l-3*c))&&t()<.2&&i.push(a,-l,1.5+t()*2,uo.rim)}let d=[];return n.forEach((e,t)=>{for(let e=0;e<28;e++)d.push(t,e/28*Math.PI*2)}),{lamps:new Float32Array(i),hands:new Float32Array(d)}}var Q=8;function ts(e,t,n){let[r,i,a,o]=n,s=Math.ceil(a/Q)+1,c=Math.ceil(o/Q)+1,l=new Float32Array(s*c),u=(e,t,n)=>{let a=(e-r)/Q,o=(t-i)/Q,u=Math.floor(a),d=Math.floor(o);if(u<0||d<0||u>=s-1||d>=c-1)return;let f=a-u,p=o-d,m=n/64;l[d*s+u]+=m*(1-f)*(1-p),l[d*s+u+1]+=m*f*(1-p),l[(d+1)*s+u]+=m*(1-f)*p,l[(d+1)*s+u+1]+=m*f*p};for(let t=0;t<e.lamps.length;t+=4)u(e.lamps[t],-e.lamps[t+1],e.lamps[t+3]===uo.rim?.6:1);for(let[e,n]of t)for(let t=0;t<28;t++)u(e+Math.cos(t/28*6.283)*40,n+Math.sin(t/28*6.283)*40,1.5);let d=(e,t)=>{let n=e.slice();for(let e=0;e<3;e++){let e=new Float32Array(n.length);for(let r=0;r<c;r++){let i=0;for(let e=-t;e<=t;e++)i+=n[r*s+Math.min(s-1,Math.max(0,e))];for(let a=0;a<s;a++)e[r*s+a]=i/(2*t+1),i+=n[r*s+Math.min(s-1,a+t+1)]-n[r*s+Math.max(0,a-t)]}let r=new Float32Array(n.length);for(let n=0;n<s;n++){let i=0;for(let r=-t;r<=t;r++)i+=e[Math.min(c-1,Math.max(0,r))*s+n];for(let a=0;a<c;a++)r[a*s+n]=i/(2*t+1),i+=e[Math.min(c-1,a+t+1)*s+n]-e[Math.max(0,a-t)*s+n]}n=r}return n},f=[d(l,1),d(l,2),d(l,4),d(l,9)],p=new Uint16Array(s*c*4);for(let e=0;e<c;e++)for(let t=0;t<s;t++)for(let n=0;n<4;n++)p[((c-1-e)*s+t)*4+n]=ne.toHalfFloat(f[n][e*s+t]);let m=new y(p,s,c,re,at);return m.minFilter=m.magFilter=st,m.needsUpdate=!0,{texture:m,at:new w(r,i,(s-1)*Q,(c-1)*Q)}}var ns=`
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
`,rs=`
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
`,is=`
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
`;function as(e,t,n,r){let i=t.lamps.length/4,a=t.hands.length/2,o=new Float32Array((i+a)*4);o.set(t.lamps);for(let e=0;e<a;e++){let r=n[t.hands[e*2]];o.set([r[0],-r[1],t.hands[e*2+1],3],(i+e)*4)}let s=new x;s.setAttribute(`aLamp`,new N(o,4)),s.setAttribute(`position`,new N(new Float32Array((i+a)*3),3));let c=new v(s,new O({uniforms:{...e,...r},vertexShader:rs,fragmentShader:is,transparent:!0,blending:2,depthWrite:!1}));return c.frustumCulled=!1,c.renderOrder=30,c}var $=32,os=1.1,ss=-9999;function cs(e,t,n,r,i){let a=new Uint8Array(t*n*4),o=(r,i)=>e[Math.min(n-1,Math.max(0,i))*t+Math.min(t-1,Math.max(0,r))];for(let s=0;s<n;s++)for(let n=0;n<t;n++){let c=s*t+n,l=e[c],u=!Number.isNaN(l),d=c<<2>>>0;if(!u){a[d]=a[d+1]=a[d+2]=128,a[d+3]=i?128:0;continue}let f=e=>Number.isNaN(e)?l:e,p=(f(o(n+1,s))-f(o(n-1,s)))/(2*r),m=(f(o(n,s+1))-f(o(n,s-1)))/(2*r),h=0;for(let[e,t]of[[3,0],[-3,0],[0,3],[0,-3],[2,2],[-2,2],[2,-2],[-2,-2]])h+=f(o(n+e,s+t));let g=h/8-l;a[d]=Math.round((Math.atan(p)/Math.PI+.5)*255),a[d+1]=Math.round((Math.atan(-m)/Math.PI+.5)*255),a[d+2]=Math.round(Math.min(1,Math.max(0,.5+g/24))*255),a[d+3]=255}let s=new y(a,t,n,re,ct);return s.minFilter=s.magFilter=st,s.needsUpdate=!0,s}function ls(e,t,n){let r=new Float32Array(e.length);for(let t=0;t<e.length;t++)r[t]=Number.isNaN(e[t])?ss:e[t];let i=new y(r,t,n,le,ie);return i.minFilter=i.magFilter=C,i.needsUpdate=!0,i}function us(){let e=[];for(let t=0;t<33;t++)for(let n=0;n<33;n++)e.push(n,t,0);let t=[];for(let e=0;e<$;e++)for(let n=0;n<$;n++){let r=e*33+n;t.push(r,r+33,r+1,r+1,r+33,r+33+1)}let n=new ae;return n.setAttribute(`position`,new N(new Float32Array(e),3)),n.setIndex(t),n}var ds=`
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
float gap(float x) { return max(0.0, (${z.toFixed(1)} - x) * ${R} - uDrop); }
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
  int m = a.x == 0 ? int(aEdge.x) : a.x == ${$} ? int(aEdge.z) : a.y == 0 ? int(aEdge.y) : a.y == ${$} ? int(aEdge.w) : 1;
  bool upright = a.x == 0 || a.x == ${$};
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
`,ec=`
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
  float lane = exp(-pow(abs(p.z - ${q.z.toFixed(1)}) / 36.0, 2.0));
  // First the cut fills with amber light, then the narrow lane to the crown shines through it.
  float day = smoothstep(0.35, 1.0, uDawn);
  vec3 beam = vec3(2.7, 1.8, 1.25) * lane * day;
  beam += vec3(0.65, 0.29, 0.11) * day * (0.35 + side) * (1.0 - 0.6 * abs(n.y));
  return mix(uWindow, vec3(0.52, 0.34, 0.27), uDawn) * e * (1.0 + more * 0.25) + beam;
}
`,tc=`
vec3 skyLight(vec3 n) {
  vec3 glowWay = normalize(vec3(uSunDir.x, 0.0, uSunDir.z));
  vec3 high = panoAt(vec3(0.0, 1.0, 0.0), 6.0), low = panoAt(normalize(glowWay + vec3(0.0, 0.12, 0.0)), 5.0), away = panoAt(normalize(-glowWay + vec3(0.0, 0.15, 0.0)), 5.0);
  float toward = dot(n, glowWay);
  // The side toward the afterglow stands in rose light, the other in the blue of its own shadow: that gives a face its bulk.
  vec3 e = high * (0.42 + 0.40 * n.y) + low * vec3(1.42, 0.98, 0.82) * pow(max(toward * 0.8 + 0.2, 0.0), 1.7) * 1.75 + away * max(-toward, 0.0) * 0.26;
  e += mix(away, low, 0.5) * max(-n.y, 0.0) * 0.6;
  return e * PI * 0.5;
}
`,nc=`
${_}
${lo}
${ec}
${tc}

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

${ns}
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
`,rc={top:[192,2802],stump:[-20,207],roof:[192,462]},ic=class{material;mesh;tiles;edges;roots=[];constructor(e,t,n,r,i){this.material=n;let[a,o,s,c,l]=i.info.grid,u=new ae;u.index=r.index,u.setAttribute(`position`,r.getAttribute(`position`)),this.tiles=new ue(new Float32Array(4500),3),this.edges=new ue(new Float32Array(6e3),4),u.setAttribute(`aTile`,this.tiles),u.setAttribute(`aEdge`,this.edges),u.instanceCount=0,this.mesh=new S(u,n),this.mesh.frustumCulled=!1;let d=new Uint32Array((c+1)*(l+1));for(let e=0;e<l;e++)for(let n=0;n<c;n++)d[(e+1)*(c+1)+n+1]=+!!t(e*c+n)+d[e*(c+1)+n+1]+d[(e+1)*(c+1)+n]-d[e*(c+1)+n];let f=(e,t,n,r)=>([e,n]=[Math.max(0,e),Math.min(c,n)],[t,r]=[Math.max(0,t),Math.min(l,r)],n<=e||r<=t?0:d[r*(c+1)+n]-d[t*(c+1)+n]-d[r*(c+1)+e]+d[t*(c+1)+e]),p=(t,n,r)=>{let i=$*r,c=new et(new F(a+t*s,rc[e][0],-(o+(n+i)*s)),new F(a+(t+i)*s,rc[e][1],-(o+n*s))),l={i:t,j:n,step:r,box:c,under:new et(new F(c.min.x,-c.max.y,c.min.z),new F(c.max.x,-c.min.y,c.max.z)),some:f(t-1,n-1,t+i+2,n+i+2)>0};return l.some&&r>1&&(l.kids=[0,1].flatMap(e=>[0,1].map(a=>p(t+a*i/2,n+e*i/2,r/2)))),l};for(let e=0;e<l;e+=256)for(let t=0;t<c;t+=256)this.roots.push(p(t,e,8))}choose(e,t,n){let r=[],i=a=>{if(!a.some||!(t.intersectsBox(a.box)||t.intersectsBox(a.under)))return;let o=Math.min(a.box.distanceToPoint(e),a.under.distanceToPoint(e));if(a.kids&&o<os*$*a.step*n)for(let e of a.kids)i(e);else r.push(a)};for(let e of this.roots)i(e);let a=new Map,o=(e,t)=>e*4096+t;for(let e of r)for(let t=0;t<e.step;t++)for(let n=0;n<e.step;n++)a.set(o(e.i/$+n,e.j/$+t),e.step);let s=this.tiles.array,c=this.edges.array,l=Math.min(r.length,s.length/3);for(let e=0;e<l;e++){let t=r[e],[n,i]=[t.i/$,t.j/$],l=(e,n)=>Math.max(1,(a.get(o(e,n))??t.step)/t.step);s.set([t.i,t.j,t.step],e*3),c.set([l(n-1,i),l(n,i-1),l(n+t.step,i),l(n,i+t.step)],e*4)}this.mesh.geometry.instanceCount=l;for(let e of[this.tiles,this.edges])e.needsUpdate=!0,e.clearUpdateRanges(),e.addUpdateRange(0,l*e.itemSize)}},ac=class{group=new ce;skins;frustum=new ee;vp=new m;uniforms;constructor(e,t,n,r,i,a){let[o,s,c,l,u]=t.info.grid,d=ls(t.top,l,u),f=ls(t.stump,l,u);this.uniforms={uGrid:{value:new w(o,s,c,0)},uShore:{value:f},uCells:{value:{x:l,y:u}},uDrop:{value:0},uGrain:{value:n},uBands:{value:r},uSlit:{value:i.texture},uSlitAt:{value:new w(...i.at.slice(0,4))},uSlitLevel:{value:{x:i.at[4]-1,y:i.at[4]}},uWindow:{value:new F(.16,.15,.24)},...a};let p=us(),m=(t,n,r)=>new O({defines:{WHICH:t===`top`?0:t===`stump`?1:2},uniforms:{...e,...this.uniforms,uH:{value:n},uOther:{value:f},uLay:{value:r}},vertexShader:ds,fragmentShader:nc,side:2}),h=cs(t.top,l,u,c),g=cs(t.stump,l,u,c,!0);this.skins=[new ic(`top`,e=>!Number.isNaN(t.top[e]),m(`top`,d,h),p,t),new ic(`stump`,()=>!0,m(`stump`,f,g),p,t),new ic(`roof`,e=>Number.isNaN(t.stump[e]),m(`roof`,d,g),p,t)];for(let e of this.skins)this.group.add(e.mesh)}update(e,t,n){this.uniforms.uDrop.value=t,this.uniforms.uSlitLevel.value.x=n,this.vp.multiplyMatrices(e.projectionMatrix,e.matrixWorldInverse),this.frustum.setFromProjectionMatrix(this.vp);let r=e.position;for(let e of this.skins)e.choose(r,this.frustum,this.uniforms.uGrid.value.z)}},oc=`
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
`,sc=`
${_}
${tc}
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
`;function cc(e,t,n){let r=[],i=[],a=[],o=[],s=[];for(let[e,n]of t.entries()){let t=n.pts,c=r.length/3,l=0;for(let u=0;u<t.length;u++){let[d,f,p,m,h,g]=t[u],_=t[Math.max(0,u-1)],v=t[Math.min(t.length-1,u+1)],y=v[0]-_[0],b=v[1]-_[1],x=Math.hypot(y,b),[S,C]=x>2?[-b/x,y/x]:n.side,ee=_[2]+_[3]*120,w=v[2]+v[3]*120,T=Math.abs(ee-w)/Math.max(x,.5);u>0&&(l+=Math.hypot(d-t[u-1][0],f-t[u-1][1],p-t[u-1][2]));for(let t of[-1,1])r.push(d+S*h*.5*t,0,-(f+C*h*.5*t)),i.push(l,t,h*.5,T),a.push(m,p,g),s.push(e);if(u>0){let e=c+u*2;o.push(e-2,e-1,e,e,e-1,e+1)}}}let c=new x;c.setAttribute(`position`,new N(new Float32Array(r),3)),c.setAttribute(`aRun`,new N(new Float32Array(i),4)),c.setAttribute(`aSit`,new N(new Float32Array(a),3)),c.setAttribute(`aFall`,new N(new Float32Array(s),1)),c.setIndex(o);let l=new S(c,new O({uniforms:{...e,...n},vertexShader:oc,fragmentShader:sc,side:2,transparent:!0,depthWrite:!1,blending:5,blendSrc:201,blendDst:205}));return l.frustumCulled=!1,l.renderOrder=20,l}var lc=14,uc=`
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
  float a = float(gl_InstanceID % ${lc}) / ${lc}.0 * 6.2832 + uTurn;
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
`,dc=`
${_}
${lo}
${ec}
${ns}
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
`;function el(e,t,n){let r=new ue(new Float32Array(t.flatMap(([e,t,n],r)=>[e,-t,n,r])),4),i=(i,a)=>{let o=new ae;o.index=i.index;for(let e of[`position`,`normal`])o.setAttribute(e,i.getAttribute(e));o.setAttribute(`aJack`,a?new ue(new Float32Array(t.flatMap(([e,t,n],r)=>Array.from({length:lc},()=>[e,-t,n,r]).flat())),4):r),o.instanceCount=a?t.length*lc:t.length;let s=new S(o,new O({defines:a?{BAR:1}:{},uniforms:{...e,...n},vertexShader:uc,fragmentShader:dc}));return s.frustumCulled=!1,s.layers.enable(1),s},a=new ce;return a.add(i(new nn(1,1,1,72,24,!0),!1),i(new f(1,1,1),!0)),a}var tl=`
${_}
${lo}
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
`;function nl(e,t,n){let r=new S(new te(4e5,4e5).rotateX(-Math.PI/2),new O({uniforms:{...e,uGrid:n.uGrid,uShore:n.uShore,uGrain:{value:t}},vertexShader:`varying vec3 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,fragmentShader:tl}));return r.frustumCulled=!1,r}var rl=-2170,il=class e{group;voyager;rock;skins;lake;scenery;constructor(e,t,n,r,i){this.group=e,this.voyager=t,this.rock=n,this.skins=r,this.lake=i,this.scenery={group:e,singlePass:!0,shell:[e],bounds:new se(new F(-50,1100,0),3200),basin:[0,1,0,1],waterline:0}}static async load(t,n){let i=a(`${V}light.webp`),o=a(`${V}bands.webp`);for(let e of[i.texture,o.texture])e.wrapS=e.wrapT=g,e.minFilter=e.magFilter=st,e.generateMipmaps=!1;let l=await c.load(t),u=co(),d=es(n),f=ts(d,n.info.jacks.map(([e,t])=>[e,t]),n.info.light),p=new ac(t,n,u,o.texture,{texture:i.texture,at:n.info.light},{uLamps:{value:f.texture},uLampsAt:{value:f.at},uLampPower:{value:60},uTurn:{value:0},uFlow:{value:[]},uAnswer:{value:new F(0,0,-100)},uDawn:{value:0}}),m=new ce,h=p.uniforms,_=nl(t,u,h),v=new S(an([{far:15e3,high:1050,seed:5,pass:-.06},{far:27e3,high:2500,seed:2.1,pass:-.04}]),s(t,{albedo:[.13,.115,.15]}));return v.name=`far shores`,m.add(p.group,_,v,el(t,n.info.jacks,h),as(t,d,n.info.jacks,h),cc(t,n.info.falls,h),l.object,r(t)),new e(m,l,n,p,_)}update(e,t){let{drop:n,voyager:r}=e,i=B(rl,n),a=this.rock.info.light[4],o=i>this.rock.info.west?a-1+(i-this.rock.info.west)/30:(a-1)*Math.sqrt(Math.max(i,0)/this.rock.info.west);t.updateMatrixWorld(),this.skins.update(t,n,o);let s=this.skins.uniforms;s.uTurn.value=e.turn,s.uFlow.value=e.flow,s.uLampPower.value=60+32*e.pull,s.uDawn.value=e.after;let c=e.answers.at(-1);c&&s.uAnswer.value.set(c.at.x,c.at.z,c.born),this.lake.position.set(t.position.x,0,t.position.z);let l=this.voyager.object;l.position.set(r.x,r.y,r.z),l.rotation.set(r.pitch,r.heading,r.bank,`YXZ`),this.voyager.apply(r.pose)}},al={...L,sky:{...L.sky,gain:1.08,tint:[1.36,.91,.7]},haze:{...L.haze,glow:[.095,.044,.022]},grade:{...L.grade,bloom:.1,exposure:1.42}},ol=async(e,n,r)=>{let i=new o(e,{...t[n],shaftSteps:0,volume:.02,shadowMap:16,turns:!0,reflection:.4}),a=await un(),s=function(e){let t=si(e);return ut(t,ro(t))}(a),c=await il.load(i.shared,a),l=r?oo(s,r):io(s);return p(s,l,en,oe),i.setWorld(L,c.scenery),new sl(s,l,i,c)},sl=class{world;state;pipeline;stage;sights;dawn=0;constructor(e,t,n,r){this.world=e,this.state=t,this.pipeline=n,this.stage=r;let[i,a,o]=e.plan.rock.info.peak,s=e.plan.ears.find(e=>e.id===`crown`).at;this.sights=[I(i,o,-a),I(s.x,s.y+40,s.z)]}get ready(){return this.pipeline.ready}draw({camera:t,eye:n,pose:r,dt:i}){let{stage:a,pipeline:o}=this,{voyager:s,scene:c,time:d}=this.state;e(t,n),c.after!==this.dawn&&(this.dawn=c.after,o.relight(u(L,al,this.dawn))),a.update({time:d,...c,voyager:{...s.at,...l(s.lie),pose:r}},t),a.voyager.light(o.renderer,o.scene),o.render(t,d,i,{x:s.at.x,z:s.at.z,heading:Math.atan2(s.lie.fwd.z,s.lie.fwd.x),onWater:s.body.touching===`water`,halfLength:2.5})}save(e){return ao(this.state,e)}};export{sl as Mountain,ol as open};