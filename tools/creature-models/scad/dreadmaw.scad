// Dreadmaw: Gnashfin grown into a hulking charcoal pirate shark: a huge grin, a stitched scar, a torn purple bandana
// with a bone charm, ragged navy fringes on its fin-arms and a rusty chain with an anchor hanging off its tail.
include <lib.scad>

// Checklist (front sheet, 40 units tall):
// - Head: a flat shark wedge, sheet x -16..6.7, z 16.5..30.5, turned 35 deg to the creature's right (-X) as drawn:
//   the snout points to the viewer's left, a sharp flare at the back corner (6.7, 29.8). Charcoal.
// - Face: ONE eye shows (the near one) at (-4.5, 25): cream, a magenta iris high towards the snout, an angry ink lid
//   slanting down to the snout. A stitched scar slants over it from (-7.5, 24.8) to (-4.5, 28.8).
// - Grin: cream triangle teeth from the snout (-14, 20.5) to the cheek where it climbs to the eye (-0.8, 24.4), ink
//   zigzag between; a navy upper lip under the snout and a navy lower lip / chin crescent under the teeth.
// - Dorsal fin: tall, tip (0.6, 40), a separate spike on its leading edge (-5.2, 36.3), notches on the trailing edge.
// - Navy ragged side fin off the +X shoulder at (5..10, 21..25.6); big from behind.
// - Torso: charcoal, navy belly (x -11.5..-1, z 4.5..12.5) under a purple bandana, its point at (-7.5, 10), a cream
//   bone charm (-7, 13.5). The bandana drapes over the back to a ragged hem at z 13..16; navy ragged band round the
//   bottom of the back.
// - Arms: thick charcoal fin-arms hanging at the sides, ragged navy lower halves: the near one in front of the body
//   at x -1..7.5, the far one at x -16..-11.
// - Legs: short and thick, charcoal, three cream claws each; the -X foot turned out to the viewer's left.
// - Tail: out the back to the viewer's right, a charcoal blade rising to (16, 21.7), navy underside; an orange chain
//   wound round it and a rusty anchor hanging at (13.3, 4.6..9.7), all drawn flat-on.

char = [0.17, 0.17, 0.21];
navy = [0.19, 0.24, 0.42];
bandana = [0.27, 0.22, 0.46];
cream = [0.97, 0.95, 0.87];
bone = [0.93, 0.89, 0.8];
ink = [0.07, 0.05, 0.08];
rust = [0.72, 0.36, 0.22];
scarC = [0.5, 0.42, 0.42];
irisC = [0.8, 0.3, 0.8];
pupilC = [0.2, 0.03, 0.15];

module front(d) pp(0) translate([-60, -60, -10]) cube([120, 60 + d, 80]);
module back(d) pp(0) translate([-60, d, -10]) cube([120, 60, 80]);
module backPrism(pts) ppBack(0) rotate([90, 0, 0]) linear_extrude(height = 120, center = true) polygon(pts);

// ---- Head: built in its own frame (faces local -Y), turned HR about Z and set at H.
H = [0, -3.8, 0];
HR = -35;
module headFrame() translate(H) rotate([0, 0, HR]) children();
module camPrism(pts) rotate([0, 0, -HR]) translate(-H) prism(pts);
module camPrism2() rotate([0, 0, -HR]) translate(-H) pp(0) rotate([90, 0, 0]) linear_extrude(height = 120, center = true) children();

module headVol(g = 0) hull() {
  translate([0, 1.5, 25]) scale([9.5 + g, 7 + g, 7 + g]) sphere(1, $fn = 36);     // cranium
  translate([0, -6, 24.5]) scale([7.5 + g, 7 + g, 5.5 + g]) sphere(1, $fn = 32);  // snout
  translate([0, -12, 24.5]) scale([4 + g, 3 + g, 2.8 + g]) sphere(1, $fn = 20);   // snout tip
  translate([0, -3, 19.5]) scale([8.5 + g, 8 + g, 3.8 + g]) sphere(1, $fn = 28);  // chin
}
// A marking: the front sheet's outline laid on the near (+X) side of the head, mirrored onto the far side.
module headMark(g, c) color(c) mirror_x() intersection() {
  headVol(g);
  children();
  translate([0, -30, 0]) cube([30, 60, 60]);
}

UPLIP = [[-16.8, 23.4], [-15.5, 24], [-12.5, 23.5], [-9.7, 23.2], [-7.5, 22.5], [-5.5, 21.7], [-4.4, 21], [-6, 20.2],
         [-13.5, 20], [-16.6, 21.4]];
LOWLIP = [[-14.6, 19], [-13.4, 17.1], [-12, 16.3], [-8.6, 15.9], [-5.5, 16.1], [-2.7, 17.3], [-1.1, 19.3], [-0.3, 21.2],
          [-0.1, 24.6], [-2, 22.5], [-6, 20.5], [-12, 20]];
MOUTH = [[-14.4, 20.9], [-13.4, 21], [-9, 20.9], [-6.8, 21.2], [-4.5, 21.6], [-2.8, 22.4], [-1.7, 23.5], [-0.7, 24.7],
         [-0.3, 24.4], [-0.5, 22.6], [-1.4, 21], [-2.8, 19.6], [-4.2, 18.8], [-6, 18.1], [-8.6, 17.6], [-11, 17.3],
         [-12.9, 17.1], [-14, 18], [-14.5, 19.5]];
function uz(x) = lookup(x, [[-14, 20.5], [-13.4, 20.6], [-9, 20.5], [-6.8, 20.8], [-4.5, 21.2], [-2.9, 22], [-1.8, 23],
                            [-0.9, 24.1]]);
function lz(x) = lookup(x, [[-14.1, 19.6], [-13.8, 18.3], [-12.8, 17.5], [-11, 17.7], [-8.6, 18], [-6, 18.5], [-4.2, 19.2],
                            [-2.9, 19.9], [-1.6, 21.2], [-0.9, 22.6], [-0.7, 23.9]]);
UX = [-14, -12.4, -10.4, -8.4, -6.4, -4.6, -3.1, -2, -1];
LX = [-13.3, -11.4, -9.4, -7.4, -5.5, -3.8, -2.5, -1.5];
module upperTeeth() offset(delta = -0.2) for (i = [0 : len(UX) - 2])
  polygon([[UX[i], uz(UX[i])], [UX[i + 1], uz(UX[i + 1])], [LX[i], uz(LX[i]) * 0.15 + lz(LX[i]) * 0.85]]);
module lowerTeeth() offset(delta = -0.2) for (i = [0 : len(LX) - 2])
  polygon([[LX[i], lz(LX[i])], [LX[i + 1], lz(LX[i + 1])], [UX[i + 1], lz(UX[i + 1]) * 0.15 + uz(UX[i + 1]) * 0.85]]);
SCAR = [[-7.6, 24.9], [-7.25, 24.7], [-4.35, 28.75], [-4.7, 28.95]];

// The near eye, in the head frame, on the side of the snout.
EYE = [7, -6.1, 25];
EYE_S = 1.85;
EYE_YAW = 68;
EYE_LID = 0.26;
EYE_TILT = 30;
module sharkEye() {
  s = EYE_S;
  eye(EYE, s, iris = cream, sclera = cream, pupil = cream, yaw = EYE_YAW, lid = EYE_LID, lid_tilt = EYE_TILT,
      lid_c = char, squint = 0, shine = false);
  translate(EYE) rotate([0, 0, EYE_YAW]) {
    // magenta iris high towards the snout, a dark slit pupil
    color(irisC) translate([-0.26 * s, -s * 0.45 * 0.75, 0.04 * s]) scale([0.7, 0.45, 0.8]) sphere(s, $fn = 16);
    color(pupilC) translate([-0.32 * s, -s * 0.6, 0]) scale([0.14, 0.3, 0.45]) sphere(s, $fn = 10);
    color(ink) intersection() {
      scale([1.13, 0.92, 1.15]) sphere(s, $fn = 20);
      rotate([12, -EYE_TILT * 1.25, 0]) translate([-3 * s, -3 * s, s * (1.15 - 2.3 * EYE_LID) - 0.25]) cube([6 * s, 6 * s, 0.55]);
    }
  }
}

headFrame() {
  color(char) headVol();
  headMark(0.25, navy) camPrism(UPLIP);
  headMark(0.25, navy) camPrism(LOWLIP);
  headMark(0.4, ink) camPrism(MOUTH);
  headMark(0.55, cream) camPrism2() upperTeeth();
  headMark(0.55, cream) camPrism2() lowerTeeth();
  // the scar is on the near side only
  color(scarC) intersection() { headVol(0.3); camPrism(SCAR); translate([0, -30, 0]) cube([30, 60, 60]); }
  mirror_x() sharkEye();
  // A swept-back blade off the +X back corner of the head (the front's corner at (6.7, 29.8)).
  color(char) hull() {
    translate([6, 2.5, 27]) scale([1.4, 3, 2]) sphere(1, $fn = 12);
    translate([7.6, 6.8, 28.8]) sphere(0.4, $fn = 8);
    translate([7, 5.5, 27.4]) sphere(0.4, $fn = 8);
  }
  // Dorsal fin in the head's midplane (sheet x -> local y = (sx + 1.9) / 0.907): a spike on its leading edge,
  // notches on the trailing edge.
  color(char) rotate([0, 0, 90]) plate([for (p = [[-7.6, 30.5], [-6.4, 32.4], [-5.5, 35], [-5.2, 36.4], [-4.7, 35.5],
      [-4.3, 34], [-4.3, 35.5], [-3.6, 37.5], [-2.5, 38.8], [-1.2, 39.6], [0.6, 40.1], [0.4, 38.4], [0.2, 37.2],
      [-0.3, 36.5], [0.3, 35.9], [0.3, 35.4], [-0.6, 35], [-0.6, 34.2], [0.3, 34.2], [0, 33.2], [-0.4, 32.8],
      [0.4, 32.4], [0.4, 31.3], [1.8, 30.5], [0, 27.5], [-6, 27.5]]) [(p[0] + 1.9) / 0.907, p[1]]], 1.6, 0.3);
}

// ---- Body.
module torsoVol(g = 0) hull() {
  translate([0, -2, 11.5]) scale([10 + g, 8.5 + g, 7 + g]) sphere(1, $fn = 32);
  translate([0, -1, 17]) scale([9 + g, 8 + g, 6 + g]) sphere(1, $fn = 28);
}
color(char) torsoVol();
// Navy belly under the bandana.
BELLY = [[-12.5, 13], [-0.8, 13], [-0.6, 8], [-1.4, 5.4], [-3, 4.2], [-8, 4.2], [-11.5, 6.5]];
color(navy) intersection() { torsoVol(0.25); prism(BELLY); front(-1); }
// Navy ragged band round the bottom of the back.
color(navy) intersection() {
  torsoVol(0.2);
  union() {
    translate([-15, -15, 0]) cube([30, 30, 6.6]);
    for (a = [-100 : 20 : 100]) translate([11 * sin(a), -2 + 9.5 * cos(a), 6]) rotate([0, 0, -a]) hull() {
      translate([-1.7, 0, 0]) sphere(0.6, $fn = 6);
      translate([1.7, 0, 0]) sphere(0.6, $fn = 6);
      translate([0.5, 0, 3.4 + (abs(a) % 40) / 12]) sphere(0.3, $fn = 6);
    }
  }
}
// The torn purple bandana: a point down the chest, a collar round the neck and a drape over the back with a ragged hem.
BANDANA = [[-13, 18.4], [-12.6, 16.6], [-11.2, 13], [-9.4, 11.5], [-7.5, 9.6], [-6.1, 11.3], [-5.4, 11.1], [-4.4, 12.6],
           [-3.5, 12.4], [-2.5, 14], [0, 15.8], [3, 18], [6, 19.8], [6.5, 23], [-13, 23]];
color(bandana) intersection() { torsoVol(0.45); prism(BANDANA); front(0); }
color(bandana) intersection() { torsoVol(0.45); translate([-15, -15, 19.5]) cube([30, 30, 6]); }
// back sheet x: the creature's +X on the viewer's left
DRAPE = [[-9, 24.5], [-3, 25], [4, 24.5], [10.5, 23.5], [11.5, 21], [9.5, 17.5], [8.5, 16.5], [7, 15.3], [6.2, 16],
         [4.6, 14.6], [3.5, 15.3], [2, 13.4], [0.8, 14], [-0.8, 12.6], [-2, 14.6], [-3.6, 14.2], [-4.6, 16], [-6, 17],
         [-7.6, 19.5], [-9.5, 21]];
color(bandana) intersection() { torsoVol(0.45); backPrism(DRAPE); back(1); }
// The bone charm on the chest.
BONE = [[-8.9, 15.2], [-8.2, 15.4], [-7.3, 14.7], [-6.3, 15.4], [-5.6, 15], [-6, 14.2], [-6.5, 13.6], [-6.7, 12],
        [-7.4, 11.9], [-7.5, 13.6], [-8.6, 14.2]];
color(bone) intersection() { torsoVol(0.65); prism(BONE); front(-1); }

// Navy ragged side fin off the +X shoulder, behind the head.
SIDE_FIN = [[3, 20.5], [3, 25], [5.3, 25.8], [6.8, 25.2], [8.2, 24.6], [9.8, 24.2], [9, 23.4], [9.9, 22.6], [8.4, 22],
            [8.8, 21.2], [7.2, 21.6], [6.4, 20.4], [5.2, 21.2], [4.2, 20.2]];
pp(1) plate(SIDE_FIN, 1.3, 0.3, navy);

// Arms: thick charcoal fin-arms with ragged navy lower halves, drawn flat-on. The near (+X) one hangs in front of the
// body's side, the far one at the viewer's left.
ARM_L = [[1, 19], [4, 19.5], [6.2, 18.5], [7.4, 16], [7.7, 12], [7.4, 7], [6.8, 5], [6.2, 6.2], [5.6, 5.4], [4.9, 7.2],
         [4.2, 5.8], [3.6, 6.5], [2.6, 4.8], [1.9, 6.6], [0.5, 5.8], [-0.2, 8], [-0.8, 10.5], [-1.2, 14], [-0.5, 16.8]];
ARM_L_NAVY = [[-1.5, 11.4], [0.8, 9.8], [1.8, 11.8], [3, 9.6], [4.2, 11.6], [5, 10.4], [6, 12], [8.5, 11.6], [8.5, 3],
              [-1.5, 3]];
ARM_R = [[-10.5, 18], [-12.8, 16.8], [-14.3, 14.6], [-15.4, 12.6], [-16.2, 10], [-16.3, 6.5], [-15.6, 5], [-15, 6.2],
         [-14.3, 5.6], [-13.6, 7.4], [-13, 6.8], [-12.4, 8.5], [-11.8, 8], [-11.3, 10.5], [-10.5, 13]];
ARM_R_NAVY = [[-17, 12.3], [-14.6, 11], [-13.2, 12.6], [-12, 10.4], [-10.8, 11], [-10, 3], [-17, 3]];
pp(-6) slab(ARM_L, 3.4, char, 1.2);
color(navy) intersection() { pp(-6) slab(ARM_L, 3.8, inset = 1.2, grow = 0.65); prism(ARM_L_NAVY); }
pp(2.5) slab(ARM_R, 3, char, 1.2);
color(navy) intersection() { pp(2.5) slab(ARM_R, 3.4, inset = 1.2, grow = 0.65); prism(ARM_R_NAVY); }

// Legs: short and thick, three cream claws each; the -X foot turned out to the viewer's left.
ell([4, 4, 3.8], [-6.5, -2.5, 5], char);
color(char) translate([-7.4, -4, 1.7]) rotate([0, 0, -30]) {
  scale([3.4, 4.4, 1.7]) sphere(1, $fn = 20);
  for (a = [-28, 0, 28]) translate([2.6 * sin(a), -4 * cos(a), -0.5]) rotate([0, 0, -a])
    color(bone) spike([0, 0, 0], [0, -1.4, -0.3], 0.6, 0.08);
}
ell([4, 4, 3.8], [4.5, -3, 5], char);
color(char) translate([5.5, -4, 1.7]) {
  scale([3.4, 4.4, 1.7]) sphere(1, $fn = 20);
  for (a = [-28, 0, 28]) translate([2.6 * sin(a), -4 * cos(a), -0.5]) rotate([0, 0, -a])
    color(bone) spike([0, 0, 0], [0, -1.4, -0.3], 0.6, 0.08);
}

// Tail: a thick root out the back to the viewer's right, then a charcoal blade in the picture plane with a navy
// underside.
chain([[3, 6, 9], [6.5, 8.5, 10.5]], [5, 3.5], char);
TAIL_FIN = [[6.5, 13.5], [9, 15.2], [11.3, 17.2], [13.4, 19.6], [15.2, 21.6], [16.1, 21.7], [16.1, 20.3], [15, 18.2],
            [13.8, 16.5], [12.3, 14.5], [12.9, 12.8], [12.3, 10.8], [11.2, 9.2], [10.4, 7.4], [9.2, 6.6], [7.6, 7],
            [6.5, 8.5]];
TAIL_NAVY = [[8.4, 13.8], [10.6, 13.6], [11.8, 11.5], [11.2, 9.2], [10.4, 7.4], [9.2, 6.6], [7.8, 7.2], [8, 10]];
pp(4.1) slab(TAIL_FIN, 2.4, char, 1);
pp(3.4) plate(TAIL_NAVY, 0.6, 0.2, navy);

// Rusty chain wound round the tail and the anchor hanging off it, flat-on in the picture plane (sheet coordinates).
module link(p, a, flat) translate([p[0], 0, p[1]]) rotate([0, -a, 0]) rotate([flat ? 90 : 0, 0, 0]) scale([1.35, 1, 1])
  rotate_extrude($fn = 10) translate([0.6, 0]) circle(0.26, $fn = 5);
module chainPath(pts) for (i = [0 : len(pts) - 2]) let(a = pts[i], b = pts[i + 1], m = (a + b) / 2)
  link(m, atan2(b[1] - a[1], b[0] - a[0]), i % 2 == 0);
color(rust) pp(2.4) {
  chainPath([[9.5, 19.4], [9.1, 18], [8.8, 16.5], [9, 15], [9.6, 13.7], [10.6, 12.8], [11.7, 12], [12.7, 11.2], [13.3, 10.1]]);
  chainPath([[13.6, 12.6], [12.9, 13.6], [11.8, 13.9], [11.3, 12.7]]);
  chainPath([[7.3, 12.5], [7.5, 11], [7.9, 9.6], [8.5, 8.4], [9.3, 7.5], [10.2, 7.3], [10.6, 8.5]]);
  // anchor: ring, shank, stock, arms and flukes
  translate([13.3, 0, 9.4]) rotate([90, 0, 0]) rotate_extrude($fn = 10) translate([0.45, 0]) circle(0.2, $fn = 5);
  translate([13.3, 0, 4.9]) cylinder(h = 4.1, r = 0.38, $fn = 8);
  translate([13.3, 0, 8.2]) rotate([0, 90, 0]) cylinder(h = 2.4, r = 0.3, center = true, $fn = 8);
  translate([13.3, 0, 6.6]) rotate([90, 0, 0]) rotate([0, 0, 180]) rotate_extrude(angle = 180, $fn = 16)
    translate([1.8, 0]) circle(0.36, $fn = 6);
  for (s = [-1, 1]) translate([13.3 + s * 1.8, 0, 6.5]) rotate([0, s * 35, 0]) cylinder(h = 1.1, r1 = 0.6, r2 = 0.05, $fn = 8);
}
