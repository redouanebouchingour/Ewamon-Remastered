/**
 * The egg by the fire (SPEC §3.25, content nightEgg.ts): the one small thing to come back for. Found after the day's first won fight, it hatches
 * after a night's rest whether the trainer plays or not. The game says so when it is found, when somebody stops (state/farewell.ts), and when it
 * is ready; it never counts down and never runs out.
 */
import { useDaycareStore } from './daycare';
import type { Moment } from './moments';
import { useMomentsStore } from './moments';
import { applyInventoryDelta, toInventoryDelta } from './session';
import { hatchStage } from '../app/hatch';
import { apiFetch } from '../net/api';
import type { DaycareView, EggView } from '@ewa/protocol';

export type RestingEgg = EggView & { readonly readyAt: string };

/** The trainer's egg by the fire, or null. */
export function restingEgg(view: DaycareView | null): RestingEgg | null {
  return (view?.eggs.find((e) => e.readyAt !== undefined) as RestingEgg | undefined) ?? null;
}

export const eggReady = (e: RestingEgg, now: number): boolean => Date.parse(e.readyAt) <= now;

/** "today at 18:40", "tomorrow at 07:40", on the player's own clock */
export function whenText(at: number, now: number): string {
  const d = new Date(at);
  const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const n = new Date(now);
  if (d.toDateString() === n.toDateString()) return `today at ${time}`;
  n.setDate(n.getDate() + 1);
  return d.toDateString() === n.toDateString() ? `tomorrow at ${time}` : `on ${d.toLocaleDateString([], { weekday: 'long' })} at ${time}`;
}

const base = { kind: 'first' as const, questId: null, to: null };

export function foundMoment(eggId: string, readyAt: number, now: number): Moment {
  return { ...base, id: `egg:found:${eggId}`, kicker: 'By your fire', title: 'You found an egg', line: `It wants a night's rest. It hatches ${whenText(readyAt, now)}, whether you play or not, and it waits for you.`, art: { kind: 'egg', ready: false } };
}

export function readyMoment(eggId: string): Moment {
  return { ...base, id: `egg:ready:${eggId}`, kicker: 'By your fire', title: 'Your egg is moving', line: 'It has rested long enough. Whatever is in there wants to meet you.', art: { kind: 'egg', ready: true }, hatch: eggId };
}

/** Hatches it: the reveal comes up, the newcomer is in the party or the box. The stage first: the button that asked stays busy until then. */
export async function hatchEgg(eggId: string): Promise<void> {
  await hatchStage();
  const r = await apiFetch('eggHatch', { params: { id: eggId } });
  const st = useDaycareStore.getState();
  st.set(r.daycare);
  applyInventoryDelta(toInventoryDelta({ party: r.party, box: r.box }));
  st.pushHatch({ eggId, creature: r.creature, placement: r.placement, parents: null, zoneId: r.zoneId });
}

/** Looks after the egg while the world is up: what the server says now, and the moment it is ready and has a stage to hatch on. Returns the stop. */
export function watchEgg(): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;
  const tell = (eggId: string): void => {
    // opened from the Party screen meanwhile: nothing left to tell
    if (!stopped && restingEgg(useDaycareStore.getState().view)?.id === eggId) useMomentsStore.getState().announce(readyMoment(eggId));
  };
  const look = (): void => {
    clearTimeout(timer);
    const egg = restingEgg(useDaycareStore.getState().view);
    if (egg === null) return;
    const left = Date.parse(egg.readyAt) - Date.now();
    if (left <= 0) void hatchStage().then(() => tell(egg.id));
    else timer = setTimeout(look, Math.min(left + 500, 3_600_000));
  };
  const off = useDaycareStore.subscribe(look);
  void useDaycareStore.getState().refresh();
  return () => {
    stopped = true;
    clearTimeout(timer);
    off();
  };
}
