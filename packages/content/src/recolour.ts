/**
 * The rules of bringing the colour back (data: `data/recolour.ts`, SPEC §3.38). Pure: the room decides with the functions the client draws by.
 */
import { ENCOUNTER_TABLES } from './data/encounters';
import {
  RECOLOUR, RECOLOUR_LAST, RECOLOUR_LIST_FLAG, RECOLOUR_PLACES, RECOLOUR_PREFIX, RECOLOUR_TALK, colourFlag, colourFriendFlag, colourSpotFlag,
} from './data/recolour';
import type { RecolourPlace, RecolourSpot } from './data/recolour';
import { SPECIES } from './data/species';
import { LEGENDARY_STATICS } from './data/statics';
import { STORY } from './data/story';
import { TALE_POSTS } from './data/tales';
import type { RoundTalk } from './data/windRound';
import { ZONES } from './data/zones';
import { reachFromSpawn } from './fieldPowers';
import { getHeightfield, isWater, zonePlan } from './heightfield';
import type { NpcDef, ZoneId } from './types';

const speciesOf = new Map(SPECIES.map((s) => [s.id, s]));
/** "on Ash Route", "in Marrowdig", "on the Ascent". */
function placeWords(id: string): string {
  const name = (ZONES.find((z) => z.id === id)?.name ?? id).replace(/,.*$/, '').replace(/^The /, 'the ');
  if (id === 'galvan_route') return `on the ${name}`;
  if (/^the (Rift|Eclipse)/.test(name) || id === 'umbral_observatory' || id === 'celestial_spire') return `at ${name.startsWith('the ') ? name : `the ${name}`}`;
  return `${/Route|Road|Ascent/.test(name) ? 'on' : 'in'} ${name}`;
}

export const recolourPlace = (zoneId: string): RecolourPlace | null => RECOLOUR_PLACES.find((p) => p.zoneId === zoneId) ?? null;

/** How many of a place's four have been called. */
export const spotsDone = (p: RecolourPlace, flags: ReadonlySet<string>): number => p.spots.filter((_, n) => flags.has(colourSpotFlag(p.zoneId, n))).length;

/** The places whose colour is back (0..5), without the Observatory. */
export const placesBack = (flags: ReadonlySet<string>): number => RECOLOUR_PLACES.filter((p) => flags.has(colourFlag(p.zoneId))).length;

/** The circles of colour that stand in a zone: none in one that is back (it is all colour) or that never was grey. */
export function circlesFor(zoneId: string, flags: ReadonlySet<string>): readonly { readonly x: number; readonly z: number; readonly r: number }[] {
  const p = recolourPlace(zoneId);
  if (p === null || flags.has(colourFlag(zoneId))) return [];
  return p.spots.flatMap((s, n) => (flags.has(colourSpotFlag(zoneId, n)) ? [{ x: s.x, z: s.z, r: RECOLOUR.circleM }] : []));
}

export type RecolourThing =
  | { readonly kind: 'spot'; readonly id: string; readonly place: RecolourPlace; readonly n: number; readonly spot: RecolourSpot }
  | { readonly kind: 'friend'; readonly id: string; readonly place: RecolourPlace; readonly x: number; readonly z: number };

export const spotId = (zoneId: string, n: number): string => `${RECOLOUR_PREFIX}${zoneId}:${n}`;
export const friendId = (zoneId: string): string => `${RECOLOUR_PREFIX}${zoneId}:friend`;

/** What there is to press E at in a zone for these flags: the spots not called yet (from the Champion's title on), then the one that stayed. */
export function recolourThings(zoneId: string, flags: ReadonlySet<string>): readonly RecolourThing[] {
  const p = recolourPlace(zoneId);
  if (p === null || !flags.has('new_column')) return [];
  if (flags.has(colourFlag(zoneId))) return flags.has(colourFriendFlag(zoneId)) ? [] : [{ kind: 'friend', id: friendId(zoneId), place: p, x: p.friend.x, z: p.friend.z }];
  return p.spots.flatMap((spot, n): RecolourThing[] => (flags.has(colourSpotFlag(zoneId, n)) ? [] : [{ kind: 'spot', id: spotId(zoneId, n), place: p, n, spot }]));
}

/** The flags calling the `n`th one sets: its circle, and with the fourth the place itself. */
export function flagsOfCall(p: RecolourPlace, n: number, flags: ReadonlySet<string>): readonly string[] {
  const own = colourSpotFlag(p.zoneId, n);
  const all = p.spots.every((_, k) => k === n || flags.has(colourSpotFlag(p.zoneId, k)));
  return all ? [own, colourFlag(p.zoneId)] : [own];
}

/** Where a wild one of a kind is met, in words: the place itself first, else where it is most common; what grows up into it when it is met nowhere. */
export function whereToFind(species: string, near?: string): string {
  const met = (id: string) => ENCOUNTER_TABLES.flatMap((t) => t.slots.filter((s) => s.species === id && s.tier !== 'alpha').map((s) => ({ zoneId: t.zoneId, s })))
    .sort((a, b) => Number(b.zoneId === near) - Number(a.zoneId === near) || b.s.weight - a.s.weight);
  const say = (id: string): string | null => {
    const m = met(id)[0];
    if (m === undefined) return null;
    const when = m.s.timeOfDay === 'night' ? ' after dark' : m.s.timeOfDay === 'day' ? ' by day' : '';
    return `${speciesOf.get(id)!.name} lives ${placeWords(m.zoneId)}${when}.`;
  };
  const own = say(species);
  if (own !== null) return own;
  for (let s = speciesOf.get(species); s?.evolvesFrom != null; s = speciesOf.get(s.evolvesFrom)) {
    const from = say(s.evolvesFrom);
    if (from !== null) return `${from.slice(0, -1)}, and it grows up to be ${speciesOf.get(species)!.name}.`;
  }
  return 'Your Dex shows you where it lives.';
}

/** Said at a spot to somebody who has not caught that kind yet. */
export const missingLine = (species: string, near: string): string => `This was ${/^[AEIOU]/.test(speciesOf.get(species)!.name) ? 'an' : 'a'} ${speciesOf.get(species)!.name}. You need one in your Dex to call it back. ${whereToFind(species, near)}`;

/**
 * Whether somebody stands in their zone for these flags: their own `when` and `until`, and Varn, who left the Observatory in Act 3 and is there again
 * once the five places are whole.
 */
export function npcIsHere(npc: Pick<NpcDef, 'when' | 'until'> & { readonly id?: string }, flags: ReadonlySet<string>): boolean {
  if (npc.id === `${RECOLOUR_LAST}.comptroller_varn` && placesBack(flags) === RECOLOUR_PLACES.length) return true;
  if (npc.when !== null && !flags.has(npc.when)) return false;
  return npc.until === null || !flags.has(npc.until);
}

/** What Quill or Varn has to say now, or null. */
export function recolourTalk(npcId: string, flags: ReadonlySet<string>): RoundTalk | null {
  return RECOLOUR_TALK.find((r) => r.npc === npcId && r.need.every((f) => flags.has(f)) && !r.not.some((f) => flags.has(f))) ?? null;
}

/** The next thing to do, for the guide: the list, the nearest place still grey, or Varn; null when it has not begun or is over. */
export function recolourNext(flags: ReadonlySet<string>): { readonly kind: 'list' | 'place' | 'varn'; readonly zoneId: ZoneId } | null {
  if (!flags.has('new_column') || flags.has(colourFlag(RECOLOUR_LAST))) return null;
  if (!flags.has(RECOLOUR_LIST_FLAG)) return { kind: 'list', zoneId: 'solenne' };
  // one that has been begun goes first
  const open = RECOLOUR_PLACES.filter((p) => !flags.has(colourFlag(p.zoneId)));
  const p = [...open].sort((a, b) => spotsDone(b, flags) - spotsDone(a, flags))[0];
  return p === undefined ? { kind: 'varn', zoneId: RECOLOUR_LAST } : { kind: 'place', zoneId: p.zoneId };
}

/** What is wrong with the layer (empty = nothing). */
export function recolourProblems(): string[] {
  const out: string[] = [];
  for (const p of RECOLOUR_PLACES) {
    const h = getHeightfield(p.zoneId); const reach = reachFromSpawn(p.zoneId); const zone = ZONES.find((z) => z.id === p.zoneId)!;
    const grass = zonePlan(p.zoneId).grassPatches;
    const things = [...zone.npcs, ...zone.trainers, ...zone.items, ...zone.lore, ...zone.warps, ...TALE_POSTS.filter((t) => t.zoneId === p.zoneId), ...LEGENDARY_STATICS.filter((s) => s.zoneId === p.zoneId)];
    const mine = [...p.spots.map((s, n) => ({ tag: `${p.zoneId} spot ${n}`, ...s })), { tag: `${p.zoneId} friend`, ...p.friend }];
    for (const s of mine) {
      const col = Math.round((s.x - h.originX) / h.step); const row = Math.round((s.z - h.originZ) / h.step);
      if (reach[row * h.res + col] !== 1 || isWater(h, s.x, s.z)) out.push(`${s.tag} is on ground nobody reaches`);
      for (const o of things) if (Math.hypot(o.x - s.x, o.z - s.z) < 2 * RECOLOUR.rangeM) out.push(`${s.tag} stands beside ${'id' in o ? o.id : o.species}`);
      for (const o of mine) if (o !== s && Math.hypot(o.x - s.x, o.z - s.z) < 2 * RECOLOUR.rangeM) out.push(`${s.tag} stands beside ${o.tag}`);
      for (const e of grass) {
        const dx = s.x - e.x; const dz = s.z - e.z; const c = Math.cos(e.yaw); const k = Math.sin(e.yaw);
        if ((c * dx - k * dz) ** 2 / e.rx ** 2 + (k * dx + c * dz) ** 2 / e.rz ** 2 <= 1) out.push(`${s.tag} is in the tall grass`);
      }
      if (!speciesOf.has(s.species)) out.push(`${s.tag}: no species ${s.species}`);
    }
    if (new Set(p.spots.map((s) => s.species)).size !== 4) out.push(`${p.zoneId}: a name twice`);
    // a Champion can have every one of the four: met wild, or grown from one that is
    for (const s of p.spots) if (whereToFind(s.species, p.zoneId).startsWith('Your Dex')) out.push(`${p.zoneId}: ${s.species} is met nowhere`);
    if (p.friend.line.length > 140) out.push(`${p.zoneId}: the friend's line is ${p.friend.line.length} long`);
  }
  for (const r of RECOLOUR_TALK) for (const l of r.lines) if (l.length > 140) out.push(`${r.npc}: line of ${l.length}: ${l}`);
  // walked by somebody who has the whole story behind them, from the list to the end: there is always something next, and whoever has to be spoken to is there
  const flags = new Set<string>(STORY.flatMap((b) => [...b.set]));
  const here = (id: string): void => { const n = ZONES.flatMap((z) => z.npcs).find((q) => q.id === id); if (n === undefined || !npcIsHere(n, flags)) out.push(`${id} is not there to be spoken to`); };
  here('solenne.bursar_quill');
  if (recolourNext(flags)?.kind !== 'list') out.push('it does not begin with the list');
  flags.add(RECOLOUR_LIST_FLAG);
  for (const p of RECOLOUR_PLACES) for (let n = 0; n < 4; n++) { if (recolourNext(flags)?.kind !== 'place') out.push(`${p.zoneId}: the guide is silent at ${n}`); for (const f of flagsOfCall(p, n, flags)) flags.add(f); }
  const last = recolourTalk('umbral_observatory.comptroller_varn', flags);
  here('umbral_observatory.comptroller_varn');
  if (recolourNext(flags)?.kind !== 'varn' || last?.sets !== colourFlag(RECOLOUR_LAST)) out.push('Varn does not end it');
  return out;
}
