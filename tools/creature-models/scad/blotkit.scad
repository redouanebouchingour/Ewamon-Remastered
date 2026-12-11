// Blotkit: a tiny round ink-weasel kit, almost a ball. A big round indigo head with round cream-rimmed ears, huge
// dark shiny eyes, a vermillion seal dot on the forehead, a cream face mask and bib, a round body on four stubby legs,
// and one short brush-tip tail standing up behind with a single ink drop hanging from the tip.
//
// Game stance (new model 2026-12-10): the art's look, not its pose. The art draws it three-quarter, facing the viewer's
// left; here the body runs along Y and faces -Y, the head looks straight ahead with both eyes, the legs stand
// mirrored under the body and the tail rises from the rump behind (+Y), the brush tip curling back.
//
// Checklist (front sheet, 50.9 x 40):
//   head    : x -25..-1, z 22..39.5, a wide round ball (about 24 wide, 17 tall), the body's indigo #434669.
//   ears    : round, at the head's top corners (-24..-19, z 32..38) and (-4..0, z 30..38): cream rim, brown-pink inside.
//   seal    : the vermillion dot (-15.3, 32.6), r 1.4, centre of the forehead.
//   eyes    : big dark round eyes (-20.5, 28) and (-10, 27), r 2.5, a cream crescent rim round the outer side and a
//             white highlight; a small cream brow dot over each (-19, 31.5), (-11, 31.5).
//   mask    : cream lower face from z 26 down to the chin (z 22), round cheeks out to the sides (tufts at -25, z 24);
//             a small dark brown nose (-13.5, 24.5), a tiny mouth, brown whisker dashes on the cheeks.
//   bib     : cream chest x -14..-3, z 7..22, narrowing to a point between the front legs.
//   body    : a round ball x -7..15, z 6..25 behind the head; cream on the belly underneath (0.8..6.3, z 6.6..10).
//   legs    : four stubby legs, feet z 0..3.
//   tail    : thick, from the rump (12, 20) up to (16, 33), the brush tip dark grey to black, curling back over the top
//             (14..24, z 33..40); a single ink drop hanging under the tip (24.5, 30).
//   back    : all indigo; the cream cheek and belly show at the edges; the tail and the drop.
include <lib.scad>

fur = [0.26, 0.27, 0.41];
cream = [0.92, 0.87, 0.77];
earIn = [0.62, 0.47, 0.42];
brush = [0.19, 0.17, 0.23];
inkC = [0.1, 0.08, 0.14];
nose = [0.36, 0.24, 0.25];
dash = [0.49, 0.39, 0.37];
seal = [0.86, 0.27, 0.18, NOGLOW];
eyeDk = [0.09, 0.07, 0.12];

// the head: a round ball with fuller cheeks low down
HC = [0, -10, 30.5];
HR = [13, 9.5, 9];
CH = [[13.4, 8.5, 6], [0, -10.5, 26]];
// the body: a round ball behind the head
BODY = [[[10.5, 9, 8.2], [0, -2, 13]], [[10.8, 10, 8.4], [0, 11, 12.4]]];
NECK = [[7.5, 6, 6], [0, -7, 21]];

module head(g = 0) {
  color(fur) hull() {
    translate(HC) scale(HR + [g, g, g]) sphere(1, $fn = 36);
    translate(CH[1]) scale(CH[0] + [g, g, g]) sphere(1, $fn = 36);
  }
}
module body(g = 0) {
  color(fur) hull() for (e = BODY) translate(e[1]) scale(e[0] + [g, g, g]) sphere(1, $fn = 32);
  ell(NECK[0] + [g, g, g], NECK[1], fur);
}

// ---- head, mask and face
head();
// the cream mask: the lower face and round cheeks, all round the front half
color(cream) intersection() {
  head(0.3);
  translate([-20, -30, 10]) cube([40, 24, 16.4]);
}
// cheek tufts poking out sideways
mirror_x() color(cream) hull() {
  translate([12.4, -11, 24.4]) scale([1.6, 2, 1.6]) sphere(1, $fn = 14);
  translate([15, -10.5, 23.2]) sphere(0.5, $fn = 10);
}
// the muzzle, the nose and the mouth
ell([3.9, 2.8, 2.7], [0, -18.8, 24.4], cream);
ell([1.2, 0.8, 0.85], [0, -21.5, 25.5], nose);
color(nose) {
  limb([0, -21.5, 24.8], [0, -21.4, 23.6], 0.17);
  mirror_x() limb([0, -21.4, 23.6], [1.3, -20.9, 23.9], 0.17);
}
// whisker dashes on the cheeks
mirror_x() for (d = [[6.4, -16.6, 23.1, -12], [8.8, -16, 23.8, 8]]) color(dash)
  translate([d[0], d[1], d[2]]) rotate([0, d[3], 34]) scale([1.2, 0.35, 0.28]) sphere(1, $fn = 10);
// the seal dot, laid flush on the forehead
color(seal) intersection() {
  translate(HC) scale(HR + [0.25, 0.25, 0.25]) sphere(1, $fn = 36);
  translate([0, -18, 34]) rotate([90, 0, 0]) cylinder(r = 1.8, h = 10, center = true, $fn = 20);
}
// big shiny eyes with a cream rim, a cream brow dot over each
mirror_x() {
  eye([5.8, -17.8, 28.8], 3, iris = eyeDk, sclera = cream, pupil = eyeDk, yaw = 22, flat = 0.5);
  ell([0.75, 0.4, 0.55], [5.2, -18.2, 33], cream);
}
// round ears at the top corners: a cream rim, brown-pink inside
mirror_x() translate([9, -8.5, 37.4]) rotate([-8, 26, 8]) {
  ell([1.8, 1.4, 1.5], [0, 0.4, -2.2], fur);
  color(cream) scale([3.4, 1.3, 3.6]) sphere(1, $fn = 20);
  color(earIn) translate([0.1, -0.55, -0.2]) scale([2.5, 0.9, 2.8]) sphere(1, $fn = 16);
}

// ---- body, bib and belly
body();
// the cream bib from the chin down the chest, narrowing to a point between the front legs
color(cream) intersection() {
  union() body(0.3);
  translate([0, -6, 0]) rotate([90, 0, 0]) linear_extrude(30) polygon([[-7, 25], [7, 25], [6.2, 14], [0, 6], [-6.2, 14]]);
}
// the cream belly underneath
color(cream) intersection() {
  union() body(0.25);
  translate([-20, -10, 0]) cube([40, 24, 7]);
}

// ---- legs: four stubby legs, feet flat on the ground
mirror_x() {
  limb([5.8, -5, 8], [5.8, -6, 2.6], 3, 2.9, fur);
  ell([3, 3.6, 1.9], [5.8, -6.8, 1.9], fur);
  ell([4.6, 6, 5.2], [6.8, 13.5, 8], fur);
  limb([6.4, 14.5, 6], [6.2, 14.9, 2.6], 3.1, 2.9, fur);
  ell([3, 3.6, 1.9], [6.2, 14.1, 1.9], fur);
}

// ---- tail: thick and upright from the rump, the brush tip curling back, an ink drop hanging under it
TAIL = [[0, 19, 14], [0, 22.5, 18], [0, 24, 23], [0, 24.2, 28], [0, 23.8, 31.5]];
TAIL_R = [2.7, 3, 3.1, 3, 2.9];
chain(TAIL, TAIL_R, fur);
BRUSH = [[0, 23.8, 31.5], [0, 25.4, 35], [0, 28.4, 37]];
chain(BRUSH, [2.9, 3.1, 2.3], brush);
chain([[0, 28.4, 37], [0, 30.6, 37.1], [0, 32.4, 36.1]], [2.3, 1.3, 0.35], inkC);
// the drop: a thin strand off the tip, a teardrop under it
limb([0, 32.2, 35.9], [0, 32.6, 33.4], 0.22, 0.2, inkC);
color(inkC) hull() {
  translate([0, 32.7, 31.8]) scale([0.8, 0.8, 0.95]) sphere(1, $fn = 14);
  translate([0, 32.65, 33.4]) sphere(0.2, $fn = 8);
}
