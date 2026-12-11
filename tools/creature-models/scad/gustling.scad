// Gustling: Puffinch grown upright. Checklist off the sheet (absolute sheet x; the head's centre sits at sheet x -OX):
//   head: egg x -11.3..3.9, z 19.7..32.9, tan [0.84, 0.66, 0.33]; face turned about 5 deg towards +X.
//   face: cream mask [0.96, 0.90, 0.72], two lobes over the eyes (tops z 29) and a tan V dipping to z 26.2 between
//     them (a stern brow), down to the ruff; a thin tan rim on the +X side.
//   eyes: big ovals, ink rim, brown iris [0.36, 0.22, 0.16], ink pupil, tall white highlight. Far eye (-9.2, 24.7)
//     2.7 x 4.6, near eye (-2.75, 24.65) 3.9 x 4.7.
//   beak: small orange, x -8.2..-5.1, z 20.4..22.7, a darker lower bill.
//   plume: a cream curl from the crown (-3.2, 32.4) up to z 39.9, hooking over to the viewer's left and down to (-7.6, 35).
//   ruff: a jagged red collar [0.79, 0.32, 0.19] at the neck (z 15..23.5): flat points hanging down in front (the
//     longest under the beak to z 15), flaring out and up at the sides.
//   body: pear z 4.5..21, cream belly (x -12.5..-3, z 5..18) between two folded wings that wrap the sides; each wing
//     ends in a dark red band [0.63, 0.27, 0.19] at the tip.
//   legs: thin orange legs, three toes forward, feet at sheet -7.75 and 0.
//   tail: two tan streamers out of the lower back on +X, each ending in a red leaf tuft (12..16, z 10.8..14.8 and
//     10.5..12.8, z 5.3..9).
include <lib.scad>

tan = [0.84, 0.66, 0.33];
cream = [0.96, 0.9, 0.72];
red = [0.79, 0.32, 0.19];
band = [0.63, 0.27, 0.19];
ink = [0.09, 0.08, 0.09];
brown = [0.44, 0.27, 0.18];
beakC = [0.94, 0.54, 0.19, NOGLOW];
beakLo = [0.83, 0.44, 0.15, NOGLOW];

OX = 3.7;            // sheet x of the head's centre is -OX
HEAD = [7.9, 7.0, 6.6];
HZ = 26.3;
FACE = 5;            // the face's turn towards +X

module headShape(k = 1, c = tan) { color(c) translate([0, 0, HZ]) scale(HEAD * k) sphere(1, $fn = 32); }
BODY = [[3, 4.5], [6, 5.5], [7.8, 7], [9, 10], [9.2, 13], [8.6, 16], [7.2, 19], [6, 21], [4.5, 22.5]];
module bodyShape(k = 1, c = tan) { translate([0, 0, 13]) scale(k) translate([0, 0, -13]) lathe(BODY, c, fn = 32); }
module sprism(pts) { pp(0) translate([OX, 0, 0]) rotate([90, 0, 0]) linear_extrude(height = 120, center = true) polygon(pts); }
module frontHalf() { pp(0) translate([-60, -60, -10]) cube([120, 62, 70]); }

// Body and cream belly.
bodyShape();
color(cream) intersection() {
  bodyShape(1.015, cream);
  sprism([[-13, 18.5], [-2, 18.5], [-2.8, 14], [-4.5, 10], [-6.3, 6.5], [-8.2, 5], [-10.5, 5.8], [-12.3, 9], [-13, 13]]);
  frontHalf();
}

// Head and cream face mask.
headShape();
color(cream) intersection() {
  headShape(1.012, cream);
  sprism([[-6.4, 26.2], [-5.5, 27.3], [-4.5, 28.5], [-3.6, 29.2], [-1.6, 29.2], [-0.4, 28.6], [0.4, 27.6], [0.8, 25],
    [0.4, 22.5], [-0.3, 21], [-2, 19.4], [-6, 19.2], [-10, 19.8], [-16, 20], [-16, 27], [-11.3, 27.7], [-10.3, 28.6],
    [-9.6, 29], [-8.8, 28.7], [-7.8, 27.7], [-7, 26.8]]);
  frontHalf();
}

// Face, turned FACE towards +X: eyes at +-29 deg round the head, beak below.
rotate([0, 0, FACE]) {
  for (e = [[3.55, 16], [-3.55, -16]]) translate([e[0], -5.45, 24.7]) rotate([0, 0, e[1]]) {
    color(ink) scale([2.2, 1.0, 2.55]) sphere(1, $fn = 18);                                   // rim
    color(brown) translate([0, -0.3, 0]) scale([1.9, 0.85, 2.25]) sphere(1, $fn = 18);        // iris
    color(ink) translate([0.35, -0.75, -0.15]) scale([0.85, 0.5, 1.25]) sphere(1, $fn = 12);  // pupil
    color("white") translate([-0.4, -1.12, 0.1]) scale([0.6, 0.22, 1.15]) sphere(1, $fn = 10); // highlight
  }
  color(beakC) hull() {
    translate([0, -5.0, 22.3]) scale([1.9, 1.2, 1.0]) sphere(1, $fn = 12);
    translate([0, -7.9, 21.3]) sphere(0.35, $fn = 8);
  }
  color(beakLo) hull() {
    translate([0, -5.0, 21.0]) scale([1.4, 1.0, 0.65]) sphere(1, $fn = 10);
    translate([0, -6.8, 20.8]) sphere(0.3, $fn = 8);
  }
}

// Plume: a cream curl in the picture plane, flattened in depth.
PLUME = [[-3.2, 32.4], [-2.0, 34.3], [-0.3, 36], [0.4, 37.8], [-0.6, 39.3], [-2.8, 39.9], [-5.5, 39.6], [-7.6, 38.4],
         [-8.4, 36.6], [-7.6, 35.2]];
PLUME_R = [1.0, 1.1, 1.2, 1.3, 1.3, 1.3, 1.2, 1.1, 0.9, 0.55];
pp(0) translate([OX, 0, 0]) scale([1, 0.6, 1]) chain([for (p = PLUME) [p[0], 0, p[1]]], PLUME_R, cream);

// Ruff: a red collar band and twelve flat points round the neck; they hang down in front and flare up at the sides.
color(red) translate([0, 0, 20.8]) scale([7.0, 6.6, 1.7]) sphere(1, $fn = 24);
for (k = [0 : 11]) let(a = k * 30, s = abs(sin(a)), droop = 58 - 75 * s * s + (cos(a) > 0 ? 0 : 20) * (1 - s),
                       L = cos(a) < -0.9 ? 5.2 : 3.6, r0 = 6.2)
  color(red) hull() {
    translate([r0 * sin(a), -r0 * cos(a), 20.8]) rotate([0, 0, a]) scale([2.0, 0.4, 1.1]) sphere(1, $fn = 10);
    translate([(r0 + L * cos(droop)) * sin(a), -(r0 + L * cos(droop)) * cos(a), 20.8 - L * sin(droop)]) sphere(0.25, $fn = 6);
  }

// Folded wings wrapping the sides: a covert (the upper wing) and four flight feathers fanning out below it, so the
// lower edge ends in separate feather tips. A dark red band crosses the feathers above their tan tips.
WING_P = [9.4, -2.0, 12.6];
WING_R = [2.5, 6.6, 8.4];
WING_ROT = [0, -6, -20];
COVERT = [[2.5, 6.6, 7.9], [0, 0, 0.5]];
// Flight feathers in the wing's frame: [y, length, fan angle]; their centres sit just under the old wing surface.
FEATHERS = [[-4.2, 3.9, -7], [-1.4, 3.7, -2], [1.4, 3.4, 2], [4.2, 3.0, 7]];
function featherAt(f) = let(z = -5.0, xs = 2.5 * sqrt(max(0.05, 1 - pow(f[0] / 6.6, 2) - pow(z / 8.4, 2)))) [xs - 0.45, f[0], z];
module wingShape(k = 1) {
  translate(WING_P) rotate(WING_ROT) {
    translate(COVERT[1]) scale(COVERT[0] * k) sphere(1, $fn = 26);
    // each feather a teardrop: a broad vane narrowing to a pointed tip
    for (f = FEATHERS) translate(featherAt(f)) rotate([f[2], 0, 0]) hull() {
      translate([0, 0, 0.6]) scale([1.0, 2.3, f[1] - 0.6] * k) sphere(1, $fn = 16);
      translate([-0.15, 0, -f[1] * k - 0.2]) scale(k) sphere(0.6, $fn = 8);
    }
  }
}
mirror_x() {
  color(tan) wingShape();
  color(band) intersection() { wingShape(1.03); translate([-50, -50, 5.6]) cube([100, 100, 2.1]); }
}

// Legs and feet: three toes forward, a little spur back.
mirror_x() translate([4.47, -0.35, 0]) rotate([0, 0, 20]) {
  limb([0, 0.3, 6.5], [0, 0, 1.2], 0.6, 0.5, beakC);
  for (a = [-40, 0, 40]) limb([0, 0, 1.0], [sin(a) * 2.6, -cos(a) * 2.6, 0.4], 0.55, 0.35, beakC);
  limb([0, 0, 1.0], [0, 1.4, 0.4], 0.45, 0.3, beakC);
}

// Tail streamers, authored on the sheet: x = sheet x, y = depth, z = sheet z less the camera tilt; a red leaf tuft each.
STRA = [[4.5, 3, 15.2], [6.5, 4, 16.6], [8.5, 5, 17.2], [10.5, 6, 17], [12.3, 6.5, 15.8]];
STRB = [[4.8, 3, 13.5], [6.5, 4, 12.7], [8.3, 5, 11.6], [9.8, 6, 10.2], [10.9, 6.5, 8.8]];
function st(pts) = [for (p = pts) [p[0], p[1], p[2] - 0.17 * p[1]]];
module tuft(a, b, w) {
  color(red) hull() {
    translate(a) scale([w * 0.7, 0.5, w * 0.7]) sphere(1, $fn = 10);
    translate(a * 0.45 + b * 0.55) scale([w, 0.55, w]) sphere(1, $fn = 10);
    translate(b) sphere(0.3, $fn = 8);
  }
}
pp(0) translate([OX, 0, 0]) {
  chain(st(STRA), [0.85, 0.8, 0.75, 0.75, 0.7], tan);
  chain(st(STRB), [0.85, 0.8, 0.75, 0.7, 0.65], tan);
  tuft([12.3, 6.5, 15.8 - 1.1], [15.9, 7, 10.8 - 1.2], 1.25);
  tuft([10.9, 6.5, 8.8 - 1.1], [12.6, 7, 5.3 - 1.2], 1.05);
}
