/**
 * Signature move cinematics: a battle form's signature move (`BattleFormDef.signatureMove`) and every legendary's and
 * mythical's signature move play a DOM overlay over the arena — a letterboxed dim, a cut-in band with the creature's
 * portrait and the move's name, then the move's own SVG/CSS effect (sigfx/*) — while the 3D stage plays the move as
 * usual. A signature move is its owner's alone: no other species learns it (asserted by signatures.test.tsx).
 *
 * Clock (one per cinematic, from the `cinematic` timeline frame): the cut-in band takes `leadMs`; the move's windup
 * (`windupMs`, the charge) and travel (`travelMs`, the release) follow and the impact lands at
 * `leadMs + windupMs + travelMs`, exactly when the timeline's damage frame does (the timeline spends a signature move's
 * lead, windup and travel uncompressed). The overlay fades out by `totalMs`.
 *
 * A battler's first use of its signature move in a battle is its `film`: the cut-in, then a sequence with camera shots of its
 * own on the clock every film shares (`FILM_MS`; render stage/films/). Every later use is the move itself, `short`: the band is
 * skipped and the clock starts `leadMs − SHORT_LEAD_MS` in, so the dim still has `SHORT_LEAD_MS` to come in. Where a film cannot
 * play (a giant raid's field, a camera that keeps still, reduced motion, not compiled yet) the first use is `full`: the cut-in and the
 * move itself.
 *
 * Every entry needs a portrait at `public/signature/<portrait>.webp`
 * (`pnpm --filter @ewa/sprite-pipeline portraits <sprite ids…>`).
 */
import type { MoveAnimDef } from './moveAnims';

/** The bespoke effect layer each cinematic draws (sigfx/index.ts). */
export type SignatureFx =
  | 'crescent' | 'volley' | 'chains' | 'halo' | 'grace' | 'sunbreaker' | 'foxfire' | 'kamehameha' | 'miracle' | 'devour' | 'getsuga' | 'rift' | 'soulchain'
  | 'lotus' | 'convergence' | 'descent' | 'thermal' | 'bigbang';

export interface SignatureCinematic {
  readonly fx: SignatureFx;
  /** the species that owns the move (the only one that learns it, or the battle form's species) */
  readonly species: string;
  /** the creature manifest entry shown in the cut-in band: the species, or `<species>_<form>` for a battle form */
  readonly portrait: string;
  /** the eye glint in the portrait, % of its square (the portrait is the source sprite's full canvas) */
  readonly glint: readonly [number, number];
  /** the move's name on two lines in the band */
  readonly lines: readonly [string, string];
  /** small caps line over the name */
  readonly kicker: string;
  /** the band and frame colours: edge / name shadow, the band's depth, the glint / kicker / speed lines */
  readonly palette: { readonly accent: string; readonly deep: string; readonly hot: string };
  /** the cut-in band, before the move's windup (full cinematics only) */
  readonly leadMs: number;
  /** the charge: the move's windup */
  readonly windupMs: number;
  /** the release: the move's travel; the impact lands at leadMs + windupMs + travelMs */
  readonly travelMs: number;
  /** the overlay's full length (the dim is gone by then) */
  readonly totalMs: number;
  /** sfx played as the cut-in starts (ids from the audio manifest) */
  readonly sfx: readonly string[];
  /**
   * the move's own sound design (`sig_*`, audio manifest), played from the charge (the `aim` frame) in place of the type's
   * move sfx: its impact transient sits at windupMs + travelMs, on the damage frame (tools/audio-pipeline/cc0-tools/mix.py)
   */
  readonly aimSfx: string;
  /** the film's own sound, played from its charge (its impact at FILM_MS.windup + travel); without one `aimSfx` is laid on the impact */
  readonly filmSfx?: string;
  /** the 3D side of the move under the overlay (MOVE_ANIMS takes windup / travel from above, camera `wide`) */
  readonly anim: Pick<MoveAnimDef, 'recoverMs' | 'attackerPose'> & { readonly vfx?: string };
  /** the move draws all of itself: the burst every move sends along at its release stays out (Big Bang's is a silence) */
  readonly bare?: true;
}

/** A short cinematic's dim-in before its charge. */
export const SHORT_LEAD_MS = 250;

/** The clock of every film (render `FILM`): its lead, charge, release, length, and what the timeline waits after the impact. */
export const FILM_MS = Object.freeze({ lead: 1100, windup: 1600, travel: 500, total: 5000, recover: 1500 });

/** How a use of a signature move plays: its film, the cut-in and the move, or the move alone. */
export type SignatureMode = 'film' | 'full' | 'short';

const RAGE = 'Signature move · Rage Form';
const TENJIN = 'Signature move · Tenjin Form';
const LEGENDARY = 'Signature move · Legendary';
const MYTHICAL = 'Signature move · Mythical';

export const SIGNATURE_CINEMATICS: Readonly<Record<string, SignatureCinematic>> = {
  // hollowmane's Rage Form: a black crescent with a crimson edge, charged in a crimson aura, cuts through the foe
  'Hollow Crescent': {
    fx: 'crescent', species: 'hollowmane', portrait: 'hollowmane_rage', glint: [36, 32], lines: ['Hollow', 'Crescent'], kicker: RAGE,
    palette: { accent: '#e0193a', deep: '#3a0612', hot: '#ff4a62' },
    leadMs: 1100, windupMs: 420, travelMs: 260, totalMs: 2800, sfx: ['wind_gust', 'cry_ghost'], aimSfx: 'sig_hollow_crescent', filmSfx: 'film_crescent',
    anim: { recoverMs: 380, vfx: 'form_rage', attackerPose: 'lunge' },
  },
  // castlemaw's Rage Form: both arm cannons charge while a crosshair locks on, an alternating tracer volley, a
  // fireball and the skull mark on the foe
  'Vendetta Volley': {
    fx: 'volley', species: 'castlemaw', portrait: 'castlemaw_rage', glint: [38, 27], lines: ['Vendetta', 'Volley'], kicker: RAGE,
    palette: { accent: '#ff6a1a', deep: '#4a1a08', hot: '#ff9a4a' },
    leadMs: 1100, windupMs: 420, travelMs: 420, totalMs: 3000, sfx: ['wind_gust', 'cry_steel'], aimSfx: 'sig_vendetta_volley', filmSfx: 'film_volley',
    anim: { recoverMs: 360, vfx: 'form_rage', attackerPose: 'windup' },
  },
  // titanox (Body): red force rises off it, its chest core burns, the broken shackles on its wrists strain and burst
  // into links, and a fist of force still wearing a cuff crosses the arena; a pale hex ward (the foe's raised Defense)
  // flashes up and shatters under the blow
  Chainbreaker: {
    fx: 'chains', species: 'titanox', portrait: 'titanox', glint: [42, 25], lines: ['Chain', 'breaker'], kicker: LEGENDARY,
    palette: { accent: '#d8262e', deep: '#1a0608', hot: '#ffcf4a' },
    leadMs: 1100, windupMs: 520, travelMs: 220, totalMs: 3000, sfx: ['wind_gust', 'cry_fighting'], aimSfx: 'sig_chainbreaker', filmSfx: 'film_chains',
    anim: { recoverMs: 380, attackerPose: 'lunge' },
  },
  // vespera (Mind): the gold sigil on its brow opens, four halos ring open round the foe, and a violet hand comes
  // through each in turn: four blows, one per hit, the last with a gold and violet burst
  'Fourfold Halo': {
    fx: 'halo', species: 'vespera', portrait: 'vespera', glint: [52, 28], lines: ['Fourfold', 'Halo'], kicker: LEGENDARY,
    palette: { accent: '#8a4dff', deep: '#120a26', hot: '#ffd45a' },
    leadMs: 1100, windupMs: 460, travelMs: 200, totalMs: 3200, sfx: ['wind_gust', 'cry_psychic'], aimSfx: 'sig_fourfold_halo', filmSfx: 'film_halo',
    anim: { recoverMs: 360, attackerPose: 'windup' },
  },
  // voltaura: a ribbon of pink-gold lightning pirouettes round it and dances to the foe in a graceful zig-zag, blooming
  // there into a flower of lightning
  'Sparking Grace': {
    fx: 'grace', species: 'voltaura', portrait: 'voltaura', glint: [38, 27], lines: ['Sparking', 'Grace'], kicker: LEGENDARY,
    palette: { accent: '#ffd23a', deep: '#3a1840', hot: '#ff8ad8' },
    leadMs: 1100, windupMs: 420, travelMs: 240, totalMs: 2800, sfx: ['wind_gust', 'cry_electric'], aimSfx: 'sig_sparking_grace', filmSfx: 'film_grace',
    anim: { recoverMs: 340, attackerPose: 'windup' },
  },
  // sunjaw: a sun rises behind it, then a barrage of six blazing fists and a final sun-burst that cracks the air
  'Sunbreaker Barrage': {
    fx: 'sunbreaker', species: 'sunjaw', portrait: 'sunjaw', glint: [41, 23], lines: ['Sunbreaker', 'Barrage'], kicker: LEGENDARY,
    palette: { accent: '#ffb020', deep: '#4a1606', hot: '#ffe08a' },
    leadMs: 1100, windupMs: 420, travelMs: 480, totalMs: 3000, sfx: ['wind_gust', 'cry_fighting'], aimSfx: 'sig_sunbreaker_barrage', filmSfx: 'film_sunbreaker',
    anim: { recoverMs: 380, attackerPose: 'lunge' },
  },
  // raikitsune: nine foxfire wisps fan out like tails, crackling, and home in on the foe, which a cage of lightning seals
  'Foxfire Voltage': {
    fx: 'foxfire', species: 'raikitsune', portrait: 'raikitsune', glint: [55, 31], lines: ['Foxfire', 'Voltage'], kicker: LEGENDARY,
    palette: { accent: '#4ad8ff', deep: '#10204a', hot: '#ffcf4a' },
    leadMs: 1100, windupMs: 460, travelMs: 380, totalMs: 3000, sfx: ['wind_gust', 'cry_electric'], aimSfx: 'sig_foxfire_voltage', filmSfx: 'film_foxfire',
    anim: { recoverMs: 360, attackerPose: 'windup' },
  },
  // zenryu: a long cupped-hands charge of blue-white ki drawing light inward, then a beam across the arena and a
  // blinding blast
  Kamehameha: {
    fx: 'kamehameha', species: 'zenryu', portrait: 'zenryu', glint: [41, 19], lines: ['Kame', 'hameha'], kicker: LEGENDARY,
    palette: { accent: '#4ab8ff', deep: '#0a1a40', hot: '#d8f4ff' },
    leadMs: 1100, windupMs: 700, travelMs: 300, totalMs: 3200, sfx: ['wind_gust', 'cry_dragon'], aimSfx: 'sig_kamehameha', filmSfx: 'film_kamehameha',
    anim: { recoverMs: 400, attackerPose: 'windup' },
  },
  // lumyth: a halo and a constellation, a shower of falling stars on the foe, a nova, then motes of light flow back and
  // heal it
  'Cosmic Miracle': {
    fx: 'miracle', species: 'lumyth', portrait: 'lumyth', glint: [51, 27], lines: ['Cosmic', 'Miracle'], kicker: MYTHICAL,
    palette: { accent: '#f4d27a', deep: '#1a1048', hot: '#fff6d8' },
    leadMs: 1100, windupMs: 480, travelMs: 420, totalMs: 3100, sfx: ['wind_gust', 'cry_cosmic'], aimSfx: 'sig_cosmic_miracle', filmSfx: 'film_miracle',
    anim: { recoverMs: 420, attackerPose: 'windup' },
  },
  // noxmyth: a black hole with a turning accretion disc swallows the starlight, drifts onto the foe and devours it
  'Stellar Devour': {
    fx: 'devour', species: 'noxmyth', portrait: 'noxmyth', glint: [38, 28], lines: ['Stellar', 'Devour'], kicker: MYTHICAL,
    palette: { accent: '#9a4aff', deep: '#120620', hot: '#d0a8ff' },
    leadMs: 1100, windupMs: 480, travelMs: 360, totalMs: 3100, sfx: ['wind_gust', 'cry_dark'], aimSfx: 'sig_stellar_devour', filmSfx: 'film_devour',
    anim: { recoverMs: 400, attackerPose: 'windup' },
  },
  // bankaiser: it lifts the cleaver over its head in a roar of black fire, and one cut throws a black crescent with a
  // burning rim that goes through the foe
  Getsuga: {
    fx: 'getsuga', species: 'bankaiser', portrait: 'bankaiser', glint: [42, 27], lines: ['Getsuga', ''], kicker: LEGENDARY,
    palette: { accent: '#ff2a1a', deep: '#0b0306', hot: '#fff1e0' },
    leadMs: 1100, windupMs: 620, travelMs: 260, totalMs: 3000, sfx: ['wind_gust', 'cry_steel'], aimSfx: 'sig_getsuga', filmSfx: 'film_getsuga',
    anim: { recoverMs: 380, attackerPose: 'lunge' },
  },
  // voidraxis: space cracks round it, a rift tears open over the foe pouring violet light, then collapses inward and
  // falls apart like broken glass
  'Rift Collapse': {
    fx: 'rift', species: 'voidraxis', portrait: 'voidraxis', glint: [26, 26], lines: ['Rift', 'Collapse'], kicker: LEGENDARY,
    palette: { accent: '#b04aff', deep: '#0a0418', hot: '#5af0ff' },
    leadMs: 1100, windupMs: 460, travelMs: 340, totalMs: 3000, sfx: ['wind_gust', 'cry_cosmic'], aimSfx: 'sig_rift_collapse', filmSfx: 'film_rift',
    anim: { recoverMs: 380, attackerPose: 'windup' },
  },
  // voidraxis' Tenjin Form, Rift Collapse turned round: all the light runs into one point between its claws, a held breath, and the
  // point goes off over the foe: a white core, a shell of gold that turns into night, young stars left hanging
  'Big Bang': {
    fx: 'bigbang', species: 'voidraxis', portrait: 'voidraxis_tenjin', glint: [33, 48], lines: ['Big', 'Bang'], kicker: TENJIN,
    palette: { accent: '#ffcf5a', deep: '#0d0a2e', hot: '#fff2c0' },
    leadMs: 1100, windupMs: 580, travelMs: 360, totalMs: 3200, sfx: ['wind_gust', 'cry_cosmic'], aimSfx: 'sig_big_bang', filmSfx: 'film_bigbang',
    anim: { recoverMs: 420, attackerPose: 'windup' }, bare: true,
  },
  // necrion (Soul): ghost fire climbs round it while its four rings circle it, then four gold chains whip across the
  // arena, the rings drop round the foe and the chains snap taut on them, ghost fire running along every chain
  Soulchain: {
    fx: 'soulchain', species: 'necrion', portrait: 'necrion', glint: [49, 26], lines: ['Soul', 'chain'], kicker: LEGENDARY,
    palette: { accent: '#3fe0e0', deep: '#04161a', hot: '#ffd45a' },
    leadMs: 1100, windupMs: 560, travelMs: 300, totalMs: 3200, sfx: ['wind_gust', 'cry_ghost'], aimSfx: 'sig_soulchain', filmSfx: 'film_soulchain',
    anim: { recoverMs: 400, attackerPose: 'windup' },
  },
  // hyoryu: a flower of ice opens in the sky one petal at a time, an ice dragon coils onto the foe and a lotus of ice
  // closes round it, burns crimson at its heart and shatters
  'Crimson Lotus Prison': {
    fx: 'lotus', species: 'hyoryu', portrait: 'hyoryu', glint: [35, 29], lines: ['Crimson Lotus', 'Prison'], kicker: LEGENDARY,
    palette: { accent: '#9aeaff', deep: '#061a2e', hot: '#ff4a62' },
    leadMs: 1100, windupMs: 460, travelMs: 340, totalMs: 3000, sfx: ['wind_gust', 'cry_dragon'], aimSfx: 'sig_crimson_lotus_prison', filmSfx: 'film_lotus',
    anim: { recoverMs: 380, attackerPose: 'windup' },
  },
  // astaroth: it dissolves into black smoke and vanishes, the screen darkens, a five-leaf clover sigil of black
  // anti-magic flares under the foe, then it drops from above with both blades: an X of greatsword and katana cuts, a
  // crack of red light, a black shockwave, drifting feathers and ash
  "Demon Lord's Descent": {
    fx: 'descent', species: 'astaroth', portrait: 'astaroth', glint: [47, 46], lines: ["Demon Lord's", 'Descent'], kicker: LEGENDARY,
    palette: { accent: '#e0142c', deep: '#1a0306', hot: '#ff3b4f' },
    leadMs: 1100, windupMs: 640, travelMs: 300, totalMs: 3200, sfx: ['wind_gust', 'cry_dark'], aimSfx: 'sig_demon_lords_descent', filmSfx: 'film_descent',
    anim: { recoverMs: 380, attackerPose: 'lunge' },
  },
  // ravatar (the Elemutt line's final stage): water, earth, fire and air wheel in and fuse into one sphere that bursts
  // on the foe in the four elements' rings. One cinematic for every relic form; the move's type follows the relic.
  'Cosmic Convergence': {
    fx: 'convergence', species: 'ravatar', portrait: 'ravatar', glint: [39, 28], lines: ['Cosmic', 'Convergence'], kicker: MYTHICAL,
    palette: { accent: '#bfe8ff', deep: '#0a1430', hot: '#ffffff' },
    leadMs: 1100, windupMs: 500, travelMs: 300, totalMs: 3000, sfx: ['wind_gust'], aimSfx: 'sig_cosmic_convergence', filmSfx: 'film_convergence',
    anim: { recoverMs: 380, attackerPose: 'windup' },
  },
  // kelvyre: the seam down its body splits open while a fire core and an ice core circle each other, then a helix of
  // flame and ice races to the foe and the blast splits down the middle, half burning, half frozen
  'Thermal Shock': {
    fx: 'thermal', species: 'kelvyre', portrait: 'kelvyre', glint: [38, 24], lines: ['Thermal', 'Shock'], kicker: MYTHICAL,
    palette: { accent: '#ff7a2a', deep: '#0a1a30', hot: '#9ad8ff' },
    leadMs: 1100, windupMs: 700, travelMs: 300, totalMs: 3200, sfx: ['wind_gust', 'cry_ice'], aimSfx: 'sig_thermal_shock', filmSfx: 'film_thermal',
    anim: { recoverMs: 400, attackerPose: 'windup' },
  },
};

export function signatureOf(moveId: string): SignatureCinematic | undefined {
  return Object.prototype.hasOwnProperty.call(SIGNATURE_CINEMATICS, moveId) ? SIGNATURE_CINEMATICS[moveId] : undefined;
}

/** The impact's offset from the cinematic frame of a full clock: the overlay's impact beat. */
export function impactAt(c: SignatureCinematic, mode: SignatureMode = 'full'): number {
  return mode === 'film' ? FILM_MS.lead + FILM_MS.windup + FILM_MS.travel : c.leadMs + c.windupMs + c.travelMs;
}

/** The overlay's length on that clock. */
export function totalOf(c: SignatureCinematic, mode: SignatureMode): number {
  return mode === 'film' ? FILM_MS.total : c.totalMs;
}

/** How far into its full clock a cinematic starts: 0 with the cut-in, the skipped band for a short one. */
export function skipMs(c: SignatureCinematic, mode: SignatureMode): number {
  return mode === 'short' ? Math.max(0, c.leadMs - SHORT_LEAD_MS) : 0;
}

/** The lead the timeline spends before the move's windup. */
export function leadMs(c: SignatureCinematic, mode: SignatureMode): number {
  return mode === 'film' ? FILM_MS.lead : mode === 'full' ? c.leadMs : Math.min(c.leadMs, SHORT_LEAD_MS);
}

/** MOVE_ANIMS entries of every signature move: windup / travel are the cinematic's charge and release, camera `wide`. */
export function signatureAnims(): Record<string, Partial<MoveAnimDef>> {
  const out: Record<string, Partial<MoveAnimDef>> = {};
  for (const [id, c] of Object.entries(SIGNATURE_CINEMATICS)) {
    // 'wide' keeps both battlers framed: the overlay aims at their projected positions
    out[id] = { windupMs: c.windupMs, travelMs: c.travelMs, camera: 'wide', ...c.anim };
  }
  return out;
}
