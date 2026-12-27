/**
 * UiState (SPEC §20.3.1): UI-owned data only. `room.state` is never assigned here (§20.0 rule 2).
 * `battle` is written by part 2's BattleController (applyServer) — the setter below is its seam.
 */
import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import type { Action, BattleFormat, BattleOutcome, BattleState, CreatureInstance, TypeName } from '@ewa/core';
import type { RematchMark, RewardsSummary, ServerMessageOf, TradeOffer, WorldFull } from '@ewa/protocol';
import type { EncounterFx } from '../battle/encounter';
import type { CalloutKind } from '../battle/timeline';

/** `battleEnd` for the result card: display only (the rewards reached the session through the delta writers). */
/** The world renderer's graphics API (render `RenderCaps.backend`) and adapter description. */
export interface RenderApi {
  readonly backend: 'webgpu' | 'webgl2';
  readonly adapter: string | null;
}

export interface BattleResult {
  readonly outcome: BattleOutcome;
  readonly rewards: RewardsSummary;
  /** evolve / learn-move prompts queued after the card */
  readonly prompts: number;
  /** Phase C1: a raid's summary card (RaidSummaryCard) instead of the BattleResultCard */
  readonly raid?: RaidSummary;
  /** a plain wild battle: no card, one line that leaves by itself (state/winLine.ts) */
  readonly plain?: boolean;
}

/** Phase C1 — what the raid summary card shows (written by BattleController; display only). */
export interface RaidSummary {
  readonly bossSpecies: string;
  readonly bossLevel: number;
  /** the boss went down (the catch window opened) */
  readonly cleared: boolean;
  /** the catch attempt's result; null = no attempt (not eligible, skipped or the window closed) */
  readonly caught: boolean | null;
  /** the player's whole party fainted before the boss did (they stay on the board) */
  readonly fainted: boolean;
  /** the player left the fight (`raidLeave`) */
  readonly left: boolean;
  readonly damage: number;
  /** 1-based place on the damage board; null when the board did not list the player */
  readonly rank: number | null;
  readonly board: readonly { readonly playerId: string; readonly name: string; readonly damage: number; readonly self: boolean }[];
}

/** Phase C1 — the raid half of `ui.battle` (format 'raid'; BattleController is its writer). */
export interface RaidBattleUi {
  readonly raidId: string;
  /** the round the next `raidAction` is for */
  readonly round: number;
  /** the boss is down: only orbs (one `raidCatch`) or Done */
  readonly catchWindow: boolean;
}

/** An explicit post-battle REST prompt (§20.5.6): each is its own modal, in order; never automatic. */
export type QueuedPrompt =
  /** Phase D3: `item` = the stone the confirmed evolve spends; `trade` = a trade evolution (the trade marked it) */
  | { readonly kind: 'evolve'; readonly creatureId: string; readonly into: string; readonly item?: string; readonly trade?: boolean }
  /** `bench`: it learned from the bench (core `TeamExp`): never a dialog, see PostBattlePrompts */
  | { readonly kind: 'learnMove'; readonly creatureId: string; readonly move: string; readonly bench?: true };

/** The menu a battle opens on at every choice: the moves (the command rail beside it still holds Party / Bag / Orbs / Run). */
export const OPEN_MENU: BattleUi['menu'] = 'moves';

/** "Not now" to an evolution: battles stop asking until the creature's next level (this session). Party still offers it. */
const putOff = new Set<string>();
const putOffKey = (c: { readonly id: string; readonly level: number }, into: string): string => `${c.id}:${into}:${c.level}`;
export function putOffEvolution(c: { readonly id: string; readonly level: number }, into: string): void {
  putOff.add(putOffKey(c, into));
}
export function evolutionPutOff(c: { readonly id: string; readonly level: number }, into: string): boolean {
  return putOff.has(putOffKey(c, into));
}

export interface BattleUi {
  readonly battleId: string;
  readonly format: BattleFormat;
  readonly seat: 0 | 1;
  /** last server state (from battleStart/battleResync + applied events' hpAfter) */
  readonly authoritative: BattleState;
  readonly phase: 'selecting' | 'submitted' | 'playing' | 'replacement' | 'ended';
  readonly menu: 'root' | 'moves' | 'party' | 'bag' | 'orbs';
  readonly turnLabel: string;
  /** last 40 lines */
  readonly log: readonly { readonly id: number; readonly text: string; readonly tone: 'neutral' | 'good' | 'bad' }[];
  readonly desyncs: number;
  /** set when the final timeline has played (BattleResultCard) */
  readonly result: BattleResult | null;
  /** the preview's timeline duration while 'submitted' (sizes the waiting indicator); 0 = unknown */
  readonly expectedMs: number;
  /**
   * The turn timer: `performance.now()` at which the server auto-acts for a seat that has not chosen (the message's
   * `deadlineMs` added to its arrival time); null / absent when the server sent none (raids, the battle's end).
   */
  readonly deadlineAt?: number | null;
  /** Phase C1: set for format 'raid' */
  readonly raid?: RaidBattleUi;
  /**
   * Phase D6: doubles selection (doubles battles only, while 'selecting' / 'replacement'): the field position choosing
   * now and the actions already picked this turn, per position. BattleController owns it; nothing is sent until every
   * required position has picked (the menu's Back re-opens the earlier position).
   */
  readonly pick?: DoublesPick;
  /** a leader beaten for the first time hands the badge over in the hall, right after the result card: the card says nothing of it */
  readonly handover?: boolean;
  /** the staged moment on screen now (a leader's fight, battle/boss.ts; a catch): the deck and the gauge step aside; 'won' once the finish has played */
  readonly beat?: 'turn' | 'finish' | 'won' | 'catch' | null;
  /** a league rematch, as the server marked it: how often they were beaten again before, and which of their slots are new; absent in every other battle */
  readonly rematch?: RematchMark;
}

/**
 * The evolution sequence on screen (SPEC §20.5.6, amended 2026-10-05): set by `app/evolution.ts` once the server has
 * confirmed the evolution; `revealed` from the light burst (the DOM banner shows), `leaving` while the camera pulls
 * back; null when it ended. World input, the shell hotkeys and the queued prompts wait while it is set.
 */
export interface EvolutionUi {
  readonly id: number;
  readonly creatureId: string;
  /** the creature's display name before the evolution (its nickname, or the old species' name) */
  readonly name: string;
  /** the new species' display name */
  readonly species: string;
  readonly phase: 'playing' | 'revealed' | 'leaving';
}


/** Phase D6 — see `BattleUi.pick`. */
export interface DoublesPick {
  readonly pos: 0 | 1;
  readonly picks: readonly [Action | null, Action | null];
}

/**
 * Phase B7: the VS intro card over the battle push-in (trainer / league battles, not under reduced motion). Written by
 * BattleController at `battleStart`; the card clears it when its time is up (or the battle ends).
 */
export interface BattleIntro {
  readonly battleId: string;
  readonly name: string;
  /** league trainers only */
  readonly title: string | null;
  readonly type: TypeName | null;
  /** the foe's render look id (no DOM thumbnail exists yet; the card shows the type emblem) */
  readonly look: string | null;
  readonly league: boolean;
  /** the player's own trainer, across from them */
  readonly own: { readonly name: string; readonly type: TypeName };
  /** ms since the face-off began on the battle timeline's clock (absent: the wall clock) */
  readonly clock?: () => number;
}

/** §20.5.8 the hit callout on screen (BattleCallout clears it when its time is up; a new hit replaces it). */
export interface BattleCallout {
  readonly id: number;
  /** the hit landed on the viewer's opponent (the callout stands on the far side) */
  readonly foe: boolean;
  readonly kinds: readonly CalloutKind[];
  /** the move's type: the slab's colour */
  readonly type: TypeName;
  /** effective reduced motion: no slide */
  readonly reduced: boolean;
}

/** Phase B7: a league trainer's mid-battle line (`LeagueTrainer.mid`), a transient banner (BattleBanner, 3 s). */
export interface BattleBanner {
  readonly id: number;
  readonly speaker: string;
  readonly text: string;
}

export type ModalKind = 'none' | 'evolve' | 'learnMove' | 'trade' | 'challenge' | 'raidLobby' | 'nickname' | 'release' | 'listing' | 'tower' | 'player';

/** Talking to other players: the player card's payload (`ui.modal === 'player'`, opened by E beside another trainer). */
export interface PlayerCardPayload {
  /** the player's uuid (`room.state.players` key) */
  readonly id: string;
  readonly name: string;
}

export function isPlayerCardPayload(p: unknown): p is PlayerCardPayload {
  return typeof p === 'object' && p !== null && typeof (p as { id?: unknown }).id === 'string' && typeof (p as { name?: unknown }).name === 'string';
}

/** Phase D14 — the battle tower run as the server last described it (`towerState`); null = no run to show. */
export type TowerUi = Omit<ServerMessageOf<'towerState'>, 'type'>;
export type Connection = 'connected' | 'reconnecting' | 'offline';

export interface TradeUi {
  readonly tradeId: string;
  readonly phase: 'requested' | 'open' | 'confirming' | 'complete' | 'cancelled';
  readonly offers: readonly [TradeOffer, TradeOffer];
  readonly offerHash: string;
  /** every offered creature of both sides, as the server read it */
  readonly creatures?: readonly CreatureInstance[];
  /** one of the two wears no badge yet: a swap, without money and without items */
  readonly barter?: boolean;
}

export interface DialogueUi {
  readonly speaker: string;
  readonly lines: readonly string[];
  readonly index: number;
  readonly targetId: string;
  /**
   * Runs when the player pages past the last line (not on Escape): a story beat with a battle, or a gym leader's
   * `pre` lines, send their `interact` only then, so the lines are read before the battle covers the world.
   */
  readonly onFinish?: () => void;
  /** A word of the game's own under the last page, not the speaker's (what a rematch pays). */
  readonly note?: string;
  /** What the last page's button says instead of Close; `Not now` stands beside it, and `onFinish` is what it does. */
  readonly finish?: string;
  /** A trainer who saw the player: Escape cannot walk away; it skips to the end and runs `onFinish` (the fight). */
  readonly obligatory?: boolean;
  /** Not a person (a sign, a plaque): no NPC talk (`state/npcTalk.ts`). */
  readonly noTalk?: boolean;
  /** Shop haggling: the shop screen's Haggle opened the keeper's talk (`state/haggle.ts`); it starts typed, beside the panel. */
  readonly haggle?: boolean;
  /** who the speaker is for NPC talk (content `InteriorNpc.persona`: Team Ewamon HQ's four), instead of a villager */
  readonly persona?: string;
}

/**
 * Why the world connection ended, for the overlay copy (§20.3.4 "Playing in another tab"): `replaced` is protocol
 * `CLOSE_CODES.replaced` (4101), `restarted` is Colyseus' own SERVER_SHUTDOWN (4001), `kicked` is 4003. `line`: the world is
 * full and the server said where we stand (`UiState.line`).
 */
export type LeaveReason = 'replaced' | 'restarted' | 'kicked' | 'failed' | 'line' | null;

export interface UiState {
  readonly battle: BattleUi | null;
  readonly dialogue: DialogueUi | null;
  readonly chatOpen: boolean;
  readonly modal: ModalKind;
  /** narrowed by the modal component through a zod schema */
  readonly modalPayload: unknown;
  readonly trade: TradeUi | null;
  readonly challenge: { readonly fromId: string; readonly fromName: string; readonly expiresAt: number } | null;
  /** F1 toggles; screenshots */
  readonly hudVisible: boolean;
  /** the HUD key asked for everything at once (state/quietHud.ts) */
  readonly hudAll: boolean;
  readonly connection: Connection;
  /** reconnect attempt shown by ConnectionOverlay (0 when connected) */
  readonly reconnectAttempt: number;
  /** performance.now() when `connection` last left 'connected' (the overlay waits 2 000 ms) */
  readonly disconnectedAt: number;
  readonly leaveReason: LeaveReason;
  /** the server's last word about our place in front of the world; null once in, and whenever nobody waits */
  readonly line: Omit<WorldFull, 'code'> | null;
  /** dev HUD only, written at 1 Hz */
  readonly fps: number;
  /** the world renderer's graphics API and adapter, for Settings › Graphics (null until it booted) */
  readonly renderApi: RenderApi | null;
  /** post-battle evolve / learn-move prompts still to show (the head is the open modal) */
  readonly prompts: readonly QueuedPrompt[];
  /** the evolution sequence playing (null = none) */
  readonly evolution: EvolutionUi | null;
  /** an egg hatches on its 3D stage (world/HatchReveal.tsx): world input, hotkeys, prompts and the open panel wait as for an evolution */
  readonly hatching: boolean;
  readonly battleIntro: BattleIntro | null;
  /** the encounter transition over the push-in (§20.5.7): written at a fresh `battleStart`, cleared by the wipe */
  readonly encounterFx: EncounterFx | null;
  /** §20.5.8 the hit callout on screen */
  readonly battleCallout: BattleCallout | null;
  /** the banner on screen; the next ones wait in `battleBannerQueue` */
  readonly battleBanner: BattleBanner | null;
  readonly battleBannerQueue: readonly BattleBanner[];
  /** Phase D14: the battle tower run (written by the message router from `towerState`; cleared when its summary closes) */
  readonly tower: TowerUi | null;

  setBattle(b: BattleUi | null): void;
  setDialogue(d: DialogueUi | null): void;
  setChatOpen(open: boolean): void;
  openModal(kind: Exclude<ModalKind, 'none'>, payload?: unknown): void;
  closeModal(): void;
  setTrade(t: TradeUi | null): void;
  setChallenge(c: UiState['challenge']): void;
  /** the HUD key goes round: only what changes, everything, nothing; `always` (everything is the setting): everything, nothing */
  toggleHud(always?: boolean): void;
  setConnection(c: Connection, attempt?: number, reason?: LeaveReason): void;
  /** a place in the line: 'offline' for the reason `line` */
  setLine(line: Omit<WorldFull, 'code'>): void;
  setFps(fps: number): void;
  setRenderApi(api: RenderApi | null): void;
  enqueuePrompt(p: QueuedPrompt): void;
  /** drops the head prompt (answered or skipped) */
  shiftPrompt(): void;
  setEvolution(e: EvolutionUi | null): void;
  setHatching(on: boolean): void;
  setBattleIntro(i: BattleIntro | null): void;
  setEncounterFx(e: EncounterFx | null): void;
  setBattleCallout(c: BattleCallout | null): void;
  /** shows `b` now, or after the banner on screen */
  pushBattleBanner(b: BattleBanner): void;
  /** the banner `id` is done (its 3 s are up): the next queued one, if any, takes its place */
  dismissBattleBanner(id: number): void;
  /** drops the banner and the queue (the battle ended) */
  clearBattleBanners(): void;
  setTower(t: TowerUi | null): void;
  reset(): void;
}

const INITIAL = {
  battle: null,
  dialogue: null,
  chatOpen: false,
  modal: 'none',
  modalPayload: null,
  trade: null,
  challenge: null,
  hudVisible: true,
  hudAll: false,
  connection: 'connected',
  reconnectAttempt: 0,
  disconnectedAt: 0,
  leaveReason: null,
  line: null,
  fps: 0,
  renderApi: null,
  prompts: [] as readonly QueuedPrompt[],
  evolution: null,
  hatching: false,
  battleIntro: null,
  encounterFx: null,
  battleCallout: null,
  battleBanner: null,
  battleBannerQueue: [] as readonly BattleBanner[],
  tower: null,
} as const satisfies Partial<UiState>;

const now = (): number => (typeof performance !== 'undefined' ? performance.now() : Date.now());

export const useUiStore = create<UiState>()(
  subscribeWithSelector((set, get) => ({
    ...INITIAL,
    setBattle: (battle) => set({ battle }),
    setDialogue: (dialogue) => set({ dialogue }),
    setChatOpen: (chatOpen) => set({ chatOpen }),
    openModal: (modal, modalPayload = null) => set({ modal, modalPayload }),
    closeModal: () => set({ modal: 'none', modalPayload: null }),
    setTrade: (trade) => set({ trade }),
    setChallenge: (challenge) => set({ challenge }),
    toggleHud: (always = false) => {
      const { hudVisible, hudAll } = get();
      set(!hudVisible ? { hudVisible: true, hudAll: false } : always || hudAll ? { hudVisible: false, hudAll: false } : { hudAll: true });
    },
    setConnection: (connection, attempt = 0, reason = null) => {
      const prev = get();
      if (prev.connection === connection && prev.reconnectAttempt === attempt && prev.leaveReason === reason) return;
      set({
        connection,
        reconnectAttempt: attempt,
        leaveReason: reason,
        disconnectedAt: connection === 'connected' ? 0 : prev.connection === 'connected' ? now() : prev.disconnectedAt,
        ...(reason === 'line' ? {} : { line: null }),
      });
    },
    setLine: (line) => {
      get().setConnection('offline', 0, 'line');
      set({ line });
    },
    setFps: (fps) => set({ fps }),
    setRenderApi: (renderApi) => set({ renderApi }),
    enqueuePrompt: (p) => set({ prompts: [...get().prompts, p] }),
    shiftPrompt: () => set({ prompts: get().prompts.slice(1) }),
    setEvolution: (evolution) => set({ evolution }),
    setHatching: (hatching) => set({ hatching }),
    setBattleIntro: (battleIntro) => set({ battleIntro }),
    setEncounterFx: (encounterFx) => set({ encounterFx }),
    setBattleCallout: (battleCallout) => set({ battleCallout }),
    pushBattleBanner: (b) => {
      const st = get();
      if (st.battleBanner === null) set({ battleBanner: b });
      else set({ battleBannerQueue: [...st.battleBannerQueue, b] });
    },
    dismissBattleBanner: (id) => {
      const st = get();
      if (st.battleBanner === null || st.battleBanner.id !== id) return;
      set({ battleBanner: st.battleBannerQueue[0] ?? null, battleBannerQueue: st.battleBannerQueue.slice(1) });
    },
    clearBattleBanners: () => set({ battleBanner: null, battleBannerQueue: [] }),
    setTower: (tower) => set({ tower }),
    reset: () => set({ ...INITIAL }),
  })),
);
