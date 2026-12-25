/**
 * An evening at a fire (`.design/companions.md`): where each of the team lies down and what it does, by its habit (`habitsOf`). They come out with their
 * trainer, find their places round the fire, look up at whoever passes, go over to each other, and one of them is always asleep first.
 *
 * Pure and seeded; `step` allocates nothing once everybody is placed. `scene/CompanionViews.ts` lays the numbers on the bodies.
 */
import type { CampHabit, IdleHabit } from './habits';

export const CAMP_LIFE = Object.freeze({
  /** from the fire's middle to the near edge of a body (m): the one that loves the fire, everybody else, the one on watch */
  fireM: 0.75, seatM: 1.35, watchM: 2.7,
  /** room between two neighbours (m): friends lie closer */
  roomM: 0.45, friendM: 0.08,
  /** kept free on the trainer's side (rad to each side) */
  frontRad: 0.42,
  walkMps: 1.15, hurryMps: 2.4, turn: 4.2,
  /** they come out one after the other (s) */
  staggerS: 0.45,
  sitCrouch: 0.13, sleepCrouch: 0.25,
  /** seconds until the first is asleep, and the others at night */
  earlyS: [22, 34] as const, sleepS: [45, 95] as const,
  night: [20.4, 6.1] as const,
  /** between two things it does by itself (s) */
  restS: [7, 17] as const,
  visitS: 3.2, lookS: [1.6, 3.4] as const,
  /** the trainer is near (m): those who know them look up; the one that lies by them moves when they are this far off */
  nearM: 2.1, followM: 3,
});

export type CampState = 'wait' | 'greet' | 'go' | 'round' | 'circle' | 'lie' | 'look' | 'visit' | 'sleep' | 'pet';

export interface CampOne {
  readonly id: string;
  /** half its width or length on the ground, whichever is more (m), and its height (m) */
  readonly r: number;
  readonly h: number;
  readonly camp: CampHabit;
  readonly idle: IdleHabit;
  /** up at night: a Ghost or a Dark type */
  readonly owl: boolean;
  readonly stage: number;
  readonly seed: number;
  /** its friends in this team, by place in the list */
  readonly friends: readonly number[];
}

/** The trainer, the hour, and where the picture is taken from (NaN: nowhere known): nobody lies down between the two. */
export interface CampEnv { px: number; pz: number; hour: number; cx?: number; cz?: number }

const TAU = Math.PI * 2;
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/** One of the team at the fire. What the view reads: place, heading, how it lies, where it looks. */
export class Camper {
  state: CampState = 'wait';
  x = 0; z = 0; yaw = 0;
  nod = 0; crouch = 0;
  lookX = 0; lookY = 0; lookZ = 0; lookW = 0;
  shut = 0; wag = 0;
  moving = false;
  /** its place: round the fire (rad, m) and as a point */
  seatX = 0; seatZ = 0; seatYaw = 0;
  /** whom it is with (a visit, a look), by index; -1 = the trainer, -2 = the fire */
  with = -2;
  t = 0; dur = 0; next = 0; sleepIn = 0; turned = 0;
  readonly rounds: number[] = [];
  constructor(readonly one: CampOne, private seed: number) {}
  rnd(): number { this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0; return this.seed / 4294967296; }
  between(r: readonly [number, number]): number { return r[0] + this.rnd() * (r[1] - r[0]); }
  to(s: CampState, dur: number): void { this.state = s; this.t = 0; this.dur = dur; }
}

export class CampMind {
  readonly campers: readonly Camper[];
  private readonly ring: number;
  /** Everybody here lies within this of the fire's middle (m): somebody else's team goes outside it. */
  get reach(): number { return this.ring - 0.35; }

  constructor(readonly fx: number, readonly fz: number, team: readonly CampOne[], private readonly passable: (x: number, z: number) => boolean, px: number, pz: number, cx = Number.NaN, cz = Number.NaN, private readonly outer = 0) {
    this.campers = team.map((o) => new Camper(o, o.seed));
    this.ring = outer + CAMP_LIFE.seatM + Math.max(0.3, ...team.map((o) => o.r * 2)) + 0.35;
    this.seat(px, pz, cx, cz);
    for (const [i, c] of this.campers.entries()) {
      c.x = px; c.z = pz; c.yaw = c.seatYaw;
      c.dur = i * CAMP_LIFE.staggerS;
      c.next = c.between(CAMP_LIFE.restS);
      c.sleepIn = c.between(c.one.camp === 'early' ? CAMP_LIFE.earlyS : CAMP_LIFE.sleepS);
      if (c.one.camp === 'rounds') for (let k = 1; k < this.campers.length; k++) c.rounds.push((i + k) % this.campers.length);
    }
  }

  /** Places round the fire: friends side by side, the trainer's side open, nobody in a wall. With others round it already (`outer`): behind their trainer. */
  private seat(px: number, pz: number, cx: number, cz: number): void {
    const C = CAMP_LIFE;
    const front = Math.atan2(px - this.fx, pz - this.fz);
    const order: number[] = [];
    for (let i = 0; i < this.campers.length; i++) {
      if (order.includes(i)) continue;
      order.push(i);
      for (const f of this.campers[i]!.one.friends) if (!order.includes(f)) { order.push(f); break; }
    }
    const dist = (c: Camper): number => (this.outer > 0 ? this.outer + 0.3 : c.one.camp === 'fire' ? C.fireM : c.one.camp === 'watch' ? C.watchM : C.seatM) + c.one.r;
    const wide = order.map((i, k) => {
      const c = this.campers[i]!; const p = k > 0 ? this.campers[order[k - 1]!]! : null;
      const gap = p === null ? 0 : p.one.friends.includes(i) ? C.friendM : C.roomM;
      return { c, half: Math.asin(Math.min(0.95, (c.one.r + gap / 2) / dist(c))) };
    });
    const need = wide.reduce((n, w) => n + w.half * 2, 0);
    const room = TAU - C.frontRad * 2;
    // spread out while there is room, and pressed together when there is none
    const k = need > room ? room / need : this.outer > 0 ? 1 : Math.min(1.5, room / need);
    let a = front + (this.outer > 0 ? 0 : Math.PI) - (need * k) / 2;
    for (const w of wide) {
      const at = this.free(a + w.half * k, dist(w.c), w.c.one.r);
      a += w.half * 2 * k;
      w.c.seatX = this.fx + Math.sin(at.a) * at.d; w.c.seatZ = this.fz + Math.cos(at.a) * at.d;
      w.c.seatYaw = w.c.one.camp === 'watch' ? at.a : at.a + Math.PI + (w.c.rnd() - 0.5) * 0.7;
      w.c.with = -2;
    }
    for (const c of this.campers) if (c.one.camp === 'you') this.byYou(c, px, pz, cx, cz);
  }

  /** Room for a body near (angle, distance): there, or a step further round or out. */
  private free(a: number, d: number, r: number): { readonly a: number; readonly d: number } {
    for (const [da, dd] of [[0, 0], [0.14, 0], [-0.14, 0], [0, 0.5], [0.25, 0.3], [-0.25, 0.3], [0, 1]] as const) {
      const x = this.fx + Math.sin(a + da) * (d + dd); const z = this.fz + Math.cos(a + da) * (d + dd);
      if (this.passable(x, z) && this.passable(x + Math.sin(a) * r * 0.7, z + Math.cos(a) * r * 0.7)) return { a: a + da, d: d + dd };
    }
    return { a, d };
  }

  /** The one that lies by its trainer: at their side, on the side away from the others. */
  private byYou(c: Camper, px: number, pz: number, cx: number, cz: number): void {
    const out = Math.atan2(px - this.fx, pz - this.fz);
    let best = -Infinity;
    for (let i = 0; i < 6; i++) {
      const a = out + [1.5, -1.5, 2.1, -2.1, 0.9, -0.9][i]!; const d = 0.55 + c.one.r;
      const x = px + Math.sin(a) * d; const z = pz + Math.cos(a) * d;
      const fire = Math.hypot(x - this.fx, z - this.fz) - c.one.r - CAMP_LIFE.fireM;
      let s = Math.min(0, fire) * 4 + (this.passable(x, z) ? 0 : -20);
      // not in the way of the lens: how far off the line from it to the trainer the body is
      const vx = cx - px; const vz = cz - pz; const v = Math.hypot(vx, vz);
      if (v > 0.5 && (x - px) * vx + (z - pz) * vz > 0) s += Math.min(0, Math.abs((x - px) * vz - (z - pz) * vx) / v - c.one.r - 0.25) * 2.5;
      for (const o of this.campers) if (o !== c) s += Math.min(0, Math.hypot(o.seatX - x, o.seatZ - z) - o.one.r - c.one.r) * 3;
      if (s > best + 0.01) { best = s; c.seatX = x; c.seatZ = z; c.seatYaw = Math.atan2(px - x, pz - z) + (a > out ? 0.5 : -0.5); }
    }
  }

  /** Which of them is within `reach` (m, from its edge) of (x, z), the nearest first; -1 = none, or not out yet. */
  near(x: number, z: number, reach: number): number {
    let best = -1; let d0 = reach;
    for (let i = 0; i < this.campers.length; i++) {
      const c = this.campers[i]!;
      if (c.state === 'wait') continue;
      const d = Math.hypot(c.x - x, c.z - z) - c.one.r;
      if (d < d0) { d0 = d; best = i; }
    }
    return best;
  }

  /** A hand comes: it gets up and waits where it is; `letGo` sends it back to its place. */
  hold(i: number): void { this.campers[i]?.to('pet', Infinity); }
  letGo(i: number): void { const c = this.campers[i]; if (c?.state === 'pet') { c.sleepIn = Math.max(c.sleepIn, 12); c.to('go', 0); } }

  step(dt: number, e: CampEnv): void {
    if (!(dt > 0)) return;
    const d = Math.min(0.1, dt);
    for (let i = 0; i < this.campers.length; i++) this.one(this.campers[i]!, i, d, e);
  }

  private one(c: Camper, i: number, dt: number, e: CampEnv): void {
    const C = CAMP_LIFE;
    c.t += dt; c.moving = false;
    const night = e.hour >= C.night[0] || e.hour < C.night[1];
    const dp = Math.hypot(e.px - c.x, e.pz - c.z) - c.one.r;
    let nod = 0; let crouch = 0; let shut = 0; let look = 0; let wag = 0;
    if (c.state !== 'wait' && c.state !== 'pet') { c.next -= dt; c.sleepIn -= dt; }
    switch (c.state) {
      case 'wait':
        if (c.t >= c.dur) { if (c.one.stage >= 4) c.to('greet', 1.8); else if (c.rounds.length > 0) this.toRound(c); else c.to('go', 0); }
        break;
      // the one that has known you longest looks at you first
      case 'greet': {
        const a = Math.atan2(this.fx - e.px, this.fz - e.pz); const d = 0.7 + c.one.r;
        if (this.walk(c, i, e.px + Math.sin(a + 0.7) * d, e.pz + Math.cos(a + 0.7) * d, C.hurryMps, dt, e)) { this.face(c, e.px - c.x, e.pz - c.z, dt); c.with = -1; look = 1; wag = 1; } else c.t = 0;
        if (c.t > c.dur) { if (c.rounds.length > 0) this.toRound(c); else c.to('go', 0); }
        break;
      }
      case 'go':
        if (this.walk(c, i, c.seatX, c.seatZ, C.walkMps, dt, e)) { c.turned = 0; c.to(c.one.idle === 'circles' ? 'circle' : 'lie', 0); }
        break;
      case 'round': {
        const o = this.campers[c.with]!;
        if (this.beside(c, i, o, dt, e)) { look = 1; wag = 0.5; if (c.t > 1.6) { c.rounds.shift(); if (c.rounds.length > 0) this.toRound(c); else c.to('go', 0); } } else c.t = 0;
        break;
      }
      case 'circle':
        c.yaw += dt * 3.4; c.turned += dt * 3.4;
        if (c.turned >= TAU) c.to('lie', 0);
        break;
      case 'visit': {
        const o = this.campers[c.with]!;
        if (this.beside(c, i, o, dt, e)) { look = 1; wag = 0.6; nod = 0.05; if (c.t > C.visitS) c.to('go', 0); } else c.t = 0;
        break;
      }
      case 'pet': look = 1; break;
      case 'sleep':
        crouch = C.sleepCrouch + 0.016 * Math.sin(c.t * 1.4); shut = 1; nod = 0.06;
        // somebody it knows sits down right beside it: one eye, and on it sleeps. By day it only naps
        if (!night && c.t > 40 && c.one.camp !== 'early') c.to('lie', 0);
        break;
      default: {
        crouch = C.sitCrouch;
        this.settle(c, dt);
        if (c.state === 'look') { look = 1; if (c.t > c.dur) c.to('lie', 0); }
        this.think(c, i, dp, night, e);
      }
    }
    if (look > 0) this.lookAt(c, e);
    const k = 1 - Math.exp(-dt * 4);
    c.nod += (nod - c.nod) * k; c.crouch += (crouch - c.crouch) * k * 0.7; c.lookW += (look - c.lookW) * k; c.shut += (shut - c.shut) * k; c.wag += (wag - c.wag) * k;
  }

  /** Lying down: what now? */
  private think(c: Camper, i: number, dp: number, night: boolean, e: CampEnv): void {
    const C = CAMP_LIFE;
    // you came close: those who know you look up
    if (c.state === 'lie' && dp < C.nearM && c.one.stage >= 2 && c.t > 2.5) { c.with = -1; c.to('look', c.between(C.lookS)); return; }
    if (c.one.camp === 'you' && c.t > 1.5 && Math.hypot(e.px - c.x, e.pz - c.z) > C.followM + c.one.r && Math.hypot(e.px - this.fx, e.pz - this.fz) < C.watchM + 2.5) { this.byYou(c, e.px, e.pz, e.cx ?? Number.NaN, e.cz ?? Number.NaN); c.to('go', 0); return; }
    if (c.sleepIn <= 0 && !c.one.owl && c.one.camp !== 'watch' && (night || c.one.camp === 'early')) { c.to('sleep', 0); return; }
    if (c.state !== 'lie' || c.next > 0) return;
    c.next = c.between(C.restS);
    const r = c.rnd();
    // over to a friend who is awake, or anybody; else a look at somebody
    const o = this.other(c, i);
    if (o >= 0 && r < (c.one.camp === 'rounds' ? 0.5 : 0.24) && this.campers[o]!.state === 'lie') {
      c.with = o; c.to('visit', 0);
      const host = this.campers[o]!; host.with = i; host.to('look', C.visitS + 2);
      return;
    }
    c.with = o >= 0 && r < 0.75 ? o : -2;
    c.to('look', c.between(C.lookS));
    // looked at for a while, it looks back
    if (o >= 0 && c.with === o && c.rnd() < 0.6 && this.campers[o]!.state === 'lie') { this.campers[o]!.with = i; this.campers[o]!.to('look', c.dur * 0.9); }
  }

  private other(c: Camper, i: number): number {
    const f = c.one.friends;
    if (f.length > 0 && c.rnd() < 0.6) return f[Math.floor(c.rnd() * f.length)]!;
    const n = this.campers.length;
    return n < 2 ? -1 : (i + 1 + Math.floor(c.rnd() * (n - 1))) % n;
  }

  private toRound(c: Camper): void { c.with = c.rounds[0]!; c.to('round', 0); }

  private lookAt(c: Camper, e: CampEnv): void {
    const o = c.with >= 0 ? this.campers[c.with]! : null;
    if (o !== null) { c.lookX = o.x; c.lookY = o.one.h * (1 - o.crouch) * 0.8; c.lookZ = o.z; }
    else if (c.with === -1) { c.lookX = e.px; c.lookY = 1.35; c.lookZ = e.pz; }
    else { c.lookX = this.fx; c.lookY = 0.35; c.lookZ = this.fz; }
  }

  /** Turns to the way it lies. */
  private settle(c: Camper, dt: number): void { this.face(c, Math.sin(c.seatYaw), Math.cos(c.seatYaw), dt * 0.6); }

  /** Goes to `o` and stands before it, a nose away. True once there. */
  private beside(c: Camper, i: number, o: Camper, dt: number, e: CampEnv): boolean {
    const out = Math.atan2(o.x - this.fx, o.z - this.fz); const d = o.one.r + c.one.r + 0.25;
    if (!this.walk(c, i, o.x + Math.sin(out + 0.5) * d, o.z + Math.cos(out + 0.5) * d, CAMP_LIFE.walkMps, dt, e)) return false;
    this.face(c, o.x - c.x, o.z - c.z, dt);
    return true;
  }

  /** A step toward (x, z), round the fire and round everybody who lies there. True once there. */
  private walk(c: Camper, i: number, x: number, z: number, mps: number, dt: number, e: CampEnv): boolean {
    const dx = x - c.x; const dz = z - c.z; const left = Math.hypot(dx, dz);
    if (left < 0.07) return true;
    let tx = x; let tz = z;
    const a = Math.atan2(c.x - this.fx, c.z - this.fz); const off = wrap(Math.atan2(x - this.fx, z - this.fz) - a);
    if (Math.abs(off) > 0.4 && left > 0.8) {
      // the way round, outside the ring they lie in
      const b = a + Math.sign(off) * Math.min(Math.abs(off), 0.45); const d = this.ring + c.one.r;
      tx = this.fx + Math.sin(b) * d; tz = this.fz + Math.cos(b) * d;
    }
    const gx = tx - c.x; const gz = tz - c.z; const g = Math.hypot(gx, gz) || 1; const s = Math.min(left, mps * dt);
    let nx = c.x + (gx / g) * s; let nz = c.z + (gz / g) * s;
    for (let k = -1; k < this.campers.length; k++) {
      if (k === i) continue;
      const o = k < 0 ? null : this.campers[k]!;
      if (o !== null && (o.state === 'wait' || k === c.with)) continue;
      const ox = o === null ? e.px : o.x; const oz = o === null ? e.pz : o.z; const r = c.one.r * 0.85 + (o === null ? 0.35 : o.one.r * 0.85);
      const px = nx - ox; const pz = nz - oz; const d = Math.hypot(px, pz);
      // on the way out of its trainer's pocket it may stand anywhere; and a place it is going to is its own
      if (d >= r || d < 1e-3 || Math.hypot(x - ox, z - oz) < r || Math.hypot(c.x - ox, c.z - oz) < d - 1e-4) continue;
      nx = ox + (px / d) * r + (pz / d) * s * 0.6; nz = oz + (pz / d) * r - (px / d) * s * 0.6;
    }
    this.face(c, nx - c.x, nz - c.z, dt);
    c.x = nx; c.z = nz; c.moving = true;
    return false;
  }

  private face(c: Camper, dx: number, dz: number, dt: number): void {
    if (Math.abs(dx) + Math.abs(dz) < 1e-6) return;
    const off = wrap(Math.atan2(dx, dz) - c.yaw); const s = CAMP_LIFE.turn * dt;
    c.yaw = wrap(c.yaw + (Math.abs(off) <= s ? off : Math.sign(off) * s));
  }
}
