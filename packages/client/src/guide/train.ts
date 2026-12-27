/**
 * Whom to train (.design/third-hour.md, "Still weak": "the guide says to train; it does not say with whom"). One concrete thing about the
 * fight ahead: which of the player's own answers that team, or which wild one near by would, and where it grows. The same answer the lesson
 * after two losses gives (`lesson.ts`), before the first one. Pure; at most two sentences.
 */
import { DAYCARE, DAYCARE_LESSONS, ENCOUNTER_TABLES, daycareLesson, leagueHall } from '@ewa/content';
import type { ZoneId } from '@ewa/content';
import type { CreatureInstance, TypeName } from '@ewa/core';
import { displayName, speciesName, zoneName } from '../data/content';
import { grown, lessonFor } from './lesson';
import type { Lesson, LessonFoe } from './lesson';
import { GRASS_ZONES, STORY_GRASS, openTo } from './zones';

export interface Advice {
  readonly line: string;
  /** the same without its first half, after a line that said nobody has an answer */
  readonly wild: string | null;
  /** where to go for it: the grass to grow in, or where the wild one lives; null when nothing has to happen first */
  readonly zoneId: ZoneId | null;
  /** it learns with the Daycare's keeper, while its trainer does something else */
  readonly daycare?: boolean;
}

/** The levels of what commonly steps out of a zone's grass. */
const WILD: ReadonlyMap<ZoneId, { readonly min: number; readonly max: number }> = new Map(
  ENCOUNTER_TABLES.flatMap((t) => {
    const l = t.slots.filter((s) => s.medium !== 'water' && (s.tier === 'common' || s.tier === 'uncommon'));
    return l.length === 0 ? [] : [[t.zoneId, { min: Math.min(...l.map((s) => s.levelMin)), max: Math.max(...l.map((s) => s.levelMax)) }] as const];
  }),
);
/** Wild ones further than this under a creature teach it next to nothing; further than this over the team's best they beat it. */
const TOO_WEAK = 3;
const TOO_STRONG = 6;
/** Somebody small learns on the bench of the strong ones, so the grass may be up to this far under the best, not under the small one. */
const BENCH = 12;
/** A wild one that lives more than this under the team's best is a stranger's errand, not an answer. */
const CATCH_UNDER = 15;

/** The nearest grass where a creature of `level` learns something beside a team whose best is `best`; none like that: the strongest the team can take. Of two as near the later one. */
export function growZone(level: number, best: number, badges: readonly string[], hops: (zone: ZoneId) => number | null, champion = false): ZoneId | null {
  const open = (champion ? GRASS_ZONES : STORY_GRASS).filter((z) => WILD.has(z) && openTo(z, badges));
  const able = open.filter((z) => WILD.get(z)!.min <= best + TOO_STRONG);
  const from = Math.max(level, best - BENCH) - TOO_WEAK;
  let near: { readonly zone: ZoneId; readonly n: number } | null = null;
  for (const zone of able) {
    const n = hops(zone);
    if (n !== null && WILD.get(zone)!.max >= from && n <= (near?.n ?? Infinity)) near = { zone, n };
  }
  if (near !== null) return near.zone;
  return able.reduce<ZoneId | null>((a, z) => (a === null || WILD.get(z)!.max > WILD.get(a)!.max ? z : a), null) ?? open[0] ?? null;
}

/** "Veil" of Warden Veil, "Mira" of Mira Thornwell, "Torvald" of Stone Guardian Torvald. */
export const callName = (name: string): string => name.replace(/^(\w+ )?(Warden|Marshal|Captain|Champion|Guardian) /, '').split(' ')[0]!;

/** What a hit of the type does to the hall's own rule, when it is plain and true (content data/halls.ts). The Champion's room changes with every creature, so nothing is said there. */
export function hallWord(leagueId: string | null, type: TypeName): string {
  const hall = leagueId === null ? null : (leagueHall(leagueId)?.hall ?? null);
  if (hall === null || hall.phases !== undefined) return '';
  if (hall.rule.kind === 'roots' && type === 'Fire') return ', and they burn the roots away';
  if (hall.rule.kind === 'forge' && type === 'Water') return ', and they cool the forge down';
  if (hall.rule.kind === 'dark' && (type === 'Fire' || type === 'Electric' || type === 'Fairy' || type === 'Cosmic')) return ', and they bring the light back';
  return '';
}

const HOUR = { day: ' by day', night: ' at night', any: '' } as const;
/** "the Celestial Spire" in the middle of a sentence. */
const inLine = (zoneId: ZoneId): string => zoneName(zoneId).replace(/^The /, 'the ');
/** The levels a grown one's team can still lack: `LESSON_LEVELS` less the guide's own gap. */
const MORE = ['', 'One more level', 'Two more levels'] as const;

/** "A wild Mudbub in the grass of Ash Route can help: its Ground moves are strong against 4 of the 6." After a line that said nobody is strong against them. */
function wildLine(l: Lesson, more: string): string {
  const w = l.wild!;
  return `A wild ${speciesName(w.species)} in the grass of ${inLine(w.zoneId)}${HOUR[w.time]} can help: its ${l.type} moves are strong against ${l.hits === l.of ? 'every one of them' : `${l.hits} of the ${l.of}`}${more}.`;
}

/** Who of the player's own answers the team: "Rambull's Ground moves are strong against 4 of Veil's 6, but it is only Lv 52. Ascent Route is a good place to train." */
function ownLine(l: Lesson, who: string, more: string, grow: ZoneId | null, missing: number): string {
  const { creature, inBox } = l.own!;
  const name = displayName(creature);
  const hit = `${l.type} moves are strong against ${l.hits === l.of ? `all ${l.of} of ${who}'s team` : `${l.hits} of ${who}'s ${l.of}`}${more}`;
  if (!grown(l)) {
    return inBox
      ? `${name} in your Box is only Lv ${creature.level}, but its ${hit}. ${grow === null ? 'Put it in your party.' : `Put it in your party: ${inLine(grow)} is a good place to train.`}`
      : `${name}'s ${hit}, but it is only Lv ${creature.level}.${grow === null ? '' : ` ${zoneName(grow)} is a good place to train.`}`;
  }
  if (inBox) return `${name} is in your Box at Lv ${creature.level}, and its ${hit}. Put it in your party and send it out first.`;
  const levels = MORE[missing];
  return `${name}'s ${hit}: send it out first.${levels === undefined || levels === '' || grow === null ? '' : ` ${levels} in the grass of ${inLine(grow)}, and you are ready.`}`;
}

export interface Fight {
  readonly foe: LessonFoe;
  /** whose hall it is, for its rule; null in a shrine */
  readonly leagueId: string | null;
  readonly party: readonly CreatureInstance[];
  readonly box: readonly CreatureInstance[];
  readonly badges: readonly string[];
  readonly best: number;
  /** the levels the team's best still needs */
  readonly missing: number;
  readonly champion: boolean;
  readonly money: number;
  /** how many are with the Daycare's keeper now */
  readonly guests: number;
  /** where somebody of a level learns something */
  grow(level: number): ZoneId | null;
}

/** After the title the keeper of the Daycare is the shorter way for somebody far behind: at least this many levels from one stay. */
const WORTH_A_STAY = 6;

/** How high one stay takes this one, when the keeper has room and the player the money; null when the grass is the better place. */
function stayTo(f: Fight, c: CreatureInstance): number | null {
  if (!f.champion || f.guests >= 2) return null;
  const best = Math.max(0, ...[...f.party, ...f.box].filter((o) => o.id !== c.id).map((o) => o.level));
  const l = daycareLesson(0, DAYCARE_LESSONS.everyMs * DAYCARE_LESSONS.levels, c.level, best);
  return l.learned >= WORTH_A_STAY && l.price <= f.money ? c.level + l.learned : null;
}

/** The advice for a fight. Null when there is nothing worth saying: no party, or nobody has an answer and no wild one of a useful level has either. */
export function adviceFor(f: Fight): Advice | null {
  const near = (f.champion ? GRASS_ZONES : STORY_GRASS).filter((z) => (WILD.get(z)?.max ?? 0) >= f.best - CATCH_UNDER);
  const l = lessonFor(f.foe, f.party, f.box, f.badges, near);
  if (l === null) return null;
  const who = callName(f.foe.name);
  const more = hallWord(f.leagueId, l.type);
  if (l.own === null) {
    const wild = wildLine(l, more);
    return { line: `None of your Ewamon is strong against ${who}'s team. ${wild}`, wild, zoneId: l.wild!.zoneId };
  }
  const stay = grown(l) ? null : stayTo(f, l.own.creature);
  if (stay !== null) {
    const line = `${ownLine(l, who, more, null, 0).replace(/ Put it in your party\.$/, '')} ${DAYCARE.keeper} in ${zoneName(DAYCARE.zoneId)} can train it up to Lv ${stay} while you do something else.`;
    return { line, wild: null, zoneId: DAYCARE.zoneId, daycare: true };
  }
  const zoneId = !grown(l) || f.missing > 0 ? f.grow(l.own.creature.level) : null;
  return { line: ownLine(l, who, more, zoneId, f.missing), wild: null, zoneId };
}
