/**
 * Getsuga (bankaiser): the pressure lights round the attacker as a pillar of black flame with crimson edges, a giant
 * cleaver of spirit light sweeps off its shoulder and up over its head, the burning chains snap taut, power streams into
 * the blade and the ground lifts; then the picture goes black and still, with one glint on the edge. One cut in a white
 * frame throws a gigantic black crescent with a burning crimson rim and a thin white core down the line, ripping a
 * trench of red light behind it; it goes through the target in a white frame drawn in black, and a black pillar with
 * red lightning tears up into the sky while the trench burns out in embers and ash. Clock: getsuga.module.css.
 *
 * Two layers: the second lies over the frame's bars and its flash, for the three moments that take the whole picture
 * (the held breath, the cut, the impact).
 */
import { cssVars } from '../../ui/cssVars';
import type { FxProps } from './kit';
import g from './getsuga.module.css';

/** Black fire as one body: every tongue's crimson edge first, then every black fill over them, then the dark red heart. */
function Flames({ paths, inner, edge }: { readonly paths: readonly string[]; readonly inner: readonly string[]; readonly edge: number }) {
  return (
    <>
      <g fill="none" stroke="url(#ewa-sig-getsuga-edge)" strokeLinejoin="round">
        {paths.map((d, i) => (
          <g key={i} className={g.tongue}>
            <path d={d} strokeWidth={edge * 2.4} opacity="0.28" />
            <path d={d} strokeWidth={edge} />
          </g>
        ))}
      </g>
      <g fill="url(#ewa-sig-getsuga-fire)">
        {paths.map((d, i) => (
          <g key={i} className={g.tongue}><path d={d} /></g>
        ))}
      </g>
      <g fill="url(#ewa-sig-getsuga-inner)">
        {inner.map((d, i) => (
          <g key={i} className={g.tongue}><path d={d} /></g>
        ))}
      </g>
    </>
  );
}

export function GetsugaFx({ k }: FxProps) {
  return (
    <>
      <svg className={k.svg} aria-hidden="true">
        <defs>
          <filter id="ewa-sig-getsuga-soft" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="16" /></filter>
          <filter id="ewa-sig-getsuga-glow" x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="7" result="b" />
            <feMerge><feMergeNode in="b" /><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
          <radialGradient id="ewa-sig-getsuga-sky" cx="0.5" cy="0.55" r="0.75">
            <stop offset="0" stopColor="#c01026" stopOpacity="0.85" />
            <stop offset="0.45" stopColor="#6d0718" stopOpacity="0.72" />
            <stop offset="1" stopColor="#120208" stopOpacity="0.9" />
          </radialGradient>
          <radialGradient id="ewa-sig-getsuga-light">
            <stop offset="0" stopColor="#ff5a34" stopOpacity="0.16" />
            <stop offset="0.45" stopColor="#ff2a2c" stopOpacity="0.6" />
            <stop offset="1" stopColor="#5a0414" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="ewa-sig-getsuga-core">
            <stop offset="0" stopColor="#fff" />
            <stop offset="0.3" stopColor="#ffd9c4" stopOpacity="0.95" />
            <stop offset="0.6" stopColor="#ff3a2e" stopOpacity="0.6" />
            <stop offset="1" stopColor="#5a0414" stopOpacity="0" />
          </radialGradient>
          {/* black fire: it stands on the ground without an edge there */}
          <linearGradient id="ewa-sig-getsuga-fire" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#050206" stopOpacity="0" />
            <stop offset="0.1" stopColor="#050206" stopOpacity="0.9" />
            <stop offset="0.7" stopColor="#070308" />
            <stop offset="1" stopColor="#1c0410" />
          </linearGradient>
          <linearGradient id="ewa-sig-getsuga-edge" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#ff9a4a" stopOpacity="0" />
            <stop offset="0.12" stopColor="#ff8a3a" />
            <stop offset="0.4" stopColor="#ff2a34" />
            <stop offset="1" stopColor="#d00c2a" />
          </linearGradient>
          <linearGradient id="ewa-sig-getsuga-inner" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#8e0a20" stopOpacity="0" />
            <stop offset="0.3" stopColor="#8e0a20" stopOpacity="0.6" />
            <stop offset="1" stopColor="#3a0612" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="ewa-sig-getsuga-rim" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#8e0820" />
            <stop offset="0.55" stopColor="#e0102a" />
            <stop offset="0.86" stopColor="#ff4a2c" />
            <stop offset="1" stopColor="#ffc08a" />
          </linearGradient>
          <radialGradient id="ewa-sig-getsuga-wake" cx="0.72">
            <stop offset="0" stopColor="#ff5a34" stopOpacity="0.8" />
            <stop offset="0.5" stopColor="#e0102a" stopOpacity="0.4" />
            <stop offset="1" stopColor="#e0102a" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="ewa-sig-getsuga-swing" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0.1" stopColor="#e0102a" stopOpacity="0" />
            <stop offset="0.7" stopColor="#ff2a34" stopOpacity="0.9" />
            <stop offset="1" stopColor="#fff" />
          </linearGradient>
          <linearGradient id="ewa-sig-getsuga-column" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#ff2a34" stopOpacity="0" />
            <stop offset="0.22" stopColor="#ff2a34" stopOpacity="0.7" />
            <stop offset="0.5" stopColor="#ff6a3a" stopOpacity="0.9" />
            <stop offset="0.78" stopColor="#ff2a34" stopOpacity="0.7" />
            <stop offset="1" stopColor="#ff2a34" stopOpacity="0" />
          </linearGradient>
          <path id="ewa-sig-getsuga-star" d={STAR} />
          {/* the cleaver along +x from its grip: a black flat, a broad white edge, a hooked heel */}
          <g id="ewa-sig-getsuga-cleaver">
            <path d={BLADE} fill="#08050c" stroke="#e0102a" strokeWidth="5" strokeLinejoin="round" />
            <path d={BLADE_EDGE} fill="#f6efe6" />
            <path d="M 60 34 C 260 36 460 14 620 -36" fill="none" stroke="#ff2a34" strokeWidth="4" strokeLinecap="round" />
            <path d="M -92 6 L 6 0" stroke="#efe6d8" strokeWidth="17" strokeLinecap="round" />
            <path d="M -78 -3 L -70 14 M -58 -4 L -50 13 M -38 -5 L -30 12 M -18 -6 L -10 11" stroke="#8d8172" strokeWidth="3" />
          </g>
          {/* the wave, its bow towards +x: the rim, the black body, the white core line */}
          <g id="ewa-sig-getsuga-crescent">
            <path d={moon(250, 60, 430)} fill="url(#ewa-sig-getsuga-rim)" />
            <path d={moon(226, 82, 392)} fill="#040106" />
            <path d={moon(196, 180, 372)} fill="#fff" />
          </g>
        </defs>

        <rect className={g.sky} width="100%" height="100%" fill="url(#ewa-sig-getsuga-sky)" />

        {/* the trench of red light the wave rips from the attacker's feet to the target's */}
        <g className={g.ground}>
          <g className={`${k.vb} ${g.trench}`}>
            <path className={g.trenchGlow} d={TRENCH_WIDE} fill="#ff2a24" filter="url(#ewa-sig-getsuga-soft)" />
            <path d={TRENCH_WIDE} fill="#e0102a" />
            <path d={TRENCH} fill="#ff9a4a" />
            <path d={TRENCH_CORE} fill="#0a0206" />
          </g>
        </g>
        {TRENCH_FIRE.map((f, i) => (
          <g key={i} className={g.along} style={cssVars({ '--t': f.t, '--kd': `${Math.round(500 * f.t)}ms` })}>
            <g className={g.burn}>
              <g className={g.lick}>
                <path d={f.path} fill="url(#ewa-sig-getsuga-fire)" stroke="url(#ewa-sig-getsuga-edge)" strokeWidth="6" strokeLinejoin="round" />
                <path d={f.inner} fill="url(#ewa-sig-getsuga-inner)" />
              </g>
            </g>
            {f.rocks.map((r, j) => (
              <polygon key={j} className={g.rock} style={cssVars({ '--tx': `${r.tx}px`, '--ty': `${r.ty}px` })} points={r.points} fill="#0d070b" stroke="#e0102a" strokeWidth="3" />
            ))}
          </g>
        ))}

        {/* the attacker: the pressure, the pillar of black flame, the chains, the raised cleaver */}
        <g className={k.atA}>
          <ellipse className={g.aura} cx="0" cy="-150" rx="520" ry="640" fill="url(#ewa-sig-getsuga-light)" />
          <ellipse className={g.press} cx="0" cy="250" rx="230" ry="50" fill="none" stroke="#050206" strokeWidth="26" />
          <ellipse className={g.press} cx="0" cy="250" rx="230" ry="50" fill="none" stroke="#ff2a34" strokeWidth="6" />
          <ellipse className={`${g.press} ${g.press2}`} cx="0" cy="250" rx="230" ry="50" fill="none" stroke="#ff2a34" strokeWidth="6" />
          <g className={g.pillar}>
            <Flames paths={PILLAR} inner={PILLAR_INNER} edge={16} />
          </g>
          <g className={g.licks}>
            {LICKS.map((d, i) => (
              <path key={i} className={g.rise} d={d} fill="url(#ewa-sig-getsuga-edge)" />
            ))}
          </g>
          <g className={g.lift}>
            {LIFT.map((r, i) => (
              <polygon key={i} className={g.float} style={cssVars({ '--ty': `${r.ty}px`, '--kd': `${r.d}ms` })} points={r.points} fill="#120a0e" stroke="#ff4a34" strokeWidth="3" strokeLinejoin="round" />
            ))}
          </g>

          <g className={g.chains} fill="none" strokeLinejoin="round">
            {CHAINS.map((c, i) => (
              <g key={i} className={k.vb} transform={`translate(${c.x} ${c.y}) rotate(${c.a})`}>
                <g className={g.chain}>
                  <path d={c.back} stroke="#9c1018" strokeWidth="7" opacity="0.7" />
                  <path d={c.front} stroke="#ff2a24" strokeWidth="20" opacity="0.4" />
                  <path d={c.front} stroke="#e0201e" strokeWidth="10" />
                  <path d={c.front} stroke="#ffc07a" strokeWidth="4" />
                </g>
              </g>
            ))}
          </g>
          <circle className={g.snap} cy="-20" r="330" fill="url(#ewa-sig-getsuga-core)" />
          {SNAP.map((a, i) => (
            <g key={i} className={k.vb} transform={`translate(0 -20) rotate(${a})`}>
              <rect className={g.snapSpark} x="150" y="-4" width={i % 2 === 0 ? 90 : 54} height="8" rx="4" fill={i % 3 === 0 ? '#fff' : '#ff8a3a'} />
            </g>
          ))}

          <g className={g.facing}>
            <g className={k.vb} transform="translate(0 -250)">
              {/* power running into the blade */}
              <g className={g.streams} fill="none" strokeLinecap="round">
                {STREAMS.map((d, i) => (
                  <g key={i} style={cssVars({ '--kd': `${-((i * 235) % 380)}ms` })}>
                    <path className={g.stream} d={d} pathLength={1} stroke="#ff2a34" strokeWidth="13" opacity="0.55" />
                    <path className={g.stream} d={d} pathLength={1} stroke="#ffe2cc" strokeWidth="4" />
                  </g>
                ))}
              </g>
              <g className={`${k.vb} ${g.blade}`}><g className={k.vb} transform="scale(1 -1)">
                <path className={g.bladeGlow} d={BLADE} fill="#ff2a24" stroke="#ff2a24" strokeWidth="26" filter="url(#ewa-sig-getsuga-soft)" />
                <g className={g.bladeFire}>
                  {BLADE_FIRE.map((f, i) => (
                    <g key={i} className={k.vb} transform={`translate(${f.x} ${f.y}) rotate(${f.a})`}>
                      <g className={g.tongue}><path d={f.d} fill="#07030a" stroke="#ff2a34" strokeWidth="5" strokeLinejoin="round" /></g>
                    </g>
                  ))}
                </g>
                <use href="#ewa-sig-getsuga-cleaver" />
                <path className={g.bladeLight} d={BLADE_LINE} pathLength={1} fill="none" stroke="#fff" strokeWidth="9" strokeLinecap="round" filter="url(#ewa-sig-getsuga-glow)" />
              </g></g>
              {/* the cut: the arc the blade leaves in the air */}
              <path className={g.swing} d={SWING} fill="url(#ewa-sig-getsuga-swing)" />
            </g>
          </g>
        </g>

        {/* the wave: a black crescent, a crimson rim, a white core, black fire torn off its back */}
        <g className={k.line}>
          <g className={`${k.vb} ${g.wake}`}><ellipse cx="-380" cy="0" rx="560" ry="230" fill="url(#ewa-sig-getsuga-wake)" /></g>
          <g className={`${k.vb} ${g.wave} ${g.echo2}`}><path d={moon(250, 60, 430)} fill="none" stroke="#ff2a34" strokeWidth="7" /></g>
          <g className={`${k.vb} ${g.wave} ${g.echo1}`}><path d={moon(250, 60, 430)} fill="#0a0206" stroke="#ff2a34" strokeWidth="9" /></g>
          <g className={`${k.vb} ${g.wave}`}>
            <path d={moon(270, 40, 440)} fill="#ff2a24" filter="url(#ewa-sig-getsuga-soft)" />
            {['edge', 'body'].map((pass) => (
              <g key={pass}>
                {WAVE_FIRE.map((f, i) => (
                  <g key={i} className={k.vb} transform={`translate(${f.x} ${f.y}) rotate(${f.a})`}>
                    <g className={g.tongue}>
                      {pass === 'edge' ? <path d={f.d} fill="none" stroke="#ff2a34" strokeWidth="15" strokeLinejoin="round" /> : <path d={f.d} fill="#050206" />}
                    </g>
                  </g>
                ))}
              </g>
            ))}
            <use href="#ewa-sig-getsuga-crescent" />
          </g>
        </g>

        {/* the target: it goes through; the pillar tears up; lightning, embers, ash */}
        <g className={k.atD}>
          <circle className={g.blast} r="420" fill="url(#ewa-sig-getsuga-core)" />
          <g className={k.vb} transform="translate(0 150) scale(1 0.3)">
            <circle className={g.shock} r="200" fill="none" stroke="#050206" strokeWidth="46" />
            <circle className={g.shock} r="200" fill="none" stroke="#ff4a34" strokeWidth="12" />
          </g>
          <g className={g.tower}>
            <rect x="-250" y="-1300" width="500" height="1450" fill="url(#ewa-sig-getsuga-column)" />
            <Flames paths={TOWER} inner={TOWER_INNER} edge={15} />
            <g className={g.towerRise}>
              {TOWER_LICKS.map((d, i) => (
                <path key={i} className={g.rise} d={d} fill="url(#ewa-sig-getsuga-edge)" />
              ))}
            </g>
          </g>
          <g className={g.bolts} fill="none" strokeLinejoin="round" strokeLinecap="round">
            {BOLTS.map((d, i) => (
              <g key={i} className={g.bolt}>
                <path d={d} stroke="#ff1a2c" strokeWidth="17" opacity="0.5" />
                <path d={d} stroke="#ff4a3a" strokeWidth="8" />
                <path d={d} stroke="#ffe9dc" strokeWidth="3" />
              </g>
            ))}
          </g>
          {/* the wound: where the wave went through */}
          <g className={k.rot}>
            <polygon className={g.wound} points="0,-330 13,-60 13,60 0,330 -13,60 -13,-60" fill="#ff2a34" filter="url(#ewa-sig-getsuga-glow)" />
            <polygon className={g.wound} points="0,-300 4,-50 4,50 0,300 -4,50 -4,-50" fill="#fff" />
          </g>
          {SHARDS.map((p, i) => (
            <polygon key={i} className={g.shard} style={cssVars({ '--tx': `${p.tx}px`, '--ty': `${p.ty}px` })} points={p.points} fill="#07030a" stroke={i % 3 === 0 ? '#ff8a3a' : '#e0102a'} strokeWidth="4" strokeLinejoin="round" />
          ))}
        </g>
        {EMBERS.map((p, i) => (
          <g key={i} className={g.along} style={cssVars({ '--t': p.t })}>
            <g className={g.ember} style={cssVars({ '--tx': `${p.tx}px`, '--ty': `${p.ty}px`, '--kd': `${p.d}ms` })}>
              {p.ash ? <path d="M -7 -2 L 2 -6 L 8 1 L 0 6 Z" fill="#1c1216" stroke="#5a2028" strokeWidth="1.5" /> : <circle r={p.r} fill={i % 3 === 0 ? '#ffc08a' : '#ff3a2c'} />}
            </g>
          </g>
        ))}
      </svg>

      <svg className={`${k.svg} ${g.over}`} aria-hidden="true">
        <defs>
          <radialGradient id="ewa-sig-getsuga-hush">
            <stop offset="0" stopColor="#fff" stopOpacity="0.9" />
            <stop offset="0.3" stopColor="#ffb6a4" stopOpacity="0.35" />
            <stop offset="1" stopColor="#e0102a" stopOpacity="0" />
          </radialGradient>
        </defs>
        {/* the held breath: black, the edge of the blade, one glint */}
        <g className={g.hush}>
          <rect width="100%" height="100%" fill="#030104" />
          <g className={k.atA}>
            <g className={g.facing}>
              <g className={k.vb} transform={`translate(0 -250) rotate(${RAISED}) scale(${REACH} ${-REACH})`}>
                <path d={BLADE_LINE} fill="none" stroke="#7d0a1c" strokeWidth="4" strokeLinecap="round" />
                <path className={g.edge} d={BLADE_LINE} pathLength={1} fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
                <g className={k.vb} transform="translate(452 -91)">
                  <circle className={g.glint} r="150" fill="url(#ewa-sig-getsuga-hush)" />
                  <use className={g.glint} href="#ewa-sig-getsuga-star" fill="#fff" />
                </g>
              </g>
            </g>
          </g>
        </g>

        {/* the cut: one white frame */}
        <rect className={g.white} width="100%" height="100%" fill="#fff" />

        {/* the impact: the picture in black on white, the wave going through */}
        <g className={g.impact}>
          <rect width="100%" height="100%" fill="#fff" />
          <g className={k.line}>
            {SPEED.map((l, i) => (
              <polygon key={i} points={l} fill="#050206" />
            ))}
          </g>
          <g className={k.atD}>
            <path d={BURST} fill="#050206" />
            <path d={BURST_CORE} fill="#fff" />
            <g className={k.rot}>
              <g className={k.vb} transform="translate(-70 0) scale(1.15)">
                <path d={moon(250, 60, 430)} fill="#050206" />
                <path d={moon(196, 178, 372)} fill="#fff" />
              </g>
              <polygon points="0,-900 9,0 0,900 -9,0" fill="#e0102a" />
            </g>
          </g>
        </g>
      </svg>
    </>
  );
}

/** a repeatable 0..1 for a shape's variation */
const hash = (i: number, j = 0): number => {
  const v = Math.sin(i * 127.1 + j * 311.7 + 1.7) * 43758.5453;
  return v - Math.floor(v);
};
const r0 = (v: number): number => Math.round(v);
const pt = (x: number, y: number): string => `${r0(x)} ${r0(y)}`;

/** the angle the cleaver is raised to: over the head, tipped back from the target (0 = towards it, −90 = straight up) */
const RAISED = -142;
/** the raised cleaver's scale as the breath is held */
const REACH = 0.87;

const STAR = 'M 0 -150 L 7 -9 L 95 0 L 7 9 L 0 150 L -7 9 L -95 0 L -7 -9 Z';

/** a tongue of flame rooted at (x, base), `h` tall, its tip blown `lean` aside, a second tip torn off its flank */
function tongue(x: number, base: number, w: number, h: number, lean: number): string {
  const s = lean < 0 ? -1 : 1;
  const a = x - (s * w) / 2;
  const b = x + (s * w) / 2;
  return (
    `M ${pt(a, base)} C ${pt(a - s * w * 0.28, base - h * 0.34)} ${pt(x - s * w * 0.3, base - h * 0.6)} ${pt(x + lean, base - h)} ` +
    `C ${pt(x + lean * 0.35 + s * w * 0.1, base - h * 0.76)} ${pt(x + s * w * 0.02, base - h * 0.6)} ${pt(x + s * w * 0.2, base - h * 0.46)} ` +
    `C ${pt(x + s * w * 0.28, base - h * 0.54)} ${pt(x + s * w * 0.36 + lean * 0.2, base - h * 0.6)} ${pt(x + s * w * 0.42 + lean * 0.45, base - h * 0.7)} ` +
    `C ${pt(b + s * w * 0.08, base - h * 0.45)} ${pt(b + s * w * 0.24, base - h * 0.22)} ${pt(b, base)} Z`
  );
}

/** the same tongues, smaller and inside: the dark red heart of the fire */
const heart = (rows: readonly (readonly number[])[], base: number): readonly string[] =>
  rows.filter((r) => r[2]! > 280).map(([x, w, h, lean]) => tongue(x!, base, w! * 0.42, h! * 0.72, -lean! * 0.4));

/** a wisp that has left the fire: a thin leaf of flame, pointed at both ends, `h` tall over (x, y) */
const lick = (x: number, y: number, w: number, h: number, lean: number): string =>
  `M ${pt(x + lean, y - h)} C ${pt(x - w * 0.4, y - h * 0.72)} ${pt(x - w * 1.3, y - h * 0.36)} ${pt(x - lean * 0.3, y)} C ${pt(x + w * 0.9, y - h * 0.26)} ${pt(x + w * 0.5, y - h * 0.56)} ${pt(x + lean, y - h)} Z`;

/** a crescent 2·h high, its bow at x = out, its hollow at x = inn, its tips swept back */
const moon = (out: number, inn: number, h: number): string =>
  `M -70 ${-h} C ${pt(out * 0.52, -h * 0.72)} ${pt(out, -h * 0.34)} ${out} 0 C ${pt(out, h * 0.34)} ${pt(out * 0.52, h * 0.72)} -70 ${h} ` +
  `C ${pt(inn * 0.5 - 8, h * 0.66)} ${pt(inn, h * 0.3)} ${inn} 0 C ${pt(inn, -h * 0.3)} ${pt(inn * 0.5 - 8, -h * 0.66)} -70 ${-h} Z`;

/** the cleaver (local units, +x from the grip; the cutting edge is the upper side; the scene draws it mirrored, edge towards the target) */
const BLADE = 'M 0 -10 L 14 -30 L -14 -62 C 60 -50 90 -72 150 -84 C 330 -118 520 -96 700 -20 C 560 4 420 30 260 42 C 170 48 90 46 44 38 L 26 74 L 6 40 Z';
const BLADE_EDGE = 'M -14 -62 C 60 -50 90 -72 150 -84 C 330 -118 520 -96 700 -20 C 520 -46 330 -58 170 -38 C 110 -30 60 -30 14 -30 Z';
const BLADE_LINE = 'M -14 -62 C 60 -50 90 -72 150 -84 C 330 -118 520 -96 700 -20';

/** where a point `s` along the raised cleaver is, from its grip */
const onBlade = (s: number): readonly [number, number] => {
  const a = (RAISED * Math.PI) / 180;
  return [Math.cos(a) * s, Math.sin(a) * s];
};

/** black fire standing round the attacker: a tall wall at its sides, low in front so it stays in sight (feet at y 250) */
const PILLAR_AT: readonly (readonly number[])[] = [
  [-176, 150, 900, -64], [176, 150, 960, 58],
  [-262, 160, 760, -84], [262, 160, 720, 92],
  [-222, 120, 600, 44], [222, 120, 640, -36],
  [-330, 120, 450, -92], [330, 120, 420, 96],
  [-290, 100, 300, 34], [290, 100, 330, -30],
  [-150, 90, 250, -30], [150, 90, 270, 34], [-88, 80, 130, -22], [88, 80, 142, 24],
];
/** where the fire meets the ground: the near side of a ring round the feet */
const foot = (x: number, rx: number, y: number): number => y + 26 * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2));
const PILLAR: readonly string[] = PILLAR_AT.map(([x, w, h, lean]) => tongue(x!, foot(x!, 340, 256), w!, h!, lean!));
const PILLAR_INNER = heart(PILLAR_AT, 262);

const LICKS: readonly string[] = Array.from({ length: 12 }, (_, i) => {
  const side = i % 2 === 0 ? -1 : 1;
  return lick(side * (130 + 200 * hash(i)), 60 - 260 * hash(i, 1), 11 + 9 * hash(i, 2), 110 + 110 * hash(i, 3), side * 34);
});

/** ground torn loose and lifted by the pressure */
const chunk = (x: number, y: number, s: number, i: number): string =>
  Array.from({ length: 6 }, (_, j) => {
    const a = (j / 6) * 2 * Math.PI + hash(i, j);
    const r = s * (0.65 + 0.5 * hash(i + 7, j));
    return `${r0(x + Math.cos(a) * r)},${r0(y + Math.sin(a) * r * 0.8)}`;
  }).join(' ');
const LIFT = Array.from({ length: 13 }, (_, i) => ({
  points: chunk(-400 + 66 * i + 30 * hash(i), 262 + 26 * hash(i, 1), 11 + 17 * hash(i, 2), i),
  ty: -r0(120 + 330 * hash(i, 3)),
  d: r0(180 * hash(i, 4)),
}));

/** the front or the back half of a chain round an ellipse, links evenly spaced: every second one face on, the others on edge */
function chain(rx: number, ry: number, front: boolean): string {
  const steps = 720;
  const at = (u: number): readonly [number, number] => [Math.cos(u) * rx, Math.sin(u) * ry];
  const links: string[] = [];
  let along = 0;
  let n = 0;
  for (let i = 0; i < steps; i++) {
    const u = (i / steps) * 2 * Math.PI;
    const [x, y] = at(u);
    const [x2, y2] = at(u + (2 * Math.PI) / steps);
    along += Math.hypot(x2 - x, y2 - y);
    if (along < n * 27) continue;
    n += 1;
    if (Math.sin(u) >= 0 !== front) continue;
    const a = Math.atan2(y2 - y, x2 - x);
    const l = n % 2 === 0 ? 20 : 15;
    const [dx, dy] = [Math.cos(a) * l, Math.sin(a) * l];
    const rot = r0((a * 180) / Math.PI);
    links.push(
      n % 2 === 0
        ? `M ${pt(x - dx, y - dy)} A ${l} 10 ${rot} 1 1 ${pt(x + dx, y + dy)} A ${l} 10 ${rot} 1 1 ${pt(x - dx, y - dy)}`
        : `M ${pt(x - dx, y - dy)} L ${pt(x + dx, y + dy)}`,
    );
  }
  return links.join(' ');
}
const CHAINS: readonly { readonly x: number; readonly y: number; readonly a: number; readonly back: string; readonly front: string }[] = [
  { x: 0, y: -60, a: -14, back: chain(200, 52, false), front: chain(200, 52, true) },
  { x: 0, y: 120, a: 9, back: chain(260, 66, false), front: chain(260, 66, true) },
];
const SNAP: readonly number[] = Array.from({ length: 18 }, (_, i) => r0(i * 20 + 14 * hash(i)));

/** power from the ground and the air into the blade, in the frame of its grip */
const STREAMS: readonly string[] = Array.from({ length: 20 }, (_, i) => {
  const [bx, by] = onBlade(110 + 22 * i);
  const side = i % 2 === 0 ? 1 : -1;
  const x = side * (110 + 290 * hash(i));
  const y = 510 - 330 * hash(i, 1);
  return `M ${pt(x, y)} C ${pt(x + side * (60 + 90 * hash(i, 4)), y - 330)} ${pt(bx + (side > 0 ? 300 : -60) + 90 * hash(i, 2), by + (side > 0 ? 20 : 230) - 130 * hash(i, 3))} ${pt(bx, by)}`;
});

/** black fire along the back of the blade, streaming off it */
const BLADE_FIRE = Array.from({ length: 8 }, (_, i) => ({
  x: 70 + i * 72,
  y: r0(34 - 5 * i),
  a: 118 + 8 * hash(i),
  d: tongue(0, 14, 62 - 2 * i, 130 + 90 * hash(i, 1), i % 2 === 0 ? 34 : -26),
}));

/** the arc of the cut: from the raised blade over the top and down past the target's side, thickest at its end */
const SWING = (() => {
  const n = 28;
  const side = (r: (u: number) => number): string[] =>
    Array.from({ length: n + 1 }, (_, i) => {
      const u = i / n;
      const a = ((RAISED + 20 + u * (34 - RAISED - 20)) * Math.PI) / 180;
      return pt(Math.cos(a) * r(u), Math.sin(a) * r(u));
    });
  return `M ${side(() => 640).join(' L ')} L ${side((u) => 640 - 190 * Math.sin(Math.PI * u ** 1.6)).reverse().join(' L ')} Z`;
})();

/** black fire torn off the hollow of the wave, blown back along −x */
const WAVE_FIRE = Array.from({ length: 11 }, (_, i) => {
  const u = (i - 5) / 5;
  return { x: r0(100 - 130 * u * u), y: r0(u * 340), a: r0(-90 - u * 16), d: tongue(0, 24, 96 - 30 * Math.abs(u), 420 - 200 * Math.abs(u) + 130 * hash(i), (i % 2 === 0 ? 1 : -1) * (30 + 34 * hash(i, 1))) };
});

/** the trench along x 0..1000: a jagged rip, wider towards the target */
const rip = (w: number, seed: number): string => {
  const side = (s: number): string[] =>
    Array.from({ length: 27 }, (_, i) => {
      const x = (i / 26) * 1000;
      const open = Math.min(1, i / 3) * Math.min(1, (26 - i) / 1.5 + 0.25);
      return `${r0(x + 12 * hash(i, seed))} ${(s * w * open * (0.55 + 0.75 * hash(i, seed + (s > 0 ? 1 : 2)))).toFixed(1)}`;
    });
  return `M ${side(-1).join(' L ')} L ${side(1).reverse().join(' L ')} Z`;
};
const TRENCH_WIDE = rip(30, 3);
const TRENCH = rip(17, 3);
const TRENCH_CORE = rip(7, 3);

/** fire and thrown rock along the trench: `t` is the way from the attacker's feet to the target's */
const TRENCH_FIRE = Array.from({ length: 11 }, (_, i) => ({
  t: Number((0.1 + 0.082 * i).toFixed(3)),
  path: tongue(0, 14, 62 + 26 * hash(i), 110 + 130 * hash(i, 1), (i % 2 === 0 ? 1 : -1) * (14 + 20 * hash(i, 2))),
  inner: tongue(0, 12, 30, 80 + 90 * hash(i, 1), (i % 2 === 0 ? -1 : 1) * 10),
  rocks: [0, 1].map((j) => ({ tx: r0((j === 0 ? -1 : 1) * (50 + 130 * hash(i, j + 3))), ty: -r0(130 + 190 * hash(i, j + 5)), points: chunk(0, 0, 10 + 13 * hash(i, j + 7), i * 2 + j) })),
}));

/** the pillar out of the target (300 units = its height, feet at y 150): torn sides, a splayed foot */
const TOWER_AT: readonly (readonly number[])[] = [
  [0, 230, 1600, 40], [-70, 150, 1350, -60], [74, 150, 1400, 66],
  [-104, 120, 960, -84], [108, 120, 1040, 80], [-128, 110, 700, -96], [132, 110, 760, 92],
  [-160, 110, 470, -104], [164, 110, 520, 100], [-206, 100, 270, -96], [210, 100, 300, 92],
  [-60, 90, 250, 24], [64, 90, 290, -26], [-256, 80, 150, -70], [258, 80, 160, 74], [0, 80, 150, 14],
];
const TOWER: readonly string[] = TOWER_AT.map(([x, w, h, lean]) => tongue(x!, foot(x!, 270, 146), w!, h!, lean!));
const TOWER_INNER = heart(TOWER_AT.slice(5), 160);
const TOWER_LICKS: readonly string[] = Array.from({ length: 8 }, (_, i) => lick((i % 2 === 0 ? -1 : 1) * (150 + 90 * hash(i, 9)), 60 - 330 * hash(i, 8), 12, 120 + 90 * hash(i, 7), i % 2 === 0 ? -34 : 34));

/** red lightning up the pillar: a wandering line, a branch thrown off it */
const BOLTS: readonly string[] = Array.from({ length: 6 }, (_, i) => {
  let x = -120 + 48 * i;
  let y = 150;
  const pts: (readonly [number, number])[] = [[x, y]];
  while (y > -900) {
    const j = pts.length;
    y -= 34 + 84 * hash(i, j);
    x += (hash(i, j + 40) - 0.5) * 130 - (x + 120 - 48 * i) * 0.3;
    pts.push([x, y]);
  }
  const [bx, by] = pts[3 + (i % 4)]!;
  const s = i < 3 ? -1 : 1;
  return `M ${pts.map(([px, py]) => pt(px, py)).join(' L ')} M ${pt(bx, by)} L ${pt(bx + s * 74, by - 26)} L ${pt(bx + s * 96, by - 84)} L ${pt(bx + s * 176, by - 112)} L ${pt(bx + s * 210, by - 190)}`;
});

const SHARDS = Array.from({ length: 14 }, (_, i) => {
  const a = (i / 14) * 2 * Math.PI + hash(i);
  const d = 330 + 260 * hash(i, 1);
  return { tx: r0(Math.cos(a) * d), ty: r0(Math.sin(a) * d * 0.75 - 90), points: chunk(0, 0, 14 + 16 * hash(i, 2), i + 40) };
});

/** what is left: embers off the trench and the pillar, and ash */
const EMBERS = Array.from({ length: 50 }, (_, i) => ({
  t: Number((i < 24 ? hash(i, 30) : 0.86 + 0.28 * hash(i, 30)).toFixed(3)),
  tx: r0(-140 + 280 * hash(i, 31)),
  ty: -r0(160 + 420 * hash(i, 32)),
  r: r0(4 + 8 * hash(i, 33)),
  d: r0(620 * hash(i, 34)),
  ash: i % 4 === 3,
}));

/** the impact frame's black speed lines, along the wave's way */
const SPEED: readonly string[] = Array.from({ length: 26 }, (_, i) => {
  const y = -900 + 72 * i + 40 * hash(i);
  const w = 3 + 13 * hash(i, 1);
  const from = -500 + 500 * hash(i, 2);
  return `${r0(from)},${r0(y)} ${r0(from + 700 + 900 * hash(i, 3))},${r0(y - w)} ${r0(from + 700 + 900 * hash(i, 3))},${r0(y + w)}`;
});
const burst = (inner: number, outer: number, n: number, seed: number): string =>
  `M ${Array.from({ length: n * 2 }, (_, i) => {
    const a = (i / (n * 2)) * 2 * Math.PI;
    const r = i % 2 === 0 ? outer * (0.55 + 0.75 * hash(i, seed)) : inner * (0.8 + 0.4 * hash(i, seed));
    return pt(Math.cos(a) * r, Math.sin(a) * r);
  }).join(' L ')} Z`;
const BURST = burst(210, 620, 19, 50);
const BURST_CORE = burst(80, 210, 13, 51);
