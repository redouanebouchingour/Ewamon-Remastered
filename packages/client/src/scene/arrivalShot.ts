/**
 * The first ten seconds in Ewa Utopia (client IMPLEMENTATION-NOTES "Ewa Utopia: the arrival"): the first time a player walks in, the camera
 * rises behind them until the whole land lies open, looks out over it, and comes back down to their shoulder. Nothing is locked: a step or a
 * key and it comes down at once. Once per player on this machine, and never with reduced motion.
 */
import type { DioramaRig } from '@ewa/render';
import { create } from 'zustand';

/** While the shot runs the interface steps aside, as for a scene (PlayShell `data-filming`). */
export const useArrivalStore = create<{ readonly on: boolean }>()(() => ({ on: false }));

/** Rain, snow or fog and there is nothing to look out over: the shot waits for another visit. */
export const clearSky = (weather: string): boolean => weather === 'none' || weather === 'sun';

export const ARRIVAL = Object.freeze({
  riseS: 3.6, lookS: 2.6, downS: 2.4, awayS: 0.7,
  /** over the ground, behind the trainer, and how far out it looks (m) */
  upM: 44, backM: 16, outM: 190, fov: 46,
  /** the drift to the side while it looks (m) */
  driftM: 9,
  /** a step of this much ends it (m), and it only begins this near to the gate (m) */
  stepM: 0.9, gateM: 30,
  /** it waits this long for the world to stand still, then lets it be (s) */
  waitS: 6,
});

const smooth = (k: number): number => k * k * k * (k * (k * 6 - 15) + 10);

export class ArrivalShot {
  private t = 0; private x0 = 0; private z0 = 0; private k = 0; private phase: 'off' | 'wait' | 'on' | 'away' = 'off';
  constructor(private readonly cine: DioramaRig['cine'], private readonly height: (x: number, z: number) => number) {}

  get active(): boolean { return this.phase === 'on' || this.phase === 'away'; }
  /** The next frame nothing is in the way it begins. */
  arm(): void { if (this.phase === 'off') { this.phase = 'wait'; this.t = 0; } }
  /** A key, a panel: down again, quickly. */
  skip(): void { if (this.phase === 'on') this.phase = 'away'; else if (this.phase === 'wait') this.phase = 'off'; }
  /** The zone is gone: at once. */
  stop(): void { if (this.active) this.drop(); this.phase = 'off'; }

  /** (x, z): the trainer; `free`: nothing else holds the camera or the screen. True the frame it begins. */
  frame(dt: number, x: number, z: number, free: boolean): boolean {
    if (this.phase === 'off') return false;
    this.t += dt;
    if (this.phase === 'wait') {
      if (this.t > ARRIVAL.waitS) { this.phase = 'off'; return false; }
      if (!free || this.cine.k > 0 || this.t < 0.5) return false;
      this.phase = 'on'; this.t = 0; this.x0 = x; this.z0 = z; this.k = 0; this.place(0);
      return true;
    }
    if (!free || Math.hypot(x - this.x0, z - this.z0) > ARRIVAL.stepM) this.skip();
    const A = ARRIVAL; const end = A.riseS + A.lookS;
    if (this.phase === 'on') { this.k = this.t < A.riseS ? smooth(this.t / A.riseS) : this.t < end ? 1 : 1 - smooth(Math.min(1, (this.t - end) / A.downS)); if (this.t >= end + A.downS) this.k = 0; }
    else this.k = Math.max(0, this.k - dt / A.awayS);
    if (this.k <= 0 && this.t > 0.1) { this.drop(); this.phase = 'off'; return false; }
    this.place(this.k);
    return false;
  }

  private place(k: number): void {
    const A = ARRIVAL; const c = this.cine; const y = this.height(this.x0, this.z0); const side = Math.sin(this.t * 0.24) * A.driftM;
    // north, over the lake to the hills
    c.pos.set(this.x0 + side, y + A.upM, this.z0 + A.backM); c.look.set(this.x0 + side * 0.4, y + 12, this.z0 - A.outM); c.focus.copy(c.look);
    c.fov = A.fov; c.roll = 0; c.free = true; c.k = k;
  }
  private drop(): void { this.cine.k = 0; this.cine.free = false; this.k = 0; }
}

const KEY = 'ewa.utopia.arrival';
/** True once per player on this machine; without storage never. */
export function firstArrival(player: string): boolean {
  try {
    const had = (localStorage.getItem(KEY) ?? '').split(' ').filter((s) => s !== '');
    if (had.includes(player)) return false;
    localStorage.setItem(KEY, [...had.slice(-9), player].join(' '));
    return true;
  } catch { return false; }
}
