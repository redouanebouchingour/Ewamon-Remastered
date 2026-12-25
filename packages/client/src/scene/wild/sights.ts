/**
 * The sights (content `SIGHTS`, client IMPLEMENTATION-NOTES "Wild lives"): small scenes a trainer can only stumble on. One at a time, a while
 * apart, begun out ahead where nobody is looking yet, and played out when somebody comes. Each is a group like the others; pure and seeded.
 */
import type { SpeciesDef } from '@ewa/core';
import type { SightDef, SightId } from '@ewa/content';
import type { Habitat, Meadow, Stretch } from './habitat';
import { MOVE, WildGroup } from './group';
import type { Member, WildWorld } from './group';

export const SIGHT = Object.freeze({
  /** begun this far ahead (m), played once somebody is this near (m), let go this far away (m) */
  aheadM: [34, 58] as const, playM: 31, goneM: 62,
  /** a look counts within this (m), for this long (s), in the picture */
  lookM: 36, lookS: 2.5,
  /** the odds are drawn this often (s): for one not seen yet, for one seen before */
  everyS: 5, chance: 0.075, again: 0.02,
  /** not in the first seconds of a zone; a rest after one (s) */
  firstS: 25, restS: 200,
});

export abstract class Sight extends WildGroup {
  /** seconds it was looked at */
  looked = 0;
  constructor(readonly id: SightId, species: string, sp: SpeciesDef, n: number, x: number, z: number, seed: number, land: Habitat) { super('herd', species, sp, n, x, z, seed, land); }
  protected get watched(): boolean { return this.near < SIGHT.playM; }
}

/** The parent goes first and stands in the road; the young come over one by one; the last one has seen something. */
export class Crossing extends Sight {
  mood: 'wait' | 'lead' | 'over' | 'last' | 'follow' | 'graze' | 'hurry' = 'wait';
  private left = 0; private next = 1;
  constructor(sp: SpeciesDef, lead: string | null, private readonly at: Stretch, private readonly side: number, seed: number, land: Habitat) {
    super('crossing', sp.id, sp, 4, at.x, at.z, seed, land);
    this.m.forEach((m, i) => { const p = this.place(-(7.4 + i * 1.15), (i % 2) * 0.5); m.x = p[0]; m.z = p[1]; m.yaw = this.over90; m.size = i === 0 ? (lead === null ? Math.max(1.25, 0.95 / sp.heightM) : 1.1) : Math.max(lead === null ? 0.55 : 0.72, 0.42 / sp.heightM); });
    if (lead !== null) this.m[0]!.species = lead;
  }
  /** across the road, from the side they come from */
  private get over90(): number { return this.at.yaw + (Math.PI / 2) * this.side; }
  private place(across: number, along: number): [number, number] {
    const y = this.over90; return [this.at.x + Math.sin(y) * across + Math.sin(this.at.yaw) * along, this.at.z + Math.cos(y) * across + Math.cos(this.at.yaw) * along];
  }
  private to(m: Member, across: number, along: number, mps: number): void { const p = this.place(across, along); this.send(m, p[0], p[1], mps); }

  protected think(dt: number, w: WildWorld): void {
    this.left -= dt;
    const p = this.m[0]!; const last = this.m[this.m.length - 1]!;
    if (this.mood !== 'wait' && this.mood !== 'graze' && this.mood !== 'hurry' && this.near < this.wary(w, 0.55)) {
      // that is close enough: over, all of them, now
      this.mood = 'hurry'; this.m.forEach((m, i) => { this.to(m, 11 + i * 0.9, (i - 1.5) * 1.1, MOVE.run * (i === 0 ? 0.82 : 0.95)); }); w.sound('warn', p.x, p.z, this.species);
      return;
    }
    switch (this.mood) {
      case 'wait':
        for (let i = 0; i < this.m.length; i++) this.m[i]!.nodTo = Math.sin(this.t * 1.5 + i * 2) > -0.3 ? 0.26 : 0;
        if (this.watched) { this.mood = 'lead'; this.to(p, 0, 0, 1.25); for (let i = 1; i < this.m.length; i++) { this.to(this.m[i]!, -(3.1 + i * 1.05), 0, 1.3); this.hold(this.m[i]!, 0.8 * i); } }
        return;
      case 'lead':
        this.startAll(dt);
        if (p.mps > 0) return;
        // in the middle of the road, and it looks at who is there
        this.face(p, w.px, w.pz, dt, 0.8); p.nodTo = -0.05; this.left = 1.6; this.mood = 'over'; this.next = 1; w.sound('warn', p.x, p.z, p.species ?? this.species);
        return;
      case 'over':
        this.startAll(dt); this.face(p, w.px, w.pz, dt, 0.8); p.nodTo = -0.05;
        if (this.left > 0) return;
        if (this.next < this.m.length - 1) { this.to(this.m[this.next]!, 6.4 + this.next * 1.2, -1.5 + this.next * 0.7, 2.1); this.hop(this.m[this.next]!); this.next++; this.left = 1.5; return; }
        // the last one comes as far as the middle and stops for something in the dust
        this.to(last, -1.5, 1.35, 1.5); this.mood = 'last'; this.left = 6.4;
        return;
      case 'last':
        if (last.mps === 0) { last.nodTo = 0.2 + 0.12 * Math.sin(this.t * 7); if (this.left < 3) this.face(p, last.x, last.z, dt); else this.face(p, w.px, w.pz, dt, 0.8); if (this.left < 2) p.nodTo = 0.22 * Math.max(0, Math.sin(this.left * 8)); }
        if (this.left < 0) { this.hop(last); this.to(last, 9.4, 0.6, 4.4); this.mood = 'follow'; this.left = 1.2; }
        return;
      case 'follow': if (this.left < 0 && this.left > -1) { this.to(p, 8.2, 0, 1.3); this.left = -2; } else if (this.left < -2 && p.mps === 0) this.mood = 'graze'; return;
      case 'hurry': if (this.m.every((m) => m.mps === 0)) this.mood = 'graze'; return;
      case 'graze':
        for (let i = 0; i < this.m.length; i++) { const m = this.m[i]!; if (m.mps > 0) continue; m.wait -= dt; m.nodTo = Math.sin(this.t * 1.5 + i * 2) > -0.3 ? 0.26 : 0; if (m.wait < 0) { m.wait = this.between(4, 9); this.to(m, 10 + this.rnd() * 5, (this.rnd() - 0.5) * 7, MOVE.walk); } }
        if (this.near < this.wary(w)) for (const m of this.m) if (m.mps === 0) this.bolt(m, w.px, w.pz, 13, (this.rnd() - 0.5) * 0.5, MOVE.run, w);
        return;
      default:
    }
  }
  private startAll(dt: number): void { for (let i = 1; i < this.m.length; i++) this.start(this.m[i]!, dt); }
}

/** Round each other, a lunge, a step back, until one of them has had enough and bows. */
export class Duel extends Sight {
  mood: 'circle' | 'strike' | 'bow' | 'leave' | 'look' = 'circle';
  private a = 0; private left = 3; private blows = 0; private turnOf = 0; private r: number; private from: 'circle' | 'bow' = 'circle';
  constructor(sp: SpeciesDef, at: Meadow, seed: number, land: Habitat) {
    super('duel', sp.id, sp, 2, at.x, at.z, seed, land);
    this.r = 1.3 + sp.heightM * 0.95; this.a = this.rnd() * 6; this.lay(99);
    // two old ones, as big as they get
    this.m[0]!.size = Math.max(1.3, 0.95 / sp.heightM); this.m[1]!.size = this.m[0]!.size * 0.93;
  }
  private lay(most: number): void { for (let i = 0; i < 2; i++) { const a = this.a + i * Math.PI; this.glide(this.m[i]!, this.hx + Math.sin(a) * this.r, this.hz + Math.cos(a) * this.r, most); } }

  protected think(dt: number, w: WildWorld): void {
    this.left -= dt;
    const p = this.m[0]!; const q = this.m[1]!;
    if (this.mood !== 'leave' && this.near < this.wary(w, 0.5)) {
      if (w.pace > 5) { this.mood = 'leave'; this.left = 20; for (const m of this.m) this.bolt(m, w.px, w.pz, 16, (this.rnd() - 0.5) * 0.3, MOVE.run, w); return; }
      if (this.mood !== 'look') { this.from = this.mood === 'bow' ? 'bow' : 'circle'; this.mood = 'look'; this.left = 2.5; }
    }
    switch (this.mood) {
      case 'look': for (const m of this.m) this.face(m, w.px, w.pz, dt); if (this.left < 0) { this.mood = this.from; this.left = 1.2; this.trust = Math.max(this.trust, 0.9); } return;
      case 'circle':
        this.a += dt * 0.62; this.lay(dt * 3);
        this.face(p, q.x, q.z, dt, 2); this.face(q, p.x, p.z, dt, 2); p.crouchTo = q.crouchTo = 0.08; p.nodTo = q.nodTo = 0.06;
        if (this.left > 0) return;
        if (this.blows >= 6 && this.watched) { this.mood = 'bow'; this.left = 3.6; return; }
        this.mood = 'strike'; this.left = 1.05; this.play(this.m[this.turnOf]!, 'windup', 260); if (this.near < 40) w.sound('pounce', this.cx, this.cz, this.species);
        return;
      case 'strike': {
        const f = this.m[this.turnOf]!; const g = this.m[1 - this.turnOf]!; const was = this.left + dt;
        this.face(f, g.x, g.z, dt, 2); this.face(g, f.x, f.z, dt, 2);
        if (was > 0.78 && this.left <= 0.78) this.play(f, 'lunge', 480);
        if (was > 0.5 && this.left <= 0.5) { this.play(g, 'recoil', 460); if (this.watched) { this.blows++; w.sound('rustle', g.x, g.z, this.species); } }
        const fx = this.hx + Math.sin(this.a + this.turnOf * Math.PI) * this.r; const fz = this.hz + Math.cos(this.a + this.turnOf * Math.PI) * this.r; const s = Math.sin(Math.min(1, Math.max(0, (0.85 - this.left) / 0.85)) * Math.PI);
        const in62 = 0.62 * s; f.x = fx * (1 - in62) + this.hx * in62; f.z = fz * (1 - in62) + this.hz * in62;
        const o = this.left < 0.5 ? Math.sin((1 - this.left / 0.5) * Math.PI) * 0.45 : 0; const gx = this.hx - Math.sin(this.a + this.turnOf * Math.PI) * (this.r + o); const gz = this.hz - Math.cos(this.a + this.turnOf * Math.PI) * (this.r + o);
        this.glide(g, gx, gz, dt * 5);
        if (this.left <= 0) { this.mood = 'circle'; this.left = this.between(1.1, 2.6); this.turnOf = this.rnd() < 0.68 ? 1 - this.turnOf : this.turnOf; }
        return;
      }
      case 'bow':
        this.face(p, q.x, q.z, dt); this.face(q, p.x, p.z, dt); p.crouchTo = 0; q.crouchTo = this.left < 3 ? 0.16 : 0.05; q.nodTo = this.left < 3 && this.left > 0.8 ? 0.42 : 0.05; p.nodTo = this.left < 1.9 && this.left > 1.2 ? 0.2 : 0;
        if (this.left > 0) return;
        this.play(p, 'celebrate', 800); this.mood = 'leave'; this.left = 22;
        { const y = Math.atan2(this.hx - w.px, this.hz - w.pz) + 0.7; for (let k = 0; k < 8; k++) { const a = y + k * 0.8; const x = this.hx + Math.sin(a) * 17; const z = this.hz + Math.cos(a) * 17; if (!w.passable(x, z) || w.onWater(x, z) || !w.passable((x + this.hx) / 2, (z + this.hz) / 2)) continue; this.send(p, x, z, 1.15); this.send(q, x + Math.cos(a) * this.gap, z - Math.sin(a) * this.gap, 1.12); break; } }
        return;
      case 'leave': for (let i = 0; i < 2; i++) { const m = this.m[i]!; if (m.mps === 0) { m.crouchTo = 0.2; m.nodTo = 0.03; } } return;
      default:
    }
  }
}

/** Three in the wet, round and round. */
export class RainDance extends Sight {
  mood: 'dance' | 'look' | 'flee' = 'dance';
  private a = 0; private left = 0; private way = 1; private beat = 0; private readonly r: number;
  constructor(sp: SpeciesDef, at: Meadow, seed: number, land: Habitat) {
    super('raindance', sp.id, sp, 4, at.x, at.z, seed, land); this.r = 1.15 + sp.heightM * 1.5;
    this.m.forEach((m, i) => { m.size = Math.max(1, 0.55 / sp.heightM); const b = (i * Math.PI) / 2; m.x = at.x + Math.sin(b) * this.r; m.z = at.z + Math.cos(b) * this.r; });
  }
  protected think(dt: number, w: WildWorld): void {
    this.left -= dt; const r = this.wary(w, 0.6);
    if (this.mood !== 'flee' && this.near < r) { if (w.pace > 5) { this.mood = 'flee'; this.left = 9; for (const m of this.m) this.bolt(m, w.px, w.pz, 14, (this.rnd() - 0.5) * 0.6, MOVE.run, w); return; } if (this.mood !== 'look') { this.mood = 'look'; this.left = 2.2; } }
    if (this.mood === 'flee') { if (this.left < 0) { this.mood = 'dance'; for (const m of this.m) this.stop(m); } return; }
    if (this.mood === 'look') { for (const m of this.m) this.face(m, w.px, w.pz, dt); if (this.left < 0) { this.mood = 'dance'; this.trust = 1; } return; }
    this.a += dt * this.way * 1.25;
    // every eighth step they all turn round and go the other way
    const beat = Math.floor(this.t * 1.9); if (beat !== this.beat) { this.beat = beat; if (beat % 8 === 0) this.way = -this.way; if (this.near < 30) w.sound('splash', this.m[beat % 4]!.x, this.m[beat % 4]!.z, this.species); }
    const wide = this.r * (1 + 0.22 * Math.sin(this.t * 0.75));
    for (let i = 0; i < this.m.length; i++) {
      const m = this.m[i]!; const b = this.a + (i * Math.PI * 2) / this.m.length; const x = this.hx + Math.sin(b) * wide; const z = this.hz + Math.cos(b) * wide;
      if (w.passable(x, z)) this.glide(m, x, z, dt * 4.5);
      this.turn(m, i === (Math.floor(this.t / 2.1) % this.m.length) ? m.yaw + 2 : b + (Math.PI / 2) * this.way, dt, 1.6);
      m.nodTo = 0.14 * Math.sin(this.t * 6 + i); if (m.hop <= 0 && (beat + i) % 2 === 0) this.hop(m);
    }
  }
}

/** One behind the other along the road, each with its light, past whoever stands there. Somebody who runs at them sees the lights go out. */
export class Procession extends Sight {
  mood: 'walk' | 'out' = 'walk';
  private at: number; private fade = 0; private readonly way: number; private readonly line: Habitat['line']; private readonly len: number[] = [0]; private off = 1.15;
  /** `lead`: the evolved form goes ahead of its young; that one goes on foot, and carries lamps: only a shimmer on the skin. The others drift a hand above
   *  the road and glow themselves. */
  constructor(sp: SpeciesDef, from: number, way: number, seed: number, land: Habitat, private readonly lead: string | null = null) {
    super('procession', sp.id, sp, 6, land.line[from]![0], land.line[from]![1], seed, land);
    this.line = land.line; this.way = way; if (lead !== null) this.m[0]!.species = lead;
    for (let i = 1; i < this.line.length; i++) this.len.push(this.len[i - 1]! + Math.hypot(this.line[i]![0] - this.line[i - 1]![0], this.line[i]![1] - this.line[i - 1]![1]));
    this.at = this.len[from]!; this.seat(1);
  }
  private seat(dt: number): void {
    const gap = 1.25 + this.sp.heightM * 0.9; const total = this.len[this.len.length - 1]!;
    for (let i = 0; i < this.m.length; i++) {
      const m = this.m[i]!; const s = Math.min(total - 1, Math.max(1, this.at - this.way * (i * gap + (i > 0 && this.lead !== null ? 0.7 : 0)))); let k = 1; while (k < this.len.length - 1 && this.len[k]! < s) k++;
      const a = this.line[k - 1]!; const b = this.line[k]!; const u = (s - this.len[k - 1]!) / Math.max(1e-6, this.len[k]! - this.len[k - 1]!); const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const ox = (-(b[1] - a[1]) / l) * this.off; const oz = ((b[0] - a[0]) / l) * this.off;
      m.x = a[0] + (b[0] - a[0]) * u + ox; m.z = a[1] + (b[1] - a[1]) * u + oz;
      this.turn(m, Math.atan2((b[0] - a[0]) * this.way, (b[1] - a[1]) * this.way), dt, 1);
      m.lift = this.lead !== null ? 0 : 0.12 + 0.07 * Math.sin(this.t * 1.7 + i * 0.9); m.nodTo = 0.05 * Math.sin(this.t * 0.8 + i); m.lit = (this.lead !== null ? 0.28 : 1) * Math.max(0, 1 - this.fade * 1.4) * (0.82 + 0.18 * Math.sin(this.t * 2.3 + i * 1.7)); m.size = Math.max(0.02, (1 - this.fade) * (i === 0 && this.lead !== null ? 1 : Math.max(1.1, 0.6 / this.sp.heightM)));
      m.flying = this.lead === null;
    }
  }
  protected think(dt: number, w: WildWorld): void {
    if (this.mood === 'walk' && this.near < 7 && w.pace > 5) { this.mood = 'out'; w.sound('rustle', this.cx, this.cz, this.species); }
    if (this.mood === 'out') { this.fade = Math.min(1, this.fade + dt * 1.1); if (this.fade >= 1) this.over = true; }
    // on the side of the road the trainer is not
    const first = this.m[0]!; const want = this.across(first, w); this.off += (want - this.off) * Math.min(1, dt * 0.9);
    this.at += this.way * dt * 1.15 * (this.near < 40 ? 1 : 0.6); this.seat(dt);
    const total = this.len[this.len.length - 1]!; if (this.at < 12 || this.at > total - 12) this.mood = 'out';
  }
  private across(m: Member, w: WildWorld): number {
    if (this.near > 9) return this.off > 0 ? 1.15 : -1.15;
    const y = this.way > 0 ? m.yaw : m.yaw + Math.PI; const side = (w.px - m.x) * -Math.cos(y) + (w.pz - m.z) * Math.sin(y) + this.off;
    return side > 0 ? -1.6 : 1.6;
  }
}

/** The white serpent, high over the road; its shadow goes over the ground first (render `SkyShadow`). */
export class Serpent extends Sight {
  readonly mood = 'over';
  /** its shadow: middle, heading, strength */
  readonly shadow = { x: 0, z: 0, yaw: 0, k: 0 };
  private u = 0; private readonly ux: number; private readonly uz: number;
  /** how far behind the trainer it comes from, how far it goes in all (m); its size next to the one that waits at the shrine */
  static readonly BACK = 40; static readonly LONG = 190; static readonly SIZE = 2.2;
  constructor(sp: SpeciesDef, px: number, pz: number, lx: number, lz: number, seed: number, land: Habitat) {
    super('serpent', sp.id, sp, 1, px, pz, seed, land);
    // from behind the trainer's shoulder, out over the road ahead
    const a = Math.atan2(lx, lz) + (this.rnd() < 0.5 ? -1 : 1) * this.between(0.06, 0.16); this.ux = Math.sin(a); this.uz = Math.cos(a);
    const m = this.m[0]!; m.size = Serpent.SIZE; m.flying = true; m.yaw = a; this.shadow.yaw = a; this.hx = px - this.ux * Serpent.BACK; this.hz = pz - this.uz * Serpent.BACK; this.fly();
  }
  private fly(): void {
    const m = this.m[0]!; const s = this.u * Serpent.LONG; const past = s - Serpent.BACK;
    // high over their heads, then down between the crowns of the trees: the lens behind a trainer has no more than 8 degrees of sky. Then away
    const down = Math.min(1, Math.max(0, past / 62)); const up = Math.max(0, past - 104) / 46;
    m.x = this.hx + this.ux * s; m.z = this.hz + this.uz * s; m.lift = 17 - 11.6 * down * down * (3 - 2 * down) + 12 * up * up + 0.9 * Math.sin(this.u * 15); m.nodTo = -0.1 * Math.cos(this.u * 15);
    // the light comes from behind it: the shadow runs ahead
    this.shadow.x = m.x + this.ux * 10; this.shadow.z = m.z + this.uz * 10; this.shadow.k = Math.min(1, this.u * 9, (1 - this.u) * 4);
  }
  protected think(dt: number, w: WildWorld): void {
    if (this.u === 0) w.sound('wings', w.px, w.pz, this.species);
    const past = this.u * Serpent.LONG - Serpent.BACK;
    this.u = Math.min(1, this.u + (dt * (past > 55 && past < 118 ? 11 : 16.5)) / Serpent.LONG); this.fly(); if (this.u >= 1) this.over = true;
  }
}

/** The sight `s` begun near the trainer, or null when there is no good place for it. */
export function stage(s: SightDef, zoneId: string, w: WildWorld, land: Habitat, sp: (id: string) => SpeciesDef | undefined, seed: number, unseen: (x: number, z: number) => boolean): Sight | null {
  const c = s.cast[zoneId as keyof typeof s.cast]; const def = c === undefined ? undefined : sp(c.species);
  if (c === undefined || def === undefined) return null;
  const ahead = (x: number, z: number): number | null => { const dx = x - w.px; const dz = z - w.pz; const d = Math.hypot(dx, dz); return d < SIGHT.aheadM[0] || d > SIGHT.aheadM[1] || (dx * w.lookX + dz * w.lookZ) / d < 0.3 ? null : Math.abs(d - 42) + (unseen(x, z) ? 0 : 6); };
  const pick = <T extends { readonly x: number; readonly z: number }>(l: readonly T[], good: (p: T) => number = () => 0): T | null => { let b: T | null = null; let bs = Infinity; for (const p of l) { const q = ahead(p.x, p.z); if (q !== null && q + good(p) < bs) { bs = q + good(p); b = p; } } return b; };
  switch (s.id) {
    case 'crossing': { const at = pick(land.road); return at === null ? null : new Crossing(def, c.lead ?? null, at, seed % 2 === 0 ? 1 : -1, seed, land); }
    case 'duel': { const at = pick(land.meadows, (m) => m.main * 1.8); return at === null ? null : new Duel(def, at, seed, land); }
    case 'raindance': { const at = pick(land.meadows, (m) => m.main * 1.8); return at === null ? null : new RainDance(def, at, seed, land); }
    case 'procession': {
      let k = -1; let bs = Infinity; land.line.forEach(([x, z], i) => { if (i < 6 || i > land.line.length - 7) return; const q = ahead(x, z); if (q !== null && q < bs) { bs = q; k = i; } });
      if (k < 0) return null;
      // toward the trainer
      const a = land.line[k - 1]!; const b = land.line[k + 1]!; return new Procession(def, k, (b[0] - a[0]) * (w.px - land.line[k]![0]) + (b[1] - a[1]) * (w.pz - land.line[k]![1]) > 0 ? 1 : -1, seed, land, c.lead ?? null);
    }
    case 'serpent': return new Serpent(def, w.px, w.pz, w.lookX, w.lookZ, seed, land);
  }
}
