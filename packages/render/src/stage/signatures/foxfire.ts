/**
 * Foxfire Voltage (raikitsune) in 3D: clock 3000 ms, impact 1940 (the client's sigfx/foxfire.module.css).
 * 1100 + 20·i nine foxfire wisps fan out behind the attacker like tails (tips outward) · 1250–1560 arcs crackle
 * between neighbours · 1560 + 20·i each launches on a 220 ms homing flight through a high or low mid point, striking at
 * 1780 + 20·i; the last at 1940 · 1940 a cage of lightning snaps shut round the target in a burst of blue fire ·
 * 2060–2610 static jitters on it · gone by 2600.
 */
import { Group, Vector3 } from 'three/webgpu';
import type { Mesh } from 'three/webgpu';
import { PH, alphaOf, easeIn, easeOut, easeOutBack, env, lerp, recipe, seg } from '../signatureKit.js';
import type { SigCtx, SigEffect, SigKit } from '../signatureKit.js';
import { Bolt, grow, growFlat } from './parts.js';

const BLUE = '#4ad8ff';
const GOLD = '#ffcf4a';
const WISPS = 9;
const BARS = 6;
const STATIC = 4;
const outAt = (i: number): number => 1100 + 20 * i;
const goAt = (i: number): number => 1560 + 20 * i;
const hitAt = (i: number): number => (i === WISPS - 1 ? 1940 : 1780 + 20 * i);

const FIRE = recipe('sig_foxfire_fire', [
  PH({ motion: 'burst', count: 160, color: BLUE, color2: '#ffffff', shape: 'streak', speed: 6.5, lifeMs: 380, size: 0.13, intensity: 2.8 }),
  PH({ motion: 'rise', count: 90, color: '#2a9aff', color2: '#bff4ff', gravity: -3, speed: 1.2, lifeMs: 800, spreadMs: 300, radius: 0.6, size: 0.14, intensity: 2.2 }),
], 1);
const SPARK = recipe('sig_foxfire_spark', [
  PH({ motion: 'burst', count: 14, color: '#bff4ff', shape: 'streak', speed: 4, lifeMs: 200, size: 0.1, intensity: 2.6 }),
], 0.5);

interface Wisp { readonly core: Mesh; readonly haze: Mesh; readonly tail: Mesh; readonly home: Vector3; readonly mid: Vector3; readonly hit: Vector3; readonly pos: Vector3 }

export class FoxfireEffect implements SigEffect {
  readonly id = 'foxfire';
  readonly totalMs = 3000;
  readonly root = new Group();
  private readonly wisps: Wisp[] = [];
  private readonly arcs: Bolt[] = [];
  private readonly bars: Bolt[] = [];
  private readonly cageRings: Mesh[] = [];
  private readonly statics: Bolt[] = [];
  private readonly flash: Mesh;
  private readonly ring: Mesh;
  private readonly ground: Mesh;
  private readonly base = new Vector3();
  private s = 1; private sa = 1;

  constructor(k: SigKit) {
    this.root.name = 'ewa:signature:foxfire';
    for (let i = 0; i < WISPS; i++) {
      const core = k.glowMesh(k.ball, `foxfire:wisp:${i}`, '#dff8ff', 3.4, 0.3);
      const haze = k.glowMesh(k.ball, `foxfire:wisp-haze:${i}`, BLUE, 2.2, 0.9);
      const tail = k.glowMesh(k.cone, `foxfire:wisp-tail:${i}`, i % 3 === 1 ? GOLD : BLUE, 2.4, 0.6);
      this.wisps.push({ core, haze, tail, home: new Vector3(), mid: new Vector3(), hit: new Vector3(), pos: new Vector3() });
      this.root.add(core, haze, tail);
    }
    for (let i = 0; i < WISPS - 1; i++) { const b = new Bolt(k, `foxfire:arc:${i}`, '#bff4ff', 3.4, 4); this.arcs.push(b); this.root.add(...b.segs); }
    for (let i = 0; i < BARS; i++) { const b = new Bolt(k, `foxfire:bar:${i}`, i % 2 === 0 ? '#dff8ff' : BLUE, 3.6, 5); this.bars.push(b); this.root.add(...b.segs); }
    for (let i = 0; i < 2; i++) this.cageRings.push(k.glowMesh(k.ringThin, `foxfire:cage-ring:${i}`, BLUE, 3.6, 0));
    for (let i = 0; i < STATIC; i++) { const b = new Bolt(k, `foxfire:static:${i}`, '#dff8ff', 3.4, 3); this.statics.push(b); this.root.add(...b.segs); }
    this.flash = k.glowMesh(k.ball, 'foxfire:flash', '#bff4ff', 2.6, 0.6);
    this.ring = k.glowMesh(k.ring, 'foxfire:ring', BLUE, 3, 0.2);
    this.ground = k.glowMesh(k.ring, 'foxfire:ground', BLUE, 2.6, 0);
    this.root.add(...this.cageRings, this.flash, this.ring, this.ground);
    this.root.visible = false;
  }

  begin(c: SigCtx): void {
    this.s = Math.min(3.2, Math.max(1.4, c.dH));
    this.sa = Math.min(3.5, Math.max(0.9, c.aH));
    const sa = this.sa; const s = this.s;
    // the fan: an arc of nine tips behind the attacker, in the camera's plane, a little behind it in depth
    this.base.copy(c.aFeet).setY(c.aFeet.y + c.aH * 0.4).addScaledVector(c.camF, Math.max(0.3, c.aW * 0.35));
    const R = Math.max(0.55 * sa, c.aW * 0.7);
    for (let i = 0; i < WISPS; i++) {
      const w = this.wisps[i]!;
      const a = lerp(Math.PI * 0.12, Math.PI * 0.88, i / (WISPS - 1));
      w.home.copy(this.base).addScaledVector(c.camR, Math.cos(a) * R).addScaledVector(c.camU, Math.sin(a) * R * 0.85);
      const ring = (i / WISPS) * Math.PI * 2;
      w.hit.copy(c.d).addScaledVector(c.camR, Math.cos(ring) * 0.25 * c.dW).addScaledVector(c.camU, Math.sin(ring) * 0.25 * c.dH);
      w.mid.copy(w.home).lerp(w.hit, 0.5).addScaledVector(c.camU, (i % 2 === 0 ? 1 : -0.5) * 0.9 * s).addScaledVector(c.right, (i - 4) * 0.12 * s);
    }
    this.flash.position.copy(c.d);
    this.ring.position.copy(c.d); this.ring.lookAt(c.camPos);
    this.ground.position.copy(c.dFeet).setY(c.dFeet.y + 0.04);
    this.ground.rotation.set(-Math.PI / 2, 0, 0);
    this.root.visible = true;
  }

  frame(t: number, prev: number, c: SigCtx): void {
    const s = this.s; const sa = this.sa;
    const at = (x: number): boolean => prev < x && t >= x;
    // the wisps: fan out, flicker, home in
    for (let i = 0; i < WISPS; i++) {
      const w = this.wisps[i]!;
      const t0 = outAt(i); const t1 = goAt(i); const t2 = hitAt(i);
      const live = t >= t0 && t < t2;
      if (!live) { alphaOf(w.core, 0); alphaOf(w.haze, 0); alphaOf(w.tail, 0); if (at(t2)) c.burst(SPARK, w.hit, 220); continue; }
      const fan = easeOutBack(seg(t, t0, t0 + 180));
      if (t < t1) {
        w.pos.copy(this.base).lerp(w.home, fan);
        w.pos.addScaledVector(c.camU, Math.sin(t * 0.012 + i) * 0.04 * sa);
        _a.copy(w.pos).sub(this.base).normalize();          // tips outward
      } else {
        const u = easeIn(seg(t, t1, t2));
        _b.copy(w.home).multiplyScalar((1 - u) * (1 - u)).addScaledVector(w.mid, 2 * u * (1 - u)).addScaledVector(w.hit, u * u);
        _a.copy(_b).sub(w.pos).normalize().negate();        // the tail trails behind the flight
        w.pos.copy(_b);
      }
      const r = 0.055 * sa * (t < t1 ? lerp(0.3, 1, fan) : 1) * (1 + 0.15 * Math.sin(t * 0.05 + i * 1.7));
      w.core.position.copy(w.pos); w.core.scale.setScalar(Math.max(1e-4, r));
      w.haze.position.copy(w.pos); w.haze.scale.setScalar(Math.max(1e-4, r * 1.7));
      w.tail.position.copy(w.pos);
      w.tail.lookAt(_c.copy(w.pos).add(_a));
      w.tail.scale.set(r * 1.1, r * 1.1, r * (t < t1 ? 4.5 : 7));
      alphaOf(w.core, 1);
      alphaOf(w.haze, 0.22);
      alphaOf(w.tail, 0.85);
    }
    // arcs between neighbours (1250–1560), flickering
    for (let i = 0; i < WISPS - 1; i++) {
      const a = env(t, 1250, 1290, 1520, 1580);
      const on = a > 0 && ((Math.floor(t / 50) + i * 3) % 4 !== 0);
      if (on) this.arcs[i]!.set(this.wisps[i]!.pos, this.wisps[i + 1]!.pos, c.camR, c.camU, Math.floor(t / 45) + i * 7, 0.06 * sa, 0.012 * sa, a);
      else this.arcs[i]!.hide();
    }
    // the cage snaps shut at 1940: six bars from a wide ring down to the target's outline, two rings top and bottom
    {
      const k = easeOut(seg(t, 1940, 2010));
      const fade = 1 - seg(t, 2380, 2600);
      const live = t >= 1940 && fade > 0;
      const R = lerp(1.3, 0.5, k) * Math.max(0.5 * s, c.dW * 0.6);
      const y0 = c.dFeet.y + 0.02; const y1 = c.dFeet.y + c.dH * 1.1 + 0.15 * s;
      for (let i = 0; i < BARS; i++) {
        if (!live) { this.bars[i]!.hide(); continue; }
        const a = (i / BARS) * Math.PI * 2 + t * 0.0006;
        _a.set(c.dFeet.x + Math.cos(a) * R, y0, c.dFeet.z + Math.sin(a) * R);
        _b.set(c.dFeet.x + Math.cos(a) * R * 0.7, y1, c.dFeet.z + Math.sin(a) * R * 0.7);
        this.bars[i]!.set(_a, _b, c.camR, c.camU, Math.floor(t / 60) * 5 + i, 0.07 * s, 0.016 * s, fade * (0.7 + 0.3 * Math.sin(t * 0.04 + i)));
      }
      for (let r = 0; r < 2; r++) {
        const m = this.cageRings[r]!;
        m.position.set(c.dFeet.x, r === 0 ? y0 + 0.02 : y1, c.dFeet.z);
        m.lookAt(_t.copy(m.position).setY(m.position.y + 1));
        const rr = r === 0 ? R : R * 0.7;
        m.scale.set(Math.max(1e-4, rr), Math.max(1e-4, rr), 1);
        alphaOf(m, live ? fade : 0);
      }
    }
    if (at(1940)) c.burst(FIRE, c.d, 800);
    grow(this.flash, t, 1940, 2120, 0.2 * s, 0.5 * s, 0.45);
    grow(this.ring, t, 1940, 2300, 0.3 * s, 1.3 * s, 1);
    growFlat(this.ground, t, 1950, 2400, 0.3 * s, 1.5 * s, 0.9);
    // static jitters on the target (2060–2610)
    for (let i = 0; i < STATIC; i++) {
      const a = env(t, 2060, 2100, 2450, 2610);
      const on = a > 0 && ((Math.floor(t / 70) + i) % 3 !== 0);
      if (!on) { this.statics[i]!.hide(); continue; }
      const seed = Math.floor(t / 70) * 13 + i * 5;
      const h = (x: number): number => { const v = Math.sin(seed * 9.17 + x) * 4375.85; return v - Math.floor(v) - 0.5; };
      _a.copy(c.d).addScaledVector(c.camR, h(1) * c.dW * 0.9).addScaledVector(c.camU, h(2) * c.dH * 0.9);
      _b.copy(_a).addScaledVector(c.camR, h(3) * 0.4 * s).addScaledVector(c.camU, h(4) * 0.4 * s);
      this.statics[i]!.set(_a, _b, c.camR, c.camU, seed, 0.05 * s, 0.01 * s, a);
    }
  }

  end(): void { this.root.visible = false; }
}

const _t = new Vector3();
const _a = new Vector3();
const _b = new Vector3();
const _c = new Vector3();
