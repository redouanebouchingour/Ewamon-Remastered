/**
 * What the page holds of one account besides the session itself (IMPLEMENTATION-NOTES "Logging out"). A store that holds something of the player's
 * says so here, in its own module; `net/sessionEnd.ts` `forgetAccount` runs the lot. So nothing is loaded only to be emptied, and a store that was
 * never loaded has nothing to forget. `test/forget-account.test.ts` fails for a store that is neither here nor on its short list of those that may stay.
 */
interface Emptied<T> {
  getInitialState(): T;
  setState(s: Partial<T>): void;
}

const forgets = new Set<() => void>();

/** For what a store keeps beside its state (a cache, a call under way), and for stores that keep a part. */
export function onForget(f: () => void): void {
  forgets.add(f);
}

/** Everything in `store` is the account's: it goes back to how it began. */
export function ofAccount<T>(store: Emptied<T>): void {
  onForget(() => store.setState(store.getInitialState() as Partial<T>));
}

export function runForgets(): void {
  for (const f of forgets) f();
}
