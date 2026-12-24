/**
 * What becomes of the world's picture: cropped to the chosen shape, then the frame on top. The guide over the live view draws
 * its frame with the same `drawFrame`, so what is saved is what was seen. Shapes and text only; no pixel is read back.
 */
export type PhotoAspect = 'free' | '16:9' | '1:1' | '4:5' | '9:16';
export type PhotoFrame = 'none' | 'paper' | 'broadcast';

export const ASPECTS: Readonly<Record<PhotoAspect, number | null>> = { free: null, '16:9': 16 / 9, '1:1': 1, '4:5': 4 / 5, '9:16': 9 / 16 };

export interface PhotoCaption { readonly zone: string; readonly trainer: string }

/** The largest centred cut-out of a `w` × `h` picture in this shape, in whole pixels. */
export function cropRect(w: number, h: number, aspect: PhotoAspect): { readonly x: number; readonly y: number; readonly w: number; readonly h: number } {
  const a = ASPECTS[aspect];
  if (a === null) return { x: 0, y: 0, w, h };
  const cw = Math.max(1, Math.min(w, Math.round(h * a)));
  const ch = Math.max(1, Math.min(h, Math.round(w / a)));
  return { x: Math.floor((w - cw) / 2), y: Math.floor((h - ch) / 2), w: cw, h: ch };
}

const PAPER = '#f5f3ee';
const CARBON = '#18181c';
const BLACK = '#0d0d0f';
const ORANGE = '#ff5b1f';
const DIM = '#a3a3ad';
const FACE = "'Barlow Condensed', 'Bahnschrift Condensed', 'Arial Narrow', sans-serif";
/** The faces a caption needs, for `document.fonts.load`. */
export const CAPTION_FONTS = ["italic 800 40px 'Barlow Condensed'", "700 40px 'Barlow Condensed'"] as const;

/** Shares of the picture's shorter side. */
const PAPER_EDGE = 0.022;
const BAR = 0.085;
/** The slab's slanted end, as everywhere in the interface (12°). */
const SLANT = Math.tan((12 * Math.PI) / 180);

type Ctx = Pick<CanvasRenderingContext2D, 'fillRect' | 'fillText' | 'measureText' | 'beginPath' | 'moveTo' | 'lineTo' | 'closePath' | 'fill'> & {
  fillStyle: unknown; font: string; textAlign: string; textBaseline: string;
};

/** `text` cut to `max` px, with an ellipsis when it does not fit; '' when nothing of it would. */
function fit(c: Ctx, text: string, max: number): string {
  if (c.measureText(text).width <= max) return text;
  for (let n = text.length - 1; n > 1; n--) {
    const t = `${text.slice(0, n).trimEnd()}…`;
    if (c.measureText(t).width <= max) return t;
  }
  return '';
}

/** The frame over a finished `w` × `h` picture. */
export function drawFrame(c: Ctx, w: number, h: number, frame: PhotoFrame, caption: PhotoCaption): void {
  const side = Math.min(w, h);
  if (frame === 'paper') {
    const e = Math.max(2, Math.round(side * PAPER_EDGE));
    c.fillStyle = PAPER;
    c.fillRect(0, 0, w, e);
    c.fillRect(0, h - e, w, e);
    c.fillRect(0, e, e, h - 2 * e);
    c.fillRect(w - e, e, e, h - 2 * e);
    return;
  }
  if (frame !== 'broadcast') return;
  // the brand as the top bar has it: [orange block][black slab, slanted end], the zone, the trainer on the right
  const b = Math.max(18, Math.round(side * BAR));
  const y = h - b;
  const gap = b * 0.42;
  c.fillStyle = CARBON;
  c.fillRect(0, y, w, b);
  c.textBaseline = 'middle';
  c.textAlign = 'left';
  // condensed capitals sit a little high on 'middle'
  const mid = y + b * 0.53;
  const edge = Math.round(b * 0.18);
  c.font = `italic 800 ${Math.round(b * 0.56)}px ${FACE}`;
  const brand = c.measureText('EWAMON').width;
  const slab = edge + gap * 0.7 + brand + gap;
  c.fillStyle = BLACK;
  c.beginPath();
  c.moveTo(edge, y);
  c.lineTo(slab + b * SLANT, y);
  c.lineTo(slab, h);
  c.lineTo(edge, h);
  c.closePath();
  c.fill();
  c.fillStyle = ORANGE;
  c.fillRect(0, y, edge, b);
  c.fillStyle = PAPER;
  c.fillText('EWAMON', edge + gap * 0.7, mid);

  const from = slab + b * SLANT + gap;
  const room = w - gap - from;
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

/** The finished picture on a canvas of its own; null when the browser gives no 2D context. */
export function composePhoto(source: HTMLCanvasElement, aspect: PhotoAspect, frame: PhotoFrame, caption: PhotoCaption): HTMLCanvasElement | null {
  const r = cropRect(source.width, source.height, aspect);
  const out = document.createElement('canvas');
  out.width = r.w;
  out.height = r.h;
  const c = out.getContext('2d', { alpha: false });
  if (c === null) return null;
  c.drawImage(source, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
  drawFrame(c, r.w, r.h, frame, caption);
  return out;
}

/** ewamon-mirevale-20261224-143205.png */
export function photoName(zone: string, at: Date): string {
  const two = (n: number): string => String(n).padStart(2, '0');
  const place = zone.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `ewamon-${place === '' ? 'photo' : place}-${at.getFullYear()}${two(at.getMonth() + 1)}${two(at.getDate())}-${two(at.getHours())}${two(at.getMinutes())}${two(at.getSeconds())}.png`;
}

/** The frame alone on `canvas`, at its size on screen (the guide over the live view). */
export function paintGuide(canvas: HTMLCanvasElement, frame: PhotoFrame, caption: PhotoCaption, pixelRatio: number): void {
  const w = Math.max(1, Math.round(canvas.clientWidth * pixelRatio));
  const h = Math.max(1, Math.round(canvas.clientHeight * pixelRatio));
  // a new size also wipes it
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext('2d');
  if (c !== null) drawFrame(c, w, h, frame, caption);
}
