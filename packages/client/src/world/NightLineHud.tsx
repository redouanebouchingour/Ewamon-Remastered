/**
 * The night line of Stormrook on the screen (SPEC §20.9.9x): while the wire is out, the plan of the posts (which are coils, which hold somebody's lamp, what the line does so far, where you are and
 * which posts could be next), the count to three, the lamps and the metres. After the fifth lamp the length, your shortest, and the first names; the same names on the tally by the drum.
 */
import { useEffect, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { LINE, LINE_POSTS, lineCount, lineHomes, linePost, lineRefusal } from '@ewa/content';
import type { LineBoard } from '@ewa/protocol';
import { lineLive, metres, nightLineActions, useNightLineStore } from '../state/nightLine';
import { place } from '../state/windRound';
import { useSessionStore } from '../state/session';
import { usePadLook } from '../pad/store';
import { Button } from '../ui/Button';
import { cx } from '../ui/cx';
import s from './NightLineHud.module.css';

/** What the count says now. */
export function countWord(path: readonly string[]): string {
  const n = lineCount(path);
  return n === 0 ? 'Fresh: two posts will do.' : n < LINE.carry ? 'One more post, then a coil.' : 'Now a coil.';
}

const S = 1;
const at = (id: string | null): { readonly x: number; readonly z: number } => (id === null ? LINE.start : linePost(id)!);

export function Plan({ path, me }: { readonly path: readonly string[]; readonly me: { readonly x: number; readonly z: number } | null }) {
  const pts = [LINE.start, ...path.map((id) => at(id))];
  return (
    <svg className={s.plan} viewBox="-54 -46 110 96" role="img" aria-label="The posts of the night line">
      <rect x={-7} y={-38} width={14} height={12} className={s.house} />
      <polyline points={pts.map((p) => `${p.x * S},${p.z * S}`).join(' ')} className={s.wire} />
      {me !== null && path.length < LINE_POSTS.length && <line x1={pts.at(-1)!.x} y1={pts.at(-1)!.z} x2={me.x} y2={me.z} className={s.hand} />}
      <path d={`M${LINE.start.x - 3} ${LINE.start.z - 3} h6 v6 h-6 Z`} className={s.drum} />
      {LINE_POSTS.map((p) => {
        const on = path.includes(p.id); const can = me !== null && !on && lineRefusal(path, p.id) === null;
        return (
          <g key={p.id} transform={`translate(${p.x} ${p.z})`} className={cx(s.post, on && s.on, me !== null && !on && !can && s.off)}>
            {can && <circle r={4.4} className={s.can} />}
            {p.coil ? <path d="M-3 -2.6 h6 M-3 0 h6 M-3 2.6 h6" className={s.coil} /> : p.home !== null ? <path d="M0 -3.6 L3.2 0 L3.2 3.2 L-3.2 3.2 L-3.2 0 Z" /> : <circle r={1.7} />}
          </g>
        );
      })}
      {me !== null && <circle cx={me.x} cy={me.z} r={1.8} className={s.me} />}
    </svg>
  );
}

function Names({ board }: { readonly board: LineBoard }) {
  const me = useSessionStore((st) => st.profile?.username ?? ''); const { rows, mine } = board;
  const tam = Math.round(LINE.tamM * 10);
  return (
    <ol className={s.names}>
      {rows.length === 0 && <li className={s.note}>Nobody has strung it yet. The first name is free.</li>}
      {rows.map((r, i) => <li key={r.name} className={cx(s.name, r.name === me && s.mine)}><span className={s.rank}>{i + 1}</span><span className={s.who}>{r.name}</span><span className={s.m}>{metres(r.dm)} m</span></li>)}
      {mine !== null && mine.rank > rows.length && <li className={cx(s.name, s.mine)}><span className={s.rank}>{mine.rank}</span><span className={s.who}>{me}</span><span className={s.m}>{metres(mine.dm)} m</span></li>}
      <li className={cx(s.name, s.tam)}><span className={s.rank}>·</span><span className={s.who}>T. Ossory, when he had the word for it</span><span className={s.m}>{metres(tam)} m</span></li>
    </ol>
  );
}

function useTick(on: boolean): void {
  const [, set] = useState(0);
  useEffect(() => { if (!on) return; const id = setInterval(() => set((n) => n + 1), 120); return () => clearInterval(id); }, [on]);
}

export function NightLineHud() {
  const { path, dm, undo, whole, board } = useNightLineStore(useShallow((st) => st));
  const pad = usePadLook() !== null;
  useTick(path !== null);
  useEffect(() => {
    if (path === null) return;
    const onKey = (e: KeyboardEvent): void => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.code !== 'KeyQ' || !useNightLineStore.getState().undo || (e.target instanceof HTMLElement && e.target.closest('input, textarea') !== null)) return;
      e.preventDefault(); e.stopPropagation(); nightLineActions()?.untie();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [path]);

  const lamps = lineHomes();
  if (path !== null) {
    const n = lineCount(path); const got = lamps.filter((h) => path.includes(h.id)).length;
    return (
      <div className={s.layer} data-testid="nightline">
        <section className={s.card} aria-label="The night line">
          <div className={s.top}>
            <span className={s.count} role="img" aria-label={countWord(path)}>{['One', 'Two', 'Coil'].map((w, i) => <span key={w} className={cx(s.step, i < n && s.stepOn, i === n && s.stepNow)}>{w}</span>)}</span>
            <span className={s.fact}><strong>{got}</strong> of {lamps.length} lamps</span>
            <span className={s.fact}><strong>{metres(dm)}</strong> of {LINE.reelM} m</span>
          </div>
          <Plan path={path} me={lineLive} />
          <p className={s.note} role="status">{countWord(path)}</p>
          <div className={s.row}>
            <button type="button" className={s.small} disabled={!undo} onClick={() => nightLineActions()?.untie()}>Untie{!pad && <span className={s.key}> (Q)</span>}</button>
            <button type="button" className={s.small} onClick={() => nightLineActions()?.leave()}>Wind it up</button>
          </div>
        </section>
      </div>
    );
  }
  if (whole !== null) {
    return (
      <div className={s.layer}>
        <section className={cx(s.card, s.wide)} role="status">
          <header className={s.head}><span className={s.label}>All five lamps</span><span className={s.big}>{metres(whole.dm)} m</span></header>
          <Plan path={whole.path} me={null} />
          <p className={s.line}>
            {whole.first ? "It hangs. It isn't on yet: somebody will want to know what it costs. The meter-reader is by the east road."
              : whole.before === null || whole.dm < whole.before ? `${whole.before === null ? 'Your first' : `${metres(whole.before - whole.dm)} m shorter than your best`}. ${whole.board.mine === null ? '' : `${place(whole.board.mine.rank)} on the tally.`}` : `Your shortest is still ${metres(whole.best)} m, and that is the one that hangs.`}
          </p>
          {!whole.first && <Names board={whole.board} />}
          <div className={s.row}><Button variant="secondary" size="sm" onClick={() => nightLineActions()?.close()}>Close</Button></div>
        </section>
      </div>
    );
  }
  if (board !== null) {
    return (
      <div className={s.layer}>
        <section className={cx(s.card, s.wide)}><header className={s.head}><span className={s.label}>The tally</span></header><p className={s.line}>The shortest line that lights all five.</p><Names board={board} />
          <div className={s.row}><Button variant="secondary" size="sm" onClick={() => nightLineActions()?.close()}>Close</Button></div></section>
      </div>
    );
  }
  return null;
}
