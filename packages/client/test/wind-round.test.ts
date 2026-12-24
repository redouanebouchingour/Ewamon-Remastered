/** The bells of Skyrend on the client (SPEC §3.28, §20.4.17): what each bell wears, the flight from `ready` to `end`, the controller's rules, the words of the HUD. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ALL_BELLS, GREAT_BELL, ROUND, ROUND_FLAGS, ROUND_BELLS, getHeightfield, isWalkable, sampleHeight, zone } from '@ewa/content';
import { MOVEMENT } from '@ewa/protocol';
import { InteractionTargets } from '../src/scene/interaction';
import { LocalPlayerController } from '../src/scene/LocalPlayerController';
import type { InputPayload } from '../src/scene/LocalPlayerController';
import { HELD } from '../src/scene/input';
import type { StepCollider } from '../src/scene/collider';
import { BOARD_ID, LIFT_MS, PERCH_ID, WindRoundViews } from '../src/scene/WindRoundViews';
import type { FlightRules } from '../src/scene/WindRoundViews';
import { place, roundTime, useWindRoundStore } from '../src/state/windRound';

const F = ROUND_FLAGS;
const h = getHeightfield('skyrend');

function rig() {
  const looks = new Map<string, string>();
  let shown: readonly string[] | null = null;
  let rules: FlightRules | null = null;
  const pose = { x: ROUND.perch.x, y: 2, z: ROUND.perch.z, yaw: 0, vx: 0, vz: 0 };
  const sounds: string[] = [];
  const d = { mounted: false, away: null as string | null, lamps: 0, sent: [] as string[] };
  const targets = new InteractionTargets(() => {});
  const v = new WindRoundViews({
    targets, interactKey: () => 'E', send: (a) => void d.sent.push(a), height: (x, z) => sampleHeight(h, x, z), reach: (x, z) => isWalkable(h, x, z),
    bells: () => ({ set: () => looks.clear(), state: (id, l) => void looks.set(id, l), ring: () => {}, wind: () => {}, targets: (ids) => { shown = ids; }, fly: () => {} }),
    sound: (id, _at, rate) => void sounds.push(`${id}@${rate ?? 1}`), gust: () => {}, mount: (on) => { d.mounted = on; }, fly: (r) => { rules = r; }, pose: () => pose, away: (s) => { d.away = s; }, lampsLit: () => { d.lamps++; },
  });
  return { v, d, looks, pose, sounds, targets, shown: () => shown, rules: () => rules };
}

describe('the bells and the flight', () => {
  beforeEach(() => { vi.useRealTimers(); });

  it('wear socks, then nothing, then lamps, by the player\'s flags; and stand nowhere else', () => {
    const r = rig();
    r.v.onZone(zone('skyrend'));
    expect(new Set(r.looks.values())).toEqual(new Set(['sock']));
    r.v.sync(new Set([F.wool, F.bells]));
    expect(new Set(r.looks.values())).toEqual(new Set(['bell']));
    r.v.sync(new Set([F.wool, F.bells, F.oil, F.lamps]));
    expect(new Set(r.looks.values())).toEqual(new Set(['lamp']));
    expect(r.looks.size).toBe(ALL_BELLS.length);
    r.targets.step(ROUND.perch.x, ROUND.perch.z, false);
    expect(r.targets.current?.id).toBe(PERCH_ID);
    r.targets.step(ROUND.perch.x + 0.9, ROUND.perch.z + 3.6, false);
    expect(r.targets.current?.id).toBe(BOARD_ID);
    r.v.onZone(zone('solenne'));
    r.targets.step(ROUND.perch.x, ROUND.perch.z, false);
    expect(r.targets.current).toBeNull();
  });

  it('hold, lift, ring, light and land; the lamps\' scene waits for the landing, and only the first time', () => {
    const r = rig();
    r.v.onZone(zone('skyrend'));
    r.v.sync(new Set([F.wool, F.bells, F.oil]));
    const t0 = performance.now();
    r.v.onMessage({ type: 'windRound', event: 'ready', ms: 3000, clock: true, species: ROUND.loan }, t0);
    expect(r.v.holding).toBe(true);
    expect(r.d).toMatchObject({ mounted: true, away: ROUND.loan });
    expect(r.shown()).toHaveLength(7);
    r.v.frame(t0 + 2900);
    expect(r.rules()).toBeNull();
    r.v.frame(t0 + 3001);
    expect(r.v.holding).toBe(false);
    expect(r.rules()).not.toBeNull();
    for (const [i, b] of ROUND_BELLS.entries()) r.v.onMessage({ type: 'windRound', event: 'bell', id: b.id, rung: i + 1, ms: 1000 * (i + 1) }, t0);
    expect(r.shown()).toEqual([GREAT_BELL.id]);
    expect(r.looks.get('ridge')).toBe('lamp');
    expect(r.looks.get('great')).toBe('bell');
    expect(new Set(r.sounds.filter((s) => s.startsWith('bell_toll'))).size).toBe(7); // seven notes
    r.v.onMessage({ type: 'windRound', event: 'bell', id: 'great', rung: 8, ms: 9000 }, t0);
    r.v.onMessage({ type: 'windRound', event: 'done', clock: true, ms: 38_450, best: 38_450, before: null, board: { rows: [], mine: null } }, t0);
    expect(useWindRoundStore.getState().phase).toBe('free');
    expect(r.d.lamps).toBe(0);
    r.v.onMessage({ type: 'windRound', event: 'end', why: 'landed' }, t0);
    expect(r.d).toMatchObject({ lamps: 1, mounted: false, away: null });
    expect(useWindRoundStore.getState()).toMatchObject({ phase: null, result: { ms: 38_450 } });
    // a round that fails puts the lamps out again (nobody has lit them all)
    r.v.onMessage({ type: 'windRound', event: 'ready', ms: 0, clock: true, species: 'rexaloft' }, t0);
    expect(r.d.away).toBeNull();
    r.v.onMessage({ type: 'windRound', event: 'bell', id: 'ridge', rung: 1, ms: 1000 }, t0);
    r.v.onMessage({ type: 'windRound', event: 'end', why: 'time' }, t0);
    expect(r.looks.get('ridge')).toBe('bell');
    expect(r.d.lamps).toBe(1);
  });
});

describe('the controller under a town\'s rules', () => {
  const flat: StepCollider = { begin() {}, resolve() {}, height: () => 0, passable: () => true, setSurf() {}, surfing: false, onWater: () => false, setObstacles() {}, terrain: null, addBlocker() {}, removeBlocker() {}, blockerIds: () => [] };
  function flier(rules: Partial<FlightRules>) {
    const sent: InputPayload[] = []; const held = new Uint8Array(32);
    const c = new LocalPlayerController({ held, cameraYaw: () => 0, blocked: () => false, send: (p) => sent.push({ ...p }) });
    c.setCollider(flat); c.reconcile(0, 0, 0, 0); c.flyLimit = 74;
    c.flight = { boost: () => false, lifting: () => false, floor: () => 0, mayLand: () => true, ...rules };
    c.setRide(true); c.setFly(true);
    const run = (n: number): void => { for (let i = 0; i < n; i++) { c.sample(); c.step(1000 / 60); } };
    return { c, held, sent, run };
  }

  it('takes off by itself, and the wind gives the speed, not the run key', () => {
    let lift = true; let wind = false;
    const f = flier({ lifting: () => lift, boost: () => wind });
    f.run(Math.round(LIFT_MS / (1000 / 60)));
    expect(f.c.flying).toBe(true);
    expect(f.c.altitude).toBeGreaterThan(5);
    lift = false;
    f.held[HELD.forward] = 1; f.held[HELD.run] = 1;
    f.run(120);
    expect(Math.hypot(f.c.pose.vx, f.c.pose.vz)).toBeCloseTo(MOVEMENT.flySpeed, 3);
    wind = true; f.held[HELD.run] = 0;
    f.run(120);
    expect(Math.hypot(f.c.pose.vx, f.c.pose.vz)).toBeCloseTo(MOVEMENT.flyBoostSpeed, 3);
    expect(f.sent.every((p) => p.fly === true && p.ride === true)).toBe(true);
  });

  it('lands only where one can walk away, and climbs over a roof', () => {
    let may = false;
    const f = flier({ mayLand: () => may, floor: (_x, z) => (z < -12 && z > -30 ? 6 : 0) });
    f.run(120);
    expect(f.c.flying).toBe(true);
    f.held[HELD.forward] = 1; // -z, toward the house
    let through = false; let highest = 0;
    for (let i = 0; i < 400 && f.c.pose.z > -40; i++) { f.run(1); const p = f.c.pose; if (p.z < -13 && p.z > -29) { highest = Math.max(highest, f.c.altitude); if (f.c.altitude < 5.6) through = true; } }
    expect(f.c.pose.z).toBeLessThanOrEqual(-40);
    expect(through).toBe(false);
    expect(highest).toBeGreaterThan(5.6);
    f.held[HELD.forward] = 0; f.held[HELD.sneak] = 1; may = true;
    f.run(120);
    expect(f.c.flying).toBe(false);
    expect(f.sent.at(-1)!.fly).toBeUndefined();
  });

  it('a refused step up is taken back, height and all', () => {
    const f = flier({ lifting: () => true });
    f.run(60);
    const y = f.c.altitude;
    f.c.reconcile(0.5, 0, 0, f.c.lastSeq, 1.5);
    expect(f.c.altitude).toBeLessThan(y);
    expect(f.c.altitude).toBeCloseTo(1.5, 0);
  });
});

describe('the words', () => {
  it('a time in tenths, never rounded up; a place', () => {
    expect(roundTime(38_490)).toBe('38.4');
    expect(roundTime(59_999)).toBe('59.9');
    expect(roundTime(72_040)).toBe('1:12.0');
    expect([1, 2, 3, 4, 11, 12, 21, 102, 113].map(place)).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '21st', '102nd', '113th']);
  });
});
