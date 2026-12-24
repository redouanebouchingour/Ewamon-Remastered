/**
 * The build's addresses for what lies in `public/` (`vite/publicAssets.ts`): a changed file has a new one, and so has the manifest
 * that names it, while its neighbours keep theirs; whatever has no new address stays where it was.
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, posix, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FAMILIES, applyPlan, planPublic } from '../vite/publicAssets';
import type { Family } from '../vite/publicAssets';

const PUBLIC = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'public');
const SOME: readonly Family[] = [
  { dir: 'creatures/thumbs' },
  { dir: 'creatures', manifest: 'm.json' },
  { dir: 'audio', manifest: 'm.json' },
  { dir: 'keyart', stay: /^og\./ },
  { dir: 'absent' },
];
const FILES: Readonly<Record<string, string>> = {
  'creatures/thumbs/a.webp': 'thumb a',
  'creatures/m.json': JSON.stringify({ atlas: { url: 'atlases/a.webp', mips: ['atlases/a.m1.webp'] }, id: 'a', thumb: 'thumbs/a.webp', source: 'front/a.png' }),
  'creatures/atlases/a.webp': 'atlas a',
  'creatures/atlases/a.m1.webp': 'atlas a, small',
  'audio/m.json': JSON.stringify({ url: '/audio/x.webm?v=1', hash: 'abc' }),
  'audio/x.webm': 'sound',
  'audio/CREDITS.txt': 'by',
  'keyart/og.jpg': 'card',
  'keyart/night.avif': 'night',
  'robots.txt': 'no',
};
let root: string;
const put = (dir: string, files: Readonly<Record<string, string>>): void => {
  for (const [p, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, dir, p)), { recursive: true });
    writeFileSync(join(root, dir, p), text);
  }
};
const read = (url: string): string => readFileSync(join(root, 'dist', url), 'utf8');

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'ewa-public-'));
  put('public', FILES);
  put('dist', FILES);
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe('the addresses of public files in a build', () => {
  it('leads from the compiled folder to every file, and leaves the rest where it was', () => {
    const plan = planPublic(join(root, 'public'), SOME);
    applyPlan(plan, join(root, 'public'), join(root, 'dist'));
    const creatures = plan.dirs['/creatures/']!;
    const m = JSON.parse(read(`${creatures}m.json`)) as { atlas: { url: string; mips: string[] }; id: string; thumb: string; source: string };
    expect(read(posix.join(creatures, m.atlas.url))).toBe('atlas a');
    expect(read(posix.join(creatures, m.atlas.mips[0]!))).toBe('atlas a, small');
    expect(read(posix.join(creatures, m.thumb))).toBe('thumb a');
    expect([m.id, m.source]).toEqual(['a', 'front/a.png']);
    expect(read(`${plan.dirs['/creatures/thumbs/']}a.webp`)).toBe('thumb a');
    const audio = JSON.parse(read(`${plan.dirs['/audio/']}m.json`)) as { url: string; hash: string };
    expect(audio.url).toMatch(/^\/assets\/audio\/x\.[0-9a-f]{10}\.webm$/);
    expect(read(audio.url)).toBe('sound');
    expect(read(`${plan.dirs['/keyart/']}night.avif`)).toBe('night');
    for (const p of ['keyart/og.jpg', 'audio/CREDITS.txt', 'robots.txt']) expect(read(p)).toBe(FILES[p]);
    for (const p of ['creatures', 'keyart/night.avif', 'audio/x.webm', 'audio/m.json']) expect(existsSync(join(root, 'dist', p)), p).toBe(false);
    for (const d of Object.values(plan.dirs)) expect(d).toMatch(/^\/assets\/.+\/$/);
  });

  it('a changed file changes its own address and its manifest\'s, no other', () => {
    const before = planPublic(join(root, 'public'), SOME);
    put('public', { 'creatures/atlases/a.webp': 'atlas A' });
    const after = planPublic(join(root, 'public'), SOME);
    const changed = [...after.moves].filter(([p, to]) => before.moves.get(p) !== to).map(([p]) => p);
    expect(changed.sort()).toEqual(['creatures/atlases/a.webp', 'creatures/m.json']);
    expect(after.dirs['/creatures/']).not.toBe(before.dirs['/creatures/']);
    expect(after.dirs['/audio/']).toBe(before.dirs['/audio/']);
  });

  it('every family is there', () => {
    for (const f of FAMILIES) if (f.dir !== 'audio/voice') expect(existsSync(join(PUBLIC, f.dir, f.manifest ?? '.')), f.dir).toBe(true);
  });
});
