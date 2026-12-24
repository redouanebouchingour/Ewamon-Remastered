/**
 * One encoding of a tick's moved entities for all viewers (IMPLEMENTATION-NOTES "A crowd arrives").
 *
 * Every client of a zone has its own `StateView`, and Colyseus encodes each changed PlayerState again for each view that
 * sees it: 200 players in one square are 40 000 encodings of the same 200 rows, twenty times a second, which was the
 * largest cost of a full town by far. The bytes of such a row do not depend on who looks: no field of PlayerState or
 * SpawnState carries a view tag of its own, only the maps that hold them do. So the rows are encoded once per patch, one
 * behind the other, and a view gets copies of the ones it sees, which for a crowd in one place is one copy of all.
 *
 * It takes the place of the encoder's per-view walk over the tick's changes and writes the same bytes in the same order
 * (`view-patches.test.ts` compares the two). The library's own walk still runs whenever a changed tree is not such a row
 * (an entity joining or leaving its map this tick), when a view's patch does not fit the buffer (it grows it), and for
 * everything a view gained or lost since its last patch (`view.changes`, before this).
 */
import { Encoder, Schema } from '@colyseus/schema';
import type { StateView } from '@colyseus/schema';

/**
 * A joining client's full state in a town of a hundred is past the library's 16 KB, and a full state that does not fit is
 * encoded twice, with a warning on the console, for every single join.
 */
export const ENCODE_BUFFER_BYTES = 128 * 1024;
Encoder.BUFFER_SIZE = ENCODE_BUFFER_BYTES;

type ChangeTree = Parameters<StateView['isChangeTreeVisible']>[0];

interface Rows {
  readonly bytes: Uint8Array;
  readonly trees: readonly ChangeTree[];
  /** row i is bytes[at[i]] up to bytes[at[i + 1]] */
  readonly at: readonly number[];
}

/** The rows a patch changed, encoded once; null when a changed tree is not a plain entity row. */
function encodeRows(walk: Encoder['encode'], scratch: Uint8Array): Rows | null {
  const trees: ChangeTree[] = [];
  const at: number[] = [];
  const it = { offset: 0 };
  let plain = true;
  // a view that sees everything: the walk asks it about each changed tree right before it writes that tree
  const all = {
    isChangeTreeVisible(tree: ChangeTree): boolean {
      trees.push(tree);
      at.push(it.offset);
      // a changed map or list inside the views (somebody joined or left): each view gets its own items of it
      if (tree.isFiltered && !(tree.ref instanceof Schema)) plain = false;
      return plain;
    },
    hasTagOnTree(): boolean {
      plain = false; // a field with a view tag of its own: who sees it differs per view
      return false;
    },
  } as unknown as StateView;
  const bytes = walk(it, all, scratch, 0);
  // a scratch buffer that overflowed made the walk start over in another one: its rows were noted twice
  if (!plain || bytes.buffer !== scratch.buffer) return null;
  at.push(it.offset);
  // a tree outside every view (the room's own fields) must write nothing here: they are in the shared part
  for (let i = 0; i < trees.length; i++) if (!trees[i]!.isFiltered && at[i + 1]! > at[i]!) return null;
  return { bytes, trees, at };
}

/** Installs the shared rows on a room's encoder. */
export function shareViewPatches(encoder: Encoder): void {
  const walk = encoder.encode.bind(encoder);
  const discard = encoder.discardChanges.bind(encoder);
  const scratch = new Uint8Array(ENCODE_BUFFER_BYTES / 4);
  /** this patch's rows; undefined until a view asks for them */
  let rows: Rows | null | undefined;
  encoder.discardChanges = () => {
    rows = undefined;
    discard();
  };
  encoder.encode = (it = { offset: 0 }, view, buffer = encoder.sharedBuffer, initialOffset = it.offset) => {
    if (view === undefined) {
      rows = undefined;
      return walk(it, view, buffer, initialOffset);
    }
    if (rows === undefined) rows = encodeRows(walk, scratch);
    if (rows === null || it.offset + rows.bytes.length > buffer.byteLength) return walk(it, view, buffer, initialOffset);
    const { bytes, trees, at } = rows;
    // neighbouring visible rows go over in one copy
    let from = -1;
    for (let i = 0; i <= trees.length; i++) {
      if (i < trees.length && view.isChangeTreeVisible(trees[i]!)) {
        if (from < 0) from = at[i]!;
      } else if (from >= 0) {
        buffer.set(bytes.subarray(from, at[i]!), it.offset);
        it.offset += at[i]! - from;
        from = -1;
      }
    }
    return buffer.subarray(0, it.offset);
  };
}
