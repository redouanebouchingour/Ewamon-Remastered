/**
 * Ewa Utopia's thrown orb (SPEC §20.4.15): the card a catch in the open earns, as the orb's star burst goes up. The
 * creature's sprite large, "Caught", its name and level, shiny and alpha marks, where it went (the party or a box) and
 * whether it is new in the Dex; it leaves by itself after `CARD_MS` or on a click. Broadcast look: a black slab with a
 * hairline and a gold eyebrow (the catch's colour), condensed uppercase, real sprites. Fed by `useThrowUiStore.card`.
 */
import { useEffect } from 'react';
import { useThrowUiStore } from '../state/throwUi';
import { useCardTurn } from '../state/cards';
import { CreatureSprite } from '../ui/CreatureSprite';
import s from './CatchCard.module.css';

/** How long the card stays (ms). */
export const CARD_MS = 4200;

export function CatchCard() {
  const card = useThrowUiStore((st) => st.card);
  const setCard = useThrowUiStore((st) => st.setCard);
  useCardTurn('catch', card !== null);
  useEffect(() => {
    if (card === null) return;
    const left = Math.max(0, CARD_MS - (performance.now() - card.at));
    const id = window.setTimeout(() => {
      if (useThrowUiStore.getState().card === card) setCard(null);
    }, left);
    return () => window.clearTimeout(id);
  }, [card, setCard]);
  if (card === null) return null;
  return (
    <aside className={s.card} data-testid="catch-card" role="status" aria-live="polite" onClick={() => setCard(null)}>
      <div className={s.art}>
        <CreatureSprite speciesId={card.speciesId} size="xl" shiny={card.isShiny} animated />
      </div>
      <div className={s.body}>
        <span className={s.eyebrow}>Caught with a {card.orbName}</span>
        <span className={s.name}>{card.name}</span>
        <span className={s.line}>
          <span>Lv {card.level}</span>
          {card.isShiny && <span className={s.mark}>Shiny</span>}
          {card.isAlpha && <span className={s.mark}>Alpha</span>}
          {card.newDex && <span className={s.fresh} data-testid="catch-card-new">New in the Dex</span>}
        </span>
        <span className={s.where}>{card.placement === 'party' ? 'Joined your party' : card.placement === 'box' ? 'Sent to your box' : 'Caught'}</span>
      </div>
    </aside>
  );
}
