/** What the player hears or notices in a side story while nobody is talking (`TaleNotice` shows it, `scene/TaleViews` writes it). */
import { create } from 'zustand';
import { ofAccount } from './account';

export interface TaleNoticeLine {
  readonly seq: number;
  readonly text: string;
  /** how long it shows (ms) */
  readonly ms: number;
}

export const useTaleStore = create<{ readonly notice: TaleNoticeLine | null }>()(() => ({ notice: null }));

let seq = 0;
export function noticed(text: string, ms = 5200): void {
  useTaleStore.setState({ notice: { seq: ++seq, text, ms } });
}
export function noNotice(): void {
  if (useTaleStore.getState().notice !== null) useTaleStore.setState({ notice: null });
}

ofAccount(useTaleStore);
