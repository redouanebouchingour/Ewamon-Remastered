/**
 * The rules of the walk home (data: `data/homeward.ts`, SPEC §3.37). Pure: the room walks the lantern with the functions the client draws it by.
 *
 * It is Nyx's hall on foot: two lengths of light, two of dark, by the clock. In the dark only a Ghost or a Dark one finds its way, and anything that makes light brings the light back. What the hall does
 * not say, and this does: in the dark there is something to hear.
 */
import { HOMEWARD, HOMEWARD_FLAGS, HOMEWARD_TALK, HOME_DARK, HOME_DOORS, HOME_LIGHT, HOME_LIGHTS, HOME_SIGNS } from './data/homeward';
import type { HomeDoor, HomeLight, HomeSign } from './data/homeward';
import type { RoundTalk } from './data/windRound';
import { getHeightfield, isWalkable, zonePlan } from './heightfield';
import { reachFromSpawn } from './fieldPowers';

export const homeDoor = (id: string): HomeDoor | null => HOME_DOORS.find((d) => d.id === id) ?? null;
export const homeSign = (id: string): HomeSign | null => HOME_SIGNS.find((s) => s.id === id) ?? null;
export const homeLight = (id: string): HomeLight | null => HOME_LIGHTS.find((l) => l.id === id) ?? null;

/** Who waits by the gate: Linnet until she is home, then one of the others by the day (`day` = days since the epoch, UTC). */
export function lightTonight(flags: ReadonlySet<string>, day: number): HomeLight {
  if (!flags.has(HOMEWARD_FLAGS.walked)) return HOME_LIGHTS[0]!;
  const n = HOME_LIGHTS.length - 1;
  return HOME_LIGHTS[1 + (((Math.floor(day) % n) + n) % n)]!;
}

/** The doors that have all of these under their cord. */
export const doorsWith = (signs: readonly string[]): readonly HomeDoor[] => HOME_DOORS.filter((d) => signs.every((s) => d.signs.includes(s)));

/** What somebody's lead does for a lantern: brings the candle back, finds the way in the dark, or keeps you company. */
export function leadHelp(types: readonly string[]): 'light' | 'dark' | null {
  if (types.some((t) => (HOME_DARK as readonly string[]).includes(t))) return 'dark';
  return types.some((t) => (HOME_LIGHT as readonly string[]).includes(t)) ? 'light' : null;
}

/** A lantern on its way behind somebody. Kept by the room; the client keeps one of its own and lets the room's word overrule it. */
export interface Homeward {
  /** its candle burns, or has gone; how long already (ms) */
  lit: boolean;
  ms: number;
  x: number;
  z: number;
  /** where the trainer went since: it goes the same way round every corner */
  readonly trail: { x: number; z: number }[];
  /** how long they have been looking at it (ms); it counts from when their back was first turned */
  looked: number;
  turned: boolean;
}
export const homewardAt = (x: number, z: number): Homeward => ({ lit: true, ms: 0, x, z, trail: [], looked: 0, turned: false });

export const phaseMs = (lit: boolean): number => (lit ? HOMEWARD.lit : HOMEWARD.dark) * HOMEWARD.beatMs;

const CRUMB_M = 0.5;
const turn = (a: number): number => Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));

/** Whether somebody at `me` has it before their eyes (`angle` 0 = +z). In the dark there is nothing to see. */
export function looksAt(w: Homeward, me: { readonly x: number; readonly z: number; readonly angle: number }): boolean {
  return w.lit && turn(Math.atan2(w.x - me.x, w.z - me.z) - me.angle) < HOMEWARD.lookRad;
}

/** A moment of the walk. Returns what came of it: the candle went out or came back, they looked round, they are too far away, or null (it walks on). Writes `w`; allocates one crumb a step or so. */
export function homewardStep(w: Homeward, me: { readonly x: number; readonly z: number; readonly angle: number }, dtMs: number, sees: boolean): 'dark' | 'lit' | 'looked' | 'lost' | null {
  const H = HOMEWARD; const dt = Math.max(0, dtMs);
  const last = w.trail.at(-1);
  if (last === undefined || Math.hypot(me.x - last.x, me.z - last.z) >= CRUMB_M) w.trail.push({ x: me.x, z: me.z });
  if (Math.hypot(me.x - w.x, me.z - w.z) > H.loseM) return 'lost';
  const looks = looksAt(w, me);
  if (!looks) w.turned = true;
  w.looked = looks && w.turned ? w.looked + dt : 0;
  if (w.looked >= H.lookMs) return 'looked';
  if (w.lit || sees) {
    // along their steps, until it is as close as is polite
    let go = (H.pace * dt) / 1000;
    while (go > 0 && w.trail.length > 0 && Math.hypot(me.x - w.x, me.z - w.z) > H.gapM) {
      const to = w.trail[0]!; const d = Math.hypot(to.x - w.x, to.z - w.z);
      if (d <= go) { w.x = to.x; w.z = to.z; go -= d; w.trail.shift(); } else { w.x += ((to.x - w.x) / d) * go; w.z += ((to.z - w.z) / d) * go; go = 0; }
    }
  }
  w.ms += dt;
  if (w.ms < phaseMs(w.lit)) return null;
  w.ms = 0; w.lit = !w.lit;
  return w.lit ? 'lit' : 'dark';
}

/** The next thing to hear of `light`'s door, by how many were heard already; after the third they come round again. */
export const heardNext = (light: HomeLight, heard: number): string => light.order[heard % light.order.length]!;

// ---- the story ---------------------------------------------------------------------------------------------------------

export function homewardTalk(npcId: string, flags: ReadonlySet<string>): RoundTalk | null {
  return HOMEWARD_TALK.find((r) => r.npc === npcId && r.need.every((f) => flags.has(f)) && !r.not.some((f) => flags.has(f))) ?? null;
}

/** The story's next step for the guide: whom to see, or the hook (npc null); null when it is over. */
export function homewardNext(flags: ReadonlySet<string>): { readonly flag: string; readonly npc: string | null } | null {
  const F = HOMEWARD_FLAGS;
  if (!flags.has(F.asked)) return { flag: F.asked, npc: 'vesperveil.lantern_maker' };
  if (!flags.has(F.walked)) return { flag: F.walked, npc: null };
  return flags.has(F.nyx) ? null : { flag: F.nyx, npc: 'vesperveil.medium' };
}

/** What is wrong with the layer (empty = nothing). */
export function homewardProblems(): string[] {
  const out: string[] = []; const z = HOMEWARD.zoneId;
  const h = getHeightfield(z); const reach = reachFromSpawn(z); const { buildings } = zonePlan(z);
  const stands = (x: number, y: number): boolean => {
    for (let a = 0; a < 16; a++) for (const r of [0.8, 1.6, 2.4]) {
      const px = x + Math.cos((a * Math.PI) / 8) * r; const pz = y + Math.sin((a * Math.PI) / 8) * r;
      if (isWalkable(h, px, pz) && reach[Math.round((pz - h.originZ) / h.step) * h.res + Math.round((px - h.originX) / h.step)] === 1) return true;
    }
    return false;
  };
  for (const p of [{ id: 'hook', ...HOMEWARD.hook }, ...HOME_DOORS]) {
    if (!stands(p.x, p.z)) out.push(`${p.id} stands where nobody comes`);
    for (const b of buildings) {
      // in the house's own axes: a post beside the door is close to it and never in it
      const c = Math.cos(b.yaw); const s = Math.sin(b.yaw); const dx = p.x - b.x; const dz = p.z - b.z;
      if (Math.abs(dx * c - dz * s) < b.w / 2 + 0.3 && Math.abs(dx * s + dz * c) < b.d / 2 + 0.3) out.push(`${p.id} stands in ${b.id}`);
    }
  }
  const known = new Set(HOME_SIGNS.map((s) => s.id));
  for (const d of HOME_DOORS) if (new Set(d.signs).size !== 3 || d.signs.some((s) => !known.has(s))) out.push(`${d.id}: wrong signs`);
  // one thing heard leaves three doors, two leave one
  for (const a of known) {
    if (doorsWith([a]).length !== 3) out.push(`${a} stands at ${doorsWith([a]).length} doors`);
    for (const b of known) if (a < b && doorsWith([a, b]).length !== 1) out.push(`${a} and ${b} leave ${doorsWith([a, b]).length} doors`);
  }
  for (const l of HOME_LIGHTS) {
    const d = homeDoor(l.door);
    if (d === null || [...l.order].sort().join() !== [...d.signs].sort().join()) out.push(`${l.id} remembers another door`);
  }
  for (const [who, l] of [
    ...HOMEWARD_TALK.flatMap((r) => r.lines.map((x) => [r.npc, x] as const)), ...HOME_SIGNS.map((s) => [s.id, s.heard] as const), ...HOME_DOORS.map((d) => [d.id, d.cord] as const), ...HOME_LIGHTS.map((x) => [x.id, x.bye] as const),
  ]) {
    if (l.length > 145) out.push(`${who}: line of ${l.length}: ${l}`);
    if (l.includes('\u2014')) out.push(`${who}: long dash: ${l}`);
  }
  return out;
}
