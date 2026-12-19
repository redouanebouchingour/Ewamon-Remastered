// Ewa Utopia landmark (2026-12-19, content data/utopia.ts UTOPIA_LANDMARKS; rig: rigs/npc/ulm_drone_throne.mjs, static): a throne heaped from a thousand broken drones, its eyes still red
// An original design that nods to ultraze, the game's Ultron homage; nothing here is a copy of its source's look. 1 unit = 1 cm, origin = the
// centre of its footprint on the ground, its front towards -Y.
include <../lib.scad>

$fa = 10;
$fs = 3;
STEEL = [0.66, 0.68, 0.72, NOGLOW];
DARK = [0.22, 0.23, 0.26, NOGLOW];
RED = [1.0, 0.12, 0.08, GLOW];
// the heap: drone shells in rings, smaller as it rises
for (ring = [0 : 3]) for (k = [0 : 11 - ring * 2]) let(a = k * 360 / (12 - ring * 2) + ring * 17, r = 190 - ring * 42, z = 30 + ring * 55)
  translate([cos(a) * r, sin(a) * r * 0.7, z]) {
    color(STEEL) scale([38, 34, 30]) sphere(1, $fn = 20);
    color(RED) translate([0, -32, 4]) scale([9, 4, 5]) sphere(1, $fn = 12);
  }
// the seat and the jagged back of limbs
color(DARK) translate([0, 40, 200]) cube([220, 120, 40], center = true);
for (k = [-4 : 4]) color(k % 2 == 0 ? STEEL : DARK) translate([k * 26, 110, 200]) rotate([-8 + k * 2, k * 4, 0]) cylinder(h = 260 - abs(k) * 22, r1 = 16, r2 = 3, $fn = 8);
// the crown drone at the top, its eye open
translate([0, 110, 480]) { color(STEEL) scale([46, 40, 36]) sphere(1, $fn = 24); color(RED) translate([0, -38, 4]) scale([16, 6, 8]) sphere(1, $fn = 16); }
// arms of the throne
for (s = [-1, 1]) color(STEEL) translate([s * 120, 0, 230]) rotate([90, 0, 0]) cylinder(h = 140, r = 18, center = true, $fn = 16);
