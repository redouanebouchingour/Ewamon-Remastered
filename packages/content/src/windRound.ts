/**
 * The rules of the bells of Skyrend (data: `data/windRound.ts`, SPEC §3.26). Pure: the server judges a flight with the functions the client flies by.
 */
import { ALL_BELLS, FLAG_TITLES, GREAT_BELL, LAMP_GUEST, ROUND, ROUND_BELLS, ROUND_FLAGS, ROUND_SPINNER, ROUND_TALK } from './data/windRound';
import type { RoundBell, RoundTalk } from './data/windRound';
import { getHeightfield, isWalkable, sampleHeight, zonePlan } from './heightfield';
import type { EncounterSlot, ZoneId } from './types';

/** Which way the wind blows `ms` into a flight: -1 west (off the Ascent, where every flight begins), 1 east. */
export function roundWind(ms: number): -1 | 1 {
  return Math.floor(Math.max(0, ms) / ROUND.swingMs) % 2 === 0 ? -1 : 1;
}

/** How long until it swings round (ms). */
export function windLeft(ms: number): number {
  return ROUND.swingMs - (Math.max(0, ms) % ROUND.swingMs);
}

/** Whether going (dx, dz) at `ms` is going with the wind (`cos`: how closely). */
export function withWind(ms: number, dx: number, dz: number, cos: number = ROUND.withCos): boolean {
  const l = Math.hypot(dx, dz);
  return l > 1e-6 && (dx / l) * roundWind(ms) >= cos;
}

const HEIGHTS = new Map<string, number>();
/** Where a bell hangs (world m). */
export function bellY(b: RoundBell): number {
  let y = HEIGHTS.get(b.id);
  if (y === undefined) HEIGHTS.set(b.id, (y = sampleHeight(getHeightfield(ROUND.zoneId), b.x, b.z) + b.up));
  return y;
}

/** The nearest the straight way from a to b comes to a bell (m). */
export function bellDistance(b: RoundBell, ax: number, ay: number, az: number, bx: number, by: number, bz: number): number {
  const cy = bellY(b);
  const vx = bx - ax; const vy = by - ay; const vz = bz - az;
  const l2 = vx * vx + vy * vy + vz * vz;
  const t = l2 > 0 ? Math.min(1, Math.max(0, ((b.x - ax) * vx + (cy - ay) * vy + (b.z - az) * vz) / l2)) : 0;
  return Math.hypot(ax + vx * t - b.x, ay + vy * t - cy, az + vz * t - b.z);
}

/** The bells still to ring, in the order they may be: the seven, and the great one after them. */
export function bellsLeft(rung: ReadonlySet<string>): readonly RoundBell[] {
  const seven = ROUND_BELLS.filter((b) => !rung.has(b.id));
  return seven.length > 0 ? seven : rung.has(GREAT_BELL.id) ? [] : [GREAT_BELL];
}

/** What a trainer can fly for now: nothing yet, the socks (no clock), or the round (the clock). */
export function roundMode(flags: ReadonlySet<string>): 'none' | 'socks' | 'clock' {
  if (flags.has(ROUND_FLAGS.oil)) return 'clock';
  return flags.has(ROUND_FLAGS.wool) ? 'socks' : 'none';
}

/** What this person has to say about the bells now, or null when the story has nothing for them. */
export function roundTalk(npcId: string, flags: ReadonlySet<string>): RoundTalk | null {
  return ROUND_TALK.find((r) => r.npc === npcId && r.need.every((f) => flags.has(f)) && !r.not.some((f) => flags.has(f))) ?? null;
}

/** The story's next step for the guide: whom to see or where to go, or null when it is over. */
export function roundNext(flags: ReadonlySet<string>): { readonly flag: string; readonly npc: string | null } | null {
  if (!flags.has(ROUND_FLAGS.book)) return { flag: ROUND_FLAGS.book, npc: 'skyrend.shrinekeeper' };
  if (!flags.has(ROUND_FLAGS.wool)) return { flag: ROUND_FLAGS.wool, npc: ROUND_SPINNER };
  if (!flags.has(ROUND_FLAGS.bells)) return { flag: ROUND_FLAGS.bells, npc: null };
  if (!flags.has(ROUND_FLAGS.oil)) return { flag: ROUND_FLAGS.oil, npc: 'skyrend.astronomer' };
  return flags.has(ROUND_FLAGS.lamps) ? null : { flag: ROUND_FLAGS.lamps, npc: null };
}

/** Who else is in this zone's grass for somebody with these flags (never in the table: the Dex and the ecosystem read that). */
export function lampGuests(zoneId: string, flags: ReadonlySet<string>): readonly EncounterSlot[] {
  return zoneId === ROUND.zoneId && flags.has(ROUND_FLAGS.lamps) ? [LAMP_GUEST] : [];
}

/** The titles these flags have earned. */
export function flagTitlesOf(flags: ReadonlySet<string> | readonly string[]): string[] {
  const has = Array.isArray(flags) ? new Set(flags as readonly string[]) : (flags as ReadonlySet<string>);
  return FLAG_TITLES.filter((t) => has.has(t.flag)).map((t) => t.title);
}

const ROOF_M = { house: 5.2, gym: 11, other: 8 } as const;
/**
 * The lowest a flier goes over (x, z): the ground, and over a house its roof, so nobody flies through a bedroom. Drawing and steering only; the server
 * asks no more than the ground.
 */
export function roundFloor(zoneId: ZoneId, x: number, z: number, ground: number): number {
  let y = ground;
  for (const b of zonePlan(zoneId).buildings) {
    const c = Math.cos(b.yaw); const s = Math.sin(b.yaw);
    const dx = x - b.x; const dz = z - b.z;
    if (Math.abs(c * dx - s * dz) > b.w / 2 + 0.8 || Math.abs(s * dx + c * dz) > b.d / 2 + 0.8) continue;
    y = Math.max(y, ground + (b.kind === 'gym' ? ROOF_M.gym : ROOF_M.house) + (b.floors - 1) * 2.4 * (b.kind === 'gym' ? 0 : 1));
  }
  const p = zonePlan(zoneId).setPiece;
  if (Math.abs(x - p.x) < p.hw && Math.abs(z - p.z) < p.hd) y = Math.max(y, ground + ROOF_M.other + 2);
  return y;
}

/** What is wrong with the layer (empty = nothing). */
export function roundProblems(): string[] {
  const out: string[] = [];
  const h = getHeightfield(ROUND.zoneId);
  if (!isWalkable(h, ROUND.perch.x, ROUND.perch.z)) out.push('the perch stands on ground nobody walks');
  const ids = new Set<string>();
  for (const b of ALL_BELLS) {
    if (ids.has(b.id)) out.push(`bell ${b.id} twice`);
    ids.add(b.id);
    if (!Number.isFinite(bellY(b))) out.push(`bell ${b.id} hangs over no ground`);
    if (Math.abs(b.x) > ROUND.limitM - 4 || Math.abs(b.z) > ROUND.limitM - 4) out.push(`bell ${b.id} hangs where nobody may fly`);
  }
  for (const r of ROUND_TALK) for (const l of r.lines) {
    if (l.length > 140) out.push(`${r.npc}: line of ${l.length}: ${l}`);
    if (l.includes('\u2014')) out.push(`${r.npc}: long dash: ${l}`);
  }
  return out;
}
