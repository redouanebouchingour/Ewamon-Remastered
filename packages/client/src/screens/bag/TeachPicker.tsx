/**
 * Teaching a TM from the Bag: who learns it, then (with four moves known) which move makes room. The same `teach`
 * intent on /play/party as the Teach section of the creature detail; the server decides.
 */
import { useEffect, useRef, useState } from 'react';
import type { CreatureInstance } from '@ewa/core';
import { displayName, move as moveDef, teachRefusal } from '../../data/content';
import { Button } from '../../ui/Button';
import { Modal } from '../../ui/Modal';
import { MoveButton } from '../../ui/MoveButton';
import { TypeBadge } from '../../ui/TypeBadge';
import l from '../layout.module.css';
import type { IntentFetcher } from '../shared';
import { TargetRow } from './TargetRow';
import s from './pickers.module.css';

export interface TeachPickerProps {
  readonly move: string;
  readonly party: readonly CreatureInstance[];
  /** the /play/party fetcher */
  readonly fetcher: IntentFetcher;
  readonly onClose: () => void;
}

export function TeachPicker({ move, party, fetcher, onClose }: TeachPickerProps) {
  const [learnerId, setLearner] = useState<string | null>(null);
  const forget = useRef<HTMLDivElement>(null);
  const learner = party.find((c) => c.id === learnerId) ?? null;
  const def = moveDef(move);

  // the pressed Teach button is gone in the second step: the keyboard goes on at the first move
  useEffect(() => {
    if (learnerId !== null) forget.current?.querySelector('button')?.focus();
  }, [learnerId]);

  const send = (c: CreatureInstance, replaced: string | null): void => {
    const ids = c.moves.map((m) => m.id);
    const moves = replaced === null ? [...ids, move] : ids.map((m) => (m === replaced ? move : m));
    fetcher.submit({ intent: 'teach', id: c.id, move, moves, name: displayName(c) });
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`Teach ${move}`}
      description={learner === null ? 'The TM is kept after use, so the whole party can learn from it.' : `${displayName(learner)} knows four moves. Choose one to forget.`}
      footer={
        <>
          {learner !== null && (
            <Button variant="secondary" onClick={() => setLearner(null)}>
              Back
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
        </>
      }
    >
      <div className={l.stack}>
        {def !== undefined && (
          <div className={s.moveInfo}>
            <TypeBadge type={def.type} size="sm" />
            <span className={l.caption}>
              {def.power > 0 ? `Power ${def.power}` : 'Status'} · {def.accuracy === null ? 'never misses' : `${def.accuracy}%`} · {def.pp} PP
            </span>
          </div>
        )}
        {learner === null ? (
          <ul className={s.targets} aria-label="Party">
            {party.map((c) => {
              const reason = teachRefusal(c, move);
              return (
                <TargetRow
                  key={c.id}
                  creature={c}
                  reason={reason}
                  busy={false}
                  action="Teach"
                  ariaLabel={`Teach ${move} to ${displayName(c)}`}
                  onPick={() => (c.moves.length >= 4 ? setLearner(c.id) : send(c, null))}
                >
                  {reason === null && <span className={l.caption}>{c.moves.length >= 4 ? 'Can learn it by forgetting a move' : 'Can learn it'}</span>}
                </TargetRow>
              );
            })}
          </ul>
        ) : (
          <div ref={forget} className={s.forget} role="group" aria-label="Move to forget">
            {learner.moves.map((m) => {
              const known = moveDef(m.id);
              return known === undefined ? null : <MoveButton key={m.id} move={known} pp={m.pp} ppMax={m.ppMax} onClick={() => send(learner, m.id)} />;
            })}
          </div>
        )}
      </div>
    </Modal>
  );
}
