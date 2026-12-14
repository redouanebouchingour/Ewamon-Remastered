/** Den depth as four pips: one per chamber beaten (the fourth is the legend). */
import { DEN_CHAMBERS } from '@ewa/protocol';
import { depthWords } from '../state/giantDen';
import { Pips } from '../ui/Pips';

export function DenPips({ depth, cleared, size = 'md' }: { readonly depth: number; readonly cleared: boolean; readonly size?: 'sm' | 'md' }) {
  const done = cleared || depth >= DEN_CHAMBERS;
  return <Pips total={DEN_CHAMBERS} lit={done ? DEN_CHAMBERS : depth} done={done} label={depthWords(depth, cleared)} size={size} />;
}
