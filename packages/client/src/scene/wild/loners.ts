/**
 * The ones that are not in a herd (client IMPLEMENTATION-NOTES "Wild lives"): two that play, one that watches from behind a tree, one that
 * follows a walker for a while, and one that hunts.
 */
import type { SpeciesDef } from '@ewa/core';
import type { Flock } from './flock';
import type { Habitat, Tree } from './habitat';
import { MOVE, WildGroup, asleepAt } from './group';
import type { Member, WildWorld } from './group';
import type { Herd } from './herd';
import { WARY } from './wary';

/** Chase, change places, tumble, get their breath back. They notice a trainer late, and are back at it soon. */
export class Pair extends WildGroup {
  mood: 'chase' | 'tumble' | 'rest' | 'look' | 'flee' | 'sleep' = 'rest';
  private left = 2; private a = 0; private lead = 0; private r = 2.6; private way = 1; private met = 0;

  constructor(species: string, sp: SpeciesDef, hx: number, hz: number, seed: number, land: Habitat, private readonly hours: string | null) { super('pair', species, sp, 2, hx, hz, seed, land); }

  protected think(dt: number, w: WildWorld): void {
    this.left -= dt; this.met -= dt;
    const p = this.m[0]!; const q = this.m[1]!; const r = this.wary(w, 0.7);
    if (this.mood !== 'flee' && this.near < r) {
      this.mood = 'flee'; this.left = 6; this.trust = 0;
      for (const m of this.m) { if (!this.bolt(m, w.px, w.pz, this.between(12, 16), (this.rnd() - 0.5) * 0.7, MOVE.run, w)) this.stop(m); }
      w.sound('rustle', this.cx, this.cz, this.species);
      return;
    }
    switch (this.mood) {
      case 'flee':
        if (p.mps > 0 || q.mps > 0) return;
        this.face(p, w.px, w.pz, dt); this.face(q, w.px, w.pz, dt);
        if (this.left < 0 && this.near > r * 1.2) { this.mood = 'rest'; this.left = 3; if (Math.hypot(w.px - this.hx, w.pz - this.hz) > 13) { this.send(p, this.hx + 0.8, this.hz, 1.6); this.send(q, this.hx - 0.8, this.hz, 1.5); this.left = 14; } else { this.hx = this.cx; this.hz = this.cz; } }
        return;
      case 'sleep':
        for (const m of this.m) { if (m.mps > 0) continue; m.crouchTo = 0.26 + 0.015 * Math.sin(this.t * 1.4); m.nodTo = 0.06; }
        if (!asleepAt(this.sp, this.hours, w.hour)) { this.mood = 'rest'; this.left = 4; }
        return;
      case 'look':
        for (const m of this.m) { m.nodTo = -0.05; m.crouchTo = 0; this.face(m, w.px, w.pz, dt, 1.4); }
        if (this.left < 0) { this.mood = 'rest'; this.left = 1; this.met = 14; }
        return;
      case 'chase': {
        // round and round a figure of eight, the second one always a little behind
        if (this.near < r * WARY.noticeK && this.met < 0 && w.pace > 0.5) { this.mood = 'look'; this.left = 2.6; this.stop(p); this.stop(q); w.sound('warn', this.cx, this.cz, this.species); return; }
        this.a += (dt * this.way * 3.3) / this.r;
        const f = this.m[this.lead]!; const g = this.m[1 - this.lead]!; const behind = this.way * (0.62 + 0.24 * Math.sin(this.t * 0.9));
        this.chase(f, this.a, 3.9, w); this.chase(g, this.a - behind, 4.2, w);
        if (f.hop <= 0 && Math.sin(this.t * 1.7) > 0.985) this.hop(f);
        if (this.left < 0) { this.mood = 'tumble'; this.left = 2.4; const x = (p.x + q.x) / 2; const z = (p.z + q.z) / 2; const d = this.gap * 0.42; this.send(p, x + d, z, 2.6); this.send(q, x - d, z, 2.6); }
        return;
      }
      case 'tumble':
        if (p.mps > 0 || q.mps > 0) { if (this.left < 0) { this.stop(p); this.stop(q); } return; }
        // over and over in the grass, then up again
        p.crouchTo = q.crouchTo = 0.3; p.yaw += dt * 6.5; q.yaw += dt * 6.5; p.nodTo = 0.35 * Math.sin(this.t * 9); q.nodTo = -p.nodTo;
        if (this.left < 0) { this.mood = 'rest'; this.left = this.between(2.5, 6); p.crouchTo = q.crouchTo = 0; this.hop(p); this.hop(q); }
        return;
      case 'rest':
        if (p.mps > 0 || q.mps > 0) return;
        p.nodTo = q.nodTo = 0.03; p.crouchTo = q.crouchTo = 0.05 + 0.03 * Math.sin(this.t * 5); this.face(p, q.x, q.z, dt); this.face(q, p.x, p.z, dt);
        if (this.left > 0) return;
        if (asleepAt(this.sp, this.hours, w.hour)) { this.mood = 'sleep'; this.send(p, this.hx + this.gap * 0.35, this.hz, 0.8); this.send(q, this.hx - this.gap * 0.35, this.hz, 0.8); return; }
        this.mood = 'chase'; this.left = this.between(6, 10); this.lead = 1 - this.lead; this.way = this.rnd() < 0.5 ? 1 : -1; this.r = this.between(2.2, 3.1); this.a = Math.atan2(p.x - this.hx, p.z - this.hz);
        this.play(this.m[this.lead]!, 'celebrate', 700);
        return;
      default:
    }
  }
  private chase(m: Member, a: number, mps: number, w: WildWorld): void {
    const x = this.hx + Math.sin(a) * this.r; const z = this.hz + 0.62 * this.r * Math.sin(a * 2);
    if (w.passable(x, z) && !w.onWater(x, z)) this.send(m, x, z, mps); else this.send(m, this.hx, this.hz, mps * 0.6);
  }
}

/** Behind a tree, looking round it. Stand still, or creep, and it comes out. */
export class Shy extends WildGroup {
  mood: 'hidden' | 'peek' | 'out' | 'flee' | 'sleep' = 'hidden';
  private tree: Tree; private left = 2; private side = 1;

  constructor(species: string, sp: SpeciesDef, tree: Tree, seed: number, land: Habitat, private readonly hours: string | null) {
    super('shy', species, sp, 1, tree.x + tree.r + 0.7, tree.z, seed, land);
    this.tree = tree;
  }

  protected think(dt: number, w: WildWorld): void {
    this.left -= dt;
    const m = this.m[0]!; const t = this.tree; const back = t.r + 0.3 + this.sp.heightM * 0.5;
    const from = Math.atan2(t.x - w.px, t.z - w.pz); const r = this.wary(w, 0.6);
    if (this.mood === 'flee') { if (m.mps > 0) return; this.mood = 'hidden'; this.left = 3; return; }
    if (this.near < Math.min(r, 6.5) && this.mood !== 'hidden' ) { this.mood = 'hidden'; this.left = this.between(2, 4); }
    if (this.near < 2.2 && !w.sneaking && this.bond !== 'kin' && w.pace > 0.5) {
      // found: to another tree
      const to = this.land.trees.filter((q) => q !== t && Math.hypot(q.x - w.px, q.z - w.pz) > 9 && Math.hypot(q.x - t.x, q.z - t.z) < 24).sort((p, q) => Math.hypot(p.x - t.x, p.z - t.z) - Math.hypot(q.x - t.x, q.z - t.z))[0];
      if (to !== undefined) { this.tree = to; this.hx = to.x; this.hz = to.z; this.mood = 'flee'; const a = Math.atan2(to.x - w.px, to.z - w.pz); this.send(m, to.x + Math.sin(a) * (to.r + 0.7), to.z + Math.cos(a) * (to.r + 0.7), MOVE.run); w.sound('rustle', m.x, m.z, this.species); return; }
    }
    if (asleepAt(this.sp, this.hours, w.hour) && this.near > 9) { this.mood = 'sleep'; m.crouchTo = 0.26 + 0.015 * Math.sin(this.t * 1.4); m.nodTo = 0.06; return; }
    if (this.mood === 'sleep') { this.mood = 'hidden'; this.left = 1; }
    m.crouchTo = 0;
    const patient = this.trust > 0.45 || (this.bond === 'kin' && w.pace < 4.6);
    if (this.left <= 0) {
      if (this.mood === 'hidden') { this.mood = 'peek'; this.left = this.between(2.4, 4.6); this.side = this.rnd() < 0.5 ? 1 : -1; }
      else if (this.mood === 'peek') { if (patient) { this.mood = 'out'; this.left = this.between(9, 14); } else { this.mood = 'hidden'; this.left = this.between(1.4, 3.2); } }
      else { this.mood = 'hidden'; this.left = this.between(3, 6); }
    }
    // always the tree between it and the trainer; for a peek so far round that half of it shows
    const show = this.mood === 'peek' ? Math.min(1.25, 0.72 + this.sp.heightM * 0.25) : 0;
    if (this.mood === 'out') {
      const a = from + Math.PI + 0.5 * this.side; const x = t.x + Math.sin(a) * (back + 1.5); const z = t.z + Math.cos(a) * (back + 1.5);
      if (Math.hypot(x - m.x, z - m.z) > 0.5) this.round(m, a, back + 1.5, 1.1, dt, w); else { this.stop(m); this.face(m, w.px, w.pz, dt); m.nodTo = 0.05 + 0.07 * Math.sin(this.t * 1.3); if (m.hop <= 0 && this.trust > 0.8 && Math.sin(this.t * 1.1) > 0.995) this.hop(m); }
      return;
    }
    this.round(m, from + show * this.side, back, this.mood === 'peek' ? 0.9 : 3.2, dt, w);
    if (m.mps === 0) { this.face(m, w.px, w.pz, dt, 1.5); m.nodTo = this.mood === 'peek' ? 0.05 * Math.sin(this.t * 2.1) : 0.08; }
  }

  /** Round the trunk, never through it. */
  private round(m: Member, a: number, d: number, mps: number, dt: number, w: WildWorld): void {
    const t = this.tree; const at = Math.atan2(m.x - t.x, m.z - t.z); const off = Math.atan2(Math.sin(a - at), Math.cos(a - at)); const l = Math.hypot(m.x - t.x, m.z - t.z);
    if (Math.abs(off) < 0.07 && Math.abs(l - d) < 0.15) { this.stop(m); return; }
    const s = (mps * dt) / Math.max(0.6, d); const b = at + Math.sign(off) * Math.min(Math.abs(off), s); const k = l + Math.max(-mps * dt, Math.min(mps * dt, d - l));
    const x = t.x + Math.sin(b) * k; const z = t.z + Math.cos(b) * k;
    if (!w.passable(x, z) || w.onWater(x, z)) { this.stop(m); this.side = -this.side; return; }
    if (Math.abs(off) > 0.25) this.turn(m, Math.atan2(x - m.x, z - m.z), dt);
    m.x = x; m.z = z; m.mps = 0;
  }
}

export const CURIOUS = Object.freeze({ seeM: 9.5, keepM: 3.1, upM: 4, followS: [38, 60] as const, farM: 46, restS: [40, 70] as const });
/** Comes along behind a walker, sits down when they stop, jumps back when they turn on it. Runners it does not trust. */
export class Curious extends WildGroup {
  mood: 'idle' | 'follow' | 'sit' | 'flee' | 'bye' | 'sleep' = 'idle';
  private left = 0; private rest = 0; private still = 0;

  constructor(species: string, sp: SpeciesDef, hx: number, hz: number, seed: number, land: Habitat, private readonly hours: string | null) { super('curious', species, sp, 1, hx, hz, seed, land); }

  protected think(dt: number, w: WildWorld): void {
    this.rest -= dt; this.left -= dt;
    const m = this.m[0]!; const d = this.near; const bold = this.bond === 'kin' ? 1.35 : this.bond === 'feared' ? 0.7 : 1;
    if (this.mood !== 'flee' && w.pace > 5.4 && d < 8 / bold && w.dx * (m.x - w.px) + w.dz * (m.z - w.pz) > 0) {
      // at it, and fast
      this.mood = 'flee'; this.left = 5; this.rest = this.between(16, 26); this.trust = 0; if (!this.bolt(m, w.px, w.pz, 10, 0, MOVE.run, w)) this.stop(m);
      w.sound('rustle', m.x, m.z, this.species);
      return;
    }
    switch (this.mood) {
      case 'idle':
        if (asleepAt(this.sp, this.hours, w.hour)) { this.mood = 'sleep'; return; }
        if (this.rest <= 0 && d < CURIOUS.seeM * bold && w.pace < 5) { this.mood = 'follow'; this.left = this.between(CURIOUS.followS[0], CURIOUS.followS[1]) * bold; this.still = 0; this.hop(m); w.sound('warn', m.x, m.z, this.species); return; }
        if (m.mps > 0) return;
        m.wait -= dt; m.nodTo = Math.sin(this.t * 1.6) > -0.4 ? 0.26 + 0.03 * Math.sin(this.t * 8) : 0;
        if (m.wait <= 0) { m.wait = this.between(4, 9); const a = this.rnd() * Math.PI * 2; const l = 2.6 * Math.sqrt(this.rnd()); this.send(m, this.hx + Math.sin(a) * l, this.hz + Math.cos(a) * l, MOVE.walk); }
        return;
      case 'follow': case 'sit': {
        if (this.left < 0 || d > 17 || Math.hypot(m.x - this.hx, m.z - this.hz) > CURIOUS.farM) { this.mood = 'bye'; this.left = 7; this.stop(m); return; }
        // turned on: a jump back
        if (d < 1.7 && w.pace > 0.6 && w.dx * (m.x - w.px) + w.dz * (m.z - w.pz) > 0.4) { if (this.bolt(m, w.px, w.pz, 2.6, 0, 4.2, w)) this.hop(m); this.mood = 'follow'; return; }
        this.still = w.pace < 0.5 ? this.still + dt : 0;
        if (this.still > 1.1 && d < CURIOUS.upM + 1) { this.mood = 'sit'; this.stop(m); this.face(m, w.px, w.pz, dt); m.crouchTo = 0.13; m.nodTo = 0.05 * Math.sin(this.t * 1.7) - 0.03; if (m.hop <= 0 && this.still > 4 && Math.sin(this.t * 0.9) > 0.997) this.hop(m); return; }
        this.mood = 'follow'; m.crouchTo = 0; m.nodTo = 0;
        if (d > CURIOUS.upM || (m.mps > 0 && d > CURIOUS.keepM)) this.send(m, w.px - w.dx * CURIOUS.keepM * 0.7 - w.dz * 0.9, w.pz - w.dz * CURIOUS.keepM * 0.7 + w.dx * 0.9, Math.min(5.2, Math.max(1.4, w.pace * 0.96 + (d - CURIOUS.keepM) * 0.7)));
        else { this.stop(m); this.face(m, w.px, w.pz, dt); }
        return;
      }
      case 'bye':
        // it looks after them until they are gone
        this.face(m, w.px, w.pz, dt); m.crouchTo = 0.13; m.nodTo = -0.03;
        if (this.left < 0) { this.mood = 'idle'; this.rest = this.between(CURIOUS.restS[0], CURIOUS.restS[1]); if (Math.hypot(w.px - this.hx, w.pz - this.hz) > 12) this.send(m, this.hx, this.hz, 1.6); else { this.hx = m.x; this.hz = m.z; } }
        return;
      case 'flee':
        if (m.mps > 0 && this.left > 0) return;
        this.face(m, w.px, w.pz, dt); if (this.left < 0) this.mood = 'idle';
        return;
      case 'sleep': m.crouchTo = 0.26 + 0.015 * Math.sin(this.t * 1.4); m.nodTo = 0.06; if (!asleepAt(this.sp, this.hours, w.hour)) this.mood = 'idle'; return;
      default:
    }
  }
}

export const HUNT = Object.freeze({ fromM: 19, rushM: 6.2, creepMps: 0.75, rushMps: 6.6, rushS: 2.1, everyS: [70, 120] as const, seenM: 46 });
/** Down on its belly toward the herd, still as a stone when a head comes up, then all at once. It misses: nobody on a route is eaten. */
export class Hunter extends WildGroup {
  mood: 'rest' | 'stalk' | 'freeze' | 'rush' | 'miss' | 'flee' = 'rest';
  private left: number; private seen = 0;

  constructor(species: string, sp: SpeciesDef, hx: number, hz: number, seed: number, land: Habitat, private readonly prey: () => Herd | Flock | null) {
    super('hunter', species, sp, 1, hx, hz, seed, land);
    this.left = this.between(5, 12);
  }
  /** How far it is into the hunt (tests). */
  get hunting(): boolean { return this.mood === 'stalk' || this.mood === 'freeze' || this.mood === 'rush'; }

  protected think(dt: number, w: WildWorld): void {
    this.left -= dt;
    const m = this.m[0]!; const r = this.wary(w, 0.8);
    if (this.mood !== 'flee' && this.near < r) { this.mood = 'flee'; this.left = 6; if (!this.bolt(m, w.px, w.pz, 17, 0, MOVE.run, w)) this.stop(m); return; }
    const p = this.prey(); const d = p === null ? Infinity : Math.hypot(p.cx - m.x, p.cz - m.z);
    switch (this.mood) {
      case 'rest': {
        m.crouchTo = 0.2 + 0.012 * Math.sin(this.t * 1.5); m.nodTo = 0;
        if (m.mps > 0) { m.crouchTo = 0; return; }
        // it begins when there is somebody to see it, and a herd that is not already on its feet
        this.seen = Math.hypot(m.x - w.px, m.z - w.pz) < HUNT.seenM ? this.seen + dt : 0;
        if (this.left > 0 || this.seen < 2 || p === null || d > HUNT.fromM * 1.8 || (p.kind === 'herd' && (p as Herd).isUp) || p.mood === 'up') return;
        this.mood = 'stalk'; this.left = 46;
        return;
      }
      case 'stalk': case 'freeze': {
        if (p === null || this.left < 0 || d > HUNT.fromM * 2.2 || (p.kind === 'herd' && (p as Herd).isUp) || p.mood === 'up') { this.home(m); return; }
        m.crouchTo = 0.2; m.nodTo = 0.02;
        const q = this.close(p, m); const qd = Math.hypot(q.x - m.x, q.z - m.z);
        if (qd < HUNT.rushM) { this.mood = 'rush'; this.left = HUNT.rushS; m.crouch = 0; m.crouchTo = 0; this.play(m, 'lunge', 520); this.hop(m); w.sound('pounce', m.x, m.z, this.species); if (p.kind === 'herd') (p as Herd).scare(m.x, m.z, w); else (p as Flock).rise(w); return; }
        // three seconds on, one and a half as a stone
        const on = this.t % 4.6 < 3.1; this.mood = on ? 'stalk' : 'freeze';
        if (on) this.send(m, q.x, q.z, HUNT.creepMps + Math.min(1.6, Math.max(0, qd - 11) * 0.35)); else { this.stop(m); this.face(m, q.x, q.z, dt); }
        m.crouchTo = 0.2;
        return;
      }
      case 'rush': {
        const q = p === null ? m : this.close(p, m);
        if (this.left < 0 || p === null) { this.mood = 'miss'; this.left = 3.2; this.stop(m); this.play(m, 'recoil', 500); return; }
        this.send(m, q.x, q.z, HUNT.rushMps * (0.7 + 0.3 * Math.min(1, this.left)));
        return;
      }
      case 'miss': m.nodTo = this.left > 1.6 ? 0.18 : 0.02; if (p !== null) this.face(m, p.cx, p.cz, dt, 0.7); if (this.left < 0) this.home(m); return;
      case 'flee': if (m.mps > 0) return; this.face(m, w.px, w.pz, dt); if (this.left < 0) this.home(m); return;
      default:
    }
  }
  private close(p: WildGroup, m: Member): Member { let b = p.m[0]!; let bd = Infinity; for (let i = 0; i < p.m.length; i++) { const q = p.m[i]!; const d = Math.hypot(q.x - m.x, q.z - m.z); if (d < bd) { bd = d; b = q; } } return b; }
  private home(m: Member): void { this.mood = 'rest'; this.left = this.between(HUNT.everyS[0], HUNT.everyS[1]); this.seen = 0; this.send(m, this.hx, this.hz, 1.5); }
}
