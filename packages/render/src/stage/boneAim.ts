/**
 * Procedural bone posing shared by the character pool's emotes and mounts (stage/actors.ts, stage/mounts.ts): aim a
 * bone at a world direction, tilt one about a world axis, and a two-bone IK that puts a limb's end joint on a world
 * point. All in world space on bones the mixer has just posed (the mixer rewrites them next frame, so nothing
 * accumulates). Zero allocation (module scratch).
 */
import { Quaternion, Vector3 } from 'three/webgpu';
import type { Object3D } from 'three/webgpu';

const _a = new Vector3();
const _b = new Vector3();
const _c = new Vector3();
const _ia = new Vector3();
const _ib = new Vector3();
const _dir = new Vector3();
const _n = new Vector3();
const _k = new Vector3();
const _bend = new Vector3();
const _qd = new Quaternion();
const _qw = new Quaternion();
const _qp = new Quaternion();
const _qI = new Quaternion();

/** Rotates `bone` (in world space, by weight `w`) so the direction bone → `child` points along world `dir`. */
export function aimBone(bone: Object3D, child: Object3D, dir: Vector3, w: number): void {
  bone.getWorldPosition(_a);
  child.getWorldPosition(_b);
  _b.sub(_a);
  if (_b.lengthSq() < 1e-12 || bone.parent === null) return;
  _qd.setFromUnitVectors(_b.normalize(), dir);
  _qI.identity().slerp(_qd, Math.min(1, Math.max(0, w)));
  bone.getWorldQuaternion(_qw);
  bone.parent.getWorldQuaternion(_qp).invert();
  bone.quaternion.copy(_qp.multiply(_qI.multiply(_qw)));
  bone.updateWorldMatrix(false, true);
}

/** Rotates `bone` by `angle` about the world `axis` (its children follow). */
export function tiltBone(bone: Object3D, axis: Vector3, angle: number): void {
  if (bone.parent === null) return;
  _qd.setFromAxisAngle(axis, angle);
  bone.getWorldQuaternion(_qw);
  bone.parent.getWorldQuaternion(_qp).invert();
  bone.quaternion.copy(_qp.multiply(_qd.multiply(_qw)));
  bone.updateWorldMatrix(false, true);
}

/**
 * Two-bone IK: turns `upper` and `mid` so `end` lands on the world point `target` (clamped to the limb's reach), the
 * middle joint bending toward the world direction `pole` (a knee forward, an elbow out). Bone lengths are measured
 * from the current pose, so the actor's scale is in them. Weight `w` blends from the posed limb. Zero allocation.
 */
export function twoBoneIk(upper: Object3D, mid: Object3D, end: Object3D, target: Vector3, pole: Vector3, w: number): void {
  // own scratch: aimBone overwrites _a / _b
  upper.getWorldPosition(_ia);
  mid.getWorldPosition(_ib);
  end.getWorldPosition(_c);
  const l1 = _ia.distanceTo(_ib);
  const l2 = _ib.distanceTo(_c);
  _n.subVectors(target, _ia);
  const dist = _n.length();
  if (l1 < 1e-6 || l2 < 1e-6 || dist < 1e-6) return;
  _n.divideScalar(dist);
  const d = Math.min(l1 + l2 - 1e-4, Math.max(Math.abs(l1 - l2) + 1e-4, dist));
  // the bend direction: the pole's part perpendicular to the limb axis
  _bend.copy(pole).addScaledVector(_n, -pole.dot(_n));
  if (_bend.lengthSq() < 1e-10) _bend.set(0, 1, 0).addScaledVector(_n, -_n.y);
  _bend.normalize();
  const cosA = Math.min(1, Math.max(-1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)));
  const sinA = Math.sqrt(1 - cosA * cosA);
  // the middle joint's goal, then each bone aimed in turn (the second from where the first put the middle joint)
  _k.copy(_ia).addScaledVector(_n, l1 * cosA).addScaledVector(_bend, l1 * sinA);
  aimBone(upper, mid, _dir.subVectors(_k, _ia).normalize(), w);
  mid.getWorldPosition(_ib);
  aimBone(mid, end, _dir.copy(_ia).addScaledVector(_n, d).sub(_ib).normalize(), w);
}
