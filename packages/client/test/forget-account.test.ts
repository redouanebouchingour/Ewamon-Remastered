// @vitest-environment jsdom
/**
 * Logging out and somebody else logging in on the same page (IMPLEMENTATION-NOTES "Logging out"): every zustand store under `state/` is filled with the
 * first account's things, the session ends, and nothing of it is left. A store that is neither emptied nor on `STAYS` fails here, so a new one has to choose.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { endSession } from '../src/net/sessionEnd';
import { startSessionKeeper } from '../src/net/sessionKeeper';
import { REFRESH_KEY } from '../src/net/tokens';
import { markSight } from '../src/scene/wild/memory';
import { memoriesOf, rememberBuddy } from '../src/state/buddy';
import { heardTogether, useTogether } from '../src/state/together';
import { useMomentsStore } from '../src/state/moments';
import { usePictures } from '../src/state/pictures';
import { useReturnStore } from '../src/state/returnVisit';
import { useNotificationsStore } from '../src/state/notifications';
import { useSessionStore } from '../src/state/session';
import { useBoxMoves } from '../src/screens/box/moves';

type Row = Record<string, unknown>;
interface Store { getState(): Row; getInitialState(): Row; setState(s: Row): void }

/** What may stay, and why. */
const STAYS: Readonly<Record<string, string>> = {
  useSettingsStore: 'this computer',
  useViewStore: 'this computer',
  useDexPrefs: 'this computer',
  useBandTutorialStore: 'kept by account',
  useTutorialStore: 'kept by account',
  useLossesStore: 'kept by account',
  useRematchesStore: 'kept by account',
  useFarewellStore: 'the farewell is read on the log-in page',
  useCardTurns: 'the cards on the screen count themselves in and out',
  useQuietHud: 'the HUD on the screen sets it',
  useNewVersion: 'this tab runs an old version, whoever plays on it',
};
/** Fields kept by account in a store that is emptied otherwise. */
const KEPT: Readonly<Record<string, readonly string[]>> = { useMomentsStore: ['told'], usePictures: ['told'] };

const modules = import.meta.glob<Row>('../src/state/*.ts', { eager: true });
const isStore = (v: unknown): v is Store => typeof v === 'function' && typeof (v as unknown as Partial<Store>).getInitialState === 'function';
const stores = Object.values(modules).flatMap((m) => Object.entries(m).filter((e): e is [string, Store] => isStore(e[1])));
const fields = (name: string, s: Store): string[] => Object.keys(s.getInitialState()).filter((k) => typeof s.getInitialState()[k] !== 'function' && !(KEPT[name] ?? []).includes(k));
const OF_A = 'of the first account';

function fill(): void {
  for (const [name, s] of stores) if (STAYS[name] === undefined) s.setState(Object.fromEntries(fields(name, s).map((k) => [k, [OF_A]])));
}
function left(): string[] {
  return stores.flatMap(([name, s]) => (STAYS[name] !== undefined ? [] : fields(name, s).filter((k) => !Object.is(s.getState()[k], s.getInitialState()[k]) && JSON.stringify(s.getState()[k]) !== JSON.stringify(s.getInitialState()[k])).map((k) => `${name}.${k}`)));
}

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe('logging out', () => {
  it('knows every store, and the list of those that may stay names no other', () => {
    expect(stores.length).toBeGreaterThan(45);
    const names = stores.map(([n]) => n);
    expect(Object.keys({ ...STAYS, ...KEPT }).filter((n) => !names.includes(n))).toEqual([]);
  });

  it('leaves nothing of the account in any store', () => {
    fill();
    expect(left().length).toBeGreaterThan(100);
    endSession();
    expect(left()).toEqual([]);
  });

  it('and the same for a logout in another tab', () => {
    const out = vi.fn();
    const stop = startSessionKeeper({ onLoggedOut: out });
    fill();
    window.dispatchEvent(new StorageEvent('storage', { key: REFRESH_KEY, newValue: null }));
    stop();
    expect(out).toHaveBeenCalledOnce();
    expect(left()).toEqual([]);
  });

  it('what was held back for the end of a battle is not told to whoever comes next', () => {
    fill();
    useNotificationsStore.getState().clear();
    endSession();
    expect(useNotificationsStore.getState().toasts).toEqual([]);
  });

  it('the card of who rested by the fire, the guild\'s ground and the box\'s moves go; what is kept by account stays', () => {
    useReturnStore.setState({ away: 5 * 3_600_000, heard: ['misty rested at your fire.'] });
    heardTogether({ type: 'guildWork', week: 2920, work: 'well', points: 84, stage: 2, built: ['well'], up: false });
    useMomentsStore.setState({ told: { a: ['open:/play/box'] } });
    usePictures.setState({ told: { a: ['team'] } });
    useBoxMoves.setState({ queue: [{ move: { intent: 'deposit', id: 'x' }, batch: 1, at: 0, of: 1, summary: false }] });
    endSession();
    expect(useReturnStore.getState()).toMatchObject({ away: null, heard: [] });
    expect(useTogether.getState().work).toBeNull();
    expect(useBoxMoves.getState().queue).toEqual([]);
    expect(useMomentsStore.getState().told).toEqual({ a: ['open:/play/box'] });
    expect(usePictures.getState().told).toEqual({ a: ['team'] });
  });

  it('the next trainer can see a sight for the first time too, and hears nothing of the last one\'s creature', () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => undefined)));
    const id = 'duel' as Parameters<typeof markSight>[0];
    const sight = (): boolean => markSight(id);
    rememberBuddy('c1', { kind: 'won' } as unknown as Parameters<typeof rememberBuddy>[1]);
    expect([sight(), sight()]).toEqual([true, false]);
    endSession();
    expect(useSessionStore.getState().profile).toBeNull();
    expect(memoriesOf('c1')).toEqual([]);
    expect(sight()).toBe(true);
  });
});
