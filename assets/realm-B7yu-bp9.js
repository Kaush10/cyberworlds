import{E as e,T as t,_ as n,a as r,c as i,m as a,o,r as s,s as c,t as l,v as u,x as d,y as f}from"./model-wjnECemP.js";import{$ as p,An as m,Cn as h,Dt as g,E as _,Et as v,Ft as y,Ht as b,It as x,K as S,Kn as C,Kt as w,Mt as T,O as ee,Ot as E,Q as D,Rt as te,S as ne,T as re,X as O,Xn as ie,Xt as ae,Y as oe,Zt as se,_t as ce,an as le,at as ue,b as de,dr as et,dt as k,en as A,er as j,et as tt,fr as nt,ft as M,gr as N,hn as rt,hr as P,ht as F,it as I,jt as it,k as at,kt as ot,lt as st,mn as ct,mr as lt,nn as ut,nt as L,or as dt,pt as R,q as z,qn as en,qt as tn,rn as nn,rt as rn,sr as an,tn as on,tt as sn,ur as cn,wn as B,x as ln,zn as un,zt as dn}from"./index-Dg8G6S9x.js";import{t as er}from"./relays-CjKmRtS4.js";import{n as tr,t as nr}from"./shot-C_nzlFr7.js";var rr=Math.PI/180,ir=[{kind:`rain`,density:.34,speed:12,wind:[3.4,-.8],streak:.022,size:.006,box:[16,11,16],behind:.7},{kind:`rain`,density:.2,speed:15,wind:[2,-.4],streak:.035,size:.0042,box:[44,34,44],behind:1},{kind:`rain`,density:.045,speed:17,wind:[2.2,-.5],streak:.06,size:.008,box:[110,60,110],behind:1}],ar=e=>((.5-215/360+e/360)%1+1)%1,or={name:`The Rust-Tide Archive`,hour:`storm`,sun:{azimuth:-140*rr,elevation:38*rr,color:[.05,.07,.11],size:.1,disc:0,hidden:!0},ambient:[.1,.14,.23],ground:[.06,.03,.014],haze:{extinction:[1/2600,1/2600,1/2600],height:150,albedo:[0,0,0],g:0,glow:[.075,.032,.013]},veil:{extinction:[1/6500,1/6500,1/6500],glow:[.024,.042,.066],rim:.16},sky:{file:`sky/w4-storm.jpg`,sunU:ar(-140),below:2,gain:.215},water:{absorb:[.9,.7,.75],scatter:[.0015,.0022,.0022],ripple:.012,wind:.8,gust:90,film:.26,swell:{amplitude:.035,length:30,heading:1.4},rain:.2},bake:.68,weather:{falls:ir,plumes:[]},hours:{after:{sky:{file:`sky/w4-after.jpg`,sunU:ar(-140),below:2,gain:.25},ambient:[.18,.28,.48],haze:{extinction:[1/3e3,1/3e3,1/3e3],glow:[.17,.088,.04]},veil:{extinction:[1/15e3,1/15e3,1/15e3],glow:[.05,.076,.104],rim:.16},weather:{falls:ir.map(e=>({...e,density:e.density*.3})),plumes:[]}}},grade:{exposure:1.34,contrast:.13,saturation:1.04,shadows:[.84,.98,1.1],highlights:[1.09,1,.9],bloom:.06,vignette:.12,film:1.23}},sr=[{box:{min:[-60,-10,2440],max:[70,330,3420],soft:90},low:[.075,.11,.115],high:[.15,.29,.32],k0:1/1700,k1:1/2300,height:260,shelter:[.028,.022,.015,.95]},{box:{min:[900,-10,372],max:[2300,70,472],soft:60},low:[.05,.032,.02],high:[.05,.085,.1],k0:1/1700,k1:2e-4,height:260,shelter:[.05,.03,.014,.9]},{box:{min:[-9e3,440,-9e3],max:[9e3,3e3,-520],soft:420},high:[.044,.048,.06],k0:1/2300,k1:1/7e3,height:150,shelter:[0,0,0,0]}],cr={from:1400,to:3420},lr=cr.to-cr.from,ur=[18,30],dr=e=>e.map(([e,,t,n,r])=>{let i=Math.sin(n)>0?-1:1,a=Math.abs(e)>23;return{x:i*ur[+!!a],z:t,speed:i*(a?3.6:2.6),yaw:n,length:r}});function ei(e,t){let n=((e.z+e.speed*t-cr.from)%lr+lr)%lr+cr.from,r=e=>(e=>e*e*(3-2*e))(Math.min(1,Math.max(0,e/12)));return{z:n,y:Math.sin(t*.6+e.z)*.07,yaw:e.yaw+Math.sin(t*.07+e.x)*.05,grown:r(n-cr.from)*r(cr.to-n)}}var ti=13e3,ni=e=>e*e/(2*ti),ri=(e,t)=>ni(e)-134-36*Math.max(0,1180-t)/880,V={y:235,z:-20},ii=e=>470+135*(1-(e/800)**2);function H(e,t,n=0){let r=Math.min(1,Math.max(0,(Math.abs(e)-560)/330)),i=(Math.cos(t)<0?470:330)*Math.sqrt(1-.72*r*r);return F(e,V.y+Math.max(Math.sin(t),0)**.92*(ii(e)-V.y+n),V.z-Math.cos(t)*(i+n))}var ai={x:3900,north:-1200,south:4900},oi=2.4,si=1.2,ci=220;function li({info:e,bin:t,kit:n,places:r}){let i={city:[],feet:[],arm:[],armAfter:[]},a=new DataView(t),o=(e,t)=>Math.abs(e)<ai.x&&t>ai.north&&t<ai.south;for(let t of e.chunks){let n=ea(t.group);if(n)for(let r=0,s=t.first*28;r<t.count;r++,s+=28){let t=a.getFloat32(s,!0),r=a.getFloat32(s+4,!0),c=a.getFloat32(s+8,!0);if(!o(t,c))continue;let[l,u,d]=[12,14,16].map(e=>a.getUint16(s+e,!0)*.02),[,f,p]=[l,d,u].sort((e,t)=>e-t);if(f<oi||p<2*oi)continue;let m=a.getInt16(s+18,!0)*Math.PI/32767,h=e.matter[a.getUint8(s+26)],g={at:F(t,r+d/2,c),size:F(l,d,u),is:h};Math.abs(m)>.001&&(g.rot=F(0,m,0)),i[n].push(...di(g)),n===`arm`&&i.armAfter.push(g)}}let s=e.boxes*28,c=[];for(let t of e.meshes){let e=s,n=s+t.verts*20;s=n+t.tris*12;let r=ea(t.group);if(!r)continue;let i=Array.from({length:t.verts},(n,r)=>{let i=e+r*20;return F(t.min[0]+a.getUint16(i,!0)*t.step[0],t.min[1]+a.getUint16(i+2,!0)*t.step[1],t.min[2]+a.getUint16(i+4,!0)*t.step[2])});c.push({group:r,at:i,index:n,tris:t.tris,matter:e})}for(let t of e.lamps)s+=t.count*32;let l=e.meshes.find(e=>e.group===`arm`),u=c.find(e=>e.group===`arm`);l&&u&&c.push({...u,group:`armAfter`,at:u.at.map((e,t)=>F(...[0,4,8].map(e=>a.getFloat32(s+t*12+e,!0))))});for(let t of c){let n=(e,n)=>a.getUint32(t.index+e*12+n*4,!0);for(let r=0;r<t.tris;r++){let[s,c,l]=[n(r,0),n(r,1),n(r,2)];if(r+1>=t.tris||n(r+1,0)!==s||n(r+1,1)!==l)continue;let u=n(++r,2),d=t.at[s];if(!o(d.x,d.z))continue;let[f,p,m]=[t.at[c],t.at[l],t.at[u]];if(L(R(p,m))<.05)continue;let h=ta(d,f,p,m,e.matter[a.getUint8(t.matter+s*20+6)]);h&&i[t.group].push(h)}}return i.city=i.city.concat(ra(),ui(n,r)),i}function ui(e,t){let n=new Map(e.parts.map(e=>[e.name,e.solids??[]]));return t.flatMap(({part:e,at:t,turn:[r,i,a,o],size:s})=>{if(Math.abs(t[0])>ai.x||t[2]<ai.north||t[2]>ai.south)return[];let c=F(0,2*Math.atan2(i,o),0);return(n.get(e)??[]).map(([n,l,u,d,f,p])=>({at:z(F(...t),st({x:r,y:i,z:a,w:o},F(n*s[0],l*s[1],u*s[2]))),size:F(d*s[0],f*s[1],p*s[2]),rot:c,is:e}))})}function di(e){let[t,n]=[Math.ceil(e.size.x/ci),Math.ceil(e.size.z/ci)];if(t===1&&n===1||e.rot)return[e];let r=F(e.size.x/t,e.size.y,e.size.z/n);return Array.from({length:t*n},(i,a)=>({...e,size:r,at:F(e.at.x+(a%t-(t-1)/2)*r.x,e.at.y,e.at.z+(Math.floor(a/t)-(n-1)/2)*r.z)}))}function ea(e){return e===`arm`?`arm`:e===`after`?`feet`:e===`city`||e===`cut`||e.startsWith(`near:`)?`city`:void 0}function ta(e,t,n,r,i){let a=I(R(F(t.x+n.x,t.y+n.y,t.z+n.z),F(e.x+r.x,e.y+r.y,e.z+r.z))),o=D(R(n,e),R(r,t));if(L(o)<1)return;let s=I(o),c=D(a,s),l=F((e.x+t.x+n.x+r.x)/4,(e.y+t.y+n.y+r.y)/4,(e.z+t.z+n.z+r.z)/4),u=i=>2*Math.max(...[e,t,n,r].map(e=>Math.abs((e.x-l.x)*i.x+(e.y-l.y)*i.y+(e.z-l.z)*i.z))),[d,f]=[u(a),u(c)];if(!(Math.min(d,f)<oi||Math.max(d,f)<2*oi||Math.max(d,f)>700)&&!(i===`dark`&&na(l))){if(Math.abs(o.z)>.9*L(o)&&Math.min(d,f)>30&&(i===`archive`||i===`empty`||i===`wall`)&&Math.abs(l.x)>780){let e=l.z-ri(l.x,l.y);if(e>8)return{at:F(l.x,l.y,l.z-e/2),size:Math.abs(a.y)>.5?F(f,d,e):F(d,f,e),rot:F(0,-Math.atan(l.x/ti),0),is:i}}return{at:l,size:F(d,si,f),rot:sn(a,s,c),is:i}}}function na(e){if(e.y<V.y||Math.abs(e.x)>900)return!1;let t=Math.atan2(e.y-V.y,-(e.z-V.z)),n=H(e.x,t,-60),r=Math.hypot(e.y-V.y,e.z-V.z);return Math.abs(r-Math.hypot(n.y-V.y,n.z-V.z))<45&&t<2.2}function ra(){let e=[];for(let t=-860;t<860;t+=86)for(let n=0;n<12;n++){let r=t+43,i=.62*Math.PI,[a,o]=[n/12*i,(n+1)/12*i],[s,c]=[H(r,a,6),H(r,o,6)],l=I(R(c,s)),u=F(1,0,0),d=D(l,u),f=F(r,(s.y+c.y)/2,(s.z+c.z)/2);e.push({at:R(f,k(d,30)),size:F(88,60,L(R(c,s))+14),rot:sn(u,d,l),is:`back`})}return e}var U=`city`,ia=26e-7,aa=`flood`,oa=[-490,-292,-94,104,302,500],sa={x:0,from:1090,to:3640,half:11},ca=3.1;function la(e,t=8){let n=[],r=t=>e[O(t,0,e.length-1)];for(let i=0;i<e.length-1;i++){let[e,a,o,s]=[r(i-1),r(i),r(i+1),r(i+2)],c=(e,t)=>Math.max(.001,Math.sqrt(p(e,t))),[l,u,d]=[c(e,a),c(a,o),c(o,s)],f=k(z(R(k(R(a,e),1/l),k(R(o,e),1/(l+u))),k(R(o,a),1/u)),u),m=k(z(R(k(R(o,a),1/u),k(R(s,a),1/(u+d))),k(R(s,o),1/d)),u),h=Math.max(1,Math.round(p(a,o)/t));for(let e=0;e<h;e++){let t=e/h,[r,i]=[t*t,t*t*t];n.push(z(z(k(a,2*i-3*r+1),k(f,i-2*r+t)),z(k(o,3*r-2*i),k(m,i-r))))}}return n.push(r(e.length-1)),ua(n)}function ua(e,t=.035,n=90){let r=[e[0]],i=0,a=0;for(let o=1;o<e.length-1;o++){let[s,c,l]=[e[o-1],e[o],e[o+1]];i+=Math.acos(O(tt(I(R(c,s)),I(R(l,c))),-1,1)),a+=p(s,c),i<t&&a<n||(r.push(c),i=a=0)}return r.push(e.at(-1)),r}function da(e,t,n=20){return e.map((r,i)=>{let a=e[Math.max(0,i-1)],o=e[Math.min(e.length-1,i+1)],s=I(R(o,a)),c=I(t(r,i)),l=I(R(c,k(s,tt(c,s)))),u=D(s,l),d=k(z(R(a,r),R(o,r)),1/Math.max(1,(p(a,r)+p(o,r))**2/4));return I(z(l,k(u,O(tt(d,u)*n,-.9,.9))))})}function eo(e){let t=new at({parts:[{id:U,solids:e}]});return t.refresh(t.poses(new Map,new Map),new Set),{over(e,n){let[r,i]=[H(e,n,90),H(e,n,0)],a=[-14,-11,-8,-5,-2,1,4,7,10,13].map(e=>t.ray(z(r,F(e)),z(i,F(e)))?.t??p(r,i));return 90*(1-Math.min(...a)/p(r,i))},down:(e,n,r)=>t.floor(F(e,r,n),0,r+50)?.point.y??0}}function to(e){let t={[-490]:-447,[-94]:sa.x,104:sa.x,302:267,500:497}[e];return t===void 0?void 0:[.18,.42,.68,.86,1].map((n,r)=>F(e+(t-e)*M(n*1.02),[97,53,19,4.8,1.5][r],850+235*n))}function no(e,t){let n=oa[e],r={from:.22,to:.88,n:165},i=Array.from({length:r.n+1},(e,t)=>(r.from+(r.to-r.from)*t/r.n)*Math.PI),a=i.map(e=>t.over(n,e)),o=a.map((e,t)=>Math.max(...a.slice(Math.max(0,t-11),t+12))),s=o.map((e,t)=>{let n=o.slice(Math.max(0,t-5),t+6);return n.reduce((e,t)=>e+t,0)/n.length}),c=i.map((e,t)=>H(n,e,Math.max(s[t],a[t])+ca)),l=e=>t.down(n,e,330)+ca*1.1,u=e=>F(n,152+80*Math.cos(e*Math.PI/180),735+80*Math.sin(e*Math.PI/180)),d=[F(n,358,461),F(n,326,480),F(n,301.5,511),F(n,284.5,550),F(n,l(600),600),F(n,l(600)-20,680),u(17.5),u(33),u(49),F(n,141,850)],f=to(n)??[F(n,108,886),F(n,90,930),F(n,88,985)],p=la([...c.slice(13).filter((e,t)=>t%8==0).map((e,t)=>z(e,F(0,Math.max(0,7-2.4*t)))),...d,...f]);if(e===5)for(let e of p)e.x-=9*M((e.z-60)/90)*M((330-e.z)/90);let m=p.findIndex(e=>e.z>870&&e.y<140);return{id:`rib-${e}`,part:U,points:p,width:20,up:da(p,e=>e.z<440?F(0,(e.y-V.y)*1.3+40,e.z-V.z):e.z<560?rn(F(0,.45,1),F(0,1,.3),M((e.z-440)/100)):F(0,1,.35)),sway:p.map((e,t)=>t<5?4+1.6*t:t>m?Math.max(3,11-(t-m)*1.2):11),sight:F(sa.x,200,2400)}}function ro(e,t,n){let r=ni(t),i=[[1060,37.5],[860,84],[480,172],[235,233]].map(([e,n])=>F(t,e,r+n+36)),a=la([F(t,1209.5,r-114),F(t,1213,r-92),F(t,1230,r-64),F(t,1252,r-32),F(t,1259,r+4),F(t,1246,r+37),F(t,1212,r+52),F(t,1170,r+54),...i,...n],10).reverse();return{id:e,part:U,points:a,width:18,stop:!0,up:da(a,e=>e.y>1215?F(0,1,O((e.z-r+40)/60,0,1.4)):e.y>1207?F(0,1,0):e.y>60?F(0,.24,1):F(0,1,.3)),sway:a.map(e=>e.y<60||e.y>1190?3:8),sight:F(0,300,700)}}var io={now:[F(610,594.5,150),F(770,930,330),F(1080,935,600),F(1140,868,632)],after:[F(610,594.5,150),F(520,880,-40),F(470,1e3,-330),F(452,960,-420)]};function ao(e,t,n,r){let[i,a,o,s]=n,c=(e,t,n,r)=>{let i=I(R(t,e)),a=I(R(F(0,1,0),k(i,i.y)));return{at:z(rn(e,t,n),k(a,r)),u:a}},l=(e,t,n,r)=>{let[i,a]=[c(e,t,1,0).u,c(t,n,0,0).u];return[.1,.5,.9].map(e=>(e=>({at:z(t,k(e,r)),u:e}))(I(rn(i,a,e))))},u=[c(i,a,.2,38),c(i,a,.55,38),...l(i,a,o,43),c(a,o,.5,34),...l(a,o,s,33),c(o,s,.42,30)],d=la([...r,...u.map(e=>e.at)]),f=e=>u.reduce((t,n)=>p(n.at,e)<p(t.at,e)?n:t).u;return{id:e,part:t,points:d,width:18,stop:!0,up:da(d,(e,t)=>t<8?F(0,1,0):f(e),14),sway:d.map((e,t)=>O(t*.8,1,8)),sight:F(0,200,900)}}function oo(){let e=[];for(let t=-2620;t<=-936;t+=8)e.push(F(t,529.1,ni(t)+182.5+14*Math.cos(2*Math.PI*(t+960)/240)));let t=ua(e);return{id:`ledge`,part:U,points:t,width:14,faces:da(t,()=>F(0,1,0),40)}}function so(e,t,n){let r=t.filter(e=>e[2]<3600),i=r.map(e=>Math.max(e[1]+10,n.down(e[0],e[2],e[1]+45)+13)),a=r.map((e,t)=>F(e[0],Math.max(...i.slice(Math.max(0,t-2),t+3)),e[2]));for(let e=0;e<10;e++)a=a.map((e,t)=>t===0||t===a.length-1?e:k(z(z(a[t-1],a[t+1]),k(e,2)),.25));return{id:e,part:U,points:la(a,14),width:16}}function co(e){return sa.x+-8*Math.exp(-(((e-2010)/90)**2))}function lo(){let e=[];for(let t=sa.from;t<=sa.to;t+=6)e.push(F(co(t),1.6,t));return{id:`chain`,part:aa,points:ua(e),width:12}}function uo(){return{id:`feed`,part:aa,points:ua(la([[26,1392],[19,1250],[18,857],[21,833],[51,745],[63,734],[75,732],[318,718],[455,712],[467,710],[480,697],[511,575],[523,562],[837,485],[1030,440]].map(([e,t])=>F(e,1.6,t)))),width:12,stop:!0}}var es=`red-sea`;function ts(){let e=(e,t,n)=>({at:F((e+t)/2,-20,(n-3400)/2),size:F(Math.abs(t-e),40,n+3400),is:`sea`}),t=[e(-880,880,-170)];for(let n=880;n<3900;n+=604)for(let r of[-1,1])t.push(e(r*n,r*(n+604),ni(n+604)-110));return t}var W={at:F(30,618,30),tall:40,hinge:9},ns={at:F(1104,15,445),radius:21,draws:520},rs=[{id:`wall`,text:`A wall seven kilometres long, and a machine lying in the hole in it.`},{id:`cells`,text:`Every light on the wall is one life, kept.`},{id:`pump`,text:`The pump turns. The living go dim. The dead stay lit.`},{id:`lamp`,text:`It looked at me. Then back at the wall.`},{id:`after`,text:`Nine hundred years it watched the wall. Now it watches the sea.`},{id:`cross`,text:`Hold a call at the breaker. The lamp will carry you out.`},{id:`chose`,text:`Recorded: they chose to remember. It cost them the present.`}];function is(e){let{info:t}=e,n=li(e),r=eo(n.city),i=e=>ni(e),a=dr(t.boats),o=[{id:U,pivot:{at:F(0,0,-1e7),axis:F(-1,0,0)},angle:0,solids:n.city},{id:aa,solids:[]},{id:`feet`,parent:U,solids:n.feet},{id:`arm`,parent:U,solids:n.arm},{id:`arm-after`,parent:U,solids:n.armAfter},{id:`breaker`,parent:U,solids:[{at:z(W.at,F(0,2,0)),size:F(26,7,16),is:`breaker`},...[-1,1].map(e=>({at:z(W.at,F(e*5.6,25,0)),size:F(5.5,44,7.5),is:`breaker`}))]},{id:`blade`,parent:U,pivot:{at:z(W.at,F(0,W.hinge,0)),axis:F(1,0,0)},angle:0,solids:[{at:z(W.at,F(0,W.hinge+W.tall/2,0)),size:F(5,W.tall,2.2),is:`blade`}]},{id:es,parent:U,solids:ts()},...a.map((e,t)=>({id:`barge-${t}`,parent:U,solids:[{at:F(0,2.4,0),size:F(e.length,5,8.2*e.length/26),is:`barge`}]}))],s=[...oa.map((e,t)=>no(t,r)),ao(`arm`,`arm`,io.now,[F(500,591.1,-16.8),F(501,592.5,14),F(512,594,46),F(545,604,88)]),ao(`arm-after`,`arm-after`,io.after,[F(640,534,292),F(613,540,285),F(599,674,192)]),oo(),ro(`buttress-w`,-1200,[F(-1194,120,i(1200)+300),F(-1172,40,i(1200)+336),F(-1157,6,i(1200)+386),F(-1155,1.6,i(1200)+450)]),ro(`buttress-e`,1200,[F(1200,130,i(1200)+292),F(1196,52,i(1200)+312),F(1170,9,i(1200)+340),F(1120,1.6,i(1200)+348),F(1060,1.6,i(1200)+346)]),...t.lanes.slice(0,6).map((e,t)=>so(`lane-${t}`,t===3?e.at.slice(0,e.at.findIndex(e=>e[0]<1030)):e.at,r)),lo(),uo()];return{id:`archive`,info:t,fleet:a,parts:o,links:[{a:U,b:`arm`,metres:0},{a:U,b:`arm-after`,metres:0},{a:U,b:`breaker`,metres:0}],lines:s,ears:[{id:`pump`,part:U,at:z(ns.at,F(-9,-6,-14)),job:`pump`,wet:!0,hold:95,tone:196},{id:`lamp`,part:`arm`,at:F(1140,868,632),job:`lamp`,hold:1500,tone:98},{id:`breaker`,part:`breaker`,at:z(W.at,F(0,7.2,-10)),job:`breaker`,hold:60,latchSeconds:8,tone:131}],places:[],seats:[],words:rs,start:{at:F(-420,706,-1950),yaw:Math.PI,mode:`air`},wings:F(-108,641,-330),bound:{at:F(0,0,1250),radius:3300},sun:I(F(-.6,.62,-.5))}}var as;function os(){if(as)return as;let e=new Float32Array(524288),t=11,n=()=>(t=t*16807%0x7fffffff)/0x7fffffff;for(let t=0;t<2;t++){let r=1;for(let i of[8,16,32]){let a=Float32Array.from({length:i**3},n),o=i/64,s=(e,t,n)=>a[e%i+i*(t%i+n%i*i)],c=Float32Array.from({length:64},(e,t)=>(e=>e*e*(3-2*e))(t*o%1)),l=Uint8Array.from({length:64},(e,t)=>Math.floor(t*o));for(let n=0,i=t;n<64;n++)for(let t=0;t<64;t++)for(let a=0;a<64;a++,i+=2){let o=l[a],u=l[t],d=l[n],f=c[a],p=c[t],m=c[n],h=(s(o,u,d)*(1-f)+s(o+1,u,d)*f)*(1-p)+(s(o,u+1,d)*(1-f)+s(o+1,u+1,d)*f)*p,g=(s(o,u,d+1)*(1-f)+s(o+1,u,d+1)*f)*(1-p)+(s(o,u+1,d+1)*(1-f)+s(o+1,u+1,d+1)*f)*p;e[i]+=r*(h*(1-m)+g*m-.5)}r*=.55}}let r=Math.sqrt(e.reduce((e,t)=>e+t*t,0)/e.length);return as=Uint8Array.from(e,e=>Math.max(0,Math.min(255,127.5+e/r*.085*255)))}function ss(e,t,n){let r=os(),[i,a,o]=[e,t,n].map(e=>(e*.125*64-.5+65536)%64),[s,c,l]=[Math.floor(i),Math.floor(a),Math.floor(o)],u=(e,t,n)=>r[2*((s+e)%64+64*((c+t)%64+64*((l+n)%64)))]/255,d=(e,t,n)=>e+(t-e)*n,[f,p,m]=[i-s,a-c,o-l];return d(d(d(u(0,0,0),u(1,0,0),f),d(u(0,1,0),u(1,1,0),f),p),d(d(u(0,0,1),u(1,0,1),f),d(u(0,1,1),u(1,1,1),f),p),m)}var G={x:.26,y:-.9656,long:330},cs=Math.sqrt(19.62*Math.PI/G.long),ls=2*Math.PI/cs,us=290;function ds(e,t){return(cs*t-2*Math.PI/G.long*(G.x*e+G.y*us)-(ss(e*.001,us*.001,2)-.5)*16)/(2*Math.PI)}function ec(e,t,n,r){let i=Math.log2(n),a=Float64Array.from({length:n/2},(e,t)=>Math.cos(2*Math.PI*t/n)),o=Float64Array.from({length:n/2},(e,t)=>r*Math.sin(2*Math.PI*t/n)),s=Uint32Array.from({length:n},(e,t)=>{let n=0;for(let e=0;e<i;e++)n|=(t>>e&1)<<i-1-e;return n}),c=new Float64Array(n),l=new Float64Array(n),u=(r,i)=>{for(let a=0;a<n;a++){let n=r+s[a]*i;c[a]=e[n],l[a]=t[n]}for(let e=1,t=n/2;e<n;e*=2,t/=2)for(let r=0;r<n;r+=e*2)for(let n=0,i=0;n<e;n++,i+=t){let t=r+n,s=t+e,u=a[i],d=o[i],f=c[s]*u-l[s]*d,p=c[s]*d+l[s]*u;c[s]=c[t]-f,l[s]=l[t]-p,c[t]+=f,l[t]+=p}for(let a=0;a<n;a++)e[r+a*i]=c[a],t[r+a*i]=l[a]};for(let e=0;e<n;e++)u(e*n,1);for(let e=0;e<n;e++)u(e,n)}var tc=[{n:256,length:1730,wind:27,height:27,seed:5,shortest:16,breaks:.5,turn:.31,speed:21},{n:256,length:610,wind:12.5,height:8.5,seed:8,shortest:4.8,breaks:.34,turn:-.47,speed:10}],nc=Math.atan2(-.83,.55),rc=new Map;function ic(e){let t=rc.get(e);if(t)return t;let{n,length:r}=e,i=e.seed*7919,a=()=>(i=i*48271%0x7fffffff)/0x7fffffff,o=()=>Math.sqrt(-2*Math.log(a()))*Math.cos(2*Math.PI*a()),s=e.wind*e.wind/9.81,c=nc-e.turn,l=Math.cos(c),u=Math.sin(c),d=new Float64Array(n*n),f=new Float64Array(n*n),p=e=>(e<n/2?e:e-n)*2*Math.PI/r;for(let t=0;t<n;t++)for(let r=0;r<n;r++){let i=p(t),a=p(r),c=Math.hypot(i,a),m=o(),h=o();if(!c)continue;let g=(i*l+a*u)/c,_=Math.sqrt(Math.exp(-1/(c*s)**2)/c**4*g*g*(g<0?.04:1)*Math.exp(-((c*e.shortest/(2*Math.PI))**2)));d[t*n+r]=_*m,f[t*n+r]=_*h}let m=(e,t)=>{let r=new Float64Array(n*n),i=new Float64Array(n*n);for(let a=0;a<n;a++)for(let o=0;o<n;o++){let s=p(a),c=p(o),l=a*n+o,u=e(s,c,Math.hypot(s,c)||1);r[l]=t?-f[l]*u:d[l]*u,i[l]=t?d[l]*u:f[l]*u}return ec(r,i,n,1),r},h=m(()=>1,!1),g=e.height/(4*Math.sqrt(h.reduce((e,t)=>e+t*t,0)/h.length)),_=m((e,t,n)=>e/n,!0),v=m((e,t,n)=>t/n,!0),y=m((e,t,n)=>-e*e/n,!1),b=m((e,t,n)=>-t*t/n,!1),x=m((e,t,n)=>-e*t/n,!1),S=1.25*g,C=new Float32Array(n*n);for(let t=0;t<n*n;t++){let n=(1+S*y[t])*(1+S*b[t])-(S*x[t])**2;C[t]=Math.min(1,Math.max(0,(e.breaks-n)/.16))}let w=new Float32Array(n*n*4),T=e=>(e%n+n)%n;for(let e=0;e<n;e++)for(let t=0;t<n;t++){let r=0;for(let i=0;i<7;i++){let a=i*n/190;r=Math.max(r,C[T(Math.round(e+l*a))*n+T(Math.round(t+u*a))]*(1-i/7)**1.5)}let i=e*n+t,a=(t*n+e)*4;[h[i]*g,_[i]*S,v[i]*S,r].forEach((e,t)=>w[a+t]=e)}return rc.set(e,w),w}var ac=e=>Math.min(1,Math.max(0,e)),oc=(e,t,n)=>(e=>e*e*(3-2*e))(ac((n-e)/(t-e)));function sc(e,t,n,r){let i=ic(e),{n:a}=e,o=Math.cos(e.turn),s=Math.sin(e.turn),c=r*e.speed,l=(t*o+n*s-Math.cos(nc-e.turn)*c)/e.length*a-.5,u=(-t*s+n*o-Math.sin(nc-e.turn)*c)/e.length*a-.5,d=Math.floor(l),f=Math.floor(u),p=l-d,m=u-f,h=(e,t,n)=>i[((f+t)%a+a)%a*a*4+((d+e)%a+a)%a*4+n],g=e=>(h(0,0,e)*(1-p)+h(1,0,e)*p)*(1-m)+(h(0,1,e)*(1-p)+h(1,1,e)*p)*m,_=g(1),v=g(2);return[g(0),_*o-v*s,_*s+v*o]}function cc(e,t){return t-(-20+(140-e*e/26e3)*oc(720,910,Math.abs(e)))}function lc(e,t,n,r=0){let i=(e,t)=>e+(t-e)*r,a=e,o=-t,s=0;for(let r=0;r<3;r++){let[r,i,c]=sc(tc[0],a,o,n),[l,u,d]=sc(tc[1],a,o,n),f=ac(cc(a,o)/60);s=r+l,a=e-(i+u)*f,o=-t-(c+d)*f}let c=2*Math.PI*((cs*n-2*Math.PI/G.long*(G.x*a+G.y*o)-(ss(a*.001,o*.001,2)-.5)*16)/(2*Math.PI)),l=.35+.95*ac((ss((a-G.x*n*11)*.0013,(o-G.y*n*11)*.0013,5)-.36)/.26),u=(ss(a*.0017,o*.0017,9)-.5)*14,d=.5+.5*Math.cos(c),f=.5+.5*Math.cos(.0331*(-.17*a-.985*o)-.57*n+u),p=.5+.5*Math.cos(.0571*(.58*a-.814*o)-.748*n-u*1.3),m=((d**2.4-.34)*31*l+(f**1.8-.4)*11+(p**1.5-.42)*4.5)*i(1,.5),h=(1-oc(700,900,Math.abs(a)))*(1-oc(290,520,o)),g=Math.exp(-Math.max(cc(a,o),0)/170)*ac((1250-Math.abs(a))/400),_=17+9*Math.sin(a*.011+n*.23)+6*Math.sin(a*.031+1-n*.5),v=(ss((a-.55*n*7)*.045,(o+.83*n*7)*.045,n*.03)-.5)*34;return 480+s*i(.55,.4)+m*(1+.2*h)+h*7+g*_*i(1,.55)+v}var uc=8,dc=7,el=2.2,tl=42,nl=260;function rl(e,t){let n=I(F(t.x,0,t.z)),r=D(n,F(0,1,0)),i=M((e.z+330)/330),a=(e,t)=>e+(t-e)*i,o=z(e,z(k(n,a(-24,-30)),z(k(r,a(8,5)),F(0,a(6.5,17),0)))),s=I(R(F(90,560,60),o)),c=I(F(-.12,-.24,1));return{position:o,gaze:I(rn(s,c,i)),fov:a(48,68)}}var il=190,al=19,ol=F(1167,850,622),sl=5,cl=F(1160,1226,80),ll={cut:1,position:F(960,110,420),gaze:I(F(-.7,-.26,.8)),fov:68},ul={position:F(-1230,455,1900),gaze:I(F(1350,-70,-1570)),fov:60},dl={position:F(80,650,-40),gaze:I(F(-1,-.24,.84)),fov:64},eu={position:F(-14,664,46),gaze:I(F(464,210,-500)),fov:62},tu=(e,t)=>({...e,position:z(e.position,F(0,t,0))});function nu(e,t){let n=e.scene,{at:r,mode:i}=e.voyager,{act:a,since:o,beats:s}=e.story,c=Math.abs(t.steer)+Math.abs(t.throttle)>.05||!!t.leap;if(a===`visit`){if(e.ears.get(`pump`)?.hearing&&n.pump>.12)return ll;let t=r.y>1190&&r.z<70;return t&&i===`skim`&&K(e,`top`)&&(n.top=e.time),(e.ears.get(`breaker`)?.held??0)>.8?dl:e.time-n.looks<9.5?t?{position:cl,gaze:I(R(ol,cl)),fov:42}:tr(r,ol,26,11,46):(c&&(n.top=-14),e.time-n.top<dc?{position:cl,gaze:I(F(-.62,-.42,.9)),fov:68}:void 0)}if(s.has(`free`)||n.after>=1||o>sl&&c){s.add(`free`);return}if(n.after>.7)return tu(eu,n.risen);let l=M((o-2)/12),u=F(0,160*Math.sin(Math.PI*l),0);return tu({position:z(rn(dl.position,ul.position,l),u),gaze:I(rn(dl.gaze,ul.gaze,M(l*1.3))),fov:dl.fov+(ul.fov-dl.fov)*l},n.risen)}var ru=F(0,1e6,0);function iu(e,t,n,r=0){let i={p:n,q:ue(F(0,1,0),r)},a=e.free.get(t);a?Object.assign(a,{pose:i,vel:F()}):e.free.set(t,{part:t,pose:i,vel:F(),spin:F(),middle:ru,half:F(),lies:S.q})}var au=75;function ou(e,t,n){let r=t.voyager;if(t.story.beats.has(`opens`))return!1;let i=R(e.wings,r.at),a=L(i);return a>1?(r.mode=`adrift`,r.vel=k(i,au/a),r.at=z(r.at,k(r.vel,n)),r.yaw=Math.atan2(-i.x,-i.z),!0):(t.story.beats.add(`opens`),su(t),!1)}function su({voyager:e}){let t=e.body;Object.assign(t,{x:e.at.x,y:e.at.y,z:e.at.z,vx:-Math.sin(e.yaw)*24,vy:-4,vz:-Math.cos(e.yaw)*24,yaw:e.yaw,mode:`lift`,touching:`air`,support:0,air:5}),t.glide.value=1,e.mode=`lift`,e.since=0}function cu(e,t,n){let{at:r,vel:i}=e.voyager,a=e.scene;if(r.z>320||r.y<380)return;let o=(e,t)=>lc(e,Math.min(t,-290),a.clock,a.after),[s,c]=[r.x+i.x*.3,r.z+i.z*.3],l=O(Math.max(o(r.x,r.z),o(s,c)),455,540)+.6;if(a.red=Math.abs(l-a.red)>60?l:oe(a.red,l,3,t),e.voyager.on?.part===`red-sea`){let e=n.ray(r,z(r,F(0,4,0)),e=>e!==U);e&&(a.red=Math.min(a.red,e.point.y-a.risen-2.8))}iu(e,es,F(0,a.red+a.risen,0))}var lu=92;function uu(e){let{body:t,run:n}=e.voyager,r=Math.hypot(t.vx,t.vy,t.vz);if(n||r<=lu)return;let i=lu/r;Object.assign(t,{vx:t.vx*i,vy:t.vy*i,vz:t.vz*i}),e.voyager.vel=F(t.vx,t.vy,t.vz)}var K=(e,t)=>!e.story.beats.has(t)&&!!e.story.beats.add(t);function du(e,t,n){let r=t.scene,i=t.voyager,a=e=>!!t.ears.get(e)?.hearing;i.mode!==`adrift`&&i.at.z<40&&t.time>6&&K(t,`wall`)&&_(e,t,`wall`);let o=t.story.act===`after`?r.after>.3:a(`pump`);r.pump=oe(r.pump,+!!o,o?.55:.4,n),r.wheel+=r.pump*1.5*n,r.pump>.7&&t.story.act===`visit`&&K(t,`pump`)&&_(e,t,`pump`),a(`lamp`)&&t.time-r.looks>22&&t.story.act===`visit`&&(r.looks=t.time);let s=t.time-r.looks<uc&&t.story.act===`visit`;r.gaze=oe(r.gaze,+!!s,1.1,n),!s&&r.gaze>.5&&K(t,`lamp`)&&_(e,t,`lamp`);for(let n of t.events)n.kind!==`signal`||n.carrier||n.medium!==`structure`||(r.rings=[{at:{...i.at},born:t.time,gain:2.2},{at:{...i.at},born:t.time+3,gain:1.1}],K(t,`cells`)&&_(e,t,`cells`))}function ed(e,t){let n=t.scene;if(t.events.some(e=>e.kind===`latched`&&e.ear===`breaker`)&&(t.story={...t.story,act:`after`,since:0},t.angles.set(U,ia),n.risen=26,t.voyager.on||(t.voyager.at={...t.voyager.at,y:t.voyager.body.y+=26})),t.story.act!==`after`)return;let r=t.story.since;t.angles.set(`blade`,Math.min(1.75,.55*r*r*(.4+r))),n.after=O((r-el)/tl,0,1),n.after>.3&&t.gone.delete(`feet`),n.after>.6&&t.gone.add(`arm`),n.after>=1&&t.gone.delete(`arm-after`),n.after>.75&&K(t,`after`)&&(_(e,t,`after`),_(e,t,`chose`))}function td(e,t){let{act:n,beats:r}=t.story;if(t.voyager.mode===`adrift`||t.shot)return;if(n===`after`)return r.has(`free`)&&t.scene.after>=1?{id:`out`,at:nd(e,t)}:void 0;if(n!==`visit`)return;let i=r.has(`pump`)?r.has(`lamp`)?`breaker`:`lamp`:`pump`;return{id:i,ear:i,at:e.ears.find(e=>e.id===i).at}}var nd=({info:e},t)=>{let[n,r,i]=e.lamp.after.at;return F(n,r+t.scene.risen,i)},rd={near:95,waits:6,gone:12};function id(e,t,n,r){let i=t.scene,a=t.voyager,o=nd(e,t);if(!i.left){if(i.after<1)return;if(p(a.at,o)<=rd.near){if(i.stood+=r,!(!a.run&&i.stood>1&&(n.leap||n.throttle>.1))&&i.stood<rd.waits)return;i.left={when:t.time,from:{...a.at}}}else{if(i.stood=0,p(a.at,z(W.at,F(0,i.risen,0)))>55||(_(e,t,`cross`),!n.signal||a.body.signal.held<2))return;i.left={when:t.time+12,from:z(o,F(-46,42,-35)),deck:{...a.at}}}}let s=t.time-i.left.when;if(a.mode=`adrift`,delete a.on,delete a.run,delete a.ride,i.left.deck&&s<0){let e=M((s+12)/12),t=rn(i.left.deck,i.left.from,e);t.y+=135*Math.sin(Math.PI*e),a.vel=k(R(t,a.at),1/r),a.at=t;return}let[c,l,u]=e.info.lamp.after.to,d=I(F(c,l,u)),f=Math.max(0,s-.4),m=5*f*f,h=R(i.left.from,o),g=tt(h,d),v=k(R(h,k(d,g)),1-M((g+m-25)/200));a.at=z(o,z(k(d,g+m),v)),a.vel=k(d,10*f),a.yaw=Math.atan2(-d.x,-d.z),s>rd.gone&&K(t,`departed`)&&(t.story={...t.story,act:`departed`,since:0})}function ad(e){let{at:t,vel:n}=e.voyager,r=e.time-e.scene.left.when;if(e.scene.left.deck&&r<0)return{position:z(t,F(-22,9,26)),gaze:I(F(22,-5,-26)),fov:62};let i=I(F(-n.x,0,-n.z)),a=D(i,F(0,1,0));return{position:z(t,z(k(i,-26),z(k(a,9),F(0,5+Math.min(r,12)*.4,0)))),gaze:I(z(i,z(k(a,-.3),F(0,-.12,0)))),fov:58}}function od(e){return{scene:()=>({clock:function(e,t){let n=ds(e,t);return t+(Math.ceil(n)-n)*ls}(e.wings.x,nl)-31.5,red:480,pump:0,wheel:0,gaze:0,looks:-14,top:-14,rings:[],after:0,risen:0,guide:o(),stood:0}),step(t,n,i,a,o){let s=n.scene;n.free.has(`red-sea`)||iu(n,es,F(0,s.red,0)),s.clock+=a,cu(n,a,o);let c=s.risen?s.risen-26:0;e.fleet.forEach((e,t)=>{let r=ei(e,s.clock);iu(n,`barge-${t}`,F(e.x,r.grown>.6?r.y+c:-60,r.z),r.yaw)});let l=n.voyager;if(n.story.act===`start`&&(!ou(e,n,a)&&(l.at.z>il||l.since>al||l.vel.z<5||l.touch.medium===`water`)?(n.story={...n.story,act:`visit`,since:0},delete n.shot):n.shot=rl(l.at,l.vel)),l.mode!==`adrift`&&uu(n),du(e,n,a),ed(e,n),id(e,n,i,a),n.story.act!==`start`){let e=s.left?ad(n):nu(n,i);e?.cut?(n.shot=e,delete s.shots):e?n.shot=nr(s,e,a):(delete n.shot,delete s.shots)}r(e,n,s.guide,td(e,n),a)}}}function sd(e){let t=re(e);return t.gone.add(`arm-after`).add(`feet`),t}var cd=(e,t)=>ce(e,t);function ld(e,t){let n=sd(e);if(t.act===`start`)return n;for(let e of t.beats)e!==`departed`&&n.story.beats.add(e);return n.story.act=`visit`,t.latches.includes(`breaker`)&&(n.story={...n.story,act:`after`,since:1e3},n.story.beats.add(`free`),n.ears.get(`breaker`).latched=!0,n.scene.after=1,n.scene.risen=26,n.angles.set(U,ia),n.gone=new Set([`arm`])),n.voyager.at=z(e.plan.wings,F(0,n.scene.risen,0)),su(n),n}function ud(e){let t=new ae,n=[],r=[],i=[],o=new v;for(let[e,t,a]of[[-535,1.28,5],[349,1.23,7],[541,2.13,5],[-418,2.18,4]]){let o=H(e,t,18),s=Math.sign(t-Math.PI/2),c=(e,t,n,a,c,l,u=0,d=!1)=>(d?i:r).push(new h().makeRotationZ(u).scale(new P(a,c,l)).setPosition(o.x+e,o.y+t,o.z+s*n));for(let e=0;e<a;e++){let t=(e-a/2)*18;c(t,-15,0,18,42,12),c(t,4,9,18,1.3,9),c(t,13,8,18,1.8,10),c(t,-8,12,1.6,48,1.6),c(t,-6,12,26,1.25,1.25,e%2?.82:-.82);for(let n of[-6,0,6])c(t+n,8.5,5,1,9,5),(e+n)%4&&(c(t+n,9.3,6.2,5,4,.5,0,!0),c(t+n+1,8.4,6.7,1.3,2.5,.8),c(t+n+1,10,6.7,.8,.8,.8));e%3==1&&(c(t,17,0,4,23,4),n.push([`steam`,o.x+t,o.y+28,o.z,32,106]))}}for(let n of[r,i]){let i=a(e,n===r?{albedo:[.114,.058,.036],sheen:.56,grain:.8}:{albedo:[.1,.03,.01],emit:[2.7,.94,.23]}),s=new nn(o,i,n.length);n.forEach((e,t)=>s.setMatrixAt(t,e)),t.add(s)}return{group:t,vents:n}}var dd={kind:`none`},q=(e,t,n,r=[.03,.027,.025],i=[.2,.07,.026],a=.35)=>({amount:e,plate:t,size:n,dark:r,rust:i,metal:a,glow:dd}),J=(e,t,n,r=1)=>({...q(t,n,r,[.026,.023,.021],[.15,.062,.03],.3),glow:e}),ef=q(0,[90,90],1),tf=[4.2,8.4],nf=[3.4,7.6],rf={archive:{...J({kind:`archive`,k:1.35},.3,[60,48]),dark:[.03,.026,.023]},empty:{...J({kind:`archive`,k:.6,empty:!0},.3,[60,48]),dark:[.03,.026,.023]},home:J({kind:`homes`,fill:.52,k:5.6,cell:tf,seed:1},.5,[8.4,42]),cliff:J({kind:`homes`,fill:.5,k:4.6,cell:nf,seed:21},.5,[5.1,46]),low:J({kind:`homes`,fill:.46,k:6,cell:tf,seed:5,drowned:!0},.25,[8.4,34]),mega:J({kind:`homes`,fill:.26,k:5,cell:tf,seed:9},.45,[8.4,46],2),block:J({kind:`homes`,fill:.16,k:4,cell:nf,seed:3},.25,[6.8,38]),dead:J({kind:`homes`,fill:.035,k:2.5,cell:[6,4.6],seed:12},.6,[6.8,38]),wall:q(.22,[15,75],2.2,[.034,.032,.031],[.2,.07,.026],.15),wallb:q(.5,[17,23],1),butt:q(.3,[400,6],1.6,[.036,.033,.031],[.2,.07,.026],.15),armour:q(.74,[43,30],2.6,[.035,.03,.027],[.22,.085,.04]),rib:q(.5,[40,18],2,[.03,.027,.025],[.17,.07,.035]),rust:q(.5,[17,62],1.3,[.022,.02,.019],[.25,.082,.026]),dark:q(.3,[5,30],.8,[.02,.018,.017]),leaf:q(.4,[30,30],.3,[.05,.046,.042]),near:q(.55,[3.2,2.2],.12,[.028,.025,.023],[.16,.055,.02],.5),blade:q(.55,[30,30],.7,[.09,.08,.072],[.16,.06,.03],.5),wetdeck:q(.3,[4,3],.25,[.024,.022,.021]),deadcell:q(.1,[30,30],.4,[.022,.022,.022],[.2,.07,.026],.5),saltstone:q(.12,[6,27],.8,[.2,.19,.175],[.16,.09,.06],0),chrome:q(0,[400,400],3,[.42,.4,.37],[.42,.4,.37],1),slot:{...q(0,[90,90],1),glow:{kind:`slot`}},cell:{...q(0,[90,90],1),glow:{kind:`cell`}},lamp:{...q(0,[90,90],1),glow:{kind:`flat`,color:[160,128,80]}},lamp3:{...q(0,[90,90],1),glow:{kind:`flat`,color:[2.6,1.3,.36]}},foot:q(.5,[8.4,16],1,[.026,.023,.021],[.15,.062,.03],.3),saltiron:q(.16,[3.1,9.3],.14,[.07,.073,.074],[.1,.055,.035],.1),skin2:q(.25,[9,9],.22,[.055,.046,.038],[.12,.065,.03],0),weed:q(.1,[30,30],.2,[.03,.04,.022],[.06,.035,.02],0),water:q(0,[90,90],.3,[.008,.009,.011],[.02,.012,.01],0),skin:{...ef,glow:{kind:`skin`}},gill:{...ef,glow:{kind:`gill`}},lampw:{...ef,glow:{kind:`flat`,color:[5,2.1,.55]}},lamp2:{...ef,glow:{kind:`flat`,color:[9,5,1.8]}},red:{...ef,glow:{kind:`flat`,color:[18,.6,.5]}},tealc:{...q(0,[90,90],1),glow:{kind:`flat`,color:[.21,1.6,1.43]}},magenta:{...q(0,[90,90],1),glow:{kind:`sign`,color:[.9,.008,.11],k:.75}},tealsign:{...q(0,[90,90],1),glow:{kind:`sign`,color:[.012,.5,.38],k:.5}},amber:{...q(0,[90,90],1),glow:{kind:`sign`,color:[1,.36,.05],k:1.3}}},af={none:0,homes:1,archive:2,slot:3,cell:4,flat:5,sign:6,skin:7,gill:8},of=Object.keys(rf);function sf(e){return e.flatMap(e=>{let t=rf[e];if(!t)throw Error(`World IV's shapes name a matter the engine does not have: ${e}`);let n=t.glow,[r,i]=n.kind===`homes`?[new N(n.fill,n.k,n.seed,+!!n.drowned),new N(...n.cell,0,1)]:n.kind===`archive`?[new N(.9,n.k,2,+!!n.empty),new N(10,8,0,0)]:n.kind===`flat`?[new N(...n.color,0),new N]:n.kind===`sign`?[new N(...n.color,n.k),new N]:[new N,new N(0,0,0,+(e===`foot`))];return[new N(...t.dark,t.amount),new N(...t.rust,t.size),new N(...t.plate,t.metal,af[n.kind]),r,i]})}function cf(){let e=new x(os(),64,64,64);return e.format=en,e.wrapS=e.wrapT=e.wrapR=ie,e.magFilter=ct,e.minFilter=rt,e.generateMipmaps=!0,e.needsUpdate=!0,e}var lf=[-.34,.1,-.02],Y=`
precision highp sampler3D;
uniform sampler3D uCloud;
float n3(vec3 p) { return texture(uCloud, p * 0.125).r; }
float m3(vec3 p) { return texture(uCloud, p * 0.125 + 0.37).g; }
float rng(float v, float a, float b) { return clamp((v - a) / (b - a), 0.0, 1.0); }
float rng(float v, float a, float b, float c, float d) { return mix(c, d, rng(v, a, b)); }
vec3 hash3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
`,uf=`
uniform vec3 uCity;
vec3 lightOn(vec3 p, vec3 n) { return mix(mix(uCity, vec3(0.24, 0.26, 0.31), smoothstep(-300.0, -900.0, p.z)) * exp(-max(p.y, 0.0) / 500.0), uAmb, n.y * 0.5 + 0.5); }
`,df=`
uniform sampler2D uLightA;
uniform sampler2D uLightB;
uniform float uAfter;
uniform float uBake;
vec3 baked(vec2 at) {
  vec3 a = texture(uLightA, at).rgb;
  vec3 e = a * a * a;
  if (uAfter > 0.0) { vec3 b = texture(uLightB, at).rgb; e = mix(e, b * b * b, uAfter); }
  return e * 16.0 * uBake;
}
`,ep=`
uniform vec3 uAmb;
uniform float uLift;
uniform vec4 uNearAt[LAMPS];
uniform vec3 uNearHue[LAMPS];
${df}
${uf}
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
`,tp=i.replace(`varying vec3 vMirror;`,`#define vMirror vec3(vP.x, -vP.y, vP.z)`),np=`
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
${ep}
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
  at = mix(at, aThen, uSwing) + vec3(${lf.join(`, `)}) * far * sin(3.14159265 * uSwing);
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
`,rp=`
${u}
${tp}

vec3 airBanks(vec3 col, vec3 p, float bank) {
  // One way out: two of them, after a shader that may end early, bring the browser's compiler down.
  vec3 d = p - cameraPosition;
  float t = length(d);
  vec3 low = uB0 * odLayer(cameraPosition.y, d.y / t, t, uH0);
  vec3 veil = uB1 * t;
  vec3 T = exp(-low * bank - veil);
  vec3 here = col * T + (low * uGlow0 + veil * uGlow1) / max(low + veil, vec3(1e-9)) * (1.0 - T);
  if (uReflect > 0.5) here = airPath(col, p);
  return here;
}

${Y}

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
${df}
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
      if (r.x > 0.13) continue;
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
  vec3 F0 = mix(vec3(0.04 + 0.07 * top * rng(rough, 0.45, 0.15)), alb, metal);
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
`;function ip(e,t,n,r,i,a){let o={...e,...t,uMatter:{value:sf(n)},uAtlas:{value:r},uLightA:{value:i.before},uLightB:{value:i.after}},s=(e,t,r)=>{let i={defines:{MATTERS:n.length,...a?{PLAIN:1}:{},...e},uniforms:{...o,...t},vertexShader:np,side:r},s=new j({...i,fragmentShader:rp});return s.userData.depth=`KIT`in e?null:new j({...i,fragmentShader:`void main() { gl_FragColor = vec4(0.0); }`,colorWrite:!1,polygonOffset:!0,polygonOffsetUnits:4}),s};return{boxes:s({BOXES:1},{},0),lifts:s({BOXES:1,LIFT:1},{},0),kit:(e,t,n,{double:r,lives:i})=>s({KIT:1,LAMPS:10,...r?{TWO_SIDED:1}:{},...i?{LIVES:1}:{}},{...n,uBoxAt:{value:t.min},uBoxSize:{value:t.size},uMin:{value:e.min},uStep:{value:e.step},uUvMin:{value:e.uvMin},uUvStep:{value:e.uvStep}},r?2:0),mesh:(e,t)=>s({TWO_SIDED:1,...t?{[t]:1}:{}},{uMin:{value:e.min},uStep:{value:e.step},uUvMin:{value:e.uvMin},uUvStep:{value:e.uvStep}},2)}}var ap=20,op={block:[465,1/0,2070],street:[500,1/0],span:[350,1/0],tear:[1060,1/0,2270],trim:[80,380],person:[52,800],craft:[270,1050],boat:[300,1/0],ledge:[300,300]},sp=2300,cp=.2,lp=1050,up=2300,dp=4,em=.1,tm=16,nm=0,rm=1,im=2,am=3,om=4,X=e=>{let t=Math.sin(e*127.1+11.7)*43758.5453;return t-Math.floor(t)};function sm(e,t,n){let r=new Map,i=e.matter.map(e=>{let t=n.indexOf(e);if(t<0)throw Error(`the kit names a matter the engine does not have: ${e}`);return t}),a=0,o=new DataView(t);for(let n of e.parts){let e=new Uint16Array(n.verts*4),s=new Int8Array(n.verts*4),c=new Uint16Array(n.verts*2),l=new Uint8Array(n.verts*4);for(let t=0;t<n.verts;t++,a+=ap){for(let n=0;n<3;n++)e[t*4+n]=o.getUint16(a+n*2,!0);e[t*4+3]=i[o.getUint8(a+6)]+256*o.getUint8(a+7);for(let e=0;e<4;e++)s[t*4+e]=o.getInt8(a+8+e),l[t*4+e]=o.getUint8(a+16+e);for(let e=0;e<2;e++)c[t*2+e]=o.getUint16(a+12+e*2,!0)}let u=new E;u.setAttribute(`aPos`,new g(e,4)),u.setAttribute(`position`,u.getAttribute(`aPos`)),u.setAttribute(`aNormal`,new g(s,4,!0)),u.setAttribute(`aUv`,new g(c,2)),u.setAttribute(`aSkin`,new g(l,4,!0)),u.setIndex(new g(new Uint16Array(t.slice(a,a+n.tris*6)),1)),a+=n.tris*6,a+=-a&3,r.set(n.name,u)}if(a!==t.byteLength)throw Error(`kit.bin does not match kit.json: read ${a} of ${t.byteLength} bytes`);return r}var cm=class{info;lanes;pxPerRad;object=new ae;lampAt=Array.from({length:10},()=>new N);lampHue=Array.from({length:10},()=>new P);drawn=new Map;still=[];fleet;sorted={x:1/0,y:0,z:0,after:!1,way:new P,up:new P,angle:0,scale:1};scale=1;sight={eye:new P,way:new P,up:new P,right:new P,h:0,v:0};constructor(e,t,n,r,i,a){this.info=t,this.lanes=n,this.pxPerRad=a;let{places:o}=e;this.fleet=dr(t.boats);let s=sm(e.info,e.bin,r),c=e=>s.has(e)?e:void 0,l=new Map,u=(e,t=1)=>e&&l.set(e,(l.get(e)??0)+t),d=(t,n,r=nm,i=t.tile)=>{let a=t.part.split(`_`)[0],o=new Float32Array([...t.at,n,...t.turn,...t.size,r,...i,t.texels,0]),s=a===`trim`&&e.info.parts.find(e=>e.name===t.part).tris<420?void 0:c(`${a===`person`?`person_still`:t.part}_far`),l=c(`${t.part}_speck`);this.still.push({row:o,at:t.at,near:t.part,...s?{far:s}:{},...l?{speck:l}:{},reach:op[a]??[1/0,1/0],hour:t.hour}),u(t.part),u(s),u(l)};o.forEach((e,t)=>d(e,X(t),e.part.startsWith(`person`)?rm:nm)),o.forEach((e,t)=>{let n=e.part.replace(`block`,`street`);n!==e.part&&c(n)&&d({...e,part:n,size:[e.size[0],1,e.size[2]],tile:[0,0],texels:0,hour:`after`},X(t))}),t.bars.forEach((e,t)=>um(e,t).forEach((e,n)=>d(e.placed,X(t*50+n),im,[e.length,e.start])));for(let e of[`craft`,`craft_far`,`craft_speck`])u(c(e),n.craft.length/4);for(let e of[`boat`,`boat_far`])u(c(e),this.fleet.length);for(let[t,n]of l){let r=e.info.parts.find(e=>e.name===t),a=new on,o=s.get(t);for(let[e,t]of Object.entries(o.attributes))a.setAttribute(e,t);a.setIndex(o.index);let c=new ut(new Float32Array(n*tm),tm).setUsage(b);[`iP`,`iQ`,`iS`,`iT`].forEach((e,t)=>a.setAttribute(e,new le(c,4,t*4))),a.instanceCount=0;let l=e.info.parts.find(e=>e.name===t.replace(/_(far|speck)$/,``))??r,u=new B(a,i(r,{min:l.min,size:l.step.map(e=>e*65535)}));u.frustumCulled=!1,u.visible=!1,this.object.add(u);let d=Math.hypot(...r.min.map((e,t)=>Math.max(Math.abs(e),Math.abs(e+r.step[t]*65535))));this.drawn.set(t,{mesh:u,data:c,geometry:a,count:0,radius:d})}for(let[e,t]of this.drawn){if(e.startsWith(`craft`)||e.endsWith(`_speck`))continue;let n=this.drawn.get(`${e.replace(`_far`,``)}_speck`)??this.drawn.get(`${e}_far`);if(!n)continue;let r=new on;for(let[e,i]of Object.entries(n.geometry.attributes))r.setAttribute(e,i instanceof le?t.geometry.getAttribute(e):i);r.setIndex(n.geometry.index),t.mirrored=new B(r,n.mesh.material),t.mirrored.frustumCulled=t.mirrored.visible=!1,this.object.add(t.mirrored)}}update(e,t,n,r){let{sight:i,sorted:a}=this;i.eye.copy(t),e.getWorldDirection(i.way);let o=Math.tan(e.fov*Math.PI/360);i.up.setFromMatrixColumn(e.matrixWorld,1),i.right.setFromMatrixColumn(e.matrixWorld,0),i.v=Math.atan(o),i.h=Math.atan(o*e.aspect);let s=Math.hypot(t.x-a.x,t.y-a.y,t.z-a.z),c=r>.5;this.scale=Math.min(1,Math.max(cp,this.pxPerRad.value/sp)),(s>dp||c!==a.after||Math.abs(this.scale-a.scale)>.05||a.way.angleTo(i.way)>em||a.up.angleTo(i.up)>em||Math.abs(a.angle-i.h)>.04)&&(Object.assign(a,{x:t.x,y:t.y,z:t.z,after:c,angle:i.h,scale:this.scale}),a.way.copy(i.way),a.up.copy(i.up),this.sort(t,c),s>dp&&this.light(t)),this.move(t,n)}seen(e,t,n,r,i,a){let{eye:o,way:s,right:c,up:l,h:u,v:d}=this.sight,f=r+(a?dp:0);if(i<f)return!0;let p=e-o.x,m=n-o.z,h=p*s.x+m*s.z,g=e=>{let t=h+e*s.y,n=p*c.x+e*c.y+m*c.z;if(Math.abs(n)*Math.cos(u+a)>t*Math.sin(u+a)+f)return!1;let r=p*l.x+e*l.y+m*l.z;return Math.abs(r)*Math.cos(d+a)<=t*Math.sin(d+a)+f};return g(t-o.y)||o.y<444&&g(-t-o.y)}mirrored(e){for(let[t,n]of this.drawn){let r=/^(person|trim|tear)/.test(t);n.mesh.visible=n.count>0&&!(e&&(r||n.mirrored)),n.mirrored&&(n.mirrored.visible=e&&!r&&n.count>0,n.mirrored.geometry.instanceCount=n.count)}}begin(e){for(let t of e){let e=this.drawn.get(t);e&&(e.count=0)}}put(e,t){let n=this.drawn.get(e);n.data.array.set(t,n.count++*tm)}end(e){for(let t of e){let e=this.drawn.get(t);e&&(e.geometry.instanceCount=e.count,e.mesh.visible=e.count>0,e.data.clearUpdateRanges(),e.data.addUpdateRange(0,e.count*tm),e.data.needsUpdate=!0)}}sort(e,t){let n=[...this.drawn.keys()].filter(e=>!lm.includes(e));this.begin(n);for(let n of this.still){if(n.hour!==`both`&&n.hour===`after`!==t)continue;let r=Math.hypot(n.at[0]-e.x,n.at[1]-e.y,n.at[2]-e.z);if(r>n.reach[1]*this.scale)continue;let i=n.speck&&r>n.reach[2]*this.scale?n.speck:n.far&&r>n.reach[0]*this.scale?n.far:n.near;this.seen(...n.at,this.drawn.get(i).radius*Math.max(n.row[8],n.row[9],n.row[10])+(n.row[11]===im?n.row[12]:0),r,em*1.6)&&this.put(i,n.row)}this.end(n)}row=new Float32Array(tm);move(e,t){this.begin(lm);let{row:n,scale:r}=this;n[11]=am,this.lanes.each(t,(t,i,a,o,s,c,l,u)=>{if(l<.02)return;let d=Math.hypot(t-e.x,i-e.y,a-e.z);if(d>up*r||!this.seen(t,i,a,14,d,0))return;let f=l/1.25,p=Math.atan2(-c,o)/2,m=Math.asin(Math.max(-1,Math.min(1,s)))/2,[h,g,_,v]=[Math.cos(p),Math.sin(p),Math.cos(m),Math.sin(m)];n.set([t,i+1.6*l,a,u,g*v,g*_,h*v,h*_,f,f,f],0),this.put(d>lp*r?`craft_speck`:d>op.craft[0]*r?`craft_far`:`craft`,n)}),n[11]=om,this.fleet.forEach((i,a)=>{let o=ei(i,t),s=o.grown*i.length/24;if(s<.02)return;let c=Math.sin(t*.8+i.z)*.009,[l,u]=[Math.cos(o.yaw/2),Math.sin(o.yaw/2)];n.set([i.x,o.y+3.3*s,o.z,X(a),c*l,u,-c*u,l,s,s,s],0),this.put(Math.hypot(i.x-e.x,e.y,o.z-e.z)>op.boat[0]*r?`boat_far`:`boat`,n)}),this.end(lm)}light(e){let t=this.info.near.map(t=>({l:t,d:Math.hypot(t[0]-e.x,t[1]-e.y,t[2]-e.z)})).sort((e,t)=>e.d-t.d).slice(0,10);for(let e=0;e<10;e++){let n=t[e]?.l;this.lampAt[e].set(n?.[0]??0,n?.[1]??0,n?.[2]??0,(n?.[3]??0)/(4*Math.PI*Math.PI)*.68),this.lampHue[e].set(n?.[5]??0,n?.[6]??0,n?.[7]??0)}}},lm=[`craft`,`craft_far`,`craft_speck`,`boat`,`boat_far`];function um(e,t){if(e.kind!==`swing`||e.at.length!==2)return[];let[n,r]=e.at,i=[r[0]-n[0],r[1]-n[1],r[2]-n[2]],a=Math.hypot(...i),o=Math.atan2(-i[0],-i[2])/2,s=[];for(let e=1,r=0;e<a-3;e+=r%3==2?11+9*X(t+r):2.7+1.6*X(t*7+r),r++){let i=.8+.25*X(r*5+t);s.push({placed:{part:`person_home`,at:[...n],turn:[0,Math.sin(o),0,Math.cos(o)],size:[i,i,i],tile:[0,0],texels:0,hour:`both`},length:a,start:e})}return s}var dm=`
vec3 lampOf(int k) { return k == 0 ? vec3(5.0, 2.1, 0.55) : k == 1 ? vec3(9.0, 5.0, 1.8) : k == 2 ? vec3(26.0, 0.9, 0.7) : vec3(0.125, 2.0, 1.65); }
/** Never under this many pixels: past that a lamp keeps its size and dims. */
const float LEAST = 2.0;
`,eh=`
${dm}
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
`,th=`
${u}
${i}
varying vec3 vCol;
void main() {
  if (uReflect > 0.5 && vP.y < 0.0) discard;
  gl_FragColor = vec4(airPath(vCol, vP), 1.0);
}
`;function nh(e,t){let n=new on;for(let[t,r]of Object.entries(e.attributes))n.setAttribute(t,r);return n.setIndex(e.index),n.instanceCount=t,n}function rh(e,t,n){let r=n.rows.length/8,i=nh(new v(1,1,1),r),a=(e,t)=>{let i=new Float32Array(r*t);for(let a=0;a<r;a++)for(let r=0;r<t;r++)i[a*t+r]=n.rows[a*8+e+r];return new A(i,t)};i.setAttribute(`iAt`,a(0,3)),i.setAttribute(`iSize`,a(3,4)),i.setAttribute(`iName`,a(7,1));let o=new B(i,new j({uniforms:{...e,...t},vertexShader:eh,fragmentShader:th}));return o.frustumCulled=!1,o}var ih=256,ah=`
${dm}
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
`,oh=(e,t,n)=>{let r=Math.min(1,Math.max(0,(n-e)/(t-e)));return r*r*(3-2*r)};function sh(e){let t=new Float32Array(ih*e.lanes.length*4),n=[];e.lanes.forEach((e,r)=>{let i=[0];e.at.forEach((t,n)=>n&&i.push(i[n-1]+Math.hypot(...t.map((t,r)=>t-e.at[n-1][r]))));let a=i.at(-1);for(let n=0,o=0;n<ih;n++){let s=n/255*a;for(;o<i.length-2&&i[o+1]<s;)o++;let c=(s-i[o])/(i[o+1]-i[o]);for(let i=0;i<3;i++)t[(r*ih+n)*4+i]=e.at[o][i]*(1-c)+e.at[o+1][i]*c;t[(r*ih+n)*4+3]=a}let o=e.every?7:e.s>1.5?34:26;e.at.forEach((t,a)=>a%(e.every??1)===0&&n.push(r,i[a],e.s,o))});let r=Float32Array.from(n),i=r.length/4;return{rows:t,craft:r,count:i,each(e,n){for(let a=0;a<i;a++){let i=r[a*4]*ih*4,o=t[i+3],s=r[a*4+1],c=(s+r[a*4+3]*e)/o,l=c-Math.floor(c),u=l*255,d=Math.min(Math.floor(u),254),f=i+d*4,p=u-d,[m,h,g]=[t[f+4]-t[f],t[f+5]-t[f+1],t[f+6]-t[f+2]],_=p<.5?f-(d>0?4:0):f+(d<254?4:0),v=Math.abs(p-.5),[y,b,x]=[t[_+4]-t[_],t[_+5]-t[_+1],t[_+6]-t[_+2]],[S,C,w]=[m*(1-v)+y*v,h*(1-v)+b*v,g*(1-v)+x*v],T=Math.hypot(S,C,w)||1;n(t[f]+m*p,t[f+1]+h*p+Math.sin(e*.7+s*1.3)*.7,t[f+2]+g*p,S/T,C/T,w/T,r[a*4+2]*oh(0,.012,l)*(1-oh(.988,1,l)),s*.137%1)}}}}function ch(e,{rows:t,craft:n,count:r}){let i=new te(t,ih,t.length/ih/4,C,tn);i.minFilter=i.magFilter=m,i.needsUpdate=!0;let a=[...[-4.6,-1.5,1.5,4.6].map(e=>[e,.7,0,0]),[-8.7,2.4,0,2],[8.7,2.4,0,2]],o=nh(new un(1,1),r*a.length);o.setAttribute(`iCraft`,new A(Float32Array.from({length:r*a.length*4},(e,t)=>n[Math.floor(t/4/a.length)*4+t%4]),4)),o.setAttribute(`iLamp`,new A(new Float32Array(Array.from({length:r},()=>a).flat(2)),4));let s=new B(o,new j({uniforms:{...e,uLanes:{value:i}},vertexShader:ah,fragmentShader:th,side:2}));return s.frustumCulled=!1,s}var lh={transparent:!0,depthWrite:!1,side:2,blending:5,blendSrc:201,blendDst:205},uh=`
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
`,dh=`
${u}
${i}
${Y}
${uf}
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
`;function eg(e,t,n){let r=new j({uniforms:{...e,...t,uMin:{value:n.place.min},uStep:{value:n.place.step},uUvMin:{value:n.place.uvMin},uUvStep:{value:n.place.uvStep}},vertexShader:uh,fragmentShader:dh,...lh}),i=new B(n.geometry,r);return i.renderOrder=10,i}var tg=`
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
`,ng=`
${u}
${i}
${Y}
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
    vec3 c2 = vec3(0.50, 0.30, 0.32) * 0.30 + uAmb * 0.9;
    gl_FragColor = vec4(airPath(c2, vP) * a2, a2);
    return;
  }
  float k = vKind;
  vec3 q = vec3(vP.x - vP.z, vP.y, vP.z * 0.5) * mix(0.012, 0.02, k) - vec3(uTime * mix(0.01, 0.05, k), uTime * mix(0.03, -0.02, k), 0.0);
  float n = n3(q) * 0.62 + m3(q * 2.3) * 0.38;
  float a = mix(rng(n, 0.42, 0.66) * 0.7, rng(n, 0.36, 0.66) * uPower, k) * rng(length(vUv), 1.0, 0.1) * vNear;
  if (a < 0.004) discard;
  vec3 col = mix(vec3(0.55, 0.30, 0.16) * 0.62, vec3(1.0, 0.16, 0.16) * 0.42, k);
  gl_FragColor = vec4(airPath(col, vP) * a, a);
}
`,rg={steam:0,spray:1,drift:2};function ig(e,t,n){let r=nh(new un(1,1),n.cards.length);r.setAttribute(`iAt`,new A(new Float32Array(n.cards.flatMap(([,e,t,n])=>[e,t,n])),3)),r.setAttribute(`iLook`,new A(new Float32Array(n.cards.flatMap(([e,,,,t,n])=>[t,n,rg[e]??0])),3));let i=new B(r,new j({uniforms:{...e,...t},vertexShader:tg,fragmentShader:ng,...lh}));return i.frustumCulled=!1,i.renderOrder=11,i}var ag=`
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
`,og=`
${u}
${i}
${Y}
uniform vec3 uBeam;
void main() {
  if (uReflect > 0.5 && vP.y < 0.0) discard;
  float f = abs(dot(normalize(vN), eyeTo()));
  float st = rng(n3(vec3(vUv.x * 20.0 - uTime * 0.25, vUv.y * 9.0, 0.0)), 0.3, 0.7, 0.6, 1.25);
  gl_FragColor = vec4(uBeam * pow(f, 1.6) * pow(max(1.0 - vUv.x, 0.0), 1.5) * st, 1.0);
}
`;function sg(e,t,n){let r=[],i=[];for(let e=0;e<=14;e++)for(let t=0;t<=48;t++)r.push(e/14,t/48*Math.PI*2,0);for(let e=0;e<14;e++)for(let t=0;t<48;t++){let n=e*49+t;i.push(n,n+1,n+48+2,n,n+48+2,n+48+1)}let a=new E;a.setAttribute(`position`,new w(r,3)),a.setIndex(i);let o={uFrom:{value:new P},uAlong:{value:new P(1,0,0)},uLength:{value:1300},uSpread:{value:.25},uBeam:{value:n}},s=new B(a,new j({uniforms:{...e,...t,...o},vertexShader:ag,fragmentShader:og,transparent:!0,depthWrite:!1,blending:2,side:2}));return s.frustumCulled=!1,s.renderOrder=12,{mesh:s,aim(e,t,n,r){o.uFrom.value.copy(e),o.uAlong.value.copy(t),o.uLength.value=n,o.uSpread.value=r}}}var cg=`
${u}
${i}
${Y}
${uf}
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
`,lg=`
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
`,ug=`
${u}
${i}
${Y}
${uf}
uniform float uPumps;
void main() {
  float t = vUv.x;
  float reach = rng(uPumps * 1.25 - t, 0.0, 0.12);
  float edge = rng(abs(dot(normalize(vN), eyeTo())), 0.05, 0.7);
  vec3 q = vec3(vP.x * 0.05, vP.y * 0.05 + t * 3.0, t * 14.0 - uTime * 1.1);
  float n = n3(q) * 0.6 + m3(q * vec3(3.0, 3.0, 1.6)) * 0.4;
  float a = rng(n, 0.30, 0.50) * edge * 0.98 * reach * (1.0 - 0.45 * t);
  if (a < 0.004) discard;
  vec3 col = vec3(0.75, 0.85, 1.0) * mix(0.48, 0.80, rng(n, 0.44, 0.66)) + 0.4 * uAmb;
  gl_FragColor = vec4(airPath(col, vP) * a, a);
}
`;function dg(e,t,n){let r=Array.from({length:26},(e,t)=>t/25).map(e=>new P(30*e,10+760*e*(1-e)-125*e*e,-(40+620*e))),i=new ot(r),a=new nt(i,40,1,12),o=a.getAttribute(`position`),s=a.getAttribute(`uv`),c=new P,l=new P;for(let e=0;e<o.count;e++){let t=s.getX(e);i.getPointAt(t,c),l.fromBufferAttribute(o,e).sub(c).multiplyScalar(7+26*t).add(c),o.setXYZ(e,l.x,l.y,l.z)}let u=nh(a,n.spouts.length);u.setAttribute(`iFoot`,new A(new Float32Array(n.spouts.flatMap((e,t)=>[-420+120*t,e,0])),3));let d=new B(u,new j({uniforms:{...e,...t},vertexShader:lg,fragmentShader:ug,...lh}));return d.frustumCulled=!1,d.renderOrder=12,d}var e_=`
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
`,Z=[.05,.034,.026],t_=[.12,.05,.026],n_=[.16,.14,.12],r_=[0,0,0,0],i_=[6,2.2,.4,1],a_=[18,.6,.5,0];function o_(e,t,n=r_){let r=e.index?e.toNonIndexed():e,i=r.getAttribute(`position`).count;return r.setAttribute(`aAlbedo`,new w(Array.from({length:i},()=>t).flat(),3)),r.setAttribute(`aGlow`,new w(Array.from({length:i},()=>n).flat(),4)),r.deleteAttribute(`uv`),r}var Q=(e,t,n,r,i,a,o=Z,s=r_)=>o_(new v(e,t,n).translate(r,i,a),o,s),s_=(e,t,n)=>new j({uniforms:{...e,...t,uHeld:n},vertexShader:e_,fragmentShader:cg,side:2});function c_(e,t){let n=s_(e,t,{value:0}),r=(e,t,n,r)=>{let i=new ot(e.map(e=>new P(e.x,e.y,e.z)),!1,`centripetal`);return o_(new nt(i,Math.ceil(i.getLength()/n),t,r),t>.8?t_:Z)},i=oa.flatMap(e=>{let t=to(e);if(!t)return[];let n=[{x:e,y:128,z:838},...t.map(e=>({x:e.x,y:e.y-3.4,z:e.z})),{x:t.at(-1).x,y:-34,z:1118}];return[-1.6,1.6].map(e=>r(n.map(t=>({...t,x:t.x+e})),.85,9,7))}),a=new ae,o=[];for(let[e,t,i]of[[lo(),0,.3],[uo(),3,.42]]){a.add(new B(s([r(e.points.map(e=>({...e,y:.12})),i,7,5)]),n));let c=new ot(e.points.map(e=>new P(e.x,e.y,e.z)),!1,`centripetal`),l=Math.round(c.getLength()/24);for(let e of c.getSpacedPoints(l))o.push(e.x,.75,e.z,.7,.5,.7,0,t)}return a.add(rh(e,t,{rows:new Float32Array(o)})),{moored:new B(s(i),n),afloat:a}}function l_(e,t){let{tall:n,hinge:r}=W,i={value:0},a=s_(e,t,i),o=[Q(26,5,16,0,1,0,t_),Q(20,3,11,0,4.5,0)];for(let e of[-1,1]){for(let t=0;t<5;t++)o.push(Q(4.6-t*.45,10,7.5-t*.8,e*(6.1-t*.35),8+t*8.4,-.12*t,t%2?Z:t_));o.push(Q(.5,34,.5,e*8.9,21,2.6,n_),Q(.7,.7,.7,e*4.8,48,0,Z,a_)),o.push(o_(new y(3.4,3.4,3,20).rotateZ(Math.PI/2).translate(e*4.6,r,0),n_))}for(let e=0;e<4;e++)o.push(o_(new et(3.4-e*.7,.24,8,36).translate(0,7.2,-8.2-e*.12),Z,i_));o.push(o_(new an(.75,16,10).translate(0,7.2,-8.6),Z,i_));let c=new B(s(o),a),l=[Q(4.6,n,1.3,0,n/2,0,n_),Q(5.4,7,2.2,0,2.5,0,t_),Q(3.4,6,4.5,0,-4,0,Z)];for(let e=0;e<4;e++)l.push(Q(4.9,1,1.7,0,10+e*8,0,Z));for(let e of[-1,1])l.push(Q(.3,n-6,.5,e*2.45,n/2+3,0,Z,[5,1.9,.35,0]));let u=new B(s(l),a);u.position.y=r;let d=new ae;return d.add(c,u),d.position.set(W.at.x,W.at.y,W.at.z),{object:d,blade:u,uHeld:i}}var u_=`
uniform float uCalm;
const vec2 COMES = vec2(0.26, -0.9656);          // the way the great train runs, in the design's plane
const float LONG = 330.0;
/** Turns of the great train that have passed a place: whole at each crest. */
float turns(vec2 q, float t) { return (sqrt(9.81 * 6.2832 / LONG) * t - 6.2832 / LONG * dot(COMES, q) - (n3(vec3(q * 0.0010, 2.0)) - 0.5) * 16.0) / 6.2832; }
/** Seven waves or so come big, then the sea draws breath. */
float bunch(vec2 q, float t) { return rng(n3(vec3((q - COMES * t * 11.0) * 0.0013, 5.0)), 0.36, 0.62, 0.35, 1.3); }
/** Height of the trains, metres. Crests are sharper than troughs. */
float surge(vec2 q, float t) {
  float a = 0.5 + 0.5 * cos(6.2832 * turns(q, t));
  float bend = (n3(vec3(q * 0.0017, 9.0)) - 0.5) * 14.0;
  float b = 0.5 + 0.5 * cos(0.0331 * dot(vec2(-0.17, -0.985), q) - 0.570 * t + bend);
  float c = 0.5 + 0.5 * cos(0.0571 * dot(vec2(0.58, -0.814), q) - 0.748 * t - bend * 1.3);
  float high = (pow(a, 2.4) - 0.34) * 31.0 * bunch(q, t) + (pow(b, 1.8) - 0.4) * 11.0 + (pow(c, 1.5) - 0.42) * 4.5;
  return high * mix(1.0, 0.5, uCalm);
}
`,d_=`
uniform float uReflect;
uniform float uTime;
${Y}
${u_}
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
`,e1=`
${u}
${i}
${Y}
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
  // Red water beaten white: grey sky on it from above, the red of the sea through it, the city's lamps from below as it comes down.
  float under = clamp((620.0 - vP.y + uSunk) / 260.0, 0.0, 1.0) * smoothstep(-160.0, 120.0, vP.z);
  float thick = smoothstep(0.42, 0.62, n + whole * 0.4);
  // Cloud light, most of its blue taken by the iron in the water.
  vec3 grey = mix(vec3(dot(uAmb, vec3(0.3, 0.55, 0.15))), uAmb, 0.3) * 2.8 + 0.10;
  vec3 col = mix(vec3(0.34, 0.075, 0.065), vec3(0.64, 0.55, 0.52), thick * (1.0 - 0.5 * age)) * grey + vec3(0.05, 0.006, 0.008) * (1.0 - thick) + uCity * 0.16 * under;
  // Lit by the rift in the cloud on its upper side.
  col *= 0.72 + 0.5 * clamp(vUv.y * 0.6 + 0.4 + (n - 0.5) * 2.0, 0.0, 1.0);
  gl_FragColor = vec4(airPath(col, vP) * a, a);
}
`,t1=30,n1=56;function r1(e,t,n){let r=1680,i=nh(new un(1,1),r),a=77,o=()=>(a=a*48271%0x7fffffff)/0x7fffffff,s=Float32Array.from({length:r*4},(e,t)=>t%4?o():-790+1580*(Math.floor(t/4/n1)+o())/t1);i.setAttribute(`iSeed`,new A(s,4)),i.setAttribute(`iMore`,new A(Float32Array.from({length:r*4},o),4));let c=new B(i,new j({uniforms:{...e,...t,uCalm:n},vertexShader:d_,fragmentShader:e1,...lh}));return c.frustumCulled=!1,c.renderOrder=11,c}function i1(e){let t=new te(Uint16Array.from(ic(e),dn.toHalfFloat),e.n,e.n,C,se);return t.wrapS=t.wrapT=ie,t.magFilter=ct,t.minFilter=rt,t.generateMipmaps=!0,t.needsUpdate=!0,t}var a1=`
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
`,o1=`
uniform float uTime;
${Y}
${u_}
uniform float uLevel;
${a1}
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
`,s1=`
${u}
${i}
${Y}
${u_}
${a1}
varying vec2 vAt;
varying float vZ;
varying float vOff;
varying float vNear;
float heightAt(vec2 q, vec2 dx, vec2 dy) { return (textureGrad(uSwell0, uv0(q), dx * uRun0.z, dy * uRun0.z).x + textureGrad(uSwell1, uv1(q), dx * uRun1.z, dy * uRun1.z).x) * 0.55 + surge(q, uTime); }
float lump(vec3 q, float seen) {
  float h = heave(q) + (m3(q * 0.19) - 0.5) * 9.0;
  if (seen > 0.0) h += ((n3(q * 0.5) - 0.5) * 3.2 + (m3(q * 1.4) - 0.5) * 0.9) * seen;
  return h;
}
void main() {
  if (vOff < 0.0) discard;
  vec2 dx = dFdx(vAt), dy = dFdy(vAt);
  float px = max(length(dx), length(dy));
  float e = max(3.0, px);
  float h0 = heightAt(vAt, dx, dy);
  vec2 g = vec2(heightAt(vAt + vec2(e, 0.0), dx, dy) - h0, heightAt(vAt + vec2(0.0, e), dx, dy) - h0) / e;
  float crest = clamp((vZ + 11.0) / 34.0, 0.0, 1.0);
  float fold = textureGrad(uSwell0, uv0(vAt), dx * uRun0.z, dy * uRun0.z).w + textureGrad(uSwell1, uv1(vAt), dx * uRun1.z, dy * uRun1.z).w;
  float foam = min(fold * 1.5, 1.4) + vNear * 1.1 + 0.25 * exp(-vOff / 60.0);
  // Along and across the wind; the wrinkles run with the waves under them.
  vec3 q3 = drift(vAt);
  vec2 q = q3.xy;
  float al = dot(q, vec2(0.55, -0.83)), ac = dot(q, vec2(0.83, 0.55));
  // Lumps the size of a boat, humps the size of a man: heights in metres, lit by their slope.
  float seen = 1.0 - smoothstep(0.8, 6.0, px);
  float l0 = lump(q3, seen);
  vec2 bump = vec2(lump(q3 + vec3(0.7, 0.0, 0.0), seen), lump(q3 + vec3(0.0, 0.7, 0.0), seen)) - l0;
  // Foam heaps on the lumps where the waves fold, is pitted and torn there, and trails off downwind in threads.
  float heap = n3(vec3(al * 0.05, ac * 0.13, 2.0 + uTime * 0.05)) * 0.6 + n3(vec3(al * 0.16, ac * 0.42, 4.0)) * 0.4;
  float pits = 0.5;
  if (px < 3.0) {
    pits = n3(q3 * 0.8 + 3.0) * 0.45 + m3(q3 * 2.1) * 0.35 + n3(q3 * 5.3) * 0.2;
    pits = mix(0.5, 0.5 + (pits - 0.5) * 3.2, 1.0 - smoothstep(0.5, 3.0, px));
  }
  float whole = clamp(foam * 0.75 + 0.85 * smoothstep(0.3, 0.85, crest) + l0 * 0.08 - 0.1, 0.0, 1.0);
  float f = smoothstep(0.0, 0.24, heap - (0.60 - 0.24 * whole) + (pits - 0.5) * 0.22);
  f *= mix(smoothstep(0.30, 0.56, pits), 1.0, 0.2 + 0.4 * f);
  float thread = n3(vec3(al * 0.012, ac * 0.16, 0.0)) * 0.6 + n3(vec3(al * 0.05, ac * 0.5, 4.0)) * 0.4;
  f = max(f, smoothstep(0.55, 0.68, thread) * smoothstep(0.42, 0.62, pits) * 0.3 * crest);
  // Long rows the gale has combed over the backs of the swells, broken where a wave has just turned them under.
  float row = n3(vec3(al * 0.0035, ac * 0.050, 11.0)) * 0.6 + n3(vec3(al * 0.011, ac * 0.17, 13.0)) * 0.4;
  float worn = mix(0.55, smoothstep(0.30, 0.66, pits * 0.6 + thread * 0.4), 1.0 - smoothstep(2.0, 9.0, px));
  f = max(f, smoothstep(0.53, 0.66, row) * worn * mix(0.52, 0.26, uCalm) * (0.45 + 0.55 * crest));
  // Backwash curls along the hull, then tears into the wind.
  float wash = vOff + 3.5 * heap + 1.8 * sin(al * 0.04 - uTime * 1.25);
  float fringe = (1.0 - smoothstep(1.5, 9.0, wash)) * smoothstep(0.24, 0.65, pits + 0.25 * thread);
  f = max(f * 0.68, fringe * 0.9);
  float gust = rng(n3(vec3(al * 0.0045, ac * 0.010, 7.0)), 0.44, 0.60);
  g += bump / 0.7 * (0.7 + 0.6 * f);
  vec3 n = normalize(vec3(-g.x, 1.0, g.y));
  vec3 v = -eyeTo();
  float lit = rng(crest + l0 * 0.06, 0.25, 1.0);
  vec3 body = mix(vec3(0.012, 0.0018, 0.0024), vec3(0.11, 0.010, 0.010), lit);
  vec3 alb = mix(body, vec3(0.42, 0.27, 0.27) * mix(0.45, 1.1, clamp(pits * 1.6 - 0.3, 0.0, 1.0)), f);
  // The moon in its rift, the grey light under the cloud over open water, and the sky itself.
  vec3 light = vec3(0.45, 0.62, 1.0) * mix(9.0, 1.5, uCalm) * max(dot(n, vec3(-0.6, 0.62, -0.5)), 0.0) * 0.318 + vec3(0.80, 0.86, 1.0) * 3.4 * max(dot(n, vec3(-0.93, 0.20, -0.18)), 0.0) * 0.318 + uAmb;
  vec3 col = alb * light;
  col += mix(mix(vec3(0.03, 0.001, 0.002), vec3(0.34, 0.018, 0.018), lit * lit), vec3(0.60, 0.22, 0.21), f) * 0.07;
  float rough = mix(0.10, 0.6, f) + gust * 0.22;
  // Broken water never comes near a full mirror: some of every patch faces the eye.
  float F = 0.02 + 0.2 * pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 5.0);
  vec3 r = reflect(-v, n);
  r.y = abs(r.y);
  col += F * (1.0 - 0.8 * f) * (1.0 - 0.45 * gust) * skyThrough(panoAt(r, 3.0 + rough * 4.0), vP, r);
  gl_FragColor = vec4(airPath(col, vP), 1.0);
}
`;function c1(e,t){let[n,r]=tc,i=e=>({value:{x:Math.cos(e.turn),y:Math.sin(e.turn),z:1/e.length,w:0}}),a=e=>({value:new lt(Math.cos(nc-e.turn),Math.sin(nc-e.turn))}),o={uSwell0:{value:i1(n)},uSwell1:{value:i1(r)},uRun0:i(n),uRun1:i(r),uWay0:a(n),uWay1:a(r),uCalm:{value:0},uLevel:{value:480}},s=[],c=[];for(let e=0;e<=214;e++)for(let t=0;t<=288;t++)s.push(e/214,t/288*Math.PI*2);for(let e=0;e<214;e++)for(let t=0;t<288;t++){let n=e*289+t;c.push(n,n+288+1,n+288+2,n,n+288+2,n+1)}let l=new E;l.setAttribute(`aRing`,new w(s,2)),l.setAttribute(`position`,new w(new Float32Array(s.length/2*3),3)),l.setIndex(c);let u=new B(l,new j({uniforms:{...e,...t,...o},vertexShader:o1,fragmentShader:s1,side:2}));return u.material.userData.small=!0,u.frustumCulled=!1,{mesh:u,uCalm:o.uCalm,update(e,t,i){u.visible=t.y>200,o.uRun0.value.w=e*n.speed,o.uRun1.value.w=e*r.speed,o.uCalm.value=i}}}var l1=32;function u1(e,t){let n=new DataView(t);return Array.from({length:t.byteLength/l1},(t,r)=>{let i=r*l1,a=e=>[e(0),e(1),e(2)],o=n.getUint8(i+27);return{part:e[n.getUint8(i+26)],at:a(e=>n.getFloat32(i+e*4,!0)),turn:[...a(e=>n.getInt16(i+12+e*2,!0)/32767),n.getInt16(i+18,!0)/32767],size:a(e=>n.getUint16(i+20+e*2,!0)/8192),tile:[n.getUint16(i+28,!0),n.getUint16(i+30,!0)],texels:o>249?0:o,hour:o===251?`before`:o===252?`after`:`both`}})}var d1=`/cyberworlds/archive/`;function e0(){let e=[],t=[];for(let n=0;n<3;n++)e.push(n,0,0,n,1,0,n,1,1,n,0,1),t.push(...[0,1,2,0,2,3].map(e=>e+n*4));return{corner:new g(new Float32Array(e),3),index:new g(new Uint16Array(t),1)}}async function t0(e){let t=await fetch(e);if(!t.ok)throw Error(`${e}: ${t.status}`);let n=await t.arrayBuffer(),r=new Uint8Array(n,0,2);return r[0]!==31||r[1]!==139?n:new Response(new Blob([n]).stream().pipeThrough(new DecompressionStream(`gzip`))).arrayBuffer()}var n0=e=>new cn().loadAsync(d1+e).then(e=>(e.flipY=!1,e.wrapS=e.wrapT=it,e.minFilter=e.magFilter=ct,e.generateMipmaps=!1,e.needsUpdate=!0,e)),r0=e=>new dt(new P(...e.at),e.r);async function i0(){let[e,t,n,r,i,a,o]=await Promise.all([fetch(`${d1}world.json`).then(e=>e.json()),t0(`${d1}world.bin.gz`),fetch(`${d1}kit.json`).then(e=>e.json()),t0(`${d1}kit.bin.gz`),t0(`${d1}places.bin.gz`),n0(`light-before.webp`),n0(`light-after.webp`)]),s=new DataView(t),{corner:c,index:l}=e0(),u=e.chunks.map(e=>{let t=new Float32Array(e.count*3),n=new Float32Array(e.count*4),r=new Uint16Array(e.count*2),i=new Uint8Array(e.count*4);for(let a=0,o=e.first*28;a<e.count;a++,o+=28){for(let e=0;e<3;e++)t[a*3+e]=s.getFloat32(o+e*4,!0),n[a*4+e]=s.getUint16(o+12+e*2,!0);n[a*4+3]=s.getInt16(o+18,!0),r[a*2]=s.getUint16(o+20,!0),r[a*2+1]=s.getUint16(o+22,!0);for(let e=0;e<4;e++)i[a*4+e]=s.getUint8(o+24+e)}let a=new on;return a.setAttribute(`aCorner`,c),a.setAttribute(`position`,c),a.setIndex(l),a.setAttribute(`iAt`,new A(t,3)),a.setAttribute(`iSize`,new A(n,4)),a.setAttribute(`iTile`,new A(r,2)),a.setAttribute(`iKind`,new A(i,4)),a.instanceCount=e.count,a.boundingSphere=r0(e),{...e,geometry:a}}),d=e.boxes*28,f=e.meshes.map(e=>{let n=new Uint16Array(e.verts*4),r=new Int8Array(e.verts*4),i=new Uint16Array(e.verts*2),a=new Uint16Array(e.verts*2);for(let t=0;t<e.verts;t++,d+=20){for(let e=0;e<3;e++)n[t*4+e]=s.getUint16(d+e*2,!0),r[t*4+e]=s.getInt8(d+8+e);n[t*4+3]=s.getUint8(d+6);for(let e=0;e<2;e++)i[t*2+e]=s.getUint16(d+12+e*2,!0),a[t*2+e]=s.getUint16(d+16+e*2,!0)}let o=new Uint32Array(t.slice(d,d+e.tris*12));d+=e.tris*12;let c=new E;return c.setAttribute(`aPos`,new g(n,4)),c.setAttribute(`position`,c.getAttribute(`aPos`)),c.setAttribute(`aNormal`,new g(r,4,!0)),c.setAttribute(`aUv`,new g(i,2)),c.setAttribute(`aLight`,new g(a,2)),c.setIndex(new g(o,1)),c.boundingSphere=r0(e),{...e,geometry:c,place:{min:e.min,step:e.step,uvMin:e.uvMin,uvStep:e.uvStep}}}),p=e.lamps.map(({group:e,count:n})=>{let r=new Float32Array(t.slice(d,d+n*32));return d+=n*32,{group:e,rows:r}}),m=f.find(e=>e.group===`arm`);if(m&&(m.geometry.setAttribute(`aThen`,new g(new Float32Array(t.slice(d,d+m.verts*12)),3)),d+=m.verts*12,m.geometry.setAttribute(`aThenNormal`,new g(new Int8Array(t.slice(d,d+m.verts*4)),4,!0)),d+=m.verts*4),d!==t.byteLength)throw Error(`world.bin does not match world.json: read ${d} of ${t.byteLength} bytes`);return{info:e,bin:t,kit:{info:n,bin:r,places:u1(e.places,i)},boxes:u,meshes:f,lamps:p,light:{before:a,after:o}}}var a0={pump:0,wheel:0,gaze:0,blade:0,held:0,rings:[]},o0=900,s0=2350,c0=(e,t,n)=>{let r=Math.min(1,Math.max(0,(n-e)/(t-e)));return r*r*(3-2*r)},l0=e=>({low:e.haze.glow??[0,0,0],high:e.veil?.glow??[0,0,0],k0:e.haze.extinction[0],k1:e.veil?.extinction[0]??0,height:e.haze.height,ambient:e.ambient}),$=(e,t,n)=>e+(t-e)*n,u0=(e,t,n)=>[$(e[0],t[0],n),$(e[1],t[1],n),$(e[2],t[2],n)],d0=(e,t,n)=>({low:u0(e.low,t.low,n),high:u0(e.high,t.high,n),k0:$(e.k0,t.k0,n),k1:$(e.k1,t.k1,n),height:$(e.height,t.height,n),ambient:u0(e.ambient,t.ambient,n)});function ev({box:e},t){let[n,r,i]=[0,1,2].map(n=>Math.max(e.min[n]-t.getComponent(n),t.getComponent(n)-e.max[n],0));return 1-c0(0,1,Math.hypot(n,r,i)/e.soft)}var tv=l0(or),nv=l0(d(or,`after`,null)),rv=class e{group;voyager;info;files;air;own;parts;beam;sea;kit;scenery;lift=0;city=0;constructor(e,t,n,r,i,a,o,s,c,l){this.group=e,this.voyager=t,this.info=n,this.files=r,this.air=i,this.own=a,this.parts=o,this.beam=s,this.sea=c,this.kit=l,this.scenery={group:e,singlePass:!0,shell:[e],bounds:new dt(new P(0,400,0),7e3),basin:[0,1e9,0,26],mirrorBelow:440,mirrors:e=>l.mirrored(e),rough:!0}}static async load(t,r){let[i,a]=await Promise.all([i0(),l.load(t)]),o={uLive:{value:1},uFront:{value:0},uAfter:{value:0},uPower:{value:1},uPumps:{value:0},uSwing:{value:0},uLift:{value:0},uSunk:{value:0},uWheels:{value:new N},uGuest:{value:new P},uDraw:{value:new N(ns.at.x,ns.at.z,ns.draws,0)},uRing:{value:[new N,new N]},uRung:{value:new lt},uCity:{value:new T(.5,.21,.07)},uCloud:{value:cf()}},s=new ae,c=[],u=[],d=[],f=(e,t)=>{s.add(e),t.group.startsWith(`near:`)&&c.push({object:e,at:new P(...t.at),r:t.r}),t.group===`after`&&u.push(e),t.group.startsWith(`veil:`)&&d.push(e)},p=[...i.info.matter,...of.filter(e=>!i.info.matter.includes(e))],m=ip(t,o,p,i.info.atlas,i.light,r);for(let e of i.boxes){let t=new B(e.geometry,e.group===`lift`?m.lifts:m.boxes);e.group===`lift`&&(t.frustumCulled=!1),f(t,e)}for(let e of i.meshes){let n=e.group.startsWith(`veil:`)?eg(t,o,e):new B(e.geometry,m.mesh(e.place,e.group===`arm`?`SWINGS`:e.group===`near:pumps`?`WHEELS`:void 0));e.group===`arm`&&(n.frustumCulled=!1),f(n,e)}for(let e of i.lamps){let n=rh(t,o,e);s.add(n),e.group===`after`&&u.push(n)}let h=sh(i.info),g={uNearAt:{value:[]},uNearHue:{value:[]}},_=new cm(i.kit,i.info,h,p,(e,t)=>m.kit(e,t,g,{double:!e.name.startsWith(`block`),lives:/^(person|craft|boat)/.test(e.name)}),t.uPxPerRad);g.uNearAt.value=_.lampAt,g.uNearHue.value=_.lampHue;let v=ud(t);s.add(_.object,ch(t,h),v.group,ig(t,o,{...i.info,cards:[...i.info.cards,...v.vents]}));let y=dg(t,o,i.info),b=sg(t,o,new P(.8,.544,.256)),x=c1(t,o),S=l_(t,o),C=c_(t,o);return s.add(S.object,C.moored,C.afloat,y,b.mesh,x.mesh,r1(t,o,x.uCalm)),s.add(a.object,n(t)),new e(s,a,i.info,{info:i.info,bin:i.bin,kit:i.kit.info,places:i.kit.places},t,o,{near:c,after:u,before:d,spouts:y,breaker:S,afloat:C.afloat},b,x,_)}update(e,t){let n=t.position,{own:r,parts:i,info:a}=this,{time:o,after:s,voyager:c}=e,l=c0(0,.35,s),u=c0(.25,.6,s),d=c0(.4,.8,s),f=c0(.62,1,s);this.lift=26*u,this.city=d,this.group.position.y=this.lift,i.afloat.position.y=-this.lift,r.uLift.value=this.lift,r.uSunk.value=this.lift,r.uFront.value=l*s0,r.uAfter.value=d,r.uLive.value=1+1.3*d,r.uPower.value=1-u,r.uPumps.value=u,r.uSwing.value=f,r.uCity.value.setRGB(.5,.21,.07).multiplyScalar(1+.8*d);for(let e of i.after)e.visible=u>0;for(let e of i.before)e.visible=u<1;i.spouts.visible=u>0;let{at:p,to:m,after:h}=a.lamp,g=new P(...u0(p,h.at,f)).addScaledVector(new P(...lf),new P(...p).distanceTo(new P(...h.at))*Math.sin(Math.PI*f)),_=new P(...u0(m,h.to,f)).normalize(),{pump:v,wheel:y,gaze:b,blade:x,held:S,rings:C}=e.organs??a0;if(b>.001){let e=new P(c.x,c.y,c.z).sub(g);_.lerp(e.clone().normalize(),b*b*(3-2*b)).normalize(),this.beam.aim(g,_,$(1300,Math.max(e.length()*1.5,1300),b),$(.25,.07,b))}else this.beam.aim(g,_,$(1300,5200,f),$(.25,.06,f));r.uWheels.value.set(y,y*u,y*1.1*u,y*.94*u),r.uDraw.value.w=.93*v*(1-u),r.uRing.value.forEach((e,t)=>e.set(C[t]?.x??0,C[t]?.y??0,C[t]?.z??0,C[t]?.reach??0)),r.uRung.value.set(C[0]?.gain??0,C[1]?.gain??0),i.breaker.blade.rotation.x=x,i.breaker.uHeld.value=S;let w=n.clone();w.y-=this.lift;let T=d0(tv,nv,d),ee=[0,0,0,0];for(let e of sr){let t=ev(e,w)*(1-.6*d);t<=0||(T=d0(T,{...T,low:e.low??T.low,high:e.high??T.high,k0:e.k0,k1:e.k1,height:e.height},t),e.shelter.forEach((e,n)=>ee[n]=$(ee[n],e,n<3?1:t)))}let E=this.air;E.uB0.value.setScalar(T.k0),E.uB1.value.setScalar(T.k1),E.uH0.value=T.height,E.uGlow0.value.setRGB(...T.low),E.uGlow1.value.setRGB(...T.high),E.uAmb.value.setRGB(...T.ambient),E.uShelter.value.fromArray(ee);let D=this.voyager.object;D.position.set(c.x,c.y,c.z),D.rotation.set(c.pitch,c.heading,c.bank,`YXZ`),this.voyager.apply(c.pose);for(let e of i.near)e.object.visible=e.at.distanceTo(w)-e.r<o0;return this.sea.update(o,w,d),r.uGuest.value.copy(D.position).setY(D.position.y+this.lift),this.kit.update(t,w,o,s),!1}},iv=25,av=class{was;owed=F();step(e,{at:t,vel:n},r,i){let a=e.position;if(this.was&&!r&&!this.was.staged){let e=R(a,this.was.eye),r=R(e,R(t,this.was.at)),o=iv*i;L(r)>o&&L(e)>o+L(n)*i&&(this.owed=R(this.owed,k(r,1-o*.2/L(r))))}this.was={eye:a,at:{...t},staged:r},this.owed=k(this.owed,Math.exp(-3.5*i)),e.position=z(a,this.owed)}},ov=d(or,`after`,null),sv=1400,cv=async(e,t,n)=>{let r=new c(e,{...f[t],shaftSteps:0,volume:.02,shadowMap:16,turns:!0,reflection:.35}),i=await rv.load(r.shared,t===`medium`),a=function(e){let t=is(e);return ne(t,od(t))}(i.files),o=n?ld(a,n):sd(a);return ee(a,o,de,ln),r.setWorld(d(or,`storm`,null),i.scenery),new lv(a,o,r,i)},lv=class{world;state;pipeline;stage;sights=[{x:1167,y:850,z:622},{x:0,y:605,z:0}];pilot=er({x:0,y:0,z:0},9,`#70fff2`);steady=new av;lifted;constructor(e,t,n,r){this.world=e,this.state=t,this.pipeline=n,this.stage=r,this.lifted=t.scene.risen,r.scenery.group.add(this.pilot.group)}get ready(){return this.pipeline.ready}get moved(){return this.state.scene.risen}stepped(e,t,n,r){return this.lifted!==this.moved&&(this.lifted=this.moved,this.steady=new av),this.steady.step(e,this.state.voyager,!!this.state.shot,r),e}organs(){let{scene:e,angles:t,ears:n,time:r}=this.state,{pump:i,wheel:a,gaze:o,rings:s,risen:c}=e;return{pump:i,wheel:a,gaze:o,blade:t.get(`blade`)??0,held:Math.min(1,(n.get(`breaker`)?.held??0)/8),rings:s.map(e=>({...e.at,y:e.at.y-c,reach:(r-e.born)*sv,gain:r<e.born?0:e.gain*Math.exp((e.born-r)/1.4)}))}}draw({camera:n,eye:r,pose:i,dt:a}){let{stage:o,pipeline:s}=this,{voyager:c,scene:l}=this.state,{at:u,lie:d}=c;t(n,r,o.lift-l.risen),o.update({time:l.clock,after:l.after,organs:this.organs(),voyager:{x:u.x,y:u.y-l.risen,z:u.z,...e(d),pose:i}},n),t(n,r,o.lift-l.risen);let f=td(this.world.plan,this.state),{group:p}=this.pilot;if(p.visible=!!f,f){let{x:e,y:t,z:r}=f.at;p.position.set(e,t-l.risen+13,r),p.quaternion.copy(n.quaternion),p.scale.setScalar(1+Math.min(2,n.position.distanceTo(p.position)/870)),this.pilot.update(l.clock,0,!0)}s.turn(ov.sky,o.city,1-.7*o.city),o.voyager.light(s.renderer,s.scene),s.render(n,l.clock,a,{x:u.x,z:u.z,heading:Math.atan2(d.fwd.z,d.fwd.x),onWater:c.body.touching===`water`,halfLength:2.5})}save(e){return cd(this.state,e)}};export{lv as Archive,cv as open};