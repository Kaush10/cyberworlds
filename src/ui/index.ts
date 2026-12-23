import { createAtlas } from './atlas';
import { createCodex } from './codex';
import type { Interface, Panel as PanelName, UiActions, UiState } from './contract';
import { el, Flag } from './dom';
import { createEcho } from './echo';
import { createHud } from './hud';
import { createLoader } from './loader';
import { createMenu } from './menu';
import { createArrival, createEpilogue } from './moments';
import type { Panel } from './panel';
import { createPhoto } from './photo';
import { createTitle } from './title';

export function createInterface(root: HTMLElement, actions: UiActions): Interface {
  root.classList.add('ui');
  let latest: UiState | null = null;
  const read = () => latest!;

  const loader = createLoader(root);
  const veiled = (go: () => void) => () => {
    loader.arm();
    title.conceal();
    booted = false;
    go();
  };
  const restart = veiled(() => actions.restart());
  const title = createTitle(root, actions, restart);
  const arrival = createArrival(root);
  const hud = createHud(root);
  let reading = false;
  const echo = createEcho(root, (on) => (reading = on));
  const epilogue = createEpilogue(root, actions);
  const photo = createPhoto(root, actions);
  const panels: Partial<Record<PanelName, Panel>> = {
    menu: createMenu(actions, read, restart),
    codex: createCodex(actions, read),
    atlas: createAtlas(actions, read, (realm) => {
      if (realm.id === read().realm.id) actions.travel(realm.id);
      else veiled(() => actions.travel(realm.id))();
    }),
  };
  const scrim = el('div', 'scrim');
  root.append(scrim);
  for (const panel of Object.values(panels)) root.append(panel.node);

  let device = '';
  const busy = new Flag(root, 'has-panel');
  const framing = new Flag(root, 'in-photo');
  let panel: PanelName = 'none';
  let booted = false;
  let returnTo: HTMLElement | null = null;

  /** Focus is handed over for keys and pads. A ring drawn round it would only clutter the picture for a finger. */
  const hand = (node: HTMLElement, state: UiState) => node.focus({ preventScroll: true, focusVisible: state.device !== 'touch' });

  const switchPanel = (next: PanelName) => {
    const was = panels[panel];
    const now = panels[next];
    was?.node.classList.remove('is-shown');
    if (panel === 'none') returnTo = document.activeElement instanceof HTMLElement && root.contains(document.activeElement) ? document.activeElement : null;
    panel = next;
    busy.set(now !== undefined);
    if (now) {
      now.open();
      now.node.classList.add('is-shown');
      (now.node.querySelector<HTMLElement>('[aria-selected="true"], .act-major') ?? now.node).focus({ preventScroll: true });
    } else if (next === 'none') {
      if (returnTo?.isConnected && returnTo.offsetParent !== null) returnTo.focus({ preventScroll: true });
      else if (document.activeElement instanceof HTMLElement && root.contains(document.activeElement)) document.activeElement.blur();
      returnTo = null;
    }
  };

  return {
    loading: (ratio) => loader.progress(ratio),
    /** The same markup main.ts builds when there is no WebGL 2 at all, so both read as one screen. */
    failed(heading, detail) {
      const box = el('div', 'failure');
      box.append(el('h1', '', heading), el('p', '', detail));
      root.classList.remove('has-panel', 'in-photo');
      root.replaceChildren(box);
    },
    update(state) {
      latest = state;
      // Prompts show the glyphs of whatever device spoke last, and none at all under a finger.
      if (state.device !== device) root.dataset.device = device = state.device;
      if (!booted) {
        booted = true;
        title.arrive();
        loader.finish(state.phase === 'title' ? title.mark : null, () => title.reveal());
      }
      if (state.panel !== panel) switchPanel(state.panel);
      framing.set(state.panel === 'photo');
      title.update(state);
      arrival.update(state);
      hud.hush(reading || arrival.playing);
      hud.update(state);
      if (epilogue.update(state)) hand(epilogue.sail, state);
      if (photo.update(state)) hand(photo.shutter, state);
    },
    shutter: () => photo.fire(),
    event(event, state) {
      latest = state;
      hud.event(event, state);
      if (event.kind === 'echo') {
        const relay = state.realm.world?.relays[event.index];
        if (relay) echo.show(relay.echo, event.index, state.world.relays.map((r) => r.phase === 'awake'));
      }
    },
  };
}
