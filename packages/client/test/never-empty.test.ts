/** Traces of other trainers, the egg by the fire and what is said on stopping (.design/never-empty.md). */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DaycareView, EggView, ServerMessage } from '@ewa/protocol';
import { InteractionTargets } from '../src/scene/interaction';
import { FLAME_MS, TraceViews } from '../src/scene/TraceViews';
import { farewellLines } from '../src/state/farewell';
import { useTraceStore } from '../src/state/traces';
import { useMomentsStore } from '../src/state/moments';
import { eggReady, foundMoment, readyMoment, restingEgg, watchEgg, whenText } from '../src/state/nightEgg';
import { setHatchPlayer } from '../src/app/hatch';
import { useDaycareStore } from '../src/state/daycare';
import { routeServerMessage } from '../src/net/messageRouter';
import { boardRows, countdownLine } from '../src/battle/raid';
import type { ZoneState } from '@ewa/protocol';

const NOW = new Date(2026, 11, 24, 22, 10).getTime();
const egg = (readyAt: number | null): EggView => ({ id: '00000000-0000-4000-8000-000000000001', place: 'box', stepsTotal: 1, stepsWalked: 0, bandborn: false, parents: ['The fire', 'The fire'], zoneId: 'mire_route', laidAt: new Date(NOW).toISOString(), ...(readyAt !== null ? { readyAt: new Date(readyAt).toISOString() } : {}) });
const view = (eggs: EggView[]): DaycareView => ({ zoneId: 'mirevale', pair: [], refusal: null, hatches: null, bandborn: false, eggAt: null, eggReady: false, eggs, carryMax: 3, eggMax: 12, guests: [] });

describe('the egg by the fire', () => {
  it('is told by the clock of the player, and is not a bred egg', () => {
    const at = new Date(2026, 11, 25, 6, 10).getTime();
    expect(whenText(at, NOW)).toMatch(/^tomorrow at .*6[:.]10/);
    expect(whenText(NOW + 60_000, NOW)).toMatch(/^today at/);
    expect(whenText(NOW + 3 * 86_400_000, NOW)).toMatch(/^on .* at/);
    expect(restingEgg(view([egg(null)]))).toBeNull();
    const e = restingEgg(view([egg(null), egg(at)]))!;
    expect(eggReady(e, NOW)).toBe(false);
    expect(eggReady(e, at)).toBe(true);
    expect(foundMoment(e.id, at, NOW).line).toContain('tomorrow at');
  });

  it('comes up once a visit, before everything that waits, and is no part of the account’s past', () => {
    useMomentsStore.setState({ account: 'a', told: { a: [] }, queue: [], shown: null, announced: [] });
    const st = useMomentsStore.getState();
    st.announce(readyMoment('e1'));
    st.announce(readyMoment('e1'));
    expect(useMomentsStore.getState().queue).toHaveLength(1);
    expect(st.next(0)?.hatch).toBe('e1');
    st.dismiss();
    st.announce(readyMoment('e1'));
    expect(useMomentsStore.getState().queue).toHaveLength(0);
    expect(useMomentsStore.getState().told['a']).toEqual([]);
  });

  it('says it is moving only once its stage stands, and not when it was opened meanwhile', async () => {
    const before = useDaycareStore.getState();
    const told = (): number => useMomentsStore.getState().queue.length;
    const flush = async (): Promise<void> => { for (let i = 0; i < 5; i++) await Promise.resolve(); };
    const due = view([egg(Date.now() - 1000)]);
    try {
      for (const opened of [false, true]) {
        useMomentsStore.setState({ account: 'a', told: { a: [] }, queue: [], shown: null, announced: [] });
        useDaycareStore.setState({ view: due, refresh: vi.fn(async () => undefined) });
        let built: () => void = () => undefined;
        const making = new Promise<void>((res) => { built = res; });
        setHatchPlayer({ play: () => null, prepare: () => making, ready: () => false });
        const stop = watchEgg();
        useDaycareStore.setState({ view: { ...due } });
        await flush();
        expect(told()).toBe(0);
        if (opened) useDaycareStore.setState({ view: view([]) });
        built();
        await flush();
        expect(told()).toBe(opened ? 0 : 1);
        stop();
      }
    } finally {
      setHatchPlayer(null);
      useDaycareStore.setState(before);
    }
  });

  it('on stopping: where the team camps and what waits, never what is lost', () => {
    expect(farewellLines('mire_route', view([egg(NOW + 8 * 3_600_000)]), NOW)).toEqual([expect.stringContaining('makes camp on Mire Route'), expect.stringMatching(/hatches tomorrow at .*It waits for you/)]);
    expect(farewellLines('mirevale', view([egg(NOW - 1)]), NOW)).toEqual([expect.stringContaining('Your place in Mirevale'), expect.stringContaining('waits for you to open it')]);
    expect(farewellLines(null, null, NOW)).toEqual([]);
  });
});

describe('traces in the world', () => {
  const set: unknown[] = [];
  const fx: string[] = [];
  const glow: unknown[] = [];
  let sits = false;
  let targets: InteractionTargets;
  let v: TraceViews;
  const msg = (rested: boolean): Extract<ServerMessage, { type: 'traces' }> => ({
    type: 'traces', zoneId: 'mire_route',
    fires: [{ name: 'kira', x: 5, z: 1, at: NOW - 3 * 3_600_000, team: ['embrock', 'embrock', 'mossling'], rested }],
    flowers: [{ id: 7, name: 'tom', x: -5, z: 1, at: NOW - 50 * 3_600_000, speciesId: 'flampling', level: 14 }],
  });
  beforeEach(() => {
    set.length = 0;
    fx.length = 0;
    glow.length = 0;
    sits = false;
    useTraceStore.setState({ traces: null });
    targets = new InteractionTargets(() => undefined);
    v = new TraceViews({ targets, interactKey: () => 'E', traces: () => ({ set: (f, w) => void set.push([f.length, w.length]) }), height: () => 0, fx: (k) => void fx.push(k), glow: (at) => void glow.push(at === null ? null : [at.x, at.z]), sitting: () => sits });
  });

  it('that came before the world was there to listen are drawn all the same', () => {
    routeServerMessage(msg(false), { handover: async () => undefined, selfId: 'p' });
    const late = new TraceViews({ targets, interactKey: () => 'E', traces: () => null, height: () => 0, fx: () => undefined, glow: () => undefined, sitting: () => false });
    late.onZone('mire_route');
    expect(targets.dynamicEntry('fire:kira')).toBeDefined();
    late.dispose();
  });

  it('wait for their zone, stand there with a prompt each, and go with it', () => {
    useTraceStore.setState({ traces: msg(false) });
    expect(targets.dynamicEntry('fire:kira')).toBeUndefined();
    v.onZone('mire_route');
    expect(set.at(-1)).toEqual([1, 1]);
    expect(targets.dynamicEntry('fire:kira')!.prompt).toMatchObject({ verb: 'Rest', target: "kira's fire" });
    expect(targets.dynamicEntry('flower:7')!.prompt.verb).toBe('Look');
    v.onZone('mirevale');
    expect(set.at(-1)).toEqual([0, 0]);
    expect(targets.dynamicEntry('fire:kira')).toBeUndefined();
  });

  it('say whose they are; a fire is rested at once; flames only near the player', () => {
    v.onZone('mire_route');
    useTraceStore.setState({ traces: msg(false) });
    const f = v.read('fire:kira', NOW)!;
    expect(f).toEqual({ rest: true, lines: ['kira camped here 3 hours ago, with Embrock and Mossling. The fire is still warm.'] });
    expect(fx).toEqual(['warmth']);
    useTraceStore.setState({ traces: msg(true) });
    expect(v.read('fire:kira', NOW)!.rest).toBe(false);
    expect(v.read('flower:7', NOW)!.lines[0]).toContain('Flampling, Lv 14, fell on this spot 2 days ago');
    expect(v.read('npc:x', NOW)).toBeNull();
    fx.length = 0;
    v.frame(0, 0, 0);
    v.frame(FLAME_MS - 1, 0, 0);
    v.frame(FLAME_MS, 0, 0);
    v.frame(FLAME_MS * 2, 300, 0);
    expect(fx).toEqual(['campfire', 'campfire']);
  });

  it('one in the ring is put away while a battle is fought there, one further off stays; both are back after', () => {
    v.onZone('mire_route');
    useTraceStore.setState({ traces: msg(false) });
    v.setRing({ x: 20, z: 1 });      // the fire at 15 m, the flower at 25 m
    expect(set.at(-1)).toEqual([0, 1]);
    v.frame(0, 5, 1);
    expect(fx).toEqual([]);
    v.setRing(null);
    expect(set.at(-1)).toEqual([1, 1]);
    v.frame(FLAME_MS, 5, 1);
    expect(fx).toEqual(['campfire']);
  });

  it('the nearest fire takes the one fire light, and gives it back; never while the player sits with their own team', () => {
    v.onZone('mire_route');
    useTraceStore.setState({ traces: msg(false) });
    v.frame(0, 0, 0);
    expect(glow).toEqual([[5, 1]]);
    v.frame(FLAME_MS, 300, 0);
    v.frame(FLAME_MS * 2, 300, 0);
    expect(glow).toEqual([[5, 1], null]);
    v.frame(FLAME_MS * 3, 0, 0);
    sits = true;
    v.frame(FLAME_MS * 4, 0, 0);
    v.dispose();
    expect(glow).toEqual([[5, 1], null, [5, 1]]);
  });
});

describe('raid companions on the board', () => {
  it('carry their names, and an empty lobby counts no seconds', () => {
    const state = { raid: { damageBoard: new Map([['me', 40], ['npc:mire_route.forager_pim', 60]]), seats: new Map([['npc:mire_route.forager_pim', { name: 'Forager Pim' }]]) }, players: new Map([['me', { name: 'kira' }]]) } as unknown as ZoneState;
    expect(boardRows(state, 'me').map((r) => r.name)).toEqual(['Forager Pim', 'kira']);
    expect(countdownLine(0, 0)).toBe('Starts as soon as everyone is ready');
  });
});
