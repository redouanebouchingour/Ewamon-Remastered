// Ewa Utopia landmark (2026-12-19, content data/utopia.ts UTOPIA_LANDMARKS; rig: rigs/npc/ulm_gravity_pod.mjs, static): a round white training pod on stilts at the bottom of a perfect crater
// An original design that nods to zenryu, the game's Goku homage; nothing here is a copy of its source's look. 1 unit = 1 cm, origin = the
// centre of its footprint on the ground, its front towards -Y.
include <../lib.scad>

$fa = 10;
$fs = 3;
WHITE = [0.94, 0.94, 0.9, NOGLOW];
TRIM = [0.95, 0.55, 0.12, NOGLOW];
GLASS = [0.35, 0.7, 0.95, GLOW];
IRON = [0.3, 0.31, 0.34, NOGLOW];
// the pod
color(WHITE) translate([0, 0, 220]) scale([200, 200, 150]) sphere(1, $fn = 48);
color(TRIM) translate([0, 0, 200]) cylinder(h = 26, r = 204, $fn = 48);
// portholes and the hatch
for (k = [0 : 5]) let(a = k * 60 - 90) color(GLASS) translate([cos(a) * 190, sin(a) * 190, 270]) scale([28, 28, 22]) sphere(1, $fn = 20);
color(IRON) translate([0, -150, 120]) rotate([90, 0, 0]) cylinder(h = 70, r = 60, $fn = 32);
// the stilts and the ramp
for (k = [0 : 3]) let(a = k * 90 + 45) color(IRON) translate([cos(a) * 150, sin(a) * 150, 0]) cylinder(h = 120, r = 12, $fn = 12);
color(IRON) translate([0, -240, 40]) rotate([28, 0, 0]) cube([90, 200, 8], center = true);
// the number painted on its flank
color(TRIM) translate([-8, -203, 270]) cube([16, 6, 64]);
color(TRIM) translate([-20, -203, 322]) rotate([0, 30, 0]) cube([16, 6, 20]);
