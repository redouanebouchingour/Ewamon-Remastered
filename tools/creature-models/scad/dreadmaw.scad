// Dreadmaw: Gnashfin grown into a hulking charcoal pirate shark: a huge grin, a stitched scar, a torn purple bandana
// with a bone charm, ragged navy fringes on its fin-arms and a rusty chain with an anchor hanging off its tail.
include <lib.scad>

// Checklist (front sheet, 40 units tall). Game stance (2026-12-09): the art turns the head 35 deg to the creature's
// right and shows one eye; the model looks straight ahead along -Y with both eyes, the grin wide across the snout,
// arms, legs, shoulder fins and the back-corner blades mirrored, the tail blade trailing behind along +Y with the
// chain and anchor hanging off its +X side. The look comes from the art:
// - Head: a flat shark wedge, z 16.5..30.5, a pointed snout, a sharp flare at each back corner. Charcoal.
// - Face: two small cream eyes with a magenta iris and an angry ink lid slanting down to the nose. A stitched scar
//   slants over the +X eye (the one the art shows).
// - Grin: cream triangle teeth cheek to cheek, ink between, the corners climbing to the eyes; a navy upper lip under
//   the snout and a navy lower lip / chin crescent under the teeth.
// - Dorsal fin: tall, a separate spike on its leading edge, notches on the trailing edge.
// - Navy ragged shoulder fins, one each side behind the head.
// - Torso: charcoal, navy belly under a purple bandana, its point down the middle of the chest, a cream bone charm.
//   The bandana drapes over the back to a ragged hem at z 13..16; navy ragged band round the bottom of the back.
// - Arms: thick charcoal fin-arms hanging at the sides, ragged navy lower halves.
// - Legs: short and thick, charcoal, three cream claws each.
// - Tail: a charcoal blade rising behind, navy underside; an orange chain wound round it and a rusty anchor.
// Polish (2026-12-10): round fin-arms (an ellipsoid hull, not a flat paddle) with a zigzag navy lower half and torn
// tatters; bigger eyes; a 3D bone charm (two knuckles, a shaft) instead of a flat Y; the tail runs further back and
// the anchor hangs bigger off its +X side, turned to the 3/4 camera, so it shows past the arm.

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

// The prism of a front-view [x, z] outline along Y, kept on the front of the part (y < yMax).
module fprism(pts, yMax = 3) intersection() {
  rotate([90, 0, 0]) linear_extrude(height = 120, center = true) polygon(pts);
  translate([-40, -60, -10]) cube([80, 60 + yMax, 80]);
}
module fprism2(yMax = 3) intersection() {
  rotate([90, 0, 0]) linear_extrude(height = 120, center = true) children();
  translate([-40, -60, -10]) cube([80, 60 + yMax, 80]);
}
// The same seen from behind (the back sheet's x is mirrored: the creature's +X on the viewer's left), y > yMin.
module bprism(pts, yMin = 1) intersection() {
  rotate([90, 0, 0]) linear_extrude(height = 120, center = true) polygon([for (p = pts) [-p[0], p[1]]]);
  translate([-40, yMin, -10]) cube([80, 60, 80]);
}
// A symmetric outline from its +X half (listed from x = 0 at the top round to x = 0 at the bottom).
function sym(half) = concat(half, [for (i = [len(half) - 1 : -1 : 0]) [-half[i][0], half[i][1]]]);

// ---- Head: built in its own frame, facing -Y, set at H.
H = [0, -3.8, 0];
module headFrame() translate(H) children();

module headVol(g = 0) hull() {
  translate([0, 1.5, 25]) scale([9.5 + g, 7 + g, 7 + g]) sphere(1, $fn = 36);     // cranium
  translate([0, -6, 24.5]) scale([7.5 + g, 7 + g, 5.5 + g]) sphere(1, $fn = 32);  // snout
  translate([0, -12, 24.5]) scale([4 + g, 3 + g, 2.8 + g]) sphere(1, $fn = 20);   // snout tip
  translate([0, -3, 19.5]) scale([8.5 + g, 8 + g, 3.8 + g]) sphere(1, $fn = 28);  // chin
  translate([0, -5, 25.3]) scale([9.6 + g, 6.5 + g, 4.5 + g]) sphere(1, $fn = 28); // broad face round the eyes
}

// Front view of the face, x = 0 in the middle.
UPLIP = sym([[0, 23.4], [3, 23.3], [5.2, 23.6], [6.8, 24.5], [7.8, 25.3], [8.4, 25], [7.6, 23.2], [5.8, 21.7], [3, 20.9],
             [0, 20.7]]);
LOWLIP = sym([[0, 17.7], [2.5, 18], [5, 18.9], [7, 20.1], [8.2, 22], [8.7, 24.6], [9.5, 23.4], [9.5, 20.8], [8.5, 18.4],
              [6.4, 16.5], [3, 15.6], [0, 15.4]]);
MOUTH = sym([[0, 21.1], [3, 21.2], [5, 21.8], [6.6, 22.8], [7.7, 24.2], [8.3, 24.9], [8.7, 24.6], [8.6, 23], [8, 21.2],
             [6.8, 19.6], [5, 18.6], [2.5, 17.6], [0, 17.3]]);
function uz(x) = lookup(abs(x), [[0, 20.6], [3, 20.7], [5, 21.3], [6.6, 22.3], [7.8, 23.6], [8.4, 24.3]]);
function lz(x) = lookup(abs(x), [[0, 17.8], [2.5, 18.1], [5, 19], [6.8, 20.1], [7.8, 21.4], [8.3, 23], [8.4, 24.1]]);
UX = [-8.2, -6.8, -5.2, -3.5, -1.2, 1.2, 3.5, 5.2, 6.8, 8.2];
LX = [-7.6, -6, -4.4, -2.4, 0, 2.4, 4.4, 6, 7.6];
module upperTeeth() offset(delta = -0.2) for (i = [0 : len(UX) - 2])
  polygon([[UX[i], uz(UX[i])], [UX[i + 1], uz(UX[i + 1])], [LX[i], uz(LX[i]) * 0.15 + lz(LX[i]) * 0.85]]);
module lowerTeeth() offset(delta = -0.2) for (i = [0 : len(LX) - 2])
  polygon([[LX[i], lz(LX[i])], [LX[i + 1], lz(LX[i + 1])], [UX[i + 1], lz(UX[i + 1]) * 0.15 + uz(UX[i + 1]) * 0.85]]);
// The scar over the +X eye, slanting up from the nose side.
SCAR = [[2.3, 25.6], [2.65, 25.4], [5.75, 29.3], [5.4, 29.5]];

// The +X eye, in the head frame: on the front of the face, turned out a little.
EYE = [5.6, -9.6, 25.9];
EYE_S = 2.6;
EYE_YAW = 26;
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
  color(navy) intersection() { headVol(0.25); fprism(UPLIP); }
  color(navy) intersection() { headVol(0.25); fprism(LOWLIP); }
  color(ink) intersection() { headVol(0.4); fprism(MOUTH); }
  color(cream) intersection() { headVol(0.55); fprism2() upperTeeth(); }
  color(cream) intersection() { headVol(0.55); fprism2() lowerTeeth(); }
  color(scarC) intersection() { headVol(0.3); fprism(SCAR); }
  mirror_x() sharkEye();
  // A swept-back blade off each back corner of the head.
  mirror_x() color(char) hull() {
    translate([6, 2.5, 27]) scale([1.4, 3, 2]) sphere(1, $fn = 12);
    translate([7.6, 6.8, 28.8]) sphere(0.4, $fn = 8);
    translate([7, 5.5, 27.4]) sphere(0.4, $fn = 8);
  }
  // Dorsal fin in the midplane (sheet x -> local y = (sx + 1.9) / 0.907): a spike on its leading edge,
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
BELLY = sym([[0, 13], [5.8, 13], [6.2, 8], [5.4, 5.4], [3, 4.2], [0, 4.2]]);
color(navy) intersection() { torsoVol(0.25); fprism(BELLY, -2); }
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
// The torn purple bandana: a point down the middle of the chest, a collar round the neck and a drape over the back
// with a ragged hem.
BANDANA = sym([[0, 23], [10.5, 23], [10, 18.4], [7.8, 16.4], [5.2, 14.2], [3.6, 12.8], [2.6, 12.9], [1.9, 11.2],
               [1.2, 11.4], [0, 9.6]]);
color(bandana) intersection() { torsoVol(0.45); fprism(BANDANA, 0); }
color(bandana) intersection() { torsoVol(0.45); translate([-15, -15, 19.5]) cube([30, 30, 6]); }
// back sheet x: the creature's +X on the viewer's left
DRAPE = [[-9, 24.5], [-3, 25], [4, 24.5], [10.5, 23.5], [11.5, 21], [9.5, 17.5], [8.5, 16.5], [7, 15.3], [6.2, 16],
         [4.6, 14.6], [3.5, 15.3], [2, 13.4], [0.8, 14], [-0.8, 12.6], [-2, 14.6], [-3.6, 14.2], [-4.6, 16], [-6, 17],
         [-7.6, 19.5], [-9.5, 21]];
color(bandana) intersection() { torsoVol(0.45); bprism(DRAPE, 1); }
// The bone charm on the chest: a short bone hanging point down, two round knuckles at the top, a shaft and a
// small knob at the bottom (art x -1.7..1.6, z 12..15.4), set into the bandana so it bulges a little.
BONE_Y = -10.5;
color(bone) {
  for (s = [-1, 1]) translate([0.8 * s, BONE_Y - 0.15, 14.8]) scale([0.72, 0.6, 0.68]) sphere(1, $fn = 12);
  hull() {
    translate([0, BONE_Y - 0.2, 14.6]) scale([0.8, 0.55, 0.5]) sphere(1, $fn = 10);
    translate([0, BONE_Y + 0.15, 12.6]) scale([0.45, 0.45, 0.45]) sphere(1, $fn = 10);
  }
  translate([0, BONE_Y + 0.2, 12.2]) scale([0.62, 0.5, 0.5]) sphere(1, $fn = 10);
}

// Navy ragged shoulder fins, one each side behind the head, swept back.
SIDE_FIN = [[3, 20.5], [3, 25], [5.3, 25.8], [6.8, 25.2], [8.2, 24.6], [9.8, 24.2], [9, 23.4], [9.9, 22.6], [8.4, 22],
            [8.8, 21.2], [7.2, 21.6], [6.4, 20.4], [5.2, 21.2], [4.2, 20.2]];
mirror_x() translate([6, 3, 22]) rotate([0, 0, 40]) translate([-3, 0, -22]) plate(SIDE_FIN, 1.3, 0.3, navy);

// Arms: thick round charcoal fin-arms hanging at the sides, a little out from the body: a shoulder ball, a wide
// forearm and a rounded end, the lower half navy with a zigzag top edge and torn tatters hanging off the bottom.
ARM_E = [[[3.3, 3.4, 3.3], [10.4, -1.6, 17.2]], [[3.9, 3.6, 3.4], [11.4, -2, 10]], [[3.4, 3.2, 2.2], [11.6, -2.2, 6.8]]];
module armVol(g = 0) hull() for (e = ARM_E) translate(e[1]) scale(e[0] + [g, g, g]) sphere(1, $fn = 24);
// the navy's zigzag top edge, in the XZ plane round the arm's x
ARM_ZIG = concat([[16.5, 0], [6, 0]], [for (k = [0 : 8]) [6 + k * 1.3, k % 2 == 0 ? 10.2 : 12]], [[16.5, 11]]);
// tatters: [angle round the arm's bottom, length]
TATTERS = [[-160, 2.4], [-100, 3.2], [-40, 2.6], [20, 3.4], [80, 2.4], [140, 3]];
mirror_x() {
  color(char) armVol();
  color(navy) intersection() {
    armVol(0.2);
    rotate([90, 0, 0]) linear_extrude(height = 40, center = true) polygon(ARM_ZIG);
  }
  for (t = TATTERS) let(a = t[0], c = ARM_E[2][1], r = ARM_E[2][0])
    spike(c + [r[0] * 0.72 * cos(a), r[1] * 0.72 * sin(a), -1.2], [0.5 * cos(a), 0.5 * sin(a), -t[1]], 1.0, 0.1, navy);
}

// Legs: short and thick, under the body, three cream claws each.
mirror_x() ell([4, 4, 3.8], [5.5, -2.7, 5], char);
mirror_x() color(char) translate([6, -4, 1.7]) {
  scale([3.4, 4.4, 1.7]) sphere(1, $fn = 20);
  for (a = [-28, 0, 28]) translate([2.6 * sin(a), -4 * cos(a), -0.5]) rotate([0, 0, -a])
    color(bone) spike([0, 0, 0], [0, -1.4, -0.3], 0.6, 0.08);
}

// Tail: a thick root out the back, then a charcoal blade in the midplane (the sheet's x runs back along +Y) with a
// navy underside on both faces.
TAIL_Y = 12;  // blade y = sheet x + TAIL_Y (pushed back 8 so blade and anchor clear the arm at 3/4)
chain([[0, 6, 9], [0, 12.5, 10.2], [0, 18.5, 11.2]], [5, 3.9, 3], char);
TAIL_FIN = [[6.5, 13.5], [9, 15.2], [11.3, 17.2], [13.4, 19.6], [15.2, 21.6], [16.1, 21.7], [16.1, 20.3], [15, 18.2],
            [13.8, 16.5], [12.3, 14.5], [12.9, 12.8], [12.3, 10.8], [11.2, 9.2], [10.4, 7.4], [9.2, 6.6], [7.6, 7],
            [6.5, 8.5]];
TAIL_NAVY = [[8.4, 13.8], [10.6, 13.6], [11.8, 11.5], [11.2, 9.2], [10.4, 7.4], [9.2, 6.6], [7.8, 7.2], [8, 10]];
module tailFrame(x = 0) translate([x, TAIL_Y, 0]) rotate([0, 0, 90]) children();
tailFrame() slab(TAIL_FIN, 2.4, char, 1);
mirror_x() tailFrame(0.7) plate(TAIL_NAVY, 0.6, 0.2, navy);

// Rusty chain wound round the tail and the anchor hanging off its +X side (sheet coordinates in the tail's frame).
module link(p, a, flat) translate([p[0], 0, p[1]]) rotate([0, -a, 0]) rotate([flat ? 90 : 0, 0, 0]) scale([1.35, 1, 1])
  rotate_extrude($fn = 10) translate([0.6, 0]) circle(0.26, $fn = 5);
module chainPath(pts) for (i = [0 : len(pts) - 2]) let(a = pts[i], b = pts[i + 1], m = (a + b) / 2)
  link(m, atan2(b[1] - a[1], b[0] - a[0]), i % 2 == 0);
color(rust) tailFrame(1.7) {
  chainPath([[9.5, 19.4], [9.1, 18], [8.8, 16.5], [9, 15], [9.6, 13.7], [10.6, 12.8], [11.7, 12], [12.7, 11.2], [13.3, 10.1]]);
  chainPath([[13.6, 12.6], [12.9, 13.6], [11.8, 13.9], [11.3, 12.7]]);
  chainPath([[7.3, 12.5], [7.5, 11], [7.9, 9.6], [8.5, 8.4], [9.3, 7.5], [10.2, 7.3], [10.6, 8.5]]);
  chainPath([[13.3, 10.1], [13.8, 9.5]]);
}
// The anchor, hanging off the chain's end behind the +X flank: bigger than the old one, turned so its arms run along
// the 3/4 camera's screen (60 degrees round in the tail frame). Built round its shank at the origin.
module anchor() {
  rotate([90, 0, 0]) translate([0, 4.5, 0]) rotate_extrude($fn = 10) translate([0.45, 0]) circle(0.2, $fn = 5);
  cylinder(h = 4.1, r = 0.38, $fn = 8);
  translate([0, 0, 3.3]) rotate([0, 90, 0]) cylinder(h = 2.4, r = 0.3, center = true, $fn = 8);
  translate([0, 0, 1.7]) rotate([90, 0, 0]) rotate([0, 0, 180]) rotate_extrude(angle = 180, $fn = 16)
    translate([1.8, 0]) circle(0.36, $fn = 6);
  for (s = [-1, 1]) translate([s * 1.8, 0, 1.6]) rotate([0, s * 35, 0]) cylinder(h = 1.1, r1 = 0.6, r2 = 0.05, $fn = 8);
}
ANCHOR = [2.6, TAIL_Y + 14.4, 1.6];   // world position of the shank's foot
ANCHOR_S = 1.4;
color(rust) translate(ANCHOR) rotate([0, 0, 30]) scale(ANCHOR_S) anchor();

