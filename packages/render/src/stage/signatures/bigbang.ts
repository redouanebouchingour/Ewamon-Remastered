/**
 * Big Bang (voidraxis' Tenjin Form) in 3D: clock 3200 ms, impact 2040 (the client's sigfx/bigbang.module.css).
 * 1100-1560 all the light round the attacker runs into one point between its claws: streams from every side, rings closing on it, the
 * point shrinking the more it takes in · 1560-1680 nothing moves, one white grain · 1680-2040 the grain goes to the target on a line
 * as thin as a hair and sinks into it · 2040 it goes off: a white core, a shell of gold that turns into a shell of night, three rings on
 * three axes, rays, and stars thrown out that stay hanging round the target · 2450-3000 the young stars wink out · nothing left by 3100.
 */
import { Group, Vector3 } from 'three/webgpu';
import type { Mesh } from 'three/webgpu';
import { PH, alphaOf, beamBetween, easeIn, easeOut, easeOutBack, env, lerp, pulse, recipe, rng, seg } from '../signatureKit.js';
import type { SigCtx, SigEffect, SigKit } from '../signatureKit.js';
import { grow, growFlat } from './parts.js';

const WHITE = '#fffaf0';
const GOLD = '#ffd76a';
const NIGHT = '#4a36d8';
const STREAMS = 14;
const RAYS = 12;
const STARS = 16;
const CLOSING = 3;
const HELD = 1560; const LEAVE = 1680; const IMPACT = 2040;

const INFALL = recipe('sig_bigbang_infall', [
  PH({ anchor: 'from', motion: 'drain', count: 120, color: '#fff2c0', color2: '#ffffff', shape: 'star', speed: 0, lifeMs: 420, spreadMs: 300, radius: 1.3, height: 0.5, size: 0.09, intensity: 2.4 }),
], 0.2);
const BANG = { ...recipe('sig_bigbang_bang', [
  PH({ motion: 'burst', count: 190, color: '#ffffff', color2: GOLD, shape: 'streak', speed: 9, drag: 1.7, lifeMs: 620, size: 0.13, sizeEnd: 0.05, intensity: 2.8 }),
  PH({ motion: 'burst', count: 130, color: '#ffe9a8', color2: NIGHT, shape: 'star', speed: 4.4, drag: 1.5, lifeMs: 1100, spreadMs: 80, size: 0.12, intensity: 2.2 }),
], 1), chroma: { amount: 0.018, ms: 260 } };

interface Star { readonly mesh: Mesh; readonly dir: Vector3; far: number; size: number; out: number }

export class BigbangEffect implements SigEffect {
  readonly id = 'bigbang';
  readonly totalMs = 3200;
  readonly root = new Group();
  private readonly point: Mesh;
  private readonly halo: Mesh;
  private readonly closing: Mesh[] = [];
  private readonly streams: Mesh[] = [];
  private readonly streamDirs: Vector3[] = [];
  private readonly hair: Mesh;
  private readonly core: Mesh;
  private readonly shell: Mesh;
  private readonly night: Mesh;
  private readonly rings: Mesh[] = [];
  private readonly rays: Mesh[] = [];
  private readonly rayDirs: Vector3[] = [];
  private readonly stars: Star[] = [];
  private readonly ground: Mesh;
  private readonly start = new Vector3();
  private readonly pos = new Vector3();
  private s = 1; private sa = 1;

  constructor(k: SigKit) {
    this.root.name = 'ewa:signature:bigbang';
    this.point = k.glowMesh(k.ball, 'bigbang:point', WHITE, 4, 0);
    this.halo = k.glowMesh(k.ball, 'bigbang:halo', GOLD, 1.8, 0.8);
    for (let i = 0; i < CLOSING; i++) this.closing.push(k.glowMesh(k.ringThin, `bigbang:closing:${i}`, i === 1 ? WHITE : GOLD, 3, 0));
    const r = rng(0xb1b0);
    for (let i = 0; i < STREAMS; i++) { this.streams.push(k.glowMesh(k.beam, `bigbang:stream:${i}`, i % 3 === 0 ? WHITE : GOLD, 2.8, 0.3)); this.streamDirs.push(new Vector3()); }
    this.hair = k.glowMesh(k.beam, 'bigbang:hair', WHITE, 3.4, 0);
    this.core = k.glowMesh(k.ball, 'bigbang:core', WHITE, 3.2, 0.3);
    this.shell = k.glowMesh(k.ball, 'bigbang:shell', GOLD, 2.2, 1);
    this.night = k.glowMesh(k.ball, 'bigbang:night', NIGHT, 2.2, 1);
    for (let i = 0; i < 3; i++) this.rings.push(k.glowMesh(i === 0 ? k.ring : k.ringThin, `bigbang:ring:${i}`, i === 2 ? NIGHT : i === 1 ? WHITE : GOLD, 3, 0.2));
    for (let i = 0; i < RAYS; i++) { this.rays.push(k.glowMesh(k.beam, `bigbang:ray:${i}`, i % 2 === 0 ? WHITE : GOLD, 3, 0.3)); this.rayDirs.push(new Vector3()); }
    for (let i = 0; i < STARS; i++) this.stars.push({ mesh: k.glowMesh(k.gem, `bigbang:star:${i}`, i % 4 === 0 ? '#b8a8ff' : i % 2 === 0 ? WHITE : GOLD, 3.2, 0), dir: new Vector3(), far: 0.7 + 0.6 * r(), size: 0.03 + 0.035 * r(), out: 2450 + 380 * r() });
    this.ground = k.glowMesh(k.ring, 'bigbang:ground', GOLD, 2.6, 0);
    this.root.add(this.point, this.halo, ...this.closing, ...this.streams, this.hair, this.core, this.shell, this.night, ...this.rings, ...this.rays, ...this.stars.map((x) => x.mesh), this.ground);
    this.root.visible = false;
  }

  begin(c: SigCtx): void {
    this.s = Math.min(3.2, Math.max(1.4, c.dH));
    this.sa = Math.min(3.5, Math.max(0.9, c.aH));
    // between its claws: in front of the chest, a little below the middle (its ring stands over its head; its width is its wings')
    this.start.copy(c.aFeet).setY(c.aFeet.y + c.aH * 0.43).addScaledVector(c.dir, c.aH * 0.24);
    const r = rng(0x0b16);
    const round = (out: Vector3, i: number, n: number, depth: number): void => {
      const a = (i / n) * Math.PI * 2 + r() * 0.35;
      out.copy(c.camR).multiplyScalar(Math.cos(a)).addScaledVector(c.camU, Math.sin(a)).addScaledVector(c.camF, (r() - 0.5) * depth).normalize();
    };
    for (let i = 0; i < STREAMS; i++) round(this.streamDirs[i]!, i, STREAMS, 0.9);
    for (let i = 0; i < RAYS; i++) round(this.rayDirs[i]!, i, RAYS, 0.6);
    for (let i = 0; i < STARS; i++) round(this.stars[i]!.dir, i, STARS, 1.2);
    for (const m of this.closing) { m.position.copy(this.start); m.lookAt(c.camPos); }
    for (const m of [this.core, this.shell, this.night, ...this.rings]) m.position.copy(c.d);
    // three rings on three axes: one faces the camera, two lie across it
    this.rings[0]!.lookAt(c.camPos);
    this.rings[1]!.lookAt(_a.copy(c.d).add(c.camU).addScaledVector(c.camF, -0.45));
    this.rings[2]!.lookAt(_a.copy(c.d).addScaledVector(c.camR, 0.9).addScaledVector(c.camU, 0.5).addScaledVector(c.camF, -0.5));
    this.ground.position.copy(c.dFeet).setY(c.dFeet.y + 0.04);
    this.ground.rotation.set(-Math.PI / 2, 0, 0);
    this.root.visible = true;
  }

  frame(t: number, prev: number, c: SigCtx): void {
    const s = this.s; const sa = this.sa;
    const at = (x: number): boolean => prev < x && t >= x;
    if (at(1110)) c.onAttacker(INFALL, 420);
    // the point: born wide and soft, the more light goes in the smaller it gets; then a grain that leaves
    const born = easeOutBack(seg(t, 1100, 1240)); const press = easeIn(seg(t, 1240, HELD)); const fly = easeIn(seg(t, LEAVE, IMPACT));
    this.pos.copy(this.start).lerp(c.d, fly);
    const live = t >= 1100 && t < IMPACT;
    this.point.position.copy(this.pos); this.halo.position.copy(this.pos);
    this.point.scale.setScalar(Math.max(2e-4, lerp(0.13, 0.042, press) * sa * born));
    this.halo.scale.setScalar(Math.max(2e-4, lerp(0.34, 0.11, press) * sa * born));
    alphaOf(this.point, live ? 1 : 0);
    alphaOf(this.halo, live ? lerp(0.35, 0.8, press) : 0);
    // streams of light run into it from every side and are gone by the held breath
    for (let i = 0; i < STREAMS; i++) {
      const ph = ((t - 1120 + i * 61) % 300) / 300; const on = t >= 1120 && t < HELD; const m = this.streams[i]!;
      if (!on) { alphaOf(m, 0); continue; }
      const d = this.streamDirs[i]!; const far = lerp(1.5, 0.1, easeIn(ph)) * sa;
      _a.copy(this.start).addScaledVector(d, far); _b.copy(this.start).addScaledVector(d, Math.max(0.05 * sa, far - lerp(0.25, 0.6, ph) * sa));
      beamBetween(m, _a, _b, 0.011 * sa, 1);
      alphaOf(m, Math.sin(ph * Math.PI) * (1 - 0.6 * seg(t, HELD - 120, HELD)));
    }
    for (let i = 0; i < CLOSING; i++) {
      const k = seg(t, 1160 + i * 110, 1400 + i * 80); const m = this.closing[i]!;
      m.scale.setScalar(Math.max(2e-4, lerp(1.2, 0.04, easeIn(k)) * sa));
      alphaOf(m, k > 0 && k < 1 ? 0.75 * Math.sin(k * Math.PI) + 0.15 : 0);
    }
    // the line it leaves, thin as a hair
    if (t >= LEAVE && t < IMPACT + 160) {
      beamBetween(this.hair, this.start, t < IMPACT ? this.pos : c.d, 0.016 * s, 1);
      alphaOf(this.hair, 0.8 * (1 - seg(t, IMPACT, IMPACT + 160)));
    } else alphaOf(this.hair, 0);
    // it goes off
    if (at(IMPACT)) c.burst(BANG, c.d, 1000);
    grow(this.core, t, IMPACT, IMPACT + 360, 0.1 * s, 0.62 * s, 0.75);
    grow(this.shell, t, IMPACT, IMPACT + 520, 0.15 * s, 1.15 * s, 0.6);
    grow(this.night, t, IMPACT + 90, IMPACT + 900, 0.2 * s, 1.35 * s, 0.75);
    grow(this.rings[0]!, t, IMPACT, IMPACT + 460, 0.25 * s, 1.5 * s, 1);
    grow(this.rings[1]!, t, IMPACT + 40, IMPACT + 560, 0.2 * s, 1.6 * s, 0.9);
    grow(this.rings[2]!, t, IMPACT + 90, IMPACT + 680, 0.2 * s, 1.55 * s, 0.9);
    growFlat(this.ground, t, IMPACT, IMPACT + 620, 0.3 * s, 1.9 * s, 0.9);
    for (let i = 0; i < RAYS; i++) {
      const k = seg(t, IMPACT, IMPACT + 340); const m = this.rays[i]!;
      if (t < IMPACT || k >= 1) { alphaOf(m, 0); continue; }
      _a.copy(c.d).addScaledVector(this.rayDirs[i]!, 0.35 * s * easeOut(k)); _b.copy(c.d).addScaledVector(this.rayDirs[i]!, 1.7 * s * easeOut(k));
      beamBetween(m, _a, _b, 0.024 * s * (1 - k), 1);
      alphaOf(m, 1 - k);
    }
    // the young stars: thrown out, hang there, wink out one after another
    for (const st of this.stars) {
      const k = easeOut(seg(t, IMPACT, IMPACT + 420));
      const a = t < IMPACT ? 0 : env(t, IMPACT, IMPACT + 60, st.out, st.out + 220);
      st.mesh.position.copy(c.d).addScaledVector(st.dir, st.far * s * k + 0.00006 * s * Math.max(0, t - IMPACT - 420));
      const r = st.size * s * (1 + 0.5 * pulse(t, st.out - 60, st.out + 160));
      st.mesh.scale.set(r, r * 1.5, r); st.mesh.rotation.y = t * 0.003 + st.far * 9;
      alphaOf(st.mesh, a);
    }
  }

  end(): void { this.root.visible = false; }
}

const _a = new Vector3();
const _b = new Vector3();
