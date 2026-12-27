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
  verdant_gym: 'She has thought about how you beat her, and she has a stronger team now.',
  blaze_gym: 'He has trained hard, and he is looking forward to battling you again.',
  tidal_gym: 'He wants to know whether you can beat him a second time.',
  volt_gym: 'She has watched your last battle again and again, and she has a new plan.',
  stone_gym: 'Her team is tougher now, and she does not like to lose.',
  phantom_gym: 'She is happy to see you, and her team is stronger now.',
  iron_gym: 'He has trained his team every single day since you beat him.',
  draco_gym: 'He wants to see how much you have learned since last time.',
  veil: 'She has studied your last battle and she is ready for you.',
  aurelia: 'She has worked out why she lost, and she has changed her plan.',
  kirei: 'She knows how you battle now, and she has trained for it.',
  zeon: 'Zeon would love to be Champion again, so bring your best team.',
};

const row = (id: string): LeagueTrainer => LEAGUE.find((l) => l.id === id)!;

export const CHALLENGES: readonly Challenge[] = [
  ...LEGENDARY_STATICS.map((s): Challenge => ({
    id: `legend:${s.species}`, kind: 'legend', zoneId: s.zoneId, level: s.level, flag: s.flag, who: s.species,
    title: `${zoneName(s.zoneId)}: a legendary Ewamon has woken up`,
    line: 'If you catch it, it is yours. If you beat it, it comes back tomorrow. An Aether Orb never misses.',
  })),
  ...LEAGUE_REMATCH.map((r): Challenge => {
    const l = row(r.leagueId);
    return {
      id: `leader:${l.id}`, kind: 'leader', zoneId: l.zoneId, level: Math.max(...r.team.map((m) => m.level)), flag: leagueRematchFlag(l.id), who: l.id,
      title: `${l.name} wants a rematch`,
      line: `${l.type} type, ${r.team.length} Ewamon. ${SINCE[l.id]!}`,
      note: SINCE[l.id]!,
      short: `${l.type} type, ${r.team.length} Ewamon up to Lv ${Math.max(...r.team.map((m) => m.level))}`,
    };
  }),
  ...SHRINES.map((s): Challenge => ({
    id: `guardian:${s.relic}`, kind: 'guardian', zoneId: s.zoneId, level: Math.max(...s.guardian.team.map((m) => m.level)), flag: interiorTrainerFlag(shrineGuardianId(s)), who: shrineGuardianId(s),
    title: `${s.guardian.name} guards a relic`,
    line: `Go to ${s.label}, a house in ${zoneName(s.zoneId)}. Beat the guardian to get the relic. There are four in all.`,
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
