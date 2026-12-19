// Ewa Utopia landmark (2026-12-19, content data/utopia.ts UTOPIA_LANDMARKS; rig: rigs/npc/ulm_sunlion_figurehead.mjs, static): a wrecked ship's figurehead, a smiling sun-lion, a straw hat on its mane; a campfire roasting meat
// An original design that nods to sunjaw, the game's Luffy homage; nothing here is a copy of its source's look. 1 unit = 1 cm, origin = the
// centre of its footprint on the ground, its front towards -Y.
include <../lib.scad>

$fa = 10;
$fs = 3;
MANE = [0.98, 0.72, 0.18, NOGLOW];
FACE = [0.99, 0.88, 0.45, NOGLOW];
WOOD = [0.45, 0.29, 0.16, NOGLOW];
STRAW = [0.93, 0.8, 0.42, NOGLOW];
BAND = [0.82, 0.12, 0.12, NOGLOW];
MEAT = [0.62, 0.25, 0.15, NOGLOW];
BONE = [0.95, 0.93, 0.85, NOGLOW];
FIRE = [1.0, 0.55, 0.1, GLOW];
// the broken bowsprit it rides
color(WOOD) translate([0, 80, 60]) rotate([60, 0, 0]) cylinder(h = 260, r = 26, $fn = 16);
// the sun-lion head
translate([0, -60, 220]) {
  for (k = [0 : 13]) let(a = k * 360 / 14) color(MANE) translate([cos(a) * 80, 0, sin(a) * 80]) rotate([0, -a, 0]) scale([50, 22, 18]) sphere(1, $fn = 16);
  color(FACE) scale([78, 60, 74]) sphere(1, $fn = 32);
  for (s = [-1, 1]) color("black") translate([s * 28, -56, 14]) scale([8, 4, 11]) sphere(1, $fn = 12);
  color(WOOD) translate([0, -58, -24]) scale([40, 6, 8]) sphere(1, $fn = 16);
  // the straw hat
  translate([0, 0, 70]) rotate([-10, 0, 8]) { color(STRAW) cylinder(h = 6, r = 110, $fn = 40); color(STRAW) cylinder(h = 46, r1 = 56, r2 = 50, $fn = 32); color(BAND) translate([0, 0, 6]) cylinder(h = 12, r = 57, $fn = 32); }
}
// the campfire and the meat on the bone
translate([150, -180, 0]) {
  for (k = [0 : 5]) color(WOOD) rotate([0, 0, k * 60]) translate([30, 0, 6]) rotate([0, 80, 0]) cylinder(h = 70, r = 6, center = true, $fn = 8);
  color(FIRE) translate([0, 0, 20]) scale([22, 22, 34]) sphere(1, $fn = 16);
  for (s = [-1, 1]) color(WOOD) translate([s * 60, 0, 0]) cylinder(h = 80, r = 4, $fn = 8);
  color(MEAT) translate([0, 0, 80]) scale([32, 20, 22]) sphere(1, $fn = 20);
  for (s = [-1, 1]) color(BONE) translate([s * 38, 0, 80]) rotate([0, 90, 0]) cylinder(h = 26, r = 6, center = true, $fn = 10);
}
