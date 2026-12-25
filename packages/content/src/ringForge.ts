/**
 * The rules of the ring anvil (data: `data/ringForge.ts`, SPEC §3.31). Pure: the server keeps the work and judges it with the functions the client draws it by.
 *
 * It is the rule of Karn's hall in the hand: a breath is one more degree, at three the fire flares and stays white for three blows, water puts it out. A
 * blow takes a degree with it. So the order of the blows is the whole craft: white ones together, and from there down as the iron cools.
 */
import { OLD_RING, RING_FLAGS, RING_FORGE, RING_METALS, RING_ORDERS, RING_TALK } from './data/ringForge';
import type { RingMark, RingOrder } from './data/ringForge';
import type { RoundTalk } from './data/windRound';
import { zonePlan } from './heightfield';

export interface RingWork {
  /** the order it is for, null = a ring of one's own */
  readonly order: string | null;
  readonly metal: string;
  /** 0 cold .. 3 white */
  readonly heat: number;
  /** white blows left in a flare; 0 = no flare */
  readonly flare: number;
  /** per place: what was struck there, or null */
  readonly marks: readonly (RingMark | null)[];
  readonly breaths: number;
}

export type RingAct = { readonly act: 'breathe' } | { readonly act: 'water' } | { readonly act: 'strike'; readonly place: number };

export function ringOrder(id: string | null): RingOrder | null {
  return id === null ? null : id === OLD_RING.id ? OLD_RING : (RING_ORDERS.find((o) => o.id === id) ?? null);
}

/** Iron on the anvil. */
export function newRing(orderId: string | null, metal: string): RingWork {
  const o = ringOrder(orderId);
  const marks = Array.from({ length: RING_FORGE.places }, (_v, i) => (o !== null && o.done.includes(i) ? o.marks[i]! : null));
  return { order: o?.id ?? null, metal: o?.metal ?? metal, heat: 0, flare: 0, marks, breaths: 0 };
}

/** What a blow would leave now. */
export function markNow(w: Pick<RingWork, 'heat' | 'flare'>): RingMark {
  return (w.flare > 0 ? 3 : Math.min(2, w.heat)) as RingMark;
}

/** One act; null = it cannot be done now (a breath into a flare, a place that is struck, water on cold iron, a finished ring). */
export function ringStep(w: RingWork, a: RingAct): RingWork | null {
  if (ringDone(w)) return null;
  switch (a.act) {
    case 'breathe': {
      if (w.flare > 0) return null;
      const heat = w.heat + 1;
      return { ...w, heat, flare: heat >= RING_FORGE.flareAt ? RING_FORGE.flareBlows : 0, breaths: w.breaths + 1 };
    }
    case 'water':
      if (w.heat === 0) return null;
      return { ...w, heat: w.flare > 0 ? 0 : w.heat - 1, flare: 0 };
    case 'strike': {
      if (!Number.isInteger(a.place) || w.marks[a.place] !== null) return null;
      const marks = w.marks.map((m, i) => (i === a.place ? markNow(w) : m));
      if (w.flare > 0) return { ...w, marks, flare: w.flare - 1, heat: w.flare === 1 ? 0 : w.heat };
      return { ...w, marks, heat: Math.max(0, w.heat - 1) };
    }
  }
}

export function ringDone(w: Pick<RingWork, 'marks'>): boolean {
  return w.marks.every((m) => m !== null);
}

/** The first place that is not what the order wants, or -1. */
export function ringWrong(w: RingWork): number {
  const o = ringOrder(w.order);
  return o === null ? -1 : w.marks.findIndex((m, i) => m !== null && m !== o.marks[i]);
}

/** The fewest breaths an order can be made with. */
export function ringPar(o: RingOrder): number {
  let layer: RingWork[] = [newRing(o.id, o.metal)];
  const seen = new Set<string>();
  const key = (w: RingWork): string => `${w.heat}${w.flare}${w.marks.map((m) => m ?? '-').join('')}`;
  for (let breaths = 0; breaths < 40; breaths++) {
    const next: RingWork[] = [];
    // everything that costs no breath first
    for (let i = 0; i < layer.length; i++) {
      const w = layer[i]!;
      if (seen.has(key(w))) continue;
      seen.add(key(w));
      if (ringDone(w)) return breaths;
      const free: RingAct[] = [{ act: 'water' }, ...w.marks.map((_m, place) => ({ act: 'strike' as const, place }))];
      for (const a of free) { const n = ringStep(w, a); if (n !== null && ringWrong(n) < 0) layer.push(n); }
      const b = ringStep(w, { act: 'breathe' });
      if (b !== null) next.push(b);
    }
    layer = next;
  }
  return Infinity;
}

// ---- a ring as a word --------------------------------------------------------------------------------------------------

/** The temper colours a ring can have, by the type of whoever worked the bellows. The place in this list is in saved rings: only ever add at the end. */
export const RING_TEMPERS: readonly string[] = Object.freeze([
  'Normal', 'Fire', 'Water', 'Grass', 'Electric', 'Ice', 'Fighting', 'Poison', 'Ground', 'Flying', 'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon', 'Dark', 'Steel', 'Fairy', 'Cosmic',
]);

export interface RingLook { readonly metal: string; readonly marks: readonly RingMark[]; readonly temper: string }

const CODE = new RegExp(`^[${RING_METALS.map((m) => m.code).join('')}][0-3]{${RING_FORGE.places}}[0-9a-z]$`);

/** A finished ring as seven letters: the metal, five marks, the temper. What the others are sent and what is saved. */
export function ringCode(w: Pick<RingWork, 'metal' | 'marks'>, type: string): string {
  return `${w.metal}${w.marks.join('')}${Math.max(0, RING_TEMPERS.indexOf(type)).toString(36)}`;
}

/** What a code looks like; null = no ring of ours. */
export function ringLook(code: string): RingLook | null {
  if (!CODE.test(code)) return null;
  const temper = RING_TEMPERS[parseInt(code[6]!, 36)];
  return temper === undefined ? null : { metal: code[0]!, marks: [...code.slice(1, 6)].map((c) => Number(c) as RingMark), temper };
}

// ---- the story ---------------------------------------------------------------------------------------------------------

/** What this person has to say about the rings now, or null. */
export function ringTalk(npcId: string, flags: ReadonlySet<string>): RoundTalk | null {
  return RING_TALK.find((r) => r.npc === npcId && r.need.every((f) => flags.has(f)) && !r.not.some((f) => flags.has(f))) ?? null;
}

/** The story's next step for the guide: whom to see, or the anvil (npc null); null when it is over. */
export function ringNext(flags: ReadonlySet<string>): { readonly flag: string; readonly npc: string | null } | null {
  if (!flags.has(RING_FLAGS.heard)) return { flag: RING_FLAGS.heard, npc: 'cinderhold.smith' };
  if (!flags.has(RING_FLAGS.tongs)) return { flag: RING_FLAGS.tongs, npc: 'cinderhold.yardmaster' };
  if (!flags.has(RING_FLAGS.old)) return { flag: RING_FLAGS.old, npc: null };
  return flags.has(RING_FLAGS.own) ? null : { flag: RING_FLAGS.own, npc: null };
}

/** What can be made now: the old ring first, then one's own and whatever is on the slate. */
export function ringJobs(flags: ReadonlySet<string>): { readonly old: boolean; readonly own: boolean; readonly orders: readonly RingOrder[] } {
  if (!flags.has(RING_FLAGS.tongs)) return { old: false, own: false, orders: [] };
  if (!flags.has(RING_FLAGS.old)) return { old: true, own: false, orders: [] };
  return { old: false, own: true, orders: RING_ORDERS.filter((o) => o.need !== null && flags.has(o.need)) };
}

export function mayMake(orderId: string | null, flags: ReadonlySet<string>): boolean {
  const j = ringJobs(flags);
  return orderId === null ? j.own : orderId === OLD_RING.id ? j.old : j.orders.some((o) => o.id === orderId);
}

/** The flags a finished order sets for somebody with `flags`: its own, and the slate's with the last one. */
export function ringOrderFlags(o: RingOrder, flags: ReadonlySet<string>): string[] {
  const all = RING_ORDERS.every((x) => x.flag === o.flag || flags.has(x.flag));
  return o.id !== OLD_RING.id && all ? [o.flag, RING_FLAGS.slate] : [o.flag];
}

/** What is wrong with the layer (empty = nothing). */
export function ringProblems(): string[] {
  const out: string[] = [];
  for (const o of [OLD_RING, ...RING_ORDERS]) {
    if (o.marks.length !== RING_FORGE.places) out.push(`ring order ${o.id}: ${o.marks.length} places`);
    if (!RING_METALS.some((m) => m.code === o.metal)) out.push(`ring order ${o.id}: metal ${o.metal}`);
    if (!Number.isFinite(ringPar(o))) out.push(`ring order ${o.id} cannot be made`);
  }
  // the way to the anvil has nothing in it that was not there
  for (const p of zonePlan(RING_FORGE.zoneId).props) if (Math.hypot(p.x - RING_FORGE.stand.x, p.z - RING_FORGE.stand.z) < 3) out.push(`a ${p.kind} stands at the anvil`);
  const said = [...RING_TALK.flatMap((r) => r.lines.map((l) => [r.npc, l] as const)), ...[OLD_RING, ...RING_ORDERS].flatMap((o) => [[o.id, o.note] as const, [o.id, o.thanks] as const])];
  for (const [who, l] of said) {
    if (l.length > 145) out.push(`${who}: line of ${l.length}: ${l}`);
    if (l.includes('\u2014')) out.push(`${who}: long dash: ${l}`);
  }
  return out;
}
