// Darkone: a floating shadow wraith. Sprite-match model (2026-12, second pass).
// Checklist (front sheet, 40 units tall):
//   hood     a dark hood round a white oval ruff (ruff x -7..3, z 14..27), the hood's rim showing as a dark band round
//            the ruff on the right (x 2..5) and over its top (z 26..28.5); the back top of the hood a red band
//   face     a small dark pointed face (x -4.7..0.6, z 18.2..22.5) in the ruff's upper part, chin pointing down; one
//            small red eye at x -1.5, z 22.8 (the creature's left), in the notch under the plume's lower right edge
//   stitches red radial dashes round the ruff
//   plume    a broad soft blue flame off the head, wide at the base over the face's upper left (x -6.2..1.4,
//            z 20..30), then a wavy tongue (in at z 31 and 33.5, out at 32.5 and 35) leaning back to the tip at x 4,
//            z 40; a dark blue rim, a cyan body and a pale cyan streak (no glow: only the eye and the orbs glow)
//   pads     rounded grey shoulder pads (near x 4.6..10.3, far x -11.8..-7, z 19..25)
//   wisps    soft blue flame wisps off the pads: the near one licking out and curling up (x 7..13.8, z 23.5..27),
//            the far one rising and curling (x -12.3..-9, z 23..29.4)
//   arms     grey arms of modest thickness out and down from under the pads, bent at the elbow, to big clawed hands
//            (near x 15.4..19.5, far x -19.4..-15.4, z 10..15.5) whose claws cup small glowing blue flame orbs
//            (x 16.6 and -16.9, z 9.5)
//   skirt    a ragged grey cloth bell under the ruff (x -9.2..8.3, z 4.6..15), short torn points round the hem and a
//            few flaring out sideways at its top
//   mist     a soft lumpy cloud of pale blue fire under the skirt to the ground (x -9..6, z 0..9.3), mid blue on the
//            left, pale on the right; deeper blue at the back
include <lib.scad>

dark = [0.16, 0.17, 0.22];
grey = [0.28, 0.27, 0.29];
ruffW = [0.93, 0.96, 0.99];
red = [0.53, 0.10, 0.11];
blueDk = [0.02, 0.44, 0.83, NOGLOW];
cyan = [0.12, 0.78, 0.91, NOGLOW];
pale = [0.48, 0.94, 0.98, NOGLOW];
wispC = [0.30, 0.56, 0.85, NOGLOW];
wispHi = [0.49, 0.71, 0.93, NOGLOW];
aura = [0.33, 0.53, 0.78, NOGLOW];
auraPale = [0.71, 0.82, 0.97, NOGLOW];
auraMid = [0.49, 0.71, 0.93, NOGLOW];
auraDeep = [0.07, 0.53, 0.78, NOGLOW];
orbC = [0.07, 0.65, 0.86, GLOW];
orbHi = [0.48, 0.94, 0.98, GLOW];
eyeRed = [0.95, 0.16, 0.1, GLOW];

// A sheet reading at depth y, as a scad point.
function S(sx, z, y) = fromSheet(sx, z, y);
// Towards the preview camera (the picture plane's normal, pointing at the viewer).
TOW = [0.5, -0.866, 0];

// Catmull-Rom through the sections (clamped ends), `n` steps per span: smooth waves, no kinks.
function _cr(P, i, t) = let(n = len(P), a = P[max(0, i - 1)], b = P[i], c = P[min(n - 1, i + 1)], d = P[min(n - 1, i + 2)])
  0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
function smooth(P, n = 3) = concat([for (i = [0 : len(P) - 2]) for (k = [0 : n - 1]) _cr(P, i, k / n)], [P[len(P) - 1]]);
// A soft flame tongue: hulls of picture-plane ellipsoids, one per section [sheet x, z, depth y, half width], each
// section `dk` as deep as it is wide, `hz` tall; shifted `sh` towards the viewer and scaled `k` (the inner layers).
module tongue(P0, dk = 0.62, hz = 1.3, k = 1, sh = 0, dx = 0) {
  P = smooth(P0);
  for (i = [0 : len(P) - 2]) hull() for (j = [i, i + 1]) {
    p = P[j];
    translate(S(p[0] + dx, p[1], p[2]) + TOW * sh * p[3]) rotate([0, 0, VIEW])
      scale([max(0.12, p[3] * k), max(0.1, p[3] * k * dk), max(0.12, min(hz, p[3] * 1.1) * k)]) sphere(1, $fn = 20);
  }
}

// ---------------- mist: soft pale fire under the skirt ----------------
// one big soft cloud under the hem, out in front of the skirt so it shows below the torn points (the art's mist fills
// the whole width under the skirt and hangs to the ground in a rounded point), soft lumps all round its edge, the
// left side mid blue and the right side pale, small flame licks rising beside the skirt
module puff(B) hull() for (b = B) translate(S(b[0], b[1], b[2])) scale(b[3]) sphere(1, $fn = 26);
MIST = [[-6.4, 7.2, -0.6, [3.0, 2.6, 2.4]], [4.4, 6.8, -0.6, [2.8, 2.4, 2.4]], [-0.8, 6.0, -1.2, [5.2, 3.8, 3.4]],
  [-1.4, 2.6, -1.4, [3.4, 2.6, 2.6]], [-1.2, 0.9, -1.2, [1.4, 1.0, 0.9]], [3.0, 2.8, -1.0, [2.4, 1.8, 2.2]]];
color(auraMid) puff(MIST);
// lumps round its edge: [sheet x, z, y, r]
for (l = [[-8.2, 7.4, -0.2, 1.7], [-7.4, 5.3, -0.8, 1.6], [-5.2, 3.6, -1.2, 1.7], [-3.4, 1.7, -1.4, 1.4],
          [-6.2, 4.4, -2.2, 1.2]])
  color(aura) translate(S(l[0], l[1], l[2])) scale([1, 0.85, 0.9]) sphere(l[3], $fn = 14);
for (l = [[5.8, 5.6, -0.6, 1.6], [4.8, 3.4, -1.0, 1.6], [2.6, 1.8, -1.2, 1.5], [0.6, 1.0, -1.4, 1.2], [6.2, 7.8, -0.2, 1.3]])
  color(auraPale) translate(S(l[0], l[1], l[2])) scale([1, 0.85, 0.9]) sphere(l[3], $fn = 14);
// the pale right side of the main cloud, its edge a soft curve
color(auraPale) intersection() {
  puff([for (b = MIST) [b[0], b[1], b[2], b[3] + [0.12, 0.12, 0.12]]]);
  translate(S(7.5, 4, -2)) sphere(6.8, $fn = 32);
}
// the back of the fire, deeper blue
color(auraDeep) puff([[-1, 6.4, 3.4, [4.4, 2.6, 2.4]], [-2.0, 3.0, 2.4, [2.2, 2.0, 2.2]]]);
// flame licks rising beside the skirt
color(aura) tongue([[-8.6, 6.4, 0.2, 1.5], [-9.4, 8.2, 0.4, 1.1], [-9.6, 9.6, 0.6, 0.6], [-9.2, 10.3, 0.6, 0.1]], dk = 0.8);
color(auraPale) tongue([[6.2, 6.6, 0.2, 1.3], [6.8, 8.2, 0.4, 0.9], [6.6, 9.6, 0.6, 0.1]], dk = 0.8);

// ---------------- skirt, torso ----------------
SK = [0, -0.4, 0];
color(grey) hull() {
  translate(SK + [0, 0, 13.4]) scale([6.6, 5.2, 1.3]) sphere(1, $fn = 28);
  translate(SK + [0, 0, 9.2]) scale([8.6, 6.8, 0.9]) sphere(1, $fn = 32);
}
// torn points round the hem, irregular lengths, broad at the root: [angle, tip radius scale, tip z]
for (h = [[0, 1.12, 5.0], [28, 1.06, 7.2], [55, 1.1, 5.6], [85, 1.08, 6.6], [115, 1.12, 5.2], [150, 1.05, 7.4],
  [180, 1.1, 5.8], [210, 1.06, 7.0], [240, 1.12, 5.4], [270, 1.06, 6.8], [300, 1.1, 5.0], [332, 1.04, 7.6]])
  let(a = h[0]) color(grey) hull() {
    translate(SK + [8.0 * sin(a), -6.3 * cos(a), 9.1]) rotate([0, 0, -a]) scale([2.5, 0.4, 0.9]) sphere(1, $fn = 8);
    translate(SK + [8.4 * h[1] * sin(a + 5), -6.6 * h[1] * cos(a + 5), h[2]]) sphere(0.3, $fn = 6);
  }
// cloth points flaring out at the sides near the top
for (a = [70, 112, 248, 292]) color(grey) hull() {
  translate(SK + [6.8 * sin(a), -5.4 * cos(a), 12.4]) rotate([0, 0, -a]) scale([2.2, 0.4, 1.0]) sphere(1, $fn = 8);
  translate(SK + [9.8 * sin(a + 6), -7.6 * cos(a + 6), 11.0]) sphere(0.3, $fn = 6);
}
ell([4.8, 4.0, 4.6], [0, 0.6, 15.4], dark);

// ---------------- hood: a dark shell round the ruff, the ruff set into its front ----------------
RC = [0, -3.2, 21.4];
HOOD = [7.0, 6.4, 7.9];
HC = [-0.4, -1.0, 20.6];
module hoodShape() difference() {
  translate(HC) scale(HOOD) sphere(1, $fn = 36);
  // the front opening the ruff sits in
  translate(RC) rotate([-8, 0, 0]) scale([5.3, 1, 6.5]) rotate([90, 0, 0]) cylinder(r = 1, h = 12, $fn = 36);
}
color(dark) difference() { hoodShape(); translate([-20, 1.5, 26.6]) cube([40, 30, 1.5]); }
color(red) intersection() { hoodShape(); translate([-20, 1.5, 26.6]) cube([40, 30, 1.5]); }

// ---------------- face and ruff ----------------
// the ruff: a thick white oval set into the hood, the dark face over its upper part
color(ruffW) translate(RC) rotate([-8, 0, 0]) scale([5.9, 2.4, 7.1]) sphere(1, $fn = 32);
// the dark face: a small head with a pointed chin, pushed through the ruff
color(dark) hull() {
  translate([0, -4.2, 23.0]) scale([2.7, 2.0, 2.4]) sphere(1, $fn = 22);
  translate([0, -5.4, 19.2]) sphere(0.45, $fn = 10);
}
ell([3.4, 3.2, 3.0], [0, -0.6, 25.4], dark);
// red stitches radiating across the ruff round the face
for (k = [[-150, 4.9], [-125, 5.4], [-100, 5.8], [-78, 5.8], [-55, 5.2], [-30, 4.6], [-8, 4.4], [15, 4.4], [165, 4.6], [190, 4.6]]) {
  a = k[0];
  d = [cos(a), 1.2 * sin(a)];
  q = [0, -1.2, 22.4] + [d[0] * k[1], 0, d[1] * k[1]];
  y = RC[1] - 2.4 * sqrt(max(0.04, 1 - pow(q[0] / 5.9, 2) - pow((q[2] - RC[2]) / 7.1, 2))) - 0.1;
  color(red) translate([q[0], y, q[2]]) rotate([0, -atan2(d[1], d[0]), 0]) cube([1.9, 0.5, 0.42], center = true);
}
// the one eye drawn: small, glowing red, under a hard brow
EYE = [1.5, -5.5, 22.9];
eye(EYE, 0.78, iris = eyeRed, sclera = eyeRed, pupil = [0.12, 0.02, 0.03], yaw = 14, lid = 0.32, lid_tilt = 28,
    lid_c = dark, shine = true);

// ---------------- plume: a broad soft flame off the head, leaning back ----------------
// [sheet x, z, depth y, half width]
PLUME = [[-4.9, 20.0, -3.4, 1.4], [-4.3, 22.0, -3.6, 2.5], [-3.0, 24.6, -3.6, 3.8], [-2.2, 27.4, -3.0, 4.0],
  [-1.0, 30.2, -2.0, 3.1], [0.6, 32.4, -1.0, 2.8], [0.2, 34.6, 0.0, 2.8], [1.2, 36.6, 1.0, 2.3], [2.5, 38.4, 2.0, 1.4],
  [3.9, 39.6, 2.6, 0.3]];
// the eye sits in a notch of the plume's lower edge
module socket() translate(EYE + [0, -1.2, 0.1]) scale([1.4, 2.6, 1.25]) sphere(1, $fn = 16);
color(blueDk) difference() { tongue(PLUME, hz = 1.8); socket(); }
// the cyan body, a little nearer the viewer
color(cyan) difference() { tongue([for (i = [0 : 7]) PLUME[i]], hz = 1.8, k = 0.8, sh = 0.3, dx = -0.3); socket(); }
// the pale streak up its middle
color(pale) difference() { tongue([for (i = [1 : 5]) PLUME[i]], hz = 1.8, k = 0.42, sh = 0.5, dx = -1.0); socket(); }

// ---------------- shoulders: pads and their wisps ----------------
module pad() color(grey) hull() {
  translate([9.4, -0.4, 21.8]) scale([3.7, 3.3, 3.3]) sphere(1, $fn = 26);
  translate([6.4, 0.4, 21.0]) scale([2.2, 2.6, 2.6]) sphere(1, $fn = 16);
}
mirror_x() pad();
// Shoulder wisps: ragged blue flames, a mirrored pair. Each is a cluster of tongues off the pad's top that taper to
// sharp tips: a broad main one curling out and up, a rising one and a low lick outwards; a lighter
// core in the two big ones. Sections [x, y, z, half width] in the scad frame (the +X one, mirrored).
module ftongue(P0, k = 1, sh = 0, hz = 1.6) {
  P = smooth(P0);
  for (i = [0 : len(P) - 2]) hull() for (j = [i, i + 1]) let(p = P[j])
    translate([p[0], p[1], p[2]] + [0, -sh * p[3], 0]) scale([max(0.08, p[3] * k), max(0.08, p[3] * k * 0.72), max(0.1, min(hz, p[3] * 1.1) * k)]) sphere(1, $fn = 12);
}
WISP_MAIN = [[9.4, 0.0, 23.8, 2.3], [10.6, 0.2, 25.4, 2.0], [12.0, 0.4, 26.6, 1.45], [13.4, 0.6, 27.4, 0.85],
             [14.2, 0.8, 28.6, 0.4], [13.7, 0.8, 29.8, 0.05]];
WISP_RISE = [[8.4, 0.2, 24.6, 1.7], [8.3, 0.4, 26.5, 1.2], [8.9, 0.6, 28.0, 0.6], [8.6, 0.6, 29.2, 0.05]];
WISP_LOW = [[11.0, 0.0, 23.6, 1.3], [12.6, 0.1, 24.1, 0.85], [14.0, 0.2, 24.8, 0.4], [14.9, 0.2, 25.0, 0.05]];
mirror_x() {
  color(wispC) { ftongue(WISP_MAIN); ftongue(WISP_RISE); ftongue(WISP_LOW); }
  color(wispHi) { ftongue([for (i = [0 : 3]) WISP_MAIN[i]], k = 0.55, sh = 0.45); ftongue([for (i = [0 : 2]) WISP_RISE[i]], k = 0.5, sh = 0.45); }
}

// ---------------- arms, hands, orbs ----------------
SH = [6.0, 0.4, 17.6];
EL = [12.4, -0.2, 16.6];
WR = [17.0, -0.6, 14.0];
PALM = [18.8, -0.6, 12.8];
ORB = [19.2, -0.9, 9.7];
module side() {
  // the arm: out from under the pad, bent down at the elbow
  chain([SH, EL, WR], [2.3, 1.85, 1.65], grey);
  ell([2.0, 1.85, 1.95], EL, grey);
  // the big hand, its palm tipped down over the orb
  color(grey) translate(PALM) rotate([0, 30, 0]) scale([2.6, 2.2, 2.0]) sphere(1, $fn = 20);
  // four fat hooked claws cupping the orb, and a thumb behind
  for (f = [[15, 1], [-55, 1], [-120, 1], [170, 0.9], [95, 0.7]]) let(a = f[0], s = f[1])
    chain([ORB + [1.4 * cos(a), 1.4 * sin(a), 2.9], ORB + [2.4 * cos(a), 2.4 * sin(a), 1.5],
      ORB + [2.0 * cos(a), 2.0 * sin(a), 0.1 + 0.6 * (1 - s)], ORB + [1.3 * cos(a), 1.3 * sin(a), -0.5 + 0.8 * (1 - s)]],
      [0.85 * s, 0.7 * s, 0.45 * s, 0.12], grey);
  // the flame orb: a small teardrop, its pale core towards the viewer
  color(orbC) hull() {
    translate(ORB) scale([1.25, 1.2, 1.3]) sphere(1, $fn = 16);
    translate(ORB + [0, 0, 1.9]) sphere(0.3, $fn = 8);
  }
  ell([0.7, 0.7, 0.85], ORB + [0.3, -0.75, 0], orbHi);
}
mirror_x() side();
