// Umbrit: a small hooded shade. Checklist (front sheet, art x):
//  - hood: a big round cowl, x -14.3..4.1, z 21.5..39.9 (centre about -5, 30.5), its crown lit lighter; it flares
//    into the shoulders with no neck. A short pointed tip leaves the crown's back right, x 4..7, z 33.5..37.5.
//  - game stance (2026-12-09): the art turns the hood 20 degrees and lets the cloak billow to one side. The model
//    faces -Y straight on: hood centred on x = 0 looking ahead, the cloak a symmetric bell whose hem billows back
//    (+Y), the tatters and wisps trailing behind, the hood tip drooping back off the crown, twig arms mirrored.
//  - face: a shield-shaped black-purple void, round at the top and pointed at the bottom (x -12..-0.5, z 22.3..34.5),
//    ringed by a near-black rim; two round white eyes (2.5 x 3.2) at x -9.5 / -3.9, z 28.1; no mouth.
//  - cloak: a wide bell z 4..21, x -12.5..6 at the front, the hem billowing back (to the viewer's right) and up into
//    ragged tatters to x 13.5 at z 6..10; a zigzag hem with dark inner folds; grey wisps fraying below to z 0; dark
//    fold lines down the cloth.
//  - arms: thin twig arms; the far one (-X) hangs down the cloak's left edge to z 9.5, the near one (+X) reaches out
//    and back from z 18.5 to a three-fingered hand at x 11.5, z 13.5.
//  - back: the hood's back and its tip, the cloak trailing, both twig arms.
include <lib.scad>

hood = [0.27, 0.24, 0.29];
hoodLt = [0.35, 0.34, 0.38];
cloak = [0.23, 0.2, 0.25];
fold = [0.12, 0.09, 0.15];
rim = [0.05, 0.04, 0.07];
void = [0.12, 0.09, 0.15];
wispC = [0.33, 0.31, 0.36];
eyeW = [0.85, 0.89, 0.89, NOGLOW];
twig = [0.15, 0.12, 0.17];

HEAD_AT = [0, -1.4, 30.4];
HEAD_RZ = 0;
module headFrame() { translate(HEAD_AT) rotate([0, 0, HEAD_RZ]) children(); }

// ---- Hood (head frame: centre at the origin, face towards -Y) ----
// Its lower edge (2026-12-10) rounds in to a thin cloth rim on the shoulders, a little lower at the back, just over
// the narrow top of the cloak: no rounded lip, no ring, a waist between the round hood and the flaring cloak.
module cowl(g = 0) {
  hull() {
    scale([9.3 + g, 8.6 + g, 9.3 + g]) sphere(1, $fn = 40);
    translate([0, 0.8, -6.4]) scale([8.9 + g, 8.4 + g, 1]) cylinder(r = 1, h = 0.2, $fn = 40);
    translate([0, 1, -9.2]) rotate([-5, 0, 0]) scale([7.7 + g, 7.6 + g, 1]) cylinder(r = 1, h = 0.2, $fn = 40);
  }
}
// The face opening: round at the top, pointed at the bottom.
module opening(g = 0) {
  hull() {
    translate([0, -9.7, -0.7]) scale([6.5 + g, 4.6, 5.5 + g]) sphere(1, $fn = 32);
    translate([0, -8.2, -8.2 - g]) scale([1.1 + g, 1.8, 1.1]) sphere(1, $fn = 12);
  }
}
headFrame() {
  // The cowl with the opening cut out; the cut's walls are the near-black rim round the void.
  color(hood) difference() {
    cowl();
    color(rim) opening();
  }
  // The lit crown: a lighter cap over the top of the cowl.
  color(hoodLt) intersection() {
    cowl(0.1);
    translate([-5, -12, 5.2]) rotate([0, 14, 0]) cube([16, 24, 10]);
    difference() { cube(40, center = true); opening(0.6); }
  }
  // A lit fold along the opening's right edge (the creature's left).
  color(hoodLt) intersection() {
    cowl(0.1);
    difference() { opening(1.3); opening(0.2); }
    translate([1.8, -14, -4]) cube([10, 10, 9]);
  }
  // The pointed tip: rises off the back of the crown and droops backwards, flat like cloth.
  color(hood) {
    hull() {
      translate([0, 2.4, 7.2]) scale([3, 3, 2.2]) sphere(1, $fn = 18);
      translate([0.2, 6.6, 9.4]) scale([1.5, 1.5, 1.3]) sphere(1, $fn = 14);
    }
    hull() {
      translate([0.2, 6.6, 9.4]) scale([1.5, 1.5, 1.3]) sphere(1, $fn = 14);
      translate([0.5, 10.8, 8]) scale([0.45, 0.45, 0.4]) sphere(1, $fn = 8);
    }
  }
  // The void face filling the opening.
  // A plug of the opening's own outline, its front a shallow dish a little inside the rim.
  color(void) intersection() {
    opening(-0.6);
    translate([0, 10.6, -1.5]) sphere(18, $fn = 48);
  }
  // Two round white eyes, a little below the void's middle, flat on the void.
  for (sx = [-1, 1]) color(eyeW) translate([3.1 * sx, -7.15, -2.3]) rotate([0, 0, 8 * sx])
    scale([1.3, 0.35, 1.62]) sphere(1, $fn = 20);
}

// ---- Cloak: a wide bell under the hood that billows back and up at the hem ----
HC = [0, 3.4, 4.6];      // hem centre
HR = [12.4, 12.8];       // hem radii
HT = [12, 0];            // hem tilt: back up (about X), level side to side
// The bell starts narrow inside the hood and flares out to a wide hem: a smooth turned profile down to z 12.4 (its
// side curves out like the art's cloth instead of a straight pillar), then a hull to the tilted hem.
BELL = [[6.5, 23.6], [6.62, 21.5], [6.9, 19.5], [7.3, 17.5], [7.85, 15.6], [8.45, 13.9], [9, 12.4]];
module bell(g = 0) {
  translate([0, 0.6, 0]) scale([1, 0.98, 1]) rotate_extrude($fn = 40)
    polygon(concat([[0, 12.4]], [for (i = [len(BELL) - 1 : -1 : 0]) [BELL[i][0] + g, BELL[i][1]]], [[0, 23.6]]));
  hull() {
    translate([0, 0.6, 12.4]) scale([9 + g, 8.82 + g, 1]) cylinder(r = 1, h = 0.2, $fn = 40);
    translate(HC) rotate([HT[0], HT[1], 0]) scale([HR[0] + g, HR[1] + g, 1]) cylinder(r = 1, h = 0.3, $fn = 40);
  }
}
// A point on the hem's rim at angle a (0 = +X, -90 = front), k = share of the radius.
function hemPt(a, k = 1) = let(x1 = HR[0] * k * cos(a), y1 = HR[1] * k * sin(a),
  y2 = y1 * cos(HT[0]), z2 = y1 * sin(HT[0]),
  x3 = x1 * cos(HT[1]) + z2 * sin(HT[1]), z3 = -x1 * sin(HT[1]) + z2 * cos(HT[1])) HC + [x3, y2, z3];
// The cloak with a zigzag hem: notches cut up into the rim, their walls the dark inner fold.
NN = 16;
color(cloak) difference() {
  bell();
  for (i = [0 : NN - 1]) let(a = -90 + (i + 0.5) * 360 / NN, h = (i % 2 == 0 ? 3.4 : 2.2), w = 1.7)
    color(fold) translate(hemPt(a)) rotate([0, 0, a]) hull() {
      translate([-3, -w, -1.5]) cube([6, 2 * w, 0.1]);
      translate([-3, -0.05, h]) cube([6, 0.1, 0.1]);
    }
}
// Dark fold lines laid flush on the cloak, a little wavy.
for (f = [[-70, -5, 4], [-44, 6, -5], [-18, -8, 6], [8, 6, -4], [36, -7, 5], [66, 5, -6], [130, 6, 4], [205, -6, -4],
          [-110, 5, -4], [-136, -6, 5], [-162, 8, -6]]) {
  color(fold) intersection() {
    bell(0.12);
    translate([0, 0.8, 0]) rotate([0, 0, f[0] - 90]) translate([0, 0, 6]) rotate([f[1], f[2], 0])
      hull() { translate([0, -0.2, f[1] > 0 ? 16.5 : 12]) cube([30, 0.4, 0.1]); translate([0, -0.7, 0]) cube([30, 1.4, 0.1]); }
  }
}
// Long tattered flaps where the hem billows out behind: flat cloth strips swept back.
for (t = [[50, 3.6, 1], [72, 4.2, 0], [90, 4.6, 1], [108, 4.2, 0], [130, 3.6, 1]]) {
  a = t[0];
  c0 = hemPt(a, 0.96);
  tip = hemPt(a, 1.18) + [0, 1.6, -t[1]];
  color(t[2] == 1 ? fold : cloak) hull() {
    translate(c0 + [0, 0, 0.8]) rotate([0, 0, a]) scale([0.32, 2.6, 1.2]) sphere(1, $fn = 12);
    translate(tip) rotate([0, 0, a]) scale([0.28, 1.0, 0.5]) sphere(1, $fn = 10);
  }
}
// Grey wisps fraying below the hem: soft tongues trailing down and back.
for (w = [[-150, 2.6, 0.6], [-122, 3.2, 0.2], [-104, 2.4, 0], [-90, 3.0, -0.4], [-76, 2.4, 0], [-58, 3.2, 0.2],
          [-30, 2.6, 0.6], [-4, 3.4, 1.2], [22, 4.0, 1.6], [158, 4.0, 1.6], [184, 3.4, 1.2]]) {
  a = w[0];
  c0 = hemPt(a, 0.9) + [0, 0, -0.6];
  tip = c0 + [0.3 * cos(a) * (1 + w[2]), 1.6 + w[2], -w[1] * 0.75];
  color(wispC) hull() {
    translate(c0) rotate([0, 0, a]) scale([0.5, 1.4, 0.55]) sphere(1, $fn = 12);
    translate((c0 + tip) / 2 + [0, 0, -0.3]) rotate([0, 0, a]) scale([0.45, 1.1, 0.5]) sphere(1, $fn = 10);
    translate(tip) scale([0.55, 0.8, 0.5]) sphere(1, $fn = 10);
  }
}

// ---- Thin twig arms with three-fingered hands ----
// Mirrored about x = 0, held a little out from the cloak with the hands hanging.
ARM_L = [[7.4, 0.4, 18.2], [11, -0.2, 16.2], [12.2, -0.8, 11.6]];
ARM_R = [for (p = ARM_L) [-p[0], p[1], p[2]]];
chain(ARM_R, [0.55, 0.45, 0.4], twig);
chain(ARM_L, [0.55, 0.45, 0.4], twig);
for (f = [[-0.7, 0, -1.6], [0, -0.5, -1.9], [0.7, 0.2, -1.5]]) {
  limb(ARM_L[2], ARM_L[2] + f, 0.32, 0.18, twig);
  limb(ARM_R[2], ARM_R[2] + [-f[0], f[1], f[2]], 0.32, 0.18, twig);
}
