/**
 * The player's own Ewamon (.design/companions.md): habits that never change, a hand on every temperament's head that lets go again, and an evening
 * at a fire where nobody lies in the fire, in a neighbour or in their trainer.
 */
import { SPECIES } from '@ewa/content';
import { describe, expect, it } from 'vitest';
import { CampMind } from '../src/companion/campMind';
import type { CampOne } from '../src/companion/campMind';
import { CAMP_HABITS, HABIT_LINE, IDLE_HABITS, ROAD_HABITS, friends, habitsOf, noticed } from '../src/companion/habits';
import { PET_REST, PET_SCRIPTS, petFrame } from '../src/companion/petting';
import { VOICE_STYLES } from '../src/talk/buddyFacts';

const id = (n: number): string => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

describe('habits', () => {
  it('are the same for one creature every time, and written down here so nobody\'s partner changes by accident', () => {
    expect(habitsOf(id(1), 'mossling')).toEqual(habitsOf(id(1), 'mossling'));
    expect([1, 2, 3].map((n) => { const h = habitsOf(id(n), 'mossling'); return `${h.road} ${h.idle} ${h.camp}`; })).toMatchInlineSnapshot(`
      [
        "dawdle circles watch",
        "close smells rounds",
        "left people you",
      ]
    `);
  });

  it('every one of them occurs, two of a kind differ, and a type leans the draw', () => {
    const many = Array.from({ length: 400 }, (_, n) => habitsOf(id(n), 'mossling'));
    expect(new Set(many.map((h) => h.road))).toEqual(new Set(ROAD_HABITS));
    expect(new Set(many.map((h) => h.idle))).toEqual(new Set(IDLE_HABITS));
    expect(new Set(many.map((h) => h.camp))).toEqual(new Set(CAMP_HABITS));
    const share = (sp: string, f: (h: ReturnType<typeof habitsOf>) => boolean): number => Array.from({ length: 400 }, (_, n) => habitsOf(id(n), sp)).filter(f).length / 400;
    expect(share('mossling', (h) => h.idle === 'smells')).toBeGreaterThan(share('glimfin', (h) => h.idle === 'smells') * 1.5);
    expect(share('glimfin', (h) => h.idle === 'water')).toBeGreaterThan(0.25);
  });

  it('the book writes one down at each stage, in words', () => {
    const h = habitsOf(id(1), 'mossling');
    expect([0, 1, 2, 3, 4].map((s) => noticed(h, s).length)).toEqual([0, 1, 2, 3, 3]);
    for (const line of Object.values(HABIT_LINE)) expect(line).not.toMatch(/\u2014|!/);
  });

  it('a friendship goes both ways, and not everybody is friends', () => {
    let n = 0;
    for (let a = 0; a < 40; a++) for (let b = a + 1; b < 40; b++) { expect(friends(id(a), id(b))).toBe(friends(id(b), id(a))); if (friends(id(a), id(b))) n++; }
    expect(n / 780).toBeGreaterThan(0.2); expect(n / 780).toBeLessThan(0.45);
  });

  it('the pup in the mug is asleep first, every one of them', () => {
    for (let n = 0; n < 50; n++) expect(habitsOf(id(n), 'marmug').camp).toBe('early');
  });

  it('one that cannot be put to sleep keeps the watch at a camp, whoever it is', () => {
    const snails = SPECIES.filter((s) => s.abilities.includes('Long Watch'));
    expect(snails.length).toBeGreaterThan(0);
    for (const s of snails) for (let n = 0; n < 50; n++) expect(habitsOf(id(n), s.id).camp).toBe('watch');
  });
});

describe('petting', () => {
  it.each(VOICE_STYLES)('%s: looks at you, takes the hand, and lets everything go at the end', (style) => {
    const s = PET_SCRIPTS[style]; const f = { ...PET_REST };
    let hand = 0; let look = 0; let jump = 0; let last = { ...PET_REST };
    for (let t = 0; t <= s.ms / 1000 + 1e-6; t += 1 / 60) {
      petFrame(s, t, 3, f);
      if (f.hand > 0.99) hand += 1 / 60;
      look = Math.max(look, f.lookW);
      for (const k of ['turn', 'nose', 'tilt', 'nod'] as const) jump = Math.max(jump, Math.abs(f[k] - last[k]));
      last = { ...f };
    }
    expect(look).toBeGreaterThan(0.85);
    expect(hand).toBeGreaterThan(1);           // a hand that is there long enough to see
    expect(jump).toBeLessThan(0.07);           // no part of it snaps
    petFrame(s, s.ms / 1000 + 5, 3, f);
    for (const [k, v] of Object.entries(PET_REST)) if (k !== 'wagHz') expect(f[k as keyof typeof f], k).toBeCloseTo(v, 5);
    expect(s.soundAt * 1000).toBeLessThan(s.ms);
  });

  it('one that has just met you keeps its eyes open and gives less of its weight', () => {
    const a = petFrame(PET_SCRIPTS.shy, 3.6, 0, { ...PET_REST }); const b = petFrame(PET_SCRIPTS.shy, 3.6, 4, { ...PET_REST });
    expect(a.shut).toBe(0); expect(b.shut).toBeGreaterThan(0.9);
    expect(a.nod).toBeLessThan(b.nod);
  });
});

const one = (n: number, o: Partial<CampOne> = {}): CampOne => ({ id: id(n), r: 0.4, h: 0.8, camp: 'early', idle: 'sky', owl: false, stage: 2, seed: 7 + n * 977, friends: [], ...o });
const run = (m: CampMind, s: number, hour: number, px = 0, pz = 2.6, each?: (t: number) => void): void => { for (let t = 0; t < s; t += 1 / 20) { m.step(1 / 20, { px, pz, hour }); each?.(t); } };

describe('an evening at a fire', () => {
  const team = [one(0, { camp: 'fire' }), one(1, { friends: [2] }), one(2, { camp: 'rounds', friends: [1] }), one(3, { camp: 'watch', r: 0.8 }), one(4, { camp: 'you' }), one(5, { camp: 'fire', r: 1.1, stage: 4 })];
  const camp = (): CampMind => new CampMind(0, 0, team, () => true, 0, 2.6);

  it('everybody finds a place: not in the fire, not in each other, not in their trainer', () => {
    const m = camp();
    run(m, 60, 18);
    for (const c of m.campers) {
      expect(Math.hypot(c.seatX, c.seatZ) - c.one.r, c.one.camp).toBeGreaterThan(0.5);
      expect(Math.hypot(c.seatX, c.seatZ - 2.6) - c.one.r, c.one.camp).toBeGreaterThan(0.3);
      for (const o of m.campers) if (o !== c) expect(Math.hypot(o.seatX - c.seatX, o.seatZ - c.seatZ), `${c.one.camp} ${o.one.camp}`).toBeGreaterThan((o.one.r + c.one.r) * 0.72);
    }
  });

  it('nobody walks through the fire, and none of them stands in the trainer once it is out', () => {
    const m = camp();
    let fire = 9; let trainer = 9;
    run(m, 120, 18, 0, 2.6, (t) => {
      for (const c of m.campers) {
        if (c.state === 'wait') continue;
        fire = Math.min(fire, Math.hypot(c.x, c.z) - c.one.r * 0.5);
        if (t > 9) trainer = Math.min(trainer, Math.hypot(c.x, c.z - 2.6) - c.one.r * 0.5);
      }
    });
    expect(fire).toBeGreaterThan(0.35);
    expect(trainer).toBeGreaterThan(0.25);
  });

  it('the one that sleeps early is asleep first; the one on watch never is; at night the others follow', () => {
    const m = new CampMind(0, 0, [one(0), one(1, { camp: 'fire' }), one(2, { camp: 'watch' }), one(3, { camp: 'rounds', owl: true })], () => true, 0, 2.6);
    let first = -1;
    run(m, 200, 22, 0, 2.6, () => { if (first < 0) first = m.campers.findIndex((c) => c.state === 'sleep'); });
    expect(first).toBe(0);
    expect(m.campers.map((c) => c.state === 'sleep')).toEqual([true, true, false, false]);
    expect(m.campers[0]!.shut).toBeGreaterThan(0.95);
  });

  it('they notice each other: they go over, and are looked at', () => {
    const m = camp(); const seen = new Set<string>(); let mutual = false;
    run(m, 180, 14, 0, 2.6, () => {
      for (const [i, c] of m.campers.entries()) { seen.add(c.state); if (c.state === 'look' && c.with >= 0) { const o = m.campers[c.with]!; if (o.with === i && (o.state === 'look' || o.state === 'visit')) mutual = true; } }
    });
    for (const s of ['greet', 'round', 'visit', 'look', 'lie']) expect(seen.has(s), s).toBe(true);
    expect(mutual).toBe(true);
  });

  it('held for a hand it stays where it is, and goes back to its place after', () => {
    const m = camp(); run(m, 60, 14);
    const c = m.campers[1]!; m.hold(1); const at = [c.x, c.z]; run(m, 5, 14);
    expect([c.x, c.z]).toEqual(at);
    m.letGo(1); run(m, 20, 14);
    expect(Math.hypot(c.x - c.seatX, c.z - c.seatZ)).toBeLessThan(2.5);
  });

  it('the one that lies by its trainer does not lie before the lens, from whichever side the picture is taken', () => {
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4; const cx = Math.sin(a) * 9; const cz = 2.6 + Math.cos(a) * 9;
      const m = new CampMind(0, 0, [one(0, { camp: 'you', r: 0.84 })], () => true, 0, 2.6, cx, cz); const c = m.campers[0]!;
      const vx = cx; const vz = cz - 2.6; const along = c.seatX * vx + (c.seatZ - 2.6) * vz;
      if (along > 0) expect(Math.abs(c.seatX * vz - (c.seatZ - 2.6) * vx) / Math.hypot(vx, vz), `from ${k}`).toBeGreaterThan(0.84);
    }
  });

  it('one alone is an evening too', () => {
    const m = new CampMind(0, 0, [one(0, { camp: 'rounds' })], () => true, 0, 2.6);
    run(m, 60, 14);
    expect(['lie', 'look', 'circle']).toContain(m.campers[0]!.state);
  });
});
