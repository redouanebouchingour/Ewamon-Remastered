/** Decides what of the interface is on the screen in the world (state/quietHud.ts). Renders nothing. */
import { useEffect } from 'react';
import { cardOnTurn, useCardTurns } from '../state/cards';
import { useCutsceneStore } from '../cutscene/state';
import { HUD_ARRIVE_MS, HUD_STAY_MS, setQuietHud, useQuietHud } from '../state/quietHud';
import { useSessionStore } from '../state/session';
import { useSettingsStore } from '../state/settings';
import { useUiStore } from '../state/ui';
import { useWinLine } from '../state/winLine';
import { forgetSeen, useFresh } from '../ui/useFresh';
import { useTouchView } from '../touch/device';
import { useWorldBoot } from './bootProgress';
import { useNavCounts } from './TopBar';

/** The pointer this near the top edge brings the bar; this far under the bar lets it go. */
const REACH_PX = 20;

/** The pointer at the top edge, or the keyboard's focus in the bar (put there with Tab, not left behind by a click). */
function useHeld(on: boolean): void {
  useEffect(() => {
    if (!on) {
      setQuietHud({ held: false });
      return;
    }
    let pointer = false;
    let focus = false;
    let tabbed = false;
    const bar = (): HTMLElement | null => document.querySelector<HTMLElement>('[data-testid="topbar"]');
    const write = (): void => setQuietHud({ held: pointer || focus });
    const onMove = (e: PointerEvent): void => {
      const inBar = e.target instanceof Node && bar()?.contains(e.target) === true;
      const next = inBar || e.clientY < (pointer ? (bar()?.offsetHeight ?? 48) + REACH_PX : REACH_PX);
      if (next === pointer) return;
      pointer = next;
      write();
    };
    const onLeave = (): void => {
      pointer = false;
      write();
    };
    const onKey = (e: KeyboardEvent): void => {
      tabbed = e.key === 'Tab' || (tabbed && e.key.startsWith('Arrow'));
    };
    const onFocus = (): void => {
      focus = bar()?.contains(document.activeElement) === true && (tabbed || focus);
      write();
    };
    const onBlur = (e: FocusEvent): void => {
      if (e.relatedTarget !== null) return;
      focus = false;
      write();
    };
    window.addEventListener('pointermove', onMove);
    document.documentElement.addEventListener('pointerleave', onLeave);
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('focusin', onFocus);
    window.addEventListener('focusout', onBlur);
    return () => {
      window.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('focusin', onFocus);
      window.removeEventListener('focusout', onBlur);
    };
  }, [on]);
}

export function HudKeeper({ hasPanel }: { readonly hasPanel: boolean }) {
  const always = useSettingsStore((st) => st.accessibility.hud === 'all');
  const asked = useUiStore((st) => st.hudAll);
  const inBattle = useUiStore((st) => st.battle !== null);
  const connected = useUiStore((st) => st.connection === 'connected');
  const filming = useCutsceneStore((st) => st.scene !== null || st.recap !== null);
  const held = useQuietHud((st) => st.held);
  const { phone } = useTouchView();
  const up = useWorldBoot().ready;
  const counts = useNavCounts();
  const waiting = Object.values(counts).reduce((a, b) => a + b, 0);
  const facts = useSessionStore((st) => (st.inventory === null || st.progression === null ? null : `${st.inventory.money}:${st.progression.trainerLevel}:${st.progression.badges.length}`));
  const party = useSessionStore((st) => (st.inventory === null ? null : st.inventory.party.map((c) => `${c.id}:${c.speciesId}:${c.level}:${c.hp}:${c.status.join('+')}`).join('|')));
  // at a large size a card in the middle reaches the strip: the strip waits its turn too
  const middle = useCardTurns((st) => {
    const id = cardOnTurn(st);
    return id === 'moment' || id === 'catch';
  });
  // on a phone the line after a fight has the top edge
  const line = useWinLine((st) => st.line !== null) && phone;
  const inWorld = up && !inBattle && !hasPanel && !filming;
  const all = always || asked;
  useHeld(inWorld);
  const arriving = useFresh('arriving', 'here', HUD_ARRIVE_MS, inWorld);
  const barNews = useFresh('bar', facts === null ? null : `${facts}:${waiting}`, HUD_STAY_MS, inWorld);
  const partyNews = useFresh('party', party, HUD_STAY_MS, inWorld && !middle && !line);
  // a phone has no height to spare for it: the menu is the glass's own button, and a panel fills the screen
  const bar = !inBattle && !phone && (all || !up || hasPanel || !connected || held || arriving || barNews);
  const strip = !inBattle && !hasPanel && (all || ((arriving || partyNews) && !middle && !line));
  useEffect(() => setQuietHud({ all, bar, party: strip }), [all, bar, strip]);
  useEffect(
    () => () => {
      setQuietHud({ all: false, bar: true, party: true, held: false });
      forgetSeen();
    },
    [],
  );
  return null;
}
