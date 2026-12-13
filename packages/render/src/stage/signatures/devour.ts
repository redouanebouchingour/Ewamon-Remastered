/**
 * Stellar Devour (noxmyth) in 3D: clock 3100 ms, impact 1940 (the client's sigfx/devour.module.css).
 * 1100–1500 a black hole forms in front of the attacker: a black core, a thin photon ring facing the camera and a
 * tilted accretion disc turning round it, stars spiralling in · 1580 it leaves along the line, growing, a violet wake
 * behind · 1940 it engulfs the target: the disc spins up, light streaks are sucked inward · 2270–2390 it collapses to a
 * point · 2440 it pops in a violet ring · dark motes sink away · nothing left by 2800.
 */
import { Group, Vector3 } from 'three/webgpu';
import type { Mesh } from 'three/webgpu';
import { PH, alphaOf, beamBetween, easeIn, easeOut, easeOutBack, lerp, pulse, recipe, rng, seg } from '../signatureKit.js';
import type { SigCtx, SigEffect, SigKit } from '../signatureKit.js';
import { grow, growFlat } from './parts.js';

const VIOLET = '#9a4aff';
const PALE = '#d0a8ff';
const DISC = 3;
const INFALL = 8;
const SUCK = 10;

const SPIRAL = recipe('sig_devour_spiral', [
  PH({ anchor: 'from', motion: 'orbit', count: 110, color: '#e8d8ff', color2: VIOLET, shape: 'star', swirl: 9, speed: 0.4, drag: 0.001, lifeMs: 500, spreadMs: 400, radius: 0.9, height: 0.55, size: 0.08, intensity: 2.2 }),
], 0.3);
const POP = recipe('sig_devour_pop', [
  PH({ motion: 'burst', count: 140, color: PALE, color2: '#5a1aa0', speed: 5, lifeMs: 460, size: 0.13, intensity: 2.6 }),
  PH({ motion: 'fall', count: 70, color: '#4a1a7a', color2: '#1a0830', shape: 'pixel', gravity: 3, speed: 0.4, lifeMs: 900, spreadMs: 300, radius: 0.6, size: 0.1, intensity: 1.2 }),
], 1);

export class DevourEffect implements SigEffect {
  readonly id = 'devour';
  readonly totalMs = 3100;
  readonly root = new Group();
  private readonly hole = new Group();         // faces the camera
  private readonly core: Mesh;
  private readonly photon: Mesh;
  private readonly lens: Mesh;
  private readonly disc = new Group();         // tilted accretion disc
  private readonly discRings: Mesh[] = [];
  private readonly wake: Mesh;
  private readonly infall: Mesh[] = [];
  private readonly infallSeed: number[] = [];
  private readonly suck: Mesh[] = [];
  private readonly suckDirs: Vector3[] = [];
  private readonly popRing: Mesh;
  private readonly popFlash: Mesh;
  private readonly ground: Mesh;
  private readonly start = new Vector3();
  private readonly pos = new Vector3();
  private readonly normal = new Vector3();
  private s = 1; private sa = 1;

  constructor(k: SigKit) {
    this.root.name = 'ewa:signature:devour';
    this.core = k.solidMesh(k.ball, 'devour:core', '#000000', 0, '#3a1060', 0.6);
    this.photon = k.glowMesh(k.ringThin, 'devour:photon', '#f0e0ff', 3.6, 0);
    this.lens = k.glowMesh(k.ball, 'devour:lens', VIOLET, 1.6, 1);
    this.hole.add(this.core, this.photon);
    for (let i = 0; i < DISC; i++) {
      const m = k.glowMesh(i === 0 ? k.ring : k.ringThin, `devour:disc:${i}`, i === 1 ? '#ffd0a0' : i === 0 ? VIOLET : PALE, 2.8 - i * 0.3, 0.2);
      m.scale.set(1.4 + i * 0.45, 1.4 + i * 0.45, i === 0 ? 1.8 : 1);
      this.discRings.push(m);
    }
    this.disc.add(...this.discRings);
    this.wake = k.glowMesh(k.beam, 'devour:wake', VIOLET, 2, 0.7);
    const r = rng(0xde40);
    for (let i = 0; i < INFALL; i++) { this.infall.push(k.glowMesh(k.ball, `devour:infall:${i}`, '#f0e8ff', 3.2, 0.3)); this.infallSeed.push(r() * Math.PI * 2); }
    for (let i = 0; i < SUCK; i++) { this.suck.push(k.glowMesh(k.beam, `devour:suck:${i}`, PALE, 2.8, 0.3)); this.suckDirs.push(new Vector3()); }
    this.popRing = k.glowMesh(k.ring, 'devour:pop', VIOLET, 3.2, 0.2);
    this.popFlash = k.glowMesh(k.ball, 'devour:pop-flash', PALE, 3, 0.5);
    this.ground = k.glowMesh(k.ring, 'devour:ground', VIOLET, 2.4, 0);
    this.root.add(this.hole, this.lens, this.disc, this.wake, ...this.infall, ...this.suck, this.popRing, this.popFlash, this.ground);
    this.root.visible = false;
  }

  begin(c: SigCtx): void {
    this.s = Math.min(3.2, Math.max(1.4, c.dH));
    this.sa = Math.min(3.5, Math.max(0.9, c.aH));
    this.start.copy(c.aFeet).setY(c.aFeet.y + c.aH * 0.55).addScaledVector(c.dir, c.aW * 0.5 + 0.35 * this.sa);
    this.hole.lookAt(c.camPos);
    // the disc's normal: mostly the camera's up, leaning towards the camera, so it reads as a wide tilted ellipse
    this.normal.copy(c.camU).multiplyScalar(0.92).addScaledVector(c.camF, -0.4).addScaledVector(c.camR, 0.12).normalize();
    const r = rng(0x5c4c);
    for (let i = 0; i < SUCK; i++) {
      const a = (i / SUCK) * Math.PI * 2 + r() * 0.4;
      this.suckDirs[i]!.copy(c.camR).multiplyScalar(Math.cos(a)).addScaledVector(c.camU, Math.sin(a)).normalize();
    }
    this.popRing.position.copy(c.d); this.popRing.lookAt(c.camPos);
    this.popFlash.position.copy(c.d);
    this.ground.position.copy(c.dFeet).setY(c.dFeet.y + 0.04);
    this.ground.rotation.set(-Math.PI / 2, 0, 0);
    this.root.visible = true;
  }

  frame(t: number, prev: number, c: SigCtx): void {
    const s = this.s; const sa = this.sa;
    const at = (x: number): boolean => prev < x && t >= x;
    if (at(1100)) c.onAttacker(SPIRAL, 400);
    // size and place: forms 1100–1500 · flies 1580–1940, growing · engulfs · collapses 2270–2390
    const form = easeOutBack(seg(t, 1100, 1500));
    const fly = easeIn(seg(t, 1580, 1940));
    const collapse = seg(t, 2270, 2390);
    let R = 0.16 * sa * form;
    if (t >= 1580) R = lerp(0.16 * sa, 0.34 * s, easeOut(seg(t, 1580, 1940)));
    if (t >= 1940) R = 0.34 * s * (1 + 0.08 * pulse(t, 1940, 2080));
    R *= 1 - easeIn(collapse);
    this.pos.copy(this.start).lerp(c.d, fly);
    this.pos.addScaledVector(c.camU, Math.sin(t * 0.004) * 0.03 * sa * (1 - fly));
    const live = t >= 1100 && t < 2400;
    this.hole.visible = live && R > 1e-3;
    this.disc.visible = this.hole.visible;
    if (this.hole.visible) {
      this.hole.position.copy(this.pos);
      this.hole.scale.setScalar(R);
      this.disc.position.copy(this.pos);
      this.disc.lookAt(_a.copy(this.pos).add(this.normal));
      this.disc.scale.setScalar(R);
      // the disc turns, spinning up once it engulfs the target
      const spin = t < 1940 ? t * 0.004 : 1940 * 0.004 + (t - 1940) * 0.016;
      for (let i = 0; i < DISC; i++) this.discRings[i]!.rotation.z = spin * (1 + i * 0.3);
      alphaOf(this.photon, 0.9 + 0.1 * Math.sin(t * 0.05));
      for (let i = 0; i < DISC; i++) alphaOf(this.discRings[i]!, (i === 0 ? 0.75 : 0.55) * (t >= 1940 ? 1.2 : 1));
      this.lens.position.copy(this.pos);
      this.lens.scale.setScalar(Math.max(1e-4, R * 1.7));
    }
    alphaOf(this.lens, this.hole.visible ? 0.07 : 0);
    // stars spiral in while it forms
    for (let i = 0; i < INFALL; i++) {
      const ph = ((t - 1150 + i * 57) % 420) / 420;
      const on = t >= 1150 && t < 1580;
      const m = this.infall[i]!;
      if (!on) { alphaOf(m, 0); continue; }
      const a = this.infallSeed[i]! + ph * 4.2;
      const rr = lerp(1.1, 0.1, easeIn(ph)) * sa * 0.6;
      m.position.copy(this.pos).addScaledVector(c.camR, Math.cos(a) * rr).addScaledVector(c.camU, Math.sin(a) * rr * 0.5);
      m.scale.setScalar(0.022 * sa * (1 - ph * 0.6));
      alphaOf(m, Math.sin(ph * Math.PI));
    }
    // the violet wake behind it in flight
    if (t >= 1580 && t < 2060) {
      const back = _a.copy(this.start).lerp(this.pos, 0.25);
      beamBetween(this.wake, back, this.pos, R * 0.22, 1);
      alphaOf(this.wake, 0.3 * (1 - seg(t, 1940, 2060)));
    } else alphaOf(this.wake, 0);
    // engulfing: streaks of light sucked in from all round (1940–2270)
    for (let i = 0; i < SUCK; i++) {
      const ph = ((t - 1940 + i * 41) % 260) / 260;
      const on = t >= 1940 && t < 2270;
      const m = this.suck[i]!;
      if (!on) { alphaOf(m, 0); continue; }
      const d = this.suckDirs[i]!;
      _a.copy(this.pos).addScaledVector(d, lerp(1.6, 0.5, easeIn(ph)) * s);
      _b.copy(this.pos).addScaledVector(d, lerp(1.2, 0.3, easeIn(ph)) * s);
      beamBetween(m, _a, _b, 0.014 * s, 1);
      alphaOf(m, Math.sin(ph * Math.PI) * 0.9);
    }
    // 2440 the pop
    if (at(2440)) c.burst(POP, c.d, 800);
    grow(this.popFlash, t, 2390, 2560, 0.05 * s, 0.4 * s, 0.9);
    grow(this.popRing, t, 2440, 2800, 0.2 * s, 1.4 * s, 1);
    growFlat(this.ground, t, 2440, 2800, 0.2 * s, 1.4 * s, 0.8);
  }

  end(): void { this.root.visible = false; }
}

const _a = new Vector3();
const _b = new Vector3();
