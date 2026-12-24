/**
 * Hall rules: the one twist a leader's hall adds to a battle (`CreateBattleOpts.hall`, `BattleState.hall`). A rule is data
 * with its own numbers, binds both sides alike, and reads nothing but the battle: core stays without content, and the
 * client's preview runs the same bytes as the server. A battle without a hall never enters this module's bodies, draws
 * the same random numbers and keeps its exact state shape (the fuzz digests).
 *
 * No rule here draws a random number of its own. Every change it makes shows as a `hall` event beside the ordinary
 * `heal` / `statStage` / `weatherSet` it causes, so the timeline can stage it.
 *
 *   roots   a creature that stands its ground is taken in by the roots and mends every turn; a Fire hit burns them off
 *   forge   Fire hits heat the forge, Water hits cool it; at full heat it flares (harsh sun), and Water puts it out
 *   tide    the tide comes in and goes out on a clock; high water is rain
 *   coils   every nth turn the coils are charged: the first creature to land a hit that turn takes the charge
 *   wall    each side fights behind a wall that takes part of every hit until its courses are gone (super effective: two)
 *   dark    the light goes and comes on a clock; in the dark moves miss more, except those of Ghost and Dark creatures;
 *           a Fire, Electric, Fairy or Cosmic hit brings the light back
 *   anvil   whoever takes a hit and still stands is tempered: Defense up, to a cap
 *   wind    the wind stands behind one side, which is faster for it, and swings round on a clock
 *   ledger  a side that writes the same move twice running has it struck through: that hit is weaker
 *   count   the side that has lost more creatures mends at the end of each turn
 *   echo    a hit of the same type as the last one landed in the hall rings louder
 *   hold    each side's last creature holds on at 1 HP, once
 */
import { at, changeStage, emit, healBattler, isAlive } from './engine';
import type { Ctx, MBattler, MState } from './engine';
import { formTypes } from './forms';
import type { BattleState, Battler, ContentIndex, Effectiveness, HallCue, HallOpts, HallRule, HallState, MoveDef, Ref, TypeName } from './types';

export type MHallState = { rule: HallRule; clock: number; marks: [number, number]; last: [string | null, string | null]; phases?: HallState['phases'] };

const SIDES: readonly (0 | 1)[] = [0, 1];
const LIGHT: readonly TypeName[] = ['Fire', 'Electric', 'Fairy', 'Cosmic'];

/** A rule's state as it takes force: `clock` and `marks` mean what its row in `hallEndOfTurn` says. */
function fresh(rule: HallRule): MHallState {
  return { rule, clock: 0, marks: rule.kind === 'wall' ? [rule.courses, rule.courses] : [0, 0], last: [null, null] };
}

/** The hall's state for a new battle: the rule of the foe's lead when the hall has phases, else its own. */
export function openHall(o: HallOpts, lead: string): MHallState {
  const phase = o.phases?.find((p) => p.species === lead);
  const st = fresh(phase === undefined ? o.rule : phase.rule);
  if (o.phases !== undefined) st.phases = o.phases;
  return st;
}

export function cloneHall(h: HallState): MHallState {
  const out: MHallState = { rule: h.rule, clock: h.clock, marks: [h.marks[0], h.marks[1]], last: [h.last[0], h.last[1]] };
  if (h.phases !== undefined) out.phases = h.phases;
  return out;
}

function cue(ctx: Ctx, c: HallCue, n = 0, side: 0 | 1 | null = null, who: Ref | null = null): void {
  emit(ctx, { t: 'hall', rule: ctx.st.hall!.rule.kind, cue: c, n, side, who });
}

/** Announces the rule in force (after the ambient weather, before the first switch-ins). */
export function announceHall(ctx: Ctx): void {
  if (ctx.st.hall !== undefined) cue(ctx, 'open');
}

function clearWeather(ctx: Ctx): void {
  const kind = ctx.st.field.weather.kind;
  if (kind === 'none') return;
  ctx.st.field.weather = { kind: 'none', turns: 0 };
  emit(ctx, { t: 'weatherEnd', kind });
}

/**
 * A creature took its place on `side`. Its roots start over; and where the hall changes with the leader's creatures
 * (`phases`), the rule of the one that came in takes force with fresh counters and a clear sky.
 */
export function hallEntered(ctx: Ctx, side: 0 | 1, slot: number): void {
  const h = ctx.st.hall;
  if (h === undefined) return;
  if (h.rule.kind === 'roots') h.marks[side] = 0;
  if (side !== 1 || h.phases === undefined) return;
  const species = ctx.st.sides[1].party[slot]!.creature.speciesId;
  const next = h.phases.find((p) => p.species === species);
  if (next === undefined || next.rule === h.rule || next.rule.kind === h.rule.kind) return;
  ctx.st.hall = { ...fresh(next.rule), phases: h.phases };
  clearWeather(ctx);
  cue(ctx, 'open');
}

// ─── moves ──────────────────────────────────────────────────────────────────

/** The side writes `move` in the ledger; true when it is the line it wrote last. */
export function hallWrites(ctx: Ctx, who: Ref, move: string): boolean {
  const h = ctx.st.hall;
  if (h === undefined || h.rule.kind !== 'ledger') return false;
  const again = h.last[who.side] === move;
  h.last[who.side] = move;
  h.marks[who.side] = 1;
  if (!again) cue(ctx, 'step', 0, who.side, who);
  return again;
}

function isDark(h: HallState | MHallState): boolean {
  return h.rule.kind === 'dark' && h.marks[0] === 1;
}

/** The move as it is aimed: less sure in the dark, unless its user is at home there. */
export function hallAim(hall: HallState | MHallState | undefined, b: Battler | MBattler, move: MoveDef, content: ContentIndex): MoveDef {
  if (hall === undefined || !isDark(hall) || hall.rule.kind !== 'dark' || move.accuracy === null || move.target !== 'foe') return move;
  const types = formTypes(content.species(b.creature.speciesId), b);
  if (types.indexOf('Ghost') !== -1 || types.indexOf('Dark') !== -1) return move;
  return { ...move, accuracy: Math.floor((move.accuracy * hall.rule.pct) / 100) };
}

/** What the hall makes of a hit of `move` by `who`, in percent (100: nothing). `again`: `hallWrites`' answer. */
export function hallPower(ctx: Ctx, who: Ref, move: MoveDef, again: boolean): number {
  const h = ctx.st.hall;
  if (h === undefined || move.power <= 0) return 100;
  const r = h.rule;
  if (r.kind === 'coils' && h.marks[0] === 1) {
    h.marks[0] = 0;
    cue(ctx, 'hit', r.pct, who.side, who);
    return r.pct;
  }
  if (r.kind === 'ledger' && again) {
    cue(ctx, 'hit', r.pct, who.side, who);
    return r.pct;
  }
  if (r.kind === 'echo' && h.last[0] === move.type) {
    cue(ctx, 'hit', r.pct, who.side, who);
    return r.pct;
  }
  return 100;
}

/** `amount` as it lands on `target` (percent `pct`, then the wall before it); a hit stays a hit (at least 1). */
export function hallHit(ctx: Ctx, target: Ref, amount: number, pct: number): number {
  const h = ctx.st.hall;
  if (h === undefined) return amount;
  let x = Math.floor((amount * pct) / 100);
  if (h.rule.kind === 'wall' && h.marks[target.side] > 0) x = Math.floor((x * (100 - h.rule.pct)) / 100);
  return Math.max(1, x);
}

/** After one hit has landed on `target`: the wall it went through loses its courses. */
export function hallAfterHit(ctx: Ctx, target: Ref, effectiveness: Effectiveness): void {
  const h = ctx.st.hall;
  if (h === undefined || h.rule.kind !== 'wall' || h.marks[target.side] <= 0) return;
  h.marks[target.side] = Math.max(0, h.marks[target.side] - (effectiveness >= 2 ? 2 : 1));
  cue(ctx, 'hit', h.marks[target.side], target.side);
}

/** After a damaging move has done `dealt` to `target`: heat, light, roots, temper and echo. */
export function hallAfterMove(ctx: Ctx, who: Ref, target: Ref, move: MoveDef, dealt: number): void {
  const h = ctx.st.hall;
  if (h === undefined || dealt <= 0 || move.power <= 0) return;
  const r = h.rule;
  switch (r.kind) {
    case 'roots':
      if (move.type === 'Fire' && h.marks[target.side] > 0) {
        const held = h.marks[target.side] >= r.after;
        h.marks[target.side] = 0;
        if (held) cue(ctx, 'off', 0, target.side, target);
      }
      return;
    case 'forge': {
      const lit = ctx.st.field.weather.kind === 'sun';
      if (move.type === 'Fire' && !lit) {
        h.clock = Math.min(r.heat, h.clock + 1);
        cue(ctx, 'step', h.clock, null, who);
      } else if (move.type === 'Water') {
        if (lit) {
          clearWeather(ctx);
          h.clock = 0;
          cue(ctx, 'off', 0, null, who);
        } else if (h.clock > 0) {
          h.clock -= 1;
          cue(ctx, 'step', h.clock, null, who);
        }
      }
      return;
    }
    case 'dark':
      if (h.marks[0] === 1 && LIGHT.indexOf(move.type) !== -1) {
        h.marks[0] = 0;
        h.clock = -1;                       // the turn it came back in does not count
        cue(ctx, 'off', r.lit, null, who);
      }
      return;
    case 'anvil': {
      const b = at(ctx, target);
      if (who.side === target.side || !isAlive(b) || b.stages.def >= r.cap) return;
      cue(ctx, 'hit', b.stages.def + 1, target.side, target);
      changeStage(ctx, target, 'def', 1, null, 'hall');
      return;
    }
    case 'echo':
      if (h.last[0] !== move.type) {
        h.last[0] = move.type;
        cue(ctx, 'step', 0, null, who);
      }
      return;
    default:
  }
}

/** How much of `dealt` the battler at `target` really loses: a side's last creature holds on at 1 HP, once. */
export function hallHolds(ctx: Ctx, target: Ref, dealt: number): number {
  const h = ctx.st.hall;
  if (h === undefined || h.rule.kind !== 'hold' || h.marks[target.side] === 1) return dealt;
  const party = ctx.st.sides[target.side].party;
  const hp = party[target.slot]!.creature.hp;
  if (dealt < hp || hp <= 1) return dealt;
  for (let i = 0; i < party.length; i++) if (i !== target.slot && isAlive(party[i]!)) return dealt;
  h.marks[target.side] = 1;
  return hp - 1;
}

/** `hold`'s cue, once the hit that should have been the last is on record. */
export function announceHold(ctx: Ctx, target: Ref): void {
  cue(ctx, 'hit', 1, target.side, target);
}

// ─── the clock ──────────────────────────────────────────────────────────────

/** The wind behind `side` (percent of its speed; 100 without one). */
export function hallSpeed(st: MState | BattleState, side: 0 | 1): number {
  const h = st.hall;
  return h !== undefined && h.rule.kind === 'wind' && h.marks[0] === side ? h.rule.pct : 100;
}

function mends(ctx: Ctx, who: Ref, den: number): void {
  const b = at(ctx, who);
  if (isAlive(b) && b.creature.hp < b.maxHp) healBattler(ctx, who, Math.max(1, Math.floor(b.maxHp / den)), 'hall', null);
}

/** A two-state clock: `off` turns of one, `on` turns of the other. `marks[0]`: which; `clock`: turns spent in it. */
function swing(ctx: Ctx, h: MHallState, off: number, on: number): 'on' | 'off' | null {
  h.clock += 1;
  const span = h.marks[0] === 1 ? on : off;
  if (h.clock < span) {
    cue(ctx, 'step', span - h.clock);
    return null;
  }
  h.clock = 0;
  h.marks[0] = h.marks[0] === 1 ? 0 : 1;
  return h.marks[0] === 1 ? 'on' : 'off';
}

/** The hall's own end of turn, after the weather's countdown (what it sets lasts its full turns) and before the faint checks. A fight that is decided moves it no further. */
export function hallEndOfTurn(ctx: Ctx, field: readonly Ref[]): void {
  const h = ctx.st.hall;
  if (h === undefined || ctx.st.sides.some((s) => s.party.every((b) => b.creature.hp <= 0))) return;
  const r = h.rule;
  switch (r.kind) {
    case 'roots':
      // marks: the turns a side's creatures have stood without a change
      for (let i = 0; i < SIDES.length; i++) {
        const side = SIDES[i]!;
        const held = h.marks[side] >= r.after;
        h.marks[side] = Math.min(r.after, h.marks[side] + 1);
        if (h.marks[side] < r.after) continue;
        for (let j = 0; j < field.length; j++) {
          const who = field[j]!;
          if (who.side !== side || !isAlive(at(ctx, who))) continue;
          if (!held) cue(ctx, 'on', r.after, side, who);
          mends(ctx, who, r.den);
        }
      }
      return;
    case 'forge':
      // clock: the heat
      if (h.clock >= r.heat) {
        h.clock = 0;
        ctx.st.field.weather = { kind: 'sun', turns: r.turns };
        cue(ctx, 'on', r.turns);
        emit(ctx, { t: 'weatherSet', kind: 'sun', turns: r.turns, source: null });
      }
      return;
    case 'tide': {
      const to = swing(ctx, h, r.ebb, r.flood);
      if (to === 'on') {
        ctx.st.field.weather = { kind: 'rain', turns: 0 };
        cue(ctx, 'on', r.flood);
        emit(ctx, { t: 'weatherSet', kind: 'rain', turns: 0, source: null });
      } else if (to === 'off') {
        cue(ctx, 'off', r.ebb);
        if (ctx.st.field.weather.kind === 'rain') clearWeather(ctx);
      }
      return;
    }
    case 'coils':
      // clock: the coils lit; marks[0]: they are charged for the coming turn (a charge nobody took goes to ground)
      h.clock = h.marks[0] === 1 || h.clock >= r.every - 1 ? 0 : h.clock + 1;
      h.marks[0] = 0;
      if (h.clock === r.every - 1) {
        h.marks[0] = 1;
        cue(ctx, 'on', h.clock);
      } else cue(ctx, 'step', h.clock);
      return;
    case 'dark': {
      const to = swing(ctx, h, r.lit, r.dark);
      if (to !== null) cue(ctx, to, to === 'on' ? r.dark : r.lit);
      return;
    }
    case 'wind': {
      const to = swing(ctx, h, r.every, r.every);
      if (to !== null) cue(ctx, 'on', r.every, h.marks[0] === 1 ? 1 : 0);
      return;
    }
    case 'count': {
      const lost = SIDES.map((s) => ctx.st.sides[s].party.reduce((n, b) => n + (isAlive(b) ? 0 : 1), 0));
      if (lost[0] === lost[1]) return;
      const side: 0 | 1 = lost[0]! > lost[1]! ? 0 : 1;
      let said = false;
      for (let j = 0; j < field.length; j++) {
        const b = at(ctx, field[j]!);
        if (field[j]!.side !== side || !isAlive(b) || b.creature.hp >= b.maxHp) continue;
        if (!said) cue(ctx, 'hit', Math.abs(lost[0]! - lost[1]!), side);
        said = true;
        mends(ctx, field[j]!, r.den);
      }
      return;
    }
    default:
  }
}

// ─── the NPC's eye ──────────────────────────────────────────────────────────

/**
 * What the hall makes of `move` for the battler `b` of `side`, in percent of its expected damage: a struck line, an
 * echo, an aim in the dark. The deterministic NPC policy weighs its moves with it (and so may any other chooser).
 */
export function hallScore(state: BattleState, side: 0 | 1, b: Battler, slotMove: string, move: MoveDef, content: ContentIndex): number {
  const h = state.hall;
  if (h === undefined || move.power <= 0) return 100;
  if (h.rule.kind === 'ledger') return h.last[side] === slotMove ? h.rule.pct : 100;
  if (h.rule.kind === 'echo') return h.last[0] === move.type ? h.rule.pct : 100;
  if (h.rule.kind === 'dark') return hallAim(h, b, move, content) === move ? 100 : h.rule.pct;
  return 100;
}

/** Whether party index `slot` of `side` stands where the roots have taken hold. */
export function rootedAt(state: BattleState, side: 0 | 1, slot: number): boolean {
  const h = state.hall;
  if (h === undefined || h.rule.kind !== 'roots') return false;
  const s = state.sides[side];
  const stands = s.actives === undefined ? s.active === slot : s.actives[0] === slot || s.actives[1] === slot;
  return h.marks[side] >= h.rule.after && stands && s.party[slot]!.creature.hp > 0;
}
