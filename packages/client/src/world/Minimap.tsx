/**
 * Phase C3 — the HUD minimap: a small DOM `<canvas>` (2D, no WebGL) in the bottom-right corner of the world. It is
 * imperative on purpose: React renders the frame once; a 4 Hz interval reads the room state directly (the player's
 * authoritative pose and the AOI's other players) and redraws the dots over a base that is rasterised once per view
 * (the zone, or the hall the player stands in — `minimapDraw.ts`). Nothing here goes through React state per tick, and
 * the canvas HUD's HudWriter is untouched (this is not one of its fields).
 *
 * Hidden while a panel is open, in battle, and with the rest of the chrome under F1 (`PlayShell` renders it as an
 * `<aside>` of the shell). In environments without a 2D context (jsdom) it renders the frame and draws nothing.
 *
 * Under the map one quiet strip: "Map" and the camera view, each with its key; while the top bar is away, "Menu" with its
 * key and what waits there under it. The zone's name stands in the top bar; a
 * hall's name, which stands nowhere else, takes the place of "Map".
 *
 * First-person view (2026-10-22): a toggle under the strip (and F) switches the world camera between the diorama and
 * the player's eyes (`state/view.ts`); in first person, WASD walks where you look and a left-button drag looks around.
 */
import { useEffect, useRef, useState } from 'react';
import { interiorAt, zone as zoneDef } from '@ewa/content';
import type { PlacedInterior, ZoneId } from '@ewa/content';
import type { PlayerState } from '@ewa/protocol';
import { zoneName } from '../data/content';
import { getWorldSession } from '../net/WorldSession';
import { isTypingTarget } from '../scene/input';
import { useDreamStore } from '../state/dreamrift';
import { useEffectiveSettings } from '../state/applySettings';
import { useSessionStore } from '../state/session';
import { useSettingsStore } from '../state/settings';
import { useUiStore } from '../state/ui';
import { VIEW_LABEL, useViewStore } from '../state/view';
import { menuOpen } from '../ui/overlays';
import { MINIMAP_CSS_PX, MINIMAP_TICK_MS, drawBase, drawFrame, hallView, zoneView } from './minimapDraw';
import { guideLive, useGuideStore } from '../guide/state';
import type { Side } from '../guide/sides';
import type { Ctx2D, MinimapDot, MinimapMark, MinimapView } from './minimapDraw';
import type { DreamStateView } from '@ewa/protocol';
import { isDreamZone } from '../data/dreamrift';
import { navigateTo } from '../app/navigation';
import { useLockedPanels, useNavCounts } from '../app/TopBar';
import { KeyCap } from '../pad/KeyCap';
import { useQuietHud } from '../state/quietHud';
import { useTouchView } from '../touch/device';
import { cx } from '../ui/cx';
import s from './Minimap.module.css';

const MAX_OTHERS = 32;

function context2d(canvas: HTMLCanvasElement | null): CanvasRenderingContext2D | null {
  if (canvas === null || typeof canvas.getContext !== 'function') return null;
  // jsdom has the method but only logs "not implemented" (tests mount the shell everywhere)
  if (typeof navigator !== 'undefined' && navigator.userAgent.includes('jsdom')) return null;
  try {
    return canvas.getContext('2d');
  } catch (_e) {
    return null; // jsdom: "not implemented"
  }
}

/** Not during a talk, as their keys: its box would lie over the panel. */
function open(to: string): void {
  if (useUiStore.getState().dialogue === null) navigateTo(to);
}

export function Minimap() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [label, setLabel] = useState<string | null>(null);
  const zone = useSessionStore((st) => st.zoneId);
  const { interfaceScale } = useEffectiveSettings();
  // the Dreamrift: the floor's map is here, the world map is not
  const inDream = useDreamStore((st) => st.inDream);
  // a finger opens the map by pressing it
  const touch = useTouchView().touch && !inDream;

  useEffect(() => {
    const canvas = ref.current;
    const ctx = context2d(canvas);
    if (canvas === null || ctx === null) return;
    const dpr = Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
    const px = Math.round(MINIMAP_CSS_PX * dpr * interfaceScale);
    canvas.width = px;
    canvas.height = px;

    // per-view bases, rebuilt when the zone changes (one zone + its halls at a time)
    const bases = new Map<string, HTMLCanvasElement | null>();
    let baseZone: ZoneId | null = null;
    let view: MinimapView | null = null;
    let viewHall: PlacedInterior | null = null;
    let shownLabel: string | null = null;
    // preallocated dots (no allocation per tick)
    const self: MinimapDot = { x: 0, z: 0, angle: 0 };
    const others: MinimapDot[] = Array.from({ length: MAX_OTHERS }, () => ({ x: 0, z: 0, angle: 0 }));
    let count = 0;
    let selfId = '';
    // the Dreamrift: the floor's marks, rebuilt only when the run's snapshot or the floor changes
    let marks: readonly MinimapMark[] = [];
    let marksFor: DreamStateView | null = null;
    let marksRaid = '';
    // what the guide names near here: a gold ring, a raid's red dot
    let near: readonly MinimapMark[] = [];
    let nearFor: Side | null = null;
    const dreamMarks = (zoneId: ZoneId, raid: { readonly id: string; readonly x: number; readonly z: number } | null): readonly MinimapMark[] => {
      const v = useDreamStore.getState().view;
      const raidKey = raid === null ? '' : `${raid.id}:${raid.x}:${raid.z}`;
      if (v === marksFor && raidKey === marksRaid) return marks;
      marksFor = v;
      marksRaid = raidKey;
      if (v === null || v.zoneId !== zoneId || !isDreamZone(zoneId)) return (marks = []);
      const z = zoneDef(zoneId);
      const out: MinimapMark[] = [];
      for (const e of v.echoes) {
        const t = z.trainers.find((x) => x.id === e.id);
        if (t !== undefined && e.state !== 'beaten') out.push({ kind: e.state === 'fighting' ? 'echoBusy' : 'echo', x: t.x, z: t.z });
      }
      for (const c of v.caches) {
        const i = z.items.find((x) => x.id === c.id);
        if (i !== undefined && c.takenBy === null) out.push({ kind: 'cache', x: i.x, z: i.z });
      }
      for (const w of z.warps) if (w.id.endsWith('.stair')) out.push({ kind: v.stairOpen ? 'stairOpen' : 'stair', x: w.x, z: w.z });
      if (raid !== null && raid.id !== '') out.push({ kind: 'boss', x: raid.x, z: raid.z });
      return (marks = out);
    };
    const collect = (p: PlayerState, id: string): void => {
      if (id === selfId || count >= MAX_OTHERS) return;
      const d = others[count++]!;
      d.x = p.x;
      d.z = p.z;
    };

    const baseFor = (v: MinimapView): HTMLCanvasElement | null => {
      if (bases.has(v.key)) return bases.get(v.key)!;
      let off: HTMLCanvasElement | null = document.createElement('canvas');
      off.width = px;
      off.height = px;
      const octx = context2d(off);
      if (octx === null) off = null;
      else drawBase(octx as unknown as Ctx2D, v, px);
      bases.set(v.key, off);
      return off;
    };

    const tick = (): void => {
      const ws = getWorldSession();
      const room = ws.room;
      const zoneId = ws.zoneId;
      const state = room?.state;
      if (zoneId === null || state === undefined || state.players === undefined) {
        if (view !== null) ctx.clearRect(0, 0, px, px);
        view = null;
        return;
      }
      if (zoneId !== baseZone) {
        bases.clear();
        baseZone = zoneId;
        view = null;
      }
      selfId = ws.selfId;
      const me = state.players.get(selfId);
      if (me === undefined) return;
      self.x = me.x;
      self.z = me.z;
      self.angle = me.angle;
      // the view only changes when the player steps onto / off a hall's floor
      const hall = interiorAt(zoneId, self.x, self.z);
      if (view === null || hall !== viewHall) {
        viewHall = hall;
        view = hall === null ? zoneView(zoneId) : hallView(zoneId, hall);
      }
      const next = view.hall ?? zoneName(zoneId);
      if (next !== shownLabel) {
        shownLabel = next;
        setLabel(next);
      }
      count = 0;
      state.players.forEach(collect);
      const side = useGuideStore.getState().side?.at ?? null;
      if (side !== nearFor) {
        nearFor = side;
        near = side === null ? [] : [{ kind: side.rank === 0 ? 'boss' : 'cache', x: side.x, z: side.z }];
      }
      const dream = isDreamZone(zoneId) ? dreamMarks(zoneId, state.raid ?? null) : hall === null ? near : [];
      drawFrame(ctx as unknown as Ctx2D, baseFor(view), view, px, self, others, count, dream, { way: guideLive.way, goal: useGuideStore.getState().leg });
    };

    tick();
    const timer = setInterval(tick, MINIMAP_TICK_MS);
    return () => clearInterval(timer);
  }, [interfaceScale, touch]);

  const picture = <canvas ref={ref} className={s.canvas} width={MINIMAP_CSS_PX} height={MINIMAP_CSS_PX} aria-hidden />;
  const hall = label !== null && zone !== null && label !== zoneName(zone) ? label : null;
  return (
    <aside className={s.minimap} aria-label={label === null ? 'Minimap' : `Minimap: ${label}`} data-testid="minimap">
      {touch ? (
        <button type="button" className={s.tap} aria-label="Open the map" onClick={() => open('/play/map')}>
          {picture}
        </button>
      ) : (
        picture
      )}
      <div className={s.strip}>
        <span className={s.hint} aria-hidden>
          <span className={s.label}>{hall ?? (inDream ? '' : 'Map')}</span>
          {!inDream && <kbd className={s.key}><KeyCap action="map" /></kbd>}
        </span>
        <ViewToggle />
      </div>
      <MenuRow />
    </aside>
  );
}

/** The way in while the top bar is away: the menu's key, and how much waits there. */
function MenuRow() {
  const bar = useQuietHud((st) => st.bar);
  const counts = useNavCounts();
  const locked = useLockedPanels();
  if (bar) return null;
  const waiting = Object.entries(counts).reduce((sum, [to, n]) => sum + (locked.has(to) ? 0 : n), 0);
  return (
    <button type="button" className={cx(s.view, s.menu)} onClick={() => open('/play/menu')} data-testid="minimap-menu">
      <span className={s.label}>Menu</span>
      {waiting > 0 && (
        <span className={s.waiting} aria-label={`${waiting} waiting`}>
          {waiting > 99 ? '99+' : waiting}
        </span>
      )}
      <kbd className={s.key}><KeyCap action="pause" /></kbd>
    </button>
  );
}

/** The camera toggle under the map: behind the trainer, from above, first person; its key (H) does the same, not while typing or in a talk. */
function ViewToggle() {
  const view = useViewStore((st) => st.view);
  const key = useSettingsStore((st) => st.keybinds.viewMode[0]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (!useSettingsStore.getState().keybinds.viewMode.includes(e.code) || useUiStore.getState().dialogue !== null || menuOpen() || e.repeat || e.ctrlKey || e.metaKey || e.altKey || isTypingTarget(document.activeElement)) return;
      e.preventDefault();
      useViewStore.getState().toggle();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <button type="button" className={s.view} aria-label={`Camera: ${VIEW_LABEL[view]}`} title={`Camera: ${VIEW_LABEL[view]}`} onClick={() => useViewStore.getState().toggle()} data-testid="view-toggle">
      <span>View</span>
      {key !== undefined && <kbd className={s.key}><KeyCap action="viewMode" /></kbd>}
    </button>
  );
}
