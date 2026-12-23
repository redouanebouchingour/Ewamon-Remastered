/**
 * Which party member an item goes to. "Use" stays open so several can be used in a row: HP and the count follow the
 * server's answers in place, and the Bag closes it once the last one is spent. "Give" (and a stone, which hands over
 * to the evolve prompt) closes on the click.
 */
import { useEffect, useRef, useState } from 'react';
import type { CreatureInstance } from '@ewa/core';
import { isStone, noEffectReason } from '../../data/bag';
import type { BagRow } from '../../data/bag';
import { MULTI_USE_ITEMS, displayName, itemInfo, maxHpOf } from '../../data/content';
import { Button } from '../../ui/Button';
import { Stepper } from '../../ui/Field';
import { HpBar } from '../../ui/HpBar';
import { Modal } from '../../ui/Modal';
import l from '../layout.module.css';
import type { IntentFetcher } from '../shared';
import { TargetRow } from './TargetRow';
import s from './pickers.module.css';
import type { ItemQueue } from './useItemQueue';

export interface ItemPickerProps {
  readonly mode: 'use' | 'give';
  readonly row: BagRow;
  readonly party: readonly CreatureInstance[];
  readonly queue: ItemQueue;
  readonly fetcher: IntentFetcher;
  readonly onClose: () => void;
}

export function ItemPicker({ mode, row, party, queue, fetcher, onClose }: ItemPickerProps) {
  const [wanted, setQty] = useState(1);
  const list = useRef<HTMLUListElement>(null);
  const last = useRef<string | null>(null);
  const { info, count } = row;
  const give = mode === 'give';
  const multi = !give && MULTI_USE_ITEMS.has(info.id);
  const qty = multi ? Math.min(wanted, count) : 1;

  // a busy button drops the keyboard focus: hand it back, to the next useful button when this one is done
  const busy = last.current !== null && queue.busy(last.current);
  useEffect(() => {
    const id = last.current;
    if (busy || id === null || list.current === null) return;
    last.current = null;
    if (document.activeElement !== null && document.activeElement !== document.body) return;
    const button =
      list.current.querySelector<HTMLButtonElement>(`[data-target="${id}"] button:not(:disabled)`) ??
      list.current.querySelector<HTMLButtonElement>('button:not(:disabled)') ??
      list.current.closest('[role="dialog"]')?.querySelector<HTMLButtonElement>('button:not(:disabled)');
    button?.focus();
  }, [busy]);

  const pick = (c: CreatureInstance): void => {
    if (give) {
      fetcher.submit({ intent: 'give', id: c.id, ability: c.ability, heldItem: info.id, name: displayName(c) });
      onClose();
      return;
    }
    // the uses still on their way may already take the last one
    if (queue.pending(info.id) + qty > count) return;
    last.current = c.id;
    queue.add({ item: info.id, target: c.id, qty });
    if (isStone(info.id)) onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={give ? `Give ${info.name}` : `Use ${info.name}`}
      description={give ? 'The creature holds it in battle. Anything it already holds goes back into your bag.' : info.description}
      footer={
        <Button variant="ghost" onClick={onClose}>
          {give ? 'Cancel' : 'Done'}
        </Button>
      }
    >
      <div className={l.stack}>
        <div className={l.rowBetween}>
          <span className={l.kvLabel}>In your bag</span>
          <span className={s.left} data-testid="picker-count">
            ×{count}
          </span>
        </div>
        {multi && (
          <div className={l.rowBetween}>
            <span className={l.kvLabel}>How many</span>
            <Stepper label={`${info.name} quantity`} value={qty} min={1} max={Math.min(99, count)} onChange={setQty} />
          </div>
        )}
        <ul ref={list} className={s.targets} aria-label="Party">
          {party.map((c) => {
            const reason = give ? (c.heldItem === info.id ? `Already holds ${info.name}` : null) : noEffectReason(info.id, c);
            return (
              <TargetRow
                key={c.id}
                creature={c}
                reason={reason}
                busy={!give && queue.busy(c.id)}
                action={give ? 'Give' : 'Use'}
                ariaLabel={`${give ? 'Give' : 'Use'} ${info.name} ${give ? 'to' : 'on'} ${displayName(c)}`}
                onPick={() => pick(c)}
              >
                {give ? (
                  <span className={l.caption}>{c.heldItem === null ? 'Holds nothing' : `Holds ${itemInfo(c.heldItem).name}`}</span>
                ) : (
                  <HpBar hp={c.hp} maxHp={maxHpOf(c)} status={c.status} size="sm" showNumbers />
                )}
              </TargetRow>
            );
          })}
        </ul>
      </div>
    </Modal>
  );
}
