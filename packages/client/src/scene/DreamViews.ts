/**
 * The Dreamrift on a dream floor (`.design/dreamrift.md` §5): what the run's `dreamState` changes in the world. The
 * floor itself is an ordinary zone load (content resolves `dream_<yyyymmdd>_<floor>`); its echoes are the zone's
 * trainers, its caches the zone's ground items, the Waking Stair the zone's warp `<zoneId>.stair`.
 *
 * - A beaten echo fades: once no battle is dressed, its body flickers out over `ECHO_FADE_MS` with a few motes, then
 *   it is gone, and its "Challenge" prompt with it. One already beaten when the floor loads (a rejoin) is never shown.
 * - A taken cache vanishes: its prompt goes; an untaken one breathes a slow mote (ground items draw nothing else).
 * - The stair reads "The Waking Stair (sealed)" until `stairOpen`, then "Descend · The Waking Stair", and pulses.
 *
 * The scene's prompts are the director's statics (`InteractionTargets`); this only flips `enabled` and swaps the stair's
 * entry. Allocation-free per frame except the fade list.
 */
import { DREAMRIFT_FLOORS } from '@ewa/protocol';
import type { DreamStateView } from '@ewa/protocol';
import type { ZoneDef } from '@ewa/content';
import type { FieldFxKind } from '@ewa/render';
import type { InteractionTargets, Interactable } from './interaction';
import { makeInteractable } from './interaction';

/** After a descent, a room position this close to the new floor's spawn is the arrival (the server spreads ±2 m). */
export const DREAM_ARRIVAL_M = 8;

/** render's grade (`HostContext.setGrade`): lift / gamma / gain per channel, and the lift at full night. */
export interface DreamGrade {
  readonly lift: readonly [number, number, number];
  readonly gamma: readonly [number, number, number];
  readonly gain: readonly [number, number, number];
  readonly nightLift: readonly [number, number, number];
}

/** The strata: a cool, lifted dusk — the blacks raised into a blue haze, the warm light pulled down (no green cast). */
export const DREAM_GRADE: DreamGrade = Object.freeze({
  lift: [0.024, 0.026, 0.055] as const,
  gamma: [1.04, 1.02, 1.06] as const,
  gain: [0.84, 0.88, 1.02] as const,
  nightLift: [0.012, 0.014, 0.04] as const,
});

/** The Deep: darker, a violet floor under everything. */
export const DEEP_GRADE: DreamGrade = Object.freeze({
  lift: [0.01, 0.0, 0.02] as const,
  gamma: [0.97, 0.95, 1.0] as const,
  gain: [0.86, 0.82, 0.98] as const,
  nightLift: [0.016, 0.004, 0.03] as const,
});

/**
 * A floor's light through render's existing surfaces: the hour (render daycycle: 0.80 dusk with the sun 10° up, sunset
 * 0.83, then the night falls fast and flat), the honor shadow's darker, duskier world (0..4) and the post grade. Found
 * live: anything past sunset reads as an unlit purple wash, so the strata hold the last light (0.82), one shadow down,
 * under a cool lifted grade (a haze over the blacks), and the Deep a little earlier, three shadows down, violet.
 */
export function dreamLook(floor: number): { readonly timeOfDay: number; readonly shadow: number; readonly grade: DreamGrade } {
  return floor >= DREAMRIFT_FLOORS - 1 ? { timeOfDay: 0.81, shadow: 3, grade: DEEP_GRADE } : { timeOfDay: 0.82, shadow: 1, grade: DREAM_GRADE };
}

/** How long a beaten echo takes to flicker out. */
export const ECHO_FADE_MS = 1100;
/** An untaken cache breathes a mote this often. */
export const CACHE_MOTE_MS = 1600;
/** The open stair pulses this often. */
export const STAIR_PULSE_MS = 2200;

export interface DreamViewsDeps {
  readonly targets: InteractionTargets;
  readonly interactKey: () => string;
  /** the actor pool's hide / despawn (null before the renderer exists) */
  readonly actors: () => { setHidden(id: string, hidden: boolean): void; despawn(id: string): void } | null;
  /** a battle is dressed (an echo waits for the player to be back in the world before it fades) */
  readonly inBattle: () => boolean;
  /** render's world fx (`worldFx.field`) */
  readonly fx: (kind: FieldFxKind, x: number, y: number, z: number) => void;
  readonly height: (x: number, z: number) => number;
}

/** The stair's prompt words for a state. */
export function stairPrompt(open: boolean): { readonly verb: string; readonly target: string } {
  return open ? { verb: 'Descend', target: 'The Waking Stair' } : { verb: 'Look at', target: 'The Waking Stair (sealed)' };
}

interface Fade {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  at: number;
}

export class DreamViews {
  private zone: ZoneDef | null = null;
  private view: DreamStateView | null = null;
  /** echoes already gone (faded or never shown) on this floor */
  private readonly gone = new Set<string>();
  private fades: Fade[] = [];
  private stairOpen: boolean | null = null;
  private stair: Interactable | null = null;
  private nextMote = 0;
  private nextPulse = 0;

  constructor(private readonly d: DreamViewsDeps) {}

  /** The floor (after its statics were registered) or null when a zone that is not a dream floor loaded. */
  onZone(zone: ZoneDef | null, view: DreamStateView | null): void {
    this.zone = zone;
    this.gone.clear();
    this.fades = [];
    this.stairOpen = null;
    this.stair = null;
    this.nextMote = 0;
    this.nextPulse = 0;
    this.view = null;
    if (zone === null) return;
    this.apply(view, true);
  }

  /** A new snapshot (only the one for the loaded floor is applied). */
  sync(view: DreamStateView | null): void {
    if (this.zone === null) return;
    this.apply(view, false);
  }

  private apply(view: DreamStateView | null, loading: boolean): void {
    const z = this.zone;
    if (z === null || view === null || view.zoneId !== z.id) return;
    this.view = view;
    const entries = this.d.targets.staticEntries();
    for (const echo of view.echoes) {
      const e = entries.find((x) => x.id === echo.id);
      if (echo.state === 'beaten') {
        if (e !== undefined) e.enabled = false;
        if (this.gone.has(echo.id) || this.fades.some((f) => f.id === echo.id)) continue;
        const t = z.trainers.find((x) => x.id === echo.id);
        if (loading || t === undefined) {
          this.gone.add(echo.id);
          this.d.actors()?.despawn(echo.id);
        } else {
          this.fades.push({ id: echo.id, x: t.x, z: t.z, at: -1 });
        }
      } else if (e !== undefined) {
        // an echo a crewmate is fighting takes no one else (the minimap marks it busy)
        e.enabled = echo.state === 'open' && !view.crew.every((m) => m.woken);
      }
    }
    for (const c of view.caches) {
      const e = entries.find((x) => x.id === c.id);
      if (e !== undefined) e.enabled = c.takenBy === null;
    }
    this.syncStair(view.stairOpen);
  }

  /** The stair's prompt: the director's warp entry stays (disabled); a dynamic one carries the state's words. */
  private syncStair(open: boolean): void {
    const z = this.zone;
    if (z === null || open === this.stairOpen) return;
    const w = z.warps.find((x) => x.id.endsWith('.stair'));
    if (w === undefined) return;
    this.stairOpen = open;
    const fixed = this.d.targets.staticEntries().find((x) => x.id === w.id);
    if (fixed !== undefined) fixed.enabled = false;
    const words = stairPrompt(open);
    const entry = makeInteractable(w.id, 'warp', w.x, w.z, words.verb, words.target, this.d.interactKey());
    this.stair = entry;
    this.d.targets.addDynamic(entry);
  }

  /** Per rendered frame (`now` ms): the fades, the cache motes, the open stair's pulse. */
  frame(now: number): void {
    const z = this.zone;
    const v = this.view;
    if (z === null || v === null) return;
    if (this.fades.length > 0 && !this.d.inBattle()) {
      const actors = this.d.actors();
      for (const f of this.fades) {
        if (f.at < 0) {
          f.at = now;
          const y = this.d.height(f.x, f.z);
          this.d.fx('senseRing', f.x, y, f.z);
          this.d.fx('sense', f.x, y + 1, f.z);
        }
        const t = now - f.at;
        // flicker: on/off faster as it goes, then gone
        const k = Math.floor((t / ECHO_FADE_MS) * (t / ECHO_FADE_MS) * 14);
        actors?.setHidden(f.id, k % 2 === 1);
        if (t >= ECHO_FADE_MS) {
          actors?.despawn(f.id);
          this.gone.add(f.id);
        }
      }
      if (this.fades.some((f) => this.gone.has(f.id))) this.fades = this.fades.filter((f) => !this.gone.has(f.id));
    }
    if (now >= this.nextMote) {
      this.nextMote = now + CACHE_MOTE_MS;
      for (const c of v.caches) {
        if (c.takenBy !== null) continue;
        const item = z.items.find((i) => i.id === c.id);
        if (item !== undefined) this.d.fx('sense', item.x, this.d.height(item.x, item.z) + 0.2, item.z);
      }
    }
    if (this.stairOpen === true && v.floor < DREAMRIFT_FLOORS - 1 && now >= this.nextPulse && this.stair !== null) {
      this.nextPulse = now + STAIR_PULSE_MS;
      this.d.fx('senseRing', this.stair.x, this.d.height(this.stair.x, this.stair.z), this.stair.z);
    }
  }

  /** The stair entry the player stands at, when `id` is it. */
  isStair(id: string): boolean {
    return this.stair !== null && this.stair.id === id;
  }

  get open(): boolean {
    return this.stairOpen === true;
  }

  clear(): void {
    if (this.stair !== null) this.d.targets.removeDynamic(this.stair.id);
    this.onZone(null, null);
  }
}
