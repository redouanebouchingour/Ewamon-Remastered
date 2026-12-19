/**
 * Ewa Utopia's wild director (SPEC §3.22): seeded, pure, driven with synthetic `now` on the real Utopia heightfield.
 */
import { describe, expect, it } from 'vitest';
import { UTOPIA_SLOTS, getHeightfield, isWalkable, isWater, regionAt, utopiaCatchCap, utopiaLevel, zone } from '@ewa/content';
import { createRng } from '@ewa/core';
import { WILD, WildDirector } from '../src/rooms/wildDirector';
import type { WildRecord, WildViewer } from '../src/rooms/wildDirector';
import { content } from './helpers';

const h = getHeightfield('ewa_utopia');
const director = (seed = 'wild-1'): WildDirector => new WildDirector(zone('ewa_utopia'), createRng(seed), h, content);
const viewer = (x: number, z: number, o: Partial<WildViewer> = {}): WildViewer => ({ id: 'p1', x, z, sneaking: false, busy: false, ...o });

/** Drives `ms` of 50 ms ticks at noon with `viewers` (a function of time for walkers). */
function drive(d: WildDirector, ms: number, viewers: (t: number) => readonly WildViewer[], t0 = 1_000_000, timeOfDay = 0.5) {
  const spawned: WildRecord[] = []; const engage: { spawnId: string; playerId: string; by: string | null; temperament: string }[] = []; let moved = 0; let taken = 0;
  for (let t = t0; t < t0 + ms; t += 50) {
    const r = d.tick(t, timeOfDay, viewers(t));
    spawned.push(...(r.spawned as WildRecord[]));
    for (const e of r.engage) { const rec = d.get(e.spawnId)!; engage.push({ ...e, by: rec.engagedBy, temperament: rec.temperament }); }
    moved += r.moved.length;
    taken += r.taken.length;
  }
  return { spawned, engage, moved, taken };
}

describe('Ewa Utopia wild director', () => {
  it('fills a bubble round a trainer, never on top of them, every creature standing where it may stand', () => {
    const d = director();
    const v = viewer(0, 300);
    const out = drive(d, 20_000, () => [v]);
    expect(out.spawned.length).toBeGreaterThanOrEqual(WILD.bubble);
    for (const r of out.spawned) {
      const dist = Math.hypot(r.homeX - v.x, r.homeZ - v.z);
      if (r.leader) expect(dist).toBeGreaterThanOrEqual(WILD.clearOfPlayers - 0.01);
      expect(dist).toBeLessThanOrEqual(WILD.ringMax + 8);
      expect(r.medium === 'water' ? isWater(h, r.homeX, r.homeZ) : isWalkable(h, r.homeX, r.homeZ)).toBe(true);
      expect(regionAt('ewa_utopia', r.homeX, r.homeZ)?.id).toBe(r.region);
    }
    const near = d.all.filter((r) => Math.hypot(r.x - v.x, r.z - v.z) <= WILD.bubbleR);
    expect(near.length).toBeLessThanOrEqual(WILD.bubble + 4);   // a herd may top it up
  });

  it('is deterministic for a seed', () => {
    const a = drive(director('same'), 8000, () => [viewer(-60, 230)]);
    const b = drive(director('same'), 8000, () => [viewer(-60, 230)]);
    expect(a.spawned.map((r) => `${r.id}:${r.speciesId}:${r.x.toFixed(3)}`)).toEqual(b.spawned.map((r) => `${r.id}:${r.speciesId}:${r.x.toFixed(3)}`));
  });

  it('spawns only what lives in the region it lands in, never a legendary', () => {
    const d = director('regions');
    drive(d, 15_000, () => [viewer(-250, 0), viewer(250, 40, { id: 'p2' }), viewer(-200, -170, { id: 'p3' })]);
    expect(d.all.length).toBeGreaterThan(20);
    for (const r of d.all) {
      expect(UTOPIA_SLOTS.some((s) => s.species === r.speciesId && s.region === r.region)).toBe(true);
      expect(content.species(r.speciesId).legendary).toBe(false);
    }
  });

  it('creatures move on walkable ground, and the far ones go', () => {
    const d = director('move');
    let at = { x: 0, z: 300 };
    const out = drive(d, 30_000, () => [viewer(at.x, at.z)]);
    expect(out.moved).toBeGreaterThan(50);
    for (const r of d.all) expect(r.medium === 'water' ? isWater(h, r.x, r.z) : isWalkable(h, r.x, r.z)).toBe(true);
    // the trainer walks off (teleports 300 m away): everyone round the old spot goes within goneAfterMs
    at = { x: -250, z: 0 };
    const before = d.all.map((r) => r.id);
    drive(d, WILD.goneAfterMs + 2000, () => [viewer(at.x, at.z)], 1_031_000);
    const still = new Set(d.all.map((r) => r.id));
    expect(before.filter((id) => still.has(id))).toEqual([]);
  });

  it('an aggressive creature charges a trainer it sees and engages on contact; a busy trainer is never charged', () => {
    let engaged = 0; let busyEngaged = 0;
    for (let k = 0; k < 6; k++) {
      const d = director(`charge-${k}`);
      // walk the mesa floor and the Commons' west at a stroll (fighters, ground and the meadow's kickers)
      const walk = (t: number): WildViewer => { const s = ((t - 1_000_000) / 1000) * 3 % 360; const a = (s / 360) * Math.PI * 2; return viewer(-150 + Math.cos(a) * 60, 250 + Math.sin(a) * 40); };
      const out = drive(d, 120_000, (t) => [walk(t)]);
      for (const e of out.engage) {
        expect(e.temperament === 'aggressive' || e.temperament === 'territorial').toBe(true);
        expect(e.by).toBe('p1');
        engaged++;
      }
      const d2 = director(`charge-${k}`);
      busyEngaged += drive(d2, 120_000, (t) => [{ ...walk(t), busy: true }]).engage.length;
    }
    expect(engaged).toBeGreaterThan(0);
    expect(busyEngaged).toBe(0);
  });

  it('engage claims once, in range; a fled trainer is ignored for a while; a catch removes the creature', () => {
    const d = director('claim');
    drive(d, 6000, () => [viewer(0, 300)]);
    const r = d.all[0]!;
    expect(d.engage(r.id, 'p1', 2_000_000, { x: r.x + 10, z: r.z })).toBe('tooFar');
    expect(d.engage(r.id, 'p1', 2_000_000, { x: r.x + 1, z: r.z })).toBe('ok');
    expect(d.engage(r.id, 'p2', 2_000_000, { x: r.x + 1, z: r.z })).toBe('engaged');
    d.release(r.id, 'fled', 2_000_100);
    expect(d.get(r.id)!.engagedBy).toBeNull();
    expect((d.get(r.id)!.calm.get('p1') ?? 0) > 2_000_100).toBe(true);
    expect(d.engage(r.id, 'p1', 2_000_200, { x: r.x, z: r.z })).toBe('ok');
    d.release(r.id, 'caught', 2_000_300);
    expect(d.get(r.id)).toBeNull();
    expect(d.tick(2_000_400, 0.5, [viewer(0, 300)]).despawned).toContain(r.id);
  });
});

describe('Ewa Utopia levels', () => {
  it('scale with badges; the catch cap rises 35 → 55, the Champion catches anything', () => {
    expect(utopiaCatchCap(4, false)).toBe(35);
    expect(utopiaCatchCap(6, false)).toBe(45);
    expect(utopiaCatchCap(8, false)).toBe(55);
    expect(utopiaCatchCap(8, true)).toBe(100);
    for (const tier of ['low', 'mid', 'high'] as const) {
      expect(utopiaLevel(tier, 0.5, 4, false)).toBeLessThanOrEqual(35);
      expect(utopiaLevel(tier, 0.5, 8, false)).toBeGreaterThan(utopiaLevel(tier, 0.5, 4, false));
    }
    expect(utopiaLevel('overlevel', 0.5, 4, false)).toBe(utopiaLevel('overlevel', 0.5, 8, true));
    expect(utopiaLevel('overlevel', 0, 4, false)).toBeGreaterThan(utopiaCatchCap(8, false));
  });
});

describe('Ewa Utopia thrown orbs (pure)', () => {
  it('reads what the creature knew: asleep, from behind, from the front, alert', async () => {
    const { throwAwareness, throwFactor, throwLineClear, THROW } = await import('../src/rooms/throwCatch');
    const r = { mode: 'wander' as const, heading: 0, x: 0, z: 300 };   // faces +x
    expect(throwAwareness({ ...r, mode: 'sleep' }, 5, 300)).toBe('asleep');
    expect(throwAwareness(r, -6, 300)).toBe('behind');
    expect(throwAwareness(r, 6, 300)).toBe('front');
    expect(throwAwareness({ ...r, mode: 'chase' }, -6, 300)).toBe('alert');
    expect(throwFactor('behind')).toBeGreaterThan(throwFactor('asleep'));
    expect(throwFactor('asleep')).toBeGreaterThan(throwFactor('front'));
    expect(throwFactor('front')).toBeGreaterThan(throwFactor('alert'));
    // open meadow: a clear line; through the Skywell's chasm wall from below: not
    expect(throwLineClear(h, 0, 300, 8, 300)).toBe(true);
    expect(THROW.rangeM).toBe(15);
  });
});
