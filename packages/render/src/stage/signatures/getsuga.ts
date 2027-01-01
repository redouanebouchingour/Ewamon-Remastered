/**
 * Getsuga (bankaiser) in front of the battle camera, every use after the first (its film: stage/films/getsuga.ts): clock 3000 ms,
 * impact 1980 (the client's sigfx/getsuga.module.css).
 * 1100–1650 black tongues with crimson edges roar up round the attacker, a red light runs up its raised blade · 1720 the cut: a
 * white line, and a black crescent with a burning rim leaves it, growing as it crosses the field (260 ms), red light on the ground
 * behind it · 1980 it goes through the target: a flash, a crimson ring, black splinters, a dark pillar with red lightning · gone by
 * 2800.
 */
import { ConeGeometry, Group, Matrix4, Vector3 } from 'three/webgpu';
import type { Mesh } from 'three/webgpu';
import { crescentBlade, crescentEdge } from '../films/getsugaKit.js';
import { PH, alphaOf, beamBetween, easeOut, env, lerp, pulse, recipe, rng, seg } from '../signatureKit.js';
import type { SigCtx, SigEffect, SigKit } from '../signatureKit.js';
import { Bolt, grow, growFlat } from './parts.js';

const RED = '#ff1c0a';
const TONGUES = 30;
const TOWER = 16;
const SHARDS = 12;
const CUT = 1720;
const HIT = 1980;

const SPARKS = recipe('sig_getsuga_sparks', [
  PH({ motion: 'burst', count: 130, color: '#ff3a18', color2: '#ffd9a0', shape: 'streak', speed: 8, lifeMs: 480, size: 0.13, intensity: 2.8 }),
  PH({ motion: 'rise', count: 70, color: '#ff3a18', color2: '#3a0a06', shape: 'pixel', gravity: -1.4, speed: 0.9, lifeMs: 900, spreadMs: 300, radius: 1, size: 0.08, intensity: 1.8 }),
], 1);

/** A lick of flame: a cone whose tip bends over and whose sides wave. */
function tongue(): ConeGeometry {
  const g = new ConeGeometry(0.5, 1, 7, 7); g.translate(0, 0.5, 0);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) * (1 + 0.5 * Math.sin(y * 7)) + 0.9 * y * y + 0.28 * Math.sin(y * 8)); }
  g.computeVertexNormals();
  return g;
}

export class GetsugaEffect implements SigEffect {
  readonly id = 'getsuga';
  readonly totalMs = 3000;
  readonly root = new Group();
  private readonly tongueGeo = tongue();
  private readonly shardGeo = new ConeGeometry(0.5, 1, 3, 1).rotateX(Math.PI / 2);
  private readonly bladeGeo = crescentBlade();
  private readonly edgeGeo = crescentEdge();
  private readonly tongues: Mesh[] = []; private readonly seeds: number[] = [];
  private readonly tower: Mesh[] = [];
  private readonly light: Mesh; private readonly line: Mesh; private readonly wake: Mesh;
  private readonly moon = new Group();
  private readonly blade: Mesh; private readonly edge: Mesh;
  private readonly flash: Mesh; private readonly ring: Mesh; private readonly ground: Mesh;
  private readonly bolts: readonly Bolt[];
  private readonly shards: { m: Mesh; dir: Vector3; spin: Vector3 }[] = [];
  private s = 1; private sa = 1;

  constructor(k: SigKit) {
    this.root.name = 'ewa:signature:getsuga';
    const r = rng(0x6e73);
    for (let i = 0; i < TONGUES; i++) { this.tongues.push(k.solidMesh(this.tongueGeo, `getsuga:tongue:${i}`, '#030202', 1, RED, 2.2)); this.seeds.push(r() * 10); }
    for (let i = 0; i < TOWER; i++) this.tower.push(k.solidMesh(this.tongueGeo, `getsuga:tower:${i}`, '#030202', 1, RED, 2.4));
    this.light = k.glowMesh(k.beam, 'getsuga:light', '#ff5a2a', 3.2, 0.2);
    this.line = k.glowMesh(k.beam, 'getsuga:line', '#ffffff', 4.5, 0);
    this.wake = k.glowMesh(k.beam, 'getsuga:wake', RED, 2.4, 0.3);
    this.blade = k.solidMesh(this.bladeGeo, 'getsuga:blade', '#030202', 1, RED, 2.6);
    this.edge = k.glowMesh(this.edgeGeo, 'getsuga:edge', '#fff0e0', 3.4, 0);
    this.moon.add(this.blade, this.edge);
    this.flash = k.glowMesh(k.ball, 'getsuga:flash', '#ffd8c8', 2.4, 0.6);
    this.ring = k.glowMesh(k.ring, 'getsuga:ring', RED, 2.6, 0.2);
    this.ground = k.glowMesh(k.ring, 'getsuga:ground', RED, 2.2, 0.2); this.ground.rotation.x = Math.PI / 2;
    this.bolts = [0, 1, 2].map((i) => new Bolt(k, `getsuga:bolt:${i}`, '#ff2a12', 3.2, 6));
    for (let i = 0; i < SHARDS; i++) {
      const a = r() * Math.PI * 2;
      this.shards.push({ m: k.solidMesh(this.shardGeo, `getsuga:shard:${i}`, '#060404', 1, RED, 2.6), dir: new Vector3(Math.cos(a), Math.sin(a), r() - 0.5), spin: new Vector3(r() * 12, r() * 12, r() * 12) });
    }
    this.root.add(...this.tongues, ...this.tower, this.light, this.line, this.wake, this.moon, this.flash, this.ring, this.ground, ...this.bolts.flatMap((b) => b.segs), ...this.shards.map((x) => x.m));
    this.root.visible = false;
  }

  begin(c: SigCtx): void {
    this.s = Math.min(3.2, Math.max(1.4, c.dH)); this.sa = Math.min(3.5, Math.max(0.9, c.aH));
    const R = Math.max(0.34 * this.sa, c.aW * 0.4);
    for (let i = 0; i < TONGUES; i++) {
      const a = (i / TONGUES) * Math.PI * 2 + this.seeds[i]! * 0.05;
      this.tongues[i]!.position.set(c.aFeet.x + Math.cos(a) * R, c.aFeet.y, c.aFeet.z + Math.sin(a) * R);
      this.tongues[i]!.rotation.set(Math.sin(a) * 0.2, 0, -Math.cos(a) * 0.2);
    }
    for (let i = 0; i < this.tower.length; i++) {
      const a = (i / this.tower.length) * Math.PI * 2; const r = 0.22 * this.s;
      this.tower[i]!.position.set(c.dFeet.x + Math.cos(a) * r, c.dFeet.y, c.dFeet.z + Math.sin(a) * r);
    }
    // the crescent's front runs along the line, its horns up and down, leaned over as the blade comes down
    _u.set(0, 1, 0).multiplyScalar(Math.cos(0.4)).addScaledVector(c.right, Math.sin(0.4)).normalize();
    this.moon.quaternion.setFromRotationMatrix(_m.makeBasis(c.dir, _u, _t.crossVectors(c.dir, _u)));
    for (const x of this.shards) { _t.copy(c.camR).multiplyScalar(x.dir.x).addScaledVector(c.camU, x.dir.y).addScaledVector(c.camF, x.dir.z * 0.6); x.dir.copy(_t).normalize(); }
    this.flash.position.copy(c.d); this.ring.position.copy(c.d); this.ring.lookAt(c.camPos); this.ground.position.copy(c.dFeet).setY(c.dFeet.y + 0.08);
    this.root.visible = true;
  }

  frame(t: number, prev: number, c: SigCtx): void {
    const s = this.s; const sa = this.sa;
    const up = easeOut(seg(t, 1100, 1450)) * (1 - easeOut(seg(t, CUT, CUT + 180)));
    for (let i = 0; i < TONGUES; i++) {
      const m = this.tongues[i]!; m.visible = up > 0.01;
      const f = 0.75 + 0.25 * Math.sin(t * 0.03 + this.seeds[i]!) + 0.12 * Math.sin(t * 0.071 + i);
      m.scale.set(0.085 * sa, Math.max(1e-4, c.aH * (0.35 + 0.8 * (((i * 7) % 5) / 4)) * up * f), 0.085 * sa); m.rotation.y = this.seeds[i]! + Math.sin(t * 0.012 + i) * 0.5;
    }
    // the light runs up the blade it holds over its head
    _a.copy(c.aFeet).setY(c.aFeet.y + c.aH * 0.95); _b.copy(_a).addScaledVector(c.dir, -0.25 * c.aH).setY(_a.y + c.aH * 0.6);
    beamBetween(this.light, _a, _b, 0.025 * sa, Math.max(0.001, easeOut(seg(t, 1350, 1650)))); alphaOf(this.light, env(t, 1350, 1450, CUT, CUT + 60));
    // the cut: one white line across the attacker's front
    const cut = pulse(t, CUT - 20, CUT + 160);
    _a.copy(c.a).addScaledVector(c.camR, 1.1 * sa).addScaledVector(c.camU, 0.7 * sa); _b.copy(c.a).addScaledVector(c.camR, -1.1 * sa).addScaledVector(c.camU, -0.7 * sa);
    beamBetween(this.line, _a, _b, 0.012 * sa * cut + 1e-4, seg(t, CUT - 20, CUT + 30)); alphaOf(this.line, cut);
    // the crescent
    const k = seg(t, CUT + 20, HIT); const past = seg(t, HIT, HIT + 240);
    const live = t >= CUT + 20 && past < 1; const size = Math.max(1.1, 0.75 * sa) * lerp(0.55, 1, easeOut(k)) * (1 + 0.5 * past);
    this.moon.visible = live;
    if (live) {
      this.moon.position.copy(c.a).lerp(c.d, k).addScaledVector(c.dir, past * 2.6 - size); this.moon.position.y = lerp(c.aFeet.y, c.dFeet.y, k) + size * 0.78;
      this.moon.scale.setScalar(size); this.blade.visible = true; alphaOf(this.edge, 1 - past);
    }
    _a.copy(c.aFeet).setY(c.aFeet.y + 0.05).addScaledVector(c.dir, 0.4); _b.copy(c.dFeet).setY(c.dFeet.y + 0.05);
    beamBetween(this.wake, _a, _b, 0.018 * s, Math.max(0.001, k)); alphaOf(this.wake, env(t, CUT + 20, CUT + 60, HIT + 300, HIT + 750) * 0.9);
    // where it lands
    if (prev < HIT && t >= HIT) c.burst(SPARKS, c.d, 800);
    grow(this.flash, t, HIT, HIT + 170, 0.2 * s, 0.7 * s, 0.7);
    grow(this.ring, t, HIT, HIT + 380, 0.3 * s, 1.5 * s, 0.9);
    growFlat(this.ground, t, HIT + 20, HIT + 520, 0.3 * s, 2 * s, 0.9);
    const col = easeOut(seg(t, HIT, HIT + 130)) * (1 - seg(t, HIT + 300, HIT + 620));
    for (let i = 0; i < this.tower.length; i++) {
      const m = this.tower[i]!; m.visible = col > 0.01;
      m.rotation.y = i * 2.4 + Math.sin(t * 0.014 + i) * 0.5;
      m.scale.set(0.12 * s, Math.max(1e-4, s * (0.7 + 1.5 * ((i * 5) % 7) / 6) * col * (0.85 + 0.15 * Math.sin(t * 0.05 + i * 2))), 0.2 * s);
    }
    const beat = Math.floor(t / 50);
    for (let i = 0; i < this.bolts.length; i++) {
      const a = i * 2.1 + (beat % 5);
      _a.copy(c.dFeet).addScaledVector(c.camR, Math.cos(a) * 0.5 * s); _b.copy(c.d).addScaledVector(c.camR, Math.cos(a + 1) * 0.6 * s).addScaledVector(c.camU, s * 1.1);
      this.bolts[i]!.set(_a, _b, c.camR, c.camU, beat * 0.4 + i, 0.16 * s, 0.012 * s, col > 0.2 && (beat + i) % 3 !== 0 ? col : 0);
    }
    for (const x of this.shards) {
      const f = seg(t, HIT, HIT + 560); x.m.visible = f > 0 && f < 1;
      if (!x.m.visible) continue;
      x.m.position.copy(c.d).addScaledVector(x.dir, s * (0.15 + 1.4 * easeOut(f))); x.m.position.y -= 0.8 * f * f;
      x.m.rotation.set(x.spin.x * f, x.spin.y * f, x.spin.z * f);
      const z = 0.13 * s * (1 - 0.6 * f); x.m.scale.set(z * 0.5, z * 0.3, z);
    }
  }

  end(): void { this.root.visible = false; }

  dispose(): void { this.tongueGeo.dispose(); this.shardGeo.dispose(); this.bladeGeo.dispose(); this.edgeGeo.dispose(); }
}

const _a = new Vector3(); const _b = new Vector3(); const _t = new Vector3(); const _u = new Vector3();
const _m = new Matrix4();
