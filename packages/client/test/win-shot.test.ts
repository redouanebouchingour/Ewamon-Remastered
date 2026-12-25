/** The end of a won trainer battle: as long as render's shot, never the same twice running, only where it belongs, and a key passes over it. */
import { describe, expect, it } from 'vitest';
import { createContentIndex } from '@ewa/content';
import type { BattleEvent } from '@ewa/core';
import { WIN_SHOT, WIN_SHOTS } from '@ewa/render';
import { WIN_MS, pickWinShot } from '../src/battle/winShot';
import { createMoveAnimRegistry } from '../src/battle/moveAnims';
import { buildTimeline } from '../src/battle/timeline';
import type { TimelineCtx } from '../src/battle/timeline';

const content = createContentIndex();
const ctx = (o: Partial<TimelineCtx> = {}): TimelineCtx => ({ content, registry: createMoveAnimRegistry(content.moves), reduced: false, speciesOf: () => 'mossling', maxHpOf: () => 40, activeOf: () => 0, winShot: true, ...o });
const end = (winner: 0 | 1 | 'caught'): BattleEvent[] => [{ t: 'battleEnd', outcome: { winner }, turns: 3 } as BattleEvent];
const beats = (e: BattleEvent[], c: TimelineCtx): string[] => buildTimeline(e, c).frames.flatMap((f) => (f.k === 'boss' ? [f.beat] : []));

describe('a won trainer battle', () => {
  it('lasts as long as the shot', () => { expect(WIN_MS).toBe(WIN_SHOT.totalMs); });

  it('never ends the same way twice running, and every way has its turn', () => {
    const seen = Array.from({ length: 60 }, (_, i) => pickWinShot(i % 7 === 0 ? 0.1 : i % 7 === 1 ? 0.2 : 0.9));
    for (let i = 1; i < seen.length; i++) expect(seen[i], `win ${i}`).not.toBe(seen[i - 1]);
    expect(new Set(seen)).toEqual(new Set(WIN_SHOTS));
  });

  it('comes close when the winner barely made it', () => { pickWinShot(1); expect(pickWinShot(0.1)).toBe('breath'); });

  it('plays for the winner only: not for a loss, a catch, reduced effects, a leader, or a battle that is no trainer\'s', () => {
    expect(beats(end(0), ctx())).toEqual(['win']);
    expect(beats(end(1), ctx())).toEqual([]);
    expect(beats(end('caught'), ctx())).toEqual([]);
    expect(beats(end(0), ctx({ reduced: true }))).toEqual([]);
    expect(beats(end(0), ctx({ winShot: false }))).toEqual([]);
    expect(beats(end(0), ctx({ boss: { turn: false, partySize: 3 } }))).toEqual(['finish']);
  });

  it('a computer that has already chosen is not waited for; a person is', () => {
    const says = (foeChooses?: boolean): boolean => buildTimeline([{ t: 'switchRequired', side: 1 } as BattleEvent], ctx(foeChooses === undefined ? {} : { foeChooses })).frames.some((f) => f.k === 'log' && f.text.includes('choosing'));
    expect(says()).toBe(true); expect(says(true)).toBe(true); expect(says(false)).toBe(false);
  });
});
