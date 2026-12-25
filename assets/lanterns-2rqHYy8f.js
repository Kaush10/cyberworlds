import{A as e,Tn as t,dt as n,ft as r,gt as i,zn as a}from"./index-CwZC9DKX.js";function o(o,s,c){let l=1+Math.max(...s.map(e=>e[4])),u=c.climbs??{high:1,speed:0},d={value:new Float32Array(l)},f=new r;f.setAttribute(`position`,new n(new Float32Array(s.flatMap(e=>e.slice(0,3))),3)),f.setAttribute(`aKeeps`,new n(new Float32Array(s.flatMap(e=>e.slice(3))),3));let p=new t(f,new a({uniforms:{...o.shared,uSpread:d,uTint:{value:new i(c.tint)}},vertexShader:`
      uniform float uTime, uPxPerRad;
      uniform float uSpread[${l}];
      attribute vec3 aKeeps;
      varying float vLight;
      void main() {
        float own = float(gl_VertexID) * 2.399;
        float lit = smoothstep(0.0, 24.0, uSpread[int(aKeeps.y)] - aKeeps.z);
        vec3 p = position + ${c.sway.toFixed(1)} * vec3(sin(uTime * 0.31 + own), 0.6 * sin(uTime * 0.43 + own * 1.7) + lit - 1.0, cos(uTime * 0.27 + own));
        float climbed = fract(own * 0.618 + uTime * ${(u.speed/u.high).toFixed(6)});
        p.y += climbed * ${u.high.toFixed(1)};
        lit *= min(1.0, 8.0 * min(climbed, 1.0 - climbed) + ${u.high>1?`0.0`:`1.0`});
        float d = distance(cameraPosition, p), size = aKeeps.x * uPxPerRad / max(d, 1.0), drawn = clamp(size, 2.5, 40.0);
        vLight = lit * exp(-d / ${c.far.toFixed(1)}) * smoothstep(4.0, 16.0, d) * min(size * size / (drawn * drawn), 1.0) * (0.72 + 0.28 * sin(uTime * 0.8 + own * 3.1));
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
      }`,transparent:!0,depthWrite:!1,blending:2}));return p.frustumCulled=!1,o.aloft.add(p),e=>d.value.set(e)}export{o as t};