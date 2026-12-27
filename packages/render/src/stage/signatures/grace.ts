/**
 * Sparking Grace (voltaura) in 3D: clock 2800 ms, impact 1760 (the client's sigfx/grace.module.css).
 * 1100–1450 a ribbon of pink and gold lightning pirouettes up round the attacker, from its feet to over its head,
 * leaving sparkle stars where it passed · 1450–1570 it unwinds from the feet · 1520 two braided ribbons dance along the
 * line, head first, reaching the target at 1760 (the tail follows by 1870) · 1760 a flower of lightning opens there,
 * eight outer petals and then eight inner ones, with a glint, a ring and a burst · 1850 fairy sparkles drift down ·
 * gone by 2670.
 * The ribbons are drawn whole at construction and shown a stretch at a time (the geometry's draw range).
 */
import { BufferGeometry, Float32BufferAttribute, Group, Quaternion, Vector3 } from 'three/webgpu';
import type { Mesh } from 'three/webgpu';
import { PH, alphaOf, clamp01, easeIn, easeOut, env, lerp, recipe, seg } from '../signatureKit.js';
import type { SigCtx, SigEffect, SigKit } from '../signatureKit.js';
import { grow, growFlat } from './parts.js';

const GOLD = '#ffd23a';
const PINK = '#ff8ad8';
const PALE = '#fff3b0';
const TURNS = 2.5;
const HELIX_N = 150;
const BRAID_N = 120;
/** the braid's jagged core has fewer pieces: longer kinks, so the gold shows between them */
const CORE_N = 44;
const BRAID_TURNS = 2;
const PETALS = 8;
/** how much of the braid shows at once, and how long its head takes along the line (ms) */
const BRAID_LEN = 0.45;
const BRAID_MS = 240;
const POPS: readonly number[] = [0.12, 0.27, 0.42, 0.58, 0.73, 0.9];
const STEPS: readonly number[] = [0.2, 0.36, 0.52, 0.68, 0.84];
/** Fairy sparkles: across and above the target (its sizes), sway, size, start (ms after 1850), colour. */
const FAIRY: readonly { readonly x: number; readonly y: number; readonly sway: number; readonly r: number; readonly d: number; readonly c: string }[] = [
  { x: -0.57, y: 0.77, sway: 0.1, r: 0.3, d: 0, c: '#ffffff' }, { x: -0.27, y: 0.97, sway: -0.08, r: 0.22, d: 90, c: PINK },
  { x: 0.1, y: 0.87, sway: 0.09, r: 0.34, d: 40, c: PALE }, { x: 0.47, y: 1, sway: -0.1, r: 0.24, d: 150, c: '#ffffff' },
  { x: 0.7, y: 0.67, sway: 0.07, r: 0.28, d: 70, c: PINK }, { x: -0.73, y: 0.4, sway: -0.06, r: 0.22, d: 200, c: PALE },
  { x: 0.6, y: 0.33, sway: 0.08, r: 0.2, d: 240, c: '#ffffff' }, { x: -0.4, y: 0.57, sway: 0.07, r: 0.26, d: 120, c: '#ffffff' },
  { x: 0.3, y: 0.63, sway: -0.07, r: 0.22, d: 260, c: PINK }, { x: -0.03, y: 1.1, sway: 0.05, r: 0.3, d: 180, c: PALE },
];

const TWIRL = recipe('sig_grace_twirl', [
  PH({ anchor: 'from', motion: 'orbit', count: 50, color: GOLD, color2: PINK, shape: 'star', swirl: 6, radius: 0.8, speed: 1.6, drag: 0.001, lifeMs: 420, spreadMs: 300, height: 0.3, size: 0.12, sizeEnd: 0.2, intensity: 2.2 }),
], 0.3);
const BLOOM = recipe('sig_grace_bloom', [
  PH({ motion: 'burst', count: 120, color: GOLD, color2: '#ffffff', shape: 'streak', speed: 6, lifeMs: 340, size: 0.12, intensity: 2.6 }),
  PH({ motion: 'burst', count: 70, color: PINK, color2: PALE, shape: 'star', speed: 3.4, gravity: 1.5, lifeMs: 640, size: 0.15, intensity: 2.4 }),
], 1);
const DUST = recipe('sig_grace_dust', [
  PH({ motion: 'fall', count: 46, color: PINK, color2: PALE, shape: 'star', speed: 0.8, gravity: 0.6, drag: 0.4, radius: 1.1, lifeMs: 560, spreadMs: 160, size: 0.1, intensity: 2.2 }),
], 0.2);

// ---- the strands ----------------------------------------------------------------------------------------------------------

type V3 = readonly [number, number, number];
/** A strand's centre at `u` (0..1) and the two axes its cross-section lies in. */
type Course = (u: number) => { readonly p: V3; readonly side: V3; readonly up: V3 };

/** Once up round the attacker: radius 1 at the feet, narrowing; height 0..1. */
const HELIX: Course = (u) => {
  const a = u * TURNS * Math.PI * 2; const r = 1 - 0.2 * u;
  const c = Math.cos(a); const s = Math.sin(a);
  return { p: [c * r, u, s * r], side: [c, 0, s], up: [0, 1, 0] };
};
/** Along +z from 0 to 1, `BRAID_TURNS` turns round the line at `amp`, starting and ending on it. */
const braid = (amp: number, phase: number): Course => (u) => {
  const a = u * Math.PI * 2 * BRAID_TURNS + phase; const r = amp * Math.sin(Math.PI * u);
  const c = Math.cos(a); const s = Math.sin(a);
  return { p: [c * r, s * r, u], side: [c, s, 0], up: [-s, c, 0] };
};

function geometry(pos: number[], nor: number[], idx: number[]): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  // unused, but the same attributes as the kit's geometries: the same pipeline, nothing to compile in a battle
  g.setAttribute('uv', new Float32BufferAttribute(new Array<number>((pos.length / 3) * 2).fill(0), 2));
  g.setIndex(idx);
  return g;
}

/**
 * A strand of `n` pieces along `at`: a five-sided thread, `rs` thick along the course's side and `ru` along its up, or
 * with `rs` 0 a flat band `ru` to either side. Each second ring is moved `jag` up and the others down: lightning.
 */
function strand(at: Course, n: number, rs: number, ru: number, jag = 0): BufferGeometry {
  const pos: number[] = []; const nor: number[] = []; const idx: number[] = [];
  const flat = rs === 0;
  const ring = flat ? 2 : 5;
  for (let i = 0; i <= n; i++) {
    const { p, side, up } = at(i / n);
    const j = i === 0 || i === n ? 0 : i % 2 === 0 ? jag : -jag;
    for (let k = 0; k < ring; k++) {
      const a = flat ? (k === 0 ? 0 : Math.PI) : (k / ring) * Math.PI * 2;
      const ku = Math.cos(a); const ks = flat ? 0 : Math.sin(a);
      for (let x = 0; x < 3; x++) {
        pos.push(p[x]! + side[x]! * ks * rs + up[x]! * (ku * ru + j));
        nor.push(flat ? side[x]! : side[x]! * ks + up[x]! * ku);
      }
    }
    if (i === n) break;
    const o = i * ring;
    for (let k = 0; k < (flat ? 1 : ring); k++) {
      const l = (k + 1) % ring;
      idx.push(o + k, o + l, o + ring + k, o + l, o + ring + l, o + ring + k);
    }
  }
  return geometry(pos, nor, idx);
}

/** Shows the stretch `u0`..`u1` of a strand of `n` pieces. */
function show(m: Mesh, n: number, u0: number, u1: number, alpha: number): void {
  const a = Math.floor(clamp01(u0) * n); const b = Math.ceil(clamp01(u1) * n);
  if (b <= a) { alphaOf(m, 0); return; }
  const per = m.geometry.index!.count / n;
  m.geometry.setDrawRange(a * per, (b - a) * per);
  alphaOf(m, alpha);
}

// ---- the flower and the stars -----------------------------------------------------------------------------------------------

/** A jagged petal's right edge from the flower's centre out along +y (its length 1). */
const EDGE: readonly (readonly [number, number])[] = [[0, 0.06], [0.11, 0.2], [0.055, 0.34], [0.19, 0.51], [0.1, 0.65], [0.14, 0.77], [0, 1]];
const VEIN: readonly (readonly [number, number])[] = [[0, 0.09], [0.05, 0.25], [-0.045, 0.42], [0.05, 0.59], [-0.03, 0.76], [0, 0.91]];

function petalFill(): BufferGeometry {
  const pos: number[] = []; const nor: number[] = []; const idx: number[] = [];
  EDGE.forEach(([x, y], i) => {
    pos.push(-x, y, 0, x, y, 0); nor.push(0, 0, 1, 0, 0, 1);
    if (i > 0) { const o = i * 2; idx.push(o - 2, o - 1, o, o - 1, o + 1, o); }
  });
  return geometry(pos, nor, idx);
}
/** A line of width `w` through `pts` in XY, one quad a stretch. */
function line(pts: readonly (readonly [number, number])[], w: number): BufferGeometry {
  const pos: number[] = []; const nor: number[] = []; const idx: number[] = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const [x0, y0] = pts[i]!; const [x1, y1] = pts[i + 1]!;
    const l = Math.hypot(x1 - x0, y1 - y0);
    const nx = (-(y1 - y0) / l) * w * 0.5; const ny = ((x1 - x0) / l) * w * 0.5;
    const o = pos.length / 3;
    pos.push(x0 + nx, y0 + ny, 0, x0 - nx, y0 - ny, 0, x1 + nx, y1 + ny, 0, x1 - nx, y1 - ny, 0);
    for (let k = 0; k < 4; k++) nor.push(0, 0, 1);
    idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
  }
  return geometry(pos, nor, idx);
}
/** A four-pointed star in XY, its points at 1. */
function starShape(): BufferGeometry {
  const pos = [0, 0, 0]; const nor = [0, 0, 1]; const idx: number[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2; const r = i % 2 === 0 ? 1 : 0.17;
    pos.push(Math.cos(a) * r, Math.sin(a) * r, 0); nor.push(0, 0, 1);
    idx.push(0, i + 1, ((i + 1) % 8) + 1);
  }
  return geometry(pos, nor, idx);
}

/** A star at `at`, facing the camera, turned by `turn`; `r` its reach (m). */
function star(m: Mesh, at: Vector3, c: SigCtx, r: number, turn: number, alpha: number): void {
  m.position.copy(at);
  m.lookAt(c.camPos);
  m.rotateZ(turn);
  m.scale.setScalar(Math.max(1e-4, r));
  alphaOf(m, alpha);
}

/** A petal's length over its own ms: out past its size, back, held, then out again as it fades. */
const petalLen = (x: number): number =>
  x < 50 ? lerp(0, 1.2, x / 50) : x < 126 ? lerp(1.2, 1, (x - 50) / 76) : x < 378 ? lerp(1, 1.05, (x - 126) / 252) : lerp(1.05, 1.35, seg(x, 378, 592));

interface Petal { readonly g: Group; readonly parts: readonly Mesh[]; readonly t0: number; readonly inner: boolean }
interface Mote { readonly m: Mesh; readonly at: Vector3 }

export class GraceEffect implements SigEffect {
  readonly id = 'grace';
  readonly totalMs = 2800;
  readonly root = new Group();
  private readonly geos: BufferGeometry[] = [];
  private readonly aura: Mesh;
  private readonly helix = new Group();
  private readonly helixParts: readonly Mesh[];
  private readonly pops: Mote[] = [];
  private readonly dance = new Group();
  private readonly ribbons: readonly Mesh[];
  private readonly heads: Mesh[] = [];
  private readonly steps: Mote[] = [];
  private readonly flower = new Group();
  private readonly petals: Petal[] = [];
  private readonly core: Mesh;
  private readonly haze: Mesh;
  private readonly ring: Mesh;
  private readonly ground: Mesh;
  private readonly glints: Mote[] = [];
  private readonly fairy: Mote[] = [];
  private readonly bloomAt = new Vector3();
  private readonly face = new Quaternion();
  private readonly line = new Quaternion();
  private s = 1; private sa = 1; private amp = 0.4;

  constructor(k: SigKit) {
    this.root.name = 'ewa:signature:grace';
    const own = (g: BufferGeometry): BufferGeometry => { this.geos.push(g); return g; };
    this.aura = k.glowMesh(k.ringThin, 'grace:aura', PINK, 1.8, 0);
    // the pirouette: a pink band, a gold thread along it (solid: it keeps its colour before a bright sky), a jagged core
    this.helixParts = [
      k.glowMesh(own(strand(HELIX, HELIX_N, 0, 0.045)), 'grace:helix:band', PINK, 1.5, 0),
      k.solidMesh(own(strand(HELIX, HELIX_N, 0.024, 0.014)), 'grace:helix:gold', GOLD, 1.25, GOLD, 1.6),
      k.glowMesh(own(strand(HELIX, HELIX_N, 0.028, 0.004, 0.022)), 'grace:helix:core', '#ffffff', 1.6, 0),
    ];
    this.helix.add(...this.helixParts);
    // the dance: the gold ribbon the same way, the pink one opposite it
    const a = braid(1, 0); const b = braid(0.8, Math.PI);
    this.ribbons = [
      k.glowMesh(own(strand(a, BRAID_N, 0, 0.3)), 'grace:braid:band:0', PINK, 1.6, 0),
      k.solidMesh(own(strand(a, BRAID_N, 0.13, 0.13)), 'grace:braid:gold', GOLD, 1, GOLD, 1.1),
      k.glowMesh(own(strand(a, CORE_N, 0.03, 0.02, 0.17)), 'grace:braid:core', PALE, 1.2, 0),
      k.glowMesh(own(strand(b, BRAID_N, 0, 0.16)), 'grace:braid:band:1', GOLD, 1.2, 0),
      k.solidMesh(own(strand(b, BRAID_N, 0.11, 0.11, 0.03)), 'grace:braid:pink', PINK, 1.3, PINK, 1.8),
    ];
    this.dance.add(...this.ribbons);
    const starGeo = own(starShape());
    const mote = (name: string, hex: string, gain: number): Mote => {
      const m = k.glowMesh(starGeo, name, hex, gain, 0);
      this.root.add(m);
      return { m, at: new Vector3() };
    };
    POPS.forEach((_, i) => this.pops.push(mote(`grace:pop:${i}`, i % 2 === 1 ? PALE : '#ffffff', 2)));
    STEPS.forEach((_, i) => this.steps.push(mote(`grace:step:${i}`, PALE, 2.2)));
    FAIRY.forEach((f, i) => this.fairy.push(mote(`grace:fairy:${i}`, f.c, 2.2)));
    for (let i = 0; i < 2; i++) {
      this.glints.push(mote(`grace:glint:${i}`, i === 0 ? '#ffffff' : PALE, 2.6));
      this.heads.push(mote(`grace:head:${i}`, i === 0 ? '#ffffff' : PINK, 2.4).m);
    }
    // the flower: each petal a pink sheet with a glowing edge, a solid gold rib on it and a white vein, hinged at the centre
    const fill = own(petalFill());
    const outline = [...EDGE, ...EDGE.slice(0, -1).reverse().map(([x, y]) => [-x, y] as const)];
    const edge = own(line(outline, 0.05));
    const rib = own(line(outline, 0.022));
    const vein = own(line(VEIN, 0.018));
    for (let i = 0; i < PETALS * 2; i++) {
      const inner = i >= PETALS; const j = i % PETALS;
      const g = new Group();
      g.rotation.order = 'ZXY';
      g.rotation.z = ((j + (inner ? 0.5 : 0)) / PETALS) * Math.PI * 2;
      const parts = [
        k.glowMesh(fill, `grace:petal:${i}`, PINK, inner ? 1.4 : 1.2, 0),
        k.glowMesh(edge, `grace:edge:${i}`, GOLD, 2.2, 0),
        k.solidMesh(rib, `grace:rib:${i}`, GOLD, 1.3, GOLD, 1.3),
        ...(inner ? [] : [k.glowMesh(vein, `grace:vein:${i}`, '#ffffff', 2.4, 0)]),
      ];
      g.add(...parts);
      this.petals.push({ g, parts, t0: 1760 + (inner ? 40 + 12 * j : 16 * j), inner });
      this.flower.add(g);
    }
    this.core = k.glowMesh(k.ball, 'grace:core', '#fff8d8', 2.8, 0.2);
    this.haze = k.glowMesh(k.ball, 'grace:haze', PINK, 1.8, 0.9);
    this.ring = k.glowMesh(k.ringThin, 'grace:ring', PINK, 2.4, 0);
    this.ground = k.glowMesh(k.ring, 'grace:ground', GOLD, 2.4, 0);
    this.root.add(this.aura, this.helix, this.dance, this.flower, this.core, this.haze, this.ring, this.ground);
    this.root.visible = false;
  }

  begin(c: SigCtx): void {
    this.s = Math.min(3.2, Math.max(1.4, c.dH));
    this.sa = Math.min(3.5, Math.max(0.9, c.aH));
    const s = this.s;
    this.amp = 0.27 * s;
    // the pirouette stands on the attacker's feet, wide enough to clear it
    this.helix.position.copy(c.aFeet);
    const r = Math.max(0.55 * this.sa, c.aW * 0.62);
    this.helix.scale.set(r, c.aH * 1.02 + 0.05, r);
    this.aura.position.copy(c.aFeet).setY(c.aFeet.y + 0.05);
    this.aura.rotation.set(-Math.PI / 2, 0, 0);
    POPS.forEach((u, i) => this.helixAt(this.pops[i]!.at, u, 1100 + 350 * u));
    // the flower opens in front of the target, facing the camera
    this.bloomAt.copy(c.d).addScaledVector(c.camF, -Math.max(0.3, c.dW * 0.45));
    this.bloomAt.y = Math.max(this.bloomAt.y, c.dFeet.y + 0.6 * s);      // a small target: the lower petals stay clear of the ground
    // the braid runs from the attacker's shoulder, on the target's side, to where the flower opens
    this.dance.position.copy(this.helix.position).setY(c.aFeet.y + 0.72 * c.aH).addScaledVector(c.dir, 0.5 * r);
    this.dance.lookAt(this.bloomAt);
    this.line.copy(this.dance.quaternion);
    this.dance.scale.set(this.amp, this.amp, Math.max(0.1, this.dance.position.distanceTo(this.bloomAt)));
    STEPS.forEach((u, i) => { this.pose(1520 + BRAID_MS * u); this.danceAt(this.steps[i]!.at, u, 1, 0); });
    this.flower.position.copy(this.bloomAt);
    this.flower.lookAt(c.camPos);
    this.face.copy(this.flower.quaternion);
    this.core.position.copy(this.bloomAt); this.haze.position.copy(this.bloomAt);
    this.ring.position.copy(this.bloomAt); this.ring.quaternion.copy(this.face);
    this.ground.position.copy(c.dFeet).setY(c.dFeet.y + 0.04);
    this.ground.rotation.set(-Math.PI / 2, 0, 0);
    this.glints[0]!.at.copy(this.bloomAt).addScaledVector(c.camR, 0.24 * s).addScaledVector(c.camU, 0.32 * s).addScaledVector(c.camF, -0.3 * s);
    this.glints[1]!.at.copy(this.bloomAt).addScaledVector(c.camR, -0.32 * s).addScaledVector(c.camU, 0.14 * s).addScaledVector(c.camF, -0.3 * s);
    FAIRY.forEach((f, i) => this.fairy[i]!.at.copy(this.bloomAt).addScaledVector(c.camR, f.x * s).addScaledVector(c.camU, f.y * s));
    this.root.visible = true;
  }

  frame(t: number, prev: number, c: SigCtx): void {
    const s = this.s; const sa = this.sa;
    const at = (x: number): boolean => prev < x && t >= x;
    // the pirouette: drawn 1100 to 1450, unwound from the feet by 1570
    {
      this.pose(t);
      const u1 = seg(t, 1100, 1450); const u0 = easeIn(seg(t, 1450, 1570));
      const live = t >= 1100 && u0 < 1;
      const flick = 0.85 + 0.15 * Math.sin(t * 0.09);
      show(this.helixParts[0]!, HELIX_N, u0, live ? u1 : 0, 0.34);
      show(this.helixParts[1]!, HELIX_N, u0, live ? u1 : 0, 0.95);
      show(this.helixParts[2]!, HELIX_N, u0, live ? u1 : 0, 0.7 * flick);
      // a ring of light under its feet
      const w = this.helix.scale.x * (t < 1520 ? lerp(0.5, 1.12, easeOut(seg(t, 1100, 1290))) : lerp(1.12, 1.4, seg(t, 1520, 1680)));
      this.aura.scale.set(w, w, 0.4);
      alphaOf(this.aura, 0.8 * env(t, 1100, 1180, 1520, 1680));
    }
    if (at(1100)) c.onAttacker(TWIRL, 400);
    for (let i = 0; i < POPS.length; i++) {
      const x = t - (1100 + 350 * POPS[i]!); const p = this.pops[i]!;
      const r = x < 40 ? lerp(0, 1.3, x / 40) : x < 105 ? lerp(1.3, 0.85, (x - 40) / 65) : 0.85 * (1 - easeIn(seg(x, 300, 440)));
      star(p.m, p.at, c, r * (i % 2 === 1 ? 0.11 : 0.15) * sa, x * 0.0065, x > 0 && x < 440 ? 1 : 0);
    }
    // the dance: the head leaves at 1520 and arrives at 1760, the tail follows it in
    {
      const head = (t - 1520) / BRAID_MS; const tail = head - BRAID_LEN;
      const live = t >= 1520 && tail < 1;
      for (let i = 0; i < this.ribbons.length; i++) {
        show(this.ribbons[i]!, i === 2 ? CORE_N : BRAID_N, tail, live ? head : 0, i === 0 || i === 3 ? 0.22 : i === 2 ? 0.6 : 1);
      }
      for (let i = 0; i < 2; i++) {
        const h = this.heads[i]!;
        const up = i === 0 && t < 1520;                       // the first one leads the pirouette too
        if (up) this.helixAt(_a, seg(t, 1100, 1450), t); else this.danceAt(_a, clamp01(head), i === 0 ? 1 : 0.8, i * Math.PI);
        const on = up ? t >= 1100 : t >= 1520 && t < 1760;
        star(h, _a, c, (up ? 0.16 * sa : 0.15 * s) * (0.85 + 0.25 * Math.sin(t * 0.11 + i)), t * 0.012, on ? 1 : 0);
      }
    }
    for (let i = 0; i < STEPS.length; i++) {
      const x = t - (1520 + BRAID_MS * STEPS[i]!); const p = this.steps[i]!;
      const r = x < 34 ? lerp(0, 1.3, x / 34) : 1.3 * (1 - seg(x, 34, 190));
      star(p.m, p.at, c, r * 0.1 * s, x * 0.012, x > 0 && x < 190 ? 1 : 0);
    }
    // 1760 the bloom: petals shoot out of the centre folded towards the camera and lie open, the flower turning slowly
    if (at(1760)) c.burst(BLOOM, this.bloomAt, 800);
    this.flower.quaternion.copy(this.face);
    this.flower.rotateZ(lerp(-0.35, 0.52, easeOut(seg(t, 1760, 2380))));
    for (let i = 0; i < this.petals.length; i++) {
      const p = this.petals[i]!;
      const x = t - p.t0;
      if (x <= 0 || x >= 592) { for (const m of p.parts) alphaOf(m, 0); continue; }
      const len = petalLen(x) * (p.inner ? 0.42 : 0.72) * s;
      const wide = len * lerp(0.45, 1, easeOut(seg(x, 0, 126)));
      p.g.rotation.x = lerp(1.25, p.inner ? 0.62 : 0.2, easeOut(seg(x, 0, 180)));
      p.g.scale.set(wide, len, len);
      const fade = 1 - seg(x, 378, 592);
      const flick = (Math.floor(t / (p.inner ? 40 : 55)) + i) % 2 === 0 ? 1 : 0.7;
      alphaOf(p.parts[0]!, (p.inner ? 0.42 : 0.3) * fade);
      alphaOf(p.parts[1]!, fade * flick * 0.7);
      alphaOf(p.parts[2]!, x < 378 || (x < 500 && flick === 1) ? 1 : 0);      // solid: it cannot fade, it flickers out
      if (p.parts.length > 3) alphaOf(p.parts[3]!, fade * (1.7 - flick));
    }
    {
      const x = t - 1760;
      const r = x < 30 ? lerp(0.3, 1.25, x / 30) : x < 256 ? lerp(1.25, 1, (x - 30) / 226) : lerp(1, 0.8, seg(x, 256, 536));
      const a = x < 0 ? 0 : x < 30 ? x / 30 : x < 256 ? lerp(1, 0.7, (x - 30) / 226) : 0.7 * (1 - seg(x, 256, 536));
      this.core.scale.setScalar(0.075 * s * r);
      alphaOf(this.core, a);
    }
    grow(this.haze, t, 1760, 2100, 0.2 * s, 0.5 * s, 0.25);
    grow(this.ring, t, 1760, 2044, 0.25 * s, 0.95 * s, 0.9);
    growFlat(this.ground, t, 1770, 2300, 0.3 * s, 1.1 * s, 0.7);
    for (let i = 0; i < 2; i++) {
      const x = t - 1770 - 110 * i; const g = this.glints[i]!;
      const r = x < 50 ? lerp(0, 1.2, x / 50) : 1.2 * (1 - seg(x, 50, 190));
      star(g.m, g.at, c, r * (i === 0 ? 0.42 : 0.24) * s, lerp(0, 1.57, seg(x, 0, 190)), x > 0 && x < 190 ? 1 : 0);
    }
    // 1850 fairy sparkles drift down and sway
    if (at(1850)) c.burst(DUST, _a.copy(c.d).addScaledVector(c.camU, 0.8 * s), 600);
    for (let i = 0; i < FAIRY.length; i++) {
      const f = FAIRY[i]!; const m = this.fairy[i]!;
      const x = t - 1850 - f.d;
      if (x <= 0 || x >= 560) { alphaOf(m.m, 0); continue; }
      const k = x / 560;
      _a.copy(m.at).addScaledVector(c.camU, -0.67 * s * k).addScaledVector(c.camR, Math.sin(k * 5.2 - 0.9) * f.sway * s);
      const r = f.r * 0.42 * s * Math.min(seg(x, 0, 70), 1 - 0.5 * seg(x, 308, 560)) * (0.8 + 0.2 * Math.sin(t * 0.03 + i * 2));
      star(m.m, _a, c, r, k * 3.5, Math.min(seg(x, 0, 70), 1 - seg(x, 308, 560)));
    }
  }

  end(): void { this.root.visible = false; }

  dispose(): void { for (const g of this.geos) g.dispose(); }

  /** Turns the pirouette and the braid to their place at `t`. */
  private pose(t: number): void {
    this.helix.rotation.y = -(t - 1100) * 0.0034;
    this.dance.quaternion.copy(this.line);
    this.dance.rotateZ((t - 1520) * 0.006);
  }

  /** The pirouette's point `u` at time `t`, in the world. */
  private helixAt(out: Vector3, u: number, t: number): void {
    const a = u * TURNS * Math.PI * 2 + (t - 1100) * 0.0034;
    const r = this.helix.scale.x * (1 - 0.2 * u);
    out.copy(this.helix.position);
    out.x += Math.cos(a) * r; out.y += u * this.helix.scale.y; out.z += Math.sin(a) * r;
  }

  /** The braid's point `u` in the world, as the braid is turned now. */
  private danceAt(out: Vector3, u: number, amp: number, phase: number): void {
    const a = u * Math.PI * 2 * BRAID_TURNS + phase; const r = amp * Math.sin(Math.PI * u);
    out.set(Math.cos(a) * r, Math.sin(a) * r, u).multiply(this.dance.scale).applyQuaternion(this.dance.quaternion).add(this.dance.position);
  }
}

const _a = new Vector3();
