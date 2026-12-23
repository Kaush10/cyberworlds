import { App } from './app';
import { installProbe } from './probe';
import './style.css';

const world = document.querySelector<HTMLElement>('#world')!;
const overlay = document.querySelector<HTMLElement>('#overlay')!;

const fail = (title: string, detail: string) => {
  overlay.innerHTML = '';
  const box = document.createElement('div');
  box.className = 'failure';
  box.append(Object.assign(document.createElement('h1'), { textContent: title }), Object.assign(document.createElement('p'), { textContent: detail }));
  overlay.append(box);
};

const gl = document.createElement('canvas').getContext('webgl2');
if (!gl) {
  fail('This world needs WebGL 2.', 'Try a current version of Chrome, Edge, Firefox or Safari with hardware acceleration turned on.');
} else {
  const app = new App(world, overlay, gl.getParameter(gl.RENDERER));
  if (new URLSearchParams(location.search).has('probe')) installProbe(app);
  void app.start();
}
