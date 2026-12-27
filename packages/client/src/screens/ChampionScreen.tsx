/** `/play/champion` (.design/after-the-title.md): what a Champion has left to do, a few rows from their own save (data/whatsLeft.ts), each with one way there. */
import { useEffect, useMemo, useState } from 'react';
import type { TowerWeekView } from '@ewa/protocol';
import { navigateTo } from '../app/navigation';
import { isChampion, whatsLeft } from '../data/whatsLeft';
import type { Way } from '../data/whatsLeft';
import { apiFetch } from '../net/api';
import { getWorldSession } from '../net/WorldSession';
import { useTrailStore } from '../state/roamerTrail';
import { useSessionStore } from '../state/session';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { Panel } from '../ui/Panel';
import { useClosePanel } from './shared';
import s from './ChampionScreen.module.css';

function take(w: Way): void {
  if (w.kind === 'open') return navigateTo(w.to);
  getWorldSession().send('fastTravel', { zoneId: w.zoneId });
  navigateTo('/play');
}

export function ChampionScreen() {
  const close = useClosePanel();
  const progression = useSessionStore((st) => st.progression);
  const inventory = useSessionStore((st) => st.inventory);
  const zoneId = useSessionStore((st) => st.zoneId);
  const trail = useTrailStore((st) => st.trail);
  const [tower, setTower] = useState<TowerWeekView | null>(null);
  const [now] = useState(() => Date.now());
  useEffect(() => {
    const ctl = new AbortController();
    apiFetch('tower', { signal: ctl.signal }).then(setTower).catch(() => undefined);
    return () => ctl.abort();
  }, []);
  const left = useMemo(() => (progression === null || !isChampion(progression) ? null : whatsLeft({ progression, inventory, zoneId, trail, tower, now })), [progression, inventory, zoneId, trail, tower, now]);
  return (
    <Panel title="What is left" eyebrow="Champion of Ewa" subtitle="Everything you can still do, now that you are the Champion. There is no hurry." onClose={close}>
      {left === null ? (
        <EmptyState icon="star" title="You are not the Champion yet" hint="Beat the Champion in Solenne first. Then this page shows what you can still do." />
      ) : (
        <div className={s.screen} data-testid="champion">
          <ul className={s.list}>
            {left.open.map((r) => (
              <li key={r.id} className={s.row} data-row={r.id}>
                <div className={s.text}>
                  <h3 className={s.title}>{r.title}</h3>
                  <p className={s.line}>{r.line}</p>
                </div>
                <span className={s.count}>{r.count !== null && `${r.count.value} / ${r.count.target}`}</span>
                {r.way !== null && (
                  <Button size="sm" variant="secondary" className={s.go} onClick={() => take(r.way!)}>
                    {r.way.label}
                  </Button>
                )}
              </li>
            ))}
          </ul>
          {left.done.length > 0 && <p className={s.done}>Done: {left.done.join(' · ')}.</p>}
        </div>
      )}
    </Panel>
  );
}
