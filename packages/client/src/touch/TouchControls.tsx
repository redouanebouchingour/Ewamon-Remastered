/**
 * The buttons on the glass (SPEC §20.2.3a), while a finger holds the game and the live world listens: what E would do now, by its
 * name, under the right thumb; Jump beside it; and Actions, which opens a small block of the rest. The stick has no place of its own: it comes
 * up where the left thumb lands (touch/world.ts). Every button does what the controller's does (`worldAction`), and what makes no sense
 * here (no bicycle, no roamer to throw at) is not in it.
 */
import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { BIKE_ITEM, zone as zoneDef } from '@ewa/content';
import { cutsceneOpen, useCutsceneStore } from '../cutscene/state';
import { needsOpening } from '../cutscene/opening';
import { pressAction, worldAction } from '../pad/driver';
import type { PadAction } from '../pad/layout';
import { padMove } from '../pad/sticks';
import { useTouchInHand } from '../pad/store';
import { openPhotoMode, usePhotoStore } from '../photo/state';
import { useBuddyTalkStore } from '../state/buddy';
import { useEmoteWheelStore } from '../state/emotes';
import { useFieldPowerStore } from '../state/fieldPowers';
import { useFishingStore } from '../state/fishing';
import { usePromptStore } from '../state/prompt';
import { useRingForgeStore } from '../state/ringForge';
import { useSessionStore } from '../state/session';
import { useThrowUiStore } from '../state/throwUi';
import { useUiStore } from '../state/ui';
import { useViewStore } from '../state/view';
import { cx } from '../ui/cx';
import { startTaps } from './tap';
import { startTouchWorld, watchStick } from './world';
import s from './TouchControls.module.css';

/**
 * A press counts when the finger leaves, as everywhere on a phone: what comes up under it is not pressed by the same finger. `hold`: from
 * when it lands to when it leaves (a jump is held to climb). While the other thumb walks the click is `startTaps`'s (tap.ts).
 */
function Press({ does, hold = false, className, on, label, children }: { readonly does: PadAction | (() => void); readonly hold?: boolean; readonly className?: string | undefined; readonly on?: boolean | undefined; readonly label?: string | undefined; readonly children: ReactNode }) {
  const letGo = useRef<(() => void) | null>(null);
  const act = (until: (f: () => void) => void): void => {
    if (typeof does === 'function') does();
    else worldAction(does, until);
  };
  const down = (e: ReactPointerEvent<HTMLButtonElement>): void => {
    if (!hold || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    act((f) => { letGo.current = f; });
  };
  const up = (): void => {
    letGo.current?.();
    letGo.current = null;
  };
  useEffect(() => up, []);
  return (
    <button
      type="button"
      className={className}
      aria-pressed={on}
      aria-label={label}
      onPointerDown={down}
      onPointerUp={up}
      onPointerCancel={up}
      onContextMenu={(e) => e.preventDefault()}
      // held ones are done when the finger lands; a screen reader's or a keyboard's press has no finger
      onClick={(e) => { if (!hold || e.detail === 0) act((f) => f()); }}
    >
      {children}
    </button>
  );
}

/** The stick's picture, moved without React. */
function Stick() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(
    () =>
      watchStick((v) => {
        const el = ref.current;
        if (el === null) return;
        el.toggleAttribute('data-on', v !== null);
        if (v === null) return;
        for (const [k, n] of [['--x', v.x], ['--y', v.y], ['--dx', v.dx], ['--dy', v.dy]] as const) el.style.setProperty(k, `${n.toFixed(1)}px`);
      }),
    [],
  );
  return (
    <div ref={ref} className={s.stick} aria-hidden data-testid="touch-stick">
      <span className={s.knob} />
    </div>
  );
}

interface Item { readonly label: string; readonly does: PadAction | (() => void); readonly on?: boolean; readonly stays?: boolean }

/** The rest of what a hand can do, in a block beside the thumb. */
function Ring({ close }: { readonly close: () => void }) {
  const zoneId = useSessionStore((st) => st.zoneId);
  const items = useSessionStore((st) => st.inventory?.items);
  const wild = zoneId !== null && zoneDef(zoneId).kind === 'wild';
  const power = useFieldPowerStore((st) => st.enabled && st.hints.some((h) => h.key !== null));
  const lead = useFieldPowerStore((st) => st.lead !== null);
  const [, again] = useState(0);
  const feet: Item[] = [
    { label: 'Run', does: 'run', on: padMove.run, stays: true },
    { label: 'Creep', does: 'sneak', on: padMove.sneak, stays: true },
    ...(wild ? [{ label: 'Throw', does: 'throwOrb' as const }, { label: 'Strike', does: 'leadStrike' as const }] : []),
    ...(wild || (items?.[BIKE_ITEM] ?? 0) > 0 ? [{ label: 'Ride', does: 'bike' as const }] : []),
    ...(power ? [{ label: 'Power', does: 'fieldPower' as const }] : []),
  ];
  // from the thumb outwards, a row at a time: the feet, then the menu, then the rest
  const all: Item[] = [
    ...feet,
    { label: 'Menu', does: () => pressAction('pause') },
    { label: 'Chat', does: 'chat' },
    { label: 'Emotes', does: () => useEmoteWheelStore.getState().setOpen(true) },
    ...(lead ? [{ label: 'Talk', does: 'buddyTalk' as const }] : []),
    { label: 'Picture', does: openPhotoMode },
    { label: 'View', does: () => useViewStore.getState().toggle(), stays: true },
  ];
  return (
    <div className={s.ring} role="group" aria-label="Actions" data-testid="touch-ring">
      {all.map((it) => (
        <Press
          key={it.label}
          className={cx(s.small, it.on === true && s.on)}
          on={it.on}
          does={it.stays === true ? () => {
            if (typeof it.does === 'function') it.does();
            else worldAction(it.does, () => undefined);
            again((n) => n + 1);
          } : () => {
            close();
            if (typeof it.does === 'function') it.does();
            else worldAction(it.does, (f) => f());
          }}
        >
          {it.label}
        </Press>
      ))}
    </div>
  );
}

/** While an orb is aimed the right thumb aims, and these decide. */
function Aiming() {
  const kinds = useThrowUiStore((st) => st.aim?.kinds ?? 0);
  return (
    <div className={s.cluster} data-testid="touch-aim">
      <Press does="run" className={s.main}>
        <span className={s.verb}>Throw</span>
      </Press>
      <div className={s.column}>
        {kinds > 1 && <Press does="fieldPower" className={s.small}>Other orb</Press>}
        <Press does="leadStrike" className={s.small}>Strike</Press>
        <Press does="sneak" className={s.small}>Put away</Press>
      </div>
    </div>
  );
}

function World() {
  const prompt = usePromptStore((st) => st.prompt);
  const [ring, setRing] = useState(false);
  return (
    <>
      {/* a finger beside the block closes it */}
      {ring && <div className={s.beside} onPointerDown={() => setRing(false)} aria-hidden />}
      <div className={s.cluster}>
        {ring && <Ring close={() => setRing(false)} />}
        {!ring && prompt !== null && (
          <Press does="interact" className={s.main} label={`${prompt.verb} ${prompt.target}`}>
            <span className={s.verb}>{prompt.verb}</span>
            <span className={s.target}>{prompt.target}</span>
          </Press>
        )}
        <div className={s.column}>
          <Press does={() => setRing((v) => !v)} className={cx(s.square, ring && s.on)} on={ring} label="Actions">
            <svg className={s.dots} viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 10h4v4H4zM10 10h4v4h-4zM16 10h4v4h-4z" fill="currentColor" />
            </svg>
          </Press>
          <Press does="jump" hold className={s.square}>Jump</Press>
        </div>
      </div>
    </>
  );
}

/** `bare`: no panel is open or on its way. */
export function TouchControls({ bare }: { readonly bare: boolean }) {
  const touch = useTouchInHand();
  // the canvas listens to fingers from the start: the first one may be the one that wakes all this
  useEffect(() => {
    const canvas = document.querySelector<HTMLElement>('[data-testid="gamecanvas"]');
    return canvas === null ? undefined : startTouchWorld(canvas);
  }, []);
  useEffect(startTaps, []);
  const busy = useUiStore((st) => st.battle !== null || st.dialogue !== null || st.evolution !== null || st.modal !== 'none' || st.chatOpen || st.connection !== 'connected');
  const filming = useCutsceneStore((st) => st.scene !== null || st.recap !== null || st.credits) || cutsceneOpen();
  const opening = useSessionStore(needsOpening);
  const photo = usePhotoStore((st) => st.open);
  const wheel = useEmoteWheelStore((st) => st.open);
  const talk = useBuddyTalkStore((st) => st.creatureId !== null);
  const fishing = useFishingStore((st) => st.phase !== 'idle');
  // the anvil's own buttons lie where these are; the cards of the other towns keep to the left
  const anvil = useRingForgeStore((st) => st.view !== null);
  const aiming = useThrowUiStore((st) => st.aim !== null);
  if (!touch) return null;
  const live = bare && !busy && !filming && !opening && !photo && !wheel && !talk && !fishing && !anvil;
  return (
    <div className={s.layer} data-testid="touch-controls" data-live={live || undefined}>
      <Stick />
      {live && (aiming ? <Aiming /> : <World />)}
    </div>
  );
}
