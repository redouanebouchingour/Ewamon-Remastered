/**
 * The interface size (Settings, Comfort; SPEC §20.8.4): one number, the root's font size, scales every panel, button, gap and icon.
 * The stylesheets are written in px, as designed at 1440 by 900; here, on the way out, a length of 3 px or more becomes the same
 * length in rem (16 px = 1 rem), so at the ordinary size nothing changes. Hairlines stay hairlines.
 *
 * `@media (max-width: 1100px)` asks for the window, which does not know how large the interface is: it becomes a question to the page
 * container (global.css), in rem. So a large interface in a small window folds like a small window does.
 *
 * Left alone: what is drawn over a battler or the whole picture (its px are places on the screen, not sizes of an interface).
 */
import type { CSSOptions } from 'vite';

const LEFT_ALONE = /[\\/](sigfx[\\/]|SignatureCinematic|BondCinematic|EncounterWipe)/;
const PX = /(?<![\w.#-])(-?\d*\.?\d+)px\b/g;

const num = (px: number): string => String(Number((px / 16).toFixed(5)));

/** `12px solid 1px` → `0.75rem solid 1px`; quoted text and url() are never lengths. */
export function toRem(value: string): string {
  if (!value.includes('px') || value.includes('url(') || /["']/.test(value)) return value;
  return value.replace(PX, (all, n: string) => (Math.abs(Number(n)) < 3 ? all : `${num(Number(n))}rem`));
}

/** The params of a width / height media query as a page container query, or null when it asks for anything else. */
export function toPageQuery(params: string): string | null {
  if (!/^\((max|min)-(width|height): *\d+px\)$/.test(params.trim())) return null;
  return `page ${params.trim().replace(/(\d+)px/, (_, n: string) => `${num(Number(n))}rem`)}`;
}

type Plugins = NonNullable<Extract<CSSOptions['postcss'], { plugins?: unknown }>['plugins']>;

export const interfaceScale = (): Plugins[number] => ({
  postcssPlugin: 'ewa-interface-scale',
  Once(root) {
    const file = root.source?.input.file ?? '';
    if (!/[\\/]src[\\/]/.test(file) || LEFT_ALONE.test(file)) return;
    root.walkDecls((d) => {
      const next = toRem(d.value);
      if (next !== d.value) d.value = next;
    });
    root.walkAtRules('media', (a) => {
      const next = toPageQuery(a.params);
      if (next === null) return;
      a.name = 'container';
      a.params = next;
    });
  },
});
