/**
 * Fourfold Halo (vespera): the gold sigil on its brow opens like an eye and psychic rings pulse off it; four gold halos
 * ring open round the target, and the sigil marks the target with a thin ray of light; then a violet gauntleted hand
 * comes through each halo in turn and strikes, four blows 220 ms apart (the client's MULTI_HIT_GAP_MS, one per damage
 * frame), the last with a gold and violet burst; the halos close. Clock: halo.module.css.
 */
import { cssVars } from '../../ui/cssVars';
import type { FxProps } from './kit';
import x from './halo.module.css';

export function HaloFx({ k }: FxProps) {
  return (
    <svg className={k.svg} aria-hidden="true">
      <defs>
        <filter id="ewa-sig-halo-glow" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="7" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
        <filter id="ewa-sig-halo-soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="14" /></filter>
        <radialGradient id="ewa-sig-halo-burst">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.3" stopColor="#e6d4ff" />
          <stop offset="0.6" stopColor="#8a4dff" stopOpacity="0.8" />
          <stop offset="1" stopColor="#120a26" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="ewa-sig-halo-gold">
          <stop offset="0" stopColor="#fff8e0" />
          <stop offset="0.35" stopColor="#ffd45a" />
          <stop offset="0.7" stopColor="#8a4dff" stopOpacity="0.6" />
          <stop offset="1" stopColor="#120a26" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="ewa-sig-halo-ray" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ffd45a" stopOpacity="0" />
          <stop offset="0.4" stopColor="#ffd45a" stopOpacity="0.8" />
          <stop offset="1" stopColor="#fff8e0" />
        </linearGradient>
        {/* a violet gauntleted fist pointing +x, its forearm cut off in a violet glow */}
        <g id="ewa-sig-halo-hand">
          <circle r="62" fill="#8a4dff" opacity="0.45" filter="url(#ewa-sig-halo-soft)" />
          <ellipse cx="-78" cy="0" rx="10" ry="22" fill="#d8b8ff" filter="url(#ewa-sig-halo-glow)" />
          <rect x="-78" y="-20" width="58" height="40" rx="8" fill="#2a1a4a" stroke="#120a26" strokeWidth="4" />
          <rect x="-42" y="-23" width="10" height="46" rx="3" fill="#ffd45a" />
          <rect x="-24" y="-30" width="58" height="60" rx="18" fill="#6b4ad8" stroke="#120a26" strokeWidth="4" />
          <path d="M 14 -16 H 32 M 14 0 H 32 M 14 16 H 32" stroke="#3a2478" strokeWidth="4" strokeLinecap="round" />
        </g>
      </defs>

      {/* the brow sigil opens and pulses */}
      <g className={k.atA}>
        <g className={k.vb} transform="translate(-25 -135)">
          <g className={x.sigil}>
            <circle r="70" fill="#ffd45a" opacity="0.4" filter="url(#ewa-sig-halo-soft)" />
            <polygon points="0,-34 30,0 0,34 -30,0" fill="#120a26" stroke="#ffd45a" strokeWidth="6" strokeLinejoin="round" filter="url(#ewa-sig-halo-glow)" />
            <circle r="10" fill="#fff8e0" />
          </g>
          <g className={x.ripples}>
            {[0, 1, 2].map((i) => (
              <circle key={i} className={x.ripple} r="40" fill="none" stroke={i === 1 ? '#ffd45a' : '#8a4dff'} strokeWidth="5" />
            ))}
          </g>
        </g>
      </g>

      {/* the sigil marks the target: a thin gold ray along the line */}
      <g className={k.line}>
        <g className={`${k.vb} ${x.ray}`}>
          <rect x="0" y="-22" width="1000" height="44" fill="url(#ewa-sig-halo-ray)" opacity="0.4" filter="url(#ewa-sig-halo-soft)" />
          <rect x="0" y="-4" width="1000" height="8" rx="4" fill="url(#ewa-sig-halo-ray)" />
        </g>
      </g>

      <g className={k.atD}>
        {/* the four halos ring open round the target */}
        {HANDS.map((h, i) => (
          <g key={`halo-${i}`} className={k.vb} transform={`translate(${h.hx} ${h.hy})`}>
            <g className={x.halo} style={cssVars({ '--d': `${i * 70}ms` })}>
              <ellipse rx="30" ry="62" fill="#8a4dff" fillOpacity="0.25" />
              <ellipse className={x.shine} rx="30" ry="62" fill="none" stroke="#ffd45a" strokeWidth="11" filter="url(#ewa-sig-halo-glow)" />
              <ellipse rx="20" ry="50" fill="none" stroke="#fff8e0" strokeWidth="3" strokeOpacity="0.8" />
            </g>
          </g>
        ))}

        {/* a hand through each halo, striking in turn */}
        {HANDS.map((h, i) => (
          <g key={`hand-${i}`} className={x.hand} style={cssVars({ '--hx': `${h.hx}px`, '--hy': `${h.hy}px`, '--d': `${h.order * 220}ms` })}>
            <g className={k.vb} transform={`rotate(${h.angle})`}>
              <use href="#ewa-sig-halo-hand" />
            </g>
          </g>
        ))}

        {/* each blow: a violet burst and a ring where the fist lands */}
        {HANDS.map((h, i) => (
          <g key={`hit-${i}`} className={k.vb} transform={`translate(${Math.round(h.hx * 0.15)} ${Math.round(h.hy * 0.15)})`}>
            <g className={x.hit} style={cssVars({ '--d': `${h.order * 220}ms` })}>
              <circle r="120" fill="url(#ewa-sig-halo-burst)" />
              <circle className={x.hitRing} r="70" fill="none" stroke="#ffd45a" strokeWidth="6" />
            </g>
          </g>
        ))}

        {/* the last blow: a gold and violet burst, a shockwave, sparks */}
        <circle className={x.final} r="230" fill="url(#ewa-sig-halo-gold)" />
        <circle className={x.shock} r="150" fill="none" stroke="#8a4dff" strokeWidth="11" />
        <circle className={`${x.shock} ${x.shock2}`} r="150" fill="none" stroke="#ffd45a" strokeWidth="6" />
        <ellipse className={x.ground} cx="0" cy="150" rx="250" ry="56" fill="none" stroke="#ffd45a" strokeWidth="8" />
        {SPARKS.map((p, i) => (
          <polygon key={i} className={x.spark} style={cssVars({ '--tx': `${p.tx}px`, '--ty': `${p.ty}px` })} points="0,-14 5,0 0,14 -5,0" fill={i % 2 === 0 ? '#ffd45a' : '#d8b8ff'} />
        ))}
      </g>
    </svg>
  );
}

/**
 * the halos round the target (target units: 300 tall, feet at y 150), the angle each hand points (at the target's
 * centre) and the order the blows land in: top left, bottom right, top right, bottom left
 */
const HANDS: readonly { readonly hx: number; readonly hy: number; readonly angle: number; readonly order: number }[] = [
  { hx: -180, hy: -100, angle: 29, order: 0 },
  { hx: 180, hy: -100, angle: 151, order: 2 },
  { hx: -180, hy: 100, angle: -29, order: 3 },
  { hx: 180, hy: 100, angle: -151, order: 1 },
];

/** sparks flung by the last blow */
const SPARKS: readonly { readonly tx: number; readonly ty: number }[] = [
  { tx: 300, ty: -210 }, { tx: 350, ty: 30 }, { tx: 180, ty: -320 }, { tx: -180, ty: -320 },
  { tx: -320, ty: -180 }, { tx: -350, ty: 40 }, { tx: 240, ty: 180 }, { tx: -240, ty: 170 },
];
