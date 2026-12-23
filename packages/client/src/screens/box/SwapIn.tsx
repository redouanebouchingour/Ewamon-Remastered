/** A full party: the six members as buttons, one press swaps that one for the selected box creature. */
import { useId } from 'react';
import type { CreatureInstance } from '@ewa/core';
import { displayName, wornForm } from '../../data/content';
import { CreatureSprite } from '../../ui/CreatureSprite';
import l from '../layout.module.css';
import s from './SwapIn.module.css';

export function SwapIn({ party, onSwap }: { readonly party: readonly CreatureInstance[]; readonly onSwap: (partyId: string) => void }) {
  const id = useId();
  return (
    <div className={s.swap} role="group" aria-labelledby={id}>
      <span id={id} className={l.sectionTitle}>
        Swap in for
      </span>
      <div className={s.members}>
        {party.map((c) => (
          <button key={c.id} type="button" className={s.member} aria-label={`Swap in for ${displayName(c)}, level ${c.level}`} title={`${displayName(c)} · Lv ${c.level}`} onClick={() => onSwap(c.id)}>
            <CreatureSprite speciesId={c.speciesId} form={wornForm(c)?.id ?? null} shiny={c.isShiny === true} size="sm" />
          </button>
        ))}
      </div>
    </div>
  );
}
