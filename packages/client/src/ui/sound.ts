/**
 * Menu sounds. The components name a sound; the shell plugs in the player (the world's audio director, on the
 * Interface volume). Silent until then: the login pages and the tests have no world.
 */
export type UiSound =
  | 'ui_click' | 'ui_tab' | 'ui_open' | 'ui_close' | 'ui_back' | 'ui_confirm' | 'ui_error' | 'ui_toast' | 'ui_notify'
  | 'ui_shop_buy' | 'ui_shop_sell' | 'ui_shop_deny' | 'ui_item_use' | 'ui_heal' | 'ui_quest_done' | 'ui_trade';

let player: ((id: UiSound) => void) | null = null;

export function setUiSoundPlayer(p: ((id: UiSound) => void) | null): void {
  player = p;
}

export function uiSound(id: UiSound): void {
  try {
    player?.(id);
  } catch (_e) {
    // sound is never worth a broken menu
  }
}

/** The sound of pressing `target`: a tab, a close button, any other button; null for links (opening a panel has its own). */
export function pressSound(target: EventTarget | null): UiSound | null {
  if (!(target instanceof Element)) return null;
  const el = target.closest<HTMLElement>('button, [role="tab"], [role="radio"], [role="menuitem"], [role="switch"], input[type="checkbox"]');
  if (el === null || el.matches(':disabled') || el.dataset['sfx'] === 'none') return null;
  const role = el.getAttribute('role');
  if (role === 'tab' || role === 'radio') return 'ui_tab';
  const label = el.getAttribute('aria-label') ?? '';
  if (label === 'Close panel') return null;
  if (/^(Close|Dismiss|Back)\b/.test(label)) return 'ui_back';
  return 'ui_click';
}
