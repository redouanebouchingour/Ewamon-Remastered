/**
 * The admin page's audit log (SPEC §20.9.12): `audit_log` newest first, 100 a page, filtered by action and by player
 * (actor or subject). `?action=&who=&before=`; "Older" follows the server's id cursor.
 */
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import type { RouteResponse } from '@ewa/protocol';
import { Button } from '../../ui/Button';
import { EmptyState } from '../../ui/EmptyState';
import { Select, TextField } from '../../ui/Field';
import { Pill } from '../../ui/Pill';
import { Table } from '../../ui/Table';
import l from '../layout.module.css';
import { relativeTime } from '../shared';
import s from './Admin.module.css';

type AuditRow = RouteResponse<'adminAudit'>['rows'][number];

/** The actions worth a filter; the field takes any other. */
const ACTIONS = ['', 'admin.ban', 'admin.unban', 'admin.kick', 'admin.mute', 'admin.clean', 'admin.report.close', 'social.report', 'admin.grantCreature', 'admin.grantItem', 'admin.story', 'admin.announce', 'dev.grantCreature', 'dev.grantItem'] as const;

function tone(action: string): 'danger' | 'warn' | 'info' | 'neutral' {
  if (action === 'admin.ban' || action === 'admin.story') return 'danger';
  if (action === 'admin.kick' || action.startsWith('dev.')) return 'warn';
  if (action.startsWith('admin.')) return 'info';
  return 'neutral';
}

function who(id: string | null, name: string | null): string {
  if (name !== null) return name;
  if (id === null) return 'system';
  return id.length > 12 ? `${id.slice(0, 8)}...` : id;
}

export function AuditTab({ log, filters }: { readonly log: { available: true; data: RouteResponse<'adminAudit'> } | { available: false }; readonly filters: { readonly action: string; readonly who: string; readonly before: number | null } }) {
  const [, setParams] = useSearchParams();
  const [action, setAction] = useState(filters.action);
  const [player, setPlayer] = useState(filters.who);
  const apply = (next: { action: string; who: string }): void => {
    const p: Record<string, string> = { tab: 'audit' };
    if (next.action.trim().length > 0) p['action'] = next.action.trim();
    if (next.who.trim().length > 0) p['who'] = next.who.trim().toLowerCase();
    setParams(p);
  };
  const known = (ACTIONS as readonly string[]).includes(action);

  return (
    <section className={s.inspector} aria-label="Audit log" data-testid="admin-audit">
      <form
        className={s.filters}
        onSubmit={(e) => {
          e.preventDefault();
          apply({ action, who: player });
        }}
      >
        <Select
          label="Action"
          value={known ? action : ''}
          options={ACTIONS.map((a) => ({ value: a, label: a === '' ? 'Every action' : a }))}
          onChange={(v) => {
            setAction(v);
            apply({ action: v, who: player });
          }}
        />
        <TextField label="Player" icon="user" placeholder="Username" value={player} onChange={setPlayer} maxLength={20} />
        <Button type="submit">Filter</Button>
        {(filters.action !== '' || filters.who !== '' || filters.before !== null) && (
          <Button
            variant="ghost"
            onClick={() => {
              setAction('');
              setPlayer('');
              apply({ action: '', who: '' });
            }}
          >
            Clear
          </Button>
        )}
      </form>
      {!log.available ? (
        <EmptyState icon="clock" tone="unavailable" title="The audit log is not live on this server yet" />
      ) : (
        <>
          <Table<AuditRow>
            caption="Audit log"
            columns={[
              { key: 'at', header: 'When', width: 120, render: (r) => <span className={l.caption} title={r.at}>{relativeTime(r.at)}</span> },
              { key: 'action', header: 'Action', width: 190, render: (r) => <Pill tone={tone(r.action)}>{r.action}</Pill> },
              { key: 'actor', header: 'By', width: 150, render: (r) => <span className={l.mono}>{who(r.actorId, r.actorName)}</span> },
              { key: 'subject', header: 'Player', width: 150, render: (r) => <span className={l.mono}>{r.subject === null ? '-' : who(r.subject, r.subjectName)}</span> },
              {
                key: 'detail',
                header: 'Detail',
                render: (r) =>
                  Object.keys(r.detail).length === 0 ? (
                    <span className={l.caption}>-</span>
                  ) : (
                    <details className={s.detail}>
                      <summary>{Object.keys(r.detail).join(', ')}</summary>
                      <pre>{JSON.stringify(r.detail, null, 2)}</pre>
                    </details>
                  ),
              },
            ]}
            rows={log.data.rows}
            rowKey={(r) => String(r.id)}
            empty={<EmptyState icon="clock" title="Nothing logged." hint="Try another action or player." />}
          />
          <div className={s.pager}>
            {filters.before !== null && (
              <Link className={l.caption} to={`?${new URLSearchParams({ tab: 'audit', ...(filters.action !== '' ? { action: filters.action } : {}), ...(filters.who !== '' ? { who: filters.who } : {}) }).toString()}`}>
                Newest
              </Link>
            )}
            {log.data.next !== null && (
              <Link
                className={l.caption}
                to={`?${new URLSearchParams({ tab: 'audit', ...(filters.action !== '' ? { action: filters.action } : {}), ...(filters.who !== '' ? { who: filters.who } : {}), before: String(log.data.next) }).toString()}`}
              >
                Older
              </Link>
            )}
          </div>
        </>
      )}
    </section>
  );
}
