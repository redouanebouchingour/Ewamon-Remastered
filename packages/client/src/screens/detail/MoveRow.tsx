/**
 * The one move row of the creature detail, its Teach lists and the learn-move prompt: the type icon, the name, then
 * type · power · accuracy, and PP or an action on the right. Its description shows in the app's tooltip on hover and
 * on keyboard focus: the row takes focus itself unless its action does (give that button the same `title`). By finger
 * there is no hover, so there it stands in the row.
 */
import type { ReactNode } from 'react';
import type { MoveDef } from '@ewa/core';
import { useTouchView } from '../../touch/device';
import { cx } from '../../ui/cx';
import { TypeBadge } from '../../ui/TypeBadge';
import s from './MoveRow.module.css';

/** "Ghost · Power 80 · 100% accuracy" */
export function moveFacts(def: MoveDef): string {
  return [def.type, def.power > 0 ? `Power ${def.power}` : 'Status', def.accuracy === null ? 'Never misses' : `${def.accuracy}% accuracy`].join(' · ');
}

export function MoveList({ label, children }: { readonly label: string; readonly children: ReactNode }) {
  return (
    <ul className={s.list} aria-label={label}>
      {children}
    </ul>
  );
}

export interface MoveRowProps {
  readonly move: MoveDef;
  /** the creature's own PP; without it the move's full PP is one of the facts */
  readonly pp?: { readonly pp: number; readonly ppMax: number };
  /** more facts after the move's own (a level, a price, why it cannot be taught) */
  readonly notes?: readonly string[];
  readonly action?: ReactNode;
  /** false when the row's action is focusable and carries the description */
  readonly focusable?: boolean;
}

export function MoveRow({ move, pp, notes = [], action, focusable = true }: MoveRowProps) {
  const facts = [moveFacts(move), ...(pp === undefined ? [`${move.pp} PP`] : []), ...notes].join(' · ');
  const { touch } = useTouchView();
  const low = pp !== undefined && pp.ppMax > 0 && pp.pp / pp.ppMax <= 0.25;
  return (
    <li data-testid="moverow" className={s.row} title={touch ? undefined : move.description} tabIndex={focusable ? 0 : undefined}>
      <TypeBadge type={move.type} size="sm" compact />
      <span className={s.text}>
        <span className={s.name}>{move.id}</span>
        <span className={s.facts}>{facts}</span>
        {touch && <span className={s.does}>{move.description}</span>}
      </span>
      {pp !== undefined && (
        <span className={cx(s.pp, low && s.low, pp.pp <= 0 && s.empty)}>
          {pp.pp}
          <span className={s.ppMax}>/{pp.ppMax} PP</span>
        </span>
      )}
      {action}
    </li>
  );
}
