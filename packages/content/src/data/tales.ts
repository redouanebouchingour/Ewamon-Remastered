/**
 * Side stories (2026-12-25, SPEC §3.35): six small ones between the third badge and the Champion. Each is one person who wants something, a turn, and
 * something that is different afterwards for as long as the save lives.
 *
 * A layer of its own, like `windRound.ts`: nothing here is read by the plan, the sculpt or the heightfield, no gate, beat or league row reads a flag
 * of it, and nobody in it blocks the way. A story is a chain of `TaleStep`s, each written once by the server when the player does it; who stands where
 * (`TALE_POSTS`) and who says what (`TALE_TALK`) follow from the flags. The rules are pure functions in `../tales.ts`.
 *
 * `{partner}` in a line is the player's own Ewamon in front (its nickname when it has one).
 */
import type { QuestDef, ZoneId } from '../types';
import { LINE_FLAGS } from './nightLine';

export interface TaleStep {
  readonly flag: string;
  /** the journal's line for it */
  readonly label: string;
  /** the guide's line and its note */
  readonly guide: readonly [string, string];
  /** where it is taken: a post of this file or an `NpcDef` */
  readonly at: string;
  readonly zoneId: ZoneId;
}

export interface TaleDef {
  readonly id: string;
  readonly title: string;
  readonly summary: string;
  readonly zoneId: ZoneId;
  readonly act: 1 | 2 | 3;
  /** flags before anybody begins it */
  readonly need: readonly string[];
  readonly steps: readonly TaleStep[];
  readonly money: number;
  readonly items: Readonly<Record<string, number>>;
  /** the last word in the journal */
  readonly done: string;
}

/** Somebody or something of a story, in the open air. `spot`: a place with nothing on it but a prompt. */
export interface TalePost {
  readonly id: string;
  /** the same person elsewhere on: walks there when the player is by (`via`: round what stands between) */
  readonly who?: string;
  readonly kind: 'person' | 'creature' | 'thing' | 'spot';
  readonly zoneId: ZoneId;
  /** who the dialogue box says is talking */
  readonly name: string;
  /** the prompt: "<verb> <target>"; null = nothing to press */
  readonly prompt: readonly [string, string] | null;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  /** a person's look, a creature's species, a thing's kind (render `TaleThing`) */
  readonly model: string;
  readonly pose?: 'bench' | 'sit';
  readonly need: readonly string[];
  readonly not: readonly string[];
  /** there only after dark */
  readonly night?: true;
  readonly via?: readonly (readonly [number, number])[];
  /** heard from this far (m), again after this long (s) */
  readonly call?: readonly [m: number, everyS: number, line: string];
}

/** Something somebody says at one point of a story; `sets` is the step it takes. The first row that fits speaks. */
export interface TaleTalk {
  readonly at: string;
  readonly need: readonly string[];
  readonly not: readonly string[];
  readonly sets: string | null;
  /** nothing is asked of the player but to stay where they are this long (s); what they notice meanwhile, at these seconds */
  readonly still?: { readonly s: number; readonly notice: readonly (readonly [number, string])[]; readonly broke: string };
  readonly lines: readonly string[];
}

const f = (tale: string, step: string): string => `tale:${tale}:${step}`;

export const TALE_FLAGS = Object.freeze({
  overWarned: f('over', 'warned'), overStopped: f('over', 'stopped'), overFound: f('over', 'found'), overTaught: f('over', 'taught'),
  minuteAsked: f('minute', 'asked'), minuteRead: f('minute', 'read'), minuteHers: f('minute', 'hers'), minuteLeft: f('minute', 'left'),
  lunchSeen: f('lunch', 'seen'), lunchCook: f('lunch', 'cook'), lunchBench: f('lunch', 'bench'), lunchShared: f('lunch', 'shared'),
  teaAsked: f('tea', 'asked'), teaSat: f('tea', 'sat'), teaPoured: f('tea', 'poured'),
  siegeHalt: f('siege', 'halt'), siegeWashing: f('siege', 'washing'), siegeTuesday: f('siege', 'tuesday'), siegeSigned: f('siege', 'signed'),
  queueJoined: f('queue', 'joined'), queueMiddle: f('queue', 'middle'), queueFront: f('queue', 'front'), queueWindow: f('queue', 'window'),
});
const F = TALE_FLAGS;
export const TALE_FLAG_IDS: readonly string[] = Object.freeze(Object.values(F).sort());

export const TALES: readonly TaleDef[] = Object.freeze<TaleDef[]>([
  {
    id: 'tale_over_here', title: 'Over Here', zoneId: 'tide_route', act: 1, need: ['badge:ember'],
    summary: 'Somebody calls from the water off Tide Route, every night, in the same words. The marsh-warden has been out eleven times.',
    steps: [
      { flag: F.overWarned, label: 'Hear what keeps the marsh-warden up', guide: ['The marsh-warden has not slept', 'ask what is out there'], at: 'tide_route.marsh_warden', zoneId: 'tide_route' },
      { flag: F.overStopped, label: 'Answer the voice, after dark, by the boards', guide: ['Somebody calling, after dark', 'by the boards, where the water is deep'], at: 'tale:over.shore', zoneId: 'tide_route' },
      { flag: F.overFound, label: 'Look where your partner is looking', guide: ['Something in the reeds', 'your partner has seen it'], at: 'tale:over.murmink', zoneId: 'tide_route' },
      { flag: F.overTaught, label: 'Tell the marsh-warden who it is', guide: ['The marsh-warden', 'tell them who has been calling'], at: 'tide_route.marsh_warden', zoneId: 'tide_route' },
    ],
    money: 2500, items: { dusk_orb: 3, superpotion: 2 },
    done: 'It says good evening now. Everybody says it back.',
  },
  {
    id: 'tale_same_minute', title: 'The Same Minute', zoneId: 'stormrook', act: 1, need: ['badge:current'],
    summary: 'Every storm, every clock in Stormrook loses a minute. The clockmaker would like to know who has them.',
    steps: [
      { flag: F.minuteAsked, label: 'Hear the clockmaker out', guide: ['The clockmaker is missing something', 'nineteen of them'], at: 'tale:minute.clockmaker', zoneId: 'stormrook' },
      { flag: F.minuteRead, label: 'Read the clock by the coil tower', guide: ['The clock by the coil tower', 'see how slow it is'], at: 'tale:minute.tower', zoneId: 'stormrook' },
      { flag: F.minuteHers, label: 'Find the one clock that runs fast', guide: ['A clock that is ahead', 'by a house on the west side'], at: 'tale:minute.wife', zoneId: 'stormrook' },
      { flag: F.minuteLeft, label: 'Tell the clockmaker where they went', guide: ['The clockmaker', 'you know who has the minutes'], at: 'tale:minute.clockmaker', zoneId: 'stormrook' },
    ],
    money: 2500, items: { hyper_potion: 2, crest_orb: 4 },
    done: 'Stormrook is nineteen minutes slow, on purpose, and has put up a sign.',
  },
  {
    id: 'tale_two_lunches', title: 'Two Lunches', zoneId: 'marrowdig', act: 2, need: ['badge:circuit'],
    summary: 'A caldermole sits at the pithead in Marrowdig with a lunch tin, and looks at everybody who comes up.',
    steps: [
      { flag: F.lunchSeen, label: 'Look at the caldermole by the pithead', guide: ['A caldermole with a lunch tin', 'it is waiting for somebody'], at: 'tale:lunch.mole', zoneId: 'marrowdig' },
      { flag: F.lunchCook, label: 'Ask the pit cook about the sandwich', guide: ['The pit cook', 'the sandwich in the tin is fresh'], at: 'tale:lunch.cook', zoneId: 'marrowdig' },
      { flag: F.lunchBench, label: 'Ask who sits on the end bench', guide: ['The end bench', 'the second lunch goes there'], at: 'tale:lunch.wat_bench', zoneId: 'marrowdig' },
      { flag: F.lunchShared, label: 'Go with him to the pithead', guide: ['The pithead', 'he is walking over'], at: 'tale:lunch.wat_pit', zoneId: 'marrowdig' },
    ],
    money: 3500, items: { rarecandy: 1, superpotion: 3 },
    done: 'Two lunches a day still leave the pit kitchen. Now the cook knows who the other one is for.',
  },
  {
    id: 'tale_tea_for_two', title: 'Tea for Two', zoneId: 'vesperveil', act: 2, need: ['badge:fault'],
    summary: 'An old woman in Vesperveil lays the table for two, and has asked you to come and do nothing.',
    steps: [
      { flag: F.teaAsked, label: 'Stop at the table laid for two', guide: ['A table laid for two', 'she says you look thin'], at: 'tale:tea.gran', zoneId: 'vesperveil' },
      { flag: F.teaSat, label: 'Sit down, and do nothing', guide: ['A step to sit on', 'sit still. That is all of it'], at: 'tale:tea.step', zoneId: 'vesperveil' },
      { flag: F.teaPoured, label: 'Ask her who he was', guide: ['The old woman', 'ask her who drank the tea'], at: 'tale:tea.gran', zoneId: 'vesperveil' },
    ],
    money: 3500, items: { phantom_orb: 4, full_heal: 2 },
    done: 'There is a third cup on the table now. It goes cold, and she does not mind.',
  },
  {
    id: 'tale_quiet_siege', title: 'The Quiet Siege', zoneId: 'siege_route', act: 2, need: ['siege_held'],
    summary: 'One man in a tent on Siege Route has been besieging Forgewall all his life. He thinks he may have won.',
    steps: [
      { flag: F.siegeHalt, label: 'Stop for the man with the tent', guide: ['A man, besieging', 'he has a question about a white flag'], at: 'tale:siege.hob', zoneId: 'siege_route' },
      { flag: F.siegeWashing, label: 'Ask Quartermaster Anvard about the surrender', guide: ['Quartermaster Anvard', 'ask about the white flag'], at: 'forgewall.quartermaster', zoneId: 'forgewall' },
      { flag: F.siegeTuesday, label: 'Take the answer back to the tent', guide: ['The besieger', 'tell him what the flag was'], at: 'tale:siege.hob', zoneId: 'siege_route' },
      { flag: F.siegeSigned, label: 'Bring Quartermaster Anvard his terms', guide: ['Quartermaster Anvard', 'there are terms'], at: 'forgewall.quartermaster', zoneId: 'forgewall' },
    ],
    money: 5000, items: { mythos_orb: 1, max_potion: 2 },
    done: 'Forgewall is under siege, except on Tuesdays. Both sides signed.',
  },
  {
    id: 'tale_the_queue', title: 'The Queue', zoneId: 'solenne', act: 3, need: ['badge:ascend', 'act3_started'],
    summary: 'There is a queue on the square in Solenne. It is a good queue. Nobody in it knows what it is for.',
    steps: [
      { flag: F.queueJoined, label: 'Join the queue on the square', guide: ['A queue', 'it seems to be going well'], at: 'tale:queue.last', zoneId: 'solenne' },
      { flag: F.queueMiddle, label: 'Ask further up', guide: ['The middle of the queue', 'somebody must know'], at: 'tale:queue.middle', zoneId: 'solenne' },
      { flag: F.queueFront, label: 'Ask at the front', guide: ['The front of the queue', 'she was here first'], at: 'tale:queue.front', zoneId: 'solenne' },
      { flag: F.queueWindow, label: 'Find something for the front of it', guide: ['The Clerk of the Hall', 'he has the opposite problem'], at: 'solenne.clerk_of_hall', zoneId: 'solenne' },
    ],
    money: 6000, items: { rarecandy: 2, mythos_orb: 1 },
    done: 'People in Solenne queue to read the ledger now. Forty-one years it lay there, and it only wanted a queue.',
  },
]);

const post = (id: string, kind: TalePost['kind'], zoneId: ZoneId, name: string, prompt: TalePost['prompt'], x: number, z: number, yaw: number, model: string, extra: Partial<TalePost> = {}): TalePost =>
  ({ id: `tale:${id}`, kind, zoneId, name, prompt, x, z, yaw, model, need: [], not: [], ...extra });

const S = Math.PI; // facing north (-z); 0 faces south, π/2 east

/** Who and what stands about. Order is the order of worth on a weak machine. */
export const TALE_POSTS: readonly TalePost[] = Object.freeze([
  // Over Here
  post('over.shore', 'spot', 'tide_route', 'A voice', ['Answer', 'the voice'], 14, -40, S, '', { need: [F.overWarned], not: [F.overStopped], night: true, call: [34, 24, "'Over here. I'm over here. Please.'"] }),
  post('over.murmink', 'creature', 'tide_route', 'In the reeds', ['Look at', 'what is in the reeds'], 9, -45, 0.7, 'murmink', { need: [F.overStopped], not: [F.overTaught] }),
  post('over.greeter', 'creature', 'tide_route', 'The murmink', ['Say good evening to', 'the murmink'], 14, -40, 0.2, 'murmink', { need: [F.overTaught], night: true, call: [22, 90, "'Good evening. Mind the third board.'"] }),
  // The Same Minute
  post('minute.clockmaker', 'person', 'stormrook', 'The clockmaker', ['Talk to', 'the clockmaker'], 17, 4, -1.9, 'kimono_male:v2'),
  post('minute.bench', 'thing', 'stormrook', 'A clock with its back off', null, 15.7, 5.2, -1.9, 'clock'),
  post('minute.town', 'thing', 'stormrook', 'The town clock', null, -2.6, 4.4, 0.35, 'clock'),
  post('minute.tower', 'spot', 'stormrook', 'The clock by the coil tower', ['Read', 'the clock by the coil tower'], -2.3, 5.4, S, '', { need: [F.minuteAsked] }),
  post('minute.wife', 'person', 'stormrook', 'A woman at her door', ['Talk to', 'a woman at her door'], -16.5, -11.5, 1.2, 'old_classy_female:v3'),
  post('minute.hers', 'thing', 'stormrook', 'Her clock', null, -17, -13, 1.2, 'clock'),
  post('minute.sign', 'thing', 'stormrook', 'A new sign', ['Read', 'a new sign'], 13.6, 3.2, -1.2, 'sign', { need: [F.minuteLeft] }),
  // Two Lunches
  post('lunch.mole', 'creature', 'marrowdig', 'The caldermole', ['Look at', 'the caldermole'], 8, -3, -1.2, 'caldermole'),
  post('lunch.tin', 'thing', 'marrowdig', 'A lunch tin', null, 6.9, -2.1, -1.1, 'tin'),
  post('lunch.cook', 'person', 'marrowdig', 'The pit cook', ['Talk to', 'the pit cook'], -2.6, 6.4, S, 'old_classy_female:v2'),
  post('lunch.wat_bench', 'person', 'marrowdig', 'A retired digger', ['Talk to', 'a retired digger'], -12.3, 1.6, 0, 'viking_male:v1', { who: 'wat', pose: 'bench', not: [F.lunchBench] }),
  post('lunch.wat_pit', 'person', 'marrowdig', 'Wat, a digger', ['Talk to', 'Wat'], 8.2, -1.2, -1.3, 'viking_male:v1', { who: 'wat', pose: 'sit', need: [F.lunchBench], via: [[-7, 6.2], [7.5, 6.2], [9.6, 0.6]] }),
  // Tea for Two
  post('tea.gran', 'person', 'vesperveil', "Somebody's grandmother", ['Talk to', "somebody's grandmother"], -17, -5, 0.3, 'old_classy_female:v4'),
  post('tea.table', 'thing', 'vesperveil', 'A table laid for two', null, -17, -3.8, 0.2, 'tea2', { not: [F.teaPoured] }),
  post('tea.table3', 'thing', 'vesperveil', 'A table laid for three', null, -17, -3.8, 0.2, 'tea3', { need: [F.teaPoured] }),
  post('tea.chair', 'thing', 'vesperveil', 'His chair', null, -17.2, -2.4, S + 0.1, 'chair'),
  post('tea.step', 'spot', 'vesperveil', 'The table', ['Sit down', 'and do nothing'], -15.2, -3.2, -1.2, '', { need: [F.teaAsked], not: [F.teaSat] }),
  // The Quiet Siege
  post('siege.hob', 'person', 'siege_route', 'Hob Tarrant, besieger', ['Talk to', 'a man, besieging'], -80, 7, -1.7, 'old_classy_male:v1', { need: ['siege_held'], not: [F.siegeSigned] }),
  post('siege.tent', 'thing', 'siege_route', "The besieger's tent", null, -77.4, 9.4, -1.4, 'tent', { need: ['siege_held'] }),
  post('siege.note', 'thing', 'siege_route', 'A note on a stick', ['Read', 'a note on a stick'], -80, 7, -1.7, 'sign', { need: [F.siegeSigned] }),
  post('siege.guest', 'person', 'forgewall', 'Hob Tarrant, besieger', ['Talk to', 'Hob Tarrant'], 2.4, 7.6, -0.9, 'old_classy_male:v1', { need: [F.siegeSigned], not: [F.queueWindow] }),
  post('siege.sign', 'thing', 'forgewall', 'The board by the gate', ['Read', 'the board by the gate'], -5, 6, 0.3, 'sign', { need: [F.siegeSigned] }),
  // The Queue
  post('queue.front', 'person', 'solenne', 'A woman with one good shoe', ['Talk to', 'the woman at the front'], 8, -9.6, S, 'casual_female:v3', { need: ['act3_started'] }),
  post('queue.middle', 'person', 'solenne', 'A lady with a basket', ['Talk to', 'a lady with a basket'], 8.1, -8.2, S, 'old_classy_female:v2', { need: ['act3_started'] }),
  post('queue.second', 'person', 'solenne', 'A man who heard it from her', ['Talk to', 'a man in the queue'], 7.9, -6.8, S, 'casual_male:v1', { need: ['act3_started'] }),
  post('queue.last', 'person', 'solenne', 'The end of the queue', ['Join', 'the queue'], 8, -5.4, S, 'cowboy_male:v3', { need: ['act3_started'] }),
  // once the queue has a book at its end, the besieger comes to look himself up
  post('queue.hob', 'person', 'solenne', 'Hob Tarrant, besieger', ['Talk to', 'Hob Tarrant'], 8.1, -4, S, 'old_classy_male:v1', { need: [F.queueWindow, F.siegeSigned] }),
  post('queue.book', 'thing', 'solenne', 'The ledger', ['Read', 'the ledger'], 8, -11, 0, 'book', { need: [F.queueWindow] }),
]);

const say = (at: string, need: readonly string[], not: readonly string[], sets: string | null, lines: readonly string[], still?: TaleTalk['still']): TaleTalk =>
  ({ at, need, not, sets, lines, ...(still !== undefined ? { still } : {}) });

/** The first row that fits speaks: later in the story stands higher. For an `NpcDef` these go before their quest and other lines. */
export const TALE_TALK: readonly TaleTalk[] = Object.freeze([
  // ── Over Here ──────────────────────────────────────────────────────────────
  say('tide_route.marsh_warden', [F.overTaught], [], null, [
    "'Good evening.' That's all I taught it. It took one night. It says it to everybody, and they say it back.",
    'Lin came out from the bakery to hear. She laughed till she had to hold the rail. Then she said it back too.',
  ]),
  say('tide_route.marsh_warden', [F.overFound], [F.overTaught], F.overTaught, [
    "A murmink. They live up by Hollow Road, by the dozen. That one must have come down on a reed-cart. ...What does it say? All of it?",
    "That's my sister Lin. Nine winters ago she went off the boards at night, and I found her by that voice. She has the bakery in Saltmourn now.",
    "It was sitting in the reeds and it heard her. Somebody said those words, and somebody came. So it says those words.",
    "Nine years it's been asking for company, and I've been running past it with a rope. I'll go out tonight and teach it something kinder.",
  ]),
  say('tide_route.marsh_warden', [F.overWarned], [F.overFound], null, [
    'After dark, by the boards, where the water goes deep. If yours stops, you stop. They hear things we only listen to.',
  ]),
  say('tide_route.marsh_warden', [], [F.overWarned], F.overWarned, [
    "You're off to Stormrook? Go by day, then. After dark there's a woman calling, off the boards. 'Over here. I'm over here. Please.'",
    "I've gone out to her eleven nights, with a rope. There's nobody there, and the next call is always a little further out.",
    "I nearly went in, the last time. My slushpup lay down on my feet and wouldn't get off. So if you must go, don't you walk in front.",
  ]),
  say('tale:over.shore', [F.overWarned], [F.overStopped], F.overStopped, [
    "'Over here,' somebody calls, across the black water. 'I'm over here. Please.' It is a woman, and she is very cold.",
    'You take one step. {partner} is standing in front of you before your foot is down, and will not be moved.',
    "'Over here. I'm over here. Please.' The same breath, in the same place. Nobody shivers twice exactly alike.",
    '{partner} is not looking at the water at all. {partner} is looking at the reeds, a little way along the shore. At something small.',
  ]),
  say('tale:over.murmink', [F.overStopped], [F.overFound], F.overFound, [
    'A murmink, behind three stalks of reed. It thinks they are enough. It looks at you, and at {partner}, and it opens its mouth.',
    "'Over here,' says a woman's voice. 'I'm over here. Please.'",
    'Then it waits, with very wide eyes, to see whether that was right.',
  ]),
  say('tale:over.murmink', [F.overFound], [F.overTaught], null, ["'Please,' it says, a bit quieter. {partner} has sat down next to it."]),
  say('tale:over.greeter', [F.overTaught], [], null, ["'Good evening,' it says, in the marsh-warden's voice, with the marsh-warden's cough. 'Mind the third board.'"]),

  // ── The Same Minute ────────────────────────────────────────────────────────
  say('tale:minute.clockmaker', [F.minuteLeft], [], null, [
    "Nineteen slow, and nobody's to mend it. I turned away a customer this morning. I've never felt so useful.",
    'When it thunders I shut the shop and go and stand with her. You lose a minute. You get used to it.',
  ]),
  say('tale:minute.clockmaker', [F.minuteHers], [F.minuteLeft], F.minuteLeft, [
    "Nineteen fast. Hers. And she stands there in every one of them, looking up at a pole.",
    "I know where I am, in a storm. I'm at the window, looking at the same pole. So's the baker. So's the whole street.",
    "Nobody watches a clock till he's down. We all let go of that minute at once, and she's the one still holding it.",
    "Well, she can keep it. I'll go round and stop them all from being mended. There ought to be a sign.",
  ]),
  say('tale:minute.clockmaker', [F.minuteAsked], [F.minuteHers], null, ["Start with the coil tower. Then the houses. If everybody's lost nineteen, somebody's nineteen up."]),
  say('tale:minute.clockmaker', [], [F.minuteAsked], F.minuteAsked, [
    'Every storm, every clock in Stormrook loses a minute. All of them the same minute. Nineteen storms, so that makes nineteen.',
    "I've had seven of them open on this bench. Nothing's broken. They just weren't there for it.",
    "A minute's a thing, same as a spoon. If it's not here it's somewhere. Have a look at the clocks for me? I've stopped trusting mine.",
  ]),
  say('tale:minute.tower', [F.minuteAsked], [F.minuteRead], F.minuteRead, [
    "The town clock, by the coil tower. Nineteen minutes slow. Somebody has chalked 'NO IT ISN'T' underneath, and somebody else 'YES IT IS'.",
  ]),
  say('tale:minute.tower', [F.minuteRead], [], null, ["Nineteen minutes slow. A third hand has added: 'ask at the house on the west side'."]),
  say('tale:minute.wife', [F.minuteLeft, LINE_FLAGS.lit], [], null, [
    "The lamps are back on, this side. He says he can see me from up there now. So he waves, with the hand that's for holding on.",
  ]),
  say('tale:minute.wife', [F.minuteLeft], [], null, [
    'There were a dozen of them on my step in the last storm. With soup. He came down and thought somebody had died.',
  ]),
  say('tale:minute.wife', [F.minuteHers], [F.minuteLeft], null, ["Tell him they can have them back. I've kept them nice."]),
  say('tale:minute.wife', [F.minuteRead], [F.minuteHers], F.minuteHers, [
    "Slow? No, love, mine's fast. It gets a minute every storm. I thought it was being friendly.",
    'My husband is the night linesman. When it thunders, he climbs. I come out here and look up till he is down.',
    "It's the longest minute there is, that one. I did wonder how it all fitted in.",
    "Oh. They're not everybody's, are they? Do they want them back?",
  ]),
  say('tale:minute.wife', [], [F.minuteRead], null, ["I'm not doing anything. I'm looking at that pole. It's a habit."]),
  say('tale:minute.sign', [F.minuteLeft], [], null, ['STORMROOK IS NINETEEN MINUTES SLOW. Please do not mend it. They are with Mrs Harrow, and she needs them.']),

  // ── Two Lunches ────────────────────────────────────────────────────────────
  say('tale:lunch.mole', [F.lunchShared], [], null, ['It has moved over, so that there is room for a third. It looks at {partner}, and pushes the tin an inch.']),
  say('tale:lunch.mole', [F.lunchSeen], [F.lunchShared], null, ['It looks up when you come. It is polite about it. You are not who it meant.']),
  say('tale:lunch.mole', [], [F.lunchSeen], F.lunchSeen, [
    'A caldermole, by the winding-gear, with a dented lunch tin between its paws. It is hungry, and it is not eating.',
    'The lift comes up. It looks at every face that gets out. Then it looks at the shaft again.',
    'There is half a sandwich in the tin. Cheese and onion. The bread is this morning\'s.',
  ]),
  say('tale:lunch.cook', [F.lunchShared], [], null, ["Two lunches for the pithead. I've put more onion in. One of them asked and one of them licked the hatch."]),
  say('tale:lunch.cook', [F.lunchCook], [F.lunchShared], null, ["The end bench. You'll see him, he's the one sat with his back to it. He says he can't look."]),
  say('tale:lunch.cook', [F.lunchSeen], [F.lunchCook], F.lunchCook, [
    "Three years it's come up with the shift, and sat there till the last man's gone home. It won't take stew off me. I've tried stew.",
    "That's my bread, yes. Two lunches for the end bench, every morning. He eats the one and asks me who the other's for.",
    "And I can't tell him. My hands just make two. So he gives it to the mole, because he's a kind man, and the mole won't eat till...",
    '...No. You ask him. I only do lunch.',
  ]),
  say('tale:lunch.cook', [], [F.lunchSeen], null, ["Stew's on. It's been on since spring. You just keep adding."]),
  say('tale:lunch.wat_bench', [F.lunchCook], [F.lunchBench], F.lunchBench, [
    "The mole? I sit with my back to it. It breaks my heart. Whoever it's waiting for can't even be bothered to come. I'd box his ears.",
    'Good tin, mind. I had one just like it. It got that dent in the lid when I dropped it on... when I...',
    '...',
    "Has it got room on that side? Only my knees are bad. I'd be a while getting there. Would you go with me?",
  ]),
  say('tale:lunch.wat_bench', [], [F.lunchBench], null, ["All my working life underground. Now I sit and look at the sky. That mole's behind me again, isn't it? I can't look. Poor thing."]),
  say('tale:lunch.wat_pit', [F.lunchBench], [F.lunchShared], F.lunchShared, [
    "I was one of the sixty-one. They got us out, and something had to go for it. I'd thought it was only props and lamps I'd lost.",
    "I don't know its name. I'd like to tell you it came back to me just now. It didn't.",
    "But it's gone and opened the tin. Look. Half each. It's done this before.",
    "Right. I'm Wat. You'd better start from the beginning with me.",
  ]),
  say('tale:lunch.wat_pit', [F.lunchShared, F.overTaught], [], null, [
    "A postman with wet feet brought a bun, all the way from Saltmourn. 'For whoever is waiting', it said on the bag.",
    'We had half each. It ate the bag as well. I think it can read.',
  ]),
  say('tale:lunch.wat_pit', [F.lunchShared], [], null, [
    "It showed me where it sleeps. I showed it my kitchen. It went straight to the drawer with the good cheese. So I suppose we've met.",
    "I still don't know what I called it. It answers to 'you daft thing'. We both think that might have been it.",
  ]),

  // ── Tea for Two ────────────────────────────────────────────────────────────
  say('tale:tea.gran', [F.teaPoured], [], null, ["That one's yours, with the chip. It goes cold, and I don't mind. Next time you're thin, sit."]),
  say('tale:tea.gran', [F.teaSat], [F.teaPoured], F.teaPoured, [
    "There. He's finished it. He never finishes it. He must have liked you.",
    "My husband? Goodness, no. I never married. I haven't the faintest idea who he is.",
    "He came in out of the rain one night and stood there, so politely, by the door. You can't leave a person standing.",
    "That was fourteen years ago. I've told him all about you, by the way. I did it while you were being quiet.",
  ]),
  say('tale:tea.gran', [F.teaAsked], [F.teaSat], null, ["On the step, there. Don't help. Don't look round. You've come all this way, the least you can do is nothing."]),
  say('tale:tea.gran', [], [F.teaAsked], F.teaAsked, [
    "You're thin. Everybody who comes up that road is thin. I'd ask you to eat, but it's his time, and I've only laid for two.",
    "He won't come while there's talking, and he won't come if he's looked for. Everybody wants to help him. It frightens him to death. Well.",
    "So sit with me, and do nothing. Nothing at all. You'd be surprised how few can.",
  ]),
  say('tale:tea.step', [F.teaAsked], [F.teaSat], F.teaSat, [
    'The other cup is empty. It has been turned over on its saucer, the way polite people do when they have had enough.',
    '{partner} is looking at the chair, and wagging whatever it has.',
  ], {
    s: 36,
    notice: [
      [2, 'She pours. Two cups. The steam goes straight up.'],
      [11, 'Somewhere a shutter closes. You were going to say something. You do not.'],
      [20, 'The steam from the other cup leans over, as if somebody had sat down.'],
      [29, 'There is a little less in it than there was.'],
    ],
    broke: 'You moved. The steam stands up straight again. She fills the cup, and waits for you to sit.',
  }),

  // ── The Quiet Siege ────────────────────────────────────────────────────────
  say('tale:siege.hob', [F.siegeWashing], [F.siegeTuesday], F.siegeTuesday, [
    "Washing. ...Oh, thank goodness. I haven't slept. Where would I have put a town?",
    "'Him with the turnips'? They wave, you know. Every morning. My father wrote that down as a tactic.",
    "Blankets. For me. Then I'll do this properly. Tell them the siege is suspended on Tuesdays, so they can get the sheets dry.",
    "That's in writing. I hadn't a seal, so I've used half a potato. Mind, it's wet.",
  ]),
  say('tale:siege.hob', [F.siegeHalt], [F.siegeWashing], null, ["I've pressed my trousers. If they could manage it before supper, I'd be obliged. I've never done one of these."]),
  say('tale:siege.hob', ['siege_held'], [F.siegeHalt], F.siegeHalt, [
    "Halt! ...Thank you. People don't, as a rule. You're walking through a siege. This is the siege. That's the tent.",
    "My great-grandfather started it, and it came down to me. We did have a paper that said why. My aunt lit a stove with it.",
    "The grey lot marched straight past me the other day, and besieged it themselves. At noon. Not so much as a knock.",
    "And now there's a white flag on the wall. A big one. So I think I've won. Would you ask them what time suits?",
  ]),
  say('tale:siege.note', [F.siegeSigned, F.queueWindow], [], null, ['AT THE CAPITAL, READING. Please do not surrender while I am out. H. Tarrant (Siege)']),
  say('tale:siege.note', [F.siegeSigned], [], null, ['BACK ON WEDNESDAY. Please do not surrender while I am out. H. Tarrant (Siege)']),
  say('tale:siege.guest', [F.siegeSigned], [], null, [
    "It's Tuesday. It's been Tuesday since they found out I like the soup.",
    "I shall be back out there in the morning, of course. I'll want a flask.",
  ]),
  say('tale:siege.sign', [F.siegeSigned, F.queueWindow], [], null, ['THIS TOWN IS UNDER SIEGE. The enemy is away, reading. The wall-watch is minding the siege for him. Tuesdays as usual.']),
  say('tale:siege.sign', [F.siegeSigned], [], null, ['THIS TOWN IS UNDER SIEGE. Except Tuesdays (washing). Signed for Forgewall: S. Anvard. Signed for the enemy: a potato.']),
  say('forgewall.quartermaster', [F.siegeTuesday], [F.siegeSigned], F.siegeSigned, [
    "Suspended on Tuesdays. In writing. He's stamped it with a potato. ...It's still a better treaty than the one the Office offered us.",
    "I've signed. It goes up by the gate. And a siege wants feeding, so he's down for soup, same as the wall-watch.",
    "Four generations outside this wall, in all weathers. I've had nephews who were less loyal.",
  ]),
  say('forgewall.quartermaster', [F.siegeWashing], [F.siegeTuesday], null, ['Forgewall does not surrender. Tell him that. And find out whether he has a blanket.']),
  say('forgewall.quartermaster', [F.siegeHalt], [F.siegeWashing], F.siegeWashing, [
    "Surrender? To whom? ...White flag. On the wall. On Tuesday. That's the washing.",
    "We're under siege? By him with the turnips? He waves at me every morning. I wave back. I thought he was retired.",
    "Forgewall does not surrender. Tell him that, he'll want it in those words. And ask him if he needs blankets.",
  ]),

  // ── The Queue ──────────────────────────────────────────────────────────────
  say('tale:queue.last', [F.queueWindow], [], null, ["I read it. My street's in there. I'm going round again, I want to see who's opposite."]),
  say('tale:queue.last', [F.queueJoined], [F.queueWindow], null, ["You go and ask. I'll keep your place. I'm good at it, I've kept it for three people and two of them were me."]),
  say('tale:queue.last', [], [F.queueJoined], F.queueJoined, [
    "Are you the end? Oh, wonderful. I've been the end since nine o'clock. You've no idea what it does to a man.",
    "What's it for? I thought you'd know. You walked up so confidently.",
  ]),
  say('tale:queue.second', [F.queueWindow], [], null, ["Page four hundred and six. It's very dry. I couldn't put it down. They made me put it down, there's a queue."]),
  say('tale:queue.second', [], [F.queueWindow], null, ["It's grain. Or the opera. The lady in front told me. She's very sure of it, ask her."]),
  say('tale:queue.middle', [F.queueWindow], [], null, ["I read one line. There was a hedge in it, and what they paid for it. I've been thinking about that hedge all day."]),
  say('tale:queue.middle', [F.queueJoined], [F.queueMiddle], F.queueMiddle, [
    "It's for grain. Or the opera, but I think grain. The gentleman behind me told me. He'd had it from somebody who was very sure.",
    'Who told him? ...I did. This morning. Good heavens.',
    "Don't say anything to him. He's brought a folding cup.",
  ]),
  say('tale:queue.middle', [], [F.queueWindow], null, ["Lovely queue, this. You can hear yourself think. I haven't, but you can."]),
  say('tale:queue.front', [F.queueWindow], [], null, [
    'I was the first to read it. Forty-one years, and I was first, because of a shoelace.',
    "The whole line went quiet. Then the man at the back shouted 'What does it say?' So I read it out. We do a page a day now.",
  ]),
  say('tale:queue.front', [F.queueFront], [F.queueWindow], null, ["I can't leave now. There are people behind me. Is there nothing in this city that wants queueing for?"]),
  say('tale:queue.front', [F.queueMiddle], [F.queueFront], F.queueFront, [
    'I stopped to tie my shoe. When I stood up, there was a man behind me.',
    "He looked so glad to be early. I hadn't the heart. That was Thursday.",
    "Everybody's losing words this week, have you noticed? They come out for bread and can't think what it's called. So they stand here and talk.",
    "It's the best thing in the city, and there's nothing on the end of it. Could you find me something for the front?",
  ]),
  say('tale:queue.front', [], [F.queueFront], null, ["It'll open soon, I'm sure. Don't look at my shoe."]),
  say('tale:queue.hob', [F.queueWindow, F.siegeSigned], [], null, [
    "I looked us up. The siege. Four generations outside that wall, and there's no line for it. We never cost anybody a thing.",
    "I'm having that sewn on the tent. Then I'm going round again. It's the best-run line I ever stood in, and nobody's in charge of it.",
  ]),
  say('tale:queue.book', [F.queueWindow], [], null, [
    "The Office's ledger, on a kitchen table. Somebody has left a pair of glasses beside it, with a label: 'for anyone'.",
    'Page four hundred and six. In the margin, in pencil, in six different hands: what the places were called.',
  ]),
  say('solenne.clerk_of_hall', [F.queueFront], [F.queueWindow], F.queueWindow, [
    'A queue with no window. We have it the other way round. We have a window nobody has queued at in forty-one years.',
    'The ledger. Anyone may read it. It says so on the door, in brass, and I polish the brass.',
    "They're standing there already, you say? Then they'd only have to turn a page. ...Help me with this table.",
  ]),
]);

/** The stories as the journal has them: one row each, its steps the flags. */
export const TALE_QUESTS: readonly QuestDef[] = TALES.map((t) => ({
  id: t.id, title: t.title, summary: t.summary, giver: null, zoneId: t.zoneId, act: t.act, requires: [],
  objectives: t.steps.map((s) => ({ id: s.flag.slice(s.flag.lastIndexOf(':') + 1), label: s.label, objective: { kind: 'flag' as const, flag: s.flag } })),
  rewards: { money: t.money, items: t.items, creature: null, flag: null },
  talk: { open: t.summary, done: t.done },
}));
