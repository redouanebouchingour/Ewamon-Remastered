// Ewa Utopia star stone (2026-12-19, content data/utopia.ts UTOPIA_STAR_STONES; rig: rigs/npc/ulm_star_stone.mjs, static):
// one of seven amber orbs hidden across the reserve, red stars sunk in it; bring all seven together and a wish is made.
// An original design that nods to zenryu, the game's Goku homage. 1 unit = 1 cm, origin = the centre of its plinth on
// the ground, its front towards -Y.
include <../lib.scad>

$fa = 10;
$fs = 1;

AMBER = [1.0, 0.62, 0.12, GLOW];
STAR = [0.85, 0.08, 0.05, NOGLOW];
STONE = [0.55, 0.52, 0.48, NOGLOW];
color(STONE) cylinder(h = 14, r1 = 26, r2 = 20, $fn = 10);
translate([0, 0, 38]) {
  color(AMBER) sphere(r = 22, $fn = 36);
  for (k = [0 : 3]) let(a = k * 90 + 20, b = k % 2 == 0 ? 10 : -12) color(STAR)
    translate([cos(a) * 21 * cos(b), sin(a) * 21 * cos(b), sin(b) * 21]) rotate([0, 90 - b, a]) cylinder(h = 2, r = 4.5, $fn = 5);
}
