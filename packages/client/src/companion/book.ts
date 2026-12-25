/**
 * The book of a creature and its trainer (`GET /creature/:id/book`) in words: one sentence a page, only what the server wrote down. A creature without a
 * page for something has no page for it; nothing is guessed here.
 */
import { ZONES, league } from '@ewa/content';
import type { CompanionBook, CompanionMemoryView, CreatureEvent } from '@ewa/protocol';
import { badgeDisplay } from '../data/badgeIcon';
import { speciesName, zoneName } from '../data/content';

export interface BookPage {
  /** unix ms; null = nobody wrote down when */
  readonly at: number | null;
  readonly kind: CompanionMemoryView['kind'] | CreatureEvent['kind'];
  readonly text: string;
  /** whose picture stands beside it (a species), when it is about one */
  readonly speciesId: string | null;
  /** a picture the player kept: which (photo/album.ts may have a small copy) */
  readonly picture?: string;
}

const trainers = new Map<string, string>(ZONES.flatMap((z) => z.trainers.map((t) => [t.id, t.name] as const)));

/** The name of a content trainer; an id nobody knows any more is "another trainer". */
export function trainerNameOf(id: string): string {
  const t = trainers.get(id);
  if (t !== undefined) return t;
  try { return league(id).name; } catch (_e) { return 'another trainer'; }
}

const foeOf = (m: { readonly foeKind: 'wild' | 'trainer' | 'player'; readonly foe: string }): string => (m.foeKind === 'wild' ? `a wild ${speciesName(m.foe)}` : m.foeKind === 'trainer' ? trainerNameOf(m.foe) : m.foe);
/** On a road, in a town. */
const place = (id: string | null): string => { const n = zoneName(id); return `${/route|span|ascent|deepcut|road/i.test(n) ? 'on' : 'in'} ${n}`; };
const own = (name: string): string => (name.endsWith('s') ? `${name}'` : `${name}'s`);

export function memoryLine(m: CompanionMemoryView): string {
  switch (m.kind) {
    case 'firstWin': return `The first fight you won together: against ${foeOf(m)}, ${place(m.zoneId)}.`;
    case 'leader': return `It landed the last blow on ${own(trainerNameOf(m.leagueId))} ${speciesName(m.species)}.`;
    case 'closeCall': return `It beat ${foeOf(m)} with ${m.hp} of its ${m.maxHp} HP left.`;
    case 'firstCamp': return m.host === null ? `Its first evening at a fire, ${place(m.zoneId)}.` : `Its first evening at a fire. The fire was ${own(m.host)}, ${place(m.zoneId)}.`;
    case 'shared': return `An evening at one fire with ${m.with}, ${place(m.zoneId)}.`;
    case 'raid': return `It helped to bring down a giant ${speciesName(m.species)}, ${place(m.zoneId)}.`;
    case 'picture':
      switch (m.of) {
        case 'evolved': return `You took its picture the day it became ${article(speciesName(m.species))} ${speciesName(m.species)}.`;
        case 'shiny': return `You took its picture ${place(m.zoneId)}, so that people would believe the colour.`;
        case 'team': return `The whole team in one picture, by the fire, ${place(m.zoneId)}.`;
        default: return `The first picture you kept of it, ${place(m.zoneId)}.`;
      }
    case 'road': return m.km === 42 ? 'Forty-two kilometres on the road. People run that and get a medal.' : `${m.km === 10 ? 'Ten' : m.km === 100 ? 'A hundred' : m.km} kilometres on the road together.`;
    case 'summit': return `You walked up to the ${zoneName(m.zoneId)} together.`;
  }
}

/** An event of its history as a page; null for one that is no page of this book. */
export function eventPage(e: CreatureEvent): string | null {
  switch (e.kind) {
    case 'met': return e.how === 'caught' ? `You met ${place(e.zoneId)}. It was level ${e.level}.` : `It came to you at level ${e.level}.`;
    case 'hatched': return `It hatched, ${place(e.zoneId)}.`;
    case 'traded': return `It came to you from ${e.from}, in a trade.`;
    case 'sold': return `It came to you from ${e.from}, over the market.`;
    case 'gift': return `It came to you from ${e.from}, as a gift.`;
    case 'evolved': return `The day it stopped being ${article(speciesName(e.from))} ${speciesName(e.from)}. It has been ${article(speciesName(e.into))} ${speciesName(e.into)} since.`;
    case 'badge': return `It was in the team that won the ${badgeDisplay(e.badge as Parameters<typeof badgeDisplay>[0])?.name ?? e.badge} Badge.`;
    case 'champion': return 'It was in the team that beat the Champion.';
    case 'legendary': return `It was there when you ${e.caught ? 'caught' : 'beat'} ${speciesName(e.species)}.`;
    case 'nemesis': return e.how === 'beaten' ? `It saw off ${e.name}, who had been after you.` : `It was ${e.name}, and after you, until you caught it.`;
    case 'bounty': return `It led the team that brought in ${e.target}.`;
  }
}

const article = (name: string): string => (/^[aeiou]/i.test(name) ? 'an' : 'a');
const SPECIES_OF: Partial<Record<CreatureEvent['kind'], (e: never) => string>> = {
  met: (e: Extract<CreatureEvent, { kind: 'met' }>) => e.speciesId, hatched: (e: Extract<CreatureEvent, { kind: 'hatched' }>) => e.speciesId, evolved: (e: Extract<CreatureEvent, { kind: 'evolved' }>) => e.from,
  legendary: (e: Extract<CreatureEvent, { kind: 'legendary' }>) => e.species, nemesis: (e: Extract<CreatureEvent, { kind: 'nemesis' }>) => e.speciesId,
} as never;

/** Every page, from the first day on. */
export function bookPages(b: Pick<CompanionBook, 'events' | 'memories'>): BookPage[] {
  const out: BookPage[] = [];
  for (const e of b.events) {
    const text = eventPage(e);
    if (text !== null) out.push({ at: Date.parse(e.at), kind: e.kind, text, speciesId: SPECIES_OF[e.kind]?.(e as never) ?? null });
  }
  for (const m of b.memories) out.push({ at: Date.parse(m.at), kind: m.kind, text: memoryLine(m), speciesId: m.kind === 'leader' || m.kind === 'raid' ? m.species : 'foeKind' in m && m.foeKind === 'wild' ? m.foe : null, ...(m.kind === 'picture' ? { picture: m.of } : {}) });
  // of two things in one fight the meeting comes first, then what happened, then what it was for
  const rank = (p: BookPage): number => (p.kind === 'met' || p.kind === 'hatched' || p.kind === 'traded' || p.kind === 'sold' || p.kind === 'gift' ? 0 : p.kind === 'badge' || p.kind === 'champion' ? 2 : 1);
  return out.sort((x, y) => (x.at ?? 0) - (y.at ?? 0) || rank(x) - rank(y));
}

/** What it is like between the two of them, for the stage (content `COMPANION_STAGES`). Never a number. */
export const STAGE_LINE: readonly string[] = Object.freeze([
  'It is still making up its mind about you.',
  'It knows your step.',
  'It looks round to see where you are.',
  'It shuts its eyes when you lay a hand on it.',
  'It goes where you go.',
]);

const many = (n: number, one: string, more: string): string => `${n.toLocaleString('en-US')} ${n === 1 ? one : more}`;

/** What the server counted, the parts there is something of. */
export function countLine(b: Pick<CompanionBook, 'walkedM' | 'wins' | 'camps' | 'mends'>): string[] {
  const out: string[] = [];
  if (b.walkedM >= 100) out.push(b.walkedM < 1000 ? `${Math.floor(b.walkedM / 100) * 100} m on the road` : `${(Math.floor(b.walkedM / 100) / 10).toLocaleString('en-US')} km on the road`);
  if (b.wins > 0) out.push(many(b.wins, 'fight won', 'fights won'));
  if (b.camps > 0) out.push(many(b.camps, 'evening at a fire', 'evenings at a fire'));
  if (b.mends > 0) out.push(many(b.mends, 'time patched up', 'times patched up'));
  return out;
}
