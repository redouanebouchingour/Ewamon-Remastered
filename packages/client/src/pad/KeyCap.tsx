/**
 * What stands on a key chip: `<kbd><KeyCap action="map" /></kbd>`. The keyboard's key while keys are in use; the moment a
 * controller is used, the button that does the same. An action without a button leaves the chip empty, and `global.css`
 * takes an empty chip off the screen (as it does the plain number keys of a list: a pad walks to the option instead).
 */
import { useSettingsStore } from '../state/settings';
import type { InputAction } from '../state/settings';
import { keyGlyph } from '../ui/keyGlyph';
import { ICON_H, ICON_STROKE, buttonFor, padIcon, padWord } from './glyphs';
import type { PadGlyphId } from './glyphs';
import type { PadAction } from './layout';
import { usePadLook, usePadSettings, useTouchInHand } from './store';
import type { PadFamily } from './store';
import s from './KeyCap.module.css';

export function PadGlyph({ id, family }: { readonly id: PadGlyphId; readonly family: PadFamily }) {
  const icon = padIcon(family, id);
  return (
    <svg className={s.glyph} viewBox={`0 0 ${icon.w} ${ICON_H}`} role="img" aria-label={padWord(family, id)} data-pad={id}>
      <path d={icon.d} fill="none" stroke="currentColor" strokeWidth={ICON_STROKE} />
    </svg>
  );
}

/** Keys that menus and battles write out themselves. */
const FIXED: Readonly<Record<string, PadGlyphId>> = { Enter: 'a', Space: 'a', Esc: 'b', Arrows: 'dpad' };
/** ... and in a battle, where the face buttons are free: the two transformations, and the emote wheel. */
const BATTLE: Readonly<Record<string, PadGlyphId>> = { T: 'y', X: 'x', G: 'rs' };

export interface KeyCapProps {
  /** the key bound to this action, and the button */
  readonly action?: InputAction | undefined;
  /** or a fixed key, as it is written ("Enter", "1–4") */
  readonly k?: string;
  readonly battle?: boolean;
  /** the pad's button when it is not the action's own; null = none */
  readonly pad?: PadGlyphId | null;
}

/** The button for a fixed key. A range of numbers is a list: A chooses what has the focus. */
function fixedButton(k: string, battle: boolean): PadGlyphId | null {
  if (/^1(–\d)?$/.test(k)) return battle ? 'a' : null;
  return (battle ? BATTLE[k] : undefined) ?? FIXED[k] ?? null;
}

export function KeyCap({ action, k, battle = false, pad }: KeyCapProps) {
  const family = usePadLook();
  const binds = usePadSettings((st) => st.binds);
  const code = useSettingsStore((st) => (action === undefined ? undefined : st.keybinds[action][0]));
  const touch = useTouchInHand();
  // nothing to press: the chip is empty and leaves the screen (global.css); what it names is a thing to tap
  if (touch) return null;
  if (family === null) return <>{k ?? keyGlyph(code)}</>;
  const id = pad !== undefined ? pad : action !== undefined ? buttonFor(action, binds) : k !== undefined ? fixedButton(k, battle) : null;
  return id === null ? null : <PadGlyph id={id} family={family} />;
}

/** The button of a pad-only action (zoom, the cards), for the legends. */
export function PadCap({ action }: { readonly action: PadAction }) {
  const family = usePadLook();
  const id = usePadSettings((st) => st.binds[action]);
  return family === null || id === null ? null : <PadGlyph id={id} family={family} />;
}
