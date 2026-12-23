/**
 * SPEC §20.4.7: lines that follow something still on screen (a story beat's `after` lines, a league trainer's `post`
 * lines). They open once no battle runs, no dialogue is open and no cutscene plays, in the order they were queued.
 *
 * The server completes a talk beat while its first page is still up, so opening `after` at once replaced the beat's own
 * lines (bloom_after, drowned_harbour, current_after, fault_after and the_requisition lost their main text).
 */
import { cutsceneOpen, useCutsceneStore } from '../cutscene/state';
import { useUiStore } from '../state/ui';
import type { DialogueLines } from './dialogue';

export interface AfterLines {
  push(d: DialogueLines, targetId: string): void;
  /** Drops what still waits (the world is left). */
  clear(): void;
}

export function createAfterLines(): AfterLines {
  const queue: { readonly d: DialogueLines; readonly targetId: string }[] = [];
  let off: (() => void) | null = null;
  let checking = false;

  const free = (): boolean => {
    const ui = useUiStore.getState();
    return ui.battle === null && ui.dialogue === null && !cutsceneOpen();
  };
  const stop = (): void => {
    off?.();
    off = null;
  };
  const showNext = (): void => {
    if (!free()) return;
    const next = queue.shift();
    if (queue.length === 0) stop();
    if (next !== undefined) useUiStore.getState().setDialogue({ speaker: next.d.speaker, lines: next.d.lines, index: 0, targetId: next.targetId });
  };
  // a battle's start closes the dialogue just before it opens the battle: look again once that has settled
  const check = (): void => {
    if (checking) return;
    checking = true;
    queueMicrotask(() => {
      checking = false;
      showNext();
    });
  };

  return {
    push(d, targetId) {
      queue.push({ d, targetId });
      if (queue.length === 1 && free()) {
        showNext();
        return;
      }
      if (off !== null) return;
      const offUi = useUiStore.subscribe((s) => s.battle === null && s.dialogue === null, (ok) => {
        if (ok) check();
      });
      const offScene = useCutsceneStore.subscribe((s) => s.scene === null && s.recap === null, (ok) => {
        if (ok) check();
      });
      off = () => { offUi(); offScene(); };
    },
    clear() {
      queue.length = 0;
      stop();
    },
  };
}
