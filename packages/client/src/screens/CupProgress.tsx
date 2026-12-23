/**
 * The Weekly Cup's rewards on the PvP screen (GET /arena `cupProgress`): the wins toward the next one, then every
 * milestone with what it pays. The server grants them at the win that reaches them; there is nothing to claim.
 */
import type { ArenaCupProgress } from '@ewa/protocol';
import { itemInfo } from '../data/content';
import { cx } from '../ui/cx';
import { Icon } from '../ui/Icon';
import { ItemGlyph } from '../ui/ItemGlyph';
import { ProgressBar } from '../ui/ProgressBar';
import s from './CupProgress.module.css';

const wins = (n: number): string => `${n} ${n === 1 ? 'win' : 'wins'}`;

export function CupProgress({ progress }: { readonly progress: ArenaCupProgress }) {
  const next = progress.milestones.find((m) => !m.reached);
  const line = next === undefined ? 'You have every reward of this week’s cup.' : `Wins ${progress.wins} of ${next.wins} to the next reward`;
  return (
    <div className={s.cup} data-testid="pvp-cup-progress">
      <p className={s.line}>{line}</p>
      {next !== undefined && <ProgressBar size="sm" value={progress.wins / next.wins} label="Cup wins to the next reward" valueText={`${progress.wins} of ${next.wins}`} />}
      <ul className={s.list} aria-label="Rewards of this week’s cup">
        {progress.milestones.map((m) => (
          <li key={m.id} className={cx(s.row, m.reached && s.reached)}>
            <span className={s.wins}>{wins(m.wins)}</span>
            <span className={s.items}>
              {Object.entries(m.items).map(([id, qty]) => {
                const item = itemInfo(id);
                return (
                  <span key={id} className={s.item}>
                    <ItemGlyph id={id} kind={item.kind} />
                    {qty} × {item.name}
                  </span>
                );
              })}
            </span>
            <span className={s.state}>
              {m.reached ? (
                <>
                  <Icon name="check" size="sm" /> Received
                </>
              ) : (
                `${m.wins - progress.wins} to go`
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className={s.note}>Rewards go straight into your bag. The count starts again with the next cup.</p>
    </div>
  );
}
