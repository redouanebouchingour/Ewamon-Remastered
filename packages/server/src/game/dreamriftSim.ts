/**
 * The Dreamrift balance simulation (`scripts/dreamrift-sim.ts`, `test/dreamrift-balance.test.ts`): headless runs made of
 * the real pieces, played by core's trainer AI.
 *
 * - The day: content `dreamriftDay(dayKey)` (echoes with their teams and bands, each floor's generated wild table, the
 *   relics, the caches, the boss). Nothing reads a heightfield: the floor plan is built from the day alone.
 * - The run: the real `DreamRun` (copies at level 50 healed once, attrition, caches, relics, the descent's effects).
 * - Battles: core `createBattle` / `resolveTurn` on the sides `startDream` builds (`dreamSides`); the player side is
 *   played by `chooseNpcAction` on its own rng (as the daily challenge's reference player is), the foe by core.
 * - The Deep: the real `RaidSession` (one participant per living member, each fighting privately, shared hp; no catch
 *   window), its rounds resolved as the room resolves them.
 *
 * The route a member walks on a stratum (documented, not measured per run): `grass` wild fights (half before the
 * echoes, half after), the floor's echoes shared out to the healthiest member first, the first cache after the first
 * echo won, the second after the second, the relic offer answered with its run relic if any, else the first (a held one
 * on the first standing copy). Members never flee and never skip a cache.
 */
import { TOWER, dreamriftDay } from '@ewa/content';
import type { DreamriftDay, RaidHotspot, TrainerDef } from '@ewa/content';
import { calcMaxHp, chooseNpcAction, createBattle, createRng, resolveTurn } from '@ewa/core';
import type { BattleState, ContentIndex, CreatureInstance, Rng } from '@ewa/core';
import { dreamSides } from '../rooms/battleSession';
import { DreamRun, isRunRelic } from '../rooms/dreamriftRun';
import type { DreamCacheKind, DreamFloorPlan, DreamRules } from '../rooms/dreamriftRun';
import { RaidSession } from '../rooms/raidSession';
import { rollWild } from '../rooms/spawnDirector';
import { dreamBossHpMultiplier } from './dreamrift';
import { newCreature, persistableAfterBattle, withSyntheticId } from './creatures';

export type SimProfile = 'strong' | 'weak';

/** The player teams: 3 distinct fully evolved species, strong = the tower's top two pools, weak = its second. */
export function simPool(profile: SimProfile): readonly string[] {
  const pools = TOWER.pools;
  return profile === 'strong' ? [...new Set([...pools[2]!, ...pools[3]!])].sort() : [...pools[1]!];
}

export interface SimOptions {
  readonly crew: number;
  readonly profile: SimProfile;
  /** wild fights per member per stratum */
  readonly grass: number;
  /** variants of the run's heal rules */
  readonly rules?: Partial<DreamRules>;
  /** echo team sizes per echo index (default: the day's) */
  readonly echoSizes?: readonly number[];
  /** the boss's hp multiplier for a crew of n (default the game's) */
  readonly bossHp?: (crew: number) => number;
  /** per stratum: the echoes' level (default the day's) */
  readonly echoLevels?: readonly number[];
  /** per stratum: the wild band (default the day's) */
  readonly wildLevels?: readonly (readonly [number, number])[];
  readonly bossLevel?: number;
}

export interface SimRun {
  readonly dayKey: string;
  /** 0..4 (DreamRun.depth) */
  readonly depth: number;
  readonly cleared: boolean;
  /** battle turns, crew members in parallel (a floor takes its busiest member's turns), plus the raid's rounds */
  readonly turns: number;
}

const CACHE_KIND: Readonly<Record<string, DreamCacheKind>> = { dream_cache_spring: 'spring', dream_cache_ether: 'ether', dream_cache_ember: 'ember' };

/** The run's floors from the day alone (cache ids `<zoneId>.cache<n>` as on the ground). */
export function simFloors(day: DreamriftDay): DreamFloorPlan[] {
  return day.floors.map((f) => ({
    index: f.index,
    zoneId: f.zoneId,
    deep: f.deep,
    echoes: f.echoes.map((e) => e.id),
    caches: f.caches.map((c, i) => ({ id: `${f.zoneId}.cache${i}`, kind: CACHE_KIND[c] ?? 'spring' })),
    relics: f.deep ? [] : [...f.relics],
  }));
}

/** A member's party: 3 distinct species of the profile's pool at level 50, level-up moves, a seeded ability. */
export function simTeam(rng: Rng, profile: SimProfile, content: ContentIndex, tag: string): CreatureInstance[] {
  const pool = rng.shuffle(simPool(profile));
  return pool.slice(0, 3).map((species, i) => {
    const sp = content.species(species);
    const ability = sp.abilities[rng.int(sp.abilities.length)]!;
    return withSyntheticId(newCreature(content, species, 50, { ability }), `00000000-0000-4000-8000-${tag}${String(i).padStart(12 - tag.length, '0')}`);
  });
}

/** One battle to its end, the player side played by core's trainer AI. */
function fight(sides: NonNullable<ReturnType<typeof dreamSides>>, format: 'trainer' | 'wild', seed: string, ai: Rng, content: ContentIndex): { after: CreatureInstance[]; won: boolean; turns: number } {
  let st: BattleState = createBattle({ id: seed, format, zoneId: 'dream', terrain: 'none', seed: createRng(seed).snapshot(), sides, noExp: true }, content).state;
  for (let i = 0; i < 300 && st.ended === null; i++) {
    const mine = st.sides[0].mustSwitch || !st.sides[1].mustSwitch ? chooseNpcAction(st, 0, content, ai) : null;
    st = resolveTurn(st, [mine, null], content).state;
  }
  return { after: st.sides[0].party.map((b) => persistableAfterBattle(b.creature)), won: st.ended !== null && st.ended.winner === 0, turns: st.turn };
}

/** The share of a member's copies' total max hp still standing. */
function hpShare(run: DreamRun, pid: string, content: ContentIndex): number {
  const cs = run.member(pid)?.copies ?? [];
  let hp = 0;
  let max = 0;
  for (const c of cs) {
    hp += c.hp;
    max += calcMaxHp(content.species(c.speciesId).baseHp, c.level);
  }
  return max === 0 ? 0 : hp / max;
}

/** One run of a crew through the day. */
export function simulateRun(dayKey: string, o: SimOptions, seed: string, content: ContentIndex): SimRun {
  const day = dreamriftDay(dayKey);
  const rng = createRng(`dreamsim:${seed}:${dayKey}:${o.crew}:${o.profile}`);
  const ai = rng.fork();
  const ids = Array.from({ length: o.crew }, (_, i) => `m${i}`);
  const run = new DreamRun({ runId: '00000000-0000-4000-8000-000000000000', code: 'SIMUL', dayKey, floors: simFloors(day), content, ...(o.rules !== undefined ? { rules: o.rules } : {}) }, { playerId: ids[0]!, name: ids[0]!, body: 'x' });
  const parties = new Map<string, CreatureInstance[]>();
  for (const [i, pid] of ids.entries()) {
    if (i > 0) run.join({ playerId: pid, name: pid, body: 'x' });
    const team = simTeam(rng, o.profile, content, String(i));
    parties.set(pid, team);
    run.setPresent(pid, true);
    run.pick(pid, team.map((c) => c.id), team);
    run.ready(pid, true);
  }
  let now = 1_000;
  run.begin(ids[0]!, parties, now);
  let turns = 0;
  let battleN = 0;
  /** one of `pid`'s battles, its end handed to the run as the room hands it */
  const battle = (pid: string, foe: { kind: 'echo'; trainer: TrainerDef } | { kind: 'grass'; creature: CreatureInstance }, spent: Map<string, number>): boolean => {
    const sides = dreamSides(pid, run.partyOf(pid), foe, [], content);
    if (sides === null) return false;
    battleN += 1;
    run.setInBattle(pid, true);
    const r = fight(sides, foe.kind === 'echo' ? 'trainer' : 'wild', `${seed}:${dayKey}:${battleN}`, ai, content);
    spent.set(pid, (spent.get(pid) ?? 0) + r.turns);
    run.endBattle(pid, r.after, r.won, foe.kind === 'echo' ? foe.trainer.id : null, now);
    return r.won;
  };

  for (let f = 0; f < 3 && run.phase === 'floor'; f++) {
    const floor = day.floors[f]!;
    const spent = new Map<string, number>();
    const grass = (pid: string, n: number): void => {
      for (let k = 0; k < n && run.canFight(pid).ok; k++) {
        const rec = rollWild(floor.encounterTable, 'land', rng, content, 0.9, { x: 0, z: 0 }, `sim:${battleN}`, now);
        if (rec === null) return;
        const band = o.wildLevels?.[f];
        const level = band === undefined ? rec.level : band[0] + ((rec.level - floor.levels[0]) % (band[1] - band[0] + 1));
        battle(pid, { kind: 'grass', creature: withSyntheticId(newCreature(content, rec.speciesId, level, { ability: rec.ability }), 'wild') }, spent);
      }
    };
    const first = Math.ceil(o.grass / 2);
    for (const pid of ids) grass(pid, first);
    // the echoes, the healthiest standing member first; a lost echo is open again for the next
    const echoes = floor.echoes.map((e, n) => {
      const team = o.echoSizes === undefined ? e.team : e.team.slice(0, o.echoSizes[n] ?? e.team.length);
      const lv = o.echoLevels?.[f];
      return { ...e, team: lv === undefined ? team : team.map((m) => ({ ...m, level: lv })) };
    });
    let won = 0;
    for (let guard = 0; guard < 24 && run.phase === 'floor' && !run.stairOpen; guard++) {
      const echo = echoes.find((e) => run.echoState(e.id) === 'open');
      const who = ids.filter((pid) => run.canFight(pid).ok).sort((a, b) => hpShare(run, b, content) - hpShare(run, a, content))[0];
      if (echo === undefined || who === undefined || !run.claimEcho(who, echo.id).ok) break;
      if (!battle(who, { kind: 'echo', trainer: echo }, spent)) continue;
      won += 1;
      const cache = run.plan.caches[won - 1];
      if (cache !== undefined && run.phase === 'floor') run.takeCache(who, cache.id);
    }
    const close = (): void => void (turns += Math.max(0, ...spent.values()));
    if (run.phase !== 'floor' || !run.stairOpen) {
      close();
      break;
    }
    for (const pid of ids) grass(pid, o.grass - first);
    if (run.phase !== 'floor') {
      close();
      break;
    }
    for (const m of run.crew) {
      if (!m.relicPending) continue;
      const pick = run.relicOffer.find((r) => isRunRelic(r)) ?? run.relicOffer[0]!;
      run.chooseRelic(m.playerId, pick, isRunRelic(pick) ? null : (m.copies.find((c) => c.hp > 0)?.id ?? null));
    }
    close();
    const asker = ids.find((pid) => run.living(run.member(pid)!));
    if (asker === undefined) break;
    now += 60_000;
    run.requestDescend(asker, now);
    run.tick(now + run.descendMs);
  }

  if (run.phase === 'deep') {
    const crew = run.crew.filter((m) => run.living(m)).length;
    const hotspot: RaidHotspot = { id: 'dream:sim', zoneId: 'mirevale', x: 0, z: 12, boss: { species: day.boss.species, level: o.bossLevel ?? day.boss.level, hpMultiplier: (o.bossHp ?? dreamBossHpMultiplier)(crew) }, minBadges: 0, window: { utcHour: 0, minutes: 0 } };
    const raid = new RaidSession(hotspot, rng.fork(), content, now, 'rift', undefined, { catchWindow: false });
    for (const pid of ids) {
      const m = run.member(pid)!;
      if (!run.living(m)) continue;
      raid.join(pid, run.partyOf(pid), 99, now);
      raid.ready(pid);
    }
    raid.tick(now + 1);
    for (let r = 0; r < 300 && (raid.phase === 1 || raid.phase === 2); r++) {
      for (const p of raid.active()) {
        const st = raid.viewFor(p.playerId)!;
        if (st.ended !== null) continue;
        raid.action(p.playerId, raid.round, chooseNpcAction(st, 0, content, ai));
      }
      now += 1_000;
      raid.commitRound(raid.prepareRound(), now);
      turns += 1;
    }
    for (const p of raid.participants.values()) run.updateCopies(p.playerId, p.state.sides[0].party.map((b) => persistableAfterBattle(b.creature)), now);
    if (raid.bossBattler.creature.hp <= 0) run.clear(now);
  }
  return { dayKey, depth: run.depth, cleared: run.cleared, turns };
}

export interface SimSummary {
  readonly runs: number;
  /** share of runs reaching at least depth d (index 0..4: 4 = cleared) */
  readonly reached: readonly number[];
  readonly cleared: number;
  readonly medianTurns: number;
}

/** Runs every day of `days`, `reps` times each. */
export function simulate(days: readonly string[], o: SimOptions, content: ContentIndex, reps = 1, seed = 'balance'): SimSummary {
  const runs: SimRun[] = [];
  for (const d of days) for (let k = 0; k < reps; k++) runs.push(simulateRun(d, o, `${seed}:${k}`, content));
  const reached = [0, 1, 2, 3, 4].map((d) => runs.filter((r) => r.depth >= d).length / runs.length);
  const ts = runs.map((r) => r.turns).sort((a, b) => a - b);
  return { runs: runs.length, reached, cleared: runs.filter((r) => r.cleared).length / runs.length, medianTurns: ts[Math.floor(ts.length / 2)] ?? 0 };
}
