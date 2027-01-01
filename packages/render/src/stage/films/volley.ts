/**
 * The film of the Vendetta Volley, the signature move of Castlemaw's Rage Form (films/film.ts: the clock every film shares):
 *
 *   0     the cut-in band. Behind it the square of a burning city comes up, black rain, searchlights in the smoke, a hulk in the middle
 *   1100  the eyes, close, red smoke and rain
 *   1450  from the stones: both guns go up (1640) and come down level, straight at the lens (1800)
 *   1860  into a barrel: it lights from inside, the clicks of the locks, the face behind it
 *   2150  through the scope: the foe; it closes, closes again (2290, 2410), the searchlights find it, locked (2480)
 *   2550  the rain stands still in the air. One spent case falls, turning, and touches the ground at 2690
 *   2700  along the barrels: the salvo
 *   2850  time all but stops: between the rounds, past the lens, from the guns to the foe
 *   3010  the foe walled in by explosions
 *   3200  the heavy round lands (the damage frame): the sky one fire, the skull black in it, the gunner black before it
 *   3270  low beside it: the blast boils up, and the skull stands in its smoke with fire in its eyes
 *   3700  over the gunner's shoulder, its barrels smoking: the skull over the city
 *   4300  the lens goes home, there at 4900
 *
 * One flash. What the guns throw on the square swells and falls, it does not blink.
 */
import { DynamicDrawUsage, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three/webgpu';
import type { BufferGeometry, Mesh, MeshBasicNodeMaterial } from 'three/webgpu';
import type { CinemaDeps, CinemaSet, Grade } from '../cinema.js';
import { PH, alphaOf, easeIn, easeOut, env, lerp, linInto, pulse, recipe, rng, seg } from '../signatureKit.js';
import type { SigUserData } from '../signatureKit.js';
import { FILM, Film, UP, smooth } from './film.js';
import type { Hit } from './film.js';
import { Mover, beforeLens } from './sunbreakerKit.js';
import { Booms, Muzzles, Rain, Ruins, Scope, Searchlights, SkullCloud, Street, WarSky, boom, caseGeometry, roundGeometry } from './volleyKit.js';

const V = Object.freeze({
  gunsMs: 1450, hoistMs: 1640, slamMs: 1800, barrelMs: 1860, scopeMs: 2150, lockMs: 2480, hushMs: 2550, tingMs: 2690, fireMs: FILM.releaseMs, slowMs: 2850, wallMs: 3010, heavyMs: 3090, hitMs: FILM.impactMs, skullMs: 3270, wideMs: 3700,
  /** when each barrel fires (the body's clip kicks on the same beats), the rounds that leave with every shot, and how long one flies (ms) */
  left: [2700, 2765, 2830, 2895, 2960, 3025] as const, right: [2732, 2797, 2862, 2927, 2992] as const, each: 3, flight: 125,
});
const SHOTS = V.left.length + V.right.length; const ROUNDS = SHOTS * V.each; const CASES = 26; const BOOMS = 8; const RINGS = 7;
/** The explosions round the foe: when, along the line and to the lens' side (shares of a ring round it), how big. */
const WALL = [[3012, 0.9, -0.5, 0.9], [3038, -0.5, -1.0, 0.75], [3060, 1.1, 0.35, 0.7], [3084, 0.2, -1.15, 1.05], [3108, -0.95, -0.5, 0.6], [3130, 1.0, -0.95, 1.0], [3154, 0.55, 0.95, 0.5], [3172, -0.2, -0.8, 0.8]] as const;

const SPARKS = recipe('film_volley_sparks', [
  PH({ motion: 'burst', count: 70, color: '#ff8a2a', color2: '#fff0c0', shape: 'streak', size: 0.09, sizeEnd: 0.1, lifeMs: 420, spreadMs: 20, speed: 5.5, drag: 1.6, gravity: 9, intensity: 3 }),
], 0.3);
const EMBERS = recipe('film_volley_embers', [
  PH({ motion: 'rise', count: 90, color: '#ff6a1a', color2: '#ffc27a', shape: 'pixel', size: 0.05, sizeEnd: 0.4, lifeMs: 1500, spreadMs: 1200, radius: 3, height: 0.05, gravity: -0.9, speed: 0.9, swirl: 0.6, intensity: 2.2 }),
], 0.1);
const GRIT = recipe('film_volley_grit', [
  PH({ motion: 'burst', count: 46, color: '#ff7a1a', color2: '#ffe0a0', shape: 'streak', size: 0.12, sizeEnd: 0.1, lifeMs: 520, spreadMs: 20, speed: 8, drag: 1.6, gravity: 7, intensity: 2.8 }),
], 0.4);
const BLAST = { ...recipe('film_volley_blast', [
  PH({ motion: 'burst', count: 230, color: '#ff6a1a', color2: '#fff0c0', shape: 'streak', size: 0.18, sizeEnd: 0.05, lifeMs: 950, spreadMs: 50, speed: 13, drag: 1.5, gravity: 8, height: 0.35, intensity: 3.1 }),
  PH({ motion: 'rise', count: 170, color: '#ff5a10', color2: '#ffd08a', shape: 'pixel', size: 0.07, sizeEnd: 0.4, lifeMs: 1900, spreadMs: 900, radius: 2, height: 0.1, gravity: -1.5, speed: 1.6, swirl: 1.3, intensity: 2.4 }),
], 1), chroma: { amount: 0.022, ms: 260 } };

const _a = new Vector3(); const _b = new Vector3(); const _c = new Vector3(); const _o = new Vector3(); const _s = new Vector3(); const _q = new Quaternion(); const _r = new Quaternion(); const _m = new Matrix4(); const _hide = new Matrix4().makeScale(0, 0, 0); const Z = new Vector3(0, 0, 1);

/** The film's own clock (ms): it all but stops for the held breath and between the rounds. */
function warp(t: number): number {
  return Math.min(t, V.hushMs) + 0.03 * Math.max(0, Math.min(t, V.fireMs) - V.hushMs) + Math.max(0, Math.min(t, V.slowMs) - V.fireMs) + 0.085 * Math.max(0, Math.min(t, V.wallMs) - V.slowMs) + Math.max(0, t - V.wallMs);
}

export class VendettaVolleyFilm extends Film {
  protected override readonly foeMs: number = V.scopeMs - 20;
  private readonly sky = new WarSky(); private readonly street = new Street(); private readonly ruins = new Ruins(); private readonly rain = new Rain(); private readonly lamps = new Searchlights(); private readonly fires = new Booms(); private readonly muzzles = new Muzzles();
  private readonly skull = new SkullCloud(); private readonly scope = new Scope();
  private readonly beams: readonly Mesh[]; private readonly wall: readonly Mesh[]; private readonly great: readonly Mesh[]; private readonly flash: readonly Mesh[]; private readonly eyes: readonly Mesh[];
  private readonly lead: InstancedMesh; private readonly brass: InstancedMesh; private readonly leadGeo: BufferGeometry; private readonly brassGeo: BufferGeometry;
  private readonly tails: readonly Mesh[]; private readonly rings: readonly Mesh[]; private readonly heavyTail: Mesh;
  private readonly seeds: readonly (readonly [number, number, number, number])[];
  private readonly it = new Mover();

  /** the muzzles, the lens' side first; the head; where the salvo goes */
  private readonly muz = [new Vector3(), new Vector3()] as const; private readonly head = new Vector3(); private readonly target = new Vector3(); private readonly caseAt = new Vector3();

  constructor(d: CinemaDeps, grade: Grade, set: CinemaSet) {
    super(d, grade, set, 'volley');
    const k = d.kit; const r = rng(0x70a5);
    this.seeds = Array.from({ length: ROUNDS + CASES }, () => [r(), r(), r(), r()] as const);
    this.beams = [0, 1, 2].map((i) => this.lamps.mesh(`volley-lamp${i}`)); this.wall = WALL.map((_, i) => this.fires.mesh(`volley-boom${i}`, 3.1 * i + 1)); this.great = [0, 1, 2].map((i) => this.fires.mesh(`volley-great${i}`, 41 + 7.7 * i));
    this.flash = [0, 1].map((i) => this.muzzles.mesh(`volley-muzzle${i}`)); this.eyes = [0, 1].map((i) => set.flares.mesh(`volley-eye${i}`));
    for (const m of this.eyes) linInto('#ff2a0c', 2.4, (m.userData as unknown as SigUserData).sigColor);
    this.leadGeo = roundGeometry(); this.brassGeo = caseGeometry();
    const made = (g: BufferGeometry, n: number, name: string, core: readonly [number, number, number], rim: readonly [number, number, number]): InstancedMesh => {
      const m = new InstancedMesh(g, k.solid, n); m.name = `ewa:cinema:volley-${name}`; m.frustumCulled = false; m.castShadow = false; m.visible = false; m.layers.mask = this.beams[0]!.layers.mask; m.instanceMatrix.setUsage(DynamicDrawUsage);
      m.userData = { sigColor: new Vector3(...core), sigColor2: new Vector3(...rim), sigAlpha: 1, sigRim: 0 }; return m;
    };
    this.lead = made(this.leadGeo, ROUNDS + 1, 'lead', [0.34, 0.12, 0.035], [3.4, 1.3, 0.22]); this.brass = made(this.brassGeo, CASES, 'brass', [0.3, 0.13, 0.025], [1.9, 1.05, 0.36]);
    this.tails = Array.from({ length: ROUNDS }, (_, i) => k.glowMesh(k.cone, `ewa:cinema:volley-tail${i}`, '#ff8a2a', 3, 0.1)); this.rings = Array.from({ length: RINGS }, (_, i) => k.glowMesh(k.ringThin, `ewa:cinema:volley-ring${i}`, '#bcd0e8', 1.5, 0));
    this.heavyTail = k.glowMesh(k.cone, 'ewa:cinema:volley-heavy', '#ff9a3a', 3.4, 0.1);
    this.root.add(this.sky.mesh, this.street.mesh, this.ruins.mesh, this.rain.mesh, ...this.beams, ...this.wall, ...this.great, ...this.flash, ...this.eyes, this.lead, this.brass, ...this.tails, ...this.rings, this.heavyTail, this.skull.mesh, this.scope.mesh);
    this.hideAll();
  }

  protected open(): void {
    const c = this.d.center; const g = this.street; const yaw = Math.atan2(-this.fw.z, this.fw.x);
    this.sky.mesh.position.copy(c); this.sky.mesh.scale.setScalar(FILM.skyM);
    g.mesh.position.copy(this.A).addScaledVector(this.fw, Street.HALF * 0.3); g.mesh.position.y = Math.min(this.A.y, this.D.y) + 0.03; g.mesh.rotation.set(0, yaw, 0); g.mesh.scale.set(Street.HALF, 1, Street.HALF); g.foe.value = this.dist;
    // the ruins stand on the side the lens never goes to: their z runs away from it
    const r = this.ruins.mesh; r.position.copy(c).setY(this.A.y - 0.05); _b.copy(this.rt).multiplyScalar(-this.s); _m.makeBasis(_a.crossVectors(UP, _b), UP, _b); r.quaternion.setFromRotationMatrix(_m); r.scale.setScalar(1);
    this.rain.middle.value.copy(c).setY(this.A.y - 0.2);
    this.target.copy(this.D); this.target.y += 0.5 * this.dh;
    this.ruins.foe.value.copy(this.target); this.ruins.me.value.copy(this.A).addScaledVector(this.fw, 0.6 * this.h).setY(this.A.y + 0.5 * this.h);
    this.it.begin(this.foe, c);
  }

  protected shoot(t: number, hit: Hit): void {
    this.aim(t); this.lens(t); this.world(t, hit); this.guns(t, hit); this.salvo(t); this.casings(t); this.blasts(t, hit);
  }

  private aim(t: number): void {
    const h = this.h;
    for (let i = 0; i < 2; i++) { const e = i === 0 ? 1 : -1; const n = e * this.s > 0 ? 'R' : 'L'; if (!this.joint(`blast${n}`, this.muz[i]!)) this.at(0.5 * h, 0.3 * h * e, 0.56 * h, this.muz[i]!); }
    this.headAt(this.head); this.head.addScaledVector(this.fw, 0.1 * h);
    // what stands in the fire is thrown about by it
    const q = t >= V.wallMs && t < V.hitMs ? 1 : 0; const j = t >= V.hitMs ? Math.min(0.5 * this.dh, 0.8) * easeOut(seg(t, V.hitMs, V.hitMs + 240)) * (1 - seg(t, V.wideMs, V.wideMs + 1)) : 0;
    this.it.by(_o.copy(this.fw).multiplyScalar(j + q * 0.05 * this.dh * Math.sin(t * 0.21)).addScaledVector(this.rt, q * 0.05 * this.dh * Math.sin(t * 0.17 + 1)));
  }

  // ---- the city ------------------------------------------------------------------------------------------------------------

  private world(t: number, hit: Hit): void {
    const d = this.d; const w = warp(t) / 1000; const a = this.sky; const g = this.street; const r = this.ruins; const n = this.rain;
    const still = Math.max(seg(t, V.hushMs - 30, V.hushMs + 30) * (1 - seg(t, V.fireMs - 5, V.fireMs + 25)), seg(t, V.slowMs - 5, V.slowMs + 10) * (1 - seg(t, V.wallMs - 5, V.wallMs + 20)));
    for (const u of [a.time, g.time, n.time, this.lamps.time, this.fires.time, this.skull.time]) u.value = w;
    this.scope.time.value = t / 1000;
    const level = env(t, 40, 340, FILM.homeMs + 40, FILM.homeMs + 470); const print = t >= V.hitMs && t < V.skullMs ? 1 : 0;
    const gun = 0.24 * env(t, 1900, 2400, V.hushMs - 20, V.hushMs + 30) + env(t, V.fireMs, V.fireMs + 40, 3060, 3160) * (0.93 + 0.07 * Math.sin(t * 0.045)); const wall = env(t, V.wallMs, V.wallMs + 60, V.hitMs, V.hitMs + 300) * 0.7; const land = t >= V.hitMs ? Math.exp(-(t - V.hitMs) / 620) : 0; const fire = Math.max(wall, land * 1.5 + 0.35 * env(t, V.hitMs, V.hitMs + 50, FILM.homeMs - 100, FILM.homeMs + 400));
    a.level.value = level; a.mesh.visible = level > 0.002; a.boom.value = Math.max(fire * 0.55, 0.5 * pulse(t, 250, 900), 0.6 * pulse(t, 1500, 2050)); a.flash.value = print; _a.copy(this.target).setY(this.A.y + 1.2).sub(a.mesh.position).normalize(); if (t < V.hushMs) _a.copy(this.fw).multiplyScalar(-0.7).addScaledVector(this.rt, -0.7 * this.s).setY(0.1).normalize(); if (print > 0) a.at.value.copy(this.printAt); else a.at.value.copy(_a);
    g.level.value = level; g.mesh.visible = a.mesh.visible; g.gun.value = gun; g.fire.value = fire; g.flash.value = print; g.burst.value = t < V.wallMs ? 0 : lerp(1.2, Math.max(2.6, 1.3 * this.h), easeOut(seg(t, V.hitMs, V.hitMs + 300)));
    r.level.value = level; r.mesh.visible = a.mesh.visible; r.gun.value = gun; r.fire.value = fire; r.flash.value = print;
    n.level.value = level * (1 - print); n.mesh.visible = n.level.value > 0.004; n.still.value = still; n.lit.value = Math.min(1, gun * 0.9 + fire * 0.6);

    // the searchlights: they wander over the ruins until they find the foe
    const found = smooth(seg(t, V.lockMs - 190, V.lockMs)) * (1 - seg(t, V.hitMs, V.hitMs + 300)); const s = w;
    this.lamps.level.value = level * (1 - print) * lerp(0.5, 0.34, found);
    for (let i = 0; i < 3; i++) {
      const m = this.beams[i]!; const e = i - 1; m.position.copy(d.center).addScaledVector(this.fw, e * 4.6 + 0.6).addScaledVector(this.rt, -this.s * (6.9 - 1.1 * Math.abs(e))).setY(this.A.y + 0.5);
      _b.copy(m.position).addScaledVector(this.fw, 3.4 * Math.sin(s * 0.9 + i * 2.1)).addScaledVector(this.rt, this.s * (1.4 + 1.6 * Math.cos(s * 0.7 + i))); _b.y += 6.5; _b.lerp(_c.copy(this.target), found); m.lookAt(_b);
      m.scale.set(0.95, 0.95, 9.5); m.visible = this.lamps.level.value > 0.004;
    }

    if (hit(200)) this.burst(EMBERS, 'user', 1500);
    if (hit(V.hoistMs - 30)) d.rig.shake(0.12, 200);
    if (hit(V.slamMs)) { d.rig.shake(0.5, 240); this.burst(SPARKS, this.muz[0], 420); this.burst(SPARKS, this.muz[1], 420); }
    if (hit(1910)) { this.burst(SPARKS, this.muz[0], 420); d.rig.shake(0.16, 90); }
    if (hit(2010)) { this.burst(SPARKS, this.muz[0], 420); d.rig.shake(0.16, 90); }
    if (hit(V.lockMs)) d.rig.shake(0.08, 60);
    if (hit(V.fireMs)) d.rig.shake(0.5, 150);
    if (hit(V.wallMs)) d.rig.shake(0.55, 190);
    const dark = env(t, 60, 420, FILM.homeMs - 60, FILM.homeMs + 520);
    d.beacons(env(t, 200, 700, FILM.homeMs - 100, FILM.homeMs + 450), 1.5, 0.55, 0.15, 0.22 + 0.5 * gun + fire);
    if (print > 0) this.grade(1, 0.2, 0.2); else this.grade(dark, 0.62 + 0.14 * gun + 0.16 * Math.min(1, fire) - 0.16 * seg(t, V.hushMs - 20, V.hushMs + 30) * (1 - seg(t, V.fireMs - 5, V.fireMs)), 0.55);
  }

  // ---- the guns ------------------------------------------------------------------------------------------------------------

  private guns(t: number, hit: Hit): void {
    const h = this.h; const cam = this.d.rig.camera; const charge = seg(t, 1960, 2400) * (1 - seg(t, V.hushMs - 30, V.hushMs + 20));
    for (let i = 0; i < 2; i++) {
      // the lens' side is its right when s is 1; the left barrel fires first
      const list = (i === 0) === (this.s > 0) ? V.right : V.left; let last = -1; let k = 0; for (let j = 0; j < list.length; j++) if (t >= list[j]!) { last = list[j]!; k = j + 1; }
      const since = last < 0 ? 1e9 : t - last; const slow = t >= V.slowMs && t < V.wallMs; const live = last > 0 && t < 3062; const big = t >= V.heavyMs ? Math.exp(-(t - V.heavyMs) / 45) : 0;
      const m = this.flash[i]!; m.position.copy(this.muz[i]!).addScaledVector(this.fw, 0.05 * h); m.quaternion.copy(cam.quaternion);
      const size = live ? lerp(0.34, 0.2, slow ? 0.3 : Math.min(1, since / 55)) : 0.12 + 0.5 * big; m.scale.setScalar(h * (size + 0.05 * charge));
      Muzzles.fire(m, live ? (slow ? 0.75 : lerp(1, 0.35, Math.min(1, since / 60))) : Math.max(big, 0.4 * charge + 0.3 * charge * Math.sin(t * 0.09 + i)), k * 1.7 + i * 5);
    }
    const open = env(t, 200, 700, 1400, V.gunsMs) * 0.35 + 0.65 * pulse(t, FILM.leadMs + 40, V.gunsMs + 60);
    for (let i = 0; i < 2; i++) { const m = this.eyes[i]!; if (!this.joint(i === 0 ? 'eyeL' : 'eyeR', m.position)) m.position.copy(this.head); m.position.addScaledVector(_a.subVectors(cam.position, m.position).normalize(), 0.03 * h); m.quaternion.copy(cam.quaternion); m.scale.setScalar(h * (0.05 + 0.09 * open)); alphaOf(m, t < V.gunsMs ? open * 0.55 : 0); }
    for (const b of V.left) if (hit(b) && b > V.fireMs && (b < V.slowMs || b >= V.wallMs)) this.d.rig.shake(0.3, 70);
    if (hit(V.heavyMs)) { this.d.rig.shake(0.45, 120); this.burst(SPARKS, this.muz[0], 420); }
  }

  /** Where shot `n`'s round `j` is: `out`, and how much of its way is behind it. */
  private round(n: number, j: number, w: number, out: Vector3): number {
    const left = n < V.left.length; const at = left ? V.left[n]! : V.right[n - V.left.length]!; const q = this.seeds[n * V.each + j]!; const k = (w - warp(at) - j * 19) / V.flight;
    const m = this.muz[left === (this.s < 0) ? 0 : 1]!; const a = q[0] * Math.PI * 2; const r = (0.25 + 0.75 * q[1]) * Math.max(0.5, 0.55 * this.dh);
    _b.copy(this.target).addScaledVector(this.rt, Math.cos(a) * r).setY(this.target.y + Math.sin(a) * r * 0.6).addScaledVector(this.fw, 0.6); out.copy(m).lerp(_b, k); _c.subVectors(_b, m).normalize();
    return k;
  }

  private salvo(t: number): void {
    const im = this.lead; const h = this.h; const w = warp(t); const on = t >= V.fireMs && t < V.hitMs + 20; im.visible = on; const slow = t >= V.slowMs && t < V.wallMs; let rings = 0;
    if (!on) { for (const m of this.tails) alphaOf(m, 0); for (const m of this.rings) alphaOf(m, 0); alphaOf(this.heavyTail, 0); return; }
    for (let n = 0; n < SHOTS; n++) for (let j = 0; j < V.each; j++) {
      const i = n * V.each + j; const k = this.round(n, j, w, _a); const tail = this.tails[i]!; const q = this.seeds[i]!;
      if (k <= 0 || k >= 1) { im.setMatrixAt(i, _hide); alphaOf(tail, 0); continue; }
      const size = h * 0.15 * (0.85 + 0.3 * q[2]); _q.setFromUnitVectors(Z, _c); im.setMatrixAt(i, _m.compose(_a, _q, _s.setScalar(size)));
      // behind it a tail of light; slowed down, a short hot one and rings of pressed air
      const long = slow ? 0.55 * h : 1.5 * h; tail.position.copy(_a).addScaledVector(_c, -size * 0.82); _s.copy(tail.position).addScaledVector(_c, -1); tail.lookAt(_s); tail.scale.set(h * (slow ? 0.016 : 0.03), h * (slow ? 0.016 : 0.03), Math.min(long, k * this.dist)); alphaOf(tail, slow ? 0.75 : 0.95);
      if (slow && rings < RINGS && j !== 1 && k > 0.2) { const m = this.rings[rings]!; const x = 0.25 + 0.4 * ((rings * 0.37) % 1); m.position.copy(_a).addScaledVector(_c, -size * x); m.quaternion.copy(_q); const p = h * (0.035 + 0.05 * x); m.scale.set(p, p, p * 0.4); alphaOf(m, 0.5 * (1 - 0.5 * x)); rings++; }
    }
    for (let i = rings; i < RINGS; i++) alphaOf(this.rings[i]!, 0);
    // the heavy one, from between the guns
    const k = seg(t, V.heavyMs, V.hitMs); const ht = this.heavyTail; _b.copy(this.muz[0]).lerp(this.muz[1], 0.5); _c.subVectors(this.target, _b).normalize(); _a.copy(_b).lerp(this.target, k);
    if (k > 0 && k < 1) { _q.setFromUnitVectors(Z, _c); im.setMatrixAt(ROUNDS, _m.compose(_a, _q, _s.setScalar(h * 0.42))); ht.position.copy(_a).addScaledVector(_c, -0.3 * h); _s.copy(ht.position).addScaledVector(_c, -1); ht.lookAt(_s); ht.scale.set(0.07 * h, 0.07 * h, Math.max(0.05, k * this.dist * 0.9)); alphaOf(ht, 1); } else { im.setMatrixAt(ROUNDS, _hide); alphaOf(ht, 0); }
    im.instanceMatrix.needsUpdate = true;
  }

  /** The brass: one case alone in the held breath, then a rain of them out of both guns. */
  private casings(t: number): void {
    const im = this.brass; const h = this.h; im.visible = t >= V.hushMs && t < FILM.homeMs + 300; if (!im.visible) return;
    const w = warp(t); const floor = this.A.y + 0.045;
    for (let i = 0; i < CASES; i++) {
      const q = this.seeds[ROUNDS + i]!; const size = 0.115 * h;
      if (i === 0) {
        const k = seg(t, V.hushMs, V.tingMs); const on = Math.max(0, t - V.tingMs) / 1000; this.at(0.5 * h, 0.34 * h, 0, _a).setY(floor + (0.3 * (1 - k * (0.55 + 0.45 * k))) * h + Math.abs(Math.sin(Math.min(1, on * 5) * Math.PI)) * 0.05 * h); _a.addScaledVector(this.fw, on * 0.3);
        _q.setFromAxisAngle(_b.copy(this.fw), (0.5 + 1.25 * k) * -this.s + on * 3); _r.setFromAxisAngle(_b.copy(this.rt), 0.5 - 1.1 * k); _q.premultiply(_r); this.caseAt.copy(_a); im.setMatrixAt(0, _m.compose(_a, _q, _s.setScalar(size * 1.15))); continue;
      }
      const left = i % 2 === 0; const list = left ? V.left : V.right; const born = warp(list[i % list.length]! + Math.floor(i / 11) * 12); const f = (w - born) / 1000;
      if (f < 0) { im.setMatrixAt(i, _hide); continue; }
      const m = this.muz[left === (this.s < 0) ? 0 : 1]!; const out = left ? -1 : 1; const fall = Math.min(f, 1.1);
      _a.copy(m).addScaledVector(this.fw, -0.34 * h - 0.5 * fall * (0.5 + q[2])).addScaledVector(this.rt, out * (0.06 * h + (1.2 + 1.5 * q[0]) * fall)); _a.y += 0.05 * h + (1.9 + 1.4 * q[1]) * fall - 5.4 * fall * fall;
      let spin = fall * (9 + 14 * q[3]); if (_a.y < floor + 0.02) { const over = floor + 0.02 - _a.y; _a.y = floor + 0.02 + Math.abs(Math.sin(Math.min(Math.PI * 2, over * 5))) * 0.1 * Math.exp(-over * 2); spin = 1.5708 + q[0] * 0.1; }
      _q.setFromAxisAngle(_b.copy(this.fw).addScaledVector(this.rt, q[2] - 0.5).normalize(), spin); _r.setFromAxisAngle(UP, q[1] * 6); _q.multiply(_r); im.setMatrixAt(i, _m.compose(_a, _q, _s.setScalar(size * 0.8 * (1 - seg(t, FILM.homeMs, FILM.homeMs + 280)))));
    }
    im.instanceMatrix.needsUpdate = true;
  }

  // ---- what it does to the foe -----------------------------------------------------------------------------------------------

  private blasts(t: number, hit: Hit): void {
    const dh = this.dh; const reach = 0.75 + 0.5 * dh;
    for (let i = 0; i < BOOMS; i++) {
      const [at, x, z, big] = WALL[i]!; const m = this.wall[i]!; const k = seg(t, at, at + 760); const r = big * (0.5 + 0.32 * dh) * (0.35 + 0.95 * easeOut(Math.min(1, k * 2.2)));
      m.position.copy(this.D).addScaledVector(this.fw, x * reach).addScaledVector(this.rt, z * reach * this.s); m.position.y += r * (0.7 + 0.5 * k); m.scale.setScalar(Math.max(1e-3, r)); boom(m, t >= at && t < V.skullMs + 200 && !(t >= V.hitMs && t < V.skullMs) ? Math.max(0.001, k) : 0);
      if (hit(at)) { this.burst(GRIT, _a.copy(m.position), 520); this.d.rig.shake(0.34, 80); }
    }
    for (let i = 0; i < 3; i++) {
      const at = V.hitMs + i * 70; const k = seg(t, at, at + [900, 1050, 1200][i]!); const m = this.great[i]!; const r = Math.max(1.0, 0.44 * this.h + 0.16 * dh) * (0.3 + [1.1, 0.85, 0.62][i]! * easeOut(Math.min(1, k * 2.6)));
      m.position.copy(this.D).addScaledVector(this.fw, 0.35 + 0.35 * i).addScaledVector(this.rt, (i - 1) * 0.55 * r); m.position.y += r * 0.62 + k * 1.1 * (0.6 + 0.5 * i); m.scale.setScalar(Math.max(1e-3, r)); boom(m, t >= Math.max(at, V.skullMs) ? Math.max(0.001, k) : 0);
    }
    if (hit(V.hitMs)) { this.burst(BLAST, 'foe', 1000); this.d.rig.shake(1.0, 520); }
    if (hit(V.skullMs)) this.d.rig.shake(0.5, 800);
    // the skull: a print for a tenth of a second, then smoke that climbs out of the blast
    const sk = this.skull; const print = t >= V.hitMs && t < V.skullMs; const up = easeOut(seg(t, V.skullMs + 60, V.skullMs + 900)); const cam = this.d.rig.cine;
    sk.print.value = print ? 1 : 0; sk.age.value = print ? 0 : 0.06 + 0.9 * easeIn(seg(t, 3600, FILM.homeMs + 350)) ; sk.level.value = print ? 1 : env(t, V.skullMs + 50, V.skullMs + 330, FILM.homeMs - 50, FILM.homeMs + 400); sk.mesh.visible = sk.level.value > 0.004;
    if (sk.mesh.visible) {
      const size = print ? Math.min(11.5, 4.3 * this.h) : Math.min(8.4, 3.1 * this.h) * lerp(0.4, 1, up);
      sk.mesh.position.copy(this.D).addScaledVector(this.fw, print ? 1.9 : 1.0); sk.mesh.position.y = this.A.y + (print ? 0.45 * size : lerp(0.2, 0.6, up) * size + 0.35);
      _m.lookAt(_a.copy(cam.pos).setY(lerp(cam.pos.y, sk.mesh.position.y, 0.6)), sk.mesh.position, UP); sk.mesh.quaternion.setFromRotationMatrix(_m); sk.mesh.scale.set(size, size, 1);
    }
  }

  // ---- the lens ------------------------------------------------------------------------------------------------------------

  private readonly printAt = new Vector3(1, 0, 0);
  private lens(t: number): void {
    const c = this.d.rig.cine; const h = this.h; const L = this.dist; const m = this.muz[0];
    if (t < FILM.leadMs) {
      const k = smooth(seg(t, 0, FILM.leadMs)); this.at(lerp(1.9, 1.25, k) * h, lerp(1.2, 0.8, k) * h, lerp(0.08, 0.14, k) * h, c.pos); this.at(0, 0, 0.62 * h, c.look); c.fov = lerp(52, 48, k);
    } else if (t < V.gunsMs) {
      const k = easeOut(seg(t, FILM.leadMs, V.gunsMs)); c.pos.copy(this.head).addScaledVector(this.fw, lerp(0.62, 0.54, k) * h).addScaledVector(this.rt, lerp(0.36, 0.27, k) * h * this.s); c.pos.y += lerp(-0.1, -0.03, k) * h; c.look.copy(this.head); c.look.y += 0.02 * h; c.fov = lerp(38, 31, k); c.roll = lerp(0.1, 0.03, k) * this.s;
    } else if (t < V.barrelMs) {
      const k = seg(t, V.gunsMs, V.slamMs); const down = easeOut(seg(t, V.slamMs - 20, V.barrelMs)); this.at(lerp(0.86, 1.02, k) * h + 0.05 * down * h, 0.26 * h, lerp(0.07, 0.2, smooth(k)) * h, c.pos); this.at(0, 0.03 * h, lerp(0.55, 0.66, smooth(k)) * h, c.look); c.fov = lerp(62, 68, k); c.roll = -0.06 * this.s * (1 - k);
    } else if (t < V.scopeMs) {
      const k = seg(t, V.barrelMs, V.scopeMs); c.pos.copy(m).addScaledVector(this.fw, lerp(0.34, 0.26, k) * h).addScaledVector(this.rt, lerp(0.13, 0.07, k) * h * this.s); c.pos.y += lerp(-0.05, 0.02, k) * h; c.look.copy(m).lerp(this.head, lerp(0.34, 0.2, k)); c.fov = lerp(50, 40, easeIn(k)); c.roll = lerp(-0.08, 0.02, k) * this.s;
    } else if (t < V.hushMs) {
      // three steps nearer
      const step = (t < 2290 ? 2.5 : t < 2410 ? 1.75 : 1.25) - 0.12 * seg(t, V.scopeMs, V.hushMs); const need = (2 * Math.atan(((0.5 * Math.max(this.dh, 1)) / (L - 0.5 * h)) * step) * 180) / Math.PI; this.at(0.55 * h, 0.12 * h, 0.74 * h, c.pos); c.look.copy(this.target); c.fov = Math.min(66, Math.max(13, need));
      const sway = (1 - seg(t, V.lockMs - 60, V.lockMs)) * 0.05; c.look.addScaledVector(this.rt, Math.sin(t * 0.008) * sway * this.dh * 3); c.look.y += Math.cos(t * 0.011) * sway * this.dh * 2;
    } else if (t < V.fireMs) {
      // the case
      const k = seg(t, V.hushMs, V.fireMs); this.at(0.95 * h, 0.5 * h, 0.075 * h, c.pos); this.at(0.5 * h, 0.34 * h, 0, c.look); c.look.y = lerp(this.A.y + 0.3 * h, this.A.y + 0.1 * h, smooth(k)); c.fov = 44;
    } else if (t < V.slowMs) {
      const k = seg(t, V.fireMs, V.slowMs); this.at(lerp(-0.34, -0.2, k) * h, 0.1 * h, 1.24 * h, c.pos); _a.copy(m).lerp(this.muz[1], 0.5); c.look.copy(this.target).lerp(_a, 0.5); c.fov = lerp(76, 68, k); c.roll = 0.05 * this.s;
    } else if (t < V.wallMs) {
      // between the rounds: first back along them to the guns, then round with them to the foe
      const k = seg(t, V.slowMs, V.wallMs); const e = smooth(k); c.pos.copy(m).lerp(this.target, lerp(0.42, 0.5, e)).addScaledVector(this.rt, 0.3 * h * this.s); c.pos.y += 0.02 * h; _a.copy(m).lerp(this.muz[1], 0.4); const ang = lerp(0.32, 2.3, e); _b.copy(this.fw).multiplyScalar(-Math.cos(ang)).addScaledVector(this.rt, -Math.sin(ang) * this.s); c.look.copy(c.pos).addScaledVector(_b, 2); c.look.y += lerp(_a.y - c.pos.y, this.target.y - c.pos.y, e) * 0.5; c.fov = 62; c.roll = lerp(-0.12, 0.1, e) * this.s;
    } else if (t < V.hitMs) {
      const k = seg(t, V.wallMs, V.hitMs); this.at(L - lerp(1.0, 1.25, k) * (0.9 + 0.5 * this.dh), 0.75 + 0.62 * this.dh, 0.3, c.pos); c.look.copy(this.target); c.look.y += 0.25; c.fov = lerp(60, 66, k); c.roll = 0.1 * this.s * (1 - k);
    } else if (t < V.skullMs) {
      // the print the hitstop holds: the gunner, the foe, and the mark behind them both
      this.at(-0.78 * h, 1.05 * h, 0.1 * h, c.pos); this.at(L * 0.75, 0.02 * h, 0.98 * h, c.look); c.fov = 64; c.roll = 0.04 * this.s;
      _a.copy(this.D).addScaledVector(this.fw, 1.9).setY(this.A.y + 0.5 * h).sub(c.pos).normalize(); _b.subVectors(c.pos, this.sky.mesh.position).divideScalar(FILM.skyM); const b = _b.dot(_a); this.printAt.copy(_b).addScaledVector(_a, -b + Math.sqrt(Math.max(0, b * b - _b.lengthSq() + 1))).normalize();
    } else if (t < V.wideMs) {
      const k = easeOut(seg(t, V.skullMs, V.wideMs)); this.at(L * lerp(0.42, 0.28, k), Math.max(2.6, Math.min(6.2, lerp(1.1, 2.3, k) * h)), 0.1 * h, c.pos); this.at(L, 0, lerp(0.8, 2.7, k) * Math.min(1, h / 2.4), c.look); c.fov = lerp(58, 64, k); c.roll = lerp(-0.1, 0, k) * this.s;
    } else {
      const k = seg(t, V.wideMs, FILM.homeMs + 300); this.at(lerp(-0.95, -1.2, k) * h, lerp(1.25, 1.35, k) * h, lerp(0.1, 0.24, k) * h, c.pos); this.at(L * 0.8, 0.1 * h, lerp(1.4, 1.08, smooth(k)) * h, c.look); c.fov = lerp(70, 62, k); c.roll = 0.03 * this.s * (1 - k);
    }
  }

  protected override last(t: number): void {
    const k = this.scope; const on = t >= V.scopeMs && t < V.hushMs; k.level.value = on ? 1 : 0; k.mesh.visible = on; if (!on) return;
    const cam = this.d.rig.camera; beforeLens(k.mesh, this.d.rig.cine, cam, this.target, _a); k.aspect.value = cam.aspect; k.fx.value = Math.max(-0.3, Math.min(0.3, _a.x)); k.fy.value = Math.max(-0.3, Math.min(0.3, _a.y));
    k.lock.value = easeOut(seg(t, V.scopeMs, V.lockMs)) * 0.84 + (t >= V.lockMs ? 0.16 : 0);
  }

  override end(): void { this.it.back(); super.end(); }

  protected hideAll(): void {
    for (const m of [this.sky.mesh, this.street.mesh, this.ruins.mesh, this.rain.mesh, this.skull.mesh, this.scope.mesh, this.lead, this.brass, ...this.beams]) m.visible = false;
    for (const m of [...this.wall, ...this.great]) boom(m, 0);
    for (const m of this.flash) Muzzles.fire(m, 0, 0);
    for (const m of [...this.eyes, ...this.tails, ...this.rings, this.heavyTail]) alphaOf(m, 0);
  }

  dispose(): void {
    for (const m of [this.sky.mesh, this.street.mesh, this.ruins.mesh, this.rain.mesh, this.skull.mesh, this.scope.mesh]) { m.geometry.dispose(); (m.material as MeshBasicNodeMaterial).dispose(); }
    this.lamps.dispose(); this.fires.dispose(); this.muzzles.dispose(); this.leadGeo.dispose(); this.brassGeo.dispose(); this.lead.dispose(); this.brass.dispose();
  }
}
