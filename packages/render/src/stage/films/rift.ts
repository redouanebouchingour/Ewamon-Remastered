/**
 * The film of Rift Collapse, Voidraxis's signature move (films/film.ts): the world is a painted pane, and it knows where the crack is.
 *
 *   0     the cut-in band. Behind it the arena has gone blank, an empty pale page with the dragon on it
 *   1100  its eye, close. 1290 a crack runs across the picture itself and the two halves slip
 *   1500  from the ground: it rears and roars, and the whole sky goes to pieces, another place in every splinter
 *   2060  from the other side: night, and a torn gap its claws drag open until we look it in the face
 *   2550  everything stops. Two small figures under a sky of splinters, each with its own horizon
 *   2700  past its neck: it strikes, and over the foe the air tears open from the ground to the sky
 *   2960  low before the foe: the rift gapes, every splinter falls into it edge first
 *   3200  it slams shut (the damage frame): one white line from top to bottom, and the picture is in pieces
 *   3290  the pieces find their places; past the dragon the page grows whole again, splinter by splinter
 *   4160  but for one, over the foe; then that one clicks home too
 *   4300  the lens goes home, there at 4900
 *
 * One white flash.
 */
import { Vector3 } from 'three/webgpu';
import type { Mesh, MeshBasicNodeMaterial } from 'three/webgpu';
import type { CinemaDeps, CinemaSet, Grade } from '../cinema.js';
import { FILM, Film, smooth } from './film.js';
import type { Hit } from './film.js';
import { holding, onLens, overLens, placeDish, placeSky, seenAgainst } from './lensKit.js';
import { Dome, Lens, Page, Splinters, Wound } from './riftKit.js';
import { PH, alphaOf, clamp01, easeIn, easeOut, easeOutBack, env, lerp, linInto, pulse, recipe, seg } from '../signatureKit.js';
import type { SigUserData } from '../signatureKit.js';
import { Bolt } from '../signatures/parts.js';

const T = Object.freeze({
  leadMs: FILM.leadMs, crackMs: 1270, rearMs: 1500, burstMs: 1560, slitMs: 2060, hushMs: 2550, strikeMs: FILM.releaseMs, gapeMs: 2960,
  impactMs: FILM.impactMs, wideMs: 3290, lastMs: 4170, homeMs: FILM.homeMs,
});

const CHIPS = recipe('film_rift_chips', [
  PH({ motion: 'burst', count: 110, color: '#bff4ff', color2: '#ffffff', shape: 'pixel', size: 0.06, sizeEnd: 0.5, lifeMs: 900, spreadMs: 60, speed: 6, drag: 1.4, gravity: 3, height: 0.7, intensity: 1.6 }),
], 0.4);
const SUCK = recipe('film_rift_suck', [
  PH({ motion: 'drain', count: 150, color: '#c27aff', color2: '#c8fbff', shape: 'streak', size: 0.08, sizeEnd: 0.4, lifeMs: 260, spreadMs: 200, radius: 3.2, height: 1.1, drag: 0.001, speed: 0.2, intensity: 2.2 }),
], 0.3);
const HIT = { ...recipe('film_rift_hit', [
  PH({ motion: 'burst', count: 170, color: '#b04aff', color2: '#d8fbff', shape: 'streak', size: 0.13, sizeEnd: 0.05, lifeMs: 700, spreadMs: 40, speed: 10, drag: 1.8, gravity: 2, height: 0.6, intensity: 2.6 }),
  PH({ motion: 'burst', count: 120, color: '#8af4ff', color2: '#ffffff', shape: 'pixel', size: 0.07, sizeEnd: 0.5, lifeMs: 1300, spreadMs: 90, speed: 5, drag: 1.5, gravity: 4, height: 0.6, intensity: 1.8 }),
], 1), chroma: { amount: 0.024, ms: 320 } };

const _a = new Vector3(); const _b = new Vector3(); const _c = new Vector3(); const _d = new Vector3(); const _xy = { x: 0, y: 0 };

export class RiftCollapseFilm extends Film {
  private readonly dome = new Dome();
  private readonly page = new Page();
  private readonly spl = new Splinters();
  private readonly wound = new Wound();
  private readonly glass = new Lens();
  private readonly eye: Mesh; private readonly click: Mesh;
  private readonly bolts: readonly Bolt[];
  private readonly head = new Vector3(); private readonly eyeAt = new Vector3(); private readonly missing = new Vector3();
  private eyeSide = 0;

  constructor(d: CinemaDeps, grade: Grade, set: CinemaSet) {
    super(d, grade, set, 'rift');
    this.eye = set.flares.mesh('rift-eye'); this.click = set.flares.mesh('rift-click');
    linInto('#6af0ff', 1.6, (this.eye.userData as unknown as SigUserData).sigColor); linInto('#8af6ff', 1.8, (this.click.userData as unknown as SigUserData).sigColor);
    this.bolts = [0, 1, 2].map((i) => new Bolt(d.kit, `ewa:cinema:rift-bolt${i}`, i === 1 ? '#5af0ff' : '#b04aff', 3.2, 7));
    this.root.add(this.dome.mesh, this.page.mesh, this.spl.mesh, this.wound.mesh, this.eye, this.click, ...this.bolts.flatMap((b) => b.segs), this.glass.mesh);
    this.hideAll();
  }

  protected open(): void {
    const c = this.d.center; const g = this.page;
    placeSky(this.dome.mesh, c); placeDish(g.mesh, c, Math.min(this.A.y, this.D.y));
    g.a.value.set(this.A.x - c.x, 0, this.A.z - c.z); g.b.value.set(this.D.x - c.x, 0, this.D.z - c.z);
    // the cracks start behind it as the lens of the roar sees it
    this.dome.from.value.copy(this.fw).multiplyScalar(-0.75).addScaledVector(this.rt, -0.55 * this.s).setY(0.35).normalize();
    this.eyeSide = 0;
  }

  protected shoot(t: number, hit: Hit): void {
    const h = this.h;
    this.headAt(this.head); this.head.addScaledVector(this.fw, 0.08 * h); this.head.y += 0.03 * h;
    // the eye on the lens' side of its face
    if (!this.joint(this.eyeSide >= 0 ? 'eyeL' : 'eyeR', this.eyeAt)) this.eyeAt.copy(this.head);
    if (this.eyeSide === 0) { this.eyeSide = _a.subVectors(this.eyeAt, this.head).dot(this.rt) * this.s >= 0 ? 1 : -1; if (this.eyeSide < 0) this.joint('eyeR', this.eyeAt); }
    this.lens(t);
    this.world(t, hit);
    this.things(t, hit);
  }

  private flow(t: number): number { return (t < T.hushMs ? t : t < T.strikeMs ? T.hushMs : t - (T.strikeMs - T.hushMs)) / 1000; }

  // ---- the page and its splinters ------------------------------------------------------------------------------------------------------

  private world(t: number, hit: Hit): void {
    const d = this.d; const D = this.dome; const G = this.page; const S = this.spl; const c = d.center; const h = this.h; const flow = this.flow(t); const L = this.dist;
    const still = t >= T.hushMs && t < T.strikeMs ? 1 : 0; const land = t >= T.impactMs ? Math.exp(-(t - T.impactMs) / 300) : 0;
    D.level.value = env(t, 40, 320, T.homeMs + 60, T.homeMs + 480); D.mesh.visible = D.level.value > 0.002; D.time.value = flow;
    const back = smooth(seg(t, T.wideMs + 60, 4080));
    D.broken.value = t < T.wideMs ? easeOut(seg(t, T.burstMs, 2300)) * 0.9 + 0.1 * seg(t, 2300, T.gapeMs) : 1 - back;
    D.suck.value = 0; D.flare.value = pulse(t, T.burstMs - 20, T.burstMs + 260) * 0.8 + land * 0.5;
    // the piece that is missing at the end: over the foe, as the last shot sees it
    _a.copy(this.D).addScaledVector(this.fw, 0.9).addScaledVector(this.rt, 0.5 * this.s); _a.y += Math.max(2.1, this.dh * 0.9 + 1.2);
    if (t >= T.wideMs) { seenAgainst(d.rig.cine.pos, _a, c, D.keep); this.missing.copy(c).addScaledVector(D.keep.value, FILM.skyM * 0.95); }
    D.kept.value = t < T.wideMs ? 0 : 1 - easeIn(seg(t, T.lastMs, T.lastMs + 90));
    G.level.value = D.level.value; G.mesh.visible = G.level.value > 0.002; G.time.value = flow;
    G.ra.value = easeOut(seg(t, T.burstMs - 60, 2200)) * 4.2 * (1 - smooth(seg(t, 3350, 4000))); G.rb.value = easeOut(seg(t, T.strikeMs, T.impactMs + 200)) * (2.6 + 1.6 * land) * (1 - smooth(seg(t, 3500, 4150)));
    G.gone.value = 0.34 * seg(t, 1700, 2300) * (1 - seg(t, 3300, 3900)); G.hot.value = (0.5 + land) * (1 - 0.7 * still) * env(t, T.burstMs, 1700, 3800, 4200);
    // splinters in the air: round it while it roars, over the whole ground in the held breath, then into the rift
    S.mesh.visible = t > T.burstMs && t < T.impactMs + 10; S.time.value = flow; S.out.value = easeOut(seg(t, T.burstMs, 2100)); S.suck.value = seg(t, T.strikeMs + 60, T.impactMs - 10);
    const all = smooth(seg(t, 2100, T.hushMs)); S.centre.value.copy(this.A).addScaledVector(this.fw, L * 0.5 * all).addScaledVector(this.rt, -2.9 * all * this.s); S.centre.value.y = this.A.y; S.wide.value = lerp(h * 1.25, L * 0.5, all); D.glow.value = t < T.hushMs ? lerp(1, 0.75, all) : still ? 0.5 : 0.85; S.high.value = Math.max(2.6, h * 1.5); S.size.value = 0.4 + 0.07 * h;
    S.to.value.copy(this.D); S.to.value.y += Math.max(1.2, this.dh * 0.8);

    if (hit(T.crackMs)) d.rig.shake(0.25, 160);
    if (hit(T.burstMs)) { this.burst(CHIPS, 'user', 900); d.rig.shake(0.55, 420); }
    if (hit(T.strikeMs)) d.rig.shake(0.5, 300);
    if (hit(T.gapeMs - 40)) { this.burst(SUCK, 'foe', 280); d.rig.shake(0.25, 260); }
    if (hit(T.impactMs)) this.burst(HIT, 'foe', 1000);
    if (hit(T.wideMs)) d.rig.shake(0.7, 600);
    const on = env(t, 200, 700, T.homeMs - 100, T.homeMs + 450); d.beacons(on, 0.5, 0.3, 1.3, 1 + on * (land * 1.4 - 0.8 * still));
    const dark = env(t, 60, 420, T.homeMs - 40, T.homeMs + 520); this.grade(dark, lerp(0.82, 0.66, still) + land * 0.12, 0.42);
  }

  // ---- the eye, the rift, the lightning in it --------------------------------------------------------------------------------------------

  private things(t: number, hit: Hit): void {
    const cam = this.d.rig.camera; const c = this.d.rig.cine; const h = this.h; const W = this.wound;
    const lit = pulse(t, T.crackMs - 20, T.rearMs + 160) * (t < T.rearMs ? 1 : 0);
    this.eye.position.copy(this.eyeAt).addScaledVector(_a.subVectors(c.pos, this.eyeAt).normalize(), 0.05 * h); this.eye.quaternion.copy(cam.quaternion); this.eye.scale.setScalar(h * (0.05 + 0.16 * lit)); alphaOf(this.eye, lit * 0.4);
    const k = smooth(seg(t, T.lastMs + 40, T.lastMs + 90)) * (1 - seg(t, T.lastMs + 90, T.lastMs + 320));
    this.click.position.copy(this.missing); this.click.quaternion.copy(cam.quaternion); this.click.scale.setScalar(0.5 + 1.3 * k); alphaOf(this.click, k * 0.8);
    // the rift: a hairline from the ground to the sky, wide at 2960, shut at 3200
    const gape = easeOutBack(seg(t, T.strikeMs + 130, T.gapeMs + 60)) * (1 - easeIn(seg(t, T.impactMs - 110, T.impactMs))); const tall = Math.max(5.6, this.dh * 2.3) * easeOut(seg(t, T.strikeMs + 20, T.strikeMs + 170));
    W.open.value = clamp01(gape); W.level.value = t < T.strikeMs + 20 ? 0 : 1 - seg(t, T.impactMs + 30, T.wideMs + 260); W.time.value = this.flow(t); W.mesh.visible = W.level.value > 0.01;
    W.mesh.position.copy(this.D).addScaledVector(this.fw, 0.15); W.mesh.position.addScaledVector(_a.subVectors(this.D, c.pos).setY(0).normalize(), Math.min(0.9, 0.3 + this.dh * 0.22)); W.mesh.position.y = this.D.y - 0.05;
    _b.subVectors(c.pos, W.mesh.position); W.mesh.rotation.set(0, Math.atan2(_b.x, _b.z), 0); W.mesh.scale.set(Math.max(3.4, this.dh * 2.3), Math.max(0.01, tall), 1);
    const beat = Math.floor(t / 48); _c.setFromMatrixColumn(cam.matrixWorld, 0); _d.setFromMatrixColumn(cam.matrixWorld, 1);
    this.bolts.forEach((b, i) => {
      const on = t > T.strikeMs + 60 && t < T.impactMs && (beat * 3 + i * 4) % 5 < 3; const side = (i - 1) * 0.9 + 0.3;
      _a.copy(W.mesh.position).addScaledVector(_c, side * 0.5); _a.y += tall * (0.3 + 0.2 * i); _b.copy(this.D).addScaledVector(_c, side * 2.6).addScaledVector(this.fw, (i - 1) * 1.1); _b.y += 0.05;
      b.set(_a, _b, _c, _d, beat * 0.41 + i, 0.3, 0.008, on ? 0.9 : 0);
    });
    if (hit(T.strikeMs + 130)) this.d.rig.shake(0.3, 200);
  }

  // ---- the lens ------------------------------------------------------------------------------------------------------------------------------

  private lens(t: number): void {
    const c = this.d.rig.cine; const h = this.h; const L = this.dist; const s = this.s;
    if (t < T.leadMs) {
      const k = seg(t, 0, T.leadMs);
      this.at(lerp(2.0, 1.65, k) * h, 1.0 * h, 0.34 * h, c.pos); this.at(0, 0, 0.56 * h, c.look); c.fov = lerp(42, 36, k);
    } else if (t < T.rearMs) {
      const k = easeOut(seg(t, T.leadMs, T.rearMs));
      c.pos.copy(this.eyeAt).addScaledVector(this.fw, lerp(0.5, 0.36, k) * h).addScaledVector(this.rt, lerp(0.56, 0.5, k) * h * s); c.pos.y += 0.05 * h; c.look.copy(this.eyeAt).addScaledVector(this.fw, 0.05 * h); c.look.y -= 0.02 * h;
      c.fov = lerp(36, 29, k); c.roll = lerp(0.14, 0.05, k) * s;
    } else if (t < T.slitMs) {
      const k = seg(t, T.rearMs, T.slitMs);
      this.at(lerp(1.05, 1.28, easeOut(k)) * h, lerp(0.6, 0.78, k) * h, 0.12 * h, c.pos); this.at(0, 0, lerp(0.58, 0.74, smooth(k)) * h, c.look); c.fov = lerp(56, 66, k); c.roll = lerp(-0.07, 0.03, k) * s;
    } else if (t < T.hushMs) {
      const k = smooth(seg(t, T.slitMs, T.hushMs));
      this.at(lerp(1.25, 1.02, k) * h, lerp(0.1, 0.06, k) * h, lerp(0.56, 0.62, k) * h, c.pos); this.at(0, 0, lerp(0.62, 0.68, k) * h, c.look); c.fov = lerp(50, 44, k); c.roll = lerp(0.05, 0, k) * s;
    } else if (t < T.strikeMs) {
      const wide = Math.min(6.9, Math.max(5.6, L * 1.15)); c.pos.copy(this.mid).addScaledVector(this.rt, wide * s); c.pos.y = this.mid.y + 0.5; c.look.copy(this.mid); c.look.y += h * 0.56; c.fov = holding(h * 1.22, wide);
    } else if (t < T.gapeMs) {
      const k = easeOut(seg(t, T.strikeMs, T.gapeMs));
      this.at(lerp(-0.75, -0.95, k) * h, lerp(0.95, 1.1, k) * h, lerp(0.5, 0.56, k) * h, c.pos); this.at(L * 0.72, 0, lerp(0.75, 0.95, k) * h, c.look); c.fov = lerp(62, 54, k); c.roll = 0.07 * s * (1 - k);
    } else if (t < T.wideMs) {
      const k = seg(t, T.gapeMs, T.impactMs); const f = this.dh;
      this.at(L - Math.max(2.3, 1.5 * f), lerp(1.5, 1.1, k) * Math.max(1, f * 0.7), 0.16, c.pos); this.at(L, 0, Math.max(1.05, f * 0.62) + 0.2, c.look); c.fov = lerp(66, 58, k); c.roll = lerp(-0.06, 0.02, k) * s;
    } else {
      const k = seg(t, T.wideMs, T.homeMs + 300);
      this.at(lerp(-0.85, -1.15, k) * h, lerp(1.02, 1.16, k) * h, lerp(0.4, 0.5, k) * h, c.pos); this.at(L * 0.75, 0, lerp(0.72, 0.86, k) * h, c.look); c.fov = lerp(54, 56, k);
    }
  }

  protected override last(t: number): void {
    const g = this.glass; const c = this.d.rig.cine; const cam = this.d.rig.camera;
    const first = t >= T.crackMs && t < T.rearMs; g.ran.value = first ? seg(t, T.crackMs, T.crackMs + 70) : 0; g.split.value = first ? 0.25 * seg(t, T.crackMs + 40, T.crackMs + 90) + 0.75 * easeIn(seg(t, 1400, T.rearMs)) : 0;
    const gap = t >= T.slitMs && t < T.hushMs; g.slitOn.value = gap ? 1 : 0; g.slit.value = gap ? 0.035 + 0.1 * easeOut(seg(t, T.slitMs, 2200)) + 0.62 * easeIn(seg(t, 2160, T.hushMs - 10)) : 0;
    // the roar jolts the picture to pieces for a moment; the blow does it thoroughly
    const jolt = pulse(t, T.burstMs, T.burstMs + 240); const broke = t >= T.impactMs + 40 ? 1 - smooth(seg(t, T.wideMs + 30, 3760)) : 0;
    g.web.value = jolt * 0.22 + broke; g.webLine.value = Math.max(jolt, t >= T.impactMs ? 1 - seg(t, 3600, 3900) : 0);
    g.seam.value = t >= T.impactMs - 20 && t < T.wideMs + 200 ? 1 - seg(t, T.wideMs, T.wideMs + 200) : 0; g.white.value = t >= T.impactMs + 10 ? 0.9 * (1 - seg(t, T.impactMs + 30, T.impactMs + 110)) : 0;
    g.mesh.visible = first || gap || g.web.value > 0.002 || g.webLine.value > 0.002 || g.seam.value > 0.002;
    if (!g.mesh.visible) return;
    overLens(g.mesh, c, cam); g.aspect.value = cam.aspect; g.time.value = this.flow(t);
    if (t < T.hushMs) _a.copy(this.head); else { _a.copy(this.D); _a.y += this.dh * 0.55; }
    onLens(_a, c, _xy); g.fx.value = _xy.x; g.fy.value = _xy.y;
  }

  protected hideAll(): void {
    for (const m of [this.dome.mesh, this.page.mesh, this.spl.mesh, this.wound.mesh, this.glass.mesh]) m.visible = false;
    for (const m of [this.eye, this.click]) alphaOf(m, 0);
    for (const b of this.bolts) b.hide();
  }

  dispose(): void {
    for (const m of [this.dome.mesh, this.page.mesh, this.spl.mesh, this.wound.mesh, this.glass.mesh]) { m.geometry.dispose(); (m.material as MeshBasicNodeMaterial).dispose(); }
  }
}
