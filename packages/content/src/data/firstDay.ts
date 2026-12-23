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

/** The level a chosen partner joins at: about where the party stands after the first gym. */
export const FIRST_DAY_PARTNER_LEVEL = 10;

export const FIRST_DAY: QuestDef = {
  id: FIRST_DAY_ID,
  kind: 'checklist',
  title: 'First Day',
  summary: 'Wynn held three partners at the Seam and you took one. Finish your first day and a second one may walk with you.',
  giver: null,
  zoneId: 'mirevale',
  act: 1,
  requires: [],
  objectives: [
    { id: 'wynn', label: 'Meet Prof. Wynn', objective: { kind: 'flag', flag: 'met_wynn' } },
    { id: 'wild', label: 'Win a wild battle', objective: { kind: 'winBattles', format: 'wild', count: 1 } },
    { id: 'catch', label: 'Catch your first Ewamon', objective: { kind: 'catchSpecies', count: 1 } },
    { id: 'sable', label: 'Beat Sable on Mire Route', objective: { kind: 'flag', flag: 'met_sable' } },
    { id: 'three', label: 'Catch three Ewamons', objective: { kind: 'catchSpecies', count: 3 } },
    { id: 'team', label: 'Walk with a team of four', objective: { kind: 'partySize', count: 4 } },
    { id: 'bloom', label: 'Earn the Bloom Badge', objective: { kind: 'earnBadge', badge: 'bloom' } },
  ],
  rewards: {
    money: 1000,
    items: { crest_orb: 5, superpotion: 3 },
    creature: null,
    flag: null,
    choice: ['bramblecub', 'glimfin', 'cindercap'].map((species) => ({ species, level: FIRST_DAY_PARTNER_LEVEL })),
  },
};

/** The achievements celebrated as they happen, in no order of play. */
export const FIRSTS: readonly string[] = ['ach_catch_1', 'ach_evolve_1', 'ach_badge_1', 'ach_team_6', 'ach_shiny_1'];
