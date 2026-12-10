// Gnashfin: a stubby blue shark pup standing upright, a huge toothy grin, a purple X scar, dorsal fin and tail fin.
include <lib.scad>

// Checklist (front sheet, 40 units tall). Game stance (2026-12-09): the art turns the head 35 deg to the creature's
// right and shows one eye; the model looks straight ahead along -Y with both eyes, the grin wide across the snout,
// the pectoral fins mirrored, the tail trailing behind along +Y. The look comes from the art:
// - Head: a big rounded shark head, z 13..33, navy cranium and snout top, as wide as the body and set forward of it.
// - Face: two cream eyes with a big blue iris and a slit pupil, an angry light-blue lid with a thick ink edge slanting
//   down to the nose, each in a light-blue patch rising from the upper lip band.
// - Grin: cheek to cheek across the snout, lowest at z 14 in the middle, the corners up at z 22.5 under the eyes,
//   filled with big cream triangle teeth (9 down, 8 up) with ink between. Light-blue lip band and chin running into
//   the belly. Purple X scar on the snout top, on the viewer's left as drawn.
// - Dorsal fin on the crown, top z 39.5, leaning back, torn notches on its trailing edge.
// - Shoulder fins: one each side behind the head (the back art's big fin), swept back.
// - Arms: the pectoral fins, navy with a light-blue leading edge and a dark tip, hanging a little out from the body.
// - Body: navy, light-blue belly and a light-blue band round the bottom (back art).
// - Legs: navy thighs, light-blue shins and feet. Tail out the back along +Y, a big forked fin in the midplane.
// Polish (2026-12-10): the fins are pillowed (pfin: three stepped layers, thick in the middle, thin at the rim), not
// flat slabs, and the tail runs further back with its fin 1.6x longer so it clears the body at the 3/4 camera.

navy = [0.16, 0.26, 0.44];
blue = [0.28, 0.56, 0.81];
cream = [0.97, 0.92, 0.79];
ink = [0.09, 0.11, 0.15];
scar = [0.51, 0.34, 0.5];
irisC = [0.13, 0.42, 0.82];
pupilC = [0.03, 0.06, 0.15];

// The prism of a front-view [x, z] outline along Y, kept on the front of the part (y < yMax).
module fprism(pts, yMax = 3) intersection() {
  rotate([90, 0, 0]) linear_extrude(height = 120, center = true) polygon(pts);
  translate([-40, -60, -10]) cube([80, 60 + yMax, 80]);
}
module fprism2(yMax = 3) intersection() {
  rotate([90, 0, 0]) linear_extrude(height = 120, center = true) children();
  translate([-40, -60, -10]) cube([80, 60 + yMax, 80]);
}
// A symmetric outline from its +X half (listed from x = 0 at the top round to x = 0 at the bottom).
function sym(half) = concat(half, [for (i = [len(half) - 1 : -1 : 0]) [-half[i][0], half[i][1]]]);

// A fin with a rounded cross-section: the outline in the XZ plane (facing -Y) in three stepped layers, `t` thick in
// the middle and about 0.36 t at the rim. Not slab(): its hull would fill the notches and the tail's fork.
module pfin(pts, t, g = 0) union() for (k = [[0.45, 0.36], [0.1, 0.62], [-0.25, 0.84], [-0.6, 1]])
  rotate([90, 0, 0]) linear_extrude(height = t * k[1] + 2 * g, center = true) offset(r = k[0] + g) polygon(pts);
// Paint an outline's region onto a pfin (both faces), a hair outside it.
module pfinPaint(pts, finPts, t) intersection() {
  pfin(finPts, t, 0.12);
  rotate([90, 0, 0]) linear_extrude(height = 20, center = true) offset(r = 0.3) polygon(pts);
}

// ---- Head: built in its own frame, facing -Y, set at H.
H = [0, -4, 0];
module headFrame() translate(H) children();

module headVol(g = 0) hull() {
  translate([0, 2, 23.5]) scale([10 + g, 10 + g, 9.3 + g]) sphere(1, $fn = 36);   // cranium
  translate([0, -6, 21]) scale([8.6 + g, 7.5 + g, 6.5 + g]) sphere(1, $fn = 32);  // snout
  translate([0, -4, 17.5]) scale([9 + g, 7 + g, 4.5 + g]) sphere(1, $fn = 28);    // chin
  translate([0, -5, 24.5]) scale([10.3 + g, 6.5 + g, 5 + g]) sphere(1, $fn = 28);  // broad face round the eyes
}

// Face: the light-blue upper lip band, the patches round the eyes and the chin (front view, x = 0 at the middle).
FACE = sym([[0, 21.6], [2.2, 22], [2.8, 24.5], [3.6, 28.2], [5.3, 29.9], [7.2, 29.2], [8.8, 26.6], [9.8, 23.4],
            [10.4, 20], [10, 16], [8.6, 13], [5.6, 11], [0, 10.3]]);
// The grin: lip lines (inner) and the ink outline round them.
function uz(x) = lookup(abs(x), [[0, 19.5], [3, 19.8], [5.5, 20.4], [7.5, 21.3], [9.4, 22.5]]);
function lz(x) = lookup(abs(x), [[0, 14.6], [3, 15], [5.5, 16.2], [7.5, 18], [9, 20.4], [9.4, 22.1]]);
MOUTH = sym([[0, 20.1], [3, 20.4], [5.5, 21], [7.5, 21.9], [9, 22.9], [10, 23.2], [10.2, 22.4], [9.7, 20.2],
             [8, 17.4], [5.8, 15.4], [3, 14.3], [0, 13.9]]);
// Teeth: upper teeth hang between UX points, their tips at the LX between; lower teeth rise between LX points.
UX = [-9.4, -7.6, -5.6, -3.5, -1.2, 1.2, 3.5, 5.6, 7.6, 9.4];
LX = [-8.6, -6.6, -4.6, -2.4, 0, 2.4, 4.6, 6.6, 8.6];
module upperTeeth() offset(delta = -0.2) for (i = [0 : len(UX) - 2])
  polygon([[UX[i], uz(UX[i])], [UX[i + 1], uz(UX[i + 1])], [LX[i], uz(LX[i]) * 0.15 + lz(LX[i]) * 0.85]]);
module lowerTeeth() offset(delta = -0.2) for (i = [0 : len(LX) - 2])
  polygon([[LX[i], lz(LX[i])], [LX[i + 1], lz(LX[i + 1])], [UX[i + 1], lz(UX[i + 1]) * 0.15 + uz(UX[i + 1]) * 0.85]]);
// Purple X scar on the snout top, the viewer's left (-X) as drawn.
SCAR1 = [for (p = [[-8.2, 28.3], [-8.9, 28.4], [-11.5, 22.3], [-10.8, 22.1]]) [p[0] + 7.6, p[1] + 3]];
SCAR2 = [for (p = [[-12.2, 26.3], [-12.1, 25.5], [-8.1, 24.8], [-8.2, 25.6]]) [p[0] + 7.6, p[1] + 3]];

// The +X eye, in the head frame: on the front of the face, turned out a little.
EYE = [5.3, -10.1, 24.9];
EYE_S = 2.7;
EYE_YAW = 22;
EYE_LID = 0.2;
EYE_TILT = 28;
module sharkEye() {
  s = EYE_S;
  eye(EYE, s, iris = cream, sclera = cream, pupil = cream, yaw = EYE_YAW, lid = EYE_LID, lid_tilt = EYE_TILT,
      lid_c = blue, squint = 0, shine = false);
  translate(EYE) rotate([0, 0, EYE_YAW]) {
    // big blue iris low towards the nose, a slit pupil
    color(irisC) translate([-0.14 * s, -s * 0.45 * 0.75, -0.14 * s]) scale([0.66, 0.45, 0.8]) sphere(s, $fn = 18);
    color(pupilC) translate([-0.14 * s, -s * 0.6, -0.1 * s]) scale([0.14, 0.3, 0.5]) sphere(s, $fn = 12);
    // the thick ink edge of the angry lid
    color(ink) intersection() {
      scale([1.13, 0.92, 1.15]) sphere(s, $fn = 20);
      rotate([12, -EYE_TILT * 1.25, 0]) translate([-3 * s, -3 * s, s * (1.15 - 2.3 * EYE_LID) - 0.3]) cube([6 * s, 6 * s, 0.6]);
    }
  }
}

DORSAL = [for (p = [[-4.4, 31.7], [-1.3, 36.1], [4, 39.4], [4.6, 39.6], [5.1, 39.4], [4.5, 36.5], [1.8, 33.9], [2.7, 33],
      [4.2, 33.7], [3.4, 32.6], [4.9, 32.1], [2.9, 31], [5.8, 29.2], [3, 27], [-3, 28]]) [(p[0] + 4.2) / 0.907, p[1]]];

headFrame() {
  color(navy) headVol();
  color(blue) intersection() { headVol(0.25); fprism(FACE); }
  color(ink) intersection() { headVol(0.4); fprism(MOUTH); }
  color(cream) intersection() { headVol(0.55); fprism2() upperTeeth(); }
  color(cream) intersection() { headVol(0.55); fprism2() lowerTeeth(); }
  for (p = [SCAR1, SCAR2]) color(scar) intersection() { headVol(0.35); fprism(p); }
  mirror_x() sharkEye();
  // Dorsal fin in the midplane, leaning back (+Y), torn notches on the trailing edge.
  color(navy) rotate([0, 0, 90]) pfin(DORSAL, 2.0);
}

// ---- Body.
module torsoVol(g = 0) hull() {
  translate([0, -1, 10]) scale([9.2 + g, 8 + g, 6.5 + g]) sphere(1, $fn = 32);
  translate([0, 0, 14.5]) scale([8 + g, 7 + g, 5 + g]) sphere(1, $fn = 28);
}
color(navy) torsoVol();
// Light-blue belly on the front.
BELLY = sym([[0, 14.2], [4.6, 13.8], [5.6, 11], [5.4, 7.5], [4, 4.8], [0, 4.4]]);
color(blue) intersection() { torsoVol(0.25); fprism(BELLY, -2); }
// Countershading: a light-blue band round the bottom of the body, wavy on the back.
color(blue) intersection() {
  torsoVol(0.2);
  union() {
    translate([-15, -15, 0]) cube([30, 30, 5.6]);
    for (x = [-6 : 3 : 6]) translate([x, 7, 5.6]) scale([1.5, 3, 1.2]) sphere(1, $fn = 10);
  }
}

// Legs: navy thighs, light-blue shins and feet, under the body.
mirror_x() {
  ell([3.1, 3.1, 3.3], [5.8, -1.6, 6.8], navy);
  limb([6, -2.2, 5.5], [6.3, -2.8, 2.5], 2.3, 2.1, blue);
  ell([2.6, 3.8, 1.8], [6.5, -3.6, 1.8], blue);
}

// Arms: the pectoral fins hang a little out from the sides, swept back; navy, a light-blue leading edge, a dark tip.
// Outlines from the near fin on the front sheet, the shoulder corner (2.5, 15.6) set at SHOULDER.
ARM = [[2.5, 15.6], [5.5, 16.1], [8.5, 14.6], [10.3, 12.5], [11.3, 10], [11.3, 7.4], [10.5, 6.4], [9.5, 7.4],
       [9.1, 8.6], [8.3, 9.2], [7.3, 8.4], [6, 8.1], [6.6, 10], [5.3, 11.6], [3, 13.2]];
ARM_EDGE = [[2.8, 15], [5, 14.8], [7.2, 13], [9.4, 10.6], [10.6, 8], [10.2, 7.2], [9, 8.8], [7, 11], [4.8, 12.9], [2.8, 13.8]];
ARM_TIP = [[9.6, 10.3], [11.3, 10.2], [11.3, 7.4], [10.4, 6.4], [9.6, 7.5]];
SHOULDER = [6.2, -1.5, 15];
ARM_SWEEP = 10;
ARM_FLARE = 14;
module armFrame() translate(SHOULDER) rotate([0, -ARM_FLARE, ARM_SWEEP]) translate([-2.5, 0, -15.6]) children();
mirror_x() armFrame() {
  color(navy) pfin(ARM, 2.2);
  color(blue) pfinPaint(ARM_EDGE, ARM, 2.2);
  color(ink) pfinPaint(ARM_TIP, ARM, 2.2);
}

// Shoulder fins: one each side behind the head, swept back and tipped up a little.
SIDE_FIN = [[3, 17], [3, 24], [6, 24.6], [8.6, 24.1], [11.1, 22.6], [13.1, 20.8], [12.6, 20], [10.6, 19.5], [9.9, 18.8],
            [9, 19.2], [6.5, 17]];
// Root moved in and the fin shortened to 0.75 (2026-12-10): built at the sheet's length and swept back, its tip read
// at sheet x 17 and hid the tail fin; the art has it at 13.
SIDE_S = 0.75;
module sideFinFrame() translate([5, 2.5, 20.5]) rotate([0, 0, 38]) scale([SIDE_S, 1, 1]) translate([-3, 0, -20.5]) children();
mirror_x() sideFinFrame() color(navy) pfin(SIDE_FIN, 1.8);

// Tail: a short thick root out the back, a big forked fin in the midplane (the sheet's x runs back along +Y).
TAIL = [[0, 5, 7], [0, 12.5, 8.2], [0, 20.5, 9.6]];
chain(TAIL, [4.6, 3.7, 2.7], navy);
TAIL_FIN = [[9, 14.2], [11.3, 16.8], [14, 18.8], [17.1, 19.9], [17.1, 18.8], [16, 16.4], [15.4, 15], [14.1, 15.4],
            [13.4, 14.4], [14.3, 13.5], [13.3, 12.7], [13.1, 11.2], [14.7, 7.5], [14.8, 5.6], [13.4, 6.2], [11.7, 7.9],
            [10.6, 9.4], [9, 11]];
TAIL_Y = 20;    // the fin's root (sheet x 9) sits at this y; it runs back TAIL_S times the sheet's length
TAIL_S = 1.6;
color(navy) translate([0, TAIL_Y, 0]) rotate([0, 0, 90]) scale([TAIL_S, 1, 1]) translate([-9, 0, 0]) pfin(TAIL_FIN, 2.0);
