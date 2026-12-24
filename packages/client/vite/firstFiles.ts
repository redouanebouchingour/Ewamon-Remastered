/**
 * What the page asks for before the scripts that need it have run: without it the browser learns of each file only when the one
 * before it has arrived and run (page, entry, screen, world).
 * - The latin fonts (§20.2.2) get a preload; in a build they go through Vite, so their address names their content.
 * - `index.html`'s `<script type="application/json" id="ewa-files">` gets the build's own names: `landing` (the front page) and
 *   `game` (everything `/play` imports). The page asks for the list it is about to need, the sign-up form for `game` while it is
 *   filled in (`src/app/gamePrefetch.ts`). Empty in the dev server.
 */
import { existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import type { HtmlTagDescriptor, Plugin, Rollup } from 'vite';

/** what `index.html` holds until a build fills it in */
const NONE = '{"landing":[],"game":[]}';
const LANDING = ['src/screens/LandingPage.tsx'];
// largest first: they are asked for in this order
const GAME = ['src/scene/World3D.ts', 'src/app/PlayShell.tsx', 'src/app/CanvasHost.tsx', 'src/app/loaders.ts'];

/** The files of the chunks that hold `modules` and of all they import statically, without what the entry brings already. */
export function filesFor(bundle: Rollup.OutputBundle, modules: readonly string[]): string[] {
  const chunks = Object.values(bundle).filter((c): c is Rollup.OutputChunk => c.type === 'chunk');
  const closure = (names: readonly string[], seen: Set<string>): Set<string> => {
    for (const n of names) {
      const c = bundle[n];
      if (seen.has(n) || c?.type !== 'chunk') continue;
      seen.add(n);
      closure(c.imports, seen);
    }
    return seen;
  };
  const shell = closure(chunks.filter((c) => c.isEntry).map((c) => c.fileName), new Set());
  const out = new Set<string>();
  for (const m of modules) {
    const own = chunks.find((c) => c.moduleIds.some((id) => id.replaceAll('\\', '/').endsWith(`/${m}`)));
    if (own === undefined) throw new Error(`firstFiles: no chunk holds ${m}`);
    for (const n of closure([own.fileName], new Set())) {
      if (shell.has(n)) continue;
      out.add(`/${n}`);
      for (const css of (bundle[n] as Rollup.OutputChunk).viteMetadata?.importedCss ?? []) out.add(`/${css}`);
    }
  }
  return [...out];
}

export function firstFiles(): Plugin {
  let fonts = '';
  let build = false;
  return {
    name: 'ewa:first-files',
    enforce: 'pre',
    configResolved(c) {
      fonts = resolve(c.publicDir, 'fonts');
      build = c.command === 'build';
    },
    // the same files by their path on disk: Vite then hashes them like any asset
    transform(code, id) {
      return build && id.replaceAll('\\', '/').endsWith('/src/ui/fonts.css') ? { code: code.replaceAll("url('/fonts/", "url('../../public/fonts/"), map: null } : null;
    },
    transformIndexHtml: {
      order: 'post',
      handler(html, { bundle }) {
        const latin = (existsSync(fonts) ? readdirSync(fonts) : []).filter((f) => f.endsWith('.woff2') && !f.includes('-latin-ext')).sort();
        const built = (f: string): string => Object.values(bundle ?? {}).find((a) => a.type === 'asset' && a.names.includes(f))?.fileName ?? `fonts/${encodeURIComponent(f)}`;
        const tags: HtmlTagDescriptor[] = latin.map((f) => ({
          tag: 'link',
          attrs: { rel: 'preload', as: 'font', type: 'font/woff2', href: `/${built(f)}`, crossorigin: '' },
          injectTo: 'head',
        }));
        if (bundle === undefined || !html.includes(NONE)) return { html, tags };
        return { html: html.replace(NONE, JSON.stringify({ landing: filesFor(bundle, LANDING), game: filesFor(bundle, GAME) })), tags };
      },
    },
  };
}
