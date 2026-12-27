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
  roots: { name: 'Healing roots', rule: 'From its 2nd turn on the field, an Ewamon that stays in heals 1/16 of its HP every turn. A Fire hit burns the roots, and then it has to start again.' },
  forge: { name: 'The hot forge', rule: 'A Fire hit adds 1 heat, a Water hit takes 1 away. At 3 heat there is harsh sun for 3 turns: Fire hits harder, Water weaker. A Water hit ends the sun.' },
  tide: { name: 'High and low tide', rule: 'The water comes in after 2 turns and stays for 2 turns. While it is in, Water moves hit harder and Fire moves hit weaker. Then it goes out again.' },
  coils: { name: 'A strong hit every third turn', rule: 'The coils are full on every 3rd turn. The first hit that lands in that turn does 50% more damage, whoever makes it.' },
  wall: { name: 'Behind a wall', rule: 'Each side starts behind a wall of 4 layers. While it stands, every hit does 33% less damage. A hit breaks 1 layer, a super effective hit breaks 2.' },
  dark: { name: 'The lights go out', rule: 'Two turns of light, two turns of dark. In the dark, moves miss more often, except from Ghost and Dark types. A Fire, Electric, Fairy or Cosmic hit brings the light back.' },
  anvil: { name: 'Hits make you tougher', rule: 'An Ewamon that takes a hit and is still standing gets a higher Defense, up to +2. It loses that when it switches out.' },
  wind: { name: 'Wind from behind', rule: 'The wind makes one side 50% faster. It changes sides every 2 turns. You have it first.' },
  ledger: { name: 'Never the same move twice', rule: 'If a side uses the same move as last time, that hit does 40% less damage. So pick a different move every turn.' },
  count: { name: 'Help for whoever is behind', rule: 'At the end of every turn, the side that has lost more Ewamon heals 1/12 of its HP.' },
  echo: { name: 'The same type again', rule: 'A hit of the same type as the last hit in this battle does 30% more damage, whoever made it. Kirei tells you her next move, and it is always true.' },
  hold: { name: 'One last chance', rule: "Each side's last Ewamon survives the first hit that would knock it out. It stays at 1 HP, once." },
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
  h('verdant_gym', ROOTS, 'In my gym, an Ewamon that stays on the field for two turns starts to heal a little every turn. Mine too! Fire moves stop it.'),
  h('blaze_gym', FORGE, 'Every Fire hit makes my forge hotter. After three hits, all Fire moves get stronger for three turns! Water moves cool it down.'),
  h('tidal_gym', TIDE, 'After two turns the sea comes in, and Water moves hit harder. Two turns later it goes out again. Plan for that.'),
  h('volt_gym', COILS, 'See those three coils? Every third turn they are full, and the first hit in that turn does fifty per cent more damage! So be quick!'),
  h('stone_gym', WALL, 'We each get a stone wall, so hits do less damage at first. Break my wall down. Super effective moves break it twice as fast.'),
  h('phantom_gym', DARK, 'After two turns the lights go out, and it is harder to hit anything. Fire, Electric, Fairy and Cosmic moves bring the light back.'),
  h('iron_gym', ANVIL, 'In this hall, every hit that an Ewamon survives makes its Defense higher. The same goes for mine. So hit hard and finish quickly.'),
  h('draco_gym', WIND, 'The wind changes sides every two turns. Whoever has it from behind is much faster. You get it first.'),
  h('veil', LEDGER, 'There is one rule here. If you use the same move twice in a row, it does less damage the second time. That goes for me, too.'),
  h('aurelia', COUNT, 'Whoever has lost more Ewamon is healed a little every turn. That goes for both of us, so it is fair.'),
  h('kirei', ECHO, 'I will always tell you my next move. Also, a hit of the same type as the last hit does more damage. Use that well.'),
  h('zeon', ROOTS, "This room uses the rules of the gyms you already know. With every new Ewamon I send out, the rule changes!", {
    hall: { rule: ROOTS, phases: HELD },
    name: 'A new rule every time',
    rule: 'Every Ewamon that Zeon sends out brings its own rule. You know most of them from the gyms you have already been in.',
  }),
];
