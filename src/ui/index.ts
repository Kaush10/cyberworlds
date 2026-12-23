import type { Interface, UiActions } from './contract';

export function createInterface(root: HTMLElement, actions: UiActions): Interface {
  const title = document.createElement('button');
  title.textContent = 'Begin Journey';
  title.style.cssText = 'position:absolute;left:48px;bottom:48px';
  title.onclick = () => actions.begin();
  root.append(title);
  return {
    loading: () => {},
    failed: (heading, detail) => (root.textContent = `${heading} ${detail}`),
    update: (state) => (title.hidden = state.phase !== 'title'),
    event: () => {},
  };
}
