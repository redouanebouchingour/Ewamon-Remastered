/**
 * Signature moves in 3D (the client's `battle/signatures.ts`, `fx`): the move's own effect built in the arena out of
 * real geometry (tori, spheres, beams, a gauntleted fist) between the two battlers, instead of an SVG layer over the
 * canvas. The client keeps its DOM cut-in band (portrait, name, letterbox); when `play` returns true it drops its SVG
 * effect layer and its dim, and this system dims the world itself (post exposure / vignette, restored exactly).
 *
 * Clock: the cinematic's full clock (ms from its `start` frame, the cut-in band included), the same one the client's
 * overlay and its `sigfx/*.module.css` keyframes use. `play(…, { skipMs, clock })`: `clock()` is the battle timeline's
 * ms since the `start` frame (hitstop and crit slow-mo included); a short cinematic starts `skipMs` in. Without a clock
 * the system counts the scaled frame time itself (the sandbox).
 *
 * Budget: every effect is built at construction and hidden; two shared materials (`glow`: additive, fresnel-shaded;
 * `solid`: opaque, unlit, fresnel rim) read their per-mesh colour and alpha through `userData`, so a signature adds no
 * program mid-battle (C13) and no punctual light; both are compiled in the warm-up frame (`warmupObjects`). Particles
 * go through the pooled `VfxSystem` (`spawnRecipe`). `update` allocates nothing.
 */
import { Group, Vector3 } from 'three/webgpu';
import type { Object3D, PerspectiveCamera, UniformNode } from 'three/webgpu';
import { SigCtx, SigKit, alphaOf, lerp, seg } from './signatureKit.js';
import type { SigEffect, SignatureAnchor } from './signatureKit.js';
import { SIGNATURE_EFFECTS } from './signatures/index.js';
import type { VfxSystem } from './vfx.js';

export type { SignatureAnchor } from './signatureKit.js';

/** The signature effects drawn in 3D (the client's `SignatureFx` ids); the others stay on the client's SVG layer. */
export const SIGNATURE_3D_IDS: readonly string[] = Object.freeze(SIGNATURE_EFFECTS.map((e) => e.id));

export function isSignature3d(fx: string): boolean {
  return (SIGNATURE_3D_IDS as readonly string[]).includes(fx);
}

export const SIGNATURE = Object.freeze({
  /** World dimming while a signature plays: post exposure × `exposureDim`, vignette up to `vignetteDim`. */
  exposureDim: 0.62, vignetteDim: 0.5,
  /** The dim comes in over `dimInMs` from the clock's start and goes over `dimOutMs`, ending `dimEndMs` before the total. */
  dimInMs: 200, dimOutMs: 400, dimEndMs: 100,
});


export interface SignaturePlayOptions {
  /** ms into the full clock the cinematic starts at (a short cinematic skips its cut-in) */
  readonly skipMs: number;
  /** the battle timeline's ms since the cinematic's `start` frame; absent: the system's own scaled frame time */
  readonly clock?: (() => number) | null;
}

export interface SignatureDeps {
  readonly parent: Object3D;
  readonly vfx: VfxSystem;
  readonly camera: PerspectiveCamera;
  readonly post?: { readonly exposure: UniformNode<'float', number>; readonly vignette: UniformNode<'float', number> } | null;
}

// ---- the system ---------------------------------------------------------------------------------------------------------

export class SignatureSystem {
  /** the shared materials and geometries (the staged sequences draw with them too) */
  readonly kit = new SigKit();
  private readonly effects = new Map<string, SigEffect>();
  private readonly ctx = new SigCtx();
  private current: SigEffect | null = null;
  private clock: (() => number) | null = null;
  private skip = 0;
  private own = 0;       // ms since play (no clock)
  private prevT = 0;
  private savedExposure = 1;
  private savedVignette = 0;
  private dimmed = false;
  private readonly root = new Group();
  private readonly tmpAnchor: { feet: Vector3; height: number } = { feet: new Vector3(), height: 1 };
  private readonly fromAnchor: { feet: Vector3; height: number } = { feet: new Vector3(), height: 1.6 };
  private disposed = false;

  constructor(private readonly d: SignatureDeps) {
    this.root.name = 'ewa:signatures';
    d.parent.add(this.root);
    for (const make of SIGNATURE_EFFECTS) { const e = make.create(this.kit); this.effects.set(e.id, e); this.root.add(e.root); }
    const c = this.ctx;
    c.burst = (r, at, ms) => {
      this.tmpAnchor.feet.copy(at);
      this.d.vfx.spawnRecipe(r, this.fromAnchor, this.tmpAnchor, at, ms);
    };
    c.onAttacker = (r, ms) => {
      this.d.vfx.spawnRecipe(r, this.fromAnchor, this.fromAnchor, c.a, ms);
    };
  }

  /** Whether `fx` has a 3D effect. */
  has(fx: string): boolean { return this.effects.has(fx); }

  /** The signature playing, if any. */
  get playing(): string | null { return this.current?.id ?? null; }

  /** The full clock's current ms (−1 when nothing plays). */
  get time(): number { return this.current === null ? -1 : this.now(); }

  /**
   * Plays signature `fx` from `from` at `to`. Returns false (and plays nothing) when `fx` has no 3D effect; a running
   * signature is replaced.
   */
  play(fx: string, from: SignatureAnchor, to: SignatureAnchor, o: SignaturePlayOptions): boolean {
    if (this.disposed) return false;
    const e = this.effects.get(fx);
    if (e === undefined) return false;
    this.stop();
    this.ctx.set(from, to, this.d.camera);
    this.fromAnchor.feet.copy(from.feet); this.fromAnchor.height = from.height;
    this.tmpAnchor.height = 1;
    this.current = e;
    this.clock = o.clock ?? null;
    this.skip = Math.max(0, o.skipMs);
    this.own = 0;
    this.prevT = this.now();
    e.begin(this.ctx);
    const post = this.d.post;
    if (post) { this.savedExposure = post.exposure.value; this.savedVignette = post.vignette.value; this.dimmed = true; }
    this.frame();
    return true;
  }

  /** Ends the running signature at once (a timeline cut short, battle end, resync); the world's exposure is restored. */
  stop(): void {
    if (this.current !== null) this.current.end();
    this.current = null;
    this.clock = null;
    if (this.dimmed && this.d.post) { this.d.post.exposure.value = this.savedExposure; this.d.post.vignette.value = this.savedVignette; }
    this.dimmed = false;
  }

  /** Per frame (the stage's update). Zero allocation. */
  update(dtScaledMs: number): void {
    if (this.disposed || this.current === null) return;
    this.own += Math.max(0, dtScaledMs);
    this.frame();
  }

  /** A mesh per shared material for the renderer's warm-up frame. */
  warmupObjects(): Object3D[] {
    const g = this.kit.glowMesh(this.kit.ball, 'ewa:signature-glow-warmup', '#ffffff', 1, 0.5);
    alphaOf(g, 0.5);
    g.scale.setScalar(0.2);
    const s = this.kit.solidMesh(this.kit.box, 'ewa:signature-solid-warmup', '#000000', 1, '#ffffff', 1);
    s.scale.setScalar(0.2);
    g.visible = true; s.visible = true;
    for (const m of [g, s]) m.userData.ewaCompileDeferred = true;   // needed by a battle, not a zone's first frame
    return [g, s];
  }

  dispose(): void {
    if (this.disposed) return;
    this.stop();
    this.disposed = true;
    this.root.removeFromParent();
    for (const e of this.effects.values()) e.dispose?.();
    this.kit.dispose();
  }

  private now(): number {
    return this.skip + (this.clock !== null ? this.clock() : this.own);
  }

  private frame(): void {
    const e = this.current;
    if (e === null) return;
    const t = this.now();
    if (t >= e.totalMs) { this.stop(); return; }
    e.frame(t, this.prevT, this.ctx);
    this.prevT = t;
    const post = this.d.post;
    if (post && this.dimmed) {
      const S = SIGNATURE;
      const end = e.totalMs - S.dimEndMs;
      const dim = Math.min(seg(t - this.skip, 0, S.dimInMs), 1 - seg(t, end - S.dimOutMs, end));
      post.exposure.value = this.savedExposure * lerp(1, S.exposureDim, dim);
      post.vignette.value = lerp(this.savedVignette, Math.max(this.savedVignette, S.vignetteDim), dim);
    }
  }
}
