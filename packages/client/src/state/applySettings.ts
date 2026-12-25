/**
 * Mirrors SettingsState onto the document and the renderer (SPEC §20.8.2–§20.8.4):
 *   :root[data-reduced="1"]   every --motion-* token is 0ms (tokens.css)
 *   :root[data-flashes="off"]  whatever is marked `data-flash` is not drawn (global.css)
 *   :root[data-cb="<mode>"]   the colourblind type palette (tokens.css)
 *   --ui-scale                the text size alone (§20.8.4)
 *   --interface-scale         the root's font size, so everything: the stylesheets' lengths are in rem (vite/interfaceScale.ts).
 *                             It grows with the window (interfaceSize.ts). These two are the only programmatic style writes.
 * and notifies subscribers (part 2: renderer.setEffects, renderer.hud.setScale, TimelineCtx.reduced) through
 * `onEffectiveSettings`. `prefers-reduced-motion` changes re-apply immediately.
 */
import { useSyncExternalStore } from 'react';
import type { EffectsFlags } from '@ewa/render';
import { effectiveReduced, effectsFlags } from './effective';
import { interfaceScale } from './interfaceSize';
import { touchView } from '../touch/device';
import { useSettingsStore } from './settings';
import type { Colorblind } from './settings';

export interface EffectiveSettings {
  readonly reduced: boolean;
  readonly systemPrefersReduced: boolean;
  readonly effects: EffectsFlags;
  /** the text size alone */
  readonly uiScale: number;
  /** the whole interface: the window's share and the player's choice */
  readonly interfaceScale: number;
  readonly colorblind: Colorblind;
  /** bright flashes may be shown (battle/flashGuard.ts counts them) */
  readonly flashes: boolean;
  /** how fast a battle plays */
  readonly battleRate: number;
}

type Listener = (e: EffectiveSettings) => void;

const listeners = new Set<Listener>();
let systemPrefersReduced = false;
let current: EffectiveSettings = compute();
let started = false;

function compute(): EffectiveSettings {
  const s = useSettingsStore.getState();
  const reduced = effectiveReduced(s, systemPrefersReduced);
  return {
    reduced,
    systemPrefersReduced,
    effects: effectsFlags(s, reduced),
    uiScale: s.accessibility.uiScale,
    interfaceScale: typeof window === 'undefined' ? 1 : interfaceScale(s.accessibility.interfaceSize, window.innerWidth, window.innerHeight, touchView().phone),
    colorblind: s.accessibility.colorblind,
    flashes: s.accessibility.screenFlash && !reduced,
    battleRate: Number(s.accessibility.battleSpeed),
  };
}

function writeDocument(e: EffectiveSettings): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset['reduced'] = e.reduced ? '1' : '0';
  root.dataset['flashes'] = e.flashes ? 'on' : 'off';
  if (e.colorblind === 'none') delete root.dataset['cb'];
  else root.dataset['cb'] = e.colorblind;
  root.style.setProperty('--ui-scale', String(e.uiScale));
  root.style.setProperty('--interface-scale', String(e.interfaceScale));
}

function apply(): void {
  current = compute();
  writeDocument(current);
  for (const l of listeners) l(current);
}

/** Idempotent; main.tsx calls it once before the first render. Returns a stop function (tests). */
export function startApplySettings(): () => void {
  if (started) return () => undefined;
  started = true;
  let mq: MediaQueryList | null = null;
  const onMq = (ev: MediaQueryListEvent): void => {
    systemPrefersReduced = ev.matches;
    apply();
  };
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    systemPrefersReduced = mq.matches;
    mq.addEventListener('change', onMq);
  }
  // a resized window: once per frame at most, and only when it changes the size
  let asked = 0;
  const onResize = (): void => {
    if (asked !== 0) return;
    asked = requestAnimationFrame(() => {
      asked = 0;
      if (compute().interfaceScale !== current.interfaceScale) apply();
    });
  };
  if (typeof window !== 'undefined') window.addEventListener('resize', onResize);
  const unsub = useSettingsStore.subscribe(apply);
  apply();
  return () => {
    started = false;
    unsub();
    if (typeof window !== 'undefined') window.removeEventListener('resize', onResize);
    mq?.removeEventListener('change', onMq);
  };
}

export function getEffectiveSettings(): EffectiveSettings {
  return current;
}

/** Part 2 seam: renderer.setEffects / hud.setScale / timeline reduced flag. Fires once immediately. */
export function onEffectiveSettings(l: Listener): () => void {
  listeners.add(l);
  l(current);
  return () => listeners.delete(l);
}

function subscribe(cb: () => void): () => void {
  const l: Listener = () => cb();
  listeners.add(l);
  return () => listeners.delete(l);
}

/** React read of the effective settings (Settings screen captions, reduced-motion caption). */
export function useEffectiveSettings(): EffectiveSettings {
  return useSyncExternalStore(subscribe, getEffectiveSettings, getEffectiveSettings);
}
