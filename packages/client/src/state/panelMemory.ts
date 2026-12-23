/**
 * What a panel looked like when it was left (its filters, tab, page and selection live in the URL; plus its scroll), so
 * coming back through the menu or a hotkey continues there. Kept for the session only and dropped at the next login.
 */
const REMEMBERED = new Set(['party', 'box', 'bag', 'dex', 'quests', 'shop', 'market', 'social', 'history', 'rankings', 'settings'].map((p) => `/play/${p}`));

const searches = new Map<string, string>();
const scrolls = new Map<string, number>();
const views = new Map<string, unknown>();

export function rememberPanel(pathname: string, search: string): void {
  if (REMEMBERED.has(pathname)) searches.set(pathname, search);
}

/** The link to a panel as it was left. */
export const panelHref = (path: string): string => path + (searches.get(path) ?? '');

export function rememberScroll(key: string, top: number): void {
  if (key.startsWith('/play/')) scrolls.set(key, top);
}
export const scrollOf = (key: string): number => scrolls.get(key) ?? 0;

/** The last server view a screen showed: drawn at once on the next open while a fresh one loads. */
export const lastView = <T>(key: string): T | null => (views.get(key) as T | undefined) ?? null;
export function keepView<T>(key: string, view: T): T {
  views.set(key, view);
  return view;
}

export function forgetPanels(): void {
  searches.clear();
  scrolls.clear();
  views.clear();
}
