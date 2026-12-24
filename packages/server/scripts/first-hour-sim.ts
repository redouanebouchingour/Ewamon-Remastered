/**
 * The first hour, simulated: does a NEW player beat the first gym (verdant_gym, Mira) at the first or second try?
 *
 * And the second leg: from the Bloom Badge to the Ember Badge (blaze_gym, Karn), with `--legs 2`.
 *
 *   pnpm --filter @ewa/server sim:first-hour [--seeds 500] [--legs 1|2] [--part base|sweep|geometry] [--only <lever;lever>] [--levers <file.json>] [--json <file>]
 *
 * Headless, no database and no room: the game's own pure code on the game's own content.
 * - Battles: core `createBattle` / `resolveTurn` (exp, levels, catches and the foe's moves all come out of it), sides
 *   built as `BattleCoordinator.startWild` / `startNpc` build them, creatures by `game/creatures.ts`.
 * - The grass: `rooms/encounters.ts` (rate per metre, grace metres), `rooms/spawnDirector.ts` `rollWild` on the authored
 *   Mire Route table, the zone's weather schedule, the 48-minute day.
 * - Rewards and prices from content; the evolve / learn rules of `rest/routes/party.ts` (core `evolve`, `applyExp`).
 *
 * What is NOT the game but a model of a person is in `PROFILES` (how they pick moves, throw orbs, heal, shop) and `PACE`
 * (seconds). Every number there is an assumption, stated so it can be argued with.
 *
 * Copied constants, because their module needs a room or a database, are in `COPIED` with their source. Distances are
 * `WALK`, measured with the walker's pathfinder over the real heightfields by `--part geometry` (needs re-measuring only
 * when Mirevale or Mire Route changes).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ACHIEVEMENTS, FIRSTS, FIRST_DAY, createContentIndex, encounterTableFor, interiorTrainers, league, leagueHall, quest, zone } from '@ewa/content';
import type { EncounterTable, LeagueTrainer, TrainerDef, ZoneDef } from '@ewa/content';
import { TRAINER_EXP, applyExp, calcMaxHp, chooseNpcAction, chooseNpcDoubles, createBattle, createRng, evolve, projectBattler, requiredPositions, resolveTurn, trainerLevelFor, typeMultiplier } from '@ewa/core';
import type { Action, BandKind, BattleEvent, BattleState, Battler, ConsumableDef, CreatureInstance, HallOpts, Rng, SideChoice, SpeciesDef, TeamExp, Terrain, WeatherKind } from '@ewa/core';
import { MOVEMENT } from '@ewa/protocol';
import type { StarterId } from '@ewa/protocol';
import { healed, newCreature, persistableAfterBattle, withSyntheticId } from '../src/game/creatures';
import { teamExpFor } from '../src/game/experience';
import { gentleWild } from '../src/game/kindEncounter';
import { battleResearchBumps, catchBonusOpt, researchLevelFor } from '../src/game/research';
import { STARTER_ITEMS, STARTER_LEVEL } from '../src/game/starter';
import { WEATHER_BUCKET_MS, weatherAt } from '../src/game/weather';
import { LOGIN_STREAK } from '../src/liveops/missions';
import { ENCOUNTER_GRACE_M, GRASS_RATE_PER_M, encounterChance } from '../src/rooms/encounters';
import { rollWild } from '../src/rooms/spawnDirector';

export const content = createContentIndex();

// ─── the game's numbers that live in impure modules ──────────────────────────

const COPIED = Object.freeze({
  /** persist/src/schema/players.ts: `money ... default(3000)` */
  startMoney: 3000,
  /** server/src/rooms/ZoneRoom.ts `ZoneRoom.DAY_LENGTH_MS` */
  dayMs: 48 * 60_000,
  /** server/src/rooms/battleSession.ts `playerSide`: a side is the first six */
  partyMax: 6,
});

/** Metres along the walkable ground (`--part geometry`), to within talking range of the target. */
export const WALK = Object.freeze({
  /** Mirevale: where the opening lets go (content OPENING_EXIT) to Hessa, and Hessa to the Mire Route edge */
  startToHessa: 15.7,
  hessaToExit: 70.7,
  /** the Mire Route edge to the healer's door plus door to nurse, and back; from the healer on to the shop and to the gym */
  exitToHealer: 75.8,
  shopToHealer: 19,
  healerToGym: 50.7,
  /** the gym hall, door to leader over both trainers and both root-stones, and door to leader once it is open */
  hallFirst: 59.6,
  hallAgain: 45.2,
  /** Mire Route: the west edge to Sable, to the nearest tall grass, Sable to that grass */
  entryToSable: 37.4,
  entryToGrass: 33.5,
  sableToGrass: 15.8,
  /** that grass to Forager Pim and to Bug-Catcher Tev, one way */
  grassToPim: 54,
  grassToTev: 120.7,
});

/**
 * The second leg, measured the same way. The road from Mirevale over Mire Route and through Cinderhold to Assessor Reeve
 * has 0 m of tall grass on it and passes no trainer within sight: Ash Route's two stand 35 and 40 m off the road.
 */
export const WALK2 = Object.freeze({
  /** Mira's door to the Mire Route edge, the whole of Mire Route, Cinderhold's west edge to the healer */
  gymToExit: 67.1,
  mireAcross: 197.9,
  cinderToHealer: 58.3,
  /** Ash Route: the west edge to Reeve, Reeve back to that edge, the edge to the nearest grass, that grass to Kindler Ysolde and Hiker Born */
  entryToReeve: 104.6,
  grassToKindler: 17,
  grassToHiker: 130,
  hallFirst: 74.9,
});

/** A town with its healer and gym and the route its player trains on. */
export interface Place {
  readonly route: ZoneDef;
  readonly table: EncounterTable;
  readonly terrain: Terrain;
  /** healer (the nurse) to the nearest tall grass, one way; to the shop; to the gym door */
  readonly healerToGrass: number;
  readonly healerToShop: number;
  readonly healerToGym: number;
  /** the gym door to its leader once the hall is open */
  readonly hallAgain: number;
  /** what a player buys here for the gym */
  readonly potion: 'potion' | 'superpotion' | 'hyper_potion' | 'max_potion';
}

/** Seconds. The two battle animation figures are the client's own `buildTimeline` over 60 wild battles at level 4 to 6, averaged (2026-12-24). */
export const PACE = Object.freeze({
  /** the opening film, the starter choice, the body and the name (content scenes/opening.ts) */
  opening: 270,
  turnAnimation: 2.6,
  orbAnimation: 5,
  /** the wipe, the send-out and the result card of a battle */
  battleFrame: 8,
  /** a trainer's approach and lines on top */
  trainerTalk: 12,
  /** a story scene (Sable, Mira's reading, a leader's face-off) */
  scene: 45,
  heal: 8,
  shop: 40,
  questClaim: 15,
  /** reading a level-up move, an evolution */
  learnMove: 8,
  evolution: 14,
});

// ─── the player ──────────────────────────────────────────────────────────────

export interface Profile {
  readonly id: 'careless' | 'newcomer' | 'careful';
  /** chance per turn to use the best damaging move (else any move, status moves included) */
  readonly knows: number;
  /** below this share of hp, per turn, the chance of a potion */
  readonly potionBelow: number;
  readonly potionChance: number;
  /** throws once the target is at or below this share of its hp */
  readonly throwBelow: number;
  /** and this often throws too early anyway */
  readonly throwEarly: number;
  /** orbs at one creature before giving up on it */
  readonly throwMax: number;
  /** softens a target it wants with its weakest damaging move */
  readonly softens: boolean;
  /** chance to run from a wild creature when hurt with no potion */
  readonly flees: number;
  /** goes back to the healer when the lead is below this share */
  readonly healBelow: number;
  /** chance to use a potion on the road first */
  readonly potionOnRoad: number;
  /** wild trips after the third catch: chance to throw at a new species still */
  readonly keepsCatching: number;
  /** chance to pick the replacement (and the gym lead) by type instead of by order or level */
  readonly picksByType: number;
  /** chance to put its weakest creature in front for a wild fight */
  readonly trains: number;
  /** fights Sable before the first catches */
  readonly sableFirst: number;
  /** strays far enough to be seen by the two optional trainers */
  readonly meetsPim: number;
  readonly meetsTev: number;
  /** second leg: the wild fights it goes looking for on Ash Route, and the chance to meet its two trainers there */
  readonly explores: number;
  readonly meetsKindler: number;
  readonly meetsHiker: number;
  /** finds each of the ground items near its way */
  readonly findsItem: number;
  /** potions it wants in the bag before the gym, and the chance it thinks of the shop at all */
  readonly gymPotions: number;
  readonly shopsForGym: number;
  /** wild fights between two tries at a fight it lost */
  readonly errand: number;
  /** teaches a new move over an old one */
  readonly learns: number;
  /** wild fights it is willing to look for a third catch */
  readonly patience: number;
  /** claims `ach_win_10` (a journal tab nobody points at) */
  readonly readsJournal: boolean;
  /** share of its walking that is held-shift running, and path length over the shortest path */
  readonly runs: number;
  readonly wanders: number;
  /** seconds to choose a battle action */
  readonly thinks: number;
}

export const PROFILES: Readonly<Record<Profile['id'], Profile>> = {
  careless: {
    id: 'careless', knows: 0, potionBelow: 0.3, potionChance: 0.15, throwBelow: 0.5, throwEarly: 0.4, throwMax: 3, softens: false, flees: 0.2,
    healBelow: 0.15, potionOnRoad: 0.2, keepsCatching: 0.3, picksByType: 0, trains: 0, sableFirst: 0.9, meetsPim: 0.3, meetsTev: 0.1, explores: 3, meetsKindler: 0.4, meetsHiker: 0.1, findsItem: 0.3,
    gymPotions: 0, shopsForGym: 0, errand: 2, learns: 0.5, patience: 20, readsJournal: false, runs: 0.9, wanders: 1.6, thinks: 2,
  },
  newcomer: {
    id: 'newcomer', knows: 0.6, potionBelow: 0.3, potionChance: 0.5, throwBelow: 0.5, throwEarly: 0.2, throwMax: 5, softens: false, flees: 0.5,
    healBelow: 0.35, potionOnRoad: 0.4, keepsCatching: 0.5, picksByType: 0.3, trains: 0, sableFirst: 0.7, meetsPim: 0.5, meetsTev: 0.2, explores: 5, meetsKindler: 0.6, meetsHiker: 0.2, findsItem: 0.4,
    gymPotions: 5, shopsForGym: 0.5, errand: 4, learns: 0.7, patience: 30, readsJournal: false, runs: 0.5, wanders: 1.4, thinks: 5,
  },
  careful: {
    id: 'careful', knows: 0.9, potionBelow: 0.4, potionChance: 0.85, throwBelow: 0.35, throwEarly: 0, throwMax: 6, softens: true, flees: 0.7,
    healBelow: 0.5, potionOnRoad: 0.5, keepsCatching: 0.9, picksByType: 0.9, trains: 0.3, sableFirst: 0.4, meetsPim: 0.9, meetsTev: 0.6, explores: 8, meetsKindler: 0.9, meetsHiker: 0.6, findsItem: 0.7,
    gymPotions: 8, shopsForGym: 0.9, errand: 5, learns: 1, patience: 40, readsJournal: true, runs: 0.5, wanders: 1.25, thinks: 7,
  },
};

// ─── the levers a tuning could pull ──────────────────────────────────────────

export interface Levers {
  /** added to the levels of Mira's team; the hall's two trainers follow, as `gymTrainers` derives them from hers */
  readonly leader: number;
  /** Mira's team verbatim (the hall's two trainers follow it, as content `gymTrainers` derives them) */
  readonly mira?: readonly Foe[];
  /** the hall trainers' teams verbatim, door side first */
  readonly hall?: readonly (readonly Foe[])[];
  /** Sable's team verbatim */
  readonly sable?: readonly Foe[];
  /** the story goes on after Sable whether you win or lose (today `mire_rival` completes on a win only) */
  readonly sableOnce?: boolean;
  /** second leg: Karn's team, his hall's (else derived from his), Kindler Ysolde's and Hiker Born's, verbatim */
  readonly karn?: readonly Foe[];
  readonly blazeHall?: readonly (readonly Foe[])[];
  readonly kindler?: readonly Foe[];
  readonly hiker?: readonly Foe[];
  /** the level of the First Day's partner; absent = content's (firstDay.ts) */
  readonly partnerLevel?: number;
  /** wild (and trainer) exp multiplier until the first badge */
  readonly wildExp: number;
  readonly trainerExp?: number;
  /** a catch pays the exp a knockout would */
  readonly catchExp?: boolean;
  /** catch multiplier until the first badge, on top of the game's own (`game/research.ts` `catchBonusOpt`) */
  readonly catchBonus: number;
  /** added to the starter kit */
  readonly kit: Readonly<Record<string, number>>;
  /** added to q01's items */
  readonly q01: Readonly<Record<string, number>>;
  /** a partner to choose when q01 is claimed (a species the player has is not on offer), at this level */
  readonly partner?: { readonly choice: readonly string[]; readonly level: number };
  /** how a won fight teaches the team: absent = the server's own rule (`game/experience.ts`), null = participants only, as before it */
  readonly teamExp?: TeamExp | null;
  /** added to the levels of the wild creatures */
  readonly wildLevel?: number;
  /** ordinary wild fights on top before the gym: not a tuning, the measure of how much grinding the gym asks for */
  readonly moreWild?: number;
}

export interface Foe {
  readonly species: string;
  readonly level: number;
  /** absent: the species' first ability, as the server gives every trainer (`LeagueTeamMember.ability` can name one) */
  readonly ability?: string;
}

export const NO_LEVERS: Levers = { leader: 0, wildExp: 1, catchBonus: 1, kit: {}, q01: {} };

// ─── results ─────────────────────────────────────────────────────────────────

export interface FightTally {
  tries: number;
  wins: number;
  first: boolean | null;
  /** the turns of each try */
  readonly turns: number[];
}

/** The team on first facing a leader. */
export interface AtLeader {
  readonly lead: number;
  readonly team: number;
  readonly minutes: number;
  readonly average: number;
  readonly money: number;
  readonly evolved: number;
}

/** The second leg of a run that won the Bloom Badge. */
export interface LegTwo {
  readonly wonAt: number | null;
  readonly hallLosses: number;
  /** at the badge, walking into Karn's hall, and first facing Karn */
  readonly start: number;
  readonly arrival: { readonly lead: number; readonly team: number; readonly others: number; readonly wild: number; readonly trainers: number; readonly money: number; readonly minutes: number; readonly potions: number };
  readonly atLeader: AtLeader | null;
  /** minutes from the first badge to the second (or to giving up) */
  readonly minutes: number;
  readonly evolved: boolean;
  readonly log: readonly { readonly lead: number; readonly won: boolean }[];
}

export interface RunResult {
  /** the try at Mira that won, or null within `MAX_TRIES` */
  readonly wonAt: number | null;
  readonly arrival: { readonly lead: number; readonly team: number; readonly others: number; readonly wild: number; readonly trainers: number; readonly money: number; readonly minutes: number; readonly potions: number } | null;
  readonly atMira: AtLeader | null;
  readonly minutes: number;
  readonly sableLosses: number;
  readonly hallLosses: number;
  readonly thrown: number;
  readonly caught: number;
  readonly firstThrowFailed: boolean | null;
  readonly noCatchIn5: boolean | null;
  readonly gaveUpCatching: boolean;
  readonly spent: number;
  readonly firstLevelWild: number | null;
  readonly firstLevelMinute: number | null;
  readonly evolvedMinute: number | null;
  readonly evolvedBeforeBadge: boolean;
  /** lead level at 0, 5, ... 60 minutes (null once the badge is won) */
  readonly curve: readonly (number | null)[];
  readonly trainerExp: number;
  readonly fights: Readonly<Record<string, FightTally>>;
  /** every try at Mira: the highest level going in */
  readonly miraLog: readonly { readonly lead: number; readonly won: boolean }[];
  readonly wildLosses: number;
  readonly walkBacks: number;
  readonly turns: number;
  readonly battles: number;
  readonly ember: LegTwo | null;
}

export const MAX_TRIES = 12;
const CURVE_STEP_MIN = 5;

// ─── one run ─────────────────────────────────────────────────────────────────

const Q01 = quest('q01_first_witness');
const Q01_CATCHES = Q01.objectives.flatMap((o) => (o.objective.kind === 'catchSpecies' ? [o.objective.count] : []))[0] ?? 3;
const MIRE = zone('mire_route');
const TOWN = zone('mirevale');
const ASH = zone('ash_route');
const MIRA = league('verdant_gym');
const KARN = league('blaze_gym');
const HALL = interiorTrainers('mirevale').filter((t) => t.id.startsWith('mirevale.gym.'));
const BLAZE_HALL = interiorTrainers('cinderhold').filter((t) => t.id.startsWith('cinderhold.gym.'));
const MIREVALE: Place = {
  route: MIRE, table: encounterTableFor('mire_route')!, terrain: 'grove', healerToGrass: WALK.exitToHealer + WALK.entryToGrass, healerToShop: WALK.shopToHealer,
  healerToGym: WALK.healerToGym, hallAgain: WALK.hallAgain, potion: 'potion',
};
const CINDERHOLD: Place = {
  route: ASH, table: encounterTableFor('ash_route')!, terrain: 'cinder', healerToGrass: 78.1 + 35.5, healerToShop: 17.7, healerToGym: 51.4, hallAgain: 26.1, potion: 'superpotion',
};
export const reward = (id: string): { money: number; items: Readonly<Record<string, number>> } => ACHIEVEMENTS.find((a) => a.id === id)!.rewards;
export const priceOf = (item: string): number => {
  try {
    return (content.item(item) as ConsumableDef).price;
  } catch {
    return content.orb(item).price;
  }
};
export const healAmount = (item: string): number => {
  const e = (content.item(item) as ConsumableDef).effect;
  return e.kind !== 'healHp' ? 0 : e.amount === 'full' ? 999 : e.amount;
};
/** Healing by strength; the last heals fully. */
const POTIONS = ['potion', 'superpotion', 'hyper_potion', 'max_potion'] as const;

/** What a trainer's side brings besides its team (content `doubles`, `bands`). */
export interface FoeSide {
  readonly doubles?: boolean;
  readonly bands?: readonly BandKind[];
  /** a leader's hall rule (content data/halls.ts) */
  readonly hall?: HallOpts;
}

/** One simulated player. `scripts/climb-sim.ts` carries it on past the second badge. */
export class FirstHour {
  protected rng: Rng;
  protected readonly seed: string;
  protected party: CreatureInstance[] = [];
  protected bag: Record<string, number> = {};
  protected money = COPIED.startMoney + LOGIN_STREAK[0]!.money;
  protected spent = 0;
  protected seconds: number = PACE.opening;
  /** the wall clock the day and the weather read: a random moment of a random day */
  protected readonly t0: number;
  protected readonly caughtSpecies = new Set<string>();
  protected readonly counters = new Map<string, Record<string, number>>();
  protected trainerExp = TRAINER_EXP.dailyLogin;
  protected nextId = 0;
  protected wild = 0;
  protected trainersFought = 0;
  protected catches = 0;
  protected thrown = 0;
  protected throwLog: boolean[] = [];
  protected battleWins = 0;
  protected firstLevelWild: number | null = null;
  protected firstLevelMinute: number | null = null;
  protected evolvedMinute: number | null = null;
  protected readonly curve: (number | null)[] = [];
  protected readonly fights: Record<string, FightTally> = {};
  protected wildLosses = 0;
  protected walkBacks = 0;
  protected turns = 0;
  protected battles = 0;
  protected badge = false;
  protected gaveUp = false;
  protected place: Place = MIREVALE;
  protected readonly firstsPaid = new Set<string>();
  protected questClaimed = false;
  protected journalClaimed = false;
  protected readonly miraLog: { lead: number; won: boolean }[] = [];

  constructor(
    seed: string,
    protected readonly starter: StarterId,
    protected readonly p: Profile,
    protected readonly lv: Levers,
  ) {
    this.seed = seed;
    this.rng = createRng(`first-hour:${seed}`);
    this.t0 = this.rng.int(1_000_000) * WEATHER_BUCKET_MS + this.rng.int(WEATHER_BUCKET_MS);
  }

  // ── clock, bag, party ──────────────────────────────────────────────────────

  protected get leadLevel(): number {
    return Math.max(...this.party.map((c) => c.level));
  }

  protected spend(s: number): void {
    this.seconds += s;
    while (this.curve.length * CURVE_STEP_MIN * 60 <= this.seconds && this.curve.length <= 60 / CURVE_STEP_MIN) this.curve.push(this.badge ? null : this.leadLevel);
  }

  protected walk(m: number, straight = false): void {
    const speed = MOVEMENT.walkSpeed + (MOVEMENT.runSpeed - MOVEMENT.walkSpeed) * this.p.runs;
    this.spend((m * (straight ? 1 : this.p.wanders)) / speed);
  }

  protected add(items: Readonly<Record<string, number>>): void {
    for (const [k, n] of Object.entries(items)) this.bag[k] = (this.bag[k] ?? 0) + n;
  }

  protected has(item: string): number {
    return this.bag[item] ?? 0;
  }

  protected buy(item: string, want: number): void {
    const n = Math.min(want, Math.floor(this.money / priceOf(item)));
    if (n <= 0) return;
    this.money -= n * priceOf(item);
    this.spent += n * priceOf(item);
    this.add({ [item]: n });
  }

  protected frac(c: CreatureInstance): number {
    return c.hp / calcMaxHp(content.species(c.speciesId).baseHp, c.level);
  }

  protected get orbs(): number {
    return this.has('spark_orb') + this.has('crest_orb');
  }

  protected get potions(): number {
    return POTIONS.reduce((n, i) => n + this.has(i), 0);
  }

  protected healParty(): void {
    this.party = this.party.map((c) => healed(content, c));
    this.spend(PACE.heal);
  }

  /** The creature it fights with in front (server `playerSide`: the first standing one leads). */
  protected front(id: string): void {
    const i = this.party.findIndex((c) => c.id === id);
    if (i > 0) this.party = [this.party[i]!, ...this.party.filter((_, k) => k !== i)];
  }

  /** How well `c` hits and takes a foe of these types: the best multiplier of its damaging moves over the worst it takes by type. */
  protected matchup(c: CreatureInstance, foe: SpeciesDef): number {
    const sp = content.species(c.speciesId);
    let hit = 0.25;
    for (const m of c.moves) {
      const md = content.move(m.id);
      if (md.power > 0) hit = Math.max(hit, typeMultiplier(content.typeChart, md.type, foe.types));
    }
    let take = 0.5;
    for (const t of foe.types) take = Math.max(take, typeMultiplier(content.typeChart, t, sp.types));
    return hit / take;
  }

  protected bestAgainst(foe: SpeciesDef, standing: readonly CreatureInstance[]): CreatureInstance {
    const score = (c: CreatureInstance): number => (c.level + 8) * Math.sqrt(this.matchup(c, foe)) * (0.4 + 0.6 * this.frac(c));
    return [...standing].sort((a, b) => score(b) - score(a))[0]!;
  }

  // ── a turn ─────────────────────────────────────────────────────────────────

  protected potionFor(b: Battler): string | null {
    const missing = b.maxHp - b.creature.hp;
    const owned = POTIONS.filter((i) => this.has(i) > 0);
    if (owned.length === 0) return null;
    return owned.find((i) => healAmount(i) >= missing) ?? owned[owned.length - 1]!;
  }

  protected replacement(st: BattleState): Action {
    const s = st.sides[0];
    const standing = s.party.map((b, i) => ({ b, i })).filter((x) => x.i !== s.active && x.b.creature.hp > 0);
    const foe = content.species(st.sides[1].party[st.sides[1].active]!.creature.speciesId);
    if (this.rng.next() < this.p.picksByType) {
      const best = this.bestAgainst(foe, standing.map((x) => x.b.creature));
      return { kind: 'switch', to: standing.find((x) => x.b.creature.id === best.id)!.i };
    }
    if (this.p.knows > 0) return { kind: 'switch', to: [...standing].sort((a, b) => b.b.creature.level - a.b.creature.level)[0]!.i };
    return { kind: 'switch', to: this.rng.pick(standing).i };
  }

  protected choose(st: BattleState, ctx: { wants: boolean; throws: number; potions: number; wild: boolean }): Action {
    const s = st.sides[0];
    const me = s.party[s.active]!;
    const foe = st.sides[1].party[st.sides[1].active]!;
    const mine = me.creature.hp / me.maxHp;
    const theirs = foe.creature.hp / foe.maxHp;
    if (mine < this.p.potionBelow) {
      const item = ctx.potions < 4 && this.rng.next() < this.p.potionChance ? this.potionFor(me) : null;
      if (item !== null) {
        ctx.potions += 1;
        return { kind: 'item', item };
      }
      const bench = s.party.map((b, i) => ({ b, i })).filter((x) => x.i !== s.active && x.b.creature.hp / x.b.maxHp > 0.6);
      if (!ctx.wild && bench.length > 0 && me.volatile.trappedTurns === 0 && this.rng.next() < this.p.picksByType * 0.4) {
        const best = this.bestAgainst(content.species(foe.creature.speciesId), bench.map((x) => x.b.creature));
        return { kind: 'switch', to: bench.find((x) => x.b.creature.id === best.id)!.i };
      }
      if (ctx.wild && !ctx.wants && this.rng.next() < this.p.flees) return { kind: 'flee' };
    }
    if (ctx.wants && this.orbs > 0 && ctx.throws < this.p.throwMax && (theirs <= this.p.throwBelow || this.rng.next() < this.p.throwEarly)) {
      ctx.throws += 1;
      return { kind: 'catch', orb: this.pickOrb(ctx.throws) };
    }
    const moves = me.creature.moves.filter((m) => m.pp > 0 && (me.volatile.choiceLockedMove === null || me.volatile.choiceLockedMove === m.id));
    if (moves.length === 0) return chooseNpcAction(st, 0, content, this.rng);
    if (ctx.wants && this.p.softens) {
      const soft = moves.filter((m) => content.move(m.id).power > 0).sort((a, b) => content.move(a.id).power - content.move(b.id).power)[0];
      if (soft !== undefined) return { kind: 'move', move: soft.id };
    }
    // the best move by expected damage is core's own trainer policy; otherwise whatever button is nearest
    if (this.rng.next() < this.p.knows) return chooseNpcAction(st, 0, content, this.rng);
    return { kind: 'move', move: this.rng.pick(moves).id };
  }

  /** A Crest Orb once the plain ones are out, or now and then when it has them (a careful player after two misses). */
  protected pickOrb(throws: number): string {
    return this.has('crest_orb') > 0 && (this.has('spark_orb') === 0 || (this.p.softens ? throws > 2 : this.rng.next() < 0.3)) ? 'crest_orb' : 'spark_orb';
  }

  /** Both positions of a doubles turn: a potion for who needs it, else the best pair of moves or whatever button is nearest. */
  protected choosePair(st: BattleState, ctx: { potions: number }): SideChoice {
    const req = requiredPositions(st, 0);
    if (req.length === 0) return null;
    const best = chooseNpcDoubles(st, 0, content, this.rng);
    const s = st.sides[0];
    if (s.mustSwitch) return best;
    return ([0, 1] as const).map((pos) => {
      const plan = best[pos];
      if (!req.includes(pos) || plan === null || plan.kind !== 'move') return plan;
      const slot = s.actives![pos];
      const me = s.party[slot]!;
      if (me.creature.hp / me.maxHp < this.p.potionBelow && ctx.potions < 4 && this.rng.next() < this.p.potionChance) {
        const item = this.potionFor(me);
        if (item !== null) {
          ctx.potions += 1;
          return { kind: 'item', item, target: slot } as const;
        }
      }
      if (this.rng.next() < this.p.knows) return plan;
      const moves = me.creature.moves.filter((m) => m.pp > 0);
      return me.volatile.choiceLockedMove !== null || moves.length === 0 ? plan : ({ kind: 'move', move: this.rng.pick(moves).id } as const);
    }) as [Action | null, Action | null];
  }

  // ── a battle ───────────────────────────────────────────────────────────────

  protected weather(indoors: boolean): WeatherKind {
    // ZoneRoom `weather`: the zone's schedule outdoors, none in a hall
    return indoors ? 'none' : weatherAt(this.seed, this.place.route, this.t0 + this.seconds * 1000);
  }

  protected get timeOfDay(): number {
    return ((this.t0 + this.seconds * 1000) % COPIED.dayMs) / COPIED.dayMs;
  }

  protected battle(format: 'wild' | 'trainer' | 'league', foes: readonly CreatureInstance[], indoors: boolean, wants: boolean, o: FoeSide = {}): 'won' | 'lost' | 'fled' | 'caught' {
    const active = this.party.findIndex((c) => c.hp > 0);
    if (active === -1) throw new Error('no usable party');
    this.battles += 1;
    const wild = format === 'wild';
    const foeSpecies = foes[0]!.speciesId;
    const research = researchLevelFor(foeSpecies, this.counters.get(foeSpecies));
    // as `startWild`: Dex research, and the rookie bonus while fewer than four species are recorded (the starter is one)
    const bonus = wild ? (catchBonusOpt(foeSpecies, research, this.caughtSpecies.size)?.[foeSpecies] ?? 1) * (this.badge ? 1 : this.lv.catchBonus) : 1;
    const weather = this.weather(indoors);
    const teamExp = this.lv.teamExp === undefined ? teamExpFor(format, false) : (this.lv.teamExp ?? undefined);
    // as `startNpc`: 2-on-2 when the trainer is authored so and the player has two that can fight
    const doubles = o.doubles === true && foes.length >= 2 && this.party.filter((c) => c.hp > 0).length >= 2;
    let st = createBattle({
      id: `${this.seed}:${this.battles}`, format, zoneId: this.place.route.id, terrain: this.place.terrain, seed: this.rng.fork().snapshot(),
      sides: [
        { kind: 'player', party: this.party.map((c) => projectBattler(c, content)), active, trainerId: 'me', canFlee: wild, canCatch: wild },
        { kind: wild ? 'wild' : 'npc', party: foes.map((c) => projectBattler(c, content)), active: 0, trainerId: wild ? null : format, canFlee: false, canCatch: false, ...(o.bands === undefined ? {} : { bands: o.bands }) },
      ],
      ...(teamExp === undefined ? {} : { teamExp }),
      ...(doubles ? { slots: 2 as const } : {}),
      ...(weather === 'none' ? {} : { weather }),
      ...(bonus === 1 ? {} : { catchBonus: { [foeSpecies]: bonus } }),
      ...(o.hall === undefined ? {} : { hall: o.hall }),
    }, content).state;
    const ctx = { wants, throws: 0, potions: 0, wild };
    const learn: { id: string; move: string }[] = [];
    const extra = new Map<string, number>();
    const expMul = this.badge ? 1 : wild ? this.lv.wildExp : (this.lv.trainerExp ?? 1);
    for (let guard = 0; st.ended === null; guard++) {
      const s0 = st.sides[0];
      const act: SideChoice = doubles ? (guard > 200 && !s0.mustSwitch && !st.sides[1].mustSwitch ? { kind: 'forfeit' } : this.choosePair(st, ctx)) : s0.mustSwitch ? this.replacement(st) : st.sides[1].mustSwitch ? null : guard > 200 ? { kind: wild ? 'flee' : 'forfeit' } : this.choose(st, ctx);
      const r = resolveTurn(st, [act, null], content);
      for (const e of r.events) this.note(e, r.state, learn, extra, expMul);
      for (const [sp, bumps] of battleResearchBumps(r.events, r.state, 0, content)) for (const [k, n] of Object.entries(bumps)) this.bump(sp, k, n);
      if (act !== null && !s0.mustSwitch) {
        this.turns += 1;
        this.spend(('kind' in act && act.kind === 'catch' ? PACE.orbAnimation : PACE.turnAnimation * (doubles ? 1.6 : 1)) + this.p.thinks * (doubles ? 1.6 : 1));
      }
      st = r.state;
    }
    this.spend(PACE.battleFrame + (wild ? 0 : PACE.trainerTalk));
    const after = new Map(st.sides[0].party.map((b) => [b.creature.id, persistableAfterBattle(b.creature)]));
    this.party = this.party.map((c) => after.get(c.id) ?? c);
    // a caught creature pays no exp in core (endBattle comes before any faint): the lever pays the knockout's worth
    if (st.ended.winner === 'caught' && this.lv.catchExp === true) {
      const w = st.sides[1].party[0]!.creature;
      const gain = Math.floor((content.species(w.speciesId).expYield * w.level) / 7);
      for (const b of st.sides[0].party) if (b.participated && b.creature.hp > 0) extra.set(b.creature.id, (extra.get(b.creature.id) ?? 0) + gain);
    }
    for (const [id, amount] of extra) this.gain(id, amount, learn);
    this.grow(learn);
    if (st.ended.winner === 'caught') {
      this.keep(st.sides[1].party[0]!.creature);
      return 'caught';
    }
    if (st.ended.winner === 'fled') return 'fled';
    if (st.ended.winner !== 0) return 'lost';
    this.battleWins += 1;
    if (wild) this.trainerExp += TRAINER_EXP.wildWin;
    if (this.p.readsJournal && !this.journalClaimed && this.battleWins >= 10) {
      this.journalClaimed = true;
      this.money += reward('ach_win_10').money;
      this.add(reward('ach_win_10').items);
    }
    return 'won';
  }

  protected note(e: BattleEvent, st: BattleState, learn: { id: string; move: string }[], extra: Map<string, number>, expMul: number): void {
    const mine = (slot: number): string => st.sides[0].party[slot]!.creature.id;
    if (e.t === 'itemUsed' && e.who.side === 0 && !e.consumedHeld) this.bag[e.item] = this.has(e.item) - 1;
    else if (e.t === 'catchThrow') {
      this.bag[e.orb] = this.has(e.orb) - 1;
      this.thrown += 1;
    } else if (e.t === 'catchResult') this.throwLog.push(e.caught);
    else if (e.t === 'learnMove' && e.who.side === 0) learn.push({ id: mine(e.who.slot), move: e.move });
    else if (e.t === 'levelUp' && e.who.side === 0) this.leveled();
    else if (e.t === 'expGain' && e.who.side === 0 && expMul !== 1) extra.set(mine(e.who.slot), (extra.get(mine(e.who.slot)) ?? 0) + Math.floor(e.amount * (expMul - 1)));
    else if (e.t === 'switchIn' && e.who.side === 1) this.bump(st.sides[1].party[e.who.slot]!.creature.speciesId, 'seen', 1);
  }

  protected leveled(): void {
    if (this.firstLevelMinute !== null) return;
    this.firstLevelMinute = this.seconds / 60;
    this.firstLevelWild = this.wild;
  }

  protected bump(species: string, counter: string, n: number): void {
    const c = this.counters.get(species) ?? {};
    c[counter] = (c[counter] ?? 0) + n;
    this.counters.set(species, c);
  }

  protected gain(id: string, amount: number, learn: { id: string; move: string }[]): void {
    const i = this.party.findIndex((c) => c.id === id);
    if (i === -1 || amount <= 0 || this.party[i]!.hp <= 0) return;
    const r = applyExp(this.party[i]!, amount, content);
    this.party[i] = r.creature;
    if (r.levelsGained.length > 0) this.leveled();
    for (const m of r.learnable) learn.push({ id, move: m.move });
  }

  /** The prompts after a battle: moves to learn, then evolutions (always accepted). */
  protected grow(learn: readonly { id: string; move: string }[]): void {
    for (const l of learn) {
      const i = this.party.findIndex((c) => c.id === l.id);
      const c = this.party[i];
      if (c === undefined || c.moves.some((m) => m.id === l.move)) continue;
      this.spend(PACE.learnMove);
      const pp = content.move(l.move).pp;
      const slot = { id: l.move, pp, ppMax: pp };
      if (c.moves.length < 4) {
        this.party[i] = { ...c, moves: [...c.moves, slot] };
        continue;
      }
      if (this.rng.next() >= this.p.learns) continue;
      // forgets its weakest move, never for a weaker one (a careless player: any move for any move)
      const forget = this.p.knows > 0 ? [...c.moves].sort((a, b) => content.move(a.id).power - content.move(b.id).power)[0]! : this.rng.pick(c.moves);
      if (this.p.knows > 0 && content.move(l.move).power <= content.move(forget.id).power) continue;
      this.party[i] = { ...c, moves: c.moves.map((m) => (m.id === forget.id ? slot : m)) };
    }
    this.party = this.party.map((c) => {
      const into = applyExp(c, 0, content).evolveReady;
      if (into === null) return c;
      this.spend(PACE.evolution);
      this.evolvedMinute ??= this.seconds / 60;
      this.caughtSpecies.add(into);
      this.first('ach_evolve_1');
      return evolve(c, into, content);
    });
  }

  protected keep(w: CreatureInstance): void {
    this.catches += 1;
    const isNew = !this.caughtSpecies.has(w.speciesId);
    this.caughtSpecies.add(w.speciesId);
    this.bump(w.speciesId, 'caught', 1);
    this.trainerExp += TRAINER_EXP.wildWin + TRAINER_EXP.catch + (isNew ? TRAINER_EXP.catchNewSpecies : 0);
    this.nextId += 1;
    const mine: CreatureInstance = { ...persistableAfterBattle(w), id: `me:${this.nextId}`, ownerId: 'me' };
    if (this.party.length < COPIED.partyMax) this.party.push(mine);
    else this.toBox(mine);
    this.first('ach_catch_1');
    if (this.party.length === COPIED.partyMax) this.first('ach_team_6');
  }

  /** A seventh creature: the first two legs leave it there. */
  protected toBox(_c: CreatureInstance): void {}

  /** The client claims these milestones the moment they happen (content firstDay.ts `FIRSTS`, client state/moments.ts). */
  protected first(id: string): void {
    if (this.firstsPaid.has(id) || !FIRSTS.includes(id)) return;
    this.firstsPaid.add(id);
    this.money += reward(id).money;
    this.add(reward(id).items);
  }

  // ── the road ───────────────────────────────────────────────────────────────

  protected get needsHealer(): boolean {
    const lead = this.party[0]!;
    if (this.party.every((c) => c.hp <= 0) || lead.hp <= 0) return true;
    if (this.frac(lead) >= this.p.healBelow) return false;
    if (this.potions > 0 && this.rng.next() < this.p.potionOnRoad) {
      const item = POTIONS.find((i) => this.has(i) > 0)!;
      this.bag[item] = this.has(item) - 1;
      const max = calcMaxHp(content.species(lead.speciesId).baseHp, lead.level);
      this.party[0] = { ...lead, hp: Math.min(max, lead.hp + healAmount(item)) };
      this.spend(6);
      return this.frac(this.party[0]!) < this.p.healBelow;
    }
    return true;
  }

  /** From the grass of Mire Route to the healer and back (a blackout does not exist: the party stays down until then). */
  protected healTrip(orbsWanted: number): void {
    this.walkBacks += 1;
    this.walk(this.place.healerToGrass);
    this.healParty();
    if (orbsWanted > 0) {
      this.walk(this.place.healerToShop);
      this.spend(PACE.shop);
      this.buy('spark_orb', orbsWanted);
    }
    this.walk(this.place.healerToGrass);
  }

  /** Walks the tall grass until something steps out, and fights it. */
  protected wildFight(): 'won' | 'lost' | 'fled' | 'caught' {
    let m = ENCOUNTER_GRACE_M;
    while (this.rng.next() >= encounterChance(1, GRASS_RATE_PER_M)) m += 1;
    this.walk(m, true);
    this.wild += 1;
    const rolled = rollWild(this.place.table, 'land', this.rng, content, this.timeOfDay, { x: 0, z: 0 }, `w${this.wild}`, 0);
    if (rolled === null) throw new Error(`nothing lives in the grass of ${this.place.route.id}`);
    // the first battles are kind (ZoneRoom `startEncounter`)
    const first = this.party.find((c) => c.hp > 0);
    const rec = first === undefined ? rolled : gentleWild(rolled, this.place.table, this.battleWins + this.catches, first, this.timeOfDay, content, this.rng);
    const foe = withSyntheticId(newCreature(content, rec.speciesId, rec.level + (this.lv.wildLevel ?? 0), { ability: rec.ability, isAlpha: rec.isAlpha }), `wild:${rec.id}`);
    if (this.party.length > 1 && this.rng.next() < this.p.trains) {
      const weak = this.party.filter((c) => this.frac(c) > 0.7).sort((a, b) => a.level - b.level)[0];
      if (weak !== undefined && weak.level >= rec.level) this.front(weak.id);
    }
    const r = this.battle('wild', [foe], false, this.wantsToCatch(foe));
    if (r === 'lost') this.wildLosses += 1;
    // the strongest leads again
    this.front([...this.party].sort((a, b) => b.level - a.level || b.exp - a.exp)[0]!.id);
    return r;
  }

  protected wantsToCatch(foe: CreatureInstance): boolean {
    return !this.caughtSpecies.has(foe.speciesId) && this.party.length < COPIED.partyMax && (this.catches < Q01_CATCHES || this.rng.next() < this.p.keepsCatching);
  }

  protected npcFight(key: string, id: string, team: readonly Foe[], money: number, indoors: boolean, format: 'trainer' | 'league' = 'trainer', o: FoeSide = {}): boolean {
    this.trainersFought += 1;
    const foes = team.map((m, i) => withSyntheticId(newCreature(content, m.species, m.level, { ability: m.ability ?? null }), `npc:${id}:${i}`));
    const before = this.turns;
    const won = this.battle(format, foes, indoors, false, o) === 'won';
    const t = (this.fights[key] ??= { tries: 0, wins: 0, first: null, turns: [] });
    t.turns.push(this.turns - before);
    t.tries += 1;
    t.first ??= won;
    if (won) {
      t.wins += 1;
      this.money += money;
      this.trainerExp += format === 'league' ? TRAINER_EXP.gymWin : TRAINER_EXP.trainerWin;
    }
    return won;
  }

  /** `n` ordinary wild fights, healing as the profile does. */
  protected errand(n: number): void {
    for (let i = 0; i < n; i++) {
      if (this.needsHealer) this.healTrip(0);
      this.wildFight();
    }
  }

  protected route(): void {
    const p = this.p;
    const team = (id: string): TrainerDef => MIRE.trainers.find((t) => t.id === id)!;
    const sable = team('sable_mire');
    const sableTeam = this.lv.sable ?? sable.team;
    let sableDone = false;
    let sableWait = this.rng.next() < p.sableFirst ? 0 : Number.POSITIVE_INFINITY;
    // the optional two: seen (6 m, a clear line) when the search for grass strays past them
    const strays = [
      { t: team('mire_route.forager_pim'), key: 'pim', at: this.rng.next() < p.meetsPim ? 3 + this.rng.int(5) : null, m: WALK.grassToPim },
      { t: team('mire_route.bug_catcher'), key: 'tev', at: this.rng.next() < p.meetsTev ? 4 + this.rng.int(6) : null, m: WALK.grassToTev },
    ];
    this.walk(WALK.entryToSable);
    for (let guard = 0; guard < 400; guard++) {
      const caughtEnough = this.catches >= Q01_CATCHES || this.gaveUp;
      if (sableDone && caughtEnough) break;
      if (this.needsHealer) {
        this.healTrip(this.catches < Q01_CATCHES && this.orbs < 3 ? 5 : 0);
        continue;
      }
      if (!sableDone && (sableWait <= 0 || (caughtEnough && sableWait === Number.POSITIVE_INFINITY))) {
        this.walk(WALK.sableToGrass);
        this.spend(PACE.scene);
        this.readyFor(sableTeam[0]!, 'sable');
        sableDone = this.npcFight('sable', sable.id, sableTeam, sable.reward, false);
        if (!sableDone) sableWait = p.errand;
        if (this.lv.sableOnce === true) sableDone = true;
        this.walk(WALK.sableToGrass);
        continue;
      }
      if (!caughtEnough && this.orbs === 0) {
        if (this.money < priceOf('spark_orb')) this.gaveUp = true;
        else this.healTrip(5);
        continue;
      }
      const stray = strays.find((s) => s.at !== null && this.wild >= s.at);
      if (stray !== undefined) {
        stray.at = null;
        this.walk(stray.m);
        this.npcFight(stray.key, stray.t.id, stray.t.team, stray.t.reward, false);
        this.walk(stray.m);
        continue;
      }
      this.wildFight();
      sableWait -= 1;
      if (this.wild >= p.patience && this.catches < Q01_CATCHES) this.gaveUp = true;
    }
  }

  protected claimQ01(): void {
    if (this.questClaimed || this.catches < Q01_CATCHES) return;
    this.questClaimed = true;
    this.money += Q01.rewards.money;
    this.add(Q01.rewards.items);
    this.add(this.lv.q01);
    this.trainerExp += TRAINER_EXP.questComplete;
    this.spend(PACE.questClaim);
    const gift = this.lv.partner;
    if (gift !== undefined && this.party.length < COPIED.partyMax) {
      const fresh = gift.choice.filter((s) => !this.caughtSpecies.has(s));
      const offer = fresh.length > 0 ? fresh : gift.choice;
      // whoever thinks of the gym takes the one its Grass fears most; the others take the one they like
      const made = offer.map((s) => withSyntheticId(newCreature(content, s, gift.level, { ownerId: 'me' }), `me:gift:${s}`));
      const pick = this.rng.next() < Math.max(this.p.picksByType, this.p.knows / 2) ? this.bestAgainst(content.species(this.mira()[0]!.species), made) : this.rng.pick(made);
      this.party.push(pick);
      this.caughtSpecies.add(pick.speciesId);
    }
    // a Rare Candy given is a Rare Candy fed to the lead (rest/routes/party.ts `rareCandy`)
    const learn: { id: string; move: string }[] = [];
    for (; this.has('rarecandy') > 0; this.bag.rarecandy = this.has('rarecandy') - 1) {
      const c = this.party[0]!;
      this.gain(c.id, (c.level + 1) ** 3 - c.exp, learn);
    }
    this.grow(learn);
  }

  /** What a player does with their team before a fight they can see coming: a fight lost before teaches the types. */
  protected readyFor(foe: Foe, key: string): void {
    const t = this.fights[key];
    const byType = Math.min(0.9, this.p.picksByType + (t === undefined ? 0 : t.tries - t.wins) * (this.p.knows > 0 ? 0.25 : 0.1));
    const standing = this.party.filter((c) => c.hp > 0);
    const byLevel = [...standing].sort((a, b) => b.level - a.level)[0]!;
    this.front((this.rng.next() < byType ? this.bestAgainst(content.species(foe.species), standing) : byLevel).id);
  }

  protected shopForGym(): void {
    if (this.potions >= this.p.gymPotions || this.rng.next() >= this.p.shopsForGym) return;
    this.walk(this.place.healerToShop * 2);
    this.spend(PACE.shop);
    if (this.p.readsJournal) this.buy('superpotion', 2);
    this.buy(this.place.potion, this.p.gymPotions - this.potions);
  }

  /** Lost: up again at the healer, a few wild fights, healed again, back in the hall. */
  protected regroup(): void {
    this.walk(this.place.healerToGym);
    this.healParty();
    this.walk(this.place.healerToGrass);
    this.errand(this.p.errand);
    this.walk(this.place.healerToGrass);
    this.claimQ01();
    this.healParty();
    this.shopForGym();
    this.walk(this.place.healerToGym);
  }

  /** Between two fights of the hall: out to the healer and back when the lead looks too worn (the hall lets you leave). */
  protected catchBreath(): void {
    const lead = this.party[0]!;
    const down = this.party.some((c) => c.hp <= 0);
    if (this.frac(lead) < this.p.healBelow + 0.15 || (down && this.p.knows > 0)) {
      this.walk(this.place.healerToGym * 2);
      this.healParty();
    }
  }

  protected mira(): readonly Foe[] {
    return this.lv.mira ?? MIRA.team.map((m) => ({ species: m.species, level: m.level + this.lv.leader }));
  }

  /**
   * A gym: its two hall trainers in order, then the leader, until won or `MAX_TRIES`; a loss sends the player out to regroup.
   * Without `hallTeams` the hall's teams are what content `gymTrainers` derives (data/interiors.ts): the leader's species, a
   * few levels under the lowest.
   */
  protected gym(leader: LeagueTrainer, team: readonly Foe[], trainers: readonly TrainerDef[], hallTeams: readonly (readonly Foe[] | undefined)[] | undefined, keys: readonly string[], hallM: number, maxTries = MAX_TRIES, hallTries = Number.POSITIVE_INFINITY): {
    wonAt: number | null; hallLosses: number; atLeader: AtLeader | null; log: { lead: number; won: boolean }[];
  } {
    const low = Math.min(...team.map((m) => m.level));
    const teamOf = (k: number): readonly Foe[] =>
      hallTeams?.[k] ?? Array.from({ length: Math.min(3, k + 1, team.length) }, (_, j) => ({ species: team[(k + j) % team.length]!.species, level: Math.max(3, low - (trainers.length - k) - 1 + j) }));
    let hallLosses = 0;
    let done = 0;
    let lostHere = 0;
    for (let guard = 0; guard < 40 && done < trainers.length; guard++) {
      const t = trainers[done]!;
      const foes = teamOf(done);
      this.readyFor(foes[0]!, keys[done]!);
      if (this.npcFight(keys[done]!, t.id, foes, t.reward, true)) {
        done += 1;
        lostHere = 0;
        this.walk(hallM / (trainers.length + 1));
        this.catchBreath();
      } else {
        hallLosses += 1;
        lostHere += 1;
        this.regroup();
        // `hallTries` lost: carried past them, so that what stands behind is still measured (the climb simulation)
        if (lostHere >= hallTries) {
          done += 1;
          lostHere = 0;
        }
      }
    }
    const log: { lead: number; won: boolean }[] = [];
    if (done < trainers.length) return { wonAt: null, hallLosses, atLeader: null, log };
    const atLeader = this.standing();
    const key = keys[trainers.length]!;
    // `HALLS=off`: the climb as it was before the halls had rules of their own (to compare)
    const twist = process.env['HALLS'] === 'off' ? null : leagueHall(leader.id);
    const side: FoeSide = { doubles: leader.doubles === true, ...(leader.bands === undefined ? {} : { bands: leader.bands }), ...(twist === null ? {} : { hall: twist.hall }) };
    for (let k = 1; k <= maxTries; k++) {
      this.readyFor(team[0]!, key);
      const lead = this.leadLevel;
      this.spend(k === 1 ? PACE.scene : 10);
      const won = this.npcFight(key, leader.id, team, leader.reward, true, 'league', side);
      log.push({ lead, won });
      if (won) {
        this.badge = true;
        return { wonAt: k, hallLosses, atLeader, log };
      }
      this.regroup();
      this.walk(this.place.hallAgain, true);
    }
    return { wonAt: null, hallLosses, atLeader, log };
  }

  /** The team as it stands before a leader. */
  protected standing(): AtLeader {
    return {
      lead: this.leadLevel, team: this.party.length, minutes: this.seconds / 60, average: mean(this.party.map((c) => c.level)), money: this.money,
      evolved: this.party.filter((c) => content.species(c.speciesId).evolvesFrom !== null).length,
    };
  }

  /** What the player holds on walking into a hall. */
  protected arrive(): LegTwo['arrival'] {
    const levels = this.party.map((c) => c.level).sort((a, b) => b - a);
    return {
      lead: this.leadLevel, team: this.party.length, minutes: this.seconds / 60, wild: this.wild, trainers: this.trainersFought, money: this.money, potions: this.potions,
      others: levels.length > 1 ? levels.slice(1).reduce((a, b) => a + b, 0) / (levels.length - 1) : 0,
    };
  }

  /** The First Day checklist (content firstDay.ts), claimed with the badge: money, items and one of Wynn's other two partners. */
  protected claimFirstDay(): void {
    if (this.catches < Q01_CATCHES || this.party.length < 4) return;
    this.money += FIRST_DAY.rewards.money;
    this.add(FIRST_DAY.rewards.items);
    this.trainerExp += TRAINER_EXP.questComplete;
    this.spend(PACE.questClaim);
    const offer = (FIRST_DAY.rewards.choice ?? []).filter((c) => c.species !== this.starter);
    const made = offer.map((c) => withSyntheticId(newCreature(content, c.species, this.lv.partnerLevel ?? c.level, { ownerId: 'me' }), `me:partner:${c.species}`));
    // who thinks of the next gym takes the one its first creature fears most; the others take the one they like
    const pick = this.rng.next() < this.p.picksByType ? this.bestAgainst(content.species(this.karn()[0]!.species), made) : this.rng.pick(made);
    this.caughtSpecies.add(pick.speciesId);
    // a full party sends it to the box: the player swaps it for the weakest
    if (this.party.length === COPIED.partyMax) this.party = [...this.party].sort((a, b) => b.level - a.level).slice(0, COPIED.partyMax - 1);
    this.party.push(pick);
    if (this.party.length === COPIED.partyMax) this.first('ach_team_6');
    // the reward's Rare Candy goes to the partner it was meant for: one level under its evolution (FirstDayCard says so)
    if (this.has('rarecandy') > 0) {
      this.bag.rarecandy = this.has('rarecandy') - 1;
      const learn: { id: string; move: string }[] = [];
      this.gain(pick.id, (pick.level + 1) ** 3 - pick.exp, learn);
      this.grow(learn);
    }
  }

  protected karn(): readonly Foe[] {
    return this.lv.karn ?? KARN.team.map((m) => ({ species: m.species, level: m.level }));
  }

  /**
   * From the Bloom Badge to the Ember Badge: Mira's word (`bloom_after`), the road over Mire Route (no grass on it) to
   * Cinderhold's healer, Ash Route for a look round (`explores` wild fights, Kindler Ysolde and Hiker Born when it strays
   * their way), Reeve and the grey hedge (`first_harvest`, which `forge_gratitude` and so Karn's hall wait for), and back.
   */
  protected legTwo(): LegTwo {
    const p = this.p;
    const start = this.leadLevel;
    const t0 = this.seconds;
    const [wild0, trainers0] = [this.wild, this.trainersFought];
    this.first('ach_badge_1');
    this.claimFirstDay();
    this.claimQ01();
    this.spend(PACE.scene);
    this.walk(WALK.healerToGym);
    this.healParty();
    this.walk(WALK2.gymToExit + WALK2.mireAcross + WALK2.cinderToHealer);
    this.place = CINDERHOLD;
    this.healParty();
    for (const it of ASH.items) if (this.rng.next() < p.findsItem * 0.3) this.add({ [it.item]: it.qty });
    this.walk(this.place.healerToGrass);
    const trainer = (id: string): TrainerDef => ASH.trainers.find((t) => t.id === id)!;
    const strays = [
      { t: trainer('ash_route.kindler'), key: 'kindler', team: this.lv.kindler, at: this.rng.next() < p.meetsKindler ? this.rng.int(p.explores) : -1, m: WALK2.grassToKindler },
      { t: trainer('ash_route.hiker'), key: 'hiker', team: this.lv.hiker, at: this.rng.next() < p.meetsHiker ? this.rng.int(p.explores) : -1, m: WALK2.grassToHiker },
    ];
    for (let k = 0; k < p.explores; k++) {
      for (const st of strays) {
        if (st.at !== k) continue;
        if (this.needsHealer) this.healTrip(0);
        this.walk(st.m);
        this.npcFight(st.key, st.t.id, st.team ?? st.t.team, st.t.reward, false);
        this.walk(st.m);
      }
      if (this.needsHealer) this.healTrip(0);
      this.wildFight();
    }
    if (this.needsHealer) this.healTrip(0);
    this.walk(WALK2.entryToReeve);
    this.spend(PACE.scene);
    this.walk(WALK2.entryToReeve + this.place.healerToGrass);
    this.healParty();
    this.shopForGym();
    this.walk(this.place.healerToGym);
    // forge_gratitude, in Karn's own hall
    this.spend(PACE.scene);
    const a = this.arrive();
    const g = this.gym(KARN, this.karn(), BLAZE_HALL, this.lv.blazeHall, ['blaze1', 'blaze2', 'karn'], WALK2.hallFirst);
    return {
      wonAt: g.wonAt, hallLosses: g.hallLosses, start, atLeader: g.atLeader, log: g.log,
      arrival: { ...a, wild: a.wild - wild0, trainers: a.trainers - trainers0, minutes: a.minutes - t0 / 60 },
      minutes: (this.seconds - t0) / 60, evolved: this.party.some((c) => content.species(c.speciesId).evolvesFrom !== null),
    };
  }

  run(legs: 1 | 2): RunResult {
    const p = this.p;
    this.nextId += 1;
    this.party = [{ ...withSyntheticId(newCreature(content, this.starter, STARTER_LEVEL, { ownerId: 'me', moves: 'default' }), `me:${this.nextId}`) }];
    this.caughtSpecies.add(this.starter);
    this.add(STARTER_ITEMS);
    this.add(this.lv.kit);
    for (const it of [...TOWN.items, ...MIRE.items]) if (this.rng.next() < p.findsItem * 0.6) this.add({ [it.item]: it.qty });
    this.walk(WALK.startToHessa);
    this.spend(20);
    this.walk(WALK.hessaToExit);
    this.route();
    this.errand(this.lv.moreWild ?? 0);
    this.walk(WALK.entryToGrass + WALK.exitToHealer);
    this.claimQ01();
    this.healParty();
    this.shopForGym();
    this.walk(WALK.healerToGym);
    this.spend(PACE.scene);

    const arrival = this.arrive();
    const g = this.gym(MIRA, this.mira(), HALL, this.lv.hall, ['hall1', 'hall2', 'mira'], WALK.hallFirst);
    const { wonAt, hallLosses, atLeader: atMira } = g;
    this.miraLog.push(...g.log);
    const minutes = this.seconds / 60;
    const evolvedBeforeBadge = this.evolvedMinute !== null && this.evolvedMinute <= minutes;
    while (this.curve.length <= 60 / CURVE_STEP_MIN) this.curve.push(null);
    const five = this.throwLog.slice(0, 5);
    const leg1 = {
      wonAt, arrival, atMira, minutes, hallLosses,
      sableLosses: (this.fights.sable?.tries ?? 0) - (this.fights.sable?.wins ?? 0),
      thrown: this.thrown, caught: this.catches,
      firstThrowFailed: this.throwLog.length === 0 ? null : !this.throwLog[0]!,
      noCatchIn5: five.includes(true) ? false : five.length === 5 ? true : null,
      gaveUpCatching: this.gaveUp, spent: this.spent,
      firstLevelWild: this.firstLevelWild, firstLevelMinute: this.firstLevelMinute, evolvedMinute: this.evolvedMinute, evolvedBeforeBadge,
      curve: this.curve, trainerExp: this.trainerExp, fights: this.fights, miraLog: this.miraLog, wildLosses: this.wildLosses, walkBacks: this.walkBacks, turns: this.turns, battles: this.battles,
    };
    return { ...leg1, curve: [...this.curve], ember: legs === 2 && wonAt !== null ? this.legTwo() : null };
  }
}

export function simulateFirstHour(seed: string, starter: StarterId, profile: Profile, levers: Levers = NO_LEVERS, legs: 1 | 2 = 1): RunResult {
  return new FirstHour(`${starter}:${profile.id}:${seed}`, starter, profile, levers).run(legs);
}

export const STARTER_IDS: readonly StarterId[] = ['bramblecub', 'glimfin', 'cindercap'];

export function simulateCell(starter: StarterId, profile: Profile, seeds: number, levers: Levers = NO_LEVERS, legs: 1 | 2 = 1): RunResult[] {
  return Array.from({ length: seeds }, (_, i) => simulateFirstHour(`s${i}`, starter, profile, levers, legs));
}

// ─── summaries ───────────────────────────────────────────────────────────────

const share = (rs: readonly RunResult[], f: (r: RunResult) => boolean): number => rs.filter(f).length / rs.length;
export const mean = (xs: readonly number[]): number => (xs.length === 0 ? Number.NaN : xs.reduce((a, b) => a + b, 0) / xs.length);
export const num = <T,>(xs: readonly (T | null)[]): T[] => xs.filter((x): x is T => x !== null);
export const median = (xs: readonly number[]): number => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? Number.NaN;

export interface Summary {
  readonly n: number;
  readonly try1: number;
  readonly try12: number;
  /** mean try that won; a run that never won counts as MAX_TRIES + 1 */
  readonly tries: number;
  readonly never: number;
  /** try 1 and tries 1 + 2 with every loss since entering the hall counted (its two trainers too) */
  readonly hallClean: number;
  readonly hallOneLoss: number;
}

export function summarize(rs: readonly RunResult[]): Summary {
  return {
    n: rs.length,
    try1: share(rs, (r) => r.wonAt === 1),
    try12: share(rs, (r) => r.wonAt !== null && r.wonAt <= 2),
    tries: mean(rs.map((r) => r.wonAt ?? MAX_TRIES + 1)),
    never: share(rs, (r) => r.wonAt === null),
    hallClean: share(rs, (r) => r.wonAt === 1 && r.hallLosses === 0),
    hallOneLoss: share(rs, (r) => r.wonAt !== null && r.wonAt - 1 + r.hallLosses <= 1),
  };
}

/** The same for the second leg, over the runs that reached it. */
export function summarizeTwo(rs: readonly RunResult[]): Summary {
  return summarize(rs.flatMap((r) => (r.ember === null ? [] : [{ ...r, wonAt: r.ember.wonAt, hallLosses: r.ember.hallLosses }])));
}

export const pct = (x: number): string => (Number.isNaN(x) ? '-' : `${Math.round(x * 100)} %`);
export const f1 = (x: number): string => (Number.isNaN(x) ? '-' : x.toFixed(1));
const row = (cells: readonly (string | number)[]): string => `| ${cells.join(' | ')} |`;
export const table = (head: readonly string[], rows: readonly (readonly (string | number)[])[]): string => [row(head), row(head.map(() => '---')), ...rows.map(row)].join('\n');

/** How long a fight lasts: `median / 95th percentile` in turns, over every try. */
function lengths(rs: readonly RunResult[], key: string): string {
  const t = rs.flatMap((r) => r.fights[key]?.turns ?? []).sort((a, b) => a - b);
  return t.length === 0 ? '-' : `${t[Math.floor(t.length / 2)]!} / ${t[Math.floor(t.length * 0.95)]!}`;
}

/** First-try win rate per fight, over the runs that fought it. */
function firstTry(rs: readonly RunResult[], key: string): number {
  const f = num(rs.map((r) => r.fights[key]?.first ?? null));
  return f.length === 0 ? Number.NaN : f.filter((x) => x).length / f.length;
}

export function report(cells: readonly { readonly starter: StarterId | 'all'; readonly profile: Profile['id']; readonly runs: readonly RunResult[] }[]): string {
  const out: string[] = [];
  const name = (c: { starter: string; profile: string }): string => `${c.profile} / ${c.starter}`;
  out.push('### The gym', table(
    ['player / starter', 'Mira try 1', 'tries 1+2', 'mean tries', `never in ${MAX_TRIES}`, 'hall + Mira, no loss', 'at most 1 loss', 'lead at arrival', 'others', 'team', 'lead at Mira', 'minutes at arrival', 'minutes at badge'],
    cells.map((c) => {
      const s = summarize(c.runs);
      const a = num(c.runs.map((r) => r.arrival));
      const m = num(c.runs.map((r) => r.atMira));
      return [name(c), pct(s.try1), pct(s.try12), f1(s.tries), pct(s.never), pct(s.hallClean), pct(s.hallOneLoss), f1(mean(a.map((x) => x.lead))), f1(mean(a.map((x) => x.others))), f1(mean(a.map((x) => x.team))),
        f1(mean(m.map((x) => x.lead))), f1(mean(a.map((x) => x.minutes))), f1(median(c.runs.filter((r) => r.wonAt !== null).map((r) => r.minutes)))];
    }),
  ));
  out.push('### The road there', table(
    ['player / starter', 'wild fights', 'trainer fights', 'losses to Sable', 'wild losses', 'walks to the healer', 'orbs thrown', 'catches', 'orbs per catch', 'gave up on 3', 'money at the gym', 'money spent', 'potions left', 'trainer exp', 'pass level'],
    cells.map((c) => {
      const a = num(c.runs.map((r) => r.arrival));
      const caught = c.runs.reduce((n, r) => n + r.caught, 0);
      return [name(c), f1(mean(a.map((x) => x.wild))), f1(mean(a.map((x) => x.trainers))), f1(mean(c.runs.map((r) => r.sableLosses))), f1(mean(c.runs.map((r) => r.wildLosses))), f1(mean(c.runs.map((r) => r.walkBacks))),
        f1(mean(c.runs.map((r) => r.thrown))), f1(caught / c.runs.length), f1(c.runs.reduce((n, r) => n + r.thrown, 0) / caught), pct(share(c.runs, (r) => r.gaveUpCatching)), Math.round(mean(a.map((x) => x.money))),
        Math.round(mean(c.runs.map((r) => r.spent))), f1(mean(a.map((x) => x.potions))), Math.round(mean(c.runs.map((r) => r.trainerExp))), trainerLevelFor(mean(c.runs.map((r) => r.trainerExp)))];
    }),
  ));
  out.push('### First tries', table(
    ['player / starter', 'Sable', 'Pim', 'Tev', 'Gardener Fen', 'Botanist Ilse', 'Mira', 'turns at Ilse', 'turns at Mira'],
    cells.map((c) => [name(c), ...['sable', 'pim', 'tev', 'hall1', 'hall2', 'mira'].map((k) => pct(firstTry(c.runs, k))), lengths(c.runs, 'hall2'), lengths(c.runs, 'mira')]),
  ));
  out.push('### Firsts', table(
    ['player / starter', 'first level-up at wild fight', 'minute', 'evolved before the badge', 'minute', 'first orb fails', 'no catch in 5 orbs', 'turns per battle'],
    cells.map((c) => {
      const evo = num(c.runs.map((r) => r.evolvedMinute));
      const five = num(c.runs.map((r) => r.noCatchIn5));
      const first = num(c.runs.map((r) => r.firstThrowFailed));
      return [name(c), f1(mean(num(c.runs.map((r) => r.firstLevelWild)))), f1(mean(num(c.runs.map((r) => r.firstLevelMinute)))), pct(share(c.runs, (r) => r.evolvedBeforeBadge)), f1(mean(evo)),
        pct(first.filter((x) => x).length / first.length), pct(five.filter((x) => x).length / five.length), f1(c.runs.reduce((n, r) => n + r.turns, 0) / c.runs.reduce((n, r) => n + r.battles, 0))];
    }),
  ));
  const lv = [6, 7, 8, 9, 10, 11, 12, 13, 14, 15];
  out.push('### Mira won, by the highest level going in (every try; tries in brackets)', table(
    ['player / starter', ...lv.map((l) => (l === 6 ? 'up to 6' : l === 15 ? '15 and up' : String(l)))],
    cells.map((c) => {
      const log = c.runs.flatMap((r) => r.miraLog);
      return [name(c), ...lv.map((l) => {
        const at = log.filter((x) => Math.min(15, Math.max(6, x.lead)) === l);
        return at.length < 10 ? '-' : `${pct(at.filter((x) => x.won).length / at.length)} (${at.length})`;
      })];
    }),
  ));
  const marks = Array.from({ length: 60 / CURVE_STEP_MIN + 1 }, (_, i) => i);
  out.push('### Highest level by minute (runs still without the badge; share of runs left in brackets)', table(
    ['player / starter', ...marks.map((i) => `${i * CURVE_STEP_MIN}`)],
    cells.map((c) => [name(c), ...marks.map((i) => {
      const at = num(c.runs.map((r) => r.curve[i] ?? null));
      return at.length < c.runs.length * 0.02 ? '-' : `${f1(mean(at))} (${pct(at.length / c.runs.length)})`;
    })]),
  ));
  return out.join('\n\n');
}

type Cell = { readonly starter: StarterId | 'all'; readonly profile: Profile['id']; readonly runs: readonly RunResult[] };

export function reportTwo(cells: readonly Cell[]): string {
  const out: string[] = [];
  const name = (c: Cell): string => `${c.profile} / ${c.starter}`;
  out.push('### Karn', table(
    ['player / starter', 'reached', 'Karn try 1', 'tries 1+2', 'mean tries', `never in ${MAX_TRIES}`, 'hall + Karn, at most 1 loss', 'lead at badge 1', 'lead at arrival', 'others', 'team', 'lead at Karn', 'evolved', 'wild fights', 'trainer fights', 'money', 'potions', 'minutes to his hall', 'minutes badge 1 to 2'],
    cells.map((c) => {
      const e = num(c.runs.map((r) => r.ember));
      const s = summarizeTwo(c.runs);
      const a = (f: (x: LegTwo['arrival']) => number): string => f1(mean(e.map((x) => f(x.arrival))));
      return [name(c), pct(e.length / c.runs.length), pct(s.try1), pct(s.try12), f1(s.tries), pct(s.never), pct(s.hallOneLoss), f1(mean(e.map((x) => x.start))), a((x) => x.lead), a((x) => x.others), a((x) => x.team),
        f1(mean(num(e.map((x) => x.atLeader)).map((x) => x.lead))), pct(e.filter((x) => x.evolved).length / e.length), a((x) => x.wild), a((x) => x.trainers), a((x) => x.money), a((x) => x.potions), a((x) => x.minutes),
        f1(median(e.filter((x) => x.wonAt !== null).map((x) => x.minutes)))];
    }),
  ));
  out.push('### First tries, second leg', table(
    ['player / starter', 'Kindler Ysolde', 'Hiker Born', 'Stoker Brann', 'Smelter Oda', 'Karn'],
    cells.map((c) => [name(c), ...['kindler', 'hiker', 'blaze1', 'blaze2', 'karn'].map((k) => pct(firstTry(c.runs, k)))]),
  ));
  return out.join('\n\n');
}

function sweepTwo(levers: readonly (readonly [string, Partial<Levers>])[], seeds: number): string {
  const rows = levers.map(([n, set]) => {
    const of = (p: Profile['id']): RunResult[][] => STARTER_IDS.map((s) => simulateCell(s, PROFILES[p], seeds, { ...NO_LEVERS, ...set }, 2));
    const nw = of('newcomer');
    const all = nw.flat();
    const s = summarizeTwo(all);
    const e = num(all.map((r) => r.ember));
    const careless = summarizeTwo(of('careless').flat());
    const careful = summarizeTwo(of('careful').flat());
    return [n, pct(s.try1), pct(s.try12), ...nw.map((c) => pct(summarizeTwo(c).try12)), pct(s.hallOneLoss), f1(mean(e.map((x) => x.arrival.lead))), f1(median(e.map((x) => x.minutes))), ...['kindler', 'hiker', 'blaze1', 'blaze2'].map((k) => pct(firstTry(all, k))),
      pct(careless.try1), pct(careless.try12), pct(careful.try1), pct(careful.try12), lengths(all, 'karn')];
  });
  return table(['lever', 'newcomer Karn try 1', 'tries 1+2', ...STARTER_IDS.map((x) => `1+2 ${x}`), 'hall + Karn, at most 1 loss', 'lead at arrival', 'minutes badge 1 to 2', 'Kindler', 'Hiker', 'Brann', 'Oda', 'careless try 1', 'careless 1+2', 'careful try 1', 'careful 1+2', 'turns at Karn'], rows);
}

// ─── the sweep ───────────────────────────────────────────────────────────────

export const SWEEP: Readonly<Record<string, Partial<Levers>>> = {
  'today': {},
  'Mira -1': { leader: -1 },
  'Mira -2': { leader: -2 },
  'Mira -3': { leader: -3 },
  'Mira -4': { leader: -4 },
  'Mira -5': { leader: -5 },
  'ace bramblecub 14': { mira: [{ species: 'bramblecub', level: 11 }, { species: 'smellduck', level: 12 }, { species: 'bramblecub', level: 14 }] },
  'Mira two: smellduck 10, briarbear 12': { mira: [{ species: 'smellduck', level: 10 }, { species: 'briarbear', level: 12 }] },
  'exp x1.25': { wildExp: 1.25, trainerExp: 1.25 },
  'exp x1.5': { wildExp: 1.5, trainerExp: 1.5 },
  'exp x2': { wildExp: 2, trainerExp: 2 },
  'wild exp x1.5': { wildExp: 1.5 },
  'catch pays exp': { catchExp: true },
  'catch x1.5': { catchBonus: 1.5 },
  'catch x2': { catchBonus: 2 },
  'kit +5 potions': { kit: { potion: 5 } },
  'kit +10 spark orbs': { kit: { spark_orb: 10 } },
  'q01 +3 super potions': { q01: { superpotion: 3 } },
  'q01 +1 rare candy': { q01: { rarecandy: 1 } },
  'q01 +2 rare candy': { q01: { rarecandy: 2 } },
  'Sable coalette 4, glimp 3': { sable: [{ species: 'coalette', level: 4 }, { species: 'glimp', level: 3 }] },
  'Sable glimp 4 alone': { sable: [{ species: 'glimp', level: 4 }] },
  'wild levels +1': { wildLevel: 1 },
  'wild levels +2': { wildLevel: 2 },
  'a second partner at q01, level 8': { partner: { choice: ['bramblecub', 'glimfin', 'cindercap'], level: 8 } },
  'a second partner at q01, level 10': { partner: { choice: ['bramblecub', 'glimfin', 'cindercap'], level: 10 } },
  '+5 wild fights': { moreWild: 5 },
  '+10 wild fights': { moreWild: 10 },
  '+20 wild fights': { moreWild: 20 },
};

function sweep(levers: readonly (readonly [string, Partial<Levers>])[], seeds: number): string {
  const rows = levers.map(([n, set]) => {
    const lv = { ...NO_LEVERS, ...set };
    const by = Object.fromEntries((['newcomer', 'careless', 'careful'] as const).map((p) => [p, STARTER_IDS.map((s) => simulateCell(s, PROFILES[p], seeds, lv))])) as Record<Profile['id'], RunResult[][]>;
    const nw = by.newcomer.flat();
    const s = summarize(nw);
    const worst = Math.min(...by.newcomer.map((c) => summarize(c).try12));
    const best = Math.max(...by.newcomer.map((c) => summarize(c).try1));
    const caught = nw.reduce((k, r) => k + r.caught, 0);
    const first = num(nw.map((r) => r.firstThrowFailed));
    const five = num(nw.map((r) => r.noCatchIn5));
    return [n, pct(s.try1), pct(s.try12), pct(worst), pct(best), pct(s.hallOneLoss), f1(mean(num(nw.map((r) => r.arrival)).map((a) => a.lead))), f1(median(nw.map((r) => r.minutes))), pct(firstTry(nw, 'sable')), pct(firstTry(nw, 'hall2')),
      ...STARTER_IDS.map((_, i) => pct(firstTry(by.newcomer[i]!, 'sable'))),
      f1(nw.reduce((k, r) => k + r.thrown, 0) / caught), pct(first.filter((x) => x).length / first.length), pct(five.filter((x) => x).length / five.length), pct(summarize(by.careless.flat()).try1), pct(summarize(by.careless.flat()).try12), pct(summarize(by.careful.flat()).try1), pct(summarize(by.careful.flat()).try12), lengths(nw, 'mira'), lengths(nw, 'hall2')];
  });
  return table(['lever', 'newcomer try 1', 'tries 1+2', 'worst starter 1+2', 'best starter try 1', 'hall + Mira, at most 1 loss', 'lead at arrival', 'minutes to badge', 'Sable try 1', 'Ilse try 1', ...STARTER_IDS.map((x) => `Sable, ${x}`), 'orbs per catch', 'first orb fails', 'no catch in 5', 'careless try 1', 'careless 1+2', 'careful try 1', 'careful 1+2', 'turns at Mira', 'turns at Ilse'], rows);
}

/** Re-measures `WALK` with the progression walker's pathfinder. Imported here only: it reaches into the room modules. */
async function geometry(): Promise<string> {
  const { interiorLeaders, interiorSwitches, interiorWarps, interiorNpcs, gatesClosedFor, getZoneSurface, zonePlan, OPENING_EXIT } = await import('@ewa/content');
  const { findPath, pathLength } = await import('../test/pathing');
  const { entryPoint } = await import('../src/rooms/ZoneRoom');
  const { inTallGrass, SIGHT_M } = await import('../src/rooms/encounters');
  type P = readonly [number, number];
  const lines: string[] = [];
  let end: P = [0, 0];
  const leg = (z: 'mirevale' | 'mire_route', label: string, from: P, to: { x: number; z: number; r?: number } | 'e' | 'w', flags: readonly string[] = []): number => {
    const goal = typeof to === 'string' ? ({ kind: 'edge', dir: to } as const) : ({ kind: 'point', x: to.x, z: to.z, radius: to.r ?? 2.5 } as const);
    const path = findPath(zone(z), getZoneSurface(z).heightfield, from, goal, gatesClosedFor(z, new Set(flags)).map((g) => g.solid));
    const m = path === null ? Number.NaN : pathLength(path);
    if (path !== null) end = path.at(-1)!;
    lines.push(`${z} ${label}: ${f1(m)} m${path === null ? '' : `, ends at ${path.at(-1)!.map((v) => v.toFixed(1)).join(', ')}`}`);
    return m;
  };
  const at = (list: readonly { id: string; x: number; z: number }[], id: string): { x: number; z: number } => list.find((n) => n.id === id)!;
  const door = (id: string): { x: number; z: number; r: number } => ({ ...at(interiorWarps('mirevale'), id), r: 1 });
  const inside = (id: string): P => {
    const w = interiorWarps('mirevale').find((x) => x.id === id)!;
    return [w.toX, w.toZ];
  };
  const spawn: P = [TOWN.spawn.x, TOWN.spawn.z];
  const open: P = [OPENING_EXIT.x, OPENING_EXIT.z];
  const hessa = at(TOWN.npcs, 'mirevale.archivist');
  for (const [n, from] of [['spawn', spawn], ['opening exit', open]] as const) {
    leg('mirevale', `${n} -> Wynn`, from, at(TOWN.npcs, 'mirevale.wynn'));
    leg('mirevale', `${n} -> Hessa`, from, hessa);
    leg('mirevale', `${n} -> healer door`, from, door('mirevale.healer.in'));
    leg('mirevale', `${n} -> shop door`, from, door('mirevale.shop.in'));
    leg('mirevale', `${n} -> gym door`, from, door('mirevale.gym.in'));
    leg('mirevale', `${n} -> Mire Route edge`, from, 'e');
  }
  leg('mirevale', 'Hessa -> Mire Route edge', [hessa.x + 1.5, hessa.z + 1], 'e');
  const back = entryPoint(TOWN, 'w', 0, 0);
  for (const d of ['healer', 'shop', 'gym']) leg('mirevale', `from Mire Route -> ${d} door`, [back.x, back.z], door(`mirevale.${d}.in`));
  leg('mirevale', 'healer door -> gym door', inside('mirevale.healer.out'), door('mirevale.gym.in'));
  leg('mirevale', 'healer door -> shop door', inside('mirevale.healer.out'), door('mirevale.shop.in'));
  leg('mirevale', 'in the healer -> nurse', inside('mirevale.healer.in'), { ...at(interiorNpcs('mirevale'), 'mirevale.healer.nurse'), r: 3 });
  const [t1, t2] = HALL as [TrainerDef, TrainerDef];
  const sw = interiorSwitches('mirevale').filter((s) => s.interior === 'mirevale.gym');
  const lead = interiorLeaders('mirevale').find((l) => l.leagueId === 'verdant_gym')!;
  const f = (t: TrainerDef): string => `trainer:${t.id}:beaten`;
  const stones = sw.flatMap((s) => (s.sets === null ? [] : [s.sets]));
  let here = inside('mirevale.gym.in');
  let hallM = 0;
  for (const [label, to, flags] of [['door -> Fen', t1, []], ['Fen -> root-stone A', sw[0]!, [f(t1)]], ['stone A -> root-stone B', sw[1]!, [f(t1)]], ['stone B -> Ilse', t2, [f(t1)]], ['Ilse -> Mira', lead, [f(t1), f(t2), ...stones]]] as const) {
    hallM += leg('mirevale', `hall: ${label}`, here, to, flags);
    here = end;
  }
  lines.push(`mirevale hall in all: ${f1(hallM)} m`);
  leg('mirevale', 'hall, open: door -> Mira', inside('mirevale.gym.in'), lead, [f(t1), f(t2), ...stones]);
  const e = entryPoint(MIRE, 'e', 0, 0);
  const entry: P = [e.x, e.z];
  const plan = zonePlan('mire_route');
  lines.push(`mire_route entry point ${entry.map((v) => v.toFixed(1)).join(', ')}`);
  const sable = at(MIRE.npcs, 'mire_route.sable');
  leg('mire_route', 'entry -> Sable', entry, sable);
  leg('mire_route', 'entry -> east edge', entry, 'e');
  for (const [i, g] of plan.grassPatches.entries()) {
    const m = leg('mire_route', `entry -> middle of grass ${i} (${g.x}, ${g.z}, ${g.rx} x ${g.rz})`, entry, { x: g.x, z: g.z, r: 1 });
    const path = findPath(MIRE, getZoneSurface('mire_route').heightfield, entry, { kind: 'point', x: g.x, z: g.z, radius: 1 });
    const k = path?.findIndex(([x, z]) => inTallGrass(plan.grassPatches, x, z)) ?? -1;
    if (path !== null && k > 0) lines.push(`  first tall grass on that path after ${f1(pathLength(path.slice(0, k + 1)))} of ${f1(m)} m`);
  }
  const g0: P = [-70, 24];
  leg('mire_route', 'Sable -> grass 0', [Math.round(sable.x), Math.round(sable.z) + 1], { x: g0[0], z: g0[1], r: 5 });
  leg('mire_route', 'grass 0 -> Pim', g0, at(MIRE.trainers, 'mire_route.forager_pim'));
  leg('mire_route', 'grass 0 -> Tev', g0, at(MIRE.trainers, 'mire_route.bug_catcher'));
  const main = findPath(MIRE, getZoneSurface('mire_route').heightfield, entry, { kind: 'edge', dir: 'e' });
  for (const t of MIRE.trainers) {
    const road = Math.min(...plan.roads.find((r) => r.id === 'road_main')!.points.map(([x, z]) => Math.hypot(x - t.x, z - t.z)));
    const short = main === null ? Number.NaN : Math.min(...main.map(([x, z]) => Math.hypot(x - t.x, z - t.z)));
    lines.push(`${t.id}: ${f1(road)} m from the main road, ${f1(short)} m from the shortest way across (sees ${SIGHT_M} m)`);
  }
  let inGrass = 0;
  for (let i = 1; i < (main?.length ?? 0); i++) if (inTallGrass(plan.grassPatches, main![i]![0], main![i]![1])) inGrass += Math.hypot(main![i]![0] - main![i - 1]![0], main![i]![1] - main![i - 1]![1]);
  lines.push(`tall grass on the shortest way across the route: ${f1(inGrass)} m`);
  return lines.join('\n');
}

async function main(): Promise<void> {
  const arg = (n: string, fallback: string): string => {
    const i = process.argv.indexOf(`--${n}`);
    return i >= 0 ? (process.argv[i + 1] ?? fallback) : fallback;
  };
  const seeds = Number(arg('seeds', '500'));
  const part = arg('part', 'base');
  const json = arg('json', '');
  const legs = arg('legs', '1') === '2' ? 2 : 1;
  if (part === 'geometry') {
    console.log(await geometry());
    return;
  }
  // `--levers <file>`: a JSON object of name -> Partial<Levers>, for combinations not in SWEEP (the base part takes the first)
  const file = arg('levers', '');
  const custom = file === '' ? [] : Object.entries(JSON.parse(readFileSync(file, 'utf8')) as Record<string, Partial<Levers>>);
  if (part === 'sweep') {
    const only = arg('only', '');
    const names = only === '' ? Object.keys(SWEEP) : only.split(';');
    for (const n of names) if (SWEEP[n] === undefined) throw new Error(`unknown lever '${n}' (${Object.keys(SWEEP).join('; ')})`);
    console.log((legs === 2 ? sweepTwo : sweep)(file === '' ? names.map((n) => [n, SWEEP[n]!] as const) : custom, seeds));
    return;
  }
  const cells: { starter: StarterId | 'all'; profile: Profile['id']; runs: RunResult[] }[] = [];
  for (const p of ['careless', 'newcomer', 'careful'] as const) {
    const per = STARTER_IDS.map((starter) => ({ starter, profile: p, runs: simulateCell(starter, PROFILES[p], seeds, { ...NO_LEVERS, ...custom[0]?.[1] }, legs) }));
    cells.push(...per, { starter: 'all', profile: p, runs: per.flatMap((c) => c.runs) });
  }
  console.log(`${custom[0]?.[0] ?? 'content as it is'}, ${seeds} seeds per cell\n\n${report(cells)}${legs === 2 ? `\n\n${reportTwo(cells)}` : ''}`);
  if (json !== '') writeFileSync(json, JSON.stringify(cells));
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
