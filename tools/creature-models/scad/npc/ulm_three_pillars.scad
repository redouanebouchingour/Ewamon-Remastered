// Ewa Utopia landmark (2026-12-19, content data/utopia.ts UTOPIA_LANDMARKS; rig: rigs/npc/ulm_three_pillars.mjs, static): three broken pillars, of Body, Mind and Soul: a fist, an eye, a chain
// An original design that nods to the legendary trio Titanox, Vespera and Necrion; nothing here is a copy of its source's look. 1 unit = 1 cm, origin = the
// centre of its footprint on the ground, its front towards -Y.
include <../lib.scad>

$fa = 10;
$fs = 3;
STONE = [0.7, 0.66, 0.6, NOGLOW];
BODY = [1.0, 0.45, 0.12, GLOW];
MIND = [0.75, 0.4, 1.0, GLOW];
SOUL = [0.2, 0.9, 0.85, GLOW];
module pillar(h, c) { color(STONE) cylinder(h = h, r = 34, $fn = 12); color(STONE) translate([0, 0, h]) rotate([12, 8, 0]) cylinder(h = 30, r1 = 34, r2 = 20, $fn = 7); color(c) translate([0, -32, h * 0.6]) scale([20, 6, 20]) sphere(1, $fn = 16); }
translate([-120, 0, 0]) pillar(280, BODY);
translate([0, 60, 0]) pillar(360, MIND);
translate([120, 0, 0]) pillar(220, SOUL);
for (k = [0 : 5]) color(STONE) translate([cos(k * 60) * 200, sin(k * 60) * 120, 12]) rotate([k * 20, k * 15, 0]) cube([50, 30, 24], center = true);
