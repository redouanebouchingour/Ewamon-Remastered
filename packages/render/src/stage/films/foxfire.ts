/**
 * The film of Foxfire Voltage, Raikitsune's signature move (films/film.ts: the clock every film shares).
 *
 * The idea: nine lanterns in the rain. Every tail that rises lights one, and the stone floor of the shrine lights nine more under it;
 * then the rain itself stands still, and when it falls again the blow is over.
 *
 *   0     the cut-in band. Behind it: rain, a path of torii going back into the dark, two eyes
 *   1100  the face, close; far off the clouds light up
 *   1400  from the wet stone, dead in the middle of the path: the tails rise one after another and a cold fire catches on each
 *   1960  round behind it and over it: the last of the nine, the fan whole, its picture in the water
 *   2330  drops before the lens: the rain slows, and hangs
 *   2550  over the foe's shoulder: nine lights in the dark. Nothing moves, nothing sounds
 *   2700  the fox is not there any more
 *   2830  round the foe, fast: nine streaks zigzag through the hanging rain and go up
 *   3060  from the ground: they meet in the eye of the storm
 *   3200  it comes down in nine strokes (the damage frame): a print in pale blue, the gate and the foe black in it
 *   3290  the tree of lightning stands from the stone to the clouds
 *   3700  the fox is back, low, its back to us; the tree goes out slowly, the rain falls
 *   4300  the lens goes home, there at 4900
 */
import { Matrix4, Object3D, Quaternion, Vector3 } from 'three/webgpu';
import type { Mesh , Vector4 } from 'three/webgpu';
import type { CinemaDeps, CinemaSet, Grade } from '../cinema.js';
import type { CreatureBillboard } from '../../sprites/billboard.js';
import { PH, alphaOf, clamp01, easeIn, easeOut, env, lerp, pulse, recipe, rng, seg } from '../signatureKit.js';
import type { SigUserData } from '../signatureKit.js';
import { FILM, Film, UP, smooth } from './film.js';
import type { Hit } from './film.js';
import { Blink, Gates, NINE, Rain, Storm, StormLight, Webs, WetStone, Wisps, light } from './foxfireKit.js';
import type { WispData } from './foxfireKit.js';
import { Mirror, Shade } from './skinKit.js';

const X = Object.freeze({
  leadMs: FILM.leadMs, tailsMs: 1400, crownMs: 1960, dropsMs: 2330, hushMs: 2550, goneMs: FILM.releaseMs, roundMs: 2830, upMs: 3060, impactMs: FILM.impactMs, treeMs: 3290, backMs: 3700, homeMs: FILM.homeMs,
  /** a tail's fire catches so long after the tail began to rise (rigs/raikitsune.mjs holds the same order and beats) */
  firstMs: 1535, everyMs: 92,
  gates: 5, streakPts: 82, boltPts: 22, boughs: 62, boughPts: 12,
});
const RISING: readonly number[] = [0, 8, 1, 7, 2, 6, 3, 5, 4];
const litAt = (i: number): number => X.firstMs + X.everyMs * RISING.indexOf(i);

const CATCH = recipe('film_foxfire_catch', [PH({ motion: 'burst', count: 22, color: '#4ad8ff', color2: '#ffffff', shape: 'streak', size: 0.05, sizeEnd: 0.1, lifeMs: 320, spreadMs: 30, speed: 2.4, drag: 2.5, radius: 0.04, intensity: 2.6 })], 0.1);
const GONE = recipe('film_foxfire_gone', [
  PH({ motion: 'burst', count: 130, color: '#4ad8ff', color2: '#ffffff', shape: 'streak', size: 0.09, sizeEnd: 0.05, lifeMs: 340, spreadMs: 30, speed: 7, drag: 3, height: 0.5, intensity: 2.8 }),
  PH({ motion: 'rise', count: 60, color: '#1e6aff', color2: '#9fe8ff', shape: 'pixel', size: 0.05, sizeEnd: 0.3, lifeMs: 700, spreadMs: 90, radius: 0.7, speed: 0.8, gravity: -0.6, height: 0.1, intensity: 2 }),
], 0.5);
const HIT = { ...recipe('film_foxfire_hit', [
  PH({ motion: 'burst', count: 210, color: '#6fe0ff', color2: '#ffffff', shape: 'streak', size: 0.13, sizeEnd: 0.05, lifeMs: 800, spreadMs: 60, speed: 10, drag: 1.9, gravity: 6, height: 0.25, intensity: 3 }),
  PH({ motion: 'rise', count: 110, color: '#2a86ff', color2: '#bff4ff', shape: 'pixel', size: 0.05, sizeEnd: 0.3, lifeMs: 1500, spreadMs: 600, radius: 1.5, height: 0.05, gravity: -1, speed: 1, swirl: 1.2, intensity: 2.2 }),
], 1), chroma: { amount: 0.02, ms: 260 } };
const BACK = recipe('film_foxfire_back', [PH({ motion: 'burst', count: 60, color: '#4ad8ff', color2: '#ffffff', shape: 'streak', size: 0.06, sizeEnd: 0.1, lifeMs: 380, spreadMs: 60, speed: 3.6, drag: 2.4, height: 0.3, radius: 0.3, intensity: 2.2 })], 0.2);

const _a = new Vector3(); const _b = new Vector3(); const _c = new Vector3(); const _q = new Quaternion(); const _r = new Quaternion(); const _o = new Object3D(); const _m = new Matrix4();

export class FoxfireFilm extends Film {
  private readonly l = new StormLight(); private readonly storm = new Storm(this.l); private readonly stone = new WetStone(this.l); private readonly gates = new Gates(this.l, X.gates); private readonly rain = new Rain(this.l);
  private readonly wisps = new Wisps(); private readonly fires: readonly Mesh[]; private readonly webs = new Webs(); private readonly streaks: readonly Mesh[]; private readonly bolts: Mesh; private readonly tree: Mesh;
  private readonly blink = new Blink(); private readonly mirror = new Mirror('foxfire-mirror'); private readonly shade = new Shade('foxfire-shade'); private readonly eyes: readonly Mesh[]; private readonly orb: Mesh;
  /** where each tail ends now (world) */
  private readonly tips = Array.from({ length: NINE }, () => new Vector3()); private readonly head = new Vector3(); private readonly heart = new Vector3();
  private readonly path = new Float32Array(Math.max(X.streakPts, X.boltPts, X.boughPts) * 5); private readonly ends = new Float32Array(X.boughs * 8);
  private hidden: CreatureBillboard | null = null;

  constructor(d: CinemaDeps, grade: Grade, set: CinemaSet) {
    super(d, grade, set, 'foxfire');
    this.fires = this.tips.map((_, i) => this.wisps.mesh(i));
    this.streaks = [0, 1, 2].map((i) => this.webs.mesh(`streaks${i}`, 3, X.streakPts)); this.bolts = this.webs.mesh('bolts', NINE * 2, X.boltPts); this.tree = this.webs.mesh('tree', X.boughs, X.boughPts);
    this.eyes = [0, 1].map((i) => set.flares.mesh(`foxfire-eye${i}`)); this.orb = set.flares.mesh('foxfire-orb'); for (const m of [...this.eyes, this.orb]) (m.userData as unknown as SigUserData).sigColor.set(0.15, 0.95, 2.8);
    this.root.add(this.storm.mesh, this.stone.mesh, this.mirror.mesh, this.gates.path, this.gates.one, ...this.fires, ...this.streaks, this.bolts, this.tree, ...this.eyes, this.orb, this.rain.mesh, this.blink.mesh, this.shade.mesh);
    this.hideAll();
  }

  protected open(): void {
    const floor = Math.min(this.A.y, this.D.y) + 0.03; const c = this.d.center;
    this.storm.mesh.position.copy(c); this.storm.mesh.scale.setScalar(FILM.skyM); this.stone.mesh.position.copy(c).setY(floor); this.stone.mesh.scale.set(WetStone.HALF, 1, WetStone.HALF); this.stone.mid.value.copy(c).setY(floor);
    this.l.strike.value.copy(this.D).setY(floor); this.mirror.floor.value = floor;
    // the path of gates behind the fox, going back; one alone behind the foe, larger
    const turn = _q.setFromUnitVectors(_a.set(0, 0, 1), this.fw); const tall = Math.max(3.1, this.h * 1.45);
    for (let i = 0; i <= X.gates; i++) {
      const last = i === X.gates; const high = last ? Math.min(5.3, Math.max(4.1, this.dh * 1.6)) : tall * (1 - 0.03 * i);
      _o.position.copy(last ? this.D : this.A).addScaledVector(this.fw, last ? 1.75 : -(Math.max(1.35, this.h * 0.62) + i * 0.95)); _o.position.y = floor; _o.quaternion.copy(turn); _o.scale.set(high * (last ? 1.05 : 1), high, high);
      _o.updateMatrix(); if (last) this.gates.one.setMatrixAt(0, _o.matrix); else this.gates.path.setMatrixAt(i, _o.matrix);
    }
    this.gates.path.instanceMatrix.needsUpdate = true; this.gates.one.instanceMatrix.needsUpdate = true;
    this.lay(floor);
  }

  /** Lays the paths of this film's lightning: everything the charge will run along stands still from here on. */
  private lay(floor: number): void {
    const r = rng(0xf0f9); const P = this.path; const h = this.h; const top = this.D.y + 6.6;
    const jag = (out: Vector3, k: number): void => { out.x += (r() - 0.5) * k; out.y += (r() - 0.5) * k; out.z += (r() - 0.5) * k; };
    const put = (i: number, v: Vector3, u: number, w: number): void => { P[i * 5] = v.x; P[i * 5 + 1] = Math.max(floor + 0.03, v.y); P[i * 5 + 2] = v.z; P[i * 5 + 3] = u; P[i * 5 + 4] = w; };
    // the streaks: off the fan, star-wise round the foe, and up
    for (let s = 0; s < NINE; s++) {
      const a0 = (s / NINE) * Math.PI * 2; const way: Vector3[] = []; const rim = Math.max(0.95, this.dh * 0.72);
      way.push(this.at(-0.15 * h, (s / 8 - 0.5) * 1.5 * h, h * (0.35 + 0.55 * Math.sin((s / 8) * Math.PI)), new Vector3()));
      way.push(this.at(this.dist * 0.42, (s / 8 - 0.5) * 2.6, 0.35 + r() * h, new Vector3()));
      for (let k = 0; k < 5; k++) { const a = a0 + k * 2.45; way.push(new Vector3(this.D.x + Math.cos(a) * rim * (1 + 0.35 * r()), this.D.y + this.dh * (0.12 + 0.95 * r()), this.D.z + Math.sin(a) * rim * (1 + 0.35 * r()))); }
      way.push(new Vector3(this.D.x + Math.cos(a0) * 0.9, this.D.y + 3.4, this.D.z + Math.sin(a0) * 0.9), new Vector3(this.D.x + Math.cos(a0) * 0.35, top, this.D.z + Math.sin(a0) * 0.35));
      for (let i = 0; i < X.streakPts; i++) { const u = i / (X.streakPts - 1); const x = u * (way.length - 1); const k = Math.min(way.length - 2, Math.floor(x)); _a.copy(way[k]!).lerp(way[k + 1]!, x - k); if (i > 0 && i < X.streakPts - 1) jag(_a, 0.2); put(i, _a, u, 0.007 + 0.007 * r()); }
      Webs.lay(this.streaks[s % 3]!, Math.floor(s / 3), X.streakPts, P, s * 0.13);
    }
    for (const m of this.streaks) Webs.done(m);
    // the strokes: nine out of the cloud to one point, each with a fork
    for (let s = 0; s < NINE * 2; s++) {
      const main = s < NINE; const a = ((s % NINE) / NINE) * Math.PI * 2 + 0.3; const wide = 2.2 + 1.3 * ((s * 5) % 3);
      _b.set(this.D.x + Math.cos(a) * wide, top, this.D.z + Math.sin(a) * wide); _c.copy(this.D); _c.y += this.dh * 0.45;
      if (!main) { const k = 0.25 + 0.3 * r(); _b.lerp(_c, k); _c.set(_b.x + (r() - 0.5) * 2.6, _b.y - 1.6 - 1.4 * r(), _b.z + (r() - 0.5) * 2.6); }
      for (let i = 0; i < X.boltPts; i++) { const u = i / (X.boltPts - 1); _a.copy(_b).lerp(_c, u); if (i > 0 && i < X.boltPts - 1) jag(_a, (main ? 0.5 : 0.34) * (1 - u * 0.5)); put(i, _a, main ? u : 0.3 + 0.7 * u, main ? 0.02 + 0.022 * u : 0.01 * (1 - u * 0.7)); }
      Webs.lay(this.bolts, s, X.boltPts, P, s * 0.17);
    }
    Webs.done(this.bolts);
    // the tree: a trunk, and every bough out of an older one, thinner, farther out
    const E = this.ends;   // per bough: where it ends, the way it goes, when it is done, how thick it is
    for (let s = 0; s < X.boughs; s++) {
      const par = s === 0 ? -1 : s < 6 ? 0 : 1 + Math.floor((s - 6) / 3) % Math.max(1, s - 1); const o = s * 8; let u0: number; let thick: number; let long: number;
      if (par < 0) { _b.copy(this.D).setY(floor); _c.set((r() - 0.5) * 0.1, 1, (r() - 0.5) * 0.1).normalize(); u0 = 0; thick = 0.062; long = 2.3; }
      else { const q = par * 8; _b.set(E[q]!, E[q + 1]!, E[q + 2]!); u0 = E[q + 6]!; thick = E[q + 7]! * (par === 0 ? 0.62 : 0.66); const a = s * 2.399 + r() * 0.9; const out = par === 0 ? 0.75 : 0.95; _c.set(E[3 + q]! + Math.cos(a) * out, E[q + 4]! * 0.8 + 0.12, E[q + 5]! + Math.sin(a) * out).normalize(); long = (par === 0 ? 1.5 : 1.15) * (0.75 + 0.5 * r()) * Math.pow(0.9, s / 12); }
      const u1 = Math.min(1, u0 + long / 6.2); _a.copy(_b);
      for (let i = 0; i < X.boughPts; i++) {
        const k = i / (X.boughPts - 1); _o.position.copy(_b).addScaledVector(_c, long * k); _o.position.y += par > 0 ? 0.25 * long * k * k : 0; if (i > 0) { jag(_o.position, 0.17 * Math.min(1, long * 0.6)); _a.copy(_o.position); }
        // never out of the sky
        _a.sub(this.d.center); if (_a.length() > 8.1) _a.multiplyScalar(8.1 / _a.length()); _a.add(this.d.center); put(i, _a, lerp(u0, u1, k), Math.max(0.0035, thick * (1 - 0.35 * k)));
      }
      E[o] = _a.x; E[o + 1] = _a.y; E[o + 2] = _a.z; E[3 + o] = _c.x; E[o + 4] = _c.y; E[o + 5] = _c.z; E[o + 6] = u1; E[o + 7] = Math.max(0.005, thick * 0.65);
      Webs.lay(this.tree, s, X.boughPts, P, s * 0.07);
    }
    Webs.done(this.tree);
  }

  protected shoot(t: number, hit: Hit): void {
    // the rain falls slower and slower, hangs, and falls again at the end
    const slow = t < X.dropsMs - 120 ? t : X.dropsMs - 120 + 130 * easeOut(seg(t, X.dropsMs - 120, X.hushMs - 40)); const again = Math.max(0, t - X.backMs - 60); const rain = (slow + again * seg(t, X.backMs + 60, X.backMs + 500)) / 1000;
    const still = smooth(seg(t, X.dropsMs - 90, X.hushMs - 70)) * (1 - smooth(seg(t, X.backMs + 40, X.backMs + 260)));
    this.aim(t); this.body(t, hit); this.world(t, rain, still, hit); this.nine(t, hit); this.strike(t, hit); this.lens(t);
  }

  /** The tips of the nine tails, the head: off the joints, or a fan where a body of its size would have them. */
  private aim(t: number): void {
    const h = this.h; this.headAt(this.head);
    for (let i = 0; i < NINE; i++) {
      const p = this.tips[i]!;
      if (this.joint(`tail${i + 1}a`, _a) && this.joint(`tail${i + 1}b`, _b)) p.copy(_b).addScaledVector(_c.subVectors(_b, _a), 1.02);
      else { const a = (i / 8 - 0.5) * 3.5; this.at(-0.3 * h, Math.sin(a) * 0.62 * h, h * (0.32 + 0.66 * Math.cos(a) * seg(t, litAt(i) - 150, litAt(i))), p); }
    }
  }

  /** Here, and then not, and then here again. */
  private body(t: number, hit: Hit): void {
    const gone = t >= X.goneMs + 12 && t < X.treeMs + 120;
    if (gone !== (this.hidden !== null)) { if (gone) { this.hidden = this.user; this.user.setShown(false); } else { this.hidden?.setShown(true); this.hidden = null; } }
    if (gone && this.hidden !== this.user) { this.hidden?.setShown(true); this.hidden = this.user; this.user.setShown(false); }
    if (hit(X.goneMs + 12)) { this.burst(GONE, 'user', 600); this.d.rig.shake(0.35, 160); }
    if (hit(X.treeMs + 130)) this.burst(BACK, 'user', 500);
  }

  // ---- the night ------------------------------------------------------------------------------------------------------------------

  private world(t: number, rain: number, still: number, hit: Hit): void {
    const d = this.d; const l = this.l; const s = t / 1000; const g = this.stone;
    l.level.value = env(t, 40, 330, X.homeMs + 60, X.homeMs + 480); const on = l.level.value > 0.002; this.storm.mesh.visible = g.mesh.visible = on; this.gates.path.visible = on && t < X.treeMs; this.gates.one.visible = on && t >= X.roundMs;
    l.time.value = rain + 0.16 * Math.max(0, t - X.goneMs) / 1000; this.webs.time.value = s; this.wisps.time.value = s - (t > X.hushMs ? 0.9 * (Math.min(t, X.goneMs) - X.hushMs) / 1000 : 0);
    // far lightning: once behind the band, once behind the face
    const far = (at: number): number => (t < at ? 0 : Math.exp(-(t - at) / 130) * (0.65 + 0.35 * Math.cos((t - at) * 0.07)));
    l.sheet.value = (far(430) * 0.55 + far(1160) * 0.35 + far(1830) * 0.35) * (t < X.dropsMs ? 1 : 0); l.sheetAt.value.copy(this.fw).multiplyScalar(-1).addScaledVector(this.rt, t < 1000 ? -0.8 * this.s : 0.5 * this.s);
    const since = t - X.impactMs; const print = since >= -8 && t < X.treeMs; const wane = 1 - smooth(seg(t, X.backMs - 150, X.homeMs + 200));
    l.ink.value = print ? 1 : 0; l.glare.value = since < -8 ? 0.5 * easeIn(seg(t, X.upMs - 60, X.impactMs)) : (0.5 + 1.6 * Math.exp(-since / 190)) * wane * (0.88 + 0.12 * Math.sin(s * 61));
    l.eye.value = env(t, X.roundMs + 60, X.impactMs, X.treeMs + 260, X.backMs + 300) * (since > 0 ? 1.15 : 1);
    g.rain.value = 1 - 0.55 * still; g.fern.value = easeOut(seg(since, 0, 420)); g.fernHeat.value = since > 0 ? 0.35 + Math.exp(-since / 420) * 1.1 - 0.35 * seg(t, X.backMs, X.homeMs + 300) : 0;
    g.waveR.value = easeOut(seg(since, 60, 900)) * 7; g.wave.value = since > 60 ? 1 - seg(since, 60, 900) : 0;
    const R = this.rain; R.fall.value = rain * 9.5; R.still.value = still; R.level.value = env(t, 60, 400, X.homeMs + 20, X.homeMs + 420) * (print ? 0.4 : 1); R.mesh.visible = R.level.value > 0.002;
    const m = this.mirror; m.time.value = rain; m.tremble.value = 0.09 * (1 - 0.7 * still); m.light.value.set(0.12, 0.17, 0.3).multiplyScalar(1 + 1.5 * this.glow()); m.edge.value.set(0.04, 0.3, 0.9).multiplyScalar(0.3 + this.glow()); m.from.value.copy(this.head).addScaledVector(UP, 0.4 * this.h).addScaledVector(this.fw, -0.3 * this.h); m.clear.value = this.h * 1.15;
    m.ringR.value = g.waveR.value; m.ringAt.value.copy(this.D); m.ring.value = g.wave.value * 0.2; m.follow(this.hidden === null ? this.user : null, l.level.value * 0.8);
    if (hit(X.roundMs)) d.rig.shake(0.18, X.impactMs - X.roundMs);
    if (hit(X.treeMs)) d.rig.shake(0.75, 700);
    const hot = env(t, 200, 700, X.homeMs - 100, X.homeMs + 450); d.beacons(hot, 0.1, 0.5, 1.5, lerp(1, 0.25 + 0.5 * this.glow() + l.glare.value * 0.5 - 0.1 * still, hot));
    const dark = env(t, 60, 420, X.homeMs - 60, X.homeMs + 520);
    this.grade(dark, lerp(0.34, 0.26, still * (t < X.goneMs ? 1 : 0)) + 0.16 * Math.min(1.2, l.glare.value) + 0.22 * l.sheet.value + 0.06 * this.glow() + (print ? 0.4 : 0), 0.6);
  }
  /** How many of the nine burn (0..1). */
  private glow(): number { let k = 0; for (const u of this.l.fires) k += (u.value as Vector4).w; return Math.min(1, k / NINE); }

  // ---- the nine fires ---------------------------------------------------------------------------------------------------------------

  private nine(t: number, hit: Hit): void {
    const h = this.h; const cam = this.d.rig.camera; _c.setFromMatrixColumn(cam.matrixWorld, 0);
    for (let i = 0; i < NINE; i++) {
      const born = litAt(i); const age = t - born; const catching = age > 0 ? easeOut(clamp01(age / 150)) * (1 + 0.9 * Math.exp(-age / 90)) : 0; const again = 0.5 * env(t, X.backMs - 120 + i * 30, X.backMs + 80 + i * 30, X.homeMs, X.homeMs + 300);
      const lv = t < X.goneMs + 30 + i * 9 ? catching : again; const flick = 0.9 + 0.1 * Math.sin(t * 0.023 + i * 2.1); const fire = this.l.fires[i]!.value as Vector4; const p = this.tips[i]!;
      const big = h * 0.3 * (0.8 + 0.2 * catching); _a.copy(p); _a.y += big * 0.18; fire.set(_a.x, _a.y, _a.z, lv * flick);
      const m = this.fires[i]!; const u = m.userData as unknown as WispData; u.foxLevel = lv * flick; u.foxLean = 0.12 * Math.sin(t * 0.004 + i); m.visible = lv > 0.01; m.position.copy(_a); m.quaternion.copy(cam.quaternion); m.scale.setScalar(big);
      if (hit(born)) this.burst(CATCH, _a, 300);
    }
    // the orb in its paw until the tails have taken its light; the eyes
    const o = this.joint('orb', _a) ? 1 : 0; this.orb.position.copy(_a); this.orb.quaternion.copy(cam.quaternion); this.orb.scale.setScalar(h * 0.42); alphaOf(this.orb, o * (this.hidden === null ? 1 : 0) * (t > X.leadMs && t < X.tailsMs ? 0.12 : 0.4) * env(t, 100, 500, 1900, 2300));
    for (let i = 0; i < 2; i++) { const e = this.eyes[i]!; if (this.hidden !== null || !this.joint(i === 0 ? 'eyeL' : 'eyeR', _a)) { alphaOf(e, 0); continue; } e.position.copy(_a).addScaledVector(_b.subVectors(cam.position, _a).normalize(), h * 0.03); e.quaternion.copy(cam.quaternion); const k = Math.max(pulse(t, X.leadMs + 60, X.tailsMs + 40) * 0.6, 0.75 * env(t, X.hushMs - 40, X.hushMs + 30, X.goneMs - 20, X.goneMs + 12)); e.scale.setScalar(h * lerp(0.05, 0.11, k)); alphaOf(e, k); }
  }

  // ---- the lightning ----------------------------------------------------------------------------------------------------------------

  private strike(t: number, hit: Hit): void {
    for (let i = 0; i < 3; i++) { const k = seg(t, X.goneMs + 14 + i * 24, X.impactMs - 46 + i * 10); light(this.streaks[i]!, t > X.goneMs && t < X.impactMs - 6 ? 1 : 0, 0.02 + k * 1.02, 0.2, 1); }
    const since = t - X.impactMs; light(this.bolts, t > X.impactMs - 34 && since < 330 ? (1 - seg(since, 130, 330)) * (since >= -8 && t < X.treeMs ? 0.5 : 1) : 0, easeOut(seg(t, X.impactMs - 34, X.impactMs - 2)) * 1.06, 4, 1);
    // the tree: up in a fifth of a second, white, and then it only cools
    const grow = seg(t, X.impactMs + 40, X.treeMs + 190); const cool = seg(t, X.treeMs + 300, X.homeMs + 100);
    light(this.tree, since > 40 ? (1 - easeIn(seg(t, X.backMs + 150, X.homeMs + 260))) * lerp(1, 0.75, cool) : 0, easeOut(grow) * 1.08, 4, 1.15 - 0.95 * cool);
    if (hit(X.treeMs - 20)) this.burst(HIT, 'foe', 900);   // not in the frame the blow is held on
    const print = since >= -8 && t < X.treeMs; const s = this.shade; s.time.value = t / 1000; s.eaten.value = lerp(0, 0.12, seg(t, X.impactMs + 20, X.treeMs)); s.size.value = this.dh; s.middle.value.copy(this.D).setY(this.D.y + this.dh * 0.5); s.from.value.copy(this.D).setY(this.D.y + 6); s.dark.value.set(0.002, 0.006, 0.03); s.burn.value.set(0.3, 0.85, 1.5);
    s.follow(this.foe, print ? 1 : 0);
  }

  // ---- the lens ---------------------------------------------------------------------------------------------------------------------

  private lens(t: number): void {
    const c = this.d.rig.cine; const h = this.h; const L = this.dist; const e = this.dh;
    if (t < X.leadMs) {
      const k = smooth(seg(t, 0, X.leadMs)); this.at(lerp(2.0, 1.55, k) * h, lerp(0.62, 0.42, k) * h, lerp(0.3, 0.26, k) * h, c.pos); this.at(0, 0.05 * h, 0.52 * h, c.look); c.fov = lerp(50, 46, k);
    } else if (t < X.tailsMs) {
      const k = easeOut(seg(t, X.leadMs, X.tailsMs)); c.look.copy(this.head).addScaledVector(this.fw, 0.1 * h); c.look.y += 0.07 * h;
      c.pos.copy(c.look).addScaledVector(this.fw, lerp(0.56, 0.47, k) * h).addScaledVector(this.rt, lerp(0.3, 0.2, k) * h * this.s); c.pos.y += lerp(-0.07, -0.03, k) * h; c.fov = lerp(38, 31, k); c.roll = lerp(0.13, 0.05, k) * this.s;
    } else if (t < X.crownMs) {
      // dead centre, off the stone
      const k = smooth(seg(t, X.tailsMs, X.crownMs)); this.at(lerp(0.98, 1.22, k) * h, 0.02 * h, lerp(0.09, 0.14, k) * h, c.pos); this.at(-0.15 * h, 0, lerp(0.38, 0.5, k) * h, c.look); c.fov = lerp(58, 63, k);
    } else if (t < X.dropsMs) {
      // over the fan: round the last fires and up
      const k = seg(t, X.crownMs, X.dropsMs); const a = lerp(0.55, 1.35, smooth(k)) * this.s; const r = lerp(0.95, 1.05, k) * h;
      this.at(Math.cos(a) * r - 0.05 * h, Math.sin(a) * r * this.s, lerp(0.82, 1.28, easeOut(k)) * h, c.pos); this.at(-0.16 * h, 0, lerp(0.72, 0.5, k) * h, c.look); c.fov = lerp(54, 60, k); c.roll = lerp(-0.1, 0.04, k) * this.s;
    } else if (t < X.hushMs) {
      // low through the drops, the fox out beyond them
      const k = easeOut(seg(t, X.dropsMs, X.hushMs)); this.at(lerp(1.35, 1.2, k) * h, lerp(1.0, 0.86, k) * h, lerp(0.34, 0.3, k) * h, c.pos); this.at(0, 0.05 * h, 0.44 * h, c.look); c.fov = lerp(44, 38, k); c.roll = -0.04 * this.s;
    } else if (t < X.roundMs) {
      // over the foe's shoulder
      const k = seg(t, X.hushMs, X.goneMs); const f = Math.max(0.9, e); this.at(L + lerp(0.95, 0.85, k) * f, lerp(1.0, 0.92, k) * f, Math.max(0.5, 0.62 * e), c.pos); this.at(0, -0.12 * h, 0.5 * h, c.look); c.fov = lerp(42, 39, k) + 7 * easeOut(seg(t, X.goneMs, X.roundMs));
    } else if (t < X.upMs) {
      // round the foe, fast
      const k = seg(t, X.roundMs, X.upMs); const a = lerp(0.5, 2.5, smooth(k)) * this.s; const r = Math.min(3.0, Math.max(2.1, e * 1.5)); this.at(L - Math.cos(a) * r, Math.sin(a) * r * this.s, lerp(1.25, 0.5, k) * Math.max(0.9, e * 0.8), c.pos); this.at(L, 0, 0.55 * e + 0.2, c.look); c.fov = lerp(58, 66, k); c.roll = lerp(0.12, -0.1, k) * this.s;
    } else if (t < X.treeMs) {
      // under the gate behind the foe: the eye of the storm, and what comes down out of it
      const k = seg(t, X.upMs, X.impactMs); const down = smooth(seg(t, X.impactMs - 90, X.impactMs - 20)); const r = Math.max(1.65, e * 1.22);
      this.at(L - r, 0.34 * r * (1 - 0.5 * down), 0.12 + 0.05 * e, c.pos); this.at(L + lerp(0.2, 0.9, down), 0, lerp(3.6, Math.max(1.5, e * 0.95), down), c.look); c.fov = lerp(66, 70, k); c.roll = 0.06 * this.s * (1 - down);
    } else if (t < X.backMs) {
      // from the side, low: the tree from the stone to the clouds
      const k = seg(t, X.treeMs, X.backMs); const kick = Math.exp(-(t - X.treeMs) / 120); this.at(L - lerp(3.0, 2.7, k), lerp(4.4, 4.9, k), lerp(0.28, 0.4, k), c.pos); this.at(L - 0.15, 0, lerp(2.0, 2.25, k), c.look); c.fov = lerp(66, 62, k) + 6 * kick; c.roll = 0.04 * this.s * kick;
    } else {
      // behind the fox, low
      const k = seg(t, X.backMs, X.homeMs + 300); this.at(lerp(-1.0, -1.2, k) * h, lerp(1.05, 1.2, k) * h, lerp(0.42, 0.56, k) * h, c.pos); this.at(L * 0.8, 0.02 * h, lerp(0.95, 0.72, k) * h, c.look); c.look.lerp(c.pos, 0.35); c.fov = lerp(62, 58, k);
    }
  }

  protected override last(t: number): void {
    const b = this.blink; const c = this.d.rig.cine; const cam = this.d.rig.camera;
    b.white.value = 0; b.dark.value = 0.75 * env(t, X.hushMs - 40, X.hushMs + 20, X.goneMs, X.goneMs + 60); b.mesh.visible = b.white.value > 0.004 || b.dark.value > 0.004; if (!b.mesh.visible) return;
    _m.lookAt(c.pos, c.look, UP); _q.setFromRotationMatrix(_m); if (c.roll !== 0) _q.multiply(_r.setFromAxisAngle(_a.set(0, 0, 1), c.roll)); const z = 1.2; const tall = 2 * z * Math.tan((c.fov * Math.PI) / 360) * 1.08;
    b.mesh.quaternion.copy(_q); b.mesh.position.copy(c.pos).addScaledVector(_a.set(0, 0, -1).applyQuaternion(_q), z); b.mesh.scale.set(tall * cam.aspect, tall, 1);
  }

  protected hideAll(): void {
    this.hidden?.setShown(true); this.hidden = null;
    for (const m of [this.storm.mesh, this.stone.mesh, this.gates.path, this.gates.one, this.rain.mesh, this.blink.mesh, ...this.fires, ...this.streaks, this.bolts, this.tree]) m.visible = false;
    for (const m of [...this.eyes, this.orb]) alphaOf(m, 0);
    this.mirror.drop(); this.shade.drop();
  }

  dispose(): void {
    for (const m of [this.storm.mesh, this.stone.mesh, this.rain.mesh, this.blink.mesh]) { m.geometry.dispose(); (m.material as { dispose(): void }).dispose(); }
    this.gates.dispose(); this.wisps.dispose(); this.webs.dispose(); this.mirror.dispose(); this.shade.dispose();
  }
}
