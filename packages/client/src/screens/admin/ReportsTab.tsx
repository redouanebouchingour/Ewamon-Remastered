/**
 * The admin page's reports (`GET /admin/reports`): the trainer most people pointed at first. Each shows what the server
 * saw when it came in (their texts, their last lines, the messages between the two) and what can be done from here: a
 * mute, taking their texts down, a ban, or closing it. Everything is written to the audit log.
 */
import type { RouteResponse } from '@ewa/protocol';
import { zoneName } from '../../data/content';
import { Button } from '../../ui/Button';
import { EmptyState } from '../../ui/EmptyState';
import { Pill } from '../../ui/Pill';
import a from '../AdminScreen.module.css';
import l from '../layout.module.css';
import { relativeTime } from '../shared';
import type { IntentFetcher } from '../shared';
import s from './Admin.module.css';

type Reports = { available: true; data: RouteResponse<'adminReports'> } | { available: false };
type Report = RouteResponse<'adminReports'>['reports'][number];

const KIND: Readonly<Record<Report['kind'], string>> = { chat: 'World chat', messages: 'Messages', name: 'A name or text', cheating: 'Cheating', other: 'Something else' };
/** minutes, as the buttons say them */
const MUTES: readonly (readonly [string, number])[] = [
  ['Mute 1 hour', 60],
  ['Mute 1 day', 1_440],
  ['Mute 7 days', 10_080],
];

function Texts({ r }: { readonly r: Report }) {
  const c = r.context;
  const rows: readonly (readonly [string, string])[] = [
    ['Motto', c.motto],
    ['Nicknames', c.nicknames.join(', ')],
    ['Camp', c.camp ?? ''],
    ['Guild', c.guild === null ? '' : `${c.guild.name} [${c.guild.tag}]${c.guild.motd !== '' ? `: ${c.guild.motd}` : ''}`],
    ['Where', c.zoneId === null ? '' : zoneName(c.zoneId)],
  ];
  return (
    <dl className={s.reportTexts}>
      {rows
        .filter(([, v]) => v !== '')
        .map(([k, v]) => (
          <div key={k} className={s.reportText}>
            <dt className={l.caption}>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
    </dl>
  );
}

export function ReportsTab({ reports, fetcher, onBan }: { readonly reports: Reports; readonly fetcher: IntentFetcher; readonly onBan: (username: string) => void }) {
  if (!reports.available) return <EmptyState icon="shield" tone="unavailable" title="Reports are not live yet" hint="They come with the next version of the server." />;
  if (reports.data.reports.length === 0) return <EmptyState icon="shield" title="Nobody was reported." hint="New reports appear here." />;
  return (
    <div className={s.reports} data-testid="admin-reports">
      {reports.data.reports.map((r) => (
        <section key={r.id} className={a.card} aria-label={`Report on ${r.target}`}>
          <div className={l.rowBetween}>
            <div className={l.row}>
              <h2 className={l.h3}>{r.target}</h2>
              <Pill>{KIND[r.kind]}</Pill>
              {r.others > 1 && <Pill tone="warn">{r.others} reports</Pill>}
              {r.mutedUntil !== null && <Pill tone="danger">Muted</Pill>}
            </div>
            <span className={l.caption}>
              by {r.reporter}, {relativeTime(r.at)}
            </span>
          </div>
          {r.note !== '' && <p className={l.body}>“{r.note}”</p>}
          <Texts r={r} />
          {r.context.chat.length > 0 && (
            <ul className={s.reportLines} aria-label={`What ${r.target} said`}>
              {r.context.chat.map((m, i) => (
                <li key={i}>{m.text}</li>
              ))}
            </ul>
          )}
          {r.context.dms.length > 0 && (
            <ul className={s.reportLines} aria-label="Messages between the two">
              {r.context.dms.map((m, i) => (
                <li key={i}>
                  <span className={l.caption}>{m.mine ? r.reporter : r.target}</span> {m.text}
                </li>
              ))}
            </ul>
          )}
          <div className={l.row}>
            {r.mutedUntil !== null ? (
              <Button onClick={() => fetcher.submit({ intent: 'mute', username: r.target, minutes: 0 })}>Unmute</Button>
            ) : (
              MUTES.map(([label, minutes]) => (
                <Button key={minutes} onClick={() => fetcher.submit({ intent: 'mute', username: r.target, minutes })}>
                  {label}
                </Button>
              ))
            )}
            <Button onClick={() => fetcher.submit({ intent: 'clean', username: r.target })}>Remove their texts</Button>
            <Button variant="danger" onClick={() => onBan(r.target)}>
              Ban
            </Button>
            <Button variant="ghost" onClick={() => fetcher.submit({ intent: 'closeReport', id: r.id, all: r.others > 1 })}>
              {r.others > 1 ? 'Close all' : 'Close'}
            </Button>
          </div>
        </section>
      ))}
    </div>
  );
}
