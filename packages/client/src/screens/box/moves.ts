/**
 * Party <-> box moves as a queue: the screen shows them at once (`projectMoves` over the store), the server hears them
 * one at a time through the box route's action. A refused move leaves the queue, so the creature goes back by itself;
 * the rest of its batch is dropped. The queue outlives the screen: closing the box does not stop a batch halfway.
 */
import type { ActionFunctionArgs } from 'react-router';
import { create } from 'zustand';
import { ofAccount } from '../../state/account';
import type { CreatureInstance } from '@ewa/core';
import { boxAction } from '../../app/actions';
import { toast } from '../../state/notifications';

export const PARTY_SIZE = 6;

export type BoxMove =
  | { readonly intent: 'withdraw' | 'deposit'; readonly id: string }
  | { readonly intent: 'swap'; readonly partyId: string; readonly boxId: string };

interface Queued {
  readonly move: BoxMove;
  readonly batch: number;
  /** place in its batch, 0-based */
  readonly at: number;
  readonly of: number;
  /** a finished batch says so in one toast; a single drag shows for itself */
  readonly summary: boolean;
}

export const useBoxMoves = create<{ readonly queue: readonly Queued[] }>()(() => ({ queue: [] }));

export interface PartyBox {
  readonly party: readonly CreatureInstance[];
  readonly box: readonly CreatureInstance[];
}

/** Party and box as they will be once `moves` land. A move that already landed (or cannot) changes nothing. */
export function projectMoves(from: PartyBox, moves: readonly BoxMove[]): PartyBox {
  if (moves.length === 0) return from;
  const party = [...from.party];
  const box = [...from.box];
  for (const m of moves) {
    if (m.intent === 'swap') {
      const p = party.findIndex((c) => c.id === m.partyId);
      const b = box.findIndex((c) => c.id === m.boxId);
      if (p < 0 || b < 0) continue;
      [party[p], box[b]] = [box[b]!, party[p]!];
    } else if (m.intent === 'withdraw') {
      const b = box.findIndex((c) => c.id === m.id);
      if (b >= 0 && party.length < PARTY_SIZE) party.push(...box.splice(b, 1));
    } else {
      const p = party.findIndex((c) => c.id === m.id);
      if (p >= 0 && party.length > 1) box.push(...party.splice(p, 1));
    }
  }
  return { party, box };
}

/** The route action itself: it writes the store and toasts the reason of a refusal. */
async function request(move: BoxMove): Promise<boolean> {
  const req = new Request(new URL('/play/box', window.location.origin), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(move),
  });
  const res = await boxAction({ request: req, params: {}, context: {} } as unknown as ActionFunctionArgs);
  return res.data.ok;
}

const plural = (n: number): string => `${n} creature${n === 1 ? '' : 's'}`;

let batches = 0;
let draining = false;

async function drain(): Promise<void> {
  if (draining) return;
  draining = true;
  try {
    for (let head = useBoxMoves.getState().queue[0]; head !== undefined; head = useBoxMoves.getState().queue[0]) {
      const { move, batch, at, of, summary } = head;
      const ok = await request(move);
      useBoxMoves.setState((st) => ({ queue: ok ? st.queue.slice(1) : st.queue.filter((q) => q.batch !== batch) }));
      if (!summary) continue;
      const where = move.intent === 'deposit' ? 'the box' : 'your party';
      if (!ok && of > 1) toast('warn', `Moved ${at} of ${of} to ${where}. The other ${of - at} stayed where they were.`);
      else if (ok && at === of - 1) toast('success', `Moved ${plural(of)} to ${where}.`);
    }
  } finally {
    draining = false;
  }
}

export function moveCreatures(moves: readonly BoxMove[], opts: { readonly summary?: boolean } = {}): void {
  if (moves.length === 0) return;
  batches += 1;
  const batch = batches;
  const added = moves.map((move, at): Queued => ({ move, batch, at, of: moves.length, summary: opts.summary === true }));
  useBoxMoves.setState((st) => ({ queue: [...st.queue, ...added] }));
  void drain();
}

ofAccount(useBoxMoves);
