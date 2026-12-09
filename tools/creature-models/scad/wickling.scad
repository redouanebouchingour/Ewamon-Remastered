// Wickling: a candle ghost of pale wax. Checklist (front sheet, art x; the body's axis is at sheet x -2, so S()
// below shifts the sheet by +2 and the body stands on scad x = 0):
//  - body: a soft round wax blob, x -11.6..6 (half-width 8.9), z 9.5..28, widest at the middle, the shoulders
//    rounding over into a small rim lip round the wick at z 28; a hem of soft uneven lobes at z 9.5..11 with pale
//    drips pooling under it (one hanging at x 1 to z 8.5). It floats: the ice shards and wax drops below it reach
//    z 5 (the sparkle at z 0 in the art's corner is a watermark).
//  - face: ONE big round eye looking straight ahead, centre (-3.9, 20.3), radius 3.6: a pale blue-grey outer ring,
//    a navy rim, a blue iris, a dark pupil and a white shine at the upper left, a small one lower right. Game stance
//    (2026-12-09): the eye sits on the body's front (azimuth 0), not turned towards the art's camera.
//  - wax drips: the rim melting over in a tan band of uneven scallops (z 24.5..28) with runs of different lengths
//    down the shoulders ending in round drops (x -11 to z 20, -8, -4.5, -0.5, +2.5 to z 21.5) and one long run on
//    the lower front (x -1.7..2.1, z 12.5..18).
//  - arms: two soft round stubs, the near one (viewer's right) x 5.5..8.5 z 14..19.5, the far one x -13..-11 z
//    14..18.5; mirrored.
//  - flame: a soft wavy ghost flame on the wick, x -7..6.5, z 27.7..40: violet outer tongues curling up from a round
//    bulb (the main tongue to z 40, a hooked one to the right, licks all round), a blue layer inside them and a bright
//    cyan core low in the middle, front and back, nested so the flame has depth from every side.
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

// ---- Body: a soft round wax blob on a lathe, widest at the middle, rounded shoulders, a small rim lip ----
PROF = [[5.2, 9.6], [7.2, 10.3], [8.5, 11.7], [9.3, 13.7], [9.6, 16.3], [9.5, 19], [9.0, 21.6], [8.0, 23.9], [6.6, 25.9],
        [5.2, 27.2], [4.2, 27.8], [0, 27.9]];
module body(g = 0) { lathe([for (p = PROF) [p[0] + g, p[1]]], wax, 56); }
body();
// The rim lip round the wick and the pale pool inside it.
color(waxLt) rotate_extrude($fn = 40) translate([4.1, 27.9]) scale([1.1, 0.75]) circle(1, $fn = 16);
color(waxLt) translate([0, 0, 27.9]) scale([3.6, 3.6, 0.45]) sphere(1, $fn = 28);
// The hem: soft uneven lobes all round, the front ones a little lower.
HEM = [[0, 3.4, 1.7, 0], [44, 3.0, 1.4, 1], [90, 3.3, 1.6, 0], [136, 2.9, 1.5, 1], [180, 3.4, 1.7, 0], [224, 3.0, 1.4, 1],
       [270, 3.3, 1.6, 0], [316, 3.0, 1.5, 1]];
for (h = HEM) let(a = h[0]) color(h[3] == 1 ? waxShade : wax)
  translate([5.8 * sin(a), -5.8 * cos(a), 10.4 + 0.25 * cos(a)]) scale([h[1] * 0.9, h[1] * 0.9, h[2]]) sphere(1, $fn = 20);
// Pale drips pooling under the hem: a run off the lobe ending in a round drop, a flattened pool where it gathers.
// [azimuth, drop z, drop size]
POOLS = [[12, 8.6, 1.15], [-50, 9.2, 0.9], [118, 9.0, 1.0], [205, 8.9, 1.05], [-140, 9.4, 0.8]];
for (q = POOLS) let(a = q[0], r = 7.4) color(waxLt) {
  hull() {
    translate([r * sin(a), -r * cos(a), 10.6]) scale([1.1, 1.1, 0.8]) sphere(1, $fn = 14);
    translate([(r + 0.4) * sin(a), -(r + 0.4) * cos(a), q[1]]) sphere(q[2], $fn = 14);
  }
  translate([(r - 0.6) * sin(a), -(r - 0.6) * cos(a), 9.9]) scale([2.2 * q[2], 2.2 * q[2], 0.7]) sphere(1, $fn = 18);
}

// ---- Wax drips: the rim melting over in a tan band with an uneven scalloped edge, runs ending in round drops ----
color(drip) intersection() {
  body(0.25);
  difference() {
    translate([-20, -20, 24.4]) cube([40, 40, 3.7]);
    // the uneven lower edge: scallops of different sizes and heights cut up between the runs
    for (k = [0 : 11]) let(a = k * 30 + 15, sz = 1.6 + 0.9 * ((k * 7) % 3) / 2, zz = 24.3 + 0.6 * ((k * 5) % 3))
      translate([10 * sin(a), -10 * cos(a), zz]) scale([sz, sz, 1.2 + 0.25 * sz]) sphere(1, $fn = 12);
  }
}
// The lip is tan where the wax spills over it.
color(drip) intersection() {
  rotate_extrude($fn = 40) translate([4.1, 27.9]) scale([1.25, 0.9]) circle(1, $fn = 16);
  for (a = [-70, -15, 50, 140, 220]) rotate([0, 0, a]) translate([0, -8, 26]) scale([2.2, 6, 3]) sphere(1, $fn = 12);
}
// Surface point of the body at azimuth a (0 = front, + towards +X) and height z, pushed out by d.
function rAt(z) = let(i = max([for (k = [0 : len(PROF) - 2]) if (PROF[k][1] <= z) k]),
  t = (z - PROF[i][1]) / (PROF[i + 1][1] - PROF[i][1])) PROF[i][0] + t * (PROF[i + 1][0] - PROF[i][0]);
function surf(a, z, d = 0) = let(r = rAt(z) + d) [r * sin(a), -r * cos(a), z];
// [azimuth, top z, bottom z, width]: runs of different lengths, each ending in a round drop
RUNS = [[-58, 25.6, 19.8, 1.5], [-30, 25.2, 22.6, 1.1], [-12, 25.4, 21.2, 1.3], [16, 25.2, 23.2, 1.0], [40, 25.6, 21.8, 1.5],
        [66, 25.4, 20.6, 1.7], [100, 25.6, 23.0, 1.2], [140, 25.4, 21.2, 1.5], [168, 25.6, 23.6, 1.0], [196, 25.4, 22.0, 1.4],
        [228, 25.6, 21.4, 1.3], [264, 25.4, 23.0, 1.2], [300, 25.6, 22.4, 1.1]];
for (r = RUNS) color(drip) {
  hull() {
    translate(surf(r[0], r[1], -0.25)) rotate([0, 0, r[0]]) scale([r[3] * 1.15, 0.5, 1]) sphere(1, $fn = 14);
    translate(surf(r[0], r[2] + 1.0, -0.25)) rotate([0, 0, r[0]]) scale([r[3] * 0.75, 0.5, 1]) sphere(1, $fn = 14);
  }
  translate(surf(r[0], r[2] + 0.8, -0.15)) rotate([0, 0, r[0]]) scale([r[3] * 0.85, 0.6, r[3] * 0.85]) sphere(1, $fn = 14);
}
// The long run on the lower front, under the eye's right.
color(drip) hull() {
  translate(surf(40, 18, -0.25)) rotate([0, 0, 40]) scale([0.9, 0.5, 1]) sphere(1, $fn = 14);
  translate(surf(40, 13.8, -0.25)) rotate([0, 0, 40]) scale([1.1, 0.5, 1]) sphere(1, $fn = 14);
}
color(drip) translate(surf(40, 13.7, -0.15)) rotate([0, 0, 40]) scale([1.15, 0.6, 1.05]) sphere(1, $fn = 14);

// ---- The one big eye, looking straight at the viewer ----
EYE_A = 0; EYE_Z = 20.8;
translate(surf(EYE_A, EYE_Z, -0.7)) rotate([0, 0, EYE_A]) {
  color(ringC) scale([4.1, 1.2, 4.1]) sphere(1, $fn = 32);
  color(rimC) translate([0, -0.35, 0]) scale([3.35, 1.1, 3.35]) sphere(1, $fn = 32);
  color(irisC) translate([0, -0.6, 0]) scale([2.8, 1, 2.8]) sphere(1, $fn = 28);
  color(pupilC) translate([0, -0.95, 0]) scale([1.45, 0.75, 1.45]) sphere(1, $fn = 20);
  color("white") translate([-1.1, -1.5, 1.1]) scale([0.8, 0.4, 0.8]) sphere(1, $fn = 12);
  color("white") translate([1.15, -1.4, -1.15]) scale([0.38, 0.3, 0.38]) sphere(1, $fn = 8);
}

// ---- Soft round stub arms, a little out and down ----
ARM = [[8.4, 0.2, 17.0], [11.6, -0.3, 15.0]];
mirror_x() color(wax) hull() {
  translate(ARM[0]) scale([1.9, 2.3, 2.6]) sphere(1, $fn = 20);
  translate(ARM[1]) scale([1.6, 1.5, 1.5]) sphere(1, $fn = 18);
}

// ---- Ghost flame: a soft wavy flame in three nested layers, violet outside, blue inside, a bright cyan core ----
// Built at the art's height (its tip at z 40), then made a little wider about the wick to fill the drawn width.
module flame() {
  // A tongue: a hull of flattened balls along P (thinner across its own radial direction, so each lick is a soft leaf
  // rather than a finger), tapering to a sharp curled tip.
  module lick(P, R, c, flat = 0.62) {
    phi = atan2(P[0][1], P[0][0]) - 90;
    color(c) for (i = [0 : len(P) - 2]) hull() {
      translate(P[i]) rotate([0, 0, phi]) scale([R[i], R[i] * flat, R[i]]) sphere(1, $fn = 16);
      translate(P[i + 1]) rotate([0, 0, phi]) scale([R[i + 1], R[i + 1] * flat, R[i + 1]]) sphere(1, $fn = 16);
    }
  }
  // the violet flame body: a tall soft teardrop on the wick, a few tongues leaving its upper half and curling up
  // (flattened front to back, so the blue and cyan layers in front of it and behind it cover most of the lower flame)
  scale([1, 0.72, 1]) lathe([[0, 27.8], [3.0, 28.4], [4.4, 29.6], [5.0, 31.0], [4.9, 32.6], [4.4, 34.2], [3.5, 35.8],
                            [2.4, 37.2], [1.2, 38.4], [0, 39.0]], violet, 40);
  VIOLET = [
    [[[0.2, 0.2, 33.4], [0.6, 0.2, 35.6], [1.4, 0.1, 37.4], [1.6, 0, 39.0], [0.8, -0.1, 40.3]], [2.6, 2.0, 1.4, 0.75, 0.15]],
    [[[2.4, 0.1, 33.0], [4.0, 0.2, 34.2], [5.0, 0.2, 35.8], [5.2, 0.1, 37.6], [4.6, 0, 39.4]], [2.0, 1.5, 1.05, 0.6, 0.15]],
    [[[-2.4, 0.1, 33.0], [-3.4, 0.2, 34.6], [-3.6, 0.1, 36.2], [-3.0, 0, 37.8]], [1.9, 1.3, 0.75, 0.15]],
    [[[0.1, 2.0, 33.2], [0.0, 2.8, 35.0], [-0.6, 2.8, 36.8], [-1.0, 2.2, 38.2]], [1.8, 1.25, 0.7, 0.15]],
    [[[-0.2, -2.0, 33.2], [-0.5, -2.8, 35.0], [-0.1, -2.8, 36.8], [0.6, -2.2, 38.0]], [1.7, 1.15, 0.65, 0.15]],
  ];
  for (t = VIOLET) lick(t[0], t[1], violet, 0.7);
  // the blue layer inside, showing at the front and the back: a soft teardrop with a lick rising off it
  for (sy = [-1, 1]) {
    color(blue) hull() {
      translate([0, 1.5 * sy, 31.2]) scale([3.9, 2.5, 3.2]) sphere(1, $fn = 28);
      translate([0.3, 1.7 * sy, 34.6]) scale([1.8, 1.4, 1.7]) sphere(1, $fn = 20);
      translate([0.9, 1.5 * sy, 37.4]) sphere(0.3, $fn = 10);
    }
    lick([[-2.2, 2.6 * sy, 32.8], [-3.2, 2.8 * sy, 34.4], [-3.0, 2.6 * sy, 36.0], [-2.3, 2.2 * sy, 37.0]], [1.3, 0.9, 0.5, 0.15],
         blue, 0.55);
  }
  // the bright cyan core, low in the middle, poking out of the blue at the front and the back
  for (sy = [-1, 1]) color(cyan) hull() {
    translate([-0.2, 2.4 * sy, 30.6]) scale([2.7, 2.1, 2.5]) sphere(1, $fn = 24);
    translate([0, 2.7 * sy, 33.6]) scale([1.2, 1.1, 1.2]) sphere(1, $fn = 16);
    translate([0.6, 2.5 * sy, 35.8]) sphere(0.25, $fn = 10);
  }
  // the wick, a violet stub at the core's foot
  color(violet) hull() { translate([0, 0, 27.6]) sphere(0.5, $fn = 8); translate([0, -0.6, 29.6]) sphere(0.45, $fn = 8); }
}
translate([0, 0, 27.8]) scale([1.18, 1.18, 1]) translate([0, 0, -27.8]) flame();

// ---- Floating bits: soft ice shards, wax drops and flame sparks ----
// [sheet x, z, depth, length, tilt, colour (0 shard, 1 wax drop, 2 spark violet)]
BITS = [[-17.6, 15.3, -2, 1.3, 30, 0], [-15.9, 18.5, 3, 1.5, -10, 1], [-14.4, 11.5, -3, 1.4, 25, 1], [-10.6, 9, -6, 1.2, 40, 0],
        [-6.9, 8, -8, 0.6, 20, 0], [-4.6, 6.5, -8, 1.1, 35, 0], [2.3, 5.5, -6, 0.8, -20, 1], [5.1, 9.1, -4, 1, -30, 0],
        [9.9, 18.5, 6, 1, -10, 0], [9.5, 12.8, 2, 1.5, -25, 1], [10.8, 10.2, 4, 1, -35, 0], [12.5, 16.2, 9, 1.4, 5, 0],
        [-6.2, 36, 2, 0.9, 30, 0], [2.6, 39.2, 2, 0.8, -40, 2], [8.1, 38.8, 3, 1, -40, 2], [7.6, 35, 2, 0.8, -30, 2],
        [5.9, 31.8, 1, 0.9, -60, 0]];
for (b = BITS) color(b[5] == 0 ? shardC : b[5] == 1 ? dripLt : violet)
  translate(S(b[0], b[1], b[2])) rotate([0, b[4], 30]) scale([0.55 * b[3], 0.45 * b[3], b[3]]) sphere(1, $fn = 10);
