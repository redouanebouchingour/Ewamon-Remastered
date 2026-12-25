/**
 * Photo mode's free camera: an orbit round a point the player moves about near their trainer. It poses nothing by itself:
 * `write` hands the pose to the rig's staged shot (`DioramaRig.cine`), so the rig keeps following the trainer underneath and the
 * game's own view is there again the frame the shot is let go.
 *
 * Limits: the lens stays within `rangeM` of the trainer and `clearM` over the ground (or water) under it, the point it looks at
 * within `aimM` of them and over the ground too. Angles in radians, yaw in the diorama convention (the camera stands at +yaw).
 */
import { Vector3 } from 'three/webgpu';
import type { PerspectiveCamera } from 'three/webgpu';
import type { CineShot } from '../camera/rig.js';

const DEG = Math.PI / 180;

export const PHOTO_CAMERA = Object.freeze({
  /** the lens' distance from the trainer (m), at most; from the point it looks at, at least */
  rangeM: 25, nearM: 0.7,
  /** how far from the trainer the point it looks at may be moved (m) */
  aimM: 14,
  /** over the ground (m): the lens, the point it looks at */
  clearM: 0.25, aimClearM: 0.05,
  pitchMax: 86 * DEG,
  fovMin: 20, fovMax: 75, rollMax: 45,
  /** `reset`: 3.6 m in front of the trainer, a little to their left and above the chest */
  start: Object.freeze({ distanceM: 3.6, yaw: 24 * DEG, pitch: 6 * DEG, fov: 38, aimUpM: 1.05 }),
});

/** Somebody who is to be in the picture: their feet, half their width and their height (m). */
export interface CastBox { readonly x: number; readonly y: number; readonly z: number; readonly r: number; readonly h: number }

/** Ground height (m) under a point; null = none known there. */
export type PhotoGround = (x: number, z: number) => number | null;

const _fwd = new Vector3();
const _right = new Vector3();
const _up = new Vector3();
const _d = new Vector3();

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

export class PhotoCamera {
  /** the point it looks at, and where it stands (both after the limits) */
  readonly target = new Vector3();
  readonly position = new Vector3();
  /** the trainer's feet */
  readonly anchor = new Vector3();
  yaw = 0;
  /** above the horizon (looking down on the point) is positive */
  pitch = 0;
  distance = 4;
  /** vertical, degrees */
  fov = 38;
  /** degrees */
  roll = 0;

  constructor(private readonly ground: PhotoGround) {}

  /** Starts from the picture on screen: same place, same direction, same lens (within the limits). */
  startFrom(camera: PerspectiveCamera, feet: Vector3): void {
    this.anchor.copy(feet);
    camera.getWorldDirection(_fwd);
    this.position.copy(camera.position);
    _d.copy(feet); _d.y += PHOTO_CAMERA.start.aimUpM;
    this.distance = Math.max(PHOTO_CAMERA.nearM, _d.sub(this.position).dot(_fwd));
    this.target.copy(this.position).addScaledVector(_fwd, this.distance);
    this.pitch = Math.asin(clamp(-_fwd.y, -1, 1));
    this.yaw = Math.atan2(-_fwd.x, -_fwd.z);
    this.roll = 0;
    this.setFov(camera.fov);
    this.solve();
  }

  /** In front of the trainer, who faces `angle` (actor convention: forward is (sin, cos)). */
  reset(feet: Vector3, angle: number): void {
    const s = PHOTO_CAMERA.start;
    this.anchor.copy(feet);
    this.target.copy(feet); this.target.y += s.aimUpM;
    this.yaw = angle + s.yaw; this.pitch = s.pitch; this.distance = s.distanceM;
    this.fov = s.fov; this.roll = 0;
    this.solve();
  }

  orbit(dYaw: number, dPitch: number): void {
    if (Number.isFinite(dYaw)) this.yaw = Math.atan2(Math.sin(this.yaw + dYaw), Math.cos(this.yaw + dYaw));
    if (Number.isFinite(dPitch)) this.pitch += dPitch;
    this.solve();
  }

  /** Nearer (`k` < 1) or farther. */
  dolly(k: number): void {
    if (Number.isFinite(k) && k > 0) this.distance *= k;
    this.solve();
  }

  /** Moves the whole picture (m): along its right, its up, and straight up. */
  pan(right: number, up: number, lift = 0): void {
    if (!Number.isFinite(right + up + lift)) return;
    this.axes();
    this.target.addScaledVector(_right, right).addScaledVector(_up, up);
    this.target.y += lift;
    this.solve();
  }

  /**
   * Stands so that all of `cast` is in a picture `aspect` wide per high (of the middle of a screen `screen` wide per high), seen from `yaw` and `pitch`:
   * nearer than that somebody would be cut off. `low` keeps the bottom of the picture free for words (share of its height).
   */
  frameCast(cast: readonly CastBox[], yaw: number, pitch: number, aspect: number, screen: number, low = 0.2): void {
    if (cast.length === 0) return;
    let x0 = Infinity; let x1 = -Infinity; let y0 = Infinity; let y1 = -Infinity; let z0 = Infinity; let z1 = -Infinity;
    for (const c of cast) { x0 = Math.min(x0, c.x - c.r); x1 = Math.max(x1, c.x + c.r); z0 = Math.min(z0, c.z - c.r); z1 = Math.max(z1, c.z + c.r); y0 = Math.min(y0, c.y); y1 = Math.max(y1, c.y + c.h); }
    this.yaw = yaw; this.pitch = pitch; this.roll = 0;
    const tanV = Math.tan((this.fov * DEG) / 2) * Math.min(1, screen / aspect); const tanH = tanV * aspect;
    this.axes();
    const mid = new Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    let far: number = PHOTO_CAMERA.nearM; let up = 0;
    for (let round = 0; round < 3; round++) {
      far = PHOTO_CAMERA.nearM;
      let top = -Infinity; let bottom = Infinity;
      for (const c of cast) for (const h of [0, c.h]) {
        _d.set(c.x, c.y + h, c.z).sub(mid).addScaledVector(_up, up);
        const deep = _d.dot(_fwd); const side = Math.abs(_d.dot(_right)) + c.r; const v = _d.dot(_up);
        far = Math.max(far, side / (tanH * 0.92) - deep, (v > 0 ? v / (tanV * 0.86) : -v / (tanV * (1 - 2 * low))) - deep);
      }
      for (const c of cast) for (const h of [0, c.h]) { _d.set(c.x, c.y + h, c.z).sub(mid).addScaledVector(_up, up); const k = _d.dot(_up) / Math.max(0.1, far + _d.dot(_fwd)) / tanV; top = Math.max(top, k); bottom = Math.min(bottom, k); }
      // what room is left over goes above and below them alike
      up += ((0.86 + (-1 + 2 * low)) / 2 - (top + bottom) / 2) * tanV * far;
    }
    this.target.copy(mid).addScaledVector(_up, -up);
    this.distance = far;
    this.solve();
  }

  setFov(deg: number): void { if (Number.isFinite(deg)) this.fov = clamp(deg, PHOTO_CAMERA.fovMin, PHOTO_CAMERA.fovMax); }
  setRoll(deg: number): void { if (Number.isFinite(deg)) this.roll = clamp(deg, -PHOTO_CAMERA.rollMax, PHOTO_CAMERA.rollMax); }

  /** How many metres one CSS pixel is worth at the point it looks at, on a canvas `h` px high. */
  metresPerPx(h: number): number { return (2 * this.distance * Math.tan((this.fov * DEG) / 2)) / Math.max(1, h); }

  /** Keeps the trainer's place (they may be carried a little by a correction from the server). */
  follow(feet: Vector3): void {
    if (this.anchor.equals(feet)) return;
    this.anchor.copy(feet);
    this.solve();
  }

  /** The pose as the rig's staged shot; what the shadows and the grass centre on stays the trainer. */
  write(c: CineShot): void {
    c.pos.copy(this.position); c.look.copy(this.target); c.focus.copy(this.anchor);
    c.fov = this.fov; c.roll = this.roll * DEG; c.k = 1; c.free = true;
  }

  private axes(): void {
    const cp = Math.cos(this.pitch); const sp = Math.sin(this.pitch); const sy = Math.sin(this.yaw); const cy = Math.cos(this.yaw);
    _fwd.set(-sy * cp, -sp, -cy * cp);
    _right.set(cy, 0, -sy);
    _up.set(-sy * sp, cp, -cy * sp);
  }

  private solve(): void {
    const C = PHOTO_CAMERA; const a = this.anchor; const t = this.target;
    // the point it looks at: near the trainer, over the ground
    _d.subVectors(t, a);
    const far = _d.length();
    if (far > C.aimM) t.copy(a).addScaledVector(_d, C.aimM / far);
    const under = this.ground(t.x, t.z);
    if (under !== null && Number.isFinite(under) && t.y < under + C.aimClearM) t.y = under + C.aimClearM;
    this.pitch = clamp(this.pitch, -C.pitchMax, C.pitchMax);
    this.axes();
    // the lens: |target − forward · d − anchor| ≤ range, the positive root (the point itself is always inside)
    _d.subVectors(t, a);
    const b = _d.dot(_fwd);
    const most = b + Math.sqrt(Math.max(0, b * b - _d.lengthSq() + C.rangeM * C.rangeM));
    this.distance = clamp(this.distance, C.nearM, Math.max(C.nearM, most));
    this.position.copy(t).addScaledVector(_fwd, -this.distance);
    // over the ground: lifted straight up, still looking at the same point; the tilt it has then is the tilt it keeps
    const g = this.ground(this.position.x, this.position.z);
    if (g === null || !Number.isFinite(g) || this.position.y >= g + C.clearM) return;
    this.position.y = g + C.clearM;
    _d.subVectors(this.position, t);
    const l = Math.hypot(_d.x, _d.z);
    this.pitch = clamp(Math.atan2(_d.y, l), -C.pitchMax, C.pitchMax);
    this.distance = Math.max(C.nearM, _d.length());
  }
}
