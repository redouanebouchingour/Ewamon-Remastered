import { DREAMRIFT_FLOORS } from '@ewa/protocol';
import { depthWords } from '../state/dreamrift';
import { Pips } from '../ui/Pips';

/**
 * The Dreamrift: a run's depth (0..4, the deepest floor reached, +1 for a clear) as four pips — Stratum I to III and
 * the Deep — lit from the left; a clear lights them gold. The words ("Reached Stratum III") are the label.
 */
export function DepthPips({ depth, cleared, size = 'md' }: { readonly depth: number; readonly cleared: boolean; readonly size?: 'sm' | 'md' }) {
  const done = cleared || depth >= DREAMRIFT_FLOORS;
  return <Pips total={DREAMRIFT_FLOORS} lit={done ? DREAMRIFT_FLOORS : depth + 1} done={done} label={depthWords(depth, cleared)} size={size} />;
}
