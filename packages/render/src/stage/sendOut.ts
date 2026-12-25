/**
 * Sending a creature out: its trainer winds up and pitches the orb (`TrainerAct` 'throw'), it arcs to the creature's
 * place on the ring, strikes there and is gone as the creature bursts out (the timeline's `enter` pose and `switch_in`
 * effect follow at the end of `ms`). Draws with the catch's orbs, so it waits while a catch holds them. Zero allocation
 * per frame.
 */
import { Vector3 } from 'three/webgpu';
import type { Object3D } from 'three/webgpu';
import type { OrbPose, ThrownOrbs } from '../worldfx/thrownOrb.js';
import { ACT } from './actors.js';
import type { CharacterPool } from './actors.js';

export const SEND_OUT = Object.freeze({
  /** the orb leaves the hand this far into the throw; the flight takes the rest */
  releaseMs: ACT.throw.releaseAt * 1000,
  /** the trainer lowers the arm this long after the landing */
  followMs: 420,
  scale: 0.72, apexM: 1.1, apexPerM: 0.14, landM: 0.25,
});

interface Flight { live: boolean; side: 0 | 1; t: number; ms: number; readonly from: Vector3; readonly to: Vector3; released: boolean; main: boolean }

export interface SendOutDeps {
  readonly orbs: ThrownOrbs;
  /** the space the orbs live in (the arena root) */
  readonly space: Object3D;
  readonly actors: CharacterPool;
  trainerId(side: 0 | 1): string | null;
  trainerSpot(side: 0 | 1, out: Vector3): Vector3;
  /** the orbs are free (no catch on the stage) */
  free(): boolean;
}

const _p = new Vector3();

export class SendOut {
  private readonly flights: readonly Flight[] = Array.from({ length: 4 }, () => ({ live: false, side: 0 as 0 | 1, t: 0, ms: 1, from: new Vector3(), to: new Vector3(), released: false, main: true }));
  private readonly pose: OrbPose = { x: 0, y: 0, z: 0, yaw: 0, roll: 0, spin: 0, open: 0, scale: 1 };
  private posed = false;

  constructor(private readonly d: SendOutDeps) {}

  get active(): boolean { return this.flights.some((f) => f.live); }

  /** `side`'s trainer throws an orb at `place` (world); it lands `ms` from now. */
  throwAt(side: 0 | 1, place: Vector3, ms: number): void {
    const f = this.flights.find((x) => !x.live);
    if (f === undefined) return;
    f.main = !this.flights.some((x) => x.live && x.side === side);   // two at once (doubles): one arm throws both
    f.live = true; f.side = side; f.t = 0; f.released = false;
    f.ms = Math.max(SEND_OUT.releaseMs + 120, ms);
    f.to.copy(place); f.to.y += SEND_OUT.landM;
  }

  clear(): void {
    for (const f of this.flights) f.live = false;
    if (this.posed) { this.d.orbs.clear(); this.posed = false; }
  }

  update(dtMs: number): void {
    let any = false;
    for (let i = 0; i < this.flights.length; i++) any = this.flights[i]!.live || any;
    if (!any) { if (this.posed) { if (this.d.free()) this.d.orbs.clear(); this.posed = false; } return; }
    const S = SEND_OUT; const free = this.d.free();
    if (free) this.d.orbs.begin();
    for (let i = 0; i < this.flights.length; i++) {
      const f = this.flights[i]!;
      if (!f.live) continue;
      f.t += Math.max(0, dtMs);
      const who = this.d.trainerId(f.side);
      if (who !== null && f.main) this.d.actors.setAct(who, 'throw', f.t / 1000, Math.min(1, (f.ms + S.followMs - f.t) / 180));
      if (!f.released) {
        // in the hand until the arm comes over
        if (who === null || !this.d.actors.wristOf(who, false, f.from)) { this.d.trainerSpot(f.side, f.from); f.from.y += 1.3; }
        else f.from.y += 0.08;
        if (f.t >= S.releaseMs) f.released = true;
      }
      if (f.t < f.ms && free) {
        const u = f.released ? (f.t - S.releaseMs) / (f.ms - S.releaseMs) : 0;
        _p.lerpVectors(f.from, f.to, u);
        _p.y += 4 * (S.apexM + f.from.distanceTo(f.to) * S.apexPerM) * u * (1 - u);
        this.d.space.worldToLocal(_p);
        const P = this.pose;
        P.x = _p.x; P.y = _p.y; P.z = _p.z; P.yaw = Math.atan2(f.to.x - f.from.x, f.to.z - f.from.z); P.spin = u * 15; P.scale = S.scale;
        P.open = Math.max(0, (u - 0.86) / 0.14);
        this.d.orbs.pose(P, 'spark_orb', this.d.orbs.rings[f.side]);
      }
      if (f.t >= f.ms + S.followMs) f.live = false;
    }
    if (free) { this.d.orbs.commit(); this.posed = true; }
  }
}
