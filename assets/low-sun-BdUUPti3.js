import{$n as e,Cn as t,Fn as n,Rn as r,Xt as i,Yn as a,br as o,er as s,gr as c,pn as l}from"./index-DYmnyj-L.js";var u=e=>`
uniform highp sampler2D uStands;
uniform float uReversed;
varying vec2 vUv;
${e}
float openAt(vec2 uv, float z) {
  if (uReversed > 0.5 ? z > 0.0 : z < 1.0) return 0.0;
  return ${e?`1.0 - coverAt(uv, 1e9).a`:`1.0`};
}
`,d=e=>`
#ifdef FIRST
${u(e)}
uniform vec3 uUp;        // where the horizon lies: above it this times the place on the screen is over 0
#else
uniform sampler2D uFrom;
varying vec2 vUv;
#endif
uniform vec3 uAt;        // the sun on the screen, and the shape of the frame
uniform float uWide;     // how many frame heights a radian fills
void main() {
  vec2 to = (uAt.xy - vUv) * STEP;
  float sum = 0.0;
  for (int i = 0; i < 8; i++) {
    vec2 uv = clamp(vUv + to * float(i), 0.0, 1.0);
#ifdef FIRST
    float off = length((uv - uAt.xy) * vec2(uAt.z, 1.0)) / uWide;
    sum += openAt(uv, textureLod(uStands, uv, 0.0).r) * smoothstep(0.0, 0.02, dot(uUp, vec3(uv * 2.0 - 1.0, 1.0))) / (1.0 + off * off * 11.0);
#else
    sum += textureLod(uFrom, uv, 0.0).r;
#endif
  }
  gl_FragColor = vec4(sum * 0.125, 0.0, 0.0, 1.0);
}
`,f=`
varying vec2 vUv;
varying vec3 vDir;
flat varying vec2 vDeep;
void main() {
  vec4 v = inverse(projectionMatrix) * vec4(position.xy, 1.0, 1.0);
  vDir = mat3(inverse(viewMatrix)) * (v.xyz / v.w);
  vDeep = vec2(projectionMatrix[2][2], projectionMatrix[3][2]);
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`,p=e=>`
${u(e)}
uniform vec3 uSunDir;
uniform vec3 uLight;
uniform float uAir;      // metres of air that hold most of the light a long way holds
uniform float uStreams;
uniform sampler2D uStream;
varying vec3 vDir;
flat varying vec2 vDeep;
void main() {
  vec3 dir = normalize(vDir);
  float off = acos(clamp(dot(dir, uSunDir), -1.0, 1.0));
  float z = texelFetch(uStands, ivec2(gl_FragCoord.xy), 0).r;
  float open = openAt(vUv, z) * smoothstep(-0.003, 0.012, dir.y);
  // A sun seen through haze: no hard disc, and its fire round it.
  float fire = open * (4.0 * (1.0 - smoothstep(0.013, 0.024, off)) + 0.55 * exp(-off / 0.034) + 0.06 * exp(-off / 0.16));
  // What stands near has little lit air before it. The sky's own photograph already holds some of that light.
  float far = open > 0.0 ? 0.5 : 1.0 - exp(-abs(vDeep.y / ((uReversed > 0.5 ? z : z * 2.0 - 1.0) + vDeep.x)) / uAir);
  float stream = uStreams * texture(uStream, vUv).r * far / (1.0 + off * off * 3.0);
  gl_FragColor = vec4(uLight * (fire + 0.30 * stream), 1.0);
}
`;function m(u,m,h){let{shared:g,aloft:_}=u,v=()=>new o(1,1,{type:i,format:a,minFilter:l,magFilter:l,depthBuffer:!1}),y=v(),b=v(),x={uAt:{value:new c},uUp:{value:new c},uWide:{value:1},uFrom:{value:y.texture},uStream:{value:b.texture},uStreams:{value:0},uAir:{value:m},uLight:{value:new c}},S={...g,...h?.uniforms,...x},C=new n(-1,1,1,-1,0,1),w=n=>{let i=new t(new r(2,2),new s({defines:n,uniforms:S,vertexShader:`varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,fragmentShader:d(h?.glsl??``),depthTest:!1,depthWrite:!1}));i.frustumCulled=!1;let a=new e;return a.add(i),a},T=w({FIRST:`1`,STEP:`0.015625`}),E=w({STEP:`0.125`}),D=new t(new r(2,2),new s({uniforms:S,vertexShader:f,fragmentShader:p(h?.glsl??``),transparent:!0,depthTest:!1,depthWrite:!1,blending:2}));D.frustumCulled=!1,D.renderOrder=-1;let O=new c;D.onBeforeRender=(e,t,n)=>{let r=e.getRenderTarget(),i=Math.ceil(r.width/4),a=Math.ceil(r.height/4);(y.width!==i||y.height!==a)&&(y.setSize(i,a),b.setSize(i,a));let o=n.projectionMatrix.elements,s=n.matrixWorld.elements;O.copy(g.uSunDir.value).transformDirection(n.matrixWorldInverse);let c=-O.z;if(c<.05)return void(x.uStreams.value=0);O.applyMatrix4(n.projectionMatrix);let l=Math.max(Math.abs(O.x),Math.abs(O.y)),u=Math.min(1,Math.max(0,1.5-l/1.2))*Math.min(1,(c-.05)*5);x.uStreams.value=u*u*(3-2*u),u<=0||(x.uAt.value.set(O.x*.5+.5,O.y*.5+.5,o[5]/o[0]),x.uWide.value=o[5]/2,x.uUp.value.set(s[1]/o[0],s[5]/o[5],-s[9]),e.setRenderTarget(y),e.render(T,C),e.setRenderTarget(b),e.render(E,C),e.setRenderTarget(r))};for(let e of[T,E]){let t=e.children[0].clone();t.visible=!1,D.add(t)}return _.add(D),e=>{x.uLight.value.set(e.r,e.g,e.b),D.visible=e.r>.001}}export{m as t};