/**
 * Demon Lord's Descent (astaroth) in 3D: clock 3200 ms, impact 2040 (the client's sigfx/descent.module.css).
 * 1100–1300 the attacker dissolves into black smoke (puffs swell round it) · 1360–1500 its red eyes burn in the smoke ·
 * 1500–1760 the smoke streams up and away · 1440–1560 a five-leaf clover sigil of black anti-magic draws on the ground
 * under the target, its leaves flaring one by one (40 ms apart), a crimson flare at 1700 · 1620–1760 a pillar of
 * crimson light rises from it · 1740–2040 the demon lord drops from above through the pillar, both blades raised ·
 * 2040 the greatsword cut, 2070 the katana cut (an X), a crack of red light, a black shockwave, red sparks and smoke
 * (gone by 2500) · black feathers and ash drift till 3050.
 */
import { Group, Vector3 } from 'three/webgpu';
import type { Mesh } from 'three/webgpu';
import { PH, alphaOf, beamBetween, easeIn, easeOut, env, lerp, pulse, recipe, rng, seg } from '../signatureKit.js';
import type { SigCtx, SigEffect, SigKit } from '../signatureKit.js';
import { Bolt } from './parts.js';

const RED = '#e0142c';
const HOT = '#ff3b4f';
const PUFFS = 10;
const LEAVES = 5;

const SPARKS = recipe('sig_descent_sparks', [
  PH({ motion: 'burst', count: 170, color: HOT, color2: '#ffb0a0', shape: 'streak', speed: 7, lifeMs: 380, size: 0.13, intensity: 2.8 }),
  PH({ motion: 'rise', count: 70, color: '#3a1418', color2: '#120406', gravity: -1.5, speed: 0.8, lifeMs: 900, spreadMs: 300, radius: 0.7, size: 0.22, intensity: 0.8 }),
], 1);
const FEATHERS = recipe('sig_descent_feathers', [
  PH({ motion: 'fall', count: 60, color: '#2a0a0e', color2: '#7a1a24', shape: 'streak', gravity: 0.8, speed: 0.3, swirl: 2, lifeMs: 1000, spreadMs: 500, radius: 1.4, height: 2.2, size: 0.16, intensity: 0.9 }),
], 0.2);

interface Puff { readonly m: Mesh; readonly off: Vector3; readonly up: number; readonly size: number }

export class DescentEffect implements SigEffect {
  readonly id = 'descent';
  readonly totalMs = 3200;
  readonly root = new Group();
  private readonly puffs: Puff[] = [];
  private readonly eyes: Mesh[] = [];
  private readonly sigil = new Group();
  private readonly sigilRing: Mesh;
  private readonly sigilInner: Mesh;
  private readonly leaves: Mesh[] = [];
  private readonly leafGlow: Mesh[] = [];
  private readonly pillar: Mesh;
  private readonly pillarCore: Mesh;
  private readonly lord = new Group();
  private readonly lordBody: Mesh;
  private readonly lordEyes: Mesh[] = [];
  private readonly great: Mesh;
  private readonly katana: Mesh;
  private readonly cuts: { core: Mesh; glow: Mesh; a: Vector3; b: Vector3 }[] = [];
  private readonly crack: Bolt;
  private readonly shock: Mesh;
  private readonly shockRim: Mesh;
  private s = 1; private sa = 1;

  constructor(k: SigKit) {
    this.root.name = 'ewa:signature:descent';
    const r = rng(0xde5c);
    for (let i = 0; i < PUFFS; i++) {
      this.puffs.push({ m: k.solidMesh(k.ball, `descent:smoke:${i}`, '#050204', 1, '#3a0a10', 1.4), off: new Vector3(r() - 0.5, r(), r() - 0.5), up: 0.6 + r() * 0.8, size: 0.6 + r() * 0.5 });
    }
    for (let i = 0; i < 2; i++) this.eyes.push(k.glowMesh(k.ball, `descent:eye:${i}`, HOT, 4.5, 0.1));
    this.sigilRing = k.solidMesh(k.ring, 'descent:sigil-ring', '#060204', 1, RED, 3.4);
    this.sigilInner = k.glowMesh(k.ringThin, 'descent:sigil-inner', RED, 3.2, 0);
    this.sigilInner.scale.set(0.42, 0.42, 1);
    this.sigil.add(this.sigilRing, this.sigilInner);
    for (let i = 0; i < LEAVES; i++) {
      const a = (i / LEAVES) * Math.PI * 2 + Math.PI / 2;
      const leaf = k.solidMesh(k.ball, `descent:leaf:${i}`, '#080204', 1, RED, 3);
      leaf.position.set(Math.cos(a) * 0.6, Math.sin(a) * 0.6, 0.02);
      leaf.rotation.z = a;
      leaf.scale.set(0.3, 0.2, 0.02);
      const glow = k.glowMesh(k.disc, `descent:leaf-glow:${i}`, HOT, 3, 0);
      glow.position.copy(leaf.position).setZ(0.04);
      glow.rotation.z = a;
      glow.scale.set(0.34, 0.22, 1);
      this.leaves.push(leaf); this.leafGlow.push(glow);
    }
    this.sigil.add(...this.leaves, ...this.leafGlow);
    this.pillar = k.glowMesh(k.beam, 'descent:pillar', RED, 2.2, 0.9);
    this.pillarCore = k.glowMesh(k.beam, 'descent:pillar-core', '#ffb0b8', 3.2, 0.3);
    // the demon lord: a black figure with burning eyes, a stone greatsword and a crimson katana raised overhead
    this.lordBody = k.solidMesh(k.capsule, 'descent:lord', '#040203', 1, '#7a1020', 2.4);
    this.lordBody.rotation.z = Math.PI / 2;
    this.lordBody.scale.set(0.5, 0.22, 0.18);
    this.lordBody.position.y = 0.5;
    for (let i = 0; i < 2; i++) {
      const e = k.glowMesh(k.ball, `descent:lord-eye:${i}`, HOT, 5, 0);
      e.position.set(i === 0 ? -0.06 : 0.06, 0.86, 0.17);
      e.scale.setScalar(0.03);
      this.lordEyes.push(e);
    }
    this.great = k.solidMesh(k.box, 'descent:greatsword', '#4a4440', 1, '#c8b8a8', 2.6);
    this.great.scale.set(0.09, 0.9, 0.03); this.great.position.set(-0.24, 1.2, 0); this.great.rotation.z = 0.35;
    this.katana = k.solidMesh(k.box, 'descent:katana', '#3a0408', 1, HOT, 4);
    this.katana.scale.set(0.03, 0.85, 0.015); this.katana.position.set(0.24, 1.2, 0); this.katana.rotation.z = -0.35;
    this.lord.add(this.lordBody, ...this.lordEyes, this.great, this.katana);
    for (let i = 0; i < 2; i++) {
      const core = k.glowMesh(k.beam, `descent:cut:${i}`, i === 0 ? '#f0e8e0' : '#ffd0d4', 4, 0);
      const glow = k.glowMesh(k.beam, `descent:cut-glow:${i}`, i === 0 ? '#a89888' : RED, 2.6, 0.3);
      this.cuts.push({ core, glow, a: new Vector3(), b: new Vector3() });
      this.root.add(glow, core);
    }
    this.crack = new Bolt(k, 'descent:crack', HOT, 4, 6);
    this.shock = k.solidMesh(k.ring, 'descent:shock', '#050203', 1, RED, 3);
    this.shockRim = k.glowMesh(k.ring, 'descent:shock-rim', RED, 2.6, 0);
    this.root.add(...this.puffs.map((p) => p.m), ...this.eyes, this.sigil, this.pillar, this.pillarCore, this.lord, ...this.crack.segs, this.shock, this.shockRim);
    this.root.visible = false;
  }

  begin(c: SigCtx): void {
    this.s = Math.min(3.2, Math.max(1.4, c.dH));
    this.sa = Math.min(3.5, Math.max(0.9, c.aH));
    const s = this.s;
    this.sigil.position.copy(c.dFeet).setY(c.dFeet.y + 0.035);
    this.sigil.rotation.set(-Math.PI / 2, 0, 0);
    for (let i = 0; i < 2; i++) {
      const L = 1.3 * s;
      const ang = i === 0 ? 0.7 : -0.7;
      _a.copy(c.camR).multiplyScalar(Math.cos(ang)).addScaledVector(c.camU, Math.sin(ang));
      this.cuts[i]!.a.copy(c.d).addScaledVector(_a, -L);
      this.cuts[i]!.b.copy(c.d).addScaledVector(_a, L);
    }
    this.shock.position.copy(c.dFeet).setY(c.dFeet.y + 0.06);
    this.shock.rotation.set(-Math.PI / 2, 0, 0);
    this.shockRim.position.copy(this.shock.position); this.shockRim.rotation.copy(this.shock.rotation);
    this.root.visible = true;
  }

  frame(t: number, prev: number, c: SigCtx): void {
    const s = this.s; const sa = this.sa;
    const at = (x: number): boolean => prev < x && t >= x;
    // the smoke: swells round the attacker 1100–1300, holds, streams up and away 1500–1760
    for (const p of this.puffs) {
      const sw = easeOut(seg(t, 1100, 1300));
      const away = seg(t, 1500, 1760);
      const live = t >= 1100 && away < 1;
      p.m.visible = live;
      if (!live) continue;
      const R = Math.max(0.2 * sa, c.aW * 0.28);
      p.m.position.set(c.aFeet.x + p.off.x * R * 1.4, c.aFeet.y + p.off.y * c.aH * 0.85 + 0.15 * sa + easeIn(away) * p.up * 2.5 * sa, c.aFeet.z + p.off.z * R * 1.4);
      p.m.position.addScaledVector(c.camF, -0.2 * sa);
      const r = p.size * R * 0.6 * sw * (1 - easeIn(away)) * (1 + 0.06 * Math.sin(t * 0.01 + p.up * 9));
      p.m.scale.setScalar(Math.max(1e-4, r));
    }
    // the eyes burn in the smoke 1360–1500
    for (let i = 0; i < 2; i++) {
      const a = env(t, 1360, 1400, 1470, 1540);
      const e = this.eyes[i]!;
      e.position.copy(c.aFeet).setY(c.aFeet.y + c.aH * 0.75).addScaledVector(c.camR, (i === 0 ? -1 : 1) * 0.08 * sa).addScaledVector(c.camF, -Math.max(0.5 * sa, c.aW * 0.6));
      e.scale.set(0.05 * sa, 0.025 * sa, 0.025 * sa);
      alphaOf(e, a);
    }
    // the clover sigil: ring draws 1440–1560, leaves flare 40 ms apart, crimson flare at 1700, fades 2300–2600
    {
      const draw = easeOut(seg(t, 1440, 1560));
      const fade = 1 - seg(t, 2300, 2600);
      const live = t >= 1440 && fade > 0;
      const R = Math.max(0.75 * s, c.dW * 1.1);
      this.sigil.visible = live;
      this.sigil.scale.set(R * lerp(0.4, 1, draw), R * lerp(0.4, 1, draw), 1);
      this.sigil.rotation.z = t * 0.0006;
      this.sigilRing.scale.set(1, 1, 0.3);
      alphaOf(this.sigilInner, draw * fade);
      for (let i = 0; i < LEAVES; i++) {
        const lk = seg(t, 1460 + 40 * i, 1540 + 40 * i);
        this.leaves[i]!.visible = live && lk > 0;
        alphaOf(this.leafGlow[i]!, live ? (0.35 * lk + 0.9 * pulse(t, 1460 + 40 * i, 1600 + 40 * i) + 0.8 * pulse(t, 1680, 1820)) * fade : 0);
      }
    }
    // the pillar of crimson light 1620–1760, holds through the drop, gone by 2150
    {
      const rise = easeOut(seg(t, 1620, 1760));
      const a = env(t, 1620, 1680, 2000, 2150);
      const H = 6 * s * rise;
      _a.copy(c.dFeet).setY(c.dFeet.y + 0.02);
      _b.copy(_a).setY(_a.y + Math.max(1e-3, H));
      if (a > 0) {
        beamBetween(this.pillar, _a, _b, Math.max(0.3 * s, c.dW * 0.45), 1);
        beamBetween(this.pillarCore, _a, _b, Math.max(0.1 * s, c.dW * 0.15), 1);
      }
      alphaOf(this.pillar, 0.2 * a);
      alphaOf(this.pillarCore, 0.4 * a);
    }
    // the demon lord drops 1740–2040 from high above, blades raised; gone as the cuts land
    {
      const k = seg(t, 1740, 2040) ** 2;
      const live = t >= 1740 && t < 2090;
      this.lord.visible = live;
      if (live) {
        const H = Math.max(1.2 * s, c.dH * 1.4);
        this.lord.position.copy(c.dFeet).addScaledVector(c.camF, -0.2 * s).setY(c.dFeet.y + lerp(3.6 * s, 0.1 * s, k));
        this.lord.lookAt(_a.copy(c.camPos).setY(this.lord.position.y));
        this.lord.scale.setScalar(H * (t > 2040 ? 1 - seg(t, 2040, 2090) : 1));
        const swing = seg(t, 2000, 2070);
        this.great.rotation.z = lerp(0.35, 2.3, easeIn(swing));
        this.katana.rotation.z = lerp(-0.35, -2.3, easeIn(seg(t, 2030, 2090)));
        for (const e of this.lordEyes) alphaOf(e, 1);
      }
    }
    // 2040 the greatsword cut, 2070 the katana cut: an X, flaring and fading by 2500
    for (let i = 0; i < 2; i++) {
      const cut = this.cuts[i]!;
      const t0 = i === 0 ? 2040 : 2070;
      const draw = seg(t, t0, t0 + 50);
      const fade = 1 - seg(t, t0 + 120, 2500);
      if (t < t0 || fade <= 0) { alphaOf(cut.core, 0); alphaOf(cut.glow, 0); continue; }
      _b.copy(cut.a).lerp(cut.b, easeOut(draw));
      beamBetween(cut.core, cut.a, _b, (i === 0 ? 0.022 : 0.01) * s, 1);
      beamBetween(cut.glow, cut.a, _b, (i === 0 ? 0.07 : 0.045) * s * (1 + pulse(t, t0, t0 + 200)), 1);
      alphaOf(cut.core, fade);
      alphaOf(cut.glow, 0.7 * fade);
    }
    if (at(2040)) c.burst(SPARKS, c.d, 800);
    if (at(2400)) c.burst(FEATHERS, c.d, 650);
    {
      const a = env(t, 2070, 2100, 2250, 2450);
      if (a > 0) {
        _a.copy(c.d).addScaledVector(c.camU, 0.9 * s).addScaledVector(c.camR, 0.15 * s);
        _b.copy(c.dFeet).addScaledVector(c.camR, -0.1 * s);
        this.crack.set(_a, _b, c.camR, c.camU, Math.floor(t / 60), 0.1 * s, 0.018 * s, a);
      } else this.crack.hide();
    }
    {
      const k = seg(t, 2040, 2480);
      const live = t >= 2040 && k < 1;
      this.shock.visible = live;
      const R = Math.max(1e-4, lerp(0.3, 2, easeOut(k)) * s);
      this.shock.scale.set(R, R, 0.25 * s * (1 - k) + 0.05);
      this.shockRim.scale.set(R * 1.02, R * 1.02, 0.4);
      alphaOf(this.shockRim, live ? 0.8 * (1 - k) : 0);
    }
  }

  end(): void { this.root.visible = false; }
}

const _a = new Vector3();
const _b = new Vector3();
