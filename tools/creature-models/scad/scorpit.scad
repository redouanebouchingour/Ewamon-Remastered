// Scorpit: a small tan scorpion drawn side-on facing the viewer's left. Sprite-match model (2026-12).
// Checklist (front sheet, 40 units tall):
//   head    a round light-tan shell, sheet x -11..3, z 5.5..18.5, one crystal horn on top (x -4, z 17..21) leaning
//           forward, a purple crystal gem on the forehead (x -7, z 12..15)
//   eyes    two big glossy white ovals with a thick dark-purple socket and purple flecks, slanted with the tops leaning
//           out: the near one x -5..0, z 8..13.5, the far one a sliver at x -10..-8
//   body    thorax and a smooth tapering abdomen behind the head (x 0..15, z 6..18) with shingled plate rims, swinging
//           out towards the viewer so the tail root lands at x 14; four white-and-purple crystals along the back
//   claws   asymmetric: the far (right) pincer reaches forward-left (x -20..-10, z 7..20), a thick tan crescent lined
//           purple over a short purple-and-white lower finger; the near (left) pincer is held low by the cheek
//           (x 2..10, z 4..13), a C opening backwards with purple inside
//   legs    four pairs of tan stumps ending in chunky crystal feet, white on the front facet, purple behind
//   tail    darker tan, eight barrel segments arching up the right (x 13..21) and over to the venom bulb
//   bulb    white, x 0..11, z 23..37, lime venom (it glows) over the tail side and the bottom, flame licks curling from
//           it into the white, and three drips below
//   back    the tail curls up the left, the head shell and the claw on the right, crystals along the spine
include <lib.scad>

skull = [0.85, 0.68, 0.35];
tan = [0.77, 0.59, 0.31];
clawTan = [0.80, 0.64, 0.34];
tailTan = [0.65, 0.48, 0.27];
plateRim = [0.67, 0.50, 0.26];       // the abdomen's plate edges
purple = [0.54, 0.24, 0.61, NOGLOW];
purpleDark = [0.42, 0.17, 0.48];
socket = [0.23, 0.11, 0.29];
white = [0.96, 0.94, 0.95];
venom = [0.75, 0.95, 0.28, GLOW];

// The depth the camera reads as "higher on the sheet" (lib.scad VIEW note): z for a sheet height at (x, y).
function zAt(sz, x, y) = sz - 0.17 * (-0.5 * x + 0.866 * y);

// A crystal: a five-sided bipyramid from p along d (base at p, tip at p + d), white on the half towards the sheet's
// left and purple elsewhere.
module crystalShape(h, r) {
  cylinder(h = h * 0.3, r1 = r * 0.45, r2 = r, $fn = 5);
  translate([0, 0, h * 0.3]) cylinder(h = h * 0.7, r1 = r, r2 = 0.08, $fn = 5);
}
module crystal(p, d, r, spin = 0) {
  h = norm(d);
  translate(p) {
    color(purple) rotate(_dir_rot(d)) rotate([0, 0, spin]) crystalShape(h, r);
    // the white facet: the half towards the sheet's left (the front)
    color(white) intersection() {
      rotate(_dir_rot(d)) rotate([0, 0, spin]) scale([1.05, 1.05, 1.01]) crystalShape(h, r);
      rotate([0, 0, VIEW]) translate([-20, -20, -20]) cube([20.15, 40, 40]);
    }
  }
}

// ---------------- head (light tan shell, the face on its front) ----------------
H = [0, -8, 13.4];
color(skull) hull() {
  translate(H) scale([7.4, 6.8, 6.4]) sphere(1, $fn = 32);
  translate(H + [0, -0.5, 3]) scale([4.2, 4.4, 3.8]) sphere(1, $fn = 20);
}
// Eyes: tall slanted glossy ovals in a dark socket, the tops leaning outwards.
EYE = [4.6, -12.7, 12.2];
EYE_ROT = [0, 22, 42];
EYE_S = 1.35;
mirror_x() translate(EYE) rotate(EYE_ROT) scale([1, 1, EYE_S]) {
  color(socket) translate([0, 0.35, 0]) scale([1.32, 0.6, 1.24]) sphere(2.15, $fn = 22);
  eye([0, 0, 0], 2.15, iris = white, sclera = white, pupil = purple, shine = true, flat = 0.5);
  // the purple flecks low on the inner side
  color(purpleDark) translate([-0.7, -0.78, -0.95]) scale([0.5, 0.2, 0.55]) sphere(1, $fn = 10);
}
// Forehead gem: a purple crystal facing forward with a white facet.
crystal([0, -13.6, 15.6], [0, -2.0, 0.5], 1.75, spin = 36);
// The horn on the crown, leaning forward.
crystal([0, -8.4, 18.6], [0, -1.6, 3.4], 1.35);

// ---------------- thorax, abdomen ----------------
ell([6.4, 6.4, 5.6], [0, -1.2, 11.2], tan);
SPINE = [[0.5, 3.4, 11], [2, 7.5, 10.7], [4.2, 11.3, 10.3], [6.4, 14.2, 9.9]];
SEG_R = [[6.0, 4.4, 5.5], [5.5, 4.0, 5.2], [4.9, 3.7, 4.8], [4.3, 3.4, 4.4]];
// One smooth tapering abdomen (a hull, not a row of beads), its segments read as shingled armour plates: a raised
// darker rim across the back at each segment's front edge.
function segA(i) = i == 0 ? 8 : atan2(SPINE[i][0] - SPINE[i - 1][0], SPINE[i][1] - SPINE[i - 1][1]);
module abdomen(g = 0) hull() for (i = [0 : 3]) translate(SPINE[i]) rotate([0, 0, -segA(i)]) scale(SEG_R[i] + [g, g, g]) sphere(1, $fn = 24);
color(tan) abdomen();
for (i = [1 : 3]) let(m = (SPINE[i - 1] + SPINE[i]) / 2 + [0, 0.6, 0])
  color(plateRim) intersection() {
    abdomen(0.32);
    translate(m) rotate([0, 0, -segA(i)]) translate([-10, -0.5, 2.0 - SEG_R[i][2]]) cube([20, 1.0, 12]);
  }
// Back crystals along the spine, leaning forward.
BACKC = [[0, -1.5, 15.6], [1.0, 3.6, 14.9], [2.4, 7.6, 14.4], [4.4, 11.4, 13.6]];
for (b = BACKC) crystal(b, [0, -1.2, 3.4], 1.55);

// ---------------- legs: tan stumps, crystal feet ----------------
// [hip, foot] per leg, the left (+X) side then the right; the rear ones follow the abdomen's swing.
LEGS = [
  [[4.2, -9.5, 8], [8.6, -11, 0]], [[4.6, -3, 7.5], [9.2, -3.5, 0]], [[5.5, 4.5, 7.5], [10, 4.5, 0]], [[8, 10.5, 7.2], [11.6, 11.5, 0]],
  [[-4.2, -9.5, 8], [-8.6, -11, 0]], [[-4.6, -3, 7.5], [-9.2, -3.5, 0]], [[-3.5, 4.5, 7.5], [-7.6, 4, 0]], [[0, 10.5, 7.2], [-4.6, 11, 0]],
];
for (l = LEGS) {
  knee = [l[1][0] * 0.84 + l[0][0] * 0.16, l[1][1], 3.9];
  limb(l[0], knee, 1.8, 1.5, tan);
  crystal(knee + [0, 0, 0.4], [l[1][0] - knee[0], 0, -knee[2] - 0.4], 1.75);
}

// ---------------- claws ----------------
// A finger: a flattened chain in the claw's own plane (local x = along the sheet, z = up, y = depth).
module finger(pts, rs, c) { scale([1, 0.72, 1]) chain([for (p = pts) [p[0], 0, p[1]]], rs, c); }

// Far (right) pincer, reaching forward-left in front of the head.
chain([[-4.8, -3, 9.5], [-7.2, -7.5, 8.2], [-7.4, -10.6, 9.4]], [1.9, 1.7, 2.0], clawTan);
FARP = [-8, -14.6, 10.2];
translate(FARP) rotate([0, 0, 30]) scale(1.12) {
  // fixed finger: a thick tan crescent bowing towards the back, lined purple on its inside
  finger([[0.2, 0], [0.5, 2.5], [0.1, 5], [-1.2, 7.5], [-2.8, 9.2], [-4.5, 10.0]], [2.3, 2.2, 2.0, 1.6, 1.0, 0.35], clawTan);
  translate([-0.7, -0.2, 0]) finger([[-0.4, 2.2], [-0.8, 5], [-2, 7.4]], [1.2, 1.15, 0.8], purple);
  // lower finger: short, purple with a white tip, curving up at the front
  finger([[-0.8, -0.2], [-3.4, 0.5]], [1.7, 1.3], clawTan);
  finger([[-3.4, 0.5], [-5.3, 2.3]], [1.3, 0.95], purple);
  finger([[-5.3, 2.3], [-6.5, 4.4]], [0.95, 0.3], white);
}

// Near (left) pincer, held low by the cheek, a C opening backwards.
chain([[4.8, -3, 9], [7.6, -4.6, 7.2], [8.5, -6.4, 7.2]], [1.8, 1.6, 1.8], clawTan);
NEARP = [8.8, -7.4, 7.6];
translate(NEARP) rotate([0, 0, 30]) scale(1.25) {
  finger([[0, 0], [0, 1.4], [0.8, 3.1], [2.6, 3.9], [4.6, 4], [6.3, 3.6]], [2.0, 1.8, 1.6, 1.3, 1.0, 0.4], clawTan);
  finger([[0, 0], [0, -1.2], [1.4, -2.6], [3.6, -3], [5.6, -2.6]], [2.0, 1.8, 1.5, 1.1, 0.4], clawTan);
  // the purple palm inside the C and the white finger tips
  color(purple) translate([2.6, 0.5, 0.3]) scale([2.7, 0.7, 2.3]) sphere(1, $fn = 18);
  finger([[4.6, -2.8], [5.8, -2.4]], [0.75, 0.3], white);
  finger([[4.8, 3.9], [6.4, 3.6]], [0.7, 0.3], white);
}

// ---------------- tail ----------------
// The tail arches in a vertical plane from its root (sheet x 13.3) back towards the head: tp(sx, sz) is the scad point
// of a sheet reading on that plane.
function tp(sx, sz) = let(a = (13.3 - sx) / 0.735) [7 - 0.297 * a, 14.5 - 0.955 * a, sz - 1.54 + 0.115 * a];
TS = [[12.8, 10.6], [14.9, 15.2], [16.5, 20.2], [17.1, 25.2], [16.7, 29.8], [15.0, 33.6], [12.4, 36.0], [9.4, 36.4]];
TR = [3.0, 3.1, 3.3, 3.5, 3.7, 3.8, 3.6, 3.3];
TAIL = [for (s = TS) tp(s[0], s[1])];
// Barrel segments: thin at each joint, full in the middle, so the creases read as the segment lines.
for (i = [0 : len(TAIL) - 2]) color(tailTan) hull() {
  translate(TAIL[i]) sphere(TR[i] * 0.84, $fn = 18);
  translate((TAIL[i] + TAIL[i + 1]) / 2) sphere((TR[i] + TR[i + 1]) / 2, $fn = 20);
  translate(TAIL[i + 1]) sphere(TR[i + 1] * 0.84, $fn = 18);
}

// ---------------- venom bulb ----------------
BULB = tp(6.2, 30.6);
BR = 6.0;
LIME_N = [0.62, 0.36, -0.5];
ell([BR, BR, BR], BULB, white);
// The venom: a lime cap over the tail side with flame licks running from it round the bulb into the white, each a
// tapering tongue on the surface that curls as it goes (polar angle from the lime's centre, azimuth round it).
function onBulb(th, ph) = (BR + 0.1) * [sin(th) * cos(ph), sin(th) * sin(ph), cos(th)];
LICKS = [[-20, 62, 1.9, 22], [40, 46, 1.5, -18], [95, 70, 2.0, 26], [150, 40, 1.4, -14], [205, 58, 1.8, 20], [265, 48, 1.6, -22], [320, 36, 1.3, 16]];
color(venom) intersection() {
  translate(BULB) sphere(BR + 0.15, $fn = 32);
  translate(BULB) rotate(_dir_rot(LIME_N)) union() {
    translate([-20, -20, 0.05 * BR]) cube(40);
    for (k = LICKS) for (t = [0 : 3]) hull() for (q = [t, t + 1]) let(f = q / 4)
      translate(onBulb(84 + k[1] * f, k[0] + k[3] * f * f)) sphere(0.15 + k[2] * pow(1 - f, 1.1), $fn = 8);
  }
}
// Drips under the bulb and one falling drop.
for (d = [[-3.0, 0.6, 1.6], [2.0, 0.2, 1.4], [-0.6, -0.4, 1.0]]) {
  limb(BULB + [d[0], d[1] - 1, -BR + 0.9], BULB + [d[0], d[1] - 1, -BR - d[2] + 0.6], 0.8, 0.55, venom);
}
ell([0.55, 0.55, 0.75], BULB + [-2.3, -1.4, -BR - 3.2], venom);
