/** The admin page's visitors (`GET /admin/arrivals`): who came from where, and how many of them signed up, fought and came back. */
import { useState } from 'react';
import type { ArrivalSource, RouteResponse } from '@ewa/protocol';
import { EmptyState } from '../../ui/EmptyState';
import { Table } from '../../ui/Table';
import { Tabs } from '../../ui/Tabs';
import l from '../layout.module.css';
import s from './Admin.module.css';

type Loaded = { available: true; data: RouteResponse<'adminArrivals'> } | { available: false };
type Row = RouteResponse<'adminArrivals'>['rows'][number];
type Steps = Pick<Row, 'visits' | 'signups' | 'battled' | 'nextDay' | 'weekLater'>;
type Span = '7' | '30' | '90';

const NAME: Readonly<Record<ArrivalSource, string>> = {
  tiktok: 'TikTok', instagram: 'Instagram', youtube: 'YouTube', facebook: 'Facebook', reddit: 'Reddit', discord: 'Discord', x: 'X', bluesky: 'Bluesky',
  creator: 'Creators', search: 'Search engines', other: 'Other sites', direct: 'Typed the address',
};
const SPANS: readonly { readonly key: Span; readonly label: string }[] = [
  { key: '7', label: '7 days' },
  { key: '30', label: '30 days' },
  { key: '90', label: '90 days' },
];
const NOTHING: Steps = { visits: 0, signups: 0, battled: 0, nextDay: 0, weekLater: 0 };

const add = (a: Steps, b: Steps): Steps => ({ visits: a.visits + b.visits, signups: a.signups + b.signups, battled: a.battled + b.battled, nextDay: a.nextDay + b.nextDay, weekLater: a.weekLater + b.weekLater });

/** The rows of the last `days` days (today is one of them) as one row per source, the most visited first. */
export function perSource(rows: readonly Row[], days: number, now: number): readonly (Steps & { readonly source: ArrivalSource })[] {
  const first = new Date(now - (days - 1) * 86_400_000).toISOString().slice(0, 10);
  const sums = new Map<ArrivalSource, Steps>();
  for (const r of rows) if (r.day >= first) sums.set(r.source, add(sums.get(r.source) ?? NOTHING, r));
  return [...sums].map(([source, n]) => ({ source, ...n })).sort((a, b) => b.visits - a.visits || b.signups - a.signups);
}

/** "12 (40 %)": of those who signed up. */
const share = (n: number, of: number): string => (of === 0 ? String(n) : `${n} (${Math.round((n / of) * 100)} %)`);

export function ArrivalsTab({ arrivals }: { readonly arrivals: Loaded }) {
  const [span, setSpan] = useState<Span>('30');
  if (!arrivals.available) return <EmptyState icon="info" tone="unavailable" title="Visitors are not counted yet" hint="It arrives with the next version of the server." />;
  const rows = perSource(arrivals.data.rows, Number(span), Date.now());
  const all = rows.reduce<Steps>(add, NOTHING);
  return (
    <div className={s.reports} data-testid="admin-arrivals">
      <Tabs<Span> label="Time" tabs={SPANS} value={span} onChange={setSpan} />
      <Table<Steps & { readonly source: ArrivalSource | null }>
        caption="Where people came from"
        rows={rows.length > 1 ? [...rows, { source: null, ...all }] : rows}
        rowKey={(r) => r.source ?? 'all'}
        empty={<p className={l.muted}>Nobody came by in these days.</p>}
        columns={[
          { key: 'source', header: 'From', render: (r) => (r.source === null ? 'Everybody' : NAME[r.source]) },
          { key: 'visits', header: 'Visits', width: 90, align: 'end', render: (r) => r.visits },
          { key: 'signups', header: 'Signed up', width: 130, align: 'end', render: (r) => share(r.signups, r.visits) },
          { key: 'battled', header: 'First battle', width: 130, align: 'end', render: (r) => share(r.battled, r.signups) },
          { key: 'nextDay', header: 'Back the next day', width: 160, align: 'end', render: (r) => share(r.nextDay, r.signups) },
          { key: 'weekLater', header: 'Back a week later', width: 160, align: 'end', render: (r) => share(r.weekLater, r.signups) },
        ]}
      />
      <p className={l.caption}>A visit is somebody without an account opening the site; whoever goes on in another browser counts twice. The last three are counted on the day of the sign-up, so the newest days are still filling up. A week later is day 7 to 13.</p>
      <p className={l.caption}>Links that say where they stand: ewamon.com/?from=tt (TikTok), ig (Instagram), yt (YouTube), fb (Facebook), rd (Reddit), dc (Discord), x, bs (Bluesky), cr (a creator).</p>
    </div>
  );
}
