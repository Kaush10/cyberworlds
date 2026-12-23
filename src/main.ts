import { App } from './app';
import { installProbe } from './probe';
import './style.css';

const canvas = document.querySelector<HTMLCanvasElement>('#world')!;
const overlay = document.querySelector<HTMLElement>('#overlay')!;

const fail = (title: string, detail: string) => {
  overlay.innerHTML = '';
  const box = document.createElement('div');
  box.className = 'failure';
  box.append(Object.assign(document.createElement('h1'), { textContent: title }), Object.assign(document.createElement('p'), { textContent: detail }));
  overlay.append(box);
};

const supported = document.createElement('canvas').getContext('webgl2') !== null;
if (!supported) {
  fail('This world needs WebGL 2.', 'Try a current version of Chrome, Edge, Firefox or Safari with hardware acceleration turned on.');
} else {
  const app = new App(canvas, overlay);
  if (new URLSearchParams(location.search).has('probe')) installProbe(app);
  app.start().catch((error: unknown) => {
    console.error(error);
    fail('The world did not finish loading.', 'Check your connection and reload the page.');
  });
}
