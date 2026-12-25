/**
 * The catch as the camera sees it (stage/battleCatch.ts plays it; this only films it). It cuts in as the orb strikes, goes down to the
 * ground with it and stays there for the shakes: each one a little closer, the light round it a little lower, and after the last
 * a breath held. Then either the creature bursts out and the lens is home before it has settled, or the orb clicks shut and the creature
 * steps out of it once more, seen from in front, and the shot stays with it until the battle is put away.
 *
 * It borrows the rig's staged shot (`rig.cine`, which also takes the plates off the screen), exposure and vignette, and gives them back.
 * With the camera motion off (reduced effects) none of it plays and the catch happens in the battle pose. Zero allocation per frame.
 */
import { Vector3 } from 'three/webgpu';
import type { UniformNode } from 'three/webgpu';
import type { DioramaRig } from '../camera/rig.js';
import { easeOut, lerp, seg } from './signatureKit.js';

export const CATCH_FILM = Object.freeze({
  /** the strike: the creature drawn into the orb */
  pull: Object.freeze({ fov: 40, share: 0.5, minM: 1.7, upM: 0.35, upH: 0.35 }),
  /** the orb on the ground: its distance in radii, how much of that the shakes close, how far the lens drifts round it (degrees) */
  orb: Object.freeze({ fov: 30, radii: 11, minM: 1.4, close: 0.32, driftDeg: [16, -12] as const, upR: 1.5, minUpM: 0.2 }),
  /** the creature again: the share of the frame it fills and the drift */
  show: Object.freeze({ fov: 34, share: 0.5, minM: 1.5, maxM: 7.5, fromK: 1.28, driftDeg: [14, -6] as const, upM: 0.14, upH: 0.22 }),
  /** light: at the first shake and after the last one (x the zone's exposure; the vignette) */
  dim: [0.8, 0.46] as const, vignette: [0.34, 0.7] as const,
  /** the breath after a shake goes on closing in for so long (ms) */
  breathMs: 900,
  /** a break-out: this long (ms) on the bursting orb, the share of the phase the lens is away */
  burstMs: 130, awayShare: 0.62,
  homeMs: 420,
  /** the result card stands in the middle: the creature moves aside, by this much (NDC) over so long (ms) */
  aside: 0.5, asideMs: 700,
  /** the lens keeps this far (m) above the ground under it, and its look this far above what lies between */
  overM: 0.26, clearM: 0.1,
  /** nothing this tall (m) is filmed: a raid's giant has a camera of its own */
  maxH: 5,
});

export interface CatchFilmDeps {
  readonly rig: DioramaRig;
  readonly post: { readonly exposure: UniformNode<'float', number>; readonly vignette: UniformNode<'float', number> } | null;
  /** the camera keeps still (reduced effects) */
  calm(): boolean;
  /** the other creatures leave the picture while the lens is close */
  alone(on: boolean): void;
  /** the ground at (x, z) where the battle stands on it (in the wild); null on a ring */
  ground?(x: number, z: number): number | null;
}

/** Where everything is this frame (world, m): the orb and its radius, the creature's own feet and box. */
export interface CatchScene { readonly orb: Vector3; r: number; readonly feet: Vector3; h: number; w: number }

const DEG = Math.PI / 180;
const _d = new Vector3();
const smooth = (u: number): number => u * u * (3 - 2 * u);

export class CatchFilm {
  private on = false;
  private alone = false;
  private home = -1;
  private exposure = 1; private vignette = 0;
  /** ms spent resting after the shake that has just ended */
  private breath = 0;
  private aside = 0;

  constructor(private readonly d: CatchFilmDeps) {}

  get playing(): boolean { return this.on; }

  /** The orb has struck: the film takes the lens (or not, see `calm`). */
  begin(h: number): void {
    this.end();
    if (this.d.calm() || !(h < CATCH_FILM.maxH)) return;
    this.on = true; this.home = -1; this.breath = 0; this.aside = 0;
    const p = this.d.post;
    if (p !== null) { this.exposure = p.exposure.value; this.vignette = p.vignette.value; }
    this.setAlone(true);
  }

  /** Unit direction (world, on the ground) from the ring toward the battle camera, turned by `deg`: the line is never crossed. */
  view(deg: number, out: Vector3): Vector3 {
    const a = this.d.rig.dioramaYaw + this.d.rig.battleFramingNow.yaw + deg * DEG;
    return out.set(Math.sin(a), 0, Math.cos(a));
  }

  /** The orb draws the creature in and falls to the ground: `u` 0..1 over the pull, `v` 0..1 over the drop. */
  pull(s: CatchScene, u: number, v: number): void {
    if (!this.on) return;
    const P = CATCH_FILM.pull; const c = this.d.rig.cine;
    const size = Math.max(s.h, 0.72 * s.w);
    const dist = Math.max(P.minM, size / (2 * Math.tan((P.fov * DEG) / 2) * P.share)) * (1 - 0.1 * u);
    this.view(CATCH_FILM.orb.driftDeg[0] + 8, _d);
    c.pos.copy(s.feet).addScaledVector(_d, dist); c.pos.y = s.feet.y + P.upM + s.h * P.upH;
    c.look.copy(s.feet).lerp(s.orb, 0.35 + 0.65 * u); c.look.y = lerp(s.feet.y + s.h * 0.45, s.orb.y, u);
    c.fov = P.fov; c.roll = 0; c.k = 1;
    if (v > 0) {
      const k = smooth(v);
      this.orbShot(s, 0, _pos, _look);
      c.pos.lerp(_pos, k); c.look.lerp(_look, k); c.fov = lerp(P.fov, CATCH_FILM.orb.fov, k);
    }
    this.overGround(c.pos, c.look);
    this.light(k01(u * 0.3 + v * 0.1));
  }

  /** On the ground: shake `n` (1..3) at `u` 0..1 of it; at 1 it rests, and the breath runs on `dtMs`. */
  shake(s: CatchScene, n: number, u: number, dtMs: number): void {
    if (!this.on) return;
    this.breath = u >= 1 ? this.breath + dtMs : 0;
    const k = k01((n - 1 + 0.7 * u + 0.3 * easeOut(k01(this.breath / CATCH_FILM.breathMs))) / 3);
    const c = this.d.rig.cine;
    this.orbShot(s, k, c.pos, c.look); this.overGround(c.pos, c.look);
    c.fov = CATCH_FILM.orb.fov; c.k = 1; c.roll = (n % 2 === 1 ? 1 : -1) * 0.025 * Math.sin(Math.PI * k01(u / 0.6));
    this.light(0.35 + 0.65 * k);
  }

  private orbShot(s: CatchScene, k: number, pos: Vector3, look: Vector3): void {
    const O = CATCH_FILM.orb; const r = s.r;
    const dist = Math.max(O.minM, r * O.radii) * (1 - O.close * k);
    this.view(lerp(O.driftDeg[0], O.driftDeg[1], k), _d);
    pos.copy(s.orb).addScaledVector(_d, dist); pos.y = s.feet.y + Math.max(O.minUpM, r * O.upR);
    look.copy(s.orb); look.y = s.feet.y + r * 1.35;
  }

  /** The orb has clicked: `u` 0..1 of the creature's own moment; past 1 (`restMs`) it makes room for the card. */
  show(s: CatchScene, u: number, restMs: number): void {
    if (!this.on) return;
    const S = CATCH_FILM.show; const c = this.d.rig.cine;
    const size = Math.max(s.h, 0.72 * s.w); const t = Math.tan((S.fov * DEG) / 2);
    const dist = Math.min(S.maxM, Math.max(S.minM, size / (2 * t * S.share)) * lerp(S.fromK, 1, easeOut(u)));
    this.view(lerp(S.driftDeg[0], S.driftDeg[1], easeOut(u)), _d);
    c.pos.copy(s.feet).addScaledVector(_d, dist); c.pos.y = s.feet.y + S.upM + s.h * S.upH;
    this.aside = smooth(k01(restMs / CATCH_FILM.asideMs)) * CATCH_FILM.aside;
    const a = this.aside * t * dist * 1.6;
    c.look.copy(s.feet); c.look.x += _d.z * a; c.look.z -= _d.x * a; c.look.y = s.feet.y + s.h * 0.5;
    this.overGround(c.pos, s.feet);
    c.fov = S.fov; c.k = 1; c.roll = lerp(0.04, 0, easeOut(u));
    const p = this.d.post;
    if (p !== null) { p.exposure.value = this.exposure * lerp(CATCH_FILM.dim[1], 1, easeOut(k01(u * 3))); p.vignette.value = Math.max(this.vignette, lerp(CATCH_FILM.vignette[1], 0.24, u)); }
  }

  /** It broke free: the bursting orb, the creature bursting out, and home. */
  burst(s: CatchScene, e: number, ms: number): void {
    if (!this.on || this.home >= 0) return;
    const B = CATCH_FILM; const c = this.d.rig.cine;
    if (e < B.burstMs) { this.orbShot(s, 1, c.pos, c.look); this.overGround(c.pos, c.look); c.roll = 0.05 * Math.sin(e * 0.09); this.light(1); return; }
    if (e >= ms * B.awayShare) { this.goHome(); return; }
    const u = seg(e, B.burstMs, ms * B.awayShare); const keep = this.aside; this.show(s, u, 0); this.aside = keep;
    c.roll = -0.05 * (1 - u);
  }

  /** On a slope: lifts the lens out of the ground, and high enough to look over what rises between it and `at`. */
  private overGround(pos: Vector3, at: Vector3): void {
    const g = this.d.ground; if (g === undefined) return;
    const F = CATCH_FILM; const under = g(pos.x, pos.z); if (under === null) return;
    pos.y = Math.max(pos.y, under + F.overM);
    for (let i = 1; i < 4; i++) {
      const t = i / 4; const y = g(lerp(pos.x, at.x, t), lerp(pos.z, at.z, t)); if (y === null) return;
      const need = Math.min(y + F.clearM, Math.max(at.y, y)) - lerp(pos.y, at.y, t);
      if (need > 0) pos.y += need / (1 - t);
    }
  }

  /** The light of the shakes: 0 as it is … 1 as low as it gets. */
  private light(k: number): void {
    const p = this.d.post; if (p === null) return;
    const F = CATCH_FILM; const a = k01(k / 0.35); const b = k01((k - 0.35) / 0.65);
    p.exposure.value = this.exposure * lerp(lerp(1, F.dim[0], a), F.dim[1], b);
    p.vignette.value = Math.max(this.vignette, lerp(lerp(this.vignette, F.vignette[0], a), F.vignette[1], b));
  }

  private setAlone(on: boolean): void { if (this.alone !== on) { this.alone = on; this.d.alone(on); } }

  private giveLight(): void { const p = this.d.post; if (p !== null) { p.exposure.value = this.exposure; p.vignette.value = this.vignette; } }

  /** Eases the lens back to whatever pose the rig holds now. */
  goHome(): void {
    if (!this.on || this.home >= 0) return;
    this.home = 0; this.giveLight(); this.setAlone(false);
  }

  /** Per frame, after the beats: the way home. */
  update(dtMs: number): void {
    if (!this.on || this.home < 0) return;
    this.home += Math.max(0, dtMs);
    const c = this.d.rig.cine; const u = k01(this.home / CATCH_FILM.homeMs);
    c.k = 1 - smooth(u); c.roll *= 1 - u;
    if (u >= 1) this.end();
  }

  /** Off at once: the lens, the light and the others as they were. */
  end(): void {
    if (!this.on) return;
    this.on = false;
    const c = this.d.rig.cine; c.k = 0; c.roll = 0;
    if (this.home < 0) this.giveLight();
    this.home = -1; this.setAlone(false);
  }
}

const _pos = new Vector3(); const _look = new Vector3();
function k01(x: number): number { return x < 0 ? 0 : x > 1 ? 1 : x; }
