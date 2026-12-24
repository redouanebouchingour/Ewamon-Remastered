// @vitest-environment jsdom
/** The battle menu from the keyboard (2026-12-23): numbered lists, arrows, who gets an item, the forced replacement. */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createContentIndex } from '@ewa/content';
import { digestBattleState } from '@ewa/core';
import type { Action, BattleEvent } from '@ewa/core';
import { createBattleController } from '../src/battle/BattleController';
import type { BattleView } from '../src/battle/BattleController';
import { BattleMenu } from '../src/battle/BattleMenu';
import { STEP_MS } from '../src/battle/constants';
import { setBattleActions } from '../src/battle/controllerRef';
import { moveFocus, nearest } from '../src/battle/menuFocus';
import { useNotificationsStore } from '../src/state/notifications';
import { useSessionStore } from '../src/state/session';
import { useUiStore } from '../src/state/ui';
import { makeCreature, startBattle } from './battleFuzz';

const content = createContentIndex();

beforeEach(() => {
  useUiStore.getState().reset();
  useNotificationsStore.getState().clear();
});
afterEach(() => {
  cleanup();
  setBattleActions(null);
  useSessionStore.getState().clearSession();
});

/** A wild battle: Bramblecub (hurt) on the field, Glimfin at full HP, Cindercap fainted. */
function battle(items: Record<string, number>) {
  const noop = (): undefined => undefined;
  const view: BattleView = {
    enterBattle: noop, exitBattle: noop, setBattler: noop, setPose: noop, hurt: noop, vfx: noop, prewarm: noop, syncFrom: noop,
    setWeather: noop, cue: noop, shake: noop, setTimeScale: noop, hitstopEnabled: () => false, slowmoEnabled: () => false,
    playSfx: noop, setBattleHud: noop, setThreat: noop,
  };
  const sent: Action[] = [];
  const c = createBattleController({
    content, send: (type, payload) => void (type === 'battleAction' && sent.push((payload as unknown as { action: Action }).action)),
    reduced: () => false, instantText: () => true, selfPosition: () => ({ x: 0, z: 0 }), summaryAt: () => null,
    selfId: () => 'p0', raidId: () => null, view, defer: (fn) => fn(),
  });
  setBattleActions({ submit: (a) => c.submit(a), check: (a) => c.check(a), dismissResult: () => c.dismissResult(), undoPick: () => c.undoPick() });
  const mine = (id: string, uid: string, hp?: number) => {
    const m = makeCreature(content, content.species(id), 20, uid, 'p0');
    return hp === undefined ? m : { ...m, hp };
  };
  const party = [mine('bramblecub', 'mine-1', 5), mine('glimfin', 'mine-2'), mine('cindercap', 'mine-3', 0)];
  useSessionStore.setState({ inventory: { party, box: [], items, money: 0 } as never });
  const r = startBattle(content, 7, 'wild', party, [makeCreature(content, content.species('mossling'), 5, 'wild-1', null)]);
  c.onBattleStart({ type: 'battleStart', battleId: '00000000-0000-4000-8000-00000000d3f2', format: 'wild', seat: 0, state: r.state, events: [...r.events] as BattleEvent[], stateDigest: digestBattleState(r.state) });
  for (let i = 0; i < 4000 && c.player.isPlaying; i++) c.player.step(STEP_MS);
  render(<BattleMenu />);
  return { sent };
}

const press = (key: string, init: KeyboardEventInit = {}): void => act(() => void fireEvent.keyDown(document.activeElement ?? window, { key, ...init }));
const focused = (): string => document.activeElement?.closest('[data-key]')?.textContent ?? '';

describe('who gets an item', () => {
  it('the bag asks, blocks what would be wasted, and sends the chosen one', () => {
    const { sent } = battle({ potion: 2 });
    press('b');
    expect(focused()).toContain('Potion');
    press('1');
    const list = screen.getByRole('list', { name: 'Use Potion on' });
    const rows = within(list).getAllByRole('listitem');
    expect(rows[1]!.textContent).toContain('Already at full HP');
    expect(rows[2]!.textContent).toContain('Fainted');
    // the one on the field is first in line
    expect(focused()).toContain('Bramblecub');
    press('2');
    expect(sent).toEqual([]);
    press('1');
    expect(sent).toEqual([{ kind: 'item', item: 'potion', target: 0 }]);
  });

  it('a revive goes to the fainted one; Escape goes back one step at a time', () => {
    const { sent } = battle({ revive: 1 });
    fireEvent.click(screen.getByRole('button', { name: /Bag/ }));
    press('1');
    press('Escape');
    expect(screen.queryByTestId('battle-item-targets')).toBeNull();
    expect(focused()).toContain('Revive');
    press('1');
    expect(focused()).toContain('Cindercap');
    // jsdom does not turn Enter into a click; the button does in a browser
    fireEvent.click(document.activeElement!);
    expect(sent).toEqual([{ kind: 'item', item: 'revive', target: 2 }]);
  });

  it('an item nobody needs cannot be opened', () => {
    battle({ antidote: 1 });
    fireEvent.click(screen.getByRole('button', { name: /Bag/ }));
    const row = within(screen.getByRole('list', { name: 'Bag' })).getByRole('listitem') as HTMLButtonElement;
    expect(row.disabled).toBe(true);
    expect(row.textContent).toContain('Nobody needs it');
  });

  it('a key held down never chooses in the list it just opened', () => {
    const { sent } = battle({ potion: 2 });
    fireEvent.click(screen.getByRole('button', { name: /Bag/ }));
    press('1');
    press('1', { repeat: true });
    press('Enter', { repeat: true });
    expect(sent).toEqual([]);
    expect(screen.getByTestId('battle-item-targets')).toBeTruthy();
  });
});

describe('letters and numbers', () => {
  it('no key means two things: the commands have letters, the open list the numbers', () => {
    const { sent } = battle({ spark_orb: 3 });
    const keys = within(screen.getByRole('navigation', { name: 'Battle commands' })).getAllByRole('button').map((b) => b.querySelector('kbd')!.textContent);
    expect(keys).toEqual(['F', 'P', 'B', 'O', 'R']);
    press('o');
    expect(screen.getByRole('list', { name: 'Orbs' })).toBeTruthy();
    press('p');
    expect(screen.getByRole('list', { name: 'Switch' })).toBeTruthy();
    press('f');
    expect(screen.getByTestId('battlemenu').dataset['menu']).toBe('moves');
    press('2');
    expect(sent.map((a) => a.kind)).toEqual(['move']);
  });

  it('a held letter is not a second press, and Run runs', () => {
    const { sent } = battle({});
    press('r', { repeat: true });
    expect(sent).toEqual([]);
    press('r');
    expect(sent).toEqual([{ kind: 'flee' }]);
  });
});

describe('the other lists', () => {
  it('Party switches by number, a creature that cannot come is refused', () => {
    const { sent } = battle({});
    fireEvent.click(screen.getByRole('button', { name: /Party/ }));
    press('1');
    press('3');
    expect(sent).toEqual([]);
    press('2');
    expect(sent).toEqual([{ kind: 'switch', to: 1 }]);
  });

  it('Orbs throw by number', () => {
    const { sent } = battle({ spark_orb: 3 });
    fireEvent.click(screen.getByRole('button', { name: /Orbs/ }));
    // what it is worth now, in a word
    expect(within(screen.getByRole('list', { name: 'Orbs' })).getByRole('listitem').textContent).toMatch(/(Poor|Fair|Good) chance|Cannot miss/);
    press('1');
    expect(sent).toEqual([{ kind: 'catch', orb: 'spark_orb' }]);
  });

  it('a forced replacement takes the numbers too, and never takes the focus by itself', () => {
    battle({});
    const b = useUiStore.getState().battle!;
    act(() => useUiStore.getState().setBattle({ ...b, phase: 'replacement' }));
    expect(screen.getByRole('list', { name: 'Choose a replacement' })).toBeTruthy();
    expect(focused()).toBe('');
    expect(screen.getByTestId('battlemenu').textContent).toContain('1–3');
  });

  it('typing in the chat is not a choice', () => {
    const { sent } = battle({});
    fireEvent.click(screen.getByRole('button', { name: /Party/ }));
    const chat = document.body.appendChild(document.createElement('input'));
    chat.focus();
    press('2');
    press('ArrowDown');
    expect(sent).toEqual([]);
    expect(document.activeElement).toBe(chat);
    chat.remove();
  });
});

describe('arrows', () => {
  const box = (left: number, top: number) => ({ left, top, width: 100, height: 40 });

  it('go to the nearest control that way: rows, columns and the rail', () => {
    // a rail of two at the left, a grid of 3 + 2 beside it
    const all = [box(0, 0), box(0, 50), box(120, 0), box(230, 0), box(340, 0), box(120, 50), box(230, 50)];
    const from = (i: number, key: string): number => {
      const rest = all.filter((_, k) => k !== i);
      const n = nearest(all[i]!, rest, key);
      return n < 0 ? -1 : all.indexOf(rest[n]!);
    };
    expect(from(2, 'ArrowRight')).toBe(3);
    expect(from(3, 'ArrowDown')).toBe(6);
    expect(from(4, 'ArrowDown')).toBe(6);
    expect(from(5, 'ArrowLeft')).toBe(1);
    expect(from(0, 'ArrowRight')).toBe(2);
    expect(from(0, 'ArrowUp')).toBe(-1);
  });

  it('into the rail land on the open command', () => {
    const root = document.body.appendChild(document.createElement('div'));
    root.innerHTML = '<nav><button aria-current="true">Fight</button><button>Party</button></nav><button>Tackle</button>';
    const [fight, party, tackle] = [...root.querySelectorAll('button')] as [HTMLElement, HTMLElement, HTMLElement];
    const at = (el: HTMLElement, b: ReturnType<typeof box>): void => void (el.getBoundingClientRect = () => b as DOMRect);
    at(fight, box(0, 0));
    at(party, box(0, 50));
    at(tackle, box(120, 50));
    tackle.focus();
    expect(moveFocus(root, 'ArrowLeft')).toBe(true);
    expect(document.activeElement).toBe(fight);
    root.remove();
  });

  it('the first arrow starts on the first move', () => {
    battle({});
    press('ArrowRight');
    expect(focused()).not.toBe('');
    expect(document.activeElement?.closest('[data-key]')?.getAttribute('data-key')).toBe('1');
  });
});
