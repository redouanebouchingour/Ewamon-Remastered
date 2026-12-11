// Serpyre: a green sea serpent rearing out of a coil on the ground, built in the game stance (facing -Y, the art read
// for its look, not its turned pose).
// Checklist (front sheet, x / z):
//   head   in profile facing the viewer's left: skull x -6..0 z 26..34, long blunt snout to x -12.5 (z 27..30.5)
//   face   one red angry eye (x -6.6..-5.2, z 29.3..31.5, white glint at its front), a nostril at x -10 z 28.3,
//          a dark open mouth line z 27, cream lower jaw x -6.5..-3 z 26..28, two white fangs (x -12 and x -7)
//   horn   orange serrated crest of four leaning points on the forehead, x -11.5..-7.5 z 30.6..38.6
//   mane   blue blades fanning up and back off the crown and down the nape, tips (-4.6, 40), (2.9, 38.7), (6.6, 33.3),
//          (4.8, 27.7), (4.8, 24.5); navy roots, brighter blue tips
//   neck   cream throat x -5.4..-2.5 z 21.6..25; frosty white ruff z 18..25, x -8.5..5, jagged lower edge
//   body   S rising out of the coil, cream belly on the front-left x -11.4..-4.4 z 4.4..18.7
//   arms   thin, clawed: the far one out to x -13 z 18 with claws hanging to z 14.5, the near one x 0..3 z 13.6..17.5
//   coil   ring on the ground x -6..12.5 z 0..12, dark segment bands, khaki underside at the front
//   tail   rises behind on the right (x 8.5..11, z 8..17) into a spiked leaf fin x 10.3..14.4 z 17..27
//   back   the mane fans wide, the ruff wraps round, the tail fin stands on the viewer's left
include <lib.scad>

green = [0.17, 0.47, 0.39];
greenDk = [0.09, 0.33, 0.33];
greenHi = [0.3, 0.6, 0.47];
belly = [0.8, 0.85, 0.6];
bellyDk = [0.61, 0.67, 0.48];
mane = [0.23, 0.4, 0.66];
maneDk = [0.16, 0.25, 0.44];
maneHi = [0.34, 0.56, 0.86];
horn = [1.0, 0.7, 0.28, NOGLOW];
hornHi = [1.0, 0.84, 0.45, NOGLOW];
hornDk = [0.6, 0.4, 0.16];
ruff = [0.88, 0.95, 0.97];
ruffDk = [0.62, 0.77, 0.86];
claw = [0.8, 0.88, 0.94];
ink = [0.03, 0.08, 0.09];
red = [0.9, 0.16, 0.12, NOGLOW];

// Game stance: the head faces -Y with both eyes, the upright body rises on x = 0 out of the front of a coil that rings
// round under and behind it, the arms are mirrored and the finned tail rises off the back of the coil.
HEAD_P = [0, -2, 29.5];
HEAD_RZ = 0;
HEAD_PITCH = 11;   // the head dips its nose a little, so the long snout's top reads from the front and the 3/4 camera
EYE_YAW = 62;   // the eyes sit on the sides of the head, turned forward so both look ahead

// A straight prism along Y of an [x, z] outline (front-facing markings on the symmetric body).
module fprism(pts) { rotate([90, 0, 0]) linear_extrude(height = 120, center = true) polygon(pts); }

// ---- Coil: a ring of tail lying on the ground under and behind the upright body, closing in at the front.
coil = [for (a = [-90 : 30 : 240]) [7 * cos(a), 3 + 6 * sin(a), 3.8]];
coilR = [for (i = [0 : len(coil) - 1]) 3.9 - i * 0.04];
chain(coil, coilR, green);
// Darker segment bands across the coil.
for (i = [1 : len(coil) - 2]) {
  a = -90 + i * 30;
  color(greenDk) translate(coil[i]) rotate([0, 0, a]) scale([1, 0.2, 1]) sphere(coilR[i] + 0.06, $fn = 18);
}
// Khaki underside along the outer bottom edge of the coil.
coilBelly = [for (i = [0 : len(coil) - 1]) let(a = -90 + i * 30, r = coilR[i]) coil[i] + [cos(a), sin(a), 0] * r * 0.45 + [0, 0, -r * 0.45]];
chain(coilBelly, [for (r = coilR) r * 0.58], bellyDk);

// ---- Tail rising off the back right of the coil, ending in a spiked leaf fin that faces forward.
TAIL = [[3.5, 8.2, 4.5], [4.5, 9.8, 8], [3.7, 10.4, 11.5], [4.3, 10.9, 15], [5.2, 11.4, 18.5]];
TAIL_R = [3, 1.9, 1.3, 1.15, 0.9];
chain(TAIL, TAIL_R, green);
FIN_X = -7.2;
finPts = [for (q = [[12.9, 27.4], [14.5, 24.6], [13.8, 23.5], [14.5, 19.5], [13.4, 17.3], [11.6, 17.3], [11.3, 19.3], [10.2, 20.2],
          [10.2, 22.7], [11.4, 23.0]]) [q[0] + FIN_X, q[1]]];
FIN_Y = 11.4;
translate([0, FIN_Y, 0]) {
  // pillow-thick fin, its rib darker
  plate(finPts, 1.4, 0.4, green, grow = 0.2);
  color(greenDk) hull() { translate([12.2 + FIN_X, 0, 17.5]) sphere(0.55, $fn = 10); translate([12.7 + FIN_X, 0, 26]) sphere(0.3, $fn = 8); }
}

// ---- Upright body: rising out of the front of the coil with a gentle S front to back, the neck up into the head.
BODY = [[0, -3.4, 4.6], [0, -4.2, 10], [0, -3.4, 15], [0, -2.4, 19.5], [0, -1.8, 24], [0, -1.6, 27.5]];
BODY_R = [4.6, 4.2, 3.7, 3.0, 2.7, 2.6];
chain(BODY, BODY_R, green);
// Cream belly down the front of the body and up the throat, laid flush on the body's front.
bellyPts = [[-2.6, 0.6], [-3.4, 3], [-3.6, 7], [-3.4, 11], [-3.0, 14], [-2.4, 17], [-1.8, 19.4], [1.8, 19.4], [2.4, 17],
            [3.0, 14], [3.4, 11], [3.6, 7], [3.4, 3], [2.6, 0.6]];
throatPts = [[-1.5, 20.6], [-1.6, 27.2], [1.6, 27.2], [1.5, 20.6]];
module bodyFront(c) chain([for (p = BODY) p + [0, -2.2, 0]], [for (r = BODY_R) r + 0.3], c);
color(belly) intersection() {
  chain([for (p = BODY) p + [0, -0.1, 0]], [for (r = BODY_R) r + 0.2], belly);
  union() { fprism(bellyPts); fprism(throatPts); }
  bodyFront(belly);
}
// Belly plate lines.
color(bellyDk) intersection() {
  chain([for (p = BODY) p + [0, -0.15, 0]], [for (r = BODY_R) r + 0.28], bellyDk);
  union() for (z = [6.5, 9.5, 12.5, 15.5]) fprism([[-6, z], [6, z], [6, z + 0.6], [-6, z + 0.6]]);
  fprism(bellyPts);
  bodyFront(bellyDk);
}

// ---- Frost ruff round the neck: flat jagged petals spreading out and down, white over pale blue.
RUFF_C = [0, -1.9, 22.6];
RUFF_TILT = [12, 0, 0];   // the collar rises towards the back
translate(RUFF_C) rotate(RUFF_TILT) {
  color(ruff) scale([1, 1, 0.5]) sphere(4.1, $fn = 24);
  for (k = [0 : 15]) let(a = k * 360 / 16 + 11.25, up = k % 2 == 0)
    color(up ? ruff : ruffDk) translate([0, 0, up ? 0.5 : -0.2]) rotate([0, 0, a]) hull() {
      translate([2.8, 0, 0]) scale([1.2, 2.0, 0.6]) sphere(1, $fn = 10);
      for (s = [-1, 1]) translate([up ? 4.4 : 4.7, s * 0.8, up ? -1.0 : -1.6]) sphere(0.4, $fn = 6);
      translate([up ? 5.4 : 5.7, 0, up ? -1.9 : -2.7]) sphere(0.2, $fn = 6);
    }
}

// ---- Arms: thin, held a little out and forward, three white claws hanging from each hand; mirrored.
ARM_L = [[2.6, -4.6, 16.8], [6.6, -6.0, 18.0], [8.0, -6.6, 16.2]];
ARM_R = [for (p = ARM_L) [-p[0], p[1], p[2]]];
module arm(pts) {
  chain(pts, [1.1, 0.95, 0.85], green);
  for (a = [-35, 0, 35]) spike(pts[2] + [0.5 * sin(a), -0.5 * cos(a), -0.4], [0.35 * sin(a), -0.35 * cos(a), -1.5], 0.32, 0.05, claw);
}
arm(ARM_R);
arm(ARM_L);

// ---- Head, in its own frame: skull at the origin, snout along -Y. Head (y, z) = sheet (x + 3.2, z - 29.5).
// Skull and a blunt, flat-topped snout (hull of an ellipsoid skull and four rounded corners at each snout station).
SKULL = [[[2.9, 3.4, 3.5], [0, -0.4, 0.6]], [[0.95, 0.95, 0.95], [1.3, -4.8, 1.2]], [[0.95, 0.95, 0.95], [-1.3, -4.8, 1.2]],
         [[0.95, 0.95, 0.95], [1.35, -4.8, -1.3]], [[0.95, 0.95, 0.95], [-1.35, -4.8, -1.3]],
         [[0.85, 0.85, 0.85], [0.85, -10.4, 0.55]], [[0.85, 0.85, 0.85], [-0.85, -10.4, 0.55]],
         [[0.85, 0.85, 0.85], [0.9, -10.4, -1.15]], [[0.85, 0.85, 0.85], [-0.9, -10.4, -1.15]]];
// Lower jaw (hinged at the back of the mouth, dropped a little open), cream.
JAW = [[[1.9, 2.2, 1.2], [0, -1.8, -3.0]], [[1.1, 1.3, 0.7], [0, -7.8, -3.0]]];
// Mane blades in sheet coordinates: [root x, root z, tip x, tip z, root half-width, root half-thickness, bow]. Each
// blade is a flat leaf that bows (bow = sideways bulge at its middle, in units) so the tips sweep back like the art's
// swept mane, and their lengths and widths differ, so the mane reads as one swept mass, not a crown of even spikes.
BLADES = [[-4.0, 33.2, -4.2, 40.4, 2.4, 0.8, 1.5], [-1.6, 32.8, 3.6, 39.2, 3.4, 0.85, 1.7], [-0.6, 30.8, 7.4, 33.0, 3.2, 0.85, 1.4],
          [-0.6, 29.0, 5.0, 27.2, 2.6, 0.8, 0.8], [-0.8, 27.4, 2.6, 24.8, 2.0, 0.75, 0.5], [-1.2, 26.0, 0.2, 23.4, 1.5, 0.65, 0.3],
          [-5.8, 33.0, -6.8, 36.6, 1.4, 0.6, 0.6]];
// Orange forehead crest, an outline in the head's (y, z) plane.
HORN = [[-8.6, 1.2], [-8.8, 3.1], [-7.8, 2.9], [-8.1, 5.1], [-7.2, 4.7], [-7.4, 7.3], [-6.6, 6.9], [-6.6, 8.7], [-5.8, 8.5],
        [-5.2, 9.3], [-4.8, 6.5], [-4.2, 5.1], [-4.0, 2.6], [-6.4, 1.4]];
MANE_CORE = [[-4.2, 33.2], [-3.0, 34.6], [0.2, 34.8], [2.0, 32.0], [1.8, 29.8], [1.0, 27.6], [0.2, 25.4], [-1.4, 25.2],
             [-2.4, 30.0]];
MANE_SPLAY = [24, 36, 44, 50];   // degrees each side, per back blade (up, back, nape, low nape)
MANE_SPLAY_K = [0.72, 0.85, 0.66, 0.8];   // the splayed copies shorter than the middle row, each by its own amount
function hq(sx, sz) = [0, sx + 3.2, sz - 29.5];
// A blade: a flat bowed leaf, wide at its root (two flat balls across the blade), still broad at its bowed middle and
// tapering to a point; k shortens it towards its root.
function bladePts(b, k = 1) = let(r = hq(b[0], b[1]), t0 = hq(b[2], b[3]), t = r + (t0 - r) * k, d = t - r,
  n = [0, -d[2], d[1]] / norm(d), m = r + d * 0.5 + n * b[6] * k) [r, m, t, n];
module blade(b, x, k = 1) {
  q = bladePts(b, k); r = q[0]; m = q[1]; t = q[2]; n = q[3];
  hull() {
    for (s = [-1, 1]) translate(r + n * s * b[4] * 0.55 + [x, 0, 0]) scale([b[5], b[4] * 0.5, b[4] * 0.5]) sphere(1, $fn = 12);
    for (s = [-1, 1]) translate(m + n * s * b[4] * 0.32 + [x * 0.75, 0, 0]) scale([b[5] * 0.7, b[4] * 0.3, b[4] * 0.3]) sphere(1, $fn = 10);
  }
  hull() {
    for (s = [-1, 1]) translate(m + n * s * b[4] * 0.32 + [x * 0.75, 0, 0]) scale([b[5] * 0.7, b[4] * 0.3, b[4] * 0.3]) sphere(1, $fn = 10);
    translate(t + [x * 0.5, 0, 0]) sphere(0.2, $fn = 6);
  }
}
// The brighter blue upper half of a blade: its upper side out to the tip, a hair proud.
module bladeHi(b, x, k = 1) {
  q = bladePts(b, k); r = q[0]; m = q[1]; t = q[2]; n = q[3];
  hull() {
    translate(r + n * b[4] * 0.55 + [x, 0, 0]) scale([b[5] + 0.08, b[4] * 0.5 + 0.06, b[4] * 0.5 + 0.06]) sphere(1, $fn = 12);
    translate(r + n * b[4] * 0.05 + [x, 0, 0]) scale([b[5] + 0.08, b[4] * 0.3, b[4] * 0.3]) sphere(1, $fn = 10);
    translate(m + n * b[4] * 0.32 + [x * 0.75, 0, 0]) scale([b[5] * 0.7 + 0.08, b[4] * 0.3 + 0.06, b[4] * 0.3 + 0.06]) sphere(1, $fn = 10);
  }
  hull() {
    translate(m + n * b[4] * 0.32 + [x * 0.75, 0, 0]) scale([b[5] * 0.7 + 0.08, b[4] * 0.3 + 0.06, b[4] * 0.3 + 0.06]) sphere(1, $fn = 10);
    translate(m + n * b[4] * 0.02 + [x * 0.75, 0, 0]) scale([b[5] * 0.7 + 0.08, 0.3, 0.3]) sphere(1, $fn = 8);
    translate(t + n * 0.05 + [x * 0.5, 0, 0]) sphere(0.23, $fn = 6);
  }
}
translate(HEAD_P) rotate([0, 0, HEAD_RZ]) rotate([HEAD_PITCH, 0, 0]) {
  blob(SKULL, green);
  // brighter top of the snout, a long tapering band from the brow to the nose, so its length reads
  color(greenHi) hull() { ell([1.25, 1.2, 0.45], [0, -4.6, 1.8]); ell([0.7, 0.9, 0.38], [0, -10.0, 1.05]); }
  // lower jaw, cream, with the dark open mouth between the jaws
  translate([0, 0.5, -2.2]) rotate([-9, 0, 0]) translate([0, -0.5, 2.2]) {
    blob(JAW, belly);
    ell([1.25, 4.1, 0.45], [0, -6.0, -2.25], ink);
  }
  ell([1.3, 4.1, 0.55], [0, -6.9, -2.0], ink);
  // cream cheeks under the eyes, running back into the throat
  mirror_x() ell([0.55, 2.2, 1.0], [1.75, -1.8, -1.6], belly);
  // fangs: a small one at the snout tip, a long one at the corner of the mouth
  mirror_x() {
    spike([1.0, -10.4, -1.9], [0, -0.1, -1.2], 0.34, 0.06, claw);
    spike([1.45, -4.6, -2.1], [0, 0, -2.3], 0.44, 0.07, claw);
    ell([0.3, 0.4, 0.3], [0.75, -10.5, 0.45], ink);   // nostril
  }
  // eyes: big red slanted almonds in a dark socket, a white glint at the front corner, a skin brow scowling over them
  mirror_x() {
    color(ink) translate([2.25, -2.2, 1.0]) rotate([0, 0, EYE_YAW - 90]) rotate([22, 0, 0]) scale([0.7, 1.75, 1.35]) sphere(1, $fn = 16);
    translate([2.45, -2.3, 0.95]) rotate([0, 0, EYE_YAW]) rotate([0, -22, 0]) {
      scale([1, 0.75, 0.74]) eye([0, 0, 0], 1.5, iris = red, sclera = red, pupil = [0.5, 0.06, 0.06], lid = 0.3,
                                lid_tilt = 18, lid_c = green, slit = 0.7, shine = false, lid_dir = 1);
      color("white") translate([-0.75, -0.55, -0.1]) scale([0.32, 0.25, 0.42]) sphere(1, $fn = 8);
    }
    // brow: a wedge of skin over the eye, low over the snout end, so the face scowls
    translate([2.45, -2.3, 0.95]) rotate([0, 0, EYE_YAW]) color(green) hull() {
      translate([1.3, 0.35, 1.45]) scale([0.5, 0.45, 0.28]) sphere(1, $fn = 10);
      translate([-1.4, 0.3, 0.75]) scale([0.5, 0.45, 0.28]) sphere(1, $fn = 10);
      translate([0, 1.1, 1.2]) scale([1.0, 0.4, 0.4]) sphere(1, $fn = 10);
    }
  }
  // serrated orange crest on the forehead, its back edge darker
  color(horn) rotate([90, 0, 90]) linear_extrude(height = 0.8, center = true) offset(r = 0.25) polygon(HORN);
  color(horn) rotate([90, 0, 90]) linear_extrude(height = 1.5, center = true) offset(r = -0.15) polygon(HORN);
  color(hornHi) rotate([90, 0, 90]) linear_extrude(height = 1.7, center = true) offset(r = -0.7) polygon(HORN);
  color(hornDk) hull() { translate([0, -4.3, 2.4]) sphere(0.55, $fn = 8); translate([0, -5.2, 8.8]) sphere(0.3, $fn = 8); }
  // mane: soft tapered blades fanning up and back, navy with a brighter blue upper half; a pair splayed to each side
  // behind the middle row gives it volume from above and from the back
  // the mane's core behind the crown, filling the blades' roots out to the notches between them
  color(mane) hull() for (q = MANE_CORE) translate(hq(q[0], q[1])) scale([1.6, 1.2, 1.2]) sphere(1, $fn = 10);
  for (b = BLADES) {
    color(maneDk) blade(b, 0);
    color(mane) bladeHi(b, 0);
  }
  // the back blades again, splayed out to each side, so the mane fans wide from the front as the art's does
  for (s = [-1, 1], i = [1 : 4]) rotate([0, s * MANE_SPLAY[i - 1], 0]) {
    color(maneDk) blade(BLADES[i], 0, MANE_SPLAY_K[i - 1]);
    color(mane) bladeHi(BLADES[i], 0, MANE_SPLAY_K[i - 1]);
  }
}
