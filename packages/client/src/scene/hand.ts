/**
 * A trainer's hand on a creature (`.design/companions.md`), whoever the trainer is: where the two stand for it, the seconds of it (`companion/petting.ts`)
 * laid on the creature's bones, on the trainer's arm and on their face. `CompanionViews` does it for the player (with a camera), `CompanyViews` for the
 * trainers near them. No allocation while it goes on.
 */
import { Vector3 } from 'three/webgpu';
import type { CharacterPool, CreatureBillboard } from '@ewa/render';
import { PET_REST, PET_SCRIPTS, petFrame } from '../companion/petting';
import type { PetFrame, PetScript } from '../companion/petting';
import { voiceOf } from '../talk/buddyFacts';

export const HAND = Object.freeze({
  /**
   * from the trainer's middle to the nearest thing of the creature (m) and how high the hand goes (of the trainer's height): for one they kneel to, one
   * up to their chest, and one they look up to (the hand on its muzzle: on its crown it would lie across the trainer's own face); how far it reaches (m)
   */
  standM: [0.27, 0.36, 0.52] as const, handK: [0.86, 0.86, 0.7] as const, armM: 0.62,
  /** the heights between them, of the trainer's */
  smallK: 0.42, tallK: 0.82,
  /** it is given this long to come to its spot (s) */
  comeS: 1.8,
  strokeHz: 0.85, strokeM: 0.075,
});

export interface HandDeps {
  readonly actors: CharacterPool;
  height(x: number, z: number): number;
  passable(x: number, z: number): boolean;
  sound(speciesId: string, x: number, y: number, z: number): void;
}

export interface Hand {
  readonly speciesId: string;
  readonly bb: CreatureBillboard;
  readonly script: PetScript;
  readonly stage: number;
  /** where it stands for it, and the way it faces; the way its trainer faces */
  readonly x: number; readonly z: number; readonly yaw: number; readonly facing: number;
  /** 0 the trainer kneels to it, 1 bends, 2 stands before it */
  readonly size: 0 | 1 | 2;
  readonly frame: PetFrame;
  phase: 'come' | 'run';
  t: number;
  /** since it began (s): the kneeling clip's clock */
  all: number;
  said: boolean; played: boolean;
}

const _v = new Vector3();
const _hand = new Vector3();
const _look = new Vector3();
const _box = { h: 1, w: 1, l: 1, card: true };
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/** Trainer `id` at (`f`) reaches out to a creature that is at (cx, cz): where it is to stand so that its nose does not touch them. */
export function reachOut(d: HandDeps, id: string, f: { readonly x: number; readonly z: number; readonly angle: number }, c: { readonly id: string; readonly speciesId: string }, stage: number, bb: CreatureBillboard, cx: number, cz: number): Hand {
  const tall = d.actors.heightOf(id) ?? 1.55; const h = bb.extent(_box).h;
  const size = h < tall * HAND.smallK ? 0 : h > tall * HAND.tallK ? 2 : 1;
  const dist = HAND.standM[size] + Math.max(0.17, bb.frontM(1.5));
  const a0 = Math.hypot(cx - f.x, cz - f.z) > 0.05 ? Math.atan2(cx - f.x, cz - f.z) : f.angle;
  let a = a0;
  // the way it is, or the nearest free ground round them
  for (const off of [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3, 2, -2, 2.8]) {
    const x = f.x + Math.sin(a0 + off) * dist; const z = f.z + Math.cos(a0 + off) * dist;
    if (d.passable(x, z) && Math.abs(d.height(x, z) - d.height(f.x, f.z)) < 0.5) { a = a0 + off; break; }
  }
  bb.rigPlayer?.setRestless(false);
  return {
    speciesId: c.speciesId, bb, script: PET_SCRIPTS[voiceOf(c.id, c.speciesId).style], stage, x: f.x + Math.sin(a) * dist, z: f.z + Math.cos(a) * dist, yaw: wrap(a + Math.PI), facing: a, size,
    frame: { ...PET_REST }, phase: 'come', t: 0, all: 0, said: false, played: false,
  };
}

/** One frame of it. `come` brings the creature to its spot and says whether it is there. False once it is over (then `letGo`). */
export function stepHand(d: HandDeps, id: string, p: Hand, dt: number, tx: number, tz: number, come: (dt: number) => boolean): boolean {
  p.t += dt; p.all += dt;
  const s = p.script; const q = p.frame;
  const there = come(dt);
  if (p.phase === 'come') {
    if (there || p.t > HAND.comeS) { p.phase = 'run'; p.t = 0; }
    petFrame(s, 0, p.stage, q);
    q.lookW = Math.min(1, p.t * 2.5);
  } else petFrame(s, p.t, p.stage, q);
  // the eyes of its trainer
  const tall = d.actors.heightOf(id) ?? 1.55; const ground = d.height(tx, tz);
  const kneels = p.size === 0 && d.actors.actingReady;
  if (p.size === 0) d.actors.setSceneClip(id, 'kneel', p.all, true);
  _look.set(tx, ground + tall * 0.8 * (kneels ? 0.66 : 1 - 0.3 * d.actors.reachLowOf(id)), tz);
  const t = p.bb.tender();
  if (t !== null) {
    t.look.copy(_look); t.lookW = q.lookW; t.turn = q.turn; t.nose = q.nose; t.tilt = q.tilt; t.shut = q.shut; t.smile = s.smile; t.ears = q.ears; t.wag = q.wag; t.wagHz = q.wagHz;
  }
  p.bb.setRest(q.nod, q.crouch);
  // the hand
  const reachY = ground + tall * HAND.handK[p.size];
  if (p.phase === 'run' && q.hand > 0.02 && p.bb.touch(tx, tz, reachY, HAND.armM, _v)) {
    const away = 1 - q.hand; const stroke = Math.sin(2 * Math.PI * HAND.strokeHz * p.t) * HAND.strokeM * q.stroke;
    const sx = Math.sin(p.yaw); const sz = Math.cos(p.yaw);
    _hand.set(_v.x + sx * (stroke + away * 0.16), _v.y + away * 0.2 - Math.abs(stroke) * 0.12, _v.z + sz * (stroke + away * 0.16));
    d.actors.setReach(id, _hand, !kneels);
  } else d.actors.setReach(id, null);
  if (p.bb.topWorld(_v) !== null) d.actors.setSceneLook(id, _v.setY(Math.min(_v.y, reachY + 0.4)));
  if (p.phase !== 'run') return true;
  d.actors.setSceneFace(id, 'glad', 0);
  if (!p.said && p.t >= s.soundAt) { p.said = true; d.sound(p.speciesId, p.x, d.height(p.x, p.z) + 0.5, p.z); }
  if (!p.played && s.clip !== undefined && p.t >= s.clip.at && p.stage >= 1) {
    p.played = true;
    const r = p.bb.rigPlayer; const name = r === null ? undefined : s.clip.names.find((n) => r.clipNames.includes(n));
    if (r !== null && name !== undefined) r.play(name); else if (r === null) p.bb.setPose('celebrate', 700);
  }
  return p.t * 1000 < s.ms;
}

/** The hand comes back and the creature is let go of. */
export function letGo(d: HandDeps, id: string, p: Hand): void {
  d.actors.setReach(id, null);
  d.actors.clearScene(id);
  if (p.bb.isDisposed) return;
  release(p.bb);
  p.bb.rigPlayer?.setRestless(true);
}

/** A creature's own way of standing again. */
export function release(bb: CreatureBillboard): void {
  bb.setRest(0, 0);
  const t = bb.tender();
  if (t !== null) { t.lookW = t.turn = t.nose = t.tilt = t.shut = t.ears = t.wag = 0; }
}
