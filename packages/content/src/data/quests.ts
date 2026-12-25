/**
 * §3.4 QUESTS — the 14 rows of .design/roster-coverage.md §12.1, with the giver NpcDefs authored in zones.ts
 * and the `requires` chain in list order (q11/q12 chain on the mythical flags, not on q10).
 *
 * "Witness N" counts every catch of the whole journey (server game/quests.ts `witnessed`), not those since the quest opened. The numbers from
 * q06 on are what a player has by then and a handful more (.design/third-hour.md): they were 30, 45, 60 and 80, each counted from zero, 215
 * catches in all for somebody who arrives in Marrowdig with fifteen.
 */
import type { QuestDef } from '../types';
import { SPIRIT_WATER_VIAL } from './relics';
import { SHRINES, shrineGuardianId } from './shrines';
import { interiorTrainerFlag } from './interiors';
import { ACHIEVEMENTS } from './achievements';
import { FIRST_DAY } from './firstDay';
import { LINE_FLAGS } from './nightLine';
import { HOMEWARD_FLAGS } from './homeward';
import { RING_FLAGS } from './ringForge';
import { ROUND, ROUND_FLAGS } from './windRound';
import { TALE_QUESTS } from './tales';
import { LEAGUE, POSTGAME_FLAG, leagueRematchFlag } from './league';

export const QUESTS: readonly QuestDef[] = [
  {
    id: 'q01_first_witness',
    title: 'First Witness',
    summary: 'Hessa wants a record, not a hobby: walk to Mire Route and witness three Ewamon.',
    giver: 'mirevale.archivist',
    zoneId: 'mirevale',
    act: 1,
    requires: [],
    objectives: [
      { id: 'reach_mire', label: 'Reach Mire Route', objective: { kind: 'reachZone', zoneId: 'mire_route' } },
      { id: 'witness_3', label: 'Witness 3 Ewamon', objective: { kind: 'catchSpecies', count: 3 } },
    ],
    rewards: { money: 600, items: { potion: 3, crest_orb: 3 }, creature: null, flag: null },
    talk: {
      open: "Three, from Mire Route. Bring them held, not described.",
      done: "Three, and dated. That's a record. Odd Pell on the route keeps a worse one; go and correct him.",
    },
  },
  {
    id: 'q02_thin_hedgerow',
    title: 'The Thin Hedgerow',
    summary: 'Odd Pell keeps two rosters for one hedge. Witness a seedrift by day and a snapling after dark.',
    giver: 'mire_route.forager',
    zoneId: 'mire_route',
    act: 1,
    requires: ['q01_first_witness'],
    objectives: [
      { id: 'seedrift', label: 'Witness a Seedrift (day)', objective: { kind: 'catchSpecific', species: 'seedrift' } },
      { id: 'snapling', label: 'Witness a Snapling (night)', objective: { kind: 'catchSpecific', species: 'snapling' } },
    ],
    // the orbs are for the road ahead: Ash Route is Fire (each quest used to pay the orbs of the road just walked)
    rewards: { money: 900, items: { ember_orb: 3, superpotion: 2 }, creature: null, flag: null },
    talk: {
      open: "One by day, one after dark. The night half of the page is always the emptier half.",
      done: "Both rosters, filled. And there's one minute at dusk when they're both out. They nod. I'd always gone home by then.",
    },
  },
  {
    id: 'q03_ember_yard',
    title: 'The Ember Yard',
    summary: 'Brann Sorrel calls you useful if you beat the kindler on the road, witness a fennorange and take the Ember Badge.',
    giver: 'cinderhold.yardmaster',
    zoneId: 'cinderhold',
    act: 1,
    requires: ['q02_thin_hedgerow'],
    objectives: [
      { id: 'kindler', label: 'Defeat Kindler Ysolde on Ash Route', objective: { kind: 'defeatTrainer', trainerId: 'ash_route.kindler' } },
      { id: 'fennorange', label: 'Witness a Fennorange', objective: { kind: 'catchSpecific', species: 'fennorange' } },
      { id: 'ember', label: 'Earn the Ember Badge', objective: { kind: 'earnBadge', badge: 'ember' } },
    ],
    rewards: { money: 1400, items: { tide_orb: 3, revive: 1 }, creature: null, flag: null },
    talk: {
      open: "Kindler on the road, fennorange in the ash, Karn in his forge. Do all three and I'll call you useful. I've called two people useful.",
      done: "Useful. There. It's on the yard door, in chalk. The ash has it off by noon, so I write it up again every morning.",
    },
  },
  {
    id: 'q04_drowned_harbour',
    title: 'The Drowned Harbour',
    summary: 'Maren wants the mudflat held somewhere he can point at. Fish the wraithtide out of the harbour after dark and win ten wild battles.',
    giver: 'saltmourn.harbourmaster',
    zoneId: 'saltmourn',
    act: 1,
    requires: ['q03_ember_yard'],
    objectives: [
      { id: 'wraithtide', label: 'Witness a Wraithtide (night, Old Rod)', objective: { kind: 'catchSpecific', species: 'wraithtide' } },
      { id: 'wild_10', label: 'Win 10 wild battles', objective: { kind: 'winBattles', format: 'wild', count: 10 } },
    ],
    rewards: { money: 2500, items: { dusk_orb: 3, crest_orb: 3 }, creature: null, flag: 'harbour_witness' },
    talk: {
      open: "After dark, with the rod I gave you, off the quay. It bites when it's sure nobody else is looking.",
      done: "It's held, then. The mudflat. My grandfather would have shaken your hand and got mud on it.",
    },
  },
  {
    id: 'q05_static_at_midnight',
    title: 'Static at Midnight',
    summary: 'Dov Marrat wants the two things that chew insulation: a darkone from the span after dark and an ampmite from the substation.',
    giver: 'stormrook.linekeeper',
    zoneId: 'stormrook',
    act: 1,
    requires: ['q04_drowned_harbour'],
    objectives: [
      { id: 'darkone', label: 'Witness a Darkone (night)', objective: { kind: 'catchSpecific', species: 'darkone' } },
      { id: 'ampmite', label: 'Witness an Ampmite', objective: { kind: 'catchSpecific', species: 'ampmite' } },
      { id: 'circuit', label: 'Earn the Circuit Badge', objective: { kind: 'earnBadge', badge: 'circuit' } },
    ],
    // a held item anyone can wear: the TM Cross Poison that stood here taught nobody who did not know it already (Vesperveil sells it)
    rewards: { money: 2200, items: { 'Speed Scarf': 1, phantom_orb: 3, hyper_potion: 2 }, creature: null, flag: null },
    talk: {
      open: "Something chews my line, and something hums on it. Ampmite any hour, darkone after dark. Bring me both and we'll see what's left.",
      done: "The chewing's stopped. The hum hasn't. So I walked out to the third pylon, and it's Tam. He hums while he works. That one stays in.",
    },
  },
  {
    id: 'q06_the_deep_cut',
    title: 'The Deep Cut',
    summary: 'Foreman Grell is counting. Reach Deepcut, witness a yahit in the lower cut, and bring your count to twenty.',
    giver: 'marrowdig.foreman',
    zoneId: 'marrowdig',
    act: 2,
    requires: ['q05_static_at_midnight'],
    objectives: [
      { id: 'reach_deepcut', label: 'Reach Deepcut', objective: { kind: 'reachZone', zoneId: 'deepcut_route' } },
      { id: 'yahit', label: 'Witness a Yahit', objective: { kind: 'catchSpecific', species: 'yahit' } },
      { id: 'witness_30', label: 'Witness 20 Ewamon in all', objective: { kind: 'catchSpecies', count: 20 } },
    ],
    rewards: { money: 3000, items: { prism_orb: 3, rarecandy: 1, 'tm:Giga Drain': 1 }, creature: null, flag: null },
    talk: {
      open: "Yahit in the lower cut, and twenty in that device. I'm at nineteen names for the shaft, so we'll finish about even.",
      done: "Twenty. Good round number to come back up with. Sixty-one was better, but that one's taken.",
    },
  },
  {
    id: 'q07_lens_and_latch',
    title: 'Lens and Latch',
    summary: 'Nyx hears a room a mile east. Stand in it, witness a miscarmen, and bring your count to twenty-five.',
    giver: 'vesperveil.medium',
    zoneId: 'vesperveil',
    act: 2,
    requires: ['q06_the_deep_cut'],
    objectives: [
      { id: 'reach_observatory', label: 'Reach the Umbral Observatory', objective: { kind: 'reachZone', zoneId: 'umbral_observatory' } },
      { id: 'miscarmen', label: 'Witness a Miscarmen (night)', objective: { kind: 'catchSpecific', species: 'miscarmen' } },
      { id: 'witness_45', label: 'Witness 25 Ewamon in all', objective: { kind: 'catchSpecies', count: 25 } },
    ],
    rewards: { money: 4000, items: { phantom_orb: 3, full_heal: 3, 'tm:Shadow Ball': 1 }, creature: null, flag: null },
    talk: {
      open: "Miscarmen come out on Hollow Road when it's dark and you're quiet. I'd go with you, but they stop when I listen.",
      done: "You stood in it. So it is a room. I've been hearing a room all this time, and not a sickness.",
    },
  },
  {
    id: 'q08_anvil_debt',
    title: 'Anvil Debt',
    summary: 'Sef Anvard counts you one of Forgewall\'s for three full heals, an acier from the road and the Anvil Badge.',
    giver: 'forgewall.quartermaster',
    zoneId: 'forgewall',
    act: 2,
    requires: ['q07_lens_and_latch'],
    objectives: [
      { id: 'deliver', label: 'Deliver 3 Full Heals to the quartermaster', objective: { kind: 'deliverItem', item: 'full_heal', qty: 3, npcId: 'forgewall.quartermaster' } },
      { id: 'acier', label: 'Witness an Acier', objective: { kind: 'catchSpecific', species: 'acier' } },
      { id: 'anvil', label: 'Earn the Anvil Badge', objective: { kind: 'earnBadge', badge: 'anvil' } },
    ],
    rewards: { money: 5000, items: { mythos_orb: 1, prism_orb: 3 }, creature: null, flag: null },
    talk: {
      open: "Three full heals, over this counter. Acier's out on the Siege Road, in the hulks. The badge you know about.",
      done: "Paid. Three of the watch had a cough they wouldn't tell me about. They've each found a full heal in a boot. You're on the roll. Say nothing.",
    },
  },
  {
    id: 'q09_thin_air',
    title: 'Thin Air',
    summary: 'Rowan Vane opens the upper room to a holder with a serpyre, thirty witnessed and the Ascend Badge.',
    giver: 'skyrend.shrinekeeper',
    zoneId: 'skyrend',
    act: 2,
    requires: ['q08_anvil_debt'],
    objectives: [
      { id: 'serpyre', label: 'Witness a Serpyre', objective: { kind: 'catchSpecific', species: 'serpyre' } },
      { id: 'witness_60', label: 'Witness 30 Ewamon in all', objective: { kind: 'catchSpecies', count: 30 } },
      { id: 'ascend', label: 'Earn the Ascend Badge', objective: { kind: 'earnBadge', badge: 'ascend' } },
    ],
    rewards: { money: 6000, items: { mythos_orb: 2, rarecandy: 2 }, creature: null, flag: null },
    talk: {
      open: "The serpyre keep to the Ascent, unless somebody up here lights a lamp. They can't leave a lamp alone.",
      done: "Then the upper room is yours to stand in. There's nothing in it but the sky. That's what it's for.",
    },
  },
  {
    id: 'q10_restore_the_grove',
    title: 'Restore the Grove',
    summary: 'After the Permanence notice, Hessa asks for the first settled Seam in forty-one years to come back: yours.',
    giver: 'mirevale.archivist',
    zoneId: 'mirevale',
    act: 3,
    requires: ['q09_thin_air'],
    objectives: [
      { id: 'act3', label: 'Hear the Permanence notice in Solenne', objective: { kind: 'flag', flag: 'act3_started' } },
      { id: 'restore', label: 'Re-remember Mire Route', objective: { kind: 'restoreZone', zoneId: 'mire_route' } },
      { id: 'witness_80', label: 'Witness 40 Ewamon in all', objective: { kind: 'catchSpecies', count: 40 } },
    ],
    rewards: { money: 8000, items: { aether_orb: 1 }, creature: null, flag: 'grove_restored' },
    talk: {
      open: "Forty-one years of settled Seams on these shelves, and not one came back. I've left a page open.",
      done: "Returned. I had to look up how to write it. There was no column for that word, so I've made one.",
    },
  },
  {
    id: 'q11_first_night',
    title: 'First Night',
    summary: 'The shrine counts the holder when the count is reached: the title, a hundred witnessed, and the medium who hears the dark beaten once more.',
    giver: null,
    zoneId: 'eclipse_shrine',
    act: 3,
    requires: [],
    objectives: [
      { id: 'champion', label: 'Beat Champion Zeon', objective: { kind: 'flag', flag: 'champion:zeon:beaten' } },
      { id: 'witness_100', label: 'Witness 100 Ewamon in all', objective: { kind: 'catchSpecies', count: 100 } },
      // it asked for five wins against other players, and on a quiet evening there is nobody to beat. The id stays: saves have rows under it
      { id: 'pvp_5', label: 'Beat Nyx Hollow again', objective: { kind: 'flag', flag: leagueRematchFlag('phantom_gym') } },
    ],
    rewards: { money: 10000, items: {}, creature: { species: 'noxmyth', level: 60 }, flag: 'mythical_night' },
    talk: { open: 'The shrine is still counting.', done: 'The lamps at the Eclipse Shrine went out one by one, and nobody minded. It has come to be counted.' },
  },
  {
    id: 'q12_first_morning',
    title: 'First Morning',
    summary: 'The first morning comes to be counted last of all: the first night held, a hundred and twenty witnessed, twenty wins.',
    giver: null,
    zoneId: 'celestial_spire',
    act: 3,
    requires: ['q11_first_night'],
    objectives: [
      { id: 'night_held', label: 'Hold the first night', objective: { kind: 'flag', flag: 'mythical_night' } },
      { id: 'witness_120', label: 'Witness 120 Ewamon in all', objective: { kind: 'catchSpecies', count: 120 } },
      { id: 'wins_20', label: 'Win 20 battles of any kind', objective: { kind: 'winBattles', format: 'any', count: 20 } },
    ],
    rewards: { money: 15000, items: {}, creature: { species: 'lumyth', level: 60 }, flag: 'mythical_morning' },
    talk: { open: 'The Spire is still counting.', done: 'It got light on the Spire an hour early. The keeper wrote down the time, and then your name.' },
  },
  // The Harmonic Cycle: the mythical Elemutt line. Early, the berry-gardener trusts you with the pup that sneezes sparks
  // in her hedge; after the Champion, the four relic shrines (data/shrines.ts) and the Vial that wakes the Avatar State.
  {
    id: 'q13_unaligned_pup',
    title: 'The Unaligned Pup',
    summary: 'A pup in the berry hedge barks embers and sneezes puddles. The gardener will trust it to someone who can win a fight or three.',
    giver: 'mirevale.gardener',
    zoneId: 'mirevale',
    act: 1,
    requires: ['q01_first_witness'],
    objectives: [
      { id: 'wins_3', label: 'Win 3 battles', objective: { kind: 'winBattles', format: 'any', count: 3 } },
      { id: 'witness_5', label: 'Witness 5 Ewamon', objective: { kind: 'catchSpecies', count: 5 } },
    ],
    rewards: { money: 500, items: {}, creature: { species: 'elemutt', level: 5 }, flag: null },
    talk: {
      open: "There's a pup in my hedge. It sneezed a puddle, then the puddle caught fire. Win a few fights, catch a few more, and I'll trust you with it.",
      done: "Quiet hedge now. I'd got used to the sparks. You'll tell it I said hello?",
    },
  },
  {
    id: 'q14_harmonic_cycle',
    title: 'The Harmonic Cycle',
    summary: 'Four shrines keep the relics of the old masters. Beat the Champion, then prove yourself to each guardian; the Vial of Spirit Water is for whoever holds all four.',
    giver: null,
    zoneId: 'saltmourn',
    act: 3,
    requires: [],
    objectives: [
      { id: 'champion', label: 'Beat Champion Zeon', objective: { kind: 'flag', flag: 'champion:zeon:beaten' } },
      ...SHRINES.map((s) => ({
        id: s.relic,
        label: `Prove yourself in ${s.label}, ${s.zoneId[0]!.toUpperCase()}${s.zoneId.slice(1)}`,
        objective: { kind: 'flag' as const, flag: interiorTrainerFlag(shrineGuardianId(s)) },
      })),
    ],
    rewards: { money: 20000, items: { [SPIRIT_WATER_VIAL]: 1 }, creature: null, flag: null },
    talk: { open: 'Four shrines, four guardians.', done: 'Four keepers, one parcel, no letter. Give the vial to a Ravatar and stand back a little.' },
  },
  // Kelvyre, the divided mythical: a core of fire and a core of ice forced into one body in Forgewall's old foundry
  // laboratory. It answers only a trainer who has seen almost everything the world has to show.
  {
    id: 'q15_divided_core',
    title: 'The Divided Core',
    summary: 'Something in the sealed foundry lab burns on one side and freezes on the other. It will only come out for the Champion who has witnessed a hundred and forty and won thirty fights.',
    giver: null,
    zoneId: 'forgewall',
    act: 3,
    requires: [],
    objectives: [
      { id: 'champion', label: 'Beat Champion Zeon', objective: { kind: 'flag', flag: 'champion:zeon:beaten' } },
      { id: 'witness_140', label: 'Witness 140 Ewamon in all', objective: { kind: 'catchSpecies', count: 140 } },
      { id: 'wins_30', label: 'Win 30 battles of any kind', objective: { kind: 'winBattles', format: 'any', count: 30 } },
    ],
    rewards: { money: 20000, items: {}, creature: { species: 'kelvyre', level: 60 }, flag: 'mythical_divided' },
  },
  // The trio of Body, Mind and Soul (2026-12-10): the hands, the word and the name that came loose at the Spire
  // (beat `three_holds`). Optional, like every legendary: holding all three only pays.
  {
    id: 'q16_hands_word_name',
    title: 'Hands, Word, Name',
    summary: "Three of the oldest holds came loose at the Spire. Wynn wants each of them witnessed, so the name is held in more places than one.",
    giver: null,
    zoneId: 'celestial_spire',
    act: 3,
    requires: [],
    objectives: [
      { id: 'loosed', label: 'Hear Wynn at the Spire', objective: { kind: 'flag', flag: 'holds_loosed' } },
      { id: 'hands', label: 'Witness the hands in the cirque on the Ascent', objective: { kind: 'flag', flag: 'leg_titanox' } },
      { id: 'word', label: 'Witness the word on the Galvan Span', objective: { kind: 'flag', flag: 'leg_vespera' } },
      { id: 'name', label: 'Witness the name at the great lens', objective: { kind: 'flag', flag: 'leg_necrion' } },
    ],
    rewards: { money: 30000, items: {}, creature: null, flag: 'holds_held' },
    talk: { open: 'Hands, a word, a name. One of each.', done: "Wynn writes that she slept through the night. She doesn't say since when she hadn't." },
  },
  // The second climb (.design/third-hour.md): the rematches were in every hall and nothing asked for them. The client's guide leads along them,
  // easiest first, between the old powers and the shrine guardians (guide/champion.ts).
  {
    id: 'q17_second_climb',
    title: 'The Second Climb',
    summary: 'Eight leaders, three Wardens and Zeon have all trained since you beat them. Go round once more, from the grove to the last room.',
    giver: null,
    zoneId: 'solenne',
    act: 3,
    requires: [],
    objectives: [
      { id: 'champion', label: 'Beat Champion Zeon', objective: { kind: 'flag', flag: POSTGAME_FLAG } },
      ...LEAGUE.map((l) => ({ id: l.id, label: `Beat ${l.name} again`, objective: { kind: 'flag' as const, flag: leagueRematchFlag(l.id) } })),
    ],
    rewards: { money: 50000, items: { rarecandy: 5, aether_orb: 2, max_revive: 3 }, creature: null, flag: null },
    talk: { open: 'They have all been training.', done: 'Twelve of twelve, twice. Kirei has started a new page for it. There is one line on it so far.' },
  },
  // The bells of Skyrend (.design/skyrend.md): the steps are the room's flags, one after the other. Nothing else in the game waits for it.
  {
    id: 'q18_eight_bells',
    title: 'Eight Bells',
    summary: 'Skyrend hung a bell for every badge, and forty years ago it put a sock on each of them. Somebody ought to take them off.',
    giver: null,
    zoneId: 'skyrend',
    act: 3,
    requires: [],
    objectives: [
      { id: 'reach', label: 'Reach Skyrend Peak', objective: { kind: 'reachZone', zoneId: ROUND.zoneId } },
      { id: 'book', label: "Look into Rowan Vane's bell-book", objective: { kind: 'flag', flag: ROUND_FLAGS.book } },
      { id: 'wool', label: 'Ask Ottla the spinner about the socks', objective: { kind: 'flag', flag: ROUND_FLAGS.wool } },
      { id: 'bells', label: 'Fly up from the perch and ring all eight', objective: { kind: 'flag', flag: ROUND_FLAGS.bells } },
      { id: 'oil', label: 'See the astronomer, who heard them', objective: { kind: 'flag', flag: ROUND_FLAGS.oil } },
      { id: 'lamps', label: 'Light all eight on one round', objective: { kind: 'flag', flag: ROUND_FLAGS.lamps } },
    ],
    rewards: { money: 6000, items: { mythos_orb: 2, rarecandy: 2 }, creature: null, flag: null },
    talk: {
      open: 'Eight bells, eight socks.',
      done: "Eight lamps over Skyrend, and they stay lit. Rowan Vane has filled in the line under Wynn's.",
    },
  },
  // The ring anvil of Cinderhold (.design/cinderhold.md): the same way, the steps are the room's flags and nothing waits for it.
  {
    id: 'q19_own_ring',
    title: 'A Ring of Your Own',
    summary: 'The ring round an orb is Cinderhold work, and every one of them is the same. There is an anvil at the end of the lava jetty where people used to make their own.',
    giver: null,
    zoneId: 'cinderhold',
    act: 1,
    requires: [],
    objectives: [
      { id: 'heard', label: 'Ask the smith about the rings', objective: { kind: 'flag', flag: RING_FLAGS.heard } },
      { id: 'tongs', label: 'Get the tongs from Brann Sorrel', objective: { kind: 'flag', flag: RING_FLAGS.tongs } },
      { id: 'old', label: 'Finish the ring on the anvil', objective: { kind: 'flag', flag: RING_FLAGS.old } },
      { id: 'own', label: 'Make a ring of your own', objective: { kind: 'flag', flag: RING_FLAGS.own } },
    ],
    rewards: { money: 800, items: { ember_orb: 5 }, creature: null, flag: null },
    talk: {
      open: 'One anvil, one half ring.',
      done: 'Your ring is on every orb you throw. Somebody at the bakery asked who made it, and was told.',
    },
  },
  // The side stories (data/tales.ts, SPEC §3.35): a row each, its steps the room's flags
  ...TALE_QUESTS,
  // The night line of Stormrook (.design/stormrook.md): the same.
  {
    id: 'q20_night_line',
    title: 'The Night Line',
    summary: 'One street in Stormrook goes dark at eight, so there is enough for the telescope. The town used to have a line of its own for that, and the posts are still standing.',
    giver: null,
    zoneId: 'stormrook',
    act: 1,
    requires: [],
    objectives: [
      { id: 'dark', label: 'Look at the child\'s map of the dark', objective: { kind: 'flag', flag: LINE_FLAGS.dark } },
      { id: 'reel', label: 'Ask Dov Marrat for the reel', objective: { kind: 'flag', flag: LINE_FLAGS.reel } },
      { id: 'strung', label: 'String one line past all five lamps', objective: { kind: 'flag', flag: LINE_FLAGS.strung } },
      { id: 'lit', label: 'Have the meter-reader look at the dial', objective: { kind: 'flag', flag: LINE_FLAGS.lit } },
    ],
    rewards: { money: 2500, items: { hyper_potion: 3 }, creature: null, flag: null },
    talk: {
      open: 'Five lamps, one reel.',
      done: 'The quiet street has its lamps back. The meter-reader wrote it down, in very small figures.',
    },
  },
  // The walk home in Vesperveil (.design/vesperveil.md): the same.
  {
    id: 'q21_all_in',
    title: 'All In',
    summary: 'One of the lanterns of Vesperveil goes along behind people after dark, as far as they walk without looking round. Nobody has got far yet.',
    giver: null,
    zoneId: 'vesperveil',
    act: 2,
    requires: [],
    objectives: [
      { id: 'asked', label: 'Ask the lantern-maker about the hook by the graves', objective: { kind: 'flag', flag: HOMEWARD_FLAGS.asked } },
      { id: 'walked', label: 'After dark: walk the lantern home, and do not look round', objective: { kind: 'flag', flag: HOMEWARD_FLAGS.walked } },
      { id: 'nyx', label: 'Tell Nyx Hollow what you heard at the door', objective: { kind: 'flag', flag: HOMEWARD_FLAGS.nyx } },
    ],
    rewards: { money: 3500, items: { dusk_orb: 5, full_heal: 2 }, creature: null, flag: null },
    talk: {
      open: 'One lantern, and nobody holding it.',
      done: 'Everybody is in. Nyx Hollow has stopped writing down the last line. She answers it.',
    },
  },
  // Phase D5: the achievements (kind 'achievement', giver null) ride the same list, so they auto-progress and claim
  ...ACHIEVEMENTS,
  // the new trainer's checklist (kind 'checklist')
  FIRST_DAY,
];
