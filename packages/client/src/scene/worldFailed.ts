/**
 * The world is not coming: the loading screen says so, with what to do about it (app/WorldBoot.tsx). What the browser says about it is for the console.
 * `files`: its scripts did not arrive. `start`: they did, and it could not begin.
 */
import { setWorldBoot } from '../app/bootProgress';

export const WORLD_FAILED = Object.freeze({
  files: 'We could not fetch the world. Check your connection, then try again.',
  start: 'We could not get the picture going. Try again. If it happens twice, restart your browser, or play in an up-to-date Chrome, Edge or Safari.',
});

export function worldFailed(what: keyof typeof WORLD_FAILED, e: unknown): void {
  console.error(what === 'files' ? 'world module failed to load' : 'world failed to start', e);
  setWorldBoot({ ready: false, error: WORLD_FAILED[what] });
}
