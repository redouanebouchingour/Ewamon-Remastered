/**
 * Rumble: light and short, in step with the sounds. `AudioDirector.play` names every sound it is asked for, so a hit shakes
 * the pad on the frame it is heard, whatever drew it (a battle, a throw in Ewa Utopia), also with the volume at zero.
 * Off with the setting, under reduced motion, and while another device is in use.
 */
import { getEffectiveSettings } from '../state/applySettings';
import { padInHand, usePadSettings } from './store';

/** `strong` is the heavy motor, `weak` the light one (0..1). */
export interface Buzz { readonly ms: number; readonly strong: number; readonly weak: number }

export const BUZZ: Readonly<Record<string, Buzz>> = {
  hit_normal: { ms: 70, strong: 0, weak: 0.35 },
  hit_super: { ms: 130, strong: 0.5, weak: 0.45 },
  hit_crit: { ms: 120, strong: 0.45, weak: 0.5 },
  orb_shake: { ms: 80, strong: 0, weak: 0.45 },
  orb_catch: { ms: 180, strong: 0.3, weak: 0.5 },
  orb_break: { ms: 110, strong: 0.35, weak: 0.2 },
  ui_levelup: { ms: 220, strong: 0.1, weak: 0.5 },
};

type Actuator = { playEffect?(type: 'dual-rumble', p: { startDelay: number; duration: number; strongMagnitude: number; weakMagnitude: number }): Promise<unknown>; pulse?(value: number, ms: number): Promise<unknown> };

let pad: () => Gamepad | null = () => null;
/** The driver says which pad is in hand. */
export function setRumblePad(get: () => Gamepad | null): void {
  pad = get;
}

export function rumble(b: Buzz): void {
  if (!padInHand() || !usePadSettings.getState().rumble || getEffectiveSettings().reduced) return;
  const g = pad() as (Gamepad & { readonly hapticActuators?: readonly Actuator[] }) | null;
  const motor = (g?.vibrationActuator as Actuator | null | undefined) ?? g?.hapticActuators?.[0];
  try {
    const done = motor?.playEffect !== undefined
      ? motor.playEffect('dual-rumble', { startDelay: 0, duration: b.ms, strongMagnitude: b.strong, weakMagnitude: b.weak })
      : motor?.pulse?.(Math.max(b.strong, b.weak), b.ms);
    // a pad without that motor, or one that was just pulled out
    done?.catch(() => undefined);
  } catch (_e) {
    // never worth a broken battle
  }
}

export function rumbleFor(sfxId: string): void {
  const b = BUZZ[sfxId];
  if (b !== undefined) rumble(b);
}
