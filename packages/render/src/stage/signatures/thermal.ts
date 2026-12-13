/**
 * Thermal Shock (kelvyre) in 3D: clock 3200 ms, impact 2100 (the client's sigfx/thermal.module.css).
 * 1100–1800 the white-gold seam down the attacker splits open, embers rise on one side and frost shards turn on the
 * other, while a fire core and an ice core circle each other at its side, faster and faster · 1800 released: the two
 * cores twist into one helix of flame and ice round a white line that races to the target (300 ms), its split head
 * ahead of it · 2100 lands: a split blast (fire on one side, ice on the other), a white seam of light through the
 * target, shards and embers flying apart · 2420 the helix thins out, gone by 2800.
 */
import { ConeGeometry, Group, Vector3 } from 'three/webgpu';
import type { Mesh } from 'three/webgpu';
import { PH, alphaOf, beamBetween, easeIn, easeOut, env, recipe, rng, seg } from '../signatureKit.js';
import type { SigCtx, SigEffect, SigKit } from '../signatureKit.js';
import { grow } from './parts.js';

const FIRE = '#ff7a2a';
const ICE = '#9ad8ff';
const STRAND = 16;
const FROST = 6;
const SHARDS = 8;

const EMBERS = recipe('sig_thermal_embers', [
  PH({ anchor: 'from', motion: 'rise', count: 90, color: '#ff8a2a', color2: '#ffd08a', shape: 'pixel', gravity: -3, speed: 1.2, lifeMs: 700, spreadMs: 600, radius: 0.5, height: 0.05, size: 0.09, intensity: 2.2 }),
], 0.3);
const BLAST = recipe('sig_thermal_blast', [
  PH({ motion: 'burst', count: 130, color: '#ff8a2a', color2: '#ffe0a0', speed: 6, lifeMs: 480, size: 0.15, intensity: 2.8 }),
  PH({ motion: 'burst', count: 110, color: '#bfe8ff', color2: '#ffffff', shape: 'star', speed: 5, lifeMs: 520, size: 0.13, intensity: 2.6 }),
], 1);

export class ThermalEffect implements SigEffect {
  readonly id = 'thermal';
  readonly totalMs = 3200;
  readonly root = new Group();
  private readonly shardGeo = new ConeGeometry(0.5, 1, 4, 1).rotateX(Math.PI / 2);
  private readonly seam: Mesh;
  private readonly seamGlow: Mesh;
  private readonly cores: Mesh[] = [];
  private readonly coreGlow: Mesh[] = [];
  private readonly frost: Mesh[] = [];
  private readonly strands: Mesh[][] = [[], []];
  private readonly line: Mesh;
  private readonly lineHaze: Mesh;
  private readonly heads: Mesh[] = [];
  private readonly halves: Mesh[] = [];
  private readonly halfHaze: Mesh[] = [];
  private readonly split: Mesh;
  private readonly shards: { m: Mesh; dir: Vector3; spin: Vector3; fire: boolean }[] = [];
  private readonly ring: Mesh;
  private readonly side = new Vector3();
  private readonly hand = new Vector3();
  private readonly tip = new Vector3();
  private s = 1; private sa = 1;

  constructor(k: SigKit) {
    this.root.name = 'ewa:signature:thermal';
    this.seam = k.glowMesh(k.rod, 'thermal:seam', '#fff4d8', 4, 0.1);
    this.seamGlow = k.glowMesh(k.rod, 'thermal:seam-glow', '#ffd890', 2.4, 0.6);
    for (let i = 0; i < 2; i++) {
      this.cores.push(k.glowMesh(k.ball, `thermal:core:${i}`, i === 0 ? '#ffd090' : '#e8f8ff', 3.6, 0.25));
      this.coreGlow.push(k.glowMesh(k.ball, `thermal:core-glow:${i}`, i === 0 ? FIRE : ICE, 2.4, 0.9));
      this.heads.push(k.glowMesh(k.cone, `thermal:head:${i}`, i === 0 ? FIRE : ICE, 3.2, 0.4));
      this.halves.push(k.glowMesh(k.ball, `thermal:blast:${i}`, i === 0 ? '#ffb060' : '#d8f4ff', 2.6, 0.5));
      this.halfHaze.push(k.glowMesh(k.ball, `thermal:blast-haze:${i}`, i === 0 ? FIRE : ICE, 1.8, 0.9));
      for (let j = 0; j < STRAND; j++) this.strands[i]!.push(k.glowMesh(k.ball, `thermal:strand:${i}:${j}`, i === 0 ? FIRE : ICE, 3, 0.4));
    }
    for (let i = 0; i < FROST; i++) this.frost.push(k.glowMesh(this.shardGeo, `thermal:frost:${i}`, '#cfefff', 2.6, 0.5));
    this.line = k.glowMesh(k.beam, 'thermal:line', '#ffffff', 4, 0.1);
    this.lineHaze = k.glowMesh(k.beam, 'thermal:line-haze', '#f0e8ff', 1.8, 0.8);
    this.split = k.glowMesh(k.box, 'thermal:split', '#ffffff', 5, 0);
    const r = rng(0x7e43);
    for (let i = 0; i < SHARDS; i++) {
      const fire = i % 2 === 0;
      const m = k.glowMesh(this.shardGeo, `thermal:shard:${i}`, fire ? '#ffa040' : '#cfefff', 2.6, 0.5);
      this.shards.push({ m, dir: new Vector3(0.3 + r(), r() - 0.3, r() - 0.5), spin: new Vector3(r() * 9, r() * 9, r() * 9), fire });
      this.root.add(m);
    }
    this.ring = k.glowMesh(k.ring, 'thermal:ring', '#ffffff', 2.6, 0.2);
    this.root.add(this.seam, this.seamGlow, ...this.cores, ...this.coreGlow, ...this.frost, ...this.strands[0]!, ...this.strands[1]!, this.lineHaze, this.line,
      ...this.heads, ...this.halves, ...this.halfHaze, this.split, this.ring);
    this.root.visible = false;
  }

  begin(c: SigCtx): void {
    this.s = Math.min(3.2, Math.max(1.4, c.dH));
    this.sa = Math.min(3.5, Math.max(0.9, c.aH));
    // the seam: down the front of its body
    this.seam.position.copy(c.aFeet).setY(c.aFeet.y + c.aH * 0.55).addScaledVector(c.camF, -c.aW * 0.42);
    this.seam.rotation.set(0, 0, Math.PI / 2);
    this.seamGlow.position.copy(this.seam.position);
    this.seamGlow.rotation.copy(this.seam.rotation);
    // the cores circle each other at its side, ahead of it
    this.side.copy(c.aFeet).setY(c.aFeet.y + c.aH * 0.5).addScaledVector(c.right, -c.aW * 0.5).addScaledVector(c.dir, c.aW * 0.35);
    this.hand.copy(this.side);
    this.tip.copy(c.d).addScaledVector(c.dir, -0.1 * this.s);
    for (const sh of this.shards) {
      // fire shards fly off to the camera's left, ice to its right
      const sgn = sh.fire ? -1 : 1;
      _a.copy(c.camR).multiplyScalar(sgn * sh.dir.x).addScaledVector(c.camU, sh.dir.y).addScaledVector(c.camF, sh.dir.z * 0.5);
      sh.dir.copy(_a).normalize();
    }
    for (let i = 0; i < 2; i++) {
      const sgn = i === 0 ? -1 : 1;
      this.halves[i]!.position.copy(c.d).addScaledVector(c.camR, sgn * 0.22 * this.s);
      this.halfHaze[i]!.position.copy(this.halves[i]!.position);
    }
    this.split.position.copy(c.d);
    this.split.lookAt(_a.copy(c.d).sub(c.camF));
    this.ring.position.copy(c.d); this.ring.lookAt(c.camPos);
    this.root.visible = true;
  }

  frame(t: number, prev: number, c: SigCtx): void {
    const s = this.s; const sa = this.sa;
    const at = (x: number): boolean => prev < x && t >= x;
    if (at(1100)) c.onAttacker(EMBERS, 700);
    // the seam opens 1100–1800, flares at the release, closes by 2000
    {
      const open = easeOut(seg(t, 1100, 1800));
      const a = env(t, 1100, 1200, 1820, 2000);
      this.seam.scale.set(Math.max(1e-4, c.aH * 0.32), 0.008 * sa, 0.008 * sa);
      this.seamGlow.scale.set(Math.max(1e-4, c.aH * 0.34), (0.015 + 0.05 * open) * sa, (0.015 + 0.05 * open) * sa);
      alphaOf(this.seam, a);
      alphaOf(this.seamGlow, 0.6 * a);
    }
    // the cores circle each other faster and faster (1100–1800), then become the helix
    const spin = 0.004 * (t - 1100) + 0.000006 * Math.max(0, t - 1100) ** 2;
    for (let i = 0; i < 2; i++) {
      const a = spin + i * Math.PI;
      const r = 0.2 * sa * (1 - 0.4 * seg(t, 1600, 1800));
      const p = _a.copy(this.side).addScaledVector(c.camR, Math.cos(a) * r).addScaledVector(c.camF, Math.sin(a) * r * 0.7).addScaledVector(c.camU, Math.sin(a) * r * 0.25);
      const size = 0.065 * sa * easeOut(seg(t, 1100, 1300));
      const live = t >= 1100 && t < 1820;
      this.cores[i]!.position.copy(p); this.cores[i]!.scale.setScalar(Math.max(1e-4, size));
      this.coreGlow[i]!.position.copy(p); this.coreGlow[i]!.scale.setScalar(Math.max(1e-4, size * 2.2));
      alphaOf(this.cores[i]!, live ? 1 : 0);
      alphaOf(this.coreGlow[i]!, live ? 0.4 : 0);
    }
    // frost shards turn on the ice side of it
    for (let i = 0; i < FROST; i++) {
      const m = this.frost[i]!;
      const a = (i / FROST) * Math.PI * 2 + t * 0.002;
      const on = env(t, 1150, 1300, 1700, 1850);
      if (on <= 0) { alphaOf(m, 0); continue; }
      m.position.copy(c.aFeet).setY(c.aFeet.y + c.aH * (0.35 + 0.1 * Math.sin(a * 2))).addScaledVector(c.right, c.aW * 0.55).addScaledVector(c.camR, Math.cos(a) * 0.25 * sa).addScaledVector(c.camF, Math.sin(a) * 0.25 * sa);
      m.rotation.set(t * 0.003 + i, t * 0.002, i);
      m.scale.set(0.05 * sa, 0.03 * sa, 0.12 * sa);
      alphaOf(m, on);
    }
    // the helix: 1800 → 2100 its head races to the target; thins from 2420, gone by 2800
    {
      const go = easeIn(seg(t, 1800, 2100)) * 0.6 + seg(t, 1800, 2100) * 0.4;
      _h.copy(this.hand).lerp(this.tip, go);
      const thin = 1 - seg(t, 2420, 2800);
      const live = t >= 1800 && thin > 0;
      const R = 0.12 * sa * thin;
      if (live) {
        beamBetween(this.line, this.hand, _h, 0.018 * sa * thin, 1);
        beamBetween(this.lineHaze, this.hand, _h, 0.06 * sa * thin, 1);
      }
      alphaOf(this.line, live ? 1 : 0);
      alphaOf(this.lineHaze, live ? 0.35 : 0);
      const L = this.hand.distanceTo(_h);
      const turns = Math.max(1, (L / Math.max(0.3, 0.9 * sa)) * 2);
      for (let i = 0; i < 2; i++) {
        for (let j = 0; j < STRAND; j++) {
          const m = this.strands[i]![j]!;
          if (!live) { alphaOf(m, 0); continue; }
          const u = (j + 0.5) / STRAND;
          const a = u * turns * Math.PI * 2 - t * 0.02 + i * Math.PI;
          m.position.copy(this.hand).lerp(_h, u).addScaledVector(c.camU, Math.cos(a) * R).addScaledVector(c.camF, Math.sin(a) * R);
          m.scale.setScalar(Math.max(1e-4, 0.045 * sa * thin * (0.6 + 0.4 * u)));
          alphaOf(m, 0.9);
        }
        // the split head: two cones ahead, one of each element
        const h = this.heads[i]!;
        const on = t >= 1800 && t < 2110;
        if (on) {
          h.position.copy(_h).addScaledVector(c.camU, (i === 0 ? 1 : -1) * 0.06 * sa);
          h.lookAt(_a.copy(_h).add(_b.copy(this.tip).sub(this.hand)));
          h.scale.set(0.07 * sa, 0.07 * sa, 0.24 * sa);
        }
        alphaOf(h, on ? 1 : 0);
      }
    }
    // 2100 the split blast
    if (at(2100)) c.burst(BLAST, this.tip, 900);
    for (let i = 0; i < 2; i++) {
      grow(this.halves[i]!, t, 2100, 2400, 0.15 * s, 0.5 * s, 0.7);
      grow(this.halfHaze[i]!, t, 2100, 2550, 0.25 * s, 0.85 * s, 0.4);
    }
    {
      const a = env(t, 2100, 2130, 2300, 2500);
      this.split.scale.set(0.016 * s, Math.max(1e-4, 1.5 * s * easeOut(seg(t, 2100, 2160))), 0.01);
      alphaOf(this.split, a);
    }
    grow(this.ring, t, 2100, 2450, 0.3 * s, 1.3 * s, 0.9);
    for (const sh of this.shards) {
      const k = seg(t, 2100, 2650);
      const on = t >= 2100 && k < 1;
      sh.m.visible = on;
      if (!on) continue;
      sh.m.position.copy(this.tip).addScaledVector(sh.dir, s * (0.15 + 1.4 * easeOut(k)));
      sh.m.position.y -= 0.9 * k * k;
      sh.m.rotation.set(sh.spin.x * k, sh.spin.y * k, sh.spin.z * k);
      sh.m.scale.set(0.08 * s, 0.05 * s, 0.17 * s);
      alphaOf(sh.m, 1 - k);
    }
  }

  end(): void { this.root.visible = false; }

  dispose(): void { this.shardGeo.dispose(); }
}

const _a = new Vector3();
const _b = new Vector3();
const _h = new Vector3();
