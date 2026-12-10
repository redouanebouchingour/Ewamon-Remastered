/**
 * The Dreamrift's data (`.design/dreamrift.md` §3.5): the relics offered when a floor's Waking Stair opens, the caches
 * that stand off the beaten path, and the small text banks the floors draw from (echo lines, the lore tablet, the
 * names of the half-remembered trainers a dreamt place has no record of).
 *
 * Held relics are ordinary held `ItemDef`s with existing hooks (no core change; the fuzz draws held items from its own
 * fixed list), `price: null`, never in a bag: the run puts one on a chosen creature's copy for the run. Run relics and
 * caches are server effects; their numbers live here so the room and the client card read the same ones.
 */
import type { ItemDef } from '@ewa/core';

// ─── relics ──────────────────────────────────────────────────────────────────

export type DreamRelicKind = 'held' | 'run';

/** What a run relic does (the server applies it; held relics act through their `ItemDef` hooks in battle). */
export type DreamRunEffect =
  /** after each battle the holder wins, their creatures heal `fraction` of max hp */
  | { readonly kind: 'healAfterWin'; readonly fraction: number }
  /** the grass stirs `mul` as often for the holder */
  | { readonly kind: 'grassRate'; readonly mul: number }
  /** on each descent, every creature (a fallen one too) comes back to at least `fraction` of max hp (the descent alone: DREAMRIFT.descentFloor) */
  | { readonly kind: 'descentFloor'; readonly fraction: number }
  /** on each descent, every creature's pp is restored and its status cured */
  | { readonly kind: 'restoreOnDescent' }
  /** when a crewmate beats an echo, the holder's creatures heal `fraction` of max hp */
  | { readonly kind: 'healOnCrewEcho'; readonly fraction: number };

export interface DreamRelicDef {
  readonly id: string;
  readonly name: string;
  readonly kind: DreamRelicKind;
  /** one short line for the relic choice */
  readonly description: string;
  /** run relics only: what the server does */
  readonly effect: DreamRunEffect | null;
}

export const DREAM_LUCID_FANG = 'dream_lucid_fang';
export const DREAM_STILL_SHELL = 'dream_still_shell';
export const DREAM_QUICK_FEATHER = 'dream_quick_feather';
export const DREAM_WAKING_FRUIT = 'dream_waking_fruit';
export const DREAM_FEVER_BAND = 'dream_fever_band';
export const DREAM_OLD_GRUDGE = 'dream_old_grudge';

const held = (id: string, name: string, description: string, hooks: ItemDef['hooks']): ItemDef => ({
  id,
  name,
  description,
  slot: 'held',
  fieldVerb: null,
  hooks,
  price: null,
});

/** The six held relics as held items (registered in the content index, so `content.item(id)` resolves them). */
export const DREAM_HELD_RELICS: readonly ItemDef[] = [
  held(DREAM_LUCID_FANG, 'Lucid Fang', 'A fang that bites the way you meant it to. +20% Attack.', [{ kind: 'statMul', stat: 'atk', mul: 1.2 }]),
  held(DREAM_STILL_SHELL, 'Still Shell', 'A shell from a sea that never moved. +25% Defense.', [{ kind: 'statMul', stat: 'def', mul: 1.25 }]),
  held(DREAM_QUICK_FEATHER, 'Quickening Feather', 'It falls upward, slowly. +20% Speed.', [{ kind: 'statMul', stat: 'spd', mul: 1.2 }]),
  held(DREAM_WAKING_FRUIT, 'Waking Fruit', 'Below half HP the holder bites it and heals a third of its max HP.', [
    { kind: 'berry', belowFraction: 0.5, heal: { kind: 'fraction', value: 1 / 3 } },
  ]),
  held(DREAM_FEVER_BAND, 'Fever Band', 'Hot to the touch. +40% Attack, but the holder is locked to one move.', [
    { kind: 'statMul', stat: 'atk', mul: 1.4 },
    { kind: 'choiceLock' },
  ]),
  held(DREAM_OLD_GRUDGE, 'Old Grudge', 'When the holder lands a super-effective hit, its Attack rises sharply. Once.', [
    { kind: 'onSuperEffectiveHit', raise: { stat: 'atk', stages: 2 }, consume: true },
  ]),
];

const HELD_BY_ID: ReadonlyMap<string, ItemDef> = new Map(DREAM_HELD_RELICS.map((i) => [i.id, i]));

const heldRelic = (id: string): DreamRelicDef => {
  const i = HELD_BY_ID.get(id)!;
  return { id, name: i.name, kind: 'held', description: i.description, effect: null };
};

/** Every relic a floor can offer: the six held ones (see `DREAM_HELD_RELICS`) and five run relics. */
export const DREAM_RELICS: readonly DreamRelicDef[] = [
  heldRelic(DREAM_LUCID_FANG),
  heldRelic(DREAM_STILL_SHELL),
  heldRelic(DREAM_QUICK_FEATHER),
  heldRelic(DREAM_WAKING_FRUIT),
  heldRelic(DREAM_FEVER_BAND),
  heldRelic(DREAM_OLD_GRUDGE),
  { id: 'dream_spring', name: 'Dream Spring', kind: 'run', description: 'After each battle you win, your creatures heal 15% of their max HP.', effect: { kind: 'healAfterWin', fraction: 0.15 } },
  { id: 'dream_hush_lantern', name: 'Hush Lantern', kind: 'run', description: 'The grass stirs half as often for you.', effect: { kind: 'grassRate', mul: 0.5 } },
  { id: 'dream_second_wind', name: 'Second Wind', kind: 'run', description: 'On each descent, your creatures come back to full HP, not half.', effect: { kind: 'descentFloor', fraction: 1 } },
  { id: 'dream_deep_breath', name: 'Deep Breath', kind: 'run', description: "On each descent, every creature's PP is restored and its status cured.", effect: { kind: 'restoreOnDescent' } },
  { id: 'dream_kinship', name: 'Kinship', kind: 'run', description: 'When a crewmate beats an echo, your creatures heal 10% of their max HP.', effect: { kind: 'healOnCrewEcho', fraction: 0.1 } },
];

// ─── caches ──────────────────────────────────────────────────────────────────

/** What touching a cache does to every living crew member. */
export type DreamCacheEffect =
  | { readonly kind: 'heal'; readonly fraction: number }
  | { readonly kind: 'restore' }
  | { readonly kind: 'revive'; readonly count: number; readonly fraction: number };

export interface DreamCacheDef {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly effect: DreamCacheEffect;
}

/** A floor's two caches are two different ones of these (the floor's `ZoneDef.items`, `item` = the cache id). */
export const DREAM_CACHES: readonly DreamCacheDef[] = [
  { id: 'dream_cache_spring', name: 'Dream Spring', description: "Every living crew member's creatures heal 30% of their max HP.", effect: { kind: 'heal', fraction: 0.3 } },
  { id: 'dream_cache_ether', name: 'Still Water', description: "Every living crew member's creatures have their PP restored and their status cured.", effect: { kind: 'restore' } },
  { id: 'dream_cache_ember', name: 'Waking Ember', description: 'One fainted creature of each living crew member wakes at 25% HP.', effect: { kind: 'revive', count: 1, fraction: 0.25 } },
];

// ─── text banks ──────────────────────────────────────────────────────────────

/** What an echo says before a battle: short, quiet, slightly wrong (brief §1). An echo says two of them. */
export const DREAM_ECHO_LINES: readonly string[] = [
  'I stood here yesterday. Or I will.',
  "You're early. You're always early, here.",
  'This road was shorter when I walked it.',
  "I remember you. I don't remember how.",
  'Wake up? I thought you were the one asleep.',
  'Every time I battle here, the grass is a different colour.',
  "Don't look at the sky for long. It isn't finished.",
  'I lost to you once. Or I am about to.',
  "My creatures don't know they're dreaming. Don't tell them.",
  "I'm the part of me that stayed behind.",
  'Everything here is borrowed. Even this battle.',
  "Hush. It's still asleep.",
  'You walk like someone who is going to wake up.',
  'Is it morning, where you are?',
  'I had a name in this place. It was almost mine.',
  'The stair is open when it remembers you.',
];

/** The lore tablet near a floor's spawn ("What the sleeper dreams"): one line of each bank, `{place}` = the source. */
export const DREAM_LORE_FIRST: readonly string[] = [
  'It dreams of {place}, but the roads are in the wrong order.',
  'It held {place} once, for a long afternoon. It is holding it again.',
  '{place}, the way it is remembered by something that was never there.',
  'Somewhere above, {place} is awake. Down here it is not quite.',
  'It dreams {place} from the inside out.',
  'Half of {place} is here. The other half was never held.',
];
export const DREAM_LORE_SECOND: readonly string[] = [
  'The people are gone. Their battles stayed.',
  'Walk softly; nothing here is witnessed.',
  'Every path leads down, eventually.',
  'The grass remembers more than the stone does.',
  'What you bring back is that you were here.',
  'It does not know you are walking in it. Probably.',
];

/** The Deep's tablet: `{boss}` = the boss's name. */
export const DREAM_LORE_DEEP: readonly string[] = [
  'This is what it holds most tightly: {boss}.',
  'It dreams it badly. That is how you can tell it matters.',
];

/** Trainers the dreamt place has no record of (a source with fewer than three trainers fills from these). */
export const DREAM_STRANGERS: readonly { readonly name: string; readonly look: string }[] = [
  { name: 'a Lamplighter', look: 'old_classy_male' },
  { name: 'a Ferryman', look: 'pirate_male' },
  { name: 'a Sleepwalker', look: 'casual2_female' },
  { name: 'a Cartographer', look: 'suit_male' },
  { name: 'a Bell-Ringer', look: 'kimono_male' },
  { name: 'a Night Watch', look: 'soldier_male' },
  { name: 'a Pilgrim', look: 'casual3_male' },
  { name: 'a Gardener', look: 'casual_female' },
  { name: 'a Courier', look: 'cowboy_female' },
  { name: 'a Knight with no Banner', look: 'knight_male' },
];

/** The word a source gives the day's title ("The Dream of Ash and Salt"). */
export const DREAM_WORDS: Readonly<Record<string, string>> = {
  mire_route: 'Moss',
  ash_route: 'Ash',
  tide_route: 'Tides',
  galvan_route: 'Wire',
  deepcut_route: 'Stone',
  hollow_route: 'Lanterns',
  siege_route: 'Iron',
  ascent_route: 'Snow',
  saltmourn: 'Salt',
  skyrend: 'Wind',
  solenne: 'Bells',
  eclipse_shrine: 'Eclipses',
  umbral_observatory: 'Stars',
  celestial_spire: 'Light',
};

/** The title's opening ("<opening> <A> and <B>"). */
export const DREAM_TITLE_OPENINGS: readonly string[] = [
  'The Dream of',
  'The Long Dream of',
  'A Dream of',
  'The Quiet Dream of',
  'The Restless Dream of',
  'The Old Dream of',
  'A Small Dream of',
];
