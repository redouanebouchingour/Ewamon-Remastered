/**
 * Soulchain (necrion) in 3D: clock 3200 ms, impact 1960 (the client's sigfx/soulchain.module.css).
 * 1100–1660 cyan ghost fire climbs round it, the core in its ribcage burns, its four gold rings circle it faster and
 * faster · 1660 released: the core flares, the rings fly off and four gold chains whip in from the arena's edge
 * (300 ms, staggered so they land 1870–1960) · 1690 the rings drop round the target, top first · 1960 they land and
 * the chains snap taut: a cyan flash and shockwave, the rings tighten, ghost fire runs along every chain, a binding
 * circle turns on the ground · 2000–2900 soul wisps rise off the target · the chains fade by 2850.
 */
import { Group, Vector3 } from 'three/webgpu';
import type { Mesh } from 'three/webgpu';
import { PH, alphaOf, easeIn, easeOut, env, lerp, pulse, recipe, seg } from '../signatureKit.js';
import type { SigCtx, SigEffect, SigKit } from '../signatureKit.js';
import { grow } from './parts.js';

const CYAN = '#3fe0e0';
const GOLD = '#ffd45a';
const RINGS = 4;
const CHAINS = 4;
const LINKS = 14;
const SPOKES = 6;
const landAt = (i: number): number => 1870 + 30 * i;
const leaveAt = (i: number): number => landAt(i) - 300;

const FIRE = recipe('sig_soulchain_fire', [
  PH({ anchor: 'from', motion: 'rise', count: 140, color: CYAN, color2: '#c8ffff', gravity: -3.5, speed: 1.2, swirl: 3, lifeMs: 640, spreadMs: 520, radius: 0.8, height: 0.05, size: 0.15, intensity: 2.2 }),
], 0.4);
const SNAP = recipe('sig_soulchain_snap', [
  PH({ motion: 'burst', count: 150, color: '#c8ffff', color2: CYAN, speed: 5.5, lifeMs: 420, size: 0.13, intensity: 2.8 }),
], 1);
const SOULS = recipe('sig_soulchain_souls', [
  PH({ motion: 'rise', count: 60, color: '#9af8f8', color2: '#ffffff', gravity: -1.4, speed: 0.5, swirl: 2, lifeMs: 1000, spreadMs: 700, radius: 0.5, size: 0.2, intensity: 1.8 }),
], 0.3);

interface Chain { readonly links: Mesh[]; readonly anchor: Vector3; readonly fire: Mesh }

export class SoulchainEffect implements SigEffect {
  readonly id = 'soulchain';
  readonly totalMs = 3200;
  readonly root = new Group();
  private readonly core: Mesh;
  private readonly coreGlow: Mesh;
  private readonly rings: Mesh[] = [];
  private readonly ringGlow: Mesh[] = [];
  private readonly chains: Chain[] = [];
  private readonly flash: Mesh;
  private readonly shock: Mesh;
  private readonly circle = new Group();
  private readonly circleParts: Mesh[] = [];
  private readonly ringHome: Vector3[] = [];
  private readonly ringPos: Vector3[] = [];
  private s = 1; private sa = 1;

  constructor(k: SigKit) {
    this.root.name = 'ewa:signature:soulchain';
    this.core = k.solidMesh(k.gem, 'soulchain:core', '#0a4a4a', 1, '#8affff', 5);
    this.coreGlow = k.glowMesh(k.ball, 'soulchain:core-glow', CYAN, 2.8, 0.7);
    for (let i = 0; i < RINGS; i++) {
      this.rings.push(k.solidMesh(k.ring, `soulchain:ring:${i}`, '#8a6418', 1.3, GOLD, 4));
      this.ringGlow.push(k.glowMesh(k.ring, `soulchain:ring-glow:${i}`, GOLD, 2.4, 0.3));
      this.ringHome.push(new Vector3()); this.ringPos.push(new Vector3());
    }
    for (let ci = 0; ci < CHAINS; ci++) {
      const links: Mesh[] = [];
      for (let j = 0; j < LINKS; j++) links.push(k.solidMesh(k.ring, `soulchain:chain:${ci}:${j}`, '#8a6418', 1.3, GOLD, 3.6));
      const fire = k.glowMesh(k.ball, `soulchain:chain-fire:${ci}`, CYAN, 3.2, 0.5);
      this.chains.push({ links, anchor: new Vector3(), fire });
      this.root.add(...links, fire);
    }
    this.flash = k.glowMesh(k.ball, 'soulchain:flash', '#c8ffff', 2.8, 0.6);
    this.shock = k.glowMesh(k.ring, 'soulchain:shock', CYAN, 3, 0.2);
    const outer = k.glowMesh(k.ring, 'soulchain:circle', CYAN, 2.6, 0);
    const inner = k.glowMesh(k.ringThin, 'soulchain:circle-inner', GOLD, 2.8, 0);
    inner.scale.set(0.72, 0.72, 1);
    outer.scale.set(1, 1, 0.4);
    this.circleParts.push(outer, inner);
    for (let i = 0; i < SPOKES; i++) {
      const sp = k.glowMesh(k.box, `soulchain:circle-glyph:${i}`, i % 2 === 0 ? CYAN : GOLD, 2.6, 0);
      const a = (i / SPOKES) * Math.PI * 2;
      sp.position.set(Math.cos(a) * 0.86, Math.sin(a) * 0.86, 0);
      sp.rotation.z = a + Math.PI / 4;
      sp.scale.set(0.16, 0.16, 0.01);
      this.circleParts.push(sp);
    }
    this.circle.add(...this.circleParts);
    this.root.add(this.core, this.coreGlow, ...this.rings, ...this.ringGlow, this.flash, this.shock, this.circle);
    this.root.visible = false;
  }

  begin(c: SigCtx): void {
    this.s = Math.min(3.2, Math.max(1.4, c.dH));
    this.sa = Math.min(3.5, Math.max(0.9, c.aH));
    const s = this.s;
    this.core.position.copy(c.aFeet).setY(c.aFeet.y + c.aH * 0.58).addScaledVector(c.camF, -c.aW * 0.3);
    this.coreGlow.position.copy(this.core.position);
    for (let i = 0; i < RINGS; i++) {
      // where each ring settles round the target: top first, down its body
      this.ringHome[i]!.set(c.dFeet.x, c.dFeet.y + c.dH * lerp(0.95, 0.15, i / (RINGS - 1)), c.dFeet.z);
    }
    // four anchors on the ground round the target: two on the attacker's side, two beyond it
    const base = Math.atan2(c.dir.z, c.dir.x);
    const offs = [Math.PI - 0.75, Math.PI + 0.75, -0.75, 0.75];
    for (let ci = 0; ci < CHAINS; ci++) {
      const a = base + offs[ci]!;
      this.chains[ci]!.anchor.set(c.dFeet.x + Math.cos(a) * 2.2 * s, c.dFeet.y + 0.05, c.dFeet.z + Math.sin(a) * 2.2 * s);
    }
    this.flash.position.copy(c.d);
    this.shock.position.copy(c.d); this.shock.lookAt(c.camPos);
    this.circle.position.copy(c.dFeet).setY(c.dFeet.y + 0.04);
    this.circle.rotation.set(-Math.PI / 2, 0, 0);
    this.root.visible = true;
  }

  frame(t: number, prev: number, c: SigCtx): void {
    const s = this.s; const sa = this.sa;
    const at = (x: number): boolean => prev < x && t >= x;
    if (at(1100)) c.onAttacker(FIRE, 560);
    // the core burns, flares at 1660
    {
      const burn = seg(t, 1100, 1660);
      const flare = pulse(t, 1640, 1800);
      const out = seg(t, 1900, 2150);
      this.core.visible = t >= 1100 && out < 1;
      this.core.scale.set(0.05 * sa, 0.075 * sa, 0.05 * sa);
      this.core.rotation.y = t * 0.004;
      this.coreGlow.scale.setScalar(Math.max(1e-4, sa * (0.05 + 0.05 * burn + 0.1 * flare)));
      alphaOf(this.coreGlow, t >= 1100 ? (0.35 + 0.35 * burn + 0.5 * flare) * (1 - out) : 0);
    }
    // the rings: circle the attacker faster and faster, fly off at 1660, drop round the target (1690 + 60·i → 1960),
    // tighten after 1960
    for (let i = 0; i < RINGS; i++) {
      const m = this.rings[i]!;
      const g = this.ringGlow[i]!;
      const spin = 0.003 * (t - 1100) + 0.000004 * (t - 1100) * (t - 1100);
      const a = spin + (i / RINGS) * Math.PI * 2;
      const R = Math.max(0.45 * sa, c.aW * 0.6);
      const orbit = _a.set(c.aFeet.x + Math.cos(a) * R, c.aFeet.y + c.aH * (0.3 + 0.15 * i), c.aFeet.z + Math.sin(a) * R);
      const r0 = 0.14 * sa;
      let r = r0;
      let tilt = 0.9;
      const drop0 = 1690 + 60 * i;
      const fade = 1 - seg(t, 2600, 2850);
      if (t < 1660) this.ringPos[i]!.copy(orbit);
      else if (t < drop0) {
        // thrown up and over, towards a point above the target
        const u = seg(t, 1660, drop0);
        _b.copy(this.ringHome[i]!).setY(this.ringHome[i]!.y + 1.2 * s);
        this.ringPos[i]!.copy(orbit).lerp(_b, easeOut(u));
        this.ringPos[i]!.y += Math.sin(u * Math.PI) * 0.6 * s;
      } else {
        const u = easeIn(seg(t, drop0, 1960));
        _b.copy(this.ringHome[i]!).setY(this.ringHome[i]!.y + 1.2 * s);
        this.ringPos[i]!.copy(_b).lerp(this.ringHome[i]!, u);
        const fit = Math.max(0.3 * s, c.dW * 0.65);
        r = lerp(r0, fit, easeOut(seg(t, drop0, drop0 + 120)));
        if (t >= 1960) r = fit * lerp(1, 0.78, easeOut(seg(t, 1960, 2100)));
        tilt = lerp(0.9, 0, easeOut(seg(t, drop0, drop0 + 150)));
      }
      const live = t >= 1100 && fade > 0;
      m.visible = live;
      m.position.copy(this.ringPos[i]!);
      m.rotation.set(-Math.PI / 2 + tilt * Math.sin(a), 0, tilt * Math.cos(a) * 0.5);
      m.scale.set(r, r, r * 0.8);
      g.position.copy(m.position); g.rotation.copy(m.rotation); g.scale.set(r * 1.04, r * 1.04, r * 1.4);
      alphaOf(g, live ? (0.3 + 0.6 * pulse(t, 1960, 2120)) * fade * seg(t, 1100, 1250) : 0);
    }
    // the chains: whip in from the edge (300 ms) to the rings, sagging and waving, snap taut at 1960
    for (let ci = 0; ci < CHAINS; ci++) {
      const ch = this.chains[ci]!;
      const t0 = leaveAt(ci); const t1 = landAt(ci);
      const reach = easeOut(seg(t, t0, t1));
      const fade = 1 - seg(t, 2600, 2850);
      const live = t >= t0 && fade > 0;
      const target = this.ringPos[ci % RINGS]!;
      const taut = easeOut(seg(t, 1960, 2020));
      const sag = (1 - taut) * 0.5 * s;
      const L = ch.anchor.distanceTo(target);
      const linkLen = L / LINKS;
      for (let j = 0; j < LINKS; j++) {
        const m = ch.links[j]!;
        const u = (j + 0.5) / LINKS;
        m.visible = live && u <= reach;
        if (!m.visible) continue;
        const v = u / Math.max(reach, 1e-3);
        _a.copy(ch.anchor).lerp(target, u);
        _a.y -= Math.sin(u * Math.PI) * sag;
        _a.addScaledVector(c.camU, Math.sin(v * 9 - t * 0.04) * (1 - taut) * 0.12 * s * (1 - v * 0.3));
        m.position.copy(_a);
        _b.copy(ch.anchor).lerp(target, Math.min(1, u + 0.02));
        m.lookAt(_b);
        m.rotateY(Math.PI / 2);
        if (j % 2 === 1) m.rotateX(Math.PI / 2);
        m.scale.set(linkLen * 0.62, linkLen * 0.4, linkLen * 0.4);
      }
      // ghost fire runs along the chain 1960 → 2400
      const run = seg(t, 1980, 2380);
      if (t >= 1980 && run < 1) {
        ch.fire.position.copy(ch.anchor).lerp(target, easeIn(run));
        ch.fire.scale.setScalar(0.09 * s);
        alphaOf(ch.fire, 0.9);
      } else alphaOf(ch.fire, 0);
    }
    // 1960 the snap
    if (at(1960)) c.burst(SNAP, c.d, 700);
    if (at(2000)) c.burst(SOULS, c.d, 900);
    grow(this.flash, t, 1960, 2160, 0.2 * s, 0.6 * s, 0.6);
    grow(this.shock, t, 1960, 2350, 0.3 * s, 1.5 * s, 1);
    // the binding circle on the ground, turning
    {
      const a = env(t, 1960, 2080, 2600, 2850);
      const R = Math.max(0.7 * s, c.dW) * lerp(0.6, 1, easeOut(seg(t, 1960, 2080)));
      this.circle.scale.set(R, R, 1);
      this.circle.rotation.z = t * 0.0012;
      for (const p of this.circleParts) alphaOf(p, a * 0.85);
    }
  }

  end(): void { this.root.visible = false; }
}

const _a = new Vector3();
const _b = new Vector3();
