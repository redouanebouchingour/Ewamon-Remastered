// Veilpup: a chubby navy wolf pup standing on two short legs, Hollowolf's pre-evolution (same colours, same swept-lock
// mane). Sprite-match remodel (2026-11-06).
// Checklist (front sheet, x = sheet x, z up; 40 tall):
//   head    big pup head x -12.5..3, z 17.5..30, nearly frontal (scad yaw -10); grey-lavender, short muzzle, black nose
//           at (-9, 20.2); jagged cheek fur on both sides
//   band    a black blindfold band across the face, z 21.5..25.5 at the snout end rising to z 24..28 at the back
//   eyes    a glowing cyan almond in the band at (-4, 23), outer corner up, a dark slit, a sly look; the far eye under
//           the band at (-10, 23) (only its socket arc drawn)
//   mouth   a sly grin: a dark line from (-8.2, 18.4) rising to (-4.5, 20), one white fang at (-5.5, 19)
//   ears    near ear dark, tall and pointed out of the mane, base (-2.5..2.8, 25), tip (2, 33.5); the far one splayed
//           into the mane on the left
//   mane    huge white mane with lilac streaks: locks swept up and back from the band, fanning up (z 40), left
//           (x -15, z 26..37), right (x 10, z 24..36) and down the back to z 15 (the back art is all mane, lilac below)
//   ruff    a purple fur collar z 13..19.5, ragged hem, a red gem at (-5.2, 15.7)
//   body    navy pot belly x -7..6, z 6..17; near-black thighs and short legs, wide stance; near foot x 2.6..7,
//           far foot x -11..-7 toes out, pale claws
//   arms    far (-X) reaching out left, paw at (-14, 13), claws curled; red and blue flame wisps over it
//           (-16..-12, 15.5..19); near (+X) bent, paw in front of the chest at (1, 14), claws down, a cyan spark by it
//   tail    a big dark brush from the rump along the ground to x 17 (z 4.5..14), curling up into a white flame tip
//           (x 9.5..16.5, z 10..18.5) whose points lean back towards the body
// Game stance (2026-12-09): the drawing's three-quarter turn is gone. Head centred and looking straight ahead (no
// yaw), both ears tall and mirrored, the mane swept up and back in mirrored locks, both arms held a little out with
// the paws forward and claws curled up (the wisps over the -X paw, the spark by the +X one), legs mirrored under the
// body and the brush tail trailing behind along +Y.
include <lib.scad>

fur = [0.2, 0.21, 0.37];          // belly, chest, arms
legC = [0.09, 0.09, 0.19];        // thighs, legs, tail (the black navy)
headC = [0.33, 0.33, 0.48];
muzzleC = [0.43, 0.42, 0.56];
mask = [0.06, 0.06, 0.13];
nose = [0.05, 0.05, 0.1];
teeth = [0.93, 0.94, 0.97];
earIn = [0.45, 0.44, 0.6];
white = [0.94, 0.95, 0.98];
pale = [0.82, 0.82, 0.91];
lilac = [0.66, 0.65, 0.8];
ruff = [0.3, 0.26, 0.5];
ruffDk = [0.2, 0.18, 0.38];
gem = [0.64, 0.12, 0.2, NOGLOW];
gemHi = [0.85, 0.3, 0.36, NOGLOW];
claw = [0.66, 0.67, 0.8];
tailC = [0.12, 0.13, 0.22];
wispRed = [0.78, 0.15, 0.27, NOGLOW];
wispBlue = [0.25, 0.7, 1, GLOW];
eyeIris = [0.35, 0.88, 1, GLOW];
eyeRim = [0.1, 0.45, 0.95, GLOW];
eyePupil = [0.03, 0.05, 0.16];

module e(r, p, c, fn = 16) { color(c) translate(p) scale(r) sphere(1, $fn = fn); }

// ---- Hollowolf's lock helpers. A soft lobe (ruff hems, tail fluff) and a long flat lock (mane, tail flame).
function nrm(v) = v / norm(v);
module orient(d) {
  z = nrm(d);
  y = nrm(cross(z, abs(z[1]) > 0.85 ? [1, 0, 0] : [0, 1, 0]));
  x = cross(y, z);
  multmatrix([[x[0], y[0], z[0], 0], [x[1], y[1], z[1], 0], [x[2], y[2], z[2], 0], [0, 0, 0, 1]]) children();
}
module lseg(a, b, wa, wb, c) {
  d = b - a;
  color(c) hull() {
    translate(a) orient(d) scale([wa * 0.5, wa, wa * 0.6]) sphere(1, $fn = 10);
    translate(b) orient(d) scale([wb * 0.5, wb, wb * 0.6]) sphere(1, $fn = 8);
  }
}
module lobe(p, d, w, c) { lseg(p, p + d, w, 0.4, c); }
module nframe(d, n) {
  z = nrm(d);
  x = nrm(n - (n * z) * z);
  y = cross(z, x);
  multmatrix([[x[0], y[0], z[0], 0], [x[1], y[1], z[1], 0], [x[2], y[2], z[2], 0], [0, 0, 0, 1]]) children();
}
module pseg(a, b, wa, wb, n, c) {
  d = b - a;
  color(c) hull() {
    translate(a) nframe(d, n) scale([wa * 0.36, wa, wa * 0.55]) sphere(1, $fn = 10);
    translate(b) nframe(d, n) scale([wb * 0.36, wb, wb * 0.55]) sphere(1, $fn = 8);
  }
}
module plock(p0, p1, p2, w, n, c) { pseg(p0, p1, w, w * 0.8, n, c); pseg(p1, p2, w * 0.8, 0.5, n, c); }
function sweepD(az, el) = [sin(az) * cos(el), cos(az) * cos(el), sin(el)];
function sweepPts(r, az, el, L, arch) = [r, r + sweepD(az, el) * L * 0.5 + [0, 0, arch], r + sweepD(az, el) * L];

// ---- Torso: a navy pot belly and chest over near-black hips.
e([5.6, 4.8, 3.6], [0, 0.8, 8.6], legC, 24);
e([6.2, 5.2, 5.4], [0, -0.2, 12], fur, 24);
e([5.4, 4.6, 4.2], [0, -0.4, 16.2], fur, 20);

// ---- Legs: fat thighs, short shins, wide paws, mirrored under the body. hip/thigh, ankle, paw, toe dir.
LEG = [[4.7, 0.4, 7.2], [6.2, -0.4, 2.2], [6.6, -1.8, 1.3], [0.25, -0.97]];
function mx(p, s) = [p[0] * s, p[1], p[2]];
LEGS = [for (s = [1, -1]) [mx(LEG[0], s), mx(LEG[1], s), mx(LEG[2], s), [LEG[3][0] * s, LEG[3][1]]]];
for (l = LEGS) {
  e([3.6, 4.0, 4.2], l[0], legC, 20);
  limb(l[0] + [0, -0.4, -1.5], l[1], 2.6, 2.1, legC);
  t = l[3];
  color(legC) translate(l[2]) rotate([0, 0, atan2(t[0], -t[1])]) scale([2.6, 3.4, 1.5]) sphere(1, $fn = 18);
  for (k = [-1, 0, 1]) {
    s = [-t[1], t[0], 0] * 1.15 * k;
    spike(l[2] + t * 2.7 + s + [0, 0, -0.1], t * 1.4 + [0, 0, -0.6] + s * 0.2, 0.42, 0.05, claw);
  }
}

// ---- Ruff: a purple fur collar round the neck with a ragged hem over the chest, the red gem on its front.
module collar(g = 0) {
  hull() {
    translate([0, -1.6, 19.4]) scale([4.6, 4.4, 1.2] + [g, g, g]) sphere(1, $fn = 20);
    translate([0, -1.0, 16.4]) scale([6.0, 5.4, 1.4] + [g, g, g]) sphere(1, $fn = 24);
  }
}
color(ruff) collar();
module hem(ring, l, w, swing, ca, cb) {
  for (i = [0 : len(ring) - 1]) let(a = ring[i][0], t = (i % 2 == 0 ? 1 : -1) * swing)
    lseg(ring[i][1], ring[i][1] + [sin(a) + t * cos(a), -cos(a) + t * sin(a), -l[i]], w, 0.18, i % 2 == 0 ? ca : cb);
}
HEM = [for (a = [-150 : 25 : 150]) [a, [5.6 * sin(a), -1.0 - 5.1 * cos(a), 16.2]]];
HEM_L = [2.4, 3.0, 2.6, 3.4, 2.8, 3.8, 4.2, 3.8, 2.8, 3.4, 2.6, 3.0, 2.4];
hem(HEM, HEM_L, 2.6, 0.7, ruff, ruffDk);
UPPER = [for (a = [-120 : 30 : 120]) [a, [4.4 * sin(a), -1.5 - 4.2 * cos(a), 19.6]]];
hem(UPPER, [1.8, 2.2, 1.9, 2.3, 2.0, 2.3, 1.9, 2.2, 1.8], 2.2, 0.6, ruffDk, ruff);
GEM = [0, -7.0, 15.9];
e([1.15, 0.8, 1.15], GEM, gem, 16);
e([0.45, 0.3, 0.4], GEM + [-0.35, -0.65, 0.35], gemHi, 10);

// ---- Arms, mirrored: held a little out from the body, the forearms forward, paws open with the claws curled up.
// shoulder, elbow, wrist, paw (the +X one; the -X one mirrored)
ARM = [[5.6, -0.6, 16.8], [8.2, -1.4, 13.0], [8.6, -4.4, 12.4], [8.4, -5.4, 12.6]];
// paw offsets and claw directions (+X paw); the last is the thumb, on the inner side
FING = [[[-1.0, -1.3, 0.4], [-0.2, -1.1, 1.2]], [[0, -1.5, 0.5], [0, -1.2, 1.3]], [[1.0, -1.3, 0.4], [0.2, -1.1, 1.2]],
        [[-1.6, -0.4, 0.9], [-0.6, -0.9, 1.1]]];
for (s = [1, -1]) {
  S = mx(ARM[0], s); E = mx(ARM[1], s); W = mx(ARM[2], s); P = mx(ARM[3], s);
  e([2.2, 2.2, 2.2], S, fur);
  limb(S, E, 2.1, 1.8, fur);
  limb(E, W, 1.8, 1.4, fur);
  e([1.8, 1.5, 1.5], P, fur);
  for (f = FING) {
    a = P + mx(f[0], s); d = mx(f[1], s);
    limb(a - d * 0.4, a, 0.6, 0.5, fur);
    spike(a, d * 1.2, 0.42, 0.05, claw);
  }
  lobe(E + [0.6 * s, 0.6, -0.6], [1.0 * s, 0.9, -2.0], 1.5, fur);
}

// ---- Wisps: a red and two blue flame licks over the -X paw's claws; a cyan spark by the +X one.
module wisp(p, h, w, lean, c) {
  color(c) hull() {
    translate(p) scale([w, w * 0.6, w]) sphere(1, $fn = 10);
    translate(p + [lean, 0, h]) sphere(0.12, $fn = 6);
  }
}
wisp([-10.2, -8.0, 15.4], 3.2, 0.7, -0.7, wispRed);
wisp([-11.0, -7.2, 14.4], 2.2, 0.5, 0.5, wispRed);
wisp([-8.2, -8.4, 15.8], 2.8, 0.6, 0.4, wispBlue);
wisp([-7.1, -8.0, 14.8], 2.0, 0.45, -0.4, wispBlue);
module bolt(pts, r, c) { color(c) for (i = [0 : len(pts) - 2]) hull() { translate(pts[i]) sphere(r, $fn = 6); translate(pts[i + 1]) sphere(r, $fn = 6); } }
bolt([[7.8, -9.0, 17.4], [7.0, -8.8, 16.0], [7.9, -8.9, 15.4], [7.2, -8.7, 14.0]], 0.25, wispBlue);
bolt([[9.6, -8.7, 16.6], [9.2, -8.6, 15.4]], 0.2, wispBlue);

// ---- Head, in its own frame: centre HC, looking straight ahead.
HC = [0, -3.4, 24.0];
HEAD_S = 1.18;
module headAt() { translate(HC) scale(HEAD_S) children(); }
module skull(g = 0) {
  translate([0, 0.5, 0.6]) scale([5.6, 5.0, 5.0] + [g, g, g]) sphere(1, $fn = 26);
  translate([0, -1.2, -2.6]) scale([4.8, 4.0, 3.0] + [g, g, g]) sphere(1, $fn = 24);
}
module snout(g = 0) {
  hull() {
    translate([0, -3.4, -2.6]) scale([2.8, 2.6, 2.0] + [g, g, g]) sphere(1, $fn = 18);
    translate([0, -5.9, -3.0]) scale([1.8, 1.5, 1.4] + [g, g, g]) sphere(1, $fn = 16);
  }
  hull() {
    translate([0, -2.6, -4.4]) scale([2.6, 2.6, 1.3] + [g, g, g]) sphere(1, $fn = 16);
    translate([0, -5.0, -4.5]) scale([1.4, 1.2, 0.8] + [g, g, g]) sphere(1, $fn = 12);
  }
}
module stroke(pts, r) { for (i = [0 : len(pts) - 2]) hull() for (q = [pts[i], pts[i + 1]]) translate([0, q[0], q[1]]) rotate([0, 90, 0]) cylinder(h = 12, r = r, center = true, $fn = 8); }
MOUTH = [[-6.2, -4.1], [-4.8, -4.35], [-3.2, -3.9], [-1.6, -2.8]];
TEETH = [[-4.7, -4.8], [-4.0, -4.6]];
EYE = [3.0, -3.75, -0.9];
EAR = [[4.1, -0.2, 2.8], [4.0, 0.8, 8.4]];   // base and direction (the +X one; the -X one mirrored)
CHEEK = [[[4.6, -0.4, -1.6], [2.0, 0.8, -0.6]], [[4.4, -1.2, -3.4], [1.8, 0.6, -1.6]], [[3.8, -0.4, -4.8], [1.0, 0.8, -2.0]]];
headAt() {
  color(headC) skull();
  color(muzzleC) snout();
  e([0.75, 0.55, 0.55], [0, -7.25, -2.7], nose, 14);
  // jagged cheek fur on both sides
  for (s = [1, -1]) for (c = CHEEK) lobe([c[0][0] * s, c[0][1], c[0][2]], [c[1][0] * s, c[1][1], c[1][2]], 2.0, headC);
  // the blindfold: a thick band of the skull, low at the snout end, rising towards the back
  color(mask) intersection() {
    skull(0.35);
    translate([0, -1, -0.6]) rotate([15, 0, 0]) cube([20, 30, 3.3], center = true);
  }
  // the mane starts right at the band's top edge: a lilac cap over the skull above it, the shade between the fringe's locks
  color(lilac) intersection() {
    skull(0.4);
    translate([0, -1, -0.6]) rotate([15, 0, 0]) translate([-20, -30, 1.6]) cube([40, 60, 20]);
  }
  // the sly grin: a dark line rising up the cheek, one white fang under it
  color(teeth) intersection() { snout(0.2); stroke(TEETH, 0.42); }
  color(nose) intersection() { union() { snout(0.12); skull(0.12); } stroke(MOUTH, 0.38); }
  // eyes: glowing cyan almonds in the band, outer corner up, a dark slit
  for (s = [1, -1])
    eye([EYE[0] * s, EYE[1], EYE[2]], 1.25, iris = eyeIris, sclera = eyeRim, pupil = eyePupil, yaw = 32 * s,
        lid = 0.3, lid_tilt = 28, lid_c = mask, squint = 0.24, slit = 0.35, shine = true);
  // tall pointed ears out of the mane, mirrored
  for (s = [1, -1]) {
    b = [EAR[0][0] * s, EAR[0][1], EAR[0][2]];
    d = [EAR[1][0] * s, EAR[1][1], EAR[1][2]];
    color(headC) hull() {
      translate(b) rotate(_dir_rot(d)) scale([2.8, 1.4, 2.2]) sphere(1, $fn = 14);
      translate(b + d * 0.5) rotate(_dir_rot(d)) scale([1.7, 0.9, 1.3]) sphere(1, $fn = 10);
      translate(b + d) sphere(0.2, $fn = 6);
    }
    color(earIn) hull() {
      translate(b + d * 0.15 + [0, -1.0, 0]) rotate(_dir_rot(d)) scale([1.5, 0.5, 1.2]) sphere(1, $fn = 10);
      translate(b + d * 0.75 + [0, -0.3, 0]) sphere(0.15, $fn = 6);
    }
  }
}

// The dark brush's fur: flat tapered segments, faces away from o.
module fseg(a, b, wa, wb, o, c, fa = 14, fb = 12) {
  d = b - a;
  color(c) hull() {
    translate(a) nframe(d, a - o) scale([wa * 0.42, wa, wa * 0.5]) sphere(1, $fn = fa);
    translate(b) nframe(d, b - o) scale([wb * 0.42, wb, wb * 0.5]) sphere(1, $fn = fb);
  }
}

// ---- Mane (polish 2026-12-10): a soft layered sweep, not a crown of crystal facets. A soft white mass round the
// crown and the back of the head, then broad flat locks laid over it like shingles: a fringe from the band's top edge
// swept up and back, the crown combed back, the sides flaring out past the ears, pale and lilac locks combed down the
// back. Each lock is one smooth ribbon (strand(): a curve with an oval section 0.3 of its width thick, its flat face
// away from the head, tapering to a soft point), so the mane reads as one fluffy mass with a fringed edge.
SK = [0, -2.8, 24.7];
SKR = [6.4, 5.8, 5.8];
LOCK_T = [0, 0.12, 0.28, 0.45, 0.62, 0.78, 0.9];
LOCK_W = [0.75, 1, 0.98, 0.88, 0.7, 0.46, 0.24];
LOCK_S = 10;
// a smooth ribbon through the points P (widths W, th of the width thick), its flat face turned away from o, a soft
// point at tip
function ringAt(P, i, w, th, o) = let(c = P[i], T = nrm(P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]), n0 = c - o,
    n1 = norm(n0 - (n0 * T) * T) < 0.01 ? [0, 0, 1] : n0, x = nrm(n1 - (n1 * T) * T), y = cross(T, x))
  [for (j = [0 : LOCK_S - 1]) let(a = 360 * j / LOCK_S) c + x * (th * w * cos(a)) + y * (w * sin(a))];
module strand(P, W, th, o, tip, c) {
  R = len(P);
  S = LOCK_S;
  pts = concat([for (i = [0 : R - 1]) each ringAt(P, i, W[i], th, o)], [P[0] * 1.15 - P[1] * 0.15, tip]);
  root = R * S;
  faces = concat(
    [for (i = [0 : R - 2], j = [0 : S - 1]) [i * S + j, (i + 1) * S + j, (i + 1) * S + (j + 1) % S, i * S + (j + 1) % S]],
    [for (j = [0 : S - 1]) [j, (j + 1) % S, root]],
    [for (j = [0 : S - 1]) [(R - 1) * S + j, root + 1, (R - 1) * S + (j + 1) % S]]);
  color(c) polyhedron(pts, faces);
}
// A lock follows the head's surface: it leaves its root at (az0, el0) (azimuth from +Y towards +X, as sweepD; an
// elevation past 90 goes on over the top), lies on the surface (scale sm at its middle) and lifts off it towards its
// tip at (az1, el1), scale sT. The fringe is rooted on the skull's shell right at the band's top edge and sweeps up
// and back over the crown; the rest grow from the soft mass behind it and sweep back, out and down. From the front
// they fan out to both sides; from the game's three-quarter camera they stream back like the art's sweep.
MC = [0, 2.6, 30.6];
MR = [8.4, 6.6, 7.2];
function lockC(m) = m[7] ? SK : MC;
function lockR(m) = m[7] ? SKR : MR;
function lockAt(m, t) = let(s0 = m[7] ? 0.97 : 0.8, s = s0 * (1 - t) * (1 - t) + m[8] * 2 * t * (1 - t) + m[6] * t * t,
                            az = m[0] + (m[2] - m[0]) * t, el = m[1] + (m[3] - m[1]) * t, R = lockR(m))
  lockC(m) + [R[0] * sin(az) * cos(el), R[1] * cos(az) * cos(el), R[2] * sin(el)] * s;
module maneLock(m, c) strand([for (t = LOCK_T) lockAt(m, t)], LOCK_W * m[4], 0.3, lockC(m), lockAt(m, 1), c);
// the soft fill under the locks: white over the crown and the back of the head, lilac down the nape
color(white) translate(MC) scale(MR) sphere(1, $fn = 26);
color(lilac) hull() {
  translate(MC + [0, 1.6, -4.5]) scale([5.0, 3.6, 3.4]) sphere(1, $fn = 18);
  translate([0, 3.6, 19.6]) scale([3.6, 2.4, 2.2]) sphere(1, $fn = 16);
}
// [root az, el, tip az, el, half width, colour (0 white, 1 pale, 2 lilac), tip scale, on the skull, middle scale]
MANE_MID = [
  [180, 4, 180, 92, 3.6, 0, 1.9, 1, 1.2],      // the fringe from the band, up over the crown and back
  [0, 74, 0, 40, 4.2, 1, 1.4, 0, 1.08],        // the crown, combed back
  [0, 42, 0, -2, 4.4, 0, 1.4, 0, 1.08],        // the back of the head
  [0, 10, 0, -76, 4.4, 1, 1.5, 0, 1.08],       // down the back
];
MANE_SIDE = [   // the +X ones; mirrored for -X
  [158, 6, 132, 72, 3.6, 0, 1.95, 1, 1.2],     // fringe, up and back
  [136, 12, 114, 44, 3.4, 1, 2.0, 1, 1.2],     // fringe, up and out
  [150, 58, 125, 88, 3.8, 0, 1.4, 0, 1.08],    // top
  [128, 30, 118, 44, 3.8, 0, 1.7, 0, 1.08],    // out and up, flaring
  [112, 50, 104, 60, 4.0, 1, 1.6, 0, 1.08],   // up and out, behind the ear
  [104, 22, 98, 28, 4.0, 0, 1.8, 0, 1.08],    // out and up
  [98, 0, 94, 8, 3.8, 1, 1.75, 0, 1.08],        // out
  [94, -16, 86, -24, 3.4, 2, 1.4, 0, 1.08],    // out, low: lilac underneath
  [80, 54, 70, 46, 4.0, 0, 1.45, 0, 1.08],     // side, up and back
  [56, 66, 34, 52, 4.2, 0, 1.4, 0, 1.08],      // crown, back
  [70, 30, 56, 16, 4.0, 1, 1.5, 0, 1.08],      // side, back
  [60, -2, 46, -50, 3.8, 2, 1.45, 0, 1.08],    // side, down the shoulder: lilac
  [40, 22, 30, -14, 4.2, 0, 1.45, 0, 1.08],    // back, out and down
  [28, 44, 16, 14, 4.2, 0, 1.4, 0, 1.08],      // back
  [24, 6, 16, -74, 4.0, 2, 1.5, 0, 1.08],      // down the back, lilac
];
function mirLock(m) = [-m[0], m[1], -m[2], m[3], m[4], m[5], m[6], m[7], m[8]];
MANE = concat(MANE_MID, MANE_SIDE, [for (m = MANE_SIDE) mirLock(m)]);
MANE_C = [white, pale, lilac];
for (m = MANE) maneLock(m, MANE_C[m[5]]);

// ---- Tail: a fluffy dark brush from the rump along the ground straight back (+Y), curving up into a soft white tip
// of a few long tapered locks that lean forward towards the body. Its numbers were read off the side-on sheet; the
// frame below turns that line to run along +Y from the rump at (0, 4.2).
TAIL_TURN = 62;
// a cubic through four control points (the tip's soft locks)
function cub(q, t) = q[0] * pow(1 - t, 3) + q[1] * 3 * pow(1 - t, 2) * t + q[2] * 3 * (1 - t) * t * t + q[3] * pow(t, 3);
module tailFrame() translate([0, 4.2, 0]) rotate([0, 0, TAIL_TURN]) translate([-2.6, -4.2, 0]) children();
tailFrame() {
TAIL = [[2.6, 4.2, 8.4], [7.0, 7.2, 6.4], [11.4, 8.6, 7.4], [12.4, 8.4, 11.0]];
TAIL_R = [2.4, 3.3, 3.6, 3.0];
chain(TAIL, TAIL_R, legC);
// soft dark fur along the brush: short flat locks trailing back from it
TO = [8.5, 8, 9.5];
FUR = [
  [[5.2, 6.2, 5.0], [7.6, 6.8, 3.4], [10.0, 8.2, 3.6], 4.0, 0], [[8.8, 8.2, 4.8], [11.6, 9.4, 3.6], [14.0, 9.4, 5.0], 4.0, 1],
  [[12.4, 9.2, 6.4], [14.8, 9.4, 7.2], [16.4, 9.0, 9.4], 4.0, 0], [[13.0, 9.0, 9.0], [15.4, 8.8, 10.6], [16.4, 8.6, 12.8], 3.6, 1],
  [[7.0, 9.6, 8.2], [9.6, 11.4, 8.0], [11.8, 12.4, 9.0], 3.8, 0], [[10.4, 10.6, 9.4], [12.4, 12.0, 10.4], [13.8, 12.0, 12.4], 3.6, 1],
];
for (f = FUR) { fseg(f[0], f[1], f[3], f[3] * 0.8, TO, f[4] ? tailC : legC); fseg(f[1], f[2], f[3] * 0.8, 0.3, TO, f[4] ? tailC : legC); }
e([2.0, 1.9, 1.7], [12.4, 8.4, 11.8], white, 18);
// the white tip: a few long tapered locks from the brush's end, up and curling back towards the body
TIPO = [13, 8.4, 9];
TIP = [
  [[[12.2, 8.4, 11.2], [12.6, 8.4, 13.8], [11.8, 8.3, 16.0], [9.8, 8.2, 17.4]], 4.6, 0],
  [[[13.2, 8.6, 11.0], [14.2, 8.7, 13.4], [14.2, 8.8, 15.6], [13.0, 8.8, 17.4]], 4.0, 1],
  [[[11.4, 8.2, 11.6], [10.4, 8.0, 13.4], [8.8, 7.8, 14.6], [7.0, 7.6, 15.2]], 3.6, 0],
  [[[12.4, 10.0, 11.4], [12.8, 10.8, 14.0], [12.0, 11.2, 16.0], [10.6, 11.4, 17.0]], 4.0, 2],
];
TIP_C = [white, pale, lilac];
// each a soft ribbon along the cubic through its four points, like the mane's locks
for (t = TIP) strand([for (u = LOCK_T) cub(t[0], u)], LOCK_W * t[1] * 1.05, 0.34, TIPO, cub(t[0], 1), TIP_C[t[2]]);
}
