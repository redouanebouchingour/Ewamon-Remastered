// Ewa Utopia landmark (2026-12-19, content data/utopia.ts UTOPIA_LANDMARKS; rig: rigs/npc/ulm_blindfold_watcher.mjs, static): a tall statue of a watcher with a blindfold and wild white hair, one hand raised to a hovering void
// An original design that nods to hollowolf, the game's Gojo homage; nothing here is a copy of its source's look. 1 unit = 1 cm, origin = the
// centre of its footprint on the ground, its front towards -Y.
include <../lib.scad>

$fa = 10;
$fs = 3;
STONE = [0.82, 0.82, 0.86, NOGLOW];
HAIR = [0.97, 0.97, 1.0, NOGLOW];
BAND = [0.08, 0.08, 0.1, NOGLOW];
COAT = [0.18, 0.19, 0.25, NOGLOW];
VOID = [0.55, 0.3, 1.0, GLOW];
color(STONE) cylinder(h = 40, r = 90, $fn = 32);
// the figure
color(COAT) translate([0, 0, 40]) cylinder(h = 220, r1 = 55, r2 = 40, $fn = 24);
color(COAT) translate([0, 0, 260]) scale([60, 40, 40]) sphere(1, $fn = 24);
color(STONE) translate([0, 0, 300]) cylinder(h = 30, r = 16, $fn = 16);
translate([0, 0, 360]) {
  color(STONE) scale([34, 32, 40]) sphere(1, $fn = 24);
  color(BAND) translate([0, -4, 8]) scale([36, 34, 9]) sphere(1, $fn = 24);
  for (k = [0 : 11]) let(a = k * 30) color(HAIR) translate([cos(a) * 20, sin(a) * 18, 30]) rotate([sin(a) * 40, -cos(a) * 40, 0]) cylinder(h = 50, r1 = 12, r2 = 1, $fn = 8);
}
// the raised hand and the void it holds
color(COAT) translate([40, -20, 270]) rotate([0, 50, -20]) cylinder(h = 120, r1 = 14, r2 = 10, $fn = 12);
color(STONE) translate([130, -60, 350]) sphere(r = 12, $fn = 12);
color(VOID) translate([150, -110, 380]) sphere(r = 34, $fn = 32);
