/**
 * The wild Ewamon of one zone (client IMPLEMENTATION-NOTES "Wild lives"): content's wildlife put on the map, the day they keep, and now and then
 * a sight. Only those near the trainer live; the rest stand where they were. Pure; `WildLifeViews` draws it.
 */
import { SIGHTS, sightPossible, wildlifeFor, wildlifeHours, wildlifeOut } from '@ewa/content';
import type { SightId, WildlifeRow } from '@ewa/content';
import { species } from '../../data/content';
import { Flock } from './flock';
import type { WildGroup, WildWorld } from './group';
import type { Habitat, Meadow, Tree } from './habitat';
import { Herd } from './herd';
import { Curious, HUNT, Hunter, Pair, Shy } from './loners';
import { SIGHT, stage } from './sights';
import type { Sight } from './sights';
import { bondOf } from './wary';

export const WILD = Object.freeze({
  /** a group this near lives (m), and changes shift only out of sight, past this (m) */
  liveM: 74, shiftM: 50,
  /** groups are put at least this far apart (m) */
  gapM: 15,
});

interface Place { readonly row: WildlifeRow; readonly group: WildGroup; out: boolean }

export class WildSim {
  readonly places: Place[] = [];
  sight: Sight | null = null;
  /** the sights this player has seen, and who is told of a new one */
  seen: ReadonlySet<string> = new Set();
  onSeen: ((id: SightId) => void) | null = null;
  /** somebody ran, and so did they */
  onNoise: (() => void) | null = null;
  private seed: number;
  /** drawn, and waiting for a place to happen */
  private want: SightId | null = null;
  private t = 0; private drawIn: number = SIGHT.firstS; private lead: string | null = null; private n = 0;

  constructor(readonly zoneId: string, private readonly land: Habitat, seed: number) {
    this.seed = seed >>> 0 || 1;
    this.settle();
  }

  private rnd(): number { this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0; return this.seed / 4294967296; }

  /** Who walks with the trainer: it changes what they are to them. */
  setLead(lead: string | null): void {
    if (lead === this.lead) return;
    this.lead = lead;
    for (const p of this.places) p.group.bond = bondOf(lead, p.group.species, this.zoneId);
    if (this.sight !== null) this.sight.bond = bondOf(lead, this.sight.species, this.zoneId);
  }

  /** Every group its own piece of the road, from one end to the other; a hunter beside its herd. */
  private settle(): void {
    const { meadows, trees } = this.land; if (meadows.length === 0) return;
    const rows = [...wildlifeFor(this.zoneId)]; const first = rows.filter((r) => r.kind !== 'hunter');
    for (let i = first.length - 1; i > 0; i--) { const j = Math.floor(this.rnd() * (i + 1)); [first[i], first[j]] = [first[j]!, first[i]!]; }
    let lo = Infinity; let hi = -Infinity; for (const m of meadows) { lo = Math.min(lo, m.x); hi = Math.max(hi, m.x); }
    const taken: { x: number; z: number }[] = [];
    // a herd lives near water if there is any
    const wet = (p: { readonly x: number; readonly z: number }): number => (this.land.shores.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 26) ? -14 : 0);
    first.forEach((row, i) => {
      const want = lo + ((i + 0.5 + (this.rnd() - 0.5) * 0.5) / first.length) * (hi - lo);
      // most along the main road, one in four on the trails, for who goes and looks
      const at = row.kind === 'shy' ? best(trees, want, taken, 5.5, true) : best(meadows, want, taken, row.kind === 'herd' ? 8.5 : 7, i % 4 !== 3, row.kind === 'herd' ? wet : undefined);
      if (at === null) return;
      taken.push(at); this.put(row, at);
    });
    for (const row of rows) {
      if (row.kind !== 'hunter') continue;
      const herd = this.places.find((p) => p.row.species === row.prey && (p.row.kind === 'herd' || p.row.kind === 'flock')); if (herd === undefined) continue;
      let at: Meadow | null = null; let bs = Infinity;
      for (const m of meadows) { const d = Math.hypot(m.x - herd.group.cx, m.z - herd.group.cz); if (d < 9 || d > HUNT.fromM * 2) continue; const s = Math.abs(d - HUNT.fromM) + (this.land.clear(m.x, m.z, herd.group.cx, herd.group.cz) ? 0 : 60); if (s < bs) { bs = s; at = m; } }
      if (at !== null) this.put(row, at);
    }
  }

  private put(row: WildlifeRow, at: Meadow | Tree): void {
    const sp = species(row.species); if (sp === undefined) return;
    const seed = Math.floor(this.rnd() * 4294967295); const hours = wildlifeHours(this.zoneId, row.species); const n = row.size[0] + Math.floor(this.rnd() * (row.size[1] - row.size[0] + 1)); const land = this.land;
    let group: WildGroup;
    switch (row.kind) {
      case 'herd': group = new Herd(sp.id, sp, n, at.x, at.z, seed, land, hours, row.lead === undefined ? null : species(row.lead) ?? null); break;
      case 'flock': group = new Flock(sp.id, sp, n, at.x, at.z, seed, land, hours); break;
      case 'pair': group = new Pair(sp.id, sp, at.x, at.z, seed, land, hours); break;
      case 'shy': group = new Shy(sp.id, sp, at as Tree, seed, land, hours); break;
      case 'curious': group = new Curious(sp.id, sp, at.x, at.z, seed, land, hours); break;
      case 'hunter': { const prey = (): Herd | Flock | null => { const p = this.places.find((q) => q.out && q.row.species === row.prey && (q.row.kind === 'herd' || q.row.kind === 'flock')); return p === undefined ? null : (p.group as Herd | Flock); }; group = new Hunter(sp.id, sp, at.x, at.z, seed, land, prey); break; }
    }
    this.places.push({ row, group, out: false });
  }

  /** Somebody starts the climb at (x, z): a lookout who is about whistles. False: nobody keeps one here, or nobody can now. */
  hail(x: number, z: number, w: WildWorld): boolean {
    for (const p of this.places) if (p.out && p.group instanceof Herd && p.group.near < WILD.liveM && Math.hypot(p.group.cx - w.px, p.group.cz - w.pz) < WILD.liveM && p.group.hail(x, z)) return true;
    return false;
  }

  /** One frame. `inPicture`: whether the lens has a creature at (x, z) in it. */
  step(dt: number, w: WildWorld, flags: ReadonlySet<string>, inPicture: (x: number, z: number, lift: number) => boolean): void {
    const fresh = this.t === 0; this.t += dt;
    for (let i = 0; i < this.places.length; i++) {
      const p = this.places[i]!; const g = p.group; const d = Math.hypot(g.cx - w.px, g.cz - w.pz);
      if (fresh || d > WILD.shiftM) p.out = wildlifeOut(this.zoneId, p.row.species, w.hour);
      if (!p.out || d >= WILD.liveM) continue;
      const was = g.mood; g.step(dt, w);
      if (g.mood !== was && (g.mood === 'flee' || g.mood === 'up') && w.pace > 5.4 && g.near < 17) this.onNoise?.();
    }
    const s = this.sight;
    if (s !== null) {
      s.step(dt, w);
      const m = s.m[0]!;
      if (s.mood !== 'wait' && (s.near < SIGHT.lookM || s.id === 'serpent') && inPicture(m.x, m.z, m.lift)) { const was = s.looked; s.looked += dt; if (was < SIGHT.lookS && s.looked >= SIGHT.lookS) this.onSeen?.(s.id); }
      if (s.over || (s.id !== 'serpent' && s.near > SIGHT.goneM)) { this.sight = null; this.drawIn = SIGHT.restS; }
      return;
    }
    this.drawIn -= dt;
    if (this.drawIn > 0) return;
    this.drawIn = this.want === null ? SIGHT.everyS : 1;
    for (const def of SIGHTS) {
      if (!sightPossible(def, this.zoneId, w.hour, w.weather, flags)) { if (this.want === def.id) this.want = null; continue; }
      if (this.want === null && this.rnd() < (this.seen.has(def.id) ? SIGHT.again : SIGHT.chance)) this.want = def.id;
      if (this.want === def.id && this.begin(def.id, w, inPicture)) { this.want = null; return; }
    }
  }

  /** Begins sight `id` now, if there is a place for it (the odds above; the dev handle). */
  begin(id: SightId, w: WildWorld, inPicture: (x: number, z: number, lift: number) => boolean): boolean {
    const def = SIGHTS.find((s) => s.id === id)!;
    this.sight = stage(def, this.zoneId, w, this.land, species, Math.floor(this.rnd() * 1e9) + ++this.n, (x, z) => !inPicture(x, z, 0));
    if (this.sight !== null) this.sight.bond = bondOf(this.lead, this.sight.species, this.zoneId);
    return this.sight !== null;
  }
}

/** The one nearest to `want` along the road, a good distance off it, away from those taken. */
function best<T extends { readonly x: number; readonly z: number; readonly road: number; readonly main: number }>(l: readonly T[], want: number, taken: readonly { readonly x: number; readonly z: number }[], road: number, main: boolean, also?: (p: T) => number): T | null {
  let b: T | null = null; let bs = Infinity;
  for (const p of l) {
    if (taken.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < WILD.gapM)) continue;
    const s = Math.abs(p.x - want) + Math.abs((main ? p.main : p.road) - road) * 1.8 + (also?.(p) ?? 0); if (s < bs) { bs = s; b = p; }
  }
  return b;
}
