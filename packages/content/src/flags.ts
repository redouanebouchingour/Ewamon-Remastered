/**
 * story-bible.md §11 — the flags registry, embedded as data. Every non-badge flag a beat needs/sets, a quest
 * grants, a static sets, a league row sets, or an NpcDef gates on must be listed here; validate.ts asserts
 * `flags ⊆ FLAG_REGISTRY ∪ badge sugar`. Naming rule (§11.4): snake_case, no zone prefix; colon-namespaced
 * flags are the server's.
 */
import type { BadgeId, ZoneId } from './types';
import { BADGE_ORDER, ZONE_ORDER } from './types';
import { TOWER_FLAG } from './data/tower';
import { LEAGUE, leagueRematchFlag } from './data/league';
import { UTOPIA_CARTOGRAPHER_FLAG, UTOPIA_LANDMARKS, UTOPIA_STAR_STONES, UTOPIA_WISH_FLAG, utopiaFoundFlag, utopiaStarFlag } from './data/utopia';
import { UTOPIA_CAMPS, utopiaCampFlag } from './data/utopiaTravel';
import { LINE_FLAG_IDS } from './data/nightLine';
import { HOMEWARD_FLAG_IDS } from './data/homeward';
import { RECOLOUR_FLAG_IDS } from './data/recolour';
import { RING_FLAG_IDS } from './data/ringForge';
import { ROUND_FLAG_IDS } from './data/windRound';
import { TALE_FLAG_IDS } from './data/tales';
import { SCENE_SEEN_FLAGS } from './sceneIds';
import { SIGHT_SEEN_FLAGS } from './sights';

export interface FlagEntry {
  readonly id: string;
  /** who sets it: a beat id, a quest id, a static species, a league id, or 'server' */
  readonly setBy: string;
}

export const FLAG_REGISTRY: readonly FlagEntry[] = [
  // beats (§5.2)
  { id: 'met_wynn', setBy: 'first_witness' },
  { id: 'met_sable', setBy: 'mire_rival' },
  { id: 'saw_thinning', setBy: 'grove_stone' },
  { id: 'bloom_spoken', setBy: 'bloom_after' },
  { id: 'saw_assessment', setBy: 'first_harvest' },
  { id: 'heard_grey_year', setBy: 'forge_gratitude' },
  { id: 'sable_livery', setBy: 'sable_livery' },
  { id: 'saw_old_harbour', setBy: 'drowned_harbour' },
  { id: 'act1_done', setBy: 'current_after' },
  { id: 'saw_grid_draw', setBy: 'grid_numbers' },
  { id: 'saw_forgetting', setBy: 'the_lineman' },
  { id: 'sable_refused', setBy: 'sable_refuses' },
  { id: 'saw_seam', setBy: 'the_seam' },
  { id: 'read_lease', setBy: 'fault_after' },
  { id: 'grove_harvested', setBy: 'grove_gone' },
  { id: 'observatory_open', setBy: 'wraith_after' },
  { id: 'saw_holding', setBy: 'the_holding' },
  { id: 'ledger_read', setBy: 'the_ledger' },
  { id: 'sable_turned', setBy: 'sables_turn' },
  { id: 'escorted_out', setBy: 'escorted_out' },
  { id: 'saw_requisition', setBy: 'the_requisition' },
  { id: 'siege_held', setBy: 'siege_of_forgewall' },
  { id: 'act2_done', setBy: 'sable_beside' },
  { id: 'saw_star_counts', setBy: 'star_counts' },
  { id: 'shrine_seen', setBy: 'shrine_of_first_night' },
  { id: 'act3_started', setBy: 'permanence_notice' },
  { id: 'grove_reremembered', setBy: 'restore_the_grove' },
  { id: 'spire_confronted', setBy: 'spire_withdrawal' },
  { id: 'holds_loosed', setBy: 'three_holds' },
  { id: 'saw_capital_thinning', setBy: 'capital_thinning' },
  { id: 'wardens_met', setBy: 'wardens_charge' },
  { id: 'name_held', setBy: 'name_restored' },
  { id: 'new_column', setBy: 'the_new_column' },
  { id: 'rift_seen', setBy: 'rift_edge' },
  // quests (roster-coverage §12.1 rewards.flag)
  { id: 'harbour_witness', setBy: 'q04_drowned_harbour' },
  { id: 'grove_restored', setBy: 'q10_restore_the_grove' },
  { id: 'mythical_night', setBy: 'q11_first_night' },
  { id: 'mythical_morning', setBy: 'q12_first_morning' },
  { id: 'mythical_divided', setBy: 'q15_divided_core' },
  { id: 'holds_held', setBy: 'q16_hands_word_name' },
  // server + league setsFlags
  { id: 'champion:zeon:beaten', setBy: 'zeon' },
  { id: 'elite:veil:beaten', setBy: 'veil' },
  { id: 'elite:aurelia:beaten', setBy: 'aurelia' },
  { id: 'elite:kirei:beaten', setBy: 'kirei' },
  // legendary statics (LegendaryStatic.flag, on win or catch)
  { id: 'leg_raikitsune', setBy: 'raikitsune' },
  { id: 'leg_bankaiser', setBy: 'bankaiser' },
  { id: 'leg_necrion', setBy: 'necrion' },
  { id: 'leg_sunjaw', setBy: 'sunjaw' },
  { id: 'leg_titanox', setBy: 'titanox' },
  { id: 'leg_vespera', setBy: 'vespera' },
  { id: 'leg_voltaura', setBy: 'voltaura' },
  { id: 'leg_zenryu', setBy: 'zenryu' },
  { id: 'leg_voidraxis', setBy: 'voidraxis' },
  { id: 'leg_hyoryu', setBy: 'hyoryu' },
  { id: 'leg_astaroth', setBy: 'astaroth' },
  // the relic shrines' guardians (data/shrines.ts): quest q14 counts the four wins
  { id: 'trainer:saltmourn.house4.guardian:beaten', setBy: 'server' },
  { id: 'trainer:marrowdig.house4.guardian:beaten', setBy: 'server' },
  { id: 'trainer:cinderhold.house3.guardian:beaten', setBy: 'server' },
  { id: 'trainer:skyrend.house4.guardian:beaten', setBy: 'server' },
  // a won rematch (data/league.ts): quest q17 counts all twelve, q11 one
  ...LEAGUE.map((l) => ({ id: leagueRematchFlag(l.id), setBy: 'server' })),
  // the Dreamrift (.design/dreamrift.md): a run's end transaction sets them (achievements ach_lucid, ach_deep_sleeper)
  { id: 'dreamrift:lucid', setBy: 'server' },
  { id: 'dreamrift:deep_sleeper', setBy: 'server' },
  // Ewa Utopia (data/utopia.ts): the room sets a landmark's and a star stone's as the trainer reaches them, and the
  // last two when the last landmark / star is found (the achievements Utopia Cartographer and Seven Stars pay out)
  ...UTOPIA_LANDMARKS.map((l) => ({ id: utopiaFoundFlag(l.id), setBy: 'server' })),
  ...UTOPIA_STAR_STONES.map((st) => ({ id: utopiaStarFlag(st.n), setBy: 'server' })),
  { id: UTOPIA_CARTOGRAPHER_FLAG, setBy: 'server' },
  { id: UTOPIA_WISH_FLAG, setBy: 'server' },
  // Ewa Utopia's camps (data/utopiaTravel.ts): the room sets one as the trainer first walks up to its fire (fast travel)
  ...UTOPIA_CAMPS.map((c) => ({ id: utopiaCampFlag(c.id), setBy: 'server' })),
  // the battle tower (data/tower.ts): a fight's end transaction sets it as the keeper of the fifth floor is beaten for the first time (a title)
  { id: TOWER_FLAG, setBy: 'server' },
  // the bells of Skyrend (data/windRound.ts): the room sets them as somebody is heard or a flight ends (quest q18 counts five)
  ...ROUND_FLAG_IDS.map((id) => ({ id, setBy: 'server' })),
  // the side stories (data/tales.ts): the room sets a step as the player takes it (their quests count them)
  ...TALE_FLAG_IDS.map((id) => ({ id, setBy: 'server' })),
  // the ring anvil of Cinderhold (data/ringForge.ts): the same, as somebody is heard or a ring is finished (quest q19 counts four)
  ...RING_FLAG_IDS.map((id) => ({ id, setBy: 'server' })),
  // the night line of Stormrook (data/nightLine.ts): the same (quest q20 counts four)
  ...LINE_FLAG_IDS.map((id) => ({ id, setBy: 'server' })),
  // the walk home in Vesperveil (data/homeward.ts): the same (quest q21 counts three)
  ...HOMEWARD_FLAG_IDS.map((id) => ({ id, setBy: 'server' })),
  // bringing the colour back (data/recolour.ts): the room, as a name is called or somebody is heard (quests q22 to q27 count them)
  ...RECOLOUR_FLAG_IDS.map((id) => ({ id, setBy: 'server' })),
];

export const FLAG_IDS: ReadonlySet<string> = new Set(FLAG_REGISTRY.map((f) => f.id));

/** `badge:<BadgeId>` sugar (§3.5); the server materialises badges as flags with this spelling. */
export function badgeFlag(badge: BadgeId): string {
  return `badge:${badge}`;
}

export const BADGE_FLAGS: ReadonlySet<string> = new Set(BADGE_ORDER.map(badgeFlag));

/**
 * Phase C3: `visited:<ZoneId>` — the server writes it the first time a player joins a zone (fresh join or handover
 * arrival). The world map reads it; fast travel only goes to visited towns. Server-set, like every colon flag.
 */
export const VISITED_PREFIX = 'visited:';
export function visitedFlag(zoneId: ZoneId): string {
  return `${VISITED_PREFIX}${zoneId}`;
}
export const VISITED_FLAGS: ReadonlySet<string> = new Set(ZONE_ORDER.map(visitedFlag));

/** True for a registered flag, a badge sugar flag, a `visited:<zone>` flag, a `seen:scene:<id>` (sceneIds.ts) or a `seen:sight:<id>` flag (sights.ts). */
export function isKnownFlag(flag: string): boolean {
  return FLAG_IDS.has(flag) || BADGE_FLAGS.has(flag) || VISITED_FLAGS.has(flag) || SCENE_SEEN_FLAGS.has(flag) || SIGHT_SEEN_FLAGS.has(flag);
}
