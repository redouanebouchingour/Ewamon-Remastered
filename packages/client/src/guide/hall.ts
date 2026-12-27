/**
 * The way through a hall (.design/third-hour.md). A gym's gates open one after another: a trainer beaten, a lever pulled, a rune that
 * carries you to the next cell. The guide used to point at the leader straight through the walls and say "a gate is closed"; in Vesperveil,
 * where no two cells touch, there was no way at all, not even back out. This looks for the next thing that gets the player on.
 *
 * Pure: floods over the hall's own floor with the gates that are shut for this save, and through the runes that carry.
 */
import { gatesClosedFor, interiorSwitches, interiorTrainers } from '@ewa/content';
import type { ZoneId } from '@ewa/content';
import { PathField } from './route';

export interface HallStep {
  readonly x: number;
  readonly z: number;
  /** "Medium Orla", "the rune on the floor" */
  readonly label: string;
  /** a trainer stands in the open; a lever or a rune is part of the hall's riddle, and is named before it is pointed at */
  readonly riddle: boolean;
}

/** What a switch is called when the guide names it. */
const THING: Readonly<Record<string, string>> = {
  rootstone: 'a root-stone to touch', furnace: 'a furnace to light', lever: 'a lever to pull', breaker: 'a power switch to flip', keystone: 'a keystone to put in place', tile: 'a rune on the floor', anvil: 'an anvil to strike',
};

/** Beside a thing. Not the 3 m a hand reaches: that goes through a wall, and the server does not. */
const REACH_M = 1.6;
/** More hops from rune to rune than any hall has. */
const HOPS = 8;

/**
 * From (x, z) in hall `hall` toward `goal` (the leader, or the door out): null when the way is open, else the next trainer or switch.
 * Null too when nothing helps: the caller falls back to the straight way.
 */
export function hallStep(zoneId: ZoneId, hall: string, x: number, z: number, goal: { readonly x: number; readonly z: number }, flags: ReadonlySet<string>): HallStep | null {
  const gates = gatesClosedFor(zoneId, flags).filter((g) => g.interior === hall);
  const shut = gates.map((g) => g.solid);
  const near = (f: PathField, p: { readonly x: number; readonly z: number }): number | null => f.near(p.x, p.z, REACH_M);
  const first = new PathField(zoneId, x, z, shut);
  if (near(first, goal) !== null) return null;

  // what the shut gates still wait for
  const missing = new Set(gates.flatMap((g) => g.opensWhen).filter((f) => !flags.has(f)));
  const trainers = interiorTrainers(zoneId).filter((t) => t.id.startsWith(`${hall}.`) && missing.has(`trainer:${t.id}:beaten`));
  const switches = interiorSwitches(zoneId).filter((s) => s.interior === hall && s.requires.every((f) => flags.has(f)));

  let progress: HallStep | null = null;
  const seen = new Set<string>();
  /** a place the player can get to, and the first thing to do for it */
  let cells: { readonly field: PathField; readonly by: HallStep | null }[] = [{ field: first, by: null }];
  for (let hop = 0; hop < HOPS && cells.length > 0; hop++) {
    const next: typeof cells = [];
    for (const c of cells) {
      if (c.by !== null && near(c.field, goal) !== null) return c.by;
      const here: { readonly step: HallStep; readonly d: number }[] = [
        ...trainers.map((t) => ({ step: { x: t.x, z: t.z, label: t.name, riddle: false }, d: near(c.field, t) })),
        ...switches.filter((s) => s.sets !== null && missing.has(s.sets)).map((s) => ({ step: stepOf(s), d: near(c.field, s) })),
      ].filter((v): v is { step: HallStep; d: number } => v.d !== null).sort((a, b) => a.d - b.d);
      progress ??= here.length > 0 ? (c.by ?? here[0]!.step) : null;
      for (const s of switches) {
        if (s.warpTo === null || seen.has(s.id) || near(c.field, s) === null) continue;
        seen.add(s.id);
        next.push({ field: new PathField(zoneId, s.warpTo.x, s.warpTo.z, shut), by: c.by ?? stepOf(s) });
      }
    }
    cells = next;
  }
  return progress;
}

const stepOf = (s: { readonly x: number; readonly z: number; readonly kind: string }): HallStep => ({ x: s.x, z: s.z, label: THING[s.kind] ?? 'something to use', riddle: true });
