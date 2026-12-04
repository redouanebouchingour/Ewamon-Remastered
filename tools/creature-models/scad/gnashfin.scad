// Gnashfin: a stubby blue shark pup standing upright, a huge toothy grin, a purple X scar, dorsal fin and tail fin.
include <lib.scad>

// Checklist (front sheet, 40 units tall):
// - Head: a big rounded shark head, sheet x -16.9..8.1, z 13..33, turned 35 deg towards the creature's right (-X) as
//   drawn: the art sees it almost side-on, snout to the viewer's left. Navy cranium and snout top.
// - Face: ONE eye shows (the near, +X one) at sheet (-1, 24): cream, big blue iris low towards the snout, slit pupil,
//   an angry light-blue lid with a thick ink edge slanting down to the snout. The far eye sits on the far side of the
//   head (hidden from the front, as in the art).
// - Grin: a crescent from the snout tip (-15, 22) to the cheek (4, 22.5), lowest at z 14 (x -6), filled with big cream
//   triangle teeth, 8 down and 7 up, ink zigzag between. Light-blue upper lip band rising into a patch round the eye,
//   light-blue lower lip and chin running into the belly. Purple X scar on the snout top at (-10, 25).
// - Dorsal fin on the crown, top (4.5, 39.5), torn notches on its trailing edge.
// - Small fin off the +X shoulder behind the head (tip peeks at (12, 22) in front, big in the back art).
// - Arms: the -X pectoral fin sticks out to the viewer's left (tip -17, 11), navy over light blue; the +X one hangs
//   by the side (3, 15) -> (11, 7) with a light-blue leading edge and a dark tip.
// - Body: navy, light-blue belly (x -10..-1, z 5..14) and a light-blue band round the bottom (back art).
// - Legs: navy thighs, light-blue shins and feet. Tail out the back to the viewer's right, a big forked tail fin in
//   the picture plane at sheet x 9..17, z 5.6..19.9 with notches.

navy = [0.16, 0.26, 0.44];
blue = [0.28, 0.56, 0.81];
cream = [0.97, 0.92, 0.79];
ink = [0.09, 0.11, 0.15];
scar = [0.51, 0.34, 0.5];
irisC = [0.13, 0.42, 0.82];
pupilC = [0.03, 0.06, 0.15];

// ---- Picture-plane helpers.
// Keep only what lies in front of depth d (pp frame: -y is towards the viewer).
module front(d) pp(0) translate([-60, -60, -10]) cube([120, 60 + d, 80]);

// ---- Head: built in its own frame (faces local -Y), turned HR about Z and set at H.
H = [-1, -6.7, 0];
HR = -35;
module headFrame() translate(H) rotate([0, 0, HR]) children();
// The front sheet's prism, written inside headFrame().
module camPrism(pts) rotate([0, 0, -HR]) translate(-H) prism(pts);
module camPrism2() rotate([0, 0, -HR]) translate(-H) pp(0) rotate([90, 0, 0]) linear_extrude(height = 120, center = true) children();

module headVol(g = 0) hull() {
  translate([0, 2, 23.5]) scale([10 + g, 10 + g, 9.3 + g]) sphere(1, $fn = 36);   // cranium
  translate([0, -6, 21]) scale([8 + g, 7.5 + g, 6.5 + g]) sphere(1, $fn = 32);    // snout
  translate([0, -4, 17.5]) scale([8.5 + g, 7 + g, 4.5 + g]) sphere(1, $fn = 28);  // chin
}
// A marking on the head: the front sheet's outline laid on the near (+X) side, mirrored onto the far side.
module headMark(g, c) color(c) mirror_x() intersection() {
  headVol(g);
  children();
  translate([0, -30, 0]) cube([30, 60, 60]);
}

// Face: the light-blue upper lip band, the patch round the eye and the chin.
FACE = [[-17.4, 21], [-17.4, 24.8], [-15.6, 25.6], [-14.2, 25.1], [-12.6, 23.1], [-11.2, 22], [-8, 21.5], [-4.9, 21.8],
        [-4.1, 23.2], [-3.3, 24.9], [-2.1, 27.1], [-0.9, 29.6], [0.6, 29.6], [2.2, 27.4], [3.6, 25.6], [5.2, 24.3],
        [6.2, 22], [6, 19], [4.8, 16.5], [2.8, 14.2], [0, 12.5], [-3, 11.5], [-7, 11.2], [-10.5, 12.2], [-13, 13.8],
        [-15.2, 16], [-16.8, 18.5]];
// The grin's ink outline.
MOUTH = [[-15.5, 22.1], [-12.9, 21.3], [-11.1, 20.4], [-9.5, 19.9], [-5.7, 19.9], [-3.2, 20.3], [-0.7, 21], [1.2, 21.8],
         [2.4, 22.5], [4.1, 22.9], [4.3, 22.1], [3.3, 19.4], [1.5, 16.7], [-0.7, 15.1], [-4.5, 14], [-6.3, 13.7],
         [-8.2, 14], [-10.7, 15], [-12.9, 16.6], [-14.4, 18.2], [-15.4, 20]];
// Teeth: zigzag points on the inner upper and lower lip lines.
function uz(x) = lookup(x, [[-15.2, 21.5], [-12.9, 20.8], [-11.1, 19.9], [-9.5, 19.4], [-5.7, 19.4], [-3.2, 19.8],
                            [-0.7, 20.5], [1.2, 21.3], [2.4, 22], [3.8, 22.4]]);
function lz(x) = lookup(x, [[-15, 20], [-14.1, 18.6], [-12.9, 17.1], [-10.7, 15.5], [-8.2, 14.5], [-6.3, 14.2],
                            [-4.5, 14.5], [-0.7, 15.6], [1.2, 17.1], [2.9, 19.6], [3.8, 22]]);
UX = [-15, -13.3, -11.2, -8, -4.2, -1, 1.4, 2.9, 3.8];
LX = [-14.3, -12.3, -9.7, -6.2, -2.7, 0.2, 2.2, 3.4];
// Upper teeth hang from the upper lip, their tips 85 % of the way down; lower teeth rise from the lower lip.
module upperTeeth() offset(delta = -0.2) for (i = [0 : len(UX) - 2])
  polygon([[UX[i], uz(UX[i])], [UX[i + 1], uz(UX[i + 1])], [LX[i], uz(LX[i]) * 0.15 + lz(LX[i]) * 0.85]]);
module lowerTeeth() offset(delta = -0.2) for (i = [0 : len(LX) - 2])
  polygon([[LX[i], lz(LX[i])], [LX[i + 1], lz(LX[i + 1])], [UX[i + 1], lz(UX[i + 1]) * 0.15 + uz(UX[i + 1]) * 0.85]]);
// Purple X scar on the snout top.
SCAR1 = [[-8.2, 28.3], [-8.9, 28.4], [-11.5, 22.3], [-10.8, 22.1]];
SCAR2 = [[-12.2, 26.3], [-12.1, 25.5], [-8.1, 24.8], [-8.2, 25.6]];

// The near eye, in the head frame: on the side of the head, looking along the snout.
EYE = [9.2, -0.9, 23.9];
EYE_S = 2.6;
EYE_YAW = 70;
EYE_LID = 0.2;
EYE_TILT = 28;
module sharkEye() {
  s = EYE_S;
  eye(EYE, s, iris = cream, sclera = cream, pupil = cream, yaw = EYE_YAW, lid = EYE_LID, lid_tilt = EYE_TILT,
      lid_c = blue, squint = 0, shine = false);
  translate(EYE) rotate([0, 0, EYE_YAW]) {
    // big blue iris low towards the snout, a slit pupil
    color(irisC) translate([-0.22 * s, -s * 0.45 * 0.75, -0.14 * s]) scale([0.66, 0.45, 0.8]) sphere(s, $fn = 18);
    color(pupilC) translate([-0.22 * s, -s * 0.6, -0.1 * s]) scale([0.14, 0.3, 0.5]) sphere(s, $fn = 12);
    // the thick ink edge of the angry lid
    color(ink) intersection() {
      scale([1.13, 0.92, 1.15]) sphere(s, $fn = 20);
      rotate([12, -EYE_TILT * 1.25, 0]) translate([-3 * s, -3 * s, s * (1.15 - 2.3 * EYE_LID) - 0.3]) cube([6 * s, 6 * s, 0.6]);
    }
  }
}

headFrame() {
  color(navy) headVol();
  headMark(0.25, blue) camPrism(FACE);
  headMark(0.4, ink) camPrism(MOUTH);
  headMark(0.55, cream) camPrism2() upperTeeth();
  headMark(0.55, cream) camPrism2() lowerTeeth();
  // the scar is on the near side only
  for (p = [SCAR1, SCAR2]) color(scar) intersection() { headVol(0.35); camPrism(p); translate([0, -30, 0]) cube([30, 60, 60]); }
  mirror_x() sharkEye();
  // Dorsal fin in the head's midplane (sheet x -> local y = (sx + 4.2) / 0.907), torn notches on the trailing edge.
  color(navy) rotate([0, 0, 90]) plate([for (p = [[-4.4, 31.7], [-1.3, 36.1], [4, 39.4], [4.6, 39.6], [5.1, 39.4],
      [4.5, 36.5], [1.8, 33.9], [2.7, 33], [4.2, 33.7], [3.4, 32.6], [4.9, 32.1], [2.9, 31], [5.8, 29.2], [3, 27], [-3, 28]])
      [(p[0] + 4.2) / 0.907, p[1]]], 1.5, 0.3);
}

// ---- Body.
module torsoVol(g = 0) hull() {
  translate([0, -1, 10]) scale([9.2 + g, 8 + g, 6.5 + g]) sphere(1, $fn = 32);
  translate([0, 0, 14.5]) scale([8 + g, 7 + g, 5 + g]) sphere(1, $fn = 28);
}
color(navy) torsoVol();
// Light-blue belly.
BELLY = [[-11, 13.8], [-1.2, 13.8], [-0.6, 12.4], [-1.2, 9], [-0.5, 7.5], [0.8, 6.2], [-3, 4.5], [-8, 4.8], [-11, 7.5]];
color(blue) intersection() { torsoVol(0.25); prism(BELLY); front(-1); }
// Countershading: a light-blue band round the bottom of the body, wavy on the back.
color(blue) intersection() {
  torsoVol(0.2);
  union() {
    translate([-15, -15, 0]) cube([30, 30, 5.6]);
    for (x = [-6 : 3 : 6]) translate([x, 7, 5.6]) scale([1.5, 3, 1.2]) sphere(1, $fn = 10);
  }
}

// Legs: navy thighs, light-blue shins and feet; the -X foot turned out to the viewer's left.
ell([3.2, 3.2, 3.4], [-6.2, -2.6, 7], navy);
ell([2.6, 2.6, 2.2], [-6.5, -3.4, 4], blue);
color(blue) translate([-7, -4.2, 1.8]) rotate([0, 0, -30]) scale([2.7, 3.9, 1.8]) sphere(1, $fn = 20);
ell([3, 3, 3.2], [5.5, -2, 6.5], navy);
limb([5.6, -2.5, 5.5], [6.2, -3.2, 2.5], 2.3, 2.1, blue);
ell([2.6, 3.7, 1.8], [6.4, -3.8, 1.8], blue);

// Arms. The near (+X) fin hangs by the side in front of the body: navy, a light-blue leading edge, a dark tip.
ARM_L = [[2.5, 15.6], [5.5, 16.1], [8.5, 14.6], [10.3, 12.5], [11.3, 10], [11.3, 7.4], [10.5, 6.4], [9.5, 7.4],
         [9.1, 8.6], [8.3, 9.2], [7.3, 8.4], [6, 8.1], [6.6, 10], [5.3, 11.6], [3, 13.2]];
ARM_L_EDGE = [[2.8, 15], [5, 14.8], [7.2, 13], [9.4, 10.6], [10.6, 8], [10.2, 7.2], [9, 8.8], [7, 11], [4.8, 12.9], [2.8, 13.8]];
ARM_L_TIP = [[9.6, 10.3], [11.3, 10.2], [11.3, 7.4], [10.4, 6.4], [9.6, 7.5]];
pp(-6.5) plate(ARM_L, 1.8, 0.4, navy);
pp(-7.2) plate(ARM_L_EDGE, 0.6, 0.2, blue);
pp(-7.2) plate(ARM_L_TIP, 0.6, 0.2, ink);
// The far (-X) fin sticks out to the viewer's left from behind the chin: navy over a light-blue lower half.
ARM_R = [[-8.4, 14.6], [-12.8, 15.4], [-15, 14.3], [-17.2, 11.9], [-17.2, 10], [-15.6, 7.9], [-14.7, 8.4], [-14.2, 9.6],
         [-12.3, 9.9], [-10.6, 11.6], [-8.6, 12]];
ARM_R_LO = [[-17, 10.6], [-15.6, 8.1], [-14.7, 8.4], [-14.2, 9.6], [-12.3, 9.9], [-10.6, 11.6], [-9, 12.1], [-9.5, 13.1],
            [-12, 12.4], [-14, 11.6], [-15.6, 11.2]];
pp(1.5) plate(ARM_R, 1.6, 0.4, navy);
pp(0.9) plate(ARM_R_LO, 0.6, 0.2, blue);

// Small fin off the +X shoulder, behind the head.
SIDE_FIN = [[3, 17], [3, 24], [6, 24.6], [8.6, 24.1], [11.1, 22.6], [13.1, 20.8], [12.6, 20], [10.6, 19.5], [9.9, 18.8],
            [9, 19.2], [6.5, 17]];
pp(1) plate(SIDE_FIN, 1.3, 0.3, navy);

// Tail: a short thick root out the back to the viewer's right, a big forked fin in the picture plane.
chain([[2, 5, 7], [5.5, 8, 9], [8, 9.5, 10.5]], [4.2, 3.2, 2.2], navy);
TAIL_FIN = [[9, 14.2], [11.3, 16.8], [14, 18.8], [17.1, 19.9], [17.1, 18.8], [16, 16.4], [15.4, 15], [14.1, 15.4],
            [13.4, 14.4], [14.3, 13.5], [13.3, 12.7], [13.1, 11.2], [14.7, 7.5], [14.8, 5.6], [13.4, 6.2], [11.7, 7.9],
            [10.6, 9.4], [9, 11]];
pp(4.2) plate(TAIL_FIN, 1.6, 0.4, navy);
