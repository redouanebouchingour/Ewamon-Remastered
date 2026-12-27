/**
 * `/play`'s element: the PanelHost half of PlayShell (SPEC §20.1.1: PlayShell = CanvasHost + PanelHost). It owns
 * the DOM chrome over the live world: the top bar, the anchored right panel slot for /play/* children, the battle
 * overlay, the connection overlay and toasts. The canvas is NOT here (CanvasHost, the pathless parent, owns it),
 * so this element and its errorElement can come and go without touching the world.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Outlet, useLoaderData, useLocation, useNavigate, useNavigation } from 'react-router';
import type { ZoneId } from '@ewa/protocol';
import { BattleOverlay } from '../battle/BattleOverlay';
import { WinLine } from '../battle/WinLine';
import { TouchControls } from '../touch/TouchControls';
import { ChallengePrompt } from '../world/ChallengePrompt';
import { TogetherPrompt } from '../world/TogetherPrompt';
import { ChatInput } from '../world/ChatInput';
import { DialogueBox } from '../world/DialogueBox';
import { EmoteWheel } from '../world/EmoteWheel';
import { NpcStrikeFx } from '../world/NpcStrikeFx';
import { BuddyBubble } from '../world/BuddyBubble';
import { FoosballBanter } from '../world/FoosballBanter';
import { BuddyTalk } from '../world/BuddyTalk';
import { closeBuddyTalk, openBuddyTalk, useBuddyTalkStore } from '../state/buddy';
import { CutsceneOverlay } from '../cutscene/CutsceneOverlay';
import { needsOpening } from '../cutscene/opening';
import { cutsceneOpen, useCutsceneStore } from '../cutscene/state';
import { PhotoMode } from '../photo/PhotoMode';
import { openPhotoMode, usePhotoStore } from '../photo/state';
import { useArrivalStore } from '../scene/arrivalShot';
import { useCompanionStore } from '../state/companions';
import { watchVersion } from '../state/newVersion';
import { useSessionStore } from '../state/session';
import { startVoices } from '../voice/bindVoices';
import { EvolutionBanner } from '../world/EvolutionBanner';
import { HatchReveal } from '../world/HatchReveal';
import { FishingPrompt } from '../world/FishingPrompt';
import { GuideCard, GuideDriver, GuideMarker } from '../world/GuideCard';
import { Minimap } from '../world/Minimap';
import { AimReticle } from '../world/AimReticle';
import { CatchCard } from '../world/CatchCard';
import { useWindRoundStore } from '../state/windRound';
import { WindRoundHud } from '../world/WindRoundHud';
import { RingForgeHud } from '../world/RingForgeHud';
import { NightLineHud } from '../world/NightLineHud';
import { HomewardHud } from '../world/HomewardHud';
import { useRingForgeStore } from '../state/ringForge';
import { useNightLineStore } from '../state/nightLine';
import { useHomewardStore } from '../state/homeward';
import { useTouchView } from '../touch/device';
import { TaleNotice } from '../world/TaleNotice';
import { StrikePops } from '../world/StrikePops';
import { FieldPowerChip } from '../world/FieldPowerChip';
import { PostBattlePrompts } from '../world/PostBattlePrompts';
import { RaidLobby } from '../world/RaidLobby';
import { PlayerCard } from '../world/PlayerCard';
import { WatchPanel } from '../world/WatchPanel';
import { TowerModal, TowerStreak } from '../world/TowerModal';
import { TradeModal } from '../world/TradeModal';
import { BandTutorialCard } from '../world/BandTutorialCard';
import { ArenaHud, ArenaInvitePrompt, MatchFoundCard } from '../world/ArenaOverlays';
import { DreamTitleCard, DreamriftOverlays } from '../world/DreamriftOverlays';
import { useArenaStore } from '../state/arena';
import { useDreamStore } from '../state/dreamrift';
import { useDenStore } from '../state/giantDen';
import { DenOverlays } from '../world/DenOverlays';
import { TutorialCard } from '../world/TutorialCard';
import { setNavigator } from './navigation';
import { schedulePanelPrefetch } from './panelPrefetch';
import { installMessageRouter } from '../net/messageRouter';
import { getWorldSession } from '../net/WorldSession';
import { currentWorld, worldCapability } from '../scene/worldHost';
import { useEmoteWheelStore } from '../state/emotes';
import { panelHref, rememberPanel } from '../state/panelMemory';
import { useSettingsStore } from '../state/settings';
import type { InputAction } from '../state/settings';
import { useUiStore } from '../state/ui';
import { setPanelOpen } from '../ui/overlays';
import { Panel } from '../ui/Panel';
import { Skeleton } from '../ui/Skeleton';
import { pressSound, setUiSoundPlayer, uiSound } from '../ui/sound';
import { ConnectionOverlay } from './ConnectionOverlay';
import type { playLoader } from './loaders';
import { NotificationHost } from './NotificationHost';
import s from './PlayShell.module.css';
import { PadWorldKeys } from '../pad/PadLegend';
import { usePadLook, useTouchInHand } from '../pad/store';
import { NAV, TopBar, keyLabel } from './TopBar';
import { HudKeeper } from './HudKeeper';
import { useWorldBoot } from './bootProgress';
import { useQuietHud } from '../state/quietHud';
import { useFresh } from '../ui/useFresh';
import { lockedPanels } from '../data/unlocks';
import { toast } from '../state/notifications';
import { MomentCard } from '../world/MomentCard';
import { PictureLine } from '../world/PictureLine';
import { ReturnCard } from '../world/ReturnCard';

/** Joins the world once per session (idempotent) and routes DOM-side server messages into the stores. */
function useWorldConnection(zoneId: ZoneId, opening: boolean): void {
  useEffect(() => {
    // a new account has nobody to walk with yet: the world plays the opening first and joins once it has (§20.5.11)
    if (opening) return;
    const ws = getWorldSession();
    const off = installMessageRouter(ws);
    ws.enter(zoneId).catch(() => undefined); // the session toasts + flips ui.connection itself
    return off;
  }, [zoneId, opening]);
}

const SHORTCUTS: Partial<Record<InputAction, string>> = {
  party: '/play/party',
  box: '/play/box',
  // Phase C5: the Bag screen (field items, potions, Rare Candy, held items)
  bag: '/play/bag',
  journal: '/play/dex',
  map: '/play/map',
  // arena PvP: the PvP screen (K)
  pvp: '/play/pvp',
  // the Dreamrift: today's dream (N)
  dreamrift: '/play/dreamrift',
  // LLM feature 5: Ask Prof. Wynn (L)
  professor: '/play/professor',
};

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT';
}

/**
 * DOM-level menu shortcuts (§20.4.5 party / journal / pause; F1 HUD). Part 2's LocalPlayerController owns movement
 * and interaction keys; these only open panels and never fire while typing, in a modal or in a battle.
 */
function useShellHotkeys(): void {
  const navigate = useNavigate();
  const location = useLocation();
  useEffect(() => {
    setNavigator((to) => void navigate(to));
    return () => setNavigator(null);
  }, [navigate]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return;
      const ui = useUiStore.getState();
      if (cutsceneOpen() || needsOpening(useSessionStore.getState()) || ui.evolution !== null || ui.hatching || ui.modal !== 'none' || ui.dialogue !== null || ui.chatOpen || document.querySelector('[aria-modal="true"]') !== null) return;
      // LLM feature 6: the talk with a party creature holds the keys (its own Escape closes it)
      if (useBuddyTalkStore.getState().creatureId !== null) return;
      // the emote wheel (not a remappable binding: G was free); while it is up it owns G itself. A battle keeps it: the
      // trainers stand in the ring with the crowd. The arena has no world to emote in.
      if (e.code === 'KeyG' && !e.repeat && location.pathname === '/play' && !useArenaStore.getState().inArena) {
        e.preventDefault();
        useEmoteWheelStore.getState().setOpen(true);
        return;
      }
      if (ui.battle !== null) return;
      const binds = useSettingsStore.getState().keybinds;
      if (binds.toggleHud.includes(e.code)) {
        e.preventDefault();
        ui.toggleHud(useSettingsStore.getState().accessibility.hud === 'all');
        return;
      }
      // LLM feature 6: talk to the lead walking behind you (Y)
      if (binds.buddyTalk.includes(e.code) && !e.repeat && location.pathname === '/play') {
        e.preventDefault();
        void openBuddyTalk();
        return;
      }
      if (binds.photoMode.includes(e.code) && !e.repeat && location.pathname === '/play') {
        e.preventDefault();
        openPhotoMode();
        return;
      }
      if (binds.pause.includes(e.code) && location.pathname === '/play') {
        e.preventDefault();
        void navigate('/play/menu');
        return;
      }
      for (const [action, to] of Object.entries(SHORTCUTS) as [InputAction, string][]) {
        if (binds[action].includes(e.code)) {
          // the Dreamrift: no world map reaches the dream
          if (action === 'map' && (useDreamStore.getState().inDream || useDenStore.getState().inDen)) return;
          e.preventDefault();
          const shut = lockedPanels(useSessionStore.getState()).get(to);
          if (shut !== undefined) {
            toast('info', `${shut.label} opens ${shut.how}.`);
            return;
          }
          void navigate(location.pathname === to ? '/play' : panelHref(to));
          return;
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigate, location.pathname]);
}

/**
 * A battle takes the screen (§20.1.3): the panel open when it begins (Social after a challenge, Party, the Map…) and a
 * talk with the lead close on their own, so nothing is left standing over the arena.
 */
function useBattleClosesMenus(inBattle: boolean): void {
  const navigate = useNavigate();
  useEffect(() => {
    if (!inBattle) return;
    if (useBuddyTalkStore.getState().creatureId !== null) closeBuddyTalk();
    // only on the battle's start (the path is read, not tracked): the blocker lets this close through
    const path = window.location.pathname;
    if (path !== '/play' && path !== '/play/') void navigate('/play');
  }, [inBattle, navigate]);
}

/**
 * §20.1.3 / §20.9.13: a /play/* loader slower than 400 ms shows the target panel's skeleton (never a spinner, never
 * over the canvas); faster ones just swap. Only for navigation to a different panel.
 */
function usePendingPanel(): string | null {
  const navigation = useNavigation();
  const location = useLocation();
  const target = navigation.state === 'loading' ? navigation.location.pathname : null;
  const pending = target !== null && target.startsWith('/play/') && target.split('/')[2] !== location.pathname.split('/')[2] ? target : null;
  const [late, setLate] = useState<string | null>(null);
  useEffect(() => {
    if (pending === null) {
      setLate(null);
      return;
    }
    const t = setTimeout(() => setLate(pending), 400);
    return () => clearTimeout(t);
  }, [pending]);
  return late !== null && late === pending ? pending : null;
}

function PanelSkeleton({ path }: { readonly path: string }) {
  const nav = NAV.find((n) => path.startsWith(n.to));
  const shape = path.startsWith('/play/dex') || path.startsWith('/play/box') ? 'tiles' : path.startsWith('/play/pass') ? 'track' : 'table';
  return (
    <div className={s.skeletonSlot}>
      <Panel title={nav?.label ?? 'Loading'} eyebrow="Loading">
        <Skeleton shape={shape} />
      </Panel>
    </div>
  );
}

/**
 * The slot's part in the menu's feel: opening slides the frame in, going from one panel to another keeps it and swaps
 * the content (`data-motion`); the world is told a menu is up (it leaves the keys alone); each panel's URL is
 * remembered for the next visit; opening and closing sound.
 */
function usePanelSlot(name: string | null): 'open' | 'switch' {
  const location = useLocation();
  const slot = useRef<{ name: string | null; motion: 'open' | 'switch' }>({ name: null, motion: 'open' });
  if (slot.current.name !== name) slot.current = { name, motion: slot.current.name === null ? 'open' : 'switch' };
  const open = name !== null;
  useLayoutEffect(() => {
    setPanelOpen(open);
    return () => setPanelOpen(false);
  }, [open]);
  const wasOpen = useRef(open);
  useEffect(() => {
    if (wasOpen.current === open) return;
    wasOpen.current = open;
    uiSound(open ? 'ui_open' : 'ui_close');
  }, [open]);
  useEffect(() => rememberPanel(location.pathname, location.search), [location.pathname, location.search]);
  return slot.current.motion;
}

/** Menu sounds: one listener for every button, tab and toggle in the DOM (`ui/sound.ts`). */
function useMenuSounds(): void {
  useEffect(() => {
    setUiSoundPlayer((id) => (currentWorld() as { readonly audio?: { play(id: string, at: null): void } } | null)?.audio?.play(id, null));
    const onClick = (e: MouseEvent): void => {
      const id = pressSound(e.target);
      if (id !== null) uiSound(id);
    };
    window.addEventListener('click', onClick, true);
    return () => {
      window.removeEventListener('click', onClick, true);
      setUiSoundPlayer(null);
    };
  }, []);
}

/** How long the keys of the bare world are shown: when the world opens, and when a controller is picked up. */
const HINT_MS = 20_000;

/** The keys of the bare world the top bar does not show: chat and the emotes. Up to the first badge; after that the menu keeps them. */
function WorldHint() {
  const chat = useSettingsStore((st) => st.keybinds.chat[0]);
  const learning = useSessionStore((st) => (st.progression?.badges.length ?? 0) === 0);
  const all = useQuietHud((st) => st.all);
  const pad = usePadLook();
  const touch = useTouchInHand();
  const up = useWorldBoot().ready;
  const fresh = useFresh('keys', pad ?? 'keys', HINT_MS, up);
  // on the glass the buttons are the hint
  if (touch || (!fresh && !all)) return null;
  if (pad !== null) {
    return (
      <aside className={s.hint} aria-label="Controller shortcuts">
        <PadWorldKeys />
      </aside>
    );
  }
  if (!learning) return null;
  return (
    <aside className={s.hint} aria-label="Shortcuts">
      <span>
        <kbd>{keyLabel(chat)}</kbd> Chat
      </span>
      <button type="button" className={s.dance} onClick={() => useEmoteWheelStore.getState().setOpen(true)} aria-label="Emotes (G)" data-testid="emote-button">
        <kbd>G</kbd> Emotes
      </button>
    </aside>
  );
}

export function PlayShell() {
  const { zoneId } = useLoaderData<typeof playLoader>();
  const location = useLocation();
  const hudVisible = useUiStore((st) => st.hudVisible);
  // the evolution sequence (or a hatch) has the stage: the open panel and the shortcut hint step aside until it ends (§20.5.6)
  const evolving = useUiStore((st) => st.evolution !== null || st.hatching);
  const inBattle = useUiStore((st) => st.battle !== null);
  // a cutscene has the screen: everything but its own overlay steps aside (§20.5.10)
  const filming = useCutsceneStore((st) => st.scene !== null);
  // so has photo mode
  const photo = usePhotoStore((st) => st.open);
  // and a hand on somebody's head: four seconds of it
  const petting = useCompanionStore((st) => st.petting);
  // a hatch on its own stage: nothing of the world's lies over it
  const hatching = useUiStore((st) => st.hatching);
  // and the first look over Ewa Utopia
  const arriving = useArrivalStore((st) => st.on);
  // arena PvP: no zone in the arena: the minimap, the key legend and the world tutorials wait for the return
  const inArena = useArenaStore((st) => st.inArena);
  // the Dreamrift: a dream floor is a zone (minimap, emotes), but no field powers, tutorials or battles to watch; a den
  // chamber the same
  const dreaming = useDreamStore((st) => st.inDream);
  const denning = useDenStore((st) => st.inDen);
  const inDream = dreaming || denning;
  const bar = useQuietHud((st) => st.bar);
  const strip = useQuietHud((st) => st.party);
  const onRound = useWindRoundStore((st) => st.phase !== null || st.result !== null);
  const atAnvil = useRingForgeStore((st) => st.view !== null);
  // a phone has one place for a card at the top left: while a town's own thing is there, the band's, a quest's and the objective wait
  const phone = useTouchView().phone;
  const atPerch = useWindRoundStore((st) => st.board !== null);
  const stringing = useNightLineStore((st) => st.path !== null || st.whole !== null || st.board !== null);
  const homeward = useHomewardStore((st) => st.walking || st.card !== null);
  const aside = phone && (onRound || atAnvil || atPerch || stringing || homeward);
  const opening = useSessionStore(needsOpening);
  useWorldConnection(zoneId as ZoneId, opening);
  useShellHotkeys();
  useBattleClosesMenus(inBattle);
  // LLM feature 10: NPC, buddy, rival and battle lines read aloud (only with Settings › Audio's voice toggles on)
  useEffect(() => startVoices(), []);
  // hitch round: the panels' chunks load in idle time after the first world frame, so no first open waits for one
  useEffect(() => schedulePanelPrefetch(), []);
  // a release while this tab is open
  useEffect(() => watchVersion(getWorldSession()), []);
  const pendingPanel = usePendingPanel();
  const hasPanel = location.pathname !== '/play' && location.pathname !== '/play/';
  const motion = usePanelSlot((pendingPanel ?? (hasPanel ? location.pathname : null))?.split('/')[2] ?? null);
  useMenuSounds();
  return (
    <div className={s.shell} data-testid="playshell" data-world-shell data-hud={hudVisible ? 'on' : 'off'} data-bar={bar || undefined} data-strip={strip || undefined} data-evolving={evolving || undefined} data-filming={filming || photo || petting || hatching || arriving || opening || undefined}>
      <HudKeeper hasPanel={hasPanel || pendingPanel !== null} />
      <TopBar />
      <div className={s.panelSlot} data-panel-slot data-motion={motion} data-open={hasPanel || pendingPanel !== null || undefined}>
        {pendingPanel !== null ? <PanelSkeleton path={pendingPanel} /> : <Outlet />}
      </div>
      {/* a battle names its own keys in the deck, which covers this strip */}
      {!hasPanel && !inArena && !inBattle && <WorldHint />}
      {/* the right edge: the minimap (the live world only: no world, no canvas) and under it who walks with the player */}
      {!hasPanel && !inBattle && !inArena && worldCapability() && (
        <div className={s.rail} data-rail>
          {!inDream && !aside && <GuideCard />}
          <Minimap />
          {!inDream && <FieldPowerChip />}
        </div>
      )}
      {/* the guide: what now, and which way (its card sits in the rail, its arrow in Prof. Wynn's card too) */}
      {!inArena && !inDream && worldCapability() && <GuideDriver />}
      {!hasPanel && !inArena && !inDream && worldCapability() && <GuideMarker />}
      {/* Ewa Utopia: the aim reticle while an orb is held, and the card a catch in the open earns */}
      {!hasPanel && !inBattle && !inArena && worldCapability() && <AimReticle />}
      {!inBattle && !inArena && worldCapability() && <CatchCard />}
      {!hasPanel && !inBattle && !inArena && worldCapability() && <StrikePops />}
      {/* the bells of Skyrend: the flight's clock and rose, the times */}
      {!hasPanel && !inBattle && !inArena && worldCapability() && <WindRoundHud />}
      {!hasPanel && !inBattle && !inArena && worldCapability() && <RingForgeHud />}
      {!hasPanel && !inBattle && !inArena && worldCapability() && <NightLineHud />}
      {!hasPanel && !inBattle && !inArena && worldCapability() && <HomewardHud />}
      {/* the emote wheel (G / the Emotes button), over the live world, a battle too (not the arena) */}
      {!hasPanel && !inArena && worldCapability() && <EmoteWheel />}
      {/* Phase D12: Prof. Wynn's tutorial steps (live world only, like the minimap) */}
      {worldCapability() && !inArena && !inDream && <TutorialCard />}
      {/* a system that opened, a first, the First Day done: one at a time */}
      {/* (after the flight round the bells: its own card is up) */}
      {worldCapability() && !inArena && !inDream && !onRound && !atAnvil && !aside && <MomentCard />}
      {worldCapability() && !inArena && !inDream && !aside && <ReturnCard />}
      {/* Majin / Tenjin: the band cards (once a band is in the inventory), state apart from the opening tutorial */}
      {worldCapability() && !inArena && !inDream && !aside && <BandTutorialCard />}
      {/* arena PvP: the arena strip / waiting / result actions, a friend's invite, the match-found card */}
      <ArenaHud />
      {/* the Dreamrift: the run's strip and crew, the gathering, the relic choice, the descent, the floor title card, the results */}
      <DreamriftOverlays />
      {/* the Giant Den: the strip and crew, the gathering, the fork vote, the swap, the results */}
      <DenOverlays />
      <DialogueBox />
      {/* LLM feature 6: the talk with a party creature, and the lead's speech bubble over the live world */}
      <BuddyTalk />
      {!hasPanel && !inBattle && !inArena && worldCapability() && <BuddyBubble />}
      {!hasPanel && !inBattle && !inArena && worldCapability() && <TaleNotice />}
      {/* the Mire Route foosball club arguing over a klinker, over the speakers' heads */}
      {!hasPanel && !inBattle && !inArena && worldCapability() && <FoosballBanter />}
      {/* a moment worth a picture: one line, once */}
      {!hasPanel && !inBattle && !inArena && !inDream && worldCapability() && <PictureLine />}
      <NpcStrikeFx />
      <FishingPrompt />
      <ChatInput />
      <BattleOverlay />
      <WinLine />
      {worldCapability() && <TouchControls bare={!hasPanel && pendingPanel === null} />}
      <ChallengePrompt />
      <TogetherPrompt />
      <ArenaInvitePrompt />
      <MatchFoundCard />
      <TradeModal />
      <RaidLobby />
      {/* talking to other players: the card E opens beside another trainer */}
      <PlayerCard />
      {/* watching battles: the scorebug of someone else's battle near the player */}
      {!inArena && !inDream && <WatchPanel />}
      {/* Phase D14: the battle tower (picker / between fights / summary) and the counter over a tower fight */}
      <TowerModal />
      <TowerStreak />
      <PostBattlePrompts />
      <EvolutionBanner />
      {/* breeding: the hatch moment */}
      <HatchReveal />
      {/* the Dreamrift: the floor's title card covers the scene's reload (over everything but the connection overlay) */}
      <DreamTitleCard />
      <CutsceneOverlay />
      <PhotoMode />
      <ConnectionOverlay />
      <NotificationHost />
    </div>
  );
}
