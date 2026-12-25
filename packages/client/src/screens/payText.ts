import { itemInfo } from '../data/content';

/** "1,000, 2 Crest Orbs" */
export function payText(p: { readonly money: number; readonly items: Readonly<Record<string, number>> }): string {
  return [p.money.toLocaleString('en-US'), ...Object.entries(p.items).map(([id, n]) => `${n > 1 ? `${n} ` : 'a '}${itemInfo(id).name}${n > 1 ? 's' : ''}`)].join(', ');
}
