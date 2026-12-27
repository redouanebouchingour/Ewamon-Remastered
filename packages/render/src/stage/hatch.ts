/**
 * SPEC §10.7.19: an egg hatches. `stage.hatch(request)` plays it after the server said what came out of it (the client never calls it before).
 *
 *   place    1000 ms  the egg hops down beside the trainer, the lens goes in on it
 *   launch    850 ms  it burns white and shoots up; the lens looks after it. Cut, on the light
 *   fall     1150 ms  a stage of its own high over the zone, nothing round it but sky: a star comes down and is the egg
 *   rock     1500 ms  it rocks and waits for a tap (or for the time to pass), three times, each from another side
 *   crack     720 ms  the strike: light runs through the seams, chips jump off, a ring of the floor lights up, and the colour of the
 *                     stage climbs: blue, violet, gold, as far as what is inside is worth
 *   swell    1250 ms  it lifts, shafts of light stand out of it, everything is drawn in; then it holds its breath
 *   burst    1350 ms  the shell flies. What was inside stands in the light, white: who is it?
 *   reveal   2100 ms  once round it while its colours come; a shiny turns the whole sky
 *   hold              a slow look at it, until the client says `leave()`
 *   exit      640 ms  a dip to black and back in the world
 *
 * A tap strikes at once, so an eager player is through the shell in about two seconds. Reduced effects: the same stage by cuts and slow
 * fades: no flight, no flash, no shake, a lens that stands still.
 *
 * The stage stands `UP_M` over the trainer, so no tree, roof or weather comes into it, and what hatches is shown at one size whatever it
 * measures. What is borrowed is given back exactly on every way out: the rig's staged shot, exposure and vignette, both beacon lights, the
 * scene lens, the ground cover. Built and compiled once (`HatchStage.prepare`), before the first egg if the client says one is coming.
 */
import { Group, TorusGeometry, Vector3 } from 'three/webgpu';
import type { Color, Mesh, Object3D, SpotLight, UniformNode } from 'three/webgpu';
import type { HatchBeat, HatchHandle, HatchPhase, HatchRequest, HatchTier, TypeName } from '../contracts.js';
import type { EffectsFlags } from '../descriptors.js';
import type { DioramaRig } from '../camera/rig.js';
import type { BillboardPool, CreatureBillboard } from '../sprites/billboard.js';
import { Flares, Pillar } from './cinemaKit.js';
import { EVOLUTION, spotScore } from './evolution.js';
import { EGG, HatchEgg, STRIKES } from './hatchEgg.js';
import { HatchFloor, HatchSky, Shafts, Tail, disposePiece } from './hatchSky.js';
import { PH, alphaOf, clamp01, easeIn, easeOut, easeOutBack, env, lerp, linInto, recipe, seg } from './signatureKit.js';
import type { SigKit, SigUserData } from './signatureKit.js';
import type { SequenceVfxRecipe, VfxSystem } from './vfx.js';

type C3 = readonly [number, number, number];

export const HATCH = Object.freeze({
  /** ms per phase (`hold` waits for `leave`, `rock` ends earlier with a tap) */
  ms: Object.freeze({ place: 1000, launch: 850, fall: 1150, rock: 1500, crack: 720, swell: 1250, burst: 1350, reveal: 2100, hold: Infinity, exit: 640, done: 0 } as Record<HatchPhase, number>),
  /** a tap during a strike counts for the next one from here on (ms); never more than two light changes in a second */
  tapAgainMs: 320, minRockMs: 180,
  /** the most a phase waits for the stage to be compiled, or for the body of what hatches (ms) */
  waitMs: 9000,
  strikes: 3,
  /** the stage over the trainer's feet (m) */
  UP_M: 420,
  /** the egg in the world and on its stage (m tall), and the size everything that hatches is shown at (at most this tall, this wide) */
  eggWorldM: 0.62, eggM: 1.2, showM: 1.5, showWideM: 2.1,
  /** the dip at the end: black at this share of the exit */
  dipAt: 0.42,
  /** a frame counts for at most this (ms): a hitch never swallows a beat */
  frameMaxMs: 70,
  keyLight: 26, rimLight: 20,
});
const H = HATCH;

interface Shades { readonly accent: C3; readonly hot: C3; readonly deep: C3 }
/** What each colour of the stage is made of (linear HDR). */
export const HATCH_SHADES: Readonly<Record<HatchTier, Shades>> = Object.freeze({
  common: { accent: [0.16, 0.72, 2.0], hot: [2.0, 2.7, 3.1], deep: [0.006, 0.02, 0.075] },
  uncommon: { accent: [1.0, 0.22, 2.1], hot: [2.8, 2.1, 3.2], deep: [0.028, 0.008, 0.085] },
  rare: { accent: [2.3, 1.02, 0.1], hot: [3.2, 2.6, 1.35], deep: [0.06, 0.022, 0.012] },
});
const CRIMSON: C3 = [2.2, 0.06, 0.03];
const TIERS: readonly HatchTier[] = ['common', 'uncommon', 'rare'];

/** The colour the stage shows after `n` strikes: it starts blue for everybody and climbs from the second one on. */
export function tierAfter(n: number, tier: HatchTier): HatchTier {
  return TIERS[Math.min(TIERS.indexOf(tier), Math.max(0, n - 1))]!;
}

const REDUCED_SKIPS: ReadonlySet<HatchPhase> = new Set(['launch']);
/** What follows a phase. */
export function phaseAfter(p: HatchPhase, cracks: number, reduced: boolean): HatchPhase {
  const next: Record<HatchPhase, HatchPhase> = {
    place: 'launch', launch: 'fall', fall: 'rock', rock: 'crack', crack: cracks >= H.strikes ? 'swell' : 'rock', swell: 'burst', burst: 'reveal', reveal: 'hold', hold: 'exit', exit: 'done', done: 'done',
  };
  const n = next[p];
  return reduced && REDUCED_SKIPS.has(n) ? next[n] : n;
}

const R = {
  trail: recipe('hatch_trail', [PH({ motion: 'burst', count: 130, color: '#ffffff', color2: 'type', shape: 'star', size: 0.13, sizeEnd: 0.1, lifeMs: 900, spreadMs: 60, speed: 5, drag: 2, height: 0.4, intensity: 2.6 })], 0),
  land: recipe('hatch_land', [
    PH({ motion: 'ring', count: 130, color: '#ffffff', color2: 'type', shape: 'pixel', size: 0.09, sizeEnd: 0.2, lifeMs: 800, spreadMs: 30, speed: 5.5, drag: 2.1, height: 0.05, intensity: 2.6 }),
    PH({ motion: 'burst', count: 90, color: 'type', color2: '#ffffff', shape: 'streak', size: 0.13, sizeEnd: 0.1, lifeMs: 520, spreadMs: 20, speed: 6, drag: 2.4, height: 0.2, intensity: 2.6 }),
  ], 0),
  strike: recipe('hatch_strike', [
    PH({ motion: 'burst', count: 80, color: '#ffffff', color2: 'type', shape: 'star', size: 0.14, sizeEnd: 0.08, lifeMs: 620, spreadMs: 20, speed: 4.6, drag: 2.6, height: 0, intensity: 3 }),
    PH({ motion: 'burst', count: 34, color: '#fff2dc', shape: 'pixel', size: 0.05, sizeEnd: 0.5, lifeMs: 900, spreadMs: 20, speed: 2.6, gravity: 6, drag: 1, height: 0, intensity: 1.1 }),
  ], 0),
  gather: recipe('hatch_gather', [
    PH({ motion: 'drain', count: 300, color: 'type', color2: '#ffffff', shape: 'streak', size: 0.09, sizeEnd: 0.4, lifeMs: 460, spreadMs: 640, radius: 3.4, height: 0.5, drag: 0.001, speed: 0.2, intensity: 2.4 }),
  ], 0),
  burst: { ...recipe('hatch_burst', [
    PH({ motion: 'burst', count: 260, color: '#ffffff', color2: 'type', shape: 'star', size: 0.2, sizeEnd: 0.08, lifeMs: 1200, spreadMs: 40, speed: 9, drag: 1.7, gravity: 0.8, height: 0.5, intensity: 3.1 }),
    PH({ motion: 'rise', count: 200, color: 'type', color2: '#ffffff', shape: 'pixel', size: 0.07, sizeEnd: 0.3, lifeMs: 1500, spreadMs: 900, radius: 1.7, height: 0.02, gravity: -1.7, speed: 1, swirl: 1.3, intensity: 2.2 }),
  ], 0), chroma: { amount: 0.016, ms: 240 } } as SequenceVfxRecipe,
  glitter: recipe('hatch_glitter', [
    PH({ motion: 'fall', count: 120, color: '#ffffff', color2: 'type', shape: 'star', size: 0.075, sizeEnd: 0.5, lifeMs: 2600, spreadMs: 2600, radius: 2.4, height: 3, gravity: 0.35, speed: 0.4, swirl: 0.35, drag: 0.6, intensity: 1.7 }),
  ], 0),
  prism: recipe('hatch_prism', [
    PH({ motion: 'rise', count: 90, color: '#ffe9a8', color2: '#a8e6ff', shape: 'star', size: 0.15, sizeEnd: 0.2, lifeMs: 1700, spreadMs: 1100, radius: 1.15, height: 0.1, gravity: -0.6, swirl: 1.6, speed: 0.9, intensity: 2.6 }),
    PH({ motion: 'burst', count: 60, color: '#ffc0ea', color2: '#ffffff', shape: 'star', size: 0.2, sizeEnd: 0.1, lifeMs: 1000, spreadMs: 200, speed: 4, drag: 2, height: 0.6, intensity: 2.8 }),
  ], 0),
  still: recipe('hatch_still', [
    PH({ motion: 'rise', count: 90, color: '#ffffff', color2: 'type', shape: 'star', size: 0.09, sizeEnd: 0.3, lifeMs: 2000, spreadMs: 1800, radius: 1.1, height: 0.05, gravity: -0.5, speed: 0.4, swirl: 0.5, intensity: 1.4 }),
  ], 0),
};
/** The particles take their colour from a type: the one that is nearest to each tier's. */
const TIER_TYPE: Readonly<Record<HatchTier, TypeName>> = Object.freeze({ common: 'Water', uncommon: 'Cosmic', rare: 'Electric' });

export interface HatchDeps {
  readonly parent: Object3D;
  readonly sprites: BillboardPool;
  readonly vfx: VfxSystem;
  readonly rig: DioramaRig;
  /** the two reserved lights: a key and a rim */
  readonly lights: readonly SpotLight[];
  readonly lightTargets: readonly Object3D[];
  readonly ground: (x: number, z: number) => number;
  readonly effects: () => EffectsFlags;
  readonly post: { readonly exposure: UniformNode<'float', number>; readonly vignette: UniformNode<'float', number> } | null;
  readonly occluded: ((x: number, z: number) => boolean) | null;
  readonly standable: ((x: number, z: number) => boolean) | null;
  readonly clearSite: (on: boolean, x: number, z: number, cx: number, cz: number) => void;
  readonly typeColor: (t: TypeName) => string;
}

/** The pieces, built once. */
export class HatchSet {
  readonly root = new Group();
  readonly egg = new HatchEgg();
  readonly sky = new HatchSky();
  readonly floor = new HatchFloor();
  readonly shafts = new Shafts();
  readonly tail = new Tail();
  readonly pillar = new Pillar();
  readonly flares = new Flares();
  readonly kit: SigKit;
  /** a light in the egg, a flare over it, one on the falling star */
  readonly heart: Mesh; readonly flare: Mesh; readonly star: Mesh;
  /** three hoops that turn round the egg, one for each strike, and the rings that run out */
  readonly hoops: readonly Mesh[]; readonly rings: readonly Mesh[];
  private readonly wire = new TorusGeometry(1, 0.0095, 6, 96);

  constructor(kit: SigKit) {
    this.kit = kit;
    this.root.name = 'ewa:hatch';
    this.heart = kit.mesh(kit.ball, false, 'ewa:hatch:heart');
    this.flare = this.flares.mesh('hatch-flare'); this.star = this.flares.mesh('hatch-star');
    this.hoops = [0, 1, 2].map((i) => kit.mesh(this.wire, false, `ewa:hatch:hoop:${i}`));
    this.rings = [0, 1, 2].map((i) => kit.mesh(kit.ringThin, false, `ewa:hatch:ring:${i}`));
    this.root.add(this.egg.mesh, this.sky.mesh, this.floor.mesh, this.shafts.mesh, this.tail.mesh, this.pillar.mesh, this.heart, this.flare, this.star, ...this.hoops, ...this.rings);
    this.root.visible = false;
  }

  /** Every piece on or off (a mesh moved by its own uniforms shows at once). */
  show(on: boolean): void { for (const o of this.root.children) o.visible = on; }

  dispose(): void {
    this.root.removeFromParent();
    this.egg.dispose();
    this.wire.dispose();
    for (const p of [this.sky, this.floor, this.shafts, this.tail, this.pillar]) disposePiece(p.mesh);
    this.flares.dispose();
  }
}

const _fwd = new Vector3();
const _a = new Vector3();
const _b = new Vector3();
const _q = new Vector3();
const setCol = (m: Mesh, c: Vector3, gain: number): void => { (m.userData as unknown as SigUserData).sigColor.copy(c).multiplyScalar(gain); };
const smooth = (x: number): number => { const t = clamp01(x); return t * t * (3 - 2 * t); };

interface SavedLight { readonly position: Vector3; readonly target: Vector3; readonly color: Color; readonly intensity: number; readonly angle: number; readonly penumbra: number; readonly distance: number; readonly decay: number }

/** One egg. The stage calls `update` from its frame hook, after it wrote its own beacons. */
export class HatchSequence implements HatchHandle {
  readonly done: Promise<'done' | 'cancelled'>;
  /** the ground the egg stands on beside the trainer, and the middle of the stage in the sky */
  readonly spot = new Vector3();
  readonly o = new Vector3();
  readonly creature: CreatureBillboard;
  private resolve!: (r: 'done' | 'cancelled') => void;
  private ph: HatchPhase = 'place';
  private tau = 0;
  private waited = 0;
  private clock = 0;
  private cracks = 0;
  /** ms since the last strike, since the burst (-1: not yet) */
  private struck = -1;
  private burstAt = -1;
  private again = false;
  private aloft = false;
  private left = false;
  private ended = false;
  private cleared = false;
  private celebrated = false;
  private tier: HatchTier = 'common';
  private readonly calm: boolean;
  private readonly cut: readonly [number, number];
  private readonly saved: readonly SavedLight[];
  private readonly exposure: number;
  private readonly vignette: number;
  private readonly accent = new Vector3(); private readonly hot = new Vector3(); private readonly deep = new Vector3();
  private size = 0;
  private readonly ext = { h: 1, w: 1, l: 1, card: true };
  private readonly anchorFeet = new Vector3();
  private readonly anchor = { feet: this.anchorFeet, height: 1 };

  /** `ready`: the stage's programs are there; until then the egg waits outside the picture. */
  constructor(private readonly d: HatchDeps, private readonly s: HatchSet, private readonly req: HatchRequest, private readonly ready: () => boolean, private readonly scene: (on: boolean) => void) {
    this.calm = req.reduced;
    this.done = new Promise((res) => { this.resolve = res; });
    const rig = d.rig;
    rig.dioramaForward(_fwd);
    const at = req.at ?? rig.focus; const rx = -_fwd.z; const rz = _fwd.x;
    let x = at.x; let z = at.z; let best = Number.POSITIVE_INFINITY;
    for (const [ahead, side] of EVOLUTION.spots) {
      const cx = at.x - _fwd.x * ahead + rx * side; const cz = at.z - _fwd.z * ahead + rz * side;
      const sc = spotScore(cx, cz, -_fwd.x, -_fwd.z, d.occluded, d.standable);
      if (sc < best) { best = sc; x = cx; z = cz; }
      if (sc === 0) break;
    }
    const g = d.ground(x, z);
    this.spot.set(x, Number.isFinite(g) ? g : 0, z);
    this.cut = [x - _fwd.x, z - _fwd.z];
    this.o.copy(this.spot); this.o.y += H.UP_M;

    this.saved = d.lights.map((L, i) => ({ position: L.position.clone(), target: d.lightTargets[i]!.position.clone(), color: L.color.clone(), intensity: L.intensity, angle: L.angle, penumbra: L.penumbra, distance: L.distance, decay: L.decay }));
    this.exposure = d.post?.exposure.value ?? 1;
    this.vignette = d.post?.vignette.value ?? 0;

    const c = d.sprites.acquire(req.creature);
    this.creature = c;
    c.setModelScope('cinema');
    c.setFacing('front'); c.setSharp(true); c.setShown(false); c.setHeading(0);
    c.setPosition(this.o.x, this.o.y, this.o.z);
    d.parent.add(c.object);

    const e = s.egg;
    e.reset(); s.show(false);
    const types = req.creature.types;
    linInto(d.typeColor(types[0]), 0.62, e.spotA.value); linInto(d.typeColor(types[1] ?? types[0]), types[1] === undefined ? 0.36 : 0.62, e.spotB.value);
    e.banded.value = req.bandborn ? 1 : 0;
    this.shade(HATCH_SHADES.common, 1);
    d.clearSite(true, x, z, this.cut[0], this.cut[1]);
    this.cleared = true;
    this.tell();
    this.frame();
  }

  get phase(): HatchPhase { return this.ended ? 'done' : this.ph; }
  get isFinished(): boolean { return this.ended; }
  /** strikes so far, the ms into the phase, and where it plays (tests, sandbox) */
  get state(): { readonly phase: HatchPhase; readonly tau: number; readonly cracks: number; readonly tier: HatchTier; readonly aloft: boolean; readonly waiting: boolean } {
    return { phase: this.phase, tau: this.tau, cracks: this.cracks, tier: this.tier, aloft: this.aloft, waiting: this.waited > 0 };
  }

  // ---- what the player does ------------------------------------------------------------------------------------

  tap(): void {
    if (this.ended || !this.ready()) return;
    if (this.ph === 'place' || this.ph === 'launch' || this.ph === 'fall') { this.enter('rock'); this.frame(); return; }
    if (this.ph === 'rock' && this.tau >= H.minRockMs) { this.enter('crack'); this.frame(); return; }
    if (this.ph === 'rock' || (this.ph === 'crack' && this.tau >= H.tapAgainMs)) this.again = true;
  }

  skip(): void {
    if (this.ended || !this.ready()) return;
    const early = this.ph !== 'burst' && this.ph !== 'reveal' && this.ph !== 'hold' && this.ph !== 'exit';
    if (early) {
      // nothing to show yet: the breath before the burst is where it waits
      if (!this.creature.arrived) { this.cracks = H.strikes; this.tier = this.req.tier; if (this.ph !== 'swell') this.enter('swell'); this.tau = H.ms.swell; this.frame(); return; }
      this.enter('burst');
    } else if (this.ph === 'burst') this.enter('reveal');
    this.frame();
  }

  leave(): void {
    if (this.ended || this.ph === 'exit') return;
    if (this.ph === 'reveal' || this.ph === 'hold') { this.enter('exit'); this.frame(); }
  }

  cancel(): void { this.finish('cancelled'); }

  // ---- the clock -------------------------------------------------------------------------------------------------

  update(dtRealMs: number): void {
    if (this.ended) return;
    const dt = Number.isFinite(dtRealMs) && dtRealMs > 0 ? Math.min(H.frameMaxMs, dtRealMs) : 0;
    this.clock += dt;
    if (this.struck >= 0) this.struck += dt;
    if (this.burstAt >= 0) this.burstAt += dt;
    this.tau += dt;
    const total = H.ms[this.ph];
    // the first phase waits for the programs, the last one before the burst for the body
    const wait = (this.ph === 'place' && !this.ready()) || (this.ph === 'swell' && !this.creature.arrived);
    if (this.ph === 'place' && wait) this.tau = Math.min(this.tau, 1);
    if (wait && (this.ph === 'place' || this.tau >= total)) {
      this.waited += dtRealMs;
      if (this.waited < H.waitMs) { if (this.ph !== 'place') this.tau = total - 0.01; } else if (this.ph === 'place') { this.finish('cancelled'); return; } else this.waited = 0;
    } else this.waited = 0;
    if (this.ph === 'rock' && this.again && this.tau >= H.minRockMs) { this.again = false; this.enter('crack'); }
    else if (this.tau >= total) {
      const next = phaseAfter(this.ph, this.cracks, this.calm);
      if (next === 'done') { this.finish('done'); return; }
      const over = this.tau - total;
      this.enter(next); this.tau = Math.min(over, H.frameMaxMs);
    }
    const k = 1 - Math.exp(-dt / (this.calm ? 700 : 190));
    this.shade(HATCH_SHADES[this.tier], k);
    this.frame();
  }

  private tell(): void {
    const b: HatchBeat = { phase: this.ph, n: this.cracks, tier: this.tier };
    this.req.onBeat?.(b);
  }

  private enter(p: HatchPhase): void {
    if (p === 'reveal') this.nextGlitter = 0;
    this.ph = p; this.tau = 0;
    const e = this.s.egg; const T = TIER_TYPE;
    if (p !== 'launch' && p !== 'exit' && !this.aloft) this.goUp();
    switch (p) {
      case 'launch': this.puff(R.trail, this.spot, H.eggWorldM, 600, T.common); break;
      case 'rock': if (this.cracks === 0) this.landed(); break;
      case 'crack': {
        const n = this.cracks++;
        this.tier = tierAfter(this.cracks, this.req.tier);
        this.struck = 0; this.again = false;
        const s = STRIKES[n]!;
        _q.set(s[0] * EGG.radius, s[1] * 0.5 + 0.5, s[2] * EGG.radius).multiplyScalar(H.eggM).add(this.o);
        if (this.calm) this.puff(R.still, this.o, H.eggM, 1800, T[this.tier]);
        else { this.puff(R.strike, _q, 0, 500, T[this.tier]); this.shake(0.05 + 0.03 * n, 260); }
        break;
      }
      case 'swell':
        if (!this.calm) this.puff(R.gather, this.o, H.eggM, 1100, T[this.tier]);
        break;
      case 'burst': {
        this.cracks = H.strikes; this.tier = this.req.tier; this.burstAt = 0;
        e.reset();
        break;
      }
      default: break;
    }
    if (p === 'burst') {
      this.fit();
      if (this.calm) this.puff(R.still, this.o, H.showM, 1800, T[this.tier]);
      else { this.puff(R.burst, this.o, H.showM, 900, T[this.tier]); this.shake(0.2, 460); }
    }
    if (p === 'reveal') {
      if (this.burstAt < 0) this.burstAt = 0;
      this.burstAt = Math.max(this.burstAt, H.ms.burst);
      if (this.req.shiny && !this.calm) this.puff(R.prism, this.o, H.showM, 1300, null);
    }
    if (p === 'exit') this.left = false;
    this.tell();
  }

  /** The star is down: the wave over the floor, once. */
  private landed(): void {
    this.puff(this.calm ? R.still : R.land, this.o, H.eggM, 700, TIER_TYPE.common);
    if (!this.calm) this.shake(0.13, 380);
  }

  private shake(amp: number, ms: number): void { if (this.d.effects().shake) this.d.rig.shake(amp, ms); }

  private puff(r: SequenceVfxRecipe, at: Vector3, height: number, ms: number, t: TypeName | null): void {
    this.anchorFeet.copy(at); this.anchor.height = height;
    this.d.vfx.spawnRecipe(r, null, this.anchor, this.anchorFeet, ms, t);
  }

  /** The cut from the ground to the stage. */
  private goUp(): void {
    this.aloft = true;
    this.scene(true);
    this.d.vfx.clear();
    if (this.cleared) { this.cleared = false; this.d.clearSite(false, this.spot.x, this.spot.z, this.cut[0], this.cut[1]); }
    const s = this.s; const { o } = this;
    s.sky.mesh.position.copy(o); s.floor.mesh.position.copy(o); s.pillar.mesh.position.copy(o);
    const [key, rim] = this.d.lights; const [kt, rt] = this.d.lightTargets;
    if (key !== undefined && kt !== undefined) { key.angle = 0.75; key.penumbra = 0.8; key.distance = 14; key.decay = 1.2; kt.position.set(o.x, o.y + 0.7, o.z); }
    if (rim !== undefined && rt !== undefined) { rim.angle = 0.8; rim.penumbra = 0.8; rim.distance = 14; rim.decay = 1.2; rt.position.set(o.x, o.y + 0.9, o.z); }
  }

  /** What hatched, at the size of the stage. */
  private fit(): void {
    const c = this.creature;
    if (this.size === 0 || c.hasBody) {
      c.setSizeMul(1);
      const e = c.extent(this.ext);
      this.size = Math.min(H.showM / Math.max(0.05, e.h), H.showWideM / Math.max(0.05, e.w, e.l));
    }
    c.setSizeMul(this.size);
  }

  /** The stage's colour goes `k` of the way to `to`. */
  private shade(to: Shades, k: number): void {
    this.accent.lerp(_a.set(...to.accent), k); this.hot.lerp(_a.set(...to.hot), k); this.deep.lerp(_a.set(...to.deep), k);
    // a shiny: from the burst's last breath on the stage goes round all its colours, slowly
    if (this.req.shiny && this.burstAt >= H.ms.burst * 0.8) {
      const h = this.clock / 6500; const ch = (o: number): number => 0.12 + 1.9 * Math.max(0, 0.5 + 0.62 * Math.cos((h - o) * Math.PI * 2)) ** 2;
      this.accent.set(ch(0), ch(1 / 3), ch(2 / 3)); this.hot.set(2.9, 2.8, 3.0);
      this.deep.copy(this.accent).multiplyScalar(0.022);
    }
    const s = this.s;
    for (const p of [s.egg, s.sky, s.floor, s.shafts, s.tail, s.pillar]) { p.accent.value.copy(this.accent); p.hot.value.copy(this.hot); }
    s.sky.deep.value.copy(this.deep); s.floor.deep.value.copy(this.deep);
    const two = this.req.bandborn ? smooth((this.cracks - 1.2) / 1.5) : 0;
    s.sky.accent2.value.set(...CRIMSON); s.shafts.accent2.value.set(...CRIMSON); s.sky.split.value = two; s.shafts.split.value = two;
  }

  // ---- the picture -----------------------------------------------------------------------------------------------

  private frame(): void {
    if (this.ended) return;
    const s = this.s; const t = this.clock / 1000;
    for (const p of [s.egg, s.sky, s.floor, s.shafts, s.tail, s.pillar]) p.time.value = t;
    s.pillar.porcelain.value = 1;
    if (this.aloft) this.sky(t); else this.world();
  }

  /** On the ground: it hops down, burns and goes. */
  private world(): void {
    const { s, tau } = this; const e = s.egg; const m = e.mesh; const size = H.eggWorldM; const up = this.ph === 'launch';
    const k = up ? tau / H.ms.launch : 0;
    const here = this.ready() && (up || tau > 60);
    s.root.visible = here;
    const c = this.d.rig.cine;
    // the lens: in on the egg, then after it
    this.d.rig.dioramaForward(_fwd);
    const go = up ? easeIn(seg(k, 0.42, 1)) : 0;
    _a.set(this.spot.x, this.spot.y + size * 0.62, this.spot.z);
    c.look.copy(_a).setY(_a.y + 0.2 + go * 9);
    c.pos.set(this.spot.x - _fwd.x * 3.3, this.spot.y + 0.95 - (up ? 0.4 * smooth(k * 1.6) : 0), this.spot.z - _fwd.z * 3.3);
    c.focus.copy(_a); c.fov = 38; c.roll = 0; c.free = false;
    c.k = up ? 1 : smooth(this.clock / 760);
    if (!here) {
      // the stage is still being made ready: the lens goes in already, and light gathers where the egg will be
      if (this.clock > 300 && this.clock > this.nextGlitter) { this.nextGlitter = this.clock + 1500; this.puff(R.still, this.spot, H.eggWorldM, 1800, TIER_TYPE.common); }
      this.grade(1, 0.1); return;
    }
    m.visible = true;
    const pop = up ? 1 : easeOutBack(seg(tau, 60, 380));
    const hop = up ? 0 : Math.max(0, Math.sin(seg(tau, 420, 640) * Math.PI)) * 0.16 + Math.max(0, Math.sin(seg(tau, 690, 850) * Math.PI)) * 0.08;
    const crouch = up ? env(k, 0, 0.3, 0.38, 0.46) * 0.22 : 0;
    m.scale.set(size * pop * (1 + crouch * 0.5), size * pop * (1 - crouch) * (1 + go * 1.4), size * pop * (1 + crouch * 0.5));
    m.position.set(this.spot.x, this.spot.y + hop + go * 16, this.spot.z);
    m.rotation.set(0, 0.35, Math.sin(tau / 62) * (up ? 0.03 : 0.07 * env(tau, 380, 460, 800, 980)));
    e.blaze.value = up ? smooth(seg(k, 0.05, 0.5)) : 0;
    e.tremble.value = up ? 1 : 0; e.light.value = up ? k : 0;
    // its tail, and the light it leaves in
    const tail = s.tail; tail.mesh.visible = go > 0.002;
    tail.head.value.set(m.position.x, m.position.y + size * 0.6, m.position.z); tail.end.value.set(this.spot.x, this.spot.y - 0.1 + go * 4, this.spot.z);
    tail.width.value = 0.4; tail.level.value = Math.min(1, go * 8);
    s.flare.position.set(m.position.x, m.position.y + size * 0.5, m.position.z); s.flare.quaternion.copy(this.d.rig.camera.quaternion);
    s.flare.scale.setScalar(0.4 + 2.4 * smooth(k) + 8 * go); setCol(s.flare, this.accent, 1); alphaOf(s.flare, up ? smooth(k * 2) * 0.9 : 0);
    this.ring(0, this.spot, up ? seg(k, 0.42, 0.95) : 0, 0.3, 2.6);
    const flash = this.calm ? 0 : easeIn(seg(k, 0.72, 1));
    const dip = this.calm ? seg(tau, H.ms.place - 240, H.ms.place) : 0;
    this.grade((1 - 0.35 * smooth(up ? 1 : tau / 700)) * (1 + flash * 2.6) * (1 - dip), 0.32);
  }

  /** On the stage. */
  private sky(t: number): void {
    const { s, tau, o, ph, calm } = this; const e = s.egg; const m = e.mesh; const total = H.ms[ph];
    const k = Number.isFinite(total) ? clamp01(tau / total) : 0;
    if (ph === 'exit' && tau >= total * H.dipAt) { this.back(clamp01((tau / total - H.dipAt) / (1 - H.dipAt))); return; }
    s.root.visible = true; s.sky.mesh.visible = true; s.floor.mesh.visible = true;
    const falling = ph === 'fall'; const out = this.burstAt >= 0; const since = out ? this.burstAt / 1000 : 0;
    const hit = this.struck >= 0 && !out ? this.struck : 1e6;
    const blow = Math.exp(-hit / 170);

    // ---- the egg
    const first = ph === 'rock' && this.cracks === 0;
    const down = falling ? easeIn(k) : 1;
    m.visible = !out || since < EGG.flyS;
    const breath = ph === 'swell' ? seg(k, 0.78, 1) : 0;
    const lift = ph === 'swell' ? smooth(k * 1.25) * 0.38 : out ? 0.38 : 0;
    if (falling) _b.set(lerp(-11, 0, down), lerp(17, 0, down), lerp(-20, 0, down)); else _b.set(0, lift, 0);
    if (calm && falling) _b.set(0, lerp(1.4, 0, smooth(k)), 0);
    m.position.copy(o).add(_b);
    // it lands on the first beat of `rock` (the client's thump, the wave over the floor)
    const landed = falling ? 0 : first ? seg(tau, 0, 260) : 1;
    const thud = first && !calm ? Math.sin(landed * Math.PI) * 0.24 : 0;
    const kick = calm ? 0 : blow * Math.sin(hit / 34) * 0.1;
    const size = H.eggM * (1 - 0.1 * smooth(breath)) * (falling && !calm ? lerp(0.6, 1, down) : 1);
    m.scale.set(size * (1 + thud * 0.6 + kick * 0.5), size * (1 - thud - kick), size * (1 + thud * 0.6 + kick * 0.5));
    // it rocks in pairs, like a heart, and further each time
    const beat = ph === 'rock' ? (Math.max(0, tau - (first ? 300 : 60)) % 700) / 700 : 1;
    const rockAmp = ph === 'rock' ? (0.05 + 0.035 * this.cracks) * env(beat, 0, 0.06, 0.3, 0.62) : 0;
    const spinning = ph === 'swell' ? easeIn(clamp01(k * 1.05)) * (calm ? 0.5 : 5.2) : 0;
    m.rotation.set(rockAmp * 0.4 * Math.cos(beat * 21), spinning, calm ? rockAmp * 0.4 * Math.sin(beat * 12) : rockAmp * Math.sin(beat * 25));
    for (let i = 0; i < H.strikes; i++) {
      const done = i < this.cracks; const latest = i === this.cracks - 1 && !out;
      const run = !done ? 0 : latest ? easeOut(clamp01(hit / 520)) : 1;
      e.reach[i]!.value = run * (0.62 + 0.3 * i) + (ph === 'swell' ? smooth(k) * 2.6 : 0) * (done ? 1 : 0) + (out ? 4 : 0);
      const flown = !done ? 0 : latest ? hit / 1000 : 9;
      e.jump[i]!.value = flown;
    }
    e.burst.value = out ? Math.max(1e-3, since) : 0;
    e.loose.value = this.cracks / 3 * 0.55 + (ph === 'swell' ? smooth(k) * 1.1 - breath * 0.8 : 0);
    e.tremble.value = ph === 'swell' ? 0.3 + k : ph === 'rock' ? this.cracks * 0.12 : blow;
    e.light.value = Math.min(1.4, this.cracks * 0.3 + blow * 0.5 + (ph === 'swell' ? smooth(k) * 0.5 : 0));
    e.blaze.value = calm ? 0 : falling ? 1 : 1 - smooth(landed);

    // ---- the light in it
    const inner = out ? 0 : this.cracks * 0.1 + blow * 0.14 + (ph === 'swell' ? smooth(k) * 0.35 : 0);
    s.heart.position.set(m.position.x, m.position.y + size * 0.5, m.position.z); s.heart.scale.set(size * 0.3, size * 0.4, size * 0.3);
    setCol(s.heart, _a.copy(this.accent).multiplyScalar(0.62).addScaledVector(this.hot, 0.3), 1); alphaOf(s.heart, inner);
    const mid = _q.set(m.position.x, m.position.y + size * 0.5, m.position.z);
    const sh = s.shafts;
    const shine = out ? 0.8 * Math.exp(-since * 2.6) : ph === 'swell' ? 0.36 + 0.64 * smooth(k * 1.15) - breath * 0.55 : this.cracks === 0 ? 0 : (this.cracks / 3) * 0.2 + blow * 0.12;
    sh.mesh.visible = shine > 0.01; sh.centre.value.copy(mid); sh.level.value = clamp01(shine); sh.spin.value = t * 0.35 + spinning * 0.5;
    sh.length.value = out ? 5 : 1 + 0.6 * this.cracks + (ph === 'swell' ? 1.6 * smooth(k) : 0); sh.from.value = size * 0.34; sh.width.value = out ? 0.42 : 0.2 + (ph === 'swell' ? 0.12 * k : 0);

    // ---- the star it came as
    s.tail.mesh.visible = falling && !calm;
    if (s.tail.mesh.visible) {
      const back = easeIn(k * 0.72);
      s.tail.head.value.copy(m.position).setY(m.position.y + size * 0.5);
      s.tail.end.value.set(o.x + lerp(-11, 0, back) - 1.2, o.y + lerp(17, 0, back) + 2.2, o.z + lerp(-20, 0, back) - 2.2);
      s.tail.width.value = 0.85; s.tail.level.value = 1;
    }
    const cam = this.d.rig.camera.quaternion;
    s.star.position.copy(mid); s.star.quaternion.copy(cam); s.star.scale.setScalar(3.2 - landed * 1.2); setCol(s.star, this.accent, 1); alphaOf(s.star, calm ? 0 : falling ? 1 : first ? (1 - landed) ** 2 : 0);

    // ---- flares, hoops, rings, the pillar
    const flash = calm ? 0 : out ? Math.exp(-since * 5.2) : 0;
    s.flare.quaternion.copy(cam);
    if (hit < 600 && this.cracks > 0) {
      const st = STRIKES[this.cracks - 1]!;
      s.flare.position.set(st[0] * EGG.radius, st[1] * 0.5 + 0.5, st[2] * EGG.radius).multiplyScalar(size * 1.06).add(m.position);
      s.flare.scale.setScalar(0.5 + 1.5 * easeOut(hit / 600)); setCol(s.flare, this.accent, 0.9); alphaOf(s.flare, calm ? 0.2 * (1 - hit / 600) : 0.75 * (1 - hit / 600) ** 2);
    } else {
      s.flare.position.copy(mid).setY(o.y + 0.85); s.flare.scale.setScalar(1.2 + 6 * (1 - flash)); setCol(s.flare, this.hot, 0.7); alphaOf(s.flare, flash * 0.85);
    }
    s.hoops.forEach((h, i) => {
      const lit = i < this.cracks; const newest = i === this.cracks - 1 ? blow : 0;
      const gone = out ? easeOut(clamp01(since / 0.7)) : 0; const come = falling ? 0 : landed;
      const r = (0.92 + 0.15 * i) * (1 + newest * 0.12 - 0.22 * smooth(breath)) + gone * (1.7 + 0.7 * i);
      h.position.copy(mid); if (out) h.position.y = o.y + 0.85;
      const w = t * (0.5 + 0.22 * i) * (i % 2 === 0 ? 1 : -1) + spinning * (0.5 + 0.2 * i);
      h.rotation.set(Math.PI / 2 + (0.5 - gone * 0.5) * Math.sin(w + i * 2.1), (0.5 - gone * 0.5) * Math.cos(w * 0.8 + i * 1.3), w);
      h.scale.setScalar(Math.max(1e-3, r * easeOut(come)));
      setCol(h, lit ? _a.copy(this.accent).multiplyScalar(0.8).addScaledVector(this.hot, 0.25) : this.accent, lit ? 1 : 0.5); alphaOf(h, (lit ? 0.7 + newest * 0.3 : 0.22) * come * (1 - gone));
    });
    this.ring(0, o, first && !calm ? seg(tau, 0, 640) : out ? clamp01(since / 0.75) : 0, 0.5, out ? 4.2 : 3.6);
    this.ring(1, o, out ? clamp01((since - 0.09) / 0.95) : this.cracks > 0 ? clamp01(hit / 560) : 0, 0.5, out ? 3.4 : 2.4);
    this.ring(2, o, out ? clamp01((since - 0.2) / 1.2) : 0, 0.5, 2.7);
    const pl = s.pillar; const beam = out ? (calm ? 0.2 : 0.55) * Math.exp(-since * 1.9) * smooth(since / 0.08) : ph === 'swell' ? 0.22 * smooth(k) * (1 - breath) : 0;
    pl.mesh.visible = beam > 0.004; pl.level.value = beam; pl.mesh.scale.set(out ? 1.05 + 0.5 * (1 - Math.exp(-since * 3)) : 0.75, 13, out ? 1.05 + 0.5 * (1 - Math.exp(-since * 3)) : 0.75);

    // ---- the floor and the sky
    const fl = s.floor;
    fl.charge.value = lerp(fl.charge.value, out ? 3.4 : this.cracks === 0 ? 0 : this.cracks + 0.2, 0.12);
    const wave = out ? since : hit < 1500 ? hit / 1000 : first ? tau / 1000 : 9;
    fl.wave.value = 0.3 + (out ? 6.5 : 4) * (1 - Math.exp(-wave * 1.7)); fl.waveLevel.value = (calm ? 0.35 : 1) * Math.exp(-wave * 2.4) * (wave > 0 && wave < 5 ? 1 : 0);
    fl.pool.value = out ? 0.55 + 0.5 * Math.exp(-since * 2) : falling ? 0.2 * down : first ? 0.32 + 0.5 * (1 - landed) : 0.32 + this.cracks * 0.12 + blow * 0.35 + (ph === 'swell' ? 0.4 * k : 0);
    fl.shade.value = falling ? down * 0.8 : 1 - lift * 1.4;
    const sk = s.sky;
    const risen = ph === 'burst' ? 0.9 * Math.exp(-since * 2.4) + 0.12 : 1;
    sk.rays.value = lerp(sk.rays.value, out ? risen : ph === 'swell' ? 0.45 * (1 - breath) : 0.1 + this.cracks * 0.1, ph === 'reveal' ? 0.09 : 0.16);
    sk.rush.value = calm ? 0 : falling ? 1 : first ? 1 - landed : ph === 'swell' ? smooth(k) * 0.7 * (1 - breath) : out ? 0.9 * Math.exp(-since * 2.1) : blow * 0.6;
    const prism = this.req.shiny && out ? smooth((this.burstAt - H.ms.burst * 0.7) / 700) : 0;
    sk.prism.value = prism; sh.prism.value = prism;
    const hush = ph === 'burst' ? smooth(seg(since, 0.3, 0.8)) : ph === 'reveal' ? 1 - smooth(tau / 420) : 0;
    sk.level.value = (1 - 0.55 * smooth(breath)) * (1 - 0.55 * hush); fl.level.value = 1 - 0.45 * hush;

    this.stand(since, out);
    this.lens(k, since, out);
    s.sky.axis.value.copy(this.d.rig.cine.look).setY(out ? o.y + 0.8 : mid.y).sub(this.d.rig.cine.pos).normalize();
    // ---- the grade: the breath before it is dark, the burst is not
    const open = falling && calm ? smooth(k * 2) : falling ? 1 + 1.6 * (1 - smooth(seg(k, 0, 0.25))) : 1;
    const dark = 1 - 0.45 * smooth(breath);
    const dip = ph === 'exit' ? 1 - smooth(tau / (total * H.dipAt)) : 1;
    this.grade(open * dark * dip * (1 + flash * 0.7 + (calm ? 0 : blow * 0.12)), 0.34);
  }

  /** What was inside: white in the light, then itself. */
  private stand(since: number, out: boolean): void {
    const c = this.creature; const { o, ph, tau } = this;
    c.setShown(out);
    const [key, rim] = this.d.lights;
    if (key !== undefined) { key.color.setRGB(1, 0.95, 0.88); key.intensity = out ? H.keyLight : 0; key.position.set(o.x - 2.2, o.y + 3.1, o.z + 3.6); }
    if (rim !== undefined) { const p = Math.max(this.accent.x, this.accent.y, this.accent.z, 0.01); rim.color.setRGB(this.accent.x / p, this.accent.y / p, this.accent.z / p); rim.intensity = out ? H.rimLight : 0; rim.position.set(o.x + 2, o.y + 2.6, o.z - 3.4); }
    if (!out) return;
    if (c.hasBody && this.size !== 0 && c.extent(this.ext).h > 0 && this.ext.card !== this.wasCard) { this.wasCard = this.ext.card; this.fit(); }
    const drop = this.calm ? 0 : 0.38 * (1 - easeOut(seg(since, 0.25, 0.75)));
    c.setPosition(o.x, o.y + drop, o.z);
    const colours = ph === 'burst' ? 0 : ph === 'reveal' ? easeOut(seg(tau, this.calm ? 0 : 120, this.calm ? 1400 : 900)) : 1;
    c.setGlow(1 - colours);
    // it turns to the lens as it goes round, so its face is never away for long
    if (ph === 'reveal' && !this.celebrated && tau > 700) { this.celebrated = true; c.setPose('celebrate', 760); }
    if ((ph === 'reveal' && tau > 500) || ph === 'hold') {
      if (this.clock > this.nextGlitter) { this.nextGlitter = this.clock + 2300; this.puff(this.calm ? R.still : R.glitter, o, H.showM, 2600, TIER_TYPE[this.tier]); if (this.req.shiny && !this.calm) this.puff(R.prism, o, H.showM, 1300, null); }
    }
  }
  private wasCard = true;
  private nextGlitter = 0;

  /** The lens: every shot of the stage, written for a wide picture and stepped back on a tall one. */
  private lens(k: number, since: number, out: boolean): void {
    const c = this.d.rig.cine; const { o, ph, tau, calm } = this;
    const asp = this.d.rig.camera.aspect > 0 ? this.d.rig.camera.aspect : 16 / 9;
    const back = Math.max(1, 0.92 / asp);
    c.free = true; c.k = 1; c.roll = 0; c.focus.copy(this.spot);
    let a = 0; let r = 4; let y = 0.8; let ly = 0.6; let fov = 36; let roll = 0;
    if (ph === 'fall') {
      const e = calm ? 1 : easeOut(k);
      a = lerp(-0.34, FALL_END.a, e); r = lerp(5.6, FALL_END.r, e); y = lerp(0.35, FALL_END.y, e); fov = lerp(50, FALL_END.fov, e); ly = 0.62;
    } else if (ph === 'rock' || ph === 'crack') {
      // three sides: the front, low on the left, close from above on the right; the strike goes in
      const n = ph === 'crack' ? this.cracks - 1 : this.cracks;
      const shot = SHOTS[Math.min(n, SHOTS.length - 1)]!;
      const u = calm ? 0 : ph === 'rock' ? smooth(tau / H.ms.rock) * 0.6 : 0.6 + 0.4 * easeOut(k);
      a = shot.a + u * shot.pan; r = lerp(shot.r, shot.r * 0.84, u); y = shot.y; ly = shot.ly; fov = shot.fov;
      if (ph === 'rock' && n === 0 && !calm) { const g = smooth(tau / 620); a = lerp(FALL_END.a, a, g); r = lerp(FALL_END.r, r, g); y = lerp(FALL_END.y, y, g); fov = lerp(FALL_END.fov, fov, g); }
      if (ph === 'crack' && !calm) { const punch = Math.exp(-tau / 130); fov -= 4.5 * punch; roll = 0.045 * Math.exp(-tau / 190) * (n % 2 === 0 ? 1 : -1); }
    } else if (ph === 'swell') {
      const e = calm ? 1 : smooth(k);
      a = lerp(-0.5, 0.05, e); r = lerp(2.9, 4.1, e); y = lerp(0.35, 0.62, e); ly = lerp(0.66, 0.96, e); fov = lerp(40, 36, e);
      r -= calm ? 0 : 0.5 * easeIn(seg(k, 0.78, 1));
    } else if (out) {
      const throwBack = calm ? 1 : 1 - Math.exp(-since * 5);
      r = lerp(3.4, 5.1, throwBack); y = 0.5; ly = 0.72; fov = calm ? 38 : 38 + 9 * Math.exp(-since * 4);
      a = 0;
      if (ph === 'burst' && !calm) { a = -0.5 * smooth(k); y = lerp(0.5, 0.28, smooth(k)); }
      if (ph === 'reveal') {
        // once round it: from the shoulder it was left at, all the way, to its face
        const u = calm ? 1 : easeInOut(clamp01(tau / (H.ms.reveal * 0.94)));
        a = calm ? 0 : lerp(-0.5, Math.PI * 2, u); y = lerp(0.28, 0.95, u) + Math.sin(u * Math.PI) * 0.45; r = 5.1 - Math.sin(u * Math.PI) * 0.7 - 0.2 * u; ly = lerp(0.72, 0.42, u);
      }
      if (ph === 'hold' || ph === 'exit') {
        const w = ph === 'exit' ? this.held : (this.held = tau / 1000);
        a = calm ? 0 : Math.sin(w * 0.42) * 0.34 * smooth(w / 2); y = 0.95; r = 4.9; ly = 0.42;
      }
    }
    r *= back;
    // a phone on its side: the prompt takes more of a low picture, so the egg stands higher in it
    if (asp > 1.95 && (ph === 'rock' || ph === 'crack')) { r *= 1.14; ly -= 0.1; }
    c.pos.set(o.x + Math.sin(a) * r, o.y + y, o.z + Math.cos(a) * r);
    c.look.set(o.x, o.y + ly, o.z);
    if (ph === 'fall' && !calm) {
      // it looks for the star first, and comes down with it
      const e = smooth(seg(k, 0.3, 1));
      _a.set(lerp(-6, 0, e), lerp(9.5, ly, e), lerp(-9, 0, e)); c.look.copy(o).add(_a);
    }
    c.fov = fov; c.roll = roll;
  }
  private held = 0;

  /** A ring running out over the floor from `at`: `k` 0..1 of its way. */
  private ring(i: number, at: Vector3, k: number, from: number, to: number): void {
    const m = this.s.rings[i]!; const e = easeOut(k);
    m.position.set(at.x, at.y + 0.06 + i * 0.05, at.z); m.rotation.set(Math.PI / 2, 0, 0);
    const r = lerp(from, to, e); m.scale.set(r, r, r * 0.35 + 0.1);
    setCol(m, this.accent, 1.1); alphaOf(m, k <= 0 || k >= 1 ? 0 : (1 - k) ** 1.6 * (this.calm ? 0.25 : 0.75));
  }

  /** Down again: the world comes up out of the black. */
  private back(k: number): void {
    if (!this.left) { this.left = true; this.release(); }
    this.grade(smooth(k), 0);
  }

  private grade(exposure: number, vignette: number): void {
    const p = this.d.post;
    if (p === null) return;
    p.exposure.value = this.exposure * exposure; p.vignette.value = Math.max(this.vignette, vignette);
  }

  /** The stage, the lights and the lens go back; exposure and vignette stay with `grade` until the end. */
  private release(): void {
    const { d, s } = this;
    s.root.visible = false; s.show(false);
    this.creature.setShown(false);
    d.vfx.clear();
    const c = d.rig.cine; c.k = 0; c.roll = 0; c.free = false;
    if (this.cleared) { this.cleared = false; d.clearSite(false, this.spot.x, this.spot.z, this.cut[0], this.cut[1]); }
    d.lights.forEach((L, i) => {
      const v = this.saved[i]!;
      L.position.copy(v.position); d.lightTargets[i]!.position.copy(v.target); L.color.copy(v.color);
      L.intensity = v.intensity; L.angle = v.angle; L.penumbra = v.penumbra; L.distance = v.distance; L.decay = v.decay;
    });
    if (this.aloft) this.scene(false);
  }

  private finish(how: 'done' | 'cancelled'): void {
    if (this.ended) return;
    if (!this.left) this.release();
    this.ended = true; this.ph = 'done';
    this.creature.dispose();
    const p = this.d.post;
    if (p !== null) { p.exposure.value = this.exposure; p.vignette.value = this.vignette; }
    if (how === 'done') this.tell();
    this.resolve(how);
  }
}

const easeInOut = (x: number): number => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
/** Where the lens is when the star lands. */
const FALL_END = { a: 0.1, r: 3.9, y: 0.72, fov: 38 } as const;
/** The three shots of the strikes: bearing, how far it pans, distance, height, where it looks, lens. */
const SHOTS = [
  { a: 0.24, pan: -0.12, r: 3.3, y: 0.78, ly: 0.62, fov: 34 },
  { a: -0.86, pan: 0.16, r: 2.9, y: 0.34, ly: 0.68, fov: 35 },
  { a: 0.52, pan: -0.16, r: 2.5, y: 1.42, ly: 0.7, fov: 34 },
] as const;

/** Builds the set when an egg is on its way and runs one hatch at a time. */
export class HatchStage {
  private set: HatchSet | null = null;
  private building: Promise<void> | null = null;
  private compiled = false;
  private run: HatchSequence | null = null;
  private disposed = false;

  constructor(private readonly d: HatchDeps & { readonly kit: SigKit; readonly compile?: ((o: Object3D) => Promise<void>) | undefined; readonly scene?: ((on: boolean) => void) | undefined }) {}

  /** The running hatch, or null. */
  get current(): HatchSequence | null { return this.run !== null && !this.run.isFinished ? this.run : null; }

  prepare(): Promise<void> {
    if (this.disposed) return Promise.resolve();
    if (this.building !== null) return this.building;
    const set = new HatchSet(this.d.kit);
    this.set = set;
    this.d.parent.add(set.root);
    this.building = (this.d.compile?.(set.root) ?? Promise.resolve()).catch(() => undefined).then(() => { this.compiled = true; });
    return this.building;
  }

  play(r: HatchRequest): HatchHandle {
    this.cancel();
    void this.prepare();
    const run = new HatchSequence(this.d, this.set!, r, () => this.compiled, (on) => this.d.scene?.(on));
    this.run = run;
    return run;
  }

  update(dtRealMs: number): void {
    if (this.run === null) return;
    this.run.update(dtRealMs);
    if (this.run.isFinished) this.run = null;
  }

  cancel(): void { const r = this.run; this.run = null; r?.cancel(); }

  dispose(): void { this.cancel(); this.disposed = true; this.set?.dispose(); this.set = null; }
}
