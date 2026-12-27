/**
 * §3.3 LEAGUE: 8 gyms, 3 Wardens (elite), Champion `zeon`. Ids, names, teams (with legacy nicknames) and
 * rewards are legacy league.js verbatim (but Mira's and Karn's teams, tuned 2026-12-24); titles and the `pre`/`post` lines follow voice.md
 * (a gym leader's post[1] also stands alone on the result card). Team abilities/held items are
 * null (the server projects species.abilities[0]); no legacy team carried an item.
 * `mid` (Phase B7, client banner only) is new writing in each character's voice: `halfHp` when the team's total HP
 * first falls to half, `lastStand` when the last creature enters, no creature is named, since the replacement order
 * is the battle AI's, not the team list's.
 */
import type { BadgeDef, LeagueRematch, LeagueTeamMember, LeagueTrainer } from '../types';

const m = (species: string, level: number, nickname: string): LeagueTeamMember => ({
  species,
  level,
  nickname,
  ability: null,
  heldItem: null,
});

export const LEAGUE: readonly LeagueTrainer[] = [
  {
    id: 'verdant_gym',
    stage: 'gym',
    order: 1,
    name: 'Mira Thornwell',
    title: 'Grove-Keeper of Mirevale',
    look: 'casual_female',
    type: 'Grass',
    badge: 'bloom',
    zoneId: 'mirevale',
    pre: [
      'Welcome to my gym! Watch your step, the roots on the floor are old and easy to trip over.',
      "If you win, I'll give you the Bloom Badge. It's the first of eight. Are you ready?",
    ],
    post: [
      "Congratulations! This is the Bloom Badge, and it's yours now. Your very first one!",
      'You and your Ewamon really trust each other. I could see it in every turn.',
      'Can you stay for a moment? I want to talk to you about the light.',
    ],
    mid: {
      halfHp: "Half of my team's strength is gone already! You're really good at this.",
      lastStand: "This is my last Ewamon. You're so close, don't give up now!",
    },
    // tuned 2026-12-24 (.design/first-hour.md): a newcomer won here within two tries in 25 % of the runs, now 91 %
    team: [m('sproutgrub', 8, 'Thornling'), m('leafcoon', 11, 'Rootwrap'), m('bramblecub', 11, 'Mossclaw')],
    reward: 800,
    setsFlags: [],
  },
  {
    id: 'blaze_gym',
    stage: 'gym',
    order: 2,
    name: 'Karn Emberlitt',
    title: 'Master Smith of Cinderhold',
    look: 'viking_male',
    type: 'Fire',
    badge: 'ember',
    zoneId: 'cinderhold',
    pre: [
      "There you are! You read the names on our stone, so you know why I love this town. Now let's battle!",
      'I grew up next to a fire, and so did my team. Show me what yours can do!',
    ],
    post: [
      "Ha! You beat me! Here, the Ember Badge is yours. You've earned it!",
      'Your Ewamon gave everything they had for you. That only happens when they like their trainer.',
      'The next gym is in Saltmourn, east of here, past Ash Route. Captain Maren runs it. Ask him about his harbour!',
    ],
    mid: {
      halfHp: "Phew, you're making me sweat! Half of my team's strength is gone!",
      lastStand: "Only one Ewamon left! But we're not done yet, I can tell you that!",
    },
    // tuned 2026-12-24 with Mira's: from 24 % within two tries to 94 %
    team: [m('cindercap', 14, 'Kindlecap'), m('moflame', 15, 'Embermane'), m('pyrecap', 18, 'Torchveil')],
    reward: 1100,
    setsFlags: [],
  },
  {
    id: 'tidal_gym',
    stage: 'gym',
    order: 3,
    name: 'Captain Maren',
    title: 'Harbourmaster of Saltmourn',
    look: 'pirate_male',
    type: 'Water',
    badge: 'current',
    zoneId: 'saltmourn',
    pre: [
      "Good to see you. This is my gym. It gets a bit wet in here, so I hope you don't mind.",
      "Beat me and the Current Badge is yours. Good luck. You'll need some.",
    ],
    post: [
      "Well done. This is the Current Badge. It's yours.",
      'You stayed calm, even with water up to your knees. I like that in a person.',
      'Do you have a minute? I want to tell you something about the Office.',
    ],
    mid: {
      halfHp: "My team is getting tired. You're good at this.",
      lastStand: "This is my last one. Let's see how this ends.",
    },
    team: [m('glimfin', 19, 'Ripplefin'), m('gnashfin', 20, 'Undertow'), m('tidespine', 21, 'Tidecrest'), m('voltide', 24, 'Breaker')],
    reward: 1500,
    setsFlags: [],
  },
  {
    id: 'volt_gym',
    stage: 'gym',
    order: 4,
    name: 'Zia Volt',
    title: 'Chief Engineer of Stormrook',
    look: 'casual2_female',
    type: 'Electric',
    badge: 'circuit',
    zoneId: 'stormrook',
    pre: [
      "You came to battle me! Great, I've been looking forward to this all day!",
      'If you win, you get the Circuit Badge. My team is very fast, so you have to be quick!',
    ],
    post: [
      "Wow! You beat my whole team! Here's the Circuit Badge. That was my best battle this year!",
      'I measured your last hit, and it had more power than my biggest machine! How do you do that?',
      'Your next gym is in Marrowdig, on the other side of the Galvan Span. If you find out what the Office does with my power, tell me!',
    ],
    mid: {
      halfHp: "Fifty per cent of my team's strength is gone! Time to speed up!",
      lastStand: 'One Ewamon left! It has to do everything now! Come on, come on!',
    },
    team: [m('raidori', 21, 'Ampclaw'), m('dondon', 22, 'Backbeat'), m('cryptorb', 22, 'Dead Line'), m('flowbot', 25, 'Overclock')],
    reward: 1900,
    setsFlags: [],
  },
  {
    id: 'stone_gym',
    stage: 'gym',
    order: 5,
    name: 'Petra Stonewright',
    title: 'Mine-Boss of Marrowdig',
    look: 'cowboy_female',
    type: 'Rock',
    badge: 'fault',
    zoneId: 'marrowdig',
    pre: ['You want to see that contract. Fine, but you have to beat me first.', "My Rock types don't fall over easily. Go on, hit them as hard as you can!"],
    post: [
      'You broke right through my wall. Nobody has done that in years. Here, the Fault Badge.',
      "You don't give up, do you? My miners would like you.",
      'Wait here a moment. I have to get something out of my desk.',
    ],
    mid: {
      halfHp: "My team is getting tired. That doesn't happen often.",
      lastStand: "This is my last Ewamon. It won't go down easily.",
    },
    team: [m('pebblit', 29, 'Pebblehorn'), m('lithokrysm', 30, 'Shardlord'), m('thornback', 32, 'Basaltusk'), m('prismolith', 33, 'Prismwall')],
    reward: 2300,
    setsFlags: [],
  },
  {
    id: 'phantom_gym',
    stage: 'gym',
    order: 6,
    name: 'Nyx Hollow',
    title: 'Medium of Vesperveil',
    look: 'ninja_male',
    type: 'Ghost',
    badge: 'wraith',
    zoneId: 'vesperveil',
    pre: [
      "I'm glad you came. I know this is a hard day for you. Let's battle, it will clear your head.",
      "It gets dark in my gym, but my Ghost types won't hurt you. Shall we start?",
    ],
    post: [
      "You weren't scared at all, not even in the dark! Here, this is the Wraith Badge.",
      "You trusted your Ewamon, even when you couldn't see anything. I think that's why you won.",
      'Sit down with me for a moment. We have to talk about the Observatory.',
    ],
    mid: {
      halfHp: "You're doing so well. My Ghost types are getting nervous.",
      lastStand: "This is my last one. Please don't be afraid of it, even if it looks scary.",
    },
    team: [m('nerohat', 31, 'Velvet Hex'), m('nettlewisp', 32, 'Phantom Nett'), m('fedoraith', 33, 'Last Bow'), m('mismagmen', 35, 'Mindveil')],
    reward: 2700,
    setsFlags: [],
  },
  {
    id: 'iron_gym',
    stage: 'gym',
    order: 7,
    name: 'Marshal Rell',
    title: 'Commander of Forgewall',
    look: 'knight_male',
    type: 'Steel',
    badge: 'anvil',
    zoneId: 'forgewall',
    pre: [
      'I want to see for myself how strong your Ewamon are. This is a serious battle. I will not go easy on you.',
      'If you defeat me, you receive the Anvil Badge. Begin.',
    ],
    post: [
      'You have defeated me. This is the Anvil Badge. Wear it with pride.',
      'You were hit hard, and you did not step back. I respect that.',
      'Only one gym is left: Skyrend, high in the mountains. You will always be welcome in Forgewall.',
    ],
    mid: {
      halfHp: 'Half of our strength is gone. My team will not give up.',
      lastStand: 'This is my last Ewamon. It will stand until the end.',
    },
    team: [m('alloylark', 40, 'Sky Rivet'), m('gemknight', 41, 'Facet Guard'), m('rivetalon', 42, 'Spike Wing'), m('trenchtusk', 43, 'Earthplate'), m('acier', 45, 'Zangrift')],
    reward: 3200,
    setsFlags: [],
  },
  {
    // Phase D6: fights 2-on-2
    doubles: true,
    id: 'draco_gym',
    stage: 'gym',
    order: 8,
    name: 'Sylvane',
    title: 'Keeper of the Sky-Shrine',
    look: 'kimono_male',
    type: 'Dragon',
    badge: 'ascend',
    zoneId: 'skyrend',
    pre: [
      'Welcome. This is the last of the eight gyms. I battle with Dragons, and they are strong.',
      'We both send out two Ewamon at the same time. Think about which two work well together.',
    ],
    post: [
      'You have won. This is the Ascend Badge, the last of the eight. Congratulations.',
      'You looked after both of your Ewamon in every turn. That is what I wanted to see.',
      'Now go to Solenne, the capital. The League is there. On the way you will pass the Eclipse Shrine. Do visit it.',
    ],
    mid: {
      halfHp: 'You battle with a clear head. My team has to try harder now.',
      lastStand: 'This is the last of my Dragons. Give it your very best.',
    },
    team: [m('serpyre', 41, 'Drake Fang'), m('rexaloft', 42, 'Skyrender'), m('bloomdrake', 42, 'Canopymaw'), m('blizzraak', 44, 'Rimefang'), m('pyrothal', 46, 'Solwyrm')],
    reward: 4000,
    setsFlags: [],
  },
  {
    id: 'veil',
    stage: 'elite',
    order: 1,
    name: 'Warden Veil',
    title: 'Warden of the Sky-Shrine',
    look: 'ninja_male',
    type: 'Ghost',
    badge: null,
    zoneId: 'solenne',
    pre: [
      "I am Warden Veil. I have read the Office's book, so I know every place that it has turned grey.",
      'You tried to stop it. Now show me how well you battle.',
    ],
    post: ['You have won. I will write it down, and I am glad to do it.', 'Warden Aurelia is next. You will find her in the room behind this one.'],
    mid: {
      halfHp: 'My team has lost half of its strength. I did not expect that.',
      lastStand: 'This is my last Ewamon. Now it all depends on this one.',
    },
    team: [m('fedoraith', 48, 'Final Bow'), m('voidraith', 49, 'Nullshade'), m('toxshade', 50, 'Blightveil'), m('bankaiser', 54, 'Bankaiser')],
    reward: 6000,
    setsFlags: ['elite:veil:beaten'],
    bands: ['majin'],
  },
  {
    // Phase D6: fights 2-on-2
    doubles: true,
    id: 'aurelia',
    stage: 'elite',
    order: 2,
    name: 'Warden Aurelia',
    title: 'Warden of the Sky-Shrine',
    look: 'doctor_female_young',
    type: 'Fairy',
    badge: null,
    zoneId: 'solenne',
    pre: [
      'I am Warden Aurelia. I keep a list of every place that has not gone grey.',
      'We both send out two Ewamon at the same time. Show me how well yours work together.',
    ],
    post: [
      'You won, and you took good care of your team while you did it. Well done.',
      'Warden Kirei is next, in the room behind this one. After that, only the Champion is left.',
    ],
    mid: {
      halfHp: 'My team is getting tired, but it is not over yet.',
      lastStand: 'Only one left. I believe in it, just like you believe in yours.',
    },
    team: [m('cirrileap', 54, 'Skyleap'), m('velvetomb', 54, 'Duskpetal'), m('starwhim', 55, 'Wishfall'), m('gemknight', 56, 'Prismguard'), m('stellaria', 57, 'Starbloom')],
    reward: 7000,
    setsFlags: ['elite:aurelia:beaten'],
    bands: ['tenjin'],
  },
  {
    id: 'kirei',
    stage: 'elite',
    order: 3,
    name: 'Warden Kirei',
    title: 'Warden of the Sky-Shrine',
    look: 'starcounter',
    type: 'Psychic',
    badge: null,
    zoneId: 'solenne',
    pre: [
      'We meet again. I am Warden Kirei, and I keep the records of all twelve Dexes.',
      'Yours has done the most of all. Now show me how well you battle.',
    ],
    post: [
      'You beat me, even though I told you every move. That has never happened to me before.',
      "Champion Zeon is in the last room. If you win, you will hear the world's true name. Good luck.",
    ],
    mid: {
      halfHp: "Half of my team's strength is gone, and I even told you my moves. Well done.",
      lastStand: 'This is my last Ewamon. I will still tell you every move. That is a promise.',
    },
    team: [m('augurvane', 54, 'Omen'), m('auroracle', 55, 'Foreseer'), m('vysion', 55, 'Clear Eye'), m('archonosis', 56, 'Mindarch'), m('hollowolf', 57, 'Farsight')],
    reward: 8000,
    setsFlags: ['elite:kirei:beaten'],
  },
  {
    id: 'zeon',
    stage: 'champion',
    order: 1,
    name: 'Champion Zeon',
    title: 'Champion of Ewa',
    look: 'knight_golden_male',
    type: 'Dragon',
    badge: null,
    zoneId: 'solenne',
    pre: [
      "Hello, and welcome! I'm Zeon, the Champion. You beat all three Wardens, so you must be good.",
      "If you win, I'll tell you the world's true name. Ready?",
    ],
    post: [
      'Incredible! You beat every single one of my Ewamon. Nobody has ever done that before!',
      "Give me a second to catch my breath. There's something I have to tell you.",
    ],
    mid: {
      halfHp: "Half of my team's strength is gone! It's been a long time since I had to work this hard.",
      lastStand: "This is my last Ewamon! Show me everything you've got!",
    },
    team: [m('florasage', 48, 'Verdant Sage'), m('blizzraak', 48, 'Rimecaller'), m('rexaloft', 48, 'Skytyrant'), m('abyssrake', 49, 'Deepfang'), m('pyrothal', 50, 'Solwyrm'), m('zenryu', 57, 'Zenryu')],
    reward: 20000,
    setsFlags: ['champion:zeon:beaten'],
    bands: ['majin'],
  },
];

/** What each of them says when you lost to them (client: read once you stand up again). */
export const LEAGUE_LOSS: Readonly<Record<string, string>> = {
  verdant_gym: "Don't worry, everybody loses sometimes. Fire and Flying moves work well against my team. Rest a bit and try again!",
  blaze_gym: 'Good try! Fire is weak to Water, Rock and Ground, so bring one of those. Come back any time, the fire is always on!',
  tidal_gym: 'You lost this one. Try Grass moves next time, Water is weak to them. I will be here.',
  volt_gym: "That was fun! Electric types are weak to Ground moves, so try some of those. Come back soon, I'll be waiting!",
  stone_gym: "You lost, but you didn't run away. Rock is weak to Fighting and Steel moves. Try those next time.",
  phantom_gym: "Oh, I'm sorry. Take a rest first. Dark moves work very well against Ghost types, so come back with some of those.",
  iron_gym: 'You lost, but you fought bravely. Steel is weak to Fire. Train your team and try again.',
  draco_gym: 'This time I was stronger. Ice and Fairy moves are good against Dragons. Train, and come back when you are ready.',
  veil: 'You lost, but there is no hurry. Remember to use a different move every turn. Come back when your team is rested.',
  aurelia: 'It was a good battle, even though you lost. Fairy types are weak to Steel moves. Rest, and try again.',
  kirei: 'Do not be sad. Listen well when I tell you my move, and use Dark moves. Most of my team is weak to them.',
  zeon: "Don't be sad! Hardly anybody ever wins against me. Bring Ice and Fairy moves for my Dragons and come back, okay?",
};

export const BADGES: readonly BadgeDef[] = [
  { id: 'bloom', name: 'Bloom Badge', type: 'Grass', gym: 'verdant_gym' },
  { id: 'ember', name: 'Ember Badge', type: 'Fire', gym: 'blaze_gym' },
  { id: 'current', name: 'Current Badge', type: 'Water', gym: 'tidal_gym' },
  { id: 'circuit', name: 'Circuit Badge', type: 'Electric', gym: 'volt_gym' },
  { id: 'fault', name: 'Fault Badge', type: 'Rock', gym: 'stone_gym' },
  { id: 'wraith', name: 'Wraith Badge', type: 'Ghost', gym: 'phantom_gym' },
  { id: 'anvil', name: 'Anvil Badge', type: 'Steel', gym: 'iron_gym' },
  { id: 'ascend', name: 'Ascend Badge', type: 'Dragon', gym: 'draco_gym' },
];

/**
 * A league interaction listed here is refused (server `leagueRefusal`, client `gymPlan`) until the player holds the
 * flag: the leader's pre-fight beat in the leader's town must have played first.
 *
 * - `verdant_gym`, story-bible §6.1 / §5.4 / §11.1 name it: "content gates the gym interaction on `saw_thinning`
 *   so beat 3 precedes the fight".
 * - The other rows apply the same rule to every leader whose §5.3 beat is written as the fight's preamble (the beat
 *   ends by sending the player to the gym, or the leader's `pre` presupposes it) and which zone entry alone does not
 *   make eligible, so a player could otherwise fight first and hear the preamble after the badge (M3 progression
 *   audit, server IMPLEMENTATION-NOTES Part 6): b6 `forge_gratitude` ("…come to the gym"; it needs b5 on Ash Route,
 *   which lies past Cinderhold, so the player returns), b8 `drowned_harbour` (Maren introduces himself as
 *   harbourmaster *and* gym; b9 needs its flag), b10 `grid_numbers` ("…then come back and beat me"), b13
 *   `the_seam` ("Beat me at the gym…"; already first by §30.4.8 step 1, gated for symmetry), b15 `grove_gone`
 *   (Nyx's `pre`, "I know this is a hard day for you", follows it; b16 needs its flag), b21 `the_requisition` (Rell's gate
 *   stand precedes the Anvil Badge in the bible's play order), b24 `star_counts` ("Come and be
 *   judged."), and b31 `wardens_charge` ("Go through Veil, Aurelia, me, and then Zeon, and be told.") for the three
 *   Wardens and the Champion (§4.6.2: the Spire precedes the title).
 */
export const LEAGUE_STORY_GATES: Readonly<Record<string, string>> = {
  verdant_gym: 'saw_thinning',
  blaze_gym: 'heard_grey_year',
  tidal_gym: 'saw_old_harbour',
  volt_gym: 'saw_grid_draw',
  stone_gym: 'saw_seam',
  phantom_gym: 'grove_harvested',
  iron_gym: 'saw_requisition',
  draco_gym: 'saw_star_counts',
  veil: 'wardens_met',
  aurelia: 'wardens_met',
  kirei: 'wardens_met',
  zeon: 'wardens_met',
};

// ─── Phase D14: post-game rematches ──────────────────────────────────────────

/** Rematches (and the battle tower) unlock with this flag, the champion's win; never a story gate. */
export const POSTGAME_FLAG = 'champion:zeon:beaten';
/** A rematch pays the trainer's reward × this (rounded). */
export const LEAGUE_REMATCH_REWARD_MULTIPLIER = 1.5;
/** The same trainer again in the same week (the tower's Monday clock) pays the reward × this. */
export const LEAGUE_REMATCH_PRACTICE_MULTIPLIER = 0.5;
/** Days between two rematch wins against the same trainer (the `league:<id>:rematchAt` flag's set time). */
export const LEAGUE_REMATCH_COOLDOWN_DAYS = 1;
/** Rematch levels (inclusive). */
export const LEAGUE_REMATCH_LEVELS = Object.freeze({ min: 58, max: 75 });

/** `league:<id>:rematchAt`, written (cleared and re-set, so its set time moves) by every won rematch. */
export function leagueRematchFlag(leagueId: string): string {
  return `league:${leagueId}:rematchAt`;
}

/**
 * One rematch per league trainer: the same type flavour, from Lv 58 to 62 in Mirevale up to 72 to 75 with Zeon. The title falls at about Lv 58:
 * until 2026-12-24 the lowest rematch stood at 66 to 70, and nothing in the world was between the two (.design/third-hour.md). Originals evolved, a few new faces of the
 * trainer's type, the ace last. A legendary appears only where the original team carries that legendary (Veil's
 * bankaiser, Zeon's zenryu). Sylvane's glacinid and the Wardens' voltaura / galaxion went with the old trio
 * (2026-12-10): blizzraak / mesadrake, stellaria and hollowolf hold their slots; the new trio is on no team. Lines
 * are new writing in each voice.
 */
export const LEAGUE_REMATCH: readonly LeagueRematch[] = [
  {
    leagueId: 'verdant_gym',
    team: [m('bloomduck', 58, 'Petalquack'), m('briarvaunt', 58, 'Bramblewisp'), m('verdatide', 59, 'Mossbrook'), m('clementar', 59, 'Rootkeeper'), m('bloomsprite', 60, 'Grovelight'), m('thornback', 62, 'Mossclaw')],
    pre: ['The Champion is back in my gym! The trees have grown since last time, and so has my team.'],
    post: ["You won again! I'm already looking forward to the next time."],
    reward: 1200,
  },
  {
    leagueId: 'blaze_gym',
    team: [m('caldermole', 59, 'Ashdigger'), m('magmolith', 60, 'Forgestone'), m('ignispectre', 60, 'Coalghost'), m('solpyre', 61, 'Skyforge'), m('infernomorel', 62, 'Torchveil'), m('moblaze', 64, 'Embermane')],
    pre: ["There's my favourite Champion! I trained hard for this. Come on, let's battle!"],
    post: ['Ha! You are still too strong for me! Come back tomorrow, I will be here!'],
    reward: 1650,
  },
  {
    leagueId: 'tidal_gym',
    team: [m('frofloe', 60, 'Rimewake'), m('ripshell', 61, 'Keelbreaker'), m('wraithtide', 61, 'Fogbell'), m('kygra', 62, 'Ripplefin'), m('tsunamite', 63, 'Tidecrest'), m('abysspark', 65, 'Breaker')],
    pre: ['Back for another battle. Good. I have six Ewamon this time, so it will take you a bit longer.'],
    post: ["You win again. I'll be here tomorrow, if you want to do it once more."],
    reward: 2250,
  },
  {
    leagueId: 'volt_gym',
    team: [m('ironcarab', 61, 'Buzzscale'), m('luxtrik', 61, 'Neon Bolt'), m('thundrix', 62, 'Stormwire'), m('abysspark', 62, 'Gridtide'), m('raidori', 64, 'Ampclaw'), m('flowbot', 66, 'Overclock')],
    pre: ["I calculated my chances of beating you: thirty per cent! That's enough for me, let's go!"],
    post: ['You did it again! I have to change my whole plan. Come back tomorrow!'],
    reward: 2850,
  },
  {
    leagueId: 'stone_gym',
    team: [m('chrysotox', 62, 'Slagbiter'), m('resilithorn', 63, 'Quarrythorn'), m('magmolith', 63, 'Ironcore'), m('tsunamite', 63, 'Cliffbreaker'), m('thornback', 65, 'Basaltusk'), m('prismolith', 67, 'Prismwall')],
    pre: ["I built a stronger team after you beat me. Let's see if you can still win."],
    post: ['Still too good for me. Come back when you want another real fight.'],
    reward: 3450,
  },
  {
    leagueId: 'phantom_gym',
    team: [m('briarvaunt', 63, 'Phantom Nett'), m('ignispectre', 64, 'Velvet Hex'), m('voidraith', 64, 'Haunted Veil'), m('necrogeist', 65, 'Graveveil'), m('fedoraith', 66, 'Last Bow'), m('mismagmen', 68, 'Mindveil')],
    pre: ["Hello again, Champion. It's been so quiet here. My Ghost types were bored, so I'm glad you came."],
    post: ['You were wonderful again. Come back soon. We like having you here.'],
    reward: 4050,
  },
  {
    leagueId: 'iron_gym',
    team: [m('ironcarab', 64, 'Rivetshell'), m('glaciarm', 65, 'Frostplate'), m('gemknight', 65, 'Ward Plate'), m('trenchtusk', 66, 'Earthplate'), m('rivetalon', 67, 'Spike Wing'), m('acier', 69, 'Zangrift')],
    pre: ['Welcome, Champion. My team has trained every day since you defeated us. We are ready for you.'],
    post: ['You have won again. Well fought. We will train harder.'],
    reward: 4800,
  },
  {
    leagueId: 'draco_gym',
    team: [m('rexaloft', 66, 'Skybud'), m('abyssrake', 67, 'Deepcoil'), m('florasage', 68, 'Canopymaw'), m('blizzraak', 68, 'Frostmaw'), m('pyrothal', 70, 'Solwyrm'), m('mesadrake', 71, 'Rimefang')],
    pre: ['Welcome back, Champion. My Dragons are much stronger than last time. Let us see how you do.'],
    post: ['Another win. You still take good care of your Ewamon, and I am glad to see it.'],
    reward: 6000,
  },
  {
    leagueId: 'veil',
    team: [m('mismagmen', 68, 'Veilwhisper'), m('fedoraith', 68, 'Final Bow'), m('voidraith', 69, 'Nullshade'), m('toxshade', 69, 'Blightveil'), m('necrogeist', 70, 'Gravepage'), m('bankaiser', 72, 'Bankaiser')],
    pre: ['You came back. I enjoyed our last battle. This time I have brought six Ewamon.'],
    post: ['You win again. I will write it down, right under the last one.'],
    reward: 9000,
  },
  {
    leagueId: 'aurelia',
    team: [m('glimmereen', 69, 'Lightmote'), m('cirrileap', 69, 'Skyleap'), m('starwhim', 70, 'Wishfall'), m('gemknight', 70, 'Prismguard'), m('velvetomb', 71, 'Duskbloom'), m('stellaria', 73, 'Starbloom')],
    pre: ['Welcome back. My team has grown stronger, and I hope yours has too. Let us find out.'],
    post: ['Well done. Your whole team can be proud of itself.'],
    reward: 10500,
  },
  {
    leagueId: 'kirei',
    team: [m('auroracle', 69, 'Foreseer'), m('starwhim', 69, 'Dreamcount'), m('mismagmen', 70, 'Echoeye'), m('archonosis', 71, 'Mindarch'), m('hollowolf', 74, 'Farsight')],
    pre: ['There you are. I was hoping that you would come back. I still tell you every move, so listen well.'],
    post: ['You win again. Thank you for the battle. It is never boring with you.'],
    reward: 12000,
  },
  {
    leagueId: 'zeon',
    team: [m('florasage', 72, 'Verdant Sage'), m('blizzraak', 72, 'Rimecaller'), m('abyssrake', 73, 'Deepfang'), m('rexaloft', 73, 'Skytyrant'), m('pyrothal', 74, 'Solwyrm'), m('zenryu', 75, 'Zenryu')],
    pre: ["There you are! You're the Champion now, so I've had lots of time to train. Let's see if I can beat you this time!"],
    post: ["You beat me again! I'll train some more. Come back tomorrow, okay?"],
    reward: 30000,
  },
];
