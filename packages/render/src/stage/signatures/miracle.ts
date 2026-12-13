/**
 * Cosmic Miracle (lumyth) in 3D: clock 3100 ms, impact 2000 (the client's sigfx/miracle.module.css).
 * 1100–1560 a golden halo opens over the attacker and a constellation lights up round it (stars, then the lines
 * between them) · 1560 its stars are thrown into the sky · 1560–2000 they fall back as shooting stars onto the target
 * (each falls 300 ms; the last and biggest lands at 2000) · 2000 a soft-gold nova, rays, a flare and rings ·
 * 2070–2780 motes of light drift back to the attacker and gather into a green-gold healing glow with rising sparkles ·
 * nothing left by 2800.
 */
import { Group, Vector3 } from 'three/webgpu';
import type { Mesh } from 'three/webgpu';
import { PH, alphaOf, beamBetween, easeIn, easeOut, easeOutBack, env, recipe, rng, seg } from '../signatureKit.js';
import type { SigCtx, SigEffect, SigKit } from '../signatureKit.js';
import { grow, growFlat } from './parts.js';

const GOLD = '#f4d27a';
const PALE = '#fff6d8';
const STARS = 7;
const RAYS = 10;
const LINKS: readonly (readonly [number, number])[] = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 0], [1, 4]];
const fallAt = (i: number): number => (i === STARS - 1 ? 1700 : 1560 + 20 * i);
const landAt = (i: number): number => fallAt(i) + 300;

const NOVA = recipe('sig_miracle_nova', [
  PH({ motion: 'burst', count: 160, color: '#fff0c0', color2: GOLD, shape: 'star', speed: 5, lifeMs: 600, size: 0.16, intensity: 2.6 }),
], 1);
const MOTES = recipe('sig_miracle_motes', [
  PH({ motion: 'drain', count: 90, color: '#fff2b0', color2: '#b8f08a', shape: 'star', speed: 0, lifeMs: 620, spreadMs: 420, radius: 0.6, size: 0.12, intensity: 2.4 }),
], 0.3);
const HEAL = recipe('sig_miracle_heal', [
  PH({ anchor: 'from', motion: 'rise', count: 90, color: '#c8f48a', color2: '#fff2b0', shape: 'star', gravity: -2, speed: 1, lifeMs: 800, spreadMs: 300, radius: 0.6, size: 0.12, intensity: 2.2 }),
], 0.4);
const TWINKLE = recipe('sig_miracle_twinkle', [
  PH({ motion: 'burst', count: 18, color: PALE, color2: GOLD, shape: 'star', speed: 2.6, lifeMs: 260, size: 0.12, intensity: 2.6 }),
], 0.5);

interface Star { readonly gem: Mesh; readonly glow: Mesh; readonly trail: Mesh; readonly home: Vector3; readonly sky: Vector3; readonly hit: Vector3; readonly pos: Vector3 }

export class MiracleEffect implements SigEffect {
  readonly id = 'miracle';
  readonly totalMs = 3100;
  readonly root = new Group();
  private readonly halo: Mesh;
  private readonly haloInner: Mesh;
  private readonly stars: Star[] = [];
  private readonly lines: Mesh[] = [];
  private readonly nova: Mesh;
  private readonly novaHaze: Mesh;
  private readonly flare: Mesh;
  private readonly rings: Mesh[] = [];
  private readonly rays: Mesh[] = [];
  private readonly rayDirs: Vector3[] = [];
  private readonly ground: Mesh;
  private readonly heal: Mesh;
  private readonly healRing: Mesh;
  private s = 1; private sa = 1;

  constructor(k: SigKit) {
    this.root.name = 'ewa:signature:miracle';
    this.halo = k.glowMesh(k.ring, 'miracle:halo', GOLD, 3.2, 0.2);
    this.haloInner = k.glowMesh(k.ringThin, 'miracle:halo-inner', PALE, 3.4, 0);
    for (let i = 0; i < STARS; i++) {
      const gem = k.solidMesh(k.gem, `miracle:star:${i}`, '#fff2c0', 1.6, GOLD, 4);
      const glow = k.glowMesh(k.ball, `miracle:star-glow:${i}`, GOLD, 2.4, 0.9);
      const trail = k.glowMesh(k.beam, `miracle:star-trail:${i}`, PALE, 2.8, 0.4);
      this.stars.push({ gem, glow, trail, home: new Vector3(), sky: new Vector3(), hit: new Vector3(), pos: new Vector3() });
      this.root.add(gem, glow, trail);
    }
    for (let i = 0; i < LINKS.length; i++) this.lines.push(k.glowMesh(k.beam, `miracle:line:${i}`, PALE, 2.6, 0.2));
    this.nova = k.glowMesh(k.ball, 'miracle:nova', '#fff6d8', 2.4, 0.6);
    this.novaHaze = k.glowMesh(k.ball, 'miracle:nova-haze', GOLD, 1.6, 0.9);
    this.flare = k.glowMesh(k.box, 'miracle:flare', PALE, 3.4, 0);
    for (let i = 0; i < 2; i++) this.rings.push(k.glowMesh(k.ring, `miracle:ring:${i}`, i === 0 ? GOLD : PALE, 3, 0.2));
    for (let i = 0; i < RAYS; i++) { this.rays.push(k.glowMesh(k.beam, `miracle:ray:${i}`, i % 2 === 0 ? PALE : GOLD, 3, 0.3)); this.rayDirs.push(new Vector3()); }
    this.ground = k.glowMesh(k.ring, 'miracle:ground', GOLD, 2.4, 0);
    this.heal = k.glowMesh(k.ball, 'miracle:heal', '#b8f08a', 1.8, 1);
    this.healRing = k.glowMesh(k.ring, 'miracle:heal-ring', '#d8f8a0', 2.6, 0);
    this.root.add(this.halo, this.haloInner, ...this.lines, this.nova, this.novaHaze, this.flare, ...this.rings, ...this.rays, this.ground, this.heal, this.healRing);
    this.root.visible = false;
  }

  begin(c: SigCtx): void {
    this.s = Math.min(3.2, Math.max(1.4, c.dH));
    this.sa = Math.min(3.5, Math.max(0.9, c.aH));
    const sa = this.sa; const s = this.s;
    this.halo.position.copy(c.aFeet).setY(c.aFeet.y + c.aH + 0.12 * sa);
    this.halo.rotation.set(-Math.PI / 2, 0, 0);
    this.haloInner.position.copy(this.halo.position);
    this.haloInner.rotation.copy(this.halo.rotation);
    const r = rng(0x3a1c);
    const R = Math.max(0.9 * sa, c.aW * 0.9, 0.9);
    for (let i = 0; i < STARS; i++) {
      const st = this.stars[i]!;
      // an irregular ring round the attacker, flattened so it stays clear of the name plate above it
      const a = (i / STARS) * Math.PI * 2 + 0.4 + (r() - 0.5) * 0.35;
      st.home.copy(c.a).addScaledVector(c.camR, Math.cos(a) * R * (0.85 + 0.3 * r())).addScaledVector(c.camU, Math.sin(a) * R * (0.4 + 0.2 * r()));
      st.sky.copy(c.dFeet).setY(c.dFeet.y + c.dH + 3.2 * s).addScaledVector(c.camR, (r() - 0.5) * 2.2 * s).addScaledVector(c.dir, -(0.5 + r()) * s);
      st.hit.copy(c.d).addScaledVector(c.camR, (r() - 0.5) * 0.6 * c.dW).addScaledVector(c.camU, (r() - 0.5) * 0.5 * c.dH);
      if (i === STARS - 1) st.hit.copy(c.d);
    }
    for (let i = 0; i < RAYS; i++) {
      const a = (i / RAYS) * Math.PI * 2 + r() * 0.4;
      this.rayDirs[i]!.copy(c.camR).multiplyScalar(Math.cos(a)).addScaledVector(c.camU, Math.sin(a)).addScaledVector(c.camF, (r() - 0.5) * 0.5).normalize();
    }
    for (const m of [this.nova, this.novaHaze, this.flare]) m.position.copy(c.d);
    this.flare.lookAt(_t.copy(c.d).sub(c.camF));
    for (const m of this.rings) { m.position.copy(c.d); m.lookAt(c.camPos); }
    this.ground.position.copy(c.dFeet).setY(c.dFeet.y + 0.04);
    this.ground.rotation.set(-Math.PI / 2, 0, 0);
    this.heal.position.copy(c.a);
    this.healRing.position.copy(c.aFeet).setY(c.aFeet.y + 0.05);
    this.healRing.rotation.set(-Math.PI / 2, 0, 0);
    this.root.visible = true;
  }

  frame(t: number, prev: number, c: SigCtx): void {
    const s = this.s; const sa = this.sa;
    const at = (x: number): boolean => prev < x && t >= x;
    // the halo opens over the attacker
    {
      const k = easeOutBack(seg(t, 1100, 1300));
      const a = env(t, 1100, 1180, 1900, 2150);
      const R = Math.max(0.3 * sa, c.aW * 0.35) * k;
      this.halo.scale.set(Math.max(1e-4, R), Math.max(1e-4, R), 0.5);
      this.haloInner.scale.set(Math.max(1e-4, R * 0.78), Math.max(1e-4, R * 0.78), 1);
      this.halo.position.y = c.aFeet.y + c.aH + 0.12 * sa + 0.03 * sa * Math.sin(t * 0.006);
      this.haloInner.position.y = this.halo.position.y;
      alphaOf(this.halo, a);
      alphaOf(this.haloInner, a * 0.8);
    }
    // the stars: light up (1150 + 50·i), thrown up at 1560, fall from 1560 + 20·i for 300 ms
    for (let i = 0; i < STARS; i++) {
      const st = this.stars[i]!;
      const lit = seg(t, 1150 + 50 * i, 1250 + 50 * i);
      const f0 = fallAt(i); const f1 = landAt(i);
      const big = i === STARS - 1 ? 1.8 : 1;
      let r = Math.max(0.09 * sa, 0.11) * easeOutBack(lit) * (1 + 0.15 * Math.sin(t * 0.02 + i));
      let trail = 0;
      if (t < 1560) st.pos.copy(st.home);
      else if (t < f0) { const u = easeIn(seg(t, 1560, f0)); st.pos.copy(st.home).lerp(st.sky, u); r *= 1 - 0.5 * u; trail = u; }
      else if (t < f1) {
        const u = easeIn(seg(t, f0, f1));
        st.pos.copy(st.sky).lerp(st.hit, u);
        r = 0.07 * s * big;
        trail = 1;
      }
      const live = t >= 1150 + 50 * i && t < f1;
      st.gem.visible = live;
      if (live) {
        st.gem.position.copy(st.pos);
        st.gem.scale.set(r, r * 1.3, r);
        st.gem.rotation.y = t * 0.004 + i;
        st.glow.position.copy(st.pos);
        st.glow.scale.setScalar(Math.max(1e-4, r * 2.4));
      }
      alphaOf(st.glow, live ? 0.3 * lit : 0);
      if (live && trail > 0) {
        _a.copy(t < f0 ? st.home : st.sky).lerp(st.pos, 0.6);
        beamBetween(st.trail, _a, st.pos, r * 0.35, 1);
        alphaOf(st.trail, 0.8 * trail);
      } else alphaOf(st.trail, 0);
      if (at(f1)) c.burst(TWINKLE, st.hit, 260);
    }
    // the constellation's lines draw in 1300–1450, break as the stars leave
    for (let i = 0; i < LINKS.length; i++) {
      const [p, q] = LINKS[i]!;
      const k = seg(t, 1300 + i * 20, 1420 + i * 20);
      const a = env(t, 1300 + i * 20, 1360 + i * 20, 1520, 1580);
      if (a <= 0) { alphaOf(this.lines[i]!, 0); continue; }
      _a.copy(this.stars[p]!.pos);
      _b.copy(_a).lerp(this.stars[q]!.pos, k);
      beamBetween(this.lines[i]!, _a, _b, Math.max(0.012 * sa, 0.012), 1);
      alphaOf(this.lines[i]!, 0.75 * a);
    }
    // 2000 the nova
    if (at(2000)) c.burst(NOVA, c.d, 800);
    grow(this.nova, t, 2000, 2280, 0.15 * s, 0.42 * s, 0.5);
    grow(this.novaHaze, t, 2000, 2420, 0.25 * s, 0.7 * s, 0.25);
    {
      const k = seg(t, 2000, 2260);
      this.flare.scale.set(Math.max(1e-4, 2.2 * s * easeOut(k)), 0.025 * s * (1 - k) + 1e-4, 0.01);
      alphaOf(this.flare, t >= 2000 && k < 1 ? 1 - k : 0);
    }
    grow(this.rings[0]!, t, 2000, 2400, 0.3 * s, 1.1 * s, 0.9);
    grow(this.rings[1]!, t, 2080, 2480, 0.2 * s, 0.95 * s, 0.8);
    growFlat(this.ground, t, 2000, 2500, 0.3 * s, 1.5 * s, 0.8);
    for (let i = 0; i < RAYS; i++) {
      const rk = seg(t, 2000, 2350);
      if (t >= 2000 && rk < 1) {
        _a.copy(c.d).addScaledVector(this.rayDirs[i]!, 0.25 * s * easeOut(rk));
        _b.copy(c.d).addScaledVector(this.rayDirs[i]!, 1.4 * s * easeOut(rk));
        beamBetween(this.rays[i]!, _a, _b, 0.02 * s * (1 - rk), 1);
        alphaOf(this.rays[i]!, 1 - rk);
      } else alphaOf(this.rays[i]!, 0);
    }
    // 2070–2780 motes drift back and the attacker glows green-gold
    if (at(2070)) c.burst(MOTES, c.d, 600);
    if (at(2400)) c.onAttacker(HEAL, 400);
    {
      const a = env(t, 2350, 2500, 2600, 2790);
      this.heal.scale.set(c.aW * 0.6, c.aH * 0.58, c.aW * 0.6);
      alphaOf(this.heal, 0.22 * a);
      growFlat(this.healRing, t, 2380, 2780, 0.2 * sa, Math.max(0.8 * sa, c.aW), 0.9);
    }
  }

  end(): void { this.root.visible = false; }
}

const _t = new Vector3();
const _a = new Vector3();
const _b = new Vector3();
