/**
 * A flight round the bells of Skyrend (SPEC §20.9.9v): the clock, the eight bells, and a small rose that turns with the camera: which way the wind blows, how
 * long it still does, and where the bells hang that have not rung. After the last bell the time, your best, your place and the first names; the
 * same names when the board at the perch is read. Nothing here owns a key.
 */
import { useEffect, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { ALL_BELLS, ROUND, bellY, bellsLeft, roundWind, windLeft } from '@ewa/content';
import type { RoundBoard } from '@ewa/protocol';
import { place, roundLive, roundTime, useWindRoundStore } from '../state/windRound';
import { useSessionStore } from '../state/session';
import { useSettingsStore } from '../state/settings';
import { padWordFor } from '../pad/glyphs';
import { usePadLook } from '../pad/store';
import { cx } from '../ui/cx';
import s from './WindRoundHud.module.css';

/** The result stays this long once somebody is down (ms). */
const KEEP_MS = 16_000;
/** The rose shows bells up to this far; farther ones sit on its rim (m). */
const ROSE_M = 95;
const R = 46;

function useFrame(on: boolean, ms: number): number {
  const [now, set] = useState(() => performance.now());
  useEffect(() => {
    if (!on) return;
    set(performance.now());
    const id = setInterval(() => set(performance.now()), ms);
    return () => clearInterval(id);
  }, [on, ms]);
  return now;
}

function Rose({ ms, rung }: { readonly ms: number; readonly rung: readonly string[] }) {
  const { x, y, z, yaw } = roundLive;
  const c = Math.cos(yaw); const n = Math.sin(yaw);
  // up on the rose is the way the camera looks
  const at = (dx: number, dz: number): readonly [number, number] => [c * dx - n * dz, n * dx + c * dz];
  const dir = roundWind(ms); const [wx, wy] = at(dir, 0); const turn = (Math.atan2(wx, -wy) * 180) / Math.PI;
  const left = windLeft(ms) / ROUND.swingMs;
  return (
    <svg className={s.rose} viewBox="-60 -60 120 120" role="img" aria-label="Wind and bells">
      <circle r={R + 8} className={s.disc} />
      <circle r={R + 4} className={s.track} />
      <circle r={R + 4} className={cx(s.left, roundLive.withWind && s.with)} pathLength={1} strokeDasharray={`${left} 1`} transform="rotate(-90)" />
      <g transform={`rotate(${turn})`} className={cx(s.arrow, roundLive.withWind && s.with)}>
        <path d="M0 -34 L12 -12 L4 -14 L4 24 L-4 24 L-4 -14 L-12 -12 Z" />
      </g>
      {bellsLeft(new Set(rung)).map((b) => {
        const [bx, by] = at(b.x - x, b.z - z); const d = Math.hypot(bx, by); const k = d > ROSE_M ? R / d : R / ROSE_M;
        const up = bellY(b) - y;
        return (
          <g key={b.id} transform={`translate(${(bx * k).toFixed(1)} ${(by * k).toFixed(1)})`} className={s.bell}>
            {up > 5 ? <path d="M0 -6 L5.5 4 L-5.5 4 Z" /> : up < -5 ? <path d="M0 6 L5.5 -4 L-5.5 -4 Z" /> : <circle r={4.4} />}
          </g>
        );
      })}
      <circle r={2.4} className={s.me} />
    </svg>
  );
}

function Names({ board }: { readonly board: RoundBoard }) {
  const me = useSessionStore((st) => st.profile?.username ?? '');
  const rows = board.rows; const mine = board.mine;
  return (
    <ol className={s.names}>
      {rows.length === 0 && <li className={s.none}>Nobody has flown it against the clock yet. The first name is free.</li>}
      {rows.map((r, i) => <li key={r.name} className={cx(s.name, r.name === me && s.mine)}><span className={s.rank}>{i + 1}</span><span className={s.who}>{r.name}</span><span className={s.time}>{roundTime(r.ms)}</span></li>)}
      {mine !== null && mine.rank > rows.length && <li className={cx(s.name, s.mine)}><span className={s.rank}>{mine.rank}</span><span className={s.who}>{me}</span><span className={s.time}>{roundTime(mine.ms)}</span></li>}
      <li className={cx(s.name, s.keeper)}><span className={s.rank}>·</span><span className={s.who}>the roost-keeper, socks on</span><span className={s.time}>{roundTime(ROUND.keeperMs)}</span></li>
    </ol>
  );
}

const keyName = (pad: boolean, action: 'jump' | 'sneak', code: string): string => (pad ? padWordFor(action) : null) ?? code.replace(/^Key|^Digit/, '');

export function WindRoundHud() {
  const { phase, clock, at, rung, result, board } = useWindRoundStore(useShallow((st) => st));
  const now = useFrame(phase !== null, 50);
  const binds = useSettingsStore((st) => st.keybinds);
  const pad = usePadLook() !== null;
  const up = keyName(pad, 'jump', binds.jump[0] ?? 'Space'); const down = keyName(pad, 'sneak', binds.sneak[0] ?? 'KeyZ');
  // down again: the card goes after a while
  useEffect(() => {
    if (result === null || phase !== null) return;
    const id = setTimeout(() => useWindRoundStore.setState((st) => (st.phase === null ? { result: null } : {})), KEEP_MS);
    return () => clearTimeout(id);
  }, [result, phase]);

  const flying = phase === 'fly' || phase === 'free';
  const ms = Math.max(0, now - at);
  const count = phase === 'hold' ? Math.max(1, Math.ceil((at - now) / 1000)) : 0;
  return (
    <>
      {phase === 'hold' && (
        <div className={s.layer}>
          <div className={s.hold} role="status">
            <span className={s.count}>{count}</span>
            <span className={s.holdText}>
              {clock ? 'Seven bells, then the great one. With the wind you are half as fast again.' : 'Pull the socks off: seven round the edge, then the big one over the square. No clock.'}
              <span className={s.keys}>Hold {up} to climb, {down} to sink.</span>
            </span>
          </div>
        </div>
      )}
      {phase === 'fly' && (
        <div className={s.layer}>
          <div className={s.strip}>
            <span className={s.label}>{clock ? 'The round' : 'The socks'}</span>
            <span className={s.clock}>{clock ? roundTime(ms) : `${rung.length} of ${ALL_BELLS.length}`}</span>
            <span className={s.pips} role="img" aria-label={`${rung.length} of ${ALL_BELLS.length} bells`}>
              {ALL_BELLS.map((b, i) => <span key={b.id} className={cx(s.pip, i < rung.length && s.pipOn, i === ALL_BELLS.length - 1 && s.pipGreat)} />)}
            </span>
            <span className={cx(s.feel, roundLive.withWind && s.feelWith)}>{roundLive.withWind ? 'With the wind' : 'On your own wings'}</span>
          </div>
        </div>
      )}
      {flying && <div className={s.roseBox}><Rose ms={ms} rung={phase === 'free' ? ALL_BELLS.map((b) => b.id) : rung} /></div>}
      {result !== null && (
        <div className={s.layer}>
          <section className={s.card} role="status">
            <header className={s.head}><span className={s.label}>{result.clock ? 'All eight' : 'All eight ring'}</span>{result.clock && <span className={s.big}>{roundTime(result.ms)}</span>}</header>
            {!result.clock && <p className={s.line}>Forty years of wool, gone in one flight. Somebody is standing by the shrine with her neck bent the wrong way.</p>}
            {result.clock && (
              <p className={s.line}>
                {result.before === null ? 'Your first round, and your best.' : result.ms < result.before ? `${roundTime(result.before - result.ms)} s faster than your best.` : `Your best is still ${roundTime(result.best ?? result.ms)}.`}
                {result.board?.mine != null && ` ${place(result.board.mine.rank)} on the board.`}
              </p>
            )}
            {result.board !== null && <Names board={{ rows: result.board.rows.slice(0, 5), mine: result.board.mine }} />}
            {phase === 'free' && <p className={s.hint}>The bird is yours until you land. Hold {down} to come down.</p>}
          </section>
        </div>
      )}
      {result === null && phase === null && board !== null && (
        <div className={s.layer}>
          <section className={s.card}><header className={s.head}><span className={s.label}>The board by the perch</span></header><Names board={board} /></section>
        </div>
      )}
    </>
  );
}
