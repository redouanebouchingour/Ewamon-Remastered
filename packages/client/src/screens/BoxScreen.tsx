/**
 * `/play/box` (SPEC §20.9.4). A tile grid (72 px CreatureCards) paged 60 per page (`?page=`), a sticky filter row
 * (search by name/species, type, sort by level/dex/recent, the quick filters: all URL params), the party strip pinned on
 * top. Ways to move a creature: drag it between grid and strip (a filled slot swaps), the selected tile's own button,
 * or Select (also Ctrl / Shift + click) for several at once. Every move shows at once and goes through `box/moves.ts`.
 * Selecting a tile shows the same detail column as Party. Empty: "Your box is empty".
 */
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { isFallen } from '@ewa/content';
import { TYPE_NAMES } from '@ewa/core';
import type { CreatureInstance, TypeName } from '@ewa/core';
import { toast } from '../state/notifications';
import { useSessionStore } from '../state/session';
import { useTouchView } from '../touch/device';
import { Button } from '../ui/Button';
import type { CardPress } from '../ui/CreatureCard';
import { EmptyState } from '../ui/EmptyState';
import { Select, TextField } from '../ui/Field';
import { Icon } from '../ui/Icon';
import { Panel } from '../ui/Panel';
import { cx } from '../ui/cx';
import { useDraft } from '../ui/useDraft';
import { EggShelf } from './EggShelf';
import s from './BoxScreen.module.css';
import { CreatureDetail } from './CreatureDetail';
import { BoxTile } from './box/BoxTile';
import { SwapIn } from './box/SwapIn';
import { QUICK_FILTERS, filterBox } from './box/filter';
import type { SortKey } from './box/filter';
import { PARTY_SIZE, moveCreatures, projectMoves, useBoxMoves } from './box/moves';
import { useRoving } from './box/useRoving';
import { useTileDrag } from './box/useTileDrag';
import type { Side } from './box/useTileDrag';
import l from './layout.module.css';
import { useClosePanel, useIntent } from './shared';

export const BOX_PAGE_SIZE = 60;
const EMPTY: readonly CreatureInstance[] = [];
const FALLEN_TEXT = 'Fallen in your challenge run: it stays in the box.';
const LAST_TEXT = 'Your party needs at least one creature.';
const FILTER_KEYS = ['q', 'type', 'page', ...QUICK_FILTERS.map((f) => f.key)];

/** Escape leaves the selection first; the panel closes on the next one. */
function useEscape(active: boolean, leave: () => void): void {
  useEffect(() => {
    if (!active) return undefined;
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      // a filled search field clears itself first
      if (e.target instanceof HTMLInputElement && e.target.value !== '') return;
      e.preventDefault();
      leave();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [active, leave]);
}

export function BoxScreen() {
  const close = useClosePanel();
  const navigate = useNavigate();
  const storedBox = useSessionStore((st) => st.inventory?.box ?? EMPTY);
  const storedParty = useSessionStore((st) => st.inventory?.party ?? EMPTY);
  const queue = useBoxMoves((st) => st.queue);
  const { party, box } = useMemo(() => projectMoves({ party: storedParty, box: storedBox }, queue.map((q) => q.move)), [storedParty, storedBox, queue]);
  const [params, setParams] = useSearchParams();
  const fetcher = useIntent();
  /** the ids picked in Select mode, in the order they were picked; null = not selecting */
  const [picks, setPicks] = useState<readonly string[] | null>(null);
  const drag = useTileDrag();
  // by finger a creature is tapped, then moved with its button: a held tile would start the browser's own drag
  const { touch } = useTouchView();

  const q = params.get('q') ?? '';
  const type = (params.get('type') ?? '') as TypeName | '';
  const sort = (params.get('sort') ?? 'level') as SortKey;
  const quickParam = QUICK_FILTERS.filter((f) => params.get(f.key) === '1').map((f) => f.key).join();
  const selectedId = params.get('c');

  const setParam = (k: string, v: string | null): void =>
    setParams(
      (p) => {
        if (v === null || v === '') p.delete(k);
        else p.set(k, v);
        if (k !== 'page' && k !== 'c') p.delete('page');
        return p;
      },
      { replace: k !== 'page' && k !== 'type' && k !== 'sort' },
    );
  const clearFilters = (): void =>
    setParams((p) => {
      for (const k of FILTER_KEYS) p.delete(k);
      return p;
    });
  const [draft, setDraft] = useDraft(q, (v) => setParam('q', v));

  const filtered = useMemo(() => {
    const quick = QUICK_FILTERS.map((f) => f.key).filter((k) => quickParam.split(',').includes(k));
    return filterBox(box, q, type, sort, quick);
  }, [box, q, type, sort, quickParam]);
  const pages = Math.max(1, Math.ceil(filtered.length / BOX_PAGE_SIZE));
  const page = Math.min(pages, Math.max(1, Number(params.get('page') ?? '1') || 1));
  const shown = filtered.slice((page - 1) * BOX_PAGE_SIZE, page * BOX_PAGE_SIZE);

  const selecting = picks !== null;
  const selected = selecting ? null : ([...box, ...party].find((c) => c.id === selectedId) ?? null);
  const selectedInParty = selected !== null && party.some((c) => c.id === selected.id);

  // ---- moves ----------------------------------------------------------------------------------------------

  const withdraw = (id: string, swapWith: string | null): void => {
    const c = box.find((x) => x.id === id);
    if (c === undefined) return;
    // challenge modes: a fallen creature never rejoins the party
    if (isFallen(c)) toast('warn', FALLEN_TEXT);
    else moveCreatures([swapWith === null ? { intent: 'withdraw', id } : { intent: 'swap', partyId: swapWith, boxId: id }]);
  };
  const deposit = (id: string): void => {
    if (party.length <= 1) toast('warn', LAST_TEXT);
    else moveCreatures([{ intent: 'deposit', id }]);
  };

  // ---- select mode ----------------------------------------------------------------------------------------

  useEscape(selecting, () => setPicks(null));
  const pickedBox = picks?.filter((id) => box.some((c) => c.id === id)) ?? [];
  const pickedParty = picks?.filter((id) => party.some((c) => c.id === id)) ?? [];
  const free = PARTY_SIZE - party.length;
  const toParty = pickedBox.slice(0, free);
  const toBox = pickedParty.slice(0, party.length - 1);
  const pickNote = [
    `${pickedBox.length + pickedParty.length} selected`,
    ...(pickedBox.length > free ? [free === 0 ? 'your party is full' : `${free} of ${pickedBox.length} fit in your party`] : []),
    ...(pickedParty.length > toBox.length ? ['one must stay in your party'] : []),
  ].join(' · ');

  const moveMany = (intent: 'withdraw' | 'deposit', ids: readonly string[]): void => {
    moveCreatures(ids.map((id) => ({ intent, id })), { summary: true });
    // what did not fit stays picked; with nothing left the mode is done
    const rest = [...pickedBox, ...pickedParty].filter((id) => !ids.includes(id));
    setPicks(rest.length > 0 ? rest : null);
  };

  const press = (c: CreatureInstance, e: CardPress): void => {
    if (!selecting && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
      setParam('c', c.id);
      return;
    }
    if (isFallen(c) && box.some((x) => x.id === c.id)) {
      toast('warn', FALLEN_TEXT);
      return;
    }
    setPicks((cur) => (cur === null ? [c.id] : cur.includes(c.id) ? cur.filter((id) => id !== c.id) : [...cur, c.id]));
  };

  // ---- tiles ----------------------------------------------------------------------------------------------

  const partyRove = useRoving(party.map((c) => c.id), selectedId);
  const gridRove = useRoving(shown.map((c) => c.id), selectedId);
  const dropOf = (key: string, from: Side): 'open' | 'over' | null => (drag.held?.from !== from ? null : drag.over === key ? 'over' : 'open');
  const tile = (c: CreatureInstance, side: Side) => (
    <BoxTile
      key={c.id}
      creature={c}
      selected={selectedId === c.id}
      picked={picks === null ? null : picks.includes(c.id)}
      held={drag.held?.id === c.id}
      drop={side === 'party' ? dropOf(c.id, 'box') : null}
      tabIndex={(side === 'party' ? partyRove : gridRove).tabIndexOf(c.id)}
      onPress={press}
      drag={{
        ...(selecting || touch ? {} : drag.source(c.id, side)),
        ...(side === 'party' ? drag.target(c.id, 'box', (id) => withdraw(id, c.id)) : {}),
      }}
    />
  );

  const gridDrop = dropOf('grid', 'party');

  return (
    <Panel
      title="Box"
      eyebrow={`${box.length} stored`}
      subtitle={`Everything you catch with a full party waits here. ${touch ? 'Tap a creature to move it to or from your party.' : 'Drag a creature to or from your party.'}`}
      onClose={close}
      actions={
        <Button icon="party" onClick={() => void navigate('/play/party')}>
          Party
        </Button>
      }
      toolbar={
        <div className={s.toolbar}>
          <div className={l.toolbar}>
            <TextField label="Search" hideLabel icon="search" type="search" placeholder="Search by name or species" value={draft} onChange={setDraft} className={s.search} />
            <Select
              label="Type"
              hideLabel
              value={type}
              options={[{ value: '' as TypeName | '', label: 'All types' }, ...TYPE_NAMES.map((t) => ({ value: t as TypeName | '', label: t }))]}
              onChange={(v) => setParam('type', v)}
            />
            <Select
              label="Sort"
              hideLabel
              value={sort}
              options={[
                { value: 'level', label: 'Sort: level' },
                { value: 'dex', label: 'Sort: Dex number' },
                { value: 'recent', label: 'Sort: most recent' },
              ]}
              onChange={(v) => setParam('sort', v)}
            />
            <Button icon="check" pressed={selecting} title={touch ? 'Pick several creatures' : 'Pick several creatures (or Ctrl / Shift + click one)'} onClick={() => setPicks(selecting ? null : [])}>
              Select
            </Button>
          </div>
          <div className={s.toolRow}>
            <div className={s.quick} role="group" aria-label="Show only">
              {QUICK_FILTERS.map((f) => {
                const on = params.get(f.key) === '1';
                return (
                  <Button key={f.key} size="sm" icon={f.icon} pressed={on} onClick={() => setParam(f.key, on ? null : '1')}>
                    {f.label}
                  </Button>
                );
              })}
            </div>
            {selecting && (
              <div className={s.picking} role="group" aria-label="Selected creatures">
                <span className={l.muted} role="status">
                  {pickNote}
                </span>
                {pickedBox.length > 0 && (
                  <Button size="sm" variant="primary" icon="party" disabled={toParty.length === 0} onClick={() => moveMany('withdraw', toParty)}>
                    {toParty.length > 0 ? `Move ${toParty.length} to party` : 'Move to party'}
                  </Button>
                )}
                {pickedParty.length > 0 && (
                  <Button size="sm" variant="primary" icon="box" disabled={toBox.length === 0} onClick={() => moveMany('deposit', toBox)}>
                    {toBox.length > 0 ? `Move ${toBox.length} to box` : 'Move to box'}
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>
      }
    >
      <section className={s.partyStrip} aria-label="Party">
        <span className={l.sectionTitle}>Party</span>
        <div className={s.partyTiles} {...partyRove.container}>
          {party.map((c) => tile(c, 'party'))}
          {Array.from({ length: Math.max(0, free) }, (_, k) => {
            const drop = dropOf(`slot-${k}`, 'box');
            return <div key={`slot-${k}`} className={cx(s.partyEmpty, drop !== null && s[drop])} data-testid="party-slot-empty" data-drop={drop ?? undefined} aria-hidden {...drag.target(`slot-${k}`, 'box', (id) => withdraw(id, null))} />;
          })}
        </div>
      </section>

      {/* breeding: eggs waiting in the box (carried ones count the steps; see the Party) */}
      <EggShelf place="box" title="Eggs in the box" />

      <div className={cx(s.body, selected !== null && s.withDetail)}>
        <div className={cx(s.gridCol, gridDrop !== null && s[gridDrop])} data-testid="box-drop" data-drop={gridDrop ?? undefined} {...drag.target('grid', 'party', deposit)}>
          {box.length === 0 ? (
            <EmptyState icon="box" title="Your box is empty" hint="Creatures you catch with a full party arrive here." />
          ) : filtered.length === 0 ? (
            <EmptyState icon="search" title="Nothing matches" hint="Clear the filters or try another search." action={<Button onClick={clearFilters}>Clear filters</Button>} />
          ) : (
            <>
              <div className={s.grid} {...gridRove.container}>
                {shown.map((c) => tile(c, 'box'))}
              </div>
              {pages > 1 && (
                <nav className={s.pager} aria-label="Box pages">
                  <Button size="sm" variant="ghost" icon="chevronLeft" disabled={page <= 1} onClick={() => setParam('page', String(page - 1))}>
                    Previous
                  </Button>
                  <span className={l.mono}>
                    {page} / {pages}
                  </span>
                  <Button size="sm" variant="ghost" disabled={page >= pages} onClick={() => setParam('page', String(page + 1))}>
                    Next
                  </Button>
                </nav>
              )}
            </>
          )}
        </div>
        {selected !== null && (
          <div className={s.detailCol}>
            <div className={s.moveBar}>
              {selectedInParty ? (
                <Button icon="box" disabled={party.length <= 1} title={party.length <= 1 ? LAST_TEXT : undefined} onClick={() => deposit(selected.id)}>
                  Move to box
                </Button>
              ) : isFallen(selected) ? (
                <p className={s.fallen}>
                  <Icon name="info" size="sm" />
                  {FALLEN_TEXT}
                </p>
              ) : free <= 0 ? (
                <SwapIn party={party} onSwap={(partyId) => withdraw(selected.id, partyId)} />
              ) : (
                <Button variant="primary" icon="party" onClick={() => withdraw(selected.id, null)}>
                  Move to party
                </Button>
              )}
            </div>
            <CreatureDetail creature={selected} fetcher={fetcher} isLastInParty={selectedInParty && party.length <= 1} />
          </div>
        )}
      </div>
    </Panel>
  );
}
