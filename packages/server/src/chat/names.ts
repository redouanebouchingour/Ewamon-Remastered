/**
 * Names a new player or guild may not take: ones that read as the people who run the game, and ones with a blocked word
 * in them. Checked when an account or a guild is made; whoever already has such a name keeps it.
 *
 * Two readings of a name are checked, `4dm1n` as `admin` (LEET_MAP) and `mod2` as `mod` (digits dropped), each split at
 * the separators and run together.
 */
import { ALL_WORDS, HARMLESS, LEET_MAP, WHOLE_WORDS } from './blocklist';

/** Reserved as a whole word of the name ("the_mod", "mod_42"), not inside another ("modest", "devon"). */
export const RESERVED_WORDS: ReadonlySet<string> = new Set([
  'mod', 'mods', 'adm', 'staff', 'support', 'system', 'server', 'dev', 'devs', 'developer', 'gm', 'owner', 'root', 'helpdesk', 'official',
]);
/** Reserved where a word of the name starts or ends with it ("adminredouane", "ewamonteam", "sysadmin"). */
export const RESERVED_ENDS: readonly string[] = ['admin', 'administrator', 'moderator', 'gamemaster', 'ewamon'];
/** Said together with a reserved word, still the same claim: "modteam", "gamemod", "supportteam". */
const AROUND = /^(the|real|game|team|ingame)+|(team|game|crew|bot)+$/g;

const letters = (s: string): string => s.replace(/[^a-z]+/g, '');
/** As a quick eye reads it: l and 1 as i, rn as m, vv as w. */
const glance = (s: string): string => s.replaceAll('l', 'i').replaceAll('rn', 'm').replaceAll('vv', 'w');

/** The name as words, read both ways. */
function readings(name: string): string[][] {
  const lower = name.toLowerCase();
  const leet = [...lower].map((c) => LEET_MAP[c] ?? c).join('');
  return [lower, leet].map((s) => s.split(/[^a-z0-9]+/).map(letters).filter((w) => w !== ''));
}

const reserved = (w: string, read: (s: string) => string): boolean =>
  [...RESERVED_WORDS].some((r) => read(w) === read(r)) || RESERVED_ENDS.some((r) => read(w).startsWith(read(r)) || read(w).endsWith(read(r)));

/** Why a new account or guild may not be called `name`; null when it may. */
export function nameRefusal(name: string): 'reservedName' | 'blockedWord' | null {
  for (const words of readings(name)) {
    const whole = words.join('');
    const all = [...words, whole];
    if (all.some((w) => [w, w.replace(AROUND, '')].some((x) => x !== '' && (reserved(x, (s) => s) || reserved(x, glance))))) return 'reservedName';
    if (ALL_WORDS.some((b) => (WHOLE_WORDS.has(b) ? all.includes(b) : whole.includes(b) && !HARMLESS.test(whole)))) return 'blockedWord';
  }
  return null;
}
