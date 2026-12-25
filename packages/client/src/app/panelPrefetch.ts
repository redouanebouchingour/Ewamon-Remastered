/**
 * Hitch round (2026-12-10): the /play panels' route modules, fetched and evaluated one at a time in idle time once the
 * world has drawn its first frame. A panel's first open then neither waits for its chunk (a network round trip in
 * production) nor evaluates the chunk inside the key press or click: the router's `lazy` (router.tsx, the same import
 * specifiers, so the same chunks) resolves from the module map at once. The hotkey panels come first, then the More
 * menu's, then the panels an NPC opens. Nothing runs before the world is ready (tests, the boot screen, no WebGPU).
 */
import { getWorldBoot, subscribeWorldBoot } from './bootProgress';

const PANEL_MODULES: readonly (() => Promise<unknown>)[] = [
  () => import('../screens/MainMenu'),
  () => import('../screens/PartyScreen'),
  () => import('./actions'),
  () => import('../screens/BagScreen'),
  () => import('../screens/DexScreen'),
  () => import('../screens/MapScreen'),
  () => import('../screens/QuestScreen'),
  () => import('../screens/SettingsScreen'),
  () => import('../screens/ChampionScreen'),
  () => import('../screens/JournalScreen'),
  () => import('../screens/MemoriesScreen'),
  () => import('../screens/CreatureBookScreen'),
  () => import('../screens/PvpScreen'),
  () => import('../screens/DreamriftScreen'),
  () => import('../screens/GiantDenScreen'),
  () => import('../screens/ProfessorScreen'),
  () => import('../screens/BoxScreen'),
  () => import('../screens/ShopScreen'),
  () => import('../screens/RumoursScreen'),
  () => import('../screens/FactionsScreen'),
  () => import('../screens/SocialScreen'),
  () => import('../screens/GuildScreen'),
  () => import('../screens/MarketScreen'),
  () => import('../screens/BattlePassScreen'),
  () => import('../screens/ProfileScreen'),
  () => import('../screens/RankingsScreen'),
  () => import('../screens/HistoryScreen'),
  () => import('../screens/BountyScreen'),
  () => import('../screens/CampScreen'),
  () => import('../screens/DaycareScreen'),
];

/** After the first world frame: the zone's background compile and the neighbour prefetch go first. */
export const PANEL_PREFETCH_DELAY_MS = 4000;

/** The next module to load (module scope: a StrictMode remount resumes the run, a finished run never repeats). */
let next = 0;

type IdleCallback = (cb: () => void, o?: { readonly timeout: number }) => number;

function whenIdle(cb: () => void): void {
  const ric = (globalThis as { requestIdleCallback?: IdleCallback }).requestIdleCallback;
  if (typeof ric === 'function') ric(cb, { timeout: 3000 });
  else setTimeout(cb, 250);
}

/** Starts (or resumes) the prefetch once the world is ready; the returned function stops it (PlayShell's unmount). */
export function schedulePanelPrefetch(): () => void {
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let off: () => void = () => undefined;
  const step = (): void => {
    if (stopped || next >= PANEL_MODULES.length) return;
    whenIdle(() => {
      if (stopped || next >= PANEL_MODULES.length) return;
      const load = PANEL_MODULES[next++]!;
      void load().catch(() => undefined).then(step);
    });
  };
  const begin = (): void => {
    timer = setTimeout(step, PANEL_PREFETCH_DELAY_MS);
  };
  if (next >= PANEL_MODULES.length) return () => undefined;
  if (getWorldBoot().ready) begin();
  else {
    off = subscribeWorldBoot(() => {
      if (!getWorldBoot().ready) return;
      off();
      off = () => undefined;
      begin();
    });
  }
  return () => {
    stopped = true;
    off();
    if (timer !== null) clearTimeout(timer);
  };
}
