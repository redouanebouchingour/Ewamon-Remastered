/**
 * Chainbreaker (titanox): red force rises off it while the diamond core in its chest burns brighter and the broken
 * gold shackles on its wrists strain, crack and burst apart in a spray of links; a red-gold fist of force, still
 * wearing a shackle's cuff, crosses the arena; on the target a pale hex ward (its raised Defense) flashes up and
 * shatters under the blow, with a red shockwave, a gold ring on the ground and chain links flung wide.
 * Clock: chains.module.css.
 */
import { cssVars } from '../../ui/cssVars';
import type { FxProps } from './kit';
import x from './chains.module.css';

export function ChainsFx({ k }: FxProps) {
  return (
    <svg className={k.svg} aria-hidden="true">
      <defs>
        <filter id="ewa-sig-chain-glow" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="8" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
        <filter id="ewa-sig-chain-soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="18" /></filter>
        <radialGradient id="ewa-sig-chain-core">
          <stop offset="0" stopColor="#fff6dc" />
          <stop offset="0.25" stopColor="#ffcf4a" />
          <stop offset="0.55" stopColor="#d8262e" stopOpacity="0.8" />
          <stop offset="1" stopColor="#1a0608" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="ewa-sig-chain-rise" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#d8262e" stopOpacity="0.75" />
          <stop offset="0.6" stopColor="#d8262e" stopOpacity="0.25" />
          <stop offset="1" stopColor="#d8262e" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="ewa-sig-chain-trail" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#d8262e" stopOpacity="0" />
          <stop offset="0.6" stopColor="#d8262e" stopOpacity="0.7" />
          <stop offset="1" stopColor="#ffcf4a" />
        </linearGradient>
        <radialGradient id="ewa-sig-chain-blast">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.25" stopColor="#ffe9a8" />
          <stop offset="0.5" stopColor="#ffcf4a" stopOpacity="0.9" />
          <stop offset="0.75" stopColor="#d8262e" stopOpacity="0.6" />
          <stop offset="1" stopColor="#1a0608" stopOpacity="0" />
        </radialGradient>
      </defs>

      <g className={k.atA}>
        {/* red force rising off its shoulders through the charge */}
        <g className={x.aura}>
          <rect x="-240" y="-300" width="480" height="560" rx="200" fill="url(#ewa-sig-chain-rise)" filter="url(#ewa-sig-chain-soft)" />
          {STREAKS.map((s, i) => (
            <rect key={i} className={x.streak} x={s.x} y={s.y} width="10" height={s.h} rx="5" fill={i % 2 === 0 ? '#ff6a4a' : '#ffcf4a'} />
          ))}
        </g>
        {/* the red diamond core in its chest */}
        <g className={k.vb} transform="translate(-30 -20)">
          <g className={x.core}>
            <circle r="130" fill="url(#ewa-sig-chain-core)" />
            <polygon points="0,-30 18,0 0,30 -18,0" fill="#fff6dc" filter="url(#ewa-sig-chain-glow)" />
          </g>
        </g>
        {/* the shackles on its wrists strain, crack and burst */}
        {[-1, 1].map((s) => (
          <g key={s} className={k.vb} transform={`translate(${s * 160} 95)`}>
            <g className={x.shackle}>
              <g className={x.strain}>
                <ellipse rx="64" ry="34" fill="#d8262e" opacity="0.35" filter="url(#ewa-sig-chain-soft)" />
                <path className={x.halfA} d="M -46 0 A 46 20 0 0 1 46 0" fill="none" stroke="#ffcf4a" strokeWidth="13" strokeLinecap="round" />
                <path className={x.halfB} d="M 46 0 A 46 20 0 0 1 -46 0" fill="none" stroke="#e8a92a" strokeWidth="13" strokeLinecap="round" />
                <path className={x.crack} d="M -4 -22 L 6 -8 L -3 4 L 7 20" fill="none" stroke="#fff" strokeWidth="4" strokeLinejoin="round" />
              </g>
              <circle className={x.snap} r="70" fill="url(#ewa-sig-chain-blast)" />
            </g>
            {LINKS.map((l, i) => (
              <ellipse key={i} className={x.link} style={cssVars({ '--tx': `${s * l.tx}px`, '--ty': `${l.ty}px`, '--r': `${s * l.r}deg` })} rx="13" ry="8" fill="none" stroke="#ffcf4a" strokeWidth="5" />
            ))}
          </g>
        ))}
      </g>

      {/* the fist of force crosses the arena, a red-gold trail behind it */}
      <g className={k.line}>
        <g transform="translate(110 0)">
          <g className={`${k.vb} ${x.trail}`}>
            <rect x="0" y="-70" width="1000" height="140" fill="url(#ewa-sig-chain-trail)" opacity="0.45" filter="url(#ewa-sig-chain-soft)" />
            <rect x="0" y="-18" width="1000" height="36" rx="18" fill="url(#ewa-sig-chain-trail)" />
          </g>
          <g className={`${k.vb} ${x.fist}`}>
            <circle r="120" fill="url(#ewa-sig-chain-blast)" opacity="0.75" />
            {/* a red fist seen from above, knuckles forward (+x), the cream tendons of its back, a broken cuff at the wrist */}
            <g filter="url(#ewa-sig-chain-glow)" stroke="#5a0a10" strokeWidth="4">
              <rect x="-46" y="-42" width="62" height="84" rx="20" fill="#c01e26" />
              {[-42, -21, 0, 21].map((y) => (
                <rect key={y} x="4" y={y + 1} width="46" height="19" rx="9" fill="#e23a44" />
              ))}
              <rect x="-26" y="30" width="44" height="20" rx="10" fill="#a8161e" />
              <path d="M -38 -24 L 0 -30 M -38 0 L 0 -6 M -38 22 L 0 16" stroke="#f0d8b8" strokeWidth="5" strokeLinecap="round" />
              <rect x="-70" y="-50" width="22" height="100" rx="8" fill="#ffcf4a" stroke="#1a0608" />
            </g>
          </g>
        </g>
      </g>

      {/* the impact: the ward of its raised Defense shatters, a red shockwave, links flung wide */}
      <g className={k.atD}>
        <g className={x.ward}>
          <polygon points={hex(190)} fill="#cfe2f4" fillOpacity="0.16" stroke="#cfe2f4" strokeWidth="7" strokeLinejoin="round" />
          <polygon points={hex(150)} fill="none" stroke="#cfe2f4" strokeWidth="3" strokeOpacity="0.6" strokeLinejoin="round" />
        </g>
        {WARD_SHARDS.map((p, i) => (
          <polygon key={i} className={x.wardShard} style={cssVars({ '--tx': `${p.tx}px`, '--ty': `${p.ty}px`, '--r': `${p.r}deg` })} points={p.points} fill="#cfe2f4" fillOpacity="0.75" stroke="#fff" strokeWidth="2" />
        ))}
        <circle data-flash className={x.flash} r="210" fill="url(#ewa-sig-chain-blast)" />
        <g className={x.rays}>
          {RAYS.map((a) => (
            <g key={a} className={k.vb} transform={`rotate(${a})`}>
              <rect x="60" y="-7" width="230" height="14" rx="7" fill={a % 90 === 0 ? '#fff6dc' : '#ffcf4a'} />
            </g>
          ))}
        </g>
        <circle className={x.shock} r="150" fill="none" stroke="#d8262e" strokeWidth="13" />
        <circle className={`${x.shock} ${x.shock2}`} r="150" fill="none" stroke="#ffcf4a" strokeWidth="6" />
        <ellipse className={x.ground} cx="0" cy="150" rx="250" ry="56" fill="none" stroke="#ffcf4a" strokeWidth="8" />
        {FLUNG.map((p, i) => (
          <ellipse key={i} className={x.fling} style={cssVars({ '--tx': `${p.tx}px`, '--ty': `${p.ty}px`, '--r': `${p.r}deg` })} rx="15" ry="9" fill="none" stroke={i % 3 === 0 ? '#fff6dc' : '#ffcf4a'} strokeWidth="6" />
        ))}
      </g>
    </svg>
  );
}

/** a hexagon of radius r, flat sides up and down */
function hex(r: number): string {
  return Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i;
    return `${Math.round(Math.cos(a) * r)},${Math.round(Math.sin(a) * r)}`;
  }).join(' ');
}

/** red streaks rising off it (attacker units: 500 tall, feet at y 250) */
const STREAKS: readonly { readonly x: number; readonly y: number; readonly h: number }[] = [
  { x: -200, y: -40, h: 120 }, { x: -150, y: -180, h: 90 }, { x: -90, y: 40, h: 140 }, { x: -30, y: -220, h: 80 },
  { x: 40, y: -60, h: 130 }, { x: 110, y: -200, h: 100 }, { x: 160, y: 20, h: 120 }, { x: 205, y: -120, h: 90 },
];

/** links burst from each shackle (mirrored on the left wrist) */
const LINKS: readonly { readonly tx: number; readonly ty: number; readonly r: number }[] = [
  { tx: 120, ty: -90, r: 200 }, { tx: 150, ty: 20, r: -160 }, { tx: 70, ty: -150, r: 260 }, { tx: 90, ty: 90, r: -220 },
  { tx: 170, ty: -40, r: 180 },
];

/** the ward's shards (target units: 300 tall, feet at y 150) */
const WARD_SHARDS: readonly { readonly tx: number; readonly ty: number; readonly r: number; readonly points: string }[] = [
  { tx: 260, ty: -180, r: 140, points: '160,-30 190,0 150,20' }, { tx: 300, ty: 60, r: -120, points: '170,30 190,0 140,10' },
  { tx: 120, ty: -300, r: 200, points: '60,-160 95,-165 80,-130' }, { tx: -120, ty: -300, r: -180, points: '-60,-160 -95,-165 -80,-130' },
  { tx: -260, ty: -180, r: -150, points: '-160,-30 -190,0 -150,20' }, { tx: -300, ty: 60, r: 130, points: '-170,30 -190,0 -140,10' },
  { tx: 130, ty: 260, r: 160, points: '60,160 95,165 80,130' }, { tx: -130, ty: 260, r: -170, points: '-60,160 -95,165 -80,130' },
];

/** the burst's rays, every 30° */
const RAYS: readonly number[] = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];

/** broken links flung from the impact */
const FLUNG: readonly { readonly tx: number; readonly ty: number; readonly r: number }[] = [
  { tx: 320, ty: -200, r: 300 }, { tx: 360, ty: 40, r: -260 }, { tx: 200, ty: -330, r: 220 }, { tx: -180, ty: -320, r: -280 },
  { tx: -340, ty: -150, r: 240 }, { tx: -360, ty: 60, r: -200 }, { tx: 260, ty: 170, r: 180 }, { tx: -240, ty: 180, r: -240 },
];
