/**
 * The catch on the battle stage (render IMPLEMENTATION-NOTES "Battle catch"): the same orb and beats as Ewa Utopia's
 * catch you see (client `throwDirector`), played between a trainer and a battler. The trainer's orb flies an arc from
 * their hand, strikes in front of the creature, opens and pulls it in as light in the orb's colour, drops to the ring and
 * bounces; each shake wobbles it; then the star burst (the orb hops and fades, the creature stays inside) or the orb
 * bursts and the creature pops back out, big, and settles on its spot.
 *
 * The client drives it phase by phase from the battle timeline (`throw`, `shake` × 0..3, `catch` / `break`); each phase
 * plays on its own clock over the ms it is given, so a skipped timeline that applies every phase at once still ends in
 * the right place. Works in the arena root's space (the battlers' own). Zero allocation per frame.
 */
import { Vector3 } from 'three/webgpu';
import type { Object3D } from 'three/webgpu';
import type { VfxId } from '../contracts.js';
import type { CreatureBillboard } from '../sprites/billboard.js';
import { ORB_RADIUS_M, ThrownOrbs, orbGemColor } from '../worldfx/thrownOrb.js';
import type { OrbPose } from '../worldfx/thrownOrb.js';

export type CatchPhase = 'throw' | 'shake' | 'catch' | 'break';

/** The beats inside a `throw` phase's pull time, and the shapes (m). */
export const BATTLE_CATCH = Object.freeze({
  /** share of the pull time the pull-in takes; the drop and its bounce get the rest */
  pullShare: 0.6,
  /** the trainer's hand above their feet */
  handM: 1.25,
  /** the orb hovers this high over the creature's feet at most (a giant's orb stays reachable), at least `strikeMinM` */
  strikeMaxM: 2.2,
  strikeMinM: 0.35,
  /** the orb's size against the overworld's (`ORB_RADIUS_M`): base + per metre of the creature's height, clamped */
  scaleBase: 0.45,
  scalePerM: 0.15,
  scaleMin: 0.55,
  scaleMax: 0.9,
  /** the orb bobs this high while it pulls the creature in */
  hoverM: 0.22,
  /** the arc's apex over the straight line: base + per metre of distance */
  apexM: 0.9,
  apexPerM: 0.12,
  /** the wobble's roll (rad) */
  rollRad: 0.5,
});

/** What the stage lends a catch: the battler's card and how to give it back. */
export interface CatchSubject {
  readonly bb: CreatureBillboard;
  /** the card's own size factor now (layout × Gigantify) */
  size(): number;
  /** its own place, size, rim and pose again (shown) */
  restore(): void;
}

export interface BattleCatchDeps {
  /** the arena root: the orbs live under it, and its space is the battlers' */
  readonly parent: Object3D;
  /** a battle effect at a world point (the stage's VFX system; `pulse` brightens the beacons) */
  fx(id: VfxId, from: Vector3, to: Vector3, ms: number): void;
}

const smooth = (u: number): number => { const t = Math.min(1, Math.max(0, u)); return t * t * (3 - 2 * t); };
const rgbOf = (hex: string, out: [number, number, number]): void => {
  const n = Number.parseInt(hex.replace('#', ''), 16);
  if (!Number.isFinite(n)) { out[0] = 1; out[1] = 0.3; out[2] = 0.25; return; }
  out[0] = ((n >> 16) & 255) / 255; out[1] = ((n >> 8) & 255) / 255; out[2] = (n & 255) / 255;
};

const _w1 = new Vector3();
const _w2 = new Vector3();

export class BattleCatch {
  readonly orbs: ThrownOrbs;
  private subject: CatchSubject | null = null;
  private phase: CatchPhase | 'held' | 'idle' = 'idle';
  private e = 0;
  private ms = 1;
  private flightMs = 1;
  private pullMs = 1;
  private shakeN = 0;
  private fired = 0;
  private orb = 'spark_orb';
  private readonly rim: [number, number, number] = [1, 0.3, 0.25];
  /** the hand, the strike, the rest on the ring, the creature's feet (arena-root space) */
  private readonly hand = new Vector3();
  private readonly strike = new Vector3();
  private readonly rest = new Vector3();
  private readonly feet = new Vector3();
  private yaw = 0;
  private apex = 1;
  private posed = false;
  /** the orb's size this catch (the battle camera stands close: a small creature gets a small orb) */
  private size = 1;
  private readonly pose: OrbPose = { x: 0, y: 0, z: 0, yaw: 0, roll: 0, spin: 0, open: 0, scale: 1 };

  constructor(private readonly d: BattleCatchDeps) {
    this.orbs = new ThrownOrbs();
    this.orbs.object.name = 'ewa:battle-catch-orbs';
    d.parent.add(this.orbs.object);
  }

  /** A catch is on the stage (the orb out, or the creature held in it). */
  get active(): boolean { return this.phase !== 'idle'; }
  /** The card being caught (its poses wait), null when none. */
  get holding(): CreatureBillboard | null { return this.phase === 'idle' ? null : this.subject?.bb ?? null; }
  get currentPhase(): CatchPhase | 'held' | 'idle' { return this.phase; }

  /**
   * The orb `orb` (a content orb id: its own design, its gem's colour for the light) leaves the trainer's hand at
   * `handFeet` (world) for `subject`: `flightMs` in the air, then `pullMs` for the pull-in and the drop.
   */
  throwAt(subject: CatchSubject, handFeet: Vector3, orb: string, flightMs: number, pullMs: number): void {
    if (this.subject !== null && this.subject !== subject) this.release();
    this.subject = subject;
    this.orb = orb;
    rgbOf(orbGemColor(orb), this.rim);
    const p = this.d.parent;
    p.updateWorldMatrix(true, false);
    subject.bb.feet(this.feet); p.worldToLocal(this.feet);
    this.hand.copy(handFeet); p.worldToLocal(this.hand);
    this.hand.y += BATTLE_CATCH.handM;
    // the strike: in front of the creature on the trainer's side, about its middle
    let dx = this.hand.x - this.feet.x; let dz = this.hand.z - this.feet.z;
    const len = Math.hypot(dx, dz);
    if (len < 1e-3) { dx = 0; dz = 1; } else { dx /= len; dz /= len; }
    const h = subject.bb.heightM * subject.size();
    const w = subject.bb.widthM * subject.size();
    const C = BATTLE_CATCH;
    this.size = Math.min(C.scaleMax, Math.max(C.scaleMin, C.scaleBase + h * C.scalePerM));
    const out = Math.min(1.4, w * 0.45) + 0.2;
    this.strike.set(this.feet.x + dx * out, this.feet.y + Math.min(C.strikeMaxM, Math.max(C.strikeMinM, h * 0.55)), this.feet.z + dz * out);
    this.rest.set(this.strike.x, this.feet.y + ORB_RADIUS_M * this.size, this.strike.z);
    this.yaw = Math.atan2(this.feet.x - this.hand.x, this.feet.z - this.hand.z);
    this.apex = BATTLE_CATCH.apexM + Math.hypot(this.strike.x - this.hand.x, this.strike.z - this.hand.z) * BATTLE_CATCH.apexPerM;
    this.flightMs = Math.max(1, flightMs);
    this.pullMs = Math.max(1, pullMs);
    this.begin('throw', this.flightMs + this.pullMs);
    this.d.fx('orb_throw', this.toWorld(this.hand, _w1), this.toWorld(this.strike, _w2), this.flightMs);
  }

  /** The `n`th wobble (1..3), over `ms`. */
  shake(n: number, ms: number): void {
    if (this.subject === null) return;
    this.shakeN = n;
    this.begin('shake', ms);
    this.d.fx('orb_shake', this.toWorld(this.rest, _w1), _w1, ms);
  }

  /** The end: `caught` (the star burst, the creature stays inside) or it breaks free, over `ms`. */
  result(caught: boolean, ms: number): void {
    if (this.subject === null) return;
    this.begin(caught ? 'catch' : 'break', ms);
    this.d.fx(caught ? 'orb_catch' : 'orb_break', this.toWorld(this.rest, _w1).setY(_w1.y + 0.05), _w1, ms);
  }

  /** Gives the card back as it stands and puts the orb away (a resync, a new battler, the arena undressed). */
  release(): void {
    const s = this.subject;
    this.subject = null;
    this.phase = 'idle';
    if (s !== null && !s.bb.isDisposed) s.restore();
    if (this.posed) { this.orbs.clear(); this.posed = false; }
  }

  /** Whether `bb` is the card this catch holds. */
  holds(bb: CreatureBillboard): boolean { return this.subject !== null && this.subject.bb === bb; }

  /** Per frame (the battle's scaled clock). */
  update(dtMs: number): void {
    if (this.phase === 'idle' || this.phase === 'held') {
      if (this.posed) { this.orbs.clear(); this.posed = false; }
      return;
    }
    const s = this.subject;
    if (s === null || s.bb.isDisposed) { this.subject = null; this.phase = 'idle'; return; }
    this.e = Math.min(this.ms, this.e + Math.max(0, dtMs));
    this.orbs.begin();
    const shown = this.step(s);
    this.pose.scale *= this.size;
    if (shown) this.orbs.pose(this.pose, this.orb);
    this.orbs.commit();
    this.posed = true;
    if (this.e >= this.ms) this.endPhase(s);
  }

  dispose(): void {
    this.release();
    this.orbs.dispose();
  }

  // ---- internals ---------------------------------------------------------------------------------------------------

  private begin(phase: CatchPhase, ms: number): void {
    this.phase = phase;
    this.e = 0;
    this.ms = Math.max(1, ms);
    this.fired = 0;
  }

  private endPhase(s: CatchSubject): void {
    if (this.phase === 'catch') {
      // the creature stays in the orb: hidden until the stage lets go of it
      this.phase = 'held';
      s.bb.setShown(false);
    } else if (this.phase === 'break') {
      this.subject = null;
      this.phase = 'idle';
      s.restore();
    }
    // a throw or a shake rests where it ended, waiting for the next phase
  }

  private toWorld(local: Vector3, out: Vector3): Vector3 {
    return this.d.parent.localToWorld(out.copy(local));
  }

  /** Poses the orb and the creature for this frame; returns whether the orb shows. */
  private step(s: CatchSubject): boolean {
    const P = this.pose; const e = this.e; const bb = s.bb;
    P.yaw = this.yaw; P.roll = 0; P.spin = 0; P.open = 0; P.scale = 1;
    switch (this.phase) {
      case 'throw': {
        if (e < this.flightMs) {
          const u = e / this.flightMs;
          P.x = this.hand.x + (this.strike.x - this.hand.x) * u;
          P.z = this.hand.z + (this.strike.z - this.hand.z) * u;
          P.y = this.hand.y + (this.strike.y - this.hand.y) * u + 4 * this.apex * u * (1 - u);
          P.spin = (e / 1000) * 16;
          return true;
        }
        if ((this.fired & 1) === 0) {
          this.fired |= 1;
          bb.setHurt(1);
          this.d.fx('orb_shake', this.toWorld(this.strike, _w1), _w1, 300);
        }
        const pe = e - this.flightMs;
        const pull = this.pullMs * BATTLE_CATCH.pullShare;
        if (pe < pull) {
          // hovers, opens, and pulls the creature in as light
          const u = pe / pull;
          P.x = this.strike.x; P.z = this.strike.z; P.y = this.strike.y + Math.sin(u * Math.PI) * BATTLE_CATCH.hoverM;
          P.open = u < 0.2 ? smooth(u / 0.2) : u > 0.82 ? 1 - smooth((u - 0.82) / 0.18) : 1;
          const k = smooth(Math.min(1, u / 0.85));
          bb.setPosition(
            this.feet.x + (this.strike.x - this.feet.x) * k,
            this.feet.y + (this.strike.y - ORB_RADIUS_M * this.size - this.feet.y) * k,
            this.feet.z + (this.strike.z - this.feet.z) * k,
          );
          bb.setSizeMul(s.size() * Math.max(0.02, 1 - k * 0.98));
          bb.setGlow(Math.min(1, u * 3));
          bb.setRimColor(this.rim[0], this.rim[1], this.rim[2]);
          bb.setShown(u < 0.86);
          return true;
        }
        bb.setShown(false);
        // drops to the ring and bounces once
        const u = (pe - pull) / Math.max(1, this.pullMs - pull);
        const top = this.strike.y; const g = this.rest.y;
        P.x = this.rest.x; P.z = this.rest.z;
        P.y = u < 0.55 ? top + (g - top) * (u / 0.55) * (u / 0.55) : g + Math.sin(((u - 0.55) / 0.45) * Math.PI) * 0.3 * this.size;
        return true;
      }
      case 'shake': {
        bb.setShown(false);
        P.x = this.rest.x; P.y = this.rest.y; P.z = this.rest.z;
        const u = e / this.ms;
        P.roll = u < 0.6 ? Math.sin((u / 0.6) * Math.PI * 2) * BATTLE_CATCH.rollRad * (this.shakeN % 2 === 1 ? 1 : -1) : 0;
        return true;
      }
      case 'catch': {
        bb.setShown(false);
        const u = e / this.ms;
        P.x = this.rest.x; P.z = this.rest.z;
        P.y = this.rest.y + (u < 0.25 ? Math.sin((u / 0.25) * Math.PI) * 0.35 : 0);
        P.scale = u > 0.7 ? 1 - smooth((u - 0.7) / 0.3) : 1;
        return P.scale > 0.01;
      }
      case 'break': {
        // the orb bursts open; the creature pops out big and goes back to its spot
        const u = e / this.ms;
        P.x = this.rest.x; P.y = this.rest.y; P.z = this.rest.z;
        P.open = 1; P.scale = 1 - smooth(u / 0.25);
        const k = Math.min(1, u / 0.55);
        const back = smooth(k);
        bb.setShown(true);
        bb.setPosition(
          this.rest.x + (this.feet.x - this.rest.x) * back,
          this.feet.y,
          this.rest.z + (this.feet.z - this.rest.z) * back,
        );
        bb.setSizeMul(s.size() * (k < 0.6 ? 1.25 * Math.max(0.02, smooth(k / 0.6)) : 1.25 - 0.25 * smooth((k - 0.6) / 0.4)));
        bb.setGlow(1 - k);
        bb.setRimColor(this.rim[0], this.rim[1], this.rim[2]);
        return P.scale > 0.01;
      }
      default:
        return false;
    }
  }
}
