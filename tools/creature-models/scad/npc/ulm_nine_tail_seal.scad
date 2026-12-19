// Ewa Utopia landmark (2026-12-19, content data/utopia.ts UTOPIA_LANDMARKS; rig: rigs/npc/ulm_nine_tail_seal.mjs, static): nine fox-tail pillars curling round a spiral seal stone, with a noodle stand under a red lantern
// An original design that nods to raikitsune, the game's Naruto homage; nothing here is a copy of its source's look. 1 unit = 1 cm, origin = the
// centre of its footprint on the ground, its front towards -Y.
include <../lib.scad>

$fa = 10;
$fs = 3;
STONE = [0.68, 0.64, 0.58, NOGLOW];
TIP = [1.0, 0.55, 0.12, NOGLOW];
INK = [0.15, 0.13, 0.12, NOGLOW];
SEAL = [0.95, 0.4, 0.1, GLOW];
RED = [0.85, 0.15, 0.1, NOGLOW];
LANTERN = [1.0, 0.35, 0.2, GLOW];
WOOD = [0.55, 0.38, 0.22, NOGLOW];
// the seal stone and its spiral
color(STONE) cylinder(h = 40, r = 120, $fn = 48);
for (k = [0 : 60]) let(a = k * 18, r = 8 + k * 1.6) color(SEAL) translate([cos(a) * r, sin(a) * r, 40]) cylinder(h = 3, r = 6, $fn = 8);
// nine curled tail pillars
for (k = [0 : 8]) let(a = k * 40) translate([cos(a) * 220, sin(a) * 220, 0]) rotate([0, 0, a]) {
  for (j = [0 : 7]) let(t = j / 7) color(j > 5 ? TIP : STONE) translate([-t * t * 70, 0, t * 320]) scale([1, 1, 1]) sphere(r = 34 - t * 16, $fn = 18);
}
// the noodle stand
translate([-60, -330, 0]) {
  color(WOOD) cube([180, 80, 100], center = false);
  color(RED) translate([-10, -10, 100]) cube([200, 100, 8]);
  for (x = [0, 170]) color(WOOD) translate([x, 0, 100]) cylinder(h = 110, r = 5, $fn = 8);
  color(RED) translate([-15, -20, 210]) cube([210, 120, 10]);
  color(LANTERN) translate([90, -18, 170]) scale([16, 16, 22]) sphere(1, $fn = 16);
  // a bowl on the counter
  color(INK) translate([60, 20, 108]) cylinder(h = 12, r1 = 10, r2 = 16, $fn = 20);
}
