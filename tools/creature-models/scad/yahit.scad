// Yahit: a gentleman grub boxer. Checklist (front sheet, art x; the body's axis is at sheet x +2, S() shifts it to
// scad x = 0):
//  - head-torso: one wide pink-brown lump, z 15.5..29.6, half-width 9.5 at z 22 narrowing to 7.2 under the hat;
//    grey-green fold lines across it (z 21.5 on the left, 18.5 on the right) and a darker collar at z 15.5..17.
//  - tail: a segmented grey-beige grub tail under it, x -5..9.2 at z 15 tapering to x 0.5..6.5 at z 0.5, its axis
//    leaning a little to the viewer's right at the bottom; dark grooves between the segments.
//  - face: high under the hat brim, turned a little to the viewer's left: a small far eye at (-4.5, 25.3), white with
//    a dark pupil glancing right; the near eye at (3.2, 25.6) half-lidded behind a gold monocle (ring x 0.6..5.9,
//    z 23.6..28.1) with a gold drop under it and a black cord running from its edge down to the right (6..9, 23..25).
//    No mouth drawn.
//  - top hat: black crown x -4.6..5.9, z 32..40, a brim at z 29.5..31 (x -5.7..7.3), a dark red band z 30.3..33.4.
//  - arms: stubby pink arms (about 4 units thick) bent low (elbows at z 13..14) and back up into two huge red boxing gloves held out wide at
//    shoulder height: left glove (-23..-10.5, 15.5..29.8) centre (-17, 22.8), right (15..24.3, 17..28.5) centre
//    (19.8, 23); each a round mitt with its thumb drawn as a dark red curve on the front, a pink shine, cuffs at the
//    lower inner side; the back shows white X laces on the cuffs.
//  - back: the plain lump with dark wrinkles, the hat, the laced cuffs, the tail grooves.
include <lib.scad>

skin = [0.6, 0.47, 0.43];
skinDk = [0.5, 0.41, 0.37];
foldC = [0.42, 0.39, 0.34];
seg = [0.6, 0.58, 0.51];
segDk = [0.42, 0.39, 0.34];
hatC = [0.2, 0.2, 0.2];
brimC = [0.15, 0.14, 0.14];
bandC = [0.44, 0.18, 0.19];
glove = [0.84, 0.2, 0.2, NOGLOW];
gloveDk = [0.62, 0.13, 0.13, NOGLOW];
gloveHi = [0.92, 0.55, 0.5, NOGLOW];
lace = [0.93, 0.91, 0.89];
gold = [0.85, 0.6, 0.22, NOGLOW];
lens = [0.62, 0.66, 0.64];
lidC = [0.36, 0.36, 0.33];
cord = [0.07, 0.05, 0.05];

// Sheet point -> scad, with the body's axis on scad x = 0.
function S(sx, z, y = 0) = fromSheet(sx - 2, z, y);

// ---- Tail: a tapering grub tail on a lathe with bulging segments and dark grooves between them ----
function tailR(z) = z < 0.4 ? 0.4 : lookup(z, [[0.4, 1.6], [1, 2.8], [3, 3.9], [6, 4.9], [10, 6], [14, 6.9], [17, 7.1]]);
GROOVES = [2.8, 6.2, 9.6, 13];
function bump(z) = let(d = min([for (g = GROOVES) abs(z - g)])) 0.93 + 0.07 * min(1, d / 1.4);
TAIL = [for (z = [0.4 : 0.4 : 17]) [tailR(z) * bump(z), z]];
module tail(g = 0) { rotate([0, -5, 0]) translate([1.4, 0, 0]) lathe([for (p = TAIL) [p[0] + g, p[1]]], seg, 36); }
tail();
for (gz = GROOVES) color(segDk) intersection() {
  tail(0.12);
  rotate([0, -5, 0]) translate([-20, -20, gz - 0.35]) cube([40, 40, 0.7]);
}

// ---- Head-torso: one wide lump, the top flat under the hat ----
module lump(g = 0) {
  hull() {
    translate([0, 0, 17.6]) scale([9.6 + g, 8 + g, 2.6 + g]) sphere(1, $fn = 32);
    translate([0, 0, 21.2]) scale([10.2 + g, 8.5 + g, 4 + g]) sphere(1, $fn = 36);
    translate([-0.4, 0, 27.4]) scale([7.4 + g, 6.8 + g, 2.4 + g]) sphere(1, $fn = 32);
  }
}
color(skin) lump();
// the darker collar where the lump meets the tail
color(skinDk) intersection() { lump(0.1); translate([-20, -20, 14]) cube([40, 40, 2.6]); }
// grey-green fold lines across the front and the back wrinkles
for (f = [[21.6, -60, 10, 0.7], [18.6, 25, -8, 0.6], [20.4, 160, 6, 0.6], [23.6, 200, -6, 0.5], [19, 230, 4, 0.6]])
  color(foldC) intersection() {
    lump(0.12);
    rotate([0, 0, f[1]]) translate([0, -12, f[0]]) rotate([f[2], 0, 0]) translate([-4.5, -6, -f[3] / 2]) cube([9, 12, f[3]]);
  }

// ---- Face, turned a little to the viewer's left (the near eye at azimuth 38, the far eye at -20) ----
function headPt(az, z, d = 0) = [(8.7 + d) * sin(az), -(7.6 + d) * cos(az), z];
// far eye: small, wide, glancing to the side
eye(headPt(-20, 25.3, -0.4), 1.25, iris = [0.1, 0.09, 0.09], pupil = [0.1, 0.09, 0.09], sclera = [0.9, 0.93, 0.92], yaw = 8,
    flat = 0.5);
// near eye: half-lidded behind the monocle
eye(headPt(38, 25.4, -0.6), 1.15, iris = [0.1, 0.09, 0.09], pupil = [0.1, 0.09, 0.09], sclera = [0.9, 0.93, 0.92], yaw = 34,
    flat = 0.5, lid = 0.34, lid_tilt = 8, lid_c = lidC, squint = 0, shine = false);
// the monocle: a gold ring with a pale lens, standing proud of the eye, and a gold drop under it
translate(headPt(38, 25.6, 0.35)) rotate([0, 0, 38]) {
  color(gold) rotate([90, 0, 0]) rotate_extrude($fn = 28) translate([2.25, 0]) scale([1, 1.3]) circle(0.36, $fn = 8);
  color(gold) translate([0, 0.3, -2.9]) scale([0.9, 0.35, 0.35]) sphere(1, $fn = 10);
}
// the black cord from the monocle's edge down the near cheek
chain([headPt(55, 24.8, 0.2), headPt(64, 24, 0.25), headPt(74, 23.3, 0.2)], [0.42, 0.42, 0.38], cord);

// ---- Top hat ----
translate([-1.4, 0, 29.4]) {
  color(brimC) scale([1, 0.92, 1]) cylinder(h = 0.9, r = 6.8, $fn = 36);
  color(bandC) translate([0, 0, 0.8]) cylinder(h = 2.5, r = 5.05, $fn = 32);
  color(hatC) translate([0, 0, 3.2]) cylinder(h = 7.4, r1 = 5, r2 = 5.4, $fn = 32);
}

// ---- Arms and boxing gloves ----
ARM = [[8.6, -0.5, 18.6], [11.4, -1.6, 13.6], [14.8, -1.6, 17]];
GLOVE_AT = [20.2, -1.6, 23];
GLOVE_TILT = 40;
// A glove in its own frame: the cuff at the origin opening downwards, the fist above it, the thumb on the inner (-X)
// front side.
module glove() {
  color(glove) hull() {
    translate([0, 0, 2.2]) scale([3.3, 3.3, 2]) sphere(1, $fn = 24);
    translate([0, 0, 7.4]) scale([6.2, 5.6, 6]) sphere(1, $fn = 32);
  }
  // the thumb: a dark red curve on the front, then its pad
  // the thumb lies on the fist's inner front: a red pad ringed by its dark seam
  color(gloveDk) translate([-2.6, -3.5, 6]) rotate([0, 24, -30]) scale([2.2, 1.6, 3.4]) sphere(1, $fn = 20);
  color(glove) translate([-2.6, -3.75, 6.1]) rotate([0, 24, -30]) scale([1.85, 1.5, 3]) sphere(1, $fn = 20);
  // a pink shine on the upper outer side
  color(gloveHi) translate([2.6, -3.2, 9.6]) rotate([25, 0, 30]) scale([1.6, 0.6, 1]) sphere(1, $fn = 14);
  // the cuff with white X laces on its back
  color(glove) translate([0, 0, 1]) scale([3.3, 3.3, 1.8]) sphere(1, $fn = 24);
  for (s = [-1, 1]) color(lace) translate([0, 3.15, 1.3]) rotate([0, s * 40, 0]) scale([2.4, 0.4, 0.3]) sphere(1, $fn = 10);
}
// The near glove (+X) is held 2.6 higher so both read at shoulder height from the three-quarter view.
GLOVE_DZ = [2.6, -0.6];
for (k = [0, 1]) mirror([k, 0, 0]) {
  chain([ARM[0], ARM[1], ARM[2] + [0, 0, GLOVE_DZ[k]]], [2.7, 2.6, 2.5], skin);
  translate(GLOVE_AT + [0, 0, GLOVE_DZ[k]]) rotate([0, GLOVE_TILT, 0]) translate([0, 0, -7]) glove();
}
