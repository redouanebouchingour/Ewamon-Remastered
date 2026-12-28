/**
 * The world side of a hatch: World3D's `HatchPlayer` (app/hatch.ts). `play` stages it with render's `stage.hatch` (the egg
 * beside the trainer, up into the sky, three cracks, the burst, what was inside).
 *
 * While it plays the player's movement is off, the canvas HUD is hidden and the hatchling's front texture is leased. Up on its
 * own stage a grey zone must not take the colours away: the grey is lifted once the lens has left the world and laid back as
 * it returns. Keys and pointer belong to the DOM layer over it (world/HatchReveal.tsx), so nothing listens here. Render
 * calls `onBeat` from its frame hook: every answer to it is deferred off the tick. However it ends (played, cancelled by a battle, the
 * world disposed), the input, the HUD, the grey and the lease are given back exactly.
 */
import type { HarvestLevel, HatchBeat, HatchHandle, HatchPhase, HatchRequest, SpriteDescriptor } from '@ewa/render';
import { hatchTier } from '../app/hatch';
import type { HatchRun } from '../app/hatch';
import type { HatchReveal } from '../state/daycare';
import type { DaycareView } from '@ewa/protocol';
import { sideFor } from './creatureTextures';
import type { LeaseSprites } from './creatureTextures';

/** What the director drives (World3D passes the live subsystems; tests pass fakes). */
export interface HatchDirectorDeps {
  readonly stage: { hatch?(r: HatchRequest): HatchHandle; prepareHatch?(): Promise<void> };
  /** resolves once the zone's own programs are compiled: the stage of an egg that is only on its way comes after them */
  readonly idle?: () => Promise<void>;
  readonly descriptor: (speciesId: string, key: string, isAlpha: boolean, isShiny: boolean) => SpriteDescriptor | null;
  readonly leaseSprites: LeaseSprites;
  /** a zone is loaded and nothing else has the screen */
  readonly canPlay: () => boolean;
  /** the player's rendered feet (the egg is put down beside them) */
  readonly position: () => { readonly x: number; readonly z: number };
  readonly reduced: () => boolean;
  /** how grey the zone is drawn (render's `harvestLevel` / `setHarvestLevel`) */
  readonly grey: { get(): HarvestLevel | null; set(l: HarvestLevel): void };
  readonly setInputEnabled: (on: boolean) => void;
  /** whether the player's input should be on once it ended (no battle meanwhile) */
  readonly inputAfter: () => boolean;
  readonly setHudVisible: (on: boolean) => void;
  /** the HUD's own visibility (F1) to restore */
  readonly hudVisible: () => boolean;
  /** a beat begins (the sound of it); `done` is said on every way out */
  readonly phase?: (b: HatchBeat, speciesId: string, shiny: boolean) => void;
  /** off-tick scheduling for render's beats (default `setTimeout(f, 0)`) */
  readonly defer?: (f: () => void) => void;
}

/** The world is still in the picture. */
const IN_THE_WORLD: ReadonlySet<HatchPhase> = new Set(['place', 'launch', 'exit', 'done']);

export class HatchDirector {
  private handle: HatchHandle | null = null;
  private making: Promise<void> | null = null;
  private made = false;
  /** the zone's own grey while it is lifted (null: it is not) */
  private lifted: HarvestLevel | null = null;

  constructor(private readonly d: HatchDirectorDeps) {}

  /** Whether a hatch has the screen. */
  get active(): boolean { return this.handle !== null; }

  /** Whether the stage stands (or could not be made ahead: then `play` finds out). */
  get ready(): boolean { return this.made; }

  /**
   * Builds and compiles the stage ahead of the first egg, once; never rejects. `now`: an egg is ready, so it does not wait for the
   * zone's own programs. With a screen open, or on a slow machine, those take minutes.
   */
  prepare(now = false): Promise<void> {
    if (this.making !== null) return this.making;
    if (!now && this.d.idle !== undefined) return this.d.idle().catch(() => undefined).then(() => this.prepare(true));
    this.making = (this.d.stage.prepareHatch?.() ?? Promise.resolve())
      .catch((e: unknown) => console.warn('the hatch stage was not made ready ahead', e))
      .then(() => { this.made = true; });
    return this.making;
  }

  /** `HatchPlayer.play`: null when it cannot play here. */
  play(h: HatchReveal, onBeat: (b: HatchBeat) => void): HatchRun | null {
    const d = this.d;
    const c = h.creature;
    if (d.stage.hatch === undefined || !d.canPlay()) return null;
    const shiny = c.isShiny === true;
    const creature = d.descriptor(c.speciesId, `hatch:${c.id}`, c.isAlpha === true, shiny);
    if (creature === null) return null;
    this.handle?.cancel();
    const lease = d.leaseSprites(c.speciesId, sideFor('evolution'));
    d.setInputEnabled(false);
    d.setHudVisible(false);
    const later = d.defer ?? ((f: () => void): void => void setTimeout(f, 0));
    const at = d.position();
    let said: HatchBeat = { phase: 'place', n: 0, tier: 'common' };
    let over = false;
    let handle: HatchHandle;
    try {
      handle = d.stage.hatch({
        creature, tier: hatchTier(c.speciesId), shiny, bandborn: c.bandborn === true, at: { x: at.x, z: at.z }, reduced: d.reduced(),
        onBeat: (b) => later(() => {
          if (over || b.phase === 'done') return;
          said = b;
          this.grey(!IN_THE_WORLD.has(b.phase));
          d.phase?.(b, c.speciesId, shiny);
          onBeat(b);
        }),
      });
    } catch (e) {
      lease.release();
      d.setHudVisible(d.hudVisible());
      d.setInputEnabled(d.inputAfter());
      throw e;
    }
    this.handle = handle;
    const done = handle.done.then((how) => {
      over = true;
      lease.release();
      if (this.handle !== handle) return how;          // a newer one took over: it restores
      this.handle = null;
      this.grey(false);
      d.phase?.({ ...said, phase: 'done' }, c.speciesId, shiny);
      d.setHudVisible(d.hudVisible());
      d.setInputEnabled(d.inputAfter());
      return how;
    });
    return { tap: () => handle.tap(), skip: () => handle.skip(), leave: () => handle.leave(), cancel: () => handle.cancel(), done };
  }

  /** Ends a playing hatch at once (a battle, the arena, the world disposed). */
  cancel(): void { this.handle?.cancel(); }

  private grey(lift: boolean): void {
    const g = this.d.grey;
    if (lift === (this.lifted !== null)) return;
    if (lift) {
      const own = g.get();
      if (own === null || own === 0) return;
      this.lifted = own;
      g.set(0);
      return;
    }
    const own = this.lifted!;
    this.lifted = null;
    // the zone changed its own grey meanwhile: that one stands
    if (g.get() === 0) g.set(own);
  }
}

/** Whether an egg is carried, or rests by the fire: its hatch is only a matter of time. */
export function eggOnItsWay(view: DaycareView | null): boolean {
  return view !== null && view.eggs.some((e) => e.place === 'party' || e.readyAt !== undefined);
}

/** Looks now and then whether it is `due`, and does `go` once. Returns the stop. */
export function onceDue(due: () => boolean, go: () => void, everyMs = 3000): () => void {
  const t = setInterval(() => {
    if (!due()) return;
    clearInterval(t);
    go();
  }, everyMs);
  return () => clearInterval(t);
}
