/**
 * Who wears which version of a look (2026-12-23). Every kind of townsperson is sculpted once and coloured several times (another skin, other hair,
 * other clothes: `tools/creature-models/sculpt/trainers/_versions.mjs`), so two foragers in one town are two people. A person's
 * version follows from their name alone, so they look the same in the world, in their hall and across from you in battle.
 *
 * The plain look (no version) belongs to the player bodies and to the story's own faces (`FACES`).
 */

/** How many coloured versions each look has beside the plain one (`<look>:v1` …; checked against `public/people/people.json`). */
export const LOOK_VERSIONS: Readonly<Record<string, number>> = Object.freeze({
  casual_male: 3,
  casual_female: 3,
  casual2_male: 2,
  casual2_female: 2,
  casual3_male: 3,
  suit_male: 4,
  doctor_female_young: 3,
  soldier_male: 2,
  cowboy_male: 3,
  cowboy_female: 2,
  viking_male: 3,
  blue_soldier_male: 2,
  kimono_male: 3,
  ninja_male: 2,
  knight_male: 1,
  knight_golden_male: 1,
  old_classy_female: 4,
  old_classy_male: 3,
  pirate_male: 1,
  emberwright: 1,
  starcounter: 1,
});

/** The people whose face the story fixes: their version, 0 = the plain look. Everybody else's follows from their name. */
export const FACES: Readonly<Record<string, number>> = Object.freeze({
  // the leaders, the Wardens and the champion
  'Mira Thornwell': 1, 'Karn Emberlitt': 0, 'Captain Maren': 0, 'Zia Volt': 0, 'Petra Stonewright': 0, 'Nyx Hollow': 1, 'Marshal Rell': 0, Sylvane: 0,
  'Warden Veil': 0, 'Warden Aurelia': 0, 'Warden Kirei': 0, 'Champion Zeon': 0,
  // the story's cast
  Sable: 0, 'Prof. Wynn': 0, 'Comptroller Odile Varn': 1, 'Bursar Elias Quill': 0, 'Assessor Tamsin Reeve': 1, 'Assessor Bram Hollis': 0, 'Flame Guardian Ignatia': 0,
  // would be the double of the researcher beside him
  'Dr. Vey': 2,
});

/** FNV-1a with a finaliser that also spreads names differing in their last letter only. */
function hashName(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/**
 * The render look id of the NPC, trainer or rival called `name` wearing `look`: `<look>:v<n>`, or `look` itself for a story face, a
 * look without versions, or a look that already names a palette. Never for player bodies: a player wears what they picked.
 */
export function personLook(look: string, name: string): string {
  const n = LOOK_VERSIONS[look];
  if (n === undefined) return look;
  const v = FACES[name] ?? 1 + (hashName(`${look}/${name}`) % n);
  return v === 0 ? look : `${look}:v${v}`;
}
