import{_ as e,a as t,d as n,p as r,r as i,t as a,u as o,v as s}from"./model-DwSTS-ib.js";import{t as c}from"./lanterns-D6zoUfqD.js";import{$ as l,$t as u,B as d,Ct as f,Dn as p,Et as m,Ft as h,Gn as g,In as _,It as v,J as y,Jn as b,Jt as x,Mt as S,Nt as C,Ot as w,P as T,Qn as E,Qt as ee,Tt as D,Un as O,Ut as k,V as A,W as te,Wt as ne,X as j,Z as M,Zt as N,_t as re,ar as P,at as F,bn as ie,cr as ae,d as I,dn as L,en as oe,et as se,f as ce,fn as le,ft as R,g as z,gt as ue,h as de,hr as B,ht as V,ir as et,it as tt,kt as nt,lr as rt,mr as H,mt as U,nn as it,nt as at,pr as ot,pt as st,q as ct,qt as lt,rt as ut,tt as dt,u as W,ur as G,ut as en,v as tn,wt as K,x as nn,xn as q,zt as rn}from"./index-Drfxq7Dy.js";import{n as an,t as on}from"./relays-DGZTBtrz.js";import{n as sn,t as cn}from"./shot-oV3WvPZe.js";var ln=Math.PI/180,un=[{kind:`rain`,density:.045,speed:12,wind:[3.4,-.8],streak:.022,size:.006,box:[16,11,16],behind:.7},{kind:`rain`,density:.034,speed:15,wind:[2,-.4],streak:.035,size:.0042,box:[44,34,44],behind:1},{kind:`rain`,density:.01,speed:17,wind:[2.2,-.5],streak:.06,size:.008,box:[110,60,110],behind:1}],dn={name:`The Rust-Tide Archive`,hour:`storm`,sun:{azimuth:-140*ln,elevation:38*ln,color:[.05,.07,.11],size:.1,disc:0,hidden:!0},ambient:[.2,.27,.4],ground:[.14,.09,.06],haze:{extinction:[1/2600,1/2600,1/2600],height:150,albedo:[0,0,0],g:0,glow:[.075,.032,.013],cast:{way:[0,.05,1],toward:[1.5,1.1,.86],away:[.72,.95,1.2],close:3}},veil:{extinction:[1/6500,1/6500,1/6500],glow:[.024,.042,.066],rim:.16},sky:{file:`sky/w4-storm.jpg`,sunU:.5138888888888888%1,below:2,gain:.215},water:{absorb:[.9,.7,.75],scatter:[.0015,.0022,.0022],ripple:.012,wind:.8,gust:90,film:.26,swell:{amplitude:.035,length:30,heading:1.4},rain:.2},bake:.68,weather:{falls:un,plumes:[]},hours:{after:{sky:{file:`sky/w3-sunset.jpg`,sunU:.5-74/360,below:2,gain:.8},ambient:[.36,.33,.44],haze:{extinction:[1/3e3,1/3e3,1/3e3],glow:[.2,.105,.052],cast:{way:[Math.cos(-66*ln),.06,Math.sin(-66*ln)],toward:[2.6,1.7,1.15],away:[.85,.95,1.2],close:4}},veil:{extinction:[1/13e3,1/13e3,1/13e3],glow:[.15,.098,.092],rim:.16},weather:{falls:un.map(e=>({...e,density:e.density*.3})),plumes:[]}}},grade:{exposure:1.34,contrast:.13,saturation:1.04,shadows:[.84,.98,1.1],highlights:[1.09,1,.9],bloom:.06,vignette:.12,film:1.23}},er=[{box:{min:[-60,-10,2440],max:[70,330,3420],soft:90},low:[.075,.11,.115],high:[.15,.29,.32],k0:1/1700,k1:1/2300,height:260,shelter:[.028,.022,.015,.95]},{box:{min:[900,-10,372],max:[2300,70,472],soft:60},low:[.09,.066,.05],high:[.06,.1,.12],k0:1/1100,k1:25e-5,height:260,shelter:[.2,.17,.16,.9]},{box:{min:[-9e3,440,-9e3],max:[9e3,3e3,-520],soft:420},high:[.044,.048,.06],k0:1/2300,k1:1/7e3,height:150,shelter:[0,0,0,0]}],tr={from:1400,to:3420},nr=tr.to-tr.from,rr=[18,30],ir=e=>e.map(([e,,t,n,r])=>{let i=Math.sin(n)>0?-1:1,a=Math.abs(e)>23;return{x:i*rr[+!!a],z:t,speed:i*(a?3.6:2.6),yaw:n,length:r}}),ar=e=>{let t=Math.min(1,Math.max(0,e/12));return t*t*(3-2*t)};function or(e,t,n){let r=((e.z+e.speed*t-tr.from)%nr+nr)%nr+tr.from;return n.z=r,n.y=Math.sin(t*.6+e.z)*.07,n.yaw=e.yaw+Math.sin(t*.07+e.x)*.05,n.grown=ar(r-tr.from)*ar(tr.to-r),n}var sr=13e3,cr=e=>e*e/(2*sr),lr=(e,t)=>cr(e)-134-36*Math.max(0,1180-t)/880,ur={y:235,z:-20},dr=e=>470+135*(1-(e/800)**2);function ei(e,t,n=0){let r=Math.min(1,Math.max(0,(Math.abs(e)-560)/330)),i=(Math.cos(t)<0?470:330)*Math.sqrt(1-.72*r*r);return V(e,ur.y+Math.max(Math.sin(t),0)**.92*(dr(e)-ur.y+n),ur.z-Math.cos(t)*(i+n))}var ti={x:3900,north:-1200,south:4900},ni=2.4,ri=1.2,ii=220;function ai({info:e,bin:t,kit:n,places:r}){let i={city:[],feet:[],arm:[],armAfter:[]},a=new DataView(t),o=(e,t)=>Math.abs(e)<ti.x&&t>ti.north&&t<ti.south;for(let t of e.chunks){let n=ci(t.group);if(n)for(let r=0,s=t.first*28;r<t.count;r++,s+=28){let t=a.getFloat32(s,!0),r=a.getFloat32(s+4,!0),c=a.getFloat32(s+8,!0);if(!o(t,c))continue;let[l,u,d]=[12,14,16].map(e=>a.getUint16(s+e,!0)*.02),[,f,p]=[l,d,u].sort((e,t)=>e-t);if(f<ni||p<2*ni)continue;let m=a.getInt16(s+18,!0)*Math.PI/32767,h=e.matter[a.getUint8(s+26)],g={at:V(t,r+d/2,c),size:V(l,d,u),is:h};Math.abs(m)>.001&&(g.rot=V(0,m,0)),i[n].push(...si(g)),n===`arm`&&i.armAfter.push(g)}}let s=e.boxes*28,c=[];for(let t of e.meshes){let e=s,n=s+t.verts*20;s=n+t.tris*12;let r=ci(t.group);if(!r)continue;let i=Array.from({length:t.verts},(n,r)=>{let i=e+r*20;return V(t.min[0]+a.getUint16(i,!0)*t.step[0],t.min[1]+a.getUint16(i+2,!0)*t.step[1],t.min[2]+a.getUint16(i+4,!0)*t.step[2])});c.push({group:r,at:i,index:n,tris:t.tris,matter:e})}for(let t of e.lamps)s+=t.count*32;let l=e.meshes.find(e=>e.group===`arm`),u=c.find(e=>e.group===`arm`);l&&u&&c.push({...u,group:`armAfter`,at:u.at.map((e,t)=>V(...[0,4,8].map(e=>a.getFloat32(s+t*12+e,!0))))});for(let t of c){let n=(e,n)=>a.getUint32(t.index+e*12+n*4,!0);for(let r=0;r<t.tris;r++){let[s,c,l]=[n(r,0),n(r,1),n(r,2)];if(r+1>=t.tris||n(r+1,0)!==s||n(r+1,1)!==l)continue;let u=n(++r,2),d=t.at[s];if(!o(d.x,d.z))continue;let[f,p,m]=[t.at[c],t.at[l],t.at[u]];if(ut(U(p,m))<.05)continue;let h=li(d,f,p,m,e.matter[a.getUint8(t.matter+s*20+6)]);h&&i[t.group].push(h)}}return i.city=i.city.concat(di(),oi(n,r)),i}function oi(e,t){let n=new Map(e.parts.map(e=>[e.name,e.solids??[]]));return t.flatMap(({part:e,at:t,turn:[r,i,a,o],size:s})=>{if(Math.abs(t[0])>ti.x||t[2]<ti.north||t[2]>ti.south)return[];let c=V(0,2*Math.atan2(i,o),0);return(n.get(e)??[]).map(([n,l,u,d,f,p])=>({at:y(V(...t),en({x:r,y:i,z:a,w:o},V(n*s[0],l*s[1],u*s[2]))),size:V(d*s[0],f*s[1],p*s[2]),rot:c,is:e}))})}function si(e){let[t,n]=[Math.ceil(e.size.x/ii),Math.ceil(e.size.z/ii)];if(t===1&&n===1||e.rot)return[e];let r=V(e.size.x/t,e.size.y,e.size.z/n);return Array.from({length:t*n},(i,a)=>({...e,size:r,at:V(e.at.x+(a%t-(t-1)/2)*r.x,e.at.y,e.at.z+(Math.floor(a/t)-(n-1)/2)*r.z)}))}function ci(e){return e===`arm`?`arm`:e===`after`?`feet`:e===`city`||e===`cut`||e.startsWith(`near:`)?`city`:void 0}function li(e,t,n,r,i){let a=F(U(V(t.x+n.x,t.y+n.y,t.z+n.z),V(e.x+r.x,e.y+r.y,e.z+r.z))),o=l(U(n,e),U(r,t));if(ut(o)<1)return;let s=F(o),c=l(a,s),u=V((e.x+t.x+n.x+r.x)/4,(e.y+t.y+n.y+r.y)/4,(e.z+t.z+n.z+r.z)/4),d=i=>2*Math.max(...[e,t,n,r].map(e=>Math.abs((e.x-u.x)*i.x+(e.y-u.y)*i.y+(e.z-u.z)*i.z))),[f,p]=[d(a),d(c)];if(!(Math.min(f,p)<ni||Math.max(f,p)<2*ni||Math.max(f,p)>700)&&!(i===`dark`&&ui(u))){if(Math.abs(o.z)>.9*ut(o)&&Math.min(f,p)>30&&(i===`archive`||i===`empty`||i===`wall`)&&Math.abs(u.x)>780){let e=u.z-lr(u.x,u.y);if(e>8)return{at:V(u.x,u.y,u.z-e/2),size:Math.abs(a.y)>.5?V(p,f,e):V(f,p,e),rot:V(0,-Math.atan(u.x/sr),0),is:i}}return{at:u,size:V(f,ri,p),rot:at(a,s,c),is:i}}}function ui(e){if(e.y<ur.y||Math.abs(e.x)>900)return!1;let t=Math.atan2(e.y-ur.y,-(e.z-ur.z)),n=ei(e.x,t,-60),r=Math.hypot(e.y-ur.y,e.z-ur.z);return Math.abs(r-Math.hypot(n.y-ur.y,n.z-ur.z))<45&&t<2.2}function di(){let e=[];for(let t=-860;t<860;t+=86)for(let n=0;n<12;n++){let r=t+43,i=.62*Math.PI,[a,o]=[n/12*i,(n+1)/12*i],[s,c]=[ei(r,a,6),ei(r,o,6)],u=F(U(c,s)),d=V(1,0,0),f=l(u,d),p=V(r,(s.y+c.y)/2,(s.z+c.z)/2);e.push({at:U(p,R(f,30)),size:V(88,60,ut(U(c,s))+14),rot:at(d,f,u),is:`back`})}return e}var J=`city`,ea=26e-7,ta=`flood`,na=`red-sea`;function ra(){let e=(e,t,n)=>({at:V((e+t)/2,-20,(n-3400)/2),size:V(Math.abs(t-e),40,n+3400),is:`sea`}),t=[e(-880,880,-170)];for(let n=880;n<3900;n+=604)for(let r of[-1,1])t.push(e(r*n,r*(n+604),cr(n+604)-110));return t}var Y={at:V(30,618,30),tall:40,hinge:9},ia={at:V(1104,15,445),radius:21,draws:520},aa=Array.from({length:4},(e,t)=>({at:y(ia.at,V(114*t,0,0)),size:V(38,38,5),rot:V(0,Math.atan2(-.5524,-.8336),0),is:`wheel`})),oa=[{id:`wall`,text:`A wall seven kilometres long, and a machine lying in the hole in it.`},{id:`cells`,text:`Every light on the wall is one life, kept.`},{id:`pump`,text:`The pump turns. The living go dim. The dead stay lit.`},{id:`lamp`,text:`It looked at me. Then back at the wall.`},{id:`after`,text:`Nine hundred years it watched the wall. Now it watches the sea.`},{id:`names`,text:`The names the wall kept have gone out over the water.`},{id:`cross`,text:`The lamp watches the sea now. Its light goes all the way out.`},{id:`chose`,text:`Recorded: they chose to remember. It cost them the present.`}];function sa(e){let{info:t}=e,n=ai(e),r=ir(t.boats);return{id:`archive`,info:t,fleet:r,parts:[{id:J,pivot:{at:V(0,0,-1e7),axis:V(-1,0,0)},angle:0,solids:n.city.concat(aa)},{id:ta,solids:[]},{id:`feet`,parent:J,solids:n.feet},{id:`arm`,parent:J,solids:n.arm},{id:`arm-after`,parent:J,solids:n.armAfter},{id:`breaker`,parent:J,solids:[{at:y(Y.at,V(0,2,0)),size:V(26,7,16),is:`breaker`},...[-1,1].map(e=>({at:y(Y.at,V(e*5.6,25,0)),size:V(5.5,44,7.5),is:`breaker`}))]},{id:`blade`,parent:J,pivot:{at:y(Y.at,V(0,Y.hinge,0)),axis:V(1,0,0)},angle:0,solids:[{at:y(Y.at,V(0,Y.hinge+Y.tall/2,0)),size:V(5,Y.tall,2.2),is:`blade`}]},{id:na,parent:J,solids:ra()},...r.map((e,t)=>({id:`barge-${t}`,parent:J,solids:[{at:V(0,2.4,0),size:V(e.length,5,8.2*e.length/26),is:`barge`}]}))],ears:[{id:`pump`,part:J,at:y(ia.at,V(-9,-6,-14)),job:`pump`,latchSeconds:6,tone:196},{id:`lamp`,part:`arm`,at:V(1140,868,632),job:`lamp`,latchSeconds:2,reach:1500,tone:98},{id:`breaker`,part:`breaker`,at:y(Y.at,V(0,7.2,-10)),job:`breaker`,latchSeconds:8,tone:131}],places:[],words:oa,thermals:[{at:V(1e3,0,560),radius:62,high:880,rises:19,ear:`pump`}],start:{at:V(-215,672,-880),yaw:Math.PI,mode:`air`,pace:60},bound:{at:V(0,0,1250),radius:3300},sun:F(V(-.6,.62,-.5))}}var ca;function la(){if(ca)return ca;let e=new Float32Array(524288),t=11,n=()=>(t=t*16807%0x7fffffff)/0x7fffffff;for(let t=0;t<2;t++){let r=1;for(let i of[8,16,32]){let a=Float32Array.from({length:i**3},n),o=i/64,s=(e,t,n)=>a[e%i+i*(t%i+n%i*i)],c=Float32Array.from({length:64},(e,t)=>(e=>e*e*(3-2*e))(t*o%1)),l=Uint8Array.from({length:64},(e,t)=>Math.floor(t*o));for(let n=0,i=t;n<64;n++)for(let t=0;t<64;t++)for(let a=0;a<64;a++,i+=2){let o=l[a],u=l[t],d=l[n],f=c[a],p=c[t],m=c[n],h=(s(o,u,d)*(1-f)+s(o+1,u,d)*f)*(1-p)+(s(o,u+1,d)*(1-f)+s(o+1,u+1,d)*f)*p,g=(s(o,u,d+1)*(1-f)+s(o+1,u,d+1)*f)*(1-p)+(s(o,u+1,d+1)*(1-f)+s(o+1,u+1,d+1)*f)*p;e[i]+=r*(h*(1-m)+g*m-.5)}r*=.55}}let r=Math.sqrt(e.reduce((e,t)=>e+t*t,0)/e.length);return ca=Uint8Array.from(e,e=>Math.max(0,Math.min(255,127.5+e/r*.085*255)))}function ua(e,t,n){let r=la(),i=(e*.125*64-.5+65536)%64,a=(t*.125*64-.5+65536)%64,o=(n*.125*64-.5+65536)%64,s=Math.floor(i),c=Math.floor(a),l=Math.floor(o),u=(s+1)%64,d=(c+1)%64,f=(l+1)%64,p=i-s,m=a-c,h=o-l,g=r[2*(s+64*(c+64*l))],_=r[2*(u+64*(c+64*l))],v=r[2*(s+64*(d+64*l))],y=r[2*(u+64*(d+64*l))],b=r[2*(s+64*(c+64*f))],x=r[2*(u+64*(c+64*f))],S=r[2*(s+64*(d+64*f))],C=r[2*(u+64*(d+64*f))],w=g+(_-g)*p,T=v+(y-v)*p,E=b+(x-b)*p,ee=S+(C-S)*p,D=w+(T-w)*m;return(D+(E+(ee-E)*m-D)*h)/255}var da={x:.26,y:-.9656,long:330},eo=Math.sqrt(19.62*Math.PI/da.long),to=2*Math.PI/eo,no=290;function ro(e,t){return(eo*t-2*Math.PI/da.long*(da.x*e+da.y*no)-(ua(e*.001,no*.001,2)-.5)*16)/(2*Math.PI)}function io(e,t,n,r){let i=Math.log2(n),a=Float64Array.from({length:n/2},(e,t)=>Math.cos(2*Math.PI*t/n)),o=Float64Array.from({length:n/2},(e,t)=>r*Math.sin(2*Math.PI*t/n)),s=Uint32Array.from({length:n},(e,t)=>{let n=0;for(let e=0;e<i;e++)n|=(t>>e&1)<<i-1-e;return n}),c=new Float64Array(n),l=new Float64Array(n),u=(r,i)=>{for(let a=0;a<n;a++){let n=r+s[a]*i;c[a]=e[n],l[a]=t[n]}for(let e=1,t=n/2;e<n;e*=2,t/=2)for(let r=0;r<n;r+=e*2)for(let n=0,i=0;n<e;n++,i+=t){let t=r+n,s=t+e,u=a[i],d=o[i],f=c[s]*u-l[s]*d,p=c[s]*d+l[s]*u;c[s]=c[t]-f,l[s]=l[t]-p,c[t]+=f,l[t]+=p}for(let a=0;a<n;a++)e[r+a*i]=c[a],t[r+a*i]=l[a]};for(let e=0;e<n;e++)u(e*n,1);for(let e=0;e<n;e++)u(e,n)}var ao=[{n:256,length:1730,wind:27,height:27,seed:5,shortest:16,breaks:.5,turn:.31,speed:21},{n:256,length:610,wind:12.5,height:8.5,seed:8,shortest:4.8,breaks:.34,turn:-.47,speed:10}],oo=Math.atan2(-.83,.55),so=new Map;function co(e){let t=so.get(e);if(t)return t;let{n,length:r}=e,i=e.seed*7919,a=()=>(i=i*48271%0x7fffffff)/0x7fffffff,o=()=>Math.sqrt(-2*Math.log(a()))*Math.cos(2*Math.PI*a()),s=e.wind*e.wind/9.81,c=oo-e.turn,l=Math.cos(c),u=Math.sin(c),d=new Float64Array(n*n),f=new Float64Array(n*n),p=e=>(e<n/2?e:e-n)*2*Math.PI/r;for(let t=0;t<n;t++)for(let r=0;r<n;r++){let i=p(t),a=p(r),c=Math.hypot(i,a),m=o(),h=o();if(!c)continue;let g=(i*l+a*u)/c,_=Math.sqrt(Math.exp(-1/(c*s)**2)/c**4*g*g*(g<0?.04:1)*Math.exp(-((c*e.shortest/(2*Math.PI))**2)));d[t*n+r]=_*m,f[t*n+r]=_*h}let m=(e,t)=>{let r=new Float64Array(n*n),i=new Float64Array(n*n);for(let a=0;a<n;a++)for(let o=0;o<n;o++){let s=p(a),c=p(o),l=a*n+o,u=e(s,c,Math.hypot(s,c)||1);r[l]=t?-f[l]*u:d[l]*u,i[l]=t?d[l]*u:f[l]*u}return io(r,i,n,1),r},h=m(()=>1,!1),g=e.height/(4*Math.sqrt(h.reduce((e,t)=>e+t*t,0)/h.length)),_=m((e,t,n)=>e/n,!0),v=m((e,t,n)=>t/n,!0),y=m((e,t,n)=>-e*e/n,!1),b=m((e,t,n)=>-t*t/n,!1),x=m((e,t,n)=>-e*t/n,!1),S=1.25*g,C=new Float32Array(n*n);for(let t=0;t<n*n;t++){let n=(1+S*y[t])*(1+S*b[t])-(S*x[t])**2;C[t]=Math.min(1,Math.max(0,(e.breaks-n)/.16))}let w=new Float32Array(n*n*4),T=e=>(e%n+n)%n;for(let e=0;e<n;e++)for(let t=0;t<n;t++){let r=0;for(let i=0;i<7;i++){let a=i*n/190;r=Math.max(r,C[T(Math.round(e+l*a))*n+T(Math.round(t+u*a))]*(1-i/7)**1.5)}let i=e*n+t,a=(t*n+e)*4;[h[i]*g,_[i]*S,v[i]*S,r].forEach((e,t)=>w[a+t]=e)}return so.set(e,w),w}var lo=e=>Math.min(1,Math.max(0,e)),uo=(e,t,n)=>(e=>e*e*(3-2*e))(lo((n-e)/(t-e))),es=[0,0,0],ts=[0,0,0];function ns(e,t,n,r,i){let a=co(e),{n:o}=e,s=Math.cos(e.turn),c=Math.sin(e.turn),l=r*e.speed,u=(t*s+n*c-Math.cos(oo-e.turn)*l)/e.length*o-.5,d=(-t*c+n*s-Math.sin(oo-e.turn)*l)/e.length*o-.5,f=Math.floor(u),p=Math.floor(d),m=u-f,h=d-p,g=(f%o+o)%o,_=(g+1)%o,v=(p%o+o)%o,y=(v+1)%o,b=v*o*4,x=y*o*4,S=b+g*4,C=b+_*4,w=x+g*4,T=x+_*4,E=1-m,ee=1-h,D=E*ee,O=m*ee,k=E*h,A=m*h,te=a[S]*D+a[C]*O+a[w]*k+a[T]*A,ne=a[S+1]*D+a[C+1]*O+a[w+1]*k+a[T+1]*A,j=a[S+2]*D+a[C+2]*O+a[w+2]*k+a[T+2]*A;i[0]=te,i[1]=ne*s-j*c,i[2]=ne*c+j*s}function rs(e,t){return t-(-20+(140-e*e/26e3)*uo(720,910,Math.abs(e)))}function is(e,t,n,r=0){let i=e,a=-t,o=0;for(let r=0;r<3;r++){ns(ao[0],i,a,n,es),ns(ao[1],i,a,n,ts);let r=lo(rs(i,a)/60);o=es[0]+ts[0],i=e-(es[1]+ts[1])*r,a=-t-(es[2]+ts[2])*r}let s=2*Math.PI*((eo*n-2*Math.PI/da.long*(da.x*i+da.y*a)-(ua(i*.001,a*.001,2)-.5)*16)/(2*Math.PI)),c=.35+.95*lo((ua((i-da.x*n*11)*.0013,(a-da.y*n*11)*.0013,5)-.36)/.26),l=(ua(i*.0017,a*.0017,9)-.5)*14,u=.5+.5*Math.cos(s),d=.5+.5*Math.cos(.0331*(-.17*i-.985*a)-.57*n+l),f=.5+.5*Math.cos(.0571*(.58*i-.814*a)-.748*n-l*1.3),p=((u**2.4-.34)*31*c+(d**1.8-.4)*11+(f**1.5-.42)*4.5)*(1-.5*r),m=(1-uo(700,900,Math.abs(i)))*(1-uo(290,520,a)),h=Math.exp(-Math.max(rs(i,a),0)/170)*lo((1250-Math.abs(i))/400),g=17+9*Math.sin(i*.011+n*.23)+6*Math.sin(i*.031+1-n*.5),_=(ua((i-.55*n*7)*.045,(a+.83*n*7)*.045,n*.03)-.5)*34;return 480+o*(.55-.15*r)+p*(1+.2*m)+m*7+h*g*(1-.45*r)+_}var as=8,os=2.2,ss=26,cs=260,ls=V(1167,850,622),us={cut:1,position:V(960,110,420),gaze:F(V(-.7,-.26,.8)),fov:68},ds={position:V(-1230,455,1900),gaze:F(V(1350,-70,-1570)),fov:60},ec={position:V(80,650,-40),gaze:F(V(-1,-.24,.84)),fov:64},tc={position:V(-14,664,46),gaze:F(V(464,210,-500)),fov:62},nc=(e,t)=>({...e,position:y(e.position,V(0,t,0))});function rc(e){let t=e.scene,{act:n,since:r}=e.story;if(n===`visit`)return e.ears.get(`pump`).hearing&&t.pump>.12?us:e.ears.get(`breaker`).held>.8?ec:e.time-t.looks<9.5?sn(e.voyager.at,ls,26,11,46):void 0;if(t.after>=1)return;if(t.after>.7)return nc(tc,t.risen);let i=st((r-4.5)/11),a=V(0,130*st((r-1.5)/4.5)*(1-i)+160*Math.sin(Math.PI*i),0);return nc({position:y(tt(ec.position,ds.position,i),a),gaze:F(tt(ec.gaze,ds.gaze,st(i*1.3))),fov:ec.fov+(ds.fov-ec.fov)*i},t.risen)}var ic=V(0,1e6,0),ac=V(),oc={z:0,y:0,yaw:0,grown:0};function sc(e,t,n,r,i,a=0){let o=a*.5,s={p:{x:n,y:r,z:i},q:{x:0,y:Math.sin(o),z:0,w:Math.cos(o)}},c=e.free.get(t);c?(c.pose=s,c.vel=ac):e.free.set(t,{part:t,pose:s,vel:ac,spin:ac,middle:ic,half:ac,lies:ct.q})}function cc(e,t,n){let{at:r,vel:i}=e.voyager,a=e.scene;if(r.z>320||r.y<380)return;let o=(e,t)=>is(e,Math.min(t,-290),a.clock,a.after),[s,c]=[r.x+i.x*.3,r.z+i.z*.3],l=M(Math.max(o(r.x,r.z),o(s,c)),455,540)+.6;if(a.red=Math.abs(l-a.red)>60?l:j(a.red,l,3,t),e.voyager.on?.part===`red-sea`){let e=n.ray(r,y(r,V(0,4,0)),e=>e!==J);e&&(a.red=Math.min(a.red,e.point.y-a.risen-2.8))}sc(e,na,0,a.red+a.risen,0)}var lc=(e,t)=>!e.story.beats.has(t)&&!!e.story.beats.add(t);function uc(e,t,n){let r=t.scene,i=t.voyager,a=e=>!!t.ears.get(e)?.hearing;i.mode!==`adrift`&&i.at.z<40&&t.time>6&&lc(t,`wall`)&&z(e,t,`wall`);let o=t.story.act===`after`?r.after>.3:a(`pump`);r.pump=j(r.pump,+!!o,o?.55:.4,n),r.wheel+=r.pump*1.5*n,t.ears.get(`pump`).latched&&lc(t,`pump`)&&z(e,t,`pump`),t.events.some(e=>e.kind===`latched`&&e.ear===`lamp`)&&(r.looks=t.time);let s=t.time-r.looks<as&&t.story.act===`visit`;r.gaze=j(r.gaze,+!!s,1.1,n),!s&&r.gaze>.5&&lc(t,`lamp`)&&z(e,t,`lamp`);for(let n of t.events)n.kind!==`signal`||Math.abs(i.at.z-cr(i.at.x))>260||(r.rings=[{at:{...i.at},born:t.time,gain:2.2},{at:{...i.at},born:t.time+3,gain:1.1}],lc(t,`cells`)&&z(e,t,`cells`))}function dc(e,t){let n=t.scene;if(t.events.some(e=>e.kind===`latched`&&e.ear===`breaker`)&&(t.story={...t.story,act:`after`,since:0},t.angles.set(J,ea),n.risen=26,t.voyager.on||(t.voyager.at={...t.voyager.at,y:t.voyager.body.y+=26})),t.story.act!==`after`)return;let r=t.story.since;t.angles.set(`blade`,Math.min(1.75,.55*r*r*(.4+r))),n.after=M((r-os)/ss,0,1),n.after>.3&&t.gone.delete(`feet`),n.after>.6&&t.gone.add(`arm`),n.after>=1&&t.gone.delete(`arm-after`),n.after>.75&&lc(t,`after`)&&(z(e,t,`after`),z(e,t,`chose`)),n.after>=1&&t.voyager.at.z<-450&&lc(t,`names`)&&z(e,t,`names`)}function el(e,t){let{act:n,beats:r}=t.story;if(t.voyager.mode===`adrift`)return;if(n===`after`)return t.scene.after>=1?{id:`out`,label:`Fly to the lamp over the sea`,at:tl(e,t)}:void 0;if(n!==`visit`)return;let[i,a]=r.has(`pump`)?r.has(`lamp`)?[`breaker`,`Pull the breaker`]:[`lamp`,`Call to the great lamp`]:[`pump`,`Start the flood pump`];return{id:i,label:a,ear:i,at:e.ears.find(e=>e.id===i).at}}var tl=({info:e},t)=>{let[n,r,i]=e.lamp.after.at;return V(n,r+t.scene.risen,i)},nl={near:110,gone:12};function rl(e,t){let n=t.scene,r=t.voyager,i=tl(e,t);if(!n.left){if(n.after<1||se(r.at,i)>nl.near)return;n.left={when:t.time,from:{...r.at}}}let a=t.time-n.left.when;r.mode=`adrift`,delete r.on;let[o,s,c]=e.info.lamp.after.to,l=F(V(o,s,c)),u=Math.max(0,a-.4),d=5*u*u,f=U(n.left.from,i),p=dt(f,l),m=R(U(f,R(l,p)),1-st((p+d-25)/200));r.at=y(i,y(R(l,p+d),m)),r.vel=R(l,10*u),r.yaw=Math.atan2(-l.x,-l.z),a>nl.gone&&lc(t,`departed`)&&(t.story={...t.story,act:`departed`,since:0})}function il(e){let{at:t,vel:n}=e.voyager,r=e.time-e.scene.left.when,i=F(V(-n.x,0,-n.z)),a=l(i,V(0,1,0));return{position:y(t,y(R(i,-26),y(R(a,9),V(0,5+Math.min(r,12)*.4,0)))),gaze:F(y(i,y(R(a,-.3),V(0,-.12,0)))),fov:58}}function al(e){let t=e.fleet.map((e,t)=>`barge-${t}`);return{scene:()=>({clock:function(e,t){let n=ro(e,t);return t+(Math.ceil(n)-n)*to}(-108,cs)-9,red:480,pump:0,wheel:0,gaze:0,looks:-99,rings:[],after:0,risen:0}),step(n,r,i,a,o){let s=r.scene;r.free.has(`red-sea`)||sc(r,na,0,s.red,0),s.clock+=a,cc(r,a,o);let c=s.risen?s.risen-26:0,l=e.fleet;for(let e=0;e<l.length;e++){let n=l[e];or(n,s.clock,oc),sc(r,t[e],n.x,oc.grown>.6?oc.y+c:-60,oc.z,oc.yaw)}r.story.act===`start`&&(r.story={...r.story,act:`visit`,since:0}),uc(e,r,a),dc(e,r),rl(e,r);let u=s.left?il(r):rc(r);u?.cut?(r.shot=u,delete s.shots):u?r.shot=cn(s,u,a):(delete r.shot,delete s.shots),r.goal=el(e,r)}}}function ol(e){let t=de(e);return t.gone.add(`arm-after`).add(`feet`),t}var sl=(e,t)=>ue(e,t),cl=V(-108,641,-330);function ll(e,t){let n=ol(e);if(t.act===`start`)return n;for(let e of t.beats)e!==`departed`&&n.story.beats.add(e);return n.story.act=`visit`,t.latches.includes(`breaker`)&&(n.story={...n.story,act:`after`,since:1e3},n.ears.get(`breaker`).latched=!0,n.scene.after=1,n.scene.risen=26,n.angles.set(J,ea),n.gone=new Set([`arm`])),t.beats.includes(`pump`)&&(n.voyager.at=y(cl,V(0,n.scene.risen,0))),nn(n.voyager,40),n}function ul(e){let t=new lt,n=[],r=[],i=[],a=new f;for(let[e,t,a]of[[-535,1.28,5],[349,1.23,7],[541,2.13,5],[-418,2.18,4]]){let o=ei(e,t,18),s=Math.sign(t-Math.PI/2),c=(e,t,n,a,c,l,u=0,d=!1)=>(d?i:r).push(new ie().makeRotationZ(u).scale(new H(a,c,l)).setPosition(o.x+e,o.y+t,o.z+s*n));for(let e=0;e<a;e++){let t=(e-a/2)*18;c(t,-15,0,18,42,12),c(t,4,9,18,1.3,9),c(t,13,8,18,1.8,10),c(t,-8,12,1.6,48,1.6),c(t,-6,12,26,1.25,1.25,e%2?.82:-.82);for(let n of[-6,0,6])c(t+n,8.5,5,1,9,5),(e+n)%4&&(c(t+n,9.3,6.2,5,4,.5,0,!0),c(t+n+1,8.4,6.7,1.3,2.5,.8),c(t+n+1,10,6.7,.8,.8,.8));e%3==1&&(c(t,17,0,4,23,4),n.push([`steam`,o.x+t,o.y+28,o.z,32,106]))}}for(let n of[r,i]){let i=d(e,n===r?{albedo:[.114,.058,.036],sheen:.56,grain:.8}:{albedo:[.1,.03,.01],emit:[2.7,.94,.23]}),o=new oe(a,i,n.length);n.forEach((e,t)=>o.setMatrixAt(t,e)),t.add(o)}return{group:t,vents:n}}var dl=`
vec3 lampOf(int k) { return k == 0 ? vec3(5.0, 2.1, 0.55) : k == 1 ? vec3(9.0, 5.0, 1.8) : k == 2 ? vec3(26.0, 0.9, 0.7) : vec3(0.125, 2.0, 1.65); }
/** Never under this many pixels: past that a lamp keeps its size and dims. */
const float LEAST = 2.0;
`,eu=`
${dl}
uniform float uReflect;
uniform float uPxPerRad;
uniform vec4 uDraw;        // where a pump drinks the living's share: x, z, metres about it, how much
attribute vec3 iAt;
attribute vec4 iSize;      // across, up, through, turn
attribute float iName;
varying vec3 vP;
varying vec3 vN;
varying vec3 vMirror;
varying vec2 vUv;
varying vec3 vCol;
void main() {
  float least = distance(iAt, vec3(cameraPosition.x, abs(cameraPosition.y), cameraPosition.z)) / uPxPerRad * LEAST;
  vec3 s = max(iSize.xyz, vec3(least));
  float c = cos(iSize.w), d = sin(iSize.w);
  vec3 l = position * s;
  vec4 w = modelMatrix * vec4(iAt + vec3(l.x * c - l.z * d, l.y, -(l.x * d + l.z * c)), 1.0);
  vCol = lampOf(int(iName)) * mix(1.0, 0.52, smoothstep(180.0, 720.0, distance(iAt, cameraPosition))) * (iSize.x * iSize.y) / (s.x * s.y) * (1.0 - uDraw.w * (1.0 - smoothstep(uDraw.z * 0.7, uDraw.z, distance(iAt.xz, uDraw.xy))));
  vMirror = w.xyz;
  vP = w.xyz;
  if (uReflect > 0.5) vP.y = -vP.y;
  vN = normal;
  vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`,tu=`
${A}
${T}
varying vec3 vCol;
void main() {
  if (uReflect > 0.5 && vP.y < 0.0) discard;
  gl_FragColor = vec4(airPath(vCol, vP), 1.0);
}
`;function nu(e,t){let n=new ee;for(let[t,r]of Object.entries(e.attributes))n.setAttribute(t,r);return n.setIndex(e.index),n.instanceCount=t,n}function ru(e,t,n){let r=n.rows.length/8,i=nu(new f(1,1,1),r),a=(e,t)=>{let i=new Float32Array(r*t);for(let a=0;a<r;a++)for(let r=0;r<t;r++)i[a*t+r]=n.rows[a*8+e+r];return new N(i,t)};i.setAttribute(`iAt`,a(0,3)),i.setAttribute(`iSize`,a(3,4)),i.setAttribute(`iName`,a(7,1));let o=new q(i,new E({uniforms:{...e,...t},vertexShader:eu,fragmentShader:tu}));return o.frustumCulled=!1,o}var iu=256,au=`
${dl}
uniform float uReflect;
uniform float uPxPerRad;

uniform sampler2D uLanes;      // place, and the lane's length in the last number
uniform float uTime;
attribute vec4 iCraft;         // lane, how far along at the start, size, speed
vec3 laneAt(float row, float t) {
  float x = clamp(t, 0.0, 1.0) * ${255 .toFixed(1)};
  int i = int(min(floor(x), ${254 .toFixed(1)}));
  return mix(texelFetch(uLanes, ivec2(i, int(row)), 0).xyz, texelFetch(uLanes, ivec2(i + 1, int(row)), 0).xyz, x - float(i));
}
/** Place, way forward, and size: a craft swells out of the rain at its lane's start and sinks back at the end. */
void craft(out vec3 p, out vec3 f, out float s) {
  float L = texelFetch(uLanes, ivec2(0, int(iCraft.x)), 0).w;
  float t = fract((iCraft.y + iCraft.w * uTime) / L);
  p = laneAt(iCraft.x, t);
  f = normalize(laneAt(iCraft.x, t + 6.0 / L) - laneAt(iCraft.x, t - 6.0 / L));
  p.y += sin(uTime * 0.7 + iCraft.y * 1.3) * 0.7;
  s = iCraft.z * smoothstep(0.0, 0.012, t) * (1.0 - smoothstep(0.988, 1.0, t));
}

attribute vec4 iLamp;          // place on the hull, and the name
varying vec3 vP;
varying vec3 vN;
varying vec3 vMirror;
varying vec2 vUv;
varying vec3 vCol;
void main() {
  vec3 at, f; float s;
  craft(at, f, s);
  // Near to, the craft shows its own.
  s *= smoothstep(210.0, 250.0, distance(cameraPosition, at));
  vec3 r = normalize(vec3(-f.z, 0.0, f.x));
  vec3 p = at + (f * iLamp.x + vec3(0.0, iLamp.y, 0.0) + r * iLamp.z) * s;
  vec4 w = modelMatrix * vec4(p, 1.0);
  vec4 view = viewMatrix * w;
  vec2 own = (iLamp.w > 1.5 ? vec2(2.4, 1.9) : vec2(1.3, 1.1)) * s;
  float least = -view.z / uPxPerRad * LEAST * 1.4;
  vec2 size = max(own, vec2(least));
  view.xy += position.xy * size;
  view.z += 0.4 * s;
  vCol = lampOf(int(iLamp.w)) * (own.x * own.y) / (size.x * size.y);
  vMirror = w.xyz;
  vP = p;
  vN = f;
  vUv = uv;
  gl_Position = projectionMatrix * view;
}
`,ou=(e,t,n)=>{let r=Math.min(1,Math.max(0,(n-e)/(t-e)));return r*r*(3-2*r)};function su(e){let t=new Float32Array(iu*e.lanes.length*4),n=[];e.lanes.forEach((e,r)=>{let i=[0];e.at.forEach((t,n)=>n&&i.push(i[n-1]+Math.hypot(...t.map((t,r)=>t-e.at[n-1][r]))));let a=i.at(-1);for(let n=0,o=0;n<iu;n++){let s=n/255*a;for(;o<i.length-2&&i[o+1]<s;)o++;let c=(s-i[o])/(i[o+1]-i[o]);for(let i=0;i<3;i++)t[(r*iu+n)*4+i]=e.at[o][i]*(1-c)+e.at[o+1][i]*c;t[(r*iu+n)*4+3]=a}let o=e.every?7:e.s>1.5?34:26;e.at.forEach((t,a)=>a%(e.every??1)===0&&n.push(r,i[a],e.s,o))});let r=Float32Array.from(n),i=r.length/4;return{rows:t,craft:r,count:i,each(e,n){for(let a=0;a<i;a++){let i=r[a*4]*iu*4,o=t[i+3],s=r[a*4+1],c=(s+r[a*4+3]*e)/o,l=c-Math.floor(c),u=l*255,d=Math.min(Math.floor(u),254),f=i+d*4,p=u-d,m=t[f+4]-t[f],h=t[f+5]-t[f+1],g=t[f+6]-t[f+2],_=p<.5?f-(d>0?4:0):f+(d<254?4:0),v=Math.abs(p-.5),y=t[_+4]-t[_],b=t[_+5]-t[_+1],x=t[_+6]-t[_+2],S=m*(1-v)+y*v,C=h*(1-v)+b*v,w=g*(1-v)+x*v,T=Math.sqrt(S*S+C*C+w*w)||1;n(t[f]+m*p,t[f+1]+h*p+Math.sin(e*.7+s*1.3)*.7,t[f+2]+g*p,S/T,C/T,w/T,r[a*4+2]*ou(0,.012,l)*(1-ou(.988,1,l)),s*.137%1)}}}}function cu(e,{rows:t,craft:n,count:r}){let i=new h(t,iu,t.length/iu/4,O,ne);i.minFilter=i.magFilter=p,i.needsUpdate=!0;let a=[...[-4.6,-1.5,1.5,4.6].map(e=>[e,.7,0,0]),[-8.7,2.4,0,2],[8.7,2.4,0,2]],o=nu(new _(1,1),r*a.length);o.setAttribute(`iCraft`,new N(Float32Array.from({length:r*a.length*4},(e,t)=>n[Math.floor(t/4/a.length)*4+t%4]),4)),o.setAttribute(`iLamp`,new N(new Float32Array(Array.from({length:r},()=>a).flat(2)),4));let s=new q(o,new E({uniforms:{...e,uLanes:{value:i}},vertexShader:au,fragmentShader:tu,side:2}));return s.frustumCulled=!1,s}var lu={kind:`none`},X=(e,t,n,r=[.03,.027,.025],i=[.2,.07,.026],a=.35)=>({amount:e,plate:t,size:n,dark:r,rust:i,metal:a,glow:lu}),uu=(e,t,n,r=1)=>({...X(t,n,r,[.026,.023,.021],[.15,.062,.03],.3),glow:e}),du=X(0,[90,90],1),ed=[4.2,8.4],td=[3.4,7.6],nd={archive:{...uu({kind:`archive`,k:1.35},.3,[60,48]),dark:[.03,.026,.023]},empty:{...uu({kind:`archive`,k:.6,empty:!0},.3,[60,48]),dark:[.03,.026,.023]},home:uu({kind:`homes`,fill:.52,k:5.6,cell:ed,seed:1},.5,[8.4,42]),cliff:uu({kind:`homes`,fill:.5,k:4.6,cell:td,seed:21},.5,[5.1,46]),low:uu({kind:`homes`,fill:.46,k:6,cell:ed,seed:5,drowned:!0},.25,[8.4,34]),mega:uu({kind:`homes`,fill:.26,k:5,cell:ed,seed:9},.45,[8.4,46],2),block:uu({kind:`homes`,fill:.16,k:4,cell:td,seed:3},.25,[6.8,38]),dead:uu({kind:`homes`,fill:.035,k:2.5,cell:[6,4.6],seed:12},.6,[6.8,38]),wall:X(.22,[15,75],2.2,[.034,.032,.031],[.2,.07,.026],.15),wallb:X(.5,[17,23],1),butt:X(.3,[400,6],1.6,[.036,.033,.031],[.2,.07,.026],.15),armour:X(.74,[43,30],2.6,[.035,.03,.027],[.22,.085,.04]),rib:X(.5,[40,18],2,[.03,.027,.025],[.17,.07,.035]),rust:X(.5,[17,62],1.3,[.022,.02,.019],[.25,.082,.026]),dark:X(.3,[5,30],.8,[.02,.018,.017]),leaf:X(.4,[30,30],.3,[.05,.046,.042]),near:X(.55,[3.2,2.2],.12,[.028,.025,.023],[.16,.055,.02],.5),blade:X(.55,[30,30],.7,[.09,.08,.072],[.16,.06,.03],.5),wetdeck:X(.3,[4,3],.25,[.024,.022,.021]),deadcell:X(.1,[30,30],.4,[.022,.022,.022],[.2,.07,.026],.5),saltstone:X(.12,[6,27],.8,[.2,.19,.175],[.16,.09,.06],0),chrome:X(0,[400,400],3,[.42,.4,.37],[.42,.4,.37],1),slot:{...X(0,[90,90],1),glow:{kind:`slot`}},cell:{...X(0,[90,90],1),glow:{kind:`cell`}},lamp:{...X(0,[90,90],1),glow:{kind:`flat`,color:[2.4,1.6,.8]}},lamp3:{...X(0,[90,90],1),glow:{kind:`flat`,color:[2.6,1.3,.36]}},foot:X(.5,[8.4,16],1,[.026,.023,.021],[.15,.062,.03],.3),saltiron:X(.16,[3.1,9.3],.14,[.07,.073,.074],[.1,.055,.035],.1),skin2:X(.25,[9,9],.22,[.055,.046,.038],[.12,.065,.03],0),weed:X(.1,[30,30],.2,[.03,.04,.022],[.06,.035,.02],0),water:X(0,[90,90],.3,[.008,.009,.011],[.02,.012,.01],0),skin:{...du,glow:{kind:`skin`}},gill:{...du,glow:{kind:`gill`}},lampw:{...du,glow:{kind:`flat`,color:[5,2.1,.55]}},lamp2:{...du,glow:{kind:`flat`,color:[9,5,1.8]}},red:{...du,glow:{kind:`flat`,color:[18,.6,.5]}},tealc:{...X(0,[90,90],1),glow:{kind:`flat`,color:[.21,1.6,1.43]}},magenta:{...X(0,[90,90],1),glow:{kind:`sign`,color:[.9,.008,.11],k:.75}},tealsign:{...X(0,[90,90],1),glow:{kind:`sign`,color:[.012,.5,.38],k:.5}},amber:{...X(0,[90,90],1),glow:{kind:`sign`,color:[1,.36,.05],k:1.3}}},rd={none:0,homes:1,archive:2,slot:3,cell:4,flat:5,sign:6,skin:7,gill:8},id=Object.keys(nd);function ad(e){return e.flatMap(e=>{let t=nd[e];if(!t)throw Error(`World IV's shapes name a matter the engine does not have: ${e}`);let n=t.glow,[r,i]=n.kind===`homes`?[new B(n.fill,n.k,n.seed,+!!n.drowned),new B(...n.cell,0,1)]:n.kind===`archive`?[new B(.9,n.k,2,+!!n.empty),new B(10,8,0,0)]:n.kind===`flat`?[new B(...n.color,0),new B]:n.kind===`sign`?[new B(...n.color,n.k),new B]:[new B,new B(0,0,0,+(e===`foot`))];return[new B(...t.dark,t.amount),new B(...t.rust,t.size),new B(...t.plate,t.metal,rd[n.kind]),r,i]})}function od(){let e=new C(la(),64,64,64);return e.format=g,e.wrapS=e.wrapT=e.wrapR=b,e.magFilter=L,e.minFilter=le,e.generateMipmaps=!0,e.needsUpdate=!0,e}var sd=[-.34,.1,-.02],cd=`
precision highp sampler3D;
uniform sampler3D uCloud;
float n3(vec3 p) { return texture(uCloud, p * 0.125).r; }
float m3(vec3 p) { return texture(uCloud, p * 0.125 + 0.37).g; }
float rng(float v, float a, float b) { return clamp((v - a) / (b - a), 0.0, 1.0); }
float rng(float v, float a, float b, float c, float d) { return mix(c, d, rng(v, a, b)); }
vec3 hash3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
`,ld=`
uniform vec3 uCity;
vec3 lightOn(vec3 p, vec3 n) { return mix(mix(uCity, vec3(0.24, 0.26, 0.31), smoothstep(-300.0, -900.0, p.z)) * exp(-max(p.y, 0.0) / 500.0), uAmb, n.y * 0.5 + 0.5); }
`,ud=`
uniform sampler2D uLightA;
uniform sampler2D uLightB;
uniform float uAfter;
uniform float uBake;
vec3 baked(vec2 at) {
  vec3 a = texture(uLightA, at).rgb;
  vec3 e = a * a * a;
  if (uAfter > 0.0) { vec3 b = texture(uLightB, at).rgb; e = mix(e, b * b * b, uAfter); }
  // No wall falls to black: what the clouds send down gets into every corner a little.
  return e * 16.0 * uBake + mix(vec3(0.21, 0.175, 0.17), vec3(0.17, 0.14, 0.14), uAfter);
}
`,dd=`
uniform vec3 uAmb;
uniform float uLift;
uniform vec4 uNearAt[LAMPS];
uniform vec3 uNearHue[LAMPS];
${ud}
${ld}
vec3 face(float k, vec2 u) { return baked((iT.xy + vec2(k * iT.z, 0.0) + 0.5 + clamp(u, 0.0, 1.0) * (iT.z - 1.0)) / uAtlas); }
vec3 lightHere(vec3 p, vec3 n, vec3 b) {
  if (iT.z > 0.5) {
    vec3 s = normalize(aNormal.xyz), w = s * s;
    return w.x * face(s.x > 0.0 ? 0.0 : 1.0, b.zy) + w.y * face(s.y > 0.0 ? 2.0 : 3.0, b.xz) + w.z * face(s.z > 0.0 ? 4.0 : 5.0, b.xy);
  }
  vec3 e = lightOn(p, n) * 0.9;
  for (int i = 0; i < LAMPS; i++) {
    vec3 d = uNearAt[i].xyz - vec3(p.x, p.y - uLift, p.z);
    float r2 = dot(d, d);
    if (r2 < 2500.0) e += uNearHue[i] * uNearAt[i].w / (r2 + 1.2) * clamp(dot(n, d) / sqrt(r2 + 1e-4) * 0.8 + 0.2, 0.0, 1.0);
  }
  return e;
}
`,ef=T.replace(`varying vec3 vMirror;`,`#define vMirror vec3(vP.x, -vP.y, vP.z)`),tf=`
uniform float uReflect;
uniform vec2 uAtlas;
varying vec3 vP;
varying vec3 vN;
varying vec2 vUv;
flat varying int vMat;
#ifdef BOXES
varying vec2 vLight;
flat varying vec4 vSpan;    // the wall's own edges in vUv
attribute vec3 aCorner;     // the face, and where on it
attribute vec3 iAt;         // middle of the base
attribute vec4 iSize;       // across, along, up, and the turn
attribute vec2 iTile;
attribute vec4 iKind;       // pattern offsets, matter, texels a face
#ifdef LIFT
uniform float uTime;
#endif
#else
attribute vec4 aPos;        // three of place, then the matter
attribute vec4 aNormal;
attribute vec2 aUv;
#ifdef KIT
attribute vec4 aSkin;       // a body's own colour
attribute vec4 iP;          // where the part stands, and a number of its own
attribute vec4 iQ;          // how it is turned
attribute vec4 iS;          // its size, and how it moves: 0 not, 1 it hangs, 2 it goes along a bar, 3 it flies, 4 it floats
attribute vec4 iT;          // its place in the light, texels a face; or its bar's length, and where on it
uniform float uTime;
uniform vec3 uBoxAt;
uniform vec3 uBoxSize;
varying vec3 vLit;
#ifdef LIVES
varying vec3 vSkin;
varying vec3 vOwn;
#endif
vec3 spin(vec4 q, vec3 v) { vec3 t = 2.0 * cross(q.xyz, v); return v + q.w * t + cross(q.xyz, t); }
${dd}
#else
attribute vec2 aLight;
varying vec2 vLight;
#endif
uniform vec3 uMin; uniform vec3 uStep; uniform vec2 uUvMin; uniform vec2 uUvStep;
#ifdef SWINGS
attribute vec3 aThen;       // where the ending leaves it
attribute vec4 aThenNormal;
uniform float uSwing;
#endif
#ifdef WHEELS
uniform vec4 uWheels;       // how far round each of the pumps' wheels has turned
const vec3 AXLE = vec3(-0.5524, 0.0, -0.8336);
#endif
#endif
void main() {
#ifdef BOXES
  vec3 s = iSize.xyz * 0.02;
  float yaw = iSize.w * (3.14159265 / 32767.0);
  vec3 at = iAt;
#ifdef LIFT
  // The cages of one tower ride together, up one tower and down the next, and go round out of sight.
  float way = fract(sin(dot(floor(iAt.xz), vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
  at.y = mod(iAt.y + sign(way) * (3.0 + 4.0 * abs(way)) * uTime + 24.0, 556.0) - 24.0;
#endif
  float co = cos(yaw), si = sin(yaw);
  // Of its six faces the three that can be turned to the eye: along, across, and top or bottom.
  vec3 e = cameraPosition - modelMatrix[3].xyz;
  e.y /= modelMatrix[1].y;
  e -= at;
  vec2 to = vec2(e.x * co - e.z * si, -e.x * si - e.z * co);
  int face = aCorner.x < 0.5 ? (to.y < 0.0 ? 0 : 2) : aCorner.x < 1.5 ? (to.x > 0.0 ? 1 : 3) : e.y > s.z ? 4 : 5;
  vec2 q = aCorner.yz;
  vec2 cs[4] = vec2[4](vec2(-0.5, -0.5), vec2(0.5, -0.5), vec2(0.5, 0.5), vec2(-0.5, 0.5));
  vec2 ou = iKind.xy * vec2(35.0, 9.2);
  vec3 l; vec3 n;
  if (face < 4) {
    vec2 a = cs[face], b = cs[(face + 1) % 4];
    l = vec3(mix(a, b, q.x) * s.xy, q.y * s.z);
    vec2 t = b - a; n = vec3(t.y, -t.x, 0.0);
    vec2 w = ceil(s.xy / 35.0) * 35.0;
    float acc = ou.x + (face > 0 ? w.x : 0.0) + (face > 1 ? w.y : 0.0) + (face > 2 ? w.x : 0.0);
    float wide = face % 2 == 0 ? s.x : s.y;
    vUv = vec2(acc + q.x * wide, ou.y + q.y * s.z);
    vSpan = vec4(acc, ou.y, acc + wide, ou.y + s.z);
  } else {
    float up = face == 4 ? 1.0 : 0.0;
    l = vec3((q.x - 0.5) * s.x, (q.y - 0.5) * s.y, up * s.z);
    if (face == 5) l.x = -l.x;
    n = vec3(0.0, 0.0, up * 2.0 - 1.0);
    vUv = l.xy + ou;
    vSpan = vec4(-1e6, -1e6, 1e6, 1e6);
  }
  l.xy = vec2(l.x * co - l.y * si, l.x * si + l.y * co);
  n.xy = vec2(n.x * co - n.y * si, n.x * si + n.y * co);
  vec4 w = modelMatrix * vec4(at + vec3(l.x, l.z, -l.y), 1.0);
  vN = vec3(n.x, n.z, -n.y);
  vMat = int(iKind.z);
  vLight = (iTile + vec2(float(face) * iKind.w, 0.0) + 0.5 + q * (iKind.w - 1.0)) / uAtlas;
#elif defined(KIT)
  vec3 l = uMin + aPos.xyz * uStep;
  int own = int(aPos.w);
  vMat = own & 255;
  vec3 box = (l - uBoxAt) / uBoxSize;
#ifdef LIVES
  vSkin = aSkin.rgb * aSkin.rgb * aSkin.rgb;
  vOwn = l + float(own >> 8) * 0.37 + iP.w * 40.0;
#endif
  vUv = uUvMin + aUv * uUvStep;
  // Each copy has its own rooms lit: the pattern goes over by whole cells.
  if (iS.w < 0.5) vUv += floor(vec2(fract(iP.w * 7.13), fract(iP.w * 3.71)) * 60.0) * vec2(4.2, 8.4);
  float size = 1.0;
  if (iS.w > 0.5 && iS.w < 2.5) {
    // What hangs swings about its bar; what holds the bar stays there.
    float holds = smoothstep(-1.3, -0.15, l.y);
    float along = 0.0;
    float beat = uTime * (0.75 + 0.3 * iP.w) + iP.w * 40.0;
    float ang = sin(beat) * 0.035, lean = sin(beat * 0.61 + 1.0) * 0.03;
    if (iS.w > 1.5) {
      // Hand over hand: the hand in front goes on, the body swings after it, the other follows.
      float t = uTime / 1.35 + iP.w * 9.0, n = floor(t), f = t - n;
      float hand = l.z < 0.0 ? smoothstep(0.0, 0.42, f) : smoothstep(0.5, 0.94, f);
      float up = l.z < 0.0 ? sin(3.14159 * smoothstep(0.0, 0.42, f)) : sin(3.14159 * smoothstep(0.5, 0.94, f));
      float body = smoothstep(0.1, 1.0, f);
      along = mix(body, hand, holds) * 0.8;
      l.y += holds * up * 0.17;
      lean += sin(6.2832 * (f - 0.2)) * 0.09;
      float gone = mod(iT.y + n * 0.8, iT.x);
      size = smoothstep(0.0, 1.5, gone) * (1.0 - smoothstep(iT.x - 2.5, iT.x - 1.0, gone));
      along += gone / iS.z;
    }
    l.x -= l.y * ang * (1.0 - holds * 0.5);
    l.z -= l.y * lean * (1.0 - holds * 0.5);
    l = mix(vec3(0.0, 0.0, l.z), l, size) * vec3(1.0, 1.0, size);
    l.z -= along;
  }
  vec3 at = iP.xyz + spin(iQ, l * iS.xyz);
  vN = normalize(spin(iQ, aNormal.xyz / iS.xyz));
  vec4 w = modelMatrix * vec4(at, 1.0);
  // The city goes up with the picture, but what floats stays on the water.
  if (iS.w > 3.5) w.xyz = at;
#else
  vec3 at = uMin + aPos.xyz * uStep;
  vN = aNormal.xyz;
#ifdef SWINGS
  // The arm goes round the torn end of the wall, not through it.
  float far = distance(at, aThen);
  at = mix(at, aThen, uSwing) + vec3(${sd.join(`, `)}) * far * sin(3.14159265 * uSwing);
  vN = mix(vN, aThenNormal.xyz, uSwing);
#endif
#ifdef WHEELS
  // What lies within a wheel's own hoop turns with it.
  for (int k = 0; k < 4; k++) {
    vec3 d = at - vec3(1104.0 + 114.0 * float(k), 15.0, 445.0);
    float off = dot(d, AXLE);
    if (abs(off) > 2.6 || length(d) > 22.6) continue;
    float c = cos(uWheels[k]), s = sin(uWheels[k]);
    at += d * (c - 1.0) + cross(AXLE, d) * s + AXLE * off * (1.0 - c);
    vN = vN * c + cross(AXLE, vN) * s + AXLE * dot(AXLE, vN) * (1.0 - c);
  }
#endif
  vec4 w = modelMatrix * vec4(at, 1.0);
  vMat = int(aPos.w);
  vUv = uUvMin + aUv * uUvStep;
  vLight = aLight * 0.125 / uAtlas;
#endif
  vP = w.xyz;
  if (uReflect > 0.5) vP.y = -vP.y;
#if defined(BOXES) || defined(KIT)
  // A wall ends just under the water. Whatever lay behind spray and drowned with it would punch a hole in the spray.
  float drowned = -0.3 - vP.y;
#ifdef KIT
  float rise = iS.w > 0.5 ? 0.0 : 1.0 / iS.y;
#else
  float rise = 1.0;
#endif
  if (drowned > 0.0 && rise > 0.0) {
    vP.y = -0.3;
    w.y = uReflect > 0.5 ? 0.3 : -0.3;
    if (abs(vN.y) < 0.3) vUv.y += drowned * rise;
  }
#endif
#ifdef KIT
  vLit = lightHere(vP, dot(vN, cameraPosition - w.xyz) < 0.0 ? -vN : vN, box);
#endif
  gl_Position = projectionMatrix * viewMatrix * w;
#ifdef BOXES
  // Nor is there any use in one that is drowned to its roof.
  if (s.z - l.z < drowned) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
#endif
}
`,nf=`
${A}
${ef}

vec3 airBanks(vec3 col, vec3 p, float bank) {
  // One way out: two of them, after a shader that may end early, bring the browser's compiler down.
  vec3 d = p - cameraPosition;
  float t = length(d);
  vec3 low = uB0 * odLayer(cameraPosition.y, d.y / t, t, uH0);
  vec3 veil = uB1 * t;
  vec3 T = exp(-low * bank - veil);
  vec3 here = col * T + (low * uGlow0 + veil * uGlow1) / max(low + veil, vec3(1e-9)) * (1.0 - T) * castOn(d / t);
  if (uReflect > 0.5) here = airPath(col, p);
  return here;
}

${cd}

#ifdef BOXES
flat varying vec4 vSpan;
#else
const vec4 vSpan = vec4(-1e6, -1e6, 1e6, 1e6);
#endif
uniform float uLive;       // how much of the city has its power: 1 now, 2.3 when the wall has given its own
uniform float uFront;      // metres from the breach that the wall has gone dark
uniform vec4 uDraw;        // where a pump drinks the living's share: x, z, metres about it, how much
uniform vec4 uRing[2];     // a signal running out through the wall: from where, and how far it has come
uniform vec2 uRung;        // how loud each still is
/** What the living have left where a pump draws. */
float share(vec3 q) { return 1.0 - uDraw.w * (1.0 - smoothstep(uDraw.z * 0.55, uDraw.z, distance(vec2(q.x, -q.y), uDraw.xy) + (n3(q * 0.02) - 0.5) * 300.0)); }
vec3 lampColor(float c) {
  vec3 a = mix(vec3(1.0, 0.20, 0.02), vec3(1.0, 0.32, 0.05), clamp(c * 2.0, 0.0, 1.0));
  a = mix(a, vec3(1.0, 0.46, 0.12), rng(c, 0.5, 0.85));
  a = mix(a, vec3(1.0, 0.66, 0.32), rng(c, 0.85, 0.955));
  return mix(a, vec3(0.25, 0.95, 0.75), rng(c, 0.96, 1.0));
}
/** One size of the grid: cells 2^lv joined, seen by a pixel px metres wide and high. */
vec3 rooms(vec2 u, vec2 px, vec2 lv, vec4 g, vec2 cell, vec3 where) {
  vec2 n = exp2(lv);
  vec2 C = cell * n;
  vec2 i = floor(u / C);
  vec2 f = (u / C - i) * C;
  vec3 h = hash3(vec3(i, g.z + lv.x * 3.0 + lv.y * 17.0));
  // The room that speaks for the joined cell.
  vec2 leaf = i * n + floor(h.xy * n);
  // No wall cuts through a room.
  if (any(lessThan((leaf + vec2(0.15, 0.02)) * cell, vSpan.xy)) || any(greaterThan((leaf + vec2(0.85, 0.88)) * cell, vSpan.zw))) return vec3(0.0);
  vec3 r = lv.x + lv.y > 0.5 ? hash3(vec3(leaf, g.z)) : h;
  vec3 big = hash3(vec3(floor(leaf.x / 7.0), leaf.y, g.z + 7.0));
  float dist = n3(vec3(leaf * cell * vec2(0.012, 0.02), g.z));
  float p = rng(dist, 0.35, 0.65, g.w > 0.5 ? 0.1 : 0.55, g.w > 0.5 ? 1.9 : 1.6) * rng(big.x, 0.25, 0.9, 0.15, 2.1) * g.x * 1.15 * mix(1.0, uLive, 0.75);
  p = min(p, 0.93);
  float count = n.x * n.y;
  float half_w = mix(0.13, 0.30, r.z) * cell.x;
  float half_h = mix(0.22, 0.40, r.y) * cell.y;
  if (count < 1.5) {
    if (r.x > p) return vec3(0.0);
    // A slot with round ends. Thinner than a pixel, it stays a pixel wide and dims.
    float w = max(half_w, 0.62 * px.x), t = max(half_h, 0.62 * px.y + w * 0.5);
    vec2 d = abs(f - vec2(0.5, 0.44) * cell);
    d.y = max(d.y - max(t - w, 0.0), 0.0);
    float soft = max(px.x, px.y);
    float cover = clamp((w - length(d)) / soft + 0.5, 0.0, 1.0) * (half_w * half_h) / (w * t);
    float near = 1.0 - smoothstep(0.15, 0.5, soft / cell.x);
    float in_ = rng(n3(vec3(u.x * 0.9, u.y * 0.35, g.z)), 0.34, 0.64, 0.35, 1.25);
    float bar = 1.0 - clamp((0.1 - abs(f.y - 0.64 * cell.y)) / soft + 0.5, 0.0, 1.0);
    float body = in_ * bar * rng(f.y / cell.y, 0.12, 0.74, 0.30, 1.7) * rng(length(d) / w, 0.98, 0.55, 0.35, 1.0);
    return lampColor(r.z) * cover * mix(0.78, body, near) * (0.45 + 1.3 * r.y + step(0.93, big.y)) * g.y;
  }
  float on = 1.0 - pow(1.0 - p, count);
  if (h.z > on) return vec3(0.0);
  vec2 rad = max(px * 0.75, vec2(half_w, half_h));
  vec2 at = clamp((leaf - i * n + 0.5) * cell, min(rad, C * 0.5), max(C - rad, C * 0.5));
  vec2 d = (f - at) / rad;
  float spark = max(1.0 - dot(d, d) * 0.55, 0.0);
  // What the joined rooms give, spread over the spark.
  float give = count * p / on * (3.1 * 0.21 * 0.31 * cell.x * cell.y) / (rad.x * rad.y * 2.85);
  return lampColor(r.z) * spark * give * (0.55 + 1.1 * r.y) * 1.2 * g.y;
}
vec3 homes(vec2 u, vec2 px, vec4 g, vec2 cell, vec3 where) {
  if (g.w > 0.5) g.x *= mix(rng(n3(where * 0.0032 * 1.0), 0.42, 0.52, 0.06, 1.0), 1.0, clamp(uLive - 1.0, 0.0, 1.0));
  // In the great blocks whole districts have lost their power, and each house has as much as it can pay for.
  if (g.z > 8.0) g.x *= rng(n3(where * 0.0028 + 3.0), 0.40, 0.53, 0.08, 1.35) * mix(0.45, 1.6, hash3(vec3(floor(vSpan.xw * 0.37), g.z)).y);
  vec2 l = max(log2(px * 2.5 / cell), 0.0);
#ifdef PLAIN
  return rooms(u, px, min(floor(l + 0.25), 8.0), g, cell, where);
#else
  vec2 a = min(floor(l), 8.0);
  vec2 w = smoothstep(0.55, 0.95, l - a);
  vec3 c = vec3(0.0);
  if (w.x < 1.0 && w.y < 1.0) c += (1.0 - w.x) * (1.0 - w.y) * rooms(u, px, a, g, cell, where);
  if (w.x > 0.0 && w.y < 1.0) c += w.x * (1.0 - w.y) * rooms(u, px, a + vec2(1.0, 0.0), g, cell, where);
  if (w.x < 1.0 && w.y > 0.0) c += (1.0 - w.x) * w.y * rooms(u, px, a + vec2(0.0, 1.0), g, cell, where);
  if (w.x > 0.0 && w.y > 0.0) c += w.x * w.y * rooms(u, px, a + 1.0, g, cell, where);
  return c;
#endif
}
/** Racks of six by six even cells, ringed. Seen from afar each cell, then each rack, gives way to its own mean. */
vec3 archive(vec2 u, vec2 px, vec4 g, vec3 where) {
  vec2 c = u / vec2(10.0, 8.0);
  vec2 i = floor(c), f = c - i;
  vec2 r = c / 6.0;
  vec2 ri = floor(r), rf = abs(r - ri - 0.5);
  vec2 pr = px / vec2(60.0, 48.0);
  vec2 rk = clamp((vec2(0.46, 0.45) - rf) / pr + 0.5, 0.0, 1.0);
  float rack = mix(rk.x * rk.y, 0.83, smoothstep(0.25, 0.6, max(pr.x, pr.y)));
  vec3 h = hash3(vec3(i, 2.0));
  vec3 rh = hash3(vec3(ri, 5.0));
  float soft = max(px.x / 10.0, px.y / 8.0);
  vec2 q = abs(f - 0.5);
  float d = pow(pow(q.x, 2.8) + pow(q.y, 2.8), 1.0 / 2.8);
  float cover = clamp((0.41 - d) / max(soft, 1e-3) + 0.5, 0.0, 1.0);
  float rings = mix(0.8, rng(fract(d * 13.0), 0.0, 0.45, 0.28, 1.0), 1.0 - smoothstep(0.015, 0.05, soft));
  float body = rng(d, 0.02, 0.40, 2.3, 0.42) * rings;
  float mean = smoothstep(0.3, 0.75, soft);
  float on = mix(step(h.x, 0.93), 0.93, mean) * mix(step(rh.x, g.x), g.x, smoothstep(0.35, 0.8, max(pr.x, pr.y)));
  float lum = on * rack * mix(cover * body * (0.45 + 0.35 * h.y + 0.5 * rh.y), 0.5 * (0.62 + 0.5 * rh.y), mean);
  float m = mix(h.y, 0.5, mean) * 0.5 + rh.y * 0.5;
  vec3 col = m < 0.6 ? mix(vec3(1.0, 0.31, 0.035), vec3(1.0, 0.40, 0.07), m / 0.6) : mix(vec3(1.0, 0.40, 0.07), vec3(1.0, 0.54, 0.16), (m - 0.6) / 0.4);
  // Rooms gone for good round the wound; the steps above that were built for the next; and the dark that runs out from the breach.
  if (g.w > 0.5) lum *= smoothstep(0.61, 0.63, n3(where * 0.004));
  else lum *= mix(rng(n3(where * 0.0021), 0.3, 0.42, 0.35, 1.0), 1.0, 0.0);
  float edge = abs(where.x) - 800.0 + (rh.z - 0.5) * 260.0 + (h.z - 0.5) * 60.0 * (1.0 - mean);
  lum *= mix(1.0, smoothstep(-6.0, 30.0, edge - uFront), step(1.0, uFront));
  for (int k = 0; k < 2; k++) {
    float past = distance(vec3(where.x, where.z, -where.y), uRing[k].xyz) - uRing[k].w;
    lum *= 1.0 + uRung[k] * exp(-past * past / 9000.0);
  }
  return col * lum * g.y;
}
vec3 writing(vec2 u, vec2 px, vec3 col, float k) {
  vec2 c = u / vec2(7.5, 5.0);
  vec2 i = floor(c), f = abs(c - i - 0.5);
  vec2 s = max(px / vec2(7.5, 5.0), 1e-3);
  vec3 h = hash3(vec3(i, 4.0));
  float run = hash3(vec3(i.x, floor(c.y / 5.0), 8.0)).x;
  vec2 e = clamp((vec2(0.13, mix(0.15, 0.55, h.x)) - f) / s + 0.5, 0.0, 1.0);
  float slot = e.x * e.y * step(h.y, 0.62) * step(0.35, run);
  return mix(col, col.r > col.g ? vec3(1.0, 0.82, 0.86) : vec3(0.75, 1.0, 0.95), slot) * (k + slot * k * 5.0);
}

uniform vec4 uMatter[MATTERS * 5];
uniform vec4 uShelter;
uniform float uLift;       // metres the picture stands above its own zero, because the flood under it has sunk
flat varying int vMat;
#ifdef KIT
varying vec3 vLit;
#ifdef LIVES
varying vec3 vSkin;
varying vec3 vOwn;
uniform vec3 uGuest;
#endif
#else
varying vec2 vLight;
${ud}
#endif

void main() {
  vec3 p = vP;
  if (uReflect > 0.5 && p.y < -0.05) discard;
  vec3 n = normalize(vN);
  vec3 v = -eyeTo();
#ifdef TWO_SIDED
  if (dot(n, v) < 0.0) n = -n;
#endif
  vec4 A = uMatter[vMat * 5], B = uMatter[vMat * 5 + 1], C = uMatter[vMat * 5 + 2], D = uMatter[vMat * 5 + 3], E = uMatter[vMat * 5 + 4];
  int mode = int(C.w);
  vec2 px = max(vec2(length(vec2(dFdx(vUv.x), dFdy(vUv.x))), length(vec2(dFdx(vUv.y), dFdy(vUv.y)))), 1e-4);
  vec3 q = vec3(p.x, -p.z, p.y - uLift);
#ifdef LIVES
  // What moves takes its rust along.
  q = vOwn;
#endif
  bool side = abs(n.y) < 0.5;
  vec3 glow = vec3(0.0);
  if (mode == 1 && side) glow = homes(vUv, px, D, E.xy, q) * share(q);
  else if (mode == 2 && side) glow = archive(vUv, px, D, q);
  else if (mode == 3) {
    float m = rng(n3(vec3((q.x + q.y) * 1.6, 0.0, q.z * 0.5)), 0.32, 0.68, 0.35, 1.35);
    glow = mix(vec3(1.0, 0.20, 0.025), vec3(1.0, 0.44, 0.11), rng(vUv.y, 0.0, 0.8)) * m * rng(vUv.y, 0.0, 0.7, 0.45, 2.0) * share(q);
  } else if (mode == 4 && side) {
    vec2 c = abs(vec2(mod(vUv.x, 35.0) / 8.9, vUv.y / 7.0) - 0.5);
    float d = pow(pow(c.x, 4.0) + pow(c.y, 4.0), 0.25);
    float ring = rng(fract(d * 22.0), 0.0, 0.35, 0.35, 1.0);
    ring = mix(ring, 0.88, smoothstep(0.02, 0.06, max(px.x / 8.9, px.y / 7.0)));
    glow = mix(vec3(1.0, 0.62, 0.24), vec3(1.0, 0.33, 0.05), rng(d, 0.0, 0.5)) * rng(d, 0.05, 0.5, 1.5, 0.28) * ring * rng(n3(vec3(vUv.x * 0.4, vUv.y * 5.0, 0.0)), 0.3, 0.7, 0.6, 1.2) * 0.62;
  } else if (mode == 5) glow = D.rgb;
  else if (mode == 6) glow = writing(vUv, px, D.rgb, D.w) * share(q);

  // Old wet iron: plates with dark seams, rust in patches, runs down from the seams, a wet shine.
  float size = B.w, amount = A.w;
  vec3 st = vec3(q.xy * 0.09, q.z * 0.008) / size;
  float big = n3(q * 0.011 / size), run = m3(st);
#ifdef PLAIN
  float fine = 0.5, grit = 0.5;
#else
  float fine = n3(q * 0.35 / size + 3.1), grit = m3(q * 1.9 / size);
#endif
  float col0 = floor(vUv.x / C.x);
  float hang = hash3(vec3(col0, 5.0, 3.0)).x;
  vec2 cu = vec2(vUv.x / C.x, vUv.y / C.y + hang);
  vec2 plate = fract(cu);
  vec3 h = hash3(vec3(col0, floor(cu.y), 3.0));
#ifdef KIT
  // Small parts are worn all over; tinted plate by plate they would look built of bricks.
  h = mix(vec3(0.5, 0.2, 0.5), h, 0.25);
  big = (big - 0.5) * 1.5 + 0.5; run = (run - 0.5) * 1.5 + 0.5; fine = clamp((fine - 0.5) * 1.8 + 0.5, 0.0, 1.0);
#endif
  vec2 pc = px / C.xy;
  vec2 gap = vec2(0.22 * size) / C.xy + vec2(0.006, 0.003);
  vec2 e2 = min(plate, 1.0 - plate);
  vec2 line = (1.0 - smoothstep(vec2(0.0), gap + pc, e2)) * min(gap / (pc + 1e-5), 1.0);
  float seam = max(line.x, line.y);
  float rf = rng(big * 0.55 + run * 0.45 + (h.x - 0.5) * 0.16 + (fine - 0.5) * 0.24 + (grit - 0.5) * 0.2, 0.62 - 0.3 * amount, 0.8 - 0.3 * amount);
  vec3 alb = mix(A.rgb, mix(B.rgb, B.rgb * vec3(0.45, 0.4, 0.4), fine), rf);
#ifndef PLAIN
  if (size < 2.9) alb = mix(alb, vec3(0.05, 0.085, 0.075), rng(n3(st * 0.5 + 1.7), 0.6, 0.75) * 0.5);
#endif
  alb = mix(alb, A.rgb, h.y * 0.35);
  float top = rng(n.y, 0.55, 0.85);
#ifdef PLAIN
  float rough = 0.36 + rf * 0.22, pool = 0.26;
#else
  float rough = rng(n3(q * 0.05 / size), 0.35, 0.65, 0.22, 0.5) + rf * 0.22;
  float pool = rng(m3(q * 0.03 / size), 0.42, 0.6, 0.12, 0.4);
#endif
  alb = mix(alb, mode == 1 ? vec3(0.03, 0.026, 0.025) : vec3(0.046, 0.048, 0.050), top * 0.6);
  rough = mix(rough, pool, top) + seam * 0.4;
#ifndef PLAIN
  // Rain stands in the hollows of every flat, dark and as smooth as glass; round it the iron is only damp.
  float stands = top * smoothstep(0.485, 0.525, n3(vec3(q.xy * 0.07, 7.0)) * 0.72 + n3(vec3(q.xy * 0.31, 3.0)) * 0.28) * (1.0 - smoothstep(0.8, 4.0, max(px.x, px.y)));
  alb *= 1.0 - 0.8 * stands;
  rough = mix(rough, 0.05, stands);
#endif
  alb = mix(alb, vec3(0.006, 0.005, 0.005), seam * (1.0 - 0.45 * top));
#if !defined(PLAIN) && !defined(KIT)
  // New fishplates spanning old seams, still in red primer. Bolt rows follow the straps.
  if (mode == 0 && C.x > 11.0 && h.z > 0.64) {
    vec2 patchUV = abs(plate - vec2(0.29 + 0.43 * h.x, 0.5));
    float strap = 1.0 - smoothstep(0.063, 0.074 + pc.x, patchUV.x);
    float bolts = length(vec2(patchUV.x - 0.042, fract(cu.y * 8.0) * 0.21 - 0.105));
    vec3 primer = mix(vec3(0.065, 0.052, 0.035), vec3(0.26, 0.081, 0.021), big);
    alb = mix(alb, primer * (1.0 - 0.81 * smoothstep(0.054, 0.063, patchUV.x)), strap);
    rough = mix(rough, 0.67, strap);
    alb += vec3(0.24) * (1.0 - smoothstep(0.006, 0.016 + pc.x, bolts)) * strap;
  }
  // Close by, a plate has been mended and mended again: patches welded over patches, a lip on each seam, rust run down from it.
  float close = mode == 0 && size < 2.9 ? 1.0 - smoothstep(0.012, 0.045, max(px.x, px.y)) : 0.0;
  if (close > 0.0) {
    float lip = 0.0;
    for (int k = 0; k < 2; k++) {
      vec2 grid = k == 0 ? vec2(3.7, 2.9) : vec2(1.6, 1.3);
      vec2 g = vUv / grid + vec2(0.0, float(k) * 0.37);
      g.x += hash3(vec3(floor(g.y), float(k), 6.0)).x;
      vec3 r = hash3(vec3(floor(g), 9.0 + float(k)));
      // Underfoot the wet evens them out.
      if (r.x > 0.13 || top > 0.5) continue;
      vec2 in_ = (0.5 - abs(fract(g) - 0.5) - 0.04 - 0.22 * r.yz) * grid + (n3(vec3(vUv * 1.7, float(k))) - 0.5) * 0.12;
      float e = min(in_.x, in_.y);
      float on = smoothstep(-0.01, 0.01 + px.y, e);
      alb = mix(alb, mix(A.rgb * 1.5, B.rgb * 0.7, r.y) * (0.7 + 0.6 * fine), on * 0.6 * close);
      lip = max(lip, smoothstep(0.05 + px.y, 0.01, abs(e - 0.02)));
    }
    vec2 off = e2 * C.xy;
    lip = max(lip, smoothstep(0.12 + px.y, 0.03, abs(min(off.x, off.y) - 0.3 * size - 0.05)) * 0.8);
    float below = (1.0 - plate.y) * C.y;
    float drip = rng(n3(vec3(vUv.x * 4.3, vUv.y * 0.12, h.x * 9.0)), 0.52, 0.7) * exp(-below / (0.6 + 2.6 * h.z));
    alb = mix(alb, B.rgb * 0.55, drip * 0.8 * close * float(side));
    alb += (alb + 0.01) * lip * 0.35 * close;
    rough = mix(rough, 0.3, lip * 0.5 * close);
  }
#endif
  float metal = C.z * (1.0 - rf);
#ifdef KIT
  // Rain lies on every roof of a house, and the sky lies in the rain.
  alb = mix(alb, vec3(0.15, 0.16, 0.17), rng(n.y, 0.22, 0.75) * 0.8 * E.w);
#ifndef LIVES
  // Handled and rained on for longer than the wall behind it: browner, and less red.
  alb = mix(alb, dot(alb, vec3(0.3, 0.55, 0.15)) * vec3(1.15, 0.98, 0.7), 0.5);
#endif
#endif
#ifdef KIT
  vec3 light = vLit;
#else
  vec3 light = baked(vLight);
#endif
#ifndef KIT
  // The dawn comes in low over the sea, and finds whatever is open to the sky and turned that way.
  light += uAfter * clamp(dot(light, vec3(0.1, 0.3, 0.9)) * 3.2 - 0.3, 0.0, 1.0) * vec3(2.3, 1.12, 0.55) * max(dot(n, vec3(${[Math.cos(-66*Math.PI/180)*.97,.24,Math.sin(-66*Math.PI/180)*.97].map(e=>e.toFixed(4)).join(`, `)})), 0.0);
#endif
#ifdef LIVES
  if (mode == 7) {
    // Wet hide: ridges that run round each limb, deep where the file says so.
    float line = clamp(abs(fract(vUv.x * 11.0 + (n3(vOwn * 4.0) - 0.5) * 1.3) * 2.0 - 1.0), 0.0, 1.0);
    line = mix(0.6, line, 1.0 - smoothstep(0.02, 0.06, fwidth(vUv.x)));
    alb = max(dot(vSkin, vSkin) < 1e-6 ? vec3(0.06, 0.068, 0.07) : vSkin, vec3(0.016, 0.02, 0.02)) * mix(0.8, 1.2, n3(vOwn * 9.0));
    alb = mix(alb, vec3(0.005, 0.006, 0.007), (1.0 - line) * vUv.y * 0.55);
    rough = rng(n3(vOwn * 3.0), 0.35, 0.65, 0.2, 0.46);
    metal = 0.0; top = 0.0;
    light = max(light * 1.7, vec3(0.62, 0.58, 0.5));
  } else if (mode == 8) {
    float f = pow(abs(fract(vUv.y * 5.0 + (n3(vOwn * 7.0) - 0.5) * 0.7) * 2.0 - 1.0), 1.5);
    f = mix(f, 0.4, smoothstep(0.03, 0.12, fwidth(vUv.y)));
    alb = vec3(0.26, 0.10, 0.025); rough = 0.38; metal = 0.0; top = 0.0;
    // They see with it, and it is brighter toward whatever they look at.
    glow = vec3(1.0, 0.34, 0.05) * (0.16 + 1.7 * f * rng(n3(vOwn * 2.2), 0.3, 0.7, 0.55, 1.3)) * (1.25 + 1.3 * (1.0 - smoothstep(12.0, 34.0, distance(p, uGuest))));
  }
#endif
  // Standing water on the flats gives back more than wet iron does.
  vec3 F0 = mix(vec3(0.04 + 0.11 * top * rng(rough, 0.45, 0.15)), alb, metal);
  vec3 col = alb * light * (1.0 - metal);
#ifdef PLAIN
  vec3 w = n;
#else
  // Wrinkles and lapped plates tilt the shine, not the light.
  float tilt = 1.0 - smoothstep(0.2, 1.5, max(px.x, px.y) / size);
  vec3 w = normalize(n + (vec3(m3(q * 0.7 / size), n3(q * 0.7 / size + 0.5), n3(q * 0.7 / size)) - 0.5) * (0.5 - 0.42 * top) * tilt);
#endif
  vec3 r = reflect(-v, w);
  float nv = clamp(dot(w, v), 0.0, 1.0);
  // An underside looks down into the dark, and has no glancing shine.
  vec3 F = F0 + (max(vec3(1.0 - rough), F0) - F0) * pow(1.0 - nv, 5.0) * (1.0 - 0.9 * rng(-n.y, 0.4, 0.8));
  // What the shine shows: the sky where the bake says the place is open to it, else the lit city.
  float open = clamp(dot(light, vec3(0.1, 0.3, 0.9)) * 3.2, 0.0, 1.0) * mix(0.6, 1.0, top);
  // What lies flat lies under the sky here, however dark the place.
  open = mix(open * 0.6, max(open, 0.85), top) * (1.0 - 0.75 * uShelter.a);
  vec3 above = skyThrough(panoAt(vec3(r.x, abs(r.y), r.z), 3.0 + rough * 4.0), p, vec3(r.x, abs(r.y), r.z));
  vec3 env = mix(uGlow0 * 0.7 + light * 0.08, above, rng(r.y, -0.15, 0.25) * open);
  col += F * env;
  bool polished = size > 2.9 && metal > 0.9;
  col += light * F0 * (polished ? 0.05 : 0.3);
  // Resolve the room behind a window as it fills the view.
  if (mode == 1) glow *= mix(0.12, 1.0, smoothstep(8.0, 32.0, distance(cameraPosition, p)));
  // Lamps, signs and the insides of doors are light and nothing else.
  col = mode == 3 || (mode > 4 && mode < 7) ? glow : col + glow;
  // Slow banks in the low air, so the fog has shape.
#ifdef PLAIN
  float bank = 1.0;
#else
  float bank = rng(n3(q * 0.0016 * vec3(1.0, 1.0, 1.6) + vec3(uTime * 0.0012, 0.0, 0.0)), 0.36, 0.64, 0.5, 1.55);
#endif
  gl_FragColor = vec4(airBanks(col, p, bank), 1.0);
}
`;function rf(e,t,n,r,i,a){let o={...e,...t,uMatter:{value:ad(n)},uAtlas:{value:r},uLightA:{value:i.before},uLightB:{value:i.after}},s=(e,t,r)=>{let i={defines:{MATTERS:n.length,...a?{PLAIN:1}:{},...e},uniforms:{...o,...t},vertexShader:tf,side:r};return new E({...i,fragmentShader:nf})};return{boxes:s({BOXES:1},{},0),lifts:s({BOXES:1,LIFT:1},{},0),kit:(e,t,n,{double:r,lives:i})=>s({KIT:1,LAMPS:10,...r?{TWO_SIDED:1}:{},...i?{LIVES:1}:{}},{...n,uBoxAt:{value:t.min},uBoxSize:{value:t.size},uMin:{value:e.min},uStep:{value:e.step},uUvMin:{value:e.uvMin},uUvStep:{value:e.uvStep}},r?2:0),mesh:(e,t)=>s({TWO_SIDED:1,...t?{[t]:1}:{}},{uMin:{value:e.min},uStep:{value:e.step},uUvMin:{value:e.uvMin},uUvStep:{value:e.uvStep}},2)}}var af=20,of={block:[465,1/0,2070],street:[500,1/0],span:[350,1/0],tear:[1060,1/0,2270],trim:[80,380],person:[52,800],craft:[270,1050],boat:[300,1/0],ledge:[300,300]},sf=2300,cf=.2,lf=1050,uf=2300,df=4,ep=.1,tp=16,np=0,rp=1,ip=2,ap=3,op=4,sp=e=>{let t=Math.sin(e*127.1+11.7)*43758.5453;return t-Math.floor(t)};function cp(e,t,n){let r=new Map,i=e.matter.map(e=>{let t=n.indexOf(e);if(t<0)throw Error(`the kit names a matter the engine does not have: ${e}`);return t}),a=0,o=new DataView(t);for(let n of e.parts){let e=new Uint16Array(n.verts*4),s=new Int8Array(n.verts*4),c=new Uint16Array(n.verts*2),l=new Uint8Array(n.verts*4);for(let t=0;t<n.verts;t++,a+=af){for(let n=0;n<3;n++)e[t*4+n]=o.getUint16(a+n*2,!0);e[t*4+3]=i[o.getUint8(a+6)]+256*o.getUint8(a+7);for(let e=0;e<4;e++)s[t*4+e]=o.getInt8(a+8+e),l[t*4+e]=o.getUint8(a+16+e);for(let e=0;e<2;e++)c[t*2+e]=o.getUint16(a+12+e*2,!0)}let u=new D;u.setAttribute(`aPos`,new K(e,4)),u.setAttribute(`position`,u.getAttribute(`aPos`)),u.setAttribute(`aNormal`,new K(s,4,!0)),u.setAttribute(`aUv`,new K(c,2)),u.setAttribute(`aSkin`,new K(l,4,!0)),u.setIndex(new K(new Uint16Array(t.slice(a,a+n.tris*6)),1)),a+=n.tris*6,a+=-a&3,r.set(n.name,u)}if(a!==t.byteLength)throw Error(`kit.bin does not match kit.json: read ${a} of ${t.byteLength} bytes`);return r}var lp=class{info;lanes;pxPerRad;object=new lt;lampAt=Array.from({length:10},()=>new B);lampHue=Array.from({length:10},()=>new H);drawn=new Map;drawnList=[];moving=[];craftDrawn=[void 0,void 0,void 0];boatDrawn=[void 0,void 0];bargePose={z:0,y:0,yaw:0,grown:0};still=[];fleet;fixed;sorted={x:1/0,y:0,z:0,after:!1,way:new H,up:new H,angle:0,scale:1};scale=1;sight={eye:new H,way:new H,up:new H,right:new H,h:0,v:0};constructor(e,t,n,r,i,a){this.info=t,this.lanes=n,this.pxPerRad=a;let{places:o}=e;this.fleet=ir(t.boats);let s=cp(e.info,e.bin,r),c=e=>s.has(e)?e:void 0,l=new Map,d=(e,t=1)=>e&&l.set(e,(l.get(e)??0)+t),f=(t,n,r=np,i=t.tile)=>{let a=t.part.split(`_`)[0],o=new Float32Array([...t.at,n,...t.turn,...t.size,r,...i,t.texels,0]),s=a===`trim`&&e.info.parts.find(e=>e.name===t.part).tris<420?void 0:c(`${a===`person`?`person_still`:t.part}_far`),l=c(`${t.part}_speck`);this.still.push({row:o,at:t.at,near:t.part,...s?{far:s}:{},...l?{speck:l}:{},reach:of[a]??[1/0,1/0],hour:t.hour}),d(t.part),d(s),d(l)};o.forEach((e,t)=>f(e,sp(t),e.part.startsWith(`person`)?rp:np)),o.forEach((e,t)=>{let n=e.part.replace(`block`,`street`);n!==e.part&&c(n)&&f({...e,part:n,size:[e.size[0],1,e.size[2]],tile:[0,0],texels:0,hour:`after`},sp(t))}),t.bars.forEach((e,t)=>dp(e,t).forEach((e,n)=>f(e.placed,sp(t*50+n),ip,[e.length,e.start])));for(let e of[`craft`,`craft_far`,`craft_speck`])d(c(e),n.craft.length/4);for(let e of[`boat`,`boat_far`])d(c(e),this.fleet.length);for(let[t,n]of l){let r=e.info.parts.find(e=>e.name===t),a=new ee,o=s.get(t);for(let[e,t]of Object.entries(o.attributes))a.setAttribute(e,t);a.setIndex(o.index);let c=new u(new Float32Array(n*tp),tp).setUsage(rn);[`iP`,`iQ`,`iS`,`iT`].forEach((e,t)=>a.setAttribute(e,new it(c,4,t*4))),a.instanceCount=0;let l=e.info.parts.find(e=>e.name===t.replace(/_(far|speck)$/,``))??r,d=new q(a,i(r,{min:l.min,size:l.step.map(e=>e*65535)}));d.frustumCulled=!1,d.visible=!1,this.object.add(d);let f={mesh:d,data:c,geometry:a,count:0,radius:Math.hypot(...r.min.map((e,t)=>Math.max(Math.abs(e),Math.abs(e+r.step[t]*65535)))),left:/^(person|trim|tear)/.test(t)};this.drawn.set(t,f),this.drawnList.push(f)}this.fixed=[...this.drawn.keys()].filter(e=>!up.includes(e));for(let e of up){let t=this.drawn.get(e);t&&this.moving.push(t)}this.craftDrawn[0]=this.drawn.get(`craft`),this.craftDrawn[1]=this.drawn.get(`craft_far`),this.craftDrawn[2]=this.drawn.get(`craft_speck`),this.boatDrawn[0]=this.drawn.get(`boat`),this.boatDrawn[1]=this.drawn.get(`boat_far`);for(let[e,t]of this.drawn){if(e.startsWith(`craft`)||e.endsWith(`_speck`))continue;let n=this.drawn.get(`${e.replace(`_far`,``)}_speck`)??this.drawn.get(`${e}_far`);if(!n)continue;let r=new ee;for(let[e,i]of Object.entries(n.geometry.attributes))r.setAttribute(e,i instanceof it?t.geometry.getAttribute(e):i);r.setIndex(n.geometry.index),t.mirrored=new q(r,n.mesh.material),t.mirrored.frustumCulled=t.mirrored.visible=!1,this.object.add(t.mirrored)}}update(e,t,n,r){let{sight:i,sorted:a}=this;i.eye.copy(t),e.getWorldDirection(i.way),i.up.setFromMatrixColumn(e.matrixWorld,1),i.right.setFromMatrixColumn(e.matrixWorld,0),i.v=e.fov*Math.PI/360,i.h=Math.atan(Math.tan(i.v)*e.aspect);let o=t.x-a.x,s=t.y-a.y,c=t.z-a.z,l=Math.sqrt(o*o+s*s+c*c),u=r>.5;this.scale=Math.min(1,Math.max(cf,this.pxPerRad.value/sf)),(l>df||u!==a.after||Math.abs(this.scale-a.scale)>.05||a.way.angleTo(i.way)>ep||a.up.angleTo(i.up)>ep||Math.abs(a.angle-i.h)>.04)&&(a.x=t.x,a.y=t.y,a.z=t.z,a.after=u,a.angle=i.h,a.scale=this.scale,a.way.copy(i.way),a.up.copy(i.up),this.sort(t,u),l>df&&this.light(t)),this.move(t,n)}visible(e){let{eye:t,way:n,right:r,up:i,h:a,v:o}=this.sight,s=Math.cos(a+e),c=Math.sin(a+e),l=Math.cos(o+e),u=Math.sin(o+e),d=(e,t,a,o)=>{let d=e*n.x+t*n.y+a*n.z;return Math.abs(e*r.x+t*r.y+a*r.z)*s>d*c+o?!1:Math.abs(e*i.x+t*i.y+a*i.z)*l<=d*u+o};return(n,r,i,a,o)=>{let s=a+(e?df:0),c=n-t.x,l=i-t.z;return o<s||d(c,r-t.y,l,s)||t.y<444&&d(c,-r-t.y,l,s)}}mirrored(e){let t=this.drawnList;for(let n=0;n<t.length;n++){let r=t[n],i=r.count>0;r.mesh.visible=i&&!(e&&(r.left||r.mirrored)),r.mirrored&&(r.mirrored.visible=e&&!r.left&&i,r.mirrored.geometry.instanceCount=r.count)}}begin(e){for(let t of e){let e=this.drawn.get(t);e&&(e.count=0)}}put(e,t){let n=this.drawn.get(e);n.data.array.set(t,n.count++*tp)}end(e){for(let t of e){let e=this.drawn.get(t);e&&(e.geometry.instanceCount=e.count,e.mesh.visible=e.count>0,e.data.clearUpdateRanges(),e.data.addUpdateRange(0,e.count*tp),e.data.needsUpdate=!0)}}sort(e,t){let n=this.visible(ep*1.6);this.begin(this.fixed);let r=e.x,i=e.y,a=e.z,o=this.scale;for(let e=0;e<this.still.length;e++){let s=this.still[e];if(s.hour!==`both`&&s.hour===`after`!==t)continue;let c=s.at[0],l=s.at[1],u=s.at[2],d=c-r,f=l-i,p=u-a,m=Math.sqrt(d*d+f*f+p*p);if(m>s.reach[1]*o)continue;let h=s.speck&&m>s.reach[2]*o?s.speck:s.far&&m>s.reach[0]*o?s.far:s.near,g=Math.max(s.row[8],s.row[9],s.row[10]);n(c,l,u,this.drawn.get(h).radius*g+(s.row[11]===ip?s.row[12]:0),m)&&this.put(h,s.row)}this.end(this.fixed)}move(e,t){let{way:n,right:r,up:i,h:a,v:o}=this.sight,s=Math.cos(a),c=Math.sin(a),l=Math.cos(o),u=Math.sin(o),d=e.x,f=e.y,p=e.z,m=n.x,h=n.y,g=n.z,_=r.x,v=r.y,y=r.z,b=i.x,x=i.y,S=i.z,C=f<444,w=this.moving;for(let e=0;e<w.length;e++)w[e].count=0;let{scale:T}=this,E=uf*T,ee=lf*T,D=of.craft[0]*T,O=of.boat[0]*T,[k,A,te]=this.craftDrawn,[ne,j]=this.boatDrawn,{rows:M,craft:N,count:re}=this.lanes;for(let e=0;e<re;e++){let n=e*4,r=N[n]*256*4,i=M[r+3],a=N[n+1],o=(a+N[n+3]*t)/i,w=o-Math.floor(o),T=w<.012?w/.012:1,O=w>.988?(w-.988)/.012:0,ne=N[n+2]*(T*T*(3-2*T))*(1-O*O*(3-2*O));if(ne<.02)continue;let j=w*255,re=j>=254?254:j|0,P=r+re*4,F=j-re,ie=M[P+4]-M[P],ae=M[P+5]-M[P+1],I=M[P+6]-M[P+2],L=M[P]+ie*F,oe=M[P+1]+ae*F+Math.sin(t*.7+a*1.3)*.7,se=M[P+2]+I*F,ce=L-d,le=oe-f,R=se-p,z=Math.sqrt(ce*ce+le*le+R*R);if(z>E)continue;if(z>=14){let e=ce*m+le*h+R*g,t=Math.abs(ce*_+le*v+R*y)*s<=e*c+14&&Math.abs(ce*b+le*x+R*S)*l<=e*u+14;if(!t&&C){let e=-oe-f,n=ce*m+e*h+R*g;t=Math.abs(ce*_+e*v+R*y)*s<=n*c+14&&Math.abs(ce*b+e*x+R*S)*l<=n*u+14}if(!t)continue}let ue=F<.5?P-(re>0?4:0):P+(re<254?4:0),de=Math.abs(F-.5),B=M[ue+4]-M[ue],V=M[ue+5]-M[ue+1],et=M[ue+6]-M[ue+2],tt=ie*(1-de)+B*de,nt=ae*(1-de)+V*de,rt=I*(1-de)+et*de,H=1/(Math.sqrt(tt*tt+nt*nt+rt*rt)||1),U=nt*H,it=ne/1.25,at=Math.atan2(-rt*H,tt*H)*.5,ot=Math.asin(U<-1?-1:U>1?1:U)*.5,st=Math.cos(at),ct=Math.sin(at),lt=Math.cos(ot),ut=Math.sin(ot),dt=z>ee?te:z>D?A:k;if(!dt)continue;let W=dt.data.array,G=dt.count++*tp;W[G]=L,W[G+1]=oe+1.6*ne,W[G+2]=se,W[G+3]=a*.137%1,W[G+4]=ct*ut,W[G+5]=ct*lt,W[G+6]=st*ut,W[G+7]=st*lt,W[G+8]=it,W[G+9]=it,W[G+10]=it,W[G+11]=ap,W[G+12]=0,W[G+13]=0,W[G+14]=0,W[G+15]=0}let P=this.bargePose;for(let e=0;e<this.fleet.length;e++){let n=this.fleet[e];or(n,t,P);let r=P.grown*n.length/24;if(r<.02)continue;let i=Math.sin(t*.8+n.z)*.009,a=P.yaw*.5,o=Math.cos(a),s=Math.sin(a),c=n.x-d,l=P.z-p,u=Math.sqrt(c*c+f*f+l*l)>O?j:ne;if(!u)continue;let m=u.data.array,h=u.count++*tp;m[h]=n.x,m[h+1]=P.y+3.3*r,m[h+2]=P.z,m[h+3]=sp(e),m[h+4]=i*o,m[h+5]=s,m[h+6]=-i*s,m[h+7]=o,m[h+8]=r,m[h+9]=r,m[h+10]=r,m[h+11]=op,m[h+12]=0,m[h+13]=0,m[h+14]=0,m[h+15]=0}for(let e=0;e<w.length;e++){let t=w[e];t.geometry.instanceCount=t.count,t.mesh.visible=t.count>0,t.data.clearUpdateRanges(),t.data.addUpdateRange(0,t.count*tp),t.data.needsUpdate=!0}}light(e){let t=this.info.near.map(t=>({l:t,d:Math.hypot(t[0]-e.x,t[1]-e.y,t[2]-e.z)})).sort((e,t)=>e.d-t.d).slice(0,10);for(let e=0;e<10;e++){let n=t[e]?.l;this.lampAt[e].set(n?.[0]??0,n?.[1]??0,n?.[2]??0,(n?.[3]??0)/(4*Math.PI*Math.PI)*.68),this.lampHue[e].set(n?.[5]??0,n?.[6]??0,n?.[7]??0)}}},up=[`craft`,`craft_far`,`craft_speck`,`boat`,`boat_far`];function dp(e,t){if(e.kind!==`swing`||e.at.length!==2)return[];let[n,r]=e.at,i=[r[0]-n[0],r[1]-n[1],r[2]-n[2]],a=Math.hypot(...i),o=Math.atan2(-i[0],-i[2])/2,s=[];for(let e=1,r=0;e<a-3;e+=r%3==2?11+9*sp(t+r):2.7+1.6*sp(t*7+r),r++){let i=.8+.25*sp(r*5+t);s.push({placed:{part:`person_home`,at:[...n],turn:[0,Math.sin(o),0,Math.cos(o)],size:[i,i,i],tile:[0,0],texels:0,hour:`both`},length:a,start:e})}return s}var em={transparent:!0,depthWrite:!1,side:2,blending:5,blendSrc:201,blendDst:205},tm=`
uniform float uReflect;
attribute vec4 aPos;
attribute vec2 aUv;
uniform vec3 uMin; uniform vec3 uStep; uniform vec2 uUvMin; uniform vec2 uUvStep;
varying vec3 vP;
varying vec3 vN;
varying vec3 vMirror;
varying vec2 vUv;
void main() {
  vec4 w = modelMatrix * vec4(uMin + aPos.xyz * uStep, 1.0);
  vMirror = w.xyz;
  vP = w.xyz;
  if (uReflect > 0.5) vP.y = -vP.y;
  vN = vec3(0.0, 0.0, 1.0);
  vUv = uUvMin + aUv * uUvStep;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`,nm=`
${A}
${T}
${cd}
${ld}
uniform float uPower;
void main() {
  if (uReflect > 0.5 && vP.y < 0.0) discard;
  // One rope of water where it leaves the edge; the air tears its sides, spreads it and wears it to mist on the way down.
  float across = vP.x - vP.z, down = 1.0 - vUv.y;
  // A narrow one, off a roof and not off the machine, is thinner, and its pattern is drawn to its own width.
  float wide = fwidth(across) / max(fwidth(vUv.x), 1e-6), slim = 1.0 - smoothstep(8.0, 30.0, wide);
  float torn = 0.085 * mix(1.0, clamp(26.0 / max(wide, 1.0), 1.0, 7.0), slim);
  vec2 u = vec2(across * torn, (vP.y + uTime * 24.0) * 0.024);
  u += (vec2(n3(vec3(u * 0.7, uTime * 0.2)), n3(vec3(u * 0.7 + 5.0, 2.0))) - 0.5) * vec2(2.2, 3.0);
  float n = n3(vec3(u, 1.0 + uTime * 0.1)) * 0.58 + m3(vec3(u * 2.4, 7.0)) * 0.28 + n3(vec3(u * 6.0, 3.0)) * 0.14;
  float aside = (abs(vUv.x - 0.5) * 2.0 + (n - 0.5) * 1.6 * slim) / mix(0.55, 1.0, sqrt(down));
  float body = smoothstep(-0.04, mix(0.12, 0.2, down), n - mix(0.47, 0.52, down) + 0.17 - 0.34 * aside * aside) * (1.0 - smoothstep(0.7, 1.0, aside));
  // Close by, the rope is seen to be many threads, and rain-dark between them.
  float close = 1.0 - smoothstep(0.03, 0.22, fwidth(across));
  float fly = (vP.y + uTime * 26.0) * 0.03;
  float thread = n3(vec3(across * 0.8 + n3(vec3(across * 0.2, fly * 0.4, 4.0)) * 1.6, fly, 2.0)) * 0.6 + m3(vec3(across * 3.1, fly * 2.2, 5.0)) * 0.4;
  body *= mix(1.0, rng(thread, mix(0.5, 0.44, down), 0.66) * 0.85, close);
  float a = body * mix(0.75, 0.32, down) * mix(1.0, 0.45, slim) * rng(vUv.y + (n - 0.5) * 0.12 * slim, 1.0, 0.97) * rng(vUv.y, 0.0, 0.2) * uPower;
  if (a < 0.004) discard;
  vec3 col = vec3(0.30, 0.29, 0.28) * 0.12 + 0.35 * lightOn(vP, vec3(0.0));
  gl_FragColor = vec4(airPath(col, vP) * a, a);
}
`;function rm(e,t,n){let r=new E({uniforms:{...e,...t,uMin:{value:n.place.min},uStep:{value:n.place.step},uUvMin:{value:n.place.uvMin},uUvStep:{value:n.place.uvStep}},vertexShader:tm,fragmentShader:nm,...em}),i=new q(n.geometry,r);return i.renderOrder=10,i}var im=`
uniform float uReflect;
uniform float uTime;
attribute vec3 iAt;
attribute vec3 iLook;     // width, height, kind: 0 steam, 1 spray, 2 torn off the swells
varying vec3 vP;
varying vec3 vN;
varying vec3 vMirror;
varying vec2 vUv;
varying float vKind;
varying float vNear;
void main() {
  vec3 to = iAt - cameraPosition;
  vec3 r = normalize(vec3(-to.z, 0.0, to.x));
  vec4 w = modelMatrix * vec4(iAt + r * position.x * iLook.x + vec3(0.0, position.y * iLook.y, 0.0), 1.0);
  vMirror = w.xyz;
  vP = w.xyz;
  if (uReflect > 0.5) vP.y = -vP.y;
  vN = r;
  vUv = position.xy * 2.0;
  vKind = iLook.z;
  vNear = smoothstep(30.0, 260.0, length(to));
  if (iLook.z > 1.5) {
    // Out at sea they blow along with the wind and come round again.
    float run = 24.0, way = 2400.0;
    float t = mod(uTime * run + iAt.x * 1.7, way) / way - 0.5;
    vec3 far = vec3(0.55, 0.0, 0.83) * t * 1100.0;
    w.xyz += far;
    vMirror = w.xyz;
    vP = w.xyz;
    vNear *= smoothstep(0.5, 0.36, abs(t));
  }
  gl_Position = projectionMatrix * viewMatrix * w;
}
`,am=`
${A}
${T}
${cd}
uniform float uPower;
varying float vKind;
varying float vNear;
void main() {
  if (uReflect > 0.5 && vP.y < 0.0) discard;
  if (vKind > 1.5) {
    vec2 q2 = vec2((vP.x - vP.z) * 0.0085 - uTime * 0.05, vP.y * 0.02);
    float n2 = n3(vec3(q2, vUv.x)) * 0.62 + m3(vec3(q2 * 2.4, 3.0)) * 0.38;
    float edge = rng(length(vUv), 1.0, 0.1);
    float a2 = rng(n2, 0.43, 0.62) * 0.8 * edge * vNear * mix(1.0, uPower, 0.7);
    if (a2 < 0.004) discard;
    vec3 c2 = vec3(0.05, 0.06, 0.07) + uAmb * 0.8;
    gl_FragColor = vec4(airPath(c2, vP) * a2, a2);
    return;
  }
  float k = vKind;
  vec3 q = vec3(vP.x - vP.z, vP.y, vP.z * 0.5) * mix(0.012, 0.02, k) - vec3(uTime * mix(0.01, 0.05, k), uTime * mix(0.03, -0.02, k), 0.0);
  float n = n3(q) * 0.62 + m3(q * 2.3) * 0.38;
  float a = mix(rng(n, 0.42, 0.66) * 0.7, rng(n, 0.36, 0.66) * uPower, k) * rng(length(vUv), 1.0, 0.1) * vNear;
  if (a < 0.004) discard;
  vec3 col = mix(vec3(0.34, 0.186, 0.10), vec3(0.17, 0.13, 0.11), k);
  gl_FragColor = vec4(airPath(col, vP) * a, a);
}
`,om={steam:0,spray:1,drift:2};function sm(e,t,n){let r=nu(new _(1,1),n.cards.length);r.setAttribute(`iAt`,new N(new Float32Array(n.cards.flatMap(([,e,t,n])=>[e,t,n])),3)),r.setAttribute(`iLook`,new N(new Float32Array(n.cards.flatMap(([e,,,,t,n])=>[t,n,om[e]??0])),3));let i=new q(r,new E({uniforms:{...e,...t},vertexShader:im,fragmentShader:am,...em}));return i.frustumCulled=!1,i.renderOrder=11,i}var cm=`
uniform float uReflect;
uniform vec3 uFrom;
uniform vec3 uAlong;
uniform float uLength;
uniform float uSpread;
varying vec3 vP;
varying vec3 vN;
varying vec3 vMirror;
varying vec2 vUv;
void main() {
  vec3 u = normalize(cross(uAlong, vec3(0.0, 1.0, 0.0)));
  vec3 v = cross(uAlong, u);
  vec3 ring = u * cos(position.y) + v * sin(position.y);
  vec4 w = modelMatrix * vec4(uFrom + uAlong * (4.0 + position.x * uLength) + ring * (37.0 + position.x * uLength * uSpread), 1.0);
  vMirror = w.xyz;
  vP = w.xyz;
  if (uReflect > 0.5) vP.y = -vP.y;
  vN = normalize(ring - uAlong * uSpread);
  vUv = position.xy;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`,lm=`
${A}
${T}
${cd}
uniform vec3 uBeam;
void main() {
  if (uReflect > 0.5 && vP.y < 0.0) discard;
  float f = abs(dot(normalize(vN), eyeTo()));
  float st = rng(n3(vec3(vUv.x * 20.0 - uTime * 0.25, vUv.y * 9.0, 0.0)), 0.3, 0.7, 0.6, 1.25);
  // An eye in the light itself sees the air round it, not a wall of it.
  float near = smoothstep(20.0, 420.0, distance(vP, cameraPosition));
  gl_FragColor = vec4(uBeam * near * pow(f, 1.6) * pow(max(1.0 - vUv.x, 0.0), 1.5) * st, 1.0);
}
`;function um(e,t,n){let r=[],i=[];for(let e=0;e<=14;e++)for(let t=0;t<=48;t++)r.push(e/14,t/48*Math.PI*2,0);for(let e=0;e<14;e++)for(let t=0;t<48;t++){let n=e*49+t;i.push(n,n+1,n+48+2,n,n+48+2,n+48+1)}let a=new D;a.setAttribute(`position`,new k(r,3)),a.setIndex(i);let o={uFrom:{value:new H},uAlong:{value:new H(1,0,0)},uLength:{value:1300},uSpread:{value:.25},uBeam:{value:n}},s=new q(a,new E({uniforms:{...e,...t,...o},vertexShader:cm,fragmentShader:lm,transparent:!0,depthWrite:!1,blending:2,side:2}));return s.frustumCulled=!1,s.renderOrder=12,{mesh:s,aim(e,t,n,r){o.uFrom.value.copy(e),o.uAlong.value.copy(t),o.uLength.value=n,o.uSpread.value=r}}}var dm=`
${A}
${T}
${cd}
${ld}
varying vec3 vAlbedo;
varying vec3 vGlow;
varying vec3 vOwn;
void main() {
  if (uReflect > 0.5 && vP.y < 0.0) discard;
  vec3 n = normalize(vN);
  vec3 v = -eyeTo();
  if (dot(n, v) < 0.0) n = -n;
  float patchy = rng(n3(vOwn * 0.9) * 0.6 + m3(vOwn * 3.1) * 0.4, 0.45, 0.58);
  float lap = smoothstep(0.03, 0.09, abs(fract(vOwn.x * 0.45) - 0.5));
  vec3 alb = mix(vAlbedo, vec3(0.13, 0.05, 0.022), patchy * 0.45) * mix(0.35, 1.0, lap);
  vec3 r = reflect(-v, n);
  float F = 0.05 + 0.65 * pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 5.0);
  vec3 col = alb * lightOn(vP, n) * 0.9 + F * panoAt(vec3(r.x, abs(r.y), r.z), 5.0) * step(0.0, r.y) * 0.6 + vGlow;
  gl_FragColor = vec4(airPath(col, vP), 1.0);
}
`,eh=`
uniform float uReflect;
uniform float uPumps;
attribute vec3 iFoot;
varying vec3 vP;
varying vec3 vN;
varying vec3 vMirror;
varying vec2 vUv;
void main() {
  vec4 w = modelMatrix * vec4(position + iFoot, 1.0);
  vMirror = w.xyz;
  vP = w.xyz;
  vN = normal;
  vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`,th=`
${A}
${T}
${cd}
${ld}
uniform float uPumps;
void main() {
  float t = vUv.x;
  float reach = rng(uPumps * 1.25 - t, 0.0, 0.12);
  float face = abs(dot(normalize(vN), eyeTo()));
  // Strands drawn out along its flight, which part as it falls and go to rags and spray.
  float fall = t * 11.0 - uTime * 0.85;
  float strand = n3(vec3(vUv.y * 24.0, fall * 0.5, 2.0)) * 0.6 + n3(vec3(vUv.y * 64.0, fall * 1.1, 5.0)) * 0.4;
  float rag = n3(vec3(vP.x * 0.035, vP.y * 0.035 + fall, vP.z * 0.035)) * 0.6 + m3(vec3(vUv.y * 16.0, fall * 1.7, t * 3.0)) * 0.4;
  float holds = mix(0.30, 0.60, smoothstep(0.05, 0.95, t));
  float a = rng(strand * 0.55 + rag * 0.45, holds - 0.05, holds + 0.17) * rng(face, 0.04, 0.75) * reach * mix(0.92, 0.5, t);
  if (a < 0.004) discard;
  // Glass where it is whole, white where it is broken, and lit through at its edge.
  float white = rng(strand, 0.42, 0.64);
  vec3 col = mix(vec3(0.10, 0.16, 0.23), vec3(0.62, 0.72, 0.86), white * (0.55 + 0.45 * t)) + (0.35 + 0.5 * (1.0 - face)) * uAmb;
  gl_FragColor = vec4(airPath(col, vP) * a, a);
}
`;function nh(e,t,n){let r=Array.from({length:26},(e,t)=>t/25).map(e=>new H(30*e,10+760*e*(1-e)-125*e*e,-(40+620*e))),i=new m(r),a=new G(i,48,1,14),o=a.getAttribute(`position`),s=a.getAttribute(`uv`),c=new H,l=new H;for(let e=0;e<o.count;e++){let t=s.getX(e);i.getPointAt(t,c),l.fromBufferAttribute(o,e).sub(c).multiplyScalar(5.5+24*t*t).add(c),o.setXYZ(e,l.x,l.y,l.z)}let u=nu(a,n.spouts.length);u.setAttribute(`iFoot`,new N(new Float32Array(n.spouts.flatMap((e,t)=>[-420+120*t,e,0])),3));let d=new q(u,new E({uniforms:{...e,...t},vertexShader:eh,fragmentShader:th,...em}));return d.frustumCulled=!1,d.renderOrder=12,d}var rh=`
uniform float uReflect;
uniform float uHeld;
attribute vec3 aAlbedo;
attribute vec4 aGlow;      // its light, and how much of that waits for a hand on it
varying vec3 vP;
varying vec3 vN;
varying vec3 vMirror;
varying vec2 vUv;
varying vec3 vAlbedo;
varying vec3 vGlow;
varying vec3 vOwn;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vN = mat3(modelMatrix) * normal;
  vAlbedo = aAlbedo;
  vGlow = aGlow.rgb * mix(1.0, 0.25 + 3.0 * uHeld, aGlow.w);
  vOwn = position;
  vUv = vec2(0.0);
  vMirror = w.xyz;
  vP = w.xyz;
  if (uReflect > 0.5) vP.y = -vP.y;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`,ih=[.05,.034,.026],ah=[.12,.05,.026],oh=[.16,.14,.12],sh=[0,0,0,0],ch=[6,2.2,.4,1],lh=[18,.6,.5,0];function uh(e,t,n=sh){let r=e.index?e.toNonIndexed():e,i=r.getAttribute(`position`).count;return r.setAttribute(`aAlbedo`,new k(Array.from({length:i},()=>t).flat(),3)),r.setAttribute(`aGlow`,new k(Array.from({length:i},()=>n).flat(),4)),r.deleteAttribute(`uv`),r}var dh=(e,t,n,r,i,a,o=ih,s=sh)=>uh(new f(e,t,n).translate(r,i,a),o,s),eg=(e,t,n)=>new E({uniforms:{...e,...t,uHeld:n},vertexShader:rh,fragmentShader:dm,side:2});function tg(e,t){let{tall:n,hinge:r}=Y,a={value:0},o=eg(e,t,a),s=[dh(26,5,16,0,1,0,ah),dh(20,3,11,0,4.5,0)];for(let e of[-1,1]){for(let t=0;t<5;t++)s.push(dh(4.6-t*.45,10,7.5-t*.8,e*(6.1-t*.35),8+t*8.4,-.12*t,t%2?ih:ah));s.push(dh(.5,34,.5,e*8.9,21,2.6,oh),dh(.7,.7,.7,e*4.8,48,0,ih,lh)),s.push(uh(new S(3.4,3.4,3,20).rotateZ(Math.PI/2).translate(e*4.6,r,0),oh))}for(let e=0;e<4;e++)s.push(uh(new rt(3.4-e*.7,.24,8,36).translate(0,7.2,-8.2-e*.12),ih,ch));s.push(uh(new P(.75,16,10).translate(0,7.2,-8.6),ih,ch));let c=new q(i(s),o),l=[dh(4.6,n,1.3,0,n/2,0,oh),dh(5.4,7,2.2,0,2.5,0,ah),dh(3.4,6,4.5,0,-4,0,ih)];for(let e=0;e<4;e++)l.push(dh(4.9,1,1.7,0,10+e*8,0,ih));for(let e of[-1,1])l.push(dh(.3,n-6,.5,e*2.45,n/2+3,0,ih,[5,1.9,.35,0]));let u=new q(i(l),o);u.position.y=r;let d=new lt;return d.add(c,u),d.position.set(Y.at.x,Y.at.y,Y.at.z),{object:d,blade:u,uHeld:a}}var ng=`
uniform float uCalm;
const vec2 COMES = vec2(0.26, -0.9656);          // the way the great train runs, in the design's plane
const float LONG = 330.0;
/** Turns of the great train that have passed a place: whole at each crest. */
float turns(vec2 q, float t) { return (sqrt(9.81 * 6.2832 / LONG) * t - 6.2832 / LONG * dot(COMES, q) - (n3(vec3(q * 0.0010, 2.0)) - 0.5) * 16.0) / 6.2832; }
/** Seven waves or so come big, then the sea draws breath. */
float bunch(vec2 q, float t) { return rng(n3(vec3((q - COMES * t * 11.0) * 0.0013, 5.0)), 0.36, 0.62, 0.35, 1.3); }
/** Height of the trains, metres. Crests are sharper than troughs. */
float surge(vec2 q, float t) {
  float a = max(0.5 + 0.5 * cos(6.2832 * turns(q, t)), 0.0);
  float bend = (n3(vec3(q * 0.0017, 9.0)) - 0.5) * 14.0;
  float b = max(0.5 + 0.5 * cos(0.0331 * dot(vec2(-0.17, -0.985), q) - 0.570 * t + bend), 0.0);
  float c = max(0.5 + 0.5 * cos(0.0571 * dot(vec2(0.58, -0.814), q) - 0.748 * t - bend * 1.3), 0.0);
  float high = (pow(a, 2.4) - 0.34) * 31.0 * bunch(q, t) + (pow(b, 1.8) - 0.4) * 11.0 + (pow(c, 1.5) - 0.42) * 4.5;
  return high * mix(1.0, 0.5, uCalm);
}
`,rg=`
uniform float uReflect;
uniform float uTime;
${cd}
${ng}
attribute vec4 iSeed;     // where along the machine, then three numbers of its own
attribute vec4 iMore;
varying vec3 vP;
varying vec3 vN;
varying vec3 vMirror;
varying vec2 vUv;
varying vec4 vLook;       // age 0..1, how thick, its own number, how small
varying vec2 vWide;       // metres across, and up
void main() {
  // The place on the seaward side of the back where this handful of water leaves the iron.
  float x = iSeed.x, up = mix(0.62, 1.25, iSeed.y);
  float crest = 470.0 + 135.0 * (1.0 - x * x / 640000.0);
  vec2 hull = vec2(20.0 + cos(up) * 332.0, 235.0 + pow(sin(up), 0.92) * (crest - 233.0));
  float period = sqrt(6.2832 * LONG / 9.81);
  float n = turns(vec2(x, 290.0), uTime);
  float wait = iMore.x * 2.2 + (up - 0.62) * 1.6;
  float t = fract(n) * period - wait;
  float hit = uTime - fract(n) * period;
  float force = bunch(vec2(x, 290.0), hit) * mix(1.0, 0.35, uCalm);
  vec3 own = hash3(vec3(iSeed.zw * 97.0, floor(n)));
  force *= mix(0.72, 1.1, own.z);
  bool fine = iMore.y > 0.65, spill = iMore.y < 0.35;
  const float DRAG = 0.30, FALL = 9.81 / DRAG;
  vec3 v = vec3((own.x - 0.5) * 22.0, mix(42.0, 118.0, own.y) * force, -mix(14.0, 34.0, iMore.z));   // along, up, out to sea
  float e = (1.0 - exp(-DRAG * max(t, 0.0))) / DRAG;
  // The storm carries it over the back; coming apart, it drops down the ribs into the city.
  float late = max(t - 5.0, 0.0);
  vec3 q = vec3(x + v.x * e + 7.0 * max(t, 0.0), hull.x + v.z * e - 26.0 * max(t, 0.0), hull.y + (v.y + FALL) * e - FALL * max(t, 0.0) - 2.6 * late * late);
  float life = mix(7.0, 13.5, iMore.w);
  float age = clamp(t / life, 0.0, 1.0);
  float vy = (v.y + FALL) * exp(-DRAG * max(t, 0.0)) - FALL - 5.2 * late;
  vec3 at = vec3(q.x, q.z, -q.y);
  vec3 to = at - cameraPosition;
  vec3 side = normalize(vec3(-to.z, 0.0, to.x) + 1e-4), fly = normalize(vec3(v.x * 0.3, vy, 34.0));
  // Drawn out along its flight as it leaves and as it falls, round while it hangs.
  float size = (fine ? mix(10.0, 62.0, sqrt(age)) : mix(26.0, 150.0, sqrt(age))) * mix(0.7, 1.2, own.x);
  vec3 tall = normalize(mix(vec3(0.0, 1.0, 0.0), fly - normalize(to) * dot(fly, normalize(to)) + vec3(0.0, 1e-3, 0.0), 0.8));
  float drawn = 1.0 + min(abs(vy) * 0.018, 1.3);
  if (spill) {
    // What came over the crest runs off it in curtains, between the ribs and down on the roofs.
    t -= 4.0;
    life = 8.0;
    age = clamp(t / life, 0.0, 1.0);
    float d = max(t, 0.0);
    at = vec3(x + 40.0 * (own.x - 0.5) + 5.0 * d, crest + 25.0 - 14.0 * d - 2.6 * d * d, mix(90.0, 240.0, iSeed.y) + 7.0 * d);
    size = mix(60.0, 110.0, own.y) * (0.75 + 0.9 * age);
    drawn = 1.25 + 0.5 * age;
    tall = vec3(0.0, 1.0, 0.0);
    to = at - cameraPosition;
    side = normalize(vec3(-to.z, 0.0, to.x) + 1e-4);
  }
  vec4 w = modelMatrix * vec4(at + side * position.x * size + tall * position.y * size * drawn, 1.0);
  vWide = size * vec2(1.0, drawn);
  vMirror = w.xyz;
  vP = w.xyz;
  vN = side;
  vUv = position.xy * 2.0;
  float near = smoothstep(12.0, 90.0, length(to));
  vLook = vec4(age, smoothstep(0.35, 0.75, force) * smoothstep(0.0, spill ? 0.2 : 0.03, age) * (1.0 - smoothstep(0.6, 1.0, age)) * near, own.y * 40.0 + iMore.x * 9.0, fine ? 1.0 : spill ? 2.0 : 0.0);
  gl_Position = t < 0.0 || vLook.y < 0.004 || uReflect > 0.5 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * w;
}
`,ig=`
${A}
${T}
${cd}
uniform vec3 uCity;
uniform float uSunk;
varying vec4 vLook;
varying vec2 vWide;
void main() {
  float r = length(vUv);
  if (r > 1.0) discard;
  float age = vLook.x;
  bool spill = vLook.w > 1.5;
  // A soft body in metres of its own, not strokes: folds the wind has rolled, drawn out a little the way it falls, and
  // the water inside it falling faster than the whole.
  vec2 u = vUv * vWide * vec2(0.5, 0.31) / (spill ? 30.0 : mix(34.0, 16.0, vLook.w));
  u.y += age * (spill ? 3.4 : 1.6);
  float own = vLook.z;
  u += (vec2(n3(vec3(u * 0.6, own)), n3(vec3(u * 0.6 + 4.0, own + 3.0))) - 0.5) * 3.4;
  float n = n3(vec3(u, own + age)) * 0.6 + m3(vec3(u * 2.3, own - age)) * 0.27 + n3(vec3(u * 5.7, own)) * 0.13;
  // Whole in its middle, eaten into bays and rags at its edge, and worn through everywhere as it thins to mist.
  float whole = (1.0 - r * r) * 0.42 - 0.24;
  float body = smoothstep(-0.05, mix(0.10, 0.22, age), n - mix(0.47, 0.545, age) + whole) * smoothstep(1.0, 0.62, r);
  float a = body * vLook.y * mix(0.72, 0.24, sqrt(age));
  if (a < 0.004) discard;
  // Beaten white: the grey sky on it from above, the city's lamps from below as it comes down.
  float under = clamp((620.0 - vP.y + uSunk) / 260.0, 0.0, 1.0) * smoothstep(-160.0, 120.0, vP.z);
  float thick = smoothstep(0.42, 0.62, n + whole * 0.4);
  vec3 grey = mix(vec3(dot(uAmb, vec3(0.3, 0.55, 0.15))), uAmb, 0.6) * 2.4 + 0.07;
  vec3 col = mix(vec3(0.36, 0.42, 0.46), vec3(0.66, 0.68, 0.70), thick * (1.0 - 0.5 * age)) * grey + uCity * 0.16 * under;
  // Lit by the rift in the cloud on its upper side.
  col *= 0.72 + 0.5 * clamp(vUv.y * 0.6 + 0.4 + (n - 0.5) * 2.0, 0.0, 1.0);
  gl_FragColor = vec4(airPath(col, vP) * a, a);
}
`,ag=30,og=56;function sg(e,t,n){let r=1680,i=nu(new _(1,1),r),a=77,o=()=>(a=a*48271%0x7fffffff)/0x7fffffff,s=Float32Array.from({length:r*4},(e,t)=>t%4?o():-790+1580*(Math.floor(t/4/og)+o())/ag);i.setAttribute(`iSeed`,new N(s,4)),i.setAttribute(`iMore`,new N(Float32Array.from({length:r*4},o),4));let c=new q(i,new E({uniforms:{...e,...t,uCalm:n},vertexShader:rg,fragmentShader:ig,...em}));return c.frustumCulled=!1,c.renderOrder=11,c}function cg(e){let t=new h(Uint16Array.from(co(e),v.toHalfFloat),e.n,e.n,O,x);return t.wrapS=t.wrapT=b,t.magFilter=L,t.minFilter=le,t.generateMipmaps=!0,t.needsUpdate=!0,t}var lg=`
uniform sampler2D uSwell0;
uniform sampler2D uSwell1;
uniform vec4 uRun0;      // turn (cos, sin), one over the length, metres run
uniform vec4 uRun1;
uniform vec2 uWay0;
uniform vec2 uWay1;
vec2 turnTo(vec2 p, vec4 r) { return vec2(p.x * r.x + p.y * r.y, -p.x * r.y + p.y * r.x); }
vec2 turnBack(vec2 p, vec4 r) { return vec2(p.x * r.x - p.y * r.y, p.x * r.y + p.y * r.x); }
vec2 uv0(vec2 q) { return (turnTo(q, uRun0) - uWay0 * uRun0.w) * uRun0.z; }
vec2 uv1(vec2 q) { return (turnTo(q, uRun1) - uWay1 * uRun1.w) * uRun1.z; }
/** Humps the wind drives before it, metres high. */
float heave(vec3 q) { return (n3(q * vec3(0.045, 0.045, 0.6)) - 0.5) * 34.0; }
vec3 drift(vec2 at) { return vec3(at - vec2(0.55, -0.83) * uTime * 7.0, uTime * 0.05); }
/** Metres out from the wall, or from the machine that stands in its breach. */
float offshore(vec2 q) {
  float t = smoothstep(720.0, 910.0, abs(q.x));
  float base = mix(-20.0, 120.0 - q.x * q.x / 26000.0, t);
  float d = q.y - base;
  return d < 2000.0 ? q.y - base * exp(-max(d, 0.0) / 700.0) : q.y;
}
float shoulder(vec2 q, float d) { return exp(-max(d, 0.0) / 170.0) * clamp((1250.0 - abs(q.x)) / 400.0, 0.0, 1.0); }
`,ug=`
uniform float uTime;
${cd}
${ng}
uniform float uLevel;
${lg}
attribute vec2 aRing;     // how far out, and which way: a fan of rings about the eye
varying vec3 vP;
varying vec3 vN;
varying vec3 vMirror;
varying vec2 vUv;
varying vec2 vAt;
varying float vZ;
varying float vOff;
varying float vNear;
void main() {
  float r = 3.0 * (exp(aRing.x * 10.3) - 1.0);
  vec2 q = vec2(cameraPosition.x, -cameraPosition.z) + r * vec2(cos(aRing.y), sin(aRing.y));
  float gap = r * 0.052 + 0.3;
  float d = offshore(q);
  vec4 a = textureLod(uSwell0, uv0(q), log2(max(gap * uRun0.z * 256.0, 1.0)));
  vec4 b = textureLod(uSwell1, uv1(q), log2(max(gap * uRun1.z * 256.0, 1.0)));
  vNear = shoulder(q, d);
  float pulse = 17.0 + 9.0 * sin(q.x * 0.011 + uTime * 0.23) + 6.0 * sin(q.x * 0.031 + 1.0 - uTime * 0.5);
  float roll = surge(q, uTime);
  // It piles up against the iron before it goes over.
  float hull = smoothstep(900.0, 700.0, abs(q.x)) * smoothstep(520.0, 290.0, q.y);
  float z = (a.x + b.x) * mix(0.55, 0.4, uCalm) + roll * (1.0 + 0.2 * hull) + hull * 7.0 + vNear * pulse * mix(1.0, 0.55, uCalm) + heave(drift(q)) * (1.0 - smoothstep(3.0, 14.0, gap));
  vec2 pull = (turnBack(a.yz, uRun0) + turnBack(b.yz, uRun1)) * clamp(d / 60.0, 0.0, 1.0);
  vec4 w = modelMatrix * vec4(q.x + pull.x, uLevel + z, -(q.y + pull.y), 1.0);
  vAt = q;
  vZ = (a.x + b.x) * 0.55 + roll;
  vOff = d;
  vMirror = w.xyz;
  vP = w.xyz;
  vN = vec3(0.0, 1.0, 0.0);
  vUv = vec2(0.0);
  gl_Position = projectionMatrix * viewMatrix * w;
}
`,dg=`
${A}
${T}
${cd}
${ng}
${lg}
varying vec2 vAt;
varying float vZ;
varying float vOff;
varying float vNear;
uniform float uPxPerRad;
/** Both squares of the swell, for a pixel that covers that many metres. */
vec4 swellAt(vec2 q, float px) { return textureLod(uSwell0, uv0(q), log2(max(px * uRun0.z * 256.0, 1.0))) + textureLod(uSwell1, uv1(q), log2(max(px * uRun1.z * 256.0, 1.0))); }
float heightAt(vec2 q, float px) { return swellAt(q, px).x * 0.55 + surge(q, uTime); }
/** Wrinkles the size of a boat and of a person, metres high. */
float chop(vec3 q) { return heave(q) + (n3(q * vec3(0.16, 0.16, 1.0)) - 0.5) * 5.0 + (n3(q * vec3(0.47, 0.47, 2.0)) - 0.5) * 1.5; }
void main() {
  if (vOff < 0.0) discard;
  vec3 v = -eyeTo();
  float px = distance(vP, cameraPosition) / uPxPerRad * inversesqrt(max(abs(v.y), 0.02));
  float e = max(3.0, px);
  float h0 = heightAt(vAt, px);
  vec2 g = vec2(heightAt(vAt + vec2(e, 0.0), px) - h0, heightAt(vAt + vec2(0.0, e), px) - h0) / e;
  vec3 q = drift(vAt);
  float near = 1.0 - smoothstep(0.8, 6.0, px);
  if (near > 0.0) {
    float c = chop(q);
    g += vec2(chop(q + vec3(0.8, 0.0, 0.0)) - c, chop(q + vec3(0.0, 0.8, 0.0)) - c) / 0.8 * 0.5 * near;
  }
  vec3 n = normalize(vec3(-g.x, 1.0, g.y));
  float crest = clamp((vZ + 9.0) / 34.0, 0.0, 1.0);
  // White where a wave folds over or meets the iron, and nowhere else: one soft lace, drawn out by the wind.
  float fold = swellAt(vAt, px).w;
  float white = min(fold, 1.0) * 0.5 + 0.42 * smoothstep(0.62, 1.0, crest) + 0.5 * vNear * crest + 0.6 * exp(-vOff / 14.0);
  vec2 w = vec2(dot(q.xy, vec2(0.55, -0.83)), dot(q.xy, vec2(0.83, 0.55)));
  float lace = n3(vec3(w * vec2(0.05, 0.11), q.z * 2.0)) * 0.55 + n3(vec3(w * vec2(0.17, 0.34), 5.0)) * 0.3 + mix(0.5, n3(vec3(w * vec2(0.6, 0.9), 9.0)), near) * 0.15;
  float f = smoothstep(0.0, 0.34, white - lace + 0.06);
  // Deep water is nearly black. Where a crest stands thin against the sky, light comes through it.
  float thin = crest * crest * (0.35 + 0.65 * smoothstep(0.05, 0.55, length(g)));
  vec3 up = uAmb * (0.55 + 0.45 * n.y);
  vec3 col = mix(vec3(0.004, 0.010, 0.016), vec3(0.018, 0.090, 0.105), thin) * (0.35 + up * 5.0);
  float F = 0.02 + 0.6 * pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 5.0);
  vec3 r = reflect(-v, n);
  r.y = abs(r.y);
  col += F * skyThrough(panoAt(r, 3.0 + 1.5 * smoothstep(1.0, 12.0, px)), vP, r);
  // The rift in the cloud lays a cold sheen down the faces turned to it.
  col += vec3(0.55, 0.74, 1.0) * 0.05 * pow(max(dot(n, normalize(vec3(-0.72, 0.62, -0.30))), 0.0), 8.0);
  col = mix(col, vec3(0.62, 0.68, 0.72) * (uAmb * 2.0 + 0.10) * (0.7 + 0.3 * lace), f * 0.85);
  gl_FragColor = vec4(airPath(col, vP), 1.0);
}
`;function e_(e,t){let[n,r]=ao,i=e=>({value:{x:Math.cos(e.turn),y:Math.sin(e.turn),z:1/e.length,w:0}}),a=e=>({value:new ot(Math.cos(oo-e.turn),Math.sin(oo-e.turn))}),o={uSwell0:{value:cg(n)},uSwell1:{value:cg(r)},uRun0:i(n),uRun1:i(r),uWay0:a(n),uWay1:a(r),uCalm:{value:0},uLevel:{value:480}},s=[],c=[];for(let e=0;e<=214;e++)for(let t=0;t<=288;t++)s.push(e/214,t/288*Math.PI*2);for(let e=0;e<214;e++)for(let t=0;t<288;t++){let n=e*289+t;c.push(n,n+288+1,n+288+2,n,n+288+2,n+1)}let l=new D;l.setAttribute(`aRing`,new k(s,2)),l.setAttribute(`position`,new k(new Float32Array(s.length/2*3),3)),l.setIndex(c);let u=new q(l,new E({uniforms:{...e,...t,...o},vertexShader:ug,fragmentShader:dg,side:2}));return u.material.userData.small=!0,u.frustumCulled=!1,{mesh:u,uCalm:o.uCalm,update(e,t,i){u.visible=t.y>200,o.uRun0.value.w=e*n.speed,o.uRun1.value.w=e*r.speed,o.uCalm.value=i}}}var t_=32;function n_(e,t){let n=new DataView(t);return Array.from({length:t.byteLength/t_},(t,r)=>{let i=r*t_,a=e=>[e(0),e(1),e(2)],o=n.getUint8(i+27);return{part:e[n.getUint8(i+26)],at:a(e=>n.getFloat32(i+e*4,!0)),turn:[...a(e=>n.getInt16(i+12+e*2,!0)/32767),n.getInt16(i+18,!0)/32767],size:a(e=>n.getUint16(i+20+e*2,!0)/8192),tile:[n.getUint16(i+28,!0),n.getUint16(i+30,!0)],texels:o>249?0:o,hour:o===251?`before`:o===252?`after`:`both`}})}var r_=`/cyberworlds/archive/`;function i_(){let e=[],t=[];for(let n=0;n<3;n++)e.push(n,0,0,n,1,0,n,1,1,n,0,1),t.push(...[0,1,2,0,2,3].map(e=>e+n*4));return{corner:new K(new Float32Array(e),3),index:new K(new Uint16Array(t),1)}}async function a_(e){let t=await fetch(e);if(!t.ok)throw Error(`${e}: ${t.status}`);let n=await t.arrayBuffer(),r=new Uint8Array(n,0,2);return r[0]!==31||r[1]!==139?n:new Response(new Blob([n]).stream().pipeThrough(new DecompressionStream(`gzip`))).arrayBuffer()}var o_=e=>new ae().loadAsync(r_+e).then(e=>(e.flipY=!1,e.wrapS=e.wrapT=w,e.minFilter=e.magFilter=L,e.generateMipmaps=!1,e.needsUpdate=!0,e)),s_=e=>new et(new H(...e.at),e.r);async function c_(){let[e,t,n,r,i,a,o]=await Promise.all([fetch(`${r_}world.json`).then(e=>e.json()),a_(`${r_}world.bin.gz`),fetch(`${r_}kit.json`).then(e=>e.json()),a_(`${r_}kit.bin.gz`),a_(`${r_}places.bin.gz`),o_(`light-before.webp`),o_(`light-after.webp`)]),s=new DataView(t),{corner:c,index:l}=i_(),u=e.chunks.map(e=>{let t=new Float32Array(e.count*3),n=new Float32Array(e.count*4),r=new Uint16Array(e.count*2),i=new Uint8Array(e.count*4);for(let a=0,o=e.first*28;a<e.count;a++,o+=28){for(let e=0;e<3;e++)t[a*3+e]=s.getFloat32(o+e*4,!0),n[a*4+e]=s.getUint16(o+12+e*2,!0);n[a*4+3]=s.getInt16(o+18,!0),r[a*2]=s.getUint16(o+20,!0),r[a*2+1]=s.getUint16(o+22,!0);for(let e=0;e<4;e++)i[a*4+e]=s.getUint8(o+24+e)}let a=new ee;return a.setAttribute(`aCorner`,c),a.setAttribute(`position`,c),a.setIndex(l),a.setAttribute(`iAt`,new N(t,3)),a.setAttribute(`iSize`,new N(n,4)),a.setAttribute(`iTile`,new N(r,2)),a.setAttribute(`iKind`,new N(i,4)),a.instanceCount=e.count,a.boundingSphere=s_(e),{...e,geometry:a}}),d=e.boxes*28,f=e.meshes.map(e=>{let n=new Uint16Array(e.verts*4),r=new Int8Array(e.verts*4),i=new Uint16Array(e.verts*2),a=new Uint16Array(e.verts*2);for(let t=0;t<e.verts;t++,d+=20){for(let e=0;e<3;e++)n[t*4+e]=s.getUint16(d+e*2,!0),r[t*4+e]=s.getInt8(d+8+e);n[t*4+3]=s.getUint8(d+6);for(let e=0;e<2;e++)i[t*2+e]=s.getUint16(d+12+e*2,!0),a[t*2+e]=s.getUint16(d+16+e*2,!0)}let o=new Uint32Array(t.slice(d,d+e.tris*12));d+=e.tris*12;let c=new D;return c.setAttribute(`aPos`,new K(n,4)),c.setAttribute(`position`,c.getAttribute(`aPos`)),c.setAttribute(`aNormal`,new K(r,4,!0)),c.setAttribute(`aUv`,new K(i,2)),c.setAttribute(`aLight`,new K(a,2)),c.setIndex(new K(o,1)),c.boundingSphere=s_(e),{...e,geometry:c,place:{min:e.min,step:e.step,uvMin:e.uvMin,uvStep:e.uvStep}}}),p=e.lamps.map(({group:e,count:n})=>{let r=new Float32Array(t.slice(d,d+n*32));return d+=n*32,{group:e,rows:r}}),m=f.find(e=>e.group===`arm`);if(m&&(m.geometry.setAttribute(`aThen`,new K(new Float32Array(t.slice(d,d+m.verts*12)),3)),d+=m.verts*12,m.geometry.setAttribute(`aThenNormal`,new K(new Int8Array(t.slice(d,d+m.verts*4)),4,!0)),d+=m.verts*4),d!==t.byteLength)throw Error(`world.bin does not match world.json: read ${d} of ${t.byteLength} bytes`);return{info:e,bin:t,kit:{info:n,bin:r,places:n_(e.places,i)},boxes:u,meshes:f,lamps:p,light:{before:a,after:o}}}var l_={pump:0,wheel:0,gaze:0,blade:0,held:0,rings:[]},u_=900,d_=2350,e1=(e,t,n)=>{let r=Math.min(1,Math.max(0,(n-e)/(t-e)));return r*r*(3-2*r)},t1=e=>({low:e.haze.glow??[0,0,0],high:e.veil?.glow??[0,0,0],k0:e.haze.extinction[0],k1:e.veil?.extinction[0]??0,height:e.haze.height,ambient:e.ambient}),Z=(e,t,n)=>e+(t-e)*n;function n1({box:e},t){let n=Math.max(e.min[0]-t.x,t.x-e.max[0],0),r=Math.max(e.min[1]-t.y,t.y-e.max[1],0),i=Math.max(e.min[2]-t.z,t.z-e.max[2],0);return 1-e1(0,1,Math.hypot(n,r,i)/e.soft)}var Q=t1(dn),r1=r(dn,`after`,null),$=t1(r1),i1=[{x:420,z:-240,y:640,round:260,speed:17,span:5,count:9},{x:-500,z:260,y:560,round:330,speed:18,span:5,count:9},{x:420,z:-760,y:900,round:260,speed:18,span:7,count:17,woken:!0},{x:60,z:-420,y:760,round:330,speed:17,span:6,count:19,woken:!0},{x:900,z:-1500,y:1e3,round:620,speed:21,span:9,count:23,woken:!0},{x:-240,z:700,y:640,round:420,speed:19,span:7,count:21,woken:!0}],a1=[1,1,1],o1=class e{group;voyager;info;files;air;own;parts;beam;sea;kit;gulls;scenery;lift=0;city=0;tmpFrom=new H;tmpAlong=new H;tmpTo=new H;tmpOwn=new H;constructor(e,t,n,r,i,a,o,s,c,l,u,d){this.group=e,this.voyager=n,this.info=r,this.files=i,this.air=a,this.own=o,this.parts=s,this.beam=c,this.sea=l,this.kit=u,this.gulls=d,this.scenery={group:e,shell:t,bounds:new et(new H(0,400,0),7e3),basin:[0,1e9,0,26],mirrorBelow:440,mirrors:e=>{u.mirrored(e),n.mirrored(e)},rough:!0}}static async load(t,n){let[r,i]=await Promise.all([c_(),a.load(t)]),s={uLive:{value:1},uFront:{value:0},uAfter:{value:0},uPower:{value:1},uPumps:{value:0},uSwing:{value:0},uLift:{value:0},uSunk:{value:0},uWheels:{value:new B},uGuest:{value:new H},uDraw:{value:new B(ia.at.x,ia.at.z,ia.draws,0)},uRing:{value:[new B,new B]},uRung:{value:new ot},uCity:{value:new nt(.5,.21,.07)},uCloud:{value:od()}},c=new lt,l=[],u=[],d=[],f=[],p=(e,t)=>{c.add(e),t.group.startsWith(`near:`)&&u.push({object:e,at:new H(...t.at),r:t.r}),t.group===`after`&&d.push(e),t.group.startsWith(`veil:`)&&f.push(e)},m=[...r.info.matter,...id.filter(e=>!r.info.matter.includes(e))],h=rf(t,s,m,r.info.atlas,r.light,n);for(let e of r.boxes){let t=new q(e.geometry,e.group===`lift`?h.lifts:h.boxes);e.group===`lift`&&(t.frustumCulled=!1),e.group.startsWith(`near:`)||l.push(t),p(t,e)}for(let e of r.meshes){let n=e.group.startsWith(`veil:`)?rm(t,s,e):new q(e.geometry,h.mesh(e.place,e.group===`arm`?`SWINGS`:e.group===`near:pumps`?`WHEELS`:void 0));e.group===`arm`&&(n.frustumCulled=!1),p(n,e)}for(let e of r.lamps){let n=ru(t,s,e);c.add(n),e.group===`after`&&d.push(n)}let g=su(r.info),_={uNearAt:{value:[]},uNearHue:{value:[]}},v=new lp(r.kit,r.info,g,m,(e,t)=>h.kit(e,t,_,{double:!e.name.startsWith(`block`),lives:/^(person|craft|boat)/.test(e.name)}),t.uPxPerRad);_.uNearAt.value=v.lampAt,_.uNearHue.value=v.lampHue;let y=ul(t);c.add(v.object,cu(t,g),y.group,sm(t,s,{...r.info,cards:[...r.info.cards,...y.vents]}));let b=nh(t,s,r.info),x=um(t,s,new H(.5,.36,.19)),S=e_(t,s),C=tg(t,s),w=te({...t,...s},i1,`bird`,`${A}${T}uniform vec3 uCity;`,`airPath(vec3(0.5, 0.47, 0.45) * (uAmb * (0.8 + 0.5 * n.y) + uCity * 0.12), vP)`);c.add(w.mesh,C.object,b,x.mesh,S.mesh,sg(t,s,S.uCalm));let E=o(t);return l.push(x.mesh,S.mesh,E),c.add(i.object,E),new e(c,l,i,r.info,{info:r.info,bin:r.bin,kit:r.kit.info,places:r.kit.places},t,s,{near:u,after:d,before:f,spouts:b,breaker:C},x,S,v,w)}light(e){this.voyager.light(e.renderer,e.scene)}update(e,t){let n=t.position,{own:r,parts:i,info:a}=this,{time:o,after:s,voyager:c}=e,l=e1(0,.35,s),u=e1(.25,.6,s),d=e1(.4,.8,s),f=e1(.62,1,s);this.lift=26*u,this.city=d,this.group.position.y=this.lift,r.uLift.value=this.lift,r.uSunk.value=this.lift,r.uFront.value=l*d_,r.uAfter.value=d,r.uLive.value=1+1.3*d,r.uPower.value=1-u,r.uPumps.value=u,r.uSwing.value=f,r.uCity.value.setRGB(.5,.21,.07).multiplyScalar(1+.8*d);for(let e of i.after)e.visible=u>0;for(let e of i.before)e.visible=u<1;i.spouts.visible=u>0;let{at:p,to:m,after:h}=a.lamp,g=Math.hypot(p[0]-h.at[0],p[1]-h.at[1],p[2]-h.at[2])*Math.sin(Math.PI*f),_=this.tmpFrom.set(Z(p[0],h.at[0],f)+sd[0]*g,Z(p[1],h.at[1],f)+sd[1]*g,Z(p[2],h.at[2],f)+sd[2]*g),v=this.tmpAlong.set(Z(m[0],h.to[0],f),Z(m[1],h.to[1],f),Z(m[2],h.to[2],f)).normalize(),{pump:y,wheel:b,gaze:x,blade:S,held:C,rings:w}=e.organs??l_;if(x>.001){let e=this.tmpTo.set(c.x-_.x,c.y-_.y,c.z-_.z),t=e.length();t>0&&e.divideScalar(t),v.lerp(e,x*x*(3-2*x)).normalize(),this.beam.aim(_,v,Z(1300,Math.max(t*1.5,1300),x),Z(.25,.07,x))}else this.beam.aim(_,v,Z(1300,5200,f),Z(.25,.06,f));r.uWheels.value.set(b,b*u,b*1.1*u,b*.94*u),r.uDraw.value.w=.93*y*(1-u);for(let e=0;e<r.uRing.value.length;e++){let t=w[e];r.uRing.value[e].set(t?.x??0,t?.y??0,t?.z??0,t?.reach??0)}r.uRung.value.set(w[0]?.gain??0,w[1]?.gain??0),i.breaker.blade.rotation.x=S,i.breaker.uHeld.value=C;let T=this.tmpOwn.set(n.x,n.y-this.lift,n.z),E=Z(Q.low[0],$.low[0],d),ee=Z(Q.low[1],$.low[1],d),D=Z(Q.low[2],$.low[2],d),O=Z(Q.high[0],$.high[0],d),k=Z(Q.high[1],$.high[1],d),A=Z(Q.high[2],$.high[2],d),te=Z(Q.k0,$.k0,d),ne=Z(Q.k1,$.k1,d),j=Z(Q.height,$.height,d),M=Z(Q.ambient[0],$.ambient[0],d),N=Z(Q.ambient[1],$.ambient[1],d),re=Z(Q.ambient[2],$.ambient[2],d),P=0,F=0,ie=0,ae=0;for(let e=0;e<er.length;e++){let t=er[e],n=n1(t,T)*(1-.6*d);n<=0||(t.low&&(E=Z(E,t.low[0],n),ee=Z(ee,t.low[1],n),D=Z(D,t.low[2],n)),t.high&&(O=Z(O,t.high[0],n),k=Z(k,t.high[1],n),A=Z(A,t.high[2],n)),te=Z(te,t.k0,n),ne=Z(ne,t.k1,n),j=Z(j,t.height,n),P=t.shelter[0],F=t.shelter[1],ie=t.shelter[2],ae=Z(ae,t.shelter[3],n))}let I=this.air;I.uB0.value.setScalar(te),I.uB1.value.setScalar(ne),I.uH0.value=j,I.uGlow0.value.setRGB(E,ee,D),I.uGlow1.value.setRGB(O,k,A),I.uAmb.value.setRGB(M,N,re);let L=d<.5?dn.haze.cast:r1.haze.cast,oe=Math.abs(2*d-1);I.uCast.value.set(L.way[0],L.way[1],L.way[2],L.close),I.uToward.value.setRGB(Z(a1[0],L.toward[0],oe),Z(a1[1],L.toward[1],oe),Z(a1[2],L.toward[2],oe)),I.uAway.value.setRGB(Z(a1[0],L.away[0],oe),Z(a1[1],L.away[1],oe),Z(a1[2],L.away[2],oe)),I.uShelter.value.set(P,F,ie,ae);let se=this.voyager.object;se.position.set(c.x,c.y,c.z),se.rotation.set(c.pitch,c.heading,c.bank,`YXZ`),this.voyager.apply(c.pose);for(let e of i.near)e.object.visible=e.at.distanceTo(T)-e.r<u_;return this.gulls.wake(d),this.sea.update(o,T,d),r.uGuest.value.copy(se.position).setY(se.position.y+this.lift),this.kit.update(t,T,o,s),!1}},s1=25,c1=class{was;owed=V();step(e,t,{at:n,vel:r},i,a){let o=e.position;if(this.was&&!i&&!this.was.staged){let e=U(o,this.was.eye),t=U(e,U(n,this.was.at)),i=s1*a;ut(t)>i&&ut(e)>i+ut(r)*a&&(this.owed=U(this.owed,R(t,1-i*.2/ut(t))))}this.was={eye:o,at:{...n},staged:i},this.owed=R(this.owed,Math.exp(-3.5*a));let s=y(o,this.owed),c=t.nearest(s,1);if(c.t===1)e.position=s;else{let n=y(s,R(c.normal,1-c.t));t.nearest(n,.8).t>=.8&&(e.position=n)}}},l1=r(dn,`after`,null),u1=1400,d1=Array.from({length:900},(e,t)=>{let n=2600*(2*re(t,61)-1)*re(t,65);return[n,550+60*re(t,62),cr(n)-240-500*re(t,63),6+7*re(t,64),0,Math.abs(n)]}),e0=async(e,i,a)=>{let o=new t(e,{...n[i],shaftSteps:0,volume:.02,shadowMap:16,turns:!0,reflection:.35}),s=await o1.load(o.shared,i===`medium`),c=function(e){let t=sa(e);return ce(t,al(t))}(s.files),l=a?ll(c,a):ol(c);return tn(c,l,W,I),o.setWorld(r(dn,`storm`,null),s.scenery),new t0(c,l,o,s)},t0=class{world;state;pipeline;stage;sights=[{x:1167,y:850,z:622},{x:0,y:605,z:0}];pilot=on({x:0,y:0,z:0},9,`#70fff2`);steady=new c1;lifted;letGo;constructor(e,t,n,r){this.world=e,this.state=t,this.pipeline=n,this.stage=r,this.lifted=t.scene.risen,r.scenery.group.add(this.pilot.group),this.letGo=c(n,d1,{tint:`#ffc27a`,far:6500,sway:5,goes:{by:V(600,210,-3200),speed:14}})}get ready(){return this.pipeline.ready}get moved(){return this.state.scene.risen}stepped(e,t,n,r){return this.lifted!==this.moved&&(this.lifted=this.moved,this.steady=new c1),this.pipeline.lift=this.stage.lift-this.state.scene.risen,this.steady.step(e,this.world.frame,this.state.voyager,!!this.state.shot,r),e}organs(){let{scene:e,angles:t,ears:n,time:r}=this.state,{pump:i,wheel:a,gaze:o,rings:s,risen:c}=e;return{pump:i,wheel:a,gaze:o,blade:t.get(`blade`)??0,held:Math.min(1,(n.get(`breaker`)?.held??0)/8),rings:s.map(e=>({...e.at,y:e.at.y-c,reach:(r-e.born)*u1,gain:r<e.born?0:e.gain*Math.exp((e.born-r)/1.4)}))}}draw({camera:t,eye:n,pose:r,dt:i}){let{stage:a,pipeline:o}=this,{voyager:c,scene:l}=this.state,{at:u,lie:d}=c;o.lift=a.lift-l.risen,e(t,n,o.lift),a.update({time:l.clock,after:l.after,organs:this.organs(),voyager:{x:u.x,y:u.y-l.risen,z:u.z,...s(d),pose:r}},t),o.lift=a.lift-l.risen,e(t,n,o.lift);let f=this.state.goal,{group:p}=this.pilot;if(p.visible=!!f,f){let{x:e,y:n,z:r}=f.at;p.position.set(e,n-l.risen,r),p.quaternion.copy(t.quaternion),p.scale.setScalar((1+Math.min(2,t.position.distanceTo(p.position)/870))*Math.max(.001,an(t.position,p.position,9))),this.pilot.update(l.clock,0,!0)}this.letGo([10400*Math.max(0,l.after-.68)]),o.turn(l1.sky,a.city,1-.7*a.city),a.light(o),o.render(t,l.clock,i,{x:u.x,z:u.z,heading:Math.atan2(d.fwd.z,d.fwd.x),onWater:c.body.touching===`water`,halfLength:2.5})}save(e){return sl(this.state,e)}};export{t0 as Archive,e0 as open};