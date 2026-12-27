/**
 * Phase C4 display lookups for trainer identity: rank tiers (core `RANK_TIERS`), the body choices (content `BODIES`)
 * and the titles (content `TITLES`) `POST /profile` accepts. Display only — the server validates every choice.
 */
import { BODIES, TITLES } from '@ewa/content';
import { RANK_TIERS } from '@ewa/core';
import { publicDir } from './publicUrl';

export { TITLES };

/** Titles whose saved word means nothing to a player: what is shown instead. The saved value stays, players may already wear it. */
const TITLE_TEXT: Readonly<Record<string, string>> = {
  Witness: 'Ewamon Catcher',
  'Hedge Reader': 'Hedge Explorer',
  Attestor: 'Dex Keeper',
  Holder: 'Friend of Ewamon',
  'Ledger Reader': 'Reader of the Book',
  'Holder of the Name': 'Keeper of the True Name',
};

/** A trainer's title as the game shows it. */
export const titleText = (title: string): string => TITLE_TEXT[title] ?? title;

export function tierLabel(key: string): string {
  return RANK_TIERS.find((t) => t.key === key)?.label ?? key;
}

export interface BodyChoice {
  readonly id: string;
  readonly label: string;
}

/** "Ranger (f)" — content gives masculine / feminine looks the same name, the id suffix tells them apart. */
export const BODY_CHOICES: readonly BodyChoice[] = BODIES.map((b) => ({
  id: b.id,
  label: b.id.endsWith('_f') ? `${b.name} (f)` : b.id.endsWith('_m') ? `${b.name} (m)` : b.name,
}));

export function bodyLabel(id: string): string {
  return BODY_CHOICES.find((b) => b.id === id)?.label ?? id;
}

/**
 * A body's portrait under `public/trainers/` (`scripts/trainer-portraits.mjs`: the real character model, knees up), or
 * null for an id content does not list.
 */
export function bodyPortrait(id: string): string | null {
  return BODY_CHOICES.some((b) => b.id === id) ? `${publicDir('/trainers/')}${id}.webp` : null;
}

export function memberSince(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'long' });
}
