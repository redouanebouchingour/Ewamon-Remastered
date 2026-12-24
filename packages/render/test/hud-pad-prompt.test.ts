/** The prompt's chip with a controller's button on it: one stroked path where the key's letter stood, and the letter where no path can be drawn. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CanvasHudLayer, type Ctx2D } from '../src/hud/layer.js';

afterEach(() => vi.unstubAllGlobals());

function draw(paths: boolean): { readonly texts: string[]; readonly strokes: unknown[] } {
  const texts: string[] = [];
  const strokes: unknown[] = [];
  if (paths) vi.stubGlobal('Path2D', class { constructor(readonly d: string) {} });
  const ctx: Record<string, unknown> = { font: '', fillStyle: '', strokeStyle: '', lineWidth: 1, lineJoin: 'miter', textAlign: 'left', textBaseline: 'alphabetic', globalAlpha: 1 };
  for (const m of ['save', 'restore', 'beginPath', 'rect', 'clip', 'clearRect', 'fillRect', 'strokeRect', 'strokeText', 'moveTo', 'lineTo', 'arc', 'closePath', 'fill', 'roundRect', 'translate', 'scale']) ctx[m] = () => undefined;
  ctx['stroke'] = (p?: unknown) => { if (p !== undefined) strokes.push((p as { d: string }).d); };
  ctx['fillText'] = (t: string) => { texts.push(t); };
  ctx['measureText'] = (t: string) => ({ width: t.length * 8 });
  const hud = new CanvasHudLayer({ surface: (width, height) => ({ canvas: { width, height }, ctx: ctx as unknown as Ctx2D }) });
  hud.resize(1280, 720, 1);
  hud.set({ prompt: { key: 'A', verb: 'Talk to', target: 'Wynn', icon: { d: 'M0 0L9 9', w: 24 } } });
  hud.drawIfDirty();
  return { texts, strokes };
}

describe('the prompt with a button', () => {
  it('draws the button instead of the key', () => {
    const { texts, strokes } = draw(true);
    expect(strokes).toEqual(['M0 0L9 9']);
    expect(texts).toContain('TALK TO');
    expect(texts).not.toContain('A');
  });

  it('names the button where there is no path to draw', () => {
    const { texts, strokes } = draw(false);
    expect(strokes).toEqual([]);
    expect(texts).toContain('A');
  });
});
