/**
 * Where a folder of `public/` is served. A build gives the files an address that names their content (`vite/publicAssets.ts`) and
 * compiles the table in; the dev server and the tests have none and serve them where they lie.
 */
declare const __EWA_PUBLIC__: Readonly<Record<string, string>>;

const DIRS: Readonly<Record<string, string>> = typeof __EWA_PUBLIC__ === 'undefined' ? {} : __EWA_PUBLIC__;

/** `dir`: a folder with both slashes (`/items/`), one of `vite/publicAssets.ts` `FAMILIES`. */
export const publicDir = (dir: `/${string}/`): string => DIRS[dir] ?? dir;
