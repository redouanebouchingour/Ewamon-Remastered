/**
 * Exit motion for a panel or dialog React is about to unmount: an inert copy of its last frame fades out in its place,
 * so no screen has to keep rendering (with its route and state already gone) just to leave. Call it from a layout-effect
 * cleanup, where the node is still in the document.
 */
const ATTRS = ['data-testid', 'aria-modal', 'role', 'id'] as const;

function scrollers(root: Element): Element[] {
  return [root, ...root.querySelectorAll('*')].filter((e) => e.scrollTop > 0 || e.scrollLeft > 0);
}

export function ghostExit(node: HTMLElement | null, host: HTMLElement | null, to: Keyframe): void {
  if (node === null || host === null || !host.isConnected || typeof node.animate !== 'function') return;
  const ms = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--motion-exit')) || 0;
  if (ms <= 0) return; // reduced motion: gone at once
  const ghost = node.cloneNode(true) as HTMLElement;
  const from = [node, ...node.querySelectorAll('*')];
  const copy = [ghost, ...ghost.querySelectorAll<HTMLElement>('*')];
  const scrolled = scrollers(node).map((e) => ({ i: from.indexOf(e), top: e.scrollTop, left: e.scrollLeft }));
  copy.forEach((el) => {
    for (const a of ATTRS) el.removeAttribute(a);
  });
  ghost.inert = true;
  ghost.setAttribute('aria-hidden', 'true');
  ghost.dataset['ghost'] = '';
  // after the commit, before the paint: a node still in the document was only re-mounted (StrictMode)
  queueMicrotask(() => {
    if (node.isConnected || !host.isConnected) return;
    // a cloned canvas is blank: the real one, which React is done with, takes its place
    copy.forEach((el, i) => {
      const src = from[i];
      if (el instanceof HTMLCanvasElement && src instanceof HTMLCanvasElement) el.replaceWith(src);
    });
    host.appendChild(ghost);
    for (const { i, top, left } of scrolled) {
      const el = copy[i];
      if (el === undefined) continue;
      el.scrollTop = top;
      el.scrollLeft = left;
    }
    const done = (): void => ghost.remove();
    ghost.animate([{ opacity: 1, transform: 'none' }, to], { duration: ms, easing: 'cubic-bezier(0.65, 0, 0.35, 1)', fill: 'forwards' }).finished.then(done, done);
  });
}
