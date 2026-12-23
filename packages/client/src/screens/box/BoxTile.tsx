/** One creature of the box screen (party strip or grid): the shared tile, draggable, with a tick box while selecting. */
import type { ComponentProps } from 'react';
import type { CreatureInstance } from '@ewa/core';
import { CreatureCard } from '../../ui/CreatureCard';
import type { CardPress } from '../../ui/CreatureCard';
import { Icon } from '../../ui/Icon';
import { cx } from '../../ui/cx';
import { statCard } from './statCard';
import s from './BoxTile.module.css';

export interface BoxTileProps {
  readonly creature: CreatureInstance;
  readonly selected: boolean;
  /** null: not selecting; else whether this one is picked */
  readonly picked: boolean | null;
  readonly held: boolean;
  /** 'open' = the held creature may land here, 'over' = it would now */
  readonly drop?: 'open' | 'over' | null;
  readonly tabIndex: 0 | -1;
  readonly onPress: (c: CreatureInstance, e: CardPress) => void;
  /** the drag source and drop target handlers (`useTileDrag`) */
  readonly drag: ComponentProps<'div'>;
}

export function BoxTile({ creature: c, selected, picked, held, drop = null, tabIndex, onPress, drag }: BoxTileProps) {
  return (
    <div className={cx(s.tile, held && s.held, drop !== null && s[drop])} data-testid="box-tile" data-creature={c.id} data-drop={drop ?? undefined} {...drag}>
      <CreatureCard creature={c} variant="tile" selected={picked ?? selected} title={statCard(c)} rove={c.id} tabIndex={tabIndex} onClick={(e) => onPress(c, e)} />
      {picked !== null && (
        <span className={cx(s.tick, picked && s.ticked)} aria-hidden>
          {picked && <Icon name="check" size="sm" />}
        </span>
      )}
    </div>
  );
}
