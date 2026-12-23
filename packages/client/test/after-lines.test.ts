// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { STORY } from '@ewa/content';
import { createAfterLines } from '../src/scene/afterLines';
import { beatDialogue } from '../src/scene/dialogue';
import { useUiStore } from '../src/state/ui';

const ui = () => useUiStore.getState();
const settle = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
const after = (id: string) => beatDialogue(id, 'complete', (s) => s)!;

beforeEach(() => ui().reset());

describe('lines that follow what is on screen', () => {
  const talkBeats = STORY.filter((b) => b.battle === null && b.after.length > 0);

  it('covers the five talk beats with after lines', () => {
    expect(talkBeats.map((b) => b.id)).toEqual(['bloom_after', 'drowned_harbour', 'current_after', 'fault_after', 'the_requisition']);
  });

  it.each(talkBeats.map((b) => [b.id, b] as const))('%s: its own lines stay up until they are read, then the after lines open', async (id, b) => {
    const q = createAfterLines();
    ui().setDialogue({ speaker: 'x', lines: b.lines, index: 0, targetId: `beat:${id}` });
    q.push(after(id), `beat:${id}:after`);
    await settle();
    expect(ui().dialogue?.lines).toBe(b.lines);
    ui().setDialogue(null);
    await settle();
    expect(ui().dialogue?.targetId).toBe(`beat:${id}:after`);
    expect(ui().dialogue?.lines).toBe(b.after);
  });

  it('opens at once when nothing is on screen', () => {
    createAfterLines().push(after('bloom_after'), 't');
    expect(ui().dialogue?.targetId).toBe('t');
  });

  it('queued lines open one after the other, none is lost', async () => {
    const q = createAfterLines();
    ui().setDialogue({ speaker: 'x', lines: ['a'], index: 0, targetId: 'open' });
    q.push(after('bloom_after'), 'first');
    q.push(after('current_after'), 'second');
    ui().setDialogue(null);
    await settle();
    expect(ui().dialogue?.targetId).toBe('first');
    ui().setDialogue(null);
    await settle();
    expect(ui().dialogue?.targetId).toBe('second');
    ui().setDialogue(null);
    await settle();
    expect(ui().dialogue).toBeNull();
  });

  it('clear drops what waits', async () => {
    const q = createAfterLines();
    ui().setDialogue({ speaker: 'x', lines: ['a'], index: 0, targetId: 'open' });
    q.push(after('bloom_after'), 'first');
    q.clear();
    ui().setDialogue(null);
    await settle();
    expect(ui().dialogue).toBeNull();
  });
});

describe('a cutscene in the same queue', () => {
  it('waits for the battle, then runs in its turn', async () => {
    const q = createAfterLines();
    const order: string[] = [];
    ui().setDialogue({ speaker: 'x', lines: ['a'], index: 0, targetId: 'open' });
    q.pushRun(() => order.push('scene'));
    q.push(after('bloom_after'), 'lines');
    await settle();
    expect(order).toEqual([]);
    ui().setDialogue(null);
    await settle();
    expect(order).toEqual(['scene']);
  });
});
