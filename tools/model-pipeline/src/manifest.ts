/**
 * `models.manifest.json`, version 3 (2026-12-23): the legendaries only. Version 2 (SPEC §40.2.5) also carried the KayKit
 * `characters` and `looks`; the people are in `public/people/people.json` now (`tools/creature-models/src/people.mjs`).
 *
 * Conventions this tool fixes (IMPLEMENTATION-NOTES M9):
 *  - every `url` is relative to `public/models/` (`legendaries/lumyth.glb`), the manifest's own directory; the client
 *    prefixes `/models/` and appends `?v=<hash8>` (§40.2.6) from `hash`.
 *  - `bytes` is the LOD0 GLB **plus the external KTX2 textures it references**; the LOD1 GLB is not in `bytes`.
 *  - `clips` sorted by name; `triangles` is LOD0's.
 *  - `totalBytes` is every file under `public/models/`, this manifest included (solved to a fixed point).
 */

export interface ModelEntry {
  readonly url: string; readonly lod1: string | null;
  readonly bytes: number; readonly triangles: number; readonly clips: readonly string[];
  readonly textures: 'ktx2' | 'webp' | 'none'; readonly bounds: { readonly min: [number, number, number]; readonly max: [number, number, number] };
  readonly hash: string;                                     // sha256 of the written GLB
}
export interface ModelsManifest {
  readonly version: 3;
  readonly legendaries: Readonly<Record<'lumyth' | 'noxmyth' | 'voidraxis' | 'zenryu', ModelEntry>>;
  readonly totalBytes: number;
}

export const MANIFEST_FILE = 'models.manifest.json';
