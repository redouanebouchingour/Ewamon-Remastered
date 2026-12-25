/**
 * The hall rule of every league trainer (core `hall.ts`): the one twist that belongs to who they are and where they stand.
 * The rule binds both sides alike; the player can use it as well as they can.
 *
 * `rule` is the rule in plain words, exact in its numbers (the HUD shows it before and during the fight; `halls.test.ts`
 * holds the numbers in it against `hall`). `say` is the leader telling you, after their `pre` lines. The Champion's room
 * has no rule of its own: it takes on the halls already climbed, one per creature he sends out, and `hold` is what is
 * left when they are gone.
 *
 * The numbers are balanced against the simulated climb (`climb-sim.test.ts`, `first-hour-sim.test.ts`): change one, run both.
 */
import type { HallPhase, HallRule } from '@ewa/core';
import type { LeagueHall } from '../types';

const ROOTS: HallRule = { kind: 'roots', after: 2, den: 16 };
const FORGE: HallRule = { kind: 'forge', heat: 3, turns: 3 };
const TIDE: HallRule = { kind: 'tide', ebb: 2, flood: 2 };
const COILS: HallRule = { kind: 'coils', every: 3, pct: 150 };
const WALL: HallRule = { kind: 'wall', courses: 4, pct: 33 };
const DARK: HallRule = { kind: 'dark', lit: 2, dark: 2, pct: 75 };
const ANVIL: HallRule = { kind: 'anvil', cap: 2 };
const WIND: HallRule = { kind: 'wind', every: 2, pct: 150 };
const LEDGER: HallRule = { kind: 'ledger', pct: 60 };
const COUNT: HallRule = { kind: 'count', den: 12 };
const ECHO: HallRule = { kind: 'echo', pct: 130 };
const HOLD: HallRule = { kind: 'hold' };

/** What each rule says, wherever it is in force (the Champion's room reads the same lines). */
export const HALL_RULE_TEXT: Readonly<Record<HallRule['kind'], { readonly name: string; readonly rule: string }>> = {
  roots: { name: 'Roots that hold', rule: 'From its 2nd turn on the field, a creature that stays in mends 1/16 of its HP a turn. A Fire hit burns its roots off.' },
  forge: { name: 'The forge runs hot', rule: 'Every Fire hit heats the forge, every Water hit cools it. At 3 it flares: harsh sun for 3 turns. A Water hit puts it out.' },
  tide: { name: 'Two turns out, two turns in', rule: 'The tide comes in after 2 turns and stays for 2: rain, so Water hits harder and Fire weaker. Then it goes out again.' },
  coils: { name: 'Every third turn', rule: 'On every 3rd turn the coils are charged. The first creature to land a hit that turn does 50% more damage with it.' },
  wall: { name: 'The wall', rule: 'Each side stands behind a wall of 4 courses that takes 33% of every hit. A hit breaks 1 course, a super effective hit 2.' },
  dark: { name: 'Lights out', rule: 'Two turns of light, two turns of dark. In the dark, only Ghost and Dark creatures aim well. A Fire, Electric, Fairy or Cosmic hit brings the light back.' },
  anvil: { name: 'Tempered', rule: 'Whoever takes a hit and still stands is tempered: Defense rises, up to +2. Switching out loses it.' },
  wind: { name: 'The wind off the Ascent', rule: 'The wind stands behind one side, which is 50% faster for it. It swings round every 2 turns. You have it first.' },
  ledger: { name: 'A line is written once', rule: 'A side that uses the same move twice running has it struck through: that hit does 40% less damage.' },
  count: { name: 'The count of what is left', rule: 'At the end of every turn, the side that has lost more creatures mends 1/12 of its HP.' },
  echo: { name: 'Read aloud', rule: 'A hit of the same type as the last hit in this room does 30% more damage. Kirei reads her next move aloud, and it is true.' },
  hold: { name: 'Hold', rule: 'Each side has one last hold: its last creature stands at 1 HP, once.' },
};

/** The Champion's room, by the creature he has out. The order he sends them in is the order you climbed. */
const HELD: readonly HallPhase[] = [
  { species: 'florasage', rule: ROOTS },
  { species: 'blizzraak', rule: DARK },
  { species: 'rexaloft', rule: WIND },
  { species: 'abyssrake', rule: TIDE },
  { species: 'pyrothal', rule: FORGE },
  { species: 'zenryu', rule: HOLD },
];

const h = (leagueId: string, rule: HallRule, say: string, more: Partial<LeagueHall> = {}): LeagueHall => ({ leagueId, hall: { rule }, ...HALL_RULE_TEXT[rule.kind], say, ...more });

export const LEAGUE_HALLS: readonly LeagueHall[] = [
  h('verdant_gym', ROOTS, 'Stand still for two turns and the grove takes you in. It mends a sixteenth of you a turn. Mine too. Fire burns it off.'),
  h('blaze_gym', FORGE, 'Three good flames and the forge flares for three turns. Yours count as much as mine, thank you. If you brought water, throw it on.'),
  h('tidal_gym', TIDE, 'Two turns dry, two turns under. I did not write the timetable. I only own the boat.'),
  h('volt_gym', COILS, 'Three coils, one a turn. On the third, whoever lands first hits half as hard again. That is me, ninety, no, ninety-one per cent of the time.'),
  h('stone_gym', WALL, 'You get a wall. I get a wall. Four courses each. Put your hand on the seam. Hit that and two come down at once.'),
  h('phantom_gym', DARK, 'Sit a moment. You have two turns of candles, and then they put them out. They like it dark. Anything of yours that makes light will do.'),
  h('iron_gym', ANVIL, 'A blow you stand through makes you harder. Two blows, twice as hard. The same goes for mine. Strike to finish.'),
  h('draco_gym', WIND, 'The wind off the Ascent will stand behind you for two turns, and then behind me. You will want to know which it is.'),
  h('veil', LEDGER, 'A line is written once. Write it twice and I strike out four tenths of it.'),
  h('aurelia', COUNT, 'I mend whoever has lost more. One twelfth a turn. I have not found a fairer way to count.'),
  h('kirei', ECHO, 'I will read you my next move before I make it. It will be true. A type said twice in here is three tenths louder.'),
  h('zeon', ROOTS, 'I kept a few of the rooms you came through. The last one is mine.', {
    hall: { rule: ROOTS, phases: HELD },
    name: 'Everything he holds',
    rule: 'With every creature Zeon sends out, the room takes on the rule of a hall you came through.',
  }),
];
