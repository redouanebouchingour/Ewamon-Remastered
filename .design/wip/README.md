# Unfinished work saved as patches (2026-12-11)

On 2026-12-11 at 09:34 a git command with `--autostash` moved every uncommitted change in the checkout into an
autostash (commit `2a7750fb`, still `stash@{0}`). Two sessions had unfinished work in it and had stopped before
they could restore it. Their work is kept here so it is not lost; neither patch is applied, and neither is verified.

- `m3-audit-art.patch`: the M3 render audit's last three agents (audit items "surfaces and road", "prop and
  foliage geometry", "lantern shadows"): `lighting/layout.ts`, `lighting/rig.ts`, the new `lighting/lanternShadow.ts`,
  the grove and vesper surface recipes, the nature and props generators, render IMPLEMENTATION-NOTES. Unfinished:
  `lanternShadow.ts` does not typecheck (TS2554 at two call sites), and the layout.ts and IMPLEMENTATION-NOTES hunks
  conflict with HEAD (the smoothness round changed them since). Apply with `git apply -3` and resolve.
- `progression-walk.patch`: the progression-walk session's walker and fixture changes (`walker.ts`,
  `progression.ts`, the act tests, a partly re-recorded `fixtures/progression/act1.json`). The Act I re-record was cut
  off mid-run, so the fixture is not complete. Applies cleanly to HEAD.

The island-mip pass from the same autostash (`tools/sprite-pipeline/src/mips.ts`, audit M2-sprite-edge-6) was
committed with the mythic forms' atlas, which was built with it.
