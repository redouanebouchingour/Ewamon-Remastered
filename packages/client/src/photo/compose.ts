/**
 * What becomes of the world's picture: the frame, the words and the game's mark on top. The guide over the live view draws them with the same
 * `drawFrame`, so what is saved is what was seen. Shapes and text only; no pixel is read back.
 */
export type PhotoAspect = 'free' | '16:9' | '1:1' | '4:5' | '9:16';
export type PhotoFrame = 'none' | 'title' | 'paper' | 'broadcast';

export const ASPECTS: Readonly<Record<PhotoAspect, number | null>> = { free: null, '16:9': 16 / 9, '1:1': 1, '4:5': 4 / 5, '9:16': 9 / 16 };

/** What a picture in this shape measures (px), as the places people post them ask for; null = the screen's own. */
export const OUT: Readonly<Record<PhotoAspect, { readonly width: number; readonly height: number } | null>> = {
  free: null, '16:9': { width: 1920, height: 1080 }, '1:1': { width: 1080, height: 1080 }, '4:5': { width: 1080, height: 1350 }, '9:16': { width: 1080, height: 1920 },
};

export interface PhotoCaption {
  readonly zone: string;
  readonly trainer: string;
  /** who is in it ("Mossling", "Mossling and Rambull"); '' = the trainer alone */
  readonly who: string;
  /** what day it is ("25 December 2026"), or what the picture is of ("The day it became Rambull") */
  readonly when: string;
}

/** The names under a picture: all of them while there are few, else the trainer and the team. */
export function whoLine(names: readonly string[], trainer: string): string {
  if (names.length === 0) return '';
  if (names.length <= 3) return names.length < 2 ? names[0]! : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]!}`;
  return trainer === '' ? 'The whole team' : `${trainer} and the team`;
}

/** 25 December 2026, on the player's own calendar. */
export const dayLine = (at: Date): string => at.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

/** The largest centred cut-out of a `w` × `h` picture in this shape, in whole pixels. */
export function cropRect(w: number, h: number, aspect: PhotoAspect): { readonly x: number; readonly y: number; readonly w: number; readonly h: number } {
  const a = ASPECTS[aspect];
  if (a === null) return { x: 0, y: 0, w, h };
  const cw = Math.max(1, Math.min(w, Math.round(h * a)));
  const ch = Math.max(1, Math.min(h, Math.round(w / a)));
  return { x: Math.floor((w - cw) / 2), y: Math.floor((h - ch) / 2), w: cw, h: ch };
}

export const PAPER = '#f5f3ee';
export const CARBON = '#18181c';
export const BLACK = '#0d0d0f';
export const ORANGE = '#ff5b1f';
export const DIM = '#a3a3ad';
export const FACE = "'Barlow Condensed', 'Bahnschrift Condensed', 'Arial Narrow', sans-serif";
/** The faces a caption needs, for `document.fonts.load`. */
export const CAPTION_FONTS = ["italic 800 40px 'Barlow Condensed'", "700 40px 'Barlow Condensed'"] as const;

/** Shares of the picture's shorter side. */
const PAPER_EDGE = 0.022;
const BAR = 0.085;
const TITLE = 0.092;
const MARK = 0.036;
/** A story's lower and upper edge lie under the buttons of whatever shows it: nothing is written there (share of its height). */
const STORY_SAFE = 0.13;
/** The slab's slanted end, as everywhere in the interface (12°). */
const SLANT = Math.tan((12 * Math.PI) / 180);

export type Ctx = Pick<CanvasRenderingContext2D, 'fillRect' | 'fillText' | 'measureText' | 'beginPath' | 'moveTo' | 'lineTo' | 'closePath' | 'fill'> & {
  fillStyle: unknown; font: string; textAlign: string; textBaseline: string;
};

/** `text` cut to `max` px, with an ellipsis when it does not fit; '' when nothing of it would. */
export function fit(c: Ctx, text: string, max: number): string {
  if (c.measureText(text).width <= max) return text;
  for (let n = text.length - 1; n > 1; n--) {
    const t = `${text.slice(0, n).trimEnd()}…`;
    if (c.measureText(t).width <= max) return t;
  }
  return '';
}

/** Sets `size` px in `style`, or as much smaller (to `least` of it) as `text` needs for `max` px; past that `fit` cuts it. Returns what is written. */
export function fitSize(c: Ctx, style: string, size: number, text: string, max: number, least = 0.62): string {
  c.font = `${style} ${Math.round(size)}px ${FACE}`;
  const k = max / Math.max(1, c.measureText(text).width);
  if (k < 1) c.font = `${style} ${Math.floor(size * Math.max(least, k))}px ${FACE}`;
  return fit(c, text, max);
}

/** A slab from `x`, `w` wide at its top, with the slanted right end. */
function slab(c: Ctx, x: number, y: number, w: number, h: number, fill: string): void {
  c.fillStyle = fill;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x + w + h * SLANT, y);
  c.lineTo(x + w, y + h);
  c.lineTo(x, y + h);
  c.closePath();
  c.fill();
}

/** The game's name as the top bar has it: [orange block][black slab, slanted end]. Returns where it ends. */
export function drawBrand(c: Ctx, x: number, y: number, h: number): number {
  const edge = Math.max(2, Math.round(h * 0.18));
  const pad = h * 0.3;
  c.font = `italic 800 ${Math.round(h * 0.56)}px ${FACE}`;
  c.textBaseline = 'middle';
  c.textAlign = 'left';
  const w = edge + pad + c.measureText('EWAMON').width + pad * 1.2;
  slab(c, x + edge, y, w - edge, h, BLACK);
  c.fillStyle = ORANGE;
  c.fillRect(x, y, edge, h);
  c.fillStyle = PAPER;
  // condensed capitals sit a little high on 'middle'
  c.fillText('EWAMON', x + edge + pad, y + h * 0.53);
  return x + w + h * SLANT;
}

const isStory = (w: number, h: number): boolean => h / w > 1.6;

/** Who, where and when, low on the left. */
function drawTitle(c: Ctx, w: number, h: number, caption: PhotoCaption): void {
  const side = Math.min(w, h);
  const x = Math.round(side * 0.05);
  const big = Math.max(20, Math.round(side * TITLE));
  const low = Math.round(big * 0.56);
  const bottom = h - (isStory(w, h) ? Math.round(h * STORY_SAFE) : x);
  const room = w - x * 2 - big * 0.8;
  c.textBaseline = 'middle';
  c.textAlign = 'left';
  const who = fitSize(c, 'italic 800', big * 0.7, (caption.who === '' ? caption.trainer : caption.who).toUpperCase(), room);
  const edge = Math.max(2, Math.round(big * 0.14));
  if (who !== '') {
    const ww = c.measureText(who).width;
    slab(c, x + edge, bottom - low - big, ww + big * 0.55, big, BLACK);
    c.fillStyle = ORANGE;
    c.fillRect(x, bottom - low - big, edge, big);
    c.fillStyle = PAPER;
    c.fillText(who, x + edge + big * 0.26, bottom - low - big * 0.47);
  }
  c.font = `700 ${Math.round(low * 0.62)}px ${FACE}`;
  const line = fit(c, [caption.zone, caption.when].filter((t) => t !== '').join(' · '), room);
  if (line === '') return;
  slab(c, x, bottom - low, c.measureText(line).width + edge + big * 0.45, low, CARBON);
  c.fillStyle = PAPER;
  c.fillText(line, x + edge + big * 0.26, bottom - low * 0.47);
}

function drawBar(c: Ctx, w: number, h: number, caption: PhotoCaption, mark: boolean): void {
  const b = Math.max(18, Math.round(Math.min(w, h) * BAR));
  const y = h - b;
  const gap = b * 0.42;
  c.fillStyle = CARBON;
  c.fillRect(0, y, w, b);
  const from = (mark ? drawBrand(c, 0, y, b) : 0) + gap;
  const mid = y + b * 0.53;
  const room = w - gap - from;
  c.textBaseline = 'middle';
  c.textAlign = 'left';
  c.fillStyle = PAPER;
  c.font = `700 ${Math.round(b * 0.44)}px ${FACE}`;
  // a narrow picture gives the zone the room first, and the trainer what is left
  const zone = fit(c, caption.zone.toUpperCase(), room);
  c.fillText(zone, from, mid);
  const left = room - c.measureText(zone).width - gap;
  const who = left > b ? fit(c, caption.trainer, left) : '';
  if (who === '') return;
  c.fillStyle = DIM;
  c.textAlign = 'right';
  c.fillText(who, w - gap, mid);
}

/** The frame, and the game's mark in the corner, over a finished `w` × `h` picture. */
export function drawFrame(c: Ctx, w: number, h: number, frame: PhotoFrame, caption: PhotoCaption, mark = false): void {
  const side = Math.min(w, h);
  // the bar carries the mark itself
  if (frame === 'broadcast') { drawBar(c, w, h, caption, mark); return; }
  let e = 0;
  if (frame === 'paper') {
    e = Math.max(2, Math.round(side * PAPER_EDGE));
    c.fillStyle = PAPER;
    c.fillRect(0, 0, w, e);
    c.fillRect(0, h - e, w, e);
    c.fillRect(0, e, e, h - 2 * e);
    c.fillRect(w - e, e, e, h - 2 * e);
  } else if (frame === 'title') drawTitle(c, w, h, caption);
  if (!mark) return;
  const m = Math.max(14, Math.round(side * MARK));
  const x = Math.round(side * 0.05);
  drawBrand(c, x, isStory(w, h) ? Math.round(h * STORY_SAFE) : Math.max(x, e * 2), m);
}

/** The finished picture on a canvas of its own; null when the browser gives no 2D context. */
export function composePhoto(source: HTMLCanvasElement, aspect: PhotoAspect, frame: PhotoFrame, caption: PhotoCaption, mark: boolean): HTMLCanvasElement | null {
  const r = cropRect(source.width, source.height, aspect);
  const out = document.createElement('canvas');
  out.width = r.w;
  out.height = r.h;
  const c = out.getContext('2d', { alpha: false });
  if (c === null) return null;
  c.drawImage(source, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
  drawFrame(c, r.w, r.h, frame, caption, mark);
  return out;
}

/** The picture alone, its long side `long` px: what the memory book keeps. */
export function plainCopy(source: HTMLCanvasElement, aspect: PhotoAspect, long = 720): HTMLCanvasElement | null {
  const r = cropRect(source.width, source.height, aspect);
  const k = Math.min(1, long / Math.max(r.w, r.h));
  const out = document.createElement('canvas');
  out.width = Math.max(1, Math.round(r.w * k));
  out.height = Math.max(1, Math.round(r.h * k));
  const c = out.getContext('2d', { alpha: false });
  if (c === null) return null;
  c.drawImage(source, r.x, r.y, r.w, r.h, 0, 0, out.width, out.height);
  return out;
}

/** ewamon-mirevale-20261224-143205.png */
export function photoName(zone: string, at: Date): string {
  const two = (n: number): string => String(n).padStart(2, '0');
  const place = zone.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `ewamon-${place === '' ? 'photo' : place}-${at.getFullYear()}${two(at.getMonth() + 1)}${two(at.getDate())}-${two(at.getHours())}${two(at.getMinutes())}${two(at.getSeconds())}.png`;
}

/** The frame alone on `canvas`, at its size on screen (the guide over the live view). */
export function paintGuide(canvas: HTMLCanvasElement, frame: PhotoFrame, caption: PhotoCaption, mark: boolean, pixelRatio: number): void {
  const w = Math.max(1, Math.round(canvas.clientWidth * pixelRatio));
  const h = Math.max(1, Math.round(canvas.clientHeight * pixelRatio));
  // a new size also wipes it
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext('2d');
  if (c !== null) drawFrame(c, w, h, frame, caption, mark);
}

/** The PNG in this very task. `toBlob` works in the browser's idle time, and a world that draws leaves none. */
export function pngNow(canvas: HTMLCanvasElement): Blob | null {
  const png = atob(canvas.toDataURL('image/png').split(',')[1] ?? '');
  return png === '' ? null : new Blob([Uint8Array.from(png, (ch) => ch.charCodeAt(0))], { type: 'image/png' });
}
