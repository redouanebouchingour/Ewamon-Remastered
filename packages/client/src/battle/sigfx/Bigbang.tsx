/**
 * Big Bang (voidraxis' Tenjin Form): streams of light run from every side into one point before the attacker, rings close on it and
 * the point shrinks the more it takes in; a held breath with one white grain; the grain crosses to the target on a line as thin as
 * a hair; there it goes off: a white core, a shell of gold that turns into night, three rings on three axes, rays, and young stars
 * that hang round the target and wink out. Clock: bigbang.module.css.
 */
import { cssVars } from '../../ui/cssVars';
import type { FxProps } from './kit';
import x from './bigbang.module.css';

export function BigbangFx({ k }: FxProps) {
  return (
    <svg className={k.svg} aria-hidden="true">
      <defs>
        <filter id="ewa-sig-bigbang-glow" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="6" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
        <radialGradient id="ewa-sig-bigbang-point">
          <stop offset="0" stopColor="#fff" />
          <stop offset="0.35" stopColor="#fff2c0" stopOpacity="0.9" />
          <stop offset="0.7" stopColor="#ffd76a" stopOpacity="0.35" />
          <stop offset="1" stopColor="#ffd76a" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="ewa-sig-bigbang-core">
          <stop offset="0" stopColor="#fff" />
          <stop offset="0.45" stopColor="#fff6dc" stopOpacity="0.95" />
          <stop offset="0.75" stopColor="#ffd76a" stopOpacity="0.55" />
          <stop offset="1" stopColor="#ffb52e" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="ewa-sig-bigbang-night">
          <stop offset="0" stopColor="#1a1450" stopOpacity="0" />
          <stop offset="0.6" stopColor="#1a1450" stopOpacity="0.55" />
          <stop offset="0.88" stopColor="#4a36d8" stopOpacity="0.7" />
          <stop offset="1" stopColor="#4a36d8" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="ewa-sig-bigbang-stream" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" />
          <stop offset="0.5" stopColor="#ffe9a8" stopOpacity="0.8" />
          <stop offset="1" stopColor="#ffd76a" stopOpacity="0" />
        </linearGradient>
        <path id="ewa-sig-bigbang-star" d="M 0 -14 L 2.5 -2.5 L 14 0 L 2.5 2.5 L 0 14 L -2.5 2.5 L -14 0 L -2.5 -2.5 Z" />
      </defs>

      {/* all the light runs into one point */}
      <g className={k.atA}>
        {STREAMS.map((s, i) => (
          <g key={i} className={k.vb} transform={`rotate(${s.a})`}>
            <rect className={`${k.vb} ${x.stream}`} style={cssVars({ '--d': `${s.d}ms` })} x="0" y="-3" width="190" height="6" rx="3" fill="url(#ewa-sig-bigbang-stream)" />
          </g>
        ))}
        {CLOSING.map((d, i) => (
          <circle key={i} className={x.closing} style={cssVars({ '--d': `${d}ms` })} r="260" fill="none" stroke={i === 1 ? '#fff' : '#ffd76a'} strokeWidth="5" />
        ))}
        <circle className={x.point} r="70" fill="url(#ewa-sig-bigbang-point)" />
      </g>

      {/* the grain crosses on a line as thin as a hair */}
      <g className={k.line}>
        <rect className={`${k.vb} ${x.hair}`} x="0" y="-1" width="1" height="2" fill="#fffaf0" />
        <circle className={`${k.vb} ${x.grain}`} r="9" fill="#fff" filter="url(#ewa-sig-bigbang-glow)" />
      </g>

      {/* it goes off */}
      <g className={k.atD}>
        <circle className={x.night} r="300" fill="url(#ewa-sig-bigbang-night)" />
        {RAYS.map((r, i) => (
          <g key={i} className={k.vb} transform={`rotate(${r.a})`}>
            <rect className={`${k.vb} ${x.ray}`} x="40" y={-r.w / 2} width={r.len} height={r.w} rx={r.w / 2} fill={i % 2 === 0 ? '#fffaf0' : '#ffd76a'} />
          </g>
        ))}
        <circle className={x.core} r="190" fill="url(#ewa-sig-bigbang-core)" />
        <circle className={x.ring} r="130" fill="none" stroke="#ffd76a" strokeWidth="9" />
        <ellipse className={`${x.ring} ${x.ring2}`} rx="140" ry="38" fill="none" stroke="#fff" strokeWidth="4" />
        <g className={k.vb} transform="rotate(62)">
          <ellipse className={`${x.ring} ${x.ring3}`} rx="136" ry="44" fill="none" stroke="#8a78ff" strokeWidth="5" />
        </g>
        {STARS.map((s, i) => (
          <g key={i} className={x.star} style={cssVars({ '--tx': `${s.tx}px`, '--ty': `${s.ty}px` })}>
            <use className={k.vb} href="#ewa-sig-bigbang-star" transform={`scale(${s.k})`} fill={i % 4 === 0 ? '#b8a8ff' : i % 2 === 0 ? '#fff' : '#ffd76a'} />
          </g>
        ))}
      </g>
    </svg>
  );
}

/** streams into the point: angle (deg), launch (ms after 1120) */
const STREAMS: readonly { readonly a: number; readonly d: number }[] = Array.from({ length: 14 }, (_, i) => ({ a: Math.round(i * (360 / 14) + ((i * 37) % 17)), d: (i * 53) % 190 }));
const CLOSING: readonly number[] = [0, 90, 180];
const RAYS: readonly { readonly a: number; readonly len: number; readonly w: number }[] = Array.from({ length: 12 }, (_, i) => ({ a: i * 30 + ((i * 29) % 13), len: 190 + ((i * 47) % 90), w: 5 + (i % 3) * 2 }));
/** the young stars: where each one comes to hang (local units: the target's sprite is 300 tall), and its size */
const STARS: readonly { readonly tx: number; readonly ty: number; readonly k: number }[] = Array.from({ length: 16 }, (_, i) => {
  const a = (i / 16) * Math.PI * 2 + ((i * 7) % 5) * 0.07; const far = 130 + ((i * 61) % 110);
  return { tx: Math.round(Math.cos(a) * far), ty: Math.round(Math.sin(a) * far * 0.9), k: 0.8 + ((i * 3) % 5) * 0.22 };
});
