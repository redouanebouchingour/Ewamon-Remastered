/**
 * The rules of the night line (data: `data/nightLine.ts`, SPEC §3.33). Pure: the room keeps the line and judges every knot with the functions the client draws it by.
 *
 * It is Zia's hall in the feet: count to three. The current carries two posts, the third has to be a coil. So the question is never how fast, only which way round.
 */
import { LINE, LINE_FLAGS, LINE_POSTS, LINE_TALK } from './data/nightLine';
import type { LinePost } from './data/nightLine';
import type { RoundTalk } from './data/windRound';
import { getHeightfield, isWalkable, zonePlan } from './heightfield';
import { reachFromSpawn } from './fieldPowers';

export function linePost(id: string): LinePost | null {
  return LINE_POSTS.find((p) => p.id === id) ?? null;
}

const HOMES: readonly LinePost[] = LINE_POSTS.filter((p) => p.home !== null);
export const lineHomes = (): readonly LinePost[] => HOMES;

const from = (path: readonly string[]): { readonly x: number; readonly z: number } => (path.length === 0 ? LINE.start : linePost(path.at(-1)!)!);

/** The metres of a line, drum to last knot. */
export function lineLength(path: readonly string[]): number {
  let m = 0; let at: { readonly x: number; readonly z: number } = LINE.start;
  for (const id of path) { const p = linePost(id)!; m += Math.hypot(p.x - at.x, p.z - at.z); at = p; }
  return m;
}

/** Posts since the last coil: 0 fresh out of one (or the drum) .. `carry`. */
export function lineCount(path: readonly string[]): number {
  let n = 0;
  for (const id of path) n = linePost(id)!.coil ? 0 : n + 1;
  return n;
}

export type LineRefusal = 'tied' | 'coil' | 'far' | 'short';
/** Why this post cannot be the next one (null = it can): it is on the line, the current would not get there, it hangs too far, or the reel is out. */
export function lineRefusal(path: readonly string[], id: string): LineRefusal | null {
  const p = linePost(id);
  if (p === null || path.includes(id)) return 'tied';
  if (!p.coil && lineCount(path) >= LINE.carry) return 'coil';
  const at = from(path); const d = Math.hypot(p.x - at.x, p.z - at.z);
  if (d > LINE.spanM) return 'far';
  return lineLength(path) + d > LINE.reelM ? 'short' : null;
}

/** All five lamps are on it. */
export function lineWhole(path: readonly string[]): boolean {
  return HOMES.every((h) => path.includes(h.id));
}

/** Whether a line could have been strung knot by knot (what a stored one is read back with). */
export function lineValid(path: readonly string[]): boolean {
  return path.every((id, i) => lineRefusal(path.slice(0, i), id) === null);
}

/** The shortest whole line, by trying them all once. */
let shortest: { readonly path: readonly string[]; readonly m: number } | null = null;
export function lineBest(): { readonly path: readonly string[]; readonly m: number } {
  if (shortest !== null) return shortest;
  let best: readonly string[] = []; let m = Infinity;
  const go = (path: readonly string[], len: number): void => {
    if (len >= m) return;
    if (lineWhole(path)) { best = path; m = len; return; }
    for (const p of LINE_POSTS) if (lineRefusal(path, p.id) === null) { const at = from(path); go([...path, p.id], len + Math.hypot(p.x - at.x, p.z - at.z)); }
  };
  go([], 0);
  return (shortest = { path: best, m });
}

// ---- the story ---------------------------------------------------------------------------------------------------------

export function lineTalk(npcId: string, flags: ReadonlySet<string>): RoundTalk | null {
  return LINE_TALK.find((r) => r.npc === npcId && r.need.every((f) => flags.has(f)) && !r.not.some((f) => flags.has(f))) ?? null;
}

/** The story's next step for the guide: whom to see, or the drum (npc null); null when it is over. */
export function lineNext(flags: ReadonlySet<string>): { readonly flag: string; readonly npc: string | null } | null {
  if (!flags.has(LINE_FLAGS.dark)) return { flag: LINE_FLAGS.dark, npc: 'stormrook.child' };
  if (!flags.has(LINE_FLAGS.reel)) return { flag: LINE_FLAGS.reel, npc: 'stormrook.linekeeper' };
  if (!flags.has(LINE_FLAGS.strung)) return { flag: LINE_FLAGS.strung, npc: null };
  return flags.has(LINE_FLAGS.lit) ? null : { flag: LINE_FLAGS.lit, npc: 'stormrook.meter_reader' };
}

/** What is wrong with the layer (empty = nothing). */
export function lineProblems(): string[] {
  const out: string[] = [];
  const h = getHeightfield(LINE.zoneId); const reach = reachFromSpawn(LINE.zoneId);
  const stands = (x: number, z: number): boolean => {
    // somebody can get within reach of it on their feet
    for (let a = 0; a < 16; a++) for (const r of [0.8, 1.6, 2.4]) {
      const px = x + Math.cos((a * Math.PI) / 8) * r; const pz = z + Math.sin((a * Math.PI) / 8) * r;
      if (isWalkable(h, px, pz) && reach[Math.round((pz - h.originZ) / h.step) * h.res + Math.round((px - h.originX) / h.step)] === 1) return true;
    }
    return false;
  };
  if (!stands(LINE.start.x, LINE.start.z)) out.push('the drum stands where nobody comes');
  const ids = new Set<string>();
  for (const p of LINE_POSTS) {
    if (ids.has(p.id)) out.push(`post ${p.id} twice`);
    ids.add(p.id);
    if (!stands(p.x, p.z)) out.push(`post ${p.id} stands where nobody comes`);
    for (const b of zonePlan(LINE.zoneId).buildings) if (Math.hypot(b.x - p.x, b.z - p.z) < Math.min(b.w, b.d) / 2 + 0.6) out.push(`post ${p.id} stands in ${b.id}`);
    if (p.coil && p.home !== null) out.push(`post ${p.id} is a coil with a lamp`);
  }
  if (!lineWhole(lineBest().path)) out.push('no line reaches all the lamps');
  if (lineBest().m > LINE.reelM * 0.8) out.push('the reel leaves no room to be wrong');
  if (LINE.tamM < lineBest().m) out.push('nobody can beat Tam');
  for (const [who, l] of LINE_TALK.flatMap((r) => r.lines.map((l) => [r.npc, l] as const))) {
    if (l.length > 145) out.push(`${who}: line of ${l.length}: ${l}`);
    if (l.includes('\u2014')) out.push(`${who}: long dash: ${l}`);
  }
  return out;
}
