/**
 * The files under `public/` that the game loads (atlases, models, materials, sound, pictures), given an address that names their
 * content, at build time: a changed file is a new address, so a browser may keep every one of them for a year and still never
 * shows an old atlas under new code (IMPLEMENTATION-NOTES "What a visit downloads"). They move under `/assets/`, which the web
 * server already serves as immutable. The dev server and the tests keep the plain `public/` addresses.
 *
 * Two kinds of family:
 * - with a manifest (`creatures.manifest.json`, `index.json`, …): every file the manifest names becomes `<name>.<hash>.<ext>`, the
 *   manifest is rewritten to those names and gets an address by its own content. One changed atlas costs a player one atlas;
 * - without one (`items/`, `trainers/`, …: the code builds the names): the folder moves as a whole to `<folder>/<hash>/`.
 *
 * The code reads the folders' addresses from `__EWA_PUBLIC__` (`src/data/publicUrl.ts`), compiled in: code and files always belong
 * together. A file no manifest names, and what `stay` holds back (addresses other sites know), keeps its public address.
 */
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { posix, resolve } from 'node:path';
import type { Plugin } from 'vite';

export interface Family {
  /** the folder under `public/` */
  readonly dir: string;
  /** the JSON in it that names its files */
  readonly manifest?: string;
  /** files (relative to `dir`) that keep their address */
  readonly stay?: RegExp;
}

/** A folder inside another family's comes before it. */
export const FAMILIES: readonly Family[] = [
  { dir: 'creatures/thumbs' },
  { dir: 'creatures', manifest: 'creatures.manifest.json' },
  { dir: 'materials', manifest: 'materials.manifest.json' },
  { dir: 'creature-models', manifest: 'index.json' },
  { dir: 'npc-models', manifest: 'index.json' },
  { dir: 'scene-models', manifest: 'index.json' },
  { dir: 'people', manifest: 'people.json' },
  { dir: 'audio/voice', manifest: 'voice.json' },
  { dir: 'audio', manifest: 'manifest.json' },
  { dir: 'dex-anim' },
  { dir: 'items' },
  { dir: 'trainers' },
  { dir: 'signature' },
  { dir: 'basis', stay: /\.md$/ },
  // the trailer is put on the server by hand, at the address the landing page asks for
  { dir: 'landing', stay: /^trailer\./ },
  // the share card: other sites keep its address
  { dir: 'keyart', stay: /^og\./ },
];

export interface PublicPlan {
  /** public folder (`/items/`) to its built address (`/assets/items/<hash>/`): what the code is compiled with */
  readonly dirs: Readonly<Record<string, string>>;
  /** public file (`items/potion.webp`) to its place in the build (`assets/items/<hash>/potion.webp`) */
  readonly moves: ReadonlyMap<string, string>;
  /** rewritten manifests: place in the build to contents; the public file it replaces is in `moves` */
  readonly manifests: ReadonlyMap<string, string>;
}

const hashOf = (data: Buffer | string): string => createHash('sha256').update(data).digest('hex').slice(0, 10);

function filesIn(root: string, dir: string): string[] {
  const at = resolve(root, dir);
  if (!existsSync(at)) return [];
  return readdirSync(at, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => posix.join(dir, resolve(e.parentPath, e.name).slice(at.length + 1).replaceAll('\\', '/')))
    .sort();
}

/** Where everything goes (reads and hashes the files, writes nothing). */
export function planPublic(publicDir: string, families: readonly Family[] = FAMILIES): PublicPlan {
  const dirs: Record<string, string> = {};
  const moves = new Map<string, string>();
  const manifests = new Map<string, string>();
  for (const f of families) {
    if (f.manifest === undefined) {
      const files = filesIn(publicDir, f.dir).filter((p) => f.stay?.test(p.slice(f.dir.length + 1)) !== true);
      if (files.length === 0) continue;
      const to = `assets/${f.dir}/${hashOf(files.map((p) => `${p} ${hashOf(readFileSync(resolve(publicDir, p)))}`).join('\n'))}`;
      for (const p of files) moves.set(p, `${to}${p.slice(f.dir.length)}`);
      dirs[`/${f.dir}/`] = `/${to}/`;
      continue;
    }
    const source = posix.join(f.dir, f.manifest);
    if (!existsSync(resolve(publicDir, source))) continue;
    /** the built address of a file the manifest names, or null for any other string */
    const place = (ref: string): string | null => {
      const path = ref.replace(/\?.*$/, '');
      if (!/\.[a-z0-9]+$/i.test(path)) return null;
      const file = path.startsWith('/') ? path.slice(1) : posix.join(f.dir, path);
      const known = moves.get(file);
      if (known !== undefined) return known;
      if (!file.startsWith(`${f.dir}/`) || file === source || !existsSync(resolve(publicDir, file))) return null;
      const to = `assets/${file.replace(/(\.[^./]+)$/, `.${hashOf(readFileSync(resolve(publicDir, file)))}$1`)}`;
      moves.set(file, to);
      return to;
    };
    // a relative name stays relative (to the manifest's own folder, one level down), an absolute one absolute
    const walk = (v: unknown): unknown => {
      if (typeof v === 'string') {
        const to = place(v);
        return to === null ? v : v.startsWith('/') ? `/${to}` : posix.relative(`assets/${f.dir}/_`, to);
      }
      if (Array.isArray(v)) return v.map(walk);
      if (typeof v === 'object' && v !== null) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]));
      return v;
    };
    const text = JSON.stringify(walk(JSON.parse(readFileSync(resolve(publicDir, source), 'utf8'))));
    const to = `assets/${f.dir}/${hashOf(text)}`;
    moves.set(source, `${to}/${f.manifest}`);
    manifests.set(`${to}/${f.manifest}`, text);
    dirs[`/${f.dir}/`] = `/${to}/`;
  }
  return { dirs, moves, manifests };
}

/** Puts the plan into a build that holds a copy of `public/`. */
export function applyPlan(plan: PublicPlan, publicDir: string, outDir: string): void {
  for (const [from, to] of plan.moves) {
    const target = resolve(outDir, to);
    mkdirSync(resolve(target, '..'), { recursive: true });
    const text = plan.manifests.get(to);
    const copy = resolve(outDir, from);
    if (text !== undefined) {
      writeFileSync(target, text);
      rmSync(copy, { force: true });
    } else if (existsSync(copy)) renameSync(copy, target);
    else copyFileSync(resolve(publicDir, from), target);
  }
  const prune = (dir: string): boolean => {
    const left = readdirSync(dir, { withFileTypes: true }).filter((e) => !e.isDirectory() || !prune(resolve(dir, e.name)));
    if (left.length > 0) return false;
    rmSync(dir, { recursive: true });
    return true;
  };
  for (const top of new Set([...plan.moves.keys()].map((p) => p.split('/')[0]!))) if (existsSync(resolve(outDir, top))) prune(resolve(outDir, top));
}

export function publicAssets(): Plugin {
  let plan: PublicPlan | null = null;
  let publicDir = '';
  return {
    name: 'ewa:public-assets',
    apply: 'build',
    config(c) {
      if (c.build?.copyPublicDir === false) return;   // a test build, served beside `public/` as it is
      publicDir = resolve(c.root ?? process.cwd(), 'public');
      plan = planPublic(publicDir);
      return { define: { __EWA_PUBLIC__: JSON.stringify(plan.dirs) } };
    },
    writeBundle(o) {
      if (plan !== null && o.dir !== undefined) applyPlan(plan, publicDir, o.dir);
    },
    // index.html asks for the landing page's picture before any script runs
    transformIndexHtml: (html) => (plan === null ? html : html.replaceAll('/landing/hero', `${plan.dirs['/landing/'] ?? '/landing/'}hero`)),
  };
}
