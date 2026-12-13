/**
 * Kamehameha (zenryu) in 3D: clock 3200 ms, impact 2100 (the client's sigfx/kamehameha.module.css).
 * 1100–1800 cyan aura rings pulse up round the attacker while a blue-white ki sphere grows at its side, light streaks
 * converging on it and sparks crackling · 1800 released: a thick beam (white core, blue glow, a shimmering sheath, a
 * bright head) races along the line to the target (300 ms) · 2100 it lands: a blue-white explosion, shock rings,
 * rays, debris · 2420 the beam thins out, gone by 2800 · motes drift away by 2900.
 */
import { Group, Vector3 } from 'three/webgpu';
import type { Mesh } from 'three/webgpu';
import { PH, alphaOf, beamBetween, easeIn, easeOut, env, lerp, pulse, recipe, rng, seg } from '../signatureKit.js';
import type { SigCtx, SigEffect, SigKit } from '../signatureKit.js';
import { Bolt, grow, growFlat } from './parts.js';

const BLUE = '#4ab8ff';
const PALE = '#d8f4ff';
const AURA_RINGS = 3;
const STREAKS = 8;
const RAYS = 10;

const GATHER = recipe('sig_kamehameha_gather', [
  PH({ anchor: 'from', motion: 'rise', count: 120, color: '#4ab8ff', color2: '#d8f4ff', shape: 'streak', gravity: -4, speed: 1.4, lifeMs: 600, spreadMs: 640, radius: 0.8, height: 0.05, size: 0.14, intensity: 2.2 }),
], 0.4);
const BLAST = recipe('sig_kamehameha_blast', [
  PH({ motion: 'burst', count: 190, color: '#bfe8ff', color2: '#2a7aff', speed: 7, lifeMs: 560, size: 0.16, intensity: 3 }),
  PH({ motion: 'burst', count: 50, color: '#8a9ab0', color2: '#4a5060', shape: 'pixel', speed: 5, gravity: 8, drag: 0.5, lifeMs: 900, size: 0.14, intensity: 1.4 }),
], 1);
const MOTES = recipe('sig_kamehameha_motes', [
  PH({ motion: 'rise', count: 70, color: '#9ad8ff', color2: '#ffffff', gravity: -1.2, speed: 0.6, lifeMs: 900, spreadMs: 300, radius: 1, size: 0.08, intensity: 2 }),
], 0.2);

export class KamehamehaEffect implements SigEffect {
  readonly id = 'kamehameha';
  readonly totalMs = 3200;
  readonly root = new Group();
  private readonly aura: Mesh[] = [];
  private readonly sphere: Mesh;
  private readonly sphereHaze: Mesh;
  private readonly streaks: Mesh[] = [];
  private readonly streakDirs: Vector3[] = [];
  private readonly sparks: Bolt[] = [];
  private readonly core: Mesh;
  private readonly glow: Mesh;
  private readonly sheath: Mesh;
  private readonly head: Mesh;
  private readonly headHaze: Mesh;
  private readonly boom: Mesh;
  private readonly boomHaze: Mesh;
  private readonly shocks: Mesh[] = [];
  private readonly rays: Mesh[] = [];
  private readonly rayDirs: Vector3[] = [];
  private readonly ground: Mesh;
  private readonly hand = new Vector3();
  private readonly tip = new Vector3();
  private s = 1; private sa = 1;

  constructor(k: SigKit) {
    this.root.name = 'ewa:signature:kamehameha';
    for (let i = 0; i < AURA_RINGS; i++) this.aura.push(k.glowMesh(k.ring, `kamehameha:aura:${i}`, i === 1 ? PALE : BLUE, 2.8, 0.2));
    this.sphere = k.glowMesh(k.ball, 'kamehameha:sphere', '#f4fcff', 3.6, 0.15);
    this.sphereHaze = k.glowMesh(k.ball, 'kamehameha:sphere-haze', BLUE, 2.4, 0.9);
    for (let i = 0; i < STREAKS; i++) { this.streaks.push(k.glowMesh(k.beam, `kamehameha:streak:${i}`, PALE, 3, 0.3)); this.streakDirs.push(new Vector3()); }
    for (let i = 0; i < 3; i++) { const b = new Bolt(k, `kamehameha:spark:${i}`, '#e8faff', 3.4, 3); this.sparks.push(b); this.root.add(...b.segs); }
    this.core = k.glowMesh(k.beam, 'kamehameha:beam', '#f4fcff', 3.6, 0.1);
    this.glow = k.glowMesh(k.beam, 'kamehameha:beam-glow', BLUE, 2.4, 0.7);
    this.sheath = k.glowMesh(k.beam, 'kamehameha:beam-sheath', '#2a8aff', 1.8, 1);
    this.head = k.glowMesh(k.ball, 'kamehameha:head', '#f4fcff', 3.6, 0.2);
    this.headHaze = k.glowMesh(k.ball, 'kamehameha:head-haze', BLUE, 2.4, 0.9);
    this.boom = k.glowMesh(k.ball, 'kamehameha:boom', '#f4fcff', 2.8, 0.5);
    this.boomHaze = k.glowMesh(k.ball, 'kamehameha:boom-haze', BLUE, 2, 0.9);
    for (let i = 0; i < 2; i++) this.shocks.push(k.glowMesh(k.ring, `kamehameha:shock:${i}`, i === 0 ? PALE : BLUE, 3, 0.2));
    for (let i = 0; i < RAYS; i++) { this.rays.push(k.glowMesh(k.beam, `kamehameha:ray:${i}`, i % 2 === 0 ? PALE : BLUE, 3.2, 0.3)); this.rayDirs.push(new Vector3()); }
    this.ground = k.glowMesh(k.ring, 'kamehameha:ground', BLUE, 2.6, 0);
    this.root.add(...this.aura, this.sphere, this.sphereHaze, ...this.streaks, this.sheath, this.glow, this.core, this.head, this.headHaze, this.boom, this.boomHaze,
      ...this.shocks, ...this.rays, this.ground);
    this.root.visible = false;
  }

  begin(c: SigCtx): void {
    this.s = Math.min(3.2, Math.max(1.4, c.dH));
    this.sa = Math.min(3.5, Math.max(0.9, c.aH));
    // the cupped hands: at its side, a little ahead, at hip height
    this.hand.copy(c.aFeet).setY(c.aFeet.y + c.aH * 0.5).addScaledVector(c.right, -c.aW * 0.42).addScaledVector(c.dir, c.aW * 0.3);
    this.sphere.position.copy(this.hand);
    this.sphereHaze.position.copy(this.hand);
    const r = rng(0x4a3e);
    for (let i = 0; i < STREAKS; i++) {
      const a = (i / STREAKS) * Math.PI * 2 + r() * 0.4;
      this.streakDirs[i]!.copy(c.camR).multiplyScalar(Math.cos(a)).addScaledVector(c.camU, Math.sin(a)).addScaledVector(c.camF, (r() - 0.5) * 0.8).normalize();
    }
    for (let i = 0; i < AURA_RINGS; i++) {
      const m = this.aura[i]!;
      m.rotation.set(-Math.PI / 2, 0, 0);
      m.position.copy(c.aFeet);
    }
    for (let i = 0; i < RAYS; i++) {
      const a = (i / RAYS) * Math.PI * 2 + r() * 0.5;
      this.rayDirs[i]!.copy(c.camR).multiplyScalar(Math.cos(a)).addScaledVector(c.camU, Math.sin(a)).addScaledVector(c.camF, (r() - 0.5) * 0.6).normalize();
    }
    this.tip.copy(c.d).addScaledVector(c.dir, -0.15 * this.s);
    this.boom.position.copy(this.tip); this.boomHaze.position.copy(this.tip);
    for (const m of this.shocks) { m.position.copy(this.tip); m.lookAt(c.camPos); }
    this.ground.position.copy(c.dFeet).setY(c.dFeet.y + 0.04);
    this.ground.rotation.set(-Math.PI / 2, 0, 0);
    this.root.visible = true;
  }

  frame(t: number, prev: number, c: SigCtx): void {
    const s = this.s; const sa = this.sa;
    const at = (x: number): boolean => prev < x && t >= x;
    if (at(1100)) c.onAttacker(GATHER, 700);
    // the aura rings rise round its feet in turn, every 300 ms
    for (let i = 0; i < AURA_RINGS; i++) {
      const m = this.aura[i]!;
      const ph = ((t - 1100 + i * 100) % 300) / 300;
      const live = t >= 1100 && t < 1850;
      const R = Math.max(0.4 * sa, c.aW * 0.5) * lerp(0.85, 1.1, ph);
      m.position.set(c.aFeet.x, c.aFeet.y + 0.05 + ph * c.aH * 0.9, c.aFeet.z);
      m.scale.set(R, R, 0.5);
      alphaOf(m, live ? (1 - ph) * 0.5 * env(t, 1100, 1200, 1750, 1850) : 0);
    }
    // the ki sphere grows (1100–1800), streaks converge, sparks crackle; it shrinks into the beam
    {
      const g = easeOut(seg(t, 1100, 1800));
      const out = seg(t, 1800, 1950);
      const r = lerp(0.03, 0.11, g) * sa * (1 - 0.6 * out) * (1 + 0.06 * Math.sin(t * 0.06));
      const live = t >= 1100 && out < 1;
      this.sphere.scale.setScalar(Math.max(1e-4, r));
      this.sphereHaze.scale.setScalar(Math.max(1e-4, r * 1.6));
      alphaOf(this.sphere, live ? 1 : 0);
      alphaOf(this.sphereHaze, live ? 0.3 + 0.2 * pulse(t, 1780, 1880) : 0);
      for (let i = 0; i < STREAKS; i++) {
        const ph = ((t - 1150 + i * 83) % 330) / 330;
        const on = t >= 1150 && t < 1780;
        if (!on) { alphaOf(this.streaks[i]!, 0); continue; }
        _a.copy(this.hand).addScaledVector(this.streakDirs[i]!, lerp(1.1, 0.25, easeIn(ph)) * sa);
        _b.copy(this.hand).addScaledVector(this.streakDirs[i]!, lerp(0.75, 0.15, easeIn(ph)) * sa);
        beamBetween(this.streaks[i]!, _a, _b, 0.012 * sa, 1);
        alphaOf(this.streaks[i]!, Math.sin(ph * Math.PI) * 0.9);
      }
      for (let i = 0; i < 3; i++) {
        const on = t >= 1300 && t < 1800 && ((Math.floor(t / 60) + i) % 3 === 0);
        if (!on) { this.sparks[i]!.hide(); continue; }
        const seed = Math.floor(t / 60) * 7 + i;
        const a = seed * 2.4;
        _a.copy(this.hand).addScaledVector(c.camR, Math.cos(a) * r * 0.9).addScaledVector(c.camU, Math.sin(a) * r * 0.9);
        _b.copy(this.hand).addScaledVector(c.camR, Math.cos(a) * r * 2.4).addScaledVector(c.camU, Math.sin(a) * r * 2.4);
        this.sparks[i]!.set(_a, _b, c.camR, c.camU, seed, r * 0.35, 0.008 * sa, 0.9);
      }
    }
    // the beam: 1800 → 2100 its head races to the target; holds; thins from 2420, gone by 2800
    {
      const go = easeIn(seg(t, 1800, 2100)) * 0.7 + seg(t, 1800, 2100) * 0.3;
      _h.copy(this.hand).lerp(this.tip, go);
      const thin = 1 - seg(t, 2420, 2800);
      const live = t >= 1800 && thin > 0;
      const R = 0.085 * sa * lerp(0.6, 1, seg(t, 1800, 1880)) * thin * (1 + 0.05 * Math.sin(t * 0.08));
      if (live) {
        beamBetween(this.core, this.hand, _h, R * 0.45, 1);
        beamBetween(this.glow, this.hand, _h, R, 1);
        beamBetween(this.sheath, this.hand, _h, R * (1.45 + 0.1 * Math.sin(t * 0.11)), 1);
        this.sheath.rotation.z = t * 0.01;
      }
      alphaOf(this.core, live ? 1 : 0);
      alphaOf(this.glow, live ? 0.55 : 0);
      alphaOf(this.sheath, live ? 0.18 : 0);
      const headOn = t >= 1800 && t < 2160;
      this.head.position.copy(_h); this.headHaze.position.copy(_h);
      this.head.scale.setScalar(Math.max(1e-4, R * 1.3));
      this.headHaze.scale.setScalar(Math.max(1e-4, R * 2.6));
      alphaOf(this.head, headOn ? 1 : 0);
      alphaOf(this.headHaze, headOn ? 0.5 : 0);
    }
    // 2100 the explosion
    if (at(2100)) c.burst(BLAST, this.tip, 900);
    if (at(2420)) c.burst(MOTES, this.tip, 500);
    grow(this.boom, t, 2100, 2380, 0.2 * s, 0.5 * s, 0.6);
    grow(this.boomHaze, t, 2100, 2550, 0.35 * s, 0.8 * s, 0.35);
    grow(this.shocks[0]!, t, 2100, 2450, 0.3 * s, 1.25 * s, 0.9);
    grow(this.shocks[1]!, t, 2180, 2560, 0.25 * s, 0.9 * s, 0.7);
    growFlat(this.ground, t, 2110, 2600, 0.3 * s, 1.8 * s, 1);
    for (let i = 0; i < RAYS; i++) {
      const rk = seg(t, 2100, 2420);
      if (t >= 2100 && rk < 1) {
        _a.copy(this.tip).addScaledVector(this.rayDirs[i]!, 0.3 * s * easeOut(rk));
        _b.copy(this.tip).addScaledVector(this.rayDirs[i]!, 1.7 * s * easeOut(rk));
        beamBetween(this.rays[i]!, _a, _b, 0.028 * s * (1 - rk), 1);
        alphaOf(this.rays[i]!, 1 - rk);
      } else alphaOf(this.rays[i]!, 0);
    }
  }

  end(): void { this.root.visible = false; }
}

const _a = new Vector3();
const _b = new Vector3();
const _h = new Vector3();
