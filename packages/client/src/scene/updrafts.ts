/**
 * Ewa Utopia's updrafts (SPEC §3.22, §20.4.13): the client side. Each column (content `UTOPIA_UPDRAFTS`) is an `E`
 * target at its foot ("Ride the updraft") and a slow rise of pale wisps the player sees from up to `SHOW_M` away. `E`
 * sends `updraft { id }`; the server checks the range and that the trainer is free, sets them down at the landing and
 * answers `updraft { id, ms }`. The flight is then drawn here: content `updraftPose` from the column's foot to the
 * landing over `ms`, the avatar lifted off the ground (render `setLift`, the camera follows the lift), movement held
 * until it lands. The server pose is already the landing (the reconcile snapped the controller there), so nothing has
 * to be sent when it ends.
 *
 * Allocation-free per frame; the wisps are emitted at `WISP_MS` per column near the player.
 */
import { UTOPIA_UPDRAFTS, updraftFlightMs, updraftPose, utopiaUpdraft } from '@ewa/content';
import type { UtopiaUpdraft, ZoneDef } from '@ewa/content';
import { makeInteractable } from './interaction';
import type { Interactable, InteractionTargets } from './interaction';

/** Columns within this distance (m) of the player show their wisps. */
export const SHOW_M = 90;
/** One wisp burst per column this often (ms). */
export const WISP_MS = 420;
/** The interactable id prefix of a column. */
export const UPDRAFT_PREFIX = 'updraft:';

export interface UpdraftDeps {
  readonly targets: InteractionTargets;
  interactKey(): string;
  send(id: string): void;
  /** the surface height under (x, z) */
  height(x: number, z: number): number;
  fx(kind: 'updraft' | 'updraftLift', x: number, y: number, z: number): void;
  player(): { readonly x: number; readonly z: number };
}

/** A flight being drawn. */
export interface Flight {
  readonly u: UtopiaUpdraft;
  readonly startMs: number;
  readonly ms: number;
  readonly g0: number;
  readonly g1: number;
}

export class UpdraftViews {
  private entries: Interactable[] = [];
  private flight: Flight | null = null;
  private wispLeft = 0;
  readonly pose = { x: 0, y: 0, z: 0, heading: 0 };

  constructor(private readonly d: UpdraftDeps) {}

  /** A zone load: the columns of a wild zone become targets (none elsewhere). */
  setZone(zone: ZoneDef | null): void {
    this.clear();
    if (zone === null || zone.id !== 'ewa_utopia') return;
    const key = this.d.interactKey();
    for (const u of UTOPIA_UPDRAFTS) {
      const e = makeInteractable(`${UPDRAFT_PREFIX}${u.id}`, 'updraft', u.x, u.z, 'Ride', 'the updraft', key);
      this.entries.push(e);
      this.d.targets.addDynamic(e);
    }
  }

  clear(): void {
    for (const e of this.entries) this.d.targets.removeDynamic(e.id);
    this.entries = [];
    this.flight = null;
  }

  /** `E` on a column. */
  activate(t: Interactable): void {
    if (!t.id.startsWith(UPDRAFT_PREFIX) || this.flight !== null) return;
    this.d.send(t.id.slice(UPDRAFT_PREFIX.length));
  }

  /** The server's go-ahead: the flight starts now. */
  start(id: string, ms: number, nowMs: number): void {
    const u = utopiaUpdraft(id);
    if (u === null) return;
    this.flight = { u, startMs: nowMs, ms: Math.max(1, ms || updraftFlightMs(u)), g0: this.d.height(u.x, u.z), g1: this.d.height(u.to.x, u.to.z) };
    this.d.fx('updraftLift', u.x, this.flight.g0, u.z);
  }

  /** A flight is being drawn (movement is held). */
  get flying(): boolean {
    return this.flight !== null;
  }

  /** Stops drawing a flight (a battle, a zone change). */
  cancel(): void {
    this.flight = null;
  }

  /**
   * Per frame: the wisps near the player, and the flight. Returns true while a flight is drawn, with `pose` holding the
   * avatar's place (y a world height).
   */
  frame(dtMs: number, nowMs: number): boolean {
    this.wispLeft -= dtMs;
    if (this.wispLeft <= 0 && this.entries.length > 0) {
      this.wispLeft = WISP_MS;
      const p = this.d.player();
      for (const u of UTOPIA_UPDRAFTS) {
        if (Math.hypot(u.x - p.x, u.z - p.z) > SHOW_M) continue;
        this.d.fx('updraft', u.x, this.d.height(u.x, u.z), u.z);
      }
    }
    const f = this.flight;
    if (f === null) return false;
    const t = nowMs - f.startMs;
    if (t >= f.ms) {
      this.flight = null;
      return false;
    }
    updraftPose(f.u, t, f.g0, f.g1, this.pose);
    return true;
  }
}
