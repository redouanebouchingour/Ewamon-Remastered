import type { ReactNode } from 'react';
import type { CreatureInstance } from '@ewa/core';
import { displayName, wornForm } from '../../data/content';
import { Button } from '../../ui/Button';
import { CreatureSprite } from '../../ui/CreatureSprite';
import l from '../layout.module.css';
import s from './pickers.module.css';

export interface TargetRowProps {
  readonly creature: CreatureInstance;
  /** why this creature cannot be picked; null when it can */
  readonly reason: string | null;
  readonly busy: boolean;
  readonly action: string;
  readonly ariaLabel: string;
  readonly onPick: () => void;
  readonly children: ReactNode;
}

/** One party member in a Bag picker. */
export function TargetRow({ creature: c, reason, busy, action, ariaLabel, onPick, children }: TargetRowProps) {
  return (
    <li className={s.target} data-target={c.id}>
      <CreatureSprite speciesId={c.speciesId} form={wornForm(c)?.id ?? null} shiny={c.isShiny === true} size="sm" />
      <span className={s.targetText}>
        <span className={s.targetName}>
          {displayName(c)} <span className={l.caption}>Lv {c.level}</span>
        </span>
        {children}
        {reason !== null && <span className={s.reason}>{reason}</span>}
      </span>
      <Button size="sm" variant="primary" disabled={reason !== null} busy={busy} ariaLabel={ariaLabel} onClick={onPick}>
        {action}
      </Button>
    </li>
  );
}
