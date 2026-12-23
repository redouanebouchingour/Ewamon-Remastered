/**
 * "Teach" (inside the creature detail of /play/party and /play/box): the level-up moves the creature may know at its
 * level but does not (a skipped one is found again here), the TMs the player owns and, when the party screen was opened
 * from a move tutor (`?tutor=<npcId>`, World3D after the tutor's lines) and that tutor stands in the player's zone, the
 * tutor's moves at `MOVE_TUTOR_PRICE`. A level-up move and a TM teach through `POST /creature/:id/moves` (the TM is
 * kept); a tutor lesson through `POST /creature/:id/tutor { move, forget }`. With four moves known a modal asks which
 * one to forget. What is offered mirrors the server (`relearnableMoves`, `teachRefusal`); the server decides.
 */
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { MOVE_TUTOR_PRICE, zone as zoneDef } from '@ewa/content';
import type { NpcDef, ZoneId } from '@ewa/content';
import type { CreatureInstance } from '@ewa/core';
import { formatMoney } from '../app/TopBar';
import { displayName, move as moveDef, ownedTmMoves, teachRefusal } from '../data/content';
import { useSessionStore } from '../state/session';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { MoveButton } from '../ui/MoveButton';
import l from './layout.module.css';
import s from './TeachSection.module.css';
import { MoveList, MoveRow } from './detail/MoveRow';
import { relearnableMoves } from './detail/rules';
import type { IntentFetcher } from './shared';

type Via = 'level' | 'tm' | 'tutor';
type Picked = { readonly move: string; readonly via: Via } | null;

/** The tutor NPC `npcId` when it stands in `zoneId`, else null. */
export function tutorIn(zoneId: ZoneId | null, npcId: string | null): NpcDef | null {
  if (zoneId === null || npcId === null) return null;
  try {
    return zoneDef(zoneId).npcs.find((n) => n.id === npcId && n.tutor !== undefined) ?? null;
  } catch (_e) {
    return null;
  }
}

interface TeachRowProps {
  readonly c: CreatureInstance;
  readonly moveId: string;
  readonly via: Via;
  /** more facts for the row (a level, a price) */
  readonly notes?: readonly string[];
  /** why it cannot be taught now, or null */
  readonly refusal: string | null;
  readonly busy: boolean;
  readonly onTeach: () => void;
}

function TeachRow({ c, moveId, via, notes = [], refusal, busy, onTeach }: TeachRowProps) {
  const def = moveDef(moveId);
  if (def === undefined) return null;
  return (
    <MoveRow
      move={def}
      notes={refusal === null ? notes : [...notes, refusal]}
      focusable={refusal !== null}
      action={
        <Button
          size="sm"
          disabled={refusal !== null}
          busy={busy}
          onClick={onTeach}
          title={def.description}
          ariaLabel={`Teach ${moveId} to ${displayName(c)}${via === 'tutor' ? ' (tutor)' : ''}`}
        >
          Teach
        </Button>
      }
    />
  );
}

export function TeachSection({ creature: c, fetcher }: { readonly creature: CreatureInstance; readonly fetcher: IntentFetcher }) {
  const items = useSessionStore((st) => st.inventory?.items);
  const money = useSessionStore((st) => st.inventory?.money ?? 0);
  const zoneId = useSessionStore((st) => st.zoneId);
  const [params] = useSearchParams();
  const [picked, setPicked] = useState<Picked>(null);
  const tutor = tutorIn(zoneId, params.get('tutor'));
  const known = relearnableMoves(c);
  const free = new Set(known.map((k) => k.move));
  // a move it may know by level needs no TM: one row, not two
  const tms = ownedTmMoves(items).filter((m) => !free.has(m));
  const pickedDef = picked === null ? undefined : moveDef(picked.move);

  const busyFor = (move: string): boolean => fetcher.busy((p) => (p.intent === 'teach' || p.intent === 'tutor') && p['id'] === c.id && p['move'] === move);
  const send = (move: string, via: Via, forget: string | null): void => {
    if (via === 'tutor') {
      fetcher.submit({ intent: 'tutor', id: c.id, move, forget: forget ?? '', name: displayName(c) });
      return;
    }
    const ids = c.moves.map((m) => m.id);
    const moves = forget === null ? [...ids, move] : ids.map((m) => (m === forget ? move : m));
    fetcher.submit({ intent: 'teach', id: c.id, move, moves, name: displayName(c) });
  };
  const teach = (move: string, via: Via): void => {
    if (c.moves.length >= 4) setPicked({ move, via });
    else send(move, via, null);
  };

  return (
    <section className={l.section} aria-label="Teach">
      <h4 className={l.sectionTitle}>Teach</h4>
      {known.length > 0 && (
        <div className={s.group}>
          <h5 className={l.kvLabel}>Known by level</h5>
          <MoveList label="Known by level">
            {known.map((k) => (
              <TeachRow key={k.move} c={c} moveId={k.move} via="level" notes={[`Level ${k.level}`]} refusal={null} busy={busyFor(k.move)} onTeach={() => teach(k.move, 'level')} />
            ))}
          </MoveList>
        </div>
      )}
      {tutor !== null && (
        <div className={s.group}>
          <h5 className={l.kvLabel}>Move tutor</h5>
          <p className={l.caption}>
            {tutor.name} teaches for {formatMoney(MOVE_TUTOR_PRICE)} a lesson.
          </p>
          <MoveList label={`Moves ${tutor.name} teaches`}>
            {(tutor.tutor ?? []).map((m) => (
              <TeachRow
                key={m}
                c={c}
                moveId={m}
                via="tutor"
                notes={[formatMoney(MOVE_TUTOR_PRICE), ...(free.has(m) ? ['Free under Known by level'] : [])]}
                refusal={teachRefusal(c, m) ?? (money < MOVE_TUTOR_PRICE ? 'Not enough money' : null)}
                busy={busyFor(m)}
                onTeach={() => teach(m, 'tutor')}
              />
            ))}
          </MoveList>
        </div>
      )}
      {tms.length > 0 && (
        <div className={s.group}>
          <h5 className={l.kvLabel}>Your TMs</h5>
          <MoveList label="Your TMs">
            {tms.map((m) => (
              <TeachRow key={m} c={c} moveId={m} via="tm" refusal={teachRefusal(c, m)} busy={busyFor(m)} onTeach={() => teach(m, 'tm')} />
            ))}
          </MoveList>
        </div>
      )}
      <p className={l.caption}>
        {tms.length > 0 || tutor !== null
          ? 'TMs and tutors teach Normal-type moves and moves that share a type with the creature. TMs are kept after use.'
          : 'Town shops from Saltmourn on sell TMs, and they are never used up. Move tutors in Vesperveil and Skyrend teach for a fee.'}
      </p>
      <Modal
        open={picked !== null}
        size="md"
        title={picked === null ? '' : `Teach ${picked.move}`}
        description={picked === null ? undefined : `${displayName(c)} knows four moves. Choose one to forget.`}
        onClose={() => setPicked(null)}
        footer={
          <Button variant="ghost" onClick={() => setPicked(null)}>
            Cancel
          </Button>
        }
      >
        {pickedDef !== undefined && (
          <MoveList label="New move">
            <MoveRow move={pickedDef} />
          </MoveList>
        )}
        <div className={s.forget}>
          {c.moves.map((m) => {
            const md = moveDef(m.id);
            return md === undefined ? null : (
              <MoveButton
                key={m.id}
                move={md}
                pp={m.pp}
                ppMax={m.ppMax}
                onClick={() => {
                  if (picked !== null) send(picked.move, picked.via, m.id);
                  setPicked(null);
                }}
              />
            );
          })}
        </div>
      </Modal>
    </section>
  );
}
