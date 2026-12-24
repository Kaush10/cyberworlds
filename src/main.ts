import { el } from './journey/dom';
import { Journey } from './journey/journey';

const gl = document.createElement('canvas').getContext('webgl2');
if (gl && 'transferControlToOffscreen' in HTMLCanvasElement.prototype) {
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  const journey = new Journey(document.querySelector<HTMLElement>('#world')!);
  if (new URLSearchParams(location.search).has('probe')) Object.assign(window, { journey });
} else {
  const box = el('div', 'failure');
  box.append(el('h1', '', 'This journey needs WebGL 2.'), el('p', '', 'Try a current version of Chrome, Edge, Firefox or Safari with hardware acceleration turned on.'));
  document.body.append(box);
}
