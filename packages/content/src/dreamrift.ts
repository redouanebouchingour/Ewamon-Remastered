/**
 * The Dreamrift (`.design/dreamrift.md` §3.1–§3.2): a new dream every day. This module is the day's plan, pure from the
 * day key: which three places the sleeper dreams (the strata), their wild pools and generated encounter tables, the
 * echoes met there, the relics each stair offers, the caches, the boss at the bottom, the title. The floors' ground is
 * `dreamFloor.ts` (`dreamZone`, `dreamSculpt`), which reads this plan.
 *
 * Every draw is core's `createRng('dreamrift:' + dayKey)` (forked per concern, so one table changing never reshuffles
 * another); day arithmetic is integer civil-calendar maths (no `Date`), so client and server agree on every byte.
 */
import { createRng, formsOf } from '@ewa/core';
import type { Rng, SpeciesDef } from '@ewa/core';
import type { Biome, EncounterSlot, EncounterTable, EncounterTier, TrainerDef, ZoneDef, ZoneId } from './types';
import { ZONES } from './data/zones';
import { SPECIES } from './data/species';
import { ENCOUNTER_TABLES } from './data/encounters';
import { LEAGUE } from './data/league';
import {
  DREAM_CACHES,
  DREAM_ECHO_LINES,
  DREAM_RELICS,
  DREAM_STRANGERS,
  DREAM_TITLE_OPENINGS,
  DREAM_WORDS,
} from './data/dreamrift';

// ─── constants ───────────────────────────────────────────────────────────────

export const DREAMRIFT_FIRST_DAY = '2026-12-10';

export const DREAMRIFT = Object.freeze({
  /** players in a crew */
  crewMax: 4,
  /** creatures each member brings */
  picks: 3,
  /** the copies' level (`atLevel(c, 50)`) */
  level: 50,
  /** the countdown at the stair before the crew is pulled down */
  descendMs: 8_000,
  /** the dream fades after this long */
  maxRunMs: 45 * 60_000,
  bossLevel: 55,
  /** three strata and the Deep */
  floors: 4,
  echoesPerFloor: 3,
  cachesPerFloor: 2,
  firstDay: DREAMRIFT_FIRST_DAY,
  /**
   * Balance (server `game/dreamriftSim.ts`, 2026-12-10). An echo, beaten, gives back what it took: after an echo win the
   * winner's copies get back this share of what that battle took from them (a copy that fell in it stands again).
   */
  echoGiveBack: 1,
  /** The dream shifts: each descent brings every copy, a fallen one too, back to at least this share of its max hp. */
  descentFloor: 0.5,
  /** The Deep's boss: its own max hp × (bossHpBase + bossHpPerFighter × the members still standing when it opens). */
  bossHpBase: 1,
  bossHpPerFighter: 1.25,
});

/**
 * The wild band of each floor (the Deep has no grass; its band is the boss's level). Echoes fight at the band's top.
 * Balance (2026-12-10): a dream is half-remembered, its creatures under the copies' level 50.
 */
export const DREAM_FLOOR_LEVELS: readonly (readonly [number, number])[] = [[40, 42], [42, 44], [44, 46], [55, 55]];
/** Echo team sizes, echo 0 to 2 (five creatures a stratum). */
const ECHO_TEAM_SIZES = [1, 2, 2] as const;
/** At most this many distinct wild species on a floor. */
export const DREAM_POOL_MAX = 12;
/** Where the Deep's boss waits (the raid point; the centre of the sunken arena, world metres). */
export const DREAM_BOSS_POINT = Object.freeze({ x: 0, z: 12 });

// ─── ids ─────────────────────────────────────────────────────────────────────

/**
 * A generated floor's zone id, `dream_<yyyymmdd>_<floor>`. Every zone accessor takes a `ZoneId`, the union of the 21
 * authored ids; a dream id is not one of them, so `dreamZoneId` makes it one by the package's ONE deliberate cast and
 * brands it, so the type says where it came from. Accessors that resolve dream ids test `isDreamZoneId` first.
 */
export type DreamZoneId = ZoneId & { readonly __dreamZone: true };

const DREAM_ID = /^dream_(\d{4})(\d{2})(\d{2})_([0-3])$/;
const DAY_KEY = /^(\d{4})-(\d{2})-(\d{2})$/;

function daysInMonth(y: number, m: number): number {
  if (m === 2) return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0 ? 29 : 28;
  return m === 4 || m === 6 || m === 9 || m === 11 ? 30 : 31;
}

function validDate(y: number, m: number, d: number): boolean {
  return y >= 1970 && y <= 9999 && m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m);
}

/** True for a well-formed 'YYYY-MM-DD' day key naming a real date. */
export function isDayKey(dayKey: string): boolean {
  const m = DAY_KEY.exec(dayKey);
  return m !== null && validDate(Number(m[1]), Number(m[2]), Number(m[3]));
}

function mustDayKey(dayKey: string): void {
  if (!isDayKey(dayKey)) throw new RangeError(`bad dreamrift day key '${dayKey}' (want YYYY-MM-DD)`);
}

/** `dream_<yyyymmdd>_<floor>` for a day key 'YYYY-MM-DD' and a floor 0..3 (3 = the Deep). */
export function dreamZoneId(dayKey: string, floor: number): DreamZoneId {
  mustDayKey(dayKey);
  if (!Number.isInteger(floor) || floor < 0 || floor > 3) throw new RangeError(`bad dreamrift floor ${floor}`);
  return `dream_${dayKey.slice(0, 4)}${dayKey.slice(5, 7)}${dayKey.slice(8, 10)}_${floor}` as unknown as DreamZoneId;
}

/** True when `id` has the dream id shape (`/^dream_\d{8}_[0-3]$/`). `parseDreamZoneId` also checks the date is real. */
export function isDreamZoneId(id: string): id is DreamZoneId {
  return DREAM_ID.test(id);
}

/** The day key and floor of a dream id, or null for anything else (an authored zone, a malformed id, a bad date). */
export function parseDreamZoneId(id: string): { readonly dayKey: string; readonly floor: 0 | 1 | 2 | 3 } | null {
  const m = DREAM_ID.exec(id);
  if (m === null || !validDate(Number(m[1]), Number(m[2]), Number(m[3]))) return null;
  return { dayKey: `${m[1]}-${m[2]}-${m[3]}`, floor: Number(m[4]) as 0 | 1 | 2 | 3 };
}

/** `parseDreamZoneId` or a RangeError naming the id (the accessors' "unknown zone"). */
export function mustParseDreamZoneId(id: string): { readonly dayKey: string; readonly floor: 0 | 1 | 2 | 3 } {
  const p = parseDreamZoneId(id);
  if (p === null) throw new RangeError(`unknown zone '${id}'`);
  return p;
}

// ─── days (integer civil calendar, H. Hinnant's days_from_civil / civil_from_days) ─

const DAY_MS = 86_400_000;

function daysFromCivil(y0: number, m: number, d: number): number {
  const y = m <= 2 ? y0 - 1 : y0;
  const era = Math.floor(y / 400);
  const yoe = y - era * 400;
  const doy = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}

function dayIndex(dayKey: string): number {
  mustDayKey(dayKey);
  return daysFromCivil(Number(dayKey.slice(0, 4)), Number(dayKey.slice(5, 7)), Number(dayKey.slice(8, 10)));
}

/** The UTC day key of an epoch-milliseconds instant (the dream changes at 00:00 UTC). */
export function dreamriftDayKey(ms: number): string {
  const z0 = Math.floor(ms / DAY_MS) + 719468;
  const era = Math.floor(z0 / 146097);
  const doe = z0 - era * 146097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const m = mp + (mp < 10 ? 3 : -9);
  const y = yoe + era * 400 + (m <= 2 ? 1 : 0);
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** Epoch ms of 00:00 UTC of the day (the dream opens); the next dream opens `DAY_MS` later. */
export function dreamriftDayStartMs(dayKey: string): number {
  return dayIndex(dayKey) * DAY_MS;
}

/** The dream's number: `DREAMRIFT_FIRST_DAY` is #1, the next day #2 (≤ 0 before the first day). */
export function dreamriftNumber(dayKey: string): number {
  return dayIndex(dayKey) - dayIndex(DREAMRIFT_FIRST_DAY) + 1;
}

/** The day key `n` days after `dayKey` (n may be negative). */
export function dreamriftDayAfter(dayKey: string, n: number): string {
  return dreamriftDayKey((dayIndex(dayKey) + n) * DAY_MS);
}

// ─── the day plan ────────────────────────────────────────────────────────────

export interface DreamFloor {
  readonly index: 0 | 1 | 2 | 3;
  readonly zoneId: DreamZoneId;
  readonly deep: boolean;
  /** the zone being dreamt (null for the Deep) */
  readonly source: ZoneId | null;
  /** "Stratum I: the dream of Saltmourn" / "The Deep" */
  readonly name: string;
  /** the source's biome and palette (the Deep: 'rift' / 'rift_rift') */
  readonly biome: Biome;
  readonly palette: string;
  /** the wild band: [40, 42] [42, 44] [44, 46]; the Deep [55, 55] */
  readonly levels: readonly [number, number];
  /** wild species, evolved for the band (≤ 12; [] in the Deep) */
  readonly pool: readonly string[];
  /** the floor's generated table `enc_<zoneId>` (null in the Deep) */
  readonly encounterTable: EncounterTable | null;
  /**
   * The three echoes (none in the Deep), ids `<zoneId>.echo<n>`. Their x / z here are 0: where they stand is the
   * floor's ground — `dreamZone(zoneId).trainers` carries the same echoes placed.
   */
  readonly echoes: readonly TrainerDef[];
  /** the three relic ids the stair offers when it opens (none in the Deep) */
  readonly relics: readonly string[];
  /** the floor's two cache ids (`DREAM_CACHES`), in the order of `dreamZone(zoneId).items` */
  readonly caches: readonly string[];
}

export interface DreamriftDay {
  readonly dayKey: string;
  /** `dreamriftNumber(dayKey)` */
  readonly number: number;
  /** "The Dream of Ash and Salt" */
  readonly title: string;
  /** three strata and the Deep */
  readonly floors: readonly DreamFloor[];
  /** a species with a Majin battle form, at `DREAMRIFT.bossLevel` */
  readonly boss: { readonly species: string; readonly level: number };
}

const SPECIES_BY_ID: ReadonlyMap<string, SpeciesDef> = new Map(SPECIES.map((s) => [s.id, s]));
const TABLE_BY_ID: ReadonlyMap<string, EncounterTable> = new Map(ENCOUNTER_TABLES.map((t) => [t.id, t]));

/** The zones a dream can be of: every zone with an encounter table except the Rift Below (`the_rift`). */
export const DREAM_SOURCES: readonly ZoneDef[] = ZONES.filter((z) => z.encounterTable !== null && z.id !== 'the_rift');

/** Every species with a Majin battle form (core `formsOf`), the legendaries zenryu and hyoryu weighted 3. */
export const DREAMRIFT_BOSSES: readonly { readonly species: string; readonly weight: number }[] = SPECIES.filter((s) =>
  formsOf(s).some((f) => f.kind === 'majin'),
).map((s) => ({ species: s.id, weight: s.id === 'zenryu' || s.id === 'hyoryu' ? 3 : 1 }));

/** `id` evolved along its level evolutions (the first branch of a split) while `level` is at or past the evolution level. */
export function evolveForLevel(id: string, level: number): string {
  let cur = id;
  for (let n = 0; n < 6; n++) {
    const e = SPECIES_BY_ID.get(cur)?.evolution ?? null;
    if (e === null) break;
    let into: string | null = null;
    if (e.kind === 'level' && level >= e.atLevel) into = e.into;
    else if (e.kind === 'split' && level >= e.atLevel) into = e.branches[0]?.into ?? null;
    if (into === null || !SPECIES_BY_ID.has(into)) break;
    cur = into;
  }
  return cur;
}

const TIER_RANK: Readonly<Record<EncounterTier, number>> = { common: 0, uncommon: 1, rare: 2, alpha: 3 };

/** The source table's land species (all its species when it has fewer than 4 on land: a dream has no sea), evolved. */
function poolOf(source: ZoneDef, level: number): { readonly species: string; readonly tier: EncounterTier; readonly weight: number }[] {
  const table = TABLE_BY_ID.get(source.encounterTable ?? '');
  if (table === undefined) return [];
  const usable = table.slots.filter((s) => s.tier !== 'alpha');
  const land = usable.filter((s) => (s.medium ?? 'land') === 'land');
  const slots = new Set(land.map((s) => s.species)).size >= 4 ? land : usable;
  const out: { species: string; tier: EncounterTier; weight: number }[] = [];
  for (const s of slots) {
    const species = evolveForLevel(s.species, level);
    const have = out.find((o) => o.species === species);
    if (have !== undefined) {
      if (TIER_RANK[s.tier] < TIER_RANK[have.tier]) have.tier = s.tier;
      if (s.weight > have.weight) have.weight = s.weight;
      continue;
    }
    out.push({ species, tier: s.tier, weight: s.weight });
  }
  return out.slice(0, DREAM_POOL_MAX);
}

interface EchoSource {
  readonly name: string;
  readonly look: string;
  /** the team species, strongest first */
  readonly species: readonly string[];
  readonly bands?: TrainerDef['bands'];
}

function teamSpecies(team: readonly { readonly species: string; readonly level: number }[]): string[] {
  const sorted = team.map((m, i) => ({ m, i })).sort((a, b) => b.m.level - a.m.level || a.i - b.i);
  const out: string[] = [];
  for (const { m } of sorted) if (!out.includes(m.species)) out.push(m.species);
  return out;
}

/**
 * Trainers a dream never names (story bible §3.7 / §4.7, and the league above the gyms): the Provision's named faces
 * and the Wardens and the Champion. The Dreamrift opens at one badge, so an "Echo of Comptroller Odile Varn" with her
 * Majin band would spoil Acts II and III. Their echo is a stranger from the bank with the same team species and no
 * bands (a story antagonist's band would be a tell). Sable, the gym leaders and the route trainers keep their names.
 */
export const DREAM_UNNAMED_TRAINERS: ReadonlySet<string> = new Set([
  'varn_spire', 'reeve_observatory', 'hollis_siege',   // Comptroller Varn, Assessors Reeve and Hollis (§4.7)
  ...LEAGUE.filter((l) => l.stage !== 'gym').map((l) => l.id),   // the three Wardens, Champion Zeon
]);
/** Their names (and Bursar Quill's, who never battles): no echo name may contain one. */
export const DREAM_UNNAMED_NAMES: readonly string[] = ['Odile Varn', 'Varn', 'Elias Quill', 'Quill', 'Tamsin Reeve', 'Reeve', 'Bram Hollis', 'Hollis', ...LEAGUE.filter((l) => l.stage !== 'gym').map((l) => l.name)];

/** Who the echoes of `source` are, weakest first: strangers, the place's trainers by their ace's level, its leader last. */
function echoSources(source: ZoneDef, rng: Rng): EchoSource[] {
  const ace = (t: { readonly team: readonly { readonly level: number }[] }): number => Math.max(...t.team.map((m) => m.level));
  const gym = LEAGUE.find((l) => l.zoneId === source.id && l.stage === 'gym');
  const elites = LEAGUE.filter((l) => l.zoneId === source.id && l.stage === 'elite');
  const leaderRow = gym ?? (elites.length > 0 ? rng.pick(elites) : undefined);
  const want = leaderRow === undefined ? 3 : 2;
  const own = source.trainers.filter((t) => t.team.length > 0);
  const chosen = own.length > want ? rng.shuffle(own).slice(0, want) : own.slice();
  chosen.sort((a, b) => ace(a) - ace(b) || (a.id < b.id ? -1 : 1));
  // one shuffled bank serves the empty slots and the unnamed faces alike, so no stranger shows twice on a floor
  const bank = rng.shuffle(DREAM_STRANGERS);
  let next = 0;
  const stranger = (species: readonly string[]): EchoSource => {
    const s = bank[next++ % bank.length]!;
    return { name: s.name, look: s.look, species };
  };
  const echo = (id: string, name: string, look: string, team: readonly { readonly species: string; readonly level: number }[], bands: TrainerDef['bands']): EchoSource =>
    DREAM_UNNAMED_TRAINERS.has(id) ? stranger(teamSpecies(team)) : { name, look, species: teamSpecies(team), ...(bands !== undefined ? { bands } : {}) };
  const empty = Array.from({ length: want - chosen.length }, () => stranger([]));
  const named = chosen.map((t) => echo(t.id, t.name, t.look, t.team, t.bands));
  const leader = leaderRow === undefined ? [] : [echo(leaderRow.id, leaderRow.name, leaderRow.look, leaderRow.team, leaderRow.bands)];
  return [...empty, ...named, ...leader];
}

function echoesFor(zoneId: DreamZoneId, source: ZoneDef, level: number, pool: readonly string[], rng: Rng): TrainerDef[] {
  const sources = echoSources(source, rng);
  const lines = rng.shuffle(DREAM_ECHO_LINES);
  return sources.map((src, n): TrainerDef => {
    const size = ECHO_TEAM_SIZES[n]!;
    const team: string[] = [];
    for (const sp of src.species) {
      const ev = evolveForLevel(sp, level);
      if (team.length < size && !team.includes(ev)) team.push(ev);
    }
    for (const sp of rng.shuffle(pool)) if (team.length < size && !team.includes(sp)) team.push(sp);
    for (let k = 0; team.length < size && pool.length > 0; k++) team.push(pool[k % pool.length]!);
    return {
      id: `${zoneId}.echo${n}`,
      name: `Echo of ${src.name}`,
      x: 0,
      z: 0,
      look: src.look,
      team: team.map((species) => ({ species, level })),
      lines: [lines[(2 * n) % lines.length]!, lines[(2 * n + 1) % lines.length]!],
      reward: 0,
      rematchDays: null,
      ...(src.bands !== undefined ? { bands: src.bands } : {}),
    };
  });
}

/** The three sources: distinct, at most one town, biomes differing (always possible over the 14 candidates). */
function pickSources(rng: Rng): ZoneDef[] {
  const order = rng.shuffle(DREAM_SOURCES);
  const out: ZoneDef[] = [];
  const towns = (): number => out.filter((z) => z.kind === 'town').length;
  for (const strictBiome of [true, false]) {
    for (const z of order) {
      if (out.length >= 3) break;
      if (out.includes(z) || (z.kind === 'town' && towns() >= 1)) continue;
      if (strictBiome && out.some((o) => o.biome === z.biome)) continue;
      out.push(z);
    }
  }
  return out;
}

/** The relics each stratum's stair offers: one held, one run, and one more, nine different ones over the day. */
function relicsFor(rng: Rng): string[][] {
  const heldIds = rng.shuffle(DREAM_RELICS.filter((r) => r.kind === 'held').map((r) => r.id));
  const runIds = rng.shuffle(DREAM_RELICS.filter((r) => r.kind === 'run').map((r) => r.id));
  const picks = [
    [heldIds[0]!, runIds[0]!, heldIds[1]!],
    [heldIds[2]!, runIds[1]!, runIds[2]!],
    [heldIds[3]!, runIds[3]!, heldIds[4]!],
  ];
  return picks.map((p) => rng.shuffle(p));
}

const ROMAN = ['I', 'II', 'III'] as const;

function buildDay(dayKey: string): DreamriftDay {
  const rng = createRng(`dreamrift:${dayKey}`);
  const sourceRng = rng.fork();
  const bossRng = rng.fork();
  const titleRng = rng.fork();
  const relicRng = rng.fork();
  const floorRngs = [rng.fork(), rng.fork(), rng.fork(), rng.fork()];

  const sources = pickSources(sourceRng);
  const relics = relicsFor(relicRng);
  const floors: DreamFloor[] = [];
  for (let i = 0; i < 4; i++) {
    const frng = floorRngs[i]!;
    const zoneId = dreamZoneId(dayKey, i);
    const levels = DREAM_FLOOR_LEVELS[i]!;
    const caches = frng.shuffle(DREAM_CACHES.map((c) => c.id)).slice(0, 2);
    if (i === 3) {
      floors.push({
        index: 3, zoneId, deep: true, source: null, name: 'The Deep', biome: 'rift', palette: 'rift_rift',
        levels: [levels[0], levels[1]], pool: [], encounterTable: null, echoes: [], relics: [], caches,
      });
      continue;
    }
    const source = sources[i]!;
    const pool = poolOf(source, levels[0]);
    const slots: EncounterSlot[] = pool.map((p) => ({
      species: p.species, weight: p.weight, levelMin: levels[0], levelMax: levels[1], timeOfDay: 'any', tier: p.tier,
    }));
    const encounterTable: EncounterTable = { id: `enc_${zoneId}`, zoneId, slots };
    const poolIds = pool.map((p) => p.species);
    floors.push({
      index: i as 0 | 1 | 2,
      zoneId,
      deep: false,
      source: source.id,
      name: `Stratum ${ROMAN[i as 0 | 1 | 2]}: the dream of ${source.name.startsWith('The ') ? `the ${source.name.slice(4)}` : source.name}`,
      biome: source.biome,
      palette: source.palette,
      levels: [levels[0], levels[1]],
      pool: poolIds,
      encounterTable,
      echoes: echoesFor(zoneId, source, levels[1], poolIds, frng),
      relics: relics[i]!,
      caches,
    });
  }

  let total = 0;
  for (const b of DREAMRIFT_BOSSES) total += b.weight;
  let roll = bossRng.int(total);
  let boss = DREAMRIFT_BOSSES[0]!.species;
  for (const b of DREAMRIFT_BOSSES) {
    if (roll < b.weight) { boss = b.species; break; }
    roll -= b.weight;
  }

  const word = (z: ZoneDef): string => DREAM_WORDS[z.id] ?? z.name;
  const title = `${titleRng.pick(DREAM_TITLE_OPENINGS)} ${word(sources[0]!)} and ${word(sources[1]!)}`;
  return { dayKey, number: dreamriftNumber(dayKey), title, floors, boss: { species: boss, level: DREAMRIFT.bossLevel } };
}

const DAY_MEMO_MAX = 16;
const dayMemo = new Map<string, DreamriftDay>();

/** The day's dream (pure from the day key 'YYYY-MM-DD'; memoised). Throws RangeError on a malformed key. */
export function dreamriftDay(dayKey: string): DreamriftDay {
  const hit = dayMemo.get(dayKey);
  if (hit !== undefined) return hit;
  mustDayKey(dayKey);
  const day = buildDay(dayKey);
  dayMemo.set(dayKey, day);
  if (dayMemo.size > DAY_MEMO_MAX) dayMemo.delete(dayMemo.keys().next().value!);
  return day;
}

/** The floor a dream id names (throws RangeError for anything that is not a dream id). */
export function dreamFloorOf(zoneId: ZoneId): DreamFloor {
  const p = mustParseDreamZoneId(zoneId);
  return dreamriftDay(p.dayKey).floors[p.floor]!;
}
