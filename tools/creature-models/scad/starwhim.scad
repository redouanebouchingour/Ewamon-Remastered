// Starwhim: a sky-blue celestial deer speckled with constellations. The art draws it side-on, striding to the
// viewer's right; the model takes its look but the game's stance (2026-12-09): it stands facing -Y with the body along
// Y, the head straight ahead with both eyes, four legs calm under the body, the mane streaming back along the spine.
// Checklist off the sheet (absolute sheet x, z; the near front hoof is on sheet z 7, so z = sheet z - 7; the art's
// horizontal is the body's depth, its +x the front):
// - body: a long barrel (art x -9..7.3, z 16.3..23.3, so about 19 long and 7 deep), the back dipping behind the
//   withers, a higher rump with a small tail tuft, a deep chest at the front. Mid blue, a lighter belly.
// - legs: four long slim legs with small light hooves; wide thighs at the top of the hind legs, the hocks set back.
//   The drawn stride (a front leg lifted) is left to the walk clip.
// - markings: gold four-point stars joined by thin cyan constellation lines on both flanks (a zigzag from the rump to
//   the chest), small cyan and lilac dots.
// - neck: thick, rising from the front of the chest; head (art x -0.2..6.4, z 25..32.5): broad brow, the muzzle down
//   and forward, calm navy almond eyes (x 3.2..4.8, z 27.8..28.6) with a white catch-light, both showing; a small
//   gold crescent on the brow, small blue ears out to the sides (z 30..31.3).
// - antlers: two big golden crescents like a lyre, x -2.3..11, z 30.3..39.9, the tips curling in over the top, a
//   short tine inside each base; a lilac / aqua forelock between them (x 2.2..5.5, z 31.4..35).
// - mane: a long wavy pastel ribbon (art x -14.5..2.2, z 23.6..32.4) streaming from the poll back along the spine past
//   the rump: periwinkle top, an aqua streak, lilac below, a gold tuft on top and a gold lower lock, a curl at its
//   tip; a lilac lock hangs behind the jaw on each side (art x 6.4..9.1, z 24..29.6).
// - stars: pastel four-point sparkles float round it, a trail of little stars lies on the ground behind the hooves.
// - back: the rump, tail tuft and the constellations; the mane and antlers from behind.
include <lib.scad>

blue = [0.5, 0.68, 0.9];
blueLight = [0.6, 0.78, 0.96];
blueDark = [0.3, 0.42, 0.68];
cyan = [0.67, 0.89, 0.96, NOGLOW];
gold = [0.97, 0.82, 0.48, NOGLOW];
lilac = [0.76, 0.65, 0.9, NOGLOW];
peri = [0.68, 0.74, 0.95, NOGLOW];
aqua = [0.62, 0.9, 0.9, NOGLOW];
tan = [0.84, 0.68, 0.6];
cream = [1, 0.95, 0.72, GLOW];
navy = [0.12, 0.14, 0.36];
pinkS = [0.96, 0.74, 0.86, GLOW];
lilacS = [0.78, 0.68, 0.95, GLOW];
blueS = [0.62, 0.76, 0.98, GLOW];
goldS = [1, 0.88, 0.55, GLOW];

module star5(p, r, c, rot = [0, 0, 0], t = 0.3) {
  color(c) translate(p) rotate(rot) rotate([90, 0, 0]) translate([0, 0, -t])
    linear_extrude(height = 2 * t) polygon([for (i = [0 : 9]) let(a = 90 + i * 36, rr = i % 2 == 0 ? r : r * 0.45) [rr * cos(a), rr * sin(a)]]);
}
// Four-point sparkle facing the front (-Y) at p.
module sparkle(p, s, c) {
  color(c) translate(p) for (r = [0, 90]) rotate([0, r, 0]) scale([s * 0.22, s * 0.22, s]) sphere(1, $fn = 8);
}

// ---- Body frame: the deer faces -Y, its +X its left. bodyF() is kept as the frame the rig reads (no turn now).
module bodyF() children();

// Barrel: chest, middle, rump (local), the back dipping a little behind the withers, the rump higher.
BODY = [[[3.7, 4.0, 4.3], [0, -4.6, 13.2]], [[3.3, 4.2, 3.2], [0, 1, 12.9]], [[3.8, 3.8, 3.9], [0, 6.4, 13.4]]];
// The barrel's half-width at (ly, z): the hull of two ellipsoids is about the ellipsoid swept between them.
function mixE(a, b, t) = [a[0] * (1 - t) + b[0] * t, a[1] * (1 - t) + b[1] * t];
function bodyE(ly) = ly <= BODY[0][1][1] ? BODY[0] : ly >= BODY[2][1][1] ? BODY[2]
  : ly < BODY[1][1][1] ? mixE(BODY[0], BODY[1], (ly - BODY[0][1][1]) / (BODY[1][1][1] - BODY[0][1][1]))
  : mixE(BODY[1], BODY[2], (ly - BODY[1][1][1]) / (BODY[2][1][1] - BODY[1][1][1]));
function halfW(ly, z) = let(e = bodyE(ly), r = e[0], c = e[1],
  q = 1 - pow((ly - c[1]) / r[1], 2) - pow((z - c[2]) / r[2], 2)) r[0] * sqrt(max(0.02, q));
// A point on the right (s = -1) or left (s = 1) flank, read off the sheet at (sx, sz): the art's x runs to -Y.
function flank(sx, sz, s = -1) = let(ly = (1.5 * s - sx) / 0.866, z = sz - 7) [s * (halfW(ly, z) + 0.06), ly, z];

// Legs: shoulder / hip, forearm / gaskin, knee / hock, fetlock, hoof. L = the creature's left (+X). A calm stance:
// the front legs straight under the chest, the hind legs under the rump with the hocks set back. Full at the
// forearm and thigh, slim from the knee down to the hoof.
LEG_FL = [[1.9, -4.6, 10.8], [2.0, -4.9, 7.6], [2.0, -5.2, 5.2], [2.0, -5.1, 2.0], [2.0, -5.0, 0.7]];
LEG_FR = [for (p = LEG_FL) [-p[0], p[1], p[2]]];
LEG_BL = [[1.8, 6.2, 11.2], [1.95, 7.4, 7.8], [1.95, 8.0, 5.2], [1.95, 7.3, 2.0], [1.95, 7.0, 0.7]];
LEG_BR = [for (p = LEG_BL) [-p[0], p[1], p[2]]];
FRONT_R = [2.0, 1.15, 0.8, 0.6, 0.66];
HIND_R = [2.4, 1.35, 0.8, 0.6, 0.66];
NECK = [[0, -5.2, 14.2], [0, -3.6, 19.5]];   // the top end sits under the head

module leg(pts, rs) {
  chain(pts, rs, blue);
  color(blueLight) translate(pts[len(pts) - 1] + [0, 0, -0.15]) scale([0.82, 0.9, 0.62]) sphere(1, $fn = 12);
}

bodyF() {
  blob(BODY, blue);
  ell([2.5, 4.4, 1.5], [0, 1, 10.7], blueLight);   // lighter belly
  // small upturned tail tuft, rising off the top of the rump so its lit top, not its shaded end, faces a camera behind
  color(blueLight) hull() { translate([0, 9.4, 15.6]) sphere(0.95, $fn = 14); translate([0, 10.5, 17.4]) sphere(0.45, $fn = 10); }
  leg(LEG_FL, FRONT_R);
  leg(LEG_FR, FRONT_R);
  leg(LEG_BL, HIND_R);
  leg(LEG_BR, HIND_R);
  limb(NECK[0], NECK[1], 3.1, 2.4, blue);
}

// ---- Constellations on the flanks: gold four-point stars joined by thin cyan lines that hug the barrel.
module flankStar(p, s, c) {
  color(c) translate(p) rotate([0, 0, p[0] < 0 ? 0 : 180]) {
    scale([0.25, 0.25 * s, 0.8 * s]) sphere(1, $fn = 8);
    scale([0.25, 0.8 * s, 0.25 * s]) sphere(1, $fn = 8);
  }
}
module flankLine(a, b, side) {
  pts = [for (t = [0 : 0.25 : 1]) flank(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, side)];
  chain(pts, [for (p = pts) 0.13], cyan);
}
// art positions of the near flank's stars (the far flank gets the same pattern)
CONST = [[-5.8, 19.4], [-3.9, 21], [-0.9, 18.5], [1.3, 21.2], [3.6, 22.2], [5.6, 20.4], [2.1, 17.4]];
CLINES = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [2, 6]];
DOTS = [[-7.2, 21.3], [-2.9, 22.2], [0.1, 20.4], [-4.8, 17.7], [4.5, 19.6], [-6.8, 17.6]];
// A few stars and dots on the back of the rump (the back art carries the constellations round it).
module rumpStar(p, s, c) {
  color(c) translate(p) { scale([0.8 * s, 0.25, 0.25 * s]) sphere(1, $fn = 8); scale([0.25 * s, 0.25, 0.8 * s]) sphere(1, $fn = 8); }
}
function rumpPt(x, z) = let(c = BODY[2][1], r = BODY[2][0]) [x, c[1] + r[1] * sqrt(max(0.02, 1 - pow(x / r[0], 2) - pow((z - c[2]) / r[2], 2))) + 0.05, z];
bodyF() {
  rumpStar(rumpPt(1.6, 14.2), 1, goldS);
  rumpStar(rumpPt(-1.9, 12.6), 0.8, goldS);
  rumpStar(rumpPt(0.4, 11.0), 0.7, goldS);
  color(cyan) translate(rumpPt(-0.6, 15.0)) sphere(0.28, $fn = 8);
  color(lilac) translate(rumpPt(2.4, 11.6)) sphere(0.28, $fn = 8);
}
bodyF() for (side = [-1, 1]) {
  for (i = [0 : len(CONST) - 1]) flankStar(flank(CONST[i][0], CONST[i][1], side), i % 2 == 0 ? 1 : 0.8, goldS);
  for (l = CLINES) flankLine(CONST[l[0]], CONST[l[1]], side);
  for (i = [0 : len(DOTS) - 1]) color(i % 2 == 0 ? cyan : lilac) translate(flank(DOTS[i][0], DOTS[i][1], side)) sphere(0.28, $fn = 8);
}

// ---- Head: straight ahead over the chest, both eyes showing.
H = [0, -4.0, 21.4];
module head() { translate(H) children(); }
head() {
  ell([3, 3.2, 3], [0, 0, 0], blue);
  // Muzzle tapering forward and down, a lighter cheek, a dark nose.
  limb([0, -1.6, -0.8], [0, -4.2, -2.4], 1.9, 1.2, blue);
  mirror_x() ell([1.6, 1.6, 1.4], [1.1, -1.6, -1.2], blueLight);
  ell([0.6, 0.45, 0.4], [0, -5.2, -2.5], blueDark);
  // Calm navy almond eyes, a catch-light, the lid a touch heavy.
  mirror_x() eye([2.4, -1.9, 0.3], 0.82, iris = navy, sclera = navy, pupil = navy, yaw = 42, flat = 0.4, lid = 0.32, lid_tilt = -6, lid_c = blue, shine = true);
  // Gold crescent on the brow.
  color(gold) translate([0.35, -2.95, 1.3]) rotate([90, 0, 0]) translate([0, 0, -0.3]) linear_extrude(height = 0.6)
    difference() { circle(0.7, $fn = 16); translate([0.35, 0.3]) circle(0.6, $fn = 16); }
  // Small ears out to the sides under the antlers, light inside.
  mirror_x() {
    petal([2, 0.5, 0.85], [3, 0.4, 1.8], [0, -20, -15], blue);
    petal([1.4, 0.3, 0.5], [3.1, -0.05, 1.8], [0, -20, -15], blueLight);
  }
  // Forelock between the antlers: lilac with an aqua streak.
  color(lilac) hull() { translate([0, 0.2, 2.6]) scale([1.8, 1.5, 1.2]) sphere(1, $fn = 16); translate([0, 0.9, 5.2]) sphere(0.9, $fn = 12); }
  color(aqua) hull() { translate([0.3, -0.9, 2.9]) scale([0.8, 0.5, 0.7]) sphere(1, $fn = 10); translate([0.1, -0.4, 4.8]) sphere(0.45, $fn = 8); }
  ell([0.7, 0.5, 0.9], [-1.1, -0.9, 3.3], pinkS);
}

// ---- Antlers: the left crescent traced off the sheet (base at art (4.2, 30.3)), mirrored, facing the front.
antL = [[2.5, 39.6], [1.6, 39.9], [0.67, 39.65], [-0.4, 38.9], [-1.36, 37.8], [-2.0, 37.1], [-2.33, 36.0], [-2.33, 35.1],
        [-2.15, 34.4], [-1.7, 33.7], [-1.2, 33.0], [-0.5, 32.4], [0.2, 31.8], [0.9, 31.3], [1.6, 30.7], [1.8, 30.3],
        [2.9, 30.3], [2.9, 33.9], [2.85, 35.0], [1.8, 35.0], [1.4, 34.0], [0.67, 34.3], [0.14, 35.1], [0.05, 36.3],
        [0.2, 37.4], [0.67, 38.1], [1.3, 38.7], [2.16, 39.1]];
translate(H + [0, 0.6, 1.9]) scale(1.1) mirror_x() translate([0.25, 0, 0])
  plate([for (p = antL) [p[0] - 4.2, p[1] - 30.3]], 1.3, 0.3, gold, grow = 0.3);

// ---- Mane: soft wavy ribbon locks falling from the poll down both sides of the neck and streaming back over the
// withers and the back, each curling at its tip; lilac or periwinkle with a cyan and a cream stripe. Each lock is a
// run of flattened ellipsoids hulled in pairs: [points, half-widths, tilts, yaw]. The ribbon is thin along its x,
// tilted about y (0 hangs it flat against the side, -70 lays it over the spine) and turned `yaw` about z (the front
// locks turn their face towards the front camera). Left side (+X), mirrored. Two locks: the one hanging beside the
// neck and the periwinkle top lock with its aqua and cream streaks laid along the lilac mass below.
creamM = [0.98, 0.9, 0.7, NOGLOW];
MANE_LOCKS = [
  // in front: from behind the ear down the side of the neck to the chest, curling back (beside the neck from the front)
  [[[1.4, -2.0, 24.0], [2.9, -2.2, 22.0], [3.5, -3.0, 19.6], [3.25, -3.8, 17.4], [3.7, -3.9, 15.4], [4.2, -3.0, 14.3], [4.3, -2.0, 15.0]],
   [1.6, 2.1, 2.2, 2.0, 1.6, 1.0, 0.5], [-40, -10, 5, 5, 15, 30, 30], -55],
  // the top: along the spine, high over the back, a curl at the tip
  [[[0.4, -1.4, 24.8], [1.0, 0.8, 23.6], [1.4, 3.4, 21.8], [1.6, 6.2, 20.6], [1.8, 9.0, 20.6], [1.8, 11.4, 21.6],
    [1.5, 12.6, 23.2], [1.2, 12.0, 24.4], [1.0, 10.8, 24.2]],
   [1.8, 2.1, 2.1, 1.8, 1.5, 1.2, 0.8, 0.5, 0.35], [-70, -65, -60, -55, -50, -45, -40, -40, -40], 0],
];
MANE_COLS = [lilac, peri];
// One ribbon of a lock, `dx` out from its middle along the thin axis, `dz` (share of the width) across it.
module rib(P, W, A, yaw, c, t = 0.6, dz = 0, ws = 1, dx = 0) {
  for (i = [0 : len(P) - 2]) color(c) hull() for (j = [i, i + 1])
    translate(P[j]) rotate([0, A[j], yaw]) translate([dx, 0, dz * W[j]]) scale([t, max(0.35, W[j] * 0.5), W[j] * ws])
      sphere(1, $fn = 12);
}
// The mane's body: one broad soft mass streaming back along the spine from the poll to the curl, under the locks, so
// the mane reads as one sweeping mass (the art's) with the locks as its stripes, not as separate even strands.
// [centre, half-width across, half-thickness] per station.
MANE_MASS = [[[0, -1.6, 23.6], 2.0, 1.5], [[0, 0.6, 22.2], 3.0, 1.9], [[0, 3.3, 20.4], 3.3, 2.1], [[0, 6.2, 19.4], 3.4, 2.0],
             [[0, 9.0, 19.6], 3.2, 1.8], [[0, 11.2, 20.6], 2.5, 1.4], [[0, 12.4, 22.2], 1.6, 1.0], [[0, 12.0, 23.8], 0.9, 0.6]];
for (i = [0 : len(MANE_MASS) - 2]) color(lilac) hull() for (j = [i, i + 1])
  translate(MANE_MASS[j][0]) scale([MANE_MASS[j][1], 1.3, MANE_MASS[j][2]]) sphere(1, $fn = 16);
mirror_x() for (k = [0 : len(MANE_LOCKS) - 1]) let(L = MANE_LOCKS[k]) {
  rib(L[0], L[1], L[2], L[3], MANE_COLS[k]);
  rib(L[0], L[1], L[2], L[3], aqua, t = 0.35, dz = 0.36, ws = 0.26, dx = 0.32);
  rib(L[0], L[1], L[2], L[3], creamM, t = 0.35, dz = -0.4, ws = 0.22, dx = 0.32);
}

// ---- Sparkles floating round it, on both sides of the head and over the mane.
sparkle([-4.5, 6, 28], 1, pinkS);
sparkle([3.8, 2.5, 28.5], 0.9, lilacS);
sparkle([-3, 10.5, 26.5], 0.8, blueS);
sparkle([5.6, -7, 23], 1.1, lilacS);
sparkle([-5.6, -6.5, 20.5], 0.8, goldS);
sparkle([6, -3, 14.5], 1.1, aqua);
sparkle([-6, 12, 16], 0.9, pinkS);
sparkle([5.5, 12.5, 13.7], 1, goldS);
star5([2.5, 15, 24.4], 1.1, blueS, [0, 0, 20]);

// ---- Star trail on the ground behind the hooves, a loose zigzag back along +Y, tipped up a little so it reads and
// every point clear of the ground (the lowest point sets the floor).
module trailStar(p, r, c, spin = 0) { translate(p) rotate([-60, 0, 0]) star5([0, 0, 0], r, c, [0, spin, 0]); }
trailStar([0.8, 9.6, 0.96], 1.2, gold, 10);
trailStar([-1.9, 11.2, 0.85], 1.0, lilac, 30);
trailStar([2, 12.6, 0.9], 1.1, gold, 20);
trailStar([-0.7, 14.6, 0.96], 1.2, blueLight, 0);
trailStar([2.5, 16.6, 1.1], 1.5, blueDark, 40);
trailStar([-2.8, 16, 1.07], 1.4, lilac, 15);
trailStar([0.4, 19.2, 0.96], 1.2, gold, 25);
trailStar([-1.6, 18.6, 1.4], 0.9, blueS, 5);
for (p = [[-2.3, 9.6, 0.45], [2.8, 14.4, 0.5], [-0.6, 21, 0.45], [1.3, 8.2, 0.45]])
  color(aqua) translate(p) sphere(0.45, $fn = 8);
