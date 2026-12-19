// Ewa Utopia landmark (2026-12-19, content data/utopia.ts UTOPIA_LANDMARKS; rig: rigs/npc/ulm_synthezoid.mjs, static): a colossal android head half sunk in the meadow, a gem in its brow
// An original design that nods to vysion, the game's Vision homage; nothing here is a copy of its source's look. 1 unit = 1 cm, origin = the
// centre of its footprint on the ground, its front towards -Y.
include <../lib.scad>

$fa = 10;
$fs = 3;
SKIN = [0.62, 0.14, 0.16, NOGLOW];
PLATE = [0.32, 0.55, 0.3, NOGLOW];
GOLD = [0.85, 0.72, 0.32, NOGLOW];
GEM = [1.0, 0.86, 0.2, GLOW];
EARTH = [0.36, 0.27, 0.17, NOGLOW];
GRASS = [0.3, 0.52, 0.22, NOGLOW];
EYE = [0.9, 0.95, 1.0, GLOW];
// the mound it lies in
color(EARTH) scale([340, 260, 70]) sphere(1, $fn = 40);
color(GRASS) translate([0, 0, 6]) scale([350, 270, 62]) difference() { sphere(1, $fn = 40); translate([0, 0, -1.4]) cube(2.6, center = true); }
// the head, tilted onto its left cheek, its brow up
translate([0, 0, 140]) rotate([12, -24, 8]) {
  color(SKIN) scale([170, 150, 210]) sphere(1, $fn = 44);
  // the faceplate seams, on the face only, and the jaw line
  intersection() {
    union() for (z = [-60, 70]) color(PLATE) translate([0, -2, z]) scale([174, 152, 4]) sphere(1, $fn = 44);
    translate([0, -150, 0]) cube([400, 300, 500], center = true);
  }
  // the nose ridge and the mouth
  color(SKIN) translate([0, -146, 0]) scale([18, 16, 40]) sphere(1, $fn = 20);
  color(PLATE) translate([0, -136, -70]) scale([60, 10, 5]) sphere(1, $fn = 24);
  color(GOLD) translate([0, -110, -40]) scale([120, 40, 8]) sphere(1, $fn = 32);
  // the eyes, open, pale
  for (s = [-1, 1]) color(EYE) translate([s * 60, -130, 40]) scale([34, 12, 16]) sphere(1, $fn = 24);
  // the gem in the brow
  color(GOLD) translate([0, -128, 120]) scale([40, 18, 34]) sphere(1, $fn = 24);
  color(GEM) translate([0, -142, 122]) scale([30, 14, 26]) sphere(1, $fn = 24);
}
// cracked panels in the grass
for (k = [0 : 5]) color(SKIN) translate([cos(k * 63) * 230, sin(k * 63) * 180, 40]) rotate([k * 20, k * 11, k * 40]) cube([50, 30, 8], center = true);
