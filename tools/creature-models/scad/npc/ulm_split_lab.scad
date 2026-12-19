// Ewa Utopia landmark (2026-12-19, content data/utopia.ts UTOPIA_LANDMARKS; rig: rigs/npc/ulm_split_lab.mjs, static): a laboratory pod torn in two: one half charred and smouldering, the other frozen solid, a broken tank between
// An original design that nods to kelvyre, the game's twist on Mewtwo; nothing here is a copy of its source's look. 1 unit = 1 cm, origin = the
// centre of its footprint on the ground, its front towards -Y.
include <../lib.scad>

$fa = 10;
$fs = 3;
WALL = [0.8, 0.82, 0.85, NOGLOW];
CHAR = [0.12, 0.1, 0.09, NOGLOW];
EMBER = [1.0, 0.42, 0.1, GLOW];
ICE = [0.72, 0.9, 1.0, NOGLOW];
GLASS = [0.6, 0.95, 0.85, GLOW];
// the burnt half (x < 0)
color(CHAR) difference() { translate([-200, -140, 0]) cube([190, 280, 260]); translate([-180, -160, 40]) cube([150, 80, 180]); }
for (k = [0 : 5]) color(EMBER) translate([-190 + k * 30, -142, 20 + (k % 3) * 40]) scale([10, 3, 18]) sphere(1, $fn = 10);
// the frozen half (x > 0)
color(WALL) difference() { translate([10, -140, 0]) cube([190, 280, 260]); translate([30, -160, 40]) cube([150, 80, 180]); }
for (k = [0 : 6]) color(ICE) translate([30 + k * 26, -150, 0]) rotate([0, (k % 2) * 10 - 5, 0]) cylinder(h = 60 + (k * 37) % 90, r1 = 16, r2 = 2, $fn = 6);
color(ICE) translate([105, 0, 262]) scale([100, 150, 20]) sphere(1, $fn = 24);
// the tank between, cracked open
color(GLASS) translate([0, 0, 0]) difference() { cylinder(h = 220, r = 50, $fn = 32); translate([0, 0, 10]) cylinder(h = 220, r = 44, $fn = 32); translate([-80, -100, 120]) rotate([0, 0, 30]) cube([160, 100, 140]); }
color(WALL) cylinder(h = 14, r = 60, $fn = 32);
