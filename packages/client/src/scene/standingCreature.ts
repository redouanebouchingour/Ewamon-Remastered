/**
 * One creature standing in the world as dressing (client IMPLEMENTATION-NOTES "Creatures standing in the world"): a
 * trainer's partner, a league leader's ace, an ambient creature (content `ambientFor`). The renderer's sprite pool draws
 * it, its 3D body when "Ewamons overworld" is 3D, the card otherwise.
 *
 * Cost stays flat however many stand in a zone: the camera's ground footprint ends ≈ 24 m from the player, so a
 * creature past `STANDING_FAR_M` is never on screen. Its rigged body then holds its pose (`setRigAwake(false)`: no mixer
 * step) and it leases no card textures at all. Near again (≤ `STANDING_NEAR_M`), it moves. With 3D bodies on it never
 * leases card textures: the body needs none.
 */
import type { Group } from 'three/webgpu';
import type { CreatureBillboard, SpriteDescriptor } from '@ewa/render';
import { sideFor } from './creatureTextures';
import type { LeaseSprites, SpriteLease } from './creatureTextures';

/** A standing creature is awake within this distance of the player (m; the camera shows ≤ ≈ 24 m around the player) … */
export const STANDING_NEAR_M = 40;
/** … and asleep beyond this one (hysteresis: walking the edge never thrashes a bind). */
export const STANDING_FAR_M = 52;

export interface StandingDeps {
  readonly parent: Group;
  acquire(d: SpriteDescriptor): CreatureBillboard;
  descriptor(speciesId: string, key: string): SpriteDescriptor | null;
  readonly leaseSprites: LeaseSprites;
  height(x: number, z: number): number;
  /** whether the world draws 3D bodies ("Ewamons overworld"); then a near card's textures are not leased */
  models(): boolean;
}

const SIDE = sideFor('static');

export class StandingCreature {
  readonly bb: CreatureBillboard | null;
  private lease: SpriteLease | null = null;
  private near = false;
  private shown = true;
  private x: number;
  private z: number;

  constructor(private readonly d: StandingDeps, readonly species: string, key: string, x: number, z: number, yaw: number | null) {
    this.x = x;
    this.z = z;
    const desc = d.descriptor(species, key);
    this.bb = desc === null ? null : d.acquire(desc);
    if (this.bb === null) return;
    this.bb.setFacing(SIDE);
    this.bb.setRigAwake(false);
    this.bb.setHeading(yaw);
    this.bb.setPosition(x, d.height(x, z), z);
    d.parent.add(this.bb.object);
  }

  /** Card width (m), 0 without a billboard: a partner stands clear of its trainer by it. */
  get widthM(): number {
    return this.bb?.widthM ?? 0;
  }

  get posX(): number {
    return this.x;
  }

  get posZ(): number {
    return this.z;
  }

  get isNear(): boolean {
    return this.near;
  }

  get leased(): boolean {
    return this.lease !== null;
  }

  /** Moves it (a partner walking beside its trainer); `yaw` null faces the camera. */
  moveTo(x: number, z: number, yaw: number | null): void {
    this.x = x;
    this.z = z;
    if (this.bb === null) return;
    this.bb.setHeading(yaw);
    this.bb.setPosition(x, this.d.height(x, z), z);
  }

  setShown(on: boolean): void {
    this.shown = on;
    if (this.bb !== null) this.bb.object.visible = on;
  }

  get isShown(): boolean {
    return this.shown;
  }

  /** The player is at (vx, vz) (2 Hz): a near rig moves, a far one holds still. Also re-checks the card lease against the 3D switch. */
  setViewer(vx: number, vz: number): void {
    if (this.bb === null) return;
    const dist = Math.hypot(this.x - vx, this.z - vz);
    const near = !(dist > (this.near ? STANDING_FAR_M : STANDING_NEAR_M));   // NaN (no viewer yet) = near
    const wantLease = near && !this.d.models();
    if (wantLease && this.lease === null) this.lease = this.d.leaseSprites(this.species, SIDE);
    if (near !== this.near) {
      this.near = near;
      this.bb.setRigAwake(near);
    }
    if (!wantLease && this.lease !== null) {
      this.lease.release();
      this.lease = null;
    }
  }

  dispose(): void {
    this.bb?.object.removeFromParent();
    this.bb?.dispose();
    this.lease?.release();
    this.lease = null;
  }
}
