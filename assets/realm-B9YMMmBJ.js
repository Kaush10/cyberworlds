import{C as e,S as t,_ as n,a as r,c as i,d as a,f as o,g as s,i as c,l,m as u,n as d,o as f,p,r as m,s as h,t as g,u as _,v,w as y,x as b,y as x}from"./model-B9WcRgqV.js";import{A as S,At as C,B as w,C as T,Ct as E,Dn as D,E as O,En as ee,F as te,G as ne,Gn as re,H as ie,Hn as ae,Ht as oe,I as se,It as k,Jn as ce,Jt as le,Kt as ue,L as de,M as fe,Mt as pe,N as me,On as A,Pn as he,Pt as ge,Q as _e,Qt as ve,Rn as ye,S as be,Sr as xe,St as Se,T as Ce,Tn as we,Tr as Te,Tt as Ee,Un as et,V as tt,Vn as nt,X as rt,Xn as it,Xt as j,Y as M,Z as N,Zt as at,_t as ot,an as st,ar as ct,at as lt,br as ut,bt as dt,cr as ft,ct as P,dr as pt,en as F,et as mt,fr as ht,gr as gt,gt as _t,hr as vt,ht as I,in as yt,it as bt,j as xt,jt as St,k as Ct,kt as wt,mt as Tt,n as Et,nr as en,nt as tn,o as nn,or as rn,ot as an,pn as on,q as sn,qt as cn,r as ln,rt as un,sn as L,sr as dn,st as fn,tn as pn,tr as mn,vn as hn,vt as gn,w as _n,wt as vn,x as yn,xr as R,xt as bn,yn as xn,yt as z,zt as Sn}from"./index-FMqUicnG.js";import{t as Cn}from"./ranges-Bedr9ZGA.js";var B={centreY:500,outer:1500,inner:1410,depth:90,width:120},wn=50*M,Tn=10*M,V=-wn,En=-Tn;function er(e,t,n,r=V){let i=Math.cos(r),a=Math.sin(r);return z(e,t*i-n*a,t*a+n*i)}function tr(e,t=V){let n=Math.cos(t),r=Math.sin(t);return z(e.x,e.y*n+e.z*r,-e.y*r+e.z*n)}var nr=e=>-46+e*32,rr=[-1200,-900,-600,-300,0,300,600,900,1200],ir=e=>Math.sqrt(Math.max(0,B.inner**2-(e-B.centreY)**2)),ar={from:600,to:1420,point:-570,east:1330,jag:120};function or(e){if(e<=ar.from||e>=ar.to)return null;let t=(e-ar.from)/(ar.to-ar.from),n=Math.min(t/.28,(1-t)/.72);return ar.east-(ar.east-ar.point)*n**.55}var sr=Math.tan(wn),cr=1/sr,H={cx:930,r:1e3,mid:150,x0:440,x1:1390,spacing:62},lr=2.2,ur=[[-1.5,lr,8],[-7.5,8,14],[-14,14,20.5]],dr=H.mid+H.r,fr=Math.asin((H.x0-H.cx)/H.r)*H.r,pr=Math.asin((H.x1-H.cx)/H.r)*H.r,mr=1290,hr=Math.asin((mr-H.cx)/H.r)*H.r;function U(e,t,n){let r=e/H.r,i=H.r-t;return z(H.cx+i*Math.sin(r),n,-(dr-i*Math.cos(r)))}var gr=e=>z(Math.cos(e/H.r),0,-Math.sin(e/H.r)),_r=e=>z(-Math.sin(e/H.r),0,-Math.cos(e/H.r)),vr=e=>dr-H.r*Math.cos(e/H.r),yr=e=>Math.asin((e-H.cx)/H.r)*H.r,br=e=>(vr(e)*cr-10)/(1-.26*cr),xr=[[0,0],[.05,-.045],[.12,-.1],[.22,-.145],[.35,-.17],[.48,-.16],[.6,-.115],[.72,-.045],[.84,.065],[.93,.165],[1,.26]];function Sr(e){let t=Math.min(Math.max(e,0),1);for(let e=1;e<xr.length;e++)if(t<=xr[e][0]){let[n,r]=xr[e-1],[i,a]=xr[e];return r+(a-r)*(t-n)/(i-n)}return xr[xr.length-1][1]}var Cr=e=>[-.04,-.02,0,.02,.04].reduce((t,n)=>t+Sr(e+n),0)/5;function wr(e,t){return{v:e*Cr(t)+(t<.08?7*(1-t/.08)**2:0),up:1+(e-1)*t}}var Tr=e=>11.5-3*e+9*Math.exp(-e/.07)+3.5*Math.max(0,(e-.8)/.2)**2,W=[];for(let e=fr+30;e<pr-20;e+=H.spacing)H.cx+H.r*Math.sin(e/H.r)<1340&&W.push(e);var Er=W.reduce((e,t,n)=>Math.abs(t-hr-18)<Math.abs(W[e]-hr-18)?n:e,0),ei=[150,95,210,120,175,80,230,140],ti=er(0,0,-1),ni=er(0,1,0),ri=4.5,ii=3.7;function ai(e,t,n,r,i,a){return{at:e,size:i,rot:lt(t,n,r),is:a}}function oi(e,t,n,r,i,a,o){let s=gr(e),c=z(0,1,0);return ai(U(e,t,n+a/2),s,c,tn(s,c),z(r,a,i),o)}function si(e){let t=W[e],n=br(t),r=U(t,n*.26-6,n+3),i=P(N(ni,z(-Math.sin(t/H.r)*.35,0,0))),a=ei[e%ei.length];return e===Er&&(a=(606-tr(r).y)/tr(i).y),{rib:e,from:r,dir:i,length:a}}var ci=e=>5*(1-.55*e);function li(){let e=[];W.forEach((t,n)=>{let r=br(t),i=gr(t);for(let n=0;n<24;n++){let a=n/24,o=(n+1)/24,s=wr(r,a),c=wr(r,o),l=U(t,s.v,s.up),u=U(t,c.v,c.up),d=P(ot(u,l)),f=P(tn(d,i)),p=(a+o)/2,m=wr(r,p),h=(m.up+9)*sr-vr(t),g=Math.max(7,m.v-Math.min(Math.max(m.v-(46-26*p),h),m.v-7)),_=I(N(l,u),.5),v=Tr(p),y=un(l,u)+.6;for(;g>4;){let e=ot(_,I(f,g));if([-1,1].flatMap(t=>[-1,1].map(n=>N(e,N(I(i,t*v),I(d,n*y/2))))).every(e=>e.y<-e.z*cr-3))break;--g}e.push(ai(ot(_,I(f,g/2)),i,f,d,z(v*2,g,y),`rib`))}let a=U(t,r*.26-2,r),o=(e,t,n,r,o)=>ai(N(N(a,I(i,e*3.7)),N(I(ni,t),I(ti,n))),i,tn(ni,i),ni,z(4.6,r,o),`head`);for(let t of[-1,1])e.push(o(t,-4,4.5,11.5,22),o(t,12,.5,7,10));e.push(ai(N(a,N(I(ni,-1.6),I(ti,6.9))),i,tn(ni,i),ni,z(16.8,3.9,3.9),`head`));let s=si(n),c=P(tn(s.dir,ti));for(let t=0;t<3;t++){let n=s.length*t/3,r=s.length*(t+1)/3,i=ci((t+.5)/3),a=N(N(s.from,I(s.dir,(n+r)/2)),I(ti,(i-1)/2));e.push(ai(a,c,I(ti,-1),s.dir,z(2,i+1,r-n+(t<2?.4:0)),`beam`))}});let t=e=>{let t=15;for(let[n,r,i]of[[hr+18,46,46],[hr-92,15,26],[hr-190,13,22],[hr-330,16,28],[hr-500,14,22]])t=Math.max(t,15+i*Math.min(Math.max((r-Math.abs(e-n))/9,0),1));return t};for(let n=fr;n<pr;n+=12){let r=n+6,i=t(r);e.push(oi(r,(i-1.5)/2,-8.8,12.4,i+1.5,11,`quay`));let a=gr(r),o=U(r,i+7,-.8),s=U(r,i,lr),c=P(ot(s,o)),l=P(tn(c,a));e.push(ai(ot(I(N(o,s),.5),I(l,1)),a,l,c,z(12.4,2,un(o,s)),`slip`));for(let[t,,n]of ur)e.push(oi(r,(t-46)/2,n-12,12.4,t+46,12,`ledge`))}for(let t=0;t<W.length-1;t++)for(let n=1;n<=3;n++){let r=W[t]+(W[t+1]-W[t])*(n/4),i=br(r),a=gr(r),o=e=>{let t=Math.min(1,(e-1)/(i-1)),n=i*Cr(t);return Math.min(Math.max(n-(40-14*t),(e+7)*sr-vr(r)),n-9)};for(let n=0;n<8;n++){let s=18+(i+2-18)*n/8,c=18+(i+2-18)*(n+1)/8,l=U(r,o(s),s),u=U(r,o(c),c),d=P(ot(u,l)),f=P(tn(d,a));e.push(ai(ot(I(N(l,u),.5),I(f,2)),a,f,d,z((W[t+1]-W[t])/3+1,4,un(l,u)+.5),`hollow`))}}return e}function ui(e,t=2){let n=(e,t,n)=>({at:N(I(e.at,1-n),I(t.at,n)),up:P(N(I(e.up,1-n),I(t.up,n))),sway:e.sway+(t.sway-e.sway)*n,hub:e.hub+(t.hub-e.hub)*n}),r=e;for(let e=0;e<t;e++){let e=[r[0]];for(let t=0;t<r.length-1;t++)e.push(n(r[t],r[t+1],.25),n(r[t],r[t+1],.75));e.push(r[r.length-1]),r=e}return r}var di={out:17,over:64},fi=1.05,pi=-5.2,mi=e=>{let t=Math.min(1,Math.max(0,(e.y-432)/24))*Math.min(1,Math.max(0,(612-e.y)/16));return e.x>296&&e.x<904?t:0};function hi(e,t,n){let r=r=>[-1,1].every(i=>{let a=tr(N(e,N(I(t,i*n*Math.sin(r)),I(ti,n*(Math.cos(r)-1)))));return a.z<pi+-7.7*mi(a)&&rr.every(e=>Math.abs(a.x-e)>(e===0?7:3)+4||a.z<-7)}),i=0;for(;i<fi&&r(i+.05);)i+=.05;return i}var gi=30;function _i(e,t,n,r){let i=Math.hypot(n.v-t.v,n.up-t.up);return[0,1,2,3,4,5,6].map(a=>{let o=a/7,[s,c,l]=[o**3-2*o*o+o,3*o*o-2*o**3,o**3-o*o];return{at:U(e,t.v+(n.v-t.v)*c-.3*i*s+.9*i*r.v*l,t.up+(n.up-t.up)*c+.9*i*r.up*l),up:P(N(I(_r(e),o*r.up),z(0,1-o-o*r.v,0))),sway:0,hub:0}})}function vi(e,t=[]){let n=W[e],r=br(n),i=_r(n),a=z(0,1,0),o={at:U(n,46,3.8000000000000003),up:a,sway:0,hub:0},s=[];for(let e=.02;e<=1.0001;e+=e<.85?.03:.015){let t=wr(r,e-.004),a=wr(r,e+.004),c=a.v-t.v,l=a.up-t.up,u=Math.hypot(c,l),d=l/u,f=-c/u,p=wr(r,e),m=f*ri+p.up;if(m<gi)continue;s.length===0&&s.push(o,..._i(n,{v:38,up:3.8000000000000003},{v:p.v+d*ri,up:m},{v:c/u,up:l/u}));let h=(Tr(Math.min(e,.8))-2.2)*Math.min(1,Math.max(0,(e-.03)/.12));s.push({at:U(n,p.v+d*ri,m),up:P(N(I(i,d),z(0,f,0))),sway:h,hub:0})}let c=si(e),l=e=>{let t=ci(e/c.length),n=N(c.from,I(c.dir,e)),r=tr(N(n,I(ti,t+ii))),i=Math.max(0,r.z- -14.600000000000001)*mi(r),a=t/2+ii+i,o=N(n,I(ti,t+ii+i));return{at:o,up:ti,sway:a*hi(o,P(tn(c.dir,ti)),a),hub:1/a}},u=Math.max(20,bt(ot(s[s.length-1].at,c.from),c.dir)+14);for(let e=u;e<c.length-.5;e+=9)s.push(l(e));let d=U(n,r*.26+3,r-8);for(let e of s){let t=Math.min(1,Math.max(0,1-(un(e.at,d)-14)/di.over));e.at=N(e.at,I(e.up,di.out*t*t*(3-2*t)))}return s.push({...l(c.length-.5),...t.length>0?{sway:0}:{}},...t),ui(s)}var yi=(()=>{let e=[0,3,5,7,10],t=W.map((e,t)=>({i:t,h:br(e)})).sort((e,t)=>t.h-e.h),n=[];return t.forEach(({i:t},r)=>n[t]=73.42*2**((12*Math.floor(r/5)+e[r%5])/12)),n})(),bi=e=>U(W[e],br(W[e])*.26,br(W[e]));function xi(e,t=-1,n=[]){return W.map((r,i)=>{let a=vi(i,i===t?n:[]);return{id:`rib-${i}`,part:e,points:a.map(e=>e.at),up:a.map(e=>e.up),sway:a.map(e=>e.sway),hub:a.map(e=>e.hub),sight:U(W[i]+(W[i]>0?-430:430),20,0),width:6}})}function Si(e){let t=(t,n)=>{let[r,i,a]=[e[t-1],e[t],e[t+1]];if(!r||!a)return 0;let o=(i[n]-r[n])/(i[0]-r[0]),s=(a[n]-i[n])/(a[0]-i[0]);return o*s<=0?0:2*o*s/(o+s)};return{at(n){let r=0;for(;r<e.length-2&&e[r+1][0]<n;)r++;let i=e[r],a=e[r+1],o=a[0]-i[0],s=Math.min(1,Math.max(0,(n-i[0])/o));return i.slice(1).map((e,n)=>{let i=n+1,c=a[i];return e*(1+2*s)*(1-s)**2+c*s*s*(3-2*s)+o*(t(r,i)*s*(1-s)**2-t(r+1,i)*s*s*(1-s))})}}}var Ci=.45,wi=()=>({side:0,sideV:0,fore:0,foreV:0,dip:0,dipV:0,nod:0,nodV:0,yaw:0,yawV:0});function Ti(e,t,n){let r=1/Math.sqrt(t.size),i={...e},a=(e,t,i,a,o)=>{let s=a*r;return t+(s*s*(i-e)-2*o*s*t)*n},o=e.side<0?-1:1;return i.dipV-=.07*t.landed+(t.arrived?.3:0),t.arrived&&(i.sideV-=o*.9),i.nodV-=.5*t.leaned+.12*t.sped+(t.arrived?.1:0),i.yawV-=t.turned,i.sideV=a(i.side,i.sideV,t.off[1]-t.off[2]+t.idle,5.5,.42),i.foreV=a(i.fore,i.foreV,t.low*t.off[0],5.5,.42),i.dipV=a(i.dip,i.dipV,.05*(t.off[0]+t.off[1]+t.off[2])-.03*Math.abs(t.swing),6.5,.38),i.nodV=a(i.nod,i.nodV,.04*t.swing,4.2,.36),i.yawV=a(i.yaw,i.yawV,-.14*t.rate*t.upright,3.2,.42),i.side+=i.sideV*n,i.fore+=i.foreV*n,i.dip+=i.dipV*n,i.nod+=i.nodV*n,i.yaw+=i.yawV*n,i}var Ei=Math.PI/180,G={half:2.1,wide:.62,deep:.36,hip:.72,stance:.92,prop:.6,hang:.17,stride:1.4,swing:.28,order:[1/3,0,2/3],speed:.55,accel:.35,shuffle:.62,nimble:1.5,surge:.35,turnRate:.42,turnRadius:1.2,lieSeconds:9,riseSeconds:8,over:2.2,space:.25},ea=e=>Math.max(1-Math.abs(e)**2.3,0)**.62*(1-.12*e),K={rest:{tilt:-40*Ei,base:.45},walk:{tilt:-34*Ei,base:.6},tall:{tilt:74*Ei,base:.65},greet:{tilt:58*Ei,base:.65},attend:{tilt:80*Ei,base:.6},sunk:{tilt:5*Ei,base:0},bowed:{tilt:56*Ei,base:.5},seat:{tilt:24*Ei,base:.3}},ta=50*Ei,na=1,ra=e=>-G.hang*Math.sin(e),ia=G.half*Math.cos(K.greet.tilt)+ra(K.greet.tilt),aa=G.stride/3,oa=(1-G.swing)*G.stride*.5,sa=5,ca=2.5,la=340,ua=2.4,da=1/60,fa=1/12,pa=e=>to.some(t=>t.id<e.id&&(t.blockedSince>=0||t.detour)&&ba(t,e)<7)?20:2.5,ma=36,ha=e=>Math.atan2(Math.sin(e),Math.cos(e)),ga=(e,t,n)=>Math.min(n,Math.max(t,e)),_a=(e,t,n)=>{let r=ga((n-e)/(t-e),0,1);return r*r*(3-2*r)},va=e=>e-Math.floor(e),ya=e=>va(e*.618034+.13),ba=(e,t)=>Math.hypot(e.x-t.x,e.z-t.z),xa=(e,t)=>Math.hypot(e.x-t.x,t.y-3,e.z-t.z);function Sa(e,t,n,r){let i=Math.cos(n),a=Math.sin(n);return{x:e+r.x*i-r.z*a,z:t+r.x*a+r.z*i}}function Ca(e,t,n,r,i,a=1){return Sa(t,n,r,e===0?{x:i*a,z:0}:{x:0,z:(e===1?-1:1)*G.stance*a})}var wa=e=>(e<0?1:-1)*Math.max(G.prop,G.hip*G.half*Math.cos(e));function Ta(e,t=6,n=.5){let r=Sa(e.x,e.z,e.heading,{x:t,z:0});return{x:r.x,y:n,z:r.z}}function Ea(e,t,n,r){let i={x:t.x-e.x,z:t.z-e.z},a={x:r.x-n.x,z:r.z-n.z},o={x:e.x-n.x,z:e.z-n.z},s=i.x*i.x+i.z*i.z,c=a.x*a.x+a.z*a.z,l=a.x*o.x+a.z*o.z,u=i.x*o.x+i.z*o.z,d=i.x*a.x+i.z*a.z,f=s*c-d*d,p=f>1e-9?ga((d*l-u*c)/f,0,1):0,m=(d*p+l)/c;return m<0?(m=0,p=ga(-u/s,0,1)):m>1&&(m=1,p=ga((d-u)/s,0,1)),Math.hypot(e.x+i.x*p-n.x-a.x*m,e.z+i.z*p-n.z-a.z*m)}function eo(e,t){let n=e=>{let t=Math.max(0,G.half*Math.cos(e.tilt)-G.wide)*e.size,n=ra(e.tilt)*e.size;return[Sa(e.x,e.z,e.heading,{x:n-t,z:0}),Sa(e.x,e.z,e.heading,{x:n+t+1e-6,z:0})]};return Ea(...n(e),...n(t))-G.wide*(e.size+t.size)}var to=[],no=()=>!0,ro,io=new Map,ao=8,oo=5,so=(e,t)=>Math.floor(e/ao)*65536+Math.floor(t/ao),co=(e,t)=>io.get(so(e,t))??[],lo=e=>to.find(t=>t.id===e),uo=(e,t)=>Math.abs(e.x-t.x)>6||Math.abs(e.z-t.z)>6,fo=e=>e.tilt>ta&&e.want>ta,po=e=>({x:e.x,z:e.z,heading:e.heading,size:e.size,tilt:fo(e)?Math.min(e.tilt,e.want):0});function mo(e,t,n,r,i=G.space){if(!no(t,n)&&no(e.x,e.z))return!1;let a=po(e),o={...a,x:t,z:n,heading:r};for(let t of to){if(t.id===e.id||uo(t,o))continue;let n=po(t),r=eo(o,n);if(r<i&&r<eo(a,n)-1e-9)return!1}return!ho(e,t,n,r)}function ho(e,t,n,r){let i=po(e),a={...i,x:t,z:n,heading:r};return co(t,n).some(e=>{if(Math.abs(e.x-t)>oo||Math.abs(e.z-n)>oo)return!1;let r=eo(a,e);return r<.1&&r<eo(i,e)-1e-9})}var go=e=>fo(e)&&to.some(t=>t.id!==e.id&&!uo(t,e)&&eo({...po(e),tilt:0},po(t))<.05);function _o(e,t){t.tilt<ta&&go(e)&&(t=K.tall),e.want=t.tilt,e.wantBase=t.base}var vo=e=>e.propT>=1&&Math.sign(wa(e.want))===Math.sign(e.prop);function yo(e,t){if(e.gait===`stand`&&e.odo>=e.prepEnd&&e.lie===0&&ds(e.base)===0&&(e.propT>=1&&Math.abs(wa(e.want)-e.prop)>.25&&(e.propTo=wa(e.want),e.propT=-.25,e.from[0]={...e.feet[0]}),e.propT<1)){let n=Math.sign(e.propTo)!==Math.sign(e.prop);e.propT=Math.min(1,e.propT+1.25*t/(n?G.over:G.over*.65));let r=Ca(0,e.x,e.z,e.heading,e.propTo,e.size),i=_a(0,1,e.propT);e.feet[0]={x:e.from[0].x+(r.x-e.from[0].x)*i,z:e.from[0].z+(r.z-e.from[0].z)*i},e.lift[0]=Math.max(0,e.propT),e.propT>=1&&(e.prop=e.propTo,e.lift[0]=0,e.feet[0]=r)}let n=e.want,r=e.wantBase;e.propT>=1&&e.lie===0&&(n=e.prop<0&&e.want<0?K.tall.tilt:e.prop>0&&e.want>0?K.rest.tilt:e.want),e.lie===0&&r<=0&&ds(e.base)<1&&(n=K.bowed.tilt),e.lie===0&&r>0&&ds(e.base)>0&&e.tilt<K.bowed.tilt-.12&&(r=0,n=K.tall.tilt),e.lie===0&&Math.abs(n-e.goal)>.3&&(e.pass+=t)<.45?n=e.goal:(Math.abs(n-e.goal)>.3&&(e.going=!0),e.goal=n,e.pass=0);let i=na/Math.sqrt(e.size);e.tiltV+=(i*i*(n-e.tilt)-2*i*e.tiltV)*t,e.tilt+=e.tiltV*t,e.base+=(r-e.base)*(1-Math.exp(-t/1.2))}function bo(e,t=K.rest){return{time:0,beings:e.map(e=>{let n={id:e.id,x:e.start.x,z:e.start.z,heading:e.heading,size:e.size??1,lamp:e.lamp??1,speed:0,rate:0,odo:0,act:`stand`,since:0,mood:`free`,moodSince:0,stepped:0,call:-1,heardAt:-1e9,heardTo:-1e9,startled:!1,calm:0,task:0,taskSince:0,via:ns(e.start,e.day[0]),trail:[],lie:0,feet:[],lift:[0,0,0],from:[],look:{x:0,y:0,z:0},turnSign:1,spun:0,gait:`stand`,prepEnd:0,glow:1,ember:!1,tilt:t.tilt,tiltV:0,want:t.tilt,base:t.base,wantBase:t.base,prop:wa(t.tilt),propTo:wa(t.tilt),propT:1,poise:wi(),brace:0,hurry:!1,pass:0,goal:t.tilt,going:!1,riseAt:-1,metAt:-1,blockedSince:-1,detour:null};return n.feet=n.lift.map((e,t)=>Ca(t,n.x,n.z,n.heading,n.prop,n.size)),n.from=n.feet.map(e=>({...e})),n.look=Ta(n),n})}}function xo(e,t,n){let r=e.odo;e.odo+=t,n();for(let t=0;t<3;t++){let n=va(r/G.stride+G.order[t]),i=va(e.odo/G.stride+G.order[t]),a=Math.floor(r/G.stride+G.order[t])!==Math.floor(e.odo/G.stride+G.order[t]);if(i>1e-6&&i<G.swing-1e-6){(e.lift[t]===0||a)&&(e.from[t]={...e.feet[t]},t===0&&e.gait===`stand`&&(e.prop=e.propTo=wa(e.want)));let n=So(e,t,i),r=i/G.swing;e.lift[t]=Math.max(1e-6,r);let o=r*r*(3-2*r);e.feet[t]={x:e.from[t].x+(n.x-e.from[t].x)*o,z:e.from[t].z+(n.z-e.from[t].z)*o}}else(e.lift[t]>0||n>1e-6&&n<G.swing-1e-6&&!a)&&(e.feet[t]=So(e,t,i),e.lift[t]=0)}}function So(e,t,n){let r=n<G.swing-1e-6?(G.swing-n)*G.stride:0;if(e.gait===`stand`)return Ca(t,e.x,e.z,e.heading,e.prop,e.size);let i=e.odo+r,a=oa-Math.max(0,e.prepEnd-i),o=Math.max(0,i-Math.max(e.odo,e.prepEnd))+a;return e.gait===`turn`?Ca(t,e.x,e.z,e.heading+e.turnSign*o/G.turnRadius,e.prop,e.size):Ca(t,e.x+Math.cos(e.heading)*o*e.size,e.z+Math.sin(e.heading)*o*e.size,e.heading,e.prop,e.size)}function Co(e,t,n=e.heading){xo(e,t/e.size,()=>{e.heading=n,e.x+=Math.cos(n)*t,e.z+=Math.sin(n)*t})}var wo=e=>1-G.surge*Math.cos((e.odo/aa-G.swing/2*3+.5)*Math.PI*2),To=(e,t)=>e.hurry?G.stride/Math.max(G.stride/t-Ci,.6):t;function Eo(e,t,n){if(e.gait===`walk`&&t!==`walk`&&e.speed>.03){e.speed=Math.max(0,e.speed-1.4*G.accel*n);let t=e.speed*n*wo(e);if(mo(e,e.x+Math.cos(e.heading)*t,e.z+Math.sin(e.heading)*t,e.heading))return Co(e,t),!1}if(t!==`stand`&&(!vo(e)||ds(e.base)>0))return(e.gait!==`stand`||e.odo<e.prepEnd-1e-9)&&Eo(e,`stand`,n),!1;if(e.gait!==t){if(e.gait===`stand`&&(e.brace+=n)<.45)return!1;e.gait=t,e.prepEnd=Math.ceil(e.odo/aa-1e-9)*aa+G.stride,e.hurry=e.brace>0,e.speed=0}if(e.odo>=e.prepEnd-1e-9)return!0;let r=e.gait===`stand`&&e.lift[0]>0&&ba(e.from[0],Ca(0,e.x,e.z,e.heading,e.prop,e.size))>1.3*e.size;return xo(e,Math.min(e.prepEnd-e.odo,To(e,G.shuffle*(r?.4:fo(e)?G.nimble:1))*n),()=>{}),Math.abs(e.odo-e.prepEnd)<1e-9&&(e.odo=e.prepEnd),e.odo>=e.prepEnd}function es(e,t,n){let r=Eo(e,`stand`,t);return ss(e,`stand`,n),r}function ts(e,t,n,r){let i=ha(t-e.heading);if(Math.abs(i)<.001)return e.heading=ha(t),es(e,n,r);if(e.gait!==`turn`&&(e.turnSign=Math.sign(i)||1,e.spun=0),!Eo(e,`turn`,n))return ss(e,`stand`,r),!1;Math.sign(i)!==e.turnSign&&!e.spun&&e.blockedSince<0&&Math.abs(i)<2.5&&(e.turnSign=Math.sign(i));let a=G.turnRate*(fo(e)?G.nimble:1)*(.25+.75*_a(0,.35,Math.abs(i)))*(.3+.7*_a(0,1.5,r-e.since)),o=Math.min(Math.abs(i),a*n);return mo(e,e.x,e.z,e.heading+e.turnSign*o,.01)?(ss(e,`turn`,r),xo(e,o*G.turnRadius,()=>e.heading=ha(e.heading+e.turnSign*o)),!1):(e.blockedSince>=0&&r-e.blockedSince>=pa(e)&&(e.spun++,mo(e,e.x,e.z,e.heading-e.turnSign*o,.01)&&(e.turnSign=-e.turnSign),e.blockedSince=-1),e.blockedSince<0&&(e.blockedSince=r),ss(e,`stand`,r),!1)}function ns(e,t){if(t?.kind!==`walk`&&t?.kind!==`meet`)return 0;let n=t.by??[],r=n.map(t=>ba(e,t)),i=Math.min(...r);return i<ba(e,t.kind===`walk`?t.to:t.at)?r.indexOf(i):n.length}function rs(e,t=[],n){for(;e.via<t.length;e.via++){let r=t[e.via],i=t[e.via+1]??n;if(ba(e,r)>=1.4&&(e.x-r.x)*(i.x-r.x)+(e.z-r.z)*(i.z-r.z)<=0)return r}return n}function is(e,t,n,r,i=1,a=!1){e.detour&&(ba(e,e.detour)<.4||!a&&ba(e,t)<1.5)&&(e.detour=null);let o=e.detour??t,s=ba(e,o);if(s<.001)return e.detour?(e.detour=null,!1):es(e,n,r);let c=Math.atan2(o.z-e.z,o.x-e.x),l=ha(c-e.heading);if(e.gait===`walk`&&Math.abs(l)>.6&&s>.3)return es(e,n,r),!1;if((e.gait!==`walk`||e.detour&&e.speed<.02)&&Math.abs(l)>.05&&s>.3)return ts(e,c,n,r),e.spun&&as(e,Math.abs(l)),os(e,e.act===`stand`&&e.gait===`turn`&&e.odo>=e.prepEnd-1e-9,r),!1;if(!Eo(e,`walk`,n))return ss(e,`stand`,r),!1;ss(e,`walk`,r);let u=G.speed*i*Math.sqrt(e.size),d=e.speed*e.speed/(2*G.accel)+.02,f=a||s>d?u:Math.max(.03,u*Math.sqrt(s/(d+.1))),p=Math.cos(e.heading),m=Math.sin(e.heading),h=Math.min(s,d+.4),g=!mo(e,e.x+p*h,e.z+m*h,e.heading);g&&(f=0),e.speed+=ga(f-e.speed,-G.accel*n,G.accel*n);let _=Math.min(s,e.speed*n*wo(e)),v=t=>ho(e,e.x+Math.cos(t)*Math.min(s,1.5),e.z+Math.sin(t)*Math.min(s,1.5),t),y=v(e.heading)?[.2,-.2,.4,-.4].find(t=>!v(e.heading+t)):void 0,b=s>.3?ga(y??l,-.15*n,.15*n):0,x=ha(e.heading+b),S=t=>mo(e,e.x+Math.cos(t)*_,e.z+Math.sin(t)*_,t);_>0&&!S(x)&&(x=e.heading);let C=g&&e.speed<.02;return _>0&&!S(x)&&(_=0,e.speed=0,C=!0),os(e,C,r),_>0&&(Co(e,_,x),s-_<.001&&(e.x=o.x,e.z=o.z,e.speed=0)),e.look=Ta(e),!1}function as(e,t){if(t>2.2&&e.spun<4)return;let n=t=>Sa(e.x,e.z,e.heading,{x:t,z:0});[.5,1,1.5,2,2.5].every(t=>mo(e,n(t).x,n(t).z,e.heading))&&(e.detour=n(2.5),e.spun=0)}function os(e,t,n){if(!t){e.blockedSince=-1;return}if(e.blockedSince<0&&(e.blockedSince=n),n-e.blockedSince<pa(e))return;e.blockedSince=n;let r=e.detour?[-1,1]:[1,-1];for(let[t,n]of[[2,3],[2,1.9],[-2,1.9],[-3,0]])for(let i of r){let r=Sa(e.x,e.z,e.heading,{x:t,z:n*i}),a=[Math.atan2(r.z-e.z,r.x-e.x),e.heading].map(t=>({...po(e),...r,heading:t}));if(no(r.x,r.z)&&a.every(t=>co(r.x,r.z).every(e=>eo(t,e)>.1)&&to.every(n=>n.id===e.id||eo(t,po(n))>G.space))){e.detour=r;return}}}function ss(e,t,n){e.act!==t&&(e.act=t,e.since=n)}function cs(e,t,n){e.mood!==t&&(e.ember=t===`away`&&!to.some(t=>t.id!==e.id&&t.mood===`away`&&t.ember&&ba(t,e)<10),e.mood=t,e.moodSince=n)}function ls(e,t,n,r){if(!(e.lie===0&&r&&(_o(e,K.seat),!es(e,t,n)||!vo(e)||Math.abs(e.tilt-e.want)>.06))){e.lie=ga(e.lie+(r?t/G.lieSeconds:-t/G.riseSeconds),0,1),ss(e,r?e.lie>=1?`lying`:`lie`:e.lie<=0?`stand`:`rise`,n);for(let t=0;t<3;t++)e.lift[t]=us(e.lie)}}var us=e=>_a(.7,.95,e),ds=e=>1-_a(.04,.26,e),fs=e=>_a(.05,.75,e);function ps(e,t,n,r,i){let a=t.seat;e.lie>0||ba(e,a)<.001?((e.lie>0||ts(e,t.seatHeading??0,n,r))&&ls(e,n,r,!0),e.look=e.lie>.6?i:Ta(e,5,.3)):is(e,a,n,r)}function ms(e,t,n,r,i){let a=t.day[e.task%t.day.length],o=!1;switch(a.kind!==`meet`&&r-e.taskSince>2*fa&&(e.metAt=-1),a.kind){case`walk`:{let t=rs(e,a.by,a.to),i=Math.abs(ha(Math.atan2(t.z-e.z,t.x-e.x)-e.heading));_o(e,fo(e)&&i>.2&&ba(e,t)>.3?K.tall:K.walk),o=is(e,t,n,r,1,t!==a.to)&&t===a.to;break}case`face`:_o(e,K.rest),o=ts(e,a.heading,n,r)||e.spun>1,e.look=Ta(e,8,.2);break;case`wait`:e.look=a.look??Ta(e,8,0),_o(e,a.look&&a.look.y>20?hs(e,a.look):K.rest),es(e,n,r),o=r-e.taskSince>=a.seconds;break;case`lie`:{let t=r-e.taskSince<G.lieSeconds+a.seconds;ls(e,n,r,t),e.look=e.lie>.6&&a.look?a.look:Ta(e,5,.3),o=!t&&e.lie<=0;break}case`meet`:{let t=lo(a.with);if(e.metAt<0){let t=Sa(a.at.x,a.at.z,a.heading,{x:-1.6*e.size,z:0}),i=(e.x-a.at.x)*Math.cos(a.heading)+(e.z-a.at.z)*Math.sin(a.heading),o=-(e.x-a.at.x)*Math.sin(a.heading)+(e.z-a.at.z)*Math.cos(a.heading),s=Math.abs(o)<.02&&i<.01&&Math.abs(ha(e.heading-a.heading))<.02,c=rs(e,a.by,t);_o(e,s&&i>-1.7*e.size?K.tall:K.walk),c===t?ba(e,a.at)<=.001?es(e,n,r)&&(e.metAt=r):s&&i>-1.7*e.size?fo(e)&&e.tilt>K.tall.tilt-.15?is(e,a.at,n,r,.7):es(e,n,r):s||ba(e,t)>.001?is(e,t,n,r):ts(e,a.heading,n,r):is(e,c,n,r,1,!0);break}if(es(e,n,r),_o(e,K.tall),t&&t.metAt>=0){let n=Math.max(e.metAt,t.metAt);_o(e,K.greet),e.look={x:t.x,y:2,z:t.z},i.glow=.3+.7*(.5+.5*Math.cos((r-n)/7*Math.PI*2)),i.tau=.05,o=r-n>=a.seconds}else t&&(e.look={x:t.x,y:1,z:t.z});break}case`follow`:{let t=lo(a.id);if(t){let i=e.trail.at(-1);for(ba(e,t)<a.gap?e.trail=[{x:t.x,z:t.z}]:(!i||ba(i,t)>.8)&&(e.trail=[...e.trail,{x:t.x,z:t.z}]);e.trail.length>1&&ba(e,e.trail[0])<.9;)e.trail=e.trail.slice(1);let o=[...e.trail,t].reduce((t,n,r)=>t+ba(r?e.trail[r-1]:e,n),-a.gap);_o(e,e.gait===`walk`||o>1.2?K.walk:K.rest),o>1.2||e.gait===`walk`&&o>.05?is(e,e.trail[0],n,r,1.25,!0):(es(e,n,r),e.look={x:t.x,y:1,z:t.z})}o=r-e.taskSince>=a.seconds}}o&&(e.task=(e.task+1)%t.day.length,e.via=ns(e,t.day[e.task]),e.taskSince=r)}function hs(e,t){return{tilt:ga(Math.atan2(t.y-2,ba(e,t)),55*Ei,K.attend.tilt),base:K.attend.base}}function gs(e,t,n){return e.lie>0?(ls(e,t,n,!1),!1):es(e,t,n)}function _s(e,t,n,r,i){e.lie>0||!n||e.gait!==`turn`&&e.tilt<ta?gs(e,r,i):ts(e,t,r,i)}function vs(e,t){let n=[0,0,0],r=e.tilt<0?1:-1,i=Math.max(0,Math.sin(e.tilt))**2,a=[0,1,2].map(t=>va(e.odo/G.stride+G.order[t])),o=ya(e.id)<.5?1:-1,s=0,c=0;if(e.lie>0)return{off:n,idle:s,low:r,swing:c,upright:i};if(e.gait!==`stand`||e.odo<e.prepEnd-1e-6)a.forEach((e,t)=>{n[t]=.5+.5*Math.cos(Math.PI*Math.min(1,Math.abs(va(e-G.swing/2+.5)-.5)/.25))}),c=Math.sin(e.odo/G.stride*3*Math.PI*2-.9);else if(e.brace>0){let e=a.map(e=>e<1e-6?1:e);n[e.indexOf(Math.max(...e))]=1}else e.propT<1?n[0]=1-_a(.6,1,e.propT):e.pass>0?s=o:e.going?s=Math.abs(e.tilt-e.goal)>.35?-.8*o:0:e.metAt<0&&(s=.28*Math.tanh(2.5*Math.sin((t/(11+5*ya(e.id+7))+ya(e.id))*Math.PI*2)));return{off:n,idle:s,low:r,swing:c,upright:i}}function ys(e,t,n,r,i){let a={glow:1,tau:2.5},o={heading:e.heading,tiltV:e.tiltV,speed:e.speed,lift:[...e.lift],brace:e.brace};bs(e,t,n,r,i,a),(e.brace===o.brace||e.gait!==`stand`)&&(e.brace=0),yo(e,i);let s=ha(e.heading-o.heading)/i,c=e.going&&Math.abs(e.tilt-e.goal)<.08;c&&(e.going=!1),e.poise=Ti(e.poise,{...vs(e,n.time),turned:s-e.rate,leaned:e.tiltV-o.tiltV,sped:e.speed-o.speed,rate:s,landed:e.lift.filter((e,t)=>e===0&&o.lift[t]>0).length,arrived:c,size:e.size},i),e.rate=s,e.mood===`away`&&!(n.rise>0)&&(a.glow=e.ember?.08:0,a.tau=.5);let l=n.time-e.heardAt;l<2.4*Math.max(1,Math.ceil((e.heardTo-e.heardAt)/2.4))&&(a.glow=.2+.8*(.5+.5*Math.cos(l/ua*Math.PI*2)),a.tau=.08),e.lie>.5&&(a.glow=Math.min(a.glow,.45)),e.glow+=(a.glow-e.glow)*(1-Math.exp(-i/a.tau))}function bs(e,t,n,r,i,a){let o=n.time,s=n.voyager,c=s?xa(e,s):1/0,l=xs(e,n),u=n.rise??0;if(u<=0)e.riseAt=-1;else{e.riseAt<0&&(e.riseAt=o),e.metAt=-1,gs(e,i,o)&&o-e.riseAt>=ya(e.id)*2.2&&_o(e,{tilt:(40+40*Math.min(1,u))*Ei,base:K.attend.base}),e.look=Ta(e,4,9);return}if(n.glass){if(e.mood!==`watching`&&cs(e,`watching`,o),e.lie<=.6){_o(e,hs(e,n.glass));let t=Math.atan2(n.glass.z-e.z,n.glass.x-e.x),r=ha(t-e.heading);_s(e,t-Math.sign(r)*.9,Math.abs(r)>1.05,i,o)}e.look={...n.glass}}else if(n.toward)e.mood!==`watching`&&cs(e,`watching`,o),e.metAt=-1,e.lie<=.6&&(_o(e,K.greet),_s(e,Math.atan2(n.toward.z-e.z,n.toward.x-e.x),!0,i,o)),e.look={...n.toward};else{if(e.mood===`watching`){if(!s||c>250)cs(e,`away`,o);else{if(e.lie<=.6){_o(e,K.attend);let t=Math.atan2(s.z-e.z,s.x-e.x),n=ha(t-e.heading);_s(e,t-Math.sign(n)*.9,Math.abs(n)>1.05,i,o)}e.look={...s};return}}if(n.act===`restart`&&t.seat&&o>=e.id*6){cs(e,`free`,o);let n=t.seat;ps(e,t,i,o,{x:n.x-400,y:900,z:n.z+300})}else if(e.mood===`free`&&s&&r&&(e.startled=(n.speed??0)>24,cs(e,e.startled?`away`:`noticed`,o)),e.calm=e.startled&&r&&(n.speed??0)<sa?e.calm+i:0,(l||e.calm>ca)&&(e.startled=!1,e.mood!==`noticed`&&cs(e,`noticed`,o)),e.mood!==`free`&&t.stays)e.mood===`noticed`&&o-Math.max(e.moodSince,e.heardTo)>=9&&cs(e,`away`,o),e.mood===`away`&&(!s||c>90)&&o-e.moodSince>ma&&cs(e,`free`,o),ms(e,t,i,o,a);else if(e.mood===`noticed`){if(e.lie>.6){e.look=o-Math.max(e.moodSince,e.heardTo)<9&&s?{...s}:Ta(e,10,.2),o-Math.max(e.moodSince,e.heardTo)>9&&cs(e,`away`,o),e.act===`lie`&&ls(e,i,o,!0);return}e.metAt=-1,o-e.moodSince<ya(e.id)*2.2?gs(e,i,o):(e.lie<=0&&_o(e,K.attend),_s(e,s?Math.atan2(s.z-e.z,s.x-e.x):e.heading,!0,i,o)),s&&(e.look={...s}),o-Math.max(e.moodSince,e.heardTo)>=9&&cs(e,`away`,o)}else if(e.mood===`away`){if(e.lie>.6)e.look=Ta(e,10,.2),e.act===`lie`&&ls(e,i,o,!0);else if(t.seat&&(e.lie>0||ba(e,t.seat)<12))e.lie<=0&&_o(e,K.walk),ps(e,t,i,o,Ta(e,10,.2));else{let t=s?Math.atan2(e.z-s.z,e.x-s.x):e.heading;if(!e.ember&&!e.startled&&o-e.moodSince<2.5){_o(e,K.tall),gs(e,i,o);return}let n=Math.abs(ha(t-e.heading));n<.35&&go(e)&&to.every(t=>t.id===e.id||ba(t,e)>5||(t.x-e.x)*Math.cos(e.heading)+(t.z-e.z)*Math.sin(e.heading)<0)?is(e,Sa(e.x,e.z,e.heading,{x:2,z:0}),i,o,1.2):n<.04||e.want===K.sunk.tilt&&e.gait===`stand`?(_o(e,K.sunk),es(e,i,o)):(_o(e,n<.9&&e.gait===`turn`?K.bowed:K.tall),_s(e,t,!0,i,o)),e.look=Ta(e,9,-.5)}(!s||c>90)&&o-e.moodSince>ma&&(cs(e,`free`,o),e.taskSince=o)}else ms(e,t,i,o,a)}}function xs(e,{time:t,call:n}){if(!n||ba(e,n.at)>80||t-n.since<ba(e,n.at)/la)return!1;let r=n.since!==e.call;return r&&(e.heardAt=t),(r||n.held)&&(e.heardTo=t),e.call=n.since,r}var Ss=e=>({...e,feet:e.feet.map(e=>({...e})),from:e.from.map(e=>({...e})),lift:[...e.lift],look:{...e.look},detour:e.detour&&{...e.detour}});function Cs(e,t,n,r){let{eyes:i,time:a}=n,o=e=>{if(!i)return!0;let t=i.some(t=>ba(e,t)<150)?da:fa;return a-e.stepped>t-1e-6&&(e.stepped>0||Math.floor(a/r+.5)%Math.round(t/r)===e.id%Math.round(t/r))};if(to=[...e.beings],no=n.ground??(()=>!0),n.posts!==ro){ro=n.posts,io=new Map;for(let e of n.posts??[]){let t={x:e.x,z:e.z,heading:0,size:(e.r??.093)/G.wide,tilt:Math.PI/2},n=new Set([-5,0,oo].flatMap(t=>[-5,0,oo].map(n=>so(e.x+t,e.z+n))));for(let e of n)io.set(e,[...io.get(e)??[],t])}}let s=n.voyager,c=!!s&&to.some(e=>xa(e,s)<32);e.beings.forEach((e,s)=>{if(!o(e))return;let l=to[s]=Ss(e);ys(l,t[s],n,c,i?a-(e.stepped||a-r):r),l.stepped=a});let l=to;return to=[],{time:n.time,beings:l}}var ws={height:2.2,slabs:{u:340.66,v:14.75,height:2.29},edge:[[-511.84,16],[-146.34,16],[-143.34,21.5],[-137.34,36.5],[-133.84,38],[-128.34,38],[-127.34,37],[-124.34,32],[-119.34,19.5],[-116.34,16],[21.66,16],[23.16,19],[30.66,42],[31.16,43],[34.16,44],[42.66,44],[45.66,42],[52.16,22.5],[54.16,17.5],[55.16,16],[163.66,16],[165.66,17],[171.66,31.5],[175.16,38],[180.66,38],[181.66,37],[184.66,32],[189.66,19.5],[192.66,16],[259.16,16],[261.16,17],[262.16,18.5],[267.66,34.5],[271.16,42],[279.66,42],[282.66,40],[283.66,38],[289.16,22],[292.16,16],[339.66,16],[340.16,17],[340.66,24.5],[341.66,24.5],[342.66,28],[343.66,33],[344.16,38],[344.66,38],[347.16,51],[347.66,58.5],[348.66,58.5],[349.16,60],[351.16,62],[421.66,62],[422.16,60.5],[424.16,58.5],[425.16,58.5],[425.66,55],[427.16,55],[427.66,41.5],[430.16,41.5],[430.66,25],[431.66,21],[433.66,21],[434.16,16],[477.66,16]],doors:[[-491.59,-473.09,9],[-461.59,-438.59,4],[-429.59,-411.09,9],[-369.09,-350.59,9],[-307.09,-288.59,9],[-243.59,-225.09,9],[-213.59,-195.09,4],[-183.09,-164.59,9],[-121.09,-102.59,9],[-57.59,-39.09,9],[2.91,21.41,9],[36.41,56.91,4],[66.41,84.91,9],[89.91,91.41,10],[120.91,122.91,10],[126.91,145.41,9],[188.91,207.41,9],[223.91,231.41,10],[234.41,240.91,10],[252.41,270.91,9],[282.41,304.91,8],[307.41,309.91,10],[314.41,332.91,9],[376.41,394.91,9],[438.41,456.91,9]],things:[[124.91,11.5,1.5],[224.16,10.25,.25],[225.16,10.25,.25],[230.16,10.25,.25],[234.91,10.5,.5],[235.41,10.5,.5],[235.91,10.5,.5],[236.41,10.5,.5],[236.91,10.5,.5],[237.41,10.5,.5],[237.91,10.5,.5],[238.41,10.5,.5],[238.91,10.5,.5],[239.41,10.5,.5],[239.91,10.5,.5],[240.41,10.5,.5],[410.66,11.75,1.75],[412.16,11.75,1.75],[413.66,11.75,1.75],[311.41,14,1],[354.16,19.25,3.25],[354.16,19.75,3.25],[402.16,21.75,1.25],[402.16,23,1.25],[402.16,24.25,1.25],[416.16,21.75,1.25],[416.16,22.75,1.25],[416.16,23.75,1.25],[416.16,24.75,1.25],[409.16,22.75,1.25],[409.16,24,1.25],[409.16,25.25,1.25],[423.16,22.75,1.25],[423.16,23.75,1.25],[423.16,24.75,1.25],[423.16,25.75,1.25],[347.16,23.75,1.25],[347.16,24.75,1.25],[347.16,25.75,1.25],[347.16,26.75,1.25],[271.16,24.75,1.75],[271.16,26.25,1.75],[271.16,27.75,1.75],[271.16,29.25,1.75],[360.16,28.75,1.25],[360.16,29.75,1.25],[360.16,30.75,1.25],[360.16,31.75,1.25],[182.41,32,.5],[182.41,32.5,.5],[43.91,35,1.5],[44.91,35,1.5],[405.16,35.75,1.25],[405.16,36.75,1.25],[405.16,37.75,1.25],[405.16,38.75,1.25],[419.16,35.75,1.25],[419.16,36.75,1.25],[419.16,37.75,1.25],[419.16,38.75,1.25],[273.41,36,.5],[273.41,36.5,.5],[412.16,36.75,1.25],[412.16,38,1.25],[412.16,39.25,1.25],[278.41,38,1.5],[359.91,39,1.5],[361.41,39,1.5],[355.41,39.5,1],[355.41,40.5,1],[357.41,39,.5],[357.41,39.5,.5],[357.41,40,.5],[357.41,40.5,.5],[346.66,39.75,.75],[347.16,39.75,.75],[348.91,43.5,1.5],[348.91,44,1.5],[401.16,48.75,1.25],[401.16,49.75,1.25],[401.16,50.75,1.25],[401.16,51.75,1.25],[415.16,48.75,1.25],[415.16,49.75,1.25],[415.16,50.75,1.25],[415.16,51.75,1.25],[408.16,49.75,1.25],[408.16,50.75,1.25],[408.16,51.75,1.25],[408.16,52.75,1.25],[351.41,52,.5],[351.91,52,.5],[352.41,52,.5],[356.66,57.25,1.75],[356.66,58.75,1.75],[-494.14,10.4,.3],[-470.58,10.4,.3],[-433.03,10.4,.3],[-406.42,10.4,.3],[-371.08,10.4,.3],[-346.12,10.4,.3],[-305.48,10.4,.3],[-285.31,10.4,.3],[-247.74,10.4,.3],[-221.51,10.4,.3],[-185.87,10.4,.3],[-119.54,10.4,.3],[-99.38,10.4,.3],[-57.1,10.4,.3],[-38.2,10.4,.3],[24.84,10.4,.3],[66.41,10.4,.3],[88.9,10.4,.3],[150.08,10.4,.3],[188.06,10.4,.3],[212.11,10.4,.3],[250.78,10.4,.3],[275.44,10.4,.3],[310.46,10.4,.3],[335.02,10.4,.3],[373.89,10.4,.3],[395.86,10.4,.3],[459.33,10.4,.3],[-322.15,9,.3],[-320.19,9,.3],[-330.32,9,.3],[-332.96,9,.3],[-65.54,9,.3],[-70.6,9,.3],[-77.08,9,.3],[-89.88,9,.3],[-17,9,.3],[-17.07,9,.3],[-30.34,9,.3],[173.35,9,.3],[172.96,9,.3],[421.34,9,.3],[424.87,9,.3],[408.27,9,.3],[415.97,9,.3],[-512.09,13,.3],[-465.09,13,.3],[-418.09,13,.3],[-371.09,13,.3],[-230.09,13,.3],[-136.09,13,.3],[-42.09,13,.3],[4.91,13,.3],[51.91,13,.3],[145.91,13,.3],[239.91,13,.3],[380.91,13,.3]],lamps:[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,36,37,38,39,60,61,62,63,68,69,70,87,88,114,115,116,117,122,123,124,125,126,127,128,129,130,131,132,133],ways:[[[-508.09,12.93],[-508.06,12.93],[-508,12.93],[-507.9,12.93],[-507.78,12.93],[-507.62,12.93],[-507.43,12.92],[-507.21,12.92],[-506.96,12.92],[-506.68,12.91],[-506.37,12.91],[-506.03,12.91],[-505.65,12.9],[-505.25,12.89],[-504.81,12.89],[-504.34,12.88],[-503.84,12.88],[-503.34,12.87],[-502.84,12.86],[-502.34,12.85],[-501.84,12.84],[-501.34,12.83],[-500.84,12.82],[-500.34,12.8],[-499.84,12.79],[-499.34,12.77],[-498.84,12.75],[-498.34,12.74],[-497.84,12.72],[-497.34,12.7],[-496.84,12.68],[-496.34,12.65],[-495.84,12.63],[-495.34,12.61],[-494.84,12.58],[-494.34,12.56],[-493.84,12.53],[-493.34,12.51],[-492.84,12.48],[-492.34,12.45],[-491.84,12.42],[-491.34,12.4],[-490.84,12.37],[-490.34,12.34],[-489.84,12.31],[-489.34,12.28],[-488.84,12.25],[-488.34,12.22],[-487.84,12.19],[-487.34,12.16],[-486.84,12.12],[-486.34,12.09],[-485.84,12.07],[-485.34,12.04],[-484.84,12.01],[-484.34,11.98],[-483.84,11.95],[-483.34,11.92],[-482.84,11.9],[-482.34,11.87],[-481.84,11.85],[-481.34,11.82],[-480.84,11.8],[-480.34,11.77],[-479.84,11.75],[-479.34,11.73],[-478.84,11.71],[-478.34,11.69],[-477.84,11.67],[-477.34,11.65],[-476.84,11.64],[-476.34,11.62],[-475.84,11.61],[-475.34,11.6],[-474.84,11.59],[-474.34,11.58],[-473.84,11.57],[-473.34,11.56],[-472.84,11.56],[-472.34,11.55],[-471.84,11.55],[-471.34,11.55],[-470.84,11.55],[-470.34,11.55],[-469.84,11.56],[-469.34,11.56],[-468.84,11.57],[-468.34,11.57],[-467.84,11.58],[-467.34,11.59],[-466.84,11.6],[-466.34,11.61],[-465.84,11.63],[-465.34,11.64],[-464.84,11.66],[-464.34,11.68],[-463.84,11.7],[-463.34,11.72],[-462.84,11.74],[-462.34,11.76],[-461.84,11.78],[-461.34,11.8],[-460.84,11.83],[-460.34,11.85],[-459.84,11.88],[-459.34,11.9],[-458.84,11.93],[-458.34,11.95],[-457.84,11.98],[-457.34,12.01],[-456.84,12.04],[-456.34,12.07],[-455.84,12.09],[-455.34,12.12],[-454.84,12.15],[-454.34,12.18],[-453.84,12.21],[-453.34,12.24],[-452.84,12.26],[-452.34,12.29],[-451.84,12.32],[-451.34,12.34],[-450.84,12.37],[-450.34,12.39],[-449.84,12.42],[-449.34,12.44],[-448.84,12.47],[-448.34,12.49],[-447.84,12.51],[-447.34,12.54],[-446.84,12.56],[-446.34,12.58],[-445.84,12.6],[-445.34,12.61],[-444.84,12.63],[-444.34,12.65],[-443.84,12.66],[-443.34,12.68],[-442.84,12.69],[-442.34,12.7],[-441.84,12.72],[-441.34,12.73],[-440.84,12.74],[-440.34,12.74],[-439.84,12.75],[-439.34,12.76],[-438.84,12.76],[-438.34,12.77],[-437.84,12.77],[-437.34,12.78],[-436.84,12.78],[-436.34,12.78],[-435.84,12.78],[-435.34,12.79],[-434.84,12.79],[-434.34,12.78],[-433.84,12.78],[-433.34,12.78],[-432.84,12.78],[-432.34,12.77],[-431.84,12.77],[-431.34,12.76],[-430.84,12.76],[-430.34,12.75],[-429.84,12.75],[-429.34,12.74],[-428.84,12.74],[-428.34,12.73],[-427.84,12.73],[-427.34,12.73],[-426.84,12.72],[-426.34,12.72],[-425.84,12.71],[-425.34,12.71],[-424.84,12.7],[-424.34,12.7],[-423.84,12.69],[-423.34,12.69],[-422.84,12.69],[-422.34,12.68],[-421.84,12.68],[-421.34,12.68],[-420.84,12.68],[-420.34,12.68],[-419.84,12.68],[-419.34,12.69],[-418.84,12.69],[-418.34,12.69],[-417.84,12.7],[-417.34,12.7],[-416.84,12.71],[-416.34,12.71],[-415.84,12.72],[-415.34,12.73],[-414.84,12.74],[-414.34,12.75],[-413.84,12.76],[-413.34,12.77],[-412.84,12.78],[-412.34,12.8],[-411.84,12.81],[-411.34,12.82],[-410.84,12.84],[-410.34,12.86],[-409.84,12.87],[-409.34,12.89],[-408.84,12.91],[-408.34,12.93],[-407.84,12.95],[-407.34,12.97],[-406.84,12.99],[-406.34,13.01],[-405.84,13.04],[-405.34,13.06],[-404.84,13.08],[-404.34,13.1],[-403.84,13.12],[-403.34,13.14],[-402.84,13.17],[-402.34,13.19],[-401.84,13.21],[-401.34,13.23],[-400.84,13.26],[-400.34,13.28],[-399.84,13.3],[-399.34,13.32],[-398.84,13.35],[-398.34,13.37],[-397.84,13.39],[-397.34,13.41],[-396.84,13.42],[-396.34,13.44],[-395.84,13.46],[-395.34,13.47],[-394.84,13.49],[-394.34,13.5],[-393.84,13.51],[-393.34,13.53],[-392.84,13.54],[-392.34,13.55],[-391.84,13.56],[-391.34,13.57],[-390.84,13.57],[-390.34,13.58],[-389.84,13.58],[-389.34,13.59],[-388.84,13.59],[-388.34,13.59],[-387.84,13.59],[-387.34,13.58],[-386.84,13.58],[-386.34,13.57],[-385.84,13.57],[-385.34,13.56],[-384.84,13.55],[-384.34,13.54],[-383.84,13.53],[-383.34,13.51],[-382.84,13.5],[-382.34,13.48],[-381.84,13.46],[-381.34,13.45],[-380.84,13.43],[-380.34,13.4],[-379.84,13.38],[-379.34,13.36],[-378.84,13.34],[-378.34,13.31],[-377.84,13.28],[-377.34,13.26],[-376.84,13.23],[-376.34,13.2],[-375.84,13.17],[-375.34,13.14],[-374.84,13.11],[-374.34,13.07],[-373.84,13.04],[-373.34,13.01],[-372.84,12.98],[-372.34,12.95],[-371.84,12.91],[-371.34,12.88],[-370.84,12.85],[-370.34,12.81],[-369.84,12.78],[-369.34,12.75],[-368.84,12.71],[-368.34,12.68],[-367.84,12.65],[-367.34,12.61],[-366.84,12.58],[-366.34,12.55],[-365.84,12.52],[-365.34,12.49],[-364.84,12.46],[-364.34,12.43],[-363.84,12.4],[-363.34,12.37],[-362.84,12.35],[-362.34,12.32],[-361.84,12.3],[-361.34,12.27],[-360.84,12.25],[-360.34,12.23],[-359.84,12.21],[-359.34,12.19],[-358.84,12.17],[-358.34,12.15],[-357.84,12.13],[-357.34,12.12],[-356.84,12.1],[-356.34,12.09],[-355.84,12.08],[-355.34,12.07],[-354.84,12.06],[-354.34,12.05],[-353.84,12.04],[-353.34,12.04],[-352.84,12.03],[-352.34,12.03],[-351.84,12.03],[-351.34,12.03],[-350.84,12.03],[-350.34,12.03],[-349.84,12.03],[-349.34,12.03],[-348.84,12.03],[-348.34,12.03],[-347.84,12.04],[-347.34,12.04],[-346.84,12.05],[-346.34,12.05],[-345.84,12.06],[-345.34,12.07],[-344.84,12.08],[-344.34,12.09],[-343.84,12.1],[-343.34,12.11],[-342.84,12.12],[-342.34,12.13],[-341.84,12.13],[-341.34,12.14],[-340.84,12.15],[-340.34,12.16],[-339.84,12.17],[-339.34,12.18],[-338.84,12.19],[-338.34,12.2],[-337.84,12.21],[-337.34,12.22],[-336.84,12.23],[-336.34,12.23],[-335.84,12.24],[-335.34,12.25],[-334.84,12.26],[-334.34,12.26],[-333.84,12.27],[-333.34,12.27],[-332.84,12.28],[-332.34,12.28],[-331.84,12.28],[-331.34,12.28],[-330.84,12.29],[-330.34,12.29],[-329.84,12.28],[-329.34,12.28],[-328.84,12.28],[-328.34,12.28],[-327.84,12.28],[-327.34,12.27],[-326.84,12.27],[-326.34,12.26],[-325.84,12.25],[-325.34,12.25],[-324.84,12.24],[-324.34,12.23],[-323.84,12.22],[-323.34,12.21],[-322.84,12.2],[-322.34,12.19],[-321.84,12.18],[-321.34,12.17],[-320.84,12.16],[-320.34,12.14],[-319.84,12.13],[-319.34,12.12],[-318.84,12.1],[-318.34,12.09],[-317.84,12.07],[-317.34,12.06],[-316.84,12.05],[-316.34,12.03],[-315.84,12.02],[-315.34,12.01],[-314.84,11.99],[-314.34,11.98],[-313.84,11.97],[-313.34,11.96],[-312.84,11.94],[-312.34,11.93],[-311.84,11.92],[-311.34,11.91],[-310.84,11.9],[-310.34,11.89],[-309.84,11.88],[-309.34,11.87],[-308.84,11.86],[-308.34,11.86],[-307.84,11.85],[-307.34,11.85],[-306.84,11.85],[-306.34,11.85],[-305.84,11.85],[-305.34,11.85],[-304.84,11.85],[-304.34,11.85],[-303.84,11.85],[-303.34,11.86],[-302.84,11.86],[-302.34,11.87],[-301.84,11.88],[-301.34,11.89],[-300.84,11.9],[-300.34,11.91],[-299.84,11.92],[-299.34,11.94],[-298.84,11.95],[-298.34,11.97],[-297.84,11.99],[-297.34,12.01],[-296.84,12.03],[-296.34,12.05],[-295.84,12.08],[-295.34,12.1],[-294.84,12.13],[-294.34,12.15],[-293.84,12.18],[-293.34,12.21],[-292.84,12.24],[-292.34,12.26],[-291.84,12.29],[-291.34,12.32],[-290.84,12.36],[-290.34,12.39],[-289.84,12.42],[-289.34,12.45],[-288.84,12.49],[-288.34,12.52],[-287.84,12.56],[-287.34,12.59],[-286.84,12.63],[-286.34,12.66],[-285.84,12.7],[-285.34,12.73],[-284.84,12.77],[-284.34,12.8],[-283.84,12.83],[-283.34,12.87],[-282.84,12.9],[-282.34,12.93],[-281.84,12.97],[-281.34,13],[-280.84,13.03],[-280.34,13.06],[-279.84,13.09],[-279.34,13.12],[-278.84,13.15],[-278.34,13.18],[-277.84,13.2],[-277.34,13.23],[-276.84,13.25],[-276.34,13.28],[-275.84,13.3],[-275.34,13.32],[-274.84,13.34],[-274.34,13.36],[-273.84,13.37],[-273.34,13.39],[-272.84,13.4],[-272.34,13.42],[-271.84,13.43],[-271.34,13.44],[-270.84,13.45],[-270.34,13.46],[-269.84,13.47],[-269.34,13.47],[-268.84,13.48],[-268.34,13.48],[-267.84,13.48],[-267.34,13.48],[-266.84,13.48],[-266.34,13.48],[-265.84,13.48],[-265.34,13.47],[-264.84,13.47],[-264.34,13.46],[-263.84,13.45],[-263.34,13.44],[-262.84,13.43],[-262.34,13.42],[-261.84,13.41],[-261.34,13.4],[-260.84,13.39],[-260.34,13.37],[-259.84,13.36],[-259.34,13.34],[-258.84,13.33],[-258.34,13.31],[-257.84,13.3],[-257.34,13.28],[-256.84,13.26],[-256.34,13.24],[-255.84,13.23],[-255.34,13.21],[-254.84,13.19],[-254.34,13.17],[-253.84,13.15],[-253.34,13.13],[-252.84,13.12],[-252.34,13.1],[-251.84,13.08],[-251.34,13.07],[-250.84,13.05],[-250.34,13.04],[-249.84,13.02],[-249.34,13],[-248.84,12.99],[-248.34,12.97],[-247.84,12.96],[-247.34,12.95],[-246.84,12.93],[-246.34,12.92],[-245.84,12.91],[-245.34,12.9],[-244.84,12.89],[-244.34,12.88],[-243.84,12.87],[-243.34,12.87],[-242.84,12.86],[-242.34,12.86],[-241.84,12.85],[-241.34,12.85],[-240.84,12.84],[-240.34,12.84],[-239.84,12.84],[-239.34,12.84],[-238.84,12.84],[-238.34,12.84],[-237.84,12.84],[-237.34,12.84],[-236.84,12.85],[-236.34,12.85],[-235.84,12.85],[-235.34,12.86],[-234.84,12.86],[-234.34,12.86],[-233.84,12.87],[-233.34,12.88],[-232.84,12.88],[-232.34,12.89],[-231.84,12.9],[-231.34,12.91],[-230.84,12.91],[-230.34,12.92],[-229.84,12.93],[-229.34,12.93],[-228.84,12.94],[-228.34,12.95],[-227.84,12.95],[-227.34,12.96],[-226.84,12.96],[-226.34,12.97],[-225.84,12.98],[-225.34,12.98],[-224.84,12.99],[-224.34,12.99],[-223.84,12.99],[-223.34,13],[-222.84,13],[-222.34,13],[-221.84,13],[-221.34,13],[-220.84,13],[-220.34,13],[-219.84,12.99],[-219.34,12.99],[-218.84,12.98],[-218.34,12.98],[-217.84,12.97],[-217.34,12.96],[-216.84,12.95],[-216.34,12.94],[-215.84,12.93],[-215.34,12.92],[-214.84,12.9],[-214.34,12.89],[-213.84,12.87],[-213.34,12.86],[-212.84,12.84],[-212.34,12.82],[-211.84,12.8],[-211.34,12.78],[-210.84,12.76],[-210.34,12.74],[-209.84,12.71],[-209.34,12.69],[-208.84,12.66],[-208.34,12.64],[-207.84,12.61],[-207.34,12.58],[-206.84,12.55],[-206.34,12.53],[-205.84,12.5],[-205.34,12.47],[-204.84,12.44],[-204.34,12.41],[-203.84,12.38],[-203.34,12.35],[-202.84,12.32],[-202.34,12.29],[-201.84,12.25],[-201.34,12.22],[-200.84,12.19],[-200.34,12.16],[-199.84,12.13],[-199.34,12.09],[-198.84,12.06],[-198.34,12.03],[-197.84,12],[-197.34,11.97],[-196.84,11.95],[-196.34,11.92],[-195.84,11.89],[-195.34,11.87],[-194.84,11.84],[-194.34,11.82],[-193.84,11.79],[-193.34,11.77],[-192.84,11.75],[-192.34,11.73],[-191.84,11.7],[-191.34,11.68],[-190.84,11.67],[-190.34,11.65],[-189.84,11.64],[-189.34,11.62],[-188.84,11.61],[-188.34,11.6],[-187.84,11.59],[-187.34,11.58],[-186.84,11.57],[-186.34,11.57],[-185.84,11.57],[-185.34,11.56],[-184.84,11.56],[-184.34,11.56],[-183.84,11.56],[-183.34,11.57],[-182.84,11.57],[-182.34,11.58],[-181.84,11.58],[-181.34,11.59],[-180.84,11.6],[-180.34,11.61],[-179.84,11.62],[-179.34,11.64],[-178.84,11.65],[-178.34,11.67],[-177.84,11.68],[-177.34,11.7],[-176.84,11.72],[-176.34,11.74],[-175.84,11.76],[-175.34,11.78],[-174.84,11.81],[-174.34,11.83],[-173.84,11.85],[-173.34,11.87],[-172.84,11.9],[-172.34,11.92],[-171.84,11.95],[-171.34,11.97],[-170.84,12],[-170.34,12.02],[-169.84,12.05],[-169.34,12.08],[-168.84,12.1],[-168.34,12.13],[-167.84,12.16],[-167.34,12.19],[-166.84,12.21],[-166.34,12.24],[-165.84,12.26],[-165.34,12.29],[-164.84,12.31],[-164.34,12.34],[-163.84,12.36],[-163.34,12.38],[-162.84,12.4],[-162.34,12.42],[-161.84,12.44],[-161.34,12.46],[-160.84,12.48],[-160.34,12.5],[-159.84,12.52],[-159.34,12.54],[-158.84,12.56],[-158.34,12.57],[-157.84,12.59],[-157.34,12.6],[-156.84,12.61],[-156.34,12.62],[-155.84,12.63],[-155.34,12.64],[-154.84,12.65],[-154.34,12.66],[-153.84,12.67],[-153.34,12.67],[-152.84,12.68],[-152.34,12.68],[-151.84,12.68],[-151.34,12.69],[-150.84,12.69],[-150.34,12.69],[-149.84,12.69],[-149.34,12.69],[-148.84,12.69],[-148.34,12.69],[-147.84,12.69],[-147.34,12.69],[-146.84,12.68],[-146.34,12.68],[-145.84,12.68],[-145.34,12.67],[-144.84,12.67],[-144.34,12.66],[-143.84,12.66],[-143.34,12.65],[-142.84,12.64],[-142.34,12.64],[-141.84,12.63],[-141.34,12.63],[-140.84,12.63],[-140.34,12.62],[-139.84,12.62],[-139.34,12.61],[-138.84,12.61],[-138.34,12.61],[-137.84,12.61],[-137.34,12.6],[-136.84,12.6],[-136.34,12.6],[-135.84,12.6],[-135.34,12.6],[-134.84,12.6],[-134.34,12.6],[-133.84,12.6],[-133.34,12.6],[-132.84,12.61],[-132.34,12.61],[-131.84,12.62],[-131.34,12.63],[-130.84,12.63],[-130.34,12.64],[-129.84,12.65],[-129.34,12.66],[-128.84,12.67],[-128.34,12.68],[-127.84,12.7],[-127.34,12.71],[-126.84,12.72],[-126.34,12.74],[-125.84,12.75],[-125.34,12.77],[-124.84,12.79],[-124.34,12.81],[-123.84,12.83],[-123.34,12.84],[-122.84,12.86],[-122.34,12.89],[-121.84,12.91],[-121.34,12.93],[-120.84,12.95],[-120.34,12.98],[-119.84,13],[-119.34,13.03],[-118.84,13.05],[-118.34,13.07],[-117.84,13.1],[-117.34,13.12],[-116.84,13.15],[-116.34,13.17],[-115.84,13.19],[-115.34,13.22],[-114.84,13.24],[-114.34,13.26],[-113.84,13.29],[-113.34,13.31],[-112.84,13.33],[-112.34,13.36],[-111.84,13.38],[-111.34,13.4],[-110.84,13.42],[-110.34,13.44],[-109.84,13.46],[-109.34,13.48],[-108.84,13.5],[-108.34,13.51],[-107.84,13.53],[-107.34,13.54],[-106.84,13.55],[-106.34,13.57],[-105.84,13.58],[-105.34,13.59],[-104.84,13.59],[-104.34,13.6],[-103.84,13.61],[-103.34,13.61],[-102.84,13.62],[-102.34,13.62],[-101.84,13.62],[-101.34,13.62],[-100.84,13.62],[-100.34,13.61],[-99.84,13.61],[-99.34,13.6],[-98.84,13.59],[-98.34,13.58],[-97.84,13.57],[-97.34,13.56],[-96.84,13.54],[-96.34,13.53],[-95.84,13.51],[-95.34,13.5],[-94.84,13.48],[-94.34,13.46],[-93.84,13.44],[-93.34,13.41],[-92.84,13.39],[-92.34,13.37],[-91.84,13.34],[-91.34,13.32],[-90.84,13.29],[-90.34,13.26],[-89.84,13.24],[-89.34,13.21],[-88.84,13.18],[-88.34,13.15],[-87.84,13.11],[-87.34,13.08],[-86.84,13.05],[-86.34,13.02],[-85.84,12.98],[-85.34,12.95],[-84.84,12.92],[-84.34,12.89],[-83.84,12.86],[-83.34,12.82],[-82.84,12.79],[-82.34,12.76],[-81.84,12.73],[-81.34,12.7],[-80.84,12.67],[-80.34,12.63],[-79.84,12.6],[-79.34,12.57],[-78.84,12.54],[-78.34,12.51],[-77.84,12.49],[-77.34,12.46],[-76.84,12.43],[-76.34,12.41],[-75.84,12.38],[-75.34,12.36],[-74.84,12.34],[-74.34,12.32],[-73.84,12.3],[-73.34,12.28],[-72.84,12.26],[-72.34,12.24],[-71.84,12.23],[-71.34,12.21],[-70.84,12.2],[-70.34,12.18],[-69.84,12.17],[-69.34,12.16],[-68.84,12.15],[-68.34,12.14],[-67.84,12.13],[-67.34,12.13],[-66.84,12.12],[-66.34,12.12],[-65.84,12.11],[-65.34,12.11],[-64.84,12.11],[-64.34,12.11],[-63.84,12.11],[-63.34,12.11],[-62.84,12.12],[-62.34,12.12],[-61.84,12.12],[-61.34,12.13],[-60.84,12.13],[-60.34,12.13],[-59.84,12.14],[-59.34,12.15],[-58.84,12.15],[-58.34,12.16],[-57.84,12.17],[-57.34,12.18],[-56.84,12.18],[-56.34,12.19],[-55.84,12.2],[-55.34,12.21],[-54.84,12.22],[-54.34,12.23],[-53.84,12.24],[-53.34,12.24],[-52.84,12.25],[-52.34,12.26],[-51.84,12.27],[-51.34,12.27],[-50.84,12.28],[-50.34,12.28],[-49.84,12.29],[-49.34,12.29],[-48.84,12.3],[-48.34,12.3],[-47.84,12.31],[-47.34,12.31],[-46.84,12.31],[-46.34,12.32],[-45.84,12.32],[-45.34,12.32],[-44.84,12.31],[-44.34,12.31],[-43.84,12.31],[-43.34,12.31],[-42.84,12.3],[-42.34,12.3],[-41.84,12.29],[-41.34,12.29],[-40.84,12.28],[-40.34,12.27],[-39.84,12.26],[-39.34,12.25],[-38.84,12.24],[-38.34,12.23],[-37.84,12.22],[-37.34,12.21],[-36.84,12.2],[-36.34,12.18],[-35.84,12.17],[-35.34,12.16],[-34.84,12.14],[-34.34,12.13],[-33.84,12.11],[-33.34,12.1],[-32.84,12.08],[-32.34,12.07],[-31.84,12.05],[-31.34,12.03],[-30.84,12.02],[-30.34,12],[-29.84,11.98],[-29.34,11.97],[-28.84,11.95],[-28.34,11.94],[-27.84,11.93],[-27.34,11.91],[-26.84,11.9],[-26.34,11.89],[-25.84,11.87],[-25.34,11.86],[-24.84,11.85],[-24.34,11.84],[-23.84,11.83],[-23.34,11.82],[-22.84,11.81],[-22.34,11.8],[-21.84,11.79],[-21.34,11.79],[-20.84,11.78],[-20.34,11.78],[-19.84,11.78],[-19.34,11.78],[-18.84,11.78],[-18.34,11.78],[-17.84,11.78],[-17.34,11.79],[-16.84,11.79],[-16.34,11.8],[-15.84,11.8],[-15.34,11.81],[-14.84,11.82],[-14.34,11.83],[-13.84,11.85],[-13.34,11.86],[-12.84,11.88],[-12.34,11.89],[-11.84,11.91],[-11.34,11.93],[-10.84,11.95],[-10.34,11.97],[-9.84,11.99],[-9.34,12.02],[-8.84,12.04],[-8.34,12.07],[-7.84,12.1],[-7.34,12.12],[-6.84,12.15],[-6.34,12.18],[-5.84,12.21],[-5.34,12.24],[-4.84,12.27],[-4.34,12.3],[-3.84,12.34],[-3.34,12.37],[-2.84,12.4],[-2.34,12.44],[-1.84,12.47],[-1.34,12.5],[-.84,12.54],[-.34,12.58],[.16,12.61],[.66,12.65],[1.16,12.68],[1.66,12.72],[2.16,12.75],[2.66,12.79],[3.16,12.82],[3.66,12.85],[4.16,12.88],[4.66,12.92],[5.16,12.95],[5.66,12.98],[6.16,13.01],[6.66,13.04],[7.16,13.07],[7.66,13.09],[8.16,13.12],[8.66,13.15],[9.16,13.18],[9.66,13.2],[10.16,13.22],[10.66,13.24],[11.16,13.26],[11.66,13.28],[12.16,13.3],[12.66,13.32],[13.16,13.33],[13.66,13.35],[14.16,13.36],[14.66,13.37],[15.16,13.38],[15.66,13.39],[16.16,13.4],[16.66,13.41],[17.16,13.41],[17.66,13.42],[18.16,13.42],[18.66,13.42],[19.16,13.42],[19.66,13.42],[20.16,13.42],[20.66,13.42],[21.16,13.41],[21.66,13.41],[22.16,13.4],[22.66,13.4],[23.16,13.39],[23.66,13.38],[24.16,13.37],[24.66,13.36],[25.16,13.34],[25.66,13.33],[26.16,13.32],[26.66,13.31],[27.16,13.29],[27.66,13.28],[28.16,13.27],[28.66,13.25],[29.16,13.24],[29.66,13.22],[30.16,13.21],[30.66,13.19],[31.16,13.17],[31.66,13.16],[32.16,13.14],[32.66,13.12],[33.16,13.11],[33.66,13.09],[34.16,13.08],[34.66,13.06],[35.16,13.05],[35.66,13.03],[36.16,13.02],[36.66,13.01],[37.16,13],[37.66,12.98],[38.16,12.97],[38.66,12.96],[39.16,12.95],[39.66,12.94],[40.16,12.93],[40.66,12.92],[41.16,12.92],[41.66,12.91],[42.16,12.9],[42.66,12.9],[43.16,12.89],[43.66,12.89],[44.16,12.89],[44.66,12.89],[45.16,12.88],[45.66,12.88],[46.16,12.88],[46.66,12.89],[47.16,12.89],[47.66,12.89],[48.16,12.89],[48.66,12.9],[49.16,12.9],[49.66,12.91],[50.16,12.91],[50.66,12.92],[51.16,12.92],[51.66,12.93],[52.16,12.94],[52.66,12.94],[53.16,12.95],[53.66,12.96],[54.16,12.97],[54.66,12.98],[55.16,12.99],[55.66,12.99],[56.16,13],[56.66,13.01],[57.16,13.02],[57.66,13.03],[58.16,13.04],[58.66,13.04],[59.16,13.05],[59.66,13.06],[60.16,13.06],[60.66,13.07],[61.16,13.07],[61.66,13.08],[62.16,13.08],[62.66,13.08],[63.16,13.09],[63.66,13.09],[64.16,13.09],[64.66,13.09],[65.16,13.09],[65.66,13.09],[66.16,13.08],[66.66,13.08],[67.16,13.08],[67.66,13.07],[68.16,13.06],[68.66,13.05],[69.16,13.04],[69.66,13.03],[70.16,13.02],[70.66,13.01],[71.16,13],[71.66,12.98],[72.16,12.96],[72.66,12.95],[73.16,12.93],[73.66,12.91],[74.16,12.89],[74.66,12.87],[75.16,12.85],[75.66,12.82],[76.16,12.8],[76.66,12.78],[77.16,12.75],[77.66,12.72],[78.16,12.7],[78.66,12.67],[79.16,12.64],[79.66,12.61],[80.16,12.58],[80.66,12.54],[81.16,12.51],[81.66,12.48],[82.16,12.45],[82.66,12.42],[83.16,12.39],[83.66,12.35],[84.16,12.32],[84.66,12.29],[85.16,12.26],[85.66,12.23],[86.16,12.19],[86.66,12.16],[87.16,12.13],[87.66,12.1],[88.16,12.07],[88.66,12.03],[89.16,12],[89.66,11.97],[90.16,11.95],[90.66,11.92],[91.16,11.89],[91.66,11.86],[92.16,11.84],[92.66,11.82],[93.16,11.79],[93.66,11.77],[94.16,11.75],[94.66,11.73],[95.16,11.71],[95.66,11.69],[96.16,11.68],[96.66,11.66],[97.16,11.65],[97.66,11.63],[98.16,11.62],[98.66,11.61],[99.16,11.6],[99.66,11.6],[100.16,11.59],[100.66,11.59],[101.16,11.58],[101.66,11.58],[102.16,11.58],[102.66,11.58],[103.16,11.59],[103.66,11.59],[104.16,11.6],[104.66,11.6],[105.16,11.61],[105.66,11.62],[106.16,11.63],[106.66,11.64],[107.16,11.65],[107.66,11.67],[108.16,11.68],[108.66,11.7],[109.16,11.71],[109.66,11.73],[110.16,11.75],[110.66,11.77],[111.16,11.79],[111.66,11.81],[112.16,11.83],[112.66,11.86],[113.16,11.88],[113.66,11.9],[114.16,11.93],[114.66,11.95],[115.16,11.97],[115.66,12],[116.16,12.02],[116.66,12.04],[117.16,12.07],[117.66,12.09],[118.16,12.12],[118.66,12.14],[119.16,12.17],[119.66,12.19],[120.16,12.22],[120.66,12.24],[121.16,12.26],[121.66,12.28],[122.16,12.31],[122.66,12.33],[123.16,12.35],[123.66,12.37],[124.16,12.39],[124.66,12.4],[125.16,12.42],[125.66,12.44],[126.16,12.46],[126.66,12.47],[127.16,12.48],[127.66,12.5],[128.16,12.51],[128.66,12.52],[129.16,12.54],[129.66,12.55],[130.16,12.56],[130.66,12.56],[131.16,12.57],[131.66,12.58],[132.16,12.58],[132.66,12.59],[133.16,12.59],[133.66,12.6],[134.16,12.6],[134.66,12.6],[135.16,12.6],[135.66,12.6],[136.16,12.6],[136.66,12.6],[137.16,12.6],[137.66,12.59],[138.16,12.59],[138.66,12.59],[139.16,12.59],[139.66,12.58],[140.16,12.58],[140.66,12.58],[141.16,12.57],[141.66,12.57],[142.16,12.56],[142.66,12.56],[143.16,12.55],[143.66,12.55],[144.16,12.54],[144.66,12.54],[145.16,12.53],[145.66,12.53],[146.16,12.52],[146.66,12.52],[147.16,12.52],[147.66,12.51],[148.16,12.51],[148.66,12.51],[149.16,12.51],[149.66,12.51],[150.16,12.51],[150.66,12.51],[151.16,12.51],[151.66,12.51],[152.16,12.52],[152.66,12.52],[153.16,12.53],[153.66,12.53],[154.16,12.54],[154.66,12.55],[155.16,12.55],[155.66,12.56],[156.16,12.57],[156.66,12.58],[157.16,12.6],[157.66,12.61],[158.16,12.62],[158.66,12.64],[159.16,12.66],[159.66,12.67],[160.16,12.69],[160.66,12.71],[161.16,12.73],[161.66,12.75],[162.16,12.77],[162.66,12.79],[163.16,12.81],[163.66,12.83],[164.16,12.86],[164.66,12.88],[165.16,12.9],[165.66,12.93],[166.16,12.95],[166.66,12.98],[167.16,13.01],[167.66,13.03],[168.16,13.06],[168.66,13.09],[169.16,13.11],[169.66,13.14],[170.16,13.17],[170.66,13.19],[171.16,13.22],[171.66,13.24],[172.16,13.27],[172.66,13.29],[173.16,13.32],[173.66,13.34],[174.16,13.36],[174.66,13.39],[175.16,13.41],[175.66,13.43],[176.16,13.45],[176.66,13.47],[177.16,13.49],[177.66,13.51],[178.16,13.53],[178.66,13.54],[179.16,13.56],[179.66,13.57],[180.16,13.58],[180.66,13.6],[181.16,13.61],[181.66,13.61],[182.16,13.62],[182.66,13.63],[183.16,13.63],[183.66,13.64],[184.16,13.64],[184.66,13.64],[185.16,13.64],[185.66,13.64],[186.16,13.63],[186.66,13.63],[187.16,13.62],[187.66,13.61],[188.16,13.61],[188.66,13.59],[189.16,13.58],[189.66,13.57],[190.16,13.55],[190.66,13.54],[191.16,13.52],[191.66,13.5],[192.16,13.48],[192.66,13.46],[193.16,13.44],[193.66,13.42],[194.16,13.39],[194.66,13.37],[195.16,13.34],[195.66,13.32],[196.16,13.29],[196.66,13.27],[197.16,13.24],[197.66,13.21],[198.16,13.18],[198.66,13.15],[199.16,13.12],[199.66,13.09],[200.16,13.05],[200.66,13.02],[201.16,12.99],[201.66,12.96],[202.16,12.93],[202.66,12.9],[203.16,12.86],[203.66,12.83],[204.16,12.8],[204.66,12.77],[205.16,12.74],[205.66,12.71],[206.16,12.69],[206.66,12.66],[207.16,12.63],[207.66,12.6],[208.16,12.57],[208.66,12.54],[209.16,12.52],[209.66,12.49],[210.16,12.47],[210.66,12.45],[211.16,12.43],[211.66,12.4],[212.16,12.38],[212.66,12.37],[213.16,12.35],[213.66,12.33],[214.16,12.32],[214.66,12.3],[215.16,12.29],[215.66,12.27],[216.16,12.26],[216.66,12.25],[217.16,12.24],[217.66,12.23],[218.16,12.23],[218.66,12.22],[219.16,12.21],[219.66,12.21],[220.16,12.2],[220.66,12.2],[221.16,12.2],[221.66,12.2],[222.16,12.2],[222.66,12.2],[223.16,12.2],[223.66,12.21],[224.16,12.21],[224.66,12.21],[225.16,12.22],[225.66,12.22],[226.16,12.23],[226.66,12.23],[227.16,12.24],[227.66,12.24],[228.16,12.25],[228.66,12.26],[229.16,12.26],[229.66,12.27],[230.16,12.28],[230.66,12.28],[231.16,12.29],[231.66,12.3],[232.16,12.31],[232.66,12.31],[233.16,12.32],[233.66,12.33],[234.16,12.33],[234.66,12.34],[235.16,12.34],[235.66,12.35],[236.16,12.35],[236.66,12.35],[237.16,12.36],[237.66,12.36],[238.16,12.36],[238.66,12.36],[239.16,12.36],[239.66,12.36],[240.16,12.36],[240.66,12.36],[241.16,12.35],[241.66,12.35],[242.16,12.35],[242.66,12.34],[243.16,12.34],[243.66,12.33],[244.16,12.32],[244.66,12.31],[245.16,12.3],[245.66,12.29],[246.16,12.28],[246.66,12.27],[247.16,12.26],[247.66,12.24],[248.16,12.23],[248.66,12.22],[249.16,12.2],[249.66,12.19],[250.16,12.17],[250.66,12.15],[251.16,12.14],[251.66,12.12],[252.16,12.11],[252.66,12.09],[253.16,12.07],[253.66,12.05],[254.16,12.04],[254.66,12.02],[255.16,12],[255.66,11.98],[256.16,11.96],[256.66,11.94],[257.16,11.93],[257.66,11.91],[258.16,11.89],[258.66,11.88],[259.16,11.86],[259.66,11.85],[260.16,11.83],[260.66,11.82],[261.16,11.81],[261.66,11.79],[262.16,11.78],[262.66,11.77],[263.16,11.76],[263.66,11.75],[264.16,11.74],[264.66,11.74],[265.16,11.73],[265.66,11.72],[266.16,11.72],[266.66,11.72],[267.16,11.72],[267.66,11.72],[268.16,11.72],[268.66,11.72],[269.16,11.73],[269.66,11.73],[270.16,11.74],[270.66,11.75],[271.16,11.75],[271.66,11.77],[272.16,11.78],[272.66,11.79],[273.16,11.8],[273.66,11.82],[274.16,11.84],[274.66,11.85],[275.16,11.87],[275.66,11.89],[276.16,11.91],[276.66,11.94],[277.16,11.96],[277.66,11.99],[278.16,12.01],[278.66,12.04],[279.16,12.07],[279.66,12.1],[280.16,12.13],[280.66,12.16],[281.16,12.19],[281.66,12.22],[282.16,12.25],[282.66,12.29],[283.16,12.32],[283.66,12.35],[284.16,12.39],[284.66,12.42],[285.16,12.45],[285.66,12.49],[286.16,12.52],[286.66,12.56],[287.16,12.59],[287.66,12.63],[288.16,12.66],[288.66,12.7],[289.16,12.73],[289.66,12.77],[290.16,12.8],[290.66,12.83],[291.16,12.86],[291.66,12.89],[292.16,12.92],[292.66,12.95],[293.16,12.98],[293.66,13.01],[294.16,13.04],[294.66,13.06],[295.16,13.09],[295.66,13.11],[296.16,13.14],[296.66,13.16],[297.16,13.18],[297.66,13.2],[298.16,13.22],[298.66,13.24],[299.16,13.26],[299.66,13.27],[300.16,13.28],[300.66,13.3],[301.16,13.31],[301.66,13.32],[302.16,13.33],[302.66,13.33],[303.16,13.34],[303.66,13.35],[304.16,13.35],[304.66,13.35],[305.16,13.35],[305.66,13.35],[306.16,13.35],[306.66,13.35],[307.16,13.35],[307.66,13.35],[308.16,13.34],[308.66,13.34],[309.16,13.33],[309.66,13.32],[310.16,13.32],[310.66,13.31],[311.16,13.3],[311.66,13.28],[312.16,13.27],[312.66,13.26],[313.16,13.25],[313.66,13.24],[314.16,13.22],[314.66,13.21],[315.16,13.2],[315.66,13.18],[316.16,13.17],[316.66,13.16],[317.16,13.14],[317.66,13.13],[318.16,13.12],[318.66,13.1],[319.16,13.09],[319.66,13.08],[320.16,13.06],[320.66,13.05],[321.16,13.03],[321.66,13.02],[322.16,13.01],[322.66,13],[323.16,12.99],[323.66,12.98],[324.16,12.97],[324.66,12.96],[325.16,12.95],[325.66,12.95],[326.16,12.94],[326.66,12.94],[327.16,12.93],[327.66,12.93],[328.16,12.92],[328.66,12.92],[329.16,12.92],[329.66,12.92],[330.16,12.91],[330.66,12.91],[331.16,12.92],[331.66,12.92],[332.16,12.92],[332.66,12.92],[333.16,12.93],[333.66,12.93],[334.16,12.94],[334.66,12.94],[335.16,12.95],[335.66,12.96],[336.16,12.96],[336.66,12.97],[337.16,12.98],[337.66,12.99],[338.16,13],[338.66,13.01],[339.16,13.02],[339.66,13.02],[340.16,13.03],[340.66,13.04],[341.16,13.05],[341.66,13.06],[342.16,13.07],[342.66,13.08],[343.16,13.09],[343.66,13.1],[344.16,13.11],[344.66,13.12],[345.16,13.13],[345.66,13.14],[346.16,13.14],[346.66,13.15],[347.16,13.16],[347.66,13.16],[348.16,13.17],[348.66,13.17],[349.16,13.17],[349.66,13.17],[350.16,13.17],[350.66,13.17],[351.16,13.17],[351.66,13.17],[352.16,13.17],[352.66,13.17],[353.16,13.16],[353.66,13.16],[354.16,13.15],[354.66,13.14],[355.16,13.13],[355.66,13.12],[356.16,13.11],[356.66,13.1],[357.16,13.09],[357.66,13.07],[358.16,13.06],[358.66,13.04],[359.16,13.02],[359.66,13],[360.16,12.98],[360.66,12.96],[361.16,12.93],[361.66,12.91],[362.16,12.89],[362.66,12.86],[363.16,12.84],[363.66,12.81],[364.16,12.78],[364.66,12.75],[365.16,12.72],[365.66,12.69],[366.16,12.66],[366.66,12.63],[367.16,12.6],[367.66,12.57],[368.16,12.53],[368.66,12.5],[369.16,12.46],[369.66,12.43],[370.16,12.4],[370.66,12.36],[371.16,12.33],[371.66,12.3],[372.16,12.27],[372.66,12.23],[373.16,12.2],[373.66,12.17],[374.16,12.14],[374.66,12.11],[375.16,12.07],[375.66,12.04],[376.16,12.01],[376.66,11.98],[377.16,11.95],[377.66,11.92],[378.16,11.9],[378.66,11.87],[379.16,11.85],[379.66,11.83],[380.16,11.8],[380.66,11.78],[381.16,11.76],[381.66,11.74],[382.16,11.73],[382.66,11.71],[383.16,11.69],[383.66,11.68],[384.16,11.67],[384.66,11.65],[385.16,11.64],[385.66,11.64],[386.16,11.63],[386.66,11.62],[387.16,11.62],[387.66,11.61],[388.16,11.61],[388.66,11.61],[389.16,11.61],[389.66,11.62],[390.16,11.62],[390.66,11.62],[391.16,11.63],[391.66,11.64],[392.16,11.65],[392.66,11.66],[393.16,11.67],[393.66,11.68],[394.16,11.69],[394.66,11.71],[395.16,11.72],[395.66,11.74],[396.16,11.75],[396.66,11.77],[397.16,11.79],[397.66,11.81],[398.16,11.83],[398.66,11.85],[399.16,11.87],[399.66,11.89],[400.16,11.91],[400.66,11.94],[401.16,11.96],[401.66,11.98],[402.16,12],[402.66,12.03],[403.16,12.05],[403.66,12.07],[404.16,12.09],[404.66,12.11],[405.16,12.13],[405.66,12.16],[406.16,12.18],[406.66,12.2],[407.16,12.22],[407.66,12.24],[408.16,12.26],[408.66,12.28],[409.16,12.3],[409.66,12.32],[410.16,12.34],[410.66,12.35],[411.16,12.37],[411.66,12.38],[412.16,12.4],[412.66,12.41],[413.16,12.42],[413.66,12.44],[414.16,12.45],[414.66,12.46],[415.16,12.47],[415.66,12.48],[416.16,12.48],[416.66,12.49],[417.16,12.5],[417.66,12.5],[418.16,12.51],[418.66,12.51],[419.16,12.51],[419.66,12.52],[420.16,12.52],[420.66,12.52],[421.16,12.52],[421.66,12.52],[422.16,12.52],[422.66,12.51],[423.16,12.51],[423.66,12.51],[424.16,12.5],[424.66,12.5],[425.16,12.49],[425.66,12.49],[426.16,12.49],[426.66,12.48],[427.16,12.48],[427.66,12.47],[428.16,12.47],[428.66,12.46],[429.16,12.46],[429.66,12.45],[430.16,12.45],[430.66,12.44],[431.16,12.44],[431.66,12.43],[432.16,12.43],[432.66,12.42],[433.16,12.42],[433.66,12.42],[434.16,12.42],[434.66,12.42],[435.16,12.41],[435.66,12.41],[436.16,12.42],[436.66,12.42],[437.16,12.42],[437.66,12.42],[438.16,12.43],[438.66,12.43],[439.16,12.44],[439.66,12.45],[440.16,12.45],[440.66,12.46],[441.16,12.47],[441.66,12.48],[442.16,12.49],[442.66,12.5],[443.16,12.52],[443.66,12.53],[444.16,12.55],[444.66,12.56],[445.16,12.58],[445.66,12.6],[446.16,12.62],[446.66,12.64],[447.16,12.66],[447.66,12.68],[448.16,12.7],[448.66,12.73],[449.16,12.75],[449.66,12.77],[450.16,12.8],[450.66,12.82],[451.16,12.85],[451.66,12.87],[452.16,12.9],[452.66,12.93],[453.16,12.95],[453.66,12.98],[454.16,13.01],[454.66,13.04],[455.16,13.07],[455.66,13.1],[456.16,13.12],[456.66,13.15],[457.16,13.18],[457.66,13.21],[458.16,13.24],[458.66,13.26],[459.16,13.29],[459.66,13.31],[460.16,13.34],[460.66,13.36],[461.16,13.39],[461.66,13.41],[462.16,13.43],[462.66,13.45],[463.16,13.47],[463.66,13.49],[464.16,13.51],[464.63,13.53],[465.07,13.55],[465.47,13.57],[465.85,13.58],[466.19,13.6],[466.5,13.61],[466.79,13.62],[467.04,13.63],[467.25,13.64],[467.44,13.64],[467.6,13.65],[467.72,13.66],[467.82,13.66],[467.88,13.66],[467.91,13.66]],[[-483.09,8.4],[-483.09,8.41],[-483.09,8.43],[-483.1,8.46],[-483.11,8.5],[-483.11,8.55],[-483.12,8.61],[-483.13,8.68],[-483.15,8.77],[-483.16,8.86],[-483.18,8.96],[-483.19,9.07],[-483.21,9.19],[-483.23,9.32],[-483.25,9.47],[-483.28,9.62],[-483.3,9.78],[-483.34,9.94],[-483.39,10.08],[-483.45,10.22],[-483.53,10.35],[-483.61,10.48],[-483.71,10.6],[-483.83,10.7],[-483.95,10.81],[-484.09,10.9],[-484.24,10.98],[-484.4,11.06],[-484.58,11.13],[-484.76,11.2],[-484.96,11.25],[-485.18,11.3],[-485.4,11.34],[-485.65,11.38],[-485.93,11.42],[-486.23,11.47],[-486.55,11.52],[-486.9,11.56],[-487.28,11.62],[-487.68,11.67],[-488.1,11.72],[-488.55,11.78],[-489.03,11.83],[-489.53,11.89],[-490.05,11.95],[-490.6,12.01],[-491.18,12.08],[-491.78,12.14],[-492.4,12.21],[-493.02,12.28],[-493.64,12.34],[-494.25,12.39],[-494.86,12.45],[-495.47,12.5],[-496.07,12.54],[-496.67,12.59],[-497.26,12.63],[-497.85,12.67],[-498.44,12.7],[-499.02,12.73],[-499.6,12.76],[-500.17,12.78],[-500.74,12.8],[-501.31,12.82],[-501.87,12.83],[-502.4,12.84],[-502.89,12.85],[-503.35,12.87],[-503.77,12.88],[-504.16,12.88],[-504.51,12.89],[-504.82,12.9],[-505.11,12.91],[-505.35,12.91],[-505.56,12.92],[-505.74,12.92],[-505.88,12.93],[-505.98,12.93],[-506.05,12.93],[-506.09,12.93]],[[-483.09,8.4],[-483.09,8.41],[-483.09,8.43],[-483.08,8.46],[-483.07,8.5],[-483.07,8.55],[-483.06,8.61],[-483.05,8.68],[-483.03,8.77],[-483.02,8.86],[-483,8.96],[-482.99,9.07],[-482.97,9.19],[-482.95,9.32],[-482.93,9.47],[-482.9,9.62],[-482.88,9.78],[-482.83,9.93],[-482.77,10.08],[-482.68,10.21],[-482.57,10.33],[-482.45,10.45],[-482.3,10.55],[-482.13,10.65],[-481.95,10.73],[-481.74,10.81],[-481.51,10.87],[-481.26,10.93],[-480.99,10.97],[-480.7,11.01],[-480.39,11.03],[-480.06,11.05],[-479.71,11.06],[-479.35,11.06],[-478.96,11.07],[-478.56,11.08],[-478.14,11.09],[-477.71,11.11],[-477.25,11.12],[-476.78,11.14],[-476.3,11.16],[-475.79,11.17],[-475.27,11.19],[-474.73,11.22],[-474.17,11.24],[-473.6,11.26],[-473.01,11.29],[-472.4,11.32],[-471.78,11.34],[-471.16,11.37],[-470.54,11.4],[-469.93,11.43],[-469.32,11.45],[-468.71,11.48],[-468.11,11.51],[-467.51,11.54],[-466.92,11.56],[-466.33,11.59],[-465.74,11.61],[-465.16,11.64],[-464.58,11.67],[-464.01,11.69],[-463.44,11.72],[-462.87,11.74],[-462.31,11.77],[-461.78,11.79],[-461.29,11.81],[-460.83,11.83],[-460.41,11.85],[-460.02,11.87],[-459.67,11.89],[-459.36,11.9],[-459.07,11.91],[-458.83,11.92],[-458.62,11.93],[-458.44,11.94],[-458.3,11.95],[-458.2,11.95],[-458.12,11.96],[-458.09,11.96]],[[-421.09,8.4],[-421.09,8.41],[-421.09,8.43],[-421.1,8.46],[-421.11,8.5],[-421.11,8.55],[-421.12,8.61],[-421.13,8.68],[-421.15,8.77],[-421.16,8.86],[-421.18,8.96],[-421.19,9.07],[-421.21,9.19],[-421.23,9.32],[-421.25,9.47],[-421.28,9.62],[-421.3,9.78],[-421.34,9.94],[-421.39,10.09],[-421.45,10.24],[-421.53,10.38],[-421.61,10.51],[-421.71,10.64],[-421.83,10.76],[-421.95,10.88],[-422.09,11],[-422.24,11.1],[-422.4,11.21],[-422.58,11.3],[-422.76,11.39],[-422.96,11.48],[-423.18,11.56],[-423.4,11.63],[-423.65,11.71],[-423.93,11.78],[-424.23,11.84],[-424.55,11.91],[-424.9,11.97],[-425.28,12.03],[-425.68,12.09],[-426.1,12.15],[-426.55,12.2],[-427.03,12.25],[-427.53,12.3],[-428.05,12.35],[-428.6,12.4],[-429.18,12.44],[-429.78,12.48],[-430.4,12.52],[-431.02,12.55],[-431.64,12.59],[-432.25,12.62],[-432.86,12.64],[-433.47,12.67],[-434.07,12.69],[-434.67,12.71],[-435.26,12.72],[-435.85,12.74],[-436.44,12.75],[-437.02,12.75],[-437.6,12.76],[-438.17,12.76],[-438.74,12.76],[-439.31,12.75],[-439.87,12.74],[-440.4,12.74],[-440.89,12.73],[-441.35,12.72],[-441.77,12.72],[-442.16,12.71],[-442.51,12.71],[-442.82,12.7],[-443.11,12.7],[-443.35,12.7],[-443.56,12.69],[-443.74,12.69],[-443.88,12.69],[-443.98,12.69],[-444.05,12.69],[-444.09,12.69]],[[-421.09,8.4],[-421.09,8.41],[-421.09,8.43],[-421.08,8.46],[-421.07,8.5],[-421.07,8.55],[-421.06,8.61],[-421.05,8.68],[-421.03,8.77],[-421.02,8.86],[-421,8.96],[-420.99,9.07],[-420.97,9.19],[-420.95,9.32],[-420.93,9.47],[-420.9,9.62],[-420.88,9.78],[-420.83,9.94],[-420.77,10.09],[-420.68,10.24],[-420.57,10.38],[-420.45,10.51],[-420.3,10.64],[-420.13,10.77],[-419.95,10.88],[-419.74,11],[-419.51,11.11],[-419.26,11.21],[-418.99,11.31],[-418.7,11.4],[-418.39,11.48],[-418.06,11.56],[-417.71,11.64],[-417.35,11.71],[-416.96,11.79],[-416.56,11.86],[-416.14,11.93],[-415.71,12],[-415.25,12.06],[-414.78,12.13],[-414.3,12.19],[-413.79,12.26],[-413.27,12.32],[-412.73,12.38],[-412.17,12.44],[-411.6,12.49],[-411.01,12.55],[-410.4,12.6],[-409.78,12.66],[-409.16,12.71],[-408.54,12.76],[-407.93,12.81],[-407.32,12.85],[-406.71,12.9],[-406.11,12.94],[-405.51,12.98],[-404.92,13.02],[-404.33,13.06],[-403.74,13.1],[-403.16,13.13],[-402.58,13.17],[-402.01,13.2],[-401.44,13.23],[-400.87,13.25],[-400.31,13.28],[-399.78,13.3],[-399.29,13.33],[-398.83,13.35],[-398.41,13.37],[-398.02,13.39],[-397.67,13.4],[-397.36,13.42],[-397.07,13.43],[-396.83,13.44],[-396.62,13.45],[-396.44,13.46],[-396.3,13.47],[-396.2,13.47],[-396.12,13.47],[-396.09,13.47]],[[-359.09,8.4],[-359.09,8.41],[-359.09,8.43],[-359.1,8.46],[-359.11,8.5],[-359.11,8.55],[-359.12,8.61],[-359.13,8.68],[-359.15,8.77],[-359.16,8.86],[-359.18,8.96],[-359.19,9.07],[-359.21,9.19],[-359.23,9.32],[-359.25,9.47],[-359.28,9.62],[-359.3,9.78],[-359.34,9.94],[-359.39,10.09],[-359.45,10.23],[-359.53,10.36],[-359.61,10.49],[-359.71,10.61],[-359.83,10.73],[-359.95,10.83],[-360.09,10.93],[-360.24,11.03],[-360.4,11.11],[-360.58,11.19],[-360.76,11.27],[-360.96,11.33],[-361.18,11.39],[-361.4,11.44],[-361.65,11.5],[-361.93,11.55],[-362.23,11.61],[-362.55,11.66],[-362.9,11.72],[-363.28,11.78],[-363.68,11.84],[-364.1,11.91],[-364.55,11.97],[-365.03,12.04],[-365.53,12.1],[-366.05,12.17],[-366.6,12.24],[-367.18,12.31],[-367.78,12.38],[-368.4,12.46],[-369.02,12.53],[-369.64,12.6],[-370.25,12.66],[-370.86,12.72],[-371.47,12.78],[-372.07,12.84],[-372.67,12.9],[-373.26,12.95],[-373.85,13],[-374.44,13.05],[-375.02,13.09],[-375.6,13.13],[-376.17,13.17],[-376.74,13.21],[-377.31,13.24],[-377.87,13.28],[-378.4,13.31],[-378.89,13.33],[-379.35,13.36],[-379.77,13.38],[-380.16,13.41],[-380.51,13.43],[-380.82,13.44],[-381.11,13.46],[-381.35,13.47],[-381.56,13.49],[-381.74,13.5],[-381.88,13.5],[-381.98,13.51],[-382.05,13.51],[-382.09,13.51]],[[-359.09,8.4],[-359.09,8.41],[-359.09,8.43],[-359.08,8.46],[-359.07,8.5],[-359.07,8.55],[-359.06,8.61],[-359.05,8.68],[-359.03,8.77],[-359.02,8.86],[-359,8.96],[-358.99,9.07],[-358.97,9.19],[-358.95,9.32],[-358.93,9.47],[-358.9,9.62],[-358.88,9.78],[-358.83,9.94],[-358.77,10.08],[-358.68,10.22],[-358.57,10.35],[-358.45,10.47],[-358.3,10.58],[-358.13,10.69],[-357.95,10.79],[-357.74,10.87],[-357.51,10.95],[-357.26,11.03],[-356.99,11.09],[-356.7,11.15],[-356.39,11.19],[-356.06,11.23],[-355.71,11.27],[-355.35,11.3],[-354.96,11.33],[-354.56,11.36],[-354.14,11.39],[-353.71,11.43],[-353.25,11.46],[-352.78,11.49],[-352.3,11.53],[-351.79,11.56],[-351.27,11.6],[-350.73,11.63],[-350.17,11.67],[-349.6,11.71],[-349.01,11.74],[-348.4,11.78],[-347.78,11.82],[-347.16,11.85],[-346.54,11.89],[-345.93,11.92],[-345.32,11.95],[-344.71,11.98],[-344.11,12.01],[-343.51,12.04],[-342.92,12.06],[-342.33,12.08],[-341.74,12.11],[-341.16,12.13],[-340.58,12.14],[-340.01,12.16],[-339.44,12.17],[-338.87,12.19],[-338.31,12.2],[-337.78,12.21],[-337.29,12.22],[-336.83,12.23],[-336.41,12.24],[-336.02,12.25],[-335.67,12.25],[-335.36,12.26],[-335.07,12.27],[-334.83,12.27],[-334.62,12.27],[-334.44,12.28],[-334.3,12.28],[-334.2,12.28],[-334.12,12.28],[-334.09,12.29]],[[-297.09,8.4],[-297.09,8.41],[-297.09,8.43],[-297.1,8.46],[-297.11,8.5],[-297.11,8.55],[-297.12,8.61],[-297.13,8.68],[-297.15,8.77],[-297.16,8.86],[-297.18,8.96],[-297.19,9.07],[-297.21,9.19],[-297.23,9.32],[-297.25,9.47],[-297.28,9.62],[-297.3,9.78],[-297.34,9.93],[-297.39,10.08],[-297.45,10.22],[-297.53,10.34],[-297.61,10.46],[-297.71,10.57],[-297.83,10.67],[-297.95,10.77],[-298.09,10.85],[-298.24,10.92],[-298.4,10.99],[-298.58,11.05],[-298.76,11.09],[-298.96,11.13],[-299.18,11.16],[-299.4,11.19],[-299.65,11.21],[-299.93,11.23],[-300.23,11.26],[-300.55,11.28],[-300.9,11.31],[-301.28,11.33],[-301.68,11.36],[-302.1,11.39],[-302.55,11.42],[-303.03,11.44],[-303.53,11.47],[-304.05,11.5],[-304.6,11.54],[-305.18,11.57],[-305.78,11.6],[-306.4,11.63],[-307.02,11.67],[-307.64,11.7],[-308.25,11.73],[-308.86,11.76],[-309.47,11.78],[-310.07,11.81],[-310.67,11.84],[-311.26,11.86],[-311.85,11.88],[-312.44,11.91],[-313.02,11.93],[-313.6,11.95],[-314.17,11.97],[-314.74,11.99],[-315.31,12.01],[-315.87,12.02],[-316.4,12.04],[-316.89,12.05],[-317.35,12.07],[-317.77,12.08],[-318.16,12.09],[-318.51,12.1],[-318.82,12.11],[-319.11,12.12],[-319.35,12.13],[-319.56,12.13],[-319.74,12.14],[-319.88,12.14],[-319.98,12.15],[-320.05,12.15],[-320.09,12.15]],[[-297.09,8.4],[-297.09,8.41],[-297.09,8.43],[-297.08,8.46],[-297.07,8.5],[-297.07,8.55],[-297.06,8.61],[-297.05,8.68],[-297.03,8.77],[-297.02,8.86],[-297,8.96],[-296.99,9.07],[-296.97,9.19],[-296.95,9.32],[-296.93,9.47],[-296.9,9.62],[-296.88,9.78],[-296.83,9.94],[-296.77,10.09],[-296.68,10.23],[-296.57,10.36],[-296.45,10.49],[-296.3,10.61],[-296.13,10.72],[-295.95,10.83],[-295.74,10.93],[-295.51,11.02],[-295.26,11.11],[-294.99,11.19],[-294.7,11.26],[-294.39,11.33],[-294.06,11.38],[-293.71,11.44],[-293.35,11.49],[-292.96,11.54],[-292.56,11.6],[-292.14,11.66],[-291.71,11.72],[-291.25,11.78],[-290.78,11.84],[-290.3,11.9],[-289.79,11.97],[-289.27,12.03],[-288.73,12.1],[-288.17,12.17],[-287.6,12.24],[-287.01,12.32],[-286.4,12.39],[-285.78,12.47],[-285.16,12.54],[-284.54,12.61],[-283.93,12.68],[-283.32,12.74],[-282.71,12.8],[-282.11,12.86],[-281.51,12.91],[-280.92,12.97],[-280.33,13.01],[-279.74,13.06],[-279.16,13.1],[-278.58,13.14],[-278.01,13.18],[-277.44,13.21],[-276.87,13.24],[-276.31,13.27],[-275.78,13.29],[-275.29,13.32],[-274.83,13.34],[-274.41,13.36],[-274.02,13.38],[-273.67,13.39],[-273.36,13.41],[-273.07,13.42],[-272.83,13.43],[-272.62,13.44],[-272.44,13.45],[-272.3,13.46],[-272.2,13.46],[-272.12,13.47],[-272.09,13.47]],[[-235.09,8.4],[-235.09,8.41],[-235.09,8.43],[-235.1,8.46],[-235.11,8.5],[-235.11,8.55],[-235.12,8.61],[-235.13,8.68],[-235.15,8.77],[-235.16,8.86],[-235.18,8.96],[-235.19,9.07],[-235.21,9.19],[-235.23,9.32],[-235.25,9.47],[-235.28,9.62],[-235.3,9.78],[-235.34,9.94],[-235.39,10.09],[-235.45,10.24],[-235.53,10.38],[-235.61,10.52],[-235.71,10.65],[-235.83,10.78],[-235.95,10.9],[-236.09,11.02],[-236.24,11.13],[-236.4,11.24],[-236.58,11.34],[-236.76,11.44],[-236.96,11.53],[-237.18,11.62],[-237.4,11.7],[-237.65,11.78],[-237.93,11.85],[-238.23,11.93],[-238.55,12],[-238.9,12.07],[-239.28,12.14],[-239.68,12.2],[-240.1,12.26],[-240.55,12.32],[-241.03,12.38],[-241.53,12.43],[-242.05,12.49],[-242.6,12.53],[-243.18,12.58],[-243.78,12.62],[-244.4,12.67],[-245.02,12.71],[-245.64,12.75],[-246.25,12.78],[-246.86,12.82],[-247.47,12.85],[-248.07,12.89],[-248.67,12.92],[-249.26,12.95],[-249.85,12.98],[-250.44,13.01],[-251.02,13.04],[-251.6,13.06],[-252.17,13.09],[-252.74,13.11],[-253.31,13.14],[-253.87,13.16],[-254.4,13.18],[-254.89,13.2],[-255.35,13.21],[-255.77,13.23],[-256.16,13.24],[-256.51,13.26],[-256.82,13.27],[-257.11,13.28],[-257.35,13.29],[-257.56,13.3],[-257.74,13.3],[-257.88,13.31],[-257.98,13.31],[-258.05,13.32],[-258.09,13.32]],[[-235.09,8.4],[-235.09,8.41],[-235.09,8.43],[-235.08,8.46],[-235.07,8.5],[-235.07,8.55],[-235.06,8.61],[-235.05,8.68],[-235.03,8.77],[-235.02,8.86],[-235,8.96],[-234.99,9.07],[-234.97,9.19],[-234.95,9.32],[-234.93,9.47],[-234.9,9.62],[-234.88,9.78],[-234.83,9.94],[-234.77,10.09],[-234.68,10.24],[-234.57,10.39],[-234.45,10.53],[-234.3,10.66],[-234.13,10.79],[-233.95,10.92],[-233.74,11.04],[-233.51,11.16],[-233.26,11.27],[-232.99,11.38],[-232.7,11.48],[-232.39,11.58],[-232.06,11.68],[-231.71,11.77],[-231.35,11.85],[-230.96,11.94],[-230.56,12.02],[-230.14,12.09],[-229.71,12.16],[-229.25,12.23],[-228.78,12.3],[-228.3,12.36],[-227.79,12.42],[-227.27,12.48],[-226.73,12.53],[-226.17,12.58],[-225.6,12.63],[-225.01,12.67],[-224.4,12.71],[-223.78,12.75],[-223.16,12.78],[-222.54,12.81],[-221.93,12.84],[-221.32,12.86],[-220.71,12.88],[-220.11,12.9],[-219.51,12.91],[-218.92,12.92],[-218.33,12.93],[-217.74,12.93],[-217.16,12.93],[-216.58,12.92],[-216.01,12.92],[-215.44,12.91],[-214.87,12.9],[-214.31,12.88],[-213.78,12.86],[-213.29,12.85],[-212.83,12.84],[-212.41,12.82],[-212.02,12.81],[-211.67,12.8],[-211.36,12.79],[-211.07,12.78],[-210.83,12.78],[-210.62,12.77],[-210.44,12.77],[-210.3,12.76],[-210.2,12.76],[-210.12,12.76],[-210.09,12.76]],[[-173.09,8.4],[-173.09,8.41],[-173.09,8.43],[-173.1,8.46],[-173.11,8.5],[-173.11,8.55],[-173.12,8.61],[-173.13,8.68],[-173.15,8.77],[-173.16,8.86],[-173.18,8.96],[-173.19,9.07],[-173.21,9.19],[-173.23,9.32],[-173.25,9.47],[-173.28,9.62],[-173.3,9.78],[-173.34,9.93],[-173.39,10.08],[-173.45,10.21],[-173.53,10.34],[-173.61,10.45],[-173.71,10.56],[-173.83,10.65],[-173.95,10.74],[-174.09,10.82],[-174.24,10.89],[-174.4,10.94],[-174.58,10.99],[-174.76,11.03],[-174.96,11.06],[-175.18,11.08],[-175.4,11.1],[-175.65,11.11],[-175.93,11.12],[-176.23,11.13],[-176.55,11.15],[-176.9,11.16],[-177.28,11.18],[-177.68,11.19],[-178.1,11.21],[-178.55,11.23],[-179.03,11.24],[-179.53,11.26],[-180.05,11.28],[-180.6,11.3],[-181.18,11.32],[-181.78,11.34],[-182.4,11.37],[-183.02,11.39],[-183.64,11.41],[-184.25,11.43],[-184.86,11.45],[-185.47,11.48],[-186.07,11.5],[-186.67,11.52],[-187.26,11.54],[-187.85,11.56],[-188.44,11.59],[-189.02,11.61],[-189.6,11.63],[-190.17,11.65],[-190.74,11.67],[-191.31,11.69],[-191.87,11.72],[-192.4,11.74],[-192.89,11.76],[-193.35,11.77],[-193.77,11.79],[-194.16,11.81],[-194.51,11.82],[-194.82,11.83],[-195.11,11.84],[-195.35,11.85],[-195.56,11.86],[-195.74,11.87],[-195.88,11.87],[-195.98,11.88],[-196.05,11.88],[-196.09,11.88]],[[-173.09,8.4],[-173.09,8.41],[-173.09,8.43],[-173.08,8.46],[-173.07,8.5],[-173.07,8.55],[-173.06,8.61],[-173.05,8.68],[-173.03,8.77],[-173.02,8.86],[-173,8.96],[-172.99,9.07],[-172.97,9.19],[-172.95,9.32],[-172.93,9.47],[-172.9,9.62],[-172.88,9.78],[-172.83,9.94],[-172.77,10.08],[-172.68,10.22],[-172.57,10.36],[-172.45,10.48],[-172.3,10.6],[-172.13,10.71],[-171.95,10.81],[-171.74,10.91],[-171.51,11],[-171.26,11.08],[-170.99,11.15],[-170.7,11.22],[-170.39,11.28],[-170.06,11.33],[-169.71,11.37],[-169.35,11.42],[-168.96,11.47],[-168.56,11.51],[-168.14,11.56],[-167.71,11.61],[-167.25,11.66],[-166.78,11.71],[-166.3,11.76],[-165.79,11.81],[-165.27,11.86],[-164.73,11.92],[-164.17,11.97],[-163.6,12.03],[-163.01,12.08],[-162.4,12.14],[-161.78,12.2],[-161.16,12.25],[-160.54,12.31],[-159.93,12.35],[-159.32,12.4],[-158.71,12.44],[-158.11,12.48],[-157.51,12.51],[-156.92,12.54],[-156.33,12.57],[-155.74,12.6],[-155.16,12.62],[-154.58,12.64],[-154.01,12.65],[-153.44,12.66],[-152.87,12.67],[-152.31,12.67],[-151.78,12.68],[-151.29,12.68],[-150.83,12.68],[-150.41,12.69],[-150.02,12.69],[-149.67,12.69],[-149.36,12.7],[-149.07,12.7],[-148.83,12.7],[-148.62,12.7],[-148.44,12.7],[-148.3,12.7],[-148.2,12.71],[-148.12,12.71],[-148.09,12.71]],[[-111.09,8.4],[-111.09,8.41],[-111.09,8.43],[-111.1,8.46],[-111.11,8.5],[-111.11,8.55],[-111.12,8.61],[-111.13,8.68],[-111.15,8.77],[-111.16,8.86],[-111.18,8.96],[-111.19,9.07],[-111.21,9.19],[-111.23,9.32],[-111.25,9.47],[-111.28,9.62],[-111.3,9.78],[-111.34,9.94],[-111.39,10.1],[-111.45,10.25],[-111.53,10.4],[-111.61,10.54],[-111.71,10.69],[-111.83,10.82],[-111.95,10.96],[-112.09,11.09],[-112.24,11.22],[-112.4,11.35],[-112.58,11.47],[-112.76,11.59],[-112.96,11.7],[-113.18,11.81],[-113.4,11.92],[-113.65,12.03],[-113.93,12.12],[-114.23,12.21],[-114.55,12.29],[-114.9,12.37],[-115.28,12.43],[-115.68,12.5],[-116.1,12.55],[-116.55,12.6],[-117.03,12.64],[-117.53,12.67],[-118.05,12.7],[-118.6,12.72],[-119.18,12.74],[-119.78,12.75],[-120.4,12.75],[-121.02,12.75],[-121.64,12.75],[-122.25,12.74],[-122.86,12.74],[-123.47,12.74],[-124.07,12.74],[-124.67,12.73],[-125.26,12.73],[-125.85,12.72],[-126.44,12.71],[-127.02,12.71],[-127.6,12.7],[-128.17,12.69],[-128.74,12.68],[-129.31,12.67],[-129.87,12.66],[-130.4,12.65],[-130.89,12.64],[-131.35,12.63],[-131.77,12.62],[-132.16,12.61],[-132.51,12.61],[-132.82,12.6],[-133.11,12.6],[-133.35,12.59],[-133.56,12.59],[-133.74,12.58],[-133.88,12.58],[-133.98,12.58],[-134.05,12.58],[-134.09,12.58]],[[-111.09,8.4],[-111.09,8.41],[-111.09,8.43],[-111.08,8.46],[-111.07,8.5],[-111.07,8.55],[-111.06,8.61],[-111.05,8.68],[-111.03,8.77],[-111.02,8.86],[-111,8.96],[-110.99,9.07],[-110.97,9.19],[-110.95,9.32],[-110.93,9.47],[-110.9,9.62],[-110.88,9.78],[-110.83,9.94],[-110.77,10.1],[-110.68,10.26],[-110.57,10.41],[-110.45,10.57],[-110.3,10.72],[-110.13,10.87],[-109.95,11.02],[-109.74,11.16],[-109.51,11.31],[-109.26,11.45],[-108.99,11.59],[-108.7,11.73],[-108.39,11.86],[-108.06,12],[-107.71,12.13],[-107.35,12.26],[-106.96,12.38],[-106.56,12.49],[-106.14,12.6],[-105.71,12.7],[-105.25,12.79],[-104.78,12.88],[-104.3,12.96],[-103.79,13.03],[-103.27,13.09],[-102.73,13.15],[-102.17,13.2],[-101.6,13.25],[-101.01,13.29],[-100.4,13.32],[-99.78,13.34],[-99.16,13.36],[-98.54,13.38],[-97.93,13.4],[-97.32,13.41],[-96.71,13.41],[-96.11,13.42],[-95.51,13.42],[-94.92,13.41],[-94.33,13.4],[-93.74,13.39],[-93.16,13.38],[-92.58,13.36],[-92.01,13.34],[-91.44,13.31],[-90.87,13.29],[-90.31,13.25],[-89.78,13.22],[-89.29,13.19],[-88.83,13.17],[-88.41,13.14],[-88.02,13.12],[-87.67,13.1],[-87.36,13.08],[-87.07,13.07],[-86.83,13.05],[-86.62,13.04],[-86.44,13.03],[-86.3,13.02],[-86.2,13.02],[-86.12,13.01],[-86.09,13.01]],[[-49.09,8.4],[-49.09,8.41],[-49.09,8.43],[-49.1,8.46],[-49.11,8.5],[-49.11,8.55],[-49.12,8.61],[-49.13,8.68],[-49.15,8.77],[-49.16,8.86],[-49.18,8.96],[-49.19,9.07],[-49.21,9.19],[-49.23,9.32],[-49.25,9.47],[-49.28,9.62],[-49.3,9.78],[-49.34,9.94],[-49.39,10.08],[-49.45,10.23],[-49.53,10.36],[-49.61,10.49],[-49.71,10.6],[-49.83,10.72],[-49.95,10.82],[-50.09,10.92],[-50.24,11.01],[-50.4,11.09],[-50.58,11.17],[-50.76,11.24],[-50.96,11.3],[-51.18,11.35],[-51.4,11.4],[-51.65,11.45],[-51.93,11.49],[-52.23,11.53],[-52.55,11.57],[-52.9,11.61],[-53.28,11.65],[-53.68,11.69],[-54.1,11.72],[-54.55,11.75],[-55.03,11.78],[-55.53,11.81],[-56.05,11.84],[-56.6,11.86],[-57.18,11.89],[-57.78,11.91],[-58.4,11.93],[-59.02,11.95],[-59.64,11.97],[-60.25,11.99],[-60.86,12.01],[-61.47,12.02],[-62.07,12.04],[-62.67,12.05],[-63.26,12.07],[-63.85,12.08],[-64.44,12.09],[-65.02,12.1],[-65.6,12.11],[-66.17,12.12],[-66.74,12.13],[-67.31,12.14],[-67.87,12.14],[-68.4,12.15],[-68.89,12.16],[-69.35,12.16],[-69.77,12.17],[-70.16,12.17],[-70.51,12.18],[-70.82,12.18],[-71.11,12.18],[-71.35,12.19],[-71.56,12.19],[-71.74,12.19],[-71.88,12.19],[-71.98,12.19],[-72.05,12.2],[-72.09,12.2]],[[-49.09,8.4],[-49.09,8.41],[-49.09,8.43],[-49.08,8.46],[-49.07,8.5],[-49.07,8.55],[-49.06,8.61],[-49.05,8.68],[-49.03,8.77],[-49.02,8.86],[-49,8.96],[-48.99,9.07],[-48.97,9.19],[-48.95,9.32],[-48.93,9.47],[-48.9,9.62],[-48.88,9.78],[-48.83,9.94],[-48.77,10.09],[-48.68,10.23],[-48.57,10.36],[-48.45,10.49],[-48.3,10.61],[-48.13,10.73],[-47.95,10.83],[-47.74,10.93],[-47.51,11.03],[-47.26,11.11],[-46.99,11.19],[-46.7,11.27],[-46.39,11.33],[-46.06,11.39],[-45.71,11.44],[-45.35,11.49],[-44.96,11.54],[-44.56,11.58],[-44.14,11.63],[-43.71,11.67],[-43.25,11.71],[-42.78,11.74],[-42.3,11.78],[-41.79,11.81],[-41.27,11.84],[-40.73,11.87],[-40.17,11.89],[-39.6,11.92],[-39.01,11.94],[-38.4,11.96],[-37.78,11.97],[-37.16,11.99],[-36.54,12],[-35.93,12.01],[-35.32,12.02],[-34.71,12.02],[-34.11,12.03],[-33.51,12.03],[-32.92,12.03],[-32.33,12.02],[-31.74,12.02],[-31.16,12.01],[-30.58,12],[-30.01,11.99],[-29.44,11.98],[-28.87,11.96],[-28.31,11.94],[-27.78,11.92],[-27.29,11.91],[-26.83,11.89],[-26.41,11.88],[-26.02,11.87],[-25.67,11.86],[-25.36,11.84],[-25.07,11.84],[-24.83,11.83],[-24.62,11.82],[-24.44,11.82],[-24.3,11.81],[-24.2,11.81],[-24.12,11.81],[-24.09,11.8]],[[12.91,8.4],[12.91,8.41],[12.91,8.43],[12.9,8.46],[12.89,8.5],[12.89,8.55],[12.88,8.61],[12.87,8.68],[12.85,8.77],[12.84,8.86],[12.82,8.96],[12.81,9.07],[12.79,9.19],[12.77,9.32],[12.75,9.47],[12.72,9.62],[12.7,9.78],[12.66,9.94],[12.61,10.1],[12.55,10.25],[12.47,10.4],[12.39,10.54],[12.29,10.68],[12.17,10.82],[12.05,10.95],[11.91,11.08],[11.76,11.21],[11.6,11.34],[11.42,11.46],[11.24,11.57],[11.04,11.69],[10.82,11.8],[10.6,11.9],[10.35,12],[10.07,12.09],[9.77,12.18],[9.45,12.25],[9.1,12.32],[8.72,12.38],[8.32,12.44],[7.9,12.49],[7.45,12.53],[6.97,12.56],[6.47,12.58],[5.95,12.6],[5.4,12.61],[4.82,12.62],[4.22,12.61],[3.6,12.6],[2.98,12.59],[2.36,12.58],[1.75,12.56],[1.14,12.54],[.53,12.52],[-.07,12.5],[-.67,12.48],[-1.26,12.46],[-1.85,12.43],[-2.44,12.41],[-3.02,12.38],[-3.6,12.35],[-4.17,12.32],[-4.74,12.28],[-5.31,12.25],[-5.87,12.21],[-6.4,12.18],[-6.89,12.15],[-7.35,12.12],[-7.77,12.09],[-8.16,12.07],[-8.51,12.05],[-8.82,12.03],[-9.11,12.01],[-9.35,11.99],[-9.56,11.98],[-9.74,11.97],[-9.88,11.96],[-9.98,11.95],[-10.05,11.95],[-10.09,11.94]],[[12.91,8.4],[12.91,8.41],[12.91,8.43],[12.92,8.46],[12.93,8.5],[12.93,8.55],[12.94,8.61],[12.95,8.68],[12.97,8.77],[12.98,8.86],[13,8.96],[13.01,9.07],[13.03,9.19],[13.05,9.32],[13.07,9.47],[13.1,9.62],[13.12,9.78],[13.17,9.94],[13.23,10.1],[13.32,10.25],[13.43,10.41],[13.55,10.56],[13.7,10.7],[13.87,10.85],[14.05,10.99],[14.26,11.13],[14.49,11.27],[14.74,11.4],[15.01,11.54],[15.3,11.67],[15.61,11.79],[15.94,11.92],[16.29,12.04],[16.65,12.16],[17.04,12.27],[17.44,12.37],[17.86,12.47],[18.29,12.56],[18.75,12.64],[19.22,12.72],[19.7,12.79],[20.21,12.85],[20.73,12.91],[21.27,12.96],[21.83,13],[22.4,13.04],[22.99,13.07],[23.6,13.1],[24.22,13.12],[24.84,13.13],[25.46,13.15],[26.07,13.16],[26.68,13.17],[27.29,13.17],[27.89,13.18],[28.49,13.18],[29.08,13.18],[29.67,13.18],[30.26,13.17],[30.84,13.16],[31.42,13.15],[31.99,13.14],[32.56,13.13],[33.13,13.11],[33.69,13.09],[34.22,13.08],[34.71,13.06],[35.17,13.05],[35.59,13.03],[35.98,13.02],[36.33,13.01],[36.64,13],[36.93,12.99],[37.17,12.98],[37.38,12.97],[37.56,12.97],[37.7,12.96],[37.8,12.96],[37.88,12.96],[37.91,12.96]],[[74.91,8.4],[74.91,8.41],[74.91,8.43],[74.9,8.46],[74.89,8.5],[74.89,8.55],[74.88,8.61],[74.87,8.68],[74.85,8.77],[74.84,8.86],[74.82,8.96],[74.81,9.07],[74.79,9.19],[74.77,9.32],[74.75,9.47],[74.72,9.62],[74.7,9.78],[74.66,9.94],[74.61,10.09],[74.55,10.24],[74.47,10.39],[74.39,10.53],[74.29,10.67],[74.17,10.8],[74.05,10.93],[73.91,11.06],[73.76,11.18],[73.6,11.3],[73.42,11.41],[73.24,11.52],[73.04,11.62],[72.82,11.72],[72.6,11.82],[72.35,11.91],[72.07,12],[71.77,12.08],[71.45,12.16],[71.1,12.24],[70.72,12.31],[70.32,12.38],[69.9,12.45],[69.45,12.51],[68.97,12.57],[68.47,12.62],[67.95,12.67],[67.4,12.72],[66.82,12.76],[66.22,12.8],[65.6,12.83],[64.98,12.86],[64.36,12.89],[63.75,12.92],[63.14,12.94],[62.53,12.96],[61.93,12.98],[61.33,13],[60.74,13.01],[60.15,13.02],[59.56,13.02],[58.98,13.03],[58.4,13.03],[57.83,13.02],[57.26,13.02],[56.69,13.01],[56.13,13],[55.6,12.99],[55.11,12.98],[54.65,12.97],[54.23,12.97],[53.84,12.96],[53.49,12.95],[53.18,12.95],[52.89,12.94],[52.65,12.94],[52.44,12.93],[52.26,12.93],[52.12,12.93],[52.02,12.92],[51.95,12.92],[51.91,12.92]],[[74.91,8.4],[74.91,8.41],[74.91,8.43],[74.92,8.46],[74.93,8.5],[74.93,8.55],[74.94,8.61],[74.95,8.68],[74.97,8.77],[74.98,8.86],[75,8.96],[75.01,9.07],[75.03,9.19],[75.05,9.32],[75.07,9.47],[75.1,9.62],[75.12,9.78],[75.17,9.94],[75.23,10.09],[75.32,10.23],[75.43,10.37],[75.55,10.5],[75.7,10.63],[75.87,10.75],[76.05,10.86],[76.26,10.97],[76.49,11.07],[76.74,11.17],[77.01,11.26],[77.3,11.34],[77.61,11.42],[77.94,11.49],[78.29,11.56],[78.65,11.62],[79.04,11.67],[79.44,11.72],[79.86,11.77],[80.29,11.81],[80.75,11.85],[81.22,11.88],[81.7,11.91],[82.21,11.93],[82.73,11.95],[83.27,11.96],[83.83,11.97],[84.4,11.97],[84.99,11.97],[85.6,11.97],[86.22,11.96],[86.84,11.95],[87.46,11.93],[88.07,11.92],[88.68,11.91],[89.29,11.89],[89.89,11.88],[90.49,11.87],[91.08,11.85],[91.67,11.83],[92.26,11.82],[92.84,11.8],[93.42,11.78],[93.99,11.76],[94.56,11.74],[95.13,11.72],[95.69,11.7],[96.22,11.68],[96.71,11.66],[97.17,11.65],[97.59,11.63],[97.98,11.62],[98.33,11.61],[98.64,11.59],[98.93,11.58],[99.17,11.57],[99.38,11.57],[99.56,11.56],[99.7,11.55],[99.8,11.55],[99.88,11.55],[99.91,11.55]],[[136.91,8.4],[136.91,8.41],[136.91,8.43],[136.9,8.46],[136.89,8.5],[136.89,8.55],[136.88,8.61],[136.87,8.68],[136.85,8.77],[136.84,8.86],[136.82,8.96],[136.81,9.07],[136.79,9.19],[136.77,9.32],[136.75,9.47],[136.72,9.62],[136.7,9.78],[136.66,9.94],[136.61,10.09],[136.55,10.23],[136.47,10.37],[136.39,10.51],[136.29,10.63],[136.17,10.76],[136.05,10.87],[135.91,10.98],[135.76,11.09],[135.6,11.19],[135.42,11.28],[135.24,11.37],[135.04,11.45],[134.82,11.52],[134.6,11.59],[134.35,11.66],[134.07,11.72],[133.77,11.78],[133.45,11.84],[133.1,11.89],[132.72,11.94],[132.32,11.99],[131.9,12.03],[131.45,12.07],[130.97,12.1],[130.47,12.14],[129.95,12.17],[129.4,12.19],[128.82,12.21],[128.22,12.23],[127.6,12.25],[126.98,12.26],[126.36,12.27],[125.75,12.27],[125.14,12.28],[124.53,12.28],[123.93,12.28],[123.33,12.27],[122.74,12.27],[122.15,12.26],[121.56,12.25],[120.98,12.23],[120.4,12.21],[119.83,12.19],[119.26,12.17],[118.69,12.14],[118.13,12.12],[117.6,12.09],[117.11,12.06],[116.65,12.04],[116.23,12.02],[115.84,12],[115.49,11.98],[115.18,11.96],[114.89,11.95],[114.65,11.94],[114.44,11.93],[114.26,11.92],[114.12,11.91],[114.02,11.91],[113.95,11.9],[113.91,11.9]],[[136.91,8.4],[136.91,8.41],[136.91,8.43],[136.92,8.46],[136.93,8.5],[136.93,8.55],[136.94,8.61],[136.95,8.68],[136.97,8.77],[136.98,8.86],[137,8.96],[137.01,9.07],[137.03,9.19],[137.05,9.32],[137.07,9.47],[137.1,9.62],[137.12,9.78],[137.17,9.94],[137.23,10.09],[137.32,10.23],[137.43,10.37],[137.55,10.5],[137.7,10.63],[137.87,10.75],[138.05,10.86],[138.26,10.97],[138.49,11.07],[138.74,11.17],[139.01,11.26],[139.3,11.34],[139.61,11.42],[139.94,11.49],[140.29,11.56],[140.65,11.62],[141.04,11.68],[141.44,11.74],[141.86,11.8],[142.29,11.85],[142.75,11.9],[143.22,11.95],[143.7,12],[144.21,12.04],[144.73,12.09],[145.27,12.13],[145.83,12.16],[146.4,12.2],[146.99,12.23],[147.6,12.26],[148.22,12.29],[148.84,12.31],[149.46,12.34],[150.07,12.37],[150.68,12.39],[151.29,12.41],[151.89,12.44],[152.49,12.46],[153.08,12.48],[153.67,12.5],[154.26,12.52],[154.84,12.54],[155.42,12.56],[155.99,12.57],[156.56,12.59],[157.13,12.61],[157.69,12.62],[158.22,12.63],[158.71,12.65],[159.17,12.66],[159.59,12.67],[159.98,12.68],[160.33,12.69],[160.64,12.7],[160.93,12.71],[161.17,12.71],[161.38,12.72],[161.56,12.72],[161.7,12.73],[161.8,12.73],[161.88,12.73],[161.91,12.73]],[[198.91,8.4],[198.91,8.41],[198.91,8.43],[198.9,8.46],[198.89,8.5],[198.89,8.55],[198.88,8.61],[198.87,8.68],[198.85,8.77],[198.84,8.86],[198.82,8.96],[198.81,9.07],[198.79,9.19],[198.77,9.32],[198.75,9.47],[198.72,9.62],[198.7,9.78],[198.66,9.94],[198.61,10.1],[198.55,10.25],[198.47,10.4],[198.39,10.55],[198.29,10.7],[198.17,10.84],[198.05,10.98],[197.91,11.12],[197.76,11.25],[197.6,11.38],[197.42,11.51],[197.24,11.64],[197.04,11.76],[196.82,11.88],[196.6,12],[196.35,12.12],[196.07,12.23],[195.77,12.33],[195.45,12.43],[195.1,12.53],[194.72,12.62],[194.32,12.71],[193.9,12.79],[193.45,12.87],[192.97,12.95],[192.47,13.02],[191.95,13.09],[191.4,13.15],[190.82,13.21],[190.22,13.26],[189.6,13.31],[188.98,13.36],[188.36,13.4],[187.75,13.44],[187.14,13.47],[186.53,13.5],[185.93,13.53],[185.33,13.55],[184.74,13.57],[184.15,13.58],[183.56,13.59],[182.98,13.6],[182.4,13.6],[181.83,13.6],[181.26,13.59],[180.69,13.58],[180.13,13.57],[179.6,13.56],[179.11,13.55],[178.65,13.54],[178.23,13.53],[177.84,13.52],[177.49,13.51],[177.18,13.5],[176.89,13.49],[176.65,13.49],[176.44,13.48],[176.26,13.48],[176.12,13.48],[176.02,13.47],[175.95,13.47],[175.91,13.47]],[[198.91,8.4],[198.91,8.41],[198.91,8.43],[198.92,8.46],[198.93,8.5],[198.93,8.55],[198.94,8.61],[198.95,8.68],[198.97,8.77],[198.98,8.86],[199,8.96],[199.01,9.07],[199.03,9.19],[199.05,9.32],[199.07,9.47],[199.1,9.62],[199.12,9.78],[199.17,9.94],[199.23,10.09],[199.32,10.24],[199.43,10.38],[199.55,10.51],[199.7,10.65],[199.87,10.77],[200.05,10.89],[200.26,11.01],[200.49,11.11],[200.74,11.22],[201.01,11.32],[201.3,11.41],[201.61,11.5],[201.94,11.58],[202.29,11.66],[202.65,11.73],[203.04,11.8],[203.44,11.87],[203.86,11.92],[204.29,11.98],[204.75,12.03],[205.22,12.07],[205.7,12.11],[206.21,12.14],[206.73,12.17],[207.27,12.2],[207.83,12.22],[208.4,12.23],[208.99,12.24],[209.6,12.25],[210.22,12.25],[210.84,12.25],[211.46,12.25],[212.07,12.25],[212.68,12.25],[213.29,12.25],[213.89,12.25],[214.49,12.25],[215.08,12.25],[215.67,12.24],[216.26,12.24],[216.84,12.24],[217.42,12.23],[217.99,12.23],[218.56,12.23],[219.13,12.22],[219.69,12.22],[220.22,12.21],[220.71,12.21],[221.17,12.21],[221.59,12.2],[221.98,12.2],[222.33,12.2],[222.64,12.2],[222.93,12.19],[223.17,12.19],[223.38,12.19],[223.56,12.19],[223.7,12.19],[223.8,12.19],[223.88,12.19],[223.91,12.18]],[[260.91,8.4],[260.91,8.41],[260.91,8.43],[260.9,8.46],[260.89,8.5],[260.89,8.55],[260.88,8.61],[260.87,8.68],[260.85,8.77],[260.84,8.86],[260.82,8.96],[260.81,9.07],[260.79,9.19],[260.77,9.32],[260.75,9.47],[260.72,9.62],[260.7,9.78],[260.66,9.94],[260.61,10.08],[260.55,10.22],[260.47,10.35],[260.39,10.47],[260.29,10.58],[260.17,10.68],[260.05,10.78],[259.91,10.86],[259.76,10.94],[259.6,11.01],[259.42,11.07],[259.24,11.12],[259.04,11.17],[258.82,11.2],[258.6,11.23],[258.35,11.26],[258.07,11.29],[257.77,11.32],[257.45,11.35],[257.1,11.39],[256.72,11.42],[256.32,11.46],[255.9,11.5],[255.45,11.54],[254.97,11.59],[254.47,11.63],[253.95,11.68],[253.4,11.73],[252.82,11.78],[252.22,11.83],[251.6,11.88],[250.98,11.94],[250.36,11.98],[249.75,12.03],[249.14,12.07],[248.53,12.11],[247.93,12.14],[247.33,12.18],[246.74,12.21],[246.15,12.23],[245.56,12.26],[244.98,12.28],[244.4,12.3],[243.83,12.31],[243.26,12.32],[242.69,12.33],[242.13,12.34],[241.6,12.34],[241.11,12.35],[240.65,12.35],[240.23,12.36],[239.84,12.36],[239.49,12.37],[239.18,12.37],[238.89,12.37],[238.65,12.37],[238.44,12.38],[238.26,12.38],[238.12,12.38],[238.02,12.38],[237.95,12.38],[237.91,12.38]],[[260.91,8.4],[260.91,8.41],[260.91,8.43],[260.92,8.46],[260.93,8.5],[260.93,8.55],[260.94,8.61],[260.95,8.68],[260.97,8.77],[260.98,8.86],[261,8.96],[261.01,9.07],[261.03,9.19],[261.05,9.32],[261.07,9.47],[261.1,9.62],[261.12,9.78],[261.17,9.93],[261.23,10.08],[261.32,10.21],[261.43,10.34],[261.55,10.45],[261.7,10.56],[261.87,10.65],[262.05,10.74],[262.26,10.82],[262.49,10.89],[262.74,10.94],[263.01,10.99],[263.3,11.03],[263.61,11.06],[263.94,11.08],[264.29,11.09],[264.65,11.11],[265.04,11.12],[265.44,11.14],[265.86,11.16],[266.29,11.18],[266.75,11.21],[267.22,11.23],[267.7,11.26],[268.21,11.29],[268.73,11.33],[269.27,11.36],[269.83,11.4],[270.4,11.44],[270.99,11.48],[271.6,11.52],[272.22,11.57],[272.84,11.61],[273.46,11.66],[274.07,11.7],[274.68,11.75],[275.29,11.79],[275.89,11.83],[276.49,11.88],[277.08,11.92],[277.67,11.96],[278.26,12],[278.84,12.04],[279.42,12.08],[279.99,12.12],[280.56,12.15],[281.13,12.19],[281.69,12.23],[282.22,12.26],[282.71,12.3],[283.17,12.33],[283.59,12.35],[283.98,12.38],[284.33,12.4],[284.64,12.42],[284.93,12.44],[285.17,12.46],[285.38,12.47],[285.56,12.48],[285.7,12.49],[285.8,12.5],[285.88,12.5],[285.91,12.51]],[[322.91,8.4],[322.91,8.41],[322.91,8.43],[322.9,8.46],[322.89,8.5],[322.89,8.55],[322.88,8.61],[322.87,8.68],[322.85,8.77],[322.84,8.86],[322.82,8.96],[322.81,9.07],[322.79,9.19],[322.77,9.32],[322.75,9.47],[322.72,9.62],[322.7,9.78],[322.66,9.94],[322.61,10.09],[322.55,10.25],[322.47,10.39],[322.39,10.53],[322.29,10.67],[322.17,10.81],[322.05,10.94],[321.91,11.07],[321.76,11.19],[321.6,11.31],[321.42,11.42],[321.24,11.53],[321.04,11.64],[320.82,11.74],[320.6,11.84],[320.35,11.94],[320.07,12.03],[319.77,12.12],[319.45,12.21],[319.1,12.29],[318.72,12.37],[318.32,12.45],[317.9,12.52],[317.45,12.59],[316.97,12.66],[316.47,12.72],[315.95,12.79],[315.4,12.84],[314.82,12.9],[314.22,12.95],[313.6,13],[312.98,13.04],[312.36,13.09],[311.75,13.12],[311.14,13.16],[310.53,13.19],[309.93,13.22],[309.33,13.25],[308.74,13.27],[308.15,13.29],[307.56,13.31],[306.98,13.32],[306.4,13.33],[305.83,13.34],[305.26,13.34],[304.69,13.34],[304.13,13.34],[303.6,13.34],[303.11,13.33],[302.65,13.33],[302.23,13.33],[301.84,13.33],[301.49,13.33],[301.18,13.32],[300.89,13.32],[300.65,13.32],[300.44,13.32],[300.26,13.32],[300.12,13.32],[300.02,13.32],[299.95,13.32],[299.91,13.32]],[[322.91,8.4],[322.91,8.41],[322.91,8.43],[322.92,8.46],[322.93,8.5],[322.93,8.55],[322.94,8.61],[322.95,8.68],[322.97,8.77],[322.98,8.86],[323,8.96],[323.01,9.07],[323.03,9.19],[323.05,9.32],[323.07,9.47],[323.1,9.62],[323.12,9.78],[323.17,9.94],[323.23,10.09],[323.32,10.24],[323.43,10.38],[323.55,10.52],[323.7,10.66],[323.87,10.79],[324.05,10.91],[324.26,11.03],[324.49,11.15],[324.74,11.26],[325.01,11.36],[325.3,11.46],[325.61,11.56],[325.94,11.65],[326.29,11.74],[326.65,11.82],[327.04,11.9],[327.44,11.98],[327.86,12.06],[328.29,12.13],[328.75,12.2],[329.22,12.26],[329.7,12.32],[330.21,12.38],[330.73,12.44],[331.27,12.49],[331.83,12.54],[332.4,12.59],[332.99,12.64],[333.6,12.68],[334.22,12.72],[334.84,12.75],[335.46,12.79],[336.07,12.82],[336.68,12.85],[337.29,12.88],[337.89,12.91],[338.49,12.94],[339.08,12.96],[339.67,12.98],[340.26,13.01],[340.84,13.03],[341.42,13.04],[341.99,13.06],[342.56,13.08],[343.13,13.09],[343.69,13.1],[344.22,13.11],[344.71,13.12],[345.17,13.13],[345.59,13.14],[345.98,13.15],[346.33,13.16],[346.64,13.16],[346.93,13.17],[347.17,13.17],[347.38,13.18],[347.56,13.18],[347.7,13.18],[347.8,13.19],[347.88,13.19],[347.91,13.19]],[[384.91,8.4],[384.91,8.41],[384.91,8.43],[384.9,8.46],[384.89,8.5],[384.89,8.55],[384.88,8.61],[384.87,8.68],[384.85,8.77],[384.84,8.86],[384.82,8.96],[384.81,9.07],[384.79,9.19],[384.77,9.32],[384.75,9.47],[384.72,9.62],[384.7,9.78],[384.66,9.93],[384.61,10.08],[384.55,10.21],[384.47,10.34],[384.39,10.46],[384.29,10.56],[384.17,10.66],[384.05,10.75],[383.91,10.83],[383.76,10.9],[383.6,10.96],[383.42,11.01],[383.24,11.05],[383.04,11.09],[382.82,11.11],[382.6,11.12],[382.35,11.14],[382.07,11.16],[381.77,11.19],[381.45,11.22],[381.1,11.25],[380.72,11.28],[380.32,11.32],[379.9,11.36],[379.45,11.41],[378.97,11.46],[378.47,11.51],[377.95,11.57],[377.4,11.63],[376.82,11.69],[376.22,11.76],[375.6,11.82],[374.98,11.89],[374.36,11.96],[373.75,12.02],[373.14,12.08],[372.53,12.14],[371.93,12.2],[371.33,12.25],[370.74,12.31],[370.15,12.36],[369.56,12.41],[368.98,12.45],[368.4,12.5],[367.83,12.54],[367.26,12.58],[366.69,12.62],[366.13,12.66],[365.6,12.69],[365.11,12.72],[364.65,12.75],[364.23,12.78],[363.84,12.81],[363.49,12.83],[363.18,12.85],[362.89,12.87],[362.65,12.88],[362.44,12.9],[362.26,12.91],[362.12,12.92],[362.02,12.93],[361.95,12.93],[361.91,12.93]],[[384.91,8.4],[384.91,8.41],[384.91,8.43],[384.92,8.46],[384.93,8.5],[384.93,8.55],[384.94,8.61],[384.95,8.68],[384.97,8.77],[384.98,8.86],[385,8.96],[385.01,9.07],[385.03,9.19],[385.05,9.32],[385.07,9.47],[385.1,9.62],[385.12,9.78],[385.17,9.93],[385.23,10.08],[385.32,10.21],[385.43,10.33],[385.55,10.45],[385.7,10.55],[385.87,10.64],[386.05,10.73],[386.26,10.8],[386.49,10.87],[386.74,10.92],[387.01,10.97],[387.3,11],[387.61,11.03],[387.94,11.04],[388.29,11.05],[388.65,11.05],[389.04,11.07],[389.44,11.08],[389.86,11.1],[390.29,11.12],[390.75,11.14],[391.22,11.17],[391.7,11.2],[392.21,11.23],[392.73,11.26],[393.27,11.3],[393.83,11.34],[394.4,11.39],[394.99,11.43],[395.6,11.49],[396.22,11.54],[396.84,11.59],[397.46,11.64],[398.07,11.69],[398.68,11.73],[399.29,11.78],[399.89,11.82],[400.49,11.86],[401.08,11.9],[401.67,11.94],[402.26,11.98],[402.84,12.01],[403.42,12.04],[403.99,12.07],[404.56,12.1],[405.13,12.13],[405.69,12.16],[406.22,12.18],[406.71,12.2],[407.17,12.22],[407.59,12.24],[407.98,12.26],[408.33,12.28],[408.64,12.29],[408.93,12.31],[409.17,12.32],[409.38,12.33],[409.56,12.33],[409.7,12.34],[409.8,12.35],[409.88,12.35],[409.91,12.35]],[[446.91,8.4],[446.91,8.41],[446.91,8.43],[446.9,8.46],[446.89,8.5],[446.89,8.55],[446.88,8.61],[446.87,8.68],[446.85,8.77],[446.84,8.86],[446.82,8.96],[446.81,9.07],[446.79,9.19],[446.77,9.32],[446.75,9.47],[446.72,9.62],[446.7,9.78],[446.66,9.94],[446.61,10.09],[446.55,10.23],[446.47,10.37],[446.39,10.5],[446.29,10.62],[446.17,10.74],[446.05,10.85],[445.91,10.96],[445.76,11.06],[445.6,11.15],[445.42,11.24],[445.24,11.32],[445.04,11.39],[444.82,11.46],[444.6,11.52],[444.35,11.58],[444.07,11.64],[443.77,11.69],[443.45,11.74],[443.1,11.79],[442.72,11.84],[442.32,11.89],[441.9,11.93],[441.45,11.97],[440.97,12.01],[440.47,12.05],[439.95,12.09],[439.4,12.12],[438.82,12.15],[438.22,12.18],[437.6,12.21],[436.98,12.23],[436.36,12.26],[435.75,12.28],[435.14,12.3],[434.53,12.32],[433.93,12.34],[433.33,12.36],[432.74,12.38],[432.15,12.39],[431.56,12.41],[430.98,12.42],[430.4,12.43],[429.83,12.44],[429.26,12.45],[428.69,12.46],[428.13,12.47],[427.6,12.47],[427.11,12.48],[426.65,12.49],[426.23,12.49],[425.84,12.5],[425.49,12.5],[425.18,12.51],[424.89,12.51],[424.65,12.51],[424.44,12.51],[424.26,12.52],[424.12,12.52],[424.02,12.52],[423.95,12.52],[423.91,12.52]],[[446.91,8.4],[446.91,8.41],[446.91,8.43],[446.92,8.46],[446.93,8.5],[446.93,8.55],[446.94,8.61],[446.95,8.68],[446.97,8.77],[446.98,8.86],[447,8.96],[447.01,9.07],[447.03,9.19],[447.05,9.32],[447.07,9.47],[447.1,9.62],[447.12,9.78],[447.17,9.94],[447.23,10.09],[447.32,10.24],[447.43,10.39],[447.55,10.53],[447.7,10.66],[447.87,10.79],[448.05,10.92],[448.26,11.04],[448.49,11.16],[448.74,11.27],[449.01,11.38],[449.3,11.48],[449.61,11.58],[449.94,11.67],[450.29,11.76],[450.65,11.85],[451.04,11.94],[451.44,12.02],[451.86,12.1],[452.29,12.19],[452.75,12.27],[453.22,12.35],[453.7,12.43],[454.21,12.5],[454.73,12.58],[455.27,12.65],[455.83,12.72],[456.4,12.79],[456.99,12.86],[457.6,12.93],[458.22,13],[458.84,13.06],[459.46,13.12],[460.07,13.18],[460.68,13.23],[461.29,13.28],[461.89,13.33],[462.49,13.37],[463.08,13.41],[463.67,13.44],[464.26,13.48],[464.84,13.51],[465.42,13.53],[465.99,13.56],[466.56,13.57],[467.13,13.59],[467.69,13.6],[468.22,13.61],[468.71,13.63],[469.17,13.64],[469.59,13.65],[469.98,13.65],[470.33,13.66],[470.64,13.67],[470.93,13.67],[471.17,13.68],[471.38,13.68],[471.56,13.69],[471.7,13.69],[471.8,13.69],[471.88,13.7],[471.91,13.7]],[[314.27,13.23],[314.32,13.23],[314.43,13.23],[314.6,13.22],[314.81,13.22],[315.09,13.21],[315.42,13.2],[315.8,13.2],[316.24,13.18],[316.73,13.17],[317.28,13.16],[317.88,13.14],[318.53,13.13],[319.24,13.11],[320.01,13.09],[320.83,13.07],[321.71,13.05],[322.58,13.04],[323.44,13.05],[324.31,13.07],[325.17,13.1],[326.02,13.15],[326.87,13.21],[327.72,13.28],[328.56,13.37],[329.4,13.47],[330.24,13.58],[331.07,13.71],[331.9,13.85],[332.72,14],[333.55,14.17],[334.36,14.35],[335.17,14.54],[335.96,14.77],[336.71,15.02],[337.42,15.31],[338.11,15.63],[338.77,15.98],[339.39,16.36],[339.99,16.77],[340.55,17.21],[341.08,17.68],[341.58,18.18],[342.05,18.71],[342.49,19.28],[342.89,19.87],[343.27,20.5],[343.61,21.16],[343.92,21.84],[344.23,22.53],[344.52,23.22],[344.8,23.91],[345.08,24.59],[345.34,25.28],[345.59,25.97],[345.84,26.66],[346.07,27.34],[346.3,28.03],[346.51,28.72],[346.72,29.41],[346.91,30.09],[347.1,30.78],[347.27,31.47],[347.44,32.16],[347.6,32.84],[347.76,33.52],[347.92,34.17],[348.1,34.81],[348.28,35.44],[348.46,36.05],[348.65,36.64],[348.84,37.22],[349.04,37.78],[349.25,38.33],[349.46,38.86],[349.68,39.38],[349.9,39.88],[350.12,40.36],[350.36,40.83],[350.6,41.28],[350.84,41.72],[351.07,42.15],[351.29,42.59],[351.5,43.02],[351.69,43.45],[351.88,43.88],[352.05,44.3],[352.21,44.73],[352.35,45.15],[352.49,45.57],[352.61,45.99],[352.72,46.4],[352.82,46.82],[352.91,47.23],[352.98,47.64],[353.04,48.05],[353.09,48.45],[353.14,48.83],[353.18,49.19],[353.22,49.52],[353.26,49.82],[353.3,50.1],[353.33,50.36],[353.36,50.59],[353.38,50.79],[353.4,50.97],[353.42,51.12],[353.44,51.25],[353.45,51.35],[353.46,51.42],[353.46,51.47],[353.47,51.5]],[[346.27,24],[346.28,24.03],[346.3,24.08],[346.34,24.16],[346.39,24.27],[346.44,24.41],[346.51,24.57],[346.6,24.77],[346.69,24.98],[346.8,25.23],[346.91,25.5],[347.04,25.8],[347.18,26.13],[347.33,26.49],[347.5,26.87],[347.67,27.28],[347.86,27.72],[348.08,28.14],[348.33,28.55],[348.61,28.94],[348.92,29.31],[349.27,29.67],[349.64,30.02],[350.05,30.34],[350.49,30.66],[350.96,30.95],[351.46,31.23],[351.99,31.5],[352.55,31.75],[353.14,31.98],[353.77,32.2],[354.42,32.41],[355.11,32.59],[355.81,32.77],[356.52,32.94],[357.24,33.1],[357.98,33.25],[358.72,33.38],[359.48,33.51],[360.25,33.63],[361.03,33.74],[361.83,33.84],[362.63,33.93],[363.45,34.01],[364.28,34.08],[365.12,34.14],[365.97,34.19],[366.83,34.23],[367.71,34.27],[368.58,34.29],[369.46,34.31],[370.33,34.32],[371.21,34.33],[372.08,34.33],[372.96,34.33],[373.83,34.32],[374.71,34.3],[375.58,34.28],[376.46,34.26],[377.33,34.22],[378.21,34.18],[379.08,34.14],[379.96,34.09],[380.83,34.03],[381.71,33.97],[382.58,33.9],[383.46,33.81],[384.33,33.72],[385.21,33.62],[386.08,33.51],[386.96,33.39],[387.83,33.26],[388.71,33.12],[389.58,32.97],[390.46,32.81],[391.33,32.64],[392.21,32.46],[393.08,32.27],[393.96,32.07],[394.83,31.86],[395.71,31.64],[396.6,31.43],[397.5,31.23],[398.42,31.04],[399.36,30.86],[400.31,30.69],[401.28,30.53],[402.27,30.38],[403.27,30.24],[404.28,30.11],[405.31,29.99],[406.36,29.88],[407.42,29.78],[408.5,29.69],[409.6,29.6],[410.71,29.53],[411.83,29.47],[412.89,29.41],[413.87,29.36],[414.78,29.3],[415.63,29.26],[416.4,29.21],[417.1,29.18],[417.74,29.14],[418.3,29.11],[418.79,29.08],[419.21,29.06],[419.56,29.04],[419.85,29.02],[420.06,29.01],[420.2,29],[420.27,29]],[[360.27,34],[360.31,34.01],[360.41,34.02],[360.55,34.04],[360.74,34.06],[360.97,34.09],[361.25,34.12],[361.58,34.16],[361.96,34.21],[362.38,34.26],[362.85,34.32],[363.36,34.39],[363.92,34.46],[364.53,34.53],[365.19,34.62],[365.89,34.7],[366.64,34.8],[367.39,34.91],[368.13,35.05],[368.87,35.21],[369.6,35.39],[370.33,35.59],[371.06,35.81],[371.78,36.05],[372.5,36.32],[373.22,36.61],[373.93,36.92],[374.64,37.25],[375.34,37.6],[376.04,37.97],[376.73,38.37],[377.42,38.78],[378.11,39.22],[378.83,39.64],[379.57,40.04],[380.34,40.41],[381.14,40.77],[381.96,41.11],[382.81,41.43],[383.69,41.73],[384.6,42.02],[385.53,42.28],[386.49,42.52],[387.48,42.74],[388.49,42.95],[389.54,43.13],[390.61,43.29],[391.71,43.44],[392.83,43.56],[393.97,43.68],[395.12,43.78],[396.28,43.88],[397.45,43.96],[398.63,44.04],[399.83,44.11],[401.03,44.16],[402.25,44.21],[403.48,44.25],[404.72,44.28],[405.98,44.29],[407.24,44.3],[408.52,44.3],[409.81,44.29],[411.11,44.27],[412.42,44.23],[413.65,44.21],[414.8,44.18],[415.87,44.15],[416.85,44.13],[417.76,44.11],[418.58,44.09],[419.31,44.07],[419.97,44.05],[420.55,44.04],[421.04,44.03],[421.45,44.02],[421.78,44.01],[422.02,44.01],[422.19,44],[422.27,44]],[[396.27,11.73],[396.21,11.73],[396.1,11.73],[395.94,11.73],[395.72,11.73],[395.45,11.73],[395.12,11.73],[394.74,11.73],[394.3,11.72],[393.81,11.72],[393.26,11.72],[392.66,11.72],[392,11.72],[391.29,11.71],[390.53,11.71],[389.71,11.71],[388.83,11.7],[387.97,11.73],[387.14,11.78],[386.32,11.87],[385.53,11.98],[384.75,12.12],[383.99,12.29],[383.25,12.49],[382.53,12.71],[381.83,12.97],[381.15,13.25],[380.49,13.57],[379.85,13.91],[379.23,14.28],[378.63,14.68],[378.05,15.11],[377.49,15.57],[376.95,16.04],[376.44,16.51],[375.96,17],[375.51,17.5],[375.08,18.01],[374.69,18.53],[374.31,19.06],[373.97,19.61],[373.65,20.16],[373.37,20.72],[373.1,21.29],[372.87,21.88],[372.66,22.47],[372.48,23.07],[372.33,23.69],[372.21,24.31],[372.07,24.95],[371.93,25.61],[371.78,26.28],[371.63,26.97],[371.46,27.67],[371.29,28.39],[371.11,29.12],[370.92,29.88],[370.73,30.64],[370.53,31.42],[370.31,32.22],[370.1,33.03],[369.87,33.86],[369.64,34.7],[369.39,35.56],[369.14,36.44],[368.89,37.29],[368.63,38.12],[368.37,38.92],[368.1,39.7],[367.83,40.46],[367.56,41.2],[367.28,41.91],[367,42.59],[366.72,43.26],[366.43,43.9],[366.14,44.52],[365.84,45.11],[365.54,45.68],[365.23,46.23],[364.92,46.75],[364.61,47.25],[364.3,47.74],[363.99,48.21],[363.67,48.68],[363.36,49.13],[363.05,49.57],[362.74,50],[362.42,50.42],[362.11,50.83],[361.8,51.22],[361.49,51.61],[361.17,51.98],[360.86,52.34],[360.55,52.68],[360.24,53.02],[359.92,53.34],[359.61,53.66],[359.32,53.95],[359.05,54.22],[358.79,54.48],[358.56,54.71],[358.34,54.93],[358.15,55.12],[357.97,55.3],[357.81,55.45],[357.68,55.59],[357.56,55.71],[357.46,55.8],[357.39,55.88],[357.33,55.94],[357.29,55.98],[357.27,56]],[[297.27,13.23],[297.21,13.22],[297.1,13.21],[296.94,13.2],[296.72,13.19],[296.45,13.17],[296.12,13.15],[295.74,13.13],[295.3,13.1],[294.81,13.06],[294.26,13.03],[293.66,12.99],[293,12.95],[292.29,12.9],[291.53,12.85],[290.71,12.8],[289.83,12.74],[288.99,12.73],[288.17,12.75],[287.39,12.82],[286.64,12.93],[285.92,13.08],[285.24,13.27],[284.58,13.5],[283.96,13.78],[283.36,14.09],[282.8,14.45],[282.27,14.85],[281.77,15.29],[281.3,15.77],[280.86,16.29],[280.46,16.85],[280.08,17.46],[279.72,18.09],[279.39,18.74],[279.07,19.42],[278.78,20.13],[278.5,20.86],[278.24,21.61],[278,22.39],[277.78,23.19],[277.58,24.02],[277.4,24.87],[277.24,25.75],[277.1,26.65],[276.98,27.57],[276.88,28.52],[276.8,29.5],[276.74,30.5],[276.68,31.44],[276.62,32.31],[276.57,33.12],[276.53,33.88],[276.48,34.56],[276.44,35.19],[276.41,35.75],[276.38,36.25],[276.35,36.69],[276.33,37.06],[276.31,37.38],[276.29,37.62],[276.28,37.81],[276.27,37.94],[276.27,38]],[[158.27,12.6],[158.32,12.6],[158.43,12.6],[158.6,12.61],[158.81,12.62],[159.09,12.64],[159.42,12.65],[159.8,12.67],[160.24,12.69],[160.73,12.72],[161.28,12.74],[161.88,12.77],[162.53,12.81],[163.24,12.84],[164.01,12.88],[164.83,12.92],[165.71,12.96],[166.55,13.03],[167.35,13.13],[168.12,13.26],[168.85,13.41],[169.55,13.59],[170.22,13.8],[170.85,14.03],[171.44,14.3],[172,14.59],[172.52,14.9],[173.01,15.25],[173.46,15.62],[173.88,16.02],[174.26,16.45],[174.61,16.9],[174.92,17.38],[175.22,17.89],[175.5,18.41],[175.77,18.95],[176.02,19.52],[176.25,20.1],[176.47,20.71],[176.67,21.34],[176.86,21.98],[177.03,22.65],[177.19,23.34],[177.33,24.05],[177.46,24.78],[177.56,25.53],[177.66,26.3],[177.74,27.09],[177.8,27.91],[177.86,28.67],[177.91,29.38],[177.96,30.04],[178.01,30.65],[178.05,31.21],[178.09,31.71],[178.13,32.17],[178.16,32.58],[178.19,32.93],[178.21,33.24],[178.23,33.49],[178.24,33.7],[178.26,33.85],[178.26,33.95],[178.27,34]],[[57.27,13.03],[57.21,13.03],[57.1,13.03],[56.94,13.02],[56.72,13.02],[56.45,13.02],[56.12,13.02],[55.74,13.01],[55.3,13.01],[54.81,13],[54.26,12.99],[53.66,12.99],[53,12.98],[52.29,12.97],[51.53,12.96],[50.71,12.95],[49.83,12.94],[48.99,12.97],[48.17,13.04],[47.39,13.15],[46.64,13.3],[45.92,13.5],[45.24,13.73],[44.58,14],[43.96,14.31],[43.36,14.66],[42.8,15.05],[42.27,15.49],[41.77,15.96],[41.3,16.47],[40.86,17.02],[40.46,17.62],[40.08,18.25],[39.73,18.91],[39.41,19.6],[39.12,20.31],[38.85,21.05],[38.62,21.82],[38.4,22.61],[38.22,23.43],[38.06,24.28],[37.94,25.16],[37.83,26.06],[37.76,26.99],[37.71,27.94],[37.69,28.92],[37.7,29.93],[37.74,30.97],[37.8,32.03],[37.86,33.03],[37.91,33.96],[37.96,34.82],[38.01,35.62],[38.05,36.35],[38.09,37.01],[38.13,37.61],[38.16,38.14],[38.19,38.61],[38.21,39],[38.23,39.34],[38.24,39.6],[38.26,39.8],[38.26,39.93],[38.27,40]],[[-152.73,12.71],[-152.68,12.71],[-152.57,12.71],[-152.4,12.7],[-152.19,12.7],[-151.91,12.7],[-151.58,12.7],[-151.2,12.69],[-150.76,12.69],[-150.27,12.69],[-149.72,12.68],[-149.12,12.68],[-148.47,12.67],[-147.76,12.67],[-146.99,12.66],[-146.17,12.65],[-145.29,12.65],[-144.45,12.68],[-143.64,12.75],[-142.86,12.85],[-142.11,12.99],[-141.39,13.17],[-140.7,13.39],[-140.04,13.64],[-139.42,13.93],[-138.83,14.26],[-138.26,14.62],[-137.73,15.02],[-137.23,15.46],[-136.76,15.94],[-136.33,16.45],[-135.92,17],[-135.54,17.59],[-135.19,18.19],[-134.85,18.8],[-134.54,19.42],[-134.24,20.04],[-133.96,20.68],[-133.7,21.33],[-133.47,21.99],[-133.25,22.66],[-133.05,23.34],[-132.87,24.03],[-132.71,24.73],[-132.57,25.44],[-132.45,26.16],[-132.35,26.89],[-132.26,27.62],[-132.2,28.38],[-132.14,29.08],[-132.09,29.73],[-132.04,30.34],[-131.99,30.91],[-131.95,31.42],[-131.91,31.89],[-131.87,32.31],[-131.84,32.69],[-131.81,33.02],[-131.79,33.3],[-131.77,33.53],[-131.76,33.72],[-131.74,33.86],[-131.74,33.95],[-131.73,34]]]},Ts={x:930,z:-1150,radius:1e3,ribs:62,rib0:14};function Es(e,t){let n=e/Ts.radius,r=Ts.radius-t;return{x:Ts.x+r*Math.sin(n),z:Ts.z+r*Math.cos(n)}}var ec=(e,t=0)=>-e/Ts.radius-t,tc=(e,t)=>Math.hypot(e.x-t.x,e.z-t.z),nc=(e,t)=>({u:Math.atan2(e-Ts.x,t-Ts.z)*Ts.radius,v:Ts.radius-Math.hypot(e-Ts.x,t-Ts.z)});function rc(e){let t=ws.edge.findIndex(([t])=>t>=e);if(t<=0)return 0;let[n,r]=[ws.edge[t-1],ws.edge[t]];return n[1]+(r[1]-n[1])*(e-n[0])/(r[0]-n[0])}var ic=6.5,ac=e=>ws.doors.reduce((t,[n,r,i])=>e>n-1&&e<r+1&&i>t?i:t,ic),oc=ws.things.map(([e,t,n])=>({...Es(e,t),r:n})),sc=ws.lamps.map((e,t)=>({id:e,...oc[oc.length-ws.lamps.length+t]}));function cc(e,t){let{u:n,v:r}=nc(e,t);return r>=rc(n)?0:n>ws.slabs.u&&r>ws.slabs.v?ws.slabs.height:ws.height}var lc=1.7;function uc(e,t){let{u:n,v:r}=nc(e,t);return r>ac(n)+1&&r<rc(n)-1.3&&r<Math.min(rc(n-lc),rc(n+lc))}var dc=e=>Ts.rib0+Ts.ribs*(e-7.5),fc=2,pc=.4,mc=1.05,hc=1.3,gc=(()=>{let e=[],t=[];for(let n of ws.ways){let r=e.length,i=n.map(()=>0);n.forEach(([e,t],r)=>r&&(i[r]=i[r-1]+Math.hypot(e-n[r-1][0],t-n[r-1][1])));let a=Math.max(1,Math.round(i.at(-1)/fc));for(let t=0,r=1;t<=a;t++){let o=i.at(-1)*t/a;for(;r<n.length-1&&i[r]<o;)r++;let[s,c]=[n[r-1],n[r]],l=(o-i[r-1])/(i[r]-i[r-1]||1),u=e.push({u:s[0]+(c[0]-s[0])*l,v:s[1]+(c[1]-s[1])*l,next:[]})-1;t&&(e[u].next.push(u-1),e[u-1].next.push(u))}t.push([r,e.length])}for(let n of t)for(let r of[n[0],n[1]-1])for(let i of t){let[t,a]=i===n?[r,1/0]:_c(e,e[r],e=>e>=i[0]&&e<i[1]);a<1.5*fc&&(e[r].next.push(t),e[t].next.push(r))}return e})();function _c(e,t,n=e=>!0){let r=-1,i=1/0;return e.forEach((e,a)=>{let o=Math.hypot(e.u-t.u,e.v-t.v);o<i&&n(a)&&([r,i]=[a,o])}),[r,i]}var vc=(()=>{let e=[];for(let t of oc){let n=e.filter(e=>e.some(e=>tc(t,e)<t.r+e.r+2*mc));for(let t of n)e.splice(e.indexOf(t),1);e.push([t,...n.flat()])}return e})();function yc(e){let t=e.map((t,n)=>{let r=e[Math.max(0,n-1)],i=e[Math.min(e.length-1,n+1)],a=tc(r,i)||1;return{x:-(i.z-r.z)/a,z:(i.x-r.x)/a}}),n=e.map(()=>0),r=(n,r)=>({x:e[n].x+t[n].x*r,z:e[n].z+t[n].z*r});for(let i of vc){if(!e.some(e=>i.some(t=>tc(t,e)<t.r+mc)))continue;let a=[1,-1].map(n=>e.map((e,r)=>{let a=t[r];return n*Math.max(0,...i.map(t=>{let r=(t.x-e.x)*a.x+(t.z-e.z)*a.z,i=(t.x-e.x)*a.z-(t.z-e.z)*a.x,o=(t.r+hc)**2-i*i;return o>0&&Math.abs(r)<t.r+4?n*r+Math.sqrt(o):0}))})),o=a.map(e=>Math.max(...e.map((e,t)=>{let n=r(t,e);return Math.abs(e)+(e&&!uc(n.x,n.z)?100:0)}))),s=a[o[0]<=o[1]?0:1];n.forEach((e,t)=>s.forEach((e,r)=>{let i=Math.abs(e)-pc*Math.max(0,Math.abs(t-r)*fc-G.half);i>Math.abs(n[t])&&(n[t]=Math.sign(e)*i)}))}return e.map((e,t)=>{let i=r(t,n[t]),{u:a,v:o}=nc(i.x,i.z),s=[a-lc,a,a+lc];return Es(a,Math.min(Math.max(o,...s.map(e=>ac(e)+1.5)),...s.map(e=>rc(e)-1.8)))})}function bc(e){let t=e.slice(0,1);for(let n=0;n<e.length-1;t.push(e[n]))n=Math.max(n+1,e.findLastIndex(t=>tc(t,e[n])<1.5*fc));return t}function xc(e,t){let n=_c(gc,nc(e.x,e.z))[0],r=_c(gc,nc(t.x,t.z))[0];if(n<0)return[];let i=new Map([[n,0]]),a=new Map,o=[n];for(let e=0;e<o.length;e++){let t=o[e];for(let e of gc[t].next){let n=i.get(t)+Math.hypot(gc[t].u-gc[e].u,gc[t].v-gc[e].v);n>=(i.get(e)??1/0)-1e-9||(i.set(e,n),a.set(e,t),o.push(e))}}if(!i.has(r))return[];let s=[r];for(;s[0]!==n;)s.unshift(a.get(s[0]));return bc(yc(bc(s.map(e=>Es(gc[e].u,gc[e].v)).filter((e,t,n)=>!t||tc(e,n[t-1])>fc/4))))}var Sc=e=>{let t=gc[_c(gc,{u:e,v:12})[0]];return t&&Math.abs(t.u-e)<fc?t.v:11.5},Cc=e=>yc([e-fc,e,e+fc].map(e=>Es(e,Sc(e))))[1],wc=2.6,Tc=(e,t)=>uc(e.x,e.z)&&oc.every(n=>tc(n,e)>n.r+t);function Ec(e,t){for(let n of[wc,mc])for(let r=0;r<6;r+=.5)for(let i of[1,-1]){let a=t(e+i*r);if(Tc(a,n))return a}return t(e)}function el(e){for(let t of[wc,mc])for(let n=0;n<=14;n+=.5)for(let r=0,i=Math.max(1,Math.ceil(n*4));r<i;r++){let a={x:e.x+n*Math.cos(2*Math.PI*r/i),z:e.z+n*Math.sin(2*Math.PI*r/i)};if(Tc(a,t))return a}return e}var tl=(e,...t)=>e.find(e=>t.every(t=>t(e)))??tl(e,...t.slice(0,-1)),nl=Array.from({length:33},(e,t)=>(t%2?1:-1)*Math.ceil(t/2)),rl=e=>e.every((t,n)=>{let r=e[n-1]??t,i=Math.ceil(tc(r,t))||1;return Array.from({length:i},(e,n)=>({x:t.x+(r.x-t.x)*n/i,z:t.z+(r.z-t.z)*n/i})).every(e=>Tc(e,.9500000000000001))}),il=e=>({kind:`wait`,seconds:e}),al=(e,t)=>({kind:`walk`,to:t,by:xc(e,t)}),ol=(e,t)=>rl([e,t])?{kind:`walk`,to:t}:al(e,t),sl=30.6,cl=11,ll=(e,t)=>[{start:e(0,13),heading:ec(t,2.4),stays:!0,day:[{kind:`wait`,seconds:9999,look:{x:e(0,0).x,y:900,z:e(0,0).z+700}}]}],ul=(e,t)=>{let n=e(-30.6,cl),r=e(sl,cl);return[{start:e(-8),heading:ec(t),day:[al(e(-8),r),il(20),al(r,n),il(26),al(n,e(-8))]}]},dl=(e=0,t=0)=>(n,r)=>{let i=(e,t)=>Es(r+e/(1-t/Ts.radius),t),a=e=>[1,-1].map(t=>{let a=Sc(r+e),o=n(e-t*(ia+9)),s=i(e-t*ia,a),c=i(e-t*(ia+1.6),a);return{s:t,work:o,meet:s,before:c,by:xc(o,c),back:al(s,o)}}),o=tl(nl.map(e=>t+e),e=>a(e).every(e=>Tc(e.meet,wc)&&Tc(e.before,wc)),e=>a(e).every(e=>Tc(e.work,wc)),e=>a(e).every(e=>rl([e.work,...e.by,e.before])));return a(o).map(({s:t,work:n,meet:i,by:a,back:s})=>{let c=t>0?ec(r+o):ec(r+o)+Math.PI;return{start:n,heading:c,day:[il(4+e),{kind:`meet`,at:i,heading:c,seconds:32,with:t,by:a},s,{kind:`face`,heading:ec(r,t*1.2)},il(20)]}})},fl=(e,t)=>{let n=e(-12),r=e(13);return[{start:n,heading:ec(t),size:1.1,day:[il(9),al(n,r),il(17),al(r,n),il(8)]},{start:e(-17.5),heading:ec(t),size:.62,lamp:0,day:[{kind:`follow`,id:-1,gap:5.4,seconds:9999}]}]},pl=e=>(t,n)=>{let[r,i]=[e,e+4].map(e=>Ec(e,e=>t(e,13.4)));return[{start:r,heading:ec(n,-1.1),day:[il(40),ol(r,i),{kind:`face`,heading:ec(n,-.6)},il(30),ol(i,r)]}]},ml=[[dl(6)],[fl,pl(-24)],[ll],[dl(14)],[dl(2),pl(23)],[ul],[fl],[dl(8),pl(-19)],[ll],[dl(10,5)],[fl,pl(20)],[dl(18,4)],[],[(e,t)=>{let n=(e,n)=>[-ia,ia,-ia-1.6,ia+1.6].map(r=>Es(t+(e+r)/(1-n/Ts.radius),n)),[r,i]=tl(nl.flatMap(e=>nl.map(t=>[15+t,46+e])).sort((e,t)=>Math.hypot(e[0]-15,e[1]-46)-Math.hypot(t[0]-15,t[1]-46)),e=>n(...e).every(e=>Tc(e,wc))),a=ec(t+r),[o,s,c,l]=n(r,i),[u,d,f,p]=[e(41,31.6),e(35,44.4),e(25,43),e(29,43.6)],[m,h,g,_]=[e(26,52),e(3,52),e(-1.5,49.4),e(14)];return[{start:c,heading:a,day:[{kind:`meet`,at:o,heading:a,seconds:40,with:1,by:xc(u,o)},al(o,u),il(14)]},{start:l,heading:a+Math.PI,day:[{kind:`meet`,at:s,heading:a+Math.PI,seconds:40,with:-1,by:xc(d,f)},al(f,d),il(14)]},{start:m,heading:a+Math.PI,day:[ol(m,h),ol(h,g),il(14),al(g,_),il(16),al(_,p),ol(p,m),il(12)]},{start:e(31.4,52),heading:a+Math.PI,size:.62,lamp:0,day:[{kind:`follow`,id:-1,gap:5.4,seconds:9999}]},{start:e(9,57.6),heading:ec(t,.35-Math.PI/2),size:1.06,day:[il(9999)]}]}],[(e,t)=>[{start:e(25,11.5),heading:ec(t+25,.12)+Math.PI,size:1.14,stays:!0,day:[il(9999)]}]]],[hl,gl]=(()=>{let e=[],t=[];return ml.forEach((n,r)=>{t.push(e.length);let i=dc(r),a=(e,t)=>t===void 0?Ec(i+e,Cc):el(Es(i+e/(1-t/Ts.radius),t));for(let t of n.flatMap(e=>e(a,i))){let n=e.length,r=t.day.map(e=>e.kind===`meet`?{...e,with:n+e.with}:e.kind===`follow`?{...e,id:n+e.id}:e);e.push({...t,id:n,day:r})}}),[e,t]})(),_l=()=>hl,vl=hl.length-1,yl=(()=>{let e=gl[13],{u:t}=nc(hl[e+4].start.x,hl[e+4].start.z);return{coils:[e+2,3,20],tools:[e+1,4,22],line:{id:e+4,over:Es(t+1,rc(t)+1),y:ws.height+.05}}})(),bl=2.4,xl=3.4,Sl=1.4,Cl=2,wl=e=>({lit:e.map(()=>1),by:e.map(()=>-1),out:e.map(()=>!1)});function Tl(e,t,n,r){let i=null,a=()=>i??={lit:[...e.lit],by:[...e.by],out:[...e.out]};for(let r of n){if(!(r.lamp>0))continue;let n=(ra(r.tilt)+G.half*Math.cos(r.tilt))*r.size,o=r.x+n*Math.cos(r.heading),s=r.z+n*Math.sin(r.heading);for(let n=0;n<t.length;n++){let c=(i??e).by[n],l=t[n].x-o,u=t[n].z-s,d=l*l+u*u;c===r.id&&d>xl*xl&&(a().by[n]=-1),c!==-1||r.act!==`walk`||d>bl*bl||(a().by[n]=r.id,a().out[n]=!e.out[n])}}for(let n=0;n<t.length;n++){let t=(i??e).out[n],o=e.lit[n];o!==+!t&&(a().lit[n]=t?Math.max(0,o-r/Sl):Math.min(1,o+r/Cl))}return i??e}var El={from:{x:2488,z:1634},along:{x:-.636,z:-.772}},eu=(e,t)=>({x:El.from.x+El.along.x*e-El.along.z*t,z:El.from.z+El.along.z*e+El.along.x*t}),tu=(e,t)=>(e-El.from.x)*El.along.x+(t-El.from.z)*El.along.z,nu=Math.atan2(El.along.z,El.along.x),ru=[{...eu(735,-420),r:172,high:66,front:nu+2.2,steps:4,seed:3,crown:`rotunda`,town:.55},{...eu(1250,745),r:262,high:112,front:nu-2.4,steps:6,seed:11,crown:`tower`,town:.85},{...eu(1960,-500),r:118,high:40,front:nu+1.9,steps:3,seed:5,crown:`tower`,town:.4},{...eu(180,-215),r:74,high:6.5,front:.4,steps:2,seed:21},{...eu(330,205),r:88,high:8,front:2.2,steps:2,seed:23},{...eu(1420,-235),r:66,high:5.5,front:1,steps:2,seed:25},{...eu(-330,330),r:112,high:17,front:nu,steps:3,seed:27},{...eu(560,60),r:128,high:4,front:0,steps:0,seed:51,sunk:6.5},{...eu(930,-110),r:104,high:4,front:1,steps:0,seed:53,sunk:6},{...eu(1290,90),r:118,high:4,front:2,steps:0,seed:55,sunk:7},{...eu(60,60),r:96,high:4,front:2,steps:0,seed:57,sunk:7},{x:2330,z:-880,r:285,high:128,front:2.7,steps:6,seed:31,crown:`rotunda`,town:.7},{x:640,z:-1330,r:176,high:70,front:-1.2,steps:4,seed:33,crown:`tower`,town:.7},{x:-250,z:-610,r:118,high:38,front:.5,steps:3,seed:35,town:.5},{x:-1760,z:520,r:270,high:118,front:-.5,steps:6,seed:37,crown:`rotunda`,town:.7},{x:-860,z:1420,r:300,high:134,front:-.9,steps:6,seed:39,crown:`tower`,town:.75},{x:-1500,z:-1240,r:220,high:104,front:.7,steps:5,seed:41,crown:`rotunda`,town:.6},{x:2560,z:2680,r:262,high:108,front:-1.5,steps:5,seed:43,crown:`rotunda`,town:.8},{x:3390,z:1230,r:236,high:96,front:2.8,steps:5,seed:45,crown:`tower`,town:.75},{x:1180,z:2420,r:150,high:58,front:-.6,steps:4,seed:47,crown:`tower`,town:.6}],iu=[{...eu(872,-330),yaw:.035-nu,span:108,high:82,bays:`|||..||||`},{x:2392,z:-46,yaw:1.63,span:104,high:78,bays:`||.||`},{x:2200,z:-640,yaw:2.75,span:118,high:92,bays:`||||..|||`},{x:440,z:-1290,yaw:2.62,span:100,high:76,bays:`||.|||`},{x:-560,z:1190,yaw:1.25,span:124,high:98,bays:`|||..||`},{x:-1690,z:250,yaw:1.75,span:116,high:90,bays:`||||.||`},{x:2740,z:2480,yaw:.72,span:112,high:86,bays:`|||.||||`},{x:3240,z:1430,yaw:-1.95,span:104,high:78,bays:`||.||`}],au=[{...eu(1010,560),yaw:.35,radius:68},{...eu(1690,-300),yaw:.5,radius:96},{x:100,z:-830,yaw:.4,radius:52},{x:-760,z:-1250,yaw:.1,radius:190},{x:2960,z:2040,yaw:1.05,radius:120}],ou=2.3,su=(e,t)=>{let n=Math.sin(e*127.1+t*311.7)*43758.5453;return n-Math.floor(n)};function cu(e,t){let[n,r]=[Math.floor(e),Math.floor(t)],[i,a]=[_t(e-n),_t(t-r)],o=su(n,r)+(su(n+1,r)-su(n,r))*i;return o+(su(n,r+1)+(su(n+1,r+1)-su(n,r+1))*i-o)*a}var lu=({seed:e},t)=>1+.13*Math.sin(2*t+e)+.075*Math.sin(3*t+2.1*e)+.04*Math.sin(5*t+1.3*e)+.018*Math.sin(9*t+e),uu=(e,t)=>_t((.02-Math.cos(t-e.front+.35*Math.sin(3*t+e.seed)))/.42);function du(e,t){let n=uu(e,t),r=e.seed,i=[ou,1.72,1.36,1.12,1,.955],a=[-30,-13,-5.4-3*n,-1.9-3.4*n,0,1.1+1.2*n],o=.95,s=a[5];for(let c=0;c<e.steps;c++){let l=c/e.steps,u=.93-.8*l+.03*Math.sin(2*t+1.7*c+r)*Math.min(c,1),d=.95-.36*l**1.2+.035*Math.sin(5*t+2.3*c+r)+.02*Math.sin(11*t+c+r),f=Math.min(u+(d-u)*n,o-.012),p=.007+.05*n,m=Math.min(3.8,e.high*.5)+(e.high-Math.min(3.8,e.high*.5))*(e.steps>1?c/(e.steps-1):1)**1.12;i.push(f,f-p),a.push(s+.35+(m-s)*.1*n,m),s=m,o=f-p}if(i.push(0),a.push(e.high+.4),e.sunk)for(let t=1;t<a.length;t++)a[t]-=e.sunk;return{out:i,y:a,wild:n}}var fu=(e,t,n,r,i)=>i*_t((1-r)/.12)*_t(r/.3)*((cu(t*.021,n*.021)-.5)*.26+(cu(t*.061,n*.061)-.5)*.12)*e.high;function pu(e,t,n,r=du(e,t)){let i=n*e.r*lu(e,t),a=e.x+i*Math.cos(t),o=e.z+i*Math.sin(t),s=1;for(;s<r.out.length-1&&r.out[s]>n;)s++;let[c,l]=[r.out[s-1],r.out[s]],u=mt((c-n)/Math.max(c-l,1e-6),0,1);return z(a,r.y[s-1]+(r.y[s]-r.y[s-1])*u+fu(e,a,o,n,r.wild),o)}function mu(e,t,n){let[r,i]=[t-e.x,n-e.z],a=Math.hypot(r,i);if(a>e.r*ou*1.27)return-30;let o=Math.atan2(i,r);return pu(e,o,Math.min(a/(e.r*lu(e,o)),ou)).y}function hu(e){let t=.6;return{at:z(e.x,0,e.z),radius:Math.max(e.r*1.3,e.high)+8,is:`isle`,near(n,r){let i=mu(e,n.x,n.z),a=P(z(mu(e,n.x-t,n.z)-mu(e,n.x+t,n.z),2*t,mu(e,n.x,n.z-t)-mu(e,n.x,n.z+t)));return Object.assign(r,a),(n.y-i)*a.y}}}function gu(e,t,n,r){let i=Math.max(n-t,0);return{at:z(e.x,e.y+n/2,e.z),radius:Math.hypot(t,n/2)+1,is:r,near(n,r){let a=z(n.x-e.x,n.y-e.y-mt(n.y-e.y,-8,i),n.z-e.z),o=Math.hypot(a.x,a.y,a.z);return Object.assign(r,P(a)),o-t}}}var _u=({x:e,z:t,yaw:n},r,i,a=0)=>z(e+r*Math.cos(n)+a*Math.sin(n),i,t-r*Math.sin(n)+a*Math.cos(n)),vu=[[[3.2,4.8,5.7],[-2.6,12.7,2.1]],[[-3.4,4.5,5.5]],[[0,8.9,4.7],[0,14.3,4.7]],[[0,2.6,7.3]]],yu=e=>z(e,e,e),bu=function(){let e=[],t=[],n=[];for(let r of ru){let i=Tt(700+r.seed),a={at:z(r.x,r.high*.4,r.z),radius:r.r*1.3+(r.crown===`tower`?90:30),isle:r,placed:[],lights:[],falls:[]};e.push(a),n.push(hu(r));let o=(e,t,n,r=1)=>a.placed.push({piece:e,at:t,yaw:n,size:typeof r==`number`?yu(r):r}),s=e=>Math.PI/2-e,c=(e,n,r,i)=>t.push({at:e,size:n,rot:z(0,r,0),is:i}),l=pu(r,r.front,0),u=mt(r.r/230,.62,1.2);r.crown===`rotunda`?(o(`rotunda`,l,s(r.front),u*1.05),n.push(gu(l,27*u,56*u,`rotunda`)),a.lights.push(z(l.x,l.y+30*u,l.z))):r.crown===`tower`&&(o(`tower`,l,s(r.front),u),n.push(gu(l,13*u,146*u,`tower`)),a.lights.push(z(l.x,l.y+107*u,l.z)));let d=du(r,r.front);for(let e=0;e<r.steps;e++){let[n,l]=[6+2*e,7+2*e],u=e<r.steps-1?d.out[l+1]:.05,f=d.y[l]-d.y[n];if(!r.town)continue;let p=Math.min(f*1.5,26),m=pu(r,r.front,d.out[n]),h=z(m.x+Math.cos(r.front)*p*.36,d.y[n]-.2,m.z+Math.sin(r.front)*p*.36);o(`stair`,h,s(r.front),z(.9,f/12,p/24)),t.push({at:z(h.x,h.y+f/2-1.2,h.z),size:z(18,2,Math.hypot(p,f)),rot:z(Math.atan2(f,p),s(r.front),0),is:`stair`});let g=(d.out[l]+u)/2*r.r,_=Math.floor(2*Math.PI*g/15.5);for(let t=0;t<_;t++){let n=r.front+((t+.5)/_-.5)*2*Math.PI,u=du(r,n),d=Math.abs(((t+.5)/_-.5)*2*Math.PI)*g,[f,p]=[e<r.steps-1?u.out[l+1]:.05,u.out[l]],m=(p-f)*r.r,h=i();if(u.wild>.35||d<15||e===r.steps-1&&r.crown)continue;let v=()=>{let e=pu(r,n,p-4.2/r.r,u);o(i()<.74?`cypress`:`pine`,z(e.x,e.y-.4,e.z),i()*6,.62+i()*.5)};if(d<28||m<13)m>7&&v();else if(h<r.town*(1-.5*u.wild)){let t=e===0&&i()<.35?3:Math.floor(i()*3),l=.86+i()*.36,d=pu(r,n,f+(t===3?9.5:7.4)/r.r,u),p=s(n)+(i()-.5)*.16;d.y-=.35,o(`house${t}`,d,p,l),c(z(d.x,d.y+[7.5,6,11,4][t]*l,d.z),z([13,10.5,12,27][t]*l,[17,13,24,8.4][t]*l,[11,10.5,9,14][t]*l),p,`house`);for(let[e,n,r]of vu[t])i()<.7&&a.lights.push(_u({...d,yaw:p},e*l,d.y+n*l,r*l));m>24&&i()<.42&&v()}else h>.62&&v()}if(e===1)for(let e of[-1,1]){let t=r.front+e*52/(d.out[l]*r.r),n=du(r,t),i=pu(r,t,n.out[l]-8/r.r,n);n.wild>.2||(n.out[l]-n.out[l+1])*r.r<26||(o(`stoa`,i,s(t),.8),c(z(i.x,i.y+7.5,i.z),z(40,15,10.5),s(t),`stoa`))}}if(r.sunk){for(let e=0;e<5;e++){let e=i()*2*Math.PI,t=.35+.75*i();for(let n=0;n<15;n++){let n=pu(r,e+12*(i()+i()-1)/(r.r*t),t+16*(i()+i()-1)/r.r);n.y<-2.6&&n.y>-14&&o(`kelp`,n,i()*6.3,z(1.3,(-n.y-.5)*(.72+.28*i()),1.3))}}continue}let f=r.high<=12;if(f&&r.r>70){let e=pu(r,r.front+.9,.18);o(`tholos`,z(e.x,e.y-.5,e.z),s(r.front)+.5),n.push(gu(e,11.5,12,`ruin`))}let p=2*Math.PI*r.r;for(let e=0;e<p/13;e++){let e=i()*2*Math.PI,t=uu(r,e),n=.12+.8*Math.sqrt(i());if(i()>.25+.75*t||t<.6&&r.town)continue;let a=pu(r,e,n),s=Math.abs(pu(r,e,n-.02).y-a.y)<.02*r.r*.9;a.y<2.5||!s||Math.hypot(a.x-r.x,a.z-r.z)<30&&f||(i()<(f?.22:.4)?o(`pine`,z(a.x,a.y-.6,a.z),i()*6.3,.7+i()*.75):o(`bush`,a,i()*6.3,.8+i()*1.7))}for(let e=0;e<p/(f?1.6:7);e++){let e=i()*2*Math.PI,t=pu(r,e,.9*Math.sqrt(i()));t.y<2||cu(t.x*.05,t.z*.05)<.36||!f&&uu(r,e)<.7||o(`grass`,t,i()*6.3,.7+i()*.8)}for(let e=0;e<p/22;e++){let e=i()*2*Math.PI;if(i()>.18+.82*uu(r,e))continue;let t=pu(r,e,.97+.2*i()**2),n=(1.6+7*i()**3)*(r.high>12?1:.6);o(`rock${Math.floor(i()*3)}`,z(t.x,t.y+n*.1,t.z),i()*6.3,z(n,n*(.8+i()*.6),n))}for(let e=0;e<p/70;e++){let e=r.front+(i()-.5)*3.6,t=.985+i()*.05;if(!(Math.abs(e-r.front)*r.r<20))for(let n=0;n<11;n++){let n=pu(r,e+(i()-.5)*24/r.r,t+(i()-.5)*7/r.r);n.y>-1.5&&n.y<.8&&o(`reed`,z(n.x,Math.max(n.y,-.8),n.z),i()*6.3,z(1,.7+i()*.6,1))}}for(let e of a.placed)e.piece===`rock1`&&e.size.x>5&&n.push(gu(e.at,e.size.x*.75,e.size.y*1.6,`rock`))}for(let n of iu){let{yaw:r,span:i,high:a,bays:o}=n,s=i/100,c=a-46*s,l=e=>o[e]===`|`,u={at:_u(n,i*o.length/2,a/2),radius:i*o.length/2+40,placed:[],lights:[],falls:[]};e.push(u);let d=(e,t,i,a,o=0)=>u.placed.push({piece:e,at:_u(n,t,i),yaw:r+o,size:a}),f=(e,i,a,o=0)=>t.push({at:_u(n,e,i),size:a,rot:z(0,r,o),is:`aqueduct`});for(let e=0;e<=o.length;e++){let t=e*i,[p,m]=[l(e-1),l(e)];if(d(`foot`,t,0,yu(s)),f(t,-1,z(28*s,14,40*s)),!p&&!m){let r=(.16+.3*su(e,n.x))*a;d(`pier`,t,r,z(s,r,s)),d(`rock0`,t,r,z(9*s,5*s,7*s)),f(t,r/2,z(20*s,r,16*s))}else{d(`pier`,t,c,z(s,c,s)),d(`impost`,t,c,yu(s)),f(t,(a+20*s)/2,z(19*s,a+20*s,15*s));for(let[i,c]of[[!m&&e<o.length,0],[!p&&e>0,Math.PI]])i&&(d(`ruin`,t,a,yu(s),c),u.falls.push({lip:_u(n,t,a+18.4*s),yaw:r+c,wide:8.6*s}));if(m){d(`span`,t,a,yu(s)),f(t+i/2,a+8*s,z(i,24*s,15*s));for(let e=0;e<8;e++)if(e!==3&&e!==4){let n=(e+.5)/8*Math.PI,r=46.5*s;f(t+i/2+r*Math.cos(n),c+r*Math.sin(n),z(18*s,11*s,15*s),n-Math.PI/2)}u.lights.push(_u(n,t,a+21*s))}}}}let r={at:z(1600,0,600),radius:2600,placed:[],lights:[],falls:[]};e.push(r);for(let e of au){let{radius:n,yaw:i}=e;r.placed.push({piece:`dial`,at:z(e.x,0,e.z),yaw:i,size:yu(n/100)});for(let r=0;r<20;r++){let a=(r+.5)/20*(Math.PI+.2)-.1;t.push({at:_u(e,Math.cos(a)*n,n*Math.sin(a)),size:z(n*.17,n*.15,n*.1),rot:z(0,i,a-Math.PI/2),is:`dial`})}}for(let e=120;e<1880;e+=220)for(let t of[-1,1]){let{x:n,z:i}=eu(e,t*(104-e*.026)-14),a=z(n,0,i);r.placed.push({piece:`lantern`,at:a,yaw:e,size:yu(1.15)}),r.lights.push(z(n,20.8,i))}return{sites:e,solids:t,shapes:n}}(),xu=Array.from({length:15},(e,t)=>470+62*t),Su={half:19.5,roof:-10,mouth:12},Cu=e=>(Math.sqrt(B.inner**2-e*e)-B.centreY)*Math.cos(Tn)-45,wu=[58,92],Tu=-1100,Eu={x:640,z:150,top:-26,step:13,count:47},ed=34.5,td=e=>{let t=e;return()=>((t=t*48271%0x7fffffff)-1)/0x7ffffffe};function nd(){let e=td(7077),t=[],n=(n,r,i,a)=>{let o=[],s=e()<.5?0:Math.PI,c=i;for(let t=0;t<a&&c<Cu(n);t++){let n=e()<(t<5?.12:t<14?.42:.8),r=e()<.09;o.push({depth:c,turn:s+(e()-.5)*.7+(r?Math.PI*(.6+.5*e()):0),size:.78+.34*e()**.7,lit:n?0:(t<9?1:t<18?.6:.38)*(.65+.35*e())}),c+=9+8*e()*e()+(e()<.06?14+16*e():0)}t.push({x:n,z:r,shells:o})};return xu.slice(0,12).forEach(t=>{let r=e();wu.forEach((i,a)=>{for(let o=0;o<7;o++){let s=o===3||o===4;if(!s&&e()<.08)continue;let c=t+10+o*7+(s?(o===3?-1:1)*e()*.8:(e()-.5)*4.4);n(c,i+(e()-.5)*(s?3:7),26+6*a+18*e()*(s?.6:1),Math.round((15+27*r)*(.7+.45*e())))}}),n(t+ed+(e()<.5?-1:1)*(6+e()),30+6*e(),33+4*e(),2+Math.floor(3*e()))}),t.push({x:Eu.x,z:Eu.z,shells:Array.from({length:Eu.count},(t,n)=>({depth:-Eu.top+Eu.step*n+(n===Eu.count-1?0:3*(e()-.5)),turn:(e()-.5)*.8,size:1,lit:n===Eu.count-1?1.6:0}))}),t}function rd(e,t){let n=xu[e]+31+3.5*E(-40,30,t);return z(n,-17.5-6*E(-170,-40,t)-17*E(-40,Su.mouth,t)-26*E(24,104,t),t)}var id=e=>Se(Math.round((e-xu[0]-31)/62),0,11),ad=e=>-vr(yr(Se(e,H.x0,H.x1))),od=44,sd=17,cd=24,ld=-188,ud={x0:330,x1:1540,z0:104,z1:640,floor:Eu.top-Eu.step*Eu.count-6},dd=e=>od+-32.5*E(-25,22,e);function fd(e,t){let n=tr(e,t),r=Math.abs(Math.hypot(n.x,n.y-B.centreY)-(B.inner+B.outer)/2)-(B.outer-B.inner)/2,[i,a]=[er(0,0,0,t),er(0,0,1,t)],o=26*(n.z<0?-1:1)*E(26,6,Math.max(r,Math.abs(n.z)-B.width/2)),s=rr.find(e=>Math.abs(n.x-e)<16),c=s===void 0?0:16*(n.x<s?-1:1)*E(16,7,Math.abs(n.x-s))*E(14,6,Math.abs(n.z));return z(c,o*(a.y-i.y),o*(a.z-i.z))}var pd=class{takes(e){let t=H.r-Math.hypot(e.x-H.cx,e.z+H.mid+H.r);return e.x>H.x0-10&&e.x<H.x1+30&&t>4&&t<210}enter(e){let t=e.voyager;t.dive={way:`in`,hall:id(t.at.x),open:!1,steered:!1,leapWas:!0,turning:0},t.mode=`dive`,t.since=0,delete t.on,delete t.run,delete t.ride}step(e,t,n){let r=e.voyager,i=r.dive;t.leap&&!i.leapWas&&(i.open=!i.open),i.leapWas=t.leap;let{at:a}=r;i.way!==`loose`&&(i.way=i.open?`out`:`in`),i.way===`in`&&a.z>96&&(i.way=`loose`),i.way===`loose`&&i.open&&a.y>-72&&a.z<170&&(i.way=`out`,i.hall=id(a.x));let o=i.way===`loose`?N(this.loose(r,i,t,n),fd(a,e.angles.get(`ring`)??V)):this.led(a,i),s=1-Math.exp(-(i.way===`loose`?1:2.2)*n);if(r.vel=N(r.vel,I(ot(o,r.vel),s)),r.at=N(a,I(r.vel,n)),i.way!==`loose`){let e=Math.atan2(-r.vel.x,-r.vel.z);i.turning=dt(e-r.yaw)*Math.min(1,2.4*n)/n}r.yaw=dt(r.yaw+i.turning*n),this.lie(r,i,n),r.touch={medium:`water`},Object.assign(r.body,{x:r.at.x,y:r.at.y,z:r.at.z,vx:r.vel.x,vy:r.vel.y,vz:r.vel.z,yaw:r.yaw,mode:i.open?`lift`:`fold`,touching:`water`}),r.at.y>-.4&&i.open&&this.leave(r)}led(e,t){if(t.way===`in`){let n=dd(e.z),r=rd(t.hall,e.z+Math.max(n*.55,9));return I(P(ot(r,e)),n)}let n=ad(rd(t.hall,-200).x)-34;if(e.z<n)return z(0,26,-20);let r=12+32*E(60,-20,e.z);return I(P(ot(rd(t.hall,e.z-Math.max(r*.55,9)),e)),r)}loose(e,t,n,r){let{at:i}=e;Math.abs(n.steer)>.1&&(t.steered=!0);let a=i.x<930?-Math.PI/2-.12:Math.PI/2+.12,o=t.steered?-n.steer*.75:Se(dt(a-e.yaw)*.8,-.62,.62);t.turning+=(o-t.turning)*Math.min(1,2.4*r);let s=z(-Math.sin(e.yaw),0,-Math.cos(e.yaw)),c=5.5+12*Math.max(n.throttle,0),l=n.throttle<-.1?2.1*sd:i.y>ld?sd*(.3+.7*E(ld,-148,i.y)):.3*sd,u=N(I(s,c),z(0,t.open?cd:-l*E(ud.floor,ud.floor+30,i.y),0));if(t.steered||(u.z+=Se((108-i.z)*.35,-9,9)-u.z*(1-Math.abs(s.x))),u.z+=14*E(ud.z0+14,ud.z0-6,i.z)-20*E(ud.z1-40,ud.z1,i.z),u.x+=20*E(ud.x0+40,ud.x0,i.x)-20*E(ud.x1-40,ud.x1,i.x),t.open&&i.z<330){let e=E(-330,-110,i.y),t=rd(id(i.x),110);u.x+=(Se((t.x-i.x)*.5,-12,12)-u.x)*e,u.z+=(Se((122-i.z)*.5,-22,12)-u.z)*e}return u}lie(e,t,n){let r=an(e.vel),i=z(-Math.sin(e.yaw),0,-Math.cos(e.yaw)),a=r>1?P(N(i,z(0,Se(e.vel.y/Math.max(r,8),-.55,.55),0))):i,o=P(tn(a,z(0,1,0))),s=P(N(tn(o,a),I(o,Se(-t.turning*.5,-.35,.35)))),c=1-Math.exp(-4*n);e.lie.fwd=P(N(I(e.lie.fwd,1-c),I(a,c))),e.lie.up=P(N(I(e.lie.up,1-c),I(s,c)))}leave(e){e.vel=z(e.vel.x,Math.max(e.vel.y,15),e.vel.z),Object.assign(e.body,{y:.5,vx:e.vel.x,vy:e.vel.y,vz:e.vel.z,mode:`lift`,touching:`air`,air:1}),e.body.last.leap=!0,delete e.dive,e.mode=`lift`,e.since=0}},md=class{under=vn(0);at=z();gaze=z(0,0,-1);back=12;look={yaw:0,pitch:0,idle:9};step(e,t,n,r){let i=e.voyager,a=i.mode===`dive`;if(a&&this.under.value<.01&&(this.at=ot(t.position,i.at),this.gaze=P(ot(t.look,t.position)),this.back=12),Ee(this.under,+!!a,a?5:2.4,r),!a&&this.under.value<.01)return t;Math.abs(n.yaw)+Math.abs(n.pitch)>1e-5?this.look.idle=0:this.look.idle+=r,this.look.yaw=Se(this.look.yaw+n.yaw,-2.6,2.6),this.look.pitch=Se(this.look.pitch+n.pitch,-1.1,1.1),this.look.idle>2&&(this.look.yaw*=Math.exp(-1.2*r),this.look.pitch*=Math.exp(-1.2*r));let o=i.dive?.way===`loose`;this.back+=((o?23:12.5)-this.back)*Math.min(1,.5*r);let s=i.dive?.way===`in`?E(-170,-195,i.at.z):0,c=ot(rd(i.dive?.hall??0,-150),i.at),l=i.yaw+dt(Math.atan2(-c.x,-c.z)-i.yaw)*s+this.look.yaw,u=z(-Math.sin(l),0,-Math.cos(l)),d=o&&this.look.idle>2?.1*Math.sign(-u.x):0,f=N(I(u,-this.back),z(0,o?4.5:2.6,o?2.5:0));this.at=N(this.at,I(ot(f,this.at),1-Math.exp(-(a?3.2+2*s:1.5)*r)));let p=this.look.pitch+(o?0:Se(i.vel.y/60,-.3,.3)),m=P(z(Math.cos(d)*u.x+Math.sin(d)*u.z,Math.tan(Se(p,-1.2,1.2)),Math.cos(d)*u.z-Math.sin(d)*u.x));this.gaze=P(N(this.gaze,I(ot(m,this.gaze),1-Math.exp(-(2.6+3*s)*r))));let h=Se(this.under.value,0,1),g=N(i.at,this.at),_=fn(t.position,g,h),v=P(fn(P(ot(t.look,t.position)),this.gaze,h));return{position:_,look:N(_,I(v,60)),up:P(fn(t.up,z(0,1,0),h)),fov:t.fov+(60-t.fov)*h}}};U(yr(655),60,22);var hd={range:3,sunTint:{50:[1.3700000047683716,.9890000224113464,.6399999856948853],10:[1.371000051498413,.9879999756813049,.640999972820282]},lamps:[[460.66,2.2,-278.78,2.84,.34],[481.31,2.2,-267.97,2.84,.34],[514.74,2.2,-251.74,2.84,.34],[538.79,2.2,-241.01,2.84,.34],[571.15,2.2,-227.76,2.84,.34],[594.28,2.2,-219.09,2.84,.34],[632.38,2.2,-206.22,2.84,.34],[651.47,2.2,-200.41,2.84,.34],[687.34,2.2,-190.61,2.84,.34],[712.58,2.2,-184.58,2.84,.34],[747.12,2.2,-177.45,2.84,.34],[811.98,2.2,-167.46,2.84,.34],[831.82,2.2,-165.28,2.84,.34],[873.52,2.2,-162.01,2.84,.34],[892.21,2.2,-161.12,2.84,.34],[954.58,2.2,-160.71,2.84,.34],[995.67,2.2,-162.58,2.84,.34],[1017.86,2.2,-164.31,2.84,.34],[1077.96,2.2,-171.52,2.84,.34],[1115.01,2.2,-177.85,2.84,.34],[1138.33,2.2,-182.58,2.84,.34],[1175.58,2.2,-191.36,2.84,.34],[1199.14,2.2,-197.7,2.84,.34],[1232.32,2.2,-207.71,2.84,.34],[1255.37,2.2,-215.42,2.84,.34],[1291.44,2.2,-228.77,2.84,.34],[1311.59,2.2,-236.93,2.84,.34],[1368.74,2.2,-262.97,2.84,.34],[480.65,8,-255.19,1.78,.26],[501.86,8,-243.85,2.2,.28],[491.25,8,-248.94,2.2,.28],[499.73,8,-244.86,2.2,.28],[485.18,8,-251.92,2.2,.28],[483.49,14,-247.07,1.78,.26],[502.15,14,-238.08,1.78,.26],[495.13,14,-239.85,2.2,.28],[616.24,2.2,-209.98,2.2,.28],[618.09,2.2,-209.37,2.2,.28],[608.57,2.2,-212.58,2.2,.28],[606.1,2.2,-213.43,2.2,.28],[589.7,8,-208.3,1.78,.26],[619.65,8,-198.01,1.78,.26],[624.22,14,-190.23,1.78,.26],[587.1,20.5,-195.95,1.78,.26],[600.22,20.5,-191.34,1.78,.26],[664.66,8,-184.5,1.78,.26],[655.25,8,-187.13,1.78,.26],[660.63,8,-184.68,2.2,.28],[681.76,14,-172.32,2.2,.28],[670.75,14,-175.18,2.2,.28],[667.35,14,-176.09,2.2,.28],[666.14,14,-176.42,2.2,.28],[655.4,14,-179.4,2.2,.28],[740.22,8,-166.85,1.78,.26],[729.66,8,-168.03,2.2,.28],[740.68,8,-165.84,2.2,.28],[731.74,8,-167.61,2.2,.28],[725.86,8,-168.81,2.2,.28],[723.27,14,-164.14,1.78,.26],[719.15,14,-163.58,2.2,.28],[865.1,2.2,-161.13,2.2,.28],[860.09,2.2,-161.47,2.2,.28],[853.69,2.2,-161.94,2.2,.28],[841.05,2.2,-163,2.2,.28],[853.08,14,-145.64,1.78,.26],[840.43,14,-146.69,1.78,.26],[845.23,20.5,-139.75,1.78,.26],[840.77,20.5,-140.13,1.78,.26],[913.15,2.2,-159.14,2.2,.28],[913.08,2.2,-159.14,2.2,.28],[899.94,2.2,-159.46,2.2,.28],[900.57,8,-149.13,1.78,.26],[925.55,8,-147.81,2.2,.28],[911.66,14,-141.47,2.2,.28],[907.52,14,-141.55,2.2,.28],[903.43,20.5,-136.55,1.78,.26],[1034.5,8,-154.17,1.78,.26],[1047.66,8,-155.64,1.78,.26],[1031.92,8,-153,2.2,.28],[1022.26,8,-152.06,2.2,.28],[1030.7,8,-152.87,2.2,.28],[1040.46,8,-153.91,2.2,.28],[1031.74,8,-152.98,2.2,.28],[1059,14,-150.99,1.78,.26],[1045.04,14,-147.88,2.2,.28],[1026.69,20.5,-140.82,1.78,.26],[1022.69,20.5,-140.45,1.78,.26],[1100.93,2.2,-173.85,2.2,.28],[1100.55,2.2,-173.79,2.2,.28],[1081.21,8,-160.18,1.78,.26],[1096.32,8,-162.61,1.78,.26],[1107.74,14,-158.5,1.78,.26],[1080.71,14,-154.04,1.78,.26],[1098.6,20.5,-150.32,1.78,.26],[1107.27,20.5,-151.82,1.78,.26],[1167.21,8,-177.2,1.78,.26],[1148.99,8,-172.94,1.78,.26],[1147.22,14,-166.4,1.78,.26],[1141.92,14,-165.24,1.78,.26],[1166.98,14,-169.53,2.2,.28],[1166.48,14,-169.41,2.2,.28],[1171.32,14,-170.59,2.2,.28],[1154.94,20.5,-161.47,1.78,.26],[1140.04,20.5,-158.2,1.78,.26],[1212.83,8,-189.47,1.78,.26],[1221.49,8,-191.13,2.2,.28],[1202.87,14,-180.36,1.78,.26],[1228.12,14,-186.36,2.2,.28],[1230.31,14,-187.04,2.2,.28],[1236.12,14,-188.87,2.2,.28],[1238.66,20.5,-184.33,1.78,.26],[1274.84,14,-203.56,1.78,.26],[1291.2,14,-208.19,2.2,.28],[1265.41,20.5,-193.29,1.78,.26],[1335.3,2.2,-245.67,2.2,.28],[1338.49,2.2,-247.11,2.2,.28],[1323.45,2.2,-240.45,2.2,.28],[1330.44,2.2,-243.51,2.2,.28],[1333.07,8,-233.41,1.78,.26],[1325.26,14,-223.49,1.78,.26],[1346.14,14,-232.68,1.78,.26],[1361.63,20.5,-232.67,1.78,.26],[446.37,2.2,-289.61,3.44,.34],[487.33,2.2,-267.84,3.44,.34],[529.26,2.2,-248.01,3.44,.34],[572.08,2.2,-230.18,3.44,.34],[704.9,2.2,-189.01,3.44,.34],[796.09,2.2,-172.13,3.44,.34],[888.47,2.2,-163.87,3.44,.34],[934.85,2.2,-163.01,3.44,.34],[981.21,2.2,-164.33,3.44,.34],[1073.5,2.2,-173.49,3.44,.34],[1164.53,2.2,-191.27,3.44,.34],[1296.93,2.2,-233.74,3.44,.34]],leak:356.27,span:[-512.0897529341477,477.9951985189524],standing:[{is:`spur`,at:[465.66,2.2,-263.16],yaw:-.482,size:[14.5,12.6,19.5],climbs:6.5},{is:`spur`,at:[521.5,2.2,-236.09],yaw:-.42,size:[14.5,12.6,19.5],climbs:6.5},{is:`spur`,at:[577.51,2.2,-213.06],yaw:-.36,size:[14.5,12.6,19.5],climbs:6.5},{is:`spur`,at:[636.24,2.2,-193.02],yaw:-.298,size:[14.5,12.6,19.5],climbs:6.5},{is:`spur`,at:[697.56,2.2,-176.31],yaw:-.234,size:[14.5,12.6,19.5],climbs:6.5},{is:`spur`,at:[756.85,2.2,-164.04],yaw:-.174,size:[14.5,12.6,19.5],climbs:6.5},{is:`spur`,at:[818.28,2.2,-155.2],yaw:-.112,size:[14.5,12.6,19.5],climbs:6.5},{is:`spur`,at:[881.63,2.2,-150.12],yaw:-.048,size:[14.5,12.6,19.5],climbs:6.5},{is:`spur`,at:[942.17,2.2,-149.02],yaw:.012,size:[14.5,12.6,19.5],climbs:6.5},{is:`spur`,at:[1005.67,2.2,-151.81],yaw:.076,size:[14.5,12.6,19.5],climbs:6.5},{is:`spur`,at:[1065.88,2.2,-158.22],yaw:.136,size:[14.5,12.6,19.5],climbs:6.5},{is:`spur`,at:[1127.07,2.2,-168.54],yaw:.198,size:[14.5,12.6,19.5],climbs:6.5},{is:`spur`,at:[1188.96,2.2,-183.02],yaw:.262,size:[14.5,12.6,19.5],climbs:6.5},{is:`spur`,at:[1248.37,2.2,-200.93],yaw:.324,size:[14.5,12.6,19.5],climbs:6.5},{is:`spur`,at:[1306.57,2.2,-222.48],yaw:.386,size:[14.5,12.6,19.5],climbs:6.5},{is:`spur`,at:[1363.31,2.2,-247.59],yaw:.448,size:[14.5,12.6,19.5],climbs:6.5},{is:`spur`,at:[495.52,7.9,-242.72],yaw:-.447,size:[10.75,5.2,5.3],climbs:1.1},{is:`spur`,at:[483.04,7.9,-248.8],yaw:-.46,size:[9.02,5.2,5.3],climbs:1.1},{is:`spur`,at:[494.82,13.9,-235.85],yaw:-.444,size:[10.74,5.2,5.3],climbs:1.1},{is:`spur`,at:[615.12,2.1,-200.92],yaw:-.32,size:[10.88,5.2,5.3],climbs:1.1},{is:`spur`,at:[603.66,2.1,-204.8],yaw:-.332,size:[10.87,5.2,5.3],climbs:1.1},{is:`spur`,at:[659.36,7.9,-181.14],yaw:-.272,size:[10.29,5.2,5.3],climbs:1.1},{is:`spur`,at:[676.06,13.9,-169.91],yaw:-.254,size:[9.22,5.2,5.3],climbs:1.1},{is:`spur`,at:[659.6,13.9,-174.33],yaw:-.27,size:[8.71,5.2,5.3],climbs:1.1},{is:`spur`,at:[736.07,7.9,-162.92],yaw:-.194,size:[10.52,5.2,5.3],climbs:1.1},{is:`spur`,at:[717.82,7.9,-166.68],yaw:-.213,size:[10.42,5.2,5.3],climbs:1.1},{is:`spur`,at:[715.14,13.9,-160.61],yaw:-.214,size:[9.49,5.2,5.3],climbs:1.1},{is:`spur`,at:[857.56,2.1,-152.68],yaw:-.073,size:[9.12,5.2,5.3],climbs:1.1},{is:`spur`,at:[845.15,2.1,-153.66],yaw:-.085,size:[9.49,5.2,5.3],climbs:1.1},{is:`spur`,at:[920.27,2.1,-150.1],yaw:-.01,size:[9.22,5.2,5.3],climbs:1.1},{is:`spur`,at:[905.96,2.1,-150.34],yaw:-.024,size:[9.75,5.2,5.3],climbs:1.1},{is:`spur`,at:[923.36,7.9,-144.07],yaw:-.007,size:[8.8,5.2,5.3],climbs:1.1},{is:`spur`,at:[911.16,13.9,-137.73],yaw:-.019,size:[8.91,5.2,5.3],climbs:1.1},{is:`spur`,at:[1028.18,7.9,-148.85],yaw:.098,size:[9.82,5.2,5.3],climbs:1.1},{is:`spur`,at:[1036.95,7.9,-149.75],yaw:.107,size:[8.69,5.2,5.3],climbs:1.1},{is:`spur`,at:[1048.31,13.9,-144.49],yaw:.117,size:[9.76,5.2,5.3],climbs:1.1},{is:`spur`,at:[1101.64,2.1,-164.89],yaw:.173,size:[10.63,5.2,5.3],climbs:1.1},{is:`spur`,at:[1172.81,13.9,-167.1],yaw:.242,size:[10.11,5.2,5.3],climbs:1.1},{is:`spur`,at:[1219.56,7.9,-186.63],yaw:.292,size:[10.26,5.2,5.3],climbs:1.1},{is:`spur`,at:[1233.19,13.9,-184.01],yaw:.304,size:[9.98,5.2,5.3],climbs:1.1},{is:`spur`,at:[1290.99,13.9,-204.09],yaw:.365,size:[8.93,5.2,5.3],climbs:1.1},{is:`spur`,at:[1340.01,2.1,-237.97],yaw:.422,size:[9.63,5.2,5.3],climbs:1.1},{is:`spur`,at:[1329.92,2.1,-233.51],yaw:.411,size:[10.49,5.2,5.3],climbs:1.1},{is:`rest`,at:[1256.61,2.2,-260.11],yaw:-2.651,size:[1.8,2,.8]},{is:`rest`,at:[1256.3,2.2,-246.95],yaw:3.099,size:[1.8,2,.8]},{is:`seat`,at:[1271.95,2.2,-242.27],yaw:.36,size:[2.2,2.36,5]},{is:`seat`,at:[1261.82,2.2,-233.2],yaw:.347,size:[2.2,2.36,5]},{is:`seat`,at:[1312.5,2.2,-250.99],yaw:.402,size:[2.2,2.36,5]},{is:`seat`,at:[1318.39,2.2,-254.61],yaw:.409,size:[2.2,2.36,5]},{is:`seat`,at:[1324.89,2.2,-256.8],yaw:.416,size:[2.2,2.36,5]},{is:`seat`,at:[1330.88,2.2,-260.13],yaw:.423,size:[2.2,2.36,5]},{is:`seat`,at:[1309.68,2.2,-265.01],yaw:.405,size:[2.2,2.36,5]},{is:`seat`,at:[1315.46,2.2,-268.6],yaw:.412,size:[2.2,2.36,5]},{is:`seat`,at:[1321.87,2.2,-270.77],yaw:.419,size:[2.2,2.36,5]},{is:`seat`,at:[1301.06,2.2,-275.46],yaw:.401,size:[2.2,2.36,5]},{is:`seat`,at:[1306.77,2.2,-279],yaw:.408,size:[2.2,2.36,5]},{is:`seat`,at:[1313.1,2.2,-281.11],yaw:.415,size:[2.2,2.36,5]},{is:`store`,at:[1267.05,2.3,-250.81],yaw:.179,size:[8.4,2.2,2.6]},{is:`store`,at:[972.97,2.3,-186.21],yaw:.415,size:[4.2,2.2,2.6]},{is:`net`,at:[1270.14,2.3,-230.39],yaw:1.154,size:[7,3,2.6]},{is:`net`,at:[1190.72,2.3,-212.58],yaw:1.621,size:[7,3,2.6]},{is:`slats`,at:[1325.78,2.25,-245.01],yaw:.412,size:[7.2,2.4,3.9]},{is:`store`,at:[1225.66,2.3,-201.83],yaw:.302,size:[6.3,2.2,2.6]},{is:`slats`,at:[1153.32,2.25,-184.33],yaw:.227,size:[7.2,2.4,4.28]},{is:`slats`,at:[1163.18,2.2,-187.44],yaw:.238,size:[6.8,.9,2.2]},{is:`rest`,at:[1019.78,2.2,-163.58],yaw:.091,size:[1.8,2,.8]},{is:`rest`,at:[1050.31,2.2,-166.83],yaw:3.263,size:[1.8,2,.8]}]}.standing;function gd(e){return e.flatMap(e=>{let[t,n,r]=e.size,[i,a,o]=e.at,s=e.yaw??0,c=e.climbs??0,l=n-c;if(c<=0)return[{at:z(i,a+n/2,o),size:z(t,n,r),rot:z(0,s,0),is:e.is}];let u=Math.atan2(c,r),d=Math.min(l,3),f=z(Math.sin(s),0,Math.cos(s)),p=P(z(-f.x*c,r,-f.z*c)),m=a+(l+n)/2;return[{at:z(i-p.x*d/2,m-p.y*d/2,o-p.z*d/2),size:z(t,d,Math.hypot(r,c)),rot:z(-u,s,0),is:e.is},{at:z(i,a+(l-d/2)/2,o),size:z(t,l-d/2,r),rot:z(0,s,0),is:e.is}]})}var q={base:2e3,mid:-18,x:24,y:40,z:30,wall:3},_d=(e,t,n)=>z(q.mid+e,q.base+t,n),vd=(q.y**2-q.z**2)/(2*q.z),yd={past:vd,r:q.z+vd},bd=e=>Math.sqrt(Math.max(yd.r**2-e*e,0))-yd.past,J={y:12.9,z:-7.7,half:13.5,wide:3.7},xd=24*M,Sd=z(0,Math.cos(xd),Math.sin(xd)),Cd=z(0,Math.sin(xd),-Math.cos(xd)),Y={x:-6,z:0,tall:7.8,broad:2.15,face:.95,up:Sd,out:Cd,print:{at:4.75,half:2.5,wide:1.3,deep:.62}},wd=(e,t)=>N(z(Y.x,0,Y.z),N(I(Sd,e),I(Cd,Y.face+t))),Td=wd(Y.print.at,.75),Ed={x:-6,z:-10.1,r:4.4,deep:.35},ef={top:z(-6,33,Ed.z),length:15.5},tf={x:-6,half:2,from:3.6},nf=z(0,q.base+21,38),rf=17.7;function af(e){let t=Math.max(-e,.5*M),n=rf*rf/Math.tan(-V),r=Math.min(Math.sqrt(n/Math.tan(t)),2*q.z);return{floor:r,wall:r*Math.tan(t),high:r*Math.sin(t)}}var of=(e,t,n,r)=>({at:_d(e.x,e.y,e.z),size:t,is:n,...r?{rot:r}:{}});function sf(){let{x:e,y:t,z:n,wall:r}=q,i=r/2,a=[of(z(0,-i,0),z(2*(e+r),r,2*(n+r)),`house-floor`),of(z(e+i,t/2,0),z(r,t,2*n),`house-wall`)],o=Math.asin(t/yd.r);for(let t=0;t<6;t++){let n=(t+.5)/6*o,s=2*yd.r*Math.tan(o/6/2)+1;for(let t of[-1,1]){let o=yd.r+i;a.push(of(z(0,o*Math.sin(n),t*(o*Math.cos(n)-yd.past)),z(2*e,s,r),`house-wall`,z(-t*n,0,0)))}}let s=J.y+J.half;a.push(of(z(-e-i,(s+t)/2,0),z(r,t-s,2*n),`house-wall`));for(let t=0;t<7;t++){let[o,c]=[s*t/7,s*(t+1)/7],l=J.wide*ea(((o+c)/2-J.y)/J.half);for(let[t,s]of[[-n,J.z-l],[J.z+l,n]])a.push(of(z(-e-i,(o+c)/2,(t+s)/2),z(r,c-o,s-t),`house-wall`))}let c=N(z(Y.x,0,Y.z),N(I(Sd,Y.tall/2),I(Cd,-.35)));return a.push(of(c,z(2*Y.broad,Y.tall,1.6),`house-seat`,z(xd,0,0))),a}var cf=_d(0,0,-q.z),lf=1.6;function uf(e,t,n=lf){let r=er(cf.x,cf.y,cf.z);return tr(z(r.x+e,r.y+af(V).high+n,r.z+t))}var df=uf(13.1,3.8);function ff(e){let t=q.base+9,n=[_d(-q.x-q.wall,9,J.z),_d(-q.x,9,J.z),_d(-16,9.5,-9.5),uf(-2.2,-4,12.3),uf(5.1,-7.6,8.6),uf(10.1,-7,4.7),uf(13.2,-2.4,1.8),df];return[e,z(e.x-34,e.y+13,65.5),z(e.x-64,e.y+44,68),z(e.x-96,2018,48),z(126,2016,8),z(82,2012,-28),z(44,t,-43),z(0,t,-46),z(-44,t,-46),z(-66,t,-44),z(-80,t,-35),z(-84,t,-26),z(-79,t,-15.5),z(-65,t,J.z-.5),...n]}function pf(){let[e,t]=[2.7,3],n=z(0,Math.sin(V),Math.cos(V)),r=af(V).high+lf-q.z*Math.sin(-V),i=z(Y.x,e,(r-e*Math.cos(V))/Math.sin(-V)),[a,o]=[N(i,I(n,-5)),N(i,z(0,0,5))],s=[0,.25,.5,.75,1].map(e=>[fn(fn(a,i,e),fn(i,o,e),e),fn(z(0,Math.cos(V),Math.sin(-V)),z(0,1,0),e)]),c=wd((e+t*(1-Math.sin(xd))-(Y.face+.75)*Cd.y)/Sd.y,.75).z-t*Math.cos(xd),l=[...[[N(i,I(n,-15)),s[0][1]],...s].map(([e,t])=>[_d(e.x,e.y,e.z),t]),...[0,13,26,39,52,66].map(n=>[_d(Y.x,e+t*(1-Math.cos(n*M)),c+t*Math.sin(n*M)),z(0,Math.cos(n*M),-Math.sin(n*M))]),[_d(Td.x,Td.y,Td.z),Cd]];return{id:`to-the-seat`,part:`governor`,points:l.map(([e])=>e),faces:l.map(([,e])=>e),width:5,stop:!0,gentle:!0}}var mf=[[955,752,-3.6,70,14,-13,1,.62,.62,[-14,0,14,0,14,9.8,-7.8,60,-14,60]],[872,826,-3.6,97,-9,4,1,0,.3,[-29.1,0,30,0,30,5.2,5.8,28,-23.1,28]],[838,722,-3.6,84,24,-5,1,.33,.3,[-30,0,26.1,0,5.4,24.5,-9.6,23.6,-30,3.5]],[742,852,-3.6,80,-20,16,1,.95,.6,[-14,0,14,0,14,9.5,4.9,41.4,-14,6.6]],[690,752,-3.6,88,40,3,1,.62,.3,[-30,0,30,0,30,2.3,5.2,26.5,-30,26.2]],[600,890,-3.6,92,9,-3,1,.33,.3,[-30,0,25.8,0,16.1,24.4,-30,24.1]],[470,800,-3.6,78,-17,-20,1,0,.6,[-10.6,0,14,0,14,58.4,-7,55.4]],[978,779,-.75,96,89.2,.4,0,.95,.3,[-28,0,30,0,30,.9,21.9,28,-7.7,28]],[930,800,-.9,60,88.6,-.5,0,.33,.35,[-26.4,0,30,0,30,22.1,-23.7,22.8]],[975,822,-.8,82,89,.3,0,.62,.3,[-30,0,30,0,30,2.8,11.4,28,-30,28]],[858.01,570.37,-4,97.14,60.03,4.8,1,.758,.336,[-30,0,30,0,30,3.2,3.8,27.8,-18.5,25.4,-30,7.7]],[425.62,498.61,-4,117.9,52.12,11.76,1,.788,.271,[-30,0,30,0,30,22.9,-23.3,24.4,-30,1.5]],[1274.04,560.49,-4,72.9,-27.34,-7.92,1,.436,.351,[-29.6,0,30,0,30,25.6,-13.6,24.9]],[425.31,784.35,-4,74.73,48.84,-2.59,1,.337,.466,[-30,0,30,0,30,2.8,11.1,19.3,-30,17.9]],[76.69,647.81,-4,94.52,-57.73,-4.86,1,.572,.142,[-30,0,30,0,30,5.9,16.1,22.2,-9.1,21.6,-30,1.8]],[1304.73,640.25,-4,51.2,66.11,13.71,1,.801,.264,[-29.3,0,30,0,30,.3,20.6,20.4,-24.6,19.1]],[232.98,656.33,-4,109.19,-22.39,3.21,1,.718,.232,[-27.3,0,30,0,30,4.2,13.6,21.4,-15.7,21.5]],[1167.56,1068.38,-4,85.49,-36.72,-11.84,1,.031,.179,[-30,0,30,0,30,3,1.1,28,-30,28]],[562.16,846.28,-4,54.06,-72.91,-4.49,1,.138,.445,[-30,0,29.9,0,2.5,25.7,-30,27.4]],[522.24,1001.93,-4,74.76,-53.49,12.34,1,.431,.388,[-30,0,30,0,30,1,19.6,23.1,-9.9,20.6,-30,3.6]],[344.17,660.65,-4,128,49.62,-13.68,1,.58,.108,[-30,0,30,0,30,5.1,10.4,24.7,-24.5,24.4,-30,2.7]],[116.9,856.4,-4,81.96,52.88,-6.19,1,.589,.482,[-30,0,30,0,30,6.3,17.5,24,-15.2,22.6,-30,2.9]],[67.2,701.5,-4,96.52,52,-5.04,1,.313,.248,[-30,0,26.6,0,19.4,20.8,-20.5,19.1,-30,6.1]],[802.4,660.24,-4,73.94,-72.45,5.14,1,.5,.361,[-30,0,30,0,30,2.6,8,28,-.6,28,-30,4]],[384.8,676.67,-4,101.03,-25.5,-4.98,1,.834,.275,[-30,0,30,0,30,.5,10.9,27,-8.8,25,-30,3.7]],[1135.09,581.57,-4,70.3,-67.78,-1.37,1,.121,.312,[-30,0,30,0,30,2.1,7.2,26.5,-8.3,26.2,-30,3.1]],[284.23,964.07,-4,115.46,-66.64,-4.48,1,.086,.348,[-30,0,27.4,0,23.2,23.3,-8.7,22.5,-30,5.2]],[703.55,989.98,-4,81.82,35.68,1.91,1,.413,.18,[-30,0,30,0,30,3.7,16.2,25.7,-20,20.7,-30,4.5]],[651.01,979.52,-4,96.04,50.18,13.6,1,.032,.283,[-30,0,26.8,0,12.9,28,-7.7,28,-30,2.4]],[1004.33,928.81,-4,126.7,68.04,10.12,1,.971,.148,[-25.9,0,30,0,30,5.4,3.4,28,-4.9,28]],[340.34,491.79,-2.38,92.21,86.49,1.53,1,.049,.292,[-27.7,0,30,0,30,23.3,-22,21.3]],[178.27,781.98,-1.48,3.57,88.18,-1.79,1,.114,.15,[-30,0,30,0,30,2.4,6.3,23.3,-30,27.8]],[1293.31,805.41,-2.4,11.05,86.6,-1.51,1,.119,.196,[-26.3,0,29.8,0,8.3,27.3,-19.3,25.2]],[378.62,1021.57,-1.31,165.74,87.94,.28,1,.756,.199,[-29.1,0,30,0,30,23.3,-16.8,17.9]],[829.7,792.2,-1.18,58.16,89.6,1.43,1,.046,.12,[-30,0,30,0,30,1.9,16.2,28,-10,28,-30,5.4]],[652.48,490.47,-2.24,92.77,87.95,-1.37,1,.386,.256,[-30,0,30,0,30,3.6,24.8,23.7,-30,26.2]],[418.39,634.26,-2.68,77.17,86.14,-1.99,1,.795,.327,[-30,0,30,0,30,.9,9.3,28,-8.4,28,-30,4.9]],[76.28,755.71,-2.14,97.44,88.68,-1.83,1,.053,.351,[-30,0,27.7,0,24.8,20,-30,16.3]],[1015.66,665.27,-2.62,75.29,85.59,-1.13,1,.59,.421,[-30,0,30,0,30,0,5.7,25,-30,24.6]],[314.02,550.83,-1.14,58.6,90.34,.24,1,.121,.376,[-25.5,0,30,0,30,5.6,3.2,28,-23.1,28]],[1250.17,923.55,-2.46,95.43,87.38,-1.57,1,.532,.425,[-30,0,30,0,30,23.2,-21.3,21.4,-30,.2]],[958.72,763.6,-1.48,69.96,88.14,.26,1,.376,.428,[-28.9,0,30,0,30,1,6.1,25.3,-24.3,26]],[467.34,998.43,-1.14,20.72,87.91,.79,1,.299,.136,[-30,0,27.5,0,14.9,21.9,-13.7,20.1,-30,.5]],[1325.08,819.46,-1.95,42.89,88.27,-1.6,1,.55,.448,[-30,0,26,0,18.9,20.8,-18.6,20.3,-30,.5]],[256.35,517.95,-2.7,116.28,87.77,.8,1,.253,.34,[-30,0,30,0,30,1.1,18.4,28,-30,28]],[1249.78,815.12,-2.65,67.56,86.68,1.72,1,.967,.266,[-30,0,30,0,30,3.4,19.6,28,18.1,28,-12.6,22.5,-30,2.6]],[764.61,829.49,-2.58,123.4,86.28,-.4,1,.163,.299,[-26.1,0,30,0,30,28,28.4,28,-13.3,25]],[653.39,903.16,-2.62,105.56,89.79,-1.45,1,.147,.306,[-29,0,30,0,30,2,6,24.7,-7.5,22.9]],[1244.57,997.92,-1.96,140.32,88.86,1.42,1,.585,.494,[-26.6,0,30,0,30,1.8,16.7,23.5,-19.1,19.2]],[1185.13,660.48,-1.53,144.74,86.5,.28,1,.483,.446,[-30,0,30,0,30,28,-4.4,28,-30,4]],[568.13,902.48,-2.22,37.04,88.4,1.61,1,.028,.497,[-30,0,30,0,30,27.6,-6.9,27.8,-30,.4]],[114.81,1057.48,-2.35,158.73,85.73,1.64,1,.648,.411,[-30,0,27.9,0,20.8,22.5,-8.1,20.9,-30,1]],[110.74,604.77,-1.51,160.23,89.38,-1.45,1,.675,.115,[-28.2,0,30,0,30,.4,12.7,24.6,-21.9,20.7]],[1243.25,575.22,-1.17,32.99,85.95,1.2,1,.264,.466,[-30,0,30,0,30,3.9,8.1,28,-12.6,28,-30,4.3]],[67.32,750.46,-2.27,60.6,85.65,-.67,1,.078,.358,[-30,0,27.2,0,22.8,22,-10.8,21,-30,0]],[992.5,773.79,-1.3,57.39,89.92,-1.7,1,.438,.311,[-26.3,0,30,0,30,2.1,6.5,24.1,-13.6,23.3]],[348.72,797.17,-2.22,122.12,87.34,-.2,1,.67,.478,[-28.9,0,29,0,16.1,24.2,-24.2,22.6]],[1090.73,536.44,-2.61,60.94,88.33,.1,1,.509,.124,[-30,0,27.1,0,21.8,24.3,-21.5,17.8,-30,3.3]],[405.69,921.29,-2.29,116.25,89.15,-1.4,1,.92,.282,[-30,0,27,0,23.9,28,-14.5,28,-30,4]],[161.76,817.06,-2.57,116.1,88.75,-.32,1,.187,.293,[-30,0,27.3,0,9.4,19.2,-17.3,17.2,-30,0]],[1044.7,907.39,-1.27,32.62,88.27,.3,1,.1,.208,[-30,0,30,0,30,2.2,24.4,25.3,-30,26]],[90.05,554.64,-1.87,48.83,88.98,.06,1,.945,.279,[-25.7,0,30,0,30,28,-23.1,28]],[1079.99,512.92,-1.9,179.21,86.26,.36,1,.564,.464,[-30,0,30,0,30,5,14.1,25.7,-4.5,25.9,-30,5.8]],[166.84,902.87,-2.01,120.63,87.46,1.93,1,.608,.444,[-27.3,0,29.9,0,8,21.8,-12.2,20.2]],[1065.64,807.73,-1.37,32.2,89.84,-.52,1,.842,.278,[-30,0,30,0,30,2.1,19.8,20.6,-17.2,16.9,-30,4.4]],[553.47,975,-1.61,163.11,87.05,-.01,1,.707,.458,[-30,0,30,0,30,7.4,2.7,28,-16.2,28,-30,2.1]],[894.61,488.71,-1.4,114.13,86.04,1.02,1,.173,.35,[-30,0,30,0,30,28,-8.5,28,-30,3.5]],[280.57,954.93,-1.44,146.29,90.13,1.79,1,.283,.363,[-30,0,30,0,30,28,-1,28,-30,2.4]],[219.92,759.69,-1.24,166.24,85.63,.47,1,.499,.108,[-29.1,0,30,0,30,1.2,19.6,24.2,-22.3,25.1]],[464.92,673.58,-1.65,124.82,85.9,1.36,1,.034,.132,[-26.3,0,30,0,30,28,26.2,28,-21.9,18.9]],[1322.32,1088.67,-1.43,11.4,86.5,.8,1,.316,.415,[-30,0,29.2,0,7.8,25,-16.3,24.9,-30,.5]],[555.1,994.06,-2.23,70.47,87.87,-1.73,1,.208,.296,[-30,0,26.5,0,13.5,27.4,-30,21.2]],[50.61,753.7,-2.21,78.91,87.78,-1.85,1,.849,.279,[-30,0,26.7,0,17.2,28,-30,28]],[493.6,719.12,-2.65,144.75,86.79,-.52,1,.534,.164,[-26.7,0,30,0,30,3.7,15.5,22.4,-21.9,16.9]],[49.12,832.41,-1.91,114.61,86.2,.43,1,.185,.437,[-30,0,30,0,30,4,8.3,28,-30,28]],[548.07,667.07,-1.15,128.52,86.7,-1.84,1,.909,.453,[-30,0,26.8,0,23.7,24,-19.3,22.2,-30,6.8]]],X=16.4,hf=1.25,gf=1.025,_f=15.6,vf={466:[3.39,1.69],498:[4.21,4.11],530:[3.86,2.26],562:[1.71,1.92],594:[4.25,4.56]},yf=[[658,303,360,300],[690,3,92,0],[722,3,107,0],[754,-297,-220,-300],[786,-597,-416,-600],[850,-597,-510,-600],[882,-597,-357,-600],[914,-597,-401,-600],[978,-297,-240,-300],[1010,-297,-230,-300],[1042,-297,-186,-300],[1106,3,72,0],[1138,3,137,0],[1202,3,245,0],[1234,3,234,0],[1298,303,530,300],[1394,909,1084,900]],Z=function(){let e=[];for(let[t,n]of Object.entries(vf))n.forEach((n,r)=>{let i=303+300*r;e.push({id:`lake-${t}-${i}`,x0:i,x1:i+294,s:Number(t),n:0,slope:n*M,torn:null,slat:`slat-${t}-c${i-3}`})});let t=Tt(21);for(let[n,r,i,a]of yf)e.push({id:`lake-${n}-${r}`,x0:r,x1:i,s:n,n:0,slope:(1.6+3*t())*M,torn:`east`,slat:`slat-${n}-c${a}`});let n=z(0,400.35,-459.6),r=Math.cos(wn),i=Math.sin(wn);return e.push({id:`landing`,x0:1262,x1:1399,s:n.y*r-n.z*i,n:n.y*i+n.z*r,slope:2*M,torn:`west`,slat:null}),e}();function bf(e,t,n,r=0){let i=er(t,e.s,e.n);return z(t,i.y+n*Math.sin(e.slope)+r,i.z-n*Math.cos(e.slope))}var xf=e=>bf(e,0,-16.4).y+gf,Sf=e=>Math.min(-16.4+gf/Math.sin(e.slope),_f),Cf=[{row:562,x:738,wide:4.2},{row:594,x:700,wide:4.2}],wf=(()=>{let e=Tt(77),t=Z.flatMap(t=>Array.from({length:Math.floor(e()*3.4)},()=>({from:t,x:t.x0+12+e()*(t.x1-t.x0-40),wide:.7+2.6*e()})));for(let{row:e,x:n,wide:r}of Cf)t.push({from:Z.find(t=>t.s===e&&t.x0<n&&t.x1>n),x:n,wide:r});return t})(),Tf=mf.map(([e,t,n,r,i,a,o,s,c,l])=>{let[u,d]=[Math.cos(-r*M),Math.sin(-r*M)],[f,p]=[Math.cos(i*M),Math.sin(i*M)],[m,h]=[Math.cos(a*M),Math.sin(a*M)],g=(e,t,n)=>{let[r,i]=[e*m+n*h,-e*h+n*m],[a,o]=[t*f-i*p,t*p+i*f];return z(r*u-a*d,o,-(r*d+a*u))},_=Array.from({length:l.length/2},(e,t)=>[l[2*t],l[2*t+1]]);return{foot:z(e,n,-t),along:g(1,0,0),up:g(0,0,1),face:g(0,1,0),outline:_,shod:o===1,sky:[s,c]}}),Q={x0:903,x1:1197,sheets:5,half:14,rows:[498,530,562,594],turned:[78,90,90,96]},Ef={x0:961.8,x1:1020.6},ep=e=>(90-Q.turned[e])*M,tp=-V,np={depth:28,thick:1.6},rp=14/1490,ip=109.5*M,ap={s:(Q.rows[1]+Q.rows[2])/2,n:8.5},op=(e,t)=>Z.find(n=>n.s===e&&n.x0<t&&n.x1>t),sp=Z.find(e=>e.id===`landing`),cp=(e,t,n=0,r=1.6)=>tr(z(t,xf(e)+r,bf(e,t,n).z)),lp=new Map([498,530,562,594].map(e=>[e,wf.filter(t=>t.from.s===e&&t.from.x0>600).sort((e,t)=>t.wide-e.wide)[0].x])),up=z(690,446,-548),dp={row:1426,rest:25*M,open:90*M},fp=90*M,pp=_d(Td.x,Td.y,Td.z),mp=_d(Ed.x,.3,Ed.z),hp=z(404,0,-352),gp=z(394,9,-362),_p=z(330,-.5,-500);function vp(e){let t=ip-(411-e)*rp;return z(1490*Math.sin(t),B.centreY+1490*Math.cos(t),-61)}var yp=(e,t,n,r)=>r?{at:e,size:t,rot:r,is:n}:{at:e,size:t,is:n},bp=tr(z(0,1,0)),xp=(e,t,n)=>yp(er(e.x,e.y,e.z),t,n,z(V,0,0));function Sp(e){return e<1660?120+140*Math.sin((e-1520)/140*(Math.PI/2)):e<1720?260:260-230*((e-1720)/130)**1.6}function Cp(e){let t=[];t.push(xp(z(e*1457.5,80,-80),z(125,80,28),`saddle`));for(let n=1520;n<1850;n+=25){let r=Math.max(Sp(n),Sp(n+25));t.push(yp(z(e*(n+12.5),r/2-6,-45),z(25.5,r+12,390),`horn`))}return t.push(yp(z(e*1512,0,0),z(6,220,220),`bull-gear`)),t}var wp={row:594,x0:742,x1:896},Tp=26;function Ep(e,t,n,r,i){return Array.from({length:i+1},(a,o)=>{let s=o/i,c=1-s,l=i=>c*c*c*e[i]+3*c*c*s*t[i]+3*c*s*s*n[i]+s*s*s*r[i];return z(l(`x`),l(`y`),l(`z`))})}function em(e){let t=e;for(let e=0;e<3;e++)t=[t[0],...t.slice(1).flatMap((e,n)=>[N(I(t[n],.75),I(e,.25)),N(I(t[n],.25),I(e,.75))]),t[t.length-1]];return t}function tm({foot:e,along:t,up:n,outline:r}){let i=r.map(([e])=>e),[a,o]=[Math.min(...i),Math.max(...i)],s=(o-a)/5,c=lt(t,n,tn(t,n));return Array.from({length:5},(i,o)=>{let l=a+s*(o+.5),u=r.flatMap(([e,t],n)=>{let[i,a]=r[(n+1)%r.length];return(e-l)*(i-l)<=0&&e!==i?[t+(a-t)*(l-e)/(i-e)]:[]}),[d,f]=[Math.min(...u),Math.max(...u)];return yp(N(e,N(I(t,l),I(n,(d+f)/2))),z(s,f-d,.8),`shard`,c)})}var nm=2.8;function rm(e,t){let n=(e.x0+e.x1)/2,[r,i]=[Math.cos(e.slope),Math.sin(e.slope)],a=xf(e)-bf(e,n,0).y-.2,o=Sf(e),s=(X-o)/2,c=(e,n)=>N(t,z(0,e*r+n*i,-e*i+n*r)),l=c(a,s),u=z(-e.slope,0,0),d=[-X-.4,X+.4].map(t=>yp(c(a+nm/2,t),z(e.x1-e.x0,nm,.8),`brim`,u));if(e.id!==`landing`)for(let t of[e.x0-n,e.x1-n])d.push(yp(N(c(a+nm/2,0),z(t,0,0)),z(.8,nm,X*2),`brim`,u));return[yp(N(t,z(0,-.25,0)),z(e.x1-e.x0,.5,X*2),`lake`),yp(l,z(e.x1-e.x0,.4,X+o),`lake`,u),...d]}function im(){let e=[{id:`coast`,solids:bu.solids,shapes:bu.shapes}],t=[],n=[],r=[],i=Tt(1931),a=Tt(11),o=()=>fp+(i()+i()+i()-1.5)*5*M,s=[];for(let e=0;e<90;e++){let t=e*4*M,n=B.outer-B.depth/2;s.push(yp(z(n*Math.sin(t),B.centreY+n*Math.cos(t),0),z(104,B.depth,B.width),`rim`,z(0,0,-t)))}for(let e of rr){let t=Math.sqrt(B.inner**2-e**2),n=B.centreY-t+2,r=e===1200?640:B.centreY+t-2;s.push(yp(z(e,(n+r)/2,0),z(e===0?14:6,r-n,8),e===0?`spine`:`mullion`))}e.push({id:`ring`,pivot:{at:z(0,0,0),axis:z(1,0,0)},angle:V,solids:s}),e.push({id:`governor`,parent:`ring`,solids:sf()}),t.push({a:`ring`,b:`governor`,metres:0}),e.push({id:`pool`,parent:`ring`,pivot:{at:cf,axis:z(1,0,0)},angle:-V,solids:[function(){let{high:e,floor:t,wall:n}=af(V),r=-n*Math.sin(-V),i=t*Math.cos(-V);return{at:N(cf,z(0,e-1,(r+i)/2)),size:z(2*q.x,2,i-r),is:`house-pool`}}()]}),n.push(pf()),r.push({id:`governor`,part:`governor`,at:mp,job:`restart`,latchSeconds:8,hold:18,seat:`lean-board`,tone:196}),r.push({id:`sender`,part:`governor`,at:mp,job:`send`,latchSeconds:2,hold:18,seat:`lean-board`,tone:392});let c=[];for(let i=0;i<64;i++){let s=nr(i),l=ir(s)-3;if(l<40)continue;let u=or(s),d=u===null?1/0:u+(a()*2-1)*ar.jag,f=[-l,...rr.filter(e=>Math.abs(e)<l-30),l];for(let a=0;a<f.length-1;a++){let l=f[a]+3,u=Math.min(f[a+1]-3,d);if(u-l<20)continue;let p=(l+u)/2,m=`c${Math.round(f[a])}`,h=`slat-${s}-${m}`;c.push({id:h,row:s,x0:l,x1:u,column:m});let g=s===dp.row&&Math.round(l)===903,_=Math.round(f[a])===Q.x0-3?Q.rows.indexOf(s):-1,v=Z.find(e=>e.slat===h),y=o();_>=0&&(y=ep(_)),g&&(y=dp.rest),v&&(y=tp+v.slope);let b=v?rm(v,z(p,s,0)):[yp(z(p,s,0),z(u-l,np.thick,np.depth),`slat`)];e.push({id:h,parent:`ring`,pivot:{at:z(p,s,0),axis:z(1,0,0)},angle:y,solids:b}),t.push({a:`ring`,b:h,metres:4});let x=g?`jam`:v||_>=0?`still`:`slat`;if(r.push({id:`${h}-e`,part:h,at:z(u-3,s,0),job:x,hold:90,...v?{tone:520+(i*37+a*91)%400}:{}}),r.push({id:`${h}-w`,part:h,at:z(l+3,s,0),job:x,hold:g?520:90}),!v&&_<0)for(let e of[-1,1])n.push({id:`${h}-rail${e<0?`n`:`s`}`,part:h,points:[z(u-1,s+2.3,e*13),z(l+1,s+2.3,e*13)],width:1.6})}}for(let[t,[n,r]]of[[96,702],[660,640],[470,668]].entries())e.push({id:`hanging-${t}`,parent:`ring`,pivot:{at:z(n,r,-4),axis:cm},angle:90*M,solids:[yp(z(n+(t?70:120),r,-4),z(t?140:240,np.thick,np.depth),`slat`)]});let l=z((sp.x0+sp.x1)/2,sp.s,sp.n);e.push({id:`landing`,parent:`ring`,pivot:{at:l,axis:z(1,0,0)},angle:tp+sp.slope,solids:rm(sp,l)}),t.push({a:`ring`,b:`landing`,metres:4}),r.push({id:`landing`,part:`landing`,at:l,job:`still`,tone:440});let u=(e,t=1.6,n=7)=>cp(sp,e,n,t),d=Array.from({length:9},(e,t)=>u(1350+7.5*Math.sin(t*22.5*M),1.6,-.5+7.5*Math.cos(t*22.5*M)));n.push({id:`still`,part:`ring`,points:[u(1296),u(1325),...d,u(1342,1.6,-7.6),u(1330,1.6,-5)],width:10,stop:!0});let f=op(530,800),p=tt([u(1322,1.6,-3),u(1300,1.6,2),u(1274,2.2),z(1246,606,14.5),z(1227,584,16.5),z(1209,561,14),z(1190,549,11),z(1160,ap.s,ap.n),z(1080,ap.s,ap.n),z(1e3,ap.s,ap.n),z(940,ap.s,ap.n),z(905,ap.s-2,8),cp(f,874,2,7.5),cp(f,846,1,3),cp(f,820,0),cp(f,788,0)],4);n.push({id:`street`,part:`ring`,points:p,faces:p.map(()=>bp),width:6,stop:!0});for(let[e,t]of lp){let[r,i]=[op(e-32,t),op(e,t)],a=bf(i,t,-X).z,o=xf(i),s=xf(r),c=(e,n)=>tr(z(t,e,a+n)),l=tt([c(s+1.7,10),c(s+1.9,6.5),c(s+5,4.8),c(o-8,4.6),c(o-1.5,4.6),c(o+5,2.4),c(o+6,-3),c(o+2.6,-8),c(o+1.6,-14)],4);n.push({id:`rain-${e}`,part:`ring`,points:l,width:7,gentle:!0})}let m=B.centreY+Math.sqrt(B.inner**2-900**2)-6,h=cp(op(wp.row,wp.x0),wp.x0,-9),g=Array.from({length:10},(e,t)=>z(900-Tp*(1-Math.sin(t*10*M)),h.y+Tp*(1-Math.cos(t*10*M)),h.z+(7.5-h.z)*t/9)),_=[...[wp.x0,800,850].map(e=>z(e,h.y,h.z)),...g,z(900,m-50,7.5)],v=_.map((e,t)=>lm(N(I(bp,1-Math.min(1,Math.max(0,t-2)/9)),I(z(0,0,1),Math.min(1,Math.max(0,t-2)/9)))));n.push({id:`m900`,part:`ring`,points:_,faces:v,width:4});let y=[z(900,m-90,7.5)],b=[z(0,0,1)],x=tr(z(0,1,0));for(let e=0;e<=90;e+=7.5)y.push(z(900,m+1-Tp+Tp*Math.sin(e*M),33.5-Tp*Math.cos(e*M))),b.push(z(0,-Math.sin(e*M),Math.cos(e*M)));let S=Math.asin(900/1460)/M,C=z(900,m+1,46),w=13.5,T=e=>{let t=1460+38*_t((S-4-e)/6)*_t((e-w)/6);return z(t*Math.sin(e*M),B.centreY+t*Math.cos(e*M),63.5)},E=T(S-3);for(y.push(...Ep(C,z(900,m+1,98),z(E.x+28,E.y-20,74),E,12));b.length<y.length;){let e=(b.length-14)/(y.length-15);b.push(lm(z(0,-(1-e)+x.y*e,.35*Math.sin(Math.PI*e)+x.z*e)))}for(let e=S-4;e>w;--e)y.push(T(e));for(y.push(...em(ff(T(w))));b.length<y.length;)b.push(x);n.push({id:`rim`,part:`ring`,points:y,faces:b,width:4,stop:!0,sight:tr(I(um,9e3))});let D=li(),O=tr(function(e){let t=si(e);return N(N(t.from,I(t.dir,t.length-.5)),I(ti,ci(1)+ii))}(Er)),ee=xi(`bay`,Er,[[z(O.x,622,-4),z(-.35,0,-1)],[z(O.x-2,642,4),z(-1,0,-.5)],[z(O.x-9,660,16),z(-1,-.3,.35)],[z(O.x-23,671,29),z(-.7,-.7,.8)],[z(O.x-41,669,38),z(-.1,-.9,.9)],[z(O.x-55,655,41),z(.5,-.5,1)],[z(O.x-58,637,36),z(.6,0,1)],[z(O.x-48,623,26),z(.4,.5,1)],[z(O.x-30,617,16),z(.1,.65,.8)],[z(1284,616.6,10),bp],[u(1298),bp],[u(1306),bp]].map(([e,t])=>({at:er(e.x,e.y,e.z),up:lm(er(t.x,t.y,t.z)),sway:0,hub:0})));ee[Er].beyond=er(760,562,0),n.push(...ee),e.push({id:`bay`,solids:D}),t.push({a:`bay`,b:`ring`,metres:20}),e.push({id:`cradle-e`,solids:Cp(1)}),t.push({a:`cradle-e`,b:`ring`,metres:20}),e.push({id:`cradle-w`,solids:Cp(-1)}),t.push({a:`cradle-w`,b:`ring`,metres:20}),e.push({id:`drive`,solids:[yp(z(hp.x,7,hp.z),z(18,22,18),`pinion-house`,z(0,45*M,0))]}),t.push({a:`drive`,b:`bay`,metres:40}),r.push({id:`drive`,part:`drive`,at:gp,job:`drive`,hold:60,wet:!0,tone:110}),e.push({id:`quayside`,solids:gd(hd)}),t.push({a:`quayside`,b:`bay`,metres:2}),e.push({id:`walkway`,parent:`cradle-e`,solids:[yp(z(1400,12,-30),z(30,1.5,6),`walkway`)]});let te=Tf.flatMap(tm);Tf.forEach((e,t)=>{let n=Math.max(...e.outline.map(([e])=>e))+Math.min(...e.outline.map(([e])=>e)),i=N(N(e.foot,I(e.along,n/2)),I(e.up,8));r.push({id:`shard-${t}`,part:`shards`,at:z(i.x,Math.max(.5,i.y),i.z),job:`ring`,wet:!0,tone:420+t*53%600})});let ne=Tf[0].foot;te.push(yp(z(ne.x+18,2.6,ne.z+9),z(5.2,5.2,1.2),`fallen-lamp`,z(0,.6,0))),e.push({id:`shards`,solids:te});let re=40*M;e.push({id:`ramp`,pivot:{at:_p,axis:z(Math.sin(-re),0,Math.cos(-re))},angle:0,solids:[yp(z(_p.x+14*Math.cos(re),-1.1,_p.z+14*Math.sin(re)),z(28,.8,60),`ramp`,z(0,-re,0)),yp(_p,z(6,4,8),`shoe`)]}),r.push({id:`ramp`,part:`ramp`,at:z(_p.x,1,_p.z),job:`ramp`,hold:60,wet:!0,tone:330});let ie=U(yr(mr)+18,30,lr);return{id:`meridian`,parts:e,links:t,lines:n,ears:r,places:[{id:`shards`,at:z(565,12,-745),half:z(765,14,345)},{id:`harbour`,at:z(H.cx,60,-300),half:z(470,80,160)},{id:`ledge`,at:z(ie.x,6,ie.z),half:z(45,6,30)},{id:`hulls`,at:z(ie.x-40,12,ie.z+20),half:z(70,12,30)},{id:`lamps`,at:z(1380,60,-250),half:z(170,60,160)},{id:`wound`,part:`ring`,at:z(1330,616,12),half:z(70,25,25)},{id:`street`,part:`ring`,at:z(1050,546,0),half:z(148,62,14)},{id:`lakes`,part:`ring`,at:z(600,535,3),half:z(300,95,22)},{id:`house`,part:`governor`,at:_d(0,q.y/2,0),half:z(q.x-1,q.y/2-1,q.z-1)},{id:`crown`,part:`ring`,at:z(0,1990,60),half:z(170,50,80)}],seats:[{id:`lean-board`,part:`governor`,at:pp,yaw:Math.PI}],words:dm,bound:{at:z(0,0,-300),radius:4e3},dive:new pd,start:{at:z(2488,54,1634),yaw:Math.atan2(.72,.69),mode:`air`,pace:84},winds:om,sun:um,slats:c}}var am=(e,t)=>({id:e,points:tt(t.map(([e,t,n])=>z(e,t,n)),4).map((e,n)=>{let r=Math.min(Math.floor(n/4),t.length-2),i=n/4-r,a=e=>t[r][e]+(t[r+1][e]-t[r][e])*i;return{at:e,speed:a(3),reach:a(4)}})}),om=[am(`sunward`,[[2620,58,1755,74,330],[2250,36,1370,86,330],[1850,42,930,92,300],[1500,116,520,92,260],[1200,250,170,90,210],[960,372,-130,82,160],[800,430,-372,70,130],[690,446,-548,62,120],[575,424,-706,60,130],[420,370,-800,60,140],[265,296,-800,58,150],[160,212,-720,54,150],[128,126,-625,46,150],[165,52,-545,32,140],[250,4,-486,12,120]]),am(`round`,[[2620,58,1755,40,420],[2380,70,1180,60,420],[2120,92,620,66,420],[1975,116,60,66,330],[1880,122,-420,62,300],[1560,110,-640,58,300],[1180,90,-600,52,280],[820,60,-520,42,240],[560,20,-470,24,200],[420,4,-450,10,150]])],sm={points:tt([z(150,0,-500),z(290,0,-436),z(400,0,-392),...[-440,-340,-230,-120,-10].map(e=>U(e,104,0)),U(80,116,0),z(1090,0,-312),z(1138,0,-342),z(1178,0,-352),z(1210,0,-343),z(1233,0,-322),...[104,86,68].map(e=>U(W[Er]-6,e,0))],4),speed:50,height:6,reach:80,rises:60,falls:130},cm=(()=>{let e=tr(z(0,-1,0));return lm(z(0,-e.z,e.y))})();function lm(e){let t=Math.hypot(e.x,e.y,e.z);return z(e.x/t,e.y/t,e.z/t)}var um=z(-Math.cos(46*M)*Math.cos(7*M),Math.sin(7*M),-Math.sin(46*M)*Math.cos(7*M)),dm=[{id:`instructions`,text:`Instructions: restart each transmitter. Record what was tried.`},{id:`first-sight`,text:`An instrument, three kilometres across. Still pointed at the same piece of sky.`},{id:`shards`,text:`Fallen lens glass. Each piece still shows part of what it saw.`},{id:`descendants`,text:`Thirty-one of them. All facing away from it.`},{id:`hulls`,text:`Six hulls begun on the same day. None finished.`},{id:`slat-falls`,text:`It moves. It breaks a little each time it moves.`},{id:`lit-lamps`,text:`One lamp for each year left. Twenty-three are lit.`},{id:`keeper`,text:`One of them cleans the lit ones. Only the lit ones.`},{id:`lakes`,text:`Rain, kept level. Nobody made this. Nobody has seen it.`},{id:`bays`,text:`Inside the lens. The dying field, in four hundred strips.`},{id:`seat`,text:`The seat is for a body that does not bend. Dust, unbroken.`},{id:`twenty-three`,text:`Twenty-three.`},{id:`beam`,text:`It sends along the line it sees. I did not know that.`},{id:`view-back`,text:`From here, the glass where I landed is too small to see.`},{id:`departing`,text:`Recorded: they chose to know. They knew. Then they stopped.`},{id:`return-seats`,text:`Two of them are lying in the seats. Looking.`},{id:`return-year`,text:`Twenty-two.`}],fm=_l(),pm=U(W[Er],0,20),mm=fm.flatMap(e=>e.day.some(e=>e.kind===`meet`)?[e.id]:[]).slice(-4,-2),hm=fm.map(e=>{let t=mm.indexOf(e.id);if(t<0)return e;let n=dc(12)+4+t*5;return{...e,start:Es(n,12+t),heading:Math.PI/2-n/1e3+t*.3,day:[{kind:`lie`,seconds:1e9}]}});function gm(e=`found`){let t=e===`returned`?bo(hm):bo(fm,e===`risen`?K.attend:K.rest);if(e===`returned`)for(let e of t.beings)mm.includes(e.id)&&Object.assign(e,{lie:1,act:`lying`,lift:[1,1,1],tilt:K.seat.tilt,want:K.seat.tilt,goal:K.seat.tilt,base:K.seat.base,wantBase:K.seat.base});return{people:t,tended:wl(sc)}}var _m=({people:e})=>e.beings.filter(e=>e.mood===`away`&&e.base<.1).length>.6*e.beings.length,vm={within:60,pace:14,turning:22};function ym({people:e},t){let n=1-Math.hypot(t.vel.x,t.vel.y,t.vel.z)/vm.pace,r=n>0?e.beings.filter(n=>(n.mood===`noticed`||n.mood===`away`&&e.time-n.moodSince<vm.turning)&&Math.hypot(n.x-t.at.x,n.z-t.at.z)<vm.within):[];if(!r.length)return;let i=e=>r.reduce((t,n)=>t+e(n),0)/r.length;return{at:z(i(e=>e.x),4,i(e=>e.z)),pull:n}}function bm({people:e,tended:t},n,r){let{scene:i,voyager:a,time:o}=n,s=i.watching?n.free.get(i.watching):void 0,c=n.waves.at(-1),l=i.driveLocked&&i.restart===void 0&&!n.story.beats.has(`wound`),u=Cs(e,i.returned?hm:fm,{time:o,voyager:a.at,speed:Math.hypot(a.vel.x,a.vel.y,a.vel.z),call:c&&c.medium!==`void`?{at:c.carrier?a.at:c.origin,since:c.born,held:c.carrier&&c.ended===void 0}:null,glass:s?T(s):null,toward:l?pm:null,act:`quiet`,rise:i.returned?0:Math.min(1,Math.max(0,(i.tilt-V)/(En-V))),ground:uc,posts:oc,eyes:n.shot?[a.at,n.shot.position]:[a.at]},r);return{people:u,tended:u===e?t:Tl(t,sc,u.beings,r)}}var xm=170,Sm=50,Cm=14,wm=30*M;function Tm(e,t){let{beats:n}=t.story,r=t.voyager,i=n=>({id:n,ear:n,at:S(t,e.ears.find(e=>e.id===n))}),a=t.poses.get(`ring`)??rt;if(r.mode!==`adrift`&&!n.has(`beam`)){if(t.ears.get(`governor`)?.latched)return n.has(`risen`)?i(`sender`):void 0;if(r.seat)return i(`governor`);if(t.inside.has(`house`))return{id:`seat`,at:_e(t.poses.get(`governor`)??rt,e.seats[0].at),plain:!0};if(!n.has(`shards`)&&!n.has(`descendants`))return r.at.z<up.z+40||r.at.x<200||r.at.y<100&&r.at.z<-200?{id:`water`,at:z(260,4,-500)}:{id:`tear`,at:up};if(!n.has(`drive-broke`)){let[e,n]=[i(`ramp`),i(`drive`)];return(t.angles.get(`ramp`)??0)<wm&&r.at.y<60&&un(r.at,e.at)<un(r.at,n.at)?e:n}if(r.at.y<60||!n.has(`wound`)){let e=W[Er],n=un(r.at,U(e,24,6));return t.swells.length>0?void 0:{id:`rib`,at:n>60?bi(Er):U(e,6,30)}}if(r.at.x>1250&&r.at.y<480)return t.story.since<Cm?void 0:{id:`street`,at:er(1225,584,16)};if(r.at.y<470&&r.at.x>280){let e=Z.filter(e=>e.slat&&r.at.x>e.x0-20&&r.at.x<e.x1+20&&r.at.y>xf(e)-4).sort((e,t)=>t.s-e.s)[0];if(e&&e.s>=wp.row){let e=cp(op(wp.row,wp.x1-4),wp.x1-4,-9,3);return{id:`leap`,at:_e(a,e)}}let t=(e?.s??Z[0].s)+32,n=lp.get(t),i=bf(op(t,n),n,-16.4);return{id:`rain-${t}`,at:z(n,i.y-9,i.z+2.5)}}return{id:`crown`,at:_e(a,z(0,2030,40))}}}var Em=new Set([`ramp`,`drive`,`restart`,`send`]);function eh(e,t,n,r){let i=t.ears.get(r.id);if(!Em.has(r.job)||!i||i.latched||i.hearing)return 0;let a=Tm(e,t)?.ear===r.id;if(!{ramp:!t.story.beats.has(`drive-broke`)&&(t.angles.get(`ramp`)??0)<wm,drive:!t.story.beats.has(`drive-broke`),restart:a||t.inside.has(`house`),send:a}[r.job])return 0;let o=un(t.voyager.at,S(t,r));return a&&(n.has(r.id)||t.heed!==void 0||r.seat!==void 0||o<Sm)?1:n.has(r.id)||r.job===`restart`||a&&o<xm?.45:0}var th=.03*M,nh=8*M,rh=60*M,ih=[`arrival`,`shards`,`foot`,`climb`,`bays`,`crown`,`restart`,`after`,`departed`,`return`],ah=ie(sm.points).total,oh=z(hp.x-14,95,hp.z-52),sh=yr(mr),ch=`hanging-0`;function lh(e){let t=new Set(Z.map(e=>e.slat)),n=e.filter(e=>e.row>300&&e.row<1600&&Math.abs((e.x0+e.x1)/2)<1100&&!t.has(e.id)&&e.row!==dp.row),r=[];for(let e=0;e<8;e++)r.push(n[Math.floor((e*.618+.13)%1*n.length)].id);return r}var uh=[38,46,53,61,70,79,88,97],dh=_d(0,13,0),fh=z(0,Math.sin(Tn),Math.cos(Tn)),ph=170,mh=230,hh=(e,t,n,r)=>[e,t.x,t.y,t.z,n.x,n.y,n.z,r],gh=U(sh+22,40,lr+3.2),_h=[{from:9.5,keys:[hh(9,z(1180,255,150),z(430,200,-750),66),hh(16.5,z(1090,285,45),z(370,235,-850),64)]},{from:16,keys:[hh(16,z(425,326,-305),z(-180,425,-1105),70),hh(25,z(375,336,-365),z(-220,440,-1165),66)]},{from:24,keys:[hh(24,gh,z(gh.x-100,34,gh.z-34),86),hh(41,z(gh.x-4,gh.y+1,gh.z),z(gh.x-100,46,gh.z-44),88)]},{from:40,keys:[hh(40,z(2330,30,1680),z(-60,777,-900),40),hh(56,z(2270,32,1625),z(-30,800,-870),41),hh(72,z(2200,36,1560),z(0,850,-800),43)]},{from:71,carried:!0,keys:[hh(71,_d(18.5,14,-11),_d(-9,8,-7),56),hh(80,_d(17,14.5,-9),_d(-8,8,-7),54)]},{from:79,keys:[hh(79,z(gh.x-6,gh.y,gh.z+2),z(gh.x-100,56,gh.z-52),88),hh(90,z(gh.x-12,gh.y+2,gh.z),z(gh.x-100,66,gh.z-60),88)]},{from:89,keys:[hh(89,z(1560,60,-1340),z(0,720,-40),78),hh(109,z(1400,74,-1400),z(0,820,-40),78)]},{from:108,keys:[hh(108,z(1600,12,-470),z(1400,125,-60),66),hh(127,z(1545,14,-400),z(1398,165,-60),64)]}],vh={from:_d(19,16,-17.5),to:_d(-12,7.5,-4),fov:51,before:14},yh={from:_d(-2,16,-25),to:_d(-7,8,0),fov:46,stays:3},bh=_h.map(({from:e,keys:t,carried:n})=>({from:e,carried:n,track:Si(t)})),xh=Si([hh(0,z(330,1990,20),z(-20,1950,-330),60),hh(10,z(420,1960,190),z(-60,1840,-340),62),hh(26,z(560,1930,420),z(-80,1720,-340),64)]),Sh=7,Ch=26,wh={back:30,over:6,side:11},Th=e=>z(1476*Math.sin(e),500+1476*Math.cos(e),-64);function Eh(e){return e.story.act}function eg(e,t){let n=ih.indexOf(e.story.act);ih.indexOf(t)>n&&(e.story.act=t,e.story.since=0)}function tg(e,t){return!e.story.beats.has(t)&&(e.story.beats.add(t),!0)}var ng=e=>e.poses.get(`ring`)??rt,rg=(e,t)=>_e(ng(e),t);function ig(e){let t=e.slats,n=lh(e.slats),i=e.ears.find(e=>e.id===`sender`),a=e.slats.map(e=>e.id),o=e.slats.filter(e=>e.row===dp.row&&e.x0>900&&e.x0<1e3).map(e=>e.id),s=new Map(e.ears.map(e=>[e.id,e]));return{scene:()=>({lampsLit:23,crownLamp:0,beam:0,wheel:0,spine:0,gear:0,pinion:0,lensSet:0,rimFlash:-1/0,ribs:W.map(()=>-1/0),descendants:gm(),keeper:{theta:101*M,dir:1,paused:0,blink:-1/0,passed:0},tilt:V,shudder:-1/0,driveHeld:0,driveLocked:!1,restartClock:0,before:{},splashes:[],struck:-1/0,woken:new Set,guide:r(),fallen:[],walkway:!0,planked:!1,returned:!1,years:0,lastGroan:-1/0}),deaf(e,t){let n=e.scene,r=s.get(t)?.job;return r===`drive`?n.driveLocked:r===`ramp`?(e.angles.get(`ramp`)??0)>=rh:r===`slat`||r===`jam`||r===`restart`?n.restart!==void 0:r===`send`?!e.story.beats.has(`risen`)||n.sent!==void 0:r===`still`},asks:(t,n)=>eh(e,t,t.scene.woken,s.get(n))>0,step(e,n,r,i){let a=n.scene,s=n.voyager,d=n.time;n.story.act===`start`&&(n.story.act=`arrival`);for(let t of n.events)l(e,n,t,i);for(let e of t){let t=n.angles.get(e.id);if(t===void 0||Math.abs(t-fp)>nh||t===fp||n.ears.get(`${e.id}-e`)?.hearing||n.ears.get(`${e.id}-w`)?.hearing)continue;let r=12*M*i,a=Math.abs(t-fp)<=r?fp:t+Math.sign(fp-t)*r;n.angles.set(e.id,a),a===fp&&O(n,`click`,_e(n.poses.get(e.id)??rt,z(e.x1-3,e.row,0)),40,.6)}if(d>9&&Eh(n)===`arrival`&&Ce(e,n,`instructions`),d>22&&Eh(n)===`arrival`&&Ce(e,n,`first-sight`),s.touch.medium===`water`&&n.inside.has(`shards`)&&tg(n,`shards`)&&(Ce(e,n,`shards`),eg(n,`shards`)),s.touch.medium!==`air`)for(let e of[`sunward`,`round`])n.lulled.add(e);s.touch.medium===`structure`&&n.inside.has(`crown`)&&tg(n,`crown`)&&eg(n,`crown`);for(let e of o){let t=n.ears.get(`${e}-w`)?.hearing||n.ears.get(`${e}-e`)?.hearing,r=n.angles.get(e)??dp.rest,o=s.run?.line===`m900`?dp.row-gn(ng(n),s.at).y:1/0;if(!t&&o>0&&o<34&&r<dp.open-20*M&&d-a.struck>3){a.struck=d,O(n,`clunk`,s.at,90,1);for(let e of[`vx`,`vy`,`vz`])s.body[e]*=.4}d-a.struck<3?n.angles.set(e,Math.min(dp.open,r+220*M*i)):n.angles.set(e,t?Math.min(dp.open,r+30*M*i):Math.max(dp.rest,r-12*M*i))}for(let e=0;e<3;e++)n.free.has(`hanging-${e}`)||n.angles.set(`hanging-${e}`,90*M+Math.sin(d*.15+e*2)*4*M);u(n),f(e,n,i),a.descendants=bm(a.descendants,n,i),a.watching&&!n.free.has(a.watching)&&(a.watching=void 0),!a.returned&&_m(a.descendants)&&Ce(e,n,`descendants`),p(n,i),n.swells=n.swells.filter(e=>(d-e.born)*e.speed<ah),a.splashes=a.splashes.filter(e=>d-e.born<14);let m=a.returned||a.driveLocked?void 0:ym(a.descendants,n.voyager);m?(Object.assign(a.guide,{lost:0,pull:0}),n.heed=m):a.returned||c(e,n,a.guide,Tm(e,n),i),a.guide.called===d&&n.ears.has(a.guide.id)&&a.woken.add(a.guide.id);let g=a.watching&&n.free.get(a.watching);if(g&&(a.fell=T(g),n.heed={at:a.fell,pull:1}),n.swells.length&&!a.watching&&!s.ride&&s.at.y<40&&s.at.x>380&&s.touch.medium===`water`){let e=yr(s.at.x)+150;n.heed={at:bi(W.reduce((t,n,r)=>Math.abs(n-e)<Math.abs(W[t]-e)?r:t,0)),pull:.75,carried:!0}}if(Eh(n)===`arrival`&&s.touch.medium===`air`){let t=de(e.winds,s.at,190,n.lulled);t&&(t.dir.y<-.25||s.at.y<150&&s.at.z<-300)&&(n.heed={at:s.at.y>150?t.at:oh,pull:.7,carried:!0})}n.shot=h(n),a.restart!==void 0||a.returned||n.story.beats.has(`beam`)||n.ears.get(`drive`)?.hearing||(a.tilt=Math.min(V,a.tilt+th*i));let _=d-a.shudder<1.2?Math.sin((d-a.shudder)*40)*4e-4*(1.2-(d-a.shudder)):0;n.angles.set(`ring`,a.tilt+_),y(e,n,r,i)}};function l(e,t,n,r){let i=t.scene;switch(n.kind){case`tap`:{let e=s.get(n.ear)?.job;i.woken.add(n.ear),e===`drive`&&!i.driveLocked&&(i.pinion+=Math.PI/12,i.shudder=t.time,O(t,`creak`,rg(t,dh),70,.8)),e===`ramp`&&t.angles.set(`ramp`,(t.angles.get(`ramp`)??0)+1.5*M);break}case`heard`:{let a=s.get(n.ear);if(!a)break;a.job===`ramp`&&t.angles.set(`ramp`,Math.min(rh,(t.angles.get(`ramp`)??0)+14*M*r)),a.job===`slat`&&t.angles.set(a.part,((t.angles.get(a.part)??0)+30*M*r)%Math.PI),a.job===`drive`&&!i.driveLocked&&(i.driveHeld+=r,i.gear+=.02*r,i.pinion+=.6*r,i.tilt-=.05*M*r,t.time-i.lastGroan>2.5&&(i.lastGroan=t.time,O(t,`groan`,rg(t,dh),55,.7)),i.driveHeld>=3&&tg(t,`drive-broke`)&&(i.driveLocked=!0,i.watching=ch,be(e,t,ch,z(.01,0,.05)),i.fallen.push(ch),O(t,`tear`,_e(t.poses.get(`hanging-0`)??rt,z(96,702,0)),300,1),O(t,`clunk`,t.voyager.at,60,1)));break}case`latched`:n.ear===`governor`&&i.restart===void 0&&(i.restart=t.time,tg(t,`latched`),eg(t,`restart`),O(t,`clack`,t.voyager.at,90,1)),n.ear===`sender`&&m(t);break;case`enter`:n.place===`harbour`&&(i.returned?tg(t,`return-seats`)&&Ce(e,t,`return-seats`):tg(t,`descendants`),eg(t,`foot`)),n.place===`hulls`&&!i.returned&&tg(t,`hulls`)&&Ce(e,t,`hulls`),n.place===`lamps`&&Ce(e,t,i.returned&&i.years>=1?`return-year`:`lit-lamps`),n.place===`wound`&&tg(t,`wound`)&&(eg(t,`bays`),i.returned||Ce(e,t,`lakes`)),n.place===`street`&&tg(t,`bays`)&&!i.returned&&Ce(e,t,`bays`);break;case`seat`:tg(t,`seat`)&&Ce(e,t,`seat`),eg(t,`crown`);break;case`signal`:{let e=Th(i.keeper.theta);un(rg(t,e),t.voyager.at)<300&&n.medium!==`void`&&(i.keeper.blink=t.time);break}case`splash`:{let r=t.free.get(n.part);if(!r)break;let a=T(r);a.y=0,O(t,`splash`,a,50,1),i.splashes.push({at:a,born:t.time,size:n.part===`hanging-0`?1:.6}),n.part===`hanging-0`&&t.swells.push({...sm,born:t.time}),n.part===`hanging-0`&&Ce(e,t,`slat-falls`)}}}function u(e){let t=e.scene,n=e.voyager.ride;n||(t.ringing=void 0),!n?.line.startsWith(`rib-`)||n.up.y>-.5||t.ringing===n.line||(t.ringing=n.line,tg(e,n.line),d(e,Number(n.line.slice(4))))}function d(e,t){e.scene.ribs[t]=e.time,O(e,`rib`,bi(t),yi[t],1)}function f(e,t,n){let r=t.scene,i=r.keeper,a=rg(t,Th(i.theta)),o=un(a,t.voyager.at);if(o<ph&&(i.paused=t.time+8,i.passed===0&&(i.passed=1)),i.passed===1&&o>mh&&(i.passed=2,r.returned||Ce(e,t,`keeper`)),t.time<i.paused)return;let s=109.5*M-(r.lampsLit-1)*(14/1490),c=109.5*M-14/1490*6;t.time%6/6>.7&&(i.theta+=i.dir*.005219985085756897*n),i.theta>c&&(i.dir=-1),i.theta<s&&(i.dir=1),i.theta=mt(i.theta,s,c)}function p(t,r){let i=t.scene;if(i.returned||t.story.beats.has(`beam`)){i.crownLamp=Math.min(1,i.crownLamp+r*.5),i.beam=i.crownLamp*(.55+.45*Math.max(0,Math.sin(t.time*2*Math.PI*.25))**4);return}let o=t.ears.get(`governor`)?.held??0,s=i.restart===void 0?o:8+(t.time-i.restart),c=i.restartClock;if(i.restartClock=s,s<=0)return;if(c<=0&&Object.keys(i.before).length===0)for(let e of a)i.before[e]=t.angles.get(e)??0;i.wheel=s*.4,i.spine=Math.min(s,25)*.4;let l=0;for(let n of e.slats){if(t.gone.has(n.id)||t.free.has(n.id))continue;let e=(2e3-n.row)/85+Math.abs((n.x0+n.x1)/2)/600,r=_t((s-e)/2.5),a=i.before[n.id]??0;t.angles.set(n.id,a+(fp-a)*r),l+=r}if(i.lensSet=l/e.slats.length,i.restart===void 0)return;let u=e=>tg(t,e);if(s>=25&&u(`lens-set`)&&(i.rimFlash=t.time,O(t,`grind`,z(1512,0,0),40,1),O(t,`grind`,z(-1512,0,0),40,1)),s>=30&&s<=105&&(i.tilt=V+(En-V)*_t((s-30)/75),i.gear=(i.tilt-V)*6,t.time-i.lastGroan>9&&(i.lastGroan=t.time,O(t,`groan`,rg(t,dh),45,1))),s>=105&&(i.tilt=En),s>=31&&t.gone.add(`pool`),s>=31&&u(`walkway-torn`)&&(i.walkway=!1,t.gone.add(`walkway`),O(t,`tear`,z(1400,12,-30),200,.8)),W.forEach((e,n)=>{s>=33+(W.length-1-n)*.7&&t.story.beats.has(`rib-${n}`)&&u(`rib-${n}-freed`)&&d(t,n)}),i.tilt>-40*M&&u(`curtain`)&&(i.curtain=t.time,O(t,`curtain`,z(700,120,-450),30,1)),uh.forEach((r,a)=>{let o=n[a];s>=r&&u(`fall-${a}`)&&!t.gone.has(o)&&(be(e,t,o,z(a%3*.03,0,.12)),i.fallen.push(o),O(t,`crack`,t.poses.get(o)?.p??dh,500,.6))}),s>=107&&s<111&&(i.lampsLit=0),s>=111){let e=Math.min(23,Math.floor((s-111)/.6)+1);e>i.lampsLit&&O(t,`lamp`,rg(t,vp(412-e)),880,.3),i.lampsLit=e}s>=125.3&&u(`twenty-three`)&&Ce(e,t,`twenty-three`),s>=126&&tg(t,`risen`),s>=150&&i.sent===void 0&&m(t),i.sent!==void 0&&(i.crownLamp=Math.min(1,i.crownLamp+r*.7),i.beam=i.crownLamp,t.time-i.sent>1.5&&u(`beam`)&&(Ce(e,t,`beam`),eg(t,`after`)))}function m(e){e.scene.sent=e.time,O(e,`clack`,S(e,i),180,.8)}function h(e){let t=e.scene;if(t.returned||t.restart!==void 0&&t.restart<0)return;if(t.restart===void 0)return g(e)??v(e);let n=(e,t)=>({position:z(e[0],e[1],e[2]),gaze:P(z(e[3]-e[0],e[4]-e[1],e[5]-e[2])),fov:e[6],cut:t});if(t.sent===void 0||e.time-t.sent<1.2){let r=8+(e.time-t.restart);if(r<bh[0].from||r>=126)return;let i=0;for(;i<bh.length-1&&r>=bh[i+1].from;)i++;let{carried:a,track:o}=bh[i],s=o.at(r);if(!a)return n(s,i);let[c,l]=[rg(e,z(s[0],s[1],s[2])),rg(e,z(s[3],s[4],s[5]))];return n([c.x,c.y,c.z,l.x,l.y,l.z,s[6]],i)}let r=n(xh.at(e.time-t.sent),bh.length);if(t.departed===void 0)return r;let{at:i}=e.voyager,a=e.time-t.departed,o=_t(a/5),s=Math.PI-.55*(1-_t(a/12)),c=Math.min(.85,Math.atan2(i.y-1e3,Math.max(i.z,0)+500)),l=z(-Math.sin(s)*Math.cos(c),-Math.sin(c),Math.cos(s)*Math.cos(c)),u={x:Math.cos(s),z:Math.sin(s)},d=z(i.x-l.x*wh.back-u.x*wh.side,i.y-l.y*wh.back+wh.over,i.z-l.z*wh.back-u.z*wh.side);return{...r,position:fn(r.position,d,o),gaze:P(fn(r.gaze,l,o))}}function g(e){let t=e.voyager;if(t.run?.line===`rim`){let{x:n,z:r}=gn(ng(e),t.at);return Math.abs(n-q.mid)<q.x+vh.before&&Math.abs(r)<q.z?_(e,vh,bh.length+2):void 0}if(t.run?.line===`to-the-seat`&&(e.scene.climbed=e.time),!(e.time-(e.scene.climbed??-1/0)>yh.stays))return _(e,yh,bh.length+1)}function _(e,t,n){let[r,i]=[rg(e,t.from),rg(e,t.to)];return{position:r,gaze:P(ot(i,r)),fov:t.fov,cut:n}}function v(e){let t=e.scene,n=e.voyager;if(!t.fell||n.at.y>40||n.ride)return;let r=t.splashes.find(e=>e.size===1);if(!t.watching&&!r)return;let i=r?e.time-r.born:0;if(i>7||r&&Math.hypot(n.vel.x,n.vel.z)>14)return;let a=Math.hypot(t.fell.x-n.at.x,t.fell.z-n.at.z);if(a<25||a>900)return;let o=.45*_t((i-2.5)/4),[s,c]=[Math.cos(o),Math.sin(o)],[l,u]=[(t.fell.x-n.at.x)/a,(t.fell.z-n.at.z)/a],d=z(l*s+u*c,0,u*s-l*c),f=r?40*(1-_t(i/4)):t.fell.y,p=Math.max(.03,.52*Math.atan2(f,a)),m=3.2;return{position:z(n.at.x-d.x*12-d.z*m,Math.max(1.6,n.at.y+.9),n.at.z-d.z*12+d.x*m),gaze:z(d.x*Math.cos(p),Math.sin(p),d.z*Math.cos(p)),fov:62+18*Math.min(1,p/.5)}}function y(e,t,n,r){let i=t.scene,a=t.voyager;if(t.story.beats.has(`beam`)&&!i.returned){let r=t.time-(i.sent??t.time);r>Sh&&Ce(e,t,`view-back`);let o=a.mode===`seat`||t.inside.has(`crown`)||t.inside.has(`house`),s=n.leap||n.throttle>.1;i.departed===void 0&&o&&(s?r>9:r>Ch)&&(i.departed=t.time,i.departFrom={...a.at},Ce(e,t,`departing`))}if(i.departed!==void 0&&!i.returned){let e=t.time-i.departed;a.mode=`adrift`,delete a.on,delete a.seat;let n=rg(t,nf),r=Math.max(0,e-1.5),o=6*r*r,s=fn(i.departFrom,n,_t(e/2.5));a.at=z(s.x,s.y+fh.y*o,s.z+fh.z*o),a.vel=z(0,fh.y*12*r,fh.z*12*r),e>12&&tg(t,`departed`)&&eg(t,`departed`)}}}function ag(e,t,n){let r=t.scene;og(e,t),r.returned=!0,r.years=n,r.departed=void 0,r.lampsLit=n>=1?22:23,r.planked=!0,r.descendants=gm(`returned`),t.story.act=`return`,t.story.since=0,t.story.beats.add(`returned`),t.said.clear(),t.queue=[],delete t.words;let i=t.voyager;t.voyager={...xt(e),signal:i.signal},t.inside.clear(),t.lulled.clear(),t.story.beats.delete(`departed`)}function og(e,t){let n=t.scene;n.tilt=En,t.angles.set(`ring`,En),t.gone.add(`pool`);for(let n of e.slats)t.angles.set(n.id,fp);for(let n of[ch,...lh(e.slats)])t.gone.add(n),t.free.delete(n);t.gone.add(`walkway`),n.walkway=!1,n.driveLocked=!0,n.lensSet=1,n.lampsLit=23,n.crownLamp=1,n.beam=1,n.restart??=-1e3,n.sent??=-1e3,n.restartClock=200;for(let e of[`shards`,`descendants`,`drive-broke`,`wound`,`bays`,`seat`,`latched`,`lens-set`,`twenty-three`,`risen`,`beam`,`crown`])t.story.beats.add(e);n.descendants=gm(`risen`)}var sg=9,cg={blade:1100,still:45};function lg(e){let{voyager:t,time:n,scene:r}=e;if(r.watching&&r.fell&&un(r.fell,t.at)<cg.blade)return[`afraid`,r.fell];if(r.restart!==void 0&&!r.returned){let e=8+n-r.restart-126;if(e>0&&e<sg&&r.sent===void 0)return[`glad`]}if(t.dive?.way===`loose`)return[`mourn`];let i=r.descendants.people.beings.find(e=>e.lie>.6&&Math.hypot(e.x-t.at.x,e.z-t.at.z,t.at.y-2.2)<cg.still);return i&&[`mourn`,{x:i.x,y:2.2,z:i.z}]}var ug=2.4,dg=`
uniform vec3 uAbsorb;
/** Sun let through or kept off, a little soft. */
float sunOn(vec3 p, vec3 n) {
  if (dot(n, uSunDir) < -0.25) return 0.0;
  vec3 s1 = normalize(cross(uSunDir, vec3(0.0, 1.0, 0.0))) * 1.1;
  vec3 s2 = cross(uSunDir, s1);
  vec3 q = p + n * 2.4 + uSunDir * 1.5;
  return 0.25 * (shadowVis(q + s1 + s2) + shadowVis(q + s1 - s2) + shadowVis(q - s1 + s2) + shadowVis(q - s1 - s2));
}
/** A net of light, as water throws it: thin bright seams that run and part. */
float net(vec2 q) {
  float a = noise2(q + vec2(0.21, 0.13) * uTime), b = noise2(q.yx * 1.27 + 4.1 - vec2(0.17, 0.19) * uTime);
  return exp(-pow(a - b, 2.0) * 110.0);
}
vec3 daylight(vec3 p, vec3 n, float open, float vis) {
  float lam = max(dot(n, uSunDir), 0.0);
  vec3 up = skyAt(p, normalize(vec3(n.x, max(n.y, 0.0) + 0.5, n.z)));
  // The sky by the sun is the brighter side of it.
  float toward = 0.5 + 0.5 * dot(n, normalize(vec3(uSunDir.x, 0.35, uSunDir.z)));
  vec3 sky = up * mix(vec3(0.8, 0.86, 0.96), vec3(1.34, 1.12, 0.98), toward);
  // Off the water: the sky again, and the sun's own glitter on what faces down and out.
  vec3 low = uGround + uAmb * 0.32 + uSunCol * 0.085;
  vec3 e = mix(low, sky, n.y * 0.5 + 0.5) * open;
  e += uSunCol * lam * vis * mix(0.75, 1.0, open);
  float near = exp(-max(p.y, 0.0) / 11.0);
  if (near > 0.03 && p.y > -0.2) {
    float along = abs(n.x) > abs(n.z) ? p.z : p.x;
    vec2 q = mix(vec2(along, p.y * 0.55), p.xz, step(0.7, abs(n.y))) * 0.17;
    float a = noise2(q + 0.2 * uTime), b = noise2(q.yx * 1.27 + 4.1 - 0.17 * uTime);
    e += uSunCol * vec3(0.85, 1.0, 0.92) * exp(-pow(a - b, 2.0) * 60.0) * near * near * open * (0.09 + 0.09 * (1.0 - n.y)) * step(n.y, 0.6);
  }
  // Under the sea the light has come down through it, and the waves gather it.
  if (p.y < 0.0) {
    float d = -p.y;
    e *= exp(-uAbsorb * d * 1.5);
    e += uSunCol * vec3(0.55, 0.95, 0.85) * (net(p.xz * 0.31) * 0.6 + net(p.zx * 0.19 + 3.0) * 0.5) * exp(-uAbsorb * d * 2.0) * smoothstep(0.0, 1.2, d) * 0.3 * max(n.y, 0.0);
  }
  return e * underBody(p, n) + lampOn(p, n);
}
/** The last of a low sun along an edge. */
vec3 rim(vec3 n, vec3 v, float vis) {
  float edge = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 3.0);
  float back = pow(max(dot(-v, uSunDir), 0.0), 3.0);
  return edge * (0.05 * uAmb + uSunCol * vis * (0.05 + 0.34 * back) * smoothstep(-0.35, 0.25, dot(n, uSunDir)));
}
/** Where the sea has wetted a wall: dark, and green where it is seldom dry. */
vec3 tideline(vec3 albedo, float y, float rough_) {
  float wet = 1.0 - smoothstep(0.7, 2.6, y - rough_ * 1.4);
  float weed = 1.0 - smoothstep(0.0, 1.3, y - rough_ * 1.2);
  return mix(albedo * mix(1.0, 0.52, wet), vec3(0.055, 0.075, 0.03), weed * 0.72);
}
`,fg=`uniform float uTime;
attribute vec4 aLook;
varying vec4 vLook;
flat varying float vOwnTone;
`+i.replace(`vec4 w = m * vec4(position, 1.0);`,`
    vLook = aLook;
    vec4 w = m * vec4(position, 1.0);
    vOwnTone = fract(sin(dot(m[3].xz, vec2(12.9898, 78.233))) * 43758.5453);
    // Leaves and reeds lean with the wind, the more the higher they stand.
    if (aLook.g > 0.64 && aLook.g < 0.72) {
      float lift = max(position.y, 0.0);
      float gust = sin(uTime * 1.1 + w.x * 0.021 + w.z * 0.016) * 0.6 + 0.4 * sin(uTime * 2.3 + w.x * 0.11 + vOwnTone * 6.0);
      float give = lift < 9.0 && aLook.b > 0.7 ? 0.018 * lift * lift : 0.0014 * lift * lift;
      if (w.y < -0.5) give = 1.1 * lift;   // in the swell, not the wind
      w.xz += vec2(0.82, 0.57) * gust * give + vec2(0.3, -0.2) * sin(uTime * 3.7 + position.x * 2.0 + position.y) * give * 0.35;
    }`),pg=`
${ne}
${h}
${dg}
uniform float uRise;
uniform float uKindled;   // metres down the fairway to which the lights burn
varying vec3 vOwn;
varying vec4 vLook;   // open sky, finish, tone
flat varying float vOwnTone;
void main() {
  vec3 p = vP;
  if (uReflect > 0.5 && p.y < uPlane - 0.05) discard;
  vec3 n = normalize(vN), v = -eyeTo();
  float open = 0.24 + 0.76 * vLook.r;
  int is = int(vLook.g * 8.0);
  float tone = vLook.b;
  vec3 col;
  float vis = sunOn(p, n);
  if (is == 4) {
    // A flame behind old glass; brighter once the ring has risen.
    float beat = 0.88 + 0.12 * sin(uTime * (1.3 + vOwnTone) + vOwnTone * 40.0);
    col = mix(vec3(2.1, 0.86, 0.26), vec3(5.2, 2.5, 0.86), tone) * beat * mix(vec3(1.0), vec3(0.9, 1.15, 1.2), uRise);
    float lit = uKindled - dot(p.xz - vec2(${El.from.x.toFixed(1)}, ${El.from.z.toFixed(1)}), vec2(${El.along.x}, ${El.along.z}));
    col *= 0.22 + 0.78 * smoothstep(0.0, 90.0, lit) + ${ug.toFixed(1)} * exp(-pow((lit - 170.0) / 130.0, 2.0));
  } else if (is == 5) {
    // Needles let a low sun through.
    vec3 leaf = mix(vec3(0.055, 0.092, 0.044), vec3(0.23, 0.225, 0.08), tone * 0.7 + 0.3 * vOwnTone);
    float through = pow(max(dot(-v, uSunDir), 0.0), 4.0) * 0.8 + 0.18;
    float dapple = 0.68 + 0.64 * noise2(p.xz * 0.9 + p.y * 0.7);
    col = leaf * dapple * (daylight(p, normalize(n + vec3(0.0, 0.5, 0.0)), 0.35 + 0.65 * open, vis) + uSunCol * through * vis * vec3(1.0, 0.92, 0.45));
    col += rim(n, v, vis) * 0.5;
  } else {
    float grain = fbm2((abs(n.y) > 0.7 ? p.xz : vec2(dot(p.xz, vec2(-n.z, n.x)), p.y * 0.4)) * 0.13);
    float fine = noise2((abs(n.y) > 0.7 ? p.xz : vec2(dot(p.xz, vec2(-n.z, n.x)), p.y)) * 1.1);
    float streak = noise2(vec2(dot(p.xz, vec2(-n.z, n.x)) * 0.5, p.y * 0.035)) * (1.0 - abs(n.y));
    vec3 albedo;
    float gloss = 0.0;
    vec3 metal = vec3(0.0);
    if (is == 0) {
      // Glaze over fired clay, laid in courses of no quite equal colour, worn through to the clay here and there.
      float course = hash12(vec2(floor(p.y / 2.3), 3.1)), px = fwidth(p.y / 2.3);
      albedo = mix(vec3(0.80, 0.70, 0.585), vec3(0.86, 0.80, 0.74), tone);
      albedo = mix(albedo, mix(vec3(0.86, 0.66, 0.50), vec3(0.70, 0.76, 0.78), step(0.5, fract(vOwnTone * 7.0))), 0.30 * step(0.62, vOwnTone));
      albedo *= 1.0 + (course - 0.5) * 0.11 * (1.0 - smoothstep(0.2, 0.9, px));
      albedo *= 1.0 - 0.32 * smoothstep(0.45, 0.8, streak);
      float worn = smoothstep(0.60, 0.78, grain * 0.72 + fine * 0.28);
      albedo = mix(albedo, vec3(0.62, 0.41, 0.29), worn * 0.5);
      gloss = 0.42 * (1.0 - worn);
    } else if (is == 1) {
      albedo = mix(vec3(0.42, 0.285, 0.215), vec3(0.70, 0.545, 0.42), tone) * (0.72 + 0.5 * grain) * (0.9 + 0.2 * fine);
    } else if (is == 2) {
      // Scales of sea-green tile, each fired a little apart from its neighbour.
      vec2 q = vec2(atan(n.x, n.z + 1e-4) * 9.0, p.y * 0.62);
      float px = fwidth(q.y);
      q.x += 0.5 * mod(floor(q.y), 2.0);
      float own = hash12(floor(q)), seam = smoothstep(0.32, 0.5, length(fract(q) - vec2(0.5, 0.62)));
      float drawn = 1.0 - smoothstep(0.25, 0.7, px);
      albedo = mix(vec3(0.028, 0.17, 0.175), vec3(0.075, 0.33, 0.30), mix(0.5, own, drawn)) * (1.0 - 0.45 * seam * drawn) * (0.8 + 0.4 * grain);
      gloss = 1.1;
    } else if (is == 3) {
      albedo = mix(vec3(0.115, 0.062, 0.022), vec3(0.09, 0.17, 0.135), smoothstep(0.52, 0.68, grain) * 0.75);
      metal = vec3(0.98, 0.60, 0.24) * (1.0 - 0.7 * smoothstep(0.52, 0.68, grain));
    } else if (is == 6) albedo = vec3(0.14, 0.085, 0.06) * (0.7 + 0.6 * fine);
    else albedo = vec3(0.075, 0.052, 0.05);
    if (p.y < 5.0) albedo = tideline(albedo, p.y, grain);
    col = albedo * daylight(p, n, open, vis);
    vec3 r = reflect(-v, n);
    if (gloss > 0.0 || metal.r > 0.0) {
      float f = pow(1.0 - max(dot(n, v), 0.0), 5.0);
      vec3 F = metal.r > 0.0 ? metal : vec3((0.035 + 0.6 * f) * gloss);
      vec3 seen = min(panoAt(vec3(r.x, abs(r.y), r.z), 4.5), vec3(3.0)) * (r.y < 0.0 ? 0.45 : 1.0);
      float cover = 1.0 - 0.9 * roofCover(p, r);
      col += F * seen * cover * (0.25 + 0.75 * open);
      col += uSunCol * vis * (metal.r > 0.0 ? metal * 1.6 : vec3(gloss * 0.7)) * pow(max(dot(n, normalize(v + uSunDir)), 0.0), metal.r > 0.0 ? 36.0 : 90.0);
    }
    col += rim(n, v, vis);
  }
  gl_FragColor = vec4(airPath(col, p), 1.0);
}
`,mg=(e,t)=>new ct({uniforms:{...e,uKindled:t,uGrid:{value:1},uInset:{value:0}},vertexShader:fg,fragmentShader:pg,side:2}),hg=`attribute vec4 aLand;
varying vec4 vLand;
`+i.replace(`vOwn = position;`,`vOwn = position;
  vLand = aLand;`),gg=`
${ne}
${h}
${dg}
varying vec4 vLand;    // open sky, how wild, the height of the wall here (0 on a floor), whether anyone built here
void main() {
  vec3 p = vP;
  if (uReflect > 0.5 && p.y < uPlane - 0.05) discard;
  vec3 n = normalize(vN), v = -eyeTo();
  float wild = vLand.g, high = vLand.b, town = vLand.a;
  float big = fbm2(p.xz * 0.017), mid = fbm2(p.xz * 0.09 + p.y * 0.05), fine = noise2(p.xz * 0.8 + p.y * 0.6);
  float wall = smoothstep(0.55, 0.75, 1.0 - n.y);
  // Rock: beds of rose and ochre sandstone, tipped a little, the soft ones cut back by the weather.
  float bed = p.y * 0.34 + big * 5.0 + dot(p.xz, vec2(0.006, 0.011));
  float layer = noise2(vec2(bed, big * 3.0)), thin = noise2(vec2(bed * 3.7, 2.0 + mid));
  vec3 rock = mix(vec3(0.36, 0.205, 0.155), vec3(0.70, 0.475, 0.325), smoothstep(0.25, 0.75, layer * 0.65 + thin * 0.35));
  rock *= 0.72 + 0.5 * mid;
  n = normalize(n + (vec3(noise2(p.zy * 0.23), 0.5, noise2(p.xy * 0.23 + 3.0)) - 0.5) * vec3(1.0, 0.0, 1.0) * wild * 0.75 + vec3(0.0, (thin - 0.5) * 0.9 * wall * wild, 0.0));
  // On top, thin dry turf and thyme.
  float grown = smoothstep(0.62, 0.82, n.y) * smoothstep(3.0, 7.0, p.y + mid * 4.0) * smoothstep(0.28, 0.5, mid + 0.25 * fine);
  float tuft = noise2(p.xz * 2.7) * (1.0 - smoothstep(0.15, 0.6, fwidth(p.x) + fwidth(p.z)));
  vec3 turf = mix(vec3(0.085, 0.115, 0.045), vec3(0.42, 0.315, 0.12), smoothstep(0.25, 0.75, big * 0.55 + mid * 0.45) * 0.8 + fine * 0.2);
  turf *= 0.78 + 0.5 * fine - 0.3 * tuft;
  turf = mix(turf, vec3(0.31, 0.16, 0.27), smoothstep(0.56, 0.74, noise2(p.xz * 0.13 + 9.0)) * (0.35 + 0.45 * fine));
  turf = mix(turf, rock * 0.9, smoothstep(0.58, 0.72, fbm2(p.xz * 0.05 + 3.0)) * 0.7);
  vec3 natural = mix(rock, turf, grown);
  // Sand under and just over the water, ribbed by the tide.
  float rib = 0.5 + 0.5 * sin(dot(p.xz, vec2(1.1, 0.7)) + 6.0 * noise2(p.xz * 0.12));
  vec3 sand = mix(vec3(0.60, 0.46, 0.33), vec3(0.80, 0.66, 0.49), big + 0.12 * rib * (1.0 - smoothstep(0.1, 0.5, fwidth(p.x))));
  float grass_ = smoothstep(0.50, 0.66, fbm2(p.xz * 0.034 + 5.0)) * smoothstep(-1.4, -3.4, p.y);
  sand = mix(sand, vec3(0.055, 0.105, 0.05), grass_ * 0.82);
  natural = mix(sand, natural, smoothstep(1.2, 3.0, p.y + mid * 1.4 - 0.6) + (1.0 - smoothstep(1.2, 3.0, p.y + mid * 1.4 - 0.6)) * wall * wild);
  vec3 col;
  float built = (1.0 - smoothstep(0.25, 0.5, wild)) * town;
  float vis = sunOn(p, n);
  vec3 light = daylight(p, n, vLand.r, vis);
  if (built > 0.0) {
    vec3 made;
    float shade = 1.0, shine = 0.0;
    if (high > 0.5) {
      // A terrace wall: blind arches between piers, a base of rough stone, and a course of brass under the coping.
      float u = vUv.x / 8.6, y = vUv.y, px = max(fwidth(u) * 8.6, fwidth(y));
      float bay = (fract(u) - 0.5) * 8.6, top = high - 2.3;
      float r = min(3.0, top * 0.8), spring = max(top - r - 0.4, 0.8);
      float in_ = y < spring ? abs(bay) - r : length(vec2(bay, y - spring)) - r;
      in_ = max(in_, 0.9 - y);
      float soft = clamp(px, 0.06, 2.0), arch = 1.0 - smoothstep(-soft, soft, in_);
      arch *= smoothstep(4.2, 5.4, high) * (1.0 - smoothstep(2.0, 5.0, px));
      made = mix(vec3(0.70, 0.56, 0.44), vec3(0.80, 0.70, 0.60), hash12(vec2(floor(y / 1.15), floor(u * 3.0 + 0.5 * mod(floor(y / 1.15), 2.0)))));
      made *= 0.8 + 0.36 * mid - 0.22 * smoothstep(0.5, 0.8, noise2(vec2(vUv.x * 0.4, y * 0.06)));
      made = mix(made, vec3(0.40, 0.24, 0.17), arch * 0.55);
      shade = mix(1.0, 0.42 + 0.30 * smoothstep(0.0, 1.0, y / max(top, 1.0)), arch);
      float lip = (1.0 - smoothstep(0.12, 0.12 + soft, abs(in_ - 0.45))) * smoothstep(4.2, 5.4, high) * (1.0 - smoothstep(0.8, 2.2, px));
      made = mix(made, vec3(0.86, 0.76, 0.66), lip * 0.7);
      float brass = 1.0 - smoothstep(0.16, 0.16 + soft, abs(y - high + 1.25));
      made = mix(made, vec3(0.42, 0.23, 0.08), brass * 0.8);
      shine = brass;
      made = mix(made, vec3(0.82, 0.73, 0.63), smoothstep(high - 0.8, high - 0.8 + soft, y));
    } else {
      // Paving laid in rings, with beds of green let into it.
      vec2 q = vUv / 2.2;
      q.x += 0.5 * mod(floor(q.y), 2.0);
      float px = max(fwidth(q.x), fwidth(q.y));
      vec2 j = abs(fract(q) - 0.5);
      float seam = smoothstep(0.43, 0.49, max(j.x, j.y)) * (1.0 - smoothstep(0.12, 0.5, px));
      made = mix(vec3(0.60, 0.46, 0.35), vec3(0.76, 0.64, 0.52), mix(0.5, hash12(floor(q)), 1.0 - smoothstep(0.3, 1.0, px))) * (0.84 + 0.3 * mid) * (1.0 - 0.38 * seam);
      made = mix(made, turf * 1.1, smoothstep(0.54, 0.60, fbm2(p.xz * 0.055 + 2.0)));
      made = mix(sand, made, smoothstep(1.4, 2.2, p.y));
    }
    vec3 r = reflect(-v, n);
    vec3 madeCol = made * light * shade + shine * vec3(0.9, 0.55, 0.22) * 0.4 * min(panoAt(vec3(r.x, abs(r.y), r.z), 5.0), vec3(2.0)) * vLand.r;
    col = mix(natural * light, madeCol, built);
  } else col = natural * light;
  // Sand the last wave left wet gives the sky back.
  float wet = smoothstep(2.0, 0.4, p.y + mid) * smoothstep(-0.2, 0.1, p.y) * smoothstep(0.8, 0.95, n.y);
  if (wet > 0.0) {
    vec3 r = reflect(-v, normalize(n + vec3(0.0, 2.0, 0.0)));
    col = mix(col * mix(1.0, 0.6, wet), panoAt(vec3(r.x, abs(r.y), r.z), 4.0), wet * (0.06 + 0.7 * pow(1.0 - max(v.y, 0.0), 5.0)));
  }
  col += rim(n, v, vis) * (0.4 + 0.6 * wall);
  gl_FragColor = vec4(airPath(col, p), 1.0);
}
`,_g=e=>new ct({uniforms:{...e,uGrid:{value:1},uInset:{value:0}},vertexShader:hg,fragmentShader:gg}),vg=`
${ne}
${h}
void main() {
  if (vP.y < uPlane) discard;
  float across = vUv.x, down = vUv.y;
  float px = fwidth(across);
  float t = down * 7.0 - uTime * 1.15;
  float n = noise2(vec2(across * 9.0, t)) * 0.5 + noise2(vec2(across * 23.0, t * 1.9 + 3.0)) * 0.3 + 0.2 * noise2(vec2(across * 57.0, t * 3.1));
  float side = smoothstep(0.0, 0.22, min(across, 1.0 - across));
  float k = smoothstep(0.20 + 0.16 * down, 0.58, n) * side * mix(0.95, 0.5, down * down);
  float mu = dot(eyeTo(), uSunDir);
  vec3 lit = uAmb * 1.1 + uSunCol * (0.24 + 0.6 * pow(max(mu, 0.0), 6.0)) * (0.3 + 0.7 * shadowVis(vP));
  gl_FragColor = vec4(airPath(lit, vP) * k, k);
}
`,yg=e=>new ct({uniforms:{...e,uGrid:{value:1},uInset:{value:0}},vertexShader:i,fragmentShader:vg,side:2,transparent:!0,premultipliedAlpha:!0,depthWrite:!1}),bg=620,xg=1,Sg=1e5;function Cg(e,t,n){let r=Array.from({length:t},(n,r)=>{let i=r/t*2*Math.PI;return{a:i,cut:du(e,i)}}),i=r[0].cut.out.length,a=[],o=[],s=[],c=[],l=[],u=new R,d=new R,f=new R,p=(n,i,a)=>{let{a:o,cut:s}=r[(n+t)%t];return pu(e,o,s.out[i]+(s.out[i+1]-s.out[i])*a,s)};for(let m=0;m<i-1;m++){let h=m>=6&&m%2==0&&m<6+2*e.steps,g=h||m<5?1+Number(n>1):n;for(let n=0;n<g;n++){let _=a.length/3;for(let l of[n/g,(n+1)/g])for(let n=0;n<=t;n++){let g=p(n,m,l),{cut:_}=r[n%t],[v,y]=[p(n-1,m,l),p(n+1,m,l)],[b,x]=[p(n,m,Math.max(l-.3,0)),p(n,m,Math.min(l+.3,1))];f.crossVectors(d.set(x.x-b.x,x.y-b.y,x.z-b.z),u.set(y.x-v.x,y.y-v.y,y.z-v.z)).normalize(),f.y<0&&f.negate(),f.lengthSq()<.5&&f.set(0,1,0),a.push(g.x,g.y,g.z),o.push(f.x,f.y,f.z);let S=_.y[m],C=h?_.y[m+1]-S:0,w=!h&&m>=7&&m+1<i-1?1-.42*l**5:1;s.push(h?.55+.45*l:w,_.wild,C,+!!e.town);let T=Math.hypot(g.x-e.x,g.z-e.z);c.push(n/t*2*Math.PI*e.r*Math.round((_.out[m]+.08)*6)/6,h?g.y-S:T)}for(let e=0;e<t;e++){let n=_+e,r=n+t+1;l.push(n,r,n+1,n+1,r,r+1)}}}let m=new pe;return m.setAttribute(`position`,new j(a,3)),m.setAttribute(`normal`,new j(o,3)),m.setAttribute(`uv`,new j(c,2)),m.setAttribute(`aLand`,new j(s,4)),m.setIndex(l),m.computeBoundingSphere(),m}function wg(e){let t=[],n=[],r=[],i=[];for(let{lip:a,yaw:o,wide:s}of e.flatMap(e=>e.falls)){let[e,c]=[Math.cos(o),Math.sin(o)],l=t.length/3,u=Math.sqrt(2*a.y/9.81);for(let o=0;o<=14;o++){let d=o/14*u,f=6.5*d,p=s/2*(1+.9*(o/14)**2);for(let i of[-1,1])t.push(a.x+f*e+i*p*c,a.y-4.905*d*d,a.z-f*c+i*p*e),n.push(e,.2,-c),r.push((i+1)/2,4.905*d*d/90);o&&i.push(l+2*o-2,l+2*o-1,l+2*o,l+2*o,l+2*o-1,l+2*o+1)}}let a=new pe;return a.setAttribute(`position`,new j(t,3)),a.setAttribute(`normal`,new j(n,3)),a.setAttribute(`uv`,new j(r,2)),a.setIndex(i),a}var Tg=class{mesh;constructor(e,t,n){this.mesh=new L(e,t,n),this.mesh.instanceMatrix.setUsage(ue),this.mesh.frustumCulled=!1,this.mesh.count=0}lay(e){let t=0;for(let n of e)this.mesh.instanceMatrix.array.set(n,t),t+=n.length;this.mesh.count=t/16,this.mesh.visible=t>0,this.mesh.instanceMatrix.clearUpdateRanges(),this.mesh.instanceMatrix.addUpdateRange(0,t),this.mesh.instanceMatrix.needsUpdate=!0}},Eg=`/cyberworlds/harbour/coast.glb`;async function e_(){let e=new Map,{scene:t}=await new d().setMeshoptDecoder(m).loadAsync(Eg);return t.traverse(t=>{if(!(t instanceof A))return;let n=t.geometry;n.hasAttribute(`color`)&&n.setAttribute(`aLook`,n.getAttribute(`color`)).deleteAttribute(`color`);let r=t;for(;!r.name&&r.parent;)r=r.parent;e.set(r.name,n)}),e}var t_=class e{group=new F;shore;fine=new F;plain=new F;pieces=[];grounds;balls=bu.sites.map(e=>new pt(new R(e.at.x,e.at.y,e.at.z),e.radius));shown=``;lights;kindled={value:Sg};frustum=new ve;view=new D;constructor(e,t){let n=mg(e,this.kindled),r=_g(e),{sites:i}=bu,[a,s,c]=[new D,new ce,new cn],l=new Map;i.forEach((e,t)=>{let n=new Map;for(let{piece:t,at:r,yaw:i,size:o}of e.placed)a.compose(new R(r.x,r.y,r.z),s.setFromEuler(c.set(0,i,0)),new R(o.x,o.y,o.z)),n.has(t)||n.set(t,[]),n.get(t).push(...a.elements);for(let[e,r]of n)l.has(e)||l.set(e,Array(i.length).fill(void 0)),l.get(e)[t]=new Float32Array(r)});for(let[e,r]of l){let i=r.reduce((e,t)=>e+(t?t.length/16:0),0),[a,o]=[t.get(e),t.get(`${e}-far`)],s=new Tg(a,n,i),c=new Tg(o,n,i),l=new Tg(o,n,i);l.lay(r.filter(e=>e!==void 0)),this.fine.add(s.mesh,c.mesh),this.plain.add(l.mesh),this.pieces.push({near:s,far:c,rows:r})}this.grounds=i.map(({isle:e})=>{if(!e)return;let t=new A(Cg(e,e.r>160?132:84,3),r),n=new A(Cg(e,44,1),r);return t.frustumCulled=n.frustumCulled=!1,this.fine.add(t,n),this.plain.add(new A(n.geometry,r)),{near:t,far:n}});for(let e of this.plain.children)e.layers.set(1);let u=o(e,i.flatMap(e=>e.lights.flatMap(({x:e,y:t,z:n})=>[e,t,n])),.5,new k(7,3.1,.95));u.material.uniforms.uGrow.value=2.6;let d=i.flatMap(e=>e.placed.flatMap(({piece:e,at:t,size:n})=>e===`lantern`?[t.x,t.y+18*n.y,t.z]:[])),f=o(e,d,17,new k(.62,.27,.075));this.lights=[u,f].map(({geometry:e})=>{let t=e.getAttribute(`position`);return{ways:Float32Array.from({length:t.count},(e,n)=>tu(t.getX(n),t.getZ(n))),lit:e.getAttribute(`lit`)}}),this.group.add(this.fine,this.plain,new A(wg(i),yg(e)),u,f),this.group.name=`coast`;let p=i.flatMap(e=>e.placed.flatMap(({piece:e,at:t,size:n})=>e===`foot`?[[t.x,t.z,21*n.x]]:e===`lantern`?[[t.x,t.z,6]]:e.startsWith(`rock`)&&t.y<1.5&&t.y+n.y*.7>.4?[[t.x,t.z,n.x*1.05]]:[]));for(let{lip:e,yaw:t}of i.flatMap(e=>e.falls)){let n=6.5*Math.sqrt(2*e.y/9.81);p.push([e.x+n*Math.cos(t),e.z-n*Math.sin(t),7])}this.shore={ground:this.grounds.flatMap(e=>e?[e.near]:[]),walls:p,over:[800,500,3300]}}static async load(t){return new e(t,await e_())}seenFrom(e){e.updateMatrixWorld(),this.frustum.setFromProjectionMatrix(this.view.multiplyMatrices(e.projectionMatrix,e.matrixWorldInverse),e.coordinateSystem,e.reversedDepth);let t=this.balls.map(t=>this.frustum.intersectsSphere(t)?t.distanceToPoint(e.position)>bg?xg:0:2),n=t.join(``);if(n!==this.shown){this.shown=n,this.grounds.forEach((e,n)=>{e&&(e.near.visible=t[n]===0,e.far.visible=t[n]===xg)});for(let{near:e,far:n,rows:r}of this.pieces)e.lay(r.filter((e,n)=>!!e&&t[n]===0)),n.lay(r.filter((e,n)=>!!e&&t[n]===xg))}}kindle(e){if(e!==this.kindled.value){this.kindled.value=e;for(let{ways:t,lit:n}of this.lights)t.forEach((t,r)=>{let i=e-t;n.setX(r,.22+.78*_t(i/90)+ug*Math.exp(-(((i-170)/130)**2)))}),n.needsUpdate=!0}}mirrored(e){this.fine.visible=!e;for(let t of this.plain.children)e?t.layers.enable(0):t.layers.disable(0)}};function n_(e){let t=Cn([{far:4700,high:390,seed:3,pass:.12},{far:7700,high:930,seed:1.3,pass:.12}]),n=new A(t,p(e,{albedo:[.17,.125,.125],grain:.7}));return n.name=`headlands`,n}function r_(e){let t=p(e,{albedo:[.26,.1,.04],emit:[6,2.2,.36]}),n=new L(new C,t,360),r=(B.outer+B.inner)/2;for(let e=0;e<n.count;e++){let t=e*Math.PI/180;n.setMatrixAt(e,new D().makeRotationZ(t).scale(new R(e%5?9:33,3.3,2)).setPosition(r*Math.cos(t),B.centreY+r*Math.sin(t),B.width/2+1))}return{ticks:n,kindle:(e,n)=>t.uniforms.uEmit.value.setRGB(5+9*e,1.8+13*e,.28+9*e).multiplyScalar(1+4*n)}}var i_=Math.PI/180,a_={radius:1.3,spread:.07,height:130,rise:2.2,wind:[1.1,-.5],albedo:[.75,.74,.72],opacity:.32},o_={radius:8,spread:.17,height:380,rise:4,wind:[2.4,.9],albedo:[.75,.74,.72],opacity:.6,glow:[2.6,1.15,.34]},s_={radius:7,spread:1.4,height:7,rise:.12,wind:[1.6,-.7],albedo:[.8,.8,.8],opacity:.1},c_={name:`The Glass Meridian`,hour:`dusk`,sun:{azimuth:-134*i_,elevation:7*i_,color:[2.26,1.36,.66],size:.009,disc:1800},ambient:[.47,.52,.68],ground:[.085,.11,.135],haze:{extinction:[153e-6,176e-6,202e-6],height:225,albedo:[.9,.79,.71],g:.65},sky:{file:`sky/w1-dusk.jpg`,sunU:.6049,below:2,gain:1,tint:[1.22,.99,.86]},water:{absorb:[.32,.06,.058],scatter:[.0022,.0098,.0098],film:.035,ripple:.045,wind:.5,gust:320,swell:{amplitude:.1,length:70,heading:.9},rain:0},bake:1.04,weather:{falls:[],plumes:[{...a_,at:[979,8,-171]},{...a_,at:[1360,8,-262],height:170},{...v,at:[700,8,-196],radius:1.5,spread:.07,height:140,opacity:.4},{...o_,at:[1500,24,190]},{...s_,at:[1446,1,907],radius:12,height:24,opacity:.2},{...s_,at:[1339,1,786],radius:12,height:24,opacity:.2},{...s_,at:[1905,1,1210],radius:24,height:12,opacity:.14},{...s_,at:[2130,1,505],radius:26,height:14,opacity:.15},{...s_,at:[622,1,-212]},{...s_,at:[900,1,-168]},{...s_,at:[1148,1,-190]},{...s_,at:[1310,1,-246]}]},hours:{risen:{sun:{color:[2,1.62,1.22]},ambient:[.8,.76,.82],ground:[.12,.115,.12],haze:{extinction:[13e-5,13e-5,133e-6],height:260,albedo:[.96,.93,.93],g:.5},sky:{file:`sky/w1-dusk.jpg`,sunU:.6049,below:2,gain:2.05,tint:[.85,1.04,1.16],grey:.08},water:{scatter:[.005,.018,.026]},grade:{exposure:.84,contrast:.45,saturation:1.04,shadows:[.82,1,1.12],highlights:[1.02,1,.98],bloom:.1,vignette:.24,bright:1}},overcast:{sun:{elevation:30*i_,color:[.45,.42,.38],hidden:!0},ambient:[.42,.42,.42],ground:[.05,.055,.055],haze:{extinction:[32e-5,33e-5,34e-5],height:320,albedo:[.74,.76,.77],g:.55},sky:{file:`sky/w1-overcast.jpg`,sunU:0,below:2,gain:1},water:{ripple:.05,swell:{amplitude:.05,length:60,heading:1.2}},grade:{exposure:.8,contrast:.4,saturation:.8,shadows:[.95,1,1.02],highlights:[1.03,1,.96]}}},grade:{exposure:.91,contrast:.62,saturation:1.09,shadows:[.83,1,1.12],highlights:[1.14,1,.87],bloom:.068,vignette:.27,bright:.33}},l_=x(c_,`risen`,null),[u_,d_]=[49.5,30];function f_(e){let t=Math.min(Math.max((u_-e)/(u_-d_),0),1);return t===0?c_:b(c_,l_,t*t*(3-2*t))}var p_=4;function m_(e,t){let n=e[e.length-1];if(!n)return;let r=(t-n.born)*n.speed,i=te(n,r);if(i<=0)return;let{at:a,dir:o}=w(se(n),r);return{x:a.x,z:a.z,dx:o.x,dz:o.z,height:n.height*i,reach:n.reach}}function h_(e,t){let n=t.scene,r=t.poses.get(`ring`)??rt,i=new Map;for(let n of e.plan.parts)t.gone.has(n.id)||i.set(n.id,t.poses.get(n.id)??rt);let a=t.voyager,o=m_(t.swells,t.time),{beats:s}=t.story;return{time:t.time,parts:i,voyager:{at:a.at,yaw:a.yaw,lie:a.lie,mode:a.mode,touching:a.touch.medium,carrier:a.signal.carrier!==null,...a.run?{run:a.run.line}:{},...a.ride?{ride:{swing:a.ride.swing,quick:a.ride.quick/me.most}}:{}},ribs:n.ribs.map((e,n)=>({woken:t.story.beats.has(`rib-${n}`),ringing:Math.exp(-(t.time-e)/2.5)})),...n.curtain===void 0?{}:{curtain:t.time-n.curtain},lamps:Array.from({length:412},(e,t)=>({at:_e(r,vp(t)),lit:t>=412-n.lampsLit})),ears:e.plan.ears.map(r=>{let i=t.ears.get(r.id);return{id:r.id,at:_e(t.poses.get(r.part)??rt,r.at),lit:i?Math.max(0,1-(t.time-i.lit)):0,hearing:i?.hearing??!1,latched:i?.latched??!1,asks:eh(e.plan,t,n.woken,r)}}),waves:t.waves.filter(e=>t.time-e.born<p_||e.carrier&&e.ended===void 0).map(e=>({origin:e.origin,medium:e.medium,radius:(t.time-e.born)*Ct[e.medium],carrier:e.carrier&&e.ended===void 0,age:t.time-e.born})),lensSet:n.lensSet,people:n.descendants.people,tended:sc.map(({id:e},t)=>({id:e,lit:n.descendants.tended.lit[t]})),keeper:{at:_e(r,Th(n.keeper.theta)),blink:Math.max(0,1-(t.time-n.keeper.blink)/2)},...t.words?{words:t.words.line.text}:{},...t.heed?{heed:t.heed}:{},...o?{swell:o}:{},splashes:n.splashes.map(e=>({at:e.at,age:t.time-e.born,size:e.size})),lulled:t.lulled,leap:s.has(`wound`)&&!s.has(`crown`)&&n.restart===void 0,pinion:n.pinion,ray:s.has(`drive-broke`)?0:Math.min(1,Math.max(0,((t.angles.get(`ramp`)??0)/wm-.6)/.4)),heard:t.heard,crown:{lamp:n.crownLamp,beam:n.beam},tilt:n.tilt}}var g_=(function(){var e=new Uint8Array([32,0,65,2,1,106,34,33,3,128,11,4,13,64,6,253,10,7,15,116,127,5,8,12,40,16,19,54,20,9,27,255,113,17,42,67,24,23,146,148,18,14,22,45,70,69,56,114,101,21,25,63,75,136,108,28,118,29,73,115]);if(typeof WebAssembly!=`object`)return{supported:!1};var t,n=WebAssembly.instantiate(function(t){for(var n=new Uint8Array(34453),r=0;r<34453;++r){var i=t.charCodeAt(r);n[r]=i>96?i-97:i>64?i-39:i+4}for(var a=0,r=0;r<34453;++r)n[a++]=n[r]<60?e[n[r]]:(n[r]-60)*64+n[++r];return n.buffer.slice(0,a)}(`b9H79Tebbbe:6eO9Geueu9Geub9Gbb9Gsuuuuuuuuuuuu99uueu9Gvuuuuub9Gruuuuuuub9Gouuuuuue999Gvuuuuueu9Gzuuuuuuuuuuu99uuuub9Gquuuuuuu99uueu9GPuuuuuuuuuuu99uueu9Gquuuuuuuu99ueu9Gruuuuuu99eu9Gwuuuuuu99ueu9Giuuue999Gluuuueu9Gluuuub9GiuuueuiLQdilvorlwDiqkxmPszbHHbelve9Weiiviebeoweuecj:Gdkr:Bdxo9TW9T9VV95dbH9F9F939H79T9F9J9H229F9Jt9VV7bbz9TW79O9V9Wt9F79P9T9W29P9M95bw8E9TW79O9V9Wt9F79P9T9W29P9M959x9Pt9OcttV9P9I91tW7bD8A9TW79O9V9Wt9F79P9T9W29P9M959x9Pt9O9v9W9K9HtWbqQ9TW79O9V9Wt9F79P9T9W29P9M959t29V9W9W95bkX9TW79O9V9Wt9F79P9T9W29P9M959qV919UWbxQ9TW79O9V9Wt9F79P9T9W29P9M959q9V9P9Ut7bmX9TW79O9V9Wt9F79P9T9W29P9M959t9J9H2WbPa9TW79O9V9Wt9F9V9Wt9P9T9P96W9wWVtW94SWt9J9O9sW9T9H9Wbs59TW79O9V9Wt9F9NW9UWV9HtW9q9V79Pt9P9V9U9sW9T9H9Wbzl79IV9RbHDwebcekdCXq;y;WeQdbk;r:herYue99iuY99Xue9:D998Jjjjjbcj;sb9Rgs8Kjjjjbcbhzasc:Cefcbc;Kbz:tjjjb8AdnabaeSmbabaeadcdtzMjjjb8AkdnamcdGTmbalcrfci4cbyd1:H:cjbHjjjjbbhHasc:Cefasyd;8egecdtfaHBdbasaecefBd;8ecbhlcbhednadTmbabheadhOinaHaeydbci4fcb86bbaeclfheaOcufgOmbkcbhlabheadhOinaHaeydbgAci4fgCaCRbbgCceaAcrGgAtV86bbaCcu7aA4ceGalfhlaeclfheaOcufgOmbkcualcdtalcFFFFi0Ehekaecbyd1:H:cjbHjjjjbbhzasc:Cefasyd;8egecdtfazBdbasaecefBd;8ealcd4alfhOcehHinaHgecethHaeaO6mbkcbhXcuaecdtgOaecFFFFi0Ecbyd1:H:cjbHjjjjbbhHasc:Cefasyd;8egAcdtfaHBdbasaAcefBd;8eaHcFeaOz:tjjjbhQdnadTmbaecufhLcbhKindndnaQabaKcdtfgYydbgAc:v;t;h;Ev2aLGgOcdtfgCydbgHcuSmbceheinazaHcdtfydbaASmdaOaefhHaecefheaQaHaLGgOcdtfgCydbgHcu9hmbkkazaXcdtfaABdbaCaXBdbaXhHaXcefhXkaYaHBdbaKcefgKad9hmbkkaQcbyd:m:H:cjbH:bjjjbbasasyd;8ecufBd;8ekcbh8AcualcefgecdtaecFFFFi0Ecbyd1:H:cjbHjjjjbbhLasc:Cefasyd;8egecdtfaLBdbasaLBdNeasaecefBd;8ecuadcitadcFFFFe0Ecbyd1:H:cjbHjjjjbbhEasc:Cefasyd;8egecdtfaEBdbasaEBd:yeasaecefBd;8eascNefabadalcbz:cjjjbcualcdtgealcFFFFi0Eg3cbyd1:H:cjbHjjjjbbhOasc:Cefasyd;8egHcdtfaOBdbasaHcefBd;8ea3cbyd1:H:cjbHjjjjbbhQasc:Cefasyd;8egHcdtfaQBdbasaHcefBd;8eaOaQaialavazasc:Cefz:djjjbalcbyd1:H:cjbHjjjjbbhYasc:Cefasyd;8egHcdtfaYBdbasaHcefBd;8ea3cbyd1:H:cjbHjjjjbbhHasc:Cefasyd;8egAcdtfaHBdbasaAcefBd;8ea3cbyd1:H:cjbHjjjjbbhAasc:Cefasyd;8egCcdtfaABdbasaCcefBd;8eaHcFeaez:tjjjbh5aAcFeaez:tjjjbh8EdnalTmbindnaLa8AgAcefg8AcdtfydbgCaLaAcdtgefydbgHSmbaCaH9Rh8FaEaHcitfhaa8Eaefhha5aefhKcbhCindndnaaaCcitfydbgXaA9hmbaKaABdbahaABdbxekdnaLaXcdtggfgeclfydbgHaeydbgeSmbaHae9RhHaEaecitfheinaeydbaASmdaecwfheaHcufgHmbkka8EagfgeaAaXaeydbcuSEBdbaKaXaAaKydbcuSEBdbkaCcefgCa8F9hmbkka8Aal9hmbkaOhHaQhAa5hXa8EhCcbheindndnaeaHydbgK9hmbdnaeaAydbgK9hmbaXydbhKdnaCydbg8Fcu9hmbaKcu9hmbaYaefcb86bbxikdna8FcuSmbaKcuSmbaea8FSmbaOa8FcdtfydbaOaKcdtfydb9hmbaYaefcd86bbxikaYaefhadnaea8FSmbaeaKSmbaace86bbxikaacl86bbxdkdnaeaQaKcdtg8Ffydb9hmbdnaCydbgacuSmbaeaaSmbaXydbggcuSmbaeagSmba8Ea8FfydbghcuSmbahaKSmba5a8Ffydbg8FcuSmba8FaKSmbdnaOaacdtfydbgKaOa8Fcdtfydb9hmbaKaOagcdtfydbg8FSmba8FaOahcdtfydb9hmbaYaefcd86bbxlkaYaefcl86bbxikaYaefcl86bbxdkaYaefcl86bbxekaYaefaYaKfRbb86bbkaHclfhHaAclfhAaXclfhXaCclfhCalaecefge9hmbkdnamcaGTmbcbh8JindndnaYa8Jfg8KRbbg8Lc9:fPibebekdndndnaOa8Jcdtfydbgea8J9hmbdnaqmbcbh8FxdkdnazTmbcbh8Fa8JheinaqazaecdtgefydbfRbbce4a8FVceGh8FaQaefydbgea8J9hmbxikkcbh8Fa8JheinaqaefRbbce4a8FVceGh8FaQaecdtfydbgea8J9hmbxdkkaYaefRbbhexeka8JheindnaLaecdtg8AfgeclfydbgHaeydbgeSmbaHae9RhgaEaecitfhhaOa8AfhacbhKinahaKcitfydbgXhednindnaLaecdtgCfgeclfydbgHaeydbgeSmbaHae9RhHaEaecitfheaaydbhAdninaOaeydbcdtfydbaASmeaecwfheaHcufgHTmdxbkkcbhexdkaQaCfydbgeaX9hmbkceheka8FaeVh8FaKcefgKag9hmbkkaQa8Afydbgea8J9hmbka8Lcia8FceGEheka8Kae86bbka8Jcefg8Jal9hmbkkdnaqTmbdndnazTmbazheaOhHalhAindnaqaeydbfRbbceGTmbaYaHydbfcl86bbkaeclfheaHclfhHaAcufgAmbxdkkaqheaOhHalhAindnaeRbbceGTmbaYaHydbfcl86bbkaecefheaHclfhHaAcufgAmbkkaOhealhAaYhHindnaYaeydbfRbbcl9hmbaHcl86bbkaeclfheaHcefhHaAcufgAmbkkamceGTmbaYhealhHindnaeRbbce9hmbaecl86bbkaecefheaHcufgHmbkkcbh8Mcualcx2alc;v:Q;v:Qe0Ecbyd1:H:cjbHjjjjbbh8Nasc:Cefasyd;8egecdtfa8NBdbasaecefBd;8eascbBd:qeas9cb83i1ea8Naialavazasc1efz:ejjjbhydndnaDmbcbh8PcbhCxekcbhCawhecbhHindnaeIdbJbbbb9ETmbasaCcdtfaHBdbaCcefhCkaeclfheaDaHcefgH9hmbkcuaCal2gecdtaecFFFFi0Ecbyd1:H:cjbHjjjjbbh8Pasc:Cefasyd;8egecdtfa8PBdbasaecefBd;8ealTmbdnaCmbcbhCxekarcd4hgdnazTmbaCcdthhcbh8Fa8Phainaoaza8Fcdtfydbag2cdtfhKasheaahHaChAinaHaKaeydbcdtgXfIdbawaXfIdbNUdbaeclfheaHclfhHaAcufgAmbkaaahfhaa8Fcefg8Fal9hmbxdkkaCcdthhcbh8Fa8Phainaoa8Fag2cdtfhKasheaahHaChAinaHaKaeydbcdtgXfIdbawaXfIdbNUdbaeclfheaHclfhHaAcufgAmbkaaahfhaa8Fcefg8Fal9hmbkkcualc8S2gHalc;D;O;f8U0EgXcbyd1:H:cjbHjjjjbbheasc:Cefasyd;8egAcdtfaeBdbasaAcefBd;8eaecbaHz:tjjjbhIcbh8RcbhgdnaCTmbcbh8MaXcbyd1:H:cjbHjjjjbbhgasc:Cefasyd;8egecdtfagBdbasaecefBd;8eagcbaHz:tjjjb8AcuaCal2gecltgHaecFFFFb0Ecbyd1:H:cjbHjjjjbbh8Rasc:Cefasyd;8egecdtfa8RBdbasaecefBd;8ea8RcbaHz:tjjjb8AamcjjjjdGTmbcualcltgealcFFFFb0Ecbyd1:H:cjbHjjjjbbh8Masc:Cefasyd;8egHcdtfa8MBdbasaHcefBd;8ea8Mcbaez:tjjjb8AkdnadTmbcbhKabhHina8NaHclfydbg8Fcx2fgeIdba8NaHydbgacx2fgAIdbg8S:tgRa8NaHcwfydbghcx2fgXIdlaAIdlg8U:tg8VNaeIdla8U:tg8WaXIdba8S:tg8XN:tg8Ya8YNa8WaXIdwaAIdwg8Z:tg80NaeIdwa8Z:tg8Wa8VN:tg81a81Na8Wa8XNaRa80N:tg80a80NMMg8V:rhBa8Yh8Xa80h8Wa81hRdna8VJbbbb9EgATmba8YaB:vh8Xa80aB:vh8Wa81aB:vhRkaIaOaacdtfydbgXc8S2fgeaRaB:rg8VaRNNg83aeIdbMUdbaea8Wa8Va8WNgUNg85aeIdlMUdlaea8Xa8Va8XNg86Ng87aeIdwMUdwaeaRaUNgUaeIdxMUdxaea86aRNg88aeIdzMUdzaea8Wa86Ng89aeIdCMUdCaeaRa8Va8Xa8ZNaRa8SNa8Ua8WNMM:mg8:Ng86NgRaeIdKMUdKaea8Wa86Ng8WaeId3MUd3aea8Xa86Ng8XaeIdaMUdaaea86a8:Ng86aeId8KMUd8Kaea8VaeIdyMUdyaIaOa8Fcdtfydbg8Fc8S2fgea83aeIdbMUdbaea85aeIdlMUdlaea87aeIdwMUdwaeaUaeIdxMUdxaea88aeIdzMUdzaea89aeIdCMUdCaeaRaeIdKMUdKaea8WaeId3MUd3aea8XaeIdaMUdaaea86aeId8KMUd8Kaea8VaeIdyMUdyaIaOahcdtfydbgac8S2fgea83aeIdbMUdbaea85aeIdlMUdlaea87aeIdwMUdwaeaUaeIdxMUdxaea88aeIdzMUdzaea89aeIdCMUdCaeaRaeIdKMUdKaea8WaeId3MUd3aea8XaeIdaMUdaaea86aeId8KMUd8Kaea8VaeIdyMUdydna8MTmbdnaATmba8YaB:vh8Ya80aB:vh80a81aB:vh81ka8MaXcltfgeaBJbbbZNgRa80Ng8VaeIdlMUdlaeaRa8YNg8WaeIdwMUdwaeaRa81Ng8XaeIdbMUdbaeaRa8S:ma81Na8Ua80N:ta8Za8YN:tNgRaeIdxMUdxa8Ma8Fcltfgea8VaeIdlMUdlaea8WaeIdwMUdwaea8XaeIdbMUdbaeaRaeIdxMUdxa8Maacltfgea8VaeIdlMUdlaea8WaeIdwMUdwaea8XaeIdbMUdbaeaRaeIdxMUdxkaHcxfhHaKcifgKad6mbkkdnalTmbJq;x8J88J;n;m;m89J:v:;;w8ZamczGEamc;abGEh80cbhHaOhXazhKaIhea8NhAindnaHaXydb9hmbaHh8FdnazTmbaKydbh8Fka80hRdnaqTmbJbbjZa80aqa8FfRbbclGEhRkaecxfg8Fa8FIdbJbbbbMUdbaeczfg8Fa8FIdbJbbbbMUdbaecCfg8Fa8FIdbJbbbbMUdbaeaRaecyfg8FIdbg8YNgRaeIdbMUdbaeclfgaaRaaIdbMUdbaecwfgaaRaaIdbMUdbaecKfgaaaIdbaAIdbg8WaRN:tUdbaAcwfIdbh8Vaec3fgaaaIdbaRaAclfIdbg8XN:tUdbaecafgaaaIdbaRa8VN:tUdbaec8KfgaIdbh81a8Fa8YaRMUdbaaa81aRa8Va8VNa8Wa8WNa8Xa8XNMMNMUdbkaXclfhXaKclfhKaec8SfheaAcxfhAalaHcefgH9hmbkkdnadTmbcbh8Aabhainaba8Acdtfh8FcbhHinaYa8FaHc:G:G:cjbfydbcdtfydbgAfRbbhedndnaYaaaHfydbgXfRbbgKc99fcFeGcpe0mbaec99fcFeGc;:e6mekdnaKcufcFeGce0mba5aXcdtfydbaA9hmekdnaecufcFeGce0mba8EaAcdtfydbaX9hmekJbbacJbbacJbbbZaecFeGceSEaKcFeGceSEhUdna8Na8FaHc:K:G:cjbfydbcdtfydbcx2fgeIdwa8NaXcx2fgKIdwg86:tg8Sa8NaAcx2fghIdwa86:tg8Xa8XNahIdbaKIdbg8U:tg80a80NahIdlaKIdlg8Z:tg8Va8VNMMg81Na8Xa8Sa8XNaeIdba8U:tg83a80Na8VaeIdla8Z:tg85NMMg8WN:tg8Ya8YNa83a81Na80a8WN:tgRaRNa85a81Na8Va8WN:tg8Wa8WNMMgBJbbbb9ETmba8YaB:rgB:vh8Ya8WaB:vh8WaRaB:vhRkaUa81:rNgBa8Ya86NaRa8UNa8Za8WNMM:mg81Ng87a81Nh88a80a85Na8Va83N:tg81a81Na8Va8SNa8Xa85N:tg8Va8VNa8Xa83Na80a8SN:tg8Xa8XNMMg83:rh80a8Ya87Nh85a8Wa87Nh89aRa87Nh87a8WaBa8YNg8SNh8:a8SaRNhZaRaBa8WNgnNhca8Ya8SNh8Ya8WanNh8WaRaBaRNNh8Sdna83Jbbbb9ETmba81a80:vh81a8Xa80:vh8Xa8Va80:vh8VkaIaOaXcdtfydbc8S2fgeaeIdba8Sa8VaUa80:rNgRa8VNNMg80MUdbaea8Wa8XaRa8XNg8SNMg83aeIdlMUdlaea8Ya81aRa81Ng8WNMg8YaeIdwMUdwaeaca8Va8SNMg8SaeIdxMUdxaeaZa8Wa8VNMgUaeIdzMUdzaea8:a8Xa8WNMg8WaeIdCMUdCaea87a8VaRa81a86Na8Va8UNa8Za8XNMMg86:mNgRNMg8VaeIdKMUdKaea89a8XaRNMg8XaeId3MUd3aea85a81aRNMg81aeIdaMUdaaea88a86aRN:tgRaeId8KMUd8KaeaBaeIdyMUdyaIaOaAcdtfydbc8S2fgea80aeIdbMUdbaea83aeIdlMUdlaea8YaeIdwMUdwaea8SaeIdxMUdxaeaUaeIdzMUdzaea8WaeIdCMUdCaea8VaeIdKMUdKaea8XaeId3MUd3aea81aeIdaMUdaaeaRaeId8KMUd8KaeaBaeIdyMUdykaHclfgHcx9hmbkaacxfhaa8Acifg8Aad6mbkaCTmbcbhainJbbbbh80a8Nabaacdtfgeclfydbg8Fcx2fgHIdwa8Naeydbghcx2fgAIdwg8Z:tg8Va8VNaHIdbaAIdbg83:tg8Wa8WNaHIdlaAIdlg85:tg8Xa8XNMMg8Sa8Naecwfydbg8Acx2fgeIdwa8Z:tg8YNa8Va8YNa8WaeIdba83:tg81Na8XaeIdla85:tgBNMMgRa8VN:tJbbbbJbbjZa8Sa8Ya8YNa81a81NaBaBNMMg8UNaRaRN:tg86:va86Jbbbb9BEg86Nh88a8Ua8VNaRa8YN:ta86Nh89a8SaBNaRa8XN:ta86Nh8:a8Ua8XNaRaBN:ta86NhZa8Sa81NaRa8WN:ta86Nhna8Ua8WNaRa81N:ta86Nhca8WaBNa8Xa81N:tgRaRNa8Xa8YNa8VaBN:tgRaRNa8Va81Na8Wa8YN:tgRaRNMM:rJbbbZNhRa8PahaC2g8JcdtfhHa8Pa8AaC2gDcdtfhAa8Pa8FaC2g8KcdtfhXa8Z:mh9ca85:mhJa83:mh9eascjdfheaChKJbbbbhBJbbbbh86Jbbbbh8SJbbbbh8UJbbbbh8ZJbbbbh83Jbbbbh85Jbbbbh87JbbbbhUinaecwfaRa89aXIdbaHIdbg8Y:tg8XNa88aAIdba8Y:tg81NMg8VNUdbaeclfaRaZa8XNa8:a81NMg8WNUdbaeaRaca8XNana81NMg8XNUdbaecxfaRa9ca8VNaJa8WNa8Ya9ea8XNMMMg8YNUdbaRa8Va8WNNa8ZMh8ZaRa8Va8XNNa8UMh8UaRa8Wa8XNNa8SMh8SaRa8Ya8YNNaUMhUaRa8Va8YNNa87Mh87aRa8Wa8YNNa85Mh85aRa8Xa8YNNa83Mh83aRa8Va8VNNa86Mh86aRa8Wa8WNNaBMhBaRa8Xa8XNNa80Mh80aHclfhHaXclfhXaAclfhAaeczfheaKcufgKmbkagahc8S2fgea80aeIdbMUdbaeaBaeIdlMUdlaea86aeIdwMUdwaea8SaeIdxMUdxaea8UaeIdzMUdzaea8ZaeIdCMUdCaea83aeIdKMUdKaea85aeId3MUd3aea87aeIdaMUdaaeaUaeId8KMUd8KaeaRaeIdyMUdyaga8Fc8S2fgea80aeIdbMUdbaeaBaeIdlMUdlaea86aeIdwMUdwaea8SaeIdxMUdxaea8UaeIdzMUdzaea8ZaeIdCMUdCaea83aeIdKMUdKaea85aeId3MUd3aea87aeIdaMUdaaeaUaeId8KMUd8KaeaRaeIdyMUdyaga8Ac8S2fgea80aeIdbMUdbaeaBaeIdlMUdlaea86aeIdwMUdwaea8SaeIdxMUdxaea8UaeIdzMUdzaea8ZaeIdCMUdCaea83aeIdKMUdKaea85aeId3MUd3aea87aeIdaMUdaaeaUaeId8KMUd8KaeaRaeIdyMUdya8Ra8Jcltfh8FcbhHaChXina8FaHfgeascjdfaHfgAIdbaeIdbMUdbaeclfgKaAclfIdbaKIdbMUdbaecwfgKaAcwfIdbaKIdbMUdbaecxfgeaAcxfIdbaeIdbMUdbaHczfhHaXcufgXmbka8Ra8Kcltfh8FcbhHaChXina8FaHfgeascjdfaHfgAIdbaeIdbMUdbaeclfgKaAclfIdbaKIdbMUdbaecwfgKaAcwfIdbaKIdbMUdbaecxfgeaAcxfIdbaeIdbMUdbaHczfhHaXcufgXmbka8RaDcltfh8FcbhHaChXina8FaHfgeascjdfaHfgAIdbaeIdbMUdbaeclfgKaAclfIdbaKIdbMUdbaecwfgKaAcwfIdbaKIdbMUdbaecxfgeaAcxfIdbaeIdbMUdbaHczfhHaXcufgXmbkaacifgaad6mbkkcbhAdndnamcwGgTmbJbbbbh8ScbhScbh9hcbh9ixekcbhSa3cbyd1:H:cjbHjjjjbbh9iasc:Cefasyd;8egecdtfa9iBdbasaecefBd;8ecua9ialabadaOz:fjjjbgXcltaXcjjjjiGEcbyd1:H:cjbHjjjjbbh9hasc:Cefasyd;8egecdtfa9hBdbasaecefBd;8ea9haXa9ia8Nalz:gjjjbJFFuuh8SaXTmba9hheaXhHinaeIdbgRa8Sa8SaR9EEh8SaeclfheaHcufgHmbkaXhSkdnalTmbaLclfheaLydbhXaYhHalhKcbhAincbaeydbg8FaX9RaHRbbcpeGEaAfhAaHcefhHaeclfhea8FhXaKcufgKmbkaAce4hAkcuadaA9Rcifg6cx2a6c;v:Q;v:Qe0Ecbyd1:H:cjbHjjjjbbh9kasc:Cefasyd;8egecdtfa9kBdbasaecefBd;8ecua6cdta6cFFFFi0Ecbyd1:H:cjbHjjjjbbh0asc:Cefasyd;8egecdtfa0BdbasaecefBd;8ea3cbyd1:H:cjbHjjjjbbh9masc:Cefasyd;8egecdtfa9mBdbasaecefBd;8ealcbyd1:H:cjbHjjjjbbh9nasc:Cefasyd;8egecdtfa9nBdbasaecefBd;8eaxaxNayJbbjZamclGEgZaZN:vh87JbbbbhUdnadak9nmbdna6ci6mbaCclth9oa9kcwfh9pJbbbbh85JbbbbhUinascNefabadalaOz:cjjjbabh8Acbh9qcbh9rinaba9rcdtfhDcbheindnaOa8AaefydbgAcdtghfydbgXaOaDaec:W:G:cjbfydbcdtfydbgHcdtg8JfydbgKSmbaYaHfRbbgacv2aYaAfRbbg8FfRb;a:G:cjbg8La8Fcv2aafg8KRb;a:G:cjbg3VcFeGTmbdnaKaX9nmba8KRb;G:G:cjbcFeGmekdna8FcufcFeGce0mbaaTmba5ahfydbaH9hmekdna8FTmbaacufcFeGce0mba8Ea8JfydbaA9hmeka9ka9qcx2fgXaHaAa3cFeGgKEBdlaXaAaHaKEBdbaXaKa8LGcb9hBdwa9qcefh9qkaeclfgecx9hmbkdna9rcifg9rad9pmba8Acxfh8Aa9qcifa69nmekka9qTmdcbh8KinaIaOa9ka8Kcx2fghydbgKcdtgXfydbg8Ac8S2fgeIdwa8Nahydlg8Fcx2fgHIdwg8WNaeIdzaHIdbg8XNaeIdaMgRaRMMa8WNaeIdlaHIdlg8YNaeIdCa8WNaeId3MgRaRMMa8YNaeIdba8XNaeIdxa8YNaeIdKMgRaRMMa8XNaeId8KMMM:lhRJbbbbJbbjZaeIdyg8V:va8VJbbbb9BEh8VdndnahydwgDmbJFFuuh86xekJbbbbJbbjZaIaOa8Fcdtfydbc8S2fgeIdyg81:va81Jbbbb9BEaeIdwa8NaKcx2fgHIdwg81NaeIdzaHIdbg80NaeIdaMgBaBMMa81NaeIdlaHIdlgBNaeIdCa81NaeId3Mg81a81MMaBNaeIdba80NaeIdxaBNaeIdKMg81a81MMa80NaeId8KMMM:lNh86ka8VaRNhBdnaCTmbagaKc8S2fgAIdwa8WNaAIdza8XNaAIdaMgRaRMMa8WNaAIdla8YNaAIdCa8WNaAId3MgRaRMMa8YNaAIdba8XNaAIdxa8YNaAIdKMgRaRMMa8XNaAId8KMMMhRa8Pa8FaC2gacdtfhHa8RaKaC2g8JcltfheaAIdyh81aChAinaHIdbg8Va8Va81NaecxfIdba8WaecwfIdbNa8XaeIdbNa8YaeclfIdbNMMMg8Va8VM:tNaRMhRaHclfhHaeczfheaAcufgAmbkdndnaDmbJbbbbh8Vxekaga8Fc8S2fgAIdwa8NaKcx2fgeIdwg8XNaAIdzaeIdbg8YNaAIdaMg8Va8VMMa8XNaAIdlaeIdlg81NaAIdCa8XNaAId3Mg8Va8VMMa81NaAIdba8YNaAIdxa81NaAIdKMg8Va8VMMa8YNaAId8KMMMh8Va8Pa8JcdtfhHa8RaacltfheaAIdyh80aChAinaHIdbg8Wa8Wa80NaecxfIdba8XaecwfIdbNa8YaeIdbNa81aeclfIdbNMMMg8Wa8WM:tNa8VMh8VaHclfhHaeczfheaAcufgAmbka8V:lh8VkaBaR:lMhBa86a8VMh86dndndnaYaKfRbbc9:fPddbekaQaXfydbgXaKSmbaOa8Fcdtfydbh8Jindndna5aXcdtgafydbgecuSmbaOaecdtfydba8JSmekdna8EaafydbgecuSmbaOaecdtfydba8JSmeka8FhekagaXc8S2fgAIdwa8Naecx2fgHIdwg8WNaAIdzaHIdbg8XNaAIdaMgRaRMMa8WNaAIdlaHIdlg8YNaAIdCa8WNaAId3MgRaRMMa8YNaAIdba8XNaAIdxa8YNaAIdKMgRaRMMa8XNaAId8KMMMhRa8PaeaC2cdtfhHa8RaXaC2cltfheaAIdyh81aChAinaHIdbg8Va8Va81NaecxfIdba8WaecwfIdbNa8XaeIdbNa8YaeclfIdbNMMMg8Va8VM:tNaRMhRaHclfhHaeczfheaAcufgAmbkaBaR:lMhBaQaafydbgXaK9hmbkkaYa8FfRbbci9hmeaDTmeaQa8FcdtfydbgXa8FSmeindndna5aXcdtgafydbgecuSmbaOaecdtfydba8ASmekdna8EaafydbgecuSmbaOaecdtfydba8ASmekaKhekagaXc8S2fgAIdwa8Naecx2fgHIdwg8WNaAIdzaHIdbg8XNaAIdaMgRaRMMa8WNaAIdlaHIdlg8YNaAIdCa8WNaAId3MgRaRMMa8YNaAIdba8XNaAIdxa8YNaAIdKMgRaRMMa8XNaAId8KMMMhRa8PaeaC2cdtfhHa8RaXaC2cltfheaAIdyh81aChAinaHIdbg8Va8Va81NaecxfIdba8WaecwfIdbNa8XaeIdbNa8YaeclfIdbNMMMg8Va8VM:tNaRMhRaHclfhHaeczfheaAcufgAmbka86aR:lMh86aQaafydbgXa8F9hmbxdkkdna8Ea5a5aXfydba8FSEaQaXfydbgacdtfydbgXcu9hmbaQa8FcdtfydbhXkagaac8S2fgAIdwa8NaXcx2fgeIdwg8WNaAIdzaeIdbg8XNaAIdaMgRaRMMa8WNaAIdlaeIdlg8YNaAIdCa8WNaAId3MgRaRMMa8YNaAIdba8XNaAIdxa8YNaAIdKMgRaRMMa8XNaAId8KMMMhRa8PaXaC2g8AcdtfhHa8RaaaC2g8JcltfheaAIdyh81aChAinaHIdbg8Va8Va81NaecxfIdba8WaecwfIdbNa8XaeIdbNa8YaeclfIdbNMMMg8Va8VM:tNaRMhRaHclfhHaeczfheaAcufgAmbkdndnaDmbJbbbbh8VxekagaXc8S2fgAIdwa8Naacx2fgeIdwg8XNaAIdzaeIdbg8YNaAIdaMg8Va8VMMa8XNaAIdlaeIdlg81NaAIdCa8XNaAId3Mg8Va8VMMa81NaAIdba8YNaAIdxa81NaAIdKMg8Va8VMMa8YNaAId8KMMMh8Va8Pa8JcdtfhHa8Ra8AcltfheaAIdyh80aChAinaHIdbg8Wa8Wa80NaecxfIdba8XaecwfIdbNa8YaeIdbNa81aeclfIdbNMMMg8Wa8WM:tNa8VMh8VaHclfhHaeczfheaAcufgAmbka8V:lh8VkaBaR:lMhBa86a8VMh86kaha86aBa86aB9DgeEUdwahaKa8FaeaDcb9hGgeEBdlaha8FaKaeEBdba8Kcefg8Ka9q9hmbkascjdfcbcj;qbz:tjjjb8Aa9phea9qhHinascjdfaeydbcA4cF8FGgAcFAaAcFA6EcdtfgAaAydbcefBdbaecxfheaHcufgHmbkcbhecbhHinascjdfaefgAydbhXaAaHBdbaXaHfhHaeclfgecj;qb9hmbkcbhea9phHinascjdfaHydbcA4cF8FGgAcFAaAcFA6EcdtfgAaAydbgAcefBdba0aAcdtfaeBdbaHcxfhHa9qaecefge9hmbkadak9RgAci9Uh9sdnalTmbcbhea9mhHinaHaeBdbaHclfhHalaecefge9hmbkkcbh9ta9ncbalz:tjjjbh3aAcO9Uh9ua9sce4h9rcbh8Lcbh8Kdnina9ka0a8Kcdtfydbcx2fg8JIdwgRa879Emea8La9s9pmeJFFuuh8Vdna9ra9q9pmba9ka0a9rcdtfydbcx2fIdwJbb;aZNh8VkdnaRa8V9ETmbaRaU9ETmba8La9u0mdkdna3aOa8JydlgDcdtg9vfg8AydbgAfg9wRbba3aOa8Jydbghcdtg9xfydbgefg9yRbbVmbaYahfRbbh9zdndnaLaecdtfgHclfydbgXaHydbgHSmbaXaH9RhXa8NaAcx2fh8Fa8Naecx2fhaaEaHcitfheindna9maeydbcdtfydbgHaASmba9maeclfydbcdtfydbgKaASmbaHaKSmba8NaKcx2fgKIdba8NaHcx2fgHIdbg8W:tgRaaIdlaHIdlg8X:tg80NaKIdla8X:tg8VaaIdba8W:tgBN:tg8YaRa8FIdla8X:tg86Na8Va8FIdba8W:tg8UN:tg8XNa8VaaIdwaHIdwg81:tg8ZNaKIdwa81:tg8Wa80N:tg80a8Va8FIdwa81:tg83Na8Wa86N:tg8VNa8WaBNaRa8ZN:tg81a8Wa8UNaRa83N:tgRNMMa8Ya8YNa80a80Na81a81NMMa8Xa8XNa8Va8VNaRaRNMMN:rJbbj8:N9FmikaecwfheaXcufgXmbkkdndndndna9zc9:fPdebdkahheina8AydbhAdndna5aecdtgHfydbgecuSmbaOaecdtfydbaASmekdna8EaHfydbgecuSmbaOaecdtfydbaASmekaDheka9maHfaeBdbaQaHfydbgeah9hmbxikkdna8Ea5a5a9xfydbaDSEaQa9xfydbghcdtfydbgecu9hmbaQa9vfydbheka9ma9xfaDBdbaehDka9mahcdtfaDBdbka9yce86bba9wce86bba8JIdwgRaUaUaR9DEhUa9tcefh9tcecda9zceSEa8Lfh8Lxeka9rcefh9rka8Kcefg8Ka9q9hmbkka9tTmddnalTmbcbh8Fcbhhindna9mahcdtgefydbgAahSmbaOaAcdtfydbh8AdnahaOaefydb9hg8JmbaIa8Ac8S2fgeaIahc8S2fgHIdbaeIdbMUdbaeaHIdlaeIdlMUdlaeaHIdwaeIdwMUdwaeaHIdxaeIdxMUdxaeaHIdzaeIdzMUdzaeaHIdCaeIdCMUdCaeaHIdKaeIdKMUdKaeaHId3aeId3MUd3aeaHIdaaeIdaMUdaaeaHId8KaeId8KMUd8KaeaHIdyaeIdyMUdya8MTmba8Ma8Acltfgea8MahcltfgHIdbaeIdbMUdbaeaHIdlaeIdlMUdlaeaHIdwaeIdwMUdwaeaHIdxaeIdxMUdxkaCTmbagaAc8S2fgeagahc8S2gDfgHIdbaeIdbMUdbaeaHIdlaeIdlMUdlaeaHIdwaeIdwMUdwaeaHIdxaeIdxMUdxaeaHIdzaeIdzMUdzaeaHIdCaeIdCMUdCaeaHIdKaeIdKMUdKaeaHId3aeId3MUd3aeaHIdaaeIdaMUdaaeaHId8KaeId8KMUd8KaeaHIdyaeIdyMUdya9oaA2haa8RhHaChXinaHaafgeaHa8FfgAIdbaeIdbMUdbaeclfgKaAclfIdbaKIdbMUdbaecwfgKaAcwfIdbaKIdbMUdbaecxfgeaAcxfIdbaeIdbMUdbaHczfhHaXcufgXmbka8JmbJbbbbJbbjZaIaDfgeIdygR:vaRJbbbb9BEaeIdwa8Na8Acx2fgHIdwgRNaeIdzaHIdbg8VNaeIdaMg8Wa8WMMaRNaeIdlaHIdlg8WNaeIdCaRNaeId3MgRaRMMa8WNaeIdba8VNaeIdxa8WNaeIdKMgRaRMMa8VNaeId8KMMM:lNgRa85a85aR9DEh85ka8Fa9ofh8Fahcefghal9hmbkcbhHa5heindnaeydbgAcuSmbdnaHa9maAcdtgXfydbgA9hmbcuhAa5aXfydbgXcuSmba9maXcdtfydbhAkaeaABdbkaeclfhealaHcefgH9hmbkcbhHa8EheindnaeydbgAcuSmbdnaHa9maAcdtgXfydbgA9hmbcuhAa8EaXfydbgXcuSmba9maXcdtfydbhAkaeaABdbkaeclfhealaHcefgH9hmbkka85aUaCEh85cbhHabhecbhAindnaOa9maeydbcdtfydbg8FcdtfydbgXaOa9maeclfydbcdtfydbgacdtfydbgKSmbaXaOa9maecwfydbcdtfydbg8AcdtfydbghSmbaKahSmbabaHcdtfgXa8FBdbaXcwfa8ABdbaXclfaaBdbaHcifhHkaecxfheaAcifgAad6mbkdndnaTmbaHhdxekdnaHak0mbaHhdxekdna8Sa859FmbaHhdxekJFFuuh8ScbhdabhecbhAindna9ha9iaeydbgXcdtfydbcdtfIdbgRa859ETmbaeclf8Pdbh9AabadcdtfgKaXBdbaKclfa9A83dbaRa8Sa8SaR9EEh8SadcifhdkaecxfheaAcifgAaH6mbkkadak0mbxdkkascNefabadalaOz:cjjjbkdndnadak0mbadhaxekdnaTmbadhaxekdna8Sa879FmbadhaxekcehKina8SJbb;aZNgRa87aRa879DEh8WJbbbbhRdnaSTmba9hheaShHinaeIdbg8VaRa8Va8W9FEaRa8VaR9EEhRaeclfheaHcufgHmbkkJFFuuh8ScbhaabhecbhHindna9ha9iaeydbgAcdtfydbcdtfIdbg8Va8W9ETmbaeclf8Pdbh9AabaacdtfgXaABdbaXclfa9A83dba8Va8Sa8Sa8V9EEh8SaacifhakaecxfheaHcifgHad6mbkdnaKaaad9hVceGmbadhaxdkaRaUaUaR9DEhUaaak9nmecbhKaahda8Sa879FmbkkdnamcjjjjdGTmba9ncbalz:tjjjbh8AdnaaTmbabheaahHina8AaeydbgAfce86bba8AaOaAcdtfydbfce86bbaeclfheaHcufgHmbkkascNefabaaalaOz:cjjjbdndnalTmbcbhXindna8AaXfRbbTmbdnaYaXfRbbgecl0mbceaetcQGmekdnaOaXcdtg8FfydbgeaXSmba8NaXcx2fgHa8Naecx2fgeydwBdwaHae8Pdb83dbxekaIaXc8S2fgKIdygcacJL:3;rUNgRMh87aKIdwg9BaRMh8SaKIdlg9CaRMh8UaKIdbg9DaRMh81aKIdag9EaRa8NaXcx2fg8JIdwg88N:th8ZaKId3g9FaRa8JIdlg89N:th83aKIdKg9Ga8JIdbg8:aRN:th80JbbbbhnaKIdCg9HJbbbbMh85aKIdzg9IJbbbbMhBaKIdxg9JJbbbbMh86dndnaCTmbaXhAinJbbbba87agaAc8S2fgHIdygR:vaRJbbbb9BEhRa8RaAaC2cltfheaHIdaa87Na8ZMh8ZaHId3a87Na83Mh83aHIdKa87Na80Mh80aHIdCa87Na85Mh85aHIdza87NaBMhBaHIdxa87Na86Mh86aHIdwa87Na8SMh8SaHIdla87Na8UMh8UaHIdba87Na81Mh81aChHina8ZaecwfIdbg8VaecxfIdbg8YNaRN:th8Za83aeclfIdbg8Wa8YNaRN:th83a85a8Wa8VNaRN:th85a81aeIdbg8Xa8XNaRN:th81a80a8Xa8YNaRN:th80aBa8Xa8VNaRN:thBa86a8Xa8WNaRN:th86a8Sa8Va8VNaRN:th8Sa8Ua8Wa8WNaRN:th8UaeczfheaHcufgHmbkaQaAcdtfydbgAaX9hmbka8MTmba8MaXcltfgeIdxhxaeIdwh9caeIdlhJaeIdbhRxekJbbbbhxJbbbbh9cJbbbbhJJbbbbhRkaBa81:vg8Wa80Na8Z:ta85aBa86a81:vg8VN:tg8Za8Ua86a8VN:tg8Y:vg8Xa8Va80Na83:tg8UN:th83a9caRa8WN:taJaRa8VN:tg86a8XN:tg85a8SaBa8WN:ta8Za8XN:tgB:vg8S:mh8Za86a8Y:vg9c:mhJdnJbbbbaRaRa81:vg9eN:ta86a9cN:ta85a8SN:tg86:la87J:983:g81NgR9ETmba8Za83NaJa8UNa9ea80Nax:tMMa86:vhnka81:laR9ETmba8Y:laR9ETmbaB:laR9ETmba9e:manNa8W:ma8ZanNa83aB:vMgBNa8V:maJanNa8X:maBNa8Ua8Y:vMMg85Na80:ma81:vMMMh87aLa8FfgeclfydbgHaeydbge9RhhaEaecitfh8FJbbbbhRdnaHaeSgDmbJbbbbhRa8FheahhAina8Naeclfydbcx2fgHIdwa88:tg8Va8VNaHIdba8::tg8Va8VNaHIdla89:tg8Va8VNMMg8Va8Naeydbcx2fgHIdwa88:tg8Wa8WNaHIdba8::tg8Wa8WNaHIdla89:tg8Wa8WNMMg8WaRaRa8W9DEgRaRa8V9DEhRaecwfheaAcufgAmbkaR:rgRaRNhRkaBa88:tg8Va8VNa87a8::tg8Va8VNa85a89:tg8Va8VNMMaR9EmbaKId8KhndnaDmbina8Na8Fclfydbcx2fgeIdba8Na8Fydbcx2fgHIdbg8W:tgRa89aHIdlg8X:tg80NaeIdla8X:tg8Va8:a8W:tg86N:tg8YaRa85a8X:tg8SNa8Va87a8W:tg8UN:tg8XNa8Va88aHIdwg81:tg8ZNaeIdwa81:tg8Wa80N:tg80a8VaBa81:tg83Na8Wa8SN:tg8VNa8Wa86NaRa8ZN:tg81a8Wa8UNaRa83N:tgRNMMa8Ya8YNa80a80Na81a81NMMa8Xa8XNa8Va8VNaRaRNMMN:rJbbj8:N9Fmda8Fcwfh8FahcufghmbkkJbbbbJbbjZac:vacJbbbb9BEgRa9BaBNa9Ia87Na9EMg8Va8VMMaBNa9Ca85Na9HaBNa9FMg8Va8VMMa85Na9Da87Na9Ja85Na9GMg8Va8VMMa87NanMMM:lNaRa9Ba88Na9Ia8:Na9EMg8Va8VMMa88Na9Ca89Na9Ha88Na9FMg8Va8VMMa89Na9Da8:Na9Ja89Na9GMg8Va8VMMa8:NanMMM:lNJbb;aZNJ:983:g81M9Emba8JaBUdwa8Ja85Udla8Ja87UdbkaXcefgXal9hmbkdnaCmbcbhCxdkcbhXindna8AaXfRbbTmbaOaXcdtgefydbaX9hmbaYaXfhhaQaefh8Ja8NaXcx2fhAa8PaXaC2cdtfhDcbhEincuhLdnahRbbci9hmbaXhLa8JydbgeaXSmba8PaEcdtgHfhKaDaHfIdbhRaXhLinaLhHcuhLdnaKaeaC2cdtfIdbaR9CmbaHcuSmbaHhLagaec8S2fIdyagaHc8S2fIdy9ETmbaehLkaQaecdtfydbgeaX9hmbkka8PaEcdtfhKa8RaEcltfh8FaXheinaKaeaC2cdtfJbbbbJbbjZagaeaLaLcuSEgHc8S2fIdygR:vaRJbbbb9BEa8FaHaC2cltfgHIdwaAIdwNaHIdbaAIdbNaHIdlaAIdlNMMaHIdxMNUdbaQaecdtfydbgeaX9hmbkaEcefgEaC9hmbkkaXcefgXal9hmbxdkkaCmbcbhCkaiavaoarawaCala8Na8Pazasayasc1efaYa8Aaqz:hjjjbkdnamcjjjjlGTmbazmbaaTmbabhecbhLinaYaeydbgAfRbbc3thQaecwfgXydbhHcjjjj94hCdna5aAcdtgEfydbaeclfgKydbgOSmbcjjjj94cba8EaOcdtfydbaASEhCkaeaQaCVaAVBdbaYaOfRbbc3th8Fcjjjj94hCcjjjj94hQdna5aOcdtfydbaHSmbcjjjj94cba8EaHcdtfydbaOSEhQkaKa8FaQVaOVBdbaYaHfRbbc3thOdna5aHcdtfydbaASmbcjjjj94cba8EaEfydbaHSEhCkaXaOaCVaHVBdbaecxfheaLcifgLaa6mbkkdnazTmbaaTmbaaheinabazabydbcdtfydbBdbabclfhbaecufgembkkdnaPTmbaPaZaU:rNUdbkdnasyd;8egHTmbaHcdtasc:Ceffc98fheinaeydbcbyd:m:H:cjbH:bjjjbbaec98fheaHcufgHmbkkascj;sbf8Kjjjjbaak;Yieouabydlhvabydbclfcbaicdtz:tjjjbhoadci9UhrdnadTmbdnalTmbaehwadhDinaoalawydbcdtfydbcdtfgqaqydbcefBdbawclfhwaDcufgDmbxdkkaehwadhDinaoawydbcdtfgqaqydbcefBdbawclfhwaDcufgDmbkkdnaiTmbcbhDaohwinawydbhqawaDBdbawclfhwaqaDfhDaicufgimbkkdnadci6mbinaecwfydbhwaeclfydbhDaeydbhidnalTmbalawcdtfydbhwalaDcdtfydbhDalaicdtfydbhikavaoaicdtfgqydbcitfaDBdbavaqydbcitfawBdlaqaqydbcefBdbavaoaDcdtfgqydbcitfawBdbavaqydbcitfaiBdlaqaqydbcefBdbavaoawcdtfgwydbcitfaiBdbavawydbcitfaDBdlawawydbcefBdbaecxfhearcufgrmbkkabydbcbBdbk:todDue99aicd4aifhrcehwinawgDcethwaDar6mbkcuaDcdtgraDcFFFFi0Ecbyd1:H:cjbHjjjjbbhwaoaoyd9GgqcefBd9GaoaqcdtfawBdbawcFearz:tjjjbhkdnaiTmbalcd4hlaDcufhxcbhminamhDdnavTmbavamcdtfydbhDkcbadaDal2cdtfgDydlgwawcjjjj94SEgwcH4aw7c:F:b:DD2cbaDydbgwawcjjjj94SEgwcH4aw7c;D;O:B8J27cbaDydwgDaDcjjjj94SEgDcH4aD7c:3F;N8N27axGhwamcdthPdndndnavTmbakawcdtfgrydbgDcuSmeadavaPfydbal2cdtfgsIdbhzcehqinaqhrdnadavaDcdtfydbal2cdtfgqIdbaz9CmbaqIdlasIdl9CmbaqIdwasIdw9BmlkarcefhqakawarfaxGgwcdtfgrydbgDcu9hmbxdkkakawcdtfgrydbgDcuSmbadamal2cdtfgsIdbhzcehqinaqhrdnadaDal2cdtfgqIdbaz9CmbaqIdlasIdl9CmbaqIdwasIdw9BmikarcefhqakawarfaxGgwcdtfgrydbgDcu9hmbkkaramBdbamhDkabaPfaDBdbamcefgmai9hmbkkakcbyd:m:H:cjbH:bjjjbbaoaoyd9GcufBd9GdnaeTmbaiTmbcbhDaehwinawaDBdbawclfhwaiaDcefgD9hmbkcbhDaehwindnaDabydbgrSmbawaearcdtfgrydbBdbaraDBdbkabclfhbawclfhwaiaDcefgD9hmbkkk;:odvuv998Jjjjjbca9Rgocbyd1:G:cjbBdKaocb8Pdj:G:cjb83izaocbydN:G:cjbBdwaocb8Pd:m:G:cjb83ibdnadTmbaicd4hrdnabmbdnalTmbcbhwinaealawcdtfydbar2cdtfhDcbhiinaoczfaifgqaDaifIdbgkaqIdbgxaxak9EEUdbaoaifgqakaqIdbgxaxak9DEUdbaiclfgicx9hmbkawcefgwad9hmbxikkarcdthwcbhDincbhiinaoczfaifgqaeaifIdbgkaqIdbgxaxak9EEUdbaoaifgqakaqIdbgxaxak9DEUdbaiclfgicx9hmbkaeawfheaDcefgDad9hmbxdkkdnalTmbcbhwinabawcx2fgiaealawcdtfydbar2cdtfgDIdbUdbaiaDIdlUdlaiaDIdwUdwcbhiinaoczfaifgqaDaifIdbgkaqIdbgxaxak9EEUdbaoaifgqakaqIdbgxaxak9DEUdbaiclfgicx9hmbkawcefgwad9hmbxdkkarcdthlcbhwaehDinabawcx2fgiaeawar2cdtfgqIdbUdbaiaqIdlUdlaiaqIdwUdwcbhiinaoczfaifgqaDaifIdbgkaqIdbgxaxak9EEUdbaoaifgqakaqIdbgxaxak9DEUdbaiclfgicx9hmbkaDalfhDawcefgwad9hmbkkJbbbbaoIdbaoIdzgx:tgkakJbbbb9DEgkaoIdlaoIdCgm:tgPaPak9DEgkaoIdwaoIdKgP:tgsasak9DEhsdnabTmbadTmbJbbbbJbbjZas:vasJbbbb9BEhkinabakabIdbax:tNUdbabclfgoakaoIdbam:tNUdbabcwfgoakaoIdbaP:tNUdbabcxfhbadcufgdmbkkdnavTmbavaPUdwavamUdlavaxUdbkask:WlewudnaeTmbcbhvabhoinaoavBdbaoclfhoaeavcefgv9hmbkkdnaiTmbcbhrinadarcdtfhwcbhDinalawaDcdtgvyd:G:G:cjbcdtfydbcdtfydbhodnalawavfydbcdtfydbgqabaqcdtfgkydbgvSmbinakabavgqcdtfgxydbgvBdbaxhkaqav9hmbkkdnaoabaocdtfgkydbgvSmbinakabavgocdtfgxydbgvBdbaxhkaoav9hmbkkdnaqaoSmbabaqaoaqao0Ecdtfaqaoaqao6EBdbkaDcefgDci9hmbkarcifgrai6mbkkdnaembcbskcbhxindnalaxcdtgvfydbax9hmbaxhodnaxabavfgDydbgvSmbaDhqinaqabavgocdtfgkydbgvBdbakhqaoav9hmbkkaDaoBdbkaxcefgxae9hmbkcbhkabhvcbhoindndnaoalydbgq9hmbdnaoavydbgq9hmbavakBdbakcefhkxdkavabaqcdtfydbBdbxekavabaqcdtfydbBdbkalclfhlavclfhvaeaocefgo9hmbkakk;jiilud99euabcbaecltz:tjjjbhvdnalTmbadhoaihralhwinarcwfIdbhDarclfIdbhqavaoydbcltfgkarIdbakIdbMUdbakaqakIdlMUdlakaDakIdwMUdwakakIdxJbbjZMUdxaoclfhoarcxfhrawcufgwmbkkdnaeTmbavhkaehrinakcxfgoIdbhDaocbBdbakakIdbJbbbbJbbjZaD:vaDJbbbb9BEgDNUdbakclfgoaDaoIdbNUdbakcwfgoaDaoIdbNUdbakczfhkarcufgrmbkkdnalTmbinavadydbcltfgkaicwfIdbakIdw:tgDaDNaiIdbakIdb:tgDaDNaiclfIdbakIdl:tgDaDNMMgDakIdxgqaqaD9DEUdxadclfhdaicxfhialcufglmbkkdnaeTmbavcxfhkinabakIdbUdbakczfhkabclfhbaecufgembkkk:moerudnaoTmbaecd4hzdnavTmbaicd4hHavcdthOcbhAindnaPaAfRbbTmbaAhednaDTmbaDaAcdtfydbhekdnasTmbasaefRbbceGmekdnamaAfRbbclSmbabaeaz2cdtfgiaraAcx2fgCIdbakNaxIdbMUdbaiaCIdlakNaxIdlMUdlaiaCIdwakNaxIdwMUdwkadaeaH2cdtfhXaqheawhiavhCinaXaeydbcdtgQfaiIdbalaQfIdb:vUdbaeclfheaiclfhiaCcufgCmbkkawaOfhwaAcefgAao9hmbxdkkdnasmbcbheaDhiindnaPaefRbbTmbaehCdnaDTmbaiydbhCkamaefRbbclSmbabaCaz2cdtfgCarIdbakNaxIdbMUdbaCarclfIdbakNaxIdlMUdlaCarcwfIdbakNaxIdwMUdwkaiclfhiarcxfhraoaecefge9hmbxdkkdnaDTmbindnaPRbbTmbasaDydbgefRbbceGmbamRbbclSmbabaeaz2cdtfgearIdbakNaxIdbMUdbaearclfIdbakNaxIdlMUdlaearcwfIdbakNaxIdwMUdwkaPcefhPaDclfhDamcefhmarcxfhraocufgombxdkkazcdthicbheindnaPaefRbbTmbasaefRbbceGmbamaefRbbclSmbabarIdbakNaxIdbMUdbabclfarclfIdbakNaxIdlMUdbabcwfarcwfIdbakNaxIdwMUdbkarcxfhrabaifhbaoaecefge9hmbkkk8MbabaeadaialavcbcbcbcbcbaoarawaDz:bjjjbk8MbabaeadaialavaoarawaDaqakaxamaPz:bjjjbkRbababaeadaialavaoarawaDaqakaxcjjjjdVamz:bjjjbk:g8Koque99due99duq998Jjjjjbc;Wb9Rgq8Kjjjjbcbhkaqcxfcbc;Kbz:tjjjb8Aaqcualcx2alc;v:Q;v:Qe0Ecbyd1:H:cjbHjjjjbbgxBdxaqceBd2axaialavcbcbz:ejjjb8AaqcualcdtalcFFFFi0Egmcbyd1:H:cjbHjjjjbbgiBdzaqcdBd2dndnJFF959eJbbjZawJbbjZawJbbjZ9DE:vawJ9VO:d869DEgw:lJbbb9p9DTmbaw:OhPxekcjjjj94hPkadci9Uhsarco9UhzdndnaombaPcd9imekdnalTmbaPcuf:YhwdnaoTmbcbhvaihHaxhOindndnaoavfRbbceGTmbavcjjjjlVhAxekdndnaOclfIdbawNJbbbZMgC:lJbbb9p9DTmbaC:OhAxekcjjjj94hAkaAcqthAdndnaOcwfIdbawNJbbbZMgC:lJbbb9p9DTmbaC:OhXxekcjjjj94hXkaAaXVhAdndnaOIdbawNJbbbZMgC:lJbbb9p9DTmbaC:OhXxekcjjjj94hXkaAaXcCtVhAkaHaABdbaHclfhHaOcxfhOalavcefgv9hmbxdkkaxhvaihOalhHindndnavIdbawNJbbbZMgC:lJbbb9p9DTmbaC:OhAxekcjjjj94hAkaAcCthAdndnavclfIdbawNJbbbZMgC:lJbbb9p9DTmbaC:OhXxekcjjjj94hXkaXcqtaAVhAdndnavcwfIdbawNJbbbZMgC:lJbbb9p9DTmbaC:OhXxekcjjjj94hXkaOaAaXVBdbavcxfhvaOclfhOaHcufgHmbkkadTmbcbhkaehvcbhOinakaiavclfydbcdtfydbgHaiavcwfydbcdtfydbgA9haiavydbcdtfydbgXaH9haXaA9hGGfhkavcxfhvaOcifgOad6mbkkarci9UhQdndnaz:Z:rJbbbZMgw:lJbbb9p9DTmbaw:Ohvxekcjjjj94hvkaQ:ZhLcbhKc:bwhzdninakaQ9pmeazaP9Rcd9imeavazcufgOavaO9iEaPcefavaP9kEhYdnalTmbaYcuf:YhwdnaoTmbcbhOaihHaxhvindndnaoaOfRbbceGTmbaOcjjjjlVhAxekdndnavclfIdbawNJbbbZMgC:lJbbb9p9DTmbaC:OhAxekcjjjj94hAkaAcqthAdndnavcwfIdbawNJbbbZMgC:lJbbb9p9DTmbaC:OhXxekcjjjj94hXkaAaXVhAdndnavIdbawNJbbbZMgC:lJbbb9p9DTmbaC:OhXxekcjjjj94hXkaAaXcCtVhAkaHaABdbaHclfhHavcxfhvalaOcefgO9hmbxdkkaxhvaihOalhHindndnavIdbawNJbbbZMgC:lJbbb9p9DTmbaC:OhAxekcjjjj94hAkaAcCthAdndnavclfIdbawNJbbbZMgC:lJbbb9p9DTmbaC:OhXxekcjjjj94hXkaXcqtaAVhAdndnavcwfIdbawNJbbbZMgC:lJbbb9p9DTmbaC:OhXxekcjjjj94hXkaOaAaXVBdbavcxfhvaOclfhOaHcufgHmbkkcbhOdnadTmbaehvcbhHinaOaiavclfydbcdtfydbgAaiavcwfydbcdtfydbgX9haiavydbcdtfydbgraA9haraX9hGGfhOavcxfhvaHcifgHad6mbkkdnas:ZgCaL:taY:Ygwaz:Y:tg8ANak:ZgEaO:Zg3:tNaEaL:tawaP:Y:tg5Na3aC:tNMg8EJbbbb9BmbaCaE:ta5a8Aa3aL:tNNNa8E:vawMhwkdndnaOaQ0mbaOhkaYhPxekaOhsaYhzkdndnaKcl0mbdnawJbbbZMgw:lJbbb9p9DTmbaw:Ohvxdkcjjjj94hvxekaPazfcd9ThvkaKcefgKcs9hmbkkdndndnakmbJbbjZhwcbhOcdhvaDmexdkalcd4alfhHcehOinaOgvcethOavaH6mbkcbhOaqcuavcdtgYavcFFFFi0Ecbyd1:H:cjbHjjjjbbgKBdCaqciBd2aqamcbyd1:H:cjbHjjjjbbgzBdKaqclBd2dndndndnalTmbaPcuf:YhwaoTmecbhOaihAaxhHindndnaoaOfRbbceGTmbaOcjjjjlVhXxekdndnaHclfIdbawNJbbbZMgC:lJbbb9p9DTmbaC:OhXxekcjjjj94hXkaXcqthXdndnaHcwfIdbawNJbbbZMgC:lJbbb9p9DTmbaC:Ohrxekcjjjj94hrkaXarVhXdndnaHIdbawNJbbbZMgC:lJbbb9p9DTmbaC:Ohrxekcjjjj94hrkaXarcCtVhXkaAaXBdbaAclfhAaHcxfhHalaOcefgO9hmbxikkaKcFeaYz:tjjjb8AcbhPcbhvxdkaxhOaihHalhAindndnaOIdbawNJbbbZMgC:lJbbb9p9DTmbaC:OhXxekcjjjj94hXkaXcCthXdndnaOclfIdbawNJbbbZMgC:lJbbb9p9DTmbaC:Ohrxekcjjjj94hrkarcqtaXVhXdndnaOcwfIdbawNJbbbZMgC:lJbbb9p9DTmbaC:Ohrxekcjjjj94hrkaHaXarVBdbaOcxfhOaHclfhHaAcufgAmbkkaKcFeaYz:tjjjbhravcufhocbhPcbhYindndndnaraiaYcdtgKfydbgAcm4aA7c:v;t;h;Ev2gvcs4av7aoGgHcdtfgXydbgOcuSmbcehvinaiaOcdtgOfydbaASmdaHavfhOavcefhvaraOaoGgHcdtfgXydbgOcu9hmbkkaXaYBdbaPhvaPcefhPxekazaOfydbhvkazaKfavBdbaYcefgYal9hmbkcuaPc8S2gOaPc;D;O;f8U0EhvkcbhXaqavcbyd1:H:cjbHjjjjbbgvBd3aqcvBd2avcbaOz:tjjjbhOdnadTmbaehiinaxaiclfydbgrcx2fgvIdbaxaiydbgocx2fgHIdbg3:tgCaxaicwfydbgYcx2fgAIdlaHIdlg8A:tgwNavIdla8A:tgEaAIdba3:tg8EN:tgLaLNaEaAIdwaHIdwg5:tg8FNavIdwa5:tgEawN:tgwawNaEa8ENaCa8FN:tgCaCNMMg8E:rhEJbbnnJbbjZazaocdtfydbgvazarcdtfydbgASavazaYcdtfydbgrSGgHEh8Fdna8EJbbbb9ETmbaLaE:vhLaCaE:vhCawaE:vhwkaOavc8S2fgvavIdbawa8FaE:rNgEawNNg8FMUdbavaCaEaCNgaNghavIdlMUdlavaLaEaLNg8ENggavIdwMUdwavawaaNgaavIdxMUdxava8EawNg8JavIdzMUdzavaCa8ENg8EavIdCMUdCavawaEaLa5Nawa3Na8AaCNMM:mg8ANg3NgwavIdKMUdKavaCa3NgCavId3MUd3avaLa3NgLavIdaMUdaava3a8ANg3avId8KMUd8KavaEavIdyMUdydnaHmbaOaAc8S2fgva8FavIdbMUdbavahavIdlMUdlavagavIdwMUdwavaaavIdxMUdxava8JavIdzMUdzava8EavIdCMUdCavawavIdKMUdKavaCavId3MUd3avaLavIdaMUdaava3avId8KMUd8KavaEavIdyMUdyaOarc8S2fgva8FavIdbMUdbavahavIdlMUdlavagavIdwMUdwavaaavIdxMUdxava8JavIdzMUdzava8EavIdCMUdCavawavIdKMUdKavaCavId3MUd3avaLavIdaMUdaava3avId8KMUd8KavaEavIdyMUdykaicxfhiaXcifgXad6mbkkcbhAaqcuaPcdtgvaPcFFFFi0Egicbyd1:H:cjbHjjjjbbgHBdaaqcoBd2aqaicbyd1:H:cjbHjjjjbbgiBd8KaqcrBd2aHcFeavz:tjjjbhYdnalTmbazhHinJbbbbJbbjZaOaHydbgXc8S2fgvIdygw:vawJbbbb9BEavIdwaxcwfIdbgwNavIdzaxIdbgCNavIdaMgLaLMMawNavIdlaxclfIdbgLNavIdCawNavId3MgwawMMaLNavIdbaCNavIdxaLNavIdKMgwawMMaCNavId8KMMM:lNhwdndnaYaXcdtgvfgXydbcuSmbaiavfIdbaw9ETmekaXaABdbaiavfawUdbkaHclfhHaxcxfhxalaAcefgA9hmbkkdndnaPmbJbbbbhwxekJbbbbhwinaiIdbgCawawaC9DEhwaiclfhiaPcufgPmbkaw:rhwkakcd4akfhOcehiinaigvcethiavaO6mbkcbhOaqcuavcdtgiavcFFFFi0Ecbyd1:H:cjbHjjjjbbgHBdyaHcFeaiz:tjjjbhXdnadTmbavcufhrcbhPcbhxindnazaeaxcdtfgvydbcdtfydbgiazavclfydbcdtfydbgOSmbaiazavcwfydbcdtfydbgvSmbaOavSmbaYavcdtfydbhAdndnaYaOcdtfydbgvaYaicdtfydbgi9pmbavaA9pmbaAhlaihoavhAxekdnaAai9pmbaAav9pmbaihlavhoxekavhlaAhoaihAkabaPcx2fgvaABdbavcwfaoBdbavclfalBdbdnaXaoc:3F;N8N2alc:F:b:DD27aAc;D;O:B8J27arGgOcdtfgvydbgicuSmbcehHinaHhvdnabaicx2fgiydbaA9hmbaiydlal9hmbaiydwaoSmikavcefhHaXaOavfarGgOcdtfgvydbgicu9hmbkkavaPBdbaPcefhPkaxcifgxad6mbkaPci2hOkcwhvaDTmekaDawUdbkavcdthvaqcxfc98fhiinaiavfydbcbyd:m:H:cjbH:bjjjbbavc98fgvmbkaqc;Wbf8KjjjjbaOk:3ldrue9:8Jjjjjbc;Wb9Rgr8Kjjjjbcbhwarcxfcbc;Kbz:tjjjb8AdnabaeSmbabaeadcdtzMjjjb8AkarcualcdtalcFFFFi0EgDcbyd1:H:cjbHjjjjbbgqBdxarceBd2aqcbaialavcbarcxfz:djjjbcualcx2alc;v:Q;v:Qe0Ecbyd1:H:cjbHjjjjbbhkarcxfaryd2gxcdtfakBdbaraxcefgmBd2akaialavcbcbz:ejjjb8AarcxfamcdtfaDcbyd1:H:cjbHjjjjbbgiBdbaraxcdfgvBd2arcxfavcdtfcuaialaeadaqz:fjjjbgecltaecjjjjiGEcbyd1:H:cjbHjjjjbbgqBdbaqaeaiakalz:gjjjbaxcifhkdnadTmbaoaoNhocbhwabhlcbheindnaqaialydbgvcdtfydbcdtfIdbao9ETmbalclf8PdbhPabawcdtfgDavBdbaDclfaP83dbawcifhwkalcxfhlaecifgead6mbkkdnakTmbaxcdtarcxffcwfhlinalydbcbyd:m:H:cjbH:bjjjbbalc98fhlakcufgkmbkkarc;Wbf8Kjjjjbawk:WCoDud99vue99vuv998Jjjjjbc;Wb9Rgw8KjjjjbdndnarmbcbhDxekawcxfcbc;Kbz:tjjjb8Aawcuadcx2adc;v:Q;v:Qe0Ecbyd1:H:cjbHjjjjbbgqBdxawceBd2aqaeadaicbcbz:ejjjb8AawcuadcdtadcFFFFi0Egkcbyd1:H:cjbHjjjjbbgxBdzawcdBd2adcd4adfhmceheinaegicetheaiam6mbkcbhPawcuaicdtgsaicFFFFi0Ecbyd1:H:cjbHjjjjbbgzBdCawciBd2dndnar:ZgH:rJbbbZMgO:lJbbb9p9DTmbaO:Ohexekcjjjj94hekaicufhAc:bwhCcbhXadhQcbhLinaeaCcufgiaeai9iEaPcefaeaP9kEhDdndnadTmbaDcuf:YhOaqhiaxheadhmindndnaiIdbaONJbbbZMgK:lJbbb9p9DTmbaK:OhYxekcjjjj94hYkaYcCthYdndnaiclfIdbaONJbbbZMgK:lJbbb9p9DTmbaK:Oh8Axekcjjjj94h8Aka8AcqtaYVhYdndnaicwfIdbaONJbbbZMgK:lJbbb9p9DTmbaK:Oh8Axekcjjjj94h8AkaeaYa8AVBdbaicxfhiaeclfheamcufgmmbkazcFeasz:tjjjbhEcbh3cbh5indnaEaxa5cdtfydbgYcm4aY7c:v;t;h;Ev2gics4ai7aAGgmcdtfg8AydbgecuSmbaeaYSmbcehiinaEamaifaAGgmcdtfg8AydbgecuSmeaicefhiaeaY9hmbkka8AaYBdba3aecuSfh3a5cefg5ad9hmbxdkkazcFeasz:tjjjb8Acbh3kdnaQ:ZgKaH:taD:YgOaC:Y:tg8ENaX:Zg8Fa3:Zga:tNa8FaH:taOaP:Y:tghNaaaK:tNMggJbbbb9BmbaKa8F:taha8EaaaH:tNNNag:vaOMhOkaPaDa3ar0giEhPaXa3aiEhXdna3arSmbaDaCaiEgCaP9Rcd9imbdndnaLcl0mbdnaOJbbbZMgO:lJbbb9p9DTmbaO:Ohexdkcjjjj94hexekaPaCfcd9Theka3aQaiEhQaLcefgLcs9hmekkdndnaXmbcihicbhDxekcbhiawakcbyd1:H:cjbHjjjjbbg5BdKawclBd2aPcuf:YhKdndnadTmbaqhiaxheadhmindndnaiIdbaKNJbbbZMgO:lJbbb9p9DTmbaO:OhYxekcjjjj94hYkaYcCthYdndnaiclfIdbaKNJbbbZMgO:lJbbb9p9DTmbaO:Oh8Axekcjjjj94h8Aka8AcqtaYVhYdndnaicwfIdbaKNJbbbZMgO:lJbbb9p9DTmbaO:Oh8Axekcjjjj94h8AkaeaYa8AVBdbaicxfhiaeclfheamcufgmmbkazcFeasz:tjjjbhEcbhDcbh3indndndnaEaxa3cdtgCfydbgYcm4aY7c:v;t;h;Ev2gics4ai7aAGgmcdtfg8AydbgecuSmbcehiinaxaecdtgefydbaYSmdamaifheaicefhiaEaeaAGgmcdtfg8Aydbgecu9hmbkka8Aa3BdbaDhiaDcefhDxeka5aefydbhika5aCfaiBdba3cefg3ad9hmbkcuaDc32giaDc;j:KM;jb0EhexekazcFeasz:tjjjb8AcbhDcbhekawaecbyd1:H:cjbHjjjjbbgeBd3awcvBd2aecbaiz:tjjjbh8Aavcd4hxdnadTmbdnalTmbaxcdthEa5hYaqhealhmadhAina8AaYydbc32fgiaeIdbaiIdbMUdbaiaeclfIdbaiIdlMUdlaiaecwfIdbaiIdwMUdwaiamIdbaiIdxMUdxaiamclfIdbaiIdzMUdzaiamcwfIdbaiIdCMUdCaiaiIdKJbbjZMUdKaYclfhYaecxfheamaEfhmaAcufgAmbxdkka5hmaqheadhYina8Aamydbc32fgiaeIdbaiIdbMUdbaiaeclfIdbaiIdlMUdlaiaecwfIdbaiIdwMUdwaiaiIdxJbbbbMUdxaiaiIdzJbbbbMUdzaiaiIdCJbbbbMUdCaiaiIdKJbbjZMUdKamclfhmaecxfheaYcufgYmbkkdnaDTmba8AhiaDheinaiaiIdbJbbbbJbbjZaicKfIdbgO:vaOJbbbb9BEgONUdbaiclfgmaOamIdbNUdbaicwfgmaOamIdbNUdbaicxfgmaOamIdbNUdbaiczfgmaOamIdbNUdbaicCfgmaOamIdbNUdbaic3fhiaecufgembkkcbhYawcuaDcdtgCaDcFFFFi0Egicbyd1:H:cjbHjjjjbbgeBdaawcoBd2awaicbyd1:H:cjbHjjjjbbgEBd8KaecFeaCz:tjjjbh3dnadTmbaoJbbjZJbbjZaK:vaPceSENgOaONhKaxcdthxalheinaKaec;8:G:cjbalEgmIdwa8Aa5ydbgAc32fgiIdC:tgOaONamIdbaiIdx:tgOaONamIdlaiIdz:tgOaONMMNaqcwfIdbaiIdw:tgOaONaqIdbaiIdb:tgOaONaqclfIdbaiIdl:tgOaONMMMhOdndna3aAcdtgifgmydbcuSmbaEaifIdbaO9ETmekamaYBdbaEaifaOUdbka5clfh5aqcxfhqaeaxfheadaYcefgY9hmbkkaba3aCzMjjjb8Acrhikaicdthiawcxfc98fheinaeaifydbcbyd:m:H:cjbH:bjjjbbaic98fgimbkkawc;Wbf8KjjjjbaDk:Pdidui99ducbhi8Jjjjjbca9Rglcbyd1:G:cjbBdKalcb8Pdj:G:cjb83izalcbydN:G:cjbBdwalcb8Pd:m:G:cjb83ibdndnaembJbbjFhvJbbjFhoJbbjFhrxekadcd4cdthwincbhdinalczfadfgDabadfIdbgvaDIdbgoaoav9EEUdbaladfgDavaDIdbgoaoav9DEUdbadclfgdcx9hmbkabawfhbaicefgiae9hmbkalIdwalIdK:thralIdlalIdC:thoalIdbalIdz:thvkJbbbbavavJbbbb9DEgvaoaoav9DEgvararav9DEk9DeeuabcFeaicdtz:tjjjbhlcbhbdnadTmbindnalaeydbcdtfgiydbcu9hmbaiabBdbabcefhbkaeclfheadcufgdmbkkabk;Bidqui998Jjjjjbc;Wb9Rgl8Kjjjjbalcxfcbc;Kbz:tjjjb8Aadcd4adfhvcehoinaogrcethoarav6mbkalcuarcdtgoarcFFFFi0Ecbyd1:H:cjbHjjjjbbgvBdxavcFeaoz:tjjjbhwdnadTmbaicd4hDarcufhqcbhkindndnawcbaeakaD2cdtfgrydlgiaicjjjj94SEgocH4ao7c:F:b:DD2cbarydbgxaxcjjjj94SEgocH4ao7c;D;O:B8J27cbarydwgmamcjjjj94SEgrcH4ar7c:3F;N8N27aqGgvcdtfgrydbgocuSmbam::hPai::hsax::hzcehiinaihrdnaeaoaD2cdtfgiIdbaz9CmbaiIdlas9CmbaiIdwaP9BmikarcefhiawavarfaqGgvcdtfgrydbgocu9hmbkkarakBdbakhokabakcdtfaoBdbakcefgkad9hmbkkalydxcbyd:m:H:cjbH:bjjjbbalc;Wbf8Kjjjjbk9teiucbcbyd:q:H:cjbgeabcifc98GfgbBd:q:H:cjbdndnabZbcztgd9nmbcuhiabad9RcFFifcz4nbcuSmekaehikaik;LeeeudndnaeabVciGTmbabhixekdndnadcz9pmbabhixekabhiinaiaeydbBdbaiclfaeclfydbBdbaicwfaecwfydbBdbaicxfaecxfydbBdbaeczfheaiczfhiadc9Wfgdcs0mbkkadcl6mbinaiaeydbBdbaeclfheaiclfhiadc98fgdci0mbkkdnadTmbinaiaeRbb86bbaicefhiaecefheadcufgdmbkkabk;aeedudndnabciGTmbabhixekaecFeGc:b:c:ew2hldndnadcz9pmbabhixekabhiinaialBdbaicxfalBdbaicwfalBdbaiclfalBdbaiczfhiadc9Wfgdcs0mbkkadcl6mbinaialBdbaiclfhiadc98fgdci0mbkkdnadTmbinaiae86bbaicefhiadcufgdmbkkabk9teiucbcbyd:q:H:cjbgeabcrfc94GfgbBd:q:H:cjbdndnabZbcztgd9nmbcuhiabad9RcFFifcz4nbcuSmekaehikaikTeeucbabcbyd:q:H:cjbge9Rcifc98GaefgbBd:q:H:cjbdnabZbcztge9nmbabae9RcFFifcz4nb8Akkk:Kedbcj:Gdk1eFFuuFFuuFFuuFFuFFFuFFFuFbbbbbbbbebbbdbbbbbbbebbbebbbdbbbbbbbbbbbeeeeebebbebbebebbbeebbbbbbbbbbbbeeeeeebebbeeebeebbbbebebbbbbbbbbbbbbbbbbbc1:Hdkxebbbdbbb:G:qbb`),{}).then(function(e){(t=e.instance).exports.__wasm_call_ctors()});function r(e){if(!e)throw Error(`Assertion failed`)}function i(e){return new Uint8Array(e.buffer,e.byteOffset,e.byteLength)}function a(e,n,r,a){var o=t.exports.sbrk,s=o(r*4),c=o(r*a*4),l=new Uint8Array(t.exports.memory.buffer);l.set(i(n),c),e(s,c,r,a*4),l=new Uint8Array(t.exports.memory.buffer);var u=new Uint32Array(r);return new Uint8Array(u.buffer).set(l.subarray(s,s+r*4)),o(s-o(0)),u}function o(e,n,r){var a=t.exports.sbrk,o=a(n.length*4),s=a(r*4),c=new Uint8Array(t.exports.memory.buffer),l=i(n);c.set(l,o);var u=e(s,o,n.length,r);c=new Uint8Array(t.exports.memory.buffer);var d=new Uint32Array(r);new Uint8Array(d.buffer).set(c.subarray(s,s+r*4)),a(o-a(0));for(var f=0;f<n.length;++f)n[f]=d[n[f]];return[d,u]}function s(e){for(var t=0,n=0;n<e.length;++n){var r=e[n];t=t<r?r:t}return t}function c(e,n,r,a,o,s,c,l,u){var d=t.exports.sbrk,f=d(4),p=d(r*4),m=d(o*s),h=d(r*4),g=new Uint8Array(t.exports.memory.buffer);g.set(i(a),m),g.set(i(n),h);var _=e(p,h,r,m,o,s,c,l,u,f);g=new Uint8Array(t.exports.memory.buffer);var v=new Uint32Array(_);i(v).set(g.subarray(p,p+_*4));var y=new Float32Array(1);return i(y).set(g.subarray(f,f+4)),d(f-d(0)),[v,y[0]]}function l(e,n,r,a,o,s,c,l,u,d,f,p,m){var h=t.exports.sbrk,g=h(4),_=h(r*4),v=h(o*s),y=h(o*l),b=h(u.length*4),x=h(r*4),S=d?h(o):0,C=new Uint8Array(t.exports.memory.buffer);C.set(i(a),v),C.set(i(c),y),C.set(i(u),b),C.set(i(n),x),d&&C.set(i(d),S);var w=e(_,x,r,v,o,s,y,l,b,u.length,S,f,p,m,g);C=new Uint8Array(t.exports.memory.buffer);var T=new Uint32Array(w);i(T).set(C.subarray(_,_+w*4));var E=new Float32Array(1);return i(E).set(C.subarray(g,g+4)),h(g-h(0)),[T,E[0]]}function u(e,n,r,a,o,s,c,l,u,d,f,p,m){var h=t.exports.sbrk,g=h(4),_=h(o*s),v=h(o*l),y=h(u.length*4),b=h(r*4),x=d?h(o):0,S=new Uint8Array(t.exports.memory.buffer);S.set(i(a),_),S.set(i(c),v),S.set(i(u),y),S.set(i(n),b),d&&S.set(i(d),x);var C=e(b,r,_,o,s,v,l,y,u.length,x,f,p,m,g);S=new Uint8Array(t.exports.memory.buffer),i(n).set(S.subarray(b,b+C*4)),i(a).set(S.subarray(_,_+o*s)),i(c).set(S.subarray(v,v+o*l));var w=new Float32Array(1);return i(w).set(S.subarray(g,g+4)),h(g-h(0)),[C,w[0]]}function d(e,n,r,a){var o=t.exports.sbrk,s=o(r*a);new Uint8Array(t.exports.memory.buffer).set(i(n),s);var c=e(s,r,a);return o(s-o(0)),c}function f(e,n,r,a,o,s,c,l){var u=t.exports.sbrk,d=u(l*4),f=u(r*a),p=o?u(r*s):0,m=new Uint8Array(t.exports.memory.buffer);m.set(i(n),f),o&&m.set(i(o),p);var h=e(d,f,r,a,p,s,c,l);m=new Uint8Array(t.exports.memory.buffer);var g=new Uint32Array(h);return i(g).set(m.subarray(d,d+h*4)),u(d-u(0)),g}function p(e,n,r,a,o,s,c,l,u){var d=t.exports.sbrk,f=d(4),p=d(r*4),m=d(o*s),h=d(r*4),g=c?d(o):0,_=new Uint8Array(t.exports.memory.buffer);_.set(i(a),m),_.set(i(n),h),c&&_.set(i(c),g);var v=e(p,h,r,m,o,s,g,l,u,f);_=new Uint8Array(t.exports.memory.buffer);var y=new Uint32Array(v);i(y).set(_.subarray(p,p+v*4));var b=new Float32Array(1);return i(b).set(_.subarray(f,f+4)),d(f-d(0)),[y,b[0]]}function m(e,n,r,a,o,s,c){var l=t.exports.sbrk,u=l(r*4),d=l(o*s),f=l(r*4),p=new Uint8Array(t.exports.memory.buffer);p.set(i(a),d),p.set(i(n),f);var m=e(u,f,r,d,o,s,c);p=new Uint8Array(t.exports.memory.buffer);var h=new Uint32Array(m);return i(h).set(p.subarray(u,u+m*4)),l(u-l(0)),h}var h={LockBorder:1,Sparse:2,ErrorAbsolute:4,Prune:8,Regularize:16,Permissive:32,RegularizeLight:64,_InternalDebug:1<<30};return{ready:n,supported:!0,compactMesh:function(e){r(e instanceof Uint32Array||e instanceof Int32Array||e instanceof Uint16Array||e instanceof Int16Array),r(e.length%3==0);var n=e.BYTES_PER_ELEMENT==4?e:new Uint32Array(e),i=o(t.exports.meshopt_optimizeVertexFetchRemap,n,s(e)+1);if(e!==n)for(var a=0;a<n.length;++a)e[a]=n[a];return i},generatePositionRemap:function(e,n){return r(e instanceof Float32Array),r(e.length%n==0),r(n>=3),a(t.exports.meshopt_generatePositionRemap,e,e.length/n,n)},simplify:function(e,n,i,a,o,s){r(e instanceof Uint32Array||e instanceof Int32Array||e instanceof Uint16Array||e instanceof Int16Array),r(e.length%3==0),r(n instanceof Float32Array),r(n.length%i==0),r(i>=3),r(a>=0&&a<=e.length),r(a%3==0),r(o>=0);for(var l=0,u=0;u<(s?s.length:0);++u)r(s[u]in h),l|=h[s[u]];var d=e.BYTES_PER_ELEMENT==4?e:new Uint32Array(e),f=c(t.exports.meshopt_simplify,d,e.length,n,n.length/i,i*4,a,o,l);return f[0]=e instanceof Uint32Array?f[0]:new e.constructor(f[0]),f},simplifyWithAttributes:function(e,n,i,a,o,s,c,u,d,f){r(e instanceof Uint32Array||e instanceof Int32Array||e instanceof Uint16Array||e instanceof Int16Array),r(e.length%3==0),r(n instanceof Float32Array),r(n.length%i==0),r(i>=3),r(a instanceof Float32Array),r(a.length==o*(n.length/i)),r(o>=0),r(c==null||c instanceof Uint8Array),r(c==null||c.length==n.length/i),r(u>=0&&u<=e.length),r(u%3==0),r(d>=0),r(Array.isArray(s)),r(o>=s.length),r(s.length<=32);for(var p=0;p<s.length;++p)r(s[p]>=0);for(var m=0,p=0;p<(f?f.length:0);++p)r(f[p]in h),m|=h[f[p]];var g=e.BYTES_PER_ELEMENT==4?e:new Uint32Array(e),_=l(t.exports.meshopt_simplifyWithAttributes,g,e.length,n,n.length/i,i*4,a,o*4,new Float32Array(s),c,u,d,m);return _[0]=e instanceof Uint32Array?_[0]:new e.constructor(_[0]),_},simplifyWithUpdate:function(e,n,i,a,o,s,c,l,d,f){r(e instanceof Uint32Array||e instanceof Int32Array||e instanceof Uint16Array||e instanceof Int16Array),r(e.length%3==0),r(n instanceof Float32Array),r(n.length%i==0),r(i>=3),r(a instanceof Float32Array),r(a.length==o*(n.length/i)),r(o>=0),r(c==null||c instanceof Uint8Array),r(c==null||c.length==n.length/i),r(l>=0&&l<=e.length),r(l%3==0),r(d>=0),r(Array.isArray(s)),r(o>=s.length),r(s.length<=32);for(var p=0;p<s.length;++p)r(s[p]>=0);for(var m=0,p=0;p<(f?f.length:0);++p)r(f[p]in h),m|=h[f[p]];var g=e.BYTES_PER_ELEMENT==4?e:new Uint32Array(e),_=u(t.exports.meshopt_simplifyWithUpdate,g,e.length,n,n.length/i,i*4,a,o*4,new Float32Array(s),c,l,d,m);if(e!==g)for(var p=0;p<_[0];++p)e[p]=g[p];return _},getScale:function(e,n){return r(e instanceof Float32Array),r(e.length%n==0),r(n>=3),d(t.exports.meshopt_simplifyScale,e,e.length/n,n*4)},simplifyPoints:function(e,n,i,a,o,s){return r(e instanceof Float32Array),r(e.length%n==0),r(n>=3),r(i>=0&&i<=e.length/n),a?(r(a instanceof Float32Array),r(a.length%o==0),r(o>=3),r(e.length/n==a.length/o),f(t.exports.meshopt_simplifyPoints,e,e.length/n,n*4,a,o*4,s||0,i)):f(t.exports.meshopt_simplifyPoints,e,e.length/n,n*4,void 0,0,0,i)},simplifySloppy:function(e,n,i,a,o,s){r(e instanceof Uint32Array||e instanceof Int32Array||e instanceof Uint16Array||e instanceof Int16Array),r(e.length%3==0),r(n instanceof Float32Array),r(n.length%i==0),r(i>=3),r(a==null||a instanceof Uint8Array),r(a==null||a.length==n.length/i),r(o>=0&&o<=e.length),r(o%3==0),r(s>=0);var c=e.BYTES_PER_ELEMENT==4?e:new Uint32Array(e),l=p(t.exports.meshopt_simplifySloppy,c,e.length,n,n.length/i,i*4,a,o,s);return l[0]=e instanceof Uint32Array?l[0]:new e.constructor(l[0]),l},simplifyPrune:function(e,n,i,a){r(e instanceof Uint32Array||e instanceof Int32Array||e instanceof Uint16Array||e instanceof Int16Array),r(e.length%3==0),r(n instanceof Float32Array),r(n.length%i==0),r(i>=3),r(a>=0);var o=e.BYTES_PER_ELEMENT==4?e:new Uint32Array(e),s=m(t.exports.meshopt_simplifyPrune,o,e.length,n,n.length/i,i*4,a);return s=e instanceof Uint32Array?s:new e.constructor(s)}}})(),__=class{fixed;uniforms={uLampP:{value:Array.from({length:16},()=>new xe)},uLampC:{value:Array.from({length:16},()=>new R)},uLampN:{value:0},uLampOwn:{value:0},uBodies:{value:Array.from({length:8},()=>new D)},uBodiesAt:{value:Array.from({length:8},()=>new xe)},uBodiesN:{value:0}};view=new ve;near=Array.from({length:17},()=>({l:null,own:0,d:0}));constructor(e){this.fixed=e}set(e,t,n){let r=e.position;e.updateMatrixWorld();let[i,a]=this.view.setFromProjectionMatrix(new D().multiplyMatrices(e.projectionMatrix,e.matrixWorldInverse)).planes,{uLampP:o,uLampC:s,uLampN:c,uLampOwn:l,uBodies:u,uBodiesAt:d,uBodiesN:f}=this.uniforms,p=this.near,m=0;for(let e of[this.fixed,t])for(let n of e){let i=n.at.x-r.x,a=n.at.y-r.y,o=n.at.z-r.z,s=i*i+a*a+o*o;if(n.lit<=.002||m===p.length&&s>=p[m-1].d)continue;let c=m<p.length?m++:m-1,l=p[c];for(;c>0&&p[c-1].d>s;c--)p[c]=p[c-1];l.l=n,l.own=+(e===t),l.d=s,p[c]=l}for(let e=0;e<m;e++)p[e].d=Math.sqrt(p[e].d);let h=m>16?p[16].d:1/0,g=p.slice(0,Math.min(m,16)).filter(({l:e})=>i.distanceToPoint(e.at)>-e.reach&&a.distanceToPoint(e.at)>-e.reach);g.sort((e,t)=>t.own-e.own),g.forEach(({l:e,d:t},n)=>{let r=h===1/0?1:Math.min(1,(h-t)/(h*.25));o.value[n].set(e.at.x,e.at.y,e.at.z,e.reach),s.value[n].set(e.color.r,e.color.g,e.color.b).multiplyScalar(e.lit*r)}),c.value=g.length,l.value=g.filter(e=>e.own).length,f.value=Math.min(n.length,8);for(let e=0;e<f.value;e++){let t=n[e].elements;u.value[e].copy(n[e]).invert(),d.value[e].set(t[12],t[13],t[14],n[e].getMaxScaleOnAxis())}}dark(){this.uniforms.uLampN.value=this.uniforms.uLampOwn.value=this.uniforms.uBodiesN.value=0}},v_=`
uniform vec4 uLampP[16];
uniform vec3 uLampC[16];
uniform int uLampN;
uniform int uLampOwn;
uniform mat4 uBodies[8];
uniform vec4 uBodiesAt[8];
uniform int uBodiesN;
/** What the bodies let through to p: x of the sun, in long shadows softer the further they fall; y of the sky. */
vec2 bodyShade(vec3 p, vec3 l) {
  vec2 vis = vec2(1.0);
  for (int i = 0; i < 8; i++) {
    if (i >= uBodiesN) break;
    // Its shade on p is nothing twice its length to the side of the way to the sun, and of the way up.
    vec3 c = uBodiesAt[i].xyz - p;
    float along = dot(c, l), wide = 4.0 * uBodiesAt[i].w * uBodiesAt[i].w;
    if ((along < -uBodiesAt[i].w || dot(c, c) - along * along > wide) && (c.y < -uBodiesAt[i].w || dot(c.xz, c.xz) > wide)) continue;
    vec3 o = (uBodies[i] * vec4(p, 1.0)).xyz;
    if (dot(o, o) < 1.4) continue;
    mat3 m = mat3(uBodies[i]);
    vec3 d = m * l;
    float t = -dot(o, d) / dot(d, d);
    if (t > 0.0) {
      float w = min(0.06 + t * 0.03, 0.7);
      vis.x *= 1.0 - (1.0 - smoothstep(1.0 - w, 1.0 + w, length(o + d * t))) * (1.0 - 0.4 * w);
    }
    d = m[1];
    t = -dot(o, d) / dot(d, d);
    if (t > 0.0) vis.y *= 1.0 - 0.75 * (1.0 - smoothstep(0.1, 2.0, length(o + d * t))) / (1.0 + 0.25 * t * t);
  }
  return vis;
}
/** Light at p from the first \`many\` lamps, and their highlight for a surface of the given gloss (Blinn exponent; 0: none). */
vec3 lampLight(vec3 p, vec3 n, vec3 v, float gloss, int many, out vec3 spec) {
  vec3 d = vec3(0.0);
  spec = vec3(0.0);
  for (int i = 0; i < 16; i++) {
    if (i >= many) break;
    vec3 l = uLampP[i].xyz - p;
    float r2 = dot(l, l);
    float reach = uLampP[i].w;
    if (r2 > reach * reach) continue;
    float r = sqrt(r2);
    l /= max(r, 1e-4);
    vec3 c = uLampC[i] * (1.0 - smoothstep(reach * 0.4, reach, r)) / (r2 + 0.3);
    d += c * max(dot(n, l), 0.0);
    if (gloss > 0.0) spec += c * pow(max(dot(n, normalize(l + v)), 0.0), gloss) * (gloss + 8.0) * 0.04 * step(0.0, dot(n, l));
  }
  return d;
}
`,y_={wall:{plates:!0},hollow:{plates:!0,fill:2.6},paving:{wet:!0},iron:{metal:1,fill:2.6},rod:{metal:1},leaf:{metal:1,worn:`LEAF`},slit:{glow:[6,3,1]},rope:{worn:`ROPE`},net:{worn:`NET`},weed:{worn:`WEED`},shard:{glass:!0}},b_=new k(75,40,13),x_=4,S_=new k(5.2,2.9,1.05),C_=`
uniform sampler2D uGrain;
const mat2 ASKEW = mat2(0.8, 0.6, -0.6, 0.8);
/** The grain at two scales, turned against each other so the tile never shows: colour detail, slope. */
vec3 grainAt(vec2 p, vec2 px, vec2 py) {
  vec3 a = textureGrad(uGrain, p / 2.4, px / 2.4, py / 2.4).rgb - 0.5;
  vec3 b = textureGrad(uGrain, ASKEW * p / 11.0, ASKEW * px / 11.0, ASKEW * py / 11.0).rgb - 0.5;
  b.yz = vec2(b.y * 0.8 + b.z * 0.6, -b.y * 0.6 + b.z * 0.8);
  return a + b * 0.8;
}
float line(float d, float w) { float f = fwidth(d) * 0.75 + 1e-4; return (1.0 - smoothstep(w, w + f, abs(d))) * min(1.0, w * 2.0 / f); }
/** Iron: its colour is its shine. */
void iron(vec3 alb, out vec3 f0, out vec3 diffuse) { f0 = mix(vec3(0.03), alb * 1.6, 0.6); diffuse = alb * 0.45; }
`,w_=`
${ne}
${h}
${v_}
#ifdef WET
${l}
#endif
${C_}
uniform sampler2D uLm0, uLm1, uColour;
uniform float uRange;
uniform float uRisen;
uniform vec2 uTraced;   // 1 under the sun the bake was made by; the sky's light as a share of the bake's
uniform vec3 uBakeSun;
uniform float uPosts;   // how much of the lamps' own light is left
uniform vec3 uEmit;
uniform vec3 uFill;
uniform vec3 uAbsorb;
uniform sampler2D uTracks;  // how far to the nearest worn way, 0 to 3 m: along the bay, then 0 to 64 m out
uniform vec2 uSpan;
uniform float uLeak;
uniform float uWay;        // where along the bay the one worn way goes up
#ifdef WORN
varying vec2 vWear;
#endif
float dither(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main() {
  vec3 p = vP;
  if (uReflect > 0.5 && p.y < uPlane - 0.05) discard;
#ifdef WET
  if (uPlane > 0.0) discard;  // a floor is not in its own mirror
#endif
  if (dot(p.yz, uRoof.xy) > -0.5) discard;  // the lens lies on the bay: nothing of it stands up through the glass
  vec4 l = texture(uLm0, vUv);
  if (uRisen > 0.0) l = mix(l, texture(uLm1, vUv), uRisen);  // most of the time the ring is down
  l *= l * uRange;
  // The lamps are in the sky's share. Their light is far redder than the sky's, so it can be told apart and taken down.
  l.rgb = max(l.rgb - (1.0 - uPosts) * clamp((0.72 * l.r - l.b) / 0.55, 0.0, l.r) * vec3(1.0, 0.53, 0.17), 0.0);
  vec4 a = texture(uColour, vUv);
  vec3 alb = a.rgb;
  float rough = a.a;
  vec3 n0 = normalize(vN);
  if (!gl_FrontFacing) n0 = -n0;
  vec3 v = -eyeTo();

  // The bay's own directions: along the arc, up, and out to sea.
  vec2 rel = p.xz - vec2(930.0, -1150.0);
  float ang = atan(rel.x, rel.y);
  vec3 along = vec3(cos(ang), 0.0, -sin(ang)), out_ = vec3(-sin(ang), 0.0, -cos(ang));
  vec3 q = vec3(ang * 1000.0, 1000.0 - length(rel), p.y);
  vec3 k = pow(vec3(abs(dot(n0, along)), abs(dot(n0, out_)), abs(n0.y)), vec3(6.0));
  k /= k.x + k.y + k.z;
  // Only the sides that show, and none where a pixel covers more than the grain does.
  vec3 qx = dFdx(q), qy = dFdy(q), gu = vec3(0.0), gv = vec3(0.0), gy = vec3(0.0);
  if (min(length(qx), length(qy)) < 0.5) {
    if (k.x > 0.08) gu = grainAt(q.yz, qx.yz, qy.yz);
    if (k.y > 0.08) gv = grainAt(q.xz, qx.xz, qy.xz);
    if (k.z > 0.08) gy = grainAt(q.xy, qx.xy, qy.xy);
  }
  float g = gu.x * k.x + gv.x * k.y + gy.x * k.z;
  vec3 bump = (out_ * gu.y + vec3(0, 1, 0) * gu.z) * k.x + (along * gv.y + vec3(0, 1, 0) * gv.z) * k.y + (along * gy.y + out_ * gy.z) * k.z;
#ifdef METAL
  bump *= 0.4;
  g *= 0.5;
#endif
#ifdef ROPE
  {
    // three strands laid round each other: the twist follows the line's own length and the way its surface turns
    float run = vWear.x * 64.0;
    vec3 px = dFdx(p), py = dFdy(p);
    vec3 along = normalize((cross(py, n0) * dFdx(run) + cross(n0, px) * dFdy(run)) * sign(dot(cross(px, py), n0)) + 1e-6);
    vec3 side = normalize(cross(along, vec3(0.0, 1.0, 0.0)) + 1e-5);
    float turn = atan(n0.y, dot(n0, side)) * 3.0 + run * 24.0, near = 1.0 - smoothstep(0.03, 0.12, fwidth(run));
    alb *= mix(1.0, 0.55 + 0.75 * smoothstep(-1.0, 0.4, sin(turn)), near);
    bump = bump * 0.4 + along * cos(turn) * 0.6 * near;
  }
#endif
#ifdef NET
  {
    // knotted in diamonds a hand and a half across; far off, a thin cloth
    vec2 w = vWear * 16.0, m = vec2(w.x + w.y, w.x - w.y) / 0.36, f = fwidth(m);
    vec2 e = abs(fract(m) - 0.5), l = 1.0 - smoothstep(vec2(0.05), 0.05 + f, 0.5 - e);
    float knot = 1.0 - smoothstep(0.1, 0.14 + max(f.x, f.y), length(0.5 - e));
    float solid = mix(max(max(l.x, l.y), knot), 0.3, smoothstep(0.25, 0.8, max(f.x, f.y)));
    if (solid < 0.15 + 0.7 * dither(gl_FragCoord.xy)) discard;
    alb *= 0.7 + 0.6 * knot;
  }
#endif
#ifdef WEED
  {
    // strands as wide as two fingers, each its own length, rust-red where they dry and near black in the water
    float s = q.x / 0.05 + 0.7 * sin(q.z * 4.0 + q.x * 1.3) + 0.3 * sin(q.z * 11.0 + q.x * 7.0), id = floor(s);
    float h = fract(sin(id * 12.9898) * 43758.5453), len = 0.75 * h * h + 0.5 * texture(uGrain, vec2(q.x * 0.013, 0.4)).r;
    float down = 1.12 - q.z, w = 0.46 * (1.0 - smoothstep(0.55, 1.0, down / (0.25 + len * 1.2)));
    float far = smoothstep(0.4, 1.5, fwidth(s));
    if (mix(step(abs(fract(s) - 0.5), w), step(dither(gl_FragCoord.xy), w * 1.6), far) < 0.5) discard;
    alb = mix(vec3(0.042, 0.021, 0.011), vec3(0.014, 0.016, 0.009), clamp(down * 0.9, 0.0, 1.0)) * (0.6 + 0.8 * h);
    rough = 0.3;
    bump = along * (fract(s) - 0.5) * 1.6;
  }
#endif
#ifdef LEAF
  {
    // rust weeps down the plate in threads and tongues; where stilts have pushed, bare bright metal
    float thread = texture(uGrain, vec2(q.x * 0.17, q.z * 0.012)).r + 0.7 * texture(uGrain, vec2(q.x * 0.043 + 0.2, q.z * 0.02 + 0.6)).r;
    // but only here and there: threads all over would read as the grain of wood
    float patchy = texture(uGrain, vec2(q.x * 0.11 + 0.3, q.z * 0.09)).r + 0.5 * texture(uGrain, vec2(q.x * 0.31, q.z * 0.27 + 0.4)).r;
    thread = mix(patchy * 1.13, thread, 0.15 + 0.85 * smoothstep(0.72, 0.95, patchy));
    float weep = smoothstep(0.72, 1.0, thread);
    alb = mix(alb * 0.5, vec3(0.05, 0.024, 0.012), 0.75 * weep);
    alb = mix(alb, vec3(0.012, 0.011, 0.01), 0.6 * (1.0 - smoothstep(0.45, 0.62, thread)));
    alb = mix(alb, vec3(0.2, 0.18, 0.15), step(40.0, q.z) * 0.6 * smoothstep(-0.35, 0.4, g));  // high up, a century of salt wind has dulled it pale
    alb = mix(alb, vec3(0.3, 0.24, 0.18), smoothstep(0.35, 1.0, vWear.y + g * 0.5));
    rough = mix(mix(rough, 0.75, weep), 0.2, smoothstep(0.3, 0.9, vWear.y));
  }
#endif
#ifdef PLATES
  float s = mix(q.x, q.y, step(k.y, k.x));
  float row = floor(q.z / 5.0);
  float across = s + (mod(row, 2.0) < 0.5 ? 4.5 : 0.0);
  float dz = q.z - 5.0 * floor(q.z / 5.0 + 0.5);
  float dx = across - 9.0 * floor(across / 9.0 + 0.5);
  float wall = 1.0 - k.z;
  float seam = max(line(dz, 0.035), line(dx, 0.03)) * wall;
  // Wet runs from every joint, strongest just under it, gone in three metres.
  float below = 5.0 * (row + 1.0) - q.z;
  float thread = texture(uGrain, vec2(s * 0.11, q.z * 0.004 + row * 0.37)).r + 0.6 * texture(uGrain, vec2(s * 0.031 + 0.3, row * 0.21)).r;
  float run = smoothstep(0.82, 1.05, thread) * exp(-below / 1.7) * wall;
  alb *= (1.0 - 0.55 * run) * (1.0 - 0.75 * seam);
  rough = mix(rough, 0.35, run * 0.7);
  alb *= 1.0 + 0.35 * line(dz + 0.07, 0.03) * wall;  // the joint's lower lip catches the light
  {
    // a pipe's joint split a century ago: black where it still runs, rust beside it, pale crust at its edges
    float down = clamp((8.0 - q.z) / 5.8, 0.0, 1.0);
    if (abs(q.x - uLeak) < 7.0 && q.y > -3.5 && q.y < 3.5 && q.z < 8.2) {
      float wob = textureLod(uGrain, vec2(q.x * 0.03, q.z * 0.05), 0.0).r - 0.5;
      float x = (q.x - uLeak + (wob * 3.0 + 0.7) * down) / mix(0.6, 2.7, down * (1.7 - 0.7 * down));
      float drip = textureLod(uGrain, vec2(q.x * 0.35, q.z * 0.02), 0.5).r + 0.6 * textureLod(uGrain, vec2(q.x * 0.09 + 0.7, q.z * 0.03), 0.0).r - 0.8, a = abs(x) + drip * 1.7;
      alb = mix(alb, vec3(0.33, 0.3, 0.24) * (0.8 + g), 0.5 * (1.0 - smoothstep(0.95, 1.25, a)));
      alb = mix(alb, alb * vec3(0.5, 0.29, 0.16) + vec3(0.01, 0.004, 0.001), 0.88 * (1.0 - smoothstep(0.7, 0.92, a)));
      float run = (1.0 - smoothstep(0.16, 0.34, a));
      alb = mix(alb, vec3(0.025, 0.021, 0.015), 0.9 * run);
      rough = mix(rough, 0.22, run);
    }
  }
  if (q.z < 1.6 && q.y > 10.0) {
    // weed and slime on whatever the tide covers, its upper edge ragged
    float ragged = textureLod(uGrain, vec2(q.x * 0.05, 0.3), 1.0).r + 0.5 * textureLod(uGrain, vec2(q.x * 0.31, 0.7), 2.0).r;
    float slime = (1.0 - smoothstep(-0.1, 0.35, q.z - 0.1 - ragged * 0.9));
    alb = mix(alb, vec3(0.03, 0.028, 0.011) * (0.8 + g * 1.5), 0.85 * slime);
    rough = mix(rough, 0.28, slime);
  }
#endif
#if !defined(METAL) && !defined(WORN) && !defined(GLASS)
  {
    // The one way that leads up: stone worn pale and smooth down its middle, by whatever went up it for so long.
    float off = abs(q.x - uWay + 0.5 * sin(q.z * 0.11) + g), w = 1.0 - smoothstep(0.7, 2.6, off);
    w *= 0.72 + 0.9 * textureLod(uGrain, vec2(q.x * 0.05, q.z * 0.013 + q.y * 0.017), 0.0).r - 0.45;
    w = clamp(w, 0.0, 1.0) * (1.0 - smoothstep(60.0, 90.0, q.y)) * step(1.2, q.z);
    alb = mix(alb, max(alb * 1.6, vec3(0.62, 0.57, 0.48)), 0.85 * w);
    rough = mix(rough, 0.32, w);
  }
#endif
  alb *= max(1.0 + g * 1.5, 0.1);
  vec3 n = normalize(n0 + bump * 0.9);

  // The sun's traced light, turned to the grain it rakes; under another sun, the live one with the ring's shadow.
  float d0 = dot(n0, uSunDir);
  float relief = d0 > 0.03 ? clamp(dot(n, uSunDir) / d0, 0.0, 2.0) : 1.0;
  vec3 sun = l.a * uBakeSun * mix(1.0, relief, 0.8);
  if (uTraced.x < 0.5) sun = uSunCol * max(dot(n, uSunDir), 0.0) * shadowVis(p + n0 * 2.0);
  // The bright sea lights undersides and hollows too, which the bake leaves out.
  vec3 sky = (l.rgb + uFill * (0.6 - 0.4 * n0.y)) * uTraced.y;
  sky = sky * underBody(p, n0) + lampOn(p, n);
  float drowned = exp(-(uAbsorb.g * 4.0 + 0.8) * max(-p.y, 0.0));
  sky *= drowned;
  sun *= drowned;
  // Those who live here: their shade, and the light they carry. It reaches no higher than the ledges, and is lost far off.
  float away = distance(p, cameraPosition);
  if (p.y < 28.0 && uReflect < 0.5 && away < 260.0) {
    if (away < 90.0) {
      vec2 through = bodyShade(p, uSunDir);
      sun *= through.x;
      sky *= through.y;
    }
    vec3 none;
    sky += lampLight(p, n, v, 0.0, uLampOwn, none);
  }

  float c = clamp(dot(n, v), 0.0, 1.0);
#ifdef METAL
  vec3 f0, diffuse;
  iron(alb, f0, diffuse);
#else
  vec3 f0 = vec3(0.026), diffuse = alb;
#endif
  vec3 F = f0 + (1.0 - f0) * pow(1.0 - c, 5.0) * (1.0 - 0.5 * rough);
  float m2 = max(rough * rough, 0.01);
  m2 *= m2;
  float nh = max(dot(n, normalize(v + uSunDir)), 0.0), dn = nh * nh * (m2 - 1.0) + 1.0;
  vec3 glint = sun * F * m2 / (dn * dn) / (4.0 * mix(0.25, 1.0, c)) * step(0.0, d0);
  vec3 r = reflect(-v, n);
  vec3 sheen = panoAt(vec3(r.x, abs(r.y), r.z), 3.0 + rough * 4.0) * F * clamp(dot(sky, vec3(1.1)), 0.0, 1.0) * (1.0 - 0.92 * roofCover(p, r));
#ifdef METAL
  sheen += sky * 0.8 * f0;
#endif
#ifdef GLASS
  // Near black, giving back the sky; light from behind comes through green only along the broken edges.
  diffuse = vec3(0.0008, 0.004, 0.003) + vec3(0.003, 0.034, 0.024) * smoothstep(0.55, 0.95, k.x + 0.5 * k.z) * (0.7 + g);
  diffuse += vec3(0.045, 0.041, 0.033) * smoothstep(-0.5, 0.6, g) * (0.6 + 0.4 * n0.y);  // salt dried on it in the boat
  r = reflect(-v, normalize(n0 + bump * 0.05));
  sheen = panoAt(vec3(r.x, abs(r.y), r.z), 2.5) * (0.05 + 0.95 * pow(1.0 - clamp(dot(n0, v), 0.0, 1.0), 5.0)) * (1.0 - 0.8 * roofCover(p, r));
  glint *= 0.3;
#endif
#ifdef WET
  float held = 0.0;
  if (n0.y > 0.8 && q.z < 3.2) {
    // Three stilts, always set down in the same three lines: grooves worn smooth, that hold the rain.
    vec2 at = vec2((q.x - uSpan.x) / (uSpan.y - uSpan.x), q.y / 64.0);
    float d = textureLod(uTracks, at, 0.0).r * 3.0 + g * 0.1;
    float wear = 0.65 + 0.7 * textureGrad(uGrain, q.xy / 9.0, qx.xy / 9.0, qy.xy / 9.0).r, soft = 0.07 + max(length(qx), length(qy)) * 0.5;
    held = max(1.0 - smoothstep(0.09, 0.09 + soft, d), 1.0 - smoothstep(0.08, 0.08 + soft, abs(d - 0.8))) * clamp(wear, 0.0, 1.0);
    float used = 1.0 - smoothstep(0.7, 1.9, d);
    float lip = 1.0 - smoothstep(0.0, 0.06 + soft, min(abs(d - 0.2), min(abs(d - 0.68), abs(d - 0.94))));
    diffuse *= (1.0 + 0.9 * used + 1.6 * lip * wear) * (1.0 - 0.65 * held);
    // What the split pipe has carried over the stones to the edge.
    float seep = 1.0 - smoothstep(0.5, 1.0, abs(q.x - uLeak + 0.7 + g * 4.0) / (2.4 + 0.05 * q.y));
    diffuse = mix(diffuse, vec3(0.085, 0.036, 0.014), 0.65 * seep * step(0.0, q.y) * (1.0 - smoothstep(9.0, 17.0, q.y + g * 6.0)));
  }
#endif
  // A lit room is seen past a door's edge: brightest low down, where people keep their lamps.
  vec3 emit = uEmit * (0.55 + 0.9 * (1.0 - smoothstep(0.0, 3.2, mod(q.z - 2.3, 5.9))));
  vec3 col = diffuse * (sky + sun) + glint + sheen + emit;
#ifdef WET
  if (n0.y > 0.9 && uReflect < 0.5) col = wetFloor(col, p, v, held);
#endif
  gl_FragColor = vec4(airPath(col, p), 1.0);
}
`;function T_(e){let t=[],n=[],r=[],i=[],a=(e,a,o,s)=>{let c=t.length/3,l=.001;for(let u=0;u<=a;u++)for(let d=0;d<=o;d++){let f=u/a,p=d/o,m=s(f,p),h=s(Math.min(f+l,1),p).sub(s(Math.max(f-l,0),p)),g=s(f,Math.min(p+l,1)).sub(s(f,Math.max(p-l,0))),_=h.cross(g).normalize();t.push(m.x,m.y,m.z),n.push(_.x,_.y,_.z),r.push(e),u<a&&d<o&&i.push(c+u*(o+1)+d,c+(u+1)*(o+1)+d,c+u*(o+1)+d+1,c+(u+1)*(o+1)+d,c+(u+1)*(o+1)+d+1,c+u*(o+1)+d+1)}},o=e=>1.18*Math.max(1-Math.abs(e)**2.3,0)**.72+.015,s=(e,t,n)=>new R(e,-t*Math.cos(n),t*Math.sin(n));a(0,e?5:10,e?8:20,(e,t)=>s(-1.35*Math.cos(e*Math.PI),.93*Math.sin(e*Math.PI)+.001,t*2*Math.PI));let c=e=>2.15*Math.max(1-((e+.4)/.75)**2,0)**.6;a(1,e?10:22,e?6:16,(e,t)=>{let n=-Math.cos(e*Math.PI),r=c(n);return s(.75+n*2.5,o(n),-1.15+r+t*(2*Math.PI-2*r))}),a(2,1,e?4:8,(e,t)=>new R(Math.cos(t*2*Math.PI),e,-Math.sin(t*2*Math.PI)));let l=new pe;return l.setAttribute(`position`,new j(t,3)),l.setAttribute(`normal`,new j(n,3)),l.setAttribute(`aKind`,new j(r,1)),l.setIndex(i),l}var E_=`
attribute float aKind;
attribute vec2 aLamp;   // height of the glass over its foot, its radius
attribute float aLit;
uniform float uReflect;
uniform float uPlane;
uniform float uRisen;
varying vec3 vP;
varying vec3 vN;
varying vec3 vMirror;
varying vec2 vUv;
varying float vKind;
varying vec3 vFrom;     // from the glass's middle, in its radii
varying float vLit;
varying float vAlong;   // up the shell
void main() {
  float h = mix(aLamp.x, max(aLamp.x, ${x_.toFixed(1)}), uRisen), r = aLamp.y;
  float lean = radians(mix(40.0, 80.0, uRisen)), c = cos(lean), s = sin(lean);
  mat3 tip = mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0);
  vec3 p = tip * position * r, n = tip * normal;
  if (aKind > 1.5) {
    // From its foot on the stone through the shell, and a little beyond.
    vec3 foot = vec3(-0.25, -h, 0.0), up = tip * vec3(1.55, 0.0, 0.0) * r - foot;
    float len = length(up);
    up /= len;
    vec3 side = vec3(up.y, -up.x, 0.0);
    p = foot + up * position.y * (len + 0.45) + (side * position.x + vec3(0.0, 0.0, position.z)) * 0.042;
    n = side * normal.x + vec3(0.0, 0.0, normal.z);
  }
  mat3 turn = mat3(instanceMatrix);
  vFrom = turn * p / r;
  vKind = aKind;
  vLit = aLit;
  vAlong = position.x;
  vUv = vec2(0.0);
  vec4 w = modelMatrix * instanceMatrix * vec4(p + vec3(0.0, h, 0.0), 1.0);
  vMirror = vP = w.xyz;
  vN = turn * n;
  if (uReflect > 0.5) vP.y = 2.0 * uPlane - vP.y;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`,e1=`
${ne}
${h}
uniform vec3 uFlame;
varying float vKind;
varying vec3 vFrom;
varying float vLit;
varying float vAlong;
void main() {
  if (uReflect > 0.5 && vP.y < uPlane - 0.05) discard;
  // In the mirror the lamp is still drawn upright, so its own directions are those of the eye above the water.
  vec3 n = normalize(vN), v = normalize(cameraPosition - vMirror);
  if (dot(n, v) < 0.0) n = -n;
  vec3 col, flame = uFlame * max(vLit, 0.002);
  if (vKind < 0.5) {
    // Old amber glass, thick at its edges, with one small flame hanging in it. Far off, and in the water, all of it is flame.
    float edge = 1.0 - max(dot(n, v), 0.0), miss = length(cross(vFrom, v));
    vec3 near = flame * (0.028 * mix(1.0, 0.25, edge * edge) * vec3(1.0, 0.7, 0.4) + 0.16 * exp(-miss * miss * 11.0));
    col = mix(near, flame, max(uReflect, smoothstep(60.0, 220.0, length(vMirror - cameraPosition))));
  } else {
    float d2 = max(dot(vFrom, vFrom), 0.3);
    vec3 glow = flame * 0.35 * (max(dot(n, -vFrom) / sqrt(d2), 0.0) + 0.02) / d2;
    float band = vKind < 1.5 ? smoothstep(-0.5, 0.5, sin(vAlong * 7.0 + 0.8 * sin(vAlong * 2.3))) : 0.5;
    col = mix(vec3(0.02, 0.016, 0.013), vec3(0.042, 0.031, 0.022), band) * (glow + uAmb * (0.7 + 0.5 * n.y) + uSunCol * max(dot(n, uSunDir), 0.0));
    col += uSunCol * pow(max(dot(n, normalize(v + uSunDir)), 0.0), 30.0) * 0.08;
  }
  gl_FragColor = vec4(airPath(col, vP), 1.0);
}
`,t1=90,n1=6,r1=6,i1=26;function a1(e,t){t.fill(1);for(let n=Math.floor(e/r1);e-n*r1<28;n--){let r=e-n*r1,i=Math.floor(Math.abs(Math.sin(n*127.1+3.7)*43758.5453)%1*t.length);t[i]=Math.min(t[i],r<i1?Math.max(1-r/1.4,0):(r-i1)/2)}}var o1=.467,s1=.12;function c1(e){let{geometry:t}=e,n=t.getAttribute(`position`),r=new pe,i=Float32Array.from({length:n.count*3},(e,t)=>n.getComponent(Math.floor(t/3),t%3)),[a]=g_.simplify(new Uint32Array(t.index.array),i,3,0,s1/e.getWorldScale(new R).x,[`ErrorAbsolute`,`Prune`]);for(let[e,n]of Object.entries(t.attributes))r.setAttribute(e,n);return r.setIndex(new St(a,1))}async function l1(e,t,n){let r=(t,n=!1,r={})=>u(e+t,{anisotropy:4,srgb:n,...r}).texture,[a,s,c,l,f,p,h]=await Promise.all([new d().setMeshoptDecoder(m).loadAsync(e+`bay.glb`),fetch(e+`harbour.json`).then(e=>e.json()),r(`lm-50.webp`),r(`lm-10.webp`,!1,{late:!0}),r(`albedo.webp`,!0),r(`grain.webp`,!1,{late:!0,blank:128}),r(`tracks.webp`),g_.ready]);p.anisotropy=2,p.wrapS=p.wrapT=mn;let g=s.lamps.map(([e,t,n,r])=>({at:new R(e,t+r,n),color:S_,lit:1,reach:13})),_=new __(g),v=b_.clone(),y={uRisen:{value:0},uPosts:{value:1},uTraced:{value:[1,1]},uBakeSun:{value:new k(...s.sunTint[50])}},b=e=>new ct({side:2,defines:{...e.metal&&{METAL:1},...e.plates&&{PLATES:1},...e.wet&&{WET:1},...e.glass&&{GLASS:1},...e.worn&&{WORN:1,[e.worn]:1}},uniforms:{...t,...y,..._.uniforms,uGrid:{value:1},uInset:{value:0},uRange:{value:s.range},uLm0:{value:c},uLm1:{value:l},uColour:{value:f},uGrain:{value:p},uTracks:{value:h},uSpan:{value:new ut(...s.span)},uLeak:{value:s.leak},uWay:{value:n},uFill:{value:new k(.09,.075,.068).multiplyScalar(e.fill??1)},uEmit:{value:new k(...e.glow??[0,0,0])}},vertexShader:i,fragmentShader:w_}),x=new F().add(a.scene);x.updateMatrixWorld(!0);let S=new F,C=[],w=[],T=[];a.scene.traverse(e=>e instanceof A&&C.push(e));for(let e of C){let t=e.material.name;e.material=b(y_[t]??{}),t===`rod`?S.attach(e):T.push(new A(c1(e),e.material)),(t===`wall`||t===`paving`)&&w.push(e)}let E=C.filter(e=>e.parent!==S);E.forEach((e,t)=>{T[t].layers.set(1),T[t].applyMatrix4(e.matrix),e.parent.add(T[t])});let O=s.lamps,ee=new Float32Array(O.length),te=new ct({side:2,uniforms:{...t,...y,uFlame:{value:v}},vertexShader:E_,fragmentShader:e1}),ne=e=>{let t=T_(e),n=new yt(new Float32Array(O.length*2),2),r=new yt(new Float32Array(O.length),1),i=new L(t.setAttribute(`aLamp`,n).setAttribute(`aLit`,r),te,O.length);return i.frustumCulled=!1,{posts:i,size:n,burns:r,ids:[]}},re=ne(!1),ie=ne(!0),ae=O.map(([e,t,n],r)=>new D().makeRotationY(Math.atan2(e-930,n+1150)+Math.sin(r*12.9)*.4).multiply(new D().makeScale(Math.sin(r*7.7)>.2?-1:1,1,1)).setPosition(e,t,n)),oe=new R(1/0),se=e=>O.flatMap(([t,n,r,i])=>[t,n+i+(Math.max(i,x_)-i)*e,r]),ce=o(t,se(0),.8,v),le=new St(ee,1);return ce.geometry.setAttribute(`lit`,le),x.add(re.posts,ie.posts,ce),w.push(ce),{group:x,rods:S,grain:p,lamps:_,great:w,mirrored(e){for(let t of E)t.visible=!e;for(let{layers:t}of T)e?t.enable(0):t.disable(0)},setRisen(e){let t=y.uRisen.value=Math.min(Math.max(e,0),1),n=se(t);ce.geometry.setAttribute(`position`,new j(n,3)),y.uPosts.value=1-.988*we.smoothstep(t,0,.8),v.copy(b_).multiplyScalar(y.uPosts.value),g.forEach((e,t)=>e.at.y=n[t*3+1])},setTime(e,t=[]){a1(e,ee);for(let e of t)ee[e.id]=e.lit;g.forEach((e,t)=>e.lit=ee[t]*y.uPosts.value),le.needsUpdate=!0},seenFrom(e){if(!(oe.distanceTo(e)<n1)){oe.copy(e),re.ids=[],ie.ids=[],O.forEach(([t,n,r],i)=>(Math.hypot(t-e.x,n-e.y,r-e.z)<t1?re:ie).ids.push(i));for(let{posts:e,size:t,ids:n}of[re,ie])n.forEach((n,r)=>(e.setMatrixAt(r,ae[n]),t.setXY(r,O[n][3],O[n][4]))),e.count=n.length,e.instanceMatrix.needsUpdate=t.needsUpdate=!0}for(let{burns:e,ids:t}of[re,ie])t.forEach((t,n)=>e.setX(n,ee[t])),e.needsUpdate=!0},setHour(e,t){y.uTraced.value=[+!!t,(e.ambient[0]+e.ambient[1]+e.ambient[2])/3/o1],y.uBakeSun.value.setRGB(...e.sun.color).multiplyScalar(s.sunTint[50][0]/e.sun.color[0])}}}function u1(e){let t=[[10,.12],[25,.62],[40,1],[50,1]];if(e<=t[0][0])return t[0][1];for(let n=1;n<t.length;n++){let[r,i]=t[n-1],[a,o]=t[n];if(e<=a)return i+(o-i)*(e-r)/(a-r)}return 1}var d1=[85,135],f1=1420;function p1(e){for(let t=0;nr(t)<ar.to+32;t++){let n=nr(t),r=or(n);if(n>ar.from+.28*(ar.to-ar.from)&&(r===null||r>e))return n-16}return f1}var m1=`
uniform float uReflect;
uniform float uPlane;
uniform vec2 uTurn;      // sine and cosine of the lean
uniform float uFlow;
uniform float uFront;    // metres the first of it has fallen
attribute vec4 aFall;    // x of its middle, width, height up the ring, off the plane
attribute vec4 aOwn;     // when it thins out, strength, how far it widens, drift
varying vec3 vP;
varying vec3 vMirror;
varying vec2 vAt;        // metres across from its middle, seconds since it left the lip
varying vec4 vHow;       // share across, share down, strength, own seed
void main() {
  float down = 1.0 - uv.y;
  float top = aFall.z * uTurn.y + aFall.w * uTurn.x;
  float land = -(aFall.z * uTurn.x - aFall.w * uTurn.y);
  float across = (uv.x - 0.5) * aFall.y * mix(1.0, aOwn.z, down);
  float fallen = top * down;
  // It hangs in the air as rain does: gathering speed for five seconds, then 55 m/s to the sea.
  float t = 5.6 * log(exp(fallen / 308.0) + sqrt(max(exp(fallen / 154.0) - 1.0, 0.0)));
  vec4 w = vec4(aFall.x + across + aOwn.w * down * down, top - fallen, land + 22.0 * down * down, 1.0);
  w = modelMatrix * w;
  vMirror = w.xyz;
  vP = w.xyz;
  if (uReflect > 0.5) vP.y = 2.0 * uPlane - vP.y;
  vAt = vec2(aFall.x + across, t);
  float here = smoothstep(aOwn.x - 0.06, aOwn.x + 0.02, uFlow);
  vHow = vec4(uv.x, down, aOwn.y * pow(uFlow, 1.5) * here * step(fallen, uFront + 40.0) * (1.0 - smoothstep(uFront - 60.0, uFront + 30.0, fallen)), fract(aFall.x * 0.137));
  gl_Position = here > 0.0 ? projectionMatrix * viewMatrix * w : vec4(2.0, 2.0, 2.0, 1.0);
}
`,h1=`
/** Falling water and spray show the light behind them and all round: white against the dark, warm toward the sun. */
vec3 waterLight(vec3 p, vec3 v) {
  float mu = dot(v, uSunDir);
  return uAmb * 1.25 + uSunCol * (0.16 + 0.5 * hg(mu, 0.55) * 0.0796 * 4.0) * (0.35 + 0.65 * shadowVis(p));
}
`,g1=`
${ne}
${h.replace(`varying vec3 vN;
`,``).replace(`varying vec2 vUv;
`,``)}
${h1}
varying vec2 vAt;
varying vec4 vHow;
float range(float x, float a, float b) { return clamp((x - a) / (b - a), 0.0, 1.0); }
void main() {
  if (vP.y < uPlane || vHow.z < 0.004) discard;
  float x = vAt.x + vHow.w * 97.0, t = vAt.y - uTime;
  float px = fwidth(vAt.x);
  // Long threads, thick and slow at the lip, torn to mist on the way down. What a pixel cannot show goes to its mean.
  float n = 0.0, sum = 0.0, a = 1.0, cell = 9.0;
  for (int i = 0; i < 5; i++) {
    float keep = 1.0 - smoothstep(0.25, 0.8, px / cell);
    n += a * mix(0.5, noise2(vec2(x / cell, t * (0.35 + 0.22 * float(i)) + vHow.w * 31.0 + float(i) * 3.7)), keep);
    sum += a;
    a *= 0.66;
    cell *= 0.47;
  }
  n /= sum;
  float slow = noise2(vec2(x * 0.02, t * 0.16 + vHow.w * 13.0));
  float side = sqrt(clamp(4.0 * vHow.x * (1.0 - vHow.x), 0.0, 1.0));
  float k = (range(n, 0.42, 0.68) + 0.35 * range(slow, 0.35, 0.7)) * side * mix(1.0, 0.3, vHow.y);
  k = clamp(k * vHow.z * 1.5, 0.0, 0.96);
  vec3 col = airPath(waterLight(vP, eyeTo()), vP);
  gl_FragColor = vec4(col * k, k);
}
`,_1=`
uniform float uReflect;
uniform float uPlane;
uniform vec2 uTurn;
uniform float uFlow;
attribute vec2 aBank;   // how far from the landing line, seed
varying vec3 vP;
varying vec3 vMirror;
varying vec3 vOwn;
void main() {
  float high = (190.0 * uFlow + 30.0) * (0.6 + 0.4 * aBank.y);
  vec4 w = modelMatrix * vec4(mix(-640.0, 1420.0, uv.x), uv.y * high, -1240.0 * uTurn.x + aBank.x, 1.0);
  vMirror = w.xyz;
  vP = w.xyz;
  if (uReflect > 0.5) vP.y = 2.0 * uPlane - vP.y;
  vOwn = vec3(uv, aBank.y);
  gl_Position = projectionMatrix * viewMatrix * w;
}
`,v1=`
${ne}
${h.replace(`varying vec3 vN;
`,``).replace(`varying vec2 vUv;
`,``)}
${h1}
uniform float uFlow;
uniform float uLanded;
varying vec3 vOwn;
void main() {
  vec2 q = vec2(vP.x * 0.011 + vOwn.z * 9.0, vP.y * 0.016 - uTime * 0.09);
  float n = fbm2(q + 0.4 * fbm2(q * 1.7 + uTime * 0.03));
  float up = 1.0 - vOwn.y;
  float ends = smoothstep(0.0, 0.16, vOwn.x) * smoothstep(1.0, 0.86, vOwn.x);
  // Near the eye a bank of mist is air, not a wall.
  float k = smoothstep(0.32, 0.78, n * (0.55 + 0.75 * up)) * up * up * ends * uFlow * uLanded * 0.7 * smoothstep(8.0, 160.0, distance(cameraPosition, vMirror));
  if (k < 0.003 || vP.y < uPlane) discard;
  vec3 col = airPath(waterLight(vP, eyeTo()), vP);
  gl_FragColor = vec4(col * k, k);
}
`,y1=class{object=new F;u;constructor(e){this.u={...e,uTurn:{value:new ut(0,1)},uFlow:{value:0},uFront:{value:0},uLanded:{value:0}};let t=Tt(12),n=[],r=[],i=(e,i,a,o,s)=>{for(let[c,l]of[[-6+5*t(),1],[1+5*t(),.7]])n.push(e,i,a,c),r.push(o,s*l,1+.25*t(),10+24*t())};for(let e=ar.point+10;e<ar.east;){let n=16+54*t();i(e+n/2,n*1.15,p1(e+n/2),Math.max(0,(t()-.25)/.75),.35+.65*t()),e+=n}for(let e=21;nr(e)<ar.to;e+=2){let t=or(nr(e));t!==null&&t>-500&&i(t-32,56,nr(e)+14,.5,.5)}let a=(e,t)=>new ct({uniforms:this.u,vertexShader:e,fragmentShader:t,transparent:!0,depthWrite:!1,side:2,blending:5,blendSrc:201,blendDst:205}),o=(e,t,n,r,i)=>{let a=new st;a.index=e.index;for(let t of[`position`,`uv`])a.setAttribute(t,e.getAttribute(t));for(let[e,t]of Object.entries(n))a.setAttribute(e,t);a.instanceCount=t;let o=new A(a,r);o.frustumCulled=!1,o.renderOrder=i,this.object.add(o)},s=(e,t)=>new yt(new Float32Array(e),t);o(new et(1,1,1,18),n.length/4,{aFall:s(n,4),aOwn:s(r,4)},a(m1,g1),12),o(new et(1,1),4,{aBank:s([-45,.9,-10,.2,25,.65,60,.4],2)},a(_1,v1),13),this.object.visible=!1}update(e,t){let n=t===void 0?0:1-Math.min(Math.max((t-d1[0])/(d1[1]-d1[0]),0),1);if(this.object.visible=n>0,!this.object.visible)return;let r=e*Math.PI/180;this.u.uTurn.value.set(Math.sin(r),Math.cos(r)),this.u.uFlow.value=u1(e)*n;let i=t;this.u.uFront.value=308*Math.log(Math.cosh(Math.min(i,60)/5.6)),this.u.uLanded.value=Math.min(Math.max((this.u.uFront.value-f1*Math.cos(r))/200+.3,0),1)}},b1=790,x1={x:[Math.min(...Z.map(e=>e.x0)),Math.max(...Z.map(e=>e.x1))],s:[Z[0].s-60,Math.max(...Z.map(e=>e.s))+20]},S1=`
uniform mat3 uRingInv;
uniform float uStill;
float nearby(vec3 c) {
  vec3 e = uRingInv * cameraPosition;
  float over = smoothstep(-3.0, 5.0, e.z);
  vec3 q = max(abs(e - vec3(1050.0, 546.0, 0.0)) - vec3(150.0, 64.0, 15.0), 0.0);
  float street = 1.0 - smoothstep(14.0, 30.0, length(q));
  return max(over, street) * (1.0 - smoothstep(775.0, ${b1.toFixed(1)}, distance(cameraPosition, c))) * uStill;
}
`;function C1(e,t){let n=e.clone().applyMatrix3(t.uRingInv.value),r=Math.hypot(Math.max(Math.abs(n.x-1050)-150,0),Math.max(Math.abs(n.y-546)-64,0),Math.max(Math.abs(n.z)-15,0)),i=Math.hypot(Math.max(x1.x[0]-n.x,n.x-x1.x[1],0),Math.max(x1.s[0]-n.y,n.y-x1.s[1],0),n.z);return t.uStill.value>0&&(n.z>-3&&i<b1||r<30)}var w1=`
float dither() { return fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); }
`,T1=`
float cloudy(vec2 p, float px) {
  float s = 0.0, a = 0.5, sum = 0.0;
  for (int i = 0; i < 6; i++) {
    s += a * (px < 0.9 ? mix(noiseAt(p, px), 0.5, smoothstep(0.35, 0.9, px)) : 0.5);
    sum += a;
    p = mat2(1.62, 1.2, -1.2, 1.62) * p + 3.7;
    px *= 2.02;
    a *= 0.62;
  }
  return s / sum;
}
/**
 * Stars, one to a cell: points of light, a pixel and a half across from any distance. mean: the light the whole layer
 * gives a square metre, which is all that is left of it once its cells are finer than a pixel; most: what an ordinary
 * one may shine from close by. For every bright one there are thirty faint, and the bright ones have a colour.
 */
vec3 starsOf(vec2 uv, mat2 toPx, float area, float foot, float cell, float mean, float most, float seed) {
  float merged = smoothstep(0.35, 0.9, foot / cell);
  if (merged >= 1.0) return vec3(mean);
  vec2 g = uv / cell + seed * vec2(7.3, 3.1);
  vec2 c = floor(g);
  vec2 own = hash22(c + seed * 17.0);
  float rank = hash12(c + seed * 31.0);
  vec2 d = toPx * ((fract(g) - 0.5 - (own - 0.5) * 0.9) * cell);
  float r2 = dot(d, d);
  float size = cell * cell / area;  // of the cell, in pixels
  float b = min(pow(rank, -0.67) * min(most, mean * size / 7.3), 3.0);
  float st = b * exp(-r2 * 1.3);
  // The ten or so brightest in sight have a glow about them, however near the pane is.
  float few = min(2.5e-6 * size, 0.4);
  if (rank < few) st += b * (1.0 - rank / few) * 0.09 * exp(-sqrt(r2) * 0.42) * smoothstep(25.0, 60.0, sqrt(size));
  float warm = fract(own.x * 31.7 + own.y * 17.3);
  vec3 hue = warm < 0.55 ? mix(vec3(1.35, 0.72, 0.34), vec3(1.15, 0.98, 0.74), warm / 0.55) : mix(vec3(0.95, 1.0, 1.02), vec3(0.6, 0.86, 1.6), (warm - 0.55) / 0.45);
  return mix(mix(vec3(1.0), hue, smoothstep(0.35, 0.02, rank)) * st, vec3(mean), merged);
}
/**
 * k: how bright, its stars and its dust. river: where it runs across the pane, its half width, its turn. cell: the size
 * of everything. dx, dy: how far uv goes in a pixel, given from outside, since a slope taken within a loop may come out nought.
 */
vec3 starfield(vec2 uv, vec2 par, vec2 k, vec3 river, float cell, vec2 dx, vec2 dy) {
  // A pane seen on edge has no width: never divide by it.
  float turn = dx.x * dy.y - dx.y * dy.x, area = max(abs(turn), 1e-9);
  mat2 toPx = mat2(dy.y, -dx.y, -dy.x, dx.x) * (turn < 0.0 ? -1.0 : 1.0) / area;
  float foot = max(max(length(dx), length(dy)), 1e-5);
  par *= min(1.0, 2.2 / max(length(par), 1e-3)) * cell;
  vec2 deep = uv + par * 3.0;
  float across = dot(deep, vec2(sin(river.z), -cos(river.z))) + (cloudy(deep * 0.06 / cell, foot * 0.06 / cell) - 0.5) * 3.2 * river.y;
  float run = pow(max(1.0 - abs(across - river.x) / river.y, 0.0), 1.6);
  float dust = run <= 0.0 ? 0.0 : smoothstep(0.4, 0.74, cloudy(deep * 0.16 / cell + 21.0, foot * 0.16 / cell));
  vec3 st = starsOf(uv + par * 1.0, toPx, area, foot, 3.0 * cell, 0.009, 0.5, 3.0)
    + starsOf(uv + par * 2.2, toPx, area, foot, 1.1 * cell, 0.0031, 0.15, 9.0)
    + (run <= 0.0 ? vec3(0.0) : run * starsOf(uv + par * 4.0, toPx, area, foot, 0.42 * cell, 0.0172, 0.1, 5.0));
  // The faintest are without number: from nearer by there are always finer ones between.
  float fine = log2(foot * 22.0), at = floor(fine), in_ = fine - at;
  st += (0.4 + run) * ((1.0 - in_) * starsOf(uv + par * 2.8, toPx, area, foot, exp2(at), 1.0, 0.08, mod(at, 7.0) + 11.0)
    + in_ * starsOf(uv + par * 2.8, toPx, area, foot, exp2(at + 1.0), 1.0, 0.08, mod(at + 1.0, 7.0) + 11.0));
  float close = 1.0 - smoothstep(0.004, 0.03, foot);
  st *= 1.0 + 0.6 * close;
  float body = mix(0.006, 0.022, smoothstep(0.3, 0.7, cloudy(uv * 0.06 / cell + 40.0, foot * 0.06 / cell))) * (1.0 + 0.7 * close);
  return mix(vec3(0.85, 1.0, 0.94), vec3(1.0, 0.8, 0.56), run) * st * k.x + vec3(1.0, 0.72, 0.42) * run * dust * k.y + vec3(0.45, 1.0, 0.92) * body;
}
/** The lens's own sky, laid over the slope: it runs on from pane to pane and breaks at every step. In ring space. */
vec3 lensSky(vec3 pr, vec2 par) {
  vec2 q = vec2(pr.x, (pr.y * 0.766 - pr.z * 0.643) * 1.25);
  // One great river crosses the stair of lakes; fainter arms of it cross the landing and the panes up the tear.
  float across = dot(q, vec2(0.408, -0.913));
  float arm = across > -170.0 ? 20.0 : across > -490.0 ? -366.0 : across > -810.0 ? -620.0 : -1010.0;
  return starfield(q, par, vec2(0.85, 0.15), vec3(arm, 58.0, 0.42), 0.8, dFdx(q), dFdy(q));
}
/**
 * The cut edge of thick glass, which is all depth: one looks along the inside of the pane. at: metres along the edge,
 * and 0 to 1 across it; over: the way across, in the world; light: what falls on it. Bright where light comes in on the
 * far side, dark in the bands where the faces throw it back and forth, chipped along both arrises, and each arris a line.
 */
vec3 cutEdge(vec2 at, float thick, vec3 v, vec3 n, vec3 over, vec3 light, float seed) {
  float s = at.x + seed * 37.0, h = clamp(at.y, 0.0, 1.0);
  float px = max(length(vec2(dFdx(at.y), dFdy(at.y))) * thick, 1e-5);
  float near = 1.0 - smoothstep(0.03, 0.13, px / thick);
  float slant = dot(v, over) / max(abs(dot(v, n)), 0.2);
  float far = mix(1.0 - h, h, smoothstep(-0.5, 0.5, slant));
  float deep = h + clamp(slant, -3.0, 3.0) * 0.3;
  float band = noise2(vec2(s * 0.05, deep * 2.7)) * 0.6 + noise2(vec2(s * 0.23 + 9.0, deep * 6.3)) * 0.4;
  float body = mix(1.0, (0.3 + 1.9 * far * far) * (0.12 + 1.5 * smoothstep(0.36, 0.62, band)) * (0.6 + 0.8 * noise2(vec2(s * 0.031, 3.0 + seed))), near);
  vec3 col = (vec3(0.1, 0.33, 0.25) * body + near * vec3(0.12, 0.2, 0.17) * pow(far, 5.0) * smoothstep(0.4, 0.7, band)) * light;
  if (near > 0.0) {
    float d = min(h, 1.0 - h) * thick, side = step(0.5, h);
    // Chips: shells broken out of the arris, each with the ripples of its blow.
    float cell = floor(s / 0.45), k = cell * 2.0 + side + seed * 91.0;
    float r = pow(hash12(vec2(k, 3.7)), 5.0) * min(0.2, thick * 0.32), lop = hash12(vec2(k, 1.0)) - 0.5;
    vec2 e = vec2(s - (cell + 0.5 + 0.3 * lop) * 0.45, d * (1.2 + lop));
    float rag = noise2(vec2(e.x * 9.0 + k, e.y * 9.0)) - 0.5;
    float l = length(e + vec2(lop * 0.8, 0.5) * d) + rag * 0.55 * r;
    float chip = step(0.012, r) * (1.0 - smoothstep(r - px, r + px, l));
    // Two or three steps, each fading out from where it was struck, and one bright wall.
    float in_ = l / max(r, 1e-3), wave = fract(in_ * 1.5 + rag * 1.6 + lop);
    col = mix(col, light * mix(vec3(0.05, 0.15, 0.12), vec3(0.42, 0.68, 0.6), in_ * in_ * (0.45 + 0.55 * wave * wave)), chip * near * 0.7);
    float w = 0.007;
    float arris = min(1.0, w * 2.0 / px) * (1.0 - smoothstep(w, w + px, d)) * (1.0 - chip) * smoothstep(0.25, 0.6, noise2(vec2(s * 1.9, side * 5.0 + seed)));
    col += light * vec3(0.55, 0.8, 0.72) * arris * near;
  }
  return col;
}
float schlick(float c, float f0) { return f0 + (1.0 - f0) * pow(1.0 - clamp(c, 0.0, 1.0), 5.0); }
/** 1 where the glass of the lens is gone over p along d, ring space: the tear, with its soft ragged edge. */
float torn(vec3 p, vec3 d) {
  float t = -p.z / (abs(d.z) < 1e-4 ? 1e-4 : d.z);
  vec3 h = p + d * t;
  float q = (h.y - 600.0) / 820.0;
  if (t < 0.0 || q <= 0.0 || q >= 1.0) return 0.0;
  return smoothstep(-60.0, 60.0, h.x - (1330.0 - 1900.0 * pow(min(q / 0.28, (1.0 - q) / 0.72), 0.55)));
}
/** The evening along r: the sky, or the sea under it, which is dark but for what it gives back at a slant. */
vec3 evening(vec3 r, float lod) {
  vec3 s = panoAt(vec3(r.x, abs(r.y), r.z), lod);
  return r.y > 0.0 ? s : s * (0.05 + 0.95 * pow(1.0 + r.y, 3.0)) + vec3(0.004, 0.008, 0.008);
}
`,E1=`
varying vec3 vP;
varying vec3 vMirror;
varying vec3 vN;
varying vec3 vL;
varying float vNear;
`,e0=`
uniform float uReflect;
uniform float uPlane;
${E1}
/** Sends a pane's point on its way. m: its own frame to the world. */
void pane(mat4 m, vec3 local, vec3 normal, float near) {
  vec4 w = m * vec4(local, 1.0);
  vL = local;
  vMirror = vP = w.xyz;
  vN = normalize(mat3(m) * normal);
  if (uReflect > 0.5) { vP.y = 2.0 * uPlane - vP.y; vN.y = -vN.y; }
  vNear = near;
  gl_Position = near > 0.0 ? projectionMatrix * viewMatrix * w : vec4(2.0, 2.0, 2.0, 1.0);
}
`,t0=`
${ne}
uniform float uReflect;
uniform float uPlane;
${E1}
${w1}
vec3 airPath(vec3 col, vec3 p) {
  if (uReflect < 0.5) return hazeTo(col, cameraPosition, p);
  float s = (cameraPosition.y - uPlane) / max(cameraPosition.y - vMirror.y, 1e-3);
  return hazeTo(col, cameraPosition + (vMirror - cameraPosition) * s, p);
}
vec3 eyeTo() { return normalize(vP - vec3(cameraPosition.x, uReflect > 0.5 ? 2.0 * uPlane - cameraPosition.y : cameraPosition.y, cameraPosition.z)); }
bool cutAway() { return (uReflect > 0.5 && vP.y < uPlane + 0.05) || dither() >= vNear; }
${T1}
`;function n0(e,t,n,r,i=0){return new ct({uniforms:{...e,...t},vertexShader:n,fragmentShader:r,side:i})}function r0(e,t){return Object.assign(e.uniforms,t),e.vertexShader=e.vertexShader.replace(`void main() {`,`${S1}
varying float vNear;
void main() {`).replace(/gl_Position = projectionMatrix \* viewMatrix \* w;/,`vNear = nearby((m * vec4(0.0, 0.0, 0.0, 1.0)).xyz);
  gl_Position = vNear > 0.0 ? projectionMatrix * viewMatrix * w : vec4(2.0, 2.0, 2.0, 1.0);`),e.fragmentShader=e.fragmentShader.replace(`void main() {`,`varying float vNear;
${w1}
void main() {
  if (dither() >= vNear) discard;`),e}function i0(){let e=new Float32Array(256),t=(t,n,r)=>{let i=Math.round((t- -46)/32)*4,a=e[i+2];e[i]=a?Math.min(e[i],n):n,e[i+1]=a?Math.max(e[i+1],r):r,e[i+2]=1};for(let e of Z)e.slat&&t(e.s,e.x0-12,e.x1+90);for(let e of Q.rows)t(e,Q.x0,Q.x1);let n=new oe(e,64,1,it,at);return n.minFilter=n.magFilter=he,n.needsUpdate=!0,n}function a0(e,t){Object.assign(e.uniforms,{uStill:t.uStill,uGone:{value:i0()}}),e.vertexShader=e.vertexShader.replace(`void main() {`,`${S1}
uniform sampler2D uGone;
varying float vAway;
void main() {`).replace(/gl_Position = projectionMatrix \* viewMatrix \* w;/,`vec3 mid = (m * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  vec3 own = uRingInv * mid;
  vec4 gone = texelFetch(uGone, ivec2(clamp(int(floor((own.y - ${(-46).toFixed(1)}) / ${32 .toFixed(1)} + 0.5)), 0, 63), 0), 0);
  vAway = gone.z > 0.5 && abs(own.z) < 9.0 && own.x > gone.x && own.x < gone.y ? 1.0 - nearby(mid) : 1.0;
  gl_Position = vAway > 0.0 ? projectionMatrix * viewMatrix * w : vec4(2.0, 2.0, 2.0, 1.0);`);let n=e.fragmentShader.replace(`float own = i == 0 ? 0.24 : 0.18;`,`float own = i == 0 ? mix(0.24, 0.085, smoothstep(0.0, 8.0, (uRingInv * cameraPosition).z)) : 0.18;`);if(n===e.fragmentShader)throw Error(`the far glass has changed: its stars`);return e.fragmentShader=n.replace(/\n *if \(uReflect[^\n]*discard;/,``).replace(`void main() {`,`void farGlass() {`)+`
varying float vAway;
${w1}
${T1}
void main() {
  if (uReflect > 0.5 && vP.y < uPlane - 0.05) discard;
  if (vAway < 1.0 && 1.0 - dither() > vAway) discard;
  vec3 v = normalize(vP - vec3(cameraPosition.x, uReflect > 0.5 ? 2.0 * uPlane - cameraPosition.y : cameraPosition.y, cameraPosition.z));
  vec3 vr = uRingInv * v;
  float close = (1.0 - smoothstep(320.0, 640.0, distance(cameraPosition, vP))) * smoothstep(0.0, 8.0, (uRingInv * cameraPosition).z);
  if (vr.z >= 0.0 && abs(vFace.z) > 0.5) close = 0.0;
  if (close < 1.0) farGlass();
  if (close <= 0.0) return;
  float on = min(vUv.y, 1.0 - vUv.y) * 32.0;
  vec3 col = abs(vFace.z) > 0.5 ? lensSky(uRingInv * vP, vr.xy / max(-vr.z, 0.12)) : vec3(0.0);
  vec3 n = normalize(vN);
  if (abs(vFace.z) < 0.5) {
    bool long_ = abs(vFace.y) > 0.5;
    vec3 out_ = transpose(uRingInv) * vec3(0.0, 0.0, 1.0);
    col = cutEdge(long_ ? vec2((uRingInv * vP).x, vUv.y) : vec2(vUv.y * 32.0, vUv.x), 0.4, v, n, out_, skyAt(vP, vec3(0.0, 1.0, 0.0)), vSlat.y);
  }
  float c = abs(dot(n, v));
  vec3 r = reflect(v, n * sign(-dot(n, v)));
  col = mix(col, vec3(0.55, 0.8, 0.7) * evening(r, 4.0), 0.02 + 0.22 * schlick(c, 0.02));
  col = mix(vec3(0.02) * uAmb, col, abs(vFace.z) > 0.5 ? smoothstep(0.2, 0.2 + fwidth(on), on) : 1.0);
  vec4 near = vec4(airPath(col, vP), 1.0);
  gl_FragColor = close < 1.0 ? mix(gl_FragColor, near, close) : near;
}
`,e}function o0(e,t){return t.reduce((e,[t,n])=>{if(!e.includes(t))throw Error(`the stone's shader has changed: ${t}`);return e.replaceAll(t,n)},e)}var s0=`
${C_}

/** How far p lies inside the grooves of a number; the slope of their sides. */
float marks(vec2 p, float n, float px, out vec2 slope) {
  slope = vec2(0.0);
  float i = floor(p.x / 0.92);
  if (i < 0.0 || i > 3.0 || abs(p.y) > 0.6) return 0.0;
  float figure = mod(floor(n / pow(8.0, 3.0 - i)), 8.0);
  vec2 q = vec2(p.x - (i + 0.5) * 0.92, p.y);
  float best = 9.0;
  vec2 away = vec2(0.0);
  for (int k = 0; k < 3; k++) {
    vec2 a = k == 0 ? vec2(-0.24, -0.3) : k == 1 ? vec2(0.2, -0.16) : vec2(-0.08, 0.16);
    float bit = mod(floor(figure / exp2(float(k))), 2.0);
    vec2 to = bit > 0.5 ? vec2(0.03, 0.3) : vec2(0.2, 0.06);
    vec2 e = q - a - to * clamp(dot(q - a, to) / dot(to, to), 0.0, 1.0);
    // The tip goes in deep and is drawn out light.
    float d = length(e) - mix(0.075, 0.035, clamp(dot(q - a, to) / dot(to, to), 0.0, 1.0));
    if (d < best) { best = d; away = e / max(length(e), 1e-4); }
  }
  slope = -away * (1.0 - smoothstep(0.03, 0.09, px)) * smoothstep(-0.07, -0.02, best) * (1.0 - smoothstep(0.0, 0.015 + px, best));
  // Worn soft, and gone before a groove is finer than a pixel: a sharp one would creep as the eye passes.
  return (1.0 - smoothstep(-0.03 - px, 0.02 + px, best)) * (1.0 - smoothstep(0.03, 0.09, px));
}

uniform mat3 uRingInv;
/** How much more or less light a dent takes: turned to the open sky and the low sun, or away. */
float turned(vec3 was, vec3 now) { return clamp(1.0 + 1.5 * dot(now - was, normalize(uSunDir + vec3(0.0, 0.5, 0.0))), 0.2, 2.2); }
`,c0=`
const float POUR = 8.467;
/** Where pour k begins, metres along the rim. */
float poured(float k) { return (k + 0.62 * (hash12(vec2(k + 540.0, 71.0)) - 0.5)) * POUR; }
`,l0=`
  vec2 fx = dFdx(q), fy = dFdy(q);
  if (abs(fx.x) + abs(fy.x) > 100.0) fx.x = fy.x = 0.0;
  float px = max(length(fx), length(fy));
  float near = 1.0 - smoothstep(0.07, 0.4, sqrt(length(fx) * length(fy)));
  if (near > 0.0) {
    vec3 a = albedo;
    vec2 tilt = vec2(0.0);
    float open = 1.0;
    // Down the face, along the rim and across it, as it has lain all these years.
    vec2 dn = side ? uFall.x * vec2(sin(th), -cos(th)) : vec2(uFall.x * sin(th), -uFall.y);
    float steep = length(dn);
    dn /= max(steep, 0.05);
    float pour = floor(q.x / POUR);
    pour += step(poured(pour + 1.0), q.x) - step(q.x, poured(pour));
    float x = q.x - poured(pour), broad = poured(pour + 1.0) - poured(pour);
    float wide = pour + 540.0;  // its number: they counted from the foot, west about
    vec3 g = grainAt(q, fx, fy);
    float blot = noise2(q * 0.21 + pour * 1.7) * 0.6 + noise2(q * 0.9) * 0.4;
    a *= 0.86 + 0.3 * hash12(vec2(wide, 3.0));
    a *= mix(vec3(0.8, 0.78, 0.76), vec3(1.16, 1.13, 1.06), smoothstep(0.3, 0.7, blot));

    // Lifts: the line where one day's pour lay hardened under the next, never quite level.
    float wob = (noise2(vec2(q.x * 0.33, wide * 3.7)) - 0.5) * 0.3 + (noise2(vec2(q.x * 1.4, wide)) - 0.5) * 0.06;
    float lift = (q.y + wob) / 1.9 + 5.0 * hash12(vec2(wide, 9.0));
    float dl = (fract(lift + 0.5) - 0.5) * 1.9, day = floor(lift + 0.5);
    float cold = smoothstep(0.15, 0.7, hash12(vec2(day, wide + 7.0))) * (0.5 + 0.5 * smoothstep(0.35, 0.6, noise2(vec2(q.x * 0.6, day))));
    a *= 0.9 + 0.2 * hash12(vec2(floor(lift), wide));
    a *= (1.0 - 0.5 * cold * line(dl, 0.014)) * (1.0 + 0.3 * cold * line(dl - 0.06, 0.035));
    tilt.y += cold * 0.35 * (line(dl + 0.03, 0.02) - line(dl - 0.03, 0.02));

    // The joint between two pours, and what has run from it.
    float dj = x < broad * 0.5 ? x : x - broad;
    float broken = 0.03 + 0.09 * pow(noise2(vec2(q.y * 1.1, wide)), 3.0);
    float cut = line(dj, broken);
    a *= 1.0 - 0.8 * cut;
    open *= 1.0 - 0.5 * exp(-abs(dj) / 0.12);
    tilt.x += sign(dj) * 0.7 * (1.0 - smoothstep(0.0, 0.06 + px, abs(abs(dj) - broken - 0.03)));
    float run = (dn.x > 0.0 ? x : broad - x) / max(abs(dn.x), 0.12), from = q.y - run * dn.y;
    float weep = smoothstep(0.42, 0.72, noise2(vec2(from * 0.9, wide * 5.1)) * 0.65 + noise2(vec2(from * 3.1, wide)) * 0.35);
    a *= mix(vec3(1.0), vec3(0.34, 0.31, 0.28), weep * exp(-run / 2.6) * smoothstep(0.1, 0.4, abs(dn.x)) * steep);

    // Wedges driven across the joint, two metres apart: some gone, some still bleeding rust.
    float wy = (fract(q.y / 2.3 + 0.5) - 0.5) * 2.3, nth = floor(q.y / 2.3 + 0.5), luck = hash12(vec2(nth, wide + 31.0));
    vec2 wq = vec2(dj, wy);
    float wedge = max(abs(wq.x) - mix(0.26, 0.1, clamp(wq.y / 0.6 + 0.5, 0.0, 1.0)), abs(wq.y) - 0.3);
    float held = 1.0 - smoothstep(-px, px, wedge);
    if (luck > 0.3) {
      a = mix(a, mix(vec3(0.05, 0.046, 0.044), vec3(0.13, 0.055, 0.024), smoothstep(-0.1, 0.25, g.x + luck - 0.6)), held);
      tilt = mix(tilt, vec2(sign(wq.x) * 0.9, 0.0) * step(0.05, abs(wq.x)), held);
    } else a *= 1.0 - 0.85 * held;
    a *= 1.0 - 0.45 * (1.0 - smoothstep(0.0, 0.05 + px, abs(wedge - 0.03)));
    vec2 below = vec2(dot(wq, dn), dot(wq, vec2(-dn.y, dn.x)) + (noise2(vec2(dot(wq, dn) * 1.3, luck * 40.0)) - 0.5) * 0.3);
    float rust = step(0.0, below.x) * (1.0 - smoothstep(0.05, 0.22, abs(below.y))) * exp(-below.x / 0.9) * step(0.3, luck);
    a = mix(a, a * vec3(0.62, 0.32, 0.17) + vec3(0.012, 0.004, 0.0), 0.8 * rust);

    // The scaffolds' seats: three holes, for something that stood on three feet.
    float up = dn.y > 0.0 ? -1.0 : 1.0;
    for (int j = 0; j < 2; j++) {
      float first = 6.4 * hash12(vec2(wide, 17.0)), cy = floor((q.y - first) / 6.4) + float(j) * up, own = hash12(vec2(cy, wide + 50.0));
      if (own < 0.45) continue;
      vec2 c = vec2(broad * (0.2 + 0.5 * own), (cy + 0.32) * 6.4 + first);
      for (int i = 0; i < 3; i++) {
        vec2 foot = i == 0 ? vec2(0.0) : i == 1 ? vec2(1.75, 0.7) : vec2(0.45, 2.0);
        vec2 e = vec2(x, q.y) - c - foot;
        float l = length(e), r = 0.2, luck = hash12(vec2(float(i) + cy * 3.0, wide + 90.0));
        float in_ = 1.0 - smoothstep(r - px, r + px, l), rim = 1.0 - smoothstep(0.0, 0.05 + px, abs(l - r - 0.02));
        vec2 w = e / max(l, 1e-3);
        if (luck > 0.45) {
          // Open: dark, but for the lower side of the hole, which sees the sky.
          a *= 1.0 - in_ * (0.93 - 0.4 * smoothstep(0.35, 1.0, l / r) * max(dot(w, dn), 0.0));
          tilt += w * rim * 0.8;
        } else {
          a *= mix(1.0, luck > 0.2 ? 1.35 : 0.62, in_) * (1.0 - 0.5 * rim);
          tilt += w * rim * 0.4;
        }
        float along = dot(e, dn), beside = dot(e, vec2(-dn.y, dn.x));
        beside += (noise2(vec2(along * 0.7, luck * 60.0)) - 0.5) * (0.2 + 0.12 * along);
        float wet = step(r * 0.6, along) * (1.0 - smoothstep(0.08, 0.24 + 0.05 * along, abs(beside))) * exp(-along / (1.4 + 4.0 * luck));
        a *= mix(vec3(1.0), luck > 0.7 ? vec3(0.5, 0.33, 0.24) : vec3(0.32, 0.3, 0.28), wet * steep);
      }
      // The number of the pour, pressed in beside the seat and rubbed with lime.
      if (own > 0.74 && broad > 6.5) {
        vec2 groove;
        float m = marks(vec2(x - 0.5 * broad + 1.84, q.y - c.y - 3.55), wide, px, groove);
        a = mix(a, vec3(0.44, 0.41, 0.36) * (0.75 + 0.8 * g.x), m * (0.45 + 0.4 * smoothstep(0.35, 0.6, blot)));
        tilt += groove * 0.9;
      }
    }

    // Edges of the steps have been knocked and washed pale.
    if (!side) {
      float edge = min(abs(abs(q.y) - 20.0), abs(abs(q.y) - 40.0)), knock = 0.05 + 0.3 * pow(noise2(vec2(q.x * 0.5, floor(q.y / 20.0))), 3.0);
      a *= 1.0 + 0.55 * (1.0 - smoothstep(knock, knock + 0.06 + px, edge + g.x * 0.1));
    }

    a *= clamp(1.0 + g.x * 1.5, 0.1, 2.0);
    tilt += g.yz * 0.9;
    vec3 tu = transpose(uRingInv) * vec3(cos(th), -sin(th), 0.0);
    vec3 tw = transpose(uRingInv) * (side ? vec3(sin(th), cos(th), 0.0) : vec3(0.0, 0.0, 1.0));
    vec3 bent = normalize(n + tu * tilt.x + tw * tilt.y);
    // The lakes and the lit sea under the ring throw the evening back up at it.
    vec3 lit = (e + uAmb * 0.35 * (0.6 + 0.4 * abs(n.z))) * turned(n, bent) * open;
    albedo = mix(albedo, a, near);
    e = mix(e, lit, near);
    n = normalize(mix(n, bent, near));
  }
`,u0=`
varying vec4 vBar;
varying vec3 vRuns;
varying float vOwnNo;
`,d0=`
  vec2 bar = vBar.xy, bx = dFdx(bar), by = dFdy(bar);
  float px = max(length(bx), length(by));
  float near = 1.0 - smoothstep(0.07, 0.4, sqrt(length(bx) * length(by)));
  vec3 shine = vec3(0.0);
  if (near > 0.0) {
    vec3 ts = normalize(vRuns), ta = normalize(cross(n, ts));
    vec3 g = grainAt(bar + vOwnNo * 9.0, bx, by) * vec3(0.5, 0.4, 0.4);
    vec2 tilt = g.yz * 0.9, dn = -vec2(ts.y, ta.y);
    float steep = length(dn);
    dn /= max(steep, 0.05);
    float along = dot(bar, dn), beside = dot(bar, vec2(-dn.y, dn.x)) + vOwnNo * 40.0;
    float thread = textureLod(uGrain, vec2(beside * 0.17, along * 0.012), 1.0).r + 0.7 * textureLod(uGrain, vec2(beside * 0.043 + 0.2, along * 0.02 + 0.6), 1.0).r;
    float weep = smoothstep(0.72, 1.0, thread);
    vec3 a = mix(uAlbedo * 1.5, vec3(0.085, 0.036, 0.017), 0.75 * weep);
    a = mix(a, vec3(0.016, 0.015, 0.016), 0.6 * (1.0 - smoothstep(0.45, 0.62, thread)));
    float rough = mix(0.5, 0.75, weep);
    const vec3 BARE = vec3(0.2, 0.165, 0.13);
    float half_ = vBar.z, bare = 0.0;
    float edge = half_ - abs(bar.y);
    bare = max(bare, 0.75 * (1.0 - smoothstep(0.015, 0.07 + px, edge + g.x * 0.12)) * (1.0 - 0.8 * smoothstep(0.03, 0.12, px)));
    // Joints, with a wrapped band of thinner iron over some of them.
    float ds = (fract(bar.x / 8.0 + 0.5) - 0.5) * 8.0, nth = floor(bar.x / 8.0 + 0.5);
    float cut = line(ds, 0.018);
    float banded = step(0.55, hash12(vec2(nth, vOwnNo * 77.0))) * step(20.0, vBar.w);
    float lap = abs(ds) - 0.42 - 0.05 * noise2(vec2(bar.y * 1.3, nth));
    float wound = (ds + bar.y * 0.09 + 0.05 * noise2(vec2(bar.y * 0.9, ds * 3.0 + nth))) * 40.0, turns = sin(wound);
    float band = banded * (1.0 - smoothstep(-px, px, lap));
    a = mix(a * (1.0 - 0.7 * cut), vec3(0.075, 0.05, 0.034) * (0.75 + 0.3 * turns), band);
    a *= 1.0 - banded * 0.55 * (1.0 - smoothstep(0.0, 0.08 + px, abs(lap - 0.05)));
    tilt.x += band * 0.35 * cos(wound) * (1.0 - smoothstep(0.02, 0.05, px));
    // Where they walk: three stilts, always in the same three lines.
    if (n.y > 0.3 && half_ > 0.7) {
      float way = min(abs(bar.y + 0.27 * half_), min(abs(bar.y - 0.05 * half_), abs(bar.y - 0.36 * half_)));
      way += 0.16 * (noise2(vec2(bar.x * 0.31, bar.y * 0.4 + vOwnNo * 9.0)) - 0.5);
      // A tip is set down here and there along its line, seldom twice on the same spot.
      float used = smoothstep(0.38, 0.7, noise2(vec2(bar.x * 0.23, floor(bar.y * 1.3) * 3.7 + vOwnNo * 9.0)) * 0.6 + noise2(vec2(bar.x * 1.9, bar.y * 2.7)) * 0.4);
      bare = max(bare, 0.8 * used * (1.0 - smoothstep(0.02, 0.2 + px, way + g.x * 0.5)));
      a *= 1.0 + 0.5 * (1.0 - smoothstep(0.1, 0.8, way));
    }
    if (half_ > 0.9 && vBar.w > 6.0 && hash12(vec2(nth, vOwnNo * 31.0)) > 0.5) {
      vec2 groove;
      float m = marks(vec2(ds - 0.9, bar.y + (hash12(vec2(nth, vOwnNo)) - 0.5) * half_ * 0.6), mod(nth + floor(vOwnNo * 512.0) * 8.0, 4096.0), px, groove);
      a = mix(a, vec3(0.2, 0.18, 0.15), m * 0.6);
      tilt += groove * 0.35;
    }
    a = mix(a, BARE, bare);
    rough = mix(rough, 0.22, bare);
    a *= max(1.0 + g.x * 1.5, 0.1);
    vec3 bent = normalize(n + ts * tilt.x + ta * tilt.y), f0, diffuse;
    iron(a, f0, diffuse);
    vec3 F = f0 + (1.0 - f0) * pow(1.0 - clamp(dot(bent, v), 0.0, 1.0), 5.0) * (1.0 - 0.5 * rough);
    vec3 back = reflect(-v, bent);
    e *= mix(1.0, turned(n, bent), near);
    shine = near * (F * panoAt(vec3(back.x, abs(back.y), back.z), 3.0 + rough * 4.0) * (1.0 - 0.92 * roofCover(p, back)) + sky * 0.8 * f0);
    albedo = mix(albedo, diffuse, near);
    n = normalize(mix(n, bent, near));
  }
`,f0=`  vec3 col = albedo * e;
`;function p0(e,t,n,r,i,a=``){Object.assign(e.uniforms,{uRingInv:t.uRingInv,uWeathered:e.uniforms.uGrain,uGrain:{value:n}}),e.fragmentShader=o0(e.fragmentShader,[[`uniform float uGrain;`,`uniform float uWeathered;`],[` rain), uGrain);`,` rain), uWeathered);`],[`varying vec3 vOwn;
void main() {`,`varying vec3 vOwn;
${r}
${s0}
void main() {`],[f0,`${i}${f0}${a}`]])}function m0(e,t,n){return p0(e,t,n,c0,l0),e}function h0(e,t,n,r=.12){return p0(e,t,n,u0,d0,`  col += shine;
`),e.vertexShader=o0(e.vertexShader,[[`vec4(position, 1.0)`,`vec4(cut, 1.0)`],[`vN = normalize(mat3(m) * normal);`,`vN = normalize(mat3(modelMatrix) * (mat3(instanceMatrix) * (normal / size)));`],[`void main() {`,`attribute vec3 aIn;
${u0}
void main() {
  vec3 size = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
  vec3 cut = position - aIn * min(vec3(${r.toFixed(3)}), size * 0.3) / size, own = cut * size, face = abs(normal);
  // Along its longest side, and across whichever other side this face has.
  int runs = size.x > size.y && size.x > size.z ? 0 : size.y > size.z ? 1 : 2;
  int faces = face.x > 0.8 ? 0 : face.y > 0.8 ? 1 : face.z > 0.8 ? 2 : (runs + 1) % 3;
  int s = faces == runs ? (runs + 1) % 3 : runs, a = 3 - s - faces;
  vBar = vec4(own[s], own[a], 0.5 * size[a], size[s]);
  vRuns = mat3(modelMatrix) * instanceMatrix[s].xyz;
  vOwnNo = fract(dot(instanceMatrix[3].xyz, vec3(0.137, 0.0713, 0.319)));`]]),e}function g0(){let e=[],t=[],n=[],r=(e,t)=>({p:e.map(e=>e/2),i:e.map((e,n)=>n===t?0:e)}),i=(r,i)=>{let a=Math.hypot(...i),[o,s,c]=r.map(e=>e.p.map((t,n)=>t-e.i[n]*.1)),[l,u]=[s.map((e,t)=>e-o[t]),c.map((e,t)=>e-o[t])],d=(l[1]*u[2]-l[2]*u[1])*i[0]+(l[2]*u[0]-l[0]*u[2])*i[1]+(l[0]*u[1]-l[1]*u[0])*i[2]>0?r:[...r].reverse();for(let r=1;r+1<d.length;r++)for(let o of[d[0],d[r],d[r+1]])e.push(...o.p),t.push(...o.i),n.push(...i.map(e=>e/a))},a=[-1,1],o=e=>{let t=[0,0,0];for(let[n,r]of e)t[n]=r;return t};for(let e=0;e<3;e++){let[t,n]=[(e+1)%3,(e+2)%3];for(let s of a){i([[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,a])=>r(o([[e,s],[t,i],[n,a]]),e)),o([[e,s]]));for(let c of a){let a=r=>o([[e,s],[t,c],[n,r]]);i([r(a(-1),e),r(a(1),e),r(a(1),t),r(a(-1),t)],o([[e,s],[t,c]]))}}}for(let e of a)for(let t of a)for(let n of a)i([0,1,2].map(i=>r([e,t,n],i)),[e,t,n]);let s=new pe;return s.setAttribute(`position`,new j(e,3)),s.setAttribute(`normal`,new j(n,3)),s.setAttribute(`uv`,new j(new Float32Array(e.length/3*2),2)),s.setAttribute(`aIn`,new j(t,3)),s}var _0=Q.rows.length,v0=(Q.x1-Q.x0)/Q.sheets,y0=`
#define ROWS ${_0}
uniform mat3 uRingInv;
uniform vec3 uWall[ROWS];
const float X0 = ${Q.x0.toFixed(1)}, X1 = ${Q.x1.toFixed(1)}, HALF = ${Q.half.toFixed(1)}, SHEET = ${v0.toFixed(2)};
/** How strongly wall j gives back at x: silver where its sheet stands true, a dark window elsewhere. */
bool trueAt(int j, float x) { return (j == 1 || j == 2) && abs(x - ${((Ef.x0+Ef.x1)/2).toFixed(1)}) < ${((Ef.x1-Ef.x0)/2+.4).toFixed(1)}; }
`,b0=`
${S1}
${e0}
attribute float aRow;
varying float vRow;
void main() {
  vRow = aRow;
  mat4 m = modelMatrix * instanceMatrix;
  pane(m, position, normal, nearby((m * vec4(0.0, 0.0, 0.0, 1.0)).xyz));
}
`,x0=`
${t0}
${y0}
varying float vRow;
void main() {
  if (cutAway()) discard;
  if (max(abs(vL.x) - ${(v0/2-.17).toFixed(2)}, abs(vL.z) - ${(Q.half-.02).toFixed(2)}) > 0.0) {
    bool end = abs(vL.x) > ${(v0/2-.17).toFixed(2)};
    vec3 out_ = normalize(cross(dFdx(vP), dFdy(vP)));
    float across = abs(vL.y) < 0.199 ? vL.y * 2.5 + 0.5 : end ? (${(v0/2).toFixed(2)} - abs(vL.x)) * 5.0 : 0.5;
    gl_FragColor = vec4(airPath(cutEdge(vec2(end ? vL.z : vL.x, across), 0.4, eyeTo(), out_, transpose(uRingInv) * vec3(0.0, -uWall[int(vRow + 0.5)].z, uWall[int(vRow + 0.5)].y), uAmb * 1.4 + vec3(0.6, 0.8, 0.7), vRow * 0.21), vP), 1.0);
    return;
  }
  vec3 o = uRingInv * vP, d = uRingInv * eyeTo();
  // How the ray turns from pixel to pixel, and how far it has come: what a pixel covers on any pane follows from it.
  vec3 dx = dFdx(d), dy = dFdy(d);
  float gone = distance(vP, vec3(cameraPosition.x, uReflect > 0.5 ? 2.0 * uPlane - cameraPosition.y : cameraPosition.y, cameraPosition.z));
  int j = int(vRow + 0.5);
  vec3 col = vec3(0.0), left = vec3(1.0);
  for (int i = 0; i < 6; i++) {
    vec3 wall = uWall[j];
    vec3 n = vec3(0.0, -wall.z, wall.y);
    float u = dot(o.yz - vec2(wall.x, 0.0), wall.yz);
    float along = o.x - X0, sheet = floor(along / SHEET), at = (fract(along / SHEET) - 0.5) * SHEET;
    bool silver = trueAt(j, o.x);
    float c = abs(dot(d, n));
    if (i > 0 && (abs(u) > HALF - 0.1 || abs(at) > SHEET * 0.5 - 0.3)) {
      // The frame between the sheets, and the lit edge of the glass inside it.
      col += left * (abs(u) > HALF - 0.1 && abs(u) < HALF + 0.35 ? vec3(0.08, 0.3, 0.22) : vec3(0.035, 0.037, 0.04) * (0.6 + 1.2 * noise2(vec2(o.x, u) * 0.4))) * uAmb;
      left = vec3(0.0);
      break;
    }
    float own = float(j) * 5.0 + sheet;
    vec2 q = vec2(at, u) + vec2(own * 37.0, own * 91.0);
    vec2 par = vec2(d.x, dot(d.yz, wall.yz)) / max(c, 0.1);
    float river = (fract(own * 0.618) - 0.5) * 16.0 + dot(vec2(own * 37.0, own * 91.0), vec2(sin(0.6), -cos(0.6)));
    // Only the first pane is seen as sharp as the screen; the later ones are far down the street.
    float facing = (dot(d, n) < 0.0 ? -1.0 : 1.0) * max(c, 0.02);
    vec3 sx = gone * (dx - d * dot(dx, n) / facing), sy = gone * (dy - d * dot(dy, n) / facing);
    vec3 em = starfield(q, par, silver ? vec2(0.25, 0.10) : vec2(1.9, 0.55), vec3(river, 13.0, 0.6), 1.3, vec2(sx.x, dot(sx.yz, wall.yz)), vec2(sy.x, dot(sy.yz, wall.yz)));
    float give = silver ? 0.82 + 0.15 * schlick(c, 0.03) : 0.20 + 0.3 * schlick(c, 0.03);
    col += left * em * (1.0 - give);
    left *= give * (silver ? vec3(0.80, 0.93, 0.90) : vec3(0.36, 0.62, 0.56));
    if (max(left.g, left.b) < 0.02) break;
    // Old glass is not quite flat.
    vec2 w = (vec2(noise2(vec2(at, u) * 0.25 + own * 3.0), noise2(vec2(u, at) * 0.25 + own * 5.0)) - 0.5) * 0.006;
    n = normalize(n * sign(-dot(n, d)) + vec3(w.x, wall.y * w.y, wall.z * w.y));
    d = reflect(d, n);
    dx = reflect(dx, n);
    dy = reflect(dy, n);
    // On to the next wall, up or down the lens, if the ray meets it before it leaves the street.
    int k = d.y > 0.0 ? j + 1 : j - 1;
    if (k >= 0 && k < ROWS) {
      vec3 next = uWall[k];
      vec2 m = vec2(-next.z, next.y);
      float s = dot(vec2(next.x, 0.0) - o.yz, m) / dot(d.yz, m);
      vec3 h = o + d * s;
      if (s > 0.0 && abs(dot(h.yz - vec2(next.x, 0.0), next.yz)) < HALF + 1.4 && h.x > X0 && h.x < X1) {
        o = h;
        gone += s;
        j = k;
        continue;
      }
    }
    // Out of the street: down to the sea far below, up to the evening, or along to the rim's stone.
    vec3 r = transpose(uRingInv) * d;
    vec3 out_ = evening(r, 3.0);
    // The low sun's own blaze is held down, as in a dark window.
    out_ = mix(vec3(dot(out_, vec3(0.33))), out_, 0.45);
    out_ *= min(1.0, 1.1 / max(out_.r, 1e-3));
    if (r.y < 0.0) { vec3 sea = vP + r * (vP.y / -r.y); out_ = hazeTo(out_, vP, vec3(sea.x, 0.0, sea.z)); }
    if (d.x > 0.0 && abs(o.z + d.z * (1400.0 - o.x) / max(d.x, 0.01)) < 45.0 && abs(d.y) < 0.6 * d.x) out_ = vec3(0.2, 0.185, 0.16) * uAmb;
    col += left * out_;
    left = vec3(0.0);
    break;
  }
  col += left * vec3(0.006, 0.02, 0.014);
  gl_FragColor = vec4(airPath(col, vP), 1.0);
}
`,S0=`
uniform mat3 uRingInv;
uniform vec3 uShows;       // the wall: up the plane, and which way its sheets run
uniform mat4 uSeen;        // world to clip
uniform float uReversedZ;
uniform float uThrough;    // what is left of it after so many mirrors
uniform float uSilver;     // 1 where the wall has a true sheet
void showImage(out float share) {
  vec3 e = uRingInv * cameraPosition, p = uRingInv * vSeen;
  vec2 m = vec2(-uShows.z, uShows.y);
  float a = dot(e.yz - vec2(uShows.x, 0.0), m), b = dot(p.yz - vec2(uShows.x, 0.0), m);
  if (a * b >= 0.0 || abs(a) < 0.3) discard;
  a -= sign(a) * 0.21;  // the face of the glass toward the eye
  b -= sign(a) * 0.21;
  float s = a / (a - b);
  vec3 h = mix(e, p, s);
  float off = abs(dot(h.yz - vec2(uShows.x, 0.0), uShows.yz));
  float at = (fract((h.x - ${Q.x0.toFixed(1)}) / ${v0.toFixed(2)}) - 0.5) * ${v0.toFixed(2)};
  if (off > ${(Q.half-.1).toFixed(1)} || h.x < ${Q.x0.toFixed(1)} || h.x > ${Q.x1.toFixed(1)} || abs(at) > ${(v0/2-.3).toFixed(2)}) discard;
  bool silver = uSilver > 0.5 && abs(h.x - ${((Ef.x0+Ef.x1)/2).toFixed(1)}) < ${((Ef.x1-Ef.x0)/2+.4).toFixed(1)};
  share = silver ? 0.96 : 0.22 * uThrough * uThrough;
  // The image lies on the wall a hair before it, the nearer of two images nearer still.
  float hair = 0.02 + 0.2 / (1.0 + 0.02 * distance(cameraPosition, vSeen));
  vec4 clip = uSeen * vec4(mix(cameraPosition, vSeen, s * (1.0 - hair / max(s * distance(cameraPosition, vSeen), 1.0))), 1.0);
  float z = clip.z / clip.w;
  gl_FragDepth = uReversedZ > 0.5 ? z : z * 0.5 + 0.5;
}
`,C0=class{places;group=new F;images=new F;walls;parts=[];echoes=[];constructor(e,t,n,r){this.places=t,this.group.name=`bays`,this.walls=Q.rows.map(e=>new R(e,9,9));let i=(e,t,n,r,i)=>new D().compose(new R(e,0,t),new ce,new R(n,r,i)),a=[],o=[],s=(Q.x0+Q.x1)/2,c=Q.x1-Q.x0;for(let e=0;e<_0;e++){for(let t=0;t<Q.sheets;t++){a.push([e,new D().makeTranslation(Q.x0+v0*(t+.5),0,0)]),o.push([e,i(Q.x0+v0*t,0,.5,.9,28)]);for(let n of[-14.6,14.6])for(let r of[0,1,2,3])o.push([e,i(Q.x0+v0*(t+(r+.5)/4),n,v0/4-.05,1.6,1.6)])}for(let t of[s-c/2-1.5,s+c/2+1.5])o.push([e,i(t,0,6,5,7)])}let l=new C(v0-.3,.4,2*Q.half);l.setAttribute(`aRow`,new yt(new Float32Array(a.map(([e])=>e)),1));let u=r0(h0(p(e,{albedo:[.1,.105,.11],sheen:.2,grain:.6}),t,r,.09),t);this.part(l,n0(e,{...t,uWall:{value:this.walls}},b0,x0),a),this.part(g0(),u,o),Q.rows.forEach((e,t)=>this.turn(t,ep(t)));let d={value:new D},f=n.near.material.uniforms.uPart;for(let r of[3,2,1])for(let i of[0,1]){let a={value:new R},o={value:0},s={value:new D},c={value:new R},l=r===1?n.near:n.far,u=new A(l.geometry,w0(l,{...t,uShows:a,uSeen:d,uSilver:o,uUnfold:s,uCamCore:c,uReversedZ:e.uReversed,uThrough:{value:.85**r}}));u.material.userData.small=!0,u.morphTargetInfluences=l.morphTargetInfluences,u.matrixAutoUpdate=!1,u.frustumCulled=!1,u.renderOrder=10-r,u.onBeforeRender=(e,t,r)=>{d.value.multiplyMatrices(r.projectionMatrix,r.matrixWorldInverse);let i=new D().multiplyMatrices(n.near.matrixWorld,f.value[0]).invert();c.value.setFromMatrixPosition(r.matrixWorld).applyMatrix4(s.value).applyMatrix4(i)},this.images.add(u),this.echoes.push({mesh:u,first:i,mirrors:r,shows:a,silver:o,unfold:s})}this.images.visible=!1,n.object.add(this.images)}part(e,t,n){let r=new L(e,t,n.length);r.frustumCulled=!1,this.group.add(r),this.parts.push({mesh:r,row:n.map(([e])=>e),local:n.map(([,e])=>e)})}turn(e,t){let n=this.walls[e],[r,i]=[-Math.sin(t),Math.cos(t)];if(Math.abs(n.y-r)+Math.abs(n.z-i)<1e-6)return;n.set(Q.rows[e],r,i);let a=new D().compose(new R(0,Q.rows[e],0),new ce().setFromEuler(new cn(t,0,0)),new R(1,1,1));for(let{mesh:t,row:n,local:r}of this.parts)n.forEach((n,i)=>n===e&&t.setMatrixAt(i,a.clone().multiply(r[i]))),t.instanceMatrix.needsUpdate=!0}meet(e,t){let n=e.near,r=t.clone().invert(),i=new R().setFromMatrixPosition(n.matrixWorld).applyMatrix4(r),a=this.walls.findIndex((e,t)=>t<_0-1&&i.y>e.x&&i.y<this.walls[t+1].x),o=this.places.uStill.value>.5&&a>=0&&Math.abs(i.z)<22&&i.x>Q.x0-20&&i.x<Q.x1+20;if(this.images.visible=o,!o)return;let s=[this.walls[a],this.walls[a+1]],c=s.map(e=>{let n=new R(0,-e.z,e.y),i=n.y*e.x;return t.clone().multiply(new D().set(1,0,0,0,0,1-2*n.y*n.y,-2*n.y*n.z,2*i*n.y,0,-2*n.y*n.z,1-2*n.z*n.z,2*i*n.z,0,0,0,1)).multiply(r)});for(let{mesh:e,first:t,mirrors:r,shows:i,silver:o,unfold:l}of this.echoes){let u=new D;for(let e=0;e<r;e++)u.multiply(c[(t+e)%2]);l.value.copy(u).invert(),e.matrix.copy(n.matrixWorld).invert().multiply(u).multiply(n.matrixWorld),e.matrixWorldNeedsUpdate=!0,i.value.copy(s[t]),o.value=+(a+t===1||a+t===2)}}};function w0(e,t){let n=e.material,r=(e,t)=>t.reduce((e,[t,n])=>{if(!e.includes(t))throw Error(`The Voyager's shader has no "${t}" for its images to change.`);return e.replace(t,n)},e),i=`if (uReflect > 0.5) { vP.y = 2.0 * uPlane - vP.y; vN.y = -vN.y; }`,a=`vec3 v = normalize(E - vP);`;return new ct({defines:n.defines,side:n.side,transparent:!0,uniforms:{...n.uniforms,...t},vertexShader:r(n.vertexShader,[[`void main() {`,`uniform mat4 uUnfold;
void main() {`],[i,`${i}
  vP = (uUnfold * vec4(vP, 1.0)).xyz;
  vN = normalize(mat3(uUnfold) * vN);`]]),fragmentShader:r(n.fragmentShader,[[`void main() {`,`uniform mat4 uUnfold;
${S0}
void main() {
  float imageShare;
  showImage(imageShare);`],[a,`E = (uUnfold * vec4(E, 1.0)).xyz;
  ${a}`],[`gl_FragColor = vec4(hazeTo(col, cameraPosition, vSeen), 1.0);`,`gl_FragColor = vec4(hazeTo(col, cameraPosition, vSeen) * uThrough * vec3(0.9, 1.0, 0.97), imageShare);`]])})}var T0=`
float shoreAt(float x, float seed, float t0) {
  float wander = noise2(vec2(x * 0.045, seed * 7.7)) * 0.75 + noise2(vec2(x * 0.17, seed * 3.3 + 4.0)) * 0.3;
  return min(t0, ${X.toFixed(1)} + 1.5) - 0.2 - 3.4 * wander;
}
/** along: metres from the west end. torn: 1 broken at its east end, -1 at its west. */
float inWater(float along, float t, float len, float seed, float t0, float torn) {
  float w = shoreAt(along, seed, t0) - t;
  if (torn != 0.0) {
    float end = torn > 0.0 ? len - along : along;
    w = min(w, (end - 11.0 - 6.0 * noise2(vec2(t * 0.16, seed * 9.1))) * 0.7);
  }
  return w;
}
`,E0=`
varying vec4 vLake;
varying vec2 vMore;
`,ev=`
attribute vec4 aLake;
attribute vec2 aMore;
uniform sampler2D uNoise2;
float noise2(vec2 p) { return texture(uNoise2, p * 0.125).r; }
${S1}
${e0}
${E0}
${T0}
void lake(vec3 local, vec3 normal) {
  vLake = aLake;
  vMore = aMore;
  mat4 m = modelMatrix * instanceMatrix;
  pane(m, local, normal, nearby((m * vec4(aLake.x * 0.5, 0.0, 0.0, 1.0)).xyz));
}
`,tv=`
uniform mat3 uRingInv;
vec3 around(vec3 p, vec3 r, float t, float over, float lod) {
  // The next pane up: its low edge 8 m north and 20.6 m over the middle of this one, its underside dark.
  if (over > 0.0 && r.y > 0.0) {
    float north = t - r.z / r.y * 20.0;
    float px = 0.05 + fwidth(north);
    float under = smoothstep(8.1 - px, 8.1 + px, north) * (1.0 - smoothstep(over > 1.5 ? 200.0 : 40.9 - px, over > 1.5 ? 400.0 : 40.9 + px, north));
    if (under > 0.0) {
      float lip = 1.0 - smoothstep(1.4, 1.6 + px, north - 8.1);
      vec3 dark = mix(vec3(0.006, 0.02, 0.014), vec3(0.05, 0.17, 0.13) * uAmb, lip);
      return mix(evening(r, lod), dark, under);
    }
  }
  // The rim's inner face, a cylinder about the ring's own axis.
  vec3 pr = uRingInv * p, rr = uRingInv * r;
  vec2 o = pr.xy - vec2(0.0, 500.0);
  float a = dot(rr.xy, rr.xy), b = dot(o, rr.xy), c = dot(o, o) - 1410.0 * 1410.0;
  float s = (-b + sqrt(max(b * b - a * c, 0.0))) / max(a, 1e-5);
  float n = pr.z + rr.z * s;
  if (abs(n) < 47.0) {
    vec3 h = pr + rr * s;
    vec3 inward = transpose(uRingInv) * vec3(-(h.xy - vec2(0.0, 500.0)) / 1410.0, 0.0);
    float th = atan(h.x, h.y - 500.0) * 1410.0;
    vec3 stone = vec3(0.4, 0.375, 0.33) * mix(0.6, 1.2, fbm2(vec2(th, n) * 0.06));
    return stone * (uSunCol * max(dot(inward, uSunDir), 0.0) * 0.9 + uAmb * 0.45);
  }
  return evening(r, lod);
}
`,nv=`
/** Metres back from the water's edge, bent into lobes behind the first lip, which lies along the water; in shelves. */
float shelves(vec2 q, float back) {
  float lobes = (noise2(q * vec2(0.42, 0.6)) - 0.5) * 1.5 + (noise2(q * vec2(1.5, 1.9) + 3.0) - 0.5) * 0.42 + (noise2(q * 5.0 + 7.0) - 0.5) * 0.07;
  float g = back + lobes * smoothstep(0.02, 0.7, back);
  // Some waters stood long and some not: broad shelves and narrow ones.
  return (g + 0.2 * smoothstep(0.0, 1.0, back) * sin(g * 3.1 + 6.0 * noise2(vec2(q.x * 0.03, 8.0)))) / 0.7 + 0.06;
}
/** How many shelves the shore has at x: here a bank of them, there none. */
float shelvesAt(float x, float seed) {
  float n = noise2(vec2(x * 0.045, seed * 13.0)) * 0.7 + noise2(vec2(x * 0.19, seed * 5.0 + 2.0)) * 0.3;
  return 11.0 * smoothstep(0.34, 0.72, n) - 0.8;
}
`,rv=`
${t0}
${E0}
${T0}
${tv}
${nv}
void main() {
  if (cutAway()) discard;
  vec3 v = eyeTo(), n = normalize(vN);
  if (abs(vL.y) < 0.249 || abs(vL.z) > ${(X-.01).toFixed(2)}) {
    vec2 at = vec2(abs(vL.z) > ${(X-.01).toFixed(2)} ? vL.x : vL.z, 0.5 - vL.y * 2.0);
    vec3 light = uAmb + uSunCol * max(dot(n, uSunDir), 0.0);
    gl_FragColor = vec4(airPath(cutEdge(at, 0.5, v, n, vec3(0.0, -1.0, 0.0), light, vLake.w), vP), 1.0);
    return;
  }
  float t = -vL.z;
  float c = abs(dot(v, n));
  vec3 side = (v + n * sign(-dot(v, n)) * c) / max(c, 0.1);
  vec3 col = lensSky(uRingInv * vP, vec2(side.x, -side.z * 1.25));
  vec3 r = reflect(v, n * sign(-dot(v, n)));
  if (n.y < 0.0) col *= 0.6;
  col = mix(col, vec3(0.55, 0.8, 0.7) * around(vP, r, t, n.y > 0.0 ? vMore.y : 0.0, 4.0), 0.02 + 0.22 * schlick(c, 0.02));
  if (n.y > 0.0) {
    float shore = -inWater(vL.x, t, vLake.x, vLake.w, vLake.z, vMore.x);
    // The film the last rain left above the shore: it darkens the glass and shines.
    float film = smoothstep(6.0, 0.0, shore) * smoothstep(0.35, 0.65, noise2(vec2(vL.x * 0.09, t * 0.2) + 30.0));
    col = mix(col, around(vP, r, t, vMore.y, 2.0), film * 0.5 * schlick(c, 0.02));
    // Each water that has stood here higher has drawn its line on the glass in salt,
    float g = shelves(vec2(vL.x, t), shore), px = fwidth(g);
    // sharp on its dry side, and washed out toward the water.
    float own = floor(g * 0.4), line_ = fract(g * 0.4);
    float salt = pow(line_, 5.0) * (1.0 - smoothstep(1.0 - 0.4 * px, 1.0, line_)) * smoothstep(0.7, 0.2, px) * smoothstep(7.0, 0.5, own) * smoothstep(0.3, 0.7, noise2(vec2(vL.x * 0.21, own * 3.0)));
    // The low bar's shadow side has stayed wet: what grew there is only a stain.
    float damp = 0.8 * smoothstep(1.3, 0.0, ${X.toFixed(1)} - t - 0.8 * noise2(vec2(vL.x * 0.4, 1.0)));
    vec3 light = uAmb + uSunCol * max(dot(n, uSunDir), 0.0) * shadowVis(vP + n * 2.0);
    col = mix(col, vec3(0.3, 0.29, 0.24) * light, 0.3 * salt);
    col = mix(col, vec3(0.03, 0.028, 0.024) * light, damp);
  }
  gl_FragColor = vec4(airPath(col, vP), 1.0);
}
`,iv=`
${t0}
${E0}
${T0}
${tv}
uniform sampler2D uFloor;
uniform mat4 uFloorVP;
uniform float uFloorOn;
uniform float uLakeY;   // the lake that has a mirror of its own: the one the Voyager is on
varying vec4 vFalls;
/** Rings running out from where a thread of rain comes down. */
vec2 rings(vec2 q, float at, float seed) {
  if (at <= 0.0) return vec2(0.0);
  vec2 d = q - vec2(at, -5.9);
  float l = length(d);
  if (l > 9.0) return vec2(0.0);
  float w = 0.0;
  for (int i = 0; i < 3; i++) {
    float age = fract(uTime * 0.45 + float(i) * 0.333 + seed * 5.0);
    float e = l - age * 9.0;
    w += cos(e * 6.0) * exp(-e * e * 3.0) * (1.0 - age) * (1.0 - age);
  }
  return d / max(l, 0.2) * w * 0.05 * smoothstep(9.0, 5.0, l);
}
void main() {
  if (cutAway()) discard;
  float t = -vL.z;
  float w = inWater(vL.x, t, vLake.x, vLake.w, vLake.z, vMore.x);
  if (w < 0.0) discard;
  vec3 v = eyeTo();
  float px = length(fwidth(vP.xz));
  // A breath of air on it, no more.
  vec2 g = (vec2(noise2(vP.xz * 0.5 + uTime * 0.05), noise2(vP.zx * 0.5 - uTime * 0.04 + 5.0)) - 0.5) * 0.006;
  g += (vec2(noise2(vP.xz * 2.6 + uTime * 0.11), noise2(vP.zx * 2.6 + 2.0)) - 0.5) * 0.004 * (1.0 - smoothstep(0.1, 0.4, px));
  g += rings(vL.xz, vFalls.x, 0.1) + rings(vL.xz, vFalls.y, 0.4) + rings(vL.xz, vFalls.z, 0.7);
  // It climbs a little where it meets the shore and the curb.
  g.y += 0.10 * exp(-w * 5.0);
  vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
  float c = max(dot(-v, n), 0.0);
  vec3 r = reflect(v, n);
  r.y = abs(r.y);
  float mine = uFloorOn * step(abs(vP.y - uLakeY), 0.3) * (1.0 - uReflect);
  vec3 sky = vec3(0.0);
  if (mine < 1.0) sky = around(vP, r, t, vMore.y, 1.0);
  if (mine > 0.0) {
    vec3 x = r * 120.0;
    vec4 clip = uFloorVP * vec4(vP.x + x.x, vP.y - x.y, vP.z + x.z, 1.0);
    sky = mix(sky, textureLod(uFloor, clamp(clip.xy / max(clip.w, 1e-3) * 0.5 + 0.5, 0.002, 0.998), 0.0).rgb, mine);
  }
  // Down through the water, bent, to the glass or to the pane's own thick edge at the curb.
  vec3 d = refract(v, n, 1.0 / 1.333);
  float deep = max((vLake.z - t) * sin(vLake.y), 0.02);
  float go = deep / max(-d.y, 0.2);
  vec3 hit = vP + d * go;
  float th = t - d.z * go;
  vec3 under = lensSky(uRingInv * hit, vec2(d.x, -d.z * 1.25) / max(-d.y, 0.2));
  float wall = ${(-X+.85).toFixed(2)};
  under = mix(under, vec3(0.1, 0.34, 0.27) * uAmb * (0.8 + 0.4 * noise2(hit.xy)), smoothstep(wall + fwidth(th), wall, th));
  under *= mix(vec3(1.0), vec3(0.86, 0.95, 0.92), min(deep, 1.0));
  // Fine dust has gathered in the shallows.
  under = mix(under, vec3(0.05, 0.052, 0.04) * uAmb, 0.45 * exp(-w * 0.9));
  vec3 col = mix(under, sky, min(schlick(c, 0.03) * 1.2, 1.0));
  gl_FragColor = vec4(airPath(col, vP), 1.0);
}
`,av=`
${ev}
${nv}
varying float vMost;
void main() {
  // From a hand's breadth under the water back over the dry glass, and as high as its shelves are by then.
  float x = position.x * aLake.x, back = mix(-0.35, 6.0, position.z + 0.5);
  float t = shoreAt(x, aLake.w, aLake.z) + back;
  vMost = shelvesAt(x, aLake.w);
  if (aMore.x != 0.0) vMost -= 14.0 * smoothstep(24.0, 12.0, aMore.x > 0.0 ? aLake.x - x : x);
  float drowned = max(aLake.z - t, 0.0) * sin(aLake.y);
  float g = clamp(back / 0.7, -0.5, max(vMost, 0.0));
  lake(vec3(x, 0.25 + drowned * smoothstep(-0.35, 0.1, back) + 0.045 * g + 0.03, -t), vec3(0.0, 1.0, 0.0));
}
`,ov=`
${t0}
${E0}
${T0}
${tv}
${nv}
varying float vMost;
void main() {
  if (cutAway()) discard;
  vec2 q = vec2(vL.x, -vL.z);
  float back = q.y - shoreAt(q.x, vLake.w, vLake.z);
  float g = shelves(q, back), px = max(fwidth(g) * 0.7, 1e-4);
  float shelf = floor(g), r = fract(g);
  // The last shelf dies out in tongues.
  float left = vMost - g + 2.2 * (noise2(vec2(q.x * 0.8, 4.0)) - 0.5);
  if (left < 0.0 || q.y > ${(X-.55).toFixed(2)}) discard;
  vec3 v = eyeTo(), n0 = normalize(vN);
  // Its own slope, taken a few hands apart when it is far.
  float e = max(0.02, px);
  float gx = shelves(q + vec2(e, 0.0), back + shoreAt(q.x, vLake.w, vLake.z) - shoreAt(q.x + e, vLake.w, vLake.z));
  float gt = shelves(q + vec2(0.0, e), back + e);
  float near = 1.0 - smoothstep(0.025, 0.11, px);
  vec2 to = vec2(gx - g, gt - g) / e;     // shelves a metre, toward the dry
  float steep = near * mix(-0.06, 0.55 * (1.0 - r / 0.16), step(r, 0.16));
  // Fine ridges, laid down season by season along the lip.
  float fine = 1.0 - smoothstep(0.004, 0.016, px);
  float season = r * (6.0 + 5.0 * noise2(q * 0.11 + shelf)) + 2.4 * noise2(q * 0.7 + shelf) + 0.5 * noise2(q * 3.1);
  float ridge = smoothstep(0.25, 0.7, noise2(q * vec2(0.5, 1.1) + shelf * 3.0)) * smoothstep(0.12, 0.35, r);
  steep += 0.018 * cos(season * 6.2832) * fine * ridge;
  vec3 bent = normalize(n0 - vec3(to.x, 0.0, -to.y) * steep);
  float own = hash12(vec2(shelf, vLake.w * 91.0));
  // Wet and near black at the water, its old high shelves dry and paler.
  float dry = smoothstep(1.0, 6.0, shelf + 2.0 * noise2(q * 0.5));
  vec3 alb = own < 0.4 ? vec3(0.040, 0.015, 0.015) : own < 0.72 ? vec3(0.013, 0.026, 0.021) : vec3(0.042, 0.026, 0.012);
  alb = mix(alb, vec3(0.040, 0.043, 0.032) * (0.7 + 0.6 * own), dry * 0.8);
  alb *= 0.75 + 0.5 * noise2(q * 1.3 + own * 9.0);
  alb *= 1.0 - 0.3 * fine * smoothstep(0.0, 0.9, sin(season * 6.2832)) * ridge;
  // The lip is thin and drinks salt with the rain: a pale hem.
  float hem = (1.0 - smoothstep(0.035, 0.05 + px, abs(r - 0.15))) * step(0.5, shelf);
  alb = mix(alb, vec3(0.30, 0.27, 0.21), hem * (0.2 + 0.3 * dry) * (1.0 - smoothstep(0.012, 0.05, px)));
  // Under the next lip it is dark.
  float shade = mix(1.0, 1.0 - 0.75 * smoothstep(0.78, 1.0, r) * step(0.4, left), near);
  vec3 sun = uSunCol * shadowVis(vP + n0 * 2.0);
  vec3 col = alb * (sun * max(dot(bent, uSunDir), 0.0) + uAmb * (0.6 + 0.4 * bent.y));
  // Low sun comes through the lip, red as through a hand.
  col += sun * vec3(0.16, 0.044, 0.016) * (1.0 - smoothstep(0.0, 0.2, r)) * pow(max(dot(v, uSunDir), 0.0), 3.0) * near;
  float c = max(dot(-v, bent), 0.0), wet = mix(1.0, 0.25, dry);
  vec3 back_ = reflect(v, bent);
  back_.y = abs(back_.y);
  vec3 sky = evening(back_, mix(2.5, 5.0, dry));
  col = mix(col, sky, wet * schlick(c, 0.045) * 0.85);
  // Beads along the lip, each a lens with the sky in it upside down, and a star.
  float seen = 1.0 - smoothstep(0.006, 0.02, px);
  if (seen > 0.0) {
    float cell = floor(q.x / 0.17), luck = hash12(vec2(cell, shelf + vLake.w * 50.0));
    float size = 0.026 + 0.036 * luck;
    float lie = abs(to.y) / max(length(to), 1e-3);  // 1 where the lip runs along the lake
    vec2 d = vec2((q.x - (cell + 0.5 + 0.35 * (fract(luck * 7.0) - 0.5)) * 0.17) / max(lie, 0.3), (r - 0.2) / max(length(to), 0.5));
    float l = length(d) / size;
    if (l < 1.0 && luck > 0.42 && lie > 0.55) {
      vec3 dome = normalize(vec3(d.x / size, sqrt(1.0 - l * l) + 0.15, -d.y / size));
      vec3 in_ = refract(v, dome, 0.67);
      vec3 glass = evening(vec3(-in_.x, abs(in_.y), -in_.z), 3.5) * vec3(0.24, 0.42, 0.36) * (0.25 + 0.75 * l * l) + lensSky(uRingInv * vP, in_.xz) * 0.5;
      glass = mix(glass, evening(reflect(v, dome), 2.0), schlick(max(dot(-v, dome), 0.0), 0.04));
      col = mix(col, glass, seen * (1.0 - smoothstep(0.9, 1.0, l)));
    }
  }
  col *= shade;
  // The clean wet line: what the water touches is black, and has the whole sky in it.
  col = mix(mix(alb * 0.25 * uAmb, sky, schlick(c, 0.06)), col, smoothstep(0.03, 0.07 + px, back));
  gl_FragColor = vec4(airPath(col, vP), 1.0);
}
`,sv=`
${S1}
${e0}
varying vec2 vEdge;
varying vec3 vOver;
void main() {
  mat4 m = modelMatrix * instanceMatrix;
  float long_ = length(instanceMatrix[0].xyz);
  bool lid = abs(normal.y) > 0.5;
  vEdge = vec2(abs(normal.x) > 0.5 ? position.z : (position.x + 0.5) * long_, 0.5 - (lid ? position.z : position.y));
  vOver = -normalize(m[lid ? 2 : 1].xyz);
  pane(m, position, normal, nearby(m[3].xyz));
}
`,cv=`
${t0}
varying vec2 vEdge;
varying vec3 vOver;
void main() {
  if (cutAway()) discard;
  vec3 v = eyeTo(), n = normalize(vN);
  vec3 light = uAmb + uSunCol * max(dot(n, uSunDir), 0.0) * shadowVis(vP + n * 2.0);
  vec3 col = cutEdge(vEdge, 1.6, v, n, vOver, light, 0.4);
  float f = schlick(abs(dot(v, n)), 0.03);
  gl_FragColor = vec4(airPath(mix(col, evening(reflect(v, n), 3.0), f * 0.5), vP), 1.0);
}
`,lv=`
${S1}
${e0}
attribute vec4 aFall;    // width at the top, how it widens, how long it falls, a number of its own
varying vec4 vFall;
varying vec2 vUv;
void main() {
  vFall = aFall;
  vUv = uv;
  pane(modelMatrix, position, vec3(0.0, 0.0, 1.0), nearby((modelMatrix * vec4(position, 1.0)).xyz));
}
`,uv=`
${t0}
varying vec4 vFall;
varying vec2 vUv;
void main() {
  if (cutAway()) discard;
  float down = vUv.y * vFall.z;
  // It speeds as it falls: the streaks stretch, and the thread breaks into beads.
  float fell = sqrt(max(down, 0.0) * 2.0 + 0.5);
  float across = vUv.x * vFall.x;
  float s = noise2(vec2(across * 7.0 + vFall.w * 40.0, (fell - uTime * 1.6) * 1.7)) * 0.6 + noise2(vec2(across * 19.0, (fell - uTime * 1.6) * 5.0)) * 0.4;
  // Too far to tell its strands apart, it is a veil.
  float veil = smoothstep(0.25, 0.8, max(fwidth(across) * 7.0, fwidth(fell) * 1.7));
  s = mix(s, 0.35 + 0.35 * noise2(vec2(across * 1.3 + vFall.w * 40.0, 0.5)), veil);
  float edge = 1.0 - abs(vUv.x * 2.0 - 1.0);
  float gone = 1.0 - smoothstep(0.35, 1.0, vUv.y) * step(40.0, vFall.z);
  float a = smoothstep(0.36 + 0.12 * vUv.y, 0.76, s) * smoothstep(0.0, 0.45 + 0.55 * veil, edge) * (0.9 - 0.5 * veil) * gone;
  vec3 v = eyeTo();
  float through = pow(max(dot(v, uSunDir), 0.0), 6.0);
  vec3 col = vec3(0.8, 0.82, 0.85) * (1.1 * uAmb + uSunCol * (0.28 + 1.4 * through));
  gl_FragColor = vec4(airPath(col, vP), a);
}
`;function dv(){return new C(1,.5,2*X,1,1,14).translate(.5,0,0)}var fv=[[626,303,597],[626,3,297],[658,3,297],...[370,402,434].flatMap(e=>[303,603].map(t=>[e,t,t+294]))],pv=class{group=new F;great;floors;lakeY={value:-1};still;constructor(e,t,n){this.still=t.uStill,this.group.name=`lakes`;let r=new ce().setFromEuler(new cn(tp,0,0)),i=Z.map(e=>new D().compose(new R(e.x0,e.s,e.n),r,new R(1,1,1))),a=Z.map(e=>new D().makeRotationX(e.slope)),o=Z.map(e=>(e.s*7+e.x0*3+6e3)%101/101),s=new Float32Array(Z.flatMap((e,t)=>[e.x1-e.x0,e.slope,-X+1.025/Math.sin(e.slope),o[t]])),c=e=>Z.some(t=>t.s===e.s+32&&t.x0<e.x1&&t.x1>e.x0),l=new Float32Array(Z.flatMap(e=>[e.torn===`east`?1:e.torn===`west`?-1:0,c(e)?1:e.id===`landing`?0:2])),u=new Float32Array(Z.flatMap(e=>{let t=wf.filter(t=>t.from.s===e.s+32&&t.x>e.x0&&t.x<e.x1).sort((e,t)=>t.wide-e.wide).map(t=>t.x-e.x0);return[t[0]??0,t[1]??0,t[2]??0,0]})),d=(e,t,n)=>{e.setAttribute(`aLake`,new yt(s,4)),e.setAttribute(`aMore`,new yt(l,2));let r=new L(e,t,Z.length);return Z.forEach((e,t)=>r.setMatrixAt(t,n(t))),this.add(r),r},f=e=>i[e].clone().multiply(a[e]),p=d(dv(),n0(e,{...t},`${ev}
      void main() {
        vec3 q = vec3(position.x * aLake.x, position.y - 0.25, position.z);
        // Glass breaks straight, in a few long cracks.
        float end = aMore.x > 0.0 ? position.x : 1.0 - position.x;
        if (aMore.x != 0.0 && end > 0.5) q.x -= aMore.x * 9.0 * abs(fract(position.z * 0.071 + aLake.w * 3.0) - 0.5) * (1.0 + sin(position.z + aLake.w * 40.0));
        lake(q, normal);
        vL.y = position.y;
      }`,rv),f),m=new et(1,1,260,8).rotateX(-Math.PI/2).translate(.5,0,0);d(m,n0(e,{...t},av,ov,2),f).renderOrder=1;let h=new et(1,2*X-.8,1,1).rotateX(-Math.PI/2).translate(.5,0,0);h.setAttribute(`aFalls`,new yt(u,4));let g=d(h,n0(e,{...t,uLakeY:this.lakeY},`${ev}
attribute vec4 aFalls;
varying vec4 vFalls;
void main() { vFalls = aFalls; lake(vec3(position.x * aLake.x, 0.0, position.z), normal); }`,iv),e=>i[e].clone().multiply(new D().makeTranslation(0,-X*Math.sin(Z[e].slope)+1.025,0)));this.great=[p,g],this.iron(e,t,n,i,a),this.threads(e,t),this.floors=Z.map(e=>{let t=xf(e),n=(e.x0+e.x1)/2,r=new R(n,t,-(e.s*Math.sin(wn)-e.n*Math.cos(wn)));return{lake:e,floor:{y:t,over:new wt(r,r),near:260}}})}add(e){e.frustumCulled=!1,this.group.add(e)}iron(e,t,n,r,i){let a=[],o=[],s=[],c=(e,t,n,r,i,a)=>new D().compose(new R(e,t,n),new ce,new R(r,i,a));Z.forEach((e,t)=>{let n=r[t].clone().multiply(i[t]),l=e.x1-e.x0,u=(e,t)=>e.push(n.clone().multiply(t)),[d,f]=e.torn===`west`?[12,l]:[0,l-(e.torn?12:0)];for(let e=d;e<f-1;e+=12){let t=Math.min(12,f-e);u(a,c(e+t/2,.3,X,t-.06,1.9,1.1))}u(a,c((d+f)/2,0,-X,f-d,1.2,1)),u(s,c(l/2,0,X,l,1.6,1.6)),e.torn!==`west`&&(u(a,c(-1,-.6,0,3.2,5,6)),u(o,c(-1,1.6,0,2.2,1.2,4))),e.torn!==`east`&&(u(a,c(l+1,-.6,0,3.2,5,6)),u(o,c(l+1,1.6,0,2.2,1.2,4)));for(let e=30;e<l-15;e+=30)u(a,c(e,-.75,0,.35,.5,32))});for(let[e,t,n]of fv)s.push(c((t+n)/2,e-X,0,n-t,1.6,1.6));let l=[[a,g0(),r0(h0(p(e,{albedo:[.05,.052,.056],sheen:.22,grain:.5}),t,n,.09),t)],[o,new C(1,1,1),r0(p(e,{albedo:[.42,.4,.36],grain:.8}),t)],[s,new C(1,1,1),n0(e,{...t},sv,cv)]];for(let[e,t,n]of l){let r=new L(t,n,e.length);e.forEach((e,t)=>r.setMatrixAt(t,e)),this.add(r)}}threads(e,t){let n=[],r=[],i=[],a=[],o=(e,t,o,s,c,l)=>{let u=n.length/3,d=t.distanceTo(o);for(let f=0;f<=8;f++){let p=f/8;for(let[a,u]of[[0,t],[1,o]]){let t=u.clone().addScaledVector(s,Math.sqrt(p)).add(new R((a-.5)*d*.6*p,-c*p,0)).applyMatrix4(e);n.push(t.x,t.y,t.z),r.push(a,p),i.push(d,0,c,l)}f<8&&a.push(u+2*f,u+2*f+1,u+2*f+3,u+2*f,u+2*f+3,u+2*f+2)}},s=new ce().setFromEuler(new cn(tp,0,0)),c=e=>new D().compose(new R(0,e.s,e.n),s,new R(1,1,1)),l=e=>new R(0,-X*Math.sin(e.slope)+hf*.8,X*Math.cos(e.slope)+.7);wf.forEach(({from:e,x:t,wide:n},r)=>{let i=l(e);o(c(e),new R(t-n/2,i.y,i.z),new R(t+n/2,i.y,i.z),new R(0,0,2.2),20,r*.37%1)});for(let e of Z){if(!e.torn)continue;let t=l(e),n=e.torn===`east`?e.x1-9:e.x0+9;o(c(e),new R(n,t.y-.4,t.z-9),new R(n,t.y-.6,t.z-1),new R(e.torn===`east`?9:-9,0,2),95,e.s*.13%1)}let u=new pe;u.setAttribute(`position`,new j(n,3)),u.setAttribute(`uv`,new j(r,2)),u.setAttribute(`aFall`,new j(i,4)),u.setIndex(a);let d=n0(e,{...t},lv,uv,2);d.transparent=!0,d.depthWrite=!1;let f=new A(u,d);f.renderOrder=6,this.add(f)}nearness(e){let t=e.y*Math.sin(wn)+e.z*Math.cos(wn),n=e.y*Math.cos(wn)-e.z*Math.sin(wn),r=1-we.smoothstep(Math.max(Math.abs(e.x-1050)-150,Math.abs(n-546)-64,Math.abs(t)-15),0,30);return Math.max(r,we.smoothstep(t,-3,12))*(1-we.smoothstep(Math.hypot(e.x-500,n-700,t),600,1e3))*this.still.value}floorUnder(e){let t=null,n=30;for(let{lake:r,floor:i}of this.floors){let a=e.y-i.y;if(a<-1||e.x<r.x0-10||e.x>r.x1+10)continue;let o=Math.max(Math.abs(e.z-i.over.min.z)-X,0)+a;o<n&&([n,t]=[o,i])}return this.lakeY.value=t?.y??-1,t}},mv=[[2144,1490,243,147,21,10,11],[2136,1150,270,175,29,8,21],[1360,400,150,205,22,6,17],[240,-690,164,248,19,4,16],[-1040,650,215,420,26,9,20],[2130,1190,3.7,125,16,12,5],[1570,630,4.4,151,18,17,4],[758,-479,2.2,151,11,7,7],[342,-689,2.7,94,9,6,5]];function hv(e,t){let n=new pe,r=[],a=[];for(let e of[-1,1]){let n=t?[[0,.05,-.21,.62],[.05,.03,-.24,.23],[.22,0,-.14,.11],[.4,.04,-.01,.12],[.5,.1,.14,.17]]:[[0,0,-.14,.18],[.042,.02,-.08,.1],[.21,.108,-.1,.024],[.34,.08,-.04,.05],[.5,.04,.135,.14]];for(let[t,[i,o,s,c]]of n.entries()){let n=r.length/3;r.push(e*i,o,s,e*i,o,c),t&&a.push(n-2,n-1,n,n,n-1,n+1)}}n.setAttribute(`position`,new j(r,3)),n.setIndex(a);let o=new ct({uniforms:e,side:2,vertexShader:`uniform float uTime;
`+i.replace(`vec4 w = m * vec4(position, 1.0);`,`
      vec3 p = position;
      float stroke = uTime * ${t?`2.3`:`5.0`} + float(gl_InstanceID);
      p.y += abs(p.x) * sin(stroke - 4.0 * abs(p.x)) * ${t?`0.29`:`0.44 * smoothstep(0.3, 0.9, sin(stroke * 0.18))`};
      vec4 w = m * vec4(p, 1.0);
    `),fragmentShader:`
      ${ne}
      ${h}
      void main() {
        vec3 n = normalize(cross(dFdx(vP), dFdy(vP)));
        vec3 col = ${t?`vec3(0.055,0.18,0.19)`:`vec3(0.115,0.078,0.064)`} * (uAmb + uSunCol * max(0.0, dot(n,uSunDir)));
        gl_FragColor = vec4(airPath(col, vP), 1.);
      }`}),s=mv.reduce((e,n)=>e+(n[2]<10===t?n[6]:0),0),c=new L(n,o,s);return c.frustumCulled=!1,c}function gv(e,t){let n=hv(e,!1),r=hv(e,!0);t.add(n,r);let i=Tt(15),a=mv.flatMap(([e,t,n,r,a,o,s])=>Array.from({length:s},(s,c)=>{let l=r+o*((c%2?1:-1)*c*.48+i()),u=e*.01-o*(c*.79+i())/r,d=o*(.8+i()*.4);return{x:e,z:t,y:n,r:l,phase:u,rate:a/r,scale:new R(d,d,d)}})),o=new D,s=new D;return e=>{let t=0,i=0;for(let{x:c,z:l,y:u,r:d,phase:f,rate:p,scale:m}of a){let a=f+p*e,h=Math.sin(2.3*a+f+e*.46);o.makeRotationY(Math.PI-a).multiply(s.makeRotationZ(.17*h)).scale(m),o.setPosition(c+d*Math.cos(a),u*(1+.18*h),l+d*Math.sin(a)),u<10?r.setMatrixAt(i++,o):n.setMatrixAt(t++,o)}n.instanceMatrix.needsUpdate=r.instanceMatrix.needsUpdate=!0}}var _v=4.5,vv=22,yv=new k(34,18,6),bv=3.4,xv=[{x:760,z:-640,rx:520,rz:130,start:1.6,size:1,tow:0},{x:1e3,z:900,rx:850,rz:250,start:-.12,size:2.2,tow:12},{x:1500,z:-1950,rx:800,rz:320,start:4.5,size:2.2,tow:12}],Sv=24,Cv=46,wv=.42;function Tv(e=0){let t=vv/2,n=[],r=[],i=t=>{let n=.115*vv*Math.max(1-Math.abs(t)**2.3,0)**.95+.03,r=.034*vv*(Math.max(1-t*t,0)**.7+Math.abs(t)**3),i=.05*vv*Math.max(1-t*t,0)**.6+.02;return[[0,r+.15+e*Math.exp(-(((t-.1)/.22)**4))],[n*.95,r+.05],[n,r-.1],[n*.58,-i*.5],[0,-i],[-n*.58,-i*.5],[-n,r-.1],[-n*.95,r+.05]]};for(let e=0;e<=24;e++){let r=Math.sin((e/24-.5)*Math.PI);for(let[e,a]of i(r))n.push(r*t*(a>0?1:.92),a+.25,e)}for(let e=0;e<24;e++)for(let t=0;t<8;t++){let[n,i]=[e*8+t,e*8+(t+1)%8];r.push(n,i,n+8,i,i+8,n+8)}let a=n.length/3;for(let e of[.8,bv])for(let t=0;t<4;t++)n.push(-3+.09*Math.cos(t*Math.PI/2),e,.09*Math.sin(t*Math.PI/2));for(let e=0;e<4;e++){let[t,n]=[a+e,a+(e+1)%4];r.push(t,t+4,n,n,t+4,n+4)}let o=new pe;return o.setAttribute(`position`,new j(n,3)),o.setAttribute(`uv`,new j(Array(n.length/3*2).fill(0),2)),o.setIndex(r),o.computeVertexNormals(),o}var Ev=class{group=new F;fly;hulls;wakes;lighters;lamps;constructor(e){this.fly=gv(e,this.group),this.wakes=e.uHulls.value;let[t,n]=[Tv(),Tv(2.6)],r=p(e,{albedo:[.09,.08,.07],sheen:.2});this.hulls=xv.map(({size:i,tow:a})=>{let s=new F().add(new A(a?n:t,r),o(e,[-3,3.6999999999999997,0],1.6,yv));return s.scale.setScalar(i),s});let i=xv.reduce((e,t)=>e+t.tow,0);this.lighters=new L(t,r,i),this.lighters.frustumCulled=!1,this.lamps=o(e,Array(i*3).fill(0),1.6,yv.clone().multiplyScalar(2)),this.group.add(...this.hulls,this.lighters,this.lamps),this.group.name=`life`}update(e){this.fly(e);let t=this.lamps.geometry.getAttribute(`position`),n=0;xv.forEach((r,i)=>{let a=t=>{let n=r.start+e*_v/r.rx;n-=t/Math.hypot(r.rx*Math.sin(n),r.rz*Math.cos(n));let i=new R(-r.rx*Math.sin(n),0,r.rz*Math.cos(n)).normalize();return{at:new R(r.x+r.rx*Math.cos(n),0,r.z+r.rz*Math.sin(n)),way:i,heading:Math.atan2(-i.z,i.x)}},{at:o,way:s,heading:c}=a(0),l=this.hulls[i];l.position.copy(o).setY(.06*Math.sin(e*.9+i)),l.rotation.set(.02*Math.sin(e*.7+i*2),c,.008*Math.sin(e*.9+i),`YXZ`),this.wakes[i].set(o.x,o.z,s.x,s.z);for(let i=0;i<r.tow;i++,n++){let r=a(Cv+i*Sv),o=.05*Math.sin(e*1.1+i*1.7);this.lighters.setMatrixAt(n,new D().compose(r.at,new ce().setFromEuler(new cn(o,r.heading,0,`YXZ`)),new R().setScalar(wv))),t.setXYZ(n,r.at.x,2.154,r.at.z)}}),this.lighters.instanceMatrix.needsUpdate=t.needsUpdate=!0}};function ey(e,t,n){let r=[],i=[];for(let a=0;a<=e;a++)for(let o=0;o<=t;o++){r.push(...n(a/e,o/t).toArray());let s=a*(t+1)+o;a<e&&o<t&&i.push(s,s+t+1,s+1,s+t+1,s+t+2,s+1)}let a=new pe;return a.setAttribute(`position`,new j(r,3)),a.setAttribute(`uv`,new j(new Float32Array(r.length/3*2),2)),a.setIndex(i),a.computeVertexNormals(),a}var ty=(e,t,n)=>new R(e,-t*Math.cos(n),t*Math.sin(n)),ny=()=>ey(10,20,(e,t)=>ty(-1.35*Math.cos(e*Math.PI),.93*Math.sin(e*Math.PI)+.001,t*2*Math.PI));function ry(){let e=e=>1.18*Math.max(1-Math.abs(e)**2.3,0)**.72+.015,t=e=>2.15*Math.max(1-((e+.4)/.75)**2,0)**.6;return ey(22,16,(n,r)=>{let i=-Math.cos(n*Math.PI),a=t(i);return ty(.75+i*2.5,e(i),a+r*(2*Math.PI-2*a))})}function iy(e){let t=e[0].length,n=e.flatMap(e=>e.flatMap(e=>e.toArray())),r=[];for(let n=0;n+1<e.length;n++)for(let e=0;e<t;e++){let i=n*t+e,a=n*t+(e+1)%t;r.push(i,i+t,a,a,i+t,a+t)}return{at:n,index:r}}function ay(e){let t=[],n=[];for(let r of e)n.push(...r.index.map(e=>e+t.length/3)),t.push(...r.at);let r=new pe;return r.setAttribute(`position`,new St(new Float32Array(t),3)),r.setAttribute(`uv`,new St(new Float32Array(t.length/3*2),2)),r.setIndex(n),r.computeVertexNormals(),r}var oy=(e,t)=>Array.from({length:e},(n,r)=>t(r/e*Math.PI*2)),sy=()=>ay([iy(Array.from({length:19},(e,t)=>oy(14,e=>new R(Math.cos(e),t/18,Math.sin(e)))))]),cy=.3;function ly(){let e=[[0,1,.012],[0,1,.044],[.018,.99,.057],[.055,.93,.055],[.12,.72,.046],[.2,.42,.041],[.28,.2,.038],[.37,.06,.03],[.4,.04,.004]];return ay([1,-1].map(t=>iy(e.map(([e,n,r],i)=>oy(12,a=>{let o=n*(t>0?.082:.07),s=n*(t>0?.075:-.03),c=r*(t>0?1:.86),l=Math.cos(a)*(Math.cos(a)*t<0?.72:1),u=1+.1*Math.sin(3*a+t+i*.5);return new R(s-Math.sin(a)*c*u*1.15,e,t*o+l*c*u)})))))}function uy(){return ay([iy([[.06,-.33],[.103,-.352],[.117,-.33],[.114,-.27],[.126,-.278],[.14,-.25],[.138,-.185],[.153,-.194],[.166,-.16],[.167,-.1],[.18,-.106],[.195,-.07],[.21,-.01],[.228,.06],[.225,.12],[.16,.18],[.07,.2],[.004,.205]].map(([e,t],n)=>oy(20,r=>{let i=e*(1+.06*Math.sin(2*r+n*.7)+.035*Math.sin(5*r+n*1.3));return new R(Math.cos(r)*i,t+.02*Math.sin(3*r+n*.5)+1.3*Math.max(0,i-.13)**1.5,Math.sin(r)*i)})))])}var dy=new R,fy=new R,py=new R;function my(e,t,n,r,i,a,o=t,s=0){return fy.copy(n).sub(t).normalize(),dy.copy(r).addScaledVector(fy,-r.dot(fy)).normalize(),py.crossVectors(dy,fy),e.makeBasis(dy.addScaledVector(fy,s).multiplyScalar(i),fy.multiplyScalar(a),py.multiplyScalar(i)).setPosition(o)}var hy=`
uniform float uReflect;
uniform float uPlane;
attribute vec4 aLook;
varying vec3 vP;
varying vec3 vN;
varying vec3 vMirror;
varying vec3 vObj;
varying vec3 vObjN;
varying vec4 vLook;
varying vec3 vInst;
varying vec2 vUv;
varying vec3 vFrom; // from the middle of the thing, in its own size
void main() {
  mat4 m = modelMatrix;
#ifdef USE_INSTANCING
  m = m * instanceMatrix;
#endif
  vec3 at = position, face = normal;
  vObj = position;
#ifdef HORN
  // d metres up from the foot. The shaft has the girth it has there however far it is drawn in, and it bows.
  float size = length(m[0].xyz), len = length(m[1].xyz) / size, t = position.y, d = t * len, own = aLook.x;
  float knot = 0.0, slope = 0.0;
  for (int i = 0; i < 4; i++) {
    float e = (d - (0.42 + 0.68 * float(i) + 0.3 * fract(own * (3.1 + float(i))))) / 0.09, k = 0.07 * exp(-e * e);
    knot += k;
    slope -= 2.0 * e / 0.09 * k;
  }
  float wide = (0.84 + 0.32 * fract(own * 5.3)) * (0.038 + 0.1 * smoothstep(0.1, 3.0, d)) * smoothstep(${(cy*.5).toFixed(2)}, ${(cy*1.15).toFixed(3)}, d);
  vec2 bent = aLook.w * len * vec2(4.0 * t * (1.0 - t), 0.5 * (fract(own * 9.1) - 0.5) * sin(6.2832 * t));
  vec2 bend = aLook.w * vec2(4.0 - 8.0 * t, 3.1416 * (fract(own * 9.1) - 0.5) * cos(6.2832 * t));
  at = vec3(position.x * wide * (1.0 + knot) + bent.x, t, position.z * wide * (1.0 + knot) + bent.y);
  face = vec3(position.x, -(dot(bend, position.xz) + wide * slope + 0.033) * len, position.z);
  vObj.y = d;
#endif
  vec4 w = m * vec4(at, 1.0);
  vec3 n = normalize(transpose(inverse(mat3(m))) * face);
  vMirror = w.xyz;
  vFrom = (w.xyz - m[3].xyz) / length(m[0].xyz);
  vP = w.xyz;
  vN = n;
  if (uReflect > 0.5) { vP.y = 2.0 * uPlane - vP.y; vN.y = -vN.y; vFrom.y = -vFrom.y; }
  vObjN = normal;
  vLook = aLook;
  vUv = uv;
#ifdef USE_INSTANCING_COLOR
  vInst = instanceColor;
#else
  vInst = vec3(1.0);
#endif
  gl_Position = projectionMatrix * viewMatrix * w;
}
`,gy=`
${ne}
${h}
${v_}
uniform vec3 uAlbedo;
varying vec3 vObj;
varying vec3 vObjN;
varying vec4 vLook;
varying vec3 vInst;
varying vec3 vFrom;
/** Bends the normal by a height field h over the surface, from screen derivatives. */
vec3 bumpN(vec3 n, vec3 p, float h, float k) {
  k *= smoothstep(0.0, 0.4, dot(n, -eyeTo())); // seen edge on, a pixel spans too much of it to have a slope
  vec3 dpx = dFdx(p), dpy = dFdy(p);
  float hx = dFdx(h), hy = dFdy(h);
  vec3 r1 = cross(dpy, n), r2 = cross(n, dpx);
  float det = dot(dpx, r1);
  vec3 g = sign(det) * (hx * r1 + hy * r2);
  return normalize(abs(det) * n - k * g);
}

/** A pattern v, gone to its mean where a pixel spans too much of it to draw it: \`span\` in its own cells. */
float drawn(float v, float span) { return mix(0.5, v, 1.0 - smoothstep(0.2, 0.6, span)); }
/** Slow bends in the banding, with nothing jagged in them. */
float sway(vec2 p) { return noise2(p) * 0.64 + noise2(p * 2.03 + 7.1) * 0.3; }

const vec3 BROWN = vec3(0.12, 0.08, 0.052), GREY = vec3(0.17, 0.168, 0.16), PALE = vec3(0.46, 0.38, 0.29);
/** Where the shell was broken it has grown shut again: ring by ring inward from the edge of the hole, younger than what is
 * round it, thinner and paler, its lip never even, and a pucker left where the last of it met. Returns how much is new. */
float healed(vec2 at, float own, inout vec3 col, inout float h) {
  float far = length(at);
  if (far > 1.7) return 0.0;
  vec2 way = at / max(far, 1e-3);
  float d = far * (0.78 + 0.45 * sway(way * 0.7 + own) + 0.16 * (noise2(at * 3.1 + own * 3.0) - 0.5));
  float fresh = 1.0 - smoothstep(0.93, 1.0, d);
  // It closed from one lip across to the other in a few spells of growing, each a thin sheet laid over the edge of the one
  // before; the last is the palest.
  float spell = 1.6 + at.y * 1.5 + 0.55 * at.x * at.x + 1.1 * (sway(at * 0.6 + own * 5.0) - 0.47), wide = fwidth(spell);
  float in_ = fract(spell), soft = max(0.12, 2.5 * wide), sheet = floor(spell) + smoothstep(1.0 - soft, 1.0, in_);
  float step_ = 1.0 - exp(-pow(min(in_, 1.0 - in_) / soft, 2.0) * 3.0);
  float grain = noise2(at * vec2(7.0, 19.0) + own) * 0.6 + noise2(at * 31.0 + own) * 0.4;
  vec3 grown = mix(vec3(0.25, 0.17, 0.12), vec3(0.4, 0.335, 0.27), clamp(sheet * 0.3 + 0.1, 0.0, 1.0)) * (0.3 + 0.4 * step_ + 0.45 * grain);
  col = mix(col, grown, fresh * 0.94);
  float lip = exp(-pow((d - 1.02) / 0.09, 2.0)) * (0.25 + smoothstep(0.3, 0.75, noise2(way * 1.7 + own * 9.0)));
  col = mix(col, vec3(0.06, 0.043, 0.032), min(lip, 1.0) * 0.75);
  h += lip * 0.016 - fresh * (0.004 + 0.004 * clamp(1.0 - d, 0.0, 1.0)) + fresh * sheet * 0.004;
  return fresh;
}
/** A crack along x that was filled, long ago, with dark shell run in wet; and beside it the one that has opened since. The
 * new one is colour alone: a step narrower than a pixel glints in dots, and dots along a line are stitches. */
void cracked(vec2 at, float own, inout vec3 col, inout float h) {
  float run = at.y + 0.5 * (sway(vec2(at.x * 1.3, own)) - 0.47) + 0.1 * (noise2(vec2(at.x * 7.0, own * 3.0)) - 0.5);
  float px = fwidth(run), ends = (1.0 - smoothstep(0.8, 1.3, abs(at.x)));
  float w = 0.055 * ends * (0.5 + noise2(vec2(at.x * 4.0, own * 7.0)));
  float full = 1.0 - smoothstep(w * 0.7, w + px + 1e-3, abs(run));
  col = mix(col, vec3(0.085, 0.05, 0.03) * (0.7 + 0.6 * noise2(at * 14.0)), full * step(0.01, ends));
  h += 0.003 * ends * (1.0 - smoothstep(0.0, 2.0 * w + 3.0 * px + 1e-3, abs(run)));
  float open = run - 0.13 - 0.09 * noise2(vec2(at.x * 5.0 + 3.0, own)), thin = max(0.012, px);
  float gape = (1.0 - smoothstep(thin * 0.4, thin, abs(open))) * (1.0 - smoothstep(0.45, 0.75, abs(at.x - 0.15))) * min(1.0, 0.012 / thin * 2.0);
  col = mix(col, vec3(0.012), gape);
}

/** The share of light the wet floor gives back that comes to it from so high: nearly all of it from low down. */
#define FLOOR(y) (0.08 + 0.72 * pow(1.0 - (y), 4.0))
/** What comes up from below, on a side turned along n: the low sky, thrown back by wet stone and sea. A side sees most of
 * the sky it faces, the underside the whole round of it and with that the sunset; and the stone itself is lit a little. */
vec3 thrown(vec3 p, vec3 n) {
  float under = (1.0 - smoothstep(-1.0, 0.0, n.y));
  vec2 side = normalize(n.xz + 1e-4), sun = normalize(uSunDir.xz);
  vec3 a = normalize(vec3(side.x, 0.2, side.y)), b = normalize(vec3(sun.x, 0.16, sun.y));
  vec3 low = panoAt(a, 6.0) * (1.0 - 0.85 * roofCover(p, a)), west = panoAt(b, 6.0) * (1.0 - 0.85 * roofCover(p, b));
  float faces = 0.5 + 0.5 * dot(side, sun);
  // The side turned from the sunset looks along the lit harbour and its wet floor, not into the dark.
  vec3 harbour = uSunCol * (0.15 * roofCover(p, a) + 0.09 * (1.0 - faces));
  return mix(low, 0.6 * low + 0.4 * west, max(under, 0.5 * faces)) * FLOOR(0.12) + uGround + 0.12 * (uAmb + uSunCol * uSunDir.y) + harbour;
}

void main() {
  vec3 p = vP;
  if (uReflect > 0.5 && p.y < uPlane - 0.05) discard;
  vec3 n = normalize(vN);
  if (!gl_FrontFacing) n = -n;
  vec3 v = -eyeTo();
  vec3 col = uAlbedo;
  float wet = 0.3;
  float gloss = 40.0;
  float h = 0.0;

#if defined(SHELL)
  // Banded across like agate or wet driftwood, in browns and greys; each one its own. The belly paler, softer, ribbed.
  vec3 o = vObj;
  float seed = vLook.x, old = min(vLook.y, 1.25), tone = vLook.z;
  float th = atan(o.z, o.y);
  float belly = (1.0 - smoothstep(-0.6, -0.15, vObjN.y));
  vec2 q = vec2(o.x * 0.55, th * 0.9) + seed * 13.0;
  float warp = sway(q * 1.7);
  float drift = o.x * 2.4 + sin(th + seed * 6.0) * 0.5 + warp * 2.6;
  vec2 ac = vec2(fract(seed * 3.7) * 2.4 - 1.2, 0.9 * (fract(seed * 5.1) - 0.5));
  float agate = length(vec2((o.x - ac.x) * 0.8, (th - ac.y) * 1.1)) * 4.0 + warp * 1.4;
  float g = mix(drift, agate, step(0.5, fract(seed * 7.31)));
  float band = fract(g);
  float line = smoothstep(0.0, 0.07, band) * (1.0 - smoothstep(0.9, 1.0, band));
  float layer = hash12(vec2(floor(g), seed * 91.0));
  vec3 base = mix(BROWN, GREY, tone);
  col = 0.6 * mix(base * 0.45, mix(base, PALE, 0.7), layer) * (0.55 + 0.45 * line);
  // Close to, the bands are made of finer ones, hair-thin and never quite even, with pits worn along them.
  float px = fwidth(g);
  float hair = drawn(noise2(vec2(g * 17.0, th * 0.7 + seed * 9.0)), px * 17.0) * 0.6 + drawn(noise2(vec2(g * 41.0, th * 2.1)), px * 41.0) * 0.4;
  float pits = smoothstep(0.62, 0.8, drawn(noise2(vec2(o.x * 23.0, th * 13.0) + seed * 31.0), fwidth(o.x) * 23.0 + fwidth(th) * 13.0));
  col *= (0.5 + 0.95 * smoothstep(0.25, 0.75, hair)) * (1.0 - 0.45 * pits);
  float rib = 0.5 + 0.5 * cos(o.x * 6.2832 * 4.5);
  vec3 bellyCol = vec3(0.24, 0.2, 0.155) * (0.8 + 0.2 * rib) * (0.7 + 0.5 * hair);
  col = mix(col, bellyCol, belly);
  h = belly * rib * 0.006 + (1.0 - belly) * ((1.0 - line) * 0.002 * (1.0 - smoothstep(0.012, 0.035, px)) + hair * 0.0012 - pits * 0.002);
  // Old ones: pale scars, salt dried in crusts low on the flanks.
  vec2 sd = normalize(vec2(1.0, 0.5 + seed));
  float sl = dot(vec2(o.x, th * 0.6), sd);
  float scarLine = abs(fract(sl * 1.4 + fbm2(vec2(o.x, th) * 2.0 + seed * 5.0) * 0.7) - 0.5);
  float scar = old * (1.0 - smoothstep(0.006, 0.016 + min(fwidth(scarLine), 0.03), scarLine)) * step(0.45, noise2(vec2(floor(sl * 1.4) * 3.1, seed * 40.0) + o.x * 0.4)) * (1.0 - belly);
  float salt = old * smoothstep(0.5, 0.75, fbm2(vec2(o.x * 2.2, th * 2.5) + seed * 7.0)) * (1.0 - smoothstep(-0.35, 0.55, cos(th))) * (1.0 - belly * 0.6);
  col = mix(col, vec3(0.3, 0.25, 0.2), scar * 0.7);
  col = mix(col, vec3(0.52, 0.51, 0.48), salt * 0.8);
  // The cord that carries the lamp has been worn so long that it has worn its own way into the shell.
  float cut = exp(-pow((o.x - 1.47 - 0.02 * sin(th * 2.0 + seed * 9.0)) / 0.05, 2.0));
  col *= 1.0 - 0.35 * cut;
  h -= cut * 0.012;
  // A few were broken once, and have healed. The keeper has been broken and healed all its life.
  float inPatch = 0.0;
  if (vLook.w > 0.5) inPatch = healed(vec2((o.x - 0.5) / 0.34, (th + 1.0) / 0.4), seed * 17.0, col, h);
  if (vLook.w > 1.5) {
    inPatch = max(inPatch, healed(vec2((o.x + 0.62 + th * 0.12) / 0.42, (th - 0.95) / 0.42), 2.3, col, h));
    inPatch = max(inPatch, healed(vec2((o.x - 1.02 - th * 0.1) / 0.2, (th - 0.5) / 0.5), 4.1, col, h));
    inPatch = max(inPatch, healed(vec2((o.x + 1.3) / 0.2, (th + 0.5) / 0.7), 7.7, col, h));
    cracked(vec2((o.x + 0.1 - 0.35 * th) / 0.95, (th - 0.55 + 0.3 * o.x) / 0.9), 1.9, col, h);
    cracked(vec2((o.x - 0.35 + 0.5 * th) / 0.7, (th + 0.75 + 0.5 * o.x) / 0.9), 5.3, col, h);
  }
  n = bumpN(n, p, h, 1.0);
  wet = clamp(0.2 + 0.8 * smoothstep(0.38, 0.62, fbm2(vec2(o.x * 1.1, th * 1.4) + seed * 3.0)) + belly * 0.25, 0.0, 1.0);
  wet *= (1.0 - salt) * (1.0 - scar * 0.6);
  wet = mix(wet * (0.45 + 0.55 * hair) * (1.0 - pits), 0.55, inPatch);
  wet = max(wet, 0.8 * cut);
  gloss = mix(18.0, 160.0, wet);
#elif defined(HORN) || defined(HOOF)
  // The shell's own horn, laid down ring on ring: dark at the root as the shell is, worn pale and split toward the foot.
  float seed = vLook.x, d = vObj.y, a = atan(vObj.z, vObj.x);
  vec2 way = normalize(vObj.xz + 1e-5);
  vec3 base = mix(BROWN, GREY, vLook.z);
  float run = sway(way * 0.9 + vec2(seed * 9.0, d * 1.3 + seed * 4.0));
  float g = d * 3.1 + run * 2.2 + seed * 7.0;
  float edge = fract(g);
  vec3 horn = mix(base * 0.5, mix(base, PALE, 0.7), hash12(vec2(floor(g), seed * 31.0))) * (0.6 + 0.4 * smoothstep(0.0, 0.1, edge) * (1.0 - smoothstep(0.86, 1.0, edge)));
  float worn = 1.0 - smoothstep(0.1, 1.5, d + run * 0.5);
  col = 0.66 * mix(horn, mix(PALE, base, 0.25) * 0.8, worn * 0.75);
  float ringed = drawn(noise2(vec2(d * 64.0 + run * 9.0, dot(way, vec2(1.1, 0.6)) + seed * 5.0)), fwidth(d) * 64.0);
  float crack = noise2(way * 1.9 + vec2(seed * 8.0, d * 1.1)) - 0.5, thin = max(0.055, 3.0 * fwidth(crack));
  float split = 1.0 - (0.055 / thin) * (1.0 - smoothstep(0.0, thin, abs(crack)));
  col *= (0.68 + 0.55 * ringed) * (0.5 + 0.5 * split);
  h = ringed * 0.0011 + split * 0.002;
#ifdef HOOF
  col *= mix(0.42, 0.9, smoothstep(0.0, 0.1, d + run * 0.04));
#endif
  float bound = 0.0;
  if (vLook.y > 1.5 && seed > 0.5) { // the keeper's worst leg is splinted and bound round with cord
    float turn = d * 19.0 + a / 6.2832 + 5.0 * sway(vec2(d * 3.1, 0.2 * way.x + 0.3 * way.y));
    bound = smoothstep(0.62, 0.66, d) * (1.0 - smoothstep(1.02, 1.06, d));
    float cord = abs(fract(turn) - 0.5) * 2.0;
    col = mix(col, vec3(0.2, 0.16, 0.11) * (1.0 - 0.75 * cord * cord), bound);
    h += bound * (1.0 - cord * cord) * 0.006;
  }
  n = bumpN(n, p, h, 1.0);
  wet = mix(0.35, 0.8, (1.0 - smoothstep(0.0, 0.4, d))) * (0.5 + 0.5 * ringed) * (1.0 - bound);
  gloss = mix(24.0, 90.0, wet);
#elif defined(FOLD)
  // Skin, the shell's brown gone soft: creased deep between the folds, fine wrinkles round each.
  float seed = vLook.x, y = vObj.y;
  vec2 way = normalize(vObj.xz + 1e-5);
  vec3 base = mix(BROWN, GREY, vLook.z);
  float fine = drawn(noise2(vec2(y * 90.0 + 3.0 * noise2(way * 2.0 + seed * 9.0), dot(way, vec2(1.2, 0.9)) + seed * 3.0)), fwidth(y) * 90.0);
  float lip = smoothstep(0.1, 0.19, length(vObj.xz) + max(0.0, y) * 0.3);
  // Up under the shell it is the shell again, banded as that is.
  float under = smoothstep(-0.14, 0.02, y);
  float strip = fract(y * 3.0 + sway(way * 0.8 + seed * 7.0) * 1.6);
  vec3 shell = 0.6 * mix(base * 0.5, mix(base, PALE, 0.55), smoothstep(0.0, 0.12, strip) * (1.0 - smoothstep(0.8, 1.0, strip)) * 0.6);
  col = mix(mix(base * 0.35, base * 0.8 + 0.02, lip), shell, under) * (0.6 + 0.6 * fine);
  h = fine * 0.0022;
  n = bumpN(n, p, h, 1.0);
  wet = 0.3 + 0.3 * lip;
  gloss = 22.0;
#elif defined(STRAP)
  // Cord, twisted of long dark fibre, and polished by the wearing of it.
  float ply = fract(vUv.x * 40.0 + vUv.y * 2.0), lies = mix(1.0 - 2.0 * abs(ply - 0.5), 0.5, smoothstep(0.3, 0.8, fwidth(vUv.x * 40.0 + vUv.y * 2.0)));
  col = mix(vec3(0.016, 0.012, 0.009), vec3(0.062, 0.043, 0.029), lies * (0.5 + 0.7 * noise2(vUv * vec2(90.0, 3.0))));
  h = lies * 0.002;
  n = bumpN(n, p, h, 1.0);
  wet = 0.2;
  gloss = 18.0;
#elif defined(CASE)
  // The shell of a lamp: banded as they are, and lit from inside by its own flame.
  float band = smoothstep(-0.5, 0.5, sin(vObj.x * 7.0 + 0.8 * sin(vObj.x * 2.3)));
  col = mix(vec3(0.03, 0.024, 0.019), vec3(0.12, 0.088, 0.062), band);
  wet = 0.35;
  gloss = 30.0;
#elif defined(IRON)
  col *= 0.8 + 0.4 * fbm2(vObj.xy * 4.0 + vObj.z);
  wet = 0.4;
  gloss = 60.0;
#endif

  col *= 1.0 - 0.35 * wet;
  float vis = shadowVis(p + n * 2.0) * bodyShade(p, uSunDir).x;
  vec3 sky = mix(thrown(p, n), skyAt(p, normalize(vec3(n.x, max(n.y, 0.0) + 0.5, n.z))), n.y * 0.5 + 0.5);
  vec3 spec;
  vec3 lamp = lampLight(p, n, v, gloss, uLampN, spec);
  vec3 c = col * (uSunCol * max(dot(n, uSunDir), 0.0) * vis + sky + lamp);
  float F = 0.04 + 0.96 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
  vec3 r = reflect(-v, n);
  // What a wet shell mirrors: the sky, where it looks up past the dark walls and the glass.
  // Where it looks down it is the same sky once more, given back by the wet stone or the sea.
  vec3 up = vec3(r.x, max(abs(r.y), 0.02), r.z);
  vec3 env = panoAt(up, clamp(9.0 - log2(gloss), 0.0, 7.0)) * (1.0 - 0.92 * roofCover(p, up)) * mix(1.0, FLOOR(up.y), (1.0 - smoothstep(-0.05, 0.05, r.y)));
  c += (env * F + spec * mix(0.15, 1.0, wet)) * wet;
  c += uSunCol * pow(max(dot(r, uSunDir), 0.0), gloss) * vis * wet * F * 2.0;
#ifdef CASE
  float near = max(dot(vFrom, vFrom), 0.3);
  c += col * vLook.x * vec3(26.0, 11.0, 3.4) * (max(dot(n, -vFrom) / sqrt(near), 0.0) + 0.02) / near;
#endif
  gl_FragColor = vec4(airPath(c, p), 1.0);
}
`,_y=e=>{let t=Math.min(1,Math.max(0,(e-.1)/2.9));return .038+.1*t*t*(3-2*t)};function vy(e,t,n,r=[.5,.5,.5]){return new ct({uniforms:{...e,...t.uniforms,uAlbedo:{value:new k(...r)}},defines:{[n]:1},side:n===`CASE`?2:0,vertexShader:hy,fragmentShader:gy})}var yy=`
${ne}
${h}
varying vec3 vInst;
varying vec3 vFrom;
void main() {
  if (uReflect > 0.5 && vP.y < uPlane - 0.05) discard;
  // Old amber glass, thick at its edges, with one small flame hanging in it; cold and dim when the lamp is low or dead.
  vec3 v = -eyeTo();
  float edge = 1.0 - abs(dot(normalize(vN), v)), miss = length(cross(vFrom, v));
  vec3 c = vInst.r * (vec3(3.2, 1.3, 0.32) * mix(1.0, 0.3, edge * edge) + vec3(12.0, 5.8, 1.8) * exp(-miss * miss * 7.0)) + vec3(0.012, 0.012, 0.011);
  gl_FragColor = vec4(airPath(c, vP), 1.0);
}
`;function by(e){return new ct({uniforms:{...e},vertexShader:hy,fragmentShader:yy})}var xy=[{to:25,n:44,k:28},{to:70,n:24,k:16},{to:150,n:12,k:10},{to:1/0,n:6,k:6}],Sy=xy.length-1,Cy=.7,wy=.15,Ty=new k(1.9,1.08,.4),Ey=new k(60,33,11),e2={day:.42,all:4.6},t2=(e,t,n=0)=>{let r=ea(e),i=Math.sin(t);return new R(e*G.half,(G.deep*r+n)*i*(i>0?1:.8),(G.wide*r+n)*Math.cos(t))},n2=t2(Cy,-Math.PI/2,.13),r2=Float64Array.from({length:402},(e,t)=>ea(Math.min(1,t/200-1))),i2=e=>{let t=(y2(e,-1,1)+1)*200,n=Math.floor(t);return r2[n]+(r2[n+1]-r2[n])*(t-n)};function a2(e=3,t=5,n=.013){let r=e*44,i=[],a=[],o=[],s=t=>{let r=t*e*2*Math.PI;return t2(Cy+(.034*(t-.5)*e+.022*Math.sin(r*.43+1)+.012*Math.sin(r*1.7)-.09*Math.max(0,t-.72))/G.half*1.6,r-1.9,-n*.35)};for(let c=0;c<=r;c++){let l=s(c/r),u=s((c+.5)/r).sub(s((c-.5)/r)).normalize(),d=new R(0,l.y,l.z).normalize(),f=new R().crossVectors(u,d);for(let s=0;s<=t;s++){let u=s/t*2*Math.PI;i.push(...l.clone().addScaledVector(d,n*Math.sin(u)).addScaledVector(f,n*Math.cos(u)).toArray()),a.push(c/r*e,s/t),c<r&&s<t&&o.push(c*(t+1)+s,c*(t+1)+s+1,(c+1)*(t+1)+s,(c+1)*(t+1)+s,c*(t+1)+s+1,(c+1)*(t+1)+s+1)}}let c=new pe;return c.setAttribute(`position`,new St(new Float32Array(i),3)),c.setAttribute(`uv`,new St(new Float32Array(a),2)),c.setIndex(o),c.computeVertexNormals(),c}var o2=e=>{let t=Math.max(i2(e.x/G.half),.001);return Math.hypot(e.y/(G.deep*t*(e.y>0?1:.8)),e.z/(G.wide*t))};function s2(e,t,n,r){let i=0,a=1;for(let n=0;n<r;n++){let n=(i+a)/2;Math.abs(m2.lerpVectors(e,t,n).x)<G.half&&o2(m2)<1?a=n:i=n}m2.lerpVectors(e,t,a);let o=o2(m2),s=[`x`,`y`,`z`].map(e=>o2(h2.copy(m2).setComponent(`xyz`.indexOf(e),m2[e]+.01))-o);return n.set(s[0],s[1],s[2]).normalize(),a}function c2(e){let t=t=>v2(Math.sin(e*127.1+t*311.7)*43758.5453);return e===vl?{seed:.37,old:2,tone:.9,mends:5,breath:9,phase:0}:{seed:t(1),old:t(2),tone:t(5),mends:+(e%11==3),breath:5.2+2.2*t(3),phase:t(4)*10}}var l2=new D,u2=new D,d2=new ce,f2=new R,p2=new R(0,1,0),m2=new R,h2=new R,g2=class{field;group=new F;bodies=new Map;laid=new Map;pose=new ye;lamps=[];shown=!0;meshes=[];sparks;coils;tools;line;lods;legs;bands;shells;glass;looks=new Map;toes=new Map;constructor(e,t,n){this.field=t;let r=e=>(e.instanceMatrix.setUsage(ue),e.frustumCulled=!1,e.count=0,this.group.add(e),this.meshes.push(e),e),i=(n,r)=>vy(e,t,n,r),a=i(`SHELL`),s=i(`STRAP`),c=i(`IRON`,[.12,.1,.08]),l=(e,t,n)=>{let i=new yt(new Float32Array(n*4),4);return i.setUsage(ue),e.setAttribute(`aLook`,i),{mesh:r(new L(e,t,n)),look:i}};this.lods=xy.map(e=>l(_2(e.n,t=>-Math.cos(t/e.n*Math.PI),e.k,()=>0),a,n)),this.legs={shaft:l(sy(),i(`HORN`),n*3),foot:l(ly(),i(`HOOF`),n*3),root:l(uy(),i(`FOLD`),n*3)},this.bands=r(new L(a2(),s,n)),this.shells=l(ry(),i(`CASE`),n),this.glass=r(new L(ny(),by(e),n)),this.glass.setColorAt(0,new k),this.coils=r(new L(new gt(.27,.036,6,24).rotateX(Math.PI/2),s,yl.coils.length*3)),this.tools=r(new L(new Sn(.018,.028,1,6).translate(0,-.5,0),c,yl.tools.length*6)),this.line=r(new L(new Sn(.014,.014,1,5).translate(0,.5,0),s,14)),this.sparks=o(e,Array(n*3).fill(0),e2.day,Ey),this.sparks.geometry.setDrawRange(0,0),this.group.add(this.sparks)}update(e,t){let n=t.position;for(let e of this.meshes)e.count=0;this.lamps.length=0;for(let t of e.beings)this.draw(t,n,e.time);this.carry();for(let e of this.meshes)e.instanceMatrix.needsUpdate=!0,e.instanceColor&&(e.instanceColor.needsUpdate=!0);for(let e of[...this.lods,...Object.values(this.legs),this.shells])e.look.needsUpdate=!0;let r=this.sparks.geometry.getAttribute(`position`),i=this.sparks.geometry.getAttribute(`lit`),a=e.beings.reduce((e,t)=>e+y2((t.tilt-1.05)/.3,0,1),0)/e.beings.length;this.sparks.material.uniforms.uGrow.value=(e2.all/e2.day-1)*a,this.lamps.forEach((e,t)=>{let a=e.at.distanceTo(n),o=m2.copy(e.at).lerp(n,(.15+1.3*y2((a-60)/190,0,1))/a);r.setXYZ(t,o.x,o.y,o.z),i.setX(t,e.lit**2.5*y2((a-12)/40,0,1))}),r.needsUpdate=i.needsUpdate=!0,this.sparks.geometry.setDrawRange(0,this.lamps.length);let o=[];for(let e of this.bodies.values()){let t=f2.setFromMatrixPosition(e).distanceTo(n);t<150&&o.push({m:e,d:t})}o.sort((e,t)=>e.d-t.d),this.field.set(t,this.lamps,o.slice(0,8).map(({m:e})=>e.clone().scale(f2.set(G.half*.97,G.deep,G.wide)))),this.shown||this.field.dark()}show(e){this.group.visible=e,this.shown=e}carry(){for(let e of yl.coils){let t=this.bodies.get(e);if(t)for(let e=0;e<3;e++)this.coils.setMatrixAt(this.coils.count++,l2.makeTranslation(-.75+e*.02,.35+e*.055,.02*e).premultiply(t))}for(let e of yl.tools){let t=this.bodies.get(e);if(t)for(let e=0;e<6;e++)this.tools.setMatrixAt(this.tools.count++,l2.compose(new R(-.75+e*.24,-.05,-.63).applyMatrix4(t),d2.identity(),f2.set(1,[.42,.55,.36,.6,.48,.32][e],1)))}let e=this.bodies.get(yl.line.id);if(!e)return;let t=new R(1.85,-.12,0).applyMatrix4(e),n=new R(yl.line.over.x,yl.line.y,yl.line.over.z),r=t;for(let e=1;e<=14;e++){let i=e/12,a=t.clone().lerp(n,Math.min(1,i));a.y=i>1?n.y*(13-e)-.1*(e-12):a.y-Math.sin(Math.PI*i)*.12;let o=a.clone().sub(r),s=o.length();this.line.setMatrixAt(this.line.count++,l2.compose(r,d2.setFromUnitVectors(p2,o.normalize()),f2.set(1,s,1))),r=a}}draw(e,t,n){let r=this.looks.get(e.id);r||this.looks.set(e.id,r=c2(e.id));let i=e.size,a=Math.hypot(e.x-t.x,4-t.y,e.z-t.z),o=xy.findIndex(e=>a<e.to),s=this.bodies.get(e.id);if(s||this.bodies.set(e.id,s=new D),o===Sy&&this.laid.get(e.id)===e){this.set(this.lods[o],s,r.seed,r.old,r.tone,r.mends),this.lamp(e,s);return}this.laid.set(e.id,e);let c=cc(e.x,e.z),l=Math.cos(e.heading),u=Math.sin(e.heading),d=fs(e.lie),f=ds(e.base),p=f*(1-we.smoothstep(e.tilt,.46,.8)),m=us(e.lie),h=e.poise,g=Math.sin((n+r.phase)/r.breath*Math.PI*2),_=e.tilt+.06*h.fore+h.nod+.006*g*(1-d)*(1-.6*p),v=Math.sin(Math.abs(e.tilt)),y=c+i*(e.base+G.half*v+G.deep*.6+h.dip),b=y+(c+i*1.16-y)*d,x=i*(ra(e.tilt)-.1*h.fore),S=i*.2*h.side*(1-p),C=this.pose;C.position.set(e.x+x*l-S*u,b,e.z+x*u+S*l),C.rotation.set(.14*h.side*(1-p),-e.heading-h.yaw,_,`YXZ`),C.scale.setScalar(i),C.updateMatrix(),s.copy(C.matrix),this.set(this.lods[o],s,r.seed,r.old,r.tone,r.mends);let w=this.lamp(e,s),T=e.lamp*e.glow;if(o===Sy||(o<Sy-1&&this.bands.setMatrixAt(this.bands.count++,s),l2.copy(s).multiply(u2.makeScale(-.15,wy,-.15)).setPosition(w),this.set(this.shells,l2,T,0,0,0),this.glass.setMatrixAt(this.glass.count,l2),this.glass.setColorAt(this.glass.count++,new k(T,0,0)),m>=1||p>=1))return;let E=this.toes.get(e.id);E||this.toes.set(e.id,E=[0,1,2].map(()=>e.heading));let O=s.clone().invert(),ee=new R(1,0,0).transformDirection(s),te=new R(0,0,1).transformDirection(s);for(let t=0;t<3;t++){let n=Math.max(m,t===0?f:p);if(n>=1)continue;let a=e.feet[t],c=e.lie===0?Math.sin(Math.PI*Math.min(1,e.lift[t])):0,d=new R(a.x,cc(a.x,a.z)+.3*i*c,a.z);c>0&&(E[t]=e.heading);let h=((a.x-C.position.x)*l+(a.z-C.position.z)*u)/i/(G.half*Math.max(.42,Math.cos(_))),g=t===0?y2(h*.66,-.5,.5):we.lerp(y2(h*.3,-.2,.2),.12,f),v=t2(g,t===0?-Math.PI/2:-Math.PI/2+(t===1?-1:1)*we.lerp(.63,.25,f),-.12).applyMatrix4(s),y=new R;t>0&&d.lerp(h2.set(C.position.x+.25*l,d.y,C.position.z+.25*u).addScaledVector(te,t===1?-.17:.17),f),d.lerp(v,n);let b=v2(r.seed*7.7+t*.381),x=.03+.035*v2(b*5.3),S=t===0?ee.clone().multiplyScalar(g<0?-1:1):te.clone().multiplyScalar(t===1?-1:1),w=v.distanceTo(d)+.2*i;this.set(this.legs.shaft,my(l2,d,v,S,i,w),b,r.old,r.tone,x);let T=-E[t]-(t===0?.2:t===1?-.35:.5),D=i*(1-n)*(.88+.24*v2(b*5.3)),ne=h2.copy(v).sub(d).normalize().addScaledVector(S,4*x);if(l2.makeBasis(new R(Math.cos(T),-.5*c,-Math.sin(T)).multiplyScalar(D),m2.copy(ne).multiplyScalar(i*(1-n)/Math.max(.5,ne.y)),new R(Math.sin(T),0,Math.cos(T)).multiplyScalar(D)).setPosition(d),this.set(this.legs.foot,l2,b,r.old,r.tone,0),o===Sy-1)continue;my(l2,d,v,S,i,w);let re=s2(d.clone().applyMatrix4(O),v.clone().applyMatrix4(O),y,o?6:9),ie=new R().lerpVectors(d,v,re),ae=re*d.distanceTo(v)/w;ie.addScaledVector(h2.setFromMatrixColumn(l2,0),x*w*4*ae*(1-ae)/i),ie.addScaledVector(h2.setFromMatrixColumn(l2,2),x*w*.5*(v2(b*9.1)-.5)*Math.sin(2*Math.PI*ae)/i);let oe=i*y2(_y(ae*w/i)/.1,.8,1.15)*Math.min(1,2.5*(1-n)),se=-y.transformDirection(s).dot(h2.copy(v).sub(d).normalize()),k=Math.min(1.5,Math.sqrt(Math.max(0,1-se*se))/Math.max(se,.05));this.set(this.legs.root,my(l2,d,v,y,oe,oe,ie,k),b,r.old,r.tone,0)}}lamp(e,t){let n=n2.clone().applyMatrix4(t);return e.lamp>0&&this.lamps.push({at:n,color:Ty,lit:e.lamp*e.glow,reach:9}),n}set({mesh:e,look:t},n,...r){t.setXYZW(e.count,...r),e.setMatrixAt(e.count++,n)}};function _2(e,t,n,r){let i=[],a=[],o=[];for(let o=0;o<=e;o++)for(let s=0;s<n;s++)i.push(...t2(t(o),s/n*Math.PI*2,r(o)).toArray()),a.push(s/n,o/e);for(let t=0;t<e;t++)for(let e=0;e<n;e++){let r=t*n+e,i=t*n+(e+1)%n;o.push(r,r+n,i,i,r+n,i+n)}let s=new pe;return s.setAttribute(`position`,new St(new Float32Array(i),3)),s.setAttribute(`uv`,new St(new Float32Array(a),2)),s.setIndex(o),s.computeVertexNormals(),s}var v2=e=>e-Math.floor(e),y2=(e,t,n)=>Math.min(n,Math.max(t,e)),b2=.4,x2=`
uniform float uReflect;
uniform float uPlane;
varying vec3 vP;
varying vec3 vMirror;
varying vec3 vN;
varying vec3 vL;
varying float vNear;
attribute vec3 aAlong;
attribute vec3 aUp;
attribute vec4 aSky;   // which sky, how high its river runs, on the cut edge 1 to 2 across it, a number of its own
varying vec3 vAlong;
varying vec3 vUp;
varying vec4 vSky;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vL = vec3(uv, 0.0);
  vMirror = vP = w.xyz;
  vN = mat3(modelMatrix) * normal;
  if (uReflect > 0.5) vP.y = 2.0 * uPlane - vP.y;
  vNear = 1.0;
  vAlong = mat3(modelMatrix) * aAlong;
  vUp = mat3(modelMatrix) * aUp;
  vSky = aSky;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`,S2=`
${t0}
varying vec3 vAlong;
varying vec3 vUp;
varying vec4 vSky;
uniform mat3 uRingInv;
vec3 hue(float h) {
  vec3 ember = vec3(1.12, 0.74, 0.50), bone = vec3(1.0, 0.95, 0.8), ice = vec3(0.55, 0.85, 1.5), green = vec3(0.6, 1.25, 0.95);
  return h < 0.33 ? mix(ember, bone, h / 0.33) : h < 0.62 ? mix(bone, ice, (h - 0.33) / 0.29) : mix(ice, green, min((h - 0.62) / 0.33, 1.0));
}
void main() {
  if (cutAway()) discard;
  vec3 v = eyeTo(), n = normalize(vN);
  if (vSky.z > 0.5) {
    vec2 way = vec2(-dot(n, vUp), dot(n, vAlong));
    gl_FragColor = vec4(airPath(cutEdge(vec2(dot(vL.xy, way), vSky.z - 1.0), ${b2.toFixed(1)}, v, n, cross(vAlong, vUp), skyAt(vP, n) * 0.6 + 1.3, vSky.w), vP), 1.0);
    return;
  }
  float c = abs(dot(v, n));
  vec2 par = vec2(dot(v, vAlong), dot(v, vUp)) / max(c, 0.1);
  vec2 own = vec2(vSky.w * 700.0, vSky.w * 300.0);
  vec2 q = vL.xy;
  vec3 col = starfield(q + own, par, vec2(2.3, 0.75), vec3(-40.0 * vSky.y + dot(own, vec2(sin(0.6), -cos(0.6))), 20.0, 0.6), 1.0, dFdx(q), dFdy(q)) * hue(vSky.x);
  // What it gives back of the evening, a little uneven, as old glass is.
  vec2 wave = (vec2(noise2(q * 0.25 + own), noise2(q.yx * 0.25 + own + 7.0)) - 0.5) * 0.02;
  vec3 face = normalize(n * sign(-dot(n, v)) + vAlong * wave.x + vUp * wave.y);
  vec3 r = reflect(v, face);
  vec3 up = normalize(vec3(r.x, abs(r.y) + 0.02, r.z));
  float open = 1.0 - 0.9 * roofCover(vP, up) * (1.0 - torn(uRingInv * vP, uRingInv * up));
  col = mix(col, vec3(0.8, 0.95, 0.9) * evening(r, 3.0) * open, 0.02 + 0.26 * schlick(c, 0.03));
  // Salt, and the runs of old rain down it.
  float salt = smoothstep(0.56, 0.74, cloudy(q * 0.35 + own, fwidth(q.x) * 0.35));
  float runs = smoothstep(0.5, 0.75, noise2(vec2(q.x * 0.8, q.y * 0.05) + own));
  vec3 e = skyAt(vP, face) + uSunCol * max(dot(face, uSunDir), 0.0) * shadowVis(vP + face);
  col = mix(col, vec3(0.42, 0.47, 0.4) * e, max(salt, runs * 0.35) * 0.12);
  // The tide's line on what stands in it.
  if (vP.y > -0.2) col = mix(col, vec3(0.05, 0.06, 0.04) * e, 0.7 * (1.0 - smoothstep(0.25, 0.9, vP.y + 0.5 * noise2(q * 0.8))));
  gl_FragColor = vec4(airPath(col, vP), 1.0);
}
`;function C2(e,t,n=Tf){let r=[],i=[],a=[],o=[],s=[],c=[],l=[],u=[],d=e=>new R(e.x,e.y,e.z);n.forEach((e,t)=>{let[n,f,p,m]=[d(e.foot),d(e.along),d(e.up),d(e.face)],h=t*.618034%1,g=(t,l,u,d,g)=>{let _=n.clone().addScaledVector(f,t).addScaledVector(p,l).addScaledVector(m,u);return r.push(_.x,_.y,_.z),i.push(d.x,d.y,d.z),a.push(t,l),o.push(f.x,f.y,f.z),s.push(p.x,p.y,p.z),c.push(e.sky[0],e.sky[1],g,h),r.length/3-1},_=e.outline.map(([e,t])=>new ut(e,t)),v=ft.triangulateShape(_,[]);for(let e of[1,-1]){let t=m.clone().multiplyScalar(e),n=_.map(n=>g(n.x,n.y,e*b2/2,t,0));for(let[e,t,r]of v)l.push(n[e],n[t],n[r])}if(_.forEach((e,t)=>{let n=_[(t+1)%_.length],r=f.clone().multiplyScalar(n.y-e.y).addScaledVector(p,e.x-n.x).normalize(),[i,a,o,s]=[g(e.x,e.y,b2/2,r,2),g(n.x,n.y,b2/2,r,2),g(n.x,n.y,-.2,r,1),g(e.x,e.y,-.2,r,1)];l.push(i,a,o,i,o,s)}),e.shod){let t=Math.max(...e.outline.map(([e])=>e))-Math.min(...e.outline.map(([e])=>e));u.push(new D().makeBasis(f,p,m).setPosition(n).scale(new R(t*1.02,1.6,1.6)))}});let f=new pe;for(let[e,t,n]of[[`position`,r,3],[`normal`,i,3],[`uv`,a,2],[`aAlong`,o,3],[`aUp`,s,3],[`aSky`,c,4]])f.setAttribute(e,new j(t,n));f.setIndex(l);let m=new A(f,n0(e,{...t},x2,S2,2)),h=new L(new C(1,1,1),p(e,{albedo:[.05,.05,.052],sheen:.2}),u.length);u.forEach((e,t)=>h.setMatrixAt(t,e));let g=new F().add(m,h);g.name=`shards`;for(let e of g.children)e.frustumCulled=!1;return m.layers.enable(1),g}var w2=`/cyberworlds/traced/`,T2=`/cyberworlds/harbour/`,E2=Math.PI/180,e4=e=>(e.material.name||e.name).replace(/\.\d+$/,``),t4={concrete:[.42,.4,.36],stone:[.38,.365,.33],old:[.17,.16,.14],metal:[.05,.05,.055],hollow:[.07,.07,.065],glow:[1,.62,.25]},n4=new k(9,4.6,1.5),r4=new k(2.2,4.5,3.4),i4=112,a4=23,o4={y:2.3,over:new wt(new R(440,2,-300),new R(1400,21,-150)),near:170},s4=[-1200,-900,-600,-300,0,300,600,900,1200],c4=26,l4=Math.cos(5*E2),u4=e=>{let t=e;return()=>((t=t*16807%0x7fffffff)-1)/0x7ffffffe},d4=(e,t=!1)=>u(w2+e,{anisotropy:8,late:t}).texture,f4=(e,t)=>e>430&&e<1400&&t<-60;function p4(e,t){let n=e.index?e.toNonIndexed():e,r=n.getAttribute(`position`),i=[];for(let e=0;e<r.count;e+=3){let n=[0,2].map(t=>(r.getComponent(e,t)+r.getComponent(e+1,t)+r.getComponent(e+2,t))/3);t(n[0],n[1])||i.push(e,e+1,e+2)}let a=new pe;for(let[e,t]of Object.entries(n.attributes)){let n=new Float32Array(i.length*t.itemSize);i.forEach((e,r)=>{for(let i=0;i<t.itemSize;i++)n[r*t.itemSize+i]=t.getComponent(e,i)}),a.setAttribute(e,new j(n,t.itemSize))}return a}var m4=e=>(e.layers.enable(1),e);function h4(){let e=u4(31),t=new C(1,32,.4,1,12,1),n=t.getAttribute(`position`),r=Array.from({length:13},(t,n)=>n%2?.04+e()*.12:e()*.04);for(let e=0;e<n.count;e++)n.getX(e)>.49&&n.setX(e,.5-r[Math.round((n.getY(e)/32+.5)*12)]);return t}function g4(e,t,n){let r=u4(11),i=e.rIn-3,{snap:a,tear:o}=e.lens,s=e=>e===0?7:3,c=[],l=[],u=[],d=new R(1,0,0),f=new R(0,0,1),p=(e,t,n,r,i)=>new D().makeTranslation(e,t,0).multiply(new D().makeRotationAxis(f,-i)).multiply(new D().compose(new R(n/2,0,0),new ce().setFromAxisAngle(d,r),new R(n,1,1)));o.forEach((t,n)=>{let o=nr(n+2),d=Math.sqrt(Math.max(i*i-(o-e.cz)**2,0)),f=s4.filter(e=>Math.abs(e)<d-10&&!(e===1200&&o>a)),m=[-d,...f.map(e=>e+s(e))],h=[...f.map(e=>e-s(e)),d];m.forEach((e,n)=>{let i=h[n];if(i-e<30)return;let a=(r()-.5)*.16,s=r();t===null||i<=t?(c.push({matrix:p(e,o,i-e,a,0),slat:[a,s,i-e]}),u.push([e+2,o],[i-2,o])):t-e>24&&(l.push({matrix:p(e,o,t-e,a,r()<.14?.35+r()*.9:0),slat:[a,s,t-e]}),u.push([e+2,o]))})});let m=(e,n)=>{let r=new L(e,t,n.length);return n.forEach((e,t)=>r.setMatrixAt(t,e.matrix)),e.setAttribute(`aSlat`,new yt(new Float32Array(n.flatMap(e=>e.slat)),3)),r.renderOrder=5,m4(r)},h=(e,t,n,r,i,a)=>new D().makeScale(r,i,a).setPosition(e,t,n),g=e=>{let t=new L(g0(),n,e.length);return e.forEach((e,n)=>t.setMatrixAt(n,e)),t},_=s4.flatMap(t=>{let n=Math.sqrt(e.rIn*e.rIn-t*t),[r,i]=[Math.max(-60,e.cz-n),t===1200?a:e.cz+n],[o,c,l]=[s(t)*2,t===0?10:6,t===0?1.6:1.1],u=(e,n,a)=>h(t,(r+i)/2,e,n,i-r,a);return[u((c-l)/2,o,l),u((l-c)/2,o,l),u(0,o*.62,c-2*l)]}),v=u.flatMap(([e,t])=>[h(e,t,1.6,4,5,2.7),h(e,t,-1.6,4,5,2.7),h(e,t,0,3.2,3.6,1),h(e,t+.7*Math.sin(e*7+t),.35,2.3,.3,6.8)]),y=new F().add(m(new C(1,32,.4),c),m(h4(),l),m4(g(_)),g(v));for(let e of y.children)e.frustumCulled=!1;return y.name=`lens`,y}function _4(e,t,n){let r=e.R-10,i=-e.half,a=Math.asin((i4-e.cz)/r),s=Math.PI-a,c=[];for(let e=s;e>a;e-=14/r)c.push(e);let l=new Sn(2.6,2.6,1.4,16,1,!0).rotateX(Math.PI/2),u=new L(l,n,c.length),d=new L(new ge(2,16).rotateY(Math.PI),_(t,n4),c.length),f=new Float32Array(c.length*3),p=new D,m=new ce,h=[];c.forEach((t,n)=>{let a=r*Math.cos(t),o=e.cz+r*Math.sin(t);m.setFromAxisAngle(new R(0,0,1),t),p.compose(new R(a,o,i-.2),m,new R(1,1,1)),u.setMatrixAt(n,p),p.compose(new R(a,o,i-.6),m,new R(1,1,1)),d.setMatrixAt(n,p);let s=+(n>=c.length-a4);f[n*3]=s,s&&h.push(a,o,i-3)}),d.geometry.setAttribute(`aSlat`,new yt(f,3));let g=o(t,h,7,n4);for(let e of[u,d])e.frustumCulled=!1;let v=new F().add(u,d,g);return v.name=`rim-lamps`,v}var v4=2500,y4=class e{voyager;people;ring;ringInv;glow;shared;harbour;bake;places;lakes;bays;coast;scenery;ears;curtain;life;divisions;flare=0;lean=NaN;constructor(e,t,n,r,i,a,s,c,l,u,d,f,p,m,h){this.voyager=n,this.people=r,this.ring=i,this.ringInv=a,this.glow=s,this.shared=c,this.harbour=l,this.bake=u,this.places=d,this.lakes=f,this.bays=p,this.coast=m,this.ears=o(c,[],3,r4),e.add((this.curtain=new y1(c)).object),this.life=new Ev(c),this.divisions=r_(c),i.add(this.divisions.ticks),e.add(this.ears,this.life.group,m.group,n_(c)),this.scenery={group:e,singlePass:!0,shell:t,bounds:new pt(new R(0,600,-400),2300),basin:[h.x-(h.south+h.north)/2,(h.south+h.north)/2,(h.south-h.north)/2,c4],floor:o4,shore:m.shore,mirrors:e=>(m.mirrored(e),l.mirrored(e)),calm:{x:700,z:-780,half:[620,320],share:.72},meet:e=>{this.lakes.group.visible=this.bays.group.visible=C1(e,this.places)},opens:e=>1+.85*this.lakes.nearness(e)}}static async load(t){let n=new d().setMeshoptDecoder(m),[r,i,o,c,l,u,f,h,_,v,y,b]=await Promise.all([n.loadAsync(w2+`module.glb`),n.loadAsync(w2+`feet.glb`),n.loadAsync(w2+`crown.glb`),l1(T2,t,W[Er]),fetch(w2+`ring.json`).then(e=>e.json()),d4(`lm-ring.webp`),d4(`lm-ring-10.webp`,!0),d4(`lm-feet.webp`),d4(`lm-feet-10.webp`,!0),d4(`lm-crown.webp`),g.load(t),t_.load(t)]),x=(e,n)=>p(t,{albedo:t4[e]??t4.stone,sheen:e===`metal`?.25:0,emit:e===`glow`?[2.2,1.4,.55]:void 0,grain:e===`metal`?0:.8,bake:n}),S=new F,C=new F,w=new ee,T={uRingInv:{value:w},uStill:{value:1}};t.uRoof.value.setZ(l.cz).setW(l.rIn);let E={value:2.2},O={grid:l.grid,inset:l.inset,centre:l.cz,radius:l.R-45,joint:l.step*(l.R-45),lean:l.lean*E2},te=l.instances.map(e=>new D().makeTranslation(0,l.cz,0).multiply(new D().makeRotationZ(e.a))),ne=new Float32Array(l.instances.flatMap(e=>e.tile));r.scene.traverse(e=>{if(!(e instanceof A))return;let t=e.geometry;t.setAttribute(`aTile`,new yt(ne,2));let n=e4(e),r=x(n,{map:u,risen:f,tiled:O}),i=new L(t,n===`concrete`?m0(r,T,c.grain):r,te.length);te.forEach((e,t)=>i.setMatrixAt(t,e)),i.frustumCulled=!1,C.add(m4(i))});let re=()=>p(t,{albedo:[.035,.035,.04],sheen:.15}),ie=new pv(t,T,c.grain),ae=new C0(t,T,y,c.grain),oe=g4(l,a0(a(t,l.cz,l.rIn,w,E),T),h0(re(),T,c.grain)),[se,k,ce]=oe.children,le=[...C.children,se,k,ce,i.scene,o.scene,...c.great,...ie.great];ie.group.visible=ae.group.visible=!1,C.add(oe,_4(l,t,re()),ie.group,ae.group),o.scene.traverse(e=>{e instanceof A&&(e.material=x(e4(e),{map:v,risen:v}),m4(e))}),C.add(o.scene),S.add(C),i.scene.traverse(e=>{e instanceof A&&(e.material=x(e4(e),{map:h,risen:_}),e.material.side=2,e.updateWorldMatrix(!0,!1),e.geometry=p4(e.geometry.clone().applyMatrix4(e.matrixWorld),f4).applyMatrix4(e.matrixWorld.clone().invert()),m4(e))}),S.add(i.scene),c.rods.traverse(m4),c.rods.rotation.x=l.lean*E2,c.rods.position.z=-1.5,C.add(c.rods),S.add(c.group,C2(t,T));let ue=new g2(t,c.lamps,32),de=s(t);return le.push(de),S.add(y.object,ue.group,de),new e(S,le,y,ue,C,w,E,t,c,{sun:new R(l.sun[0],l.sun[2],-l.sun[1]).normalize(),lean:l.lean,risen:l.leanRestart},T,ie,ae,b,l.deep)}setHour(e){this.glow.value=2.2*(e.sun.hidden?.6:1);let n=!e.sun.hidden&&this.bake.sun.dot(new R(...t(e.sun)))>l4;this.shared.uBaked.value=+!!n,this.harbour.setHour(e,n)}seenFrom(e,t){this.voyager.detail=e.position.distanceTo(this.voyager.object.position)<100?`near`:`far`,this.harbour.seenFrom(e.position),this.coast.seenFrom(e),this.people.update(t,e)}kindle(e){this.coast.kindle(e),this.flare=Math.exp(-(((e-v4)/420)**2)),this.divisions.kindle(this.shared.uRise.value,this.flare)}update(e){let t=e.voyager,n=this.voyager.object;n.position.set(t.x,t.y,t.z),n.rotation.set(t.pitch,t.heading,t.bank,`YXZ`),this.voyager.apply(t.pose),this.life.update(e.time),this.harbour.setTime(e.time,e.lamps),this.scenery.floor=this.lakes.floorUnder(n.position)??o4;let r=e.lean!==this.lean;if(r){this.lean=e.lean,this.ring.rotation.x=-e.lean*E2,this.ring.updateMatrixWorld(!0);let t=Math.min(Math.max((this.bake.lean-e.lean)/(this.bake.lean-this.bake.risen),0),1);this.shared.uRise.value=t,this.harbour.setRisen(t),this.divisions.kindle(t,this.flare),this.places.uStill.value=we.smoothstep(e.lean,this.bake.lean-6,this.bake.lean-2),this.ringInv.setFromMatrix4(this.ring.matrixWorld).transpose(),this.shared.uRoof.value.setX(Math.sin(e.lean*E2)).setY(Math.cos(e.lean*E2))}this.curtain.update(e.lean,e.curtain),n.updateMatrixWorld(!0),this.bays.meet(this.voyager,this.ring.matrixWorld);let i=[],a=[],o=new R;for(let t of e.ears)o.set(...t.at),t.ring&&o.applyMatrix4(this.ring.matrixWorld),i.push(o.x,o.y,o.z),a.push(t.lit);return this.ears.geometry.setAttribute(`position`,new j(i,3)),this.ears.geometry.setAttribute(`lit`,new j(a,1)),r}},b4=128,x4=70,S4=10,C4=`
uniform sampler2D uPath;   // place and reach, every step along it
uniform float uLong;       // metres from end to end
uniform float uRun;        // metres the air has gone
uniform float uPxPerRad;
attribute vec4 aThread;    // where it began, its bearing round the middle, how far out, how long
varying vec3 vP;
varying float vAlong;
varying float vSide;
varying float vThin;
vec4 at(float d) {
  float k = clamp(d / uLong, 0.0, 1.0) * ${127 .toFixed(1)};
  float i = min(floor(k), ${126 .toFixed(1)});
  return mix(texelFetch(uPath, ivec2(int(i), 0), 0), texelFetch(uPath, ivec2(int(i) + 1, 0), 0), k - i);
}
vec3 thread(float d) {
  vec4 c = at(d);
  vec3 dir = normalize(at(d + 12.0).xyz - at(d - 12.0).xyz);
  vec3 side = normalize(cross(dir, vec3(0.0, 1.0, 0.02)));
  float a = aThread.y + 0.5 * sin(d * 0.011 + aThread.y * 5.0);
  return c.xyz + (side * cos(a) + cross(side, dir) * sin(a)) * c.w * aThread.z;
}
void main() {
  float d = mod(aThread.x * uLong + uRun * (0.8 + 0.4 * fract(aThread.y * 3.7)), uLong) + (uv.x - 0.5) * aThread.w;
  vec3 p = thread(d), q = thread(d + 2.0);
  float away = distance(p, cameraPosition), px = away / uPxPerRad;
  float half_ = max(0.42 * (0.4 + fract(aThread.y * 5.3)), px * 1.4);
  vP = p + normalize(cross(q - p, p - cameraPosition)) * (uv.y - 0.5) * 2.0 * half_;
  vAlong = uv.x;
  vSide = uv.y * 2.0 - 1.0;
  float ends = smoothstep(0.0, 0.08, d / uLong) * smoothstep(1.0, 0.9, d / uLong);
  vThin = ends * smoothstep(18.0, 90.0, away) * (1.0 - smoothstep(420.0, 1100.0, away)) * step(0.3, vP.y);
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
}
`,w4=`
${ne}
${h1}
uniform float uPower;
varying vec3 vP;
varying float vAlong;
varying float vSide;
varying float vThin;
void main() {
  float k = pow(sin(3.14159 * vAlong), 1.6) * (1.0 - vSide * vSide) * vThin * uPower;
  if (k < 0.002) discard;
  gl_FragColor = vec4(waterLight(vP, normalize(vP - cameraPosition)) * k, 1.0);
}
`,T4=class{wind;most;mesh;run=0;power={value:0};gone={value:0};constructor(e,t,n,r){this.wind=t,this.most=n;let i=ie(t.points.map(e=>e.at)),a=new Float32Array(512);for(let e=0;e<b4;e++){let n=i.total*e/127,r=0;for(;r<t.points.length-2&&i.lengths[r+1]<n;)r++;let[o,s]=[t.points[r],t.points[r+1]],c=(n-i.lengths[r])/(i.lengths[r+1]-i.lengths[r]),l=(e,t)=>e+(t-e)*c;a.set([l(o.at.x,s.at.x),l(o.at.y,s.at.y),l(o.at.z,s.at.z),l(o.reach,s.reach)],e*4)}let o=new oe(a,b4,1,it,at);o.minFilter=o.magFilter=he,o.needsUpdate=!0;let s=Tt(r),c=Float32Array.from({length:280},(e,t)=>[s(),s()*2*Math.PI,.03+.2*s()**1.4,70+130*s()][t%4]),l=new et(1,1,S4,1),u=new st;u.index=l.index,u.setAttribute(`position`,l.getAttribute(`position`)),u.setAttribute(`uv`,l.getAttribute(`uv`)),u.setAttribute(`aThread`,new yt(c,4)),u.instanceCount=x4,this.mesh=new A(u,new ct({uniforms:{...e,uPath:{value:o},uLong:{value:i.total},uRun:this.gone,uPower:this.power},vertexShader:C4,fragmentShader:w4,transparent:!0,depthWrite:!1,side:2,blending:2})),this.mesh.frustumCulled=!1,this.mesh.renderOrder=14}update(e,t){this.power.value=Math.min(this.most,Math.max(0,this.power.value+(e?t:-t)*this.most*.6)),this.mesh.visible=this.power.value>.002;let{points:n}=this.wind;this.run+=t*n[n.length>>1].speed,this.gone.value=this.run}},E4=26,e3=`
uniform vec4 uSplash[4];   // x, z, seconds since, size
attribute vec4 aJet;                 // whose, how far out and which way, seed
varying vec3 vP;
varying vec4 vOwn;
varying float vAge;
void main() {
  vec4 s = uSplash[int(aJet.x)];
  float t = s.z, up = 1.0 - aJet.y;
  // Thrown up at once, highest in the middle, hanging, and falling back; the mist it leaves drifts wide.
  float v = 54.0 * sqrt(s.w) * mix(0.42, 1.0, up * up) * (0.75 + 0.25 * aJet.w), high = max(v * t - 4.9 * t * t, 0.0);
  float mist = smoothstep(1.0, 6.0, t);
  high = max(high, 16.0 * s.w * mist * (0.5 + aJet.w));
  float wide = s.w * (10.0 + 5.5 * t) * (0.7 + 0.8 * aJet.w);
  vec2 out_ = vec2(cos(aJet.z), sin(aJet.z)) * aJet.y * s.w * (20.0 + 8.0 * t);
  vec3 foot = vec3(s.x + out_.x, 0.0, s.y + out_.y);
  vec2 to = normalize(cameraPosition.xz - foot.xz);
  vP = foot + vec3(-to.y, 0.0, to.x) * (uv.x - 0.5) * wide * (0.55 + 0.6 * uv.y) + vec3(0.0, uv.y * high, 0.0);
  vOwn = vec4(uv, aJet.w, high);
  vAge = s.w > 0.0 ? t : 99.0;
  gl_Position = vAge < 14.0 ? projectionMatrix * viewMatrix * vec4(vP, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}
`,t3=`
${ne}
${h1}
varying vec3 vP;
varying vec4 vOwn;
varying float vAge;
void main() {
  float y = vOwn.y * vOwn.w;
  // Its water is thrown past the eye fast at first, and slows as it hangs.
  vec2 q = vec2((vOwn.x - 0.5) * 2.4 + vOwn.z * 17.0, y * 0.035 - 1.1 * vAge + 0.055 * vAge * vAge);
  float n = fbm2(q * 1.3 + 0.35 * fbm2(q * 3.1)) * 0.65 + 0.35 * noise2(vec2(q.x * 9.0, q.y * 1.7));
  float side = 1.0 - pow(abs(vOwn.x - 0.5) * 2.0, 2.0);
  float top = 1.0 - smoothstep(0.55, 1.0, vOwn.y + 0.35 * (n - 0.5));
  float k = smoothstep(0.34, 0.66, n + 0.2 * side - 0.1) * side * top * (1.0 - smoothstep(4.0, 14.0, vAge)) * smoothstep(0.0, 0.25, vAge) * 0.95;
  if (k < 0.004) discard;
  gl_FragColor = vec4(hazeTo(waterLight(vP, normalize(vP - cameraPosition)), cameraPosition, vP) * k, k);
}
`,n3=`
uniform float uTime;
uniform float uPower;
varying vec2 vAt;
void main() {
  // A quiet line, and over and over a light that runs along it toward the mullion and is gone off its end.
  float run = fract(uTime * 0.42) * 1.35, d = run - vAt.x;
  float pulse = d > 0.0 ? exp(-d * 9.0) : exp(d * 60.0);
  float soft = 1.0 - vAt.y * vAt.y;
  gl_FragColor = vec4(vec3(1.0, 0.66, 0.32) * (0.5 + 5.0 * pulse) * soft * uPower * smoothstep(0.0, 0.1, vAt.x), 1.0);
}
`,r3=class{group=new F;threads;plume;at=Array.from({length:4},()=>new xe(0,0,99,0));curb;curbPower={value:0};constructor(e,t){let n={id:`leap`,points:t.lines.find(e=>e.id===`m900`).points.filter(e=>e.y<1080).map((e,t)=>({at:er(e.x,e.y,e.z+3),speed:46,reach:t<4?5:13}))};this.threads=[...(t.winds??[]).map((t,n)=>new T4(e,t,.055,41+n)),new T4(e,n,.55,47)];let r=new et(1,1).translate(0,0,0),i=Tt(5),a=new st;a.index=r.index,a.setAttribute(`position`,r.getAttribute(`position`)),a.setAttribute(`uv`,r.getAttribute(`uv`)),a.setAttribute(`aJet`,new yt(Float32Array.from({length:416},(e,t)=>[Math.floor(t/4/E4),Math.sqrt(i()),i()*2*Math.PI,i()][t%4]),4)),a.instanceCount=104,this.plume=new A(a,new ct({uniforms:{...e,uSplash:{value:this.at}},vertexShader:e3,fragmentShader:t3,transparent:!0,depthWrite:!1,side:2,blending:5,blendSrc:201,blendDst:205})),this.plume.frustumCulled=!1,this.plume.renderOrder=13;let o=op(wp.row,wp.x0),s=[],c=[],l=[];for(let[e,t]of[[z(0,.36,-X+.55),z(0,.36,-X-.25)],[z(0,.36,-X-.27),z(0,-.5,-X-.27)]]){let n=s.length/3;for(let n of[wp.x0,wp.x1])for(let[r,i]of[e,t].entries()){let e=cp(o,n,i.z,i.y),t=er(e.x,e.y,e.z);s.push(t.x,t.y,t.z),c.push((n-wp.x0)/(wp.x1-wp.x0),r*2-1)}l.push(n,n+1,n+2,n+1,n+3,n+2)}let u=new pe;u.setAttribute(`position`,new j(s,3)),u.setAttribute(`uv`,new j(c,2)),u.setIndex(l),this.curb=new A(u,new ct({uniforms:{...e,uPower:this.curbPower},vertexShader:`varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }`,fragmentShader:n3,transparent:!0,depthWrite:!1,side:2,blending:2})),this.curb.frustumCulled=!1,this.curb.renderOrder=14,this.group.add(...this.threads.map(e=>e.mesh),this.plume,this.curb)}update(e,t){for(let n of this.threads)n.update(n.wind.id===`leap`?e.leap:e.blows(n.wind.id),t);this.at.forEach((t,n)=>{let r=e.splashes[e.splashes.length-1-n];r?t.set(r.at.x,r.at.z,r.age,r.size):t.set(0,0,99,0)}),this.plume.visible=e.splashes.length>0,this.curbPower.value=Math.min(1,Math.max(0,this.curbPower.value+(e.leap?t:-t))),this.curb.visible=this.curbPower.value>0}},i3={walkway:`iron`,shoe:`iron`,"fallen-lamp":`iron`},a3=32,o3=.08,s3=new k(.55,.9,1.1),c3=new k(9,4.6,1.5),l3=e=>new ce().setFromEuler(new cn(e.x,e.y,e.z,`YZX`)),u3=(e,t)=>e.compose(new R(t.p.x,t.p.y,t.p.z),new ce(t.q.x,t.q.y,t.q.z,t.q.w),new R(1,1,1)),d3=e=>new D().compose(new R(e.at.x,e.at.y,e.at.z),e.rot?l3(e.rot):new ce,new R(1,1,1)),f3=new D().makeScale(0,0,0),p3=e=>Math.sin(e*127.1+11.7)*43758.5453%1;function m3(e,t){return new ct({uniforms:{uColor:{value:t},uPower:{value:0}},vertexShader:`varying vec3 vN; varying vec3 vW; varying vec2 vUv;
      void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,fragmentShader:`uniform vec3 uColor; uniform float uPower; varying vec3 vN; varying vec3 vW; varying vec2 vUv;
      void main() { float f = abs(dot(normalize(vN), normalize(cameraPosition - vW)));
        ${e?`float a = 0.05 + pow(1.0 - f, 3.0);`:`float a = f * f * f * (1.0 - vUv.y) * (1.0 - vUv.y) * smoothstep(15.0, 260.0, distance(cameraPosition, vW));`}
        gl_FragColor = vec4(uColor * uPower * a, 1.0); }`,transparent:!0,depthWrite:!1,side:2,blending:2})}function h3(){let e=m3(!0,s3);return e.fragmentShader=`uniform vec3 uColor; uniform float uPower; varying vec2 vUv; varying vec3 vN; varying vec3 vW;
    void main() { float r = length(vUv - 0.5) * 2.0; float a = smoothstep(0.86, 0.985, r) * (1.0 - smoothstep(0.985, 1.0, r)); gl_FragColor = vec4(uColor * uPower * a, 1.0); }`,e}var g3={r:12,teeth:54,thick:5};function _3(e){let t=p(e,{albedo:[.075,.062,.05],sheen:.22,grain:.5}),n=p(e,{albedo:[.3,.285,.25],grain:.9});t.side=n.side=2;let r=new rn,i=g3.teeth*4;for(let e=0;e<=i;e++){let t=(e+.5)/i*2*Math.PI,n=e%4<2&&![7,8,31,40].includes(e>>2)?g3.r:g3.r-.8;e===0?r.moveTo(n*Math.cos(t),n*Math.sin(t)):r.lineTo(n*Math.cos(t),n*Math.sin(t))}for(let e=0;e<9;e++){let t=new nt,[n,i]=[e/9*2*Math.PI+.13,(e+1)/9*2*Math.PI-.13];t.absarc(0,0,9.3,n,i,!1),t.absarc(0,0,7,i,n,!0),r.holes.push(t)}let a=new A(new le(r,{depth:g3.thick,bevelEnabled:!0,bevelSize:.25,bevelThickness:.3,bevelSegments:1,curveSegments:10}).translate(0,0,-g3.thick/2),t),o=p(e,{albedo:[.24,.124,.042],sheen:.44,grain:.9}),s=-g3.thick/2-.33;for(let[e,t]of[[3.1,.48],[5.75,.11],[6.35,.24],[10.1,.16]])a.add(new A(new en(e,e+t,72).rotateY(Math.PI).translate(0,0,s),o));let c=new L(new C(.12,1,.18),o,g3.teeth);for(let e=0;e<c.count;e++){let t=e*2*Math.PI/c.count,n=e%6==0,r=n?4.7:5.3;c.setMatrixAt(e,new D().makeRotationZ(t).scale(new R(n?3:1,n?1.8:.48,1)).setPosition(-r*Math.sin(t),r*Math.cos(t),s))}a.add(c);let l=new A(new Sn(2.2,2.9,9,20).rotateX(Math.PI/2),t),u=new Sn(5.2,8.6,27,7,6).rotateY(.3),d=u.getAttribute(`position`);for(let e=0;e<d.count;e++){let[t,n,r]=[d.getX(e),d.getY(e),d.getZ(e)],i=1+.16*Math.sin(n*.9+t*.7)*Math.sin(r*.8+n*.3);d.setXYZ(e,t*i,n>13?n-3.2+2.6*Math.sin(t*1.3+r):n,r*i)}u.computeVertexNormals();let f=new A(u,n);f.position.set(0,0,9.5);let m=new F().add(a,l,f),h=new R(gp.x-hp.x,0,gp.z-hp.z).normalize();return m.position.set(gp.x-h.x*4.4,gp.y,gp.z-h.z*4.4),m.rotation.set(.05,Math.atan2(-h.x,-h.z),.04,`YXZ`),m}var v3=class{group=new F;blades=[];boxes=[];keeper;keeperLight;crownLight;beam;carrier;shells;ripples;lamps;ramp;pinion;ray;stirred;poses=new Map;lampsLit=23;set=-1;constructor(e,t,n){let r=e.scenery.group;r.add(this.group);let[i,a,,s]=r.getObjectByName(`lens`).children,c=i.material;for(let e of[i,a,s])e.visible=!1;let l=new D().makeRotationX(-Math.PI/2),u={whole:[],broken:[]},d=(e,t,n)=>n.push({part:e,seed:Math.abs(p3(n.length+(n===u.whole?0:500))),length:t.size.x,local:d3(t).multiply(l).scale(new R(t.size.x,t.size.z/np.depth*a3/32,1))}),f=new Set(n.slats.filter(e=>or(e.row)!==null&&!rr.some(t=>Math.abs(t-e.x1)<9)&&e.x1<1290).map(e=>e.id)),m=new Set(Z.flatMap(e=>e.slat??[]));for(let e of n.slats)n.ears.find(t=>t.id===`${e.id}-e`)?.job===`still`&&m.add(e.id);for(let e of n.slats)if(m.has(e.id)){let t=f.has(e.id)?u.broken:u.whole;t.push({part:`ring`,seed:Math.abs(p3(t.length+(t===u.whole?0:500))),length:e.x1-e.x0,local:new D().makeTranslation((e.x0+e.x1)/2,e.row,0).scale(new R(e.x1-e.x0,a3/32,1))})}let h=[],g=[];for(let e of n.parts)for(let t of e.solids){t.is===`slat`&&(m.has(e.id)||d(e.id,t,f.has(e.id)||e.id.startsWith(`hanging`)?u.broken:u.whole));let n=i3[t.is??``];n&&(n===`iron`?h:g).push({part:e.id,local:d3(t).scale(new R(t.size.x,t.size.y,t.size.z))})}for(let e of n.slats)for(let t of f.has(e.id)?[e.x0+2]:[e.x0+2,e.x1-2])h.push({part:`ring`,local:new D().makeTranslation(t,e.row,0).scale(new R(4,5,6))});for(let[t,n,r]of[[new C(1,32,.4),c,u.whole],[h4(),c,u.broken]]){let i=new yt(new Float32Array(r.flatMap(e=>[(e.seed-.5)*2*o3,e.seed,e.length])),3);t.setAttribute(`aSlat`,i);let a=new L(t,n,r.length);a.renderOrder=5,this.blades.push({mesh:a,list:r,slat:i}),e.scenery.shell.push(a),this.add(a,!0)}for(let[e,n,r]of[[h,s.geometry,s.material],[g,new C(1,1,1),p(t,{albedo:[.42,.4,.36],grain:.8})]]){let t=new L(n,r,e.length);this.boxes.push({mesh:t,list:e}),this.add(t,!0)}let _=r.getObjectByName(`rim-lamps`);_&&(this.lamps={discs:_.children[1].geometry.getAttribute(`aSlat`),halo:_.children[2]}),this.keeper=new A(new C(3.4,2.4,2.4),p(t,{albedo:[.06,.055,.05],sheen:.2})),this.add(this.keeper),this.keeperLight=o(t,[0,0,0],2.4,new k(40,34,22)),this.crownLight=o(t,[0,0,0],22,c3,[0]),this.group.add(this.keeperLight,this.crownLight);let[v,y]=[Math.cos(40*M),Math.sin(40*M)];this.ramp=C2(t,e.places,[{foot:{x:_p.x,y:-.7,z:_p.z},along:{x:-y,y:0,z:v},up:{x:v,y:0,z:y},face:{x:0,y:1,z:0},outline:[[-30,0],[30,0],[28.5,19],[17,24.5],[9,28],[-6,23.5],[-14,27],[-29,21]],shod:!0,sky:[.08,.4]}]),this.ramp.matrixAutoUpdate=!1,this.stirred=new r3(t,n),this.group.add(this.ramp,this.stirred.group),this.pinion=_3(t),this.pinion.traverse(e=>e instanceof A&&e.layers.enable(1)),this.group.add(this.pinion);let b=new Sn(1,1,1,20,1,!0).translate(0,.5,0);this.beam=new A(b,m3(!1,new k(3.2,2.2,1.1))),this.carrier=new A(b,m3(!1,s3)),this.ray=new A(b,m3(!1,new k(2.6,1.5,.7))),this.shells=Array.from({length:5},()=>new A(new ht(1,40,20),m3(!0,s3))),this.ripples=Array.from({length:5},()=>new A(new en(.8,1,96).rotateX(-Math.PI/2),h3()));for(let e of[this.beam,this.carrier,this.ray,...this.shells,...this.ripples])e.frustumCulled=!1,e.renderOrder=20,this.group.add(e)}add(e,t=!1){e.frustumCulled=!1,t&&e.layers.enable(1),this.group.add(e)}update(e,t,n){let r=new D,i=new D,a=new Set;for(let t of e.parts.keys()){let{p:n,q:r}=e.parts.get(t),i=n.x+n.y*1.3+n.z*1.7+r.x*911+r.y*1013+r.z*1117+r.w*1223;this.poses.get(t)!==i&&a.add(t),this.poses.set(t,i)}for(let t of this.poses.keys())e.parts.has(t)||(this.poses.delete(t),a.add(t));let o=e.lensSet!==this.set;this.set=e.lensSet;let s=o3*2*(1-e.lensSet);for(let t of this.blades){let n=!1;t.list.forEach(({part:c,local:l,seed:u},d)=>{if(!o&&!a.has(c))return;n=!0;let f=e.parts.get(c),p=(u-.5)*s;t.mesh.setMatrixAt(d,f?u3(r,f).multiply(l).multiply(i.makeRotationX(p)):f3),t.slat.setX(d,p)}),n&&(t.mesh.instanceMatrix.needsUpdate=!0,t.slat.needsUpdate=!0)}for(let t of this.boxes){let n=!1;t.list.forEach(({part:i,local:o},s)=>{if(!a.has(i))return;n=!0;let c=e.parts.get(i);t.mesh.setMatrixAt(s,c?u3(r,c).multiply(o):f3)}),n&&(t.mesh.instanceMatrix.needsUpdate=!0)}let c=e.lamps.filter(e=>e.lit).length;if(this.lamps&&c!==this.lampsLit){this.lampsLit=c;let{discs:e,halo:t}=this.lamps;for(let t=0;t<e.count;t++)e.setX(t,+(t>=e.count-c));let n=t.geometry.getAttribute(`lit`);for(let e=0;e<n.count;e++)n.setX(e,+(e>=n.count-c));e.needsUpdate=n.needsUpdate=!0}let l=e.parts.get(`ring`)??rt,u=new ce(l.q.x,l.q.y,l.q.z,l.q.w);this.keeper.position.set(e.keeper.at.x,e.keeper.at.y,e.keeper.at.z),this.keeper.quaternion.copy(u),this.keeperLight.position.copy(this.keeper.position).add(new R(0,0,-3.2).applyQuaternion(u)),this.keeperLight.geometry.getAttribute(`lit`).setX(0,.25+e.keeper.blink),this.keeperLight.geometry.getAttribute(`lit`).needsUpdate=!0;let d=new R(nf.x,nf.y,nf.z).applyQuaternion(u).add(new R(l.p.x,l.p.y,l.p.z));this.crownLight.position.copy(d),this.crownLight.geometry.getAttribute(`lit`).setX(0,e.crown.lamp),this.crownLight.geometry.getAttribute(`lit`).needsUpdate=!0,this.shine(this.beam,d,new R(0,0,1).applyQuaternion(u),5,9e3,e.crown.beam);let f=e.parts.get(`ramp`);f&&(u3(this.ramp.matrix,f),this.ramp.matrixWorldNeedsUpdate=!0),this.pinion.children[0].rotation.z=e.pinion;let[p,m]=[new R(_p.x+8,9,_p.z+7),new R(gp.x,gp.y,gp.z)];this.shine(this.ray,p,m.clone().sub(p),1.6,p.distanceTo(m),.5*e.ray),this.stirred.update({blows:t=>!e.lulled.has(t),splashes:e.splashes,leap:e.leap},n);let h=e.voyager;this.shine(this.carrier,new R(h.at.x,h.at.y,h.at.z),new R(t.x,t.y,t.z),.22,90,h.carrier?.5+.2*Math.sin(e.time*9):0);let g=e.waves.filter(e=>!e.carrier||e.age<1.2),_=(e,t,n,r,i)=>{if(e.visible=!!t&&t.age<n,!e.visible)return;let a=t.medium===`structure`?4+t.age*45:Math.min(t.radius,1800);e.position.set(t.origin.x,i??t.origin.y,t.origin.z),e.scale.setScalar(Math.max(a,.5)),e.material.uniforms.uPower.value=r*(1-t.age/n)**2},v=g.filter(e=>e.medium===`water`).reverse(),y=g.filter(e=>e.medium===`air`||e.medium===`structure`).reverse();return this.ripples.forEach((e,t)=>_(e,v[t],3,.8,.12)),this.shells.forEach((e,t)=>_(e,y[t],1.6,.35)),[...a].some(e=>!e.startsWith(`hanging`))}shine(e,t,n,r,i,a){e.visible=a>.002,e.visible&&(e.position.copy(t),e.quaternion.setFromUnitVectors(new R(0,1,0),n.normalize()),e.scale.set(r,i,r),e.material.uniforms.uPower.value=a)}},y3=class{state;context;out;scored=!0;ready;sources=[];stems=new Map;manifest;restartEnds;stopped=!1;constructor(e,t,n){this.state=e,this.context=t,this.out=n,this.ready=this.load().catch(e=>console.warn(e))}async load(){let e=await fetch(`/cyberworlds/music/world-1/manifest.json`);if(!e.ok)throw Error(`Could not load the score (${e.status})`);let t=await e.json(),n=this.context,r=await Promise.all(Object.entries(t.stems).map(async([e,t])=>({id:e,stem:t,buffer:await ln(n,`world-1/`+t.file).catch(e=>console.warn(e))})));if(this.stopped)return;let i=n.currentTime+.06,a=new BiquadFilterNode(n,{type:`lowshelf`,frequency:320,gain:1.6});a.connect(this.out);for(let{id:e,stem:o,buffer:s}of r){if(!s)continue;let r=new GainNode(n,{gain:0});r.connect(a),this.sources.push(Et(n,r,s,i,t.pad/t.sampleRate,o.loopSamples/t.sampleRate)),this.stems.set(e,r)}this.manifest=t}async restart(e,t){let n=e.oneShots.restart,r=await ln(this.context,`world-1/`+n.file),i=n.downbeat+this.context.currentTime-t;if(this.stopped||i>=r.duration)return;this.restartEnds=this.context.currentTime+r.duration-i;let a=new AudioBufferSourceNode(this.context,{buffer:r});a.connect(new GainNode(this.context,{gain:.42})).connect(this.out),this.sources.push(a),a.start(0,i)}frame(){let{manifest:e,state:t}=this;if(!e)return;let n=t.scene.restart,r=this.context.currentTime;t.story.act===`restart`&&n!==void 0&&this.restartEnds===void 0&&(this.restartEnds=0,this.ready=this.restart(e,r-(t.time-n)).catch(e=>console.warn(e)));let i=this.restartEnds!==void 0&&r<this.restartEnds-2?`restart`:t.voyager.run?`run`:[`bays`,`crown`].includes(t.story.act)?`before`:`exploring`;for(let[t,n]of this.stems)nn(n.gain,e.states[i].includes(t)?e.stems[t].gain:0,r,i===`run`?.65:1.15)}stop(){this.stopped=!0;for(let e of this.sources)e.stop()}},b3=`
struct Cast { float tone; float high; float stain; float seam; };
float sees(float f, float px) { return 1.0 - smoothstep(0.15, 0.6, f * px); }
/** Every scale of grain from a hand to a millimetre, as much of it as a pixel can hold; its mean is 0. */
float grainOf(vec2 q, float px) {
  mat2 R = mat2(0.8, 0.6, -0.6, 0.8);
  float g = 0.0, a = 0.15, f = 1.3;
  for (int i = 0; i < 6; i++) {
    float s = sees(f, px);
    if (s <= 0.0) break;
    g += (noise2(q * f + float(i) * 1.7) - 0.5) * a * s;
    q = R * q;
    f *= 2.9;
    a *= 1.13;
  }
  return g;
}
/** Holes the air left in the pour: few, round, dark. */
float holesOf(vec2 q, float f, float px) {
  float s = sees(f, px);
  if (s <= 0.0) return 0.0;
  vec2 c = floor(q * f), o = fract(q * f) - 0.5;
  vec2 h = fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)))) * 43758.5);
  float r = 0.02 + 0.15 * h.x * h.x * h.y;
  vec2 to = o - (h - 0.5) * 0.7;
  float far = length(to * vec2(1.0, 0.7 + 0.6 * h.y)) * (1.0 + 0.7 * (noise2(q * f * 5.0) - 0.5));
  return step(0.62, fract(h.x * 7.3 + h.y * 3.1)) * (1.0 - smoothstep(r * 0.6, r, far)) * s;
}
/** \`lift\` is the height of one pour, 0 where the stone lies flat and shows none. */
Cast castOf(vec2 q, float px, float lift, float own) {
  Cast s;
  float grain = grainOf(q, px);
  float broad = noise2(q * 0.055 + own) * 0.6 + noise2(q * 0.17 + own * 2.0) * 0.4 - 0.5;
  s.tone = 1.0 + 0.34 * broad + 0.85 * grain;
  s.high = grain * 0.5;
  s.seam = 0.0;
  s.stain = 0.0;
  if (lift > 0.0) {
    float y = q.y + (noise2(vec2(q.x * 0.045, own)) - 0.5) * min(lift, 3.0) * 0.35 + (noise2(vec2(q.x * 0.6, own + 3.0)) - 0.5) * 0.05;
    float k = floor(y / lift), over = (y / lift - k) * lift, under = lift - over;
    float w = max(0.022, px * 1.2);
    float whole = 0.35 + 0.65 * smoothstep(0.30, 0.55, noise2(vec2(q.x * 0.5, k * 2.7 + own)));
    s.seam = (1.0 - smoothstep(w * 0.4, w, min(over, under))) * min(1.0, 0.030 / w) * whole;
    // Gravel shows just over a seam, where the pour was thin.
    float gravel = smoothstep(0.55, 0.75, noise2(q * vec2(5.0, 6.5) + k)) * exp(-over / 0.16) * smoothstep(0.45, 0.6, noise2(vec2(q.x * 0.23, k * 1.3))) * sees(6.0, px);
    // Long streaks, and short ones that hang from the seams.
    float run = noise2(vec2(q.x * 0.55, q.y * 0.020 + own)) * 0.55 + noise2(vec2(q.x * 2.3 + 4.0, q.y * 0.05)) * 0.45;
    float hang = smoothstep(0.50, 0.78, noise2(vec2(q.x * 1.9, k * 3.1))) * exp(-under / (lift * 0.42));
    s.stain = clamp(smoothstep(0.52, 0.72, run) * 0.75 + hang * 0.55, 0.0, 1.0);
    s.tone *= 1.0 + 0.05 * (fract(sin(k * 12.9 + own) * 437.5) - 0.5);
    s.tone *= (1.0 - 0.55 * s.seam) * (1.0 - 0.45 * gravel);
    s.high -= 0.4 * s.seam + 0.3 * gravel;
  }
  // They gather where the pour was stiff, and leave the rest whole.
  float stiff = smoothstep(0.42, 0.68, noise2(q * 0.21 + own + 6.0));
  float holes = max(holesOf(q, 1.7, px), holesOf(mat2(0.8, 0.6, -0.6, 0.8) * q + 3.7, 5.3, px)) * stiff * (lift > 0.0 ? 1.0 : 0.45);
  s.tone *= 1.0 - 0.55 * holes;
  s.high -= 0.55 * holes;
  return s;
}
/** The way a face is turned by how high its stone stands, \`depth\` metres for one. */
vec3 roughened(vec3 n, vec3 p, float high, float depth) {
  vec3 dx = dFdx(p), dy = dFdy(p);
  vec3 a = cross(dy, n), b = cross(n, dx);
  float det = dot(dx, a);
  vec3 g = sign(det) * (dFdx(high) * a + dFdy(high) * b) * depth;
  // Where one face meets another the height jumps: no grain stands steeper than this.
  g /= max(length(g) / max(abs(det) * 0.9, 1e-9), 1.0);
  return normalize(abs(det) * n - g + n * 1e-9);
}
`,x3=`/cyberworlds/places/`,$=e=>e.toFixed(4),S3=e=>`vec3(${e.map($).join(`, `)})`,C3=e=>S3([e.x,e.y,e.z]),w3=new k(2.9,2,1.32),T3={from:tr({x:0,y:1284,z:-1660}),to:new R(743,0,-529),fov:44,size:[1024,640]},E3=9e-4,e6=`
uniform float uReflect;
uniform float uPlane;
uniform mat4 uToRoom;
varying vec3 vRoom;
varying vec3 vNormalRoom;
varying vec3 vEye;
varying vec2 vUv;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vec3 n = mat3(modelMatrix) * normal;
  vec3 eye = cameraPosition;
  // In the mirror the room is drawn turned over: it is lit where it truly stands, and seen from under the water.
  vec3 t = w.xyz;
  if (uReflect > 0.5) { t.y = 2.0 * uPlane - t.y; n.y = -n.y; eye.y = 2.0 * uPlane - eye.y; }
  vRoom = (uToRoom * vec4(t, 1.0)).xyz;
  vNormalRoom = mat3(uToRoom) * n;
  vEye = (uToRoom * vec4(eye, 1.0)).xyz;
  vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`,t6=`
${ne}
uniform float uReflect;
uniform float uPlane;
uniform float uPxPerRad;
uniform mat4 uToRoom;
uniform vec3 uSunRoom;   // toward the low sun, in the room's axes
uniform vec3 uSunHere;
uniform float uEarLit;
varying vec3 vRoom;
varying vec3 vNormalRoom;
varying vec3 vEye;
varying vec2 vUv;
const float WEST = ${$(-q.x)};
const vec2 DOOR = vec2(${$(J.y)}, ${$(J.z)});
const vec3 FOOT = ${S3([Y.x,0,Y.z])}, UP = ${C3(Y.up)}, OUT = ${C3(Y.out)};
const vec3 GLASS = ${S3([Ed.x,0,Ed.z])};

float under(vec3 world) { return uReflect > 0.5 ? step(world.y, uPlane - 0.02) : 0.0; }
float fullAt(float u) { return pow(max(1.0 - pow(abs(u), 2.3), 0.0), 0.62) * (1.0 - 0.12 * u); }
/** How far inside the way in's outline a point of the west end lies, metres; the outline may be grown. */
float inDoor(vec2 yz, float grown) {
  float u = (yz.x - DOOR.x) / (${$(J.half)} * (1.0 + (grown - 1.0) * 0.3));
  return ${$(J.wide)} * grown * fullAt(u) - abs(yz.y - DOOR.y);
}
/** Where the stone is worn on its face: the bed of the body, and the three grooves its legs lay in. */
float pressed(float x, float l) {
  float u = (l - ${$(Y.print.at)}) / ${$(Y.print.half)};
  float bed = 0.0, legs = 0.0;
  if (abs(u) < 1.12) {
    float k = u / 1.12;
    float w = ${$(Y.print.wide)} * pow(max(1.0 - pow(abs(k), 2.3), 0.0), 0.62) * (1.0 - 0.12 * u);
    float q = min(abs(x) / max(w, 1e-3), 1.0);
    float t = min((1.0 - q * q) * 1.35, 1.0);
    bed = ${$(Y.print.deep)} * t * t * (3.0 - 2.0 * t) * max(1.0 - k * k * k * k, 0.0);
  }
  if (u < -0.35) {
    float down = min((-0.35 - u) / 1.5, 1.0), s = 0.42 + 0.62 * down;
    float o = min(abs(x), abs(abs(x) - s)) / 0.27;
    legs = 0.24 * exp(-o * o) * min(down * 4.0, 1.0);
  }
  return max(bed, legs) + 0.35 * min(bed, legs);
}
vec3 inSeat(vec3 p) { vec3 a = p - FOOT; return vec3(a.x, dot(a, UP), dot(a, OUT)); }
/** The standing stone between p and the sun, and, on its own face, the lip of the print. */
float shaded(vec3 p) {
  vec3 a = inSeat(p), d = vec3(uSunRoom.x, dot(uSunRoom, UP), dot(uSunRoom, OUT));
  if (p.y > 0.06 && a.y > -0.2 && a.y < 8.1 && abs(a.x) < 2.6 && a.z > -1.8 && a.z < 1.35) {
    float lit = 1.0;
    if (a.z > 0.1 && a.z < 1.0 && d.z > 0.02) {
      float far = min((1.0 - a.z) / d.z, 3.0);
      for (int i = 1; i <= 9; i++) {
        vec3 q = a + d * far * (float(i) - 0.5) / 9.0;
        lit = min(lit, max(smoothstep(-0.11, 0.05, q.z - (${$(Y.face)} - pressed(q.x, q.y))), smoothstep(1.7, 1.95, abs(q.x))));
      }
    }
    return lit;
  }
  vec3 lo = (vec3(-2.05, -1.0, -1.15) - a) / d, hi = (vec3(2.05, 7.75, 0.9) - a) / d;
  vec3 n = min(lo, hi), f = max(lo, hi);
  float t0 = max(n.x, max(n.y, n.z)), t1 = min(f.x, min(f.y, f.z));
  return 1.0 - smoothstep(0.0, 0.3, t1 - max(t0, 0.0));
}
/** How much of the low sun comes in by the door as far as p. */
float sunAt(vec3 p) {
  if (uSunRoom.x > -0.05) return 0.0;
  float t = (p.x - WEST) / -uSunRoom.x;
  vec3 q = p + uSunRoom * t, o = p + uSunRoom * (t + ${$(q.wall)} / -uSunRoom.x);
  float soft = 0.03 + 0.0045 * t;
  float s = smoothstep(-soft, soft, min(inDoor(q.yz, 1.0), inDoor(o.yz, 1.45)));
  return s > 0.0 ? s * shaded(p) : 0.0;
}
vec3 lamp(vec3 p, vec3 n, vec3 to, vec3 col, float soft) {
  vec3 d = to - p;
  float r2 = dot(d, d);
  return col * max((dot(n, d) / sqrt(r2) + 0.25) / 1.25, 0.0) / (r2 + soft);
}
const vec3 LIES = vec3(-14.5, 0.3, -5.0);   // the middle of what the evening lights on the floor, as the ring was found
/** The low sun, what it throws back off the floor and the stone, and the glass's own light when it is spoken to. */
vec3 comes(vec3 p, vec3 n) {
  vec3 e = uSunHere * max(dot(n, uSunRoom), 0.0) * sunAt(p);
  vec3 warm = uSunHere * vec3(0.42, 0.34, 0.26);
  e += lamp(p, n, LIES + vec3(0.0, 1.2, 0.0), warm * 4.6, 12.0) + lamp(p, n, FOOT + UP * 4.5 + OUT * 2.6, warm * 2.2, 5.0);
  return e + lamp(p, n, GLASS + vec3(0.0, 0.5, 0.0), vec3(0.45, 1.0, 0.75) * 30.0 * uEarLit, 6.0);
}
/** The slit and the way in, as wet or worn stone gives them back. */
vec3 sheen(vec3 p, vec3 r, float rough) {
  float t = (24.0 - p.z) / max(r.z, 1e-3), w = 0.5 + rough * t;
  vec3 q = p + r * t;
  vec3 c = step(0.0, r.z) * step(0.0, t) * smoothstep(-w, w, ${$(tf.half)} - abs(q.x - ${$(tf.x)})) * smoothstep(-w, w, min(q.y - 6.0, 34.0 - q.y)) * vec3(0.55, 0.68, 1.0) * 1.5 * ${$(tf.half)} / (${$(tf.half)} + w);
  t = (WEST - p.x) / min(r.x, -1e-3);
  w = 0.3 + rough * t;
  q = p + r * t;
  return c + step(r.x, 0.0) * smoothstep(-w, w, inDoor(q.yz, 1.0)) * vec3(1.25, 0.84, 0.66) * 3.0 / (3.0 + w);
}
float glows(vec3 o, vec3 d, float t, vec3 to) {
  float b = dot(to - o, d);
  float h = sqrt(max(dot(to - o, to - o) - b * b, 4.0));
  return (atan((t - b) / h) + atan(b / h)) / h;
}
/** The evening in the air: how much of the way d from o, t long, lies in the shaft that comes in by the door. */
float shaft(vec3 o, vec3 d, float t) {
  if (uSunRoom.x > -0.05) return 0.0;
  vec2 k = uSunRoom.yz / uSunRoom.x, size = vec2(${$(J.half*.97)}, ${$(J.wide*.94)});
  vec2 a = (o.yz - k * (o.x - WEST) - DOOR) / size, b = (d.yz - k * d.x) / size;
  float bb = max(dot(b, b), 1e-6), ab = dot(a, b);
  float h = ab * ab - bb * (dot(a, a) - 1.0);
  if (h <= 0.0) return 0.0;
  h = sqrt(h);
  float t0 = max((-ab - h) / bb, 0.0), t1 = min((-ab + h) / bb, t);
  if (d.x < 0.0) t1 = min(t1, (WEST - o.x) / d.x);
  float miss = dot(a, a) - ab * ab / bb;   // 0 through its middle, 1 at its edge
  vec3 m = o + d * 0.5 * (t0 + t1);
  float motes = 0.72 + 0.56 * noise2(vec2(dot(m, vec3(0.0, 0.35, 0.94)) * 0.9, m.x * 0.05 + uTime * 0.02));
  return max(t1 - t0, 0.0) * sqrt(max(1.0 - miss, 0.0)) * motes;
}
/** The room's air: dust that takes a little of what is far, glows under the slit, and shows the shaft. */
vec3 dusty(vec3 col) {
  vec3 d = vRoom - vEye;
  float t = length(d);
  d /= max(t, 1e-3);
  float T = exp(-0.0058 * t);
  vec3 air = vec3(0.034, 0.047, 0.058) * (1.0 - T);
  air += vec3(0.45, 0.64, 1.0) * 0.050 * (glows(vEye, d, t, vec3(${$(tf.x)}, 13.0, 25.0)) + glows(vEye, d, t, vec3(${$(tf.x)}, 27.0, 19.0)));
  float toward = max(dot(d, uSunRoom), 0.0);
  air += uSunHere * vec3(1.0, 0.80, 0.62) * 0.0044 * (0.5 + 1.2 * toward * toward) * shaft(vEye, d, t);
  return col * T + air;
}
`,n6=`
${t6}
${b3}
uniform sampler2D uMap;
uniform float uRange;
const vec3 DOWN = vec3(0.0, ${$(-Math.cos(V))}, ${$(Math.sin(V))});   // the way the rain has run
void main() {
  vec3 n = normalize(vNormalRoom);
  if (!gl_FrontFacing) n = -n;
  vec3 p = vRoom;
  vec3 world = (inverse(uToRoom) * vec4(p, 1.0)).xyz;
  if (under(world) > 0.5) discard;
  vec3 view = normalize(p - vEye);
  vec3 t = texture(uMap, vUv).rgb;
  vec3 a = inSeat(p);
  bool seat = a.y > 0.12 && a.y < 8.2 && abs(a.x) < 3.0 && a.z > -2.2 && a.z < 1.5 && p.y > 0.06;
  bool floor_ = !seat && n.y > 0.7 && p.y < 1.0;
  // Along the stone and up it: round the arch for the sides, so that a pour runs level from the floor to the ridge.
  vec2 q = seat ? (abs(n.x) > 0.75 ? vec2(a.z, a.y) : a.xy) : floor_ ? p.xz : abs(n.x) > 0.75 ? p.zy : vec2(p.x, ${$(yd.r)} * asin(min(p.y / ${$(yd.r)}, 1.0)));
  float px = distance(p, vEye) / uPxPerRad / clamp(-dot(n, view), 0.3, 1.0);
  Cast s = castOf(q, px, seat ? 0.0 : floor_ ? 7.5 : 1.55, n.x > 0.5 ? 1.7 : n.x < -0.5 ? 4.1 : sign(p.z) * 2.3 + (seat ? 9.0 : 0.0));
  vec3 albedo = seat ? mix(vec3(0.27, 0.262, 0.238), vec3(0.40, 0.378, 0.33), smoothstep(0.1, 0.9, a.y)) : floor_ ? vec3(0.27, 0.262, 0.238) : vec3(0.345, 0.335, 0.30);
  albedo *= s.tone;
  albedo = mix(albedo, albedo * vec3(0.36, 0.34, 0.30), s.stain * 0.28);
  // What has run down it since it leaned goes the way the world goes, across the old streaks.
  vec3 across = cross(n, DOWN);
  float lies = length(across);
  across /= max(lies, 1e-3);
  vec2 r = vec2(dot(p, across), dot(p, DOWN));
  float runs = smoothstep(0.55, 0.80, noise2(vec2(r.x * 0.21, r.y * 0.022 + 0.3)) * 0.55 + noise2(vec2(r.x * 0.9, r.y * 0.05)) * 0.30 + noise2(vec2(r.x * 4.1, r.y * 0.16)) * 0.15) * smoothstep(0.2, 0.6, lies) * (seat ? 0.25 : floor_ ? 0.5 : 0.85);
  albedo = mix(albedo, vec3(0.052, 0.062, 0.056), runs * 0.72);
  // The old rain's edge: dark and wet under it, a line of salt over it.
  float high = dot(p, -DOWN) + ${$(q.z*Math.sin(-V)-af(V).high)} + (noise2(p.xz * 0.6 + p.y) - 0.5) * 0.35;
  float wet = smoothstep(1.2, 0.25, high);
  albedo = mix(albedo, albedo * vec3(0.24, 0.29, 0.27), wet * 0.85);
  albedo += vec3(0.26, 0.25, 0.23) * smoothstep(0.22, 0.02, abs(high - 1.30)) * (0.25 + 0.75 * noise2(q * 3.0));
  // Worn: the floor where they came and where three feet stood, and the bed the body lay in, dark and smooth with it.
  float worn = floor_ ? clamp(-p.y * 5.0, 0.0, 1.0) * 0.55 : seat && a.z > 0.0 ? smoothstep(0.05, 0.42, ${$(Y.face)} - a.z) : 0.0;
  albedo = mix(albedo, floor_ ? albedo * 1.12 : vec3(0.158, 0.128, 0.098) * (0.8 + 0.2 * s.tone), worn);
  // Where the stone meets the floor its casting ends and the floor's begins.
  float met = abs(a.x) < 3.4 && abs(a.z) < 2.8 ? smoothstep(0.0, 0.3, seat ? a.y - 0.12 : length(max(abs(a.xz) - vec2(2.4, 1.4), 0.0))) : 1.0;
  vec3 b = roughened(n, p, s.high * met, 0.032 * (1.0 - 0.85 * worn) * (1.0 - 0.6 * wet));
  vec3 e = t * t * uRange;
  // The map does not know which way its light came; most of it comes down from the slit.
  e *= max(1.0 + 1.5 * dot(b - n, normalize(vec3(${$(tf.x)}, 22.0, 23.0) - p)), 0.0);
  vec3 col = albedo * (e + vec3(0.012, 0.015, 0.018) + comes(p, b));
  float gloss = clamp(0.02 + 0.10 * worn + 0.10 * wet + 0.05 * runs, 0.0, 0.3);
  float F = gloss + gloss * 6.0 * pow(clamp(1.0 - dot(b, -view), 0.0, 1.0), 5.0);
  col += sheen(p, reflect(view, normalize(mix(b, n, 0.5))), 0.22) * F;
  vec3 h = normalize(uSunRoom - view);
  col += uSunHere * sunAt(p) * (worn + wet) * 0.10 * pow(max(dot(b, h), 0.0), 40.0);
  gl_FragColor = vec4(dusty(col), 1.0);
}
`,r6=`
${t6}
uniform vec3 uAlbedo;
uniform float uGloss;
void main() {
  vec3 n = normalize(vNormalRoom);
  vec3 world = (inverse(uToRoom) * vec4(vRoom, 1.0)).xyz;
  if (under(world) > 0.5) discard;
  vec3 view = normalize(vRoom - vEye);
  vec3 e = vec3(0.05, 0.07, 0.09) * (0.8 + 0.4 * n.y) + lamp(vRoom, n, vec3(${$(tf.x)}, 14.0, 25.0), vec3(0.45, 0.66, 1.0) * 60.0, 12.0) + lamp(vRoom, n, vec3(12.0, 24.0, 2.0), vec3(0.5, 0.72, 0.82) * 40.0, 12.0);
  vec3 col = uAlbedo * (e + comes(vRoom, n)) + sheen(vRoom, reflect(view, n), 0.12) * uGloss * (0.4 + 2.0 * pow(1.0 - max(dot(n, -view), 0.0), 3.0));
  gl_FragColor = vec4(dusty(col), 1.0);
}
`,i6=`
${t6}
void main() {
  vec3 d = normalize(mat3(inverse(uToRoom)) * (vRoom - vEye));
  vec3 up = panoAt(vec3(d.x, max(d.y, 0.0), d.z), 0.0);
  float cosine = dot(normalize(d.xz), normalize(uSunDir.xz));
  if (d.y < 0.0) {
    vec2 x = d.xz / max(-d.y, 0.004) * 1.27;     // kilometres off
    float px = length(fwidth(x));
    float F = 0.03 + 0.97 * pow(1.0 - min(-d.y, 1.0), 6.0);
    vec3 sea = vec3(0.004, 0.022, 0.027) + panoAt(normalize(vec3(d.x, 0.10 - d.y, d.z)), 3.0) * F * 0.62;
    sea *= 0.86 + 0.28 * noise2(x * 1.7) * (1.0 - smoothstep(0.2, 1.0, px));
    float waves = mix(noise2(x * 21.0) * noise2(x.yx * 47.0) * 3.2, 0.8, smoothstep(0.01, 0.06, px));
    sea += vec3(2.6, 1.3, 0.55) * exp(-(1.0 - cosine) * 260.0) * waves * 0.55 * (0.4 + F);
    up = mix(sea, up, smoothstep(-0.012, 0.0, d.y) * 0.8);
  }
  up += vec3(1.0, 0.55, 0.26) * 0.9 * exp(-acos(clamp(dot(d, uSunDir), -1.0, 1.0)) * 9.0);
  gl_FragColor = vec4(dusty(up * vec3(1.15, 1.0, 0.92)), 1.0);
}
`,a6=`
${t6}
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  // Far beyond the glass: they stand still in the sky as the eye moves past the slit.
  vec3 d = normalize(vRoom - vEye);
  vec2 s = vec2(vRoom.x - ${$(tf.x)}, vRoom.y - 21.0) * 0.35 + d.xy / max(d.z, 0.3) * 2.2;
  float across = s.x + 0.9 + 0.09 * s.y;
  float river = exp(-pow(across + 1.6 * (noise2(vec2(s.y * 0.35, 2.0)) - 0.5), 2.0) * 0.55);
  float dust = fbm2(s * 1.3 + 7.0);
  float last = smoothstep(1.4, -0.6, s.x - 0.1 * s.y + 2.4 * (noise2(s * 0.5) - 0.5));
  vec3 col = vec3(0.62, 0.45, 0.32) * 0.38 * river * smoothstep(0.42, 0.75, dust) * (0.35 + smoothstep(0.45, 0.7, noise2(s * 6.0)));
  for (int i = 0; i < 3; i++) {
    float k = 2.2 * pow(2.1, float(i));
    vec2 g = s * k;
    vec2 c = floor(g);
    float is = step(1.0 - (0.10 + 0.55 * river * dust), h2(c + float(i) * 19.0)) * pow(h2(c + 5.0), 4.0);
    vec2 o = vec2(h2(c + 3.1), h2(c + 7.7)) * 0.5 + 0.25;
    float px = max(length(fwidth(g)), 1e-4);
    float r = max(0.09, px);
    col += mix(vec3(1.0, 0.78, 0.52), vec3(0.75, 0.9, 1.0), h2(c + 1.7)) * is * (1.0 - smoothstep(0.0, r, distance(fract(g), o))) * min(1.0, 0.0081 / (r * r)) * 9.0;
  }
  col = col * last * last + vec3(0.008, 0.024, 0.040);
  gl_FragColor = vec4(dusty(col), 1.0);
}
`,o6=`
${t6}
uniform sampler2D uFar;
void main() {
  vec3 d = normalize(vRoom - vEye);
  vec2 o = (vRoom.xz - GLASS.xz) / ${$(Ed.r)};
  float r = length(o);
  // A thick lens: it holds the harbour still and whole, and gives a little as the eye moves over it.
  vec2 q = o * (0.90 + 0.10 * r * r) + d.xz / max(-d.y, 0.35) * 0.10;
  vec2 uv = 0.5 + vec2(q.x * ${$(T3.size[1]/T3.size[0])}, -q.y) * 0.40;
  vec3 col = texture(uFar, uv).rgb * vec3(1.55, 1.5, 1.4) * (1.0 - 0.55 * smoothstep(0.72, 1.0, r));
  vec3 n = normalize(vec3(o.x * 0.10, 1.0, o.y * 0.10));
  col += sheen(vRoom, reflect(d, n), 0.02) * (0.03 + 0.7 * pow(1.0 - max(dot(n, -d), 0.0), 5.0));
  col += uSunHere * sunAt(vRoom) * 0.010;
  // It answers from its rim inward.
  col += vec3(0.35, 1.0, 0.72) * uEarLit * (0.10 + 1.5 * smoothstep(0.55, 1.0, r) * smoothstep(0.55, 1.0, r));
  gl_FragColor = vec4(dusty(col), 1.0);
}
`,s6=`
${t6}
uniform sampler2D uFloor;
varying vec4 vClip;
void main() {
  if (uReflect > 0.5) discard;
  vec3 world = (inverse(uToRoom) * vec4(vRoom, 1.0)).xyz;
  vec3 d = vRoom - vEye;
  float far = length(d);
  d /= far;
  vec3 up = vNormalRoom;
  float ndv = max(dot(up, -d), 0.02);
  float px = 1.0 - smoothstep(0.05, 0.4, length(fwidth(world.xz)));
  vec2 g = (vec2(noise2(world.xz * 0.55 + uTime * 0.05), noise2(world.zx * 0.55 - uTime * 0.04)) - 0.5) * 0.016
         + (vec2(noise2(world.xz * 2.6 - uTime * 0.13), noise2(world.zx * 2.6 + uTime * 0.11)) - 0.5) * 0.010 * px;
  vec2 uv = vClip.xy / vClip.w * 0.5 + 0.5 + vec2(g.x * 0.5, g.y * 1.1) * min(1.0, 14.0 / far);
  vec3 seen = texture(uFloor, clamp(uv, 0.002, 0.998)).rgb;
  float F = 0.2 + 0.8 * pow(1.0 - ndv, 3.0);
  // Down the bent way to the floor or the wall it lies against.
  vec3 w = refract(d, up, 0.752);
  float deep = min(w.y < 0.0 ? -vRoom.y / w.y : 1e3, w.z < 0.0 ? (-${$(q.z-2)} - vRoom.z) / w.z : 1e3);
  float T = exp(-0.34 * max(deep, 0.0)) * 0.86;
  vec3 col = seen * F + vec3(0.007, 0.014, 0.015) * (1.0 - T) * (1.0 - F);
  // The air before the water, as much of it as the water covers.
  float covers = 1.0 - (1.0 - F) * T;
  gl_FragColor = vec4(dusty(col) - dusty(vec3(0.0)) * (1.0 - covers), covers);
}
`,c6=e6.replace(`void main() {`,`varying vec4 vClip;
void main() {`).replace(`  gl_Position =`,`  vClip = projectionMatrix * viewMatrix * w;
  gl_Position =`),l6=`
${t6}

float stoneFar(vec3 q) {
  vec3 b = abs(q - vec3(0.0, 3.2, 0.0)) - vec3(1.25, 3.6, 0.15);
  float stone = length(max(b, 0.0)) + min(max(b.x, max(b.y, b.z)), 0.0) - 0.8;
  float print_ = (length((q - vec3(0.0, ${$(Y.print.at)}, ${$(Y.face+.15)})) / vec3(${$(Y.print.wide)}, ${$(Y.print.half)}, 0.75)) - 1.0) * 0.75;
  return max(stone, -print_);
}

void main() {
  vec3 o = vRoom, d = normalize(vRoom - vEye);
  if (d.x < 0.02) d = normalize(vec3(0.02, d.yz));
  // Through the thickness of the wall first: what misses the way in lands on its cheeks.
  vec3 q = o + d * ((WEST - o.x) / d.x);
  float in_ = inDoor(q.yz, 1.0), soft = max(fwidth(in_), 1e-3);
  float t = (${$(q.x)} - o.x) / d.x;
  vec3 n = vec3(-1.0, 0.0, 0.0);
  float down = d.y < -1e-4 ? -o.y / d.y : 1e4;
  if (down < t) { t = down; n = vec3(0.0, 1.0, 0.0); }
  // The arched sides: the ray in the round's own plane.
  float s = d.z < 0.0 ? -1.0 : 1.0;
  vec2 c = vec2(o.z + s * ${$(yd.past)}, o.y), g = d.zy;
  float a = max(dot(g, g), 1e-5), b = dot(c, g);
  float round_ = (-b + sqrt(max(b * b - a * (dot(c, c) - ${$(yd.r**2)}), 0.0))) / a;
  if (round_ < t) { t = round_; vec2 r = -(c + g * t) / ${$(yd.r)}; n = vec3(0.0, r.y, r.x); }
  vec3 albedo = n.y > 0.9 ? vec3(0.27, 0.262, 0.238) : vec3(0.345, 0.335, 0.30);
  // The standing stone.
  vec3 m = inSeat(o), w = vec3(d.x, dot(d, UP), dot(d, OUT));
  vec3 lo = (vec3(-2.05, 0.0, -0.9) - m) / w, hi = (vec3(2.05, 7.7, 0.9) - m) / w;
  vec3 near = min(lo, hi), far = max(lo, hi);
  float t0 = max(near.x, max(near.y, near.z)), t1 = min(far.x, min(far.y, far.z));
  if (t0 < t1 && t0 > 0.0 && t0 < t) {
    float gap = 1.0;
    for (int i = 0; i < 28 && gap > 0.02 && t0 < t1; i++) { gap = stoneFar(m + w * t0); t0 += gap * 0.85; }
    if (gap <= 0.02) {
      t = t0;
      albedo = vec3(0.40, 0.378, 0.33);
      vec3 q0 = m + w * t0;
      vec2 e = vec2(0.03, 0.0);
      vec3 g3 = normalize(vec3(stoneFar(q0 + e.xyy), stoneFar(q0 + e.yxy), stoneFar(q0 + e.yyx)) - stoneFar(q0) + 1e-5);
      n = g3.x * vec3(1.0, 0.0, 0.0) + g3.y * UP + g3.z * OUT;
    }
  }
  vec3 p = o + d * t;
  albedo *= 0.8 + 0.4 * noise2(n.y > 0.9 ? p.xz * 0.4 : vec2(p.x + p.z, p.y) * 0.4);
  vec3 cold = vec3(0.045, 0.085, 0.135) * (0.8 + 0.4 * n.y) + lamp(p, n, vec3(${$(tf.x)}, 14.0, 25.0), vec3(0.38, 0.66, 1.15) * 85.0, 12.0) + lamp(p, n, vec3(12.0, 24.0, 2.0), vec3(0.42, 0.74, 1.0) * 60.0, 12.0);
  vec3 col = albedo * (cold + comes(p + n * 0.1, n));
  if (n.y > 0.9 && length(p.xz - GLASS.xz) < ${$(Ed.r)}) col = vec3(0.006, 0.060, 0.052);
  if (dot(p, vec3(0.0, ${$(Math.cos(V))}, ${$(-Math.sin(V))})) < ${$(af(V).high-q.z*Math.sin(-V))}) col = col * 0.12 + vec3(0.006, 0.012, 0.014);
  col = col * exp(-0.0058 * t) + uSunHere * vec3(1.0, 0.80, 0.62) * 0.0044 * shaft(o, d, t);
  vec3 cheek = vec3(0.33, 0.31, 0.27) * (vec3(0.10, 0.12, 0.14) + uSunHere * 0.35 * step(DOOR.y, q.z));
  gl_FragColor = vec4(mix(cheek, col, smoothstep(-soft, soft, in_)) * 1.3, 1.0);
}
`,u6=class e{shared;place;doorway;u;room=new F;toRoom=new D;bob;line;pool;far={camera:new ae(T3.fov,T3.size[0]/T3.size[1],1,12e4),to:new Te(T3.size[0],T3.size[1],{type:pn,minFilter:hn,magFilter:hn,depthBuffer:!1}),stale:!0};seenAt=NaN;swing={off:0,rate:0,z:NaN,going:0,time:NaN};constructor(e,t,n){this.shared=e,this.u={...e,uToRoom:{value:this.toRoom},uSunRoom:{value:new R(0,1,0)},uSunHere:{value:new k},uEarLit:{value:0}};let r=(e,t={},n={})=>new ct({uniforms:{...this.u,...t},vertexShader:e6,fragmentShader:e,...n}),i=(e,t)=>r(r6,{uAlbedo:{value:new k(...e)},uGloss:{value:t}}),a=new F().add(this.room),o=new F;o.position.set(q.mid,q.base,0),this.room.add(o);let s=r(n6,{uMap:{value:n.texture},uRange:{value:n.range}});t.traverse(e=>e instanceof A&&(e.material=s));let c=Array.from({length:25},(e,t)=>new ut(.02+.62*Math.sin(Math.PI*(t/24)**1.6)**.85,-2.2+t/24*2.9));this.bob=new A(new on(c,32),i([.2,.135,.07],.35)),this.line=new A(new Sn(.05,.05,1,8).translate(0,-.5,0),i([.1,.095,.085],.05)),this.line.position.set(ef.top.x,ef.top.y,ef.top.z);let l=new A(new et(14,36).rotateY(Math.PI/2),r(i6,{},{side:2}));l.position.set(-q.x-q.wall-.02,J.y,J.z);let u=new A(new ge(Ed.r+.02,96).rotateX(-Math.PI/2),r(o6,{uFar:{value:this.far.to.texture}}));u.position.set(Ed.x,-Ed.deep,Ed.z),o.add(t,this.bob,this.line,l,u,d6(r(a6,{},{side:2})));let d=new pe;d.setAttribute(`position`,new St(new Float32Array(12),3)),d.setAttribute(`normal`,new St(new Float32Array([0,1,0,0,1,0,0,1,0,0,1,0]),3)),d.setAttribute(`uv`,new St(new Float32Array(8),2)),d.setIndex([0,1,2,0,2,3]),this.pool=new A(d,r(s6,{},{vertexShader:c6,transparent:!0,premultipliedAlpha:!0,side:2})),this.pool.renderOrder=5,a.add(this.pool);for(let e of[...o.children,this.pool])e.traverse(e=>e.frustumCulled=!1);this.place={root:a,window:this.far,grade:{exposure:1.25,contrast:.45,saturation:1,shadows:[.97,1,1.03],highlights:[1.03,1,.97],bloom:.09,vignette:.3,bright:.6}};let f=Array.from({length:65},(e,t)=>-1+2*t/64).map(e=>new ut(J.wide*ea(e),Math.max(J.y+e*J.half,0))),p=new rn([...f,...f.slice(1,-1).reverse().map(e=>new ut(-e.x,e.y))]),m=new A(new dn(p).rotateY(-Math.PI/2),r(l6));m.position.set(q.mid-q.x-q.wall-.12,q.base,J.z),this.doorway=m}static async load(t){let[n,r,i]=await Promise.all([new d().setMeshoptDecoder(m).loadAsync(x3+`crown.glb`),new vt().loadAsync(x3+`crown.webp`),fetch(x3+`places.json`).then(e=>e.json())]);return r.flipY=!1,r.minFilter=xn,r.anisotropy=8,new e(t,n.scene,{texture:r,range:i.crown.range})}static holds(e,t){let[n,r]=[Math.cos(t),Math.sin(t)],i=e.x-q.mid,a=e.y*n+e.z*r-q.base,o=-e.y*r+e.z*n;return a<=0||a>=q.y||i>=q.x?!1:i>-q.x?Math.abs(o)<bd(a):i>-q.x-q.wall&&Math.abs(o-J.z)<1.45*J.wide*ea((a-J.y)/(J.half*1.135))}turn(e){this.room.rotation.x=e,this.toRoom.makeRotationX(-e).premultiply(new D().makeTranslation(-q.mid,-q.base,0)),this.u.uSunRoom.value.copy(this.shared.uSunDir.value).transformDirection(this.toRoom),this.u.uSunHere.value.copy(w3).multiplyScalar(+!!this.shared.uSunDraw.value)}update(e){let{tilt:t}=e;if(this.turn(t),this.u.uEarLit.value=e.ear,!(Math.abs(t-this.seenAt)<E3)){this.seenAt=t,this.far.stale=!0;let e=er(T3.from.x,T3.from.y,T3.from.z,t);this.far.camera.position.set(e.x,e.y,e.z),this.far.camera.lookAt(T3.to)}this.hang(e.time,t);let{floor:n,wall:r,high:i}=af(t),a=er(cf.x,cf.y,cf.z,t),o=a.y+i,[s,c]=[a.z-r*Math.sin(-t),a.z+n*Math.cos(t)],l=this.pool.geometry.getAttribute(`position`);[[-q.x,s],[-q.x,c],[q.x,c],[q.x,s]].forEach(([e,t],n)=>l.setXYZ(n,q.mid+e,o,t)),l.needsUpdate=!0,this.place.mirror=o}hang(e,t){let n=this.swing,r=er(ef.top.x,q.base+ef.top.y,ef.top.z,t),i=e-n.time;if(!(i>0&&i<.5))Object.assign(n,{off:0,rate:0,going:0});else{let e=(r.z-n.z)/i,t=Math.min(Math.max((e-n.going)/i,-3),3);for(let e=0;e<4;e++)n.rate+=((-9.81*Math.sin(n.off)-t*Math.cos(n.off))/ef.length-.09*n.rate)*(i/4),n.off+=n.rate*(i/4);n.going=e}n.z=r.z,n.time=e;let a=-t-n.off,o=new R(0,-Math.cos(a),-Math.sin(a));this.line.scale.y=ef.length,this.line.quaternion.setFromUnitVectors(new R(0,-1,0),o),this.bob.quaternion.copy(this.line.quaternion),this.bob.position.copy(this.line.position).addScaledVector(o,ef.length)}};function d6(e){let t=new et(1,1,1,24),n=t.getAttribute(`position`);for(let e=0;e<n.count;e++){let t=tf.from+(q.y-tf.from)*(n.getY(e)+.5),r=1+q.wall/yd.r;n.setXYZ(e,tf.x+2*tf.half*n.getX(e),t*r,(bd(t)+yd.past)*r-yd.past)}return new A(t,e)}var f6=`/cyberworlds/places/`,p6=19,m6=6,h6=`
uniform float uTime;
uniform sampler2D uNoise2;
uniform float uPxPerRad;
uniform vec4 uVoy;        // where the Voyager is; how much of its light there is
uniform vec4 uCall;       // where a signal began, and how far it has gone
float noise2(vec2 p) { return texture(uNoise2, p * 0.125).r; }
float to4(float x) { x = clamp(x, 0.0, 1.0); x *= x; return x * x; }
float deepens(float y) { return 0.42 + 0.58 * exp(min(y, 0.0) / 240.0); }
vec3 waterLight(vec3 d, float y) {
  float t = d.y * 0.5 + 0.5;
  vec3 c = mix(vec3(0.0042, 0.024, 0.026), vec3(0.0050, 0.033, 0.036), smoothstep(0.0, 0.45, t));
  c = mix(c, vec3(0.009, 0.060, 0.062), smoothstep(0.45, 0.64, t));
  c = mix(c, vec3(0.055, 0.270, 0.250), smoothstep(0.62, 1.05, t));
  // The pit lies open to the south, and the light with it.
  return c * (1.0 + 0.35 * smoothstep(-0.4, 0.9, d.z)) * deepens(y);
}
vec3 through(vec3 col, vec3 p, float clear) {
  vec3 d = p - cameraPosition;
  float t = length(d);
  float T = exp(-t / (520.0 * clear));
  return mix(waterLight(d / max(t, 1e-3), mix(cameraPosition.y, p.y, 0.5)), col, T);
}
/** Light that has come down to p on a face turned to n, over pi. */
vec3 daylight(vec3 p, vec3 n) {
  float k = exp(min(p.y, 0.0) / 300.0);
  vec3 e = vec3(0.10, 0.46, 0.39) * (0.35 + 0.65 * max(n.y, 0.0)) * (0.2 + 0.8 * k);
  e += vec3(0.20, 0.80, 0.68) * max(dot(n, normalize(vec3(0.1, 0.62, 0.72))), 0.0) * k;
  vec3 v = uVoy.xyz - p;
  float r2 = dot(v, v);
  return e + vec3(1.0, 0.62, 0.34) * uVoy.w * max(dot(n, v) / sqrt(r2 + 0.01) * 0.8 + 0.2, 0.0) / (r2 + 3.0);
}
`,g6=`
vec3 hangs(vec2 line, float depth, float seed) {
  float a = 0.35 + 0.0085 * depth;
  float s = seed * 61.7;
  vec3 p = vec3(line.x, -depth, line.y);
  p.x += a * (0.7 * sin(uTime * 0.13 + s + depth * 0.011) + 0.3 * sin(uTime * 0.29 + s * 1.7 - depth * 0.023));
  p.z += a * (0.6 * sin(uTime * 0.11 + s * 2.3 + depth * 0.009) + 0.25 * sin(uTime * 0.23 + s * 0.7 + depth * 0.019));
  vec3 off = p - uVoy.xyz;
  float near = exp(-dot(off, off) * 0.035);
  vec2 way = off.xz / max(length(off.xz), 0.3);
  p.xz += way * near * 1.9;
  return p;
}
`,_6=`
varying vec3 vP;
varying vec3 vN;
varying vec2 vUv;
varying float vWhich;
void main() {
  mat4 m = modelMatrix;
  vWhich = 0.0;
#ifdef USE_INSTANCING
  m = m * instanceMatrix;
  vWhich = float(gl_InstanceID);
#endif
  vec4 w = m * vec4(position, 1.0);
  vP = w.xyz;
  vN = normalize(mat3(m) * normal);
  vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`,v6=_6.replace(`varying vec3 vP;`,`attribute vec4 aKind;
varying float vKind;
varying vec3 vP;`).replace(`vWhich = 0.0;`,`vWhich = 0.0;
  vKind = aKind.r;`),y6=`
${h6}
${b3}
uniform sampler2D uMap;
uniform float uRange;
varying vec3 vP;
varying vec3 vN;
varying vec2 vUv;
varying float vWhich;
varying float vKind;
/** Crusts that live on the stone where light still comes: they spread as they find room, no two alike, line by line outward. x how much there is, y how high it stands. */
vec2 crust(vec2 q, float f, float much, float px) {
  vec2 w = q * f + (vec2(noise2(q * f * 0.8 + 2.0), noise2(q.yx * f * 0.8 + 7.0)) - 0.5) * 1.9;
  float over = noise2(w) * 0.66 + noise2(w * 2.7 + 3.0) * 0.24 + noise2(q * f * 9.0) * 0.10 * sees(9.0 * f, px) - (0.80 - 0.26 * much);
  float on = smoothstep(0.0, 0.085 + 0.6 * px * f, over + 0.05 * (noise2(q * f * 23.0) - 0.5));
  float lines = cos(over * 190.0) * sees(14.0 * f, px);
  return vec2(on, on * (0.42 + 0.3 * smoothstep(0.12, 0.0, over) + 0.16 * lines));
}
void main() {
  vec3 n = normalize(vN);
  if (!gl_FrontFacing) n = -n;
  vec3 a = abs(n);
  bool level = a.y > a.x && a.y > a.z;
  // Metres along the harbour's own wall, so that the casting runs on from hollow to hollow and no two are alike.
  vec2 q = level ? vP.xz + (n.y > 0.0 ? 0.0 : 53.0) : a.x > a.z ? vec2(vP.z + sign(n.x) * 71.0 + floor((vP.x - 439.0) / 62.0) * 17.3, vP.y) : vP.xy;
  float d = distance(vP, cameraPosition);
  vec3 v = (cameraPosition - vP) / d;
  float px = d / uPxPerRad / clamp(dot(n, v), 0.25, 1.0);
  bool iron = vKind < 0.2;
  float k = floor(vKind * 3.0 + 0.5);
  Cast s = castOf(q, px, level || iron ? 0.0 : k > 2.5 ? 4.6 : 3.1, k * 1.7 + (level ? 9.0 : a.x > a.z ? 5.0 : 0.0));
  vec3 albedo = iron ? vec3(0.070, 0.062, 0.050) : k > 2.5 ? vec3(0.235, 0.228, 0.200) : k > 1.5 ? vec3(0.200, 0.198, 0.176) : vec3(0.150, 0.150, 0.132);
  albedo *= s.tone;
  // What has run down it, and the brown film that lies on all of it, thicker toward the light.
  float film = noise2(q * vec2(0.031, 0.012) + 5.0) * 0.6 + noise2(q * vec2(0.11, 0.05) + 1.0) * 0.4;
  albedo *= mix(vec3(1.0), vec3(0.50, 0.56, 0.44), smoothstep(0.35, 0.75, film) * 0.55 + s.stain * 0.5);
  float lives = exp(vP.y / 95.0) * smoothstep(0.34, 0.62, noise2(q * 0.09 + 11.0)) * (iron ? 0.4 : 1.0);
  float high = s.high;
  if (lives > 0.02 && px < 0.25) {
    vec2 big = crust(q, 0.37, lives, px), small = crust(q + 31.0, 1.55, lives * 0.9, px);
    float on = max(big.x, small.x);
    vec3 of = mix(vec3(0.33, 0.265, 0.19), vec3(0.24, 0.27, 0.245), smoothstep(0.35, 0.65, noise2(q * 0.4 + 3.0)));
    albedo = mix(albedo, of * (0.72 + 0.45 * max(big.y, small.y)), on * 0.7);
    high = mix(high, 0.4 + 0.9 * max(big.y, small.y), on);
  }
  vec3 b = roughened(n, vP, high, 0.045);
  vec3 sky = vec3(0.10, 0.62, 0.72);
  vec3 t = texture(uMap, vUv).rgb;
  // What the trace found in the shade stays there: the eye is let see further into the dark than the light would carry.
  vec3 e = t * t * uRange * 0.18 * (0.72 + 0.28 * exp(vP.y / 170.0));
  float shade = dot(e, vec3(0.2, 0.7, 0.1));
  e = mix(vec3(shade) * vec3(0.72, 1.06, 0.95), e, 0.55) * (mix(0.75, 0.34, exp(vP.y / 260.0)) + 0.80 * smoothstep(0.0, 0.10, shade));
  vec3 col = albedo / 0.18 * e * max(1.0 + 1.3 * dot(b - n, sky), 0.0);
  col += albedo * vec3(0.050, 0.105, 0.095) * deepens(vP.y) * (0.6 + 0.4 * b.y);
  // The sea's own ripples, thrown on whatever is near under it.
  vec2 c = q * 0.24;
  float web = 1.0 - abs(noise2(c + uTime * 0.12) + noise2(c * 1.37 - uTime * 0.10 + 3.3) - 1.0) * 2.2;
  col += albedo * vec3(0.5, 1.5, 1.25) * pow(max(web, 0.0), 5.0) * exp(vP.y / 13.0) * (0.35 + 0.65 * max(b.y, 0.0)) * (vP.z < 12.0 && vP.y < -9.5 ? 0.45 : 0.9);
  // A hall is lit from its two mouths, the one over the pit the brighter, and close about it by whoever goes through it.
  float hall = smoothstep(14.0, 8.0, vP.z) * smoothstep(-9.0, -10.0, vP.y) * smoothstep(-200.0, -160.0, vP.z);
  float mouths = 0.62 + 1.1 * exp((vP.z - 12.0) / 34.0) + 1.5 * exp(-max(vP.z + 170.0, 0.0) / 30.0);
  col += albedo * vec3(0.10, 0.27, 0.235) * hall * mouths * (0.75 + 0.35 * b.y);
  vec3 to = uVoy.xyz - vP;
  float r2 = dot(to, to);
  float faces = max(dot(b, normalize(to)), 0.0);
  col += albedo * vec3(1.0, 0.62, 0.34) * uVoy.w * (faces / (r2 + 6.0) + hall * 1.6 * faces / (r2 + 90.0));
  gl_FragColor = vec4(through(col, vP, 1.0), 1.0);
}
`,b6=`
${h6}
${b3}

float spill(vec3 p) {
  float x = mod(p.x - ${(xu[0]+31).toFixed(1)} + 31.0, 62.0) - 31.0;
  float out_ = max(-175.0 - p.z, 0.0);
  float wide = 19.0 + 0.32 * out_;
  return smoothstep(wide, wide * 0.55, abs(x)) * exp(-out_ / 34.0) * step(${xu[0].toFixed(1)}, p.x) * step(p.x, ${xu[12].toFixed(1)});
}

varying vec3 vP;
varying vec3 vN;
void main() {
  float d = distance(vP, cameraPosition);
  vec3 v = (cameraPosition - vP) / d;
  float px = d / uPxPerRad / clamp(v.y, 0.12, 1.0);
  vec2 q = vP.xz;
  // Silt lies in long low waves across the way the current goes.
  float bend = noise2(q * 0.05) * 3.0;
  float wave = sin(q.y * 1.9 + bend * 2.0 + noise2(q * 0.4) * 2.4) * sees(1.2, px);
  float grain = grainOf(q, px);
  float high = 0.5 * wave + grain;
  vec3 b = roughened(vec3(0.0, 1.0, 0.0), vP, high, 0.10);
  vec3 albedo = vec3(0.125, 0.122, 0.100) * (1.0 + 0.7 * (noise2(q * 0.03) - 0.5) + 0.9 * grain + 0.10 * wave);
  vec3 col = albedo * vec3(0.23, 0.66, 0.62) * 0.40 * max(1.0 + 1.6 * dot(b - vec3(0.0, 1.0, 0.0), vec3(0.4, 0.5, 0.76)), 0.0);
  vec2 c = q * 0.24;
  float web = 1.0 - abs(noise2(c + uTime * 0.12) + noise2(c * 1.37 - uTime * 0.10 + 3.3) - 1.0) * 2.2;
  col += albedo * vec3(0.5, 1.5, 1.25) * pow(max(web, 0.0), 3.0) * 0.055 * sees(0.5, px);
  col += albedo * vec3(0.55, 1.7, 1.5) * spill(vP);
  vec3 to = uVoy.xyz - vP;
  col += albedo * vec3(1.0, 0.62, 0.34) * uVoy.w * max(dot(b, normalize(to)), 0.0) * 1.6 / (dot(to, to) + 8.0);
  gl_FragColor = vec4(through(col, vP, 1.0), 1.0);
}
`,x6=`
${h6}
varying vec3 vP;
varying vec2 vUv;
void main() {
  vec2 a = abs(vUv - 0.5) * vec2(110.0, 60.0);
  vec2 off = max(a - vec2(19.0, 7.0), 0.0);
  float soft = exp(-dot(off, off) / 90.0) * smoothstep(55.0, 40.0, a.x) * smoothstep(30.0, 20.0, a.y);
  float d = distance(vP, cameraPosition);
  float inside = mix(0.35, 1.0, smoothstep(0.0, 5.0, off.x + off.y));
  soft *= inside * smoothstep(8.0, 60.0, d) * exp(-d / 420.0);
  gl_FragColor = vec4(vec3(0.034, 0.155, 0.145) * soft, 1.0);
}
`,S6=`
${h6}
uniform vec3 uAlbedo;
uniform float uClear;
varying vec3 vP;
varying vec3 vN;
varying vec2 vUv;
varying float vWhich;
void main() {
  vec3 n = normalize(vN);
  if (!gl_FrontFacing) n = -n;
  vec3 a = abs(n);
  vec2 q = a.x > a.y && a.x > a.z ? vP.zy : a.y > a.z ? vP.xz : vP.xy;
  float d = distance(vP, cameraPosition);
  float near = 1.0 - smoothstep(60.0, 260.0, d);
  float grain = 0.5 + (noise2(q * vec2(0.05, 0.018)) * 0.6 + noise2(q * 0.23) * 0.4);
  grain *= 1.0 + near * ((noise2(q * vec2(0.9, 0.17)) - 0.5) * 0.7 + (noise2(q.yx * 1.7) - 0.5) * 0.3 + (noise2(q * 7.0) - 0.5) * 0.35 * (1.0 - smoothstep(20.0, 60.0, d)));
  // Its joints, where one casting met the next.
  vec2 pour = vec2(q.x, q.y + 1.5 * (noise2(vec2(q.x * 0.02, 1.0)) - 0.5)) / vec2(47.0, 11.0);
  vec2 f = (0.5 - abs(fract(pour) - 0.5)) * vec2(47.0, 11.0);
  float w = 0.09 + 1.2 * d / uPxPerRad;
  grain *= 1.0 - 0.5 * (1.0 - smoothstep(w * 0.5, w, min(f.x, f.y))) * min(1.0, 0.25 / w);
  vec3 e = daylight(vP, n);
  // A face that looks down has only what the water gives it back.
  vec3 col = uAlbedo * grain * (e * (0.35 + 0.65 * smoothstep(-0.5, 0.75, n.y)) * 1.15 + vec3(0.018, 0.080, 0.070) * (abs(n.x) * 0.9 + 0.2));
  col = mix(vec3(dot(col, vec3(0.2, 0.7, 0.1))) * vec3(0.72, 1.04, 0.96), col, 0.5) * 0.85;
  vec3 v = uVoy.xyz - vP;
  col += uAlbedo * vec3(1.0, 0.62, 0.34) * uVoy.w * max(dot(n, normalize(v)), 0.0) / (dot(v, v) + 6.0);
  gl_FragColor = vec4(through(col, vP, uClear), 1.0);
}
`,C6=`
${h6}
varying vec3 vP;
varying vec3 vN;
varying vec2 vUv;
varying float vWhich;
void main() {
  vec3 d = vP - cameraPosition;
  float t = length(d);
  d /= t;
  float px = t / uPxPerRad / max(abs(d.y), 0.05);
  vec2 g = vec2(0.0);
  float a = 0.0;
  for (int i = 0; i < 4; i++) {
    float k = 0.05 * pow(2.6, float(i));
    float keep = 1.0 - smoothstep(0.15, 0.7, px * k);
    vec2 q = vP.xz * k + vec2(uTime * 0.05, uTime * 0.034) * (1.0 + float(i)) + float(i) * 5.1;
    float h = noise2(q);
    g += vec2(noise2(q + vec2(0.35, 0.0)) - h, noise2(q + vec2(0.0, 0.35)) - h) * keep * (1.25 - 0.18 * float(i));
    a += (1.0 - keep) * 0.05;
  }
  vec3 n = normalize(vec3(g.x * 0.85, -1.0, g.y * 0.85));
  float c = abs(dot(n, d));
  float win = smoothstep(0.36 - a, 0.95 + a, c);
  vec3 col = mix(vec3(0.010, 0.080, 0.084), vec3(0.27, 0.66, 0.60), win * win) * 0.7;
  // Less comes in over the shallows and under the quay than over the open pit.
  col *= 0.4 + 0.6 * smoothstep(-20.0, 80.0, vP.z);
  gl_FragColor = vec4(mix(waterLight(d, cameraPosition.y * 0.5), col, exp(-t / 560.0)), 1.0);
}
`,w6=`
${h6}
varying vec3 vP;
void main() { gl_FragColor = vec4(waterLight(normalize(vP - cameraPosition), cameraPosition.y), 1.0); }
`,T6=`
${h6}
varying vec3 vP;
varying vec3 vN;
varying vec2 vUv;
varying float vWhich;
void main() {
  float u = vUv.x;
  float soft = pow(max(4.0 * u * (1.0 - u), 0.0), 1.7) * pow(clamp(1.0 - vUv.y, 0.0, 1.0), 1.8) * smoothstep(0.0, 0.03, vUv.y);
  float grain = 0.25 + 1.1 * noise2(vec2(u * 7.0 + uTime * 0.05, vWhich * 7.3 + uTime * 0.02)) * noise2(vec2(u * 19.0 - uTime * 0.03, vWhich * 3.1));
  float d = distance(vP, cameraPosition);
  float open = smoothstep(6.0, 70.0, d) * exp(-d / 420.0);
  // Seen edge on, a blade is nothing.
  float facing = abs(dot(normalize(vN), normalize(vP - cameraPosition)));
  gl_FragColor = vec4(vec3(0.16, 0.62, 0.52) * 0.19 * soft * grain * open * smoothstep(0.02, 0.35, facing), 1.0);
}
`,E6=`
${h6}
${g6}
attribute vec4 aHung;    // the line, east and south; how deep; the line's seed
attribute vec4 aLook;    // turn, size, how lit, seed
attribute float aPart;   // 0 shell, 1 stilt, 2 the lamp's glass, 3 its ring
varying vec3 vP;
varying vec3 vN;
varying vec3 vObj;
varying vec4 vLook;
varying float vPart;
varying float vCall;
void main() {
  vec3 at = hangs(aHung.xy, aHung.z, aHung.w);
  vec3 over = hangs(aHung.xy, max(aHung.z - 8.0, 0.0), aHung.w);
  // It hangs as its line does, and turns a little on it.
  float turn = aLook.x + 0.22 * sin(uTime * 0.17 + aLook.w * 40.0);
  vec3 up = normalize(over - at);
  vec3 side = normalize(vec3(cos(turn), 0.0, sin(turn)));
  vec3 front = normalize(cross(side, up));
  side = cross(up, front);
  mat3 m = mat3(side, up, front);
  vec3 p = position * aLook.y;
  vP = at + m * p;
  vN = m * normal;
  vObj = position;
  vLook = aLook;
  vPart = aPart;
  float call = distance(at, uCall.xyz) - uCall.w;
  vCall = uCall.w > 0.0 ? exp(-call * call / 220.0) * exp(-uCall.w / 260.0) : 0.0;
  gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
}
`,eb=`
${h6}
varying vec3 vP;
varying vec3 vN;
varying vec3 vObj;
varying vec4 vLook;
varying float vPart;
varying float vCall;
float hash(float n) { return fract(sin(n * 78.233) * 43758.5453); }
void main() {
  vec3 n = normalize(vN);
  vec3 v = normalize(cameraPosition - vP);
  float seed = vLook.w, lit = vLook.z * (1.0 + 1.6 * vCall);
  vec3 col;
  float gloss = 0.35;
  if (vPart > 1.5 && vPart < 2.5) {
    // A lamp still burning, or a dark glass.
    col = vLook.z > 0.0 ? vec3(1.0, 0.50, 0.17) * (2.5 + 9.0 * pow(max(dot(n, v), 0.0), 1.5)) * lit : vec3(0.03, 0.05, 0.045) * daylight(vP, n) + to4(1.0 - dot(n, v)) * vec3(0.04, 0.17, 0.14);
    gl_FragColor = vec4(through(col, vP, 1.6), 1.0);
    return;
  }
  vec3 albedo = vec3(0.10, 0.085, 0.065);
  if (vPart < 0.5) {
    // Banded across like agate or wet driftwood, each one its own, and furred over with what settles, the deeper the more.
    float th = atan(vObj.z, vObj.x);
    float warp = noise2(vec2(vObj.y * 0.55, abs(th) * 0.8) + seed * 13.0);
    float g = vObj.y * 2.4 + sin(th + seed * 6.0) * 0.5 + warp * 2.6;
    float px = fwidth(g);
    float band = fract(g);
    float line = mix(1.0, smoothstep(0.0, 0.08, band) * smoothstep(1.0, 0.9, band), 1.0 - smoothstep(0.2, 0.7, px));
    float layer = mix(0.5, hash(floor(g) + seed * 91.0), 1.0 - smoothstep(0.3, 1.2, px));
    vec3 base = mix(vec3(0.15, 0.10, 0.065), vec3(0.17, 0.168, 0.16), hash(seed * 7.0));
    albedo = mix(base * 0.5, mix(base, vec3(0.50, 0.42, 0.32), 0.7), layer) * (0.6 + 0.4 * line);
    float hair = noise2(vec2(g * 11.0, th * 0.7 + seed * 9.0));
    albedo *= mix(1.0, 0.6 + 0.8 * hair, 1.0 - smoothstep(0.03, 0.12, px));
    float silt = smoothstep(0.1, 0.8, n.y + (noise2(vec2(th * 2.0, vObj.y * 1.7) + seed * 5.0) - 0.5) * 0.9) * smoothstep(40.0, 330.0, -vP.y);
    albedo = mix(albedo, vec3(0.20, 0.23, 0.19), 0.75 * silt);
    gloss *= 1.0 - silt;
  }
  col = albedo * daylight(vP, n) * 1.25;
  // Its own lamp lights its lower end, from under it.
  vec3 to = vec3(0.0, -2.42, 0.0) - vObj;
  float r2 = dot(to, to);
  float up = clamp(0.25 - 0.9 * n.y, 0.0, 1.0);
  col += albedo * vec3(1.0, 0.50, 0.18) * lit * 2.2 * up / (r2 + 0.06);
  vec3 h = normalize(v + normalize(vec3(0.1, 0.62, 0.72)));
  col += vec3(0.12, 0.55, 0.46) * gloss * (0.55 * pow(max(dot(n, h), 0.0), 26.0) + 0.5 * to4(1.0 - dot(n, v))) * deepens(vP.y);
  gl_FragColor = vec4(through(col, vP, 1.0), 1.0);
}
`,tb=`
${h6}
${g6}
attribute vec4 aLine;    // east, south, how deep it ends, seed
varying vec3 vP;
varying float vThin;
varying float vAcross;
void main() {
  float depth = mix(8.0, aLine.z, position.y);
  vec3 p = hangs(aLine.xy, depth, aLine.w);
  vec3 to = cameraPosition - p;
  float d = length(to);
  float w = max(0.05, 0.62 * d / uPxPerRad);
  vThin = 0.05 / w;
  vAcross = position.x;
  p += normalize(cross(to, vec3(0.0, 1.0, 0.0))) * position.x * w;
  vP = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`,nb=`
${h6}
varying vec3 vP;
varying float vThin;
varying float vAcross;
void main() {
  vec3 side = normalize(cross(cameraPosition - vP, vec3(0.0, 1.0, 0.0)));
  vec3 n = normalize(side * vAcross + normalize(cameraPosition - vP) * sqrt(max(1.0 - vAcross * vAcross, 0.0)));
  vec3 col = vec3(0.09, 0.085, 0.07) * daylight(vP, n);
  gl_FragColor = vec4(through(col, vP, 1.0), min(vThin, 1.0));
}
`,rb=`
${h6}
${g6}
attribute vec4 aHung;
attribute vec4 aLook;
varying float vLit;
varying float vCore;
varying float vSoft;
void main() {
  vec3 at = hangs(aHung.xy, aHung.z, aHung.w);
  vec3 p = at + normalize(hangs(aHung.xy, max(aHung.z - 8.0, 0.0), aHung.w) - at) * (-2.42 * aLook.y);
  vec4 v = viewMatrix * vec4(p, 1.0);
  float d = max(-v.z, 0.1);
  float call = distance(at, uCall.xyz) - uCall.w;
  float heard = uCall.w > 0.0 ? exp(-call * call / 220.0) * exp(-uCall.w / 260.0) : 0.0;
  // No flame burns quite evenly.
  float burns = 0.86 + 0.14 * sin(uTime * (0.7 + aLook.w) + aLook.w * 90.0);
  float r = 1.45 + 0.5 * aLook.w;
  float px = max(uPxPerRad * r / d, 1.5);
  vCore = 0.13 / r;
  vSoft = 1.0 / px;
  float small = pow(min(uPxPerRad * 0.17 / d, 1.0), 1.15);
  vLit = aLook.z * burns * (1.0 + 1.6 * heard) * exp(-d / 330.0) * mix(small, 1.0, 0.09);
  gl_PointSize = 2.0 * px;
  gl_Position = projectionMatrix * v;
}
`,ib=`
varying float vLit;
varying float vCore;
varying float vSoft;
void main() {
  float r = length(gl_PointCoord * 2.0 - 1.0);
  float edge = max(1.0 - r, 0.0);
  float core = 1.0 - smoothstep(vCore * 0.5, max(vCore, vSoft) + vSoft * 1.2, r);
  gl_FragColor = vec4(vec3(1.0, 0.49, 0.18) * vLit * (core * 9.0 + edge * edge * edge * 0.5 + 0.07 * edge), 1.0);
}
`,ab=`
${h6}
varying float vA;
void main() {
  vec3 box = vec3(70.0, 50.0, 70.0);
  vec3 p = position * box + vec3(uTime * 0.25, -uTime * 0.35, uTime * 0.12);
  p = mod(p - cameraPosition + box * 0.5, box) - box * 0.5 + cameraPosition;
  vec4 v = viewMatrix * vec4(p, 1.0);
  float d = max(-v.z, 0.1);
  float px = uPxPerRad * (0.018 + 0.02 * fract(position.x * 91.0)) / d;
  vA = min(px * px, 1.0) * smoothstep(1.0, 4.0, d) * (1.0 - smoothstep(18.0, 33.0, d)) * step(p.y, -0.3) * deepens(p.y);
  gl_PointSize = 2.0 * max(px, 0.9);
  gl_Position = projectionMatrix * v;
}
`,ob=`
${h6}
attribute vec2 aAge;   // seconds since it was let go, size
varying float vA;
void main() {
  vec4 v = viewMatrix * vec4(position, 1.0);
  float d = max(-v.z, 0.1);
  float px = uPxPerRad * aAge.y / d;
  vA = aAge.x < 0.0 || position.y > -0.05 ? 0.0 : min(px, 1.0) * (1.0 - smoothstep(1.0, 3.2, aAge.x)) * smoothstep(0.4, 2.0, d) * 2.4;
  gl_PointSize = vA > 0.0 ? clamp(2.0 * px, 1.8, 26.0) : 0.0;
  gl_Position = projectionMatrix * v;
}
`,sb=`
uniform float uRim;
varying float vA;
void main() {
  float r = length(gl_PointCoord * 2.0 - 1.0);
  float a = mix(max(1.0 - r, 0.0), 0.6 * smoothstep(0.62, 0.9, r) * (1.0 - smoothstep(0.88, 1.0, r)) + 0.10 * step(r, 0.9), uRim);
  gl_FragColor = vec4(vec3(0.22, 0.62, 0.53) * vA * a, 1.0);
}
`;function cb(e,t){let n=e.index?e.toNonIndexed():e;return n.deleteAttribute(`uv`),n.setAttribute(`aPart`,new St(new Float32Array(n.getAttribute(`position`).count).fill(t),1)),n}function lb(e,t,n){let r=new pe,i=[],a=[];for(let n=0;n<=e;n++){let r=-Math.cos(Math.PI*n/e),o=Math.max(ea(r),.012);for(let s=0;s<=t;s++){let c=2*Math.PI*s/t,l=Math.sin(c);i.push(G.wide*o*Math.cos(c),-r*G.half,G.deep*o*l*(l>0?1:.8)),n<e&&s<t&&a.push(n*(t+1)+s,(n+1)*(t+1)+s,n*(t+1)+s+1,n*(t+1)+s+1,(n+1)*(t+1)+s,(n+1)*(t+1)+s+1)}}r.setAttribute(`position`,new St(new Float32Array(i),3)),r.setIndex(a),r.computeVertexNormals();let o=r.getAttribute(`position`),s=r.getAttribute(`normal`);for(let n=0;n<=e;n++){let[e,r]=[n*(t+1),n*(t+1)+t],i=new R(s.getX(e)+s.getX(r),s.getY(e)+s.getY(r),s.getZ(e)+s.getZ(r)).normalize();for(let t of[e,r])s.setXYZ(t,i.x,i.y,i.z)}let c=0;for(let e=0;e<o.count;e++)c+=s.getX(e)*o.getX(e)+s.getZ(e)*o.getZ(e);if(c<0){for(let e=0;e<s.count;e++)s.setXYZ(e,-s.getX(e),-s.getY(e),-s.getZ(e));r.setIndex(a.map((e,t)=>a[t-t%3+(2-t%3)]))}let l=[cb(r,0)];if(n){for(let t of[.5,2.6,4.7]){let n=[[.4,.4],[.55,1.5],[.08,4.3]].map(([e,n])=>new R(e*Math.cos(t),n,e*.66*Math.sin(t)));for(let t=0;t<2;t++){let[r,i]=[n[t],n[t+1]],a=new R().subVectors(i,r),o=new Sn(t?.022:.05,.05,a.length(),e>20?8:4,1,!0);o.applyMatrix4(new D().makeRotationFromQuaternion(new A().quaternion.setFromUnitVectors(new R(0,1,0),a.clone().normalize())).setPosition(r.clone().add(i).multiplyScalar(.5))),l.push(cb(o,1))}}l.push(cb(new ht(.125,e>20?16:8,e>20?12:6).translate(0,-2.42,0),2)),l.push(cb(new gt(.125,.03,8,e>20?20:8).rotateX(Math.PI/2).translate(0,-2.36,0),3)),l.push(cb(new Sn(.02,.05,.3,6,1,!0).translate(0,-2.2,0),3))}return sn(l)}var ub=(e,t,n,r,i,a,o)=>{let s=new C(e,t,n).translate(r,i,a);return o?s.applyMatrix4(o):s};function db(){let e=[];e.push(ub(6400,1100,20,1200,-550,905));for(let t=0;t<26;t++){let n=-1300+t*190,r=[[0,1],[-250,.72],[-560,.6],[-900,.9],[-1100,1.5]];for(let t=0;t<4;t++){let[[i,a],[o,s]]=[r[t],r[t+1]],c=new C(1,i-o,1).translate(n,(i+o)/2,0),l=c.getAttribute(`position`);for(let e=0;e<l.count;e++){let t=l.getY(e)>(i+o)/2?a:s;l.setX(e,n+Math.sign(l.getX(e)-n)*34*t),l.setZ(e,l.getZ(e)>0?905:868-70*t)}c.computeVertexNormals(),e.push(c)}}e.push(ub(6400,4,1e3,1200,Tu-2,440));for(let t=-1300;t<3700;t+=140)e.push(ub(9,7,900,t,Tu+3,450));for(let t=140;t<900;t+=140)e.push(ub(6400,7,9,1200,Tu+3,t));return sn(e.map(e=>e.index?e.toNonIndexed():e))}function fb(){let e=[],[t,n,r]=[B.inner,B.outer,B.width/2];for(let i=0;i<56;i++){let a=Math.PI+Math.PI*(i+.5)/56,o=new D().makeTranslation(0,B.centreY,0).multiply(new D().makeRotationZ(a)),s=Math.PI/56*n+.5;e.push(ub(n-t,s,2*r,(t+n)/2,0,0,o),ub(n-t+5,3,2*r+5,(t+n)/2,0,0,o),ub(5,s,14,t-2,0,0,o))}for(let n of rr){let r=Math.sqrt(t*t-n*n),i=B.centreY-r;i<60&&e.push(ub(n===0?14:6,60-i,8,n,(60+i)/2,0))}return sn(e.map(e=>e.index?e.toNonIndexed():e))}var pb=[{to:26,n:40,k:26},{to:105,n:14,k:10},{to:1/0,n:6,k:6}],mb=220,hb=class e{place;u;ring;back;shells=[];hung;look;sorted=new R(1e9,0,0);bubbles;time=NaN;constructor(e,t,n,r){this.u={uTime:e.uTime,uNoise2:e.uNoise2,uPxPerRad:e.uPxPerRad,uVoy:{value:new xe(0,0,0,0)},uCall:{value:new xe(0,0,0,0)}};let i=(e,t,n={},r={})=>new ct({uniforms:{...this.u,...n},vertexShader:e,fragmentShader:t,...r}),a=new F,o=(e,t=0)=>(e.frustumCulled=!1,e.renderOrder=t,a.add(e),e);this.back=o(new A(new ht(4e3,24,16),i(_6,w6,{},{side:1,depthWrite:!1})),-10);let s=t.getObjectByName(`wall`),c=s instanceof A?s:s.children.find(e=>e instanceof A);c.updateWorldMatrix(!0,!1),c.geometry.setAttribute(`aKind`,c.geometry.getAttribute(`color`));let l=o(new L(c.geometry,i(v6,y6,{uMap:{value:n},uRange:{value:r}},{side:2}),p6));for(let e=0;e<p6;e++)l.setMatrixAt(e,new D().makeTranslation(xu[0]+(e-m6)*62,0,0).multiply(c.matrixWorld));o(new A(db(),i(_6,S6,{uAlbedo:{value:new k(.42,.42,.37)},uClear:{value:1.9}}))),this.ring=o(new A(fb(),i(_6,S6,{uAlbedo:{value:new k(.3,.29,.26)},uClear:{value:1.9}}))),o(new A(new et(2600,900).rotateX(-Math.PI/2),i(_6,b6))).position.set(900,-25.7,-624);let u=o(new L(new et(110,60),i(_6,x6,{},{transparent:!0,depthWrite:!1,blending:2,side:1}),12),5);for(let e=0;e<12;e++)u.setMatrixAt(e,new D().makeTranslation(xu[e]+31,-18,-178));o(new A(new et(9e3,9e3).rotateX(Math.PI/2),i(_6,C6))).position.set(900,0,0);let d=nd(),f=d.flatMap((e,t)=>e.shells.map((n,r)=>({l:e,s:n,seed:t*.61803%1,own:Math.sin(t*127.1+r*311.7)*43758.5453%1})));this.hung=new Float32Array(f.flatMap(({l:e,s:t,seed:n})=>[e.x,e.z,t.depth,n])),this.look=new Float32Array(f.flatMap(({s:e,own:t})=>[e.turn,e.size,e.lit,Math.abs(t)]));let p=i(E6,eb);for(let{n:e,k:t}of pb){let n=lb(e,t,e>6),r=new st;for(let[e,t]of Object.entries(n.attributes))r.setAttribute(e,t);let i=new yt(new Float32Array(this.hung.length),4).setUsage(ue),a=new yt(new Float32Array(this.look.length),4).setUsage(ue);r.setAttribute(`aHung`,i),r.setAttribute(`aLook`,a),r.instanceCount=0,this.shells.push({mesh:o(new A(r,p)),hung:i,look:a})}let m=new st,h=new et(2,1,1,24).translate(0,.5,0);m.setIndex(h.index),m.setAttribute(`position`,h.getAttribute(`position`)),m.setAttribute(`aLine`,new yt(new Float32Array(d.flatMap((e,t)=>[e.x,e.z,e.shells[e.shells.length-1].depth-4.2,t*.61803%1])),4)),m.instanceCount=d.length,o(new A(m,i(tb,nb,{},{transparent:!0,depthWrite:!1,side:2})),2);let g=f.filter(({s:e})=>e.lit>0),_=new pe;_.setAttribute(`position`,new St(new Float32Array(g.length*3),3)),_.setAttribute(`aHung`,new St(new Float32Array(g.flatMap(({l:e,s:t,seed:n})=>[e.x,e.z,t.depth,n])),4)),_.setAttribute(`aLook`,new St(new Float32Array(g.flatMap(({s:e,own:t})=>[e.turn,e.size,e.lit,Math.abs(t)])),4));let v={transparent:!0,depthWrite:!1,blending:2};o(new re(_,i(rb,ib,{},v)),4);let y=(e,t)=>Math.abs(Math.sin(e*91.7+t*47.3)*43758.5453%1),b=new pe,x=[],S=[],C=[],w=new R(.51,-.67,.53);for(let e=0;e<26;e++){let t=new R(-300+1800*y(e,1),-.5,40+520*y(e,2)),n=t.clone().addScaledVector(w,260+360*y(e,3)),r=new R(1,0,-.2).normalize().multiplyScalar(14+46*y(e,4)),i=new R().crossVectors(r,w).normalize(),a=[[t.clone().sub(r),0,0],[t.clone().add(r),1,0],[n.clone().addScaledVector(r,1.5),1,1],[n.clone().addScaledVector(r,-1.5),0,1]];for(let e of[0,1,2,0,2,3])x.push(...a[e][0].toArray()),S.push(a[e][1]+0,a[e][2]),C.push(...i.toArray())}b.setAttribute(`position`,new St(new Float32Array(x),3)),b.setAttribute(`uv`,new St(new Float32Array(S),2)),b.setAttribute(`normal`,new St(new Float32Array(C),3)),o(new A(b,i(_6,T6,{},{...v,side:2})),6);let T=new pe;T.setAttribute(`position`,new St(new Float32Array(Array.from({length:2100},(e,t)=>y(t,5))),3)),o(new re(T,i(ab,sb,{uRim:{value:0}},v)),7);let E=new pe,O=new St(new Float32Array(660),3).setUsage(ue),ee=new St(new Float32Array(440).fill(-1),2).setUsage(ue);E.setAttribute(`position`,O),E.setAttribute(`aAge`,ee),o(new re(E,i(ob,sb,{uRim:{value:1}},v)),8),this.bubbles={at:O,age:ee,next:0,owed:0},this.place={root:a,grade:{exposure:1.12,contrast:.46,saturation:.9,shadows:[.92,1.03,1.02],highlights:[1.04,1,.95],bloom:.07,vignette:.28}}}static async load(t){let[n,r,i]=await Promise.all([new d().setMeshoptDecoder(m).loadAsync(f6+`deep.glb`),new vt().loadAsync(f6+`deep.webp`),fetch(f6+`places.json`).then(e=>e.json())]);return r.flipY=!1,r.minFilter=xn,r.anisotropy=8,new e(t,n.scene,r,i.deep.range)}update(e){let{eye:t,voyager:n}=e,r=Math.min(Math.max(e.time-this.time,0),.1)||0;this.time=e.time,this.back.position.set(t.x,t.y,t.z),this.ring.rotation.x=-e.lean*Math.PI/180,this.u.uVoy.value.set(n.x,n.y,n.z,2.6);let i=e.call;this.u.uCall.value.set(i?.x??0,i?.y??0,i?.z??0,i?.radius??0),this.sorted.distanceTo(t)>3&&this.sort(this.sorted.set(t.x,t.y,t.z)),this.breathe(e,r)}sort(e){let t=pb.map(()=>0);for(let n=0;n<this.hung.length;n+=4){let r=Math.hypot(this.hung[n]-e.x,-this.hung[n+2]-e.y,this.hung[n+1]-e.z),i=r<pb[0].to?0:r<pb[1].to?1:2,{hung:a,look:o}=this.shells[i],s=t[i]*4;for(let e=0;e<4;e++)a.array[s+e]=this.hung[n+e],o.array[s+e]=this.look[n+e];t[i]++}this.shells.forEach(({mesh:e,hung:n,look:r},i)=>{e.geometry.instanceCount=t[i],n.needsUpdate=r.needsUpdate=!0})}breathe(e,t){let{at:n,age:r}=this.bubbles,i=this.bubbles,a=e.voyager;i.owed+=t*(e.since<.35?260:46*Math.exp(-e.since/2.2)+(a.y>-14?20:0)*Number(a.speed>15));for(let e=0;e<mb;e++){let i=r.getX(e);i<0||(r.setX(e,i+t>3.2?-1:i+t),n.setY(e,n.getY(e)+t*(1.6+9*r.getY(e))),n.setX(e,n.getX(e)+t*.7*Math.sin(i*5+e)))}for(;i.owed>=1;i.owed--){let t=i.next++%mb,o=e=>Math.random()*2*e-e,s=e.since<.35?3.2:1.3;n.setXYZ(t,a.x+o(s),a.y+o(s),a.z+o(s)),r.setXY(t,0,.02+.11*Math.random()**3)}n.needsUpdate=r.needsUpdate=!0}},gb=class e{stage;house;deep;eyeBelow=new md;ray;constructor(e,t,n){this.stage=e,this.house=t,this.deep=n,e.scenery.group.getObjectByName(`lens`).parent.add(t.doorway),this.ray=new A(new Sn(1,1,1,10,1,!0).translate(0,.5,0).rotateX(Math.PI/2),new ct({uniforms:{uPower:{value:0}},vertexShader:`varying vec3 vN; varying vec3 vW; varying float vAlong;
          void main() { vAlong = position.z; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,fragmentShader:`uniform float uPower; varying vec3 vN; varying vec3 vW; varying float vAlong;
          void main() { float f = abs(dot(normalize(vN), normalize(cameraPosition - vW))); gl_FragColor = vec4(vec3(0.55, 0.95, 1.0) * uPower * f * f * f * (1.0 - 0.75 * vAlong), 1.0); }`,transparent:!0,depthWrite:!1,side:2,blending:2})),this.ray.frustumCulled=!1,this.ray.renderOrder=9}static async load(t,n){let[r,i]=await Promise.all([u6.load(n),hb.load(n)]);return new e(t,r,i)}look(e,t,n,r){let{at:i,run:a}=e.voyager,o=e.angles.get(`ring`)??0;if(e.shot||a?.line===`rim`||!u6.holds(i,o)||u6.holds(t.position,o))return this.eyeBelow.step(e,t,n,r);let[s,c]=[0,1];for(let e=0;e<8;e++){let e=(s+c)/2;u6.holds(fn(i,t.position,e),o)?s=e:c=e}return{...t,position:fn(i,t.position,s*.96)}}around(e,t,n,r){let{x:i,y:a,z:o}=n.voyager.at,s=n.ears.find(e=>e.id===`governor`);if(u6.holds(e.position,n.tilt))return this.enter(this.house.place.root),this.house.update({time:n.time,tilt:n.tilt,ear:s?Math.max(s.lit,s.hearing?.8+.2*Math.sin(n.time*9):0,s.asks*(.35-.25*Math.cos(n.time*1.9)),s.latched?.7:0):0}),this.speak(n,s?.hearing?s.at:N(n.voyager.at,I(r,90))),this.house.place;if(e.position.y<-.15){this.enter(this.deep.place.root);let s=t.voyager,c=n.waves.filter(e=>e.medium===`water`&&e.origin.y<-.15).at(-1);return this.deep.update({time:n.time,lean:-n.tilt*180/Math.PI,eye:e.position,voyager:{x:i,y:a,z:o,speed:Math.hypot(s.vel.x,s.vel.y,s.vel.z)},since:s.mode===`dive`?s.since:60,call:c&&{...c.origin,radius:c.radius}}),this.speak(n,N(n.voyager.at,I(r,90))),this.deep.place}return this.house.turn(n.tilt),this.enter(this.stage.scenery.group),null}enter(e){let{object:t}=this.stage.voyager;t.parent!==e&&(e.add(t),e===this.stage.scenery.group?this.ray.removeFromParent():e.add(this.ray))}speak(e,t){if(this.ray.visible=e.voyager.carrier,!e.voyager.carrier)return;let{at:n}=e.voyager;this.ray.position.set(n.x,n.y,n.z);let r=new R(t.x,t.y,t.z);this.ray.scale.set(.09,.09,Math.min(r.distanceTo(this.ray.position),90)),this.ray.lookAt(r),this.ray.material.uniforms.uPower.value=.8+.25*Math.sin(e.time*9)}},_b=e=>_n(e),vb=31536e3,yb=(e,t)=>bn(e,t);function bb(e,t,n){let r=_n(e),i=e.plan,a=new Set(t.beats),o=r.voyager,s=(t,n,i,a,s)=>{r.poses=e.frame.poses(r.angles,r.free,r.poses);let c=z(t,n,i),l=a?_e(r.poses.get(a),c):c;fe(o,l,`skim`,s)};if(a.has(`departed`))return ag(i,r,Math.floor(Math.max(0,n-t.journey)/vb)),r;for(let e of a)r.story.beats.add(e);if(r.story.act=t.act,a.has(`beam`)||t.latches.includes(`governor`))og(i,r),r.story.act=`after`,r.poses=e.frame.poses(r.angles,r.free,r.poses),s(df.x,df.y,df.z,`governor`);else if(a.has(`seat`)||a.has(`crown`))s(df.x,df.y,df.z,`governor`);else if(a.has(`wound`)||a.has(`bays`)){let e=cp(sp,1330,-5);s(e.x,e.y,e.z,`ring`,1.36)}else if(a.has(`descendants`)||a.has(`drive-broke`)){let e=U(yr(mr)+18,30,lr+1.5);s(e.x,e.y,e.z)}else a.has(`shards`)&&s(270,1.5,-500);a.has(`drive-broke`)&&(r.scene.driveLocked=!0,r.gone.add(ch));for(let e of t.latches){let t=r.ears.get(e);t&&(t.latched=!0)}return r}var xb=async(e,t,r)=>{let i=function(){let e=im();return yn(e,ig(e))}(),a=r?bb(i,r,r.journey):_b(i),o=new f(e,{...n[t],turns:!0,reflection:.42});return o.shared.uSunPath.value=1,new n8(i,a,o,await y4.load(o.shared),r&&r.act!==`arrival`?1:0)},Sb=5.4,Cb=2.4,wb=z(-.7,0,-.714),Tb=z(.714,0,-.7),Eb=.128,e8=620,t8=60,n8=class{world;state;pipeline;stage;approach;sights=[{x:0,y:1285,z:-1532},{x:1404,y:48,z:37}];within;things;litBy;idled=0;windless;still=matchMedia(`(prefers-reduced-motion: reduce)`).matches;constructor(e,t,n,r,i){this.world=e,this.state=t,this.pipeline=n,this.stage=r,this.approach=i,this.windless=new Set(e.plan.winds?.map(e=>e.id)),this.things=new v3(r,n.shared,e.plan);let a=x(c_,c_.hour,null);r.setHour(a),n.setWorld(a,r.scenery),this.litBy=n.scene,gb.load(r,n.shared).then(e=>this.within=e)}get ready(){return this.pipeline.ready}get whole(){return!!this.within}linger(e){return this.idled+=e,this.approach?void 0:this.held()}held(){let e=+!this.still,t=this.beside(26,.4+1.5*e*Math.sin(this.idled*.19),2.6+.6*e*Math.sin(this.idled*.27));return{position:t,look:N(t,N(wb,z(0,Eb,0))),up:z(0,1,0),fov:50}}beside(e,t,n){return N(this.state.voyager.at,N(I(wb,-e),N(I(Tb,t),z(0,n,0))))}stepped(e,t,n,r){if(this.approach>=1)return this.within?.look(this.state,e,n,r)??e;if(!r)return this.held();let i=t.steer||n.yaw||n.pitch;this.approach=this.still?1:Math.min(1,this.approach+r*(i?Cb:1)/Sb);let a=this.approach,o=1-a,s=this.held(),c=N(N(I(s.position,o**3),I(this.beside(66,5,-13),3*o*o*a)),N(I(this.beside(46,4,-15),3*o*a*a),I(e.position,a**3)));c.y=Math.max(c.y,5);let l=_t((a-.3)/.7),u=fn(P(N(s.look,I(s.position,-1))),P(N(e.look,I(e.position,-1))),l),d=.11*Math.sin(a*2*Math.PI)*o;return{position:c,look:N(c,u),up:fn(N(z(0,1,0),I(Tb,d)),e.up,l),fov:s.fov+(e.fov-s.fov)*l+14*Math.sin(Math.PI*a)**2}}feels(){return lg(this.state)}draw({camera:t,eye:n,aim:r,pose:i,dt:a}){let{state:o,stage:s,pipeline:c}=this,l=h_(this.world,o);l.time+=this.idled,this.approach<1&&(l.lulled=this.windless);let{lie:u}=l.voyager,d=this.still?0:(1-this.approach)**4,f=N(l.voyager.at,z(0,.4*d*Math.sin(this.idled*.9),0)),p=y(u);p.bank+=.05*d*Math.sin(this.idled*.62);let m=.5-.5*Math.cos(l.time*1.9),h=l.ears.filter(e=>e.lit>.02||e.hearing||e.latched||e.asks>0).map(e=>({at:[e.at.x,e.at.y,e.at.z],ring:!1,lit:Math.max(e.lit,e.hearing?1.6:0,+!!e.latched,e.asks*(.35+2*m))})),g=-l.tilt*180/Math.PI,_=s.update({time:l.time,lean:g,voyager:{...f,...p,pose:i},ears:h,lamps:l.tended,curtain:l.curtain});if(_){let e=f_(g);s.setHour(e),c.relight(e)}(this.things.update(l,r,a)||_)&&c.reshadow(),s.kindle(this.approach<1?t8+this.approach*Sb*e8:Sg),c.setSwell(l.swell),e(t,n);let v=this.within?.around(t,o,l,r);v||s.seenFrom(t,l.people);let b=v?c.sceneOf(v):c.scene;c.timers.begin(`shell`),s.voyager.light(c.renderer,b,b===this.litBy?1:6),c.timers.end(),this.litBy=b,v?c.renderPlace(v,t,l.time):c.render(t,l.time,a,{x:f.x,z:f.z,heading:Math.atan2(u.fwd.z,u.fwd.x),onWater:l.voyager.touching===`water`,halfLength:2.5})}save(e){return yb(this.state,e)}voice(e,t){return new y3(this.state,e,t)}};export{n8 as Meridian,xb as open};