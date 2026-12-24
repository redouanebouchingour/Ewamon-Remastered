/**
 * Names a new player or guild may not take: ones that read as the people who run the game, and ones with a blocked word
 * in them. Checked when an account or a guild is made; whoever already has such a name keeps it.
 *
 * Two readings of a name are checked, `4dm1n` as `admin` (LEET_MAP) and `mod2` as `mod` (digits dropped), each split at
 * the separators and run together.
 */
import { BLOCKED_WORDS, LEET_MAP } from './blocklist';

/** Reserved as a whole word of the name ("the_mod", "mod_42"), not inside another ("modest", "devon"). */
export const RESERVED_WORDS: ReadonlySet<string> = new Set([
  'mod', 'mods', 'adm', 'staff', 'support', 'system', 'server', 'dev', 'devs', 'developer', 'gm', 'owner', 'root', 'helpdesk', 'official',
]);
/** Reserved where a word of the name starts or ends with it ("adminredouane", "ewamonteam", "sysadmin"). */
export const RESERVED_ENDS: readonly string[] = ['admin', 'administrator', 'moderator', 'gamemaster', 'ewamon'];
/**
 * Blocked words that also sit inside harmless names ("spice", "dyke" the surname, "flag"): refused only as a whole word;
 * every other one is refused anywhere in the name.
 */
const WHOLE_WORD_ONLY: ReadonlySet<string> = new Set(['fag', 'spic', 'dyke', 'chink', 'gook', 'kike', 'shit', 'retard']);

const letters = (s: string): string => s.replace(/[^a-z]+/g, '');

/** The name as words, read both ways. */
function readings(name: string): string[][] {
  const lower = name.toLowerCase();
  const leet = [...lower].map((c) => LEET_MAP[c] ?? c).join('');
  return [lower, leet].map((s) => s.split(/[^a-z0-9]+/).map(letters).filter((w) => w !== ''));
}

/** Why a new account or guild may not be called `name`; null when it may. */
export function nameRefusal(name: string): 'reservedName' | 'blockedWord' | null {
  for (const words of readings(name)) {
    const whole = words.join('');
    const all = [...words, whole];
    if (all.some((w) => RESERVED_WORDS.has(w) || RESERVED_ENDS.some((r) => w.startsWith(r) || w.endsWith(r)))) return 'reservedName';
    if (BLOCKED_WORDS.some((b) => (WHOLE_WORD_ONLY.has(b) ? all.includes(b) : whole.includes(b)))) return 'blockedWord';
  }
  return null;
}
