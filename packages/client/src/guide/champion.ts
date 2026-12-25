/**
 * After the title (.design/third-hour.md). The credits used to end the guide: everything a Champion can do (ten old powers, four shrines,
 * twelve leaders who trained on) stood somewhere on the map and nothing named it. Here they are one road, easiest first, so there is always
 * a next name, a level and a way there. All of it was in the game; this only puts it in order. None of it gates anything.
 */
import { LEAGUE, LEAGUE_REMATCH, LEGENDARY_STATICS, POSTGAME_FLAG, SHRINES, interiorTrainerFlag, leagueRematchFlag, shrineGuardianId } from '@ewa/content';
import type { LeagueTrainer, ZoneId } from '@ewa/content';
import { zoneName } from '../data/content';
import { lessonFoe } from './lesson';
import type { LessonFoe } from './lesson';
import { travelHops } from './zones';

export interface Challenge {
  readonly id: string;
  readonly kind: 'legend' | 'leader' | 'guardian';
  readonly zoneId: ZoneId;
  /** the strongest one waiting there */
  readonly level: number;
  /** set once it is behind you */
  readonly flag: string;
  readonly title: string;
  readonly line: string;
  /** a leader: what they have been up to since */
  readonly note?: string;
  /** a leader's fight in a few words, before a word about the team */
  readonly short?: string;
  /** the league trainer, the guardian's trainer id, or the species */
  readonly who: string;
}

/** What a beaten leader has been up to since: the guide's word before a rematch, one for each, so that no two halls sound alike. */
const SINCE: Readonly<Record<string, string>> = {
  verdant_gym: 'She has written down how you beat her, and she has questions.',
  blaze_gym: 'He has kept the coals in, and a cup for you.',
  tidal_gym: 'He says it was the tide. He would like to be sure.',
  volt_gym: 'She has run your last fight again, eighty-four times.',
  stone_gym: 'She has put the wall back up, one course higher.',
  phantom_gym: 'Your chair is free. Nobody else is allowed to sit in it.',
  iron_gym: 'He has oiled the door, and he wants you to hear how quiet it is.',
  draco_gym: 'He has judged you once. He would like to look again.',
  veil: 'She has your last win on file, and a pen ready.',
  aurelia: 'She has counted, and she is one short.',
  kirei: 'She has compared the two of you, and found something.',
  zeon: 'He held that room for nineteen years, and he would like it back.',
};

const row = (id: string): LeagueTrainer => LEAGUE.find((l) => l.id === id)!;

export const CHALLENGES: readonly Challenge[] = [
  ...LEGENDARY_STATICS.map((s): Challenge => ({
    id: `legend:${s.species}`, kind: 'legend', zoneId: s.zoneId, level: s.level, flag: s.flag, who: s.species,
    title: `${zoneName(s.zoneId)}: something old has woken`,
    line: 'Beaten, it is back tomorrow; caught, it is yours. An Aether Orb never misses.',
  })),
  ...LEAGUE_REMATCH.map((r): Challenge => {
    const l = row(r.leagueId);
    return {
      id: `leader:${l.id}`, kind: 'leader', zoneId: l.zoneId, level: Math.max(...r.team.map((m) => m.level)), flag: leagueRematchFlag(l.id), who: l.id,
      title: `${l.name} wants a rematch`,
      line: `${l.type} type, six of them. ${SINCE[l.id]!}`,
      note: SINCE[l.id]!,
      short: `${l.type} type, six up to Lv ${Math.max(...r.team.map((m) => m.level))}`,
    };
  }),
  ...SHRINES.map((s): Challenge => ({
    id: `guardian:${s.relic}`, kind: 'guardian', zoneId: s.zoneId, level: Math.max(...s.guardian.team.map((m) => m.level)), flag: interiorTrainerFlag(shrineGuardianId(s)), who: shrineGuardianId(s),
    title: `${s.guardian.name} keeps a relic`,
    line: `In ${s.label}, a house in ${zoneName(s.zoneId)}. Hold all four and one more thing is yours.`,
  })),
].sort((a, b) => a.level - b.level);

/** Whom a name on the road fields: a leader's second team, a guardian's; null for an old power, who is to be caught. */
export function challengeFoe(c: Challenge): LessonFoe | null {
  if (c.kind === 'guardian') return lessonFoe(c.who);
  const r = c.kind === 'leader' ? LEAGUE_REMATCH.find((v) => v.leagueId === c.who) : undefined;
  return r === undefined ? null : { id: c.who, name: row(c.who).name, zoneId: c.zoneId, team: r.team };
}

/** The orb that never misses, on the floor of the Rift: a few steps from where the credits end, and until now nobody said so. */
export const RIFT_ORB = { zoneId: 'the_rift' as ZoneId, item: 'rf1', flag: 'item:the_rift:rf1' };

/** How far along the road this Champion is. */
export function championProgress(flags: ReadonlySet<string>): { readonly value: number; readonly target: number } {
  return { value: CHALLENGES.filter((c) => flags.has(c.flag)).length, target: CHALLENGES.length };
}

/** The next name on the road for a Champion standing in `from`: the easiest still open, of several as strong the nearest by travel. Null before the title and after the last one. */
export function nextChallenge(from: ZoneId | null, flags: ReadonlySet<string>, visited: ReadonlySet<string>): Challenge | null {
  if (!flags.has(POSTGAME_FLAG)) return null;
  const open = CHALLENGES.filter((c) => !flags.has(c.flag));
  const lowest = open[0]?.level;
  let best: Challenge | null = null;
  let bestN = Infinity;
  for (const c of open) {
    if (c.level !== lowest) break;
    const n = from === null ? 0 : (travelHops(from, c.zoneId, visited) ?? 1e6);
    if (n < bestN) {
      best = c;
      bestN = n;
    }
  }
  return best;
}
