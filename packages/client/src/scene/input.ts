/**
 * DOM input capture for the world (SPEC §20.4.5 bindings, remappable §20.8.5, stored as `KeyboardEvent.code`).
 *
 * Held keys (movement, run; run and sneak from press to press when the settings say so) are latched into a preallocated `Uint8Array` the LocalPlayerController samples once per
 * frame. Edge actions (interact, chat, emotes, challenge, camera heading, zoom, dev HUD) are dispatched from the
 * keydown / wheel / pointer handlers themselves — outside World3D.tick — to the callbacks World3D provides. In the
 * first-person view a left-button drag looks around (`look`); in the diorama a drag orbits the camera smoothly (`orbit`),
 * and in a battle it turns the battle camera around the arena (`battleOrbit` lets it past `blocked`).
 * Nothing fires while a DOM input has focus; world actions are also gated by `blocked()` (battle, dialogue, modal,
 * chat open).
 */
import { useSettingsStore } from '../state/settings';
import type { InputAction } from '../state/settings';
import { bindWorldPort } from '../pad/port';

/** `climb` (Ewa Utopia's free flight): the jump key held, latched besides its own jump edge. */
export const HELD = { forward: 0, back: 1, left: 2, right: 3, run: 4, sneak: 5, climb: 6 } as const;

export interface InputCallbacks {
  interact(): void;
  openChat(): void;
  emote(n: 1 | 2 | 3 | 4 | 5 | 6): void;
  challenge(): void;
  rotate(dir: -1 | 1): void;
  zoom(dir: -1 | 1): void;
  jump(): void;
  /** Phase D11: the bike key (World3D mounts / folds the bicycle when allowed) */
  toggleBike(): void;
  /** followers with field powers: the lead's power that needs no spot (a Psychic lead senses ghost trainers) */
  fieldPower(): void;
  /** Ewa Utopia: the throw key went down (aim; absent: the key does nothing) */
  throwOrb?(): void;
  /** Ewa Utopia: the throw key came up (throw what is aimed) */
  throwRelease?(): void;
  /** Ewa Utopia: true while an orb is aimed (the mouse aims, the wheel picks the orb, a right click / Esc puts it away) */
  aiming?(): boolean;
  /** Ewa Utopia: the mouse moved while aiming (CSS px) */
  aimMove?(dx: number, dy: number): void;
  /** Ewa Utopia: another orb while aiming */
  aimCycle?(dir: 1 | -1): void;
  /** Ewa Utopia: put the aimed orb away */
  aimCancel?(): void;
  /** Ewa Utopia: the lead attacks the roamer ahead (or the aimed one) */
  leadStrike?(): void;
  toggleDev(): void;
  /**
   * First-person view: a left-button drag over the canvas turns the view by (dx, dy) CSS px. Returns false when the
   * view is the diorama (the drag then turns the heading as before).
   */
  look?(dx: number, dy: number): boolean;
  /** A drag over the canvas orbits the camera by dx CSS px (continuous, no 90° steps); dy tilts the adventure view. */
  orbit?(dx: number, dy: number): void;
  /**
   * true while a battle shot may be turned by a drag over the canvas although world actions are blocked (a battle with
   * no dialogue, modal or chat on top): the drag then goes to `orbit` (render §10.7.4 battle drag).
   */
  battleOrbit?(): boolean;
  /** true while world actions must not fire (battle, dialogue, modal, chat) */
  blocked(): boolean;
}

export interface InputCapture {
  readonly held: Uint8Array;
  /** true when a text field has focus (movement and hotkeys are ignored) */
  typing(): boolean;
  dispose(): void;
}

const EDGE: readonly InputAction[] = ['interact', 'chat', 'emote1', 'emote2', 'emote3', 'emote4', 'emote5', 'emote6', 'challenge', 'rotateLeft', 'rotateRight', 'jump', 'bike', 'fieldPower', 'throwOrb', 'cycleOrb', 'leadStrike'];

export function isTypingTarget(el: Element | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  return el.isContentEditable || el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT';
}

export function createInputCapture(target: Window, canvas: HTMLElement | null, cb: InputCallbacks): InputCapture {
  const held = new Uint8Array(7);
  const typing = (): boolean => (typeof document !== 'undefined' ? isTypingTarget(document.activeElement) : false);

  const heldIndex = (code: string): number => {
    const b = useSettingsStore.getState().keybinds;
    if (b.forward.includes(code)) return HELD.forward;
    if (b.back.includes(code)) return HELD.back;
    if (b.left.includes(code)) return HELD.left;
    if (b.right.includes(code)) return HELD.right;
    if (b.run.includes(code) || code === 'ShiftRight') return HELD.run;
    if (b.sneak.includes(code)) return HELD.sneak;
    return -1;
  };

  /** Settings "Run and sneak: press once": these two stay on from one press to the next. */
  const togglesHeld = (h: number): boolean => (h === HELD.run || h === HELD.sneak) && useSettingsStore.getState().accessibility.heldKeys === 'toggle';
  const pressHeld = (h: number): void => {
    const on = held[h] !== 1;
    held[HELD.run] = 0;
    held[HELD.sneak] = 0;
    if (on) held[h] = 1;
  };
  // back to "hold" while one of them is on: nobody is holding it
  const offMode = useSettingsStore.subscribe((s) => s.accessibility.heldKeys, () => {
    held[HELD.run] = 0;
    held[HELD.sneak] = 0;
  });

  const edgeAction = (code: string): InputAction | null => {
    const b = useSettingsStore.getState().keybinds;
    for (const a of EDGE) if (b[a].includes(code)) return a;
    return null;
  };

  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.code === 'F3') {
      e.preventDefault();
      cb.toggleDev();
      return;
    }
    if (typing() || e.ctrlKey || e.metaKey || e.altKey) return;
    // the jump key also latches `climb` (a flier rises while it is held); its edge still fires below
    if (useSettingsStore.getState().keybinds.jump.includes(e.code)) held[HELD.climb] = 1;
    const h = heldIndex(e.code);
    if (h >= 0) {
      if (togglesHeld(h)) {
        if (!e.repeat) pressHeld(h);
      } else held[h] = 1;
      if (h !== HELD.run && !cb.blocked()) e.preventDefault();
      return;
    }
    if (e.repeat) return;
    const a = edgeAction(e.code);
    if (a === null || cb.blocked()) return;
    e.preventDefault();
    switch (a) {
      case 'interact': cb.interact(); return;
      case 'chat': cb.openChat(); return;
      case 'challenge': cb.challenge(); return;
      case 'rotateLeft': cb.rotate(-1); return;
      case 'rotateRight': cb.rotate(1); return;
      case 'jump': cb.jump(); return;
      case 'bike': cb.toggleBike(); return;
      case 'fieldPower': cb.fieldPower(); return;
      case 'throwOrb': cb.throwOrb?.(); return;
      case 'cycleOrb': if (cb.aiming?.() === true) cb.aimCycle?.(1); return;
      case 'leadStrike': cb.leadStrike?.(); return;
      default: {
        const n = Number(a.slice('emote'.length));
        if (n >= 1 && n <= 6) cb.emote(n as 1 | 2 | 3 | 4 | 5 | 6);
      }
    }
  };
  const onKeyUp = (e: KeyboardEvent): void => {
    const h = heldIndex(e.code);
    if (h >= 0 && !togglesHeld(h)) held[h] = 0;
    if (useSettingsStore.getState().keybinds.jump.includes(e.code)) held[HELD.climb] = 0;
    // Ewa Utopia: letting the throw key go throws what is aimed
    if (cb.aiming?.() === true && useSettingsStore.getState().keybinds.throwOrb.includes(e.code)) cb.throwRelease?.();
  };
  const onBlur = (): void => {
    held.fill(0);
    cb.aimCancel?.();
  };
  // an aimed orb is put away with Esc before anything else hears it (the pause menu stays shut)
  const onKeyDownCapture = (e: KeyboardEvent): void => {
    if (e.code !== 'Escape' || cb.aiming?.() !== true) return;
    e.preventDefault();
    e.stopPropagation();
    cb.aimCancel?.();
  };

  // wheel → zoom stop; horizontal drag → a continuous orbit (≥ 80 px → heading without `orbit`, §20.4.5)
  let wheelAcc = 0;
  const onWheel = (e: WheelEvent): void => {
    if (cb.blocked()) return;
    if (cb.aiming?.() === true) {
      // while aiming the wheel picks the orb (not the zoom)
      wheelAcc += e.deltaY;
      if (Math.abs(wheelAcc) < 60) return;
      cb.aimCycle?.(wheelAcc > 0 ? 1 : -1);
      wheelAcc = 0;
      return;
    }
    wheelAcc += e.deltaY;
    if (Math.abs(wheelAcc) < 60) return;
    cb.zoom(wheelAcc > 0 ? 1 : -1);
    wheelAcc = 0;
  };
  let dragX: number | null = null;
  let dragY = 0;
  let lookX: number | null = null;
  let lookY = 0;
  const onDown = (e: PointerEvent): void => {
    // fingers have a stick, a look and a pinch of their own (touch/world.ts)
    if (e.pointerType === 'touch') return;
    if (cb.aiming?.() === true) {
      // aiming: a right click puts the orb away, a left click throws it
      if (e.button === 2) cb.aimCancel?.();
      else if (e.button === 0) cb.throwRelease?.();
      return;
    }
    if (e.button === 0 || e.button === 2) {
      dragX = e.clientX;
      dragY = e.clientY;
    }
    if (e.button === 0) {
      lookX = e.clientX;
      lookY = e.clientY;
    }
  };
  const onMove = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') return;
    if (cb.aiming?.() === true) {
      cb.aimMove?.(e.movementX, e.movementY);
      return;
    }
    if (lookX !== null && cb.look !== undefined) {
      const ldx = e.clientX - lookX;
      const ldy = e.clientY - lookY;
      lookX = e.clientX;
      lookY = e.clientY;
      if (cb.look(ldx, ldy)) {
        dragX = e.clientX;
        dragY = e.clientY;
        return;
      }
    }
    if (dragX === null || (cb.blocked() && cb.battleOrbit?.() !== true)) return;
    const dx = e.clientX - dragX;
    const dy = e.clientY - dragY;
    dragX = e.clientX;
    dragY = e.clientY;
    if (cb.orbit !== undefined) cb.orbit(dx, dy);
    else if (Math.abs(dx) >= 80) cb.rotate(dx > 0 ? -1 : 1);
  };
  const onUp = (): void => {
    dragX = null;
    lookX = null;
  };

  target.addEventListener('keydown', onKeyDownCapture, true);
  target.addEventListener('keydown', onKeyDown);
  target.addEventListener('keyup', onKeyUp);
  target.addEventListener('blur', onBlur);
  canvas?.addEventListener('wheel', onWheel, { passive: true });
  canvas?.addEventListener('pointerdown', onDown);
  target.addEventListener('pointermove', onMove);
  target.addEventListener('pointerup', onUp);
  // a controller calls the same callbacks (pad/driver.ts)
  const unbindPad = bindWorldPort(cb);

  return {
    held,
    typing,
    dispose() {
      offMode();
      unbindPad();
      target.removeEventListener('keydown', onKeyDownCapture, true);
      target.removeEventListener('keydown', onKeyDown);
      target.removeEventListener('keyup', onKeyUp);
      target.removeEventListener('blur', onBlur);
      canvas?.removeEventListener('wheel', onWheel);
      canvas?.removeEventListener('pointerdown', onDown);
      target.removeEventListener('pointermove', onMove);
      target.removeEventListener('pointerup', onUp);
    },
  };
}
