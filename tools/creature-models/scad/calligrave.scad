// Calligrave: a large, regal serpentine ink-weasel. An upright weasel torso rises out of one brush-stroke coil (an
// enso ring) lying on the ground; three brush-tip tails fan up behind it. Slate ink-stone plates on its brow, shoulders
// and back, a long paper scroll wrapped round its neck as a scarf with the ends trailing, narrow cream eyes under a
// heavy lid, whiskers, ink-black claws, a cream throat and belly running down into the coil, and the big vermillion
// seal on its chest.
//
// Game stance (new model 2026-12-10): the art's look, not its pose. The art draws it three-quarter with the head
// turned to the viewer's left, one arm reaching and the tails fanned to one side. Here the torso stands upright
// facing -Y out of the front of the coil, the head looks straight ahead with both eyes, the arms and shoulder plates
// mirror, the coil is a ring round x = 0 and the three tails fan symmetrically behind (+Y), the middle one tallest.
// The scarf ends trail back over the shoulders (cloth, left to blow in the clips).
//
// Checklist (front sheet, 38.2 x 40):
//   head    : x -10..2, z 29..40, a weasel wedge, snout forward; cream muzzle, cheeks, chin (z 29..33); a dark nose,
//             black whiskers; round ears with pink insides.
//   brow    : slate ink-stone plates over the forehead (x -10..-3, z 35..38), lighter slate highlight.
//   eyes    : narrow, angry, cream irises, a heavy indigo lid.
//   scarf   : cream paper wound round the neck (z 26..30), two ends trailing away (to x 14, z 32 with a rolled scroll
//             end; to x 11, z 25).
//   torso   : upright, x -8..4 at the chest; cream belly from the throat down the front into the coil.
//   seal    : the big vermillion disc on the chest (-6.3, 20.2), r 2.7, a darker spiral inside.
//   plates  : slate shoulder plates (x -1..3, z 18..26), a big shell plate down the back (back sheet, z 16..28).
//   arms    : out to the sides and down, black claws at z 13..15.
//   coil    : a thick ring on the ground (x -19..13, z 2..13), tan along its underside.
//   tails   : three thin tails rising from the back of the coil, each with a slate ring band, a cream bristle bulb and
//             a black brush tip (tips z 22..27).
include <lib.scad>

fur = [0.27, 0.28, 0.41];
cream = [0.93, 0.87, 0.76];
tan = [0.77, 0.68, 0.58];
slate = [0.42, 0.43, 0.53];
slateLt = [0.55, 0.55, 0.62];
inkC = [0.11, 0.1, 0.18];
brushDk = [0.2, 0.17, 0.24];
scarfC = [0.9, 0.84, 0.72];
scrollEnd = [0.45, 0.35, 0.33];
earIn = [0.62, 0.47, 0.42];
nose = [0.18, 0.12, 0.15];
seal = [0.77, 0.29, 0.2, NOGLOW];
sealDk = [0.52, 0.15, 0.12, NOGLOW];
eyeIris = [0.93, 0.85, 0.62, NOGLOW];

// ---- the masses
CRAN = [[5.6, 5.4, 4.6], [0, -5, 34.5]];
SNOUT = [[2.8, 3.8, 2.2], [0, -10.2, 32.4]];
CHEEK = [[5, 4, 3], [0, -6.6, 31.8]];
SPINE = [[0, -5, 4.6], [0, -6, 10], [0, -5.6, 16], [0, -4.6, 21], [0, -4.2, 26], [0, -4.6, 30]];
SPINE_R = [4.8, 4.9, 5, 5, 4.2, 3.8];
CHEST = [[6.6, 4.8, 5.6], [0, -4.4, 20.8]];
// the coil: an open enso on the ground round (0, 3.5): from the front under the torso round the +X side, the back and
// the -X side, thinning like a brush stroke to its end beside the torso at the front left
RING_C = [0, 3.5];
RING_R = [10.5, 9.5];
RING_A = [for (a = [-90 : 17 : 250]) a];
RING_T = [for (i = [0 : len(RING_A) - 1]) 5 - 2 * i / (len(RING_A) - 1)];
RING = [for (i = [0 : len(RING_A) - 1]) [RING_C[0] + RING_R[0] * cos(RING_A[i]), RING_C[1] + RING_R[1] * sin(RING_A[i]), RING_T[i]]];

module headMass(g = 0) {
  color(fur) hull() for (e = [CRAN, SNOUT, CHEEK]) translate(e[1]) scale(e[0] + [g, g, g]) sphere(1, $fn = 30);
}
module torso(g = 0) {
  color(fur) for (i = [0 : len(SPINE) - 2]) hull() {
    translate(SPINE[i]) sphere(SPINE_R[i] + g);
    translate(SPINE[i + 1]) sphere(SPINE_R[i + 1] + g);
  }
  color(fur) translate(CHEST[1]) scale(CHEST[0] + [g, g, g]) sphere(1, $fn = 30);
}
module coil(g = 0) {
  color(fur) for (i = [0 : len(RING) - 2]) hull() {
    translate(RING[i]) sphere(RING_T[i] + g, $fn = 24);
    translate(RING[i + 1]) sphere(RING_T[i + 1] + g, $fn = 24);
  }
}

// ---- head
headMass();
color(cream) intersection() {
  headMass(0.3);
  translate([-20, -30, 20]) cube([40, 25.5, 13.3]);
}
ell([1.1, 0.75, 0.8], [0, -13.9, 32.8], nose);
color(nose) {
  limb([0, -13.9, 32.2], [0, -13.6, 31.1], 0.15);
  mirror_x() limb([0, -13.6, 31.1], [1.6, -12.7, 31.3], 0.15);
}
// whiskers, out and a little forward
mirror_x() for (a = [-6, 8]) color(inkC) translate([1.9, -12.2, 32.2]) rotate([a, 0, -28]) rotate([0, 90, 0]) cylinder(h = 3.6, r = 0.13, $fn = 5);
// narrow angry eyes: cream iris, slit pupil, a heavy indigo lid
mirror_x() eye([3.1, -9.3, 34.6], 1.95, iris = eyeIris, sclera = cream, pupil = inkC, yaw = 30, flat = 0.5,
               lid = 0.4, lid_tilt = 26, lid_c = fur, squint = 0.2, slit = 0.4);
// the slate brow plates: a visor band over the forehead, split down the middle, a highlight on each half
mirror_x() color(slate) intersection() {
  translate(CRAN[1]) scale(CRAN[0] + [0.5, 0.5, 0.5]) sphere(1, $fn = 30);
  translate([0.35, -20, 35.6]) cube([10, 16, 2.6]);
}
mirror_x() color(slateLt) intersection() {
  translate(CRAN[1]) scale(CRAN[0] + [0.62, 0.62, 0.62]) sphere(1, $fn = 30);
  translate([1.6, -20, 36.9]) cube([2.4, 13, 0.9]);
}
// ears: round, pink inside
mirror_x() translate([4.5, -3.6, 38.2]) rotate([-6, 24, 10]) {
  ell([1.3, 1, 1.2], [0, 0.4, -1.6], fur);
  color(fur) scale([2.2, 1, 2.5]) sphere(1, $fn = 18);
  color(earIn) translate([0.1, -0.45, -0.1]) scale([1.55, 0.7, 1.85]) sphere(1, $fn = 14);
}

// ---- torso, belly, seal
torso();
color(cream) intersection() {
  torso(0.3);
  translate([0, -6.8, 0]) rotate([90, 0, 0]) linear_extrude(30) polygon([[-2.6, 31], [2.6, 31], [3, 20], [3.4, 10], [4.2, 0], [-4.2, 0], [-3.4, 10], [-3, 20]]);
}
// the seal: a big vermillion disc with a darker spiral ring and a centre dot
color(seal) intersection() {
  torso(0.55);
  translate([0, -12, 20]) rotate([90, 0, 0]) cylinder(r = 2.9, h = 12, center = true, $fn = 24);
}
color(sealDk) intersection() {
  torso(0.72);
  translate([0, -12, 20]) rotate([90, 0, 0]) difference() {
    cylinder(r = 1.95, h = 12, center = true, $fn = 20);
    cylinder(r = 1.4, h = 13, center = true, $fn = 20);
    translate([0, -2.5, 0]) cube([1, 5, 14], center = true);
  }
}
color(sealDk) intersection() {
  torso(0.72);
  translate([0, -12, 20]) rotate([90, 0, 0]) cylinder(r = 0.6, h = 12, center = true, $fn = 12);
}

// ---- slate plates: the shoulders, and the shell down the back in two rows
mirror_x() translate([6, -3.6, 24.8]) rotate([0, 48, 0]) {
  color(slate) scale([3.8, 4, 1.4]) sphere(1, $fn = 20);
  color(slateLt) translate([1.9, -0.2, -1.5]) scale([3.3, 3.6, 1.2]) sphere(1, $fn = 18);
}
for (b = [[20.8, 26.8], [14.6, 20.3]]) color(slate) intersection() {
  torso(0.55);
  translate([-6.5, -3.2, b[0]]) cube([13, 12, b[1] - b[0]]);
}

// ---- arms: out to the sides and down, black claws
mirror_x() {
  chain([[5.4, -4.6, 23], [8.6, -6, 18.4], [8.2, -8.6, 15.4]], [1.9, 1.6, 1.4], fur);
  ell([1.6, 1.8, 1.4], [8, -9.4, 14.8], fur);
  for (k = [-1, 0, 1]) spike([8 + 0.6 * k, -10.6, 14.3], [0.2 * k, -0.6, -1.6], 0.32, 0.05, inkC);
}

// ---- the scarf: paper wound round the neck, the two ends trailing back over the shoulders
color(scarfC) intersection() {
  torso(1.1);
  translate([-10, -15, 26.2]) cube([20, 25, 3.6]);
}
color(scarfC) intersection() {
  torso(1.5);
  translate([-10, -15, 27.2]) cube([20, 25, 1.4]);
}
// a ribbon: flattened ellipsoids hulled along the points, wide in z, thin in x
module ribbon(pts, w) {
  color(scarfC) for (i = [0 : len(pts) - 2]) hull() {
    translate(pts[i]) scale([0.45, 0.9, w[i]]) sphere(1, $fn = 12);
    translate(pts[i + 1]) scale([0.45, 0.9, w[i + 1]]) sphere(1, $fn = 12);
  }
}
END1 = [[2.4, -0.4, 28.6], [3.6, 3.6, 29.6], [4.4, 7.4, 31.2], [5, 10.6, 31.6]];
END2 = [[-2.4, -0.4, 27.4], [-3.4, 3.4, 26.4], [-4.2, 7, 25.8], [-4.6, 9.6, 24.6]];
ribbon(END1, [1.8, 1.7, 1.6, 1.5]);
ribbon(END2, [1.7, 1.6, 1.4, 1.2]);
// the rolled scroll end on the upper ribbon
color(scarfC) translate([5, 11.2, 31.6]) rotate([0, 90, 0]) cylinder(r = 1.1, h = 3.2, center = true, $fn = 14);
for (x = [3.35, 6.65]) color(scrollEnd) translate([x, 11.2, 31.6]) scale([0.3, 1.1, 1.1]) sphere(1, $fn = 12);

// ---- the coil, tan along its underside
coil();
color(tan) intersection() {
  coil(0.25);
  translate([-30, -30, -1]) cube([60, 60, 2.4]);
}

// ---- three brush tails rising from the back of the coil, fanned
module brushTail(pts, band, bulb, tip) {
  chain(pts, [1.5, 1.2, 1.05, 1], fur);
  color(slate) translate(band) cylinder(r = 1.4, h = 1.3, center = true, $fn = 14);
  ell([2.4, 2.4, 2.8], bulb, cream);
  chain(tip, [2.05, 1.3, 0.12], inkC);
}
brushTail([[0, 12, 6], [0, 14.6, 11.6], [0, 16.4, 17], [0, 17, 19.4]], [0, 17, 19.6], [0, 17.3, 21.8],
          [[0, 17.4, 23.4], [0, 18.4, 26.6], [0, 19.8, 28.4]]);
mirror_x() brushTail([[2.2, 11.6, 6], [5, 14, 10.4], [7.4, 15.2, 14.2], [8.4, 15.7, 16.2]], [8.5, 15.8, 16.4], [9.1, 16.1, 18.5],
                     [[9.4, 16.3, 20.1], [10.6, 17.2, 22.9], [11.9, 18.3, 24.2]]);
