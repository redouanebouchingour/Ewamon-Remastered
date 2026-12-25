/**
 * The world starts while somebody fills in the sign-up or log-in form: the scripts first (`gamePrefetch.ts`), then, unseen, the renderer, its
 * shaders and a new account's first zone (`scene/worldHost.ts` `prewarmWorld`). On a laptop that was 15 of the 17 to 19 seconds between the
 * button and the opening. Only in a build, in a window the game runs in, and on a machine that can hold the form and the world:
 * WebGPU (the WebGL 2 fallback compiles on the page's own thread) and 4 GB or more; never with a data saver.
 */
import { ensureWorldFactory } from '../scene/registerWorld';
import { endPrewarm, prewarmWorld } from '../scene/worldHost';
import { firstFiles, prefetchGame } from './gamePrefetch';
import { MIN_WIDTH } from './UnsupportedViewport';

function mayWarm(): boolean {
  const n = navigator as { readonly deviceMemory?: number; readonly connection?: { readonly saveData?: boolean } };
  return 'gpu' in navigator && (n.deviceMemory ?? 8) >= 4 && n.connection?.saveData !== true && (firstFiles()?.game.length ?? 0) > 0 && window.matchMedia(`(min-width: ${MIN_WIDTH}px)`).matches;
}

/** When the form stands; `opening`: for a new account, which always begins in the same place. Returns what to do when the form goes. */
export function warmGame(opening: boolean): () => void {
  prefetchGame();
  if (!mayWarm()) return () => undefined;
  let gone = false;
  const start = (): void => {
    // when it does not arrive, `/play` asks the network again (`registerWorld.ts`), and says so when it still cannot (`GameCanvas`)
    ensureWorldFactory().then(() => { if (!gone) prewarmWorld({ opening }); }, () => undefined);
  };
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });
  return () => {
    gone = true;
    window.removeEventListener('load', start);
    endPrewarm();
  };
}
