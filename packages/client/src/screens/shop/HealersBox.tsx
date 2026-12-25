/**
 * The box for the Healers, under the goods on every shop counter (content healersBox.ts, `GET` / `POST /healers-box`): what everybody put in this
 * season, the five names on the list, and an amount to add. A gift over half of the money asks once. Shows nothing while there is no answer.
 */
import { useEffect, useState } from 'react';
import { BOX_AMOUNTS, BOX_MAX, BOX_MIN, flagTitlesOf, nextBoxTitle } from '@ewa/content';
import type { HealersBoxView } from '@ewa/protocol';
import { formatMoney } from '../../app/TopBar';
import { apiFetch } from '../../net/api';
import { describeError } from '../../net/errors';
import { toast } from '../../state/notifications';
import { applyInventoryDelta, toInventoryDelta, toProgressionDelta, useSessionStore } from '../../state/session';
import { Button } from '../../ui/Button';
import { TextField } from '../../ui/Field';
import { Modal } from '../../ui/Modal';
import l from '../layout.module.css';
import s from './HealersBox.module.css';

export function HealersBox() {
  const money = useSessionStore((st) => st.inventory?.money ?? 0);
  const [view, setView] = useState<HealersBoxView | null>(null);
  const [draft, setDraft] = useState('1000');
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const ctl = new AbortController();
    apiFetch('healersBox', { signal: ctl.signal })
      .then(setView)
      .catch(() => undefined);
    return () => ctl.abort();
  }, []);
  if (view === null) return null;

  const amount = Number(draft);
  const error = !Number.isInteger(amount) || amount < BOX_MIN || amount > BOX_MAX ? `${formatMoney(BOX_MIN)} to ${formatMoney(BOX_MAX)}.` : amount > money ? 'More than you have.' : null;
  const next = nextBoxTitle(view.you.total);
  const give = (): void => {
    setAsking(false);
    setBusy(true);
    apiFetch('healersBoxGive', { body: { amount } })
      .then((r) => {
        setView(r);
        applyInventoryDelta(toInventoryDelta({ money: r.money }));
        if (r.flags.length > 0) useSessionStore.getState().applyProgressionDelta(toProgressionDelta({ flags: r.flags }));
        const title = flagTitlesOf(r.flags).at(-1);
        toast('success', title === undefined ? 'The Healers thank you.' : `The Healers thank you, and have a name for you: ${title}. Wear it from your profile.`);
      })
      .catch((e: unknown) => {
        toast('warn', describeError(e));
        // no answer is no refusal: show what the box says now, so that nobody gives a second time by mistake
        apiFetch('healersBox').then(setView).catch(() => undefined);
      })
      .finally(() => setBusy(false));
  };

  return (
    <section className={s.box} aria-label="The box for the Healers">
      <div className={l.rowBetween}>
        <h4 className={l.sectionTitle}>The box for the Healers</h4>
        <span className={l.caption}>{formatMoney(view.all)} this season</span>
      </div>
      <p className={l.muted}>Nobody pays at a Healer. This box keeps it that way.</p>
      <div className={s.give}>
        <TextField label="Put in" type="number" inputMode="numeric" min={BOX_MIN} max={BOX_MAX} value={draft} onChange={setDraft} error={draft === '' ? null : error} />
        {BOX_AMOUNTS.map((n) => (
          <Button key={n} size="sm" variant="ghost" disabled={n > money} onClick={() => setDraft(String(n))}>
            {formatMoney(n)}
          </Button>
        ))}
        <Button variant="secondary" busy={busy} disabled={error !== null} onClick={() => (amount * 2 > money ? setAsking(true) : give())}>
          Give
        </Button>
      </div>
      {view.list.length > 0 && (
        <ol className={s.list} aria-label="Who gave most this season">
          {view.list.map((r) => (
            <li key={r.name} className={s.name}>
              <span>{r.name}</span>
              <span className={l.mono}>{formatMoney(r.total)}</span>
            </li>
          ))}
        </ol>
      )}
      <p className={l.caption}>
        You gave {formatMoney(view.you.total)} so far.{next === null ? '' : ` At ${formatMoney(next.total)} the Healers call you “${next.title}”.`}
      </p>
      {asking && (
        <Modal
          open
          size="sm"
          title={`Give ${formatMoney(amount)}?`}
          onClose={() => setAsking(false)}
          footer={
            <>
              <Button variant="ghost" onClick={() => setAsking(false)}>
                Cancel
              </Button>
              <Button variant="primary" onClick={give}>
                Give {formatMoney(amount)}
              </Button>
            </>
          }
        >
          <p className={l.muted}>That is more than half of your money, and the box does not give it back.</p>
        </Modal>
      )}
    </section>
  );
}
