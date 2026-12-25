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

describe('a wild battle opens', () => {
  const opening: BattleEvent[] = [
    { t: 'weatherSet', kind: 'sun', turns: 0, source: null }, { t: 'switchIn', who: { side: 0, slot: 0 } }, { t: 'switchIn', who: { side: 1, slot: 0 } }, { t: 'abilityTrigger', who: { side: 1, slot: 0 }, ability: 'Intimidate', detail: 'lowered Attack' },
  ] as BattleEvent[];
  const c = (wildFirst: boolean): TimelineCtx => ctx({ wildFirst, sendOutOf: (r) => r.side === 0, speciesOf: (r) => (r.side === 0 ? 'bramblecub' : 'mossling') });
  it('with the wild one, then yours; the weather stands in the log and takes no time; abilities still come after both', () => {
    const f = buildTimeline(opening, c(true)); const enters = f.frames.flatMap((x) => (x.k === 'pose' && x.pose === 'enter' ? [x.who.side] : [])); expect(enters).toEqual([1, 0]);
    const said = f.frames.flatMap((x) => (x.k === 'log' ? [x.text] : [])); expect(said).toHaveLength(4); expect(said[0]).toMatch(/Mossling/); expect(said[1]).toMatch(/Bramblecub/); expect(said[2]).toMatch(/sunlight/i);
    expect(f.durationMs).toBeLessThan(buildTimeline(opening, c(false)).durationMs - 600);
  });
  it('a face-off in the rain throws both leads at once, as it does under a clear sky', () => {
    const enters = (ev: BattleEvent[]): number[] => buildTimeline(ev, { ...c(false), faceoff: true }).frames.flatMap((x) => (x.k === 'pose' && x.pose === 'enter' ? [x.at] : []));
    const rain = enters(opening); expect(rain).toHaveLength(2); expect(rain[1]).toBe(rain[0]); expect(rain).toEqual(enters(opening.slice(1)));
  });
  it('any other battle keeps its order', () => { expect(buildTimeline(opening, c(false)).frames.flatMap((x) => (x.k === 'pose' && x.pose === 'enter' ? [x.who.side] : []))).toEqual([0, 1]); });
});

describe('doubles: a position nobody can fill', () => {
  const faint = { t: 'faint', who: { side: 1, slot: 0 } } as BattleEvent;
  const poses = (fell: boolean, ev: BattleEvent[]): number => buildTimeline(ev, ctx({ activesOf: () => [0, 1], standing: (r) => !(fell && r.side === 1 && r.slot === 0) })).frames.filter((x) => x.k === 'pose' && x.pose === 'faint').length;
  it('who fell in an earlier turn does not fall again; who falls now does, once; who was revived may', () => {
    expect([poses(true, [faint]), poses(false, [faint]), poses(false, [faint, faint])]).toEqual([0, 1, 1]);
    expect(poses(true, [{ t: 'heal', target: { side: 1, slot: 0 }, amount: 20, hpAfter: 20, cause: 'item', item: null } as BattleEvent, faint])).toBe(1);
  });
});

describe('the end of a turn in a storm', () => {
  const A = { side: 0 as const, slot: 0 }; const B = { side: 1 as const, slot: 0 };
  const chip = (target: typeof A | typeof B, cause = 'sand'): BattleEvent => ({ t: 'damage', target, amount: 2, hpAfter: 30, maxHp: 40, effectiveness: 1, crit: false, stab: false, cause, source: null, move: null }) as BattleEvent;
  const boost = [{ t: 'abilityTrigger', who: B, ability: 'Speed Boost', detail: 'endOfTurn' }, { t: 'statStage', target: B, stat: 'spe', delta: 1, now: 1, clamped: false }] as BattleEvent[];
  const at = (ev: BattleEvent[]): number[] => buildTimeline(ev, ctx()).frames.flatMap((x) => (x.k === 'log' ? [x.at] : []));
  it('the storm takes both at once, and an ability and what it does are one beat: every line is still written', () => {
    const l = at([chip(A), chip(B), ...boost]); expect(l).toHaveLength(4); expect(l[1]).toBe(l[0]); expect(l[2]).toBeGreaterThan(l[1]!); expect(l[3]).toBe(l[2]);
    expect(buildTimeline([chip(A), chip(B), ...boost], ctx()).durationMs).toBeLessThan(1700);
  });
  it('two burns are two things', () => { const l = at([chip(A, 'burn'), chip(B, 'burn')]); expect(l[1]).toBeGreaterThan(l[0]!); });
});

describe('a move that does nothing', () => {
  it('names who it does nothing to', () => {
    const f = buildTimeline([{ t: 'moveFailed', who: { side: 0, slot: 0 }, reason: 'immune' } as BattleEvent], ctx({ speciesOf: (r) => (r.side === 0 ? 'glimfin' : 'pebfist') }));
    expect(f.frames.flatMap((x) => (x.k === 'log' ? [x.text] : [])).join()).toMatch(/affect .*Pebfist…$/);
  });
});

describe('the next one after a knock-out', () => {
  it('comes in at once: the one that fell is not seen again', () => {
    const f = buildTimeline([{ t: 'switchOut', who: { side: 0, slot: 0 }, reason: 'faint' }, { t: 'switchIn', who: { side: 0, slot: 1 } }], ctx());
    expect(f.frames.filter((x) => x.k === 'pose').map((x) => (x.k === 'pose' ? [x.who.slot, x.pose] : []))).toEqual([[1, 'enter']]);
    expect(f.frames.some((x) => x.k === 'vfx' && x.id === 'switch_out')).toBe(false);
  });
});

describe('the colour of a line', () => {
  const hit = (side: 0 | 1, effectiveness: number, crit = false): string => {
    const f = buildTimeline([{ t: 'damage', target: { side, slot: 0 }, amount: 4, hpAfter: 30, maxHp: 40, effectiveness, crit, stab: false, cause: 'move', source: { side: side === 0 ? 1 : 0, slot: 0 }, move: 'Vine Lash' } as BattleEvent], ctx());
    return f.frames.flatMap((x) => (x.k === 'log' ? [x.tone] : [])).join();
  };
  it('a hit that does little to you is good news, to them bad; a strong one the other way round', () => {
    expect([hit(0, 0.5), hit(1, 0.5), hit(0, 2), hit(1, 2), hit(0, 0.5, true)]).toEqual(['good', 'bad', 'bad', 'good', 'bad']);
  });
});
