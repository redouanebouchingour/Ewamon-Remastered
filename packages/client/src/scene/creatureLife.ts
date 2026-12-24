/**
 * What an Ewamon standing about does all day (client IMPLEMENTATION-NOTES "Towns that live"): ambles a few metres round its place, puts its
 * head down to graze, sleeps at night, looks up at a trainer who passes; a small one scampers off from somebody who runs at it and comes back
 * when it is quiet. One that belongs to a person keeps at their side; one in a hall only looks up.
 *
 * Pure and seeded; a step allocates nothing. `AmbientCreatureViews` lays the numbers on the billboard.
 */
export const LIFE = Object.freeze({
  /** how far from its place it goes (m): in the open, beside its person */
  rangeM: 3.6, petRangeM: 1.3,
  walkMps: 0.85, runMps: 4.6, backMps: 1.5,
  turn: 4.5,
  /** it looks up at a trainer within this (m), and lets it be after (s) */
  seeM: 5.5, seeS: [2.2, 5] as const, seeRestS: [9, 20] as const,
  /** small ones (m tall at most) run from a trainer at this pace (m/s) within this (m), this far, and stay away this long */
  shyH: 0.72, shyMps: 3.2, shyM: 5, runM: 7.5, awayS: [6, 13] as const, calmM: 6.5,
  idleS: [2.5, 9] as const, grazeS: [4, 11] as const,
  /** asleep between these hours */
  night: [20.6, 6.1] as const,
});

export type LifeState = 'idle' | 'walk' | 'graze' | 'look' | 'sleep' | 'run' | 'hide' | 'back';

export interface LifeEnv { px: number; pz: number; pace: number; hour: number; still: boolean; passable(x: number, z: number): boolean }

export class CreatureLife {
  state: LifeState = 'idle';
  x: number; z: number;
  /** null until it first moves: then it stands as it was placed */
  yaw: number | null;
  /** how far its body tips to the grass (rad), and how far it is let down on its legs, asleep (share of its height): `setRest` */
  nod = 0;
  crouch = 0;
  private breath = 0;
  private t = 0; private dur = 2;
  private tx: number; private tz: number;
  private seeIn = 0;
  private stuck = 0;
  private seed: number;

  constructor(private readonly hx: number, private readonly hz: number, private readonly facing: number | null, private readonly o: { readonly heightM: number; readonly pet: boolean; readonly indoors: boolean; readonly sleeps: boolean; readonly seed: number }) {
    this.x = this.tx = hx; this.z = this.tz = hz; this.yaw = facing; this.seed = o.seed >>> 0;
    this.dur = 1 + this.rnd() * 6;
  }

  private rnd(): number { this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0; return this.seed / 4294967296; }
  private between(r: readonly [number, number]): number { return r[0] + this.rnd() * (r[1] - r[0]); }
  private to(s: LifeState, dur: number): void { this.state = s; this.t = 0; this.dur = dur; this.stuck = 0; }

  /** Returns true on the step it takes fright. */
  step(dt: number, e: LifeEnv): boolean {
    if (!(dt > 0) || e.still) return false;
    this.t += dt; this.seeIn -= dt;
    const dp = Math.hypot(e.px - this.x, e.pz - this.z);
    const night = this.o.sleeps && (e.hour >= LIFE.night[0] || e.hour < LIFE.night[1]);
    let nod = 0; let crouch = 0; let fright = false;
    const free = this.state === 'idle' || this.state === 'graze' || this.state === 'walk' || this.state === 'look' || this.state === 'back';
    if (free && !this.o.pet && !this.o.indoors && this.o.heightM <= LIFE.shyH && dp < LIFE.shyM && e.pace > LIFE.shyMps && this.away(e, dp)) { this.to('run', 3); fright = true; }
    else if (free && this.state !== 'look' && this.seeIn <= 0 && dp < LIFE.seeM) { this.to('look', this.between(LIFE.seeS)); this.seeIn = this.between(LIFE.seeRestS); }
    switch (this.state) {
      case 'sleep': this.breath = (this.breath + dt) % 60; crouch = 0.26 + 0.018 * Math.sin(this.breath * 1.5); nod = 0.05; if (!night) this.to('idle', 2 + this.rnd() * 12); else if (this.o.heightM <= LIFE.shyH && !this.o.pet && dp < 2 && e.pace > LIFE.shyMps && this.away(e, dp)) { this.to('run', 3); fright = true; } break;
      case 'look': this.face(e.px - this.x, e.pz - this.z, dt); if (this.t > this.dur || dp > LIFE.seeM * 1.6) this.to('idle', this.between(LIFE.idleS)); break;
      // head down, up for a moment, down again
      case 'graze': nod = Math.sin(this.t * 1.9) > -0.55 ? 0.24 + 0.03 * Math.sin(this.t * 9) : 0.02; if (this.t > this.dur) this.next(night); break;
      case 'walk': if (this.go(LIFE.walkMps, dt, e) || this.stuck > 0.6) this.next(night); break;
      case 'run': if (this.go(LIFE.runMps, dt, e) || this.stuck > 0.2 || this.t > this.dur) this.to('hide', this.between(LIFE.awayS)); break;
      case 'hide': this.face(e.px - this.x, e.pz - this.z, dt); if (dp < 3 && e.pace > 1 && this.away(e, dp)) this.to('run', 3); else if (this.t > this.dur && Math.hypot(e.px - this.hx, e.pz - this.hz) > LIFE.calmM) { this.tx = this.hx; this.tz = this.hz; this.to('back', 30); } break;
      case 'back': if (this.go(LIFE.backMps, dt, e) || this.t > this.dur || this.stuck > 1.5) this.next(night); break;
      default: if (this.t > this.dur) this.next(night);
    }
    const k = 1 - Math.exp(-dt * 4);
    this.nod += (nod - this.nod) * k; this.crouch += (crouch - this.crouch) * (this.state === 'run' ? 1 : k * 0.6);
    return fright;
  }

  private next(night: boolean): void {
    if (night) {
      // home to bed first
      if (Math.hypot(this.x - this.hx, this.z - this.hz) > 0.5 && this.state !== 'back') { this.tx = this.hx; this.tz = this.hz; this.to('back', 12); return; }
      this.to('sleep', 0); return;
    }
    const r = this.rnd();
    if (this.o.indoors) { if (this.facing !== null && this.state === 'look') this.yaw = this.facing; this.to('idle', this.between(LIFE.idleS)); return; }
    if (r < 0.5) {
      const range = this.o.pet ? LIFE.petRangeM : LIFE.rangeM; const a = this.rnd() * Math.PI * 2; const d = range * Math.sqrt(this.rnd());
      this.tx = this.hx + Math.sin(a) * d; this.tz = this.hz + Math.cos(a) * d;
      if (Math.hypot(this.tx - this.x, this.tz - this.z) > 0.5) { this.to('walk', 0); return; }
    }
    if (r < 0.8) this.to('graze', this.between(LIFE.grazeS)); else this.to('idle', this.between(LIFE.idleS));
  }

  /** Somewhere to run to: away from them, or a little to the side. */
  private away(e: LifeEnv, dp: number): boolean {
    const from = Math.atan2(this.x - e.px, this.z - e.pz);
    for (let k = 0; k < 7; k++) {
      const a = from + (k % 2 === 0 ? 1 : -1) * Math.ceil(k / 2) * 0.45; const x = this.x + Math.sin(a) * LIFE.runM; const z = this.z + Math.cos(a) * LIFE.runM;
      if (Math.hypot(x - this.hx, z - this.hz) > LIFE.runM * 1.8 || Math.hypot(x - e.px, z - e.pz) < dp + 1.5) continue;
      if (!e.passable(x, z) || !e.passable((x + this.x) / 2, (z + this.z) / 2) || !e.passable(this.x + Math.sin(a) * 1.2, this.z + Math.cos(a) * 1.2)) continue;
      this.tx = x; this.tz = z;
      return true;
    }
    return false;
  }

  private go(mps: number, dt: number, e: LifeEnv): boolean {
    const dx = this.tx - this.x; const dz = this.tz - this.z; const d = Math.hypot(dx, dz);
    if (d < 0.12) return true;
    this.face(dx, dz, dt * (mps > 2 ? 3 : 1));
    const s = Math.min(d, mps * dt); const x = this.x + (dx / d) * s; const z = this.z + (dz / d) * s;
    if (!e.passable(x, z) || (mps < 2 && Math.hypot(e.px - x, e.pz - z) < 0.9)) { this.stuck += dt; return false; }
    this.x = x; this.z = z;
    return false;
  }
  private face(dx: number, dz: number, dt: number): void {
    const to = Math.atan2(dx, dz);
    if (this.yaw === null) { this.yaw = to; return; }
    const off = Math.atan2(Math.sin(to - this.yaw), Math.cos(to - this.yaw)); const s = LIFE.turn * dt;
    this.yaw += Math.abs(off) <= s ? off : Math.sign(off) * s;
  }
}
