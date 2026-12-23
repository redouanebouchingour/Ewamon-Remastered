# @ewa/model-pipeline

SPEC §40.2. Turns the 4 legendary GLBs in `assets-src/models/legendaries/` (git-ignored raw sources) into
meshopt-compressed GLBs, KTX2 textures and `models.manifest.json` (version 3) under `packages/client/public/models/`
(committed, 5.4 MB).

> **Retired 2026-12-23: the KayKit character set** (15 shapes, 5 accessories, the shared clips, the look atlas). Every
> person of the game is a sculpted model of `tools/creature-models` now: how to make one is in
> `tools/creature-models/SCULPTING.md`, the export to `packages/client/public/people/` in
> `tools/creature-models/src/people.mjs`.

```
pnpm models                     # = pnpm --filter @ewa/model-pipeline run build
pnpm --filter @ewa/model-pipeline run build -- --force   # ignore the cache (entries are rewritten)
pnpm --filter @ewa/model-pipeline run build -- --webp    # force the §40.2.4 WebP fallback
```

A rerun over unchanged inputs takes a few seconds and reports `4 inputs, 4 cache hits`. In a cold run Basis UASTC encoding
of the textures dominates (about 90 s).

## What it does

1. **Licences first** (§40.0.2 rule 6): `assets-src/licenses/TABLER-LICENSE.txt` → `public/icons/TABLER-LICENSE.txt`;
   missing → exit 1 before any work. `public/models/CREDITS.txt` is written from `creditsText` (the legendaries are
   project-owned).
2. **Sources** (`src/sets.ts`): `legendaries/{lumyth,noxmyth,voidraxis,zenryu}.glb`. A missing id fails the build.
3. **Legendaries** (`src/prepare.ts`, §40.2.3): 1 mesh / 1 skin / 1 clip, `Animation` → `idle`; textures classified
   by material slot; LOD1 by skinned simplification.
4. **Sequence** (`src/transform.ts`, §40.2.2): `dedup → flatten → join → prune → resample(1e-4) → weld →
   [simplify, LOD1] → reorder → quantize(14/10/12/8/8/12) → sparse → EXT_meshopt_compression (medium)`.
5. **Output** (`src/build.ts`): GLBs, textures, `CREDITS.txt`, `models.manifest.json`; stale files under
   `public/models/` are removed; `qa/qa-report.json` records sizes, triangle counts, LOD1 error and texture
   tiers.

## Output

```
packages/client/public/models/
├─ legendaries/<id>.glb, <id>.lod1.glb, <id>.{basecolor,normal,orm}.<hash8>.ktx2
├─ CREDITS.txt
└─ models.manifest.json                        (version 3)
```

`ModelsManifest` v3 (`src/manifest.ts`) is `legendaries` (`ModelEntry`, §40.2.5) and `totalBytes`; version 2 also had the
`characters` and `looks` of the KayKit set. Every `url` is relative to `public/models/`; load as
`/models/${url}?v=${hash.slice(0, 8)}`.

### Sizes (targets are §40.2.6, MB = MiB)

| | Target | Now |
|---|---|---|
| legendary LOD0 (GLB + KTX2) | ≤ 1 258 291 B | lumyth 1 155 587 · noxmyth 1 139 569 · voidraxis 1 177 820 · zenryu 1 215 884 |
| legendary LOD1 GLB | ≤ 471 859 B | 220 080 · 230 940 · 220 492 · 247 552 (10 435–10 493 tris) |
| 4 legendaries (LOD0 + LOD1) | ≤ 6 815 744 B | 5 607 924 |
| `public/models/` | ≤ 12 582 912 B | 5 610 041 |

## Tests

`pnpm exec vitest run tools/model-pipeline`

- `budget.test.ts`: every §40.2.6 / §50.4.8 number over the committed tree, meshopt/quantization extensions,
  KTX2 container facts (UASTC, zstd, full mips), the one `idle` clip, licences, no stale files, and the round trip (a
  legendary LOD0 + LOD1 load back with the meshopt decoder).
- `determinism.test.ts`: two runs byte-identical (skinned fixture, a real legendary LOD0 / LOD1, the KTX2 encoder); a
  rerun is `cacheHits === inputs` and reproduces the committed bytes.
- `prepare.test.ts`, `io.test.ts`: legendary rules, rest-track pruning, GLB packing, source validation.

Tests that need `assets-src/models` skip when the (git-ignored) sources are absent. `dev/peek.ts` prints the
structure of a GLB (materials, node tree, clips).

Deviations from the SPEC: `IMPLEMENTATION-NOTES.md`.
