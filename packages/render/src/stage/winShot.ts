/**
 * The moment a trainer battle is won (IMPLEMENTATION-NOTES "The win"; the client's `battle/winShot.ts` picks one and never the same twice
 * running). Under two seconds in the arena, on the battle timeline's clock: the winner turns to the lens in a rush of what it is made
 * of (`matter.ts`), the people round the ring are up. Five ways to look at it:
 *
 *   round  the lens goes round the winner from the floor
 *   rise   from the winner's feet up over the ring, everybody in the picture
 *   pair   the winner and its trainer side by side, the trainer's arm up
 *   loser  first the other trainer, head down, then past them to the winner across the ring
 *   breath close and still: it barely made it. For a winner with little left
 *
 * Borrows `rig.cine` and the winner's heading, and gives both back. Zero allocation per frame.
 */
import { Vector3 } from 'three/webgpu';
import type { DioramaRig } from '../camera/rig.js';
import type { CharacterPool } from './actors.js';
import { trainerScale } from './cinema.js';
import { easeOut, lerp, seg } from './signatureKit.js';

export type WinShotKind = 'round' | 'rise' | 'pair' | 'loser' | 'breath';
export const WIN_SHOTS: readonly WinShotKind[] = Object.freeze(['round', 'rise', 'pair', 'loser', 'breath'] as const);
export const WIN_SHOT = Object.freeze({ totalMs: 1900, homeMs: 380, burstMs: 120, acrossMs: 780 });

export interface WinShotDeps {
  readonly rig: DioramaRig; readonly actors: CharacterPool; readonly center: Vector3;
  trainerSpot(side: 0 | 1, out: Vector3): Vector3;
  trainerId(side: 0 | 1): string | null;
  /** feet (world) and height of the winner's standing creature; null: nobody stands */
  winner(out: Vector3): number | null;
  /** doubles: the feet of the one that stands beside the winner; false: nobody does */
  partner(out: Vector3): boolean;
  /** turns the winner (rad about +Y; null: back to the fight) */
  face(yaw: number | null): void;
  /** the unit direction from the other side to the player's */
  axis(out: Vector3): Vector3;
  dressing(on: boolean): void;
  /** what the winner is made of bursts up round it, over `ms` */
  burst(ms: number): void;
  cheer(power: number): void;
}

const EMOTE_HAPPY = 2; const EMOTE_SAD = 3;
const _w = new Vector3(); const _f = new Vector3(); const _r = new Vector3(); const _t = new Vector3(); const _q = new Vector3(); const _p = new Vector3();

export class WinShot {
  private kind: WinShotKind | null = null; private clock: (() => number) | null = null; private own = 0; private fired = 0; private size = 1;

  constructor(private readonly d: WinShotDeps) {}

  get playing(): WinShotKind | null { return this.kind; }
  get time(): number { return this.kind === null ? -1 : this.clock !== null ? this.clock() : this.own; }

  /** Plays `kind`; false (nothing happens) without a standing winner. */
  play(kind: WinShotKind, clock: (() => number) | null): boolean {
    this.stop();
    if (this.d.winner(_w) === null) return false;
    // the two that need a trainer's body fall back to the one that needs nobody
    const id = this.d.trainerId(kind === 'loser' ? 1 : 0);
    this.kind = (kind === 'pair' || kind === 'loser') && (id === null || this.d.actors.feetOf(id, _t) === null) ? 'round' : kind;
    this.clock = clock; this.own = 0; this.fired = 0; this.size = trainerScale(this.d.actors, id);
    this.d.dressing(this.kind === 'rise');
    this.update(0);
    return true;
  }

  update(dtMs: number): void {
    const kind = this.kind; if (kind === null) return;
    this.own += Math.max(0, dtMs);
    const W = WIN_SHOT; const t = this.time;
    if (t >= W.totalMs + W.homeMs) { this.stop(); return; }
    const h = this.d.winner(_w); if (h === null) { this.stop(); return; }
    const c = this.d.rig.cine; const tall = Math.max(0.45, h); const first = kind === 'loser' ? W.acrossMs : W.burstMs;
    if ((this.fired & 1) === 0) { this.fired |= 1; const me = this.d.trainerId(0); const foe = this.d.trainerId(1); if (me !== null) this.d.actors.setEmote(me, EMOTE_HAPPY); if (foe !== null) this.d.actors.setEmote(foe, EMOTE_SAD); this.d.cheer(0.8); }
    if (t >= first && (this.fired & 2) === 0) { this.fired |= 2; if (kind !== 'breath') this.d.burst(700); this.d.cheer(1); }
    this.d.axis(_f); _r.set(_f.z, 0, -_f.x);
    // in doubles the lens keeps to the side the partner is not on: it filled the picture
    const beside = this.d.partner(_p); if (beside && _p.sub(_w).dot(_r) > 0) _r.negate();
    c.k = 1; c.roll = 0;
    if (t >= W.totalMs) { const u = seg(t, W.totalMs, W.totalMs + W.homeMs); c.k = 1 - u * u * (3 - 2 * u); }
    const u = Math.min(1, t / W.totalMs); const e = easeOut(u);
    switch (kind) {
      case 'round': case 'breath': {
        const still = kind === 'breath'; const a = still ? lerp(0.62, 0.5, u) : lerp(1.75, 0.45, e); const d = (still ? 0.95 : 1.35) + tall * (still ? lerp(1.25, 1.05, u) : lerp(1.5, 1.25, e));
        c.pos.copy(_w).addScaledVector(_f, -Math.cos(a) * d).addScaledVector(_r, Math.sin(a) * d); c.pos.y = _w.y + 0.2 + tall * (still ? 0.5 : 0.16);
        c.look.copy(_w); c.look.y = _w.y + tall * (still ? 0.62 : 0.56); c.fov = still ? 34 : lerp(48, 40, e); c.roll = still ? 0 : lerp(0.07, -0.02, e);
        this.turn(t, 1); break;
      }
      case 'rise': {
        const d = lerp(1.2 + tall * 1.1, 2 + tall * 1.7, e); const a = lerp(0.35, 0.75, e);
        c.pos.copy(_w).addScaledVector(_f, -Math.cos(a) * d).addScaledVector(_r, Math.sin(a) * d); c.pos.y = _w.y + lerp(0.25, 1.2 + tall * 0.9, u * u * (3 - 2 * u));
        c.look.copy(_w); c.look.y = _w.y + tall * lerp(0.6, 0.5, e); c.fov = lerp(44, 50, e);
        this.turn(t, 1); break;
      }
      case 'pair': {
        this.d.trainerSpot(0, _t); const id = this.d.trainerId(0); if (id !== null) this.d.actors.feetOf(id, _t);
        const z = this.size;
        // they stand metres apart: the winner near the lens, its trainer behind it, past its shoulder
        _q.copy(_w).sub(_t).setY(0).normalize(); const d = 1.15 + tall * lerp(1.75, 1.5, e); const aside = lerp(0.62, 0.42, e) * d * 0.55 * (beside && _p.z * _q.x - _p.x * _q.z > 0 ? -1 : 1);
        c.pos.copy(_w).addScaledVector(_q, d); c.pos.x += -_q.z * aside; c.pos.z += _q.x * aside; c.pos.y = _w.y + 0.3 + tall * 0.3;
        c.look.copy(_w).lerp(_t, 0.22); c.look.y = lerp(_w.y + tall * 0.6, _t.y + z * 1.05, 0.4); c.fov = 44;
        if (id !== null) this.d.actors.setAct(id, 'point', t / 1000, seg(t, 160, 320) * (1 - seg(t, W.totalMs - 260, W.totalMs)));
        this.turn(t, 1); break;
      }
      case 'loser': {
        this.d.trainerSpot(1, _t); const id = this.d.trainerId(1); if (id !== null) this.d.actors.feetOf(id, _t); const z = this.size;
        if (t < W.acrossMs) {
          // their own front: they may stand turned from the ring
          const v = t / W.acrossMs; const body = id === null ? null : this.d.actors.meshOf(id); if (body === null) _q.copy(this.d.center).sub(_t); else _q.setFromMatrixColumn(body.matrixWorld, 2); _q.setY(0).normalize();
          c.pos.copy(_t).addScaledVector(_q, z * lerp(1.9, 2.25, v)); c.pos.x += _q.z * z * 0.5; c.pos.z -= _q.x * z * 0.5; c.pos.y = _t.y + z * 0.85; c.look.copy(_t); c.look.y = _t.y + z * 1.12; c.fov = 40; break;
        }
        const v = easeOut(seg(t, W.acrossMs, W.totalMs)); const d = 1.5 + tall * lerp(1.7, 1.35, v); const a = lerp(0.7, 0.4, v);
        c.pos.copy(_w).addScaledVector(_f, -Math.cos(a) * d).addScaledVector(_r, Math.sin(a) * d); c.pos.y = _w.y + 0.2 + tall * 0.14;
        c.look.copy(_w); c.look.y = _w.y + tall * 0.58; c.fov = lerp(48, 42, v); this.turn(t - W.acrossMs, 1); break;
      }
    }
  }

  /** The winner turns from the fight toward the lens. */
  private turn(t: number, share: number): void {
    const c = this.d.rig.cine; const at = Math.atan2(-_f.x, -_f.z); const by = Math.atan2(c.pos.x - _w.x, c.pos.z - _w.z) - at;
    this.d.face(at + Math.atan2(Math.sin(by), Math.cos(by)) * 0.8 * share * easeOut(seg(t, 80, 620)));
  }

  stop(): void {
    if (this.kind === null) return;
    this.kind = null; this.clock = null;
    const c = this.d.rig.cine; c.k = 0; c.roll = 0;
    this.d.face(null); this.d.dressing(true);
  }
}
