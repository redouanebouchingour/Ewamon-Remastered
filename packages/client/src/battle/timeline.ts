/**
 * SPEC §20.5.1 — `buildTimeline(events, ctx)`: authoritative `BattleEvent[]` → a sorted keyframe list the
 * TimelinePlayer plays inside World3D.tick. Pure (content + registry lookups; no DOM, no clock, no store).
 *
 * Model (IMPLEMENTATION-NOTES part 2, B1–B4):
 * - `at` is TIMELINE time. `time` frames never move the cursor: a hitstop (`scale 0`) freezes the player's cursor
 *   (longer the more HP it takes, `HITSTOP_OF`) and crit slow-mo advances it at 0.35×, so `durationMs` = last `at` + the
 *   real-time those two add. Under reduced effects the `at` of every other frame is identical.
 * - A move: attacker pose + sfx at `t`, the move VFX at `t + windup`, the impact at `t + windup + travel`; the
 *   consequences (damage, status, stages …) land from the impact on; `recoverMs` is spent when the next top-level
 *   event (move, switch, orb, turn end) begins.
 * - HP never comes from the client: `hp.to` is `damage.hpAfter` / `heal.hpAfter`; `hp.max` is the event's `maxHp`
 *   (heal events carry none — `ctx.maxHpOf`, the battler's maxHp from the authoritative state).
 * - Log lines are spaced ≥ LOG_DWELL_MIN (0 with `instant` text speed); a faint waits for its HP bar to drain.
 * - Compression (§20.5.3): above TURN_BUDGET the recover / status / stage / log-dwell segments are scaled (floor
 *   0.5×) so the result fits; if that alone cannot, the remaining unprotected segments (windup, travel, switch,
 *   weather) are scaled the same way. Hitstop, KO_HOLD and ORB_* never compress.
 * - Phase D6 doubles (`ctx.activesOf` given for both sides): frame refs stay core refs (party indices); the timeline
 *   tracks the party index on each field position (updated on `switchIn { pos }`, whose `enter` pose frame carries
 *   that `pos` so the player can move its party → position map), turn-start / turn-end idles and the winner's
 *   celebrate address every standing position, a drain VFX points at the battler the drainer last hit, a spread
 *   move draws its VFX to each target, a per-target `moveFailed` names the target. Singles output is unchanged.
 */
import type { BandKind, BattleEvent, ContentIndex, HallCue, HallRuleKind, HonorReason, MoveDef, Ref, StatKey, StatusId, TypeName, WeatherKind } from '@ewa/core';
import {
  CHROMA_SUPER, CLOSE_UP, COMPRESS_FLOOR, CRIT_SLOWMO, DOUBLES_PACE, FORM_MS, HITSTOP_OF, HIT_FORCE, HP_DRAIN, KO_HOLD, LOG_DWELL_MIN, LUNGE_BACK_MS, ORB_BREAK, ORB_BREATH, ORB_CAUGHT, ORB_CLICK, ORB_GAP, ORB_PULL, ORB_SHAKE, ORB_THROW, SHAKE_AMP,
  SHAKE_MS, SHINY_MS, STAGE_MS, STATUS_MS, SUPER_HOLD, SWITCH_IN_MS, SWITCH_OUT_MS, TURN_BUDGET, WEATHER_MS,
} from './constants';
import type { MoveAnimDef, MoveAnimRegistry } from './moveAnims';
import { BOND_BURST_MS, BOND_SFX, BOND_STYLE, BOND_SWAP_MS, BOND_TOTAL_MS } from './bond';
import { FACEOFF_CLASH_MS, FACEOFF_LAND_MS, FACEOFF_OWN_MS, FACEOFF_THROW_MS, SEND_OUT_MS, SEND_OUT_RELEASE_MS } from './faceoff';
import { FILM_MS, leadMs as sigLead, signatureOf } from './signatures';
import type { SignatureMode } from './signatures';
import { bossMs } from './boss';
import type { BossBeat } from './boss';
import { HALL_LEADS, HALL_MS, HALL_SFX, hallLine, hallSfx } from './hallRule';

export type KeyPose = 'idle' | 'windup' | 'lunge' | 'recoil' | 'hurt' | 'faint' | 'enter' | 'exit' | 'celebrate';
export type CameraShot = 'wide' | 'attacker' | 'defender' | 'impact' | 'ko' | 'throw' | 'close' | 'target';
export type LogTone = 'neutral' | 'good' | 'bad';
/** §20.5.8 the hit callout: what made a hit land the way it did (a crit, the type matchup). */
/** A failed throw says how close it was: by the shakes the orb held (the third passed means only the last one failed). */
const BROKE_FREE: readonly string[] = ['It broke straight out!', 'It broke free!', 'It broke free! That was close.', 'It broke free at the very last moment!'];

export type CalloutKind = 'crit' | 'super' | 'resist' | 'immune';

/** The callout kinds of a move hit (empty: a plain hit, no callout). Pure. */
export function calloutsOf(crit: boolean, effectiveness: number): CalloutKind[] {
  const out: CalloutKind[] = [];
  if (effectiveness >= 2) out.push('super');
  else if (effectiveness > 0 && effectiveness < 1) out.push('resist');
  else if (effectiveness === 0) out.push('immune');
  if (crit) out.push('crit');
  return out;
}

export type Keyframe =
  // `pos` (Phase D6 doubles only): on a switch-in's `enter`, the field position the battler takes
  // `ms`: how long a lunge takes (it strikes `LUNGE_BACK_MS` before its end); `force`: how hard a `hurt` was hit (0..1)
  | { readonly at: number; readonly k: 'pose'; readonly who: Ref; readonly pose: KeyPose; readonly pos?: 0 | 1; readonly ms?: number; readonly force?: number }
  | { readonly at: number; readonly k: 'flash'; readonly who: Ref; readonly color: string; readonly ms: number }
  | { readonly at: number; readonly k: 'vfx'; readonly id: string; readonly from: Ref | null; readonly to: Ref | null; readonly ms: number; readonly type: TypeName }
  | { readonly at: number; readonly k: 'camera'; readonly shot: CameraShot; readonly ms: number }
  | { readonly at: number; readonly k: 'shake'; readonly amp: number; readonly ms: number }
  | { readonly at: number; readonly k: 'time'; readonly scale: number; readonly ms: number }
  | { readonly at: number; readonly k: 'chroma'; readonly amount: number; readonly ms: number }
  | { readonly at: number; readonly k: 'hp'; readonly who: Ref; readonly to: number; readonly max: number; readonly ms: number }
  | { readonly at: number; readonly k: 'status'; readonly who: Ref; readonly status: string | null }
  | { readonly at: number; readonly k: 'stage'; readonly who: Ref; readonly stat: string; readonly delta: number }
  // a battle form: the battler's sprite becomes the form's (`<species>_<form>` in the creature manifest)
  | { readonly at: number; readonly k: 'form'; readonly who: Ref; readonly form: string }
  // Gigantify (raids): the battler grows giant on the stage, or shrinks back
  | { readonly at: number; readonly k: 'giant'; readonly who: Ref; readonly on: boolean }
  | { readonly at: number; readonly k: 'log'; readonly text: string; readonly tone: LogTone }
  // §20.5.8 the hit callout over the arena (crit, super effective …), in the move's type colour
  | { readonly at: number; readonly k: 'callout'; readonly who: Ref; readonly kinds: readonly CalloutKind[]; readonly type: TypeName }
  /**
   * `voice:<mood>` is the battler's own cry (audio/cries.ts). A blow says how much it took (`force`, the share of HP) and of what `type` it was:
   * the weight in the ear.
   */
  | { readonly at: number; readonly k: 'sfx'; readonly id: string; readonly at3d: Ref | null; readonly force?: number; readonly type?: TypeName }
  | { readonly at: number; readonly k: 'weather'; readonly kind: string }
  // the catch: the HUD's shake pips and the orb on the stage (`who` the creature, `orb` the orb's item id on a throw, `ms`
  // the phase's length; a throw's `pullMs` the pull-in and the drop after its flight)
  | { readonly at: number; readonly k: 'orb'; readonly phase: 'throw' | 'shake' | 'catch' | 'break'; readonly n: number; readonly who: Ref | null; readonly orb: string; readonly ms: number; readonly pullMs: number }
  | { readonly at: number; readonly k: 'inputLock'; readonly locked: boolean }
  // a signature move's cinematic overlay (signatures.ts): 'start' with the cut-in, 'aim' as the charge begins (the
  // camera has settled: the overlay re-reads the battlers' screen positions)
  | { readonly at: number; readonly k: 'cinematic'; readonly phase: 'start' | 'aim'; readonly move: string; readonly who: Ref; readonly target: Ref | null; readonly mode: SignatureMode }
  // a trainer's Majin / Tenjin transformation: the bond cinematic (bond.ts) before the form's burst
  | { readonly at: number; readonly k: 'bond'; readonly who: Ref; readonly kind: BandKind; readonly form: string }
  // two trainers face off before their first creatures come out (faceoff.ts)
  | { readonly at: number; readonly k: 'faceoff' }
  // a trainer throws a creature's orb; it lands `ms` later, where the switch-in's `enter` plays (`pos`: doubles)
  | { readonly at: number; readonly k: 'sendOut'; readonly who: Ref; readonly pos: 0 | 1; readonly ms: number }
  // a leader's hall rule touches the hall (hallRule.ts): `ms` what the timeline gives it
  | { readonly at: number; readonly k: 'hall'; readonly rule: HallRuleKind; readonly cue: HallCue; readonly n: number; readonly side: 0 | 1 | null; readonly who: Ref | null; readonly ms: number; readonly type: TypeName | null }
  // a staged moment of a leader's fight (boss.ts): skippable for its `ms`
  | { readonly at: number; readonly k: 'boss'; readonly beat: BossBeat; readonly ms: number }
  // the catch as one staged moment, from the strike to the end of it: the deck steps aside, and a key passes over it
  | { readonly at: number; readonly k: 'catchBeat'; readonly ms: number }
  | { readonly at: number; readonly k: 'end' };

export type KeyframeKind = Keyframe['k'];

/** frames sorted by `at`, stable */
export interface Timeline {
  readonly frames: readonly Keyframe[];
  readonly durationMs: number;
}

export interface TimelineCtx {
  readonly content: ContentIndex;
  readonly registry: MoveAnimRegistry;
  readonly reduced: boolean;
  readonly speciesOf: (r: Ref) => string;
  // ---- optional extras (IMPLEMENTATION-NOTES part 2, B2) ----
  /** Display name inside a sentence ("the wild Mossling", "Bramble"); default: the species name. */
  readonly nameOf?: (r: Ref) => string;
  /** maxHp of a battler (heal events carry none); default: the last damage event's maxHp for that ref, else 1. */
  readonly maxHpOf?: (r: Ref) => number;
  /** Active party slot per side at the start of the events (drain VFX, turn poses); default 0. */
  readonly activeOf?: (side: 0 | 1) => number;
  /** The viewer's seat: tones are relative to it. Default 0. */
  readonly seat?: 0 | 1;
  /** Settings › battle text speed 'instant' (§20.8.6): LOG_DWELL_MIN = 0 and HP_DRAIN = 0, nothing else changes. */
  readonly instantText?: boolean;
  /** Settings › battle text speed 'fast': a line waits half as long for the next (LOG_DWELL_MIN / 2), nothing else changes. */
  readonly fastText?: boolean;
  /** Phase D4: the battler is a shiny — its switch-in adds the `shiny_sparkle` burst and a line. Default: never. */
  readonly shinyOf?: (r: Ref) => boolean;
  /** Phase D6: the party index on field position 0 / 1 per side at the start of the events (doubles only). */
  readonly activesOf?: (side: 0 | 1) => readonly [number, number] | undefined;
  /** Phase D6: whether a battler stands at the start of the events (doubles idles skip a fainted-in-place one). Default: yes. */
  readonly standing?: (r: Ref) => boolean;
  /** Whether this battler already used signature move `move` earlier in the battle (its cinematic plays short). Default: never. */
  readonly signatureSeen?: (r: Ref, move: string) => boolean;
  /** Whether the film of signature move `move` can play (its first use in the battle). Default: no. */
  readonly filmOf?: (move: string) => boolean;
  /**
   * The band behind this battler's form change when its trainer chose it (Majin / Tenjin, bond.ts): the bond cinematic
   * plays before the burst. null (a wild form, a raid boss) or absent: the plain burst.
   */
  readonly bondOf?: (r: Ref, form?: string) => BandKind | null;
  /** The battle opens with the two trainers' face-off (a fresh trainer, league or player battle). Default: no. */
  readonly faceoff?: boolean;
  /** Whether a trainer throws this battler's orb as it switches in (never a wild one or a raid's). Default: no. */
  readonly sendOutOf?: (r: Ref) => boolean;
  /** A leader's fight: its turning point is still to come (the foe's last reserve comes out), its win is staged. Default: neither. */
  readonly boss?: { readonly turn: boolean; readonly partySize: number };
  /** Any other battle against a trainer: its win ends on a short shot (`winShot.ts`). Default: no shot. */
  readonly winShot?: boolean;
  /** These events open a wild battle: the wild one enters first. */
  readonly wildFirst?: boolean;
  /** The other side is a person who picks a replacement in their own time. Default true. */
  readonly foeChooses?: boolean;
  /** Spectator mode: a side's player name; the end then names the winner instead of "You won / lost". Absent: a player's view. */
  readonly playerName?: (side: 0 | 1) => string;
}

/** The beat between two hits of a multi-hit move (MoveDef.hits): each later hit lands this long after the one before. */
export const MULTI_HIT_GAP_MS = 220;

/** One that comes out calls this long after it lands: theirs, then yours (ms). */
const CALL_MS = [240, 620] as const;
/** A hit that takes this share of its HP, or a critical one, is answered with its voice, this long after (ms). */
const HURT_VOICE_FRAC = 0.3;
const HURT_VOICE_MS = 110;
/** The orb touches the ground this share into the pull (render `BATTLE_CATCH.pullShare` and the drop after it). */
const ORB_LANDS = 0.82;

/** Real time a crit slow-mo adds over its timeline span. */
export const CRIT_EXTRA_MS = CRIT_SLOWMO.ms * (1 - CRIT_SLOWMO.scale);

/** SFX ids the timeline can emit (the audio boot validation checks them against the manifest). */
export const TIMELINE_SFX: readonly string[] = [
  'hit_normal', 'hit_super', 'hit_weak', 'hit_crit', 'faint', 'switch', 'orb_throw', 'orb_pull', 'orb_land', 'orb_shake', 'orb_catch', 'orb_break',
  'status_burn', 'status_poison', 'status_paralyze', 'status_sleep', 'status_freeze', 'status_confuse', 'status_heal',
  'stage_up', 'stage_down', 'weather_sun', 'weather_rain', 'weather_sand', 'weather_hail', 'ui_levelup',
  ...BOND_SFX,
  ...HALL_SFX,
];

const STATUS_WORD: Readonly<Record<StatusId, { applied: string; tick: string; cured: string; vfx: string; color: string; glyph: string }>> = {
  burn: { applied: 'was burned!', tick: 'is hurt by its burn!', cured: 'was healed of its burn.', vfx: 'status_burn', color: '#ee6f4a', glyph: 'brn' },
  poison: { applied: 'was poisoned!', tick: 'is hurt by poison!', cured: 'was cured of its poison.', vfx: 'status_poison', color: '#9a5bb0', glyph: 'psn' },
  paralyze: { applied: 'is paralyzed! It may be unable to move!', tick: 'is paralyzed! It can’t move!', cured: 'was cured of paralysis.', vfx: 'status_paralyze', color: '#f4cf3f', glyph: 'par' },
  sleep: { applied: 'fell asleep!', tick: 'is fast asleep.', cured: 'woke up!', vfx: 'status_sleep', color: '#8aa6e0', glyph: 'slp' },
  freeze: { applied: 'was frozen solid!', tick: 'is frozen solid!', cured: 'thawed out!', vfx: 'status_freeze', color: '#8fd6e8', glyph: 'frz' },
  confuse: { applied: 'became confused!', tick: 'is confused!', cured: 'snapped out of its confusion!', vfx: 'status_confuse', color: '#e06fa0', glyph: 'cnf' },
};

/** The HUD status glyph for a major status (confusion is not shown on the bar). */
export function statusGlyph(s: StatusId | null): string | null {
  if (s === null || s === 'confuse') return null;
  return STATUS_WORD[s].glyph;
}

const STAT_WORD: Readonly<Record<StatKey, string>> = { atk: 'Attack', def: 'Defense', spd: 'Speed', acc: 'accuracy', eva: 'evasiveness' };
export const STAT_SHORT: Readonly<Record<StatKey, string>> = { atk: 'Atk', def: 'Def', spd: 'Spe', acc: 'Acc', eva: 'Eva' };

/** The honor ledger's deeds (core honor.ts), as the battle log tells them. */
export const HONOR_REASON: Readonly<Record<HonorReason, string>> = {
  dirtyTrick: 'a dirty trick.',
  wildKo: 'it put down a wild creature.',
  spared: 'it spared a wild creature.',
  duelWon: 'a duel fairly won.',
};

/**
 * The core's `abilityTrigger.detail` is a hook id (`endOfTurn`, `onContact` …) or a short phrase; the log shows the
 * player a sentence, never the id (M3 independent review R-all-3: "Scalewisp’s Speed Boost — endOfTurn" was printed).
 */
const ABILITY_HOOK_TEXT: Readonly<Record<string, string>> = {
  endOfTurn: 'activated!',
  onSwitchIn: 'activated!',
  onSwitchOut: 'activated!',
  onContact: 'took effect!',
  onStatLowered: 'activated!',
  statusImmunity: 'prevents the status condition!',
  typeImmunity: 'shrugged off the move!',
  wonderGuard: 'blocked the move!',
  enraged: 'boils over. Now it’s angry!',
};
const STAT_LOCK = /^(atk|def|spd|acc|eva) cannot be lowered$/;

/** The battle-log line for an ability trigger (`who` is already capitalised: "The wild Scalewisp"). */
export function abilityText(who: string, ability: string, detail: string): string {
  const hook = ABILITY_HOOK_TEXT[detail];
  if (hook !== undefined) return `${who}’s ${ability} ${hook}`;
  const lock = STAT_LOCK.exec(detail);
  if (lock !== null) return `${who}’s ${ability} prevents its ${STAT_WORD[lock[1] as StatKey]} from being lowered!`;
  // an unknown hook id (camelCase, no spaces) is never shown; free text from the core reads as a clause
  if (detail.length === 0 || detail === ability || /^[a-z]+[A-Z]\w*$/.test(detail)) return `${who}’s ${ability} activated!`;
  return `${who}’s ${ability}: ${detail}!`.replace(/[.!]!$/, '!');
}

const WEATHER_TEXT: Readonly<Record<Exclude<WeatherKind, 'none'>, { set: string; tick: string; end: string }>> = {
  sun: { set: 'The sunlight turned harsh!', tick: 'The sunlight is strong.', end: 'The sunlight faded.' },
  rain: { set: 'It started to rain!', tick: 'Rain continues to fall.', end: 'The rain stopped.' },
  sand: { set: 'A sandstorm kicked up!', tick: 'The sandstorm rages.', end: 'The sandstorm subsided.' },
  hail: { set: 'It started to hail!', tick: 'Hail continues to fall.', end: 'The hail stopped.' },
};

const CHIP_TEXT: Readonly<Record<string, string>> = {
  burn: 'is hurt by its burn!',
  poison: 'is hurt by poison!',
  trap: 'is squeezed by the trap!',
  sand: 'is buffeted by the sandstorm!',
  hail: 'is pelted by hail!',
  recoil: 'is damaged by the recoil!',
  confusion: 'hurt itself in its confusion!',
  contact: 'was hurt on contact!',
};
/** What an ability does right after it speaks up: one beat with its line. */
const OUTCOMES: ReadonlySet<BattleEvent['t']> = new Set<BattleEvent['t']>(['statStage', 'statusApplied', 'statusBlocked', 'statusCured', 'weatherSet']);
const CHIP_VFX: Readonly<Record<string, string>> = {
  burn: 'status_burn', poison: 'status_poison', trap: 'trap', sand: 'weather_sand', hail: 'weather_hail', recoil: 'recoil', confusion: 'status_confuse', contact: 'impact_normal',
};

/**
 * `formChange`: the burst, the flash, the sound and the line per battle form id (an unknown form gets the switch-in
 * burst and a plain line). Majin (`.design/majin-tenjin.md`): the shipped rage forms (hollowmane, castlemaw keep the id
 * 'rage') are Majin forms and read the same — a crimson burst, the roar and a shake. Tenjin: a gold ring burst, a
 * white-gold flash and the bell, no shake. Sounds are existing ids only.
 */
export const FORM_VFX: Readonly<Record<string, string>> = { rage: 'form_rage', majin: 'form_rage', tenjin: 'form_tenjin' };
const MAJIN_TEXT = (n: string): string => `${n} broke open into its Majin Form!`;
export const FORM_TEXT: Readonly<Record<string, (name: string) => string>> = {
  rage: MAJIN_TEXT,
  majin: MAJIN_TEXT,
  tenjin: (n) => `${n} ascended into its Tenjin Form!`,
};
const FORM_CUE: Readonly<Record<string, { readonly flash: string; readonly sfx: string; readonly shake: boolean }>> = {
  tenjin: { flash: '#fff1c2', sfx: 'bell_toll', shake: false },
};
const FORM_CUE_DEFAULT = { flash: '#ff2a44', sfx: 'raid_roar', shake: true } as const;

/** The `heal` line after the battler's name, per cause (`item`: the item's display name; a Tenjin Form's heal on entering it: 'form'). */
export function healText(cause: Extract<BattleEvent, { t: 'heal' }>['cause'], item: string | null): string {
  switch (cause) {
    case 'drain':
      return 'had its energy drained!';
    case 'berry':
    case 'item':
      return `restored HP${item !== null ? ` with its ${item}` : ''}.`;
    case 'form':
      return 'steadied itself and got some HP back!';
    case 'hall':
      return 'mends.';
    case 'move':
    case 'absorb':
    case 'regenerator':
      return 'restored its HP.';
  }
}

const FAIL_TEXT: Readonly<Record<string, string>> = {
  fullHp: 'But its HP is already full!',
  noTarget: 'But there was no target…',
  trapped: 'It can’t escape!',
  noEffect: 'But it failed!',
  immune: 'It doesn’t affect the target…',
  wonderGuard: 'Wonder Guard protects it!',
};

function cap(s: string): string {
  return s.length === 0 ? s : s[0]!.toUpperCase() + s.slice(1);
}

type Cat = 'recover' | 'status' | 'stage' | 'dwell' | 'other' | 'fixed';

interface Pending {
  readonly who: Ref;
  readonly def: MoveAnimDef;
}

/** Sum of real time `time` frames add over their timeline span (for `durationMs`). */
function realExtra(frames: readonly Keyframe[]): number {
  let x = 0;
  for (const f of frames) {
    if (f.k !== 'time') continue;
    x += f.scale === 0 ? f.ms : f.ms * (1 - f.scale);
  }
  return x;
}

/** "Mufflo Lv 8, Smellduck Lv 7": who grew on the bench in these events, each at the level it reached. */
function benchLevels(events: readonly BattleEvent[], standsOn: (r: Ref) => boolean, name: (r: Ref) => string): string {
  const to = new Map<number, string>();
  for (const e of events) if (e.t === 'levelUp' && !standsOn(e.who)) to.set(e.who.slot, `${name(e.who)} Lv ${e.level}`);
  return [...to.values()].join(', ');
}

/** An opening in the order it is seen: who enters (a wild one before yours), and the rest as it came. Who comes in after the first blow is no part of it. */
function entrancesFirst(events: readonly BattleEvent[], first: 0 | 1 | null): readonly BattleEvent[] {
  const fight = events.findIndex((e) => e.t === 'turnStart' || e.t === 'moveUsed' || e.t === 'switchOut');
  const opening = fight === -1 ? events : events.slice(0, fight);
  const ins = opening.filter((e): e is Extract<BattleEvent, { t: 'switchIn' }> => e.t === 'switchIn');
  const order = first === null ? ins : [...ins.filter((e) => e.who.side === first), ...ins.filter((e) => e.who.side !== first)];
  return [...order, ...opening.filter((e) => e.t !== 'switchIn'), ...events.slice(opening.length)];
}

function build(events: readonly BattleEvent[], ctx: TimelineCtx, fSpec: number, fOther: number): Timeline {
  const frames: Keyframe[] = [];
  const seat = ctx.seat ?? 0;
  const reduced = ctx.reduced;
  const instant = ctx.instantText === true;
  const dwell = instant ? 0 : ctx.fastText === true ? LOG_DWELL_MIN / 2 : LOG_DWELL_MIN;
  const active: [number, number] = [ctx.activeOf?.(0) ?? 0, ctx.activeOf?.(1) ?? 0];
  // Phase D6: the party index on each field position (null in singles), who is down, and who each drainer last hit
  const a0 = ctx.activesOf?.(0);
  const a1 = ctx.activesOf?.(1);
  const field: [[number, number], [number, number]] | null = a0 !== undefined && a1 !== undefined ? [[a0[0], a0[1]], [a1[0], a1[1]]] : null;
  const down = new Set<string>();
  const lastHit = new Map<string, Ref>();
  const maxSeen = new Map<string, number>();
  const hpEnd = new Map<string, number>();
  let t = 0;
  let lastLog = Number.NEGATIVE_INFINITY;
  let pending: Pending | null = null;
  let catchTarget: Ref | null = null;
  let struckAt = 0;
  let shakesSeen = 0;
  /** `side:slot:move` of the signature moves already used in these events (a second use plays short) */
  const sigSeen = new Set<string>();

  const key = (r: Ref): string => `${r.side}:${r.slot}`;
  /** on the field now (either position in doubles), not on the bench */
  const standsOn = (r: Ref): boolean => (field === null ? active[r.side] === r.slot : field[r.side].includes(r.slot));
  let benchLearned = false;
  let benchGrew = false;
  /** a beat's share of its own length: the turn budget's compression, and in doubles the shorter gaps (never both below the floor) */
  const scaleOf = (c: Cat): number => (c === 'fixed' ? 1 : c === 'other' ? fOther : field === null ? fSpec : Math.max(Math.min(DOUBLES_PACE[c], COMPRESS_FLOOR), fSpec * DOUBLES_PACE[c]));
  const advance = (ms: number, c: Cat): void => {
    t += ms * scaleOf(c);
  };
  const push = (f: Keyframe): void => {
    frames.push(f);
  };
  const species = (r: Ref): string => ctx.speciesOf(r);
  const name = (r: Ref): string => {
    if (ctx.nameOf !== undefined) return ctx.nameOf(r);
    try {
      return ctx.content.species(species(r)).name;
    } catch (_e) {
      return species(r);
    }
  };
  const typeOf = (r: Ref | null): TypeName => {
    if (r === null) return 'Normal';
    try {
      return ctx.content.species(species(r)).types[0];
    } catch (_e) {
      return 'Normal';
    }
  };
  const tone = (r: Ref, goodForOwner: boolean): LogTone => ((r.side === seat) === goodForOwner ? 'good' : 'bad');
  /** This event is one beat with the one before it (a storm over both, an ability and what it does): its line stands beside the other's, nobody waits for it. */
  let joined = false;
  let joinNext = false;
  const log = (text: string, tn: LogTone = 'neutral'): void => {
    if (joined) {
      joined = false;
      push({ at: t, k: 'log', text, tone: tn });
      return;
    }
    const next = lastLog + dwell * scaleOf('dwell');
    if (t < next) t = next;
    push({ at: t, k: 'log', text, tone: tn });
    lastLog = t;
  };
  const maxHp = (r: Ref): number => {
    const seen = maxSeen.get(key(r));
    if (seen !== undefined) return seen;
    const m = ctx.maxHpOf?.(r);
    return m !== undefined && m > 0 ? m : 1;
  };
  const itemName = (id: string): string => {
    try {
      return ctx.content.item(id).name;
    } catch (_e) {
      try {
        return ctx.content.orb(id).name;
      } catch (_e2) {
        return id;
      }
    }
  };
  const moveDef = (id: string | null): MoveDef | null => {
    if (id === null) return null;
    try {
      return ctx.content.move(id);
    } catch (_e) {
      return null;
    }
  };
  /** The recover tail of the last move, spent when the next top-level event starts. */
  const flush = (): void => {
    if (pending === null) return;
    advance(pending.def.recoverMs, 'recover');
    push({ at: t, k: 'pose', who: pending.who, pose: 'idle' });
    pending = null;
  };
  const hpFrame = (who: Ref, to: number, max: number, frac: number): void => {
    const ms = reduced || instant ? 0 : HP_DRAIN(frac);
    push({ at: t, k: 'hp', who, to, max, ms });
    // a faint waits for the nominal drain in both effect modes, so reduced changes no other frame's `at`
    hpEnd.set(key(who), t + (instant ? 0 : HP_DRAIN(frac)));
  };

  if (field !== null) {
    for (const side of [0, 1] as const) for (const slot of field[side]) if (ctx.standing?.({ side, slot }) === false) down.add(key({ side, slot }));
  }
  /** Phase D6: a pose on every standing field battler of `side` (doubles). */
  const posesOf = (side: 0 | 1, pose: KeyPose): void => {
    for (const slot of field![side]) if (!down.has(key({ side, slot }))) push({ at: t, k: 'pose', who: { side, slot }, pose });
  };

  /** What the move used at event `n` does to whom it hits: its first hit's matchup, the most HP one of its hits takes, whether one falls. */
  const outcomeOf = (n: number): { lands: boolean; eff: number; frac: number; ko: boolean } => {
    const out = { lands: false, eff: 1, frac: 0, ko: false };
    for (let i = n + 1; i < events.length; i++) {
      const e = events[i]!;
      if (e.t === 'moveUsed' || e.t === 'turnEnd' || e.t === 'switchIn' || e.t === 'battleEnd') break;
      if (e.t !== 'damage' || e.cause !== 'move' || e.amount <= 0) continue;
      if (!out.lands) out.eff = e.effectiveness;
      out.lands = true;
      out.frac = Math.max(out.frac, e.maxHp > 0 ? e.amount / e.maxHp : 0);
      if (e.hpAfter <= 0) out.ko = true;
    }
    return out;
  };

  /** Singles: both actives back to idle, except one that fainted (it stays down until it is switched out). */
  const idleActives = (): void => {
    for (const side of [0, 1] as const) {
      const who: Ref = { side, slot: active[side] };
      if (!down.has(key(who))) push({ at: t, k: 'pose', who, pose: 'idle' });
    }
  };

  /** the type of the move being made (a hall that listens takes its colour) */
  let moveType: TypeName | null = null;
  /** A hall cue: the frame the stage plays, its sound, its line and the time it takes. */
  const hall = (e: Extract<BattleEvent, { t: 'hall' }>): void => {
    // the rule is told once by the leader and once by the gauge: as the battle opens it costs no time
    const ms = e.cue === 'hit' && e.rule === 'wall' && e.n > 0 ? 0 : e.cue === 'open' && ctx.faceoff === true ? 0 : HALL_MS[e.cue];
    push({ at: t, k: 'hall', rule: e.rule, cue: e.cue, n: e.n, side: e.side, who: e.who, ms, type: moveType });
    const id = hallSfx(e);
    // a coil hums higher with each one that is full
    if (id !== null) push({ at: t, k: 'sfx', id, at3d: e.who, ...(e.rule === 'coils' && e.cue !== 'hit' ? { force: Math.min(1, e.n / 3) } : {}) });
    const line = hallLine(e, e.who === null ? '' : cap(name(e.who)), e.side === seat);
    if (line !== null) log(line, e.side === null ? 'neutral' : e.side === seat ? 'good' : 'bad');
    if (ms > 0 && (e.cue === 'on' || e.cue === 'off') && !(e.rule === 'roots')) push({ at: t, k: 'camera', shot: 'wide', ms });
    advance(ms, 'other');
  };
  /** Whether `who`, coming in for the foe, is the last on their bench (doubles: the other position may still stand). */
  const lastReserve = (who: Ref): boolean => {
    if (ctx.boss?.turn !== true || who.side === seat || ctx.boss.partySize < 2) return false;
    for (let slot = 0; slot < ctx.boss.partySize; slot++) {
      const r: Ref = { side: who.side, slot };
      if (slot !== who.slot && !standsOn(r) && ctx.standing?.(r) !== false && !down.has(key(r))) return false;
    }
    return true;
  };
  let turned = false;

  push({ at: 0, k: 'inputLock', locked: true });

  // an opening is its entrances: what the sky already does comes after them, stands in the log and costs no time
  // (the weather came first, and broke up the leads that land together); a wild one was there before yours
  const wild = ctx.wildFirst === true && field === null;
  const opens = wild || (ctx.faceoff === true && !reduced);
  const list = opens ? entrancesFirst(events, wild ? (seat === 0 ? 1 : 0) : null) : events;

  // the face-off: both orbs are in the air as it ends, so the leads it throws come out together
  let thrown = 0;
  /** the shinies just out, who sparkle once everyone who landed with them stands */
  const shinies: Ref[] = [];
  if (ctx.faceoff === true && !reduced) {
    push({ at: t, k: 'faceoff' });
    for (const [at, id] of [[0, 'switch'], [FACEOFF_OWN_MS, 'switch'], [FACEOFF_CLASH_MS, 'hit_crit'], [FACEOFF_THROW_MS, 'orb_throw']] as const) push({ at: t + at, k: 'sfx', id, at3d: null });
    advance(FACEOFF_LAND_MS, 'fixed');
    while (thrown < list.length && list[thrown]!.t === 'switchIn') thrown++;
  }

  for (const [n, e] of list.entries()) {
    joined = joinNext;
    joinNext = false;
    const then = list[n + 1];
    switch (e.t) {
      case 'turnStart':
        flush();
        if (field !== null) {
          posesOf(0, 'idle');
          posesOf(1, 'idle');
          break;
        }
        idleActives();
        break;
      case 'switchOut':
        flush();
        if (e.reason === 'faint') break;      // it has gone down already: walking off as well, it stood up whole and vanished a second time
        log(e.who.side === seat ? `${cap(name(e.who))}, come back!` : `${cap(name(e.who))} was withdrawn.`);
        push({ at: t, k: 'pose', who: e.who, pose: 'exit' });
        push({ at: t, k: 'vfx', id: 'switch_out', from: e.who, to: e.who, ms: SWITCH_OUT_MS, type: typeOf(e.who) });
        push({ at: t, k: 'sfx', id: 'switch', at3d: e.who });
        // a switch is the side's action of the turn: the camera frames it like a move's attacker
        push({ at: t, k: 'camera', shot: 'attacker', ms: SWITCH_OUT_MS + SWITCH_IN_MS });
        advance(SWITCH_OUT_MS, 'other');
        break;
      case 'switchIn': {
        flush();
        if (!turned && !reduced && lastReserve(e.who)) {
          turned = true;
          push({ at: t, k: 'boss', beat: 'turn', ms: bossMs('turn') });
          // it rises until the hall turns, and breaks there
          push({ at: t, k: 'sfx', id: 'hall_turn', at3d: null });
          advance(bossMs('turn'), 'fixed');
        }
        active[e.who.side] = e.who.slot;
        down.delete(key(e.who));
        // a face-off's leads land together: their lines queue up behind each other, the creatures do not
        const landed = t;
        log(e.who.side === seat ? `Go, ${name(e.who)}!` : `${cap(name(e.who))} appeared!`);
        if (n < thrown) t = landed;
        if (n >= thrown && !reduced && ctx.sendOutOf?.(e.who) === true) {
          push({ at: t, k: 'sendOut', who: e.who, pos: e.pos ?? 0, ms: SEND_OUT_MS });
          push({ at: t + SEND_OUT_RELEASE_MS, k: 'sfx', id: 'orb_throw', at3d: null });
          advance(SEND_OUT_MS, 'fixed');
        }
        if (field !== null && e.pos !== undefined) {
          field[e.who.side][e.pos] = e.who.slot;
          push({ at: t, k: 'pose', who: e.who, pose: 'enter', pos: e.pos });
        } else push({ at: t, k: 'pose', who: e.who, pose: 'enter' });
        push({ at: t, k: 'vfx', id: 'switch_in', from: e.who, to: e.who, ms: SWITCH_IN_MS, type: typeOf(e.who) });
        push({ at: t, k: 'sfx', id: 'switch', at3d: e.who });
        // it says so itself, theirs first
        push({ at: t + CALL_MS[e.who.side === seat ? 1 : 0], k: 'sfx', id: 'voice:call', at3d: e.who });
        if (ctx.shinyOf?.(e.who) === true) shinies.push(e.who);
        if (n < thrown - 1) break;      // the next one lands with it
        advance(SWITCH_IN_MS, 'other');
        for (const who of shinies.splice(0)) {
          push({ at: t, k: 'vfx', id: 'shiny_sparkle', from: who, to: who, ms: SHINY_MS, type: typeOf(who) });
          log(`${cap(name(who))} sparkles: it’s a shiny!`, 'neutral');
          advance(SHINY_MS, 'other');
        }
        break;
      }
      case 'abilityTrigger':
        log(abilityText(cap(name(e.who)), e.ability, e.detail));
        push({ at: t, k: 'flash', who: e.who, color: '#ffffff', ms: 180 });
        if (then !== undefined && OUTCOMES.has(then.t)) joinNext = true;
        else advance(STATUS_MS * 0.6, 'status');
        break;
      case 'moveUsed': {
        flush();
        const mv = moveDef(e.move);
        moveType = mv?.type ?? null;
        // the hall's charge, echo or strike-through runs into the attacker before it strikes
        for (let i = n + 1; i < events.length; i++) {
          const x = events[i]!;
          if (x.t === 'moveUsed' || x.t === 'turnEnd' || x.t === 'damage') break;
          if (x.t === 'hall' && x.cue === 'hit' && HALL_LEADS.has(x.rule)) { hall(x); break; }
        }
        let def = mv !== null ? ctx.registry.get(e.move, mv) : null;
        const type: TypeName = mv?.type ?? 'Normal';
        log(`${cap(name(e.who))} used ${e.move}!`, 'neutral');
        if (def === null) break;
        const selfish = mv!.target === 'self' || mv!.target === 'field';
        // a signature move: its cinematic's cut-in, then lead / windup / travel uncompressed so its impact beat lands on
        // the damage frame (signatures.ts)
        const sig = selfish ? undefined : signatureOf(e.move);
        let mode: SignatureMode = 'full';
        if (sig !== undefined) {
          const sk = `${key(e.who)}:${e.move}`;
          const target = e.targets !== undefined && e.targets.length > 0 ? e.targets[0]! : e.target;
          mode = (ctx.signatureSeen?.(e.who, e.move) ?? false) || sigSeen.has(sk) ? 'short' : ctx.filmOf?.(e.move) === true ? 'film' : 'full';
          sigSeen.add(sk);
          if (mode === 'film') def = { ...def, windupMs: FILM_MS.windup, travelMs: FILM_MS.travel, recoverMs: FILM_MS.recover };
          push({ at: t, k: 'cinematic', phase: 'start', move: e.move, who: e.who, target, mode });
          push({ at: t, k: 'camera', shot: 'wide', ms: Math.round(sigLead(sig, mode) + def.windupMs + def.travelMs + def.recoverMs) });
          for (const id of sig.sfx) push({ at: t, k: 'sfx', id, at3d: e.who });
          advance(sigLead(sig, mode), 'fixed');
          push({ at: t, k: 'cinematic', phase: 'aim', move: e.move, who: e.who, target, mode });
        }
        const mf = sig !== undefined ? 1 : fOther;
        const hitMs = (def.windupMs + def.travelMs) * mf;
        const strike = selfish ? { lands: false, eff: 1, frac: 0, ko: false } : outcomeOf(n);
        // a lunge arrives with the hit; a move that only gathers itself stays a wind-up
        if (mode === 'film') push({ at: t, k: 'pose', who: e.who, pose: 'windup' });     // the film holds the body (render `rigPlayer.drive`)
        else if (def.attackerPose === 'lunge' && hitMs > 0) push({ at: t, k: 'pose', who: e.who, pose: 'lunge', ms: Math.round(hitMs + LUNGE_BACK_MS) });
        else if (def.attackerPose !== 'idle') push({ at: t, k: 'pose', who: e.who, pose: def.attackerPose });
        // a signature move plays its own sound design from the charge (its impact lands on the damage frame)
        if (sig !== undefined && mode === 'film' && sig.filmSfx === undefined) push({ at: t + Math.max(0, hitMs - sig.windupMs - sig.travelMs), k: 'sfx', id: sig.aimSfx, at3d: e.who });
        else push({ at: t, k: 'sfx', id: sig === undefined ? def.sfx : mode === 'film' ? sig.filmSfx! : sig.aimSfx, at3d: e.who });
        // the camera: a big move cuts to the one who winds up, then to the one it hits just before it lands; any other
        // leans in on the attacker and punches in on the hit
        const big = sig === undefined && strike.lands && (mv!.power >= CLOSE_UP.power || strike.frac >= CLOSE_UP.frac || strike.ko);
        const lead = Math.min(CLOSE_UP.leadMs, hitMs * 0.4);
        if (big) {
          push({ at: t, k: 'camera', shot: hitMs >= CLOSE_UP.windupMs ? 'close' : 'attacker', ms: Math.round(hitMs - lead) });
          push({ at: t + hitMs - lead, k: 'camera', shot: 'target', ms: Math.round(lead + (strike.ko ? HP_DRAIN(strike.frac) : CLOSE_UP.holdMs)) });
        } else if (def.camera === 'impact' && strike.lands) push({ at: t, k: 'camera', shot: 'attacker', ms: Math.round(hitMs) });
        if (!reduced && strike.lands && strike.eff >= 2) push({ at: t + Math.max(0, hitMs - SUPER_HOLD.beforeMs), k: 'time', scale: SUPER_HOLD.scale, ms: SUPER_HOLD.ms });
        if (!big && def.camera !== 'impact') push({ at: t, k: 'camera', shot: def.camera, ms: Math.round(def.windupMs + def.travelMs + def.recoverMs) });
        const vfxAt = t + def.windupMs * mf;
        if (sig?.bare === true) { /* the cinematic is the whole picture */ } else if (e.targets !== undefined && e.targets.length > 0 && !selfish) {
          // Phase D6: a doubles spread move travels to every target
          for (const to of e.targets) push({ at: vfxAt, k: 'vfx', id: def.vfx, from: e.who, to, ms: def.travelMs > 0 ? def.travelMs : 500, type });
        } else push({ at: vfxAt, k: 'vfx', id: def.vfx, from: e.who, to: selfish ? e.who : e.target, ms: def.travelMs > 0 ? def.travelMs : 500, type });
        advance(def.windupMs + def.travelMs, sig !== undefined ? 'fixed' : 'other');
        if (!big && def.camera === 'impact') push({ at: t, k: 'camera', shot: 'impact', ms: Math.round(def.recoverMs + 200) });
        pending = { who: e.who, def };
        break;
      }
      case 'moveMissed':
        log(`${cap(name(e.who))}’s attack missed!`, tone(e.who, false));
        push({ at: t, k: 'camera', shot: 'defender', ms: 400 });
        advance(200, 'status');
        break;
      case 'moveFailed':
        // Phase D6: a spread move's per-target failure names the target
        // (in singles the core leaves the target out: it is the one across)
        if (e.reason === 'immune' && (e.target !== undefined || field === null)) {
          const across = e.who.side === 0 ? 1 : 0;
          log(`It doesn’t affect ${name(e.target ?? { side: across, slot: active[across] })}…`, tone(e.who, false));
        } else log(FAIL_TEXT[e.reason] ?? 'But it failed!', tone(e.who, false));
        break;
      case 'damage': {
        // a multi-hit move's later hits land one beat apart (the first lands on the impact frame)
        if (e.hit !== undefined && e.hit > 1) advance(MULTI_HIT_GAP_MS, 'other');
        maxSeen.set(key(e.target), e.maxHp);
        if (field !== null && e.cause === 'move' && e.source !== null) lastHit.set(key(e.source), e.target);
        const frac = e.maxHp > 0 ? e.amount / e.maxHp : 0;
        if (e.cause === 'move') {
          if (e.amount > 0) {
            const impact = e.crit ? 'impact_crit' : e.effectiveness >= 2 ? 'impact_super' : e.effectiveness < 1 ? 'impact_resist' : 'impact_normal';
            push({ at: t, k: 'vfx', id: impact, from: e.source, to: e.target, ms: 300, type: moveDef(e.move)?.type ?? typeOf(e.source) });
            push({ at: t, k: 'pose', who: e.target, pose: 'hurt', force: HIT_FORCE(frac) });
            if (e.crit) push({ at: t, k: 'flash', who: e.target, color: '#ffffff', ms: 90 });
            if (!reduced) {
              push({ at: t, k: 'time', scale: 0, ms: HITSTOP_OF(frac, e.crit, e.effectiveness) });
              push({ at: t, k: 'shake', amp: SHAKE_AMP(frac), ms: SHAKE_MS });
              if (e.effectiveness >= 2) push({ at: t, k: 'chroma', amount: CHROMA_SUPER.amount, ms: CHROMA_SUPER.ms });
              if (e.crit) push({ at: t, k: 'time', scale: CRIT_SLOWMO.scale, ms: CRIT_SLOWMO.ms });
            }
            push({ at: t, k: 'sfx', id: e.crit ? 'hit_crit' : e.effectiveness >= 2 ? 'hit_super' : e.effectiveness < 1 ? 'hit_weak' : 'hit_normal', at3d: e.target, force: frac, type: moveDef(e.move)?.type ?? typeOf(e.source) });
            // a blow that takes a third brings its voice out; one that fells it leaves that to the fall
            if (e.hpAfter > 0 && (frac >= HURT_VOICE_FRAC || e.crit)) push({ at: t + HURT_VOICE_MS, k: 'sfx', id: 'voice:hurt', at3d: e.target });
            // §20.5.8: the callout lands with the impact (text, not motion: kept under reduced effects)
            const kinds = calloutsOf(e.crit, e.effectiveness);
            if (kinds.length > 0) push({ at: t, k: 'callout', who: e.target, kinds, type: moveDef(e.move)?.type ?? typeOf(e.source) });
            hpFrame(e.target, e.hpAfter, e.maxHp, frac);
            const parts: string[] = [];
            if (e.crit) parts.push('A critical hit!');
            if (e.effectiveness >= 2) parts.push('It’s super effective!');
            else if (e.effectiveness > 0 && e.effectiveness < 1) parts.push('It’s not very effective…');
            // in doubles it is written down as it lands: the callout over the arena says it, nobody waits for the line
            // a hit that does little is good news for whom it hits
            const news = tone(e.target, e.effectiveness < 1 && !e.crit);
            if (parts.length > 0 && field !== null) push({ at: t, k: 'log', text: parts.join(' '), tone: news });
            else if (parts.length > 0) log(parts.join(' '), news);
          } else {
            push({ at: t, k: 'callout', who: e.target, kinds: ['immune'], type: moveDef(e.move)?.type ?? typeOf(e.source) });
            hpFrame(e.target, e.hpAfter, e.maxHp, 0);
            log(`It doesn’t affect ${name(e.target)}…`, tone(e.target, true));
          }
        } else {
          push({ at: t, k: 'vfx', id: CHIP_VFX[e.cause] ?? 'impact_normal', from: e.source, to: e.target, ms: 400, type: typeOf(e.target) });
          push({ at: t, k: 'pose', who: e.target, pose: 'hurt' });
          push({ at: t, k: 'sfx', id: 'hit_weak', at3d: e.target, force: frac });
          hpFrame(e.target, e.hpAfter, e.maxHp, frac);
          log(`${cap(name(e.target))} ${CHIP_TEXT[e.cause] ?? 'was hurt!'}`, tone(e.target, false));
          // a storm blows over everybody at once
          if ((e.cause === 'sand' || e.cause === 'hail') && then?.t === 'damage' && then.cause === e.cause) joinNext = true;
          else advance(STATUS_MS, 'status');
        }
        break;
      }
      case 'multiHit':
        log(`Hit ${e.count} time${e.count === 1 ? '' : 's'}!`, 'neutral');
        break;
      case 'heal': {
        if (e.hpAfter > 0) down.delete(key(e.target));      // a revive: it may fall again
        const max = maxHp(e.target);
        const foe: Ref = field !== null ? (lastHit.get(key(e.target)) ?? { side: e.target.side === 0 ? 1 : 0, slot: field[e.target.side === 0 ? 1 : 0][0] }) : { side: e.target.side === 0 ? 1 : 0, slot: active[e.target.side === 0 ? 1 : 0] };
        push({ at: t, k: 'vfx', id: e.cause === 'drain' || e.cause === 'absorb' ? 'drain' : 'heal', from: e.target, to: e.cause === 'drain' ? foe : e.target, ms: 500, type: typeOf(e.target) });
        push({ at: t, k: 'sfx', id: 'status_heal', at3d: e.target });
        hpFrame(e.target, e.hpAfter, max, max > 0 ? e.amount / max : 0);
        const why = healText(e.cause, e.item !== null ? itemName(e.item) : null);
        log(e.cause === 'drain' ? `${cap(name(foe))} ${why}` : `${cap(name(e.target))} ${why}`, tone(e.target, true));
        advance(STATUS_MS, 'status');
        break;
      }
      case 'statusApplied': {
        const w = STATUS_WORD[e.status];
        push({ at: t, k: 'vfx', id: w.vfx, from: e.source, to: e.target, ms: STATUS_MS, type: typeOf(e.target) });
        push({ at: t, k: 'flash', who: e.target, color: w.color, ms: 200 });
        if (e.status !== 'confuse') push({ at: t, k: 'status', who: e.target, status: w.glyph });
        push({ at: t, k: 'sfx', id: w.vfx, at3d: e.target });
        log(`${cap(name(e.target))} ${w.applied}`, tone(e.target, false));
        advance(STATUS_MS, 'status');
        break;
      }
      case 'statusBlocked':
        log(e.reason === 'alreadyStatused' ? `${cap(name(e.target))} is already affected.` : `${cap(name(e.target))} is unaffected!`, tone(e.target, true));
        break;
      case 'statusTick': {
        const w = STATUS_WORD[e.status];
        push({ at: t, k: 'vfx', id: w.vfx, from: e.target, to: e.target, ms: STATUS_MS, type: typeOf(e.target) });
        push({ at: t, k: 'sfx', id: w.vfx, at3d: e.target });
        log(`${cap(name(e.target))} ${w.tick}`, tone(e.target, false));
        advance(STATUS_MS, 'status');
        break;
      }
      case 'statusCured': {
        const w = STATUS_WORD[e.status];
        if (e.status !== 'confuse') push({ at: t, k: 'status', who: e.target, status: null });
        log(`${cap(name(e.target))} ${w.cured}`, tone(e.target, true));
        advance(STATUS_MS * 0.6, 'status');
        break;
      }
      case 'formChange': {
        // a battle form (hollowmane's rage): the hit finishes draining, then the burst and the roar; the sprite swaps
        // at the burst's peak, then the line
        flush();
        const drained = hpEnd.get(key(e.who));
        if (drained !== undefined && t < drained) t = drained;
        const cue = FORM_CUE[e.form] ?? FORM_CUE_DEFAULT;
        // a trainer's band: the staged transformation, uncompressed (its sound carries the crack / bell and the roar /
        // choir on the burst, so the form's own sound is not played). The creature changes inside the sealed shell,
        // before the burst; after it the form has the stage until the camera is back
        const band = ctx.bondOf?.(e.who, e.form) ?? null;
        if (band !== null) {
          push({ at: t, k: 'bond', who: e.who, kind: band, form: e.form });
          push({ at: t, k: 'sfx', id: BOND_STYLE[band].sfx, at3d: null });
          push({ at: t + BOND_SWAP_MS, k: 'form', who: e.who, form: e.form });
          advance(BOND_BURST_MS, 'fixed');
        }
        push({ at: t, k: 'flash', who: e.who, color: cue.flash, ms: 300 });
        push({ at: t, k: 'vfx', id: FORM_VFX[e.form] ?? 'switch_in', from: e.who, to: e.who, ms: FORM_MS, type: typeOf(e.who) });
        if (band === null) push({ at: t, k: 'sfx', id: cue.sfx, at3d: e.who });
        if (!reduced && cue.shake) push({ at: t, k: 'shake', amp: SHAKE_AMP(1), ms: SHAKE_MS * 3 });
        advance(FORM_MS * 0.4, band === null ? 'other' : 'fixed');
        if (band === null) push({ at: t, k: 'form', who: e.who, form: e.form });
        log(FORM_TEXT[e.form]?.(cap(name(e.who))) ?? `${cap(name(e.who))} changed form!`, tone(e.who, true));
        if (band === null) advance(FORM_MS * 0.6, 'other');
        else advance(BOND_TOTAL_MS - BOND_BURST_MS - FORM_MS * 0.4, 'fixed');
        break;
      }
      case 'giantStart': {
        // Gigantify (raids): the battler grows giant; its hp bar takes the new max (hp and max from the event)
        flush();
        maxSeen.set(key(e.who), e.maxHp);
        push({ at: t, k: 'flash', who: e.who, color: '#ff3d6e', ms: 300 });
        push({ at: t, k: 'sfx', id: 'raid_roar', at3d: e.who });
        push({ at: t, k: 'giant', who: e.who, on: true });
        if (!reduced) push({ at: t, k: 'shake', amp: SHAKE_AMP(1), ms: SHAKE_MS * 3 });
        hpFrame(e.who, e.hp, e.maxHp, 0);
        log(`${cap(name(e.who))} grew giant!`, tone(e.who, true));
        advance(FORM_MS, 'other');
        break;
      }
      case 'giantEnd':
        flush();
        maxSeen.set(key(e.who), e.maxHp);
        push({ at: t, k: 'flash', who: e.who, color: '#ffffff', ms: 200 });
        push({ at: t, k: 'giant', who: e.who, on: false });
        hpFrame(e.who, e.hp, e.maxHp, 0);
        log(`${cap(name(e.who))} shrank back.`, 'neutral');
        advance(STATUS_MS * 0.6, 'status');
        break;
      case 'flinch':
        push({ at: t, k: 'vfx', id: 'flinch', from: e.who, to: e.who, ms: 400, type: typeOf(e.who) });
        log(`${cap(name(e.who))} flinched and couldn’t move!`, tone(e.who, false));
        advance(STATUS_MS * 0.6, 'status');
        break;
      case 'statStage': {
        const up = e.delta > 0;
        if (!e.clamped) {
          push({ at: t, k: 'vfx', id: up ? 'stat_up' : 'stat_down', from: e.target, to: e.target, ms: STAGE_MS, type: typeOf(e.target) });
          push({ at: t, k: 'stage', who: e.target, stat: e.stat, delta: e.delta });
          push({ at: t, k: 'sfx', id: up ? 'stage_up' : 'stage_down', at3d: e.target });
        }
        const how = e.clamped ? (up ? 'won’t go any higher!' : 'won’t go any lower!') : Math.abs(e.delta) >= 2 ? (up ? 'rose sharply!' : 'harshly fell!') : up ? 'rose!' : 'fell!';
        log(`${cap(name(e.target))}’s ${STAT_WORD[e.stat]} ${how}`, tone(e.target, up));
        advance(STAGE_MS, 'stage');
        break;
      }
      case 'weatherSet':
        push({ at: t, k: 'weather', kind: e.kind });
        if (opens && e.source === null && e.turns === 0 && e.kind !== 'none') {
          push({ at: t, k: 'log', text: WEATHER_TEXT[e.kind].tick, tone: 'neutral' });
          break;
        }
        if (e.kind !== 'none') {
          push({ at: t, k: 'vfx', id: `weather_${e.kind}`, from: null, to: null, ms: WEATHER_MS, type: 'Normal' });
          push({ at: t, k: 'sfx', id: `weather_${e.kind}`, at3d: null });
          // Phase D7: the zone's ambient weather (source null, turns 0) is already there, not newly set
          log(e.source === null && e.turns === 0 ? WEATHER_TEXT[e.kind].tick : WEATHER_TEXT[e.kind].set);
        } else {
          log('The weather cleared.');
        }
        advance(WEATHER_MS, 'other');
        break;
      case 'hall':
        if (e.cue === 'hit' && HALL_LEADS.has(e.rule)) break;       // it played with the move
        hall(e);
        break;
      case 'weatherTick':
        if (e.kind !== 'none') {
          push({ at: t, k: 'vfx', id: `weather_${e.kind}`, from: null, to: null, ms: WEATHER_MS, type: 'Normal' });
          log(WEATHER_TEXT[e.kind].tick);
        } else {
          log('The weather is calm.');
        }
        advance(STATUS_MS * 0.6, 'status');
        break;
      case 'weatherEnd':
        push({ at: t, k: 'weather', kind: 'none' });
        log(e.kind !== 'none' ? WEATHER_TEXT[e.kind].end : 'The weather cleared.');
        advance(WEATHER_MS * 0.5, 'other');
        break;
      case 'trapped':
        push({ at: t, k: 'vfx', id: 'trap', from: e.source, to: e.target, ms: STATUS_MS, type: typeOf(e.source) });
        log(`${cap(name(e.target))} was trapped!`, tone(e.target, false));
        advance(STATUS_MS, 'status');
        break;
      case 'trapEnd':
        log(`${cap(name(e.target))} was freed from the trap!`, tone(e.target, true));
        advance(STATUS_MS * 0.4, 'status');
        break;
      case 'itemUsed':
        flush();
        log(e.who.side === seat ? `You used a ${itemName(e.item)}.` : `${cap(name(e.who))}’s trainer used a ${itemName(e.item)}.`);
        push({ at: t, k: 'pose', who: e.who, pose: 'windup' });
        advance(300, 'status');
        break;
      case 'heldItemTrigger':
        push({ at: t, k: 'flash', who: e.who, color: '#fff3b0', ms: 180 });
        log(`${cap(name(e.who))}’s ${itemName(e.item)} activated!`);
        advance(STATUS_MS * 0.6, 'status');
        break;
      case 'faint': {
        flush();
        // doubles: the core reports whoever lies on a position nobody can fill again every turn; it falls once
        if (field !== null && down.has(key(e.who))) break;
        const drained = hpEnd.get(key(e.who)) ?? t;
        if (drained > t) t = drained;
        push({ at: t, k: 'pose', who: e.who, pose: 'faint' });
        down.add(key(e.who));
        push({ at: t, k: 'vfx', id: 'faint', from: e.who, to: e.who, ms: KO_HOLD, type: typeOf(e.who) });
        push({ at: t, k: 'camera', shot: 'ko', ms: KO_HOLD });
        push({ at: t, k: 'sfx', id: 'voice:faint', at3d: e.who });
        push({ at: t, k: 'sfx', id: 'faint', at3d: e.who });
        push({ at: t, k: 'log', text: `${cap(name(e.who))} fainted!`, tone: tone(e.who, false) });
        lastLog = t;
        advance(KO_HOLD, 'fixed');
        break;
      }
      case 'switchRequired':
        // a computer has chosen already: a second of waiting for it was a second in which nothing happened
        if (e.side === seat) log('Choose your next creature.');
        else if (ctx.foeChooses !== false) log('The opponent is choosing…');
        break;
      case 'catchThrow': {
        flush();
        catchTarget = e.target;
        shakesSeen = 0;
        log(`You threw ${/^[aeiou]/i.test(itemName(e.orb)) ? 'an' : 'a'} ${itemName(e.orb)}!`);
        // the stage draws the orb from the other side's trainer, and its effects (render "Battle catch")
        push({ at: t, k: 'orb', phase: 'throw', n: 0, who: e.target, orb: e.orb, ms: ORB_THROW, pullMs: ORB_PULL });
        push({ at: t, k: 'camera', shot: 'throw', ms: ORB_THROW + ORB_PULL + ORB_SHAKE });
        push({ at: t, k: 'sfx', id: 'orb_throw', at3d: e.target });
        advance(ORB_THROW, 'fixed');
        struckAt = t;
        push({ at: t, k: 'sfx', id: 'orb_pull', at3d: e.target });
        push({ at: t + ORB_PULL * ORB_LANDS, k: 'sfx', id: 'orb_land', at3d: e.target });
        push({ at: t, k: 'pose', who: e.target, pose: 'exit' });
        advance(ORB_PULL, 'fixed');
        break;
      }
      case 'catchShake':
        if (shakesSeen > 0) advance(ORB_GAP[Math.min(shakesSeen, ORB_GAP.length) - 1]!, 'fixed');
        shakesSeen += 1;
        push({ at: t, k: 'orb', phase: 'shake', n: e.n, who: catchTarget, orb: '', ms: ORB_SHAKE, pullMs: 0 });
        push({ at: t, k: 'sfx', id: 'orb_shake', at3d: catchTarget });
        advance(ORB_SHAKE, 'fixed');
        break;
      case 'catchResult':
        advance(ORB_BREATH[Math.min(shakesSeen, ORB_BREATH.length - 1)]!, 'fixed');
        if (!reduced) push({ at: struckAt, k: 'catchBeat', ms: t - struckAt + (e.caught ? ORB_CAUGHT : ORB_BREAK) });
        push({ at: t, k: 'orb', phase: e.caught ? 'catch' : 'break', n: e.shakes, who: e.target, orb: '', ms: e.caught ? ORB_CAUGHT : ORB_BREAK, pullMs: 0 });
        push({ at: t, k: 'sfx', id: e.caught ? 'orb_catch' : 'orb_break', at3d: e.target });
        if (!e.caught) push({ at: t, k: 'pose', who: e.target, pose: 'enter' });
        push({ at: t + (e.caught ? ORB_CLICK + CALL_MS[1] : CALL_MS[0]), k: 'sfx', id: e.caught ? 'voice:glad' : 'voice:call', at3d: e.target });
        if (e.caught) advance(ORB_CLICK, 'fixed');
        push({ at: t, k: 'log', text: e.caught ? `Gotcha! ${cap(name(e.target))} was caught!` : BROKE_FREE[shakesSeen] ?? BROKE_FREE[0]!, tone: e.caught ? 'good' : 'bad' });
        lastLog = t;
        advance(e.caught ? ORB_CAUGHT - ORB_CLICK : ORB_BREAK, 'fixed');
        break;
      case 'fled': {
        flush();
        const who: Ref = { side: e.side, slot: active[e.side] };
        push({ at: t, k: 'pose', who, pose: 'exit' });
        log(e.side === seat ? 'Got away safely!' : `${cap(name(who))} fled!`);
        advance(SWITCH_OUT_MS, 'other');
        break;
      }
      case 'forfeit':
        flush();
        log(e.side === seat ? 'You forfeited the battle.' : 'The opponent forfeited.', e.side === seat ? 'bad' : 'good');
        break;
      case 'expGain':
        // the bench learns too (core `TeamExp`): one line for all of them, not one each
        if (standsOn(e.who)) log(`${cap(name(e.who))} gained ${e.amount} EXP.`, 'good');
        else if (!benchLearned) {
          benchLearned = true;
          log('The rest of the team learned from it too.', 'good');
        }
        break;
      case 'levelUp':
        if (!standsOn(e.who)) {
          if (!benchGrew) {
            benchGrew = true;
            log(`On the bench: ${benchLevels(events, standsOn, (r) => cap(name(r)))}.`, 'good');
          }
          break;
        }
        push({ at: t, k: 'vfx', id: 'stat_up', from: e.who, to: e.who, ms: STAGE_MS, type: typeOf(e.who) });
        push({ at: t, k: 'pose', who: e.who, pose: 'celebrate' });
        push({ at: t, k: 'sfx', id: 'ui_levelup', at3d: null });
        log(`${cap(name(e.who))} grew to level ${e.level}!`, 'good');
        advance(STAGE_MS, 'stage');
        break;
      case 'learnMove':
        log(`${cap(name(e.who))} wants to learn ${e.move}.`, 'good');
        break;
      case 'evolveReady':
        log(`${cap(name(e.who))} is ready to evolve!`, 'good');
        break;
      case 'honor':
        // the honor ledger (dustcub's line): one line, no time of its own
        log(`${cap(name(e.who))}'s honor ${e.delta > 0 ? 'rose' : 'fell'} (${e.honorAfter > 0 ? '+' : ''}${e.honorAfter}): ${HONOR_REASON[e.reason]}`, tone(e.who, e.delta > 0));
        break;
      case 'turnEnd':
        flush();
        if (field !== null) {
          posesOf(0, 'idle');
          posesOf(1, 'idle');
          break;
        }
        idleActives();
        break;
      case 'battleEnd': {
        flush();
        const o = e.outcome;
        if (o.winner === 'caught') {
          push({ at: t, k: 'pose', who: { side: seat, slot: active[seat] }, pose: 'celebrate' });
        } else if (o.winner === 'fled') {
          push({ at: t, k: 'camera', shot: 'wide', ms: 600 });
        } else if (o.winner === 'draw') {
          log('The battle ended in a draw.');
        } else {
          if (field !== null) posesOf(o.winner, 'celebrate');
          else push({ at: t, k: 'pose', who: { side: o.winner, slot: active[o.winner] }, pose: 'celebrate' });
          if (ctx.playerName !== undefined) log(`${ctx.playerName(o.winner)} won the battle!`);
          else log(o.winner === seat ? 'You won the battle!' : 'You lost the battle…', o.winner === seat ? 'good' : 'bad');
          if (ctx.boss !== undefined && !reduced && o.winner === seat) {
            push({ at: t, k: 'boss', beat: 'finish', ms: bossMs('finish') });
            advance(bossMs('finish'), 'fixed');
          } else if (ctx.winShot === true && !reduced && o.winner === seat) {
            push({ at: t, k: 'boss', beat: 'win', ms: bossMs('win') });
            advance(bossMs('win'), 'fixed');
          }
        }
        break;
      }
      default: {
        const never: never = e;
        void never;
      }
    }
  }
  flush();
  // the last log line keeps its dwell before the timeline releases input
  const tail = lastLog + dwell * scaleOf('dwell');
  if (t < tail) t = tail;
  push({ at: t, k: 'inputLock', locked: false });
  push({ at: t, k: 'end' });
  // stable sort by `at`; a cry that would come after the end comes with it
  const indexed = frames.map((f, i) => ({ f: f.at > t ? { ...f, at: t } : f, i }));
  indexed.sort((a, b) => a.f.at - b.f.at || a.i - b.i);
  const sorted = indexed.map((x) => x.f);
  return { frames: sorted, durationMs: t + realExtra(sorted) };
}

/**
 * §20.5.1. Builds at full timing; above TURN_BUDGET solves the compression factors (spec group first, floor 0.5×,
 * then the unprotected rest) so the result fits whenever the protected time allows.
 */
export function buildTimeline(events: readonly BattleEvent[], ctx: TimelineCtx): Timeline {
  let tl = build(events, ctx, 1, 1);
  // a staged sequence is time the turn's own beats do not pay for
  let budget = TURN_BUDGET;
  for (const f of tl.frames) budget += f.k === 'faceoff' ? FACEOFF_LAND_MS : f.k === 'bond' ? BOND_TOTAL_MS - BOND_BURST_MS : f.k === 'sendOut' || f.k === 'boss' ? f.ms : f.k === 'hall' ? Math.min(f.ms, 700) : 0;
  if (tl.durationMs <= budget) return tl;
  let fSpec = 1;
  for (let i = 0; i < 6 && tl.durationMs > budget && fSpec > COMPRESS_FLOOR; i++) {
    fSpec = Math.max(COMPRESS_FLOOR, fSpec * (budget / tl.durationMs) - 0.01);
    tl = build(events, ctx, fSpec, 1);
  }
  let fOther = 1;
  for (let i = 0; i < 6 && tl.durationMs > budget && fOther > COMPRESS_FLOOR; i++) {
    fOther = Math.max(COMPRESS_FLOOR, fOther * (budget / tl.durationMs) - 0.01);
    tl = build(events, ctx, COMPRESS_FLOOR, fOther);
  }
  return tl;
}

/** VFX ids a timeline (or a preview's events) uses — `stage.prewarm` input (§20.5.5 preview rule 1). */
export function vfxIdsIn(tl: Timeline): string[] {
  const out: string[] = [];
  for (const f of tl.frames) if (f.k === 'vfx' && !out.includes(f.id)) out.push(f.id);
  return out;
}
