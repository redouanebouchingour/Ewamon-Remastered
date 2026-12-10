// Kindlegrub: a soot-brown grub with glowing lava seams between its fat segments, big glowing orange eyes, bone
// horns and mandibles, and a cracked magma rock on its back that burns with an S-curved flame.
//
// Checklist (front sheet, 40 units tall):
//   head    round, x -14.4..-0.8, z 11..25 (centre -7.6, 18); turned towards the camera: the near eye (x -7..-2.6,
//           z 14..18.8) is a big tilted oval, the far eye (x -14.4..-12.1) sits on the silhouette edge
//   eyes    no pupils: orange rim, yellow, a cream core; the oval's long axis rises to the outer corner (fierce)
//   horns   two bone horns from the top front, tips at (-9.9, 27.3) and (-4.2, 27.3), leaning back
//   mouth   two stubby bone mandibles under the face (-11.6, 12) and (-7.5, 11.8), a glowing mouth between
//   body    four fat segments drawn side-on: A under the head (x -9..3), then B, C, D to the tail end at x 15;
//           glowing yellow seams at x 3, 7.5 and 11.5; an orange lava spot on A's flank (-1.4, 9.4)
//   legs    stubby bone nubs under every segment (front: (-9, 2.5), (0.3, 6.2), (2.3, 1.5), (8.5, 2.5), (13, 4.4))
//   rock    lumpy dark stones x 0..12, z 15..27.5 with glowing cracks between them, a lit crater on top
//   flame   one thick S-curved tongue from the crater to (5.2, 37.3), red rim, orange, yellow core; three embers
//   back    the rock's cracks, the seams round the body, the head's back with both horns
include <lib.scad>

skin = [0.31, 0.24, 0.20];
rockC = [0.37, 0.31, 0.27];
bone = [0.84, 0.74, 0.60];
crack = [0.97, 0.46, 0.07, NOGLOW];
lava = [0.97, 0.46, 0.07, GLOW];
lavaHot = [0.99, 0.77, 0.05, GLOW];
cream = [1, 0.93, 0.75, GLOW];
spot = [0.97, 0.46, 0.07, NOGLOW];
flameR = [0.93, 0.28, 0.23, NOGLOW];
flameO = [0.97, 0.46, 0.07, NOGLOW];
flameY = [0.99, 0.77, 0.05, GLOW];

// ---- Body: four segments, the torso A facing -Y, the rest swinging out to +X (the art is drawn side-on).
// [centre, radii [across, along, up], yaw (deg the along axis turns from +Y towards +X)]
SEG = [
  [[-0.6, -4.2, 9.0], [7.4, 5.2, 7.4], 35],
  [[4.85, 0.6, 8.8], [6.8, 3.4, 7.0], 46],
  [[7.78, 3.53, 8.6], [6.2, 3.2, 6.4], 45],
  [[10.34, 6.09, 8.4], [5.4, 3.0, 5.6], 45],
];
module inSeg(i) translate(SEG[i][0]) rotate([0, 0, -SEG[i][2]]) children();
module segBody(i, g = 0) inSeg(i) scale(SEG[i][1] + [g, g, g]) sphere(1, $fn = 30);
for (i = [0 : 3]) color(skin) segBody(i);

// cross(ry, rz, t): an ellipsoid's cross-section radius t along its axis; crease(): where two neighbours' match.
function cross(ry, rz, t) = rz * sqrt(max(0.02, 1 - pow(t / ry, 2)));
function crease(ra, rb, za, zb, d, lo = 0, hi = undef, n = 24) = let(h = hi == undef ? d : hi, m = (lo + h) / 2)
  n == 0 ? m : cross(ra, za, m) > cross(rb, zb, d - m) ? crease(ra, rb, za, zb, d, m, h, n - 1) : crease(ra, rb, za, zb, d, lo, m, n - 1);
// Glowing seams: an orange disc in the crease between two segments with a yellow core ridge.
for (i = [0 : 2]) {
  a = SEG[i]; b = SEG[i + 1];
  d = norm(b[0] - a[0]);
  t = crease(a[1][1], b[1][1], a[1][2], b[1][2], d);   // where the two surfaces meet along the chain
  k = cross(a[1][1], a[1][2], t) / a[1][2];
  p = a[0] + (b[0] - a[0]) * t / d;
  yaw = atan2(b[0][0] - a[0][0], b[0][1] - a[0][1]);
  translate(p) rotate([0, 0, -yaw]) rotate([90, 0, 0]) {
    color(crack) scale([a[1][0] * k + 0.35, a[1][2] * k + 0.35, 1]) cylinder(h = 1.9, r = 1, center = true, $fn = 32);
    color(lavaHot) scale([a[1][0] * k + 0.6, a[1][2] * k + 0.6, 1]) cylinder(h = 0.9, r = 1, center = true, $fn = 32);
  }
}

// The lava spot on A's near flank (front half only).
spotPts = [[-2.9, 7.4], [-3.1, 9.2], [-2.2, 11.0], [-0.9, 11.6], [0.1, 10.8], [0.2, 8.6], [-0.8, 7.0], [-2.0, 6.8]];
color(spot) intersection() {
  segBody(0, 0.22);
  prism(spotPts);
  pp(0) translate([-50, -60, -50]) cube([100, 57, 100]);
}

// Stubby bone legs: [segment, along offset, side]
LEGS = [[0, -2.6, 1], [0, -2.6, -1], [1, 0, 1], [1, 0, -1], [2, 0, 1], [2, 0, -1], [3, 0.4, 1], [3, 0.4, -1]];
for (l = LEGS) {
  s = SEG[l[0]];
  inSeg(l[0]) color(bone) hull() {
    translate([l[2] * s[1][0] * 0.5, l[1], -s[1][2] * 0.8]) sphere(1.5, $fn = 14);
    translate([l[2] * (s[1][0] * 0.5 + 0.5), l[1] - 0.3, 1.15 - s[0][2]]) sphere(1.15, $fn = 12);
  }
}

// ---- Head, in its own frame: turned 14 deg towards the camera (+X).
HEAD = [-1.3, -12.3, 18.2];
HEAD_YAW = 17;
module headFrame() translate(HEAD) rotate([0, 0, HEAD_YAW]) children();
EYE = [4.75, -5.4, -0.8];
EYE_YAW = 39;
EYE_TILT = 35;
headFrame() {
  color(skin) hull() {
    scale([7.6, 7.0, 7.6]) sphere(1, $fn = 34);
    translate([0, -3.1, -3.9]) scale([5.5, 4.7, 4.1]) sphere(1, $fn = 24);
  }
  mirror_x() {
    // eye: orange rim, yellow, cream core; the long axis rises to the outer corner
    translate(EYE) rotate([0, 0, EYE_YAW]) rotate([0, EYE_TILT, 0]) {
      color(lava) translate([0, 0.3, 0]) scale([2.05, 0.8, 3.35]) sphere(1, $fn = 20);
      color(lavaHot) translate([0, 0.12, -0.15]) scale([1.6, 0.8, 2.6]) sphere(1, $fn = 18);
      color(cream) translate([-0.1, -0.03, -0.2]) scale([1.1, 0.75, 1.5]) sphere(1, $fn = 14);
    }
    // bone horn from the top front, curving up and back
    chain([[3.0, -4.5, 3.8], [3.4, -2.0, 6.8], [3.7, 1.5, 9.0]], [1.7, 1.1, 0.18], bone);
    // stubby mandible
    color(bone) hull() {
      translate([2.5, -7.0, -5.0]) scale([1.1, 1, 1]) sphere(0.9, $fn = 12);
      translate([2.1, -7.7, -7.4]) scale([1.1, 1, 1]) sphere(0.6, $fn = 10);
    }
  }
  // glowing mouth between the mandibles
  color(lava) translate([0, -5.9, -7.2]) scale([1.3, 0.6, 0.5]) sphere(1, $fn = 12);
}

// ---- The magma rock: overlapping stones over a filler core, glowing cracks painted into the creases (the front
// pattern off the sheet, the same pattern turned 180 deg on the back), a lit crater under the flame.
ROCK = [6.2, 2.4, 20.8];
module lumps(g = 0) {
  translate(ROCK) scale([5.3, 5.6, 5.3] + [g, g, g]) sphere(1, $fn = 26);
  translate(ROCK + [0, 0, 2.6]) scale([3.9, 4.0, 3.0] + [g, g, g]) sphere(1, $fn = 20);
  for (a = [90, 210, 330]) translate(ROCK + [2.3 * cos(a), 2.5 * sin(a), 1.1]) scale([3.8, 4.0, 3.4] + [g, g, g]) sphere(1, $fn = 20);
  for (a = [30, 120, 210, 300]) translate(ROCK + [2.6 * cos(a), 2.8 * sin(a), -2.1]) scale([3.9, 4.1, 3.6] + [g, g, g]) sphere(1, $fn = 20);
}
color(rockC) lumps();
crackLines = [
  [[4.6, 26.6], [4.0, 24.5], [3.9, 22.6], [2.4, 21.0], [1.3, 20.2]],
  [[3.9, 22.6], [5.3, 21.8], [7.0, 20.5], [8.7, 19.3], [8.0, 17.6], [7.3, 15.8]],
  [[8.7, 19.3], [10.5, 20.6], [10.8, 22.5], [9.7, 23.8]],
  [[2.4, 21.0], [2.0, 18.5], [2.3, 16.8]],
  [[6.4, 26.4], [7.4, 25.0], [9.0, 24.6]],
];
module cracks2d() for (l = crackLines) for (i = [0 : len(l) - 2]) hull() { translate(l[i]) circle(0.3, $fn = 8); translate(l[i + 1]) circle(0.3, $fn = 8); }
ROCK_D = -0.5 * ROCK[0] + 0.866 * ROCK[1];   // the rock centre's depth along the view
color(crack) intersection() {
  lumps(0.12);
  pp(0) rotate([90, 0, 0]) linear_extrude(height = 120, center = true) cracks2d();
  pp(0) translate([-50, -60, -50]) cube([100, 60 + ROCK_D, 100]);
}
color(crack) translate(ROCK) rotate([0, 0, 180]) translate(-ROCK) intersection() {
  lumps(0.12);
  pp(0) rotate([90, 0, 0]) linear_extrude(height = 120, center = true) cracks2d();
  pp(0) translate([-50, -60, -50]) cube([100, 60 + ROCK_D, 100]);
}
color(lava) translate(ROCK + [-1.3, -0.75, 5.0]) scale([1.9, 1.9, 0.8]) sphere(1, $fn = 14);   // lit crater

// ---- The flame: one round S-curved tongue over the crater, built as nested hulls of ellipsoid sections along the
// art's centre line (no flat layers, so it reads as a flame from the side too). The red skin is the widest across;
// the orange body is narrower across but deeper, so it shows as the middle from the front and as the body from the
// side with the red tips above it; the yellow core in the lower half is narrower still and deeper again.
FLAME_D = -1.02;   // the rock's centre depth along the view
// [sheet x, z, half width] off the sheet's outline, crater to tip
FLAME = [[4.95, 25.6, 1.65], [4.75, 28.0, 2.05], [5.4, 29.6, 1.5], [6.0, 30.6, 1.4], [6.1, 31.6, 1.5], [5.7, 32.5, 1.3],
         [5.05, 33.3, 1.45], [4.4, 34.2, 1.4], [4.1, 35.4, 1.1], [4.6, 36.2, 1.0], [4.9, 36.9, 0.7], [5.3, 37.4, 0.15]];
CORE = [[4.95, 25.8, 1.1], [4.9, 27.6, 1.25], [5.3, 29.4, 0.95], [5.6, 30.6, 0.6], [5.6, 31.4, 0.15]];
// a smooth tongue: hulls of neighbouring sections, each [kx * w across, ky * w deep, a capped height]
module ftongue(P, kx, ky, add = 0) for (i = [0 : len(P) - 2]) hull() for (q = [P[i], P[i + 1]])
  translate([q[0], 0, q[1]]) scale([max(0.12, q[2] * kx + add), max(0.12, q[2] * ky + add), max(0.15, min(1.2, q[2] + add))]) sphere(1, $fn = 16);
pp(FLAME_D) {
  color(flameR) ftongue(FLAME, 1, 0.7, 0.45);
  color(flameO) ftongue([for (i = [0 : 10]) FLAME[i]], 0.88, 1.25, 0.12);
  color(flameY) ftongue(CORE, 0.95, 2.3, 0.3);
}
// embers: little diamond flames floating beside it
module ember(sx, z, w, h) {
  p = fromSheet(sx, z, 2);
  color(flameO) scale([1, 0.8, 1]) hull() {
    translate(p + [0, 0, h * 0.55]) sphere(0.18, $fn = 6);
    translate(p) sphere(w, $fn = 12);
    translate(p - [0, 0, h * 0.42]) sphere(0.25, $fn = 6);
  }
  color(flameY) translate(p - [0, 0, 0.2 * w]) scale([w * 0.62, w * 0.95, w * 0.85]) sphere(1, $fn = 10);
}
ember(0.8, 31, 0.95, 3.4);
ember(10.1, 29.7, 1.1, 3.8);
ember(8.1, 38.6, 0.7, 2.9);
