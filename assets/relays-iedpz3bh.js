import{Dn as e,En as t,Ln as n,Pt as r,Qt as i,mr as a,rr as o}from"./index-FBXoxSgz.js";function s(s,c,l){let u=new i;u.position.set(s.x,s.y,s.z);let d=new o({vertexShader:`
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
        bronze += vec3(0.68, 0.49, 0.28) * (pow(sun, 18.0) + 0.55 * pow(1.0 - abs(n.z), 3.0));
        gl_FragColor = vec4(bronze, 1.0);
      }`}),f=new e,p=new r(l),m=(e,n,r=d)=>new t(new a(e*c,n*c,8,72),r),h=m(.87,.035);h.add(m(.83,.018,f));let g=new t(new n(c*.13),f);g.scale.y=2.6,u.add(m(1,.06),m(1.08,.012,f),h,g);let _=!0,v=!1,y=-4;return{group:u,update(e,t,n){!_&&!v&&t>=1&&(y=e),_=!1,v=t>=1;let r=e-y,i=Math.exp(-r*1.6);h.rotation.y=(1-t)*1.2+i*Math.sin(r*4)*.42,h.scale.setScalar(1+i*Math.sin(r*3)*.13),g.rotation.y=e*.7,g.visible=t<1,f.color.copy(p).multiplyScalar(t*3.6+i*9+(n?2+Math.sin(e*2):.28))}}}function c(e,t,n){let r=t.map(t=>{let r=s(t.at,8,n);return e.add(r.group),r});return e=>{let n=t.findIndex(t=>!e.ears.get(t.id).latched);r.forEach((r,i)=>{let a=t[i],o=e.ears.get(a.id),s=e.voyager.at;r.group.rotation.y=Math.atan2(s.x-a.at.x,s.z-a.at.z),r.update(e.time,o.latched?1:o.held/a.latchSeconds,n===i)})}}export{c as n,s as t};