# CC0 audio build helpers (Phase E4)

Copies of the helper scripts used to turn the approved CC0 downloads (`assets-src/audio/cc0/`, gitignored — url,
sha256 and licence evidence per file in `assets-src/audio/cc0/DOWNLOADS.json`) into `.design/audio/sources.json`
and the premixed beds / layered sfx. Run them from `assets-src/audio/cc0/_tools/` (they expect that layout):

- `gen-sources.mjs` — generates `.design/audio/sources.json` (edit this, never the JSON by hand).
- `mix.py`: builds the premixes (ambience beds, the rift theme, layered and synthesised sound designs) with ffmpeg, numpy
  and scipy. The copy here and the one in `_tools/` are kept identical.
- `check.py`, run from here (numpy, scipy, ffmpeg): measures the shipped sound effects against what each should be;
  `--png DIR` draws them. Run it after every changed recipe: nobody could listen to these.
- `analyze.py`, `freeloop.py`, `seamcheck.py`, `onsets.py`, `durations.py`, `describe.py` — the tempo / loop-window /
  seam / onset analysis behind the loop choices.
- `cries.py` (with `cries-recipes.ts`), run from the root of the repo: renders the voices the client makes for every
  species (`packages/client/src/audio/cries.ts`) and measures them: level, size, temper, no two alike, lines, moods.
  `--write` puts the levels back into `cryTrim.ts`: run it after a new species, a changed height or a replaced recording.

Then `pnpm --filter @ewa/audio-pipeline ingest`, `credits`, and `process` (see `../IMPLEMENTATION-NOTES.md`,
"Phase E4 downloads", and `REBUILD.md` for the step list).
