/**
 * How the world is seen: from behind the trainer (`adventure`, the default since 2026-12-24), from above (`topdown`, the
 * diorama) or through the trainer's eyes (`first`, 2026-10-22). The toggle under the minimap and its key (H) go round the
 * three; World3D reads the store every frame (battles, the arena and scenes have cameras of their own). Remembered per browser.
 */
import { create } from 'zustand';

export type WorldView = 'adventure' | 'topdown' | 'first';
export const WORLD_VIEWS: readonly WorldView[] = ['adventure', 'topdown', 'first'];
export const VIEW_LABEL: Readonly<Record<WorldView, string>> = { adventure: 'Adventure', topdown: 'Top-down', first: 'First person' };

const KEY = 'ewa:view';
/** Before 2026-12-24 there were two views and one flag. */
const OLD_KEY = 'ewa:firstPerson';

function load(): WorldView {
  try {
    const v = globalThis.localStorage?.getItem(KEY);
    if (WORLD_VIEWS.includes(v as WorldView)) return v as WorldView;
    return globalThis.localStorage?.getItem(OLD_KEY) === '1' ? 'first' : 'adventure';
  } catch (_e) {
    return 'adventure';
  }
}

export interface ViewState {
  readonly view: WorldView;
  readonly firstPerson: boolean;
  setView(view: WorldView): void;
  setFirstPerson(on: boolean): void;
  /** The next view of the three. */
  toggle(): void;
}

const initial = load();

export const useViewStore = create<ViewState>()((set, get) => ({
  view: initial,
  firstPerson: initial === 'first',
  setView: (view) => {
    set({ view, firstPerson: view === 'first' });
    try {
      globalThis.localStorage?.setItem(KEY, view);
    } catch (_e) {
      // private mode / blocked storage: the choice still holds for this visit
    }
  },
  setFirstPerson: (on) => {
    if (on !== get().firstPerson) get().setView(on ? 'first' : 'adventure');
  },
  toggle: () => get().setView(WORLD_VIEWS[(WORLD_VIEWS.indexOf(get().view) + 1) % WORLD_VIEWS.length]!),
}));
