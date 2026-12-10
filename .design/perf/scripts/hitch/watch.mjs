// in-page state watcher: auto marks on battle phase / route / dialogue / zone / modal changes
export const watch = ({ ev }) => ev(`
  const w = window.__ewaWorld; const H = window.__hitch;
  let prev = '';
  const t = performance.now(); w.debug(); H.debugCost = performance.now() - t;
  H.watcher = setInterval(() => {
    const d = w.debug();
    const s = [location.pathname, d.zone, d.battle ? d.battle.phase + (d.battle.result ? ':' + d.battle.result : '') : '-', d.dialogue ? 'dlg' : '-', d.modal ? JSON.stringify(d.modal).slice(0, 30) : '-'].join(' ');
    if (s !== prev) { H.mark(s); prev = s; }
  }, 50);
  return H.debugCost;
`);
export const unwatch = ({ ev }) => ev(`clearInterval(window.__hitch.watcher); return 1;`);
