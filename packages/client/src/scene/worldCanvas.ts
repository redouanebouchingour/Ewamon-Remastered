/**
 * The world's two canvases (the picture and the HUD over it), made outside React: a world warmed behind the sign-up form draws into them
 * before there is a page to put them on (worldHost `prewarmWorld`), and `GameCanvas` takes them over. A canvas may move in the
 * document without losing its GPU context. Until then they lie unseen under the page at its full size, so that nothing is made anew
 * for another size afterwards.
 */
import s from './GameCanvas.module.css';

export interface WorldCanvases { readonly root: HTMLDivElement; readonly world: HTMLCanvasElement }

let held: WorldCanvases | null = null;

/** The canvases of the world there is or is about to be: the same pair until `dropWorldCanvases`. */
export function worldCanvases(): WorldCanvases {
  if (held !== null) return held;
  const root = document.createElement('div');
  root.className = s.stage!;
  const world = document.createElement('canvas');
  world.className = s.canvas!;
  world.dataset['testid'] = 'gamecanvas';
  world.setAttribute('aria-label', 'Game world');
  world.tabIndex = -1;
  // the in-canvas HUD (names, bars, clock) at the screen's own pixels, whatever resolution the world is drawn in
  const hud = document.createElement('canvas');
  hud.className = s.hud!;
  hud.dataset['hudCanvas'] = '';
  hud.setAttribute('aria-hidden', 'true');
  root.append(world, hud);
  held = { root, world };
  return held;
}

/** Under the page, unseen, while nobody shows them. */
export function parkWorldCanvases(): WorldCanvases {
  const c = worldCanvases();
  c.root.classList.add(s.parked!);
  document.body.append(c.root);
  return c;
}

/** Into the page. */
export function showWorldCanvases(host: HTMLElement): WorldCanvases {
  const c = worldCanvases();
  c.root.classList.remove(s.parked!);
  host.append(c.root);
  return c;
}

/** Their world is gone: the next one gets new ones (a lost GPU context does not come back on the same canvas). */
export function dropWorldCanvases(): void {
  held?.root.remove();
  held = null;
}
