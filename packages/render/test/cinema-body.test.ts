/**
 * How the staged sequences fit a trainer's body (stage/cinema.ts): `trainerScale` reads its size off the head joint,
 * `wristRadius` the left sleeve just above the wrist, whatever size the model stands at.
 */
import { describe, expect, it } from 'vitest';
import { Bone, BufferAttribute, BufferGeometry, Group, MeshBasicMaterial, Skeleton, SkinnedMesh } from 'three/webgpu';
import type { Vector3 } from 'three/webgpu';
import type { CharacterPool } from '../src/stage/actors.js';
import { TRAINER_HEAD_M, trainerScale, wristRadius } from '../src/stage/cinema.js';

/** A body with an arm along +x (elbow 0.2, wrist 0.4, 1 up) in a sleeve of `radius`, standing at `scale`, feet at (3, 2, 1). */
function pool(radius: number, scale: number, withHead = true): CharacterPool {
  const root = new Bone(); const arm = new Bone(); arm.name = 'lowerarml'; arm.position.set(0.2, 1, 0);
  const wrist = new Bone(); wrist.name = 'wristl'; wrist.position.set(0.2, 0, 0);
  const head = new Bone(); head.name = withHead ? 'head' : 'hat'; head.position.set(0, TRAINER_HEAD_M, 0);
  root.add(arm, head); arm.add(wrist);
  const pos: number[] = []; const idx: number[] = []; const wgt: number[] = [];
  for (const x of [0.2, 0.36, 0.38, 0.6]) for (let i = 0; i < 12; i++) {
    // the elbow end and the hand are far wider: only the sleeve above the wrist may count
    const r = x === 0.36 || x === 0.38 ? radius : 0.3; const a = (i / 12) * Math.PI * 2;
    pos.push(x, 1 + Math.cos(a) * r, Math.sin(a) * r); idx.push(1, 0, 0, 0); wgt.push(1, 0, 0, 0);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('skinIndex', new BufferAttribute(new Uint16Array(idx), 4));
  g.setAttribute('skinWeight', new BufferAttribute(new Float32Array(wgt), 4));
  const mesh = new SkinnedMesh(g, new MeshBasicMaterial());
  mesh.add(root); mesh.updateMatrixWorld(true);
  mesh.bind(new Skeleton([root, arm, wrist, head]));
  const at = new Group(); at.position.set(3, 2, 1); at.scale.setScalar(scale); at.add(mesh); at.updateMatrixWorld(true);
  return { meshOf: () => mesh, feetOf: (_id: string, out: Vector3) => out.set(3, 2, 1) } as unknown as CharacterPool;
}

describe('a trainer in a staged sequence', () => {
  it('is measured by its head joint: a grown one 1, a child less, nobody or no head 1', () => {
    expect(trainerScale(pool(0.03, 1), 'a')).toBeCloseTo(1, 5);
    expect(trainerScale(pool(0.03, 0.84), 'a')).toBeCloseTo(0.84, 5);
    expect(trainerScale(pool(0.03, 1), null)).toBe(1);
    expect(trainerScale(pool(0.03, 1, false), 'a')).toBe(1);
  });

  it('wears the band round its sleeve: the sleeve above the wrist, at the size the body stands', () => {
    expect(wristRadius(pool(0.03, 1), 'a')).toBeCloseTo(0.03, 4);
    expect(wristRadius(pool(0.1, 1), 'a')).toBeCloseTo(0.1, 4);
    expect(wristRadius(pool(0.1, 0.5), 'a')).toBeCloseTo(0.05, 4);
    expect(wristRadius(pool(0.1, 1), null)).toBe(0);
  });
});
