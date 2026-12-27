/**
 * The first hour (.design/first-hour.md): a new trainer's checklist, and the milestones worth a small celebration.
 *
 * `FIRST_DAY` is one `QuestDef { kind: 'checklist' }` on the server's one quest path: its steps are the road to the first
 * badge in the order a new player meets them, so following the guide completes it. The reward is a choice between the three
 * partners Wynn held at the Seam: the two the player did not take are the ones worth having. It gates nothing.
 *
 * `FIRSTS` names the achievements the client announces and claims the moment they happen (each pays its own reward).
 */
import type { QuestDef } from '../types';

export const FIRST_DAY_ID = 'fd_first_day';

/** Each partner joins one level under its evolution, and the reward's Rare Candy is that one: a first evolution with the first badge. */
const PARTNERS = [
  { species: 'bramblecub', level: 15 },
  { species: 'glimfin', level: 17 },
  { species: 'cindercap', level: 15 },
] as const;

export const FIRST_DAY: QuestDef = {
  id: FIRST_DAY_ID,
  kind: 'checklist',
  title: 'First Day',
  summary: 'Prof. Wynn had three partners, and you chose one. Finish this list, and a second one comes with you too.',
  giver: null,
  zoneId: 'mirevale',
  act: 1,
  requires: [],
  objectives: [
    { id: 'wynn', label: 'Meet Prof. Wynn', objective: { kind: 'flag', flag: 'met_wynn' } },
    { id: 'wild', label: 'Win a battle against a wild Ewamon', objective: { kind: 'winBattles', format: 'wild', count: 1 } },
    { id: 'catch', label: 'Catch your first Ewamon', objective: { kind: 'catchSpecies', count: 1 } },
    { id: 'sable', label: 'Beat Sable on Mire Route', objective: { kind: 'flag', flag: 'met_sable' } },
    { id: 'three', label: 'Catch 3 Ewamon', objective: { kind: 'catchSpecies', count: 3 } },
    { id: 'team', label: 'Have 4 Ewamon in your team', objective: { kind: 'partySize', count: 4 } },
    { id: 'bloom', label: 'Win the Bloom Badge from Mira', objective: { kind: 'earnBadge', badge: 'bloom' } },
  ],
  rewards: {
    money: 1000,
    items: { crest_orb: 5, superpotion: 3, rarecandy: 1 },
    creature: null,
    flag: null,
    choice: PARTNERS,
  },
};

/** The achievements celebrated as they happen, in no order of play. */
export const FIRSTS: readonly string[] = ['ach_catch_1', 'ach_evolve_1', 'ach_badge_1', 'ach_team_6', 'ach_shiny_1', 'ach_badge_2', 'ach_badge_3', 'ach_badge_4', 'ach_badge_5', 'ach_badge_6', 'ach_badge_7', 'ach_badge_8', 'ach_champion'];
