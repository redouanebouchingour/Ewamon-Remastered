/**
 * What the Daycare's guests have learned by now (content `daycareLesson`, SPEC §3.18): the same rule the server charges by, on this clock.
 * The screen, the line "near here" in Mirevale, the welcome-back card and one quiet word on coming back into the game read it.
 */
import { DAYCARE_LESSONS, daycareLesson, isFallen } from '@ewa/content';
import type { DaycareLesson } from '@ewa/content';
import type { CreatureInstance } from '@ewa/core';
import type { DaycareView } from '@ewa/protocol';
import { displayName } from '../data/content';
import type { Moment } from './moments';
import { safeStorage, useMomentsStore } from './moments';
import { useDaycareStore } from './daycare';
import { useReturnStore } from './returnVisit';

export interface Guest {
  readonly creature: CreatureInstance;
  readonly leftAt: number;
  readonly lesson: DaycareLesson;
}

export function guestsOf(view: DaycareView | null, now: number): readonly Guest[] {
  if (view === null) return [];
  return view.pair.flatMap((creature) => {
    const g = view.guests.find((x) => x.id === creature.id);
    const leftAt = g === undefined ? NaN : Date.parse(g.leftAt);
    return g === undefined ? [] : [{ creature, leftAt, lesson: daycareLesson(leftAt, now, creature.level, g.best) }];
  });
}

/** Guests who have learned something and will learn nothing more this stay. */
export const doneGuests = (view: DaycareView | null, now: number): readonly Guest[] => guestsOf(view, now).filter((g) => g.lesson.done !== null && g.lesson.learned > 0);

export const eggWaits = (view: DaycareView | null, now: number): boolean => view !== null && view.eggAt !== null && Date.parse(view.eggAt) <= now && view.eggs.length < view.eggMax;

/** How high the keeper would take this one from now, beside these others; its own level when it is too close to the best to learn here. */
export function learnsUpTo(c: CreatureInstance, others: readonly CreatureInstance[]): number {
  const best = Math.max(0, ...others.filter((o) => o.id !== c.id && !isFallen(o)).map((o) => o.level));
  return c.level + daycareLesson(0, DAYCARE_LESSONS.everyMs * DAYCARE_LESSONS.levels, c.level, best).learned;
}

/** "Rex has learned all it can there", "An egg is waiting"; null when nothing waits with the keeper. */
export function daycareNews(view: DaycareView | null, now: number): string | null {
  const done = doneGuests(view, now);
  const egg = eggWaits(view, now);
  if (done.length === 0) return egg ? 'Nan Hob has an egg for you' : null;
  const who = done.length === 1 ? `${displayName(done[0]!.creature)} has` : 'Both your guests have';
  return `${who} learned enough with Nan Hob${egg ? ', and there is an egg' : ''}`;
}

const TOLD = 'ewa.daycare';

/** On coming back into the game: one word about what waits with the keeper, once for each guest and each egg; the welcome-back card says it instead when it is up. */
export function greetFromDaycare(view: DaycareView, now: number): void {
  const done = doneGuests(view, now);
  const egg = eggWaits(view, now);
  const news = daycareNews(view, now);
  if (news === null) return;
  const key = [...done.map((g) => `${g.creature.id}:${g.leftAt}`), ...(egg ? [`egg:${view.eggAt}`] : [])].join('|');
  if (safeStorage.getItem(TOLD) === key) return;
  void safeStorage.setItem(TOLD, key);
  if (useReturnStore.getState().away !== null) return;
  const up = done.map((g) => `${displayName(g.creature)} is up ${g.lesson.learned} level${g.lesson.learned === 1 ? '' : 's'}`);
  const moment: Moment = {
    id: `daycare:${key}`, kind: 'unlock', kicker: 'From Mirevale', title: done.length > 0 ? 'School is out' : 'Nan Hob found an egg',
    line: done.length > 0 ? `${up.join(', ')}.${egg ? ' And she has found an egg.' : ''} Nan Hob has ${done.length === 1 ? 'it' : 'them'} ready for you at the Daycare.` : 'It is warm, and it is yours. It waits at the Daycare until you carry it.',
    art: done.length > 0 ? { kind: 'creature', speciesId: done[0]!.creature.speciesId, shiny: done[0]!.creature.isShiny === true } : { kind: 'egg', ready: false },
    questId: null, to: '/play/daycare',
  };
  useMomentsStore.getState().announce(moment);
}

/** Looks once, at the first answer of this visit. Returns the stop. */
export function watchDaycare(): () => void {
  let seen = false;
  const look = (): void => {
    const { view } = useDaycareStore.getState();
    if (seen || view === null) return;
    seen = true;
    greetFromDaycare(view, Date.now());
  };
  const off = useDaycareStore.subscribe(look);
  look();
  return off;
}

/** "in about 12 min" */
export function lessonEta(at: number, now: number): string {
  const min = Math.ceil((at - now) / 60_000);
  return min <= 1 ? 'in under a minute' : `in about ${min} min`;
}

const levels = (n: number): string => `${n} level${n === 1 ? '' : 's'}`;

/** What a guest has learned, and when the next level comes or why none does. */
export function lessonLine(g: Guest, now: number): string {
  const { learned, nextAt, done } = g.lesson;
  if (nextAt !== null) return learned === 0 ? `Learns its first level ${lessonEta(nextAt, now)}.` : `${levels(learned)} learned. The next one ${lessonEta(nextAt, now)}.`;
  if (learned === 0) return done === 'top' ? `Past Lv ${DAYCARE_LESSONS.top} Nan Hob has nothing left to teach.` : 'Too close to your best to learn here.';
  if (done === 'stay') return `${levels(learned)} learned. That is all for one stay.`;
  return `${levels(learned)} learned. ${done === 'top' ? `Lv ${DAYCARE_LESSONS.top} is as far as she teaches.` : `She stops ${DAYCARE_LESSONS.under} under your best.`}`;
}
