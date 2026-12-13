/**
 * Cosmic Convergence (ravatar) in 3D: clock 3000 ms, impact 1900 (the client's sigfx/convergence.module.css).
 * 1100–1600 a halo swells behind the attacker and four element orbs (water, earth, fire, air) wheel round it,
 * spiralling in · 1380–1630 they fuse into one white-blue core · 1600–1900 the sphere crosses the line on a trail of
 * light · 1900 the burst: a flash, four element rings (70 ms apart), sparks · 2100–2700 everything fades.
 */
import { Group, Vector3 } from 'three/webgpu';
import type { Mesh } from 'three/webgpu';
import { PH, alphaOf, beamBetween, easeIn, easeOut, easeOutBack, env, lerp, pulse, recipe, seg } from '../signatureKit.js';
import type { SigCtx, SigEffect, SigKit } from '../signatureKit.js';
import { grow, growFlat } from './parts.js';

const ELEMENTS = ['#4ab8ff', '#c89a4a', '#ff6a2a', '#d8fff0'] as const;   // water, earth, fire, air
const CORE = '#bfe8ff';

const SPARKS = recipe('sig_convergence_sparks', [
  PH({ motion: 'burst', count: 160, color: '#ffffff', color2: CORE, shape: 'star', speed: 6, lifeMs: 520, size: 0.14, intensity: 2.8 }),
  PH({ motion: 'burst', count: 60, color: '#ff8a3a', color2: '#4ab8ff', shape: 'pixel', speed: 4, gravity: 2, lifeMs: 800, size: 0.1, intensity: 2 }),
], 1);
const GATHER = recipe('sig_convergence_gather', [
  PH({ anchor: 'from', motion: 'orbit', count: 110, color: CORE, color2: '#ffffff', shape: 'star', swirl: 8, speed: 0.4, drag: 0.001, lifeMs: 520, spreadMs: 420, radius: 1, height: 0.5, size: 0.08, intensity: 2.2 }),
], 0.4);

export class ConvergenceEffect implements SigEffect {
  readonly id = 'convergence';
  readonly totalMs = 3000;
  readonly root = new Group();
  private readonly halo: Mesh;
  private readonly haloThin: Mesh;
  private readonly orbs: Mesh[] = [];
  private readonly orbGlow: Mesh[] = [];
  private readonly orbTrail: Mesh[] = [];
  private readonly core: Mesh;
  private readonly coreGlow: Mesh;
  private readonly trail: Mesh;
  private readonly trailHaze: Mesh;
  private readonly flash: Mesh;
  private readonly rings: Mesh[] = [];
  private readonly ground: Mesh;
  private readonly center = new Vector3();
  private s = 1; private sa = 1;

  constructor(k: SigKit) {
    this.root.name = 'ewa:signature:convergence';
    this.halo = k.glowMesh(k.ring, 'convergence:halo', CORE, 2.8, 0.2);
    this.haloThin = k.glowMesh(k.ringThin, 'convergence:halo-thin', '#ffffff', 3, 0);
    for (let i = 0; i < 4; i++) {
      this.orbs.push(i === 1 ? k.solidMesh(k.gem, `convergence:orb:${i}`, '#6a4a1a', 1.2, '#ffd890', 4) : k.glowMesh(k.ball, `convergence:orb:${i}`, ELEMENTS[i]!, 3.2, 0.3));
      this.orbGlow.push(k.glowMesh(k.ball, `convergence:orb-glow:${i}`, ELEMENTS[i]!, 2, 0.9));
      this.orbTrail.push(k.glowMesh(k.beam, `convergence:orb-trail:${i}`, ELEMENTS[i]!, 2.4, 0.5));
      this.rings.push(k.glowMesh(k.ring, `convergence:ring:${i}`, ELEMENTS[i]!, 3, 0.2));
    }
    this.core = k.glowMesh(k.ball, 'convergence:core', '#f4fbff', 3.6, 0.2);
    this.coreGlow = k.glowMesh(k.ball, 'convergence:core-glow', CORE, 2.2, 0.9);
    this.trail = k.glowMesh(k.beam, 'convergence:trail', '#ffffff', 3.2, 0.2);
    this.trailHaze = k.glowMesh(k.beam, 'convergence:trail-haze', CORE, 2, 0.8);
    this.flash = k.glowMesh(k.ball, 'convergence:flash', '#ffffff', 2.8, 0.6);
    this.ground = k.glowMesh(k.ring, 'convergence:ground', CORE, 2.4, 0);
    this.root.add(this.halo, this.haloThin, ...this.orbs, ...this.orbGlow, ...this.orbTrail, this.core, this.coreGlow, this.trailHaze, this.trail, this.flash,
      ...this.rings, this.ground);
    this.root.visible = false;
  }

  begin(c: SigCtx): void {
    this.s = Math.min(3.2, Math.max(1.4, c.dH));
    this.sa = Math.min(3.5, Math.max(0.9, c.aH));
    this.center.copy(c.aFeet).setY(c.aFeet.y + c.aH * 0.6).addScaledVector(c.dir, c.aW * 0.3).addScaledVector(c.camF, -0.15 * this.sa);
    this.halo.position.copy(c.a).addScaledVector(c.camF, Math.max(0.3, c.aW * 0.4));
    this.halo.lookAt(c.camPos);
    this.haloThin.position.copy(this.halo.position);
    this.haloThin.quaternion.copy(this.halo.quaternion);
    for (const m of [this.flash, ...this.rings]) { m.position.copy(c.d); m.lookAt(c.camPos); }
    this.rings[1]!.rotateY(0.5); this.rings[3]!.rotateX(0.5);
    this.ground.position.copy(c.dFeet).setY(c.dFeet.y + 0.04);
    this.ground.rotation.set(-Math.PI / 2, 0, 0);
    this.root.visible = true;
  }

  frame(t: number, prev: number, c: SigCtx): void {
    const s = this.s; const sa = this.sa;
    const at = (x: number): boolean => prev < x && t >= x;
    if (at(1100)) c.onAttacker(GATHER, 500);
    // the halo swells 1100–1600, fades as the sphere leaves
    {
      const k = easeOut(seg(t, 1100, 1600));
      const a = env(t, 1100, 1200, 1650, 1900);
      const R = Math.max(0.38 * sa, c.aW * 0.5) * lerp(0.5, 1, k);
      this.halo.scale.set(R, R, 0.6);
      this.haloThin.scale.set(R * 1.15, R * 1.15, 1);
      this.halo.rotation.z = t * 0.001;
      alphaOf(this.halo, 0.45 * a);
      alphaOf(this.haloThin, 0.4 * a * (0.7 + 0.3 * Math.sin(t * 0.02)));
    }
    // the four orbs wheel round it, spiralling in, fuse 1380–1630
    for (let i = 0; i < 4; i++) {
      const fuse = seg(t, 1380 + 40 * i, 1630);
      const live = t >= 1100 && fuse < 1;
      const m = this.orbs[i]!; const g = this.orbGlow[i]!; const tr = this.orbTrail[i]!;
      if (!live) { m.visible = false; alphaOf(g, 0); alphaOf(tr, 0); continue; }
      const k = seg(t, 1100, 1630);
      const a = (i / 4) * Math.PI * 2 + 4 * k * k * Math.PI;
      const R = Math.max(0.75 * sa, c.aW * 0.85) * (1 - easeIn(k) * 0.95);
      const p = _a.copy(this.center).addScaledVector(c.camR, Math.cos(a) * R).addScaledVector(c.camF, Math.sin(a) * R * 0.6).addScaledVector(c.camU, Math.sin(a * 0.5 + i) * 0.1 * sa);
      const r = 0.05 * sa * easeOutBack(seg(t, 1100 + 50 * i, 1250 + 50 * i)) * (1 - 0.7 * fuse);
      m.visible = r > 1e-4;
      m.position.copy(p); m.scale.setScalar(Math.max(1e-4, r)); m.rotation.y = t * 0.005;
      alphaOf(m, 1);
      g.position.copy(p); g.scale.setScalar(Math.max(1e-4, r * 2.2));
      alphaOf(g, 0.35);
      // a short streak behind each orb
      if (t > 1150) {
        const back = (i / 4) * Math.PI * 2 + 4 * Math.max(0, k - 0.05) * Math.max(0, k - 0.05) * Math.PI;
        const Rb = Math.max(0.75 * sa, c.aW * 0.85) * (1 - easeIn(Math.max(0, k - 0.05)) * 0.95);
        _b.copy(this.center).addScaledVector(c.camR, Math.cos(back) * Rb).addScaledVector(c.camF, Math.sin(back) * Rb * 0.6);
        beamBetween(tr, _b, p, r * 0.5, 1);
        alphaOf(tr, 0.6);
      } else alphaOf(tr, 0);
    }
    // the core: born 1380, full by 1630, crosses the line 1600–1900
    {
      const born = easeOutBack(seg(t, 1380, 1630));
      const fly = easeIn(seg(t, 1600, 1900)) * 0.6 + seg(t, 1600, 1900) * 0.4;
      const live = t >= 1380 && t < 1920;
      _h.copy(this.center).lerp(c.d, fly);
      const r = 0.075 * sa * born * (1 + 0.08 * Math.sin(t * 0.05)) * lerp(1, 1.3, fly);
      this.core.position.copy(_h); this.core.scale.setScalar(Math.max(1e-4, r));
      this.coreGlow.position.copy(_h); this.coreGlow.scale.setScalar(Math.max(1e-4, r * 2));
      alphaOf(this.core, live ? 1 : 0);
      alphaOf(this.coreGlow, live ? 0.3 + 0.3 * pulse(t, 1580, 1700) : 0);
      const ta = t >= 1600 ? 1 - seg(t, 1900, 2250) : 0;
      if (ta > 0) {
        _b.copy(this.center).lerp(_h, t < 1900 ? 0.1 : seg(t, 1900, 2250));
        beamBetween(this.trail, _b, _h, 0.025 * s * ta, 1);
        beamBetween(this.trailHaze, _b, _h, 0.08 * s * ta, 1);
      }
      alphaOf(this.trail, ta);
      alphaOf(this.trailHaze, 0.45 * ta);
    }
    // 1900 the burst
    if (at(1900)) c.burst(SPARKS, c.d, 800);
    grow(this.flash, t, 1900, 2120, 0.2 * s, 0.6 * s, 0.7);
    for (let i = 0; i < 4; i++) grow(this.rings[i]!, t, 1900 + 70 * i, 2400 + 70 * i, 0.25 * s, (1.2 + 0.15 * i) * s, 1);
    growFlat(this.ground, t, 1900, 2500, 0.3 * s, 1.6 * s, 0.8);
  }

  end(): void { this.root.visible = false; }
}

const _a = new Vector3();
const _b = new Vector3();
const _h = new Vector3();
