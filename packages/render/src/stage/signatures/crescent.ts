/**
 * Hollow Crescent (hollowmane's Rage Form) in 3D: clock 2800 ms, impact 1780 (the client's sigfx/crescent.module.css).
 * 1100–1800 a crimson aura round the attacker (a shell and rising streaks) · 1150 a black crescent blade with a
 * crimson edge forms in front of it, standing upright and tilted, its curve towards the target · 1520 it is released
 * and flies along the line, growing · 1780 it lands: it cuts through and is gone, a hairline cut opens across the target,
 * the crescent's black wound hangs where it struck, two crimson rings, shards and embers.
 */
import { ExtrudeGeometry, Group, Shape, Vector3 } from 'three/webgpu';
import type { Mesh } from 'three/webgpu';
import { PH, alphaOf, easeIn, easeOut, easeOutBack, env, faceAlong, lerp, recipe, seg } from '../signatureKit.js';
import type { SigCtx, SigEffect, SigKit } from '../signatureKit.js';
import { grow } from './parts.js';

const RED = '#e0193a';
const HOT = '#ff4a62';

/** A crescent in XY, its curve towards +x (outer radius 1), extruded thinly along z. */
function crescentGeometry(): ExtrudeGeometry {
  const A = 1.3;
  const cx = -0.42;
  const sh = new Shape();
  sh.absarc(0, 0, 1, -A, A, false);
  const r2 = Math.hypot(Math.cos(A) - cx, Math.sin(A));
  const a2 = Math.atan2(Math.sin(A), Math.cos(A) - cx);
  sh.absarc(cx, 0, r2, a2, -a2, true);
  return new ExtrudeGeometry(sh, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.025, bevelSegments: 2, curveSegments: 40 }).translate(0, 0, -0.04);
}

const AURA = recipe('sig_crescent_aura', [
  PH({ anchor: 'from', motion: 'rise', count: 120, color: '#ff2a44', color2: '#3a0812', shape: 'streak', gravity: -4, speed: 1.2, lifeMs: 620, spreadMs: 560, radius: 0.7, height: 0.05, size: 0.16, intensity: 2.2 }),
], 0.4);
const HIT = recipe('sig_crescent_hit', [
  PH({ motion: 'burst', count: 150, color: '#c0102c', color2: '#ff6a7a', shape: 'pixel', speed: 5.2, gravity: 3, lifeMs: 560, size: 0.12, intensity: 2.6 }),
  PH({ motion: 'rise', count: 80, color: '#ff2a44', color2: '#ffb0a0', shape: 'streak', gravity: -3, speed: 1, lifeMs: 900, spreadMs: 300, radius: 0.5, size: 0.12, intensity: 2 }),
], 1);

export class CrescentEffect implements SigEffect {
  readonly id = 'crescent';
  readonly totalMs = 2800;
  readonly root = new Group();
  private readonly geo = crescentGeometry();
  private readonly blade = new Group();     // lookAt the target
  private readonly roll = new Group();      // the tilt about the line
  private readonly core: Mesh;
  private readonly edge: Mesh;
  private readonly shell: Mesh;
  private readonly cut: Mesh;
  private readonly cutHaze: Mesh;
  private readonly wound = new Group();
  private readonly woundCore: Mesh;
  private readonly woundEdge: Mesh;
  private readonly rings: Mesh[] = [];
  private readonly start = new Vector3();
  private readonly goal = new Vector3();
  private s = 1; private sa = 1;

  constructor(k: SigKit) {
    this.root.name = 'ewa:signature:crescent';
    const body = new Group();
    this.core = k.mesh(this.geo, true, 'crescent:blade');
    const ud = this.core.userData as { sigColor: Vector3; sigColor2: Vector3 };
    ud.sigColor.set(0.004, 0.001, 0.002); ud.sigColor2.set(3.2, 0.12, 0.2);
    this.edge = k.glowMesh(this.geo, 'crescent:edge', HOT, 3, 0.9);
    this.edge.scale.set(1.06, 1.06, 2.2);
    body.add(this.core, this.edge);
    this.roll.add(body);
    this.blade.add(this.roll);
    this.shell = k.glowMesh(k.ball, 'crescent:aura', RED, 2.2, 1);
    this.cut = k.glowMesh(k.box, 'crescent:cut', '#fff0f2', 5, 0);
    this.cutHaze = k.glowMesh(k.box, 'crescent:cut-haze', HOT, 2.4, 0.4);
    const wb = new Group();
    this.woundCore = k.mesh(this.geo, true, 'crescent:wound');
    const wd = this.woundCore.userData as { sigColor: Vector3; sigColor2: Vector3 };
    wd.sigColor.set(0.002, 0, 0.001); wd.sigColor2.set(2.4, 0.06, 0.12);
    this.woundEdge = k.glowMesh(this.geo, 'crescent:wound-edge', RED, 2.6, 0.9);
    this.woundEdge.scale.set(1.08, 1.08, 2);
    wb.add(this.woundCore, this.woundEdge);
    this.wound.add(wb);
    for (let i = 0; i < 2; i++) this.rings.push(k.glowMesh(k.ring, `crescent:ring:${i}`, i === 0 ? RED : '#ff8a9a', 3, 0.2));
    this.root.add(this.blade, this.shell, this.cut, this.cutHaze, this.wound, ...this.rings);
    this.root.visible = false;
  }

  begin(c: SigCtx): void {
    this.s = Math.min(3.2, Math.max(1.4, c.dH));
    this.sa = Math.min(3.5, Math.max(0.9, c.aH));
    this.start.copy(c.aFeet).setY(c.aFeet.y + c.aH * 0.55).addScaledVector(c.dir, c.aW * 0.45 + 0.3);
    this.goal.copy(c.d);
    this.shell.position.copy(c.a);
    this.shell.scale.set(c.aW * 0.62, c.aH * 0.6, c.aW * 0.62);
    this.roll.rotation.z = -0.25;
    // the hairline cut: a thin bright bar across the target, diagonal in the camera's plane
    for (const m of [this.cut, this.cutHaze]) {
      m.position.copy(c.d);
      m.lookAt(_t.copy(c.d).sub(c.camF));
      m.rotateZ(0.7);
    }
    this.wound.position.copy(c.d);
    faceAlong(this.wound, _t.copy(c.d).sub(c.a).normalize(), c.camF, 0.5);
    this.wound.rotateZ(-0.45);
    for (const r of this.rings) { r.position.copy(c.d); r.lookAt(c.camPos); }
    this.root.visible = true;
  }

  frame(t: number, prev: number, c: SigCtx): void {
    const s = this.s; const sa = this.sa;
    const at = (x: number): boolean => prev < x && t >= x;
    if (at(1100)) c.onAttacker(AURA, 700);
    // the aura
    alphaOf(this.shell, env(t, 1100, 1200, 1700, 1820) * (0.2 + 0.08 * Math.sin(t * 0.03)));
    // the blade: forms 1150 – 1300, hovers, flies 1520 – 1780 (easing in), cuts through to 1860
    const R0 = Math.max(0.45 * sa, 0.5 * s);
    let k = 0; let sc = 0;
    if (t >= 1150 && t < 1520) { k = 0; sc = R0 * easeOutBack(seg(t, 1150, 1300)) * (1 + 0.04 * Math.sin(t * 0.05)); }
    else if (t >= 1520 && t < 1780) { k = easeIn(seg(t, 1520, 1780)); sc = lerp(R0, 0.75 * s, k); }
    else if (t >= 1780 && t < 1860) { k = 1 + 0.35 * seg(t, 1780, 1860); sc = 0.75 * s * (1 - seg(t, 1780, 1860)); }
    this.blade.visible = sc > 1e-3;
    if (this.blade.visible) {
      this.blade.position.copy(this.start).lerp(this.goal, k);
      faceAlong(this.blade, _u.copy(this.goal).sub(this.start).normalize(), c.camF, 0.5);
      this.blade.scale.setScalar(sc);
      this.roll.rotation.z = -0.25 + (t >= 1520 ? 0.2 * seg(t, 1520, 1780) : 0);
      alphaOf(this.edge, t < 1520 ? 0.55 + 0.25 * Math.sin(t * 0.04) : 0.95);
    }
    // 1780 the hit
    if (at(1780)) c.burst(HIT, c.d, 900);
    const ck = seg(t, 1780, 1840);
    const cl = 1.5 * s * easeOut(ck);
    const fade = 1 - seg(t, 2000, 2350);
    this.cut.scale.set(Math.max(1e-4, cl), 0.012 * s, 0.012 * s);
    this.cutHaze.scale.set(Math.max(1e-4, cl * 1.05), 0.06 * s, 0.06 * s);
    alphaOf(this.cut, t >= 1780 ? fade : 0);
    alphaOf(this.cutHaze, t >= 1780 ? fade * 0.6 : 0);
    // the wound: the crescent's black shape hangs where it struck, shrinking away
    const wk = seg(t, 1800, 2600);
    this.wound.visible = t >= 1790 && wk < 1;
    this.wound.scale.setScalar(Math.max(1e-4, 0.6 * s * lerp(1.05, 0.2, easeIn(wk))));
    alphaOf(this.woundEdge, 0.8 * (1 - wk));
    grow(this.rings[0]!, t, 1780, 2200, 0.3 * s, 1.15 * s, 1);
    grow(this.rings[1]!, t, 1860, 2300, 0.2 * s, 0.85 * s, 0.8);
  }

  end(): void { this.root.visible = false; }

  dispose(): void { this.geo.dispose(); }
}

const _t = new Vector3();
const _u = new Vector3();
