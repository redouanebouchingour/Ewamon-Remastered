/**
 * The controller's buttons as drawings and as words. A drawing is one line path on a 24-high box, stroked in the colour
 * of whatever it stands on: the paper chip of a menu, the orange chip of the world's prompt (render strokes the same path
 * on its canvas). Condensed letters with cut corners, like the rest of the broadcast look.
 */
import { DEFAULT_PAD_BINDS } from './layout';
import type { PadButton } from './layout';
import { familyNow, padInHand, touchInHand, usePadSettings } from './store';
import type { PadFamily } from './store';
import type { PadAction } from './layout';
import { useSettingsStore } from '../state/settings';
import type { InputAction } from '../state/settings';
import { keyGlyph } from '../ui/keyGlyph';

/** the buttons, the whole d-pad, and a stick that is pushed, not pressed */
export type PadGlyphId = PadButton | 'dpad' | 'lstick' | 'rstick';
export interface PadIcon { readonly d: string; readonly w: number }

export const ICON_H = 24;
export const ICON_STROKE = 2;

const RING = 'M12 1.8A10.2 10.2 0 1 1 12 22.2A10.2 10.2 0 1 1 12 1.8Z';
const PLUS = 'M8.8 2H15.2V8.8H22V15.2H15.2V22H8.8V15.2H2V8.8H8.8Z';
const SHOULDER = 'M5 3H29L32 6V21H2V6Z';
const TRIGGER = 'M10 2H24L32 9V22H2V9Z';
const STICK_PRESS = 'M10 3H24A9 9 0 0 1 24 21H10A9 9 0 0 1 10 3Z';

/** Letters 6 wide and 9 high with their left edge at `x`. */
const LETTER: Readonly<Record<string, (x: number) => string>> = {
  A: (x) => `M${x - 0.6} 16.5L${x + 3} 7.5L${x + 6.6} 16.5M${x + 0.7} 13.6H${x + 5.3}`,
  B: (x) => `M${x} 16.5V7.5H${x + 3.8}L${x + 5.4} 9V10.5L${x + 4} 12H${x}M${x + 4} 12L${x + 5.8} 13.5V15L${x + 4.2} 16.5H${x}`,
  X: (x) => `M${x - 0.4} 7.5L${x + 6.4} 16.5M${x + 6.4} 7.5L${x - 0.4} 16.5`,
  Y: (x) => `M${x - 0.6} 7.5L${x + 3} 12.4L${x + 6.6} 7.5M${x + 3} 12.4V16.5`,
  L: (x) => `M${x + 0.3} 7.5V16.5H${x + 5.6}`,
  R: (x) => `M${x} 16.5V7.5H${x + 4}L${x + 5.5} 9V10.8L${x + 4} 12.3H${x}M${x + 3} 12.3L${x + 5.7} 16.5`,
  S: (x) => `M${x + 5.5} 9L${x + 4} 7.5H${x + 1.5}L${x} 9V10.4L${x + 1.4} 12H${x + 4}L${x + 5.5} 13.5V15L${x + 4} 16.5H${x + 1.4}L${x - 0.1} 15`,
  T: (x) => `M${x - 0.4} 7.5H${x + 6.2}M${x + 2.9} 7.5V16.5`,
  1: (x) => `M${x + 1} 9.4L${x + 3.2} 7.5V16.5`,
  2: (x) => `M${x} 9.2L${x + 1.6} 7.5H${x + 4}L${x + 5.5} 9V10.6L${x} 16.5H${x + 5.7}`,
  3: (x) => `M${x} 7.5H${x + 5.3}L${x + 2.7} 11H${x + 3.9}L${x + 5.5} 12.6V15L${x + 4} 16.5H${x + 1.3}L${x - 0.1} 15.2`,
};
const letter = (c: string, x = 9): string => LETTER[c]!(x);
const face = (inside: string): PadIcon => ({ d: RING + inside, w: 24 });
const wide = (box: string, text: string): PadIcon => ({ d: box + letter(text[0]!, 8.5) + letter(text[1]!, 19.5), w: 34 });
const cross = (inside = ''): PadIcon => ({ d: PLUS + inside, w: 24 });

const SHARED = {
  dpad: cross(),
  // the arm that is pressed is filled
  up: cross('M11 3V9M13 3V9'),
  down: cross('M11 15V21M13 15V21'),
  left: cross('M3 11H9M3 13H9'),
  right: cross('M15 11H21M15 13H21'),
  lstick: face(letter('L', 9.4)),
  rstick: face(letter('R', 9.4)),
} as const;

const ICONS: Readonly<Record<PadFamily, Readonly<Record<PadGlyphId, PadIcon>>>> = {
  xbox: {
    ...SHARED,
    a: face(letter('A')), b: face(letter('B', 9.4)), x: face(letter('X')), y: face(letter('Y')),
    lb: wide(SHOULDER, 'LB'), rb: wide(SHOULDER, 'RB'), lt: wide(TRIGGER, 'LT'), rt: wide(TRIGGER, 'RT'),
    ls: wide(STICK_PRESS, 'LS'), rs: wide(STICK_PRESS, 'RS'),
    back: face('M7.6 8H13V13H7.6ZM11 13V16H16.4V11H13'),
    start: face('M7.8 8.4H16.2M7.8 12H16.2M7.8 15.6H16.2'),
  },
  playstation: {
    ...SHARED,
    a: face('M8 8L16 16M16 8L8 16'), b: face('M12 7.4A4.6 4.6 0 1 1 12 16.6A4.6 4.6 0 1 1 12 7.4Z'), x: face('M8.2 8.2H15.8V15.8H8.2Z'), y: face('M12 6.8L16.8 15H7.2Z'),
    lb: wide(SHOULDER, 'L1'), rb: wide(SHOULDER, 'R1'), lt: wide(TRIGGER, 'L2'), rt: wide(TRIGGER, 'R2'),
    ls: wide(STICK_PRESS, 'L3'), rs: wide(STICK_PRESS, 'R3'),
    back: { d: 'M6 2H18V22H6ZM12 7V11.4M8.8 9L10.4 12M15.2 9L13.6 12M9 16H15', w: 24 },
    start: { d: 'M6 2H18V22H6ZM9 8H15M9 12H15M9 16H15', w: 24 },
  },
};

export const padIcon = (family: PadFamily, id: PadGlyphId): PadIcon => ICONS[family][id];

const SHARED_WORDS = { dpad: 'D-pad', up: 'D-pad up', down: 'D-pad down', left: 'D-pad left', right: 'D-pad right', lstick: 'Left stick', rstick: 'Right stick' } as const;
const WORDS: Readonly<Record<PadFamily, Readonly<Record<PadGlyphId, string>>>> = {
  xbox: { ...SHARED_WORDS, a: 'A', b: 'B', x: 'X', y: 'Y', lb: 'LB', rb: 'RB', lt: 'LT', rt: 'RT', back: 'View', start: 'Menu', ls: 'Left stick press', rs: 'Right stick press' },
  playstation: { ...SHARED_WORDS, a: 'Cross', b: 'Circle', x: 'Square', y: 'Triangle', lb: 'L1', rb: 'R1', lt: 'L2', rt: 'R2', back: 'Create', start: 'Options', ls: 'L3', rs: 'R3' },
};

export const padWord = (family: PadFamily, id: PadGlyphId): string => WORDS[family][id];

/** The button behind a key's action; null when the pad reaches it another way (the menu, the focus). */
export function buttonFor(action: InputAction | PadAction, binds = usePadSettings.getState().binds): PadGlyphId | null {
  switch (action) {
    case 'pause': return 'start';
    case 'forward': return 'lstick';
    case 'cycleOrb': return binds.fieldPower;
    // only inside a conversation, where the face buttons are free
    case 'pushToTalk': return 'y';
    default: return action in DEFAULT_PAD_BINDS ? binds[action as PadAction] : null;
  }
}

/** What the world's prompt draws on its chip (`HudWriter`): the interact button, or null for the key. The same object every time. */
export function padPromptIcon(): PadIcon | null {
  if (!padInHand()) return null;
  const id = buttonFor('interact');
  return id === null ? null : padIcon(familyNow(), id);
}

/** What a finger presses for it, by the name on the glass (touch/TouchControls.tsx). */
const TOUCH_WORDS: Readonly<Partial<Record<InputAction | PadAction, string>>> = { interact: 'the orange button', jump: 'Jump', sneak: 'Creep', run: 'Run', bike: 'Ride', throwOrb: 'Throw', fieldPower: 'Power', leadStrike: 'Strike', buddyTalk: 'Talk', chat: 'Chat', pause: 'Menu', map: 'the small map' };

/** The key or the button for an action, whichever is in use, for a sentence on the screen. */
export const keyWord = (action: InputAction): string => padWordFor(action) ?? keyGlyph(useSettingsStore.getState().keybinds[action][0]);

/** The pad's name for an action, or the glass's, for a sentence ("Press A to ..."); null while the keyboard is in use or it has none. */
export function padWordFor(action: InputAction | PadAction): string | null {
  if (touchInHand()) return TOUCH_WORDS[action] ?? null;
  if (!padInHand()) return null;
  const id = buttonFor(action);
  return id === null ? null : padWord(familyNow(), id);
}
