/**
 * The whole climb, simulated: one account from the opening to the Champion, in story order.
 *
 *   pnpm --filter @ewa/server sim:climb [--seeds 40] [--seed-from 0] [--profiles careless,newcomer,careful] [--levers <file.json>]
 *                                       [--from <leg> --load <file>] [--to <leg>] [--save <file>] [--part report|sweep]
 *                                       [--json <file>] [--merge <a.json,b.json>]
 *
 * It carries `FirstHour` (first-hour-sim.ts: the same battles, grass, rewards and three players) past the second badge. The
 * numbers are the game's own (content teams, tables, shops, core battles, `game/experience.ts`); the player is a model:
 *
 * - The way: `LEGS` below, from content STORY needs, zone gates and LEAGUE_STORY_GATES, in the order the client's guide
 *   (client guide/objective.ts) sends a player: the next story scene, then the next gym. `careless` ignores the guide and
 *   meets the route's people on the road instead.
 * - The grass: no road from Mirevale to Solenne crosses tall grass or passes a trainer's sight (measured with the walker's
 *   pathfinder), so every wild fight is a detour. A new route is looked round once: `explores` fights (3 / 5 / 8), and each of
 *   its trainers met with `MEETS` (30 / 50 / 85 %). Story places with grass off the way get 40 % of that.
 * - Training: whoever follows the guide and stands more than 3 levels under a gym leader's best trains where the guide points:
 *   the nearest open zone with something in its grass, of two as near the one ahead. `TRAIN_MAX` fights at most. The guide has no such word for the story's fights or the Wardens.
 * - A lost fight: healed, `errand` wild fights (2 / 4 / 5) in the best grass near that does not flatten the team, again. After
 *   `CLIMB_TRIES` tries the story goes on as if it were won, so that later legs are still measured (`stuck`).
 * - The team: caught creatures beyond six wait in the box; at a healer the best six are taken. Shops, revives: `SHOPS`.
 *   Not used: evolution stones, TMs, rare candies (but the First Day's one), held items, the bands, Ewa Utopia, quests, dailies.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LEAGUE, ZONES, bestAttack, encounterTableFor, interiorTrainers, league, wildAnswer, zone } from '@ewa/content';
import type { EncounterTable, LeagueTrainer, TrainerDef, ZoneId } from '@ewa/content';
import { createRng } from '@ewa/core';
import type { Action, BattleState, CreatureInstance, TeamExp, Terrain } from '@ewa/core';
import type { StarterId } from '@ewa/protocol';
import { FirstHour, NO_LEVERS, PACE, PROFILES, STARTER_IDS, content, f1, mean, median, num, pct, priceOf, table } from './first-hour-sim';
import type { AtLeader, Foe, Levers, Place, Profile } from './first-hour-sim';

type ProfileId = Profile['id'];

// ─── the player, past what first-hour-sim.ts says ────────────────────────────

const MEETS: Readonly<Record<ProfileId, number>> = { careless: 0.3, newcomer: 0.5, careful: 0.85 };
const TRAIN_MAX = 10;
/** client guide/objective.ts `TRAIN_GAP` */
const TRAIN_GAP = 3;
export const CLIMB_TRIES = 8;
/** chance to think of the shop in a town, potions and revives wanted in the bag, chance per safe turn to use a revive */
const SHOPS: Readonly<Record<ProfileId, { readonly thinks: number; readonly potions: number; readonly revives: number; readonly orbs: number; readonly usesRevive: number }>> = {
  careless: { thinks: 0.3, potions: 3, revives: 0, orbs: 0, usesRevive: 0 },
  newcomer: { thinks: 0.6, potions: 6, revives: 2, orbs: 5, usesRevive: 0.15 },
  careful: { thinks: 0.95, potions: 10, revives: 4, orbs: 8, usesRevive: 0.35 },
};

// ─── levers ──────────────────────────────────────────────────────────────────

export interface ClimbLevers {
  /** any trainer's or league trainer's team by id, verbatim; a hall without its own entry follows its leader (`gymTrainers`) */
  readonly teams?: Readonly<Record<string, readonly Foe[]>>;
  /** absent = `game/experience.ts`, null = off */
  readonly teamExp?: TeamExp | null;
  readonly partnerLevel?: number;
  /** a creature given with q01's reward (`QuestDef.rewards.creature`) */
  readonly q01Creature?: { readonly species: string; readonly level: number };
  /** one try at everything and no training after a loss: the arrival levels of a player for whom everything goes well */
  readonly natural?: boolean;
  /** the share of players who, beaten twice by the same trainer, do what the guide then says (client guide/lesson.ts) */
  readonly lesson?: number;
  /** added to the levels of a zone's wild creatures */
  readonly wild?: Readonly<Partial<Record<ZoneId, number>>>;
}

function toBase(lv: ClimbLevers): Levers {
  const t = lv.teams ?? {};
  const some = <K extends string>(k: K, v: readonly Foe[] | undefined): Partial<Record<K, readonly Foe[]>> => (v === undefined ? {} : ({ [k]: v } as Record<K, readonly Foe[]>));
  return {
    ...NO_LEVERS,
    ...some('mira', t.verdant_gym), ...some('karn', t.blaze_gym), ...some('sable', t.sable_mire), ...some('kindler', t['ash_route.kindler']), ...some('hiker', t['ash_route.hiker']),
    ...(lv.teamExp === undefined ? {} : { teamExp: lv.teamExp }),
    ...(lv.q01Creature === undefined ? {} : { partner: { choice: [lv.q01Creature.species], level: lv.q01Creature.level } }),
    ...(lv.partnerLevel === undefined ? {} : { partnerLevel: lv.partnerLevel }),
  };
}

// ─── places ──────────────────────────────────────────────────────────────────

const TERRAIN: Readonly<Record<string, Terrain>> = { capital: 'none' };

/** A town's healer and one grass its players train in: metres from the nurse to that grass (first-hour-sim.ts `WALK2` pathfinder). */
function ground(route: ZoneId, healerToGrass: number, potion: Place['potion'], lv: ClimbLevers): Place {
  const z = zone(route);
  const t = encounterTableFor(route)!;
  const up = lv.wild?.[route] ?? 0;
  const shifted: EncounterTable = up === 0 ? t : { ...t, slots: t.slots.map((s) => ({ ...s, levelMin: s.levelMin + up, levelMax: s.levelMax + up })) };
  return { route: z, table: shifted, terrain: TERRAIN[z.biome] ?? (z.biome as Terrain), healerToGrass, healerToShop: 17, healerToGym: 51, hallAgain: 45, potion };
}

/** Crossings between two zones by their links. */
function hops(from: ZoneId, to: ZoneId): number | null {
  const seen = new Map<ZoneId, number>([[from, 0]]);
  for (const [at, n] of seen) for (const next of Object.values(zone(at).links) as ZoneId[]) if (!seen.has(next)) seen.set(next, n + 1);
  return seen.get(to) ?? null;
}

const topOf = (p: Place): number => Math.max(...p.table.slots.filter((s) => (s.medium ?? 'land') === 'land').map((s) => s.levelMax));

export const LEGS = ['mira', 'karn', 'maren', 'zia', 'petra', 'nyx', 'rell', 'sylvane', 'league'] as const;
export type Leg = (typeof LEGS)[number];

/** The gym of each leg after the second, by league id. */
const GYM_OF: Readonly<Partial<Record<Leg, string>>> = { maren: 'tidal_gym', zia: 'volt_gym', petra: 'stone_gym', nyx: 'phantom_gym', rell: 'iron_gym', sylvane: 'draco_gym' };

const LEAGUE_BADGES: readonly string[] = LEAGUE.flatMap((l) => (l.badge === null ? [] : [l.badge]));
const BOSS_ZONE = new Map<string, ZoneId>(ZONES.flatMap((z) => z.trainers.map((t) => [t.id, z.id] as const)));
/** The guide's word after losing (client guide/lesson.ts): from the second loss on; who has the move grows to so many levels under the leader's best; a search of so many fights. */
const LESSON_LOSSES = 2;
const LESSON_LEVELS = 5;
const LESSON_SEARCH = 14;
const TRAINER = new Map<string, TrainerDef>(ZONES.flatMap((z) => z.trainers.map((t) => [t.id, t] as const)));

// ─── results ─────────────────────────────────────────────────────────────────

export interface Step {
  /** league id or trainer id */
  readonly id: string;
  readonly leg: Leg;
  /** the try that won, or null when the story had to carry the player on */
  readonly wonAt: number | null;
  readonly hallLosses: number;
  readonly at: AtLeader | null;
  /** since the leg began: wild fights, trainer fights, minutes */
  readonly wild: number;
  readonly trainers: number;
  readonly minutes: number;
}

export interface ClimbRun {
  readonly starter: StarterId;
  readonly profile: ProfileId;
  readonly seed: string;
  readonly steps: readonly Step[];
  /** first try per optional trainer met, and per hall trainer */
  readonly firsts: Readonly<Record<string, boolean>>;
  /** minutes and wild fights at the first evolution, and the badge minutes, for the first hour's questions */
  readonly evolvedAt: { readonly minute: number; readonly wild: number; readonly fights: number } | null;
  readonly badgeOne: { readonly minute: number; readonly fights: number } | null;
  /** battles fought when the second badge fell */
  readonly karnFights: number | null;
}

/** Everything a leg needs to start from. Plain data. */
export interface Snapshot {
  readonly starter: StarterId;
  readonly profile: ProfileId;
  readonly seed: string;
  readonly leg: Leg;
  readonly save: Record<string, unknown>;
}

// ─── the climber ─────────────────────────────────────────────────────────────

const bst = (c: CreatureInstance): number => {
  const s = content.species(c.speciesId);
  return s.baseHp + s.baseAtk + s.baseDef + s.baseSpd;
};

export class Climber extends FirstHour {
  private box: CreatureInstance[] = [];
  /** the trainer this leg stands before, and whether the player does what the guide says after two losses */
  private facing: { readonly id: string; readonly zone: ZoneId; readonly team: readonly Foe[]; follows?: boolean } | null = null;
  private seeks: string | null = null;
  private grounds: readonly Place[] = [];
  /** the next leader's team: what a player who thinks ahead catches and packs for */
  private ahead: readonly Foe[] = [];
  readonly steps: Step[] = [];
  evolvedAt: ClimbRun['evolvedAt'] = null;
  badgeOne: ClimbRun['badgeOne'] = null;
  karnFights: number | null = null;
  private leg: Leg = 'mira';
  private legWild = 0;
  private legTrainers = 0;
  private legSeconds = 0;

  constructor(readonly who: { readonly starter: StarterId; readonly profile: ProfileId; readonly seed: string }, private readonly climb: ClimbLevers) {
    super(`${who.starter}:${who.profile}:${who.seed}`, who.starter, PROFILES[who.profile], toBase(climb));
  }

  private get shops(): (typeof SHOPS)[ProfileId] {
    return SHOPS[this.who.profile];
  }

  private get tries(): number {
    return this.climb.natural === true ? 1 : CLIMB_TRIES;
  }

  private get guided(): boolean {
    return this.who.profile !== 'careless';
  }

  // ── save and load ──────────────────────────────────────────────────────────

  snapshot(leg: Leg): Snapshot {
    const save = {
      party: this.party, box: this.box, bag: this.bag, money: this.money, spent: this.spent, seconds: this.seconds, caught: [...this.caughtSpecies], counters: [...this.counters], trainerExp: this.trainerExp,
      nextId: this.nextId, wild: this.wild, trainersFought: this.trainersFought, catches: this.catches, battleWins: this.battleWins, badge: this.badge, firsts: [...this.firstsPaid], questClaimed: this.questClaimed,
      journalClaimed: this.journalClaimed, battles: this.battles, evolvedAt: this.evolvedAt, badgeOne: this.badgeOne,
    };
    return { ...this.who, leg, save: JSON.parse(JSON.stringify(save)) as Record<string, unknown> };
  }

  restore(s: Snapshot): void {
    const d = JSON.parse(JSON.stringify(s.save)) as {
      party: CreatureInstance[]; box: CreatureInstance[]; bag: Record<string, number>; money: number; spent: number; seconds: number; caught: string[]; counters: [string, Record<string, number>][]; trainerExp: number;
      nextId: number; wild: number; trainersFought: number; catches: number; battleWins: number; badge: boolean; firsts: string[]; questClaimed: boolean; journalClaimed: boolean; battles: number;
      evolvedAt: ClimbRun['evolvedAt']; badgeOne: ClimbRun['badgeOne'];
    };
    this.party = d.party;
    this.box = d.box;
    this.bag = d.bag;
    this.money = d.money;
    this.spent = d.spent;
    this.seconds = d.seconds;
    for (const c of d.caught) this.caughtSpecies.add(c);
    for (const [k, v] of d.counters) this.counters.set(k, v);
    this.trainerExp = d.trainerExp;
    this.nextId = d.nextId;
    this.wild = d.wild;
    this.trainersFought = d.trainersFought;
    this.catches = d.catches;
    this.battleWins = d.battleWins;
    this.badge = d.badge;
    for (const x of d.firsts) this.firstsPaid.add(x);
    this.questClaimed = d.questClaimed;
    this.journalClaimed = d.journalClaimed;
    this.battles = d.battles;
    this.evolvedAt = d.evolvedAt;
    this.badgeOne = d.badgeOne;
  }

  // ── the team ───────────────────────────────────────────────────────────────

  protected override toBox(c: CreatureInstance): void {
    this.box.push(c);
  }

  /** What a creature is worth to this player: its level and how grown it looks; a careful one also weighs the next leader's types. */
  private worth(c: CreatureInstance): number {
    const base = (c.level + 8) * Math.sqrt(bst(c));
    if (this.p.picksByType < 0.5 || this.ahead.length === 0) return base;
    return base * mean(this.ahead.map((f) => Math.sqrt(Math.sqrt(this.matchup(c, content.species(f.species))))));
  }

  /** At a healer (the box stands beside the nurse): the best six walk on. */
  protected override healParty(): void {
    if (this.box.length > 0) {
      const star = this.facing?.follows === true ? this.star([...this.party, ...this.box]) : null;
      const all = [...this.party, ...this.box].sort((a, b) => Number(b === star) - Number(a === star) || this.worth(b) - this.worth(a));
      this.party = all.slice(0, 6);
      this.box = all.slice(6);
      this.front([...this.party].sort((a, b) => b.level - a.level || b.exp - a.exp)[0]!.id);
    }
    super.healParty();
  }

  protected override get orbs(): number {
    return super.orbs + this.has('prism_orb');
  }

  protected override pickOrb(throws: number): string {
    const owned = ['spark_orb', 'crest_orb', 'prism_orb'].filter((o) => this.has(o) > 0);
    if (owned.length === 1) return owned[0]!;
    if (this.p.softens ? throws > 2 : this.rng.next() < 0.4) return owned[owned.length - 1]!;
    return owned[0]!;
  }

  protected override wantsToCatch(foe: CreatureInstance): boolean {
    if (this.place === undefined || this.steps.length < 2) return super.wantsToCatch(foe);
    if (foe.speciesId === this.seeks) return this.orbs > 0;
    if (this.orbs === 0 || this.caughtSpecies.has(foe.speciesId)) return false;
    if (this.party.length < 6) return this.rng.next() < Math.max(0.6, this.p.keepsCatching);
    const worst = Math.min(...this.party.map((c) => this.worth(c)));
    // new, and better than the weakest that walks along: yes; new only: now and then
    return this.rng.next() < (this.worth(foe) > worst ? Math.max(0.4, this.p.knows) : this.p.keepsCatching * 0.4);
  }

  protected override choose(st: BattleState, ctx: { wants: boolean; throws: number; potions: number; wild: boolean }): Action {
    const s = st.sides[0];
    const me = s.party[s.active]!;
    if (!ctx.wild && this.has('revive') > 0 && me.creature.hp / me.maxHp > 0.5) {
      const down = s.party.map((b, i) => ({ b, i })).filter((x) => x.b.creature.hp <= 0).sort((a, b) => b.b.creature.level - a.b.creature.level)[0];
      if (down !== undefined && this.rng.next() < this.shops.usesRevive) return { kind: 'item', item: 'revive', target: down.i };
    }
    // told which type to bring, half of the turns go to it
    if (!ctx.wild && this.facing?.follows === true && this.rng.next() < 0.5) {
      const ready = me.creature.moves.filter((m) => m.pp > 0 && (me.volatile.choiceLockedMove === null || me.volatile.choiceLockedMove === m.id));
      const hit = bestAttack(ready.map((m) => m.id), this.facing.team);
      const with_ = ready.find((m) => content.move(m.id).type === hit?.type && content.move(m.id).power >= 40);
      if (with_ !== undefined) return { kind: 'move', move: with_.id };
    }
    return super.choose(st, ctx);
  }

  protected override grow(learn: readonly { id: string; move: string }[]): void {
    const before = this.party.map((c) => c.speciesId);
    super.grow(learn);
    if (this.evolvedAt === null && this.party.some((c, i) => c.speciesId !== before[i])) this.evolvedAt = { minute: this.seconds / 60, wild: this.wild, fights: this.battles };
  }

  // ── errands ────────────────────────────────────────────────────────────────

  protected override shopForGym(): void {
    if (this.steps.length < 2) return super.shopForGym();
    if (this.rng.next() >= this.shops.thinks) return;
    this.walk(this.place.healerToShop * 2);
    this.spend(PACE.shop);
    // never the last coin: three fifths of the purse at most
    const keep = this.money * 0.4;
    const take = (item: string, want: number): void => this.buy(item, Math.min(want, Math.floor(Math.max(0, this.money - keep) / priceOf(item))));
    const lead = this.leadLevel;
    take(lead < 14 ? 'potion' : lead < 26 ? 'superpotion' : this.place.potion, this.shops.potions - this.strongPotions(lead));
    take('revive', this.shops.revives - this.has('revive'));
    if (this.orbs < 3) take(lead < 24 ? 'crest_orb' : 'prism_orb', this.shops.orbs);
  }

  private strongPotions(lead: number): number {
    return this.has('max_potion') + this.has('hyper_potion') + (lead < 26 ? this.has('superpotion') : 0) + (lead < 14 ? this.has('potion') : 0);
  }

  /** The best grass near for a team at this level: the highest that tops out at most 4 levels over the lead, else the lowest. */
  private safeGround(): Place {
    const by = [...this.grounds].sort((a, b) => topOf(b) - topOf(a));
    return by.find((g) => topOf(g) <= this.leadLevel + 4) ?? by[by.length - 1] ?? this.place;
  }

  /** Who the guide says to put first against `facing`: whoever has the move that hits most of the team hard. */
  private star(pool: readonly CreatureInstance[]): CreatureInstance | null {
    const team = this.facing!.team;
    const able = pool.flatMap((c) => {
      const hit = bestAttack(c.moves.map((m) => m.id), team);
      return hit === null ? [] : [{ c, score: hit.worth * (c.level + 8) }];
    });
    return able.sort((a, b) => b.score - a.score)[0]?.c ?? null;
  }

  /** Beaten twice: somebody with the right move walks along, from the box or from the grass that has one. */
  private lesson(): void {
    const f = this.facing;
    if (f === null || this.climb.lesson === undefined) return;
    const t = this.fights[f.id];
    if (t === undefined || t.tries - t.wins < LESSON_LOSSES) return;
    f.follows ??= this.rng.next() < this.climb.lesson;
    if (!f.follows) return;
    if (this.star([...this.party, ...this.box]) === null) this.fetch(f);
    // the levels it names, or as far as ten fights go
    const top = Math.max(...f.team.map((m) => m.level));
    const here = this.place;
    this.place = this.safeGround();
    this.healParty();
    for (let n = 0; n < TRAIN_MAX && (this.leadLevel < top || (this.star(this.party)?.level ?? top) < top - LESSON_LEVELS); n++) {
      if (this.needsHealer) this.healTrip(0);
      this.wildFight();
    }
    this.place = here;
  }

  /** The wild one that has the move, from the grass the guide leads to. */
  private fetch(f: NonNullable<Climber['facing']>): void {
    const at = LEGS.indexOf(this.leg);
    const badges = LEAGUE_BADGES.slice(0, at);
    const open = ZONES.filter((z) => z.kind !== 'wild' && (z.gate === null || badges.includes(z.gate))).map((z) => z.id);
    const answer = wildAnswer(f.team, open, (z) => hops(f.zone, z));
    if (answer === null) return;
    const here = this.place;
    this.place = ground(answer.zoneId, 150 + 200 * (hops(f.zone, answer.zoneId) ?? 0), here.potion, this.climb);
    this.seeks = answer.species;
    this.healParty();
    if (this.orbs < 5) this.buy('crest_orb', 5);
    this.walk(this.place.healerToGrass);
    for (let n = 0; n < LESSON_SEARCH && this.seeks !== null && this.orbs > 0; n++) {
      if (this.needsHealer) this.healTrip(0);
      if (this.wildFight() === 'caught' && [...this.party, ...this.box].some((c) => c.speciesId === answer.species)) this.seeks = null;
    }
    this.seeks = null;
    this.walk(this.place.healerToGrass);
    this.place = here;
  }

  protected override readyFor(foe: Foe, key: string): void {
    super.readyFor(foe, key);
    if (this.facing?.id !== key || this.facing.follows !== true) return;
    const star = this.star(this.party.filter((c) => c.hp > 0));
    if (star !== null && star.level >= this.leadLevel - LESSON_LEVELS) this.front(star.id);
  }

  protected override regroup(): void {
    this.lesson();
    if (this.climb.natural === true && this.steps.length >= 2) return this.healParty();
    if (this.steps.length < 2) return super.regroup();
    const here = this.place;
    const g = this.safeGround();
    this.place = { ...g, healerToGym: here.healerToGym, hallAgain: here.hallAgain };
    super.regroup();
    this.place = here;
  }

  /** A look round a new place: `share` of the profile's wild fights, and its trainers when it strays past them. */
  private explore(place: Place, share: number, trainers: readonly string[]): void {
    const here = this.place;
    this.place = place;
    const n = Math.max(1, Math.round(this.p.explores * share));
    const met = trainers.filter(() => this.rng.next() < MEETS[this.who.profile]).map((id) => ({ t: TRAINER.get(id)!, at: this.rng.int(n) }));
    for (const it of place.route.items) if (this.rng.next() < this.p.findsItem * 0.4) this.add({ [it.item]: it.qty });
    for (let k = 0; k < n; k++) {
      for (const m of met) {
        if (m.at !== k) continue;
        if (this.needsHealer) this.healTrip(0);
        this.walk(90);
        this.npcFight(m.t.id, m.t.id, this.teamOf(m.t), m.t.reward, false, 'trainer', sideOf(m.t));
        this.walk(90);
      }
      if (this.needsHealer) this.healTrip(0);
      this.wildFight();
    }
    if (this.needsHealer) this.healTrip(0);
    this.place = here;
  }

  private teamOf(t: { readonly id: string; readonly team: readonly { readonly species: string; readonly level: number }[] }): readonly Foe[] {
    return this.climb.teams?.[t.id] ?? t.team.map((m) => ({ species: m.species, level: m.level }));
  }

  // ── a leg ──────────────────────────────────────────────────────────────────

  begin(leg: Leg): void {
    this.leg = leg;
    this.rng = createRng(`climb:${this.who.starter}:${this.who.profile}:${this.who.seed}:${leg}`);
    this.legWild = this.wild;
    this.legTrainers = this.trainersFought;
    this.legSeconds = this.seconds;
  }

  private record(id: string, wonAt: number | null, hallLosses: number, at: AtLeader | null): void {
    this.steps.push({ id, leg: this.leg, wonAt, hallLosses, at, wild: this.wild - this.legWild, trainers: this.trainersFought - this.legTrainers, minutes: (this.seconds - this.legSeconds) / 60 });
  }

  /** Healed in town, and a word with the shop. */
  private town(): void {
    this.healParty();
    this.shopForGym();
  }

  /** A story fight, until won: `metres` from the healer to where it stands. */
  private boss(id: string, metres: number): void {
    const t = TRAINER.get(id)!;
    const team = this.teamOf(t);
    const here = this.place;
    this.facing = { id, zone: BOSS_ZONE.get(id)!, team };
    this.place = { ...here, healerToGym: metres };
    this.walk(metres);
    const at = this.standing();
    let wonAt: number | null = null;
    for (let k = 1; k <= this.tries && wonAt === null; k++) {
      this.readyFor(team[0]!, id);
      this.spend(k === 1 ? PACE.scene : 10);
      if (this.npcFight(id, id, team, t.reward, false, 'trainer', sideOf(t))) wonAt = k;
      else this.regroup();
    }
    this.record(id, wonAt, 0, at);
    this.facing = null;
    this.place = here;
  }

  /** The guide's word before a gym: whoever's best stands more than 3 under the leader's trains where it points. */
  private train(top: number, at: Place): void {
    if (!this.guided) return;
    const here = this.place;
    this.place = at;
    let gone = false;
    for (let n = 0; n < TRAIN_MAX && this.leadLevel < top - TRAIN_GAP; n++) {
      if (!gone) this.walk(at.healerToGrass);
      gone = true;
      if (this.needsHealer) this.healTrip(0);
      this.wildFight();
    }
    if (gone) this.walk(at.healerToGrass);
    this.place = here;
  }

  private leader(l: LeagueTrainer, guideGround: Place | null): void {
    const team = this.teamOf(l);
    if (guideGround !== null) this.train(Math.max(...team.map((m) => m.level)), guideGround);
    this.town();
    this.facing = { id: l.id, zone: l.zoneId, team };
    this.walk(this.place.healerToGym);
    const hall = l.stage === 'gym' ? interiorTrainers(l.zoneId).filter((t) => t.id.startsWith(`${l.zoneId}.gym.`)) : [];
    const g = this.gym(l, team, hall, hall.map((t) => this.climb.teams?.[t.id]), [...hall.map((t) => t.id), l.id], 60, this.tries, this.tries);
    this.facing = null;
    this.record(l.id, g.wonAt, g.hallLosses, g.atLeader);
  }

  /** The leg's way, in the guide's order. Metres: roads and towns crossed, door to door. */
  play(leg: Leg): void {
    const G = (route: ZoneId, m: number, potion: Place['potion'] = 'hyper_potion'): Place => ground(route, m, potion, this.climb);
    this.begin(leg);
    const gym = GYM_OF[leg];
    this.ahead = gym !== undefined ? this.teamOf(league(gym)) : leg === 'league' ? this.teamOf(league('veil')) : [];
    switch (leg) {
      case 'mira': {
        const r = this.run(1);
        this.record('verdant_gym', r.wonAt, r.hallLosses, r.atMira);
        this.badge = true;
        this.badgeOne = { minute: this.seconds / 60, fights: this.battles };
        return;
      }
      case 'karn': {
        const e = this.legTwo();
        this.record('blaze_gym', e.wonAt, e.hallLosses, e.atLeader);
        this.karnFights = this.battles;
        return;
      }
      case 'maren': {
        const [ash, tide] = [G('ash_route', 83), G('tide_route', 123)];
        this.grounds = [ash, tide];
        this.place = tide;
        this.walk(67 + 199 + 57);
        this.town();
        if (this.guided) this.tide(tide);
        this.spend(PACE.scene);
        this.leader(league('tidal_gym'), tide);
        return;
      }
      case 'zia': {
        const [tide, galvan] = [G('tide_route', 89), G('galvan_route', 118)];
        this.grounds = [tide, galvan];
        this.place = tide;
        this.walk(67 + 197 + 60);
        if (!this.guided) this.tide(tide);
        this.town();
        this.spend(PACE.scene);
        if (this.guided) this.explore(galvan, 1, ['galvan_route.rocker', 'galvan_route.guard']);
        this.leader(league('volt_gym'), galvan);
        return;
      }
      case 'petra': {
        const [galvan, deepcut] = [G('galvan_route', 92), G('deepcut_route', 172)];
        this.grounds = [galvan, deepcut];
        this.place = galvan;
        this.walk(67 + 198 + 60);
        if (!this.guided) this.explore(galvan, 1, ['galvan_route.rocker', 'galvan_route.guard']);
        this.town();
        if (this.guided) this.deepcut(deepcut);
        this.spend(PACE.scene);
        this.leader(league('stone_gym'), deepcut);
        return;
      }
      case 'nyx': {
        const [deepcut, hollow] = [G('deepcut_route', 141), G('hollow_route', 93)];
        this.grounds = [deepcut, hollow];
        this.place = deepcut;
        this.walk(67 + 199 + 56);
        if (!this.guided) this.deepcut(deepcut);
        this.town();
        this.spend(PACE.scene);
        this.leader(league('phantom_gym'), hollow);
        return;
      }
      case 'rell': {
        const [deepcut, observatory, hollow] = [G('deepcut_route', 141), G('umbral_observatory', 132), G('hollow_route', 93)];
        this.grounds = [deepcut, hollow, observatory];
        this.place = observatory;
        this.town();
        this.explore(observatory, 0.4, []);
        this.spend(PACE.scene * 2);
        this.healParty();
        this.boss('sable_observatory', 230);
        this.healParty();
        this.boss('reeve_observatory', 157);
        this.town();
        this.walk(89 + 200 + 59);
        const [hollowBack, siege] = [G('hollow_route', 82, 'max_potion'), G('siege_route', 101, 'max_potion')];
        this.explore(hollowBack, 1, ['hollow_route.medium', 'hollow_route.clerk']);
        this.grounds = [hollowBack, siege];
        this.place = hollowBack;
        this.town();
        this.spend(PACE.scene);
        this.boss('hollis_siege', 60);
        this.leader(league('iron_gym'), siege);
        return;
      }
      case 'sylvane': {
        const [siege, sky, ascent] = [G('siege_route', 103), G('skyrend', 85), G('ascent_route', 96)];
        this.grounds = [siege, sky, ascent];
        this.place = siege;
        this.town();
        this.walk(67 + 200 + 60);
        this.explore(siege, 1, ['siege_route.sentinel', 'siege_route.engineer']);
        this.spend(PACE.scene * 2);
        this.leader(league('draco_gym'), sky);
        return;
      }
      case 'league': {
        const ascent = G('ascent_route', 96);
        this.place = ascent;
        this.town();
        this.explore(ascent, 1, ['ascent_route.tamer', 'ascent_route.warden_pilgrim']);
        const [eclipse, solenne, spire] = [G('eclipse_shrine', 111, 'max_potion'), G('solenne', 91, 'max_potion'), G('celestial_spire', 156, 'max_potion')];
        this.walk(218 + 159 + 58);
        this.explore(eclipse, 0.4, []);
        this.grounds = [solenne, eclipse, spire];
        this.place = spire;
        this.town();
        // Mire Route remembered again: the way there and back by fast travel, two scenes
        this.spend(PACE.scene * 4 + 120);
        this.explore(spire, 0.4, []);
        this.town();
        this.boss('varn_spire', 216);
        this.spend(PACE.scene * 3);
        for (const id of ['veil', 'aurelia', 'kirei', 'zeon']) {
          this.ahead = this.teamOf(league(id));
          this.leader(league(id), null);
        }
      }
    }
  }

  private tide(tide: Place): void {
    this.explore(tide, 1, ['tide_route.swimmer', 'tide_route.fisher']);
    this.healParty();
    this.boss('sable_tide', 144);
    this.healParty();
  }

  private deepcut(deepcut: Place): void {
    this.explore(deepcut, 1, ['deepcut_route.breaker', 'deepcut_route.digger']);
    this.healParty();
    this.boss('sable_deepcut', 104);
    this.healParty();
  }

  firsts(): Record<string, boolean> {
    return Object.fromEntries(Object.entries(this.fights).flatMap(([k, t]) => (t.first === null ? [] : [[k, t.first]])));
  }
}

function sideOf(t: TrainerDef): { doubles?: boolean; bands?: NonNullable<TrainerDef['bands']> } {
  return { ...(t.doubles === true ? { doubles: true } : {}), ...(t.bands === undefined ? {} : { bands: t.bands }) };
}

/** One climb, from the start or from a saved arrival, through `to`. `save` hears the state before every leg. */
export function climbOnce(who: Climber['who'], lv: ClimbLevers = {}, o: { from?: Snapshot; to?: Leg; save?: (s: Snapshot) => void } = {}): ClimbRun {
  const c = new Climber(who, lv);
  const first = o.from === undefined ? 0 : LEGS.indexOf(o.from.leg);
  if (o.from !== undefined) c.restore(o.from);
  // the legs behind a loaded save count as played (`steps.length` tells the first two legs' own rules from the rest)
  const behind: Step[] = LEGS.slice(0, first).map((leg) => ({ id: `(${leg})`, leg, wonAt: 1, hallLosses: 0, at: null, wild: 0, trainers: 0, minutes: 0 }));
  c.steps.push(...behind);
  for (let i = first; i <= LEGS.indexOf(o.to ?? 'league'); i++) {
    o.save?.(c.snapshot(LEGS[i]!));
    c.play(LEGS[i]!);
  }
  return { ...who, steps: c.steps.slice(behind.length), firsts: c.firsts(), evolvedAt: c.evolvedAt, badgeOne: c.badgeOne, karnFights: c.karnFights };
}

// ─── tables ──────────────────────────────────────────────────────────────────

/** Every measured fight of the climb in the guide's order. */
export const FIGHTS: readonly { readonly id: string; readonly name: string }[] = [
  { id: 'verdant_gym', name: 'Mira' }, { id: 'blaze_gym', name: 'Karn' }, { id: 'sable_tide', name: 'Sable, Tide Route' }, { id: 'tidal_gym', name: 'Maren' }, { id: 'volt_gym', name: 'Zia' },
  { id: 'sable_deepcut', name: 'Sable, Deepcut' }, { id: 'stone_gym', name: 'Petra' }, { id: 'phantom_gym', name: 'Nyx' }, { id: 'sable_observatory', name: 'Sable, Observatory' },
  { id: 'reeve_observatory', name: 'Reeve' }, { id: 'hollis_siege', name: 'Hollis' }, { id: 'iron_gym', name: 'Rell' }, { id: 'draco_gym', name: 'Sylvane' }, { id: 'varn_spire', name: 'Varn' },
  { id: 'veil', name: 'Veil' }, { id: 'aurelia', name: 'Aurelia' }, { id: 'kirei', name: 'Kirei' }, { id: 'zeon', name: 'Zeon' },
];

function levelsOf(id: string, lv: ClimbLevers): string {
  const team = lv.teams?.[id] ?? (TRAINER.get(id) ?? league(id)).team;
  return team.map((m) => m.level).join('/');
}

const stepsOf = (runs: readonly ClimbRun[], id: string): Step[] => runs.flatMap((r) => r.steps.filter((s) => s.id === id));
const try1 = (s: readonly Step[]): number => (s.length === 0 ? Number.NaN : s.filter((x) => x.wonAt === 1).length / s.length);
const try12 = (s: readonly Step[]): number => (s.length === 0 ? Number.NaN : s.filter((x) => x.wonAt !== null && x.wonAt <= 2).length / s.length);
const stat = (s: readonly Step[], f: (a: AtLeader) => number): number => mean(num(s.map((x) => x.at)).map(f));

export function report(runs: readonly ClimbRun[], profile: ProfileId, lv: ClimbLevers): string {
  const mine = runs.filter((r) => r.profile === profile);
  return table(
    ['fight', 'levels', 'try 1', 'tries 1+2', 'worst starter 1+2', `stuck after ${CLIMB_TRIES}`, 'hall losses', 'lead', 'team average', 'team', 'evolved', 'wild fights', 'trainer fights', 'minutes', 'money', 'hour'],
    FIGHTS.flatMap(({ id, name }) => {
      const s = stepsOf(mine, id);
      if (s.length === 0) return [];
      const worst = Math.min(...STARTER_IDS.map((x) => try12(stepsOf(mine.filter((r) => r.starter === x), id))));
      return [[name, levelsOf(id, lv), pct(try1(s)), pct(try12(s)), pct(worst), pct(s.filter((x) => x.wonAt === null).length / s.length), f1(mean(s.map((x) => x.hallLosses))), f1(stat(s, (a) => a.lead)), f1(stat(s, (a) => a.average)),
        f1(stat(s, (a) => a.team)), f1(stat(s, (a) => a.evolved)), f1(mean(s.map((x) => x.wild))), f1(mean(s.map((x) => x.trainers))), f1(median(s.map((x) => x.minutes))), Math.round(stat(s, (a) => a.money)), f1(stat(s, (a) => a.minutes) / 60)]];
    }),
  );
}

/** When the first evolution comes (part of the first hour): shares of runs, by the first badge, five fights on, and before Karn is beaten. */
export function reportEvolution(all: readonly { readonly name: string; readonly runs: readonly ClimbRun[] }[]): string {
  return table(
    ['variant', 'player', 'by badge 1', 'within 5 fights after', 'within 10', 'before Karn fell', 'median minute', 'Karn try 1', 'Karn 1+2'],
    all.flatMap((a) => (['careless', 'newcomer', 'careful'] as const).flatMap((p) => {
      const rs = a.runs.filter((r) => r.profile === p && r.badgeOne !== null);
      if (rs.length === 0) return [];
      const by = (n: number): string => pct(rs.filter((r) => r.evolvedAt !== null && r.evolvedAt.fights <= r.badgeOne!.fights + n).length / rs.length);
      const karn = stepsOf(rs, 'blaze_gym');
      const before = rs.filter((r) => r.evolvedAt !== null && r.evolvedAt.fights < (r.karnFights ?? 0)).length / rs.length;
      return [[a.name, p, by(0), by(5), by(10), pct(before), f1(median(num(rs.map((r) => r.evolvedAt)).map((e) => e.minute))), pct(try1(karn)), pct(try12(karn))]];
    })),
  );
}

/** After losing: share of runs that win a fight within three, five and all tries, of everyone and of those who lost twice. */
export function reportLesson(all: readonly { readonly name: string; readonly runs: readonly ClimbRun[] }[], profile: ProfileId): string {
  const within = (s: readonly Step[], n: number): string => (s.length < 10 ? '-' : pct(s.filter((x) => x.wonAt !== null && x.wonAt <= n).length / s.length));
  return table(
    ['fight', ...all.flatMap((a) => [`${a.name}: within 3`, 'within 5', `within ${CLIMB_TRIES}`, 'of those beaten twice: next 2'])],
    FIGHTS.flatMap(({ id, name }) => {
      const per = all.map((a) => stepsOf(a.runs.filter((r) => r.profile === profile), id));
      if (per.every((s) => s.length === 0)) return [];
      return [[name, ...per.flatMap((s) => [within(s, 3), within(s, 5), within(s, CLIMB_TRIES), within(s.filter((x) => x.wonAt === null || x.wonAt > 2), 4)])]];
    }),
  );
}

/** Share of runs that win a fight on the first try and within two. */
export function rates(runs: readonly ClimbRun[], id: string): { readonly try1: number; readonly try12: number; readonly lead: number } {
  const s = stepsOf(runs, id);
  return { try1: try1(s), try12: try12(s), lead: stat(s, (a) => a.lead) };
}

/** First-try rate per optional trainer and hall trainer. */
export function reportSmall(runs: readonly ClimbRun[]): string {
  const known = new Set(FIGHTS.map((x) => x.id));
  const ids = [...new Set(runs.flatMap((r) => Object.keys(r.firsts)))].filter((k) => !known.has(k) && k.includes('.'));
  const rate = (p: ProfileId, id: string): string => {
    const f = runs.filter((r) => r.profile === p && r.firsts[id] !== undefined).map((r) => r.firsts[id]!);
    return f.length < 5 ? '-' : `${pct(f.filter((x) => x).length / f.length)} (${f.length})`;
  };
  return table(['trainer', 'careless', 'newcomer', 'careful'], ids.map((id) => [id, rate('careless', id), rate('newcomer', id), rate('careful', id)]));
}

/** One row per fight, one column pair per lever: lead (team average) on arrival and the two win rates. */
export function compare(all: readonly { readonly name: string; readonly lv: ClimbLevers; readonly runs: readonly ClimbRun[] }[], profile: ProfileId): string {
  return table(
    ['fight', 'levels', ...all.flatMap((a) => [`${a.name}: lead (average)`, 'try 1 / 1+2'])],
    FIGHTS.flatMap(({ id, name }) => {
      const per = all.map((a) => stepsOf(a.runs.filter((r) => r.profile === profile), id));
      if (per.every((s) => s.length === 0)) return [];
      return [[name, levelsOf(id, all[0]!.lv), ...per.flatMap((s) => [`${f1(stat(s, (x) => x.lead))} (${f1(stat(s, (x) => x.average))})`, `${pct(try1(s))} / ${pct(try12(s))}`])]];
    }),
  );
}

function main(): void {
  const arg = (n: string, fallback: string): string => {
    const i = process.argv.indexOf(`--${n}`);
    return i >= 0 ? (process.argv[i + 1] ?? fallback) : fallback;
  };
  type Result = { name: string; lv: ClimbLevers; runs: ClimbRun[] };
  const print = (all: readonly Result[], profiles: readonly ProfileId[]): void => {
    if (arg('part', 'report') === 'evolution') console.log(reportEvolution(all));
    else if (arg('part', 'report') === 'lesson') for (const p of profiles) console.log(`### ${p}\n\n${reportLesson(all, p)}\n`);
    else if (arg('part', 'report') === 'sweep') for (const p of profiles) console.log(`### ${p}\n\n${compare(all, p)}\n`);
    else for (const a of all) console.log(`## ${a.name}\n\n${profiles.map((p) => `### ${p}\n\n${report(a.runs, p, a.lv)}`).join('\n\n')}\n\n### First try at the others\n\n${reportSmall(a.runs)}\n`);
  };
  // `--merge a.json,b.json`: the tables of runs made apart (`--json`), so a sweep can share three processes
  if (arg('merge', '') !== '') {
    const by = new Map<string, Result>();
    for (const f of arg('merge', '').split(',')) {
      for (const x of JSON.parse(readFileSync(f, 'utf8')) as Result[]) {
        const hit = by.get(x.name);
        if (hit === undefined) by.set(x.name, x);
        else hit.runs.push(...x.runs);
      }
    }
    print([...by.values()], (['careless', 'newcomer', 'careful'] as const).filter((p) => [...by.values()].some((x) => x.runs.some((q) => q.profile === p))));
    return;
  }
  const seeds = Number(arg('seeds', '40'));
  // fresh seeds for a check of numbers that were tuned on the first ones
  const first = Number(arg('seed-from', '0'));
  const profiles = arg('profiles', 'careless,newcomer,careful').split(',') as ProfileId[];
  const file = arg('levers', '');
  const levers: Record<string, ClimbLevers> = file === '' ? { 'content as it is': {} } : (JSON.parse(readFileSync(file, 'utf8')) as Record<string, ClimbLevers>);
  const to = arg('to', 'league') as Leg;
  const load = arg('load', '');
  const from = arg('from', '') as Leg | '';
  const saves = load === '' ? null : (JSON.parse(readFileSync(load, 'utf8')) as Snapshot[]).filter((s) => s.leg === from);
  const kept: Snapshot[] = [];
  // `--save`: the first lever's state before every leg
  const keep = (k: number): { save?: (s: Snapshot) => void } => (k === 0 && arg('save', '') !== '' ? { save: (s) => void kept.push(s) } : {});
  const all = Object.entries(levers).map(([name, lv], k) => ({
    name, lv,
    runs: saves !== null
      ? saves.filter((s) => profiles.includes(s.profile)).map((s) => climbOnce({ starter: s.starter, profile: s.profile, seed: s.seed }, lv, { from: s, to, ...keep(k) }))
      : profiles.flatMap((profile) => STARTER_IDS.flatMap((starter) => Array.from({ length: seeds }, (_, i) => climbOnce({ starter, profile, seed: `c${first + i}` }, lv, { to, ...keep(k) })))),
  }));
  if (kept.length > 0) writeFileSync(arg('save', ''), JSON.stringify(kept));
  if (arg('json', '') !== '') writeFileSync(arg('json', ''), JSON.stringify(all));
  if (arg('json', '') === '') print(all, profiles);
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
