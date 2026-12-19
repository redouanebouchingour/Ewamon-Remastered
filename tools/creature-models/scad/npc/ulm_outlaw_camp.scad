// Ewa Utopia landmark (2026-12-19, content data/utopia.ts UTOPIA_LANDMARKS; rig: rigs/npc/ulm_outlaw_camp.mjs, static): an outlaw's camp: a hitching post, a saddle on a log, a journal open on a crate, a lantern
// An original design that nods to lawlander and badlander, the game's Arthur Morgan homage; nothing here is a copy of its source's look. 1 unit = 1 cm, origin = the
// centre of its footprint on the ground, its front towards -Y.
include <../lib.scad>

$fa = 10;
$fs = 3;
WOOD = [0.48, 0.32, 0.18, NOGLOW];
LEATHER = [0.42, 0.22, 0.12, NOGLOW];
PAGE = [0.9, 0.86, 0.72, NOGLOW];
IRON = [0.2, 0.2, 0.22, NOGLOW];
FLAME = [1.0, 0.7, 0.25, GLOW];
// the hitching post
for (x = [-160, 0]) color(WOOD) translate([x, 0, 0]) cylinder(h = 110, r = 8, $fn = 10);
color(WOOD) translate([-170, 0, 100]) rotate([0, 90, 0]) cylinder(h = 180, r = 7, $fn = 10);
// the saddle on a log
color(WOOD) translate([80, 60, 20]) rotate([0, 90, 0]) cylinder(h = 120, r = 20, center = true, $fn = 14);
color(LEATHER) translate([80, 60, 42]) scale([40, 30, 14]) sphere(1, $fn = 20);
color(LEATHER) translate([110, 60, 56]) scale([10, 10, 16]) sphere(1, $fn = 12);
// the crate, the open journal and the lantern
color(WOOD) translate([60, -80, 0]) cube([70, 60, 60]);
color(LEATHER) translate([80, -70, 60]) cube([40, 30, 3]);
color(PAGE) translate([82, -68, 63]) cube([36, 26, 2]);
color(IRON) translate([115, -65, 60]) cylinder(h = 30, r = 8, $fn = 10);
color(FLAME) translate([115, -65, 72]) sphere(r = 6, $fn = 10);
