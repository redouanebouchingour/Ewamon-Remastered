/**
 * Traces of other trainers in the world (SPEC §3.24, §20.4.9): what the room says is here (state/traces.ts) becomes small fires where somebody camped and
 * flowers where a challenge run lost a creature (render `ZoneHandle.traces`), each with its prompt. `E` at a fire rests there (the server heals
 * the team, once per fire, and the owner hears of it); at a flower it says whose it was. A message for another zone than the one standing (a
 * crossing in flight) waits until that zone is the one shown.
 */
import { TRACE, agoText, fireTarget, flowerTarget } from '@ewa/content';
import type { TraceFire, TraceFlower } from '@ewa/protocol';
import type { TracesHandle } from '@ewa/render';
import { speciesName } from '../data/content';
import { useTraceStore } from '../state/traces';
import type { Traces } from '../state/traces';
import type { InteractionTargets } from './interaction';
import { makeInteractable } from './interaction';

/** Flames are drawn round the player only, this often and this near. */
export const FLAME_MS = 130;
export const FLAME_NEAR_M = 34;
/** The one fire light goes to the nearest fire within this (m). */
export const GLOW_NEAR_M = 22;
/** A battle: what lies this near (m) to where it began is put away until it is over (the ring, and where the lens stands). */
export const RING_CLEAR_M = 16;

export interface TraceViewDeps {
  readonly targets: InteractionTargets;
  interactKey(): string;
  /** the shown zone's traces handle (null: a town, or no zone built) */
  traces(): TracesHandle | null;
  height(x: number, z: number): number;
  fx(kind: 'campfire' | 'warmth', x: number, y: number, z: number): void;
  /** The followers' fire light (render `FollowerPool.setFire`), on a fire or given back; it costs nothing more than the lead's own. */
  glow(at: { readonly x: number; readonly y: number; readonly z: number } | null): void;
  /** the player sits at a fire with their team: the light is theirs */
  sitting(): boolean;
}

const list = (names: readonly string[]): string => (names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);

/** What the fire tells: whose it is, and the team lying by it. */
export function fireLines(f: TraceFire, now: number): string[] {
  const team = [...new Set(f.team.map((id) => speciesName(id)))];
  return [`${f.name} camped here ${agoText(now - f.at)}${team.length > 0 ? `, with ${list(team)}` : ''}. The fire is still warm.`];
}

export function flowerLines(f: TraceFlower, now: number): string[] {
  return [`Somebody planted a flower here. ${speciesName(f.speciesId)}, Lv ${f.level}, fell on this spot ${agoText(now - f.at)}, in ${f.name}'s challenge run.`];
}

export class TraceViews {
  private zoneId: string | null = null;
  private ids: string[] = [];
  private flameAt = 0;
  private lit = false;
  /** where a battle is fought, or null */
  private ring: { readonly x: number; readonly z: number } | null = null;

  private readonly off: () => void;

  constructor(private readonly d: TraceViewDeps) {
    this.off = useTraceStore.subscribe(() => this.apply());
  }

  private get shown(): Traces | null {
    const t = useTraceStore.getState().traces;
    return t !== null && t.zoneId === this.zoneId ? t : null;
  }

  onZone(zoneId: string | null): void {
    this.zoneId = zoneId;
    this.apply();
  }

  /** A battle begins at `at` (null: it is over): a fire somebody left there stood between the two fighters. */
  setRing(at: { readonly x: number; readonly z: number } | null): void {
    if (at === null && this.ring === null) return;
    this.ring = at === null ? null : { x: at.x, z: at.z };
    this.draw();
  }

  private clear(p: { readonly x: number; readonly z: number }): boolean {
    return this.ring === null || Math.hypot(p.x - this.ring.x, p.z - this.ring.z) > RING_CLEAR_M;
  }

  private draw(): void {
    const t = this.shown;
    this.d.traces()?.set((t?.fires ?? []).filter((f) => this.clear(f)), (t?.flowers ?? []).filter((f) => this.clear(f)));
  }

  private apply(): void {
    for (const id of this.ids) this.d.targets.removeDynamic(id);
    this.ids = [];
    const t = this.shown;
    this.draw();
    if (t === null) return;
    for (const f of t.fires) this.add(fireTarget(f.name), 'fire', f, f.rested ? 'Look' : 'Rest', `${f.name}'s fire`);
    for (const f of t.flowers) this.add(flowerTarget(f.id), 'flower', f, 'Look', 'a flower');
  }

  private add(id: string, kind: 'fire' | 'flower', at: { readonly x: number; readonly z: number }, verb: string, what: string): void {
    this.d.targets.addDynamic(makeInteractable(id, kind, at.x, at.z, verb, what, this.d.interactKey(), TRACE.reachM));
    this.ids.push(id);
  }

  /** The words for a target of ours; for a fire that is still to be rested at, `rest` = its interact id. */
  read(id: string, now: number): { readonly lines: string[]; readonly rest: boolean } | null {
    const t = this.shown;
    const fire = t?.fires.find((f) => fireTarget(f.name) === id);
    if (fire !== undefined) {
      if (!fire.rested) this.d.fx('warmth', fire.x, this.d.height(fire.x, fire.z) + 0.1, fire.z);
      return { lines: fireLines(fire, now), rest: !fire.rested };
    }
    const flower = t?.flowers.find((f) => flowerTarget(f.id) === id);
    return flower === undefined ? null : { lines: flowerLines(flower, now), rest: false };
  }

  /** Every frame: the flames of the fires near (x, z). */
  frame(now: number, x: number, z: number): void {
    if (now < this.flameAt) return;
    this.flameAt = now + FLAME_MS;
    let near: TraceFire | null = null;
    let best = GLOW_NEAR_M;
    for (const f of this.shown?.fires ?? []) {
      if (!this.clear(f)) continue;
      const d = Math.hypot(f.x - x, f.z - z);
      if (d < FLAME_NEAR_M) this.d.fx('campfire', f.x, this.d.height(f.x, f.z) + 0.08, f.z);
      if (d < best) { best = d; near = f; }
    }
    if (this.d.sitting()) this.lit = false;
    else if (near !== null) { this.lit = true; this.d.glow({ x: near.x, y: this.d.height(near.x, near.z), z: near.z }); }
    else this.dark();
  }

  private dark(): void {
    if (!this.lit) return;
    this.lit = false;
    this.d.glow(null);
  }

  dispose(): void {
    this.off();
    this.dark();
    this.zoneId = null;
    for (const id of this.ids) this.d.targets.removeDynamic(id);
    this.ids = [];
  }
}
