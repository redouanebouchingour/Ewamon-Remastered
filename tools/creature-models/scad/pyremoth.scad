// Pyremoth: Kindlegrub's moth form. A fluffy ash-tan body and head in one egg, a dark V mask joining two slanted
// glowing eyes, feathered grey antennae, a dark Y stripe down the chest, two stubby dark arms and legs with orange
// claws, a plum tail tuft, four flame-edged orange wings with brown-ringed yellow eyespots, embers falling below.
//
// Checklist (front sheet, 40 units tall; the body's centre reads x -2.7 on the sheet, so sheet points go through
// rel() = +2.7 before they meet the scad):
//   head     tan oval x -9.1..3, z 20..32.5, no neck; face turned 6 deg towards the camera
//   eyes     near (-2.5, 26), far (-7.8, 26): orange teardrops with yellow centres, the long axis rising to the outer
//            corner (inner corners low: a glare), each ringed by the dark mask
//   mask     dark V under and round the eyes, its point at (-5.6, 22.7)
//   antennae two grey feather leaves from the head top, tips (5.3, 38.8) and (-11.5, 39.5)
//   chest    dark Y stripe from (-7, 20.6) / (-1.4, 21) down to (-4.9, 10.5)
//   arms     dark stubs, near x -0.5..2.5 z 16.3..21, far x -10..-8, two orange claws each
//   legs     dark, near (-2.5, 7..10.5), far (-6.3, ...), orange claws; the moth hovers, embers fall below to z 0
//   wings    spread flat sideways behind the body: upper pair to (18.2, 39.3), lower pair to (16.5, 6); red rim,
//            orange, a lighter centre, brown-ringed yellow eyespots (upper at (9.3, 26.5), lower at (10, 13.5))
//   back     the same wings from behind, the tan back, the plum tuft low on the near side
include <lib.scad>

tan = [0.70, 0.62, 0.49];
dark = [0.26, 0.23, 0.27];
grey = [0.36, 0.35, 0.36];
rim = [0.86, 0.32, 0.20, NOGLOW];
main = [0.91, 0.41, 0.18, NOGLOW];
light = [0.98, 0.60, 0.17, NOGLOW];
ring = [0.46, 0.23, 0.18];
spot = [0.99, 0.76, 0.21, NOGLOW];
eyeO = [0.97, 0.50, 0.15, GLOW];
eyeY = [0.99, 0.80, 0.25, GLOW];
claw = [0.97, 0.50, 0.15, NOGLOW];
ember = [0.98, 0.60, 0.17, NOGLOW];
plum = [0.55, 0.28, 0.38];

OFF = 2.7;
function rel(pts) = [for (p = pts) [p[0] + OFF, p[1]]];
// the front half of the model along the view (markings painted through a prism stay on the visible side)
module frontHalf(d = 0) pp(0) translate([-50, -60, -50]) cube([100, 60 + d, 100]);

// ---- Body and head: one fluffy egg.
BODY = [0.4, 0, 15];
BODY_R = [7.6, 6.4, 7.0];
HEAD = [0, -0.6, 26.3];
HEAD_R = [6.7, 5.8, 6.4];
HEAD_YAW = 6;
module bodyShape(g = 0) {
  translate(BODY) scale(BODY_R + [g, g, g]) sphere(1, $fn = 32);
  translate(BODY + [0, 0.6, -1.4]) scale([6.2 + g, 5.6 + g, 5.4 + g]) sphere(1, $fn = 24);
}
module headShape(g = 0) translate(HEAD) rotate([0, 0, HEAD_YAW]) scale(HEAD_R + [g, g, g]) sphere(1, $fn = 32);
// the whole fluffy egg: the head and body hulled (a waist between them read as a stack of balls)
module skinShape(g = 0) hull() { bodyShape(g); headShape(g); }
color(tan) {
  skinShape();
}
// ---- Ragged fur, so the egg's outline breaks up like the art's shaggy coat: broad soft lobes lying flat on the skin
// with rounded tips hanging down (never spikes), overlapping into a ruff where the head's fur meets the chest, and a
// few on the cheeks and down the flanks. tuft(a, r, z, s): a lobe at angle a round the body (0 = the front), its root
// on an ellipse of half widths r at height z, size s.
module tuft(a, r, z, s, out = 0) color(tan) translate([(r[0] + out) * sin(a), -(r[1] + out) * cos(a), z]) rotate([0, 0, -a])
  hull() {
    scale([1.6 * s, 0.6 * s, 0.9 * s]) sphere(1, $fn = 14);
    translate([0, -0.2 * s, -0.95 * s]) scale([1.1, 0.7, 1]) sphere(0.72 * s, $fn = 10);
  }
// the ruff: overlapping lobes in a ring, a little lower at the front
for (a = [-160 : 20 : 160]) tuft(a, [6.8, 5.8], abs(a) < 30 ? 21.0 : 21.6, 1.7);
// cheeks
for (a = [-100, -76, 76, 100]) tuft(a, [6.2, 5.2], 27.6, 1.3);
// flanks, and a ragged hem of lobes round the lower body
for (a = [-108, 108]) tuft(a, [7.3, 6.2], 16.2, 1.5);
for (a = [-150 : 30 : 150]) tuft(a, [6.4, 5.4], 10.4, 1.5);

// The dark Y stripe down the chest, painted on the front.
chestPts = [[-7.2, 20.6], [-6.4, 20.8], [-5.2, 19.0], [-3.4, 20.5], [-2.0, 21.3], [-1.4, 20.9], [-2.6, 19.2], [-2.9, 17.0],
            [-3.5, 15.4], [-3.9, 12.2], [-4.4, 10.3], [-5.4, 10.3], [-5.7, 12.2], [-5.9, 15.4], [-6.4, 17.0], [-6.8, 19.0]];
color(dark) intersection() {
  skinShape(0.2);
  prism(rel(chestPts));
  frontHalf(0);
}
// The dark V mask joining the eyes.
maskPts = [[-0.4, 28.5], [-2.8, 28.6], [-3.7, 27.6], [-4.6, 26.5], [-5.6, 25.4], [-6.6, 24.9], [-7.2, 25.4], [-7.4, 26.8],
           [-8.2, 28.0], [-9.0, 27.6], [-8.9, 25.5], [-8.3, 24.2], [-7.0, 23.4], [-5.6, 22.7], [-4.4, 23.0], [-3.3, 23.6],
           [-2.2, 24.1], [-1.3, 24.9], [-0.6, 26.4]];
color(dark) intersection() {
  skinShape(0.18);
  prism(rel(maskPts));
  frontHalf(-0.6);
}

// ---- Face, in the head's frame: slanted glowing eyes on the mask.
EYE = [3.25, -5.05, -0.3];
EYE_YAW = 29;
EYE_TILT = 34;
translate(HEAD) rotate([0, 0, HEAD_YAW]) mirror_x() translate(EYE) rotate([0, 0, EYE_YAW]) rotate([0, EYE_TILT, 0]) {
  color(eyeO) translate([0, 0.25, 0]) scale([1.35, 0.7, 2.25]) sphere(1, $fn = 18);
  color(eyeY) translate([0.05, 0.05, -0.15]) scale([0.92, 0.7, 1.65]) sphere(1, $fn = 16);
}

// ---- Antennae: grey feather leaves with a dark rib, rising up and out from the head top.
leafPts = [[0, 0], [1.5, 0.9], [3, 1.5], [4, 1.3], [5, 1.9], [6.5, 1.6], [7.5, 1.9], [9, 1.3], [10, 0.9], [11.4, 0],
           [10, -0.8], [9, -1.4], [7.5, -1.6], [6.5, -1.9], [5, -1.5], [4, -1.8], [3, -1.3], [1.5, -0.8]];
ANT = [2.0, -1.2, 31.0];
ANT_ROT = [0, -46, 9];
mirror_x() translate(ANT) rotate(ANT_ROT) {
  color(grey) rotate([90, 0, 0]) linear_extrude(height = 0.9, center = true) offset(r = 0.3) scale([1, 1.3]) polygon(leafPts);
  color(dark) rotate([90, 0, 0]) linear_extrude(height = 1.4, center = true) offset(r = 0.25)
    polygon([[0, 0.35], [5, 0.45], [10.5, 0.1], [10.5, -0.1], [5, -0.45], [0, -0.35]]);
}

// ---- Arms and legs: dark stubs with two orange claws each.
mirror_x() {
  limb([6.4, -2.4, 20.6], [6.2, -4.6, 17.0], 1.5, 1.25, dark);
  for (a = [-30, 30]) spike([6.2 + 0.6 * sin(a), -5.1, 16.2], [0.4 * sin(a), -0.5, -1.4], 0.45, 0.06, claw);
  limb([2.3, -3.2, 11.0], [2.5, -4.0, 7.2], 1.3, 1.05, dark);
  for (a = [-30, 30]) spike([2.5 + 0.55 * sin(a), -4.4, 6.6], [0.3 * sin(a), -0.6, -1.2], 0.45, 0.06, claw);
}
// plum tail tuft below the near flank, pointing down and back
color(plum) hull() {
  translate([2.4, 3.8, 10.2]) sphere(1.9, $fn = 12);
  translate([3.4, 5.6, 6.4]) sphere(0.4, $fn = 8);
}

// ---- Wings: layered flame leaves spread flat sideways behind the body (scad XZ plane at y = WING_Y), each layer
// thicker than the one round it so the colours read from both faces; the roots sit inside the body's flanks, so the
// back shows the body between them. Outlines are the near wings off the sheet in span units (u = (sheet x - 2.83) / 0.866).
WING_ROOT = [5.2, 2.0];
upPts = [[-1.5, 21], [2.5, 20.2], [4.2, 20.2], [6.8, 20.4], [8.6, 21.3], [11.5, 22.1], [13.2, 23.3], [14.3, 24.4], [13.5, 24.9],
         [14.3, 26.1], [15.6, 27.5], [16.4, 28.5], [15.9, 29.7], [16.4, 30.5], [17.2, 31.8], [16.7, 32.9], [15.1, 33.3],
         [15.6, 34.8], [16.7, 35.8], [18.0, 37.3], [17.8, 39.2], [16.8, 39.3], [15.2, 37.6], [13.5, 37.6], [12.8, 36.6],
         [11.2, 36.5], [9.9, 35.9], [9.7, 37.6], [8.9, 37.1], [7.6, 35.9], [6.8, 34.8], [5.7, 33.9], [4.2, 33.3], [3.3, 32.7],
         [2.5, 31.6], [1.9, 30.5], [1.35, 29.1], [-1.5, 30]];
loPts = [[-1.5, 15.5], [1.5, 15.3], [2.3, 14.5], [3.7, 13.5], [4.7, 11.5], [6.0, 9.6], [6.8, 8.6], [8.5, 8.3], [9.9, 8.2],
         [11.2, 8.1], [12.4, 7.4], [12.8, 6.3], [14.3, 6.0], [15.6, 7.4], [15.8, 8.75], [15.2, 9.7], [14.3, 10.8], [13.8, 12.1],
         [15.1, 12.0], [15.0, 13.4], [14.1, 15.5], [12.1, 16.6], [11.2, 18.3], [9.0, 19.3], [6.8, 20.0], [2.5, 20.2], [-1.5, 20]];
module layer(t, c) color(c) rotate([90, 0, 0]) linear_extrude(height = t, center = true) children();
module eyespot(p, a, R, r) {
  layer(2.3, ring) translate(p) rotate(a) scale(R) circle(1, $fn = 24);
  layer(2.7, spot) translate(p) rotate(a) scale(r) circle(1, $fn = 20);
}
module wingPair() {
  // upper wing
  layer(0.8, rim) offset(r = 0.45) polygon(upPts);
  layer(1.4, main) offset(r = -0.35) polygon(upPts);
  layer(1.9, light) offset(r = -3.2) offset(r = 0.6) polygon(upPts);
  eyespot([7.4, 26.5], 45, [4.3, 2.1], [3.0, 1.25]);
  // lower wing
  layer(0.8, rim) offset(r = 0.45) polygon(loPts);
  layer(1.4, main) offset(r = -0.35) polygon(loPts);
  layer(1.9, light) offset(r = -2.6) offset(r = 0.6) polygon(loPts);
  eyespot([8.3, 13.6], -59, [2.6, 1.85], [1.7, 1.0]);
}
WING_SWEEP = 10.4;   // swept back so the tips stay symmetric about the art's wing centre
mirror_x() translate([WING_ROOT[0], WING_ROOT[1], 0]) rotate([0, 0, WING_SWEEP]) scale([0.919, 1, 1]) wingPair();

// ---- Embers falling below: little orange diamond flakes.
module flake(sx, z, y, a, s) {
  p = fromSheet(sx + OFF, z, y);
  color(ember) translate(p) rotate([0, a, 30]) hull() {
    translate([0, 0, s * 1.3]) sphere(0.15, $fn = 6);
    translate([0, 0, -s * 1.3]) sphere(0.15, $fn = 6);
    translate([s * 0.6, 0, 0]) sphere(0.22, $fn = 6);
    translate([-s * 0.6, 0, 0]) sphere(0.22, $fn = 6);
    translate([0, 0.3, 0]) sphere(0.22, $fn = 6);
    translate([0, -0.3, 0]) sphere(0.22, $fn = 6);
  }
}
flake(-9.5, 7.0, -1, -30, 1.1);
flake(-6.9, 3.3, -3, 15, 0.8);
flake(-3.3, 1.6, -4, 30, 1.1);
flake(-0.2, 4.1, -3, -10, 1.0);
flake(6.9, 6.7, 0, -40, 1.1);
flake(10.5, 4.0, 1, -35, 0.9);
