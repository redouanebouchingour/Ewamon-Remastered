/**
 * What the townsfolk do (client IMPLEMENTATION-NOTES "Towns that live"): each of them has an errand of their own, walks there over the
 * zone's walking graph (`paths.ts`), stands, sits, sweeps, chats with somebody they meet, goes in at a door at dusk and comes out in the morning.
 *
 * They are polite: they step aside for the player, wait for each other, keep out of a battle ring, wave at somebody who comes close, and
 * stand still when spoken to. They never push: the player walks through where they stood.
 *
 * Pure and seeded, no renderer: `TownsfolkViews` draws what is in `Folk`. A step allocates nothing.
 */
import { isOut } from '@ewa/content';
import type { Townsperson } from '@ewa/content';
import { FOLK_PATHS, nearestNode, route } from './paths';
import type { FolkMap, Passable } from './paths';

export const FOLK = Object.freeze({
  /** a body's turn (rad/s), how near counts as there (m): on the way, at the end */
  turn: 3.4, viaM: 0.5, endM: 0.16,
  /** they keep this far from one another and from the player (m), looking this far ahead */
  roomM: 0.95, aheadM: 2.1,
  /** standing in somebody's way within this (m) they step aside at this pace (m/s) */
  asideM: 0.8, asideMps: 1.05,
  /** a wave for somebody who comes this close (m), and the rest after it (s) */
  waveM: 4.4, waveS: 1.7, waveRestS: 55,
  /** the head follows the player within this (m) */
  lookM: 3.6,
  /** two people talk (s), and rest from it after (s) */
  chatS: [13, 30] as const, chatRestS: [25, 70] as const, chatM: 1.42,
  standS: [3, 9] as const, sitS: [24, 70] as const, sweepS: [9, 18] as const,
  /** stuck this long they turn round and go elsewhere (s) */
  stuckS: 2.4,
  /** a battle ring is this wide to them (m) */
  ringM: 9.5,
  /** the bench clip: down by, up from, over by (s) */
  bench: [1.4, 6.6, 8] as const,
});

export type FolkState = 'in' | 'out' | 'walk' | 'stand' | 'sweep' | 'down' | 'sit' | 'up' | 'chat' | 'meet' | 'enter';
/** What is drawn on top of standing and walking: an acting clip (`people/acting.json`) or their own wave. */
export type FolkClip = 'talk_a' | 'talk_b' | 'bench' | 'sweep' | 'wave' | 'look_up' | null;

export interface Folk {
  readonly who: Townsperson;
  readonly i: number;
  state: FolkState;
  x: number; z: number; yaw: number;
  /** pace now (m/s) */
  speed: number;
  /** time in the state and how long it lasts (s) */
  t: number; dur: number;
  readonly path: Int16Array; pathN: number; pathI: number;
  /** the node they stand at or last passed */
  node: number;
  /** what they do when they get there: a state, and the seat / spot / door of it */
  goal: 'stand' | 'sweep' | 'sit' | 'meet' | 'enter'; goalAt: number;
  clip: FolkClip; clipT: number; clipLoop: boolean;
  /** who they talk with (index), whose turn it is */
  mate: number; speaks: boolean;
  /** what the head turns to: the player, the mate */
  look: 0 | 1 | 2;
  glad: boolean;
  waveIn: number; chatIn: number; stuck: number;
  /** spoken to by the player: they stand and face them */
  held: boolean;
  /** which side they pass somebody on (kept while they do) */
  side: number;
  lineN: number;
  /** there is room for them (`setLimit`); without it they go home */
  room: boolean;
}

export interface FolkWorld {
  readonly map: FolkMap;
  readonly passable: Passable;
  /** hour of the day, 0..24 */
  hour: number;
  px: number; pz: number;
  /** the player's pace (m/s) */
  pace: number;
  /** battle rings to keep out of (x, z pairs) */
  readonly rings: number[];
  /** everything stands as it is (photo mode) */
  still: boolean;
  /** (x, z) cannot be seen now: somebody without a door may come or go there */
  unseen(x: number, z: number): boolean;
}

/** A small seeded generator (mulberry32): the same town wakes the same way every time. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const wrap = (a: number): number => { let x = a % (Math.PI * 2); if (x > Math.PI) x -= Math.PI * 2; else if (x <= -Math.PI) x += Math.PI * 2; return x; };

export class FolkSim {
  readonly folk: Folk[] = [];
  private readonly rnd: () => number;
  private readonly taken: Int16Array;
  private meetIn = 6;
  private rankIn = 1;

  constructor(readonly w: FolkWorld, seed: number) {
    this.rnd = seeded(seed);
    this.taken = new Int16Array(w.map.seats.length).fill(-1);
  }

  /** Somebody of the town: at this hour out somewhere in it, or behind their door. */
  add(who: Townsperson): Folk {
    const f: Folk = {
      who, i: this.folk.length, state: 'in', x: 0, z: 0, yaw: 0, speed: 0, t: 0, dur: 0, path: new Int16Array(FOLK_PATHS.maxRoute), pathN: 0, pathI: 0, node: 0,
      goal: 'stand', goalAt: 0, clip: null, clipT: 0, clipLoop: false, mate: -1, speaks: false, look: 0, glad: false, waveIn: 4 + this.rnd() * 6, chatIn: this.rnd() * 14, stuck: 0, held: false, side: 0, lineN: 0, room: true,
    };
    this.folk.push(f);
    this.rank();
    if (this.awake(f)) this.place(f); else this.goneIn(f);
    return f;
  }

  /** At most `n` out at a time (a weak machine, a full town): the first of those who would be out now. */
  setLimit(n: number): void { this.limit = Math.max(0, Math.floor(n)); this.rank(); }
  private limit = 99;
  private rank(): void { let n = 0; for (let i = 0; i < this.folk.length; i++) { const f = this.folk[i]!; f.room = isOut(f.who.hours, this.w.hour) && n < this.limit; if (f.room) n++; } }
  /** Whether they belong out of doors now. */
  private awake(f: Folk): boolean { return f.room; }

  /** The player speaks to them: they stop and turn; `off` lets them go on. */
  hold(f: Folk, on: boolean): void {
    f.held = on;
    if (on) { this.endChat(f); f.waveIn = FOLK.waveRestS; if (f.clip === 'wave') f.clip = null; } else if (f.state === 'stand') f.dur = f.t + 1.2;
  }

  step(dt: number): void {
    const w = this.w;
    if (!(dt > 0)) return;
    for (let i = 0; i < this.folk.length; i++) {
      const f = this.folk[i]!;
      f.speed = 0; f.look = 0;
      if (f.clip !== null) f.clipT += dt;
      if (f.clip === 'look_up' && f.clipT > 3.4) f.clip = null;
      if (w.still) { if (f.clip === 'wave') f.clip = null; continue; }
      f.t += dt; f.waveIn -= dt; f.chatIn -= dt;
      this.act(f, dt);
    }
    if (w.still) return;
    this.rankIn -= dt;
    if (this.rankIn <= 0) { this.rankIn = 1; this.rank(); }
    this.meetIn -= dt;
    if (this.meetIn <= 0) { this.meetIn = 3 + this.rnd() * 4; this.arrange(); }
  }

  /** How many are out of doors. */
  get out(): number { let n = 0; for (const f of this.folk) if (f.state !== 'in') n++; return n; }

  // ---- one person ----

  private act(f: Folk, dt: number): void {
    const w = this.w; const m = w.map;
    const dp = Math.hypot(w.px - f.x, w.pz - f.z);
    if (f.held && f.state !== 'in' && f.state !== 'enter' && f.state !== 'out') {
      f.look = 1; f.glad = true;
      if (f.state === 'walk' || f.state === 'stand' || f.state === 'meet' || f.state === 'chat') { if (f.state !== 'stand') this.stand(f, 3); this.face(f, w.px, w.pz, dt); }
      return;
    }
    f.glad = false;
    switch (f.state) {
      case 'in': {
        if (f.t < f.dur || !this.awake(f)) return;
        const d = this.doorOf(f);
        if (d === null) { this.place(f, true); return; }
        // not into the arms of somebody who stands at the door
        if (Math.hypot(d.x - w.px, d.z - w.pz) < 2 || this.inRing(d.x, d.z)) { f.dur = f.t + 4; return; }
        f.x = d.ix; f.z = d.iz; f.yaw = d.yaw; f.node = d.node; this.to(f, 'out');
        return;
      }
      case 'out': {
        const d = this.doorOf(f);
        if (d === null || this.go(f, m.x[d.node]!, m.z[d.node]!, FOLK.endM * 2, dt, true)) this.choose(f);
        return;
      }
      case 'enter': {
        const d = this.doorOf(f);
        if (d === null || this.go(f, d.ix, d.iz, 0.12, dt, true)) this.goneIn(f);
        return;
      }
      case 'walk': {
        if (this.greet(f, dp, dt)) return;
        if (f.pathI >= f.pathN) { this.arrive(f, dt); return; }
        const q = f.path[f.pathI]!; const last = f.pathI === f.pathN - 1;
        if (this.go(f, m.x[q]!, m.z[q]!, last ? FOLK.endM : FOLK.viaM, dt, false)) { f.node = q; f.pathI++; }
        else if (f.stuck > FOLK.stuckS) this.turnBack(f);
        if (dp < FOLK.lookM) f.look = 1;
        return;
      }
      case 'stand': {
        if (this.greet(f, dp, dt)) return;
        this.aside(f, dp, dt);
        if (dp < FOLK.lookM) { f.look = 1; if (Math.abs(wrap(Math.atan2(w.px - f.x, w.pz - f.z) - f.yaw)) > 1.2) this.face(f, w.px, w.pz, dt * 0.5); } else if (f.goalAt >= 0 && f.goal === 'stand') this.turn(f, m.looks[f.goalAt]?.yaw ?? f.yaw, dt);
        if (f.t >= f.dur) this.choose(f);
        return;
      }
      case 'sweep': {
        const s = m.sweeps[f.goalAt];
        // a slow shuffle along what is being swept
        if (s !== undefined) this.turn(f, s.yaw + Math.sin(f.t * 0.35) * 0.7, dt);
        this.aside(f, dp, dt);
        if (dp < 2.2) f.look = 1;
        if (f.t >= f.dur) { f.clip = null; this.choose(f); }
        return;
      }
      case 'down': {
        const s = m.seats[f.goalAt]!;
        // turned round first, then back onto it as the clip goes down
        if (f.clip === null) { this.turn(f, s.yaw, dt * 1.2); if (Math.abs(wrap(s.yaw - f.yaw)) < 0.12) { f.yaw = s.yaw; this.play(f, 'bench', true); } return; }
        this.slide(f, s.x, s.z, dt);
        if (f.clipT >= FOLK.bench[0]) { this.to(f, 'sit', this.between(FOLK.sitS)); }
        return;
      }
      case 'sit': {
        if (dp < FOLK.lookM + 1) f.look = 1;
        else if (this.beside(f) >= 0) { f.look = 2; f.mate = this.beside(f); }
        if (f.t >= f.dur || !this.awake(f) || this.inRing(f.x, f.z)) { f.clip = 'bench'; f.clipT = FOLK.bench[1]; f.clipLoop = false; f.mate = -1; this.to(f, 'up'); }
        return;
      }
      case 'up': {
        const s = m.seats[f.goalAt]!; if (f.clipT > FOLK.bench[1] + 0.25) this.slide(f, s.fx, s.fz, dt);
        if (f.clipT >= FOLK.bench[2]) { f.clip = null; this.freeSeat(f); f.node = s.node; this.choose(f); }
        return;
      }
      case 'meet': {
        // at the place, waiting for the other
        const o = this.folk[f.mate];
        if (o === undefined || o.mate !== f.i || f.t > 26) { this.endChat(f); this.choose(f); return; }
        this.face(f, o.x, o.z, dt); f.look = 2;
        if (o.state === 'meet' && f.i < o.i) {
          const dur = this.between(FOLK.chatS); this.to(f, 'chat', dur); this.to(o, 'chat', dur); f.speaks = true; o.speaks = false; this.say(f); this.hear(o);
        }
        return;
      }
      case 'chat': {
        const o = this.folk[f.mate];
        if (o === undefined || o.mate !== f.i || o.state !== 'chat') { this.endChat(f); this.choose(f); return; }
        this.face(f, o.x, o.z, dt); f.look = 2; f.glad = !f.speaks;
        // one speaks, the other listens; then the other way round
        if (f.speaks && f.clipT > 5) { f.speaks = false; o.speaks = true; this.hear(f); this.say(o); }
        if (f.i < o.i && (f.t >= f.dur || this.inRing(f.x, f.z))) { this.endChat(f); this.leave(f); this.leave(o); }
        return;
      }
    }
  }

  /** At the end of the way: what they came for. */
  private arrive(f: Folk, dt: number): void {
    const m = this.w.map;
    if (f.goal === 'enter') { this.to(f, 'enter'); return; }
    if (f.goal === 'sweep') { this.to(f, 'sweep', this.between(FOLK.sweepS)); this.play(f, 'sweep', true); return; }
    if (f.goal === 'sit') {
      const s = m.seats[f.goalAt]!;
      if (this.go(f, s.fx, s.fz, FOLK.endM, dt, true)) { f.clip = null; this.to(f, 'down'); } else if (f.stuck > FOLK.stuckS) { this.freeSeat(f); this.choose(f); }
      return;
    }
    if (f.goal === 'meet') {
      const s = f.goalAt >= 0 ? 1 : -1; const o = this.folk[f.mate];
      if (o === undefined || o.mate !== f.i) { this.endChat(f); this.choose(f); return; }
      if (this.go(f, m.x[f.node]! + (s * FOLK.chatM) / 2, m.z[f.node]!, FOLK.endM, dt, true) || f.stuck > FOLK.stuckS) this.to(f, 'meet');
      return;
    }
    this.stand(f, this.between(FOLK.standS));
    // now and then something overhead
    if (f.goalAt >= 0 && this.rnd() < 0.25) this.play(f, 'look_up', false);
  }

  /** What next: home when it is time, else a place that suits them. */
  private choose(f: Folk): void {
    const w = this.w; const m = w.map;
    f.clip = null; f.mate = -1; f.stuck = 0;
    if (!this.awake(f)) {
      const d = this.doorOf(f);
      if (d !== null) { if (this.walk(f, d.node, 'enter', 0)) return; } else if (w.unseen(f.x, f.z)) { this.goneIn(f); return; }
    }
    const h = f.who.habits; const pick = h.length === 0 || this.rnd() < 0.3 ? 'walk' : h[Math.floor(this.rnd() * h.length)]!;
    if (pick === 'sit') {
      const n = m.seats.length; const from = n === 0 ? 0 : this.near(n, 2);
      for (let k = 0; k < n; k++) { const i = (from + k) % n; if (this.taken[i]! < 0 && !this.inRing(m.seats[i]!.x, m.seats[i]!.z)) { if (this.walk(f, m.seats[i]!.node, 'sit', i)) { this.taken[i] = f.i; return; } } }
    }
    if (pick === 'sweep' && m.sweeps.length > 0) { const i = this.near(m.sweeps.length, 1); if (this.walk(f, m.sweeps[i]!.node, 'sweep', i)) return; }
    if (pick === 'look' && m.looks.length > 0) { const i = this.near(m.looks.length, 0); if (this.walk(f, m.looks[i]!.node, 'stand', i)) return; }
    if (pick === 'errand' && m.doors.length > 0) { const i = this.near(m.doors.length, 3); if (this.walk(f, m.doors[i]!.node, 'stand', -1)) return; }
    // a walk of some length, never on the spot
    for (let k = 0; k < 6; k++) {
      const q = this.near(m.n, 4); const d = Math.hypot(m.x[q]! - f.x, m.z[q]! - f.z);
      if (d > 8 && d < 60 && !this.inRing(m.x[q]!, m.z[q]!) && this.walk(f, q, 'stand', -1)) return;
    }
    this.stand(f, 2 + this.rnd() * 3);
  }

  /**
   * One of `n` places (`kind`: a sight, a place to sweep, a seat, a door, a node), drawn three times and the one nearest the player kept: a handful of
   * people have to fill the part of the town that is looked at.
   */
  private near(n: number, kind: 0 | 1 | 2 | 3 | 4): number {
    const m = this.w.map; let best = 0; let d2 = Number.POSITIVE_INFINITY;
    for (let k = 0; k < 3; k++) {
      const i = Math.floor(this.rnd() * n); const node = kind === 4 ? i : kind === 3 ? m.doors[i]!.node : kind === 2 ? m.seats[i]!.node : kind === 1 ? m.sweeps[i]!.node : m.looks[i]!.node;
      const d = (m.x[node]! - this.w.px) ** 2 + (m.z[node]! - this.w.pz) ** 2;
      if (d < d2) { d2 = d; best = i; }
    }
    return best;
  }

  private walk(f: Folk, node: number, goal: Folk['goal'], at: number): boolean {
    const m = this.w.map;
    const n = route(m, f.node, node, f.path);
    if (n < 0) return false;
    for (let k = 0; k < n; k++) if (this.inRing(m.x[f.path[k]!]!, m.z[f.path[k]!]!)) return false;
    f.pathN = n; f.pathI = 0; f.goal = goal; f.goalAt = at; f.stuck = 0;
    // from wherever they stand: the node they left may lie behind them
    if (n > 0 && Math.hypot(f.x - m.x[f.node]!, f.z - m.z[f.node]!) > 1.2) { f.path.copyWithin(1, 0, Math.min(n, f.path.length - 1)); f.path[0] = f.node; f.pathN = Math.min(n + 1, f.path.length); }
    this.to(f, 'walk');
    return true;
  }

  /** The way is blocked: back to the node behind, and somewhere else. */
  private turnBack(f: Folk): void {
    this.endChat(f); this.freeSeat(f);
    f.stuck = 0;
    this.stand(f, 0.6 + this.rnd());
    f.goalAt = -1;
  }

  /**
   * A step toward (tx, tz); true when there. Round whoever is in the way when there is room, else they wait. `plain`: straight there, over
   * a threshold or up to a bench (ground the player cannot walk on).
   */
  private go(f: Folk, tx: number, tz: number, near: number, dt: number, plain: boolean): boolean {
    const w = this.w; let dx = tx - f.x; let dz = tz - f.z; const d = Math.hypot(dx, dz);
    if (d <= near) return true;
    dx /= d; dz /= d;
    let pace = f.who.pace;
    if (!plain) {
      // who is ahead: the player (faster, so watched from farther off), then the others
      this.best = FOLK.aheadM;
      this.see(f, dx, dz, w.px, w.pz, FOLK.aheadM);
      for (let i = 0; i < this.folk.length; i++) { const o = this.folk[i]!; if (o !== f && o.state !== 'in') this.see(f, dx, dz, o.x, o.z, FOLK.aheadM * 0.8); }
      const best = this.best; const ox = this.ox; const oz = this.oz;
      if (best < FOLK.aheadM) {
        const cross = dx * oz - dz * ox;
        if (f.side === 0) f.side = cross > 0.02 ? -1 : cross < -0.02 ? 1 : f.i % 2 === 0 ? 1 : -1;
        const k = Math.min(1.3, ((FOLK.aheadM - best) / FOLK.aheadM) * 1.9);
        // (−dz, dx) is a quarter turn: the side away from them
        const sx = -dz * f.side; const sz = dx * f.side;
        const nx = dx + sx * k; const nz = dz + sz * k; const l = Math.hypot(nx, nz);
        if (w.passable(f.x + (nx / l) * 0.7, f.z + (nz / l) * 0.7)) { dx = nx / l; dz = nz / l; } else { f.side = -f.side; if (best < FOLK.roomM + 0.35) { f.stuck += dt; this.turn(f, Math.atan2(dx, dz), dt); return false; } }
        if (best < FOLK.roomM) { pace *= 0.35; f.stuck += dt * 0.7; }
      } else f.side = 0;
    }
    const want = Math.atan2(dx, dz); const off = Math.abs(wrap(want - f.yaw));
    this.turn(f, want, dt);
    // turned well away they turn on the spot first; the last steps go slower
    pace *= off > 1.3 ? 0 : off > 0.6 ? 0.55 : 1;
    if (near <= FOLK.endM && d < 0.6) pace *= 0.45 + d;
    const s = Math.min(d, pace * dt);
    if (s <= 0) return false;
    const nx = f.x + dx * s; const nz = f.z + dz * s;
    if (!plain && !w.passable(nx, nz)) {
      // along the edge of whatever it is, else not at all
      const tl = Math.hypot(tx - f.x, tz - f.z); const lx = f.x + ((tx - f.x) / tl) * s; const lz = f.z + ((tz - f.z) / tl) * s;
      if (w.passable(lx, lz)) { f.x = lx; f.z = lz; f.speed = pace; } else f.stuck += dt;
      return false;
    }
    f.x = nx; f.z = nz; f.speed = pace;
    if (f.side === 0) f.stuck = 0; else f.stuck = Math.max(0, f.stuck - dt * 0.4);
    return false;
  }

  /** The nearest one ahead of a walk along (dx, dz), kept in `best` and `ox`, `oz`. */
  private see(f: Folk, dx: number, dz: number, x: number, z: number, reach: number): void {
    const ax = x - f.x; const az = z - f.z; const a = Math.hypot(ax, az);
    if (a > reach || a < 1e-3 || a >= this.best || (ax * dx + az * dz) / a < 0.35) return;
    this.best = a; this.ox = ax / a; this.oz = az / a;
  }
  private best = 0; private ox = 0; private oz = 0;

  /** Standing in somebody's way: a step out of it. */
  private aside(f: Folk, dp: number, dt: number): void {
    if (dp > FOLK.asideM || this.w.pace < 0.4) return;
    const w = this.w; const k = dp < 1e-3 ? 1 : dp; const ax = dp < 1e-3 ? 1 : (f.x - w.px) / k; const az = dp < 1e-3 ? 0 : (f.z - w.pz) / k; const s = FOLK.asideMps * dt;
    if (w.passable(f.x + ax * (s + 0.15), f.z + az * (s + 0.15))) { f.x += ax * s; f.z += az * s; f.speed = FOLK.asideMps; } else if (w.passable(f.x - az * (s + 0.15), f.z + ax * (s + 0.15))) { f.x -= az * s; f.z += ax * s; f.speed = FOLK.asideMps; }
  }

  /** A wave for the player who comes by; true while it lasts. */
  private greet(f: Folk, dp: number, dt: number): boolean {
    const w = this.w;
    if (f.clip === 'wave') {
      if (f.clipT > FOLK.waveS) { f.clip = null; f.waveIn = FOLK.waveRestS * (0.8 + this.rnd() * 0.5); return false; }
      f.look = 1; f.glad = true; this.face(f, w.px, w.pz, dt);
      return true;
    }
    if (f.waveIn > 0 || dp > FOLK.waveM || dp < 1.6 || f.mate >= 0 || f.goal === 'enter') return false;
    if (Math.abs(wrap(Math.atan2(w.px - f.x, w.pz - f.z) - f.yaw)) > 1.5) return false;   // behind their back nobody waves
    this.play(f, 'wave', false);
    return true;
  }

  // ---- two people ----

  /** Two who are free and near each other are sent to one place to talk. */
  private arrange(): void {
    const m = this.w.map;
    if (m.meets.length === 0) return;
    for (let i = 0; i < this.folk.length; i++) {
      const a = this.folk[i]!; if (!this.idle(a)) continue;
      for (let j = i + 1; j < this.folk.length; j++) {
        const b = this.folk[j]!; if (!this.idle(b) || Math.hypot(a.x - b.x, a.z - b.z) > 16) continue;
        let at = -1; let d2 = 15 * 15; const cx = (a.x + b.x) / 2; const cz = (a.z + b.z) / 2;
        for (const q of m.meets) { const d = (m.x[q]! - cx) ** 2 + (m.z[q]! - cz) ** 2; if (d < d2 && !this.inRing(m.x[q]!, m.z[q]!) && !this.meeting(q)) { d2 = d; at = q; } }
        if (at < 0) continue;
        const east = a.x >= b.x ? a : b; const west = east === a ? b : a;
        if (!this.walk(a, at, 'meet', east === a ? 1 : -1)) continue;
        if (!this.walk(b, at, 'meet', west === b ? -1 : 1)) { this.choose(a); continue; }
        a.mate = j; b.mate = i;
        return;
      }
    }
  }
  private idle(f: Folk): boolean { return f.chatIn <= 0 && f.mate < 0 && !f.held && f.clip === null && (f.state === 'stand' || (f.state === 'walk' && f.goal === 'stand')) && this.awake(f); }
  private meeting(node: number): boolean { for (const f of this.folk) if (f.goal === 'meet' && f.mate >= 0 && (f.pathN > 0 ? f.path[f.pathN - 1] : f.node) === node) return true; return false; }
  private say(f: Folk): void { this.play(f, this.rnd() < 0.6 ? 'talk_a' : 'talk_b', true); }
  private hear(f: Folk): void { f.clip = null; f.clipT = 0; }
  private leave(f: Folk): void { if (this.rnd() < 0.4) { this.stand(f, FOLK.waveS); f.goalAt = -1; this.play(f, 'wave', false); f.waveIn = 0; } else this.choose(f); }
  private endChat(f: Folk): void {
    const o = f.mate >= 0 ? this.folk[f.mate] : undefined;
    if (f.goal === 'meet' || f.state === 'chat') {
      for (const q of o !== undefined && o.mate === f.i ? [f, o] : [f]) { q.mate = -1; q.speaks = false; q.chatIn = this.between(FOLK.chatRestS); if (q.clip === 'talk_a' || q.clip === 'talk_b') q.clip = null; if (q.goal === 'meet') { q.goal = 'stand'; q.goalAt = -1; } }
    }
    f.mate = -1;
  }
  /** Who shares the bench, −1 for nobody. */
  private beside(f: Folk): number {
    const other = f.goalAt % 2 === 0 ? f.goalAt + 1 : f.goalAt - 1; const s = this.w.map.seats; const a = s[f.goalAt]; const b = s[other];
    if (a === undefined || b === undefined || Math.hypot(a.x - b.x, a.z - b.z) > 1.2) return -1;
    const o = this.taken[other]!; return o >= 0 && this.folk[o]?.state === 'sit' ? o : -1;
  }

  // ---- parts ----

  private to(f: Folk, s: FolkState, dur = 0): void { f.state = s; f.t = 0; f.dur = dur; f.stuck = 0; f.side = 0; }
  private stand(f: Folk, s: number): void { this.to(f, 'stand', s); if (f.goal !== 'stand') { f.goal = 'stand'; f.goalAt = -1; } }
  private play(f: Folk, c: FolkClip, loop: boolean): void { f.clip = c; f.clipT = 0; f.clipLoop = loop; }
  private face(f: Folk, x: number, z: number, dt: number): void { this.turn(f, Math.atan2(x - f.x, z - f.z), dt); }
  private turn(f: Folk, to: number, dt: number): void { const d = wrap(to - f.yaw); const s = FOLK.turn * dt; f.yaw = wrap(f.yaw + (Math.abs(d) <= s ? d : Math.sign(d) * s)); }
  private between(r: readonly [number, number]): number { return r[0] + this.rnd() * (r[1] - r[0]); }
  /** Onto the bench and off it: without a step, as the clip shifts the weight. */
  private slide(f: Folk, x: number, z: number, dt: number): void {
    const dx = x - f.x;
    const dz = z - f.z;
    const d = Math.hypot(dx, dz);
    if (d < 1e-4) return;
    const s = Math.min(d, 1.15 * dt);          // at one pace, and there
    f.x += (dx / d) * s;
    f.z += (dz / d) * s;
  }
  private freeSeat(f: Folk): void { for (let i = 0; i < this.taken.length; i++) if (this.taken[i] === f.i) this.taken[i] = -1; }
  private inRing(x: number, z: number): boolean { const r = this.w.rings; for (let i = 0; i + 1 < r.length; i += 2) if ((r[i]! - x) ** 2 + (r[i + 1]! - z) ** 2 < FOLK.ringM ** 2) return true; return false; }
  private doorOf(f: Folk): FolkMap['doors'][number] | null { const d = this.w.map.doors; return d.length === 0 ? null : d[(f.i * 5 + 2) % d.length]!; }
  private goneIn(f: Folk): void { this.endChat(f); this.freeSeat(f); f.clip = null; f.goal = 'stand'; f.goalAt = -1; this.to(f, 'in', this.rnd() * 25); }

  /** Out somewhere in town, as if they had been all along; `unseen`: only where the player does not look. */
  private place(f: Folk, unseen = false): void {
    const m = this.w.map;
    for (let k = 0; k < 24; k++) {
      const q = unseen ? Math.floor(this.rnd() * m.n) : this.near(m.n, 4); const x = m.x[q]!; const z = m.z[q]!;
      if (Math.hypot(x - this.w.px, z - this.w.pz) < 5 || this.inRing(x, z) || (unseen && !this.w.unseen(x, z))) continue;
      if (this.folk.some((o) => o !== f && o.state !== 'in' && Math.hypot(o.x - x, o.z - z) < 2)) continue;
      f.x = x; f.z = z; f.node = q; f.yaw = this.rnd() * Math.PI * 2 - Math.PI; f.goal = 'stand'; f.goalAt = -1;
      this.stand(f, this.rnd() * 3);
      return;
    }
    this.goneIn(f);
  }

  /** Somebody who was put aside (a hall, a scene) finds their feet again. */
  settle(): void { for (const f of this.folk) if (f.state !== 'in' && !this.w.passable(f.x, f.z) && f.state !== 'sit' && f.state !== 'down' && f.state !== 'up' && f.state !== 'enter' && f.state !== 'out') { f.node = nearestNode(this.w.map, f.x, f.z); f.x = this.w.map.x[f.node]!; f.z = this.w.map.z[f.node]!; this.stand(f, 1); } }
}
