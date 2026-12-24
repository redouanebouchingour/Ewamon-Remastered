/**
 * Settings, Controls: the controller. What is plugged in, how the camera turns, rumble, which button pictures, and the
 * layout: choose an action, press the button it should have. The button's old action takes the other one in exchange.
 */
import { useEffect, useState } from 'react';
import { useEffectiveSettings } from '../state/applySettings';
import { Button } from '../ui/Button';
import { cx } from '../ui/cx';
import { Segmented } from '../ui/Field';
import { Slider } from '../ui/Slider';
import { Toggle } from '../ui/Toggle';
import { capturePad } from './driver';
import { PadGlyph } from './KeyCap';
import { padWord } from './glyphs';
import type { PadGlyphId } from './glyphs';
import { PAD_ACTIONS, PAD_ACTION_LABEL } from './layout';
import type { PadAction } from './layout';
import { BUZZ, rumble } from './rumble';
import { LOOK_SPEED, usePadSettings, usePadStore } from './store';
import type { PadFamily, PadSettings } from './store';
import s from './ControllerSection.module.css';

const PICTURES: readonly { readonly value: PadSettings['pictures']; readonly label: string }[] = [
  { value: 'auto', label: 'Auto' }, { value: 'xbox', label: 'Xbox' }, { value: 'playstation', label: 'PlayStation' },
];
/** A rebind nobody finishes gives the pad back. */
const WAIT_MS = 6000;

/** The part of the layout that never changes. */
const FIXED: readonly (readonly [readonly PadGlyphId[], string])[] = [
  [['lstick'], 'Walk. Push it all the way to run. In menus it moves the focus, like the D-pad.'],
  [['rstick'], 'Turn and tilt the camera, aim an orb, scroll a page.'],
  [['start'], 'The menu, and from the menu back to the world.'],
  [['a', 'b'], 'In menus and battles: choose, and back.'],
  [['lb', 'rb'], 'In menus: the next tab, or the next part of the page.'],
  [['lt', 'rt'], 'In menus: the next panel, or the next Dex entry.'],
  [['x'], 'In the party: hold it and press left or right to move a creature.'],
  [['y', 'x'], 'In battle: Majin or Tenjin, and Gigantify.'],
  [['rs'], 'In battle: the emote wheel.'],
];

function Layout({ family }: { readonly family: PadFamily }) {
  const binds = usePadSettings((st) => st.binds);
  const { bind, clear, resetBinds } = usePadSettings.getState();
  const [asking, setAsking] = useState<PadAction | null>(null);
  const [note, setNote] = useState('');

  useEffect(() => {
    if (asking === null) return;
    const done = (text = ''): void => {
      setAsking(null);
      setNote(text);
    };
    const off = capturePad((b) => {
      if (b === 'start') return done(`${padWord(family, 'start')} always opens the menu.`);
      if (usePadSettings.getState().binds[asking] === b) clear(asking);
      else bind(asking, b);
      done();
    });
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      done();
    };
    window.addEventListener('keydown', onKey, true);
    const t = setTimeout(done, WAIT_MS);
    return () => {
      off();
      window.removeEventListener('keydown', onKey, true);
      clearTimeout(t);
    };
  }, [asking, family, bind, clear]);

  return (
    <>
      <div className={s.row}>
        <p className={s.hint}>Choose an action, then press a button on the controller. Press the button it already has to take it off.</p>
        <Button size="sm" variant="ghost" icon="refresh" onClick={resetBinds}>
          Reset the buttons
        </Button>
      </div>
      <p className={s.note} role="status">
        {note}
      </p>
      <ul className={s.binds} aria-label="Controller buttons">
        {PAD_ACTIONS.map((a) => {
          const b = binds[a];
          const on = asking === a;
          return (
            <li key={a} className={s.bind}>
              <span className={s.action}>{PAD_ACTION_LABEL[a]}</span>
              <button
                type="button" className={cx(s.button, on && s.asking, b === null && s.none)} data-testid={`pad-bind-${a}`} aria-label={`${PAD_ACTION_LABEL[a]}: ${b === null ? 'no button' : padWord(family, b)}`}
                onClick={() => setAsking(on ? null : a)}
              >
                {on ? 'Press a button' : b === null ? 'None' : <PadGlyph id={b} family={family} />}
              </button>
            </li>
          );
        })}
      </ul>
      <dl className={s.fixed}>
        {FIXED.map(([ids, text]) => (
          <div key={text}>
            <dt>
              {ids.map((id) => (
                <PadGlyph key={id} id={id} family={family} />
              ))}
            </dt>
            <dd>{text}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}

export function ControllerSection() {
  const name = usePadStore((st) => st.name);
  const unknown = usePadStore((st) => st.unknown);
  const seen = usePadStore((st) => st.family);
  const st = usePadSettings();
  const { reduced } = useEffectiveSettings();
  const family = st.pictures === 'auto' ? seen : st.pictures;
  return (
    <section className={s.section} aria-label="Controller" data-testid="controller-section">
      <header className={s.head}>
        <h3 className={s.title}>Controller</h3>
        <p className={s.state} data-testid="controller-state">
          {name ?? (unknown ? 'This browser does not know the layout of your controller. Chrome and Edge know most of them.' : 'None yet. Plug one in and press a button on it.')}
        </p>
      </header>
      <Slider label="Camera speed" value={st.lookSpeed} min={LOOK_SPEED.min} max={LOOK_SPEED.max} step={LOOK_SPEED.step} format={(v) => `${Math.round(v * 100)}%`} onChange={(lookSpeed) => st.patch({ lookSpeed })} />
      <Toggle label="Invert up and down" description="Push the right stick up to look down." checked={st.invertY} onChange={(invertY) => st.patch({ invertY })} />
      <Toggle
        label="Rumble" description={reduced ? 'Off while reduced motion is on.' : 'A short, light shake on a hit, a catch and a new level.'} checked={st.rumble && !reduced} disabled={reduced}
        onChange={(on) => {
          st.patch({ rumble: on });
          if (on) rumble(BUZZ['hit_super']!);
        }}
      />
      <div className={s.row}>
        <p className={s.label}>Button pictures</p>
        <Segmented label="Button pictures" value={st.pictures} options={PICTURES} onChange={(pictures) => st.patch({ pictures })} />
      </div>
      <Layout family={family} />
    </section>
  );
}
