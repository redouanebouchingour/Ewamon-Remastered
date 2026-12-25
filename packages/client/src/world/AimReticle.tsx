/**
 * Ewa Utopia's aimed throw (SPEC §20.4.15): the reticle while the throw key is held. A crosshair in the middle of the
 * screen; under it the roamer the arc meets (sprite, name, level, hp) with the chance this orb holds it and what it
 * knows ("From behind x2.5"); below, the orb in hand with its count and the keys (release to throw, the wheel or the
 * orb key for another orb, a right click to put it away). Broadcast look: black slabs, hairlines, condensed uppercase;
 * the chance in white, amber or gold (no green). Fed by `useThrowUiStore` (written only on a change).
 */
import { useSettingsStore } from '../state/settings';
import { chanceBand, chanceText, useThrowUiStore } from '../state/throwUi';
import { CreatureSprite } from '../ui/CreatureSprite';
import { KeyCap, PadCap } from '../pad/KeyCap';
import { usePadLook, useTouchInHand } from '../pad/store';
import { HpBar } from '../ui/HpBar';
import { ItemGlyph } from '../ui/ItemGlyph';
import s from './AimReticle.module.css';

const keyLabel = (code: string | undefined, fallback: string): string => (code ?? fallback).replace(/^Key|^Digit/, '');

export function AimReticle() {
  const aim = useThrowUiStore((st) => st.aim);
  const throwKey = useSettingsStore((st) => keyLabel(st.keybinds.throwOrb[0], 'KeyO'));
  const cycleKey = useSettingsStore((st) => keyLabel(st.keybinds.cycleOrb[0], 'KeyU'));
  const strikeKey = useSettingsStore((st) => keyLabel(st.keybinds.leadStrike[0], 'KeyX'));
  const pad = usePadLook() !== null;
  // the buttons on the glass say it (touch/TouchControls.tsx)
  const touch = useTouchInHand();
  if (aim === null) return null;
  const t = aim.target;
  const band = t === null ? 'none' : t.tooStrong ? 'strong' : chanceBand(t.chance);
  return (
    <div className={s.root} data-testid="aim-reticle" data-band={band}>
      <div className={s.cross} aria-hidden="true">
        <span className={s.ring} />
        <span className={s.dot} />
      </div>
      {t !== null && (
        <section className={s.target} data-testid="aim-target">
          <CreatureSprite speciesId={t.speciesId} size="sm" shiny={t.isShiny} className={s.sprite} />
          <div className={s.who}>
            <span className={s.name}>
              {t.isShiny && <span className={s.mark}>Shiny</span>}
              {t.isAlpha && <span className={s.mark}>Alpha</span>}
              {t.name}
            </span>
            <span className={s.level}>Lv {t.level}</span>
            <HpBar hp={Math.round(t.hp * 100)} maxHp={100} size="sm" animateMs={250} className={s.hp} />
          </div>
          <div className={s.odds}>
            <span className={s.chance} data-testid="aim-chance">{t.tooStrong ? 'Too strong' : chanceText(t.chance)}</span>
            <span className={s.bonus}>{t.tooStrong ? 'Earn more badges first' : t.bonus}</span>
          </div>
        </section>
      )}
      <footer className={s.orb}>
        {aim.orbId !== '' && <ItemGlyph id={aim.orbId} kind="orb" />}
        <span className={s.orbName}>{aim.orbName}</span>
        <span className={s.count}>x{aim.orbCount}</span>
        {touch ? null : pad ? (
          <span className={s.keys}>
            <kbd className={s.key}><PadCap action="run" /></kbd> throw
            {aim.kinds > 1 && (<><kbd className={s.key}><KeyCap action="cycleOrb" /></kbd> orb</>)}
            <kbd className={s.key}><KeyCap action="leadStrike" /></kbd> lead attacks
            <kbd className={s.key}><PadCap action="sneak" /></kbd> cancel
          </span>
        ) : (
          <span className={s.keys}>
            <kbd className={s.key}>{throwKey}</kbd> release to throw
            {aim.kinds > 1 && (<><kbd className={s.key}>{cycleKey}</kbd> or wheel: orb</>)}
            <kbd className={s.key}>{strikeKey}</kbd> lead attacks
            <kbd className={s.key}>RMB</kbd> cancel
          </span>
        )}
      </footer>
      {aim.blocked !== '' && <p className={s.blocked}>{aim.blocked}</p>}
    </div>
  );
}
