/**
 * Creature texture residency (client IMPLEMENTATION-NOTES "Creature textures"; render §10.4.2 bind / release; SPEC
 * §50.2.2 texture cap): the bind / release refcounts (one bind per atlas however many views show it, nothing left over
 * after 100 show / hide cycles), the side each context shows (never the other side's atlas), the grace period and the
 * idle LRU, the budget guard (idle atlases, least recently used first, never a held one or one a billboard samples; a
 * creature on screen always binds, reported once over the budget), the zone / battle holds: first on a fake pool, then
 * end to end on render's real `BillboardPool` (node, fake decoder): render frees what the client released.
 */
import { describe, expect, it, vi } from 'vitest';
import { BillboardPool, atlasSetBytes } from '@ewa/render';
import type { AtlasDecoder, AtlasSet, CreatureBillboard } from '@ewa/render';
import type { CreatureManifest } from '../src/scene/spriteCatalog';
import { createSpriteCatalog } from '../src/scene/spriteCatalog';
import { BattleSprites, CreatureTextures, NO_LEASE, sideFor, stageSide } from '../src/scene/creatureTextures';
import type { CreatureSide, ShowContext, TexturePool } from '../src/scene/creatureTextures';
import { SpawnViews } from '../src/scene/SpawnViews';
import { LegendaryViews } from '../src/scene/LegendaryViews';
import { RaidDen } from '../src/scene/RaidViews';
import { InteractionTargets } from '../src/scene/interaction';

// ---- fixtures ---------------------------------------------------------------------------------------------------

const map = (u: string) => ({ url: `atlases/${u}.webp`, mips: [1, 2, 3].map((i) => `atlases/${u}.m${i}.webp`), bytes: 10 });
const rect = (atlas: string, x: number) => ({ atlas, px: [x * 2048, 0, 1024, 1024] as const, uv: [x, 0.5, x + 0.5, 1] as const, footV: 0.08, aspect: 1 });

/** 5 atlases of two species each (a-000..a-004) and 3 legends whose two sides each fill an atlas of their own (`legA-front`, …). */
const STILL = ['s0', 's1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9'];
const LEGENDS = ['legA', 'legB', 'legC'];
function manifest(): CreatureManifest {
  const ids = [...Array.from({ length: 5 }, (_u, i) => `a-00${i}`), ...LEGENDS.flatMap((sp) => [`${sp}-front`, `${sp}-back`])];
  const atlases = ids.map((id) => ({
    id, species: [] as string[], size: 2048 as const, albedo: map(`${id}.albedo`), normal: map(`${id}.normal`), emissive: map(`${id}.emissive`), normalScale: 0.5 as const,
  }));
  const sprites: Record<string, CreatureManifest['sprites'][string]> = {};
  STILL.forEach((sp, i) => {
    const a = `a-00${Math.floor(i / 2)}`;
    sprites[sp] = { front: rect(a, (i % 2) * 0.5), back: rect(a, (i % 2) * 0.5), sizeScale: 1, home: a };
  });
  for (const sp of LEGENDS) sprites[sp] = { front: rect(`${sp}-front`, 0.5), back: rect(`${sp}-back`, 0), sizeScale: 1.4, home: `${sp}-front` };
  return { version: 2, atlases, zones: { zoneA: ['a-000', 'a-001', 'a-002'], zoneB: ['a-002', 'a-003', 'a-004'] }, sprites };
}

const BYTES = atlasSetBytes(2048, 0.5);   // 33.5 MB an atlas

/** A fake sprite pool: what is bound, every bind / release in order, settable billboard users, deferrable binds. */
function fakePool(o: { defer?: boolean } = {}) {
  const bound = new Map<string, number>();
  const log: string[] = [];
  const users = new Map<string, number>();
  const pending: (() => void)[] = [];
  const bind = (id: string): Promise<void> => {
    bound.set(id, (bound.get(id) ?? 0) + 1);
    log.push(`bind ${id}`);
    if (!o.defer) return Promise.resolve();
    return new Promise<void>((res) => pending.push(res));
  };
  const pool: TexturePool = {
    bindAtlas: (s: AtlasSet) => bind(s.id),
    releaseAtlas: (id: string) => {
      const n = bound.get(id) ?? 0;
      if (n <= 1) bound.delete(id);
      else bound.set(id, n - 1);
      log.push(`release ${id}`);
    },
    atlasUsers: (id: string) => users.get(id) ?? 0,
  };
  return { pool, bound, log, users, land: () => pending.splice(0).forEach((f) => f()) };
}

/** A manual clock + timer the residency schedules its grace sweeps on. */
function fakeTime() {
  let t = 0;
  let timer: { at: number; fn: () => void } | null = null;
  return {
    now: () => t,
    setTimer: (fn: () => void, ms: number) => {
      timer = { at: t + ms, fn };
      return timer;
    },
    clearTimer: (h: unknown) => {
      if (timer === h) timer = null;
    },
    advance(ms: number) {
      t += ms;
      while (timer !== null && timer.at <= t) {
        const f = timer.fn;
        timer = null;
        f();
      }
    },
  };
}

function setup(o: { budgetBytes?: number; graceMs?: number; idleStatic?: number; defer?: boolean } = {}) {
  const cat = createSpriteCatalog(manifest(), () => undefined);
  const p = fakePool({ defer: o.defer });
  const time = fakeTime();
  const warn = vi.fn();
  const tex = new CreatureTextures({
    catalog: () => cat, pool: () => p.pool, now: time.now, setTimer: time.setTimer, clearTimer: time.clearTimer, warn,
    budgetBytes: o.budgetBytes ?? 1e12, graceMs: o.graceMs ?? 20_000, idleStatic: o.idleStatic ?? 4,
  });
  return { cat, tex, time, warn, ...p };
}

// ---- side selection ------------------------------------------------------------------------------------------------

describe('creature textures: which side each context shows', () => {
  it('the player\'s battlers show their back; everything else (spawns, statics, raid, remotes, evolution, inspector, foes) the front', () => {
    const want: Record<ShowContext, CreatureSide> = {
      wild: 'front', static: 'front', raid: 'front', remote: 'front', battleFoe: 'front', evolution: 'front', inspect: 'front', battlePlayer: 'back',
    };
    for (const [ctx, side] of Object.entries(want)) expect(sideFor(ctx as ShowContext), ctx).toBe(side);
    // render's stage side 0 is the near (viewer's) slot — singles and doubles alike
    expect(stageSide(0)).toBe('back');
    expect(stageSide(1)).toBe('front');
  });

  it('a lease binds the shown side\'s atlas, never the other side\'s', () => {
    const s = setup();
    expect(s.tex.show('nobody', 'front').ids).toEqual([]);
    s.tex.show('legA', 'front');
    expect([...s.bound.keys()]).toEqual(['legA-front']);
    s.tex.show('legB', 'back');
    expect([...s.bound.keys()]).toEqual(['legA-front', 'legB-back']);
    // a species whose two sides share an atlas: one bind
    s.tex.show('s3', 'front');
    s.tex.show('s3', 'back');
    expect(s.tex.refs('a-001')).toBe(2);
    expect(s.log).toEqual(['bind legA-front', 'bind legB-back', 'bind a-001']);
  });

  it('BattleSprites: the near slot leases the back, the far slot the front, doubles too; a re-set of the same creature leases nothing new', () => {
    const s = setup();
    const b = new BattleSprites(() => s.tex);
    b.begin(['s0', 's9']);
    // the teams' atlases for the battle's life
    expect([...s.bound.keys()].sort()).toEqual(['a-000', 'a-004']);
    b.set({ side: 0, slot: 0 }, 'legA');
    b.set({ side: 1, slot: 0 }, 'legB');
    b.set({ side: 0, slot: 1 }, 's0');
    b.set({ side: 1, slot: 1 }, 'legC');
    expect([...s.bound.keys()].sort()).toEqual(['a-000', 'a-004', 'legA-back', 'legB-front', 'legC-front']);
    expect(s.tex.refs('a-000')).toBe(2);                      // the team's hold and the slot's
    const binds = s.log.length;
    b.set({ side: 0, slot: 0 }, 'legA');                      // the controller re-shows the same battler
    expect(s.log.length).toBe(binds);
    expect(s.tex.refs('legA-back')).toBe(1);
    // a switch: the new battler's side binds, the old one idles
    b.set({ side: 1, slot: 0 }, 'legA');
    expect(s.tex.refs('legA-front')).toBe(1);
    expect(s.tex.refs('legB-front')).toBe(0);
    b.set({ side: 1, slot: 1 }, null);
    expect(s.tex.refs('legC-front')).toBe(0);
    b.end();
    expect(b.size).toBe(0);
    for (const e of s.tex.stats().entries) expect(e.refs, e.id).toBe(0);
  });

  it('a switch-in never waits: both teams\' atlases (both sides) stay bound for the battle, over a full budget too', () => {
    const s = setup({ budgetBytes: 2 * BYTES });
    const b = new BattleSprites(() => s.tex);
    b.begin(['legA', 'legB', 's0']);
    const team = ['a-000', 'legA-back', 'legA-front', 'legB-back', 'legB-front'];
    expect([...s.bound.keys()].sort()).toEqual(team);
    b.set({ side: 0, slot: 0 }, 'legA');
    b.set({ side: 0, slot: 0 }, 'legB');
    b.set({ side: 1, slot: 0 }, 's0');
    expect([...s.bound.keys()].sort()).toEqual(team);
    expect(s.log).toHaveLength(5);                             // five binds, no release, no upload at a switch
    // the next battle replaces the teams: what both hold is never re-bound
    b.begin(['s0']);
    expect(s.log.filter((l) => l === 'bind a-000')).toHaveLength(1);
    b.end();
    for (const e of s.tex.stats().entries) expect(e.refs, e.id).toBe(0);
  });
});

// ---- refcounts, grace, LRU -----------------------------------------------------------------------------------------

describe('creature textures: bind / release bookkeeping', () => {
  it('the same side shown twice binds once; the last release idles it; the grace period releases it once', () => {
    const s = setup();
    const a = s.tex.show('legA', 'front');
    const b = s.tex.show('legA', 'front');
    expect(s.log).toEqual(['bind legA-front']);
    expect(s.tex.refs('legA-front')).toBe(2);
    a.release();
    a.release();                                              // idempotent
    expect(s.tex.refs('legA-front')).toBe(1);
    b.release();
    expect(s.tex.refs('legA-front')).toBe(0);
    expect(s.tex.isBound('legA-front')).toBe(true);           // idle, still on the GPU
    s.time.advance(19_999);
    expect(s.log).toEqual(['bind legA-front']);
    s.time.advance(1);
    expect(s.log).toEqual(['bind legA-front', 'release legA-front']);
    expect(s.bound.size).toBe(0);
    expect(s.tex.boundBytes).toBe(0);
    expect(s.tex.stats().entries).toEqual([]);
  });

  it('re-showing within the grace period costs no upload; after it, one', () => {
    const s = setup();
    s.tex.show('legA', 'front').release();
    s.time.advance(10_000);
    const again = s.tex.show('legA', 'front');
    expect(s.log.filter((l) => l.startsWith('bind'))).toHaveLength(1);
    again.release();
    s.time.advance(20_000);
    expect(s.bound.size).toBe(0);
    s.tex.show('legA', 'front');
    expect(s.log.filter((l) => l.startsWith('bind'))).toHaveLength(2);
  });

  it('no leak over 100 show / hide cycles of spawns, statics, battles, evolutions and zone holds', () => {
    const s = setup();
    const battle = new BattleSprites(() => s.tex);
    let zone = s.tex.hold(s.cat.zoneAtlases('zoneA'));
    const all = [...STILL, ...LEGENDS];
    let seed = 7;
    const rnd = (n: number): number => {
      seed = (seed * 1103515245 + 12345) >>> 0;
      return seed % n;
    };
    for (let i = 0; i < 100; i++) {
      const spawn = s.tex.show(all[rnd(all.length)]!, sideFor('wild'));
      const statue = s.tex.show(LEGENDS[rnd(3)]!, sideFor('static'));
      battle.begin([all[rnd(all.length)]!, all[rnd(all.length)]!]);
      battle.set({ side: 0, slot: 0 }, all[rnd(all.length)]!);
      battle.set({ side: 1, slot: 0 }, all[rnd(all.length)]!);
      battle.set({ side: 1, slot: 0 }, all[rnd(all.length)]!);
      const evo = [s.tex.show(all[rnd(all.length)]!, 'front'), s.tex.show(all[rnd(all.length)]!, 'front')];
      if (i % 10 === 0) zone = s.tex.hold(s.cat.zoneAtlases(i % 20 === 0 ? 'zoneB' : 'zoneA'), undefined, zone);
      s.time.advance(rnd(5_000));
      battle.end();
      for (const l of evo) l.release();
      statue.release();
      spawn.release();
      s.time.advance(rnd(3_000));
    }
    zone.release();
    // everything idles; nothing is held
    for (const e of s.tex.stats().entries) expect(e.refs, e.id).toBe(0);
    s.time.advance(20_000);
    expect(s.tex.stats().entries).toEqual([]);
    expect(s.tex.boundBytes).toBe(0);
    expect(s.bound.size).toBe(0);
    // every bind was released exactly once
    const binds = s.log.filter((l) => l.startsWith('bind')).length;
    const releases = s.log.filter((l) => l.startsWith('release')).length;
    expect(releases).toBe(binds);
    expect(s.tex.stats().binds).toBe(binds);
  });

  it('the idle LRU keeps at most idleStatic atlases; the oldest go first, one a billboard still samples stays', () => {
    const s = setup({ idleStatic: 2 });
    s.tex.show('legA', 'front').release();
    s.time.advance(10);
    s.tex.show('legB', 'front').release();
    s.time.advance(10);
    expect(s.log.filter((l) => l.startsWith('release'))).toEqual([]);
    s.tex.show('legC', 'back').release();
    expect(s.log.filter((l) => l.startsWith('release'))).toEqual(['release legA-front']);
    s.time.advance(10);
    s.users.set('legB-front', 1);                              // still sampled: it does not count, nor go
    s.tex.show('s0', 'front').release();
    s.time.advance(10);
    s.tex.show('s2', 'front').release();
    expect(s.log.filter((l) => l.startsWith('release'))).toEqual(['release legA-front', 'release legC-back']);
    expect(s.tex.isBound('legB-front')).toBe(true);
    expect(s.tex.stats().idle).toBe(3);
  });

  it('a hold that replaces another never idles what both hold (a zone handover keeps the shared atlas)', () => {
    const s = setup({ idleStatic: 0 });
    const a = s.tex.hold(s.cat.zoneAtlases('zoneA'));
    const b = s.tex.hold(s.cat.zoneAtlases('zoneB'), undefined, a);
    expect(a.released).toBe(true);
    expect(s.log).toEqual([
      'bind a-000', 'bind a-001', 'bind a-002',
      // zoneA's own atlases idle (and, with no idle room, go) before zoneB binds anything new; a-002 never moves
      'release a-000', 'release a-001', 'bind a-003', 'bind a-004',
    ]);
    expect(s.tex.refs('a-002')).toBe(1);
    b.release();
  });

  it('ready settles once the binds land; onSettled names each', async () => {
    const s = setup({ defer: true });
    const seen: string[] = [];
    const h = s.tex.hold(['a-000', 'legA-front', 'nope'], (id) => seen.push(id));
    expect(h.ids).toEqual(['a-000', 'legA-front']);        // unknown ids are skipped
    let done = false;
    void h.ready.then(() => { done = true; });
    await Promise.resolve();
    expect(done).toBe(false);
    s.land();
    await h.ready;
    expect(done).toBe(true);
    expect(seen.sort()).toEqual(['a-000', 'legA-front']);
  });

  it('a failed bind holds no bytes and is not released to render', async () => {
    const s = setup();
    const bind = s.pool.bindAtlas.bind(s.pool);
    s.pool.bindAtlas = (set) => (set.id === 'legA-front' ? Promise.reject(new Error('404')) : bind(set));
    const h = s.tex.hold(['legA-front', 'a-000']);
    await h.ready;
    expect(s.tex.isBound('legA-front')).toBe(false);
    expect(s.tex.boundBytes).toBe(BYTES);
    expect(s.warn).toHaveBeenCalledWith(expect.stringContaining('legA-front'));
    h.release();
    s.time.advance(20_000);
    expect(s.log.filter((l) => l.startsWith('release'))).toEqual(['release a-000']);
  });
});

// ---- the budget guard ----------------------------------------------------------------------------------------------

describe('creature textures: the budget guard', () => {
  it('evicts idle atlases, least recently used first, never a held one, never one a billboard samples', () => {
    const s = setup({ budgetBytes: 5 * BYTES, idleStatic: 9 });
    const held = s.tex.show('legA', 'front');                  // on screen
    for (const [sp, id] of [['legB', 'legB-front'], ['s0', 'a-000'], ['s2', 'a-001'], ['s4', 'a-002']] as const) {
      s.tex.show(sp, 'front').release();
      expect(s.tex.isBound(id)).toBe(true);
      s.time.advance(10);
    }
    s.users.set('a-000', 1);                                   // idle, but a billboard still samples it
    expect(s.tex.boundBytes).toBe(5 * BYTES);
    const releases = (): string[] => s.log.filter((l) => l.startsWith('release'));
    const c = s.tex.show('legC', 'back');
    expect(releases()).toEqual(['release legB-front']);
    // next: a-001 (a-000 is older but sampled)
    s.tex.show('s6', 'front');
    expect(releases()).toEqual(['release legB-front', 'release a-001']);
    expect(s.tex.isBound('a-000') && s.tex.isBound('legA-front') && s.tex.isBound('legC-back')).toBe(true);
    expect(s.tex.boundBytes).toBeLessThanOrEqual(s.tex.budgetBytes);
    expect(s.warn).not.toHaveBeenCalled();
    held.release();
    c.release();
  });

  it('the budget is read live at every bind', () => {
    let budget = 3 * BYTES;
    const cat = createSpriteCatalog(manifest(), () => undefined);
    const p = fakePool();
    const tex = new CreatureTextures({ catalog: () => cat, pool: () => p.pool, budgetBytes: () => budget, setTimer: () => 0, clearTimer: () => undefined });
    tex.show('s0', 'front').release();
    tex.show('s2', 'front').release();
    expect(p.log).toEqual(['bind a-000', 'bind a-001']);
    budget = 2 * BYTES;                                        // other textures came: the next bind makes room
    tex.show('s4', 'front');
    expect(p.log).toEqual(['bind a-000', 'bind a-001', 'release a-000', 'bind a-002']);
    tex.dispose();
  });

  it('an atlas always binds (a creature is always drawn), reported once over the budget', () => {
    const s = setup({ budgetBytes: BYTES });
    const a = s.tex.show('s0', 'front');
    const b = s.tex.show('s2', 'front');
    const c = s.tex.show('s4', 'front');
    expect(s.tex.isBound('a-001') && s.tex.isBound('a-002')).toBe(true);
    expect(s.warn).toHaveBeenCalledTimes(2);
    // shown again over the budget: bound again, not reported again
    for (const l of [a, b, c]) l.release();
    s.tex.flushIdle();
    const again = [s.tex.show('s0', 'front'), s.tex.show('s2', 'front'), s.tex.show('s4', 'front')];
    expect(s.tex.isBound('a-001') && s.tex.isBound('a-002')).toBe(true);
    expect(s.warn).toHaveBeenCalledTimes(2);
    for (const l of again) l.release();
  });

  it('the guard never releases a held texture, however far over the budget the request goes', () => {
    const s = setup({ budgetBytes: 1 });
    const leases = LEGENDS.map((sp) => s.tex.show(sp, 'front'));
    expect(s.log.filter((l) => l.startsWith('release'))).toEqual([]);
    for (const sp of LEGENDS) expect(s.tex.isBound(`${sp}-front`)).toBe(true);
    for (const l of leases) l.release();
  });
});

// ---- the views lease what they show ----------------------------------------------------------------------------------

function fakeBillboard(): CreatureBillboard {
  const object = { visible: true, removeFromParent: vi.fn() };
  return { object, setFacing: vi.fn(), setPosition: vi.fn(), dispose: vi.fn() } as unknown as CreatureBillboard;
}

describe('creature textures: the world views lease the side they show and release it when they go', () => {
  const parent = { add: vi.fn() } as never;
  it('SpawnViews / LegendaryViews / RaidDen lease the front while they stand', () => {
    const leases: { sp: string; side: CreatureSide; released: boolean }[] = [];
    const leaseSprites = (sp: string, side: CreatureSide) => {
      const l = { sp, side, released: false };
      leases.push(l);
      return { release: () => { l.released = true; } };
    };
    const common = { parent, acquire: () => fakeBillboard(), leaseSprites, height: () => 0, targets: new InteractionTargets(() => undefined), interactKey: () => 'E' };
    const spawns = new SpawnViews({ ...common, descriptor: (sp, key) => ({ id: key } as never) });
    spawns.add({ id: 'w1', speciesId: 'legA', level: 5, x: 0, z: 0, isAlpha: false, engagedBy: '' });
    spawns.update({ id: 'w1', speciesId: 'legA', level: 5, x: 1, z: 0, isAlpha: false, engagedBy: '' });
    expect(leases).toEqual([{ sp: 'legA', side: 'front', released: false }]);
    spawns.remove('w1');
    expect(leases[0]!.released).toBe(true);

    const den = new RaidDen({ ...common, descriptor: (sp, key) => ({ id: key, heightM: 1 } as never) });
    den.sync({ id: 'r1', bossSpecies: 'legB', bossLevel: 50, phase: 0, x: 0, z: 0 });
    den.sync({ id: 'r1', bossSpecies: 'legB', bossLevel: 50, phase: 1, x: 0, z: 0 });   // a phase change keeps the boss
    expect(leases.slice(1)).toEqual([{ sp: 'legB', side: 'front', released: false }]);
    den.clear();
    expect(leases[1]!.released).toBe(true);

    // statics: the front's atlas while it stands, however far the player is
    const statics = new LegendaryViews({ ...common, descriptor: (sp, key) => ({ id: key } as never) });
    const live = (): string[] => leases.slice(2).filter((l) => !l.released).map((l) => `${l.sp}:${l.side}`).sort();
    statics.sync('galvan_route', new Set(['badge:circuit', 'champion:zeon:beaten', 'holds_loosed']));
    expect(live()).toEqual(['raikitsune:front', 'vespera:front', 'voltaura:front']);
    statics.setViewer(-84, 92);                                // beside raikitsune, ~150 m from vespera and voltaura
    expect(live()).toEqual(['raikitsune:front', 'vespera:front', 'voltaura:front']);
    expect(leases).toHaveLength(5);                            // one lease each, never taken again
    statics.sync('galvan_route', new Set(['badge:circuit', 'champion:zeon:beaten', 'holds_loosed', 'leg_vespera']));   // caught
    expect(live()).toEqual(['raikitsune:front', 'voltaura:front']);
    statics.clear();
    expect(leases.every((l) => l.released)).toBe(true);
    expect(NO_LEASE.release()).toBeUndefined();
  });
});

// ---- end to end on render's pool ---------------------------------------------------------------------------------------

function fakeDecoder(): AtlasDecoder {
  return {
    decode: async (url) => {
      const lv = /\.m(\d)\./.exec(url);
      const level = lv ? Number(lv[1]) : 0;
      const half = url.includes('.n.') || url.includes('.normal.') ? 2 : 1;
      return { width: (2048 / half) >> level, height: (2048 / half) >> level, close: () => {} };
    },
  };
}

const settle = async (): Promise<void> => {
  for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r));
};

describe('creature textures on render\'s BillboardPool: render frees what the client released', () => {
  it('a billboard shows once its side\'s atlas lands; hiding it and the grace period leave no atlas behind (100 cycles)', async () => {
    const cat = createSpriteCatalog(manifest(), () => undefined);
    const pool = new BillboardPool({ decoder: fakeDecoder() });
    const time = fakeTime();
    // six idle atlases may wait out the grace: most cycles re-show an idle side (no upload), every 25th the grace runs out
    const tex = new CreatureTextures({ catalog: () => cat, pool: () => pool, now: time.now, setTimer: time.setTimer, clearTimer: time.clearTimer, graceMs: 1_000, idleStatic: 6, budgetBytes: 1e12 });
    for (let i = 0; i < 100; i++) {
      const sp = LEGENDS[i % 3]!;
      const side: CreatureSide = i % 2 === 0 ? 'front' : 'back';
      const lease = tex.show(sp, side);
      const bb = pool.acquire(cat.descriptor(sp, `k${i}`)!);
      bb.setFacing(side);
      await settle();
      expect(bb.bound, `${i}`).toBe(true);
      expect(pool.atlasUsers(`${sp}-${side}`)).toBe(1);
      expect(tex.refs(`${sp}-${side === 'front' ? 'back' : 'front'}`)).toBe(0);         // the other side is never held
      expect(pool.atlasUsers(`${sp}-${side === 'front' ? 'back' : 'front'}`)).toBe(0);
      // the view goes: billboard first, then its lease
      bb.dispose();
      lease.release();
      time.advance(i % 25 === 24 ? 1_000 : 100);
    }
    expect(tex.stats().binds).toBeLessThanOrEqual(4 * 6);     // 4 grace periods × 6 sides
    time.advance(1_000);
    expect(tex.boundBytes).toBe(0);
    expect(pool.stats()).toMatchObject({ live: 0, atlases: 0, bytes: 0 });
    pool.dispose();
  });

  it('a released atlas a billboard still samples stays until the billboard goes (render users), then the sweep frees it', async () => {
    const cat = createSpriteCatalog(manifest(), () => undefined);
    const pool = new BillboardPool({ decoder: fakeDecoder() });
    const time = fakeTime();
    const tex = new CreatureTextures({ catalog: () => cat, pool: () => pool, now: time.now, setTimer: time.setTimer, clearTimer: time.clearTimer, graceMs: 1_000 });
    const lease = tex.show('legA', 'front');
    tex.prefetch('s0', 'front');
    const bb = pool.acquire(cat.descriptor('legA', 'x')!);
    await settle();
    expect(bb.bound).toBe(true);
    lease.release();                                           // a sloppy owner: the billboard is still up
    time.advance(5_000);
    expect(tex.isBound('legA-front')).toBe(true);              // the sweep never releases a sampled atlas ...
    expect(tex.isBound('a-000')).toBe(false);                  // ... while one nothing samples goes
    expect(pool.stats().atlases).toBe(1);
    bb.dispose();
    time.advance(1_000);
    expect(tex.boundBytes).toBe(0);
    expect(pool.stats().atlases).toBe(0);
    pool.dispose();
  });
});
