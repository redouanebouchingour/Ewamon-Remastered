// Ewa Utopia landmark (2026-12-19, content data/utopia.ts UTOPIA_LANDMARKS; rig: rigs/npc/ulm_kapsalon_scooter.mjs, static): a delivery scooter on its side, its thermal box open, a kapsalon tray spilled, the team's logo on a wall
// An original design that nods to Team Ewamon 2022 (the HQ's own scooter); nothing here is a copy of its source's look. 1 unit = 1 cm, origin = the
// centre of its footprint on the ground, its front towards -Y.
include <../lib.scad>

$fa = 10;
$fs = 3;
include <_ewa_screens.scad>
RED = [0.85, 0.12, 0.1, NOGLOW];
TYRE = [0.07, 0.07, 0.08, NOGLOW];
BOX = [0.95, 0.55, 0.1, NOGLOW];
FOIL = [0.8, 0.8, 0.82, NOGLOW];
FRIES = [0.98, 0.82, 0.35, NOGLOW];
MEAT = [0.6, 0.35, 0.2, NOGLOW];
CHEESE = [0.98, 0.9, 0.5, NOGLOW];
WALL = [0.6, 0.55, 0.5, NOGLOW];
// the scooter, fallen on its right
translate([0, 0, 30]) rotate([0, 80, 15]) {
  color(RED) scale([30, 60, 26]) sphere(1, $fn = 20);
  for (y = [-60, 60]) color(TYRE) translate([0, y, -18]) rotate([0, 90, 0]) cylinder(h = 10, r = 22, center = true, $fn = 20);
  color(RED) translate([0, -60, 30]) cylinder(h = 60, r = 4, $fn = 8);
}
// the thermal box, its lid open
color(BOX) translate([70, 40, 0]) cube([50, 50, 46]);
color(BOX) translate([70, 90, 46]) rotate([70, 0, 0]) cube([50, 50, 4]);
// the spilled kapsalon
translate([40, -60, 2]) { color(FOIL) cube([40, 28, 4]); color(FRIES) translate([4, 4, 4]) cube([32, 20, 3]); color(MEAT) translate([8, 6, 7]) cube([24, 16, 3]); color(CHEESE) translate([10, 8, 10]) cube([20, 12, 2]); }
// the wall with the logo
color(WALL) translate([-140, 120, 0]) cube([200, 20, 160]);
translate([-90, 118, 50]) rotate([90, 0, 0]) scale([2.6, 2.6, 1]) ewa_logo(2, NOGLOW);
