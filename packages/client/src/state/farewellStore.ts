/** The words of `farewell.ts` on their own, so the log-in page shows them without loading the game's data. */
import { create } from 'zustand';

export const useFarewellStore = create<{ readonly lines: readonly string[] }>()(() => ({ lines: [] }));
