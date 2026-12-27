/**
 * §3.4 QUESTS — the 14 rows of .design/roster-coverage.md §12.1, with the giver NpcDefs authored in zones.ts
 * and the `requires` chain in list order (q11/q12 chain on the mythical flags, not on q10).
 *
 * "Catch N" counts every catch of the whole journey (server game/quests.ts `witnessed`), not those since the quest opened. The numbers from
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
import { RECOLOUR_LAST, RECOLOUR_LAST_QUEST, RECOLOUR_LIST_FLAG, RECOLOUR_NAMES, RECOLOUR_PLACES, colourFlag, colourSpotFlag } from './recolour';
import { RING_FLAGS } from './ringForge';
import { ROUND, ROUND_FLAGS } from './windRound';
import { TALE_QUESTS } from './tales';
import { LEAGUE, POSTGAME_FLAG, leagueRematchFlag } from './league';

export const QUESTS: readonly QuestDef[] = [
  {
    id: 'q01_first_witness',
    title: 'Catch Three Ewamon',
    summary: 'Catch three Ewamon on Mire Route, then go back to Hessa.',
    giver: 'mirevale.archivist',
    zoneId: 'mirevale',
    act: 1,
    requires: [],
    objectives: [
      { id: 'reach_mire', label: 'Go to Mire Route', objective: { kind: 'reachZone', zoneId: 'mire_route' } },
      { id: 'witness_3', label: 'Catch 3 Ewamon', objective: { kind: 'catchSpecies', count: 3 } },
    ],
    rewards: { money: 600, items: { potion: 3, crest_orb: 3 }, creature: null, flag: null },
    talk: {
      open: "I keep this town's records, and I want to know what lives on Mire Route. Catch three Ewamon there, then come and show me.",
      done: 'Thank you! Now I know for sure what lives out there. Odd Pell on Mire Route keeps a list too, and he could use your help.',
    },
  },
  {
    id: 'q02_thin_hedgerow',
    title: 'By Day and by Night',
    summary: 'Catch a Seedrift by day and a Snapling after dark, both on Mire Route. Then go back to Odd Pell, the forager.',
    giver: 'mire_route.forager',
    zoneId: 'mire_route',
    act: 1,
    requires: ['q01_first_witness'],
    objectives: [
      { id: 'seedrift', label: 'Catch a Seedrift (by day)', objective: { kind: 'catchSpecific', species: 'seedrift' } },
      { id: 'snapling', label: 'Catch a Snapling (after dark)', objective: { kind: 'catchSpecific', species: 'snapling' } },
    ],
    // the orbs are for the road ahead: Ash Route is Fire (each quest used to pay the orbs of the road just walked)
    rewards: { money: 900, items: { ember_orb: 3, superpotion: 2 }, creature: null, flag: null },
    talk: {
      open: "I'm making a list of everything that lives in this hedge. Please catch a Seedrift by day, and a Snapling after dark.",
      done: 'Thank you, now my list is complete! And at dusk I saw a Seedrift and a Snapling together. They nodded at each other!',
    },
  },
  {
    id: 'q03_ember_yard',
    title: 'Work for the Yardmaster',
    summary: 'Beat Kindler Ysolde and catch a Fennorange on Ash Route. Win the Ember Badge from Karn too, then go back to Brann Sorrel.',
    giver: 'cinderhold.yardmaster',
    zoneId: 'cinderhold',
    act: 1,
    requires: ['q02_thin_hedgerow'],
    objectives: [
      { id: 'kindler', label: 'Beat Kindler Ysolde on Ash Route', objective: { kind: 'defeatTrainer', trainerId: 'ash_route.kindler' } },
      { id: 'fennorange', label: 'Catch a Fennorange', objective: { kind: 'catchSpecific', species: 'fennorange' } },
      { id: 'ember', label: 'Win the Ember Badge', objective: { kind: 'earnBadge', badge: 'ember' } },
    ],
    rewards: { money: 1400, items: { tide_orb: 3, revive: 1 }, creature: null, flag: null },
    talk: {
      open: 'I need strong people I can count on. Beat Kindler Ysolde on Ash Route, catch a Fennorange, and win the Ember Badge.',
      done: 'Good work! I wrote your name on the yard door in chalk. The ash wipes it off every day, so I write it again every morning.',
    },
  },
  {
    id: 'q04_drowned_harbour',
    title: 'The Ghost in the Harbour',
    summary: "Fish for Wraithtide in Saltmourn's harbour after dark, with the old rod. Win ten wild battles too, then go back to Captain Maren.",
    giver: 'saltmourn.harbourmaster',
    zoneId: 'saltmourn',
    act: 1,
    requires: ['q03_ember_yard'],
    objectives: [
      { id: 'wraithtide', label: 'Catch a Wraithtide (after dark, with the Old Rod)', objective: { kind: 'catchSpecific', species: 'wraithtide' } },
      { id: 'wild_10', label: 'Win 10 wild battles', objective: { kind: 'winBattles', format: 'wild', count: 10 } },
    ],
    rewards: { money: 2500, items: { dusk_orb: 3, crest_orb: 3 }, creature: null, flag: 'harbour_witness' },
    talk: {
      open: 'Wraithtide still remembers that this harbour was once mud. Fish for it here, after dark, so the truth is saved in your Dex.',
      done: "So now it's saved in your Dex: there was no harbour here, only mud. My grandfather's map was right all along. Thank you.",
    },
  },
  {
    id: 'q05_static_at_midnight',
    title: 'Who Is Eating the Cables?',
    summary: 'Catch an Ampmite on the Galvan Span, and a Darkone there after dark. Win the Circuit Badge too, then go back to Dov Marrat.',
    giver: 'stormrook.linekeeper',
    zoneId: 'stormrook',
    act: 1,
    requires: ['q04_drowned_harbour'],
    objectives: [
      { id: 'darkone', label: 'Catch a Darkone (after dark)', objective: { kind: 'catchSpecific', species: 'darkone' } },
      { id: 'ampmite', label: 'Catch an Ampmite', objective: { kind: 'catchSpecific', species: 'ampmite' } },
      { id: 'circuit', label: 'Win the Circuit Badge', objective: { kind: 'earnBadge', badge: 'circuit' } },
    ],
    // a held item anyone can wear: the TM Cross Poison that stood here taught nobody who did not know it already (Vesperveil sells it)
    rewards: { money: 2200, items: { 'Speed Scarf': 1, phantom_orb: 3, hyper_potion: 2 }, creature: null, flag: null },
    talk: {
      open: 'Ampmite and Darkone keep eating my power cables! Please catch one of each on the Galvan Span. Darkone only comes after dark.',
      done: 'Thank you! Nobody is eating my cables any more. I still heard a strange humming, but it was only Tam. He hums while he works!',
    },
  },
  {
    id: 'q06_the_deep_cut',
    title: 'Twenty for the Foreman',
    summary: 'Go to Deepcut, east of Marrowdig, and catch a Yahit. Catch 20 Ewamon in total too, then go back to Foreman Grell.',
    giver: 'marrowdig.foreman',
    zoneId: 'marrowdig',
    act: 2,
    requires: ['q05_static_at_midnight'],
    objectives: [
      { id: 'reach_deepcut', label: 'Go to Deepcut', objective: { kind: 'reachZone', zoneId: 'deepcut_route' } },
      { id: 'yahit', label: 'Catch a Yahit', objective: { kind: 'catchSpecific', species: 'yahit' } },
      { id: 'witness_30', label: 'Catch 20 Ewamon in total', objective: { kind: 'catchSpecies', count: 20 } },
    ],
    rewards: { money: 3000, items: { prism_orb: 3, rarecandy: 1, 'tm:Giga Drain': 1 }, creature: null, flag: null },
    talk: {
      open: "I'm forgetting how to do my own job, and that scares me. Please save twenty Ewamon in your Dex, and a Yahit from Deepcut too.",
      done: 'Twenty Ewamon that nobody can ever forget! Thank you. That gives an old miner some hope.',
    },
  },
  {
    id: 'q07_lens_and_latch',
    title: 'The Voices Nyx Hears',
    summary: 'Go to the Umbral Observatory near Vesperveil. Catch a Miscarmen on Hollow Road after dark, and 25 Ewamon in total. Then go back to Nyx.',
    giver: 'vesperveil.medium',
    zoneId: 'vesperveil',
    act: 2,
    requires: ['q06_the_deep_cut'],
    objectives: [
      { id: 'reach_observatory', label: 'Go to the Umbral Observatory', objective: { kind: 'reachZone', zoneId: 'umbral_observatory' } },
      { id: 'miscarmen', label: 'Catch a Miscarmen (after dark)', objective: { kind: 'catchSpecific', species: 'miscarmen' } },
      { id: 'witness_45', label: 'Catch 25 Ewamon in total', objective: { kind: 'catchSpecies', count: 25 } },
    ],
    rewards: { money: 4000, items: { phantom_orb: 3, full_heal: 3, 'tm:Shadow Ball': 1 }, creature: null, flag: null },
    talk: {
      open: "Please go into the Observatory for me. I hear voices from there every night, and I want to be sure that they're real.",
      done: 'So the people I hear are real! I was afraid that I was getting ill. Thank you, now I can sleep again.',
    },
  },
  {
    id: 'q08_anvil_debt',
    title: 'Help for the Wall Guards',
    summary: 'Bring three Full Heals to Quartermaster Anvard in Forgewall. Catch an Acier on Siege Road and win the Anvil Badge too.',
    giver: 'forgewall.quartermaster',
    zoneId: 'forgewall',
    act: 2,
    requires: ['q07_lens_and_latch'],
    objectives: [
      { id: 'deliver', label: 'Bring 3 Full Heals to Quartermaster Anvard', objective: { kind: 'deliverItem', item: 'full_heal', qty: 3, npcId: 'forgewall.quartermaster' } },
      { id: 'acier', label: 'Catch an Acier', objective: { kind: 'catchSpecific', species: 'acier' } },
      { id: 'anvil', label: 'Win the Anvil Badge', objective: { kind: 'earnBadge', badge: 'anvil' } },
    ],
    rewards: { money: 5000, items: { mythos_orb: 1, prism_orb: 3 }, creature: null, flag: null },
    talk: {
      open: "Three of my guards are ill, but they're too proud to ask for help. Could you bring me three full heals? Any shop has them.",
      done: "Thank you! I hid the full heals in the guards' boots, and they're all better now. You're one of us, and I mean that.",
    },
  },
  {
    id: 'q09_thin_air',
    title: 'The Lamp Thief of Skyrend',
    summary: 'Catch a Serpyre on the Ascent, east of Skyrend, and 30 Ewamon in total. Win the Ascend Badge too, then go back to Rowan Vane.',
    giver: 'skyrend.shrinekeeper',
    zoneId: 'skyrend',
    act: 2,
    requires: ['q08_anvil_debt'],
    objectives: [
      { id: 'serpyre', label: 'Catch a Serpyre', objective: { kind: 'catchSpecific', species: 'serpyre' } },
      { id: 'witness_60', label: 'Catch 30 Ewamon in total', objective: { kind: 'catchSpecies', count: 30 } },
      { id: 'ascend', label: 'Win the Ascend Badge', objective: { kind: 'earnBadge', badge: 'ascend' } },
    ],
    rewards: { money: 6000, items: { mythos_orb: 2, rarecandy: 2 }, creature: null, flag: null },
    talk: {
      open: 'A Serpyre steals a lamp from our shrine every week! Please catch one on the Ascent, so I can find out why they do it.',
      done: "Thank you! Now I understand. Serpyre just love the light. I'll leave one lamp outside for them, and they can have it.",
    },
  },
  {
    id: 'q10_restore_the_grove',
    title: 'Bring Back Mire Route',
    summary: "Hear the Office's news in Solenne, then help Wynn bring Mire Route back to life. Catch 40 Ewamon in total, then go back to Hessa.",
    giver: 'mirevale.archivist',
    zoneId: 'mirevale',
    act: 3,
    requires: ['q09_thin_air'],
    objectives: [
      { id: 'act3', label: "Hear the Office's news in Solenne", objective: { kind: 'flag', flag: 'act3_started' } },
      { id: 'restore', label: 'Bring Mire Route back to life', objective: { kind: 'restoreZone', zoneId: 'mire_route' } },
      { id: 'witness_80', label: 'Catch 40 Ewamon in total', objective: { kind: 'catchSpecies', count: 40 } },
    ],
    rewards: { money: 8000, items: { aether_orb: 1 }, creature: null, flag: 'grove_restored' },
    talk: {
      open: 'In forty-one years, no grey place has ever come back. But Wynn thinks you can save our road with your Dex. Please try!',
      done: "Our road is green again! No grey place has ever come back before. I wrote it down in the town's records, with your name.",
    },
  },
  {
    id: 'q11_first_night',
    title: 'Noxmyth, the First Night',
    summary: 'Beat Champion Zeon, beat Nyx Hollow again and catch 100 Ewamon in total. Then Noxmyth, the Ewamon of the very first night, joins you.',
    giver: null,
    zoneId: 'eclipse_shrine',
    act: 3,
    requires: [],
    objectives: [
      { id: 'champion', label: 'Beat Champion Zeon', objective: { kind: 'flag', flag: 'champion:zeon:beaten' } },
      { id: 'witness_100', label: 'Catch 100 Ewamon in total', objective: { kind: 'catchSpecies', count: 100 } },
      // it asked for five wins against other players, and on a quiet evening there is nobody to beat. The id stays: saves have rows under it
      { id: 'pvp_5', label: 'Beat Nyx Hollow again', objective: { kind: 'flag', flag: leagueRematchFlag('phantom_gym') } },
    ],
    rewards: { money: 10000, items: {}, creature: { species: 'noxmyth', level: 60 }, flag: 'mythical_night' },
    talk: { open: 'Noxmyth comes to a Champion who has caught a hundred Ewamon.', done: 'All the lamps at the Eclipse Shrine went out at once. Noxmyth, the Ewamon of the very first night, wants to come with you!' },
  },
  {
    id: 'q12_first_morning',
    title: 'Lumyth, the First Morning',
    summary: 'Get Noxmyth, catch 120 Ewamon in total and win 20 battles. Then Lumyth, the Ewamon of the very first morning, joins you.',
    giver: null,
    zoneId: 'celestial_spire',
    act: 3,
    requires: ['q11_first_night'],
    objectives: [
      { id: 'night_held', label: 'Get Noxmyth', objective: { kind: 'flag', flag: 'mythical_night' } },
      { id: 'witness_120', label: 'Catch 120 Ewamon in total', objective: { kind: 'catchSpecies', count: 120 } },
      { id: 'wins_20', label: 'Win 20 battles of any kind', objective: { kind: 'winBattles', format: 'any', count: 20 } },
    ],
    rewards: { money: 15000, items: {}, creature: { species: 'lumyth', level: 60 }, flag: 'mythical_morning' },
    talk: { open: 'Lumyth comes to a trainer who already has Noxmyth.', done: 'The sun came up an hour early at the Celestial Spire. Lumyth, the Ewamon of the very first morning, wants to come with you!' },
  },
  // The Harmonic Cycle: the mythical Elemutt line. Early, the berry-gardener trusts you with the pup that sneezes sparks
  // in her hedge; after the Champion, the four relic shrines (data/shrines.ts) and the Vial that wakes the Avatar State.
  {
    id: 'q13_unaligned_pup',
    title: 'The Puppy in the Hedge',
    summary: "Win 3 battles and catch 5 Ewamon. Then go back to the berry-gardener in Mirevale, and she'll give you the puppy from her hedge.",
    giver: 'mirevale.gardener',
    zoneId: 'mirevale',
    act: 1,
    requires: ['q01_first_witness'],
    objectives: [
      { id: 'wins_3', label: 'Win 3 battles', objective: { kind: 'winBattles', format: 'any', count: 3 } },
      { id: 'witness_5', label: 'Catch 5 Ewamon', objective: { kind: 'catchSpecies', count: 5 } },
    ],
    rewards: { money: 500, items: {}, creature: { species: 'elemutt', level: 5 }, flag: null },
    talk: {
      open: "There's a puppy in my hedge. It sneezes water and barks sparks! Win three battles, catch five Ewamon, and it can come with you.",
      done: 'Thank you for taking the puppy! My hedge is quiet now, but I do miss it a little. Please tell it that I said hello.',
    },
  },
  {
    id: 'q14_harmonic_cycle',
    title: 'Four Shrines, Four Guardians',
    summary: "Beat Champion Zeon. Then beat the guardians of the four shrines, and you'll get the Vial of Spirit Water, an item for Ravatar.",
    giver: null,
    zoneId: 'saltmourn',
    act: 3,
    requires: [],
    objectives: [
      { id: 'champion', label: 'Beat Champion Zeon', objective: { kind: 'flag', flag: 'champion:zeon:beaten' } },
      ...SHRINES.map((s) => ({
        id: s.relic,
        label: `Beat the guardian of ${s.label} in ${s.zoneId[0]!.toUpperCase()}${s.zoneId.slice(1)}`,
        objective: { kind: 'flag' as const, flag: interiorTrainerFlag(shrineGuardianId(s)) },
      })),
    ],
    rewards: { money: 20000, items: { [SPIRIT_WATER_VIAL]: 1 }, creature: null, flag: null },
    talk: { open: 'Four shrines, and a guardian to beat in each of them.', done: 'You beat all four guardians! This is the Vial of Spirit Water. Let a Ravatar hold it, and it can transform when its HP is low.' },
  },
  // Kelvyre, the divided mythical: a core of fire and a core of ice forced into one body in Forgewall's old foundry
  // laboratory. It answers only a trainer who has seen almost everything the world has to show.
  {
    id: 'q15_divided_core',
    title: 'The Ewamon in the Old Foundry',
    summary: 'Beat Champion Zeon, catch 140 Ewamon in total and win 30 battles. Then Kelvyre, who is half fire and half ice, joins you in Forgewall.',
    giver: null,
    zoneId: 'forgewall',
    act: 3,
    requires: [],
    objectives: [
      { id: 'champion', label: 'Beat Champion Zeon', objective: { kind: 'flag', flag: 'champion:zeon:beaten' } },
      { id: 'witness_140', label: 'Catch 140 Ewamon in total', objective: { kind: 'catchSpecies', count: 140 } },
      { id: 'wins_30', label: 'Win 30 battles of any kind', objective: { kind: 'winBattles', format: 'any', count: 30 } },
    ],
    rewards: { money: 20000, items: {}, creature: { species: 'kelvyre', level: 60 }, flag: 'mythical_divided' },
  },
  // The trio of Body, Mind and Soul (2026-12-10): the hands, the word and the name that came loose at the Spire
  // (beat `three_holds`). Optional, like every legendary: holding all three only pays.
  {
    id: 'q16_hands_word_name',
    title: 'The Three Oldest Ewamon',
    summary: "Varn's lens woke up three very old Ewamon. Find Titanox on the Ascent, Vespera on the Galvan Span and Necrion at the Observatory.",
    giver: null,
    zoneId: 'celestial_spire',
    act: 3,
    requires: [],
    objectives: [
      { id: 'loosed', label: 'Talk to Wynn at the Celestial Spire', objective: { kind: 'flag', flag: 'holds_loosed' } },
      { id: 'hands', label: 'Catch or beat Titanox, high up on the Ascent', objective: { kind: 'flag', flag: 'leg_titanox' } },
      { id: 'word', label: 'Catch or beat Vespera on the Galvan Span', objective: { kind: 'flag', flag: 'leg_vespera' } },
      { id: 'name', label: 'Catch or beat Necrion at the Umbral Observatory', objective: { kind: 'flag', flag: 'leg_necrion' } },
    ],
    rewards: { money: 30000, items: {}, creature: null, flag: 'holds_held' },
    talk: { open: 'Titanox, Vespera and Necrion are out there. Go and find them!', done: "You found Titanox, Vespera and Necrion! Wynn writes that she's proud of you, and that she finally slept through the night." },
  },
  // The second climb (.design/third-hour.md): the rematches were in every hall and nothing asked for them. The client's guide leads along them,
  // easiest first, between the old powers and the shrine guardians (guide/champion.ts).
  {
    id: 'q17_second_climb',
    title: 'Beat Them All Again',
    summary: 'All eight gym leaders, the three Wardens and Champion Zeon have trained since you beat them. Beat each of them one more time.',
    giver: null,
    zoneId: 'solenne',
    act: 3,
    requires: [],
    objectives: [
      { id: 'champion', label: 'Beat Champion Zeon', objective: { kind: 'flag', flag: POSTGAME_FLAG } },
      ...LEAGUE.map((l) => ({ id: l.id, label: `Beat ${l.name} again`, objective: { kind: 'flag' as const, flag: leagueRematchFlag(l.id) } })),
    ],
    rewards: { money: 50000, items: { rarecandy: 5, aether_orb: 2, max_revive: 3 }, creature: null, flag: null },
    talk: { open: 'Everybody you beat has been training hard. Go and see them again!', done: "You've beaten all twelve of them again! Warden Kirei wrote it down in the records. You're the first person who ever did that." },
  },
  // The bells of Skyrend (.design/skyrend.md): the steps are the room's flags, one after the other. Nothing else in the game waits for it.
  {
    id: 'q18_eight_bells',
    title: 'The Eight Bells of Skyrend',
    summary: "Nobody has rung Skyrend's eight bells for forty years, and now there's a sock on each one. Ask Rowan Vane how you can ring them again.",
    giver: null,
    zoneId: 'skyrend',
    act: 3,
    requires: [],
    objectives: [
      { id: 'reach', label: 'Go to Skyrend Peak', objective: { kind: 'reachZone', zoneId: ROUND.zoneId } },
      { id: 'book', label: "Read Rowan Vane's book about the bells", objective: { kind: 'flag', flag: ROUND_FLAGS.book } },
      { id: 'wool', label: 'Ask Ottla the spinner about the socks on the bells', objective: { kind: 'flag', flag: ROUND_FLAGS.wool } },
      { id: 'bells', label: 'Fly up from the perch and ring all eight bells', objective: { kind: 'flag', flag: ROUND_FLAGS.bells } },
      { id: 'oil', label: 'Talk to the astronomer, who heard the bells', objective: { kind: 'flag', flag: ROUND_FLAGS.oil } },
      { id: 'lamps', label: 'Light the lamps on all eight bells in one flight', objective: { kind: 'flag', flag: ROUND_FLAGS.lamps } },
    ],
    rewards: { money: 6000, items: { mythos_orb: 2, rarecandy: 2 }, creature: null, flag: null },
    talk: {
      open: 'Eight bells, and a sock on every one of them.',
      done: "All eight lamps are burning over Skyrend, and they'll stay lit for ever. Rowan Vane wrote your name in the book, under Wynn's.",
    },
  },
  // The ring anvil of Cinderhold (.design/cinderhold.md): the same way, the steps are the room's flags and nothing waits for it.
  {
    id: 'q19_own_ring',
    title: 'A Ring of Your Own',
    summary: "Every orb has a metal ring around it, and they're all made in Cinderhold. You can make your own! Ask the smith on the west side of town.",
    giver: null,
    zoneId: 'cinderhold',
    act: 1,
    requires: [],
    objectives: [
      { id: 'heard', label: 'Ask the smith about the rings', objective: { kind: 'flag', flag: RING_FLAGS.heard } },
      { id: 'tongs', label: 'Get the tongs from Brann Sorrel', objective: { kind: 'flag', flag: RING_FLAGS.tongs } },
      { id: 'old', label: 'Finish the old ring on the anvil', objective: { kind: 'flag', flag: RING_FLAGS.old } },
      { id: 'own', label: 'Make a ring of your own', objective: { kind: 'flag', flag: RING_FLAGS.own } },
    ],
    rewards: { money: 800, items: { ember_orb: 5 }, creature: null, flag: null },
    talk: {
      open: 'You can make your own ring at the anvil on the lava jetty.',
      done: 'Now every orb you throw has your own ring on it! Somebody at the bakery asked who made it, and everybody said your name.',
    },
  },
  // The side stories (data/tales.ts, SPEC §3.35): a row each, its steps the room's flags
  ...TALE_QUESTS,
  // The night line of Stormrook (.design/stormrook.md): the same.
  {
    id: 'q20_night_line',
    title: 'Light for the Dark Street',
    summary: 'One street in Stormrook goes dark at eight, because the telescope needs the power. Repair the old night line and give it light again.',
    giver: null,
    zoneId: 'stormrook',
    act: 1,
    requires: [],
    objectives: [
      { id: 'dark', label: "Look at the child's map of the dark street", objective: { kind: 'flag', flag: LINE_FLAGS.dark } },
      { id: 'reel', label: 'Ask Dov Marrat for the reel of wire', objective: { kind: 'flag', flag: LINE_FLAGS.reel } },
      { id: 'strung', label: 'Connect all five lamps with one wire', objective: { kind: 'flag', flag: LINE_FLAGS.strung } },
      { id: 'lit', label: 'Ask the meter-reader to check the dial', objective: { kind: 'flag', flag: LINE_FLAGS.lit } },
    ],
    rewards: { money: 2500, items: { hyper_potion: 3 }, creature: null, flag: null },
    talk: {
      open: 'Five street lamps, and one reel of wire to connect them.',
      done: "The dark street has light again! The five lamps use so little power that the telescope won't even miss it.",
    },
  },
  // The walk home in Vesperveil (.design/vesperveil.md): the same.
  {
    id: 'q21_all_in',
    title: 'The Lantern That Follows You',
    summary: "After dark, one of Vesperveil's lanterns follows people through the streets, because it wants to go home. Help it find the right house.",
    giver: null,
    zoneId: 'vesperveil',
    act: 2,
    requires: [],
    objectives: [
      { id: 'asked', label: 'Ask the lantern-maker about the lantern by the graveyard gate', objective: { kind: 'flag', flag: HOMEWARD_FLAGS.asked } },
      { id: 'walked', label: 'After dark, lead the lantern to its house without looking back', objective: { kind: 'flag', flag: HOMEWARD_FLAGS.walked } },
      { id: 'nyx', label: 'Tell Nyx Hollow what you heard at the door', objective: { kind: 'flag', flag: HOMEWARD_FLAGS.nyx } },
    ],
    rewards: { money: 3500, items: { dusk_orb: 5, full_heal: 2 }, creature: null, flag: null },
    talk: {
      open: 'A lantern floats through Vesperveil, and nobody is holding it.',
      done: "Linnet's lantern is home at last. Now Nyx knows who says 'All in' every night, and she says good night back.",
    },
  },
  // Bringing the colour back (.design/recolour.md): a row per place and one for the last, the steps the room's flags
  {
    id: 'q22_colour_ash',
    title: 'Colour for Ash Route',
    summary: 'The Office took the wild Ewamon on Ash Route, and it went grey. Call back Flampling, Embrock, Coalette and Moflame at the four spots where they used to live.',
    giver: null,
    zoneId: 'ash_route',
    act: 3,
    requires: [],
    objectives: [
      { id: 'list', label: "Get Quill's list in Solenne", objective: { kind: 'flag', flag: RECOLOUR_LIST_FLAG } },
      { id: 'flampling', label: 'Call back Flampling', objective: { kind: 'flag', flag: colourSpotFlag('ash_route', 0) } },
      { id: 'embrock', label: 'Call back Embrock', objective: { kind: 'flag', flag: colourSpotFlag('ash_route', 1) } },
      { id: 'coalette', label: 'Call back Coalette', objective: { kind: 'flag', flag: colourSpotFlag('ash_route', 2) } },
      { id: 'moflame', label: 'Call back Moflame', objective: { kind: 'flag', flag: colourSpotFlag('ash_route', 3) } },
    ],
    rewards: { money: 6000, items: { ember_orb: 5, hyper_potion: 3 }, creature: null, flag: null },
    talk: {
      open: 'Four spots, and one Ewamon to call back at each of them.',
      done: "The birds are back on Ash Route, and the red earth glows again! The charcoal burner thanks you with all his heart.",
    },
  },
  {
    id: 'q23_colour_tide',
    title: 'Colour for Tide Route',
    summary: 'The Office took the wild Ewamon on Tide Route, and it went grey. Call back Mudbub, Brookrawl, Slushpup and Glowtent at the four spots where they used to live.',
    giver: null,
    zoneId: 'tide_route',
    act: 3,
    requires: [],
    objectives: [
      { id: 'list', label: "Get Quill's list in Solenne", objective: { kind: 'flag', flag: RECOLOUR_LIST_FLAG } },
      { id: 'mudbub', label: 'Call back Mudbub', objective: { kind: 'flag', flag: colourSpotFlag('tide_route', 0) } },
      { id: 'brookrawl', label: 'Call back Brookrawl', objective: { kind: 'flag', flag: colourSpotFlag('tide_route', 1) } },
      { id: 'slushpup', label: 'Call back Slushpup', objective: { kind: 'flag', flag: colourSpotFlag('tide_route', 2) } },
      { id: 'glowtent', label: 'Call back Glowtent', objective: { kind: 'flag', flag: colourSpotFlag('tide_route', 3) } },
    ],
    rewards: { money: 6000, items: { dusk_orb: 5, hyper_potion: 3 }, creature: null, flag: null },
    talk: {
      open: 'Four spots, and one Ewamon to call back at each of them.',
      done: 'The marsh on Tide Route has its colour back, for the first time in thirty-five years. And all of the lamps burn!',
    },
  },
  {
    id: 'q24_colour_galvan',
    title: 'Colour for the Galvan Span',
    summary: 'The Office took the wild Ewamon on the Galvan Span, and it went grey. Call back Ampmite, Stormchick, Gustuff and Shardling at the four spots where they used to live.',
    giver: null,
    zoneId: 'galvan_route',
    act: 3,
    requires: [],
    objectives: [
      { id: 'list', label: "Get Quill's list in Solenne", objective: { kind: 'flag', flag: RECOLOUR_LIST_FLAG } },
      { id: 'ampmite', label: 'Call back Ampmite', objective: { kind: 'flag', flag: colourSpotFlag('galvan_route', 0) } },
      { id: 'stormchick', label: 'Call back Stormchick', objective: { kind: 'flag', flag: colourSpotFlag('galvan_route', 1) } },
      { id: 'gustuff', label: 'Call back Gustuff', objective: { kind: 'flag', flag: colourSpotFlag('galvan_route', 2) } },
      { id: 'shardling', label: 'Call back Shardling', objective: { kind: 'flag', flag: colourSpotFlag('galvan_route', 3) } },
    ],
    rewards: { money: 6000, items: { prism_orb: 3, full_heal: 3 }, creature: null, flag: null },
    talk: {
      open: 'Four spots, and one Ewamon to call back at each of them.',
      done: "Tam knows all of his words again! He says 'junction' to everybody he meets, just because he can.",
    },
  },
  {
    id: 'q25_colour_marrowdig',
    title: 'Colour for Marrowdig',
    summary: 'The Office took the wild Ewamon in Marrowdig, and it went grey. Call back Pebblit, Lithokrysm, Caldermole and Dustcub at the four spots where they used to live.',
    giver: null,
    zoneId: 'marrowdig',
    act: 3,
    requires: [],
    objectives: [
      { id: 'list', label: "Get Quill's list in Solenne", objective: { kind: 'flag', flag: RECOLOUR_LIST_FLAG } },
      { id: 'pebblit', label: 'Call back Pebblit', objective: { kind: 'flag', flag: colourSpotFlag('marrowdig', 0) } },
      { id: 'lithokrysm', label: 'Call back Lithokrysm', objective: { kind: 'flag', flag: colourSpotFlag('marrowdig', 1) } },
      { id: 'caldermole', label: 'Call back Caldermole', objective: { kind: 'flag', flag: colourSpotFlag('marrowdig', 2) } },
      { id: 'dustcub', label: 'Call back Dustcub', objective: { kind: 'flag', flag: colourSpotFlag('marrowdig', 3) } },
    ],
    rewards: { money: 6000, items: { prism_orb: 3, max_revive: 1 }, creature: null, flag: null },
    talk: {
      open: 'Four spots, and one Ewamon to call back at each of them.',
      done: 'The miners of Marrowdig remember how to do their work. Petra has taken the contract off her wall.',
    },
  },
  {
    id: 'q26_colour_hollow',
    title: 'Colour for Hollow Road',
    summary: 'The Office took the wild Ewamon on Hollow Road, and it went grey. Call back Nettlewisp, Zaptus, Hexroach and Murkrat at the four spots where they used to live.',
    giver: null,
    zoneId: 'hollow_route',
    act: 3,
    requires: [],
    objectives: [
      { id: 'list', label: "Get Quill's list in Solenne", objective: { kind: 'flag', flag: RECOLOUR_LIST_FLAG } },
      { id: 'nettlewisp', label: 'Call back Nettlewisp', objective: { kind: 'flag', flag: colourSpotFlag('hollow_route', 0) } },
      { id: 'zaptus', label: 'Call back Zaptus', objective: { kind: 'flag', flag: colourSpotFlag('hollow_route', 1) } },
      { id: 'hexroach', label: 'Call back Hexroach', objective: { kind: 'flag', flag: colourSpotFlag('hollow_route', 2) } },
      { id: 'murkrat', label: 'Call back Murkrat', objective: { kind: 'flag', flag: colourSpotFlag('hollow_route', 3) } },
    ],
    rewards: { money: 6000, items: { aether_orb: 1 }, creature: null, flag: null },
    talk: {
      open: 'Four spots, and one Ewamon to call back at each of them.',
      done: 'Hollow Road was the first place that ever went grey, forty-one years ago. Now it is in full colour again, thanks to you.',
    },
  },
  {
    id: RECOLOUR_LAST_QUEST,
    title: 'The Last Grey Place',
    summary: 'Bring the colour back to Ash Route, Tide Route, the Galvan Span, Marrowdig and Hollow Road. Then go to Varn at the Umbral Observatory.',
    giver: null,
    zoneId: 'umbral_observatory',
    act: 3,
    requires: [],
    objectives: [
      { id: 'list', label: "Get Quill's list in Solenne", objective: { kind: 'flag', flag: RECOLOUR_LIST_FLAG } },
      ...RECOLOUR_PLACES.map((p) => ({ id: p.zoneId, label: `Bring back ${RECOLOUR_NAMES[p.zoneId]!}`, objective: { kind: 'flag' as const, flag: colourFlag(p.zoneId) } })),
      { id: 'varn', label: 'Go to Varn at the Umbral Observatory', objective: { kind: 'flag', flag: colourFlag(RECOLOUR_LAST) } },
    ],
    rewards: { money: 25000, items: { aether_orb: 2, rarecandy: 5 }, creature: null, flag: null },
    talk: {
      open: 'Five places are grey, and then there is one more.',
      done: 'There are no grey places left that the Office made. Varn sent you a card with one word on it: your name. She wrote it from memory.',
    },
  },
  // Phase D5: the achievements (kind 'achievement', giver null) ride the same list, so they auto-progress and claim
  ...ACHIEVEMENTS,
  // the new trainer's checklist (kind 'checklist')
  FIRST_DAY,
];
