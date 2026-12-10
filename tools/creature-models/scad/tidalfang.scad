// Tidalfang: a slender teal sea dragon standing upright, remodelled to its sprite (2026-11-06), stood in the game stance
// (2026-12-09): it faces -Y, the head looks straight ahead, and the coil the art spreads across the picture runs
// behind it along +Y.
// Checklist (front sheet, 40 units tall, 36.5 wide; the art stands on a rock, z 0..~5, which is not modelled: the feet
// stand on sheet z 5, so everything is authored in sheet z and lowered G = 5):
//   head  a broad scaled skull tipped a little nose-down, a short muzzle with a smile line and two nostrils. Two big
//         cute eyes, r ~1.15: black rim, big black pupil, a lilac-grey iris low, a white glint. Two teal-grey horns
//         straight up from the crown. Spiky pale frill fins behind the cheeks.
//   body  an upright scaled neck and chest with a pale grey-white belly in bands, x = 0, a gentle S from hips to head.
//   sail  a big pale fin rising behind the head along the back (the YZ plane): mint membrane, lilac towards the base,
//         teal ribs fanning to scalloped tips, lilac veins. The art's sail width is its depth here; built as two
//         mirrored leaves in a shallow V so it reads from the front too.
//   tail  the scaled body arches up behind the back under the sail (the art's coil over the shoulder), down to the
//         ground, trails back and ends in a spiral with a lilac fin; a pale underside inside the arch and the spiral, a
//         pale fin hanging inside the arch, flush lighter scales on top.
//   arms  little clawed arms held in front, mirrored, a fin flap on each forearm.
//   legs  thighs under the hips, three-toed clawed feet, mirrored.
//   drops water drops round it, mirrored.
include <lib.scad>

G = 5;
teal = [0.14, 0.6, 0.66];
tealDk = [0.05, 0.37, 0.45];
rib = [0.1, 0.52, 0.6];
scaleHi = [0.32, 0.82, 0.84];
mint = [0.78, 0.97, 0.93];
lilac = [0.68, 0.7, 0.84];
belly = [0.76, 0.8, 0.85];
bellyBand = [0.55, 0.6, 0.67];
horn = [0.45, 0.66, 0.66];
claw = [0.86, 0.93, 0.94];
drop = [0.35, 0.62, 0.93, NOGLOW];
ink = [0.04, 0.06, 0.08];
eyeIris = [0.7, 0.7, 0.82];

// The family's cute eye: the shape of lib.scad's eye() (so the rig's lids fit it) but drawn like the art: a dark eye
// with a big pupil, an iris crescent low on the outer side and a white glint high on the inner side.
module cuteEye(p, size, yaw, flat = 0.55, iris = eyeIris, navy = [0.04, 0.06, 0.08], glint = 1) {
  translate(p) rotate([0, 0, yaw]) {
    color(navy) scale([1, flat, 1.15]) sphere(size, $fn = 20);
    color(iris) intersection() {
      translate([0, -size * flat * 0.5, -size * 0.12]) scale([0.82, 0.55, 0.92]) sphere(size, $fn = 18);
      translate([-size * 0.1 * glint, -size * 2, -size * 0.25]) rotate([0, -35 * glint, 0]) translate([-size * 2, 0, -size * 2]) cube([size * 4, size * 2, size * 2]);
    }
    color([0.02, 0.03, 0.04]) translate([-size * 0.08 * glint, -size * flat * 0.7, size * 0.08]) scale([0.5, 0.42, 0.62]) sphere(size, $fn = 14);
    color("white") translate([-size * 0.32 * glint, -size * flat * 0.98, size * 0.4]) scale([1, 0.6, 1.1]) sphere(size * 0.26, $fn = 10);
  }
}
// halfSpace(n, p, k): the points whose offset from p along the unit normal n is more than k (the belly technique).
module halfSpace(n, p, k) { translate(p + n * k) rotate(_dir_rot(n)) translate([-60, -60, 0]) cube([120, 120, 120]); }
function F(sx, z, y) = fromSheet(sx, z, y);
// Catmull-Rom spline through control points P, n samples per span.
function cr(a, b, c, d, t) = 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
function spline(P, n) = concat([for (i = [0 : len(P) - 2]) for (k = [0 : n - 1])
  cr(P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)], k / n)], [P[len(P) - 1]]);
function lerpR(R, n) = concat([for (i = [0 : len(R) - 2]) for (k = [0 : n - 1]) R[i] + (R[i + 1] - R[i]) * k / n], [R[len(R) - 1]]);

// ---------- head: its own frame (x = side, -y = muzzle), looking straight ahead, tipped 15 deg nose-down
HC = [0, -3.9, 28.6];
module headFrame() { translate(HC) rotate([15, 0, 0]) scale(1.3) children(); }
module frill(s) {
  // three pale fins fanning out behind the cheek, each a flattened leaf with a teal rib down it
  for (f = [[48, 3.6], [12, 3.8], [-24, 3]]) let(a = f[0], l = f[1]) translate([s * 3, 1, 0.4]) rotate([0, -s * a, s * 25]) {
    color(mint) translate([s * l * 0.55, 0, 0]) scale([l * 0.62, 0.3, 0.75]) sphere(1, $fn = 12);
    color(tealDk) hull() { sphere(0.3, $fn = 6); translate([s * l * 1.12, 0, 0]) sphere(0.1, $fn = 6); }
  }
}
module head() {
  // Broad skull hulled into a short muzzle.
  color(teal) hull() {
    translate([0, 0.2, 0.4]) scale([3.9, 3.4, 3.1]) sphere(1, $fn = 24);
    translate([0, -2.6, -1.3]) scale([3, 2.6, 2.4]) sphere(1, $fn = 18);
    translate([0, -4.6, -2.6]) scale([1.9, 1.6, 1.5]) sphere(1, $fn = 14);
  }
  // Pale chin.
  color(belly) translate([0, -2.6, -3.2]) scale([2.2, 2.4, 0.9]) sphere(1, $fn = 14);
  // Smile and nostrils.
  mirror_x() color(ink) {
    hull() { translate([0.8, -5.9, -3.2]) sphere(0.16, $fn = 6); translate([1.8, -4.6, -2.95]) sphere(0.16, $fn = 6); }
    hull() { translate([1.8, -4.6, -2.95]) sphere(0.16, $fn = 6); translate([2.6, -2.8, -2.2]) sphere(0.16, $fn = 6); }
  }
  mirror_x() ell([0.3, 0.25, 0.22], [0.7, -6.1, -1.9], ink);
  // Lighter scales on the brow and crown.
  for (p = [[0, -1.2, 3.2], [-1.4, -0.4, 3.2], [1.4, -0.4, 3.2], [0, 1, 3.4], [-0.7, -2.6, 2.1], [0.7, -2.6, 2.1]])
    color(scaleHi) translate(p) scale([0.7, 0.7, 0.2]) sphere(1, $fn = 6);
  // Eyes: big, round and cute.
  mirror_x() cuteEye([2.5, -2.3, 0.1], 1.4, 38, glint = -1);
  // Brow ridges, soft.
  mirror_x() color(teal) translate([2.3, -2.2, 1.55]) rotate([0, 0, 38]) scale([1.4, 0.7, 0.45]) sphere(1, $fn = 10);
  // Horns: straight up from the crown, a little outwards.
  mirror_x() chain([[1.7, 0.6, 2.4], [2.2, 1.1, 5], [2.5, 1.6, 7.2]], [0.95, 0.65, 0.12], horn);
  // Frill fins behind the cheeks.
  frill(1); frill(-1);
}
translate([0, 0, -G]) headFrame() head();


// ---------- neck and torso: an upright S from the hips into the head, on x = 0
spine = [[0, 1.6, 11], [0, 0.3, 16.5], [0, -1.2, 21], [0, -2.5, 24.4], [0, -3.4, 27.4]];
spineR = [4.6, 4.4, 3.6, 2.9, 2.6];
// Pale belly on the front of the neck and chest, in bands: the half space in front of the spine's lean.
NB = [0, -0.96, -0.28];
module bellyPart(g) { intersection() { chain(spine, [for (r = spineR) r + g]); halfSpace(NB, [0, -0.4, 18], 1.6); translate([-30, -30, 8.5]) cube([60, 60, 18.5]); } }
translate([0, 0, -G]) {
  chain(spine, spineR, teal);
  color(belly) bellyPart(0.22);
  for (z = [11 : 1.9 : 25]) color(bellyBand) intersection() { bellyPart(0.34); translate([-30, -30, z]) rotate([10, 0, 0]) cube([60, 60, 0.4]); }
  // Lighter scales on the back of the neck.
  for (i = [1 : len(spine) - 1]) for (k = [-1, 0, 1]) let(dir = [k * 0.7, 0.75, 0.1])
    color(scaleHi) translate(spine[i] + dir / norm(dir) * spineR[i] * 0.95) rotate(_dir_rot(dir)) scale([spineR[i] * 0.28, spineR[i] * 0.28, 0.25]) sphere(1, $fn = 6);
}

// ---------- the sail: a big pale fin along the back, in the YZ plane. The sheet outline's x becomes depth y:
// y = 0.75 * sheet x + SY, so the front edge stands behind the skull and the back end over the tail's arch.
sailPts = [[-8.4, 26], [-8.2, 33], [-7.2, 37], [-6, 39.6], [-4.2, 39.8], [-1.6, 38.2], [1.8, 39.2], [3.4, 35.8], [6.4, 36.6],
           [7.9, 32.6], [10.9, 32.2], [11.4, 29.2], [12.9, 27.2], [13.2, 23.6], [10, 21], [4, 19.6], [-2, 19.6], [-6.4, 22]];
lilacPts = [[-9.5, 18], [-9.5, 28], [-5, 29.5], [0, 30], [5, 28.6], [9, 26.6], [12, 24.6], [14.5, 23], [14.5, 18]];
sailTips = [[-6, 39.6], [-1.6, 38.2], [1.8, 39.2], [6.4, 36.6], [10.9, 32.2], [12.9, 27.2]];
sailBases = [[-7, 28], [-4.4, 25], [-1.6, 23.4], [2, 22.6], [5.4, 22.4], [8.8, 22.6]];
SY = 5.4;
module sailFrame() { rotate([0, 0, 90]) translate([SY, 0, 0]) scale([0.75, 1, 1]) children(); }
// The sail is split into two mirrored leaves (polish, 2026-12-10): one sail in the midplane was a thin edge from the
// front. Each leaf swings SAIL_YAW out about its front root (y = SAIL_Y), so from above the two open backwards like a
// fan, and leans SAIL_TILT out about its root line (z = SAIL_Z), so their tops flare; from the front they read as a
// fan behind the head, from the side still as one big sail.
SAIL_YAW = 22;
SAIL_TILT = 12;
SAIL_Y = -0.5;
SAIL_Z = 20;
module sailLeaf(s) {
  translate([0, SAIL_Y, 0]) rotate([0, 0, -s * SAIL_YAW]) translate([0, -SAIL_Y, 0])
    translate([0, 0, SAIL_Z]) rotate([0, s * SAIL_TILT, 0]) translate([0, 0, -SAIL_Z]) sailFrame() children();
}
translate([0, 0, -G]) for (s = [-1, 1]) sailLeaf(s) {
  plate(sailPts, 1, 0.3, mint);
  color(lilac) intersection() { plate(sailPts, 1.14, 0.3); rotate([90, 0, 0]) linear_extrude(height = 4, center = true) polygon(lilacPts); }
  for (s = [-1, 1]) {
    // teal ribs to the tips, on both faces, thick at the base
    for (k = [0 : len(sailTips) - 1]) let(t = sailTips[k], b = sailBases[k]) color(rib) hull() { translate([b[0], s * 0.5, b[1]]) scale([0.75, 0.3, 0.75]) sphere(1, $fn = 6); translate([t[0], s * 0.5, t[1]]) scale([0.3, 0.25, 0.3]) sphere(1, $fn = 5); }
    // lilac veins between the ribs
    for (k = [0 : len(sailTips) - 2]) let(m = (sailTips[k] + sailTips[k + 1]) / 2) color(lilac)
      let(b = (sailBases[k] + sailBases[k + 1]) / 2) hull() { translate([b[0] + (m[0] - b[0]) * 0.3, s * 0.6, b[1] + (m[1] - b[1]) * 0.3]) sphere(0.16, $fn = 6); translate([m[0] - (m[0] - b[0]) * 0.12, s * 0.58, m[1] - (m[1] - b[1]) * 0.12]) sphere(0.14, $fn = 6); }
  }
}

// ---------- tail: from the hips it arches up behind the back under the sail, down to the ground, trails back and
// curls up into a spiral. All on x = 0 (the YZ plane); the ground is sheet z 5, so the low run keeps z >= 5 + r.
tailC = [[0, 2.5, 10], [0, 5.5, 14.5], [0, 8, 19.5], [0, 11.5, 21.8], [0, 15, 20.5], [0, 17.5, 16.5], [0, 18.8, 12.4],
         [0, 20, 9.2], [0, 22.4, 7.6], [0, 25.2, 7.4], [0, 27.8, 8.2], [0, 29.6, 10.4], [0, 29.8, 13.4], [0, 28.2, 15.6],
         [0, 25.8, 15.2], [0, 25, 13.2], [0, 26.2, 11.8], [0, 27.4, 12.4]];
tailCR = [3.4, 3.2, 3.1, 3.1, 3, 2.9, 2.8, 2.6, 2.4, 2.3, 2.2, 2, 1.9, 1.7, 1.4, 1.1, 0.85, 0.6];
tail = spline(tailC, 2);
tailR = lerpR(tailCR, 2);
translate([0, 0, -G]) {
  chain(tail, tailR, teal, $fn = 14);
  // Pale underside along the inside of the arch and round the spiral (the side towards its centre).
  LC = [0, 11.5, 13];
  for (i = [2 : 12]) let(p = tail[i], d = (LC - p) / norm(LC - p)) color(belly) hull() {
    translate(p + d * tailR[i] * 0.42) sphere(tailR[i] * 0.66, $fn = 10);
    translate(tail[i + 1] + d * tailR[i + 1] * 0.42) sphere(tailR[i + 1] * 0.66, $fn = 10);
  }
  SC = [0, 27.3, 12.4];
  for (i = [21 : 31]) let(p = tail[i], d = (SC - p) / max(norm(SC - p), 0.01)) color(belly) hull() {
    translate(p + d * tailR[i] * 0.4) sphere(tailR[i] * 0.66, $fn = 8);
    translate(tail[i + 1] + d * tailR[i + 1] * 0.4) sphere(tailR[i + 1] * 0.66, $fn = 8);
  }
  // Flush scales: lighter teal patches in staggered rows on the outer side, cut to the tail's own surface grown a hair.
  // The tail lies in the YZ plane, so its side is +X and its outer side cross(X, u) (flipped in the spiral, which
  // turns the other way).
  color(scaleHi) intersection() { chain(tail, [for (r = tailR) r + 0.1], $fn = 14); union() for (i = [1 : len(tail) - 8]) let(d = tail[i + 1] - tail[i - 1], u = d / norm(d), sd = [1, 0, 0],
                                    up = cross(sd, u) * (i < 21 ? 1 : -1))
    for (k = (i % 2 == 0 ? [-80, -40, 0, 40, 80] : [-60, -20, 20, 60])) let(n = up * cos(k) + sd * sin(k))
      translate(tail[i] + n * tailR[i]) sphere(tailR[i] * 0.3, $fn = 6); }
  // Pale fins: one hanging inside the arch, a lilac one in the spiral, both in the YZ plane ([y, z] outlines).
  rotate([0, 0, 90]) {
    plate([[7.4, 17.8], [10.6, 19.2], [14, 18.2], [15.6, 15.2], [14, 12.2], [11.4, 11.6], [9.2, 13.6]], 0.7, mint);
    plate([[25.9, 11.9], [25.8, 13.6], [27.2, 14.4], [28.5, 13.6], [28.4, 11.8], [27.2, 11.1]], 0.6, lilac);
  }
}

// ---------- arms: little clawed arms held in front, mirrored, a fin flap on each forearm
translate([0, 0, -G]) mirror_x() {
  chain([[3.2, -1.8, 19.6], [5, -3.2, 17.2], [5.6, -4.6, 18.4]], [1.4, 1.1, 1], teal);
  for (a = [-35, 0, 35]) spike([5.7 + sin(a) * 0.7, -5.2, 18.8], [sin(a) * 0.5, -0.9, 0.9], 0.32, 0.05, claw);
  color(mint) hull() { translate([5, -2.6, 17.6]) sphere(0.3, $fn = 6); translate([4.4, -1.6, 19.2]) sphere(0.25, $fn = 6); translate([7.6, -0.8, 19.4]) sphere(0.2, $fn = 6); }
  limb([5, -2.6, 17.6], [7.6, -0.8, 19.4], 0.25, 0.12, tealDk);
}

// ---------- legs: strong thighs, digitigrade shins, three clawed toes; feet on sheet z 5 (the ground)
module leg(thigh, tr, knee, ankle, s) {
  ell(tr, thigh, teal);
  chain([thigh + [0, 0.4, -2], knee, ankle], [2, 1.5, 1.2], teal);
  for (a = [-30, 0, 30]) let(tip = ankle + [sin(a) * 1.8, -2.4, -1]) {
    limb(ankle, tip, 0.8, 0.5, teal);
    spike(tip, [sin(a) * 0.4, -1, -0.5], 0.42, 0.05, claw);
  }
  // a lilac fin flap at the back of the shin
  color(lilac) hull() { translate(knee + [0, 0.6, 0]) sphere(0.25, $fn = 6); translate(ankle + [0, 0.8, 0.6]) sphere(0.25, $fn = 6); translate(knee + [s * 1, 2.8, -1.6]) sphere(0.2, $fn = 6); }
}
translate([0, 0, -G]) mirror_x() leg([3.8, 0.4, 12.2], [2.8, 3.4, 3], [4.8, 1.2, 8.8], [5.2, -0.8, 6.2], 1);

// ---------- water drops, mirrored
translate([0, 0, -G]) mirror_x() for (d = [[10.4, -3, 25], [9, -4, 21.4], [10.2, -2, 17.6], [8.6, 3, 9.6], [4.6, 21, 17.4], [4, 31, 18.6]])
  color(drop) translate(d) { sphere(0.75, $fn = 8); translate([0, 0, 0.35]) cylinder(h = 1.3, r1 = 0.7, r2 = 0, $fn = 8); }
