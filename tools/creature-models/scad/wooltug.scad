// Wooltug: Mufflo grown into a sturdy shaggy ram.
// Checklist (front sheet, 40 units tall):
// - body: a heavy tan-cream fleece, sheet x -17..18, z 5..31, a lumpy shaggy outline (one seamless rippled surface,
//   light cream crests over tan creases, no round pillows); legs:
//   four, longer, tan-pink with dark brown hooves, splayed in a stride: x -15 (far front, forward), 4, -0.5, 15.5.
// - head: upper left, x -19..6, z 20..40, turned to the viewer's left a little: a long pale face (x -14..-3,
//   z 20.4..30.8, the muzzle narrowing low on the left) framed by wool: a hood with fringe over the brow, a ruff.
//   The face is a broad flat shield (x -14..-4.5 at the eyes, the chin x -12..-8.6 at z 20.6) set in the hood.
//   Two stern half-lidded black eyes, the lids sloping down to the nose: near (-6.5..-4.3, 27.6..29.2, a glint on its
//   left), far (-13.3..-12.4, 27.5..29.2) a narrow slit at the face's edge, a glint on its left; fringe locks hang
//   to z 29.5..30.4 just over them. A pink-brown nose triangle with two black nostrils (-12.6 / -10.6, 24.2), a line
//   down to the flat mouth (x -13..-9.7, z 22.2).
// - ears: horizontal, tan with a pink-brown inside: far (x -19..-15, z 28.6..30.6), near (x -1.5..4.5, z 27.5..31).
// - horns: short grey ram horns: near one arching up and out back (x -5..5.5, z 33..37.6), far one a hook up
//   (x -15.6..-13, z 35..39.7).
// - collar: a brown leather strap across the throat (x -11 z 18.5 to x -2 z 21), a bronze-brown bell hanging at the
//   front (x -11..-7, z 11.8..16.8).
// - back: the stubby tail hanging at the back (back sheet x -12..-7, z 15..26).
include <lib.scad>

wool = [0.86, 0.71, 0.53];
woolHi = [0.95, 0.87, 0.73];
fleeceHi = [0.92, 0.8, 0.63];
face = [0.96, 0.87, 0.77];
muzzle = [0.9, 0.76, 0.68];
nose = [0.72, 0.45, 0.38];
ink = [0.08, 0.05, 0.04];
earC = [0.85, 0.69, 0.51];
earIn = [0.74, 0.52, 0.44];
horn = [0.5, 0.47, 0.43];
hornHi = [0.66, 0.63, 0.59];
leg = [0.86, 0.7, 0.6];
hoof = [0.4, 0.3, 0.23];
leather = [0.5, 0.32, 0.19];
bell = [0.68, 0.46, 0.27];
bellDk = [0.36, 0.23, 0.14];

// Fleece body: ONE seamless shaggy surface (a polyhedron) instead of round pillows, which read as tiles: an
// ellipsoid rippled into drooping tiers whose creases wave round the body, and a ragged hem. The
// crests are the light cream wool and the creases the tan (the art's strand shading): the surface is split along the
// contour where the ripple crosses L0, so the two colours meet in wavy lines with no step between them.
BC = [0, 2, 16.5];
BR = [15.5, 19, 13.2];
function dir(az, el) = [cos(el) * cos(az), cos(el) * sin(az), sin(el)];
function rip(az, el) = let(hem = el < 0 ? -sin(el) : 0)
  0.065 * abs(sin(4.2 * el + 14 * sin(4 * az + 10) + 8 * sin(9 * az) + 5 * sin(15 * az + 40))) + 0.045 * hem * sin(12 * az + 25) - 0.03;
L0 = -0.016;
function shagP(az, el, flat = false) = let(u = dir(az, el)) BC +
  [BR[0] * u[0], BR[1] * u[1], BR[2] * u[2]] * (1 + (flat ? L0 : rip(az, el)) * fade(el));
// the ripple fades out at the poles, so the top and bottom close smoothly with no pinch
function fade(el) = min(1, 2.5 * cos(el));
NA = 72;
NE = 36;
function elAt(i) = -86 + i * 172 / (NE - 1);
module shag(flat = false) {
  pts = concat([for (i = [0 : NE - 1], j = [0 : NA - 1]) shagP(j * 360 / NA, elAt(i), flat)],
               [shagP(0, -90, flat), shagP(0, 90, flat)]);
  bot = NE * NA;
  faces = concat(
    [for (i = [0 : NE - 2], j = [0 : NA - 1]) [i * NA + j, (i + 1) * NA + j, (i + 1) * NA + (j + 1) % NA, i * NA + (j + 1) % NA]],
    [for (j = [0 : NA - 1]) [j, (j + 1) % NA, bot]],
    [for (j = [0 : NA - 1]) [(NE - 1) * NA + j, bot + 1, (NE - 1) * NA + (j + 1) % NA]]);
  polyhedron(pts, faces);
}
color(wool) intersection() { shag(); shag(true); }
color(fleeceHi) difference() { shag(); shag(true); }

// Legs: longer, splayed in a stride, dark hooves.
LEGS = [[9, -11, 9.4, -10], [-9, -11, 9.8, -14], [9, 11, 9.6, 12], [-9, 11, 9.4, 9.5]];   // [x, y top, x foot, y foot]
for (l = LEGS) {
  s = sign(l[0]);
  limb([l[0], l[1], 8.5], [s * l[2], l[3], 2.6], 2.5, 2, leg);
  color(hoof) translate([s * l[2], l[3] - 0.3, 0]) cylinder(h = 2.6, r1 = 2.4, r2 = 2.1, $fn = 16);
}

// Head: built in its own frame (facing -Y), turned a little to the creature's right.
HC = [0, -12, 27];
HT = -12;
HS = 1.12;
EYE = [4.4, -4.3, 1.25];
// fringe locks over the brow: [x, bottom z] in the head block
FRINGE = [[-4.4, 2.3], [-1.4, 2.4], [1.6, 3.1], [4.6, 3.3]];
CROWN = [[0, -2, 9.4], [0, 2.6, 9.8], [0, 6.4, 7.6], [4.6, 2.6, 8.4], [-4.6, 2.6, 8.4]];
HORN = [[5, -3, 6.5], [7, -2.6, 9.6], [9.6, -1.4, 10.2], [12.4, 0, 8.4]];
translate(HC) rotate([0, 0, HT]) scale(HS) {
  // wool: the hood, the ruff round the face, locks of fringe hanging over the brow and down the cheeks
  ell([7.4, 7.2, 6.4], [0, 1.6, 4.4], woolHi);
  ell([8, 6.6, 8.6], [0, 1.8, -3.4], wool);
  for (l = CROWN) color(woolHi) translate(l) scale([3.2, 3, 1.6]) sphere(1, $fn = 16);
  // the leather collar: a band of the ruff's own shape a little proud of it, across the throat
  color(leather) intersection() {
    ell([8.7, 7.3, 9.3], [0, 1.8, -3.4]);
    translate([-10, -10, -7.9]) cube([20, 20, 1.8]);
  }
  for (l = FRINGE) color(woolHi) translate([l[0], -4.9 + 0.075 * l[0] * l[0], l[1] + 1.8]) rotate([0, 0, 1.2 * l[0]]) scale([2.3, 0.9, 1.8]) sphere(1, $fn = 16);
  mirror_x() color(woolHi) translate([7.4, -1.2, -2.2]) scale([1.5, 2.4, 4]) sphere(1, $fn = 18);   // cheek locks
  // the broad pale face: a flat shield, wide at the eyes, narrowing to a short muzzle and chin
  color(face) hull() {
    translate([0, -2.6, 1.0]) scale([5.6, 3, 3.4]) sphere(1, $fn = 28);
    translate([0, -4.9, -3.6]) scale([3.2, 2.5, 2.4]) sphere(1, $fn = 24);
  }
  // the nose: a pink-brown triangle with two black nostrils, a line down to the flat mouth
  color([nose[0], nose[1], nose[2], NOGLOW]) hull() {
    translate([0, -7.15, -2.95]) scale([0.5, 0.35, 0.45]) sphere(1, $fn = 10);
    translate([0, -6.95, -2.2]) scale([1.3, 0.35, 0.3]) sphere(1, $fn = 10);
  }
  mirror_x() color(ink) translate([1.25, -6.95, -2.2]) scale([0.36, 0.3, 0.36]) sphere(1, $fn = 10);
  color(ink) hull() { translate([0, -7.25, -3.1]) sphere(0.22, $fn = 8); translate([0, -7.25, -4.2]) sphere(0.22, $fn = 8); }
  color(ink) hull() { translate([-1.6, -7.05, -4.3]) sphere(0.26, $fn = 8); translate([1.6, -7.05, -4.3]) sphere(0.26, $fn = 8); }
  // stern half-lidded black eyes, the lids sloping down to the nose, a glint on each
  mirror_x() eye(EYE, 1.0, iris = ink, sclera = ink, pupil = ink, yaw = 22, flat = 0.5, lid = 0.38, lid_tilt = 16,
      lid_c = face, shine = false);
  // stern brows: a dark stroke along each lid edge, sloping down towards the nose
  mirror_x() color(ink) hull() { translate([2.9, -5.25, 2.0]) sphere(0.24, $fn = 8); translate([5.6, -4.1, 2.75]) sphere(0.24, $fn = 8); }
  color("white") translate([4.3, -5.3, 1.3]) sphere(0.27, $fn = 8);
  color("white") translate([-5.1, -4.95, 1.3]) sphere(0.27, $fn = 8);
  // ears out to the sides, a pink-brown inside: the near one level, the far one swept forward
  translate([9, -0.6, 1.4]) rotate([0, 4, 6]) { petal([3.8, 1.9, 1], [0, 0, 0], [90, 0, 0], earC); petal([2.8, 1, 0.6], [0, -0.5, -0.3], [90, 0, 0], earIn); }
  translate([-8.8, -3.2, 1.6]) rotate([0, -4, 200]) { petal([3.8, 1.9, 1], [0, 0, 0], [90, 0, 0], earC); petal([2.8, 1, 0.6], [0, -0.5, -0.3], [90, 0, 0], earIn); }
  // short grey ram horns arching up, out and back
  mirror_x() {
    chain(HORN, [1.7, 1.5, 1.05, 0.4], horn);
    chain([[5.4, -3.6, 7.6], [7.2, -3.2, 10.2]], [0.8, 0.65], hornHi);
  }
}

// The bell hanging at the front, under the collar (the collar is in the head block, round the ruff).
translate([0, -17.8, 12.4]) {
  color(bell) cylinder(h = 4.4, r1 = 2.5, r2 = 1.7, $fn = 18);
  color(bell) translate([0, 0, 4.4]) scale([1, 1, 0.6]) sphere(1.7, $fn = 14);
  color(bellDk) translate([0, 0, -0.1]) cylinder(h = 0.5, r = 2.1, $fn = 18);
  color(bellDk) translate([0, -1.5, 1.6]) scale([0.5, 0.5, 1.4]) sphere(0.8, $fn = 10);   // the slot
}

// Stubby tail hanging at the back.
chain([[0, 18.5, 24], [0, 21.2, 22.4], [0, 21.4, 18.6]], [2.7, 2.6, 2], wool);
