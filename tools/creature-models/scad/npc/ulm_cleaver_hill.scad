// Ewa Utopia landmark (2026-12-19, content data/utopia.ts UTOPIA_LANDMARKS; rig: rigs/npc/ulm_cleaver_hill.mjs, static): a giant black cleaver of a blade driven into the hill, a white bone mask hung on its hilt
// An original design that nods to bankaiser and hollowmane, the game's Ichigo homages; nothing here is a copy of its source's look. 1 unit = 1 cm, origin = the
// centre of its footprint on the ground, its front towards -Y.
include <../lib.scad>

$fa = 10;
$fs = 3;
BLADE = [0.08, 0.08, 0.09, NOGLOW];
EDGE = [0.75, 0.78, 0.82, NOGLOW];
WRAP = [0.92, 0.9, 0.85, NOGLOW];
MASK = [0.97, 0.96, 0.92, NOGLOW];
STRIPE = [0.75, 0.1, 0.1, NOGLOW];
ROCK = [0.45, 0.42, 0.38, NOGLOW];
// the rubble round the wound in the hill
for (k = [0 : 7]) color(ROCK) translate([cos(k * 45) * 90, sin(k * 45) * 70, 10]) rotate([k * 13, k * 7, k * 30]) cube([60, 40, 30], center = true);
// the blade, leaning, sunk a third of its length
translate([0, 0, -60]) rotate([0, 14, 0]) {
  color(BLADE) translate([-40, -10, 0]) cube([80, 20, 520]);
  color(EDGE) translate([-46, -6, 0]) cube([8, 12, 520]);
  // the tip into the ground is hidden; the guard and the wrapped hilt
  color(BLADE) translate([-30, -14, 520]) cube([60, 28, 16]);
  color(WRAP) translate([0, 0, 536]) cylinder(h = 150, r = 14, $fn = 12);
  for (k = [0 : 5]) color(BLADE) translate([0, 0, 545 + k * 24]) rotate([0, 0, 30]) cylinder(h = 5, r = 15, $fn = 6);
  // the trailing cloth
  color(WRAP) translate([0, 0, 680]) rotate([0, 60, 20]) scale([10, 3, 90]) sphere(1, $fn = 12);
  // the mask on the hilt
  translate([0, -26, 600]) rotate([0, -14, 0]) {
    color(MASK) scale([46, 20, 58]) sphere(1, $fn = 28);
    for (s = [-1, 1]) color("black") translate([s * 18, -16, 10]) scale([11, 6, 8]) sphere(1, $fn = 12);
    color(STRIPE) translate([-20, -18, -40]) cube([6, 6, 70]);
    color(STRIPE) translate([14, -18, -40]) cube([6, 6, 70]);
    for (k = [-3 : 3]) color("black") translate([k * 8, -18, -36]) cube([3, 4, 12]);
  }
}
