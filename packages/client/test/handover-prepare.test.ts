/**
 * The handover prepare trigger (`src/scene/handoverPrepare.ts`): by distance to a linked edge line, or by the time to
 * reach it at the player's closing speed, so a rider's prepare starts early enough to finish before the crossing.
 */
import { describe, expect, it } from 'vitest';
import { MOVEMENT } from '@ewa/protocol';
import { PREPARE_EDGE_M, PREPARE_LEAD_S, pickPrepare, prepareCandidates, prepareLeadM } from '../src/scene/handoverPrepare';

const HALF = 104;   // a route (render INTERIOR_SIZE.route / 2)
const links = { e: 'east_zone', w: 'west_zone', n: 'north_zone' } as const;

describe('handover prepare trigger', () => {
  it('a walker keeps the 48 m trigger; a runner and a rider start earlier, by time', () => {
    expect(prepareLeadM(MOVEMENT.walkSpeed)).toBe(PREPARE_EDGE_M);
    expect(prepareLeadM(MOVEMENT.runSpeed)).toBeCloseTo(MOVEMENT.runSpeed * PREPARE_LEAD_S);
    expect(prepareLeadM(MOVEMENT.bikeSpeed)).toBeCloseTo(94.5);
    expect(MOVEMENT.bikeSpeed).toBe(10.5); // mirrored as `BIKE_SPEED` in handover-hitch.spec.ts (Playwright cannot load the barrel)
    // the rider reaches the edge PREPARE_LEAD_S after the trigger (was 48 / 10.5 = 4.6 s, under the 3–4 s prepare plus load)
    expect(prepareLeadM(MOVEMENT.bikeSpeed) / MOVEMENT.bikeSpeed).toBeCloseTo(PREPARE_LEAD_S);
  });

  it('standing still: only within 48 m of an edge line, measured perpendicular to it', () => {
    expect(prepareCandidates(links, HALF, HALF - 49, 0, 0, 0)).toEqual([]);
    const c = prepareCandidates(links, HALF, HALF - 47, 0, 0, 0);
    expect(c.map((x) => x.to)).toEqual(['east_zone']);
    expect(c[0]!.distance).toBeCloseTo(47);
    // far from the edge's midpoint along the edge: the line counts, not the point (the old rule waited for 25 m here)
    expect(prepareCandidates(links, HALF, HALF - 40, 60, 0, 0).map((x) => x.to)).toEqual(['east_zone']);
  });

  it('riding toward an edge: prepared from 9 s out; riding away: not', () => {
    const x = HALF - 90;   // 90 m from the east edge
    expect(prepareCandidates(links, HALF, x, 0, MOVEMENT.bikeSpeed, 0).map((c) => c.to)).toEqual(['east_zone']);
    expect(prepareCandidates(links, HALF, x, 0, MOVEMENT.walkSpeed, 0)).toEqual([]);
    expect(prepareCandidates(links, HALF, x, 0, -MOVEMENT.bikeSpeed, 0)).toEqual([]);
    expect(prepareCandidates(links, HALF, HALF - 100, 0, MOVEMENT.bikeSpeed, 0)).toEqual([]);   // 9.5 s out
  });

  it('an unlinked edge is never a candidate', () => {
    expect(prepareCandidates(links, HALF, 0, HALF - 10, 0, MOVEMENT.bikeSpeed)).toEqual([]);   // south: no link
  });

  it('best first: the edge reached soonest, then the nearest', () => {
    // in the north-east corner, riding north
    const c = prepareCandidates(links, HALF, HALF - 30, -(HALF - 40), 0, -MOVEMENT.bikeSpeed);
    expect(c.map((x) => x.to)).toEqual(['north_zone', 'east_zone']);
    expect(pickPrepare(c, null)?.to).toBe('north_zone');
  });

  it('keeps the current prepare while it qualifies, switches when the player turns to another edge', () => {
    const still = prepareCandidates(links, HALF, HALF - 30, -(HALF - 40), 0, 0);   // both within 48 m, not moving
    expect(pickPrepare(still, 'north_zone')).toBeNull();
    expect(pickPrepare(still, 'east_zone')).toBeNull();
    // riding north while east is prepared (east not being closed on): switch
    const north = prepareCandidates(links, HALF, HALF - 30, -(HALF - 40), 0, -MOVEMENT.bikeSpeed);
    expect(pickPrepare(north, 'east_zone')?.to).toBe('north_zone');
    // riding east with east prepared: keep
    const east = prepareCandidates(links, HALF, HALF - 30, -(HALF - 40), MOVEMENT.bikeSpeed, 0);
    expect(pickPrepare(east, 'east_zone')).toBeNull();
    // the prepared one no longer qualifies: the best other
    expect(pickPrepare(prepareCandidates(links, HALF, -(HALF - 10), 0, 0, 0), 'east_zone')?.to).toBe('west_zone');
    expect(pickPrepare([], 'east_zone')).toBeNull();
  });
});
