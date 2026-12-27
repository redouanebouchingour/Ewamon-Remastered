/**
 * `/play/menu` (Esc in the world, or Menu in the top bar): every panel at once in five groups. Arrow keys walk the
 * grid, Enter opens, Esc goes back to the world; each entry shows its own hotkey and what waits there.
 */
import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { Link } from 'react-router';
import { KeyChip, NAV, NAV_GROUPS, useLockedPanels, useLogout, useNavCounts } from '../app/TopBar';
import { zoneName } from '../data/content';
import { hasShop, nearestShop } from '../guide/zones';
import { KeyCap } from '../pad/KeyCap';
import { openPhotoMode } from '../photo/state';
import { panelHref } from '../state/panelMemory';
import { useSessionStore } from '../state/session';
import type { InputAction } from '../state/settings';
import { touchView, useTouchView } from '../touch/device';
import { Icon } from '../ui/Icon';
import { Panel } from '../ui/Panel';
import { cx } from '../ui/cx';
import { FeedbackDialog } from '../world/FeedbackDialog';
import s from './MainMenu.module.css';
import { useClosePanel } from './shared';

/** One short live line under an entry; most have none. */
function useNotes(): Readonly<Record<string, string>> {
  const party = useSessionStore((st) => st.inventory?.party.length ?? 0);
  const fainted = useSessionStore((st) => st.inventory?.party.filter((c) => c.hp <= 0).length ?? 0);
  const box = useSessionStore((st) => st.inventory?.box.length ?? 0);
  const level = useSessionStore((st) => st.progression?.trainerLevel ?? 1);
  const badges = useSessionStore((st) => st.progression?.badges.length ?? 0);
  const { touch } = useTouchView();
  // GET /me does not carry the dex: nothing to say until it has loaded once
  const caught = useSessionStore((st) => (st.progression?.dexResearch === undefined ? null : st.progression.dexCaught.length));
  return {
    '/play/party': fainted > 0 ? `${fainted} fainted` : `${party} of 6`,
    '/play/box': `${box} stored`,
    // where there is no top bar this is the way to them: Profile has both in full
    ...(touch ? { '/play/profile': `Level ${level}, ${badges} of 8 badges` } : {}),
    ...(caught !== null ? { '/play/dex': `${caught} caught` } : {}),
  };
}

/** The entry `key` leads to from `at` in columns of entries: up/down wrap in the column, left/right keep the row. */
export function menuStep(cols: readonly number[], at: readonly [number, number], key: string): readonly [number, number] | null {
  const [c, r] = at;
  const rows = cols[c] ?? 0;
  if (rows === 0) return null;
  if (key === 'ArrowDown') return [c, (r + 1) % rows];
  if (key === 'ArrowUp') return [c, (r - 1 + rows) % rows];
  if (key === 'ArrowRight' || key === 'ArrowLeft') {
    const to = (c + (key === 'ArrowRight' ? 1 : -1) + cols.length) % cols.length;
    return [to, Math.min(r, (cols[to] ?? 1) - 1)];
  }
  return null;
}

/** What a trainer past the first badge finds here and no longer over the world. The emote wheel's G is no binding. */
const WORLD_KEYS: readonly (readonly [InputAction, string])[] = [
  ['chat', 'Chat'],
  ['buddyTalk', 'Talk to your lead'],
  ['fieldPower', 'Field power'],
  ['bike', 'Bicycle'],
  ['viewMode', 'Camera'],
];

const NO_BADGES: readonly string[] = [];

/** The entries that are no panels, last in their groups: photo mode, Write to us and Log out. */
const PHOTO_GROUP = 'adventure';
const LEAVE_GROUP = 'system';
const extra = (group: string): number => (group === PHOTO_GROUP ? 1 : group === LEAVE_GROUP ? 2 : 0);

/** Log out stands forgotten again after this long (ms). */
const LEAVE_MS = 5000;

/** Log out, on the second press: it lies right under Settings, and a password is a nuisance to type on a phone. */
function LogOut({ at }: { readonly at: string }) {
  const logout = useLogout();
  const [sure, setSure] = useState(false);
  useEffect(() => {
    if (!sure) return;
    const t = setTimeout(() => setSure(false), LEAVE_MS);
    return () => clearTimeout(t);
  }, [sure]);
  return (
    <button type="button" className={s.entry} data-at={at} onClick={() => (sure ? void logout() : setSure(true))}>
      <Icon name="logout" />
      <span className={s.text}>
        <span className={s.label}>Log out</span>
        <span className={s.note} role="status">{sure ? 'Press again to leave' : ''}</span>
      </span>
    </button>
  );
}

export function MainMenu() {
  const close = useClosePanel();
  const counts = useNavCounts();
  const notes = useNotes();
  const zoneId = useSessionStore((st) => st.zoneId);
  const badges = useSessionStore((st) => st.progression?.badges ?? NO_BADGES);
  const shopAt = zoneId === null || hasShop(zoneId) ? undefined : nearestShop(zoneId, badges);
  const grid = useRef<HTMLDivElement>(null);
  const [writing, setWriting] = useState(false);
  const locked = useLockedPanels();
  const groups = NAV_GROUPS.map((g) => ({ ...g, items: NAV.filter((n) => n.group === g.key && !locked.has(n.to)) })).filter((g) => g.items.length > 0);
  const soon = [...locked.values()][0];

  // by finger there is nothing to walk with the arrows, and no entry stands out as chosen
  useEffect(() => {
    if (!touchView().touch) grid.current?.querySelector<HTMLElement>('a')?.focus();
  }, []);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>): void => {
    const pos = (e.target as HTMLElement).closest<HTMLElement>('[data-at]')?.dataset['at']?.split(',').map(Number);
    if (pos === undefined) return;
    const to = menuStep(groups.map((g) => g.items.length + extra(g.key)), [pos[0] ?? 0, pos[1] ?? 0], e.key);
    if (to === null) return;
    e.preventDefault();
    grid.current?.querySelector<HTMLElement>(`[data-at="${to[0]},${to[1]}"]`)?.focus();
  };

  return (
    <Panel title="Menu" eyebrow={zoneName(zoneId)} onClose={close}>
      <div ref={grid} className={s.grid} onKeyDown={onKeyDown}>
        {groups.map((g, c) => (
          <section key={g.key} className={cx(s.group, g.key === PHOTO_GROUP && s.longest)} aria-label={g.label}>
            <h3 className={s.heading}>{g.label}</h3>
            <ul className={s.list}>
              {g.items.map((n, r) => {
                if (n.to === '/play/shop' && shopAt !== undefined) {
                  // no shop in this zone: the entry stays, says where one is, and opens nothing
                  const why = shopAt === null ? 'Not here' : `Nearest in ${zoneName(shopAt.zoneId)}`;
                  return (
                    <li key={n.to}>
                      <button type="button" className={cx(s.entry, s.closed)} data-at={`${c},${r}`} aria-disabled="true" aria-label={`${n.label}. There is no shop here. ${why}.`}>
                        <Icon name={n.icon} />
                        <span className={s.text}>
                          <span className={s.label}>{n.label}</span>
                          <span className={s.note}>{why}</span>
                        </span>
                      </button>
                    </li>
                  );
                }
                const count = counts[n.to] ?? 0;
                return (
                  <li key={n.to}>
                    <Link to={panelHref(n.to)} className={s.entry} data-at={`${c},${r}`}>
                      <Icon name={n.icon} />
                      <span className={s.text}>
                        <span className={s.label}>{n.label}</span>
                        {notes[n.to] !== undefined && <span className={s.note}>{notes[n.to]}</span>}
                      </span>
                      {count > 0 && (
                        <span className={s.count} aria-label={`${count} new`}>
                          {count > 99 ? '99+' : count}
                        </span>
                      )}
                      <KeyChip action={n.action} />
                    </Link>
                  </li>
                );
              })}
              {g.key === PHOTO_GROUP && (
                <li>
                  <button type="button" className={s.entry} data-at={`${c},${g.items.length}`} onClick={openPhotoMode}>
                    <Icon name="camera" />
                    <span className={s.text}>
                      <span className={s.label}>Photo mode</span>
                    </span>
                    <KeyChip action="photoMode" />
                  </button>
                </li>
              )}
              {g.key === LEAVE_GROUP && (
                <>
                  <li>
                    <button type="button" className={s.entry} data-at={`${c},${g.items.length}`} onClick={() => setWriting(true)}>
                      <Icon name="send" />
                      <span className={s.text}>
                        <span className={s.label}>Write to us</span>
                      </span>
                    </button>
                  </li>
                  <li>
                    <LogOut at={`${c},${g.items.length + 1}`} />
                  </li>
                </>
              )}
            </ul>
          </section>
        ))}
      </div>
      <ul className={s.keys} aria-label="Keys in the world" data-testid="menu-keys">
        {WORLD_KEYS.map(([action, text]) => (
          <li key={action}>
            <KeyChip action={action} /> {text}
          </li>
        ))}
        <li>
          <kbd className={s.fixedKey}>
            <KeyCap k="G" pad="left" />
          </kbd>
          Emotes
        </li>
      </ul>
      {writing && <FeedbackDialog onClose={() => setWriting(false)} />}
      {soon !== undefined && (
        <p className={s.soon}>
          {locked.size} more {locked.size === 1 ? 'opens' : 'open'} as you travel. Next: <b>{soon.label}</b>, {soon.how}.
        </p>
      )}
    </Panel>
  );
}
