/** A ring from the anvil of Cinderhold, drawn: the metal, the mark on each of the five places (an open place is a dashed gap), the temper's colour. After render's `orbRing.ts`. */
import { RING_METAL, temperHex } from '@ewa/render';
import type { RingMark } from '@ewa/content';
import { ringPlaceAngles } from '@ewa/render';

const R = 31; const T = 9;

export function MarkShape({ mark, metal, tint }: { readonly mark: RingMark; readonly metal: string; readonly tint: string }) {
  const [, dark, shine] = RING_METAL[metal] ?? RING_METAL.c!;
  // drawn at the top of the ring: the tube's middle at (0, 0), outward is up
  switch (mark) {
    case 0: return <g fill={dark}>{[-5, 0, 5].map((x) => <rect key={x} x={x - 0.9} y={-T / 2 - 0.6} width={1.8} height={T + 1.2} />)}</g>;
    case 1: return <g fill={tint} stroke={dark} strokeWidth={0.6}><circle cx={0} cy={-T / 2} r={3.2} /><circle cx={-4.6} cy={0.6} r={2.3} /><circle cx={4.6} cy={0.6} r={2.3} /></g>;
    case 2: return <g stroke={dark} strokeWidth={0.6}>{[-4.6, 0, 4.6].map((x) => <rect key={x} x={x - 1.7} y={-T / 2 - 1.8} width={3.4} height={T + 3.6} rx={1.6} fill={x === 0 ? tint : shine} transform={`rotate(9 ${x} 0)`} />)}</g>;
    case 3: return <g><rect x={-4.4} y={-T / 2 - 2.4} width={8.8} height={3.4} fill={shine} /><path d={`M-3.6 ${-T / 2 - 2.2} L0 ${-T / 2 - 15} L3.6 ${-T / 2 - 2.2} Z`} fill={tint} stroke={dark} strokeWidth={0.6} /></g>;
  }
}

export interface RingIconProps {
  readonly metal: string;
  readonly marks: readonly (RingMark | null)[];
  readonly temper: string;
  readonly size?: number;
  readonly label?: string;
  /** a gem in it */
  readonly gem?: boolean;
  readonly className?: string | undefined;
}

export function RingIcon({ metal, marks, temper, size = 64, label, gem = false, className }: RingIconProps) {
  const [body, dark, shine] = RING_METAL[metal] ?? RING_METAL.c!; const tint = temperHex(metal, temper);
  return (
    <svg className={className} width={size} height={size} viewBox="-54 -54 108 108" role={label === undefined ? undefined : 'img'} aria-label={label} aria-hidden={label === undefined || undefined}>
      <circle r={R} fill="none" stroke={dark} strokeWidth={T + 2} />
      <circle r={R} fill="none" stroke={body} strokeWidth={T} />
      <circle r={R + T / 2 - 1.2} fill="none" stroke={shine} strokeWidth={1} />
      {gem && <path d="M0 -21 L20 -6.5 L12.3 17 L-12.3 17 L-20 -6.5 Z" fill="#d58be4" stroke="#211e29" strokeWidth={2} />}
      {marks.flatMap((m, i) => ringPlaceAngles(i).map((a) => (
        <g key={`${i}:${a}`} transform={`translate(${(Math.cos(a) * R).toFixed(2)} ${(-Math.sin(a) * R).toFixed(2)}) rotate(${(90 - (a * 180) / Math.PI).toFixed(1)})`}>
          {m === null ? <rect x={-8} y={-T / 2 - 1.4} width={16} height={T + 2.8} fill="none" stroke="#ffffff" strokeOpacity={0.55} strokeWidth={1.2} strokeDasharray="3 2.4" /> : <MarkShape mark={m} metal={metal} tint={tint} />}
        </g>
      )))}
    </svg>
  );
}
