import{Cn as e,Pn as t,Yt as n,bt as r,dr as i,er as a,jt as o,wn as s}from"./index-DYmnyj-L.js";var c=(e,t,n)=>r(n*1.1,n*2.4,e.distanceTo(t));function l(r,c,l){let u=new n;u.position.set(r.x,r.y,r.z);let d=new a({vertexShader:`
      varying vec3 vN;
      varying vec2 vDial;
      void main() {
        vN = normalMatrix * normal;
        vDial = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,fragmentShader:`
      varying vec3 vN;
      varying vec2 vDial;
      void main() {
        vec3 n = normalize(vN);
        float sun = max(dot(n, normalize(vec3(-0.45, 0.74, 0.51))), 0.0);
        float tick = abs(fract(vDial.x * 72.0 + 0.5) - 0.5);
        float edge = fwidth(vDial.x) * 72.0;
        float mark = (1.0 - smoothstep(0.03, 0.06 + edge, tick)) * (1.0 - smoothstep(0.08, 0.42, edge));
        float band = abs(vDial.y - 0.25);
        vec3 bronze = mix(vec3(0.043, 0.021, 0.012), vec3(0.37, 0.19, 0.061), 0.25 + 0.75 * sun);
        bronze *= 1.0 - mark * 0.85 * smoothstep(0.025, 0.055, band);
        bronze += vec3(0.68, 0.49, 0.28) * (pow(sun, 18.0) + 0.55 * pow(max(1.0 - abs(n.z), 0.0), 3.0));
        gl_FragColor = vec4(bronze, 1.0);
      }`}),f=new s,p=new o(l),m=(t,n,r=d)=>new e(new i(t*c,n*c,8,72),r),h=m(.87,.035);h.add(m(.83,.018,f));let g=new e(new t(c*.13),f);g.scale.y=2.6,u.add(m(1,.06),m(1.08,.012,f),h,g);let _=!0,v=!1,y=-4;return{group:u,update(e,t,n){!_&&!v&&t>=1&&(y=e),_=!1,v=t>=1;let r=e-y,i=Math.min(1,r*2)*Math.exp(-r*1.6);h.rotation.y=(1-t)*1.2+i*Math.sin(r*4)*.42,h.scale.setScalar(1+i*Math.sin(r*3)*.13),g.rotation.y=e*.7,g.visible=t<1,f.color.copy(p).multiplyScalar(t*3.6+i*3+(n?2+Math.sin(e*2):.28))}}}function u(e,t,n){let r=t.map(t=>{let r=l(t.at,8,n);return e.add(r.group),r});return(e,n)=>{let i=t.findIndex(t=>!e.ears.get(t.id).latched);r.forEach((r,a)=>{let o=t[a],s=e.ears.get(o.id),l=e.voyager.at;r.group.rotation.y=Math.atan2(l.x-o.at.x,l.z-o.at.z),r.group.scale.setScalar(Math.max(.001,c(n,r.group.position,8))),r.update(e.time,s.latched?1:s.held/o.latchSeconds,i===a)})}}export{c as n,u as r,l as t};