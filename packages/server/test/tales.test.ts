/** The side stories as the server judges them (game/tales.ts): who may take a step, from where, and what sitting still is. */
import { describe, expect, it } from 'vitest';
import { TALE_FLAGS as F, TALE_POSTS } from '@ewa/content';
import { TALE_STILL_M, judgeTale } from '../src/game/tales';

const at = (id: string): { x: number; z: number } => TALE_POSTS.find((p) => p.id === id)!;
const ask = (zoneId: string, id: string, flags: readonly string[], more: Partial<Parameters<typeof judgeTale>[0]> = {}) =>
  judgeTale({ zoneId, id, flags: new Set(flags), night: true, now: 0, x: at(id).x, z: at(id).z, sitting: null, ...more });

describe('judging a side story', () => {
  it('a step is taken where it is, in its order, and once', () => {
    expect(ask('marrowdig', 'tale:lunch.mole', ['badge:circuit'])).toEqual({ kind: 'step', flag: F.lunchSeen });
    expect(ask('marrowdig', 'tale:lunch.mole', [])).toEqual({ kind: 'said' });
    expect(ask('marrowdig', 'tale:lunch.mole', ['badge:circuit', F.lunchSeen])).toEqual({ kind: 'said' });
    expect(ask('marrowdig', 'tale:lunch.cook', ['badge:circuit'])).toEqual({ kind: 'said' });
    expect(ask('marrowdig', 'tale:lunch.mole', ['badge:circuit'], { x: at('tale:lunch.mole').x + 4 })).toEqual({ kind: 'far' });
    expect(ask('mirevale', 'tale:lunch.mole', ['badge:circuit'])).toEqual({ kind: 'none' });
    expect(ask('marrowdig', 'tale:lunch.wat_pit', ['badge:circuit'])).toEqual({ kind: 'none' });
  });
  it('nobody calls by day', () => {
    const f = ['badge:ember', F.overWarned];
    expect(ask('tide_route', 'tale:over.shore', f, { night: false })).toEqual({ kind: 'none' });
    expect(ask('tide_route', 'tale:over.shore', f)).toEqual({ kind: 'step', flag: F.overStopped });
  });
  it('doing nothing takes as long as it takes, on one spot', () => {
    const f = ['badge:fault', F.teaAsked]; const id = 'tale:tea.step';
    const first = ask('vesperveil', id, f, { now: 1000 });
    if (first.kind !== 'sit') throw new Error(first.kind);
    // too soon: it begins again from here
    expect(ask('vesperveil', id, f, { now: 9000, sitting: first.sitting })).toMatchObject({ kind: 'sit', sitting: { at: 9000 } });
    // up and about: the same
    expect(ask('vesperveil', id, f, { now: 60_000, x: at(id).x + TALE_STILL_M + 0.2, sitting: first.sitting }).kind).toBe('sit');
    expect(ask('vesperveil', id, f, { now: 60_000, sitting: first.sitting })).toEqual({ kind: 'step', flag: F.teaSat });
  });
});
