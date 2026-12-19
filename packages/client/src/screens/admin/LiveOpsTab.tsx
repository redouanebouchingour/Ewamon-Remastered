/**
 * The admin page's live ops (SPEC §20.9.12): a server-wide announcement (a toast in every zone room) and the open
 * rooms with their players.
 */
import { useState } from 'react';
import type { RouteResponse } from '@ewa/protocol';
import { zoneName } from '../../data/content';
import { Button } from '../../ui/Button';
import { TextField } from '../../ui/Field';
import { Modal } from '../../ui/Modal';
import l from '../layout.module.css';
import a from '../AdminScreen.module.css';
import type { IntentFetcher } from '../shared';
import s from './Admin.module.css';

type Metrics = { available: true; data: RouteResponse<'adminMetrics'> } | { available: false };

export function LiveOpsTab({ metrics, fetcher }: { readonly metrics: Metrics; readonly fetcher: IntentFetcher }) {
  const [text, setText] = useState('');
  const [confirm, setConfirm] = useState(false);
  const ok = text.trim().length > 0;

  return (
    <div className={s.liveGrid} data-testid="admin-live">
      <section className={a.card}>
        <h2 className={l.h3}>Announcement</h2>
        <p className={l.muted}>Every player in the world sees it as a toast. Players in an arena, dream or den do not.</p>
        <TextField label="Message" value={text} onChange={setText} maxLength={200} counterFrom={160} placeholder="The server restarts at 18:00." />
        <div className={l.row}>
          <Button variant="primary" icon="send" disabled={!ok} busy={fetcher.busy((p) => p.intent === 'announce')} onClick={() => setConfirm(true)}>
            Send to everyone
          </Button>
        </div>
      </section>
      <section className={a.card}>
        <h2 className={l.h3}>Rooms</h2>
        {!metrics.available ? (
          <p className={l.muted}>Metrics unavailable.</p>
        ) : metrics.data.rooms.length === 0 ? (
          <p className={l.muted}>No zone rooms are open.</p>
        ) : (
          <ul className={a.rooms}>
            {metrics.data.rooms.map((r) => (
              <li key={r.roomId} className={a.room}>
                <span className={a.username}>{zoneName(r.zoneId)}</span>
                <span className={l.caption}>shard {r.shard}</span>
                <span className={l.mono}>{r.players} online</span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <Modal
        open={confirm}
        size="sm"
        title="Send this to every player?"
        onClose={() => setConfirm(false)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirm(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                fetcher.submit({ intent: 'announce', text: text.trim() });
                setConfirm(false);
                setText('');
              }}
            >
              Send
            </Button>
          </>
        }
      >
        <p className={l.body}>Announcement: {text.trim()}</p>
      </Modal>
    </div>
  );
}
