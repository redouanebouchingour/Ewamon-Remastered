/**
 * Followers with field powers (SPEC §3.18, §20.4.8): the hint chip over the world. When the lead changed (or the world
 * opened) it says who walks behind the player and what that lead can do here: one line per power, its type icon, the label
 * and the zone's own hint (dimmed when there is nothing for it to do in this zone), the power key on a paper chip when it
 * has one (a Psychic lead's sense). When only what it can do here changed, one short line per power with something to do.
 * After that it is gone: the world is the star. The HUD key brings all of it back. Broadcast look: a black slab with a hairline
 * under the minimap, condensed uppercase labels, type colour as the hero, no green.
 *
 * Fed by the world's `FieldPowerSystem` through `useFieldPowerStore` (written only when what it shows changes).
 */
import type { TypeName } from '@ewa/core';
import { FIELD_POWER_TEXT, FIELD_POWER_TYPE } from '@ewa/content';
import { useFieldPowerStore } from '../state/fieldPowers';
import { useQuietHud } from '../state/quietHud';
import { useFresh } from '../ui/useFresh';
import { CreatureSprite } from '../ui/CreatureSprite';
import { TypeBadge } from '../ui/TypeBadge';
import { cx } from '../ui/cx';
import { KeyCap } from '../pad/KeyCap';
import s from './FieldPowerChip.module.css';

/** How long the whole chip stays after the lead changed. */
export const CHIP_FRESH_MS = 10_000;

/** How long the short lines stay after what the lead can do here changed. */
export const CHIP_HERE_MS = 6000;

export function FieldPowerChip() {
  const lead = useFieldPowerStore((st) => st.lead);
  const enabled = useFieldPowerStore((st) => st.enabled);
  const hints = useFieldPowerStore((st) => st.hints);
  const all = useQuietHud((st) => st.all);
  const here = enabled ? hints.filter((h) => h.here) : [];
  const fresh = useFresh('lead', lead === null ? null : `${lead.speciesId}:${lead.name}`, CHIP_FRESH_MS) || all;
  const news = useFresh('lead.here', lead === null || here.length === 0 ? null : `${lead.name}:${here.map((h) => h.power).join('+')}`, CHIP_HERE_MS, !fresh);
  if (lead === null) return null;
  if (!fresh) {
    if (!news) return null;
    return (
      <aside className={cx(s.chip, s.small)} aria-label="Field powers" data-testid="field-power-chip">
        <ul className={s.powers}>
          {here.map((h) => (
            <li key={h.power} className={s.power} data-here title={h.text}>
              <TypeBadge type={FIELD_POWER_TYPE[h.power]} size="sm" compact />
              <span className={s.label}>{FIELD_POWER_TEXT[h.power].label}</span>
              {h.key !== null && <kbd className={s.key}><KeyCap action="fieldPower" /></kbd>}
            </li>
          ))}
        </ul>
      </aside>
    );
  }
  return (
    <aside className={s.chip} aria-label="Field powers" data-testid="field-power-chip">
      <div className={s.head}>
        <CreatureSprite speciesId={lead.speciesId} form={lead.form} size="sm" className={s.sprite} />
        <span className={s.lead}>
          <span className={s.eyebrow}>Walking with you</span>
          <span className={s.name}>{lead.name}</span>
        </span>
        <span className={s.types}>
          {lead.types.map((t) => (
            <TypeBadge key={t} type={t as TypeName} size="sm" compact />
          ))}
        </span>
      </div>
      {!enabled ? (
        <p className={s.none}>Field powers are resting today</p>
      ) : hints.length === 0 ? (
        <p className={s.none}>No field power. Lead with a Flying, Fire, Ground, Psychic or Water type.</p>
      ) : (
        <ul className={s.powers}>
          {hints.map((h) => (
            <li key={h.power} className={s.power} data-here={h.here || undefined} data-testid={`field-power-${h.power}`}>
              <TypeBadge type={FIELD_POWER_TYPE[h.power]} size="sm" compact />
              <span className={s.label}>{FIELD_POWER_TEXT[h.power].label}</span>
              <span className={s.text}>{h.text}</span>
              {h.key !== null && <kbd className={s.key}><KeyCap action="fieldPower" /></kbd>}
            </li>
          ))}
        </ul>
      )}
      <p className={s.talk} data-testid="field-power-talk">
        <kbd className={s.key}><KeyCap action="buddyTalk" /></kbd>
        <span>Talk with {lead.name}</span>
      </p>
    </aside>
  );
}
