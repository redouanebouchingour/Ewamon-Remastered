/**
 * How long a turn takes to watch: up to four moves in doubles, so what stands between them is shorter (`DOUBLES_PACE`). Played over random
 * teams with the core's own choices, against the same in singles; every line that singles would write is still written.
 */
import { expect, it } from 'vitest';
import { createContentIndex, SPECIES } from '@ewa/content';
import { chooseNpcAction, chooseNpcDoubles, createBattle, createRng, projectBattler, resolveTurn } from '@ewa/core';
import { createMoveAnimRegistry } from '../src/battle/moveAnims';
import { buildTimeline } from '../src/battle/timeline';
import type { TimelineCtx } from '../src/battle/timeline';
const content = createContentIndex(); const reg = createMoveAnimRegistry(content.moves);
let n = 0;
const creature = (id: string, level: number) => { const sp = content.species(id); const c = { id: `c${++n}`, ownerId: null, speciesId: id, nickname: null, level, exp: level ** 3, hp: 1, moves: sp.moves.map((m) => ({ id: m, pp: 30, ppMax: 30 })), status: [], ability: sp.abilities[0]!, heldItem: null, variantKey: 'normal' as const, isAlpha: false, caughtAt: null, ribbons: [], favorite: false, locked: false }; return { ...c, hp: projectBattler({ ...c, hp: 9999 } as never, content).maxHp } as never; };
/** Median and 90th percentile (ms) of a turn, and the mean per move used. */
function tempo(slots: 1 | 2, battles: number): { median: number; p90: number; perMove: number } {
  const rng = createRng('tempo'); const pick = (): string => SPECIES[rng.int(SPECIES.length)]!.id;
  const ms: number[] = []; let moves = 0;
  for (let b = 0; b < battles; b++) {
    const side = (kind: string) => ({ kind, party: [0, 1, 2, 3].map(() => projectBattler(creature(pick(), 50), content)), active: 0, trainerId: kind, canFlee: false, canCatch: false });
    let st = createBattle({ id: 'b', format: 'trainer', zoneId: 'mirevale', terrain: 'grove', seed: `s${b}`, ...(slots === 2 ? { slots: 2 } : {}), sides: [side('player'), side('npc')] } as never, content).state;
    for (let t = 0; t < 12 && st.ended === null; t++) {
      const from = st; const need = st.sides[0].mustSwitch || st.sides[1].mustSwitch;
      const of = (s: 0 | 1): unknown => (need && !from.sides[s].mustSwitch ? null : slots === 2 ? chooseNpcDoubles(from, s, content, rng) : chooseNpcAction(from, s, content, rng));
      const r = resolveTurn(from, [of(0), of(1)] as never, content); st = r.state;
      if (need) continue;
      const ctx: TimelineCtx = {
        content, registry: reg, reduced: false, speciesOf: (x) => from.sides[x.side].party[x.slot]!.creature.speciesId, maxHpOf: (x) => from.sides[x.side].party[x.slot]!.maxHp,
        activeOf: (s) => from.sides[s].active, ...(slots === 2 ? { activesOf: (s: 0 | 1) => from.sides[s].actives! } : {}),
      };
      ms.push(buildTimeline(r.events, ctx).durationMs); moves += r.events.filter((e) => e.t === 'moveUsed').length;
    }
  }
  ms.sort((a, b) => a - b);
  return { median: ms[ms.length >> 1]!, p90: ms[Math.floor(ms.length * 0.9)]!, perMove: ms.reduce((a, b) => a + b, 0) / moves };
}

it('a doubles turn moves on faster than two singles turns, and is over in about five seconds', () => {
  const one = tempo(1, 15); const two = tempo(2, 15);
  expect(two.perMove).toBeLessThan(one.perMove);
  expect(two.median).toBeLessThan(5500);
  expect(two.p90).toBeLessThan(8000);
}, 60_000);
