/**
 * The base of every group of wild Ewamon (client IMPLEMENTATION-NOTES "Wild lives"): its members, how they walk, turn, keep apart, step out of
 * the trainer's way and run. What a kind does is in `herd.ts`, `flock.ts` and `loners.ts`. Pure and seeded; a step allocates nothing.
 */
import type { SpeciesDef } from '@ewa/core';
import type { WildlifeKind } from '@ewa/content';
import type { Habitat } from './habitat';
import { BOND_K, waryM } from './wary';
import type { Bond } from './wary';

export type WildPose = 'lunge' | 'windup' | 'recoil' | 'celebrate';
/** `run`: all of them off at once; `stir`: they shift a little; `whistle`: the lookout has seen somebody start the climb */
export type WildSound = 'warn' | 'rustle' | 'wings' | 'splash' | 'pounce' | 'run' | 'stir' | 'whistle';

/** What a group knows of the world this frame: one object, written over. */
export interface WildWorld {
  /** the trainer: place, pace (m/s), creeping, and the way they last went (unit) */
  px: number; pz: number; pace: number; sneaking: boolean; dx: number; dz: number;
  /** the way they look (the lens, unit) */
  lookX: number; lookZ: number;
  /** the Ewamon behind them (NaN: none walks) */
  fx: number; fz: number;
  /** 0..24, and the sky */
  hour: number; weather: string;
  /** how high over the ground the trainer flies (m; 0 on foot) */
  alt?: number;
  passable(x: number, z: number): boolean;
  onWater(x: number, z: number): boolean;
  sound(s: WildSound, x: number, z: number, species: string): void;
}

export interface Member {
  x: number; z: number; yaw: number;
  /** over the ground (m) */
  lift: number; flying: boolean;
  /** as `CreatureBillboard.setRest` */
  nod: number; crouch: number; nodTo: number; crouchTo: number;
  /** where it goes, how fast (m/s; 0 = it stands) */
  tx: number; tz: number; mps: number;
  /** the pace it will go at once `wait` is over (0: it is not waiting to go) */
  later: number;
  /** its own clock: until it does the next thing (s) */
  wait: number;
  /** a pose to play once, taken by who draws it */
  pose: WildPose | null; poseMs: number;
  /** a clip of its own rig to play once, taken by who draws it */
  clip: string | null;
  /** its size next to its species (a young one) */
  size: number;
  /** seconds without getting nearer to its goal, and the nearest it has been (m) */
  stuck: number; best: number;
  hop: number;
  /** another species than the group's (a parent that has grown), and its own light (0..1) */
  species: string | null; lit: number;
}

/** Seen from the road a creature under this (m) is a speck: the wild ones of a small species are the big ones of it. */
export const SEEN_M: Readonly<Record<WildlifeKind, number>> = Object.freeze({ herd: 0.5, flock: 0.44, pair: 0.46, shy: 0.55, curious: 0.5, hunter: 0.6 });

export const MOVE = Object.freeze({ turn: 5.5, walk: 0.95, trot: 2.4, run: 5.8, hopS: 0.42, hopM: 0.32 });

export abstract class WildGroup {
  /** gone for good: who draws it lets it go */
  over = false;
  readonly m: Member[] = [];
  /** the group's middle, and how far the nearest of it is from the trainer (m) */
  cx: number; cz: number; near = Infinity;
  /** patience: a trainer who stands or creeps near them without a sudden step gets closer (0..1) */
  trust = 0;
  bond: Bond = 'none';
  /** how they are, for tests and the dev handle */
  abstract readonly mood: string;
  protected t = 0;
  private seed: number;

  constructor(readonly kind: WildlifeKind, readonly species: string, protected readonly sp: SpeciesDef, count: number, protected hx: number, protected hz: number, seed: number, protected readonly land: Habitat) {
    this.seed = seed >>> 0 || 1;
    this.cx = hx; this.cz = hz;
    for (let i = 0; i < count; i++) {
      const a = i * 2.4 + this.rnd(); const d = 0.4 + Math.sqrt(i) * this.gap;
      this.m.push({ x: hx + Math.sin(a) * d, z: hz + Math.cos(a) * d, yaw: this.rnd() * Math.PI * 2, lift: 0, flying: false, nod: 0, crouch: 0, nodTo: 0, crouchTo: 0, tx: hx, tz: hz, mps: 0, later: 0, wait: this.rnd() * 4, pose: null, poseMs: 0, clip: null, size: this.grown, stuck: 0, best: Infinity, hop: 0, species: null, lit: 0 });
    }
  }

  /** How much bigger than its species it is drawn (1 for all but the small). */
  protected get grown(): number { return Math.max(1, SEEN_M[this.kind] / this.sp.heightM); }
  /** What it keeps from its mates (m). */
  protected get gap(): number { return Math.max(0.75, this.sp.heightM * 1.35); }
  protected rnd(): number { this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0; return this.seed / 4294967296; }
  protected between(a: number, b: number): number { return a + this.rnd() * (b - a); }

  /** How close the trainer may come now (m). */
  protected wary(w: WildWorld, k = 1): number { return waryM(w.pace, w.sneaking) * BOND_K[this.bond] * k * (1 - 0.45 * this.trust); }

  /** One frame. */
  step(dt: number, w: WildWorld): void {
    if (!(dt > 0)) return;
    if (this.t === 0) for (let i = 0; i < this.m.length; i++) this.beside(this.m[i]!, w);
    this.t += dt;
    let sx = 0; let sz = 0; let best = Infinity;
    for (let i = 0; i < this.m.length; i++) { const m = this.m[i]!; sx += m.x; sz += m.z; const d = (m.x - w.px) ** 2 + (m.z - w.pz) ** 2; if (d < best) best = d; }
    this.cx = sx / this.m.length; this.cz = sz / this.m.length; this.near = Math.sqrt(best);
    // patience, and what a sudden step does to it
    const quiet = (w.pace < 0.5 || w.sneaking) && this.near < 16;
    this.trust = Math.min(1, Math.max(0, this.trust + dt * (quiet ? 1 / 16 : w.pace > 5 && this.near < 18 ? -1.5 : -1 / 40)));
    this.think(dt, w);
    const k = 1 - Math.exp(-dt * 6);
    for (let i = 0; i < this.m.length; i++) {
      const m = this.m[i]!;
      m.nod += (m.nodTo - m.nod) * k; m.crouch += (m.crouchTo - m.crouch) * k * 0.6;
      if (m.hop > 0) { m.hop = Math.max(0, m.hop - dt); if (!m.flying) m.lift = Math.sin((1 - m.hop / MOVE.hopS) * Math.PI) * MOVE.hopM * Math.min(1.4, this.sp.heightM * 1.6); if (m.hop === 0 && !m.flying) m.lift = 0; }
      if (m.flying) continue;
      if (m.mps > 0) this.walk(m, dt, w);
      this.apart(i, dt, w);
    }
  }

  protected abstract think(dt: number, w: WildWorld): void;

  /** Put down in a bush, it stands beside it. */
  private beside(m: Member, w: WildWorld): void {
    if (m.flying || (w.passable(m.x, m.z) && !w.onWater(m.x, m.z))) return;
    for (let k = 1; k <= 40; k++) {
      const a = k * 2.39996; const d = 0.35 * Math.sqrt(k) * 1.6; const x = m.x + Math.sin(a) * d; const z = m.z + Math.cos(a) * d;
      if (w.passable(x, z) && !w.onWater(x, z)) { m.x = x; m.z = z; return; }
    }
    m.x = this.hx; m.z = this.hz;
  }

  // ---- a body's own business ----

  protected send(m: Member, x: number, z: number, mps: number): void {
    if (Math.abs(x - m.tx) + Math.abs(z - m.tz) > 0.3 || m.mps === 0) { m.stuck = 0; m.best = Infinity; }
    m.tx = x; m.tz = z; m.mps = mps; m.later = 0; m.nodTo = 0; m.crouchTo = 0;
  }
  /** The same, `s` seconds from now: nobody sets off in step. */
  protected hold(m: Member, s: number): void { m.wait = s; if (s > 0) { m.later = m.mps; m.mps = 0; } }
  /** Counts down to what `hold` put off. */
  protected start(m: Member, dt: number): void { if (m.later <= 0) return; m.wait -= dt; if (m.wait <= 0) { m.mps = m.later; m.later = 0; } }
  protected stop(m: Member): void { m.mps = 0; m.later = 0; }
  protected hop(m: Member): void { if (m.hop <= 0) m.hop = MOVE.hopS; }
  protected play(m: Member, p: WildPose, ms: number): void { m.pose = p; m.poseMs = ms; }

  protected face(m: Member, x: number, z: number, dt: number, rate = 1): void { this.turn(m, Math.atan2(x - m.x, z - m.z), dt, rate); }
  protected turn(m: Member, yaw: number, dt: number, rate = 1): void {
    const off = wrap(yaw - m.yaw); const s = MOVE.turn * rate * dt;
    m.yaw = wrap(m.yaw + (Math.abs(off) <= s ? off : Math.sign(off) * s));
  }

  /** Straight toward (x, z), `most` metres at the most (a script's own places: nothing is in the way there). */
  protected glide(m: Member, x: number, z: number, most: number): void {
    const dx = x - m.x; const dz = z - m.z; const d = Math.hypot(dx, dz); const k = d <= most ? 1 : most / d;
    m.x += dx * k; m.z += dz * k;
  }

  /** Toward its goal; round what stands in the way, or it lets it be. */
  private walk(m: Member, dt: number, w: WildWorld): void {
    const dx = m.tx - m.x; const dz = m.tz - m.z; const d = Math.hypot(dx, dz);
    if (d < 0.12) { m.mps = 0; return; }
    if (d < m.best - 0.02) { m.best = d; m.stuck = 0; } else if ((m.stuck += dt) > 1.3) { m.mps = 0; return; }
    const s = Math.min(d, m.mps * dt); const to = Math.atan2(dx, dz);
    for (let k = 0; k < 7; k++) {
      const a = to + (k % 2 === 0 ? 1 : -1) * Math.ceil(k / 2) * 0.5;
      const nx = m.x + Math.sin(a) * s; const nz = m.z + Math.cos(a) * s; const x = nx + 0.25 * Math.sin(a); const z = nz + 0.25 * Math.cos(a);
      if (!w.passable(x, z) || w.onWater(x, z) || !w.passable(nx, nz) || w.onWater(nx, nz)) continue;
      m.x = nx; m.z = nz;
      this.turn(m, a, dt, m.mps > 3 ? 2.2 : 1);
      return;
    }
    m.mps = 0;
  }

  /** Mates keep a body's width, and nobody stands in the trainer's way. */
  private apart(i: number, dt: number, w: WildWorld): void {
    const m = this.m[i]!; let ox = 0; let oz = 0;
    const g = this.gap * 0.72 * m.size;
    for (let j = 0; j < this.m.length; j++) {
      if (j === i) continue;
      const o = this.m[j]!; const dx = m.x - o.x; const dz = m.z - o.z; const d2 = dx * dx + dz * dz;
      if (o.flying || d2 >= g * g || d2 < 1e-8) continue;
      const d = Math.sqrt(d2); ox += (dx / d) * (g - d); oz += (dz / d) * (g - d);
    }
    const px = m.x - w.px; const pz = m.z - w.pz; const pd = Math.hypot(px, pz); const room = 0.7 + 0.45 * this.sp.heightM;
    if (pd < room && pd > 1e-4) { ox += (px / pd) * (room - pd) * 3; oz += (pz / pd) * (room - pd) * 3; }
    if (ox === 0 && oz === 0) return;
    const l = Math.hypot(ox, oz); const s = Math.min(l, 2.2 * dt) / l; const x = m.x + ox * s; const z = m.z + oz * s;
    if (w.passable(x, z) && !w.onWater(x, z)) { m.x = x; m.z = z; }
  }

  /** Somewhere to run to, away from (fx, fz), into `m`'s goal; false when it is cornered. */
  protected bolt(m: Member, fx: number, fz: number, dist: number, spread: number, mps: number, w: WildWorld): boolean {
    const from = Math.atan2(m.x - fx, m.z - fz) + spread;
    for (let k = 0; k < 9; k++) {
      const a = from + (k % 2 === 0 ? 1 : -1) * Math.ceil(k / 2) * 0.42; const l = k > 5 ? dist * 0.6 : dist;
      const x = m.x + Math.sin(a) * l; const z = m.z + Math.cos(a) * l;
      if (!w.passable(x, z) || w.onWater(x, z) || !w.passable(m.x + Math.sin(a) * 1.4, m.z + Math.cos(a) * 1.4) || !w.passable((m.x + x) / 2, (m.z + z) / 2)) continue;
      this.send(m, x, z, mps);
      return true;
    }
    return false;
  }
}

export function wrap(a: number): number {
  let x = a % (Math.PI * 2);
  if (x > Math.PI) x -= Math.PI * 2; else if (x <= -Math.PI) x += Math.PI * 2;
  return x;
}

const NIGHT: ReadonlySet<string> = new Set(['Ghost', 'Dark']);
/** Whether it is this kind's time to sleep: night, but for ghosts and dark types and for who comes out only then. */
export function asleepAt(sp: SpeciesDef, hours: string | null, hour: number): boolean {
  return hours !== 'night' && !sp.types.some((t) => NIGHT.has(t)) && (hour >= 20.6 || hour < 6.1);
}
