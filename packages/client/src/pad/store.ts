/**
 * Which device the player holds (keys and mouse, a controller, a finger), and how the controller is set up. `usePadStore` is this visit's state (the driver writes
 * it); `usePadSettings` is kept in the browser under 'ewa.controller', apart from 'ewa.settings': its own small store, so
 * a layout never meets that store's migrations.
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { DEFAULT_PAD_BINDS, PAD_ACTIONS, PAD_BUTTONS, bindPad, isPadBindable } from './layout';
import type { PadAction, PadBinds, PadButton } from './layout';

export type PadFamily = 'xbox' | 'playstation';
/** What the legend in the corner explains; null = nothing to explain. */
export type PadPlace = 'typing' | 'panel' | 'dialog' | 'talk' | 'photo' | 'cards' | 'waiting-card' | 'page';

export interface PadState {
  /** the device used last: every key hint follows it */
  readonly device: 'keys' | 'pad' | 'touch';
  readonly family: PadFamily;
  /** the pad in hand, or the last one plugged in; null = none */
  readonly name: string | null;
  /** a pad is there, but the browser does not know its layout */
  readonly unknown: boolean;
  readonly place: PadPlace | null;
  /** LB / RB have tabs to change where the player is */
  readonly tabs: boolean;
}

export const usePadStore = create<PadState>()(() => ({ device: 'keys', family: 'xbox', name: null, unknown: false, place: null, tabs: false }));

export interface PadSettings {
  readonly binds: PadBinds;
  readonly invertY: boolean;
  /** 0.4 to 2: how fast the right stick turns the camera */
  readonly lookSpeed: number;
  readonly rumble: boolean;
  /** which buttons the hints draw; 'auto' reads the pad's name */
  readonly pictures: 'auto' | PadFamily;
}
export interface PadSettingsState extends PadSettings {
  patch(p: Partial<PadSettings>): void;
  bind(action: PadAction, button: PadButton): void;
  clear(action: PadAction): void;
  resetBinds(): void;
}

export const LOOK_SPEED = { min: 0.4, max: 2, step: 0.1 } as const;
export const DEFAULT_PAD_SETTINGS: PadSettings = { binds: DEFAULT_PAD_BINDS, invertY: false, lookSpeed: 1, rumble: true, pictures: 'auto' };

/** Stored buttons that still exist; an action this version added gets its default, or nothing when that button is taken. */
export function readBinds(stored: unknown): PadBinds {
  if (typeof stored !== 'object' || stored === null) return DEFAULT_PAD_BINDS;
  const from = stored as Partial<Record<PadAction, unknown>>;
  const out: Record<PadAction, PadButton | null> = { ...DEFAULT_PAD_BINDS };
  const taken = new Set<PadButton>();
  const fits = (v: unknown): v is PadButton => PAD_BUTTONS.includes(v as PadButton) && isPadBindable(v as PadButton) && !taken.has(v as PadButton);
  const added: PadAction[] = [];
  for (const a of PAD_ACTIONS) {
    const v = from[a];
    if (v === undefined) added.push(a);
    else if (fits(v)) taken.add((out[a] = v));
    else out[a] = null;
  }
  for (const a of added) {
    const v = DEFAULT_PAD_BINDS[a];
    if (fits(v)) taken.add(v);
    else out[a] = null;
  }
  return out;
}

export const usePadSettings = create<PadSettingsState>()(
  persist(
    (set, get) => ({
      ...DEFAULT_PAD_SETTINGS,
      patch: (p) => set(p),
      bind: (action, button) => set({ binds: bindPad(get().binds, action, button) }),
      clear: (action) => set({ binds: { ...get().binds, [action]: null } }),
      resetBinds: () => set({ binds: DEFAULT_PAD_BINDS }),
    }),
    {
      name: 'ewa.controller',
      version: 1,
      partialize: (s): PadSettings => ({ binds: s.binds, invertY: s.invertY, lookSpeed: s.lookSpeed, rumble: s.rumble, pictures: s.pictures }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<PadSettings>;
        const speed = typeof p.lookSpeed === 'number' && Number.isFinite(p.lookSpeed) ? p.lookSpeed : current.lookSpeed;
        return { ...current, ...p, binds: readBinds(p.binds), lookSpeed: Math.min(LOOK_SPEED.max, Math.max(LOOK_SPEED.min, speed)) };
      },
    },
  ),
);

/** Sony's vendor id is 054c; Chrome calls its pads "Wireless Controller". Anything else shows the Xbox letters. */
export function padFamily(id: string): PadFamily {
  return /054c|dualshock|dualsense|playstation|ps[345]|^wireless controller/i.test(id) ? 'playstation' : 'xbox';
}

export const familyNow = (): PadFamily => {
  const want = usePadSettings.getState().pictures;
  return want === 'auto' ? usePadStore.getState().family : want;
};
export const padInHand = (): boolean => usePadStore.getState().device === 'pad';
/** A finger was the last thing to touch the game: the key hints leave, the buttons on the glass come (touch/TouchControls.tsx). */
export const touchInHand = (): boolean => usePadStore.getState().device === 'touch';
export const useTouchInHand = (): boolean => usePadStore((s) => s.device === 'touch');

/** The buttons to draw right now, or null while the keyboard and mouse are in use. */
export function usePadLook(): PadFamily | null {
  const on = usePadStore((s) => s.device === 'pad');
  const family = usePadStore((s) => s.family);
  const want = usePadSettings((s) => s.pictures);
  return on ? (want === 'auto' ? family : want) : null;
}
