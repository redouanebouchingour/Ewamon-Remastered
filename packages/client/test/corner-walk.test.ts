/**
 * Walking along walls and round corners never argues with the server. The client moves in three small steps and sends
 * one straight line per 50 ms; the server walks that line every 0.25 m. A line that cuts the corner the steps went round
 * is refused, the player is put back, pushes the same way, and after 30 refusals in 10 s they are thrown out
 * (`movement.kick`, seen live on 2026-12-24). Real zones, the real collider, the server's walkability rule mirrored.
 */
import { describe, expect, it } from 'vitest';
import { createRng } from '@ewa/core';
import { ZONES, getHeightfield, isWalkable, isWater, playableBounds, reachFromSpawn } from '@ewa/content';
import type { ZoneId } from '@ewa/content';
import { MOVEMENT, MOVEMENT_VALIDATION, maxStep, stepMovement } from '@ewa/protocol';
import { TerrainCollider } from '@ewa/render';
import { createStepCollider } from '../src/scene/collider';
import { LocalPlayerController } from '../src/scene/LocalPlayerController';
import type { InputPayload } from '../src/scene/LocalPlayerController';

const STEP = MOVEMENT.stepMs;
const WALKS = 60;
const WALK_S = 12;

interface Tally { refused: number; speed: number; sent: number; mostPerSecond: number }

function wander(zoneId: ZoneId, seed: string, latencySteps: number): Tally {
  const h = getHeightfield(zoneId);
  const b = playableBounds(h);
  const reach = reachFromSpawn(zoneId);
  const rng = createRng(seed);
  const collider = createStepCollider(new TerrainCollider(h));
  const tally: Tally = { refused: 0, speed: 0, sent: 0, mostPerSecond: 0 };
  const open: number[] = [];
  for (let i = 0; i < reach.length; i++) if (reach[i] === 1) open.push(i);
  for (let w = 0; w < WALKS; w++) {
    const at = open[Math.floor(rng.next() * open.length)]!;
    const srv = { x: Math.fround(h.originX + (at % h.res) * h.step), z: Math.fround(h.originZ + Math.floor(at / h.res) * h.step), seq: 0 };
    let step = 0;
    const sentAt: number[] = [];
    const acks: { at: number; x: number; z: number; a: number; seq: number }[] = [];
    const wire: { at: number; p: InputPayload }[] = [];
    const c = new LocalPlayerController({ held: new Uint8Array(8), cameraYaw: () => 0, blocked: () => false, send: (p) => { sentAt.push(step); wire.push({ at: step + latencySteps, p: { ...p } }); } });
    c.setCollider(collider);
    c.reconcile(srv.x, srv.z, 0, 0);
    let dir = rng.next() * Math.PI * 2;
    let run = true;
    for (; step < WALK_S * 60; step++) {
      if (step % 90 === 0) { dir = rng.next() * Math.PI * 2; run = rng.next() < 0.7; }
      c.override = { ax: Math.sin(dir), az: Math.cos(dir), running: run };
      c.sample();
      c.step(STEP);
      while (wire.length > 0 && wire[0]!.at <= step) {
        const { p } = wire.shift()!;
        const dist = Math.hypot(p.x - srv.x, p.z - srv.z);
        const n = Math.max(1, Math.ceil(dist / MOVEMENT_VALIDATION.segmentSampleM));
        let ok = p.x >= b.minX && p.x <= b.maxX && p.z >= b.minZ && p.z <= b.maxZ;
        for (let i = 1; i <= n; i++) if (!isWalkable(h, srv.x + (p.x - srv.x) * (i / n), srv.z + (p.z - srv.z) * (i / n))) ok = false;
        const fast = dist > maxStep(p.running, p.dtMs);
        srv.seq = p.seq;
        if (fast) tally.speed++;
        else if (ok) { srv.x = Math.fround(p.x); srv.z = Math.fround(p.z); }
        else tally.refused++;
        acks.push({ at: step + latencySteps, x: srv.x, z: srv.z, a: p.angle, seq: srv.seq });
      }
      while (acks.length > 0 && acks[0]!.at <= step) { const a = acks.shift()!; c.reconcile(a.x, a.z, a.a, a.seq); }
    }
    tally.sent += sentAt.length;
    for (let i = 0; i < sentAt.length; i++) { let k = i; while (k < sentAt.length && sentAt[k]! - sentAt[i]! < 60) k++; tally.mostPerSecond = Math.max(tally.mostPerSecond, k - i); }
  }
  return tally;
}

describe('walking along walls', () => {
  for (const zone of ['mirevale', 'mire_route', 'cinderhold', 'saltmourn', 'vesperveil', 'skyrend', 'ewa_utopia'] as ZoneId[]) {
    it(`${zone}: the server never refuses a step the client took`, () => {
      const t = wander(zone, `corner:${zone}`, 2);
      expect(t.refused).toBe(0);
      expect(t.speed).toBe(0);
      // the extra corner messages stay far under the server's 30 a second
      expect(t.mostPerSecond).toBeLessThan(26);
      expect(t.sent).toBeGreaterThan(10_000);
    }, 60_000);
  }
});

/**
 * The end of the zone. No ground is walkable there, but the sea goes on: a surfer (HM Surf) who left Saltmourn's pier swam past the line
 * the server ends the zone on, was put back thirty times and thrown out (seen live, 2026-12-24).
 */
describe('walking against the end of the zone', () => {
  it('no zone lets a player past the line the server ends it on', () => {
    let tried = 0;
    const out: string[] = [];
    for (const { id } of ZONES) {
      const h = getHeightfield(id);
      const b = playableBounds(h);
      const collider = createStepCollider(new TerrainCollider(h));
      collider.setSurf(true);
      const push = (x: number, z: number, ax: number, az: number): void => {
        if (!isWalkable(h, x, z) && !isWater(h, x, z)) return;
        tried++;
        for (const turn of [-0.7, 0, 0.7]) {
          const c = Math.cos(turn); const s = Math.sin(turn);
          const pose = { x, z, vx: 0, vz: 0, angle: 0 };
          for (let i = 0; i < 40; i++) {
            collider.begin(pose.x, pose.z);
            stepMovement(pose, { ax: ax * c - az * s, az: ax * s + az * c, running: true }, STEP, collider);
            if (pose.x < b.minX || pose.x > b.maxX || pose.z < b.minZ || pose.z > b.maxZ) { out.push(`${id} (${pose.x.toFixed(2)}, ${pose.z.toFixed(2)})`); break; }
          }
        }
      };
      for (let v = b.minX; v <= b.maxX; v += h.step) { push(v, b.maxZ, 0, 1); push(v, b.minZ, 0, -1); }
      for (let v = b.minZ; v <= b.maxZ; v += h.step) { push(b.maxX, v, 1, 0); push(b.minX, v, -1, 0); }
    }
    expect(tried).toBeGreaterThan(100);
    expect(out).toEqual([]);
  }, 60_000);
});
