/**
 * Phase C5 `/play/bag` (key `B`). The session's items grouped Consumables · Orbs · Held items · Key items (content
 * `CONSUMABLES`, `ORBS`, `ITEMS` held / key), one group per `?tab=` or all of them, and a search over the open tab.
 * What each row offers:
 *   - a creature consumable (potions, cures, revives, PP, Rare Candy): Use → a party picker → `POST /item/use { item,
 *     target, qty }` (Rare Candy takes a quantity); creatures it would not affect are disabled with the reason;
 *   - an evolution stone (Phase D3): the same picker; the server answers evolveReady and the evolve prompt spends it;
 *   - a field item (repel, lure, escape rope): Use → `POST /item/use { target: null, qty: 1 }` at once;
 *   - a held item: Give → a party picker → `POST /creature/:id/setup { ability: current, heldItem }` (the previous
 *     held item returns to the bag server-side);
 *   - a TM: Teach → the party, then the move to replace → the `teach` intent of /play/party;
 *   - orbs and key items: no action here (orbs are thrown in battle).
 * Every result lands through a route action and the one inventory writer.
 */
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import { tmMoveOf } from '@ewa/content';
import type { CreatureInstance } from '@ewa/core';
import { BAG_GROUPS, bagRow, groupBag, matchesItem } from '../data/bag';
import type { BagGroup, BagRow } from '../data/bag';
import { displayName } from '../data/content';
import { useSessionStore } from '../state/session';
import { useUiStore } from '../state/ui';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { TextField } from '../ui/Field';
import { ItemGlyph } from '../ui/ItemGlyph';
import { Panel } from '../ui/Panel';
import { Tabs } from '../ui/Tabs';
import { useDraft } from '../ui/useDraft';
import { ItemPicker } from './bag/ItemPicker';
import { TeachPicker } from './bag/TeachPicker';
import { useItemQueue } from './bag/useItemQueue';
import s from './BagScreen.module.css';
import l from './layout.module.css';
import { useClosePanel, useIntent } from './shared';
import type { IntentFetcher } from './shared';

const NO_PARTY: readonly CreatureInstance[] = [];

type Tab = 'all' | BagGroup;
type Picker = { readonly mode: 'use' | 'give' | 'teach'; readonly id: string } | null;

function ItemRow({ row, holders, onPick, fetcher }: { readonly row: BagRow; readonly holders: readonly string[]; readonly onPick: (p: Picker) => void; readonly fetcher: IntentFetcher }) {
  const { id, name, kind, sellPrice } = row.info;
  const busy = fetcher.busy((p) => p['item'] === id || p['heldItem'] === id);
  let action: ReactNode;
  if (row.use === 'creature') {
    action = (
      <Button size="sm" onClick={() => onPick({ mode: 'use', id })} ariaLabel={`Use ${name}`}>
        Use
      </Button>
    );
  } else if (row.use === 'field') {
    action = (
      <Button size="sm" busy={busy} onClick={() => fetcher.submit({ intent: 'useItem', item: id, target: '', qty: 1 })} ariaLabel={`Use ${name}`}>
        Use
      </Button>
    );
  } else if (row.use === 'give') {
    action = (
      <Button size="sm" busy={busy} onClick={() => onPick({ mode: 'give', id })} ariaLabel={`Give ${name}`}>
        Give
      </Button>
    );
  } else if (tmMoveOf(id) !== null) {
    action = (
      <Button size="sm" onClick={() => onPick({ mode: 'teach', id })} ariaLabel={`Teach ${name}`}>
        Teach
      </Button>
    );
  } else {
    action = <span className={l.caption}>{kind === 'orb' ? 'Throw in battle' : kind === 'key' ? 'Always with you' : sellPrice > 0 ? 'Sell at a shop' : '-'}</span>;
  }
  return (
    <li className={s.item} aria-label={`${name} ×${row.count}`}>
      <span className={s.itemIcon} data-kind={kind} aria-hidden>
        <ItemGlyph id={id} kind={kind} />
      </span>
      <span className={s.itemText}>
        <span className={s.itemName}>{name}</span>
        <span className={s.itemDesc} title={row.info.description}>
          {row.info.description}
        </span>
        {holders.length > 0 && <span className={l.caption}>Held by {holders.join(', ')}</span>}
      </span>
      <span className={s.count}>×{row.count}</span>
      <span className={s.action}>{action}</span>
    </li>
  );
}

export function BagScreen() {
  const close = useClosePanel();
  const items = useSessionStore((st) => st.inventory?.items);
  const party = useSessionStore((st) => st.inventory?.party ?? NO_PARTY);
  // a Rare Candy can queue an evolve or learn-move prompt: that dialog takes over from the picker
  const prompted = useUiStore((st) => st.prompts.length > 0);
  const [params, setParams] = useSearchParams();
  const tab: Tab = BAG_GROUPS.find((g) => g.key === params.get('tab'))?.key ?? 'all';
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useDraft(query, setQuery);
  const fetcher = useIntent('/play/bag');
  const queue = useItemQueue(useIntent('/play/bag'));
  const teacher = useIntent('/play/party');
  const [picker, setPicker] = useState<Picker>(null);
  const list = useRef<HTMLDivElement>(null);

  const picked = picker === null ? null : bagRow(items, picker.id);
  const done = picker !== null && (picked === null || prompted);
  useEffect(() => {
    if (done) setPicker(null);
  }, [done]);
  // the last one is spent and its row is gone, so nothing took the focus back from the picker
  const open = picker !== null;
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !open && document.activeElement === document.body) list.current?.focus({ preventScroll: true });
    wasOpen.current = open;
  }, [open]);

  const groups = groupBag(items);
  const found = BAG_GROUPS.map((g) => ({ ...g, rows: groups[g.key].filter((r) => matchesItem(r.info, query)) }));
  const total = BAG_GROUPS.reduce((n, g) => n + groups[g.key].length, 0);
  const matches = found.reduce((n, g) => n + g.rows.length, 0);
  const shown = found.filter((g) => g.rows.length > 0 && (tab === 'all' || g.key === tab));
  const group = BAG_GROUPS.find((g) => g.key === tab);
  const holdersOf = (id: string): string[] => party.filter((c) => c.heldItem === id).map(displayName);
  const setTab = (k: Tab): void => setParams(k === 'all' ? {} : { tab: k }, { replace: true });
  const clearSearch = (): void => {
    setDraft('');
    setQuery('');
  };

  let empty: ReactNode = null;
  if (total === 0) {
    empty = <EmptyState icon="bag" title="Your bag is empty" hint="Buy potions and orbs at a town shop, or earn them from quests and battles." />;
  } else if (shown.length === 0 && query.trim() === '') {
    empty = <EmptyState icon="bag" title={`No ${group?.label.toLowerCase() ?? 'items'} yet`} hint={group?.hint} />;
  } else if (shown.length === 0) {
    empty = (
      <EmptyState
        icon="search"
        title="Nothing matches"
        hint={matches > 0 ? `Not in ${group?.label.toLowerCase() ?? 'this tab'}, but elsewhere in your bag.` : 'Try another name or effect.'}
        action={matches > 0 ? <Button onClick={() => setTab('all')}>Show all items</Button> : <Button onClick={clearSearch}>Clear search</Button>}
      />
    );
  }

  const tmMove = picker?.mode === 'teach' ? tmMoveOf(picker.id) : null;
  return (
    <Panel
      title="Bag"
      eyebrow={total === 1 ? '1 kind of item' : `${total} kinds of items`}
      subtitle="Use items on your party, give held items, teach TMs."
      onClose={close}
      toolbar={
        total === 0 ? undefined : (
          <div className={s.toolbar}>
            <Tabs<Tab>
              label="Item groups"
              tabs={[{ key: 'all', label: 'All', count: matches }, ...found.map((g) => ({ key: g.key, label: g.label, count: g.rows.length }))]}
              value={tab}
              onChange={setTab}
            />
            <TextField label="Search items" hideLabel icon="search" type="search" placeholder="Name or effect" value={draft} onChange={setDraft} className={s.search} />
          </div>
        )
      }
    >
      {empty ?? (
        <div ref={list} tabIndex={-1} className={`${l.stackLg} ${s.list}`}>
          {shown.map((g) => (
            <section key={g.key} className={l.section} aria-label={g.label}>
              <div className={s.groupHead}>
                <h3 className={l.sectionTitle}>
                  {g.label} <span className={s.groupCount}>{g.rows.length}</span>
                </h3>
                <span className={l.caption}>{g.hint}</span>
              </div>
              <ul className={s.items}>
                {g.rows.map((r) => (
                  <ItemRow key={r.info.id} row={r} holders={g.key === 'held' ? holdersOf(r.info.id) : []} onPick={setPicker} fetcher={fetcher} />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
      {picker !== null && picker.mode !== 'teach' && picked !== null && !done && (
        <ItemPicker key={picker.id} mode={picker.mode} row={picked} party={party} queue={queue} fetcher={fetcher} onClose={() => setPicker(null)} />
      )}
      {tmMove !== null && !done && <TeachPicker key={tmMove} move={tmMove} party={party} fetcher={teacher} onClose={() => setPicker(null)} />}
    </Panel>
  );
}
