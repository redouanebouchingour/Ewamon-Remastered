// Sumistoat: a lean, springy ink-weasel standing up on its hind legs. A sleek indigo stoat head with round
// cream-rimmed ears, sly narrow eyes and a cream muzzle; a long cream throat and belly with a few indigo ink splatters;
// short arms held up in front; a paper sash across the chest from the right shoulder to the left hip, with the
// vermillion seal on the chest, a knot at the back and a rolled scroll at the hip; big round haunches on long flat
// feet; and a long tail sweeping back along the ground and up in one bold S, ending in a cream band and a black brush
// tip that flicks ink drops.
//
// Game stance (new model 2026-12-10): the art's look, not its pose. The art draws it three-quarter, stepping out to
// the viewer's left. Here it stands upright facing -Y, the head straight ahead with both eyes, the arms and the legs
// mirrored, the feet flat side by side, and the S tail runs back along +Y behind it, the brush tip curling back.
//
// Checklist (front sheet, 32.5 x 40):
//   head    : x -16..-3, z 29..39.5: a sleek wedge, cranium round, snout forward; cream muzzle, cheeks and chin
//             (z 29..33), a dark nose (-14.5, 31.5), cream brow flecks.
//   ears    : round, top corners, cream rim, pink-brown inside.
//   eyes    : narrow and sly, dark with a white glint, a heavy upper lid.
//   torso   : upright, long; the neck z 24..30, chest z 17..25 (x -12..-2), hips widest z 4..13 (x -11..6).
//   bib     : cream from the chin down the throat, chest and belly to z 4.5; indigo ink splatters on it.
//   arms    : short, held up in front, the paws at z 14..18.
//   sash    : pale paper band across the chest, right (-X) shoulder to left (+X) hip; the seal (-9.5, 19.5), r 2, red.
//   scroll  : a rolled paper scroll at the +X hip (x -2..6, z 14..18), brown ends.
//   legs    : round haunches, long flat feet (z 0..3).
//   tail    : from the rump back and up in an S to z 34, a cream band at z 27..33, the black brush tip curling back;
//             two ink drops falling off it.
//   back    : all indigo, the sash crossing it with a knot at the middle of the back, the scroll at the hip, the tail.
include <lib.scad>

fur = [0.26, 0.27, 0.41];
cream = [0.93, 0.88, 0.77];
paper = [0.77, 0.69, 0.59];
scrollEnd = [0.43, 0.34, 0.31];
earIn = [0.61, 0.49, 0.44];
nose = [0.2, 0.12, 0.15];
brushC = [0.15, 0.12, 0.17];
inkC = [0.15, 0.09, 0.23];
seal = [0.75, 0.28, 0.2, NOGLOW];
eyeDk = [0.09, 0.07, 0.12];

// ---- the head's masses
CRAN = [[6, 5.8, 5], [0, -3, 34.4]];
SNOUT = [[2.9, 3.8, 2.3], [0, -8.2, 32.3]];
CHEEK = [[5.4, 4.2, 3.2], [0, -4.6, 31.7]];
// ---- the torso
CHEST = [[6, 4.8, 6], [0, -1, 22]];
BELLY = [[6.8, 5.8, 6], [0, 0.5, 13]];
HIPS = [[7.5, 6.5, 5], [0, 1.5, 8]];

module headMass(g = 0) {
  color(fur) hull() for (e = [CRAN, SNOUT, CHEEK]) translate(e[1]) scale(e[0] + [g, g, g]) sphere(1, $fn = 30);
}
module torso(g = 0) {
  color(fur) hull() for (e = [CHEST, BELLY, HIPS]) translate(e[1]) scale(e[0] + [g, g, g]) sphere(1, $fn = 32);
  color(fur) limb([0, -2.2, 30], [0, -1, 24], 4.2 + g, 4.8 + g);
}

// ---- head
headMass();
// the cream muzzle, cheeks and chin
color(cream) intersection() {
  headMass(0.3);
  translate([-20, -30, 20]) cube([40, 27.5, 13.3]);
}
ell([1.1, 0.75, 0.8], [0, -11.9, 32.7], nose);
color(nose) {
  limb([0, -11.9, 32.1], [0, -11.6, 31], 0.15);
  mirror_x() limb([0, -11.6, 31], [1.5, -10.7, 31.2], 0.15);
}
// sly eyes: dark, a white glint, a heavy upper lid; a cream fleck over each
mirror_x() {
  eye([3, -7.4, 34.7], 1.85, iris = eyeDk, sclera = cream, pupil = eyeDk, yaw = 30, flat = 0.5,
      lid = 0.38, lid_tilt = 16, lid_c = fur, squint = 0.12, shine = true);
  ell([0.9, 0.4, 0.45], [2.8, -7.4, 37.5], cream);
}
// round ears: a cream rim, pink-brown inside
mirror_x() translate([4.6, -1.6, 38.6]) rotate([-6, 24, 10]) {
  ell([1.3, 1, 1.2], [0, 0.4, -1.6], fur);
  color(cream) scale([2.3, 1, 2.5]) sphere(1, $fn = 18);
  color(earIn) translate([0.1, -0.45, -0.15]) scale([1.65, 0.7, 1.9]) sphere(1, $fn = 14);
}

// ---- torso, bib and splatters
torso();
color(cream) intersection() {
  torso(0.3);
  translate([0, -1.2, 0]) rotate([90, 0, 0]) linear_extrude(30) polygon([[-3.2, 31], [3.2, 31], [4.6, 20], [4.9, 10], [3.4, 4.5], [-3.4, 4.5], [-4.9, 10], [-4.6, 20]]);
}
for (s = [[-2, -4.55, 25, 0.7, 0.9], [2.6, -4.9, 21.6, 0.6, 0.7], [-2.6, -4.75, 12, 0.6, 0.8], [3, -4.5, 8.5, 0.45, 0.55]])
  ell([s[3], 0.35, s[4]], [s[0], s[1], s[2]], fur);

// the sash: a paper band laid on the torso, the right (-X) shoulder down to the left (+X) hip
color(paper) intersection() {
  torso(0.35);
  translate([0, 0, 18.8]) rotate([0, 45, 0]) cube([60, 40, 2.6], center = true);
}
// the seal on the chest, on the sash
color(seal) intersection() {
  torso(0.6);
  translate([-1.6, -10, 20.4]) rotate([90, 0, 0]) cylinder(r = 2.2, h = 12, center = true, $fn = 20);
}
// the knot at the back and its two loose ends
ell([1.5, 1, 1.3], [0, 6.5, 18.4], paper);
mirror_x() limb([0.4, 6.6, 17.8], [1.1, 6.9, 14.8], 0.55, 0.45, paper);
// the rolled scroll at the +X hip
color(paper) limb([6.9, -5.4, 12.8], [7.5, 2, 13.6], 1.4);
color(scrollEnd) {
  translate([6.85, -5.8, 12.8]) scale([1.2, 0.5, 1.2]) sphere(1, $fn = 14);
  translate([7.55, 2.4, 13.6]) scale([1.2, 0.5, 1.2]) sphere(1, $fn = 14);
}

// ---- arms: short, held up in front, the paws curled
mirror_x() {
  chain([[4.6, -2.4, 24], [5, -5.4, 19.6], [3.5, -7.3, 17.4]], [1.9, 1.5, 1.3], fur);
  ell([1.5, 1.6, 1.4], [3.2, -7.8, 16.8], fur);
  for (k = [-1, 0, 1]) spike([3.2 + 0.55 * k, -8.9, 16.3], [0.1 * k, -0.4, -0.9], 0.3, 0.05, inkC);
}

// ---- hind legs: round haunches, long flat feet, toes forward
mirror_x() {
  ell([4.5, 5.6, 5.6], [5.4, 1.4, 8.2], fur);
  limb([5, 2.5, 5], [4.8, 2.6, 2], 2.2, 1.6, fur);
  color(fur) hull() {
    ell([1.7, 1.8, 1.3], [4.7, 2.4, 1.3], fur);
    ell([1.6, 1.5, 1.1], [4.8, -4.6, 1.1], fur);
  }
  for (k = [-1, 0, 1]) spike([4.8 + 0.6 * k, -5.7, 1], [0.15 * k, -0.9, -0.4], 0.3, 0.05, inkC);
}

// ---- tail: back along the ground and up in an S, a cream band, the black brush tip curling back
TAIL = [[0, 5, 6], [0, 11, 4], [0, 18, 5.5], [0, 22, 10], [0, 21.5, 16], [0, 18, 21], [0, 15.5, 26], [0, 16, 30.5]];
TAIL_R = [2.6, 2.4, 2.3, 2.3, 2.2, 2.1, 2.1, 2.2];
chain(TAIL, TAIL_R, fur);
chain([[0, 16, 30.5], [0, 17.8, 33], [0, 20.5, 34.4]], [2.2, 2.4, 2.3], cream);
chain([[0, 20.5, 34.4], [0, 23.5, 34.8], [0, 26.5, 33], [0, 28, 30.4]], [2.3, 2, 1.2, 0.3], brushC);
// ink drops flicked off the tip
for (d = [[0, 28.6, 27.6, 0.6], [0.8, 27, 25.2, 0.45]]) color(inkC) hull() {
  translate([d[0], d[1], d[2]]) scale([1, 1, 1.15]) sphere(d[3], $fn = 12);
  translate([d[0], d[1], d[2] + d[3] * 1.7]) sphere(0.12, $fn = 6);
}
