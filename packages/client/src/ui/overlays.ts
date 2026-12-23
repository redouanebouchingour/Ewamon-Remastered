/**
 * What stands over the world right now: the open /play/* panel (PlayShell writes it) and the dialogs on screen (Modal
 * counts itself). The world reads it every frame to leave the keys to the menu, so it is plain module state: no DOM
 * query and no store subscription.
 */
let panel = false;
let dialogs = 0;

export function setPanelOpen(open: boolean): void {
  panel = open;
}

/** One dialog on screen; the returned function takes it off again (safe to call twice). */
export function pushDialog(): () => void {
  dialogs++;
  let on = true;
  return () => {
    if (!on) return;
    on = false;
    dialogs--;
  };
}

export const menuOpen = (): boolean => panel || dialogs > 0;
