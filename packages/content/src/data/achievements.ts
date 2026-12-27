/**
 * Phase D5 — achievements: 30 milestones (and those that came later: the Original Party, the Dreamrift, Utopia, the first hour) modelled as `QuestDef { kind: 'achievement', giver: null, requires: [] }`.
 * They ride `QUESTS` (appended last), so the server's one quest code path auto-progresses them and
 * `POST /quests/claim` pays them. No tier requires the previous one: every tier counts from the first event, and
 * the absolute kinds (`dexCaught`, `loginStreak`) also catch up with progress made before they existed.
 * Rewards are small (money + a few consumables); none grants a creature or a flag.
 */
import { BADGE_ORDER } from '../types';
import type { BadgeId, QuestDef, QuestObjective } from '../types';
import { DEV_TEAM } from './devTeam';
import { tmItemId } from './progressionItems';
import { UTOPIA_LANDMARKS, UTOPIA_STAR_STONES, utopiaFoundFlag, utopiaStarFlag } from './utopia';

type Reward = QuestDef['rewards'];
const reward = (money: number, items: Readonly<Record<string, number>> = {}): Reward => ({ money, items, creature: null, flag: null });

function ach(id: string, title: string, summary: string, act: QuestDef['act'], objectives: QuestDef['objectives'], rewards: Reward): QuestDef {
  return { id, kind: 'achievement', title, summary, giver: null, zoneId: 'mirevale', act, requires: [], objectives, rewards };
}

const one = (id: string, label: string, objective: QuestObjective): QuestDef['objectives'] => [{ id, label, objective }];

/** The 11 legendary statics' win/catch flags (content `LEGENDARY_STATICS[].flag`). */
const STATIC_FLAGS: readonly (readonly [string, string])[] = [
  ['leg_raikitsune', 'Raikitsune'],
  ['leg_bankaiser', 'Bankaiser'],
  ['leg_necrion', 'Necrion'],
  ['leg_sunjaw', 'Sunjaw'],
  ['leg_titanox', 'Titanox'],
  ['leg_vespera', 'Vespera'],
  ['leg_voltaura', 'Voltaura'],
  ['leg_zenryu', 'Zenryu'],
  ['leg_voidraxis', 'Voidraxis'],
  ['leg_hyoryu', 'Hyoryu'],
  ['leg_astaroth', 'Astaroth'],
];

/** The quest flags of the three mythicals with Majin / Tenjin forms (content quests q12, q11, q15). */
const MYTHIC_BAND_FLAGS: readonly (readonly [string, string])[] = [
  ['mythical_morning', 'Lumyth'],
  ['mythical_night', 'Noxmyth'],
  ['mythical_divided', 'Kelvyre'],
];

/** The 12 league trainers (content `LEAGUE[].id`) with their display names. */
const LEAGUE_IDS: readonly (readonly [string, string])[] = [
  ['verdant_gym', 'Verdant Gym'],
  ['blaze_gym', 'Blaze Gym'],
  ['tidal_gym', 'Tidal Gym'],
  ['volt_gym', 'Volt Gym'],
  ['stone_gym', 'Stone Gym'],
  ['phantom_gym', 'Phantom Gym'],
  ['iron_gym', 'Iron Gym'],
  ['draco_gym', 'Draco Gym'],
  ['veil', 'Warden Veil'],
  ['aurelia', 'Warden Aurelia'],
  ['kirei', 'Warden Kirei'],
  ['zeon', 'Champion Zeon'],
];

/**
 * What each gym leader from the second on hands over with the badge: badge, the achievement's title, the move. Picked by how many of the
 * species met by then learn something new: most typed TMs only repeat what a species already learns by level 15.
 */
const LEADER_MOVES: readonly (readonly [BadgeId, string, string])[] = [
  ['ember', 'Second Badge', 'Body Slam'],
  ['current', 'Third Badge', 'Scald'],
  ['circuit', 'Fourth Badge', 'Energy Ball'],
  ['fault', 'Fifth Badge', 'Stone Edge'],
  ['wraith', 'Sixth Badge', 'Extrasensory'],
  ['anvil', 'Seventh Badge', 'Heat Wave'],
  ['ascend', 'Eighth Badge', 'Double Edge'],
];

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

export const ACHIEVEMENTS: readonly QuestDef[] = [
  // ---- the record (distinct species caught; absolute) ----
  ach('ach_dex_10', 'Ten in the Dex', 'Save 10 different Ewamon in your Dex.', 1, one('dex', 'Save 10 different Ewamon', { kind: 'dexCaught', count: 10 }), reward(500, { crest_orb: 3 })),
  ach('ach_dex_30', 'Thirty in the Dex', 'Save 30 different Ewamon in your Dex.', 1, one('dex', 'Save 30 different Ewamon', { kind: 'dexCaught', count: 30 }), reward(1500, { prism_orb: 3 })),
  ach('ach_dex_60', 'Sixty in the Dex', 'Save 60 different Ewamon in your Dex.', 2, one('dex', 'Save 60 different Ewamon', { kind: 'dexCaught', count: 60 }), reward(3000, { prism_orb: 5, superpotion: 3 })),
  ach('ach_dex_90', 'Ninety in the Dex', 'Save 90 different Ewamon in your Dex.', 2, one('dex', 'Save 90 different Ewamon', { kind: 'dexCaught', count: 90 }), reward(5000, { hyper_potion: 3, rarecandy: 1 })),
  // id kept from the 130-species roster (persisted unlocks); the target is the whole dex (194 with the post-legacy additions)
  ach('ach_dex_130', 'The Whole Dex', 'Save every single Ewamon in your Dex.', 3, one('dex', 'Save every Ewamon in your Dex', { kind: 'dexCaught', count: 194 }), reward(15000, { rarecandy: 3, max_revive: 2 })),
  // ---- catches (every catch counts) ----
  ach('ach_catch_1', 'First Catch', 'Catch your first wild Ewamon.', 1, one('catch', 'Catch 1 Ewamon', { kind: 'catchSpecies', count: 1 }), reward(200, { spark_orb: 5 })),
  ach('ach_catch_10', 'Ten Catches', 'Catch 10 Ewamon. Two of the same kind count as two.', 1, one('catch', 'Catch 10 Ewamon', { kind: 'catchSpecies', count: 10 }), reward(800, { crest_orb: 5 })),
  ach('ach_catch_50', 'Fifty Catches', 'Catch 50 Ewamon. Two of the same kind count as two.', 2, one('catch', 'Catch 50 Ewamon', { kind: 'catchSpecies', count: 50 }), reward(2500, { prism_orb: 5 })),
  ach('ach_catch_200', 'Two Hundred Catches', 'Catch 200 Ewamon. Two of the same kind count as two.', 3, one('catch', 'Catch 200 Ewamon', { kind: 'catchSpecies', count: 200 }), reward(8000, { aether_orb: 1 })),
  ach('ach_alpha_1', 'Bigger Than the Rest', 'Catch an alpha: a wild Ewamon that is bigger and stronger than the others.', 1, one('alpha', 'Catch an alpha', { kind: 'catchTier', tier: 'alpha', count: 1 }), reward(1500, { prism_orb: 3 })),
  ach('ach_shiny_1', 'A Rare Colour', 'Catch a shiny: an Ewamon with a different colour. Only 1 in 512 wild Ewamon is one.', 2, one('shiny', 'Catch a shiny', { kind: 'catchTier', tier: 'shiny', count: 1 }), reward(5000, { star_piece: 2 })),
  // ---- the first hour's milestones (data/firstDay.ts FIRSTS: the client celebrates and claims these as they happen) ----
  ach('ach_team_6', 'A Full Team', 'Have six Ewamon in your team.', 1, one('team', 'Have 6 Ewamon in your team', { kind: 'partySize', count: 6 }), reward(600, { superpotion: 2, crest_orb: 2 })),
  ach('ach_evolve_1', 'First Evolution', 'Evolve an Ewamon for the first time.', 1, one('evolve', 'Evolve 1 Ewamon', { kind: 'evolve', count: 1 }), reward(500, { crest_orb: 3 })),
  ach('ach_badge_1', 'First Badge', 'Win the Bloom Badge from Mira in Mirevale.', 1, one('bloom', 'Win the Bloom Badge', { kind: 'earnBadge', badge: 'bloom' }), reward(1000, { crest_orb: 5, revive: 1 })),
  // each later badge comes with a TM of its leader's own (.design/second-hour.md): never one the town they stand in sells
  ...LEADER_MOVES.map(([badge, name, move], i) =>
    ach(`ach_badge_${i + 2}`, name, `Win the ${cap(badge)} Badge.`, i < 2 ? 1 : 2, one(badge, `Win the ${cap(badge)} Badge`, { kind: 'earnBadge', badge }), reward(500, { [tmItemId(move)]: 1 }))),
  // ---- battles ----
  ach('ach_win_10', 'Ten Wins', 'Win 10 battles of any kind.', 1, one('wins', 'Win 10 battles', { kind: 'winBattles', format: 'any', count: 10 }), reward(500, { potion: 5 })),
  ach('ach_win_100', 'A Hundred Wins', 'Win 100 battles of any kind.', 2, one('wins', 'Win 100 battles', { kind: 'winBattles', format: 'any', count: 100 }), reward(4000, { hyper_potion: 5 })),
  ach('ach_win_500', 'Five Hundred Wins', 'Win 500 battles of any kind.', 3, one('wins', 'Win 500 battles', { kind: 'winBattles', format: 'any', count: 500 }), reward(12000, { max_potion: 5, full_restore: 2 })),
  ach('ach_trainer_50', 'Fifty Wins Against Trainers', 'Win 50 battles against trainers.', 2, one('trainers', 'Win 50 battles against trainers', { kind: 'winBattles', format: 'trainer', count: 50 }), reward(3000, { superpotion: 5 })),
  ach('ach_pvp_1', 'First Win Against a Player', 'Win a battle against another player.', 1, one('pvp', 'Win 1 battle against another player', { kind: 'winBattles', format: 'pvp', count: 1 }), reward(1000, { full_heal: 2 })),
  ach('ach_pvp_25', '25 Wins Against Players', 'Win 25 battles against other players.', 3, one('pvp', 'Win 25 battles against other players', { kind: 'winBattles', format: 'pvp', count: 25 }), reward(6000, { max_revive: 2 })),
  // ---- the league ----
  ach('ach_badges_8', 'All Eight Badges', 'Win the badges of all eight gyms.', 2,
    BADGE_ORDER.map((b) => ({ id: b, label: `${cap(b)} Badge`, objective: { kind: 'earnBadge', badge: b } as const })), reward(8000, { max_potion: 3 })),
  ach('ach_league_all', 'The Whole League', 'Beat all eight gym leaders, the three Wardens and the Champion.', 3,
    LEAGUE_IDS.map(([id, name]) => ({ id, label: `Beat ${name}`, objective: { kind: 'defeatTrainer', trainerId: id } as const })), reward(15000, { full_restore: 3, rarecandy: 2 })),
  ach('ach_champion', 'Champion', 'Beat Champion Zeon.', 3, one('zeon', 'Beat Champion Zeon', { kind: 'flag', flag: 'champion:zeon:beaten' }), reward(10000, { max_revive: 3 })),
  // ---- the legendaries ----
  ach('ach_statics_all', 'All the Legendaries', 'Find every legendary Ewamon, and beat or catch each of them.', 3,
    STATIC_FLAGS.map(([flag, name]) => ({ id: flag, label: `Beat or catch ${name}`, objective: { kind: 'flag', flag } as const })), reward(20000, { mythos_orb: 1 })),
  // the three mythicals that answer the bands (.design/majin-tenjin.md): Lumyth (Tenjin), Noxmyth (Majin), Kelvyre (both)
  ach('ach_mythic_bands', 'Three Mythical Ewamon', 'Get Lumyth, Noxmyth and Kelvyre. All three can transform with a Majin Band or a Tenjin Band.', 3,
    MYTHIC_BAND_FLAGS.map(([flag, name]) => ({ id: flag, label: `Get ${name}`, objective: { kind: 'flag', flag } as const })), reward(12000, { star_piece: 2 })),
  // ---- trades, raids ----
  ach('ach_trade_1', 'First Trade', 'Complete a trade with another player.', 1, one('trade', 'Complete 1 trade', { kind: 'completeTrades', count: 1 }), reward(500, { potion: 3 })),
  ach('ach_trade_10', 'Ten Trades', 'Complete 10 trades.', 2, one('trade', 'Complete 10 trades', { kind: 'completeTrades', count: 10 }), reward(3000, { nugget: 1 })),
  ach('ach_trade_50', 'Fifty Trades', 'Complete 50 trades.', 3, one('trade', 'Complete 50 trades', { kind: 'completeTrades', count: 50 }), reward(8000, { big_nugget: 1 })),
  ach('ach_raid_1', 'First Raid', 'Win a raid.', 1, one('raid', 'Win 1 raid', { kind: 'clearRaids', count: 1 }), reward(1000, { revive: 2 })),
  ach('ach_raid_10', 'Ten Raids', 'Win 10 raids.', 2, one('raid', 'Win 10 raids', { kind: 'clearRaids', count: 10 }), reward(5000, { max_revive: 2 })),
  ach('ach_raid_50', 'Fifty Raids', 'Win 50 raids.', 3, one('raid', 'Win 50 raids', { kind: 'clearRaids', count: 50 }), reward(12000, { full_restore: 3 })),
  // ---- login streaks (absolute: the live streak) ----
  ach('ach_streak_7', 'Seven Days', 'Play on seven different days. They don\'t have to be in a row.', 1, one('streak', 'Play on 7 days', { kind: 'loginStreak', days: 7 }), reward(1500, { superpotion: 3 })),
  ach('ach_streak_30', 'Thirty Days', 'Play on thirty different days. They don\'t have to be in a row.', 2, one('streak', 'Play on 30 days', { kind: 'loginStreak', days: 30 }), reward(6000, { rarecandy: 2 })),
  ach('ach_streak_100', 'A Hundred Days', 'Play on a hundred different days. They don\'t have to be in a row.', 3, one('streak', 'Play on 100 days', { kind: 'loginStreak', days: 100 }), reward(15000, { rarecandy: 3, star_piece: 2 })),
  // ---- the Dreamrift (.design/dreamrift.md): the server sets the flags in a run's end transaction ----
  ach('ach_lucid', 'To the Bottom of the Dreamrift', 'Clear the Dreamrift: beat the boss on the deepest floor.', 3, one('lucid', 'Clear the Dreamrift', { kind: 'flag', flag: 'dreamrift:lucid' }), reward(3000, { rarecandy: 1 })),
  ach('ach_deep_sleeper', 'Seven Dreams', 'Clear the Dreamrift on seven different days.', 3, one('deep', 'Clear the Dreamrift on 7 days', { kind: 'flag', flag: 'dreamrift:deep_sleeper' }), reward(10000, { rarecandy: 2, big_nugget: 1 })),
  // ---- the easter egg: the four who built the first Ewamon (data/devTeam.ts) ----
  ach('ach_original_party', 'Meet the Makers', 'The four people who made the very first Ewamon have an office in Mirevale. Find it and talk to all of them.', 1,
    DEV_TEAM.members.map((m) => ({ id: m.npc.id.split('.').pop()!, label: `Talk to ${m.npc.name}`, objective: { kind: 'talkTo', npcId: m.npc.id } as const })), reward(2022, { rarecandy: 1 })),
  // ---- Ewa Utopia's hunt (data/utopia.ts): every landmark, and the seven star stones ----
  ach('ach_utopia_cartographer', 'Utopia Cartographer', 'Find every landmark in Ewa Utopia. After that, the rarest Ewamon appear in the Starlit Grove.', 3,
    UTOPIA_LANDMARKS.map((l) => ({ id: l.id, label: `Find ${l.name}`, objective: { kind: 'flag', flag: utopiaFoundFlag(l.id) } as const })),
    reward(14000, { rarecandy: 2, prism_orb: 5 })),
  ach('ach_seven_stars', 'Seven Stars', 'Find the seven star stones that are hidden in Ewa Utopia, and make a wish.', 3,
    UTOPIA_STAR_STONES.map((st) => ({ id: `star_${st.n}`, label: `The ${['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh'][st.n - 1]} star stone`, objective: { kind: 'flag', flag: utopiaStarFlag(st.n) } as const })),
    reward(7777, { rarecandy: 3, aether_orb: 1 })),
];

export const ACHIEVEMENT_IDS: ReadonlySet<string> = new Set(ACHIEVEMENTS.map((a) => a.id));

/** `kind === 'achievement'` (absent kind = story). */
export function isAchievement(q: Pick<QuestDef, 'kind'>): boolean {
  return q.kind === 'achievement';
}
