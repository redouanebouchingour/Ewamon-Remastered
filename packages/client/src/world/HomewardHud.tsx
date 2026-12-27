/**
 * The walk home in Vesperveil on the screen (SPEC §20.9.9y): while somebody is behind the player, the candle (two lengths of light, two of dark), what is heard in the dark and what was heard before, and what
 * the Ewamon beside them can do. After it, how it ended; at a cord, its names. It never says which door: that is for looking.
 */
import { useEffect, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { HOMEWARD, homeDoor, homeLight, homeSign } from '@ewa/content';
import { homeLive, homewardActions, useHomewardStore } from '../state/homeward';
import type { HomeCard, HomewardState } from '../state/homeward';
import { usePadLook } from '../pad/store';
import { Button } from '../ui/Button';
import { cx } from '../ui/cx';
import n from './NightLineHud.module.css';
import s from './HomewardHud.module.css';

/** What the candle says now. */
export function candleWord(st: Pick<HomewardState, 'lit' | 'looking' | 'wrong' | 'behind' | 'help' | 'partner'>): string {
  if (st.lit) return st.looking ? "Don't look round." : st.behind ? 'The ghost has fallen behind. Stop and wait for it.' : 'The ghost is walking behind you. Keep going, and do not look round.';
  if (st.wrong) return 'This is the wrong house. The candle has gone out.';
  return st.help === 'dark' ? `The candle has gone out. ${st.partner} can see in the dark, and the ghost follows ${st.partner}.` : 'The candle has gone out. Stand still and wait.';
}

const ENDED: Readonly<Record<Extract<HomeCard, { event: 'end' }>['why'], string>> = {
  looked: 'You looked round, and the ghost is gone. The lantern is back on its hook by the graves. You can try again.',
  lost: 'You walked too fast, and the ghost lost you. The lantern is back on its hook. You can try again.',
  left: 'You stopped. The ghost turned round, and the lantern went back to its hook by itself.',
  time: 'It took too long, and the candle has burned down. The lantern is back on its hook.',
};

function Candle({ lit, part }: { readonly lit: boolean; readonly part: number }) {
  const all = HOMEWARD.lit + HOMEWARD.dark; const from = lit ? 0 : HOMEWARD.lit; const span = lit ? HOMEWARD.lit : HOMEWARD.dark; const at = from + Math.min(span - 0.001, part * span);
  return (
    <svg className={s.candle} viewBox={`0 0 ${all * 25} 10`} preserveAspectRatio="none" aria-hidden="true">
      {Array.from({ length: all }, (_, i) => {
        const done = Math.min(1, Math.max(0, at - i));
        return <g key={i}><rect x={i * 25 + 1} y={1} width={23} height={8} className={i < HOMEWARD.lit ? s.light : s.dark} />{done > 0 && <rect x={i * 25 + 1} y={1} width={23 * done} height={8} className={s.burnt} />}</g>;
      })}
      <rect x={at * 25} y={0} width={1.6} height={10} className={s.now} />
    </svg>
  );
}

function useTick(on: boolean): void {
  const [, set] = useState(0);
  useEffect(() => { if (!on) return; const id = setInterval(() => set((k) => k + 1), 100); return () => clearInterval(id); }, [on]);
}

function Result({ card }: { readonly card: HomeCard }) {
  if (card.event === 'end') return <section className={cx(n.card, n.wide)} role="status"><p className={n.line}>{ENDED[card.why]}</p></section>;
  const close = <div className={n.row}><Button variant="secondary" size="sm" onClick={() => homewardActions()?.close()}>Close</Button></div>;
  if (card.event === 'home') {
    return (
      <section className={cx(n.card, n.wide)} role="status">
        <header className={n.head}><span className={n.label}>Home</span></header>
        <p className={cx(n.line, s.who)}>{homeLight(card.light)?.name}</p>
        <p className={n.line}>{homeLight(card.light)?.bye}</p>
        <p className={n.note}>{card.front ? 'You never looked round, and you found the right door at once. Well done!' : 'You brought the ghost home. Your name now hangs on the cord by the door.'}</p>
        {close}
      </section>
    );
  }
  return (
    <section className={cx(n.card, n.wide)}>
      <header className={n.head}><span className={n.label}>The cord</span></header>
      <p className={n.line}>{homeDoor(card.door)?.cord}</p>
      {card.names.length > 0 && <><p className={n.note}>Newer slips, for whoever walked somebody home to this door:</p><ul className={s.slips}>{card.names.map((x) => <li key={x}>{x}</li>)}</ul></>}
      {close}
    </section>
  );
}

export function HomewardHud() {
  const st = useHomewardStore(useShallow((x) => x));
  const pad = usePadLook() !== null; const { walking, lit, heard, now, help, partner, card } = st; const canLight = walking && !lit && help === 'light';
  useTick(walking);
  useEffect(() => {
    if (!canLight) return;
    const onKey = (e: KeyboardEvent): void => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.code !== 'KeyQ' || (e.target instanceof HTMLElement && e.target.closest('input, textarea') !== null)) return;
      e.preventDefault(); e.stopPropagation(); homewardActions()?.light();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [canLight]);
  if (!walking) return card === null ? null : <div className={n.layer}><Result card={card} /></div>;
  const before = heard.filter((x) => x !== now);
  return (
    <div className={n.layer} data-testid="homeward">
      <section className={cx(n.card, n.wide)} aria-label="Somebody behind you">
        <header className={n.head}><span className={n.label}>Behind you</span></header>
        <Candle lit={lit} part={homeLive.part} />
        <p className={cx(n.line, s.say)} role="status">{candleWord(st)}</p>
        {now !== null && !lit && <p className={cx(n.line, s.sound)}>{homeSign(now)?.heard}</p>}
        {before.length > 0 && <ul className={s.heard} aria-label="Heard before">{before.map((x) => <li key={x}>{homeSign(x)?.name}</li>)}</ul>}
        <div className={n.row}>
          {help === 'light' && <button type="button" className={n.small} disabled={!canLight} onClick={() => homewardActions()?.light()}>{partner}, a light{!pad && <span className={n.key}> (Q)</span>}</button>}
          <button type="button" className={n.small} onClick={() => homewardActions()?.leave()}>Say good night</button>
        </div>
      </section>
    </div>
  );
}
