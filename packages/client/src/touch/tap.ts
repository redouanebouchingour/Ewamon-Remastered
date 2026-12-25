/**
 * What a finger's tap is, where the browser's own answer falls short (SPEC §20.2.3a). A phone browser sends no click for a tap made while
 * another finger is down, so walking with one thumb and pressing a button with the other did nothing; `startTaps` sends that click itself, to every
 * button on the screen. And a tap that did its work as the finger landed must not press what came up under it: `swallowTap`.
 */

const PRESSED = 'button, a[href], [role="button"]';

let drop: (() => void) | null = null;

/** The next click of a finger or a mouse is lost, unless another press begins first. A key's click (detail 0) counts. */
export function swallowTap(): void {
  drop?.();
  const off = (): void => {
    window.removeEventListener('click', eat, true);
    window.removeEventListener('pointerdown', off, true);
    if (drop === off) drop = null;
  };
  const eat = (e: MouseEvent): void => {
    if (e.detail === 0) return;
    e.preventDefault();
    e.stopPropagation();
    off();
  };
  window.addEventListener('click', eat, true);
  window.addEventListener('pointerdown', off, true);
  drop = off;
}

interface Tap { readonly el: HTMLElement | null; shared: boolean }

export function startTaps(): () => void {
  const fingers = new Map<number, Tap>();
  const down = (e: PointerEvent): void => {
    if (e.pointerType !== 'touch') return;
    const shared = fingers.size > 0;
    if (shared) for (const f of fingers.values()) f.shared = true;
    fingers.set(e.pointerId, { el: e.target instanceof Element ? e.target.closest<HTMLElement>(PRESSED) : null, shared });
  };
  const up = (e: PointerEvent): void => {
    const f = fingers.get(e.pointerId);
    fingers.delete(e.pointerId);
    if (f === undefined || !f.shared || f.el === null || !f.el.isConnected || f.el.matches(':disabled')) return;
    // the finger's events stay with the button it landed on, also when it has slid away: then it is no press
    const r = f.el.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
    f.el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, clientX: e.clientX, clientY: e.clientY }));
    // a browser that does send its own is a second press
    swallowTap();
  };
  const gone = (e: PointerEvent): void => void fingers.delete(e.pointerId);
  window.addEventListener('pointerdown', down, true);
  window.addEventListener('pointerup', up, true);
  window.addEventListener('pointercancel', gone, true);
  return () => {
    window.removeEventListener('pointerdown', down, true);
    window.removeEventListener('pointerup', up, true);
    window.removeEventListener('pointercancel', gone, true);
    drop?.();
  };
}
