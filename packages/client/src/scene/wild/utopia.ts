/**
 * Ewa Utopia seen from a height (client IMPLEMENTATION-NOTES "Wild lives"): fliers that circle over a region and take a flying trainer along for a
 * while, and herds that run its trails. The roaming ones of the server are who can be met and caught; these are what moves in the distance and
 * says where they live. Content's `UTOPIA_SOAR` and `UTOPIA_RUN` say who and where. Pure and seeded; a step allocates nothing.
 */
import { UTOPIA_RUN, UTOPIA_SOAR, utopiaOut } from '@ewa/content';
import type { UtopiaRun, UtopiaSoar } from '@ewa/content';
import type { SpeciesDef } from '@ewa/core';
import { species as speciesDef } from '../../data/content';
import type { Habitat } from './habitat';
import { WildGroup } from './group';
import type { Member, WildWorld } from './group';

export const SOAR = Object.freeze({
  mps: 7.5, bigM: 1.9,
  /** they come along with a flier this near, for so long, and then leave them be for so long (m, s) */
  joinM: 42, withS: [16, 26] as const, restS: 30,
  /** beside and above the one they fly with, never before the lens (m) */
  sideM: 5.5, rowM: 2.6,
  /** the fastest they catch up (m/s) */
  chaseMps: 26,
});
export const RUN = Object.freeze({ mps: 6.4, laneM: 1.15, rowM: 2.3, shyM: 11, sideM: 5, restS: [9, 20] as const });
export const UTOPIA_LIVE_M = 200;

const NOWHERE: Habitat = { meadows: [], trees: [], shores: [], clear: () => true } as unknown as Habitat;
const ease = (k: number): number => k * k * (3 - 2 * k);

/** Circling, a little apart and at heights of their own; `up` is over the ground below them. */
export class Soar extends WildGroup {
  mood: 'soar' | 'along' = 'soar';
  private a: number; private k = 0; private left = 0; private rest = 0; private readonly way: 1 | -1;
  constructor(sp: SpeciesDef, private readonly row: UtopiaSoar, seed: number) {
    super('flock', sp.id, sp, row.n, row.x, row.z, seed, NOWHERE);
    this.a = this.rnd() * Math.PI * 2; this.way = this.rnd() < 0.5 ? 1 : -1;
    for (const m of this.m) { m.size = Math.max(1, SOAR.bigM / sp.heightM) * this.between(0.9, 1.12); m.flying = true; m.later = this.between(-0.5, 0.5); }
    for (let i = 0; i < this.m.length; i++) { const m = this.m[i]!; this.ring(i, m); m.x = this.gx; m.z = this.gz; m.lift = this.gy; }
  }
  private gx = 0; private gz = 0; private gy = 0;

  private ring(i: number, m: Member): void {
    const a = this.a - this.way * i * (2.6 + this.sp.heightM) / this.row.r; const r = this.row.r * (1 + 0.16 * Math.sin(this.t * 0.11 + i * 1.7));
    this.gx = this.row.x + Math.sin(a) * r; this.gz = this.row.z + Math.cos(a) * r;
    this.gy = this.row.up + 4.5 * Math.sin(this.t * 0.16 + i * 0.5) + m.later * 5;
  }

  override step(dt: number, w: WildWorld): void {
    if (!(dt > 0)) return;
    this.t += dt; this.a += (this.way * SOAR.mps * dt) / this.row.r;
    const alt = w.alt ?? 0; let near = Infinity; let sx = 0; let sz = 0;
    for (const m of this.m) near = Math.min(near, Math.hypot(m.x - w.px, m.z - w.pz, m.lift - alt));
    this.near = near;
    this.rest -= dt;
    if (this.mood === 'along') { this.left -= dt; if (this.left <= 0 || alt < 3) { this.mood = 'soar'; this.rest = SOAR.restS; } }
    else if (alt > 6 && near < SOAR.joinM && this.rest <= 0) { this.mood = 'along'; this.left = this.between(SOAR.withS[0], SOAR.withS[1]); w.sound('wings', this.m[0]!.x, this.m[0]!.z, this.species); }
    this.k = Math.min(1, Math.max(0, this.k + (this.mood === 'along' ? dt / 2.2 : -dt / 3.5)));
    const k = ease(this.k);
    for (let i = 0; i < this.m.length; i++) {
      const m = this.m[i]!; this.ring(i, m);
      if (k > 0) {
        // left and right of them in turn, each pair further out and a little back
        const s = i % 2 === 0 ? 1 : -1; const row = Math.floor(i / 2); const out = SOAR.sideM + row * SOAR.rowM + 0.5 * Math.sin(this.t * 0.7 + i); const back = 1 - row * SOAR.rowM;
        this.gx += (w.px + w.dx * back + w.dz * s * out - this.gx) * k; this.gz += (w.pz + w.dz * back - w.dx * s * out - this.gz) * k;
        this.gy += (Math.max(4, alt + 0.4 + 0.7 * Math.sin(this.t * 0.9 + i * 2)) - this.gy) * k;
      }
      // toward it as fast as they can fly, so nobody ever jumps
      const dx = this.gx - m.x; const dy = this.gy - m.lift; const dz = this.gz - m.z; const d = Math.hypot(dx, dy, dz);
      const most = Math.min(SOAR.chaseMps, SOAR.mps + d * 1.6) * dt; const f = d <= most ? 1 : most / d;
      m.x += dx * f; m.z += dz * f; m.lift += dy * f;
      const v = Math.hypot(dx, dz) * f; if (v > 1e-4) this.turn(m, Math.atan2(dx, dz), dt, 0.7);
      m.nodTo = Math.max(-0.3, Math.min(0.25, (-dy * f) / Math.max(1e-3, dt) * 0.05)); m.nod += (m.nodTo - m.nod) * Math.min(1, dt * 4);
      sx += m.x; sz += m.z;
    }
    this.cx = sx / this.m.length; this.cz = sz / this.m.length;
  }
  protected think(): void { /* `step` is its own */ }
}

/** A herd on its trail: to the end of it at a run, a breather, and back; round whoever stands in the way. */
export class Run extends WildGroup {
  mood: 'run' | 'rest' = 'run';
  private s: number; private way: 1 | -1; private wait2 = 0; private readonly len: Float32Array; private side = 0; private v = 0;
  private gx = 0; private gz = 0; private ga = 0;
  constructor(sp: SpeciesDef, readonly row: UtopiaRun, private readonly path: readonly (readonly [number, number])[], seed: number) {
    super('herd', sp.id, sp, row.n, path[0]![0], path[0]![1], seed, NOWHERE);
    this.len = new Float32Array(path.length); for (let i = 1; i < path.length; i++) this.len[i] = this.len[i - 1]! + Math.hypot(path[i]![0] - path[i - 1]![0], path[i]![1] - path[i - 1]![1]);
    this.way = this.rnd() < 0.5 ? 1 : -1; this.s = this.between(0.2, 0.8) * this.total;
    for (let i = 0; i < this.m.length; i++) { const m = this.m[i]!; m.size = Math.max(1, 1.2 / sp.heightM) * this.between(0.86, 1.1); this.spot(i); m.x = this.gx; m.z = this.gz; m.yaw = this.ga; }
    this.cx = this.m[0]!.x; this.cz = this.m[0]!.z;
  }
  private get total(): number { return this.len[this.len.length - 1]!; }

  /** Where the `i`th runs. */
  private spot(i: number): void {
    const s = Math.min(this.total, Math.max(0, this.s - this.way * Math.floor((i + 1) / 2) * RUN.rowM * Math.max(1, this.sp.heightM * 0.8)));
    let j = 1; while (j < this.len.length - 1 && this.len[j]! < s) j++;
    const p = this.path[j - 1]!; const q = this.path[j]!; const l = this.len[j]! - this.len[j - 1]! || 1; const u = (s - this.len[j - 1]!) / l;
    const tx = (q[0] - p[0]) / l; const tz = (q[1] - p[1]) / l; const lane = (i === 0 ? 0 : i % 2 === 0 ? 1 : -1) * RUN.laneM * Math.max(1, this.sp.heightM * 0.7) + this.side + 0.3 * Math.sin(this.t * 0.8 + i * 2);
    this.gx = p[0] + (q[0] - p[0]) * u + tz * lane; this.gz = p[1] + (q[1] - p[1]) * u - tx * lane; this.ga = Math.atan2(tx * this.way, tz * this.way);
  }

  override step(dt: number, w: WildWorld): void {
    if (!(dt > 0)) return;
    this.t += dt;
    if (this.mood === 'rest') { this.wait2 -= dt; if (this.wait2 <= 0) { this.mood = 'run'; this.way = this.s > this.total / 2 ? -1 : 1; w.sound('run', this.cx, this.cz, this.species); } }
    const goal = this.mood === 'run' ? RUN.mps : 0; this.v += (goal - this.v) * Math.min(1, dt * 1.4);
    this.s += this.way * this.v * dt;
    if (this.mood === 'run' && (this.s <= 0 || this.s >= this.total)) { this.s = Math.min(this.total, Math.max(0, this.s)); this.mood = 'rest'; this.wait2 = this.between(RUN.restS[0], RUN.restS[1]); }
    // round the trainer, on the side they are not on
    this.spot(0); const px = w.px - this.gx; const pz = w.pz - this.gz; const pd = Math.hypot(px, pz); const low = (w.alt ?? 0) < 3;
    const right = px * Math.cos(this.ga * 1) - pz * Math.sin(this.ga); let want = 0;
    if (low && pd < RUN.shyM) want = (right * this.way > 0 ? -1 : 1) * RUN.sideM * (1 - pd / RUN.shyM) * 1.5;
    this.side += (want - this.side) * Math.min(1, dt * 2.2);
    let sx = 0; let sz = 0; let near = Infinity;
    for (let i = 0; i < this.m.length; i++) {
      const m = this.m[i]!; this.spot(i);
      if (this.mood === 'rest' && this.v < 1) { m.nodTo = 0.2 + 0.18 * Math.sin(this.t * 0.7 + i * 1.9); this.turn(m, this.ga + Math.sin(i * 2.7) * 1.4, dt, 0.25); }
      else {
        m.nodTo = 0;
        // off the trail only where one can run
        if (!w.passable(this.gx, this.gz)) { const was = this.side; this.side = 0; this.spot(i); this.side = was; }
        const dx = this.gx - m.x; const dz = this.gz - m.z; const d = Math.hypot(dx, dz); const most = RUN.mps * 1.35 * dt; const f = d <= most ? 1 : most / d;
        m.x += dx * f; m.z += dz * f; if (d > 0.02) this.turn(m, Math.atan2(dx, dz), dt, 1.6);
      }
      m.nod += (m.nodTo - m.nod) * Math.min(1, dt * 5);
      sx += m.x; sz += m.z; near = Math.min(near, Math.hypot(m.x - w.px, m.z - w.pz));
    }
    this.cx = sx / this.m.length; this.cz = sz / this.m.length; this.near = near;
  }
  protected think(): void { /* `step` is its own */ }
}

export interface UtopiaPlace { readonly row: { readonly kind: 'soar' | 'run' }; readonly region: string; readonly group: Soar | Run; out: boolean }

/** Everybody of it; the shape `WildLifeViews` draws. */
export class UtopiaSim {
  readonly places: UtopiaPlace[] = [];
  readonly sight = null;
  private t = 0;
  constructor(roads: readonly { readonly points: readonly (readonly [number, number])[] }[], seed: number) {
    let n = seed >>> 0;
    for (const r of UTOPIA_SOAR) { const sp = speciesDef(r.species); if (sp !== undefined) this.places.push({ row: { kind: 'soar' }, region: r.region, group: new Soar(sp, r, n += 7919), out: false }); }
    for (const r of UTOPIA_RUN) {
      const sp = speciesDef(r.species); const p = roads[r.road]?.points; if (sp === undefined || p === undefined) continue;
      this.places.push({ row: { kind: 'run' }, region: r.region, group: new Run(sp, r, p.slice(Math.round(r.from * (p.length - 1)), Math.round(r.to * (p.length - 1)) + 1), n += 7919), out: false });
    }
  }
  /** `inPicture`: nobody turns up or goes home before the lens. */
  step(dt: number, w: WildWorld, _flags: ReadonlySet<string>, inPicture: (x: number, z: number, lift: number) => boolean): void {
    const fresh = this.t === 0; this.t += dt;
    for (const p of this.places) {
      const g = p.group; const d = Math.hypot(g.cx - w.px, g.cz - w.pz);
      const out = utopiaOut(p.region, g.species, w.hour);
      if (out !== p.out && (fresh || d > UTOPIA_LIVE_M || !inPicture(g.cx, g.cz, g.m[0]!.lift))) p.out = out;
      if (p.out && d < UTOPIA_LIVE_M) g.step(dt, w);
    }
  }
}
