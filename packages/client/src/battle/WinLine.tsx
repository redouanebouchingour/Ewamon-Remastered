/**
 * After a plain wild battle: who earned what, in one line, its bar filling to the next level (state/winLine.ts). It stands over
 * the arena's last moment and the first steps back in the grass. Nothing to press.
 */
import { useEffect, useState } from 'react';
import { researchLine, researchShown, useResearchNews } from '../state/researchNews';
import { WIN_LINE_MS, useWinLine } from '../state/winLine';
import { useUiStore } from '../state/ui';
import { CreatureSprite } from '../ui/CreatureSprite';
import { cssVars } from '../ui/cssVars';
import s from './WinLine.module.css';

export function WinLine() {
  const line = useWinLine((st) => st.line);
  // the next battle has the screen
  const fighting = useUiStore((st) => st.battle !== null && st.battle.result === null);
  const [research, setResearch] = useState<readonly string[]>([]);
  const id = line?.id ?? null;
  useEffect(() => {
    if (id === null) return;
    setResearch(useResearchNews.getState().held.map(researchLine));
    researchShown();
    const t = setTimeout(() => useWinLine.setState({ line: null }), WIN_LINE_MS);
    return () => clearTimeout(t);
  }, [id]);
  useEffect(() => {
    if (fighting) useWinLine.setState({ line: null });
  }, [fighting]);
  if (line === null) return null;
  const e = line.earned;
  const side = [
    ...(line.money > 0 ? [`+${line.money.toLocaleString('en-US')} money`] : []),
    ...(line.trainerExp > 0 ? [`+${line.trainerExp} trainer exp`] : []),
    ...research,
  ];
  return (
    <div className={s.layer} role="status" aria-live="polite">
      <div key={line.id} className={s.line} data-testid="win-line" data-kind={line.kind}>
        {e === null ? (
          <span className={s.name}>{line.kind === 'fled' ? 'Got away safely' : 'You won'}</span>
        ) : (
          <>
            <CreatureSprite speciesId={e.speciesId} shiny={e.shiny} size="sm" />
            <span className={s.earned}>
              <span className={s.row}>
                <span className={s.name}>{e.name}</span>
                <span className={s.exp}>+{e.exp} exp</span>
                <span className={s.level}>{e.grew ? `Grew to Lv ${e.level}` : `Lv ${e.level}`}</span>
              </span>
              <span className={s.track} aria-hidden>
                <span className={s.fill} style={cssVars({ '--from': e.from, '--to': e.to })} />
              </span>
            </span>
          </>
        )}
        {side.length > 0 && (
          <span className={s.side}>
            {side.map((x) => (
              <span key={x}>{x}</span>
            ))}
          </span>
        )}
      </div>
    </div>
  );
}
