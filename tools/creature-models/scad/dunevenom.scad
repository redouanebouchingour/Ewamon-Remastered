// Dunevenom: Scorpit grown up. Sprite-match model (2026-12).
// Checklist (front sheet, 40 units tall):
//   colours  everything sand-gold banded with thick brown stripes (about half and half on the tail, a stripe per
//            segment on the legs, arms and claws); no glow in the sprite
//   head     the face looks straight at the viewer: built in its own frame and turned 27 deg towards +X. Two white eyes
//            (near x 0..3, far x -8..-6, z 12..15.5) with dark purple pupils looking in and down, the inner tops cut
//            by a brown V brow; tan fangs under each eye (x -9..-6 and 0..3, down to z 6) with dark purple-tipped
//            chelicerae between; one horn on the carapace (x -4, z 20..23.5)
//   body     a domed carapace (x -9..7, z 9..23) and a banded abdomen rising to the right into the tail root (x 9, z 22)
//   claws    a symmetric pair of big heavy C pincers held low in front: the arm rising to a high elbow (near x 5..9,
//            z 10..15), a fat palm on the outside (near x 8..11.5, far x -20.5..-16, z 4..11), the fixed finger
//            arching inwards over the venom to its tip (near x 1.3, z 5.3), the moving finger low under it (tip
//            near x 3.5, z 1.7); purple venom in the C, dripping off both tips
//   legs     two big banded arched legs a side, splayed out, bent high at the knee (z 21), the tips planted wide
//   tail     eight banded segments arching up the right (x 9..16) and over the top (z 40) to the bulb at x -1
//   bulb     white with a purple crescent on its tail side, a lime crown round its base, a purple drip below
//   back     the tail rises on the left, the banded abdomen and legs, the claws at both ends
include <lib.scad>

gold = [0.92, 0.71, 0.32];
band = [0.60, 0.41, 0.20];
dark = [0.30, 0.20, 0.12];
purple = [0.53, 0.21, 0.49, NOGLOW];
purpleDark = [0.30, 0.10, 0.28];
white = [0.97, 0.95, 0.97];
lime = [0.86, 0.94, 0.32, NOGLOW];

// A gold capsule with a brown stripe round its far end (t0..1 of its length).
module bandLimb(p1, p2, r1, r2, t0 = 0.55) {
  limb(p1, p2, r1, r2, gold);
  m = p1 + (p2 - p1) * t0;
  rm = r1 + (r2 - r1) * t0;
  color(band) hull() {
    translate(m) sphere(rm + 0.14, $fn = 14);
    translate(p1 + (p2 - p1) * 0.92) sphere(r1 + (r2 - r1) * 0.92 + 0.14, $fn = 14);
  }
}
// A barrel segment (thin at its ends, so the joints crease), its back half striped brown.
module barrel(a, b, ra, rb) {
  m = (a + b) / 2;
  rm = (ra + rb) / 2;
  color(gold) hull() {
    translate(a) sphere(ra * 0.86, $fn = 14);
    translate(m) sphere(rm, $fn = 16);
  }
  color(band) hull() {
    translate(m) sphere(rm + 0.02, $fn = 16);
    translate(b) sphere(rb * 0.86, $fn = 14);
  }
}

// ---------------- carapace, abdomen ----------------
ell([7.8, 8.5, 6.2], [0, -2.5, 15.5], gold);
// the brown rim round the carapace's back
color(band) intersection() {
  translate([0, -2.5, 15.5]) scale([7.95, 8.65, 6.35]) sphere(1, $fn = 22);
  translate([-20, 1.5, 0]) cube([40, 20, 40]);
}
// horn on the carapace, leaning forward
limb([0, -6.2, 20.2], [0, -7.6, 24.2], 1.5, 0.25, gold);
SPINE = [[0.5, 4.2, 15.6], [1.2, 7.4, 16.6], [2, 10.4, 17.9], [2.5, 13, 19.6]];
SEG_R = [[6.6, 3.6, 5.6], [6.0, 3.4, 5.2], [5.2, 3.2, 4.7], [4.3, 3.0, 4.1]];
for (i = [0 : 3]) {
  p = SPINE[i];
  color(gold) translate(p) scale(SEG_R[i]) sphere(1, $fn = 20);
  color(band) intersection() {
    translate(p) scale(SEG_R[i] + [0.15, 0.15, 0.15]) sphere(1, $fn = 20);
    translate([-20, p[1] + 0.6, 0]) cube([40, 20, 40]);
  }
}

// ---------------- head: its own frame, turned towards the viewer ----------------
HEAD_T = [1.5, -7.5, 14.6];
HEAD_R = 27;
EYE = [4.0, -5.1, 1.2];
EYE_SIZE = 1.85;
EYE_YAW = 16;
module headLocal() {
  // face block
  color(gold) hull() {
    translate([0, -1.5, -0.5]) scale([6.0, 4.5, 5.2]) sphere(1, $fn = 22);
    translate([0, -2.6, -2.8]) scale([4.6, 3.6, 3]) sphere(1, $fn = 20);
  }
  mirror_x() {
    // eye: white, the pupil looking in and down, the inner top under the brow
    translate(EYE) rotate([0, 0, EYE_YAW]) {
      eye([0, 0, 0], EYE_SIZE, iris = white, sclera = white, pupil = white, shine = false, flat = 0.5, lid = 0.26,
        lid_tilt = 24, lid_c = gold);
      color(purpleDark) translate([-0.42 * EYE_SIZE, -0.43 * EYE_SIZE, -0.22 * EYE_SIZE]) scale([0.42, 0.22, 0.55] * EYE_SIZE) sphere(1, $fn = 12);
      color([0.95, 0.55, 0.9]) translate([0.35 * EYE_SIZE, -0.44 * EYE_SIZE, 0.05 * EYE_SIZE]) scale([0.16, 0.1, 0.16] * EYE_SIZE) sphere(1, $fn = 8);
    }
    // the brown V brow over the eye, the inner end low
    color(band) translate([2.4, -5.5, 3.1]) rotate([0, -24, EYE_YAW]) scale([2.9, 1.1, 0.8]) sphere(1, $fn = 14);
    // fang under the eye, curving in
    chain([[3.4, -4.4, -3.4], [3.7, -5.4, -5.8], [2.8, -5.6, -7.8]], [1.15, 0.8, 0.25], gold);
    // chelicera between the fangs, purple-tipped
    limb([1.3, -5.4, -3.8], [1.1, -6.0, -6.2], 0.6, 0.42, dark);
    ell([0.45, 0.45, 0.6], [1.1, -6.0, -6.6], purple);
  }
}
translate(HEAD_T) rotate([0, 0, HEAD_R]) headLocal();

// ---------------- claws: a mirrored pair of heavy C pincers held low in front ----------------
// Each: an upper arm rising from the carapace's side to a high elbow, a forearm falling outwards to a fat palm on the
// outside, and two banded fingers curling from the palm inwards and down: the fixed one arching high, the moving one
// low, the C opening down and in with the purple venom inside it, dripping off both tips.
SHO = [6.5, -6.5, 12.5];
ELB = [11.5, -7.8, 15.6];
PALM = [17.0, -10.0, 8.2];
FIX = [[15.4, -11.4, 10.6], [12.5, -12.6, 10.9], [9.8, -13.4, 9.0], [8.8, -13.8, 6.2], [9.2, -13.6, 4.2]];
FIX_R = [2.6, 2.4, 2.0, 1.3, 0.35];
MOV = [[15.4, -11.2, 5.4], [12.8, -12.4, 3.6], [10.6, -13.2, 2.0], [9.7, -13.4, 1.0]];
MOV_R = [2.3, 1.9, 1.2, 0.35];
// a banded finger: gold and brown links in turn
module finger(P, R) for (i = [0 : len(P) - 2]) limb(P[i], P[i + 1], R[i], R[i + 1], i % 2 == 0 ? gold : band, $fn = 14);
module claw() {
  bandLimb(SHO, ELB, 2.1, 2.1);
  bandLimb(ELB, PALM, 2.1, 2.4, 0.5);
  // the palm: gold, a brown stripe across it
  color(gold) translate(PALM) rotate([0, 0, -25]) scale([3.4, 3.2, 4.0]) sphere(1, $fn = 18);
  color(band) intersection() {
    translate(PALM) rotate([0, 0, -25]) scale([3.55, 3.35, 4.15]) sphere(1, $fn = 18);
    translate([0, -20, PALM[2] - 0.2]) cube([30, 30, 1.8]);
  }
  finger(FIX, FIX_R);
  finger(MOV, MOV_R);
  // the venom in the C, seen from the front
  color(purple) hull() {
    translate([12.6, -12.4, 6.6]) rotate([0, 0, -25]) scale([2.2, 0.9, 1.6]) sphere(1, $fn = 16);
    translate([10.6, -13.1, 3.8]) rotate([0, 0, -25]) scale([1.2, 0.8, 1.4]) sphere(1, $fn = 12);
  }
  // drips off the tips
  limb(FIX[4], FIX[4] + [0, 0, -2.6], 0.4, 0.35, purple);
  ell([0.6, 0.6, 0.75], FIX[4] + [0, 0, -3.2], purple);
  limb(MOV[3] + [0.2, 0, 0], MOV[3] + [0.2, 0, -0.4], 0.35, 0.4, purple);
}
mirror_x() claw();

// ---------------- legs: two thick banded legs a side, crouched low beside the body ----------------
// Short, heavy crab-like segments: the knee stays under the carapace's top, the foot short and blunt and planted
// close to the body (long thin legs arching over the back read as a spider's). [hip, knee, ankle, foot]
LEGS = [[[5.6, -1.2, 12.6], [12.6, -3.0, 14.6], [17.4, -5.0, 6.4], [19.6, -6.2, 0.6]],
  [[5.6, 5.0, 12.8], [11.4, 8.2, 14.2], [15.4, 11.2, 6.2], [16.8, 12.8, 0.6]]];
LEG_R = [2.8, 2.7, 2.3, 0.9];
mirror_x() for (L = LEGS) {
  bandLimb(L[0], L[1], LEG_R[0], LEG_R[1], 0.6, $fn = 14);
  bandLimb(L[1], L[2], LEG_R[1], LEG_R[2], 0.6, $fn = 14);
  bandLimb(L[2], L[3], LEG_R[2], LEG_R[3], 0.45, $fn = 14);
}

// ---------------- tail ----------------
// The tail arches in a vertical plane from its root back over the carapace: tp(sx, sz) is the scad point of a sheet
// reading on that plane.
function tp(sx, sz) = let(a = (8.7 - sx) / 0.61) [2.5 - 0.13 * a, 13 - 0.99 * a, sz - 1.7 + 0.135 * a];
TS = [[8.4, 21.6], [10.6, 26], [12.2, 30.2], [12.6, 33.8], [11.4, 36.4], [8.8, 37.4], [5.6, 37.2], [2.8, 35.8], [1.0, 33.8]];
TR = [3.3, 3.4, 3.5, 3.5, 3.4, 3.3, 3.1, 2.9, 2.6];
TAIL = [for (s = TS) tp(s[0], s[1])];
for (i = [0 : len(TAIL) - 2]) barrel(TAIL[i], TAIL[i + 1], TR[i], TR[i + 1]);

// ---------------- venom bulb ----------------
BULB = tp(-0.2, 31.2);
BR = 4.2;
ell([BR, BR, BR], BULB, white);
// the purple crescent on its tail side
color(purple) intersection() {
  translate(BULB) sphere(BR + 0.12, $fn = 28);
  translate(BULB) rotate(_dir_rot([0.75, 0.45, 0.35])) translate([-10, -10, 0.45 * BR]) cube(20);
}
// lime crown round the base, its points rising
color(lime) intersection() {
  translate(BULB) sphere(BR + 0.2, $fn = 28);
  translate(BULB) union() {
    translate([-10, -10, -20 - 0.45 * BR]) cube(20);
    for (a = [0 : 60 : 300]) rotate([0, 0, a]) translate([BR * 0.85, 0, -0.45 * BR]) scale([0.9, 0.9, 2.0]) sphere(1, $fn = 10);
  }
}
spike(BULB + [0, 0, -BR + 0.4], [0, 0, -1.6], 1.1, 0.15, lime);
// the purple drip
limb(BULB + [0, 0, -BR - 1.2], BULB + [0, 0, -BR - 2.6], 0.4, 0.45, purple);
ell([0.75, 0.75, 0.95], BULB + [0, 0, -BR - 3.4], purple);
