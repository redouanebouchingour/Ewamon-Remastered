// Wickling: a candle ghost of pale wax. Checklist (front sheet, art x; the body's axis is at sheet x -2, so S()
// below shifts the sheet by +2 and the body stands on scad x = 0):
//  - body: a squat round wax blob, x -11.6..6 (half-width 8.9), z 9.5..28, the shoulders rounding into a flat top
//    rim at z 28 (x -7.6..4.6); a hem of soft lobes at z 9.5..11 and one pale drip hanging at x 1 to z 8.5. It floats:
//    the ice shards and wax drops below it reach z 5 (the sparkle at z 0 in the art's corner is a watermark).
//  - face: ONE big round eye looking straight at the viewer, centre (-3.9, 20.3), radius 3.6: a pale blue-grey outer
//    ring, a navy rim, a blue iris, a dark pupil and a white shine at the upper left, a small one lower right.
//  - wax drips: a tan band under the rim (z 25.5..27.6) with runs down the shoulders (x -11 to z 20, -8, -4.5, -0.5,
//    +2.5 to z 21.5) and one long run on the lower front (x -1.7..2.1, z 12.5..18).
//  - arms: two soft stubs, the near one (viewer's right) x 5.5..8.5 z 14..19.5, the far one x -13..-11 z 14..18.5.
//  - flame: a violet ghost flame on the wick, x -7..6.5, z 27.7..40: a round bulb at (-2.3, 31.3), the main tongue
//    up to (0.6, 39.3), a hooked tongue sweeping right then up to (5.6, 40.3), a short tongue right at z 32.5, a nub
//    up-left at (-4.4, 36); a blue layer inside and a glowing cyan core low and left (x -4.8..-0.6, z 28.3..34.3).
//  - around it: blue ice shards and tan wax drops floating in a ring (13 of them) and violet sparks over the flame.
//  - back: the plain wax back, the tan band and its drips, the flame.
include <lib.scad>

wax = [0.8, 0.88, 0.88];
waxLt = [0.89, 0.96, 0.93];
waxShade = [0.7, 0.79, 0.82];
drip = [0.76, 0.68, 0.55];
dripLt = [0.82, 0.75, 0.63];
ringC = [0.67, 0.74, 0.77];
rimC = [0.16, 0.2, 0.32];
irisC = [0.36, 0.48, 0.68];
pupilC = [0.08, 0.12, 0.22];
violet = [0.4, 0.34, 0.72, NOGLOW];
blue = [0.31, 0.62, 0.84, NOGLOW];
cyan = [0.52, 0.95, 0.91, GLOW];
shardC = [0.33, 0.62, 0.83, NOGLOW];

// Sheet point -> scad, with the body's axis on scad x = 0.
function S(sx, z, y = 0) = fromSheet(sx + 2, z, y);

// ---- Body: a round wax blob on a lathe, flat top rim ----
PROF = [[6.2, 9.8], [7.8, 10.6], [8.7, 12.4], [9, 15.5], [9, 19.5], [8.6, 22.5], [7.8, 25], [6.6, 26.9], [5.4, 27.8],
        [4.2, 28.1], [0, 27.8]];
module body(g = 0) { lathe([for (p = PROF) [p[0] + g, p[1]]], wax, 48); }
body();
// The hem: soft lobes all round, the front ones a little lower.
for (i = [0 : 6]) let(a = i * 360 / 7 + 10) color(i % 2 == 0 ? waxShade : wax)
  translate([5.7 * sin(a), -5.7 * cos(a), 11.2 + 0.3 * cos(a * 2)]) scale([3.4, 3.4, 1.5]) sphere(1, $fn = 20);
// The pool on top, lighter wax round the wick.
color(waxLt) translate([0, 0, 27.6]) scale([5.2, 5, 0.6]) sphere(1, $fn = 32);
// A pale drip hanging under the hem at the front.
color(waxLt) hull() { translate(S(1, 11.4, -5.4)) sphere(0.9, $fn = 14); translate(S(1, 9.6, -5.6)) sphere(1.1, $fn = 14); }

// ---- Wax drips: the tan band under the rim and the runs down the body ----
color(drip) intersection() {
  body(0.25);
  difference() {
    translate([-20, -20, 25.4]) cube([40, 40, 2.45]);
    // a wavy lower edge: scallops cut up between the runs
    for (a = [0 : 30 : 359]) translate([10 * sin(a + 15), -10 * cos(a + 15), 25.2]) scale([2.2, 2.2, 1.1]) sphere(1, $fn = 10);
  }
}
// Surface point of the body at azimuth a (0 = front, + towards +X) and height z, pushed out by d.
function rAt(z) = let(i = max([for (k = [0 : len(PROF) - 2]) if (PROF[k][1] <= z) k]),
  t = (z - PROF[i][1]) / (PROF[i + 1][1] - PROF[i][1])) PROF[i][0] + t * (PROF[i + 1][0] - PROF[i][0]);
function surf(a, z, d = 0) = let(r = rAt(z) + d) [r * sin(a), -r * cos(a), z];
// [azimuth, top z, bottom z, width]
RUNS = [[-55, 26.4, 20.6, 1.5], [-14, 26.2, 21.8, 1.3], [13, 26.2, 23.2, 1.1], [40, 26.4, 22.2, 1.5], [64, 26.4, 21.6, 1.7],
        [100, 26.4, 23, 1.2], [140, 26.4, 21.6, 1.5], [185, 26.4, 22.6, 1.4], [225, 26.4, 21.8, 1.3], [265, 26.4, 23.2, 1.2]];
for (r = RUNS) {
  // a flat run hugging the wax, widening a little into a rounded drop at its end
  color(drip) hull() {
    translate(surf(r[0], r[1], -0.25)) rotate([0, 0, r[0]]) scale([r[3] * 1.1, 0.5, 1]) sphere(1, $fn = 14);
    translate(surf(r[0], r[2] + 0.8, -0.25)) rotate([0, 0, r[0]]) scale([r[3] * 0.9, 0.5, 1]) sphere(1, $fn = 14);
  }
}
// The long run on the lower front, under the eye's right.
color(drip) hull() {
  translate(surf(40, 18, -0.25)) rotate([0, 0, 40]) scale([0.9, 0.5, 1]) sphere(1, $fn = 14);
  translate(surf(40, 13.8, -0.25)) rotate([0, 0, 40]) scale([1.1, 0.5, 1]) sphere(1, $fn = 14);
}
color(drip) translate(surf(40, 13.6, -0.2)) rotate([0, 0, 40]) scale([1.4, 0.6, 1.1]) sphere(1, $fn = 14);

// ---- The one big eye, looking straight at the viewer ----
EYE_A = 8; EYE_Z = 20.8;
translate(surf(EYE_A, EYE_Z, -0.7)) rotate([0, 0, EYE_A]) {
  color(ringC) scale([4.1, 1.2, 4.1]) sphere(1, $fn = 32);
  color(rimC) translate([0, -0.35, 0]) scale([3.35, 1.1, 3.35]) sphere(1, $fn = 32);
  color(irisC) translate([0, -0.6, 0]) scale([2.8, 1, 2.8]) sphere(1, $fn = 28);
  color(pupilC) translate([0, -0.95, 0]) scale([1.45, 0.75, 1.45]) sphere(1, $fn = 20);
  color("white") translate([-1.1, -1.5, 1.1]) scale([0.8, 0.4, 0.8]) sphere(1, $fn = 12);
  color("white") translate([1.15, -1.4, -1.15]) scale([0.38, 0.3, 0.38]) sphere(1, $fn = 8);
}

// ---- Stubby soft arms ----
mirror_x() color(wax) hull() {
  translate([7.6, 0.2, 17.2]) scale([1.6, 2.4, 2.8]) sphere(1, $fn = 18);
  translate([11.2, -0.3, 15.2]) scale([1.5, 1.3, 1.3]) sphere(1, $fn = 14);
}

// ---- Ghost flame: soft thick tongues, violet outside, blue inside, a cyan core ----
module tongue(pts, rs, c, y = 0) { chain([for (p = pts) S(p[0], p[1], y)], [for (r = rs) max(r, 0.55)], c, $fn = 18); }
color(violet) translate(S(-2.1, 31.6)) scale([4.9, 4.4, 4.3]) sphere(1, $fn = 32);
tongue([[-2.4, 32.5], [-2.0, 35.5], [-1.6, 38], [-0.4, 39.6]], [3.3, 2.4, 1.5, 0.6], violet);
tongue([[-0.8, 34.4], [2.4, 35.5], [4.6, 36.2], [5.4, 38], [5.8, 40.3]], [2.6, 2, 1.6, 1.1, 0.6], violet);
tongue([[0.4, 31.8], [2.4, 32.6], [3.6, 33.3]], [1.8, 1.1, 0.6], violet);
tongue([[-4, 33.4], [-4.5, 35.2], [-4.4, 36.2]], [1.6, 0.9, 0.55], violet);
// the blue layer, a little towards the viewer
color(blue) translate(S(-2.8, 31.1, -1.6)) scale([3.4, 3, 3.3]) sphere(1, $fn = 28);
tongue([[-2.6, 32.6], [-1.5, 35.4], [-0.7, 36.7]], [2.3, 1.3, 0.4], blue, -1.4);
tongue([[1, 35.3], [3, 35.6], [4.6, 35.8]], [0.8, 0.6, 0.3], blue, -1.2);
// the glowing core, low and left, nearest the viewer
color(cyan) translate(S(-3, 30.8, -3)) scale([2.3, 1.5, 2.6]) sphere(1, $fn = 24);
tongue([[-3, 31.4], [-2.2, 33], [-1.6, 34]], [2, 1.3, 0.7], cyan, -3);
// the back shows the same blue layer and core
color(blue) translate(S(-2.2, 31.4, 1.8)) scale([3.4, 2.8, 3.3]) sphere(1, $fn = 28);
tongue([[-2.2, 32.6], [-1.3, 35.4], [-0.6, 36.7]], [2.2, 1.3, 0.55], blue, 1.8);
color(cyan) translate(S(-2.2, 31, 3.4)) scale([2, 1.3, 2.4]) sphere(1, $fn = 24);
// the wick, a violet stub through the core
color(violet) hull() { translate(S(-2.4, 28.2, -1)) sphere(0.5, $fn = 8); translate(S(-2.2, 30, -2.4)) sphere(0.45, $fn = 8); }

// ---- Floating bits: soft ice shards, wax drops and flame sparks ----
// [sheet x, z, depth, length, tilt, colour (0 shard, 1 wax drop, 2 spark violet)]
BITS = [[-17.6, 15.3, -2, 1.3, 30, 0], [-15.9, 18.5, 3, 1.5, -10, 1], [-14.4, 11.5, -3, 1.4, 25, 1], [-10.6, 9, -6, 1.2, 40, 0],
        [-6.9, 8, -8, 0.6, 20, 0], [-4.6, 6.5, -8, 1.1, 35, 0], [2.3, 5.5, -6, 0.8, -20, 1], [5.1, 9.1, -4, 1, -30, 0],
        [9.9, 18.5, 6, 1, -10, 0], [9.5, 12.8, 2, 1.5, -25, 1], [10.8, 10.2, 4, 1, -35, 0], [12.5, 16.2, 9, 1.4, 5, 0],
        [-6.2, 36, 2, 0.9, 30, 0], [2.6, 39.2, 2, 0.8, -40, 2], [8.1, 38.8, 3, 1, -40, 2], [7.6, 35, 2, 0.8, -30, 2],
        [5.9, 31.8, 1, 0.9, -60, 0]];
for (b = BITS) color(b[5] == 0 ? shardC : b[5] == 1 ? dripLt : violet)
  translate(S(b[0], b[1], b[2])) rotate([0, b[4], 30]) scale([0.55 * b[3], 0.45 * b[3], b[3]]) sphere(1, $fn = 10);
