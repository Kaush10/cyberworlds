import{$n as e,$t as t,An as n,At as r,Bn as i,Bt as a,Cn as o,Ct as s,Dn as c,Dt as l,En as u,Et as d,Fn as f,Gn as p,Gt as m,Hn as h,Ht as g,I as _,K as v,Kn as y,Kt as b,Ln as x,Lt as S,Mn as ee,Mt as C,Nn as te,Nt as ne,On as re,Qn as w,Qt as ie,Rn as T,Rt as ae,Sn as E,St as oe,Tn as se,Un as ce,Vn as le,W as D,Wn as ue,Wt as de,Xn as O,Xt as k,Yn as et,Yt as A,_n as tt,_r as j,a as nt,an as rt,ar as it,bn as at,br as M,bt as ot,c as st,cr as ct,dn as lt,en as ut,er as N,fn as dt,gn as P,gr as F,hn as en,hr as I,i as tn,in as nn,ir as rn,jn as an,jt as L,kn as on,l as sn,ln as cn,lr as ln,mn as R,mr as un,n as dn,nn as er,o as tr,on as nr,or as rr,pn as z,pr as ir,qn as ar,r as or,rn as sr,sn as cr,t as lr,un as ur,ur as dr,vn as B,vr as ei,wn as V,wt as ti,xn as ni,xt as ri,yn as ii,zn as ai,zt as oi}from"./index-CuMlng-9.js";function si(e,{position:t,look:n,up:r,fov:i},a=0){e.position.set(t.x,t.y+a,t.z),e.up.set(r.x,r.y,r.z),e.lookAt(n.x,n.y+a,n.z),e.fov=i,e.updateProjectionMatrix()}var ci=new E,li=new F,ui=new F,di=new F,ea=new g;function ta({fwd:e,up:t}){li.set(-e.x,-e.y,-e.z).normalize(),ui.set(t.x,t.y,t.z).cross(li).normalize();let{x:n,y:r,z:i}=ea.setFromRotationMatrix(ci.makeBasis(ui,di.crossVectors(li,ui),li),`YXZ`);return{heading:r,pitch:n,bank:i}}function na(e,t){let n=t?e.hours?.[t]:void 0;if(!n)return e;let{sun:r,haze:i,water:a,grade:o,...s}=n;return{...e,...s,sun:{...e.sun,...r},haze:{...e.haze,...i},water:{...e.water,...a},grade:{...e.grade,...o}}}function ra(e,t,n){let r=(e,t)=>e+(t-e)*n,i=(e,t)=>[r(e[0],t[0]),r(e[1],t[1]),r(e[2],t[2])],[a,o]=[e.grade,t.grade];return{...e,sun:{...e.sun,color:i(e.sun.color,t.sun.color),disc:r(e.sun.disc,t.sun.disc)},ambient:i(e.ambient,t.ambient),ground:i(e.ground,t.ground),haze:{...e.haze,extinction:i(e.haze.extinction,t.haze.extinction),height:r(e.haze.height,t.haze.height),albedo:i(e.haze.albedo,t.haze.albedo),g:r(e.haze.g,t.haze.g),glow:i(e.haze.glow??[0,0,0],t.haze.glow??[0,0,0])},sky:{...e.sky,gain:r(e.sky.gain,t.sky.gain),tint:i(e.sky.tint??[1,1,1],t.sky.tint??[1,1,1]),grey:r(e.sky.grey??0,t.sky.grey??0)},water:{...e.water,scatter:i(e.water.scatter,t.water.scatter),ripple:r(e.water.ripple,t.water.ripple)},bake:r(e.bake,t.bake),grade:{...a,exposure:r(a.exposure,o.exposure),contrast:r(a.contrast,o.contrast),saturation:r(a.saturation,o.saturation),shadows:i(a.shadows,o.shadows),highlights:i(a.highlights,o.highlights),bloom:r(a.bloom,o.bloom),vignette:r(a.vignette,o.vignette)}}}var ia={kind:`rain`,density:.35,speed:9,wind:[1.5,.6],streak:.07,size:.012},aa={radius:4,spread:.16,height:260,rise:3.2,wind:[2.2,.8],albedo:[.11,.105,.1],opacity:.75},oa=(e,t)=>[e[0]*t,e[1]*t,e[2]*t],sa={rain:e=>({sky:{...e.sky,grey:.6,tint:[.75,.77,.8]},weather:{falls:[ia],plumes:e.weather?.plumes??[]},haze:{extinction:oa(e.haze.extinction,5),height:Math.max(e.haze.height,400),albedo:[.78,.8,.82],g:.5},water:{rain:1.5,ripple:Math.max(e.water.ripple,.08)},sun:{color:oa(e.sun.color,.35)},grade:{saturation:e.grade.saturation*.8}})};function ca(e,t,n){let r=na(e,t),i=n?sa[n]:void 0;return i?na({...r,hours:{[n]:i(r)}},n):r}function la(e){let t=Math.cos(e.elevation);return[t*Math.cos(e.azimuth),Math.sin(e.elevation),t*Math.sin(e.azimuth)]}var ua={high:{name:`high`,scale:1,msaa:4,reflection:.5,floor:.4,volume:.25,shaftSteps:24,wakeCells:512,shadowMap:4096,bloomLevels:6,anisotropy:16,sea:{mirror:13,shade:4},surface:8,turns:!1},medium:{name:`medium`,scale:.5,msaa:4,reflection:.5,floor:.4,volume:.25,shaftSteps:12,wakeCells:256,shadowMap:2048,bloomLevels:5,anisotropy:4,sea:{mirror:9,shade:3},surface:2,turns:!0}},da=2;function eo(...e){for(let t of e)t.traverse(e=>e.layers.isEnabled(0)&&e.layers.enable(da))}function to(e){return e.layers.set(da),e}var no=64,H=5.2,ro=class{world=new ri(no,{type:k,generateMipmaps:!0,minFilter:R,magFilter:z});eye=new ne(.3,6e4,this.world);shade=new M(512,512,{type:k,format:et,minFilter:on,magFilter:on});shadeCam=new f(-5.2,H,H,-5.2,0,2*H);shadeScene=new e;side=-1;shadeMatrix=new E;constructor(e){this.eye.layers.set(da),this.shadeScene.add(e),this.shadeScene.matrixWorldAutoUpdate=!1}get picture(){return this.world.texture}get shadow(){return this.shade.texture}draw(e,t,n,r,i,a){let{eye:o,shadeCam:s}=this;o.coordinateSystem!==e.coordinateSystem&&(o.coordinateSystem=e.coordinateSystem,o.updateCoordinateSystem()),o.position.copy(n),o.updateMatrixWorld();let c=e.getRenderTarget(),l=e.autoClear;e.autoClear=!0;let u=0,d=0,f=0,p=0,m=0;a&&(u=a.uPxPerRad.value,d=a.uFloorOn.value,f=a.uSunDraw.value,p=a.uReflect.value,m=a.uPlane.value,a.uPxPerRad.value=no/2,a.uFloorOn.value=0,a.uSunDraw.value=0,a.uReflect.value=0,a.uPlane.value=0);for(let n=this.side<0?6:i;n>0;n--)this.side=(this.side+1)%6,e.setRenderTarget(this.world,this.side),e.render(t,o.children[this.side]);a&&(a.uPxPerRad.value=u,a.uFloorOn.value=d,a.uSunDraw.value=f,a.uReflect.value=p,a.uPlane.value=m),s.position.copy(n).addScaledVector(r,H),s.lookAt(n),s.updateMatrixWorld(),e.setRenderTarget(this.shade),e.render(this.shadeScene,s),this.shadeMatrix.multiplyMatrices(s.projectionMatrix,s.matrixWorldInverse),e.setRenderTarget(c),e.autoClear=l}};function io(e){let t=new o(new T(4e4,4e4).rotateX(-Math.PI/2),new N({uniforms:{...e},vertexShader:`varying vec3 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,fragmentShader:`
        ${D}
        varying vec3 vP;
        void main() {
          vec3 d = normalize(vP - cameraPosition);
          vec3 r = normalize(vec3(d.x, abs(d.y) + 0.08, d.z));
          float roof = roofCover(vP, r);
          vec3 above = panoAt(r, 4.0) * mix(vec3(1.0), vec3(0.03, 0.06, 0.045), roof);
          float F = 0.03 + 0.97 * pow(max(1.0 - abs(d.y), 0.0), 4.0);
          vec3 glitter = uSunCol * pow(max(dot(r, uSunDir), 0.0), 40.0) * 2.0 * shadowVis(vP + uSunDir * 3.0);
          vec3 body = skyAt(vP, vec3(0.0, 1.0, 0.0)) * vec3(0.010, 0.022, 0.020);
          gl_FragColor = vec4(hazeTo((above + glitter) * F + body, cameraPosition, vP), 1.0);
        }`}));return to(t),t.frustumCulled=!1,t}var ao=()=>{},oo=[],U=[];async function so(e,t,n,r){let i=await fetch(t);if(!i.ok)throw Error(`${i.status} for ${t}`);let a=await createImageBitmap(await i.blob(),{imageOrientation:n?`flipY`:`none`,premultiplyAlpha:`none`,colorSpaceConversion:`none`});return e.dispose(),e.image=a,e.needsUpdate=!0,r(e),e}function co(e,t={},n=ao){let r=new ln;if(r.flipY=!1,r.minFilter=R,r.anisotropy=t.anisotropy??1,t.repeat&&(r.wrapS=O),t.repeat===`both`&&(r.wrapT=O),t.srgb&&(r.colorSpace=w),t.blank!==void 0){let e=new OffscreenCanvas(1,1),n=e.getContext(`2d`);n.fillStyle=`rgb(${t.blank} ${t.blank} ${t.blank})`,n.fillRect(0,0,1,1),r.image=e,r.needsUpdate=!0}let i=()=>so(r,e,t.flipY??!1,n);if(t.late&&U)return{texture:r,come:new Promise((e,t)=>U.push(()=>i().then(e,t)))};let a=i();return oo.push(a),{texture:r,come:a}}function lo(e){return ao=e}async function uo(){for(;oo.length;){let e=oo;oo=[],await Promise.all(e)}}var es=new Map;function ts(e,t){es.set(e,t)}function ns(){let e=[...es].map(([e,t])=>({thing:e,material:t,own:e.material}));return es.clear(),t=>e.forEach(e=>e.thing.material=t?e.material:e.own)}var rs=null;function is(){let e=U??[];return U=null,rs??=(async()=>{for(let t of e)await t()})()}var W=256,as=220;function os(e){let t=7,n=()=>(t=t*16807%0x7fffffff)/0x7fffffff,r=new Float32Array(W*W),i=new Float32Array(W*W),a=(e,t,n)=>Float32Array.from({length:W},(r,i)=>n(2*Math.PI*e*i/W+t));for(let e=0;e<as;e++){let e=3*14**n(),t=((n()+n()+n())/1.5-1)*1.5,o=Math.round(e*Math.cos(t)),s=Math.round(e*Math.sin(t)),c=Math.hypot(o,s);if(c===0)continue;let l=n()*2*Math.PI,u=a(o,l,Math.cos),d=a(o,l,Math.sin),f=a(s,0,Math.cos),p=a(s,0,Math.sin);for(let e=0;e<W;e++)for(let t=0;t<W;t++){let n=u[t]*f[e]-d[t]*p[e];r[e*W+t]+=n*o/c,i[e*W+t]+=n*s/c}}let o=Math.sqrt(r.reduce((e,t,n)=>e+t*t+i[n]*i[n],0)/r.length),s=new Uint16Array(W*W*4);r.forEach((e,t)=>{let n=e/o,r=i[t]/o;s.set([n,r,n*n+r*r,1].map(ae.toHalfFloat),t*4)});let c=new S(s,W,W,p,k);return c.wrapS=c.wrapT=O,c.magFilter=z,c.minFilter=R,c.generateMipmaps=!0,c.anisotropy=e,c.needsUpdate=!0,c}var ss=e=>e*e*(3-2*e);function cs(e){return()=>{e|=0,e=e+0x6d2b79f5|0;let t=Math.imul(e^e>>>15,1|e);return(((t=t+Math.imul(t^t>>>7,61|t)^t)^t>>>14)>>>0)/4294967296}}function ls(e=256,t=8){let n=cs(11),r=[0,1,2,3].map(()=>{let e=new Float32Array(t*t);for(let t=0;t<e.length;t++)e[t]=n();return e}),i=new Uint8Array(e*e*4);for(let n=0;n<e;n++)for(let a=0;a<e;a++){let o=a/e*t,s=n/e*t,c=Math.floor(o),l=Math.floor(s),u=ss(o-c),d=ss(s-l);for(let o=0;o<4;o++){let s=r[o],f=(e,n)=>s[n%t*t+e%t|0],p=f(c,l)+(f(c+1,l)-f(c,l))*u,m=f(c,l+1)+(f(c+1,l+1)-f(c,l+1))*u;i[(n*e+a)*4+o]=Math.round((p+(m-p)*d)*255)}}let a=new S(i,e,e,p,ir);return a.wrapS=a.wrapT=O,a.magFilter=a.minFilter=z,a.needsUpdate=!0,a}var us=`
precision highp float;
uniform sampler2D uPrev;
uniform vec2 uShift;      // texels the grid moved since the last step
uniform float uCourant;   // (c dt / dx)^2
uniform float uTexel;
uniform vec2 uOrigin;     // world xz at the grid centre, after the move
uniform float uSize;
uniform vec4 uHull;       // x, z now; heading; half length
uniform vec4 uHullPrev;
uniform float uHullWidth;
uniform float uDepth;
uniform vec4 uDrop;       // x, z, radius, amount this step
varying vec2 vUv;

float footprint(vec2 p, vec4 h) {
  vec2 d = p - h.xy;
  vec2 f = vec2(cos(h.z), sin(h.z));
  float along = dot(d, f);
  float across = dot(d, vec2(-f.y, f.x));
  float a = along / h.w;
  float b = across / uHullWidth;
  return exp(-(a * a + b * b) * 2.0);
}

void main() {
  vec2 uv = vUv + uShift * uTexel;
  vec4 s = texture(uPrev, uv);
  float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
  float h = s.r * inside;
  float hp = s.g * inside;
  float l = texture(uPrev, uv - vec2(uTexel, 0.0)).r;
  float r = texture(uPrev, uv + vec2(uTexel, 0.0)).r;
  float d = texture(uPrev, uv - vec2(0.0, uTexel)).r;
  float u = texture(uPrev, uv + vec2(0.0, uTexel)).r;
  float hn = 2.0 * h - hp + uCourant * (l + r + d + u - 4.0 * h);
  // Lose energy slowly, and fast near the edge so nothing comes back from it.
  vec2 e = min(vUv, 1.0 - vUv);
  float edge = smoothstep(0.0, 0.12, min(e.x, e.y));
  hn *= mix(0.94, 0.9985, edge);
  vec2 p = uOrigin + (vUv - 0.5) * uSize;
  hn += uDepth * (footprint(p, uHullPrev) - footprint(p, uHull));
  vec2 dd = p - uDrop.xy;
  hn -= uDrop.w * exp(-dot(dd, dd) / (uDrop.z * uDrop.z));
  gl_FragColor = vec4(hn, h, 0.0, 1.0);
}
`,ds=`
uniform sampler2D uWake;
uniform vec4 uWakeInfo;    // xz of the grid's middle, its size in metres, one cell of it
float wakeHeight(vec2 xz, out vec2 grad) {
  vec2 uv = (xz - uWakeInfo.xy) / uWakeInfo.z + 0.5;
  grad = vec2(0.0);
  if (uv.x <= 0.0 || uv.y <= 0.0 || uv.x >= 1.0 || uv.y >= 1.0) return 0.0;
  float e = uWakeInfo.w;
  float h = textureLod(uWake, uv, 0.0).r;
  float hl = textureLod(uWake, uv - vec2(e, 0.0), 0.0).r;
  float hr = textureLod(uWake, uv + vec2(e, 0.0), 0.0).r;
  float hd = textureLod(uWake, uv - vec2(0.0, e), 0.0).r;
  float hu = textureLod(uWake, uv + vec2(0.0, e), 0.0).r;
  float fade = smoothstep(0.0, 0.12, min(min(uv.x, uv.y), min(1.0 - uv.x, 1.0 - uv.y)));
  grad = vec2(hr - hl, hu - hd) / (2.0 * uWakeInfo.z * e) * fade;
  return h * fade;
}
`,ec=`
/** Thin froth, as it lies on the water: a torn net whose holes open as it thins. */
float froth(vec2 x, float foot, float thick) {
  vec2 q = x * 0.42 + vec2(noiseAt(x * 0.21, foot * 0.21), noiseAt(x.yx * 0.23 + 3.0, foot * 0.23)) * 2.2;
  float a = noiseAt(q + vec2(0.05, 0.03) * uTime, foot * 0.42), b = noiseAt(q.yx * 1.31 + 5.0 - 0.04 * uTime, foot * 0.55);
  float web = 1.0 - abs(a - b) * 4.2;
  float fine = noiseAt(x * 2.3, foot * 2.3), broad = noiseAt(x * 0.9 + 11.0, foot * 0.9);
  float seen = 1.0 - smoothstep(0.7, 2.6, foot);
  float torn = smoothstep(1.02 - 0.95 * thick, 1.5 - 0.75 * thick, web * 0.55 + fine * 0.4 + broad * 0.35);
  return mix(thick * 0.5, torn, seen) * 0.86 * min(1.0, 9.0 * thick);
}
`,tc=class{cells;size;origin=new I;targets;material;scene=new e;camera=new f(-1,1,1,-1,0,1);cell;accumulator=0;prevHull=new j;hasPrev=!1;drops=[];step=1/60;constructor(e,t,n=8){this.cells=e,this.size=t,this.cell=t/e;let r=()=>new M(e,e,{type:k,format:p,minFilter:z,magFilter:z,depthBuffer:!1});this.targets=[r(),r()];for(let e of this.targets)e.texture.generateMipmaps=!1;this.material=new N({uniforms:{uPrev:{value:null},uShift:{value:new I},uCourant:{value:(n*this.step/this.cell)**2},uTexel:{value:1/e},uOrigin:{value:this.origin},uSize:{value:t},uHull:{value:new j},uHullPrev:{value:new j},uHullWidth:{value:.8},uDepth:{value:.1},uDrop:{value:new j}},vertexShader:`varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,fragmentShader:us,depthTest:!1,depthWrite:!1});let i=new o(new T(2,2),this.material);i.frustumCulled=!1,this.scene.add(i)}get texture(){return this.targets[0].texture}drop(e,t,n,r){this.drops.push({x:e,z:t,r:n,amount:r})}update(e,t,n,r,i,a,o){this.accumulator=Math.min(this.accumulator+t,this.step*4);let s=this.material.uniforms;for(;this.accumulator>=this.step;){this.accumulator-=this.step;let t=Math.round(n/this.cell)*this.cell,c=Math.round(r/this.cell)*this.cell,l=s.uShift.value;l.set((t-this.origin.x)/this.cell,(c-this.origin.y)/this.cell),(Math.abs(l.x)>this.cells/2||Math.abs(l.y)>this.cells/2)&&l.set(this.cells,this.cells),this.origin.set(t,c);let u=s.uHull.value;u.set(n,r,i,a),this.hasPrev&&o||this.prevHull.copy(u),s.uHullPrev.value.copy(this.prevHull),s.uDepth.value=.1+.06*ot(26,70,Math.hypot(n-this.prevHull.x,r-this.prevHull.y)/this.step),this.prevHull.copy(u),this.hasPrev=!0;let d=this.drops.shift();s.uDrop.value.set(d?.x??0,d?.z??0,d?.r??1,d?.amount??0),s.uPrev.value=this.targets[0].texture,e.setRenderTarget(this.targets[1]),e.render(this.scene,this.camera),this.targets.reverse()}}dispose(){for(let e of this.targets)e.dispose();this.material.dispose()}},nc=`
vec3 toned(vec3 c) { return c / (1.0 + max(c.r, max(c.g, c.b))); }
vec3 untoned(vec3 c) { return c / max(1.0 - max(c.r, max(c.g, c.b)), 1.0 / 1024.0); }
`,rc={plain:`toned(c.rgb)`,premultiplied:`c.a > 1e-3 ? toned(c.rgb / c.a) * c.a : toned(c.rgb)`,added:`toned(c.rgb * c.a)`,multiplied:`c.rgb`},ic=1024,ac=class{toned={value:0};known=new WeakSet;glows=new WeakSet;small=[];materials=new Set;materialList=[];added=[];adopt(e){this.added.length=0,this.materialList.length=0,this.materials.clear(),e.traverse(this.visit),this.end()}visit=e=>{let t=e.material;if(Array.isArray(t))for(let e=0;e<t.length;e++)this.register(t[e]);else t&&this.register(t)};register(e){this.materials.has(e)||(this.known.has(e)||this.teach(e),this.materials.add(e),this.materialList.push(e),this.glows.has(e)&&this.added.push(e))}teach(e){let t=e.blending===5,n=e.blending===2?`added`:t&&e.blendSrc===208?`multiplied`:e.premultipliedAlpha||t&&e.blendSrc===201?`premultiplied`:`plain`;n===`added`&&this.glows.add(e);let r=e.customProgramCacheKey(),i=e.onBeforeCompile;e.onBeforeCompile=(t,r)=>{i.call(e,t,r),t.uniforms.uToned=this.toned,t.fragmentShader=`${t.fragmentShader.replace(/void\s+main\s*\(\s*(void)?\s*\)/,`void shade()`)}
uniform float uToned;
${nc}
void main() {
  gl_FragColor = vec4(0.0);
  shade();
  vec4 c = max(gl_FragColor, 0.0);
  if (uToned > 0.5) gl_FragColor.rgb = ${rc[n]};
${n===`added`?`  else gl_FragColor = vec4(c.rgb * c.a, min(dot(c.rgb, vec3(0.3333)) * c.a * gl_FragCoord.w * ${ic}.0, 3e4));
`:``}}
`},e.customProgramCacheKey=()=>`${r} toned ${n}`,e.needsUpdate=!0,this.known.add(e)}mirrored(e){let{small:t,materialList:n}=this;t.length=0;for(let e=0;e<n.length;e++){let r=n[e];r.visible&&r.userData.small&&(t.push(r),r.visible=!1)}e();for(let e=0;e<t.length;e++)t[e].visible=!0}begin(){this.toned.value=1;for(let e=0;e<this.added.length;e++){let t=this.added[e];t.blending=5,t.blendSrc=209,t.blendDst=201,t.blendSrcAlpha=200,t.blendDstAlpha=201}}end(){this.toned.value=0;for(let e=0;e<this.added.length;e++){let t=this.added[e];t.blending=5,t.blendSrc=201,t.blendDst=201,t.blendSrcAlpha=201,t.blendDstAlpha=201}}},oc=2048,sc=-60,cc=`varying float vY; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vY = w.y; gl_Position = projectionMatrix * viewMatrix * w; }`;function lc(t,{ground:n,walls:r,over:[i,a,s]}){let c=new M(oc,oc,{format:ar,type:k,minFilter:z,magFilter:z}),u=new f(-s,s,s,-s,0,4e3);u.position.set(i,2e3,a),u.up.set(0,0,1),u.lookAt(i,0,a),u.updateMatrixWorld();let d=new N({vertexShader:cc,fragmentShader:`varying float vY; void main() { gl_FragColor = vec4(vY, 0.0, 0.0, 1.0); }`,side:2}),p=new e,h=n.map(e=>new o(e.geometry,d)),g=[],_=[],v=[];r.forEach(([e,t,n],r)=>{let i=n+9;for(let[r,a]of[[-1,-1],[1,-1],[1,1],[-1,1]])g.push(e+r*i,3,t+a*i),_.push(r*i,a*i,n);v.push(4*r,4*r+1,4*r+2,4*r,4*r+2,4*r+3)});let y=new l;y.setAttribute(`position`,new m(g,3)),y.setAttribute(`aReach`,new m(_,3)),y.setIndex(v);let b=new N({vertexShader:`attribute vec3 aReach; varying vec3 vReach; void main() { vReach = aReach; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,fragmentShader:`varying vec3 vReach; void main() { gl_FragColor = vec4(${sc}.0, clamp(1.0 - (length(vReach.xy) - vReach.z) / 9.0, 0.0, 1.0), 0.0, 1.0); }`,side:2,depthTest:!1,depthWrite:!1,transparent:!0,blending:5,blendEquation:104,blendSrc:201,blendDst:201});p.add(...h,new o(y,b));for(let e of p.children)e.frustumCulled=!1;return t.setRenderTarget(c),t.getContext().clearBufferfv(WebGL2RenderingContext.COLOR,0,[sc,0,0,1]),t.clear(!1,!0,!1),t.render(p,u),t.setRenderTarget(null),d.dispose(),b.dispose(),y.dispose(),c}var uc=`
uniform sampler2D uShore;     // height of the ground, and how close a wall is
uniform vec3 uShoreOver;
vec2 shoreAt(vec2 xz) {
  vec2 uv = (xz - uShoreOver.xy) / (2.0 * uShoreOver.z);
  uv = vec2(0.5 - uv.x, 0.5 + uv.y);
  vec2 e = abs(uv - 0.5);
  return max(e.x, e.y) > 0.499 ? vec2(-60.0, 0.0) : textureLod(uShore, uv, 0.0).rg;
}
/** How white the water is where the sea comes in: long low waves that rise over the shallows, break in a line that is
 * never whole, and run up the sand; and a collar round whatever stands sheer in it. */
float breaking(vec2 x, float depth, float wall, float foot) {
  float slow = noiseAt(x * 0.016, foot * 0.016), at = noiseAt(x * 0.055 + 7.0, foot * 0.055);
  float d = max(depth, 0.0);
  float phase = d * 1.55 + uTime * 0.62 + slow * 9.0;
  float sweep = fract(phase * 0.15915494);
  float line = smoothstep(0.74, 0.97, sweep) * (1.0 - smoothstep(0.97, 1.0, sweep)) + 0.34 * (1.0 - smoothstep(0.0, 0.1, sweep)) + 0.3 * smoothstep(0.25, 0.74, sweep) * (1.0 - smoothstep(0.2, 1.4, d));
  float rows = line * (1.0 - smoothstep(0.7, 3.7, d)) * smoothstep(0.30, 0.62, at + 0.16 * sin(uTime * 0.21 + slow * 12.0));
  float edge = smoothstep(0.55 + 0.25 * sin(phase), 0.0, d);
  float lap = 0.5 + 0.5 * sin(uTime * 0.9 + slow * 20.0 + x.x * 0.05);
  float collar = smoothstep(0.45 - 0.2 * lap, 1.0, wall) * (0.35 + 0.5 * at);
  return clamp(max(max(rows * 0.95, edge * 0.85), collar), 0.0, 1.0);
}
`,dc=`
uniform sampler2D uPicture;
varying vec2 vUv;
const vec3 LUMA = vec3(0.299, 0.587, 0.114);
float tri(vec2 p) { float a = fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); float b = fract(sin(dot(p + 0.37, vec2(39.3468, 11.135))) * 24634.6345); return a + b - 1.0; }
void main() {
  ivec2 size = textureSize(uPicture, 0);
  vec2 x = vUv * vec2(size) - 0.5;
  ivec2 at = ivec2(floor(x));
  vec2 f = x - vec2(at);
  // Four by four without the corners.
  const ivec2 O[12] = ivec2[12](ivec2(0, 0), ivec2(1, 0), ivec2(0, 1), ivec2(1, 1), ivec2(0, -1), ivec2(1, -1), ivec2(-1, 0), ivec2(2, 0), ivec2(-1, 1), ivec2(2, 1), ivec2(0, 2), ivec2(1, 2));
  vec3 c[12];
  float l[12];
  for (int i = 0; i < 12; i++) {
    c[i] = texelFetch(uPicture, clamp(at + O[i], ivec2(0), size - 1), 0).rgb;
    l[i] = dot(c[i], LUMA);
  }
  // The slope at each of the four nearest, by how near it is. Slopes that agree make an edge, whichever way they face.
  vec4 near = vec4((1.0 - f.x) * (1.0 - f.y), f.x * (1.0 - f.y), (1.0 - f.x) * f.y, f.x * f.y);
  vec4 gx = vec4(l[1] - l[6], l[7] - l[0], l[3] - l[8], l[9] - l[2]);
  vec4 gy = vec4(l[2] - l[4], l[3] - l[5], l[10] - l[0], l[11] - l[1]);
  float xx = dot(near, gx * gx), yy = dot(near, gy * gy), xy = dot(near, gx * gy);
  float spread = length(vec2(xx - yy, 2.0 * xy));
  float edge = spread / (xx + yy + 1e-4) * smoothstep(0.0, 0.004, xx + yy);
  vec2 across = spread > 1e-7 ? normalize(xx > yy ? vec2(xx - yy + spread, 2.0 * xy) : vec2(2.0 * xy, yy - xx + spread)) : vec2(1.0, 0.0);
  vec2 along = vec2(-across.y, across.x);
  vec3 sum = vec3(0.0);
  float all = 0.0;
  for (int i = 0; i < 12; i++) {
    vec2 d = vec2(O[i]) - f;
    vec2 k = vec2(dot(d, across), dot(d, along) * (1.0 - 0.5 * edge));
    float w = max(1.0 - dot(k, k), 0.0);
    w *= w;
    sum += c[i] * w;
    all += w;
  }
  gl_FragColor = vec4(sum / all + tri(gl_FragCoord.xy) / 255.0, 1.0);
}
`,el=`
attribute vec4 iSeed;
uniform vec3 uBox;
uniform vec3 uVel;
uniform float uTime;
uniform float uStreak;
uniform float uSize;
uniform float uPxAngle;
varying vec2 vUv;
varying float vFade;
varying vec3 vP;
void main() {
  vec3 q = iSeed.xyz * uBox + uVel * uTime;
  vec3 p = cameraPosition + (fract((q - cameraPosition) / uBox) - 0.5) * uBox;
  vP = p;
  vec3 a = (viewMatrix * vec4(p, 1.0)).xyz;
  vec3 b = (viewMatrix * vec4(p - uVel * uStreak, 1.0)).xyz;
  float dist = max(-a.z, 0.05);
  float w = max(uSize, 1.4 * uPxAngle * dist);
  vec3 axis = b - a;
  if (length(axis) < w) axis = normalize(axis + vec3(0.0, 1e-4, 0.0)) * w;
  // Right-handed with the streak running up the screen, so the quad faces the eye and is not culled.
  vec3 side = normalize(cross(a, axis)) * w;
  vec3 v = a + axis * (position.y + 0.5) + side * position.x;
  gl_Position = projectionMatrix * vec4(v, 1.0);
  vUv = position.xy * 2.0;
  // A particle thinner than a pixel keeps its energy by fading, and the far ones fade into the haze.
  vFade = (uSize / w) * (1.0 - smoothstep(0.3, 0.5, dist / uBox.x));
}
`,tl=`
${D}
uniform sampler2D uDepth;
uniform vec2 uRes;
uniform float uAlpha;
uniform sampler2D uBehind;
uniform float uBehindK;
varying vec2 vUv;
varying float vFade;
varying vec3 vP;
void main() {
  if (vP.y < 0.0) discard;
  if ((gl_FragCoord.z - texture(uDepth, gl_FragCoord.xy / uRes).r) * (1.0 - 2.0 * uReversed) > 0.0) discard;
  float edge = 1.0 - vUv.x * vUv.x;
  float alpha = uAlpha * vFade * edge;
  vec3 v = normalize(vP - cameraPosition);
  float mu = dot(v, uSunDir);
  // A drop shows the sky behind it, bent, and throws the sun forward.
  vec3 col = uAmb * 1.5 + uSunCol * 0.1 * hg(mu, 0.7);
  if (uBehindK > 0.0) {
    // One drop against the lens would be a pillar across the frame.
    // A moving streak has soft ends. Its brightest point stays well below the light it bends.
    alpha *= (1.0 - vUv.y * vUv.y) * 0.64 * smoothstep(5.0, 14.0, distance(vP, cameraPosition));
    gl_FragColor = vec4((texture(uBehind, gl_FragCoord.xy / uRes).rgb * uBehindK + uAmb * 0.12) * alpha, 0.0);
    return;
  }
  gl_FragColor = vec4(col * alpha, alpha);
}
`,nl=class{scene=new e;materials=[];sheets=[];constructor(e,n){let r=new T(1,1);for(let i of n){let n=new F(...i.box??[60,34,60]),a=Math.min(4e4,Math.round(i.density*n.x*n.y*n.z)),s=new ut;s.index=r.index,s.setAttribute(`position`,r.getAttribute(`position`));let c=new Float32Array(a*4);for(let e=0;e<c.length;e++)c[e]=Math.random();s.setAttribute(`iSeed`,new t(c,4)),s.instanceCount=a,this.sheets.push({drops:s,all:a});let l=new N({uniforms:{...e,uBox:{value:n},uVel:{value:new F(i.wind[0],-i.speed,i.wind[1])},uStreak:{value:i.streak},uSize:{value:i.size},uPxAngle:{value:.001},uDepth:{value:null},uRes:{value:new I(1,1)},uAlpha:{value:.5},uBehind:{value:null},uBehindK:{value:i.behind??0}},vertexShader:el,fragmentShader:tl,transparent:!0,blending:5,blendSrc:201,blendDst:205,depthWrite:!1,depthTest:!1}),u=new o(s,l);u.frustumCulled=!1,this.scene.add(u),this.materials.push(l)}}thin(e){for(let t of this.sheets)t.drops.instanceCount=Math.round(t.all*e)}prepare(e,t,n,r){let i=2*Math.tan(e.fov/2*Math.PI/180)/t.height;for(let e of this.materials){let a=e.uniforms;a.uPxAngle.value=i,a.uDepth.value=n,a.uBehind.value=r,a.uRes.value.set(t.width,t.height)}}},rl=28,il=`
${D}
attribute vec4 iPos;     // centre, radius
attribute vec4 iLook;    // opacity, age, seed, plume
attribute vec3 iAlbedo;
attribute vec3 iGlow;
uniform float uReflect;
varying vec2 vUv;
varying vec3 vP;
varying vec4 vLook;
varying vec3 vAlbedo;
varying vec3 vGlow;
varying vec3 vT;
varying vec3 vI;
varying float vFade;
void main() {
  vec3 c = iPos.xyz;
  vec3 eye = c - cameraPosition;
  vec3 f = normalize(eye);
  vec3 right = normalize(cross(f, vec3(0.0, 1.0, 0.0)));
  vec3 up = cross(right, f);
  vec3 p = c + (right * position.x + up * position.y) * iPos.w * 2.4;
  vP = p;
  vec3 w = p;
  if (uReflect > 0.5) w.y = -w.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
  vUv = position.xy * 2.0;
  vLook = iLook;
  vAlbedo = iAlbedo;
  vGlow = iGlow;
  // Haze over one puff hardly changes across it: once per corner is enough.
  float s = length(eye) * (uReflect > 0.5 ? c.y / (c.y + cameraPosition.y) : 1.0);
  hazeSeg(uReflect > 0.5 ? vec3(0.0) : cameraPosition, uReflect > 0.5 ? vec3(f.x, abs(f.y), f.z) : f, s, vT, vI);
  vFade = iPos.w * 0.8;
}
`,al=`
${D}
uniform sampler2D uDepth;
uniform mat4 uInvVP;
uniform vec2 uRes;
uniform float uReflect;
varying vec2 vUv;
varying vec3 vP;
varying vec4 vLook;
varying vec3 vAlbedo;
varying vec3 vGlow;
varying vec3 vT;
varying vec3 vI;
varying float vFade;
void main() {
  float d = length(vUv);
  if (d > 1.0) discard;
  float seed = vLook.z * 17.0;
  float n = fbm2(vUv * 2.3 + vec2(seed, seed * 0.7) + vec2(0.0, -uTime * 0.05));
  float body = (1.0 - smoothstep(0.2, 1.0, d + (n - 0.5) * 1.8)) * smoothstep(0.2, 0.55, n + 0.25 * (1.0 - d));
  float alpha = body * vLook.x;
  if (alpha < 0.003) discard;
  // A rough sphere: its face toward the sun is lit, its underside takes the ground's light.
  vec3 v = normalize(vP - cameraPosition);
  vec3 right = normalize(cross(v, vec3(0.0, 1.0, 0.0)));
  vec3 up = cross(right, v);
  vec3 nrm = normalize(right * vUv.x + up * vUv.y - v * sqrt(max(1.0 - d * d, 0.0)));
  vec3 L = uSunDir;
  float lit = max(dot(nrm, L), 0.0) * 0.7 + 0.3 * hg(dot(v, L), 0.5) * (1.0 - vAlbedo.g * 0.6);
  float shade = 0.55 + 0.45 * (n * 1.4 - 0.2);
  vec3 col = vAlbedo * (uSunCol * lit * shadowVis(vP) + uAmb * (0.65 + 0.35 * nrm.y) + uGround * (0.5 - 0.5 * nrm.y)) * shade;
  col += vGlow * (1.0 - vLook.y) * (1.0 - vLook.y);
  float keep = 1.0;
  if (uReflect < 0.5) {
    vec2 suv = gl_FragCoord.xy / uRes;
    float z = texture(uDepth, suv).r;
    if (!isOpen(z)) {
      vec4 w = uInvVP * vec4(suv * 2.0 - 1.0, clipZ(z), 1.0);
      keep = clamp((distance(w.xyz / w.w, cameraPosition) - distance(vP, cameraPosition)) / vFade, 0.0, 1.0);
    }
  }
  alpha *= keep;
  gl_FragColor = vec4(col * vT * alpha + vI * alpha, alpha);
}
`,ol=[0,0,0],sl=class{plumes;scene=new e;material;pos;look;albedo;glow;order;at;dist;compare;lastTime=NaN;lastX=NaN;lastY=NaN;lastZ=NaN;constructor(e,n){this.plumes=n;let r=n.length*rl,i=new ut,a=new T(1,1);i.index=a.index,i.setAttribute(`position`,a.getAttribute(`position`)),this.pos=new t(new Float32Array(r*4),4),this.look=new t(new Float32Array(r*4),4),this.albedo=new t(new Float32Array(r*3),3),this.glow=new t(new Float32Array(r*3),3),i.setAttribute(`iPos`,this.pos),i.setAttribute(`iLook`,this.look),i.setAttribute(`iAlbedo`,this.albedo),i.setAttribute(`iGlow`,this.glow),i.instanceCount=r,this.material=new N({uniforms:{...e,uDepth:{value:null},uInvVP:{value:new E},uRes:{value:new I(1,1)}},vertexShader:il,fragmentShader:al,transparent:!0,blending:5,blendSrc:201,blendDst:205,depthWrite:!1,depthTest:!1});let s=new o(i,this.material);s.frustumCulled=!1,this.scene.add(s),this.order=Array.from({length:r},(e,t)=>t),this.at=new Float32Array(r*8),this.dist=new Float32Array(r),this.compare=(e,t)=>this.dist[t]-this.dist[e]}place(e,t){let n=e.position.x,r=e.position.y,i=e.position.z;if(t===this.lastTime&&n===this.lastX&&r===this.lastY&&i===this.lastZ)return;this.lastTime=t,this.lastX=n,this.lastY=r,this.lastZ=i;let a=this.at,o=this.dist,s=this.plumes;for(let e=0;e<s.length;e++){let c=s[e],l=c.height/c.rise;for(let s=0;s<rl;s++){let u=e*rl+s,d=(u*.618034%1+1)%1,f=((t/l+s/rl+e*.37)%1+1)%1,p=f*c.height,m=f*l,h=Math.sin(t*.3+d*9+f*4)*(c.radius+c.spread*p)*.35,g=c.at[0]+c.wind[0]*m*(.3+f)+h,_=c.at[1]+p,v=c.at[2]+c.wind[1]*m*(.3+f)+h*.6,y=u*8;a[y]=g,a[y+1]=_,a[y+2]=v,a[y+3]=c.radius+c.spread*p*(.85+.3*d),a[y+4]=c.opacity*Math.min(1,f/.06)*(1-cl(.45,1,f))*(.7+.3*d),a[y+5]=f,a[y+6]=d,a[y+7]=e;let b=g-n,x=_-r,S=v-i;o[u]=b*b+x*x+S*S}}this.order.sort(this.compare);for(let e=0;e<this.order.length;e++){let t=this.order[e]*8,n=a[t+7],r=s[n];this.pos.setXYZW(e,a[t],a[t+1],a[t+2],a[t+3]),this.look.setXYZW(e,a[t+4],a[t+5],a[t+6],n),this.albedo.setXYZ(e,r.albedo[0],r.albedo[1],r.albedo[2]);let i=r.glow??ol;this.glow.setXYZ(e,i[0],i[1],i[2])}this.pos.needsUpdate=this.look.needsUpdate=this.albedo.needsUpdate=this.glow.needsUpdate=!0}},cl=(e,t,n)=>{let r=Math.min(1,Math.max(0,(n-e)/(t-e)));return r*r*(3-2*r)},ll=class{falls;plumes;constructor(e,t){this.falls=t.falls.length?new nl(e,t.falls):null,this.plumes=t.plumes.length?new sl(e,t.plumes):null}get scenes(){return[this.falls?.scene,this.plumes?.scene].filter(e=>e!==void 0)}dispose(){for(let e of this.scenes)e.traverse(e=>{e instanceof o&&(e.geometry.dispose(),e.material.dispose())})}thin(e){this.falls?.thin(e)}drawMirror(e,t,n,r){if(!this.plumes)return;this.plumes.place(t,n);let i=this.plumes.material;i.uniforms.uReflect.value=1,i.depthTest=!0,e.setRenderTarget(r),e.render(this.plumes.scene,t)}draw(e,t,n,r,i,a,o){if(e.setRenderTarget(r),this.plumes){this.plumes.place(t,n);let o=this.plumes.material.uniforms;o.uReflect.value=0,o.uDepth.value=i,o.uInvVP.value.copy(a),o.uRes.value.set(r.width,r.height),this.plumes.material.depthTest=!1,e.render(this.plumes.scene,t)}this.falls&&(this.falls.prepare(t,r,i,o),e.render(this.falls.scene,t))}},ul=`varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,G=class t{scene=new e;material;static camera=new f(-1,1,1,-1,0,1);constructor(e,t){this.material=new N({uniforms:t,vertexShader:ul,fragmentShader:e,depthTest:!1,depthWrite:!1});let n=new o(new T(2,2),this.material);n.frustumCulled=!1,this.scene.add(n)}get u(){return this.material.uniforms}render(e,n){e.setRenderTarget(n),e.render(this.scene,t.camera)}},dl=`
uniform float uReversed;
varying vec3 vDir;
void main() {
  vec4 v = inverse(projectionMatrix) * vec4(position.xy, 1.0, 1.0);
  vDir = mat3(inverse(viewMatrix)) * (v.xyz / v.w);
  gl_Position = vec4(position.xy, 1.0 - uReversed, 1.0);  // as far as depth goes
}
`,eu=`
${D}
uniform float uReflect;
uniform float uSea;
uniform float uPx;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  // Leave a hole only for the composite sea. With a finite lake mesh the
  // reflected sky must continue from the far clip plane to the horizon.
  if (uSea > 0.5 && uReflect < 0.5 && cameraPosition.y > 0.0 && d.y * -5e5 > cameraPosition.y) { gl_FragColor = vec4(0.0); return; }
  vec3 col;
  if (uReflect > 0.5 || (uSea < 0.5 && d.y < 0.0)) {
    vec3 up = vec3(d.x, abs(d.y), d.z);
    col = skyThrough(skyRadiance(up, uPx, false), vec3(0.0), up);
  } else col = skyThrough(skyRadiance(d, uPx, true), cameraPosition, d);
  gl_FragColor = vec4(col, 1.0);
}
`,tu=`
${D}
uniform sampler2D uDepth;
uniform mat4 uInvVP;
uniform vec3 uCam;
uniform int uShaftSteps;
varying vec2 vUv;

float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }

void main() {
  float z = texture(uDepth, vUv).r;
  vec4 wf = uInvVP * vec4(vUv * 2.0 - 1.0, 1.0 - uReversed, 1.0);
  vec3 dir = normalize(wf.xyz / wf.w - uCam);
  float tScene = 1e9;
  if (!isOpen(z)) { vec4 w = uInvVP * vec4(vUv * 2.0 - 1.0, clipZ(z), 1.0); tScene = distance(w.xyz / w.w, uCam); }
  float tW = (uCam.y > 0.0 && dir.y < 0.0) ? uCam.y / -dir.y : 1e9;
  float tMax = min(min(tScene, tW), 26000.0);
  float jit = ign(gl_FragCoord.xy);
  float mu = dot(dir, uHazeDir);
  float ph0 = hg(mu, uG0) * 0.0796;
  vec3 od = vec3(0.0);
  vec3 loss = vec3(0.0);
  if (uShafts == 0.0) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
  float prev = 0.0;
  if (uShafts < 0.0) {
    // A slab of light in the dark can stand anywhere along the way: even steps, no farther than the shadow map knows.
    tMax = min(tMax, 8000.0);
    float ds = tMax / float(uShaftSteps);
    for (int i = 0; i < 64; i++) {
      if (i >= uShaftSteps) break;
      vec3 p = uCam + dir * (float(i) + jit) * ds;
      float e0 = exp(-max(p.y, 0.0) / uH0);
      od += uB0 * e0 * ds;
      // The smoke in it hangs in banks.
      float bank = 0.35 + 1.3 * smoothstep(0.25, 0.75, noise2(p.xz * 0.0031 + p.y * 0.0012) * 0.6 + noise2(p.zy * 0.0083 + p.x * 0.004 + uTime * 0.01) * 0.4);
      loss -= shadowVis(p) * inShadowMap(p) * bank * uSunCol * uB0 * uA0 * e0 * ph0 * exp(-od) * ds;
    }
  } else for (int i = 0; i < 64; i++) {
    if (i >= uShaftSteps) break;
    float f = (float(i) + jit) / float(uShaftSteps);
    float s = tMax * f * f;
    float ds = s - prev;
    prev = s;
    vec3 p = uCam + dir * s;
    float y = max(p.y, 0.0);
    float e0 = exp(-y / uH0);
    od += uB0 * e0 * ds;
    float shade = 1.0 - shadowVis(p);
    if (uSunPath > 0.0) {
      float mist = noise2(p.xz * 0.0023 + vec2(0.008 * uTime, p.y * 0.006));
      float drift = smoothstep(0.22, 0.79, mist) * exp(-y / 110.0);
      shade -= uSunPath * (1.0 - shade) * drift * 0.58 * inShadowMap(p);
    }
    loss += shade * uHazeSun * uB0 * uA0 * e0 * ph0 * exp(-od) * ds;
  }
  gl_FragColor = vec4(loss * abs(uShafts), 1.0);
}
`,nu=`
${D}
${nc}
uniform sampler2D uScene;    // toned light, and how much of the pixel it covers of the sea
uniform sampler2D uDepth;
uniform sampler2D uRefl;
uniform sampler2D uTall;     // the mirror at a quarter of its height
uniform sampler2D uTaller;   // and at a sixteenth
uniform sampler2D uVol;
uniform mat4 uInvVP;
uniform mat4 uVPDir;
uniform vec3 uCam;
uniform float uPx;
uniform vec2 uVolTexel;
uniform sampler2D uChop;
uniform float uWind;
uniform float uRipple;
uniform float uGust;
uniform float uFilmed;
uniform vec3 uAbsorb;
uniform vec3 uScatter;
uniform vec4 uBasin;       // half length of its straight sides, radius, z of its middle, depth of the shallows
uniform float uRain;
uniform vec4 uSwell;
uniform vec4 uCalm;        // middle and half size of the water kept from the wind
uniform float uCalmBy;
uniform vec4 uHulls[3];       // place and heading of each hull under way; no heading, no hull
uniform float uReflSize;   // height of the mirror, pixels
uniform float uStreak;     // screen heights per radian
uniform float uSea;        // 0 where the world draws its own water
uniform float uSampled;    // 1 where a pixel of the scene is the mean of several samples
uniform float uFar;        // 1 where the whole structure is seen from outside, kilometres off
uniform vec4 uWave;        // one great swell: a place on its crest, and the way it runs
uniform vec3 uWaveSize;    // how high it stands now, half its width, how much it breaks
varying vec2 vUv;
#ifdef COVER
COVER_GLSL
#endif
#ifdef SHORE
SHORE_GLSL
#endif

${ds}
${ec}
vec3 worldAt(vec2 uv, float z) { vec4 w = uInvVP * vec4(uv * 2.0 - 1.0, clipZ(z), 1.0); return w.xyz / w.w; }
float distAt(vec2 uv) { float z = textureLod(uDepth, uv, 0.0).r; return isOpen(z) ? 1e9 : distance(worldAt(uv, z), uCam); }

/** Where the ground point x lies of the swell: metres ahead of its crest, and how much of its height it has across. */
vec2 waveAt(vec2 x) {
  vec2 d = x - uWave.xy;
  float side = dot(d, vec2(-uWave.w, uWave.z));
  // Its ends trail behind its middle.
  return vec2(dot(d, uWave.zw) + side * side * 0.0016, smoothstep(0.0, 0.5, 1.0 - abs(side) / uWaveSize.y));
}
float waveHeight(vec2 x) {
  vec2 w = waveAt(x);
  float e = w.x / (w.x > 0.0 ? 16.0 : 44.0);
  return uWaveSize.x * w.y * exp(-e * e);
}
/** Where the eye's ray meets the swell before it meets the flat sea, or the farthest there is. */
float waveHit(vec3 dir, float flat_) {
  float top = uWaveSize.x + 0.05;
  float t0 = 0.0, t1 = min(flat_, 3000.0);
  if (dir.y < 0.0) t0 = max((uCam.y - top) / -dir.y, 0.0);
  else if (uCam.y > top) return 1e9;
  else if (dir.y > 1e-4) t1 = min(t1, (top - uCam.y) / dir.y);
  // Only the stretch of the ray that crosses the band it stands in.
  float a0 = dot(uCam.xz - uWave.xy, uWave.zw), k = dot(dir.xz, uWave.zw);
  if (abs(k) > 1e-3) {
    float a = (-130.0 - a0) / k, b = (50.0 - a0) / k;
    t0 = max(t0, min(a, b));
    t1 = min(t1, max(a, b));
  } else if (a0 < -130.0 || a0 > 50.0) return 1e9;
  if (t1 <= t0) return 1e9;
  float was = t0;
  for (int i = 1; i <= 36; i++) {
    float t = mix(t0, t1, float(i) / 36.0);
    vec3 p = uCam + dir * t;
    if (p.y < waveHeight(p.xz)) {
      float lo = was, hi = t;
      for (int j = 0; j < 7; j++) {
        float m = 0.5 * (lo + hi);
        vec3 q = uCam + dir * m;
        if (q.y < waveHeight(q.xz)) hi = m; else lo = m;
      }
      return hi;
    }
    was = t;
  }
  return 1e9;
}

/** How hard the wind touches the water here: rough patches that drift, and glassy slicks between them. */
float gusts(vec2 x, float foot) {
  float g = noiseAt(x / uGust + vec2(uTime * 0.006, uTime * 0.002), foot / uGust) * 0.65 + noiseAt(x / (uGust * 0.27) - uTime * 0.012, foot / (uGust * 0.27)) * 0.35;
  return 0.35 + 1.15 * smoothstep(0.3, 0.7, g);
}

/** One octave of wind chop, tile metres across, rotated by cos/sin (ca, sa) and running with it. Adds to lost. */
vec2 chop(vec2 x, vec2 dx, vec2 dy, float tile, vec2 wcs, vec2 tcs, float speed, inout float lost) {
  float ca = wcs.x * tcs.x - wcs.y * tcs.y;
  float sa = wcs.y * tcs.x + wcs.x * tcs.y;
  mat2 R = mat2(ca, -sa, sa, ca);
  vec3 s = textureGrad(uChop, (R * x - vec2(uTime * speed, 0.0)) / tile, R * dx / tile, R * dy / tile).rgb;
  lost += max(s.b - dot(s.rg, s.rg), 0.0) * 0.5;
  return s.rg * R;
}

/** The mirror at uv, smeared up and down at precomputed mip level l in [0, 2]. */
vec4 mirrorAt(vec2 uv, float l) {
  if (l <= 0.0) return textureLod(uRefl, uv, 0.0);
  if (l >= 2.0) return textureLod(uTaller, uv, 0.0);
  vec4 tall = textureLod(uTall, uv, 0.0);
  return l < 1.0 ? mix(textureLod(uRefl, uv, 0.0), tall, l) : mix(tall, textureLod(uTaller, uv, 0.0), l - 1.0);
}

/** The darker of what is mirrored to the left and to the right. */
vec3 beside(vec2 uv) {
  return min(textureLod(uTaller, uv + vec2(0.1, 0.0), 0.0).rgb, textureLod(uTaller, uv - vec2(0.1, 0.0), 0.0).rgb);
}

/** How much of the mirrored light m water at that depth can catch: none of a lamp that floats nearer than the water. */
float beyondWater(vec4 m, float depth) {
  return smoothstep(0.7, 0.95, dot(m.rgb, vec3(0.3333)) * ${ic}.0 / (max(m.a - 1.0, 1e-6) * depth));
}

/** Slope of the surface: five octaves of chop, the long swell, rain rings. The slope a pixel cannot see is lost. */
vec2 slope(vec2 x, vec2 dx, vec2 dy, float foot, float paws, out float lost) {
  lost = 0.0;
  float amp = uRipple * paws;
  vec2 wcs = vec2(cos(uWind), sin(uWind));
  vec2 g = 0.7 * chop(x, dx, dy, 117.0, wcs, vec2(1.0, 0.0), 3.2, lost)
    + 0.8 * chop(x, dx, dy, 37.0, wcs, vec2(0.8775826, 0.4794255), 1.9, lost)
    + chop(x, dx, dy, 9.7, wcs, vec2(0.9393727, -0.3428978), 1.0, lost)
    + 1.3 * chop(x, dx, dy, 2.9, wcs, vec2(0.9800666, 0.1986693), 0.55, lost)
    + 1.2 * chop(x, dx, dy, 0.83, wcs, vec2(0.8253356, -0.5646425), 0.3, lost);
  g *= amp;
  // The finest wrinkles are never seen one by one, however near the eye: they only soften.
  lost = (lost + 0.35) * amp * amp;
  if (uSwell.x > 0.0) {
    vec2 d0 = vec2(cos(uSwell.z), sin(uSwell.z));
    vec2 d1 = vec2(cos(uSwell.z + 0.45), sin(uSwell.z + 0.45));
    float k0 = uSwell.y;
    float k1 = uSwell.y * 1.37;
    float a = uSwell.x * (1.0 - smoothstep(0.15, 0.6, foot * k1 * 0.15915));
    g += d0 * a * k0 * cos(dot(d0, x) * k0 - sqrt(9.81 * k0) * uTime);
    g += d1 * a * 0.6 * k1 * cos(dot(d1, x) * k1 - sqrt(9.81 * k1) * uTime + 1.3);
  }
  if (uRain > 0.0) {
    for (int l = 0; l < 3; l++) {
      float cell = 0.45 + float(l) * 0.31;
      float fade = 1.0 - smoothstep(cell * 0.12, cell * 0.5, foot);
      lost += uRain * 0.0015 * (1.0 - fade);
      if (fade <= 0.0) continue;
      vec2 q = x / cell + float(l) * 7.31;
      vec2 c = floor(q);
      vec2 f = fract(q) - 0.5;
      vec2 h = hash22(c + float(l) * 13.0);
      float t = fract(uTime * (0.8 + 0.5 * h.x) + h.y);
      vec2 d = f - (hash22(c + 3.7) - 0.5) * 0.4;
      float dist = length(d);
      float wv = dist - t * 0.55;
      float ring = sin(wv * 46.0) * exp(-wv * wv * 90.0) * (1.0 - t) * (1.0 - t);
      g += d / max(dist, 1e-3) * ring * 0.22 * fade * uRain;
    }
  }
  return g;
}

/** Depth of the bed: the basin, 1,100 m and black, cut into a shallow sea a few metres deep. */
float bedDepth(vec2 xz, float foot) {
  float bd = length(vec2(max(abs(xz.x) - uBasin.x, 0.0), xz.y - uBasin.z)) - uBasin.y;
  float shallow = uBasin.w + 2.0 * (noiseAt(xz * 0.004, foot * 0.004) - 0.5) * 2.0;
  return mix(1100.0, shallow, smoothstep(0.0, 24.0, bd));
}

/** Dark salt stone with the foundations' ribs every 140 m, lit by the sun through the water above it. */
vec3 bedLight(vec2 xz, float foot, float d, float vis, vec3 sky) {
  vec2 rib = abs(fract(xz / 140.0 + 0.5) - 0.5) * 140.0;
  float ribs = 1.0 - smoothstep(2.5, 3.5 + foot * 1.5, min(rib.x, rib.y));
  vec3 stone = vec3(0.2, 0.2, 0.18) * (0.75 + 0.5 * noiseAt(xz * 0.05, foot * 0.05)) * (1.0 + 0.35 * ribs);
  float down = max(uSunDir.y, 0.12);
  vec3 sunIn = uSunCol * down * vis * exp(-uAbsorb * d / down);
  return stone * (sunIn + sky * exp(-uAbsorb * d * 1.4));
}

uniform float uCanopyFront;
uniform vec4 uShelter;   // what stands round the water where the mirror does not reach: its light, and how much of the sky it hides
/**
 * The wake of a hull under way, some 4.5 m/s: astern a smooth lane, and at its two edges, 19 degrees out, short steep
 * waves that lean 35 degrees from the course. Waves finer than a pixel roughen it. Returns how calm the lane is, and how white
 * the water churned at the stern.
 */
vec2 hullWake(vec2 x, float foot, inout vec2 g, inout float lost) {
  float calm = 0.0;
  float foam = 0.0;
  for (int i = 0; i < 3; i++) {
    vec2 to = x - uHulls[i].xy, d = uHulls[i].zw;
    float astern = -dot(to, d) + 9.0;
    if (dot(d, d) < 0.5 || astern < 0.0 || astern > 900.0) continue;
    vec2 side = vec2(-d.y, d.x);
    float off = dot(to, side), out_ = abs(off);
    float age = exp(-astern / 320.0);
    float edge = (out_ - 0.35 * astern - 1.0) / (2.0 + 0.07 * astern);
    float arm = exp(-edge * edge) * age;
    float lane = 2.0 + 0.03 * astern;
    calm = max(calm, exp(-off * off / (lane * lane)) * age);
    float churned = (1.2 + 0.012 * astern) * (0.7 + 0.6 * noiseAt(x * 0.35, foot * 0.35));
    foam += exp(-off * off / (churned * churned)) * exp(-astern / 110.0) * smoothstep(8.0, 20.0, astern);
    float k = 0.72;
    vec2 way = d * 0.819 + side * sign(off) * 0.574;
    float seen = 1.0 - smoothstep(1.5, 5.0, foot);
    g += way * 0.13 * arm * seen * cos(k * dot(to, way));
    lost += 0.012 * arm * (1.0 - seen);
  }
  return vec2(calm, foam);
}

vec3 water(vec3 W, vec2 dx, vec2 dy, vec3 dir, float tW, float foot, float tScene) {
  // The last few kilometres dissolve into the same ray the sky draws.
  vec3 rim;
  if (tW > 24000.0) {
    rim = skyThrough(skyRadiance(dir, uPx, false), uCam, dir);
    if (tW >= 60000.0) return rim;
  }
  vec2 lee = abs(W.xz - uCalm.xy) - uCalm.zw;
  float lost;
  float roughen = 0.0;
  vec2 hg_ = vec2(0.0);
  vec2 hulls = hullWake(W.xz, foot, hg_, roughen);
  float paws = gusts(W.xz, foot) * (1.0 - 0.75 * hulls.x) * (1.0 - uCalmBy * (1.0 - smoothstep(-90.0, 60.0, max(lee.x, lee.y))));
  vec2 g = slope(W.xz, dx, dy, foot, paws, lost) + hg_;
  lost += roughen;
  vec2 wg;
  wakeHeight(W.xz, wg);
  // A steep wake tilts the mirror toward the dark water below; past a gentle slope it only roughens.
  float wl = length(wg);
  g += wg * min(1.0, 0.09 / max(wl, 1e-4));
  float foam = 0.0, stands = 0.0;
  if (uWaveSize.x > 0.05) {
    stands = waveHeight(W.xz);
    float e = 0.6;
    g += vec2(waveHeight(W.xz + vec2(e, 0.0)) - stands, waveHeight(W.xz + vec2(0.0, e)) - stands) / e;
    vec2 at = waveAt(W.xz);
    // It breaks along its lip, and the broken water runs down its face and lies in streaks behind it.
    float lace = fbm2(vec2(dot(W.xz, vec2(-uWave.w, uWave.z)) * 0.16, at.x * 0.05 + uTime * 0.7));
    float lip = exp(-pow(abs((at.x - 3.0) / 5.0), 2.0)), face = (1.0 - smoothstep(4.0, 26.0, at.x)) * step(0.0, at.x), wash = smoothstep(-90.0, -4.0, at.x) * step(at.x, 0.0) * smoothstep(4.0, 60.0, tW);
    foam = clamp((lip * 1.25 + face * 0.55 + wash * 0.36) * smoothstep(0.62 - 0.35 * lip, 0.86, lace + 0.24 * lip), 0.0, 1.0) * at.y * uWaveSize.z;
  }
  vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
  vec3 v = -dir;
  float ndv = max(dot(n, v), 1e-3);
  // Exact for a flat mirror, then bent by the slope: the reflected ray tilts up and down by twice the slope along
  // the view, and only a little sideways at a grazing look, which is what stretches reflections into long streaks.
  vec3 dl = dir + vec3(2.0 * dir.y * g.x, -2.0 * dot(dir.xz, g), 2.0 * dir.y * g.y);
  // Ripples too small to see still tilt the mirror. Of their facets the eye sees most of those that lean toward it, so
  // a rough sea draws every light into a long streak that runs down toward the viewer.
  // Far off, the waves hide one another's steep faces, so the streak holds together.
  float hold = smoothstep(300.0, 1200.0, tW);
  float sig = sqrt(lost) * mix(0.9, 0.58, hold);
  float span = 12.0 / float(TAPS) * sig * uStreak * uReflSize;
  float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
  vec3 far = vec3(dl.x, abs(dl.y) + 2.0 * sig, dl.z);
  float roof = roofCover(W, far);
  vec3 skyRay = normalize(far);
  vec3 beyond = panoAt(skyRay, 4.0) * mix(vec3(1.0), vec3(0.02, 0.05, 0.035), roof);
  float depth = tW * (uVPDir * vec4(dir, 0.0)).w;
  beyond = skyThrough(beyond, W, skyRay);
  beyond = mix(beyond, uShelter.rgb, uShelter.a);
  float ml = clamp(log2(max(span, 1.0)) * 0.5, 0.0, 2.0);
  float decay = mix(1.4, 0.5, hold);
  vec4 clipBase = uVPDir * vec4(dl.x, 0.0, dl.z, 0.0);
  vec3 refl = vec3(0.0);
  float F = 0.0;
  float wsum = 1e-4;
  for (int k = 0; k < TAPS; k++) {
    float t = (float(k) + 0.5 + jit * 0.7) / float(TAPS) * 6.0 - 3.0;
    float s = sig * t;
    float w = exp(-abs(t) * decay) * max(ndv + s, 0.0);
    if (w <= 0.0) continue;
    float f = uFilmed + (1.0 - uFilmed) * pow(1.0 - min(ndv + s, 1.0), 4.65);
    vec4 clip = clipBase - uVPDir[1] * abs(-dl.y + 2.0 * s);
    vec2 uv = clip.xy / clip.w * 0.5 + 0.5;
    float inside = clip.w > 0.0 ? smoothstep(0.0, 0.06, min(uv.y, 1.0 - uv.y)) : 0.0;
    uv = clamp(uv, 0.001, 0.999);
    vec4 m = mirrorAt(uv, ml);
    float past = beyondWater(m, depth);
    if (past < 1.0) m.rgb = mix(beside(uv), m.rgb, past);
    refl += mix(beyond, m.rgb, inside) * f * w;
    F += f * w;
    wsum += w;
  }
  refl /= wsum;
  F /= wsum;
  // Far off, crests steep enough to catch what stands lit at the waterline are few but bright: against the dark they
  // carry it down the water in one long broken column.
  if (uFar > 0.0) {
    float fall = max(-dl.y, 0.0);
    vec3 lit = vec3(0.0);
    vec3 behind = panoAt(vec3(dl.x, 0.02, dl.z), 5.0) * 0.85;
    vec4 farBase = uVPDir * vec4(normalize(vec3(dl.x, 0.0, dl.z)), 0.0);
    for (int k = 0; k < 4; k++) {
      vec4 clip = farBase - uVPDir[1] * (0.006 + 0.012 * (float(k) + jit));
      vec2 uv = clip.xy / clip.w * 0.5 + 0.5;
      vec3 dark = beside(uv);
      vec4 seen = textureLod(uTall, uv, 0.0);
      float l = dot(seen.rgb, vec3(0.3333));
      lit += beyondWater(seen, depth) * seen.rgb / max(l, 1e-3) * clamp(l - dot(max(dark, behind), vec3(0.3333)), 0.0, 0.4) * 0.25;
    }
    refl += lit * uFar * 2.3 * exp(-fall / 0.17) * smoothstep(0.0, 0.03, fall) * (0.35 + 1.3 * smoothstep(-1.0, 1.0, dot(normalize(dir.xz), g) / uRipple));
  }

  vec3 L = uSunDir;
  // The sun's own width softens the edge of a shadow this long; close by, what throws it stands near.
#if SHADES > 0
  vec3 reach = normalize(vec3(L.x, 1e-5, L.z)) * min(tW * 0.12, 130.0);
  float vis = 0.0;
  if (max(uSunCol.r, max(uSunCol.g, uSunCol.b)) > 0.0) for (int k = -SHADES; k <= SHADES; k++) {
    float t = float(k) / float(SHADES + 1);
    vis += (1.0 - t * t) * (1.0 - t * t) * 0.9375 / float(SHADES + 1) * shadowVis(W + reach * t);
  }
#else
  float vis = 1.0;
#endif
  vec3 sky = skyAt(W, vec3(0.0, 1.0, 0.0));
  vec3 spec = vec3(0.0);
  if (L.y > -0.02) {
    float a = clamp(0.009 + sqrt(lost) * 1.34, 0.009, 0.5);
    float a2 = a * a;
    vec3 h = normalize(L + v);
    float ndh = max(dot(n, h), 0.0);
    float den = ndh * ndh * (a2 - 1.0) + 1.0;
    float D = a2 / (PI * den * den);
    float fh1 = 1.0 - clamp(dot(h, v), 0.0, 1.0);
    float fh2 = fh1 * fh1;
    float Fh = 0.02 + 0.98 * fh2 * fh2 * fh1;
    spec = min(uSunCol * D * Fh / (4.0 * ndv + 2.0 * a), uSunCol * uSunDisc * 0.4) * vis * smoothstep(-0.02, 0.03, L.y) * (1.0 - uShelter.a);
  }

  // Preserve the dark gaps between wavelets when looking straight into the sunset.
  // The sightline through the wings is narrow even high above the water.
  if (uSunPath > 0.0) {
    vec3 sight = uLampAt - uCam;
    float miss = length(cross(dir, sight));
    float wing = (1.0 - smoothstep(3.0, 11.0, miss)) * step(0.0, dot(dir, sight));
    spec /= 1.0 + uSunPath * spec.r * (0.048 + 1.35 * wing);
  }
  // The light the Voyager carries, broken on the near ripples.
  if (distance(W, uLampAt) < 40.0) {
    vec3 l;
    vec3 e = lampAt(W, l) * 0.3;
    float a2 = 0.0009 + lost * 2.0;
    vec3 hv = normalize(l + v);
    float ndh = max(dot(n, hv), 0.0);
    float den = ndh * ndh * (a2 - 1.0) + 1.0;
    float fl1 = 1.0 - clamp(dot(hv, v), 0.0, 1.0);
    float fl2 = fl1 * fl1;
    spec += e * a2 / (PI * den * den) * (0.02 + 0.98 * fl2 * fl2 * fl1) / (4.0 * max(ndv, 0.15)) * max(dot(n, l), 0.0);
  }

  if (uGlint.g > 0.0) {
    vec3 h = normalize(uHazeDir + v);
    float ndh = max(dot(n, h), 0.0);
    float a2 = 0.003 + lost;
    float den = ndh * ndh * (a2 - 1.0) + 1.0;
    spec += uGlint * a2 / (PI * den * den) * F / (4.0 * ndv);
  }

  // What lies under: refracted a little, losing light along the bent path down through the water to the bed.
  vec2 uvR = vUv - g * 0.02;
  float tR = distAt(uvR);
  if (tR < tW) { uvR = vUv; tR = tScene; }
  float cosE = sqrt(max(1.0 - dir.y * dir.y, 0.0));
  float cosT = sqrt(max(1.0 - (cosE / 1.333) * (cosE / 1.333), 0.05));
  float bed = bedDepth(W.xz + dir.xz / max(cosT, 0.2) * 2.0, foot);
#ifdef SHORE
  vec2 strand = shoreAt(W.xz);
#endif
  float down = min(max(tR - tW, 0.0) * max(-dir.y, 0.1), bed);
  vec3 floorCol = down < bed - 0.01 ? untoned(textureLod(uScene, uvR, 0.0).rgb) : bedLight(W.xz, foot, bed, vis, sky);
  vec3 Tw = exp(-uAbsorb * min(down / cosT, 1e4));
  // Under the glass the low sky still comes in from the sides.
  vec3 body = uScatter * (sky + 0.35 * uAmb * roofCover(W, vec3(0.0, 1.0, 0.0)) + uSunCol * max(L.y, 0.0) * vis) / max(uAbsorb, vec3(0.01));
  vec3 under = mix(floorCol * Tw + body * (1.0 - Tw), 0.55 * (sky + 0.5 * uAmb + uSunCol * 0.3 * vis), hulls.y * 0.6);
  // Moving folds of sunlight just under the clear water of the Meridian.
#ifdef SHORE
  if (strand.x > -12.0 && tW < 900.0) {
    // Fine folds close by, and wide slow ones that carry the light on past them.
    vec2 q = W.xz * 0.36 + g * 3.5, wide = W.xz * 0.095 + g * 1.6;
    float ridge = tW < 250.0 ? abs(noiseAt(q + uTime * 0.13, foot * 0.28) - noiseAt(q.yx * 1.3 - uTime * 0.09, foot * 0.36)) : 1.0;
    float fold = abs(noiseAt(wide + uTime * 0.04, foot * 0.095) - noiseAt(wide.yx * 1.4 - uTime * 0.03, foot * 0.13));
    vec3 net = vec3(0.052, 0.094, 0.078) * exp(-ridge * ridge * 420.0) * (1.0 - smoothstep(50.0, 250.0, tW)) + vec3(0.040, 0.082, 0.064) * exp(-fold * fold * 260.0) * (1.0 - smoothstep(300.0, 900.0, tW));
    under += net * (0.3 + 0.7 * vis) * smoothstep(-12.0, -3.0, strand.x);
  }
#endif
  // Steep lips of the travelling wake entrain air. The old ripples keep their reflection.
  float white = 0.0;
  // A wake is young froth: patches still full of bubbles, so a finer net is torn out of the broad one.
  if (wl > 0.02) {
    float thick = smoothstep(0.02, 0.16, wl);
    white = froth(W.xz * 2.7, foot * 2.7, 0.8 * thick) * (0.42 + 0.68 * froth(W.xz * 11.0, foot * 11.0, 0.3 + 0.4 * thick));
  }
#ifdef SHORE
  if (strand.x > -6.0 || strand.y > 0.0) {
    float thick = breaking(W.xz, -strand.x, strand.y, foot);
    if (thick > 0.01) white = max(white, froth(W.xz, foot, thick));
  }
#else
  // Shallows use the unbent depth: refracted edges would put foam on the dry stone. A thin lip laps at what stands
  // in the water and draws back, and leaves a broken line behind it; the shoals themselves stay clear.
  float shoal = (tScene - tW) * max(-dir.y, 0.09);
  if (shoal < 0.6 && tW < 420.0) {
    float lap = 0.13 + 0.08 * sin(0.9 * uTime + 7.0 * noiseAt(W.xz * 0.11, foot * 0.11));
    float left = 1.0 - smoothstep(0.0, 0.07, abs(shoal - lap - 0.16));
    white = max(white, froth(W.xz * 1.8, foot * 1.8, (1.0 - smoothstep(140.0, 420.0, tW)) * max(0.7 * (1.0 - smoothstep(0.0, lap, shoal)), 0.45 * left)));
  }
#endif
  if (white > 0.0) {
    refl = mix(refl, (sky + uAmb + uSunCol * 0.19 * vis) * 0.72, white);
    spec *= 1.0 - white;
    under *= 1.0 - white;
  }
  // The low sun shines through the swell's thin top, and lies white on what has broken.
  if (stands > 0.05) {
    float thin = stands / 6.0;
    under += uSunCol * vec3(0.03, 0.2, 0.15) * thin * thin * (0.25 + pow(max(dot(dir, L), 0.0), 2.0)) * (0.3 + 0.7 * vis);
    under = mix(under, 0.75 * (sky + 0.6 * uAmb + uSunCol * (0.12 + 0.5 * vis)), foam);
    refl *= 1.0 - 0.8 * foam;
    spec *= 1.0 - foam;
  }

  vec3 T;
  vec3 I;
  hazeSeg(uCam, dir, tW, T, I);
  if (uCanopyFront > 0.0) {
    float distanceToLight = abs(length(W.xz) - uCanopyFront);
    float band = (1.0 - smoothstep(10.0, 90.0, distanceToLight)) * smoothstep(0.0, 80.0, uCanopyFront);
    // The first light comes over the ripples as a net of gold, never as a sheet.
    float net = abs(noiseAt(W.xz * 0.17 + uTime * 0.05, foot * 0.17) - noiseAt(W.zx * 0.23 - uTime * 0.045, foot * 0.23));
    refl += vec3(0.67, 0.37, 0.075) * band * (0.16 + 1.9 * exp(-net * mix(16.0, 3.0, smoothstep(0.3, 3.0, foot))));
    // From over the roof one sees the noon in the water itself.
    refl += uScatter * 3.4 * smoothstep(700.0, 1300.0, uCam.y) * smoothstep(0.0, 120.0, uCanopyFront - length(W.xz)) * exp(-length(W.xz) / 1500.0);
  }
  vec3 surface = (refl + (1.0 - F) * under + spec) * T + I;
  return tW > 24000.0 ? mix(surface, rim, smoothstep(24000.0, 60000.0, tW)) : surface;
}

/** Light added to dark air ends sharply at whatever stands before it: the small picture is taken up by depth, a wide soft tent of it. */
vec3 shaftsByDepth(float here) {
  vec2 g = vUv / uVolTexel - 0.5;
  vec2 i = floor(g + 0.5);
  vec3 sum = vec3(0.0);
  float all = 0.0;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) {
    vec2 at = i + vec2(x, y);
    vec2 uv = (at + 0.5) * uVolTexel;
    float z = texture(uDepth, uv).r;
    float d = isOpen(z) ? 2e4 : min(distance(worldAt(uv, z), uCam), 2e4);
    vec2 t = max(1.5 - abs(at - g), 0.0);
    float w = t.x * t.y * (exp(-12.0 * abs(d - here) / here) + 1e-4);
    sum += texture(uVol, uv).rgb * w;
    all += w;
  }
  return sum / all;
}

/** One over the way to what stands at that depth, near enough to tell an edge by. */
float nearness(float z) { return uReversed > 0.5 ? z : 1.0 - z; }
bool apart(float a, float b) { return max(a, b) > 1.1 * min(a, b); }

/**
 * At the outline of what stands before drowned ground a pixel's samples hold both, and the sea would lie over all of it or
 * none. What is clear of the edge to either side tells how much is which: the ground is taken out, for the sea to fill.
 */
void parted(inout vec4 scene, inout float tScene, inout float tBed, vec3 dir, float z) {
  ivec2 at = ivec2(gl_FragCoord.xy);
  float here = nearness(z);
  for (int i = 0; i < 4; i++) {
    ivec2 o = ivec2(i < 2 ? i * 2 - 1 : 0, i < 2 ? 0 : i * 2 - 5);
    float zN = texelFetch(uDepth, at + o, 0).r;
    if (!apart(here, nearness(zN)) || isOpen(zN) || apart(here, nearness(texelFetch(uDepth, at - o, 0).r))) continue;
    float tN = distance(worldAt(vUv, zN), uCam);
    float front = min(tScene, tN), back = max(tScene, tN);
    if (uCam.y + dir.y * front <= 0.0 || uCam.y + dir.y * back > 0.0) continue;
    if (tN < tScene) o = -o;
    vec3 ground = texelFetch(uScene, at + o, 0).rgb, across = texelFetch(uScene, at - o, 0).rgb - ground;
    // The depth is that of one sample, so at least a quarter is of its kind; and it is all there is to go by where the two look alike.
    float low = tScene > front ? 0.0 : 0.25;
    float share = clamp((dot(scene.rgb - ground, across) + 0.004 * (low + 0.375)) / (dot(across, across) + 0.004), low, low + 0.75);
    scene = vec4(max(scene.rgb - ground * (1.0 - share), 0.0), share);
    tScene = front;
    tBed = back;
    return;
  }
}

void main() {
#ifndef COVER
  // The lake and the sanctuary already have water and atmosphere in the scene.
  if (uSea < 0.5) {
    gl_FragColor = vec4(untoned(texture(uScene, vUv).rgb), 1.0);
    return;
  }
#endif
  float z = texture(uDepth, vUv).r;
  vec3 dir = normalize(worldAt(vUv, 1.0 - uReversed) - uCam);
  float tScene = isOpen(z) ? 1e9 : distance(worldAt(vUv, z), uCam);
  vec4 scene = texture(uScene, vUv);
  float tBed = tScene;
  if (uSampled * uSea > 0.5 && uCam.y > 0.0 && dir.y < 0.0 && !isOpen(z)) parted(scene, tScene, tBed, dir, z);
  vec3 col = scene.rgb;
#ifdef COVER
  // What hangs before the scene hides it here, and hides what is behind the scene below.
  float tEdge = tScene;
  if (isOpen(z) && scene.a > 0.002 && scene.a < 0.998) {
    for (int i = 0; i < 4; i++) tEdge = min(tEdge, distAt((gl_FragCoord.xy + vec2(i < 2 ? i * 2 - 1 : 0, i < 2 ? 0 : i * 2 - 5)) / vec2(textureSize(uDepth, 0))));
  }
  vec4 before = coverAt(vUv, tEdge), all = coverAt(vUv, 1e9);
  col = col * (1.0 - before.a) + toned(before.rgb / max(before.a, 1e-4)) * before.a * scene.a;
#endif
  float tW = (uCam.y > 0.0 && dir.y < 0.0) ? uCam.y / -dir.y : 1e9;
  bool swell = false;
  if (uWaveSize.x > 0.05 && uCam.y > 0.0) {
    float tS = waveHit(dir, tW);
    swell = tS < tW;
    tW = min(tW, tS);
  }
  vec3 W = uCam + dir * min(tW, 5e5);
  vec2 dx = dFdx(W.xz);
  vec2 dy = dFdy(W.xz);
  if (uSea > 0.5 && tW < 5e5) {
    // The sea fills what the scene leaves of the pixel, and lies over whatever stands below the waterline.
    float cover = scene.a;
    if (swell && tW < tScene) {
      cover = 0.0;
      col = vec3(0.0);
    } else if (!isOpen(z)) {
      float above = uCam.y + dir.y * tScene;
      float px = tScene * uPx;
      if (above < px * 0.5) {
        float dry = clamp(above / px + 0.5, 0.0, 1.0);
        cover *= dry;
        col *= dry;
      }
    } else if (cover > 0.002) {
      // A sliver of something drowned is no part of the picture.
      float drowned = 0.0, dry = 0.0;
      for (int i = 0; i < 4; i++) {
        float zN = texelFetch(uDepth, ivec2(gl_FragCoord.xy) + ivec2(i < 2 ? i * 2 - 1 : 0, i < 2 ? 0 : i * 2 - 5), 0).r;
        if (isOpen(zN)) continue;
        if (worldAt(vUv, zN).y > 0.0) dry = 1.0; else drowned = 1.0;
      }
      if (drowned > dry) { cover = 0.0; col = vec3(0.0); }
    }
#ifdef COVER
    if (cover < 0.998) {
      vec3 sea = all.a > 0.995 ? vec3(0.0) : water(W, dx, dy, dir, tW, tW * uPx / max(-dir.y, 0.015), tBed);
      col += toned(sea * (1.0 - all.a) + all.rgb) * (1.0 - cover);
    }
#else
    // What the scene holds past its cover is added light, and the sea goes under that as a screen.
    if (cover < 0.998) col += toned(water(W, dx, dy, dir, tW, tW * uPx / max(-dir.y, 0.015), tBed)) * (1.0 - cover) * (1.0 - clamp(col - cover, 0.0, 1.0));
#endif
  }
  col = untoned(col);
  if (uShafts == 0.0) {
    gl_FragColor = vec4(col, 1.0);
    return;
  }
  vec2 o = uVolTexel * 0.5;
  vec3 loss = 0.25 * (texture(uVol, vUv + vec2(-o.x, -o.y)) + texture(uVol, vUv + vec2(o.x, -o.y)) + texture(uVol, vUv + vec2(-o.x, o.y)) + texture(uVol, vUv + vec2(o.x, o.y))).rgb;
  if (uShafts < 0.0) loss = shaftsByDepth(min(min(tScene, tW), 2e4));
  col = max(col - loss, col * 0.15);
  gl_FragColor = vec4(col, 1.0);
}
`,ru=`
uniform sampler2D uSrc;
uniform float uTexel;
varying vec2 vUv;
void main() {
  vec4 c = vec4(0.0);
  for (int i = 0; i < 4; i++) c += 0.25 * texture(uSrc, vUv + vec2(0.0, (float(i) - 1.5) * 1.5 * uTexel));
  gl_FragColor = c;
}
`,iu=`
uniform sampler2D uSrc;
uniform vec2 uTexel;
uniform float uKaris;
varying vec2 vUv;
// One bad pixel must not spread through the bloom, nor through the rain that is lit by it, into every later frame.
vec3 tap(vec2 o) { return clamp(texture(uSrc, vUv + o * uTexel).rgb, 0.0, 6e4); }
float w(vec3 c) { return uKaris > 0.5 ? 1.0 / (1.0 + dot(c, vec3(0.2126, 0.7152, 0.0722))) : 1.0; }
void main() {
  vec3 a = tap(vec2(-1.0, -1.0)), b = tap(vec2(1.0, -1.0)), c = tap(vec2(-1.0, 1.0)), d = tap(vec2(1.0, 1.0));
  float wa = w(a), wb = w(b), wc = w(c), wd = w(d);
  gl_FragColor = vec4((a * wa + b * wb + c * wc + d * wd) / (wa + wb + wc + wd), 1.0);
}
`,au=`
uniform sampler2D uSmall;
uniform sampler2D uSame;
uniform vec2 uTexel;
uniform float uWeight;
varying vec2 vUv;
void main() {
  // Pair the taps of the 1:2:1 tent in each axis. At phase f the four
  // neighbouring texels contribute (1-f, 2-f, 1+f, f) / 4.
  vec2 f = fract(vUv / uTexel - 0.5);
  vec2 w = (1.0 + 2.0 * f) * 0.25;
  vec2 a = vUv - ((1.0 - f) / (3.0 - 2.0 * f) + f) * uTexel;
  vec2 b = vUv + (1.0 + f / (1.0 + 2.0 * f) - f) * uTexel;
  vec3 top = mix(texture(uSmall, a).rgb, texture(uSmall, vec2(b.x, a.y)).rgb, w.x);
  vec3 bottom = mix(texture(uSmall, vec2(a.x, b.y)).rgb, texture(uSmall, b).rgb, w.x);
  gl_FragColor = vec4(texture(uSame, vUv).rgb + mix(top, bottom, w.y) * uWeight, 1.0);
}
`,ou=`
${v}
uniform sampler2D uHdr;
uniform vec2 uFootprint;
uniform sampler2D uBloom;
uniform float uBloomMix;
uniform vec4 uGlare;         // the sun on the screen, the shape of the frame, how much it dazzles
uniform float uExposure;
uniform float uContrast;
uniform float uSat;
uniform vec3 uShadowTint;
uniform vec3 uHighTint;
uniform float uVignette;
uniform float uFilm;
varying vec2 vUv;
float tri(vec2 p) { float a = fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); float b = fract(sin(dot(p + 0.37, vec2(39.3468, 11.135))) * 24634.6345); return a + b - 1.0; }
void main() {
  // On a single-sample target, soften one-pixel steps in the grade without another full-size pass.
  vec3 c;
  if (uFootprint.x > 0.0) {
    vec2 r = uFootprint * vec2(1.0, -1.0);
    c = (texture(uHdr, vUv - r).rgb + texture(uHdr, vUv + r).rgb
       + texture(uHdr, vUv - uFootprint).rgb + texture(uHdr, vUv + uFootprint).rgb) * 0.25;
  } else c = texture(uHdr, vUv).rgb;
  vec3 b = texture(uBloom, vUv).rgb;
  // Near the sun its light spills over every edge, and fades with distance from it.
  float glare = uGlare.w * exp(-length((vUv - uGlare.xy) * vec2(uGlare.z, 1.0)) / 0.11);
  c = (mix(c, b, uBloomMix) + b * glare) * uExposure;
  vec2 q = vUv - 0.5;
  c *= 1.0 - uVignette * dot(q, q) * 1.6;
  c = uFilm > 0.0 ? agx(c, uFilm) : neutral(max(c, 0.0));
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c *= mix(uShadowTint, uHighTint, smoothstep(0.02, 0.5, l));
  c = mix(vec3(l), c, uSat);
  c = toSrgb(clamp(c, 0.0, 1.0));
  vec3 s = c * c * (3.0 - 2.0 * c);
  c = mix(c, s, uContrast);
  c += tri(gl_FragCoord.xy) / 255.0;
  gl_FragColor = vec4(c, 1.0);
}
`,su=[`shell`,`cover`,`wake`,`reflection`,`floor`,`main`,`volume`,`composite`,`weather`,`bloom+grade`],cu=class{gl;ext;pending=[];samples=Object.fromEntries(su.map(e=>[e,[]]));open=null;enabled=!1;constructor(e){this.gl=e,this.ext=e.getExtension(`EXT_disjoint_timer_query_webgl2`)}get available(){return!!this.ext}begin(e){if(!this.enabled||!this.ext)return;let t=this.gl.createQuery();this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT,t),this.open=t,this.pending.push({name:e,query:t})}end(){this.open&&=(this.gl.endQuery(this.ext.TIME_ELAPSED_EXT),null)}poll(){if(!this.waiting)return;let e=this.gl.getParameter(this.ext.GPU_DISJOINT_EXT);for(;this.pending.length;){let{name:t,query:n}=this.pending[0];if(!this.gl.getQueryParameter(n,this.gl.QUERY_RESULT_AVAILABLE))break;let r=this.gl.getQueryParameter(n,this.gl.QUERY_RESULT);e||this.samples[t].push(r/1e6),this.gl.deleteQuery(n),this.pending.shift()}}get waiting(){return this.pending.length>0}reset(){for(let e of su)this.samples[e]=[]}},lu=1.35,uu=new L(0,0,0);function du(e,t,n=!1){if(!e)return!1;let r=e.elements,i=t.matrixWorld.elements;return Math.hypot(r[12]-i[12],r[13]-i[13],r[14]-i[14])<(n?20:.02*Math.max(i[13],25))&&r[8]*i[8]+r[9]*i[9]+r[10]*i[10]>.99}var ed=class{renderer;quality;shared;scene=new e;mirror=new A;aloft=new e;lift=0;timers;wake;samples=new ac;sky;main;refl;talls=[];floor;floorTalls=[];floorCam=new x;vol;hdr;downs=[];ups=[];shadow;volume;composite;tall;down;up;final;upscale;picture=null;scenery=null;plan=null;grade=null;sea;placeScene=new e;placeMirror=new A;weather=null;loading=0;failed;beginning=null;begun=!1;after=null;plain=()=>{};shadowStale=!1;generation=0;skyReady=!1;nextSky=null;textures=new Map;takes;width=1;height=1;shadowCam=new f;shadowDepth=new se;shadowDir=new F;shadowMeshes=[];shadowMaterials=[];scratchV=new F;invVP=new E;vpDir=new E;seaEye=null;floorEye=null;odd=!1;glare=new F;shown;constructor(e,t){this.renderer=e,this.quality=t,e.autoClear=!1,this.takes=lo(n=>{n.anisotropy=Math.min(n.anisotropy,t.surface),e.initTexture(n);let{width:r,height:i}=n.image;n.image.close(),n.image={width:r,height:i}}),this.timers=new cu(e.getContext()),this.shadow=new M(t.shadowMap,t.shadowMap,{depthBuffer:!0}),this.shadow.depthTexture=new oi(t.shadowMap,t.shadowMap,b),this.shadow.depthTexture.minFilter=this.shadow.depthTexture.magFilter=on,this.shadowCam.layers.set(1),this.shared={uSea:{value:1},uSunDir:{value:new F(0,1,0)},uSunCol:{value:new L},uSunSize:{value:.01},uSunDisc:{value:1},uSunDraw:{value:1},uHazeDir:{value:new F(0,1,0)},uHazeSun:{value:new L},uSunPath:{value:0},uCanopyFront:{value:-85},uGlint:{value:new L(0,0,0)},uShafts:{value:+!!t.shaftSteps},uAmb:{value:new L},uGround:{value:new L},uB0:{value:new F},uH0:{value:1e3},uA0:{value:new L},uG0:{value:.7},uGlow0:{value:new L(0,0,0)},uB1:{value:new F},uGlow1:{value:new L(0,0,0)},uCast:{value:new j(0,1,0,1)},uToward:{value:new L(1,1,1)},uAway:{value:new L(1,1,1)},uSkyRim:{value:0},uShelter:{value:new j(0,0,0,0)},uTime:{value:0},uReversed:{value:+!!e.capabilities.reversedDepthBuffer},uStands:{value:null},uNoise2:{value:ls()},uShadow:{value:this.shadow.depthTexture},uShadowMat:{value:new E},uShadowTexel:{value:1/t.shadowMap},uShadowBias:{value:1e-4},uReflect:{value:0},uPlane:{value:0},uWake:{value:null},uWakeInfo:{value:new j},uMirror:{value:null},uMirrorTall:{value:null},uMirrorTaller:{value:null},uMirrorVP:{value:this.vpDir},uFloor:{value:null},uFloorTall:{value:null},uFloorVP:{value:new E},uFloorOn:{value:0},uAbsorb:{value:new F},uPxPerRad:{value:1e3},uPano:{value:new S(new Uint8Array([0,0,0,255]),1,1)},uNextSky:{value:null},uSkyMix:{value:new F},uPanoInfo:{value:new j(0,0,1,1)},uPanoTint:{value:new j(1,1,1,0)},uPanoW:{value:1},uBake:{value:1},uBaked:{value:0},uRise:{value:0},uRoof:{value:new j(1,0,0,0)},uDust:{value:null},uWave:{value:new j(0,0,1,0)},uWaveSize:{value:new F},uHulls:{value:[new j,new j,new j]},uLampAt:{value:new F(0,-1e4,0)},uLampWay:{value:new F(0,0,1)},uLampCol:{value:new L(0,0,0)},uBody:{value:new j(0,-1e4,0,1)}},this.shared.uPano.value.needsUpdate=!0;let n=new M(2048,2048,{depthBuffer:!1,generateMipmaps:!0,minFilter:R}),r=new G(_,{});r.render(e,n),r.material.dispose(),this.shared.uDust.value=n.texture,this.sky=new o(new T(2,2),new N({uniforms:{...this.shared,uPx:{value:.001}},vertexShader:dl,fragmentShader:eu,depthWrite:!1})),this.sky.frustumCulled=!1,this.sky.renderOrder=1e3,this.scene.add(this.sky,this.mirror),this.placeScene.add(this.placeMirror),this.volume=new G(tu,{...this.shared,uDepth:{value:null},uInvVP:{value:this.invVP},uCam:{value:new F},uShaftSteps:{value:t.shaftSteps}}),this.sea={TAPS:t.sea.mirror,SHADES:t.sea.shade},this.composite=new G(nu,{...this.shared,uScene:{value:null},uDepth:{value:null},uRefl:{value:null},uTall:{value:null},uTaller:{value:null},uVol:{value:null},uInvVP:{value:this.invVP},uVPDir:{value:this.vpDir},uCam:{value:new F},uPx:{value:.001},uVolTexel:{value:new I},uChop:{value:os(t.anisotropy)},uWind:{value:0},uRipple:{value:1},uGust:{value:300},uFilmed:{value:.02},uScatter:{value:new F},uBasin:{value:new j},uRain:{value:0},uSwell:{value:new j},uCalm:{value:new j},uCalmBy:{value:0},uReflSize:{value:1},uStreak:{value:1},uFar:{value:0},uSampled:{value:0}}),this.composite.material.defines=this.sea,this.tall=new G(ru,{uSrc:{value:null},uTexel:{value:1}}),this.down=new G(iu,{uSrc:{value:null},uTexel:{value:new I},uKaris:{value:0}}),this.up=new G(au,{uSmall:{value:null},uSame:{value:null},uTexel:{value:new I},uWeight:{value:1}}),this.final=new G(ou,{uHdr:{value:null},uFootprint:{value:new I},uBloom:{value:null},uBloomMix:{value:.05},uGlare:{value:new j},uExposure:{value:1},uContrast:{value:.3},uSat:{value:1},uShadowTint:{value:new L(1,1,1)},uHighTint:{value:new L(1,1,1)},uVignette:{value:.3},uFilm:{value:0}}),this.upscale=new G(dc,{uPicture:{value:null}}),this.wake=new tc(t.wakeCells,t.wakeCells===512?384:256)}texture(e){let t=this.textures.get(e);return t||(t=co(`/cyberworlds/`+e,{flipY:!0,repeat:`across`},this.takes).come,this.textures.set(e,t)),t}get ready(){if(this.failed)throw this.failed;return this.begun&&this.loading===0}async whole(){await this.beginning,await this.afterFirst()}afterFirst(){return this.after??=(()=>{this.plain(!1);let e=this.build(this.scene,this.aloft);return this.plain(!0),Promise.all([e.then(()=>this.plain(!1)),is()])})()}build(...e){let t=this.renderer,n=new x,r=t.getRenderTarget();t.setRenderTarget(this.shadow);let i=e.map(e=>t.compileAsync(e,n));return t.setRenderTarget(r),Promise.all(i)}async begin(){this.samples.adopt(this.scene),this.plain=ns(),this.plain(!0);let t=[];this.scene.traverseVisible(e=>`material`in e&&t.push(e));let n=new e().add(new o(new T,this.shadowDepth),new er(new T,this.shadowDepth,1)),r=[this.volume,this.composite,this.tall,this.down,this.up,...this.quality.scale<1?[this.final]:[]],i=this.build(...t,n,this.aloft,this.wake.scene,...this.weather?.scenes??[],...r.map(e=>e.scene));this.renderer.setRenderTarget(null);let a=this.renderer.compileAsync((this.quality.scale<1?this.upscale:this.final).scene,new x);await Promise.all([i,a,uo()]),this.begun=!0}setSize(e,t){this.width=Math.max(1,Math.round(e*this.quality.scale)),this.height=Math.max(1,Math.round(t*this.quality.scale)),this.seaEye=this.floorEye=null;for(let e of[this.main,this.refl,this.floor,this.vol,this.hdr,this.picture,...this.floorTalls,...this.talls,...this.downs,...this.ups])e?.dispose();let n={type:k,format:p,minFilter:z,magFilter:z,generateMipmaps:!1};this.main=new M(this.width,this.height,{...n,samples:this.width*this.height>5e6?0:this.quality.msaa,depthBuffer:!0});let r=this.main.samples?0:.23;this.composite.u.uSampled.value=+!!this.main.samples,this.final.u.uFootprint.value.set(r/this.width,r/this.height),this.main.depthTexture=new oi(this.width,this.height,b);let i=Math.min(this.quality.reflection,640/this.height),a=Math.round(this.width*i),o=Math.round(this.height*i);this.refl=new M(a,o,{...n,depthBuffer:!0}),this.talls=[4,16].map(e=>new M(a,Math.ceil(o/e),{...n,depthBuffer:!1}));let s=Math.round(this.width*this.quality.floor),c=Math.round(this.height*this.quality.floor*lu);this.floor=new M(s,c,{...n,depthBuffer:!0}),this.floorTalls=[4,16].map(e=>new M(s,Math.ceil(c/e),{...n,depthBuffer:!1})),this.vol=new M(Math.round(this.width*this.quality.volume),Math.round(this.height*this.quality.volume),{...n,depthBuffer:!1}),this.hdr=new M(this.width,this.height,{...n,depthBuffer:!1}),this.picture=this.quality.scale<1?new M(this.width,this.height,{...n,depthBuffer:!1}):null;let l=this.renderer.extensions.has(`EXT_color_buffer_float`)?{...n,type:un,format:y,depthBuffer:!1}:{...n,depthBuffer:!1};this.downs=[],this.ups=[];let u=+(this.height>1600),d=this.width>>u,f=this.height>>u;for(let e=0;e<this.quality.bloomLevels-u;e++)d=Math.max(1,d>>1),f=Math.max(1,f>>1),this.downs.push(new M(d,f,l)),e+1<this.quality.bloomLevels-u&&this.ups.push(new M(d,f,l));this.composite.u.uVolTexel.value.set(1/this.vol.width,1/this.vol.height),this.scenery?.cover?.setSize(this.width,this.height)}teach({cover:e,shore:t}){let n=this.composite.material;e&&Object.assign(n.uniforms,e.uniforms),this.plan?.dispose(),this.plan=t?lc(this.renderer,t):null,t&&Object.assign(n.uniforms,{uShore:{value:this.plan.texture},uShoreOver:{value:new F(...t.over)}}),n.defines={...this.sea,...e&&{COVER:1},...t&&{SHORE:1}},n.fragmentShader=nu.replace(`COVER_GLSL`,e?.glsl??``).replace(`SHORE_GLSL`,t?uc:``),n.needsUpdate=!0,e?.setSize(this.width,this.height)}setWorld(e,t){this.scenery&&this.mirror.remove(this.scenery.group),(this.scenery?.cover!==t.cover||this.scenery?.shore!==t.shore)&&this.teach(t),this.scenery=t,this.shared.uSea.value=+(t.waterline===void 0),t.ownSky?this.sky.removeFromParent():this.sky.parent||this.scene.add(this.sky),this.mirror.add(t.group),eo(this.sky,...t.shell),t.group.traverse(e=>{for(let t of Object.values(e.material?.uniforms??{}))t.value?.isTexture&&(t.value.anisotropy=Math.min(t.value.anisotropy,this.quality.surface))});let n=this.shared,r=e.sun;this.tune(e);let i=++this.generation;this.weather?.dispose();let a=e.weather;this.weather=a&&(a.falls.length||a.plumes.length)?new ll(this.shared,a):null;let o=e.sky;this.loading++,this.texture(o.file).then(e=>{this.loading--,i===this.generation&&(n.uPano.value=e,this.skyReady=!0,this.nextSky=null,n.uNextSky.value=null,n.uSkyMix.value.set(0,0,0),n.uPanoInfo.value.set(o.sunU,r.azimuth,90/(90+o.below),o.gain),n.uPanoTint.value.set(...o.tint??[1,1,1],o.grey??0),n.uPanoW.value=e.image.width)}).catch(e=>{this.failed=e});let s=this.composite.u;s.uBasin.value.set(...t.basin);let c=t.calm;s.uCalmBy.value=c?.share??0,c&&s.uCalm.value.set(c.x,c.z,...c.half),this.reshadow(),this.beginning??=this.begin().catch(e=>{this.failed=e})}tune(e){let t=this.shared,n=e.sun;t.uSunDir.value.set(...la(n)),t.uSunCol.value.setRGB(...n.color),t.uHazeDir.value.copy(t.uSunDir.value),t.uHazeSun.value.copy(t.uSunCol.value),t.uSunSize.value=n.size,t.uSunDisc.value=n.disc,t.uSunDraw.value=+!n.hidden,t.uAmb.value.setRGB(...e.ambient),t.uGround.value.setRGB(...e.ground),t.uB0.value.set(...e.haze.extinction),t.uH0.value=e.haze.height,t.uA0.value.setRGB(...e.haze.albedo),t.uG0.value=e.haze.g,t.uGlow0.value.setRGB(...e.haze.glow??[0,0,0]),t.uB1.value.set(...e.veil?.extinction??[0,0,0]),t.uGlow1.value.setRGB(...e.veil?.glow??[0,0,0]);let r=e.haze.cast;r?.way?(this.scratchV.set(r.way[0],r.way[1],r.way[2]).normalize(),t.uCast.value.set(this.scratchV.x,this.scratchV.y,this.scratchV.z,r.close)):t.uCast.value.set(...la(n),r?.close??1),t.uToward.value.setRGB(...r?.toward??[1,1,1]),t.uAway.value.setRGB(...r?.away??[1,1,1]),t.uSkyRim.value=e.veil?.rim??0,t.uAbsorb.value.set(...e.water.absorb),t.uBake.value=e.bake;let i=this.composite.u,a=e.water;i.uRipple.value=a.ripple,i.uGust.value=a.gust,i.uFilmed.value=a.film??.02,i.uScatter.value.set(...a.scatter),i.uRain.value=a.rain,i.uSwell.value.set(a.swell.amplitude,Math.PI*2/a.swell.length,a.swell.heading,0),i.uWind.value=a.wind,this.grade=e.grade}relight(e){if(!this.skyReady)return;this.tune(e);let t=this.shared;t.uPanoInfo.value.w=e.sky.gain,t.uPanoTint.value.set(...e.sky.tint??[1,1,1],e.sky.grey??0)}turn(e,t,n){this.weather?.thin(n);let r=this.shared.uSkyMix.value;if(r.set(t,this.shared.uNextSky.value?e.gain:0,e.sunU-this.shared.uPanoInfo.value.x),this.nextSky===e.file)return;this.nextSky=e.file,r.y=0,this.loading++;let i=this.generation;this.texture(e.file).then(t=>{this.loading--,this.generation===i&&this.nextSky===e.file&&(this.shared.uNextSky.value=t,r.y=e.gain)}).catch(e=>{this.failed=e})}reshadow(){this.shadowStale=!0}drawShadow(){this.shadowStale=!1;let e=this.scenery.bounds,t=this.shadowDir.copy(this.shared.uSunDir.value),n=this.shadowCam,r=e.radius,i=2*r+20;n.left=-r,n.right=r,n.top=r,n.bottom=-r,n.near=0,n.far=i,n.position.copy(e.center).addScaledVector(t,r+10),n.up.set(0,1,0),n.lookAt(e.center),n.updateMatrixWorld(),n.updateProjectionMatrix();let a=this.shared;a.uShadowBias.value=3/i;let s=this.shadowMeshes,c=this.shadowMaterials;s.length=0,c.length=0,this.scene.traverse(e=>{e instanceof o&&e.layers.isEnabled(1)&&(s.push(e),c.push(e.material),e.material=e.customDepthMaterial??this.shadowDepth)}),this.sky.visible=!1,this.scene.updateMatrixWorld(!0),this.renderer.setRenderTarget(this.shadow),this.renderer.setClearColor(0xffffff,1),this.renderer.clear(!0,!0,!0),this.renderer.render(this.scene,n);let l=a.uReversed.value;a.uShadowMat.value.set(.5,0,0,.5,0,.5,0,.5,0,0,l?1:.5,l?0:.5,0,0,0,1).multiply(n.projectionMatrix).multiply(n.matrixWorldInverse);for(let e=0;e<s.length;e++)s[e].material=c[e];s.length=0,c.length=0,this.sky.visible=!0,this.renderer.setRenderTarget(null)}async profile(e,t=60){let n=e=>{let t=Math.floor(e.length/10),n=[...e].sort((e,t)=>e-t).slice(t,e.length-t);return n.reduce((e,t)=>e+t,0)/Math.max(n.length,1)},r=()=>new Promise(e=>requestAnimationFrame(e)),{port1:i,port2:a}=new MessageChannel,o=()=>new Promise(e=>{i.onmessage=()=>e(),a.postMessage(0)});this.timers.enabled=!0,this.timers.reset();let s=this.renderer.getContext(),c=[],l=[],u=null;await r();let d=performance.now();for(let n=0;n<t;n++){let t=performance.now();e(),l.push(performance.now()-t);let n=s.fenceSync(s.SYNC_GPU_COMMANDS_COMPLETE,0);for(s.flush(),await r();u&&s.getSyncParameter(u,s.SYNC_STATUS)!==s.SIGNALED;)await o();u&&s.deleteSync(u),u=n;let i=performance.now();c.push(i-d),d=i}for(let e=0;e<600&&this.timers.waiting;e++)await r(),this.timers.poll();this.timers.enabled=!1,i.close();let f=Object.fromEntries(su.map(e=>[e,+n(this.timers.samples[e]).toFixed(3)])),p=this.timers.samples.main.map((e,t)=>su.reduce((e,n)=>e+(this.timers.samples[n][t]??0),0)),m=+Object.values(f).reduce((e,t)=>e+t,0).toFixed(3),{info:h}=this.renderer;return h.autoReset=!1,h.reset(),e(),h.autoReset=!0,{available:this.timers.available,ms:{...f,total:m},frame:+n(c).toFixed(2),late:+(p.sort((e,t)=>e-t)[Math.floor(p.length*.95)]??0).toFixed(2),page:+n(l).toFixed(2),calls:h.render.calls,triangles:h.render.triangles}}markFirst(){let e=this.renderer.getContext();this.shown&&e.getSyncParameter(this.shown,e.SYNC_STATUS)===e.SIGNALED&&(e.deleteSync(this.shown),this.shown=null,performance.mark(`first view`),this.afterFirst())}flip(e,t=this.mirror){this.shared.uReflect.value=e===null?0:1,this.shared.uPlane.value=e??0,t.scale.y=e===null?1:-1,t.position.y=2*(e??0),t.updateMatrixWorld(!0)}smear(e,t){this.tall.u.uSrc.value=e.texture,this.tall.u.uTexel.value=1/e.height,this.tall.render(this.renderer,t)}setSwell(e){e&&this.shared.uWave.value.set(e.x,e.z,e.dx,e.dz),this.shared.uWaveSize.value.set(e?.height??0,e?.reach??1,Math.min(1,(e?.height??0)/3))}render(e,t,n,r){this.begun&&(this.timers.poll(),this.markFirst(),this.timers.begin(`wake`),(this.scenery?.waterline===void 0||this.scenery.wakes)&&this.wake.update(this.renderer,n,r.x,r.z,r.heading,r.halfLength,r.onWater),this.timers.end(),this.expose(e,t,n===0),this.finish(this.hdr.texture,this.grade,e))}expose(e,t,n=!1){let r=this.shared;this.scenery?.meet?.(e.position),this.shadowStale&&this.drawShadow();let i=this.renderer;r.uTime.value=t,r.uWake.value=this.wake.texture,r.uWakeInfo.value.set(this.wake.origin.x,this.wake.origin.y,this.wake.size,1/this.quality.wakeCells),e.updateMatrixWorld();let a=this.height/(2*Math.tan(e.fov*Math.PI/360));r.uPxPerRad.value=a,this.sky.material.uniforms.uPx.value=1/a,this.samples.adopt(this.scene),i.setClearColor(0,1);let o=this.scenery?.cover;o&&(this.timers.begin(`cover`),o.draw(i,e),this.timers.end());let s=this.scenery?.floor;r.uFloorOn.value=s&&e.position.y>s.y?1-at.smoothstep(s.over.distanceToPoint(e.position),s.near,s.near*1.5):0;let c=s&&r.uFloorOn.value>0;this.odd=!this.odd;let l=n||!this.quality.turns||this.odd||!du(this.seaEye,e,this.scenery?.rough),u=c&&(n||!this.quality.turns||!this.odd||!du(this.floorEye,e));this.invVP.copy(e.projectionMatrix).multiply(e.matrixWorldInverse).invert();let d=this.scenery?.waterline;if(r.uMirror.value=r.uMirrorTall.value=r.uMirrorTaller.value=null,this.timers.begin(`reflection`),l&&(this.flip(d??0),i.setRenderTarget(this.refl),i.clear(!0,!0,!1),this.scenery.group.visible=e.position.y<(this.scenery.mirrorBelow??1/0),this.scenery.mirrors?.(!0),this.samples.mirrored(()=>i.render(this.scene,e)),this.scenery.mirrors?.(!1),this.scenery.group.visible=!0,this.weather?.drawMirror(i,e,t,this.refl),this.smear(this.refl,this.talls[0]),this.smear(this.talls[0],this.talls[1]),(this.seaEye??=new E).copy(e.matrixWorld),this.vpDir.copy(e.matrixWorldInverse).setPosition(0,0,0).premultiply(e.projectionMatrix)),r.uMirror.value=this.refl.texture,r.uMirrorTall.value=this.talls[0].texture,r.uMirrorTaller.value=this.talls[1].texture,this.timers.end(),this.timers.begin(`floor`),s&&u){let t=this.floorCam;t.copy(e,!1),t.fov=Math.atan(Math.tan(e.fov*Math.PI/360)*lu)*360/Math.PI,t.aspect=e.aspect/lu,t.updateProjectionMatrix(),t.updateMatrixWorld(),r.uFloorVP.value.copy(t.projectionMatrix).multiply(t.matrixWorldInverse),r.uFloor.value=r.uFloorTall.value=null,this.flip(s.y),i.setRenderTarget(this.floor),i.clear(!0,!0,!1),this.scenery.mirrors?.(!0),i.render(this.scene,t),this.scenery.mirrors?.(!1),this.smear(this.floor,this.floorTalls[0]),this.smear(this.floorTalls[0],this.floorTalls[1]),(this.floorEye??=new E).copy(e.matrixWorld),r.uFloor.value=this.floor.texture,r.uFloorTall.value=this.floorTalls[1].texture}(l||u)&&this.flip(null),this.timers.end(),this.timers.begin(`main`),i.setRenderTarget(this.main),i.clear(!0,!0,!1),this.samples.begin(),i.render(this.scene,e),this.samples.end(),this.timers.end(),this.timers.begin(`volume`);let f=this.volume.u;f.uDepth.value=this.main.depthTexture,f.uCam.value.copy(e.position),d===void 0&&r.uShafts.value!==0&&this.volume.render(i,this.vol),this.timers.end(),this.timers.begin(`composite`);let p=this.composite.u;p.uScene.value=this.main.texture,p.uDepth.value=this.main.depthTexture,p.uRefl.value=this.refl.texture,p.uTall.value=this.talls[0].texture,p.uTaller.value=this.talls[1].texture,p.uVol.value=this.vol.texture,p.uCam.value.copy(e.position),p.uPx.value=1/a,p.uStreak.value=a/this.height;let m=this.scenery?.bounds;p.uFar.value=m&&d===void 0?at.smoothstep(m.center.distanceTo(e.position),m.radius*.8,m.radius*1.4):0,p.uReflSize.value=this.refl.height,this.composite.render(i,this.hdr),r.uStands.value=this.main.depthTexture,i.render(this.aloft,e),this.timers.end(),this.timers.begin(`weather`),this.weather?.draw(i,e,t,this.hdr,this.main.depthTexture,this.invVP,this.ups[0].texture),this.timers.end()}sceneOf(e){return e.root.parent!==this.placeMirror&&(this.placeMirror.clear().add(e.root),eo(...e.shell??[e.root])),this.placeScene}renderPlace(e,t,n){let r=this.shared,i=this.renderer;this.timers.poll();let{window:a}=e;a?.stale&&(a.stale=!1,this.expose(a.camera,n),this.down.u.uSrc.value=this.hdr.texture,this.down.u.uTexel.value.set(1/this.width,1/this.height),this.down.u.uKaris.value=0,this.down.render(i,a.to)),r.uTime.value=n,t.updateMatrixWorld(),r.uPxPerRad.value=this.height/(2*Math.tan(t.fov*Math.PI/360));let o=this.sceneOf(e),s=r.uSunCol.value;r.uSunCol.value=uu,i.setClearColor(0,1),this.timers.begin(`reflection`);let c=r.uFloor.value;r.uFloor.value=null,r.uMirror.value=null,e.mirror!==void 0&&(this.flip(e.mirror,this.placeMirror),i.setRenderTarget(this.refl),i.clear(!0,!0,!1),i.render(o,t),r.uFloor.value=this.refl.texture),this.flip(null,this.placeMirror),this.timers.end(),this.timers.begin(`main`),i.setRenderTarget(this.main),i.clear(!0,!0,!1),i.render(o,t),this.timers.end(),r.uFloor.value=c,r.uSunCol.value=s,this.finish(this.main.texture,e.grade)}finish(e,t,n){let r=this.renderer;this.timers.begin(`bloom+grade`);let i=e,a=this.width,o=this.height;this.downs.forEach((e,t)=>{this.down.u.uSrc.value=i,this.down.u.uTexel.value.set(1/a,1/o),this.down.u.uKaris.value=+(t===0),this.down.render(r,e),i=e.texture,a=e.width,o=e.height});let s=this.downs[this.downs.length-1].texture;for(let e=this.downs.length-2;e>=0;e--){let t=this.downs[e+1];this.up.u.uSmall.value=s,this.up.u.uSame.value=this.downs[e].texture,this.up.u.uTexel.value.set(1/t.width,1/t.height),this.up.u.uWeight.value=.85,this.up.render(r,this.ups[e]),s=this.ups[e].texture}let c=this.final.u;if(c.uBloomMix.value=t.bloom,c.uExposure.value=t.exposure*((n&&this.scenery?.opens?.(n.position))??1),c.uContrast.value=t.contrast,c.uSat.value=t.saturation,c.uShadowTint.value.setRGB(...t.shadows),c.uHighTint.value.setRGB(...t.highlights),c.uVignette.value=t.vignette,c.uFilm.value=t.film??0,c.uHdr.value=e,c.uBloom.value=s,c.uGlare.value.set(0,0,1,0),n){let e=this.shared,t=this.glare.copy(e.uSunDir.value).transformDirection(n.matrixWorldInverse),r=e.uSunDraw.value*at.smoothstep(-t.z,.1,.4);t.applyMatrix4(n.projectionMatrix),c.uGlare.value.set(t.x*.5+.5,t.y*.5+.5,n.aspect,r*.1)}this.final.render(r,this.picture),this.picture&&(this.upscale.u.uPicture.value=this.picture.texture,this.upscale.render(r,null)),this.timers.end();let l=r.getContext();this.shown===void 0&&this.ready&&(this.shown=l.fenceSync(l.SYNC_GPU_COMMANDS_COMPLETE,0))}},td=(function(){var e=new Uint8Array([0,97,115,109,1,0,0,0,1,4,1,96,0,0,3,3,2,0,0,5,3,1,0,1,12,1,0,10,22,2,12,0,65,0,65,0,65,0,252,10,0,0,11,7,0,65,0,253,15,26,11]),t=new Uint8Array([32,0,65,2,1,106,34,33,3,128,11,4,13,64,6,253,10,7,15,116,127,5,8,12,40,16,19,54,20,9,27,255,113,17,42,67,24,23,146,148,18,14,22,45,70,69,56,114,101,21,25,63,75,136,108,28,118,29,73,115]);if(typeof WebAssembly!=`object`)return{supported:!1};var n=WebAssembly.validate(e)?a(`b9H79TebbbeKl9Gbb9Gvuuuuueu9Giuuub9Geueuixkbbebeeddddilve9Weeeviebeoweuecj:Gdkr;Neqo9TW9T9VV95dbH9F9F939H79T9F9J9H229F9Jt9VV7bb8A9TW79O9V9Wt9F9KW9J9V9KW9wWVtW949c919M9MWVbdY9TW79O9V9Wt9F9KW9J9V9KW69U9KW949c919M9MWVblE9TW79O9V9Wt9F9KW9J9V9KW69U9KW949tWG91W9U9JWbvL9TW79O9V9Wt9F9KW9J9V9KWS9P2tWV9p9JtboK9TW79O9V9Wt9F9KW9J9V9KWS9P2tWV9r919HtbrL9TW79O9V9Wt9F9KW9J9V9KWS9P2tWVT949WbwY9TW79O9V9Wt9F9KW9J9V9KWS9P2tWVJ9V29VVbDl79IV9Rbqq:I9Dklbzik94evu8Jjjjjbcz9Rhbcbheincbhdcbhiinabcwfadfaicjuaead4ceGglE86bbaialfhiadcefgdcw9hmbkaeai86b:q:W:cjbaecitab8Piw83i:q:G:cjbaecefgecjd9hmbkk:SBlEud97dur978Jjjjjbcj;kb9Rgv8Kjjjjbc9:hodnalTmbcuhoaiRbbgrc;WeGc:Ge9hmbarcsGgwce0mbc9:hoalcufadcd4cbawEgDadfgrcKcaawEgqaraq0Egk6mbaialfgxar9RhodnadTgmmbavaoad;8qbbkaicefhPcj;abad9Uc;WFbGcjdadca0EhsdndndnadTmbaoadfhzcbhHinaeaH9nmdaxaP9RaD6miabaHad2fgOavcjdfasaeaH9RaHasfae6EgAaAcsfgoc9WGgCSEhXaPaDfhQaocl4cifcd4hLavcj;cbfaCcetfhKavcj;cbfaCci2fhYavcj;cbfaCfh8AcbhEaoc;ab6h3incbh5dnawTmbaPaEcd4fRbbh5kcbh8Eavcj;cbfh8Findndndndna5a8Ecet4ciGgoc9:fPdebdkaxaQ9RaC6mwdnaCTmbavcj;cbfa8EaC2faQaC;8qbbkaQaAfhQxdkaCTmeavcj;cbfa8EaC2fcbaC;8kbxekaxaQ9RaL6moaoclVcbawEhraQaLfhocbhidna3mbaxao9Rc;Gb6mbcbhlina8FalfhidndndndndndnaQalco4fRbbgqciGarfPDbedibledibkaipxbbbbbbbbbbbbbbbbpklbxlkaiaopbblaopbbbgaclp:meaapmbzeHdOiAlCvXoQrLgacdp:meaapmbzeHdOiAlCvXoQrLpxiiiiiiiiiiiiiiiip9oghpxiiiiiiiiiiiiiiiip8Jgap5b9cjF;8;4;W;G;ab9:9cU1:Nggcitpbi:q:G:cjbagRb:q:W:cjbggpsaap5e9cjF;8;4;W;G;ab9:9cU1:Ng8Jcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPahaap9spklbagaoclffa8JRb:q:W:cjbfhoxikaiaopbbwaopbbbgaclp:meaapmbzeHdOiAlCvXoQrLpxssssssssssssssssp9oghpxssssssssssssssssp8Jgap5b9cjF;8;4;W;G;ab9:9cU1:Nggcitpbi:q:G:cjbagRb:q:W:cjbggpsaap5e9cjF;8;4;W;G;ab9:9cU1:Ng8Jcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPahaap9spklbagaocwffa8JRb:q:W:cjbfhoxdkaiaopbbbpklbaoczfhoxekaiaopbbdaoRbbggcitpbi:q:G:cjbagRb:q:W:cjbggpsaoRbeg8Jcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPpklbagaocdffa8JRb:q:W:cjbfhokdndndndndndnaqcd4ciGarfPDbedibledibkaiczfpxbbbbbbbbbbbbbbbbpklbxlkaiczfaopbblaopbbbgaclp:meaapmbzeHdOiAlCvXoQrLgacdp:meaapmbzeHdOiAlCvXoQrLpxiiiiiiiiiiiiiiiip9oghpxiiiiiiiiiiiiiiiip8Jgap5b9cjF;8;4;W;G;ab9:9cU1:Nggcitpbi:q:G:cjbagRb:q:W:cjbggpsaap5e9cjF;8;4;W;G;ab9:9cU1:Ng8Jcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPahaap9spklbagaoclffa8JRb:q:W:cjbfhoxikaiczfaopbbwaopbbbgaclp:meaapmbzeHdOiAlCvXoQrLpxssssssssssssssssp9oghpxssssssssssssssssp8Jgap5b9cjF;8;4;W;G;ab9:9cU1:Nggcitpbi:q:G:cjbagRb:q:W:cjbggpsaap5e9cjF;8;4;W;G;ab9:9cU1:Ng8Jcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPahaap9spklbagaocwffa8JRb:q:W:cjbfhoxdkaiczfaopbbbpklbaoczfhoxekaiczfaopbbdaoRbbggcitpbi:q:G:cjbagRb:q:W:cjbggpsaoRbeg8Jcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPpklbagaocdffa8JRb:q:W:cjbfhokdndndndndndnaqcl4ciGarfPDbedibledibkaicafpxbbbbbbbbbbbbbbbbpklbxlkaicafaopbblaopbbbgaclp:meaapmbzeHdOiAlCvXoQrLgacdp:meaapmbzeHdOiAlCvXoQrLpxiiiiiiiiiiiiiiiip9oghpxiiiiiiiiiiiiiiiip8Jgap5b9cjF;8;4;W;G;ab9:9cU1:Nggcitpbi:q:G:cjbagRb:q:W:cjbggpsaap5e9cjF;8;4;W;G;ab9:9cU1:Ng8Jcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPahaap9spklbagaoclffa8JRb:q:W:cjbfhoxikaicafaopbbwaopbbbgaclp:meaapmbzeHdOiAlCvXoQrLpxssssssssssssssssp9oghpxssssssssssssssssp8Jgap5b9cjF;8;4;W;G;ab9:9cU1:Nggcitpbi:q:G:cjbagRb:q:W:cjbggpsaap5e9cjF;8;4;W;G;ab9:9cU1:Ng8Jcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPahaap9spklbagaocwffa8JRb:q:W:cjbfhoxdkaicafaopbbbpklbaoczfhoxekaicafaopbbdaoRbbggcitpbi:q:G:cjbagRb:q:W:cjbggpsaoRbeg8Jcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPpklbagaocdffa8JRb:q:W:cjbfhokdndndndndndnaqco4arfPDbedibledibkaic8Wfpxbbbbbbbbbbbbbbbbpklbxlkaic8Wfaopbblaopbbbgaclp:meaapmbzeHdOiAlCvXoQrLgacdp:meaapmbzeHdOiAlCvXoQrLpxiiiiiiiiiiiiiiiip9oghpxiiiiiiiiiiiiiiiip8Jgap5b9cjF;8;4;W;G;ab9:9cU1:Ngicitpbi:q:G:cjbaiRb:q:W:cjbgipsaap5e9cjF;8;4;W;G;ab9:9cU1:Ngqcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPahaap9spklbaiaoclffaqRb:q:W:cjbfhoxikaic8Wfaopbbwaopbbbgaclp:meaapmbzeHdOiAlCvXoQrLpxssssssssssssssssp9oghpxssssssssssssssssp8Jgap5b9cjF;8;4;W;G;ab9:9cU1:Ngicitpbi:q:G:cjbaiRb:q:W:cjbgipsaap5e9cjF;8;4;W;G;ab9:9cU1:Ngqcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPahaap9spklbaiaocwffaqRb:q:W:cjbfhoxdkaic8Wfaopbbbpklbaoczfhoxekaic8WfaopbbdaoRbbgicitpbi:q:G:cjbaiRb:q:W:cjbgipsaoRbegqcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPpklbaiaocdffaqRb:q:W:cjbfhokalc;abfhialcjefaC0meaihlaxao9Rc;Fb0mbkkdnaiaC9pmbaici4hlinaxao9RcK6mwa8FaifhqdndndndndndnaQaico4fRbbalcoG4ciGarfPDbedibledibkaqpxbbbbbbbbbbbbbbbbpkbbxlkaqaopbblaopbbbgaclp:meaapmbzeHdOiAlCvXoQrLgacdp:meaapmbzeHdOiAlCvXoQrLpxiiiiiiiiiiiiiiiip9oghpxiiiiiiiiiiiiiiiip8Jgap5b9cjF;8;4;W;G;ab9:9cU1:Nggcitpbi:q:G:cjbagRb:q:W:cjbggpsaap5e9cjF;8;4;W;G;ab9:9cU1:Ng8Jcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPahaap9spkbbagaoclffa8JRb:q:W:cjbfhoxikaqaopbbwaopbbbgaclp:meaapmbzeHdOiAlCvXoQrLpxssssssssssssssssp9oghpxssssssssssssssssp8Jgap5b9cjF;8;4;W;G;ab9:9cU1:Nggcitpbi:q:G:cjbagRb:q:W:cjbggpsaap5e9cjF;8;4;W;G;ab9:9cU1:Ng8Jcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPahaap9spkbbagaocwffa8JRb:q:W:cjbfhoxdkaqaopbbbpkbbaoczfhoxekaqaopbbdaoRbbggcitpbi:q:G:cjbagRb:q:W:cjbggpsaoRbeg8Jcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPpkbbagaocdffa8JRb:q:W:cjbfhokalcdfhlaiczfgiaC6mbkkaohQaoTmoka8FaCfh8Fa8Ecefg8Ecl9hmbkdndndndnawTmbazaEcd4fRbbglciGPlbedwbkaCTmdaXaEfhlavaEfpbdbh8Kcbhoinalavcj;cbfaofpblbg8La8Aaofpblbg8MpmbzeHdOiAlCvXoQrLg8NaKaofpblbgyaYaofpblbg8PpmbzeHdOiAlCvXoQrLgIpmbezHdiOAlvCXorQLgacep9Taapxeeeeeeeeeeeeeeeeghp9op9Hp9rgaa8Kp9Ug8Kp9Abbbaladfgla8Kaaaapmlvorlvorlvorlvorp9Ug8Kp9Abbbaladfgla8KaaaapmwDqkwDqkwDqkwDqkp9Ug8Kp9Abbbaladfgla8KaaaapmxmPsxmPsxmPsxmPsp9Ug8Kp9Abbbaladfgla8Ka8NaIpmwDKYqk8AExm35Ps8E8Fgacep9Taaahp9op9Hp9rgap9Ug8Kp9Abbbaladfgla8Kaaaapmlvorlvorlvorlvorp9Ug8Kp9Abbbaladfgla8KaaaapmwDqkwDqkwDqkwDqkp9Ug8Kp9Abbbaladfgla8KaaaapmxmPsxmPsxmPsxmPsp9Ug8Kp9Abbbaladfgla8Ka8La8MpmwKDYq8AkEx3m5P8Es8Fg8Laya8PpmwKDYq8AkEx3m5P8Es8Fg8MpmbezHdiOAlvCXorQLgacep9Taaahp9op9Hp9rgap9Ug8Kp9Abbbaladfgla8Kaaaapmlvorlvorlvorlvorp9Ug8Kp9Abbbaladfgla8KaaaapmwDqkwDqkwDqkwDqkp9Ug8Kp9Abbbaladfgla8KaaaapmxmPsxmPsxmPsxmPsp9Ug8Kp9Abbbaladfgla8Ka8La8MpmwDKYqk8AExm35Ps8E8Fgacep9Taaahp9op9Hp9rgap9Ughp9Abbbaladfglahaaaapmlvorlvorlvorlvorp9Ughp9AbbbaladfglahaaaapmwDqkwDqkwDqkwDqkp9Ughp9AbbbaladfglahaaaapmxmPsxmPsxmPsxmPsp9Ug8Kp9AbbbaladfhlaoczfgoaC6mbxikkaCTmeaXaEfhlavaEfpbdbh8Kcbhoinalavcj;cbfaofpblbg8La8Aaofpblbg8MpmbzeHdOiAlCvXoQrLg8NaKaofpblbgyaYaofpblbg8PpmbzeHdOiAlCvXoQrLgIpmbezHdiOAlvCXorQLgacep:neaapxebebebebebebebebghp9op:bep9rgaa8Kp:oeg8Kp9Abbbaladfgla8Kaaaapmlvorlvorlvorlvorp:oeg8Kp9Abbbaladfgla8KaaaapmwDqkwDqkwDqkwDqkp:oeg8Kp9Abbbaladfgla8KaaaapmxmPsxmPsxmPsxmPsp:oeg8Kp9Abbbaladfgla8Ka8NaIpmwDKYqk8AExm35Ps8E8Fgacep:neaaahp9op:bep9rgap:oeg8Kp9Abbbaladfgla8Kaaaapmlvorlvorlvorlvorp:oeg8Kp9Abbbaladfgla8KaaaapmwDqkwDqkwDqkwDqkp:oeg8Kp9Abbbaladfgla8KaaaapmxmPsxmPsxmPsxmPsp:oeg8Kp9Abbbaladfgla8Ka8La8MpmwKDYq8AkEx3m5P8Es8Fg8Laya8PpmwKDYq8AkEx3m5P8Es8Fg8MpmbezHdiOAlvCXorQLgacep:neaaahp9op:bep9rgap:oeg8Kp9Abbbaladfgla8Kaaaapmlvorlvorlvorlvorp:oeg8Kp9Abbbaladfgla8KaaaapmwDqkwDqkwDqkwDqkp:oeg8Kp9Abbbaladfgla8KaaaapmxmPsxmPsxmPsxmPsp:oeg8Kp9Abbbaladfgla8Ka8La8MpmwDKYqk8AExm35Ps8E8Fgacep:neaaahp9op:bep9rgap:oeghp9Abbbaladfglahaaaapmlvorlvorlvorlvorp:oeghp9AbbbaladfglahaaaapmwDqkwDqkwDqkwDqkp:oeghp9AbbbaladfglahaaaapmxmPsxmPsxmPsxmPsp:oeg8Kp9AbbbaladfhlaoczfgoaC6mbxdkkaCTmbaXaEfhrcbhocbalcl4gl9Rc8FGhiavaEfpbdbhhinaravcj;cbfaofpblbg8Ka8Aaofpblbg8LpmbzeHdOiAlCvXoQrLg8MaKaofpblbg8NaYaofpblbgypmbzeHdOiAlCvXoQrLg8PpmbezHdiOAlvCXorQLgaaip:Reaaalp:Tep9qgaahp9rghp9Abbbaradfgrahaaaapmlvorlvorlvorlvorp9rghp9AbbbaradfgrahaaaapmwDqkwDqkwDqkwDqkp9rghp9AbbbaradfgrahaaaapmxmPsxmPsxmPsxmPsp9rghp9Abbbaradfgraha8Ma8PpmwDKYqk8AExm35Ps8E8Fgaaip:Reaaalp:Tep9qgap9rghp9Abbbaradfgrahaaaapmlvorlvorlvorlvorp9rghp9AbbbaradfgrahaaaapmwDqkwDqkwDqkwDqkp9rghp9AbbbaradfgrahaaaapmxmPsxmPsxmPsxmPsp9rghp9Abbbaradfgraha8Ka8LpmwKDYq8AkEx3m5P8Es8Fg8Ka8NaypmwKDYq8AkEx3m5P8Es8Fg8LpmbezHdiOAlvCXorQLgaaip:Reaaalp:Tep9qgap9rghp9Abbbaradfgrahaaaapmlvorlvorlvorlvorp9rghp9AbbbaradfgrahaaaapmwDqkwDqkwDqkwDqkp9rghp9AbbbaradfgrahaaaapmxmPsxmPsxmPsxmPsp9rghp9Abbbaradfgraha8Ka8LpmwDKYqk8AExm35Ps8E8Fgaaip:Reaaalp:Tep9qgap9rghp9Abbbaradfgrahaaaapmlvorlvorlvorlvorp9rghp9AbbbaradfgrahaaaapmwDqkwDqkwDqkwDqkp9rghp9AbbbaradfgrahaaaapmxmPsxmPsxmPsxmPsp9rghp9AbbbaradfhraoczfgoaC6mbkkaEclfgEad6mbkdnaXavcjdf9hmbaAad2goTmbaOavcjdfao;8qbbkdnammbavaXaAcufad2fad;8qbbkaAaHfhHc9:hoaQhPaQmbxlkkaeTmbaDalfhrcbhocuhlinaralaD9RglfaD6mdasaeao9Raoasfae6Eaofgoae6mbkaial9RhPkcbc99axaP9RakSEhoxekc9:hokavcj;kbf8Kjjjjbaokwbz:bjjjbkpPesu8Jjjjjbc;ae9Rgv8Kjjjjbc9:hodnalaeci9UgrcHf6mbcuhoaiRbbgwc;WeGc;Ge9hmbawcsGgwce0mbavc;abfcFecje;8kbav9cu83iUav9cu83i8Wav9cu83iyav9cu83iaav9cu83iKav9cu83izav9cu83iwav9cu83ibaialfc9WfhDaicefgiarfhqdndnaeci9pmbaqhexekcmcsawceSEhkcbhxcbhmaqhecbhlcbhoindndnaiRbbgrc;Ve0mbavc;abfaoarcu7gPcl4fcsGcitfgwydlhsawydbhzdndnarcsGgwak9pmbavalaPfcsGcdtfydbaxawEhraxawTgHfhxxekdnaeaD9nmbc9:hoxokdndnawcsSmbcehHamawcetfcWfhrxekaecefhrae8SbbgwcFeGhPdndnawcu9mmbarhexekaecvfheaPcFbGhPcrhwdninar8SbbgHcFbGawtaPVhPaHcu9kmearcefhrawcrfgwc8J9hmbxdkkarcefhekcehHaPce4cbaPceG9R7amfhrkarhmkavc;abfaocitfgwarBdbawasBdlavalcdtfarBdbavc;abfaocefcsGcitfgwazBdbawarBdlaocdfhoaHalfhldnadcd9hmbabar87elabas87edabaz87ebabcofhbxdkabarBdwabasBdlabazBdbabcxfhbxekdnarcpe0mbavalaDarcsGfRbbgwcl4gP9RcsGcdtfydbaxcefgsaPEhravalaw9RcsGcdtfydbasaPTgzfgsawcsGgPEhwaPThPdndnadcd9hmbabaw87elabar87edabax87ebcohHxekabawBdwabarBdlabaxBdbcxhHkavalcdtfaxBdbavc;abfaocitfgOarBdbaOaxBdlavalcefglcsGcdtfarBdbavc;abfaocefcsGcitfgOawBdbaOarBdlavalazfglcsGcdtfawBdbavc;abfaocdfcsGcitfgraxBdbarawBdlaocifhoabaHfhbalaPfhlasaPfhxxekdnaeaD9nmbc9:hoxlkaxcbaeRbbgwEgHarc;:eSgrfhsawcsGhOdndnawcl4gAmbascefhzxekashzavalaA9RcsGcdtfydbhskdndnaOmbazcefhxxekazhxavalaw9RcsGcdtfydbhzkdndnarTmbaecefhrxekaecdfhrae8SbegPcFeGhwdnaPcu9kmbaecofhHawcFbGhwcrhedninar8SbbgPcFbGaetawVhwaPcu9kmearcefhraecrfgec8J9hmbkaHhrxekarcefhrkawce4cbawceG9R7amfgmhHkdndnaAcsSmbarhwxekarcefhwar8SbbgecFeGhPdnaecu9kmbarcvfhsaPcFbGhPcrhedninaw8SbbgrcFbGaetaPVhParcu9kmeawcefhwaecrfgec8J9hmbkashwxekawcefhwkaPce4cbaPceG9R7amfgmhskdndnaOcsSmbawhexekawcefheaw8SbbgrcFeGhPdnarcu9kmbawcvfhzaPcFbGhPcrhrdninae8SbbgwcFbGartaPVhPawcu9kmeaecefhearcrfgrc8J9hmbkazhexekaecefhekaPce4cbaPceG9R7amfgmhzkdndnadcd9hmbabaz87elabas87edabaH87ebcohrxekabazBdwabasBdlabaHBdbcxhrkavc;abfaocitfgwasBdbawaHBdlavalcdtfaHBdbavc;abfaocefcsGcitfgwazBdbawasBdlavalcefglcsGcdtfasBdbavc;abfaocdfcsGcitfgwaHBdbawazBdlavalaATaAcsSVfglcsGcdtfazBdbalaOTaOcsSVfhlaocifhoabarfhbkaocsGhoalcsGhlaicefgiaq6mbkkcbc99aeaDSEhokavc;aef8Kjjjjbaok:clevu8Jjjjjbcz9Rhvdnalaecvf9pmbc9:skdnaiRbbc;:eGc;qeSmbcuskav9cb83iwaicefhoaialfc98fhrdnaeTmbdnadcdSmbcbhwindnaoar6mbc9:skaocefhlao8SbbgicFeGhddndnaicu9mmbalhoxekaocvfhoadcFbGhdcrhidninal8SbbgDcFbGaitadVhdaDcu9kmealcefhlaicrfgic8J9hmbxdkkalcefhokabawcdtfadc8Etc8F91adcd47avcwfadceGcdtVglydbfgiBdbalaiBdbawcefgwae9hmbxdkkcbhwindnaoar6mbc9:skaocefhlao8SbbgicFeGhddndnaicu9mmbalhoxekaocvfhoadcFbGhdcrhidninal8SbbgDcFbGaitadVhdaDcu9kmealcefhlaicrfgic8J9hmbxdkkalcefhokabawcetfadc8Etc8F91adcd47avcwfadceGcdtVglydbfgi87ebalaiBdbawcefgwae9hmbkkcbc99aoarSEk;Toio97eue97aec98Ghedndnadcl9hmbaeTmecbhdinababpbbbgicKp:RecKp:Sep;6eglaicwp:RecKp:Sep;6ealp;Geaiczp:RecKp:Sep;6egvp;Gep;Kep;Legopxbbbbbbbbbbbbbbbbp:2egralpxbbbjbbbjbbbjbbbjgwp9op9rp;Keglpxbb;:9cbb;:9cbb;:9cbb;:9calalp;Meaoaop;Meavaravawp9op9rp;Keglalp;Mep;Kep;Kep;Jep;Negvp;Mepxbbn0bbn0bbn0bbn0grp;KepxFbbbFbbbFbbbFbbbp9oaipxbbbFbbbFbbbFbbbFp9op9qalavp;Mearp;Kecwp:RepxbFbbbFbbbFbbbFbbp9op9qaoavp;Mearp;Keczp:RepxbbFbbbFbbbFbbbFbp9op9qpkbbabczfhbadclfgdae6mbxdkkaeTmbcbhdinabczfgDaDpbbbgipxbbbbbbFFbbbbbbFFgwp9oabpbbbgoaipmbediwDqkzHOAKY8AEgvczp:Reczp:Sep;6eglaoaipmlvorxmPsCXQL358E8FpxFubbFubbFubbFubbp9op;6eavczp:Sep;6egvp;Gealp;Gep;Kep;Legipxbbbbbbbbbbbbbbbbp:2egralpxbbbjbbbjbbbjbbbjgqp9op9rp;Keglpxb;:FSb;:FSb;:FSb;:FSalalp;Meaiaip;Meavaravaqp9op9rp;Keglalp;Mep;Kep;Kep;Jep;Negvp;Mepxbbn0bbn0bbn0bbn0grp;KepxFFbbFFbbFFbbFFbbp9oaiavp;Mearp;Keczp:Rep9qgialavp;Mearp;KepxFFbbFFbbFFbbFFbbp9oglpmwDKYqk8AExm35Ps8E8Fp9qpkbbabaoawp9oaialpmbezHdiOAlvCXorQLp9qpkbbabcafhbadclfgdae6mbkkk;2ileue97euo97dnaec98GgiTmbcbheinabcKfpx:ji:1S:ji:1S:ji:1S:ji:1SabpbbbglabczfgvpbbbgopmlvorxmPsCXQL358E8Fgrczp:Segwpxibbbibbbibbbibbbp9qp;6egDp;NegqaDaDp;MegDaDp;KealaopmbediwDqkzHOAKY8AEgDczp:Reczp:Sep;6eglalp;MeaDczp:Sep;6egoaop;Mearczp:Reczp:Sep;6egrarp;Mep;Kep;Kep;Lepxbbbbbbbbbbbbbbbbp:4ep;Jep;Mepxbbn0bbn0bbn0bbn0gDp;KepxFFbbFFbbFFbbFFbbgkp9oaqaop;MeaDp;Keczp:Rep9qgoaqalp;MeaDp;Keakp9oaqarp;MeaDp;Keczp:Rep9qgDpmwDKYqk8AExm35Ps8E8Fglp5eawclp:RegqpEi:T:j83ibavalp5baqpEd:T:j83ibabcwfaoaDpmbezHdiOAlvCXorQLgDp5eaqpEe:T:j83ibabaDp5baqpEb:T:j83ibabcafhbaeclfgeai6mbkkkuee97dnadcd4ae2c98GgeTmbcbhdinababpbbbgicwp:Recwp:Sep;6eaicep:SepxbbjFbbjFbbjFbbjFp9opxbbjZbbjZbbjZbbjZp:Uep;Mepkbbabczfhbadclfgdae6mbkkk:Sodw97euaec98Ghedndnadcl9hmbaeTmecbhdinabpxbbuJbbuJbbuJbbuJabpbbbgicKp:TeglaicYp:Tep9qgvcdp:Teavp9qgvclp:Teavp9qgop;6ep;Negvaicwp:RecKp:SegraipxFbbbFbbbFbbbFbbbgwp9ogDp:Uep;6ep;Mepxbbn0bbn0bbn0bbn0gqp;Kecwp:RepxbFbbbFbbbFbbbFbbp9oavaDarp:Xeaiczp:RecKp:Segip:Uep;6ep;Meaqp;Keawp9op9qavaDaraip:Uep:Xep;6ep;Meaqp;Keczp:RepxbbFbbbFbbbFbbbFbp9op9qavaoalcep:Rep9oalpxebbbebbbebbbebbbp9op9qp;6ep;Meaqp;KecKp:Rep9qpkbbabczfhbadclfgdae6mbxdkkaeTmbcbhdinabczfgkpxbFu9hbFu9hbFu9hbFu9habpbbbglakpbbbgrpmlvorxmPsCXQL358E8Fgvczp:TegqavcHp:Tep9qgicdp:Teaip9qgiclp:Teaip9qgicwp:Teaip9qgop;6ep;NegialarpmbediwDqkzHOAKY8AEgDpxFFbbFFbbFFbbFFbbglp9ograDczp:Segwp:Ueavczp:Reczp:SegDp:Xep;6ep;Mepxbbn0bbn0bbn0bbn0gvp;Kealp9oaiarawaDp:Uep:Xep;6ep;Meavp;Keczp:Rep9qgwaiaoaqcep:Rep9oaqpxebbbebbbebbbebbbp9op9qp;6ep;Meavp;Keczp:ReaiaDarp:Uep;6ep;Meavp;Kealp9op9qgipmwDKYqk8AExm35Ps8E8FpkbbabawaipmbezHdiOAlvCXorQLpkbbabcafhbadclfgdae6mbkkk9teiucbcbydj:G:cjbgeabcifc98GfgbBdj:G:cjbdndnabZbcztgd9nmbcuhiabad9RcFFifcz4nbcuSmekaehikaikkxebcj:Gdklz:zbb`):a(`b9H79Tebbbe8Fv9Gbb9Gvuuuuueu9Giuuub9Geueu9Giuuueuixkbeeeddddillviebeoweuecj:Gdkr;Neqo9TW9T9VV95dbH9F9F939H79T9F9J9H229F9Jt9VV7bb8A9TW79O9V9Wt9F9KW9J9V9KW9wWVtW949c919M9MWVbeY9TW79O9V9Wt9F9KW9J9V9KW69U9KW949c919M9MWVbdE9TW79O9V9Wt9F9KW9J9V9KW69U9KW949tWG91W9U9JWbiL9TW79O9V9Wt9F9KW9J9V9KWS9P2tWV9p9JtblK9TW79O9V9Wt9F9KW9J9V9KWS9P2tWV9r919HtbvL9TW79O9V9Wt9F9KW9J9V9KWS9P2tWVT949WboY9TW79O9V9Wt9F9KW9J9V9KWS9P2tWVJ9V29VVbrl79IV9Rbwq;X8:kdbk:kYi5ud9:du8Jjjjjbcjq9Rgv8Kjjjjbc9:hodnalTmbcuhoaiRbbgrc;WeGc:Ge9hmbarcsGgwce0mbc9:hoalcufadcd4cbawEgDadfgrcKcaawEgqaraq0Egk6mbaicefhxcj;abad9Uc;WFbGcjdadca0EhmaialfgPar9Rgoadfhsavaoadz:jjjjbgzceVhHcbhOdndninaeaO9nmeaPax9RaD6mdamaeaO9RaOamfgoae6EgAcsfglc9WGhCaAcethXaxaDfhiaOaeaoaeao6E9RhQalcl4cifcd4hLazcjdfaAfhKcbhYabaOad2fg8AhEaHh3incbh5dnawTmbaxaYcd4fRbbh5kcbh8Eazcjdfhqinaih8Fdndndndna5a8Ecet4ciGgoc9:fPdebdkaPa8F9RaA6mrazcjdfa8EaA2fa8FaAz:jjjjb8Aa8FaAfhixdkazcjdfa8EaA2fcbaAz:kjjjb8Aa8FhixekaPa8F9RaL6mva8FaLfhidnaCTmbaPai9RcK6mbaocdtc:q:G:cjbfcj:G:cjbawEhaczhrcbhlinargoc9Wfghaqfhrdndndndndndnaaa8Fahco4fRbbalcoG4ciGcdtfydbPDbedvivvvlvkar9cb83bwar9cb83bbxlkarcbaiRbdai8Xbb9c:c:qj:bw9:9c:q;c1:I1e:d9c:b:c:e1z9:gg9cjjjjjz:dg8J9qE86bbaqaofgrcGfcbaicdfa8J9c8N1:NfghRbbag9cjjjjjw:dg8J9qE86bbarcVfcbaha8J9c8M1:NfghRbbag9cjjjjjl:dg8J9qE86bbarc7fcbaha8J9c8L1:NfghRbbag9cjjjjjd:dg8J9qE86bbarctfcbaha8J9c8K1:NfghRbbag9cjjjjje:dg8J9qE86bbarc91fcbaha8J9c8J1:NfghRbbag9cjjjj;ab:dg8J9qE86bbarc4fcbaha8J9cg1:NfghRbbag9cjjjja:dg8J9qE86bbarc93fcbaha8J9ch1:NfghRbbag9cjjjjz:dgg9qE86bbarc94fcbahag9ca1:NfghRbbai8Xbe9c:c:qj:bw9:9c:q;c1:I1e:d9c:b:c:e1z9:gg9cjjjjjz:dg8J9qE86bbarc95fcbaha8J9c8N1:NfgiRbbag9cjjjjjw:dg8J9qE86bbarc96fcbaia8J9c8M1:NfgiRbbag9cjjjjjl:dg8J9qE86bbarc97fcbaia8J9c8L1:NfgiRbbag9cjjjjjd:dg8J9qE86bbarc98fcbaia8J9c8K1:NfgiRbbag9cjjjjje:dg8J9qE86bbarc99fcbaia8J9c8J1:NfgiRbbag9cjjjj;ab:dg8J9qE86bbarc9:fcbaia8J9cg1:NfgiRbbag9cjjjja:dg8J9qE86bbarcufcbaia8J9ch1:NfgiRbbag9cjjjjz:dgg9qE86bbaiag9ca1:NfhixikaraiRblaiRbbghco4g8Ka8KciSg8KE86bbaqaofgrcGfaiclfa8Kfg8KRbbahcl4ciGg8La8LciSg8LE86bbarcVfa8Ka8Lfg8KRbbahcd4ciGg8La8LciSg8LE86bbarc7fa8Ka8Lfg8KRbbahciGghahciSghE86bbarctfa8Kahfg8KRbbaiRbeghco4g8La8LciSg8LE86bbarc91fa8Ka8Lfg8KRbbahcl4ciGg8La8LciSg8LE86bbarc4fa8Ka8Lfg8KRbbahcd4ciGg8La8LciSg8LE86bbarc93fa8Ka8Lfg8KRbbahciGghahciSghE86bbarc94fa8Kahfg8KRbbaiRbdghco4g8La8LciSg8LE86bbarc95fa8Ka8Lfg8KRbbahcl4ciGg8La8LciSg8LE86bbarc96fa8Ka8Lfg8KRbbahcd4ciGg8La8LciSg8LE86bbarc97fa8Ka8Lfg8KRbbahciGghahciSghE86bbarc98fa8KahfghRbbaiRbigico4g8Ka8KciSg8KE86bbarc99faha8KfghRbbaicl4ciGg8Ka8KciSg8KE86bbarc9:faha8KfghRbbaicd4ciGg8Ka8KciSg8KE86bbarcufaha8KfgrRbbaiciGgiaiciSgiE86bbaraifhixdkaraiRbwaiRbbghcl4g8Ka8KcsSg8KE86bbaqaofgrcGfaicwfa8Kfg8KRbbahcsGghahcsSghE86bbarcVfa8KahfghRbbaiRbeg8Kcl4g8La8LcsSg8LE86bbarc7faha8LfghRbba8KcsGg8Ka8KcsSg8KE86bbarctfaha8KfghRbbaiRbdg8Kcl4g8La8LcsSg8LE86bbarc91faha8LfghRbba8KcsGg8Ka8KcsSg8KE86bbarc4faha8KfghRbbaiRbig8Kcl4g8La8LcsSg8LE86bbarc93faha8LfghRbba8KcsGg8Ka8KcsSg8KE86bbarc94faha8KfghRbbaiRblg8Kcl4g8La8LcsSg8LE86bbarc95faha8LfghRbba8KcsGg8Ka8KcsSg8KE86bbarc96faha8KfghRbbaiRbvg8Kcl4g8La8LcsSg8LE86bbarc97faha8LfghRbba8KcsGg8Ka8KcsSg8KE86bbarc98faha8KfghRbbaiRbog8Kcl4g8La8LcsSg8LE86bbarc99faha8LfghRbba8KcsGg8Ka8KcsSg8KE86bbarc9:faha8KfghRbbaiRbrgicl4g8Ka8KcsSg8KE86bbarcufaha8KfgrRbbaicsGgiaicsSgiE86bbaraifhixekarai8Pbw83bwarai8Pbb83bbaiczfhikdnaoaC9pmbalcdfhlaoczfhraPai9RcL0mekkaoaC6moaimexokaCmva8FTmvkaqaAfhqa8Ecefg8Ecl9hmbkdndndndnawTmbasaYcd4fRbbgociGPlbedrbkaATmdazaYfh8Fazcjdfhhcbh8EaEhaina8FRbbhraahocbhlinaoahalfRbbgqce4cbaqceG9R7arfgr86bbaoadfhoaAalcefgl9hmbkaacefhaa8Fcefh8FahaAfhha8Ecefg8Ecl9hmbxikkaATmeazaYfhaazcjdfhhcbhoceh8EaKh8FinaEaofhlaa8Vbbhrcbhoinala8FaofRbbcwtahaofRbbgqVc;:FiGce4cbaqceG9R7arfgr87bbaladfhlaQaocefgofmbka8FaXfh8FcdhoaacdfhaahaXfhha8EceGhlcbh8EalmbxdkkaATmbaocl4h8EazaYfRbbhqcwhoa3hlinalRbbaotaqVhqalcefhlaocwfgoca9hmbkcbhhaEh8FaKhainazcjdfahfRbbhrcwhoaahlinalRbbaotarVhralaAfhlaocwfgoca9hmbkara8E94aq7hqcbhoa8Fhlinalaqao486bbalcefhlaocwfgoca9hmbka8Fadfh8FaacefhaahcefghaA9hmbkkaEclfhEa3clfh3aYclfgYad6mbkaza8AaAcufad2fadz:jjjjb8AaAaOfhOaihxaimbkc9:hoxdkcbc99aPax9RakSEhoxekc9:hokavcjqf8Kjjjjbaok:bsesu8Jjjjjbc;ae9Rgv8Kjjjjbc9:hodnalaeci9UgrcHf6mbcuhoaiRbbgwc;WeGc;Ge9hmbawcsGgwce0mbavc;abfcFecjez:kjjjb8Aav9cu83iUav9cu83i8Wav9cu83iyav9cu83iaav9cu83iKav9cu83izav9cu83iwav9cu83ibaialfc9WfhDaicefgiarfhqdndnaeci9pmbaqhexekcmcsawceSEhkcbhxcbhmaqhecbhlcbhoindndnaiRbbgrc;Ve0mbavc;abfaoarcu7gPcl4fcsGcitfgwydlhsawydbhzdndnarcsGgwak9pmbavalaPfcsGcdtfydbaxawEhraxawTgHfhxxekdnaeaD9nmbc9:hoxokdndnawcsSmbcehHamawcetfcWfhrxekaecefhrae8SbbgwcFeGhPdndnawcu9mmbarhexekaecvfheaPcFbGhPcrhwdninar8SbbgHcFbGawtaPVhPaHcu9kmearcefhrawcrfgwc8J9hmbxdkkarcefhekcehHaPce4cbaPceG9R7amfhrkarhmkavc;abfaocitfgwarBdbawasBdlavalcdtfarBdbavc;abfaocefcsGcitfgwazBdbawarBdlaocdfhoaHalfhldnadcd9hmbabar87elabas87edabaz87ebabcofhbxdkabarBdwabasBdlabazBdbabcxfhbxekdnarcpe0mbavalaDarcsGfRbbgwcl4gP9RcsGcdtfydbaxcefgsaPEhravalaw9RcsGcdtfydbasaPTgzfgsawcsGgPEhwaPThPdndnadcd9hmbabaw87elabar87edabax87ebcohHxekabawBdwabarBdlabaxBdbcxhHkavalcdtfaxBdbavc;abfaocitfgOarBdbaOaxBdlavalcefglcsGcdtfarBdbavc;abfaocefcsGcitfgOawBdbaOarBdlavalazfglcsGcdtfawBdbavc;abfaocdfcsGcitfgraxBdbarawBdlaocifhoabaHfhbalaPfhlasaPfhxxekdnaeaD9nmbc9:hoxlkaxcbaeRbbgwEgHarc;:eSgrfhsawcsGhOdndnawcl4gAmbascefhzxekashzavalaA9RcsGcdtfydbhskdndnaOmbazcefhxxekazhxavalaw9RcsGcdtfydbhzkdndnarTmbaecefhrxekaecdfhrae8SbegPcFeGhwdnaPcu9kmbaecofhHawcFbGhwcrhedninar8SbbgPcFbGaetawVhwaPcu9kmearcefhraecrfgec8J9hmbkaHhrxekarcefhrkawce4cbawceG9R7amfgmhHkdndnaAcsSmbarhwxekarcefhwar8SbbgecFeGhPdnaecu9kmbarcvfhsaPcFbGhPcrhedninaw8SbbgrcFbGaetaPVhParcu9kmeawcefhwaecrfgec8J9hmbkashwxekawcefhwkaPce4cbaPceG9R7amfgmhskdndnaOcsSmbawhexekawcefheaw8SbbgrcFeGhPdnarcu9kmbawcvfhzaPcFbGhPcrhrdninae8SbbgwcFbGartaPVhPawcu9kmeaecefhearcrfgrc8J9hmbkazhexekaecefhekaPce4cbaPceG9R7amfgmhzkdndnadcd9hmbabaz87elabas87edabaH87ebcohrxekabazBdwabasBdlabaHBdbcxhrkavc;abfaocitfgwasBdbawaHBdlavalcdtfaHBdbavc;abfaocefcsGcitfgwazBdbawasBdlavalcefglcsGcdtfasBdbavc;abfaocdfcsGcitfgwaHBdbawazBdlavalaATaAcsSVfglcsGcdtfazBdbalaOTaOcsSVfhlaocifhoabarfhbkaocsGhoalcsGhlaicefgiaq6mbkkcbc99aeaDSEhokavc;aef8Kjjjjbaok:clevu8Jjjjjbcz9Rhvdnalaecvf9pmbc9:skdnaiRbbc;:eGc;qeSmbcuskav9cb83iwaicefhoaialfc98fhrdnaeTmbdnadcdSmbcbhwindnaoar6mbc9:skaocefhlao8SbbgicFeGhddndnaicu9mmbalhoxekaocvfhoadcFbGhdcrhidninal8SbbgDcFbGaitadVhdaDcu9kmealcefhlaicrfgic8J9hmbxdkkalcefhokabawcdtfadc8Etc8F91adcd47avcwfadceGcdtVglydbfgiBdbalaiBdbawcefgwae9hmbxdkkcbhwindnaoar6mbc9:skaocefhlao8SbbgicFeGhddndnaicu9mmbalhoxekaocvfhoadcFbGhdcrhidninal8SbbgDcFbGaitadVhdaDcu9kmealcefhlaicrfgic8J9hmbxdkkalcefhokabawcetfadc8Etc8F91adcd47avcwfadceGcdtVglydbfgi87ebalaiBdbawcefgwae9hmbkkcbc99aoarSEk:Lvoeue99dud99eud99dndnadcl9hmbaeTmeindndnabcdfgd8Sbb:Yab8Sbbgi:Ygl:l:tabcefgv8Sbbgo:Ygr:l:tgwJbb;:9cawawNJbbbbawawJbbbb9GgDEgq:mgkaqaicb9iEalMgwawNakaqaocb9iEarMgqaqNMM:r:vglNJbbbZJbbb:;aDEMgr:lJbbb9p9DTmbar:Ohixekcjjjj94hikadai86bbdndnaqalNJbbbZJbbb:;aqJbbbb9GEMgq:lJbbb9p9DTmbaq:Ohdxekcjjjj94hdkavad86bbdndnawalNJbbbZJbbb:;awJbbbb9GEMgw:lJbbb9p9DTmbaw:Ohdxekcjjjj94hdkabad86bbabclfhbaecufgembxdkkaeTmbindndnabclfgd8Ueb:Yab8Uebgi:Ygl:l:tabcdfgv8Uebgo:Ygr:l:tgwJb;:FSawawNJbbbbawawJbbbb9GgDEgq:mgkaqaicb9iEalMgwawNakaqaocb9iEarMgqaqNMM:r:vglNJbbbZJbbb:;aDEMgr:lJbbb9p9DTmbar:Ohixekcjjjj94hikadai87ebdndnaqalNJbbbZJbbb:;aqJbbbb9GEMgq:lJbbb9p9DTmbaq:Ohdxekcjjjj94hdkavad87ebdndnawalNJbbbZJbbb:;awJbbbb9GEMgw:lJbbb9p9DTmbaw:Ohdxekcjjjj94hdkabad87ebabcwfhbaecufgembkkk:4ioiue99dud99dud99dnaeTmbcbhiabhlindndnal8Uebgv:YgoJ:ji:1Salcof8UebgrciVgw:Y:vgDNJbbbZJbbb:;avcu9kEMgq:lJbbb9p9DTmbaq:Ohkxekcjjjj94hkkalclf8Uebhvalcdf8UebhxalarcefciGcetfak87ebdndnax:YgqaDNJbbbZJbbb:;axcu9kEMgm:lJbbb9p9DTmbam:Ohxxekcjjjj94hxkabaiarciGgkfcd7cetfax87ebdndnav:YgmaDNJbbbZJbbb:;avcu9kEMgP:lJbbb9p9DTmbaP:Ohvxekcjjjj94hvkalarcufciGcetfav87ebdndnawaw2:ZgPaPMaoaoN:taqaqN:tamamN:tgoJbbbbaoJbbbb9GE:raDNJbbbZMgD:lJbbb9p9DTmbaD:Ohrxekcjjjj94hrkalakcetfar87ebalcwfhlaiclfhiaecufgembkkk9mbdnadcd4ae2gdTmbinababydbgecwtcw91:Yaece91cjjj98Gcjjj;8if::NUdbabclfhbadcufgdmbkkk:Tvirud99eudndnadcl9hmbaeTmeindndnabRbbgiabcefgl8Sbbgvabcdfgo8Sbbgrf9R:YJbbuJabcifgwRbbgdce4adVgDcd4aDVgDcl4aDVgD:Z:vgqNJbbbZMgk:lJbbb9p9DTmbak:Ohxxekcjjjj94hxkaoax86bbdndnaraif:YaqNJbbbZMgk:lJbbb9p9DTmbak:Ohoxekcjjjj94hokalao86bbdndnavaifar9R:YaqNJbbbZMgk:lJbbb9p9DTmbak:Ohixekcjjjj94hikabai86bbdndnaDadcetGadceGV:ZaqNJbbbZMgq:lJbbb9p9DTmbaq:Ohdxekcjjjj94hdkawad86bbabclfhbaecufgembxdkkaeTmbindndnab8Vebgiabcdfgl8Uebgvabclfgo8Uebgrf9R:YJbFu9habcofgw8Vebgdce4adVgDcd4aDVgDcl4aDVgDcw4aDVgD:Z:vgqNJbbbZMgk:lJbbb9p9DTmbak:Ohxxekcjjjj94hxkaoax87ebdndnaraif:YaqNJbbbZMgk:lJbbb9p9DTmbak:Ohoxekcjjjj94hokalao87ebdndnavaifar9R:YaqNJbbbZMgk:lJbbb9p9DTmbak:Ohixekcjjjj94hikabai87ebdndnaDadcetGadceGV:ZaqNJbbbZMgq:lJbbb9p9DTmbaq:Ohdxekcjjjj94hdkawad87ebabcwfhbaecufgembkkk9teiucbcbyd:K:G:cjbgeabcifc98GfgbBd:K:G:cjbdndnabZbcztgd9nmbcuhiabad9RcFFifcz4nbcuSmekaehikaik;LeeeudndnaeabVciGTmbabhixekdndnadcz9pmbabhixekabhiinaiaeydbBdbaiclfaeclfydbBdbaicwfaecwfydbBdbaicxfaecxfydbBdbaeczfheaiczfhiadc9Wfgdcs0mbkkadcl6mbinaiaeydbBdbaeclfheaiclfhiadc98fgdci0mbkkdnadTmbinaiaeRbb86bbaicefhiaecefheadcufgdmbkkabk;aeedudndnabciGTmbabhixekaecFeGc:b:c:ew2hldndnadcz9pmbabhixekabhiinaialBdbaicxfalBdbaicwfalBdbaiclfalBdbaiczfhiadc9Wfgdcs0mbkkadcl6mbinaialBdbaiclfhiadc98fgdci0mbkkdnadTmbinaiae86bbaicefhiadcufgdmbkkabkk83dbcj:Gdk8Kbbbbdbbblbbbwbbbbbbbebbbdbbblbbbwbbbbc:K:Gdkl8W:qbb`),r,i=WebAssembly.instantiate(n,{}).then(function(e){(r=e.instance).exports.__wasm_call_ctors()});function a(e){for(var n=new Uint8Array(e.length),r=0;r<e.length;++r){var i=e.charCodeAt(r);n[r]=i>96?i-97:i>64?i-39:i+4}for(var a=0,r=0;r<e.length;++r)n[a++]=n[r]<60?t[n[r]]:(n[r]-60)*64+n[++r];return n.buffer.slice(0,a)}function o(e,t,n,r,i,a,o){var s=e.exports.sbrk,c=r+3&-4,l=s(c*i),u=s(a.length),d=new Uint8Array(e.exports.memory.buffer);d.set(a,u);var f=t(l,r,i,u,a.length);if(f==0&&o&&o(l,c,i),n.set(d.subarray(l,l+r*i)),s(l-s(0)),f!=0)throw Error(`Malformed buffer data: `+f)}var s={NONE:``,OCTAHEDRAL:`meshopt_decodeFilterOct`,QUATERNION:`meshopt_decodeFilterQuat`,EXPONENTIAL:`meshopt_decodeFilterExp`,COLOR:`meshopt_decodeFilterColor`},c={ATTRIBUTES:`meshopt_decodeVertexBuffer`,TRIANGLES:`meshopt_decodeIndexBuffer`,INDICES:`meshopt_decodeIndexSequence`},l=[],u=0;function d(e){var t={object:new Worker(e),pending:0,requests:{}};return t.object.onmessage=function(e){var n=e.data;t.pending-=n.count,t.requests[n.id][n.action](n.value),delete t.requests[n.id]},t}function f(e){for(var t=`self.ready = WebAssembly.instantiate(new Uint8Array([`+new Uint8Array(n)+`]), {}).then(function(result) { result.instance.exports.__wasm_call_ctors(); return result.instance; });self.onmessage = `+m.name+`;`+o.toString()+m.toString(),r=new Blob([t],{type:`text/javascript`}),i=URL.createObjectURL(r),a=l.length;a<e;++a)l[a]=d(i);for(var a=e;a<l.length;++a)l[a].object.postMessage({});l.length=e,URL.revokeObjectURL(i)}function p(e,t,n,r,i){for(var a=l[0],o=1;o<l.length;++o)l[o].pending<a.pending&&(a=l[o]);return new Promise(function(o,s){var c=new Uint8Array(n),l=++u;a.pending+=e,a.requests[l]={resolve:o,reject:s},a.object.postMessage({id:l,count:e,size:t,source:c,mode:r,filter:i},[c.buffer])})}function m(e){var t=e.data;self.ready.then(function(e){if(!t.id)return self.close();try{var n=new Uint8Array(t.count*t.size);o(e,e.exports[t.mode],n,t.count,t.size,t.source,e.exports[t.filter]),self.postMessage({id:t.id,count:t.count,action:`resolve`,value:n},[n.buffer])}catch(e){self.postMessage({id:t.id,count:t.count,action:`reject`,value:e})}})}return{ready:i,supported:!0,useWorkers:function(e){f(e)},decodeVertexBuffer:function(e,t,n,i,a){o(r,r.exports.meshopt_decodeVertexBuffer,e,t,n,i,r.exports[s[a]])},decodeIndexBuffer:function(e,t,n,i){o(r,r.exports.meshopt_decodeIndexBuffer,e,t,n,i)},decodeIndexSequence:function(e,t,n,i){o(r,r.exports.meshopt_decodeIndexSequence,e,t,n,i)},decodeGltfBuffer:function(e,t,n,i,a,l){o(r,r.exports[c[a]],e,t,n,i,r.exports[s[l]])},decodeGltfBufferAsync:function(e,t,n,a,u){return l.length>0?p(e,t,n,c[a],s[u]):i.then(function(){var i=new Uint8Array(e*t);return o(r,r.exports[c[a]],i,e,t,n,r.exports[s[u]]),i})}}})();function nd(e,t=!1){let n=e[0].index!==null,r=new Set(Object.keys(e[0].attributes)),i=new Set(Object.keys(e[0].morphAttributes)),a={},o={},s=e[0].morphTargetsRelative,c=new l;c.morphTargetsRelative=s;let u=0;for(let l=0;l<e.length;++l){let d=e[l],f=0,p=0;if(n!==(d.index!==null))return console.error(`THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index `+l+`. All geometries must have compatible attributes; make sure index attribute exists among all geometries, or in none of them.`),null;for(let e in d.attributes){if(!r.has(e))return console.error(`THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index `+l+`. All geometries must have compatible attributes; make sure "`+e+`" attribute exists among all geometries, or in none of them.`),null;a[e]===void 0&&(a[e]=[]),a[e].push(d.attributes[e]),f++}if(f!==r.size)return console.error(`THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index `+l+`. Make sure all geometries have the same number of attributes.`),null;if(s!==d.morphTargetsRelative)return console.error(`THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index `+l+`. .morphTargetsRelative must be consistent throughout all geometries.`),null;for(let t in d.morphAttributes){if(!i.has(t))return console.error(`THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index `+l+`.  .morphAttributes must be consistent throughout all geometries.`),null;if(d.morphAttributes[t].length!==e[0].morphAttributes[t].length)return console.error(`THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index `+l+`. All geometries must have the same number of morph targets for the "`+t+`" morph attribute.`),null;o[t]===void 0&&(o[t]=[]),o[t].push(d.morphAttributes[t]),p++}if(p!==i.size)return console.error(`THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index `+l+`. Make sure all geometries have the same number of morph attributes.`),null;if(t){let e;if(n)e=d.index.count;else if(d.attributes.position!==void 0)e=d.attributes.position.count;else return console.error(`THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index `+l+`. The geometry must have either an index or a position attribute`),null;c.addGroup(u,e,l),u+=e}}if(n){let t=0,n=[];for(let r=0;r<e.length;++r){let i=e[r].index;for(let e=0;e<i.count;++e)n.push(i.getX(e)+t);t+=e[r].attributes.position.count}c.setIndex(n)}for(let e in a){let t=rd(a[e]);if(!t)return console.error(`THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the `+e+` attribute.`),null;c.setAttribute(e,t)}for(let e in o){let t=o[e][0].length;if(t!==0){c.morphAttributes=c.morphAttributes||{},c.morphAttributes[e]=[];for(let n=0;n<t;++n){let t=[];for(let r=0;r<o[e].length;++r)t.push(o[e][r][n]);let r=rd(t);if(!r)return console.error(`THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the `+e+` morphAttribute.`),null;c.morphAttributes[e].push(r)}}}return c}function rd(e){let t,n,r,i=-1,a=0;for(let o=0;o<e.length;++o){let s=e[o];if(t===void 0&&(t=s.array.constructor),t!==s.array.constructor)return console.error(`THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.array must be of consistent array types across matching attributes.`),null;if(n===void 0&&(n=s.itemSize),n!==s.itemSize)return console.error(`THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.itemSize must be consistent across matching attributes.`),null;if(r===void 0&&(r=s.normalized),r!==s.normalized)return console.error(`THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.normalized must be consistent across matching attributes.`),null;let c=s.isInterleavedBufferAttribute?b:s.gpuType;if(i===-1&&(i=c),i!==c)return console.error(`THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.gpuType must be consistent across matching attributes.`),null;a+=s.count*n}let o=new t(a),s=new d(o,n,r),c=0;for(let t=0;t<e.length;++t){let r=e[t];if(r.isInterleavedBufferAttribute){let e=c/n;for(let t=0,i=r.count;t<i;t++)for(let i=0;i<n;i++){let n=r.getComponent(t,i);s.setComponent(t+e,i,n)}}else o.set(r.array,c);c+=r.count*n}return i!==void 0&&(s.gpuType=i),s}new Int32Array(new Float64Array(1).buffer);function id(e,t){if(t===0)return console.warn(`THREE.BufferGeometryUtils.toTrianglesDrawMode(): Geometry already defined as triangles.`),e;if(t===2||t===1){let n=e.getIndex();if(n===null){let t=[],r=e.getAttribute(`position`);if(r!==void 0){for(let e=0;e<r.count;e++)t.push(e);e.setIndex(t),n=e.getIndex()}else return console.error(`THREE.BufferGeometryUtils.toTrianglesDrawMode(): Undefined position attribute. Processing not possible.`),e}let r=n.count-2,i=[];if(t===2)for(let e=1;e<=r;e++)i.push(n.getX(0)),i.push(n.getX(e)),i.push(n.getX(e+1));else for(let e=0;e<r;e++)e%2==0?(i.push(n.getX(e)),i.push(n.getX(e+1)),i.push(n.getX(e+2))):(i.push(n.getX(e+2)),i.push(n.getX(e+1)),i.push(n.getX(e)));return i.length/3!==r&&console.error(`THREE.BufferGeometryUtils.toTrianglesDrawMode(): Unable to generate correct amount of triangles.`),e.setIndex(i),e.clearGroups(),e}return console.error(`THREE.BufferGeometryUtils.toTrianglesDrawMode(): Unknown draw mode:`,t),e}function ad(e){let t=new Map,n=new Map,r=e.clone();return od(e,r,function(e,r){t.set(r,e),n.set(e,r)}),r.traverse(function(e){if(!e.isSkinnedMesh)return;let r=e,i=t.get(e),a=i.skeleton.bones;r.skeleton=i.skeleton.clone(),r.bindMatrix.copy(i.bindMatrix),r.skeleton.bones=a.map(function(e){return n.get(e)}),r.bind(r.skeleton,r.bindMatrix)}),r}function od(e,t,n){n(e,t);for(let r=0;r<e.children.length;r++)od(e.children[r],t.children[r],n)}var sd=class extends tt{constructor(e){super(e),this.dracoLoader=null,this.ktx2Loader=null,this.meshoptDecoder=null,this.pluginCallbacks=[],this.register(function(e){return new ef(e)}),this.register(function(e){return new tf(e)}),this.register(function(e){return new nf(e)}),this.register(function(e){return new ep(e)}),this.register(function(e){return new tp(e)}),this.register(function(e){return new np(e)}),this.register(function(e){return new af(e)}),this.register(function(e){return new of(e)}),this.register(function(e){return new sf(e)}),this.register(function(e){return new cf(e)}),this.register(function(e){return new dd(e)}),this.register(function(e){return new lf(e)}),this.register(function(e){return new rf(e)}),this.register(function(e){return new df(e)}),this.register(function(e){return new uf(e)}),this.register(function(e){return new ld(e)}),this.register(function(e){return new rp(e,q.EXT_MESHOPT_COMPRESSION)}),this.register(function(e){return new rp(e,q.KHR_MESHOPT_COMPRESSION)}),this.register(function(e){return new ip(e)})}load(e,t,n,r){let i=this,a;if(this.resourcePath!==``)a=this.resourcePath;else if(this.path!==``){let t=B.extractUrlBase(e);a=B.resolveURL(t,this.path)}else a=B.extractUrlBase(e);this.manager.itemStart(e);let o=function(t){r?r(t):console.error(t),i.manager.itemError(e),i.manager.itemEnd(e)},s=new de(this.manager);s.setPriority(this.priority),s.setCache(this.cache),s.setPath(this.path),s.setResponseType(`arraybuffer`),s.setRequestHeader(this.requestHeader),s.setWithCredentials(this.withCredentials),s.load(e,function(n){try{i.parse(n,a,function(n){t(n),i.manager.itemEnd(e)},o)}catch(e){o(e)}},n,o)}setDRACOLoader(e){return this.dracoLoader=e,this}setKTX2Loader(e){return this.ktx2Loader=e,this}setMeshoptDecoder(e){return this.meshoptDecoder=e,this}register(e){return this.pluginCallbacks.indexOf(e)===-1&&this.pluginCallbacks.push(e),this}unregister(e){return this.pluginCallbacks.indexOf(e)!==-1&&this.pluginCallbacks.splice(this.pluginCallbacks.indexOf(e),1),this}parse(e,t,n,r){let i,a={},o={},s=new TextDecoder;if(typeof e==`string`)i=JSON.parse(e);else if(e instanceof ArrayBuffer){if(s.decode(new Uint8Array(e,0,4))===ap){try{a[q.KHR_BINARY_GLTF]=new sp(e)}catch(e){r&&r(e);return}i=JSON.parse(a[q.KHR_BINARY_GLTF].content)}else i=JSON.parse(s.decode(e))}else i=e;if(i.asset===void 0||i.asset.version[0]<2){r&&r(Error(`THREE.GLTFLoader: Unsupported asset. glTF versions >=2.0 are supported.`));return}let c=new ih(i,{path:t||this.resourcePath||``,crossOrigin:this.crossOrigin,priority:this.priority,cache:this.cache,withCredentials:this.withCredentials,requestHeader:this.requestHeader,manager:this.manager,ktx2Loader:this.ktx2Loader,meshoptDecoder:this.meshoptDecoder});c.fileLoader.setRequestHeader(this.requestHeader);for(let e=0;e<this.pluginCallbacks.length;e++){let t=this.pluginCallbacks[e](c);t.name||console.error(`THREE.GLTFLoader: Invalid plugin found: missing name`),o[t.name]=t,a[t.name]=!0}if(i.extensionsUsed)for(let e=0;e<i.extensionsUsed.length;++e){let t=i.extensionsUsed[e],n=i.extensionsRequired||[];switch(t){case q.KHR_MATERIALS_UNLIT:a[t]=new ud;break;case q.KHR_DRACO_MESH_COMPRESSION:a[t]=new cp(i,this.dracoLoader);break;case q.KHR_TEXTURE_TRANSFORM:a[t]=new lp;break;case q.KHR_MESH_QUANTIZATION:a[t]=new up;break;default:n.indexOf(t)>=0&&o[t]===void 0&&console.warn(`THREE.GLTFLoader: Unknown extension "`+t+`".`)}}c.setExtensions(a),c.setPlugins(o),c.parse(n,r)}parseAsync(e,t){let n=this;return new Promise(function(r,i){n.parse(e,t,r,i)})}};function cd(){let e={};return{get:function(t){return e[t]},add:function(t,n){e[t]=n},remove:function(t){delete e[t]},removeAll:function(){e={}}}}function K(e,t,n){let r=e.json.materials[t];return r.extensions&&r.extensions[n]?r.extensions[n]:null}var q={KHR_BINARY_GLTF:`KHR_binary_glTF`,KHR_DRACO_MESH_COMPRESSION:`KHR_draco_mesh_compression`,KHR_LIGHTS_PUNCTUAL:`KHR_lights_punctual`,KHR_MATERIALS_CLEARCOAT:`KHR_materials_clearcoat`,KHR_MATERIALS_DIFFUSE_ROUGHNESS:`KHR_materials_diffuse_roughness`,KHR_MATERIALS_DISPERSION:`KHR_materials_dispersion`,KHR_MATERIALS_IOR:`KHR_materials_ior`,KHR_MATERIALS_SHEEN:`KHR_materials_sheen`,KHR_MATERIALS_SPECULAR:`KHR_materials_specular`,KHR_MATERIALS_TRANSMISSION:`KHR_materials_transmission`,KHR_MATERIALS_IRIDESCENCE:`KHR_materials_iridescence`,KHR_MATERIALS_ANISOTROPY:`KHR_materials_anisotropy`,KHR_MATERIALS_UNLIT:`KHR_materials_unlit`,KHR_MATERIALS_VOLUME:`KHR_materials_volume`,KHR_TEXTURE_BASISU:`KHR_texture_basisu`,KHR_TEXTURE_TRANSFORM:`KHR_texture_transform`,KHR_MESH_QUANTIZATION:`KHR_mesh_quantization`,KHR_MATERIALS_EMISSIVE_STRENGTH:`KHR_materials_emissive_strength`,EXT_MATERIALS_BUMP:`EXT_materials_bump`,EXT_TEXTURE_WEBP:`EXT_texture_webp`,EXT_TEXTURE_AVIF:`EXT_texture_avif`,EXT_MESHOPT_COMPRESSION:`EXT_meshopt_compression`,KHR_MESHOPT_COMPRESSION:`KHR_meshopt_compression`,EXT_MESH_GPU_INSTANCING:`EXT_mesh_gpu_instancing`},ld=class{constructor(e){this.parser=e,this.name=q.KHR_LIGHTS_PUNCTUAL,this.cache={refs:{},uses:{}}}_markDefs(){let e=this.parser,t=this.parser.json.nodes||[];for(let n=0,r=t.length;n<r;n++){let r=t[n];r.extensions&&r.extensions[this.name]&&r.extensions[this.name].light!==void 0&&e._addNodeRef(this.cache,r.extensions[this.name].light)}}_loadLight(e){let t=this.parser,n=`light:`+e,r=t.cache.get(n);if(r)return r;let i=t.json,o=((i.extensions&&i.extensions[this.name]||{}).lights||[])[e],s,c=new L(0xffffff);o.color!==void 0&&c.setRGB(o.color[0],o.color[1],o.color[2],P);let l=o.range===void 0?0:o.range;switch(o.type){case`directional`:(s=new a(c)).target.position.set(0,0,-1),s.add(s.target);break;case`point`:s=new ai(c),s.distance=l;break;case`spot`:s=new ct(c),s.distance=l,o.spot=o.spot||{},o.spot.innerConeAngle=o.spot.innerConeAngle===void 0?0:o.spot.innerConeAngle,o.spot.outerConeAngle=o.spot.outerConeAngle===void 0?Math.PI/4:o.spot.outerConeAngle,s.angle=o.spot.outerConeAngle,s.penumbra=1-o.spot.innerConeAngle/o.spot.outerConeAngle,s.target.position.set(0,0,-1),s.add(s.target);break;default:throw Error(`THREE.GLTFLoader: Unexpected light type: `+o.type)}return s.position.set(0,0,0),$(s,o),o.intensity!==void 0&&(s.intensity=o.intensity),s.name=t.createUniqueName(o.name||`light_`+e),r=Promise.resolve(s),t.cache.add(n,r),r}getDependency(e,t){if(e===`light`)return this._loadLight(t)}createNodeAttachment(e){let t=this,n=this.parser,r=n.json.nodes[e],i=(r.extensions&&r.extensions[this.name]||{}).light;return i===void 0?null:this._loadLight(i).then(function(e){return n._getNodeRef(t.cache,i,e)})}},ud=class{constructor(){this.name=q.KHR_MATERIALS_UNLIT}getMaterialType(){return V}extendParams(e,t,n){let r=[];e.color=new L(1,1,1),e.opacity=1;let i=t.pbrMetallicRoughness;if(i){if(Array.isArray(i.baseColorFactor)){let t=i.baseColorFactor;e.color.setRGB(t[0],t[1],t[2],P),e.opacity=t[3]}i.baseColorTexture!==void 0&&r.push(n.assignTexture(e,`map`,i.baseColorTexture,w))}return Promise.all(r)}},dd=class{constructor(e){this.parser=e,this.name=q.KHR_MATERIALS_EMISSIVE_STRENGTH}extendMaterialParams(e,t){let n=K(this.parser,e,this.name);return n===null||n.emissiveStrength!==void 0&&(t.emissiveIntensity=n.emissiveStrength),Promise.resolve()}},ef=class{constructor(e){this.parser=e,this.name=q.KHR_MATERIALS_CLEARCOAT}getMaterialType(e){return K(this.parser,e,this.name)===null?null:u}extendMaterialParams(e,t){let n=K(this.parser,e,this.name);if(n===null)return Promise.resolve();let r=[];if(n.clearcoatFactor!==void 0&&(t.clearcoat=n.clearcoatFactor),n.clearcoatTexture!==void 0&&r.push(this.parser.assignTexture(t,`clearcoatMap`,n.clearcoatTexture)),n.clearcoatRoughnessFactor!==void 0&&(t.clearcoatRoughness=n.clearcoatRoughnessFactor),n.clearcoatRoughnessTexture!==void 0&&r.push(this.parser.assignTexture(t,`clearcoatRoughnessMap`,n.clearcoatRoughnessTexture)),n.clearcoatNormalTexture!==void 0&&(r.push(this.parser.assignTexture(t,`clearcoatNormalMap`,n.clearcoatNormalTexture)),n.clearcoatNormalTexture.scale!==void 0)){let e=n.clearcoatNormalTexture.scale;t.clearcoatNormalScale=new I(e,e)}return Promise.all(r)}},tf=class{constructor(e){this.parser=e,this.name=q.KHR_MATERIALS_DIFFUSE_ROUGHNESS}getMaterialType(e){return K(this.parser,e,this.name)===null?null:u}extendMaterialParams(e,t){let n=K(this.parser,e,this.name);if(n===null)return Promise.resolve();let r=[];return t.diffuseRoughness=n.diffuseRoughnessFactor===void 0?0:n.diffuseRoughnessFactor,n.diffuseRoughnessTexture!==void 0&&r.push(this.parser.assignTexture(t,`diffuseRoughnessMap`,n.diffuseRoughnessTexture)),Promise.all(r)}},nf=class{constructor(e){this.parser=e,this.name=q.KHR_MATERIALS_DISPERSION}getMaterialType(e){return K(this.parser,e,this.name)===null?null:u}extendMaterialParams(e,t){let n=K(this.parser,e,this.name);return n===null||(t.dispersion=n.dispersion===void 0?0:n.dispersion),Promise.resolve()}},rf=class{constructor(e){this.parser=e,this.name=q.KHR_MATERIALS_IRIDESCENCE}getMaterialType(e){return K(this.parser,e,this.name)===null?null:u}extendMaterialParams(e,t){let n=K(this.parser,e,this.name);if(n===null)return Promise.resolve();let r=[];return n.iridescenceFactor!==void 0&&(t.iridescence=n.iridescenceFactor),n.iridescenceTexture!==void 0&&r.push(this.parser.assignTexture(t,`iridescenceMap`,n.iridescenceTexture)),n.iridescenceIor!==void 0&&(t.iridescenceIOR=n.iridescenceIor),n.iridescenceThicknessMinimum!==void 0&&(t.iridescenceThicknessMinimum=n.iridescenceThicknessMinimum),n.iridescenceThicknessMaximum!==void 0&&(t.iridescenceThicknessMaximum=n.iridescenceThicknessMaximum),n.iridescenceThicknessTexture!==void 0&&r.push(this.parser.assignTexture(t,`iridescenceThicknessMap`,n.iridescenceThicknessTexture)),Promise.all(r)}},af=class{constructor(e){this.parser=e,this.name=q.KHR_MATERIALS_SHEEN}getMaterialType(e){return K(this.parser,e,this.name)===null?null:u}extendMaterialParams(e,t){let n=K(this.parser,e,this.name);if(n===null)return Promise.resolve();let r=[];if(t.sheenColor=new L(0,0,0),t.sheenRoughness=0,t.sheen=1,n.sheenColorFactor!==void 0){let e=n.sheenColorFactor;t.sheenColor.setRGB(e[0],e[1],e[2],P)}return n.sheenRoughnessFactor!==void 0&&(t.sheenRoughness=n.sheenRoughnessFactor),n.sheenColorTexture!==void 0&&r.push(this.parser.assignTexture(t,`sheenColorMap`,n.sheenColorTexture,w)),n.sheenRoughnessTexture!==void 0&&r.push(this.parser.assignTexture(t,`sheenRoughnessMap`,n.sheenRoughnessTexture)),Promise.all(r)}},of=class{constructor(e){this.parser=e,this.name=q.KHR_MATERIALS_TRANSMISSION}getMaterialType(e){return K(this.parser,e,this.name)===null?null:u}extendMaterialParams(e,t){let n=K(this.parser,e,this.name);if(n===null)return Promise.resolve();let r=[];return n.transmissionFactor!==void 0&&(t.transmission=n.transmissionFactor),n.transmissionTexture!==void 0&&r.push(this.parser.assignTexture(t,`transmissionMap`,n.transmissionTexture)),Promise.all(r)}},sf=class{constructor(e){this.parser=e,this.name=q.KHR_MATERIALS_VOLUME}getMaterialType(e){return K(this.parser,e,this.name)===null?null:u}extendMaterialParams(e,t){let n=K(this.parser,e,this.name);if(n===null)return Promise.resolve();let r=[];t.thickness=n.thicknessFactor===void 0?0:n.thicknessFactor,n.thicknessTexture!==void 0&&r.push(this.parser.assignTexture(t,`thicknessMap`,n.thicknessTexture)),t.attenuationDistance=n.attenuationDistance||1/0;let i=n.attenuationColor||[1,1,1];return t.attenuationColor=new L().setRGB(i[0],i[1],i[2],P),Promise.all(r)}},cf=class{constructor(e){this.parser=e,this.name=q.KHR_MATERIALS_IOR}getMaterialType(e){return K(this.parser,e,this.name)===null?null:u}extendMaterialParams(e,t){let n=K(this.parser,e,this.name);return n===null||(t.ior=n.ior===void 0?1.5:n.ior,t.ior===0&&(t.ior=1e3)),Promise.resolve()}},lf=class{constructor(e){this.parser=e,this.name=q.KHR_MATERIALS_SPECULAR}getMaterialType(e){return K(this.parser,e,this.name)===null?null:u}extendMaterialParams(e,t){let n=K(this.parser,e,this.name);if(n===null)return Promise.resolve();let r=[];t.specularIntensity=n.specularFactor===void 0?1:n.specularFactor,n.specularTexture!==void 0&&r.push(this.parser.assignTexture(t,`specularIntensityMap`,n.specularTexture));let i=n.specularColorFactor||[1,1,1];return t.specularColor=new L().setRGB(i[0],i[1],i[2],P),n.specularColorTexture!==void 0&&r.push(this.parser.assignTexture(t,`specularColorMap`,n.specularColorTexture,w)),Promise.all(r)}},uf=class{constructor(e){this.parser=e,this.name=q.EXT_MATERIALS_BUMP}getMaterialType(e){return K(this.parser,e,this.name)===null?null:u}extendMaterialParams(e,t){let n=K(this.parser,e,this.name);if(n===null)return Promise.resolve();let r=[];return t.bumpScale=n.bumpFactor===void 0?1:n.bumpFactor,n.bumpTexture!==void 0&&r.push(this.parser.assignTexture(t,`bumpMap`,n.bumpTexture)),Promise.all(r)}},df=class{constructor(e){this.parser=e,this.name=q.KHR_MATERIALS_ANISOTROPY}getMaterialType(e){return K(this.parser,e,this.name)===null?null:u}extendMaterialParams(e,t){let n=K(this.parser,e,this.name);if(n===null)return Promise.resolve();let r=[];return n.anisotropyStrength!==void 0&&(t.anisotropy=n.anisotropyStrength),n.anisotropyRotation!==void 0&&(t.anisotropyRotation=n.anisotropyRotation),n.anisotropyTexture!==void 0&&r.push(this.parser.assignTexture(t,`anisotropyMap`,n.anisotropyTexture)),Promise.all(r)}},ep=class{constructor(e){this.parser=e,this.name=q.KHR_TEXTURE_BASISU}loadTexture(e){let t=this.parser,n=t.json,r=n.textures[e];if(!r.extensions||!r.extensions[this.name])return null;let i=r.extensions[this.name],a=t.options.ktx2Loader;if(!a){if(n.extensionsRequired&&n.extensionsRequired.indexOf(this.name)>=0)throw Error(`THREE.GLTFLoader: setKTX2Loader must be called before loading KTX2 textures`);return null}return t.loadTextureImage(e,i.source,a)}},tp=class{constructor(e){this.parser=e,this.name=q.EXT_TEXTURE_WEBP}loadTexture(e){let t=this.name,n=this.parser,r=n.json,i=r.textures[e];if(!i.extensions||!i.extensions[t])return null;let a=i.extensions[t],o=r.images[a.source],s=n.textureLoader;if(o.uri){let e=n.options.manager.getHandler(o.uri);e!==null&&(s=e)}return n.loadTextureImage(e,a.source,s)}},np=class{constructor(e){this.parser=e,this.name=q.EXT_TEXTURE_AVIF}loadTexture(e){let t=this.name,n=this.parser,r=n.json,i=r.textures[e];if(!i.extensions||!i.extensions[t])return null;let a=i.extensions[t],o=r.images[a.source],s=n.textureLoader;if(o.uri){let e=n.options.manager.getHandler(o.uri);e!==null&&(s=e)}return n.loadTextureImage(e,a.source,s)}},rp=class{constructor(e,t){this.name=t,this.parser=e}loadBufferView(e){let t=this.parser.json,n=t.bufferViews[e];if(n.extensions&&n.extensions[this.name]){let e=n.extensions[this.name],r=this.parser.getDependency(`buffer`,e.buffer),i=this.parser.options.meshoptDecoder;if(!i||!i.supported){if(t.extensionsRequired&&t.extensionsRequired.indexOf(this.name)>=0)throw Error(`THREE.GLTFLoader: setMeshoptDecoder must be called before loading compressed files`);return null}return r.then(function(t){let n=e.byteOffset||0,r=e.byteLength||0,a=e.count,o=e.byteStride,s=new Uint8Array(t,n,r);return i.decodeGltfBufferAsync?i.decodeGltfBufferAsync(a,o,s,e.mode,e.filter).then(function(e){return e.buffer}):i.ready.then(function(){let t=new ArrayBuffer(a*o);return i.decodeGltfBuffer(new Uint8Array(t),a,o,s,e.mode,e.filter),t})})}return null}},ip=class{constructor(e){this.name=q.EXT_MESH_GPU_INSTANCING,this.parser=e}createNodeMesh(e){let n=this.parser.json,r=n.nodes[e];if(!r.extensions||!r.extensions[this.name]||r.mesh===void 0)return null;let i=n.meshes[r.mesh];for(let e of i.primitives)if(e.mode!==Y.TRIANGLES&&e.mode!==Y.TRIANGLE_STRIP&&e.mode!==Y.TRIANGLE_FAN&&e.mode!==void 0)return null;let a=r.extensions[this.name].attributes,o=[],s={};for(let e in a)o.push(this.parser.getDependency(`accessor`,a[e]).then(t=>(s[e]=t,s[e])));return o.length<1?null:(o.push(this.parser.createNodeMesh(e)),Promise.all(o).then(e=>{let n=e.pop(),r=n.isGroup?n.children:[n],i=e[0].count,a=[];for(let e of r){let n=new E,r=new F,o=new ce,c=new F(1,1,1),u=new er(e.geometry,e.material,i);for(let e=0;e<i;e++)s.TRANSLATION&&r.fromBufferAttribute(s.TRANSLATION,e),s.ROTATION&&o.fromBufferAttribute(s.ROTATION,e),s.SCALE&&c.fromBufferAttribute(s.SCALE,e),u.setMatrixAt(e,n.compose(r,o,c));let d=null;for(let e in s)if(e===`_COLOR_0`){let n=s[e];u.instanceColor=new t(n.array,n.itemSize,n.normalized)}else if(e!==`TRANSLATION`&&e!==`ROTATION`&&e!==`SCALE`){if(d===null){let e=u.geometry;d=new l,d.name=e.name;for(let t in e.attributes)d.setAttribute(t,e.attributes[t]);for(let t in e.morphAttributes)d.morphAttributes[t]=e.morphAttributes[t];e.index!==null&&d.setIndex(e.index),d.morphTargetsRelative=e.morphTargetsRelative;for(let t of e.groups)d.addGroup(t.start,t.count,t.materialIndex);e.boundingBox!==null&&(d.boundingBox=e.boundingBox.clone()),e.boundingSphere!==null&&(d.boundingSphere=e.boundingSphere.clone()),d.drawRange.start=e.drawRange.start,d.drawRange.count=e.drawRange.count,d.userData=Object.assign({},e.userData),u.geometry=d}let n=s[e];d.setAttribute(e,new t(n.array,n.itemSize,n.normalized))}te.prototype.copy.call(u,e),this.parser.assignFinalMaterial(u),a.push(u)}return n.isGroup?(n.clear(),n.add(...a),n):a[0]}))}},ap=`glTF`,J=12,op={JSON:0x4e4f534a,BIN:5130562},sp=class{constructor(e){this.name=q.KHR_BINARY_GLTF,this.content=null,this.body=null;let t=new DataView(e,0,J),n=new TextDecoder;if(this.header={magic:n.decode(new Uint8Array(e.slice(0,4))),version:t.getUint32(4,!0),length:t.getUint32(8,!0)},this.header.magic!==ap)throw Error(`THREE.GLTFLoader: Unsupported glTF-Binary header.`);if(this.header.version<2)throw Error(`THREE.GLTFLoader: Legacy binary file detected.`);let r=this.header.length-J,i=new DataView(e,J),a=0;for(;a<r;){let t=i.getUint32(a,!0);a+=4;let r=i.getUint32(a,!0);if(a+=4,r===op.JSON){let r=new Uint8Array(e,J+a,t);this.content=n.decode(r)}else if(r===op.BIN){let n=J+a;this.body=e.slice(n,n+t)}a+=t}if(this.content===null)throw Error(`THREE.GLTFLoader: JSON content not found.`)}},cp=class{constructor(e,t){if(!t)throw Error(`THREE.GLTFLoader: No DRACOLoader instance provided.`);this.name=q.KHR_DRACO_MESH_COMPRESSION,this.json=e,this.dracoLoader=t,this.dracoLoader.preload()}decodePrimitive(e,t){let n=this.json,r=this.dracoLoader,i=e.extensions[this.name].bufferView,a=e.extensions[this.name].attributes,o={},s={},c={};for(let e in a){let t=am[e]||e.toLowerCase();o[t]=a[e]}for(let t in e.attributes){let r=am[t]||t.toLowerCase();if(a[t]!==void 0){let i=n.accessors[e.attributes[t]];c[r]=X[i.componentType].name,s[r]=i.normalized===!0}}return t.getDependency(`bufferView`,i).then(function(e){return new Promise(function(t,n){r.decodeDracoFile(e,function(e){for(let t in e.attributes){let n=e.attributes[t],r=s[t];r!==void 0&&(n.normalized=r)}t(e)},o,c,P,n)})})}},lp=class{constructor(){this.name=q.KHR_TEXTURE_TRANSFORM}extendTexture(e,t){if((t.texCoord===void 0||t.texCoord===e.channel)&&t.offset===void 0&&t.rotation===void 0&&t.scale===void 0)return e;if(e=e.clone(),t.texCoord!==void 0&&(e.channel=t.texCoord),t.offset!==void 0&&e.offset.fromArray(t.offset),t.rotation!==void 0&&(e.rotation=t.rotation),t.scale!==void 0&&e.repeat.fromArray(t.scale),t.rotation!==void 0){let t=Math.cos(e.rotation),n=Math.sin(e.rotation);e.matrix.set(e.repeat.x*t,e.repeat.y*n,e.offset.x,-e.repeat.x*n,e.repeat.y*t,e.offset.y,0,0,1),e.matrixAutoUpdate=!1}return e.needsUpdate=!0,e}},up=class{constructor(){this.name=q.KHR_MESH_QUANTIZATION}},dp=class extends rt{constructor(e,t,n,r){super(e,t,n,r)}copySampleValue_(e){let t=this.resultBuffer,n=this.sampleValues,r=this.valueSize,i=e*r*3+r;for(let e=0;e!==r;e++)t[e]=n[i+e];return t}interpolate_(e,t,n,r){let i=this.resultBuffer,a=this.sampleValues,o=this.valueSize,s=o*2,c=o*3,l=r-t,u=(n-t)/l,d=u*u,f=d*u,p=e*c,m=p-c,h=-2*f+3*d,g=f-d,_=1-h,v=g-d+u;for(let e=0;e!==o;e++){let t=a[m+e+o],n=a[m+e+s]*l,r=a[p+e+o],c=a[p+e]*l;i[e]=_*t+v*n+h*r+g*c}return i}},em=new ce,tm=class extends dp{interpolate_(e,t,n,r){let i=super.interpolate_(e,t,n,r);return em.fromArray(i).normalize().toArray(i),i}},Y={FLOAT:5126,FLOAT_MAT3:35675,FLOAT_MAT4:35676,FLOAT_VEC2:35664,FLOAT_VEC3:35665,FLOAT_VEC4:35666,LINEAR:9729,REPEAT:10497,SAMPLER_2D:35678,POINTS:0,LINES:1,LINE_LOOP:2,LINE_STRIP:3,TRIANGLES:4,TRIANGLE_STRIP:5,TRIANGLE_FAN:6,UNSIGNED_BYTE:5121,UNSIGNED_SHORT:5123},X={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array},nm={9728:on,9729:z,9984:an,9985:en,9986:n,9987:R},rm={33071:r,33648:re,10497:O},im={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT2:4,MAT3:9,MAT4:16},am={POSITION:`position`,NORMAL:`normal`,TANGENT:`tangent`,TEXCOORD_0:`uv`,TEXCOORD_1:`uv1`,TEXCOORD_2:`uv2`,TEXCOORD_3:`uv3`,COLOR_0:`color`,WEIGHTS_0:`skinWeight`,JOINTS_0:`skinIndex`},Z={scale:`scale`,translation:`position`,rotation:`quaternion`,weights:`morphTargetInfluences`},om={CUBICSPLINE:void 0,LINEAR:cr,STEP:nr},sm={OPAQUE:`OPAQUE`,MASK:`MASK`,BLEND:`BLEND`};function cm(e){return e.DefaultMaterial===void 0&&(e.DefaultMaterial=new c({color:0xffffff,emissive:0,metalness:1,roughness:1,transparent:!1,depthTest:!0,side:0})),e.DefaultMaterial}function Q(e,t,n){for(let r in n.extensions)e[r]===void 0&&(t.userData.gltfExtensions=t.userData.gltfExtensions||{},t.userData.gltfExtensions[r]=n.extensions[r])}function $(e,t){t.extras!==void 0&&(typeof t.extras==`object`?Object.assign(e.userData,t.extras):console.warn(`THREE.GLTFLoader: Ignoring primitive type .extras, `+t.extras))}function lm(e,t,n){let r=!1,i=!1,a=!1;for(let e=0,n=t.length;e<n;e++){let n=t[e];if(n.POSITION!==void 0&&(r=!0),n.NORMAL!==void 0&&(i=!0),n.COLOR_0!==void 0&&(a=!0),r&&i&&a)break}if(!r&&!i&&!a)return Promise.resolve(e);let o=[],s=[],c=[];for(let l=0,u=t.length;l<u;l++){let u=t[l];if(r){let t=u.POSITION===void 0?e.attributes.position:n.getDependency(`accessor`,u.POSITION);o.push(t)}if(i){let t=u.NORMAL===void 0?e.attributes.normal:n.getDependency(`accessor`,u.NORMAL);s.push(t)}if(a){let t=u.COLOR_0===void 0?e.attributes.color:n.getDependency(`accessor`,u.COLOR_0);c.push(t)}}return Promise.all([Promise.all(o),Promise.all(s),Promise.all(c)]).then(function(t){let n=t[0],o=t[1],s=t[2];return r&&(e.morphAttributes.position=n),i&&(e.morphAttributes.normal=o),a&&(e.morphAttributes.color=s),e.morphTargetsRelative=!0,e})}function um(e,t){if(e.updateMorphTargets(),t.weights!==void 0)for(let n=0,r=t.weights.length;n<r;n++)e.morphTargetInfluences[n]=t.weights[n];if(t.extras&&Array.isArray(t.extras.targetNames)){let n=t.extras.targetNames;if(e.morphTargetInfluences.length===n.length){e.morphTargetDictionary={};for(let t=0,r=n.length;t<r;t++)e.morphTargetDictionary[n[t]]=t}else console.warn(`THREE.GLTFLoader: Invalid extras.targetNames length. Ignoring names.`)}}function dm(e){let t,n=e.extensions&&e.extensions[q.KHR_DRACO_MESH_COMPRESSION];if(t=n?`draco:`+n.bufferView+`:`+n.indices+`:`+eh(n.attributes):e.indices+`:`+eh(e.attributes)+`:`+e.mode,e.targets!==void 0)for(let n=0,r=e.targets.length;n<r;n++)t+=`:`+eh(e.targets[n]);return t}function eh(e){let t=``,n=Object.keys(e).sort();for(let r=0,i=n.length;r<i;r++)t+=n[r]+`:`+e[n[r]]+`;`;return t}function th(e){switch(e){case Int8Array:return 1/127;case Uint8Array:return 1/255;case Int16Array:return 1/32767;case Uint16Array:return 1/65535;default:throw Error(`THREE.GLTFLoader: Unsupported normalized accessor component type.`)}}function nh(e){return e.search(/\.jpe?g($|\?)/i)>0||e.search(/^data\:image\/jpeg/)===0?`image/jpeg`:e.search(/\.webp($|\?)/i)>0||e.search(/^data\:image\/webp/)===0?`image/webp`:e.search(/\.ktx2($|\?)/i)>0||e.search(/^data\:image\/ktx2/)===0?`image/ktx2`:`image/png`}var rh=new E,ih=class{constructor(e={},t={}){this.json=e,this.extensions={},this.plugins={},this.options=t,this.cache=new cd,this.associations=new Map,this.primitiveCache={},this.nodeCache={},this.meshCache={refs:{},uses:{}},this.cameraCache={refs:{},uses:{}},this.lightCache={refs:{},uses:{}},this.sourceCache={},this.textureCache={},this.nodeNamesUsed=new Map;let n=!1,r=-1,i=!1,a=-1;if(typeof navigator<`u`&&navigator.userAgent!==void 0){let e=navigator.userAgent;n=/^((?!chrome|android).)*safari/i.test(e)===!0;let t=e.match(/Version\/(\d+)/);r=n&&t?parseInt(t[1],10):-1,i=e.indexOf(`Firefox`)>-1,a=i?e.match(/Firefox\/([0-9]+)\./)[1]:-1}typeof createImageBitmap>`u`||n&&r<17||i&&a<98?(this.textureLoader=new dr(this.options.manager),this.textureLoader.setPriority(this.options.priority),this.textureLoader.setCache(this.options.cache)):(this.textureLoader=new ie(this.options.manager),this.textureLoader.setPriority(this.options.priority),this.textureLoader.setCache(this.options.cache)),this.textureLoader.setCrossOrigin(this.options.crossOrigin),this.textureLoader.setWithCredentials(this.options.withCredentials),this.textureLoader.setRequestHeader(this.options.requestHeader),this.fileLoader=new de(this.options.manager),this.fileLoader.setPriority(this.options.priority),this.fileLoader.setCache(this.options.cache),this.fileLoader.setResponseType(`arraybuffer`),(this.options.withCredentials||this.options.crossOrigin===`use-credentials`)&&this.fileLoader.setWithCredentials(!0)}setExtensions(e){this.extensions=e}setPlugins(e){this.plugins=e}parse(e,t){let n=this,r=this.json,i=this.extensions;this.cache.removeAll(),this.nodeCache={},this._invokeAll(function(e){return e._markDefs&&e._markDefs()}),Promise.all(this._invokeAll(function(e){return e.beforeRoot&&e.beforeRoot()})).then(function(){return Promise.all([n.getDependencies(`scene`),n.getDependencies(`animation`),n.getDependencies(`camera`)])}).then(function(t){let a={scene:t[0][r.scene||0],scenes:t[0],animations:t[1],cameras:t[2],asset:r.asset,parser:n,userData:{}};return Q(i,a,r),$(a,r),Promise.all(n._invokeAll(function(e){return e.afterRoot&&e.afterRoot(a)})).then(function(){for(let e of a.scenes)e.updateMatrixWorld();e(a)})}).catch(t)}_markDefs(){let e=this.json.nodes||[],t=this.json.skins||[],n=this.json.meshes||[];for(let n=0,r=t.length;n<r;n++){let r=t[n].joints;for(let t=0,n=r.length;t<n;t++)e[r[t]].isBone=!0}for(let t=0,r=e.length;t<r;t++){let r=e[t];r.mesh!==void 0&&(this._addNodeRef(this.meshCache,r.mesh),r.skin!==void 0&&(n[r.mesh].isSkinnedMesh=!0)),r.camera!==void 0&&this._addNodeRef(this.cameraCache,r.camera)}}_addNodeRef(e,t){t!==void 0&&(e.refs[t]===void 0&&(e.refs[t]=e.uses[t]=0),e.refs[t]++)}_getNodeRef(e,t,n){if(e.refs[t]<=1)return n;let r=n.clone(),i=(e,t)=>{let n=this.associations.get(e);n!=null&&this.associations.set(t,n);for(let[n,r]of e.children.entries())i(r,t.children[n])};return i(n,r),r.name+=`_instance_`+e.uses[t]++,r}_invokeOne(e){let t=Object.values(this.plugins);t.push(this);for(let n=0;n<t.length;n++){let r=e(t[n]);if(r)return r}return null}_invokeAll(e){let t=Object.values(this.plugins);t.unshift(this);let n=[];for(let r=0;r<t.length;r++){let i=e(t[r]);i&&n.push(i)}return n}getDependency(e,t){let n=e+`:`+t,r=this.cache.get(n);if(!r){switch(e){case`scene`:r=this.loadScene(t);break;case`node`:r=this._invokeOne(function(e){return e.loadNode&&e.loadNode(t)});break;case`mesh`:r=this._invokeOne(function(e){return e.loadMesh&&e.loadMesh(t)});break;case`accessor`:r=this.loadAccessor(t);break;case`bufferView`:r=this._invokeOne(function(e){return e.loadBufferView&&e.loadBufferView(t)});break;case`buffer`:r=this.loadBuffer(t);break;case`material`:r=this._invokeOne(function(e){return e.loadMaterial&&e.loadMaterial(t)});break;case`texture`:r=this._invokeOne(function(e){return e.loadTexture&&e.loadTexture(t)});break;case`skin`:r=this.loadSkin(t);break;case`animation`:r=this._invokeOne(function(e){return e.loadAnimation&&e.loadAnimation(t)});break;case`camera`:r=this.loadCamera(t);break;default:if(!(r=this._invokeOne(function(n){return n!=this&&n.getDependency&&n.getDependency(e,t)})))throw Error(`Unknown type: `+e)}this.cache.add(n,r)}return r}getDependencies(e){let t=this.cache.get(e);if(!t){let n=this,r=this.json[e+(e===`mesh`?`es`:`s`)]||[];t=Promise.all(r.map(function(t,r){return n.getDependency(e,r)})),this.cache.add(e,t)}return t}loadBuffer(e){let t=this.json.buffers[e],n=this.fileLoader;if(t.type&&t.type!==`arraybuffer`)throw Error(`THREE.GLTFLoader: `+t.type+` buffer type is not supported.`);if(t.uri===void 0&&e===0)return Promise.resolve(this.extensions[q.KHR_BINARY_GLTF].body);let r=this.options;return new Promise(function(e,i){n.load(B.resolveURL(t.uri,r.path),e,void 0,function(){i(Error(`THREE.GLTFLoader: Failed to load buffer "`+t.uri+`".`))})})}loadBufferView(e){let t=this.json.bufferViews[e];return this.getDependency(`buffer`,t.buffer).then(function(e){let n=t.byteLength||0,r=t.byteOffset||0;return e.slice(r,r+n)})}loadAccessor(e){let t=this,n=this.json,r=this.json.accessors[e];if(r.bufferView===void 0&&r.sparse===void 0){let e=im[r.type],t=X[r.componentType],n=r.normalized===!0,i=new t(r.count*e);return Promise.resolve(new d(i,e,n))}let i=[];return r.bufferView===void 0?i.push(null):i.push(this.getDependency(`bufferView`,r.bufferView)),r.sparse!==void 0&&(i.push(this.getDependency(`bufferView`,r.sparse.indices.bufferView)),i.push(this.getDependency(`bufferView`,r.sparse.values.bufferView))),Promise.all(i).then(function(e){let i=e[0],a=im[r.type],o=X[r.componentType],s=o.BYTES_PER_ELEMENT,c=s*a,l=r.byteOffset||0,u=r.bufferView===void 0?void 0:n.bufferViews[r.bufferView].byteStride,f=r.normalized===!0,p,m;if(u&&u!==c){let e=Math.floor(l/u),n=`InterleavedBuffer:`+r.bufferView+`:`+r.componentType+`:`+e+`:`+r.count,c=t.cache.get(n);c||(p=new o(i,e*u,r.count*u/s),c=new sr(p,u/s),t.cache.add(n,c)),m=new nn(c,a,l%u/s,f)}else p=i===null?new o(r.count*a):new o(i,l,r.count*a),m=new d(p,a,f);if(r.sparse!==void 0){let t=im.SCALAR,n=X[r.sparse.indices.componentType],s=r.sparse.indices.byteOffset||0,c=r.sparse.values.byteOffset||0,l=new n(e[1],s,r.sparse.count*t),u=new o(e[2],c,r.sparse.count*a);i!==null&&(m=new d(m.array.slice(),m.itemSize,m.normalized)),m.normalized=!1;for(let e=0,t=l.length;e<t;e++){let t=l[e];if(m.setX(t,u[e*a]),a>=2&&m.setY(t,u[e*a+1]),a>=3&&m.setZ(t,u[e*a+2]),a>=4&&m.setW(t,u[e*a+3]),a>=5)throw Error(`THREE.GLTFLoader: Unsupported itemSize in sparse BufferAttribute.`)}m.normalized=f}return m})}loadTexture(e){let t=this.json,n=this.options,r=t.textures[e].source,i=t.images[r],a=this.textureLoader;if(i.uri){let e=n.manager.getHandler(i.uri);e!==null&&(a=e)}return this.loadTextureImage(e,r,a)}loadTextureImage(e,t,n){let r=this,i=this.json,a=i.textures[e],o=i.images[t],s=(o.uri||o.bufferView)+`:`+a.sampler;if(this.textureCache[s])return this.textureCache[s];let c=this.loadImageSource(t,n).then(function(t){t.flipY=!1,t.name=a.name||o.name||``,t.name===``&&typeof o.uri==`string`&&o.uri.startsWith(`data:image/`)===!1&&(t.name=o.uri);let n=(i.samplers||{})[a.sampler]||{};return t.magFilter=nm[n.magFilter]||1006,t.minFilter=nm[n.minFilter]||1008,t.wrapS=rm[n.wrapS]||1e3,t.wrapT=rm[n.wrapT]||1e3,t.generateMipmaps=!t.isCompressedTexture&&t.minFilter!==1003&&t.minFilter!==1006,r.associations.set(t,{textures:e}),t}).catch(function(){return null});return this.textureCache[s]=c,c}loadImageSource(e,t){let n=this,r=this.json,i=this.options;if(this.sourceCache[e]!==void 0)return this.sourceCache[e].then(e=>e.clone());let a=r.images[e],o=self.URL||self.webkitURL,s=a.uri||``,c=!1,l;if(t.isKTX2Loader===!0&&a.bufferView!==void 0)l=n.getDependency(`bufferView`,a.bufferView).then(function(e){return new Promise(function(n,r){t.parse(e,n,r)})});else{if(a.bufferView!==void 0)s=n.getDependency(`bufferView`,a.bufferView).then(function(e){c=!0;let t=new Blob([e],{type:a.mimeType});return s=o.createObjectURL(t)});else if(a.uri===void 0)throw Error(`THREE.GLTFLoader: Image `+e+` is missing URI and bufferView`);l=Promise.resolve(s).then(function(e){return new Promise(function(n,r){let a=n;t.isImageBitmapLoader===!0&&(a=function(e){let t=new ln(e);t.needsUpdate=!0,n(t)}),t.load(B.resolveURL(e,i.path),a,void 0,r)})})}let u=l.then(function(e){return c===!0&&o.revokeObjectURL(s),$(e,a),e.userData.mimeType=a.mimeType||nh(a.uri),e}).catch(function(e){throw console.error(`THREE.GLTFLoader: Couldn't load texture`,s),e});return this.sourceCache[e]=u,u}assignTexture(e,t,n,r){let i=this;return this.getDependency(`texture`,n.index).then(function(a){if(!a)return null;if(n.texCoord!==void 0&&n.texCoord>0&&(a=a.clone(),a.channel=n.texCoord),i.extensions[q.KHR_TEXTURE_TRANSFORM]){let e=n.extensions===void 0?void 0:n.extensions[q.KHR_TEXTURE_TRANSFORM];if(e){let t=i.associations.get(a);a=i.extensions[q.KHR_TEXTURE_TRANSFORM].extendTexture(a,e),i.associations.set(a,t)}}return r!==void 0&&(a.colorSpace=r),e[t]=a,a})}assignFinalMaterial(e){let t=e.geometry,n=e.material,r=t.attributes.tangent===void 0,i=t.attributes.color!==void 0,a=t.attributes.normal===void 0;if(e.isPoints){let e=`PointsMaterial:`+n.uuid,t=this.cache.get(e);t||(t=new le,ii.prototype.copy.call(t,n),t.color.copy(n.color),t.map=n.map,t.sizeAttenuation=!1,this.cache.add(e,t)),n=t}else if(e.isLine){let e=`LineBasicMaterial:`+n.uuid,t=this.cache.get(e);t||(t=new ur,ii.prototype.copy.call(t,n),t.color.copy(n.color),t.map=n.map,this.cache.add(e,t)),n=t}if(r||i||a){let e=`ClonedMaterial:`+n.uuid+`:`;r&&(e+=`derivative-tangents:`),i&&(e+=`vertex-colors:`),a&&(e+=`flat-shading:`);let t=this.cache.get(e);t||(t=n.clone(),i&&(t.vertexColors=!0),a&&(t.flatShading=!0),r&&(t.normalScale&&(t.normalScale.y*=-1),t.clearcoatNormalScale&&(t.clearcoatNormalScale.y*=-1)),this.cache.add(e,t),this.associations.set(t,this.associations.get(n))),n=t}e.material=n}getMaterialType(){return c}loadMaterial(e){let t=this,n=this.json,r=this.extensions,i=n.materials[e],a,o={},s=i.extensions||{},c=[];if(s[q.KHR_MATERIALS_UNLIT]){let e=r[q.KHR_MATERIALS_UNLIT];a=e.getMaterialType(),c.push(e.extendParams(o,i,t))}else{let n=i.pbrMetallicRoughness||{};if(o.color=new L(1,1,1),o.opacity=1,Array.isArray(n.baseColorFactor)){let e=n.baseColorFactor;o.color.setRGB(e[0],e[1],e[2],P),o.opacity=e[3]}n.baseColorTexture!==void 0&&c.push(t.assignTexture(o,`map`,n.baseColorTexture,w)),o.metalness=n.metallicFactor===void 0?1:n.metallicFactor,o.roughness=n.roughnessFactor===void 0?1:n.roughnessFactor,n.metallicRoughnessTexture!==void 0&&(c.push(t.assignTexture(o,`metalnessMap`,n.metallicRoughnessTexture)),c.push(t.assignTexture(o,`roughnessMap`,n.metallicRoughnessTexture))),a=this._invokeOne(function(t){return t.getMaterialType&&t.getMaterialType(e)}),c.push(Promise.all(this._invokeAll(function(t){return t.extendMaterialParams&&t.extendMaterialParams(e,o)})))}i.doubleSided===!0&&(o.side=2);let l=i.alphaMode||sm.OPAQUE;if(l===sm.BLEND?(o.transparent=!0,o.depthWrite=!1):(o.transparent=!1,l===sm.MASK&&(o.alphaTest=i.alphaCutoff===void 0?.5:i.alphaCutoff)),i.normalTexture!==void 0&&a!==V&&(c.push(t.assignTexture(o,`normalMap`,i.normalTexture)),o.normalScale=new I(1,1),i.normalTexture.scale!==void 0)){let e=i.normalTexture.scale;o.normalScale.set(e,e)}if(i.occlusionTexture!==void 0&&a!==V&&(c.push(t.assignTexture(o,`aoMap`,i.occlusionTexture)),i.occlusionTexture.strength!==void 0&&(o.aoMapIntensity=i.occlusionTexture.strength)),i.emissiveFactor!==void 0&&a!==V){let e=i.emissiveFactor;o.emissive=new L().setRGB(e[0],e[1],e[2],P)}return i.emissiveTexture!==void 0&&a!==V&&c.push(t.assignTexture(o,`emissiveMap`,i.emissiveTexture,w)),Promise.all(c).then(function(){let n=new a(o);return i.name&&(n.name=i.name),$(n,i),t.associations.set(n,{materials:e}),i.extensions&&Q(r,n,i),n})}createUniqueName(e){let t=h.sanitizeNodeName(e||``);if(this.nodeNamesUsed.has(t)){let e=this.nodeNamesUsed.get(t)+1;return this.nodeNamesUsed.set(t,e),t+`_`+e}return this.nodeNamesUsed.set(t,0),t}loadGeometries(e){let t=this,n=this.extensions,r=this.primitiveCache;function i(e){return n[q.KHR_DRACO_MESH_COMPRESSION].decodePrimitive(e,t).then(function(n){return oh(n,e,t)})}let a=[];for(let n=0,o=e.length;n<o;n++){let o=e[n],s=dm(o),c=r[s];if(c)a.push(c.promise);else{let e;e=o.extensions&&o.extensions[q.KHR_DRACO_MESH_COMPRESSION]?i(o):oh(new l,o,t),o.mode===Y.TRIANGLE_STRIP?e=e.then(e=>id(e,1)):o.mode===Y.TRIANGLE_FAN&&(e=e.then(e=>id(e,2))),r[s]={primitive:o,promise:e},a.push(e)}}return Promise.all(a)}loadMesh(e){let t=this,n=this.json,r=this.extensions,a=n.meshes[e],s=a.primitives,c=[];for(let e=0,t=s.length;e<t;e++){let t=s[e].material===void 0?cm(this.cache):this.getDependency(`material`,s[e].material);c.push(t)}return c.push(t.loadGeometries(s)),Promise.all(c).then(async function(n){let c=n.slice(0,n.length-1),l=n[n.length-1],u=[];for(let n=0,d=l.length;n<d;n++){let d=l[n],f=s[n],p,m=c[n];if(f.mode===Y.TRIANGLES||f.mode===Y.TRIANGLE_STRIP||f.mode===Y.TRIANGLE_FAN||f.mode===void 0){let e=a.isSkinnedMesh===!0,t=d.hasAttribute(`skinIndex`)&&d.hasAttribute(`skinWeight`);e&&t===!1&&console.warn(`THREE.GLTFLoader: Missing skinIndex or skinWeight attributes. Skinning disabled.`),p=e&&t?new it(d,m):new o(d,m),p.isSkinnedMesh===!0&&p.normalizeSkinWeights()}else if(f.mode===Y.LINES)p=new dt(d,m);else if(f.mode===Y.LINE_STRIP)p=new cn(d,m);else if(f.mode===Y.LINE_LOOP)p=new lt(d,m);else if(f.mode===Y.POINTS)p=new i(d,m);else throw Error(`THREE.GLTFLoader: Primitive mode unsupported: `+f.mode);Object.keys(p.geometry.morphAttributes).length>0&&um(p,a),p.name=t.createUniqueName(a.name||`mesh_`+e),$(p,a),f.extensions&&Q(r,p,f),t.assignFinalMaterial(p),u.push(p)}for(let n=0,r=u.length;n<r;n++)t.associations.set(u[n],{meshes:e,primitives:n});if(u.length===1)return a.extensions&&Q(r,u[0],a),u[0];let d=new A;a.extensions&&Q(r,d,a),t.associations.set(d,{meshes:e});for(let e=0,t=u.length;e<t;e++)d.add(u[e]);return d})}loadCamera(e){let t,n=this.json.cameras[e],r=n[n.type];if(!r)console.warn(`THREE.GLTFLoader: Missing camera parameters.`);else return n.type===`perspective`?t=new x(at.radToDeg(r.yfov),r.aspectRatio||1,r.znear||1,r.zfar||2e6):n.type===`orthographic`&&(t=new f(-r.xmag,r.xmag,r.ymag,-r.ymag,r.znear,r.zfar)),n.name&&(t.name=this.createUniqueName(n.name)),$(t,n),Promise.resolve(t)}loadSkin(e){let t=this.json.skins[e],n=[];for(let e=0,r=t.joints.length;e<r;e++)n.push(this._loadNodeShallow(t.joints[e]));return t.inverseBindMatrices===void 0?n.push(null):n.push(this.getDependency(`accessor`,t.inverseBindMatrices)),Promise.all(n).then(function(e){let n=e.pop(),r=e,i=[],a=[];for(let e=0,o=r.length;e<o;e++){let o=r[e];if(o){i.push(o);let t=new E;n!==null&&t.fromArray(n.array,e*16),a.push(t)}else console.warn(`THREE.GLTFLoader: Joint "%s" could not be found.`,t.joints[e])}return new rn(i,a)})}loadAnimation(e){let t=this.json,n=this,r=t.animations[e],i=r.name?r.name:`animation_`+e,a=[],o=[],s=[],c=[],l=[];for(let e=0,t=r.channels.length;e<t;e++){let t=r.channels[e],n=r.samplers[t.sampler],i=t.target,u=i.node,d=r.parameters===void 0?n.input:r.parameters[n.input],f=r.parameters===void 0?n.output:r.parameters[n.output];i.node!==void 0&&(a.push(this.getDependency(`node`,u)),o.push(this.getDependency(`accessor`,d)),s.push(this.getDependency(`accessor`,f)),c.push(n),l.push(i))}return Promise.all([Promise.all(a),Promise.all(o),Promise.all(s),Promise.all(c),Promise.all(l)]).then(function(e){let t=e[0],a=e[1],o=e[2],s=e[3],c=e[4],l=[];for(let e=0,r=t.length;e<r;e++){let r=t[e],i=a[e],u=o[e],d=s[e],f=c[e];if(r===void 0)continue;r.updateMatrix&&r.updateMatrix();let p=n._createAnimationTracks(r,i,u,d,f);if(p)for(let e=0;e<p.length;e++)l.push(p[e])}let u=new oe(i,void 0,l);return $(u,r),u})}createNodeMesh(e){let t=this.json,n=this,r=t.nodes[e];return r.mesh===void 0?null:n.getDependency(`mesh`,r.mesh).then(function(e){let t=n._getNodeRef(n.meshCache,r.mesh,e);return r.weights!==void 0&&t.traverse(function(e){if(e.isMesh)for(let t=0,n=r.weights.length;t<n;t++)e.morphTargetInfluences[t]=r.weights[t]}),t})}loadNode(e){let t=this.json,n=this,r=t.nodes[e],i=n._loadNodeShallow(e),a=[],o=r.children||[];for(let e=0,t=o.length;e<t;e++)a.push(n.getDependency(`node`,o[e]));let s=r.skin===void 0?Promise.resolve(null):n.getDependency(`skin`,r.skin);return Promise.all([i,Promise.all(a),s]).then(function(e){let t=e[0],n=e[1],r=e[2];r!==null&&t.traverse(function(e){e.isSkinnedMesh&&e.bind(r,rh)});for(let e=0,r=n.length;e<r;e++)t.add(n[e]);if(t.userData.pivot!==void 0&&n.length>0){let e=t.userData.pivot,r=n[0];t.pivot=new F().fromArray(e),t.position.x-=e[0],t.position.y-=e[1],t.position.z-=e[2],r.position.set(0,0,0),delete t.userData.pivot}return t})}_loadNodeShallow(e){let t=this.json,n=this.extensions,r=this;if(this.nodeCache[e]!==void 0)return this.nodeCache[e];let i=t.nodes[e],a=i.name?r.createUniqueName(i.name):``,o=[],c=r._invokeOne(function(t){return t.createNodeMesh&&t.createNodeMesh(e)});return c&&o.push(c),i.camera!==void 0&&o.push(r.getDependency(`camera`,i.camera).then(function(e){return r._getNodeRef(r.cameraCache,i.camera,e)})),r._invokeAll(function(t){return t.createNodeAttachment&&t.createNodeAttachment(e)}).forEach(function(e){o.push(e)}),this.nodeCache[e]=Promise.all(o).then(function(t){let o;if((o=i.isBone===!0?new s:t.length>1?new A:t.length===1?t[0]:new te)!==t[0])for(let e=0,n=t.length;e<n;e++)o.add(t[e]);if(i.name&&(o.userData.name=i.name,o.name=a),$(o,i),i.extensions&&Q(n,o,i),i.matrix!==void 0){let e=new E;e.fromArray(i.matrix),o.applyMatrix4(e)}else i.translation!==void 0&&o.position.fromArray(i.translation),i.rotation!==void 0&&o.quaternion.fromArray(i.rotation),i.scale!==void 0&&o.scale.fromArray(i.scale);if(!r.associations.has(o))r.associations.set(o,{});else if(i.mesh!==void 0&&r.meshCache.refs[i.mesh]>1){let e=r.associations.get(o);r.associations.set(o,{...e})}return r.associations.get(o).nodes=e,o}),this.nodeCache[e]}loadScene(e){let t=this.extensions,n=this.json.scenes[e],r=this,i=new A;n.name&&(i.name=r.createUniqueName(n.name)),$(i,n),n.extensions&&Q(t,i,n);let a=n.nodes||[],o=[];for(let e=0,t=a.length;e<t;e++)o.push(r.getDependency(`node`,a[e]));return Promise.all(o).then(function(e){for(let t=0,n=e.length;t<n;t++){let n=e[t];n.parent===null?i.add(n):i.add(ad(n))}return r.associations=(e=>{let t=new Map;for(let[e,n]of r.associations)(e instanceof ii||e instanceof ln)&&t.set(e,n);return e.traverse(e=>{let n=r.associations.get(e);n!=null&&t.set(e,n)}),t})(i),i})}_createAnimationTracks(e,t,n,r,i){let a=[],o=e.name?e.name:e.uuid,s=[],c;function l(e){e.morphTargetInfluences&&s.push(e.name?e.name:e.uuid)}switch(Z[i.path]===Z.weights?(l(e),e.isGroup&&e.children.forEach(l)):s.push(o),Z[i.path]){case Z.weights:c=ee;break;case Z.rotation:c=ue;break;case Z.translation:case Z.scale:c=ei;break;default:c=n.itemSize===1?ee:ei}let u=r.interpolation===void 0?cr:om[r.interpolation],d=this._getArrayFromAccessor(n);for(let e=0,n=s.length;e<n;e++){let n=new c(s[e]+`.`+Z[i.path],t.array,d,u);r.interpolation===`CUBICSPLINE`&&this._createCubicSplineTrackInterpolant(n),a.push(n)}return a}_getArrayFromAccessor(e){let t=e.array;if(e.normalized){let e=th(t.constructor),n=new Float32Array(t.length);for(let r=0,i=t.length;r<i;r++)n[r]=t[r]*e;t=n}return t}_createCubicSplineTrackInterpolant(e){e.createInterpolant=function(e){return new(this instanceof ue?tm:dp)(this.times,this.values,this.getValueSize()/3,e)},e.createInterpolant.isInterpolantFactoryMethodGLTFCubicSpline=!0}};function ah(e,t,n){let r=t.attributes,i=new ti;if(r.POSITION!==void 0){let e=n.json.accessors[r.POSITION],t=e.min,a=e.max;if(t!==void 0&&a!==void 0){if(i.set(new F(t[0],t[1],t[2]),new F(a[0],a[1],a[2])),e.normalized){let t=th(X[e.componentType]);i.min.multiplyScalar(t),i.max.multiplyScalar(t)}}else{console.warn(`THREE.GLTFLoader: Missing min/max properties for accessor POSITION.`);return}}else return;let a=t.targets;if(a!==void 0){let e=new F,t=new F;for(let r=0,i=a.length;r<i;r++){let i=a[r];if(i.POSITION!==void 0){let r=n.json.accessors[i.POSITION],a=r.min,o=r.max;if(a!==void 0&&o!==void 0){if(t.setX(Math.max(Math.abs(a[0]),Math.abs(o[0]))),t.setY(Math.max(Math.abs(a[1]),Math.abs(o[1]))),t.setZ(Math.max(Math.abs(a[2]),Math.abs(o[2]))),r.normalized){let e=th(X[r.componentType]);t.multiplyScalar(e)}e.max(t)}else console.warn(`THREE.GLTFLoader: Missing min/max properties for accessor POSITION.`)}}i.expandByVector(e)}e.boundingBox=i;let o=new rr;i.getCenter(o.center),o.radius=i.min.distanceTo(i.max)/2,e.boundingSphere=o}function oh(e,t,n){let r=t.attributes,i=[];function a(t,r){return n.getDependency(`accessor`,t).then(function(t){e.setAttribute(r,t)})}for(let t in r){let n=am[t]||t.toLowerCase();n in e.attributes||i.push(a(r[t],n))}if(t.indices!==void 0&&!e.index){let r=n.getDependency(`accessor`,t.indices).then(function(t){e.setIndex(t)});i.push(r)}return C.workingColorSpace!==`srgb-linear`&&`COLOR_0`in r&&console.warn(`THREE.GLTFLoader: Converting vertex colors from "srgb-linear" to "${C.workingColorSpace}" not supported.`),$(e,t),ah(e,t,n),Promise.all(i).then(function(){return t.targets===void 0?e:lm(e,t.targets,n)})}function sh(e,t,n,r,i){let a=n[0],o=a.length/3,s=new Map,c=new Uint32Array(o);for(let e=0;e<o;e++){let t=`${a[e*3]} ${a[e*3+1]} ${a[e*3+2]}`;s.has(t)||s.set(t,e),c[e]=s.get(t)}let l=Array.from({length:o},()=>new Set);for(let e=0;e<t.length;e+=3)for(let n=0;n<3;n++){let r=c[t[e+n]],i=c[t[e+(n+1)%3]];r!==i&&(l[r].add(i),l[i].add(r))}for(let t=0;t<o;t++){let o=t*3,s=c[t]*3;if(s!==o){for(let e of[...r,...i])e.copyWithin(o,s,s+3);continue}let[u,d,f]=[e[o],e[o+1],e[o+2]],p=Math.abs(d)<.9?[f,0,-u]:[0,-f,d],m=Math.hypot(...p);p=p.map(e=>e/m);let h=[d*p[2]-f*p[1],f*p[0]-u*p[2],u*p[1]-d*p[0]],[g,_,v]=[0,0,0],y=[...l[t]].map(e=>{let t=[0,1,2].map(t=>a[e*3+t]-a[o+t]),n=t[0]*p[0]+t[1]*p[1]+t[2]*p[2],r=t[0]*h[0]+t[1]*h[1]+t[2]*h[2],i=1/(t[0]**2+t[1]**2+t[2]**2);return g+=i*n*n,_+=i*n*r,v+=i*r*r,{j:e*3,x:n,y:r,w:i}}),b=g*v-_*_;if(b<1e-6)r[0].set(p,o),i[0].set(h,o);else for(let{j:e,x:t,y:a,w:s}of y){let c=s*(v*t-_*a)/b,l=s*(g*a-_*t)/b;n.forEach((t,n)=>{for(let a=0;a<3;a++){let s=t[e+a]-t[o+a];r[n][o+a]+=c*s,i[n][o+a]+=l*s}})}}}var ch=`
#include <morphtarget_pars_vertex>
attribute float aPart;
uniform mat4 uPart[5];
`,lh=`
#ifdef VOYAGER_AIR
uniform float uReflect;
uniform float uPlane;
#else
const float uReflect = 0.0;
const float uPlane = 0.0;
#endif
${ch}
attribute vec3 color;
attribute vec4 aShell;    // nearness to the lip, then how open to the light it lies on water, in flight and at rest
attribute vec2 aUv;
uniform vec3 uForm;
varying float vPart;
centroid varying float vLip;
varying float vOpen;
centroid varying vec3 vLocal;      // in the part's own space
centroid varying vec3 vBody;       // in the body's, where the slit shines
centroid varying vec3 vBodyN;
centroid varying vec3 vP;          // in the world, the right way up even in a mirror
centroid varying vec3 vN;
centroid varying vec3 vSeen;       // where it is drawn, which a mirror turns over
centroid varying vec2 vVoyUv;
void main() {
  // The two tangents mix as the places do, and the normal is square to both (tangents.ts).
  vec3 acrossIt = normal;
  vec3 alongIt = color;
  #ifdef USE_MORPHTARGETS
  for (int i = 0; i < MORPHTARGETS_COUNT; i++) {
    acrossIt += getMorph(gl_VertexID, i, 1).xyz * morphTargetInfluences[i];
    alongIt += getMorph(gl_VertexID, i, 2).xyz * morphTargetInfluences[i];
  }
  #endif
  vec3 transformed = position;
  #include <morphtarget_vertex>
  mat4 part = uPart[int(aPart + 0.5)];
  vLocal = transformed;
  vec4 body = part * vec4(transformed, 1.0);
  vBody = body.xyz;
  vBodyN = mat3(part) * normalize(cross(acrossIt, alongIt));
  vec4 w = modelMatrix * body;
  vSeen = vP = w.xyz;
  vN = normalize(mat3(modelMatrix) * vBodyN);
  if (uReflect > 0.5) { vP.y = 2.0 * uPlane - vP.y; vN.y = -vN.y; }
  vPart = aPart;
  vLip = aShell.x;
  vOpen = dot(aShell.yzw, uForm);
  vVoyUv = vec2(aUv.x, 1.0 - aUv.y);  // glTF stores v flipped from Blender
  gl_Position = projectionMatrix * viewMatrix * w;
}
`,uh=`
${ch}
varying float vToward;
void main() {
  vec3 transformed = position;
  #include <morphtarget_vertex>
  gl_Position = projectionMatrix * modelViewMatrix * uPart[int(aPart + 0.5)] * vec4(transformed, 1.0);
  vToward = ${(2*H).toFixed(1)} + (modelViewMatrix * uPart[int(aPart + 0.5)] * vec4(transformed, 1.0)).z;
}
`,dh=`varying float vToward; void main() { gl_FragColor = vec4(vToward, 0.0, 0.0, 1.0); }`,eg=`
uniform samplerCube uWorld;    // the world round it
uniform sampler2D uShade;      // its own shadow
uniform mat4 uShadeMatrix;
uniform vec3 uShadeAt;
uniform float uHistory;
uniform vec3 uSlitDir;
uniform vec3 uSlitAxis;
uniform vec2 uSlitSize;
uniform float uSlitLight;
uniform vec3 uSlitColor;
uniform vec3 uSlitFrom;        // in the body's space: the slit, and the way it faces
uniform vec3 uSlitWay;
uniform float uSlitLamp;
uniform vec3 uCamCore;
varying float vPart;
centroid varying float vLip;
varying float vOpen;
centroid varying vec3 vLocal;
centroid varying vec3 vBody;
centroid varying vec3 vBodyN;
centroid varying vec3 vP;
centroid varying vec3 vN;
centroid varying vec3 vSeen;
centroid varying vec2 vVoyUv;

// each part's band of the uv atlas, and metres per unit of (u, band)
const vec2 VOY_BAND[5] = vec2[5](vec2(0.94, 1.0), vec2(0.0, 0.34), vec2(0.34, 0.64), vec2(0.64, 0.80), vec2(0.80, 0.94));
const vec2 VOY_SCALE[5] = vec2[5](vec2(3.77, 1.885), vec2(6.6, 4.6), vec2(6.0, 3.1), vec2(4.5, 1.9), vec2(4.6, 1.6));

float voyHash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float voyNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(voyHash(i), voyHash(i + vec2(1, 0)), u.x), mix(voyHash(i + vec2(0, 1)), voyHash(i + vec2(1, 1)), u.x), u.y);
}
float voyFbm(vec2 p) {
  float a = 0.5;
  float s = 0.0;
  for (int i = 0; i < 4; i++) {
    s += a * voyNoise(p);
    p = p * 2.03 + 17.1;
    a *= 0.5;
  }
  return s;
}
// world i (1 to 6) leaves its mark over its sixth of the journey
float voyWorld(float i) { return smoothstep((i - 1.0) / 6.0, i / 6.0, uHistory); }

float voyCapsule(vec2 q, float halfWidth, float halfLength) {
  return length(vec2(q.x, max(abs(q.y) - (halfLength - halfWidth), 0.0))) - halfWidth;
}
/** A line of half width w at distance d, never thinner than the pixel but fainter as it should be. */
float voyLine(float d, float w, float px) {
  float r = max(w, px * 0.6);
  return (1.0 - smoothstep(r - px * 0.5, r + px * 0.5, d)) * min(w / r * 1.4, 1.0);
}

/** Where a crack that starts at x = 0 on a lip has wandered to, s metres in from it. */
float voyWander(float s, float seed) {
  return (voyFbm(vec2(s * 3.1, seed)) - 0.5) * 0.5 + (voyNoise(vec2(s * 21.0, seed + 3.0)) - 0.5) * 0.05;
}
/** A crack w metres wide where it starts at a lip, closing to nothing at reach, with one branch. */
float voyCrack(float x, float s, float slant, float reach, float w, float seed, float px) {
  float main = voyLine(abs(x - slant * s - voyWander(s, seed)) * 0.87, w * (1.0 - s / reach), px) * (1.0 - smoothstep(reach * 0.85, reach, s));
  float t = s - reach * 0.38;
  float fork = voyLine(abs(x - slant * s - voyWander(reach * 0.38, seed) + t * 1.3 - voyWander(t, seed + 9.0) + voyWander(0.0, seed + 9.0)) * 0.6, w * 0.45, px) * step(0.0, t) * (1.0 - smoothstep(reach * 0.2, reach * 0.34, t));
  return max(main, fork);
}
/** A mark someone in the fourth world stencilled on it: a broken ring and three strokes, r metres in radius. */
float voyGlyph(vec2 p, float r, float px) {
  float a = atan(p.y, p.x);
  float d = abs(length(p) - r) + (1.0 - step(0.09, abs(fract(a * 0.6366 + 0.3) - 0.5))) * r;
  d = min(d, length(vec2(p.x, max(abs(abs(p.y) - r * 0.68) - r * 0.44, 0.0))));
  d = min(d, length(vec2(max(abs(p.x) - r * 0.5, 0.0), p.y + r * 0.4)));
  return 1.0 - smoothstep(r * 0.09 - px, r * 0.09 + px, d);
}

/** Pits: in each cell of a grid one small chipped hole or none. x how deep in one, y its bright downwind rim. */
vec2 voyPits(vec2 p, float cell, float share, float px) {
  vec2 c = floor(p / cell);
  if (voyHash(c + 3.7) > share) return vec2(0.0);
  vec2 o = 0.3 + 0.4 * vec2(voyHash(c + 9.1), voyHash(c + 21.3));
  float r = cell * mix(0.05, 0.2, pow(voyHash(c + 31.7), 3.0));
  vec2 d = p - (c + o) * cell;
  float a = atan(d.y, d.x) + 6.28 * voyHash(c + 5.0);
  float l = length(d) * (1.0 + 0.22 * sin(a * 3.0) + 0.14 * sin(a * 5.0 + 1.0));
  float seen = min(r * r / (px * px) * 2.0, 1.0);
  return vec2(1.0 - smoothstep(r - px, r + px, l), (1.0 - smoothstep(r * 0.25, r * 0.5 + px, abs(l - r * 1.2))) * smoothstep(-0.2, 0.9, dot(d / max(l, 1e-5), vec2(0.8, 0.6)))) * seen;
}

/** Light from the world on a face turned to n, as the mean radiance it sees. */
vec3 voySkyOn(vec3 n) {
  vec3 a = normalize(cross(n, abs(n.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
  vec3 b = cross(n, a);
  vec3 s = textureLod(uWorld, n, 4.6).rgb * 0.36;
  s += (textureLod(uWorld, n + a, 4.6).rgb + textureLod(uWorld, n - a, 4.6).rgb + textureLod(uWorld, n + b, 4.6).rgb + textureLod(uWorld, n - b, 4.6).rgb) * 0.16;
  return s;
}

/** The sun past its own plates, softened as far as the sun is wide. */
float voyOwnShade(vec3 p, vec3 n) {
  vec3 q = (uShadeMatrix * vec4(p + n * 0.05, 1.0)).xyz;
  vec2 uv = q.xy * 0.5 + 0.5;
  float toward = ${H.toFixed(1)} + dot(p + n * 0.05 - uShadeAt, uSunDir) + 0.06;
  float s = 0.0;
  for (int i = 0; i < 9; i++) {
    vec2 o = (vec2(float(i % 3), float(i / 3)) - 1.0) * 0.0032;
    s += step(texture(uShade, uv + o).r, toward);
  }
  return s / 9.0;
}
`,tg=`
#ifdef VOYAGER_AIR
${D}
uniform float uReflect;
uniform float uPlane;
#else

uniform vec3 uSunDir;
uniform vec3 uSunCol;
const float uReflect = 0.0;
const float uPlane = 0.0;
float shadowVis(vec3 p) { return 1.0; }
vec3 hazeTo(vec3 col, vec3 from, vec3 to) { return col; }

#endif
${eg}
void main() {
  if (uReflect > 0.5 && vP.y < uPlane) discard;

  int vp = int(vPart + 0.5);
  vec2 band = VOY_BAND[vp];
  vec2 size = VOY_SCALE[vp];
  float vv = (vVoyUv.y - band.x) / (band.y - band.x);
  float uu = vVoyUv.x;
  float outer = vp == 0 ? 1.0 : step(vv, 0.5);
  float across = vp == 0 ? 0.5 : (vv < 0.5 ? vv * 2.0 : 2.0 - vv * 2.0);
  vec2 metric = vec2(uu * size.x, vv * size.y);
  float lip = vLip;
  float s = across * size.y * 0.5;      // metres across the plate from one lip, and to the other
  float s1 = (1.0 - across) * size.y * 0.5;
  // A piece is gone from the long blade's rim, and a smaller one from the crescent's: the sky shows through.
  if (vp == 1 || vp == 2) {
    vec2 q = vp == 2 ? vec2(metric.x - 4.75, s1) : vec2(metric.x - 5.35, s);
    float r = vp == 2 ? 0.21 : 0.12;
    float a = atan(q.y, q.x);
    if (length(q * vec2(0.62, 1.0)) < r * (1.0 + 0.2 * sin(a * 3.0 + 1.0) + 0.13 * sin(a * 7.0))) discard;
  }
  float isMetal = vp == 4 ? 1.0 : 0.0;
  float isPlate = vp == 0 ? 0.0 : 1.0;
  float px = max(length(fwidth(metric)) * 0.7, 1e-5);
  vec3 base = mix(vec3(0.86, 0.845, 0.81), vec3(0.075, 0.078, 0.088), isMetal);
  float rough = mix(0.34, 0.30, isMetal);
  float glaze = 1.0 - isMetal;
  float crack = 0.0;
  vec3 n0 = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);

  // Worn edges: where the air and the water meet a plate first, the glaze is gone and the biscuit under it shows.
  // The edge wanders, and it is widest toward the tip, which moves fastest.
  float edge = vp == 1 ? 1.0 - across : vp == 2 ? across : min(across, 1.0 - across) * 1.6;
  float edgeM = edge * size.y * 0.5;
  float wander = voyFbm(vec2(metric.x * 2.6, float(vp) * 7.0));
  float wearWide = (0.035 + 0.26 * smoothstep(0.3, 0.75, wander) * smoothstep(0.1, 0.8, uu)) * isPlate;
  float wear = 1.0 - smoothstep(wearWide * 0.6, wearWide + 0.02, edgeM + (voyNoise(metric * 30.0) - 0.5) * 0.05);
  float rubbed = (1.0 - smoothstep(wearWide, wearWide * 2.5 + 0.12, edgeM)) * isPlate;

  // The scorch, on the port petal's back: one long burn, dark at its heart, ringed where the heat turned the glaze.
  float burn = 0.0;
  if (vp == 1) {
    vec2 q = (metric - vec2(0.60, 0.20) * size) * vec2(0.62, 1.0);
    q.y += 0.12 * sin(metric.x * 1.7);
    float r = length(q) + (voyFbm(metric * vec2(2.2, 5.0)) - 0.5) * 0.42;
    burn = (1.0 - smoothstep(0.02, 0.75, r)) * outer;
  }

#ifndef VOYAGER_FAR
  float drift = voyFbm(metric * 1.3) - 0.5;
  base *= 1.0 + drift * 0.07 * glaze;
  rough += drift * 0.08;
  // Dust and old water have dulled it in runs toward the root.
  float runs = smoothstep(0.5, 0.8, voyFbm(vec2(metric.x * 0.9, metric.y * 7.0)));
  base *= mix(vec3(1.0), vec3(0.86, 0.84, 0.80), runs * 0.6 * glaze * isPlate);
  float dents = voyFbm(metric * 9.0) - 0.5;
  base *= 1.0 + isMetal * dents * 0.9;
  rough += isMetal * dents * 0.35;

  // Pits, thickest toward the edges that lead.
  float hail = isPlate * glaze * (0.06 + 0.94 * rubbed * rubbed) + (1.0 - isPlate) * 0.05;
  vec2 pits = voyPits(metric, 0.045, hail * 0.8, px) + voyPits(metric + 5.3, 0.16, hail * 0.4, px);

  if (vp == 1) {
    // The long crack: in from the trailing lip, across the scorch, and the three staples that hold it.
    float x = metric.x - 0.47 * size.x;
    crack = voyCrack(x, s, 0.55, 1.6, 0.007, 2.0, px);
    float staple = 0.0;
    for (int i = 0; i < 3; i++) {
      float si = 0.34 + 0.36 * float(i);
      vec2 q = vec2(x - 0.55 * si - voyWander(si, 2.0), vv < 0.5 ? s - si : si - s);
      q = vec2(q.x * 0.88 - q.y * 0.47 * (vv < 0.5 ? 1.0 : -1.0), q.y + q.x * 0.47 * (vv < 0.5 ? 1.0 : -1.0));
      float bar = max(abs(q.x) - 0.13, abs(q.y) - 0.017);
      float foot = length(vec2(abs(q.x) - 0.13, q.y)) - 0.034;
      staple = max(staple, 1.0 - smoothstep(-px, px, min(bar, foot)));
    }
    crack *= 1.0 - staple;
    base = mix(base, vec3(0.05, 0.05, 0.055), staple);
    rough = mix(rough, 0.38, staple);
    glaze *= 1.0 - staple;
  } else if (vp == 2) {
    crack = max(voyCrack(metric.x - 4.62, s1, -0.9, 1.25, 0.006, 11.0, px), voyCrack(metric.x - 1.9, s, 0.7, 0.8, 0.004, 5.0, px));
  } else if (vp == 0) {
    crack = voyCrack(metric.x - 0.55, metric.y - 0.95, 0.4, 0.75, 0.004, 7.0, px) * step(0.95, metric.y);
  } else if (vp == 4) {
    // Holes for bolts it no longer has, and a rib rolled in it by whoever made it for something else.
    float along = metric.x / 0.42;
    vec2 q = vec2((fract(along) - 0.5) * 0.42, (across - 0.5) * size.y * 0.5 - 0.10);
    float hole = 1.0 - smoothstep(0.026 - px, 0.026 + px, length(q));
    float ring = 1.0 - smoothstep(0.010, 0.012 + px, abs(length(q) - 0.036));
    base = mix(base, vec3(0.30, 0.20, 0.13), ring * 0.8);
    base = mix(base, vec3(0.004), hole);
    float bead = abs((across - 0.5) * size.y * 0.5 + 0.12);
    base *= 1.0 + 1.2 * voyLine(abs(bead - 0.02), 0.006, px) - 0.6 * voyLine(bead, 0.012, px);
  }
  crack = clamp(crack, 0.0, 1.0);
#else
  vec2 pits = vec2(0.0);
#endif

  // Burnt glaze: straw, then rose, then blue, then soot where it was hottest.
  vec3 heat = mix(vec3(1.0), vec3(1.0, 0.86, 0.60), smoothstep(0.02, 0.22, burn));
  heat = mix(heat, vec3(0.78, 0.52, 0.46), smoothstep(0.16, 0.36, burn));
  heat = mix(heat, vec3(0.36, 0.40, 0.52), smoothstep(0.32, 0.52, burn));
  heat = mix(heat, vec3(0.075, 0.062, 0.058), smoothstep(0.46, 0.78, burn));
  base *= mix(vec3(1.0), heat, glaze);
  rough = mix(rough, 0.6, smoothstep(0.45, 0.8, burn));

  vec3 biscuit = mix(vec3(0.33, 0.245, 0.175), vec3(0.60, 0.40, 0.24), isMetal) * (0.75 + 0.5 * voyNoise(metric * 14.0));
  base = mix(base, biscuit, wear * mix(0.8, 0.9, isMetal));
  rough = mix(rough, mix(0.72, 0.28, isMetal), wear);
  glaze *= 1.0 - 0.85 * wear;
  base = mix(base, vec3(0.24, 0.19, 0.145), pits.x * 0.8);
  rough = mix(rough, 0.8, pits.x);
  if (!gl_FrontFacing) { base = biscuit * 0.7; rough = 0.8; glaze = 0.0; }  // the broken edge, seen from inside
  base = mix(base, base * 0.13, crack);
  glaze *= 1.0 - max(crack, pits.x);

  // the marks of each world
  float h1 = voyWorld(1.0), h2 = voyWorld(2.0), h3 = voyWorld(3.0), h4 = voyWorld(4.0), h5 = voyWorld(5.0), h6 = voyWorld(6.0);
  float glassDust = 0.0;
#ifndef VOYAGER_FAR
  if (uHistory > 0.0) {
    float n1 = voyFbm(metric * 3.0);
    float n2 = voyFbm(metric * 11.0 + 7.0);
    glassDust = h1 * clamp(smoothstep(0.5, 1.0, lip) + crack * 2.0, 0.0, 1.0) * step(0.83, voyNoise(metric * 140.0)) * isPlate;
    float stain = h2 * smoothstep(0.05, 0.45, 0.5 - across) * smoothstep(0.35, 0.75, voyFbm(vec2(metric.x * 4.0, metric.y * 0.7))) * isPlate;
    float dust = h3 * (1.0 - outer) * smoothstep(0.42, 0.78, n1) * (1.0 - isMetal);
    float rust = h4 * clamp(crack * 2.5 + isMetal * smoothstep(0.3, 1.0, lip) * n2 * 1.5 + smoothstep(0.66, 0.82, n2) * 0.3 * (1.0 - outer), 0.0, 1.0);
    float salt = h5 * smoothstep(0.0, 0.32, 0.32 - across + 0.06 * n1) * smoothstep(0.32, 0.6, n2) * isPlate;
    float soot = h6 * clamp(rubbed * 1.2 + lip * 0.25, 0.0, 1.0) * smoothstep(0.3, 0.7, n1);
    float glyph = vp == 2 ? h4 * voyGlyph(metric - vec2(0.56, 0.20) * size, 0.2, px) : 0.0;
    base = mix(base, vec3(0.018, 0.036, 0.024), stain * 0.75);
    base = mix(base, vec3(0.86, 0.85, 0.82), dust * 0.6);
    base = mix(base, vec3(0.28, 0.10, 0.035), rust * 0.7);
    base = mix(base, vec3(0.40, 0.11, 0.06), glyph * 0.8);
    base = mix(base, vec3(0.93, 0.93, 0.90), salt * 0.8);
    base = mix(base, vec3(0.014, 0.013, 0.012), soot * 0.7);
    rough = mix(rough, 0.86, clamp(dust + rust + glyph + salt + soot, 0.0, 1.0));
    rough = mix(rough, 0.06, glassDust);
  }
#else
  base = mix(base, vec3(0.42, 0.38, 0.33), uHistory * 0.25 * isPlate);
#endif

  // the slit: dark glass flush with the sphere, a recess behind it, a filament at the back of the recess
  vec3 slitGlow = vec3(0.0);
  float glass = 0.0;
  if (vp == 0) {
    vec3 C = uSlitDir;
    vec3 E2 = uSlitAxis;
    vec3 E1 = cross(E2, C);
    float facing = step(0.0, dot(vLocal, C));
    vec2 q = vec2(dot(vLocal, E1), dot(vLocal, E2));
    float hw = uSlitSize.x;
    float hl = uSlitSize.y;
    float sd = voyCapsule(q, hw, hl);
    float aa = max(fwidth(sd), 1e-5);
    glass = (1.0 - smoothstep(-aa, aa, sd)) * facing;
    float cut = (1.0 - smoothstep(0.0, 0.004 + aa, abs(sd - 0.004))) * facing;
    base = mix(base, base * 0.25, cut * 0.8);
  #ifndef VOYAGER_FAR
    vec3 rd = normalize(vLocal - uCamCore);
    float depth = 0.026;
    float t = (0.6 - depth - dot(vLocal, C)) / min(dot(rd, C), -0.05);
    vec3 H = vLocal + rd * t;
    vec2 fq = vec2(dot(H, E1), dot(H, E2));
    // the walls of the recess hide its back where the ray would pass outside the opening
    float wall = smoothstep(-0.002, 0.004, voyCapsule(fq, hw, hl));
    float fsd = voyCapsule(fq, hw * 0.4, hl * 0.76);
    float filament = 1.0 - smoothstep(-0.001, 0.0015, fsd);
    float halo = exp(-max(fsd, 0.0) / 0.012);
    slitGlow = uSlitColor * uSlitLight * (filament * 16.0 * (1.0 - wall) + halo * mix(1.5, 0.6, wall)) * glass;
  #else
    slitGlow = uSlitColor * uSlitLight * (9.0 * (1.0 - smoothstep(-aa, aa, voyCapsule(q, hw * 0.45, hl * 0.75))) + 1.2) * glass;
  #endif
    // light spilt on the ceramic round the opening
    slitGlow += uSlitColor * uSlitLight * (0.4 * exp(-max(sd, 0.0) / 0.035) + 0.09 * exp(-max(sd, 0.0) / 0.2)) * facing * (1.0 - glass) * base;
    // and light that comes through the thin ball itself from the lamp inside, so that it is never a black ball
    slitGlow += uSlitColor * uSlitLight * 0.17 * (0.3 + 0.7 * exp(-max(sd, 0.0) / 0.5)) * (1.0 - glass) * (1.0 - crack) * base;
    base = mix(base, vec3(0.005, 0.006, 0.007), glass);
    rough = mix(rough, 0.04, glass);
  }


  vec3 E = uReflect > 0.5 ? vec3(cameraPosition.x, 2.0 * uPlane - cameraPosition.y, cameraPosition.z) : cameraPosition;
  vec3 v = normalize(E - vP);
  vec3 n = n0;
  float ndv = clamp(dot(n, v), 0.0, 1.0);
  float open = clamp(vOpen, 0.0, 1.0);

  // Where its own plates hide the world it sees them instead, and they are nearly as pale as it is.
  vec3 lit = voySkyOn(n) * open / (1.0 - base * (1.0 - open) * 0.82);
  lit = max(mix(vec3(dot(lit, vec3(0.2126, 0.7152, 0.0722))), lit, 1.18), 0.0);  // pearl keeps the colour of what it stands in
  float sunOn = max(dot(n, uSunDir), 0.0);
  float vis = sunOn > 0.0 || dot(n, uSunDir) > -0.5 ? shadowVis(vP + uSunDir * 3.0) * voyOwnShade(vP, n) : 0.0;
  vec3 sun = uSunCol * vis;
  lit += sun * sunOn / 3.14159;

  // The slit's own light on the insides of the petals and the keels: the way it faces most, a little to every side.
  vec3 l = uSlitFrom - vBody;
  float d2 = dot(l, l);
  l /= sqrt(d2);
  float beam = pow(max(0.5 + 0.5 * dot(-l, uSlitWay), 0.0), 1.6) * isPlate;
  vec3 own = uSlitColor * uSlitLamp * beam * max(dot(normalize(vBodyN), l), 0.0) / (d2 + 0.05);
  lit += own;

  // The ceramic is thin as a cup: light on its far face comes through it warm, most at the lips.
  float thin = glaze * isPlate * (0.30 + 0.70 * lip) * (1.0 - 0.8 * smoothstep(0.4, 0.8, burn)) * (1.0 - 0.9 * crack);
  vec3 through = voySkyOn(-n) * 0.34 + uSunCol * shadowVis(vP + uSunDir * 3.0) * max(-dot(n, uSunDir), 0.0) * 1.3;
  through += uSlitColor * uSlitLamp * beam * 0.10 / (d2 + 0.2);
  vec3 col = base * lit * (1.0 - isMetal * 0.75) + base * through * vec3(1.0, 0.91, 0.80) * thin;

  // The body's own satin, and over it a clear glaze that mirrors sharper. Both are dimmed where plates close them in.
  vec3 r = reflect(-v, n);
  float shut = clamp(pow(ndv + open, exp2(-12.0 * rough - 1.0)) - 1.0 + open, 0.0, 1.0);
  float grazing = pow(1.0 - ndv, 5.0);
  vec3 f0 = mix(vec3(0.045), base * 6.0, isMetal);
  vec3 F = f0 + (max(vec3(1.0 - rough), f0) - f0) * grazing;
  // a breath of pearl: the glaze is a few wavelengths thick, and its colour turns with the angle it is seen at
  vec3 pearl = 1.0 + 0.16 * glaze * cos(6.2832 * (ndv * 1.15 + vec3(0.02, 0.36, 0.68)));
  col += textureLod(uWorld, r, 1.5 + rough * 5.0).rgb * F * shut * pearl;
  float coat = (0.045 + 0.62 * grazing) * glaze;
  col += textureLod(uWorld, r, 0.9).rgb * coat * shut * pearl;
  col += grazing * open * (0.31 * lit + 0.24 * sun * (0.3 + 0.7 * lip) + 0.12 * uSlitColor * uSlitLamp);
  col += base * base * lit * 0.10 * (1.0 - open);
  vec3 h = normalize(v + uSunDir);
  float nh = max(dot(n, h), 0.0);
  float m = rough * rough, m2 = m * m, dn = nh * nh * (m2 - 1.0) + 1.0;
  float mc = 0.0025, dc = nh * nh * (mc - 1.0) + 1.0;
  col += sun * step(0.0, dot(n, uSunDir)) * (F * m2 / (dn * dn) * 0.08 + coat * mc / (dc * dc) * 0.05);
  col += vec3(0.9, 0.95, 1.0) * glassDust * 0.15 + slitGlow + pits.y * lit * 0.25;

  gl_FragColor = vec4(hazeTo(col, cameraPosition, vSeen), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`,ng=new L(1,.8,.56),rg=new L(1,.42,.16),ig=1.5,ag=24,og=.95,sg=.62,cg=class e{pivots;shared;object=new A;near;far;lamp={at:new F,way:new F(0,0,1),light:new L};uniforms;weights=[0,0,0,0,0];coreMatrix=new E;toCore=new E;sees;shade;savedDetail=null;constructor(e,t,n,r){this.pivots=n,this.shared=r;let i={value:lr.map(()=>new E)};this.shade=new o(e,new N({uniforms:{uPart:i},vertexShader:uh,fragmentShader:dh})),this.sees=new ro(this.shade),this.uniforms={uPart:i,uForm:{value:new F(1,0,0)},uWorld:{value:this.sees.picture},uShade:{value:this.sees.shadow},uShadeMatrix:{value:this.sees.shadeMatrix},uShadeAt:{value:new F},uHistory:{value:0},uSlitDir:{value:new F(0,0,1)},uSlitAxis:{value:new F(0,1,0)},uSlitSize:{value:new F(.036,.116)},uSlitLight:{value:1},uSlitColor:{value:ng.clone()},uSlitFrom:{value:new F},uSlitWay:{value:new F},uSlitLamp:{value:0},uCamCore:{value:new F},uSunDir:r?.uSunDir??{value:new F(0,1,0)},uSunCol:r?.uSunCol??{value:new L(0,0,0)}};let a=e=>new N({defines:{...e&&{VOYAGER_FAR:1},...r&&{VOYAGER_AIR:1}},uniforms:{...r,...this.uniforms},vertexShader:lh,fragmentShader:tg,side:2});this.near=new o(e,a(!1)),this.far=new o(t,a(!0)),ts(this.near,this.far.material);for(let e of[this.near,this.far,this.shade])e.morphTargetInfluences=this.weights,e.frustumCulled=!1;for(let e of[this.near,this.far])e.onBeforeRender=(t,n,r)=>{this.toCore.multiplyMatrices(e.matrixWorld,this.coreMatrix).invert(),this.uniforms.uCamCore.value.setFromMatrixPosition(r.matrixWorld).applyMatrix4(this.toCore)},this.object.add(e);this.far.visible=!1}static async load(t=null,n=`/cyberworlds/models/voyager.glb`){let r=await new sd().setMeshoptDecoder(td).loadAsync(n),i=r.scene.getObjectByName(`voyager`);if(!i)throw Error(`The Voyager model has no root named "voyager".`);let a=JSON.parse(String(i.userData.voyager));r.scene.updateMatrixWorld(!0);let s=e=>{let t=r.scene.getObjectByName(e),n=t instanceof o?t:t?.children.find(e=>e instanceof o);if(!n)throw Error(`The Voyager model has no mesh named "${e}".`);return n},c=n_(lr.map(e=>s(e))),l=n_(lr.map(e=>s(`far_${e}`)));return new e(c,l,a.pivots,t)}set detail(e){this.near.visible=e===`near`,this.far.visible=e===`far`}get detail(){return this.near.visible?`near`:`far`}mirrored(e){e?(this.savedDetail===null&&(this.savedDetail=this.detail),this.detail=`far`):this.savedDetail!==null&&(this.detail=this.savedDetail,this.savedDetail=null)}setSun(e,t){this.uniforms.uSunDir.value.copy(e).normalize(),this.uniforms.uSunCol.value.copy(t)}light(e,t,n=1){let{object:r,shade:i,uniforms:a,lamp:o}=this;if(r.updateWorldMatrix(!0,!0),i.matrixWorld.copy(r.matrixWorld),a.uShadeAt.value.setFromMatrixPosition(r.matrixWorld),o.at.copy(a.uSlitFrom.value).applyMatrix4(r.matrixWorld),o.way.copy(a.uSlitWay.value).transformDirection(r.matrixWorld),o.light.copy(a.uSlitColor.value).multiplyScalar(a.uSlitLamp.value),this.shared){let{uLampAt:e,uLampWay:t,uLampCol:n,uBody:r}=this.shared;e.value.copy(o.at),t.value.copy(o.way),n.value.copy(o.light).multiplyScalar(ag),r.value.set(a.uShadeAt.value.x,a.uShadeAt.value.y-.5,a.uShadeAt.value.z,og)}r.visible=!1,this.sees.draw(e,t,a.uShadeAt.value,a.uSunDir.value,n,this.shared),r.visible=!0}apply(e){let t=this.uniforms;nt(e.form,this.weights),t.uForm.value.set(...tr(e.form)),t_(e_,[0,0,0],e.lean),lr.forEach((n,r)=>t_(t.uPart.value[r],n===`core`?[0,0,0]:this.pivot(n,e),e.offsets[n]).premultiply(e_)),this.coreMatrix.copy(t.uPart.value[0]);let n=Math.min(1,Math.max(0,e.history)),{slit:r}=e,i=sn(r);t.uSlitDir.value.set(...i),t.uSlitAxis.value.set(...st(r)),t.uSlitSize.value.set(Math.max(r.width,.002)/2,Math.max(r.length,r.width)/2,0),t.uSlitLight.value=Math.max(0,r.light)*(1-.65*n),t.uSlitColor.value.copy(ng).lerp(rg,n),t.uHistory.value=n,t.uSlitWay.value.set(...i).transformDirection(this.coreMatrix),t.uSlitFrom.value.set(...i).multiplyScalar(sg).applyMatrix4(this.coreMatrix),t.uSlitLamp.value=ig*t.uSlitLight.value*Math.min(r.width*r.length/.016704,2)}applyShell(e,t=0){this.apply(tn(e,t))}pivot(e,t){let n=this.pivots[e];return or(t.form,{water:n.water,flight:n.flight,rest:n.rest,water_flight:n.water_flight,flight_rest:n.flight_rest,rest_water:n.rest_water})}},lg=new g(0,0,0,`YXZ`),ug=new ce,dg=new E,e_=new E;function t_(e,t,n){return n?(lg.set(n.pitch??0,n.yaw??0,n.roll??0),ug.setFromEuler(lg),e.makeRotationFromQuaternion(ug),e.setPosition(t[0]+(n.x??0),t[1]+(n.y??0),t[2]+(n.z??0)),e.multiply(dg.makeTranslation(-t[0],-t[1],-t[2]))):e.identity()}function n_(e){let t=e.reduce((e,t)=>e+t.geometry.attributes.position.count,0),n=new Float32Array(t*3),r=new Float32Array(t*2),i=new Float32Array(t*4),a=new Float32Array(t),o=dn.map(()=>new Float32Array(t*3)),s=[n,...o].map(()=>new Float32Array(t*3)),c=s.map(()=>new Float32Array(t*3)),u=[],d=new F,f=0;e.forEach((e,t)=>{let l=e.geometry,p=e.matrixWorld,m=new ni().setFromMatrix4(p),h=new ni().getNormalMatrix(p),g=l.attributes.position,_=l.attributes.normal,v=l.attributes.uv,y=l.attributes.color,b=g.count,x=new Float32Array(b*3);for(let e=0;e<b;e++){let o=f+e;d.fromBufferAttribute(g,e).applyMatrix4(p).toArray(n,o*3),d.fromBufferAttribute(_,e).applyMatrix3(h).normalize().toArray(x,e*3),r[o*2]=v?v.getX(e):0,r[o*2+1]=v?v.getY(e):0;for(let t=0;t<4;t++)i[o*4+t]=y?y.getComponent(e,t):t&&1;a[o]=t}let S=e.morphTargetDictionary;S&&dn.forEach((t,n)=>{let r=S[t];if(r===void 0)throw Error(`The Voyager part "${e.name}" has no morph target "${t}".`);let i=l.morphAttributes.position[r];for(let e=0;e<b;e++)d.fromBufferAttribute(i,e).applyMatrix3(m).toArray(o[n],(f+e)*3)});let ee=l.index.array,C=e=>e.subarray(f*3,(f+b)*3);sh(x,ee,[n,...o].map(C),s.map(C),c.map(C));for(let e of ee)u.push(f+e);f+=b});let p=e=>new m(e,3),h=new l;return h.setAttribute(`position`,p(n)),h.setAttribute(`normal`,p(s[0])),h.setAttribute(`color`,p(c[0])),h.setAttribute(`aUv`,new m(r,2)),h.setAttribute(`aShell`,new m(i,4)),h.setAttribute(`aPart`,new m(a,1)),h.setIndex(u),h.morphAttributes.position=o.map(p),h.morphAttributes.normal=s.slice(1).map(p),h.morphAttributes.color=c.slice(1).map(p),h.morphTargetsRelative=!0,h}export{si as _,ed as a,co as c,ua as d,aa as f,la as g,ra as h,td as i,to as l,na as m,sd as n,ec as o,ca as p,nd as r,ds as s,cg as t,io as u,ta as v};