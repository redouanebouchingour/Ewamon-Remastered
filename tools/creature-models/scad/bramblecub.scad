// Bramblecub: a mossy green bear cub, a huge round head with leaf ears and a twig crown, a chunky little body on four
// short legs, a curling bark-wrapped vine tail that ends in a leaf.
// Read off .cache/measure/bramblecub (front 58.3 x 40 units, feet z = 0, art centre x = 0).
//
// Stance (2026-12-09): the art draws it crouched on a diagonal with the head turned three-quarter and the far paw
// raised. The model stands in the game stance: body and head face -Y, the body short, tall and chunky along Y, the head
// straight with both eyes, both front paws planted, the tail trailing behind (+Y). The raised swat is the clips'.
//
// Checklist (sheet x, z; art colours):
//   head       x -24..5, z 14..35 (28 wide, 21 tall): green (M0 #578d28), huge and round, yellow-green moss on the
//              forehead, a pale moss band round the twig crown.
//   muzzle     z 14..23: cream (#eee6bb) cheeks and muzzle, wide; a brown nose, a dark mouth line, brown freckles.
//   eyes       ~5.6 x 6.6 each: black with a brown lower iris and a white catchlight; a green brow cuts the inner top
//              corner (a determined look).
//   ears       big flat leaves either side of the crown (z 27..38), the tip at the outer top, a brown inner base.
//   twigs      a brown crown of forked twigs on top between the ears (z 32..39).
//   torso      green, chunky, light moss patches on the shoulders and haunches, cream belly between the front legs.
//   front legs thick green, a bark band at the wrist, cream paws with three brown claws.
//   hind legs  round green haunches, cream feet.
//   tail       an S-curling vine with bark wraps, a green bud and a big leaf at the tip.
//   back       back of the head a big pale-green patch; a brown bark band across the back (z 10..19); a cream rump
//              (z 1..13).
//   glow       none in the sprite: NOGLOW on the light colours.
include <lib.scad>

green = [0.34, 0.55, 0.16];
greenDk = [0.24, 0.45, 0.12];
greenLt = [0.60, 0.73, 0.30, NOGLOW];
moss = [0.65, 0.79, 0.11, NOGLOW];
cream = [0.95, 0.92, 0.75, NOGLOW];
bark = [0.42, 0.29, 0.17];
barkLt = [0.58, 0.42, 0.26];
mask = [0.04, 0.12, 0.05];
eyeBlk = [0.03, 0.03, 0.02];
iris = [0.36, 0.22, 0.12];

// A front-facing prism of an [x, z] outline (along Y), for markings on the front of a part.
module fprism(pts) { rotate([90, 0, 0]) linear_extrude(height = 80, center = true) polygon(pts); }
module frontHalf(y = 0) { translate([-60, y - 120, -10]) cube([120, 120, 80]); }

// ---- torso: short and chunky, a deep chest under the head and a round rump close behind it (a cub, not a dog).
module torso(g = 0) {
  hull() {
    translate([0, -3, 11.5]) scale([11 + g, 7.5 + g, 9.6 + g]) sphere(1, $fn = 32);
    translate([0, 2.5, 11.2]) scale([11.5 + g, 7.8 + g, 9.6 + g]) sphere(1, $fn = 32);
  }
}
color(green) torso();
// Cream belly under the chest, between the front legs.
color(cream) intersection() { torso(0.3); fprism([[-5.5, 11], [-2, 12], [2, 12], [5.5, 11], [5, 6], [3, 3], [-3, 3], [-5, 6]]); frontHalf(-3); }
// Moss patches on the shoulders and the haunches.
mirror_x() {
  color(greenLt) intersection() { torso(0.3); translate([11, -3, 16]) scale([4, 4.5, 3]) sphere(1, $fn = 16); }
  color(greenLt) intersection() { torso(0.3); translate([11.5, 4, 16.5]) scale([3, 4, 2.5]) sphere(1, $fn = 16); }
}
// Back: a brown bark band over the back, the cream rump under it.
color(bark) intersection() { torso(0.3); translate([-20, 6, 10.5]) cube([40, 20, 9]); }
color(cream) intersection() { torso(0.3); translate([-20, 6, 0.5]) cube([40, 20, 10]); }
color(bark) intersection() { torso(0.3); translate([-20, 0, 19.5]) cube([40, 20, 6]); }

// ---- head: huge and round, straight ahead over the chest.
H = [0, -8, 24.5];
module headT() { translate(H) children(); }
module headShape(g = 0) {
  scale([14 + g, 10 + g, 10.5 + g]) sphere(1, $fn = 40);
  // Fluffy cheeks and muzzle.
  hull() mirror_x() translate([5, -6.3, -5.2]) scale([6.5 + g, 4 + g, 4.5 + g]) sphere(1, $fn = 24);
}
headT() {
  color(green) headShape();
  // Cream muzzle and cheeks, wide under the eyes, round at the chin.
  color(cream) intersection() {
    headShape(0.3);
    fprism([[-10.5, -2.6], [-7, -2], [-3.5, -3.4], [0, -3.6], [3.5, -3.4], [7, -2], [10.5, -2.6], [10, -5.8], [7.5, -8.7],
            [3.5, -10.4], [0, -10.8], [-3.5, -10.4], [-7.5, -8.7], [-10, -5.8]]);
    frontHalf(-3);
  }
  // Moss on the forehead, a lighter patch beside it, the pale band round the crown.
  color(moss) intersection() { headShape(0.3); fprism([[-8.5, 4.5], [-4.5, 6.6], [0.5, 6.8], [3.5, 5.6], [1.5, 3.3], [-3, 3], [-6.5, 3]]); frontHalf(-2); }
  color(greenLt) intersection() { headShape(0.3); fprism([[5, 5], [8.5, 6.2], [11, 4.8], [9.5, 2.8], [6.5, 3]]); frontHalf(-2); }
  color(greenLt) intersection() { headShape(0.3); fprism([[-12, 0.5], [-10.5, 2.8], [-8.5, 3], [-9.5, 0]]); frontHalf(-2); }
  color(greenLt) intersection() { headShape(0.25); fprism([[-7.5, 6.8], [-5.5, 9.8], [0, 11], [5.5, 9.8], [7.5, 6.8], [3.5, 7.2], [0, 7.4], [-3.5, 7.2]]); frontHalf(1); }
  // Back of the head: a big pale-green patch.
  color(greenLt) intersection() { headShape(0.3); translate([-30, 3, -2.5]) cube([60, 30, 10]); }
  // Nose, mouth line and freckles.
  color(bark) translate([0, -10.4, -3.9]) scale([1.7, 1.0, 1.1]) sphere(1, $fn = 14);
  color(eyeBlk) hull() { translate([0, -10.6, -5.0]) sphere(0.35, $fn = 8); translate([0, -10.5, -6.0]) sphere(0.3, $fn = 8); }
  for (f = [[-3.4, -10.0, -5.9], [-1.5, -10.4, -6.1], [1.5, -10.4, -6.1], [3.4, -10.0, -5.9]])
    color(bark) translate(f) scale([0.45, 0.3, 0.4]) sphere(1, $fn = 8);
  // Eyes: big, black with a brown lower iris and a catchlight; a dark moss socket; a green brow over the inner top.
  mirror_x() {
    color(mask) translate([6, -8.2, -1.2]) rotate([0, 0, 18]) scale([3.1, 1.6, 3.5]) sphere(1, $fn = 20);
    translate([6, -8.6, -1.4]) rotate([0, 0, 18]) {
      color(eyeBlk) scale([2.7, 1.1, 3.1]) sphere(1, $fn = 20);
      color(iris) translate([0.2, -0.6, -1.1]) scale([2.3, 0.75, 1.9]) sphere(1, $fn = 16);
      color("white") translate([-0.7, -1.05, 1.0]) scale([0.55, 0.3, 0.5]) sphere(1, $fn = 10);
    }
    // Brow: the green forehead drops over the inner top corner of the eye, cutting it into a scowl.
    color(green) translate([4.4, -9.0, 1.8]) rotate([0, 0, 18]) rotate([0, -30, 0]) scale([3.6, 1.1, 1.3]) sphere(1, $fn = 14);
  }
}

// ---- ears: big flat leaves either side of the crown, tipped outwards, a brown patch at the inner base. The art's
// near ear outline, centred on x = 0 and the head's z.
ear = [[-5, 8.5], [-4.2, 11.3], [-2.5, 12.9], [0, 13.6], [3, 13.7], [4.7, 13.1], [5.1, 10.5], [4.8, 7.5], [3.5, 5], [1, 3.3],
       [-2, 3], [-4.2, 4.8]];
earVein = [[-2.5, 12.3], [0, 13.1], [3.8, 12.9], [4.4, 9.5], [2.5, 8.7], [0.5, 9.7], [-1.5, 10.5]];
earBase = [[-2.3, 8], [-0.4, 7.7], [-0.4, 4.8], [-2.3, 2.9], [-3, 2.9], [-3, 4.5], [-4.1, 5.3], [-3.8, 6.6]];
headT() mirror_x() translate([10.5, 0.5, 0]) rotate([0, 16, 0]) {
  plate(ear, 1.8, 0.8, green);
  translate([0, -0.2, 0]) plate(earVein, 1.8, 0.4, greenLt, grow = 0);
  translate([0, -0.3, 0]) plate(earBase, 1.8, 0.4, bark);
}
// ---- twig crown: the art's brown twigs, standing on top of the head between the ears.
twigPts = [[-4.5, 14.6], [-2.6, 14], [-2.6, 13.2], [-3.4, 13.2], [-4.5, 12.2], [-3.4, 11.9], [-3.2, 10.9], [-2.1, 11.7], [-0.8, 11.7], [-0.2, 10.6], [1.4, 10.6], [1.9, 12.5], [1.1, 12.7], [1.1, 13.8], [3.2, 13], [3.5, 14.3], [5.1, 14.6], [4.8, 14], [5.6, 13.8], [5.6, 13], [4.3, 12.7], [3.7, 11.9], [6.7, 11.4], [7.4, 10.6], [4, 10.3], [2.9, 9.8], [1.6, 8], [-0.5, 10.3], [-2.4, 10.3], [-4.5, 7.7], [-5, 10.1], [-5.8, 10.9], [-7.4, 13], [-7.1, 14.3], [-6.1, 14.3], [-5, 13]];
headT() translate([0, 0.5, 0]) plate(twigPts, 2.0, 0.2, bark, grow = 0.3);

// ---- front legs: thick, from the shoulder straight down under the chest, a bark band at the wrist, cream paws with
// three brown claws pointing forward.
mirror_x() {
  limb([6.5, -5, 13], [6.8, -9, 4.5], 4.0, 3.3, green);
  color(bark) translate([6.8, -9.2, 5.6]) scale([3.5, 3.5, 1.4]) sphere(1, $fn = 18);
  color(cream) hull() { translate([6.8, -9.5, 2]) scale([3.3, 3.3, 2]) sphere(1, $fn = 18); translate([6.8, -12, 1.6]) scale([2.8, 2.4, 1.6]) sphere(1, $fn = 16); }
  for (k = [-1, 0, 1]) spike([6.8 + k * 1.3, -13.6, 1.4], [k * 0.3, -1.8, -0.2], 0.7, 0.15, barkLt);
}

// ---- hind legs: big round haunches with cream feet stepping forward.
mirror_x() {
  ell([4.6, 5.2, 5.4], [8.6, 5.2, 6.4], green);
  color(greenLt) intersection() { translate([8.6, 5.2, 6.4]) scale([4.9, 5.5, 5.7]) sphere(1, $fn = 20); translate([12.6, 4.2, 7.4]) scale([2, 3.5, 3]) sphere(1, $fn = 14); }
  color(cream) hull() { translate([8.6, 4.2, 2]) scale([3.2, 3.5, 2]) sphere(1, $fn = 18); translate([8.6, 0.8, 1.6]) scale([2.8, 2.5, 1.6]) sphere(1, $fn = 16); }
  for (k = [-0.8, 0.8]) color(greenDk) translate([8.6 + k, -1.6, 1.6]) scale([0.15, 0.4, 1.2]) sphere(1, $fn = 6);
}

// ---- tail: the art's S-curling vine read off its profile (sheet x becomes depth behind the rump), trailing behind
// and rising tall with a lean to +X (the side the art draws it on), so it stands clear of the head and the body at
// three-quarter; bark wraps, a green bud and the leaf at the tip.
T = [[1.0, 8.0, 8.5], [1.9, 13.0, 10.2], [2.8, 14.6, 13.0], [3.7, 14.8, 15.8], [4.6, 13.5, 18.6], [5.5, 13.0, 21.4],
     [6.4, 13.4, 24.2], [7.3, 14.6, 26.2], [8.1, 16.5, 27.1], [8.8, 18.5, 26.2], [9.3, 19.8, 24.2], [9.6, 20.4, 21.8]];
TR = [2.6, 2.4, 2.2, 2.1, 2.0, 1.95, 1.9, 1.85, 1.8, 1.75, 1.7, 1.7];
for (i = [0 : len(T) - 2]) {
  w = (i == 2 || i == 5 || i == 8 || i == 9);
  limb(T[i], T[i + 1], TR[i] + (w ? 0.25 : 0), TR[i + 1] + (w ? 0.25 : 0), w ? barkLt : green);
}
color(green) translate([9.7, 20.5, 20.9]) scale([1.9, 2.3, 2.3]) sphere(1, $fn = 14);
// The leaf: the art's outline (its root corner (22.1, 25) moved to the vine's crest, 1.25 times the size), standing
// upright and turned 50 deg from +X towards the back so it faces the three-quarter camera instead of edge-on.
leaf = [[27.6, 29], [29.2, 28.7], [28.2, 27.9], [28.7, 26.9], [27.4, 25.8], [27.6, 24.5], [27.1, 23.4], [24.2, 23.2], [23.7, 24.8], [22.4, 25], [22.1, 27.4], [24.5, 27.2], [25.5, 28.2], [26.1, 28.5]];
leafVein = [[24, 26.5], [27, 28.5], [28, 28], [26.5, 25.5], [24.5, 24.5]];
function leafL(pts) = [for (p = pts) (p - [22.1, 25]) * 1.25];
translate([8.6, 17.6, 26.4]) rotate([0, 0, 50]) {
  plate(leafL(leaf), 1.0, 0.4, green);
  translate([0, -0.15, 0]) plate(leafL(leafVein), 1.0, 0.3, moss, grow = 0);
}
