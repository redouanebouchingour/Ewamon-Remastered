/**
 * The game's own files, fetched while somebody fills in the sign-up or log-in form: 1.2 MB of scripts (the renderer is most of it),
 * the texture transcoder and the lists the world reads first. They used to start arriving after the button was pressed, one behind
 * the other. Nothing runs before `/play` does: this only fills the browser's cache, at low priority.
 * The names come from the build (`vite/firstFiles.ts`); the dev server has none and nothing happens.
 */
import { publicDir } from '../data/publicUrl';
import { touchView } from '../touch/device';
import { MIN_WIDTH } from './UnsupportedViewport';

export interface FirstFiles { readonly landing: readonly string[]; readonly game: readonly string[] }

export function firstFiles(): FirstFiles | null {
  const el = document.getElementById('ewa-files');
  return el === null ? null : (JSON.parse(el.textContent ?? '') as FirstFiles);
}

/** What the world asks for before anything else (World3D.boot, the renderer). */
const gameData = (): readonly string[] => [
  `${publicDir('/basis/')}basis_transcoder.js`,
  `${publicDir('/basis/')}basis_transcoder.wasm`,
  `${publicDir('/creatures/')}creatures.manifest.json`,
  `${publicDir('/materials/')}materials.manifest.json`,
  `${publicDir('/people/')}people.json`,
];

let asked = false;

/** Once per page, when the form stands; not with a data saver, nor in a window the game does not run in. */
export function prefetchGame(): void {
  const saver = (navigator as { readonly connection?: { readonly saveData?: boolean } }).connection?.saveData === true;
  const scripts = (firstFiles()?.game ?? []).filter((f) => f.endsWith('.js'));
  if (asked || saver || scripts.length === 0 || !(touchView().touch || window.matchMedia(`(min-width: ${MIN_WIDTH}px)`).matches)) return;
  asked = true;
  const start = (): void => {
    for (const href of scripts) document.head.append(Object.assign(document.createElement('link'), { rel: 'modulepreload', href, fetchPriority: 'low' }));
    for (const url of gameData()) void fetch(url, { priority: 'low' } as RequestInit).then((r) => r.arrayBuffer()).catch(() => undefined);
  };
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });
}
