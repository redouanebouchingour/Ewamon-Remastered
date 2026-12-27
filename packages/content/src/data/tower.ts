/**
 * The battle tower (after the title; the "Tower Attendant" in the foyer of Solenne's league hall). A climb is 3v3 singles with every
 * creature on both sides at exactly Lv 50 (the stored creatures are never changed), healed between fights, and it ends at the first loss.
 *
 * Five floors of four fights: three climbers, then the floor's keeper. A floor has one of the hall rules of the league (`halls.ts`) for
 * all four of them. Which five, in what order, and which three creatures each keeper brings is drawn from the week's number, the same
 * for everybody: a week is Monday to Monday, UTC. Floors above the fifth go on for the board.
 *
 * The server (`rooms/towerSession.ts`) owns the climb; this file is data and the pure rules the client shows as well.
 */
import { createRng } from '@ewa/core';
import type { HallOpts, HallRule, SpeciesDef, TypeName } from '@ewa/core';
import type { TowerDef } from '../types';
import { HALL_RULE_TEXT, LEAGUE_HALLS } from './halls';
import { MOVES } from './moves';
import { SPECIES } from './species';

const bst = (s: SpeciesDef): number => s.baseHp + s.baseAtk + s.baseDef + s.baseSpd;
const FINALS = SPECIES.filter((s) => !s.legendary && s.evolution === null);
/** Who the first floor's climbers bring: grown as well as half grown. */
const GROWN = SPECIES.filter((s) => !s.legendary && s.evolvesFrom !== null);
const band = (lo: number, hi: number, of: readonly SpeciesDef[] = FINALS): readonly string[] =>
  Object.freeze(
    of.filter((s) => bst(s) >= lo && bst(s) <= hi)
      .map((s) => s.id)
      .sort(),
  );

/** Base-stat totals of the climbers' creatures by floor; tuned with `tower-sim` (packages/server/scripts), not with levels. */
const FLOOR_BANDS: readonly (readonly [number, number])[] = Object.freeze([[280, 345], [330, 368], [356, 386], [368, 396], [384, 412], [400, 999]]);

export const TOWER: TowerDef = Object.freeze({
  levelCap: 50,
  teamSize: 3,
  setLength: 4,
  floors: 5,
  attendantId: 'solenne.league.tower',
  trainerId: 'tower.challenger',
  trainerName: 'Climber',
  pools: Object.freeze([band(300, 379), band(350, 399), band(380, 429), band(400, 999)]),
  floorPools: Object.freeze(FLOOR_BANDS.map(([lo, hi], i) => band(lo, hi, i === 0 ? GROWN : FINALS))),
});

// ─── the week ───────────────────────────────────────────────────────────────

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
/** Monday 1970-01-05 00:00 UTC: week 0. */
const FIRST_MONDAY_MS = 4 * 24 * 60 * 60 * 1000;

/** The tower's week at `atMs` (unix ms). A climb belongs to the week it began in, to its last fight. */
export function towerWeek(atMs: number): number {
  return Math.floor((atMs - FIRST_MONDAY_MS) / WEEK_MS);
}
/** When `week` is over (unix ms). */
export function towerWeekEnds(week: number): number {
  return FIRST_MONDAY_MS + (week + 1) * WEEK_MS;
}

// ─── floors ─────────────────────────────────────────────────────────────────

/** Where a climb stands after `wins` wins: the floor (1..) and the fight on it (1..`setLength`) that come next. */
export function towerPosition(wins: number): { readonly floor: number; readonly fight: number } {
  const w = Math.max(0, Math.floor(wins));
  return { floor: Math.floor(w / TOWER.setLength) + 1, fight: (w % TOWER.setLength) + 1 };
}

/** The species a climber on `floor` draws from. */
export function towerPool(floor: number): readonly string[] {
  return TOWER.floorPools[Math.min(TOWER.floorPools.length, Math.max(1, Math.floor(floor))) - 1]!;
}

export interface TowerReward {
  readonly money: number;
  readonly items: Readonly<Record<string, number>>;
}

/** What beating the keeper of floor n (index n - 1) pays, once a week. Money and items only, never a gate. */
export const TOWER_REWARDS: readonly TowerReward[] = Object.freeze<TowerReward[]>([
  { money: 2_000, items: { rarecandy: 1 } },
  { money: 3_000, items: { max_revive: 1 } },
  { money: 4_000, items: { rarecandy: 1 } },
  { money: 5_000, items: { max_revive: 1 } },
  { money: 6_000, items: { big_nugget: 1, rarecandy: 1 } },
]);
export function towerReward(floor: number): TowerReward | null {
  return TOWER_REWARDS[floor - 1] ?? null;
}

/** The first time a trainer beats the keeper of the fifth floor: the flag, and the title it earns (`FLAG_TITLES`). */
export const TOWER_FLAG = 'tower:five_floors';
export const TOWER_TITLES: readonly { readonly title: string; readonly flag: string }[] = Object.freeze([{ title: 'Five Floors Up', flag: TOWER_FLAG }]);

// ─── the rules of the week ──────────────────────────────────────────────────

/** Every hall rule but the Champion's last one. */
export type TowerRule = Exclude<HallRule['kind'], 'hold'>;

const HALLS: ReadonlyMap<string, HallOpts> = new Map(LEAGUE_HALLS.filter((h) => h.hall.phases === undefined).map((h) => [h.hall.rule.kind, { rule: h.hall.rule }]));
export const TOWER_RULES: readonly TowerRule[] = Object.freeze(LEAGUE_HALLS.filter((h) => h.hall.phases === undefined).map((h) => h.hall.rule.kind as TowerRule));
/** The rules a climb may begin with: they help whoever is on the field, and ask for no plan. */
const EASY: readonly TowerRule[] = Object.freeze(['roots', 'forge', 'tide', 'wind', 'count']);

/** One draw of the paying floors: the first two from the easy ones, the rest from everything that is left. */
function draw(week: number, again: number): readonly TowerRule[] {
  const rng = createRng(`tower:${week}:${again}`);
  const low = rng.shuffle(EASY).slice(0, 2);
  return [...low, ...rng.shuffle(TOWER_RULES.filter((r) => !low.includes(r))).slice(0, TOWER.floors - low.length)];
}

const drawn = new Map<number, readonly TowerRule[]>();
/** The rules of the paying floors. An odd week draws again until no floor has the rule it has in the week before or after. */
function rulesOf(week: number): readonly TowerRule[] {
  let r = drawn.get(week);
  if (r !== undefined) return r;
  r = draw(week, 0);
  if (Math.abs(week % 2) === 1) {
    const [before, after] = [draw(week - 1, 0), draw(week + 1, 0)];
    for (let n = 1; n < 200 && r.some((k, i) => k === before[i] || k === after[i]); n++) r = draw(week, n);
  }
  if (drawn.size > 64) drawn.clear();
  drawn.set(week, r);
  return r;
}

/** The rule of `floor` in `week`. Above the fifth: first the six the week has left, then all eleven round and round. */
export function towerRule(week: number, floor: number): TowerRule {
  const paying = rulesOf(week);
  if (floor <= paying.length) return paying[Math.max(1, floor) - 1]!;
  const rest = createRng(`tower:${week}:above`).shuffle(TOWER_RULES.filter((r) => !paying.includes(r)));
  return [...rest, ...paying][(floor - paying.length - 1) % TOWER_RULES.length]!;
}

/** The rule as a battle takes it (core `CreateBattleOpts.hall`): the league's own numbers. */
export function towerHall(rule: TowerRule): HallOpts {
  return HALLS.get(rule)!;
}

/** The rule in plain words, as the league has them; the one that names a Warden is said without her. */
export function towerRuleText(rule: TowerRule): { readonly name: string; readonly rule: string } {
  const t = HALL_RULE_TEXT[rule];
  return rule === 'echo' ? { name: t.name, rule: 'A hit of the same type as the last hit in this battle does 30% more damage, whoever made it. Your opponent tells you their next move, and it is always true.' } : t;
}

// ─── the keepers ────────────────────────────────────────────────────────────

export interface TowerKeeper {
  readonly rule: TowerRule;
  /** the person as the world has them: a trainer of the hall the rule comes from, or somebody of the League Hall's foyer */
  readonly person: string;
  readonly name: string;
  readonly look: string;
  /** before the fight, and once they are beaten */
  readonly pre: string;
  readonly post: string;
}

const k = (rule: TowerRule, person: string, name: string, look: string, pre: string, post: string): TowerKeeper => ({ rule, person, name, look, pre, post });
export const TOWER_KEEPERS: Readonly<Record<TowerRule, TowerKeeper>> = Object.freeze({
  roots: k('roots', 'mirevale.gym.t1', 'Gardener Fen', 'casual3_male', "I'm a gardener from Mirevale. If an Ewamon stays on the field up here, the roots heal it a little every turn. Mine too.", 'You beat all three of my Ewamon. Well done. I will go back to my plants now.'),
  forge: k('forge', 'cinderhold.gym.t2', 'Smelter Oda', 'cowboy_female', 'I work with fire in Cinderhold. Three Fire hits make this room so hot that all Fire moves get stronger.', 'My furnace has gone out, so you win. Take a rest, and then go up to the next floor.'),
  tide: k('tide', 'saltmourn.gym.t2', 'Diver Sel', 'cowboy_male', "I'm a diver from Saltmourn. After two turns this floor fills with water, and then Water moves hit harder. Your socks will get wet.", 'You win. I can hold my breath for four minutes, but you were faster than that.'),
  coils: k('coils', 'stormrook.gym.t2', 'Engineer Tova', 'casual2_female', "I'm an engineer from Stormrook. Count to three with me. Every third turn, the first hit does much more damage.", 'You counted well, so you win. Now all the lamps are broken, but I can fix that.'),
  wall: k('wall', 'marrowdig.gym.t2', 'Quarrier Hesk', 'viking_male', 'I cut stone in Marrowdig. I built two walls here, one for you and one for me. Try to break mine first.', "My wall is gone, and so is my team. You win. I'll build a stronger one tomorrow."),
  dark: k('dark', 'vesperveil.gym.t1', 'Medium Orla', 'old_classy_female', "Hello, dear. After two turns the lights go out here, and it's hard to hit anything. Ghost and Dark types don't mind.", 'Well done, dear. Hold on to the rail when you go up. One of the steps is loose.'),
  anvil: k('anvil', 'forgewall.gym.t1', 'Apprentice Corr', 'knight_male', "I'm learning to be a smith in Forgewall. Every hit that an Ewamon survives here makes its Defense higher. So hit hard.", "You hit too hard for us. You win. I'm going back to Forgewall to practise."),
  wind: k('wind', 'skyrend.gym.t1', 'Wingward Sora', 'kimono_male', "I'm from Skyrend, and I opened all the windows here. The wind makes one side faster, and changes sides every two turns.", 'You used the wind better than I did. You win. All my papers have blown out of the window, too.'),
  ledger: k('ledger', 'solenne.league.tower', 'Tower Attendant', 'suit_male', "I write down everybody who climbs this tower. A tip: don't use the same move twice in a row here. It gets weaker.", "You win. I've written your name in my book. You're doing very well."),
  count: k('count', 'solenne.league.nurse', 'League Nurse', 'doctor_female_young', "I'm the nurse downstairs, but today I'm battling you. Whoever has lost more Ewamon is healed a little every turn.", "You win. I'll look after my three Ewamon first, and then I'll heal yours."),
  echo: k('echo', 'solenne.league.guide', 'Herald', 'suit_male', 'Use a move of the same type as the last hit here, and it does more damage. I always tell you my next move.', "Well done, you win. I'll call out your name downstairs, so that everybody in the hall can hear it."),
});
export const towerKeeper = (week: number, floor: number): TowerKeeper => TOWER_KEEPERS[towerRule(week, floor)];

const POWER: ReadonlyMap<string, number> = new Map(MOVES.map((m) => [m.id, m.power]));
/** Whether all four moves it knows at the tower's level (the last it learned, as the server gives them) hit: it never has to write one twice. */
function fourHits(s: SpeciesDef): boolean {
  const known: string[] = [];
  for (const m of s.learnableMoves) if (m.level <= TOWER.levelCap) known.splice(0, known.length, ...known.filter((x) => x !== m.move), m.move);
  return known.length >= 4 && known.slice(-4).every((id) => (POWER.get(id) ?? 0) >= 60);
}
const HEALING = new Set(['Regenerator', 'Natural Cure']);
const isOf = (s: SpeciesDef, ...types: readonly TypeName[]): boolean => s.types.some((t) => types.includes(t));
/** Who makes use of a rule. The Herald's three share one type instead (`towerKeeperTeam`). */
const THEMES: Readonly<Record<Exclude<TowerRule, 'echo'>, (s: SpeciesDef) => boolean>> = {
  roots: (s) => isOf(s, 'Grass'),
  forge: (s) => isOf(s, 'Fire'),
  tide: (s) => isOf(s, 'Water'),
  coils: (s) => isOf(s, 'Electric') || s.baseSpd >= 112,
  wall: (s) => isOf(s, 'Rock', 'Steel'),
  dark: (s) => isOf(s, 'Ghost', 'Dark'),
  anvil: (s) => isOf(s, 'Steel') || s.baseDef >= 110,
  wind: (s) => isOf(s, 'Flying', 'Dragon'),
  ledger: fourHits,
  count: (s) => s.abilities.some((a) => HEALING.has(a)) || s.baseHp >= 110,
};
/** Two rules live by one type although others can use them too: one of that type always comes, and comes last. */
const SIGN: Readonly<Partial<Record<TowerRule, TypeName>>> = Object.freeze({ coils: 'Electric', anvil: 'Steel' });
/** The types the Herald's three may share: each has bodies at every height of the tower. */
const ECHO_TYPES: readonly TypeName[] = Object.freeze(['Water', 'Grass', 'Fire', 'Ghost', 'Psychic', 'Ground']);

/** Out of how many of the nearest in strength a keeper picks their three. */
const KEEPER_CHOICE = 5;
/** The three a floor's keeper brings that week, in the order they come out: the same three for everybody. */
export function towerKeeperTeam(week: number, floor: number): readonly string[] {
  const rule = towerRule(week, floor);
  const rng = createRng(`tower:${week}:${floor}:keeper`);
  const type = ECHO_TYPES[rng.int(ECHO_TYPES.length)]!;
  const fits = rule === 'echo' ? (s: SpeciesDef): boolean => isOf(s, type) : THEMES[rule];
  const pool = new Set(towerPool(floor));
  const mid = SPECIES.filter((s) => pool.has(s.id)).reduce((n, s) => n + bst(s), 0) / pool.size;
  // the floor's own first; where the theme has too few of those, the nearest in strength
  const near = FINALS.filter(fits).sort((a, b) => Number(pool.has(b.id)) - Number(pool.has(a.id)) || Math.abs(bst(a) - mid) - Math.abs(bst(b) - mid) || (a.id < b.id ? -1 : 1));
  const three = rng.shuffle(near.slice(0, KEEPER_CHOICE)).slice(0, TOWER.teamSize);
  const sign = SIGN[rule];
  const last = sign === undefined ? undefined : rng.pick(near.filter((s) => isOf(s, sign)).slice(0, 2));
  return (last === undefined ? three : [...three.filter((s) => s !== last).slice(0, TOWER.teamSize - 1), last]).map((s) => s.id);
}

// ─── who stands across from you ─────────────────────────────────────────────

/** What a climber looks like: somebody else each time. */
export const TOWER_CLIMBER_LOOKS: readonly string[] = Object.freeze([
  'casual_female:v1', 'casual_male:v2', 'cowboy_female:v1', 'casual3_male:v3', 'old_classy_female:v2', 'soldier_male:v1', 'casual2_female:v2', 'viking_male:v2', 'kimono_male:v3', 'casual2_male:v1',
  'old_classy_male:v2', 'suit_male:v3', 'casual_female:v3', 'pirate_male:v1', 'doctor_female_young:v2', 'cowboy_male:v2',
]);
const KEEPER_ID = 'tower.keeper.';
const CLIMBER_ID = 'tower.climber.';

/** The NPC side's `trainerId` in a tower fight: who it is can be read from it alone, so a replay shows the same person. */
export const towerKeeperId = (rule: TowerRule): string => `${KEEPER_ID}${rule}`;
export const towerClimberId = (n: number): string => `${CLIMBER_ID}${n % TOWER_CLIMBER_LOOKS.length}`;

export interface TowerFoe {
  readonly name: string;
  readonly title: string;
  readonly look: string;
  readonly keeper: TowerKeeper | null;
}
/** The person behind a tower fight's `trainerId`, or null when it is not one. */
export function towerFoe(trainerId: string): TowerFoe | null {
  if (trainerId.startsWith(KEEPER_ID)) {
    const keeper = TOWER_KEEPERS[trainerId.slice(KEEPER_ID.length) as TowerRule] as TowerKeeper | undefined;
    return keeper === undefined ? null : { name: keeper.name, title: 'Tower keeper', look: keeper.look, keeper };
  }
  if (trainerId !== TOWER.trainerId && !trainerId.startsWith(CLIMBER_ID)) return null;
  const n = trainerId === TOWER.trainerId ? 0 : Number(trainerId.slice(CLIMBER_ID.length));
  return { name: TOWER.trainerName, title: 'Battle tower', look: TOWER_CLIMBER_LOOKS[n] ?? TOWER_CLIMBER_LOOKS[0]!, keeper: null };
}
