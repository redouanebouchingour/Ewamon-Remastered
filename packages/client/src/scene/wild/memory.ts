/**
 * What the player keeps of the wild (client IMPLEMENTATION-NOTES "Wild lives"): the sights they saw go on the save (`seen:sight:<id>`, the
 * Dex's field notes), and the first time creatures run from their running they are told, once on this machine, what would have made them stay.
 */
import { SIGHTS, SIGHT_IDS, sightSeenFlag } from '@ewa/content';
import type { SightId } from '@ewa/content';
import { apiFetch } from '../../net/api';
import { onForget } from '../../state/account';
import { toast } from '../../state/notifications';
import { toProgressionDelta, useSessionStore } from '../../state/session';

/** The sights on the save. The same set while nothing changed. */
export function seenSights(): ReadonlySet<string> {
  const flags = useSessionStore.getState().progression?.flags ?? NONE;
  if (flags !== last) { last = flags; set = new Set(SIGHT_IDS.filter((id) => flags.includes(sightSeenFlag(id)))); }
  return set;
}
const NONE: readonly string[] = [];
let last: readonly string[] = NONE;
let set: ReadonlySet<string> = new Set();
const asked = new Set<SightId>();

/** Remembers it; true the first time. A failure only means it can be seen for the first time again. */
export function markSight(id: SightId): boolean {
  if (seenSights().has(id) || asked.has(id)) return false;
  asked.add(id);
  const def = SIGHTS.find((s) => s.id === id)!;
  toast('success', `You saw something few people see: ${def.name}. It is in your Dex, under Field notes.`, 9000);
  void apiFetch('sightSeen', { params: { id } }).then(
    (res) => useSessionStore.getState().applyProgressionDelta(toProgressionDelta({ flags: res.flags })),
    () => { asked.delete(id); },
  );
  return true;
}

const TOLD = 'ewa.wild.noise';
let runs = 0;
onForget(() => {
  asked.clear();
  runs = 0;
});
/** The second time they run from somebody who runs, that somebody hears why. */
export function tellNoise(creepKey: string): void {
  if (++runs < 2) return;
  try {
    if (localStorage.getItem(TOLD) !== null) return;
    localStorage.setItem(TOLD, '1');
  } catch { return; }   // no storage: rather never than every time
  toast('info', `Wild Ewamon hear you run. Walk and they let you near; creep with ${creepKey} and they hardly mind.`, 9000);
}
