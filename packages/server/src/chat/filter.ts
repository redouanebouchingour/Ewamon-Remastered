/**
 * §30.6.5 chat filter. Two halves, both pure (NON-NEGOTIABLE 12):
 *
 * - `sanitizeChat`: what any text one player writes and another reads goes through first (chat, DMs, mottos, nicknames,
 *   camp and guild names, the guild message): no control characters, nothing invisible, nothing that turns the direction
 *   of the line round, at most two marks on a letter, single spaces.
 * - the word list (chat/blocklist.ts) over a plain reading of the text: accents gone, look-alikes of other alphabets
 *   read as ours, `1` as i and `4` as a, repeated letters as one. `censor` stars a match in the ORIGINAL text (overworld
 *   and dream chat); `containsBlocked` refuses it (400 `blockedWord`: everything that stays).
 *
 * A word is found with dots and dashes between its letters, and spelled out with spaces only when every piece is a single
 * letter ("s l u t"): "let's go, ok" is two words of a friendly sentence.
 *
 * No RegExp is ever built from user input: the only patterns are compiled from the constant lists.
 */
import { ALL_WORDS, ENDINGS, HARMLESS, LEET_MAP, LOOKALIKES, WHOLE_WORDS } from './blocklist';

/** Controls, every format character (zero width, direction, soft hyphen) and the letters that draw nothing. */
const UNSEEN = /[\p{Cc}\p{Cf}\u115F\u1160\u2800\u3164\uFFA0]|\u034F|\u17B4|\u17B5/u;
const SYMBOLS_OF_HATE = /[\u5350\u534D]/u;
const PICTURE = /[\p{Extended_Pictographic}\uFE0F]/u;
const MARKS = /(\p{M}{2})\p{M}+/gu;
const WS_RE = /\s+/g;

export const CHAT_MAX = 120;
export const DM_MAX = 300;

function stripUnseen(s: string): string {
  const all = [...s.replace(WS_RE, ' ')];
  return all
    .filter((ch, i) => {
      // the joiner between two pictures makes one of them (a family, a flag); anywhere else it only hides
      if (ch === '\u200D') return i > 0 && PICTURE.test(all[i - 1]!) && i + 1 < all.length && PICTURE.test(all[i + 1]!);
      return !UNSEEN.test(ch) && !SYMBOLS_OF_HATE.test(ch);
    })
    .join('');
}

/** Clean text of 1..max characters, or null when nothing (or too much) is left. */
export function sanitizeChat(s: string, max: number = CHAT_MAX): string | null {
  const out = stripUnseen(s.normalize('NFC')).replace(MARKS, '$1').replace(WS_RE, ' ').trim();
  if (out.length === 0 || out.length > max) return null;
  return out;
}

/** The normalised text plus, for every normalised code unit, the original [start, end) it came from. */
interface Normalized {
  readonly text: string;
  readonly start: readonly number[];
  readonly end: readonly number[];
}

function normalizeMapped(s: string, leet = true): Normalized {
  // pass 1: per original code point → accents off, lowercase, look-alikes, LEET_MAP
  const chars: string[] = [];
  const start: number[] = [];
  const end: number[] = [];
  let i = 0;
  for (const ch of s) {
    const from = i;
    i += ch.length;
    // "sh!t" and "stop!": an exclamation mark is a letter only when one follows it
    const plain = ch === '!' && !/^[\p{L}\p{N}]/u.test(s.slice(i, i + 2));
    for (const raw of ch.normalize('NFKD').toLowerCase()) {
      if (/\p{M}/u.test(raw)) {
        if (end.length > 0) end[end.length - 1] = i;
        continue;
      }
      for (const u of LOOKALIKES[raw] ?? raw) {
        chars.push((leet && !plain ? LEET_MAP[u] : undefined) ?? u);
        start.push(from);
        end.push(i);
      }
    }
  }
  // pass 2: 'ph' → 'f' (legacy order: after the per-character map)
  const outChars: string[] = [];
  const outStart: number[] = [];
  const outEnd: number[] = [];
  for (let k = 0; k < chars.length; k++) {
    if (chars[k] === 'p' && chars[k + 1] === 'h') {
      outChars.push('f');
      outStart.push(start[k]!);
      outEnd.push(end[k + 1]!);
      k++;
      continue;
    }
    outChars.push(chars[k]!);
    outStart.push(start[k]!);
    outEnd.push(end[k]!);
  }
  return { text: outChars.join(''), start: outStart, end: outEnd };
}

/** lowercase, accents and look-alikes as plain letters; LEET_MAP per character; then 'ph' → 'f'. */
export function normalizeLeet(s: string): string {
  return normalizeMapped(s).text;
}

/** The letters of a word, each once or more ("sluuut"), a double letter at least twice. */
const letters = (w: string): string[] => [...w].map((c) => `${c}+`);
/** Inside a word: dots, dashes, underscores, never a space or a digit. */
const TIGHT = '[^\\p{L}\\p{N}\\s]{0,3}';
const SPACED = '[^\\p{L}\\p{N}]+';
/** Per word: as written, and spelled out letter by letter. No pattern starts with something that matches anything: a line of one letter is read as fast as any other. */
const PATTERNS: readonly RegExp[] = ALL_WORDS.flatMap((w) => {
  const tight = letters(w).join(TIGHT);
  const word = WHOLE_WORDS.has(w) ? `(?<!\\p{L})${tight}(?:${ENDINGS[w] ?? 's'})?(?!\\p{L})` : tight;
  return [new RegExp(word, 'gu'), new RegExp(`(?<![\\p{L}\\p{N}])${letters(w).join(SPACED)}(?![\\p{L}\\p{N}])`, 'gu')];
});

const LETTER = /\p{L}/u;

/** Every match as [start, end) of the original text. */
function* matches(s: string): Generator<readonly [number, number]> {
  // read twice: with 3 as e, and with a digit as a digit ("word3")
  for (const n of /\p{N}/u.test(s) ? [normalizeMapped(s), normalizeMapped(s, false)] : [normalizeMapped(s)]) {
    for (const p of PATTERNS) {
      p.lastIndex = 0;
      for (let m = p.exec(n.text); m !== null; m = p.exec(n.text)) {
        // the whole word it stands in
        let a = m.index;
        let b = m.index + m[0].length;
        while (a > 0 && LETTER.test(n.text[a - 1]!)) a--;
        while (b < n.text.length && LETTER.test(n.text[b]!)) b++;
        p.lastIndex = b;
        if (!HARMLESS.test(n.text.slice(a, b))) yield [n.start[a]!, n.end[b - 1]!];
      }
    }
  }
}

/** A word of the list, however it is dressed up. */
export function containsBlocked(s: string): boolean {
  for (const _m of matches(s)) return true;
  return false;
}

/** Soft censor: each match (found on the plain reading) replaced in the ORIGINAL string with '*' × its length. */
export function censor(s: string): string {
  const masked = new Uint8Array(s.length);
  let any = false;
  for (const [a, b] of matches(s)) {
    masked.fill(1, a, b);
    any = true;
  }
  if (!any) return s;
  let out = '';
  for (let k = 0; k < s.length; k++) out += masked[k] === 1 ? '*' : s[k]!;
  return out;
}
