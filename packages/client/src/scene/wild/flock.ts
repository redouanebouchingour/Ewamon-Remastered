/**
 * A flock on the ground (client IMPLEMENTATION-NOTES "Wild lives"): it pecks and hops, makes room for somebody who walks, and goes up all at
 * once, the nearest first, before somebody who runs; over the heads and down again further on. Now and then it moves of its own accord.
 */
import type { SpeciesDef } from '@ewa/core';
import type { Habitat, Meadow } from './habitat';
import { MOVE, WildGroup, asleepAt } from './group';
import type { Member, WildWorld } from './group';

export const FLOCK = Object.freeze({
  mps: 8.5, peakM: [4.2, 7] as const, legM: [22, 52] as const, restS: [55, 110] as const,
  /** a walker comes this much closer than to a herd before they go */
  tame: 0.55,
});

interface Leg { fx: number; fz: number; tx: number; tz: number; len: number; peak: number; side: number; at: number; delay: number }

export class Flock extends WildGroup {
  mood: 'peck' | 'up' | 'sleep' = 'peck';
  private readonly legs: Leg[];
  private restIn: number;
  private readonly spots: readonly Meadow[];
  private at: Meadow | null = null;

  constructor(species: string, sp: SpeciesDef, count: number, hx: number, hz: number, seed: number, land: Habitat, private readonly hours: string | null) {
    super('flock', species, sp, count, hx, hz, seed, land);
    this.legs = this.m.map(() => ({ fx: 0, fz: 0, tx: 0, tz: 0, len: 1, peak: 5, side: 0, at: 0, delay: 0 }));
    this.restIn = this.between(FLOCK.restS[0], FLOCK.restS[1]);
    this.spots = land.meadows;
    for (const m of this.m) m.size = this.grown * this.between(0.98, 1.22);
  }

  protected override get gap(): number { return Math.max(0.6, this.sp.heightM * 1.7); }

  protected think(dt: number, w: WildWorld): void {
    if (this.mood === 'up') { this.fly(dt, w); return; }
    const night = asleepAt(this.sp, this.hours, w.hour);
    if (night !== (this.mood === 'sleep')) this.mood = night ? 'sleep' : 'peck';
    this.restIn -= dt;
    const tame = w.pace < 4.9 ? FLOCK.tame : 1;
    if (this.near < this.wary(w, tame)) { if (this.rise(w)) return; } else if (!night && this.restIn <= 0 && this.near > 12) { this.restIn = this.between(FLOCK.restS[0], FLOCK.restS[1]); if (this.rise(w)) return; }
    for (let i = 0; i < this.m.length; i++) {
      const m = this.m[i]!;
      if (night) { m.crouchTo = 0.24 + 0.012 * Math.sin(this.t * 1.6 + i); m.nodTo = 0.08; if (Math.hypot(m.x - this.hx, m.z - this.hz) > this.gap * 2 && m.mps === 0) this.send(m, this.hx + Math.sin(i * 2.4) * this.gap, this.hz + Math.cos(i * 2.4) * this.gap, MOVE.walk); continue; }
      if (m.mps > 0) continue;
      m.wait -= dt; m.crouchTo = 0;
      // quick jabs, then a look round
      const s = (this.t * 0.8 + i * 0.37) % 1;
      m.nodTo = s < 0.62 ? 0.12 + 0.3 * Math.max(0, Math.sin(this.t * 13 + i * 2)) : -0.05;
      if (s >= 0.62) this.turn(m, m.yaw + Math.sin(this.t * 2.2 + i) * 0.5, dt, 0.5);
      if (m.wait <= 0) {
        m.wait = this.between(0.8, 3.4);
        const a = this.rnd() * Math.PI * 2; const d = this.between(0.3, 1); let x = m.x + Math.sin(a) * d; let z = m.z + Math.cos(a) * d;
        if (Math.hypot(x - this.hx, z - this.hz) > 1.4 + this.gap * 1.7) { const back = Math.atan2(this.hx - m.x, this.hz - m.z); x = m.x + Math.sin(back) * d; z = m.z + Math.cos(back) * d; }
        this.send(m, x, z, 1.7); this.hop(m);
      }
    }
  }

  /** Everybody up; false when there is nowhere to come down. */
  rise(w: WildWorld): boolean {
    const to = this.next(w); if (to === null) return false;
    this.at = to; this.hx = to.x; this.hz = to.z; this.mood = 'up'; this.trust = 0;
    this.restIn = this.between(FLOCK.restS[0], FLOCK.restS[1]);
    const lean = this.between(-0.25, 0.25);
    for (let i = 0; i < this.m.length; i++) {
      const m = this.m[i]!; const l = this.legs[i]!; const a = i * 2.39996; const d = this.gap * Math.sqrt(i) * 0.9;
      l.fx = m.x; l.fz = m.z; l.tx = to.x + Math.sin(a) * d; l.tz = to.z + Math.cos(a) * d; l.len = Math.max(6, Math.hypot(l.tx - l.fx, l.tz - l.fz));
      l.peak = this.between(FLOCK.peakM[0], FLOCK.peakM[1]) + l.len * 0.03; l.side = (lean + (this.rnd() - 0.5) * 0.22) * l.len; l.at = 0;
      l.delay = Math.min(0.75, Math.hypot(m.x - w.px, m.z - w.pz) * 0.045) + this.rnd() * 0.18;
      this.stop(m); m.nodTo = 0; m.crouchTo = 0; m.hop = 0;
    }
    w.sound('wings', this.cx, this.cz, this.species);
    return true;
  }

  private next(w: WildWorld): Meadow | null {
    let best: Meadow | null = null; let bs = Infinity;
    const px = this.cx - w.px; const pz = this.cz - w.pz; const pl = Math.hypot(px, pz) || 1;
    for (const s of this.spots) {
      if (s === this.at) continue;
      const dx = s.x - this.cx; const dz = s.z - this.cz; const d = Math.hypot(dx, dz);
      if (d < FLOCK.legM[0] || d > FLOCK.legM[1] || Math.hypot(s.x - w.px, s.z - w.pz) < 20) continue;
      // away from the trainer rather than over them, near rather than far
      const score = d * 0.5 - ((dx * px + dz * pz) / (d * pl)) * 16 + this.rnd() * 8;
      if (score < bs) { bs = score; best = s; }
    }
    return best;
  }

  private fly(dt: number, w: WildWorld): void {
    let up = false;
    for (let i = 0; i < this.m.length; i++) {
      const m = this.m[i]!; const l = this.legs[i]!;
      if (l.delay > 0) { l.delay -= dt; this.face(m, l.tx, l.tz, dt, 2); up = true; continue; }
      if (l.at >= 1) continue;
      up = true; m.flying = true;
      const slow = l.at < 0.12 ? 0.45 + l.at * 4.6 : l.at > 0.85 ? 0.45 + (1 - l.at) * 3.7 : 1;
      l.at = Math.min(1, l.at + (dt * FLOCK.mps * slow) / l.len);
      const u = l.at; const arc = Math.sin(u * Math.PI); const nx = (l.tz - l.fz) / l.len; const nz = -(l.tx - l.fx) / l.len;
      const x = l.fx + (l.tx - l.fx) * u + nx * l.side * arc; const z = l.fz + (l.tz - l.fz) * u + nz * l.side * arc;
      if (Math.hypot(x - m.x, z - m.z) > 1e-4) this.turn(m, Math.atan2(x - m.x, z - m.z), dt, 1.4);
      m.x = x; m.z = z;
      const lift = l.peak * Math.pow(arc, 0.62) + Math.sin(this.t * 3 + i) * 0.2 * arc; m.nodTo = Math.max(-0.35, Math.min(0.3, (m.lift - lift) * 2.2)); m.lift = Math.max(0, lift);
      if (u >= 1) { m.lift = 0; m.flying = false; m.nodTo = 0; m.wait = this.between(0.3, 2); this.hop(m); this.ground(m, w); }
    }
    if (!up) this.mood = 'peck';
  }
  /** Come down where nobody can stand, it hops to the middle. */
  private ground(m: Member, w: WildWorld): void { if (!w.passable(m.x, m.z) || w.onWater(m.x, m.z)) { m.x = this.hx; m.z = this.hz; } }
}
