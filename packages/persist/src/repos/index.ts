import type { Db } from '../db';
import { auditRepo } from './audit';
import { bannerRepo } from './banners';
import type { BannerRepo } from './banners';
import type { AuditRepo } from './audit';
import { authRepo } from './auth';
import type { AuthRepo } from './auth';
import { battlePassRepo } from './battlePass';
import type { BattlePassRepo } from './battlePass';
import { creatureRepo } from './creatures';
import { dailyRepo } from './daily';
import { runRepo } from './runs';
import type { RunRepo } from './runs';
import { seasonRepo } from './seasons';
import type { SeasonRepo } from './seasons';
import { worldHonorRepo } from './worldHonor';
import type { WorldHonorRepo } from './worldHonor';
import { factionRepo } from './factions';
import type { FactionRepo } from './factions';
import { legendRepo } from './legends';
import type { LegendRepo } from './legends';
import { ghostRepo } from './ghosts';
import type { GhostRepo } from './ghosts';
import { healerGiftRepo } from './healerGifts';
import type { HealerGiftRepo } from './healerGifts';
import { moderationRepo } from './moderation';
import type { ModerationRepo } from './moderation';
import { accountRepo } from './account';
import type { AccountRepo } from './account';
import { feedbackRepo } from './feedback';
import type { FeedbackRepo } from './feedback';
import { arrivalRepo } from './arrivals';
import type { ArrivalRepo } from './arrivals';
import { traceRepo } from './traces';
import type { TraceRepo } from './traces';
import { companionRepo } from './companions';
import type { CompanionRepo } from './companions';
import { nightLineRepo } from './nightLines';
import type { NightLineRepo } from './nightLines';
import { homeWalkRepo } from './homeWalks';
import type { HomeWalkRepo } from './homeWalks';
import { ringRepo } from './rings';
import type { RingRepo } from './rings';
import { greetingRepo } from './greetings';
import type { GreetingRepo } from './greetings';
import { guildWorkRepo } from './guildWork';
import type { GuildWorkRepo } from './guildWork';
import { roundRepo } from './rounds';
import type { RoundRepo } from './rounds';
import { championRepo } from './champion';
import type { ChampionRepo } from './champion';
import { breedingRepo } from './breeding';
import type { BreedingRepo } from './breeding';
import { nemesisRepo } from './nemeses';
import type { NemesisRepo } from './nemeses';
import { ecosystemRepo } from './ecosystem';
import type { EcosystemRepo } from './ecosystem';
import { bountyRepo } from './bounties';
import type { BountyRepo } from './bounties';
import { npcMemoryRepo } from './npcMemory';
import type { NpcMemoryRepo } from './npcMemory';
import { npcQuestRepo } from './npcQuests';
import type { NpcQuestRepo } from './npcQuests';
import { campRepo } from './camps';
import { rivalRepo } from './rivals';
import type { RivalRepo } from './rivals';
import { worldNewsRepo } from './worldNews';
import type { WorldNewsRepo } from './worldNews';
import { journalRepo } from './journal';
import { dreamriftRepo } from './dreamrift';
import type { DreamriftRepo } from './dreamrift';
import { giantDenRepo } from './giantDen';
import type { GiantDenRepo } from './giantDen';
import type { JournalRepo } from './journal';
import type { CampRepo } from './camps';
import type { DailyRepo } from './daily';
import type { CreatureRepo } from './creatures';
import { historyRepo } from './history';
import type { HistoryRepo } from './history';
import { inventoryRepo } from './inventory';
import type { InventoryRepo } from './inventory';
import { marketRepo } from './market';
import type { MarketRepo } from './market';
import { playerRepo } from './players';
import type { PlayerRepo } from './players';
import { progressRepo } from './progress';
import type { ProgressRepo } from './progress';
import { socialRepo } from './social';
import type { SocialRepo } from './social';
import { streakRepo } from './streaks';
import type { StreakRepo } from './streaks';

export interface Repos {
  readonly players: PlayerRepo;
  readonly creatures: CreatureRepo;
  readonly inventory: InventoryRepo;
  readonly progress: ProgressRepo;
  readonly market: MarketRepo;
  readonly social: SocialRepo;
  readonly history: HistoryRepo;
  readonly battlePass: BattlePassRepo;
  readonly auth: AuthRepo;
  readonly audit: AuditRepo;
  /** Phase D14: battle tower streaks (migration 0004) */
  readonly streaks: StreakRepo;
  /** the daily challenge (migration 0008) */
  readonly daily: DailyRepo;
  /** verified speedruns: the play clock and the splits (migration 0009) */
  readonly runs: RunRepo;
  /** ranked seasons: closing a season, its final standings, the standings so far (migration 0011) */
  readonly seasons: SeasonRepo;
  /** honor shapes the world: each zone's season tally of light and shadow (migration 0012) */
  readonly worldHonor: WorldHonorRepo;
  /** Majin vs Tenjin seasons: a trainer's side, its points, the totals (migration 0013) */
  readonly factions: FactionRepo;
  /** one roaming legendary per season: the first catcher of each season's roamer (migration 0014) */
  readonly legends: LegendRepo;
  /** ghost trainers: the party a trainer left with, and its fights (migration 0015) */
  readonly ghosts: GhostRepo;
  /** reports, mutes, a banned player's name (chat/speech.ts, rest/routes/admin.ts) */
  readonly moderation: ModerationRepo;
  /** an account deleted for good, with what others keep left whole (migration 0048) */
  readonly account: AccountRepo;
  /** what players write to us, and the faults of the game in their browsers (migration 0048) */
  readonly feedback: FeedbackRepo;
  /** where new players come from, as totals, and how far they get (migration 0050) */
  readonly arrivals: ArrivalRepo;
  /** the box for the Healers on every shop counter (content healersBox.ts) */
  readonly healerGifts: HealerGiftRepo;
  /** traces of other trainers: guests at a fire, flowers (migration 0035) */
  readonly traces: TraceRepo;
  /** the player's own creatures as companions: what they did together, and the pages of their book (migration 0036) */
  readonly companions: CompanionRepo;
  /** the night line of Stormrook: the shortest whole line per trainer (migration 0042) */
  readonly nightLines: NightLineRepo;
  readonly homeWalks: HomeWalkRepo;
  /** rings made at the anvil of Cinderhold, and the one a trainer wears (migration 0040) */
  readonly rings: RingRepo;
  /** flying rounds against the clock: the best time per player and round (migration 0037) */
  readonly rounds: RoundRepo;
  /** a guild's week: what each member added, and who was paid for which stage (migration 0041) */
  readonly guildWork: GuildWorkRepo;
  /** people who waved at each other (migration 0041) */
  readonly greetings: GreetingRepo;
  /** after the title: the tower by the week, a trainer's own trail of the roamer, the Daycare's stays (migration 0038) */
  readonly champion: ChampionRepo;
  /** breeding: the Daycare's egg timer and the eggs a trainer carries or keeps (migration 0016) */
  readonly breeding: BreedingRepo;
  /** nemeses: the wild creatures that beat or escaped a trainer and rose against them (migration 0017) */
  readonly nemeses: NemesisRepo;
  /** a living ecosystem: each zone's weekly catches and knockouts per species (migration 0018) */
  readonly ecosystem: EcosystemRepo;
  /** the bounty board: posters on ghosts and nemeses, escrow and claims (migration 0019) */
  readonly bounties: BountyRepo;
  /** NPC memory: what each NPC remembers of a player, its standing, the deeds a town gossips about (migration 0021) */
  readonly npcMemory: NpcMemoryRepo;
  /** NPC side quests: the favours NPCs asked of a player, open and closed (migration 0022) */
  readonly npcQuests: NpcQuestRepo;
  /** camp bases: the claimed travellers' camps and the raids on them (migration 0020) */
  readonly camps: CampRepo;
  /** a recurring rival: its identity, the record and the last meeting (migration 0023) */
  readonly rivals: RivalRepo;
  /** the rumour board (LLM feature 8): read-only news across players, public names only */
  readonly worldNews: WorldNewsRepo;
  /** the adventure journal (migration 0024): a diary entry per player per UTC day, and the reads behind a day */
  readonly journal: JournalRepo;
  /** trainer banners (migration 0027): the card other trainers see, and the counts behind its unlocks */
  readonly banners: BannerRepo;
  /** the Dreamrift (migration 0030): finished runs, their crews, the day's board, the rewards paid per depth */
  readonly dreamrift: DreamriftRepo;
  readonly giantDen: GiantDenRepo;
}

/**
 * §5.2 createRepos. Repositories are stateless: every function takes the transaction handle
 * explicitly and `now` as a parameter, so the same object serves every Db. `db` is accepted for
 * the spec's shape (and returned) so a caller can carry one handle around.
 */
export function createRepos(db: Db): Repos & { readonly db: Db } {
  return {
    db,
    players: playerRepo,
    creatures: creatureRepo,
    inventory: inventoryRepo,
    progress: progressRepo,
    market: marketRepo,
    social: socialRepo,
    history: historyRepo,
    battlePass: battlePassRepo,
    auth: authRepo,
    audit: auditRepo,
    streaks: streakRepo,
    daily: dailyRepo,
    runs: runRepo,
    seasons: seasonRepo,
    worldHonor: worldHonorRepo,
    factions: factionRepo,
    legends: legendRepo,
    ghosts: ghostRepo,
    moderation: moderationRepo,
    account: accountRepo,
    feedback: feedbackRepo,
    arrivals: arrivalRepo,
    healerGifts: healerGiftRepo,
    traces: traceRepo,
    companions: companionRepo,
    nightLines: nightLineRepo,
    homeWalks: homeWalkRepo,
    rings: ringRepo,
    rounds: roundRepo,
    guildWork: guildWorkRepo,
    greetings: greetingRepo,
    champion: championRepo,
    breeding: breedingRepo,
    nemeses: nemesisRepo,
    ecosystem: ecosystemRepo,
    bounties: bountyRepo,
    npcMemory: npcMemoryRepo,
    npcQuests: npcQuestRepo,
    camps: campRepo,
    rivals: rivalRepo,
    worldNews: worldNewsRepo,
    journal: journalRepo,
    banners: bannerRepo,
    dreamrift: dreamriftRepo,
    giantDen: giantDenRepo,
  };
}

export { SEED_PLAYER_COLUMNS, SEED_TABLES, seedRepo } from './seed';
export type { SeedRepo, SeedRows, SeedTable } from './seed';
export { auditRepo, authRepo, battlePassRepo, creatureRepo, historyRepo, inventoryRepo, marketRepo, playerRepo, progressRepo, socialRepo, streakRepo };
export type { AuditRepo, AuthRepo, BattlePassRepo, CreatureRepo, HistoryRepo, InventoryRepo, MarketRepo, PlayerRepo, ProgressRepo, SocialRepo, StreakRepo };
export type { StreakBoardRow, StreakState, TowerRunState } from './streaks';
export type { AuditEntry } from './audit';
export { hashRefreshToken } from './auth';
export type { EmailTokenRefusal } from './auth';
export { BATTLE_PASS_MAX_LEVEL, BATTLE_PASS_MYTHICAL_LEVEL } from './battlePass';
export type { CreatureRecord } from './creatureMap';
export { creatureToColumns, rowToCreature, rowToRecord } from './creatureMap';
export type { SlotTarget, TransferReason } from './creatures';
export type { NewBattleHistory, NewTradeHistory, TradeSide } from './history';
export { INVENTORY_MAX_QTY } from './inventory';
export { marketFee } from './market';
export type { ClosedListing, NewListing } from './market';
export { PUBLIC_PROFILE_KEYS } from './players';
export type { NewPlayer, PublicExtras } from './players';
export type { DexEntryState, DexSummary, QuestObjectiveState } from './progress';
export { DEX_COUNTER_MAX } from './progress';
export type { FriendLists } from './social';
export type { SeasonStanding, SeasonWindow } from './seasons';
export type { ZoneHonor } from './worldHonor';
export type { FactionSide, FactionTotals } from './factions';
export type { SeasonLegend } from './legends';
export type { RoamerTrail, TowerWeek } from './champion';
export type { Ghost, GhostDeed, GhostFight } from './ghosts';
export { NOBODY } from './moderation';
export type { Report } from './moderation';
export type { Erased } from './account';
export { ERROR_KINDS_MAX } from './feedback';
export type { ClientError, Feedback, NewClientError } from './feedback';
export type { ReportContext } from '../schema/index';
export type { Flower } from './traces';
export type { CompanionFoe, CompanionGain, CompanionMemory, CompanionMemoryDetail } from './companions';
export type { Egg, EggPlace, NewEgg } from './breeding';
export type { Nemesis, NemesisStatus, NewNemesis } from './nemeses';
export type { EcoTake } from './ecosystem';
export type { Bounty, BountyKind, BountyStatus, NewGhostBounty } from './bounties';
export { NPC_MEMORY_LIMITS, rollSummary } from './npcMemory';
export type { NpcMemory, NpcMemoryChange } from './npcMemory';
export type { NewNpcQuest, NpcQuest, NpcQuestStatus } from './npcQuests';
export type { Camp, CampRaid, NewCamp } from './camps';
export type { Rival, RivalIdentityRow, RivalMeeting, RivalResult } from './rivals';
export type { NewsBadge, NewsCampTakeover, NewsNemesis, NewsSale, NewsSplit } from './worldNews';
export { JOURNAL_READ_MAX } from './journal';
export type { JournalAudit, JournalBattle, JournalCreatureEvent, JournalEntry, JournalMemory } from './journal';
export type { BannerCounts, SavedBanner } from './banners';
export type { DreamriftBest, DreamriftBoardEntry, NewDreamriftRun } from './dreamrift';
export type { DenBest, NewDenRun } from './giantDen';
