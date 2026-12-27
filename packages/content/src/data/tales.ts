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
    id: 'tale_over_here', title: 'The Voice in the Marsh', zoneId: 'tide_route', act: 1, need: ['badge:ember'],
    summary: 'Every night a voice calls for help from the water on Tide Route, but nobody is ever there. Help the marsh-warden find out who it is.',
    steps: [
      { flag: F.overWarned, label: 'Ask the marsh-warden about the voice in the marsh', guide: ['Talk to the marsh-warden', 'he hears a voice at night'], at: 'tide_route.marsh_warden', zoneId: 'tide_route' },
      { flag: F.overStopped, label: 'After dark, go to the wooden boards and answer the voice', guide: ['Answer the voice', 'after dark, by the wooden boards'], at: 'tale:over.shore', zoneId: 'tide_route' },
      { flag: F.overFound, label: 'Look at what is hiding in the reeds', guide: ['Look in the reeds', 'your partner has seen something'], at: 'tale:over.murmink', zoneId: 'tide_route' },
      { flag: F.overTaught, label: 'Tell the marsh-warden who was calling', guide: ['Go back to the marsh-warden', 'tell him who was calling'], at: 'tide_route.marsh_warden', zoneId: 'tide_route' },
    ],
    money: 2500, items: { dusk_orb: 3, superpotion: 2 },
    done: "The Murmink isn't lonely any more. Now it says good evening to everybody, and everybody says it back.",
  },
  {
    id: 'tale_same_minute', title: 'Nineteen Lost Minutes', zoneId: 'stormrook', act: 1, need: ['badge:current'],
    summary: 'After every storm, all the clocks in Stormrook are one minute slow. Help the clockmaker find out where the lost minutes go.',
    steps: [
      { flag: F.minuteAsked, label: 'Ask the clockmaker what is wrong', guide: ['Talk to the clockmaker', 'all the clocks in town are slow'], at: 'tale:minute.clockmaker', zoneId: 'stormrook' },
      { flag: F.minuteRead, label: 'Look at the town clock by the coil tower', guide: ['Look at the town clock', 'it stands by the coil tower'], at: 'tale:minute.tower', zoneId: 'stormrook' },
      { flag: F.minuteHers, label: 'Find the one clock that is fast, on the west side of town', guide: ['Find the clock that is fast', 'by a house on the west side'], at: 'tale:minute.wife', zoneId: 'stormrook' },
      { flag: F.minuteLeft, label: 'Tell the clockmaker who has the lost minutes', guide: ['Go back to the clockmaker', 'tell him who has the lost minutes'], at: 'tale:minute.clockmaker', zoneId: 'stormrook' },
    ],
    money: 2500, items: { hyper_potion: 2, crest_orb: 4 },
    done: 'All the clocks in Stormrook stay nineteen minutes slow. In a storm, the whole street now waits together with Mrs Harrow.',
  },
  {
    id: 'tale_two_lunches', title: 'The Caldermole at the Mine', zoneId: 'marrowdig', act: 2, need: ['badge:circuit'],
    summary: 'A Caldermole waits at the mine in Marrowdig with a lunch tin, every single day. Find out who it is waiting for.',
    steps: [
      { flag: F.lunchSeen, label: 'Look at the Caldermole by the mine lift', guide: ['A Caldermole with a lunch tin', 'it is waiting for somebody'], at: 'tale:lunch.mole', zoneId: 'marrowdig' },
      { flag: F.lunchCook, label: 'Ask the pit cook about the sandwich', guide: ['Talk to the pit cook', 'ask who made the sandwich'], at: 'tale:lunch.cook', zoneId: 'marrowdig' },
      { flag: F.lunchBench, label: 'Talk to the old miner on the end bench', guide: ['Talk to the old miner', 'he sits on the end bench'], at: 'tale:lunch.wat_bench', zoneId: 'marrowdig' },
      { flag: F.lunchShared, label: 'Go to the Caldermole with the old miner', guide: ['Go to the Caldermole', 'the old miner is walking there too'], at: 'tale:lunch.wat_pit', zoneId: 'marrowdig' },
    ],
    money: 3500, items: { rarecandy: 1, superpotion: 3 },
    done: 'Wat and his Caldermole are together again. They share their lunch every day, just like they used to.',
  },
  {
    id: 'tale_tea_for_two', title: 'Tea for Two', zoneId: 'vesperveil', act: 2, need: ['badge:fault'],
    summary: 'An old woman in Vesperveil has made tea for a very shy guest. Sit down with her and keep still, and he may come.',
    steps: [
      { flag: F.teaAsked, label: 'Talk to the old woman with the tea table', guide: ['A table laid for two', 'an old woman is waiting for a guest'], at: 'tale:tea.gran', zoneId: 'vesperveil' },
      { flag: F.teaSat, label: 'Sit down at the tea table and keep still', guide: ['Sit down at the tea table', 'keep still until the guest comes'], at: 'tale:tea.step', zoneId: 'vesperveil' },
      { flag: F.teaPoured, label: 'Ask the old woman who drank the tea', guide: ['Talk to the old woman', 'ask her who drank the tea'], at: 'tale:tea.gran', zoneId: 'vesperveil' },
    ],
    money: 3500, items: { phantom_orb: 4, full_heal: 2 },
    done: 'There are three cups on the table now: one for the old woman, one for her ghost, and one for you.',
  },
  {
    id: 'tale_quiet_siege', title: 'The One-Man Siege', zoneId: 'siege_route', act: 2, need: ['siege_held'],
    summary: "Hob Tarrant is besieging Forgewall all by himself, and he thinks the town wants to surrender. Find out if that's true.",
    steps: [
      { flag: F.siegeHalt, label: 'Talk to the man with the tent on Siege Road', guide: ['Talk to the man with the tent', 'he saw a white flag on the wall'], at: 'tale:siege.hob', zoneId: 'siege_route' },
      { flag: F.siegeWashing, label: 'Ask Quartermaster Anvard about the white flag', guide: ['Talk to Quartermaster Anvard', 'ask him about the white flag'], at: 'forgewall.quartermaster', zoneId: 'forgewall' },
      { flag: F.siegeTuesday, label: 'Tell Hob Tarrant what the white flag really is', guide: ['Go back to Hob Tarrant', 'tell him what the white flag is'], at: 'tale:siege.hob', zoneId: 'siege_route' },
      { flag: F.siegeSigned, label: "Bring Hob's treaty to Quartermaster Anvard", guide: ['Go back to Quartermaster Anvard', "give him Hob's treaty"], at: 'forgewall.quartermaster', zoneId: 'forgewall' },
    ],
    money: 5000, items: { mythos_orb: 1, max_potion: 2 },
    done: 'Forgewall is still under siege, but never on Tuesdays. Both sides signed the treaty, and Hob gets free soup.',
  },
  {
    id: 'tale_the_queue', title: 'The Queue on the Square', zoneId: 'solenne', act: 3, need: ['badge:ascend', 'act3_started'],
    summary: "There's a queue on the square in Solenne, but nobody knows what it's for. Find out, and give them something worth waiting for.",
    steps: [
      { flag: F.queueJoined, label: 'Join the queue on the square', guide: ['Join the queue', 'people are waiting on the square'], at: 'tale:queue.last', zoneId: 'solenne' },
      { flag: F.queueMiddle, label: 'Ask the lady with the basket what the queue is for', guide: ['Ask in the middle of the queue', 'talk to the lady with the basket'], at: 'tale:queue.middle', zoneId: 'solenne' },
      { flag: F.queueFront, label: 'Ask the woman at the front of the queue', guide: ['Ask at the front of the queue', 'the first woman must know'], at: 'tale:queue.front', zoneId: 'solenne' },
      { flag: F.queueWindow, label: 'Ask the Clerk of the Hall for something worth queueing for', guide: ['Talk to the Clerk of the Hall', 'the queue needs something to wait for'], at: 'solenne.clerk_of_hall', zoneId: 'solenne' },
    ],
    money: 6000, items: { rarecandy: 2, mythos_orb: 1 },
    done: "People in Solenne now queue to read the Office's book. It was there for forty-one years, and finally somebody reads it.",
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
  post('lunch.wat_bench', 'person', 'marrowdig', 'A retired miner', ['Talk to', 'a retired miner'], -12.3, 1.6, 0, 'viking_male:v1', { who: 'wat', pose: 'bench', not: [F.lunchBench] }),
  post('lunch.wat_pit', 'person', 'marrowdig', 'Wat, a retired miner', ['Talk to', 'Wat'], 8.2, -1.2, -1.3, 'viking_male:v1', { who: 'wat', pose: 'sit', need: [F.lunchBench], via: [[-7, 6.2], [7.5, 6.2], [9.6, 0.6]] }),
  // Tea for Two
  post('tea.gran', 'person', 'vesperveil', 'An old woman', ['Talk to', 'the old woman'], -17, -5, 0.3, 'old_classy_female:v4'),
  post('tea.table', 'thing', 'vesperveil', 'A table laid for two', null, -17, -3.8, 0.2, 'tea2', { not: [F.teaPoured] }),
  post('tea.table3', 'thing', 'vesperveil', 'A table laid for three', null, -17, -3.8, 0.2, 'tea3', { need: [F.teaPoured] }),
  post('tea.chair', 'thing', 'vesperveil', 'His chair', null, -17.2, -2.4, S + 0.1, 'chair'),
  post('tea.step', 'spot', 'vesperveil', 'The tea table', ['Sit down', 'and keep still'], -15.2, -3.2, -1.2, '', { need: [F.teaAsked], not: [F.teaSat] }),
  // The Quiet Siege
  post('siege.hob', 'person', 'siege_route', 'Hob Tarrant, besieger', ['Talk to', 'the man with the tent'], -80, 7, -1.7, 'old_classy_male:v1', { need: ['siege_held'], not: [F.siegeSigned] }),
  post('siege.tent', 'thing', 'siege_route', "The besieger's tent", null, -77.4, 9.4, -1.4, 'tent', { need: ['siege_held'] }),
  post('siege.note', 'thing', 'siege_route', 'A note on a stick', ['Read', 'a note on a stick'], -80, 7, -1.7, 'sign', { need: [F.siegeSigned] }),
  post('siege.guest', 'person', 'forgewall', 'Hob Tarrant, besieger', ['Talk to', 'Hob Tarrant'], 2.4, 7.6, -0.9, 'old_classy_male:v1', { need: [F.siegeSigned], not: [F.queueWindow] }),
  post('siege.sign', 'thing', 'forgewall', 'The board by the gate', ['Read', 'the board by the gate'], -5, 6, 0.3, 'sign', { need: [F.siegeSigned] }),
  // The Queue
  post('queue.front', 'person', 'solenne', 'The first woman in the queue', ['Talk to', 'the woman at the front'], 8, -9.6, S, 'casual_female:v3', { need: ['act3_started'] }),
  post('queue.middle', 'person', 'solenne', 'A lady with a basket', ['Talk to', 'a lady with a basket'], 8.1, -8.2, S, 'old_classy_female:v2', { need: ['act3_started'] }),
  post('queue.second', 'person', 'solenne', 'A man in the queue', ['Talk to', 'a man in the queue'], 7.9, -6.8, S, 'casual_male:v1', { need: ['act3_started'] }),
  post('queue.last', 'person', 'solenne', 'The last man in the queue', ['Join', 'the queue'], 8, -5.4, S, 'cowboy_male:v3', { need: ['act3_started'] }),
  // once the queue has a book at its end, the besieger comes to look himself up
  post('queue.hob', 'person', 'solenne', 'Hob Tarrant, besieger', ['Talk to', 'Hob Tarrant'], 8.1, -4, S, 'old_classy_male:v1', { need: [F.queueWindow, F.siegeSigned] }),
  post('queue.book', 'thing', 'solenne', "The Office's book", ['Read', "the Office's book"], 8, -11, 0, 'book', { need: [F.queueWindow] }),
]);

const say = (at: string, need: readonly string[], not: readonly string[], sets: string | null, lines: readonly string[], still?: TaleTalk['still']): TaleTalk =>
  ({ at, need, not, sets, lines, ...(still !== undefined ? { still } : {}) });

/** The first row that fits speaks: later in the story stands higher. For an `NpcDef` these go before their quest and other lines. */
export const TALE_TALK: readonly TaleTalk[] = Object.freeze([
  // ── Over Here ──────────────────────────────────────────────────────────────
  say('tide_route.marsh_warden', [F.overTaught], [], null, [
    "I taught the Murmink to say 'Good evening'. It only took one night! It says it to everybody now, and they all say it back.",
    'My sister Lin came over from her bakery in Saltmourn to hear it. She laughed so hard! She brings it a bun every evening now.',
  ]),
  say('tide_route.marsh_warden', [F.overFound], [F.overTaught], F.overTaught, [
    "So it was a Murmink all this time! They copy what they hear. What does it say? Oh... I know those words. That's my sister!",
    "Nine years ago my sister Lin fell into the water here at night. She called out those words, and that's how I found her in time.",
    'The Murmink must have heard that. It learned that if you say those words, somebody comes to you. It just wanted some company!',
    "And I ran right past it with my rope, night after night. Poor thing! Tonight I'll go and teach it something nicer to say.",
  ]),
  say('tide_route.marsh_warden', [F.overWarned], [F.overFound], null, [
    'The voice calls after dark, by the wooden boards, where the water is deep. If your Ewamon stops, stop walking right away!',
  ]),
  say('tide_route.marsh_warden', [], [F.overWarned], F.overWarned, [
    "Are you going to Stormrook? Then go by day. After dark I hear a woman out on the water. She calls: 'Over here. Please.'",
    "I've gone out with a rope eleven times to save her, but there's never anybody there. I don't understand it, and I can't sleep.",
    'Could you go and listen tonight? Be careful, the water is deep! Your Ewamon hears better than you do, so let it go first.',
  ]),
  say('tale:over.shore', [F.overWarned], [F.overStopped], F.overStopped, [
    "'Over here!' a woman calls from the dark water. 'I'm over here. Please.' She sounds cold and scared.",
    "You want to go to her, but {partner} jumps in front of you and won't let you pass. One more step, and you'd be in deep water!",
    "'Over here. I'm over here. Please.' It sounds exactly the same every time. No real person does that!",
    "{partner} isn't looking at the water at all. {partner} is looking at the reeds beside you. Something small is hiding there!",
  ]),
  say('tale:over.murmink', [F.overStopped], [F.overFound], F.overFound, [
    "A small Ewamon is hiding behind the reeds. It's a Murmink! It looks at you and {partner}, and it opens its mouth.",
    "'Over here,' says the Murmink, with the voice of a woman. 'I'm over here. Please.'",
    'So there was never a woman in the water. The Murmink was calling all this time! The marsh-warden will want to know this.',
  ]),
  say('tale:over.murmink', [F.overFound], [F.overTaught], null, ["'Please,' the Murmink says softly. {partner} has sat down next to it, to keep it company."]),
  say('tale:over.greeter', [F.overTaught], [], null, ["'Good evening,' says the Murmink. It sounds just like the marsh-warden, and it even coughs like him. 'Mind the third board.'"]),

  // ── The Same Minute ────────────────────────────────────────────────────────
  say('tale:minute.clockmaker', [F.minuteLeft], [], null, [
    "All our clocks are nineteen minutes slow, and I'm not going to repair them. Everybody in town agrees with me!",
    "When there's a storm, I close my shop and wait with Mrs Harrow until her husband is down. She isn't alone any more.",
  ]),
  say('tale:minute.clockmaker', [F.minuteHers], [F.minuteLeft], F.minuteLeft, [
    "Her clock is nineteen minutes fast? So that's who has our minutes! Mrs Harrow gets them while she waits for her husband.",
    'In a storm I always look up at him too. So does the baker, and so does the whole street. We all want him to be safe.',
    'In that one minute, nobody thinks about the time. So we lose it, and she gets it. I think she needs it more than we do!',
    "She can keep our minutes. I won't repair the clocks. I'll put up a sign, so everybody knows why they're slow.",
  ]),
  say('tale:minute.clockmaker', [F.minuteAsked], [F.minuteHers], null, ["Start with the town clock by the coil tower. Then look at the houses. Maybe there's one clock that isn't slow!"]),
  say('tale:minute.clockmaker', [], [F.minuteAsked], F.minuteAsked, [
    "I'm the clockmaker, and I don't understand my own clocks! After every storm, all the clocks in town are one minute slow.",
    "We've had nineteen storms, so now they're nineteen minutes slow. I opened seven of them, and nothing is broken!",
    'Those minutes must have gone somewhere. Could you look at the clocks in town for me? Start with the one by the coil tower.',
  ]),
  say('tale:minute.tower', [F.minuteAsked], [F.minuteRead], F.minuteRead, [
    "The town clock is nineteen minutes slow. Somebody wrote under it in chalk: 'The clock at the house on the west side is FAST!'",
  ]),
  say('tale:minute.tower', [F.minuteRead], [], null, ["The town clock is nineteen minutes slow. The chalk under it says: 'The clock at the house on the west side is FAST!'"]),
  say('tale:minute.wife', [F.minuteLeft, LINE_FLAGS.lit], [], null, [
    "The lamps in our street are on again! My husband can see me from up there now, and he waves. I wish he'd hold on with both hands!",
  ]),
  say('tale:minute.wife', [F.minuteLeft], [], null, [
    'In the last storm, twelve people came to wait with me, and they brought soup! My husband thought it was a party.',
  ]),
  say('tale:minute.wife', [F.minuteHers], [F.minuteLeft], null, ['Please tell the clockmaker he can have the minutes back. I never meant to take them!']),
  say('tale:minute.wife', [F.minuteRead], [F.minuteHers], F.minuteHers, [
    "Slow? No, dear, my clock is fast! It gains a minute in every storm. It's nineteen minutes ahead now.",
    "I'm Mrs Harrow. My husband repairs the power lines. In a storm he has to climb up there, and I wait here until he's down.",
    "It's only a minute, but it feels so long! I'm scared every time, and I can't take my eyes off that pole.",
    "Oh! So everybody else lost a minute in those storms, and I got them all? I'm so sorry! Do they want them back?",
  ]),
  say('tale:minute.wife', [], [F.minuteRead], null, ["I'm just looking at that pole over there. My husband works up there when there's a storm."]),
  say('tale:minute.sign', [F.minuteLeft], [], null, ['ALL CLOCKS IN STORMROOK ARE 19 MINUTES SLOW. Please do not repair them. We gave those minutes to Mrs Harrow.']),

  // ── Two Lunches ────────────────────────────────────────────────────────────
  say('tale:lunch.mole', [F.lunchShared], [], null, ["The Caldermole moves over, so there's room for you too. It looks at {partner} and pushes the lunch tin a little closer."]),
  say('tale:lunch.mole', [F.lunchSeen], [F.lunchShared], null, ["The Caldermole looks up when you come closer. Then it looks back at the lift. It's waiting for somebody else."]),
  say('tale:lunch.mole', [], [F.lunchSeen], F.lunchSeen, [
    "A Caldermole sits by the mine lift with a dented lunch tin between its paws. It's hungry, but it isn't eating.",
    "The lift comes up. The Caldermole looks at every miner who gets out, and then it looks sad. It's waiting for somebody.",
    "There's half a cheese sandwich in the tin. The bread is fresh, so somebody made it this morning. Maybe the pit cook knows more.",
  ]),
  say('tale:lunch.cook', [F.lunchShared], [], null, ['Two lunches for Wat and his Caldermole, coming up! I put extra cheese in them now. They both love it.']),
  say('tale:lunch.cook', [F.lunchCook], [F.lunchShared], null, ['The old miner is on the end bench. He sits with his back to the Caldermole, because it makes him sad to look at it.']),
  say('tale:lunch.cook', [F.lunchSeen], [F.lunchCook], F.lunchCook, [
    "That Caldermole has been waiting there every day for three years. I offered it some stew, but it won't eat it.",
    "Yes, that's my sandwich. I make two lunches every morning for the old miner on the end bench. He eats one of them.",
    "The other one? He gives it to the Caldermole, because he feels sorry for it. I don't even know why I always make two!",
    "Wait a minute. Two lunches, for him and... Oh no. What if it's waiting for HIM? Please go and talk to him!",
  ]),
  say('tale:lunch.cook', [], [F.lunchSeen], null, ["I'm the cook here. Today we have stew. We have stew every day, but nobody has complained yet!"]),
  say('tale:lunch.wat_bench', [F.lunchCook], [F.lunchBench], F.lunchBench, [
    "That poor Caldermole! I can't even look at it. Its trainer never comes. Who would leave an Ewamon alone like that?",
    'It has a nice lunch tin, though. I had one just like it. Mine got a dent in the lid when I dropped it on... Oh.',
    "That's MY lunch tin! It's waiting for ME! But I don't remember that Caldermole. I don't remember it at all!",
    "My knees are bad, and to be honest, I'm a bit scared to go over there by myself. Will you go with me?",
  ]),
  say('tale:lunch.wat_bench', [], [F.lunchBench], null, ["I was a miner all my life, and now I'm retired. Is that Caldermole still sitting behind me? It makes me so sad."]),
  say('tale:lunch.wat_pit', [F.lunchBench], [F.lunchShared], F.lunchShared, [
    "I was one of the sixty-one miners who were trapped in the mountain. We got out, but we've all forgotten things since then.",
    "I forgot my own Ewamon. It waited here for me for three years, and I still don't remember its name. I'm so sorry!",
    "Look, it's opening the lunch tin! Half for me, and half for itself. We must have done this every single day.",
    "Hello, you. I'm Wat. I've forgotten everything about us, so let's just start again from the beginning.",
  ]),
  say('tale:lunch.wat_pit', [F.lunchShared, F.overTaught], [], null, [
    "The postman brought us a bun from Lin's bakery in Saltmourn! On the bag it said: 'For the Caldermole that waited'.",
    'We each had half of it. And then it ate the paper bag as well!',
  ]),
  say('tale:lunch.wat_pit', [F.lunchShared], [], null, [
    'The Caldermole lives with me again. It knew the way to my house, and it went straight to the drawer with the cheese!',
    "I still can't remember its name, so I call it 'you silly thing'. It comes every time! Maybe I always called it that.",
  ]),

  // ── Tea for Two ────────────────────────────────────────────────────────────
  say('tale:tea.gran', [F.teaPoured], [], null, ['The third cup is for you, dear. Come and sit with us whenever you like!']),
  say('tale:tea.gran', [F.teaSat], [F.teaPoured], F.teaPoured, [
    'Look, he drank all of it! He never finishes his tea. He must really like you.',
    "My husband? Oh no, dear! I never married. He's a ghost, and I have no idea who he is.",
    'One night, fourteen years ago, it was raining, and he stood at my door. He looked so lonely that I made him some tea.',
    'He has come back every day since then. I tell him all my news, and today I told him about you!',
  ]),
  say('tale:tea.gran', [F.teaAsked], [F.teaSat], null, ["Sit down on that step, dear. Don't move, and don't look for him. Then he'll come by himself."]),
  say('tale:tea.gran', [], [F.teaAsked], F.teaAsked, [
    "Hello, dear! I've just made tea for two. One cup is for me, and the other one is for my guest. He should be here soon.",
    "He's very shy, you see. If people talk or move, he won't come. And if you look for him, he gets scared and goes away.",
    'But he does like company! Would you sit with us for a moment? You only have to keep very still.',
  ]),
  say('tale:tea.step', [F.teaAsked], [F.teaSat], F.teaSat, [
    "The second cup is empty now, and it's back on its saucer. Somebody was here, and he drank all of his tea!",
    "{partner} is looking at the chair, and it looks very happy. But you can't see anybody there.",
  ], {
    s: 36,
    notice: [
      [2, 'The old woman pours two cups of tea. You sit very still.'],
      [11, "It's quiet, and nothing is happening yet. You keep still."],
      [20, 'The steam from the second cup suddenly bends to one side, as if somebody just sat down in the empty chair.'],
      [29, "There's less tea in the second cup than before. Somebody is drinking it!"],
    ],
    broke: 'You moved, and the guest got scared! The old woman fills his cup again. Sit down once more, and keep still this time.',
  }),

  // ── The Quiet Siege ────────────────────────────────────────────────────────
  say('tale:siege.hob', [F.siegeWashing], [F.siegeTuesday], F.siegeTuesday, [
    "It was only the washing? Oh, thank goodness! I couldn't sleep all night. Where would I put a whole town?",
    "And they want to give me blankets? That's so kind! Then I want to do something for them too. Here's my treaty.",
    'It says that I stop the siege every Tuesday, so they can dry their washing in peace. Please bring it to the quartermaster.',
    "I didn't have a stamp to sign it with, so I cut one out of a potato. Be careful, it's still wet!",
  ]),
  say('tale:siege.hob', [F.siegeHalt], [F.siegeWashing], null, ["Have you asked Quartermaster Anvard about the surrender yet? I've already put on my best trousers for it!"]),
  say('tale:siege.hob', ['siege_held'], [F.siegeHalt], F.siegeHalt, [
    "Halt! ...Oh, you really stopped! Nobody ever does. I'm Hob Tarrant, and I'm besieging Forgewall, all by myself.",
    "My family has camped here for four generations, and we wait until the town surrenders. Nobody remembers why. Now it's my turn!",
    "The Office came here too, and even they lost. But now look at the wall: there's a big white flag! They're giving up!",
    "I think I've won, and I've never won before! Could you ask Quartermaster Anvard in Forgewall when they want to surrender?",
  ]),
  say('tale:siege.note', [F.siegeSigned, F.queueWindow], [], null, ["I AM IN SOLENNE TO READ THE OFFICE'S BOOK. Please do not surrender while I am away! Hob Tarrant"]),
  say('tale:siege.note', [F.siegeSigned], [], null, ['I AM IN FORGEWALL TO EAT SOUP. Please do not surrender while I am away! Hob Tarrant']),
  say('tale:siege.guest', [F.siegeSigned], [], null, [
    "I don't besiege the town on Tuesdays, so I'm here for soup. It isn't Tuesday? Well, the soup is really good.",
    "Tomorrow I'll go back to my tent and besiege them again. I'll take some soup with me!",
  ]),
  say('tale:siege.sign', [F.siegeSigned, F.queueWindow], [], null, ['THIS TOWN IS UNDER SIEGE, except on Tuesdays. Hob Tarrant is away to read a book, so our guards do the siege for him.']),
  say('tale:siege.sign', [F.siegeSigned], [], null, ['THIS TOWN IS UNDER SIEGE, except on Tuesdays (washing day). Signed: Quartermaster S. Anvard, and Hob Tarrant (with a potato).']),
  say('forgewall.quartermaster', [F.siegeTuesday], [F.siegeSigned], F.siegeSigned, [
    'He stops the siege every Tuesday, so that we can dry our washing. And he signed it with a potato! I love this treaty.',
    "I've signed it too, and I'll hang it up by the gate. And tell him he can come in for soup. He must be hungry out there!",
    "His family has camped outside our wall for four generations. My own nephews don't even visit me once a year!",
  ]),
  say('forgewall.quartermaster', [F.siegeWashing], [F.siegeTuesday], null, ["Please tell Hob Tarrant that Forgewall doesn't surrender. It was only the washing! And ask him if he needs a blanket."]),
  say('forgewall.quartermaster', [F.siegeHalt], [F.siegeWashing], F.siegeWashing, [
    "Surrender? Us? What white flag? ...Oh! That isn't a flag. That's our washing. We dry our sheets on the wall every Tuesday!",
    'And that man with the tent is besieging us? He waves at me every morning, and I wave back. I thought he was on holiday!',
    "Please tell him that Forgewall doesn't surrender. And ask him if he needs some blankets. It must be cold in that tent.",
  ]),

  // ── The Queue ──────────────────────────────────────────────────────────────
  say('tale:queue.last', [F.queueWindow], [], null, ["I read the page about my own street! Now I'm queueing again, because I want to read about the next street too."]),
  say('tale:queue.last', [F.queueJoined], [F.queueWindow], null, ["Could you ask the others what this queue is for? Don't worry, I'll keep your place for you."]),
  say('tale:queue.last', [], [F.queueJoined], F.queueJoined, [
    "Are you joining the queue? Oh, great! I've been the last one since nine o'clock this morning.",
    'What are we queueing for? I have no idea! I thought you knew. Maybe the people further up can tell us.',
  ]),
  say('tale:queue.second', [F.queueWindow], [], null, ["I read page four hundred and six, and then it was the next person's turn. I want to know how it goes on, so I'm queueing again!"]),
  say('tale:queue.second', [], [F.queueWindow], null, ["I think we're queueing for grain. Or for the opera! The lady with the basket told me, and she was very sure."]),
  say('tale:queue.middle', [F.queueWindow], [], null, ['I read about a hedge, and how much grain the Office made from it. I never knew where our bread came from.']),
  say('tale:queue.middle', [F.queueJoined], [F.queueMiddle], F.queueMiddle, [
    'This queue is for grain, or for the opera. The man behind me told me, and he heard it from somebody who was very sure.',
    "And who told him? Let me think... Oh dear. That was me, this morning! So I don't know what it's for either.",
    "Please don't tell him, he's so happy here. Ask the woman at the front! She was the first, so she must know.",
  ]),
  say('tale:queue.middle', [], [F.queueWindow], null, ["This is a lovely queue, isn't it? Everybody is so friendly, and it's a nice day to stand outside."]),
  say('tale:queue.front', [F.queueWindow], [], null, [
    "I was the first person in the queue, so I got to read the Office's book first. And all because of my shoelace!",
    'Everybody wanted to know what it said, so I read it out loud. Now we read one page together every day.',
  ]),
  say('tale:queue.front', [F.queueFront], [F.queueWindow], null, ["I can't leave now, with all these people behind me! Please find something that's worth queueing for. Try the Clerk of the Hall."]),
  say('tale:queue.front', [F.queueMiddle], [F.queueFront], F.queueFront, [
    "I'll be honest with you. I only stopped here to tie my shoe. When I looked up, there was a man standing behind me!",
    "He was so happy to be second that I didn't dare to tell him. That was on Thursday, and the queue got longer and longer.",
    "People like it here. They're all forgetting words lately, and that's scary. In the queue they can talk to somebody about it.",
    "I don't want to send them home. Could you find something that's worth queueing for? The Clerk of the Hall may have an idea.",
  ]),
  say('tale:queue.front', [], [F.queueFront], null, ["What this queue is for? Ehm... I'm sure it'll open soon. Why don't you talk to the others first?"]),
  say('tale:queue.hob', [F.queueWindow, F.siegeSigned], [], null, [
    "I looked for my family's siege in the Office's book, and it isn't in there. So we never cost anybody anything. I'm so relieved!",
    "I'm going to queue once more and read another page. After that I have to go back to my siege.",
  ]),
  say('tale:queue.book', [F.queueWindow], [], null, [
    "The Office's book lies open on a kitchen table. Somebody has left a pair of glasses next to it, for anybody who needs them.",
    'You look at page 406. People have written the old names of the grey places in pencil, so that nobody forgets them.',
  ]),
  say('solenne.clerk_of_hall', [F.queueFront], [F.queueWindow], F.queueWindow, [
    'You have a queue with nothing at the end of it? I have the opposite! I have a book that nobody has ever queued for.',
    "It's the Office's book. It says what they took, and what they made from it. Everybody is allowed to read it, but nobody does.",
    "And those people are already standing in line? Then let's give them the book! Please help me carry this table outside.",
  ]),
]);

/** The stories as the journal has them: one row each, its steps the flags. */
export const TALE_QUESTS: readonly QuestDef[] = TALES.map((t) => ({
  id: t.id, title: t.title, summary: t.summary, giver: null, zoneId: t.zoneId, act: t.act, requires: [],
  objectives: t.steps.map((s) => ({ id: s.flag.slice(s.flag.lastIndexOf(':') + 1), label: s.label, objective: { kind: 'flag' as const, flag: s.flag } })),
  rewards: { money: t.money, items: t.items, creature: null, flag: null },
  talk: { open: t.summary, done: t.done },
}));
