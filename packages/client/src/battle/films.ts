/**
 * What a battle needs for the films of its signature moves (signatures.ts, render stage/films/): which films to build, and the 3D
 * bodies they show whatever "Ewamons in battle" says: of those who know one, and after them of whoever may stand across from them.
 * Asked for with the teams, so the first use never waits.
 */
import { formsOf } from '@ewa/core';
import type { BattleState } from '@ewa/core';
import { battleModelOrder, battleSpriteIds, species } from '../data/content';
import { signatureOf } from './signatures';

export function filmsFor(st: Pick<BattleState, 'sides'>): { readonly fx: string[]; readonly bodies: string[] } {
  const fx = new Set<string>(); const bodies = new Set<string>();
  // those on the field first: theirs are built first
  for (const front of [true, false]) {
    for (const side of st.sides) {
      const out = new Set<number>(side.actives ?? [side.active]);
      side.party.forEach((b, i) => {
        if (out.has(i) !== front) return;
        const sp = species(b.creature.speciesId);
        // a battle form may bring a signature of its own (Hollowmane's Rage Form)
        const moves = [...b.creature.moves.map((m) => m.id), ...(sp === undefined ? [] : formsOf(sp).flatMap((f) => (f.signatureMove === undefined ? [] : [f.signatureMove.move])))];
        const own = moves.map((m) => signatureOf(m)?.fx).filter((x) => x !== undefined);
        if (own.length === 0) return;
        for (const x of own) fx.add(x);
        for (const id of battleSpriteIds(b.creature.speciesId)) bodies.add(id);
      });
    }
  }
  if (fx.size > 0) for (const id of battleModelOrder(st)) bodies.add(id);
  return { fx: [...fx], bodies: [...bodies] };
}
