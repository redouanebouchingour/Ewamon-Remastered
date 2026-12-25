/**
 * §3.3 LEAGUE — 8 gyms, 3 Wardens (elite), Champion `zeon`. Ids, names, teams (with legacy nicknames) and
 * rewards are legacy league.js verbatim (but Mira's and Karn's teams, tuned 2026-12-24); titles, `pre`/`post` lines follow story-bible.md §4.4–§4.6
 * (each gym leader's concession line — the one with "recollection" — is post[1]). Team abilities/held items are
 * null (the server projects species.abilities[0]); no legacy team carried an item.
 * `mid` (Phase B7, client banner only) is new writing in each character's voice: `halfHp` when the team's total HP
 * first falls to half, `lastStand` when the last creature enters — no creature is named, since the replacement order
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
      'Good, you came. Mind the roots on your way in. They were here first.',
      'Roots first. Show me roots that held.',
    ],
    post: [
      'The Bloom Badge. Your roots held longer than mine.',
      "You held them like they were yours to keep. Maybe that's all a recollection needs.",
      "Stay a moment. There's something I want to give you, and something I want to ask.",
    ],
    mid: {
      halfHp: "Half my grove's down and the roots still hold. Don't get comfortable.",
      lastStand: 'Last root in the ground. Hold, like I taught you to.',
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
    title: 'Ash-Forge Master',
    look: 'viking_male',
    type: 'Fire',
    badge: 'ember',
    zoneId: 'cinderhold',
    pre: [
      "You've read the names on our stone. Good. Then we can fight like friends.",
      "This fire was my father's. Show me what yours can do.",
    ],
    post: [
      'The Ember Badge. Hot enough.',
      "The Office would call that a recollection. I'd call it a partner. Might be the same thing said twice.",
      'Saltmourn next. Maren reads waves. He also reads charts, and one of them is wrong.',
    ],
    mid: {
      halfHp: "Forge is running hot. Good. Means you're worth the coal.",
      lastStand: 'Last ember in the forge. Burn honest, partner.',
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
    pre: ['Maren. Harbourmaster, and gym when the tide allows.', "Read the wave, then own it. The Current Badge goes to those who don't drown."],
    post: [
      "The Current Badge. You didn't drown.",
      "Read the wave and you'll know it isn't water. It's a recollection of water. Same rules. Wetter.",
      "Don't run off. I want a word with you about Stormrook.",
    ],
    mid: {
      halfHp: "Tide's turning. Half my crew's in the brine. Read the next wave carefully.",
      lastStand: "Last wave I've got. It's the big one. Hold your breath.",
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
    title: 'Storm-Grid Keeper',
    look: 'casual2_female',
    type: 'Electric',
    badge: 'circuit',
    zoneId: 'stormrook',
    pre: ['Zia. Fast hands, faster voltage. Keep up if you can.', "Circuit Badge's on the line. Don't blink."],
    post: [
      'The Circuit Badge. Overclocked and outclassed. Me, this time.',
      "A hundred and four per cent, that last hit. There is no hundred and four. That recollection was lightning once and never got over it.",
      "Right. No more pretending it's a telescope. When you find out what I've been feeding, send me the number.",
    ],
    mid: {
      halfHp: "Fifty per cent capacity. I've run the grid on less. Keep up.",
      lastStand: "One unit left on the grid. Redline it. Everything you've got!",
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
    pre: ["You've seen my pit. Now see my wall.", 'Break yourself on the wall, or climb it. Your choice.'],
    post: [
      "The Fault Badge. It's a while since anybody got over that wall.",
      'A recollection of stone still breaks your hand. Ask mine.',
      "Don't go. There's a paper in this tin I want read to me.",
    ],
    mid: {
      halfHp: "Half the wall's down. The half that's left is the load-bearing half.",
      lastStand: 'Last stone standing. Go on, then. Climb it.',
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
    pre: ["Nyx Hollow. It's loud tonight. They're reading again, a mile east.", 'A clean mind still loses to a haunted field. Mind the whispers.'],
    post: [
      'The Wraith Badge. You kept your head in there. Most people I have to walk home.',
      "A recollection's only a ghost that decided to stay.",
      'Sit a little longer. I know where you have to go next.',
    ],
    mid: {
      halfHp: 'The whispers are getting louder. Half of them are mine. Listen.',
      lastStand: 'The last voice in the field. It will not go quietly.',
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
    title: 'Warden of Forgewall',
    look: 'knight_male',
    type: 'Steel',
    badge: 'anvil',
    zoneId: 'forgewall',
    pre: ["Rell. Soft teams don't leave this room. Show me plating.", 'The Anvil Badge is forged, not given.'],
    post: [
      'The Anvil Badge. Tempered.',
      "Plating's a recollection of being hit and not moving. Yours has it.",
      'Skyrend is next. It is uphill. Most things worth guarding are.',
    ],
    mid: {
      halfHp: "Dented. Not breached. Plating holds until it doesn't.",
      lastStand: "Last plate on the anvil. Strike true or don't strike.",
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
    pre: ['You have seen the charts. Now let the sky have a look at you.', 'I do not judge how hard you strike. I judge who is still standing beside you afterwards.'],
    post: [
      'The Ascend Badge. The sky answered you.',
      'Every recollection up here is older than my shrine. You made them answer anyway.',
      'Solenne is open to you now. So is the shrine above the Ascent. Count what you meet on the way.',
    ],
    mid: {
      halfHp: "Half the sky has spoken for you. The judgement isn't finished.",
      lastStand: "The shrine's last word. Hear it before you answer.",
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
    pre: ["I have read every line the Provision ever wrote. Show me one it can't.", 'Fourteen hundred pages. Every settled place. Every Seam closed. Begin.'],
    post: ['Recorded. You are a line the ledger does not have a column for.', 'Aurelia keeps the count of what is left. Go and add to it.'],
    mid: {
      halfHp: 'Half the ledger, struck through. The Provision has a column for that.',
      lastStand: 'The final page. Write something it cannot.',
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
    pre: ["I keep the count of what's left. You've been adding to it. Let's see how much.", 'The intact zones, the unspent Seams, the hospital\'s real stock. Show me you are worth keeping.'],
    post: ['Counted. Whole. I will write you into the second book.', 'Kirei keeps the record of the records. Twelve devices. Go and be the loudest.'],
    mid: {
      halfHp: 'Half my count, spent. I am recounting you instead.',
      lastStand: 'The last of my count. Make it a number worth keeping.',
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
    pre: ["Twelve Attestors. Yours is the loudest. Let's find out if it's the truest.", 'I keep the count of the counts. Show me yours can stand being read.'],
    post: ['True. Loud and true. That has not happened in nineteen years.', 'Zeon holds the name. Go through, and be told.'],
    mid: {
      halfHp: 'Loud, yes. Half my record agrees. Now be true for the other half.',
      lastStand: 'The last count. Read it, and let it read you.',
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
      "Zeon. Nineteen years I've held this room by out-holding everyone who came for it.",
      "You've been to enough Seams to deserve what I hold and you haven't spent one. Show me the rest.",
    ],
    post: ["…Held. Every one of them. You didn't spend a single one.", 'Lean in. There is something you have earned being told.'],
    mid: {
      halfHp: 'Half my room, gone. Nineteen years and I have never had to say that.',
      lastStand: 'The last thing I hold. Take it, if you can.',
    },
    team: [m('florasage', 48, 'Verdant Sage'), m('blizzraak', 48, 'Rimecaller'), m('rexaloft', 48, 'Skytyrant'), m('abyssrake', 49, 'Deepfang'), m('pyrothal', 50, 'Solwyrm'), m('zenryu', 57, 'Zenryu')],
    reward: 20000,
    setsFlags: ['champion:zeon:beaten'],
    bands: ['majin'],
  },
];

/** What each of them says when you lost to them (client: read once you stand up again). */
export const LEAGUE_LOSS: Readonly<Record<string, string>> = {
  verdant_gym: "Roots don't grow while you're watching them. Rest. Come back with the same team, a bit older.",
  blaze_gym: 'Cooled too fast, that is all. Bring it back and I will heat it again.',
  tidal_gym: "You read the wave fine. You just stood where it was going. Tide's back in an hour.",
  volt_gym: 'Tripped a breaker. Happens to the best of us, mostly to me. Reset and go again.',
  stone_gym: "The wall's still there. So are you. That's a draw where I come from.",
  phantom_gym: "It's quieter now, isn't it. They like you. Come back when you've slept.",
  iron_gym: "You bent. You didn't break. There's a difference, and I'll be here to measure it.",
  draco_gym: 'The judgement is not no. It is not yet. The sky keeps count in very small numbers.',
  veil: 'A line, struck through. Not removed. Write it again.',
  aurelia: 'I have counted what you have left. It is more than you think. Rest, and recount.',
  kirei: 'Loud. Not yet true. I will know the difference when you come back.',
  zeon: "Nineteen years of people going home from this room. Hardly any came back. I'd like it if you did.",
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
 * - `verdant_gym` — story-bible §6.1 / §5.4 / §11.1 name it: "content gates the gym interaction on `saw_thinning`
 *   so beat 3 precedes the fight".
 * - The other rows apply the same rule to every leader whose §5.3 beat is written as the fight's preamble (the beat
 *   ends by sending the player to the gym, or the leader's `pre` presupposes it) and which zone entry alone does not
 *   make eligible, so a player could otherwise fight first and hear the preamble after the badge (M3 progression
 *   audit, server IMPLEMENTATION-NOTES Part 6): b6 `forge_gratitude` ("…come to the gym"; it needs b5 on Ash Route,
 *   which lies past Cinderhold, so the player returns), b8 `drowned_harbour` (Maren introduces himself as
 *   harbourmaster *and* gym; b9 needs its flag), b10 `grid_numbers` ("…then come back and beat me"), b13
 *   `the_seam` ("Beat me at the gym…"; already first by §30.4.8 step 1, gated for symmetry), b15 `grove_gone`
 *   (Nyx's `pre` — "They're reading again" — follows it; b16 needs its flag), b21 `the_requisition` (Rell's gate
 *   stand precedes the Anvil Badge in the bible's play order), b24 `star_counts` ("Come and be
 *   judged."), and b31 `wardens_charge` ("Go through Veil, Aurelia, me, and then Zeon — and be told.") for the three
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

/** Rematches (and the battle tower) unlock with this flag — the champion's win; never a story gate. */
export const POSTGAME_FLAG = 'champion:zeon:beaten';
/** A rematch pays the trainer's reward × this (rounded). */
export const LEAGUE_REMATCH_REWARD_MULTIPLIER = 1.5;
/** The same trainer again in the same week (the tower's Monday clock) pays the reward × this. */
export const LEAGUE_REMATCH_PRACTICE_MULTIPLIER = 0.5;
/** Days between two rematch wins against the same trainer (the `league:<id>:rematchAt` flag's set time). */
export const LEAGUE_REMATCH_COOLDOWN_DAYS = 1;
/** Rematch levels (inclusive). */
export const LEAGUE_REMATCH_LEVELS = Object.freeze({ min: 58, max: 75 });

/** `league:<id>:rematchAt` — written (cleared and re-set, so its set time moves) by every won rematch. */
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
    pre: ["The Champion, back at my grove. The roots grew while you were away. Let's see if they hold you now."],
    post: ['Still roots that held. Come back when the grove has grown again.'],
    reward: 1200,
  },
  {
    leagueId: 'blaze_gym',
    team: [m('caldermole', 59, 'Ashdigger'), m('magmolith', 60, 'Forgestone'), m('ignispectre', 60, 'Coalghost'), m('solpyre', 61, 'Skyforge'), m('infernomorel', 62, 'Torchveil'), m('moblaze', 64, 'Embermane')],
    pre: ["I banked the forge for this. A Champion's fire against mine. Burn honest, partner."],
    post: ["Hot enough, still. The forge stays lit for you. Tomorrow, if you're game."],
    reward: 1650,
  },
  {
    leagueId: 'tidal_gym',
    team: [m('frofloe', 60, 'Rimewake'), m('ripshell', 61, 'Keelbreaker'), m('wraithtide', 61, 'Fogbell'), m('kygra', 62, 'Ripplefin'), m('tsunamite', 63, 'Tidecrest'), m('abysspark', 65, 'Breaker')],
    pre: ['The tide came back in, and so did you. This time I brought the whole crew. Read the wave.'],
    post: ['You rode it again. The harbour will be here tomorrow. So will I.'],
    reward: 2250,
  },
  {
    leagueId: 'volt_gym',
    team: [m('ironcarab', 61, 'Buzzscale'), m('luxtrik', 61, 'Neon Bolt'), m('thundrix', 62, 'Stormwire'), m('abysspark', 62, 'Gridtide'), m('raidori', 64, 'Ampclaw'), m('flowbot', 66, 'Overclock')],
    pre: ["I re-ran the numbers on you. Every line says I lose. I've rewired the grid anyway. Keep up."],
    post: ["Overclocked and outclassed, twice now. I'll have new numbers by tomorrow."],
    reward: 2850,
  },
  {
    leagueId: 'stone_gym',
    team: [m('chrysotox', 62, 'Slagbiter'), m('resilithorn', 63, 'Quarrythorn'), m('magmolith', 63, 'Ironcore'), m('tsunamite', 63, 'Cliffbreaker'), m('thornback', 65, 'Basaltusk'), m('prismolith', 67, 'Prismwall')],
    pre: ['The pit went deeper since you left. So did my team. Climb it again.'],
    post: ['Solid. Still solid. Come back when the wall grows back.'],
    reward: 3450,
  },
  {
    leagueId: 'phantom_gym',
    team: [m('briarvaunt', 63, 'Phantom Nett'), m('ignispectre', 64, 'Velvet Hex'), m('voidraith', 64, 'Haunted Veil'), m('necrogeist', 65, 'Graveveil'), m('fedoraith', 66, 'Last Bow'), m('mismagmen', 68, 'Mindveil')],
    pre: ['The field is quieter since you held your name. Some of them followed you home. Mind them.'],
    post: ['Head still clear in a haunted field. The whispers will be louder tomorrow.'],
    reward: 4050,
  },
  {
    leagueId: 'iron_gym',
    team: [m('ironcarab', 64, 'Rivetshell'), m('glaciarm', 65, 'Frostplate'), m('gemknight', 65, 'Ward Plate'), m('trenchtusk', 66, 'Earthplate'), m('rivetalon', 67, 'Spike Wing'), m('acier', 69, 'Zangrift')],
    pre: ['A Champion at my anvil. Good. Soft teams still do not leave this room. Show me plating.'],
    post: ['Tempered, again. The anvil will be hot tomorrow.'],
    reward: 4800,
  },
  {
    leagueId: 'draco_gym',
    team: [m('rexaloft', 66, 'Skybud'), m('abyssrake', 67, 'Deepcoil'), m('florasage', 68, 'Canopymaw'), m('blizzraak', 68, 'Frostmaw'), m('pyrothal', 70, 'Solwyrm'), m('mesadrake', 71, 'Rimefang')],
    pre: ['The shrine judged you once and named you holder. Now the sky wants to judge a Champion. Come.'],
    post: ['The sky answered you again. It does not tire of it. Neither do I.'],
    reward: 6000,
  },
  {
    leagueId: 'veil',
    team: [m('mismagmen', 68, 'Veilwhisper'), m('fedoraith', 68, 'Final Bow'), m('voidraith', 69, 'Nullshade'), m('toxshade', 69, 'Blightveil'), m('necrogeist', 70, 'Gravepage'), m('bankaiser', 72, 'Bankaiser')],
    pre: ['The ledger grew a column for you. I have been writing in it. Let us see if it reads true.'],
    post: ['Recorded, again. The column grows longer. Come back and lengthen it.'],
    reward: 9000,
  },
  {
    leagueId: 'aurelia',
    team: [m('glimmereen', 69, 'Lightmote'), m('cirrileap', 69, 'Skyleap'), m('starwhim', 70, 'Wishfall'), m('gemknight', 70, 'Prismguard'), m('velvetomb', 71, 'Duskbloom'), m('stellaria', 73, 'Starbloom')],
    pre: ['I recounted. Your number went up. Mine did too. Let us add them together.'],
    post: ['Counted, whole, again. The second book has room for tomorrow.'],
    reward: 10500,
  },
  {
    leagueId: 'kirei',
    team: [m('auroracle', 69, 'Foreseer'), m('starwhim', 69, 'Dreamcount'), m('mismagmen', 70, 'Echoeye'), m('archonosis', 71, 'Mindarch'), m('hollowolf', 74, 'Farsight')],
    pre: ['Still the loudest of the twelve. Let us find out if it is still the truest.'],
    post: ['True, again. Loud and true. I will be here to read it tomorrow.'],
    reward: 12000,
  },
  {
    leagueId: 'zeon',
    team: [m('florasage', 72, 'Verdant Sage'), m('blizzraak', 72, 'Rimecaller'), m('abyssrake', 73, 'Deepfang'), m('rexaloft', 73, 'Skytyrant'), m('pyrothal', 74, 'Solwyrm'), m('zenryu', 75, 'Zenryu')],
    pre: ['You hold the room now. I trained a year in a day. Take it from me again, if you can.'],
    post: ['Held, again. Every one of them. Come back tomorrow and I will hold harder.'],
    reward: 30000,
  },
];
