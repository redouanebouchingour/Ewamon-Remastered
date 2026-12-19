// Ewa Utopia landmark (2026-12-19, content data/utopia.ts UTOPIA_LANDMARKS; rig: rigs/npc/ulm_skull_bunker.mjs, static): a concrete bunker behind sandbags, a white skull painted across its door
// An original design that nods to castlemaw, the game's Punisher homage; nothing here is a copy of its source's look. 1 unit = 1 cm, origin = the
// centre of its footprint on the ground, its front towards -Y.
include <../lib.scad>

$fa = 10;
$fs = 3;
CONC = [0.5, 0.5, 0.48, NOGLOW];
DARK = [0.2, 0.2, 0.2, NOGLOW];
BONE = [0.96, 0.96, 0.94, NOGLOW];
SAND = [0.68, 0.6, 0.42, NOGLOW];
color(CONC) translate([-220, -100, 0]) cube([440, 300, 220]);
color(CONC) translate([-240, -120, 220]) cube([480, 340, 30]);
color(DARK) translate([-60, -102, 0]) cube([120, 4, 170]);
// the skull on the door, wide and long-toothed
translate([0, -106, 110]) rotate([90, 0, 0]) {
  color(BONE) scale([70, 64, 2]) cylinder(h = 2, r = 1, $fn = 32);
  color(BONE) translate([-40, -120, 0]) cube([80, 70, 2]);
  for (s = [-1, 1]) color(DARK) translate([s * 26, 10, 1]) scale([18, 22, 2]) cylinder(h = 2, r = 1, $fn = 16);
  for (k = [-3 : 3]) color(DARK) translate([k * 11 - 2, -110, 1]) cube([4, 60, 2]);
}
// the sandbag wall in front
for (r = [0 : 2]) for (k = [-5 : 5]) color(SAND) translate([k * 42 + (r % 2) * 20, -220, 18 + r * 30]) scale([22, 14, 16]) sphere(1, $fn = 16);
