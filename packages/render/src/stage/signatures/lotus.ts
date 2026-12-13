/**
 * Crimson Lotus Prison (hyoryu) in 3D: clock 3000 ms, impact 1900 (the client's sigfx/lotus.module.css).
 * 1100–1460 a flower of ice opens in the sky over the field one petal at a time (30 ms apart) while frozen petals
 * drift down and frost gathers round the attacker · 1560–1900 an ice dragon coils along the line onto the target ·
 * 1880–1980 a lotus of ice blooms from the target's feet and closes round it (a flash, a frost ring) · 2000–2160
 * crimson veins run up its petals and its heart burns · 2200–2320 it strains · 2320 it shatters into petals and powder
 * · 2350–2700 the sky flower and the drift fade.
 */
import { Group, Vector3 } from 'three/webgpu';
import type { Mesh } from 'three/webgpu';
import { PH, alphaOf, easeIn, easeOut, easeOutBack, lerp, recipe, rng, seg } from '../signatureKit.js';
import type { SigCtx, SigEffect, SigKit } from '../signatureKit.js';
import { grow, growFlat } from './parts.js';

const ICE = '#9aeaff';
const CRIMSON = '#ff4a62';
const SKY_PETALS = 12;
const BODY = 18;
const OUTER = 8;
const INNER = 6;

const FROST = recipe('sig_lotus_frost', [
  PH({ anchor: 'from', motion: 'orbit', count: 90, color: '#dff8ff', color2: ICE, shape: 'star', swirl: 5, speed: 0.3, drag: 0.001, lifeMs: 600, spreadMs: 360, radius: 0.8, height: 0.4, size: 0.09, intensity: 2 }),
], 0.3);
const DRIFT = recipe('sig_lotus_drift', [
  PH({ motion: 'field', count: 80, color: '#dff8ff', color2: '#ffb0c0', shape: 'star', gravity: 0.6, speed: 0.3, lifeMs: 1400, spreadMs: 900, size: 0.1, intensity: 1.6 }),
], 0.2);
const SHATTER = recipe('sig_lotus_shatter', [
  PH({ motion: 'burst', count: 170, color: '#e8fbff', color2: CRIMSON, shape: 'star', speed: 5.5, lifeMs: 520, size: 0.14, intensity: 2.6 }),
  PH({ motion: 'burst', count: 80, color: '#dff8ff', color2: ICE, shape: 'pixel', speed: 2, gravity: 2.5, drag: 1, lifeMs: 900, size: 0.08, intensity: 1.8 }),
], 1);

interface Petal { readonly yaw: Group; readonly pivot: Group; readonly m: Mesh; readonly vein: Mesh; readonly a: number; readonly out: Vector3; readonly spin: Vector3 }

export class LotusEffect implements SigEffect {
  readonly id = 'lotus';
  readonly totalMs = 3000;
  readonly root = new Group();
  private readonly sky = new Group();
  private readonly skyPetals: Petal[] = [];
  private readonly skyHeart: Mesh;
  private readonly dragon: Mesh[] = [];
  private readonly head: Mesh;
  private readonly headGlow: Mesh;
  private readonly bloom = new Group();
  private readonly outer: Petal[] = [];
  private readonly inner: Petal[] = [];
  private readonly heart: Mesh;
  private readonly flash: Mesh;
  private readonly frostRing: Mesh;
  private readonly start = new Vector3();
  private readonly goal = new Vector3();
  private s = 1; private sa = 1;

  constructor(k: SigKit) {
    this.root.name = 'ewa:signature:lotus';
    const r = rng(0x10705);
    const petal = (name: string, i: number, n: number, crimsonVein: boolean): Petal => {
      const yaw = new Group();
      const pivot = new Group();
      const m = k.solidMesh(k.ball, name, '#4a9ac0', 1.1, '#e8fbff', 3.2);
      m.scale.set(0.3, 0.5, 0.07);
      m.position.set(0, 0.5, 0);
      const vein = k.glowMesh(k.box, `${name}:vein`, crimsonVein ? CRIMSON : ICE, 3.4, 0);
      vein.position.set(0, 0.5, 0.065);
      vein.scale.set(0.025, 0.001, 0.01);
      pivot.add(m, vein);
      yaw.add(pivot);
      const a = (i / n) * Math.PI * 2 + r() * 0.08;
      return { yaw, pivot, m, vein, a, out: new Vector3(), spin: new Vector3(r() * 8, r() * 8, r() * 8) };
    };
    for (let i = 0; i < SKY_PETALS; i++) { const p = petal(`lotus:sky-petal:${i}`, i, SKY_PETALS, false); this.skyPetals.push(p); this.sky.add(p.yaw); }
    this.skyHeart = k.glowMesh(k.ball, 'lotus:sky-heart', ICE, 2.6, 0.5);
    this.sky.add(this.skyHeart);
    for (let i = 0; i < BODY; i++) this.dragon.push(k.solidMesh(k.ball, `lotus:dragon:${i}`, '#3a8ab0', 1.1, '#e8fbff', 3.4));
    this.head = k.solidMesh(k.cone, 'lotus:dragon-head', '#3a8ab0', 1.1, '#e8fbff', 3.6);
    this.headGlow = k.glowMesh(k.ball, 'lotus:dragon-glow', ICE, 2.4, 0.8);
    for (let i = 0; i < OUTER; i++) { const p = petal(`lotus:petal:${i}`, i, OUTER, true); this.outer.push(p); this.bloom.add(p.yaw); }
    for (let i = 0; i < INNER; i++) { const p = petal(`lotus:inner:${i}`, i + 0.5, INNER, true); this.inner.push(p); this.bloom.add(p.yaw); }
    this.heart = k.glowMesh(k.ball, 'lotus:heart', CRIMSON, 3, 0.4);
    this.flash = k.glowMesh(k.ball, 'lotus:flash', '#e8fbff', 2.6, 0.6);
    this.frostRing = k.glowMesh(k.ring, 'lotus:frost-ring', ICE, 2.8, 0);
    this.root.add(this.sky, ...this.dragon, this.head, this.headGlow, this.bloom, this.heart, this.flash, this.frostRing);
    this.root.visible = false;
  }

  begin(c: SigCtx): void {
    this.s = Math.min(3.2, Math.max(1.4, c.dH));
    this.sa = Math.min(3.5, Math.max(0.9, c.aH));
    const s = this.s;
    // the sky flower: high over the middle of the field, its face turned down towards the camera
    // over the target's half of the field, low enough for the wide camera to keep it in frame
    this.sky.position.copy(c.a).lerp(c.d, 0.72).setY(c.dFeet.y + Math.max(c.dH, 0.8) + 1.3 * s);
    this.sky.lookAt(_t.copy(this.sky.position).addScaledVector(c.camF, -2).setY(this.sky.position.y - 1.2));
    this.sky.rotateX(Math.PI / 2);
    for (const p of this.skyPetals) p.yaw.rotation.y = p.a;
    this.start.copy(c.aFeet).setY(c.aFeet.y + c.aH * 0.5).addScaledVector(c.dir, c.aW * 0.6).addScaledVector(c.camF, -0.25 * this.sa);
    this.goal.copy(c.d);
    this.bloom.position.copy(c.dFeet);
    for (const p of [...this.outer, ...this.inner]) {
      p.yaw.rotation.y = p.a;
      p.out.set(Math.sin(p.a), 0.6, Math.cos(p.a)).normalize();
    }
    this.heart.position.copy(c.d);
    this.flash.position.copy(c.dFeet).setY(c.dFeet.y + c.dH * 0.3);
    this.frostRing.position.copy(c.dFeet).setY(c.dFeet.y + 0.04);
    this.frostRing.rotation.set(-Math.PI / 2, 0, 0);
    this.root.visible = true;
  }

  frame(t: number, prev: number, c: SigCtx): void {
    const s = this.s;
    const at = (x: number): boolean => prev < x && t >= x;
    if (at(1100)) { c.onAttacker(FROST, 360); c.burst(DRIFT, c.d, 1200); }
    // the sky flower opens one petal at a time (1100 + 30·i), fades 2350–2700
    {
      const fade = 1 - seg(t, 2350, 2700);
      this.sky.visible = t >= 1100 && fade > 0;
      this.sky.scale.setScalar(0.9 * s);
      for (let i = 0; i < SKY_PETALS; i++) {
        const p = this.skyPetals[i]!;
        const o = easeOutBack(seg(t, 1100 + 30 * i, 1260 + 30 * i));
        p.pivot.rotation.x = lerp(0.1, 1.35, o);
        p.pivot.scale.setScalar(Math.max(1e-4, lerp(0.3, 1, o)));
        p.m.visible = o > 0;
      }
      this.skyHeart.scale.setScalar(0.12 * easeOut(seg(t, 1100, 1460)) + 1e-4);
      alphaOf(this.skyHeart, 0.8 * fade);
    }
    // the dragon: 1560–1900 along the line, its body coiling round it; it dives into the bloom and is gone by 1960
    {
      const head = easeIn(seg(t, 1560, 1900)) * 0.6 + seg(t, 1560, 1900) * 0.4;
      const live = t >= 1560 && t < 1960;
      const R = 0.35 * s;
      const pathAt = (u: number, out: Vector3): Vector3 => {
        const w = Math.sin(Math.PI * Math.min(1, Math.max(0, u)));
        const ph = u * Math.PI * 5 - t * 0.008;
        return out.copy(this.start).lerp(this.goal, u).addScaledVector(c.camU, Math.sin(ph) * R * w).addScaledVector(c.camF, Math.cos(ph) * R * w).addScaledVector(c.camU, w * 0.4 * s);
      };
      const tail = seg(t, 1900, 1960);
      for (let i = 0; i < BODY; i++) {
        const m = this.dragon[i]!;
        const u = head - i * 0.035;
        m.visible = live && u > 0 && u < 1 - tail * (1 - i / BODY);
        if (!m.visible) continue;
        pathAt(u, m.position);
        const r = 0.13 * s * (1 - (i / BODY) * 0.7);
        m.scale.set(r, r, r);
      }
      this.head.visible = live && head < 1 && t < 1900;
      if (this.head.visible) {
        pathAt(head, this.head.position);
        pathAt(head + 0.02, _a);
        this.head.lookAt(_a);
        this.head.scale.set(0.14 * s, 0.1 * s, 0.36 * s);
        this.headGlow.position.copy(this.head.position);
        this.headGlow.scale.setScalar(0.2 * s);
      }
      alphaOf(this.headGlow, this.head.visible ? 0.4 : 0);
    }
    // the lotus: blooms from the feet 1880–1980, closes round it, veins and heart 2000–2160, strains 2200–2320, shatters
    {
      const close = easeOut(seg(t, 1960, 2100));
      const veins = seg(t, 2000, 2160);
      const strain = seg(t, 2200, 2320);
      const brk = seg(t, 2320, 2700);
      const whole = t >= 1880 && t < 2320;
      const H = Math.max(0.75 * s, c.dH * 1.15);
      const ring = Math.max(0.16 * s, c.dW * 0.45);
      const shake = strain > 0 ? Math.sin(t * 0.25) * 0.02 * s * strain : 0;
      this.bloom.position.copy(c.dFeet).addScaledVector(c.camR, shake);
      const set = (p: Petal, open: number, scale: number, delay: number): void => {
        const g = easeOutBack(seg(t, 1880 + delay, 1980 + delay));
        if (whole) {
          p.yaw.position.set(0, 0, 0);
          p.yaw.rotation.set(0, p.a, 0);
          p.pivot.position.set(0, 0, ring * scale);
          p.pivot.rotation.x = lerp(open, -0.12, close) * (1 + 0.08 * strain);
          p.pivot.scale.set(H * 0.85 * scale, H * scale * g, H * 0.85 * scale);
          p.m.visible = g > 0;
          p.vein.scale.set(0.025, Math.max(0.001, 0.9 * veins), 0.01);
          p.vein.position.y = 0.05 + 0.45 * veins;
          alphaOf(p.vein, veins > 0 ? 0.9 : 0);
        } else if (t >= 2320 && brk < 1) {
          // shattered: each petal flies out and tumbles, fading
          p.m.visible = true;
          p.yaw.position.copy(p.out).multiplyScalar(1.4 * s * easeOut(brk));
          p.yaw.position.y += 0.6 * s * brk - 1.2 * s * brk * brk;
          p.yaw.rotation.set(p.spin.x * brk, p.a + p.spin.y * brk, p.spin.z * brk);
          p.pivot.scale.setScalar(H * 0.7 * scale * (1 - brk));
          alphaOf(p.vein, 0);
        } else { p.m.visible = false; alphaOf(p.vein, 0); }
      };
      for (const p of this.outer) set(p, 0.95, 1, 0);
      for (const p of this.inner) set(p, 0.55, 0.8, 30);
      this.heart.position.copy(c.dFeet).setY(c.dFeet.y + H * 0.45).addScaledVector(c.camR, shake);
      this.heart.scale.setScalar(Math.max(1e-4, (0.1 + 0.12 * veins + 0.05 * strain) * s * (1 + 0.1 * Math.sin(t * 0.04))));
      alphaOf(this.heart, whole && t >= 2000 ? 0.3 + 0.5 * veins : 0);
    }
    if (at(2320)) c.burst(SHATTER, c.d, 900);
    grow(this.flash, t, 1880, 2050, 0.2 * s, 0.55 * s, 0.6);
    growFlat(this.frostRing, t, 1880, 2300, 0.3 * s, 1.3 * s, 0.6);
  }

  end(): void { this.root.visible = false; }
}

const _t = new Vector3();
const _a = new Vector3();
