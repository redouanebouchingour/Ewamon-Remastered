import { describe, expect, it } from 'vitest';
import { BATTLE_FOV_V } from '../src/camera/battle.js';
import { PerspectiveCamera, Vector3 } from 'three/webgpu';
import { ADVENTURE_CLEAR_M, ADVENTURE_DISTANCE, ADVENTURE_FOV_V, ADVENTURE_LIFT_M, ADVENTURE_PITCH_MAX, ADVENTURE_PITCH_MIN, ADVENTURE_ROOM, DISTANCE, DioramaRig, FOV_V, PITCH, SHOULDER_FOV_V } from '../src/camera/rig.js';
import type { EffectsFlags } from '../src/descriptors.js';

const effects = { shake: true, slowmo: true } as unknown as EffectsFlags;
const DEG = Math.PI / 180;

function make(ground?: (x: number, z: number) => number | null) {
  const camera = new PerspectiveCamera(FOV_V, 16 / 9, 0.5, 220);
  const feet = new Vector3(3, 1, -2);
  const rig = new DioramaRig(camera, { effects: () => effects, feet: (_id, out) => out.copy(feet), ...(ground ? { ground } : {}) });
  rig.follow('me');
  const run = (ms: number): void => { for (let t = 0; t < ms; t += 16) rig.update(16); };
  run(2000);
  return { camera, rig, feet, run };
}

describe('the adventure view', () => {
  it('is off until asked for, and off again it is the diorama to the last digit', () => {
    const a = make(); const b = make();
    a.rig.setAdventure(true); a.run(1500); a.rig.setAdventure(false); a.run(1500); b.run(3000);
    expect(a.camera.fov).toBe(FOV_V);
    expect(a.camera.position.toArray()).toEqual(b.camera.position.toArray());
    expect(a.camera.quaternion.toArray()).toEqual(b.camera.quaternion.toArray());
  });

  it('stands low behind the trainer through its own lens, with the horizon in the frame', () => {
    const { camera, rig, feet } = make();
    rig.setAdventure(true, 0); rig.update(16);
    expect(camera.fov).toBeCloseTo(ADVENTURE_FOV_V, 9);
    const centre = new Vector3(feet.x, feet.y + ADVENTURE_LIFT_M, feet.z);
    expect(camera.position.distanceTo(centre)).toBeCloseTo(ADVENTURE_DISTANCE[1], 2);
    const far = new Vector3().subVectors(centre, camera.position).setY(0).normalize().multiplyScalar(200).add(camera.position);
    expect(Math.abs(far.project(camera).y)).toBeLessThan(1);                  // a point at eye height far ahead is on screen
    const me = feet.clone().project(camera);
    expect(me.y).toBeGreaterThan(-1); expect(me.y).toBeLessThan(0);          // the feet in the lower half
  });

  it('keeps the zoom stops: each diorama stop has its own distance', () => {
    const { rig, run } = make();
    rig.setAdventure(true, 0);
    for (const z of [0, 1, 2] as const) { rig.setZoomStop(z); run(600); expect(rig.orbit.distance).toBeCloseTo(ADVENTURE_DISTANCE[z], 6); }
    expect(DISTANCE).toHaveLength(ADVENTURE_DISTANCE.length);
  });

  it('a vertical drag tilts it within its limits, and only while it is on', () => {
    const { rig } = make();
    rig.tiltBy(0.5); rig.update(16);
    expect(rig.orbit.pitch).toBeCloseTo(PITCH * DEG, 9);
    rig.setAdventure(true, 0);
    rig.tiltBy(9); rig.update(16); expect(rig.orbit.pitch).toBeCloseTo(ADVENTURE_PITCH_MAX * DEG, 9);
    rig.tiltBy(-9); rig.update(16); expect(rig.orbit.pitch).toBeCloseTo(ADVENTURE_PITCH_MIN * DEG, 9);
  });

  it('in a room it comes nearer instead of climbing the ridge behind the door, and walks back out as the trainer walks in', () => {
    const ridge = (_x: number, z: number): number => (z > 4.5 ? 7 : 1);            // 6.5 m behind the trainer, 6 m high: Forgewall's wall
    const { camera, feet, rig, run } = make(ridge); const back = (): number => camera.position.z - feet.z;
    rig.setAdventure(true, 0); rig.orbitBy(-rig.dioramaYaw); run(3000); expect(camera.position.y).toBeGreaterThan(6);
    rig.setIndoors(true); rig.update(16);
    expect(back()).toBeLessThan(6.5 - ADVENTURE_ROOM.gap + ADVENTURE_ROOM.step + 0.01); expect(back()).toBeGreaterThan(ADVENTURE_ROOM.near);
    run(3000); expect(camera.position.y).toBeLessThan(5); expect(camera.position.z).toBeLessThan(4.5);
    feet.z -= 4; run(3000); expect(back()).toBeGreaterThan(ADVENTURE_DISTANCE[1] * Math.cos(rig.orbit.pitch) - 0.1);
    feet.z += 4; rig.setIndoors(false); run(3000); expect(camera.position.y).toBeGreaterThan(6);
  });

  it('rises over a hill behind the trainer instead of standing in it', () => {
    const hill = (x: number, z: number): number => 1 + Math.max(0, Math.hypot(x - 3, z + 2) - 4);
    const { camera, rig, run } = make(hill);
    rig.setAdventure(true, 0); run(2000);
    expect(camera.position.y).toBeGreaterThan(hill(camera.position.x, camera.position.z) + ADVENTURE_CLEAR_M - 0.05);
  });

  it('swings round behind a trainer who walks across the picture, and leaves a drag alone for a while', () => {
    const { rig } = make();
    rig.setAdventure(true, 0); rig.update(16);
    const from = rig.dioramaYaw; const goal = from + Math.PI / 2;
    for (let i = 0; i < 600; i++) { rig.trail(goal, 16); rig.update(16); }
    expect(Math.abs(rig.dioramaYaw - goal)).toBeLessThan(0.1);
    rig.orbitBy(1); const dragged = rig.dioramaYaw;
    for (let i = 0; i < 50; i++) { rig.trail(goal, 16); rig.update(16); }
    expect(rig.dioramaYaw).toBeCloseTo(dragged, 9);
    const { rig: top } = make();
    const y = top.dioramaYaw; for (let i = 0; i < 200; i++) top.trail(y + 1, 16);
    expect(top.dioramaYaw).toBe(y);                                          // the diorama never turns by itself
  });

  it('a battle shot and the aim come from it and go back to it', () => {
    const { camera, rig, run } = make();
    rig.setAdventure(true, 0); rig.update(16);
    const home = camera.position.clone();
    rig.pushIn({ x: 3, z: -2 }, 400); run(800);
    expect(rig.adventureBlend).toBe(0);
    expect(camera.fov).toBeCloseTo(BATTLE_FOV_V, 6);
    rig.release(400); run(3000);
    expect(camera.position.distanceTo(home)).toBeLessThan(0.02);
    rig.setShoulder({ yaw: 0, pitch: 0 }); run(600);
    expect(camera.fov).toBeCloseTo(SHOULDER_FOV_V, 6);
    rig.setShoulder(null); run(600);
    expect(camera.fov).toBeCloseTo(ADVENTURE_FOV_V, 6);
  });
});
