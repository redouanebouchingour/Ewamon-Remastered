/**
 * One creature on one page, to show a friend (`.design/companions.md` "The picture"): 1080 x 1350, drawn on a canvas on the player's own machine. Its
 * picture (one the player kept, else its sprite on its type's colour), its name, since when, what it is like between the two, and the three best lines of
 * its book with their days. Everything on it is in the book; nothing is made up to fill it.
 */
import type { TypeName } from '@ewa/core';
import { TYPE_ICON_PATHS } from '../ui/typeIcons';
import type { BookPage } from '../companion/book';
import { BLACK, CARBON, DIM, FACE, ORANGE, PAPER, dayLine, drawBrand, fit, fitSize } from './compose';
import type { Ctx } from './compose';

export const PAGE = Object.freeze({ width: 1080, height: 1350, art: 760, pad: 64 });

export interface PageFacts {
  readonly name: string;
  /** its kind, when that is not its name */
  readonly species: string | null;
  readonly trainer: string;
  readonly types: readonly TypeName[];
  readonly shiny: boolean;
  /** the day the two met (unix ms), null = nobody wrote it down */
  readonly since: number | null;
  readonly between: string;
  readonly counts: readonly string[];
  readonly pages: readonly BookPage[];
}

/** Which line of a book a friend would want to hear first. */
const WORTH: Partial<Record<BookPage['kind'], number>> = { champion: 9, legendary: 8.5, leader: 8, nemesis: 7.5, closeCall: 7, raid: 6, shared: 5.5, evolved: 5, summit: 4.5, hatched: 4, road: 3.5, badge: 3, firstCamp: 2.5, firstWin: 2, bounty: 2, traded: 1.5, met: 1, gift: 1, sold: 1 };

/** The three best of the book, no two of a kind, in the order they happened. */
export function bestPages(pages: readonly BookPage[], n = 3): BookPage[] {
  const kinds = new Set<string>();
  return [...pages]
    .filter((p) => WORTH[p.kind] !== undefined)
    .sort((a, b) => WORTH[b.kind]! - WORTH[a.kind]! || (b.at ?? 0) - (a.at ?? 0))
    .filter((p) => !kinds.has(p.kind) && kinds.add(p.kind) !== undefined)
    .slice(0, n)
    .sort((a, b) => (a.at ?? 0) - (b.at ?? 0));
}

export const metOn = (pages: readonly BookPage[]): number | null => pages.find((p) => ['met', 'hatched', 'traded', 'sold', 'gift'].includes(p.kind))?.at ?? null;

/** `text` in lines of at most `max` px, `lines` of them; the last one is cut when there is more. */
export function wrapText(c: Ctx, text: string, max: number, lines: number): string[] {
  const out: string[] = [];
  let line = '';
  const words = text.split(' ');
  for (let i = 0; i < words.length; i++) {
    const next = line === '' ? words[i]! : `${line} ${words[i]!}`;
    if (c.measureText(next).width <= max || line === '') { line = next; continue; }
    if (out.length === lines - 1) return [...out, fit(c, `${line} ${words.slice(i).join(' ')}`, max)];
    out.push(line);
    line = words[i]!;
  }
  return line === '' ? out : [...out, fit(c, line, max)];
}

export interface PageArt {
  /** a picture the player kept of it, or null */
  readonly picture: CanvasImageSource & { readonly width: number; readonly height: number } | null;
  /** its sprite (square pixel art), or null when it could not be read */
  readonly sprite: CanvasImageSource & { readonly width: number; readonly height: number } | null;
  /** `filter` of a shiny's colours, '' = as it is */
  readonly spriteFilter: string;
  /** the type's colour, for behind the sprite */
  readonly colour: string;
}

export function drawPage(c: CanvasRenderingContext2D, f: PageFacts, art: PageArt): void {
  const { width: w, height: h, pad } = PAGE;
  const ah = PAGE.art;
  c.fillStyle = CARBON;
  c.fillRect(0, 0, w, h);
  // the picture
  const shape = art.picture === null ? 0 : art.picture.width / art.picture.height;
  // a wide one fills the top; a tall one stands whole at the right, beside the sprite
  const pw = art.picture === null ? 0 : shape >= 1.2 ? w : Math.min(w * 0.62, Math.round(ah * shape));
  if (art.picture !== null) {
    const k = Math.max(pw / art.picture.width, ah / art.picture.height);
    const sw = pw / k; const sh = ah / k;
    c.drawImage(art.picture, (art.picture.width - sw) / 2, (art.picture.height - sh) / 2, sw, sh, w - pw, 0, pw, ah);
  }
  const room = w - pw;
  if (room > 0) {
    c.fillStyle = art.colour;
    c.fillRect(0, 0, room, ah);
    c.fillStyle = 'rgb(0 0 0 / 0.28)';
    c.beginPath();
    c.ellipse(room / 2, ah * 0.86, room * 0.21, 34, 0, 0, Math.PI * 2);
    c.fill();
    if (art.sprite !== null) {
      // whole pixels of its own
      const k = Math.max(1, Math.floor(Math.min(ah * 0.86, room * 1.02) / Math.max(art.sprite.width, art.sprite.height)));
      c.save();
      c.imageSmoothingEnabled = false;
      if (art.spriteFilter !== '') c.filter = art.spriteFilter;
      c.drawImage(art.sprite, (room - art.sprite.width * k) / 2, ah * 0.9 - art.sprite.height * k, art.sprite.width * k, art.sprite.height * k);
      c.restore();
    }
  }
  drawBrand(c, pad, pad * 0.75, 42);
  // the name, over the picture's edge
  c.textBaseline = 'middle';
  c.textAlign = 'left';
  const big = 128;
  const name = fitSize(c, 'italic 800', big * 0.74, f.name.toUpperCase(), w - pad * 2 - 120);
  const nw = c.measureText(name).width;
  const y0 = ah - big / 2;
  const slant = Math.tan((12 * Math.PI) / 180) * big;
  c.fillStyle = BLACK;
  c.beginPath(); c.moveTo(0, y0); c.lineTo(pad + nw + 44 + slant, y0); c.lineTo(pad + nw + 44, y0 + big); c.lineTo(0, y0 + big); c.closePath(); c.fill();
  c.fillStyle = ORANGE;
  c.fillRect(0, y0, 18, big);
  c.fillStyle = PAPER;
  c.fillText(name, pad, y0 + big * 0.53);
  // its types and since when
  let y = y0 + big + 44;
  let x = pad;
  for (const t of f.types) {
    c.save();
    c.translate(x, y - 21); c.scale(1.75, 1.75);
    c.strokeStyle = PAPER; c.lineWidth = 2.2; c.lineCap = 'round'; c.lineJoin = 'round';
    c.stroke(new Path2D(TYPE_ICON_PATHS[t]));
    c.restore();
    x += 56;
  }
  c.font = `700 34px ${FACE}`;
  c.fillStyle = DIM;
  const kind = f.species === null ? '' : `${f.shiny ? 'Shiny ' : ''}${f.species}`;
  const bits = [kind === '' && f.shiny ? 'Shiny' : kind, `with ${f.trainer}${f.since === null ? '' : ` since ${dayLine(new Date(f.since))}`}`].filter((t) => t !== '');
  c.fillText(fit(c, bits.join(' · '), w - pad - x - 8), x + 8, y + 2);
  // what it is like between them
  y += 66;
  c.font = `italic 800 50px ${FACE}`;
  c.fillStyle = PAPER;
  for (const l of wrapText(c, f.between, w - pad * 2, 1)) c.fillText(l, pad, y);
  // the lines of its book
  y += 48;
  const left = 236;
  for (const p of bestPages(f.pages)) {
    c.fillStyle = 'rgb(245 243 238 / 0.22)';
    c.fillRect(pad, y, w - pad * 2, 2);
    c.fillStyle = DIM;
    c.font = `700 28px ${FACE}`;
    c.fillText(p.at === null ? '' : new Date(p.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }), pad, y + 34);
    c.fillStyle = PAPER;
    c.font = `700 34px ${FACE}`;
    const lines = wrapText(c, p.text, w - pad * 2 - left, 2);
    lines.forEach((l, i) => c.fillText(l, pad + left, y + 34 + i * 40));
    y += lines.length > 1 ? 104 : 66;
  }
  // what was counted, at the foot
  c.font = `700 30px ${FACE}`;
  c.fillStyle = DIM;
  c.fillText(fit(c, f.counts.join(' · '), w - pad * 2), pad, h - 44);
}

/** The page as a file; null when the browser gives no canvas. */
export async function pageFile(f: PageFacts, art: PageArt): Promise<Blob | null> {
  await Promise.all([`italic 800 50px 'Barlow Condensed'`, `700 34px 'Barlow Condensed'`].map((x) => document.fonts?.load(x).catch(() => undefined)));
  const canvas = document.createElement('canvas');
  canvas.width = PAGE.width;
  canvas.height = PAGE.height;
  const c = canvas.getContext('2d', { alpha: false });
  if (c === null) return null;
  drawPage(c, f, art);
  // `toBlob` works in the browser's idle time, and behind a panel the world leaves none
  const png = atob(canvas.toDataURL('image/png').split(',')[1] ?? '');
  return png === '' ? null : new Blob([Uint8Array.from(png, (ch) => ch.charCodeAt(0))], { type: 'image/png' });
}

export const pageName = (name: string): string => `ewamon-${name.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'page'}.png`;
