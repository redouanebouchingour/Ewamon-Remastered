/**
 * The film of Hollow Crescent, Hollowmane's signature move in its Rage Form (films/film.ts: the clock every film shares): a world of
 * empty white, and a beast that is the only ink in it.
 *
 *   0     the cut-in band. Behind it everything goes white, and black runs out from under the beast's feet
 *   1100  the skull, close: it lifts its head, two red eyes light in the black, and it breathes out ink
 *   1480  from the ground: it heaves, and each breath paints. One washes three ranges of hills into the empty sheet (1580), the roar
 *         throws six strokes of a great brush out from behind it (1760)
 *   2060  it drops on all fours and runs, the ground rushing by in dry strokes, its eyes two red lines drawn through the air
 *   2310  the same run, head-on: it comes over the lens
 *   2550  everything stops. Two small black figures at the foot of an empty sheet
 *   2700  the cut: over all that white, one crimson stroke, as wide as the picture
 *   2850  over its shoulder: the same stroke, standing in the air, goes away along the ground and paints it red
 *   3020  from behind the foe: it comes
 *   3200  it lands (the damage frame): the sheet is crimson, the figures black, the cut white
 *   3260  white again, and ink on the glass
 *   3330  over its shoulder: behind the foe the paper tears open along the cut, and it is red underneath
 *   4300  the lens goes home, there at 4900; the ink dries and the world comes back through the white
 *
 * No white flash: the picture is white throughout, and turns once, to crimson and back.
 */
import { InstancedMesh, Matrix4, Object3D, Quaternion, Vector3 } from 'three/webgpu';
import type { BufferGeometry, Mesh } from 'three/webgpu';
import type { CinemaDeps, CinemaSet, Grade } from '../cinema.js';
import { PH, easeIn, easeOut, env, lerp, pulse, recipe, rng, seg } from '../signatureKit.js';
import { FILM, Film, UP, smooth } from './film.js';
import type { Hit } from './film.js';
import type { FigureData } from './crescentKit.js';
import { Brushes, Double, Dye, Glass, INK, Mist, Paper, Sheet, bodyHeight, breathe, dropGeometry, figureMaterial, fitSky, lay, overFloor } from './crescentKit.js';

const T = Object.freeze({
  faceMs: FILM.leadMs, heaveMs: 1480, hillsMs: 1580, roarMs: 1760, runMs: 2060, overMs: 2310, hushMs: 2550, cutMs: FILM.releaseMs, awayMs: 2850, comesMs: 3020,
  impactMs: FILM.impactMs, whiteMs: 3260, tornMs: 3330, homeMs: FILM.homeMs, drops: 84, beatMs: 230,
});

const HIT = recipe('film_crescent_hit', [
  PH({ motion: 'burst', count: 120, color: '#ff1a10', color2: '#ff6a3a', shape: 'streak', size: 0.13, sizeEnd: 0.1, lifeMs: 520, spreadMs: 40, speed: 8, drag: 2, gravity: 4, height: 0.5, intensity: 1.6 }),
], 0.6);

const _a = new Vector3(); const _b = new Vector3(); const _c = new Vector3(); const _d = new Vector3();
const _rx = new Vector3(); const _ry = new Vector3(); const _rz = new Vector3(); const _q = new Quaternion(); const _q2 = new Quaternion(); const _m = new Matrix4(); const _o = new Object3D();
const _hide = new Matrix4().makeScale(0, 0, 0);

/** The strokes the roar throws out from behind it: angle (0 = right as the lens sees it, 90 = up), length, width (x its height), bow, colour. */
const ROAR: readonly (readonly [number, number, number, number, 0 | 1])[] = [[158, 1.5, 0.34, 0.1, 0], [128, 1.25, 0.2, -0.08, 1], [100, 1.35, 0.3, 0.06, 0], [66, 1.3, 0.24, -0.1, 0], [40, 1.45, 0.17, 0.08, 1], [16, 1.6, 0.36, -0.08, 0]];

export class HollowCrescentFilm extends Film {
  private readonly paper = new Paper();
  private readonly sheet = new Sheet();
  private readonly brush = new Brushes();
  private readonly mist = new Mist();
  private readonly glass = new Glass();
  private readonly fans: readonly Mesh[];
  /** the lines its eyes draw as it runs, the smears it leaves behind */
  private readonly lights: readonly Mesh[]; private readonly smears: readonly Mesh[];
  private readonly crescent: Mesh; private readonly shadow: Mesh; private readonly wound: Mesh;
  private readonly puffs: readonly Mesh[];
  private readonly eyes: readonly Mesh[];
  private readonly dropGeo: BufferGeometry;
  private readonly black: InstancedMesh; private readonly red: InstancedMesh;
  private readonly seeds: readonly (readonly [number, number, number, number])[];
  private readonly mine = new Dye(); private readonly its = new Dye();
  private readonly figure = figureMaterial();
  private readonly me = new Double(this.root, 'crescent-me', this.figure, 0.5, () => ({ inkOn: 0, inkTone: 9, inkRed: 1 } satisfies FigureData)); private readonly it = new Double(this.root, 'crescent-it', this.figure, 0.5, () => ({ inkOn: 0, inkTone: 9, inkRed: 0 } satisfies FigureData));
  private readonly head = new Vector3(); private readonly face = new Vector3();
  private fitted = false;

  constructor(d: CinemaDeps, grade: Grade, set: CinemaSet) {
    super(d, grade, set, 'crescent');
    const B = this.brush;
    this.fans = ROAR.map((r, i) => B.mesh(`crescent-roar${i}`, { color: r[4] === 1 ? INK.crimson : INK.black, seed: 11 + i * 3.7, dry: 0.95, bend: r[3], mix: r[4] === 1 ? 0.7 : 0, order: 1 }));
    this.lights = [0, 1].map((i) => B.mesh(`crescent-eyeline${i}`, { color: [0.9, 0.012, 0.012], seed: 41 + i, dry: 0.6, order: 8 }));
    this.smears = [0, 1, 2, 3].map((i) => B.mesh(`crescent-smear${i}`, { color: INK.black, seed: 51 + i * 5, dry: 1.15, bend: 0.03 * (i - 1), order: 2 }));
    this.crescent = B.mesh('crescent-blade', { arc: true, color: [0.7, 0.008, 0.012], seed: 3.3, dry: 0.42, mix: 1, order: 9 });
    this.shadow = B.mesh('crescent-blade-ink', { arc: true, color: INK.black, seed: 9.1, dry: 1.05, order: 8 });
    this.wound = B.mesh('crescent-wound', { arc: true, color: [0.7, 0.008, 0.012], seed: 6.4, dry: 0.7, mix: 1, order: 9 });
    this.puffs = [0, 1, 2, 3, 4, 5].map((i) => this.mist.mesh(`crescent-breath${i}`, i * 7.3));
    this.eyes = [0, 1].map((i) => B.mesh(`crescent-eye${i}`, { color: [0.95, 0.01, 0.012], seed: 71 + i * 4, dry: 0.5, bend: i === 0 ? 0.05 : -0.05, order: 10 }));
    this.dropGeo = dropGeometry();
    const flock = (name: string, c: readonly [number, number, number]): InstancedMesh => {
      const im = new InstancedMesh(this.dropGeo, d.kit.solid, T.drops / 2);
      im.name = `ewa:cinema:${name}`; im.frustumCulled = false; im.visible = false; im.layers.mask = this.paper.mesh.layers.mask;
      im.userData = { sigColor: new Vector3(...c), sigColor2: new Vector3(c[0] * 1.6 + 0.02, c[1] * 1.6 + 0.02, c[2] * 1.6 + 0.02), sigAlpha: 1, sigRim: 0 };
      return im;
    };
    this.black = flock('crescent-drops-ink', INK.black); this.red = flock('crescent-drops-red', INK.crimson);
    const r = rng(0xc4e5); this.seeds = Array.from({ length: T.drops }, () => [r(), r(), r(), r()] as const);
    this.root.add(this.paper.mesh, this.sheet.mesh, ...this.fans, ...this.lights, ...this.smears, this.shadow, this.crescent, this.wound, ...this.puffs, ...this.eyes, this.black, this.red, this.glass.mesh);
    this.hideAll();
  }

  protected open(): void {
    this.fitted = false;
    const g = this.sheet.mesh; g.position.copy(this.d.center); g.position.y = Math.min(this.A.y, this.D.y) + 0.03;
    g.rotation.set(0, Math.atan2(-this.fw.z, this.fw.x), 0); g.scale.set(Sheet.R, 1, Sheet.R);
    this.sheet.me.value = _a.subVectors(this.A, this.d.center).dot(this.fw); this.sheet.foe.value = this.sheet.me.value + this.dist;
  }

  protected shoot(t: number, hit: Hit): void {
    if (!this.fitted && this.user.rigPlayer != null) { this.fitted = true; this.h = Math.max(1.1, bodyHeight(this.user, this.h)); this.dh = Math.max(0.5, bodyHeight(this.foe, this.dh)); this.onUser.height = this.h; this.onFoe.height = this.dh; }
    const crimson = t >= T.impactMs && t < T.whiteMs ? 1 : 0;
    this.headAt(this.head); this.face.copy(this.head).addScaledVector(this.fw, this.h * 0.2); this.face.y += this.h * 0.02;
    this.world(t, crimson, hit);
    this.lens(t);
    const c = this.d.rig.cine; overFloor(c.pos, this.d.center, this.sheet.mesh.position.y); const sky = fitSky(this.paper.mesh, this.d.center, c.pos);
    if (t >= T.tornMs) this.ripBehind(c.pos, sky);
    this.ink(t, crimson);
    this.blow(t, crimson, hit);
    this.rain(t);
  }

  // ---- the sheet, the light, the two figures ------------------------------------------------------------------------------------

  private world(t: number, crimson: number, hit: Hit): void {
    const d = this.d; const p = this.paper; const g = this.sheet; const s = t / 1000;
    const here = env(t, 60, 380, T.homeMs + 40, T.homeMs + 470);
    p.level.value = here; g.level.value = here; p.mesh.visible = g.mesh.visible = here > 0.002;
    p.time.value = s; p.red.value = crimson; g.red.value = crimson;
    // the first breath washes the hills in; for the held breath and the cut there is nothing but white
    const still = t >= T.hushMs && t < T.awayMs ? 1 : 0;
    p.paint.value = seg(t, T.hillsMs, T.hillsMs + 420) * 1.02; p.faint.value = still === 1 || t < T.hillsMs ? 0 : t >= T.runMs && t < T.hushMs ? 0.75 : t >= T.awayMs ? 0.8 : 1;
    p.from.value.copy(this.fw).negate();
    const gone = (t < T.runMs ? 0 : Math.min(t, T.hushMs) - T.runMs) * 0.0115 * this.h;
    p.spin.value = t < T.hushMs ? gone * 0.035 * this.s : 0;
    g.rush.value = t >= T.runMs && t < T.hushMs ? 1 : 0; g.gone.value = gone;
    g.h.value = this.h; g.dh.value = this.dh;
    g.pool.value = still === 1 ? 0 : t >= T.runMs && t < T.hushMs ? 0 : this.h * (0.2 * easeOut(seg(t, 200, 1000)) + 0.16 * easeOut(seg(t, T.hillsMs, T.hillsMs + 300)) + 0.22 * easeOut(seg(t, T.roarMs, T.roarMs + 260)));
    p.tear.value = 0.12 * easeOut(seg(t, T.tornMs, T.tornMs + 90)) + 0.88 * smooth(seg(t, T.tornMs + 110, T.tornMs + 620)) + 0.12 * seg(t, T.tornMs + 620, T.homeMs + 300);
    g.burst.value = this.dh * 0.5 * easeOut(seg(t, T.impactMs, T.impactMs + 240)) + 0.3 * easeOut(seg(t, T.tornMs, T.tornMs + 500));
    if (hit(T.faceMs + 180)) d.rig.shake(0.08, 160);
    if (hit(T.roarMs)) d.rig.shake(0.5, 420);
    if (hit(T.runMs + 40)) d.rig.shake(0.3, T.hushMs - T.runMs - 70);
    if (hit(T.awayMs)) d.rig.shake(0.4, 260);
    if (hit(T.tornMs)) d.rig.shake(0.8, 720);

    // the figures: ink on the sheet. As it charges the light goes out of it, until only the eyes and the fire are left
    const back = smooth(seg(t, T.homeMs - 100, T.homeMs + 500));
    const body = t < T.faceMs ? lerp(1, 0.2, seg(t, 100, 500)) : t < T.heaveMs ? 0.13 : t < T.runMs ? lerp(0.11, 0.05, seg(t, T.heaveMs, T.roarMs)) : t < T.hushMs ? 0.045 : t < T.awayMs ? 0.004 : t < T.tornMs ? 0.02 : 0.06;
    const on = Math.min(smooth(seg(t, 120, 620)), 1 - back);
    this.mine.set(this.user, 1, lerp(crimson === 1 ? 0 : body, 1, back), back);
    if (this.me.wear(this.user, on > 0.01)) { const m = this.me.mesh!.userData as unknown as FigureData; m.inkOn = on; m.inkTone = crimson === 1 || still === 1 ? 9 : t < T.heaveMs ? 0.27 : t < T.runMs ? lerp(0.3, 0.44, seg(t, T.heaveMs, T.roarMs)) : t < T.hushMs ? 0.42 : t < T.tornMs ? 0.6 : 0.4; m.inkRed = crimson === 1 ? 0 : still === 1 ? 0.85 : 1; }
    if (this.foe !== null) {
      this.its.set(this.foe, lerp(0, 1, back), lerp(t < T.tornMs ? 0.004 : 0.14, 1, back), back);
      if (this.it.wear(this.foe, on > 0.01 && t >= T.hushMs)) { const m = this.it.mesh!.userData as unknown as FigureData; m.inkOn = on; m.inkTone = t < T.comesMs || crimson === 1 ? 9 : t < T.tornMs ? 0.5 : 0.3; m.inkRed = 0; }
    }
    d.beacons(env(t, 100, 400, T.homeMs, T.homeMs + 400), 1, 1, 1, 0.3);
    this.grade(env(t, 60, 420, T.homeMs + 20, T.homeMs + 520), crimson === 1 ? 1.5 : 2.15, 0.22);
  }

  // ---- what its breath and its run paint ------------------------------------------------------------------------------------------

  /** Lays a stroke between two points as a ribbon turned to the lens. */
  private ribbon(m: Mesh, from: Vector3, to: Vector3, wide: number): void {
    const c = this.d.rig.cine;
    _rx.subVectors(to, from); const len = Math.max(0.01, _rx.length()); _rx.divideScalar(len);
    _rz.subVectors(c.pos, from); _rz.addScaledVector(_rx, -_rz.dot(_rx)).normalize(); _ry.crossVectors(_rz, _rx);
    _m.makeBasis(_rx, _ry, _rz); m.quaternion.setFromRotationMatrix(_m); m.position.copy(from); m.scale.set(len, wide, len);
  }

  private ink(t: number, crimson: number): void {
    const h = this.h; const c = this.d.rig.cine;
    // the roar: strokes flung out from behind it on a plane that faces the lens
    const on = t >= T.roarMs && t < T.runMs;
    _d.subVectors(this.A, c.pos).setY(0).normalize();
    for (let i = 0; i < this.fans.length; i++) {
      const m = this.fans[i]!; const r = ROAR[i]!; const born = T.roarMs + 10 + ((i * 5) % 6) * 22;
      const k = easeOut(seg(t, born, born + 150)); lay(m, on ? k : 0);
      if (!m.visible) continue;
      _c.crossVectors(_d, UP).normalize(); const a = (r[0] * Math.PI) / 180;
      _a.copy(_c).multiplyScalar(Math.cos(a)).addScaledVector(UP, Math.sin(a));
      m.position.copy(this.A).addScaledVector(_d, 0.55 * h).addScaledVector(_a, 0.12 * h); m.position.y += 0.52 * h;
      _b.copy(_d).negate(); _c.crossVectors(_b, _a); _m.makeBasis(_a, _c, _b); m.quaternion.setFromRotationMatrix(_m);
      const len = r[1] * h * (1.5 + 0.2 * k); m.scale.set(len, r[2] * h * 2, len);
    }
    // the run: two red lines drawn by the eyes, black smears drawn by the body, all left behind in the air
    const run = t >= T.runMs && t < T.hushMs;
    for (let i = 0; i < 2; i++) {
      const m = this.lights[i]!; const side = i === 0 ? 'eyeL' : 'eyeR';
      if (!run || !this.joint(side, _d)) { lay(m, 0); continue; }
      const len = h * lerp(0.5, 2.3, easeOut(seg(t, T.runMs, T.runMs + 260)));
      _o.position.copy(_d).addScaledVector(this.fw, -len); _o.position.y += 0.12 * h * Math.sin(t * 0.027 + i);
      lay(m, 1); this.ribbon(m, _d, _o.position, 0.055 * h);
    }
    for (let i = 0; i < this.smears.length; i++) {
      const m = this.smears[i]!; const q = this.seeds[i]!;
      lay(m, run ? 1 : 0); if (!run) continue;
      const lag = ((t - T.runMs) / 190 + i * 0.37) % 1; const y = h * (0.16 + 0.15 * i);
      this.at(h * (0.22 - 0.2 * lag), (q[0] - 0.5) * 0.24 * h - 0.1 * h, y, _d); this.at(-h * (1.7 + 1.3 * lag + 0.4 * q[1]), (q[0] - 0.5) * 0.3 * h, y * lerp(0.9, 1.15, q[2]), _o.position);
      this.ribbon(m, _d, _o.position, h * (0.1 + 0.12 * q[3]) * (1 - 0.6 * lag)); (m.userData as { inkSeed: number }).inkSeed = 51 + i * 5 + Math.floor((t - T.runMs) / 190 + i * 0.37) * 3.1;
    }
    // its breath: out of the jaw in the close shot, in the hills' breath, and what its hands throw up as it runs
    for (let i = 0; i < this.puffs.length; i++) {
      const m = this.puffs[i]!; let age = 1; let size = 1; const q = this.seeds[i + 8]!;
      if (i < 3) {
        age = seg(t, T.faceMs + 170 + i * 50, T.heaveMs + 260 + i * 60); if (age > 0 && t >= T.heaveMs) age = 1;
        if (age > 0 && age < 1) { m.position.copy(this.face).addScaledVector(this.fw, h * (0.12 + 0.34 * easeOut(age))).addScaledVector(this.rt, this.s * h * (0.05 + (q[0] - 0.35) * 0.3 * age)); m.position.y -= h * (0.1 - 0.05 * age * q[1]); size = h * lerp(0.05, 0.26, easeOut(age)); }
      } else {
        const beat = (t - T.runMs - 60) / T.beatMs + (i - 3) / 3; const k = beat - Math.floor(beat);
        if (run && beat >= 0) { age = k; this.at(h * (0.25 - 1.7 * k), h * (0.24 - 0.24 * (i - 3)), h * (0.05 + 0.12 * k), m.position); size = h * lerp(0.1, 0.42, easeOut(k)); }
      }
      if (age > 0 && age < 1) { m.scale.setScalar(size); m.quaternion.copy(this.d.rig.camera.quaternion); breathe(m, 1, age); } else breathe(m, 0, 1);
    }
    // two eyes in the black: a stroke each, drawn out of the corner and away
    _d.subVectors(this.face, c.pos).normalize(); _c.crossVectors(_d, UP).normalize();
    const seen = this.joint('eyeL', _a) && this.joint('eyeR', _b); _b.add(_a).multiplyScalar(0.5); const middle = _b.dot(_c);
    for (let i = 0; i < 2; i++) {
      const m = this.eyes[i]!; const q = this.seeds[i + 20]!;
      const open = t < T.faceMs + 170 || t >= T.tornMs ? 0 : t < T.heaveMs ? easeOut(seg(t, T.faceMs + 170, T.faceMs + 290)) : 1;
      if (!seen || open <= 0 || crimson === 1 || !this.joint(i === 0 ? 'eyeL' : 'eyeR', _o.position)) { lay(m, 0); continue; }
      // outwards from the middle of the face, as the lens sees it, and up
      const out = _o.position.dot(_c) >= middle ? 1 : -1; const long = h * (t < T.heaveMs ? lerp(0.06, 0.17, open) : t < T.hushMs ? 0.19 + 0.05 * Math.sin(t * 0.05 + i) : 0.34);
      _o.position.addScaledVector(_d, -0.045 * h).addScaledVector(_c, -out * long * 0.2); _o.position.y -= long * 0.06;
      _b.copy(_o.position).addScaledVector(_c, out * long).addScaledVector(UP, long * (0.42 + 0.2 * q[0]));
      lay(m, open); this.ribbon(m, _o.position, _b, h * (t < T.heaveMs ? 0.026 : t < T.hushMs ? 0.042 : 0.08));
    }
  }

  // ---- the blow --------------------------------------------------------------------------------------------------------------------

  /** 0 at the scythe … 1 at the foe. */
  private flight(t: number): number { const k = seg(t, T.cutMs + 90, T.impactMs); return 0.35 * k + 0.65 * k * k; }

  private blow(t: number, crimson: number, hit: Hit): void {
    const h = this.h; const k = this.flight(t); const past = seg(t, T.impactMs, T.impactMs + 10);
    const live = t >= T.awayMs && past < 1; const size = h * (t < T.comesMs ? lerp(0.5, 0.72, easeOut(k)) : lerp(0.5, 0.62, seg(t, T.comesMs, T.impactMs)));
    const grow = live ? 1 : 0;
    lay(this.crescent, grow); lay(this.shadow, grow);
    if (live) {
      _a.copy(this.A).addScaledVector(this.fw, lerp(h * 0.5, this.dist - 0.2, k)); _a.y += h * 0.5; if (t >= T.comesMs) _a.addScaledVector(this.rt, 0.22 * h * this.s);
      // it is a mark on the picture as much as a thing in the air: its face to the lens, its belly the way it flies
      const c = this.d.rig.cine; _b.subVectors(c.pos, _a).normalize(); _c.copy(this.fw).addScaledVector(_b, -this.fw.dot(_b)); if (t < T.comesMs) _c.addScaledVector(UP, 0.35); else _c.addScaledVector(this.rt, -0.9 * this.s).addScaledVector(UP, 0.3);
      _c.addScaledVector(_b, -_c.dot(_b)).normalize(); _d.crossVectors(_b, _c); _m.makeBasis(_c, _d, _b); this.crescent.quaternion.setFromRotationMatrix(_m);
      this.crescent.position.copy(_a); this.crescent.scale.setScalar(size);
      this.shadow.quaternion.copy(this.crescent.quaternion); this.shadow.position.copy(_a).addScaledVector(_c, -0.14 * size).addScaledVector(_b, -0.05 * size); this.shadow.scale.set(size * 0.96, size * 1.06, size);
    }
    this.sheet.head.value = t < T.awayMs ? -9 : this.sheet.me.value + lerp(h * 0.3, this.dist, k) + easeOut(seg(t, T.impactMs, T.impactMs + 160)) * 2.4;
    // the cut through the foe: white on the crimson frame, crimson after
    const w = this.wound; const c = this.d.rig.cine; const cut = t >= T.impactMs && t < T.homeMs + 250;
    lay(w, cut ? 1 : 0, easeIn(seg(t, T.tornMs + 260, T.homeMs + 100)));
    if (cut) {
      _b.subVectors(c.pos, this.D).normalize(); _a.crossVectors(UP, _b).normalize(); _c.crossVectors(_b, _a); _m.makeBasis(_a, _c, _b);
      const r = Math.max(0.8, this.dh * 0.82) * (1 + 0.12 * seg(t, T.impactMs, T.homeMs));
      w.quaternion.setFromRotationMatrix(_m).multiply(_q.setFromAxisAngle(_d.set(0, 0, 1), -0.5)); w.position.copy(this.D).addScaledVector(_b, this.dh * 0.45).addScaledVector(_a, -0.22 * r); w.position.y = this.D.y + Math.max(this.dh * 0.5, r * 0.9); w.scale.setScalar(r);
      const col = (w.userData as { inkColor: Vector3 }).inkColor; if (crimson === 1) col.set(1.5, 1.45, 1.4); else col.set(0.7, 0.008, 0.012);
      (w.userData as { inkMix: number }).inkMix = crimson === 1 ? 0 : 1;
    }
    if (hit(T.tornMs)) this.burst(HIT, 'foe', 520);
  }

  /** Drops: thrown off the roar and the run, off the cut, and out of the foe when it lands. */
  private rain(t: number): void {
    const h = this.h;
    this.black.visible = this.red.visible = (t > T.roarMs && t < T.runMs) || (t > T.awayMs && t < T.homeMs + 200);
    if (!this.black.visible) return;
    const out = t < T.runMs; const from = out ? T.roarMs : T.impactMs; const half = T.drops / 2;
    for (let i = 0; i < T.drops; i++) {
      const q = this.seeds[i]!; const im = i < half ? this.black : this.red; const at = i % half;
      let size = 0; let vx = 0; let vy = 0; let vz = 0; let s = 0;
      if (out) { s = (t - from) / 1000; const a = q[0] * Math.PI * 2; const v = 3 + 6 * q[1]; vx = Math.cos(a) * v * 0.6; vy = Math.sin(a) * v * 0.7 + 1.5; vz = (q[2] - 0.5) * v; size = h * (0.005 + 0.013 * q[3] * q[3]); _d.copy(this.A).setY(this.A.y + h * 0.6); }
      else if (t >= T.impactMs) { s = (t - from) / 1000; const v = 2.5 + 8 * q[1]; const a = q[0] * Math.PI * 2; vx = Math.abs(Math.cos(a)) * v * 0.8 - 0.6; vy = Math.sin(a) * v * 0.6 + 2.6; vz = (q[2] - 0.5) * v * 1.1; size = h * (0.004 + 0.012 * q[3] * q[3] * q[3]); _d.copy(this.D).setY(this.D.y + this.dh * 0.5); }
      else { const born = T.awayMs + q[3] * 280; s = (t - born) / 1000; if (s > 0) { vx = -1 - 3 * q[0]; vy = (q[1] - 0.2) * 3; vz = (q[2] - 0.5) * 3; size = h * (0.008 + 0.018 * q[1] * q[1]); const k = this.flight(born); _d.copy(this.A).addScaledVector(this.fw, lerp(h * 0.4, this.dist, k)).setY(this.A.y + h * (0.1 + 1.3 * q[2])); } }
      const y = _d.y + vy * s - 4.9 * s * s;
      if (s <= 0 || size <= 0 || y < this.A.y + 0.02) { im.setMatrixAt(at, _hide); continue; }
      _o.position.copy(_d).addScaledVector(this.fw, vx * s).addScaledVector(this.rt, vz * s).setY(y);
      _a.copy(this.fw).multiplyScalar(vx).addScaledVector(this.rt, vz); _a.y += vy - 9.8 * s; const v = _a.length(); _a.divideScalar(Math.max(0.01, v));
      _o.quaternion.setFromUnitVectors(UP, _a.negate()); _o.scale.set(size, size * (1 + Math.min(2.6, v * 0.22)), size);
      _o.updateMatrix(); im.setMatrixAt(at, _o.matrix);
    }
    this.black.instanceMatrix.needsUpdate = this.red.instanceMatrix.needsUpdate = true;
  }

  // ---- the lens ------------------------------------------------------------------------------------------------------------------

  /** Stands the tear in the sheet behind the foe, as the lens sees it. */
  private ripBehind(from: Vector3, sky: number): void {
    const p = this.paper;
    _a.copy(this.D); _a.y += this.dh * 0.6 + 2.25; _a.sub(from).normalize();
    _d.subVectors(from, p.mesh.position).divideScalar(sky); const b = _d.dot(_a); const c = _d.lengthSq() - 1; const far = -b + Math.sqrt(Math.max(0, b * b - c));
    p.rip.value.copy(_d).addScaledVector(_a, far).normalize(); p.ripR.value.crossVectors(_a, UP).normalize(); p.ripR.value.addScaledVector(p.rip.value, -p.ripR.value.dot(p.rip.value)).normalize();
    p.size.value = 0.41 * far;
  }

  private lens(t: number): void {
    const c = this.d.rig.cine; const h = this.h; const L = this.dist;
    if (t < T.faceMs) {
      const k = seg(t, 0, T.faceMs);
      this.at(lerp(1.9, 1.5, k) * h, lerp(1.1, 0.85, k) * h, 0.4 * h, c.pos); this.at(0, 0, 0.5 * h, c.look); c.fov = 40;
    } else if (t < T.heaveMs) {
      // the skull: all black and bone, the white burning round it
      const k = easeOut(seg(t, T.faceMs, T.heaveMs));
      c.pos.copy(this.face).addScaledVector(this.fw, lerp(0.74, 0.62, k) * h).addScaledVector(this.rt, lerp(0.42, 0.3, k) * h * this.s); c.pos.y -= 0.06 * h;
      c.look.copy(this.face).addScaledVector(this.fw, 0.05 * h); c.fov = lerp(34, 30, k); c.roll = lerp(-0.12, -0.04, k) * this.s;
    } else if (t < T.runMs) {
      // from the ground: it stands over us, and the sheet fills behind it
      const k = seg(t, T.heaveMs, T.runMs); const kick = pulse(t, T.roarMs, T.roarMs + 260);
      this.at(lerp(1.25, 1.42, k) * h, 0.42 * h, 0.1 * h, c.pos); this.at(0, 0, lerp(0.5, 0.62, k) * h, c.look); c.fov = lerp(54, 64, smooth(k)) + 5 * kick; c.roll = 0.05 * this.s * (1 - k);
    } else if (t < T.overMs) {
      // alongside
      const k = seg(t, T.runMs, T.overMs);
      this.at(lerp(0.5, 0.1, k) * h, 1.5 * h, 0.26 * h, c.pos); this.at(lerp(0.12, -0.12, k) * h, 0, 0.33 * h, c.look); c.fov = 52; c.roll = -0.07 * this.s;
    } else if (t < T.hushMs) {
      // head-on, until it is over us
      const k = seg(t, T.overMs, T.hushMs); const e = k * k;
      this.at(lerp(1.75, 0.86, e) * h, lerp(0.3, 0.14, k) * h, 0.12 * h, c.pos); this.at(0, 0, lerp(0.38, 0.5, e) * h, c.look); c.fov = lerp(44, 58, e); c.roll = lerp(0.1, -0.04, k) * this.s;
    } else if (t < T.awayMs) {
      // nothing but white, and two small figures at its foot
      const wide = Math.min(7.2, Math.max(6.2, L * 1.5));
      c.pos.copy(this.mid).addScaledVector(this.rt, wide * this.s); c.pos.y = this.mid.y + 0.75; c.look.copy(this.mid); c.look.y += 2.35; c.fov = 58;
    } else if (t < T.comesMs) {
      const k = easeOut(seg(t, T.awayMs, T.comesMs));
      this.at(lerp(-0.7, -0.92, k) * h, lerp(0.72, 0.86, k) * h, lerp(0.5, 0.6, k) * h, c.pos); this.at(L * 0.7, -0.05 * h, 0.4 * h, c.look); c.fov = lerp(62, 54, k); c.roll = 0.08 * this.s * (1 - k);
    } else if (t < T.impactMs) {
      // over the foe, back at what is coming
      const k = seg(t, T.comesMs, T.impactMs);
      // a tall foe stands to one side of it, a small one before it
      const tall = Math.min(1, Math.max(0, (this.dh - 1) / 1.1));
      this.at(L + lerp(1.6, 1.45, k) * lerp(Math.max(0.9, this.dh), 1.15, tall), lerp(0.5 * Math.max(0.7, this.dh), 2.1, tall), lerp(0.24 * Math.max(0.8, this.dh), 0.75, tall), c.pos); this.at(L - lerp(1, 1.5, tall), 0, lerp(0.42, 0.55, k) * h, c.look); c.fov = lerp(56, 62, k) + 6 * tall; c.roll = -0.06 * this.s;
    } else if (t < T.tornMs) {
      // the frame it lands in
      const w = Math.max(1.5, this.dh * 1.7);
      this.at(L - 0.25 * w, 1.25 * w, this.dh * 0.45 + 0.1, c.pos); this.at(L - 0.12, 0, this.dh * 0.55, c.look); c.fov = 50; c.roll = 0.1 * this.s;
    } else {
      const k = seg(t, T.tornMs, T.homeMs + 300); const kick = easeOut(seg(t, T.tornMs, T.tornMs + 340));
      // on its left the thrown-out scythe is in the way: a little farther round and higher
      const out = this.s > 0 ? 0 : 1;
      this.at(lerp(-0.62, -1.05 - 0.05 * out, kick) * h - 0.16 * k * h, lerp(0.86, 1.0 + 0.42 * out, kick) * h, lerp(0.34, 0.42, k) * h + 0.2 * out * h, c.pos); this.at(L * 0.8, -0.02 * h, lerp(0.95, 0.8, k) * h, c.look); c.fov = lerp(48, 58, kick) - 4 * k; c.roll = 0.05 * this.s * Math.sin(kick * Math.PI);
    }
  }

  /** The stroke over the whole picture and the ink on the glass, placed from this frame's own shot. */
  protected override last(t: number): void {
    const k = this.glass; const c = this.d.rig.cine; const cam = this.d.rig.camera;
    k.sweep.value = t >= T.cutMs && t < T.awayMs ? smooth(seg(t, T.cutMs, T.cutMs + 85)) : 0; k.lift.value = 0; k.white.value = 0; k.flip.value = this.s;
    k.spat.value = t >= T.whiteMs && t < T.homeMs + 500 ? 0.35 + 0.65 * easeOut(seg(t, T.whiteMs, T.whiteMs + 60)) : t >= T.cutMs + 60 && t < T.awayMs ? 0.35 : 0;
    k.drip.value = easeOut(seg(t, T.whiteMs, T.homeMs)); k.dry.value = seg(t, T.homeMs - 250, T.homeMs + 300);
    k.mesh.visible = k.sweep.value > 0 || k.spat.value > 0;
    if (!k.mesh.visible) return;
    _m.lookAt(c.pos, c.look, UP); _q.setFromRotationMatrix(_m); if (c.roll !== 0) _q.multiply(_q2.setFromAxisAngle(_a.set(0, 0, 1), c.roll));
    const z = 0.7; const tall = 2 * z * Math.tan((c.fov * Math.PI) / 360) * 1.08; k.aspect.value = cam.aspect;
    k.mesh.quaternion.copy(_q); k.mesh.position.copy(c.pos).addScaledVector(_a.set(0, 0, -1).applyQuaternion(_q), z); k.mesh.scale.set(tall * cam.aspect, tall, 1);
  }

  protected hideAll(): void {
    for (const m of [this.paper.mesh, this.sheet.mesh, this.black, this.red, this.glass.mesh, ...this.fans, ...this.lights, ...this.smears, this.crescent, this.shadow, this.wound, ...this.puffs]) m.visible = false;
    for (const e of this.eyes) lay(e, 0);
    this.mine.release(); this.its.release(); this.me.release(); this.it.release();
  }

  dispose(): void {
    for (const m of [this.paper.mesh, this.sheet.mesh, this.glass.mesh]) { m.geometry.dispose(); (m.material as { dispose(): void }).dispose(); }
    this.figure.dispose(); this.brush.dispose(); this.mist.dispose(); this.dropGeo.dispose(); this.black.dispose(); this.red.dispose();
  }
}
