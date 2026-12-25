/**
 * Moments worth a picture (`.design/companions.md` "The picture"): the first of the player's Ewamon to change, the first shiny, the first evening with
 * the whole team at a fire. Each is offered once for good, in one line that leaves by itself (`world/PictureLine.tsx`); never asked again, never in the way.
 * What happened is read off the party itself, so it does not matter which screen, battle or door it came through.
 */
import { create } from 'zustand';
import { onForget } from './account';
import { createJSONStorage, persist } from 'zustand/middleware';
import { isFallen } from '@ewa/content';
import type { CreatureInstance } from '@ewa/core';
import { speciesName } from '../data/content';
import type { PhotoWish } from '../photo/state';
import { safeStorage } from './moments';

export const PICTURE_MOMENTS = ['evolved', 'shiny', 'team'] as const;
export type PictureMoment = (typeof PICTURE_MOMENTS)[number];

export interface PictureOffer { readonly moment: PictureMoment; readonly line: string; readonly wish: PhotoWish }

/** A team worth the name at a fire. */
export const TEAM_FROM = 3;
/** Everybody lies down first (ms). */
export const SETTLE_AT_FIRE_MS = 11_000;
/** An offer nobody could be shown is let go after this long (ms). */
export const KEEP_MS = 3 * 60_000;

interface PicturesState {
  /** account id -> what was offered to them */
  readonly told: Readonly<Record<string, readonly PictureMoment[]>>;
  readonly offer: (PictureOffer & { readonly until: number }) | null;
  /** The line is on the screen: this moment is never offered again. */
  shown(account: string, moment: PictureMoment): void;
  drop(): void;
}

export const usePictures = create<PicturesState>()(
  persist(
    (set, get) => ({
      told: {},
      offer: null,
      shown: (account, moment) => {
        const was = get().told[account] ?? [];
        if (!was.includes(moment)) set({ told: { ...get().told, [account]: [...was, moment] } });
      },
      drop: () => set({ offer: null }),
    }),
    // 0 = as it was before it had a number: the same shape
    { name: 'ewa-pictures', version: 1, migrate: (s) => s as Pick<PicturesState, 'told'>, storage: createJSONStorage(() => safeStorage), partialize: (s) => ({ told: s.told }) },
  ),
);

const nameOf = (c: Pick<CreatureInstance, 'nickname' | 'speciesId'>): string => c.nickname ?? speciesName(c.speciesId);
const COUNT = ['', 'one', 'two', 'three', 'four', 'five', 'six'];
const article = (name: string): string => (/^[aeiou]/i.test(name) ? 'an' : 'a');

export function offerFor(moment: PictureMoment, party: readonly CreatureInstance[], c: CreatureInstance | undefined): PictureOffer | null {
  if (moment === 'team') {
    const n = party.filter((x) => x.hp > 0 && !isFallen(x)).length;
    return n < TEAM_FROM ? null : { moment, line: `All ${COUNT[n] ?? n} of them are round the fire.`, wish: { about: 'The whole team, by the fire', who: 'team', moment, creatureId: null } };
  }
  if (c === undefined) return null;
  const who = party[0]?.id === c.id ? 'lead' : 'team';
  return moment === 'evolved'
    ? { moment, line: `${nameOf(c)} is still looking at its own feet.`, wish: { about: `The day it became ${article(speciesName(c.speciesId))} ${speciesName(c.speciesId)}`, who, moment, creatureId: c.id } }
    : { moment, line: `Nobody will believe the colour of ${nameOf(c)}.`, wish: { about: 'A shiny', who, moment, creatureId: c.id } };
}

let seen: { account: string; party: ReadonlyMap<string, string> } | null = null;

/** The party as it is now: whoever changed since the last look, or came in with a coat of its own colour. The first look only notes who is there. */
export function watchParty(account: string | null, party: readonly CreatureInstance[], now: number): void {
  if (account === null) { seen = null; return; }
  const was = seen?.account === account ? seen.party : null;
  seen = { account, party: new Map(party.map((c) => [c.id, c.speciesId])) };
  if (was === null) return;
  const evolved = party.find((c) => was.has(c.id) && was.get(c.id) !== c.speciesId);
  const shiny = party.find((c) => !was.has(c.id) && c.isShiny === true);
  if (evolved !== undefined) propose(account, 'evolved', party, evolved, now);
  else if (shiny !== undefined) propose(account, 'shiny', party, shiny, now);
}

/** One offer at a time; the first one stays. */
export function propose(account: string, moment: PictureMoment, party: readonly CreatureInstance[], c: CreatureInstance | undefined, now: number): void {
  const st = usePictures.getState();
  if ((st.told[account] ?? []).includes(moment) || (st.offer !== null && st.offer.until > now)) return;
  const o = offerFor(moment, party, c);
  if (o !== null) usePictures.setState({ offer: { ...o, until: now + KEEP_MS } });
}

/** Tests, signing out. */
export const forgetParty = (): void => { seen = null; };

// `told` is kept by account
onForget(() => {
  forgetParty();
  usePictures.setState({ offer: null });
});
