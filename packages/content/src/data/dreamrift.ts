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
  held(DREAM_LUCID_FANG, 'Lucid Fang', '+20% Attack for the holder. A fang that never misses in a dream.', [{ kind: 'statMul', stat: 'atk', mul: 1.2 }]),
  held(DREAM_STILL_SHELL, 'Still Shell', "+25% Defense for the holder. A shell from the sea in somebody's dream.", [{ kind: 'statMul', stat: 'def', mul: 1.25 }]),
  held(DREAM_QUICK_FEATHER, 'Quickening Feather', '+20% Speed for the holder. When you drop this feather, it falls up instead of down.', [{ kind: 'statMul', stat: 'spd', mul: 1.2 }]),
  held(DREAM_WAKING_FRUIT, 'Waking Fruit', 'When the holder has less than half its HP left, it eats this fruit and heals a third of its max HP.', [
    { kind: 'berry', belowFraction: 0.5, heal: { kind: 'fraction', value: 1 / 3 } },
  ]),
  held(DREAM_FEVER_BAND, 'Fever Band', '+40% Attack, but the holder can only use the first move it picks. It feels hot.', [
    { kind: 'statMul', stat: 'atk', mul: 1.4 },
    { kind: 'choiceLock' },
  ]),
  held(DREAM_OLD_GRUDGE, 'Old Grudge', 'The first time the holder lands a super-effective hit, its Attack goes up two stages. It works once.', [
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
  { id: 'dream_spring', name: 'Dream Spring', kind: 'run', description: 'After each battle you win, your Ewamon heal 15% of their max HP.', effect: { kind: 'healAfterWin', fraction: 0.15 } },
  { id: 'dream_hush_lantern', name: 'Hush Lantern', kind: 'run', description: 'Wild Ewamon in the grass find you only half as often.', effect: { kind: 'grassRate', mul: 0.5 } },
  { id: 'dream_second_wind', name: 'Second Wind', kind: 'run', description: 'Each time you go down a floor, your Ewamon get all their HP back, instead of half.', effect: { kind: 'descentFloor', fraction: 1 } },
  { id: 'dream_deep_breath', name: 'Deep Breath', kind: 'run', description: 'Each time you go down a floor, your Ewamon get all their PP back and are cured of everything.', effect: { kind: 'restoreOnDescent' } },
  { id: 'dream_kinship', name: 'Kinship', kind: 'run', description: 'When a crewmate beats an echo, your Ewamon heal 10% of their max HP.', effect: { kind: 'healOnCrewEcho', fraction: 0.1 } },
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
  { id: 'dream_cache_spring', name: 'Dream Spring', description: 'Heals the Ewamon of everybody who is still in the dream by 30% of their max HP.', effect: { kind: 'heal', fraction: 0.3 } },
  { id: 'dream_cache_ether', name: 'Still Water', description: 'Restores all PP and cures the Ewamon of everybody who is still in the dream.', effect: { kind: 'restore' } },
  { id: 'dream_cache_ember', name: 'Waking Ember', description: 'Wakes one fainted Ewamon for everybody who is still in the dream, with 25% of its HP.', effect: { kind: 'revive', count: 1, fraction: 0.25 } },
];

// ─── text banks ──────────────────────────────────────────────────────────────

/** What an echo says before a battle: short, quiet, slightly wrong (brief §1). An echo says two of them. */
export const DREAM_ECHO_LINES: readonly string[] = [
  "I'm only a dream of a trainer. But I still love a good battle!",
  "Hello! You're really awake, aren't you? Everybody else down here is only a dream.",
  'This road was much shorter a minute ago. Things change all the time in a dream.',
  'I think I know you. Did we battle once, up there in the real world?',
  'Beat all three of us on this floor, and the stair down will open.',
  "Look, the grass has a different colour again! That's normal in a dream.",
  "Don't worry about your Ewamon. They'll be fine again as soon as you wake up.",
  "There's a giant at the bottom of this dream. Save some strength for it!",
  "My Ewamon aren't real, but they don't know that. Please don't tell them!",
  "The real me is somewhere up there, and has no idea that I'm here. Isn't that funny?",
  'If all your Ewamon faint, you wake up and the dream is over. So be careful!',
  'Shh, not so loud! If the dreamer wakes up, all of this will be gone.',
  "You're the first real person I've seen today. Shall we battle?",
  'Is it day or night in the real world? I can never tell down here.',
  "I can't remember what I had for breakfast. I don't think dreams have breakfast.",
  'There are two places off the road that help your team. Look for them before you go down!',
];

/** The lore tablet near a floor's spawn ("About this dream"): one line of each bank, `{place}` = the source. */
export const DREAM_LORE_FIRST: readonly string[] = [
  'This looks like {place}, but the roads are in the wrong order. That is because it is only a dream.',
  'Every day there is a new dream. This part of it is about {place}.',
  'Somebody who has never been to {place} is dreaming about it. That is why so much of it is wrong.',
  'High above you lies {place}, wide awake. Down here it is only a dream.',
  'You are walking through a dream about {place}. If something looks strange, do not worry.',
  'This is only half of {place}. The dreamer has forgotten the rest.',
];
export const DREAM_LORE_SECOND: readonly string[] = [
  'The trainers here are echoes: dreams of real trainers. Beat all three, and the stair down opens.',
  'You cannot catch the wild Ewamon here, because they are only a dream. But you can run away from them.',
  'When the stair opens, you may choose one relic. It helps you until the end of this dream.',
  'Your Ewamon stay hurt after a battle here. Do not fight more than you have to.',
  'There are two places on this floor that help your team. They are off the road, so look around.',
  'If all your Ewamon faint, you wake up. The dream is over for you then, but nothing bad happens to them.',
];

/** The Deep's tablet: `{boss}` = the boss's name. */
export const DREAM_LORE_DEEP: readonly string[] = [
  'This is the deepest part of the dream. A giant {boss} is waiting for you here.',
  'When it has less than half its HP left, it transforms and becomes much stronger. Be ready for that!',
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
