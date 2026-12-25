/**
 * A voice for every creature, worked out from its row in SPECIES. The game ships two cries per type; this turns them
 * (and a few other recordings) into one voice per species by choosing, tuning, cutting and stacking them. Nothing here
 * plays anything: a `Cry` is a list of layers for `playLayers` (layers.ts), the same for a species every time.
 *
 *   throat    what kind of animal it is: from `CRY_OVERRIDES` (Smellduck is a duck), else from its types
 *   voice     the one recording the whole line of evolutions speaks with, and the melody it sings (the first of the line decides)
 *   size      `heightM` sets how high and how long: 0.2 m to 4 m is about two octaves; a giant gets a low layer under it
 *   temper    its stats set how fierce: hard starts, falling notes and a rough second voice against soft, rising, clean ones
 *   detail    seeds from the id shift the rhythm, the intervals and the mouth a little, so neighbours differ
 *
 * The moods are the same voice saying something else. `tools/audio-pipeline/cc0-tools/cries.py` renders all of them and
 * measures what this file claims; the levels in `CRY_TRIM_DB` come from there.
 */
import { SPECIES } from '@ewa/content';
import type { SpeciesDef, TypeName } from '@ewa/core';
import { CLIPS, CRY_OVERRIDES, MOTIFS, THROATS, TYPE_COLOUR } from './cryVoices';
import type { ClipName, CryClip, CryOverride, MotifName, Note, Throat, ThroatName } from './cryVoices';
import { CRY_TRIM_DB, VOICE_TRIM_DB } from './cryTrim';
import type { SoundLayer } from './layers';

/**
 * 'call' it sees you or comes out of its orb · 'glad' petted, or it won · 'hurt' it takes a hit · 'faint' it goes down ·
 * 'alarm' a herd's warning · 'small' it mumbles to itself
 */
export type CryMood = 'call' | 'glad' | 'hurt' | 'faint' | 'alarm' | 'small';
export const CRY_MOODS: readonly CryMood[] = ['call', 'glad', 'hurt', 'faint', 'alarm', 'small'];

export interface Cry {
  readonly layers: readonly SoundLayer[];
  /** when the last layer is over (s) */
  readonly lengthS: number;
}

export const CRY_LIMITS = {
  /** slower turns a recording to mush, faster to chipmunks */
  rate: [0.45, 2.2],
  layers: 6,
  atOnce: 3,
  lengthS: 1.6,
  legendLengthS: 2.4,
} as const;

/** The pitch of a body of 1 m, and how it falls with height: two octaves between 0.2 m and 4 m. */
const BASE_HZ = 550;
const PITCH_SLOPE = 2 / Math.log2(4 / 0.2);
const LEVEL = { smallest: -23, biggestAdds: 4 } as const;

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
const mix = (a: number, b: number, t: number): number => a + (b - a) * clamp(t, 0, 1);
const semis = (n: number): number => 2 ** (n / 12);
const round = (v: number, digits: number): number => Math.round(v * 10 ** digits) / 10 ** digits;
const sizeHz = (heightM: number): number => BASE_HZ * heightM ** -PITCH_SLOPE;
/** 0 at 0.2 m, 1 at 4 m */
const size01 = (heightM: number): number => clamp(Math.log(heightM / 0.2) / Math.log(20), 0, 1);
/** The pitch of a body with this throat; what makes a cricket shrill counts for less in a cricket of two metres. */
const throatHz = (heightM: number, throat: Throat): number => sizeHz(heightM) * throat.pitch ** (throat.pitch > 1 ? 1 - 0.5 * size01(heightM) : 1);

/** A number in 0..1 that belongs to a name: always the same one (FNV-1a with a last stir). */
function seeded(name: string, what: string): number {
  let h = 0x811c9dc5;
  for (const ch of `${name}/${what}`) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 2 ** 32;
}
const spread = (name: string, what: string, lo: number, hi: number): number => lo + (hi - lo) * seeded(name, what);

// ---- who it is ---------------------------------------------------------------------------------------------------

const BY_ID: ReadonlyMap<string, SpeciesDef> = new Map(SPECIES.map((s) => [s.id, s]));

function firstOfLine(sp: SpeciesDef): SpeciesDef {
  let at = sp;
  for (let i = 0; i < 8 && at.evolvesFrom !== null; i++) {
    const before = BY_ID.get(at.evolvesFrom);
    if (before === undefined) break;
    at = before;
  }
  return at;
}

/** The smallest and the tallest of a line: its recording has to serve both. */
function lineHeights(first: SpeciesDef, sp: SpeciesDef): readonly [number, number] {
  const seen = new Set([first.id]);
  const heights = [first.heightM, sp.heightM];
  // a child may stand before its parent in the list, so go round until nobody is added
  for (let grew = true; grew;) {
    grew = false;
    for (const s of SPECIES) {
      if (seen.has(s.id) || s.evolvesFrom === null || !seen.has(s.evolvesFrom)) continue;
      seen.add(s.id);
      heights.push(s.heightM);
      grew = true;
    }
  }
  return [Math.min(...heights), Math.max(...heights)];
}

/** Types that say more about the body than the others, strongest first; then the throat of a small and a big one. */
const TYPE_THROATS: readonly (readonly [TypeName, ThroatName, ThroatName])[] = [
  ['Dragon', 'dragon', 'dragon'], ['Bug', 'insect', 'insect'], ['Flying', 'bird', 'raptor'], ['Ghost', 'imp', 'spirit'],
  ['Steel', 'machine', 'knight'], ['Rock', 'stone', 'stone'], ['Fighting', 'fighter', 'fighter'], ['Cosmic', 'cosmic', 'cosmic'],
  ['Fairy', 'fairy', 'fairy'], ['Psychic', 'mystic', 'mystic'], ['Dark', 'imp', 'demon'], ['Poison', 'reptile', 'reptile'],
  ['Water', 'fish', 'shark'], ['Grass', 'plant', 'plant'], ['Fire', 'hound', 'beast'], ['Electric', 'weasel', 'beast'],
  ['Ground', 'boar', 'beast'], ['Ice', 'cute', 'beast'], ['Normal', 'cute', 'beast'],
];
function throatFromTypes(sp: SpeciesDef, tallest: number): ThroatName {
  const row = TYPE_THROATS.find(([type]) => sp.types.some((t) => t === type));
  if (row === undefined) return 'cute';
  return tallest < 1.2 ? row[1] : row[2];
}

/** The recording a line speaks with: one that neither its smallest nor its tallest has to bend out of shape. */
function voiceForLine(first: SpeciesDef, throat: Throat, heights: readonly [number, number]): ClipName {
  const strain = (v: ClipName): number => Math.max(...heights.map((h) => Math.abs(Math.log2(throatHz(h, throat) / CLIPS[v].pitch))));
  const easy = throat.voices.filter((v) => strain(v) <= 0.85);
  if (easy.length > 0) return easy[Math.floor(seeded(first.id, 'voice') * easy.length)]!;
  return [...throat.voices].sort((a, b) => strain(a) - strain(b))[0]!;
}

/** 0 cute .. 1 fierce, from what the row says about how it fights. */
function temper(sp: SpeciesDef, throat: Throat, extra: number): number {
  const mean = (sp.baseHp + sp.baseAtk + sp.baseDef + sp.baseSpd) / 4;
  const types = sp.types.reduce((sum, t) => sum + TYPE_COLOUR[t].fierce, 0);
  const role = sp.role.endsWith('Attacker') ? 0.05 : sp.role.endsWith('Defender') || sp.role === 'Healer' ? -0.05 : 0;
  return clamp(0.1 + 0.42 * clamp((sp.baseAtk - 45) / 95, 0, 1) + 0.22 * size01(sp.heightM) + 0.25 * (sp.baseAtk / mean - 1)
    + types + role + (sp.legendary ? 0.08 : 0) + throat.fierce + extra, 0, 1);
}

/** Everything the moods share. */
interface Voice {
  readonly sp: SpeciesDef;
  readonly clip: CryClip;
  /** playback rate of a note at height 0 */
  readonly rate: number;
  readonly motif: readonly Note[];
  /** seconds per beat of the melody */
  readonly beat: number;
  readonly pause: number;
  readonly interval: number;
  readonly size: number;
  readonly fierce: number;
  readonly formant: { readonly hz: number; readonly q: number; readonly db: number };
  /** second voices, the first type's first */
  readonly colours: readonly CryClip[];
  readonly under: CryClip | null;
  readonly lineHz: number;
  readonly longest: number;
  readonly swells: boolean;
  readonly trimDb: number;
}

export interface CryNature { readonly throat: ThroatName; readonly voice: ClipName; readonly motif: MotifName; readonly fierce: number; readonly first: string }

/** What was decided about a species, by name (the tests and the measurement read it). */
export function cryNature(sp: SpeciesDef): CryNature {
  const first = firstOfLine(sp);
  const heights = lineHeights(first, sp);
  const own: CryOverride = CRY_OVERRIDES[sp.id] ?? {};
  const line: CryOverride = CRY_OVERRIDES[first.id] ?? {};
  const lineThroat = line.throat ?? throatFromTypes(first, heights[1]);
  const throat = own.throat ?? lineThroat;
  const voice = own.voice ?? line.voice ?? voiceForLine(first, THROATS[lineThroat], heights);
  // one long breath needs a recording that lasts
  const breath = CLIPS[voice].off - CLIPS[voice].on;
  const motifs = THROATS[lineThroat].motifs.filter((m) => MOTIFS[m].length > 1 || breath > 0.45);
  const motif = own.motif ?? line.motif ?? motifs[Math.floor(seeded(first.id, 'motif') * motifs.length)]!;
  return { throat, voice, motif, first: first.id, fierce: temper(sp, THROATS[throat], own.fierce ?? line.fierce ?? 0) };
}

function voiceOf(sp: SpeciesDef): Voice {
  const nature = cryNature(sp);
  const { first, fierce } = nature;
  const throat: Throat = THROATS[nature.throat];
  const line = CRY_OVERRIDES[first] ?? {};
  // the line's own throat tunes the recording, or a moth would jump away from its caterpillar
  const firstSp = BY_ID.get(first) ?? sp;
  const lineThroat: Throat = THROATS[line.throat ?? throatFromTypes(firstSp, lineHeights(firstSp, sp)[1])];
  const clip = CLIPS[nature.voice];
  const h = sp.heightM;
  const lineHz = throatHz(h, lineThroat) * (CRY_OVERRIDES[sp.id]?.tune ?? 1);
  const rate = clamp(lineHz * semis(spread(first, 'pitch', -1, 1) + spread(sp.id, 'pitch', -0.4, 0.4)) / clip.pitch, 0.5, 1.95);
  const [hz, q, db] = throat.formant;
  const wanted = CRY_OVERRIDES[sp.id]?.colour ?? line.colour;
  const byType = sp.types.map((t) => (fierce >= 0.45 ? TYPE_COLOUR[t].grit : TYPE_COLOUR[t].tint));
  const only = CRY_OVERRIDES[sp.id]?.only ?? line.only;
  const colours = [...new Set(only ?? [...(wanted === undefined ? [] : [wanted]), ...byType])].filter((n) => n !== nature.voice).map((n): CryClip => CLIPS[n]);
  return {
    sp, clip, rate, lineHz, fierce, colours,
    motif: MOTIFS[nature.motif],
    beat: 0.25 * h ** 0.34 * lineThroat.length * (CRY_OVERRIDES[sp.id]?.length ?? 1) * spread(first, 'beat', 0.92, 1.1) * spread(sp.id, 'beat', 0.96, 1.04),
    pause: spread(first, 'pause', 0.8, 1.3) * spread(sp.id, 'pause', 0.93, 1.08),
    interval: spread(first, 'interval', 0.8, 1.2) * spread(sp.id, 'interval', 0.94, 1.06),
    size: size01(h),
    formant: { hz: clamp(hz * h ** -0.3 * semis(spread(sp.id, 'mouth', -4.5, 4.5)), 180, 7000), q: q * spread(sp.id, 'q', 0.85, 1.25), db: db + spread(sp.id, 'db', -1.5, 1.5) },
    under: throat.under === null ? null : CLIPS[sp.types.some((x) => x === 'Cosmic') ? 'deep' : throat.under],
    longest: sp.legendary ? CRY_LIMITS.legendLengthS : CRY_LIMITS.lengthS,
    swells: throat.swells === true,
    trimDb: CRY_TRIM_DB[sp.id] ?? VOICE_TRIM_DB[nature.voice] ?? 0,
  };
}

// ---- what it says ------------------------------------------------------------------------------------------------

/** What a mood makes of the voice. */
interface Saying {
  readonly notes: readonly Note[];
  /** semitones above the call */
  readonly up: number;
  /** beats per beat of the call */
  readonly slower: number;
  /** no longer than this (s) */
  readonly longest: number;
  readonly db: number;
  /** the second voices, and how much louder (dB) than in the call; null leaves them out */
  readonly colours: readonly CryClip[] | null;
  readonly colourDb: number;
  readonly under: boolean;
  /** no rough twin of the voice: the second voice says it all */
  readonly steady?: boolean;
  /** 0 as soft as it comes .. 1 straight into the loudest moment */
  readonly sharp: number;
  /** part of each note that fades */
  readonly fade: number;
  readonly lowpassHz: number;
}

function sayingOf(v: Voice, mood: CryMood): Saying {
  const big = v.sp.heightM >= 2;
  // big ones lose their hiss, the more so the gentler they are
  const open = Math.min(20000, 11000 / v.sp.heightM * (0.7 + 0.5 * v.fierce));
  const base: Saying = {
    notes: v.motif, up: 0, slower: 1, longest: v.longest, db: 0, colours: v.colours, colourDb: 0, under: true,
    sharp: clamp(1.5 * v.fierce - 0.25 - 0.2 * v.size, 0, 1), fade: 0.35, lowpassHz: open,
  };
  const hurtClip = Object.values(CLIPS).find((k) => k.id === `hurt_${v.sp.types[0].toLowerCase()}`);
  switch (mood) {
    case 'call': return base;
    case 'glad': return { ...base, notes: [[0, 0.7, 0, 2], [0.15, 1.1, 5, 2]], up: 2, slower: 0.85, longest: 0.8, db: -1, colourDb: -4, under: false, steady: true, sharp: 0.4 };
    case 'hurt': return { ...base, notes: [[0, 1.2, 0, -7]], up: 3.5, slower: 0.9, longest: 0.5, colours: hurtClip === undefined ? v.colours : [hurtClip, ...v.colours], colourDb: 5, under: false, steady: true, sharp: 1, fade: 0.3 };
    case 'faint': return { ...base, notes: [[0, 0.6, v.motif[0]![2], -1], [0.1, 3.4, -1, -9]], slower: 1.15, colourDb: -4, sharp: 0.3, fade: 0.7, lowpassHz: Math.min(open, 5000) };
    case 'alarm': return { ...base, notes: big ? [[0, 1.3, 0, -2]] : [[0, 0.6, 0, -1], [0.25, 0.6, 0, -1]], up: 2, slower: 0.85, longest: 0.7, db: 0, under: false, sharp: 1, fade: 0.25 };
    case 'small': return { ...base, notes: [[0, 0.9, -1, v.motif[0]![3] * 0.5]], longest: 0.5, db: -11, colours: null, under: false, sharp: 0, fade: 0.5, lowpassHz: Math.min(open, Math.max(3000, 2 * v.rate * v.clip.pitch)) };
  }
}

/** One recording cut to fit: from where, how long it lasts at that speed, and its loudness there. */
interface Cut { readonly rate: number; readonly bendTo: number; readonly fromS: number; readonly lengthS: number; readonly lufs: number }
function cut(k: CryClip, rate: number, bend: number, sharp: number, wantS: number): Cut {
  const [lo, hi] = CRY_LIMITS.rate;
  // a long fall needs room under it: a giant that is already near the bottom starts it a little higher
  const room = bend < -6 ? lo * semis(-bend / 2) : lo + 0.02;
  const r = clamp(rate, room, hi - 0.05);
  const bendTo = clamp(r * semis(bend), lo + 0.005, hi - 0.005) / r;
  // straight to the peak, but never past two fifths of the voice: some of these rise to their end
  const straight = k.on + clamp(k.peak - 0.03 - k.on, 0, 0.4 * (k.off - k.on)) * sharp;
  // and a short note of a recording that swells slowly starts late enough to get to its loudest moment at all
  const inTime = Math.min(k.peak - 0.5 * wantS * r, k.on + 0.6 * (k.off - k.on));
  const fromS = Math.max(straight, inTime);
  const lengthS = Math.min(wantS, (k.off - fromS) / (r * (1 + bendTo) / 2));
  return { rate: r, bendTo, fromS, lengthS, lufs: k.lufs + Math.min(0, 6 * Math.log10(Math.max(0.07, lengthS) / 0.2)) };
}

function say(v: Voice, mood: CryMood): Cry {
  const s = sayingOf(v, mood);
  let beat = v.beat * s.slower;
  let layers: SoundLayer[] = [];
  let end = 0;
  // a melody that comes out too long is sung faster, again until it fits: a note that ended with its recording does not shrink at first
  for (let tries = 0; tries < 16; tries++) {
    ({ layers, end } = lay(v, s, beat));
    if (end <= s.longest) break;
    beat *= (s.longest / end) * 0.985;
  }
  return { layers, lengthS: end };
}

function lay(v: Voice, s: Saying, beat: number): { layers: SoundLayer[]; end: number } {
  const { sp, size, fierce } = v;
  const level = LEVEL.smallest + LEVEL.biggestAdds * size + s.db + v.trimDb;
  const lowpassHz = s.lowpassHz < 19000 ? Math.round(s.lowpassHz) : undefined;
  // nothing under a tiny voice but handling noise
  const highpassHz = sp.heightM < 0.7 ? Math.round(clamp(140 / sp.heightM, 150, 600)) : undefined;
  const attack = 0.003 + (1 - fierce) ** 2 * (0.05 + 0.08 * size) + 0.025 * size;

  // the melody
  const notes = s.notes.map(([pause, length, height, bend], i) => {
    // steady notes stay steady (a horn, a machine); the others fall with temper and rise without it
    const slide = bend === 0 ? 0 : bend + 1.2 - 3.2 * fierce;
    const k = cut(v.clip, v.rate * semis(s.up + height * v.interval), slide, i === 0 || v.swells ? s.sharp : Math.max(s.sharp, 0.7), length * beat);
    return { k, pause: pause * beat * v.pause };
  });
  const accent = notes.reduce((best, n, i) => (n.k.lengthS > notes[best]!.k.lengthS + 0.005 ? i : best), 0);
  let at = 0;
  const starts = notes.map((n) => {
    const start = at + n.pause;
    at = start + n.k.lengthS;
    return start;
  });
  const end = at;

  // what goes with it: a second voice over the long note, another over the first, and the ground under a giant
  interface Extra { readonly clip: CryClip; readonly k: Cut; readonly at: number; readonly db: number; readonly attack: number; readonly fade: number }
  const extras: Extra[] = [];
  const rough = clamp((fierce - 0.4) / 0.5, 0, 1);
  const colourDb = (fierce >= 0.45 ? mix(-9, -4, rough) : v.swells ? -7 : -11) + s.colourDb;
  const colour = (clip: CryClip, note: number, db: number): void => {
    const start = starts[note]!;
    const room = notes[note]!.k.lengthS;
    // between the voice and the body; a horn is far below its body, and what bubbles behind it is the body
    const hz = v.swells ? sizeHz(sp.heightM) : Math.sqrt(v.lineHz * sizeHz(sp.heightM));
    const rate = clamp(hz / clip.pitch, 0.55, 1.9) * semis(spread(sp.id, `colour${note}`, -2.5, 2.5) + s.up);
    extras.push({ clip, k: cut(clip, rate, fierce >= 0.45 ? -3 : -1, 0.8, room), at: start, db, attack: 0.006, fade: 0.5 });
  };
  const under = s.under && (sp.heightM >= 1.5 || sp.legendary) ? v.under : null;
  const giant = under !== null;
  if (s.colours !== null && s.colours.length > 0) {
    const [first, second] = s.colours;
    if (rough > 0.3 && !s.steady) {
      // two of the same voice some 60 Hz apart beat against each other: that is what a growl is
      const k = notes[accent]!.k;
      const apart = clamp(1 + spread(sp.id, 'apart', 50, 75) / (0.75 * k.rate * v.clip.pitch), 1.06, 1.3);
      const twin = cut(v.clip, k.rate * apart, Math.log2(k.bendTo) * 12, 1, k.lengthS);
      extras.push({ clip: v.clip, k: twin, at: starts[accent]!, db: mix(-6, 0, rough), attack: 0.004, fade: 0.35 });
      if (accent > 0 && notes.length + (giant ? 3 : 2) <= CRY_LIMITS.layers) colour(first!, 0, colourDb);
      else if (accent === 0 && !giant) colour(first!, 0, colourDb);
    } else {
      colour(first!, accent, colourDb);
      if (second !== undefined && accent > 0 && notes.length + (giant ? 3 : 2) <= CRY_LIMITS.layers) colour(second, 0, colourDb - 1.5);
    }
  }
  if (under !== null) {
    const rate = clamp(sizeHz(sp.heightM) * 0.55 / under.pitch, 0.5, 1.2);
    const k = cut(under, rate, -2, 0, end);
    const start = k.lengthS > 0.7 * end ? 0 : Math.min(starts[accent]!, end - k.lengthS);
    extras.push({ clip: under, k, at: start, db: mix(-14, -5, (sp.heightM - 1.5) / 2.2), attack: 0.03 + 0.1 * size, fade: 0.5 });
  }
  const together = 10 * Math.log10(1 + extras.reduce((sum, e) => sum + 10 ** (e.db / 10), 0));

  const layers: SoundLayer[] = [];
  const put = (clip: CryClip, k: Cut, db: number, delayS: number, attackS: number, releaseS: number, throat: boolean): void => {
    layers.push({
      id: clip.id,
      opts: {
        clip: clip.clip,
        rate: round(k.rate, 4),
        ...(Math.abs(k.bendTo - 1) < 0.002 ? {} : { bendTo: round(k.bendTo, 4) }),
        gainDb: round(level + db - together - k.lufs, 2),
        ...(delayS > 0 ? { delayS: round(delayS, 4) } : {}),
        fromS: round(k.fromS, 4),
        lengthS: round(k.lengthS, 4),
        attackS: round(attackS, 4),
        releaseS: round(releaseS, 4),
        ...(lowpassHz === undefined ? {} : { lowpassHz }),
        ...(highpassHz === undefined ? {} : { highpassHz }),
        ...(throat ? { formant: { hz: Math.round(v.formant.hz), q: round(v.formant.q, 2), db: round(v.formant.db, 1) } } : {}),
      },
    });
  };
  notes.forEach(({ k }, i) => put(v.clip, k, i === accent ? 0 : -1.5, starts[i]!, i === 0 || v.swells ? attack : Math.min(attack, 0.02), clamp(k.lengthS * s.fade, 0.012, 0.9), true));
  for (const e of extras) put(e.clip, e.k, e.db, e.at, e.attack, e.k.lengthS * e.fade, false);
  return { layers, end };
}

const said = new Map<string, Cry>();

/** How a species sounds in a mood; the same object every time. */
export function voiceLayers(sp: SpeciesDef, mood: CryMood): Cry {
  const key = `${sp.id}/${mood}`;
  let cry = said.get(key);
  if (cry === undefined) {
    cry = say(voiceOf(sp), mood);
    said.set(key, cry);
  }
  return cry;
}

/** The cry of a species: what it calls when it sees you. */
export const cryOf = (sp: SpeciesDef): Cry => voiceLayers(sp, 'call');
