import { button, el } from './dom';

export interface Panel {
  node: HTMLElement;
  /** Fills the panel from the state at the moment it opens. The world is frozen while it is open. */
  open(): void;
}

/** The shared frame of every panel: a labelled dialog with a way back that names its key. */
export function panelShell(name: string, label: string, onClose: () => void): { node: HTMLElement; body: HTMLElement } {
  const node = el('section', `panel panel-${name}`);
  node.setAttribute('role', 'dialog');
  node.setAttribute('aria-label', label);
  node.tabIndex = -1;
  const close = button('Close', 'act act-minor panel-close', onClose);
  close.append(el('kbd', 'cap cap-wide', 'Esc'));
  const body = el('div', 'panel-body');
  node.append(body, close);
  return { node, body };
}
