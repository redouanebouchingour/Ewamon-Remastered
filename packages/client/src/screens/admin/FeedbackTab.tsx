/** The admin page's feedback (`GET /admin/feedback`): what players wrote, and the faults the game had in their browsers, with how often. */
import type { FaultKind, FeedbackKind, RouteResponse } from '@ewa/protocol';
import { zoneName } from '../../data/content';
import { Button } from '../../ui/Button';
import { EmptyState } from '../../ui/EmptyState';
import { Pill } from '../../ui/Pill';
import a from '../AdminScreen.module.css';
import l from '../layout.module.css';
import { relativeTime } from '../shared';
import type { IntentFetcher } from '../shared';
import s from './Admin.module.css';

type Loaded = { available: true; data: RouteResponse<'adminFeedback'> } | { available: false };

const NOTE: Readonly<Record<FeedbackKind, string>> = { bug: 'Broken', idea: 'Idea', other: 'Other' };
const FAULT: Readonly<Record<FaultKind, string>> = { error: 'Error', promise: 'Promise', render: 'Page', gpu: 'Graphics chip' };

export function FeedbackTab({ feedback, fetcher }: { readonly feedback: Loaded; readonly fetcher: IntentFetcher }) {
  if (!feedback.available) return <EmptyState icon="info" tone="unavailable" title="Feedback is not live yet" hint="It arrives with the next version of the server." />;
  const { notes, faults } = feedback.data;
  return (
    <div className={s.reports} data-testid="admin-feedback">
      <h2 className={l.h3}>From players ({notes.length})</h2>
      {notes.length === 0 && <p className={l.muted}>Nothing open.</p>}
      {notes.map((n) => (
        <section key={n.id} className={a.card} aria-label={`Note from ${n.username}`}>
          <div className={l.rowBetween}>
            <div className={l.row}>
              <h3 className={l.h3}>{n.username}</h3>
              <Pill>{NOTE[n.kind]}</Pill>
            </div>
            <span className={l.caption}>{relativeTime(n.at)}</span>
          </div>
          <p className={l.body}>{n.text}</p>
          <p className={l.caption}>{[n.context.page, n.context.zoneId === null ? null : zoneName(n.context.zoneId), n.context.browser, n.context.quality, n.context.build].filter((x) => x !== null).join(' · ')}</p>
          <div className={l.row}>
            <Button variant="ghost" onClick={() => fetcher.submit({ intent: 'closeFeedback', what: 'note', id: n.id })}>
              Done
            </Button>
          </div>
        </section>
      ))}
      <h2 className={l.h3}>Faults in the game ({faults.length})</h2>
      {faults.length === 0 && <p className={l.muted}>None in the last 90 days.</p>}
      {faults.map((f) => (
        <section key={f.id} className={a.card} aria-label={f.message}>
          <div className={l.rowBetween}>
            <div className={l.row}>
              <Pill tone={f.count > 9 ? 'danger' : 'warn'}>{f.count === 1 ? 'Once' : `${f.count} times`}</Pill>
              <Pill>{FAULT[f.kind]}</Pill>
            </div>
            <span className={l.caption}>
              last {relativeTime(f.lastAt)}, first {relativeTime(f.firstAt)}
            </span>
          </div>
          <p className={l.body}>{f.message}</p>
          <p className={l.caption}>{[f.page, f.browser, f.build].join(' · ')}</p>
          {f.stack !== '' && <pre className={s.reportLines}>{f.stack}</pre>}
          <div className={l.row}>
            <Button variant="ghost" onClick={() => fetcher.submit({ intent: 'closeFeedback', what: 'crash', id: f.id })}>
              Repaired
            </Button>
          </div>
        </section>
      ))}
    </div>
  );
}
