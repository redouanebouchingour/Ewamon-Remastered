/**
 * The admin page's live ops (SPEC §20.9.12): a server-wide announcement (a toast in every zone room), the door (who is in,
 * who waits, whether the server is out of breath) and the open rooms with their players and their slowest tick. Read again
 * every fifteen seconds while the tab is open.
 */
import { useEffect, useState } from 'react';
import { useRevalidator } from 'react-router';
import type { RouteResponse } from '@ewa/protocol';
import { zoneName } from '../../data/content';
import { Button } from '../../ui/Button';
import { TextField } from '../../ui/Field';
import { Modal } from '../../ui/Modal';
import { Pill } from '../../ui/Pill';
import l from '../layout.module.css';
import a from '../AdminScreen.module.css';
import type { IntentFetcher } from '../shared';
import s from './Admin.module.css';

type Metrics = { available: true; data: RouteResponse<'adminMetrics'> } | { available: false };

const READ_EVERY_MS = 15_000;
/** A room has 50 ms for a tick; slower than this and people in it notice. */
const SLOW_TICK_MS = 40;

export function LiveOpsTab({ metrics, fetcher }: { readonly metrics: Metrics; readonly fetcher: IntentFetcher }) {
  const [text, setText] = useState('');
  const [confirm, setConfirm] = useState(false);
  const ok = text.trim().length > 0;
  const { revalidate } = useRevalidator();
  useEffect(() => {
    const t = setInterval(() => void revalidate(), READ_EVERY_MS);
    return () => clearInterval(t);
  }, [revalidate]);
  const door = metrics.available ? metrics.data.door : undefined;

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
      {door !== undefined && door.max > 0 && (
        <section className={a.card} data-testid="admin-door">
          <h2 className={l.h3}>The door</h2>
          <p className={l.body}>
            {door.inside} of {door.max} are in the world. {door.waiting === 0 ? 'Nobody waits.' : `${door.waiting} wait in line.`}
          </p>
          <p className={l.muted}>
            {door.shut ? 'The server is out of breath and lets nobody new in. It opens again by itself.' : `The server is ${Math.round(door.busy * 100)} % busy. Over 85 % it lets nobody new in until it has caught up.`}
          </p>
        </section>
      )}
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
                {typeof r['tickMsP99'] === 'number' && (
                  <span title="The slowest ticks of the last minute. Over 50 ms people in it notice.">
                    <Pill tone={r['tickMsP99'] > SLOW_TICK_MS ? 'danger' : 'neutral'}>{r['tickMsP99'].toFixed(0)} ms</Pill>
                  </span>
                )}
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
