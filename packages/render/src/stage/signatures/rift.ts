/**
 * Rift Collapse (voidraxis) in 3D: clock 3000 ms, impact 1900 (the client's sigfx/rift.module.css).
 * 1100–1350 space cracks round the attacker like broken glass (staggered) · 1490–1600 a crack runs along the ground to
 * the target · 1540 a vertical rift tears open in front of the target as a hairline, 1620–1830 widens: a jagged lens,
 * black inside with stars, violet light pouring from its edges · 1810–1900 an implosion ring closes · 1850–1900 the
 * rift slams shut into a white seam · 1900 a burst and a shatter web · the space round the target falls apart into
 * glass shards that drift and fade by 2640.
 */
import { ConeGeometry, ExtrudeGeometry, Group, Shape, Vector3 } from 'three/webgpu';
import type { Mesh } from 'three/webgpu';
import { PH, alphaOf, easeIn, easeOut, env, lerp, recipe, rng, seg } from '../signatureKit.js';
import type { SigCtx, SigEffect, SigKit } from '../signatureKit.js';
import { Bolt } from './parts.js';

const VIOLET = '#b04aff';
const CYAN = '#5af0ff';
const CRACKS = 6;
const WEB = 8;
const STARS = 9;
const SHARDS = 12;

/** A tall jagged lens in XY (half-width 1 at the middle, half-height 1), extruded thinly along z. */
function lensGeometry(): ExtrudeGeometry {
  const sh = new Shape();
  const N = 9;
  const pts: [number, number][] = [];
  for (let i = 0; i <= N; i++) {
    const y = 1 - (2 * i) / N;
    const w = Math.sqrt(Math.max(0, 1 - y * y)) * (i % 2 === 0 ? 1 : 0.72);
    pts.push([w, y]);
  }
  for (let i = N - 1; i >= 1; i--) {
    const y = 1 - (2 * i) / N;
    const w = Math.sqrt(Math.max(0, 1 - y * y)) * (i % 2 === 1 ? 1 : 0.72);
    pts.push([-w, y]);
  }
  sh.moveTo(pts[0]![0], pts[0]![1]);
  for (const [x, y] of pts.slice(1)) sh.lineTo(x, y);
  sh.closePath();
  return new ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: false }).translate(0, 0, -0.025);
}

const BURST = recipe('sig_rift_burst', [
  PH({ motion: 'burst', count: 170, color: '#e0b0ff', color2: CYAN, shape: 'streak', speed: 6, lifeMs: 420, size: 0.13, intensity: 2.8 }),
  PH({ motion: 'burst', count: 60, color: '#d8c8ff', color2: '#6a3aa0', shape: 'pixel', speed: 2.2, drag: 1.2, lifeMs: 900, size: 0.1, intensity: 1.8 }),
], 1);

export class RiftEffect implements SigEffect {
  readonly id = 'rift';
  readonly totalMs = 3000;
  readonly root = new Group();
  private readonly lensGeo = lensGeometry();
  private readonly shardGeo = new ConeGeometry(0.5, 1, 3, 1).rotateX(Math.PI / 2);
  private readonly cracks: Bolt[] = [];
  private readonly crackEnds: Vector3[] = [];
  private readonly crackStarts: Vector3[] = [];
  private readonly runner: Bolt;
  private readonly rift = new Group();
  private readonly void: Mesh;
  private readonly edge: Mesh;
  private readonly spill: Mesh;
  private readonly stars: Mesh[] = [];
  private readonly seam: Mesh;
  private readonly implode: Mesh;
  private readonly web: Bolt[] = [];
  private readonly webDirs: Vector3[] = [];
  private readonly shards: { m: Mesh; at: Vector3; drift: Vector3; spin: Vector3 }[] = [];
  private readonly at = new Vector3();
  private readonly runFrom = new Vector3();
  private readonly runTo = new Vector3();
  private s = 1; private sa = 1;

  constructor(k: SigKit) {
    this.root.name = 'ewa:signature:rift';
    for (let i = 0; i < CRACKS; i++) {
      const b = new Bolt(k, `rift:crack:${i}`, i % 2 === 0 ? '#e8d0ff' : VIOLET, 3.2, 4);
      this.cracks.push(b); this.crackEnds.push(new Vector3()); this.crackStarts.push(new Vector3());
      this.root.add(...b.segs);
    }
    this.runner = new Bolt(k, 'rift:run', '#e8d0ff', 3.4, 8);
    this.root.add(...this.runner.segs);
    this.void = k.solidMesh(this.lensGeo, 'rift:void', '#020008', 1, '#3a0a60', 1.6);
    this.edge = k.glowMesh(this.lensGeo, 'rift:edge', VIOLET, 3.2, 0.85);
    this.edge.scale.set(1.18, 1.04, 3);
    this.spill = k.glowMesh(k.ball, 'rift:spill', VIOLET, 1.6, 1);
    const r = rng(0x41f7);
    for (let i = 0; i < STARS; i++) {
      const st = k.glowMesh(k.ball, `rift:star:${i}`, i % 3 === 0 ? CYAN : '#ffffff', 3.6, 0);
      st.position.set((r() - 0.5) * 0.9, (r() - 0.5) * 1.5, 0.06);
      st.scale.setScalar(0.03 + r() * 0.03);
      this.stars.push(st);
    }
    this.rift.add(this.void, this.edge, ...this.stars);
    this.seam = k.glowMesh(k.box, 'rift:seam', '#ffffff', 5, 0);
    this.implode = k.glowMesh(k.ring, 'rift:implode', CYAN, 3, 0.2);
    for (let i = 0; i < WEB; i++) { const b = new Bolt(k, `rift:web:${i}`, i % 2 === 0 ? '#f0e0ff' : VIOLET, 3.2, 4); this.web.push(b); this.webDirs.push(new Vector3()); this.root.add(...b.segs); }
    for (let i = 0; i < SHARDS; i++) {
      const m = k.glowMesh(this.shardGeo, `rift:shard:${i}`, i % 2 === 0 ? '#d8c8ff' : VIOLET, 2.2, 0.75);
      this.shards.push({ m, at: new Vector3(), drift: new Vector3(), spin: new Vector3(r() * 6, r() * 6, r() * 6) });
      this.root.add(m);
    }
    this.root.add(this.rift, this.spill, this.seam, this.implode);
    this.root.visible = false;
  }

  begin(c: SigCtx): void {
    this.s = Math.min(3.2, Math.max(1.4, c.dH));
    this.sa = Math.min(3.5, Math.max(0.9, c.aH));
    const sa = this.sa; const s = this.s;
    const r = rng(0x9c1d);
    const R = Math.max(0.3 * sa, c.aW * 0.42);
    for (let i = 0; i < CRACKS; i++) {
      const a = (i / CRACKS) * Math.PI * 2 + r() * 0.5;
      this.crackStarts[i]!.copy(c.a).addScaledVector(c.camR, Math.cos(a) * R * 0.8).addScaledVector(c.camU, Math.sin(a) * R * 0.8 * 0.9);
      this.crackEnds[i]!.copy(this.crackStarts[i]!).addScaledVector(c.camR, Math.cos(a + 0.4) * R * 0.45).addScaledVector(c.camU, Math.sin(a + 0.4) * R * 0.45);
    }
    this.runFrom.copy(c.aFeet).addScaledVector(c.dir, c.aW * 0.4).setY(c.aFeet.y + 0.05);
    this.runTo.copy(c.dFeet).setY(c.dFeet.y + 0.05);
    this.at.copy(c.d).addScaledVector(c.camF, -Math.max(0.35, c.dW * 0.6));
    this.rift.position.copy(this.at);
    this.rift.lookAt(c.camPos);
    this.spill.position.copy(this.at);
    this.seam.position.copy(this.at);
    this.seam.quaternion.copy(this.rift.quaternion);
    this.implode.position.copy(this.at); this.implode.lookAt(c.camPos);
    for (let i = 0; i < WEB; i++) {
      const a = (i / WEB) * Math.PI * 2 + r() * 0.4;
      this.webDirs[i]!.copy(c.camR).multiplyScalar(Math.cos(a)).addScaledVector(c.camU, Math.sin(a));
    }
    for (const sh of this.shards) {
      sh.at.copy(this.at).addScaledVector(c.camR, (r() - 0.5) * 1.6 * s).addScaledVector(c.camU, (r() - 0.5) * 1.4 * s).addScaledVector(c.camF, (r() - 0.5) * 0.5 * s);
      sh.drift.copy(sh.at).sub(this.at).normalize().multiplyScalar(0.4 * s).add(_t.set(0, -0.35 * s, 0));
    }
    this.root.visible = true;
  }

  frame(t: number, prev: number, c: SigCtx): void {
    const s = this.s; const sa = this.sa;
    const at = (x: number): boolean => prev < x && t >= x;
    // the cracks round the attacker (staggered 1100 + 40·i), each drawn in 80 ms, fading 1600–1800
    for (let i = 0; i < CRACKS; i++) {
      const t0 = 1100 + 40 * i;
      const k = easeOut(seg(t, t0, t0 + 80));
      const a = env(t, t0, t0 + 40, 1600, 1800);
      if (a <= 0) { this.cracks[i]!.hide(); continue; }
      _a.copy(this.crackStarts[i]!).lerp(this.crackEnds[i]!, k);
      this.cracks[i]!.set(this.crackStarts[i]!, _a, c.camR, c.camU, i * 13, 0.04 * sa, 0.007 * sa, a);
    }
    // the crack along the ground 1490–1600
    {
      const k = seg(t, 1490, 1600);
      const a = env(t, 1490, 1510, 1800, 1950);
      if (a > 0) {
        _a.copy(this.runFrom).lerp(this.runTo, easeOut(k));
        this.runner.set(this.runFrom, _a, c.right, _u.set(0, 0, 0), 77, 0.12 * s, 0.012 * s, a);
      } else this.runner.hide();
    }
    // the rift: hairline 1540, widens 1620–1830, slams shut 1850–1900
    {
      const open = lerp(0.015, 1, easeOut(seg(t, 1620, 1830)));
      const shut = easeIn(seg(t, 1850, 1900));
      const w = 0.36 * s * open * (1 - shut);
      const h = 0.85 * s * lerp(0.6, 1, seg(t, 1540, 1620));
      const live = t >= 1540 && t < 1900;
      this.rift.visible = live && w > 1e-3;
      this.rift.scale.set(Math.max(1e-4, w), h, 1);
      alphaOf(this.edge, 0.9 + 0.1 * Math.sin(t * 0.04));
      for (let i = 0; i < STARS; i++) alphaOf(this.stars[i]!, open > 0.3 ? 0.6 + 0.4 * Math.sin(t * 0.02 + i * 2.1) : 0);
      this.spill.scale.set(Math.max(1e-4, w * 2.2), h * 1.25, Math.max(1e-4, w * 1.2));
      alphaOf(this.spill, live ? 0.2 * open * (1 - shut) : 0);
      // the seam: a white line where it shut, 1850–2050
      const sk = env(t, 1850, 1890, 1950, 2080);
      this.seam.scale.set(0.012 * s, h * 1.05 * (sk > 0 ? 1 : 0) + 1e-4, 0.01);
      alphaOf(this.seam, sk);
    }
    // the implosion ring closes 1810–1900
    {
      const k = seg(t, 1810, 1900);
      this.implode.scale.setScalar(Math.max(1e-4, lerp(1.6, 0.1, easeIn(k)) * s));
      alphaOf(this.implode, t >= 1810 && t < 1900 ? 0.4 + 0.6 * k : 0);
    }
    if (at(1900)) c.burst(BURST, this.at, 900);
    // the shatter web 1900–2300
    for (let i = 0; i < WEB; i++) {
      const k = easeOut(seg(t, 1900, 1960));
      const a = env(t, 1900, 1920, 2150, 2400);
      if (a <= 0) { this.web[i]!.hide(); continue; }
      _a.copy(this.at).addScaledVector(this.webDirs[i]!, 0.1 * s);
      _b.copy(this.at).addScaledVector(this.webDirs[i]!, lerp(0.1, 1.15, k) * s);
      this.web[i]!.set(_a, _b, c.camR, c.camU, i * 31, 0.08 * s, 0.01 * s, a);
    }
    // the glass shards drift and fade 1920–2640
    for (const sh of this.shards) {
      const k = seg(t, 1920, 2640);
      const on = t >= 1920 && k < 1;
      sh.m.visible = on;
      if (!on) continue;
      sh.m.position.copy(sh.at).addScaledVector(sh.drift, easeOut(k));
      sh.m.rotation.set(sh.spin.x * k, sh.spin.y * k, sh.spin.z * k);
      sh.m.scale.set(0.12 * s, 0.07 * s, 0.2 * s);
      alphaOf(sh.m, 0.85 * (1 - k));
    }
  }

  end(): void { this.root.visible = false; }

  dispose(): void { this.lensGeo.dispose(); this.shardGeo.dispose(); }
}

const _t = new Vector3();
const _a = new Vector3();
const _b = new Vector3();
const _u = new Vector3();
