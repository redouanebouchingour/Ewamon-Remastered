/**
 * Who stands between the lens of a staged shot and its subject is not in the picture (IMPLEMENTATION-NOTES "The clear line"). A transformation
 * looked at the creature past the other trainer's head, and a close shot can do the same with a spectator or the partner creature. The stage names
 * the subject every frame and offers the bodies round it; one that covers it, or fills the frame's foreground, is veiled (a person by
 * `CharacterPool.setVeiled`, a creature by its object) and stays so until that shot is over, so nobody flickers in and out. Runs before the people are drawn. Zero allocation per frame.
 */
import { Vector3 } from 'three/webgpu';
import type { Object3D, PerspectiveCamera } from 'three/webgpu';
import type { CreatureBillboard } from '../sprites/billboard.js';
import type { CharacterPool } from './actors.js';

export const SIGHTLINE = Object.freeze({
  /** A person's body (m across from its middle: hair and arms too). */
  bodyM: 0.5,
  /** Within this of the lens (m) anybody in the frame is too near, whether or not they cover the subject. */
  nearM: 2.4,
  /** Past the subject by less than this (m) counts as beside it, not before it. */
  besideM: 0.3,
});

const _feet = new Vector3();
const _dir = new Vector3();

export class Sightline {
  /** Whoever is veiled now. */
  private readonly out = new Set<string>();
  private readonly bodies = new Set<Object3D>();
  private readonly strangers = new Set<CreatureBillboard>();
  private readonly at = new Vector3();
  private half = 0.5;

  constructor(private readonly actors: CharacterPool, private readonly camera: PerspectiveCamera) {}

  /** This frame's subject: its feet, and its height and width (m). A new subject brings everybody back first. */
  begin(feet: Readonly<Vector3>, heightM: number, widthM: number): void {
    if (this.at.distanceToSquared(feet as Vector3) > 1) this.release();
    this.at.copy(feet as Vector3);
    this.half = Math.max(0.3, Math.max(widthM, heightM * 0.5) / 2);
  }

  /** Takes `id` out of the picture, wherever they stand. */
  veil(id: string): void {
    if (this.out.has(id)) return;
    this.out.add(id);
    this.actors.setVeiled(id, true);
  }

  /** Takes a creature of the world out of the picture, wherever it stands. */
  veilCreature(bb: CreatureBillboard): void {
    if (this.strangers.has(bb)) return;
    this.strangers.add(bb);
    bb.setVeiled(true);
  }

  /** Takes `id` out when they stand before the subject; `back`: gives them back as soon as they do not (the lens is leaving). */
  check(id: string, back: boolean): void {
    if (this.inWay(id)) this.veil(id);
    else if (back && this.out.delete(id)) this.actors.setVeiled(id, false);
  }

  /** The same for a creature: `o` at `feet`, `half` its half width (m). */
  checkBody(o: Object3D, feet: Readonly<Vector3>, half: number, back: boolean): void {
    _feet.copy(feet as Vector3);
    if (this.covers(half)) { this.bodies.add(o); o.visible = false; }
    else if (back && this.bodies.delete(o)) o.visible = true;
  }

  /** Whether `id` stands between the lens and the subject, or fills the foreground of the frame. */
  inWay(id: string): boolean { return this.actors.feetOf(id, _feet) !== null && this.covers(SIGHTLINE.bodyM); }

  /** The same for whoever stands at `_feet`, `half` m wide to each side. */
  private covers(half: number): boolean {
    const c = this.camera; const p = c.position;
    const tx = this.at.x - p.x; const tz = this.at.z - p.z; const far = Math.hypot(tx, tz);
    const bx = _feet.x - p.x; const bz = _feet.z - p.z; const d = Math.hypot(bx, bz);
    if (far < 1e-3) return false;
    // off the subject, as an angle on the ground
    const off = Math.abs(Math.atan2(tx * bz - tz * bx, tx * bx + tz * bz));
    const body = Math.atan2(half, Math.max(0.05, d));
    if (d < far - SIGHTLINE.besideM && off < body + Math.atan2(this.half, far)) return true;
    if (d > SIGHTLINE.nearM + half - SIGHTLINE.bodyM) return false;
    // near the lens: in the frame at all?
    c.getWorldDirection(_dir);
    const aim = Math.abs(Math.atan2(_dir.x * bz - _dir.z * bx, _dir.x * bx + _dir.z * bz));
    return aim < Math.atan(Math.tan((c.fov * Math.PI) / 360) * c.aspect) + body;
  }

  /** Everybody is back. */
  release(): void {
    if (this.out.size > 0) { for (const id of this.out) this.actors.setVeiled(id, false); this.out.clear(); }
    if (this.bodies.size > 0) { for (const o of this.bodies) o.visible = true; this.bodies.clear(); }
    if (this.strangers.size > 0) { for (const bb of this.strangers) if (!bb.isDisposed) bb.setVeiled(false); this.strangers.clear(); }
  }

  get veiled(): ReadonlySet<string> { return this.out; }
}
