/**
 * The rules of the side stories (data: `data/tales.ts`, SPEC §3.35). Pure: the server takes a step with the functions the client reads the lines by.
 */
import { TALES, TALE_FLAG_IDS, TALE_POSTS, TALE_TALK } from './data/tales';
import type { TaleDef, TalePost, TaleStep, TaleTalk } from './data/tales';
import { getHeightfield, zonePlan } from './heightfield';
import { reachFromSpawn } from './fieldPowers';
import { interiorTrainers } from './interiorIndex';
import { personLook } from './data/people';
import { townsfolkFor } from './data/townsfolk';
import { SPECIES } from './data/species';
import { ZONES } from './data/zones';
import type { ZoneId } from './types';

const holds = (flags: ReadonlySet<string>, need: readonly string[], not: readonly string[]): boolean => need.every((f) => flags.has(f)) && !not.some((f) => flags.has(f));

/** What of the stories stands in `zoneId` for these flags; `night`: whether it is dark. */
export function talePosts(zoneId: string, flags: ReadonlySet<string>, night: boolean): readonly TalePost[] {
  return TALE_POSTS.filter((p) => p.zoneId === zoneId && (p.night !== true || night) && holds(flags, p.need, p.not));
}

/** A post of the stories by its id, if it stands there for these flags. */
export function talePost(zoneId: string, id: string, flags: ReadonlySet<string>, night: boolean): TalePost | null {
  return talePosts(zoneId, flags, night).find((p) => p.id === id) ?? null;
}

const taleOf = (flag: string): TaleDef | undefined => TALES.find((t) => t.steps.some((s) => s.flag === flag));

/** What `at` (a post, or an `NpcDef`) has to say in a story now, or null when no story has anything for them. A step is offered only once its story may begin. */
export function taleTalk(at: string, flags: ReadonlySet<string>): TaleTalk | null {
  return TALE_TALK.find((r) => r.at === at && holds(flags, r.need, r.not) && (r.sets === null || taleOf(r.sets)!.need.every((f) => flags.has(f)))) ?? null;
}

/** The step of `tale` that is next, or null: it may not begin yet, or it is over. */
export function taleNext(tale: TaleDef, flags: ReadonlySet<string>): TaleStep | null {
  if (!tale.need.every((f) => flags.has(f))) return null;
  return tale.steps.find((s) => !flags.has(s.flag)) ?? null;
}

/** Where a step is taken. */
export function talePlace(step: TaleStep): { readonly x: number; readonly z: number } {
  const p = TALE_POSTS.find((q) => q.id === step.at) ?? ZONES.find((z) => z.id === step.zoneId)?.npcs.find((n) => n.id === step.at);
  if (p === undefined) throw new Error(`tale step ${step.flag}: nobody at ${step.at}`);
  return { x: p.x, z: p.z };
}

/** A line with the player's own Ewamon in it. */
export function taleLine(line: string, partner: string | null): string {
  const said = line.replaceAll('{partner}', partner ?? 'your partner');
  return said.charAt(0).toUpperCase() + said.slice(1);
}

/** What is wrong with the layer (empty = nothing). */
export function taleProblems(): string[] {
  const out: string[] = [];
  const ids = new Set<string>();
  const npc = (id: string): boolean => ZONES.some((z) => z.npcs.some((n) => n.id === id));
  for (const p of TALE_POSTS) {
    if (ids.has(p.id)) out.push(`${p.id} twice`);
    ids.add(p.id);
    const h = getHeightfield(p.zoneId);
    const at = (x: number, z: number): boolean => {
      const col = Math.round((x - h.originX) / h.step); const row = Math.round((z - h.originZ) / h.step);
      return col >= 0 && row >= 0 && col < h.res && row < h.res && reachFromSpawn(p.zoneId)[row * h.res + col] === 1;
    };
    // somebody on a bench sits where nobody walks; whoever is spoken to there is reached from before it
    if (p.pose !== 'bench' && !at(p.x, p.z)) out.push(`${p.id} stands on ground nobody reaches`);
    if (p.pose === 'bench' && !zonePlan(p.zoneId).props.some((b) => b.kind === 'bench' && Math.hypot(b.x - p.x, b.z - p.z) < 0.5)) out.push(`${p.id} sits on no bench`);
    for (const [x, z] of p.via ?? []) if (!at(x, z)) out.push(`${p.id} walks over (${x}, ${z}), which nobody reaches`);
    const zone = ZONES.find((z) => z.id === p.zoneId)!;
    for (const o of [...zone.npcs, ...zone.trainers, ...zone.items, ...zone.lore, ...zone.warps]) if (p.prompt !== null && Math.hypot(o.x - p.x, o.z - p.z) < 2.6) out.push(`${p.id} stands on ${o.id}`);
    if (p.kind === 'creature' && !SPECIES.some((s) => s.id === p.model)) out.push(`${p.id}: no species ${p.model}`);
    if (p.kind === 'person') {
      for (const s of [...zone.npcs, ...zone.trainers, ...interiorTrainers(zone.id)]) if (personLook(s.look, s.name) === p.model) out.push(`${p.id} is a twin of ${s.name}`);
      for (const t of townsfolkFor(zone.id)) if (t.look === p.model) out.push(`${p.id} is a twin of ${t.id}`);
    }
    if (p.prompt !== null && !TALE_TALK.some((r) => r.at === p.id)) out.push(`${p.id} has nothing to say`);
  }
  for (const r of TALE_TALK) {
    if (!ids.has(r.at) && !npc(r.at)) out.push(`nobody called ${r.at}`);
    if (r.sets !== null && !TALE_FLAG_IDS.includes(r.sets)) out.push(`${r.at} sets ${r.sets}`);
    for (const l of [...r.lines, ...(r.still?.notice.map((n) => n[1]) ?? []), ...(r.still === undefined ? [] : [r.still.broke]), ...TALE_POSTS.filter((p) => p.id === r.at).flatMap((p) => (p.call === undefined ? [] : [p.call[2]]))]) {
      if (l.length > 140) out.push(`${r.at}: line of ${l.length}: ${l}`);
      if (l.includes('\u2014')) out.push(`${r.at}: long dash: ${l}`);
    }
  }
  for (const t of TALES) {
    // walked from its beginning to its end, every step is there to be taken, in order, and in the dark or the light its person stands there
    const flags = new Set<string>(t.need);
    for (const s of t.steps) {
      if (taleNext(t, flags) !== s) out.push(`${s.flag} is not next`);
      const talk = taleTalk(s.at, flags);
      if (talk?.sets !== s.flag) out.push(`${s.flag}: ${s.at} does not take the step`);
      if (!npc(s.at) && talePost(s.zoneId, s.at, flags, true) === null) out.push(`${s.flag}: ${s.at} is not there`);
      flags.add(s.flag);
    }
    if (taleNext(t, flags) !== null) out.push(`${t.id} does not end`);
  }
  return out;
}

export const TALE_ZONES: ReadonlySet<ZoneId> = new Set(TALES.flatMap((t) => t.steps.map((s) => s.zoneId)));
