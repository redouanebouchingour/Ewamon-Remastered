// Ewa Utopia landmark (2026-12-19, content data/utopia.ts UTOPIA_LANDMARKS; rig: rigs/npc/ulm_ice_lotus.mjs, static): a garden of ice lotus blooms under an arch of a coiled ice dragon
// An original design that nods to hyoryu, the game's Hyorinmaru homage; nothing here is a copy of its source's look. 1 unit = 1 cm, origin = the
// centre of its footprint on the ground, its front towards -Y.
include <../lib.scad>

$fa = 10;
$fs = 3;
ICE = [0.72, 0.9, 1.0, NOGLOW];
DEEP = [0.35, 0.65, 0.95, GLOW];
SNOW = [0.95, 0.97, 1.0, NOGLOW];
color(SNOW) scale([260, 220, 20]) sphere(1, $fn = 36);
module lotus(s) { for (k = [0 : 7]) color(ICE) rotate([0, 0, k * 45]) translate([0, 22 * s, 12 * s]) rotate([-55, 0, 0]) scale([12 * s, 26 * s, 4 * s]) sphere(1, $fn = 16);
  for (k = [0 : 4]) color(DEEP) rotate([0, 0, k * 72 + 20]) translate([0, 10 * s, 20 * s]) rotate([-30, 0, 0]) scale([8 * s, 16 * s, 3 * s]) sphere(1, $fn = 12); }
for (p = [[-140, -60, 1.4], [120, -90, 1.2], [-40, 90, 1.6], [150, 80, 1.1], [0, -150, 1.3]]) translate([p[0], p[1], 10]) lotus(p[2]);
// the dragon arch: a coiled tail of segments rising and falling over the garden
for (j = [0 : 24]) let(t = j / 24, a = t * 180) color(j % 3 == 0 ? DEEP : ICE)
  translate([cos(a) * 200, sin(a * 2) * 40, 40 + sin(a) * 320]) sphere(r = 38 - t * 18, $fn = 18);
// its head at the top of the arch
translate([0, -30, 380]) { color(ICE) scale([60, 90, 44]) sphere(1, $fn = 24); for (s = [-1, 1]) color(ICE) translate([s * 30, 20, 40]) rotate([s * 20, 0, 0]) cylinder(h = 80, r1 = 10, r2 = 1, $fn = 10); color(DEEP) translate([0, -80, 10]) scale([14, 10, 8]) sphere(1, $fn = 12); }
