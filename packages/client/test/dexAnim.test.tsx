// @vitest-environment jsdom
/**
 * Animated dex thumbnails (2026-10-27): `public/dex-anim/index.json` lists exactly the `<id>.webp` files beside it, each
 * a looping animated WebP of a sprite in the shipped manifest; `CreatureSprite animated` draws it in place of the still
 * (never for a silhouette, never for a still species), and falls back to the still when it fails to load or when the
 * index is missing or malformed.
 */
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { ANIMATED_THUMB_INDEX_URL, animatedIds } from '../src/data/thumbs';

const PUBLIC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
const manifest = JSON.parse(readFileSync(path.join(PUBLIC, 'creatures', 'creatures.manifest.json'), 'utf8')) as { sprites: Record<string, unknown> };
const index = JSON.parse(readFileSync(path.join(PUBLIC, 'dex-anim', 'index.json'), 'utf8')) as string[];

/** Pages of an animated WebP: the ANMF chunks of its RIFF body. */
function webpPages(bytes: Buffer): number {
  let n = 0;
  for (let i = 12; i + 8 <= bytes.length; ) {
    const tag = bytes.toString('ascii', i, i + 4);
    const size = bytes.readUInt32LE(i + 4);
    if (tag === 'ANMF') n++;
    i += 8 + size + (size % 2);
  }
  return n;
}

describe('animated dex thumbnails', () => {
  it('index.json lists exactly the files on disk, sorted, each a looping WebP of a sprite in the manifest', () => {
    const files = readdirSync(path.join(PUBLIC, 'dex-anim')).filter((f) => f !== 'index.json');
    expect(files.map((f) => f.replace(/\.webp$/, '')).sort()).toEqual(index);
    expect(files.every((f) => f.endsWith('.webp'))).toBe(true);
    expect(index).toEqual([
      'abysspark_tenjin',
      'acier_majin',
      'astaroth',
      'badlander_majin',
      'bankaiser',
      'clementar_majin',
      'gemknight_tenjin',
      'glimmereen_tenjin',
      'hyoryu_majin',
      'infernomorel_majin',
      'kelvyre',
      'kykaiser_tenjin',
      'lawlander_tenjin',
      'lumyth',
      'necrion',
      'necrogeist_majin',
      'noxmyth',
      'raidori_tenjin',
      'raikitsune',
      'solpyre_tenjin',
      'sunjaw',
      'thornback_tenjin',
      'titanox',
      'toxshade_majin',
      'vespera',
      'voidraxis',
      'voltaura',
      'zenryu',
      'zenryu_majin',
    ]);
    for (const id of index) {
      expect(manifest.sprites[id], id).toBeDefined();
      expect(webpPages(readFileSync(path.join(PUBLIC, 'dex-anim', `${id}.webp`))), id).toBeGreaterThan(1);
    }
  });

  it('animatedIds takes an array of strings and nothing else', () => {
    expect([...animatedIds(['a', 'b'])]).toEqual(['a', 'b']);
    for (const bad of [null, undefined, {}, 'zenryu', [1, 'a'], manifest]) expect(animatedIds(bad).size).toBe(0);
  });

  describe('CreatureSprite animated', () => {
    /** A fresh copy of the component over a server that answers the index request with `answer` (the module fetches once). */
    async function spriteWith(answer: () => unknown) {
      vi.resetModules();
      vi.stubGlobal('fetch', vi.fn(async (url: string) => (url === ANIMATED_THUMB_INDEX_URL ? answer() : { ok: true, json: async () => manifest })));
      return (await import('../src/ui/CreatureSprite')).CreatureSprite;
    }
    afterEach(() => {
      cleanup();
      vi.unstubAllGlobals();
    });

    it('draws the animated thumb for an animated species, the still otherwise, and falls back to the still on an error', async () => {
      const CreatureSprite = await spriteWith(() => ({ ok: true, json: async () => index }));
      const { container, rerender } = render(<CreatureSprite speciesId="zenryu" size="xxl" animated />);
      await waitFor(() => expect(container.querySelector('img')?.getAttribute('src')).toBe('/dex-anim/zenryu.webp'));
      // without the prop (the party strip, the HUD) the still
      rerender(<CreatureSprite speciesId="zenryu" size="xxl" />);
      expect(container.querySelector('img')!.getAttribute('src')).toBe('/creatures/thumbs/zenryu_front.webp');
      // a still species stays still; a silhouette never moves
      rerender(<CreatureSprite speciesId="hyoryu" size="xxl" animated />);
      expect(container.querySelector('img')!.getAttribute('src')).toBe('/creatures/thumbs/hyoryu_front.webp');
      rerender(<CreatureSprite speciesId="zenryu" size="xxl" animated silhouette />);
      expect(container.querySelector('img')!.getAttribute('src')).toBe('/creatures/thumbs/zenryu_front.webp');
      // a form with its own animated thumb (zenryu's Majin form) shows that one
      rerender(<CreatureSprite speciesId="zenryu" form="majin" size="xxl" animated />);
      expect(container.querySelector('img')!.getAttribute('src')).toBe('/dex-anim/zenryu_majin.webp');
      // a form without one (hollowmane's Rage form) shows its own still
      rerender(<CreatureSprite speciesId="hollowmane" form="rage" size="xxl" animated />);
      expect(container.querySelector('img')!.getAttribute('src')).toBe('/creatures/thumbs/hollowmane_rage_front.webp');
      // the animated file fails: the still
      rerender(<CreatureSprite speciesId="sunjaw" size="xxl" animated />);
      const img = container.querySelector('img')!;
      expect(img.getAttribute('src')).toBe('/dex-anim/sunjaw.webp');
      fireEvent.error(img);
      expect(container.querySelector('img')!.getAttribute('src')).toBe('/creatures/thumbs/sunjaw_front.webp');
    });

    it.each([
      ['missing', () => ({ ok: false, json: async () => null })],
      ['not JSON', () => ({ ok: true, json: async () => Promise.reject(new SyntaxError('<!doctype')) })],
      ['not a list', () => ({ ok: true, json: async () => ({ zenryu: true }) })],
      ['unreachable', () => Promise.reject(new TypeError('network'))],
    ])('an index that is %s leaves every thumb a still', async (_name, answer) => {
      const CreatureSprite = await spriteWith(answer);
      const { container } = render(<CreatureSprite speciesId="zenryu" size="xxl" animated />);
      await waitFor(() => expect(container.querySelector('img')?.getAttribute('src')).toBe('/creatures/thumbs/zenryu_front.webp'));
      await new Promise((r) => setTimeout(r, 0));
      expect(container.querySelector('img')!.getAttribute('src')).toBe('/creatures/thumbs/zenryu_front.webp');
    });
  });
});
