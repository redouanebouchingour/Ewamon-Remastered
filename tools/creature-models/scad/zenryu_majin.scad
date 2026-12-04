// Zenryu (Majin): the powered-up form. The same white dragon fighter in gi trousers, now with a towering golden mane
// (long flame-like spikes standing off the crown, heavy locks falling down its left side and the whole back), both
// fists clenched and held out low, a broader chest squarer to the viewer, a red ring mark on the brow, glowing
// cyan-green eyes, a gold tail plume and small cyan lightning sparks crackling round it instead of the wind rings.
//
// Checklist (this form's own front sheet, art 40 tall; P(sx, z, d) places a sheet point d units behind the plane):
// - legs: as the base. Viewer-left foot x -16..-7.5 z 1.4..5.8, wrap x -12..-7 z 5..7; viewer-right foot
//   x 0.7..8.1 z 0..5, wrap x 0.3..6.2 z 3.6..7.6; baggy blue trousers, crotch x -3.7 z 7.
// - sash: orange band z 17..19.5 from x -9.3 to 5.4, the knot at x -5 z 16.5, two ends to z 11.
// - torso: broad bare chest x -9..6 z 17..27, pecs x -7..3 z 21..27, abs z 17.5..21.5, squarer to the viewer.
// - arms: creature's right (viewer left): a big bare upper arm out and down to the elbow x -11 z 20.5, a short
//   orange wrap x -13..-10.5 z 18..21, a clenched fist x -16.5..-13 z 17.5..21. Creature's left: the upper arm down
//   the side (under the mane), wrap x 4.5..7 z 17..20.5, the fist in front of the hip x 1..4.5 z 15.5..19.5.
// - head: facing the viewer, white muzzle x -8..-4 z 27..30 with a dark mouth line, two glowing cyan-green eyes at
//   x -7.4 and -3.9 z 30.3, a thin red ring mark on the brow at x -5.6 z 31.8. Dark brown antlers sunk in the
//   mane (x -3..0 z 33..37).
// - mane: gold (bright yellow, gold, dark gold, brown), long flame-like spikes standing up to z 40 (tips at x -10.5,
//   -8.3, -5.6, -3, -0.5, 2.9, 5.6), yellow-white at the tips; heavy locks down the viewer-right side to z 22 (x 2..8)
//   and in front of the chest top, locks framing the face's left down to z 23.
// - tail: the same thick white tail, x 5..13.4 z 6..16, rising at x 10..12 to z 19; a gold plume hooking right and
//   drooping, x 7.2..16.5 z 15..23.6.
// - sparks: small cyan zigzags with blue dots, at x -12.5 z 26.5..29.5, x 7.2 z 25.5..28, x -13.3 z 12..15,
//   x 3 z 12..14.5, and two on the chest (x 1.8 z 22..24.5, x -2.5 z 20..22).
// - back: the gold mane covers the head and the whole upper back down to z 17, the tail root and sash under it.
include <lib.scad>

// colours (the sheet's)
fur = [0.94, 0.97, 0.98];
furShade = [0.54, 0.67, 0.78];
furPale = [0.68, 0.77, 0.81];
gi = [0.28, 0.45, 0.72];
giDark = [0.12, 0.30, 0.55];
navy = [0.05, 0.20, 0.40];
ink = [0.03, 0.11, 0.28];
orange = [0.89, 0.47, 0.14, NOGLOW];
orangeDk = [0.62, 0.26, 0.08];
yellow = [0.99, 0.95, 0.52, NOGLOW];
goldM = [0.97, 0.83, 0.30, NOGLOW];
goldDk = [0.86, 0.60, 0.14];
brown = [0.49, 0.24, 0.06];
cyan = [0.33, 0.94, 0.95, GLOW];
dot = [0.45, 0.52, 0.95];
eyeC = [0.25, 0.92, 0.7, GLOW];
markC = [0.62, 0.08, 0.1];

function P(s, z, d = 0) = [s * cos(VIEW) - d * sin(VIEW), s * sin(VIEW) + d * cos(VIEW), z - 0.17 * d];
V = [-sin(VIEW), cos(VIEW), 0];

module e(r, p = [0, 0, 0], c, fn = 13) { color(c) translate(p) scale(r) sphere(1, $fn = fn); }
module lb(p1, p2, r1, r2 = undef, c, fn = 10) {
  color(c) hull() { translate(p1) sphere(r1, $fn = fn); translate(p2) sphere(r2 == undef ? r1 : r2, $fn = fn); }
}
module ch(pts, rs, c, fn = 12) { for (i = [0 : len(pts) - 2]) lb(pts[i], pts[i + 1], rs[i], rs[i + 1], c, fn); }
module bl(parts, c, fn = 18) { color(c) hull() for (q = parts) translate(q[1]) scale(q[0]) sphere(1, $fn = fn); }
module lock(a, b, w, t, n, c, k = 0.35) {
  m = a + (b - a) * k;
  color(c) hull() {
    translate(a) rotate(_dir_rot(n)) scale([w * 0.75, w * 0.75, t]) sphere(1, $fn = 7);
    translate(m) rotate(_dir_rot(n)) scale([w, w, t]) sphere(1, $fn = 7);
    translate(b) sphere(0.12, $fn = 6);
  }
}
// a flame-like golden lock: the body in c, its last third in the tip colour ct
module flock(a, b, w, t, n, c, ct, k = 0.3) {
  m = a + (b - a) * k;
  q = a + (b - a) * 0.66;
  color(c) hull() {
    translate(a) rotate(_dir_rot(n)) scale([w * 0.75, w * 0.75, t]) sphere(1, $fn = 7);
    translate(m) rotate(_dir_rot(n)) scale([w, w, t]) sphere(1, $fn = 7);
    translate(q) rotate(_dir_rot(n)) scale([w * 0.5, w * 0.5, t * 0.9]) sphere(1, $fn = 7);
  }
  color(ct) hull() {
    translate(q) rotate(_dir_rot(n)) scale([w * 0.52, w * 0.52, t * 0.95]) sphere(1, $fn = 7);
    translate(b) sphere(0.12, $fn = 6);
  }
}

// ---------------------------------------------------------------- legs and feet (as the base, the right leg nearer)
module foot(s = 1) {
  scale(s) {
    e([2.4, 2.6, 1.6], [0, 0.6, 2.0], fur);
    e([2.0, 2.2, 0.9], [0, -0.6, 0.9], navy);
    for (o = [-1.5, 0, 1.5]) {
      lb([o, -0.2, 1.6], [o * 1.25, -2.4, 1.15], 0.95, 0.8, fur);
      spike([o * 1.28, -2.7, 1.05], [o * 0.12, -1.25, -0.8], 0.78, 0.1, fur);
    }
  }
}
color(gi) hull() { e([3.8, 3.8, 3.6], P(-4.6, 15.2, 0.2), gi); e([3.7, 3.4, 3.6], P(-9.4, 12.4, -1), gi); }
color(gi) hull() { e([3.7, 3.4, 3.6], P(-9.4, 12.4, -1), gi); e([3.2, 3.0, 2.2], P(-8.9, 8.4, -1.2), gi); }
for (i = [0 : 2]) color(giDark) translate(P(-7.6 - i * 1.6, 14.0 - i * 1.2, -4.4)) rotate([0, 35 - i * 18, 30]) scale([1.9, 0.3, 0.28]) sphere(1, $fn = 8);
color(orange) translate(P(-9.5, 6.1, -1.2)) rotate([0, 4, 0]) cylinder(h = 2.1, r = 2.65, center = true, $fn = 22);
color(orangeDk) translate(P(-9.5, 6.1, -1.2)) cylinder(h = 0.5, r = 2.8, center = true, $fn = 22);
translate([P(-9.0, 0, -0.4)[0], P(-9.0, 0, -0.4)[1], 0]) rotate([0, 0, -55]) foot(1.2);

color(gi) hull() { e([3.9, 3.8, 3.8], P(0.6, 14.4, 0.5), gi); e([4.1, 3.6, 3.4], P(1.4, 10.4, 0.3), gi); }
color(gi) hull() { e([4.1, 3.6, 3.4], P(1.4, 10.4, 0.3), gi); e([3.5, 3.1, 2.3], P(2.6, 7.4, 0.4), gi); }
for (i = [0 : 1]) color(giDark) translate(P(0.0 + i * 2.2, 9.4 + i * 0.6, -3.4)) rotate([0, -40 + i * 20, 30]) scale([1.8, 0.3, 0.28]) sphere(1, $fn = 8);
color(orange) translate(P(3.3, 5.7, 0.4)) rotate([8, -14, 0]) cylinder(h = 2.4, r = 2.7, center = true, $fn = 22);
color(orangeDk) translate(P(3.3, 5.7, 0.4)) rotate([8, -14, 0]) cylinder(h = 0.5, r = 2.85, center = true, $fn = 22);
translate([P(4.2, 0, 0.2)[0], P(4.2, 0, 0.2)[1], 0]) rotate([0, 0, 12]) foot(1.3);

// ---------------------------------------------------------------- waist, sash
bl([[[5.4, 4.5, 2.4], P(-2, 16.2, 0.5)], [[4.9, 4.1, 1.6], P(-2, 17.9, 0.5)]], gi);
color(orange) translate(P(-2, 18.3, 0.5)) rotate([0, -6, 20]) scale([6.0, 4.9, 1]) cylinder(h = 2.4, r = 1, center = true, $fn = 32);
e([1.35, 0.9, 1.15], P(-5.2, 17.3, -4.4), orange);
lock(P(-5.3, 16.6, -4.5), P(-7.0, 11.2, -4.3), 1.15, 0.35, V, orange, 0.5);
lock(P(-4.7, 16.6, -4.6), P(-3.4, 11.4, -4.7), 1.0, 0.35, V, orangeDk, 0.5);

// ---------------------------------------------------------------- torso: broader, squarer to the viewer
T = P(-2, 22.4, 0.5);
translate(T) rotate([0, 0, 25]) {
  bl([[[7.4, 4.4, 4.4], [0, 0, 2.2]], [[5.4, 3.9, 3.4], [0, 0, -3.0]]], fur);
  mirror_x() {
    e([3.3, 1.5, 2.4], [3.0, -3.3, 2.6], fur);
    e([2.9, 0.6, 0.4], [2.9, -3.2, 0.5], furShade);
  }
  for (z = [-4.0, -2.6, -1.2]) mirror_x() e([1.2, 0.8, 0.72], [1.2, -3.35, z], fur);
  lb([0, -3.4, -4.4], [0, -3.5, 0.2], 0.2, 0.2, furShade);
  mirror_x() e([1.4, 2.3, 2.6], [4.6, -1.5, -2.4], fur);
}
e([2.7, 2.6, 2.6], P(-3.2, 27.6, 0), fur);   // neck

// ---------------------------------------------------------------- arms: both fists clenched and held out low
SR = P(-8.6, 24.8, 0.5);    // right shoulder (viewer left)
ER = P(-10.8, 20.4, -0.5);  // right elbow
WR = P(-12.9, 19.4, -1.5);  // right wrist
FR = P(-14.6, 19.2, -2.2);  // right fist
SL = P(4.6, 24.8, 1.5);     // left shoulder (under the mane)
EL = P(6.2, 20.5, 0.5);     // left elbow
WL = P(5.0, 18.6, -2.0);    // left wrist
FL = P(2.9, 17.6, -3.2);    // left fist, in front of the hip
module wrap(p, q, r1, r2) {
  lb(p, q, r1, r2, orange);
  for (t = [0.32, 0.7]) lb(p + (q - p) * (t - 0.05), p + (q - p) * (t + 0.05), r1 + (r2 - r1) * t + 0.14, r1 + (r2 - r1) * t + 0.14, orangeDk);
}
module fist(F) {
  e([1.9, 1.8, 2.0], F, fur);
  for (i = [0 : 3]) let(dz = 1.15 - i * 0.78)
    lb(F + P(-1.3, dz + 0.3, -1.15), F + P(0.85, dz - 0.25, -1.3), 0.46, 0.42, fur, 8);
  for (i = [0 : 2]) let(dz = 0.76 - i * 0.78)
    lb(F + P(-1.3, dz + 0.3, -0.92), F + P(0.85, dz - 0.25, -1.1), 0.28, 0.25, ink, 6);
}
// right: a big bare upper arm with a bulging biceps, a short wrap, the fist out to the side
e([2.9, 2.8, 2.9], SR, fur);
lb(SR, ER, 2.6, 2.2, fur);
e([2.3, 2.1, 2.6], (SR + ER) / 2 + P(-0.3, 0, -0.8), fur);
wrap(ER, WR, 2.1, 1.9);
fist(FR);
// left: down the side under the mane, the forearm turned in, the fist in front of the hip
e([2.7, 2.6, 2.8], SL, fur);
lb(SL, EL, 2.5, 2.1, fur);
e([2.1, 2.0, 2.4], (SL + EL) / 2 + P(0.3, 0, -0.8), fur);
wrap(EL, WL, 2.0, 1.8);
fist(FL);

// ---------------------------------------------------------------- head, facing the viewer
HC = P(-5, 30, -1);
translate(HC) rotate([0, 0, 15]) {
  e([2.6, 2.7, 2.6], [0, 0.1, 0.2], fur);
  color(fur) hull() { mirror_x() translate([1.6, -2.2, 1.15]) scale([0.9, 0.6, 0.5]) sphere(1, $fn = 10); }
  color(fur) hull() {
    translate([0, -1.7, -1.1]) scale([1.9, 1.5, 1.5]) sphere(1, $fn = 14);
    translate([0, -3.1, -1.55]) scale([1.15, 0.85, 0.95]) sphere(1, $fn = 12);
  }
  e([1.5, 1.9, 0.75], [0, -2.2, -2.4], furPale);
  mirror_x() lb([1.35, -1.5, -2.0], [0.7, -3.5, -1.95], 0.13, 0.11, ink);   // mouth line
  // glowing cyan-green eyes under a dark brow
  mirror_x() {
    eye([1.6, -2.05, 0.3], 0.62, iris = eyeC, pupil = eyeC, sclera = eyeC, yaw = 18, flat = 0.4,
        lid = 0.34, lid_tilt = 26, lid_c = navy, squint = 0.14, shine = false);
    color(navy) hull() {
      translate([2.25, -1.7, 1.0]) scale([0.45, 0.4, 0.26]) sphere(1, $fn = 8);
      translate([0.8, -2.55, 0.62]) scale([0.4, 0.35, 0.24]) sphere(1, $fn = 8);
    }
  }
  // the red ring mark on the brow: a thin ring painted flush on the forehead and the brow ridge, between the eyes
  color(markC) intersection() {
    union() {
      e([2.72, 2.82, 2.72], [0, 0.1, 0.2], markC, 18);
      hull() { mirror_x() translate([1.6, -2.2, 1.15]) scale([1.0, 0.72, 0.62]) sphere(1, $fn = 10); }
    }
    rotate([90, 0, 0]) linear_extrude(height = 6) translate([0, 1.5]) difference() { circle(0.72, $fn = 16); circle(0.46, $fn = 14); }
  }
}
// forelocks: the hairline comes down over the top of the forehead, either side of the mark
flock(P(-6.6, 33.6, -1.6), P(-8.3, 30.9, -2.6), 1.1, 0.45, V, goldM, yellow, 0.3);
flock(P(-5.2, 33.9, -2.0), P(-6.2, 32.4, -3.3), 0.9, 0.4, V, yellow, yellow, 0.3);
flock(P(-4.0, 33.9, -2.0), P(-3.4, 32.5, -3.2), 0.9, 0.4, V, goldM, yellow, 0.3);
flock(P(-3.0, 33.4, -1.4), P(-1.9, 30.8, -2.2), 1.1, 0.45, V, yellow, goldM, 0.3);
// dark brown antlers sunk in the mane
ch([P(-3.0, 32.6, -0.6), P(-1.9, 34.2, 0), P(-0.9, 35.6, 0.6)], [0.5, 0.4, 0.15], brown);
lb(P(-1.9, 34.2, -0.1), P(-2.9, 35.4, 0.2), 0.3, 0.12, brown);
ch([P(-6.8, 32.8, -0.4), P(-7.4, 34.4, 0), P(-7.3, 35.4, 0.4)], [0.45, 0.35, 0.15], brown);

// ---------------------------------------------------------------- the mane
MO = [[-11, 24], [-11.3, 29], [-10.4, 31], [-10.6, 36.8], [-9.6, 34.5], [-8.3, 39.8], [-7.2, 36.5], [-5.6, 38.2],
      [-3.0, 40], [-2.0, 37.0], [-0.5, 39.2], [0.6, 36.6], [2.9, 39.1], [3.6, 35.2], [5.6, 37.7], [5.8, 33.5],
      [6.9, 33.2], [5.3, 30], [7.8, 27], [6.9, 25.9], [8.1, 24.8], [7.4, 22.3], [6.2, 22.5], [5, 23.6], [2.5, 22.5],
      [0, 25.5], [-2.5, 23.4], [-4, 26.5], [-6, 26.5], [-8.5, 24], [-9.6, 23.4]];
color(goldM) intersection() {
  pp(4) hull() {
    e([5.4, 3.0, 4.2], [-3.0, 0, 32.6], goldM);
    e([5.2, 3.0, 4.6], [1.5, 0, 30.6], goldM);
    e([3.0, 2.4, 4.4], [-8.8, 0, 31.0], goldM);
  }
  prism(MO);
}
color(goldM) intersection() {
  pp(3.6) hull() {
    e([3.4, 2.8, 5.0], [5.4, 0, 27.0], goldM);
    e([3.0, 2.4, 3.6], [6.6, 0, 24.4], goldM);
    e([4.0, 2.8, 4.0], [2.0, 0, 30.0], goldM);
  }
  prism(MO);
}
color(goldM) intersection() {
  pp(2.4) hull() {
    e([2.6, 2.4, 4.4], [-9.4, 0, 27.0], goldM);
    e([2.2, 2.0, 2.4], [-9.8, 0, 24.6], goldM);
  }
  prism(MO);
}
// long flame-like locks in the picture plane, fanning from anchors behind the head: 0 the crown, 1 the right side,
// 2 the left of the face ([tip sx, z, d, anchor])
AN = [[-3.0, 33.0], [2.2, 29.5], [-7.4, 30.5]];
TIPS = [
  [-10.5, 36.8, 0, 0], [-8.3, 39.8, 0.4, 0], [-5.6, 38.2, 0.6, 0], [-3.0, 40.0, 0.8, 0], [-0.5, 39.2, 1, 0],
  [2.9, 39.1, 1.4, 0], [5.6, 37.7, 1.6, 0], [6.9, 33.2, 1.6, 1], [7.8, 27.0, 1.0, 1], [8.1, 24.8, 0.4, 1],
  [7.4, 22.3, -0.4, 1], [5.0, 22.8, -1.4, 1], [2.4, 22.6, -2.2, 1], [0.0, 24.6, -2.6, 1], [-2.5, 23.4, -2.8, 1],
  [-11.2, 29.0, -1.2, 2], [-10.6, 24.0, -1.6, 2], [-8.4, 23.4, -2.2, 2], [-6.4, 23.4, -3.0, 2],
];
// the crown flames: [base sx, z, tip sx, z, width], each standing nearly upright off the head, gaps between them
CROWN = [[-9.4, 30.6, -9.9, 37.2, 1.3], [-7.4, 32.4, -8.3, 39.8, 1.5], [-5.3, 33.4, -5.6, 38.2, 1.4], [-3.2, 33.8, -3.0, 40.0, 1.6],
         [-0.9, 33.8, -0.5, 39.2, 1.5], [1.5, 33.4, 2.9, 39.1, 1.5], [3.7, 32.4, 5.6, 37.7, 1.4], [5.0, 30.6, 7.0, 33.6, 1.2]];
for (i = [0 : len(CROWN) - 1]) let(c = CROWN[i])
  flock(P(c[0], c[1], 0.8), P(c[2], c[3], 1.2), c[4], 0.55, V, i % 2 == 0 ? goldM : yellow, yellow, 0.25);
for (i = [0 : len(TIPS) - 1]) if (TIPS[i][3] != 0) let(t = TIPS[i], A = AN[t[3]], b = [A[0] + (t[0] - A[0]) * 0.25, A[1] + (t[1] - A[1]) * 0.25])
  flock(P(b[0], b[1], t[3] == 0 ? 0.6 : t[2] + 0.8), P(t[0], t[1], t[3] == 0 ? max(t[2], 0) + 1.0 : t[2] - 0.4), t[3] == 0 ? 1.7 : 1.9, 0.5, V,
        i % 4 == 1 ? goldDk : i % 2 == 0 ? goldM : yellow, yellow);
// a second rank of crown flames behind the first, between them
for (i = [0 : 5]) let(t = (TIPS[i] + TIPS[i + 1]) / 2, A = AN[0])
  lock(P(A[0] + (t[0] - A[0]) * 0.72, 32.6, 2.4), P(t[0], t[1] - 1.2, 2.8), 1.3, 0.5, V, i % 2 == 0 ? yellow : goldM, 0.3);
// a shorter inner layer in the bright yellow, between them
for (i = [0 : len(TIPS) - 2]) if (TIPS[i][3] == TIPS[i + 1][3]) let(t = (TIPS[i] + TIPS[i + 1]) / 2, A = AN[TIPS[i][3]],
    tip = [A[0] + (t[0] - A[0]) * 0.8, A[1] + (t[1] - A[1]) * 0.8], b = [A[0] + (t[0] - A[0]) * 0.2, A[1] + (t[1] - A[1]) * 0.2])
  lock(P(b[0], b[1], TIPS[i][3] == 0 ? -0.4 : t[2] - 0.2), P(tip[0], tip[1], TIPS[i][3] == 0 ? 0.0 : t[2] - 0.6), 1.4, 0.45, V,
       i % 2 == 0 ? yellow : goldM, 0.4);
// the back: crown spikes standing up and back, then long heavy locks down the whole back to z 17
for (x = [-8, -4.5, -1, 2.5, 5.5]) flock(P(x, 34.5, 7), P(x + 1.6, 39.6 - abs(x + 1.5) * 0.25, 7.4), 2.2, 0.5, V, goldM, yellow);
color(goldDk) pp(6) hull() {
  e([6.0, 1.6, 5.0], [-0.5, 0, 28.0], goldDk);
  e([5.4, 1.4, 3.6], [-0.5, 0, 21.0], goldDk);
}
BL = [
  for (x = [-8.5, -5.5, -2.5, 0.5, 3.5, 6.5]) [[x, 33.8, 7.3], [x + 2.0, 26.0 + (x % 2), 7.9], 2.4],
  for (x = [-7, -4, -1, 2, 5]) [[x, 29.5 + (x % 2), 7.0], [x + 1.6, 21.0 + abs(x % 3), 7.6], 2.4],
  for (x = [-6, -3, 0, 3]) [[x, 25.5, 7.3], [x + 1.2, 17.6 + abs(x % 2), 7.8], 2.3],
];
for (i = [0 : len(BL) - 1]) let(l = BL[i])
  lock(P(l[0][0], l[0][1], l[0][2]), P(l[1][0], l[1][1], l[1][2]), l[2] * 0.8, 0.5, V, i % 3 == 1 ? goldDk : i % 3 == 2 ? yellow : goldM, 0.3);

// ---------------------------------------------------------------- tail
TP = [P(-1, 13, 3.5), P(3, 9.8, 4.5), P(7, 9.2, 4.5), P(10.3, 10.2, 4), P(11.3, 13.3, 3.5), P(11.3, 16.4, 3.5), P(11.5, 18.8, 3.5)];
TR = [3.0, 3.2, 3.4, 3.2, 2.7, 2.2, 1.9];
ch(TP, TR, fur);
UNDER = [[1, 7.5], [5, 5.6], [9, 5.4], [11.8, 6.6], [13.6, 9.2], [13.8, 12.5], [12.8, 16.5], [11.4, 16], [11.6, 12.5],
         [10.6, 9.6], [8, 8.2], [5, 8.4], [2, 9.6]];
color(furPale) intersection() { ch(TP, TR + [for (r = TR) 0.15], furPale); prism(UNDER); }
// the gold plume: a thick brush that arcs up off the tail tip, over to the right and hangs down, ragged strands
// drooping off its lower edge (flattened along the view, so it reads as drawn)
module fl(p, q, r1, r2, t, c) {
  color(c) hull() {
    translate(p) rotate(_dir_rot(V)) scale([r1, r1, t]) sphere(1, $fn = 10);
    translate(q) rotate(_dir_rot(V)) scale([r2, r2, t]) sphere(1, $fn = 10);
  }
}
PS = [[11.5, 18.9, 3.5], [10.6, 21.2, 3.4], [12.2, 22.7, 3.5], [14.2, 22.5, 3.6], [15.5, 20.8, 3.7], [15.6, 18.6, 3.8]];
PSR = [1.7, 2.1, 2.0, 1.9, 1.6, 1.1];
for (i = [0 : len(PS) - 2]) fl(P(PS[i][0], PS[i][1], PS[i][2]), P(PS[i + 1][0], PS[i + 1][1], PS[i + 1][2]), PSR[i], PSR[i + 1], 1.25, goldM);
// [root sx, z, tip sx, z, width]: the strands off the brush
PL = [[15.5, 19.0, 14.9, 14.9, 1.3], [14.6, 20.4, 13.3, 16.4, 1.4], [13.1, 21.2, 12.0, 17.8, 1.3], [15.9, 20.2, 16.7, 16.8, 1.2],
      [10.3, 21.6, 7.6, 21.6, 1.4], [10.6, 20.4, 8.4, 18.6, 1.3], [11.8, 23.4, 10.6, 24.4, 1.0], [14.4, 23.2, 16.4, 23.2, 1.0],
      [14.0, 19.6, 14.1, 15.6, 1.2]];
for (i = [0 : len(PL) - 1]) let(t = PL[i])
  flock(P(t[0], t[1], 3.2), P(t[2], t[3], 3.4 - i * 0.05), t[4], 0.7, V, i % 3 == 1 ? goldDk : goldM, i % 2 == 0 ? goldDk : yellow, 0.3);

// ---------------------------------------------------------------- sparks: small cyan zigzags with blue dots
// [sheet x, z, depth, scale, mirrored]
SPARKS = [[-12.6, 26.6, -1, 1, 0], [7.0, 25.6, 1, 0.9, 1], [-13.4, 12.2, -1, 1, 1], [2.8, 12.0, -4.6, 0.9, 0],
          [1.6, 22.2, -5.2, 0.7, 1], [-2.6, 20.0, -5.4, 0.7, 0]];
for (s = SPARKS) let(k = s[3], m = s[4] ? -1 : 1, Q = [for (q = [[0, 0], [0.9, 0.9], [-0.1, 1.5], [0.8, 2.5], [0.2, 3.0]]) P(s[0] + m * q[0] * k, s[1] + q[1] * k, s[2])]) {
  ch(Q, [0.2, 0.2, 0.2, 0.2, 0.12], cyan, 6);
  e([0.35, 0.35, 0.35], Q[0], dot, 8);
  e([0.3, 0.3, 0.3], Q[4], dot, 8);
}
