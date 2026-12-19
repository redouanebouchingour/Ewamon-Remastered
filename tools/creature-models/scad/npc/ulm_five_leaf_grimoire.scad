// Ewa Utopia landmark (2026-12-19, content data/utopia.ts UTOPIA_LANDMARKS; rig: rigs/npc/ulm_five_leaf_grimoire.mjs, static): an old black grimoire lying open on a stone pedestal, a five-leaf clover on its cover
// An original design that nods to astaroth, the game's Black Clover homage; nothing here is a copy of its source's look. 1 unit = 1 cm, origin = the
// centre of its footprint on the ground, its front towards -Y.
include <../lib.scad>

$fa = 10;
$fs = 3;
STONE = [0.5, 0.48, 0.45, NOGLOW];
MOSS = [0.25, 0.42, 0.2, NOGLOW];
COVER = [0.1, 0.1, 0.12, NOGLOW];
PAGE = [0.88, 0.84, 0.7, NOGLOW];
CLOVER = [0.35, 0.95, 0.4, GLOW];
color(STONE) cylinder(h = 20, r = 60, $fn = 24);
color(STONE) cylinder(h = 110, r1 = 30, r2 = 24, $fn = 16);
color(MOSS) translate([0, 0, 20]) cylinder(h = 6, r = 58, $fn = 24);
color(STONE) translate([0, 0, 110]) rotate([20, 0, 0]) cube([90, 60, 10], center = true);
// the book, open
translate([0, 0, 122]) rotate([20, 0, 0]) {
  for (s = [-1, 1]) color(COVER) translate([s * 23, 0, 0]) rotate([0, s * -8, 0]) cube([46, 56, 4], center = true);
  for (s = [-1, 1]) color(PAGE) translate([s * 21, 0, 4]) rotate([0, s * -8, 0]) cube([40, 50, 4], center = true);
  // the clover, floating above the pages
  translate([0, 0, 30]) for (k = [0 : 4]) color(CLOVER) rotate([0, 0, k * 72]) translate([0, 9, 0]) scale([7, 10, 1.5]) sphere(1, $fn = 14);
}
