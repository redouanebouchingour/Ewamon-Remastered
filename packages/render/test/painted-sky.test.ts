import { describe, expect, it } from 'vitest';
import { hexToSrgb, luminance709, srgbToLinear } from '../src/lighting/color.js';
import { AERIAL, aerialFactor } from '../src/lighting/fog.js';
import { cloudTexels } from '../src/lighting/skyClouds.js';
import { nightShare } from '../src/lighting/skyDress.js';
import { SKY_DAWN, SKY_DUSK, createSkyMods, createSkyPaint, displayToScene, paintSky, sceneToDisplay, skyPart, skyTone } from '../src/lighting/skyPaint.js';
import { createDaySample, directionalAt, sampleDay, sunElevationDeg } from '../src/lighting/daycycle.js';
import { MOON_EDGE, moonEdge } from '../src/materials/moonEdge.js';
import { PALETTES } from '../src/zone/palettes.js';
import { LAMP_GLASS, LAMP_HOURS, LAMP_U, WINDOW_CELL, WINDOW_GLOW, lampLevel, windowCode, windowGlowOf, windowLevel } from '../src/materials/windows.js';
import { Parts, box, propGeo, shiftSurfaceU } from '../src/zone/geo.js';

const lum = (c: readonly number[]): number => luminance709(c[0]!, c[1]!, c[2]!);
const GROVE = skyTone('#8fb3de', '#dfe6d6');

describe('the painted sky (IMPLEMENTATION-NOTES "The painted sky")', () => {
  it('a key comes out of the tone mapper as it was picked', () => {
    for (const hex of ['#4b9ae6', '#a9d5f2', '#1b3273', '#fcfcf8', '#808080']) {
      const want = hexToSrgb(hex).map(srgbToLinear) as [number, number, number];
      const got = sceneToDisplay(displayToScene([...want]));
      for (let c = 0; c < 3; c++) expect(Math.abs(got[c]! - want[c]!), `${hex} ${c}`).toBeLessThan(0.035);
    }
  });

  it('morning and evening have their own colours and meet at noon and at midnight', () => {
    expect(SKY_DAWN[0]).toEqual(SKY_DUSK[0]);
    expect(SKY_DAWN[SKY_DAWN.length - 1]).toEqual(SKY_DUSK[SKY_DUSK.length - 1]);
    for (const keys of [SKY_DAWN, SKY_DUSK]) for (let i = 1; i < keys.length; i++) expect(keys[i]!.el).toBeGreaterThan(keys[i - 1]!.el);
  });

  it('runs through the day without a step, in every zone', () => {
    const mods = createSkyMods(); const a = createSkyPaint(); const b = createSkyPaint();
    for (const p of Object.values(PALETTES)) {
      const tone = skyTone(p.skyZenith, p.skyHorizon);
      for (let t = 0; t < 1; t += 0.004) {
        paintSky(sunElevationDeg(t), t < 0.5, tone, mods, a);
        paintSky(sunElevationDeg(t + 0.0001), t + 0.0001 < 0.5, tone, mods, b);
        for (let k = 0; k < a.c.length; k++) for (let c = 0; c < 3; c++) {
          expect(Number.isFinite(a.c[k]![c]!)).toBe(true);
          const da = sceneToDisplay(a.c[k]!)[c]!; const db = sceneToDisplay(b.c[k]!)[c]!;
          expect(Math.abs(da - db)).toBeLessThan(0.01);   // 9 s of the game's day
        }
        expect(a.mean).toBeGreaterThan(0.001);
      }
    }
  });

  it('noon is blue overhead, dusk is warm at the horizon, night is dark and blue, and no zone\'s night is darker than another\'s', () => {
    const mods = createSkyMods(); const p = createSkyPaint();
    paintSky(70, false, GROVE, mods, p);
    const z = sceneToDisplay(skyPart(p, 'zenith')); expect(z[2]).toBeGreaterThan(z[0] * 4);
    paintSky(5, false, GROVE, mods, p);
    const h = sceneToDisplay(skyPart(p, 'horizon')); expect(h[0]).toBeGreaterThan(h[2] * 1.5);
    const nights = Object.values(PALETTES).map((q) => { paintSky(-50, true, skyTone(q.skyZenith, q.skyHorizon), mods, p); return lum(sceneToDisplay(skyPart(p, 'mid'))); });
    expect(Math.max(...nights) / Math.min(...nights)).toBeLessThan(1.6);
    expect(Math.max(...nights)).toBeLessThan(0.08);
  });

  it('an overcast sky is greyer and darker; a tint keeps the light it falls on', () => {
    const mods = createSkyMods(); const clear = createSkyPaint(); const grey = createSkyPaint();
    paintSky(60, false, GROVE, mods, clear);
    paintSky(60, false, GROVE, { ...mods, cover: 0.85 }, grey);
    const sat = (c: readonly number[]): number => (Math.max(...c) - Math.min(...c)) / Math.max(...c);
    const a = sceneToDisplay(skyPart(clear, 'mid')); const b = sceneToDisplay(skyPart(grey, 'mid'));
    expect(sat(b)).toBeLessThan(sat(a)); expect(lum(b)).toBeLessThan(lum(a));
    paintSky(60, false, GROVE, { ...mods, tint: [0.6, 0.35, 0.07], tintMix: 0.7 }, grey);
    expect(lum(sceneToDisplay(skyPart(grey, 'mid'))) / lum(a)).toBeGreaterThan(0.7);
  });

  it('stars and moon: by night only, and behind an overcast sky', () => {
    expect(nightShare(sunElevationDeg(0.5), 0.35)).toBe(0);
    expect(nightShare(sunElevationDeg(0), 0.35)).toBe(1);
    expect(nightShare(sunElevationDeg(0), 0.85)).toBe(0);
  });

  it('the cloud texture is the same every time, tiles, and covers what its threshold says', () => {
    const n = 64; const a = cloudTexels(n); expect(a).toEqual(cloudTexels(n)); expect(a.length).toBe(n * n * 4);
    let over = 0; let seam = 0; let inner = 0;
    for (let i = 0; i < n * n; i++) if (a[i * 4]! > 0.6 * 255) over++;
    expect(over / (n * n)).toBeGreaterThan(0.36); expect(over / (n * n)).toBeLessThan(0.44);
    for (let y = 0; y < n; y++) { seam += Math.abs(a[(y * n) * 4]! - a[(y * n + n - 1) * 4]!); inner += Math.abs(a[(y * n + 32) * 4]! - a[(y * n + 31) * 4]!); }
    expect(seam).toBeLessThan(inner * 2.5);
  });

  it('the air is clear where the diorama looks and thick on the last hills', () => {
    expect(aerialFactor(30)).toBe(0);
    expect(aerialFactor(AERIAL.startM + 1)).toBeLessThan(0.01);
    expect(aerialFactor(150)).toBeGreaterThan(0.3);
  });
});

describe('windows at night (materials/windows.ts)', () => {
  const panes = Array.from({ length: 40 }, (_, h) => Array.from({ length: 6 }, (_2, k) => windowCode(1000 + h * 7919, k + 1))).flat();
  const share = (hour: number): number => panes.filter((u) => windowLevel(u, hour / 24) > 0.5).length / panes.length;

  it('codes sit in the middle of a cell, so a pane\'s own uv never leaves it', () => {
    for (const u of panes) { const f = (u / WINDOW_CELL) % 1; expect(f).toBeCloseTo(0.5, 9); expect(u).toBeGreaterThan(WINDOW_CELL); expect(u).toBeLessThan(WINDOW_CELL * 258); }
    expect(new Set(panes).size).toBeGreaterThan(60);
  });

  it('dark by day, most of them lit in the evening, few in the small hours, some before dawn', () => {
    for (const hour of [9, 12, 15, 18]) expect(share(hour), `${hour}`).toBe(0);
    expect(share(19.4)).toBeGreaterThan(0.05); expect(share(19.4)).toBeLessThan(share(21));
    expect(share(21)).toBeGreaterThan(0.55); expect(share(21)).toBeLessThan(0.95);
    expect(share(3.2)).toBeLessThan(0.25);
    expect(share(5.6)).toBeGreaterThan(0.05);
  });

  it('a uv that is no pane is never lit: nor is the ground, mapped in metres to the far edge of Ewa Utopia', () => {
    for (let u = -700; u <= 1000; u += 3.7) for (const h of [19, 21, 23, 4.6]) expect(windowLevel(u, h / 24)).toBe(0);
    expect(Math.min(...Array.from({ length: 300 }, (_, k) => windowCode(k * 7919, k % 9)))).toBeGreaterThan(1000);
  });
});

describe('street lamps (materials/windows.ts)', () => {
  it('out by day, burning from dusk to dawn, and a lamp cell is no window', () => {
    for (const hour of [7, 10, 12, 15, 17]) expect(lampLevel(hour / 24), `${hour}`).toBeCloseTo(LAMP_HOURS.day, 6);
    for (const hour of [19.5, 21, 0, 3, 4.4]) expect(lampLevel(hour / 24), `${hour}`).toBeCloseTo(1, 6);
    expect(windowLevel(LAMP_U, 21 / 24)).toBe(lampLevel(21 / 24));
    expect(LAMP_U).toBeGreaterThan(windowCode(1, 1) + WINDOW_CELL * 40);
  });

  it('moves the lamp glass of a built prop, once, and nothing else', () => {
    const p = new Parts(); box(p, 'glass_warm', 0, 0, 0, 1, 1, 1); box(p, 'lantern_metal', 0, 0, 0, 1, 1, 1);
    const geo = propGeo(p, p, p);
    const us = (s: string): number[] => { const uv = geo.lod0.getAttribute('uv'); return geo.lod0.groups.filter((g) => geo.surfaces[g.materialIndex!] === s).flatMap((g) => Array.from({ length: g.count }, (_, i) => uv.getX(g.start + i))); };
    const before = us('lantern_metal');
    shiftSurfaceU(geo, LAMP_GLASS, LAMP_U, WINDOW_CELL); const once = us('glass_warm');
    shiftSurfaceU(geo, LAMP_GLASS, LAMP_U, WINDOW_CELL);
    expect(us('glass_warm')).toEqual(once); expect(Math.min(...once)).toBeGreaterThan(LAMP_U - 2);
    expect(us('lantern_metal')).toEqual(before);
  });

  it('a pane shows the amber it was picked in', () => {
    const c = sceneToDisplay(windowGlowOf('mist_glass')!); const want = hexToSrgb(WINDOW_GLOW.mist_glass!).map(srgbToLinear);
    for (let k = 0; k < 3; k++) expect(Math.abs(c[k]! - want[k]!)).toBeLessThan(0.04);
    expect(windowGlowOf('timber')).toBeNull();
  });
});

describe('leaves against the moon (materials/moonEdge.ts)', () => {
  it('nothing by day, a sliver of the edge by night, and it changes only while neither light shines', () => {
    for (const hour of [5, 9, 12, 18, 20]) expect(moonEdge(hour / 24), `${hour}`).toBe(1);
    for (const hour of [20.4, 22, 0, 3]) expect(moonEdge(hour / 24), `${hour}`).toBeCloseTo(MOON_EDGE.keep, 9);
    const day = createDaySample();
    for (let t = 0; t < 1; t += 0.0002) if (moonEdge(t) > MOON_EDGE.keep + 0.01 && moonEdge(t) < 0.99) expect(directionalAt(t, sampleDay(t, day)).intensity).toBeLessThan(0.02);
  });
});
