/** The spoken lines of every cutscene, as the recording needs them. Pure. */
import { SCENES, STORY, compilePart, openingEnd } from '@ewa/content';
import type { SceneDef, SceneMood } from '@ewa/content';
import type { Voices } from './voices.js';

export interface ScriptLine {
  /** content `voiceKey`: who says what */
  readonly id: string;
  /** a key of voices.json */
  readonly voice: string;
  /** the subtitle */
  readonly text: string;
  /** what the model reads: the same words, written so that a voice does not trip over them */
  readonly spoken: string;
  /** the first scene it is said in */
  readonly scene: string;
  readonly mood: SceneMood | null;
}

export const allScenes = (): readonly SceneDef[] => [...SCENES, ...(['bramblecub', 'glimfin', 'cindercap'] as const).map((p) => openingEnd(p))];

/** Every line once, in story order. A line with the player's name in it, or without a letter, is not recorded. */
export function collectScript(voices: Voices, scenes: readonly SceneDef[] = allScenes()): readonly ScriptLine[] {
  const slugOf = new Map(Object.entries(voices).map(([slug, v]) => [v.name, slug]));
  const out = new Map<string, ScriptLine>();
  const mute = new Set<string>();
  for (const scene of scenes) {
    const beat = STORY.find((b) => b.id === scene.beatId) ?? null;
    for (const part of scene.parts) {
      for (const l of compilePart(part, { beat }).lines) {
        if (l.text.includes('{you}') || !/\p{L}/u.test(l.text) || out.has(l.voice)) continue;
        const voice = slugOf.get(l.speaker);
        if (voice === undefined) { mute.add(l.speaker); continue; }
        out.set(l.voice, { id: l.voice, voice, text: l.text, spoken: spokenText(l.text), scene: scene.id, mood: l.mood });
      }
    }
  }
  if (mute.size > 0) throw new Error(`voice-pipeline: no voice in voices.json for ${[...mute].map((s) => `"${s}"`).join(', ')}`);
  return [...out.values()];
}

const ABBREVIATIONS: Readonly<Record<string, string>> = { TM: 'T M', HP: 'H P', PP: 'P P', NPC: 'N P C', Prof: 'Professor', Dr: 'Doctor', Mr: 'Mister', Mrs: 'Missus', Yr: 'Year' };
const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

/** 4100 -> "four thousand one hundred" (0 to 999 999, British "and"). */
export function numberWords(n: number): string {
  if (!Number.isInteger(n) || n < 0 || n > 999_999) throw new Error(`voice-pipeline: cannot say the number ${n}`);
  if (n < 20) return ONES[n]!;
  if (n < 100) return TENS[Math.floor(n / 10)]! + (n % 10 > 0 ? `-${ONES[n % 10]!}` : '');
  const [unit, word] = n < 1000 ? [100, 'hundred'] : [1000, 'thousand'];
  const rest = n % unit;
  return `${numberWords(Math.floor(n / unit))} ${word}${rest === 0 ? '' : `${rest < 100 ? ' and ' : ' '}${numberWords(rest)}`}`;
}

/** The text as it is read aloud. Only the notation changes, never a word; what it cannot write out is an error. */
export function spokenText(text: string): string {
  const s = text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/["\u201c\u201d]/g, '')
    .replace(/(^|\s)'(.+?)'(?=[\s.,;:?!]|$)/g, '$1$2')                       // 'assay' -> assay; days' notice keeps its apostrophe
    .replace(/\u00b7/g, ' ')
    .replace(/\s*[\u2013\u2014]\s*/g, ', ')
    .replace(/\.{3,}/g, '\u2026')
    .replace(/^\s*\u2026\s*/, '')
    .replace(/\u2026\s*(?=[.,;:?!])/g, '')
    .replace(/\u2026\s*(?=\p{Ll})/gu, ', ')                                    // it breaks off and goes on
    .replace(/\u2026\s*(?=\S)/g, '. ')                                         // it breaks off and starts again
    .replace(/\u2026\s*$/, '.')
    .replace(/(\d[\d,]*)(?:\.(\d+))?(\s*%)?(?![\p{L}\d])/gu, (_, whole: string, dec: string | undefined, pct: string | undefined) =>
      numberWords(Number(whole.replace(/,/g, ''))) + (dec !== undefined ? ` point ${[...dec].map((d) => ONES[Number(d)]!).join(' ')}` : '') + (pct !== undefined ? ' per cent' : '') + (whole.endsWith(',') ? ',' : ''))
    .replace(/\b(Prof|Dr|Mrs?|Yr)\b\.?/g, (_, a: string) => ABBREVIATIONS[a]!)
    .replace(/\b\p{Lu}{2,}\b/gu, (w) => ABBREVIATIONS[w] ?? w[0]! + w.slice(1).toLowerCase())   // ATTESTED is stress, not letters
    .replace(/\b(the|an?), \1\b/gi, (_, a: string) => `${a}. ${a[0]!.toUpperCase()}${a.slice(1).toLowerCase()}`)   // "the, the": two tries, not a stutter
    .replace(/\s+/g, ' ')
    .trim();
  const said = s[0]!.toUpperCase() + s.slice(1);
  if (!/^[\p{L}\p{M}' ,.;:?!-]+$/u.test(said)) throw new Error(`voice-pipeline: cannot write out for a voice: ${text}`);
  return /[.?!]$/.test(said) ? said : `${said}.`;
}
