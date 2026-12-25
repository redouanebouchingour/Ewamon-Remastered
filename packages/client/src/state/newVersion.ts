/**
 * A tab that stays open over a release goes on with the game it once loaded. The page names its entry script, and that name carries the content of
 * everything behind it: when the server hands out a page with another name, there is a new version. Asked a while after the world is entered, because a
 * release restarts the server and everybody enters again; the new page is there a moment after the server is.
 */
import { create } from 'zustand';
import type { WorldSession } from '../net/WorldSession';

const ASK_AFTER_MS = [20_000, 180_000] as const;

export const useNewVersion = create<{ readonly due: boolean; readonly told: boolean }>(() => ({ due: false, told: false }));

export const entryOf = (page: ParentNode): string | null => page.querySelector('script[type="module"][src]')?.getAttribute('src') ?? null;

/** What this tab runs, as it tells the server at the door (a tab from before this says nothing, and hears of it as a notice). */
export const ownBuild = (): string => (entryOf(document) ?? 'unknown').slice(-64);

async function ask(): Promise<void> {
  if (useNewVersion.getState().told) return;
  const res = await fetch('/', { cache: 'no-store' });
  if (!res.ok) return;
  const [mine, there] = [entryOf(document), entryOf(new DOMParser().parseFromString(await res.text(), 'text/html'))];
  if (mine !== null && there !== null && mine !== there) useNewVersion.setState({ due: true, told: true });
}

/** Once is enough: whoever plays on has heard it. */
export const later = (): void => useNewVersion.setState({ due: false });

export function watchVersion(ws: Pick<WorldSession, 'onRoom'>): () => void {
  let timers: ReturnType<typeof setTimeout>[] = [];
  const stop = (): void => timers.forEach(clearTimeout);
  const off = ws.onRoom((room) => {
    if (room === null) return;
    stop();
    timers = ASK_AFTER_MS.map((ms) => setTimeout(() => void ask().catch(() => undefined), ms));
  });
  return () => { stop(); off(); };
}
