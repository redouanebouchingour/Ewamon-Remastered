/**
 * `--bytes`: the §40.6 budget roll-up over `packages/client/public/`. Reads the five manifests' totals
 * (`creatures`/`models`/`materials` `totalBytes`, `people/people.json` and `scene-models/index.json` summed over their models plus the manifest itself,
 * `audio/manifest.json` summed over its clip `bytes`, plus what `audio/voice/` weighs, which that manifest does not list) and also measures every directory on disk; the larger of the two is
 * held to the ceiling, so neither a stale manifest nor stray files can pass under it. Licences must travel (§40.0.2 rule 6,
 * non-negotiable 10).
 *
 * `creatures/anim/` held the moving 2D flipbooks until 2026-12-22 (the still sprites stay): the folder coming back is an
 * error, whatever its size.
 *
 * MB in §40.6 is MiB: the table itself writes 35 MB as 36 700 160 B (and §50.2.2 700 MB as 734 003 200 B).
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const MiB = 1024 * 1024;

/** §40.6 ceilings, bytes. */
export const CEILINGS = Object.freeze({
  creatures: 59_768_832, // 57 MiB since 2026-12-27 (Voltaura is back); 56 MiB from 2026-12-11 (the mythic band forms); 55 MiB from 2026-12-10 (the ink-brush weasel line); 54 MiB from 2026-12-09 (the thunder-drum oni line); 53 MiB from 2026-10-27 (kykaiser_tenjin); 52 MiB from 2026-10-26 (the 34 type-gap species); 44 MiB from 2026-10-25 (the Elemutt line and ravatar's five relic forms); 41 MiB from 2026-10-24 (cryptorb, ultraze, vysion); 40 MiB from 2026-10-13 (hyoryu + its Majin form); 39.25 MiB from 2026-10-11 (Majin / Tenjin forms); 36 700 160 (35 MiB) before
  models: 12 * MiB,
  people: 24 * MiB, // since 2026-12-23 (the sculpted people of tools/creature-models, which replaced the KayKit set of models/)
  'scene-models': 1.5 * MiB, // since 2026-12-23 (the cutscene set pieces, tools/creature-models/src/scene-build.mjs)
  materials: 90 * MiB,
  audio: 112 * MiB, // since 2026-12-23 (the recorded lines of audio/voice/, tools/voice-pipeline); 80 MiB before, still the share of music and sound
  misc: 2 * MiB,
  total: 320 * MiB, // since 2026-12-10 (the 3D creature bodies, dex-anim, npc-models, items, trainers and signature portraits have no line of their own: 52.2 MB); 243 MiB from 2026-10-06; 219 MiB before
});

/** Directories under `public/` that were retired and must not return. */
export const RETIRED_DIRS: readonly string[] = ['creatures/anim'];

/** `basis/ + icons/ + fonts/ + keyart/` share one line of §40.6. */
export const MISC_DIRS: readonly string[] = ['basis', 'icons', 'fonts', 'keyart'];

/** §40.0.2 rule 6: these files must exist under `public/`. */
export const LICENCES: readonly string[] = ['models/CREDITS.txt', 'icons/TABLER-LICENSE.txt'];

type ManifestDir = 'creatures' | 'models' | 'people' | 'scene-models' | 'materials' | 'audio';
const MANIFESTS: Readonly<Record<ManifestDir, string>> = {
  creatures: 'creatures/creatures.manifest.json',
  models: 'models/models.manifest.json',
  people: 'people/people.json',
  'scene-models': 'scene-models/index.json',
  materials: 'materials/materials.manifest.json',
  audio: 'audio/manifest.json',
};
/** Directories whose manifest is optional today: the audio pipeline has not run (OQ-6, audio bible unwritten). */
export const OPTIONAL_MANIFESTS: ReadonlySet<ManifestDir> = new Set<ManifestDir>(['audio']);

export interface BytesLine {
  readonly line: string;
  readonly ceiling: number;
  /** Manifest total, or null when the line has no manifest / the manifest is absent. */
  readonly manifestBytes: number | null;
  readonly diskBytes: number;
  /** max(manifestBytes, diskBytes) — the number held to the ceiling. */
  readonly bytes: number;
  readonly ok: boolean;
  readonly note: string | null;
}

export interface BytesReport {
  readonly version: 1;
  readonly publicDir: string;
  readonly lines: readonly BytesLine[];
  readonly missingLicences: readonly string[];
  readonly errors: readonly string[];
  readonly warnings: readonly string[];
  readonly ok: boolean;
}

export function dirBytes(dir: string): number {
  if (!existsSync(dir)) return 0;
  let n = 0;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) n += dirBytes(p);
    else if (e.isFile()) n += statSync(p).size;
  }
  return n;
}

/** Σ `bytes` over every `AudioClipRef` in a §20.7.4 `AudioManifest` (themes' stems, sfx clips, ambience). */
export function audioManifestBytes(m: unknown): number {
  let n = 0;
  const clip = (c: unknown): void => {
    if (c && typeof c === 'object' && typeof (c as { bytes?: unknown }).bytes === 'number') n += (c as { bytes: number }).bytes;
  };
  const o = (m ?? {}) as { themes?: Record<string, { stems?: Record<string, unknown> }>; sfx?: Record<string, { clips?: unknown[] }>; ambience?: Record<string, unknown> };
  for (const t of Object.values(o.themes ?? {})) for (const s of Object.values(t.stems ?? {})) clip(s);
  for (const s of Object.values(o.sfx ?? {})) for (const c of s.clips ?? []) clip(c);
  for (const a of Object.values(o.ambience ?? {})) clip(a);
  return n;
}

/** Σ `bytes` over `models` of `people/people.json` or `scene-models/index.json`; null when there is no `models` record of entries with numeric bytes. */
export function peopleManifestBytes(m: unknown): number | null {
  const models = (m as { models?: unknown } | null)?.models;
  if (!models || typeof models !== 'object') return null;
  let n = 0;
  for (const e of Object.values(models)) {
    const b = (e as { bytes?: unknown } | null)?.bytes;
    if (typeof b !== 'number') return null;
    n += b;
  }
  return n;
}

function manifestTotal(publicDir: string, dir: ManifestDir, errors: string[]): number | null {
  const f = join(publicDir, MANIFESTS[dir]);
  if (!existsSync(f)) return null;
  let j: unknown;
  try {
    j = JSON.parse(readFileSync(f, 'utf8'));
  } catch (e) {
    errors.push(`${MANIFESTS[dir]}: not JSON (${(e as Error).message})`);
    return null;
  }
  if (dir === 'audio') return audioManifestBytes(j) + dirBytes(join(publicDir, 'audio', 'voice'));
  if (dir === 'people' || dir === 'scene-models') {
    const n = peopleManifestBytes(j);
    if (n === null) errors.push(`${MANIFESTS[dir]}: no numeric bytes per model`);
    return n === null ? null : n + statSync(f).size;
  }
  const t = (j as { totalBytes?: unknown }).totalBytes;
  if (typeof t !== 'number') {
    errors.push(`${MANIFESTS[dir]}: no numeric totalBytes`);
    return null;
  }
  return t;
}

export function runBytes(publicDir: string): BytesReport {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (!existsSync(publicDir)) {
    return { version: 1, publicDir, lines: [], missingLicences: [...LICENCES], errors: [`public dir not found: ${publicDir}`], warnings, ok: false };
  }
  const lines: BytesLine[] = [];
  for (const dir of ['creatures', 'models', 'people', 'scene-models', 'materials', 'audio'] as const) {
    const manifestBytes = manifestTotal(publicDir, dir, errors);
    const diskBytes = dirBytes(join(publicDir, dir));
    let note: string | null = null;
    if (manifestBytes === null) {
      if (OPTIONAL_MANIFESTS.has(dir)) {
        note = `${MANIFESTS[dir]} absent (pipeline not run); disk bytes only`;
        warnings.push(`${dir}: ${note}`);
      } else {
        errors.push(`${dir}: ${MANIFESTS[dir]} missing — run the pipeline that owns it`);
        note = 'manifest missing';
      }
    }
    const bytes = Math.max(manifestBytes ?? 0, diskBytes);
    const ceiling = CEILINGS[dir];
    lines.push({ line: `${dir}/`, ceiling, manifestBytes, diskBytes, bytes, ok: bytes <= ceiling && note !== 'manifest missing', note });
  }
  const misc = MISC_DIRS.reduce((s, d) => s + dirBytes(join(publicDir, d)), 0);
  lines.push({ line: `${MISC_DIRS.map((d) => `${d}/`).join(' + ')}`, ceiling: CEILINGS.misc, manifestBytes: null, diskBytes: misc, bytes: misc, ok: misc <= CEILINGS.misc, note: null });
  // total = Σ lines (each already max(manifest, disk)) + whatever sits under public/ outside every line's directory.
  const total = dirBytes(publicDir);
  const covered = lines.reduce((s, l) => s + l.diskBytes, 0);
  const uncovered = Math.max(0, total - covered);
  const totalBytes = lines.reduce((s, l) => s + l.bytes, 0) + uncovered;
  lines.push({ line: 'total public/', ceiling: CEILINGS.total, manifestBytes: null, diskBytes: total, bytes: totalBytes, ok: totalBytes <= CEILINGS.total, note: uncovered ? `${uncovered} B outside the listed directories` : null });
  for (const d of RETIRED_DIRS) if (existsSync(join(publicDir, d))) errors.push(`${d}/: retired 2026-12-22 (the moving 2D flipbooks), must not ship`);
  const missingLicences = LICENCES.filter((f) => !existsSync(join(publicDir, f)));
  for (const f of missingLicences) errors.push(`licence missing: public/${f} (SPEC §40.0.2 rule 6)`);
  const ok = errors.length === 0 && lines.every((l) => l.ok);
  return { version: 1, publicDir, lines, missingLicences, errors, warnings, ok };
}
