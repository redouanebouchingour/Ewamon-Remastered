/**
 * A leader's hall rule as the player reads it (core `hall.ts`, content `data/halls.ts`): the gauge over the arena and the
 * lines of the battle log. Pure: from the battle state and its events; nothing here decides a number.
 */
import { HALL_RULE_TEXT, leagueHall, towerFoe, towerRuleText } from '@ewa/content';
import { chooseNpcAction, createRng } from '@ewa/core';
import type { BattleEvent, BattleState, ContentIndex } from '@ewa/core';

/** How long the timeline gives a hall's cue before the next beat (ms). */
export const HALL_MS = { open: 700, on: 1000, off: 700, step: 0, hit: 420 } as const;
/** The rules whose cue comes before the hit it changes: the charge runs into the one who strikes. */
export const HALL_LEADS: ReadonlySet<string> = new Set(['coils', 'ledger', 'echo']);

export interface HallGaugeView {
  /** the rule's name and the rule in plain words */
  readonly name: string;
  readonly rule: string;
  /** a row of `pips`, `lit` of them on; 0 pips: words only */
  readonly pips: number;
  readonly lit: number;
  /** where it stands now, in a few words */
  readonly now: string;
  /** the hall's turn is on: charged, flooded, dark, flaring, struck */
  readonly hot: boolean;
}

const turns = (n: number): string => `${n} turn${n === 1 ? '' : 's'}`;

/** What the foe is about to do, read off the battle itself (Kirei says hers aloud). Null when it is not theirs to choose. */
export function readAloud(st: BattleState, seat: 0 | 1, content: ContentIndex): string | null {
  const side = (seat === 0 ? 1 : 0) as 0 | 1;
  if (st.ended !== null || st.slots === 2 || st.sides[side].kind !== 'npc' || st.sides[0].mustSwitch || st.sides[1].mustSwitch) return null;
  const a = chooseNpcAction(st, side, content, createRng(st.rng));
  return a.kind === 'move' ? a.move : null;
}

/** The gauge of the hall `st` is fought in; null where there is none. */
export function hallGauge(st: BattleState, seat: 0 | 1, content: ContentIndex): HallGaugeView | null {
  const h = st.hall;
  if (h === undefined) return null;
  const r = h.rule;
  const far = (seat === 0 ? 1 : 0) as 0 | 1;
  // the same rule on a floor of the battle tower: nobody there is Kirei
  const tower = towerFoe(st.sides[far].trainerId ?? '') !== null;
  const text = tower && r.kind !== 'hold' ? towerRuleText(r.kind) : HALL_RULE_TEXT[r.kind];
  const out = (pips: number, lit: number, now: string, hot = false): HallGaugeView => ({ name: text.name, rule: text.rule, pips, lit, now, hot });
  switch (r.kind) {
    case 'roots': {
      const mine = h.marks[seat];
      const theirs = h.marks[far] >= r.after;
      const you = mine >= r.after ? 'You are rooted' : `Rooted in ${turns(r.after - mine)}`;
      return out(r.after, mine, theirs ? `${you}, and so are they` : you, mine >= r.after);
    }
    case 'forge': {
      const sun = st.field.weather.kind === 'sun';
      return sun ? out(r.heat, r.heat, `Very hot: ${turns(st.field.weather.turns)} left`, true) : out(r.heat, h.clock, h.clock === 0 ? 'Cold' : `Heat ${h.clock} of ${r.heat}`);
    }
    case 'tide': {
      const high = h.marks[0] === 1;
      const span = high ? r.flood : r.ebb;
      return out(span, h.clock, high ? `High water: ${turns(span - h.clock)} left` : `Comes in after ${turns(span - h.clock)}`, high);
    }
    case 'coils': {
      const on = h.marks[0] === 1;
      return out(r.every, on ? r.every : h.clock + 1, on ? 'Charged: the first hit takes it' : `Charged in ${turns(r.every - 1 - h.clock)}`, on);
    }
    case 'wall':
      return out(r.courses, h.marks[seat], `Your wall ${h.marks[seat]}, theirs ${h.marks[far]}`, h.marks[0] === 0 || h.marks[1] === 0);
    case 'dark': {
      const on = h.marks[0] === 1;
      const span = on ? r.dark : r.lit;
      return out(span, Math.max(0, h.clock), on ? `Dark: ${turns(span - h.clock)} left` : `Light for ${turns(span - h.clock)}`, on);
    }
    case 'anvil': {
      const def = (side: 0 | 1): number => Math.max(0, Math.min(r.cap, st.sides[side].party[st.sides[side].active]?.stages.def ?? 0));
      return out(r.cap, def(seat), `Your Defense +${def(seat)}, theirs +${def(far)}`, def(seat) >= r.cap);
    }
    case 'wind': {
      const mine = h.marks[0] === seat;
      return out(r.every, r.every - h.clock, `With ${mine ? 'you' : 'them'} for ${turns(r.every - h.clock)}`, mine);
    }
    case 'ledger': {
      const line = h.last[seat];
      return out(0, 0, line === null ? 'No move used yet' : `Your last move: ${line}`);
    }
    case 'count': {
      const lost = (side: 0 | 1): number => st.sides[side].party.filter((b) => b.creature.hp <= 0).length;
      const [m, t] = [lost(seat), lost(far)];
      return out(0, 0, m === t ? `Even: ${m} lost each` : m > t ? `You lost ${m}, they lost ${t}: yours heals` : `They lost ${t}, you lost ${m}: theirs heals`, m > t);
    }
    case 'echo': {
      const next = readAloud(st, seat, content);
      const ring = h.last[0] === null ? 'No hit yet' : `Last hit: ${h.last[0]}`;
      return out(0, 0, next === null ? ring : `${ring}. ${tower ? 'Their' : 'Her'} next: ${next}`);
    }
    case 'hold':
      return out(0, 0, `${h.marks[seat] === 1 ? 'You have used it' : 'You can still use it'}, ${h.marks[far] === 1 ? 'they have used it' : 'they can still use it'}`, h.marks[seat] === 0);
  }
}

/** The leader's own words for the rule, before a first fight (null: no league trainer). */
export function hallSay(leagueId: string): string | null {
  return leagueHall(leagueId)?.say ?? null;
}

type HallEvent = Extract<BattleEvent, { t: 'hall' }>;

/** The log line of a hall cue (null: the gauge and the picture say it). `who`: the creature's name, capitalised; `mine`: `e.side` is the viewer's. */
export function hallLine(e: HallEvent, who: string, mine: boolean): string | null {
  switch (e.rule) {
    case 'roots':
      return e.cue === 'open' ? 'Roots start to grow under the ring.' : e.cue === 'on' ? `${who} is rooted: it heals a little every turn while it stays in.` : e.cue === 'off' ? `${who}’s roots burned away!` : null;
    case 'forge':
      return e.cue === 'open' ? 'The forge is cold. Fire moves heat it up.' : e.cue === 'on' ? 'The forge is burning hot! Harsh sun!' : e.cue === 'off' ? `${who} put the forge out!` : e.cue === 'step' && e.n > 0 ? `The forge gets hotter: ${e.n}.` : null;
    case 'tide':
      return e.cue === 'open' ? 'The water is out. It comes back in a few turns.' : e.cue === 'on' ? 'The water comes in! Water moves are stronger now.' : e.cue === 'off' ? 'The water goes out again.' : e.n === 1 ? 'The water is coming closer.' : null;
    case 'coils':
      return e.cue === 'open' ? 'The first coil lights.' : e.cue === 'on' ? 'All three coils are charged! The first hit is much stronger.' : e.cue === 'hit' ? `${who} used all that power!` : null;
    case 'wall':
      return e.cue === 'open' ? 'Both sides stand behind a stone wall.' : e.cue === 'hit' && e.n === 0 ? `${mine ? 'Your' : 'Their'} wall comes down!` : null;
    case 'dark':
      return e.cue === 'on' ? 'The lights go out!' : e.cue === 'off' ? (e.who === null ? 'The candles light again.' : `${who} lit the candles!`) : null;
    case 'anvil':
      return e.cue === 'open' ? 'Whoever takes a hit here and stays standing gets a better Defense.' : e.cue === 'hit' ? `${who} took the hit and got tougher!` : null;
    case 'wind':
      return e.cue === 'open' ? 'The wind makes the challenger faster.' : e.cue === 'on' ? `The wind turns! Now it makes ${mine ? 'you' : 'them'} faster.` : null;
    case 'ledger':
      return e.cue === 'open' ? 'Do not use the same move twice in a row here.' : e.cue === 'hit' ? 'The same move twice in a row! It does less damage.' : null;
    case 'count':
      return e.cue === 'open' ? 'The side with fewer Ewamon left heals a little every turn.' : e.cue === 'hit' ? `${mine ? 'You have' : 'They have'} fewer Ewamon left, so ${mine ? 'yours' : 'theirs'} heals a little.` : null;
    case 'echo':
      return e.cue === 'open' ? 'A second hit of the same type is stronger in here.' : e.cue === 'hit' ? 'The same type twice! It hits harder!' : null;
    case 'hold':
      return e.cue === 'open' ? 'The last Ewamon of each side can survive one hit with 1 HP.' : e.cue === 'hit' ? `${who} holds on!` : null;
  }
}

/** The sound of a hall cue (null: silent). */
export function hallSfx(e: Pick<HallEvent, 'rule' | 'cue' | 'n'>): string | null {
  const on = (id: string | null, off: string | null, hit: string | null, step: string | null = null): string | null => (e.cue === 'on' ? id : e.cue === 'off' ? off : e.cue === 'hit' ? hit : e.cue === 'step' ? step : null);
  switch (e.rule) {
    case 'roots': return on('hall_roots', 'move_fire', null);
    case 'forge': return on('hall_forge', 'hall_quench', null, e.n > 0 ? 'move_fire' : null);
    case 'tide': return on('hall_tide_in', 'hall_tide_out', null, e.n === 1 ? 'splash' : null);
    case 'coils': return on('hall_charge', null, 'hall_discharge', e.n > 0 ? 'hall_charge' : null);
    case 'wall': return on(null, null, e.n === 0 ? 'hall_wall_fall' : 'hall_wall_hit');
    case 'dark': return on('hall_dark', 'hall_candles', null);
    case 'anvil': return on(null, null, 'hall_anvil');
    case 'wind': return on('hall_wind', null, null);
    case 'ledger': return on(null, null, 'hall_ledger');
    case 'count': return on(null, null, 'hall_count');
    case 'echo': return on(null, null, 'hall_echo');
    case 'hold': return on(null, null, 'hall_hold');
  }
}

/** Every sound a hall can ask for (the boot check against the audio manifest). */
export const HALL_SFX: readonly string[] = [
  'hall_roots', 'hall_forge', 'hall_quench', 'hall_tide_in', 'hall_tide_out', 'hall_charge', 'hall_discharge', 'hall_wall_hit', 'hall_wall_fall', 'hall_dark', 'hall_candles', 'hall_anvil', 'hall_wind',
  'hall_ledger', 'hall_count', 'hall_echo', 'hall_hold', 'hall_turn', 'move_fire', 'splash',
];
