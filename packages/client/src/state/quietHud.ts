/**
 * What of the interface is on the screen in the world (SPEC §20.9.2i). The world is the star: the objective and the
 * minimap stay, the rest comes when it changes and leaves again. `HudKeeper` (app/HudKeeper.tsx) decides, everybody else reads:
 *  - `bar`: the top bar
 *  - `party`: the canvas HUD's party strip (World3D hands it on)
 *  - `all`: everything stays, by the setting or because the player asked for it with the HUD key
 *  - `held`: the pointer or the keyboard is at the top bar
 */
import { create } from 'zustand';

export interface QuietHud {
  readonly bar: boolean;
  readonly party: boolean;
  readonly all: boolean;
  readonly held: boolean;
}

export const useQuietHud = create<QuietHud>()(() => ({ bar: true, party: true, all: false, held: false }));

export function setQuietHud(next: Partial<QuietHud>): void {
  const now = useQuietHud.getState();
  if ((Object.keys(next) as (keyof QuietHud)[]).some((k) => now[k] !== next[k])) useQuietHud.setState(next);
}

/** How long a part stays after it changed, and after the world opened. */
export const HUD_STAY_MS = 5000;
export const HUD_ARRIVE_MS = 9000;
