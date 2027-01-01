/**
 * `/admin` (SPEC §20.9.12). Not a /play child: no canvas; admins work from a plain page. Stats cards (total, banned,
 * online, rooms, heap) over four tabs (`?tab=`):
 * - Players: the search Table (`?q=&page=`); a row opens the inspector (`?player=<id>`) with the player's save and
 *   the actions on them (give a creature or items, story jump, kick, ban / unban).
 * - Reports: who was reported, with what was said; mute, remove their texts, ban, close.
 * - Feedback: what players wrote, and the faults of the game in their browsers.
 * - Visitors: who came from where, and how far they got.
 * - Audit log: `audit_log` newest first, filtered by action and player.
 * - Live ops: a server-wide announcement and the open rooms.
 * Every save-changing action asks first and is written to the audit log. 403 / non-admin: redirect('/play') in the
 * loader. A server without `/admin/stats` or `/admin/players` (404) renders a "not live yet" card.
 */
import { useState } from 'react';
import { Link, useLoaderData, useNavigation, useSearchParams } from 'react-router';
import type { AdminTab, adminLoader } from '../app/loaders';
import { NotificationHost } from '../app/NotificationHost';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { TextField } from '../ui/Field';
import { Icon } from '../ui/Icon';
import { Modal } from '../ui/Modal';
import { Pill } from '../ui/Pill';
import { Skeleton } from '../ui/Skeleton';
import { Table } from '../ui/Table';
import { Tabs } from '../ui/Tabs';
import s from './AdminScreen.module.css';
import l from './layout.module.css';
import { relativeTime, useIntent } from './shared';
import { ArrivalsTab } from './admin/ArrivalsTab';
import { AuditTab } from './admin/AuditTab';
import { FeedbackTab } from './admin/FeedbackTab';
import { LiveOpsTab } from './admin/LiveOpsTab';
import { PlayerInspector } from './admin/PlayerInspector';
import { ReportsTab } from './admin/ReportsTab';

type PlayerRow = { readonly username: string; readonly email: string; readonly isAdmin: boolean; readonly bannedAt: string | null; readonly banReason: string | null; readonly lastSeenAt: string; readonly id: string };

const TABS: readonly { readonly key: AdminTab; readonly label: string }[] = [
  { key: 'players', label: 'Players' },
  { key: 'reports', label: 'Reports' },
  { key: 'feedback', label: 'Feedback' },
  { key: 'arrivals', label: 'Visitors' },
  { key: 'audit', label: 'Audit log' },
  { key: 'live', label: 'Live ops' },
];

function Stat({ label, value, tone }: { readonly label: string; readonly value: string | number; readonly tone?: 'danger' | 'accent' }) {
  return (
    <div className={s.stat}>
      <span className={l.kvLabel}>{label}</span>
      <span className={tone === 'danger' ? s.statDanger : tone === 'accent' ? s.statAccent : s.statValue}>{value}</span>
    </div>
  );
}

export function AdminScreen() {
  const { tab, q, stats, players, metrics, playerId, player, audit, log, reports, feedback, arrivals } = useLoaderData<typeof adminLoader>();
  const navigation = useNavigation();
  const [params, setParams] = useSearchParams();
  const fetcher = useIntent('/admin');
  const [search, setSearch] = useState(q);
  const [target, setTarget] = useState<{ readonly username: string; readonly ban: boolean } | null>(null);
  const [manualName, setManualName] = useState('');
  const [reason, setReason] = useState('');
  const loading = navigation.state === 'loading';
  const inspected = player !== null && player.available ? player.data : null;

  const submitModeration = (): void => {
    if (target === null || reason.trim().length === 0) return;
    fetcher.submit({ intent: target.ban ? 'ban' : 'unban', username: target.username, reason: reason.trim() });
    setTarget(null);
    setReason('');
  };
  /** Players-tab params with one change: the search and page stay when the inspector opens or closes. */
  const withPlayer = (id: string | null): void => {
    const next = new URLSearchParams(params);
    next.delete('tab');
    if (id === null) next.delete('player');
    else next.set('player', id);
    setParams(next);
  };

  return (
    <div className={s.page} data-testid="admin">
      <header className={s.header}>
        <div className={l.row}>
          <span className={s.mark} aria-hidden>
            <Icon name="shield" size="sm" />
          </span>
          <h1 className={s.title}>Admin</h1>
        </div>
        <Link to="/play" className={s.back}>
          <Icon name="chevronLeft" size="sm" /> Back to world
        </Link>
      </header>

      <main className={s.main}>
        <section className={s.stats} aria-label="Player stats">
          {stats.available ? (
            <>
              <Stat label="Players" value={stats.data.total} />
              <Stat label="Banned" value={stats.data.banned} tone="danger" />
              <Stat label="Online" value={stats.data.online} tone="accent" />
            </>
          ) : (
            <div className={s.statsNote}>Player totals arrive with the server's admin update (GET /admin/stats is not live yet).</div>
          )}
          {metrics.available && (
            <>
              <Stat label="Rooms" value={metrics.data.rooms.length} />
              <Stat label="Heap" value={`${Math.round(metrics.data.heapMb)} MB`} />
              {metrics.data.door !== undefined && metrics.data.door.max > 0 && (
                <>
                  <Stat label="In line" value={metrics.data.door.waiting} />
                  <Stat label="Server busy" value={`${Math.round(metrics.data.door.busy * 100)} %`} {...(metrics.data.door.shut ? { tone: 'danger' as const } : {})} />
                </>
              )}
            </>
          )}
        </section>

        <Tabs<AdminTab> label="Admin sections" tabs={TABS} value={tab} onChange={(k) => setParams(k === 'players' ? {} : { tab: k })} />

        {tab === 'reports' && <ReportsTab reports={reports} fetcher={fetcher} onBan={(username) => setTarget({ username, ban: true })} />}
        {tab === 'feedback' && <FeedbackTab feedback={feedback} fetcher={fetcher} />}
        {tab === 'arrivals' && <ArrivalsTab arrivals={arrivals} />}
        {tab === 'audit' && <AuditTab log={log} filters={audit} />}
        {tab === 'live' && <LiveOpsTab metrics={metrics} fetcher={fetcher} />}
        {tab === 'players' && (
          <div className={inspected !== null ? s.gridInspect : s.grid}>
            <section className={s.card}>
              <div className={l.rowBetween}>
                <h2 className={l.h3}>Players</h2>
                <form
                  className={s.searchRow}
                  onSubmit={(e) => {
                    e.preventDefault();
                    setParams(search.trim().length > 0 ? { q: search.trim() } : {});
                  }}
                >
                  <TextField label="Search players" hideLabel icon="search" type="search" placeholder="Username" value={search} onChange={setSearch} maxLength={20} />
                  <Button type="submit">Search</Button>
                </form>
              </div>
              {!players.available ? (
                <EmptyState icon="search" tone="unavailable" title="Player search is not live yet" hint="Use Ban / Unban by username on the right in the meantime." />
              ) : loading ? (
                <Skeleton shape="table" count={6} />
              ) : (
                <Table<PlayerRow>
                  caption="Players"
                  onRowClick={(p) => withPlayer(p.id === playerId ? null : p.id)}
                  selectedKey={playerId}
                  columns={[
                    {
                      key: 'user',
                      header: 'Player',
                      render: (p) => (
                        <span className={l.stack}>
                          <span className={s.username}>
                            {p.username} {p.isAdmin && <Pill tone="info">admin</Pill>}
                          </span>
                          <span className={l.caption}>{p.email}</span>
                        </span>
                      ),
                    },
                    { key: 'seen', header: 'Last seen', width: 130, render: (p) => <span className={l.caption}>{relativeTime(p.lastSeenAt)}</span> },
                    {
                      key: 'status',
                      header: 'Status',
                      width: 110,
                      render: (p) =>
                        p.bannedAt !== null ? (
                          <span title={p.banReason ?? ''}>
                            <Pill tone="danger">Banned</Pill>
                          </span>
                        ) : (
                          <Pill>Active</Pill>
                        ),
                    },
                  ]}
                  rows={players.data.rows}
                  rowKey={(p) => p.id}
                  empty={<EmptyState icon="search" title="No players match." hint="Try a shorter username." />}
                />
              )}
            </section>

            {inspected !== null ? (
              <section className={s.card}>
                <PlayerInspector detail={inspected} fetcher={fetcher} onBan={(ban) => setTarget({ username: inspected.player.username, ban })} onClose={() => withPlayer(null)} />
              </section>
            ) : (
              <aside className={s.side}>
                {playerId !== null && <EmptyState icon="user" title="That player was not found." hint="The link may be stale." />}
                <section className={s.card}>
                  <h2 className={l.h3}>Ban or unban</h2>
                  <p className={l.muted}>Every action needs a reason and is written to the audit log. Click a player for everything else.</p>
                  <TextField label="Username" value={manualName} onChange={setManualName} maxLength={20} />
                  <div className={l.row}>
                    <Button variant="danger" disabled={manualName.trim().length < 3} onClick={() => setTarget({ username: manualName.trim(), ban: true })}>
                      Ban
                    </Button>
                    <Button disabled={manualName.trim().length < 3} onClick={() => setTarget({ username: manualName.trim(), ban: false })}>
                      Unban
                    </Button>
                  </div>
                </section>
              </aside>
            )}
          </div>
        )}
      </main>

      <Modal
        open={target !== null}
        size="sm"
        title={target === null ? '' : `${target.ban ? 'Ban' : 'Unban'} ${target.username}?`}
        onClose={() => setTarget(null)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setTarget(null)}>
              Cancel
            </Button>
            <Button variant={target?.ban === true ? 'danger' : 'primary'} disabled={reason.trim().length === 0} busy={fetcher.busy()} onClick={submitModeration}>
              {target?.ban === true ? 'Ban player' : 'Unban player'}
            </Button>
          </>
        }
      >
        <TextField label="Reason" value={reason} onChange={setReason} maxLength={200} counterFrom={160} autoFocus hint="1 to 200 characters." />
      </Modal>
      <NotificationHost />
    </div>
  );
}
