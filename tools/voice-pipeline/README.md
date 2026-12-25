# @ewa/voice-pipeline

SPEC §40.4.9. Records the spoken lines of the cutscenes on this PC with a local model (Qwen3-TTS, offline) and packs them into
`packages/client/public/audio/voice/`. Without a recording the game shows the subtitle, so half a job is never broken.

```
pnpm voices                              # everything that is still missing: about 6 to 7 hours the first time, on an idle PC
pnpm voices --until 07:00                # the same, no new line after seven
pnpm voices --plan                       # what is left to do and how long it takes; starts nothing
pnpm voices --refs                       # only make the voices, and say where their reference clips are: listen before the long run
pnpm voices --only tam,the_ledger        # one voice, one scene (both work, comma separated)
pnpm voices --takes 3                    # 2 by default; lines that are settled are left alone
```

`node tools/voice-pipeline/record.mjs` is the same command. It needs 10 GB of free memory, and ffmpeg on the PATH. Stop it with
Ctrl+C, or cleanly between two lines with an empty file `STOP` in `output/`. Start it again and it goes on; the same command
also packs what there is.

Lines that were worded differently than before stand in `CHANGED-LINES.md`, one list, kept up to date in the commit that changes one.

## How it goes

1. `src/script.ts`: the lines of every scene; `spoken` is the text as a voice needs it (numbers and ellipses written out, no word changed).
2. `voices.json`: 21 invented voices. `synth.py design` makes one reference clip of each from its description; every line clones that clip.
3. `synth.py lines`: all lines once, then all lines a second time.
4. `src/check.ts`: a take fails on the length cap, over 1.2 s of silence, a cut-off end, clipping, its pace, or a pitch more than
   3.5 semitones from the reference. A line without a passing take is recorded once more with another seed.
5. `src/pack.ts`: the best take of each line, trimmed, -18 LUFS, Opus and AAC, and `voice.json`. Clips of lines that left the script go.
6. The report: pitch, pace and count per voice, and every line that still has no good take, with the reason.

## Where things are

The model and its Python: `EWA_VOICE_HOME` (default `~/ewamon-voice`). Never upgrade anything in its `.venv`: Windows blocks newer builds.
This tool writes only in `output/cutscenes/` there: `refs/`, `takes/`, `accepted.json`, `report.{json,txt}`, `runs.jsonl`.

- A take you like better: put its file name behind the line's key in `accepted.json` and run the command again.
- A line that keeps failing: `--takes 4` gives it new seeds. A voice you do not like: change its description or `seed` in
  `voices.json`; its reference and all its lines are then made anew.
- A changed line is a new key: only that line is recorded.
