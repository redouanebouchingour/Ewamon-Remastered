import type { KeyboardEvent, MouseEvent, ReactNode } from 'react';
import type { CreatureInstance } from '@ewa/core';
import { displayName, itemInfo, maxHpOf, typesOf, wornForm } from '../data/content';
import s from './CreatureCard.module.css';
import { CreatureSprite } from './CreatureSprite';
import { cx } from './cx';
import { FormMark } from './FormSigil';
import { HpBar } from './HpBar';
import { Icon } from './Icon';
import type { IconName } from './Icon';
import { TypeBadge } from './TypeBadge';
import { FALLEN_RIBBON } from '@ewa/content';

export type CreatureBadge = 'favorite' | 'locked' | 'alpha' | 'shiny' | 'listed' | 'fallen';

/** The press that chose a card: a click, or Enter / Space (its Ctrl / Shift state starts a multi-selection in the box). */
export type CardPress = MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>;

/** SPEC §20.2.4 props, plus `caption` (showcase flavour line), `trailing` (row-end slot) and the grid ones. */
export interface CreatureCardProps {
  readonly creature: CreatureInstance;
  readonly variant?: 'row' | 'tile' | 'showcase';
  readonly selected?: boolean;
  readonly draggable?: boolean;
  readonly onClick?: (e: CardPress) => void;
  readonly badges?: readonly CreatureBadge[];
  readonly caption?: string;
  readonly trailing?: ReactNode;
  /** a tile's hover / focus text (default: name and level); lines split on \n */
  readonly title?: string;
  /** in a roving grid: the tile's id for the arrow keys, and whether it is the grid's Tab stop */
  readonly rove?: string;
  readonly tabIndex?: 0 | -1;
  readonly className?: string;
}

const BADGE_ICON: Readonly<Record<CreatureBadge, IconName>> = { favorite: 'star', locked: 'lock', alpha: 'alpha', shiny: 'sparkle', listed: 'tag', fallen: 'close' };
const BADGE_LABEL: Readonly<Record<CreatureBadge, string>> = { favorite: 'Favourite', locked: 'Locked', alpha: 'Alpha', shiny: 'Shiny', listed: 'Listed', fallen: 'Fallen in the run' };

/** favourite / locked / alpha / shiny (Phase D4) from the instance itself; `listed` only when the caller says so. */
export function badgesOf(c: CreatureInstance, extra: readonly CreatureBadge[] = []): CreatureBadge[] {
  const out: CreatureBadge[] = [];
  if (c.favorite) out.push('favorite');
  if (c.locked) out.push('locked');
  if (c.isAlpha) out.push('alpha');
  if (c.isShiny === true) out.push('shiny');
  // challenge modes: a creature that fell in the run
  if (c.ribbons.includes(FALLEN_RIBBON)) out.push('fallen');
  for (const b of extra) if (!out.includes(b)) out.push(b);
  return out;
}

function Badges({ list }: { readonly list: readonly CreatureBadge[] }) {
  if (list.length === 0) return null;
  return (
    <span className={s.badges}>
      {list.map((b) => (
        <span key={b} className={cx(s.badge, s[`badge_${b}`])} title={BADGE_LABEL[b]}>
          <Icon name={BADGE_ICON[b]} size="sm" label={BADGE_LABEL[b]} />
        </span>
      ))}
    </span>
  );
}

export function CreatureCard({
  creature,
  variant = 'row',
  selected = false,
  draggable = false,
  onClick,
  badges,
  caption,
  trailing,
  title,
  rove,
  tabIndex = 0,
  className,
}: CreatureCardProps) {
  const types = typesOf(creature);
  const form = wornForm(creature)?.id ?? null;
  const name = displayName(creature);
  const maxHp = maxHpOf(creature);
  const list = badges ?? badgesOf(creature);
  const interactive = onClick !== undefined;
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>): void => {
    if (onClick !== undefined && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      onClick(e);
    }
  };
  const common = {
    'data-testid': 'creaturecard',
    'data-type': types[0] ?? 'Normal',
    role: interactive ? 'button' : undefined,
    tabIndex: interactive ? tabIndex : undefined,
    'data-rove': rove,
    'aria-pressed': interactive ? selected : undefined,
    'aria-label': interactive ? `${name}, level ${creature.level}` : undefined,
    draggable: draggable || undefined,
    onClick,
    onKeyDown: interactive ? onKeyDown : undefined,
  } as const;

  if (variant === 'tile') {
    return (
      <div {...common} className={cx(s.card, s.tile, interactive && s.interactive, selected && s.selected, draggable && s.draggable, className)} title={title ?? `${name} · Lv ${creature.level}`}>
        <CreatureSprite speciesId={creature.speciesId} form={form} shiny={creature.isShiny === true} size="lg" className={s.tileSprite} />
        <span className={s.tileLevel}>{creature.level}</span>
        <Badges list={list} />
        <FormMark speciesId={creature.speciesId} className={s.tileForm} />
      </div>
    );
  }

  if (variant === 'showcase') {
    return (
      <div {...common} className={cx(s.card, s.showcase, interactive && s.interactive, selected && s.selected, className)}>
        <span className={s.showcaseGlow} aria-hidden />
        <CreatureSprite speciesId={creature.speciesId} form={form} shiny={creature.isShiny === true} size="xl" />
        <div className={s.showcaseText}>
          <h3 className={s.showcaseName}>{name}</h3>
          <div className={s.types}>{types.map((t) => <TypeBadge key={t} type={t} size="sm" />)}</div>
          {caption !== undefined && <p className={s.caption}>{caption}</p>}
        </div>
        {selected && (
          <span className={s.check} aria-hidden>
            <Icon name="check" size="sm" />
          </span>
        )}
      </div>
    );
  }

  const held = creature.heldItem === null ? null : itemInfo(creature.heldItem);
  return (
    <div {...common} className={cx(s.card, s.row, interactive && s.interactive, selected && s.selected, draggable && s.draggable, className)}>
      <CreatureSprite speciesId={creature.speciesId} form={form} shiny={creature.isShiny === true} size="md" />
      <div className={s.rowMain}>
        <div className={s.rowTop}>
          <span className={s.name}>{name}</span>
          <span className={s.level}>Lv {creature.level}</span>
          <Badges list={list} />
          <FormMark speciesId={creature.speciesId} className={list.length === 0 ? s.formEnd : undefined} />
        </div>
        <div className={s.rowMid}>
          <div className={s.types}>{types.map((t) => <TypeBadge key={t} type={t} size="sm" compact />)}</div>
          {held !== null && (
            <span className={s.held} title={`Holding ${held.name}`}>
              <Icon name="bag" size="sm" />
              {held.name}
            </span>
          )}
        </div>
        <HpBar hp={creature.hp} maxHp={maxHp} showNumbers status={creature.status} size="sm" />
      </div>
      {trailing}
    </div>
  );
}
