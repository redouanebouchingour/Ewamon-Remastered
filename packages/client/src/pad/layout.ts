/**
 * The controller's buttons and what they do in the world. The buttons carry the Xbox names of the browser's "standard"
 * mapping, by place: `a` is the lower face button (Cross on a PlayStation pad). A world action that also has a key
 * carries that key's name (`InputAction`), so a key chip finds its button in the same table.
 *
 * Menus are fixed (`driver.ts`): A chooses, B goes back, LB / RB tabs, LT / RT the next panel. Menu (Start) is never
 * rebound, so no layout can lock a player out of the settings.
 */
import type { InputAction } from '../state/settings';

/** In the order of `Gamepad.buttons` under the standard mapping. */
export const PAD_BUTTONS = ['a', 'b', 'x', 'y', 'lb', 'rb', 'lt', 'rt', 'back', 'start', 'ls', 'rs', 'up', 'down', 'left', 'right'] as const;
export type PadButton = (typeof PAD_BUTTONS)[number];

export type PadAction =
  | Extract<InputAction, 'interact' | 'jump' | 'run' | 'sneak' | 'bike' | 'fieldPower' | 'leadStrike' | 'throwOrb' | 'viewMode' | 'buddyTalk' | 'map' | 'party' | 'bag' | 'box' | 'journal' | 'photoMode' | 'chat' | 'challenge'>
  | 'zoomIn' | 'zoomOut' | 'emotes' | 'cards';

export type PadBinds = Readonly<Record<PadAction, PadButton | null>>;

export const DEFAULT_PAD_BINDS: PadBinds = {
  interact: 'a',
  sneak: 'b',
  jump: 'x',
  bike: 'y',
  fieldPower: 'lb',
  leadStrike: 'rb',
  throwOrb: 'lt',
  run: 'rt',
  viewMode: 'rs',
  cards: 'ls',
  zoomIn: 'up',
  zoomOut: 'down',
  emotes: 'left',
  buddyTalk: 'right',
  map: 'back',
  // reached through the menu; a player may give them a button
  party: null,
  bag: null,
  box: null,
  journal: null,
  photoMode: null,
  chat: null,
  challenge: null,
};

export const PAD_ACTIONS = Object.keys(DEFAULT_PAD_BINDS) as PadAction[];

export const PAD_ACTION_LABEL: Readonly<Record<PadAction, string>> = {
  interact: 'Talk, open, pick up',
  sneak: 'Sneak (hold), sink in flight, put the orb away',
  jump: 'Jump, take off, climb (hold)',
  bike: 'Bicycle, ride your Ewamon',
  fieldPower: 'Field power, another orb while aiming',
  leadStrike: 'Your lead attacks',
  throwOrb: 'Aim an orb (hold)',
  run: 'Run (hold), throw while aiming',
  viewMode: 'Change the camera view',
  cards: 'Answer a card on the screen',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  emotes: 'Emote wheel',
  buddyTalk: 'Talk to your lead Ewamon',
  map: 'World map',
  party: 'Party',
  bag: 'Bag',
  box: 'Box',
  journal: 'Dex',
  photoMode: 'Photo mode',
  chat: 'World chat',
  challenge: 'Challenge the trainer nearby',
};

/** Menu (Start) opens the menu whatever the layout. */
export const isPadBindable = (b: PadButton): boolean => b !== 'start';

/** What `button` does in the world; null when nothing. */
export function padActionOf(binds: PadBinds, button: PadButton): PadAction | null {
  for (const a of PAD_ACTIONS) if (binds[a] === button) return a;
  return null;
}

/** `action` on `button`; the action that had it takes the old button in exchange, so none is lost by accident. */
export function bindPad(binds: PadBinds, action: PadAction, button: PadButton): PadBinds {
  if (!isPadBindable(button)) return binds;
  const other = padActionOf(binds, button);
  if (other === action) return binds;
  return { ...binds, ...(other !== null ? { [other]: binds[action] } : {}), [action]: button };
}
