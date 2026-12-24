/**
 * Soulchain (necrion): cyan ghost fire climbs round it while the cyan core in its ribcage burns and its four gold rings
 * circle it, faster and faster; released, the rings fly off and four gold chains whip across the arena; the rings drop
 * round the target one after another and the chains snap taut on them, ghost fire running along every chain to the
 * target; a binding circle turns on the ground and soul wisps rise off the bound foe. Clock: soulchain.module.css.
 */
import { cssVars } from '../../ui/cssVars';
import type { FxProps } from './kit';
import x from './soulchain.module.css';

export function SoulchainFx({ k }: FxProps) {
  return (
    <svg className={k.svg} aria-hidden="true">
      <defs>
        <filter id="ewa-sig-soul-glow" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="7" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
        <filter id="ewa-sig-soul-soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="16" /></filter>
        <radialGradient id="ewa-sig-soul-core">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.3" stopColor="#bff8f8" />
          <stop offset="0.6" stopColor="#3fe0e0" stopOpacity="0.8" />
          <stop offset="1" stopColor="#04161a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="ewa-sig-soul-flame" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.35" stopColor="#7ff4f4" />
          <stop offset="1" stopColor="#3fe0e0" stopOpacity="0" />
        </linearGradient>
        {/* chain links along +x: an open oval and a flat bar, 36 units a pair */}
        <pattern id="ewa-sig-soul-links" patternUnits="userSpaceOnUse" x="0" y="-10" width="36" height="20">
          <ellipse cx="9" cy="10" rx="11" ry="7" fill="none" stroke="#ffd45a" strokeWidth="4" />
          <ellipse cx="27" cy="10" rx="10" ry="3" fill="#e8b83a" stroke="#7a5a12" strokeWidth="1.5" />
        </pattern>
        <clipPath id="ewa-sig-soul-clip"><rect x="60" y="-600" width="4000" height="1200" /></clipPath>
        <path id="ewa-sig-soul-wisp" d="M 0 -46 C 16 -22 22 -2 0 16 C -22 -2 -16 -22 0 -46 Z" />
      </defs>

      <g className={k.atA}>
        {/* ghost fire climbing round it */}
        <g className={x.flames}>
          {FLAMES.map((f, i) => (
            <g key={i} className={k.vb} transform={`translate(${f.x} ${f.y}) scale(${f.s})`}>
              <use className={x.flame} href="#ewa-sig-soul-wisp" fill="url(#ewa-sig-soul-flame)" />
            </g>
          ))}
        </g>
        {/* the core in its ribcage */}
        <g className={k.vb} transform="translate(-25 -20)">
          <g className={x.core}>
            <circle r="120" fill="url(#ewa-sig-soul-core)" />
            <polygon points="0,-24 14,0 0,24 -14,0" fill="#ffffff" filter="url(#ewa-sig-soul-glow)" />
          </g>
        </g>
        {/* its four rings circle it, seen at a slant */}
        <g className={k.vb} transform="translate(0 -30) scale(1 0.36)">
          <g className={x.ringsA}>
            <g className={`${k.vb} ${x.orbit}`}>
              {[0, 90, 180, 270].map((a) => (
                <g key={a} className={k.vb} transform={`rotate(${a}) translate(235 0)`}>
                  <circle r="46" fill="none" stroke="#ffd45a" strokeWidth="11" filter="url(#ewa-sig-soul-glow)" />
                </g>
              ))}
            </g>
          </g>
        </g>
      </g>

      {/* four chains whip out to the target, ghost fire runs along them once they bind */}
      <g className={k.line}>
        <g clipPath="url(#ewa-sig-soul-clip)">
          {CHAINS.map((c, i) => (
            <g key={i} transform={`translate(0 ${c.y})`}>
              <g className={`${k.vb} ${x.chain}`} style={cssVars({ '--d': `${c.d}ms` })}>
                <rect x="-2400" y="-10" width="2400" height="20" fill="url(#ewa-sig-soul-links)" />
                <polygon points="0,-15 30,0 0,15 6,0" fill="#ffd45a" stroke="#7a5a12" strokeWidth="2" />
              </g>
            </g>
          ))}
        </g>
        {CHAINS.map((c, i) => (
          <g key={`fire-${i}`} className={k.vb} transform={`translate(60 ${c.y})`}>
            <g className={`${k.vb} ${x.fire}`}>
              {/* no filter here: a horizontal line has a zero-height box, which empties an objectBoundingBox filter */}
              <line className={x.fireDash} x1="0" y1="0" x2="1000" y2="0" stroke="#3fe0e0" strokeOpacity="0.28" strokeWidth="24" strokeLinecap="round" strokeDasharray="50 70" />
              <line className={x.fireDash} x1="0" y1="0" x2="1000" y2="0" stroke="#bff8f8" strokeOpacity="0.85" strokeWidth="5" strokeLinecap="round" strokeDasharray="50 70" />
            </g>
          </g>
        ))}
      </g>

      <g className={k.atD}>
        {/* the binding circle on the ground */}
        <g className={x.bind}>
          <ellipse cx="0" cy="150" rx="240" ry="54" fill="#3fe0e0" fillOpacity="0.12" stroke="#3fe0e0" strokeWidth="5" />
          <ellipse className={x.bindDash} cx="0" cy="150" rx="205" ry="44" fill="none" stroke="#ffd45a" strokeWidth="4" strokeDasharray="24 18" />
        </g>
        <circle data-flash className={x.flash} r="210" fill="url(#ewa-sig-soul-core)" />
        <circle className={x.shock} r="150" fill="none" stroke="#3fe0e0" strokeWidth="10" />
        {/* the rings drop round the target and tighten */}
        {DROPS.map((r, i) => (
          <g key={i} className={k.vb} transform={`translate(0 ${r.y})`}>
            <g className={x.drop} style={cssVars({ '--d': `${r.d}ms` })}>
              <ellipse rx={r.rx} ry={Math.round(r.rx * 0.24)} fill="none" stroke="#ffd45a" strokeWidth="11" filter="url(#ewa-sig-soul-glow)" />
              <ellipse className={x.ringFire} rx={r.rx} ry={Math.round(r.rx * 0.24)} fill="none" stroke="#7ff4f4" strokeWidth="4" strokeDasharray="30 22" />
            </g>
          </g>
        ))}
        {/* soul wisps rising off the bound foe */}
        {WISPS.map((w, i) => (
          <g key={i} className={k.vb} transform={`translate(${w.x} ${w.y})`}>
            <use className={x.wisp} style={cssVars({ '--d': `${w.d}ms` })} href="#ewa-sig-soul-wisp" fill="url(#ewa-sig-soul-flame)" />
          </g>
        ))}
      </g>
    </svg>
  );
}

/** ghost flames round the attacker (attacker units: 500 tall, feet at y 250) */
const FLAMES: readonly { readonly x: number; readonly y: number; readonly s: number }[] = [
  { x: -190, y: 120, s: 1.4 }, { x: -150, y: -60, s: 1.1 }, { x: -110, y: -200, s: 0.9 }, { x: 0, y: -250, s: 1.2 },
  { x: 120, y: -190, s: 0.9 }, { x: 170, y: -40, s: 1.1 }, { x: 200, y: 140, s: 1.4 }, { x: 40, y: 200, s: 1 },
];

/** the chains' offsets across the line and their stagger (negative: they land that much before the impact) */
const CHAINS: readonly { readonly y: number; readonly d: number }[] = [
  { y: -54, d: 0 }, { y: -18, d: -60 }, { y: 18, d: -30 }, { y: 54, d: -90 },
];

/** the rings that drop round the target (target units: 300 tall, feet at y 150), top first */
const DROPS: readonly { readonly y: number; readonly rx: number; readonly d: number }[] = [
  { y: -100, rx: 130, d: -90 }, { y: -35, rx: 150, d: -60 }, { y: 30, rx: 155, d: -30 }, { y: 95, rx: 145, d: 0 },
];

/** soul wisps rising off the target */
const WISPS: readonly { readonly x: number; readonly y: number; readonly d: number }[] = [
  { x: -90, y: 40, d: 0 }, { x: 60, y: -20, d: 120 }, { x: -20, y: 90, d: 240 }, { x: 110, y: 60, d: 360 }, { x: -120, y: -60, d: 480 },
];
