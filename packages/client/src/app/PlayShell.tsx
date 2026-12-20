/**
 * `/play`'s element — the PanelHost half of PlayShell (SPEC §20.1.1: PlayShell = CanvasHost + PanelHost). It owns
 * the DOM chrome over the live world: the top bar, the anchored right panel slot for /play/* children, the battle
 * overlay, the connection overlay and toasts. The canvas is NOT here (CanvasHost, the pathless parent, owns it),
 * so this element and its errorElement can come and go without touching the world.
 */
import { useEffect, useState } from 'react';
import { Outlet, useLoaderData, useLocation, useNavigate, useNavigation } from 'react-router';
import type { ZoneId } from '@ewa/protocol';
import { BattleOverlay } from '../battle/BattleOverlay';
import { ChallengePrompt } from '../world/ChallengePrompt';
import { ChatInput } from '../world/ChatInput';
import { DialogueBox } from '../world/DialogueBox';
import { EmoteWheel } from '../world/EmoteWheel';
import { NpcStrikeFx } from '../world/NpcStrikeFx';
import { BuddyBubble } from '../world/BuddyBubble';
import { FoosballBanter } from '../world/FoosballBanter';
import { BuddyTalk } from '../world/BuddyTalk';
import { closeBuddyTalk, openBuddyTalk, useBuddyTalkStore } from '../state/buddy';
import { startVoices } from '../voice/bindVoices';
import { EvolutionBanner } from '../world/EvolutionBanner';
import { HatchReveal } from '../world/HatchReveal';
import { FishingPrompt } from '../world/FishingPrompt';
import { Minimap } from '../world/Minimap';
import { AimReticle } from '../world/AimReticle';
import { CatchCard } from '../world/CatchCard';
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
import { worldCapability } from '../scene/worldHost';
import { useEmoteWheelStore } from '../state/emotes';
import { useSettingsStore } from '../state/settings';
import type { InputAction } from '../state/settings';
import { useUiStore } from '../state/ui';
import { Panel } from '../ui/Panel';
import { Skeleton } from '../ui/Skeleton';
import { ConnectionOverlay } from './ConnectionOverlay';
import type { playLoader } from './loaders';
import { NotificationHost } from './NotificationHost';
import s from './PlayShell.module.css';
import { NAV, TopBar, keyLabel } from './TopBar';

/** Joins the world once per session (idempotent) and routes DOM-side server messages into the stores. */
function useWorldConnection(zoneId: ZoneId): void {
  useEffect(() => {
    const ws = getWorldSession();
    const off = installMessageRouter(ws);
    ws.enter(zoneId).catch(() => undefined); // the session toasts + flips ui.connection itself
    return off;
  }, [zoneId]);
}

const SHORTCUTS: Partial<Record<InputAction, string>> = {
  party: '/play/party',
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
      if (ui.evolution !== null || ui.modal !== 'none' || ui.dialogue !== null || ui.chatOpen || document.querySelector('[aria-modal="true"]') !== null) return;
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
        ui.toggleHud();
        return;
      }
      // LLM feature 6: talk to the lead walking behind you (Y)
      if (binds.buddyTalk.includes(e.code) && !e.repeat && location.pathname === '/play') {
        e.preventDefault();
        void openBuddyTalk();
        return;
      }
      if (binds.pause.includes(e.code) && location.pathname === '/play') {
        void navigate('/play/settings');
        return;
      }
      for (const [action, to] of Object.entries(SHORTCUTS) as [InputAction, string][]) {
        if (binds[action].includes(e.code)) {
          // the Dreamrift: no world map reaches the dream
          if (action === 'map' && (useDreamStore.getState().inDream || useDenStore.getState().inDen)) return;
          e.preventDefault();
          void navigate(location.pathname === to ? '/play' : to);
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

/** The key legend over the bare world (Broadcast: a black strip of paper key chips, bottom-centre). */
function WorldHint() {
  const binds = useSettingsStore((st) => st.keybinds);
  // the Dreamrift: no world map in a dream (nor in the Giant Den)
  const dreaming = useDreamStore((st) => st.inDream);
  const denning = useDenStore((st) => st.inDen);
  const inDream = dreaming || denning;
  const keys: readonly (readonly [InputAction, string])[] = [
    ['party', 'Party'],
    ['bag', 'Bag'],
    ['journal', 'Dex'],
    ...(inDream ? [] : [['map', 'Map'] as const]),
    ['pause', 'Settings'],
  ];
  return (
    <aside className={s.hint} aria-label="Shortcuts">
      {keys.map(([action, label]) => (
        <span key={action}>
          <kbd>{keyLabel(binds[action][0])}</kbd> {label}
        </span>
      ))}
      <button type="button" className={s.dance} onClick={() => useEmoteWheelStore.getState().setOpen(true)} aria-label="Emotes — G" data-testid="emote-button">
        <kbd>G</kbd> Emotes
      </button>
    </aside>
  );
}

export function PlayShell() {
  const { zoneId } = useLoaderData<typeof playLoader>();
  const location = useLocation();
  const hudVisible = useUiStore((st) => st.hudVisible);
  // the evolution sequence has the stage: the open panel and the shortcut hint step aside until it ends (§20.5.6)
  const evolving = useUiStore((st) => st.evolution !== null);
  const inBattle = useUiStore((st) => st.battle !== null);
  // arena PvP: no zone in the arena — the minimap, the key legend and the world tutorials wait for the return
  const inArena = useArenaStore((st) => st.inArena);
  // the Dreamrift: a dream floor is a zone (minimap, emotes), but no field powers, tutorials or battles to watch; a den
  // chamber the same
  const dreaming = useDreamStore((st) => st.inDream);
  const denning = useDenStore((st) => st.inDen);
  const inDream = dreaming || denning;
  useWorldConnection(zoneId as ZoneId);
  useShellHotkeys();
  useBattleClosesMenus(inBattle);
  // LLM feature 10: NPC, buddy, rival and battle lines read aloud (only with Settings › Audio's voice toggles on)
  useEffect(() => startVoices(), []);
  // hitch round: the panels' chunks load in idle time after the first world frame, so no first open waits for one
  useEffect(() => schedulePanelPrefetch(), []);
  const pendingPanel = usePendingPanel();
  const hasPanel = location.pathname !== '/play' && location.pathname !== '/play/';
  return (
    <div className={s.shell} data-testid="playshell" data-hud={hudVisible ? 'on' : 'off'} data-evolving={evolving || undefined}>
      <TopBar />
      <div className={s.panelSlot} data-open={hasPanel || pendingPanel !== null || undefined}>
        {pendingPanel !== null ? <PanelSkeleton path={pendingPanel} /> : <Outlet />}
      </div>
      {!hasPanel && !inArena && <WorldHint />}
      {/* Phase C3: the minimap draws over the live world only (no world → no canvas, as GameCanvas) */}
      {!hasPanel && !inBattle && !inArena && worldCapability() && <Minimap />}
      {/* followers with field powers: who walks behind the player and what that lead can do here */}
      {!hasPanel && !inBattle && !inArena && !inDream && worldCapability() && <FieldPowerChip />}
      {/* Ewa Utopia: the aim reticle while an orb is held, and the card a catch in the open earns */}
      {!hasPanel && !inBattle && !inArena && worldCapability() && <AimReticle />}
      {!inBattle && !inArena && worldCapability() && <CatchCard />}
      {!hasPanel && !inBattle && !inArena && worldCapability() && <StrikePops />}
      {/* the emote wheel (G / the Emotes button), over the live world, a battle too (not the arena) */}
      {!hasPanel && !inArena && worldCapability() && <EmoteWheel />}
      {/* Phase D12: Prof. Wynn's tutorial steps (live world only, like the minimap) */}
      {worldCapability() && !inArena && !inDream && <TutorialCard />}
      {/* Majin / Tenjin: the band cards (once a band is in the inventory), state apart from the opening tutorial */}
      {worldCapability() && !inArena && !inDream && <BandTutorialCard />}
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
      {/* the Mire Route foosball club arguing over a klinker, over the speakers' heads */}
      {!hasPanel && !inBattle && !inArena && worldCapability() && <FoosballBanter />}
      <NpcStrikeFx />
      <FishingPrompt />
      <ChatInput />
      <BattleOverlay />
      <ChallengePrompt />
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
      <ConnectionOverlay />
      <NotificationHost />
    </div>
  );
}
