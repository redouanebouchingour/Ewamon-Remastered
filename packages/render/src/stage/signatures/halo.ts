/**
 * Fourfold Halo (vespera), in 3D. See stage/signature.ts.
 */
import { Group, Vector3 } from 'three/webgpu';
import type { Mesh } from 'three/webgpu';
import { alphaOf, easeIn, easeOut, easeOutBack, lerp, PH, recipe, seg } from '../signatureKit.js';
import type { SigCtx, SigEffect , SigKit} from '../signatureKit.js';

// =========================================================================================================================
// Fourfold Halo (vespera): clock 3200 ms; impact 1760, then a blow every 220 ms (1760 / 1980 / 2200 / 2420: the client's
// MULTI_HIT_GAP_MS, one per damage frame). The same beats as the client's sigfx/halo.module.css:
// 1100 the gold sigil on its brow opens, psychic rings pulse off it · 1150–1360 four gold halos ring open round the
// target, one after another, each standing in 3D at a corner of it (two behind, two in front) and facing it ·
// 1480 the first violet gauntleted fist comes through its halo · 1560 the sigil flares and a gold ray marks the target ·
// 1680 the fist draws back · 1760 it strikes: a violet burst and a shock ring · the next three fists follow 220 ms apart
// · 2420 the last blow: a gold and violet sphere, two shockwaves, a ground ring, sparks · 2560 the halos close, gone by
// 2720; the rest fades by 2900.
// =========================================================================================================================

const HALO_GOLD = '#ffd45a';
const HALO_PALE = '#fff8e0';
const HALO_VIOLET = '#8a4dff';
const HALO_LILAC = '#d8b8ff';

/** Halo corners round the target: camera right, up, depth (+ = behind the target) and the order the blows land in. */
const HALO_CORNERS: readonly { readonly x: number; readonly y: number; readonly z: number; readonly order: number }[] = [
  { x: -1, y: 1, z: 1, order: 0 },    // top left, behind
  { x: 1, y: 1, z: -1, order: 2 },    // top right, in front
  { x: -1, y: -1, z: -1, order: 3 },  // bottom left, in front
  { x: 1, y: -1, z: 1, order: 1 },    // bottom right, behind
];

const HALO_HIT = recipe('sig_halo_hit', [
  PH({ motion: 'burst', count: 70, color: HALO_VIOLET, color2: '#f0e4ff', speed: 3.6, lifeMs: 360, size: 0.13, intensity: 2.8 }),
]);
const HALO_FINAL = recipe('sig_halo_final', [
  PH({ motion: 'burst', count: 110, color: HALO_GOLD, color2: HALO_LILAC, shape: 'star', speed: 5.2, gravity: 4, drag: 1.2, lifeMs: 760, size: 0.2, sizeEnd: 0.3, intensity: 2.6 }),
  PH({ motion: 'burst', count: 180, color: HALO_VIOLET, color2: '#ffffff', speed: 6.5, lifeMs: 460, size: 0.12, intensity: 2.6 }),
], 1);
const HALO_CHARGE = recipe('sig_halo_charge', [
  PH({ anchor: 'from', motion: 'orbit', count: 46, color: HALO_GOLD, color2: HALO_LILAC, shape: 'star', swirl: 4.5, radius: 0.75, speed: 0.6, drag: 0.001, lifeMs: 700, spreadMs: 420, height: 0.7, size: 0.12, sizeEnd: 0.1, intensity: 2.2 }),
], 0.3);

interface HaloHand {
  readonly group: Group;       // at the fist, +z towards the target
  readonly parts: Mesh[];      // the solid parts
  readonly shell: Mesh;        // a violet glow round the fist
  readonly arm: Mesh;          // the forearm, a violet glow fading off
  readonly hit: Mesh;          // the shock ring where it lands
  readonly corner: Vector3;    // the halo centre
  readonly off: Vector3;       // halo centre − target centre
  readonly hitAt: Vector3;
  order: number;
}

export class HaloEffect implements SigEffect {
  readonly id = 'halo';
  readonly totalMs = 3200;
  readonly root = new Group();
  private readonly sigil: Mesh;
  private readonly sigilGlow: Mesh;
  private readonly ripples: Mesh[] = [];
  private readonly halos: { readonly g: Group; readonly ring: Mesh; readonly inner: Mesh; readonly fill: Mesh }[] = [];
  private readonly hands: HaloHand[] = [];
  private readonly rayCore: Mesh;
  private readonly rayHaze: Mesh;
  private readonly finalCore: Mesh;
  private readonly finalHaze: Mesh;
  private readonly shocks: Mesh[] = [];
  private readonly ground: Mesh;
  private readonly brow = new Vector3();
  private s = 1;    // the target's size (m)
  private sa = 1;   // the attacker's size (m)

  constructor(k: SigKit) {
    this.root.name = 'ewa:signature:halo';
    this.sigil = k.solidMesh(k.gem, 'halo:sigil', '#120a26', 1, HALO_GOLD, 5);
    this.sigilGlow = k.glowMesh(k.ball, 'halo:sigil-glow', HALO_GOLD, 1.6, 0.6);
    this.root.add(this.sigil, this.sigilGlow);
    for (let i = 0; i < 3; i++) {
      const r = k.glowMesh(k.ringThin, `halo:ripple:${i}`, i === 1 ? HALO_GOLD : HALO_VIOLET, 3, 0);
      this.ripples.push(r); this.root.add(r);
    }
    for (let i = 0; i < 4; i++) {
      const g = new Group();
      g.name = `halo:halo:${i}`;
      const ring = k.glowMesh(k.ring, `halo:ring:${i}`, HALO_GOLD, 3.4, 0.35);
      const inner = k.glowMesh(k.ringThin, `halo:inner:${i}`, HALO_PALE, 2.2, 0);
      inner.scale.setScalar(0.78);
      const fill = k.glowMesh(k.disc, `halo:fill:${i}`, HALO_VIOLET, 0.9, 0);
      g.add(ring, inner, fill);
      this.halos.push({ g, ring, inner, fill });
      this.root.add(g);
    }
    for (let i = 0; i < 4; i++) this.hands.push(this.buildHand(k, i));
    this.rayCore = k.glowMesh(k.beam, 'halo:ray', HALO_PALE, 3.2, 0);
    this.rayHaze = k.glowMesh(k.beam, 'halo:ray-haze', HALO_GOLD, 1.5, 0.7);
    this.finalCore = k.glowMesh(k.ball, 'halo:final', HALO_PALE, 3, 0.25);
    this.finalHaze = k.glowMesh(k.ball, 'halo:final-haze', HALO_VIOLET, 2, 0.8);
    for (let i = 0; i < 2; i++) {
      const sh = k.glowMesh(k.ring, `halo:shock:${i}`, i === 0 ? HALO_VIOLET : HALO_GOLD, 3, 0.2);
      this.shocks.push(sh);
    }
    this.ground = k.glowMesh(k.ring, 'halo:ground', HALO_GOLD, 2.6, 0);
    this.root.add(this.rayCore, this.rayHaze, this.finalCore, this.finalHaze, ...this.shocks, this.ground);
    this.root.visible = false;
  }

  /** A violet gauntleted fist pointing +z (the group's lookAt axis): knuckles in front, a gold cuff, a glowing forearm. */
  private buildHand(k: SigKit, i: number): HaloHand {
    const group = new Group();
    group.name = `halo:hand:${i}`;
    const body = new Group();            // built along +x, turned so +x → +z
    body.rotation.y = -Math.PI / 2;
    group.add(body);
    const violet = '#4a2fa8'; const rim = HALO_LILAC;
    const parts: Mesh[] = [];
    const fist = k.solidMesh(k.box, `halo:fist:${i}`, violet, 1, rim, 4.5);
    fist.scale.set(0.26, 0.26, 0.24); fist.position.set(0, 0, 0);
    parts.push(fist);
    // four curled fingers across the front, a thumb along the side
    for (let f = 0; f < 4; f++) {
      const fin = k.solidMesh(k.capsule, `halo:finger:${i}:${f}`, '#6b4ad8', 1, rim, 5);
      fin.rotation.z = Math.PI / 2;      // a curled finger standing up the fist's front, four side by side
      fin.scale.set(0.1, 0.068, 0.068);
      fin.position.set(0.135, 0.01, -0.096 + f * 0.064);
      parts.push(fin);
    }
    const thumb = k.solidMesh(k.capsule, `halo:thumb:${i}`, '#6b4ad8', 1, rim, 5);
    thumb.scale.set(0.16, 0.06, 0.06); thumb.position.set(0.06, -0.1, 0.12); thumb.rotation.y = 0.35;
    parts.push(thumb);
    const cuff = k.solidMesh(k.ring, `halo:cuff:${i}`, '#ffb820', 1.6, HALO_PALE, 3.5);
    cuff.rotation.y = Math.PI / 2;      // the torus axis along x
    cuff.scale.set(0.15, 0.15, 0.5); cuff.position.set(-0.17, 0, 0);
    parts.push(cuff);
    const wrist = k.solidMesh(k.rod, `halo:wrist:${i}`, '#2a1a4a', 1, rim, 3);
    wrist.scale.set(0.16, 0.12, 0.12); wrist.position.set(-0.2, 0, 0);
    parts.push(wrist);
    body.add(...parts);
    const arm = k.glowMesh(k.rod, `halo:arm:${i}`, HALO_VIOLET, 2.4, 0.9);
    arm.scale.set(0.5, 0.11, 0.11); arm.position.set(-0.5, 0, 0);
    const shell = k.glowMesh(k.ball, `halo:shell:${i}`, HALO_VIOLET, 1.8, 0.9);
    shell.scale.setScalar(0.26);
    body.add(arm, shell);
    const hit = k.glowMesh(k.ring, `halo:hit:${i}`, HALO_GOLD, 3, 0.1);
    this.root.add(group, hit);
    return { group, parts, shell, arm, hit, corner: new Vector3(), off: new Vector3(), hitAt: new Vector3(), order: HALO_CORNERS[i]!.order };
  }

  begin(c: SigCtx): void {
    this.s = Math.min(3.2, Math.max(1.4, c.dH));   // a small target still gets a readable effect
    this.sa = Math.min(3.5, Math.max(0.9, c.aH));
    const s = this.s;
    // the brow: high on the attacker, a little towards the target and the camera
    this.brow.copy(c.aFeet).setY(c.aFeet.y + c.aH * 0.8).addScaledVector(c.dir, c.aW * 0.08).addScaledVector(c.camF, -0.15);
    this.sigil.position.copy(this.brow);
    this.sigilGlow.position.copy(this.brow);
    for (const r of this.ripples) { r.position.copy(this.brow); r.lookAt(c.d); }
    for (let i = 0; i < 4; i++) {
      const k = HALO_CORNERS[i]!;
      const h = this.hands[i]!;
      h.off.set(0, 0, 0)
        .addScaledVector(c.camR, k.x * Math.max(0.8 * s, c.dW * 0.62))
        .addScaledVector(c.camU, k.y * 0.42 * s)
        .addScaledVector(c.camF, k.z * 0.55 * s);
      h.corner.copy(c.d).add(h.off);
      h.hitAt.copy(c.d).addScaledVector(h.off, 0.2);
      const halo = this.halos[i]!;
      halo.g.position.copy(h.corner);
      halo.g.lookAt(c.d);
      h.group.lookAt(c.d);   // (re-aimed every frame from its own position)
      h.hit.position.copy(h.hitAt);
      h.hit.lookAt(h.corner);
    }
    // the ray: from the brow to the target's centre
    for (const m of [this.rayCore, this.rayHaze]) { m.position.copy(this.brow); m.lookAt(c.d); }
    this.finalCore.position.copy(c.d); this.finalHaze.position.copy(c.d);
    this.shocks[0]!.position.copy(c.d); this.shocks[0]!.lookAt(c.camPos);
    this.shocks[1]!.position.copy(c.d);
    this.shocks[1]!.lookAt(_t.copy(c.d).add(c.camU).addScaledVector(c.camF, -0.6));
    this.ground.position.copy(c.dFeet).setY(c.dFeet.y + 0.04);
    this.ground.rotation.set(-Math.PI / 2, 0, 0);
    this.root.visible = true;
  }

  frame(t: number, prev: number, c: SigCtx): void {
    const s = this.s; const sa = this.sa;
    const at = (x: number): boolean => prev < x && t >= x;
    if (at(1100)) c.onAttacker(HALO_CHARGE, 700);

    // ---- 1100 the brow sigil opens (a gold-rimmed gem spinning), flares at 1560, gone by 2050
    {
      const open = easeOutBack(seg(t, 1100, 1220));
      const flare = t < 1560 ? 0 : Math.max(0, 1 - Math.abs(t - 1600) / 90);
      const out = seg(t, 1880, 2050);
      const sc = 0.085 * sa * open * (1 + 0.45 * flare) * (1 - 0.3 * out);
      this.sigil.scale.set(sc * 0.8, sc * 1.25, sc * 0.8);
      this.sigil.rotation.y = t * 0.004;
      this.sigil.visible = t >= 1100 && out < 1 && sc > 1e-4;
      this.sigilGlow.scale.setScalar(Math.max(1e-4, 0.075 * sa * open * (1 + 0.8 * flare)));
      alphaOf(this.sigilGlow, t < 1100 ? 0 : (0.35 + 0.45 * flare) * (1 - out));
    }
    // ---- psychic rings pulse off the brow towards the target (a 540 ms cycle, 1100 – 1680)
    for (let i = 0; i < 3; i++) {
      const r = this.ripples[i]!;
      const live = t >= 1100 && t < 1700;
      const ph = ((t - 1100 + i * 180) % 540) / 540;
      const sc = 0.16 * sa * lerp(0.5, 2.8, easeOut(ph));
      r.scale.setScalar(Math.max(1e-4, sc));
      r.position.copy(this.brow).addScaledVector(c.dir, ph * 0.35 * sa);
      alphaOf(r, live ? (1 - ph) * 0.95 * (1 - seg(t, 1600, 1700)) : 0);
    }
    // ---- 1150 the halos ring open one after another, turn slowly, close at 2560
    for (let i = 0; i < 4; i++) {
      const h = this.halos[i]!;
      const t0 = 1150 + i * 70;
      const open = t < t0 ? 0 : t < t0 + 70 ? lerp(0.1, 1.2, easeOut(seg(t, t0, t0 + 70))) : lerp(1.2, 1, seg(t, t0 + 70, t0 + 120));
      const swell = t < 2560 ? 0 : seg(t, 2560, 2640);
      const close = seg(t, 2640, 2720);
      const R = 0.3 * s * open * (1 + 0.12 * swell) * (1 - 0.95 * close);
      h.g.scale.setScalar(Math.max(1e-4, R));
      h.ring.rotation.z = t * 0.0012 * (i % 2 === 0 ? 1 : -1);
      const shimmer = 0.85 + 0.15 * Math.sin(t * 0.021 + i * 1.7);
      const a = t < t0 ? 0 : (1 - close) * shimmer;
      alphaOf(h.ring, a);
      alphaOf(h.inner, a * 0.8);
      alphaOf(h.fill, a * 0.3);
    }
    // ---- 1560 the ray reaches out to the target (80 ms), fades as the first blow lands
    {
      const L = _t.copy(c.d).sub(this.brow).length();
      const grow = easeOut(seg(t, 1560, 1640));
      const fade = seg(t, 1700, 1890);
      const thin = 1 - 0.8 * fade;
      this.rayCore.scale.set(0.018 * s * thin, 0.018 * s * thin, Math.max(1e-4, L * grow));
      this.rayHaze.scale.set(0.07 * s * thin, 0.07 * s * thin, Math.max(1e-4, L * grow));
      const a = t < 1560 ? 0 : 1 - fade;
      alphaOf(this.rayCore, a);
      alphaOf(this.rayHaze, a * 0.5);
    }
    // ---- the four fists: through the halo (1480 + d), draw back (1680 + d), strike (1760 + d), gone by 1920 + d
    for (const h of this.hands) {
      const d = h.order * 220;
      const t0 = 1480 + d;
      const live = t >= t0 && t < 1940 + d;
      // k: how far out along the halo's offset the fist stands (1 = in the halo's plane, 0 = the target's centre)
      let k: number; let sc: number;
      if (t < 1550 + d) { k = lerp(1.35, 1.05, easeOut(seg(t, t0, 1550 + d))); sc = lerp(0.3, 1, easeOut(seg(t, t0, 1550 + d))); }
      else if (t < 1680 + d) { k = lerp(1.05, 1.22, easeOut(seg(t, 1550 + d, 1680 + d))); sc = lerp(1, 1.06, seg(t, 1550 + d, 1680 + d)); }
      else if (t < 1760 + d) { k = lerp(1.22, 0.3, easeIn(seg(t, 1680 + d, 1760 + d))); sc = lerp(1.06, 1.2, seg(t, 1680 + d, 1760 + d)); }
      else if (t < 1810 + d) { k = lerp(0.3, 0.42, easeOut(seg(t, 1760 + d, 1810 + d))); sc = 1.15; }
      else { k = lerp(0.42, 0.7, seg(t, 1810 + d, 1940 + d)); sc = lerp(1.15, 0.5, seg(t, 1810 + d, 1940 + d)); }
      h.group.visible = live;
      if (live) {
        h.group.position.copy(c.d).addScaledVector(h.off, k);
        h.group.lookAt(c.d);
        h.group.scale.setScalar(0.85 * s * sc);
        const fade = seg(t, 1810 + d, 1940 + d);
        for (const p of h.parts) p.visible = fade < 0.55;
        const strike = t >= 1680 + d && t < 1800 + d ? 1 : 0;
        alphaOf(h.shell, (0.4 + 0.5 * strike) * (1 - fade));
        alphaOf(h.arm, (0.55 - 0.25 * seg(t, 1550 + d, 1680 + d)) * (1 - fade));
      }
      // the blow: a burst and a shock ring where the fist lands
      if (at(1760 + d)) c.burst(HALO_HIT, h.hitAt, 360);
      const hk = seg(t, 1760 + d, 1990 + d);
      h.hit.scale.setScalar(Math.max(1e-4, 0.2 * s * lerp(0.6, 2.4, easeOut(hk))));
      alphaOf(h.hit, t >= 1760 + d ? (1 - hk) * 1.1 : 0);
    }
    // ---- 2420 the last blow: a gold and violet sphere, two shockwaves, a ring along the ground, sparks
    if (at(2420)) c.burst(HALO_FINAL, c.d, 760);
    {
      const k = seg(t, 2420, 2880);
      const on = t >= 2420 ? 1 : 0;
      this.finalCore.scale.setScalar(Math.max(1e-4, 0.42 * s * lerp(0.3, 1.25, easeOut(seg(t, 2420, 2600)))));
      alphaOf(this.finalCore, on * (1 - seg(t, 2470, 2720)) * 1.2);
      this.finalHaze.scale.setScalar(Math.max(1e-4, 0.75 * s * lerp(0.3, 1.6, easeOut(k))));
      alphaOf(this.finalHaze, on * (1 - k) * 0.7);
      for (let i = 0; i < 2; i++) {
        const sk = seg(t, 2420 + i * 90, 2800 + i * 90);
        this.shocks[i]!.scale.setScalar(Math.max(1e-4, 0.5 * s * lerp(0.25, 2.7, easeOut(sk))));
        alphaOf(this.shocks[i]!, t >= 2420 + i * 90 ? (1 - sk) * 1.1 : 0);
      }
      const gk = seg(t, 2440, 2910);
      this.ground.scale.set(Math.max(1e-4, 0.85 * s * lerp(0.3, 1.9, easeOut(gk))), Math.max(1e-4, 0.85 * s * lerp(0.3, 1.9, easeOut(gk))), 0.6);
      alphaOf(this.ground, t >= 2440 ? (1 - gk) : 0);
    }
  }

  end(): void { this.root.visible = false; }
}

const _t = new Vector3();
