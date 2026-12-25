/**
 * What the player hears or notices in a side story (SPEC §3.35): one line low in the picture, like a subtitle, no box and nothing to press. It goes by
 * itself. Reduced motion: it just appears (the --motion-* tokens are 0 ms then).
 */
import { useEffect } from 'react';
import { noNotice, useTaleStore } from '../state/tales';
import s from './TaleNotice.module.css';

export function TaleNotice() {
  const n = useTaleStore((st) => st.notice);
  useEffect(() => {
    if (n === null) return;
    const t = setTimeout(noNotice, n.ms);
    return () => clearTimeout(t);
  }, [n]);
  return (
    <p className={s.line} role="status" data-testid="tale-notice" hidden={n === null}>
      {n !== null && <span key={n.seq} className={s.text}>{n.text}</span>}
    </p>
  );
}
