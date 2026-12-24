const NAMED_KEYS: Readonly<Record<string, string>> = {
  ShiftLeft: 'Shift',
  ShiftRight: 'Shift',
  ControlLeft: 'Ctrl',
  ControlRight: 'Ctrl',
  AltLeft: 'Alt',
  Space: 'Space',
  Escape: 'Esc',
  Enter: 'Enter',
  Backquote: '`',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
};

/** A KeyboardEvent.code as a short glyph: KeyW → W, Digit1 → 1, ShiftLeft → Shift. A chip on screen is a `pad/KeyCap`. */
export function keyGlyph(code: string | undefined): string {
  if (code === undefined) return '?';
  return NAMED_KEYS[code] ?? code.replace(/^Key|^Digit|^Numpad/, '');
}
