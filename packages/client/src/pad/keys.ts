/**
 * Keys the controller presses. The menus already answer to the keyboard in every place (arrows, Enter, Escape, the shell's
 * hotkeys), so in a menu the pad presses those keys where the focus is, and what a browser would do itself for a real key
 * (Enter clicks a button, an arrow moves a slider) is done in `nav.ts`.
 */
let sending = 0;

/** True while a key of ours is on its way: it does not count as the player touching the keyboard. */
export const isPadKey = (): boolean => sending > 0;

function keyOf(code: string): string {
  if (code.startsWith('Key')) return code.slice(3).toLowerCase();
  if (code.startsWith('Digit')) return code.slice(5);
  return code === 'Space' ? ' ' : code === 'BracketLeft' ? '[' : code === 'BracketRight' ? ']' : code;
}

export interface PadKeyInit { readonly up?: boolean; readonly alt?: boolean; readonly at?: Element | null }

/** Sends one key event to the focused element (or `at`); true when something took it. */
export function sendKey(code: string, { up = false, alt = false, at }: PadKeyInit = {}): boolean {
  const to = at ?? document.activeElement ?? document.body;
  sending++;
  try {
    return !to.dispatchEvent(new KeyboardEvent(up ? 'keyup' : 'keydown', { code, key: keyOf(code), altKey: alt, bubbles: true, cancelable: true, composed: true }));
  } finally {
    sending--;
  }
}

/** Down and up at once. */
export function tapKey(code: string, init: PadKeyInit = {}): boolean {
  const at = init.at ?? document.activeElement;
  const taken = sendKey(code, { ...init, at });
  // the element may be gone after its own key: the release still has to reach the window
  sendKey(code, { ...init, up: true, at: at !== null && at.isConnected ? at : document.body });
  return taken;
}
