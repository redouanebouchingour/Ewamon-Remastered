/**
 * Bankai Sever (bankaiser) in 3D: clock 2900 ms, impact 1740 (the client's sigfx/bankai.module.css).
 * 1050–1250 black spiritual pressure rises round the attacker: a pillar of black flame tongues with steel edges ·
 * 1300–1420 the red line on its armour ignites · 1520 a glint runs up the blade · 1620 the flash-step: afterimages
 * along the line and a white speed line reaching the target at 1680 · a beat of stillness · 1740 the first cut, 1765
 * the second (a cross of razor-thin white-and-red blade light) · 1790–2050 they flare and split open red, black spirit
 * fragments scatter · gone by 2300; ash drifts till 2500.
 */
import { ConeGeometry, Group, Vector3 } from 'three/webgpu';
import type { Mesh } from 'three/webgpu';
import { PH, alphaOf, beamBetween, easeOut, lerp, pulse, recipe, rng, seg } from '../signatureKit.js';
import type { SigCtx, SigEffect, SigKit } from '../signatureKit.js';
import { grow } from './parts.js';

const STEEL = '#c8d4e0';
const RED = '#ff2a3a';
const TONGUES = 14;
const GHOSTS = 4;
const SHARDS = 10;

const ASH = recipe('sig_bankai_ash', [
  PH({ motion: 'rise', count: 70, color: '#6a6e78', color2: '#2a2c32', shape: 'pixel', gravity: -0.8, speed: 0.6, lifeMs: 900, spreadMs: 300, radius: 0.7, size: 0.08, intensity: 1 }),
  PH({ motion: 'burst', count: 120, color: '#ff4a5a', color2: '#ffffff', shape: 'streak', speed: 6, lifeMs: 300, size: 0.12, intensity: 2.6 }),
], 1);

interface Cut { readonly core: Mesh; readonly glow: Mesh; readonly upper: Mesh; readonly lower: Mesh; readonly a: Vector3; readonly b: Vector3; readonly n: Vector3 }

export class BankaiEffect implements SigEffect {
  readonly id = 'bankai';
  readonly totalMs = 2900;
  readonly root = new Group();
  private readonly tongueGeo = new ConeGeometry(0.5, 1, 7, 1).translate(0, 0.5, 0);
  private readonly shardGeo = new ConeGeometry(0.5, 1, 3, 1).rotateX(Math.PI / 2);
  private readonly tongues: Mesh[] = [];
  private readonly tongueSeed: number[] = [];
  private readonly redLine: Mesh;
  private readonly glint: Mesh;
  private readonly glintStar: Mesh;
  private readonly ghosts: Mesh[] = [];
  private readonly speed: Mesh;
  private readonly cuts: Cut[] = [];
  private readonly shards: { m: Mesh; dir: Vector3; spin: Vector3 }[] = [];
  private readonly flash: Mesh;
  private readonly bladeA = new Vector3();
  private readonly bladeB = new Vector3();
  private s = 1; private sa = 1;

  constructor(k: SigKit) {
    this.root.name = 'ewa:signature:bankai';
    const r = rng(0xba4c);
    for (let i = 0; i < TONGUES; i++) {
      this.tongues.push(k.solidMesh(this.tongueGeo, `bankai:pressure:${i}`, '#020203', 1, '#5a6470', 1.1));
      this.tongueSeed.push(r() * 10);
    }
    this.redLine = k.glowMesh(k.rod, 'bankai:red-line', RED, 3.6, 0.2);
    this.glint = k.glowMesh(k.ball, 'bankai:glint', '#ffffff', 4, 0.2);
    this.glintStar = k.glowMesh(k.box, 'bankai:glint-star', '#ffffff', 4, 0);
    for (let i = 0; i < GHOSTS; i++) this.ghosts.push(k.glowMesh(k.capsule, `bankai:afterimage:${i}`, STEEL, 0.9, 1));
    this.speed = k.glowMesh(k.beam, 'bankai:speed', '#ffffff', 3.6, 0.1);
    for (let i = 0; i < 2; i++) {
      const core = k.glowMesh(k.beam, `bankai:cut:${i}`, '#ffffff', 5, 0);
      const glow = k.glowMesh(k.beam, `bankai:cut-glow:${i}`, RED, 3.2, 0.3);
      const upper = k.glowMesh(k.beam, `bankai:split-a:${i}`, RED, 3, 0.2);
      const lower = k.glowMesh(k.beam, `bankai:split-b:${i}`, RED, 3, 0.2);
      this.cuts.push({ core, glow, upper, lower, a: new Vector3(), b: new Vector3(), n: new Vector3() });
      this.root.add(glow, core, upper, lower);
    }
    for (let i = 0; i < SHARDS; i++) {
      const m = k.solidMesh(this.shardGeo, `bankai:fragment:${i}`, '#060708', 1, i % 3 === 0 ? RED : STEEL, 3);
      const a = r() * Math.PI * 2;
      this.shards.push({ m, dir: new Vector3(Math.cos(a), Math.sin(a), r() - 0.5), spin: new Vector3(r() * 12, r() * 12, r() * 12) });
      this.root.add(m);
    }
    this.flash = k.glowMesh(k.ball, 'bankai:flash', '#ffd0d4', 2.4, 0.7);
    this.root.add(...this.tongues, this.redLine, this.glint, this.glintStar, ...this.ghosts, this.speed, this.flash);
    this.root.visible = false;
  }

  begin(c: SigCtx): void {
    this.s = Math.min(3.2, Math.max(1.4, c.dH));
    this.sa = Math.min(3.5, Math.max(0.9, c.aH));
    const sa = this.sa; const s = this.s;
    const R = Math.max(0.28 * sa, c.aW * 0.42);
    for (let i = 0; i < TONGUES; i++) {
      const a = (i / TONGUES) * Math.PI * 2 + this.tongueSeed[i]! * 0.1;
      this.tongues[i]!.position.set(c.aFeet.x + Math.cos(a) * R, c.aFeet.y, c.aFeet.z + Math.sin(a) * R);
      this.tongues[i]!.rotation.set(Math.sin(a) * 0.15, 0, -Math.cos(a) * 0.15);
    }
    // the blade: at its side, pointing up and out
    this.bladeA.copy(c.aFeet).setY(c.aFeet.y + c.aH * 0.3).addScaledVector(c.right, c.aW * 0.55);
    this.bladeB.copy(this.bladeA).setY(this.bladeA.y + c.aH * 0.75).addScaledVector(c.right, c.aW * 0.2);
    // the afterimages: along the line, upright capsules the attacker's height
    for (let i = 0; i < GHOSTS; i++) {
      const m = this.ghosts[i]!;
      m.position.copy(c.aFeet).lerp(c.dFeet, 0.2 + 0.18 * i).setY(lerp(c.aFeet.y, c.dFeet.y, 0.2 + 0.18 * i) + c.aH * 0.45 * (1 - 0.15 * i));
      m.rotation.set(0, 0, Math.PI / 2);
      m.scale.set(c.aH * 0.45 * (1 - 0.15 * i), c.aW * 0.28, c.aW * 0.28);
    }
    // the cross: two long cuts in the camera's plane through the target
    const L = 1.25 * s;
    const angs = [0.62, -0.75];
    for (let i = 0; i < 2; i++) {
      const cut = this.cuts[i]!;
      const ax = _t.copy(c.camR).multiplyScalar(Math.cos(angs[i]!)).addScaledVector(c.camU, Math.sin(angs[i]!));
      cut.a.copy(c.d).addScaledVector(ax, -L);
      cut.b.copy(c.d).addScaledVector(ax, L);
      cut.n.copy(c.camR).multiplyScalar(-Math.sin(angs[i]!)).addScaledVector(c.camU, Math.cos(angs[i]!));
    }
    for (const sh of this.shards) {
      _t.copy(c.camR).multiplyScalar(sh.dir.x).addScaledVector(c.camU, sh.dir.y).addScaledVector(c.camF, sh.dir.z * 0.6);
      sh.dir.copy(_t).normalize();
    }
    this.flash.position.copy(c.d);
    this.root.visible = true;
  }

  frame(t: number, prev: number, c: SigCtx): void {
    const s = this.s; const sa = this.sa;
    const at = (x: number): boolean => prev < x && t >= x;
    // the pressure pillar: rises 1050–1250, flickers, sinks away as it steps (1620–1760)
    {
      const up = easeOut(seg(t, 1050, 1250));
      const down = seg(t, 1600, 1760);
      const live = t >= 1050 && down < 1;
      for (let i = 0; i < TONGUES; i++) {
        const m = this.tongues[i]!;
        m.visible = live;
        if (!live) continue;
        const fl = 0.75 + 0.25 * Math.sin(t * 0.03 + this.tongueSeed[i]!) + 0.1 * Math.sin(t * 0.071 + i);
        const h = c.aH * (0.7 + 0.35 * ((i * 5) % 3) / 2) * up * fl * (1 - down);
        m.scale.set(0.07 * sa, Math.max(1e-4, h), 0.07 * sa);
      }
    }
    // the red line ignites 1300–1420
    {
      const ig = seg(t, 1300, 1420);
      const a = t >= 1300 ? ig * (1 - seg(t, 1620, 1700)) : 0;
      this.redLine.scale.set(0.02 * sa, 0.02 * sa, Math.max(1e-4, c.aH * 0.5 * easeOut(ig)));
      this.redLine.rotation.set(Math.PI / 2, 0, 0);
      this.redLine.position.copy(c.aFeet).setY(c.aFeet.y + c.aH * 0.3).addScaledVector(c.camF, -c.aW * 0.42);
      alphaOf(this.redLine, a);
    }
    // the glint runs up the blade 1520–1600
    {
      const g = seg(t, 1520, 1600);
      const on = t >= 1520 && t < 1640;
      _a.copy(this.bladeA).lerp(this.bladeB, easeOut(g));
      this.glint.position.copy(_a);
      this.glint.scale.setScalar(0.04 * sa);
      this.glintStar.position.copy(_a);
      this.glintStar.lookAt(_b.copy(_a).sub(c.camF));
      this.glintStar.rotateZ(t * 0.01);
      this.glintStar.scale.set(0.35 * sa * pulse(t, 1520, 1640) + 1e-4, 0.01 * sa, 0.01);
      alphaOf(this.glint, on ? 1 : 0);
      alphaOf(this.glintStar, on ? 1 : 0);
    }
    // the flash-step: afterimages flicker along the line 1620–1760, the speed line reaches the target at 1680
    for (let i = 0; i < GHOSTS; i++) {
      const t0 = 1620 + 15 * i;
      alphaOf(this.ghosts[i]!, t >= t0 && t < t0 + 140 - 15 * i ? 0.45 * (1 - seg(t, t0, t0 + 140 - 15 * i)) : 0);
    }
    {
      const k = seg(t, 1620, 1680);
      const fade = 1 - seg(t, 1700, 1780);
      if (t >= 1620 && fade > 0) {
        _a.copy(c.aFeet).setY(c.aFeet.y + c.aH * 0.5);
        _b.copy(_a).lerp(c.d, easeOut(k));
        beamBetween(this.speed, _a, _b, 0.012 * s * fade, 1);
        alphaOf(this.speed, fade);
      } else alphaOf(this.speed, 0);
    }
    // the cuts: 1740 and 1765, each drawn in 40 ms; 1790–2050 they flare and split open red
    for (let i = 0; i < 2; i++) {
      const cut = this.cuts[i]!;
      const t0 = i === 0 ? 1740 : 1765;
      const draw = seg(t, t0, t0 + 40);
      const split = easeOut(seg(t, 1790, 2050));
      const gone = seg(t, 2050, 2300);
      const on = t >= t0 && gone < 1;
      if (!on) { for (const m of [cut.core, cut.glow, cut.upper, cut.lower]) alphaOf(m, 0); continue; }
      _b.copy(cut.a).lerp(cut.b, draw);
      beamBetween(cut.core, cut.a, _b, 0.008 * s * (1 - split), 1);
      alphaOf(cut.core, 1 - split);
      beamBetween(cut.glow, cut.a, _b, 0.03 * s * (1 + 1.2 * pulse(t, 1790, 1950)), 1);
      alphaOf(cut.glow, 0.7 * (1 - gone));
      // the split: two red edges parting from the cut line
      const gap = 0.09 * s * split;
      for (const [m, sg] of [[cut.upper, 1], [cut.lower, -1]] as const) {
        _a.copy(cut.a).addScaledVector(cut.n, gap * sg).lerp(cut.b, 0.12);
        _b.copy(cut.b).addScaledVector(cut.n, gap * sg).lerp(cut.a, 0.12);
        beamBetween(m, _a, _b, 0.014 * s, 1);
        alphaOf(m, split * (1 - gone));
      }
    }
    if (at(1740)) c.burst(ASH, c.d, 700);
    grow(this.flash, t, 1740, 1900, 0.15 * s, 0.5 * s, 0.6);
    for (const sh of this.shards) {
      const bk = seg(t, 1790, 2300);
      const on = t >= 1790 && bk < 1;
      sh.m.visible = on;
      if (on) {
        sh.m.position.copy(c.d).addScaledVector(sh.dir, s * (0.15 + 1.3 * easeOut(bk)));
        sh.m.position.y -= 0.8 * bk * bk;
        sh.m.rotation.set(sh.spin.x * bk, sh.spin.y * bk, sh.spin.z * bk);
        const sc = 0.12 * s * (1 - 0.6 * bk);
        sh.m.scale.set(sc * 0.5, sc * 0.3, sc);
      }
    }
  }

  end(): void { this.root.visible = false; }

  dispose(): void { this.tongueGeo.dispose(); this.shardGeo.dispose(); }
}

const _t = new Vector3();
const _a = new Vector3();
const _b = new Vector3();
