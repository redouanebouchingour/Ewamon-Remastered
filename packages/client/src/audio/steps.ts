/**
 * What a foot sounds like where it lands: the ground under it, how fast it goes and how much stands on it. Pure. Render's footsteps
 * (`worldfx/footsteps.ts`) say when and where a foot comes down, on the frame its dust goes up.
 */
import type { Biome } from '@ewa/content';
import type { SoundLayer } from './layers';
import type { PlayOpts } from './playOpts';

/** Render's ground kinds (`worldfx/ground.ts`), and a wooden deck over water. */
export type StepGround = 'none' | 'dust' | 'canyon' | 'sand' | 'snow' | 'ash' | 'soil' | 'stone' | 'grass' | 'shallow' | 'mud' | 'deck';

export interface Step {
  readonly ground: StepGround;
  readonly biome: Biome;
  /** m/s */
  readonly speed: number;
  /** the trainer, another person, or an Ewamon on its own feet */
  readonly who: 'self' | 'person' | 'creature';
  /** how tall it is (m); people: 1.7 */
  readonly heightM: number;
  readonly sneaking: boolean;
  /** 0..1, a new one for every step */
  readonly u: number;
}

interface Under { readonly id: string; readonly gainDb: number; readonly rate?: number; readonly lowpassHz?: number; readonly highpassHz?: number; readonly formant?: PlayOpts['formant'] }

/**
 * One recording for the ground, at most one more for what lies on it. Every one of these recordings is mostly the same thud under 600 Hz; what
 * tells gravel from snow is above it, so the thud is held back and the grain, the crust or the heel brought out.
 */
const UNDER: Readonly<Record<StepGround, readonly Under[]>> = {
  none: [{ id: 'step_stone', gainDb: 2, highpassHz: 170, formant: { hz: 1900, q: 0.8, db: 8 } }],
  dust: [{ id: 'step_gravel', gainDb: 1, highpassHz: 280, formant: { hz: 3400, q: 0.7, db: 7 } }],
  canyon: [{ id: 'step_dirt', gainDb: 0, rate: 0.92, highpassHz: 120 }, { id: 'step_gravel', gainDb: -4, rate: 0.8, highpassHz: 1100 }],
  sand: [{ id: 'step_sand', gainDb: 1, highpassHz: 260, formant: { hz: 1300, q: 0.6, db: 7 } }, { id: 'step_salt', gainDb: -9, rate: 1.2, highpassHz: 1800 }],
  snow: [{ id: 'step_snow', gainDb: 0, highpassHz: 240, formant: { hz: 2800, q: 0.6, db: 10 } }],
  ash: [{ id: 'step_ash', gainDb: 1, rate: 0.9, lowpassHz: 900 }],
  soil: [{ id: 'step_dirt', gainDb: 0 }],
  stone: [{ id: 'step_stone', gainDb: 3, highpassHz: 190, formant: { hz: 2300, q: 0.9, db: 11 } }],
  grass: [{ id: 'step_grass', gainDb: 5, highpassHz: 420, formant: { hz: 3600, q: 0.6, db: 7 } }, { id: 'step_grass', gainDb: 10, rate: 1.4, highpassHz: 2200 }],
  shallow: [{ id: 'step_water', gainDb: 2 }],
  mud: [{ id: 'step_dirt', gainDb: 0, rate: 0.82, lowpassHz: 1300 }, { id: 'step_water', gainDb: -4, rate: 0.72, lowpassHz: 2400 }],
  deck: [{ id: 'step_wood', gainDb: 0, highpassHz: 80, formant: { hz: 430, q: 1.1, db: 13 } }],
};
/** Moss and turf: green country is soft underfoot. */
const TURF: ReadonlySet<Biome> = new Set<Biome>(['grove', 'vesper', 'capital', 'shrine']);

const SALT: readonly Under[] = [{ id: 'step_salt', gainDb: 0, highpassHz: 300 }, { id: 'step_sand', gainDb: -4 }];
const MOSS: readonly Under[] = [{ id: 'step_grass', gainDb: 2, rate: 0.86, highpassHz: 150, lowpassHz: 4200 }, { id: 'step_grass', gainDb: 0, rate: 1.15, highpassHz: 1600 }];
const METAL: readonly Under[] = [{ id: 'step_metal', gainDb: -7 }, { id: 'step_stone', gainDb: 0, highpassHz: 190 }];

function under(g: StepGround, b: Biome): readonly Under[] {
  if (g === 'sand' && b === 'salt') return SALT;
  if (g === 'soil' && TURF.has(b)) return MOSS;
  if ((g === 'stone' || g === 'none') && b === 'forge') return METAL;
  return UNDER[g];
}

/** The ids of a country's steps (asked for as its zone loads, so that the first step is heard). */
export function stepIds(b: Biome): readonly string[] {
  const out = new Set<string>();
  for (const g of Object.keys(UNDER) as StepGround[]) for (const x of under(g, b)) out.add(x.id);
  return [...out];
}

/** Some of the recordings begin on a hard edge, which the filters above would turn into a tick. */
const EDGE_S = { in: 0.003, out: 0.02 } as const;

/** The layers of one step. */
export function stepLayers(s: Step): SoundLayer[] {
  const creature = s.who === 'creature';
  // a small one patters, a big one treads: the pitch falls by a third of an octave per doubling of its height
  const size = creature ? Math.min(1.7, Math.max(0.55, (1.2 / Math.max(0.2, s.heightM)) ** 0.42)) : 1;
  const heavy = creature ? Math.min(3, Math.max(-9, 5 * Math.log2(Math.max(0.2, s.heightM) / 1.4))) : 0;
  const run = Math.min(1, Math.max(0, (s.speed - 1.6) / 2.8));
  const level = -2 + 4 * run + heavy + (s.who === 'person' ? -3 : 0) + (s.sneaking ? -11 : 0) + (s.u - 0.5) * 3;
  const pace = (0.95 + 0.09 * run + (s.u - 0.5) * 0.14) * size;
  const soft = s.sneaking ? 1700 : creature && s.heightM < 0.6 ? 4200 : null;
  return under(s.ground, s.biome).map((x) => {
    const lp = soft === null ? x.lowpassHz : Math.min(soft, x.lowpassHz ?? 20000);
    const opts: { -readonly [K in keyof PlayOpts]: PlayOpts[K] } = { rate: pace * (x.rate ?? 1), gainDb: level + x.gainDb, attackS: EDGE_S.in, releaseS: EDGE_S.out };
    if (lp !== undefined) opts.lowpassHz = lp;
    if (x.highpassHz !== undefined) opts.highpassHz = x.highpassHz;
    if (x.formant !== undefined) opts.formant = x.formant;
    return { id: x.id, opts };
  });
}
