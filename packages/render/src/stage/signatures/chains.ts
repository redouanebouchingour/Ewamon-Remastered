/**
 * Chainbreaker (titanox) in 3D: clock 3000 ms, impact 1840 (the client's sigfx/chains.module.css).
 * 1100–1600 red force rises off it (a shell and rising streaks), the diamond core on its chest burns brighter and the
 * broken gold shackles on its wrists strain, shaking harder, and crack (1450) · 1600 the shackles burst: links fly off
 * under gravity, the core flares · 1620 a red-gold fist of force, still wearing a shackle's cuff, launches along the
 * line (220 ms) · 1680 a pale hex ward (the target's raised Defense) flashes up in front of the target · 1840 the fist
 * lands: the ward shatters into tumbling shards, a flash, rays, a red shockwave and a gold ring on the ground, links
 * flung wide · gone by 2600.
 */
import { ConeGeometry, CylinderGeometry, Group, TorusGeometry, Vector3 } from 'three/webgpu';
import type { Mesh } from 'three/webgpu';
import { PH, alphaOf, beamBetween, easeIn, easeOut, env, lerp, pulse, recipe, rng, seg } from '../signatureKit.js';
import type { SigCtx, SigEffect, SigKit } from '../signatureKit.js';
import { buildFist, grow, growFlat } from './parts.js';
import type { Fist } from './parts.js';

const RED = '#d8262e';
const GOLD = '#ffcf4a';
const WARD = '#bfe4ff';
const LINKS = 6;
const SHARDS = 8;
const RAYS = 8;

const FORCE = recipe('sig_chains_force', [
  PH({ anchor: 'from', motion: 'rise', count: 140, color: '#ff2a1a', color2: '#ffcf4a', shape: 'streak', gravity: -5, speed: 1.6, lifeMs: 560, spreadMs: 480, radius: 0.75, height: 0.05, size: 0.18, intensity: 2.3 }),
], 0.5);
const IMPACT = recipe('sig_chains_impact', [
  PH({ motion: 'burst', count: 160, color: '#ff3a2a', color2: '#ffffff', speed: 6, lifeMs: 420, size: 0.14, intensity: 2.8 }),
  PH({ motion: 'burst', count: 50, color: GOLD, color2: '#a87a18', shape: 'pixel', speed: 5, gravity: 7, drag: 0.6, lifeMs: 800, size: 0.16, intensity: 2 }),
], 1);

interface Link { readonly m: Mesh; readonly home: Vector3; readonly vel: Vector3; readonly side: number }
interface Shard { readonly m: Mesh; readonly dirW: Vector3; readonly spin: Vector3 }

export class ChainsEffect implements SigEffect {
  readonly id = 'chains';
  readonly totalMs = 3000;
  readonly root = new Group();
  private readonly hexGeo = new CylinderGeometry(1, 1, 0.05, 6, 1).rotateX(Math.PI / 2);
  private readonly hexRingGeo = new TorusGeometry(1, 0.05, 4, 6);
  private readonly shardGeo = new ConeGeometry(0.5, 1, 3, 1).rotateX(Math.PI / 2);
  private readonly shell: Mesh;
  private readonly core: Mesh;
  private readonly coreGlow: Mesh;
  private readonly shackles: Mesh[] = [];
  private readonly shackleGlow: Mesh[] = [];
  private readonly links: Link[] = [];
  private readonly fist: Fist;
  private readonly trail: Mesh;
  private readonly ward = new Group();
  private readonly wardFill: Mesh;
  private readonly wardRing: Mesh;
  private readonly shards: Shard[] = [];
  private readonly flash: Mesh;
  private readonly rays: Mesh[] = [];
  private readonly rayDirs: Vector3[] = [];
  private readonly shock: Mesh;
  private readonly ground: Mesh;
  private readonly wrist = [new Vector3(), new Vector3()];
  private readonly launch = new Vector3();
  private readonly wardAt = new Vector3();
  private s = 1; private sa = 1; private floor = 0;

  constructor(k: SigKit) {
    this.root.name = 'ewa:signature:chains';
    this.shell = k.glowMesh(k.ball, 'chains:force', RED, 2.2, 1);
    this.core = k.solidMesh(k.gem, 'chains:core', '#4a0608', 1, '#ff4a2a', 5);
    this.coreGlow = k.glowMesh(k.ball, 'chains:core-glow', '#ff5a2a', 2.6, 0.8);
    const r = rng(0xc4a1);
    for (let i = 0; i < 2; i++) {
      this.shackles.push(k.solidMesh(k.ring, `chains:shackle:${i}`, '#a87a18', 1.2, GOLD, 3.5));
      this.shackleGlow.push(k.glowMesh(k.ring, `chains:shackle-glow:${i}`, GOLD, 3, 0.3));
    }
    for (let i = 0; i < LINKS; i++) {
      const m = k.solidMesh(k.ring, `chains:link:${i}`, '#a87a18', 1.2, GOLD, 3.5);
      this.links.push({ m, home: new Vector3(), vel: new Vector3(r() - 0.5, 0.6 + r(), r() - 0.5), side: i % 2 });
    }
    this.fist = buildFist(k, 'chains:fist', { skin: '#7a1010', knuckle: '#b01c1c', rim: GOLD, cuff: '#ffb820', glow: '#ff3a1a' });
    this.trail = k.glowMesh(k.beam, 'chains:trail', '#ff3a1a', 2.4, 0.6);
    this.wardFill = k.glowMesh(this.hexGeo, 'chains:ward', WARD, 1.4, 0.4);
    this.wardRing = k.glowMesh(this.hexRingGeo, 'chains:ward-edge', '#e8f6ff', 3.2, 0.1);
    this.wardRing.rotation.z = Math.PI / 6;
    this.ward.add(this.wardFill, this.wardRing);
    for (let i = 0; i < SHARDS; i++) {
      const m = k.glowMesh(this.shardGeo, `chains:shard:${i}`, WARD, 2.6, 0.5);
      const a = (i / SHARDS) * Math.PI * 2 + r() * 0.4;
      this.shards.push({ m, dirW: new Vector3(Math.cos(a), Math.sin(a), 0.4 + r() * 0.6), spin: new Vector3(r() * 9, r() * 9, r() * 9) });
      this.root.add(m);
    }
    this.flash = k.glowMesh(k.ball, 'chains:flash', '#fff4e0', 3, 0.6);
    for (let i = 0; i < RAYS; i++) {
      this.rays.push(k.glowMesh(k.beam, `chains:ray:${i}`, i % 2 === 0 ? '#fff0c0' : '#ff6a3a', 3.4, 0.3));
      this.rayDirs.push(new Vector3());
    }
    this.shock = k.glowMesh(k.ring, 'chains:shock', RED, 3, 0.2);
    this.ground = k.glowMesh(k.ring, 'chains:ground', GOLD, 2.6, 0);
    this.root.add(this.shell, this.core, this.coreGlow, ...this.shackles, ...this.shackleGlow, ...this.links.map((l) => l.m), this.fist.group, this.trail, this.ward,
      this.flash, ...this.rays, this.shock, this.ground);
    this.root.visible = false;
  }

  begin(c: SigCtx): void {
    this.s = Math.min(3.2, Math.max(1.4, c.dH));
    this.sa = Math.min(3.5, Math.max(0.9, c.aH));
    const sa = this.sa;
    this.floor = c.aFeet.y + 0.03;
    this.shell.position.copy(c.a);
    this.shell.scale.set(c.aW * 0.64, c.aH * 0.6, c.aW * 0.64);
    this.core.position.copy(c.aFeet).setY(c.aFeet.y + c.aH * 0.6).addScaledVector(c.camF, -c.aW * 0.32);
    this.coreGlow.position.copy(this.core.position);
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? 1 : -1;
      this.wrist[i]!.copy(c.aFeet).setY(c.aFeet.y + c.aH * 0.42).addScaledVector(c.right, side * c.aW * 0.48).addScaledVector(c.dir, c.aW * 0.12);
      for (const m of [this.shackles[i]!, this.shackleGlow[i]!]) {
        m.position.copy(this.wrist[i]!);
        m.lookAt(_t.copy(this.wrist[i]!).setY(this.wrist[i]!.y + 1));
        m.scale.set(0.085 * sa, 0.085 * sa, 0.35 * sa);
      }
    }
    for (let i = 0; i < LINKS; i++) {
      const l = this.links[i]!;
      const n = Math.floor(i / 2);
      l.home.copy(this.wrist[l.side]!).setY(this.wrist[l.side]!.y - (0.1 + n * 0.085) * sa);
      l.m.rotation.set(0, n % 2 === 0 ? 0 : Math.PI / 2, Math.PI / 2);
      l.m.scale.set(0.03 * sa, 0.045 * sa, 0.3 * sa);
    }
    this.launch.copy(c.aFeet).setY(c.aFeet.y + c.aH * 0.55).addScaledVector(c.dir, c.aW * 0.4);
    this.wardAt.copy(c.d).addScaledVector(c.dir, -0.55 * this.s);
    this.ward.position.copy(this.wardAt);
    this.ward.lookAt(c.a);
    for (const sh of this.shards) {
      // the shard's flight in world space: the ward's plane, thrown away from the attacker
      _u.set(sh.dirW.x, sh.dirW.y, 0).applyQuaternion(this.ward.quaternion);
      sh.dirW.set(_u.x, _u.y, _u.z).addScaledVector(c.dir, 0.6);
    }
    const rr = rng(0x5a75);
    for (let i = 0; i < RAYS; i++) {
      const a = (i / RAYS) * Math.PI * 2 + rr() * 0.5;
      this.rayDirs[i]!.copy(c.camR).multiplyScalar(Math.cos(a)).addScaledVector(c.camU, Math.sin(a)).addScaledVector(c.camF, (rr() - 0.5) * 0.6).normalize();
    }
    this.flash.position.copy(this.wardAt);
    this.shock.position.copy(this.wardAt); this.shock.lookAt(c.camPos);
    this.ground.position.copy(c.dFeet).setY(c.dFeet.y + 0.04);
    this.ground.rotation.set(-Math.PI / 2, 0, 0);
    this.root.visible = true;
  }

  frame(t: number, prev: number, c: SigCtx): void {
    const s = this.s; const sa = this.sa;
    const at = (x: number): boolean => prev < x && t >= x;
    if (at(1100)) c.onAttacker(FORCE, 600);
    // red force and the burning core
    alphaOf(this.shell, env(t, 1100, 1250, 1600, 1760) * (0.05 + 0.02 * Math.sin(t * 0.04)));
    const burn = seg(t, 1100, 1600);
    const flare = pulse(t, 1590, 1720);
    const coreOut = seg(t, 1900, 2200);
    this.core.visible = t >= 1100 && coreOut < 1;
    this.core.scale.set(0.05 * sa, 0.075 * sa, 0.05 * sa);
    this.core.rotation.y = t * 0.003;
    this.coreGlow.scale.setScalar(Math.max(1e-4, sa * (0.04 + 0.05 * burn + 0.09 * flare)));
    alphaOf(this.coreGlow, t >= 1100 ? (0.3 + 0.4 * burn + 0.5 * flare) * (1 - coreOut) : 0);
    // the shackles strain (shaking harder), crack at 1450, burst at 1600
    const strain = seg(t, 1100, 1600);
    for (let i = 0; i < 2; i++) {
      const jx = Math.sin(t * 0.09 + i * 2) * 0.02 * sa * strain;
      const sh = this.shackles[i]!;
      sh.visible = t < 1600;
      sh.position.copy(this.wrist[i]!).addScaledVector(c.right, jx);
      const crack = Math.max(pulse(t, 1440, 1540), pulse(t, 1590, 1700) * 1.4);
      this.shackleGlow[i]!.position.copy(sh.position);
      this.shackleGlow[i]!.scale.set(0.085 * sa * (1 + 0.6 * seg(t, 1600, 1700)), 0.085 * sa * (1 + 0.6 * seg(t, 1600, 1700)), 0.35 * sa);
      alphaOf(this.shackleGlow[i]!, t >= 1100 && t < 1720 ? 0.15 * strain + 0.7 * crack : 0);
    }
    for (const l of this.links) {
      const bt = (t - 1600) / 1000;
      l.m.visible = t < 2300;
      if (bt <= 0) {
        l.m.position.copy(l.home).addScaledVector(c.right, Math.sin(t * 0.09 + l.side * 2) * 0.02 * sa * strain);
      } else {
        l.m.position.set(
          l.home.x + (l.vel.x * 2.4 + c.right.x * (l.side === 0 ? 1.4 : -1.4)) * bt,
          Math.max(this.floor, l.home.y + l.vel.y * 2.6 * bt - 4.9 * bt * bt),
          l.home.z + (l.vel.z * 2.4 + c.right.z * (l.side === 0 ? 1.4 : -1.4)) * bt,
        );
        l.m.rotation.x = bt * 14;
      }
    }
    // the fist of force: 1620 → 1840 along the line, through the ward, gone by 1960
    {
      const g = this.fist.group;
      const fk = easeIn(seg(t, 1620, 1840));
      const live = t >= 1600 && t < 1960;
      g.visible = live;
      if (live) {
        if (t < 1840) g.position.copy(this.launch).lerp(this.wardAt, fk);
        else g.position.copy(this.wardAt).lerp(c.d, seg(t, 1840, 1960) * 0.6);
        g.lookAt(c.d);
        const sc = t < 1640 ? lerp(0.4, 1, seg(t, 1600, 1640)) : t > 1840 ? lerp(1.2, 0.4, seg(t, 1840, 1960)) : lerp(1, 1.25, fk);
        g.scale.setScalar(1.05 * s * sc);
        for (const p of this.fist.parts) p.visible = t < 1900;
        alphaOf(this.fist.shell, 0.7 * (1 - seg(t, 1840, 1960)));
        alphaOf(this.fist.arm, 0.6 * (1 - seg(t, 1840, 1960)));
      }
      if (t >= 1620 && t < 1980) {
        beamBetween(this.trail, this.launch, g.position, 0.09 * s * (1 - seg(t, 1840, 1980)), 1);
        alphaOf(this.trail, 0.55 * (1 - seg(t, 1840, 1980)));
      } else alphaOf(this.trail, 0);
    }
    // the hex ward flashes up at 1680 and shatters at 1840
    {
      const up = easeOut(seg(t, 1680, 1760));
      const live = t >= 1680 && t < 1840;
      this.ward.visible = live;
      this.ward.scale.setScalar(Math.max(1e-4, 0.62 * s * lerp(0.3, 1, up)));
      alphaOf(this.wardFill, live ? 0.35 + 0.4 * pulse(t, 1680, 1800) : 0);
      alphaOf(this.wardRing, live ? 1 : 0);
      for (const sh of this.shards) {
        const bk = seg(t, 1840, 2300);
        const on = t >= 1840 && bk < 1;
        sh.m.visible = on;
        if (on) {
          sh.m.position.copy(this.wardAt).addScaledVector(sh.dirW, s * (0.35 + 1.5 * easeOut(bk)));
          sh.m.position.y -= 1.2 * bk * bk;
          sh.m.rotation.set(sh.spin.x * bk, sh.spin.y * bk, sh.spin.z * bk);
          sh.m.scale.set(0.16 * s, 0.1 * s, 0.24 * s);
          alphaOf(sh.m, 1 - bk);
        }
      }
    }
    // 1840 the impact
    if (at(1840)) c.burst(IMPACT, this.wardAt, 800);
    grow(this.flash, t, 1840, 2020, 0.25 * s, 0.6 * s, 0.9);
    for (let i = 0; i < RAYS; i++) {
      const rk = seg(t, 1840, 2120);
      if (t >= 1840 && rk < 1) {
        _t.copy(this.wardAt).addScaledVector(this.rayDirs[i]!, 1.8 * s * easeOut(rk));
        _u.copy(this.wardAt).addScaledVector(this.rayDirs[i]!, 0.3 * s * easeOut(rk));
        beamBetween(this.rays[i]!, _u, _t, 0.03 * s * (1 - rk), 1);
        alphaOf(this.rays[i]!, 1 - rk);
      } else alphaOf(this.rays[i]!, 0);
    }
    grow(this.shock, t, 1840, 2300, 0.3 * s, 1.4 * s, 1);
    growFlat(this.ground, t, 1860, 2400, 0.3 * s, 1.8 * s, 1);
  }

  end(): void { this.root.visible = false; }

  dispose(): void { this.hexGeo.dispose(); this.hexRingGeo.dispose(); this.shardGeo.dispose(); }
}

const _t = new Vector3();
const _u = new Vector3();
