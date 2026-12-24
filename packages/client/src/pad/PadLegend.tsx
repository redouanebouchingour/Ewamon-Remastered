/**
 * The buttons that work right now, in the corner while a controller is in use (the driver says where the player is). A
 * battle names its own in its ticker, and the live world in the strip at the bottom (`PadWorldKeys`).
 */
import { padIcon } from './glyphs';
import type { PadGlyphId } from './glyphs';
import { PadCap, PadGlyph } from './KeyCap';
import type { PadAction } from './layout';
import { usePadLook, usePadSettings, usePadStore } from './store';
import type { PadPlace } from './store';
import s from './PadLegend.module.css';

type Hint = readonly [buttons: readonly PadGlyphId[], does: string];
const CHOOSE: Hint = [['a'], 'Choose'];
const BACK: Hint = [['b'], 'Back'];

function hintsFor(place: PadPlace, tabs: boolean, cards: PadGlyphId | null): readonly Hint[] {
  const sides: Hint = [['lb', 'rb'], tabs ? 'Tabs' : 'Next part'];
  switch (place) {
    case 'typing': return [[['a'], 'Send'], [['b'], 'Leave the field']];
    case 'panel': return [CHOOSE, BACK, sides, [['lt', 'rt'], 'Next panel']];
    case 'dialog': return [CHOOSE, BACK, ...(tabs ? [sides] : [])];
    case 'page': return [CHOOSE];
    case 'talk': return [[['a'], 'Go on'], [['dpad'], 'Other answers'], BACK];
    case 'photo': return [[['rstick'], 'Turn'], [['lstick'], 'Move'], [['lt', 'rt'], 'Down, up'], [['x'], 'Picture'], [['dpad'], 'Controls'], [['y'], 'Hide them'], [['b'], 'Leave']];
    case 'cards': return [CHOOSE, [['b'], 'Put away']];
    case 'waiting-card': return cards === null ? [] : [[[cards], 'Answer the card']];
  }
}

export function PadLegend() {
  const family = usePadLook();
  const place = usePadStore((st) => st.place);
  const tabs = usePadStore((st) => st.tabs);
  const cards = usePadSettings((st) => st.binds.cards);
  if (family === null || place === null) return null;
  const hints = hintsFor(place, tabs, cards);
  if (hints.length === 0) return null;
  return (
    <aside className={s.legend} aria-label="Controller buttons" data-testid="pad-legend" data-place={place}>
      {place === 'typing' && (
        <span className={s.type} role="status">
          Type on your keyboard
        </span>
      )}
      {hints.map(([buttons, does]) => (
        <span key={does} className={s.hint}>
          {buttons.map((b) => (
            <kbd key={b} className={s.key} data-wide={padIcon(family, b).w > 24 || undefined}>
              <PadGlyph id={b} family={family} />
            </kbd>
          ))}
          {does}
        </span>
      ))}
    </aside>
  );
}

const WORLD: readonly (readonly [PadAction, string])[] = [['emotes', 'Emotes'], ['viewMode', 'View'], ['map', 'Map']];

/** The strip under the bare world while a controller is in use: spans for the shell's own strip. */
export function PadWorldKeys() {
  const family = usePadLook();
  const binds = usePadSettings((st) => st.binds);
  if (family === null) return null;
  return (
    <>
      {WORLD.filter(([a]) => binds[a] !== null).map(([a, label]) => (
        <span key={a}>
          <kbd>
            <PadCap action={a} />
          </kbd>
          {label}
        </span>
      ))}
      <span>
        <kbd>
          <PadGlyph id="start" family={family} />
        </kbd>
        Menu
      </span>
    </>
  );
}
