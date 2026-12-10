import s from './Pips.module.css';
import { cx } from './cx';

export interface PipsProps {
  /** how many pips */
  readonly total: number;
  /** how many are lit, from the left */
  readonly lit: number;
  /** the words for assistive tech and the hover title ("Reached Stratum III") */
  readonly label: string;
  /** every pip lit and the row marked done (the Dreamrift: a cleared run) */
  readonly done?: boolean;
  readonly size?: 'sm' | 'md';
  readonly className?: string;
}

/**
 * A row of small slanted pips, lit from the left (the Dreamrift's depth as strata: Stratum I–III and the Deep; three hp
 * pips per crew member). Paper when lit, a hairline when not; `done` fills them hot. The words are the label.
 */
export function Pips({ total, lit, label, done = false, size = 'md', className }: PipsProps) {
  const n = Math.max(0, Math.min(total, Math.round(lit)));
  return (
    <span className={cx(s.pips, s[size], done && s.done, className)} role="img" aria-label={label} title={label} data-lit={n} data-testid="pips">
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={cx(s.pip, i < n && s.on)} aria-hidden />
      ))}
    </span>
  );
}
