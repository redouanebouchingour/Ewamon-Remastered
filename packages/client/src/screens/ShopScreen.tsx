/**
 * `/play/shop` (SPEC §20.9.6). Tabs `?tab=buy|sell`. Buy: the zone's stock (GET /shop/:zoneId, the server's
 * prices) with a 1..99 quantity stepper (x5 / x10 / Max beside it) and a running total against the money counter; the
 * buy button is disabled with "Not enough" when qty × price > money. Sell: the inventory filtered to sellPrice > 0.
 * Search, category and column sort work on both tabs. A purchase that takes more than half the money and a bulk sale
 * ask once. Each transaction is one fetcher action applied through applyInventoryDelta. 404 → "There is no shop here" and where the nearest is (the menu greys its entry and says the same).
 *
 * Shop haggling (2026-10-24, state/haggle.ts): in a town whose shop has a keeper, Haggle opens the keeper's talk beside
 * the panel. A deal the keeper grants (or a markup it slaps on) shows as a strip over the table ("Hessa's deal: 15% off
 * for 10 minutes") and the prices follow it at once, the old price struck through; the server applies the same deal
 * on buy and sell (`dealBuyPrice` / `dealSellPrice`), the client never sends a price.
 */
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useLoaderData, useSearchParams } from 'react-router';
import { useShallow } from 'zustand/react/shallow';
import { tmMoveOf } from '@ewa/content';
import { dealBuyPrice, dealSellPrice } from '@ewa/protocol';
import type { ShopData } from '../app/loaders';
import { formatMoney } from '../app/TopBar';
import { matchesItem } from '../data/bag';
import { itemInfo, zoneName } from '../data/content';
import type { ItemInfo } from '../data/content';
import { nearestShop } from '../guide/zones';
import { useSessionStore } from '../state/session';
import { dealLabel, liveDeal, openHaggle, useHaggleStore } from '../state/haggle';
import { useUiStore } from '../state/ui';
import { useTouchView } from '../touch/device';
import { noDashes } from '../talk/llm';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { Select, Stepper, TextField } from '../ui/Field';
import { Icon } from '../ui/Icon';
import { ItemGlyph } from '../ui/ItemGlyph';
import { Modal } from '../ui/Modal';
import { Panel } from '../ui/Panel';
import { Pill } from '../ui/Pill';
import { Table } from '../ui/Table';
import type { TableColumn, TableProps } from '../ui/Table';
import { Tabs } from '../ui/Tabs';
import { useDraft } from '../ui/useDraft';
import l from './layout.module.css';
import s from './ShopScreen.module.css';
import { useClosePanel, useIntent } from './shared';
import { HealersBox } from './shop/HealersBox';

type Tab = 'buy' | 'sell';

interface Row {
  readonly info: ItemInfo;
  /** the price under the deal in force (the base price without one) */
  readonly price: number;
  readonly base: number;
  readonly owned: number;
}

type Category = ItemInfo['kind'] | 'tm';

const CATEGORIES: readonly { readonly value: Category; readonly label: string }[] = [
  { value: 'consumable', label: 'Consumables' },
  { value: 'orb', label: 'Orbs' },
  { value: 'held', label: 'Held items' },
  { value: 'tm', label: 'TMs' },
  { value: 'key', label: 'Key items' },
];

const categoryOf = (info: ItemInfo): Category => (tmMoveOf(info.id) !== null ? 'tm' : info.kind);

const NO_BADGES: readonly string[] = [];

const MAX_QTY = 99;
/** a purchase asks first from this total, when it also takes more than half the money */
const BIG_BUY = 5_000;
/** a sale asks first from this many */
const BULK_SELL = 10;

const TALK_ON = import.meta.env['VITE_NPC_TALK'] !== '0';

/** the clock the deal's minutes are read against: ticks while a deal is shown */
function useNow(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 5_000);
    return () => clearInterval(t);
  }, [active]);
  return now;
}

/** a price, struck-through base before it when a deal moved it */
function PriceCell({ r }: { readonly r: Row }) {
  if (r.price === r.base) return <span className={l.mono}>{formatMoney(r.price)}</span>;
  return (
    <span className={s.dealPrice} data-up={r.price > r.base || undefined}>
      <s className={s.was}>{formatMoney(r.base)}</s>
      <span className={l.mono}>{formatMoney(r.price)}</span>
    </span>
  );
}

/** `children`: what stands under the description (a phone's price and how many you have) */
function ItemName({ info, children }: { readonly info: ItemInfo; readonly children?: ReactNode }) {
  return (
    <span className={s.item}>
      <span className={s.itemIcon} data-kind={info.kind} aria-hidden>
        <ItemGlyph id={info.id} kind={info.kind} />
      </span>
      <span className={s.itemText}>
        <span className={s.itemName}>{info.name}</span>
        <span className={s.itemDesc} title={info.description}>
          {info.description}
        </span>
        {children}
      </span>
    </span>
  );
}

/** How many: the stepper, and one press for 5, 10 or as many as possible (`most`, 0 when not even one). */
function QtyCell({ name, value, max, most, onChange }: { readonly name: string; readonly value: number; readonly max: number; readonly most: number; readonly onChange: (v: number) => void }) {
  return (
    <span className={s.qty}>
      <Stepper label={`${name} quantity`} value={value} min={1} max={max} onChange={onChange} />
      <span className={s.quick}>
        {[5, 10].map((n) => (
          <button key={n} type="button" className={s.quickBtn} disabled={most < n} onClick={() => onChange(n)} aria-label={`${n} × ${name}`}>
            x{n}
          </button>
        ))}
        <button type="button" className={s.quickBtn} disabled={most < 1} onClick={() => onChange(most)} aria-label={`Max ${name}`} title={most > 0 ? `x${most}` : undefined}>
          Max
        </button>
      </span>
    </span>
  );
}

interface ConfirmDealProps {
  readonly intent: Tab;
  readonly name: string;
  readonly qty: number;
  readonly price: number;
  readonly money: number;
  readonly onCancel: () => void;
  readonly onConfirm: () => void;
}

/** The one question before a purchase that takes most of the money, or a bulk sale. */
function ConfirmDeal({ intent, name, qty, price, money, onCancel, onConfirm }: ConfirmDealProps) {
  const total = price * qty;
  const after = intent === 'buy' ? money - total : money + total;
  return (
    <Modal
      open
      size="sm"
      title={`${intent === 'buy' ? 'Buy' : 'Sell'} ${qty} × ${name}?`}
      description={intent === 'buy' ? 'This takes more than half of your money.' : 'A sale cannot be undone.'}
      onClose={onCancel}
      footer={
        <>
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
          <Button variant="primary" disabled={after < 0} onClick={onConfirm}>
            {intent === 'buy' ? `Buy for ${formatMoney(total)}` : `Sell for ${formatMoney(total)}`}
          </Button>
        </>
      }
    >
      <dl className={s.confirm}>
        <dt className={l.kvLabel}>Each</dt>
        <dd className={l.mono}>{formatMoney(price)}</dd>
        <dt className={l.kvLabel}>{intent === 'buy' ? 'You pay' : 'You get'}</dt>
        <dd className={l.mono}>{formatMoney(total)}</dd>
        <dt className={l.kvLabel}>Money after</dt>
        <dd className={l.mono}>{formatMoney(after)}</dd>
      </dl>
    </Modal>
  );
}

export function ShopScreen() {
  const close = useClosePanel();
  const shop = useLoaderData() as ShopData;
  const money = useSessionStore((st) => st.inventory?.money ?? 0);
  const items = useSessionStore((st) => st.inventory?.items);
  const badges = useSessionStore((st) => st.progression?.badges ?? NO_BADGES);
  const { phone } = useTouchView();
  const [params, setParams] = useSearchParams();
  const tab: Tab = params.get('tab') === 'sell' ? 'sell' : 'buy';
  const [qty, setQty] = useState<Readonly<Record<string, number>>>({});
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useDraft(query, setQuery);
  const [category, setCategory] = useState<Category | 'all'>('all');
  const [sort, setSort] = useState<TableProps<Row>['sort']>(undefined);
  const [asking, setAsking] = useState<{ readonly intent: Tab; readonly item: string } | null>(null);
  const fetcher = useIntent();
  const q = (id: string): number => qty[id] ?? 1;
  const setQ = (id: string, v: number): void => setQty((cur) => ({ ...cur, [id]: v }));
  const busy = (intent: string, item: string): boolean => fetcher.busy((p) => p.intent === intent && p['item'] === item);
  const haggle = useHaggleStore(useShallow((st) => ({ deal: st.deal, keeper: st.keeper, zoneId: st.zoneId })));
  const haggling = useUiStore((st) => st.dialogue?.haggle === true);
  const shopZone = shop.kind === 'ok' ? shop.zoneId : null;
  const now = useNow(haggle.deal !== null && haggle.zoneId === shopZone);
  const deal = haggle.zoneId === shopZone ? liveDeal(haggle.deal, now) : null;

  if (shop.kind === 'noShop') {
    const near = nearestShop(shop.zoneId, badges);
    const way = near === null ? 'Towns sell potions and orbs. Open the shop once you stand in one.' : `The nearest one is in ${zoneName(near.zoneId)}, ${near.hops === 1 ? 'the next place along the road' : `${near.hops} places down the road`}.`;
    return (
      <Panel title="Shop" eyebrow={zoneName(shop.zoneId)} onClose={close}>
        <EmptyState icon="shop" tone="unavailable" title="There is no shop here" hint={way} />
      </Panel>
    );
  }

  const buyRows: Row[] = shop.stock
    .map((id) => ({ info: itemInfo(id), base: shop.prices[id] ?? 0, owned: items?.[id] ?? 0 }))
    .filter((r) => r.base > 0)
    .map((r) => ({ ...r, price: dealBuyPrice(r.base, deal) }));
  const sellRows: Row[] = Object.entries(items ?? {})
    .map(([id, n]) => {
      const info = itemInfo(id);
      const buy = info.price !== null && info.price > 0 ? info.price : null;
      return { info, base: info.sellPrice, price: info.sellPrice > 0 ? dealSellPrice(info.sellPrice, buy, deal) : 0, owned: n };
    })
    .filter((r) => r.price > 0 && r.owned > 0)
    .sort((a, b) => a.info.name.localeCompare(b.info.name));

  const all = tab === 'buy' ? buyRows : sellRows;
  const categories = CATEGORIES.filter((c) => all.some((r) => categoryOf(r.info) === c.value));
  // a category this tab does not have (kept from the other one) shows everything
  const active = categories.some((c) => c.value === category) ? category : 'all';
  const rows = all.filter((r) => (active === 'all' || categoryOf(r.info) === active) && matchesItem(r.info, query));
  const onSort = (key: string): void => setSort((cur) => ({ key, dir: cur?.key === key && cur.dir === 'asc' ? 'desc' : 'asc' }));
  const clearFilters = (): void => {
    setDraft('');
    setQuery('');
    setCategory('all');
  };

  const sellQty = (r: Row): number => Math.min(q(r.info.id), r.owned, MAX_QTY);
  const submit = (intent: Tab, r: Row): void => fetcher.submit({ intent, item: r.info.id, qty: intent === 'buy' ? q(r.info.id) : sellQty(r) });
  const buy = (r: Row): void => {
    const total = r.price * q(r.info.id);
    if (total >= BIG_BUY && total * 2 > money) setAsking({ intent: 'buy', item: r.info.id });
    else submit('buy', r);
  };
  const sell = (r: Row): void => {
    if (sellQty(r) >= BULK_SELL) setAsking({ intent: 'sell', item: r.info.id });
    else submit('sell', r);
  };
  // read live, so a deal that ends while the question is open shows its real price
  const askRow = asking === null ? undefined : (asking.intent === 'buy' ? buyRows : sellRows).find((r) => r.info.id === asking.item);

  const buyColumns: TableColumn<Row>[] = [
    { key: 'item', header: 'Item', render: (r) => <ItemName info={r.info} />, sortValue: (r) => r.info.name },
    { key: 'owned', header: 'Owned', width: 80, align: 'end', render: (r) => <span className={l.mono}>{r.owned}</span>, sortValue: (r) => r.owned },
    { key: 'price', header: 'Price', width: 130, align: 'end', render: (r) => <PriceCell r={r} />, sortValue: (r) => r.price },
    {
      key: 'qty',
      header: 'Qty',
      width: 260,
      render: (r) => <QtyCell name={r.info.name} value={q(r.info.id)} max={MAX_QTY} most={Math.min(MAX_QTY, Math.floor(money / r.price))} onChange={(v) => setQ(r.info.id, v)} />,
    },
    {
      key: 'buy',
      header: 'Total',
      width: 200,
      align: 'end',
      render: (r) => {
        const total = r.price * q(r.info.id);
        const short = total > money;
        return (
          <span className={s.buyCell}>
            <span className={short ? s.totalShort : s.total}>{formatMoney(total)}</span>
            <span className={s.buyAction}>
              <Button
                size="sm"
                variant={short ? 'secondary' : 'primary'}
                disabled={short}
                busy={busy('buy', r.info.id)}
                onClick={() => buy(r)}
                ariaLabel={`Buy ${r.info.name}`}
              >
                Buy
              </Button>
              {short && <span className={s.short}>Not enough</span>}
            </span>
          </span>
        );
      },
    },
  ];

  const sellColumns: TableColumn<Row>[] = [
    { key: 'item', header: 'Item', render: (r) => <ItemName info={r.info} />, sortValue: (r) => r.info.name },
    { key: 'owned', header: 'Owned', width: 80, align: 'end', render: (r) => <span className={l.mono}>{r.owned}</span>, sortValue: (r) => r.owned },
    { key: 'price', header: 'Each', width: 130, align: 'end', render: (r) => <PriceCell r={r} />, sortValue: (r) => r.price },
    {
      key: 'qty',
      header: 'Qty',
      width: 260,
      render: (r) => <QtyCell name={r.info.name} value={sellQty(r)} max={Math.min(MAX_QTY, r.owned)} most={Math.min(MAX_QTY, r.owned)} onChange={(v) => setQ(r.info.id, v)} />,
    },
    {
      key: 'sell',
      header: 'You get',
      width: 170,
      align: 'end',
      render: (r) => {
        const n = sellQty(r);
        return (
          <span className={s.buyCell}>
            <span className={s.total}>+{formatMoney(r.price * n)}</span>
            <Button size="sm" busy={busy('sell', r.info.id)} onClick={() => sell(r)} ariaLabel={`Sell ${r.info.name}`}>
              Sell
            </Button>
          </span>
        );
      },
    },
  ];

  // a phone is too narrow for five columns: the price and what you have stand with the item
  const fold = (columns: TableColumn<Row>[]): TableColumn<Row>[] =>
    !phone
      ? columns
      : columns
          .filter((c) => c.key !== 'owned' && c.key !== 'price')
          .map((c) =>
            c.key === 'qty'
              ? { ...c, width: 284 }
              : c.key !== 'item'
              ? { ...c, width: 140 }
              : {
                  ...c,
                  render: (r) => (
                    <ItemName info={r.info}>
                      <span className={s.facts}>
                        <PriceCell r={r} /> each <span aria-hidden>·</span> you have {r.owned}
                      </span>
                    </ItemName>
                  ),
                },
          );

  return (
    <Panel
      title="Shop"
      eyebrow={zoneName(shop.zoneId)}
      subtitle="The stall keeper sets the prices."
      onClose={close}
      actions={
        <>
          {shop.haggle && haggle.keeper !== null && TALK_ON ? (
            <Button size="sm" icon="tag" onClick={openHaggle} disabled={haggling} title={`Talk ${haggle.keeper.npcName} into a better price`}>
              Haggle
            </Button>
          ) : null}
          <Pill tone="warn" title="Your money">
            <Icon name="coin" size="sm" /> {formatMoney(money)}
          </Pill>
        </>
      }
      toolbar={
        <div className={s.toolbar}>
          <Tabs<Tab>
            label="Shop"
            tabs={[
              { key: 'buy', label: 'Buy', count: buyRows.length },
              { key: 'sell', label: 'Sell', count: sellRows.length },
            ]}
            value={tab}
            onChange={(k) => setParams({ tab: k }, { replace: true })}
          />
          <div className={s.filters}>
            <TextField label="Search items" hideLabel icon="search" type="search" placeholder="Name or effect" value={draft} onChange={setDraft} className={s.search} />
            <Select<Category | 'all'>
              label="Category"
              hideLabel
              value={active}
              options={[{ value: 'all', label: 'All kinds' }, ...categories]}
              onChange={setCategory}
              className={s.category}
            />
          </div>
        </div>
      }
    >
      {deal !== null ? (
        <p className={s.deal} data-kind={deal.kind} data-testid="shop-deal" role="status">
          <span className={s.dealTag}>{deal.kind === 'discount' ? 'Deal' : 'Markup'}</span>
          {noDashes(dealLabel(deal, now))}
        </p>
      ) : null}
      <Table
        key={tab}
        caption={tab === 'buy' ? 'Items for sale' : 'Items you can sell'}
        columns={fold(tab === 'buy' ? buyColumns : sellColumns)}
        rows={rows}
        rowKey={(r) => r.info.id}
        sort={sort}
        onSort={onSort}
        empty={
          all.length > 0 ? (
            <EmptyState icon="search" title="Nothing matches" hint="Try another name, effect or kind." action={<Button onClick={clearFilters}>Clear filters</Button>} />
          ) : tab === 'buy' ? (
            <EmptyState icon="shop" title="Sold out" hint="This stall has nothing in stock right now." />
          ) : (
            <EmptyState icon="bag" title="Nothing to sell" hint="Potions, orbs and other goods you carry show up here." />
          )
        }
      />
      <HealersBox />
      {asking !== null && askRow !== undefined && (
        <ConfirmDeal
          intent={asking.intent}
          name={askRow.info.name}
          qty={asking.intent === 'buy' ? q(askRow.info.id) : sellQty(askRow)}
          price={askRow.price}
          money={money}
          onCancel={() => setAsking(null)}
          onConfirm={() => {
            submit(asking.intent, askRow);
            setAsking(null);
          }}
        />
      )}
    </Panel>
  );
}
