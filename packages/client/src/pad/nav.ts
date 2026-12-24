/**
 * The focus, moved by a controller. It is the keyboard's focus: an arrow goes to whatever handles arrows there (a roving
 * grid, tabs, an option row, the battle menu), and only where nothing does, to the nearest control that way
 * (`battle/menuFocus.ts` `nearest`), the job Tab has on a keyboard.
 */
import { firstOption, nearest } from '../battle/menuFocus';
import type { Box } from '../battle/menuFocus';
import { focusablesIn } from '../ui/useFocusTrap';
import { tapKey } from './keys';
import type { Arrow } from './sticks';

export type ScopeKind = 'modal' | 'talk' | 'battle' | 'topbar' | 'panel' | 'photo' | 'cards' | 'page';
export interface Scope { readonly kind: ScopeKind; readonly el: HTMLElement }

const NAV_LINKS = '[data-testid="topbar"] nav[aria-label="Menus"] a';
/** Chrome that is always there: no card asks anything in it. */
const NOT_A_CARD = '[data-testid="topbar"], [data-panel-slot], [data-testid="minimap"], [data-testid="field-power-chip"], [data-testid="emote-button"], [data-testid="emote-wheel"], [data-testid="battleoverlay"], [data-testid="dialoguebox"], [data-testid="buddy-talk"], [data-testid="chatinput"], [data-testid="notificationhost"], [data-cutscene-overlay]';
/** A question over the world that is no modal: it takes the pad by itself. */
const QUESTION = '[role="dialog"], [data-testid="arenaresult"], [data-testid="arenawaiting"]';

const alive = (el: Element): boolean => el.closest('[data-ghost], [inert]') === null;
const find = (selector: string): HTMLElement | null => [...document.querySelectorAll<HTMLElement>(selector)].filter(alive).at(-1) ?? null;

export const topModal = (): HTMLElement | null => find('[aria-modal="true"]');

/** What the pad works in while the world is not listening: the topmost of what is open. */
export function menuScope(): Scope {
  const modal = topModal();
  if (modal !== null) return { kind: 'modal', el: modal };
  const talk = find('[data-testid="dialoguebox"], [data-testid="buddy-talk"]');
  if (talk !== null) return { kind: 'talk', el: talk };
  const battle = find('[data-testid="battleoverlay"]');
  if (battle !== null) return { kind: 'battle', el: battle };
  const bar = find('[data-testid="topbar"]');
  if (bar !== null && bar.contains(document.activeElement)) return { kind: 'topbar', el: bar };
  const panel = find('[data-panel-slot] [data-testid="panel"]');
  if (panel !== null) return { kind: 'panel', el: panel };
  return { kind: 'page', el: document.body };
}

const shell = (): HTMLElement | null => find('[data-testid="playshell"]');

/** The cards over the live world with something to answer, as one place to walk; null when there are none. */
export function cardsScope(): Scope | null {
  const el = shell();
  if (el === null) return null;
  const scope: Scope = { kind: 'cards', el };
  return controlsOf(scope).length > 0 ? scope : null;
}

export function openQuestion(): HTMLElement | null {
  const el = shell();
  if (el === null) return null;
  return [...el.querySelectorAll<HTMLElement>(QUESTION)].find((q) => alive(q) && q.closest(NOT_A_CARD) === null && q.getAttribute('aria-modal') !== 'true') ?? null;
}

/** A field that takes letters (a slider, a tick box and a list are INPUT-like too, and take none). */
export function isTextField(el: Element | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  if (el.isContentEditable || el instanceof HTMLTextAreaElement) return true;
  return el instanceof HTMLInputElement && !['range', 'checkbox', 'radio', 'button', 'submit', 'reset', 'color', 'file', 'image'].includes(el.type);
}

const noLayout = (r: Box): boolean => r.width === 0 && r.height === 0 && r.left === 0 && r.top === 0;
/** Shown: has a box and is not hidden. Without a layout at all (tests) everything counts. */
function visible(el: HTMLElement): boolean {
  const r = el.getBoundingClientRect();
  if (noLayout(r)) return noLayout(document.body.getBoundingClientRect());
  return r.width > 1 && r.height > 1 && getComputedStyle(el).visibility !== 'hidden';
}

/** The controls of a place; of a roving group only its one stop. */
export function controlsOf(scope: Scope): HTMLElement[] {
  return focusablesIn(scope.el).filter((el) => el.getAttribute('tabindex') !== '-1' && !el.hasAttribute('disabled') && (scope.kind !== 'cards' || el.closest(NOT_A_CARD) === null) && visible(el));
}

/** Whether `el` is something to choose, not a container that only holds the focus. */
export function isControl(el: Element | null): el is HTMLElement {
  return el instanceof HTMLElement && el.matches('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [contenteditable="true"], [role="button"], [tabindex="0"]');
}
const inScope = (scope: Scope, el: Element | null): el is HTMLElement => isControl(el) && scope.el.contains(el) && (scope.kind !== 'cards' || el.closest(NOT_A_CARD) === null);

export function setFocus(el: HTMLElement, scroll = true): void {
  el.focus({ preventScroll: true, focusVisible: true } as FocusOptions);
  if (scroll) el.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
}

/**
 * The box as `nearest` should weigh it: what lies straight that way (their sides overlap) is not off to the side, however
 * wide either of the two is; of several such in one row the one nearest the middle wins.
 */
function facing(from: Box, b: Box, key: Arrow): Box {
  const off = (fromLo: number, fromSize: number, lo: number, size: number): number => {
    const mid = fromLo + fromSize / 2;
    const gap = Math.max(0, lo - (fromLo + fromSize), fromLo - (lo + size));
    const away = lo + size / 2 - mid;
    return mid + Math.sign(away) * (gap + Math.abs(away) * 0.01);
  };
  return key === 'ArrowUp' || key === 'ArrowDown'
    ? { left: off(from.left, from.width, b.left, b.width), width: 0, top: b.top, height: b.height }
    : { left: b.left, width: b.width, top: off(from.top, from.height, b.top, b.height), height: 0 };
}

/** The nearest control of the scope that way; false when there is none. */
function moveNear(scope: Scope, key: Arrow, from: HTMLElement, not: Element | null = null): boolean {
  const others = controlsOf(scope).filter((el) => el !== from && not?.contains(el) !== true);
  const at = from.getBoundingClientRect();
  let to: HTMLElement | undefined;
  if (noLayout(at)) {
    const all = controlsOf(scope);
    to = all[all.indexOf(from) + (key === 'ArrowDown' || key === 'ArrowRight' ? 1 : -1)];
    if (to !== undefined && not?.contains(to) === true) to = undefined;
  } else to = others[nearest(at, others.map((el) => facing(at, el.getBoundingClientRect(), key)), key)];
  if (to === undefined) return false;
  setFocus(to);
  return true;
}

/** Where a place starts: a battle's first option, a panel's content before its header, what is in view before what is not. Never a text field. */
export function focusFirst(scope: Scope, near: Box | null = null): boolean {
  if (scope.kind === 'battle') {
    const menu = scope.el.querySelector<HTMLElement>('[data-testid="battlemenu"]');
    const option = menu === null ? null : firstOption(menu);
    if (option !== null) {
      setFocus(option);
      return true;
    }
  }
  const all = controlsOf(scope).filter((el) => !isTextField(el));
  if (all.length === 0) return false;
  let to: HTMLElement | undefined;
  if (near !== null) {
    // what had the focus is gone (sold, moved, folded away): its neighbour, not the top of the page
    const x = near.left + near.width / 2;
    const y = near.top + near.height / 2;
    const away = (el: HTMLElement): number => {
      const r = el.getBoundingClientRect();
      return Math.hypot(r.left + r.width / 2 - x, r.top + r.height / 2 - y);
    };
    to = all.reduce((a, b) => (away(b) < away(a) ? b : a));
  } else {
    const body = all.filter((el) => el.closest('header') === null && el.closest('[role="tablist"]') === null);
    to = body.find((el) => {
      const r = el.getBoundingClientRect();
      return r.top >= 0 && r.bottom <= window.innerHeight;
    }) ?? body[0] ?? all[0];
  }
  setFocus(to!, near !== null);
  return true;
}

/** Whether the focus is on something of this place. */
export const focusHeld = (scope: Scope): boolean => inScope(scope, document.activeElement);

/** A native control's value, set as a person would: React hears it. */
function setValue(el: HTMLInputElement | HTMLSelectElement, value: string): void {
  const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}
function stepRange(el: HTMLInputElement, dir: 1 | -1): void {
  const num = (v: string, or: number): number => (v === '' || Number.isNaN(Number(v)) ? or : Number(v));
  const min = num(el.min, 0);
  const max = num(el.max, 100);
  const step = num(el.step, 1) || 1;
  const next = Math.min(max, Math.max(min, Number(el.value) + dir * step));
  if (next !== Number(el.value)) setValue(el, String(Number(next.toFixed(6))));
}
function stepSelect(el: HTMLSelectElement, dir: 1 | -1): void {
  const live = [...el.options].filter((o) => !o.disabled);
  const to = live[(live.findIndex((o) => o.value === el.value) + dir + live.length) % live.length];
  if (to !== undefined) setValue(el, to.value);
}

/** The element with the focus changes its own value with left and right. */
export const isAdjustable = (el: Element | null): boolean => el instanceof HTMLSelectElement || (el instanceof HTMLInputElement && el.type === 'range');

const GROUP = 'ol, ul, [role="tablist"], [role="radiogroup"], [role="menu"]';

/** An arrow of the pad. `alt`: the reorder key of a row that has one (the party). */
export function arrow(scope: Scope, key: Arrow, alt = false): void {
  const at = document.activeElement;
  if (!inScope(scope, at)) {
    // nothing chosen yet: a battle has its own answer to the arrows; a conversation starts at its last button, the one that goes on
    if (scope.kind === 'talk') {
      const last = controlsOf(scope).at(-1);
      if (last !== undefined) setFocus(last);
    } else if (scope.kind === 'cards' || scope.kind === 'photo' || !tapKey(key)) focusFirst(scope);
    return;
  }
  const side = key === 'ArrowLeft' || key === 'ArrowRight';
  const dir = key === 'ArrowRight' ? 1 : -1;
  if (side && at instanceof HTMLInputElement && at.type === 'range') return stepRange(at, dir);
  if (side && at instanceof HTMLSelectElement) return stepSelect(at, dir);
  // a text field keeps its arrows for the keyboard, an option row its up and down (there Tab leaves it, here nothing would);
  // over the live world an arrow key would walk the trainer
  const own = isTextField(at) || (!side && (at.getAttribute('role') === 'radio' || isAdjustable(at))) || scope.kind === 'cards' || (scope.kind === 'photo' && !(side && at.matches('[role="radio"], [role="tab"]')));
  if (!own) {
    const taken = tapKey(key, { alt });
    if (alt || document.activeElement !== at) return;
    // taken but not moved: the edge of its group, so on to what lies beyond
    if (taken) {
      if (scope.kind !== 'battle') moveNear(scope, key, at, at.closest(GROUP));
      return;
    }
  }
  if (moveNear(scope, key, at)) return;
  if (scope.kind === 'panel' && key === 'ArrowUp') {
    const link = document.querySelector<HTMLElement>(`${NAV_LINKS}[aria-current="page"]`) ?? document.querySelector<HTMLElement>(NAV_LINKS);
    if (link !== null) setFocus(link);
  } else if (scope.kind === 'topbar' && key === 'ArrowDown') leaveTopBar();
  else if (!side) scroller(scope)?.scrollBy?.({ top: key === 'ArrowDown' ? 80 : -80 });
}

function leaveTopBar(): boolean {
  const panel = find('[data-panel-slot] [data-testid="panel"]');
  return panel !== null && focusFirst({ kind: 'panel', el: panel });
}

/** Where a key for this place goes: a dialog that listens on itself hears it even when nothing in it has the focus. */
const inside = (scope: Scope): Element | null => (scope.kind === 'modal' && !scope.el.contains(document.activeElement) ? scope.el : document.activeElement);

/** A: chooses what has the focus. `down` keys that something may want held (a cutscene's skip) are sent by the driver. */
export function choose(scope: Scope): void {
  const at = document.activeElement;
  if (at !== null && isTextField(at) && scope.el.contains(at)) {
    const text = at instanceof HTMLInputElement || at instanceof HTMLTextAreaElement ? at.value : (at.textContent ?? '');
    // an empty field waits for the keyboard (the legend says so)
    if (text.trim() !== '' && !tapKey('Enter')) at.closest('form')?.requestSubmit?.();
    return;
  }
  if (inScope(scope, at)) {
    if (at instanceof HTMLSelectElement) stepSelect(at, 1);
    else at.click();
    return;
  }
  if (scope.kind === 'talk' || controlsOf(scope).length === 0) {
    if (scope.kind !== 'cards') tapKey('Enter', { at: inside(scope) });
  } else focusFirst(scope);
}

/** B: one step back, the way Escape goes. */
export function goBack(scope: Scope): void {
  const at = document.activeElement;
  const field = isTextField(at);
  // Escape from a slider or a tick box is meant for the panel, which leaves the keys of a filled INPUT alone
  const taken = tapKey('Escape', { at: !field && (at instanceof HTMLInputElement || at instanceof HTMLSelectElement) ? at.parentElement : inside(scope) });
  if (field && document.activeElement === at) (at as HTMLElement).blur();
  else if (!taken && scope.kind === 'topbar') leaveTopBar();
}

const tabLists = (scope: Scope): HTMLElement[] => [...scope.el.querySelectorAll<HTMLElement>('[role="tablist"]')].filter((el) => alive(el) && visible(el));
export const hasTabs = (scope: Scope): boolean => tabLists(scope).length > 0;

/** LB / RB: the next tab; where there are none, the next part (past the rest of the group the focus is in). */
export function nextTab(scope: Scope, dir: 1 | -1): void {
  const at = document.activeElement;
  const lists = tabLists(scope);
  const list = lists.find((l) => l.contains(at)) ?? lists[0];
  if (list !== undefined) {
    const tabs = [...list.querySelectorAll<HTMLElement>('[role="tab"]:not([disabled])')];
    const to = tabs[(tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true') + dir + tabs.length) % tabs.length];
    if (to === undefined) return;
    const inside = list.contains(at);
    to.click();
    if (inside) setFocus(to);
    return;
  }
  if (scope.kind === 'battle') return;
  const all = controlsOf(scope);
  if (!inScope(scope, at)) {
    focusFirst(scope);
    return;
  }
  const group = at.closest(GROUP);
  const from = all.findIndex((el) => el === at || group?.contains(el) === true);
  if (all.length < 2) return;
  for (let k = 1; k < all.length; k++) {
    const el = all[(from + dir * k + all.length * 2) % all.length]!;
    if (el !== at && group?.contains(el) !== true) {
      setFocus(el);
      return;
    }
  }
}

/** LT / RT in a panel: the entry before or after (the Dex reads them so), else the next panel of the top bar. */
export function nextPanel(dir: 1 | -1): void {
  if (tapKey(dir > 0 ? 'BracketRight' : 'BracketLeft')) return;
  const links = [...document.querySelectorAll<HTMLElement>(NAV_LINKS)];
  if (links.length === 0) return;
  const at = links.findIndex((l) => l.getAttribute('aria-current') === 'page');
  (at < 0 ? links.at(-1) : links[(at + dir + links.length) % links.length])!.click();
}

/** Menu (Start) over a panel: the main menu, and from there back to the world. */
export function pressMenu(): void {
  [...document.querySelectorAll<HTMLElement>(NAV_LINKS)].at(-1)?.click();
}

const scrolls = (el: HTMLElement): boolean => el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY);

/** What the right stick scrolls: around the focus, else the largest list of the place. */
export function scroller(scope: Scope): HTMLElement | null {
  for (let el: HTMLElement | null = document.activeElement instanceof HTMLElement ? document.activeElement : null; el !== null && scope.el.contains(el); el = el.parentElement) if (scrolls(el)) return el;
  let best: HTMLElement | null = null;
  for (const el of [scope.el, ...scope.el.querySelectorAll<HTMLElement>('*')]) if (scrolls(el) && el.clientHeight > (best?.clientHeight ?? 0)) best = el;
  return best;
}

/** A press on a toggle of the battle menu, when it is there. */
export function pressIn(scope: Scope, testId: string): boolean {
  const el = scope.el.querySelector<HTMLElement>(`[data-testid="${testId}"]:not([disabled])`);
  el?.click();
  return el !== null;
}
