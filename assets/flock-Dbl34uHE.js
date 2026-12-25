import{At as e,Q as t,Rt as n,cn as r,zn as i,zt as a}from"./index-B0PucOog.js";var o={bird:[[0,0,-.14,.18],[.042,.02,-.08,.1],[.21,.108,-.1,.024],[.34,.08,-.04,.05],[.5,.04,.135,.14]],ray:[[0,.05,-.21,.62],[.05,.03,-.24,.23],[.22,0,-.14,.11],[.4,.04,-.01,.12],[.5,.1,.14,.17]]},s={bird:{rate:5,deep:`0.44 * smoothstep(0.3, 0.9, sin(stroke * 0.18))`},ray:{rate:2.3,deep:`0.29`}};function c(c,l,u,d,f){let p=new a,m=[],h=[];for(let e of[-1,1])o[u].forEach(([t,n,r,i],a)=>{let o=m.length/3;m.push(e*t,n,r,e*t,n,i),a&&h.push(o-2,o-1,o,o,o-1,o+1)});p.setAttribute(`position`,new e(m,3)),p.setIndex(h);let g=t(15),_=[],v=[];for(let{x:e,z:t,y:n,round:r,speed:i,span:a,count:o,woken:s}of l)for(let c=0;c<o;c++)_.push(e,n,t,r+a*((c%2?1:-1)*c*.48+g())),v.push(e*.01-a*(c*.79+g())/r,i/r,a*(.8+g()*.4),s?.6*g():-1);p.setAttribute(`aRound`,new n(new Float32Array(_),4)),p.setAttribute(`aFlies`,new n(new Float32Array(v),4)),p.instanceCount=_.length/4;let y={value:0},b=new r(p,new i({uniforms:{...c,uRisen:y},side:2,vertexShader:`
      uniform float uTime, uRisen, uReflect, uPlane;
      attribute vec4 aRound, aFlies;
      varying vec3 vP, vN, vMirror;
      varying vec2 vUv;
      void main() {
        float a = aFlies.x + aFlies.y * uTime;
        float wave = sin(2.3 * a + aFlies.x + uTime * 0.46), tilt = 0.17 * wave;
        float up = aFlies.w < 0.0 ? 1.0 : smoothstep(aFlies.w, aFlies.w + 0.4, uRisen);
        float stroke = uTime * ${s[u].rate.toFixed(1)} + float(gl_InstanceID);
        vec3 p = position;
        p.y += abs(p.x) * sin(stroke - 4.0 * abs(p.x)) * ${s[u].deep};
        p.xy = mat2(cos(tilt), sin(tilt), -sin(tilt), cos(tilt)) * p.xy;
        p = vec3(-cos(a) * p.x + sin(a) * p.z, p.y, -sin(a) * p.x - cos(a) * p.z) * aFlies.z * up;
        vec3 w = p + vec3(aRound.x + aRound.w * cos(a), aRound.y * (1.0 + 0.18 * wave) * (0.35 + 0.65 * up), aRound.z + aRound.w * sin(a));
        vMirror = vP = (modelMatrix * vec4(w, 1.0)).xyz;
        vN = vec3(0.0, 1.0, 0.0);
        vUv = vec2(0.0);
        if (uReflect > 0.5) vP.y = 2.0 * uPlane - vP.y;
        gl_Position = projectionMatrix * viewMatrix * vec4(vMirror, 1.0);
      }`,fragmentShader:`${d}
void main() { vec3 n = normalize(cross(dFdx(vP), dFdy(vP))); gl_FragColor = vec4(${f}, 1.0); }`}));return b.frustumCulled=!1,{mesh:b,wake:e=>void(y.value=e)}}export{c as t};