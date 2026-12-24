/**
 * The market's own stall (content stall.ts, SPEC §20.9.9): the three creatures the market sells today, above whatever other trainers have
 * listed. One each a day; the price is asked once more before it is paid.
 */
import { useEffect, useState } from 'react';
import type { StallRes } from '@ewa/protocol';
import { formatMoney } from '../app/TopBar';
import { speciesName } from '../data/content';
import { apiFetch } from '../net/api';
import { describeError } from '../net/errors';
import { toast } from '../state/notifications';
import { applyInventoryDelta, useSessionStore } from '../state/session';
import { Button } from '../ui/Button';
import { CreatureSprite } from '../ui/CreatureSprite';
import { Modal } from '../ui/Modal';
import l from './layout.module.css';
import s from './MarketStall.module.css';

export function MarketStall() {
  const [stall, setStall] = useState<StallRes | null>(null);
  const [asked, setAsked] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const money = useSessionStore((st) => st.inventory?.money ?? 0);
  useEffect(() => {
    const ctl = new AbortController();
    // a server without a stall: the market simply has none
    apiFetch('marketplaceStall', { signal: ctl.signal }).then(setStall).catch(() => undefined);
    return () => ctl.abort();
  }, []);
  if (stall === null || stall.offers.length === 0) return null;
  const offer = stall.offers.find((o) => o.slot === asked);
  const buy = (): void => {
    if (offer === undefined) return;
    setBusy(true);
    apiFetch('marketplaceStallBuy', { body: { slot: offer.slot, dayKey: stall.dayKey } })
      .then((r) => {
        setStall(r.stall);
        applyInventoryDelta({ type: 'inventoryDelta', ...r.inventoryDelta });
        toast('success', `${speciesName(offer.speciesId)} is in your box.`);
      })
      .catch((e: unknown) => toast('warn', describeError(e)))
      .finally(() => {
        setBusy(false);
        setAsked(null);
      });
  };
  return (
    <section className={l.section} aria-label="The market's own stall" data-testid="market-stall">
      <h4 className={l.sectionTitle}>The market’s own stall</h4>
      <p className={l.caption}>Three a day, new ones at {new Date(stall.nextAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}. The one on the right is hard to find in the grass.</p>
      <ol className={s.offers}>
        {stall.offers.map((o) => (
          <li key={o.slot} className={s.offer} data-sold={o.sold || undefined}>
            <CreatureSprite speciesId={o.speciesId} size="md" desaturate={o.sold} />
            <span className={s.text}>
              <span className={s.name}>{speciesName(o.speciesId)}</span>
              <span className={l.caption}>Lv {o.level}</span>
            </span>
            {o.sold ? (
              <span className={s.sold}>Yours</span>
            ) : (
              <Button size="sm" ariaLabel={`Buy ${speciesName(o.speciesId)} for ${formatMoney(o.price)}`} disabled={money < o.price} title={money < o.price ? 'You do not have that much money' : undefined} onClick={() => setAsked(o.slot)}>
                {formatMoney(o.price)}
              </Button>
            )}
          </li>
        ))}
      </ol>
      <Modal
        open={offer !== undefined}
        onClose={() => setAsked(null)}
        size="sm"
        title={offer === undefined ? '' : `Buy ${speciesName(offer.speciesId)}?`}
        description={offer === undefined ? '' : `Lv ${offer.level}, for ${formatMoney(offer.price)}. It goes to your box.`}
        footer={
          <>
            <Button variant="ghost" onClick={() => setAsked(null)}>
              Not now
            </Button>
            <Button variant="primary" busy={busy} onClick={buy}>
              Buy
            </Button>
          </>
        }
      >
        <p className={l.caption}>{offer === undefined ? '' : `You have ${formatMoney(money)}.`}</p>
      </Modal>
    </section>
  );
}
