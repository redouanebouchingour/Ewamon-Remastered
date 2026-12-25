/**
 * The two staged moments of a leader's fight (the client's `battle/boss.ts` holds the same beats): the turning point, as the last
 * creature on their bench is about to come out, and the finish, as it has fallen. Both cut inside the arena on the battle's own clock and
 * hand the lens back where the battle camera stands.
 *
 *   turn    0     cut to the leader, low and close, sliding past; they level an arm at you while they say it
 *           1250  cut to the room behind them, from the floor: the hall turns (`BossStage` raises its power), the benches are up
 *           2900  back to the battle pose; the orb is already on its way
 *   finish  0     the ring from the floor, the winner before the benches, the lens going round to its face; everybody is on their feet
 *           1700  the leader, who has seen it too: from in front, over the ring, their own hall behind them
 *           3400  the battle pose
 */
import { Vector3 } from 'three/webgpu';
import type { DioramaRig } from '../../camera/rig.js';
import type { CharacterPool } from '../actors.js';
import { trainerScale } from '../cinema.js';
import { easeOut, lerp, seg } from '../signatureKit.js';

export const BOSS_SHOTS = Object.freeze({ turn: Object.freeze({ faceMs: 0, hallMs: 1250, totalMs: 2900 }), finish: Object.freeze({ acrossMs: 1700, totalMs: 3400 }), homeMs: 420 });

export interface BossShotDeps {
  readonly rig: DioramaRig; readonly actors: CharacterPool; readonly center: Vector3;
  trainerSpot(side: 0 | 1, out: Vector3): Vector3;
  trainerId(side: 0 | 1): string | null;
  /** world point of the winner's standing creature, and its height (null: nobody stands) */
  winner(out: Vector3): number | null;
  /** turns the winner (rad about +Y; null: back to the fight) */
  face(yaw: number | null): void;
  dressing(on: boolean): void;
  /** the unit direction from the leader's side to the player's */
  axis(out: Vector3): Vector3;
}
export type BossShot = 'turn' | 'finish';
/** The emote of a leader who has just lost (`EMOTE_NAMES`). */
const SAD = 3;

const _s = new Vector3(); const _o = new Vector3(); const _f = new Vector3(); const _r = new Vector3(); const _w = new Vector3(); const _g = new Vector3(); const _q = new Vector3();

export class BossShots {
  private kind: BossShot | null = null; private own = 0; private clock: (() => number) | null = null; private size = 1; private left = false; private seen = false;

  constructor(private readonly d: BossShotDeps) {}

  get playing(): BossShot | null { return this.kind; }
  get time(): number { return this.kind === null ? -1 : this.clock !== null ? this.clock() : this.own; }

  play(kind: BossShot, clock: (() => number) | null): void {
    this.stop();
    this.kind = kind; this.clock = clock; this.own = 0; this.left = false; this.seen = false;
    this.size = trainerScale(this.d.actors, this.d.trainerId(1));
    this.d.dressing(false);
    this.update(0);
  }

  update(dtMs: number): void {
    if (this.kind === null) return;
    this.own += Math.max(0, dtMs);
    const t = this.time; const total = BOSS_SHOTS[this.kind].totalMs;
    if (t >= total + BOSS_SHOTS.homeMs) { this.stop(); return; }
    this.d.trainerSpot(0, _o); this.d.trainerSpot(1, _s);
    const id = this.d.trainerId(1); if (id !== null && this.d.actors.feetOf(id, _w) !== null) _s.y = _w.y;
    // the leader's own front, the battle's axis (toward the player) and its right as the player has it
    const body = id === null ? null : this.d.actors.meshOf(id);
    if (body === null) _g.subVectors(this.d.center, _s); else _g.setFromMatrixColumn(body.matrixWorld, 2);
    _g.setY(0).normalize();
    this.d.axis(_f); _r.set(_f.z, 0, -_f.x);
    const c = this.d.rig.cine; c.roll = 0; c.k = 1;
    if (t >= total) {                                                             // home, eased from where the last shot stood
      const h = seg(t, total, total + BOSS_SHOTS.homeMs); c.k = 1 - h * h * (3 - 2 * h);
      if (!this.left) { this.left = true; this.d.dressing(true); }
    }
    if (this.kind === 'turn') this.turn(Math.min(t, total), id); else this.finish(Math.min(t, total));
  }

  private turn(t: number, id: string | null): void {
    const T = BOSS_SHOTS.turn; const c = this.d.rig.cine; const z = this.size;
    if (id !== null) this.d.actors.setAct(id, 'point', Math.max(0, t - 180) / 1000, seg(t, 180, 260) * (1 - seg(t, 2100, 2300)));
    if (t < T.hallMs) {
      const u = seg(t, 0, T.hallMs); const e = 1 - Math.pow(1 - u, 4);
      const side = z * lerp(1.7, 0.42, e); _q.set(_g.z, 0, -_g.x);
      c.pos.copy(_s).addScaledVector(_g, z * (1.95 - 0.3 * u)).addScaledVector(_q, side); c.pos.y = _s.y + z * lerp(0.7, 0.92, u);
      c.look.copy(_s).addScaledVector(_q, side * 0.12); c.look.y = _s.y + z * 1.2;
      c.fov = lerp(46, 36, e); c.roll = lerp(0.14, 0.05, e);
      return;
    }
    // the room, from the floor on the player's side of the ring; it leans back as the hall comes up
    const u = seg(t, T.hallMs, T.totalMs); const e = easeOut(u); const m = this.d.center;
    c.pos.copy(m).addScaledVector(_f, 2.1 + 0.9 * e).addScaledVector(_r, 2.7); c.pos.y = m.y + 0.5 + 0.3 * e;
    c.look.copy(m).addScaledVector(_f, -5.4).addScaledVector(_r, -2.5); c.look.y = m.y + lerp(1.1, 1.85, e);
    c.fov = lerp(50, 60, e); c.roll = -0.03 * (1 - e);
  }

  private finish(t: number): void {
    const T = BOSS_SHOTS.finish; const c = this.d.rig.cine; const m = this.d.center;
    const h = this.d.winner(_w); if (h === null) _w.copy(m);
    const tall = Math.max(0.5, h ?? 1);
    if (t < T.acrossMs) {
      // round the winner, low, the benches behind it
      const u = t / T.acrossMs; const a = lerp(1.0, 1.6, u); const d = 1.7 + tall * 1.35;
      c.pos.copy(_w).addScaledVector(_f, -Math.cos(a) * d).addScaledVector(_r, Math.sin(a) * d); c.pos.y = _w.y + 0.3 + tall * 0.18;
      // it turns from the fight toward the lens, most of the way
      const at = Math.atan2(-_f.x, -_f.z); const by = Math.atan2(c.pos.x - _w.x, c.pos.z - _w.z) - at; const k = easeOut(seg(t, 150, 900));
      this.d.face(at + Math.atan2(Math.sin(by), Math.cos(by)) * 0.72 * k);
      c.look.copy(_w); c.look.y = _w.y + tall * 0.62 + 0.25;
      c.fov = lerp(50, 44, easeOut(u)); c.roll = lerp(0.06, -0.02, u);
      return;
    }
    // before the leader and a little aside, as low as their chest; the lens draws back from them
    if (!this.seen) { this.seen = true; const id = this.d.trainerId(1); if (id !== null) this.d.actors.setEmote(id, SAD); }   // the head goes down, once
    const u = seg(t, T.acrossMs, T.totalMs); const e = easeOut(u); const z = this.size; _q.set(_g.z, 0, -_g.x);
    const side = z * lerp(-0.95, -0.7, e);
    c.pos.copy(_s).addScaledVector(_g, z * lerp(2.1, 2.7, e)).addScaledVector(_q, side); c.pos.y = _s.y + z * 0.8;
    c.look.copy(_s).addScaledVector(_q, side * 0.3); c.look.y = _s.y + z * 1.18;
    c.fov = 44; c.roll = 0;
  }

  stop(): void {
    if (this.kind === null) return;
    this.kind = null; this.clock = null;
    const c = this.d.rig.cine; c.k = 0; c.roll = 0;
    this.d.face(null);
    this.d.dressing(true);
  }
}
