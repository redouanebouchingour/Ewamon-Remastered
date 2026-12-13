/**
 * Vendetta Volley (castlemaw's Rage Form) in 3D: clock 3000 ms, impact 1940 (the client's sigfx/volley.module.css).
 * 1100–1520 both arm cannons charge (orange cores swelling at its shoulders) while a crosshair spins in and locks on the
 * target · rounds leave at 1520 + 46·i (left cannon on even i, right on odd), tracers that fly 100 ms with a muzzle flash
 * and a spent casing tumbling off; each lands with a spark · 1940 a fireball, a ring, the skull mark rising over the
 * target, embers.
 */
import { Group, Vector3 } from 'three/webgpu';
import type { Mesh } from 'three/webgpu';
import { PH, alphaOf, beamBetween, easeOut, easeOutBack, env, lerp, pulse, recipe, rng, seg } from '../signatureKit.js';
import type { SigCtx, SigEffect, SigKit } from '../signatureKit.js';
import { grow, growFlat } from './parts.js';

const ORANGE = '#ff6a1a';
const HOT = '#ff9a4a';
const PALE = '#fff2c0';
const ROUNDS = 8;
const leaveAt = (i: number): number => 1520 + 46 * i;

const CHARGE = recipe('sig_volley_charge', [
  PH({ anchor: 'from', motion: 'orbit', count: 90, color: HOT, color2: PALE, swirl: 7, speed: 0.5, drag: 0.001, lifeMs: 420, spreadMs: 380, radius: 0.7, height: 0.6, size: 0.1, intensity: 2.4 }),
], 0.3);
const BLAST = recipe('sig_volley_blast', [
  PH({ motion: 'burst', count: 170, color: ORANGE, color2: '#ffe08a', speed: 5.5, lifeMs: 520, size: 0.16, intensity: 2.8 }),
  PH({ motion: 'rise', count: 90, color: '#ff5a10', color2: '#ffd08a', shape: 'pixel', gravity: -2.5, speed: 1.4, lifeMs: 1000, spreadMs: 400, radius: 0.7, size: 0.09, intensity: 2.2 }),
], 1);

interface Round { readonly tracer: Mesh; readonly spark: Mesh; readonly casing: Mesh; readonly hitAt: Vector3; readonly kick: Vector3 }

export class VolleyEffect implements SigEffect {
  readonly id = 'volley';
  readonly totalMs = 3000;
  readonly root = new Group();
  private readonly cores: Mesh[] = [];
  private readonly flashes: Mesh[] = [];
  private readonly cones: Mesh[] = [];
  private readonly cross = new Group();
  private readonly crossParts: Mesh[] = [];
  private readonly rounds: Round[] = [];
  private readonly fire: Mesh;
  private readonly fireHaze: Mesh;
  private readonly ring: Mesh;
  private readonly ground: Mesh;
  private readonly skull = new Group();
  private readonly skullGlow: Mesh[] = [];
  private readonly cannon = [new Vector3(), new Vector3()];
  private readonly out = [new Vector3(), new Vector3()];
  private s = 1; private sa = 1; private floor = 0;

  constructor(k: SigKit) {
    this.root.name = 'ewa:signature:volley';
    for (let i = 0; i < 2; i++) {
      this.cores.push(k.glowMesh(k.ball, `volley:core:${i}`, HOT, 3, 0.3));
      this.flashes.push(k.glowMesh(k.ball, `volley:flash:${i}`, PALE, 4, 0.2));
      this.cones.push(k.glowMesh(k.cone, `volley:muzzle:${i}`, '#ffd08a', 3, 0.5));
    }
    // the crosshair: two rings and four ticks, facing the camera
    const outer = k.glowMesh(k.ringThin, 'volley:cross-ring', ORANGE, 3.5, 0);
    const inner = k.glowMesh(k.ringThin, 'volley:cross-inner', '#ff3a1a', 3, 0);
    inner.scale.setScalar(0.45);
    this.crossParts.push(outer, inner);
    for (let i = 0; i < 4; i++) {
      const tick = k.glowMesh(k.box, `volley:cross-tick:${i}`, ORANGE, 3.5, 0);
      const a = (i * Math.PI) / 2;
      tick.position.set(Math.cos(a) * 1.15, Math.sin(a) * 1.15, 0);
      tick.rotation.z = a;
      tick.scale.set(0.5, 0.06, 0.06);
      this.crossParts.push(tick);
    }
    this.cross.add(...this.crossParts);
    const r = rng(0x70113e);
    for (let i = 0; i < ROUNDS; i++) {
      const tracer = k.glowMesh(k.beam, `volley:tracer:${i}`, PALE, 4, 0.2);
      const spark = k.glowMesh(k.ball, `volley:spark:${i}`, '#ffd08a', 3.5, 0.3);
      const casing = k.solidMesh(k.capsule, `volley:casing:${i}`, '#a87a18', 1, '#ffe08a', 3);
      this.rounds.push({ tracer, spark, casing, hitAt: new Vector3(), kick: new Vector3(r() - 0.5, r() - 0.5, r()) });
      this.root.add(tracer, spark, casing);
    }
    this.fire = k.glowMesh(k.ball, 'volley:fireball', '#ffe08a', 2.6, 0.6);
    this.fireHaze = k.glowMesh(k.ball, 'volley:fire-haze', ORANGE, 1.8, 0.9);
    this.ring = k.glowMesh(k.ring, 'volley:ring', HOT, 3, 0.2);
    this.ground = k.glowMesh(k.ring, 'volley:ground', ORANGE, 2.4, 0);
    // the skull: a dark cranium with an orange rim, a jaw, two burning eyes
    const cranium = k.solidMesh(k.ball, 'volley:skull', '#2a0804', 1, '#ff7a2a', 4.5);
    cranium.scale.set(1, 0.92, 0.9);
    const jaw = k.solidMesh(k.box, 'volley:skull-jaw', '#2a0804', 1, '#ff7a2a', 4);
    jaw.scale.set(0.62, 0.32, 0.62); jaw.position.set(0, -0.78, 0.1);
    for (let e = 0; e < 2; e++) {
      const eye = k.glowMesh(k.ball, `volley:skull-eye:${e}`, '#ffb04a', 5, 0);
      eye.scale.setScalar(0.2); eye.position.set(e === 0 ? -0.36 : 0.36, -0.12, 0.82);
      this.skullGlow.push(eye);
    }
    const halo = k.glowMesh(k.ball, 'volley:skull-glow', ORANGE, 1.6, 1);
    halo.scale.setScalar(1.25);
    this.skullGlow.push(halo);
    this.skull.add(cranium, jaw, ...this.skullGlow);
    this.root.add(...this.cores, ...this.flashes, ...this.cones, this.cross, this.fire, this.fireHaze, this.ring, this.ground, this.skull);
    this.root.visible = false;
  }

  begin(c: SigCtx): void {
    this.s = Math.min(3.2, Math.max(1.4, c.dH));
    this.sa = Math.min(3.5, Math.max(0.9, c.aH));
    this.floor = c.aFeet.y + 0.03;
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? 1 : -1;
      this.cannon[i]!.copy(c.aFeet).setY(c.aFeet.y + c.aH * 0.6).addScaledVector(c.right, side * c.aW * 0.36).addScaledVector(c.dir, c.aW * 0.28);
      this.out[i]!.copy(c.right).multiplyScalar(side * 1.4).addScaledVector(c.dir, -0.4).setY(2.2);
      this.cores[i]!.position.copy(this.cannon[i]!);
      this.flashes[i]!.position.copy(this.cannon[i]!);
      this.cones[i]!.position.copy(this.cannon[i]!);
      this.cones[i]!.lookAt(c.d);
    }
    this.cross.position.copy(c.d);
    this.cross.lookAt(c.camPos);
    for (let i = 0; i < ROUNDS; i++) {
      const r = this.rounds[i]!;
      r.hitAt.copy(c.d).addScaledVector(c.camR, r.kick.x * 0.5 * c.dW).addScaledVector(c.camU, r.kick.y * 0.5 * c.dH);
      r.spark.position.copy(r.hitAt);
    }
    for (const m of [this.fire, this.fireHaze, this.ring]) m.position.copy(c.d);
    this.ring.lookAt(c.camPos);
    this.ground.position.copy(c.dFeet).setY(c.dFeet.y + 0.04);
    this.ground.rotation.set(-Math.PI / 2, 0, 0);
    this.skull.lookAt(c.camPos);
    this.root.visible = true;
  }

  frame(t: number, prev: number, c: SigCtx): void {
    const s = this.s; const sa = this.sa;
    const at = (x: number): boolean => prev < x && t >= x;
    if (at(1100)) c.onAttacker(CHARGE, 420);
    // the cannons charge, then flash with every round
    for (let i = 0; i < 2; i++) {
      const charge = seg(t, 1100, 1520);
      const swell = t < 1520 ? lerp(0.03, 0.09, easeOut(charge)) * (1 + 0.12 * Math.sin(t * 0.06 + i)) : 0.1 * (1 - seg(t, 1880, 2000));
      this.cores[i]!.scale.setScalar(Math.max(1e-4, swell * sa));
      alphaOf(this.cores[i]!, t >= 1100 && t < 2000 ? 0.9 : 0);
      let f = 0;
      for (let n = i; n < ROUNDS; n += 2) f = Math.max(f, pulse(t, leaveAt(n) - 10, leaveAt(n) + 70));
      this.flashes[i]!.scale.setScalar(Math.max(1e-4, 0.11 * sa * f));
      alphaOf(this.flashes[i]!, f);
      this.cones[i]!.scale.set(0.1 * sa * f + 1e-4, 0.1 * sa * f + 1e-4, 0.45 * sa * f + 1e-4);
      alphaOf(this.cones[i]!, f * 0.9);
    }
    // the crosshair spins in and locks on (1450), holds through the volley
    {
      const k = easeOut(seg(t, 1100, 1450));
      const lock = pulse(t, 1440, 1560);
      const fade = 1 - seg(t, 1940, 2050);
      this.cross.scale.setScalar(Math.max(1e-4, 0.5 * s * lerp(2.2, 1, k) * (1 + 0.15 * lock)));
      this.cross.rotation.z = lerp(Math.PI / 2, 0, k);
      for (const m of this.crossParts) alphaOf(m, t >= 1100 ? (0.75 + 0.5 * lock) * fade : 0);
    }
    // the rounds
    for (let i = 0; i < ROUNDS; i++) {
      const r = this.rounds[i]!;
      const t0 = leaveAt(i); const t1 = t0 + 100;
      const from = this.cannon[i % 2]!;
      const fk = seg(t, t0, t1);
      if (t >= t0 && t < t1 + 20) {
        _a.copy(from).lerp(r.hitAt, Math.max(0, fk - 0.35));
        _b.copy(from).lerp(r.hitAt, fk);
        beamBetween(r.tracer, _a, _b, 0.025 * s, 1);
        alphaOf(r.tracer, 1);
      } else alphaOf(r.tracer, 0);
      grow(r.spark, t, t1, t1 + 160, 0.08 * s, 0.32 * s, 1.2);
      // the casing tumbles off the cannon under gravity and rests on the ground
      const ct = (t - t0) / 1000;
      r.casing.visible = t >= t0 && t < t0 + 900;
      if (r.casing.visible) {
        const o = this.out[i % 2]!;
        r.casing.position.set(from.x + o.x * ct, Math.max(this.floor, from.y + o.y * ct - 4.9 * ct * ct), from.z + o.z * ct);
        r.casing.rotation.set(ct * 17, ct * 11, 0);
        r.casing.scale.set(0.05 * sa, 0.03 * sa, 0.03 * sa);
      }
    }
    // 1940 the fireball, the ring, the skull
    if (at(1940)) c.burst(BLAST, c.d, 900);
    grow(this.fire, t, 1940, 2260, 0.2 * s, 0.5 * s, 0.9);
    grow(this.fireHaze, t, 1940, 2450, 0.35 * s, 0.85 * s, 0.55);
    grow(this.ring, t, 1950, 2350, 0.3 * s, 1.3 * s, 1);
    growFlat(this.ground, t, 1960, 2450, 0.3 * s, 1.6 * s, 1);
    const sk = seg(t, 1980, 2100);
    const sOut = seg(t, 2500, 2750);
    this.skull.visible = t >= 1980 && sOut < 1;
    if (this.skull.visible) {
      this.skull.position.copy(c.d).addScaledVector(c.camU, lerp(0.45, 0.85, seg(t, 1980, 2700)) * s);
      this.skull.scale.setScalar(Math.max(1e-4, 0.24 * s * easeOutBack(sk) * (1 - 0.7 * sOut)));
      const flick = 0.85 + 0.15 * Math.sin(t * 0.05);
      for (let e = 0; e < 2; e++) alphaOf(this.skullGlow[e]!, flick * (1 - sOut));
      alphaOf(this.skullGlow[2]!, 0.2 * env(t, 1980, 2050, 2400, 2700));
    }
  }

  end(): void { this.root.visible = false; }
}

const _a = new Vector3();
const _b = new Vector3();
