// Hollowolf: a lean navy-black wolf standing on two digitigrade legs, hollowmane's pre-evolution.
// Checklist (front sheet, x = sheet x, z up; 40 tall):
//   head    z 23..31, x -9.3..0, turned to the viewer's left in the art (the scad builds it straight); long muzzle, black nose
//           at (-9.2, 25); a black blindfold band over the brow (z 26.5..29.5 at the front, rising to the back)
//   eyes    a glowing cyan almond in the band at (-4, 27.2), outer corner up, a sly narrow look; the far eye hidden
//   mouth   a smug grin: a dark line from under the nose rising back up the cheek, a white row of teeth in it
//   ears    two long dark pointed ears swept back and up out of the mane, lilac-grey inside, tips at (5, 38.8), (3, 38.6)
//   mane    white crown + lilac back: wild locks fanning up (z 40) and out both sides (x -12..11), a cascade down the
//           back to z 14 (the back art is mostly mane, lilac with white streaks)
//   collar  a tall purple scarf round the neck z 18..24 with a ragged hem, a red gem at (-3.5, 18.6); under it a
//           blue-navy chest ruff to z 12.5
//   arms    navy; the near (+X) hand on the hip (claws at (4, 14.5)); the far (-X) raised, palm open, four claws fanned
//           up at (-15.5..-11, 22..25.5); a fur tuft at each elbow
//   orbs    red (-16.9, 19.9), a purple vortex (-13.5, 16.5), a glowing blue (-10.2, 13) by the raised hand
//   legs    black-navy digitigrade, wide stance: near paw x 5..10, far paw x -10..-5, pale claws
//   tail    a big bushy dark brush from the hip along the ground (z 4..12) to x 18, curling up into a white flame tip
//           with blue at its root (x 11..17, z 14..23)
// Game stance (2026-12-09): the drawing's turn is gone. Head centred and looking straight ahead (no yaw), legs
// mirrored under the body, both arms held a little out with the forearms forward: the -X hand open, palm up, claws
// fanned, the three orbs floating over it; the +X hand curled. The mane's locks mirrored, swept up and back; the brush
// tail trails behind along +Y with its flame plume facing forward.
include <lib.scad>

fur = [0.18, 0.18, 0.32];        // arms, chest
legC = [0.09, 0.09, 0.18];       // hips, legs (the black navy)
headC = [0.26, 0.27, 0.41];
muzzleC = [0.37, 0.38, 0.51];
mask = [0.06, 0.06, 0.13];
nose = [0.05, 0.05, 0.1];
teeth = [0.92, 0.93, 0.96];
earIn = [0.6, 0.6, 0.73];
white = [0.94, 0.95, 0.99];
pale = [0.8, 0.82, 0.91];
lilac = [0.62, 0.63, 0.77];
collar = [0.27, 0.26, 0.47];
collarDk = [0.2, 0.19, 0.37];
ruff = [0.2, 0.23, 0.4];
ruffHi = [0.22, 0.29, 0.52];
gem = [0.55, 0.1, 0.22, NOGLOW];
claw = [0.66, 0.67, 0.8];
tailC = [0.12, 0.13, 0.22];
tailDk = [0.08, 0.08, 0.16];
tailBlue = [0.24, 0.5, 0.81, NOGLOW];
orbRed = [0.42, 0.06, 0.16, NOGLOW];
orbRedHi = [0.62, 0.14, 0.28, NOGLOW];
orbVoid = [0.42, 0.3, 0.72, NOGLOW];
orbCore = [0.05, 0.03, 0.12];
orbBlue = [0.2, 0.52, 0.95, GLOW];
orbBlueHi = [0.62, 0.86, 1, GLOW];
eyeIris = [0.35, 0.88, 1, GLOW];
eyeRim = [0.1, 0.45, 0.95, GLOW];

module e(r, p, c, fn = 16) { color(c) translate(p) scale(r) sphere(1, $fn = fn); }
// A soft lock of fur: two flattened lobes p0 -> p1 -> p2, w wide, half as thick, blunt-tipped. Its flat face turns
// to the front and back (the depth axis), so a lock fanning out sideways shows its breadth, not a spike's edge.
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
module lock(p0, p1, p2, w, c) { lseg(p0, p1, w, w * 0.75, c); lseg(p1, p2, w * 0.75, 0.45, c); }
// A short single lobe (ruff hems, tail fluff): from p along d, w wide.
module lobe(p, d, w, c) { lseg(p, p + d, w, 0.4, c); }

// ---- Torso: a short chest over a narrow waist, black-navy hips.
e([4.6, 4.0, 3.0], [0, 1, 11.6], legC, 24);
e([4.4, 3.8, 3.4], [0, 0, 14], fur, 24);
e([5.3, 4.3, 3.6], [0, -1.5, 17.8], fur, 24);
limb([0, -1.5, 19], [0, -3.5, 24], 2.8, 2.4, fur);

// ---- Legs: digitigrade, mirrored under the body. hip, knee, hock, paw, toe direction (the +X one).
LEG = [[3.4, 1, 11], [6.0, -2.0, 7.0], [6.6, 1.3, 3.4], [7.0, -1.3, 1.0], [0.2, -1]];
function mx(p, s) = [p[0] * s, p[1], p[2]];
LEGS = [for (s = [1, -1]) [for (i = [0 : 3]) mx(LEG[i], s), [LEG[4][0] * s, LEG[4][1]]]];
for (l = LEGS) {
  limb(l[0], l[1], 2.7, 2.3, legC);
  limb(l[1], l[2], 2.2, 1.6, legC);
  limb(l[2], l[3], 1.6, 1.4, legC);
  t = l[4];
  color(legC) translate(l[3] + [0, 0, 0.3]) rotate([0, 0, atan2(t[0], -t[1])]) scale([2.1, 3.2, 1.3]) sphere(1, $fn = 18);
  for (k = [-1, 0, 1]) {
    s = [-t[1], t[0], 0] * 1.2 * k;
    spike(l[3] + t * 2.8 + s + [0, 0, 0], t * 1.6 + [0, 0, -0.7] + s * 0.25, 0.5, 0.05, claw);
  }
}

// ---- Collar: a tall purple scarf round the neck with a fold down its front, a ragged hem over the chest, the red
// gem; a blue-navy ruff below. The hem lobes swing a little sideways, alternately, so the edge reads torn, not scalloped.
module scarf(g = 0) {
  hull() {
    translate([0, -3.4, 25]) scale([3.2, 3.2, 0.9] + [g, g, g]) sphere(1, $fn = 24);
    translate([0, -2.2, 19.6]) scale([5.1, 4.5, 1.4] + [g, g, g]) sphere(1, $fn = 24);
  }
}
color(collar) scarf();
color(collarDk) intersection() {
  scarf(0.15);
  translate([0.6, -6.2, 22]) cube([0.35, 4, 7], center = true);
}
module hem(ring, l, w, swing, ca, cb) {
  for (i = [0 : len(ring) - 1]) let(a = ring[i][0], t = (i % 2 == 0 ? 1 : -1) * swing)
    color(i % 2 == 0 ? ca : cb) lseg(ring[i][1], ring[i][1] + [sin(a) + t * cos(a), -cos(a) + t * sin(a), -l[i]], w, 0.18, i % 2 == 0 ? ca : cb);
}
HEM = [for (a = [-130 : 26 : 130]) [a, [4.7 * sin(a), -2.2 - 4.1 * cos(a), 19.6]]];
HEM_L = [3.2, 4.2, 3.0, 4.6, 3.4, 4.4, 3.1, 4.5, 3.3, 4.0, 3.0];
hem(HEM, HEM_L, 2.4, 0.8, collar, collarDk);
CHEST = [for (a = [-110 : 22 : 110]) [a, [4.6 * sin(a), -1.5 - 3.8 * cos(a), 16.0]]];
CHEST_L = [2.8, 3.6, 3.0, 3.8, 3.2, 3.9, 3.1, 3.7, 2.9, 3.5, 2.8];
hem(CHEST, CHEST_L, 2.3, 0.7, ruff, ruffHi);
e([1.0, 0.7, 1.0], [0, -7.0, 18.9], gem, 14);

// ---- Arms, mirrored: held a little out from the body, the forearms forward. shoulder, elbow, wrist (+X one).
ARM = [[4.6, -1.5, 21], [8.0, -0.6, 16.6], [8.4, -4.4, 15.4]];
for (s = [1, -1]) {
  S = mx(ARM[0], s); E = mx(ARM[1], s); W = mx(ARM[2], s);
  e([2.1, 2.1, 2.1], S, fur);
  limb(S, E, 1.9, 1.6, fur);
  limb(E, W, 1.6, 1.3, fur);
  lobe(E + [0.6 * s, 0.6, -0.4], [1.2 * s, 1.0, -2.2], 1.4, fur);
}
// +X hand: curled, the claws down and forward
HAND_N = [8.4, -5.4, 15.2];
e([1.5, 1.6, 1.4], HAND_N, fur);
for (k = [-1, 0, 1]) spike(HAND_N + [0.7 * k, -1.0, -0.4], [0.15 * k, -0.7, -1.3], 0.32, 0.05, claw);
// -X hand: open, palm up, four claws fanned up round the orbs
PALM = [-8.4, -5.6, 15.8];
e([1.7, 1.8, 1.0], PALM, fur);
FINGERS = [[[-9.8, -6.2, 16.4], [-11.2, -6.8, 18.0]], [[-9.0, -6.8, 16.6], [-9.6, -7.6, 18.6]],
           [[-8.0, -6.8, 16.6], [-7.6, -7.6, 18.6]], [[-7.0, -6.0, 16.2], [-5.8, -6.6, 17.6]]];
for (f = FINGERS) {
  m = f[0] + (f[1] - f[0]) * 0.5;
  limb(f[0], m, 0.55, 0.45, fur);
  spike(m, (f[1] - m) * 1.25, 0.4, 0.05, claw);
}

// ---- Orbs floating over the open hand: red outside, a purple vortex above the palm, a glowing blue one inside.
ORB_R = [-12.4, -7.0, 20.0]; ORB_V = [-8.6, -7.8, 22.0]; ORB_B = [-5.0, -8.2, 19.6];
e([1.4, 1.4, 1.4], ORB_R, orbRed);
e([0.75, 0.55, 0.75], ORB_R + [0, -1.2, 0.2], orbRedHi, 12);
color(orbVoid) translate(ORB_V) scale([1.7, 0.5, 1.7]) sphere(1, $fn = 20);
color(orbVoid) translate(ORB_V) rotate([0, 35, 0]) scale([2.3, 0.25, 0.5]) sphere(1, $fn = 12);
e([0.75, 0.75, 0.75], ORB_V + [0, -0.2, 0], orbCore, 12);
e([1.3, 1.3, 1.3], ORB_B, orbBlue);
e([0.6, 0.5, 0.6], ORB_B + [-0.1, -1.1, 0.2], orbBlueHi, 10);

// ---- Head, in its own frame: centre HC, looking straight ahead.
HC = [0, -4.5, 27.3];
module headAt() { translate(HC) children(); }
module skull(g = 0) {
  translate([0, 1.0, 0.6]) scale([3.2, 3.6, 3.3] + [g, g, g]) sphere(1, $fn = 24);
  hull() {
    translate([0, -2.5, 0.6]) scale([2.6, 2.6, 2.2] + [g, g, g]) sphere(1, $fn = 20);
    translate([0, -4.8, 0.4]) scale([1.8, 1.6, 1.6] + [g, g, g]) sphere(1, $fn = 16);
  }
}
module snout(g = 0) {
  hull() {
    translate([0, -3, -1.5]) scale([2.2, 2.4, 1.8] + [g, g, g]) sphere(1, $fn = 20);
    translate([0, -5.8, -1.9]) scale([1.3, 1.3, 1.2] + [g, g, g]) sphere(1, $fn = 16);
  }
  hull() {
    translate([0, -2, -3.0]) scale([1.9, 2.2, 1.1] + [g, g, g]) sphere(1, $fn = 16);
    translate([0, -5.2, -2.9]) scale([0.9, 1.0, 0.6] + [g, g, g]) sphere(1, $fn = 12);
  }
}
// A stroke along the head's side through (y, z) points: a hull of rods across the head, cut to a shell later.
module stroke(pts, r) { for (i = [0 : len(pts) - 2]) hull() for (q = [pts[i], pts[i + 1]]) translate([0, q[0], q[1]]) rotate([0, 90, 0]) cylinder(h = 8, r = r, center = true, $fn = 8); }
MOUTH = [[-6.0, -2.75], [-3.2, -2.35], [-0.8, -1.0]];
TEETH = [[-4.9, -2.75], [-2.8, -2.32]];
EAR = [[2.4, 0.8, 2.4], [4.0, 2.4, 9.2]];   // base (head frame) and direction, the right one mirrored
EYE = [2.3, -2.75, -0.1];
headAt() {
  color(headC) skull();
  color(muzzleC) snout();
  e([0.75, 0.6, 0.55], [0, -6.6, -1.75], nose, 12);
  // the blindfold: a band of the skull, rising towards the back
  color(mask) intersection() {
    skull(0.22);
    translate([0, -1, 1.5]) rotate([14, 0, 0]) cube([20, 30, 2.8], center = true);
  }
  // the smug grin: white teeth under a dark line rising up the cheek
  color(teeth) intersection() { snout(0.2); stroke(TEETH, 0.24); }
  color(nose) intersection() { snout(0.14); stroke(MOUTH, 0.24); }
  // eyes: glowing cyan almonds, outer corner up, hooded by the band
  for (s = [1, -1])
    eye([EYE[0] * s, EYE[1], EYE[2]], 1.0, iris = eyeIris, sclera = eyeRim, pupil = eyeIris, yaw = 26 * s,
        lid = 0.36, lid_tilt = 32, lid_c = mask, squint = 0.28, shine = true);
  // long ears swept back and up
  for (s = [1, -1]) {
    b = [EAR[0][0] * s, EAR[0][1], EAR[0][2]];
    d = [EAR[1][0] * s, EAR[1][1], EAR[1][2]];
    color(headC) hull() {
      translate(b) rotate(_dir_rot(d)) scale([1.3, 2.4, 1.5]) sphere(1, $fn = 14);
      translate(b + d) sphere(0.2, $fn = 6);
    }
    color(earIn) hull() {
      translate(b + d * 0.12 + [0.3 * s, -1.2, 0]) rotate(_dir_rot(d)) scale([0.6, 1.5, 0.9]) sphere(1, $fn = 10);
      translate(b + d * 0.8 + [0.1 * s, -0.25, 0]) sphere(0.12, $fn = 6);
    }
  }
}

// ---- Mane (polish 2026-12-10): a soft layered sweep, not a fan of crystal spikes. A soft white mass round the crown
// and a lilac fill down the back, then broad flat locks laid over them like shingles: a fringe from the band's top
// edge swept up and back, the crown combed back, the sides flaring out and up past the ears, and the long cascade of
// white and lilac locks down the back to the hips. Each lock is one smooth ribbon (strand(): a curve with an oval
// section 0.3 of its width thick, its flat face away from the head, tapering to a soft point), so the mane reads as
// one fluffy mass with a fringed edge.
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
// A lock follows a shell: it leaves its root at (az0, el0) (azimuth from +Y towards +X; an elevation past
// 90 goes on over the top), lies on the shell (scale sm at its middle) and lifts off towards its tip at (az1, el1),
// scale sT. Three shells: the skull (the fringe, rooted at the band's top edge), the crown mass, and the tall back
// (the cascade).
SHELL_C = [[0, 1.8, 32.2], [0, -3.5, 27.9], [0, 2.6, 23.5]];
SHELL_R = [[6.6, 5.4, 6.0], [3.4, 3.8, 3.5], [3.8, 4.0, 9.0]];
SHELL_S0 = [0.8, 0.97, 0.85];
function lockC(m) = SHELL_C[m[7]];
function lockAt(m, t) = let(s0 = SHELL_S0[m[7]], s = s0 * (1 - t) * (1 - t) + m[8] * 2 * t * (1 - t) + m[6] * t * t,
                            az = m[0] + (m[2] - m[0]) * t, el = m[1] + (m[3] - m[1]) * t, R = SHELL_R[m[7]])
  lockC(m) + [R[0] * sin(az) * cos(el), R[1] * cos(az) * cos(el), R[2] * sin(el)] * s;
module maneLock(m, c) strand([for (t = LOCK_T) lockAt(m, t)], LOCK_W * m[4], 0.4, lockC(m), lockAt(m, 1), c);
// the soft fill under the locks: white round the crown, lilac down the back
color(white) translate(SHELL_C[0]) scale(SHELL_R[0]) sphere(1, $fn = 26);
color(lilac) hull() {
  translate([0, 4.0, 26]) scale([3.6, 2.8, 3.6]) sphere(1, $fn = 18);
  translate([0, 4.6, 19.5]) scale([2.6, 2.0, 2.6]) sphere(1, $fn = 14);
}
// [root az, el, tip az, el, half width, colour (0 white, 1 pale, 2 lilac), tip scale, shell (0 crown, 1 skull,
// 2 back), middle scale]
MANE_MID = [
  [180, 22, 180, 125, 2.8, 0, 2.5, 1, 1.15],   // the fringe from the band, up and back over the crown
  [0, 74, 0, 40, 3.6, 1, 1.65, 0, 1.08],       // the crown, combed back
  [0, 40, 0, 0, 3.8, 0, 1.65, 0, 1.08],        // the back of the head
  [0, 55, 0, -80, 3.4, 0, 1.24, 2, 1.16],      // the cascade down the back
];
MANE_SIDE = [   // the +X ones; mirrored for -X
  [156, 24, 140, 115, 2.6, 1, 2.5, 1, 1.15],   // fringe, up and back
  [150, 58, 100, 85, 3.0, 0, 1.8, 0, 1.08],    // top, back
  [125, 30, 85, 50, 3.6, 0, 2.2, 0, 1.1],      // up, out and back, flaring
  [110, 50, 70, 62, 3.6, 1, 2.0, 0, 1.08],     // up and back, behind the ear
  [100, 20, 70, 20, 3.6, 0, 2.1, 0, 1.1],      // out and back
  [95, -2, 65, -20, 3.2, 1, 2.0, 0, 1.1],      // out, back and down, low
  [80, 54, 45, 50, 3.6, 0, 1.9, 0, 1.08],      // side, up and back
  [56, 66, 25, 50, 3.6, 0, 1.7, 0, 1.08],      // crown, back
  [70, 30, 40, 10, 3.4, 1, 1.9, 0, 1.08],      // side, back
  [26, 58, 30, -68, 3.2, 2, 1.22, 2, 1.16],     // the cascade: lilac
  [14, 30, 22, -84, 2.6, 1, 1.26, 2, 1.18],     // the cascade: long, pale
  [50, 50, 62, -60, 3.0, 0, 1.24, 2, 1.16],     // the cascade: a white streak
  [76, 42, 90, -44, 2.8, 2, 1.2, 2, 1.16],      // the cascade's side: lilac
];
function mirLock(m) = [-m[0], m[1], -m[2], m[3], m[4], m[5], m[6], m[7], m[8]];
MANE = concat(MANE_MID, MANE_SIDE, [for (m = MANE_SIDE) mirLock(m)]);
MANE_C = [white, pale, lilac];
for (m = MANE) maneLock(m, MANE_C[m[5]]);


// ---- Tail: a big dark brush along the ground straight back (+Y), curling up behind the body into a soft white flame
// plume with blue at its root (flat flame locks facing forward). Its numbers were read off the side-on sheet; the frame
// below turns that line to run along +Y from the rump at (0, 3.5).
TAIL_TURN = 57;
// a quadratic through a (t = 0), b (t = 0.5) and c (t = 1): the plume's soft locks
function qpass(a, b, c, t) = let(k = b * 2 - (a + c) / 2) a * (1 - t) * (1 - t) + k * 2 * (1 - t) * t + c * t * t;
module tailFrame() translate([0, 3.5, 0]) rotate([0, 0, TAIL_TURN]) translate([-2.6, -3.5, 0]) children();
tailFrame() {
TAIL = [[2.6, 3.5, 10.5], [6.5, 7.5, 6.8], [10.5, 9.5, 7.2], [13, 10, 11], [13.2, 9.8, 15.5]];
TAIL_R = [2.4, 3.0, 3.4, 3.1, 2.7];
chain(TAIL, TAIL_R, tailC);
FLUFF = [
  [[5.5, 7, 4.6], [0.6, 0.8, -2.4]], [[8.5, 8.6, 4.2], [0.5, 0.8, -2.4]], [[11.5, 10, 4.8], [1.2, 0.6, -2.2]],
  [[15.2, 10.2, 8.5], [1.6, 0.4, -0.8]], [[15.4, 10.2, 12], [1.6, 0.3, 0.2]],
  [[8, 11, 8], [0, 2.4, -0.6]], [[12, 12.6, 9.5], [0.5, 2.4, 0]],
];
for (i = [0 : len(FLUFF) - 1]) lobe(FLUFF[i][0], FLUFF[i][1], 2.6, i % 2 == 0 ? tailDk : tailC);
FLAME_N = [cos(-90 - TAIL_TURN), sin(-90 - TAIL_TURN), 0];   // faces -Y once the frame turns it
FLAME = [
  [[13, 9.8, 14.5], [12.8, 9.8, 17.5], [12, 9.8, 19.5], 4.4, 3], [[14.4, 9.8, 14.5], [15.2, 9.8, 17], [15.6, 9.8, 18.6], 3.0, 3],
  [[13, 8.3, 14.5], [12.8, 7.9, 17.5], [12.2, 7.7, 19.2], 3.4, 3],
  [[13, 9.8, 16], [13.4, 9.8, 20.5], [11.6, 9.8, 25], 5.0, 0], [[14.4, 9.8, 15.5], [15.8, 9.8, 19], [15.4, 9.8, 22.5], 3.4, 1],
  [[11.8, 9.8, 16], [10.6, 9.8, 19.5], [9.6, 9.8, 21.5], 3.2, 1], [[13, 11.4, 16.5], [13.2, 11.8, 20.5], [12.2, 11.8, 23.5], 3.6, 0],
  [[13, 8.2, 16.5], [13, 7.9, 20], [11.8, 7.8, 23], 3.6, 0],
];
FLAME_C = [white, pale, lilac, tailBlue];
for (m = FLAME) strand([for (t = LOCK_T) qpass(m[0], m[1], m[2], t)], LOCK_W * m[3] * 0.7, 0.34, m[0] - FLAME_N * 1000,
                       qpass(m[0], m[1], m[2], 1), FLAME_C[m[4]]);
}
