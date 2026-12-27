/**
 * What a Champion has left to do (`/play/champion`, SPEC §20.9): a handful of rows drawn from what this save has and has not done, each with the one
 * thing that comes next and a way there. No boxes to tick: a row that is finished steps back into one line at the end. Pure over the save,
 * the tower's week and the trainer's own trail; nothing here is new, it only says where things stand.
 */
import { POSTGAME_FLAG, QUESTS, ROAMER_TRAIL, TOWER, TOWER_REWARDS, towerKeeper, towerRule, towerRuleText, zone as zoneDef } from '@ewa/content';
import type { BadgeId, QuestDef, ZoneId } from '@ewa/content';
import type { TowerWeekView } from '@ewa/protocol';
import { CHALLENGES, championProgress, nextChallenge } from '../guide/champion';
import { jumpTo, openTo } from '../guide/zones';
import { storyFlagSet } from '../scene/dialogue';
import type { RoamerTrailView } from '../state/roamerTrail';
import type { Progression } from '../state/session';
import { SPECIES_BY_DEX, speciesName, zoneName } from './content';
import { habitatsOf } from './dexInfo';
import { objectivesOf, questOffered, questStatus, storyQuests } from './quests';

export type Way = { readonly kind: 'open'; readonly to: string; readonly label: string } | { readonly kind: 'travel'; readonly zoneId: ZoneId; readonly label: string };
export interface LeftRow {
  readonly id: 'road' | 'tower' | 'trail' | 'count' | 'people' | 'unmet';
  readonly title: string;
  readonly line: string;
  readonly count: { readonly value: number; readonly target: number } | null;
  readonly way: Way | null;
}
export interface Left {
  readonly open: readonly LeftRow[];
  /** what is behind them, in a few words each */
  readonly done: readonly string[];
}

export interface LeftInput {
  readonly progression: Progression;
  readonly zoneId: ZoneId | null;
  readonly trail: RoamerTrailView | null;
  /** null: not known (yet) */
  readonly tower: TowerWeekView | null;
  readonly now: number;
}

/** The three that come to be counted, in the order they come. */
const COUNTED = ['q11_first_night', 'q12_first_morning', 'q15_divided_core'] as const;
/** Quests that have a row of their own here. */
const OWN_ROW: ReadonlySet<string> = new Set([...COUNTED, 'q17_second_climb']);
const DAY_MS = 86_400_000;

const visitedOf = (flags: ReadonlySet<string>): ReadonlySet<string> => new Set([...flags].filter((f) => f.startsWith('visited:')).map((f) => f.slice('visited:'.length)));
const listed = (names: readonly string[]): string => (names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);
/** A zone's name inside a sentence: "the Eclipse Shrine". */
const placeName = (z: ZoneId): string => zoneName(z).replace(/^The /, 'the ');
/** "3 days left", "ends today" */
export function weekLeft(endsAt: number, now: number): string {
  const d = Math.floor((endsAt - now) / DAY_MS);
  return d < 1 ? 'The week ends today' : `${d} ${d === 1 ? 'day' : 'days'} left`;
}

/** Who asked for something and is still waiting, and which stories were begun and not heard out. */
function halfDone(quests: readonly QuestDef[]): string {
  const some = (names: readonly string[], most: number): string => listed(names.length > most + 1 ? [...names.slice(0, most), `${names.length - most} more`] : names);
  const who = [...new Set(quests.flatMap((q) => (q.giver === null ? [] : [zoneDef(q.zoneId).npcs.find((n) => n.id === q.giver)?.name.split(',')[0] ?? q.title])))];
  const told = quests.filter((q) => q.giver === null).map((q) => q.title);
  const waits = who.length === 0 ? '' : `${some(who, 2)} ${who.length === 1 ? 'is' : 'are'} still waiting for your help.`;
  const open = told.length === 0 ? '' : `You have not finished ${some(told, 2)} yet.`;
  return [waits, open].filter((x) => x !== '').join(' ');
}

export const isChampion = (p: Pick<Progression, 'flags'> | null): boolean => p?.flags.includes(POSTGAME_FLAG) === true;

export function whatsLeft(g: LeftInput): Left {
  const { progression: p, zoneId, now } = g;
  const flags = storyFlagSet(p.flags, p.badges as readonly BadgeId[]);
  const visited = visitedOf(flags);
  const open: LeftRow[] = [];
  const done: string[] = [];
  // fast travel lands in towns only: the place itself, or the town that saves the walk (guide/zones.ts)
  const go = (z: ZoneId): Way => {
    const town = z === zoneId ? null : zoneDef(z).kind === 'town' && visited.has(z) ? z : zoneId === null ? null : (jumpTo(zoneId, z, visited)?.town ?? null);
    return town === null ? { kind: 'open', to: '/play/map', label: 'Show the map' } : { kind: 'travel', zoneId: town, label: `Travel to ${zoneName(town)}` };
  };

  const next = nextChallenge(zoneId, flags, visited);
  const road = championProgress(flags);
  if (next === null) done.push(`all ${CHALLENGES.length} battles of the Champion's road`);
  else open.push({ id: 'road', title: "The Champion's road", line: `${next.title}. ${next.note === undefined ? '' : `${next.note} `}Lv ${next.level}${next.title.includes(zoneName(next.zoneId)) ? '' : `, ${zoneName(next.zoneId)}`}.`, count: road, way: go(next.zoneId) });

  if (g.trail?.caught === true) done.push(`${speciesName(g.trail.species)}, this season's roamer`);
  else if (g.trail !== null && g.trail.zoneId !== null) {
    const t = g.trail; const name = speciesName(t.species); const at = zoneName(t.zoneId!);
    const line = t.found >= ROAMER_TRAIL.tracks ? `${name} is waiting on ${at}. Bring orbs.` : t.found > 0 ? `There are more tracks on ${at}. Follow them to find ${name}.` : `${name} has left tracks on ${at}${t.hpPct < 100 ? ', and it is still hurt' : ''}.`;
    open.push({ id: 'trail', title: 'A legendary Ewamon on the road', line, count: { value: t.found, target: ROAMER_TRAIL.tracks }, way: go(t.zoneId as ZoneId) });
  }

  const week = g.tower; const floors = TOWER_REWARDS.length;
  if (week !== null && week.paid >= floors) done.push('the tower, for this week');
  else {
    const floor = (week?.paid ?? 0) + 1;
    const line = week === null ? `Three of yours at Lv ${TOWER.levelCap}, five floors, and new rules every week.` : `Floor ${floor} still has a reward for you. Its keeper is ${towerKeeper(week.week, floor).name}, and its rule is "${towerRuleText(towerRule(week.week, floor)).name}". ${zoneId === 'solenne' ? 'Talk to the attendant by the door of the League Hall. ' : ''}${weekLeft(week.endsAt, now)}.`;
    open.push({ id: 'tower', title: 'The battle tower', line, count: week === null ? null : { value: week.paid, target: floors }, way: zoneId === 'solenne' ? null : go('solenne') });
  }

  const counted = COUNTED.map((id) => QUESTS.find((q) => q.id === id)!).find((q) => questStatus(q, p) !== 'claimed');
  if (counted === undefined) done.push('the three rare Ewamon that come to a great catcher');
  else {
    const steps = objectivesOf(counted, p);
    const ready = steps.every((o) => o.done);
    const n = steps.find((o, i) => !o.done && counted.objectives[i]?.objective.kind === 'catchSpecies') ?? null;
    const rest = steps.filter((o) => !o.done && o !== n).map((o) => o.label);
    const line = ready ? 'You have done everything. A very rare Ewamon is waiting for you.' : n !== null ? `Catch ${n.target - n.count} more Ewamon, and a very rare one comes to ${placeName(counted.zoneId)}.` : `${rest[0]}, and a very rare Ewamon comes to ${placeName(counted.zoneId)}.`;
    open.push({ id: 'count', title: counted.title, line, count: n === null ? null : { value: n.count, target: n.target }, way: { kind: 'open', to: '/play/quests', label: ready ? 'Get your reward' : 'Open the quests' } });
  }

  const people = storyQuests().filter((q) => !OWN_ROW.has(q.id) && questOffered(q, p) && ['active', 'ready'].includes(questStatus(q, p)));
  if (people.length === 0) done.push('every quest people gave you');
  else open.push({ id: 'people', title: 'Quests you have not finished', line: halfDone(people), count: null, way: { kind: 'open', to: '/play/quests', label: 'Open the quests' } });

  // one a day, not a list: somebody in the grass this trainer has never seen
  const seen = new Set([...p.dexSeen, ...p.dexCaught]);
  const strangers = seen.size === 0 ? [] : SPECIES_BY_DEX.flatMap((s) => { const h = seen.has(s.id) ? undefined : habitatsOf(s.id).find((x) => openTo(x.zoneId, p.badges)); return h === undefined ? [] : [{ s, h }]; });
  const met = strangers[strangers.length === 0 ? 0 : Math.floor(now / DAY_MS) % strangers.length];
  if (met !== undefined) {
    const when = met.h.time === 'day' ? ' by day' : met.h.time === 'night' ? ' at night' : '';
    open.push({ id: 'unmet', title: `You have never seen ${/^[AEIOU]/.test(met.s.name) ? 'an' : 'a'} ${met.s.name}`, line: `${zoneName(met.h.zoneId)}${when}, ${met.h.land ? 'in the tall grass' : 'on the water'}. ${strangers.length === 1 ? 'It is the last one you have not seen.' : `There are ${strangers.length} kinds you have not seen yet.`}`, count: null, way: go(met.h.zoneId) });
  } else if (seen.size > 0) done.push('every wild Ewamon there is to see');

  return { open, done };
}
