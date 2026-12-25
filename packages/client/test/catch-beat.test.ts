/** The catch on the battle timeline: one staged moment from the strike on, a breath that gives nothing away, and a miss that says how near it was. */
import { describe, expect, it } from 'vitest';
import { createContentIndex } from '@ewa/content';
import type { BattleEvent, Ref } from '@ewa/core';
import { createMoveAnimRegistry } from '../src/battle/moveAnims';
import { buildTimeline } from '../src/battle/timeline';
import type { Keyframe, TimelineCtx } from '../src/battle/timeline';
import { TimelinePlayer } from '../src/battle/TimelinePlayer';
import type { TimelineTargets } from '../src/battle/TimelinePlayer';

const content = createContentIndex();
const FOE: Ref = { side: 1, slot: 0 };
const ctx = (reduced = false): TimelineCtx => ({ content, registry: createMoveAnimRegistry(content.moves), reduced, speciesOf: () => 'mossling', maxHpOf: () => 40, activeOf: () => 0 });
const thrown = (shakes: 0 | 1 | 2 | 3 | 4): BattleEvent[] => [
  { t: 'catchThrow', orb: 'spark_orb', target: FOE },
  ...([1, 2, 3] as const).slice(0, Math.min(3, shakes)).map((n): BattleEvent => ({ t: 'catchShake', n })),
  { t: 'catchResult', caught: shakes === 4, target: FOE, shakes },
];
const frames = (shakes: 0 | 1 | 2 | 3 | 4, reduced = false): readonly Keyframe[] => buildTimeline(thrown(shakes), ctx(reduced)).frames;
const result = (f: readonly Keyframe[]): Keyframe & { k: 'orb' } => f.find((x): x is Keyframe & { k: 'orb' } => x.k === 'orb' && (x.phase === 'catch' || x.phase === 'break'))!;

describe('the catch on the timeline', () => {
  it('three shakes sound the same whether the orb holds or not, up to the very end', () => {
    expect(result(frames(3)).at).toBe(result(frames(4)).at);
    const upTo = (f: readonly Keyframe[]): string => JSON.stringify(f.filter((x) => x.at < result(f).at && x.k !== 'catchBeat'));
    expect(upTo(frames(3))).toBe(upTo(frames(4)));
  });

  it('each breath is longer than the one before, and the last one longest', () => {
    const f = frames(4); const at = f.filter((x) => x.k === 'orb' && x.phase === 'shake').map((x) => x.at);
    const first = at[1]! - at[0]!; const second = at[2]! - at[1]!; const last = result(f).at - at[2]!;
    expect(second).toBeGreaterThan(first);
    expect(last).toBeGreaterThan(second);
  });

  it('a miss says how near it was, four different ways', () => {
    const lines = ([0, 1, 2, 3] as const).map((n) => frames(n).flatMap((x) => (x.k === 'log' ? [x.text] : [])).at(-1));
    expect(new Set(lines).size).toBe(4);
    for (const l of lines) expect(l).toMatch(/^It broke/);
  });

  it('is one staged moment from the strike to its end; a key passes over all of it; none under reduced effects', () => {
    const f = frames(4); const beat = f.find((x): x is Keyframe & { k: 'catchBeat' } => x.k === 'catchBeat')!;
    const thr = f.find((x): x is Keyframe & { k: 'orb' } => x.k === 'orb')!; const end = result(f);
    expect(beat.at).toBe(thr.at + thr.ms);
    expect(beat.at + beat.ms).toBe(end.at + end.ms);
    expect(frames(4, true).some((x) => x.k === 'catchBeat')).toBe(false);

    const seen: string[] = [];
    const t = new Proxy({} as TimelineTargets, { get: (_x, k) => (k === 'arrived' || k === 'hitstopEnabled' || k === 'slowmoEnabled' ? () => true : (a: unknown) => { seen.push(k === 'orb' ? `orb:${String(a)}` : String(k)); }) });
    const p = new TimelinePlayer(t);
    p.play(buildTimeline(thrown(4), ctx()));
    for (let i = 0; i < 20; i++) p.step(1000 / 60);
    expect(p.skipBeat()).toBe(false);                 // the orb is still in the air
    for (let i = 0; i < 40; i++) p.step(1000 / 60);
    expect(p.skipBeat()).toBe(true);
    for (let i = 0; i < 90 && p.isPlaying; i++) p.step(1000 / 60);
    expect(seen.filter((s) => s.startsWith('orb:'))).toEqual(['orb:throw', 'orb:shake', 'orb:shake', 'orb:shake', 'orb:catch']);
    expect(seen.filter((s) => s === 'catchBeat' || s === 'bossOver' || s === 'ended')).toEqual(['catchBeat', 'bossOver', 'ended']);
  });
});
