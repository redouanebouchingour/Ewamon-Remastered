/**
 * Signature moves in 3D: as a signature move's cinematic starts, BattleController asks the world to draw its effect in
 * the arena (`BattleView.signature`, render stage/signature.ts) with the cinematic's fx id, both battlers, the skipped
 * band and the timeline's clock; the cue then carries `fx3d` and the overlay keeps only its band. A world that cannot
 * (false, or no `signature`) and reduced motion leave the overlay as it was; a timeline cut short stops the effect.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { createContentIndex } from '@ewa/content';
import { digestBattleState, resolveTurn } from '@ewa/core';
import type { BattleEvent, CreatureInstance } from '@ewa/core';
import { createBattleController } from '../src/battle/BattleController';
import type { BattleView } from '../src/battle/BattleController';
import { useCinematicStore } from '../src/battle/cinematic';
import { STEP_MS } from '../src/battle/constants';
import { makeCreature, startBattle } from './battleFuzz';

const content = createContentIndex();
const BID = '00000000-0000-4000-8000-0000000000a7';

interface SigCall { fx: string; from: unknown; to: unknown; skipMs: number; clock: () => number }

function play(o: { world?: boolean | 'none'; reduced?: boolean } = {}) {
  const calls: SigCall[] = [];
  let stops = 0;
  const noop = (): undefined => undefined;
  const view: BattleView = {
    enterBattle: noop, exitBattle: noop, setBattler: noop, setPose: noop, hurt: noop, vfx: noop, prewarm: noop, syncFrom: noop,
    setWeather: noop, cue: noop, shake: noop, setTimeScale: noop, hitstopEnabled: () => false, slowmoEnabled: () => false,
    playSfx: noop, setBattleHud: noop, setThreat: noop,
    ...(o.world === 'none' ? {} : {
      signature: (fx, from, to, skipMs, clock) => { calls.push({ fx, from, to, skipMs, clock }); return o.world ?? true; },
      stopSignature: () => { stops++; },
    }),
  };
  const c = createBattleController({
    content, send: () => undefined, reduced: () => o.reduced ?? false, instantText: () => true,
    selfPosition: () => ({ x: 0, z: 0 }), summaryAt: () => null, selfId: () => 'p0', raidId: () => null, view, defer: (fn) => fn(),
  });
  const halo = content.move('Fourfold Halo');
  const vespera: CreatureInstance = { ...makeCreature(content, content.species('vespera'), 70, 'mine-1', 'p0'), moves: [{ id: 'Fourfold Halo', pp: halo.pp, ppMax: halo.pp }] };
  const foe = makeCreature(content, content.species('snapling'), 60, 'wild-1', null);
  const start = startBattle(content, 7, 'wild', [vespera], [foe]);
  c.onBattleStart({ type: 'battleStart', battleId: BID, format: 'wild', seat: 0, state: start.state, events: [...start.events] as BattleEvent[], stateDigest: digestBattleState(start.state) });
  for (let i = 0; i < 4000 && c.player.isPlaying; i++) c.player.step(STEP_MS);
  const res = resolveTurn(start.state, [{ kind: 'move', move: 'Fourfold Halo' }, null], content);
  expect(res.events.some((e) => e.t === 'moveUsed' && e.move === 'Fourfold Halo')).toBe(true);
  c.onBattleEvents({ type: 'battleEvents', battleId: BID, turn: res.state.turn, events: res.events, stateDigest: digestBattleState(res.state), rng: res.state.rng });
  let cue = useCinematicStore.getState().cue;
  for (let i = 0; i < 400 && cue === null; i++) { c.player.step(STEP_MS); cue = useCinematicStore.getState().cue; }
  return { c, calls, stops: () => stops, cue };
}

afterEach(() => useCinematicStore.getState().clear());

describe('signature moves in 3D: the controller asks the world', () => {
  it('Fourfold Halo plays in the arena on the timeline’s clock; the overlay keeps its band only', () => {
    const { c, calls, cue } = play();
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ fx: 'halo', from: { side: 0, slot: 0 }, to: { side: 1, slot: 0 }, skipMs: 0 });
    expect(cue?.move).toBe('Fourfold Halo');
    expect(cue?.fx3d).toBe(true);
    const t0 = calls[0]!.clock();
    c.player.step(STEP_MS);
    expect(calls[0]!.clock()).toBeGreaterThan(t0);
  });

  it('a world that cannot draw it, or reduced motion, leaves the overlay’s own effect layer', () => {
    expect(play({ world: false }).cue?.fx3d).toBe(false);
    expect(play({ world: 'none' }).cue?.fx3d).toBe(false);
    const reduced = play({ reduced: true });
    expect(reduced.calls).toHaveLength(0);
    expect(reduced.cue?.fx3d).toBe(false);
  });

  it('a timeline cut short stops the 3D effect', () => {
    const { c, stops } = play();
    c.player.finishNow();
    expect(stops()).toBeGreaterThan(0);
  });
});
