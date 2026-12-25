/**
 * §30.6.5 BLOCKED_WORDS — the legacy `backend/src/utils/chatFilter.js` list, verbatim, as data (lowercase).
 *
 * The spec says "20 entries"; the legacy file has 19 (transcribed from the legacy repository, not re-invented —
 * IMPLEMENTATION-NOTES part 2, Q1). Adding a word is a data change: `filter.ts` compiles one whole-word pattern
 * per entry at module load, and `filter.test.ts` asserts the leet / separator / boundary behaviour.
 */
export const BLOCKED_WORDS: readonly string[] = [
  'fuck',
  'shit',
  'cunt',
  'nigger',
  'nigga',
  'faggot',
  'fag',
  'asshole',
  'bitch',
  'bastard',
  'whore',
  'slut',
  'retard',
  'kike',
  'spic',
  'chink',
  'gook',
  'tranny',
  'dyke',
];

/**
 * What the legacy list does not know, since strangers read each other here: threats, the worst of the Dutch playground
 * (many of the first players are Dutch), and two names nobody needs over a creature. Kept short on purpose: a list that
 * stars half a sentence is a list people learn to walk around.
 */
export const MORE_WORDS: readonly string[] = ['kys', 'rape', 'rapist', 'pedo', 'pedofiel', 'nazi', 'hitler', 'kanker', 'tyfus', 'kut', 'hoer', 'neger', 'nikker', 'mongool', 'flikker', 'teringlijer'];

export const ALL_WORDS: readonly string[] = [...BLOCKED_WORDS, ...MORE_WORDS];

/**
 * Words that also sit inside harmless ones (spice, grape, torpedo, a flag): they count only on their own, with a plural
 * at most. Every other word counts wherever it stands in a word, except in `HARMLESS`.
 */
export const WHOLE_WORDS: ReadonlySet<string> = new Set([
  'fag', 'spic', 'dyke', 'chink', 'gook', 'kike', 'shit', 'retard', 'bastard', 'tranny',
  'kys', 'rape', 'pedo', 'nazi', 'kut', 'hoer', 'neger', 'nikker', 'mongool', 'flikker', 'tyfus',
]);
/** Endings a whole word may carry and still be that word. */
export const ENDINGS: Readonly<Record<string, string>> = { shit: 's|y|ty|ting|head|heads|hole|holes', retard: 's|ed', rape: 's|d', kut: 'jes?|wijf|wijven|zooi', hoer: 'en|tje|tjes', neger: 's', flikker: 's', mongool: 'tje|tjes', bastard: 's', spic: 's', fag: 's|gy', nazi: 's' };
/** A longer word that only happens to hold one of the others. */
export const HARMLESS = /^(scunthorpe|snigger(s|ed|ing)?|niggard(ly)?|slutsk\p{L}*|\p{L}*therapists?)$/u;

/** Letters of other alphabets that are drawn like ours, after accents are gone. */
export const LOOKALIKES: Readonly<Record<string, string>> = {
  а: 'a', е: 'e', о: 'o', р: 'p', с: 'c', у: 'y', х: 'x', і: 'i', ї: 'i', ј: 'j', ѕ: 's', к: 'k', т: 't', м: 'm', н: 'h', в: 'b', г: 'r', ԁ: 'd', ɡ: 'g', ԛ: 'q', ѡ: 'w', п: 'n', и: 'u',
  α: 'a', ε: 'e', ο: 'o', ρ: 'p', τ: 't', υ: 'u', ν: 'v', ι: 'i', κ: 'k', χ: 'x', η: 'n', ω: 'w', β: 'b', γ: 'y', μ: 'u', ß: 'ss', ı: 'i', ł: 'l', ø: 'o', æ: 'ae', œ: 'oe', đ: 'd',
};

/** Legacy normalizeLeet substitutions (per character), applied after lowercasing; then 'ph' → 'f'. */
export const LEET_MAP: Readonly<Record<string, string>> = { '3': 'e', '4': 'a', '0': 'o', '1': 'i', '@': 'a', $: 's', '!': 'i', '+': 't' };
