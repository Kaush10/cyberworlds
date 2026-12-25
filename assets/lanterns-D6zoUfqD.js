import{H as e,Qn as t,Rn as n,Tt as r,ht as i,kt as a,rt as o,wt as s}from"./index-Drfxq7Dy.js";function c(c,l,u){let d=1+Math.max(...l.map(e=>e[4])),{by:f,speed:p}=u.goes??{by:i(),speed:0},m={value:new Float32Array(d)},h=new r;h.setAttribute(`position`,new s(new Float32Array(l.flatMap(e=>e.slice(0,3))),3)),h.setAttribute(`aKeeps`,new s(new Float32Array(l.flatMap(e=>e.slice(3))),3));let g=new n(h,new t({uniforms:{...c.shared,uSpread:m,uTint:{value:new a(u.tint)}},vertexShader:`
      uniform float uTime, uPxPerRad;
      uniform float uSpread[${d}];
      attribute vec3 aKeeps;
      varying float vLight;
      void main() {
        float own = float(gl_VertexID) * 2.399;
        float lit = smoothstep(0.0, 24.0, uSpread[int(aKeeps.y)] - aKeeps.z);
        vec3 p = position + ${u.sway.toFixed(1)} * vec3(sin(uTime * 0.31 + own), 0.6 * sin(uTime * 0.43 + own * 1.7) + lit - 1.0, cos(uTime * 0.27 + own));
        float gone = fract(own * 0.618 + uTime * ${(p/(o(f)||1)).toFixed(6)});
        p += gone * vec3(${f.x.toFixed(1)}, ${f.y.toFixed(1)}, ${f.z.toFixed(1)});
        lit *= min(1.0, 8.0 * min(gone, 1.0 - gone) + ${p?`0.0`:`1.0`});
        float d = distance(cameraPosition, p), size = aKeeps.x * uPxPerRad / max(d, 1.0), drawn = clamp(size, 2.5, 40.0);
        vLight = lit * exp(-d / ${u.far.toFixed(1)}) * smoothstep(4.0, 16.0, d) * min(size * size / (drawn * drawn), 1.0) * (0.72 + 0.28 * sin(uTime * 0.8 + own * 3.1));
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        gl_PointSize = drawn;
        if (lit <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      }`,fragmentShader:`
      ${e}
      uniform vec3 uTint;
      varying float vLight;
      void main() {
        if (hidden()) discard;
        float r = length(gl_PointCoord * 2.0 - 1.0), halo = max(1.0 - r, 0.0);
        gl_FragColor = vec4(mix(uTint, vec3(1.0), 0.6 * (1.0 - smoothstep(0.0, 0.35, r))) * (halo * halo * 0.55 + 2.4 * (1.0 - smoothstep(0.1, 0.34, r))) * vLight, 1.0);
      }`,transparent:!0,depthWrite:!1,blending:2}));return g.frustumCulled=!1,c.aloft.add(g),e=>m.value.set(e)}export{c as t};