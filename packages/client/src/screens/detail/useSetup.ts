/**
 * Ability and held item apply as soon as they are chosen, so no choice waits for a Save and gets lost when another
 * creature is selected. While one request runs the newest choice waits its turn (arrow keys step through a select).
 */
import { useEffect, useRef, useState } from 'react';
import type { CreatureInstance } from '@ewa/core';
import type { IntentFetcher } from '../shared';

export interface SetupChoice {
  readonly ability: string;
  /** '' = nothing held */
  readonly heldItem: string;
}

type Pick = SetupChoice & { readonly id: string };

export function useSetup(c: CreatureInstance, fetcher: IntentFetcher): { readonly value: SetupChoice; readonly busy: boolean; choose(change: Partial<SetupChoice>): void } {
  const [pick, setPick] = useState<Pick | null>(null);
  const waiting = useRef<Pick | null>(null);
  const wasBusy = useRef(false);
  const busy = fetcher.busy((p) => p.intent === 'setup' && p['id'] === c.id);
  const value: Pick = pick?.id === c.id ? pick : { id: c.id, ability: c.ability, heldItem: c.heldItem ?? '' };

  useEffect(() => {
    const settled = wasBusy.current && !busy;
    wasBusy.current = busy;
    if (!settled) return;
    const next = waiting.current;
    waiting.current = null;
    if (next !== null) fetcher.submit({ intent: 'setup', ...next });
    // answered: the creature itself shows the result, also after a refusal
    if (next?.id !== c.id) setPick(null);
  }, [busy, c.id, fetcher]);

  return {
    value,
    busy,
    choose(change) {
      const next: Pick = { ...value, ...change };
      if (next.ability === value.ability && next.heldItem === value.heldItem) return;
      setPick(next);
      if (busy) waiting.current = next;
      else fetcher.submit({ intent: 'setup', ...next });
    },
  };
}
