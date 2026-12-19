/**
 * Ewa Utopia's updrafts on the client (SPEC §20.4.13): the columns are `E` targets in the wild zone only, `E` sends
 * the column's id, the server's go-ahead starts a flight drawn from the foot to the landing over its `ms`, movement is
 * held meanwhile, and the wisps go out at the columns near the player.
 */
import { describe, expect, it } from 'vitest';
import { UPDRAFT, UTOPIA_UPDRAFTS, updraftFlightMs, zone } from '@ewa/content';
import { InteractionTargets } from '../src/scene/interaction';
import { UPDRAFT_PREFIX, UpdraftViews, WISP_MS } from '../src/scene/updrafts';

function setup(player = { x: 0, z: 0 }) {
  const sent: string[] = [];
  const fx: string[] = [];
  const targets = new InteractionTargets(() => undefined);
  const v = new UpdraftViews({
    targets,
    interactKey: () => 'E',
    send: (id) => void sent.push(id),
    height: () => 1,
    fx: (kind) => void fx.push(kind),
    player: () => player,
  });
  return { v, sent, fx, targets, player };
}

describe('updraft views', () => {
  it('the columns are targets in Ewa Utopia only; E sends the column', () => {
    const { v, sent, targets } = setup();
    v.setZone(zone('mire_route'));
    const u = UTOPIA_UPDRAFTS[0]!;
    targets.step(u.x, u.z, false);
    expect(targets.current).toBeNull();
    v.setZone(zone('ewa_utopia'));
    targets.step(u.x + 1, u.z, false);
    expect(targets.current?.id).toBe(`${UPDRAFT_PREFIX}${u.id}`);
    expect(targets.current?.kind).toBe('updraft');
    v.activate(targets.current!);
    expect(sent).toEqual([u.id]);
    v.clear();
    targets.step(u.x + 1, u.z, false);
    expect(targets.current).toBeNull();
  });

  it('a flight rises from the foot and lands on the landing after its ms; nothing is sent meanwhile', () => {
    const { v, sent, fx } = setup();
    v.setZone(zone('ewa_utopia'));
    const u = UTOPIA_UPDRAFTS[0]!;
    const ms = updraftFlightMs(u);
    v.start(u.id, ms, 1000);
    expect(fx).toContain('updraftLift');
    expect(v.flying).toBe(true);
    expect(v.frame(16, 1000 + UPDRAFT.riseMs / 2)).toBe(true);
    expect(v.pose.y).toBeGreaterThan(1);
    expect(Math.hypot(v.pose.x - u.x, v.pose.z - u.z)).toBeLessThan(1);
    expect(v.frame(16, 1000 + ms - 1)).toBe(true);
    expect(Math.hypot(v.pose.x - u.to.x, v.pose.z - u.to.z)).toBeLessThan(0.1);
    // a second E mid-flight sends nothing
    v.activate({ id: `${UPDRAFT_PREFIX}${u.id}`, kind: 'updraft', x: u.x, z: u.z, range: 2.6, prompt: { key: 'E', verb: 'Ride', target: 'the updraft' }, enabled: true });
    expect(sent).toEqual([]);
    expect(v.frame(16, 1000 + ms)).toBe(false);
    expect(v.flying).toBe(false);
  });

  it('the wisps rise at the columns near the player only', () => {
    const u = UTOPIA_UPDRAFTS[0]!;
    const near = setup({ x: u.x + 10, z: u.z });
    near.v.setZone(zone('ewa_utopia'));
    near.v.frame(WISP_MS + 1, 0);
    expect(near.fx.filter((k) => k === 'updraft').length).toBeGreaterThanOrEqual(1);
    const far = setup({ x: 360, z: 360 });
    far.v.setZone(zone('ewa_utopia'));
    far.v.frame(WISP_MS + 1, 0);
    expect(far.fx).toEqual([]);
  });
});
