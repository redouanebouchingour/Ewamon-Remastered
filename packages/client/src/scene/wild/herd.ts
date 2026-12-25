/**
 * A herd (client IMPLEMENTATION-NOTES "Wild lives"): heads down over the grass, moving on together when the first one does, in a line to the
 * water at the ends of the day, in the sun at noon, close under a tree in the rain, in a huddle at night. One of them does not eat: it stands at
 * the edge and looks round. When somebody comes it sees them first, calls, and every head comes up a moment later; come closer and they are gone,
 * stop at a distance and look back. Whoever waits, or creeps, gets near. For a trainer who walks with one of their own family, one comes over.
 */
import type { SpeciesDef } from '@ewa/core';
import { clearWay } from './habitat';
import type { Habitat, Shore, Tree } from './habitat';
import { MOVE, WildGroup, asleepAt } from './group';
import type { Member, WildWorld } from './group';
import { WARY } from './wary';

export type HerdAct = 'graze' | 'drink' | 'bask' | 'shelter' | 'sleep';
export const HERD = Object.freeze({
  /** how far they wander from their place, look for water and for a tree (m) */
  roamM: 9, waterM: 38, treeM: 20,
  /** seconds between moving on, at the water, of one's watch, looking back after a flight */
  moveS: [15, 28] as const, drinkS: [16, 26] as const, watchS: [18, 30] as const, lookBackS: 4.5,
  runM: [14, 19] as const,
  /** one comes to say hello to its own kind within this (m), once in this (s) */
  helloM: 9.5, helloS: 38,
  /** the lookout's whistle (its clip `idle_whistle`): how long it takes, when it sounds and the young duck, for how long they do (s) */
  hailS: 5, hailAt: 2.5, duckMs: 1700,
});

export class Herd extends WildGroup {
  mood: 'calm' | 'alert' | 'flee' | 'back' = 'calm';
  act: HerdAct = 'graze';
  /** who keeps watch */
  watch = 0;
  /** who is over at the trainer's Ewamon (−1 nobody) */
  guest = -1;
  private gx: number; private gz: number;
  private until = 0; private watchFor = 0; private moodT = 0;
  private readonly shore: Shore | null; private readonly tree: Tree | null;
  private helloIn = 6; private helloT = 0;
  private aside = 0;
  /** seconds into the whistle (−1: nobody whistles), and where whoever it is about is */
  private hailT = -1; private hailX = 0; private hailZ = 0;

  /** `lead`: the grown one among them. It is the last of the herd and keeps the watch for good. */
  constructor(species: string, sp: SpeciesDef, count: number, hx: number, hz: number, seed: number, land: Habitat, private readonly hours: string | null, readonly lead: SpeciesDef | null = null) {
    super('herd', species, sp, count, hx, hz, seed, land);
    this.gx = hx; this.gz = hz;
    this.shore = nearest(land.shores, hx, hz, HERD.waterM);
    this.tree = nearest(land.trees, hx, hz, HERD.treeM);
    this.watch = count - 1;
    // no two alike: the one that goes first is the biggest, the next to last has some growing to do
    this.m.forEach((m, i) => { m.size = this.grown * (i === 0 ? 1.28 : i === count - 2 ? 0.86 : this.between(1, 1.2)); });
    if (lead !== null) { const m = this.m[count - 1]!; m.species = lead.id; m.size = 1; }
    this.until = this.between(4, 14);
    this.watchFor = this.between(HERD.watchS[0], HERD.watchS[1]);
  }

  /** Somebody starts the climb at (x, z): the lookout boils, the lid rattles, it whistles, and the young are in their mugs. False: not now. */
  hail(x: number, z: number): boolean {
    if (this.lead === null || this.hailT >= 0 || this.mood === 'flee' || this.mood === 'back') return false;
    this.hailT = 0; this.hailX = x; this.hailZ = z;
    const s = this.m[this.watch]!; this.stop(s); s.clip = 'idle_whistle';
    return true;
  }
  get hailing(): boolean { return this.hailT >= 0; }
  private whistle(dt: number, w: WildWorld): void {
    const was = this.hailT; this.hailT += dt; const s = this.m[this.watch]!;
    s.nodTo = 0; s.crouchTo = 0; this.stop(s); this.face(s, this.hailX, this.hailZ, dt, 0.5);
    if (was < HERD.hailAt && this.hailT >= HERD.hailAt) {
      w.sound('whistle', s.x, s.z, s.species ?? this.species);
      for (let i = 0; i < this.m.length; i++) { const m = this.m[i]!; if (i === this.watch || i === this.guest) continue; this.stop(m); this.play(m, 'recoil', HERD.duckMs + this.rnd() * 500); m.wait = HERD.duckMs / 1000 + this.rnd(); }
    }
    if (this.hailT >= HERD.hailS) this.hailT = -1;
  }

  /** A hunter rushes them from (x, z): everybody their own way. */
  scare(x: number, z: number, w: WildWorld): void { this.run(x, z, 0.9, w); }
  get isUp(): boolean { return this.mood !== 'calm'; }
  get wet(): boolean { return this.sp.types.includes('Water'); }

  protected think(dt: number, w: WildWorld): void {
    this.moodT += dt; this.helloIn -= dt; this.aside -= dt;
    const asleep = this.act === 'sleep' && this.mood === 'calm';
    const r = this.wary(w, asleep ? 0.75 : 1);
    if (this.mood !== 'flee' && this.near < r) { this.run(w.px, w.pz, 0.28, w); return; }
    if (this.hailT >= 0) this.whistle(dt, w);
    switch (this.mood) {
      case 'flee': {
        let moving = false; for (let i = 0; i < this.m.length; i++) { const m = this.m[i]!; this.start(m, dt); if (m.mps > 0 || m.later > 0) moving = true; }
        if (!moving || this.moodT > 5) { this.mood = 'back'; this.moodT = 0; }
        return;
      }
      case 'back':
        // where they stopped they turn round and look
        for (let i = 0; i < this.m.length; i++) { const m = this.m[i]!; m.nodTo = -0.04; this.face(m, w.px, w.pz, dt); }
        if (this.near < r * 1.15) { this.run(w.px, w.pz, 0.28, w); return; }
        if (this.moodT > HERD.lookBackS) {
          this.mood = 'calm'; this.moodT = 0;
          // home again once nobody stands in the way
          const free = Math.hypot(w.px - this.hx, w.pz - this.hz) > 15;
          this.settle('graze', free ? this.hx : this.cx, free ? this.hz : this.cz, 1.6);
          this.until = this.between(9, 16);
        }
        return;
      case 'alert':
        this.lookUp(dt, w);
        if (this.near > r * WARY.noticeK * 1.12 || this.moodT > 7 + this.trust * -3) { this.mood = 'calm'; this.moodT = 0; this.aside = 9; for (let i = 0; i < this.m.length; i++) this.m[i]!.wait = i * 0.35 + this.rnd(); }
        return;
      default:
    }
    if (!asleep && this.guest < 0 && this.aside <= 0 && this.hailT < 0 && this.near < r * WARY.noticeK && this.bond !== 'kin') { this.up(w); return; }
    this.hello(dt, w, r);
    this.live(dt, w);
  }

  // ---- when somebody comes ----

  private up(w: WildWorld): void {
    this.mood = 'alert'; this.moodT = 0;
    const s = this.m[this.watch]!;
    for (let i = 0; i < this.m.length; i++) { const m = this.m[i]!; this.stop(m); m.wait = i === this.watch ? 0 : 0.35 + this.rnd() * 0.75; }
    w.sound('warn', s.x, s.z, s.species ?? this.species);
  }
  private lookUp(dt: number, w: WildWorld): void {
    for (let i = 0; i < this.m.length; i++) { const m = this.m[i]!; m.wait -= dt; if (m.wait > 0) continue; m.nodTo = -0.05; m.crouchTo = 0; this.face(m, w.px, w.pz, dt, 1.6); }
    if (this.moodT < 0.2) this.hop(this.m[this.watch]!);
  }
  private run(x: number, z: number, scatter: number, w: WildWorld): void {
    if (this.mood === 'flee' && this.moodT < 1.2) return;
    this.mood = 'flee'; this.moodT = 0; this.trust = 0; this.guest = -1; this.hailT = -1;
    const lean = this.between(-0.35, 0.35);
    // the last flight's goal is no reason to stand still: who is cornered presses itself to the ground
    for (let i = 0; i < this.m.length; i++) {
      const m = this.m[i]!; const go = this.bolt(m, x, z, this.between(HERD.runM[0], HERD.runM[1]), lean + (this.rnd() - 0.5) * 2 * scatter, MOVE.run * (0.92 + this.rnd() * 0.25), w);
      if (!go) { this.stop(m); m.crouchTo = 0.24; m.wait = 0; continue; }
      this.hold(m, Math.min(0.5, Math.hypot(m.x - x, m.z - z) * 0.03) * this.rnd()); m.crouch = 0; m.nod = 0;
    }
    w.sound('run', this.cx, this.cz, this.species);
  }

  // ---- a day ----

  private live(dt: number, w: WildWorld): void {
    this.until -= dt; this.watchFor -= dt;
    // nobody moves on without the one that is saying hello
    if (this.guest >= 0 || this.hailT >= 0) this.until = Math.max(this.until, 2.5);
    if (this.watchFor <= 0 && this.lead === null) { this.watchFor = this.between(HERD.watchS[0], HERD.watchS[1]); const was = this.m[this.watch]!; this.watch = (this.watch + 1) % this.m.length; was.wait = 0; this.post(); }
    const act = this.should(w);
    if (act !== this.act || this.until <= 0) this.next(act, w);
    for (let i = 0; i < this.m.length; i++) {
      if (i === this.guest || (i === this.watch && this.hailT >= 0)) continue;
      const m = this.m[i]!;
      this.start(m, dt);
      if (m.mps > 0 || m.later > 0) continue;
      if (i === this.watch && this.act !== 'drink' && this.act !== 'shelter') { this.lookout(m, dt); continue; }
      m.wait -= dt;
      switch (this.act) {
        case 'graze':
          // down, a tug, up for a moment
          m.nodTo = Math.sin(this.t * 1.7 + i * 1.9) > -0.6 ? 0.27 + 0.035 * Math.sin(this.t * 8.5 + i) : 0.02;
          if (m.wait <= 0) { m.wait = this.between(4, 10); const a = this.rnd() * Math.PI * 2; const d = this.between(0.6, 1.5); const x = m.x + Math.sin(a) * d; const z = m.z + Math.cos(a) * d; if (Math.hypot(x - this.gx, z - this.gz) < 1.6 + this.gap * 2.4) this.send(m, x, z, MOVE.walk * 0.7); }
          break;
        case 'drink': if (this.shore !== null) this.turn(m, this.shore.yaw, dt); m.nodTo = Math.sin(this.t * 1.1 + i * 1.3) > -0.45 ? 0.36 + 0.03 * Math.sin(this.t * 6 + i) : -0.02; break;
        case 'bask': m.crouchTo = 0.2 + 0.012 * Math.sin(this.t * 1.5 + i); m.nodTo = Math.sin(this.t * 0.23 + i * 2.1) > 0.75 ? -0.05 : 0.04; break;
        case 'sleep': m.crouchTo = 0.26 + 0.016 * Math.sin(this.t * 1.35 + i * 0.7); m.nodTo = 0.06; break;
        // a shiver now and then
        case 'shelter': m.crouchTo = 0.07; m.nodTo = Math.sin(this.t * 0.9 + i * 2) > 0.8 ? 0.03 * Math.sin(this.t * 42) : 0.08; if (this.tree !== null) this.turn(m, Math.atan2(m.x - this.tree.x, m.z - this.tree.z), dt, 0.6); break;
      }
    }
  }

  private lookout(m: Member, dt: number): void {
    m.nodTo = -0.05; m.crouchTo = 0;
    const out = Math.atan2(m.x - this.gx, m.z - this.gz);
    this.turn(m, out + Math.sin(this.t * 0.42 + this.watch) * 1.25, dt, 0.35);
  }

  private should(w: WildWorld): HerdAct {
    if ((w.weather === 'rain' && !this.wet) || w.weather === 'hail' || w.weather === 'sand') return this.tree === null ? 'graze' : 'shelter';
    if (asleepAt(this.sp, this.hours, w.hour)) return 'sleep';
    if (this.act === 'drink' && this.until > 0) return 'drink';
    if (this.act === 'bask' && this.until > 0 && w.hour < 15) return 'bask';
    return this.act === 'graze' || this.until <= 0 ? 'graze' : this.act === 'drink' || this.act === 'bask' ? this.act : 'graze';
  }

  private next(act: HerdAct, w: WildWorld): void {
    if (this.near < 22 && act !== 'sleep') w.sound('stir', this.cx, this.cz, this.species);
    if (act === 'shelter' || act === 'sleep') {
      this.until = 60;
      if (this.act === act) return;
      const at = this.tree;
      if (at === null) this.settle(act, this.hx, this.hz, MOVE.walk);
      else {
        // on the side away from the road for the night, any side in the rain; round the trunk either way
        const a = Math.atan2(this.hx - at.x, this.hz - at.z); const d = at.r + this.gap * (act === 'sleep' ? 1.5 : 1.1);
        this.settle(act, at.x + Math.sin(a) * d, at.z + Math.cos(a) * d, act === 'shelter' ? MOVE.trot : MOVE.walk);
      }
      return;
    }
    const roll = this.rnd(); const cool = (w.hour >= 5.5 && w.hour < 9) || (w.hour >= 17 && w.hour < 20.6);
    if (this.shore !== null && this.act !== 'drink' && roll < (cool ? 0.6 : 0.25) && clearWay((x, z) => w.passable(x, z), (x, z) => w.onWater(x, z), this.cx, this.cz, this.shore.x, this.shore.z)) {
      this.until = this.between(HERD.drinkS[0], HERD.drinkS[1]) + Math.hypot(this.cx - this.shore.x, this.cz - this.shore.z) / MOVE.walk;
      this.settle('drink', this.shore.x, this.shore.z, MOVE.walk * 1.15);
      return;
    }
    if (w.hour > 11.4 && w.hour < 14.4 && this.act !== 'bask' && (w.weather === 'none' || w.weather === 'sun') && roll > (w.weather === 'sun' ? 0.3 : 0.55)) { this.until = this.between(26, 44); this.settle('bask', this.gx, this.gz, MOVE.walk); return; }
    this.until = this.between(HERD.moveS[0], HERD.moveS[1]);
    for (let k = 0; k < 6; k++) {
      const a = this.rnd() * Math.PI * 2; const d = HERD.roamM * Math.sqrt(this.rnd()); const x = this.hx + Math.sin(a) * d; const z = this.hz + Math.cos(a) * d;
      if (Math.hypot(x - this.gx, z - this.gz) < 3.5 || !w.passable(x, z) || w.onWater(x, z) || !w.passable((x + this.cx) / 2, (z + this.cz) / 2)) continue;
      this.settle('graze', x, z, MOVE.walk);
      return;
    }
    this.act = 'graze';
  }

  /** They go and be somewhere, one after the other, the first one first. */
  private settle(act: HerdAct, x: number, z: number, mps: number): void {
    this.act = act; this.gx = x; this.gz = z;
    for (let i = 0; i < this.m.length; i++) {
      if (i === this.guest) continue;
      const m = this.m[i]!; this.slot(i, act);
      this.send(m, _s.x, _s.z, mps * (0.92 + this.rnd() * 0.2));
      this.hold(m, i === 0 ? 0 : 0.3 + i * 0.4 + this.rnd() * 0.5);
    }
  }
  /** Whose turn it is goes to the edge. */
  private post(): void { if (this.act === 'drink' || this.act === 'shelter') return; const m = this.m[this.watch]!; this.slot(this.watch, this.act); this.send(m, _s.x, _s.z, MOVE.walk); }

  /** Where the `i`th stands about (gx, gz). */
  private slot(i: number, act: HerdAct): void {
    const g = this.gap; const s = _s;
    if (act === 'drink' && this.shore !== null) {
      const side = (i % 2 === 0 ? 1 : -1) * Math.ceil(i / 2) * g * 0.95; const y = this.shore.yaw;
      s.x = this.gx + Math.cos(y) * side - Math.sin(y) * 0.1 * (i % 3); s.z = this.gz - Math.sin(y) * side - Math.cos(y) * 0.1 * (i % 3);
      return;
    }
    if (i === this.watch && act !== 'shelter') { const a = Math.atan2(this.gx - this.hx, this.gz - this.hz) + this.t * 0.7; const d = g * 2.1 + 1.1; s.x = this.gx + Math.sin(a) * d; s.z = this.gz + Math.cos(a) * d; return; }
    const tight = act === 'sleep' ? 0.62 : act === 'shelter' ? 0.7 : 1; const a = i * 2.39996 + 0.7; const d = g * (0.35 + 0.72 * Math.sqrt(i)) * tight * (act === 'graze' ? 1.25 : 1);
    s.x = this.gx + Math.sin(a) * d; s.z = this.gz + Math.cos(a) * d;
  }

  // ---- one of their own ----

  /** To the trainer's Ewamon, nose to nose, a hop, and back. */
  private hello(dt: number, w: WildWorld, r: number): void {
    if (this.guest < 0) {
      if (this.bond !== 'kin' || this.helloIn > 0 || this.act === 'sleep' || w.pace > 4.8 || !Number.isFinite(w.fx) || this.near > HERD.helloM || this.near < r) return;
      let best = -1; let bd = Infinity;
      for (let i = 0; i < this.m.length; i++) { const d = Math.hypot(this.m[i]!.x - w.fx, this.m[i]!.z - w.fz); if (i !== this.watch && d < bd) { bd = d; best = i; } }
      this.guest = best; this.helloT = 0;
    }
    const m = this.m[this.guest];
    if (m === undefined) { this.guest = -1; return; }
    this.helloT += dt; m.wait = 0;
    const d = Math.hypot(m.x - w.fx, m.z - w.fz); const at = 0.55 + this.sp.heightM * 0.9;
    if (this.helloT > 13 || w.pace > 5 || d > 16 || !Number.isFinite(w.fx)) { this.helloIn = HERD.helloS; const i = this.guest; this.guest = -1; this.slot(i, this.act); this.send(m, _s.x, _s.z, MOVE.trot); return; }
    if (d > at + 0.35) { this.send(m, w.fx + ((m.x - w.fx) / d) * at, w.fz + ((m.z - w.fz) / d) * at, d > 4 ? MOVE.trot : MOVE.walk * 1.5); return; }
    this.stop(m); this.face(m, w.fx, w.fz, dt);
    m.nodTo = 0.12 + 0.1 * Math.sin(this.helloT * 5);
    if (this.helloT > 6 && m.hop <= 0 && Math.sin(this.helloT * 2.6) > 0.94) this.hop(m);
  }
}

const _s = { x: 0, z: 0 };
export function nearest<T extends { readonly x: number; readonly z: number }>(l: readonly T[], x: number, z: number, within: number): T | null {
  let best: T | null = null; let bd = within;
  for (const p of l) { const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; best = p; } }
  return best;
}
