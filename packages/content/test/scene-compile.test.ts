import { describe, expect, it } from 'vitest';
import { LINE_GAP_MS, LINE_LEAD_MS, LINE_TAIL_MS, SCENE_WALK_MPS, compilePart, estimateLineMs, pathAt, voiceKey } from '../src/scenes/compile';
import { seatCrowd } from '../src/scenes/crowd';
import type { ScenePart, SceneShot } from '../src/scenes/types';

const cam = { from: { pos: [0, 1.5, 4], look: { on: 'wynn', at: 'head' } } } as const;
const part = (shots: readonly SceneShot[]): ScenePart => ({
  zoneId: 'mirevale',
  anchor: { kind: 'npc', id: 'mirevale.wynn' },
  cast: [{ kind: 'person', id: 'wynn', name: 'Prof. Wynn', look: 'doctor_female_young', at: [0, 0, 0], yaw: 0 }],
  shots,
});
const beat = { lines: ['First line.', 'Second line.'], after: ['Later.'] };

describe('compilePart', () => {
  it('a silent shot lasts its ms; shots follow each other without a gap', () => {
    const t = compilePart(part([{ ms: 2000, cam }, { ms: 1500, cam }]));
    expect(t.shots.map((s) => [s.start, s.end])).toEqual([[0, 2000], [2000, 3500]]);
    expect(t.totalMs).toBe(3500);
  });

  it('a shot is as long as its recordings need, and no shorter than ms', () => {
    const voiceMs = (): number => 3000;
    const t = compilePart(part([{ ms: 1000, cam, say: [{ who: 'wynn', beat: 0 }, { who: 'wynn', beat: 1 }] }]), { beat, voiceMs });
    expect(t.lines.map((l) => [l.start, l.end])).toEqual([[LINE_LEAD_MS, LINE_LEAD_MS + 3000], [LINE_LEAD_MS + 3000 + LINE_GAP_MS, LINE_LEAD_MS + 6000 + LINE_GAP_MS]]);
    expect(t.totalMs).toBe(LINE_LEAD_MS + 6000 + LINE_GAP_MS + LINE_TAIL_MS);
    expect(compilePart(part([{ ms: 20_000, cam, say: [{ who: 'wynn', beat: 0 }] }]), { beat, voiceMs }).totalMs).toBe(20_000);
  });

  it('an unrecorded line gets the estimate; a line without text is an error', () => {
    const t = compilePart(part([{ cam, say: [{ who: 'wynn', after: 0 }] }]), { beat });
    expect(t.lines[0]).toMatchObject({ text: 'Later.', speaker: 'Prof. Wynn', end: LINE_LEAD_MS + estimateLineMs('Later.') });
    expect(() => compilePart(part([{ cam, say: [{ who: 'wynn', beat: 9 }] }]), { beat })).toThrow(/without text/);
  });

  it('what a line plays before its words is not said', () => {
    const b = { lines: ['(She turns the lens.) Procedure.', '(Varn:) I was wrong.', 'Not (yet) done.'], after: [] };
    const t = compilePart(part([{ cam, say: [0, 1, 2].map((n) => ({ who: 'wynn', beat: n })) }]), { beat: b });
    expect(t.lines.map((l) => l.text)).toEqual(['Procedure.', 'I was wrong.', 'Not (yet) done.']);
  });

  it('actions are timed from the shot, from a line, or back from the end, and stay inside the shot', () => {
    const voiceMs = (): number => 1000;
    const t = compilePart(part([
      { ms: 1000, cam },
      { ms: 5000, cam, say: [{ who: 'wynn', beat: 0 }, { who: 'wynn', beat: 1 }], do: [
        { a: 'sfx', id: 'end', fromEnd: true, t: 200 },
        { a: 'sfx', id: 'line', line: 1, t: 50 },
        { a: 'sfx', id: 'start' },
        { a: 'sfx', id: 'late', t: 99_999 },
      ] },
    ]), { beat, voiceMs });
    const at = Object.fromEntries(t.actions.map((a) => [(a.action as { id: string }).id, a.at]));
    expect(at).toEqual({ start: 1000, line: 1000 + LINE_LEAD_MS + 1000 + LINE_GAP_MS + 50, end: 5800, late: 6000 });
    expect(t.actions.map((a) => a.at)).toEqual([...t.actions.map((a) => a.at)].sort((a, b) => a - b));
  });

  it('a walk is a pure function of time, and an interrupted one leaves from where it had come', () => {
    const t = compilePart(part([{ ms: 9000, cam, do: [
      { a: 'walk', who: 'wynn', to: [0, 0, 10], ms: 4000 },
      { a: 'walk', who: 'wynn', to: [5, 0, 5], ms: 1000, t: 2000 },
    ] }]));
    const p = t.paths.wynn!;
    expect(pathAt(p, 1000).pos).toEqual([0, 0, 2.5]);
    expect(pathAt(p, 2000).pos).toEqual([0, 0, 5]);
    expect(pathAt(p, 2500)).toMatchObject({ pos: [2.5, 0, 5], moving: true });
    expect(pathAt(p, 8000)).toMatchObject({ pos: [5, 0, 5], moving: false });
    const walk = compilePart(part([{ ms: 9000, cam, do: [{ a: 'walk', who: 'wynn', to: [0, 0, SCENE_WALK_MPS * 2] }] }])).paths.wynn!;
    expect(walk[1]!.end).toBe(2000);
  });

  it('a hold stops at its shot end; voice keys follow the speaker and the words', () => {
    const t = compilePart(part([{ ms: 1200, cam, hold: 'page' }, { ms: 800, cam }]));
    expect(t.holds).toEqual([{ at: 1200, shot: 0, hold: 'page' }]);
    expect(voiceKey('Prof. Wynn', 'Hello.')).toMatch(/^prof-wynn-[0-9a-f]{12}$/);
    expect(voiceKey('Prof. Wynn', 'Hello.')).not.toBe(voiceKey('Prof. Wynn', 'Hello!'));
    expect(voiceKey('Prof. Wynn', 'Hello.')).not.toBe(voiceKey('Sable', 'Hello.'));
  });
});

describe('seatCrowd', () => {
  it('seats the same people in the same places, inside the area, apart, looking at the point', () => {
    const c = { kind: 'crowd', id: 'town', looks: ['a', 'b'], count: 12, at: [0, 0, 10], area: [6, 3], face: [0, 0, 0] } as const;
    const seats = seatCrowd(c);
    expect(seatCrowd(c)).toEqual(seats);
    expect(seats).toHaveLength(12);
    for (const [i, p] of seats.entries()) {
      if (p.kind !== 'person') throw new Error('a seat is a person');
      expect(Math.abs(p.at[0])).toBeLessThan(6.3);
      expect(Math.abs(p.at[2] - 10)).toBeLessThan(3.3);
      expect(Math.cos(p.yaw)).toBeLessThan(0);
      for (const q of seats.slice(i + 1)) if (q.kind === 'person') expect(Math.hypot(p.at[0] - q.at[0], p.at[2] - q.at[2])).toBeGreaterThan(0.6);
    }
  });
});
