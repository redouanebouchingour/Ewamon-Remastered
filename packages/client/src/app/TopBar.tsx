/**
 * The 48 px /play top bar (SPEC §20.9.2), Broadcast strip: the brand as a black slab, the zone, the six everyday panels
 * (Party, Box, Bag, Dex, Map, Quests) with their key chips, and Menu (Esc), which opens every panel at once
 * (`screens/MainMenu`) and carries the other panels' unread counts; then money and the account menu, which holds the
 * trainer level and the badges.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent, RefObject } from 'react';
import { Link, NavLink, useLocation, useNavigate, useNavigation } from 'react-router';
import { BADGE_CASE } from '../data/badgeIcon';
import { zoneName } from '../data/content';
import { readyCount } from '../data/quests';
import { lockedPanels } from '../data/unlocks';
import type { Unlock } from '../data/unlocks';
import { apiFetch, endSession } from '../net/api';
import { getRefreshToken } from '../net/tokens';
import { useRoomState } from '../net/useRoomState';
import { seenTime } from '../state/firstLight';
import { useQuietHud } from '../state/quietHud';
import { ARENA_KIND_LABELS } from '@ewa/protocol';
import { leaveArenaQueue } from './arena';
import { levelLabel, useArenaStore } from '../state/arena';
import { useDreamStore } from '../state/dreamrift';
import { useDaycareStore } from '../state/daycare';
import { farewellLines } from '../state/farewell';
import { useFarewellStore } from '../state/farewellStore';
import { stratumLabel } from '../data/dreamrift';
import { chamberLabel } from '../data/giantDen';
import { useDenStore } from '../state/giantDen';
import { formatElapsed } from '../state/ranked';
import { useNotificationsStore } from '../state/notifications';
import { panelHref } from '../state/panelMemory';
import { useSessionStore } from '../state/session';
import { useSettingsStore } from '../state/settings';
import type { InputAction } from '../state/settings';
import { useUiStore } from '../state/ui';
import { cssVars } from '../ui/cssVars';
import { KeyCap } from '../pad/KeyCap';
import { keyGlyph } from '../ui/keyGlyph';
import { cx } from '../ui/cx';
import { Icon } from '../ui/Icon';
import type { IconName } from '../ui/Icon';
import s from './TopBar.module.css';
import { CHALLENGE_LABELS, challengeOf } from '@ewa/content';
import type { ChallengeMode, ChallengeState } from '@ewa/content';
import { Pill } from '../ui/Pill';
import { formatPlayMs } from '../data/speedrun';

export type NavGroup = 'creatures' | 'adventure' | 'battle' | 'trade' | 'system';
export const NAV_GROUPS: readonly { readonly key: NavGroup; readonly label: string }[] = [
  { key: 'creatures', label: 'Creatures' },
  { key: 'adventure', label: 'Adventure' },
  { key: 'battle', label: 'Battle' },
  { key: 'trade', label: 'Social and trade' },
  { key: 'system', label: 'You' },
];

export interface NavItem {
  readonly to: string;
  readonly label: string;
  readonly icon: IconName;
  /** its column in the main menu */
  readonly group: NavGroup;
  /** in the top bar too */
  readonly primary?: true;
  /** the shell hotkey that opens it (PlayShell `useShellHotkeys`), shown as a key chip */
  readonly action?: InputAction;
}

/** Every /play panel the menu reaches, in the menu's order. */
export const NAV: readonly NavItem[] = [
  { to: '/play/party', label: 'Party', icon: 'party', group: 'creatures', primary: true, action: 'party' },
  { to: '/play/box', label: 'Box', icon: 'box', group: 'creatures', primary: true, action: 'box' },
  { to: '/play/bag', label: 'Bag', icon: 'bag', group: 'creatures', primary: true, action: 'bag' },
  { to: '/play/dex', label: 'Dex', icon: 'dex', group: 'creatures', primary: true, action: 'journal' },
  { to: '/play/map', label: 'Map', icon: 'map', group: 'adventure', primary: true, action: 'map' },
  { to: '/play/quests', label: 'Quests', icon: 'quest', group: 'adventure', primary: true },
  { to: '/play/champion', label: 'What is left', icon: 'star', group: 'adventure' },
  { to: '/play/journal', label: 'Journal', icon: 'leaf', group: 'adventure' },
  { to: '/play/memories', label: 'Memories', icon: 'eye', group: 'adventure' },
  { to: '/play/rumours', label: 'Rumours', icon: 'tag', group: 'adventure' },
  { to: '/play/professor', label: 'Professor', icon: 'info', group: 'adventure', action: 'professor' },
  { to: '/play/pvp', label: 'PvP', icon: 'sword', group: 'battle', action: 'pvp' },
  { to: '/play/dreamrift', label: 'Dreamrift', icon: 'moon', group: 'battle', action: 'dreamrift' },
  { to: '/play/den', label: 'Giant Den', icon: 'orb', group: 'battle' },
  { to: '/play/factions', label: 'Factions', icon: 'shield', group: 'battle' },
  { to: '/play/rankings', label: 'Rankings', icon: 'trophy', group: 'battle' },
  { to: '/play/social', label: 'Friends', icon: 'social', group: 'trade' },
  { to: '/play/guild', label: 'Guild', icon: 'guild', group: 'trade' },
  { to: '/play/shop', label: 'Shop', icon: 'shop', group: 'trade' },
  { to: '/play/market', label: 'Market', icon: 'market', group: 'trade' },
  { to: '/play/profile', label: 'Profile', icon: 'user', group: 'system' },
  { to: '/play/pass', label: 'Pass', icon: 'pass', group: 'system' },
  { to: '/play/history', label: 'History', icon: 'clock', group: 'system' },
  { to: '/play/settings', label: 'Settings', icon: 'settings', group: 'system' },
];

export const NAV_PRIMARY: readonly NavItem[] = NAV.filter((n) => n.primary === true);

/** The panels this save has not opened yet (`data/unlocks.ts`), by route; stable while nothing changes. */
export function useLockedPanels(): ReadonlyMap<string, Unlock> {
  const profile = useSessionStore((st) => st.profile);
  const progression = useSessionStore((st) => st.progression);
  const inventory = useSessionStore((st) => st.inventory);
  return useMemo(() => lockedPanels({ profile, progression, inventory }), [profile, progression, inventory]);
}
const MENU = '/play/menu';

/** Phase C4: the trainer's own pages live in the account menu. */
export const ACCOUNT_LINKS: readonly { readonly to: string; readonly label: string; readonly icon: IconName }[] = [
  { to: '/play/profile', label: 'Profile', icon: 'user' },
  { to: '/play/rankings', label: 'Rankings', icon: 'trophy' },
  { to: '/play/history', label: 'History', icon: 'clock' },
];

export const formatMoney = (n: number): string => n.toLocaleString('en-US');
/** For the top bar: a fortune in few letters (98,765,532 → 98.7M); the whole number is in its title. */
export const shortMoney = (n: number): string => (n < 1_000_000 ? formatMoney(n) : `${(Math.floor(n / 100_000) / 10).toLocaleString('en-US')}M`);

/** A KeyboardEvent.code as a key chip label (KeyP → P, Escape → Esc, ArrowUp → ↑), as the tutorial card spells keys. */
export const keyLabel = (code: string | undefined): string => (code === undefined ? '' : keyGlyph(code));

export function useNavCounts(): Readonly<Record<string, number>> {
  const unread = useNotificationsStore((st) => Object.values(st.unreadDm).reduce((a, b) => a + b, 0));
  const requests = useNotificationsStore((st) => st.friendRequests);
  const claims = useNotificationsStore((st) => st.pendingBattlePassClaims);
  const quests = useSessionStore((st) => readyCount(st.progression));
  return { '/play/social': unread + requests, '/play/pass': claims, '/play/quests': quests };
}

const countText = (n: number): string => (n > 99 ? '99+' : String(n));

function Count({ n }: { readonly n: number }) {
  if (n <= 0) return null;
  return (
    <span className={s.count} aria-label={`${n} new`}>
      {countText(n)}
    </span>
  );
}

export function KeyChip({ action }: { readonly action: InputAction | undefined }) {
  const code = useSettingsStore((st) => (action === undefined ? undefined : st.keybinds[action][0]));
  if (code === undefined) return null;
  return (
    <kbd className={s.key} aria-hidden>
      <KeyCap action={action} />
    </kbd>
  );
}

/** Closes a popover on Escape (focus back to its button) and on a pointer press outside it. */
function useDismiss(open: boolean, close: () => void, root: RefObject<HTMLElement | null>, button: RefObject<HTMLButtonElement | null>): void {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape') return;
      // the menu owns this Escape: an open panel behind it must not close too
      e.preventDefault();
      e.stopPropagation();
      close();
      button.current?.focus();
    };
    const onPointer = (e: PointerEvent): void => {
      if (root.current !== null && e.target instanceof Node && !root.current.contains(e.target)) close();
    };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('pointerdown', onPointer, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('pointerdown', onPointer, true);
    };
  }, [open, close, root, button]);
}

/** ↑/↓ (and Home/End) move focus between a popover's items. */
function onListKeys(e: ReactKeyboardEvent<HTMLElement>, selector: string): void {
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'Home' && e.key !== 'End') return;
  const items = [...e.currentTarget.querySelectorAll<HTMLElement>(selector)];
  if (items.length === 0) return;
  e.preventDefault();
  const at = items.indexOf(document.activeElement as HTMLElement);
  const next = e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : e.key === 'ArrowDown' ? (at + 1) % items.length : (at - 1 + items.length) % items.length;
  items[next]?.focus();
}

/** "Night 20:21": the world's own clock, to the minute. */
export function worldTime(t: number): string {
  const minutes = Math.floor((((t % 1) + 1) % 1) * 1440);
  const hh = Math.floor(minutes / 60);
  return `${hh >= 6 && hh < 19 ? 'Day' : 'Night'} ${String(hh).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

function ZoneChip() {
  const zoneId = useSessionStore((st) => st.zoneId);
  const connection = useUiStore((st) => st.connection);
  const here = useRoomState((state) => state.players.size, 0);
  const time = useRoomState((state) => (typeof state.timeOfDay === 'number' ? worldTime(seenTime(state.timeOfDay)) : ''), '');
  // arena PvP: the arena replaces the zone (the zone id is where the player returns)
  const arena = useArenaStore((st) => (st.inArena ? (st.match === null ? 'Arena' : `Arena · ${levelLabel(st.match.level)}`) : null));
  // the Dreamrift: the dream replaces the zone (the zone id is where the player wakes)
  const dreamLabel = useDreamStore((st) => (st.inDream ? (st.view === null ? 'Dreamrift' : `Dreamrift · ${stratumLabel(st.view.floor)}`) : null));
  const dreamCrew = useDreamStore((st) => (st.inDream && st.view !== null ? st.view.crew.length : 0));
  // the Giant Den: the den replaces the zone too
  const denLabel = useDenStore((st) => (st.inDen ? (st.view === null ? 'Giant Den' : `Giant Den · ${chamberLabel(st.view.chamber)}`) : null));
  const denCrew = useDenStore((st) => (st.inDen && st.view !== null ? st.view.crew.length : 0));
  const dream = dreamLabel ?? denLabel;
  const crew = dreamLabel !== null ? dreamCrew : denCrew;
  const label =
    connection === 'connected'
      ? arena !== null ? 'Connected' : dream !== null ? (crew > 1 ? `Crew of ${crew}` : 'Alone') : [time, here > 1 ? `${here} here` : ''].filter((x) => x !== '').join(' · ') || 'Connected'
      : connection === 'reconnecting' ? 'Reconnecting' : 'Offline';
  return (
    <div className={s.zone} title={`World connection: ${connection}`}>
      <span className={s.zoneName}>{arena ?? dream ?? zoneName(zoneId)}</span>
      <span className={s.zoneMeta}>
        <span className={cx(s.dot, s[connection])} aria-hidden />
        {label}
      </span>
    </div>
  );
}

/** Challenge modes: the run, beside the zone (Nuzlocke / Hardcore, and Cleared / Failed once it ended). */
function ChallengeChip() {
  const run = useSessionStore((st) => {
    const r = challengeOf(st.progression?.flags ?? []);
    return r === null ? null : `${r.mode}:${r.state}`;
  });
  if (run === null) return null;
  const [mode, state] = run.split(':') as [ChallengeMode, ChallengeState];
  const name = CHALLENGE_LABELS[mode].name;
  return (
    <span className={s.challenge} data-testid="challenge-chip">
      <Pill tone={state === 'failed' ? 'danger' : state === 'cleared' ? 'info' : 'neutral'} title={CHALLENGE_LABELS[mode].rules}>
        {state === 'active' ? name : `${name} · ${state === 'cleared' ? 'Cleared' : 'Failed'}`}
      </Pill>
    </span>
  );
}

/**
 * Verified speedruns: the server's play clock (GET /speedrun, refetched on every (re)connect), counted on locally
 * each second while it runs and the world is connected. Off unless Settings asks for it.
 */
function SpeedrunChip() {
  const on = useSettingsStore((st) => st.accessibility.speedrunTimer);
  const connected = useUiStore((st) => st.connection === 'connected');
  const [base, setBase] = useState<{ readonly ms: number; readonly running: boolean; readonly at: number } | null>(null);
  const [, tick] = useState(0);
  useEffect(() => {
    if (!on || !connected) return;
    const ctl = new AbortController();
    apiFetch('speedrun', { signal: ctl.signal })
      .then((r) => setBase({ ms: r.finishMs ?? r.playMs, running: r.finishMs === null && r.running, at: Date.now() }))
      .catch(() => undefined);
    return () => ctl.abort();
  }, [on, connected]);
  useEffect(() => {
    if (!on || base === null || !base.running || !connected) return;
    const t = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [on, base, connected]);
  if (!on || base === null) return null;
  const ms = base.running && connected ? base.ms + (Date.now() - base.at) : base.ms;
  return (
    <span className={s.speedrun} data-keep data-testid="speedrun-chip" title="Your play time in the world">
      {formatPlayMs(ms)}
    </span>
  );
}

/** Settings › Graphics › Show FPS: the world's frames in the last second (World3D publishes it once a second). */
function FpsChip() {
  const on = useSettingsStore((st) => st.graphics.showFps);
  const fps = useUiStore((st) => st.fps);
  if (!on) return null;
  return (
    <span className={s.fps} data-keep data-testid="fps-chip" title="Frames per second">
      {fps} fps
    </span>
  );
}

/** Arena PvP: the queue the player is in, anywhere (elapsed time; opens PvP; × leaves it). */
function QueueChip() {
  const kind = useArenaStore((st) => (st.status.state === 'queued' && !st.inArena ? st.status.kind : null));
  const queuedAt = useArenaStore((st) => st.queuedAt);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (kind === null) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [kind]);
  if (kind === null) return null;
  return (
    <div className={s.queue} data-keep data-testid="queuechip">
      <NavLink to="/play/pvp" className={s.queueLink} title={`Searching for a ${ARENA_KIND_LABELS[kind]} match. Open PvP`}>
        <span className={s.queueLabel}>{ARENA_KIND_LABELS[kind]}</span>
        <span className={s.queueTime}>{formatElapsed(now - queuedAt)}</span>
      </NavLink>
      <button type="button" className={s.queueLeave} aria-label="Stop searching" onClick={() => void leaveArenaQueue()}>
        <Icon name="close" size="sm" />
      </button>
    </div>
  );
}

/** The everyday panels and Menu. The pressed one lights up at once, not when its data has arrived. */
function PanelNav() {
  const counts = useNavCounts();
  const locked = useLockedPanels();
  const location = useLocation();
  const navigation = useNavigation();
  const shown = (navigation.location ?? location).pathname;
  const on = (to: string): boolean => shown === to || shown.startsWith(`${to}/`);
  // a panel stays reachable by a link even while closed: it is shown as current then, and never counts as waiting
  const rest = NAV.filter((n) => n.primary !== true && (!locked.has(n.to) || on(n.to)));
  const current = rest.find((n) => on(n.to)) ?? null;
  const menuOn = shown === MENU || current !== null;
  return (
    <nav className={s.nav} aria-label="Menus">
      {NAV_PRIMARY.filter((n) => !locked.has(n.to) || on(n.to)).map((n) => (
        // the open panel's own link starts it afresh (its filters cleared); any other returns to how it was left
        <Link key={n.to} to={on(n.to) ? n.to : panelHref(n.to)} className={cx(s.link, on(n.to) && s.active)} aria-current={on(n.to) ? 'page' : undefined}>
          <span className={s.linkInner}>
            <KeyChip action={n.action} />
            <span className={s.linkLabel}>{n.label}</span>
            <Count n={counts[n.to] ?? 0} />
          </span>
        </Link>
      ))}
      <Link to={shown === MENU ? '/play' : MENU} className={cx(s.link, menuOn && s.active)} aria-current={shown === MENU ? 'page' : undefined}>
        <span className={s.linkInner}>
          <KeyChip action="pause" />
          <span className={s.linkLabel}>Menu</span>
          <Count n={rest.reduce((sum, n) => sum + (counts[n.to] ?? 0), 0)} />
        </span>
        {current !== null && <span className="visually-hidden"> (current: {current.label})</span>}
      </Link>
    </nav>
  );
}

function Wallet() {
  const money = useSessionStore((st) => st.inventory?.money ?? 0);
  return (
    <span className={s.stat} title={`${formatMoney(money)} money`}>
      <span className={s.coin} aria-hidden />
      <span className={s.statValue}>{shortMoney(money)}</span>
      <span className="visually-hidden"> money</span>
    </span>
  );
}

/** The trainer's level and the way to the next, in the account menu. */
function TrainerLevel() {
  const level = useSessionStore((st) => st.progression?.trainerLevel ?? 1);
  const exp = useSessionStore((st) => st.progression?.trainerExp ?? 0);
  const into = level >= 100 ? 1000 : exp % 1000;
  return (
    <div className={s.badgeCase} aria-label={`Trainer level ${level}, ${into} of 1000 exp`} role="group">
      <span className={s.badgeTitle}>
        Trainer level <b className={s.badgeCount}>{level}</b>
      </span>
      <span className={s.expTrack} aria-hidden>
        <span className={s.expFill} style={cssVars({ '--p': into / 1000 })} />
      </span>
    </div>
  );
}

const NO_BADGES: readonly string[] = [];

/** The eight gym badges; earned ones come only from the session store (progressionDelta / GET /me). */
function BadgeCase() {
  const earned = useSessionStore((st) => st.progression?.badges ?? NO_BADGES);
  return (
    <div className={s.badgeCase} aria-label={`${earned.length} of 8 badges`}>
      <span className={s.badgeTitle}>
        Badges <b className={s.badgeCount}>{earned.length} / 8</b>
      </span>
      <div className={s.badgeRow}>
        {BADGE_CASE.map((b) => {
          const has = earned.includes(b.id);
          return (
            <span key={b.id} className={cx(s.badge, has && s.badgeEarned)} data-type={b.type} title={has ? b.name : `${b.name}, not earned`}>
              {b.glyph}
            </span>
          );
        })}
      </div>
    </div>
  );
}

/** Out of the game, to the log-in page: the account menu's and the main menu's. */
export function useLogout(): () => Promise<void> {
  const navigate = useNavigate();
  return async () => {
    // said on the log-in page, from what is known now: the session's stores are emptied next
    useFarewellStore.setState({ lines: farewellLines(useSessionStore.getState().zoneId, useDaycareStore.getState().view, Date.now()) });
    const refresh = getRefreshToken();
    if (refresh !== null) await apiFetch('authLogout', { body: { refresh } }).catch(() => undefined);
    endSession();
    void navigate('/login', { replace: true });
  };
}

function Account() {
  const username = useSessionStore((st) => st.profile?.username ?? '');
  const isAdmin = useSessionStore((st) => st.profile?.isAdmin ?? false);
  const locked = useLockedPanels();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(open, close, root, button);
  useEffect(() => {
    if (open) root.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
  }, [open]);
  const navigate = useNavigate();
  const go = (to: string): void => {
    setOpen(false);
    void navigate(to);
  };
  const logout = useLogout();
  return (
    <div className={s.account} ref={root}>
      <button ref={button} type="button" className={s.accountBtn} aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen((v) => !v)}>
        <span className={s.avatar} aria-hidden>
          {username.slice(0, 1).toUpperCase()}
        </span>
        <span className={s.username}>{username}</span>
        <Icon name="chevronDown" size="sm" className={s.chevron} />
      </button>
      {open && (
        <div className={s.menu} role="menu" onKeyDown={(e) => onListKeys(e, '[role="menuitem"]')}>
          <TrainerLevel />
          <BadgeCase />
          {ACCOUNT_LINKS.filter((a) => !locked.has(a.to)).map((a) => (
            <button key={a.to} type="button" role="menuitem" className={s.menuItem} onClick={() => go(a.to)}>
              <Icon name={a.icon} size="sm" />
              <span className={s.menuLabel}>{a.label}</span>
            </button>
          ))}
          <span className={s.menuRule} role="separator" />
          {isAdmin && (
            <button type="button" role="menuitem" className={s.menuItem} onClick={() => void navigate('/admin')}>
              <Icon name="shield" size="sm" />
              <span className={s.menuLabel}>Admin</span>
            </button>
          )}
          <button type="button" role="menuitem" className={s.menuItem} onClick={() => void logout()}>
            <Icon name="logout" size="sm" />
            <span className={s.menuLabel}>Log out</span>
          </button>
        </div>
      )}
    </div>
  );
}

/** Out of sight in the quiet world (state/quietHud.ts), never out of reach: the keyboard's focus or the pointer at the top edge brings it back. */
export function TopBar() {
  const shown = useQuietHud((st) => st.bar);
  const inBattle = useUiStore((st) => st.battle !== null);
  return (
    <header className={s.bar} data-testid="topbar" data-away={!shown || undefined} data-battle={inBattle || undefined}>
      <NavLink to="/play" end className={s.brand} aria-label="Back to the world">
        <span className={s.brandEdge} aria-hidden />
        <span className={s.brandSlab}>Ewamon</span>
      </NavLink>
      <ZoneChip />
      <ChallengeChip />
      <SpeedrunChip />
      <FpsChip />
      <QueueChip />
      <PanelNav />
      <div className={s.right}>
        <Wallet />
        <Account />
      </div>
    </header>
  );
}
