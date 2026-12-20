/**
 * Ewa Utopia's lead strike (SPEC §20.4.15): the numbers that float up from a struck creature, with its hp after as a
 * thin bar: the lead's blow in white (gold on a crit), the roamer's answer in red. Placed where the world projected the
 * creature when the blow landed (`--x` / `--y`), they rise and fade by CSS. Fed by `useThrowUiStore.pops`.
 */
import { useEffect } from 'react';
import { POP_MS, useThrowUiStore } from '../state/throwUi';
import { cssVars } from '../ui/cssVars';
import s from './StrikePops.module.css';

export function StrikePops() {
  const pops = useThrowUiStore((st) => st.pops);
  const prune = useThrowUiStore((st) => st.prunePops);
  useEffect(() => {
    if (pops.length === 0) return;
    const id = window.setTimeout(() => prune(performance.now()), POP_MS + 50);
    return () => window.clearTimeout(id);
  }, [pops, prune]);
  if (pops.length === 0) return null;
  return (
    <div className={s.layer} aria-hidden="true">
      {pops.map((p) => (
        <div key={p.id} className={s.pop} data-kind={p.kind} data-crit={p.crit || undefined} style={cssVars({ '--x': `${p.x}px`, '--y': `${p.y}px`, '--hp': p.hp ?? 0 })}>
          <span className={s.text}>{p.text}</span>
          {p.hp !== null && (
            <span className={s.bar}>
              <span className={s.fill} />
            </span>
          )}
        </div>
      ))}
    </div>
  );
}
