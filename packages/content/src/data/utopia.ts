/**
 * Ewa Utopia's living roster and level rules (`.design/ewa-utopia.md`, SPEC §3.22). Roaming creatures replace the grass
 * roll here: the server's wild director (`rooms/wildDirector.ts`) spawns them round the players from these slots,
 * region by region.
 *
 * - **Slots** are ordinary `EncounterSlot`s of the one table `enc_ewa_utopia`, each tagged with its region (and some
 *   with a weather they need, or a landmark they haunt). Finals roam here, which nowhere else allows (roster-coverage
 *   RC-6 does not apply to a `wild` zone); no legendary or mythical ever does.
 * - **Levels scale with badges** (the Wild Area rule): a slot's `levelMin..levelMax` are the band at eight badges; a
 *   spawn stores where in its band it rolled (0..1) and each player meets it at the level their badges give that tier
 *   (`utopiaLevel`). `overlevel` roamers (the region giants and their kind) keep a fixed level.
 * - **The catch cap**: an orb cannot hold a creature above the cap of the thrower's badges (`utopiaCatchCap`).
 */
import type { WeatherKind } from '@ewa/core';
import type { EncounterSlot, EncounterTable } from '../types';
import type { RegionTier } from '../regions';

/** How strong a spawn is, as a band: by the viewer's badges, or fixed (`overlevel`). */
export type UtopiaTier = RegionTier | 'overlevel';

/** The highest level an orb holds for a trainer with `badges` badges (and the Champion title, `champion`). */
export function utopiaCatchCap(badges: number, champion: boolean): number {
  if (champion) return 100;
  if (badges <= 4) return 35;
  return Math.min(55, 35 + (badges - 4) * 5);
}

/** A tier's level band for a trainer with `badges` badges (`champion`: the Champion's), before the spawn's own roll. */
export function utopiaBand(tier: UtopiaTier, badges: number, champion: boolean): readonly [number, number] {
  if (tier === 'overlevel') return [62, 70];
  const cap = champion ? 60 : Math.min(55, 35 + Math.max(0, badges - 4) * 5);
  if (tier === 'low') return [cap - 12, cap - 6];
  if (tier === 'mid') return [cap - 8, cap - 2];
  if (tier === 'high') return [cap - 4, cap];
  return [cap, cap + 5];   // top: the Starlit Grove
}

/** The level a spawn of `tier` that rolled `u` (0..1) in its band has for this trainer. Pure. */
export function utopiaLevel(tier: UtopiaTier, u: number, badges: number, champion: boolean): number {
  const [lo, hi] = utopiaBand(tier, badges, champion);
  return Math.max(1, Math.min(100, lo + Math.min(hi - lo, Math.floor(Math.max(0, u) * (hi - lo + 1)))));
}

/** Weight by kind of slot: RC-3's tiers (common 6..9, uncommon 5, rare 2..4). */
const W = { c: 7, u: 5, r: 3, f: 2 } as const;

interface Row { readonly s: string; readonly w: keyof typeof W; readonly t?: 'day' | 'night'; readonly m?: 'water'; readonly weather?: WeatherKind; readonly landmark?: string }

/** The rows of each region (species ids, weight kind, time, medium); levels come from the region's tier. */
const ROWS: Readonly<Record<string, readonly Row[]>> = {
  commons: [
    { s: 'bramblecub', w: 'c' }, { s: 'briarbear', w: 'u' }, { s: 'thornback', w: 'f' }, { s: 'smellduck', w: 'c' }, { s: 'bloomduck', w: 'r' },
    { s: 'fennorange', w: 'c' }, { s: 'berkest', w: 'u' }, { s: 'clementar', w: 'f', weather: 'sun' }, { s: 'mufflo', w: 'c' }, { s: 'wooltug', w: 'u' },
    { s: 'rambull', w: 'f' }, { s: 'puffinch', w: 'c', t: 'day' }, { s: 'gustling', w: 'u', t: 'day' }, { s: 'galeforth', w: 'f', t: 'day' },
    { s: 'sproutgrub', w: 'c' }, { s: 'leafcoon', w: 'u' }, { s: 'mantleaf', w: 'r' }, { s: 'resilian', w: 'c', t: 'day' }, { s: 'seedrift', w: 'c', t: 'day' },
    { s: 'blossomsail', w: 'r', t: 'day' }, { s: 'glimp', w: 'c' }, { s: 'glimmereen', w: 'r' }, { s: 'dreambud', w: 'c', t: 'night' },
    { s: 'joeyjab', w: 'u' }, { s: 'roobrawler', w: 'r' }, { s: 'bloomsprite', w: 'r', t: 'day' }, { s: 'budwing', w: 'u' },
    { s: 'vysion', w: 'f', t: 'day', landmark: 'synthezoid' },
  ],
  mirrorlake: [
    { s: 'glimfin', w: 'c', m: 'water' }, { s: 'voltide', w: 'u', m: 'water' }, { s: 'abysspark', w: 'f', m: 'water', weather: 'rain' },
    { s: 'tidespine', w: 'u', m: 'water' }, { s: 'tsunamite', w: 'f', m: 'water' }, { s: 'mossling', w: 'c' }, { s: 'verdatide', w: 'r' },
    { s: 'glowtent', w: 'c', m: 'water' }, { s: 'toxiveil', w: 'r', m: 'water' }, { s: 'ripshell', w: 'r' }, { s: 'brookrawl', w: 'u' },
    { s: 'gnashfin', w: 'u', m: 'water', t: 'night' }, { s: 'dreadmaw', w: 'f', m: 'water', t: 'night' }, { s: 'kygra', w: 'r', m: 'water' },
    { s: 'kykaiser', w: 'f', m: 'water', weather: 'rain' }, { s: 'tidalfang', w: 'u', m: 'water' }, { s: 'abyssrake', w: 'f', m: 'water' },
    { s: 'mudbub', w: 'c' }, { s: 'bogmaw', w: 'r' }, { s: 'wraithtide', w: 'r', m: 'water', t: 'night' },
    { s: 'periwick', w: 'u' }, { s: 'glowhelk', w: 'r' }, { s: 'beaconch', w: 'f', t: 'night' },
    { s: 'ultraze', w: 'f', t: 'night', landmark: 'drone_throne' },
  ],
  lanternwood: [
    { s: 'nettlewisp', w: 'c', t: 'night' }, { s: 'briarvaunt', w: 'r', t: 'night' }, { s: 'snapling', w: 'c' }, { s: 'venobulb', w: 'r' },
    { s: 'murkrat', w: 'c', t: 'night' }, { s: 'toxshade', w: 'r', t: 'night' }, { s: 'nerohat', w: 'u', t: 'night' }, { s: 'fedoraith', w: 'r', t: 'night' },
    { s: 'umbrit', w: 'u', t: 'night' }, { s: 'voidraith', w: 'f', t: 'night' }, { s: 'malice', w: 'r', t: 'night' }, { s: 'devourest', w: 'r', t: 'night' },
    { s: 'necrogeist', w: 'f', t: 'night' }, { s: 'wickling', w: 'c', t: 'night' }, { s: 'gustuff', w: 'c', t: 'day' }, { s: 'cirrileap', w: 'r', t: 'day' },
    { s: 'fibrostis', w: 'u' }, { s: 'chrysotox', w: 'f' }, { s: 'rimeidol', w: 'u', t: 'night' }, { s: 'murmink', w: 'u', t: 'night' },
    { s: 'velvetomb', w: 'r', t: 'night' }, { s: 'blotkit', w: 'u', t: 'night' }, { s: 'sumistoat', w: 'r', t: 'night' }, { s: 'calligrave', w: 'f', t: 'night' },
    { s: 'kindlegrub', w: 'c', t: 'day' }, { s: 'pyremoth', w: 'r', t: 'day' }, { s: 'hexroach', w: 'u' }, { s: 'blighthex', w: 'r' },
  ],
  mesa: [
    { s: 'dustcub', w: 'u' }, { s: 'lawlander', w: 'f', t: 'day', landmark: 'outlaw_camp' }, { s: 'badlander', w: 'f', t: 'night', landmark: 'outlaw_camp' },
    { s: 'scorpit', w: 'c' }, { s: 'dunevenom', w: 'r', weather: 'sand' }, { s: 'pebfist', w: 'c' }, { s: 'geoboxer', w: 'r' }, { s: 'yahit', w: 'r' },
    { s: 'yaschamp', w: 'r' }, { s: 'yasprime', w: 'f' }, { s: 'coalette', w: 'u' }, { s: 'caldermole', w: 'r' }, { s: 'burrowyrm', w: 'r' },
    { s: 'dunescale', w: 'r', weather: 'sand' }, { s: 'mesadrake', w: 'f', weather: 'sand' }, { s: 'gravelwisp', w: 'u', t: 'night' },
    { s: 'tombdune', w: 'f', t: 'night' }, { s: 'scraphog', w: 'u' }, { s: 'trenchtusk', w: 'r' }, { s: 'embrock', w: 'c' }, { s: 'magmolith', w: 'r' },
  ],
  prism: [
    { s: 'pebblit', w: 'c' }, { s: 'lithokrysm', w: 'r' }, { s: 'prismolith', w: 'f' }, { s: 'miscarmen', w: 'r' }, { s: 'mismagmen', w: 'f', t: 'night' },
    { s: 'zaptus', w: 'c' }, { s: 'nebucloak', w: 'u' }, { s: 'archonosis', w: 'f' }, { s: 'twinklit', w: 'u', t: 'night' }, { s: 'lumistar', w: 'r', t: 'night' },
    { s: 'stellaria', w: 'f', t: 'night' }, { s: 'meteorb', w: 'u' }, { s: 'craterhulk', w: 'f' }, { s: 'shardling', w: 'c' }, { s: 'gemknight', w: 'r' },
    { s: 'starwhim', w: 'r' }, { s: 'veilpup', w: 'r' }, { s: 'cryptorb', w: 'r', t: 'night' },
  ],
  ashen: [
    { s: 'cindercap', w: 'c' }, { s: 'pyrecap', w: 'u' }, { s: 'infernomorel', w: 'f', t: 'night' }, { s: 'moflame', w: 'r' }, { s: 'moblaze', w: 'f', weather: 'sun' },
    { s: 'flampling', w: 'c', t: 'day' }, { s: 'solpyre', w: 'f', t: 'day' }, { s: 'grubolt', w: 'c' }, { s: 'ironcarab', w: 'r' }, { s: 'alloylark', w: 'u', t: 'day' },
    { s: 'rivetalon', w: 'f', t: 'day' }, { s: 'flowbot', w: 'f' }, { s: 'ampmite', w: 'c' }, { s: 'luxtrik', w: 'r' },
    { s: 'acier', w: 'f', t: 'day', landmark: 'cleaver_hill' }, { s: 'hollowmane', w: 'f', t: 'night', landmark: 'cleaver_hill' },
    { s: 'castlemaw', w: 'f', t: 'night', landmark: 'skull_bunker' },
  ],
  caldera: [
    { s: 'embrock', w: 'c' }, { s: 'magmolith', w: 'r' }, { s: 'serpyre', w: 'u' }, { s: 'pyrothal', w: 'f', weather: 'sun' }, { s: 'moflame', w: 'u' },
    { s: 'moblaze', w: 'f' }, { s: 'darkone', w: 'u', t: 'night' }, { s: 'aonred', w: 'f', t: 'night' }, { s: 'darkyon', w: 'f', t: 'night' },
    { s: 'ignispectre', w: 'f', t: 'night' }, { s: 'wickling', w: 'c', t: 'night' }, { s: 'coalette', w: 'c' }, { s: 'caldermole', w: 'r' },
    { s: 'kindlegrub', w: 'c', t: 'day' }, { s: 'solpyre', w: 'r', t: 'day' },
  ],
  thunderhead: [
    { s: 'stormchick', w: 'c', t: 'day' }, { s: 'thundrix', w: 'f', weather: 'rain' }, { s: 'ampmite', w: 'c' }, { s: 'luxtrik', w: 'r' }, { s: 'dondon', w: 'u' },
    { s: 'thundrum', w: 'r' }, { s: 'raikoni', w: 'f', weather: 'rain' }, { s: 'raidori', w: 'f' }, { s: 'puffinch', w: 'c', t: 'day' }, { s: 'gustling', w: 'u', t: 'day' },
    { s: 'galeforth', w: 'r', t: 'day' }, { s: 'corvlet', w: 'u', t: 'night' }, { s: 'ravenmourne', w: 'f', t: 'night' }, { s: 'augurvane', w: 'f', t: 'day' },
    { s: 'scalewisp', w: 'u' }, { s: 'rexaloft', w: 'f' }, { s: 'shalewing', w: 'r' }, { s: 'petraptor', w: 'f' }, { s: 'glimfin', w: 'c', m: 'water' },
    { s: 'gampire', w: 'r', weather: 'rain' },
  ],
  glacier: [
    { s: 'shiveruff', w: 'c' }, { s: 'blizzhowl', w: 'r' }, { s: 'auroracle', w: 'f', t: 'night' }, { s: 'slushpup', w: 'c' }, { s: 'frofloe', w: 'r' },
    { s: 'glacifang', w: 'u' }, { s: 'blizzraak', w: 'f', weather: 'hail' }, { s: 'snowlet', w: 'u', t: 'day' }, { s: 'hoarfrowl', w: 'r', t: 'day' },
    { s: 'tuskling', w: 'c' }, { s: 'shagtusk', w: 'u' }, { s: 'rimetusk', w: 'f', weather: 'hail' }, { s: 'coldplate', w: 'c' }, { s: 'glaciarm', w: 'r' },
    { s: 'alloylark', w: 'u', t: 'day' }, { s: 'rivetalon', w: 'r', t: 'day' }, { s: 'umbrit', w: 'u', t: 'night' },
    { s: 'marmug', w: 'u' }, { s: 'marmettle', w: 'r' },
  ],
  skywell: [
    { s: 'scalewisp', w: 'c' }, { s: 'rexaloft', w: 'r' }, { s: 'budwing', w: 'c' }, { s: 'bloomdrake', w: 'u' }, { s: 'florasage', w: 'f' },
    { s: 'serpyre', w: 'u' }, { s: 'pyrothal', w: 'f' }, { s: 'shalewing', w: 'u' }, { s: 'petraptor', w: 'r' }, { s: 'twinklit', w: 'c', t: 'night' },
    { s: 'lumistar', w: 'u', t: 'night' }, { s: 'stellaria', w: 'r', t: 'night' }, { s: 'gustuff', w: 'c', t: 'day' }, { s: 'cirrileap', w: 'r', t: 'day' },
    { s: 'snowlet', w: 'u', t: 'day' }, { s: 'hoarfrowl', w: 'r' }, { s: 'veilpup', w: 'u' }, { s: 'nebucloak', w: 'r' },
  ],
  grove: [
    { s: 'archonosis', w: 'r' }, { s: 'necrogeist', w: 'r', t: 'night' }, { s: 'yasprime', w: 'r' }, { s: 'mesadrake', w: 'r' }, { s: 'kykaiser', w: 'f', m: 'water' },
    { s: 'rimetusk', w: 'r' }, { s: 'prismolith', w: 'r' }, { s: 'clementar', w: 'r', t: 'day' }, { s: 'florasage', w: 'r', t: 'day' }, { s: 'stellaria', w: 'r', t: 'night' },
    { s: 'craterhulk', w: 'r' }, { s: 'calligrave', w: 'r', t: 'night' }, { s: 'raikoni', w: 'r' }, { s: 'auroracle', w: 'r', t: 'night' },
    { s: 'hollowolf', w: 'f', landmark: 'blindfold_watcher' }, { s: 'thornback', w: 'r', t: 'day' }, { s: 'abysspark', w: 'r', m: 'water' },
  ],
};

/** A slot of Utopia's table with its region (and what else it needs). */
export interface UtopiaSlot extends EncounterSlot {
  readonly region: string;
  /** spawns only while its region has this weather */
  readonly weather?: WeatherKind;
  /** spawns only round this landmark (M7; `UTOPIA_LANDMARKS`) */
  readonly landmark?: string;
}

/** The eight-badge band of each region tier (the slots' nominal `levelMin..levelMax`, RC-2 reads them). */
const NOMINAL: Readonly<Record<RegionTier, readonly [number, number]>> = { low: [43, 49], mid: [47, 53], high: [51, 55], top: [55, 60] };

const REGION_TIER: Readonly<Record<string, RegionTier>> = {
  commons: 'low', mirrorlake: 'low', lanternwood: 'mid', mesa: 'mid', prism: 'mid', ashen: 'mid',
  caldera: 'high', thunderhead: 'high', glacier: 'high', skywell: 'high', grove: 'top',
};

function slotOf(region: string, r: Row): UtopiaSlot {
  const [lo, hi] = NOMINAL[REGION_TIER[region]!];
  const tier = r.w === 'c' ? 'common' : r.w === 'u' ? 'uncommon' : 'rare';
  return {
    species: r.s, weight: W[r.w], levelMin: lo, levelMax: hi, timeOfDay: r.t ?? 'any', tier,
    ...(r.m !== undefined ? { medium: r.m } : {}), region,
    ...(r.weather !== undefined ? { weather: r.weather } : {}), ...(r.landmark !== undefined ? { landmark: r.landmark } : {}),
  };
}

/** Every Utopia slot, region by region in map order. */
/** The regions in map order (a fixed list: never the key order of `ROWS`, which loaders may not keep). */
const REGION_ORDER: readonly string[] = ['commons', 'mirrorlake', 'lanternwood', 'mesa', 'prism', 'ashen', 'caldera', 'thunderhead', 'glacier', 'skywell', 'grove'];

export const UTOPIA_SLOTS: readonly UtopiaSlot[] = Object.freeze(
  REGION_ORDER.flatMap((region) => (ROWS[region] ?? []).map((r) => slotOf(region, r))),
);

/** Utopia's one table (`ZoneDef.encounterTable`): its slots carry their region. */
export const UTOPIA_TABLE: EncounterTable = { id: 'enc_ewa_utopia', zoneId: 'ewa_utopia', slots: UTOPIA_SLOTS };

/** The tier a region's spawns roll at. */
export function utopiaRegionTier(region: string): RegionTier {
  return REGION_TIER[region] ?? 'mid';
}

// ─── behaviour ───────────────────────────────────────────────────────────────

/** How a roaming creature takes a trainer it notices. */
export type Temperament = 'shy' | 'aggressive' | 'curious' | 'territorial' | 'docile';

/** Hand-picked temperaments where the type rule would read wrong (the line's look and its dex text decide). */
const TEMPERAMENT_HAND: Readonly<Record<string, Temperament>> = {
  mufflo: 'docile', wooltug: 'docile', rambull: 'territorial', smellduck: 'docile', bloomduck: 'docile', puffinch: 'shy',
  glimp: 'curious', glimmereen: 'curious', dreambud: 'curious', bloomsprite: 'shy', seedrift: 'shy', blossomsail: 'shy',
  joeyjab: 'aggressive', roobrawler: 'aggressive', yahit: 'aggressive', yaschamp: 'aggressive', yasprime: 'aggressive',
  pebfist: 'aggressive', geoboxer: 'aggressive', dustcub: 'curious', castlemaw: 'aggressive', hollowmane: 'aggressive',
  acier: 'territorial', vysion: 'curious', ultraze: 'aggressive', cryptorb: 'curious', veilpup: 'curious', hollowolf: 'curious',
  kygra: 'territorial', kykaiser: 'territorial', glowtent: 'docile', mossling: 'shy', twinklit: 'curious', lumistar: 'curious',
  gustuff: 'curious', cirrileap: 'curious', snowlet: 'shy', tuskling: 'docile', shagtusk: 'docile', rimetusk: 'territorial',
  blotkit: 'curious', sumistoat: 'curious', calligrave: 'territorial', dondon: 'curious', thundrum: 'aggressive', raikoni: 'aggressive',
  periwick: 'curious', glowhelk: 'curious', beaconch: 'docile', gampire: 'curious', marmug: 'shy', marmettle: 'docile',
};

/**
 * A species' temperament: the hand table, else by its types and size. Fighters, dragons and the dark hunt you down;
 * fairies, psychics and small ghosts come and look; little grass, bug and water things run; big stone and steel hold
 * their ground near home; the rest graze and only step away.
 */
export function temperamentOf(s: { readonly id: string; readonly types: readonly string[]; readonly heightM: number }): Temperament {
  const hand = TEMPERAMENT_HAND[s.id];
  if (hand !== undefined) return hand;
  const t = (x: string): boolean => s.types.includes(x);
  if (t('Fighting') || t('Dragon') || (t('Dark') && s.heightM >= 0.8) || (t('Fire') && s.heightM >= 1.2)) return 'aggressive';
  if ((t('Rock') || t('Steel') || t('Ground')) && s.heightM >= 1.3) return 'territorial';
  if (t('Fairy') || t('Psychic') || t('Cosmic') || t('Ghost')) return 'curious';
  if (s.heightM < 0.6 && (t('Grass') || t('Bug') || t('Water') || t('Normal') || t('Flying') || t('Electric'))) return 'shy';
  return 'docile';
}

/** Walk and run speed (m/s) of a roaming creature of height `heightM`: a trainer running (7 m/s) always outpaces it. */
export function roamSpeeds(heightM: number): { readonly walk: number; readonly run: number } {
  const h = Math.max(0.2, Math.min(4, heightM));
  return { walk: Math.min(2.6, 0.9 + h * 0.6), run: Math.min(6.2, 3 + h * 1.5) };
}

/** Whether a species sleeps by day (night creatures: Ghost, Dark, or a night-only slot) rather than by night. */
export function nocturnal(types: readonly string[], slotTime: 'day' | 'night' | 'any'): boolean {
  return slotTime === 'night' || types.includes('Ghost') || types.includes('Dark');
}

// ─── the thrown orb's awareness bonus (SPEC §30.3.10) ─────────────────────────

/** The catch bonus by what the creature knew when the orb left the hand. */
export const THROW_AWARENESS = Object.freeze({ asleep: 2, behind: 2.5, front: 1.5, alert: 0.5 } as const);
export type ThrowAwareness = keyof typeof THROW_AWARENESS;
/** Behind: the trainer stands more than this far (rad) off the way the creature faces. */
export const THROW_BEHIND_RAD = 1.9;
/** The roamer modes (protocol `WILD_MODES`) in which it is watching. */
const WATCHING: ReadonlySet<string> = new Set(['alert', 'chase', 'curious', 'flee', 'fight']);

/**
 * What a roamer knew when the orb left the hand: asleep, watching, or unaware from behind or in front. `heading` is
 * the creature's facing (atan2(dz, dx)); the server judges with it, the client's reticle shows the same.
 */
export function throwAwareness(r: { readonly mode: string; readonly heading: number; readonly x: number; readonly z: number }, px: number, pz: number): ThrowAwareness {
  if (r.mode === 'sleep') return 'asleep';
  if (WATCHING.has(r.mode)) return 'alert';
  const toPlayer = Math.atan2(pz - r.z, px - r.x);
  const d = Math.atan2(Math.sin(toPlayer - r.heading), Math.cos(toPlayer - r.heading));
  return Math.abs(d) > THROW_BEHIND_RAD ? 'behind' : 'front';
}

export function throwFactor(a: ThrowAwareness): number {
  return THROW_AWARENESS[a];
}

// ─── landmarks and star stones (easter eggs, M7) ─────────────────────────────

/**
 * A landmark: an original set piece (`tools/creature-models` `scad/npc/<model>.scad`, drawn by render's NPC set) that nods
 * to one of the game's homage Ewamon. Its secret slots spawn only within `r` metres; walking within `DISCOVER_M` of it
 * discovers it (`utopiaFoundFlag`). The real inspirations live in the scad headers and the brief, never in game text.
 */
export interface UtopiaLandmark {
  readonly id: string;
  readonly name: string;
  readonly x: number;
  readonly z: number;
  /** its secret slots' radius (m) */
  readonly r: number;
  readonly model: string;
  /** three's rotation.y (the model's front is +Z) */
  readonly yaw: number;
  /** how tall it stands (m): the GLB is 1 m tall */
  readonly heightM: number;
}

export const UTOPIA_LANDMARKS: readonly UtopiaLandmark[] = Object.freeze([
  { id: 'synthezoid', name: 'The Fallen Synthezoid', x: -95, z: 285, r: 34, model: 'ulm_synthezoid', yaw: 0.4, heightM: 6.5 },
  { id: 'drone_throne', name: 'The Drone Throne', x: 178, z: 20, r: 34, model: 'ulm_drone_throne', yaw: -1.4, heightM: 6 },
  { id: 'gravity_crater', name: 'The Gravity Crater', x: 150, z: 255, r: 30, model: 'ulm_gravity_pod', yaw: 3.0, heightM: 4.5 },
  { id: 'sunlion_wreck', name: 'The Sunlion Wreck', x: 46, z: 128, r: 26, model: 'ulm_sunlion_figurehead', yaw: 2.6, heightM: 4 },
  { id: 'nine_tail_seal', name: 'The Nine-Tail Seal', x: -255, z: -95, r: 28, model: 'ulm_nine_tail_seal', yaw: 0.8, heightM: 4.5 },
  { id: 'cleaver_hill', name: 'The Cleaver Hill', x: 300, z: 110, r: 34, model: 'ulm_cleaver_hill', yaw: -0.6, heightM: 8 },
  { id: 'ice_lotus', name: 'The Ice-Lotus Garden', x: -250, z: -200, r: 26, model: 'ulm_ice_lotus', yaw: 0.6, heightM: 5 },
  { id: 'five_leaf', name: 'The Five-Leaf Grimoire', x: -320, z: 20, r: 24, model: 'ulm_five_leaf_grimoire', yaw: 1.2, heightM: 1.7 },
  { id: 'split_lab', name: 'The Split Lab', x: 320, z: 250, r: 26, model: 'ulm_split_lab', yaw: -2.4, heightM: 3.6 },
  { id: 'blindfold_watcher', name: 'The Blindfolded Watcher', x: 40, z: -355, r: 24, model: 'ulm_blindfold_watcher', yaw: 3.1, heightM: 4.5 },
  { id: 'skull_bunker', name: 'The Skull Bunker', x: 320, z: -100, r: 28, model: 'ulm_skull_bunker', yaw: -1.9, heightM: 3 },
  { id: 'outlaw_camp', name: 'The Outlaw Camp', x: -240, z: 205, r: 30, model: 'ulm_outlaw_camp', yaw: 0.9, heightM: 1.4 },
  { id: 'three_pillars', name: 'The Three Pillars', x: 100, z: -160, r: 22, model: 'ulm_three_pillars', yaw: 3.1, heightM: 4.2 },
  { id: 'kapsalon_scooter', name: 'The Kapsalon Scooter', x: 40, z: 320, r: 18, model: 'ulm_kapsalon_scooter', yaw: 3.3, heightM: 1.8 },
]);

/** Seven amber star stones hidden across the reserve (one model, `ulm_star_stone`); walking up to one takes it. */
export interface UtopiaStarStone { readonly n: number; readonly x: number; readonly z: number }

export const UTOPIA_STAR_STONES: readonly UtopiaStarStone[] = Object.freeze([
  { n: 1, x: -175, z: 330 }, { n: 2, x: 12, z: 40 }, { n: 3, x: -330, z: -60 }, { n: 4, x: -200, z: 262 },
  { n: 5, x: 300, z: 330 }, { n: 6, x: 240, z: -262 }, { n: 7, x: 60, z: -300 },
]);

/** Walking within this of a landmark discovers it; within `STAR_TAKE_M` of a star stone takes it. */
export const DISCOVER_M = 12;
export const STAR_TAKE_M = 2.5;

export const utopiaFoundFlag = (id: string): string => `utopia:found:${id}`;
export const utopiaStarFlag = (n: number): string => `utopia:star:${n}`;
/** Every landmark found (the Cartographer achievement's reward): the Starlit Grove's rarest wake for this trainer. */
export const UTOPIA_CARTOGRAPHER_FLAG = 'utopia:cartographer';
/** All seven stars brought together (the Seven Stars achievement's reward): the wish was made. */
export const UTOPIA_WISH_FLAG = 'utopia:wishgranted';
