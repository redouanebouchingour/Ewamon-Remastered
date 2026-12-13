/**
 * Sunbreaker Barrage (sunjaw) in 3D: clock 3000 ms, impact 2000 (the client's sigfx/sunbreaker.module.css).
 * 1050–1400 a sun rises behind the attacker, its rays turning, heat sparks rising · fist i leaves at 1520 + 70·i and
 * flies 130 ms (alternating above / below the line), bursting on the target at 1650 + 70·i; the sixth lands at 2000 ·
 * a blinding solar disc swells, cracks like glass (2100–2180) and breaks at 2240: heat rings, shards, embers · gone
 * by 2700.
 */
import { ConeGeometry, Group, Vector3 } from 'three/webgpu';
import type { Mesh } from 'three/webgpu';
import { PH, alphaOf, easeIn, easeOut, easeOutBack, env, lerp, pulse, recipe, rng, seg } from '../signatureKit.js';
import type { SigCtx, SigEffect, SigKit } from '../signatureKit.js';
import { buildFist, grow, growFlat } from './parts.js';
import type { Fist } from './parts.js';

const GOLD = '#ffb020';
const PALE = '#ffe08a';
const FISTS = 6;
const RAYS = 12;
const CRACKS = 7;
const SHARDS = 10;
const leaveAt = (i: number): number => 1520 + 70 * i;
const landAt = (i: number): number => (i === FISTS - 1 ? 2000 : 1650 + 70 * i);

const HEAT = recipe('sig_sunbreaker_heat', [
  PH({ anchor: 'from', motion: 'rise', count: 110, color: '#ffb020', color2: '#ff5a10', shape: 'pixel', gravity: -3, speed: 1.2, lifeMs: 700, spreadMs: 600, radius: 0.8, height: 0.1, size: 0.1, intensity: 2.2 }),
], 0.4);
const POP = recipe('sig_sunbreaker_pop', [
  PH({ motion: 'burst', count: 40, color: PALE, color2: '#ff7a1a', speed: 4, lifeMs: 300, size: 0.12, intensity: 2.6 }),
], 0.6);
const BREAK = recipe('sig_sunbreaker_break', [
  PH({ motion: 'burst', count: 170, color: '#ffd060', color2: '#ff4a10', speed: 6, lifeMs: 560, size: 0.15, intensity: 2.8 }),
  PH({ motion: 'rise', count: 90, color: '#ff8a20', color2: '#ffe08a', shape: 'pixel', gravity: -2.5, speed: 1.4, lifeMs: 1000, spreadMs: 400, radius: 0.7, size: 0.09, intensity: 2.2 }),
], 1);

export class SunbreakerEffect implements SigEffect {
  readonly id = 'sunbreaker';
  readonly totalMs = 3000;
  readonly root = new Group();
  private readonly shardGeo = new ConeGeometry(0.5, 1, 3, 1).rotateX(Math.PI / 2);
  private readonly sun = new Group();
  private readonly sunCore: Mesh;
  private readonly sunHaze: Mesh;
  private readonly sunRing: Mesh;
  private readonly rays: Mesh[] = [];
  private readonly fists: Fist[] = [];
  private readonly trails: Mesh[] = [];
  private readonly pops: Mesh[] = [];
  private readonly solar = new Group();
  private readonly solarCore: Mesh;
  private readonly solarHaze: Mesh;
  private readonly cracks: Mesh[] = [];
  private readonly shards: { m: Mesh; dir: Vector3; spin: Vector3 }[] = [];
  private readonly heat: Mesh[] = [];
  private readonly ground: Mesh;
  private readonly launch = new Vector3();
  private readonly mids: Vector3[] = [];
  private s = 1; private sa = 1;

  constructor(k: SigKit) {
    this.root.name = 'ewa:signature:sunbreaker';
    this.sunCore = k.glowMesh(k.disc, 'sunbreaker:sun', '#ffb020', 1.8, 0);
    this.sunHaze = k.glowMesh(k.ball, 'sunbreaker:sun-haze', '#ff8a20', 1.8, 1);
    this.sunRing = k.glowMesh(k.ring, 'sunbreaker:sun-ring', PALE, 3, 0.2);
    const rayGroup = new Group();
    for (let i = 0; i < RAYS; i++) {
      const r = k.glowMesh(k.box, `sunbreaker:ray:${i}`, i % 2 === 0 ? PALE : GOLD, 2.6, 0.2);
      const a = (i / RAYS) * Math.PI * 2;
      r.position.set(Math.cos(a) * 1.45, Math.sin(a) * 1.45, -0.01);
      r.rotation.z = a;
      r.scale.set(i % 2 === 0 ? 0.6 : 0.4, 0.07, 0.02);
      this.rays.push(r);
    }
    rayGroup.add(...this.rays);
    this.sun.add(this.sunCore, this.sunRing, rayGroup);
    for (let i = 0; i < FISTS; i++) {
      this.fists.push(buildFist(k, `sunbreaker:fist:${i}`, { skin: '#a83a08', knuckle: '#d85a10', rim: PALE, cuff: '#ffd060', glow: '#ff7a1a' }));
      this.trails.push(k.glowMesh(k.beam, `sunbreaker:trail:${i}`, '#ff8a20', 2.4, 0.6));
      this.pops.push(k.glowMesh(k.ball, `sunbreaker:pop:${i}`, PALE, 3, 0.5));
      this.mids.push(new Vector3());
    }
    this.solarCore = k.glowMesh(k.disc, 'sunbreaker:solar', '#ffc040', 1.6, 0);
    this.solarHaze = k.glowMesh(k.ball, 'sunbreaker:solar-haze', GOLD, 2, 0.9);
    const r = rng(0x5b4e);
    // the cracks read dark against the white disc, so they are solid (an additive glow cannot darken)
    for (let i = 0; i < CRACKS; i++) {
      const c = k.solidMesh(k.box, `sunbreaker:crack:${i}`, '#3a1004', 1, '#ff6a10', 2);
      const a = (i / CRACKS) * Math.PI * 2 + r() * 0.5;
      const len = 0.5 + r() * 0.45;
      c.position.set(Math.cos(a) * len * 0.5, Math.sin(a) * len * 0.5, 0.02);
      c.rotation.z = a + (r() - 0.5) * 0.4;
      c.scale.set(len, 0.05, 0.01);
      this.cracks.push(c);
    }
    this.solar.add(this.solarCore, ...this.cracks);
    for (let i = 0; i < SHARDS; i++) {
      const m = k.glowMesh(this.shardGeo, `sunbreaker:shard:${i}`, i % 2 === 0 ? '#fff0c0' : GOLD, 2.8, 0.4);
      const a = (i / SHARDS) * Math.PI * 2 + r() * 0.4;
      this.shards.push({ m, dir: new Vector3(Math.cos(a), Math.sin(a), r() - 0.5), spin: new Vector3(r() * 10, r() * 10, r() * 10) });
      this.root.add(m);
    }
    for (let i = 0; i < 2; i++) this.heat.push(k.glowMesh(k.ring, `sunbreaker:heat:${i}`, i === 0 ? GOLD : '#ff5a10', 3, 0.2));
    this.ground = k.glowMesh(k.ring, 'sunbreaker:ground', '#ff8a20', 2.4, 0);
    this.root.add(this.sun, this.sunHaze, ...this.fists.map((f) => f.group), ...this.trails, ...this.pops, this.solar, this.solarHaze, ...this.heat, this.ground);
    this.root.visible = false;
  }

  begin(c: SigCtx): void {
    this.s = Math.min(3.2, Math.max(1.4, c.dH));
    this.sa = Math.min(3.5, Math.max(0.9, c.aH));
    const sa = this.sa;
    // the sun hangs behind and above the attacker, face to the camera
    this.sun.position.copy(c.aFeet).setY(c.aFeet.y + c.aH * 1.15).addScaledVector(c.camF, Math.max(0.6, c.aW * 0.6));
    this.sun.lookAt(c.camPos);
    this.sunHaze.position.copy(this.sun.position);
    this.launch.copy(c.aFeet).setY(c.aFeet.y + c.aH * 0.55).addScaledVector(c.dir, c.aW * 0.45);
    for (let i = 0; i < FISTS; i++) {
      // alternating above / below the line, a little to either side
      this.mids[i]!.copy(this.launch).lerp(c.d, 0.5).addScaledVector(c.camU, (i % 2 === 0 ? 1 : -0.6) * (0.35 + 0.08 * i) * sa)
        .addScaledVector(c.right, ((i % 3) - 1) * 0.3 * sa);
      this.pops[i]!.position.copy(c.d).addScaledVector(c.camU, (i % 2 === 0 ? 0.18 : -0.18) * c.dH).addScaledVector(c.camR, ((i % 3) - 1) * 0.2 * c.dW);
    }
    this.solar.position.copy(c.d).addScaledVector(c.camF, -0.3);
    this.solar.lookAt(c.camPos);
    this.solarHaze.position.copy(this.solar.position);
    for (const h of this.heat) { h.position.copy(c.d); h.lookAt(c.camPos); }
    for (const sh of this.shards) {
      _t.set(sh.dir.x, sh.dir.y, 0).applyQuaternion(this.solar.quaternion);
      sh.dir.set(_t.x, _t.y, _t.z).addScaledVector(c.camF, -0.4).normalize();
    }
    this.ground.position.copy(c.dFeet).setY(c.dFeet.y + 0.04);
    this.ground.rotation.set(-Math.PI / 2, 0, 0);
    this.root.visible = true;
  }

  frame(t: number, prev: number, c: SigCtx): void {
    const s = this.s; const sa = this.sa;
    const at = (x: number): boolean => prev < x && t >= x;
    if (at(1050)) c.onAttacker(HEAT, 700);
    // the sun rises (1050–1400), turns, sets as the barrage ends
    {
      const up = easeOut(seg(t, 1050, 1400));
      const fade = 1 - seg(t, 2050, 2350);
      const R = 0.24 * sa;
      this.sun.visible = t >= 1050 && fade > 0;
      this.sun.scale.setScalar(Math.max(1e-4, R * lerp(0.3, 1, up)));
      (this.rays[0]!.parent as Group).rotation.z = t * 0.0012;
      alphaOf(this.sunCore, 0.5 * up * fade);
      alphaOf(this.sunRing, up * fade);
      for (let i = 0; i < RAYS; i++) alphaOf(this.rays[i]!, 0.7 * up * fade * (0.6 + 0.4 * Math.sin(t * 0.012 + i)));
      this.sunHaze.scale.setScalar(Math.max(1e-4, R * 1.6 * lerp(0.3, 1, up)));
      alphaOf(this.sunHaze, 0.12 * up * fade);
    }
    // the six fists
    for (let i = 0; i < FISTS; i++) {
      const f = this.fists[i]!;
      const t0 = leaveAt(i); const t1 = landAt(i);
      const k = easeIn(seg(t, t0, t1));
      f.group.visible = t >= t0 && t < t1 + 40;
      if (f.group.visible) {
        // a quadratic curve through the mid point
        const u = Math.min(1, k);
        _a.copy(this.launch).multiplyScalar((1 - u) * (1 - u)).addScaledVector(this.mids[i]!, 2 * u * (1 - u)).addScaledVector(this.pops[i]!.position, u * u);
        f.group.position.copy(_a);
        _b.copy(this.mids[i]!).multiplyScalar(2 * (1 - u)).addScaledVector(this.pops[i]!.position, 2 * u).addScaledVector(this.launch, -2 * (1 - u)).addScaledVector(this.mids[i]!, -2 * u);
        f.group.lookAt(_c.copy(_a).add(_b));
        const sc = (i === FISTS - 1 ? 1.3 : 0.95) * s * lerp(0.5, 1, seg(t, t0, t0 + 50)) * (t > t1 ? 1 - seg(t, t1, t1 + 40) : 1);
        f.group.scale.setScalar(Math.max(1e-4, sc));
        alphaOf(f.shell, 0.6);
        alphaOf(f.arm, 0.55);
        _c.copy(this.launch).lerp(_a, 0.35);
        // the trail: a short streak behind the fist
        this.trails[i]!.position.copy(_c);
        this.trails[i]!.lookAt(_a);
        this.trails[i]!.scale.set(0.07 * s, 0.07 * s, Math.max(1e-4, _c.distanceTo(_a)));
        alphaOf(this.trails[i]!, 0.5 * (1 - seg(t, t1, t1 + 40)));
      } else alphaOf(this.trails[i]!, 0);
      if (at(t1)) c.burst(POP, this.pops[i]!.position, 300);
      grow(this.pops[i]!, t, t1, t1 + 180, 0.08 * s, 0.3 * s, 0.8);
    }
    // the solar disc: swells from 2000, cracks 2100–2180, breaks at 2240
    {
      const sw = easeOutBack(seg(t, 2000, 2100));
      const live = t >= 2000 && t < 2240;
      this.solar.visible = live;
      this.solar.scale.setScalar(Math.max(1e-4, 0.5 * s * sw * (1 + 0.05 * seg(t, 2100, 2240))));
      alphaOf(this.solarCore, live ? 0.85 : 0);
      for (let i = 0; i < CRACKS; i++) {
        const ck = seg(t, 2100 + i * 10, 2180);
        this.cracks[i]!.visible = live && ck > 0;
        this.cracks[i]!.scale.x = Math.max(1e-4, ck * (0.5 + 0.45 * ((i * 37) % 10) / 10));
      }
      this.solarHaze.scale.setScalar(Math.max(1e-4, 0.65 * s * sw));
    }
    if (at(2240)) c.burst(BREAK, c.d, 900);
    for (const sh of this.shards) {
      const bk = seg(t, 2240, 2700);
      const on = t >= 2240 && bk < 1;
      sh.m.visible = on;
      if (on) {
        sh.m.position.copy(this.solar.position).addScaledVector(sh.dir, s * (0.2 + 1.6 * easeOut(bk)));
        sh.m.position.y -= 1.4 * bk * bk;
        sh.m.rotation.set(sh.spin.x * bk, sh.spin.y * bk, sh.spin.z * bk);
        sh.m.scale.set(0.14 * s, 0.09 * s, 0.22 * s);
        alphaOf(sh.m, 1 - bk);
      }
    }
    grow(this.heat[0]!, t, 2240, 2650, 0.4 * s, 1.5 * s, 1);
    grow(this.heat[1]!, t, 2300, 2700, 0.3 * s, 1.1 * s, 0.8);
    growFlat(this.ground, t, 2240, 2700, 0.3 * s, 1.7 * s, 0.9);
    // a last flare as it breaks
    alphaOf(this.solarHaze, t >= 2000 ? Math.max(0.25 * env(t, 2000, 2060, 2200, 2400), 0.45 * pulse(t, 2230, 2330)) : 0);
  }

  end(): void { this.root.visible = false; }

  dispose(): void { this.shardGeo.dispose(); }
}

const _t = new Vector3();
const _a = new Vector3();
const _b = new Vector3();
const _c = new Vector3();
