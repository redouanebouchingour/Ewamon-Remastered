/**
 * One card at a time over the world (SPEC §20.9.2i). Every card that comes by itself asks for the turn while it has something
 * to say; the most important one gets it, the others wait. None is shown while a town's name is on the screen: the name goes first.
 */
import { useEffect } from 'react';
import { create } from 'zustand';

/** The most important first. */
export const CARD_ORDER = ['catch', 'moment', 'welcome', 'tutorial', 'band', 'picture'] as const;
export type CardId = (typeof CARD_ORDER)[number];

interface CardTurns {
  readonly waiting: readonly CardId[];
  /** the zone's name is being shown (SceneDirector) */
  readonly banner: boolean;
}

export const useCardTurns = create<CardTurns>()(() => ({ waiting: [], banner: false }));

export const setZoneBanner = (banner: boolean): void => {
  if (useCardTurns.getState().banner !== banner) useCardTurns.setState({ banner });
};

export function cardOnTurn(st: CardTurns): CardId | null {
  if (st.banner) return null;
  return CARD_ORDER.find((id) => st.waiting.includes(id)) ?? null;
}

/** True while card `id` may be on the screen; `wants`: it has something to say and the world is quiet enough for it. */
export function useCardTurn(id: CardId, wants: boolean): boolean {
  useEffect(() => {
    if (!wants) return;
    useCardTurns.setState((st) => ({ waiting: [...st.waiting, id] }));
    return () => useCardTurns.setState((st) => ({ waiting: st.waiting.filter((w) => w !== id) }));
  }, [id, wants]);
  return useCardTurns((st) => cardOnTurn(st) === id) && wants;
}
