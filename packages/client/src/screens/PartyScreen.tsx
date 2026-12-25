/**
 * `/play/party` (SPEC §20.9.3), Broadcast layout (2026-10-11): a lineup of the six slots as cards across the top
 * (type-colour slab with the sprite and slot number, name, level, skewed HP bar), keyboard-reorderable (Alt+↑/↓,
 * and Alt+←/→ along the row) and pointer-draggable; a reorder commits `POST /party/reorder` on drop (optimistic
 * order, reverted on error). The arrows alone move focus between the cards; an empty slot opens the box (with
 * nothing in the box they are no buttons, and the first one says what to do). Below: the
 * selected creature's detail band (`?c=<id>` keeps the selection across reloads). Empty: impossible (party ≥ 1).
 * Loading: none (store). Error: toast.
 */
import { useEffect, useMemo, useState } from 'react';
import type { DragEvent, KeyboardEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { FIELD_POWER_TEXT, FIELD_POWER_TYPE, fieldLead, fieldPowersOf, zone as zoneDef } from '@ewa/content';
import type { CreatureInstance } from '@ewa/core';
import { displayName, itemInfo, maxHpOf, typesOf, wornForm } from '../data/content';
import { openBuddyTalk } from '../state/buddy';
import { useSessionStore } from '../state/session';
import { useTouchView } from '../touch/device';
import { Button } from '../ui/Button';
import { badgesOf } from '../ui/CreatureCard';
import type { CreatureBadge } from '../ui/CreatureCard';
import { CreatureSprite } from '../ui/CreatureSprite';
import { cssVars } from '../ui/cssVars';
import { cx } from '../ui/cx';
import { EmptyState } from '../ui/EmptyState';
import { FormSigil, formKindsOf, formMarkLabel } from '../ui/FormSigil';
import { StatusChip, hpTone } from '../ui/HpBar';
import { Icon } from '../ui/Icon';
import type { IconName } from '../ui/Icon';
import { Panel } from '../ui/Panel';
import { CreatureDetail } from './CreatureDetail';
import { EggShelf } from './EggShelf';
import { useRoving } from './box/useRoving';
import s from './PartyScreen.module.css';
import { useClosePanel, useIntent } from './shared';

const EMPTY: readonly CreatureInstance[] = [];

export function moveInOrder(order: readonly string[], from: number, to: number): string[] {
  const next = [...order];
  const [item] = next.splice(from, 1);
  if (item !== undefined) next.splice(Math.max(0, Math.min(next.length, to)), 0, item);
  return next;
}

const MARK: Readonly<Record<CreatureBadge, { readonly icon: IconName; readonly label: string }>> = {
  favorite: { icon: 'star', label: 'Favourite' },
  locked: { icon: 'lock', label: 'Locked' },
  alpha: { icon: 'alpha', label: 'Alpha' },
  shiny: { icon: 'sparkle', label: 'Shiny' },
  listed: { icon: 'tag', label: 'Listed' },
  // challenge modes: a creature that fell in the run
  fallen: { icon: 'close', label: 'Fallen in the run' },
};

/** One lineup card: the type slab with the sprite and the slot number, then name · level · skewed HP bar. */
function LineupCard({ creature: c, slot, selected, leads, tabIndex, onSelect }: { readonly creature: CreatureInstance; readonly slot: number; readonly selected: boolean; readonly leads: boolean; readonly tabIndex: 0 | -1; readonly onSelect: () => void }) {
  // a held relic puts ravatar in its form: the form's art and types, and the powers they give
  const types = typesOf(c);
  const form = wornForm(c);
  // followers with field powers: what this creature does in the world when it leads (and walks behind the player)
  const powers = fieldPowersOf(types);
  const powerText = powers.length === 0 ? 'no field power' : `field power ${powers.map((p) => FIELD_POWER_TEXT[p].label).join(' and ')}`;
  const name = displayName(c);
  const max = maxHpOf(c);
  const frac = max > 0 ? Math.max(0, Math.min(1, c.hp / max)) : 0;
  const fainted = c.hp <= 0;
  const marks = badgesOf(c);
  // Majin / Tenjin: the species' form sigil joins the marks (the button's label says it)
  const formKinds = formKindsOf(c.speciesId);
  return (
    <button
      type="button"
      className={cx(s.card, selected && s.selected, fainted && s.fainted)}
      data-type={types[0] ?? 'Normal'}
      data-rove={c.id}
      tabIndex={tabIndex}
      aria-pressed={selected}
      aria-label={`${name}${form !== null ? ` in ${form.name}` : ''}, level ${c.level}, ${c.hp} of ${max} HP${fainted ? ', fainted' : ''}${formKinds.length > 0 ? `, ${formMarkLabel(formKinds).toLowerCase()}` : ''}, ${powerText}${leads ? ', walking with you' : ''}`}
      onClick={onSelect}
    >
      <span className={s.art}>
        <span className={s.slotNo} aria-hidden>
          {String(slot).padStart(2, '0')}
        </span>
        <CreatureSprite speciesId={c.speciesId} form={form?.id ?? null} shiny={c.isShiny === true} size="xl" className={s.sprite} />
        {(marks.length > 0 || formKinds.length > 0) && (
          <span className={s.marks} aria-hidden>
            {marks.map((b) => (
              <span key={b} className={s.mark} title={MARK[b].label}>
                <Icon name={MARK[b].icon} size="sm" />
              </span>
            ))}
            {formKinds.map((k) => (
              <span key={k} className={s.mark} title={formMarkLabel(k)} data-form={k}>
                <FormSigil kind={k} size="sm" />
              </span>
            ))}
          </span>
        )}
        {c.heldItem !== null && (
          <span className={s.held} title={`Holding ${itemInfo(c.heldItem).name}`} aria-hidden>
            <Icon name="bag" size="sm" />
          </span>
        )}
      </span>
      <span className={s.info}>
        <span className={s.nameRow}>
          <span className={s.name}>{name}</span>
          <span className={s.level}>
            Lv <b className={s.levelNum}>{c.level}</b>
          </span>
        </span>
        <span className={s.hpRow}>
          <span className={s.hpTrack}>
            <span className={cx(s.hpFill, s[hpTone(frac)])} style={cssVars({ '--p': frac })} />
          </span>
          <span className={s.hpNum}>
            {c.hp}
            <span className={s.hpMax}>/{max}</span>
          </span>
        </span>
        <span className={s.statusRow}>
          {fainted ? <span className={s.faintedTag}>Fainted</span> : c.status.map((st) => <StatusChip key={st} status={st} />)}
        </span>
        <span className={s.fieldRow} data-testid="party-field-power">
          {powers.length === 0 ? (
            <span className={s.fieldNone}>No field power</span>
          ) : (
            powers.map((p) => (
              <span key={p} className={s.fieldPower} data-type={FIELD_POWER_TYPE[p]} title={FIELD_POWER_TEXT[p].does}>
                {FIELD_POWER_TEXT[p].label}
              </span>
            ))
          )}
          {leads && <span className={s.leadsTag}>Walks with you</span>}
        </span>
      </span>
      <span className={s.bar} aria-hidden />
    </button>
  );
}

export function PartyScreen() {
  const close = useClosePanel();
  const navigate = useNavigate();
  // by finger a held card would start the browser's own drag: there two buttons move it along the row
  const { touch } = useTouchView();
  const party = useSessionStore((st) => st.inventory?.party ?? EMPTY);
  const boxEmpty = useSessionStore((st) => (st.inventory?.box.length ?? 0) === 0);
  const zoneId = useSessionStore((st) => st.zoneId);
  const [params, setParams] = useSearchParams();
  const fetcher = useIntent();
  const [optimistic, setOptimistic] = useState<readonly string[] | null>(null);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);

  // the store is the truth: drop the optimistic order once the action settled (success re-orders the store,
  // failure leaves it unchanged, so the order reverts)
  useEffect(() => {
    if (fetcher.idle) setOptimistic(null);
  }, [fetcher.idle]);

  const ordered = useMemo(() => {
    if (optimistic === null) return party;
    const byId = new Map(party.map((c) => [c.id, c]));
    return optimistic.map((id) => byId.get(id)).filter((c): c is CreatureInstance => c !== undefined);
  }, [party, optimistic]);

  const selectedId = params.get('c') ?? ordered[0]?.id ?? null;
  const selected = ordered.find((c) => c.id === selectedId) ?? ordered[0] ?? null;
  const selectedIndex = selected === null ? -1 : ordered.indexOf(selected);
  const select = (id: string): void => setParams((p) => {
    p.set('c', id);
    return p;
  }, { replace: true });

  const openBox = (): void => void navigate('/play/box');
  const empties = Array.from({ length: Math.max(0, 6 - ordered.length) }, (_, k) => ordered.length + k + 1);
  const rove = useRoving([...ordered.map((c) => c.id), ...(boxEmpty ? [] : empties.map((n) => `empty-${n}`))], selected?.id ?? null);

  const commit = (order: string[]): void => {
    setOptimistic(order);
    fetcher.submit({ intent: 'reorder', order });
  };

  const onKey = (e: KeyboardEvent<HTMLLIElement>, i: number): void => {
    if (!e.altKey) return;
    const back = e.key === 'ArrowUp' || e.key === 'ArrowLeft';
    const fwd = e.key === 'ArrowDown' || e.key === 'ArrowRight';
    if (!back && !fwd) return;
    e.preventDefault();
    const to = back ? i - 1 : i + 1;
    if (to < 0 || to >= ordered.length) return;
    commit(moveInOrder(ordered.map((c) => c.id), i, to));
  };

  const onDrop = (e: DragEvent<HTMLLIElement>, i: number): void => {
    e.preventDefault();
    if (dragFrom !== null && dragFrom !== i) commit(moveInOrder(ordered.map((c) => c.id), dragFrom, i));
    setDragFrom(null);
    setDragOver(null);
  };

  let healer = false;
  try {
    healer = zoneId !== null && zoneDef(zoneId).healer;
  } catch (_e) {
    healer = false;
  }

  const avgLevel = ordered.length === 0 ? 0 : Math.round(ordered.reduce((sum, c) => sum + c.level, 0) / ordered.length);
  const typeCount = new Set(ordered.flatMap((c) => typesOf(c))).size;
  const fainted = ordered.filter((c) => c.hp <= 0).length;
  // followers: the first creature still standing walks behind the player (and its field powers work)
  const walker = fieldLead(ordered)?.id ?? null;

  return (
    <Panel
      title="Party"
      eyebrow={`${ordered.length} / 6 slots`}
      subtitle={`${touch ? '' : 'Drag to reorder, or Alt + arrow keys. '}The first creature leads every battle and walks with you; its type gives it a field power.`}
      onClose={close}
      actions={
        <>
          <dl className={s.summary}>
            <div>
              <dt>Avg lv</dt>
              <dd>{avgLevel}</dd>
            </div>
            <div>
              <dt>Types</dt>
              <dd>{typeCount}</dd>
            </div>
            <div>
              <dt>Fainted</dt>
              <dd className={cx(fainted > 0 && s.summaryWarn)}>{fainted}</dd>
            </div>
          </dl>
          {healer && (
            <Button icon="heart" onClick={() => fetcher.submit({ intent: 'heal' })} busy={fetcher.busy((p) => p.intent === 'heal')}>
              Heal party
            </Button>
          )}
          <Button icon="box" onClick={openBox}>
            Box
          </Button>
        </>
      }
    >
      {ordered.length === 0 ? (
        <EmptyState icon="party" title="No party yet" hint="Your first partner comes from Prof. Wynn, in Mirevale." />
      ) : (
        <div className={s.screen}>
          <ol className={s.lineup} aria-label="Party order" {...rove.container}>
            {ordered.map((c, i) => (
              <li
                key={c.id}
                className={cx(s.slot, dragFrom === i && s.dragging, dragOver === i && dragFrom !== i && s.dropTarget)}
                draggable={!touch}
                onDragStart={(e) => {
                  setDragFrom(i);
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', c.id);
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(i);
                }}
                onDragLeave={() => setDragOver((v) => (v === i ? null : v))}
                onDragEnd={() => {
                  setDragFrom(null);
                  setDragOver(null);
                }}
                onDrop={(e) => onDrop(e, i)}
                onKeyDown={(e) => onKey(e, i)}
              >
                <LineupCard creature={c} slot={i + 1} selected={selected?.id === c.id} leads={c.id === walker} tabIndex={rove.tabIndexOf(c.id)} onSelect={() => select(c.id)} />
              </li>
            ))}
            {empties.map((n, k) => (
              <li key={`empty-${n}`} className={s.slot}>
                {boxEmpty ? (
                  // nothing to fill it with: one line on the first place, the others stay quiet
                  <div className={cx(s.emptySlot, s.emptyStill)}>
                    <span className={s.emptyNo} aria-hidden>
                      {String(n).padStart(2, '0')}
                    </span>
                    {k === 0 ? <span className={s.emptyLine}>Catch another to walk with you</span> : <span className="visually-hidden">Empty slot {n}</span>}
                  </div>
                ) : (
                  <button type="button" className={s.emptySlot} data-rove={`empty-${n}`} tabIndex={rove.tabIndexOf(`empty-${n}`)} aria-label={`Empty slot ${n}: open the box`} onClick={openBox}>
                    <span className={s.emptyNo}>{String(n).padStart(2, '0')}</span>
                    <span className={s.emptyText}>
                      <Icon name="plus" size="sm" /> Fill from your box
                    </span>
                  </button>
                )}
              </li>
            ))}
          </ol>
          {/* breeding: the eggs carried beside the party (they never take a slot) count the steps walked */}
          <EggShelf place="party" title="Eggs you carry" />
          {selected !== null && (
            <CreatureDetail
              creature={selected}
              fetcher={fetcher}
              isLastInParty={ordered.length <= 1}
              layout="band"
              slot={selectedIndex + 1}
              extraActions={
                <>
                  {/* LLM feature 6: talk with this creature (over the world: the panel closes) */}
                  <Button
                    size="sm"
                    ariaLabel={`Talk with ${displayName(selected)}`}
                    onClick={() => {
                      close();
                      void openBuddyTalk(selected.id);
                    }}
                  >
                    Talk
                  </Button>
                  {touch && ordered.length > 1 && (
                    <span className={s.order} role="group" aria-label={`Move ${displayName(selected)} in the row`}>
                      {([-1, 1] as const).map((step) => (
                        <Button
                          key={step}
                          size="sm"
                          icon={step < 0 ? 'chevronLeft' : 'chevronRight'}
                          ariaLabel={step < 0 ? 'Move one place forward' : 'Move one place back'}
                          disabled={!fetcher.idle || selectedIndex + step < 0 || selectedIndex + step >= ordered.length}
                          onClick={() => {
                            // it stays the one in hand, also when nothing was picked yet (then the first is)
                            select(selected.id);
                            commit(moveInOrder(ordered.map((c) => c.id), selectedIndex, selectedIndex + step));
                          }}
                        >
                          {null}
                        </Button>
                      ))}
                    </span>
                  )}
                  {selectedIndex > 0 ? (
                  <Button
                    variant="primary"
                    size="sm"
                    busy={fetcher.busy((p) => p.intent === 'reorder')}
                    onClick={() => commit(moveInOrder(ordered.map((c) => c.id), selectedIndex, 0))}
                  >
                    Set lead
                  </Button>
                ) : (
                  <span className={s.leadTag}>Leads every battle</span>
                )}
                </>
              }
            />
          )}
        </div>
      )}
    </Panel>
  );
}
